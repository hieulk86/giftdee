const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ headless: true });
  let a, original;
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(20000);
    await p.goto('http://127.0.0.1:4190');
    await p.waitForSelector('#reviewRequest', { state: 'attached' });
    await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
    await p.locator('#customName').fill('Duyệt mẫu thử');
    await p.locator('#customForm [type=submit]').click();
    await p.locator('#cartOpen').click();
    await p.locator('#reviewRequest').click();
    for (const [id, value] of [
      ['shipName', 'Khách giả duyệt mẫu'],
      ['shipPhone', '0901234567'],
      ['shipAddress', 'Địa chỉ giả'],
      ['shipProvince', 'Tỉnh thử'],
    ])
      await p.locator('#' + id).fill(value);
    await p.locator('#ackRequest').check();
    await p.locator('#legalOrderAccepted').check();
    await p.locator('#sendRequest').click();
    await p.getByRole('link', { name: 'Xem xác nhận và theo dõi yêu cầu' }).click();
    await p.waitForSelector('.order-card');
    const order = await p.evaluate(async () => (await (await fetch('/api/orders')).json())[0]);
    a = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await a.goto('http://127.0.0.1:4190/admin');
    await a.locator('#adminPassword').fill(fs.readFileSync('.staging/admin-password.txt', 'utf8').trim());
    await a.locator('#adminLogin button').click();
    await a.waitForSelector('#adminTools:not([hidden])');
    original = await a.evaluate(async () => await (await fetch('/api/config')).json());
    await a.locator('#adminTools summary').click();
    await a.getByLabel('Giá sản phẩm Áo thun', { exact: true }).fill('100000');
    await a.getByLabel('Phí tùy chỉnh', { exact: true }).fill('10000');
    await a.getByLabel('Phí in hai mặt', { exact: true }).fill('15000');
    await a.getByLabel('Phí vận chuyển', { exact: true }).fill('25000');
    await a.locator('#configForm [type=submit]').click();
    await require('./test/ui.cjs').confirmSettingsReview(a);
    await a.waitForFunction(() => document.querySelector('#configSaved').textContent.includes('Đã lưu'));
    let card = a.locator('.order-card').filter({ hasText: order.code });
    await card.getByLabel('Ngày nhận shop xác nhận (dữ liệu thử)').fill('2026-11-20');
    await card.getByRole('button', { name: 'Gửi báo giá và mẫu cuối cho khách duyệt' }).click();
    await p.reload();
    await p.getByText('Mẫu cuối phiên bản 1', { exact: true }).waitFor();
    await p.screenshot({ path: 'qa-final-approval-mobile.png', fullPage: true });
    await p.locator('.order-card input[type=checkbox]').check();
    await p.getByRole('button', { name: 'Xác nhận mẫu cuối', exact: true }).click();
    await p.getByText('Khách đã duyệt phiên bản 1', { exact: true }).waitFor();
    await a.reload();
    card = a.locator('.order-card').filter({ hasText: order.code });
    await card.getByRole('button', { name: 'Chuyển: Đang sản xuất', exact: true }).click();
    await p.reload();
    assert((await p.locator('.order-card h2').textContent()).includes('Đang sản xuất'));
    await a.screenshot({ path: 'qa-admin-final.png', fullPage: true });
    console.log(
      'PASS: customer sends request UI → owner configures fees UI → owner sends proof UI → customer approves exact version UI → production UI, at mobile 390px.',
    );
  } finally {
    if (a && original)
      await a
        .evaluate(async (original) => {
          const s = await (await fetch('/api/session')).json();
          await fetch('/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf },
            body: JSON.stringify(original),
          });
        }, original)
        .catch(() => {});
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
