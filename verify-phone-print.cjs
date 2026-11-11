const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const context = {
  window: { addEventListener() {}, GiftEditor: { face: 'front' } },
  StockApparel: { products: [], variants: {}, profiles: { 'hk-oversize': {} }, colors: [] },
  GiftPhoneModels: { models: [] },
  GiftText: { draw() {} },
  document: {
    createElement() {
      return {
        getContext() {
          return {
            save() {},
            restore() {},
            translate() {},
            rotate() {},
            drawImage() {},
            getImageData(x, y, w, h) {
              const data = new Uint8ClampedArray(w * h * 4);
              for (let i = 0; i < data.length; i += 4) {
                data[i] = 240;
                data[i + 1] = 40;
                data[i + 2] = 40;
                data[i + 3] = 255;
              }
              return { width: w, height: h, data };
            },
          };
        },
      };
    },
  },
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('dist/new-products.js', 'utf8'), context);
context.GiftNewProducts = context.window.GiftNewProducts;
vm.runInContext(fs.readFileSync('dist/mockup.js', 'utf8'), context);
const shape = context.GiftNewProducts.shapes['phone-case'];
assert(shape.printable(0.65, 0.1), 'Top beside camera must print');
assert(shape.printable(0.5, 0.9), 'Bottom must print');
assert(!shape.printable(0.4, 0.16), 'Camera must stay clear');
assert(!shape.printable(0.282, 0.059), 'Rounded corner must stay clear');
assert(!shape.printable(0.2, 0.5), 'Outside shell must stay clear');
const n = 720,
  data = new Uint8ClampedArray(n * n * 4).fill(255),
  surface = { data: new Uint8ClampedArray(data) };
const ctx = {
  canvas: { width: n },
  getImageData() {
    return { data };
  },
  putImageData(out) {
    this.result = out.data;
  },
};
context.window.GiftMockup.composite(ctx, 'phone-case', { name: '', message: '' }, null, surface);
const pixel = (x, y) => ctx.result[(Math.floor(y * n) * n + Math.floor(x * n)) * 4 + 1];
assert(pixel(0.65, 0.1) < 100);
assert(pixel(0.5, 0.9) < 100);
assert.equal(pixel(0.4, 0.16), 255);
assert.equal(pixel(0.2, 0.5), 255);
assert.equal(pixel(0.282, 0.059), 255);
console.log('PASS: full-face phone print reaches top/bottom, preserves camera/rounded corners/background; compositor clips outside shell.');

require('sharp')({ create: { width: 400, height: 800, channels: 4, background: '#ff6600' } })
  .png()
  .toFile((require('fs').mkdirSync('output/phone-case', { recursive: true }), 'output/phone-case/qa-full-print.png'));
