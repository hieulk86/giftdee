const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage(),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await p.waitForFunction(() => GiftFonts.ready === true);
    await (await require('./test/ui.cjs').showProduct(p, 'mug')).click();
    await p.locator('#customName').fill('Thương gửi Mẹ Ắằễộựđ');
    const before = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await p.locator('#customFont').selectOption('Dancing Script');
    await p.locator('input[name=color][value="#7947a8"]').check();
    assert.notEqual(await p.locator('#previewCanvas').evaluate((c) => c.toDataURL()), before);
    assert.equal(await p.evaluate(() => GiftEditor.serialize().front.font), 'Dancing Script');
    await p.locator('[data-face=back]').click();
    assert.equal(await p.locator('#customFont').inputValue(), 'Be Vietnam Pro');
    await p.locator('[data-face=front]').click();
    assert.equal(await p.locator('#customFont').inputValue(), 'Dancing Script');
    await p.locator('#customForm [type=submit]').click();
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1'))[0].font), 'Dancing Script');
    await p.reload();
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1'))[0].font), 'Dancing Script');
    await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
    await p.locator('#customName').fill('Bình của Mẹ');
    const a = await p.locator('#wrapStrip').evaluate((c) => c.toDataURL());
    await p.locator('#customFont').selectOption('Lora');
    assert.notEqual(await p.locator('#wrapStrip').evaluate((c) => c.toDataURL()), a);
    assert.equal(await p.evaluate(() => GiftEditor.serializeWrap().font), 'Lora');
    assert.deepEqual(errors, []);
    console.log('PASS: loaded Vietnamese fonts, color and font rendering, face isolation, cart persistence, full-wrap texture');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
