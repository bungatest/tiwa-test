function toPublicOrder(order) {
  const { internalSecret, ...publicOrder } = order;
  return publicOrder;
}

function createOrder({ orders, customer, price, qty, shippingFee, internalSecret, createdAt }) {
  const total = price * qty + shippingFee;
  if (!Number.isFinite(total)) {
    return { ok: false, error: 'total must be a finite number' };
  }

  const nextId = orders.length > 0 ? Math.max(...orders.map((o) => o.id)) + 1 : 1;
  const order = {
    id: nextId,
    customer,
    price,
    qty,
    shippingFee,
    total,
    internalSecret,
    createdAt: createdAt ?? new Date().toISOString(),
  };

  return { ok: true, value: order };
}

function summarizeOrders(orders) {
  const count = orders.length;
  if (count === 0) {
    return {
      count: 0,
      totalRevenue: 0,
      averageOrderValue: 0,
    };
  }

  const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total), 0);
  const averageOrderValue = totalRevenue / count;

  return {
    count,
    totalRevenue,
    averageOrderValue,
  };
}

module.exports = { toPublicOrder, createOrder, summarizeOrders };
