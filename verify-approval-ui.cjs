const ui = require('./test/ui.cjs');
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
    await ui.openCustomiser(p, 'hk-oversize');
    await (await ui.reveal(p, '#customName')).fill('Duyệt mẫu thử');
    await p.locator('#customForm [type=submit]').click();
    await p.locator('#cartOpen').click();
    await p.locator('#reviewRequest').click();
    for (const [id, value] of [
      ['shipName', 'Khách giả duyệt mẫu'],
      ['shipPhone', '0901234567'],
      ['shipAddress', 'Địa chỉ giả'],
    ])
      await p.locator('#' + id).fill(value);
    await p.locator('#shipProvince').selectOption('Hà Nội');
    await p.locator('#ackRequest').check();
    await p.locator('#legalOrderAccepted').check();
    await p.locator('#sendRequest').click();
    // A new request goes to its payment page; the customer follows it from "Đơn của tôi".
    await p.waitForURL('**/payment?id=*');
    await p.goto('http://127.0.0.1:4190/orders');
    await p.waitForSelector('.order-card');
    const order = await p.evaluate(async () => (await (await fetch('/api/orders')).json())[0]);
    a = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await a.goto('http://127.0.0.1:4190/admin');
    await a.locator('#adminPassword').fill(process.env.STAGING_ADMIN_PASSWORD || 'fixture-owner');
    await a.locator('#adminLogin button').click();
    await a.waitForSelector('#adminTools:not([hidden])');
    original = await a.evaluate(async () => await (await fetch('/api/config')).json());
    await ui.fillSetting(a, 'prices', 'hk-oversize', 100000);
    await ui.fillSetting(a, 'fees', 'custom', 10000);
    await ui.fillSetting(a, 'fees', 'twoSides', 15000);
    await ui.fillSetting(a, 'fees', 'shipping', 25000);
    await a.locator('#configForm [type=submit]').click();
    await require('./test/ui.cjs').confirmSettingsReview(a);
    await a.waitForFunction(() => document.querySelector('#configSaved').textContent.includes('Đã lưu'));
    // Orders live in the Orders view, each folded behind a 'Xem đơn <code>' summary.
    await a.locator('[data-view=orders]').first().click();
    await a.getByLabel('Xem đơn ' + order.code).click();
    let card = a.locator('.order-card').filter({ hasText: order.code });
    await card.locator('summary', { hasText: 'Xử lý đơn' }).click();
    await card.getByLabel('Ngày nhận shop xác nhận (dữ liệu thử)').fill('2026-11-20');
    await card.getByRole('button', { name: 'Gửi báo giá và mẫu cuối cho khách duyệt' }).click();
    await p.reload();
    await p.getByText('Mẫu cuối phiên bản 1', { exact: true }).waitFor();
    await p.screenshot({ path: 'output/qa-final-approval-mobile.png', fullPage: true });
    await p.locator('.order-card input[type=checkbox]').check();
    await p.getByRole('button', { name: 'Xác nhận mẫu cuối', exact: true }).click();
    await p.getByText('Khách đã duyệt phiên bản 1', { exact: true }).waitFor();
    await a.reload();
    await a.locator('[data-view=orders]').first().click();
    await a.getByLabel('Xem đơn ' + order.code).click();
    card = a.locator('.order-card').filter({ hasText: order.code });
    await card.locator('summary', { hasText: 'Xử lý đơn' }).click();
    await card.getByRole('button', { name: 'Chuyển: Đang sản xuất', exact: true }).click();
    // Status changes ask the owner to confirm (with an optional note).
    await a.locator('dialog.admin-confirm[open]').getByRole('button', { name: 'Xác nhận', exact: true }).click();
    await a.waitForFunction(() => !document.querySelector('dialog.admin-confirm[open]'));
    await p.reload();
    assert((await p.locator('.order-card h2').textContent()).includes('Đang sản xuất'));
    await a.screenshot({ path: 'output/qa-admin-final.png', fullPage: true });
    console.log(
      'PASS: customer sends request UI → owner configures fees UI → owner sends proof UI → customer approves exact version UI → production UI, at mobile 390px.',
    );
  } finally {
    if (a && original)
      await a
        .evaluate(async (original) => {
          const s = await (await fetch('/api/session')).json();
          const r = await fetch('/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf },
            // Restoring large price changes must be marked as reviewed, like any owner save.
            body: JSON.stringify({
              ...original,
              reviewedRisk: [
                ...Object.keys(original.prices).map((k) => 'prices.' + k),
                ...Object.keys(original.fees).map((k) => 'fees.' + k),
                ...Object.entries(original.variantPrices || {}).flatMap(([id, v]) =>
                  Object.keys(v).map((k) => 'variantPrices.' + id + '.' + k),
                ),
              ],
            }),
          });
          if (!r.ok) throw Error('restore config failed: ' + (await r.text()));
        }, original)
        .catch((e) => console.error('Could not restore config:', e.message));
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
