require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database for GrillHub...');

  // 1. Restaurant info
  const existingRest = await prisma.restaurant.findFirst();
  if (!existingRest) {
    await prisma.restaurant.create({
      data: {
        name: 'GrillHub',
        address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        phone: '0988 123 456',
        taxPercent: 8,
        serviceFeePercent: 0,
      },
    });
  }

  // 2. Users (ADMIN, STAFF, KITCHEN)
  const passwordHash = await bcrypt.hash('123456', 10);
  const usersData = [
    { fullName: 'Quản trị viên', username: 'admin', role: 'ADMIN' },
    { fullName: 'Nguyễn Minh Anh (Phục vụ)', username: 'staff', role: 'STAFF' },
    { fullName: 'Tài khoản Bếp chung', username: 'kitchen', role: 'KITCHEN' },
  ];

  const users = {};
  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        fullName: u.fullName,
        username: u.username,
        passwordHash,
        role: u.role,
        isActive: true,
      },
    });
    users[u.username] = user;
  }

  // 3. Categories
  const categoryNames = [
    { name: 'Nước lẩu', sortOrder: 1 },
    { name: 'Thịt nhúng & nướng', sortOrder: 2 },
    { name: 'Hải sản', sortOrder: 3 },
    { name: 'Rau – Nấm', sortOrder: 4 },
    { name: 'Món ăn kèm', sortOrder: 5 },
    { name: 'Đồ uống', sortOrder: 6 },
  ];

  const categories = {};
  for (const c of categoryNames) {
    let cat = await prisma.category.findFirst({ where: { name: c.name } });
    if (!cat) {
      cat = await prisma.category.create({ data: c });
    }
    categories[c.name] = cat;
  }

  // 4. Dishes
  const dishesData = [
    // Nước lẩu
    {
      category: 'Nước lẩu',
      name: 'Nước lẩu Thái Tomyum',
      description: 'Vị chua cay đậm đà chuẩn Thái với sả, lá chanh và nước cốt dừa béo nhẹ.',
      unit: 'Nồi',
      price: 89000,
      spicyLevel: 2,
      allergens: 'Hải sản',
      imageUrl: 'https://images.unsplash.com/photo-1555126634-323283e090fa?w=600&auto=format&fit=crop',
    },
    {
      category: 'Nước lẩu',
      name: 'Nước lẩu Tứ Xuyên cay tê',
      description: 'Hầm xương 12 giờ cùng hoa tiêu và ớt khô Tứ Xuyên thơm nồng.',
      unit: 'Nồi',
      price: 99000,
      spicyLevel: 3,
      allergens: 'Đậu nành',
      imageUrl: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=600&auto=format&fit=crop',
    },
    {
      category: 'Nước lẩu',
      name: 'Nước lẩu Nấm thanh ngọt',
      description: 'Ninh từ 5 loại nấm quý và táo đỏ, thanh mát không cay, phù hợp mọi lứa tuổi.',
      unit: 'Nồi',
      price: 79000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&auto=format&fit=crop',
    },
    {
      category: 'Nước lẩu',
      name: 'Nồi lẩu 2 ngăn (Thái + Nấm)',
      description: 'Kết hợp 1 ngăn lẩu Thái chua cay và 1 ngăn lẩu Nấm thanh ngọt.',
      unit: 'Nồi',
      price: 119000,
      spicyLevel: 1,
      allergens: 'Hải sản',
      imageUrl: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=600&auto=format&fit=crop',
    },
    // Thịt nhúng & nướng
    {
      category: 'Thịt nhúng & nướng',
      name: 'Ba chỉ bò Mỹ cuộn',
      description: 'Thịt ba chỉ bò Mỹ nhập khẩu thái lát mỏng vừa, mềm ngọt béo ngậy.',
      unit: 'Đĩa',
      price: 129000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop',
    },
    {
      category: 'Thịt nhúng & nướng',
      name: 'Gầu bò Mỹ nướng sốt Bulgogi',
      description: 'Gầu bò giòn sần sật tẩm ướp sốt Bulgogi Hàn Quốc đậm vị.',
      unit: 'Đĩa',
      price: 145000,
      spicyLevel: 0,
      allergens: 'Đậu nành, Mè',
      imageUrl: 'https://images.unsplash.com/photo-1558030006-450675393462?w=600&auto=format&fit=crop',
    },
    {
      category: 'Thịt nhúng & nướng',
      name: 'Nạc vai heo nướng sốt cay',
      description: 'Nạc vai heo tươi ướp sốt ớt Hàn Quốc, nướng than hoa thơm lừng.',
      unit: 'Đĩa',
      price: 95000,
      spicyLevel: 2,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=600&auto=format&fit=crop',
    },
    {
      category: 'Thịt nhúng & nướng',
      name: 'Dẻ sườn bò Mỹ rút xương',
      description: 'Phần thịt dẻ sườn mềm mọng, nướng chín tới chấm sốt tiêu đen.',
      unit: 'Đĩa',
      price: 169000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=600&auto=format&fit=crop',
    },
    // Hải sản
    {
      category: 'Hải sản',
      name: 'Tôm sú tươi',
      description: 'Tôm sú size lớn tươi sống, thịt chắc ngọt khi nhúng lẩu hoặc nướng.',
      unit: 'Đĩa',
      price: 135000,
      spicyLevel: 0,
      allergens: 'Hải sản',
      imageUrl: 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=600&auto=format&fit=crop',
    },
    {
      category: 'Hải sản',
      name: 'Bạch tuộc baby sốt sa tế',
      description: 'Bạch tuộc giòn sật ướp sa tế cay nhẹ, nướng cực bắt vị.',
      unit: 'Đĩa',
      price: 115000,
      spicyLevel: 2,
      allergens: 'Hải sản',
      imageUrl: 'https://images.unsplash.com/photo-1599084993091-1cb5c0721cc6?w=600&auto=format&fit=crop',
    },
    {
      category: 'Hải sản',
      name: 'Mực ống tươi cắt khoanh',
      description: 'Mực ống Phan Thiết tươi giòn, ngọt tự nhiên.',
      unit: 'Đĩa',
      price: 125000,
      spicyLevel: 0,
      allergens: 'Hải sản',
      imageUrl: 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=600&auto=format&fit=crop',
    },
    // Rau – Nấm
    {
      category: 'Rau – Nấm',
      name: 'Đĩa nấm tổng hợp',
      description: 'Nấm kim châm, nấm đùi gà, nấm hương tươi và nấm bào ngư.',
      unit: 'Đĩa',
      price: 65000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop',
    },
    {
      category: 'Rau – Nấm',
      name: 'Rau nhúng lẩu thập cẩm',
      description: 'Cải thảo, rau muống, cải ngọt, ngô ngọt và đậu phụ non.',
      unit: 'Đĩa',
      price: 45000,
      spicyLevel: 0,
      allergens: 'Đậu nành',
      imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop',
    },
    // Món ăn kèm
    {
      category: 'Món ăn kèm',
      name: 'Khoai tây chiên bơ tỏi',
      description: 'Khoai tây chiên giòn rụm lắc bơ tỏi thơm ngậy.',
      unit: 'Đĩa',
      price: 49000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&auto=format&fit=crop',
    },
    {
      category: 'Món ăn kèm',
      name: 'Kim chi cải thảo & Salad trộn',
      description: 'Ăn kèm đồ nướng giúp cân bằng vị giác, chống ngấy.',
      unit: 'Phần',
      price: 35000,
      spicyLevel: 1,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1583224964978-2257b960c3d3?w=600&auto=format&fit=crop',
    },
    {
      category: 'Món ăn kèm',
      name: 'Mì udon nhúng lẩu',
      description: 'Sợi mì udon Nhật Bản dai mềm.',
      unit: 'Phần',
      price: 25000,
      spicyLevel: 0,
      allergens: 'Gluten',
      imageUrl: 'https://images.unsplash.com/photo-1618841557871-b4664fbf0cb3?w=600&auto=format&fit=crop',
    },
    // Đồ uống
    {
      category: 'Đồ uống',
      name: 'Trà đào cam sả',
      description: 'Trà đào thanh mát kèm lát đào giòn và hương sả dịu nhẹ.',
      unit: 'Ly',
      price: 35000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&auto=format&fit=crop',
    },
    {
      category: 'Đồ uống',
      name: 'Coca-Cola lon',
      description: 'Phục vụ kèm đá lạnh.',
      unit: 'Lon',
      price: 20000,
      spicyLevel: 0,
      allergens: '',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=600&auto=format&fit=crop',
    },
    {
      category: 'Đồ uống',
      name: 'Bia Tiger Crystal',
      description: 'Bia lạnh uống kèm đồ nướng.',
      unit: 'Lon',
      price: 29000,
      spicyLevel: 0,
      allergens: 'Gluten',
      imageUrl: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=600&auto=format&fit=crop',
    },
  ];

  const createdDishes = [];
  for (const d of dishesData) {
    let dish = await prisma.dish.findFirst({ where: { name: d.name } });
    if (!dish) {
      dish = await prisma.dish.create({
        data: {
          categoryId: categories[d.category].id,
          name: d.name,
          description: d.description,
          unit: d.unit,
          price: d.price,
          imageUrl: d.imageUrl,
          spicyLevel: d.spicyLevel,
          allergens: d.allergens,
          isAvailable: true,
        },
      });
    }
    createdDishes.push(dish);
  }

  // 5. Tables
  const tablesData = [
    { name: 'Bàn 01', area: 'Tầng 1', capacity: 4, qrToken: 'ban-01-token' },
    { name: 'Bàn 02', area: 'Tầng 1', capacity: 4, qrToken: 'ban-02-token' },
    { name: 'Bàn 03', area: 'Tầng 1', capacity: 6, qrToken: 'ban-03-token' },
    { name: 'Bàn 04', area: 'Tầng 1', capacity: 2, qrToken: 'ban-04-token' },
    { name: 'Bàn 05', area: 'Tầng 2', capacity: 6, qrToken: 'ban-05-token' },
    { name: 'Bàn 06', area: 'Tầng 2', capacity: 8, qrToken: 'ban-06-token' },
    { name: 'Bàn 07', area: 'Sân vườn', capacity: 4, qrToken: 'ban-07-token' },
    { name: 'Bàn 08', area: 'Sân vườn', capacity: 6, qrToken: 'ban-08-token' },
  ];

  const tables = [];
  for (const t of tablesData) {
    const table = await prisma.table.upsert({
      where: { qrToken: t.qrToken },
      update: {},
      create: t,
    });
    tables.push(table);
  }

  // 6. Historical PAID orders (last 5 days) for Admin Dashboard charts
  const existingOrdersCount = await prisma.order.count();
  if (existingOrdersCount === 0 && createdDishes.length >= 6) {
    const now = new Date();
    const sampleDays = [4, 3, 2, 1, 0];
    const sampleAmounts = [620000, 950000, 780000, 1240000, 860000];

    for (let i = 0; i < sampleDays.length; i++) {
      const date = new Date(now);
      date.setDate(now.getDate() - sampleDays[i]);
      date.setHours(19, 30, 0, 0);

      const session = await prisma.tableSession.create({
        data: {
          tableId: tables[i % tables.length].id,
          guestCount: 4,
          status: 'CLOSED',
          openedAt: new Date(date.getTime() - 90 * 60000),
          closedAt: date,
        },
      });

      const order = await prisma.order.create({
        data: {
          sessionId: session.id,
          createdByUserId: users.staff.id,
          status: 'PAID',
          totalAmount: sampleAmounts[i],
          createdAt: new Date(date.getTime() - 80 * 60000),
          closedAt: date,
          items: {
            create: [
              {
                dishId: createdDishes[0].id,
                roundNo: 1,
                quantity: 1,
                unitPrice: createdDishes[0].price,
                status: 'SERVED',
                createdAt: new Date(date.getTime() - 80 * 60000),
              },
              {
                dishId: createdDishes[4].id,
                roundNo: 1,
                quantity: 2,
                unitPrice: createdDishes[4].price,
                status: 'SERVED',
                createdAt: new Date(date.getTime() - 80 * 60000),
              },
              {
                dishId: createdDishes[8].id,
                roundNo: 2,
                quantity: 2,
                unitPrice: createdDishes[8].price,
                status: 'SERVED',
                createdAt: new Date(date.getTime() - 50 * 60000),
              },
            ],
          },
          payments: {
            create: {
              method: i % 2 === 0 ? 'TRANSFER' : 'CASH',
              amount: sampleAmounts[i],
              confirmedByUserId: users.staff.id,
              paidAt: date,
            },
          },
        },
      });
      console.log(`Created sample paid order #${order.id}`);
    }
  }

  console.log('Seed completed! Default accounts:');
  console.log('  Admin:   admin / 123456');
  console.log('  Staff:   staff / 123456');
  console.log('  Kitchen: kitchen / 123456');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
