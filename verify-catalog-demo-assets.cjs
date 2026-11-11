'use strict';
// Every live catalogue product has its square catalog photo at 320/640/960 px (WebP), and no photo is orphaned.
// Product list: staging/catalog.json minus products marked retired in dist/app.js (e.g. shirt → hk-oversize).
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const assert = require('node:assert/strict');

const dir = 'dist/assets/giftdee/catalog-demo';
const catalog = require('./staging/catalog.json').products.map((p) => p.id);
const retired = [...fs.readFileSync('dist/app.js', 'utf8').matchAll(/\{id:'([\w-]+)',retired:true/g)].map((m) => m[1]);
const live = catalog.filter((id) => !retired.includes(id));

(async () => {
  assert(live.length >= 18, 'catalogue unexpectedly small: ' + live.length);
  const tiles = [],
    stats = [];
  for (const [i, id] of live.entries()) {
    for (const size of [320, 640, 960]) {
      const file = `${dir}/${id}-${size}-v1.webp`;
      assert(fs.existsSync(file), 'missing ' + file);
      const meta = await sharp(file).metadata();
      assert.deepEqual([meta.width, meta.height, meta.format], [size, size, 'webp'], file);
      if (size === 640) stats.push({ id, kb: Math.round(fs.statSync(file).size / 1024) });
    }
    const cover = await sharp(`${dir}/${id}-640-v1.webp`).resize(250, 250).png().toBuffer();
    tiles.push({ input: cover, left: (i % 5) * 260, top: Math.floor(i / 5) * 280 });
    tiles.push({
      input: Buffer.from(
        `<svg width="250" height="25"><rect width="250" height="25" fill="#fff8ee"/><text x="125" y="17" text-anchor="middle" font-family="Arial" font-size="13" fill="#005765">${id}</text></svg>`,
      ),
      left: (i % 5) * 260,
      top: Math.floor(i / 5) * 280 + 250,
    });
  }
  // No photo without a live product (retired products' photos must be removed too).
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.webp'));
  const owners = new Set(files.map((f) => f.replace(/-(320|640|960)-v1\.webp$/, '')));
  assert.deepEqual([...owners].sort(), [...live].sort());
  assert.equal(files.length, live.length * 3);
  fs.mkdirSync('output', { recursive: true });
  await sharp({ create: { width: 1300, height: Math.ceil(live.length / 5) * 280, channels: 3, background: '#fff8ee' } })
    .composite(tiles)
    .jpeg({ quality: 92 })
    .toFile(path.join('output', 'qa-catalog-demo-contact-sheet.jpg'));
  console.log(
    JSON.stringify({
      status: 'PASS',
      products: live.length,
      retired,
      assets: files.length,
      total640KB: stats.reduce((n, x) => n + x.kb, 0),
    }),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
