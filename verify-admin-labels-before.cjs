const fs = require('fs'),
  path = require('path'),
  { spawn } = require('child_process'),
  assert = require('assert/strict');
const { chromium } = require('./test/playwright.cjs');
(async () => {
  const folder = path.resolve('.staging', 'qa-admin-labels-' + Date.now()),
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
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await p.goto('http://127.0.0.1:4192/admin.html');
    await p.locator('#adminPassword').fill('fixture-owner');
    await p.locator('#adminLogin button').click();
    await p.locator('#adminTools details summary').click();
    await p.waitForSelector('#configFields input');
    const count = await p.locator('#configFields label').filter({ hasText: 'Giá sản phẩm undefined' }).count();
    await p.locator('#configFields label').filter({ hasText: 'Giá sản phẩm undefined' }).first().scrollIntoViewIfNeeded();
    await p.screenshot({ path: 'qa-admin-labels-before.png' });
    assert.equal(count, 12);
    console.log('REPRODUCED', count, 'undefined labels; fixture', folder);
  } finally {
    await b?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
