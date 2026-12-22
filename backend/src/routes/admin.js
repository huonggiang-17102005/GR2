const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const QRCode = require('qrcode');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { emitEvent } = require('../utils/socket');

const router = express.Router();

// Multer local upload setup
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `dish-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(authenticate, authorize('ADMIN'));

// --- UPLOAD IMAGE ---
router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Vui lòng chọn ảnh để tải lên.' });
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

// --- CATEGORIES ---
const categorySchema = z.object({
  name: z.string().min(1, 'Tên danh mục không được để trống'),
  sortOrder: z.number().int().optional().default(0),
});

router.get('/categories', async (req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { dishes: { where: { deletedAt: null } } } } },
    });
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

router.post('/categories', validate(categorySchema), async (req, res, next) => {
  try {
    const cat = await prisma.category.create({ data: req.body });
    res.status(201).json(cat);
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:id', validate(categorySchema), async (req, res, next) => {
  try {
    const cat = await prisma.category.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    });
    res.json(cat);
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const dishCount = await prisma.dish.count({ where: { categoryId: id, deletedAt: null } });
    if (dishCount > 0) {
      return res
        .status(400)
        .json({ message: 'Không thể xóa danh mục đang có món ăn. Hãy ẩn hoặc chuyển món trước.' });
    }
    await prisma.category.delete({ where: { id } });
    res.json({ message: 'Đã xóa danh mục.' });
  } catch (err) {
    next(err);
  }
});

// --- DISHES ---
const dishSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().min(1, 'Tên món không được để trống'),
  description: z.string().optional().default(''),
  unit: z.string().min(1).default('Đĩa'),
  price: z.number().int().min(0),
  imageUrl: z.string().optional().default(''),
  spicyLevel: z.number().int().min(0).max(3).optional().default(0),
  allergens: z.string().optional().default(''),
  isAvailable: z.boolean().optional().default(true),
});

router.get('/dishes', async (req, res, next) => {
  try {
    const dishes = await prisma.dish.findMany({
      where: { deletedAt: null },
      orderBy: [{ categoryId: 'asc' }, { id: 'asc' }],
      include: { category: { select: { id: true, name: true } } },
    });
    res.json(dishes);
  } catch (err) {
    next(err);
  }
});

router.post('/dishes', validate(dishSchema), async (req, res, next) => {
  try {
    const dish = await prisma.dish.create({
      data: req.body,
      include: { category: { select: { id: true, name: true } } },
    });
    emitEvent('dish:updated', { dishId: dish.id });
    res.status(201).json(dish);
  } catch (err) {
    next(err);
  }
});

router.put('/dishes/:id', validate(dishSchema), async (req, res, next) => {
  try {
    const dish = await prisma.dish.update({
      where: { id: Number(req.params.id) },
      data: req.body,
      include: { category: { select: { id: true, name: true } } },
    });
    emitEvent('dish:updated', { dishId: dish.id });
    res.json(dish);
  } catch (err) {
    next(err);
  }
});

router.patch('/dishes/:id/availability', async (req, res, next) => {
  try {
    const dish = await prisma.dish.update({
      where: { id: Number(req.params.id) },
      data: { isAvailable: Boolean(req.body.isAvailable) },
    });
    emitEvent('dish:updated', { dishId: dish.id, isAvailable: dish.isAvailable });
    res.json(dish);
  } catch (err) {
    next(err);
  }
});

router.delete('/dishes/:id', async (req, res, next) => {
  try {
    await prisma.dish.update({
      where: { id: Number(req.params.id) },
      data: { deletedAt: new Date(), isAvailable: false },
    });
    emitEvent('dish:updated', { dishId: Number(req.params.id) });
    res.json({ message: 'Đã ẩn món ăn khỏi thực đơn.' });
  } catch (err) {
    next(err);
  }
});

// --- TABLES & QR ---
const tableSchema = z.object({
  name: z.string().min(1, 'Tên bàn không được để trống'),
  area: z.string().optional().default('Tầng 1'),
  capacity: z.number().int().min(1).max(30).default(4),
});

router.get('/tables', async (req, res, next) => {
  try {
    const tables = await prisma.table.findMany({ orderBy: { id: 'asc' } });
    res.json(tables);
  } catch (err) {
    next(err);
  }
});

router.post('/tables', validate(tableSchema), async (req, res, next) => {
  try {
    const qrToken = `tbl-${crypto.randomBytes(6).toString('hex')}`;
    const table = await prisma.table.create({
      data: { ...req.body, qrToken },
    });
    res.status(201).json(table);
  } catch (err) {
    next(err);
  }
});

router.put('/tables/:id', validate(tableSchema), async (req, res, next) => {
  try {
    const table = await prisma.table.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    });
    res.json(table);
  } catch (err) {
    next(err);
  }
});

router.delete('/tables/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const activeSession = await prisma.tableSession.findFirst({
      where: { tableId: id, status: 'OPEN' },
    });
    if (activeSession) {
      return res.status(400).json({ message: 'Không thể xóa bàn đang có khách.' });
    }
    await prisma.table.delete({ where: { id } });
    res.json({ message: 'Đã xóa bàn.' });
  } catch (err) {
    next(err);
  }
});

router.get('/tables/:id/qr', async (req, res, next) => {
  try {
    const table = await prisma.table.findUnique({ where: { id: Number(req.params.id) } });
    if (!table) return res.status(404).json({ message: 'Không tìm thấy bàn.' });
    const baseUrl = req.query.baseUrl || process.env.FRONTEND_URL || 'http://localhost:5173';
    const orderUrl = `${baseUrl.replace(/\/$/, '')}/menu/${table.qrToken}`;
    const dataUrl = await QRCode.toDataURL(orderUrl, { width: 420, margin: 2 });
    res.json({ table, orderUrl, qrDataUrl: dataUrl });
  } catch (err) {
    next(err);
  }
});

// --- STAFF / USERS ---
const createUserSchema = z.object({
  fullName: z.string().min(1, 'Họ tên không được để trống'),
  username: z.string().min(3, 'Tên đăng nhập tối thiểu 3 ký tự'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  role: z.enum(['ADMIN', 'STAFF', 'KITCHEN']),
});

const updateUserSchema = z.object({
  fullName: z.string().min(1),
  role: z.enum(['ADMIN', 'STAFF', 'KITCHEN']),
  isActive: z.boolean(),
  password: z.string().min(6).optional(),
});

router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        fullName: true,
        username: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

router.post('/users', validate(createUserSchema), async (req, res, next) => {
  try {
    const existing = await prisma.user.findUnique({ where: { username: req.body.username } });
    if (existing) {
      return res.status(400).json({ message: 'Tên đăng nhập đã tồn tại.' });
    }
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const user = await prisma.user.create({
      data: {
        fullName: req.body.fullName,
        username: req.body.username,
        passwordHash,
        role: req.body.role,
      },
      select: { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true },
    });
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id', validate(updateUserSchema), async (req, res, next) => {
  try {
    const data = {
      fullName: req.body.fullName,
      role: req.body.role,
      isActive: req.body.isActive,
    };
    if (req.body.password) {
      data.passwordHash = await bcrypt.hash(req.body.password, 10);
    }
    const user = await prisma.user.update({
      where: { id: Number(req.params.id) },
      data,
      select: { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true },
    });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// --- ORDERS ---
router.get('/orders', async (req, res, next) => {
  try {
    const status = req.query.status;
    const where = status && status !== 'ALL' ? { status } : {};
    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        session: { include: { table: { select: { name: true, area: true } } } },
        payments: true,
        items: {
          include: { dish: { select: { name: true, unit: true } } },
        },
      },
    });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// --- STATS / DASHBOARD ---
router.get('/stats', async (req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [paidOrders, activeTablesCount, totalTablesCount, topItemsRaw] = await Promise.all([
      prisma.order.findMany({
        where: { status: 'PAID', closedAt: { gte: sevenDaysAgo } },
        select: { id: true, totalAmount: true, closedAt: true },
      }),
      prisma.table.count({ where: { status: { not: 'AVAILABLE' } } }),
      prisma.table.count(),
      prisma.orderItem.groupBy({
        by: ['dishId'],
        where: { status: { not: 'CANCELLED' }, order: { status: 'PAID' } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
    ]);

    const todayOrders = paidOrders.filter((o) => o.closedAt && o.closedAt >= startOfToday);
    const todayRevenue = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
    const weekRevenue = paidOrders.reduce((s, o) => s + o.totalAmount, 0);

    // Daily revenue chart data (last 7 days)
    const dailyMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      const key = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
        .toString()
        .padStart(2, '0')}`;
      dailyMap.set(key, { date: key, revenue: 0, orders: 0 });
    }

    for (const o of paidOrders) {
      if (!o.closedAt) continue;
      const d = new Date(o.closedAt);
      const key = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
        .toString()
        .padStart(2, '0')}`;
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.revenue += o.totalAmount;
        entry.orders += 1;
      }
    }

    const topDishIds = topItemsRaw.map((i) => i.dishId);
    const topDishesMeta = await prisma.dish.findMany({
      where: { id: { in: topDishIds } },
      select: { id: true, name: true, price: true },
    });
    const dishMetaMap = new Map(topDishesMeta.map((d) => [d.id, d]));

    const topDishes = topItemsRaw.map((row) => ({
      dishId: row.dishId,
      name: dishMetaMap.get(row.dishId)?.name || 'Món đã xóa',
      quantity: row._sum.quantity || 0,
      revenue: (row._sum.quantity || 0) * (dishMetaMap.get(row.dishId)?.price || 0),
    }));

    res.json({
      todayRevenue,
      todayOrdersCount: todayOrders.length,
      weekRevenue,
      weekOrdersCount: paidOrders.length,
      activeTablesCount,
      totalTablesCount,
      dailyRevenue: Array.from(dailyMap.values()),
      topDishes,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
