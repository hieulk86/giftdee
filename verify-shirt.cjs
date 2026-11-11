const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await ui.openCustomiser(p, 'hk-oversize');
    await p.waitForFunction(() => document.querySelector('#previewCanvas').dataset.renderKey === 'hk-oversize:hk-white');
    const front = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await p.locator('[data-face=back]').click();
    const back = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    assert.notEqual(front, back);
    await (await ui.reveal(p, '#customName')).fill('MẶT SAU');
    await p.locator('[data-face=front]').click();
    assert.equal(await p.locator('#customName').inputValue(), '');
    await (await ui.reveal(p, '#customName')).fill('MẶT TRƯỚC');
    await p.screenshot({ path: 'output/shirt-front-mobile.png' });
    await p.locator('#studio-tab-image').click();
    await (await ui.reveal(p, '#customImage')).setInputFiles('dist/assets/hero.png');
    await p.waitForFunction(() => !document.querySelector('#imageScale').disabled);
    await p.locator('#studio-tab-product').click();
    await p.locator('[name=productColor][value=hk-navy]').check();
    await (await ui.reveal(p, '#customSize')).selectOption('XL');
    await p.locator('[data-face=back]').click();
    await p.locator('#studio-tab-text').click();
    assert.equal(await p.locator('#customName').inputValue(), 'MẶT SAU');
    assert.equal(await p.evaluate(() => GiftEditor.current.image), '');
    await p.screenshot({ path: 'output/shirt-back-mobile.png' });
    await p.locator('#customForm [type=submit]').click();
    const item = (await ui.savedCart(p))[0];
    assert.equal(item.faces.front.name, 'MẶT TRƯỚC');
    assert(item.faces.front.image);
    assert.equal(item.faces.back.name, 'MẶT SAU');
    assert.equal(item.size, 'XL');
    assert.equal(item.productColor, 'hk-navy');
    assert.deepEqual(errors, []);
    console.log('PASS: separate full front/back, upload, tint, size, isolated designs, persisted cart, mobile, no JS errors');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
