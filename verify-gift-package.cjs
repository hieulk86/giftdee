const fs = require('fs'),
  vm = require('vm'),
  assert = require('node:assert/strict'),
  env = { window: {} };
vm.runInNewContext(fs.readFileSync('dist/gift-package.js', 'utf8'), env);
const card = { textContent: '' },
  caption = { textContent: '' },
  host = { querySelector: (s) => (s === '.gift-card-message' ? card : caption) };
env.window.GiftPackage.message(host, '<b>Chúc vui</b>\nYêu thương');
assert.equal(card.textContent, '<b>Chúc vui</b>\nYêu thương');
assert.equal(caption.textContent, 'Lời nhắn của bạn trên thiệp');
env.window.GiftPackage.message(host, '');
assert(card.textContent.includes('thật nhiều yêu thương'));
assert(caption.textContent.includes('minh họa'));
env.window.GiftPackage.message(host, 'x'.repeat(500));
assert.equal(card.textContent.length, 500);
const html = fs.readFileSync('dist/shop.html', 'utf8');
assert(html.indexOf('gift-package.js') < html.indexOf('ready-purchase.js'));
assert(!fs.readFileSync('dist/ready-purchase.js', 'utf8').includes('gift-box-demo-v1.png'));
console.log('PASS: live card text, multiline/literal markup, blank demo label, 500 characters, script order, no shared mug pack image.');
