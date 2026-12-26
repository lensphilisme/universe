/* Tranche C (local only, headless != fixed): walkthrough build was
 * one-shot — built once at load, so a control/option added later
 * (app.js appends destination bodies at pad entry; settings/preset
 * rewrite values programmatically) never reached the sheet, the
 * radio pills snapshot the option list at build time, an open info
 * card kept stale science, and a grid absent at script time meant
 * no walkthrough ever. Refresh must rebuild/adopt/sync on input
 * change, re-entry and open — without scroll/text-wall regressions
 * and with the tiny italic-i preserved. Owner Moon preset exact:
 * capsule 12,519 + kit 24,938 + onboard 2,562 = 27,500 total,
 * lunar shield, flown 37,987, clean verdict. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const WT_PATH = require.resolve('../universe-walkthrough.js');

/* ---- minimal fake DOM: enough to execute build()/refresh() ---- */
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.childNodes = this.children;
    this.parentElement = null; this.dataset = {}; this.style = {}; this.attrs = {};
    this.listeners = {}; this.hidden = false; this.value = ''; this.disabled = false;
    this._text = ''; this._classes = new Set(); this.nodeType = 1;
    const self = this;
    this.classList = {
      add: (...c) => c.forEach(x => self._classes.add(x)),
      remove: (...c) => c.forEach(x => self._classes.delete(x)),
      contains: c => self._classes.has(c),
      toggle: (c, on) => { on ? self._classes.add(c) : self._classes.delete(c); },
    };
  }
  get className() { return [...this._classes].join(' '); }
  set className(v) { this._classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get id() { return this.attrs.id || ''; }
  set id(v) { this.attrs.id = v; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  get textContent() {
    return this._text + this.children.map(c => c.textContent || '').join('');
  }
  set textContent(v) { this._text = String(v); this.children.length = 0; }
  set innerHTML(html) {
    this.children.length = 0; this._text = '';
    for (const m of String(html).matchAll(/<(\w+)([^>]*)>/g)) {
      const el = new El(m[1]);
      const id = /id="([^"]+)"/.exec(m[2]); if (id) el.id = id[1];
      const cls = /class="([^"]+)"/.exec(m[2]); if (cls) el.className = cls[1];
      this.appendChild(el);
    }
  }
  get innerHTML() { return ''; }
  appendChild(el) {
    if (el.parentElement) el.parentElement.children =
      el.parentElement.children.filter(c => c !== el);
    el.parentElement = this; this.children.push(el); return el;
  }
  insertBefore(el, ref) {
    if (el.parentElement) el.parentElement.children =
      el.parentElement.children.filter(c => c !== el);
    el.parentElement = this;
    const i = this.children.indexOf(ref);
    i < 0 ? this.children.push(el) : this.children.splice(i, 0, el);
    return el;
  }
  remove() {
    if (this.parentElement) this.parentElement.children =
      this.parentElement.children.filter(c => c !== this);
    this.parentElement = null;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = v; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  dispatchEvent(ev) {
    ev.target ||= this;
    let node = this;
    while (node) {
      for (const fn of node.listeners?.[ev.type] || []) fn.call(node, ev);
      if (!ev.bubbles) break;
      node = node.parentElement;
    }
    if (ev.bubbles) for (const fn of doc.listeners[ev.type] || []) fn.call(doc, ev);
    return true;
  }
  click() { this.dispatchEvent(new Event('click', { bubbles: true })); }
  focus() {}
  closest(sel) {
    let node = this;
    while (node) { if (matches(node, sel)) return node; node = node.parentElement; }
    return null;
  }
  contains(el) { let n = el; while (n) { if (n === this) return true; n = n.parentElement; } return false; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    const out = [];
    const walk = n => { for (const c of n.children || []) { if (matches(c, sel)) out.push(c); walk(c); } };
    walk(this); return out;
  }
}
function matches(el, sel) {
  if (!el || el.nodeType !== 1) return false;
  if (sel.startsWith('.')) return el._classes.has(sel.slice(1));
  if (sel.includes(' ')) { /* '.wt-step input[type=checkbox]' */
    const [a, b] = sel.split(/\s+/);
    return matches(el, b) && !!el.closest(a);
  }
  const m = /^(\w+)(?:\[type=(\w+)\])?$/.exec(sel);
  if (!m) return false;
  return el.tagName === m[1].toUpperCase() && (!m[2] || el.attrs.type === m[2] || el.type === m[2]);
}
let doc;
function makeDocument() {
  const body = new El('body');
  doc = {
    body, readyState: 'complete', listeners: {},
    createElement: t => new El(t),
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); },
    getElementById(id) {
      let found = null;
      const walk = n => { for (const c of n.children || []) {
        if (c.id === id) found = c; if (!found) walk(c); } };
      walk(body); return found;
    },
    querySelector(sel) { return body.querySelector(sel); },
    querySelectorAll(sel) { return body.querySelectorAll(sel); },
    contains(el) { return body.contains(el); },
  };
  return doc;
}
class FakeEvent {
  constructor(type, opts = {}) { this.type = type; this.bubbles = !!opts.bubbles; }
  preventDefault() {} stopPropagation() {}
}
let observers = [];
class FakeMutationObserver {
  constructor(cb) { this.cb = cb; observers.push(this); }
  observe() {} disconnect() { this.cb = null; }
}
function fireObservers() { for (const o of observers) if (o.cb) o.cb(); }

