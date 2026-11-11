const fs = require('fs'),
  vm = require('vm'),
  assert = require('node:assert/strict');
const env = { window: {} };
vm.runInNewContext(fs.readFileSync('dist/preview-views.js', 'utf8'), env);
for (const id of ['mug', 'tote', 'keychain', 'tumbler', 'frame', 'hoodie']) {
  const width = 48,
    height = 48,
    src = Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) => i % 251),
    before = src.slice();
  let out;
  const ctx = { canvas: { width, height }, getImageData: () => ({ data: src }), putImageData: (p) => (out = p.data) };
  env.window.GiftPreviewViews.finish(ctx, id);
  if (id === 'hoodie') {
    assert.deepEqual(src, before);
    continue;
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let k = 0; k < 4; k++) {
        const sourceX = x < 8 ? 10 : x >= 40 ? 37 : x;
        assert.equal(out[(y * width + x) * 4 + k], before[(y * width + sourceX) * 4 + k]);
      }
}
console.log(
  'PASS: portrait backgrounds extend to both edges; all center pixels/design remain unchanged; square product surfaces untouched.',
);
