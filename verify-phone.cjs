const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
const before = process.argv.includes('--before');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [360, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } }),
        page = await context.newPage();
      let posts = 0;
      // Never send an order to the server: simulate network failure, then a server rejection.
      await page.route('**/api/orders', async (route) => {
        assert.equal(route.request().method(), 'POST');
        posts++;
        if (posts === 1) await route.abort('failed');
        else
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Lỗi máy chủ giả lập để kiểm thử' }),
          });
      });
      await page.goto('http://127.0.0.1:4190/');
      await page.waitForSelector('#reviewRequest', { state: 'attached' });
      await ui.openCustomiser(page, 'hk-oversize');
      await page.waitForFunction(() => document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert);
      await (await ui.reveal(page, '#customName')).fill('Kiểm thử điện thoại');
      await page.locator('#customForm [type=submit]').click();
      await page.locator('#cartOpen').click();
      await page.locator('#reviewRequest').click();
      const phone = page.locator('#shipPhone'),
        error = page.locator('#phoneError');
      if (!before) {
        assert.equal(await error.textContent(), '');
        await phone.fill('abc');
        assert.equal(await error.textContent(), '');
      }
      await page.locator('#shipName').fill('Khách giả');
      await phone.fill('abc');
      await page.locator('#shipAddress').fill('Địa chỉ giả');
      await page.locator('#shipProvince').selectOption('Hà Nội');
      await page.locator('#ackRequest').check();
      await page.locator('#legalOrderAccepted').check();
      await page.locator('#sendRequest').click();
      if (before) {
        assert.match(await page.locator('#orderError').textContent(), /số di động Việt Nam hợp lệ/);
        await phone.fill('0901234567');
        assert.match(await page.locator('#orderError').textContent(), /số di động Việt Nam hợp lệ/);
        await page.screenshot({ path: `output/qa-phone-before-${width}.png` });
        console.log('REPRODUCED stale phone error', width);
        await context.close();
        continue;
      }
      assert.equal(await error.getAttribute('role'), 'alert');
      assert.equal(await phone.getAttribute('aria-describedby'), 'phoneError');
      assert.equal(await phone.evaluate((e) => getComputedStyle(e).borderTopColor), 'rgb(180, 35, 50)');
      assert.match(await error.textContent(), /số di động Việt Nam hợp lệ/);
      assert.equal(await phone.getAttribute('aria-invalid'), 'true');
      await phone.fill('0901234567');
      assert.equal(await error.textContent(), '');
      assert.notEqual(await phone.evaluate((e) => getComputedStyle(e).borderTopColor), 'rgb(180, 35, 50)');
      assert.equal(await phone.getAttribute('aria-invalid'), 'false');
      assert.equal(await phone.getAttribute('aria-describedby'), null);
      assert(await phone.evaluate((e) => document.activeElement === e));
      await page.screenshot({ path: `output/qa-phone-after-${width}.png` });
      await phone.fill('abc');
      assert.equal(await phone.getAttribute('aria-invalid'), 'true');
      await page.locator('#sendRequest').click();
      assert.equal(posts, 0);
      await phone.fill('');
      assert.match(await error.textContent(), /Nhập số điện thoại/);
      await page.locator('#shipAddress').fill('');
      await page.locator('#sendRequest').click();
      assert.equal(posts, 0);
      // Paste-like insertText triggers the same browser input path without individual key presses.
      await phone.focus();
      await page.keyboard.insertText('+84 901 234 567');
      assert.equal(await error.textContent(), '');
      assert.equal(await page.locator('#shipAddress').evaluate((e) => e.validity.valueMissing), true);
      await page.locator('#sendRequest').click();
      assert.equal(posts, 0);
      await page.locator('#shipAddress').fill('Địa chỉ giả');
      await page.locator('#sendRequest').click();
      await page.waitForFunction(() => document.querySelector('#orderError').textContent.includes('Chưa xác nhận kết quả'));
      const network = await page.locator('#orderError').textContent();
      await phone.fill('abc');
      await phone.fill('0901234567');
      assert.equal(await page.locator('#orderError').textContent(), network);
      assert.equal(posts, 1);
      await page.locator('#sendRequest').click();
      await page.waitForFunction(() => document.querySelector('#orderError').textContent.includes('Lỗi máy chủ giả lập'));
      assert.equal(posts, 2);
      const server = await page.locator('#orderError').textContent();
      await phone.fill('abc');
      await phone.fill('0901234567');
      assert.equal(await page.locator('#orderError').textContent(), server);
      assert.equal(await page.locator('#shipName').inputValue(), 'Khách giả');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log('PASS phone live validation, empty, paste, other field, network/server isolation, retry', width);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
