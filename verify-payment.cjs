const fs = require('fs'),
  path = require('path'),
  { spawn } = require('child_process'),
  assert = require('assert/strict');
const { chromium } = require('./test/playwright.cjs');
(async () => {
  const folder = path.resolve('.staging', 'qa-payment-' + Date.now()),
    server = spawn(process.execPath, ['staging/server.cjs'], {
      env: { ...process.env, PORT: '4194', GOIGHEM_TEST_DATA: folder, STAGING_ADMIN_PASSWORD: 'fixture-owner' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  let browser;
  try {
    await new Promise((r, j) => {
      server.stdout.on('data', (d) => {
        if (String(d).includes('STAGING ONLY')) r();
      });
      server.on('error', j);
    });
    browser = await chromium.launch({ headless: true });
    const admin = await browser.newPage();
    await admin.goto('http://127.0.0.1:4194/admin.html');
    await admin.locator('#adminPassword').fill('fixture-owner');
    await admin.locator('#adminLogin button').click();
    await admin.waitForSelector('#configFields input', { state: 'attached' });
    for (const width of [360, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' }),
        p = await context.newPage();
      await p.goto('http://127.0.0.1:4194/');
      await p.waitForSelector('#reviewRequest', { state: 'attached' });
      await (await require('./test/ui.cjs').showProduct(p, 'hoodie')).click();
      await p.waitForFunction(() => !document.querySelector('#customForm').inert && GiftNewProducts.ready('hoodie'));
      await p.locator('#customName').fill('Khách thử thanh toán');
      await p.locator('#customForm [type=submit]').click();
      await p.locator('#cartOpen').click();
      await p.locator('#reviewRequest').click();
      await p.waitForSelector('#checkoutForm:not([hidden])');
      await p.locator('#shipName').fill('Khách giả');
      await p.locator('#shipPhone').fill('0901234567');
      await p.locator('#shipAddress').fill('Địa chỉ giả');
      await p.locator('#shipProvince').selectOption('Hà Nội');
      await p.locator('#ackRequest').check();
      await p.locator('#legalOrderAccepted').check();
      await p.locator('#sendRequest').click();
      await p.waitForURL('**/payment?id=*');
      await p.waitForSelector('#paymentContent:not([hidden])');
      assert.match(await p.locator('#paymentRule').textContent(), /100%/);
      assert.match(await p.locator('#paymentDue').textContent(), /390\.000/);
      assert.match(await p.locator('#bankDetails').textContent(), /298169999/);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.locator('#simulatePayment').click();
      assert.match(await p.locator('#paymentError').textContent(), /Đánh dấu/);
      await p.locator('#confirmSimulation').check();
      await p.locator('#simulatePayment').click();
      await p.waitForFunction(() => document.querySelector('#paymentState').textContent.includes('Đã mô phỏng'));
      await p.reload();
      await p.waitForSelector('#paymentContent:not([hidden])');
      assert(await p.locator('#simulatePayment').isDisabled());
      await p.screenshot({ path: 'qa-payment-' + width + '.png' });
      const result = await p.evaluate(async () => {
        const id = new URLSearchParams(location.search).get('id');
        return await (await fetch('/api/orders/' + id + '/payment')).json();
      });
      assert.equal(result.payment.realPaidAmount, 0);
      assert.equal(result.order.state, 'received');
      const outsider = await browser.newPage();
      const blocked = await outsider.request.get('http://127.0.0.1:4194/api/orders/' + result.order.id + '/payment');
      assert.equal(blocked.status(), 404);
      await outsider.close();
      console.log('PASS UI redirect, 100% amount, bank data, simulation only, reload and ownership', width);
      await context.close();
    }
    const context = await browser.newContext(),
      p = await context.newPage();
    await p.goto('http://127.0.0.1:4194/');
    for (const total of [999999, 1000000, 1000001]) {
      await admin.evaluate(async (total) => {
        const s = await (await fetch('/api/session')).json(),
          c = await (await fetch('/api/config')).json();
        c.prices.hoodie = total - 40000;
        c.reviewedRisk = ['prices.hoodie'];
        const r = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf },
          body: JSON.stringify(c),
        });
        if (!r.ok) throw Error('config fail ' + r.status + ' ' + (await r.text()));
      }, total);
      const result = await p.evaluate(async () => {
        const s = await (await fetch('/api/session')).json(),
          c = await (await fetch('/api/config')).json();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 8;
        const image = canvas.toDataURL();
        const f = {
          name: 'Fake',
          message: '',
          color: '#283ed4',
          font: 'Be Vietnam Pro',
          image: '',
          transform: { scale: 0.7, x: 0.5, y: 0.35 },
        };
        const legal = await (await fetch('/api/legal')).json();
        const body = {
          idempotencyKey: crypto.randomUUID(),
          configVersion: c.version,
          acknowledged: true,
          legalConsent: { version: legal.version, accepted: true },
          customer: { name: 'Khách giả', phone: '0901234567', address: 'Giả', province: 'Thử' },
          originals: {},
          items: [
            {
              productId: 'hoodie',
              size: 'M',
              productColor: 'hk-cream',
              quantity: 1,
              faces: { front: f, back: { ...f, name: '' } },
              previews: { front: image, back: image },
            },
          ],
        };
        const send = async (url, data) => {
          const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf },
            body: JSON.stringify(data),
          });
          return { status: r.status, data: await r.json() };
        };
        const created = await send('/api/orders', body);
        if (created.status !== 201) throw Error(JSON.stringify(created));
        const o = created.data;
        const duplicate = await send('/api/orders', body);
        const forged = await send('/api/orders/' + o.id + '/payment/simulate', { confirmSimulation: true, dueNow: 1 });
        const simulations = await Promise.all(
          Array.from({ length: 5 }, () => send('/api/orders/' + o.id + '/payment/simulate', { confirmSimulation: true })),
        );
        const saved = await (await fetch('/api/orders/' + o.id)).json();
        return { o, duplicate, forged, simulations, saved };
      });
      assert.equal(result.o.payment.total, total);
      assert.equal(result.o.payment.percent, total < 1000000 ? 100 : 50);
      assert.equal(result.o.payment.dueNow, total < 1000000 ? total : Math.ceil(total / 2));
      assert.equal(result.duplicate.data.id, result.o.id);
      assert.equal(result.forged.status, 400);
      assert.equal(result.saved.events.filter((e) => e.action === 'payment_simulated').length, 1);
      assert(result.simulations.every((r) => r.data.payment.simulatedAt === result.saved.payment.simulatedAt));
      assert.equal(result.saved.payment.realPaidAmount, 0);
      console.log(
        'PASS threshold',
        total,
        'due',
        result.o.payment.dueNow,
        'balance',
        result.o.payment.remaining,
        'duplicate/tamper/concurrent simulation checks',
      );
    }
    console.log('All tests use fake requests in isolated fixture', folder);
  } finally {
    await browser?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
