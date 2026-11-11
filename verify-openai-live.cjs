'use strict';
// One explicitly authorized real image, separate session/draft. Re-running checks the same job.
const http = require('node:http'),
  fs = require('node:fs'),
  crypto = require('node:crypto'),
  sharp = require('sharp');
const record = process.argv.includes('--recheck') ? '.staging/openai-live-recheck.json' : '.staging/openai-live-check.json';
function request(route, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      'http://127.0.0.1:4190' + route,
      { method: options.method || 'GET', headers: options.headers || {} },
      (res) => {
        const chunks = [];
        res.on('data', (b) => chunks.push(b));
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            cookie: res.headers['set-cookie']?.[0]?.split(';')[0],
            bytes: Buffer.concat(chunks),
            json: () => JSON.parse(Buffer.concat(chunks)),
          }),
        );
      },
    );
    req.on('error', reject);
    req.end(options.body);
  });
}
(async () => {
  let saved = fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, 'utf8')) : null;
  if (!saved) {
    if (process.argv.includes('--recheck') && fs.existsSync('.staging/openai-live-check.json')) {
      const old = JSON.parse(fs.readFileSync('.staging/openai-live-check.json', 'utf8'));
      saved = { ...old, idempotencyKey: crypto.randomUUID(), jobId: null };
    } else {
      const session = await request('/api/session'),
        s = session.json();
      saved = { cookie: session.cookie, csrf: s.csrf, idempotencyKey: crypto.randomUUID(), jobId: null };
    }
    fs.writeFileSync(record, JSON.stringify(saved));
  }
  const headers = { Cookie: saved.cookie },
    config = (await request('/api/ai/config', { headers })).json();
  if (!config.enabled) throw Error('AI chưa bật. Chưa gửi yêu cầu tạo ảnh.');
  if (!saved.jobId) {
    const result = await request('/api/ai/jobs', {
      method: 'POST',
      headers: { ...headers, Origin: 'http://127.0.0.1:4190', 'Content-Type': 'application/json', 'X-CSRF-Token': saved.csrf },
      body: JSON.stringify({
        idempotencyKey: saved.idempotencyKey,
        prompt: 'Một chú mèo màu cam ôm bó hoa cúc, nét minh họa đơn giản, bố cục giữa, không có chữ.',
        style: 'Minh họa dễ thương',
        palette: 'Xanh và kem',
        background: 'transparent',
      }),
    });
    if (result.status >= 400) throw Error(result.json().error);
    saved.jobId = result.json().id;
    fs.writeFileSync(record, JSON.stringify(saved));
    console.log('Real test submitted once; subsequent runs reuse its job.');
  }
  for (let i = 0; i < 125; i++) {
    const job = (await request('/api/ai/jobs/' + saved.jobId, { headers })).json();
    if (job.state === 'succeeded') {
      const file = await request(job.imageUrl, { headers });
      if (file.status !== 200) throw Error('Tạo thành công nhưng chưa tải được ảnh.');
      const meta = await sharp(file.bytes).metadata();
      await sharp(file.bytes).stats();
      fs.writeFileSync('.staging/openai-live-test.png', file.bytes);
      console.log(
        JSON.stringify({
          state: job.state,
          width: meta.width,
          height: meta.height,
          format: meta.format,
          bytes: file.bytes.length,
          imagePath: '.staging/openai-live-test.png',
          globalRemaining: (await request('/api/ai/config', { headers })).json().globalRemaining,
        }),
      );
      return;
    }
    if (job.state !== 'running') {
      console.log(JSON.stringify({ state: job.state, error: job.error, providerError: job.providerError || null }));
      process.exitCode = 1;
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  console.log('Still running; re-run checks the same request without another image call.');
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
