const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const c = await browser.newContext({ viewport: { width, height: 900 } }),
        p = await c.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/api/orders', (r) => r.abort());
      await p.goto('http://127.0.0.1:4190');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      assert.equal(await p.locator('.product-card').count(), 17);
      const ids = ['engraved-pen', 'figurine-3d', 'hoodie', 'hawaiian-shirt', 'bandana', 'baseball-cap', 'lighter-3d', 'leather-wallet'];
      await p.locator('#search').fill('but khac ten');
      assert.equal(await p.locator('.product-card').count(), 1);
      await p.locator('#search').fill('');
      await (await require('./test/ui.cjs').showProduct(p, 'hoodie')).scrollIntoViewIfNeeded();
      await p.screenshot({ path: `qa-catalog-${width}.png` });
      for (const id of ids) {
        await (await require('./test/ui.cjs').showProduct(p, id)).click();
        await p.waitForFunction(() => document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert);
        assert.equal(await p.locator('#customPrice').textContent(), 'Chờ báo giá');
        await p.locator('#customName').fill('Tên thử');
        await p.locator('[data-face=back]').click();
        await p.locator('#customName').fill('Mặt sau');
        assert.match(await p.locator('#mockupStatus').textContent(), /2D/);
        assert(await p.locator('#view3d').isHidden());
        if (id === 'hoodie') await p.screenshot({ path: `qa-hoodie-${width}.png` });
        await p.locator('#customForm [type=submit]').click();
        assert.equal(await p.locator('#customDialog').evaluate((e) => e.open), false);
      }
      await p.reload();
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await p.locator('#cartOpen').click();
      assert.equal(await p.locator('.cart-item').count(), 8);
      assert.match(await p.locator('#cartSummary').textContent(), /Chờ báo giá/);
      assert.equal(await p.locator('.cart-faces img').count(), 16);
      await p.locator('#reviewRequest').click();
      await p.waitForSelector('#checkoutForm:not([hidden])');
      assert.match(await p.locator('#quoteSummary').textContent(), /Chờ shop xác nhận/);
      assert(!/NaN/.test(await p.locator('#quoteSummary').textContent()));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      await p.goto('http://127.0.0.1:4190/ai?product=figurine-3d');
      assert.equal(await p.locator('#aiProduct').inputValue(), 'figurine-3d');
      assert.match(await p.locator('#formatHint').textContent(), /chưa phải mô hình 3D/);
      console.log('PASS 18 products, 8 new editors, faces, reload/cart, null quotes, AI selector, no overflow/errors', width);
      await c.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
