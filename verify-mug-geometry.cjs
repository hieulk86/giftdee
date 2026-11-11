const fs = require('fs'),
  vm = require('vm'),
  assert = require('node:assert/strict'),
  T = require('./dist/vendor/three.min.js');
const env = { window: {}, THREE: T, GiftFonts: { ready: true }, GiftMockup: { texture: () => ({ width: 1, height: 1 }) } };
vm.runInNewContext(fs.readFileSync('dist/product3d.js', 'utf8'), env);
env.ProductViewer = env.window.ProductViewer;
const v = Object.create(env.ProductViewer.prototype);
v.group = new T.Group();
v.textures = [];
v.materials = [];
v.render = () => {};
v.update('mug', { front: {}, back: {} }, 'original');
v.group.updateMatrixWorld(true);
const get = (n) => v.group.getObjectByName(n),
  bounds = (m) => new T.Box3().setFromObject(m);
const handle = get('mug-handle'),
  base = get('mug-base'),
  inner = get('mug-inner-wall');
// Reproduce the previous disconnect: rotation maps local X into world Y;
// scaleX=.9 places arc ends at .549, while the joints were at .7015.
assert(0.61 * 1.15 - 0.61 * 0.9 > 0.15);
assert.equal(handle.geometry.type, 'TubeGeometry');
assert.equal(v.group.children.filter((m) => m.name === 'mug-handle-join').length, 0);
const pos = handle.geometry.attributes.position,
  radial = (p) => Math.hypot(p.x, p.z),
  point = new T.Vector3();
for (let i = 0; i < pos.count; i++) {
  point.fromBufferAttribute(pos, i).applyMatrix4(handle.matrixWorld);
  assert(radial(point) > 0.86, 'No handle vertex may enter the cavity');
}
// Every vertex of both tube openings is inside the ceramic wall (.86..94).
const ring = handle.geometry.parameters.radialSegments + 1;
for (const start of [0, pos.count - ring])
  for (let i = start; i < start + ring; i++) {
    point.fromBufferAttribute(pos, i).applyMatrix4(handle.matrixWorld);
    assert(radial(point) > 0.86 && radial(point) < 0.94, 'Both ends must be buried in the wall');
  }
assert(bounds(handle).max.x > 1.6);
assert.equal(v.textures.length, 2);
assert.equal(base.geometry.parameters.openEnded, false);
assert(base.geometry.groups.length === 3);
assert(Math.abs(bounds(base).min.y + 1.1) < 1e-5);
assert(Math.abs(bounds(base).max.y - bounds(inner).min.y) < 1e-5);
const old = new T.Mesh(new T.TorusGeometry(0.61, 0.12, 16, 64));
old.position.x = 1.05;
old.scale.set(0.8, 1.15, 1);
assert(bounds(old).min.x < 0.86);
console.log(
  'PASS: previous .1525 endpoint mismatch reproduced; continuous handle ends embedded in wall; every vertex outside cavity; closed base and both design textures retained.',
);
v.clear();
