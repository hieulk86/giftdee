const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [390, 360]) {
      const p = await b.newPage({ viewport: { width, height: 844 } }),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4187');
      await p.waitForFunction(() => GiftFonts.ready);
      await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
      await p.locator('#customName').fill('Gói Ghém');
      assert.equal(await p.locator('[name=color]:checked').inputValue(), '#ffffff');
      const front = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
      await p.locator('[data-face=back]').click();
      assert.notEqual(front, await p.locator('#previewCanvas').evaluate((c) => c.toDataURL()));
      await p.locator('#customName').fill('Mặt sau');
      await p.locator('#studio-tab-size').click();
      assert.equal(await p.locator('.size-table tbody tr').count(), 13);
      assert.equal(await p.locator('#customSize option').count(), 13);
      await p.locator('[data-pick-size="2XL"]').click();
      assert.equal(await p.locator('#customSize').inputValue(), '2XL');
      assert((await p.locator('#previewSize').textContent()).includes('2XL'));
      assert.equal(
        await p
          .locator('.size-table tbody tr')
          .filter({ has: p.locator('[data-pick-size="2XL"]') })
          .innerText(),
        '2XL\t59\t77\t90–100\t186–190',
      );
      await p.locator('.studio-panels').evaluate((el) => (el.scrollTop = 0));
      await p.screenshot({ path: 'output/supplier-shirt-size-' + width + '.png' });
      assert(
        await p.evaluate(
          () => document.querySelector('.studio-panels').scrollWidth <= document.querySelector('.studio-panels').clientWidth + 1,
        ),
      );
      await p.locator('[data-pick-size="100"]').click();
      await p.locator('#customForm [type=submit]').click();
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1'))[0].size), '100');
      await p.reload();
      assert.equal(await p.locator('#cartOpen span').textContent(), '1');
      await (await require('./test/ui.cjs').showProduct(p, 'mug')).click();
      assert(!(await p.locator('#studio-tab-size').isVisible()));
      assert.deepEqual(errors, []);
      console.log('PASS supplied front/back, all 13 sizes, size selection/cart, no horizontal overflow: ' + width);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
