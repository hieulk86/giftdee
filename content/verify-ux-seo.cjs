'use strict';
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm'),
  rules = require('../dist/contact-rules.js'),
  base = process.env.AUDIT_URL || 'http://127.0.0.1:4198';
(async () => {
  assert.equal(rules.provinces.length, 34);
  assert.equal(new Set(rules.provinces).size, 34);
  for (const phone of ['0901234567', '+84901234567', '0381234567', ' 090 123-4567 ']) assert(rules.phone(phone), phone);
  for (const phone of ['0123456789', '0201234567', '090123456', '09012345678', '+840901234567', 'abc', ''])
    assert(!rules.phone(phone), phone);
  assert.equal(rules.minimumDate(null, new Date('2026-10-16T08:00:00Z')), '2026-10-19');
  assert.equal(rules.minimumDate(5, new Date('2026-12-29T08:00:00Z')), '2027-01-03');
  const scope = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../dist/search-tags.js'), 'utf8'), scope);
  const search = scope.window.GiftSearch;
  for (const q of ['quà sinh nhật', 'qua tang sinh nhat', 'quà kỷ niệm', 'qua tang ban be'])
    assert(search.matches({ id: 'mug', name: 'Ly sứ kể chuyện' }, q), q);
  assert(!search.matches({ id: 'mug', name: 'Ly' }, 'khongtimthayzz'));
  for (const [url, status] of [
    ['/khong-ton-tai-xyz', 404],
    ['/robots.txt', 200],
    ['/sitemap.xml', 200],
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const r = await fetch(base + url, { method });
      assert.equal(r.status, status, url + ' ' + method);
      if (status === 404 && method === 'GET') assert((await r.text()).includes('Về trang chủ'));
    }
  }
  const sitemap = await (await fetch(base + '/sitemap.xml')).text();
  assert(!/\/(orders|member\.html|login\.html|register\.html|admin)/.test(sitemap));
  let links = 0;
  for (const [, url] of sitemap.matchAll(/<loc>https:\/\/giftdee.vn([^<]*)<\/loc>/g)) {
    const r = await fetch(base + url);
    assert.equal(r.status, 200, url);
    const html = await r.text();
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1, url);
    assert(html.includes('og:image:width" content="1200'));
    assert(html.includes('twitter:card'));
    for (const [, href] of html.matchAll(/<a[^>]*href="([^"#?]+)[^\"]*"/g)) {
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      const pathname = href.split(/[?#]/)[0],
        aliases = { '/': '/index.html', '/orders': '/orders.html', '/payment': '/payment.html', '/admin': '/admin.html' };
      assert(fs.existsSync(path.resolve(__dirname, '../dist' + (aliases[pathname] || pathname))), url + ' broken ' + href);
      links++;
    }
  }
  const shop = await (await fetch(base + '/shop.html')).text();
  assert.equal((shop.match(/<h1\b/g) || []).length, 1);
  assert(!shop.includes('<script src="vendor/three.min.js"'));
  const raw = await fetch(base + '/storefront-index.css', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(raw.headers.get('content-encoding'), 'gzip');
  assert((await raw.text()).includes('font-display:swap'));
  let cookie = '';
  const api = async (url, data) => {
    const r = await fetch(base + url, {
      method: data ? 'POST' : 'GET',
      headers: { Cookie: cookie, Origin: base, ...(data ? { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf } : {}) },
      body: data ? JSON.stringify(data) : undefined,
    });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: r.status, value: await r.json() };
  };
  const session = (await api('/api/session')).value,
    c = (await api('/api/config')).value;
  const face = (name) => ({
      name,
      message: '',
      font: 'Be Vietnam Pro',
      color: '#283ed4',
      image: '',
      transform: { scale: 0.7, x: 0.5, y: 0.35, rotation: 0 },
    }),
    item = {
      productId: 'mug',
      size: '325 ml',
      productColor: 'original',
      quantity: 1,
      printMode: 'faces',
      faces: { front: face('QA tiếng Việt 🧡'), back: face('') },
    };
  const quote = (await api('/api/quote', { items: [item] })).value;
  assert.equal(quote.total, c.prices.mug + c.fees.custom + c.fees.shipping);
  item.quantity = 2;
  item.faces.back = face('Mặt sau');
  const two = (await api('/api/quote', { items: [item] })).value;
  assert.equal(two.total, 2 * (c.prices.mug + c.fees.custom + c.fees.twoSides) + c.fees.shipping);
  // Orders must carry consent to the current legal version; otherwise the phone check is never reached.
  const legal = (await api('/api/legal')).value;
  for (const phone of ['0123456789', '0201234567']) {
    const result = await api('/api/orders', {
      idempotencyKey: crypto.randomUUID(),
      configVersion: c.version,
      acknowledged: true,
      legalConsent: { version: legal.version, accepted: true },
      customer: { name: 'Khách QA', phone, address: 'Địa chỉ giả kiểm thử', province: 'Hà Nội', desiredDate: '', note: '' },
      items: [item],
      originals: {},
    });
    assert.equal(result.status, 400);
    assert(result.value.error.includes('di động'), JSON.stringify(result.value));
  }
  console.log(
    JSON.stringify({
      result: 'PASS',
      provinceCount: 34,
      internalLinks: links,
      phoneClientServer: true,
      quoteSingle: quote.total,
      quoteDouble: two.total,
      statuses: '404/200/200 GET and HEAD',
      gzip: true,
      createdOrders: 0,
    }),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
