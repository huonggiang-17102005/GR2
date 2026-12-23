const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { emitEvent } = require('../utils/socket');

const router = express.Router();

router.use(authenticate, authorize('KITCHEN', 'ADMIN'));

// Danh sách món cần chế biến theo thời gian thực
router.get('/queue', async (req, res, next) => {
  try {
    const items = await prisma.orderItem.findMany({
      where: {
        status: { in: ['PENDING', 'COOKING', 'DONE'] },
        order: { status: 'OPEN' },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        dish: { select: { id: true, name: true, unit: true, category: { select: { name: true } } } },
        order: {
          select: {
            id: true,
            sessionId: true,
            session: {
              select: {
                table: { select: { id: true, name: true, area: true } },
              },
            },
          },
        },
      },
    });

    const formatted = items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      sessionId: item.order.sessionId,
      tableId: item.order.session.table.id,
      tableName: item.order.session.table.name,
      tableArea: item.order.session.table.area,
      roundNo: item.roundNo,
      dishId: item.dishId,
      dishName: item.dish.name,
      unit: item.dish.unit,
      categoryName: item.dish.category.name,
      quantity: item.quantity,
      note: item.note,
      status: item.status,
      createdAt: item.createdAt,
    }));

    res.json(formatted);
  } catch (err) {
    next(err);
  }
});

// Cập nhật trạng thái chế biến: PENDING -> COOKING -> DONE
const updateStatusSchema = z.object({
  status: z.enum(['COOKING', 'DONE']),
});

router.patch('/items/:itemId/status', validate(updateStatusSchema), async (req, res, next) => {
  try {
    const itemId = Number(req.params.itemId);
    const existing = await prisma.orderItem.findUnique({
      where: { id: itemId },
      include: {
        dish: { select: { name: true } },
        order: { include: { session: { include: { table: true } } } },
      },
    });
    if (!existing) return res.status(404).json({ message: 'Không tìm thấy món.' });

    const updated = await prisma.orderItem.update({
      where: { id: itemId },
      data: { status: req.body.status },
    });

    emitEvent('item:updated', {
      itemId: updated.id,
      orderId: existing.orderId,
      sessionId: existing.order.sessionId,
      tableId: existing.order.session.tableId,
      tableName: existing.order.session.table.name,
      dishName: existing.dish.name,
      status: updated.status,
    });
    emitEvent('table:updated', { tableId: existing.order.session.tableId });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Danh sách món để bếp bật/tắt tạm hết hàng
router.get('/dishes', async (req, res, next) => {
  try {
    const dishes = await prisma.dish.findMany({
      where: { deletedAt: null },
      orderBy: [{ categoryId: 'asc' }, { id: 'asc' }],
      include: { category: { select: { name: true } } },
    });
    res.json(dishes);
  } catch (err) {
    next(err);
  }
});

router.patch('/dishes/:dishId/availability', async (req, res, next) => {
  try {
    const dishId = Number(req.params.dishId);
    const isAvailable = Boolean(req.body.isAvailable);
    const dish = await prisma.dish.update({
      where: { id: dishId },
      data: { isAvailable },
    });
    emitEvent('dish:updated', {
      dishId: dish.id,
      dishName: dish.name,
      isAvailable: dish.isAvailable,
    });
    res.json(dish);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
