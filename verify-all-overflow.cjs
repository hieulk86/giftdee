const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs'),
  assert = require('assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const context = await b.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' }),
        p = await context.newPage();
      p.setDefaultTimeout(25000);
      await p.goto('http://127.0.0.1:4190/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      // figurine-3d opens its own reference-photo page instead of the print customiser.
      const ids = await p.evaluate(() => PRODUCTS.filter((x) => !x.retired && x.id !== 'figurine-3d').map((x) => x.id));
      const sidesOf = {};
      for (const id of ids) {
        await ui.openCustomiser(p, id);
        await p.waitForFunction(
          (id) => selected?.id === id && document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert,
          id,
        );
        if (id === 'tumbler')
          await p.evaluate(() => {
            document.querySelector('#printMode').value = 'faces';
            document.querySelector('#printMode').dispatchEvent(new Event('change'));
          });
        // One-sided products (e.g. bandana) only offer the front.
        const sides = (sidesOf[id] = await p.$$eval('[data-face]', (a) => a.filter((x) => x.offsetParent).map((x) => x.dataset.face)));
        for (const side of sides) {
          await p.locator('[data-face=' + side + ']').click();
          await p.evaluate(async () => {
            const c = document.createElement('canvas');
            c.width = c.height = 80;
            const x = c.getContext('2d');
            x.fillStyle = '#ff2200';
            x.fillRect(0, 0, 80, 80);
            await GiftImageAPI.apply(c.toDataURL(), { ...GiftImageAPI.capture(), replaceOriginal: true });
          });
          await p.locator('#studio-tab-image').click();
          await (await ui.reveal(p, '#imageScale')).fill('250');
          await (await ui.reveal(p, '#imageScale')).dispatchEvent('input');
          assert.equal(await p.evaluate(() => GiftEditor.transform.scale), 2.5);
          const checked = await p.evaluate((id) => {
            const photo = GiftEditor.current.photo,
              t = GiftEditor.transform,
              r = GiftMockup.ratio(id),
              box = GiftMockup.imageBox(photo, r, t);
            const c = document.createElement('canvas');
            c.width = c.height = 180;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 180, 180);
            const base = ctx.getImageData(0, 0, 180, 180);
            GiftMockup.composite(ctx, id, { name: '', message: '', color: '#283ed4', font: 'Be Vietnam Pro', transform: t }, photo, base);
            const out = ctx.getImageData(0, 0, 180, 180);
            let outside = 0,
              changed = 0;
            for (let y = 0; y < 180; y++)
              for (let x = 0; x < 180; x++) {
                const i = (y * 180 + x) * 4;
                if (out.data[i + 1] !== 255) {
                  changed++;
                  const [u, v] = GiftMockup.inverse(id, (x + 0.5) / 180, (y + 0.5) / 180);
                  if (u < -0.0001 || u > 1.0001 || v < -0.0001 || v > 1.0001) outside++;
                }
              }
            return { outside, changed, overflow: box.x < 0 || box.y < 0 || box.x + box.w > 1 || box.y + box.h > 1 };
          }, id);
          assert(checked.overflow);
          assert.equal(checked.outside, 0, id + ' clipped');
          assert(checked.changed > 0);
          await p.locator('#editCanvas').focus();
          await p.keyboard.press('ArrowRight');
          assert(
            (await p.evaluate(() => GiftEditor.transform.x)) > 0.5,
            id +
              ' ' +
              side +
              ' ' +
              JSON.stringify(await p.evaluate(() => ({ mode: GiftEditor.mode, printMode: GiftEditor.printMode, t: GiftEditor.transform }))),
          );
        }
        if (width === 390 && id === 'hoodie') await p.screenshot({ path: 'output/qa-all-overflow-390.png' });
        await p.locator('#customForm [type=submit]').click();
        await p.waitForFunction(() => !document.querySelector('#customDialog').open);
      }
      await p.reload();
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      assert.equal(await p.evaluate(() => cart.length), ids.length);
      assert(
        await p.evaluate(
          (sidesOf) => cart.every((i) => sidesOf[i.productId].every((side) => i.faces[side].transform.scale === 2.5)),
          sidesOf,
        ),
      );
      const quoteStatus = await p.evaluate(async () => {
        const session = await (await fetch('/api/session')).json();
        return (
          await fetch('/api/quote', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf },
            body: JSON.stringify({ items: cart }),
          })
        ).status;
      });
      assert.equal(quoteStatus, 200);
      await p.evaluate(() => openCustom('tumbler'));
      await p.waitForFunction(() => !document.querySelector('#customForm').inert);
      await p.evaluate(async () => {
        document.querySelector('#printMode').value = 'wrap';
        document.querySelector('#printMode').dispatchEvent(new Event('change'));
        const c = document.createElement('canvas');
        c.width = 600;
        c.height = 300;
        const x = c.getContext('2d');
        x.fillStyle = '#ee2200';
        x.fillRect(0, 0, 300, 300);
        x.fillStyle = '#0022ee';
        x.fillRect(300, 0, 300, 300);
        await GiftImageAPI.apply(c.toDataURL(), { ...GiftImageAPI.capture(), replaceOriginal: true });
      });
      await p.locator('#studio-tab-image').click();
      const old = await p.evaluate(() => GiftWrap.texture(GiftEditor.wrap).toDataURL());
      await (await ui.reveal(p, '#imageScale')).fill('250');
      await (await ui.reveal(p, '#imageScale')).dispatchEvent('input');
      assert.notEqual(await p.evaluate(() => GiftWrap.texture(GiftEditor.wrap).toDataURL()), old);
      await p.getByText('Xem dải in & tải file tham chiếu', { exact: true }).click();
      await p.locator('#wrapStrip').focus();
      await p.keyboard.press('ArrowRight');
      assert(
        (await p.evaluate(() => GiftEditor.wrap.wrap.focusX)) < 0.5,
        JSON.stringify(
          await p.evaluate(() => ({
            focus: document.activeElement.id,
            wrap: GiftEditor.wrap.wrap,
            photo: !!GiftEditor.wrap.photo,
            hidden: document.getElementById('wrapTools').hidden,
            mode: GiftEditor.printMode,
          })),
        ),
      );
      console.log(
        'PASS all customisable products, every face: 250% overflow pixel clipping, keyboard movement, cart reload, server quote; 360 wrap zoom/pan',
        width,
      );
      await context.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
