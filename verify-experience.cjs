const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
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
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4190');
      // Accent-free search ranks the T-shirt first.
      await p.locator('#search').fill('ao thun');
      assert.equal((await p.$$eval('#products [data-custom]', (a) => a.map((x) => x.dataset.custom)))[0], 'hk-oversize');
      await p.locator('#search').fill('');
      await ui.openCustomiser(p, 'hk-oversize');
      await (await ui.reveal(p, '#customName')).fill('Tên thử');
      await p.waitForTimeout(300);
      await (await ui.reveal(p, '#customName')).fill('Tên mới');
      await p.waitForTimeout(300);
      await p.locator('#undoDesign').click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Tên thử');
      await p.locator('#redoDesign').click();
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Tên mới');
      await p.evaluate(() => GiftEditor.moveText(0, 0));
      await p.waitForFunction(() => document.querySelector('#textWarnings').textContent.includes('vượt vùng'));
      assert.equal(await p.evaluate(() => GiftEditor.current.textTransform.x), 0);
      await p.evaluate(() => DraftManager.save());
      await p.locator('[data-close=customDialog]').click();
      await p.goto('http://127.0.0.1:4190/ai');
      await p.locator('#aiUpload').setInputFiles('dist/assets/hero.png');
      await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
      await p.waitForTimeout(400);
      await p.reload();
      await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
      await p.goBack();
      await ui.openCustomiser(p, 'hk-oversize');
      await p.waitForFunction(() => document.querySelector('#customName').value === 'Tên mới');
      await p.locator('[data-close=customDialog]').click();
      await p.goForward();
      await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
      await p.goto('http://127.0.0.1:4190');
      await ui.openCustomiser(p, 'tumbler');
      await p.waitForFunction(
        () => document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert && selected.id === 'tumbler',
      );
      await (await ui.reveal(p, '#customImage')).setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: tiny });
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
      await p.screenshot({ path: `output/qa-warnings-${width}.png` });
      await p.locator('#studio-tab-product').focus();
      await p.keyboard.press('ArrowLeft');
      assert.equal(await p.locator('#studio-tab-image').getAttribute('aria-selected'), 'true');
      await p.locator('[data-close=customDialog]').focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => !document.querySelector('#customDialog').open);
      assert.deepEqual(errors, []);
      await c.close();
      console.log(
        'PASS discovery, no-accent search, undo/redo, nonmutating overflow warning, studio reload, Back/Forward, ppi, keyboard',
        width,
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
