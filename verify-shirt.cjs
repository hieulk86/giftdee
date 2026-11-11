const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await p.waitForFunction(() => GiftFonts.ready);
    await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
    await p.waitForFunction(() => document.querySelector('#previewCanvas').dataset.renderKey === 'shirt:original');
    const front = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await p.locator('[data-face=back]').click();
    const back = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    assert.notEqual(front, back);
    await p.locator('#customName').fill('MẶT SAU');
    await p.locator('[data-face=front]').click();
    assert.equal(await p.locator('#customName').inputValue(), '');
    await p.locator('#customName').fill('MẶT TRƯỚC');
    await p.screenshot({ path: 'output/shirt-front-mobile.png' });
    await p.locator('#studio-tab-image').click();
    await p.locator('#customImage').setInputFiles('dist/assets/hero.png');
    await p.waitForFunction(() => !document.querySelector('#imageScale').disabled);
    await p.locator('#studio-tab-product').click();
    await p.locator('[name=productColor][value=blue]').check();
    await p.locator('#customSize').selectOption('XL');
    await p.locator('[data-face=back]').click();
    await p.locator('#studio-tab-text').click();
    assert.equal(await p.locator('#customName').inputValue(), 'MẶT SAU');
    assert.equal(await p.evaluate(() => GiftEditor.current.image), '');
    await p.screenshot({ path: 'output/shirt-back-mobile.png' });
    await p.locator('#customForm [type=submit]').click();
    const item = await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1'))[0]);
    assert.equal(item.faces.front.name, 'MẶT TRƯỚC');
    assert(item.faces.front.image);
    assert.equal(item.faces.back.name, 'MẶT SAU');
    assert.equal(item.size, 'XL');
    assert.deepEqual(errors, []);
    console.log('PASS: separate full front/back, upload, tint, size, isolated designs, persisted cart, mobile, no JS errors');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
