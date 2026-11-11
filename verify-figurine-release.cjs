const assert = require('node:assert/strict'),
  { DatabaseSync } = require('node:sqlite'),
  { releaseKey, createReleaseQueue } = require('./staging/figurine-release.cjs');
const meshHash = 'a'.repeat(64),
  order = {
    id: 'order-test',
    ownerId: 'customer-test',
    sample: true,
    state: 'awaiting_approval',
    proof: { hash: 'proof-v1', revision: 1, items: [{ id: 'figure-item', productId: 'figurine-3d', figurine: { meshHash } }] },
    approval: { hash: 'proof-v1', revision: 1 },
    payment: { status: 'paid', dueNow: 175000, realPaidAmount: 175000 },
  },
  model = { itemId: 'figure-item', orderId: order.id, ownerId: order.ownerId, meshHash, status: 'ready' };
assert(releaseKey(order, model));
for (const next of [
  { approval: null },
  { payment: { ...order.payment, status: 'pending' } },
  { payment: { ...order.payment, realPaidAmount: 1 } },
  { state: 'cancelled' },
  { approval: { hash: 'old-proof', revision: 0 } },
])
  assert.throws(() => releaseKey({ ...order, ...next }, model));
assert.throws(() => releaseKey(order, { ...model, ownerId: 'other-customer' }));
assert.throws(() => releaseKey(order, { ...model, meshHash: 'b'.repeat(64) }));
const sample = { ...order, payment: { ...order.payment, status: 'simulated', realPaidAmount: 0, simulatedAmount: 175000 } };
assert.throws(() => releaseKey(sample, model));
assert(releaseKey(sample, model, { allowSimulation: true }));
assert.throws(() => releaseKey({ ...sample, sample: false }, model, { allowSimulation: true }));
const db = new DatabaseSync(':memory:'),
  q = createReleaseQueue(db),
  first = q.enqueue(order, model),
  second = q.enqueue(order, model);
assert.equal(first.key, second.key);
assert.equal(db.prepare('SELECT COUNT(*) AS count FROM figurine_stl_queue').get().count, 1);
assert.throws(() => q.enqueue({ ...order, approval: null }, model));
assert.equal(db.prepare('SELECT COUNT(*) AS count FROM figurine_stl_queue').get().count, 1);
db.close();
console.log(
  'PASS isolated release tests: payment/deposit, exact approval revision, owner/order binding, immutable mesh hash, cancelled state, simulation opt-in, no duplicate queue jobs. No real orders or STL generated.',
);
