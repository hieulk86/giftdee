'use strict';
// "Thiết kế cùng Goblin" studio (ai.html) → multi-product preview → cart / customiser handoff.
const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.GIFTDEE_SITE || 'http://127.0.0.1:4187';
const art = 'dist/assets/tumbler-reference.png';

(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const checked = () => p.$$eval('[name=aiProducts]:checked', (a) => a.map((e) => e.value));

    // ?product= preselects one product; buttons stay disabled until there is artwork.
    await p.goto(base + '/ai.html?product=mug');
    assert.deepEqual(await checked(), ['mug']);
    for (const id of ['#useArt', '#downloadArt', '#clearArt']) assert(await p.locator(id).isDisabled(), id);
    // Legacy ?product=shirt maps to the merged T-shirt.
    await p.goto(base + '/ai.html?product=shirt');
    assert.deepEqual(await checked(), ['hk-oversize']);

    // Product picker: accent-free search, multi-select, summary count, choice survives a reload.
    await p.goto(base + '/ai.html?product=mug');
    await p.locator('#aiProductSummary').click();
    await p.locator('#aiProductSearch').fill('ao thun');
    assert.equal(await p.locator('#aiProductSearchStatus').textContent(), '1 sản phẩm phù hợp');
    await p.locator('[name=aiProducts][value=hk-oversize]').check();
    assert.equal(await p.locator('#aiProductSummary').textContent(), 'Chọn sản phẩm · 2 đã chọn');
    await p.locator('#aiProductSearch').fill('khongcozz');
    assert.match(await p.locator('#aiProductSearchStatus').textContent(), /Không tìm thấy/);
    await p.goto(base + '/ai.html');
    assert.deepEqual((await checked()).sort(), ['hk-oversize', 'mug']);

    // Upload: non-images are rejected; an image enables download/clear/use and survives a reload.
    fs.mkdirSync('output', { recursive: true });
    fs.writeFileSync('output/not-an-image.txt', 'text');
    await p.locator('#aiUpload').setInputFiles('output/not-an-image.txt');
    await p.waitForFunction(() => /PNG, JPG hoặc WebP/.test(document.querySelector('#aiError').textContent));
    assert(await p.locator('#useArt').isDisabled());
    await p.locator('#aiUpload').setInputFiles(art);
    await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
    assert.match(await p.locator('#artCaption').textContent(), /Ảnh của bạn · \d+ × \d+ px/);
    const download = p.waitForEvent('download');
    await p.locator('#downloadArt').click();
    assert.equal((await download).suggestedFilename(), 'goi-ghem-thiet-ke.png');
    await p.locator('#clearArt').click();
    assert(await p.locator('#useArt').isDisabled());
    await p.locator('#aiUpload').setInputFiles(art);
    await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
    await p.reload();
    await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
    assert.match(await p.locator('#artCaption').textContent(), /Đã khôi phục hình/);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: 'output/ai-mobile.png', fullPage: true });

    // Handoff: one card per chosen product with its own sizes; add to cart; try more products.
    await p.locator('#useArt').click();
    await p.waitForURL('**/multi-preview.html');
    await p.waitForSelector('#multiProducts .multi-product');
    assert.deepEqual(await p.$$eval('.multi-product h2', (a) => a.map((h) => h.textContent)), ['Ly sứ kể chuyện', 'Áo thun dấu ấn']);
    const mug = p.locator('.multi-product').filter({ hasText: 'Ly sứ' });
    assert.deepEqual(
      await mug
        .locator('select')
        .first()
        .evaluate((s) => [...s.options].map((o) => o.value)),
      ['325 ml', '450 ml'],
    );
    await mug.locator('input[type=number]').fill('2');
    await mug.locator('button[type=submit]').click();
    await p.waitForFunction(() => document.querySelector('#cartCount').textContent === '2');
    assert.match(await mug.locator('p[role=status]').textContent(), /Đã thêm vào giỏ quà/);
    await p.locator('#multiPicker summary').click();
    await p.locator('#multiPicker input[value=tote]').check();
    await p.waitForFunction(() => document.querySelector('#multiStatus').textContent.startsWith('3 sản phẩm'));
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // "Chỉnh vị trí / chữ" opens the full customiser on the home page with the same artwork.
    await p.locator('.multi-product').filter({ hasText: 'Áo thun' }).locator('a.text-link').click();
    await p.waitForFunction(() => document.querySelector('#customDialog')?.open && window.GiftImageAPI?.capture?.().photo);
    assert.equal(await p.locator('#customTitle').textContent(), 'Áo thun dấu ấn');
    assert.equal(await p.locator('#cartCount').textContent(), '2');

    await p.setViewportSize({ width: 1440, height: 1000 });
    await p.goto(base + '/ai.html');
    await p.screenshot({ path: 'output/ai-desktop.png', fullPage: true });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log(
      'PASS Goblin studio: query preselect, picker search/multi-select/persistence, upload validation, download/clear/restore, multi-preview cart and customiser handoff, no JS errors.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
