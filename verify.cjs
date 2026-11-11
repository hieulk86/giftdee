'use strict';
// Storefront smoke test: catalog, filters, search, customiser, cart persistence, quantity, removal, layout.
const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
const base = process.env.GIFTDEE_SITE || 'http://127.0.0.1:4187';

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const resp = await page.goto(base + '/');
    assert.equal(resp.status(), 200);

    // Catalog: 8 cards per desktop page, pagination summary covers every live product.
    const cards = () => page.$$eval('#products [data-custom]', (a) => a.map((x) => x.dataset.custom));
    await page.waitForSelector('#products .product-card');
    const live = await page.evaluate(() => PRODUCTS.filter((p) => !p.retired).map((p) => p.id));
    assert.equal((await cards()).length, Math.min(8, live.length));
    assert.match(await page.locator('.catalog-page-summary').first().textContent(), new RegExp(`/ ${live.length} sản phẩm`));
    assert(!(await page.evaluate(() => PRODUCTS.filter((p) => p.retired).map((p) => p.id))).some((id) => live.includes(id)));

    // Filters show exactly the products of that category.
    for (const filter of ['clothing', 'accessories', 'drinkware', 'engraved', 'keepsake']) {
      await page.locator(`[data-filter=${filter}]`).click();
      const expected = await page.evaluate((f) => PRODUCTS.filter((p) => !p.retired && p.category === f).map((p) => p.id), filter);
      assert.deepEqual((await cards()).sort(), expected.slice(0, 8).sort(), filter);
    }
    await page.locator('[data-filter=all]').click();

    // Search: no match shows the empty state; unaccented search still finds the mug.
    await page.locator('#search').fill('khongtimthayzz');
    assert.equal((await cards()).length, 0);
    assert.match(await page.locator('#products').textContent(), /Chưa có món quà phù hợp/);
    await page.locator('#search').fill('ly su');
    assert.deepEqual(await cards(), ['mug']);
    await page.locator('#search').fill('');

    // Customise a mug: name on the preview, quantity in the Product tab, price follows quantity.
    await ui.openCustomiser(page, 'mug');
    await page.locator('#customName').fill('Minh Anh');
    await (await ui.reveal(page, '#quantity')).fill('2');
    await page.waitForFunction(() => document.querySelector('#previewQuantity').textContent.includes('2 sản phẩm'));
    assert.deepEqual(await page.$$eval('#customSize option', (a) => a.map((o) => o.value)), ['325 ml', '450 ml']);
    assert.match(await page.locator('#customPrice').textContent(), /278\.000/);
    await page.locator('#customForm [type=submit]').click();
    await page.waitForFunction(() => !document.querySelector('#customDialog').open);
    assert.equal(await page.locator('#cartCount').textContent(), '2');

    // Cart survives a reload; + and remove update the count.
    await page.reload();
    await page.waitForSelector('#products .product-card');
    await page.waitForFunction(() => document.querySelector('#cartCount').textContent === '2');
    await page.locator('#cartOpen').click();
    await page.waitForSelector('#cartItems .cart-item');
    assert.match(await page.locator('#cartItems').textContent(), /Ly sứ kể chuyện[\s\S]*325 ml[\s\S]*Minh Anh/);
    await page.locator('[data-qty="1"]').first().click();
    await page.waitForFunction(() => document.querySelector('#cartCount').textContent === '3');
    await page.locator('[data-remove]').first().click();
    await page.waitForFunction(() => document.querySelector('#cartCount').textContent === '0');
    assert.match(await page.locator('#cartItems').textContent(), /Giỏ quà đang chờ/);
    await page.locator('[data-close=cartDialog]').click();

    // Layout: no horizontal overflow on phones; the customiser fits the screen.
    await page.screenshot({ path: 'output/home-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: 'output/home-mobile.png', fullPage: true });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await ui.openCustomiser(page, 'tote');
    assert(await page.evaluate(() => document.querySelector('#customDialog').getBoundingClientRect().width <= innerWidth));
    await page.locator('[data-close=customDialog]').click();

    assert.deepEqual(errors, []);
    console.log('PASS storefront: catalog pages, filters, accent-free search, mug customiser, cart reload/quantity/remove, 390 px layout.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
