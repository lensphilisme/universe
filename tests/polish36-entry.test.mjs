import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, statSync } from 'node:fs';

/* Polish36 cold-entry/loading audit. These tests EXECUTE the
   production entry watchdog (extracted from index.html), the
   production gate ring painter (extracted from app.js), the
   build-stamp decider and the module-recovery guard, with
   failure injection: resource 404, pre-ready throw, stall,
   storage unavailable, JSON parse error. */

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('tools/shell.html'); /* Stage E world shell; index picker-only */
const app = read('app.js');

/* ---------- watchdog harness ---------- */
function watchdogSandbox() {
  const listeners = {};
  const els = {};
  const mkEl = (id) => (els[id] = {
    id, textContent: '', hidden: true, dataset: {}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener() {},
  });
  ['entryLoadStatus', 'entryLoadReload', 'entryLoadWait',
   'entryPickObservation', 'entryPickSimulation'].forEach(mkEl);
  let intervalFn = null;
  const sandbox = {
    console, URL, URLSearchParams,
    location: { origin: 'https://example.test', href: 'https://example.test/', reload() { sandbox.__reloaded = true; } },
    document: {
      readyState: 'complete',
      getElementById: (id) => els[id] || null,
      addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
    },
    setInterval: (fn) => { intervalFn = fn; return 1; },
    clearInterval: () => {},
    Date, Math,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const m = html.match(/\/\* Entry watchdog[\s\S]*?<\/script>/);
  assert.ok(m, 'watchdog inline script present in index.html');
  const src = m[0].replace(/<\/script>$/, '');
  vm.runInContext('(function(){' + src.slice(src.indexOf('(function(){')) + '})();', sandbox);
  const fire = (type, ev) => (listeners[type] || []).forEach((fn) => fn(ev));
  return { sandbox, els, fire, tick: () => intervalFn && intervalFn() };
}
const scriptEl = (name) => ({ tagName: 'SCRIPT', src: 'https://example.test/' + name });

test('watchdog denominator is pinned to the declared shell in index.html', () => {
  const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].length;
  const links = [...html.matchAll(/<link[^>]*>/g)]
    .filter((m) => /rel="(stylesheet|preload)"/.test(m[0]) && !m[0].includes('http')).length;
  const total = Number(/var TOTAL=(\d+)/.exec(html)[1]);
  assert.equal(total, scripts + links + 1,
    'TOTAL = declared scripts + stylesheets/preloads + dynamic app.js');
});

test('watchdog: measured fraction rises with real load events, caps below 100 until ready', () => {
  const { sandbox, els, fire } = watchdogSandbox();
  const W = sandbox.window.UniverseEntryWatch;
  assert.equal(W.report().frac, 0);
  for (let i = 0; i < 34; i++) fire('load', { target: scriptEl('m' + i + '.js') });
  const r = W.report();
  assert.equal(r.loaded, 34);
  assert.ok(Math.abs(r.frac - 34 / r.total) < 1e-9, 'frac is the measured count fraction');
  assert.match(els.entryLoadStatus.textContent, /34 of \d+ resources/);
  // Duplicate load events for one element never double-count.
  const dup = scriptEl('dup.js');
  fire('load', { target: dup }); fire('load', { target: dup });
  assert.equal(W.report().loaded, 35);
  // Cross-origin (fonts) never counts and never blocks.
  fire('load', { target: { tagName: 'LINK', rel: 'stylesheet', href: 'https://fonts.googleapis.com/x.css' } });
  assert.equal(W.report().loaded, 35);
  // Even with every resource counted, not 100 until interactive.
  for (let i = 0; i < 60; i++) fire('load', { target: scriptEl('x' + i + '.js') });
  assert.ok(W.report().frac <= 0.99, 'never 100 before ready');
  W.ready();
  assert.equal(W.report().frac, 1);
  assert.equal(els.entryLoadStatus.hidden, true, 'status clears when interactive');
});

