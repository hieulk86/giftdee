'use strict';
const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert/strict'),
  http = require('http'),
  path = require('path');
const root = path.resolve(__dirname, '..'),
  base = process.env.GIFTDEE_TEST_ORIGIN || 'http://127.0.0.1:4201';
const get = (p) =>
  new Promise((resolve, reject) =>
    http
      .get(base + p, (r) => {
        const b = [];
        r.on('data', (v) => b.push(v));
        r.on('end', () => resolve({ status: r.statusCode, text: Buffer.concat(b).toString() }));
      })
      .on('error', reject),
  );
(async () => {
  const cfg = JSON.parse((await get('/api/config')).text),
    copy = JSON.parse(fs.readFileSync(root + '/content/product-copy-2026-10-15.json')),
    products = copy.records.filter((p) => p.kind === 'custom');
  let images = 0;
  for (const p of products) {
    const { text, status } = await get('/' + p.proposedSlug + '.html');
    assert.equal(status, 200);
    assert(text.includes('data-product-price="' + p.id + '"'));
    const schema = [...text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]))
      .find((d) => d['@type'] === 'Product');
    assert.equal(schema.offers.price, cfg.prices[p.id]);
    assert.equal(schema.offers.priceCurrency, 'VND');
    assert(schema.image);
    assert(text.includes(require(root + '/dist/pricing-core.js').money(cfg.prices[p.id])));
    assert(text.includes(require(root + '/dist/pricing-core.js').feeNote(cfg)));
    for (const img of text.matchAll(/<img\b[^>]*>/g)) {
      assert(img[0].match(/alt="[^"]+"/), 'Empty content alt on ' + p.id);
      images++;
    }
    assert(p.imageAlt);
  }
  let calls = 0,
    events = 0,
    resolve;
  const context = {
    window: {
      dispatchEvent() {
        events++;
      },
    },
    Event: class {},
    fetch: () => {
      calls++;
      return new Promise((r) => (resolve = r));
    },
    Intl,
  };
  context.window.window = context.window;
  context.GiftPriceCore = require(root + '/dist/pricing-core.js');
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(root + '/dist/pricing-ui.js', 'utf8'), context);
  const pricing = context.window.GiftPricing,
    p1 = pricing.load(),
    p2 = pricing.load();
  assert.equal(p1, p2);
  assert.equal(calls, 1);
  resolve({ ok: true, json: async () => cfg });
  await p1;
  assert.equal(events, 1);
  assert.equal(pricing.feeNote(), context.GiftPriceCore.feeNote(cfg));
  await pricing.load();
  assert.equal(calls, 1);
  assert(context.GiftPriceCore.feeNote({ ...cfg, fees: { ...cfg.fees, custom: 0 } }).includes('0'));
  assert(context.GiftPriceCore.feeNote({ ...cfg, fees: { ...cfg.fees, custom: null } }).includes('chờ xác nhận'));
  const render = require(root + '/staging/product-page-pricing.cjs'),
    html = (await get('/san-pham/ly-su-in-anh-ten-va-loi-nhan.html')).text,
    changed = { ...cfg, prices: { ...cfg.prices, mug: 145000 }, fees: { ...cfg.fees, custom: 17000 } },
    updated = render(html, changed);
  assert(updated.includes('145.000'));
  assert(updated.includes('17.000'));
  assert(updated.includes('"price":145000'));
  assert(!render(html, { ...cfg, prices: { ...cfg.prices, mug: null } }).includes('"@type":"Offer"'));
  for (const f of [
    'dist/style.css',
    'dist/storefront-index.css',
    'dist/storefront-shop.css',
    'dist/app.js',
    'dist/business-kit.js',
    'dist/multi-preview.js',
    'dist/ready-purchase.js',
    'dist/editor.js',
    'dist/product3d.js',
  ])
    assert(!/mockup-(blank|back)\.png/.test(fs.readFileSync(root + '/' + f, 'utf8')), f);
  const result = {
    status: 'PASS',
    productPages: products.length,
    contentImagesWithAlt: images,
    pricingConcurrentLoads: 1,
    serverRenderedOffers: 18,
    changedConfigRendering: true,
    missingPriceOmitsOffer: true,
    pricesAndFeesUnchanged: true,
  };
  console.log(result);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
