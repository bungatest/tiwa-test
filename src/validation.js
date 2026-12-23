function parseStrictNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function validateShippingFee(value) {
  const fee = parseStrictNumber(value);
  if (fee === null || fee < 0) {
    throw new Error('SHIPPING_FEE must be a finite number >= 0');
  }
  return fee;
}

function validateOrderInput(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Request body must be a JSON object' };
  }

  if (typeof input.customer !== 'string') {
    return { ok: false, error: 'customer must be a non-empty string' };
  }
  const customer = input.customer.trim();
  if (customer === '') {
    return { ok: false, error: 'customer must be a non-empty string' };
  }

  const price = parseStrictNumber(input.price);
  if (price === null || price <= 0) {
    return { ok: false, error: 'price must be a finite number greater than 0' };
  }

  const qty = parseStrictNumber(input.qty);
  if (qty === null || qty <= 0) {
    return { ok: false, error: 'qty must be a finite number greater than 0' };
  }

  return {
    ok: true,
    value: { customer, price, qty },
  };
}

module.exports = { validateOrderInput, validateShippingFee };
