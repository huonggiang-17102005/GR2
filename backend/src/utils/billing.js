const prisma = require('../config/prisma');

async function getRestaurantConfig() {
  const rest = await prisma.restaurant.findFirst();
  return (
    rest || {
      name: 'GrillHub',
      address: '',
      phone: '',
      taxPercent: 8,
      serviceFeePercent: 0,
    }
  );
}

function calculateBill(items, restaurant) {
  const activeItems = items.filter((i) => i.status !== 'CANCELLED');
  const subtotal = activeItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const taxPercent = restaurant?.taxPercent || 0;
  const serviceFeePercent = restaurant?.serviceFeePercent || 0;
  const taxAmount = Math.round((subtotal * taxPercent) / 100);
  const serviceFeeAmount = Math.round((subtotal * serviceFeePercent) / 100);
  const totalAmount = subtotal + taxAmount + serviceFeeAmount;

  return {
    subtotal,
    taxPercent,
    taxAmount,
    serviceFeePercent,
    serviceFeeAmount,
    totalAmount,
  };
}

async function recalculateOrderTotal(orderId) {
  const [items, restaurant] = await Promise.all([
    prisma.orderItem.findMany({ where: { orderId } }),
    getRestaurantConfig(),
  ]);
  const bill = calculateBill(items, restaurant);
  await prisma.order.update({
    where: { id: orderId },
    data: { totalAmount: bill.totalAmount },
  });
  return bill;
}

module.exports = { getRestaurantConfig, calculateBill, recalculateOrderTotal };