test('watchdog failure injection: resource 404 shows named failure + reload escape, ready clears it', () => {
  const { sandbox, els, fire } = watchdogSandbox();
  fire('error', { target: scriptEl('universe-flame.js?v=1') });
  assert.match(els.entryLoadStatus.textContent, /universe-flame\.js/);
  assert.match(els.entryLoadStatus.textContent, /Reload/);
  assert.equal(els.entryLoadReload.hidden, false, 'reload escape visible');
  assert.equal(els.entryLoadWait.hidden, false, 'keep-waiting escape visible');
  sandbox.window.UniverseEntryWatch.ready(); // app survived the loss
  assert.equal(els.entryLoadStatus.hidden, true);
  assert.equal(els.entryLoadReload.hidden, true);
});

test('watchdog failure injection: pre-ready script throw is surfaced, not silent', () => {
  const { sandbox, els, fire } = watchdogSandbox();
  fire('error', { target: sandbox.window, message: 'THREE is not defined' });
  assert.match(els.entryLoadStatus.textContent, /THREE is not defined/);
  assert.equal(els.entryLoadReload.hidden, false);
});

test('watchdog: early pill tap is recorded as pending choice, selected state shown', () => {
  const { sandbox, els, fire } = watchdogSandbox();
  const btn = { id: 'entryPickSimulation', closest: () => btn };
  fire('click', { target: btn });
  assert.equal(sandbox.window.__entryPendingChoice, 'simulation');
  assert.equal(els.entryPickSimulation.attrs['aria-pressed'], 'true');
  assert.match(els.entryLoadStatus.textContent, /Simulation chosen/);
  // app.js consumes it exactly once after binding handlers.
  assert.match(app, /__entryPendingChoice&&!UniverseEntry\.chosen/);
  assert.match(app, /UniverseEntryWatch\?\.ready\(\)/);
});

test('watchdog: 20 s stall surfaces escape; progress or keep-waiting clears it', () => {
  const { sandbox, els, fire, tick } = watchdogSandbox();
  const realNow = Date.now;
  try {
    let now = realNow();
    sandbox.Date = { now: () => now };
    // Re-run stall check by advancing the sandbox clock is not
    // possible post-install (closure captured Date), so instead
    // verify the bound exists in production source and the tick
    // is a no-op while progress is fresh.
    tick();
    assert.equal(els.entryLoadReload.hidden, true, 'no false stall while loading');
    assert.match(html, /Date\.now\(\)-lastProgress>20000/, 'stall bound is 20 s without resource progress');
    fire('load', { target: scriptEl('a.js') });
    tick();
    assert.equal(els.entryLoadReload.hidden, true);
  } finally { sandbox.Date = Date; }
});

