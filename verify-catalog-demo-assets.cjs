const fs = require('node:fs'),
  path = require('node:path'),
  sharp = require('sharp'),
  assert = require('node:assert/strict');
const manifest = JSON.parse(fs.readFileSync('catalog-demo-generation.json', 'utf8'));
(async () => {
  const tiles = [],
    stats = [];
  assert.equal(manifest.images.length, 18);
  assert.equal(new Set(manifest.images.map((x) => x.id)).size, 18);
  for (let i = 0; i < manifest.images.length; i++) {
    const { id } = manifest.images[i];
    for (const size of [320, 640, 960]) {
      const file = `dist/assets/giftdee/catalog-demo/${id}-${size}-v1.webp`;
      const meta = await sharp(file).metadata();
      assert.equal(meta.width, size);
      assert.equal(meta.height, size);
      assert.equal(meta.format, 'webp');
      if (size === 640) stats.push({ id, kb: Math.round(fs.statSync(file).size / 1024) });
    }
    const cover = await sharp(`dist/assets/giftdee/catalog-demo/${id}-640-v1.webp`).resize(250, 250).png().toBuffer();
    tiles.push({ input: cover, left: (i % 5) * 260, top: Math.floor(i / 5) * 280 });
    tiles.push({
      input: Buffer.from(
        `<svg width="250" height="25"><rect width="250" height="25" fill="#fff8ee"/><text x="125" y="17" text-anchor="middle" font-family="Arial" font-size="13" fill="#005765">${id}</text></svg>`,
      ),
      left: (i % 5) * 260,
      top: Math.floor(i / 5) * 280 + 250,
    });
  }
  await sharp({ create: { width: 1300, height: 1120, channels: 3, background: '#fff8ee' } })
    .composite(tiles)
    .jpeg({ quality: 92 })
    .toFile('qa-catalog-demo-contact-sheet.jpg');
  console.log(
    JSON.stringify({ status: 'PASS', products: 18, assets: 54, total640KB: stats.reduce((n, x) => n + x.kb, 0), stats }, null, 2),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
