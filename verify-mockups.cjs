const ui = require('./test/ui.cjs');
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
      // shirt is retired (merged into hk-oversize) and must not be listed.
      const groups = {
        clothing: ['hoodie', 'hawaiian-shirt', 'hk-oversize', 'hk-baby-tee', 'hk-long-sleeve', 'hk-sweater'],
        accessories: ['tote', 'keychain', 'bandana', 'baseball-cap', 'leather-wallet', 'phone-case'],
        drinkware: ['mug', 'tumbler'],
        engraved: ['engraved-pen', 'lighter-3d'],
        keepsake: ['frame', 'figurine-3d'],
      };
      for (const [key, ids] of Object.entries(groups)) {
        await p.locator(`[data-filter="${key}"]`).click();
        assert.deepEqual((await ui.catalogIds(p)).sort(), ids.sort(), key);
        assert.equal(await p.locator(`[data-filter="${key}"]`).getAttribute('aria-pressed'), 'true');
      }
      await p.locator('[data-filter=all]').click();
      await (await ui.showProduct(p, 'hoodie')).scrollIntoViewIfNeeded();
      await p.screenshot({ path: `output/qa-mockup-catalog-${width}.png` });
      // figurine-3d has its own reference-photo page (covered in verify-catalog.cjs).
      for (const id of ['engraved-pen', 'hoodie', 'hawaiian-shirt', 'bandana', 'baseball-cap', 'lighter-3d', 'leather-wallet']) {
        await ui.openCustomiser(p, id);
        await p.waitForFunction(
          (id) =>
            document.querySelector('#customDialog').open &&
            !document.querySelector('#customForm').inert &&
            GiftNewProducts.ready(id) &&
            !document.querySelector('#previewCanvas').hidden,
          id,
        );
        // The concept disclaimer now lives in the mockup status line.
        await p.waitForFunction(() => /Minh họa bố cục 2D/.test(document.querySelector('#mockupStatus').textContent));
        const front = await p.locator('#previewCanvas').evaluate((e) => e.toDataURL());
        await (await ui.reveal(p, '#customName')).fill('An');
        assert.notEqual(await p.locator('#previewCanvas').evaluate((e) => e.toDataURL()), front);
        if (width === 390) await p.locator('#preview').screenshot({ path: `output/qa-mockup-${id}-front.png` });
        // bandana prints on the front only.
        assert.equal(await p.locator('[data-face=back]').isVisible(), id !== 'bandana', id);
        if (id !== 'bandana') {
          await p.locator('[data-face=back]').click();
          const back = await p.locator('#previewCanvas').evaluate((e) => e.toDataURL());
          assert.notEqual(front, back);
          await (await ui.reveal(p, '#customName')).fill('Bình');
          if (width === 390) await p.locator('#preview').screenshot({ path: `output/qa-mockup-${id}-back.png` });
        }
        await p.locator('#customForm [type=submit]').click();
        await p.waitForFunction(() => !document.querySelector('#customDialog').open);
      }
      await ui.savedCart(p);
      await p.reload();
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await p.locator('#cartOpen').click();
      await p.waitForFunction(() => document.querySelectorAll('.cart-item').length === 7);
      assert.equal(await p.locator('.cart-faces img').count(), 13);
      await p.waitForFunction(() => /Tổng tiền/.test(document.querySelector('#cartSummary').textContent));
      assert(!/NaN|undefined/.test(await p.locator('#cartSummary').textContent()));
      await p.locator('#reviewRequest').click();
      await p.waitForSelector('#checkoutForm:not([hidden])');
      const quote = await p.locator('#quoteSummary').textContent();
      assert.match(quote, /Áo hoodie[\s\S]*Ví da/);
      assert(!/NaN|undefined/.test(quote));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      console.log('PASS categories, 7 loaded 2D mockups, artwork composite, 13 distinct faces, cart reload/quote, mobile fit', width);
      await c.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
