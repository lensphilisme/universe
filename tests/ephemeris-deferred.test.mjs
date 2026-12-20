/* Batch 4 (plan 3.2): ephemeris/SPICE loading is deferred past the entry
 * choice. universe-ephemeris.js must fetch nothing at script-eval; the
 * 25.6 MiB of caches load only from start() — triggered by the entry
 * picker (either mode), by QA paths that skip the picker, or by pin()
 * when a physical flight begins. Pin snapshot semantics are unchanged. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

// Constant-position rows: get(key, 0) must return [100, 300, -200]
// (scene axes [x, z_ecl, -y_ecl]).
const ROWS = [[2440587.5, 100, 200, 300, 0, 0, 0], [2440588.5, 100, 200, 300, 0, 0, 0]];
// Linear-motion rows for the Hermite midpoint check (1 km/s along x).
const LINEAR = [[2440587.5, 0, 0, 0, 1, 0, 0], [2440588.5, 86400, 0, 0, 1, 0, 0]];

// get() at ms=0 lands TT-UTC(1970) ~ 40.2 s into the first interval
// (polish17 leap-table conversion; it was a fixed 69.184 s), so
// constant rows come back within float noise of [100, 300, -200],
// not bit-exact.
function nearVec(actual, expected, msg) {
  assert.ok(actual, msg);
  expected.forEach((v, i) =>
    assert.ok(Math.abs(actual[i] - v) < 1e-6, `${msg} [${i}] ${actual[i]} !~= ${v}`));
}

function loadModule(routes, windowExtra = {}) {
  const calls = [];
  const fetchMock = async (path) => {
    calls.push(String(path));
    const route = routes[String(path)];
    if (route === undefined) return { ok: false, json: async () => ({}) };
    if (route instanceof Error) throw route;
    return { ok: true, json: async () => route };
  };
  const window = { ...windowExtra };
  const sandbox = { window, fetch: fetchMock, console, setTimeout, clearTimeout, MessageChannel };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'universe-ephemeris.js' });
  return { E: window.UniverseEphemeris, calls, window };
}

function fullRoutes() {
  return {
    'assets/data/spice/manifest.json': { bodies: {
      'spice-moon': { file: 'spice-moon.json' },
      'spice-earth': { file: 'spice-earth.json' },
    } },
    'assets/data/spice/spice-moon.json': { rows: ROWS },
    'assets/data/spice/spice-earth.json': { rows: LINEAR },
    'assets/data/ephemeris/manifest.json': {
      io: { file: 'io.json' }, europa: { file: 'europa.json' },
    },
    'assets/data/ephemeris/io.json': { rows: ROWS },
    'assets/data/ephemeris/europa.json': { rows: ROWS },
    'assets/data/ephemeris/voyager-manifest.json': {
      voyager1: { file: 'voyager1.json' }, voyager2: { file: 'voyager2.json' },
    },
    'assets/data/ephemeris/voyager1.json': { center: 10, rows: ROWS },
    'assets/data/ephemeris/voyager2.json': { center: 10, rows: ROWS },
  };
}

test('deferred: zero fetches at script-eval, reads do not trigger loading', () => {
  const { E, calls } = loadModule(fullRoutes());
  assert.equal(calls.length, 0, 'no fetch before start()');
  assert.equal(E.started(), false);
  assert.deepEqual({ ...E.report() }, {
    started: false, settled: false, legacyBodies: 0, voyagerBodies: 0,
    spiceBodies: 0, source: 'calculated / available cache', pinned: false,
  });
  // The observatory renders behind the picker and calls get() constantly;
  // reads must stay on the calculated fallback, never start the download.
  assert.equal(E.get('spice-moon', 0), null);
  assert.equal(E.get('io', 0), null);
  assert.equal(E.loaded(), 0);
  assert.equal(E.voyagerLoaded(), 0);
  assert.equal(E.spiceLoaded(), 0);
  assert.equal(E.spiceSource(), null);
  assert.equal(E.pinnedInfo(), null);
  assert.equal(calls.length, 0, 'get()/counts/report() never trigger a fetch');
});

test('deferred: start() loads SPICE first, then legacy and Voyager, idempotently', async () => {
  const { E, calls } = loadModule(fullRoutes());
  const first = E.start();
  assert.equal(E.started(), true);
  assert.equal(calls[0], 'assets/data/spice/manifest.json',
    'SPICE (the primary source) is initiated first');
  /* Polish23: caches sequence one at a time — legacy/Voyager do
   * not initiate until SPICE has landed (was all three parallel). */
  assert.ok(!calls.includes('assets/data/ephemeris/manifest.json'),
    'legacy held until SPICE lands');
  assert.ok(!calls.includes('assets/data/ephemeris/voyager-manifest.json'),
    'Voyager held until legacy lands');

  const report = await first;
  assert.deepEqual({ ...report }, {
    started: true, settled: true, legacyBodies: 2, voyagerBodies: 2,
    spiceBodies: 2, source: 'SPICE', pinned: false,
  });
  assert.equal(E.loaded(), 2);
  assert.equal(E.voyagerLoaded(), 2);
  assert.equal(E.spiceLoaded(), 2);
  assert.ok(E.spiceSource(), 'SPICE source manifest retained');
  const order = ['assets/data/spice/manifest.json',
    'assets/data/ephemeris/manifest.json',
    'assets/data/ephemeris/voyager-manifest.json'].map((u) => calls.indexOf(u));
  assert.ok(order[0] < order[1] && order[1] < order[2],
    'manifest initiation order SPICE -> legacy -> Voyager: ' + order);

  // Interpolation works once loaded, for every cache.
  nearVec(E.get('spice-moon', 0), [100, 300, -200], 'spice-moon');
  nearVec(E.get('io', 0), [100, 300, -200], 'io');
  nearVec(E.get('voyager1', 0), [100, 300, -200], 'voyager1');
  // Hermite midpoint of the linear rows: t=0.5 day at 1 km/s -> x=43200 km.
  // (ms chosen so the UTC->TDB offset lands exactly mid-interval;
  // polish17: the offset is the leap-table TT-UTC at that epoch,
  // ~40.2 s in 1970, not the fixed 69.184 s of the 2017+ era.)
  const ttOff = ms => E.ttMinusClockSec((ms - Date.UTC(2000, 0, 1, 12)) / 86400000) * 1000;
  const midMs = 43200000 - ttOff(43200000 - ttOff(43200000)); /* iterate: DeltaT varies with epoch */
  const mid = E.get('spice-earth', midMs);
  assert.ok(Math.abs(mid[0] - 43200) < 1e-6, `midpoint x ${mid[0]}`);
  assert.ok(Math.abs(mid[1]) < 1e-9 && Math.abs(mid[2]) < 1e-9, 'midpoint stays on axis');

  // Idempotent: same promise, no second round of fetches.
  const callCount = calls.length;
  assert.equal(E.start(), first, 'second start() returns the same promise');
  await E.start();
  assert.equal(calls.length, callCount, 'second start() fetches nothing more');
});

