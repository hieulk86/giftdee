const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 1000 } }),
        p = await c.newPage();
      await p.goto('http://127.0.0.1:4190/');
      await (await require('./test/ui.cjs').showProduct(p, 'hk-oversize')).click();
      await p.waitForFunction(() => !document.querySelector('#customForm').inert && GiftNewProducts.ready('hk-oversize'));
      await p.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = c.height = 100;
        const x = c.getContext('2d');
        x.fillStyle = '#ff0000';
        x.fillRect(0, 0, 100, 100);
        await GiftImageAPI.apply(c.toDataURL(), { ...GiftImageAPI.capture(), replaceOriginal: true });
      });
      await p.locator('#studio-tab-image').click();
      await p.locator('#imageScale').fill('250');
      await p.locator('#imageScale').dispatchEvent('input');
      assert.equal(await p.evaluate(() => GiftEditor.transform.scale), 2.5);
      const result = await p.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = c.height = 720;
        const ctx = c.getContext('2d');
        GiftNewProducts.draw(ctx, 'hk-oversize', false);
        const base = ctx.getImageData(0, 0, 720, 720);
        GiftMockup.composite(
          ctx,
          'hk-oversize',
          { name: '', message: '', color: '#283ed4', font: 'Be Vietnam Pro', transform: GiftEditor.transform },
          GiftEditor.current.photo,
          base,
        );
        const out = ctx.getImageData(0, 0, 720, 720);
        let outside = 0,
          inside = 0;
        for (let y = 0; y < 720; y++)
          for (let x = 0; x < 720; x++) {
            const i = (y * 720 + x) * 4;
            if (base.data[i] !== out.data[i] || base.data[i + 1] !== out.data[i + 1] || base.data[i + 2] !== out.data[i + 2]) {
              if ((x + 0.5) / 720 < 0.265 || (x + 0.5) / 720 >= 0.735 || (y + 0.5) / 720 < 0.225 || (y + 0.5) / 720 >= 0.905) outside++;
              else inside++;
            }
          }
        return { outside, inside };
      });
      assert.equal(result.outside, 0);
      assert(result.inside > 50000);
      const canvas = p.locator('#editCanvas');
      await canvas.focus();
      const before = await p.evaluate(() => GiftEditor.transform.x);
      await p.keyboard.press('ArrowRight');
      assert((await p.evaluate(() => GiftEditor.transform.x)) > before);
      const rect = await canvas.boundingBox();
      await p.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
      await p.mouse.down();
      await p.mouse.move(rect.x + rect.width * 0.57, rect.y + rect.height * 0.55, { steps: 4 });
      await p.mouse.up();
      assert((await p.evaluate(() => GiftEditor.transform.x)) > before + 0.05);
      if (width === 390) await p.screenshot({ path: 'qa-shirt-overflow-390.png' });
      await p.locator('[data-face=back]').click();
      assert.equal(await p.evaluate(() => GiftEditor.transform.scale), 0.7);
      await p.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = c.height = 100;
        const x = c.getContext('2d');
        x.fillStyle = '#0080ff';
        x.fillRect(0, 0, 100, 100);
        await GiftImageAPI.apply(c.toDataURL(), { ...GiftImageAPI.capture(), replaceOriginal: true });
      });
      await p.locator('#imageScale').fill('250');
      await p.locator('#imageScale').dispatchEvent('input');
      const clipped = await p.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = c.height = 720;
        const ctx = c.getContext('2d');
        GiftNewProducts.draw(ctx, 'hk-oversize', true);
        const base = ctx.getImageData(0, 0, 720, 720);
        GiftMockup.composite(
          ctx,
          'hk-oversize',
          { name: '', message: '', color: '#283ed4', font: 'Be Vietnam Pro', transform: GiftEditor.transform },
          GiftEditor.current.photo,
          base,
        );
        const out = ctx.getImageData(0, 0, 720, 720);
        let outside = 0,
          inside = 0;
        for (let y = 0; y < 720; y++)
          for (let x = 0; x < 720; x++) {
            const i = (y * 720 + x) * 4;
            if (base.data[i] !== out.data[i] || base.data[i + 1] !== out.data[i + 1] || base.data[i + 2] !== out.data[i + 2]) {
              if ((x + 0.5) / 720 < 0.235 || (x + 0.5) / 720 >= 0.77 || (y + 0.5) / 720 < 0.17 || (y + 0.5) / 720 >= 0.925) outside++;
              else inside++;
            }
          }
        return { outside, inside };
      });
      assert.equal(clipped.outside, 0);
      assert(clipped.inside > 50000);
      if (width === 390) await p.screenshot({ path: 'qa-shirt-back-overflow-390.png' });
      await p.locator('[data-face=front]').click();
      assert.equal(await p.evaluate(() => GiftEditor.transform.scale), 2.5);
      await p.locator('#customForm [type=submit]').click();
      await p.reload();
      await p.waitForSelector('#giftRecipient');
      assert.equal(await p.evaluate(() => cart[0].faces.front.transform.scale), 2.5);
      assert.equal(await p.evaluate(() => cart[0].faces.back.transform.scale), 2.5);
      const status = await p.evaluate(async () => {
        const s = await (await fetch('/api/session')).json();
        return (
          await fetch('/api/quote', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf },
            body: JSON.stringify({ items: cart }),
          })
        ).status;
      });
      assert.equal(status, 200);
      console.log('PASS overflow pixels clipped, scale 250%, keyboard/drag, independent faces, saved cart and server quote', width);
      await c.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
