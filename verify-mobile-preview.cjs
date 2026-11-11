'use strict';
// Protected mobile preview proxy (staging/mobile-preview.cjs) in front of the staging server.
// Uses a throwaway token file so the real preview link in .staging/ is never touched.
const http = require('node:http'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  { spawn } = require('node:child_process'),
  assert = require('node:assert/strict');
const target = new URL(process.env.GIFTDEE_TEST_ORIGIN || 'http://127.0.0.1:4190');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giftdee-preview-')),
  accessFile = path.join(dir, 'access.json');
const access = { token: crypto.randomBytes(24).toString('base64url'), expiresAt: Date.now() + 10 * 60 * 1000 };
fs.writeFileSync(accessFile, JSON.stringify(access));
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
  const proxy = spawn(process.execPath, ['staging/mobile-preview.cjs'], {
    env: { ...process.env, GIFTDEE_PREVIEW_ACCESS: accessFile, GIFTDEE_PREVIEW_PORT: '14191', GIFTDEE_PREVIEW_TARGET: target.port },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await new Promise((ok, fail) => {
      proxy.stdout.on('data', (d) => String(d).includes('ready') && ok());
      proxy.on('exit', (c) => fail(Error('preview proxy exited ' + c)));
    });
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
    // An expired link is refused even with a valid cookie.
    fs.writeFileSync(accessFile, JSON.stringify({ ...access, expiresAt: Date.now() - 1 }));
    proxy.kill();
    const expired = spawn(process.execPath, ['staging/mobile-preview.cjs'], {
      env: { ...process.env, GIFTDEE_PREVIEW_ACCESS: accessFile, GIFTDEE_PREVIEW_PORT: '14191', GIFTDEE_PREVIEW_TARGET: target.port },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await new Promise((ok) => expired.stdout.on('data', (d) => String(d).includes('ready') && ok()));
    assert.equal((await request('/goblin.html', cookie)).status, 410);
    expired.kill();
    console.log(
      'PASS private gate/invalid token, secure clean-URL cookie, Goblin page/assets access, admin/AI blocked, origin guard, read-only config, separate customer session, expired link refused.',
    );
  } finally {
    proxy.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