test('deferred: pin() before load snapshots the calculated source and starts loading behind it', async () => {
  const { E, calls } = loadModule(fullRoutes());
  const pinned = E.pin();
  assert.equal(pinned.spiceBodies, 0, 'pinned empty before any load');
  assert.equal(pinned.cachedBodies, 0);
  assert.equal(pinned.source, 'calculated / available cache snapshot');
  assert.ok(calls.length > 0, 'pin() (flight start) triggers start()');
  assert.equal(E.started(), true);

  await E.start();
  assert.equal(E.spiceLoaded(), 2, 'caches finished loading behind the flight');
  assert.equal(E.loaded(), 2);
  // ...but nothing leaks into the pinned snapshot mid-flight.
  assert.equal(E.pinnedInfo().spiceBodies, 0);
  assert.equal(E.pinnedInfo().cachedBodies, 0);
  assert.equal(E.get('spice-moon', 0), null, 'pinned flight keeps its coordinate source');
  assert.equal(E.get('io', 0), null);
  assert.equal(E.report().pinned, true);

  E.release();
  assert.equal(E.pinnedInfo(), null);
  nearVec(E.get('spice-moon', 0), [100, 300, -200],
    'after release the loaded caches serve get()');
  const repinned = E.pin();
  assert.equal(repinned.spiceBodies, 2, 'the next flight pins the loaded SPICE cache');
  assert.equal(repinned.cachedBodies, 4, 'legacy + Voyager bodies are in the snapshot');
  assert.equal(repinned.source, 'SPICE snapshot');
  nearVec(E.get('spice-moon', 0), [100, 300, -200], 'spice-moon');
  E.release();
});