function label(text, ctl) {
  const lab = new El('label');
  lab.appendChild({ nodeType: 3, textContent: text, parentElement: null });
  lab.appendChild(ctl); return lab;
}
function select(id, opts, value) {
  const s = new El('select'); s.id = id;
  s.options = opts.map(([v, t, d]) => ({ value: v, textContent: t, disabled: !!d }));
  s.value = value; return s;
}
function input(id, value, type = 'number') {
  const i = new El('input'); i.id = id; i.value = value; i.type = type; return i;
}
function button(id, text) { const b = new El('button'); b.id = id; b.textContent = text; return b; }

/* Owner Moon preset in the grid; lcReserve deliberately absent at
 * build time (late control), destination bodies not yet appended. */
function buildGrid({ withReserve = false } = {}) {
  const grid = new El('div'); grid.className = 'lcFlightGrid';
  const lab = new El('details'); lab.id = 'lcFlightLab';
  lab.appendChild(grid); doc.body.appendChild(lab);
  const eye = button('lcCamEye', 'eye'); doc.body.appendChild(eye);
  grid.appendChild(label('Vehicle', select('lcVehicle',
    [['falcon9', 'Falcon 9'], ['falcon-heavy', 'Falcon Heavy']], 'falcon-heavy')));
  grid.appendChild(label('Spacecraft', select('lcSpacecraft',
    [['crew-dragon', 'Crew Dragon (real)'], ['dragon-sm', 'Dragon + SM'],
     ['orion-esm', 'Orion + ESM (real)']], 'crew-dragon')));
  grid.appendChild(label('Destination', select('lcMissionDestination',
    [['earth', 'Earth orbit'], ['moon', 'Moon orbit'], ['mars', 'Mars orbit'],
     ['manual', 'Manual']], 'moon')));
  grid.appendChild(label('Heat shield', select('lcHeatShield',
    [['leo', 'LEO shield'], ['lunar', 'Lunar-return shield']], 'lunar')));
  grid.appendChild(label('Lunar orbit', select('lcLunarOrbit',
    [['0', 'Elliptical'], ['100', 'Circular 100 km']], '0')));
  grid.appendChild(label('Capsule mass (kg)', input('lcPayload', '12519')));
  grid.appendChild(label('Extra kit fuel (kg)', input('lcDragonFuel', '1683'))); /* integrate229 TLI preset */
  grid.appendChild(label('Target orbit (km)', input('lcTargetAlt', '200')));
  grid.appendChild(label('Inclination', input('lcTargetInc', '28.6084')));
  if (withReserve) grid.appendChild(label('Reserve (t)', input('lcReserve', '18')));
  grid.appendChild(label('Guidance', select('lcGuidance',
    [['autopilot', 'Autopilot'], ['manual', 'Manual']], 'autopilot')));
  grid.appendChild(label('Follow', select('lcFollowCore',
    [['centre', 'Centre'], ['dragon', 'Crew Dragon']], 'centre')));
  return grid;
}
function loadWalkthrough() {
  delete require.cache[WT_PATH];
  globalThis.document = doc;
  globalThis.Event = FakeEvent;
  globalThis.MutationObserver = FakeMutationObserver;
  globalThis.UniverseDraco = require('../universe-draco.js');
  globalThis.UniverseVehicles = require('../universe-vehicles.js');
  globalThis.UniverseLaunchCam = { VIEWS: ['top', 'chase'], mode: () => 'top' };
  return require(WT_PATH);
}

