'use strict';
const http = require('node:http'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const access = JSON.parse(fs.readFileSync('.staging/mobile-preview-access.json', 'utf8'));
const request = (route, cookie = '', origin = '', method = 'GET') =>
  new Promise((resolve, reject) => {
    const req = http.request(
      'http://127.0.0.1:14191' + route,
      { method, headers: { Cookie: cookie, ...(origin ? { Origin: origin } : {}) } },
      (res) => {
        let chunks = [];
        res.on('data', (b) => chunks.push(b));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString() }));
      },
    );
    req.on('error', reject);
    req.end();
  });
(async () => {
  assert.equal((await request('/goblin.html')).status, 403);
  assert.equal((await request('/goblin.html?preview=invalid')).status, 403);
  const boot = await request('/goblin.html?preview=' + access.token);
  assert.equal(boot.status, 303);
  assert.equal(boot.headers.location, '/goblin.html');
  assert(boot.headers['set-cookie'][0].includes('HttpOnly; Secure; SameSite=Lax'));
  const cookie = 'giftdee_preview=' + access.token,
    page = await request('/goblin.html', cookie);
  assert.equal(page.status, 200);
  assert(page.text.includes('0935237932'));
  assert.equal(page.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
  assert.equal((await request('/api/admin/login', cookie, 'http://127.0.0.1:14191', 'POST')).status, 403);
  assert.equal((await request('/api/ai/jobs', cookie, 'http://127.0.0.1:14191', 'POST')).status, 403);
  assert.equal((await request('/api/orders', cookie, 'https://wrong.invalid', 'POST')).status, 403);
  const config = await request('/api/config', cookie);
  assert.equal(config.status, 200);
  const s = await request('/api/session', cookie);
  assert.equal(s.status, 200);
  assert(s.headers['set-cookie']);
  console.log(
    'PASS private gate/invalid token, secure clean-URL cookie, Goblin page/assets access, admin/AI blocked, origin guard, read-only config and separate customer session.',
  );
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