test('deferred: cache failures keep their load-issue reporting and start() still resolves', async () => {
  const issues = [];
  const routes = fullRoutes();
  // SPICE manifest gone; one legacy body rejects, the other loads;
  // Voyager manifest gone (silent by design).
  routes['assets/data/spice/manifest.json'] = undefined;
  routes['assets/data/ephemeris/io.json'] = new Error('network down');
  routes['assets/data/ephemeris/voyager-manifest.json'] = undefined;
  const { E } = loadModule(routes, {
    UniverseLoadIssue: (label, fallback) => issues.push([label, fallback]),
  });
  const report = await E.start();
  assert.equal(report.settled, true, 'start() resolves despite cache failures');
  assert.equal(report.spiceBodies, 0);
  assert.equal(report.legacyBodies, 1, 'the surviving legacy body still loads');
  assert.equal(report.voyagerBodies, 0);
  assert.equal(report.source, 'calculated / available cache');
  assert.equal(E.get('spice-moon', 0), null, 'calculated fallback retained');
  nearVec(E.get('europa', 0), [100, 300, -200], 'europa');
  assert.ok(issues.some(([l, f]) => l === 'SPICE cache' && f === 'existing ephemeris retained'),
    'SPICE failure reported as before');
  assert.ok(issues.some(([l, f]) => l === 'Ephemeris cache' && f === 'calculated ephemeris in use'),
    'legacy failure reported as before');
  assert.ok(!issues.some(([l]) => /voyager/i.test(l)), 'Voyager failure stays silent');
});

test('deferred: entry choice and picker-skipping paths trigger start()', () => {
  // Observation starts in choose() immediately. Simulation defers to
  // launch-gate-ready (polish36 entry sequencing: ephemeris must not
  // stack on terrain+model load; pad is interactive before ignition
  // can pin a source) — both choices still get the load.
  const chooseBody = app.match(/function choose\(kind,qa\)\{([\s\S]*?)\n \}/)[1]; /* deep-local-89 choose(kind,qa) */
  assert.match(chooseBody, /window\.UniverseEphemeris\?\.start\?\.\(\)/,
    'choose() triggers ephemeris start for Observation');
  assert.match(chooseBody, /kind==='simulation'\)\{\/\* deep-local-61 Observation DOM absent at build, nothing to detach \*\/window\.__entryLoadsPending=true;try\{controls\.enabled=false;selected=null;following=null;camAnim=null;\}catch\(e\)\{\}/, /* deep-local-49 observer state cleared at Simulation entry; deep-local-101 approach reset excised */
    'Simulation defers ephemeris to gate-ready');
  assert.doesNotMatch(chooseBody, /approachView/);
  assert.match(app, /__entryLoadsPending&&window\.UniverseEntry&&UniverseEntry\.chosen==='simulation'[\s\S]*?UniverseEphemeris\?\.start/,
    'gate-ready starts the deferred Simulation ephemeris');
  // QA/deep-link URLs that remove the picker have already entered.
  assert.match(app, /\['launchqa','surfaceqa','destinationqa','altitudeqa'\][\s\S]*?\['surfaceqa','farqa'\]/, /* deep-local-117 per-world QA entry */
    'picker-skipping QA params are the known capture paths');
  /* deep-local-89 tranche A: QA params pin choose(lock) — ephemeris
     still starts immediately on the QA path (inside choose's qa
     branch), but chosen/body class/recorder are the locked world's;
     a missing/unknown lock fails closed and starts nothing. */
  assert.match(app, /if\(_qaEntry\)\{window\.UniverseEntryWatch\?\.ready\(\);choose\(_lock,true\);return;\}/,
    'QA params choose the locked world, never bypass it');
  assert.match(chooseBody, /if\(qa\)\{[\s\S]*?window\.UniverseEphemeris\?\.start\?\.\(\);window\.__releaseBootQueues\?\.\('qa'\);return;\}/,
    'picker-skipping QA paths trigger ephemeris start');
  assert.match(app, /if\(_lock!=='simulation'&&_lock!=='observation'\)\{[\s\S]*?UniverseEntryWatch\?\.fail\(_lockMsg\)/,
    'no/unknown entry lock fails closed, starts nothing');
  // Telemetry reports the deferred state honestly (not started / 0 bodies
  // before a choice, real counts after).
  assert.match(app, /ephemeris:window\.UniverseEphemeris\?\.report\?\.\(\)\|\|null/,
    'UniverseStatus carries the ephemeris report');
});
