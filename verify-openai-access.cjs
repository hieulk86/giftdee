'use strict';
// Read-only authentication check; no image generation, no key or model-list output.
const fs = require('node:fs');
(async () => {
  const key = process.env.OPENAI_API_KEY || fs.readFileSync('.staging/openai-api-key.txt', 'utf8').trim();
  const r = await fetch('https://api.openai.com/v1/models', {
    headers: { Authorization: 'Bearer ' + key },
    signal: AbortSignal.timeout(20000),
  });
  const b = await r.json();
  console.log(
    JSON.stringify({
      status: r.status,
      authenticated: r.ok,
      configuredImageModelListed: Array.isArray(b.data) && b.data.some((m) => m.id === 'gpt-image-2.5-sunburst'),
    }),
  );
})().catch(() => {
  console.log('Read-only access check failed; no image call retried.');
  process.exitCode = 1;
});
