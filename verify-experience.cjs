const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict'),
  { execFileSync } = require('node:child_process');
(async () => {
  const tiny = await require('sharp')({ create: { width: 10, height: 10, channels: 4, background: '#ff0000' } })
    .png()
    .toBuffer();
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 900 } }),
        p = await c.newPage(),
        errors = [];
      p.setDefaultTimeout(30000);
      console.log('begin', width);
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4190');
      await p.locator('#search').fill('ao thun');
      assert.equal(await p.locator('.product-card').count(), 1);
      await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
      await p.locator('#customName').fill('Tên thử');
      await p.waitForTimeout(300);
      await p.locator('#customName').fill('Tên mới');
      await p.waitForTimeout(300);
      console.log('undo', width);
      await p.locator('#undoDesign').click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Tên thử');
      await p.locator('#redoDesign').click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Tên mới');
      await p.evaluate(() => GiftEditor.moveText(0, 0));
      await p.waitForFunction(() => document.querySelector('#textWarnings').textContent.includes('vượt vùng'));
      assert.equal(await p.evaluate(() => GiftEditor.current.textTransform.x), 0);
      await p.evaluate(() => DraftManager.save());
      await p.locator('[data-close=customDialog]').click();
      console.log('studio', width);
      await p.goto('http://127.0.0.1:4190/ai');
      await p.locator('[data-sample=flower]').click();
      await p.waitForTimeout(400);
      await p.reload();
      await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
      await p.goBack();
      await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Tên mới');
      await p.locator('[data-close=customDialog]').click();
      await p.goForward();
      await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
      await p.goto('http://127.0.0.1:4190');
      await (await require('./test/ui.cjs').showProduct(p, 'tumbler')).click();
      await p.waitForFunction(
        () => document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert && selected.id === 'tumbler',
      );
      await p.locator('#customImage').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: tiny });
      await p.waitForFunction(() => !filePending);
      await p
        .waitForFunction(() => document.querySelector('#designWarnings').textContent.includes('ppi'))
        .catch(async (e) => {
          console.log(
            await p.evaluate(() => ({
              error: document.querySelector('#customError').textContent,
              warning: document.querySelector('#designWarnings').textContent,
              mode: GiftEditor.printMode,
              photo: !!GiftEditor.current.photo,
            })),
            errors,
          );
          throw e;
        });
      await p.screenshot({ path: `qa-warnings-${width}.png` });
      await p.locator('#studio-tab-product').focus();
      await p.keyboard.press('ArrowLeft');
      assert.equal(await p.locator('#studio-tab-image').getAttribute('aria-selected'), 'true');
      await p.locator('[data-close=customDialog]').focus();
      await p.keyboard.press('Enter');
      assert.equal(await p.locator('#customDialog').evaluate((e) => e.open), false);
      assert.deepEqual(errors, []);
      await c.close();
      console.log(
        'PASS discovery, no-accent search, undo/redo, nonmutating overflow warning, studio reload, Back/Forward, ppi, keyboard',
        width,
      );
    }
    const p = await b.newPage();
    const old = execFileSync('git', ['show', '8b6e136:dist/index.html'], { encoding: 'utf8' }),
      phone = old.match(/<input name="phone"[^>]+>/)[0];
    await p.setContent(phone);
    await p.locator('input').fill('abc');
    console.log('BASELINE v17 phone abc checkValidity:', await p.locator('input').evaluate((e) => e.checkValidity()));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
