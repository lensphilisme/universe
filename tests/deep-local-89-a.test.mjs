/* deep-local-89 tranche A (local only): ranked separation gaps.
 * (1) QA-param choose(lock) bypass: a QA URL param must never skip
 *     or override the locked world; missing/unknown lock fails
 *     closed. (2) Per-world recorder/settings storage keys with
 *     mode-filtered legacy migration. (3) Destination-select
 *     stop/preset guards: picking a destination never clears the
 *     stop pin, never resurrects a stopped/unpowered flight, and
 *     pad-setup preset/reserve rewrites never run in orbit/stopped.
 * Production blocks are extracted verbatim and driven; the recorder
 * is required as the real module. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const picker = read('picker.js');
const Recorder = createRequire(import.meta.url)('../universe-flight-recorder.js');

/* ---------- (1) entry / QA params ---------- */

function runEntry({ lock, search = '', pending = null }) {
  const start = app.indexOf('var UniverseEntry={chosen:null');
  const end = app.indexOf('window.UniverseEntry=UniverseEntry;', start);
  assert.ok(start > 0 && end > start, 'entry block found');
  const calls = { ephemeris: 0, queues: [], recorder: [], watchReady: 0, watchFail: [], gate: [] };
  const classes = new Set();
  const timers = [];
  const window = {
    __UNIVERSE_ENTRY_LOCK: lock,
    __entryPendingChoice: pending,
    UniverseEntryWatch: { ready: () => calls.watchReady++, fail: m => calls.watchFail.push(m) },
    UniverseEphemeris: { start: () => calls.ephemeris++ },
    __releaseBootQueues: k => calls.queues.push(k),
    UniverseFlightRecorder: { startSession: k => calls.recorder.push(k), event: () => {} },
    UniverseLaunchProgress: () => {},
  };
  const sandbox = {
    window,
    document: {
      body: { classList: { add: c => classes.add(c) } },
      querySelectorAll: () => [],
    },
    location: { search },
    URLSearchParams,
    console: { error: () => {}, warn: () => {} },
    setTimeout: fn => { timers.push(fn); return timers.length; },
    requestAnimationFrame: () => {},
    syncClockProfile: () => {},
    setLaunchAssetGate: (...a) => calls.gate.push(a),
    surfBodyDir: () => null,
    S: { clock: { simMs: 0 }, view: {} },
  };
  vm.runInNewContext(app.slice(start, end) + 'window.UniverseEntry=UniverseEntry;', sandbox);
  return { window, calls, classes, timers,
    fireTimers: () => { while (timers.length) timers.shift()(); } };
}

test('89A QA param pins choose(lock): simulation.html never boots Observation', () => {
  for (const qa of ['launchqa', 'surfaceqa', 'destinationqa', 'altitudeqa']) { /* deep-local-117 farqa is Observation-only QA */
    const r = runEntry({ lock: 'simulation', search: `?${qa}=1&resume=observation`, pending: 'observation' });
    assert.equal(r.window.UniverseEntry.chosen, 'simulation', qa);
    assert.ok(r.classes.has('entry-simulation'), qa);
    assert.ok(!r.classes.has('entry-observation'), qa);
    assert.deepEqual(r.calls.recorder, ['simulation'], qa);
    assert.equal(r.calls.ephemeris, 1, `${qa}: QA ephemeris start preserved`);
    assert.deepEqual(r.calls.queues, ['qa'], qa);
    assert.equal(r.calls.gate.length, 0, `${qa}: QA skips gate, not identity`);
    r.window.UniverseEntry.choose('observation');
    assert.equal(r.window.UniverseEntry.chosen, 'simulation', `${qa}: later choose(other) refused`);
  }
});

test('89A QA param pins choose(lock): observation.html never boots Simulation', () => {
  for (const qa of ['surfaceqa', 'farqa']) { /* deep-local-117 launch/destination QA are Simulation-only */
    const r = runEntry({ lock: 'observation', search: `?${qa}=1&resume=simulation`, pending: 'simulation' });
    assert.equal(r.window.UniverseEntry.chosen, 'observation', qa);
    assert.ok(r.classes.has('entry-observation'), qa);
    assert.deepEqual(r.calls.recorder, ['observation'], qa);
    r.fireTimers();
    assert.equal(r.window.UniverseEntry.chosen, 'observation', `${qa}: resume=simulation refused`);
  }
});

