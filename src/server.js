const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadEnv } = require('./config');

loadEnv();

const DEFAULT_PORT = Number(process.env.PORT || 3456);
const DEFAULT_DATA_FILE = path.join(__dirname, '..', 'data', 'orders.json');

function readOrders(dataFile) {
  const raw = fs.readFileSync(dataFile, 'utf8');
  return JSON.parse(raw);
}

function writeOrders(dataFile, orders) {
  fs.writeFileSync(dataFile, JSON.stringify(orders, null, 2), 'utf8');
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function createServer(options = {}) {
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  const shippingFee = options.shippingFee ?? process.env.SHIPPING_FEE ?? '15000';
  const internalSecret = options.internalSecret ?? process.env.INTERNAL_SECRET ?? 'dev-secret';

  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { status: 'ok' });
    }

    // BUG: GET /orders currently returns internalSecret
    if (req.method === 'GET' && url.pathname === '/orders') {
      const orders = readOrders(dataFile);
      return sendJson(res, 200, orders);
    }

    // BUG: POST /orders has no JSON error handling, no validation,
    // string concatenation bug on total, and leaks internalSecret.
    if (req.method === 'POST' && url.pathname === '/orders') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        const input = JSON.parse(body);
        const orders = readOrders(dataFile);
        const nextId = orders.length > 0 ? Math.max(...orders.map((o) => o.id)) + 1 : 1;
        const total = input.price * input.qty + shippingFee;

        const newOrder = {
          id: nextId,
          customer: input.customer,
          price: input.price,
          qty: input.qty,
          shippingFee,
          total,
          internalSecret,
          createdAt: new Date().toISOString(),
        };

        orders.push(newOrder);
        writeOrders(dataFile, orders);
        return sendJson(res, 201, newOrder);
      });
      return;
    }

    return sendJson(res, 404, { error: 'Not Found' });
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(DEFAULT_PORT, () => {
    console.log(`Order service listening on http://localhost:${DEFAULT_PORT}`);
  });
}

module.exports = { createServer };
