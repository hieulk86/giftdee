const ui = require('./test/ui.cjs');
const { chromium } = require('./test/playwright.cjs'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }),
      p = await c.newPage();
    p.setDefaultTimeout(20000);
    await p.goto('http://127.0.0.1:4190');
    await ui.openCustomiser(p, 'hk-oversize');
    await (await ui.reveal(p, '#customName')).fill('Bản nháp mạng');
    await (await ui.reveal(p, '#customFont')).selectOption('Lora');
    await p.locator('[name=color][value="#c04362"]').check();
    await p.evaluate(() => DraftManager.save());
    await c.setOffline(true);
    await (await ui.reveal(p, '#customName')).fill('Giữ khi mất mạng');
    await p.evaluate(() => DraftManager.save());
    await c.setOffline(false);
    await p.reload();
    await ui.openCustomiser(p, 'hk-oversize');
    await p.waitForFunction(() => document.querySelector('#customName').value === 'Giữ khi mất mạng');
    assert.equal(await p.locator('#customFont').inputValue(), 'Lora');
    assert(await p.locator('[name=color][value="#c04362"]').isChecked());
    await p.evaluate(() => {
      window.realDevicePut = DeviceStore.put;
      DeviceStore.put = () => Promise.reject(Error('Quota test'));
    });
    await (await ui.reveal(p, '#customName')).fill('Chưa lưu vì đầy bộ nhớ');
    await p.waitForFunction(() => document.querySelector('#draftStatus').textContent.includes('Chưa lưu được'));
    assert(
      await p.evaluate(() => {
        const e = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(e);
        return e.defaultPrevented;
      }),
    );
    await p.locator('[data-close=customDialog]').click();
    await ui.openCustomiser(p, 'tote');
    await p.waitForFunction(() => document.querySelector('#customDialog').open);
    assert.equal(await p.evaluate(() => selected.id), 'hk-oversize');
    assert.equal(await p.locator('#customName').inputValue(), 'Chưa lưu vì đầy bộ nhớ');
    await p.evaluate(async () => {
      DeviceStore.put = realDevicePut;
      await DraftManager.save();
    });
    await p.locator('#customForm [type=submit]').click();
    await p.locator('#cartOpen').click();
    await p.locator('.cart-edit').click();
    await (await ui.reveal(p, '#customName')).fill('Không được ghi đè tab khác');
    // Another tab saves the cart: new revision in IndexedDB, then the storage ping other tabs receive.
    await p.evaluate(async () => {
      const revision = crypto.randomUUID(),
        next = cart.map((i) => ({ ...i, quantity: 2 }));
      await DeviceStore.put('studio', 'cart-v2', { revision, items: next });
      const value = JSON.stringify({ version: 2, revision });
      localStorage.setItem(STORAGE, value);
      dispatchEvent(new StorageEvent('storage', { key: STORAGE, newValue: value }));
    });
    await p.locator('#customForm [type=submit]').click();
    await p.waitForFunction(() =>
      /tab khác/.test(document.querySelector('#customError').textContent + document.querySelector('#toast').textContent),
    );
    await p.waitForFunction(() => cart[0].quantity === 2);
    // The stale edit must not overwrite the other tab's cart.
    assert.notEqual(await p.evaluate(() => cart[0].faces.front.name), 'Không được ghi đè tab khác');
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
