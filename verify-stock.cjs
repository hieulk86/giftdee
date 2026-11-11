const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
const stock = require('./dist/stock-apparel.js');
assert.deepEqual(
  stock.profiles['hk-oversize'].rows.find((r) => r[0] === 'L'),
  ['L', 72, 55, 24, '70–80', '<180'],
);
assert.deepEqual(stock.profiles.hoodie.rows, [
  ['M', 72, 64, 58],
  ['L', 74, 66, 59],
  ['XL', 76, 70, 60],
]);
assert.deepEqual(stock.profiles['hk-baby-tee'].rows, [
  ['S', 58, 43, 17],
  ['M', 60, 45, 17],
]);
assert.deepEqual(
  stock.profiles['hk-long-sleeve'].rows.map((r) => r.slice(0, 5)),
  [
    ['M', 62, 57, 17, 52],
    ['L', 65, 60, 18, 53],
    ['XL', 68, 63, 19, 54],
  ],
);
assert.deepEqual(
  stock.profiles['hk-sweater'].rows.map((r) => r.slice(0, 4)),
  [
    ['S', 64, 53, 50],
    ['M', 68, 56, 54],
    ['L', 70, 58, 56],
    ['XL', 72, 60, 58],
  ],
);
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of process.env.QA_WIDTH ? [Number(process.env.QA_WIDTH)] : [360, 390, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 1000 } }),
        p = await c.newPage(),
        errors = [];
      p.setDefaultTimeout(25000);
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/api/orders', (r) => r.abort());
      await p.goto('http://127.0.0.1:4190/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      // Clothing filter lists exactly the stock-apparel profiles plus the Hawaiian shirt (across all pages).
      await p.locator('[data-filter=clothing]').click();
      assert.deepEqual((await ui.catalogIds(p)).sort(), [...Object.keys(stock.profiles), 'hawaiian-shirt'].sort());
      await p.locator('[data-filter=all]').click();
      for (const [id, profile] of Object.entries(stock.profiles)) {
        await ui.openCustomiser(p, id);
        await p.waitForFunction(
          (id) => document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert && GiftNewProducts.ready(id),
          id,
        );
        assert.deepEqual(await p.locator('#customSize option').evaluateAll((es) => es.map((e) => e.value)), profile.sizes);
        await (await ui.reveal(p, '#customName')).fill('Khách thử HK');
        await p.locator('#studio-tab-product').click();
        assert.equal(await p.locator('[name=productColor]').count(), profile.colors.length);
        const seen = new Set();
        for (const color of profile.colors) {
          await p.locator(`.product-color-option:has([value="${color}"])`).click();
          assert.equal(await p.locator('#previewColor').textContent(), stock.colors.find((c) => c.id === color).name);
          const pixels = await p.locator('#previewCanvas').evaluate((e) => e.toDataURL());
          assert(!seen.has(pixels));
          seen.add(pixels);
        }
        await p.locator('#studio-tab-size').click();
        assert.equal(await p.locator('#studio-panel-size tbody tr').count(), profile.rows.length);
        assert.match(await p.locator('#studio-panel-size').textContent(), /Ngang áo là bề ngang một mặt/);
        const size = profile.sizes.at(-1);
        await p.locator(`[data-pick-size="${size}"]`).click();
        assert.equal(await p.locator('#customSize').inputValue(), size);
        assert.equal(await p.locator(`[data-pick-size="${size}"]`).getAttribute('aria-pressed'), 'true');
        if (id === 'hk-oversize') assert.match(await p.locator('#studio-panel-size').textContent(), /L đã được shop sửa thành <180 cm/);
        if (id === 'hk-long-sleeve') assert.match(await p.locator('#studio-panel-size').textContent(), /17\/18\/19 cm/);
        await p.locator('#studio-panel-size details:last-of-type summary').click();
        await p.locator('#studio-panel-size img').scrollIntoViewIfNeeded();
        assert(await p.locator('#studio-panel-size img').evaluate((e) => e.complete && e.naturalWidth > 0));
        await p.locator('#studio-tab-size').click();
        await p.locator('#studio-panel-size').evaluate((e) => (e.scrollTop = 0));
        if (width === 390) await p.screenshot({ path: `output/qa-stock-size-${id}.png` });
        await p.locator('[data-face=back]').click();
        await p.locator('#studio-tab-text').click();
        await (await ui.reveal(p, '#customName')).fill('Mặt sau HK');
        if (width === 390) await p.locator('#preview').screenshot({ path: `output/qa-stock-${id}-back.png` });
        await p.locator('#customForm [type=submit]').click();
        await p.waitForFunction(() => !document.querySelector('#customDialog').open);
      }
      await ui.savedCart(p);
      await p.reload();
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await p.locator('#cartOpen').click();
      await p.waitForFunction((n) => document.querySelectorAll('.cart-item').length === n, Object.keys(stock.profiles).length);
      assert.equal(await p.locator('.cart-faces img').count(), Object.keys(stock.profiles).length * 2);
      const items = await p.evaluate(() => cart);
      for (const i of items) {
        assert.equal(i.size, stock.profiles[i.productId].sizes.at(-1));
        assert.equal(i.productColor, stock.profiles[i.productId].colors.at(-1));
        assert.equal(i.faces.front.name, 'Khách thử HK');
        assert.equal(i.faces.back.name, 'Mặt sau HK');
      }
      await p.locator('#reviewRequest').click();
      await p.waitForSelector('#checkoutForm:not([hidden])');
      const responses = await p.evaluate(async () => {
        const s = await (await fetch('/api/session')).json();
        const send = async (items) => {
          const r = await fetch('/api/quote', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf },
            body: JSON.stringify({ items }),
          });
          return { status: r.status, data: await r.json() };
        };
        const valid = await send(cart);
        const badColor = structuredClone(cart);
        badColor.find((i) => i.productId === 'hoodie').productColor = 'hk-white';
        const badSize = structuredClone(cart);
        badSize.find((i) => i.productId === 'hk-baby-tee').size = 'XL';
        return { valid, badColor: await send(badColor), badSize: await send(badSize) };
      });
      assert.equal(responses.valid.status, 200);
      // Stock apparel has sample prices, so the server quotes a real total.
      assert(Number.isInteger(responses.valid.data.total) && responses.valid.data.total > 0);
      assert.equal(responses.badColor.status, 400);
      assert.equal(responses.badSize.status, 400);
      // Keep old hoodie designs, but require an explicit new stock variant instead of silently substituting.
      await p.evaluate(async () => {
        const old = structuredClone(cart.find((i) => i.productId === 'hoodie'));
        old.size = 'Chờ shop xác nhận';
        old.productColor = 'original';
        await DeviceStore.put('studio', 'cart-v2', { revision: crypto.randomUUID(), items: [old] });
      });
      await p.reload();
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await p.locator('#cartOpen').click();
      await p.waitForFunction(() => document.querySelectorAll('.cart-item').length === 1);
      await p.getByRole('button', { name: 'Sửa Áo hoodie', exact: true }).click();
      await p.waitForFunction(() => !document.querySelector('#customForm').inert && document.querySelector('#customDialog').open);
      assert.equal(await p.locator('#customSize').inputValue(), '');
      assert.equal(await p.locator('[name=productColor]:checked').count(), 0);
      assert.match(await p.locator('#draftStatus').textContent(), /chọn lại/);
      assert.equal(await p.locator('#customName').inputValue(), 'Mặt sau HK');
      await p.locator('#studio-tab-product').click();
      await (await ui.reveal(p, '#customSize')).selectOption('M');
      await p.locator('.product-color-option:has([value="hk-black"])').click();
      await p.locator('#customForm [type=submit]').click();
      assert.equal(await p.evaluate(() => cart.length), 1);
      assert.equal(await p.evaluate(() => cart[0].productColor), 'hk-black');
      assert.equal(await p.evaluate(() => cart[0].size), 'M');
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      console.log(
        'PASS HK: 5 profiles, 27 colour options, source tables + L correction, both faces, reload, old hoodie recovery, invalid server variants',
        width,
      );
      await c.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
