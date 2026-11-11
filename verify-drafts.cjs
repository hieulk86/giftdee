const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const ctx = await b.newContext({ viewport: { width, height: 900 } }),
        p = await ctx.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      console.log('start', width);
      await p.goto('http://127.0.0.1:4187');
      await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
      console.log('opened', width);
      await p.locator('#customName').fill('Mặt trước');
      await p.locator('#studio-tab-product').click();
      await p.locator('#customSize').selectOption('L');
      await p.locator('#studio-tab-image').click();
      await p.locator('#customImage').setInputFiles('dist/assets/shirt-supplier-front-back.jpg');
      await p.waitForFunction(() => GiftImageAPI.capture().photo && !filePending);
      await p.evaluate(() => {
        Object.assign(GiftEditor.transform, { scale: 0.6, x: 0.55, y: 0.5 });
        GiftEditor.changeText('rotation', 37);
        GiftEditor.changeText('scale', 1.4);
      });
      const original = await p.evaluate(() => imageData);
      await p.locator('#customImage').setInputFiles({ name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') });
      await p.waitForFunction(() => !filePending);
      assert.equal(await p.evaluate(() => imageData), original);
      await p.locator('#customImage').setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024) });
      assert.equal(await p.evaluate(() => imageData), original);
      await p.locator('[data-face=back]').click();
      await p.locator('#studio-tab-text').click();
      await p.locator('#customName').fill('Mặt sau');
      console.log('saving', width);
      await p.evaluate(() => DraftManager.save());
      console.log('saved', width);
      await p.locator('[data-close=customDialog]').click();
      await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Mặt sau');
      await p.reload();
      await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Mặt sau');
      assert.equal(await p.locator('#customSize').inputValue(), 'L');
      await p.locator('[data-face=front]').click();
      assert.equal(await p.locator('#customName').inputValue(), 'Mặt trước');
      assert.deepEqual(await p.evaluate(() => ({ ...GiftEditor.transform })), { scale: 0.6, x: 0.55, y: 0.5 });
      assert.equal(await p.evaluate(() => GiftEditor.current.textTransform.rotation), 37);
      assert.equal(await p.evaluate(() => GiftEditor.current.textTransform.scale), 1.4);
      assert.equal(await p.evaluate(() => imageData), original);
      await p.locator('#customForm [type=submit]').click();
      await p.locator('#cartOpen').click();
      await p.locator('.cart-edit').click();
      await p.waitForFunction(
        () =>
          document.querySelector('#customDialog').open &&
          !document.querySelector('#customForm').inert &&
          document.querySelector('#customName').value === 'Mặt trước',
      );
      await p.locator('#customName').fill('Đã sửa');
      await p.locator('#customForm [type=submit]').click();
      await p.locator('#cartOpen').click();
      assert.equal(await p.locator('.cart-item').count(), 1);
      assert.equal(await p.locator('.cart-faces img').count(), 2);
      await p.screenshot({ path: `qa-drafts-${width}.png` });
      assert.equal(await p.evaluate(() => cart[0].faces.front.name), 'Đã sửa');
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log('PASS drafts/cart/upload regression', width);
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
