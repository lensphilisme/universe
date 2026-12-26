/* deep-local-98 flight audit gaps (local only, headless; owner
 * device verdict governs). Reproduced before fixing:
 *  - Falcon: wrapPi(Infinity) hung forever (reachable via a manual
 *    pitch of 1e999 from the numeric input); createMission options
 *    were unsanitised (dt NaN -> t NaN, step(Infinity) -> t
 *    Infinity); runMission maxSteps Infinity / script unbounded;
 *    pitchProgrammeDeg(NaN) returned the 80 deg maximum,
 *    throttleBucket/merlinAt/heat-flux/reserve helpers returned
 *    NaN into guidance.
 *  - Launch-cam: NaN direction/base returned NaN yaw/pitch into
 *    the handoff camera orbit; observerLookDirInto wrote NaN for
 *    Infinity yaw (transport form already guarded).
 *  - Ephemeris: NaN epoch returned a NaN state instead of null,
 *    defeating the calculated fallback; duplicate-epoch rows
 *    divided by zero; manifest fetch queues unbounded and file
 *    fields unchecked; inherited keys ('constructor') resolved.
 *  - Observation transit: maxIterations/segments unbounded;
 *    a plan with control points but NaN start slipped through.
 *  - Heavy: duplicate core ids inflated totalMerlinPlumes
 *    (100 centre copies read 900); Infinity flown mass printed
 *    'Infinity kg' in the lift warning.
 * Finite goldens bit-identical; owner preset exact clean;
 * stamp stays deep-local-97, worlds not regenerated. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
globalThis.window = globalThis;
require('../universe-physics.js');
require('../universe-draco.js');
const Falcon = require('../universe-falcon.js');
const Heavy = require('../universe-heavy.js');
const Vehicles = require('../universe-vehicles.js');
const Walk = require('../universe-walkthrough.js');
require('../universe-launch-cam.js');
require('../universe-ephemeris.js');
require('../universe-observation.js');
const LC = globalThis.UniverseLaunchCam;
const Eph = globalThis.UniverseEphemeris;
const Obs = globalThis.UniverseObservation;

test('98 owner preset exact and clean, stamp deep-local-98', () => {
  const plan = Vehicles.plan(1683, 12519, 'moon', 'lunar', 'crew-dragon'); /* integrate231: 219 upper-stage TLI preset */
  assert.equal(plan.capsuleKg, 12519);
  assert.equal(plan.kitKg, 1683);
  assert.equal(plan.onboardKg, 2562);
  assert.equal(plan.fuelKg, 4245);
  assert.equal(plan.flownMassKg, 14732);
  const s = Walk.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 4245, onboard: 2562, kit: 1683,
    dv: 3787, req: 3132, reqKg: 17355, flown: 14732,
    vehicle: 'falcon-heavy', reserveT: 18, targetAltKm: 200 });
  assert.equal(s.warn, false, s.line);
  assert.match(read('tools/shell.html'), /2026-12-26-deep-local-229/);
  const sim = JSON.parse(read('simulation/manifest.json'));
  const obs = JSON.parse(read('observation/manifest.json'));
  assert.ok(sim.excludeScripts.includes('universe-observation.js'));
  assert.ok(obs.excludeScripts.includes('universe-falcon.js'));
  assert.ok(obs.excludeScripts.includes('universe-heavy.js'));
});

test('98 falcon: non-finite manual pitch no longer hangs', () => {
  const m = Falcon.createMission({ guidance: 'manual',
    manualPitchDeg: Infinity, manualThrottle: 1 });
  for (let i = 0; i < 200; i++) m.step(0.1);
  assert.equal(m.snapshot().phase, 'ascent-s1');
  assert.ok(Number.isFinite(m.t));
});

test('98 falcon: dt sanitation and bounded runMission', () => {
  assert.equal(Falcon.createMission({ dt: NaN }).step().t, 0.1);
  const m = Falcon.createMission({});
  assert.ok(Number.isFinite(m.step(Infinity).t));
  assert.ok(m.step(Infinity).t <= 15);
  const r = Falcon.runMission({ dt: 0, maxSteps: Infinity,
    script: Array.from({ length: 50000 }, () => null) });
  assert.ok(Number.isFinite(r.steps) && r.steps <= 400000);
});

