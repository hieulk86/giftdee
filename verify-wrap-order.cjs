const fs = require('fs'),
  assert = require('node:assert/strict'),
  crypto = require('crypto');
const data = JSON.parse(fs.readFileSync('.staging/qa-wrap-export.json', 'utf8')),
  base = 'http://127.0.0.1:4199';
let cookie, csrf;
async function req(url, b) {
  const r = await fetch(base + url, {
    method: b ? 'POST' : 'GET',
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(b ? { 'Content-Type': 'application/json', Origin: base, 'X-CSRF-Token': csrf } : {}),
    },
    body: b ? JSON.stringify(b) : undefined,
  });
  if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
  const v = await r.json();
  assert(r.ok, JSON.stringify(v));
  return v;
}
(async () => {
  assert.equal(data.items.length, 1);
  const item = data.items[0];
  assert.equal(item.wrapDesign.transform.scale, 3);
  assert.equal(item.wrapDesign.wrap.offset, 0);
  const original = Buffer.from(data.originals[item.wrapDesign.originalId].split(',')[1], 'base64');
  assert(original.equals(fs.readFileSync('.staging/qa-wrap-fixture.png')));
  csrf = (await req('/api/session')).csrf;
  const q = await req('/api/quote', { items: data.items });
  const saved = await req('/api/orders', {
    idempotencyKey: 'wrap-sync-regression-' + Date.now(),
    configVersion: q.configVersion,
    acknowledged: true,
    customer: { name: 'Khách kiểm thử bình', phone: '0900000000', address: 'Địa chỉ giả', province: 'Tỉnh thử' },
    items: data.items,
    originals: data.originals,
  });
  const order = await req('/api/orders/' + saved.id),
    w = order.items[0].sides.wrap;
  assert.equal(w.transform.scale, 3);
  assert.equal(w.wrap.offset, 0);
  const persisted = Buffer.from(await (await fetch(base + w.original, { headers: { Cookie: cookie } })).arrayBuffer());
  assert(persisted.equals(original));
  for (const side of ['front', 'back']) {
    const r = await fetch(base + order.items[0].previews[side], { headers: { Cookie: cookie } });
    assert.equal(r.status, 200);
    assert((await r.arrayBuffer()).byteLength > 1000);
  }
  console.log(
    'PASS isolated fake order: zoom300/offset0, both fresh previews accessible, original image identical SHA256 ' +
      crypto.createHash('sha256').update(original).digest('hex'),
  );
  fs.writeFileSync(
    'qa-wrap-order-result.json',
    JSON.stringify(
      {
        sample: true,
        scale: 3,
        offset: 0,
        originalSha256: crypto.createHash('sha256').update(original).digest('hex'),
        previewsPresent: true,
      },
      null,
      2,
    ),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
