import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('116 stamp + watchdog UI ships exactly once in both worlds', () => {
  assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-176'));
  for (const page of ['simulation.html', 'observation.html', 'tools/shell.html']) {
    const html = read(page);
    for (const id of ['entryLoadStatus', 'entryLoadReload', 'entryLoadWait', 'appLoading'])
      assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, `${page} #${id}`);
  }
});

test('116 builder TOTAL equals watchdog-countable DOM resources in each world', () => {
  for (const page of ['simulation.html', 'observation.html']) {
    const html = read(page);
    const total = Number(/var TOTAL=(\d+),/.exec(html)[1]);
    const dom = html.replace(/<!--[\s\S]*?-->/g, '')
      .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/g, '$1$2')
      .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/g, '$1$2');
    const scripts = [...dom.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)]
      .filter(m => !/^https?:/.test(m[1])).length;
    const links = [...dom.matchAll(/<link\b[^>]*>/g)].filter(m => {
      const rel = /\brel="([^"]*)"/.exec(m[0]), href = /\bhref="([^"]+)"/.exec(m[0]);
      return rel && href && !/^https?:/.test(href[1]) &&
        rel[1].split(/\s+/).some(t => t === 'stylesheet' || t === 'preload');
    }).length;
    assert.equal(total, scripts + links + 1, `${page} TOTAL vs DOM resources`);
  }
  const builder = read('tools/build-entries.mjs');
  assert.match(builder, /watchdog UI #/);
  assert.match(builder, /tag-shaped text inside/);
});

test('116 watchdog behaviour: failure + stall surface UI, keep-waiting clears, ready clears', () => {
  const shell = read('tools/shell.html');
  const src = /<script>\n(\/\* Entry watchdog[\s\S]*?)<\/script>/.exec(shell)[1];
  const els = {};
  const mk = id => (els[id] = { id, hidden: true, textContent: '', dataset: {},
    listeners: {}, addEventListener(t, f) { this.listeners[t] = f; },
    setAttribute() {} });
  ['entryLoadStatus', 'entryLoadReload', 'entryLoadWait'].forEach(mk);
  const sub = { textContent: 'Preparing…' };
  const docListeners = {};
  let intervalFn = null, now = 1000000;
  const sandbox = {
    window: {}, location: { origin: 'https://x.test', reload() { sandbox.reloaded = true; } },
    document: {
      readyState: 'complete',
      getElementById: id => els[id] || null,
      querySelector: sel => sel.includes('.sub') ? sub : null,
      addEventListener(t, f) { (docListeners[t] ||= []).push(f); },
    },
    setInterval(f) { intervalFn = f; return 1; }, clearInterval() {},
    Date: { now: () => now },
  };
  sandbox.window = sandbox; // watchdog writes window.__entryFrac etc.
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  const fire = (type, target) => docListeners[type].forEach(f => f({ target }));
  const scriptEl = { tagName: 'SCRIPT', src: 'https://x.test/app.js?v=1' };
  fire('load', scriptEl);
  assert.match(els.entryLoadStatus.textContent, /Loading Universe — 1 of \d+ resources/);
  assert.equal(els.entryLoadReload.hidden, true);
  // Duplicate load event for same element never double-counts.
  fire('load', scriptEl);
  assert.match(els.entryLoadStatus.textContent, /— 1 of/);
  // A failed required file surfaces message + both buttons.
  fire('error', { tagName: 'SCRIPT', src: 'https://x.test/universe-sim.js?v=1' });
  assert.match(els.entryLoadStatus.textContent, /failed to load \(universe-sim\.js\)/);
  assert.equal(els.entryLoadReload.hidden, false);
  assert.equal(els.entryLoadWait.hidden, false);
  assert.match(sub.textContent, /failed to load/, 'visible .sub mirrors status');
  // Keep waiting clears failure; stall after 20 s idle re-surfaces.
  els.entryLoadWait.listeners.click();
  assert.equal(els.entryLoadReload.hidden, true);
  now += 21000; intervalFn();
  assert.match(els.entryLoadStatus.textContent, /stalled/);
  assert.equal(els.entryLoadReload.hidden, false);
  els.entryLoadReload.listeners.click();
  assert.equal(sandbox.reloaded, true);
  sandbox.UniverseEntryWatch.ready();
  assert.equal(els.entryLoadStatus.hidden, true);
  assert.equal(sandbox.__entryFrac, 1);
});
