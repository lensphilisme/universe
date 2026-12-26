/* deep-local-88 (local only): entry-lock fail-closed + builder
 * classification. A missing/unknown lock must load NOTHING (never
 * the both-worlds app.js); every shell script must be classified
 * simulation-only / observation-only / neither / shared or the
 * build fails loud; includeScripts, PWA replace, picker-handler
 * removal and CSS-corpus reads are asserted, not silent.
 * The builder itself is not executed here (it regenerates the
 * world pages); classification is recomputed independently from
 * shell + manifests + the builder's SHARED_SCRIPTS list. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const boot = read('renderer-bootstrap.js');
const build = read('tools/build-entries.mjs');
const shell = read('tools/shell.html');
const manifests = {
  simulation: JSON.parse(read('simulation/manifest.json')),
  observation: JSON.parse(read('observation/manifest.json')),
};

/* Run renderer-bootstrap.js against a fake DOM. WebGPU is not
 * requested (no ?renderer=webgpu), so a valid lock reaches start()
 * synchronously; an invalid lock must return before any load. */
function runBoot(lock) {
  const appended = [], failures = [], errors = [];
  const banner = { style: {}, textContent: '' };
  const window = {
    __UNIVERSE_ENTRY_LOCK: lock,
    UniverseBuild: { stamp: 'TESTSTAMP' },
    UniverseState: { create: () => ({}) }, /* fix239-gen: bootstrap fails closed without it */
    UniverseEntryWatch: { fail: m => failures.push(m) },
  };
  const sandbox = {
    window,
    document: {
      documentElement: { dataset: {} },
      createElement: () => ({}),
      body: { appendChild: s => appended.push(s) },
      getElementById: id => (id === 'err' ? banner : null),
    },
    navigator: {},
    location: { search: '' },
    console: { error: m => errors.push(String(m)), warn: () => {} },
    URLSearchParams, setTimeout, clearTimeout,
  };
  vm.runInNewContext(boot, sandbox);
  return { appended, failures, errors, banner, dataset: sandbox.document.documentElement.dataset };
}

test('88 entry lock: missing/unknown lock loads nothing and errors, never app.js', () => {
  for (const lock of [undefined, null, '', 'both', 'Simulation', 'simulation ', 42]) {
    const r = runBoot(lock);
    assert.equal(r.appended.length, 0, `lock=${String(lock)} must append no script`);
    assert.equal(r.failures.length, 1, `lock=${String(lock)} must fail the entry watch`);
    assert.match(r.failures[0], /entry lock missing or unknown/);
    assert.equal(r.errors.length, 1, `lock=${String(lock)} must console.error`);
    assert.equal(r.dataset.entryLock, 'invalid');
    assert.equal(r.banner.style.display, 'block');
    assert.match(r.banner.textContent, /refusing to load a world program/);
  }
  assert.ok(!boot.includes("'app.js'"), 'no app.js fallback remains in bootstrap');
});

test('88 entry lock: valid locks load exactly their own world app', () => {
  const sim = runBoot('simulation');
  assert.equal(sim.appended.length, 1);
  assert.equal(sim.appended[0].src, 'simulation-app.js?v=TESTSTAMP');
  assert.equal(sim.failures.length, 0);
  const obs = runBoot('observation');
  assert.equal(obs.appended.length, 1);
  assert.equal(obs.appended[0].src, 'observation-app.js?v=TESTSTAMP');
  assert.equal(obs.failures.length, 0);
});

const shellScripts = [...shell.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].split('?')[0]);
const sharedBlock = /const SHARED_SCRIPTS = \[([\s\S]*?)\];/.exec(build);
const shared = sharedBlock ? [...sharedBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];

test('88 builder: every shell script is classified sim-only/obs-only/neither/shared', () => {
  assert.ok(sharedBlock, 'builder declares SHARED_SCRIPTS');
  assert.equal(new Set(shellScripts).size, shellScripts.length, 'no duplicate shell scripts');
  assert.equal(new Set(shared).size, shared.length, 'no duplicate shared entries');
  for (const mode of ['simulation', 'observation']) {
    const man = manifests[mode];
    assert.equal(man.entry, mode);
    for (const key of ['excludeScripts', 'includeScripts']) {
      assert.ok(Array.isArray(man[key]), `${mode} ${key} is an array`);
      for (const f of man[key]) assert.ok(shellScripts.includes(f), `${mode} ${key} ${f} in shell`);
    }
  }
  for (const f of shared) {
    assert.ok(shellScripts.includes(f), `shared ${f} in shell (not stale)`);
    assert.ok(!manifests.simulation.excludeScripts.includes(f), `shared ${f} not excluded by simulation`);
    assert.ok(!manifests.observation.excludeScripts.includes(f), `shared ${f} not excluded by observation`);
  }
  const counts = { simulationOnly: 0, observationOnly: 0, neither: 0, shared: 0 };
  for (const f of shellScripts) {
    const simEx = manifests.simulation.excludeScripts.includes(f);
    const obsEx = manifests.observation.excludeScripts.includes(f);
    if (simEx && obsEx) counts.neither++;
    else if (simEx) counts.observationOnly++;
    else if (obsEx) counts.simulationOnly++;
    else if (shared.includes(f)) counts.shared++;
    else assert.fail(`unclassified shell script ${f} would ship to both worlds`);
  }
  assert.equal(counts.shared, shared.length);
  assert.equal(
    counts.simulationOnly + counts.observationOnly + counts.neither + counts.shared,
    shellScripts.length);
  /* The builder must enforce this itself, not just this test. */
  assert.match(build, /unclassified shell script/);
  assert.match(build, /stale SHARED_SCRIPTS entry/);
});

test('88 builder: includeScripts honoured as a world-only pin', () => {
  for (const mode of ['simulation', 'observation']) {
    const other = manifests[mode === 'simulation' ? 'observation' : 'simulation'];
    for (const f of manifests[mode].includeScripts) {
      assert.ok(!manifests[mode].excludeScripts.includes(f), `${mode} include ${f} not self-excluded`);
      assert.ok(other.excludeScripts.includes(f), `${mode} include ${f} excluded by other world`);
      const page = read(manifests[mode].page);
      assert.ok(page.includes('src="' + f) || page.includes('src="gen/' + f), `${mode} page actually loads included ${f}`); /* fix239-gen: modules ship as gen/ copies */
    }
  }
  assert.match(build, /includeScripts \$\{f\} missing from page/);
  assert.match(build, /both included and excluded/);
});

test('88 builder: PWA manifest replace, picker removal and CSS corpus all fail loud', () => {
  for (const mode of ['simulation', 'observation']) {
    const man = manifests[mode];
    assert.ok(man.pwaManifest, `${mode} declares pwaManifest`);
    assert.ok(existsSync(new URL('../' + man.pwaManifest, import.meta.url)), `${man.pwaManifest} on disk`);
    const page = read(man.page);
    assert.ok(page.includes(`href="${man.pwaManifest}"`), `${mode} page links its own PWA manifest`);
    assert.ok(!page.includes('href="manifest.webmanifest"'), `${mode} page has no shared PWA manifest`);
  }
  assert.match(build, /PWA manifest replace failed/);
  assert.match(build, /shared PWA manifest link not found to replace/);
  assert.match(build, /picker click-handler removal did not match shell/);
  assert.match(build, /unreadable CSS corpus script/);
  assert.ok(!build.includes("catch{return ''}"), 'no silent empty corpus fallback remains');
});
