/* root277 CONTACT/FLOAT/WATER (local only, headless;
 * SwiftShader/headless numbers only, no iPhone claim).
 *
 * Faults (root276 splash proof, deep-local-275): contact
 * 7.71 m/s, floating=false, water=false, label
 * 'water/land unverified', canopyCollapse 1.
 *
 * Diagnosis, three roots:
 * (1) Descent speed: mains beta ~2.8-3.5 kg/m2 makes drag
 *     stiff (timescale ~0.33 s); the gravity/drag operator
 *     split at dt=0.5 s inflated terminal descent 6.5%
 *     (9,500 kg flown 7.12 vs analytic
 *     sqrt(2mg/(rho0*CdA))=6.69 m/s). Canopy cadence is
 *     now 0.1 s in guidance and the lab solver.
 * (2) Entry mass: the committed-entry vent fired only
 *     above the 14,561 kg parachute-envelope trigger, so a
 *     nominal Earth return kept 2,344 kg residual aboard,
 *     entered at 11,844 kg, mains terminal ~7.47 m/s
 *     analytic. It now sheds to the 1,500 kg reserve on
 *     committed entry (vent-hold still opts out, physics
 *     decides); entry ~10.9 t, contact ~7.17 m/s headless.
 * (3) Water/float: app classified water by bilinear DEM
 *     elevation === 0; coastal ocean bilinear mixes land
 *     nodes (28.6,-80.2 sampled +9.0 m) and classified
 *     land, so water=false and components latched
 *     floating=false. Classification is now by nearest
 *     DEM node (UniverseRealism.surfaceClass); the label
 *     names ocean splashdown / land contact, unverified
 *     only when the class is unknown. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-guidance.js');
await import('../universe-realism.js');
const P = globalThis.UniversePhysics, Re = P.bodies.earth[0];
const Realism = globalThis.UniverseRealism;
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: P.bodies.earth[1], radius: Re, pole: [0, 0, 1],
  omega: [0, 0, 7.2921159e-5] };
const moon = { id: 'moon', p: [3.84e8, 0, 0], v: [0, 1022, 0],
  mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
const sun = { id: 'sun', p: [1.496e11, 0, 0], v: [0, 0, 0],
  mu: 1.327e20, radius: 6.9634e8 };
const analytic = m => Math.sqrt(2 * m * 9.80665 / (1.225 * 3400));

test('root277 canopy cadence 0.1 s, capsule entry stays 0.5 s', () => {
  assert.equal(P.entryStepCapS({ phase: 'parking', canopy: true }), 0.1);
  assert.equal(P.entryStepCapS({ phase: 'earth-entry', altM: 80000 }), 0.5);
});

function descentUnderMains(fuelKg) {
  const r = Re + 1829;
  const s = P.start([r, 0, 0], [-50, 7.2921159e-5 * r, 0]);
  s.propulsion = { dryKg: 10487, fuelKg, ispS: 300, thrustN: 1600,
    destinationId: 'earth', spacecraft: 'crew-dragon', shieldId: 'leo',
    heatShield: 'leo', guidancePhase: 'earth-entry', returnToEarth: true };
  P.beginEarthReturn(s, 1, 'leo');
  const rv = s.returnVehicle;
  rv.trunkJettisoned = true; rv.phase = 'main'; rv.phaseTime = 60;
  rv.massKg = 9500 + fuelKg;
  for (let t = 0; t < 600; t += 0.5) {
    P.step(s, 0.5, { p: [0, 0, 0], v: [0, 0, 0] },
      [earth, moon, sun], 9.81, 30000);
    if (rv.surfaceContact) return { s, rv };
  }
  throw new Error('no contact');
}

test('root277 mains descent matches analytic terminal speed', () => {
  for (const fuelKg of [0, 1500]) {
    const { rv } = descentUnderMains(fuelKg);
    const want = analytic(9500 + fuelKg);
    assert.ok(Math.abs(rv.contactSpeedMps - want) < 0.05,
      'mass ' + (9500 + fuelKg) + ' contact ' +
      rv.contactSpeedMps.toFixed(3) + ' vs analytic ' + want.toFixed(3));
    assert.equal(rv.waterContact, true);
  }
});

test('root277 vent plan sheds residual to reserve, envelope named', () => {
  const mk = fuelKg => {
    const s = P.start([Re + 197000, 0, 0], [0, 7800, 0]);
    s.propulsion = { dryKg: 10487, fuelKg, ispS: 300, thrustN: 1600,
      spacecraft: 'crew-dragon', shieldId: 'leo' };
    P.beginEarthReturn(s, 1, 'leo');
    return s;
  };
  const nominal = P.entryVentPlan(mk(2344));
  assert.equal(nominal.ventKg, 844);
  assert.equal(nominal.overEnvelope, false);
  assert.equal(nominal.targetEntryMassKg, 11000);
  const heavy = P.entryVentPlan(mk(7000));
  assert.equal(heavy.overEnvelope, true);
  assert.equal(heavy.ventKg, 5500);
  assert.equal(P.entryVentPlan(mk(1200)).ventKg, 0);
});

test('root277 full Earth return: contact, water, float, collapse', () => {
  const a = Math.PI, r = Re + 197000,
    vc = Math.sqrt(P.bodies.earth[1] / r);
  const s = P.start([r * Math.cos(a), r * Math.sin(a), 0],
    [-vc * Math.sin(a), vc * Math.cos(a), 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 2562, ispS: 300,
    thrustN: 1600, destinationId: 'earth', spacecraft: 'crew-dragon',
    shieldId: 'leo', heatShield: 'leo',
    guidancePhase: 'return-deorbit', returnToEarth: true };
  P.beginEarthReturn(s, 1, 'leo');
  s.air = { id: 'earth', h: 197000, relative: s.v.slice(),
    up: [Math.cos(a), Math.sin(a), 0], speed: vc };
  const rv = s.returnVehicle;
  let contacted = false;
  for (let t = 0; t < 20000 && !contacted; t += 5) {
    P.step(s, 5, { p: [0, 0, 0], v: [0, 0, 0] },
      [earth, moon, sun], 9.81, 30000);
    contacted = !!rv.surfaceContact;
  }
  assert.ok(contacted, 'surface contact latched');
  assert.ok(rv.contactSpeedMps < 7.3,
    'contact speed ' + rv.contactSpeedMps.toFixed(3) +
    ' (was 7.85 headless / 7.71 browser at root276)');
  assert.ok(s.propulsion.fuelKg <= 1500,
    'residual shed to reserve, fuel ' + s.propulsion.fuelKg.toFixed(0));
  assert.equal(rv.waterContact, true);
  assert.equal(rv.floating, true);
  for (let i = 0; i < 12; i++)
    P.step(s, 5, { p: [0, 0, 0], v: [0, 0, 0] },
      [earth, moon, sun], 9.81, 30000);
  assert.equal(rv.floating, true, 'float latch holds');
  assert.ok(rv.canopyCollapse > 0.99,
    'canopy collapsed ' + rv.canopyCollapse);
  assert.ok(rv.canopy.lineSlack > 0.99,
    'lines slack ' + rv.canopy.lineSlack);
  assert.equal(rv.canopy.floating, true);
});

test('root277 DEM surface class: ocean, coastal ocean, land, unknown', () => {
  const dem = JSON.parse(fs.readFileSync(
    new URL('../assets/terrain/earth-global.json', import.meta.url),
    'utf8'));
  const pacific = Realism.surfaceClass(dem, 0, -150);
  assert.equal(pacific.kind, 'water');
  assert.equal(pacific.water, true);
  /* Coastal Atlantic: bilinear elevation +9 m (old rule:
   * land), nearest node ocean. */
  const coastal = Realism.surfaceClass(dem, 28.6, -80.2);
  assert.ok(coastal.elevationM > 0,
    'bilinear mixes land nodes: ' + coastal.elevationM);
  assert.equal(coastal.nodeElevationM, 0);
  assert.equal(coastal.kind, 'water');
  const kansas = Realism.surfaceClass(dem, 39, -98);
  assert.equal(kansas.kind, 'land');
  assert.equal(kansas.water, false);
  assert.equal(Realism.surfaceClass(null, 0, -150).kind, 'unknown');
  assert.equal(Realism.surfaceClass(dem, NaN, 0).kind, 'unknown');
});

test('root277 app contact wiring uses surface class + honest label', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /UniverseRealism\.surfaceClass\(f\.contactDem,c\.lat,c\.lon\)/);
  assert.match(app, /_rv\.waterContact=!!\(low&&_surfClass&&_surfClass\.water\)/);
  assert.match(app, /ocean splashdown \(DEM water cell\)/);
  assert.match(app, /land contact \(DEM land cell\)/);
});
