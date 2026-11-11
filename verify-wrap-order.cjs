'use strict';
// 360° tumbler wrap end to end through the UI: zoom 300 % / offset 0 survive checkout, the server keeps the
// original upload byte-for-byte, and both rendered previews are downloadable from the saved order.
const { chromium } = require('./test/playwright.cjs');
const ui = require('./test/ui.cjs');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const sharp = require('sharp');
const base = process.env.GIFTDEE_TEST_ORIGIN || 'http://127.0.0.1:4190';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

(async () => {
  // Three vertical colour bands make a wrap offset or crop visible in the previews.
  const fixture = await sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="400" height="800" fill="#ff6500"/><rect x="400" width="400" height="800" fill="#00a496"/><rect x="800" width="400" height="800" fill="#005a61"/><circle cx="600" cy="400" r="150" fill="#ffd75b"/></svg>',
    ),
  )
    .png()
    .toBuffer();
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base + '/');
    await p.waitForSelector('#reviewRequest', { state: 'attached' });
    await ui.openCustomiser(p, 'tumbler');
    assert.equal(await p.locator('#printMode').inputValue(), 'wrap');
    await (await ui.reveal(p, '#customImage')).setInputFiles({ name: 'wrap.png', mimeType: 'image/png', buffer: fixture });
    await p.waitForFunction(() => GiftEditor.wrap.photo && !filePending);
    await (await ui.reveal(p, '#imageScale')).fill('300');
    await p.locator('#imageScale').dispatchEvent('input');
    assert.equal(await p.locator('#wrapOffset').inputValue(), '0');
    await (await ui.reveal(p, '#customName')).fill('Bình in tràn');
    await p.locator('#customForm [type=submit]').click();
    await p.waitForFunction(() => !document.querySelector('#customDialog').open);
    const [item] = await ui.savedCart(p);
    assert.equal(item.printMode, 'wrap');
    assert.equal(item.wrapDesign.transform.scale, 3);
    assert.equal(item.wrapDesign.wrap.offset, 0);

    // Checkout through the UI (sample shop: no real payment).
    await p.locator('#cartOpen').click();
    await p.locator('#reviewRequest').click();
    await p.waitForSelector('#checkoutForm:not([hidden])');
    await p.locator('#shipName').fill('Khách kiểm thử bình');
    await p.locator('#shipPhone').fill('0901234567');
    await p.locator('#shipAddress').fill('Địa chỉ giả');
    await p.locator('#shipProvince').selectOption('Hà Nội');
    await p.locator('#ackRequest').check();
    await p.locator('#legalOrderAccepted').check();
    await p.locator('#sendRequest').click();
    await p.waitForURL('**/payment?id=*');
    const id = new URL(p.url()).searchParams.get('id');

    // The stored order keeps the wrap settings, the exact original and both previews.
    const order = await p.evaluate(async (id) => (await fetch('/api/orders/' + id)).json(), id);
    const wrap = order.items[0].sides.wrap;
    assert.equal(wrap.transform.scale, 3);
    assert.equal(wrap.wrap.offset, 0);
    const original = Buffer.from(
      await p.evaluate(async (url) => [...new Uint8Array(await (await fetch(url)).arrayBuffer())], wrap.original),
    );
    assert.equal(sha(original), sha(fixture), 'original upload must be stored unchanged');
    for (const side of ['front', 'back']) {
      const size = await p.evaluate(async (url) => {
        const r = await fetch(url);
        return r.ok ? (await r.arrayBuffer()).byteLength : -r.status;
      }, order.items[0].previews[side]);
      assert(size > 1000, side + ' preview ' + size);
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS 360° wrap through UI checkout: zoom 300 %, offset 0, original SHA-256 ' +
        sha(fixture).slice(0, 16) +
        '…, both previews stored.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
