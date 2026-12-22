const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { validate } = require('../middleware/validate');
const { emitEvent } = require('../utils/socket');
const { getRestaurantConfig, calculateBill, recalculateOrderTotal } = require('../utils/billing');

const router = express.Router();

// Lấy thông tin nhà hàng
router.get('/restaurant', async (req, res, next) => {
  try {
    const restaurant = await getRestaurantConfig();
    res.json(restaurant);
  } catch (err) {
    next(err);
  }
});

// Lấy danh sách bàn (phục vụ trang demo mở nhanh QR)
router.get('/tables', async (req, res, next) => {
  try {
    const tables = await prisma.table.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true, area: true, capacity: true, status: true, qrToken: true },
    });
    res.json(tables);
  } catch (err) {
    next(err);
  }
});

// Xem thực đơn theo danh mục + tìm kiếm
router.get('/menu', async (req, res, next) => {
  try {
    const search = (req.query.search || '').toString().trim().toLowerCase();
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        dishes: {
          where: { deletedAt: null },
          orderBy: { id: 'asc' },
        },
      },
    });

    if (!search) {
      return res.json(categories);
    }

    const normalize = (str) =>
      str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

    const normSearch = normalize(search);
    const filtered = categories
      .map((cat) => ({
        ...cat,
        dishes: cat.dishes.filter(
          (d) =>
            normalize(d.name).includes(normSearch) ||
            normalize(d.description || '').includes(normSearch)
        ),
      }))
      .filter((cat) => cat.dishes.length > 0);

    res.json(filtered);
  } catch (err) {
    next(err);
  }
});

// Quét QR: tự nhận diện bàn & mở phiên bàn (table session)
const initSessionSchema = z.object({
  qrToken: z.string().min(1, 'Thiếu mã QR bàn'),
  guestCount: z.number().int().min(1).max(30).optional(),
});

// Khóa đồng bộ theo qrToken để tránh race condition khi nhiều request mở phiên cùng lúc
const initSessionLocks = new Map();

function withTableLock(key, fn) {
  const prev = initSessionLocks.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  initSessionLocks.set(key, next);
  next.finally(() => {
    if (initSessionLocks.get(key) === next) {
      initSessionLocks.delete(key);
    }
  });
  return next;
}