test('refresh adopts late controls/options and re-prices programmatic changes', () => {
  observers = []; makeDocument();
  const grid = buildGrid();
  loadWalkthrough();
  const W = globalThis.UniverseWalkthrough;
  assert.ok(W, 'walkthrough built');
  assert.equal(typeof W.refresh, 'function', 'refresh exposed (was one-shot build)');
  const sheet = doc.getElementById('wtSheet');
  assert.ok(sheet, 'sheet exists');
  assert.equal(doc.getElementById('lcReserve'), null, 'reserve absent at build');

  /* Late control arrives in the grid (settings/app wiring after
   * load): refresh adopts it into its step with its tiny i. */
  grid.appendChild(label('Reserve (t)', input('lcReserve', '18')));
  W.refresh();
  const reserve = doc.getElementById('lcReserve');
  assert.ok(sheet.contains(reserve), 'late lcReserve adopted into sheet');
  assert.ok(reserve.closest('label').querySelector('.wt-i'), 'tiny i on adopted control');

  /* Owner preset exact + clean through the sheet summary. */
  W.open(0);
  const sum = doc.getElementById('wtSummary');
  assert.match(sum.textContent, /Moon orbit · fuel 4,245 kg total \(1,683 kit \+ 2,562 onboard\)/);
  assert.match(sum.textContent, /flown 14,732 kg/);
  assert.equal(sum.classList.contains('wt-warn'), false, sum.textContent);

  /* Radio pills follow option-list changes, not the build snapshot. */
  const vehicle = doc.getElementById('lcVehicle');
  vehicle.options.push({ value: 'falcon-x', textContent: 'Falcon X', disabled: false });
  W.refresh();
  let group = W.radioGroups().find(g => g.id === 'lcVehicle');
  assert.ok(group.options.some(o => o.value === 'falcon-x'), 'new option gets a pill');
  vehicle.options = vehicle.options.filter(o => o.value !== 'falcon-x');
  vehicle.options[0].textContent = 'Falcon 9 (renamed)';
  W.refresh();
  group = W.radioGroups().find(g => g.id === 'lcVehicle');
  assert.ok(!group.options.some(o => o.value === 'falcon-x'), 'removed option pill gone');

  /* Programmatic destination/fuel change with no event (preset /
   * settings restore / chooser elsewhere): open + refresh re-price,
   * arrival title follows destination, never stale Moon. */
  doc.getElementById('lcMissionDestination').value = 'earth';
  doc.getElementById('lcDragonFuel').value = '0';
  W.refresh();
  assert.match(sum.textContent, /^Earth orbit/, sum.textContent);
  assert.match(sum.textContent, /no departure burn needed/);
  W.show(3);
  assert.equal(doc.getElementById('wtTitle').textContent, 'Shield & Earth orbit');
  doc.getElementById('lcMissionDestination').value = 'moon';
  doc.getElementById('lcDragonFuel').value = '24938';
  W.show(3);
  assert.equal(doc.getElementById('wtTitle').textContent, 'Shield & lunar orbit');
  /* Dragon-alone heavy kit is warned short of capture (moon203). */
  assert.equal(sum.classList.contains('wt-warn'), true, sum.textContent);
  doc.getElementById('lcDragonFuel').value = '1683'; W.refresh();
  assert.equal(sum.classList.contains('wt-warn'), false, sum.textContent);

  /* Destination bodies appended at pad entry reach the dropdown
   * pricing/title on refresh (Jupiter: honest unproven). */
  const dest = doc.getElementById('lcMissionDestination');
  dest.options.push({ value: 'jupiter', textContent: 'Jupiter orbit', disabled: false });
  dest.value = 'jupiter';
  W.refresh();
  assert.match(sum.textContent, /^Jupiter orbit/, sum.textContent);
  assert.equal(sum.classList.contains('wt-warn'), true, 'unproven destination warns');
  dest.value = 'moon'; W.refresh();
  assert.equal(sum.classList.contains('wt-warn'), false, sum.textContent);

  /* Open info card science refreshes when inputs change under it. */
  const fuelHost = doc.getElementById('lcDragonFuel').closest('label');
  fuelHost.querySelector('.wt-i').click();
  const science = doc.getElementById('wtInfoScience');
  assert.match(science.textContent, /Upper-stage TLI/);
  dest.value = 'mars';
  const outside = input('outsideCtl', '1'); doc.body.appendChild(outside);
  outside.dispatchEvent(new FakeEvent('change', { bubbles: true }));
  assert.match(science.textContent, /Mars orbit total/,
    'info card not stale after external change: ' + science.textContent.slice(0, 120));
  dest.value = 'moon'; W.refresh();
  assert.match(science.textContent, /Upper-stage TLI/);
});

