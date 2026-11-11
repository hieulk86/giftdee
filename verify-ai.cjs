const { chromium } = require('./test/playwright.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    let errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://127.0.0.1:4187/ai.html');
    assert(await p.locator('button:has-text("Tạo ảnh với AI")').isDisabled());
    await p.locator('[data-idea]').first().click();
    await p.locator('#aiProduct').selectOption('tumbler');
    await p.reload();
    assert.equal(await p.locator('#aiProduct').inputValue(), 'tumbler');
    assert((await p.locator('#aiPrompt').inputValue()).includes('chú mèo'));
    assert((await p.locator('#aiBrief').inputValue()).includes('264'));
    await p.locator('#aiProduct').selectOption('shirt');
    await p.locator('[data-sample=flower]').click();
    assert(await p.locator('#useArt').isEnabled());
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: 'output/ai-mobile.png', fullPage: true });
    await p.locator('#useArt').click();
    await p.waitForFunction(() => window.GiftImageAPI?.capture().photo);
    assert.equal(await p.locator('#customTitle').textContent(), 'Áo thun dấu ấn');
    assert.equal(await p.locator('#studio-tab-image').getAttribute('aria-selected'), 'true');
    assert.equal(await p.evaluate(() => sessionStorage.getItem('goighem-ai-transfer-v1')), null);
    await p.locator('#customForm [type=submit]').click();
    await p.reload();
    assert.equal(await p.locator('#cartCount').textContent(), '1');
    await p.goto('http://127.0.0.1:4187/ai.html');
    await p.locator('#aiUpload').setInputFiles('dist/assets/shirt-supplier-front-back.jpg');
    await p.waitForFunction(() => !document.querySelector('#useArt').disabled);
    await p.locator('#clearArt').click();
    assert(await p.locator('#useArt').isDisabled());
    await p.setViewportSize({ width: 1440, height: 1000 });
    await p.locator('[data-sample=stars]').click();
    await p.screenshot({ path: 'output/ai-desktop.png', fullPage: true });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log(
      'PASS: mobile/desktop layout, draft persistence, honest disabled AI, samples, upload, clear, image handoff to correct mockup, cart persistence; no JS errors.',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
