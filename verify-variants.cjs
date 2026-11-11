const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://127.0.0.1:4187');
    // Preserve carts created before variants existed.
    await page.evaluate(() =>
      localStorage.setItem(
        'goighem-cart-v1',
        JSON.stringify([{ id: 'legacy', productId: 'mug', name: 'Giỏ cũ', message: '', color: '#283ed4', quantity: 1, image: '' }]),
      ),
    );
    await page.reload();
    assert.equal(await page.locator('#cartCount').textContent(), '1');
    await page.locator('#cartOpen').click();
    assert.match(await page.locator('#cartItems').textContent(), /325 ml.*Màu gốc/);
    await page.locator('[data-close=cartDialog]').click();
    await (await require('./test/ui.cjs').showProduct(page, 'shirt')).click();
    assert.deepEqual(await page.locator('#customSize option').allTextContents(), ['S', 'M', 'L', 'XL', 'XXL']);
    await page.locator('#customSize').selectOption('XL');
    await page.locator('input[name=productColor][value=pink]').check();
    await page.locator('#quantity').fill('3');
    await page.locator('#customName').fill('Minh Anh');
    await page.waitForFunction(() => document.querySelector('#previewCanvas').dataset.productColor === 'pink');
    assert.equal(await page.locator('#previewSize').textContent(), 'XL');
    assert.equal(await page.locator('#previewColor').textContent(), 'Hồng');
    assert.equal(await page.locator('#previewQuantity').textContent(), '3 sản phẩm');
    assert.match(await page.locator('#customPrice').textContent(), /687/);
    const pink = await page.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await page.locator('input[name=productColor][value=blue]').check();
    const blue = await page.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    assert.notEqual(pink, blue);
    await page.locator('input[name=productColor][value=pink]').check();
    await page.locator('#quantity').fill('0');
    assert.equal(await page.locator('#previewQuantity').textContent(), 'Chọn số lượng 1–99');
    assert.equal(await page.locator('#quantity').evaluate((e) => e.checkValidity()), false);
    await page.locator('#quantity').fill('3');
    await page.screenshot({ path: 'variants-desktop.png' });
    await page.locator('#customForm [type=submit]').click();
    await page.reload();
    assert.equal(await page.locator('#cartCount').textContent(), '4');
    await page.locator('#cartOpen').click();
    assert.match(await page.locator('#cartItems').textContent(), /Size: XL.*Hồng/);
    await page.locator('[name=customer]').fill('Khách thử');
    await page.locator('[name=phone]').fill('0901234567');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#requestForm [type=submit]').click();
    const download = await downloadPromise;
    const payload = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    const shirt = payload.items.find((i) => i.productId === 'shirt');
    assert.equal(shirt.size, 'XL');
    assert.equal(shirt.productColor, 'pink');
    assert.equal(shirt.productColorName, 'Hồng');
    assert.equal(shirt.quantity, 3);
    await page.locator('[data-close=cartDialog]').click();
    for (const [id, firstSize] of [
      ['mug', '325 ml'],
      ['tote', '30 × 35 cm'],
      ['keychain', '4 × 6 cm'],
      ['tumbler', 'Cao 200 mm · Ø84 / Ø69 mm'],
      ['frame', '10 × 15 cm'],
    ]) {
      await (await require('./test/ui.cjs').showProduct(page, id)).click();
      assert.equal(await page.locator('#customSize').inputValue(), firstSize);
      assert.equal(await page.locator('#previewColor').textContent(), 'Màu gốc');
      await page.locator('[data-close=customDialog]').click();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await (await require('./test/ui.cjs').showProduct(page, 'shirt')).click();
    await page.locator('#customSize').selectOption('XXL');
    await page.locator('input[name=productColor][value=green]').check();
    await page.locator('#quantity').fill('5');
    await page.screenshot({ path: 'variants-mobile.png' });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert(await page.locator('#customDialog').evaluate((e) => e.scrollWidth <= e.clientWidth));
    assert.equal(await page.locator('#previewSize').textContent(), 'XXL');
    assert.deepEqual(errors, []);
    console.log(
      'PASS: all product sizes, live color pixels, size/quantity preview, invalid quantity, legacy cart migration, persistence, JSON variants, desktop/mobile.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