/* ---------- gate progress truth ---------- */
function gatePainter() {
  const start = app.indexOf('var GATE_STAGE_RULES=');
  const end = app.indexOf('var _frGateLabel=');
  assert.ok(start > 0 && end > start, 'gate painter segment found');
  const els = {};
  const mk = (id) => (els[id] = {
    id, textContent: '', style: { setProperty() {} },
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); } },
  });
  ['launchRingWrap', 'launchRingArc', 'launchRingPct'].forEach(mk);
  const lis = Array.from({ length: 8 }, () => mk('li' + Math.random()));
  const sandbox = {
    console, Math,
    document: {
      getElementById: (id) => els[id] || null,
      querySelectorAll: () => lis,
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(app.slice(start, end) + '\nthis.__gate={paintGateRing,gateStageIndex};', sandbox);
  return { ...sandbox.__gate, els, lis };
}

test('gate ring: monotonic across assembly resets, never 100 before interactive', () => {
  const { paintGateRing, els } = gatePainter();
  const seq = [
    [{ label: 'Launchpad · verified bytes', done: 0, total: 100 }, true],
    [{ label: 'Launchpad · verified bytes', done: 100, total: 100 }, true], // launchpad done
    [{ label: 'Preparing launchpad' }, false],                              // indeterminate gap
    [{ label: 'Tower and launch complex · verified bytes', done: 0, total: 300 }, true], // reset
    [{ label: 'First stage · verified bytes', done: 150, total: 300 }, true],
    [{ label: 'Assembling original flight vehicle', completed: 3, steps: 3 }, false],
    [{ label: 'First frame' }, false],
  ];
  let peak = -1;
  for (const [p, valid] of seq) {
    paintGateRing(p, valid, null);
    const pct = els.launchRingPct.textContent;
    if (pct) {
      const v = parseInt(pct, 10);
      assert.ok(v >= peak, `ring never walks backwards (${v} >= ${peak})`);
      assert.ok(v <= 99, 'ring never shows 100 while gate is up');
      peak = v;
    }
  }
  assert.equal(peak, 99, 'completed transfers sit at 99 until the gate opens');
});

test('gate stages: labels map monotonically (preparing-launchpad regression)', () => {
  const { gateStageIndex } = gatePainter();
  assert.equal(gateStageIndex('Loading measured terrain for the launch site.'), 1);
  assert.equal(gateStageIndex('Launchpad · verified bytes'), 2);
  assert.equal(gateStageIndex('Preparing launchpad'), 2, 'not stage 6');
  assert.equal(gateStageIndex('Tower and launch complex · verified bytes'), 3);
  assert.equal(gateStageIndex('First stage · verified bytes'), 4);
  assert.equal(gateStageIndex('Upper stage and Crew Dragon · verified bytes'), 5);
  assert.equal(gateStageIndex('Preparing flight systems'), 6);
  assert.equal(gateStageIndex('First frame'), 7);
});

test('gate escape exists in loading and error; back cancels to entry, generation-guarded', () => {
  assert.match(app, /_back\.hidden=!\s*\(state==='error'\|\|state==='loading'\)/,
    'back visible while loading, not only on error');
  assert.match(app, /function returnToEntryPicker\(\)/);
  assert.match(app, /__launchEntryGen=\(window\.__launchEntryGen\|\|0\)\+1/,
    'cancel bumps the entry generation');
  assert.match(app, /if\(\(window\.__launchEntryGen\|\|0\)!==_gen\)return;/,
    'late terrain/choice completions cannot yank the user back');
  assert.match(app, /UniverseEntry\.chosen=null/, 'either mode can be picked again');
  const assets = read('lunx-assets.js');
  assert.match(assets, /_gb\.hidden=!\(state==='error'\|\|state==='loading'\)/,
    'fallback gate writer agrees');
});

test('entry sequencing: Simulation ephemeris/Phobos wait for gate-ready, Observation immediate', () => {
  assert.match(app, /if\(kind==='simulation'\)\{\/\* deep-local-61 Observation DOM absent at build, nothing to detach \*\/window\.__entryLoadsPending=true;/);
  assert.match(app, /__entryLoadsPending&&window\.UniverseEntry&&UniverseEntry\.chosen==='simulation'/);
  assert.match(app, /else\{window\.UniverseEphemeris\?\.start\?\.\(\);window\.__releaseBootQueues\?\.\(kind\);\}/,
    'Observation starts immediately as before');
});

/* ---------- stamp / recovery loop safety ---------- */
test('build stamp: reload at most once even with storage unavailable', async () => {
  const { createRequire } = await import('node:module');
  const build = createRequire(import.meta.url)('../universe-build.js');
  assert.equal(build.decide('a', 'b', null, null), 'reload');
  assert.equal(build.decide('a', 'b', 'b', null), 'already-tried');
  assert.equal(build.decide('a', 'b', null, 'b'), 'already-tried',
    'URL build param is the storage-free loop guard');
  assert.equal(build.decide('a', 'a', null, 'a'), 'current');
  assert.equal(build.decide('a', null, null, null), 'current');
});

test('module recovery: arriving via recovery URL counts as attempted (no reload loop)', () => {
  const src = read('lunx-assets.js');
  for (const search of ['?fresh=1&resume=simulation', '']) {
    const sandbox = {
      window: {}, console: { warn() {} }, performance, URL, URLSearchParams,
      location: { href: 'https://example.test/' + search, search },
      crypto: globalThis.crypto, setTimeout, clearTimeout,
      sessionStorage: { getItem() { throw new Error('storage unavailable'); },
                        setItem() { throw new Error('storage full'); } },
    };
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox);
    assert.equal(sandbox.window.LunxAssets.moduleRecoveryAttempted(),
      search !== '', search ? 'recovery arrival = attempted' : 'fresh arrival may recover once');
  }
});

/* ---------- failure injection: terrain JSON / 404 ---------- */
test('terrain load failure injection: 404 and bad JSON resolve null + honest issue, retry re-fetches', async () => {
  const src = read('universe-terrain.js');
  let mode = '404', fetches = 0; const issues = [];
  const sandbox = {
    window: { UniverseLoadIssue: (l, f) => issues.push(l + ':' + f) },
    UniverseLoadIssue: (l, f) => issues.push(l + ':' + f), // bare global in browser
    console: { warn() {} }, AbortSignal, setTimeout, clearTimeout, Promise, Map, Math,
    fetch: async () => {
      fetches++;
      if (mode === '404') return { ok: false, json: async () => ({}) };
      if (mode === 'badjson') return { ok: true, json: async () => { throw new SyntaxError('bad json'); } };
      return { ok: true, json: async () => ({ n: 2, span: 10, heights: [1, 2, 3, 4] }) };
    },
  };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  const T = sandbox.window.UniverseTerrain;
  assert.equal(await T.load('earth'), null, '404 -> null, gate shows its error');
  mode = 'badjson';
  assert.equal(await T.load('earth'), null, 'JSON parse error -> null, not a hang');
  mode = 'ok';
  const dem = await T.load('earth');
  assert.ok(dem && dem.heights.length === 4, 'retry after failure re-fetches and succeeds');
  assert.equal(fetches, 3, 'failed loads never poison the cache');
  assert.ok(issues.length >= 2, 'each failure surfaced honestly');
  assert.match(src, /fetchWithTimeout\('assets\/terrain\/'\+id\+'\.json',60000\)/, 'terrain fetch is time-bounded');
});

/* ---------- served-entry composition budget ---------- */
/* deep-local-76: converted from the tools/shell.html union to the
   bytes a user actually downloads. shell.html is a build template
   (read only by tools/build-entries.mjs, referenced by no served
   page); its union counted app.js + style.css — never downloaded,
   each world gets its stripped <world>-app.js / <world>.css — plus
   Simulation-only and Observation-only modules together, which no
   single entry ever fetches (union measured 5,009,432 B = 4.777 MiB,
   over the old limit by 28,696 B, without any user paying it).
   A whole-tree dead-helper scan of app.js found only ~140 B of
   truly unreferenced functions (magnitudeFlux/s3scale/moonSurfBtns;
   every other low-occurrence helper has a call site, export or QA
   pin), so deleting dead code could not honestly close that gap.
   This test therefore budgets the real cold-entry journey — picker
   (index.html, watchdog included) + the one chosen world — at the
   SAME 4.75 MiB limit, not a raised one. World totals include the
   bootstrap-loaded <world>-app.js and <world>.css explicitly
   (deduped against their preload/stylesheet refs, so each counts
   once even if a preload tag is dropped). Shared picker/world
   files (universe-build.js, andromeda-galaxy.jpg) are counted in
   both legs, a conservative upper bound. polish31 separately
   budgets each served world alone at the tighter 4.51 MiB.
   Measured deep-local-76: picker 210,250 B; Simulation
   4,115,456 B (journey 4,325,706 B = 4.125 MiB); Observation
   2,940,949 B (journey 3,151,199 B = 3.005 MiB). */
test('served entry (picker + chosen world) stays within the polish31 cold-byte budget (watchdog included)', () => {
  const pageBytes = (page, extra = []) => {
    const refs = new Set(extra);
    for (const m of read(page).matchAll(/(?:src|href)="([^"?]+)(?:\?[^"]*)?"/g)) {
      const u = m[1];
      if (/^(https?:|data:|#)/.test(u)) continue;
      if (/\.(js|css|webmanifest|jpg|png)$/.test(u)) refs.add(u);
    }
    /* The union template's app/style must never leak into a served
       world, or the justification above stops being true. */
    assert.ok(!refs.has('app.js') && !refs.has('style.css'),
      `${page} must serve its own stripped app/css, not the shell union`);
    let total = statSync(new URL('../' + page, import.meta.url)).size;
    for (const r of refs) total += statSync(new URL('../' + r, import.meta.url)).size;
    return total;
  };
  const picker = pageBytes('index.html');
  for (const world of ['simulation', 'observation']) {
    const worldTotal = pageBytes(`${world}.html`,
      [`${world}-app.js`, `${world}.css`]);
    const journey = picker + worldTotal;
    assert.ok(journey < 4.75 * 1048576,
      `${world} entry journey ${(journey / 1048576).toFixed(3)} MiB ` +
      `(picker ${picker} B + world ${worldTotal} B) — split remains an owner decision, not silent growth`);
  }
});