test('build retries when the grid appears after script load', () => {
  observers = []; makeDocument();
  loadWalkthrough(); /* no grid yet: was permanent no-walkthrough */
  assert.equal(doc.getElementById('wtSheet'), null, 'nothing built without grid');
  buildGrid({ withReserve: true });
  fireObservers();
  assert.ok(doc.getElementById('wtSheet'), 'sheet built once grid appears');
  assert.ok(globalThis.UniverseWalkthrough, 'API published after retry');
  globalThis.UniverseWalkthrough.open(0);
  assert.match(doc.getElementById('wtSummary').textContent, /flown 14,732 kg/);
});

test('NaN/Infinity audit: unpriceable plan and hostile fields never read clean or throw', () => {
  observers = []; makeDocument();
  buildGrid({ withReserve: true });
  const core = loadWalkthrough();
  const W = globalThis.UniverseWalkthrough;
  /* NaN departure requirement on a priced destination warns. */
  const s = core.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
    dv: 3787, req: NaN, reqKg: NaN, flown: 37987,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200 });
  assert.equal(s.warn, true, s.line);
  assert.ok(!/NaN|Infinity/.test(s.line), s.line);
  /* Vehicles module absent: fuelPlan/summary/info degrade to a
   * warning, never throw and kill sheet navigation. */
  const saved = globalThis.UniverseVehicles;
  delete globalThis.UniverseVehicles;
  try {
    assert.doesNotThrow(() => W.refresh());
    assert.doesNotThrow(() => core.fuelPlan());
    assert.equal(core.summaryText(core.fuelPlan()).warn, true);
    for (const id of core.infoIds)
      assert.ok(!/NaN|Infinity|undefined/.test(core.INFO[id][1]()), id);
  } finally { globalThis.UniverseVehicles = saved; }
  /* Hostile wind string cannot print Infinity/a wall. */
  const wind = input('lcWind', 'Infinity'); doc.body.appendChild(wind);
  assert.ok(!/Infinity/.test(core.INFO.lcWind[1]()), core.INFO.lcWind[1]());
  wind.value = '5';
  assert.match(core.INFO.lcWind[1](), /Now: 5 m\/s/);
  /* Owner preset still exact and clean after all guards. */
  W.refresh();
  const p = core.fuelPlan();
  assert.equal(p.capsule, 12519); assert.equal(p.kit, 1683);
  assert.equal(p.onboard, 2562); assert.equal(p.fuel, 4245);
  assert.equal(p.flown, 14732); assert.equal(p.shield.id, 'lunar');
  assert.equal(core.summaryText(p).warn, false, core.summaryText(p).line);
});
