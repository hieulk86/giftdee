const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' }),
        p = await c.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4190/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      // Every concept product shows the 350.000 ₫ sample price.
      const prices = await p.evaluate(() => PRODUCTS.filter((p) => p.concept && !p.retired).map((p) => p.price));
      assert(prices.length >= 12);
      assert(prices.every((p) => p === 350000));
      assert.equal(await p.locator('.price').filter({ hasText: 'Chờ báo giá' }).count(), 0);
      assert.equal(await p.locator('.product-card h3').filter({ hasText: 'Áo Baby Tee 250 GSM' }).count(), 0);
      await p.locator('#products').scrollIntoViewIfNeeded();
      // The catalogue is paginated: collect the photo frames of every page.
      const live = await p.evaluate(() => PRODUCTS.filter((x) => !x.retired).length);
      const pageButtons = p.locator(
        '#productsPagination button[aria-label^="Trang "]:not([aria-label="Trang sau"]):not([aria-label="Trang trước"])',
      );
      const cards = [];
      for (let i = 0; i < (await pageButtons.count()); i++) {
        await pageButtons.nth(i).click();
        cards.push(
          ...(await p.locator('.product-card .product-photo').evaluateAll((es) =>
            es.map((e) => {
              const r = e.getBoundingClientRect();
              return { ratio: r.width / r.height, bg: getComputedStyle(e).backgroundColor };
            }),
          )),
        );
      }
      await pageButtons.first().click();
      assert.equal(cards.length, live);
      for (const c of cards) {
        assert(Math.abs(c.ratio - 1) < 0.01);
        assert.equal(c.bg, cards[0].bg, 'every card shares one frame colour');
      }
      for (const id of ['mug', 'tote', 'keychain']) {
        const ratio = await p
          .locator('.product-card')
          .filter({ has: p.locator('[data-custom="' + id + '"]') })
          .locator('.product-image')
          .evaluate((e) => e.clientWidth / e.clientHeight);
        assert(Math.abs(ratio - 1) < 0.02, id + ' catalog photo is square');
      }
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.screenshot({ path: 'output/qa-catalog-harmony-' + width + '.png', fullPage: true });
      for (const id of ['mug', 'tote', 'keychain']) {
        await ui.openCustomiser(p, id);
        await p.waitForFunction(() => !document.querySelector('#customForm').inert);
        await (await ui.reveal(p, '#customName')).fill('Quà của bạn');
        for (const face of ['front', 'back']) {
          await p.locator('[data-face="' + face + '"]').click();
          assert.equal(await p.locator('#previewCanvas').evaluate((e) => e.width), 720);
          if (width === 390) await p.locator('#preview').screenshot({ path: 'output/qa-proportions-' + id + '-' + face + '.png' });
        }
        await p.locator('[data-close=customDialog]').click();
      }
      assert.deepEqual(errors, []);
      console.log('PASS all square shared frames, square catalog photos, 3 products both faces, no overflow', width);
      await c.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
