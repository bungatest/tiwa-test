const fs = require('fs');

function readOrders(dataFile) {
  const raw = fs.readFileSync(dataFile, 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('Order data file must contain a JSON array');
  }
  return parsed;
}

function writeOrders(dataFile, orders) {
  fs.writeFileSync(dataFile, JSON.stringify(orders, null, 2), 'utf8');
}

module.exports = { readOrders, writeOrders };
