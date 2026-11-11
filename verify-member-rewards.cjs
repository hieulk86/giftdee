'use strict';
const assert = require('node:assert/strict'),
  { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(':memory:');
db.exec(
  "CREATE TABLE members(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT,salt TEXT,password_hash TEXT,created_at INTEGER);CREATE TABLE sessions(hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,csrf TEXT,expires INTEGER);INSERT INTO members VALUES('old','old@example.test','Existing','salt','hash',123);",
);
const fail = (message, status = 400) => {
  throw Object.assign(Error(message), { status });
};
const auth = require('./staging/member-auth.cjs')({ db, body: async (req) => req.payload, json: () => {}, fail }),
  r = auth.rewards;
assert.equal(db.prepare('SELECT email,password_hash FROM members WHERE id=?').get('old').password_hash, 'hash');
assert.equal(r.balance('old'), 0);
assert.equal(db.prepare('SELECT phone FROM members WHERE id=?').get('old').phone, null);
db.prepare('INSERT INTO members(id,email,name,salt,password_hash,created_at) VALUES(?,?,?,?,?,?)').run(
  'new',
  'new@example.test',
  'New',
  'salt',
  'hash',
  1,
);
const tx = (fn) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    fn();
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
};
tx(() => {
  r.grant('new');
  r.grant('new');
});
assert.equal(r.balance('new'), 1000000);
assert.equal(r.summary('new').history.length, 1);
for (const [total, amount] of [
  [0, 0],
  [1, 0],
  [200000, 30000],
  [333333, 49999],
  [333334, 50000],
  [500000, 50000],
  [1000000, 50000],
]) {
  const q = r.quote({ total }, 'new');
  assert.equal(q.credit.amount, amount);
  assert.equal(q.total, total - amount);
}
assert.equal(r.quote({ total: null }, 'new').total, null);
assert.equal(r.quote({ total: null }, 'new').credit.amount, 0);
assert.equal(r.quote({ total: 500000 }, 'anonymous').credit.amount, 0);
const q = r.quote({ total: 500000 }, 'new');
tx(() => r.spend('new', 'order-a', q));
assert.equal(r.balance('new'), 950000);
assert.throws(() => tx(() => r.spend('new', 'order-a', q)));
assert.equal(r.balance('new'), 950000);
assert.throws(() =>
  tx(() => {
    r.spend('new', 'rollback', q);
    throw Error('Save failed');
  }),
);
assert.equal(r.balance('new'), 950000);
tx(() => {
  const adjusted = r.reprice({ total: 100000 }, 'new', 'order-a', 2);
  assert.equal(adjusted.credit.amount, 15000);
  assert.equal(adjusted.total, 85000);
});
assert.equal(r.balance('new'), 985000);
tx(() => {
  assert.equal(r.reprice({ total: 700000 }, 'new', 'order-a', 3).credit.amount, 15000);
});
assert.equal(r.balance('new'), 985000);
tx(() => {
  r.release('new', 'order-a');
  r.release('new', 'order-a');
});
assert.equal(r.balance('new'), 1000000);
for (let i = 0; i < 20; i++) tx(() => r.spend('new', 'spend-' + i, r.quote({ total: 500000 }, 'new')));
assert.equal(r.balance('new'), 0);
assert.equal(r.quote({ total: 500000 }, 'new').credit.amount, 0);
assert.throws(
  () => tx(() => r.spend('new', 'forged', { grossTotal: 500000, credit: { amount: 50000 } })),
  (e) => e.status === 409,
);
assert.equal(r.balance('new'), 0);
assert.equal(r.balance('old'), 0);
db.close();
console.log(
  'PASS welcome once, old-account migration unchanged, cap/rounding/unknown price/guest, atomic debit, duplicate/rollback protection, proof repricing, cancellation return once, exhaustion/no overdraft, account isolation.',
);
