const fs = require('fs'),
  vm = require('vm'),
  assert = require('node:assert/strict');
const code = fs.readFileSync('dist/product3d.js', 'utf8');
function run(source) {
  let builds = [];
  const env = {
    window: {},
    THREE: {},
    GiftFonts: { ready: true },
    buildReferenceTumbler(v, f, c, w) {
      builds.push(w.transform.scale);
    },
  };
  vm.runInNewContext(source, env);
  env.ProductViewer = env.window.ProductViewer;
  const v = Object.create(env.ProductViewer.prototype);
  v.clear = () => {};
  v.material = () => ({});
  v.render = () => {};
  const faces = { front: { transform: { scale: 0.7 } }, back: { transform: { scale: 0.7 } } },
    photo = {},
    wrap = { image: 'fixture', photo, transform: { scale: 1 }, wrap: { focusX: 0.5, focusY: 0.5, offset: 0 } };
  for (const scale of [1, 3, 1]) {
    wrap.transform.scale = scale;
    v.update('tumbler', faces, 'original', wrap);
  }
  v.update('tumbler', faces, 'original', wrap);
  return { builds, v, wrap, faces };
}
const legacy = run(code.replace('transform:wrap.transform', 'transform:undefined'));
assert.deepEqual(legacy.builds, [1]);
const fixed = run(code);
assert.deepEqual(fixed.builds, [1, 3, 1]);
const signature = fixed.v.signature;
fixed.wrap.photo = {};
fixed.v.update('tumbler', fixed.faces, 'original', fixed.wrap);
assert.equal(fixed.builds.length, 4);
assert.equal(fixed.v.signature, signature);
assert(code.includes('transform:wrap.transform'));
const app = fs.readFileSync('dist/app.js', 'utf8');
assert(app.includes('const captured=GiftEditor.captureCart()'));
assert(!app.includes('mockup:mockupThumbnail(),faces:'));
console.log(
  'PASS: controlled missing-transform regression reproduces stale texture; current cache rebuilds 100→300→100 at unchanged offset, skips unchanged update, refreshes replaced photo; cart submission uses atomic capture.',
);
