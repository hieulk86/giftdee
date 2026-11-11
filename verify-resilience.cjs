const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }),
      p = await c.newPage();
    p.setDefaultTimeout(20000);
    await p.goto('http://127.0.0.1:4190');
    await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
    await p.locator('#customName').fill('Bản nháp mạng');
    await p.locator('#customFont').selectOption('Lora');
    await p.locator('[name=color][value="#c04362"]').check();
    await p.evaluate(() => DraftManager.save());
    await c.setOffline(true);
    await p.locator('#customName').fill('Giữ khi mất mạng');
    await p.evaluate(() => DraftManager.save());
    await c.setOffline(false);
    await p.reload();
    await (await require('./test/ui.cjs').showProduct(p, 'shirt')).click();
    await p.waitForFunction(() => document.querySelector('#customName').value === 'Giữ khi mất mạng');
    assert.equal(await p.locator('#customFont').inputValue(), 'Lora');
    assert(await p.locator('[name=color][value="#c04362"]').isChecked());
    await p.evaluate(() => {
      window.realDevicePut = DeviceStore.put;
      DeviceStore.put = () => Promise.reject(Error('Quota test'));
    });
    await p.locator('#customName').fill('Chưa lưu vì đầy bộ nhớ');
    await p.waitForFunction(() => document.querySelector('#draftStatus').textContent.includes('Chưa lưu được'));
    assert(
      await p.evaluate(() => {
        const e = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(e);
        return e.defaultPrevented;
      }),
    );
    await p.locator('[data-close=customDialog]').click();
    await (await require('./test/ui.cjs').showProduct(p, 'tote')).click();
    await p.waitForFunction(() => document.querySelector('#customDialog').open);
    assert.equal(await p.evaluate(() => selected.id), 'shirt');
    assert.equal(await p.locator('#customName').inputValue(), 'Chưa lưu vì đầy bộ nhớ');
    await p.evaluate(async () => {
      DeviceStore.put = realDevicePut;
      await DraftManager.save();
    });
    await p.locator('#customForm [type=submit]').click();
    await p.locator('#cartOpen').click();
    await p.locator('.cart-edit').click();
    await p.locator('#customName').fill('Không được ghi đè tab khác');
    await p.evaluate(() => {
      const next = cart.map((i) => ({ ...i, quantity: 2 }));
      localStorage.setItem(STORAGE, JSON.stringify(next));
      dispatchEvent(new StorageEvent('storage', { key: STORAGE, newValue: JSON.stringify(next) }));
    });
    await p.locator('#customForm [type=submit]').click();
    assert((await p.locator('#customError').textContent()).includes('tab khác'));
    assert.equal(await p.evaluate(() => cart[0].quantity), 2);
    console.log(
      'PASS: offline draft, font/color reload, IndexedDB quota failure warning + beforeunload, no discard on product switch after failed save, stale cart edit blocked.',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
