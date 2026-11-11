'use strict';
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
// Execute the real controller against a small DOM/history fixture; HTTP/UI checks run separately.
function fixture(hash) {
  const ids = new Map(),
    events = {},
    windowEvents = {},
    names = ['overview', 'orders', 'products', 'content', 'members', 'business', 'settings'];
  function node(dataset = {}) {
    return {
      dataset,
      hidden: false,
      value: '',
      textContent: '',
      attrs: {},
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
      removeAttribute(k) {
        delete this.attrs[k];
      },
      addEventListener(k, f) {
        (this.events ??= {})[k] = f;
      },
    };
  }
  const panels = names.map((panel) => node({ panel })),
    menus = names.map((view) => node({ view })),
    location = { hash },
    history = {
      pushState(a, b, h) {
        location.hash = h;
      },
      replaceState(a, b, h) {
        location.hash = h;
      },
    },
    document = {
      getElementById(id) {
        if (!ids.has(id)) ids.set(id, node());
        return ids.get(id);
      },
      querySelectorAll(q) {
        return q === '[data-panel]' ? panels : q === '[data-view]' ? menus : [];
      },
      addEventListener(k, f) {
        events[k] = f;
      },
      dispatchEvent(e) {
        return events[e.type]?.(e);
      },
    };
  let confirm = true,
    discarded = 0,
    dirty = false;
  const window = {
    GiftAdminOrders: { filter() {} },
    GiftAdminSettings: {
      hasDirty: () => dirty,
      discard() {
        dirty = false;
        discarded++;
      },
    },
    addEventListener(k, f) {
      windowEvents[k] = f;
    },
  };
  const context = {
    document,
    window,
    GiftAdminSettings: window.GiftAdminSettings,
    location,
    history,
    Intl,
    Date,
    console,
    fetch: () => new Promise(() => {}),
    GiftAdminConfirm: async () => confirm,
  };
  vm.runInNewContext(fs.readFileSync('dist/admin-console.js', 'utf8'), context);
  return {
    document,
    windowEvents,
    location,
    panels,
    menus,
    ids,
    click: (view) => document.dispatchEvent({ type: 'click', target: { closest: () => menus.find((m) => m.dataset.view === view) } }),
    confirm(v) {
      confirm = v;
    },
    dirty(v) {
      dirty = v;
    },
    get discarded() {
      return discarded;
    },
  };
}
(async () => {
  const f = fixture('#members');
  assert.equal(f.ids.get('topbarTitle').textContent, 'Thành viên');
  assert.equal(f.menus.find((m) => m.attrs['aria-current'] === 'page').dataset.view, 'members');
  f.document.dispatchEvent({ type: 'giftdee:admin-session', detail: { role: 'admin' } });
  assert.equal(f.location.hash, '#members');
  for (const view of ['orders', 'products', 'content', 'members', 'business', 'settings']) {
    f.click(view);
    assert.equal(f.location.hash, '#' + view);
    assert.equal(f.panels.filter((p) => !p.hidden)[0].dataset.panel, view);
  }
  f.location.hash = '#members';
  f.windowEvents.popstate();
  assert.equal(f.panels.filter((p) => !p.hidden)[0].dataset.panel, 'members');
  f.location.hash = '#products';
  f.windowEvents.hashchange();
  assert.equal(f.menus.find((m) => m.attrs['aria-current'] === 'page').dataset.view, 'products');
  f.location.hash = '#invalid';
  f.windowEvents.hashchange();
  assert.equal(f.location.hash, '#overview');
  f.click('settings');
  f.dirty(true);
  f.confirm(false);
  f.click('orders');
  await new Promise(setImmediate);
  assert.equal(f.location.hash, '#settings');
  f.confirm(true);
  f.click('orders');
  await new Promise(setImmediate);
  assert.equal(f.location.hash, '#orders');
  assert.equal(f.discarded, 1);
  assert.equal(fixture('#members').panels.filter((p) => !p.hidden)[0].dataset.panel, 'members');
  console.log(
    'PASS real admin routing controller: deep link before/after login, reload fixture, all menus, popstate/hashchange, aria-current, invalid hash, unsaved-settings cancel/discard.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
