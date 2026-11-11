const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const [width, height] of [
      [1366, 768],
      [390, 844],
      [360, 640],
    ]) {
      const p = await b.newPage({ viewport: { width, height } }),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4187');
      await p.waitForFunction(() => GiftFonts.ready);
      await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
      await p.getByRole('tab', { name: 'Chữ', exact: true }).click();
      await p.locator('#customName').fill('Thương gửi Mẹ');
      await p.locator('#customFont').selectOption('Lora');
      const before = await p.locator('#preview').boundingBox();
      await p.getByRole('tab', { name: 'Ảnh', exact: true }).click();
      await p.locator('#customImage').setInputFiles('dist/assets/hero.png');
      await p.waitForFunction(() => GiftEditor.wrap?.photo);
      await p.locator('#view3d').click();
      await p.getByRole('tab', { name: 'Sản phẩm', exact: true }).click();
      await p.locator('#quantity').fill('2');
      await p.locator('#tumblerSpecs summary').click();
      await p.getByRole('tab', { name: 'Ảnh', exact: true }).click();
      await p.locator('#wrapTools summary').click();
      await p.locator('#downloadPrintSize').scrollIntoViewIfNeeded();
      const after = await p.locator('#preview').boundingBox();
      assert(Math.abs(before.y - after.y) < 2);
      const footer = await p.locator('.studio-footer').boundingBox();
      assert(footer.y + footer.height <= height + 1);
      assert(
        await p.evaluate(
          () => document.querySelector('#customDialog').scrollHeight <= document.querySelector('#customDialog').clientHeight + 1,
        ),
      );
      await p.getByRole('tab', { name: 'Chữ', exact: true }).click();
      assert.equal(await p.locator('#customName').inputValue(), 'Thương gửi Mẹ');
      assert.equal(await p.locator('#customFont').inputValue(), 'Lora');
      const normal = await p.locator('#preview').boundingBox();
      await p.locator('#enlargePreview').click();
      assert(!(await p.locator('.studio-tools').isVisible()));
      const large = await p.locator('#preview').boundingBox();
      assert(large.width >= normal.width);
      await p.locator('#enlargePreview').click();
      assert(await p.locator('.studio-tools').isVisible());
      assert.equal(await p.locator('#customName').inputValue(), 'Thương gửi Mẹ');
      await p.screenshot({ path: 'output/large-preview-' + width + '.png' });
      console.log({ width, previewWidth: normal.width, expandedWidth: large.width });
      await p.locator('#customForm [type=submit]').click();
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1'))[0].quantity), 2);
      assert.deepEqual(errors, []);
      console.log('PASS fixed preview/footer, tabs, retained controls and cart: ' + width + 'x' + height);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