test('89A missing/unknown lock fails closed even with QA params', () => {
  for (const lock of [undefined, null, '', 'both', 'Simulation']) {
    const r = runEntry({ lock, search: '?launchqa=1', pending: 'simulation' });
    assert.equal(r.window.UniverseEntry.chosen, null, String(lock));
    assert.equal(r.calls.watchFail.length, 1, String(lock));
    assert.equal(r.calls.ephemeris, 0, String(lock));
    assert.deepEqual(r.calls.queues, [], String(lock));
    assert.deepEqual(r.calls.recorder, [], String(lock));
    r.fireTimers();
    assert.equal(r.window.UniverseEntry.chosen, null, String(lock));
  }
});

test('89A normal locked boot unchanged; mismatched resume cannot override', () => {
  const sim = runEntry({ lock: 'simulation', search: '?resume=observation', pending: 'simulation' });
  sim.fireTimers();
  assert.equal(sim.window.UniverseEntry.chosen, 'simulation');
  assert.ok(sim.calls.gate.length >= 1, 'normal Simulation entry still goes through the gate');

  const obs = runEntry({ lock: 'observation', search: '?fresh=1&resume=simulation', pending: 'observation' });
  obs.fireTimers();
  assert.equal(obs.window.UniverseEntry.chosen, 'observation',
    'module-recovery resume=simulation on the Observation page is refused by the lock');
});

test('89A picker never forwards a resume param naming the other world', () => {
  assert.match(picker, /PICKER_PARAMS/); /* deep-local-117 allowlist: resume only simulation */
  assert.match(picker, /target==='simulation'&&incoming\.get\('resume'\)==='simulation'/);
});

/* ---------- (2) per-world storage keys ---------- */

function fakeStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
const legacyRecord = (currentMode, prevMode) => JSON.stringify({ version: 1,
  current: currentMode && { mode: currentMode, startedWall: 1, cleanExit: false,
    events: [{ t: 0, wall: 1, type: 'session', data: null }], lastState: null, dropped: 0 },
  previousUnclean: prevMode && { mode: prevMode, startedWall: 1, cleanExit: false,
    events: [{ t: 0, wall: 1, type: 'session', data: null }], lastState: null, dropped: 0 } });

test('89A recorder keys are per-world; neither world writes the shared/other key', () => {
  assert.equal(Recorder.storageKeyFor('simulation'), 'universe.flightRecorder.v1.simulation');
  assert.equal(Recorder.storageKeyFor('observation'), 'universe.flightRecorder.v1.observation');
  assert.equal(Recorder.storageKeyFor('both'), null);
  const st = fakeStorage();
  const sim = Recorder.createFlightRecorder({ storage: st, world: 'simulation' });
  assert.equal(sim.start('observation', {}), null, 'sim recorder refuses an Observation session');
  sim.start('simulation', {}); sim.flush();
  const obs = Recorder.createFlightRecorder({ storage: st, world: 'observation' });
  obs.start('observation', {}); obs.flush();
  assert.ok(st.map.has('universe.flightRecorder.v1.simulation'));
  assert.ok(st.map.has('universe.flightRecorder.v1.observation'));
  assert.ok(!st.map.has(Recorder.STORAGE_KEY), 'legacy shared key never written');
  /* Entering Observation did not destroy the Simulation log. */
  const simAgain = Recorder.createFlightRecorder({ storage: st, world: 'simulation' });
  assert.equal(simAgain.previousUnclean().mode, 'simulation');
  assert.equal(simAgain.report().storageKey, 'universe.flightRecorder.v1.simulation');
  assert.equal(simAgain.report().world, 'simulation');
});

test('89A recorder legacy migration adopts only own-world sessions, legacy untouched', () => {
  const legacy = legacyRecord('simulation', 'observation');
  const st = fakeStorage({ [Recorder.STORAGE_KEY]: legacy });
  const sim = Recorder.createFlightRecorder({ storage: st, world: 'simulation' });
  assert.equal(sim.previousUnclean().mode, 'simulation', 'own legacy session adopted as evidence');
  sim.start('simulation', {}); sim.flush();
  assert.equal(st.map.get(Recorder.STORAGE_KEY), legacy,
    'legacy record left in place for the other world');
  const obs = Recorder.createFlightRecorder({ storage: st, world: 'observation' });
  assert.equal(obs.previousUnclean().mode, 'observation',
    'Observation adopts its own legacy session, not the Simulation one');
  /* Own key present: legacy is never read again. */
  const st2 = fakeStorage({ [Recorder.STORAGE_KEY]: legacyRecord('observation', null),
    'universe.flightRecorder.v1.simulation': legacyRecord('simulation', null) });
  const sim2 = Recorder.createFlightRecorder({ storage: st2, world: 'simulation' });
  assert.equal(sim2.previousUnclean().mode, 'simulation');
  /* Corrupt legacy: honest fresh start, no crash. */
  const sim3 = Recorder.createFlightRecorder({
    storage: fakeStorage({ [Recorder.STORAGE_KEY]: 'not json' }), world: 'simulation' });
  assert.equal(sim3.previousUnclean(), null);
  assert.equal(sim3.report().corruptSnapshotsDiscarded, 1);
});

