'use strict';
// Regression: a first visit fires several API requests in parallel. Each cookieless request used to
// create its own session, so the browser kept one session cookie while the page held another
// session's CSRF token, and the first POST failed with 403 "Phiên hoặc nguồn yêu cầu không hợp lệ".
const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict'),
  { spawn } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const port = 4195,
  base = 'http://127.0.0.1:' + port;
(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'giftdee-session-'));
  const server = spawn(process.execPath, ['staging/server.cjs'], {
    env: { ...process.env, PORT: String(port), GOIGHEM_TEST_DATA: folder, STAGING_ADMIN_PASSWORD: 'fixture-owner' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser;
  try {
    await new Promise((ok, fail) => {
      let log = '';
      server.stdout.on('data', (d) => {
        if (String(d).includes('STAGING ONLY')) ok();
      });
      server.stderr.on('data', (d) => (log += d));
      server.on('exit', (c) => fail(Error('staging exited ' + c + '\n' + log)));
    });
    // Server: cookieless reads other than /api/session must not start a session.
    for (const route of ['/api/config', '/api/legal']) {
      const r = await fetch(base + route);
      assert.equal(r.status, 200, route);
      assert.equal(r.headers.get('set-cookie'), null, route + ' must not set a session cookie');
    }
    const created = await fetch(base + '/api/session');
    assert.match(created.headers.get('set-cookie') || '', /gg_test=/);
    browser = await chromium.launch();
    // Every page a first-time visitor can open ends up with at most one session cookie.
    for (const page of fs.readdirSync('dist').filter((f) => f.endsWith('.html'))) {
      const context = await browser.newContext(),
        p = await context.newPage();
      const cookies = [];
      p.on('response', async (r) => {
        const v = (await r.allHeaders())['set-cookie'];
        if (v && v.includes('gg_test=')) cookies.push(new URL(r.url()).pathname);
      });
      await p.goto(base + '/' + page, { waitUntil: 'networkidle' }).catch(() => {});
      assert(cookies.length <= 1, `${page}: ${cookies.length} session cookies on first load (${cookies.join(', ')})`);
      await context.close();
    }
    // The admin page loads several scripts that all ask for the session; logging in must work first time.
    const context = await browser.newContext(),
      p = await context.newPage();
    await p.goto(base + '/admin.html');
    await p.locator('#adminPassword').fill('fixture-owner');
    await p.locator('#adminLogin button').click();
    await p.waitForFunction(async () => (await (await fetch('/api/session')).json()).role === 'admin');
    await context.close();
    // First-visit checkout: quote POST right after the parallel first load must be accepted.
    const shopper = await browser.newContext({ viewport: { width: 390, height: 900 } }),
      s = await shopper.newPage();
    const quotes = [];
    s.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/quote') r.response().then((x) => quotes.push(x?.status()));
    });
    await s.goto(base + '/');
    await s.waitForSelector('#reviewRequest', { state: 'attached' });
    await (await require('./test/ui.cjs').showProduct(s, 'hoodie')).click();
    await s.waitForFunction(() => !document.querySelector('#customForm').inert && GiftNewProducts.ready('hoodie'));
    await s.locator('#customName').fill('Khách lần đầu');
    await s.locator('#customForm [type=submit]').click();
    await s.locator('#cartOpen').click();
    await s.waitForFunction(() => !document.querySelector('#reviewRequest').disabled);
    await s.waitForTimeout(300);
    assert(quotes.length && quotes.every((c) => c === 200), 'quote statuses ' + quotes);
    console.log(
      'PASS first visit: cookieless reads start no session, every page gets at most one session cookie, admin login and first quote succeed.',
    );
  } finally {
    await browser?.close();
    server.kill();
    fs.rmSync(folder, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
