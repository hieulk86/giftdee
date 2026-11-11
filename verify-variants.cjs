'use strict';
// Product variants: sizes, product colours, quantity validation, price, legacy cart migration,
// persistence and the variant data sent to /api/quote.
const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
const base = process.env.GIFTDEE_SITE || 'http://127.0.0.1:4187';

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '/');

    // A cart saved before variants (localStorage v1, no size/colour) is migrated with defaults.
    await page.evaluate(async () => {
      await DeviceStore.put('studio', 'cart-v2', null);
      localStorage.setItem(
        'goighem-cart-v1',
        JSON.stringify([{ id: 'legacy', productId: 'mug', name: 'Giỏ cũ', message: '', color: '#283ed4', quantity: 1, image: '' }]),
      );
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#cartCount').textContent === '1');
    await page.locator('#cartOpen').click();
    await page.waitForSelector('#cartItems .cart-item');
    assert.match(await page.locator('#cartItems').textContent(), /Size: 325 ml · Màu sản phẩm: Màu gốc/);
    await page.locator('[data-close=cartDialog]').click();

    // T-shirt: all sizes, colour changes the rendered pixels, size/colour/quantity shown on the preview.
    await ui.openCustomiser(page, 'hk-oversize');
    assert.deepEqual(await page.locator('#customSize option').allTextContents(), ['S', 'M', 'L', 'XL', '2XL', '3XL']);
    await (await ui.reveal(page, '#customSize')).selectOption('XL');
    await (await ui.reveal(page, 'input[name=productColor][value=hk-pink]')).check();
    await (await ui.reveal(page, '#quantity')).fill('3');
    await (await ui.reveal(page, '#customName')).fill('Minh Anh');
    await page.waitForFunction(() => document.querySelector('#previewCanvas').dataset.productColor === 'hk-pink');
    assert.equal(await page.locator('#previewSize').textContent(), 'XL');
    assert.equal(await page.locator('#previewColor').textContent(), 'Hồng');
    assert.equal(await page.locator('#previewQuantity').textContent(), '3 sản phẩm');
    const { price, fee } = await page.evaluate(() => ({
      price: GiftPricing.config.prices['hk-oversize'],
      fee: GiftPricing.config.fees.custom,
    }));
    const vnd = (n) => n.toLocaleString('vi-VN').replace(/,/g, '.');
    assert.equal((await page.locator('#customPrice').textContent()).replace(/\s/g, ' '), `${vnd((price + fee) * 3)} ₫`);
    const pink = await page.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await (await ui.reveal(page, 'input[name=productColor][value=hk-royal]')).check();
    await page.waitForFunction(() => document.querySelector('#previewCanvas').dataset.productColor === 'hk-royal');
    assert.notEqual(pink, await page.locator('#previewCanvas').evaluate((c) => c.toDataURL()));
    await (await ui.reveal(page, 'input[name=productColor][value=hk-pink]')).check();

    // Quantity 0 is invalid and says so.
    await (await ui.reveal(page, '#quantity')).fill('0');
    assert.equal(await page.locator('#previewQuantity').textContent(), 'Chọn số lượng 1–99');
    assert.equal(await page.locator('#quantity').evaluate((e) => e.checkValidity()), false);
    await (await ui.reveal(page, '#quantity')).fill('3');
    await page.screenshot({ path: 'output/variants-desktop.png' });
    await page.locator('#customForm [type=submit]').click();
    await ui.savedCart(page);

    // After reload the cart keeps the variant, and the quote request carries size/colour/quantity.
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#cartCount').textContent === '4');
    const quote = page.waitForRequest((r) => r.url().endsWith('/api/quote') && r.method() === 'POST');
    await page.locator('#cartOpen').click();
    await page.waitForSelector('#cartItems .cart-item');
    assert.match(await page.locator('#cartItems').textContent(), /Size: XL · Màu sản phẩm: Hồng/);
    const sent = JSON.parse((await quote).postData()).items.find((i) => i.productId === 'hk-oversize');
    assert.deepEqual(
      { size: sent.size, productColor: sent.productColor, quantity: sent.quantity },
      { size: 'XL', productColor: 'hk-pink', quantity: 3 },
    );
    await page.locator('[data-close=cartDialog]').click();

    // Every product opens on its first size and the original colour.
    for (const [id, firstSize] of [
      ['mug', '325 ml'],
      ['tote', '30 × 35 cm'],
      ['keychain', '4 × 6 cm'],
      ['tumbler', 'Cao 200 mm · Ø84 / Ø69 mm'],
      ['frame', '10 × 15 cm'],
    ]) {
      await ui.openCustomiser(page, id);
      assert.equal(await page.locator('#customSize').inputValue(), firstSize, id);
      assert.equal(await page.locator('#previewColor').textContent(), 'Màu gốc', id);
      await page.locator('[data-close=customDialog]').click();
    }

    // Mobile: the customiser fits the screen.
    await page.setViewportSize({ width: 390, height: 844 });
    await ui.openCustomiser(page, 'hk-oversize');
    await (await ui.reveal(page, '#customSize')).selectOption('2XL');
    await (await ui.reveal(page, 'input[name=productColor][value=hk-bottle-green]')).check();
    await (await ui.reveal(page, '#quantity')).fill('5');
    await page.screenshot({ path: 'output/variants-mobile.png' });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert(await page.locator('#customDialog').evaluate((e) => e.scrollWidth <= e.clientWidth));
    assert.equal(await page.locator('#previewSize').textContent(), '2XL');
    assert.deepEqual(errors, []);
    console.log(
      'PASS variants: sizes, colour pixels, preview labels, price × quantity, invalid quantity, legacy cart migration, persistence, quote payload, mobile.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
