'use strict';
// Runs the automated verify-*.cjs suite against fresh local servers.
// Usage: npm test            (all suites)
//        npm test -- shirt   (only tests whose path contains "shirt")
const { spawn } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  http = require('node:http');
const root = path.resolve(__dirname, '..');

// Tests that need no shared server, or start their own isolated staging server.
const standalone = [
  'verify-admin-labels.cjs',
  'verify-admin-routing.cjs',
  'verify-client-ip.cjs',
  'verify-figurine-release.cjs',
  'verify-gift-package.cjs',
  'verify-member-rewards.cjs',
  'verify-mug-geometry.cjs',
  'verify-payment.cjs',
  'verify-phone-print.cjs',
  'verify-preview-views.cjs',
  'verify-sample-prices.cjs',
  'verify-wrap-sync.cjs',
  'content/verify-content.cjs',
  'verify-meshy-adapter.cjs',
  'verify-order-ticket.cjs',
  'verify-session-race.cjs',
  'verify-static-assets.cjs',
  'verify-catalog-demo-assets.cjs',
];
// Synthetic fixtures (written to the git-ignored .staging/ folder) that some tests read.
const setup = ['make-figurine-fixtures.cjs'];
// Storefront tests on :4187. The storefront needs the API (/api/config, /api/quote), so :4187 runs
// its own staging backend with separate data.
const onStatic = [
  'verify.cjs',
  'verify-ai.cjs',
  'verify-drafts.cjs',
  'verify-editor.cjs',
  'verify-fonts.cjs',
  'verify-image-tools.cjs',
  'verify-large.cjs',
  'verify-mockup.cjs',
  'verify-reference.cjs',
  'verify-shirt.cjs',
  'verify-size-guide.cjs',
  'verify-studio.cjs',
  'verify-text.cjs',
  'verify-variants.cjs',
  'verify-wrap.cjs',
];
// Tests that use the staging backend on :4190.
const onStaging = [
  'verify-all-overflow.cjs',
  'verify-approval-ui.cjs',
  'verify-catalog-harmony.cjs',
  'verify-catalog.cjs',
  'verify-checkout.cjs',
  'verify-experience.cjs',
  'verify-mockups.cjs',
  'verify-openai-http.cjs',
  'verify-phone.cjs',
  'verify-resilience.cjs',
  'verify-shirt-merge.cjs',
  'verify-shirt-overflow.cjs',
  'verify-stock.cjs',
  'verify-wrap-order.cjs',
  'verify-mobile-preview.cjs',
  'content/verify-five-followups.cjs',
  'content/verify-ux-seo.cjs',
];
// Not part of the automated suite: they call the paid OpenAI API. Run by hand when a key is configured.
const manual = {
  'verify-openai-access.cjs': 'calls the real OpenAI API',
  'verify-openai-live.cjs': 'calls the real OpenAI API through staging',
};

const filter = process.argv[2] || '';
const timeoutMs = Number(process.env.GIFTDEE_TEST_TIMEOUT || 240000);
const waitFor = (url, ms = 20000) =>
  new Promise((ok, fail) => {
    const end = Date.now() + ms;
    const tick = () =>
      http
        .get(url, (r) => {
          r.resume();
          ok();
        })
        .on('error', () => (Date.now() > end ? fail(Error('Server did not start: ' + url)) : setTimeout(tick, 200)));
    tick();
  });
const start = (script, env, url) => {
  const child = spawn(process.execPath, [script], { cwd: root, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (b) => (log += b));
  child.stderr.on('data', (b) => (log += b));
  child.log = () => log;
  return waitFor(url).then(
    () => child,
    (e) => {
      child.kill();
      e.message += '\n' + log;
      throw e;
    },
  );
};
// detached: each test gets its own process group, so servers it spawns die with it on timeout.
const killTree = (child) => {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {}
  }
};
const run = (file, env) =>
  new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [file], {
      cwd: root,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    let out = '';
    child.stdout.on('data', (b) => (out += b));
    child.stderr.on('data', (b) => (out += b));
    const timer = setTimeout(() => {
      out += '\nTIMEOUT after ' + timeoutMs + 'ms';
      killTree(child);
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      killTree(child);
      // Every verify script prints a PASS line; exiting 0 silently means it never reached its assertions.
      if (code === 0 && !/PASS/i.test(out)) {
        code = 1;
        out += '\nExited without printing PASS (did a server fail to start?)';
      }
      resolve({ file, code, out, ms: Date.now() - t0 });
    });
  });

(async () => {
  const pick = (list) => list.filter((f) => f.includes(filter));
  const groups = [
    [pick(standalone), null],
    [pick(onStatic), 'static'],
    [pick(onStaging), 'staging'],
  ];
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'giftdee-test-'));
  const servers = [];
  let failed = 0;
  const results = [];
  try {
    for (const file of setup) {
      const r = await run(file, {});
      if (r.code !== 0 && !/PASS|Created/.test(r.out)) {
        console.log('Setup failed: ' + file + '\n' + r.out);
        process.exitCode = 1;
        return;
      }
    }
    for (const [tests, need] of groups) {
      if (!tests.length) continue;
      if (need === 'static')
        servers.push(
          await start(
            'staging/server.cjs',
            { PORT: '4187', GOIGHEM_TEST_DATA: path.join(data, 'site'), STAGING_ADMIN_PASSWORD: 'fixture-owner' },
            'http://127.0.0.1:4187/',
          ),
        );
      if (need === 'staging') {
        servers.push(
          await start(
            'staging/server.cjs',
            { PORT: '4190', GOIGHEM_TEST_DATA: path.join(data, 'staging'), STAGING_ADMIN_PASSWORD: 'fixture-owner' },
            'http://127.0.0.1:4190/',
          ),
        );
        // Node's fetch() refuses port 4190 (a WHATWG "bad port", ManageSieve), so scripts that use
        // fetch from Node (content/verify-ux-seo.cjs) get a second staging server on 4198.
        servers.push(
          await start(
            'staging/server.cjs',
            { PORT: '4198', GOIGHEM_TEST_DATA: path.join(data, 'audit'), STAGING_ADMIN_PASSWORD: 'fixture-owner' },
            'http://127.0.0.1:4198/',
          ),
        );
      }
      const env = need === 'staging' ? { GIFTDEE_TEST_ORIGIN: 'http://127.0.0.1:4190', AUDIT_URL: 'http://127.0.0.1:4198' } : {};
      for (const file of tests) {
        const r = await run(file, env);
        results.push(r);
        const ok = r.code === 0;
        if (!ok) failed++;
        console.log(`${ok ? 'PASS' : 'FAIL'}  ${file}  (${(r.ms / 1000).toFixed(1)}s)`);
        if (!ok)
          console.log(
            r.out
              .trim()
              .split('\n')
              .slice(0, 25)
              .map((l) => '      ' + l.slice(0, 240))
              .join('\n'),
          );
      }
    }
  } finally {
    for (const s of servers) s.kill();
    fs.rmSync(data, { recursive: true, force: true });
  }
  const skipped = Object.entries(manual).filter(([f]) => f.includes(filter));
  if (skipped.length) {
    console.log('\nManual only (not run):');
    for (const [f, why] of skipped) console.log(`  ${f}: ${why}`);
  }
  console.log(`\n${results.length - failed} passed, ${failed} failed, ${skipped.length} manual`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
