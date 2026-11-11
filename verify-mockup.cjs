const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const page = await b.newPage({ viewport: { width: 1440, height: 1100 } }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://127.0.0.1:4187');
    for (const id of ['tote', 'mug', 'keychain', 'hk-oversize', 'tumbler', 'frame']) {
      await ui.openCustomiser(page, id);
      await page.waitForFunction(() => !document.querySelector('#previewCanvas').hidden);
      const blank = await page.locator('#previewCanvas').evaluate((c) => c.toDataURL());
      await (await ui.reveal(page, '#customName')).fill('Minh Anh');
      await (await ui.reveal(page, '#customMessage')).fill('Một điều nhỏ, thật nhiều thương');
      const text = await page.locator('#previewCanvas').evaluate((c) => c.toDataURL());
      assert.notEqual(text, blank);
      await (await ui.reveal(page, '#customImage')).setInputFiles('dist/assets/hero.png');
      // Stock apparel shows a 2D-layout notice instead of 'Bản xem trước đã cập nhật.', so wait for the render itself.
      await page.waitForFunction(
        (before) => GiftImageAPI.capture().photo && document.querySelector('#previewCanvas').toDataURL() !== before,
        text,
      );
      const withPhoto = await page.locator('#previewCanvas').evaluate((c) => c.toDataURL());
      assert.equal(await page.locator('.personal-layer').count(), 0);
      await page.locator('#previewCanvas').screenshot({ path: `output/mockup-${id}.png` });
      if (id === 'tote') {
        await page.locator('#customDialog').screenshot({ path: 'output/mockup-desktop.png' });
        // The separate PNG download button was removed; the rendered 720px mockup is what goes to the cart.
        const png = Buffer.from(withPhoto.split(',')[1], 'base64');
        assert.equal(png.readUInt32BE(16), 720);
        assert(png.length > 10000);
        await page.setViewportSize({ width: 390, height: 844 });
        assert(await page.locator('#customDialog').evaluate((e) => e.scrollWidth <= e.clientWidth));
        await page.locator('#customDialog').evaluate((e) => (e.scrollTop = 0));
        await page.screenshot({ path: 'output/mockup-mobile.png' });
        await page.setViewportSize({ width: 1440, height: 1100 });
      }
      await (await ui.reveal(page, '#removeImage')).click();
      assert.equal(await page.locator('#customImage').inputValue(), '');
      assert.equal(await page.locator('#previewCanvas').evaluate((c) => c.toDataURL()), text);
      await page.locator('[data-close=customDialog]').click();
    }
    await ui.openCustomiser(page, 'tote');
    const transparent = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 100;
      const x = c.getContext('2d');
      x.fillStyle = '#e84367';
      x.beginPath();
      x.arc(50, 50, 28, 0, Math.PI * 2);
      x.fill();
      return c.toDataURL().split(',')[1];
    });
    const before = await page.locator('#previewCanvas').evaluate((c) => Array.from(c.getContext('2d').getImageData(0, 0, 720, 720).data));
    await (
      await ui.reveal(page, '#customImage')
    ).setInputFiles({ name: 'transparent.png', mimeType: 'image/png', buffer: Buffer.from(transparent, 'base64') });
    await page.waitForFunction(() => document.querySelector('#mockupStatus').textContent === 'Bản xem trước đã cập nhật.');
    const after = await page.locator('#previewCanvas').evaluate((c) => Array.from(c.getContext('2d').getImageData(0, 0, 720, 720).data));
    let changed = 0;
    for (let i = 0; i < before.length; i += 4) {
      if (before[i] !== after[i] || before[i + 1] !== after[i + 1] || before[i + 2] !== after[i + 2]) {
        changed++;
        const x = (i / 4) % 720,
          y = Math.floor(i / 4 / 720);
        assert(x > 720 * 0.22 && x < 720 * 0.78 && y > 720 * 0.47 && y < 720 * 0.83);
      }
    }
    assert(changed > 1000 && changed < 20000, 'Transparent artwork must not add an opaque rectangle');
    await (await ui.reveal(page, '#customName')).fill('Mẫu lưu giỏ');
    await page.locator('#customForm [type=submit]').click();
    await page.reload();
    await page.locator('#cartOpen').click();
    await page.waitForSelector('#cartItems .cart-thumb img');
    assert.equal(await page.locator('.cart-thumb img').count(), 1);
    // Cart thumbnails are stored at 360 px.
    assert(await page.locator('.cart-thumb img').evaluate((i) => i.complete && i.naturalWidth === 360));
    assert.deepEqual(errors, []);
    console.log(
      'PASS: 6 mapped products, live artwork/text, transparency and print boundaries, image removal, 720 px render, persisted 360 px cart thumbnail, desktop/mobile, no JS errors',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
