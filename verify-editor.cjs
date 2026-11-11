const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1450, height: 1150 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await ui.openCustomiser(p, 'mug');
    await (await ui.reveal(p, '#customName')).fill('Mặt trước');
    await (await ui.reveal(p, '#customImage')).setInputFiles('dist/assets/hero.png');
    await p.waitForFunction(() => !document.querySelector('#imageScale').disabled);
    await (await ui.reveal(p, '#imageScale')).fill('45');
    await (await ui.reveal(p, '#imageScale')).dispatchEvent('input');
    assert.equal(await p.evaluate(() => GiftEditor.transform.scale), 0.45);
    const corner = await p.evaluate(() => {
        const box = GiftMockup.imageBox(GiftEditor.current.photo, GiftMockup.ratio('mug'), GiftEditor.transform);
        return GiftMockup.map('mug', box.x + box.w, box.y + box.h);
      }),
      handleRect = await p.locator('#editCanvas').boundingBox();
    await p.mouse.move(handleRect.x + corner[0] * handleRect.width, handleRect.y + corner[1] * handleRect.height);
    await p.mouse.down();
    await p.mouse.move(handleRect.x + corner[0] * handleRect.width + 18, handleRect.y + corner[1] * handleRect.height + 18, { steps: 5 });
    await p.mouse.up();
    assert(await p.evaluate(() => GiftEditor.transform.scale > 0.45));
    await (await ui.reveal(p, '#imageScale')).fill('45');
    await (await ui.reveal(p, '#imageScale')).dispatchEvent('input');
    const canvas = p.locator('#editCanvas'),
      r = await canvas.boundingBox(),
      pos = await p.evaluate(() => GiftMockup.map('mug', GiftEditor.transform.x, GiftEditor.transform.y));
    await p.mouse.move(r.x + pos[0] * r.width, r.y + pos[1] * r.height);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width * 0.9, r.y + r.height * 0.9, { steps: 8 });
    await p.mouse.up();
    const bounded = await p.evaluate(() => GiftMockup.imageBox(GiftEditor.current.photo, GiftMockup.ratio('mug'), GiftEditor.transform));
    assert(bounded.x >= 0 && bounded.y >= 0 && bounded.x + bounded.w <= 1.0001 && bounded.y + bounded.h <= 1.0001);
    await p.locator('#customDialog').screenshot({ path: 'output/editor-front.png' });
    await p.locator('[data-face=back]').click();
    assert.equal(await p.locator('#customName').inputValue(), '');
    await (await ui.reveal(p, '#customName')).fill('Mặt sau');
    await (await ui.reveal(p, '#customMessage')).fill('Gửi một lời thương');
    await (await ui.reveal(p, '#customImage')).setInputFiles('dist/assets/hero.png');
    await p.waitForFunction(() => !document.querySelector('#imageScale').disabled);
    await p.locator('#preview').screenshot({ path: 'output/editor-back.png' });
    await p.locator('[data-face=front]').click();
    assert.equal(await p.locator('#customName').inputValue(), 'Mặt trước');
    assert.equal(await p.evaluate(() => GiftEditor.transform.scale), 0.45);
    await p.locator('#view3d').click();
    await p.waitForFunction(() => document.querySelector('#threeView canvas')?.dataset.ready === 'true');
    await p.locator('#preview').screenshot({ path: 'output/editor-3d.png' });
    const mesh = p.locator('#threeView canvas'),
      box = await mesh.boundingBox();
    await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.6, { steps: 10 });
    await p.mouse.up();
    assert.notEqual(await mesh.getAttribute('data-rotation'), '0.000');
    await p.locator('#preview').screenshot({ path: 'output/editor-rotated.png' });
    await p.locator('#customForm [type=submit]').click();
    await p.reload();
    // The cart is stored in IndexedDB (DeviceStore studio/cart-v2) and must survive the reload.
    const cart = await p.evaluate(async () => (await DeviceStore.get('studio', 'cart-v2')).items);
    assert.equal(cart[0].faces.front.name, 'Mặt trước');
    assert.equal(cart[0].faces.back.name, 'Mặt sau');
    assert.equal(cart[0].faces.front.transform.scale, 0.45);
    for (const id of ['tumbler', 'keychain', 'frame']) {
      await ui.openCustomiser(p, id);
      await (await ui.reveal(p, '#customName')).fill('Minh Anh');
      await p.locator('#view3d').click();
      await p.waitForFunction(() => document.querySelector('#threeView canvas')?.dataset.ready === 'true');
      await p.locator('#preview').screenshot({ path: `output/editor-3d-${id}.png` });
      await p.locator('[data-close=customDialog]').click();
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await ui.openCustomiser(p, 'tote');
    assert(await p.locator('#customDialog').evaluate((e) => e.scrollWidth <= e.clientWidth));
    assert(await p.locator('#view3d').isHidden());
    await p.locator('#customDialog').evaluate((e) => (e.scrollTop = 0));
    await p.screenshot({ path: 'output/editor-mobile.png' });
    await p.locator('[data-close=customDialog]').click();
    const mobile = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const touch = await mobile.newPage();
    await touch.goto('http://127.0.0.1:4187');
    await (await ui.showProduct(touch, 'mug')).tap();
    await (await ui.reveal(touch, '#customImage')).setInputFiles('dist/assets/hero.png');
    await touch.waitForFunction(() => !document.querySelector('#imageScale').disabled);
    await touch.locator('#editCanvas').scrollIntoViewIfNeeded();
    const tr = await touch.locator('#editCanvas').boundingBox(),
      tp = await touch.evaluate(() => GiftMockup.map('mug', GiftEditor.transform.x, GiftEditor.transform.y)),
      cdp = await mobile.newCDPSession(touch);
    const tx = tr.x + tr.width * tp[0],
      ty = tr.y + tr.height * tp[1];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tx, y: ty }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: tx + 20, y: ty + 20 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert(await touch.evaluate(() => GiftEditor.transform.x > 0.5));
    await touch.evaluate(() => {
      window.touchLog = [];
      for (const e of ['pointerdown', 'pointerup', 'click'])
        document.addEventListener(e, (x) => window.touchLog.push([e, x.target.id, x.clientY]), true);
    });
    await touch.waitForTimeout(350);
    await touch.locator('#view3d').tap();
    await touch
      .waitForFunction(() => document.querySelector('#threeView canvas')?.dataset.ready === 'true', {}, { timeout: 8000 })
      .catch(async (e) => {
        console.log(
          await touch.evaluate(() => ({
            events: window.touchLog,
            mode: GiftEditor.mode,
            html: document.querySelector('#threeView').innerHTML,
            text: document.querySelector('#editHint').textContent,
          })),
        );
        throw e;
      });
    await touch.locator('#threeView canvas').scrollIntoViewIfNeeded();
    const vr = await touch.locator('#threeView canvas').boundingBox(),
      angle = await touch.locator('#threeView canvas').getAttribute('data-rotation');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vr.x + 100, y: vr.y + 100 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vr.x + 200, y: vr.y + 120 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.notEqual(await touch.locator('#threeView canvas').getAttribute('data-rotation'), angle);
    await mobile.close();
    assert.deepEqual(errors, []);
    console.log('PASS: scale, bounded drag, separate faces, real 3D rotation for 4 solids, persistence, mobile, no JS errors');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
