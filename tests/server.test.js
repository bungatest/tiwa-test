const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../src/server');

async function withServer(initialOrders, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'order-test-'));
  const dataFile = path.join(tmpDir, 'orders.json');
  fs.writeFileSync(dataFile, JSON.stringify(initialOrders, null, 2), 'utf8');

  const server = createServer({
    dataFile,
    shippingFee: '15000',
    internalSecret: 'top-secret-value',
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl, dataFile);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const sampleOrders = [
  {
    id: 1,
    customer: 'Budi Santoso',
    price: 100000,
    qty: 2,
    shippingFee: 15000,
    total: 215000,
    internalSecret: 'seed-secret-001',
    createdAt: '2026-12-20T03:00:00.000Z',
  },
  {
    id: 2,
    customer: 'Siti Rahma',
    price: 75000,
    qty: 1,
    shippingFee: 15000,
    total: 90000,
    internalSecret: 'seed-secret-002',
    createdAt: '2026-12-21T05:30:00.000Z',
  },
];

test('GET /health returns ok', async () => {
  await withServer(sampleOrders, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data, { status: 'ok' });
  });
});

test('GET /orders hides internalSecret from every record', async () => {
  await withServer(sampleOrders, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/orders`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.length, 2);
    for (const order of data) {
      assert.equal('internalSecret' in order, false, 'internalSecret must not be exposed');
    }
  });
});

test('POST /orders returns 400 on invalid JSON without crashing', async () => {
  await withServer(sampleOrders, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
      signal: AbortSignal.timeout(1500),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(typeof data.error, 'string');

    // Server must still be alive after invalid JSON
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
  });
});

test('POST /orders validates customer, price, and qty', async () => {
  await withServer(sampleOrders, async (baseUrl) => {
    const invalidPayloads = [
      { customer: '   ', price: 10000, qty: 1 },
      { customer: 'Andi', price: -5000, qty: 1 },
      { customer: 'Andi', price: 10000, qty: 0 },
      { customer: 'Andi', price: 'abc', qty: 1 },
      { customer: 'Andi', price: 10000, qty: true },
      {},
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400, `Expected 400 for payload: ${JSON.stringify(payload)}`);
    }
  });
});

test('POST /orders computes numeric total accurately and hides internalSecret', async () => {
  await withServer(sampleOrders, async (baseUrl, dataFile) => {
    const res = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: '  Rina Wijaya  ',
        price: '50000',
        qty: '3',
      }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();

    assert.equal(created.customer, 'Rina Wijaya');
    assert.equal(typeof created.price, 'number');
    assert.equal(typeof created.qty, 'number');
    assert.equal(typeof created.shippingFee, 'number');
    assert.equal(typeof created.total, 'number');
    assert.equal(created.total, 165000);
    assert.equal('internalSecret' in created, false, 'internalSecret must not be exposed');

    // Persisted record must keep internalSecret for internal audit
    const stored = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    const savedOrder = stored.find((o) => o.id === created.id);
    assert.ok(savedOrder);
    assert.equal(savedOrder.total, 165000);
    assert.equal(savedOrder.internalSecret, 'top-secret-value');
  });
});

test('GET /orders/summary returns count, totalRevenue, and averageOrderValue', async () => {
  await withServer(sampleOrders, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/orders/summary`);
    assert.equal(res.status, 200);
    const summary = await res.json();
    assert.deepEqual(summary, {
      count: 2,
      totalRevenue: 305000,
      averageOrderValue: 152500,
    });
  });
});

test('GET /orders/summary handles empty order list', async () => {
  await withServer([], async (baseUrl) => {
    const res = await fetch(`${baseUrl}/orders/summary`);
    assert.equal(res.status, 200);
    const summary = await res.json();
    assert.deepEqual(summary, {
      count: 0,
      totalRevenue: 0,
      averageOrderValue: 0,
    });
  });
});