router.post('/session/init', validate(initSessionSchema), async (req, res, next) => {
  try {
    const { qrToken, guestCount } = req.body;
    const result = await withTableLock(qrToken, async () => {
      const table = await prisma.table.findUnique({ where: { qrToken } });
      if (!table) {
        const err = new Error('Mã QR không hợp lệ hoặc bàn không tồn tại.');
        err.status = 404;
        throw err;
      }

      let session = await prisma.tableSession.findFirst({
        where: { tableId: table.id, status: 'OPEN' },
        orderBy: { openedAt: 'desc' },
      });

      let createdNew = false;
      if (!session) {
        session = await prisma.tableSession.create({
          data: {
            tableId: table.id,
            guestCount: guestCount || 2,
            status: 'OPEN',
          },
        });
        await prisma.table.update({
          where: { id: table.id },
          data: { status: 'OCCUPIED' },
        });
        createdNew = true;
      }

      let order = await prisma.order.findFirst({
        where: { sessionId: session.id, status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: { dish: { select: { id: true, name: true, unit: true, imageUrl: true } } },
            orderBy: [{ roundNo: 'asc' }, { id: 'asc' }],
          },
        },
      });

      if (!order) {
        order = await prisma.order.create({
          data: { sessionId: session.id, status: 'OPEN', totalAmount: 0 },
          include: {
            items: {
              include: { dish: { select: { id: true, name: true, unit: true, imageUrl: true } } },
            },
          },
        });
      }

      const restaurant = await getRestaurantConfig();
      const bill = calculateBill(order.items, restaurant);

      if (createdNew) {
        emitEvent('table:updated', { tableId: table.id, status: 'OCCUPIED' });
      }

      return {
        table: { ...table, status: 'OCCUPIED' },
        session,
        order,
        bill,
        restaurant,
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Lấy chi tiết phiên bàn + đơn hiện tại + yêu cầu hỗ trợ
router.get('/session/:sessionId', async (req, res, next) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const session = await prisma.tableSession.findUnique({
      where: { id: sessionId },
      include: {
        table: true,
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            items: {
              include: { dish: { select: { id: true, name: true, unit: true, imageUrl: true } } },
              orderBy: [{ roundNo: 'asc' }, { id: 'asc' }],
            },
          },
        },
        serviceRequests: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!session) {
      return res.status(404).json({ message: 'Không tìm thấy phiên bàn.' });
    }

    const order = session.orders[0] || null;
    const restaurant = await getRestaurantConfig();
    const bill = calculateBill(order?.items || [], restaurant);

    res.json({
      table: session.table,
      session: {
        id: session.id,
        tableId: session.tableId,
        guestCount: session.guestCount,
        status: session.status,
        openedAt: session.openedAt,
        closedAt: session.closedAt,
      },
      order,
      bill,
      serviceRequests: session.serviceRequests,
      restaurant,
    });
  } catch (err) {
    next(err);
  }
});

// Gửi order (lượt gọi món mới trong phiên bàn)
const createOrderItemsSchema = z.object({
  items: z
    .array(
      z.object({
        dishId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
        note: z.string().max(200).optional().default(''),
      })
    )
    .min(1, 'Giỏ hàng đang trống'),
});

router.post(
  '/session/:sessionId/orders',
  validate(createOrderItemsSchema),
  async (req, res, next) => {
    try {
      const sessionId = Number(req.params.sessionId);
      const session = await prisma.tableSession.findUnique({
        where: { id: sessionId },
        include: { table: true },
      });

      if (!session || session.status !== 'OPEN') {
        return res
          .status(400)
          .json({ message: 'Phiên bàn đã đóng. Vui lòng quét lại mã QR hoặc nhờ nhân viên.' });
      }

      let order = await prisma.order.findFirst({
        where: { sessionId: session.id, status: 'OPEN' },
      });
      if (!order) {
        order = await prisma.order.create({
          data: { sessionId: session.id, status: 'OPEN', totalAmount: 0 },
        });
      }

      const dishIds = [...new Set(req.body.items.map((i) => i.dishId))];
      const dishes = await prisma.dish.findMany({
        where: { id: { in: dishIds }, deletedAt: null },
      });
      const dishMap = new Map(dishes.map((d) => [d.id, d]));

      for (const item of req.body.items) {
        const dish = dishMap.get(item.dishId);
        if (!dish) {
          return res.status(400).json({ message: 'Có món ăn không tồn tại trong thực đơn.' });
        }
        if (!dish.isAvailable) {
          return res
            .status(400)
            .json({ message: `Món "${dish.name}" hiện đang tạm hết hàng.` });
        }
      }

      const lastItem = await prisma.orderItem.findFirst({
        where: { orderId: order.id },
        orderBy: { roundNo: 'desc' },
      });
      const nextRound = (lastItem?.roundNo || 0) + 1;

      await prisma.orderItem.createMany({
        data: req.body.items.map((item) => ({
          orderId: order.id,
          dishId: item.dishId,
          roundNo: nextRound,
          quantity: item.quantity,
          unitPrice: dishMap.get(item.dishId).price,
          note: item.note || '',
          status: 'PENDING',
        })),
      });

      const bill = await recalculateOrderTotal(order.id);
      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
        include: {
          items: {
            include: { dish: { select: { id: true, name: true, unit: true, imageUrl: true } } },
            orderBy: [{ roundNo: 'asc' }, { id: 'asc' }],
          },
        },
      });

      emitEvent('order:created', {
        orderId: order.id,
        sessionId: session.id,
        tableId: session.tableId,
        tableName: session.table.name,
        roundNo: nextRound,
        itemCount: req.body.items.length,
      });
      emitEvent('table:updated', { tableId: session.tableId });

      res.status(201).json({ roundNo: nextRound, order: updatedOrder, bill });
    } catch (err) {
      next(err);
    }
  }
);

// Gọi nhân viên hỗ trợ
const serviceRequestSchema = z.object({
  type: z.string().min(1, 'Vui lòng chọn yêu cầu'),
  note: z.string().max(200).optional().default(''),
});

router.post(
  '/session/:sessionId/service-requests',
  validate(serviceRequestSchema),
  async (req, res, next) => {
    try {
      const sessionId = Number(req.params.sessionId);
      const session = await prisma.tableSession.findUnique({
        where: { id: sessionId },
        include: { table: true },
      });
      if (!session || session.status !== 'OPEN') {
        return res.status(400).json({ message: 'Phiên bàn không còn hoạt động.' });
      }

      const request = await prisma.serviceRequest.create({
        data: {
          sessionId,
          type: req.body.type,
          note: req.body.note || '',
          status: 'PENDING',
        },
      });

      if (req.body.type.toLowerCase().includes('thanh toán')) {
        await prisma.table.update({
          where: { id: session.tableId },
          data: { status: 'WAITING_PAYMENT' },
        });
        emitEvent('table:updated', { tableId: session.tableId, status: 'WAITING_PAYMENT' });
      }

      emitEvent('service:created', {
        id: request.id,
        sessionId,
        tableId: session.tableId,
        tableName: session.table.name,
        type: request.type,
        note: request.note,
      });

      res.status(201).json(request);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
