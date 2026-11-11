const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await p.waitForFunction(() => GiftFonts.ready);
    await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
    await p.locator('#studio-tab-text').click();
    await p.locator('#view3d').click();
    const blank = await p.locator('#threeView canvas').evaluate((c) => c.toDataURL());
    await p.locator('#customName').fill('I love you');
    await p.locator('#customFont').selectOption('Dancing Script');
    await p.locator('[name=color][value="#ffffff"]').check();
    assert.notEqual(await p.locator('#threeView canvas').evaluate((c) => c.toDataURL()), blank);
    await p.locator('#textScale').fill('150');
    await p.locator('#textAngle').fill('25');
    assert.equal(await p.evaluate(() => GiftEditor.serializeWrap().textTransform.scale), 1.5);
    assert.equal(await p.evaluate(() => GiftEditor.serializeWrap().textTransform.rotation), 25);
    await p.locator('#dragText').tap();
    const r = await p.locator('#threeView canvas').boundingBox(),
      cdp = await p.context().newCDPSession(p);
    const start = await p.evaluate(() => ({ ...GiftEditor.current.textTransform }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + r.width * 0.5, y: r.y + r.height * 0.54 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + r.width * 0.56, y: r.y + r.height * 0.59 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const moved = await p.evaluate(() => ({ ...GiftEditor.current.textTransform }));
    assert(Math.abs(moved.x - start.x) > 0.005);
    assert(Math.abs(moved.y - start.y) > 0.005);
    await p.screenshot({ path: 'output/text-after-mobile.png' });
    await p.locator('#customForm [type=submit]').click();
    assert(!(await p.locator('#customDialog').isVisible()));
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1'))[0]);
    assert.equal(saved.wrapDesign.textTransform.rotation, 25);
    assert.equal(saved.wrapDesign.textTransform.scale, 1.5);
    assert.equal(saved.wrapDesign.image, '');
    await p.reload();
    assert.equal(await p.locator('#cartOpen span').textContent(), '1');
    await (await require('./test/ui.cjs').showProduct(p, 'tote')).click();
    await p.locator('#customName').fill('Mặt trước');
    await p.locator('#textAngle').fill('-45');
    await p.locator('#dragText').click();
    const rr = await p.locator('#editCanvas').boundingBox();
    await p.mouse.move(rr.x + rr.width * 0.5, rr.y + rr.height * 0.62);
    await p.mouse.down();
    await p.mouse.move(rr.x + rr.width * 0.6, rr.y + rr.height * 0.7);
    await p.mouse.up();
    assert(await p.evaluate(() => GiftEditor.current.textTransform.x > 0.5));
    await p.locator('[data-face=back]').click();
    assert.equal(await p.locator('#textAngle').inputValue(), '0');
    await p.locator('[data-face=front]').click();
    assert.equal(await p.locator('#textAngle').inputValue(), '-45');
    assert.deepEqual(errors, []);
    console.log(
      'PASS: text without image in 3D, scale/rotate, real mobile touch drag, text-only cart persisted, 2D drag, isolated faces, no JS errors',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
