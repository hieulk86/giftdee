const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 } }),
        p = await context.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4190/');
      await p.waitForSelector('#giftRecipient');
      assert.equal(await p.locator('.product-card').count(), 17);
      assert.equal(await p.locator('.product-card h3').filter({ hasText: 'Áo thun dấu ấn' }).count(), 1);
      assert.equal(await p.locator('[data-custom=shirt]').count(), 0);
      await p.evaluate(async () => {
        await DeviceStore.put('drafts', 'product:shirt', {
          productId: 'shirt',
          size: 'XS',
          productColor: 'original',
          quantity: 2,
          editorState: {
            faces: {
              front: {
                name: 'Bản nháp cũ',
                message: '',
                color: '#283ed4',
                font: 'Be Vietnam Pro',
                image: '',
                transform: { scale: 0.7, x: 0.5, y: 0.35 },
              },
              back: {
                name: 'Sau bản nháp',
                message: '',
                color: '#283ed4',
                font: 'Be Vietnam Pro',
                image: '',
                transform: { scale: 0.7, x: 0.5, y: 0.35 },
              },
            },
            face: 'front',
            printMode: 'faces',
          },
        });
      });
      await (await require('./test/ui.cjs').showProduct(p, 'hk-oversize')).click();
      await p.waitForFunction(() => !document.querySelector('#customForm').inert && GiftNewProducts.ready('hk-oversize'));
      assert.equal(await p.locator('#customName').inputValue(), 'Bản nháp cũ');
      await p.locator('#studio-tab-product').click();
      await p.locator('#customSize').selectOption('L');
      await p.locator('.product-color-option:has([value="hk-white"])').click();
      await p.locator('#studio-tab-text').click();
      assert.equal(await p.locator('#customTitle').textContent(), 'Áo thun dấu ấn');
      assert.equal(await p.locator('[name=productColor]').count(), 14);
      await p.locator('#customName').fill('Mặt trước còn nguyên');
      await p.locator('[data-face=back]').click();
      await p.locator('#customName').fill('Mặt sau còn nguyên');
      await p.locator('#customForm [type=submit]').click();
      const oldId = await p.evaluate(() => {
        const i = cart[0];
        i.productId = 'shirt';
        i.size = 'XS';
        i.productColor = 'original';
        localStorage.setItem(STORAGE, JSON.stringify(cart));
        return i.id;
      });
      await p.reload();
      await p.waitForSelector('#giftRecipient');
      await p.locator('#cartOpen').click();
      await p.getByRole('button', { name: 'Sửa Áo thun dấu ấn', exact: true }).click();
      await p.waitForFunction(() => !document.querySelector('#customForm').inert && document.querySelector('#customDialog').open);
      assert.equal(await p.evaluate(() => selected.id), 'hk-oversize');
      assert.equal(await p.locator('#customSize').inputValue(), '');
      assert.equal(await p.locator('[name=productColor]:checked').count(), 0);
      assert.equal(await p.evaluate(() => GiftEditor.snapshot().faces.front.name), 'Mặt trước còn nguyên');
      assert.equal(await p.evaluate(() => GiftEditor.snapshot().faces.back.name), 'Mặt sau còn nguyên');
      await p.locator('#studio-tab-product').click();
      await p.locator('#customSize').selectOption('L');
      await p.locator('.product-color-option:has([value="hk-white"])').click();
      if (width === 390) await p.screenshot({ path: 'qa-shirt-merged-390.png' });
      await p.locator('#customForm [type=submit]').click();
      assert.deepEqual(await p.evaluate(() => cart.map((i) => [i.id, i.productId, i.size, i.productColor])), [
        [oldId, 'hk-oversize', 'L', 'hk-white'],
      ]);
      await p.reload();
      await p.waitForSelector('#giftRecipient');
      assert.equal(await p.evaluate(() => cart[0].productId), 'hk-oversize');
      const rejected = await p.evaluate(async () => {
        const session = await (await fetch('/api/session')).json();
        const i = structuredClone(cart[0]);
        i.productId = 'shirt';
        const r = await fetch('/api/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf },
          body: JSON.stringify({ items: [i] }),
        });
        return r.status;
      });
      assert.equal(rejected, 400);
      await p.goto('http://127.0.0.1:4190/ai.html?product=shirt');
      assert.equal(await p.locator('#aiProduct').inputValue(), 'hk-oversize');
      assert.equal(await p.locator('#aiProduct option[value=shirt]').count(), 0);
      assert.deepEqual(errors, []);
      console.log('PASS merged catalogue, Oversize variants, legacy cart both faces and same item ID, reload, AI legacy link', width);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
