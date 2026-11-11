const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage(),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await ui.openCustomiser(p, 'mug');
    await (await ui.reveal(p, '#customName')).fill('Thương gửi Mẹ Ắằễộựđ');
    const before = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL());
    await (await ui.reveal(p, '#customFont')).selectOption('Dancing Script');
    await p.locator('input[name=color][value="#7947a8"]').check();
    assert.notEqual(await p.locator('#previewCanvas').evaluate((c) => c.toDataURL()), before);
    assert.equal(await p.evaluate(() => GiftEditor.serialize().front.font), 'Dancing Script');
    await p.locator('[data-face=back]').click();
    assert.equal(await p.locator('#customFont').inputValue(), 'Be Vietnam Pro');
    await p.locator('[data-face=front]').click();
    assert.equal(await p.locator('#customFont').inputValue(), 'Dancing Script');
    await p.locator('#customForm [type=submit]').click();
    assert.equal((await ui.savedCart(p))[0].font, 'Dancing Script');
    await p.reload();
    assert.equal((await ui.savedCart(p))[0].font, 'Dancing Script');
    await ui.openCustomiser(p, 'tumbler');
    await (await ui.reveal(p, '#customName')).fill('Bình của Mẹ');
    const a = await p.locator('#wrapStrip').evaluate((c) => c.toDataURL());
    await (await ui.reveal(p, '#customFont')).selectOption('Lora');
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
