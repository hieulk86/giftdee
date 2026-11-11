'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  T = require('./dist/order-ticket.js');
const { DOMImplementation, XMLSerializer } = require('@xmldom/xmldom');
const { Code128Reader, BitArray } = require('@zxing/library');
const vm = require('node:vm'),
  browser = { window: {} };
vm.runInNewContext(fs.readFileSync('dist/vendor/JsBarcode.code128-3.12.3.min.js', 'utf8'), browser);
const JsBarcode = browser.window.JsBarcode,
  sharp = require('sharp');
(async () => {
  const code = 'GG-TEST-D26708B867',
    o = {
      code,
      state: 'production',
      items: [{ productId: 'mug', productName: 'Ly khách gửi', quantity: 1, size: '325 ml' }],
      estimate: { total: 999 },
      proof: {
        revision: 2,
        hash: 'latest',
        items: [{ productId: 'mug', productName: 'Ly mẫu cuối', quantity: 3, size: '450 ml' }],
        quote: {
          lines: [{ productId: 'mug', quantity: 3, base: 100000, custom: 20000, twoSides: 0, twoSidesApplicable: false, subtotal: 360000 }],
          shipping: 30000,
          total: 390000,
        },
      },
      approval: { revision: 1, hash: 'old' },
    };
  const before = JSON.stringify(o),
    m = T.model(o);
  assert.equal(m.items[0].productName, 'Ly mẫu cuối');
  assert.equal(m.quantity, 3);
  assert.equal(m.quote.total, 390000);
  assert.equal(m.lines[0].productTotal, 300000);
  assert.equal(m.approved, false);
  o.approval = { revision: 2, hash: 'latest' };
  assert.equal(T.model(o).approved, true);
  o.approval = { revision: 1, hash: 'old' };
  assert.equal(JSON.stringify(o), before);
  assert.equal(T.model({ ...o, proof: null, approval: null }).quote.total, 999);
  assert.equal(T.money(null), 'Chờ xác nhận');
  assert.equal(T.money(undefined), 'Chờ xác nhận');
  assert.equal(T.date('2026-10-18'), '18/10/2026');
  assert.match(T.model({ ...o, proof: { ...o.proof, items: [{ productId: 'tote' }] } }).lines[0].name, /Cần đối chiếu/);
  assert.throws(() => T.barcode({}, ''));
  assert.throws(() => T.barcode({}, '<đơn>'));
  assert.throws(() => T.barcode({}, 'x'.repeat(49)));
  for (const value of [code, 'GG-TEST-0000000000', 'GG-TEST-ABCDEF1234']) {
    const doc = new DOMImplementation().createDocument('http://www.w3.org/2000/svg', 'svg', null),
      svg = doc.documentElement;
    svg.dataset = {};
    global.JsBarcode = (node, text, options) => JsBarcode(node, text, { ...options, xmlDocument: doc });
    T.barcode(svg, value);
    const xml = new XMLSerializer().serializeToString(svg);
    assert.equal(svg.dataset.orderCode, value);
    assert(xml.includes(value));
    const { data, info } = await sharp(Buffer.from(xml))
        .flatten({ background: 'white' })
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true }),
      row = new BitArray(info.width);
    const y = 40;
    for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * info.channels] < 128) row.set(x);
    assert.equal(new Code128Reader().decodeRow(y, row, new Map()).getText(), value);
    fs.mkdirSync('.qa/order-tickets', { recursive: true });
    fs.writeFileSync('.qa/order-tickets/' + value + '.svg', xml);
  }
  if (process.argv[2]) {
    const xml = fs.readFileSync(process.argv[2]),
      { data, info } = await sharp(xml).flatten({ background: 'white' }).greyscale().raw().toBuffer({ resolveWithObject: true }),
      row = new BitArray(info.width);
    for (let x = 0; x < info.width; x++) if (data[(40 * info.width + x) * info.channels] < 128) row.set(x);
    assert.equal(new Code128Reader().decodeRow(40, row, new Map()).getText(), process.argv[3]);
    console.log('PASS downloaded browser SVG independently decoded to ' + process.argv[3]);
  }
  console.log(
    'PASS stored quote/proof identity, exact revision approval, unknown price, quantity and no mutation; 3 rendered SVG Code128 barcodes independently decoded with ZXing.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
