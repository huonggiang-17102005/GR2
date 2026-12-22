const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { emitEvent } = require('../utils/socket');
const { getRestaurantConfig, calculateBill, recalculateOrderTotal } = require('../utils/billing');

const router = express.Router();

router.use(authenticate, authorize('STAFF', 'ADMIN'));

// Sơ đồ bàn và trạng thái realtime
router.get('/tables', async (req, res, next) => {
  try {
    const tables = await prisma.table.findMany({
      orderBy: { id: 'asc' },
      include: {
        sessions: {
          where: { status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          take: 1,
          include: {
            orders: {
              where: { status: 'OPEN' },
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: { items: true },
            },
            serviceRequests: {
              where: { status: 'PENDING' },
            },
          },
        },
      },
    });

    const formatted = tables.map((t) => {
      const activeSession = t.sessions[0] || null;
      const activeOrder = activeSession?.orders[0] || null;
      const items = activeOrder?.items || [];
      return {
        id: t.id,
        name: t.name,
        area: t.area,
        capacity: t.capacity,
        status: t.status,
        qrToken: t.qrToken,
        activeSessionId: activeSession?.id || null,
        openedAt: activeSession?.openedAt || null,
        totalAmount: activeOrder?.totalAmount || 0,
        pendingItems: items.filter((i) => i.status === 'PENDING' || i.status === 'COOKING').length,
        doneItems: items.filter((i) => i.status === 'DONE').length,
        totalItems: items.filter((i) => i.status !== 'CANCELLED').length,
        pendingRequests: activeSession?.serviceRequests.length || 0,
      };
    });

    res.json(formatted);
  } catch (err) {
    next(err);
  }
});

// Mở bàn
router.post('/tables/:tableId/open', async (req, res, next) => {
  try {
    const tableId = Number(req.params.tableId);
    const table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table) return res.status(404).json({ message: 'Không tìm thấy bàn.' });

    let session = await prisma.tableSession.findFirst({
      where: { tableId, status: 'OPEN' },
    });
    if (!session) {
      session = await prisma.tableSession.create({
        data: { tableId, guestCount: Number(req.body.guestCount) || 2, status: 'OPEN' },
      });
      await prisma.order.create({
        data: { sessionId: session.id, createdByUserId: req.user.id, status: 'OPEN' },
      });
    }

    await prisma.table.update({
      where: { id: tableId },
      data: { status: 'OCCUPIED' },
    });

    emitEvent('table:updated', { tableId, status: 'OCCUPIED' });
    res.json({ session });
  } catch (err) {
    next(err);
  }
});

// Đóng bàn (khi bàn không có món chưa thanh toán)
router.post('/tables/:tableId/close', async (req, res, next) => {
  try {
    const tableId = Number(req.params.tableId);
    const session = await prisma.tableSession.findFirst({
      where: { tableId, status: 'OPEN' },
      include: { orders: { where: { status: 'OPEN' }, include: { items: true } } },
    });

    if (session) {
      const openOrder = session.orders[0];
      const activeItems = (openOrder?.items || []).filter((i) => i.status !== 'CANCELLED');
      if (activeItems.length > 0) {
        return res
          .status(400)
          .json({ message: 'Bàn vẫn còn món chưa thanh toán. Vui lòng thanh toán trước khi đóng bàn.' });
      }
      if (openOrder) {
        await prisma.order.update({
          where: { id: openOrder.id },
          data: { status: 'CANCELLED', closedAt: new Date() },
        });
      }
      await prisma.tableSession.update({
        where: { id: session.id },
        data: { status: 'CLOSED', closedAt: new Date() },
      });
      await prisma.serviceRequest.updateMany({
        where: { sessionId: session.id, status: 'PENDING' },
        data: { status: 'RESOLVED' },
      });
    }

    await prisma.table.update({
      where: { id: tableId },
      data: { status: 'AVAILABLE' },
    });

    emitEvent('table:updated', { tableId, status: 'AVAILABLE' });
    res.json({ message: 'Đã đóng bàn.' });
  } catch (err) {
    next(err);
  }
});

// Xem đơn chi tiết của bàn
router.get('/tables/:tableId/order', async (req, res, next) => {
  try {
    const tableId = Number(req.params.tableId);
    const table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table) return res.status(404).json({ message: 'Không tìm thấy bàn.' });

    const session = await prisma.tableSession.findFirst({
      where: { tableId, status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
      include: {
        orders: {
          where: { status: 'OPEN' },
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
        },
      },
    });

    const restaurant = await getRestaurantConfig();
    const order = session?.orders[0] || null;
    const bill = calculateBill(order?.items || [], restaurant);

    res.json({
      table,
      session: session
        ? { id: session.id, guestCount: session.guestCount, openedAt: session.openedAt }
        : null,
      order,
      bill,
      serviceRequests: session?.serviceRequests || [],
      restaurant,
    });
  } catch (err) {
    next(err);
  }
});

// Nhân viên nhập món hộ khách
const staffAddItemsSchema = z.object({
  items: z
    .array(
      z.object({
        dishId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
        note: z.string().max(200).optional().default(''),
      })
    )
    .min(1),
});

