const fs = require('fs'),
  path = require('path'),
  { spawn } = require('child_process'),
  assert = require('assert/strict');
const { chromium } = require('./test/playwright.cjs');
(async () => {
  const folder = path.resolve('.staging', 'qa-admin-fixed-' + Date.now()),
    server = spawn(process.execPath, ['staging/server.cjs'], {
      env: { ...process.env, PORT: '4192', GOIGHEM_TEST_DATA: folder, STAGING_ADMIN_PASSWORD: 'fixture-owner' },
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
    for (const width of [360, 390, 1440]) {
      const context = await b.newContext({ viewport: { width, height: 1000 } }),
        p = await context.newPage();
      await p.goto('http://127.0.0.1:4192/admin.html');
      await p.locator('#adminPassword').fill('fixture-owner');
      await p.locator('#adminLogin button').click();
      await p.locator('[data-view=settings]').first().click();
      await p.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
      await p.waitForSelector('#configFields input');
      const get = () => p.evaluate(async () => await (await fetch('/api/config')).json());
      const before = await get();
      assert.equal(await p.locator('[data-group=prices]').count(), Object.keys(before.prices).length);
      const checks = await p
        .locator('[data-group=prices], [data-group=variantPrices]')
        .evaluateAll((es) =>
          es.map((i) => ({
            text: i.labels[0].textContent,
            key: i.dataset.key,
            size: i.dataset.size,
            linked: i.labels[0].htmlFor === i.id,
          })),
        );
      for (const x of checks) {
        assert(x.linked);
        assert(!x.text.includes('undefined'));
        assert(x.text.includes(before.products.find((p) => p.id === x.key).name));
        assert(x.text.includes(x.key));
        if (x.size) assert(x.text.includes(x.size));
      }
      assert.equal(new Set(checks.map((x) => x.text)).size, checks.length);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const target = p.locator('[data-group=prices][data-key=hoodie]');
      await p.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
      await target.focus();
      await target.fill(String(100000 + width));
      await p.locator('#configForm [type=submit]').click();
      await require('./test/ui.cjs').confirmSettingsReview(p);
      await p.waitForFunction(() => document.querySelector('#configSaved').textContent.includes('Đã lưu'));
      let after = await get();
      const expected = structuredClone(before.prices);
      expected.hoodie = 100000 + width;
      assert.deepEqual(after.prices, expected);
      assert.deepEqual(after.variantPrices, before.variantPrices);
      assert.deepEqual(after.fees, before.fees);
      await p.reload();
      await p.locator('[data-view=settings]').first().click();
      await p.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
      await p.waitForSelector('[data-group=prices]');
      assert.equal(await p.locator('[data-group=prices][data-key=hoodie]').getAttribute('data-raw'), String(100000 + width));
      const variant = p.locator('[data-group=variantPrices][data-key=hoodie][data-size=M]');
      await p.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
      await variant.focus();
      await variant.fill(String(200000 + width));
      await p.locator('#configForm [type=submit]').click();
      await require('./test/ui.cjs').confirmSettingsReview(p);
      await p.waitForFunction(() => document.querySelector('#configSaved').textContent.includes('Đã lưu'));
      const next = await get();
      const variants = structuredClone(after.variantPrices);
      variants.hoodie.M = 200000 + width;
      assert.deepEqual(next.variantPrices, variants);
      assert.deepEqual(next.prices, after.prices);
      await p.route('**/api/config', async (r) => {
        if (r.request().method() === 'POST')
          return r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Lỗi lưu thử' }) });
        return r.continue();
      });
      await p.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
      await variant.focus();
      await variant.fill('345678');
      await p.locator('#configForm [type=submit]').click();
      await require('./test/ui.cjs').confirmSettingsReview(p);
      await p.waitForFunction(() => document.querySelector('#configSaved').textContent.includes('Chưa lưu'));
      assert.equal(await variant.getAttribute('data-raw'), '345678');
      assert.equal((await get()).variantPrices.hoodie.M, 200000 + width);
      await p.unroute('**/api/config');
      await p.locator('#configForm [type=submit]').click();
      await require('./test/ui.cjs').confirmSettingsReview(p);
      await p.waitForFunction(() => document.querySelector('#configSaved').textContent.includes('Đã lưu'));
      assert.equal((await get()).variantPrices.hoodie.M, 345678);
      await target.scrollIntoViewIfNeeded();
      await p.screenshot({ path: 'qa-admin-labels-after-' + width + '.png' });
      for (const kind of ['missing-name', 'unknown-code']) {
        await p.route('**/api/config', async (r) => {
          const response = await r.fetch(),
            data = await response.json();
          if (kind === 'missing-name') data.products.find((p) => p.id === 'hoodie').name = '';
          else data.prices['missing-sku'] = 123;
          await r.fulfill({ response, json: data });
        });
        await p.reload();
        await p.locator('[data-view=settings]').first().click();
        await p.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
        await p.waitForFunction(() => document.querySelector('#orderPageError').textContent.includes('Cần kiểm tra'));
        assert(await p.locator('#configForm [type=submit]').isDisabled());
        assert(!(await p.locator('#configFields').textContent()).includes('undefined'));
        await p.unroute('**/api/config');
      }
      console.log(
        'PASS names + linked unique labels; exact base/variant mapping; reload; save failure/retry; missing name/unknown SKU blocked; responsive',
        width,
      );
      await context.close();
    }
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(folder, 'orders.sqlite'));
    const saved = JSON.parse(db.prepare('SELECT data FROM settings WHERE id=1').get().data);
    const c = await b.newContext(),
      p = await c.newPage();
    await p.goto('http://127.0.0.1:4192/admin.html');
    await p.locator('#adminPassword').fill('fixture-owner');
    await p.locator('#adminLogin button').click();
    await p.waitForSelector('#configFields input', { state: 'attached' });
    const response = await p.evaluate(async () => {
      const session = await (await fetch('/api/session')).json(),
        v = await (await fetch('/api/config')).json();
      v.prices.unknownSKU = 999;
      return (
        await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf },
          body: JSON.stringify(v),
        })
      ).status;
    });
    assert.equal(response, 400);
    assert.deepEqual(JSON.parse(db.prepare('SELECT data FROM settings WHERE id=1').get().data), saved);
    const invalid = structuredClone(saved);
    invalid.products.find((p) => p.id === 'hoodie').name = '';
    db.prepare('UPDATE settings SET data=? WHERE id=1').run(JSON.stringify(invalid));
    const rejected = await p.evaluate(async () => {
      const session = await (await fetch('/api/session')).json(),
        v = await (await fetch('/api/config')).json();
      v.prices.hoodie = 999;
      return (
        await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf },
          body: JSON.stringify(v),
        })
      ).status;
    });
    assert.equal(rejected, 400);
    assert.deepEqual(JSON.parse(db.prepare('SELECT data FROM settings WHERE id=1').get().data), invalid);
    db.close();
    console.log('PASS server rejects unknown code and missing name atomically; only isolated fixture data used', folder);
  } finally {
    await b?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
