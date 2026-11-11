'use strict';
// Newer catalogue products (2D layout editors): sample price, faces, cart, quote totals, figurine handoff.
const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
const base = process.env.GIFTDEE_TEST_ORIGIN || 'http://127.0.0.1:4190';
// Products edited with the 2D layout editor. bandana prints on one side only.
const ids = ['engraved-pen', 'hoodie', 'hawaiian-shirt', 'bandana', 'baseball-cap', 'lighter-3d', 'leather-wallet'];
const oneSided = ['bandana'];

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [360, 390, 1440]) {
      const c = await browser.newContext({ viewport: { width, height: 900 } }),
        p = await c.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/api/orders', (r) => r.abort()); // never create an order
      await p.goto(base + '/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      const { live, config } = await p.evaluate(async () => ({
        live: PRODUCTS.filter((x) => !x.retired).length,
        config: await GiftPricing.load(),
      }));
      assert.match(await p.locator('.catalog-page-summary').first().textContent(), new RegExp(`/ ${live} sản phẩm`));
      await p.locator('#search').fill('but khac ten');
      assert.deepEqual(await p.$$eval('#products [data-custom]', (a) => a.map((x) => x.dataset.custom)), ['engraved-pen']);
      await p.locator('#search').fill('');

      for (const id of ids) {
        await ui.openCustomiser(p, id);
        const money = (n) => n.toLocaleString('vi-VN').replace(/,/g, '.') + ' ₫';
        assert.equal(
          (await p.locator('#customPrice').textContent()).replace(/\s/g, ' '),
          money(config.prices[id] + config.fees.custom),
          id,
        );
        await p.waitForFunction(() => /2D/.test(document.querySelector('#mockupStatus').textContent));
        assert(await p.locator('#view3d').isHidden(), id + ' has no 3D view');
        await (await ui.reveal(p, '#customName')).fill('Tên thử');
        assert.equal(await p.locator('[data-face=back]').isVisible(), !oneSided.includes(id), id + ' back face');
        if (!oneSided.includes(id)) {
          await p.locator('[data-face=back]').click();
          await (await ui.reveal(p, '#customName')).fill('Mặt sau');
        }
        if (id === 'hoodie') await p.screenshot({ path: `output/qa-hoodie-${width}.png` });
        await p.locator('#customForm [type=submit]').click();
        await p.waitForFunction(() => !document.querySelector('#customDialog').open);
      }
      await ui.savedCart(p);

      // Figurine requests start on their own page (reference photos), not in the print customiser.
      await (await ui.showProduct(p, 'figurine-3d')).click();
      await p.waitForURL('**/figurine.html');

      // Cart after reload: one line per product, two face previews except one-sided products, totals from config.
      await p.goto(base + '/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await p.locator('#cartOpen').click();
      await p.waitForFunction((n) => document.querySelectorAll('.cart-item').length === n, ids.length);
      assert.equal(await p.locator('.cart-faces img').count(), ids.length * 2 - oneSided.length);
      const twoSided = ids.length - oneSided.length;
      const expected = ids.reduce((s, id) => s + config.prices[id], 0) + ids.length * config.fees.custom + twoSided * config.fees.twoSides;
      await p.waitForFunction(() => /Tổng tiền/.test(document.querySelector('#cartSummary').textContent));
      const summary = (await p.locator('#cartSummary').textContent()).replace(/\s/g, ' ');
      const vnd = (n) => n.toLocaleString('vi-VN').replace(/,/g, '.');
      assert(summary.includes(vnd(expected - ids.length * config.fees.custom - twoSided * config.fees.twoSides)), summary);
      assert(summary.includes(vnd(twoSided * config.fees.twoSides)), summary);
      await p.locator('#reviewRequest').click();
      await p.waitForSelector('#checkoutForm:not([hidden])');
      const quote = await p.locator('#quoteSummary').textContent();
      assert.match(quote, /Bút khắc tên/);
      assert(!/NaN|undefined/.test(quote));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.screenshot({ path: `output/qa-catalog-${width}.png` });

      // The Goblin studio accepts the figurine as a target and explains it is a 2D reference only.
      await p.goto(base + '/ai?product=figurine-3d');
      assert.deepEqual(await p.$$eval('[name=aiProducts]:checked', (a) => a.map((e) => e.value)), ['figurine-3d']);
      assert.match(await p.locator('#formatHint').textContent(), /chưa phải mô hình 3D/);
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${ids.length} 2D-editor products: sample prices, faces, cart previews, quote totals, figurine page, AI hint, no overflow/errors`,
        width,
      );
      await c.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
