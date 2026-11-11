const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1450, height: 1200 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187');
    await p.evaluate(() => {
      const build = window.buildReferenceTumbler;
      window.buildReferenceTumbler = (viewer, ...args) => {
        build(viewer, ...args);
        window.testReferenceViewer = viewer;
      };
    });
    await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
    await p.waitForFunction(() => !document.querySelector('#previewCanvas').hidden);
    await p.locator('#previewCanvas').screenshot({ path: 'reference-front.png' });
    const thumbnail = await p.locator('#previewCanvas').evaluate((c) => c.toDataURL('image/png').split(',')[1]);
    fs.mkdirSync('output', { recursive: true });
    fs.writeFileSync('output/qa-tumbler-reference.png', Buffer.from(thumbnail, 'base64'));
    await p.locator('[data-face=back]').click();
    await p.locator('#previewCanvas').screenshot({ path: 'reference-back.png' });
    await p.locator('#view3d').click();
    await p.locator('#preview').screenshot({ path: 'reference-3d.png' });
    await p.locator('#viewTop').click();
    await p.locator('#preview').screenshot({ path: 'reference-top.png' });
    await p.locator('#viewBottom').click();
    await p.locator('#preview').screenshot({ path: 'reference-bottom.png' });
    await p.locator('#customImage').setInputFiles('dist/assets/hero.png');
    await p.waitForFunction(() => GiftEditor.wrap?.photo && document.querySelector('#threeView canvas')?.dataset.ready === 'true');
    await p.locator('#preview').screenshot({ path: 'reference-printed.png' });
    assert.equal(await p.evaluate(() => GiftWrap.texture(GiftEditor.wrap).width / GiftWrap.texture(GiftEditor.wrap).height), 264 / 156);
    assert.equal(await p.evaluate(() => TumblerSpec.printTopMm), 166);
    const band = await p.evaluate(() => {
      const m = window.testReferenceViewer.group.getObjectByName('full-wrap-360');
      m.geometry.computeBoundingBox();
      return {
        bottom: (m.geometry.boundingBox.min.y + m.position.y) / 0.02 + 100,
        top: (m.geometry.boundingBox.max.y + m.position.y) / 0.02 + 100,
        angle: m.geometry.parameters.thetaLength,
      };
    });
    assert(Math.abs(band.bottom - 10) < 0.001);
    assert(Math.abs(band.top - 166) < 0.001);
    assert.equal(band.angle, Math.PI * 2);
    const downloadPromise = p.waitForEvent('download');
    await p.locator('#downloadPrintSize').click();
    const download = await downloadPromise;
    const svg = fs.readFileSync(await download.path(), 'utf8');
    assert(svg.includes('width="264mm" height="156mm"'));
    await p.locator('#customForm [type=submit]').click();
    const items = await p.evaluate(() => JSON.parse(localStorage.getItem('goighem-cart-v1')));
    assert.equal(items[0].productSpec.print.bottomMm, 10);
    assert.equal(items[0].productSpec.print.widthMm, 264);
    assert.equal(items[0].productSpec.heightMm, 200);
    assert.deepEqual(errors, []);
    console.log('PASS: reference front/back/3D, artwork, 264:156 strip ratio, 10–166mm print band and spec persistence');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