router.post(
  '/tables/:tableId/order-items',
  validate(staffAddItemsSchema),
  async (req, res, next) => {
    try {
      const tableId = Number(req.params.tableId);
      const table = await prisma.table.findUnique({ where: { id: tableId } });
      if (!table) return res.status(404).json({ message: 'Không tìm thấy bàn.' });

      let session = await prisma.tableSession.findFirst({
        where: { tableId, status: 'OPEN' },
      });
      if (!session) {
        session = await prisma.tableSession.create({
          data: { tableId, guestCount: 2, status: 'OPEN' },
        });
        await prisma.table.update({ where: { id: tableId }, data: { status: 'OCCUPIED' } });
      }

      let order = await prisma.order.findFirst({
        where: { sessionId: session.id, status: 'OPEN' },
      });
      if (!order) {
        order = await prisma.order.create({
          data: { sessionId: session.id, createdByUserId: req.user.id, status: 'OPEN' },
        });
      }

      const dishIds = [...new Set(req.body.items.map((i) => i.dishId))];
      const dishes = await prisma.dish.findMany({ where: { id: { in: dishIds }, deletedAt: null } });
      const dishMap = new Map(dishes.map((d) => [d.id, d]));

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
      emitEvent('order:created', {
        orderId: order.id,
        sessionId: session.id,
        tableId,
        tableName: table.name,
        roundNo: nextRound,
        itemCount: req.body.items.length,
      });
      emitEvent('table:updated', { tableId });

      res.status(201).json({ roundNo: nextRound, bill });
    } catch (err) {
      next(err);
    }
  }
);

// Đánh dấu món đã phục vụ hoặc hủy món
const itemStatusSchema = z.object({
  status: z.enum(['SERVED', 'CANCELLED']),
});

router.patch(
  '/order-items/:itemId/status',
  validate(itemStatusSchema),
  async (req, res, next) => {
    try {
      const itemId = Number(req.params.itemId);
      const item = await prisma.orderItem.findUnique({
        where: { id: itemId },
        include: { order: { include: { session: true } } },
      });
      if (!item) return res.status(404).json({ message: 'Không tìm thấy món trong đơn.' });

      const updated = await prisma.orderItem.update({
        where: { id: itemId },
        data: { status: req.body.status },
      });

      await recalculateOrderTotal(item.orderId);

      emitEvent('item:updated', {
        itemId: updated.id,
        orderId: item.orderId,
        sessionId: item.order.sessionId,
        tableId: item.order.session.tableId,
        status: updated.status,
      });
      emitEvent('table:updated', { tableId: item.order.session.tableId });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

// Xác nhận thanh toán & đóng bàn
const paySchema = z.object({
  method: z.enum(['CASH', 'TRANSFER', 'CARD']).default('CASH'),
});

router.post('/tables/:tableId/pay', validate(paySchema), async (req, res, next) => {
  try {
    const tableId = Number(req.params.tableId);
    const session = await prisma.tableSession.findFirst({
      where: { tableId, status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
      include: {
        orders: {
          where: { status: 'OPEN' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { items: true },
        },
      },
    });

    if (!session || !session.orders[0]) {
      return res.status(400).json({ message: 'Bàn hiện không có đơn mở để thanh toán.' });
    }

    const order = session.orders[0];
    const bill = await recalculateOrderTotal(order.id);
    const now = new Date();

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        method: req.body.method,
        amount: bill.totalAmount,
        confirmedByUserId: req.user.id,
        paidAt: now,
      },
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'PAID', totalAmount: bill.totalAmount, closedAt: now },
    });

    await prisma.tableSession.update({
      where: { id: session.id },
      data: { status: 'CLOSED', closedAt: now },
    });

    await prisma.serviceRequest.updateMany({
      where: { sessionId: session.id, status: 'PENDING' },
      data: { status: 'RESOLVED' },
    });

    await prisma.table.update({
      where: { id: tableId },
      data: { status: 'AVAILABLE' },
    });

    emitEvent('order:updated', {
      orderId: order.id,
      sessionId: session.id,
      tableId,
      status: 'PAID',
    });
    emitEvent('table:updated', { tableId, status: 'AVAILABLE' });

    res.json({ message: 'Thanh toán thành công!', payment, bill });
  } catch (err) {
    next(err);
  }
});

// Danh sách yêu cầu gọi nhân viên đang chờ
router.get('/service-requests', async (req, res, next) => {
  try {
    const requests = await prisma.serviceRequest.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      include: {
        session: {
          include: { table: { select: { id: true, name: true, area: true } } },
        },
      },
    });
    res.json(requests);
  } catch (err) {
    next(err);
  }
});

// Đánh dấu đã xử lý yêu cầu gọi nhân viên
router.patch('/service-requests/:id/resolve', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const updated = await prisma.serviceRequest.update({
      where: { id },
      data: { status: 'RESOLVED' },
      include: { session: true },
    });

    emitEvent('service:updated', {
      id: updated.id,
      sessionId: updated.sessionId,
      tableId: updated.session.tableId,
      status: 'RESOLVED',
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
