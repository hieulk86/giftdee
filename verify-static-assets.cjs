'use strict';
// Every local script, stylesheet, image and source referenced by a page in dist/ exists on disk.
// Honours <base href> (the /en/ pages use <base href="/">). Replaces the one-off design comparison
// that needed the owner's mock-up images.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = 'dist';
const pages = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!['assets', 'fonts', 'vendor'].includes(e.name)) walk(p);
    } else if (p.endsWith('.html')) pages.push(p);
  }
};
walk(root);

let refs = 0;
const broken = [];
for (const file of pages) {
  const html = fs.readFileSync(file, 'utf8');
  const base = html.match(/<base href="([^"]+)"/)?.[1];
  for (const m of html.matchAll(/<(?:script|img|link|source)\b[^>]*?\s(?:src|href|srcset)="([^"]+)"/g)) {
    for (const candidate of m[1].split(',').map((x) => x.trim().split(/\s+/)[0])) {
      if (!candidate || /^(https?:|data:|mailto:|tel:|#|\/\/)/.test(candidate)) continue;
      const url = candidate.split(/[?#]/)[0];
      const target = url.startsWith('/') ? path.join(root, url) : base ? path.join(root, base, url) : path.join(path.dirname(file), url);
      refs++;
      if (!fs.existsSync(target)) broken.push(`${file} → ${m[1]}`);
    }
  }
}
assert(pages.length > 100, 'expected the full site, found ' + pages.length + ' pages');
assert.deepEqual(broken, [], 'broken references:\n' + broken.join('\n'));
console.log(`PASS ${pages.length} pages, ${refs} local script/style/image references all resolve.`);