function runSettings(lock, seed) {
  const start = app.indexOf('var SETTINGS={');
  const end = app.indexOf('/*@/world*/', app.indexOf('function saveSettings()', start));
  assert.ok(start > 0 && end > start, 'settings block found');
  const st = fakeStorage(seed);
  const sandbox = {
    window: { __UNIVERSE_ENTRY_LOCK: lock, matchMedia: () => ({ matches: false }) },
    document: { body: { classList: { toggle: () => {} } } },
    location: { search: '' },
    localStorage: st,
    URLSearchParams,
  };
  vm.runInNewContext(app.slice(start, end) +
    '\nglobalThis.__out={SETTINGS,SETTINGS_KEY,saveSettings};', sandbox);
  return { ...sandbox.__out, st };
}

test('89A settings keys are per-world; legacy is Observation-only read-fallback', () => {
  const legacy = JSON.stringify({ quality: 'performance', pixelCap: 1, reducedMotion: true });
  const sim = runSettings('simulation', { 'universe.settings.v1': legacy });
  assert.equal(sim.SETTINGS_KEY, 'universe.settings.v1.simulation');
  assert.equal(sim.SETTINGS.quality, 'auto', 'Simulation ignores Observation-written legacy settings');
  assert.equal(sim.SETTINGS.pixelCap, 2);

  const simOwn = runSettings('simulation',
    { 'universe.settings.v1.simulation': JSON.stringify({ quality: 'balanced' }) });
  assert.equal(simOwn.SETTINGS.quality, 'balanced', 'own-world settings still load');

  const obs = runSettings('observation', { 'universe.settings.v1': legacy });
  assert.equal(obs.SETTINGS_KEY, 'universe.settings.v1.observation');
  assert.equal(obs.SETTINGS.quality, 'performance', 'Observation migrates its legacy settings');
  obs.saveSettings();
  assert.ok(obs.st.map.has('universe.settings.v1.observation'), 'first save migrates to own key');
  assert.equal(obs.st.map.get('universe.settings.v1'), legacy, 'legacy record untouched');

  const noLock = runSettings(undefined, { 'universe.settings.v1': legacy });
  assert.equal(noLock.SETTINGS_KEY, null);
  assert.equal(noLock.SETTINGS.quality, 'auto', 'no lock: defaults, nothing read');
  noLock.saveSettings();
  assert.deepEqual([...noLock.st.map.keys()], ['universe.settings.v1'],
    'no lock: nothing written');
});

/* ---------- (3) destination-select stop/preset guards ---------- */

function runDestHandler({ transfer, value = 'moon', startResult = true }) {
  const start = app.indexOf("lcBind('lcMissionDestination','onchange',function(){");
  const end = app.indexOf('prebuildDestinationAtPadIdle();});', start);
  assert.ok(start > 0 && end > start, 'destination handler found');
  const body = app.slice(start, end);
  assert.ok(!body.includes('.stop=null'), 'handler never clears the stop pin');
  const calls = { start: [], preset: 0, reserve: 0, msgs: [] };
  const sandbox = {
    S: { flight: { physicalTransfer: transfer, launchActive: false } },
    launchState: { missionDestination: 'earth', t: 700, done: true },
    lcSetMsg: m => calls.msgs.push(m),
    lcFuelPlanSync: () => {},
    lcMoonPresetIfUntouched: () => { calls.preset++; return false; },
    lcReserveDefaultCorrection: () => { calls.reserve++; return false; },
    startPhysicalTransfer: to => { calls.start.push(to); return startResult; },
    prebuildDestinationAtPadIdle: () => {},
    lcBind: (id, evt, fn) => { sandbox.__handler = fn; },
  };
  vm.runInNewContext(body + 'prebuildDestinationAtPadIdle();});', sandbox);
  const el = { value, selectedIndex: 1,
    options: [{ textContent: 'Earth orbit' }, { textContent: 'Moon orbit' }] };
  sandbox.__handler.call(el);
  return { el, calls, sandbox };
}
const flownTransfer = over => ({ fromLaunch: true, to: 'earth', requestedDestination: 'earth',
  stop: null, state: { propulsion: { guidancePhase: 'parking', fuelKg: 9000 } }, ...over });

