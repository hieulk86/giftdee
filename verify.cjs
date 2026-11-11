const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const resp = await page.goto('http://127.0.0.1:4187');
  assert.equal(resp.status(), 200);
  await page.waitForFunction(() => document.querySelectorAll('.product-card').length === 6);
  await page.locator('[data-filter=memory]').click();
  assert.equal(await page.locator('.product-card').count(), 2);
  await page.locator('[data-filter=all]').click();
  await page.locator('#search').fill('không có');
  assert.equal(await page.locator('.product-card').count(), 0);
  await page.locator('#search').fill('');
  await (await require('./test/ui.cjs').showProduct(page, 'mug')).click();
  await page.locator('#customName').fill('Minh Anh');
  await page.locator('#customMessage').fill('Chúc một ngày vui');
  await page.locator('#quantity').fill('2');
  assert.equal(await page.locator('#previewText').textContent(), 'Minh Anh');
  await page.locator('#customForm [type=submit]').click();
  assert.equal(await page.locator('#cartCount').textContent(), '2');
  await page.reload();
  assert.equal(await page.locator('#cartCount').textContent(), '2');
  await page.locator('#cartOpen').click();
  await page.locator('[data-qty="1"]').click();
  assert.equal(await page.locator('#cartCount').textContent(), '3');
  await page.locator('[name=customer]').fill('Người thử mẫu');
  await page.locator('[name=phone]').fill('0901234567');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#requestForm [type=submit]').click();
  const download = await downloadPromise;
  assert(download.suggestedFilename().endsWith('.json'));
  await page.locator('[data-remove]').click();
  assert.equal(await page.locator('#cartCount').textContent(), '0');
  assert.equal(await page.locator('#requestForm').isHidden(), true);
  await page.locator('[data-close=cartDialog]').click();
  await page.screenshot({ path: 'desktop-preview.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'mobile-preview.png', fullPage: true });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await (await require('./test/ui.cjs').showProduct(page, 'tote')).click();
  assert(await page.evaluate(() => document.querySelector('#customDialog').getBoundingClientRect().width <= innerWidth));
  await page.locator('[data-close=customDialog]').click();
  assert.deepEqual(errors, []);
  console.log(
    'PASS: filters, search, personalization, quantities, cart persistence, draft download, deletion, desktop/mobile overflow. WebMCP browser support:',
    await page.evaluate(() => !!document.modelContext),
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
