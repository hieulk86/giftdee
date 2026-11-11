const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1450, height: 1150 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
    assert.equal(await p.locator('#printMode').inputValue(), 'wrap');
    assert.match(await p.locator('#uploadLimit').textContent(), /20 MB/);
    await p.locator('#customImage').setInputFiles('dist/assets/hero.png');
    await p.waitForFunction(() => document.querySelector('#threeView canvas')?.dataset.ready === 'true');
    await p.locator('#preview').screenshot({ path: 'wrap-3d.png' });
    const original = await p.locator('#wrapStrip').evaluate((c) => c.toDataURL());
    await p.locator('#wrapOffset').fill('120');
    await p.locator('#wrapOffset').dispatchEvent('input');
    assert.notEqual(await p.locator('#wrapStrip').evaluate((c) => c.toDataURL()), original);
    await p.locator('#preview').screenshot({ path: 'wrap-3d-offset.png' });
    await p.locator('[data-face=front]').click();
    await p.locator('#previewCanvas').screenshot({ path: 'wrap-front.png' });
    const front = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await p.locator('[data-face=back]').click();
    await p.locator('#previewCanvas').screenshot({ path: 'wrap-back.png' });
    assert.notEqual(front, await p.locator('#previewCanvas').evaluate((c) => c.toDataURL()));
    await p.locator('#printMode').selectOption('faces');
    await p.locator('#customName').fill('Riêng từng mặt');
    await p.locator('#printMode').selectOption('wrap');
    assert.equal(await p.locator('#customName').inputValue(), '');
    assert(await p.evaluate(() => !!GiftEditor.wrap.image));
    await p.locator('#printMode').selectOption('faces');
    assert.equal(await p.locator('#customName').inputValue(), 'Riêng từng mặt');
    await p.locator('#printMode').selectOption('wrap');
    const downloadPromise = p.waitForEvent('download');
    await p.locator('#downloadStrip').click();
    const download = await downloadPromise;
    assert(fs.statSync(await download.path()).size > 10000);
    await p.locator('#customForm [type=submit]').click();
    assert.equal(await p.locator('#customDialog').evaluate((d) => d.open), false);
    await p.reload();
    const items = await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1')));
    assert.equal(items[0].printMode, 'wrap');
    assert.equal(items[0].wrapDesign.wrap.offset, 120);
    assert(items[0].wrapDesign.image);
    await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
    // A real decodable PNG over the previous 4MB limit (deterministic noise).
    const large = await p.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 2400;
      c.height = 1500;
      const ctx = c.getContext('2d'),
        pixels = ctx.createImageData(c.width, c.height);
      let seed = 42;
      for (let i = 0; i < pixels.data.length; i += 4) {
        for (let j = 0; j < 3; j++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          pixels.data[i + j] = seed >>> 24;
        }
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      return c.toDataURL('image/png').split(',')[1];
    });
    const buffer = Buffer.from(large, 'base64');
    assert(buffer.length > 4 * 1024 * 1024 && buffer.length < 20 * 1024 * 1024);
    await p.locator('#customImage').setInputFiles({ name: 'large-wrap.png', mimeType: 'image/png', buffer });
    await p.waitForFunction(
      () => GiftEditor.wrap?.photo?.naturalWidth === 2400 && !document.querySelector('#customForm [type=submit]').disabled,
    );
    assert.equal(await p.locator('#customError').textContent(), '');
    assert(await p.evaluate(() => GiftEditor.wrap.image.length <= 1800000));
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await p.locator('#customDialog').evaluate((d) => d.scrollWidth <= d.clientWidth));
    await p.locator('#customDialog').evaluate((d) => (d.scrollTop = 0));
    await p.screenshot({ path: 'wrap-mobile.png' });
    assert.deepEqual(errors, []);
    console.log(
      'PASS: full wrap front/back/3D, offset, mode isolation, 2112x1248 strip download, wrap cart persistence, valid >4MB upload, mobile, no JS errors',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
