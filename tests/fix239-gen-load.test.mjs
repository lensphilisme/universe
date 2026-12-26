/* fix239-gen: live deep-local-239 shipped simulation/observation
 * HTML pointing at gen/* comment-stripped modules, but the release
 * snapshot omitted gen/ entirely — universe-build.js and
 * universe-state.js 404'd on Pages and the world app died on
 * window.UniverseState.create. Pin: every local script/style the
 * entry pages reference exists on disk, the gen build stamp equals
 * the page meta stamp, gen UniverseState loads, and the bootstrap
 * fails closed naming missing modules instead of throwing blind.
 * A release snapshot MUST include gen/ (69 files) — this test
 * proves the local tree is complete; the pusher must not omit it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const exists = p => existsSync(new URL('../' + p, import.meta.url));

test('fix239 every local script/style referenced by entry pages exists', () => {
  for (const page of ['index.html', 'simulation.html', 'observation.html']) {
    const html = read(page);
    const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))(?:\?[^"]*)?"/g)]
      .map(m => m[1]).filter(r => !/^(?:https?:)?\/\//.test(r));
    assert.ok(refs.length >= 2, page + ' references scripts, got ' + refs.length);
    const missing = [...new Set(refs)].filter(r => !exists(r));
    assert.deepEqual(missing, [], page + ' references missing files (gen/ omitted from snapshot?)');
  }
  const sim = read('simulation.html');
  assert.ok(sim.includes('src="gen/universe-build.js'), 'simulation loads gen universe-build');
  assert.ok(sim.indexOf('gen/universe-state.js') < sim.indexOf('renderer-bootstrap.js'),
    'UniverseState loads before bootstrap appends the world app');
});

test('fix239 gen universe-build stamp equals page meta and root stamp', () => {
  const meta = /<meta name="universe-build" content="([^"]+)"/.exec(read('simulation.html'))[1];
  for (const f of ['universe-build.js', 'gen/universe-build.js']) {
    const sandbox = { window: {}, console };
    vm.createContext(sandbox);
    vm.runInContext(read(f), sandbox);
    assert.equal(sandbox.window.UniverseBuild.stamp, meta, f + ' stamp must match meta (regen after bump)');
  }
});

test('fix239 gen universe-state defines UniverseState.create', () => {
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(read('gen/universe-state.js'), sandbox);
  assert.equal(typeof sandbox.window.UniverseState.create, 'function');
  const s = sandbox.window.UniverseState.create({ simMs: 123 });
  assert.equal(s.clock.simMs, 123);
});

function runBoot(window) {
  const appended = [], failures = [], errors = [];
  const banner = { style: {}, textContent: '' };
  const sandbox = {
    window: { __UNIVERSE_ENTRY_LOCK: 'simulation',
      UniverseEntryWatch: { fail: m => failures.push(m) }, ...window },
    document: {
      documentElement: { dataset: {} },
      createElement: () => ({}),
      body: { appendChild: s => appended.push(s) },
      getElementById: id => (id === 'err' ? banner : null),
    },
    navigator: {}, location: { search: '' },
    console: { error: m => errors.push(String(m)), warn: () => {} },
    URLSearchParams, setTimeout, clearTimeout,
  };
  vm.runInNewContext(read('renderer-bootstrap.js'), sandbox);
  return { appended, failures, errors, banner, dataset: sandbox.document.documentElement.dataset };
}

test('fix239 bootstrap fails closed naming missing UniverseBuild/UniverseState', () => {
  const none = runBoot({});
  assert.equal(none.appended.length, 0, 'no world app appended when modules missing');
  assert.match(none.banner.textContent, /universe-build\.js \(UniverseBuild\)/);
  assert.match(none.banner.textContent, /universe-state\.js \(UniverseState\)/);
  assert.equal(none.dataset.entryLock, 'missing-modules');
  const noState = runBoot({ UniverseBuild: { stamp: 'TESTSTAMP' } });
  assert.equal(noState.appended.length, 0);
  assert.match(noState.banner.textContent, /UniverseState/);
  assert.doesNotMatch(noState.banner.textContent, /UniverseBuild\)/);
  const ok = runBoot({ UniverseBuild: { stamp: 'TESTSTAMP' },
    UniverseState: { create: () => ({}) } });
  assert.equal(ok.appended.length, 1);
  assert.equal(ok.appended[0].src, 'simulation-app.js?v=TESTSTAMP');
});
