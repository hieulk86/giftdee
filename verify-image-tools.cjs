const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await p.waitForFunction(() => GiftFonts.ready);
    await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
    await p.locator('#studio-tab-product').click();
    assert.equal(await p.locator('#productColors input').last().inputValue(), 'white');
    await p.locator('[name=productColor][value=white]').check();
    await p.locator('#studio-tab-size').click();
    assert(!(await p.locator('#studio-panel-size').innerText()).includes('84 Colors'));
    await p.locator('#studio-tab-image').click();
    await p.locator('#customImage').setInputFiles('dist/assets/shirt-supplier-front-back.jpg');
    await p.waitForFunction(() => GiftImageAPI.capture().photo);
    const initial = await p.evaluate(() => GiftImageAPI.capture().data);
    await p.locator('#cropImage').click();
    let r = await p.locator('#cropCanvas').boundingBox();
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + r.width - 3, y: r.y + r.height / 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + r.width * 0.5, y: r.y + r.height / 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.locator('#applyImageEdit').click();
    await p.waitForFunction(() => !document.querySelector('#imageEditDialog').open);
    const dims = await p.evaluate(() => ({ w: GiftImageAPI.capture().photo.naturalWidth, h: GiftImageAPI.capture().photo.naturalHeight }));
    assert(dims.w < 800);
    assert.equal(dims.h, 960);
    await p.locator('#cropImage').click();
    await p.locator('#cancelImageEdit').click();
    const cropped = await p.evaluate(() => GiftImageAPI.capture().data);
    assert.notEqual(cropped, initial);
    await p.locator('#cutoutImage').click();
    await p
      .waitForFunction(() => document.querySelector('#imageEditStatus').textContent.startsWith('Đã tách nền'), {}, { timeout: 120000 })
      .catch(async (e) => {
        console.log(await p.locator('#imageEditStatus').textContent());
        throw e;
      });
    await p.screenshot({ path: 'output/crop-cutout-preview.png' });
    await p.locator('#applyImageEdit').click();
    await p.waitForFunction(() => !document.querySelector('#imageEditDialog').open);
    const alpha = await p.evaluate(() => {
      const im = GiftImageAPI.capture().photo,
        c = document.createElement('canvas');
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(im, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let transparent = 0,
        opaque = 0;
      for (let i = 3; i < d.length; i += 4) {
        if (d[i] < 20) transparent++;
        if (d[i] > 240) opaque++;
      }
      return { transparent, opaque };
    });
    assert(alpha.transparent > 10000);
    assert(alpha.opaque > 10000);
    await p.locator('[data-face=back]').click();
    assert.equal(await p.evaluate(() => GiftImageAPI.capture().data), '');
    await p.locator('[data-face=front]').click();
    assert(await p.evaluate(() => GiftImageAPI.capture().data.length > 100));
    await p.locator('#customForm [type=submit]').click();
    await p.reload();
    assert.equal(await p.locator('#cartOpen span').textContent(), '1');
    assert.deepEqual(errors, []);
    console.log(
      'PASS: mobile crop via touch, cancel, real AI alpha foreground/background, separate faces, white option, size copy, persisted cart',
      alpha,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
