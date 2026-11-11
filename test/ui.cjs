'use strict';
// Shared Playwright helpers for verify-*.cjs.
// The home catalog is paginated (8 cards on desktop, 4 at <=700px). Tests that open a product
// by its card call showProduct first, which pages through the catalog like a shopper would.
async function showProduct(page, id, grid = 'products') {
  const card = page.locator(`#${grid} [data-custom="${id}"]`);
  await page.waitForSelector(`#${grid} .product-card`);
  // Visit the numbered pages in order (the pager may currently be on any page).
  const pages = page.locator(
    `#${grid}Pagination button[aria-label^="Trang "]:not([aria-label="Trang sau"]):not([aria-label="Trang trước"])`,
  );
  for (let i = 0; i < (await pages.count()) && !(await card.count()); i++) await pages.nth(i).click();
  if (!(await card.count())) throw Error(`Product "${id}" not found in #${grid} on any page`);
  return card.first();
}
// Saving admin settings opens a review dialog listing old → new values; risky price changes need a
// "Tôi đã kiểm tra giá này" tick. confirmSettingsReview ticks every box and submits, as the owner would.
async function confirmSettingsReview(page) {
  const dialog = page.locator('dialog.admin-confirm[open]');
  await dialog.waitFor();
  for (const box of await dialog.locator('input[type=checkbox]').all()) await box.check();
  await dialog.locator('[type=submit]').click();
}
// The customiser groups its controls into studio tabs (Chữ / Ảnh / Sản phẩm / Hướng dẫn chọn size) and
// folds some of them into <details>. reveal clicks the tab that holds the control and opens any closed
// <details> around it, as a shopper would, then returns the locator.
async function reveal(page, selector) {
  const tab = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) throw Error('No element for ' + sel);
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    const panel = el.closest('.studio-panel');
    return panel && panel.hidden ? panel.getAttribute('aria-labelledby') : null;
  }, selector);
  if (tab) await page.locator('#' + tab).click();
  return page.locator(selector);
}
// Opens a product's customiser and waits until it is ready for input. Editor fonts load lazily when the
// customiser first opens (GiftFonts.loadEditor), so this also waits for GiftFonts.ready.
async function openCustomiser(page, id) {
  await (await showProduct(page, id)).click();
  await page.waitForFunction(
    () => document.querySelector('#customDialog').open && !document.querySelector('#customForm').inert && GiftFonts.ready === true,
  );
}
// The cart is persisted asynchronously to IndexedDB (DeviceStore 'studio'/'cart-v2'). savedCart waits until
// the stored copy matches the in-memory cart, then returns the stored items.
async function savedCart(page, timeout = 10000) {
  const end = Date.now() + timeout;
  for (;;) {
    const items = await page.evaluate(async () => {
      const saved = await DeviceStore.get('studio', 'cart-v2');
      return saved && JSON.stringify(saved.items) === JSON.stringify(cart) ? saved.items : null;
    });
    if (items) return items;
    if (Date.now() > end) throw Error('Cart was not saved to DeviceStore');
    await page.waitForTimeout(100);
  }
}
// Admin settings: price/fee inputs live in the Settings view inside <details>, and show formatted money
// until focused (focus swaps in the raw number). fillSetting opens the view, focuses, then types the value.
async function fillSetting(page, group, key, value) {
  const view = page.locator('[data-view=settings]').first();
  if ((await view.getAttribute('aria-current')) !== 'page') await view.click();
  await page.locator('#adminTools details').evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
  const input = page.locator(`[data-group=${group}][data-key="${key}"]:not([data-size])`);
  await input.focus();
  await input.fill(String(value));
}
// Product ids shown in the catalog grid across every page (respects the current filter/search).
async function catalogIds(page, grid = 'products') {
  const ids = [];
  const pages = page.locator(
    `#${grid}Pagination button[aria-label^="Trang "]:not([aria-label="Trang sau"]):not([aria-label="Trang trước"])`,
  );
  const count = Math.max(1, await pages.count());
  for (let i = 0; i < count; i++) {
    if (await pages.count()) await pages.nth(i).click();
    ids.push(...(await page.$$eval(`#${grid} [data-custom]`, (a) => a.map((x) => x.dataset.custom))));
  }
  if (await pages.count()) await pages.first().click();
  return ids;
}
module.exports = { showProduct, confirmSettingsReview, reveal, openCustomiser, savedCart, fillSetting, catalogIds };
