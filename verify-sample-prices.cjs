const path = require('path'),
  { spawn } = require('child_process'),
  assert = require('assert/strict');
const { chromium } = require('./test/playwright.cjs');
(async () => {
  const folder = path.resolve('.staging', 'qa-sample-checkout-' + Date.now()),
    server = spawn(process.execPath, ['staging/server.cjs'], {
      env: { ...process.env, PORT: '4193', GOIGHEM_TEST_DATA: folder, STAGING_ADMIN_PASSWORD: 'fixture-owner' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  let b;
  try {
    await new Promise((r, j) => {
      server.stdout.on('data', (d) => {
        if (String(d).includes('STAGING ONLY')) r();
      });
      server.on('error', j);
    });
    b = await chromium.launch({ headless: true });
    const p = await b.newPage({ viewport: { width: 390, height: 1000 } });
    await p.goto('http://127.0.0.1:4193/');
    await p.waitForSelector('#reviewRequest', { state: 'attached' });
    assert.equal(await p.locator('.price').filter({ hasText: 'Chờ báo giá' }).count(), 0);
    await (await require('./test/ui.cjs').showProduct(p, 'hoodie')).click();
    await p.waitForFunction(() => !document.querySelector('#customForm').inert && GiftNewProducts.ready('hoodie'));
    await p.locator('#customName').fill('Khách thử giá mẫu');
    await p.locator('#customForm [type=submit]').click();
    await p.locator('#cartOpen').click();
    await p.locator('#reviewRequest').click();
    await p.waitForSelector('#checkoutForm:not([hidden])');
    assert.match(await p.locator('#quoteSummary').textContent(), /390\.000/);
    await p.locator('#shipName').fill('Khách giả kiểm thử');
    await p.locator('#shipPhone').fill('0901234567');
    await p.locator('#shipAddress').fill('Địa chỉ giả để kiểm thử');
    await p.locator('#shipProvince').selectOption('Hà Nội');
    await p.locator('#ackRequest').check();
    await p.locator('#legalOrderAccepted').check();
    await p.locator('#sendRequest').click();
    await p.waitForURL('**/payment?id=*');
    const rows = await p.evaluate(async () => await (await fetch('/api/orders')).json());
    assert.equal(rows.length, 1);
    assert.equal(rows[0].estimate.total, 390000);
    assert.equal(rows[0].items[0].productId, 'hoodie');
    await p.screenshot({ path: 'qa-sample-checkout-390.png' });
    console.log(
      'PASS all catalog prices shown; hoodie total 390000; UI submitted and server saved exactly one fake request in isolated fixture',
      folder,
    );
  } finally {
    await b?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