test('89A destination pick while stopped: pin preserved, no resurrection, select reverts', () => {
  const tf = flownTransfer({ stop: 'Surface impact · 12.0 m/s', _stopLocal: [1, 2, 3] });
  const r = runDestHandler({ transfer: tf });
  assert.equal(tf.stop, 'Surface impact · 12.0 m/s');
  assert.deepEqual(tf._stopLocal, [1, 2, 3]);
  assert.deepEqual(r.calls.start, [], 'startPhysicalTransfer never called');
  assert.equal(r.el.value, 'earth', 'select reverts to flown destination');
  assert.equal(r.calls.preset, 0, 'no Moon preset rewrite while stopped');
  assert.equal(r.calls.reserve, 0, 'no reserve correction while stopped');
  assert.match(r.calls.msgs[0], /flight stopped/);
  assert.equal(r.sandbox.launchState.missionDestination, 'earth');
});

test('89A destination pick unpowered or refused: honest refusal, select reverts', () => {
  const unpowered = flownTransfer({ state: {} });
  const r1 = runDestHandler({ transfer: unpowered });
  assert.deepEqual(r1.calls.start, []);
  assert.equal(r1.el.value, 'earth');
  assert.match(r1.calls.msgs[0], /no powered maneuver/);

  const r2 = runDestHandler({ transfer: flownTransfer(), startResult: false });
  assert.deepEqual(r2.calls.start, ['moon']);
  assert.equal(r2.el.value, 'earth', 'refused retarget does not claim armed');
  assert.match(r2.calls.msgs[0], /unavailable in current flight state/);
  assert.equal(r2.calls.preset, 0);
});

test('89A destination pick in powered flight still acts; pad pick still presets', () => {
  const r = runDestHandler({ transfer: flownTransfer() });
  assert.deepEqual(r.calls.start, ['moon'], 'deep-local-47 pick-in-orbit preserved');
  assert.equal(r.el.value, 'moon');
  assert.match(r.calls.msgs[0], /Destination armed: moon/);
  assert.equal(r.calls.preset, 0, 'preset never runs with a transfer present');

  const pad = runDestHandler({ transfer: null });
  assert.deepEqual(pad.calls.start, []);
  assert.equal(pad.calls.preset, 1, 'pad Moon preset path preserved');
  assert.equal(pad.calls.reserve, 1);
  assert.equal(pad.sandbox.launchState.missionDestination, 'moon');
});

test('89A stop pin is absolute in startPhysicalTransfer; preset/reserve are pad-only', () => {
  assert.match(app, /if\(S\.flight\.physicalTransfer\?\.stop&&!opts\.launchHandoff\)return false;/,
    'stop refusal no longer propulsion-gated');
  const preset = app.slice(app.indexOf('function lcMoonPresetIfUntouched(){'));
  assert.match(preset.slice(0, 600),
    /if\(typeof S\.flight\.physicalTransfer!=='undefined'&&S\.flight\.physicalTransfer\)return false;/,
    'Moon preset refuses with any transfer (orbit/stopped), not only ascent');
  const reserve = app.slice(app.indexOf('function lcReserveDefaultCorrection(plan){'));
  assert.match(reserve.slice(0, 500),
    /if\(typeof S\.flight\.physicalTransfer!=='undefined'&&S\.flight\.physicalTransfer\)return false;/,
    'reserve correction refuses with any transfer');
  assert.match(app, /if\(!f\?\.state\.propulsion\|\|f\.stop\)\{document\.getElementById\('simDestChooser'\)\?\.remove\(\);return false;\}/,
    'stale sim chooser removed when stopped/unpowered');
  /* Observation picker still cannot leak into Simulation. */
  assert.match(app, /openDestinationPicker=function\(from\)\{if\(typeof S\.flight\.physicalTransfer!=='undefined'&&S\.flight\.physicalTransfer\?\.state\.propulsion&&!S\.flight\.physicalTransfer\.stop\)return openSimDestinationChooser\(\);return false\}/,
    'Simulation stub: powered chooser only, otherwise false');
});
