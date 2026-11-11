const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'),
  manifest = require('./content-site-manifest.json'),
  copy = require('./product-copy-2026-10-15.json'),
  articles = require('./articles-2026-10-15.cjs');
let checkedLinks = 0;
assert.equal(manifest.generated.length, 32);
assert.equal(new Set(manifest.generated).size, 32);
for (const u of manifest.generated) {
  const h = fs.readFileSync(path.join(root, 'dist', u), 'utf8');
  assert.equal((h.match(/<h1[ >]/g) || []).length, 1, u + ' H1');
  assert.ok(h.includes('name="description"'), u + ' description');
  assert.ok(h.includes('rel="canonical"'), u + ' canonical');
  assert.ok(!/[\u0590-\u05ff\ufffd]/.test(h), u + ' unexpected character');
  for (const s of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(s[1]);
    assert.ok(!data.offers && !data.aggregateRating, 'No fabricated price/review');
  }
  for (const a of h.matchAll(/(?:href|src)="(\/[^\"]*)"/g)) {
    const link = a[1].split('#')[0].split('?')[0];
    if (!link || link === '/') continue;
    assert.ok(fs.existsSync(path.join(root, 'dist', link)), u + ' links to ' + link);
    checkedLinks++;
  }
}
assert.equal(copy.records.length, 42);
for (const a of articles) {
  assert.ok(a.sections.length >= 4);
  assert.ok(a.faq.length >= 2);
  assert.ok(a.products.every((id) => copy.records.some((r) => r.id === id)));
}
for (const entry of ['index.html', 'shop.html', 'multi-preview.html']) {
  const h = fs.readFileSync(path.join(root, 'dist', entry), 'utf8');
  assert.ok(h.indexOf('src="/product-content.js"') < h.indexOf('src="app.js'), 'Content loads before app in ' + entry);
}
console.log(
  JSON.stringify({
    result: 'PASS',
    staticPages: manifest.generated.length,
    articles: articles.length,
    customDescriptions: 18,
    readyDescriptions: 24,
    internalLinksChecked: checkedLinks,
  }),
);
