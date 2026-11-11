const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 900 } }),
        p = await c.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto('http://127.0.0.1:4190');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await ui.openCustomiser(p, 'hk-oversize');
      await (await ui.reveal(p, '#customName')).fill('Khách thử ' + width);
      await p.locator('#studio-tab-image').click();
      await (await ui.reveal(p, '#customImage')).setInputFiles('dist/assets/shirt-supplier-front-back.jpg');
      await p.waitForFunction(() => GiftImageAPI.capture().photo && !filePending);
      await p.locator('[data-face=back]').click();
      await p.locator('#studio-tab-text').click();
      await (await ui.reveal(p, '#customName')).fill('Mặt sau thử');
      await p.locator('#customForm [type=submit]').click();
      await p.locator('#cartOpen').click();
      await p.locator('#reviewRequest').click();
      await p.locator('#shipName').fill('Khách giả ' + width);
      await p.locator('#shipPhone').fill('abc');
      await p.locator('#shipAddress').fill('Số 1 đường giả');
      await p.locator('#shipProvince').selectOption('Hà Nội');
      await p.locator('#ackRequest').check();
      await p.locator('#legalOrderAccepted').check();
      await p.locator('#sendRequest').click();
      assert.match(await p.locator('#phoneError').textContent(), /số di động Việt Nam hợp lệ/);
      // Sample prices are configured, so the quote shows amounts (no placeholders or NaN).
      const quote = await p.locator('#quoteSummary').textContent();
      assert.match(quote, /Áo thun dấu ấn[\s\S]*\d{3}\.000/);
      assert(!/NaN|undefined/.test(quote));
      await p.locator('#shipPhone').fill('0901234567');
      await p.screenshot({ path: `output/qa-checkout-${width}.png` });
      let intercepted = false;
      await p.route('**/api/orders', async (route) => {
        if (route.request().method() === 'POST' && !intercepted) {
          intercepted = true;
          await route.fetch();
          await route.abort('failed');
        } else await route.continue();
      });
      await p.locator('#sendRequest').click();
      await p.waitForFunction(() => document.querySelector('#orderError').textContent.includes('Chưa xác nhận kết quả'));
      await p.reload();
      await p.locator('#cartOpen').click();
      await p.locator('#reviewRequest').click();
      await p.getByRole('button', { name: 'Kiểm tra / gửi lại yêu cầu đang chờ' }).click();
      // The retried request resolves to the same order and goes on to its payment page.
      await p.waitForURL('**/payment?id=*');
      await p.goto('http://127.0.0.1:4190/orders');
      await p.waitForSelector('.order-card');
      assert.equal(await p.locator('.order-card').count(), 1);
      await p.screenshot({ path: `output/qa-order-${width}.png` });
      const data = await p.evaluate(async () => await (await fetch('/api/orders')).json());
      assert.equal(data.length, 1);
      assert.equal(data[0].items[0].sides.front.name, 'Khách thử ' + width);
      assert.equal(data[0].items[0].sides.back.name, 'Mặt sau thử');
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      await c.close();
      console.log('PASS checkout UI, phone validation, sample quote, lost response/reload/retry one order', width);
    }
    const a = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await a.goto('http://127.0.0.1:4190/admin');
    await a.locator('#adminPassword').fill(process.env.STAGING_ADMIN_PASSWORD || 'fixture-owner');
    await a.locator('#adminLogin button').click();
    await a.waitForSelector('#adminTools:not([hidden])');
    await a.screenshot({ path: 'output/qa-admin.png', fullPage: true });
    console.log('PASS owner admin login/list');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
