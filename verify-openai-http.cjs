'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fetch = (url, options = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(url, { method: options.method || 'GET', headers: options.headers || {} }, (res) => {
      let chunks = [];
      res.on('data', (b) => chunks.push(b));
      res.on('end', () =>
        resolve({
          status: res.statusCode,
          headers: {
            get: (name) => {
              const value = res.headers[name.toLowerCase()];
              return Array.isArray(value) ? value[0] : value;
            },
          },
          json: async () => JSON.parse(Buffer.concat(chunks)),
        }),
      );
    });
    req.on('error', reject);
    req.end(options.body);
  });
(async () => {
  const root = 'http://127.0.0.1:4190',
    session = await fetch(root + '/api/session'),
    cookie = session.headers.get('set-cookie')?.split(';')[0],
    s = await session.json();
  const config = await (await fetch(root + '/api/ai/config', { headers: { Cookie: cookie } })).json();
  assert.equal(config.enabled, false, 'Guard test only runs with real AI disabled; no provider call allowed');
  assert.equal(config.customerLimit, 3);
  assert.equal(config.dailyBudgetVnd, 50000);
  const headers = { Cookie: cookie, Origin: root, 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf };
  let r = await fetch(root + '/api/ai/jobs', { method: 'POST', headers: { ...headers, 'X-CSRF-Token': 'invalid' }, body: '{}' });
  assert.equal(r.status, 403);
  r = await fetch(root + '/api/ai/jobs', { method: 'POST', headers, body: JSON.stringify({ large: 'x'.repeat(9000) }) });
  assert.equal(r.status, 413);
  r = await fetch(root + '/api/ai/jobs', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      idempotencyKey: crypto.randomUUID(),
      prompt: 'Test guard only',
      style: 'Retro',
      palette: 'Xanh và kem',
      background: 'transparent',
    }),
  });
  assert.equal(r.status, 503);
  r = await fetch(root + '/api/ai/usage', { headers: { Cookie: cookie } });
  assert.equal(r.status, 403);
  console.log(
    'PASS live local HTTP guards: key missing, disabled, 50k/3 configured, CSRF, body limit, owner-only usage. No real API called.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
