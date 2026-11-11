const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of process.env.QA_WIDTH ? [Number(process.env.QA_WIDTH)] : [360, 390, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 950 } }),
        p = await c.newPage(),
        errors = [];
      p.setDefaultTimeout(20000);
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/api/orders', (r) => r.abort());
      await p.goto('http://127.0.0.1:4190/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      const groups = {
        clothing: ['shirt', 'hoodie', 'hawaiian-shirt', 'hk-oversize', 'hk-baby-tee', 'hk-long-sleeve', 'hk-sweater'],
        accessories: ['tote', 'keychain', 'bandana', 'baseball-cap', 'leather-wallet'],
        drinkware: ['mug', 'tumbler'],
        engraved: ['engraved-pen', 'lighter-3d'],
        keepsake: ['frame', 'figurine-3d'],
      };
      for (const [key, ids] of Object.entries(groups)) {
        await p.locator(`[data-filter="${key}"]`).click();
        assert.deepEqual(await p.locator('.product-add').evaluateAll((es) => es.map((e) => e.dataset.custom).sort()), ids.sort());
        assert.equal(await p.locator(`[data-filter="${key}"]`).getAttribute('aria-pressed'), 'true');
      }
      await p.locator('[data-filter=all]').click();
      await (await require('./test/ui.cjs').showProduct(p, 'hoodie')).scrollIntoViewIfNeeded();
      await p.screenshot({ path: `qa-mockup-catalog-${width}.png` });
      for (const id of [
        'engraved-pen',
        'figurine-3d',
        'hoodie',
        'hawaiian-shirt',
        'bandana',
        'baseball-cap',
        'lighter-3d',
        'leather-wallet',
      ]) {
        await (await require('./test/ui.cjs').showProduct(p, id)).click();
        await p.waitForFunction(
          (id) =>
            document.querySelector('#customDialog').open &&
            !document.querySelector('#customForm').inert &&
            GiftNewProducts.ready(id) &&
            !document.querySelector('#previewCanvas').hidden,
          id,
        );
        assert.match(await p.locator('#conceptNotice').textContent(), /Mockup AI minh họa/);
        const front = await p.locator('#previewCanvas').evaluate((e) => e.toDataURL());
        await p.locator('#customName').fill('An');
        assert.notEqual(await p.locator('#previewCanvas').evaluate((e) => e.toDataURL()), front);
        if (width === 390) await p.locator('#preview').screenshot({ path: `qa-mockup-${id}-front.png` });
        await p.locator('[data-face=back]').click();
        const back = await p.locator('#previewCanvas').evaluate((e) => e.toDataURL());
        assert.notEqual(front, back);
        await p.locator('#customName').fill('Bình');
        if (width === 390) await p.locator('#preview').screenshot({ path: `qa-mockup-${id}-back.png` });
        await p.locator('#customForm [type=submit]').click();
        assert.equal(await p.locator('#customDialog').evaluate((e) => e.open), false);
      }
      await p.reload();
      await p.locator('#cartOpen').click();
      assert.equal(await p.locator('.cart-item').count(), 8);
      assert.equal(await p.locator('.cart-faces img').count(), 16);
      assert.match(await p.locator('#cartSummary').textContent(), /Chờ báo giá/);
      await p.locator('#reviewRequest').click();
      await p.waitForSelector('#checkoutForm:not([hidden])');
      assert.match(await p.locator('#quoteSummary').textContent(), /Chờ shop xác nhận/);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      console.log(
        'PASS categories, 8 real loaded mockup pairs, artwork composite, 16 distinct faces, cart reload/quote, mobile fit',
        width,
      );
      await c.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
