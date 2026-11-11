'use strict';
// Portable Playwright loader for the verify-*.cjs scripts.
// Resolution order: PLAYWRIGHT_MODULE env path, local node_modules, global npm root.
// Browser: bundled Chromium by default; set GIFTDEE_BROWSER_CHANNEL=msedge (or chrome) to use an installed browser.
const path = require('node:path'),
  { execSync } = require('node:child_process');
function load() {
  const tries = [process.env.PLAYWRIGHT_MODULE, 'playwright'];
  try {
    tries.push(path.join(execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), 'playwright'));
  } catch {}
  for (const t of tries.filter(Boolean)) {
    try {
      return require(t);
    } catch {}
  }
  throw Error('Playwright not found. Install it (npm i -g playwright) or set PLAYWRIGHT_MODULE to its folder.');
}
const pw = load(),
  channel = process.env.GIFTDEE_BROWSER_CHANNEL;
const wrap = (type) => Object.assign(Object.create(type), { launch: (o = {}) => type.launch({ ...o, ...(channel ? { channel } : {}) }) });
module.exports = { ...pw, chromium: wrap(pw.chromium) };
