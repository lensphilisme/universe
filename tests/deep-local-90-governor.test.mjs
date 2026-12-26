/* deep-local-90 governor tranche (local only): governor quality
 * persistence is per-world. The legacy shared key
 * 'universe-quality-v1-mobile|desktop' held a bare digit with no
 * world/timestamp and both worlds wrote it, so it is unattributable:
 * neither world adopts it, it is never read or written again, and
 * each world re-learns its own level from its device initial
 * (fast shed intact, settled level persists to its own key).
 * Invalid/missing lock = in-memory governor, nothing persisted. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import R from '../universe-runtime.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
function fakeStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  const calls = { get: [], set: [] };
  return { map: m, calls,
    getItem: k => { calls.get.push(k); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { calls.set.push(k); m.set(k, String(v)); } };
}
const drive = (g, ms, from, to) => { for (let t = from; t <= to; t += ms) g.frame(ms, t, 'scene'); };

test('90 governor storage keys are per-world and per-device-class', () => {
  assert.equal(R.governorStorageKey({ mobile: false }, 'simulation'), 'universe-quality-v1-desktop.simulation');
  assert.equal(R.governorStorageKey({ mobile: false }, 'observation'), 'universe-quality-v1-desktop.observation');
  assert.equal(R.governorStorageKey({ mobile: true }, 'simulation'), 'universe-quality-v1-mobile.simulation');
  assert.equal(R.governorStorageKey({ mobile: true }, 'observation'), 'universe-quality-v1-mobile.observation');
  for (const bad of [undefined, null, '', 'both', 'Simulation', 'picker'])
    assert.equal(R.governorStorageKey({ mobile: false }, bad), null, String(bad));
});

test('90 legacy shared level poisons neither world; each starts at device initial', () => {
  const st = fakeStorage({ 'universe-quality-v1-desktop': '9', 'universe-quality-v1-mobile': '9' });
  for (const world of ['simulation', 'observation']) {
    assert.equal(R.createGovernor({ mobile: false }, st, world).get().step, 0, world + ' desktop');
    assert.equal(R.createGovernor({ mobile: false, weak: true }, st, world).get().step, 2, world + ' weak desktop');
    assert.equal(R.createGovernor({ mobile: true }, st, world).get().step, 1, world + ' mobile');
    assert.equal(R.createGovernor({ mobile: true, weak: true }, st, world).get().step, 2, world + ' weak mobile');
  }
  assert.deepEqual(st.calls.get.filter(k => !k.includes('.')), [],
    'legacy shared key is never even read');
  assert.deepEqual(st.calls.set, [], 'construction writes nothing');
});

test('90 worlds learn and persist independently; legacy record untouched', () => {
  const st = fakeStorage({ 'universe-quality-v1-desktop': '9',
    'universe-quality-v1-desktop.simulation': '5' });
  const sim = R.createGovernor({ mobile: false }, st, 'simulation');
  const obs = R.createGovernor({ mobile: false }, st, 'observation');
  assert.equal(sim.get().step, 4, 'Simulation decays its own stored 5');
  assert.equal(obs.get().step, 0, 'Observation ignores Simulation + legacy levels');
  assert.equal(sim.report().storageKey, 'universe-quality-v1-desktop.simulation');
  assert.equal(obs.report().world, 'observation');
  /* Neutral 17 ms frames hold the level; at 15 s settled the decayed
   * Simulation level persists to the Simulation key only. */
  drive(sim, 17, 0, 16000);
  drive(obs, 17, 0, 16000);
  assert.equal(st.map.get('universe-quality-v1-desktop.simulation'), '4');
  assert.ok(!st.map.has('universe-quality-v1-desktop.observation'),
    'Observation at initial has nothing to persist and writes no key');
  assert.equal(st.map.get('universe-quality-v1-desktop'), '9', 'legacy left in place');
  /* Next Simulation session decays from its own key; Observation still clean. */
  assert.equal(R.createGovernor({ mobile: false }, st, 'simulation').get().step, 3);
  assert.equal(R.createGovernor({ mobile: false }, st, 'observation').get().step, 0);
});

test('90 re-learn after legacy: sustained slow frames shed fast and persist own key only', () => {
  const st = fakeStorage({ 'universe-quality-v1-mobile': '9' });
  const sim = R.createGovernor({ mobile: true, weak: true }, st, 'simulation');
  assert.equal(sim.get().step, 2, 'weak mobile initial, not legacy-poisoned');
  /* 50 ms slideshow: urgent shed must still protect the 60 fps mandate. */
  drive(sim, 50, 0, 3000);
  assert.ok(sim.get().step >= 6, 'urgent shed intact, step=' + sim.get().step);
  drive(sim, 50, 3050, 32000);
  assert.equal(sim.get().step, 9);
  assert.equal(st.map.get('universe-quality-v1-mobile.simulation'), '9',
    're-learned level persisted to the Simulation key after settling');
  assert.ok(!st.map.has('universe-quality-v1-mobile.observation'));
  assert.equal(st.map.get('universe-quality-v1-mobile'), '9', 'legacy untouched');
  /* Observation on the same phone still starts at its own initial. */
  assert.equal(R.createGovernor({ mobile: true, weak: true }, st, 'observation').get().step, 2);
});

test('90 invalid lock is in-memory: nothing read, nothing persisted', () => {
  for (const bad of [undefined, null, '', 'both', 'Simulation']) {
    const st = fakeStorage({ 'universe-quality-v1-desktop': '9',
      'universe-quality-v1-desktop.simulation': '9',
      'universe-quality-v1-desktop.observation': '9' });
    const g = R.createGovernor({ mobile: false }, st, bad);
    assert.equal(g.get().step, 0, String(bad) + ' starts at initial');
    assert.equal(g.report().world, null);
    assert.equal(g.report().storageKey, null);
    drive(g, 50, 0, 32000); /* degrade fully + pass the 15 s persist point */
    assert.ok(g.get().step >= 6, 'in-memory governor still sheds');
    assert.deepEqual(st.calls.get, [], String(bad) + ': no storage read');
    assert.deepEqual(st.calls.set, [], String(bad) + ': no storage write');
    assert.equal(st.map.size, 3, String(bad) + ': storage unchanged');
  }
});

test('90 boot wiring: lock read once, set before runtime in both world pages', () => {
  const runtime = read('universe-runtime.js');
  assert.match(runtime, /const governorBootWorld=governorWorld\(root\.__UNIVERSE_ENTRY_LOCK\);/);
  assert.match(runtime, /let budget=createGovernor\(device,storage,governorBootWorld\);/);
  assert.match(runtime, /budget=createGovernor\(device,storage,governorBootWorld\);budget\.setPreset\(preset\);/);
  assert.ok(!/getItem\('universe-quality|setItem\('universe-quality/.test(runtime),
    'no direct legacy-key storage access remains');
  for (const [page, world] of [['simulation.html', 'simulation'], ['observation.html', 'observation']]) {
    const html = read(page);
    const lockAt = html.indexOf(`window.__UNIVERSE_ENTRY_LOCK='${world}'`);
    const runtimeAt = html.indexOf('src="gen/universe-runtime.js');
    assert.ok(lockAt >= 0 && runtimeAt > lockAt, page + ': lock precedes runtime script');
  }
});