test('98 falcon: pure helpers fail finite, not NaN/max', () => {
  assert.equal(Falcon.pitchProgrammeDeg(NaN), 0);
  assert.ok(Number.isFinite(Falcon.throttleBucket(NaN, 0, 0)));
  assert.ok(Number.isFinite(Falcon.boosterHeatFlux(NaN, 100, 0)));
  assert.equal(Falcon.boosterLandingReserveKg(NaN), 0);
  assert.ok(Number.isFinite(Falcon.centreThrottleFactorForReserve(NaN)));
  const dv = Falcon.deltaVFromSnapshot({ dragonMassKg: NaN,
    propellant: { stage1Kg: 100000, stage2Kg: 50000 } });
  for (const v of Object.values(dv)) {
    if (typeof v === 'number') assert.ok(Number.isFinite(v));
  }
  assert.equal(Falcon.deltaVRequiredFromSnapshot(
    { targetAltitudeM: NaN }), null);
});

test('98 launch-cam: NaN direction keeps a finite camera', () => {
  assert.deepEqual(LC.orbitFromDirection([NaN, 0, 0], [0, 0, -1]),
    { yaw: 0, pitch: 0 });
  const out = [9, 9, 9];
  LC.observerLookDirInto([0, 0, -1], [0, 1, 0], Infinity, NaN, out);
  assert.ok(out.every(Number.isFinite));
  const look = LC.lookFromDirection([NaN, 0, 0], [0, 0, -1], [0, 1, 0]);
  assert.ok(Number.isFinite(look.yaw) && Number.isFinite(look.pitch));
});

test('98 ephemeris: NaN epoch is null, inherited keys null', () => {
  assert.ok(Number.isNaN(Eph.ttMinusClockSec(NaN)));
  assert.equal(Eph.get('earth', NaN), null);
  assert.equal(Eph.getState('constructor', 0), null);
  assert.equal(Eph.centerOffset('constructor', 0), null);
  assert.equal(Eph.flattenRows(
    [[1, 0, 0, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0, 0]]), null);
  assert.ok(Eph.flattenRows(
    [[1, 0, 0, 0, 0, 0, 0], [2, 1, 0, 0, 0, 0, 0]]));
  assert.equal(Eph.keplerArc([7000, 0, 0], [0, 7.5, 0], NaN, 60), null);
});

test('98 observation: iteration/segment bounds, golden intact', () => {
  assert.throws(() => Obs.sampleTransit(
    { startKm: [0, 0, 0], arrivalKm: [100, 0, 0] }, 1000000),
    /segments/);
  assert.deepEqual(
    Obs.sampleTransit({ startKm: [0, 0, 0], arrivalKm: [100, 0, 0] }, 4),
    [[0, 0, 0], [21.8125, 3.8249999999999997, 0], [50, 5.1, 0],
     [78.1875, 3.8249999999999997, 0], [100, 0, 0]]);
  assert.throws(() => Obs.predictiveIntercept({
    startKm: [0, 0, 0], epochMs: 0, durationMs: 1000,
    targetAt: (t) => [100 + t / 1000, 0, 0],
    arrivalOffsetKm: [-10, 0, 0], maxIterations: 1e12 }),
    /maxIterations/);
});

test('98 heavy: duplicate cores, lift warning, owner golden', () => {
  const plan = Heavy.plumePlan({ cores: [
    { id: 'centre', enginesLit: 9, throttle: 1, altitude: 100, speedRel: 200 },
    { id: 'side-left', enginesLit: 9, throttle: 0.9 }] });
  assert.equal(plan.totalMerlinPlumes, 18);
  assert.equal(plan.cores.centre.altitudeM, 100);
  assert.equal(Heavy.plumePlan({ cores: Array.from({ length: 100 },
    () => ({ id: 'centre', enginesLit: 9, throttle: 1 })) })
    .totalMerlinPlumes, 9);
  assert.deepEqual(Heavy.liftWarning({ vehicle: 'falcon-heavy',
    flownMassKg: 37987, kitKg: 24938 }), { warn: false, text:
    'capsule mass flown 37,987 kg including declared kit; Heavy lifts ' +
    'this mass to parking orbit in the model at Reserve 30 t/core ' +
    '(the 37,987 kg flown round-trip Moon ship reaches orbit)' });
  const bad = Heavy.liftWarning({ vehicle: 'falcon-heavy',
    flownMassKg: Infinity, kitKg: 24938 });
  assert.equal(bad.warn, true);
  assert.ok(!/Infinity/.test(bad.text));
  const pad = Heavy.padSitePositions({ x: NaN, y: 0, z: 0 }, { x: 1, z: 0 });
  assert.ok(Number.isFinite(pad['LZ-1'].x));
});
