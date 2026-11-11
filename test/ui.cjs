'use strict';
// Shared Playwright helpers for verify-*.cjs.
// The home catalog is paginated (8 cards on desktop, 4 at <=700px). Tests that open a product
// by its card call showProduct first, which pages through the catalog like a shopper would.
async function showProduct(page, id, grid = 'products') {
  const card = page.locator(`#${grid} [data-custom="${id}"]`);
  await page.waitForSelector(`#${grid} .product-card`);
  for (let i = 0; i < 20 && !(await card.count()); i++) {
    const next = page.locator(`#${grid}Pagination button[aria-label="Trang sau"]`);
    if (!(await next.count()) || (await next.isDisabled())) break;
    await next.click();
  }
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
module.exports = { showProduct, confirmSettingsReview };
