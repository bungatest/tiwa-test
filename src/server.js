const http = require('http');
const path = require('path');
const { loadEnv } = require('./config');
const { sendJson, readJsonBody } = require('./http');
const { validateOrderInput, validateShippingFee } = require('./validation');
const { toPublicOrder, createOrder, summarizeOrders } = require('./orderService');
const { readOrders, writeOrders } = require('./orderRepository');

loadEnv();

const DEFAULT_PORT = Number(process.env.PORT || 3456);
const DEFAULT_DATA_FILE = path.join(__dirname, '..', 'data', 'orders.json');

function createServer(options = {}) {
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  const rawShippingFee = options.shippingFee !== undefined ? options.shippingFee : (process.env.SHIPPING_FEE ?? '15000');
  const shippingFee = validateShippingFee(rawShippingFee);
  const internalSecret = options.internalSecret ?? process.env.INTERNAL_SECRET ?? 'dev-secret';

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      if (req.method === 'GET' && url.pathname === '/health') {
        return sendJson(res, 200, { status: 'ok' });
      }

      if (req.method === 'GET' && url.pathname === '/orders/summary') {
        const orders = readOrders(dataFile);
        return sendJson(res, 200, summarizeOrders(orders));
      }

      if (req.method === 'GET' && url.pathname === '/orders') {
        const orders = readOrders(dataFile);
        return sendJson(res, 200, orders.map(toPublicOrder));
      }

      if (req.method === 'POST' && url.pathname === '/orders') {
        const rawInput = await readJsonBody(req);
        const validation = validateOrderInput(rawInput);
        if (!validation.ok) {
          return sendJson(res, 400, { error: validation.error });
        }

        const orders = readOrders(dataFile);
        const result = createOrder({
          orders,
          customer: validation.value.customer,
          price: validation.value.price,
          qty: validation.value.qty,
          shippingFee,
          internalSecret,
        });
        if (!result.ok) {
          return sendJson(res, 400, { error: result.error });
        }

        orders.push(result.value);
        writeOrders(dataFile, orders);
        return sendJson(res, 201, toPublicOrder(result.value));
      }

      return sendJson(res, 404, { error: 'Not Found' });
    } catch (err) {
      if (err && err.statusCode === 400) {
        return sendJson(res, 400, { error: err.message });
      }
      return sendJson(res, 500, { error: 'Internal Server Error' });
    }
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(DEFAULT_PORT, () => {
    console.log(`Order service listening on http://localhost:${DEFAULT_PORT}`);
  });
}

module.exports = { createServer };
