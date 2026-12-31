/* root278 OCEAN TARGET (local only, headless).
 *
 * Fault: root275 daylight wait released onto Baja land
 * (root277 product flight: contact lat 27.477 lon -113.310,
 * floating=false) because only daylight was targeted.
 * Guidance owns no DEM/Earth orientation, so the DEM
 * surface classifier is injected
 * (P.setSplashSurfaceClassifier278); here it is wired to
 * the real earth-global DEM + UniverseRealism.surfaceClass
 * exactly as the integrator must wire it app-side
 * (orient Earth at epoch+splashElapsedS, classify).
 * Headless frame: Earth pole +z, prime meridian +x at
 * elapsed 0, rotating at omega about +z. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-guidance.js');
await import('../universe-realism.js');
const P = globalThis.UniversePhysics, Re = P.bodies.earth[0];
const mu = P.bodies.earth[1], OMEGA = 7.2921159e-5;
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu,
  radius: Re, pole: [0, 0, 1], omega: [0, 0, OMEGA] };
const moon = { id: 'moon', p: [3.84e8, 0, 0], v: [0, 1022, 0],
  mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
const sun = { id: 'sun', p: [1.496e11, 0, 0], v: [0, 0, 0],
  mu: 1.327e20, radius: 6.9634e8 };
const dem = JSON.parse(fs.readFileSync(
  new URL('../assets/terrain/earth-global.json', import.meta.url),
  'utf8'));
const wrapLon = d => ((d + 540) % 360) - 180;
/* Integrator-contract classifier on the real DEM. */
function demClassifier(ctx) {
  const d = ctx.direction;
  const lat = Math.asin(Math.max(-1, Math.min(1, d[2]))) *
    180 / Math.PI;
  const lon = wrapLon(Math.atan2(d[1], d[0]) * 180 / Math.PI -
    OMEGA * ctx.splashElapsedS * 180 / Math.PI);
  return { ...globalThis.UniverseRealism.surfaceClass(dem, lat, lon),
    lat, lon };
}
function stateAt(deg, altKm = 197) {
  const a = deg * Math.PI / 180, r = Re + altKm * 1000,
    vc = Math.sqrt(mu / r);
  const s = P.start([r * Math.cos(a), r * Math.sin(a), 0],
    [-vc * Math.sin(a), vc * Math.cos(a), 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 2562, ispS: 300,
    thrustN: 1600, destinationId: 'earth',
    spacecraft: 'crew-dragon', shieldId: 'leo',
    heatShield: 'leo', guidancePhase: 'return-deorbit',
    returnToEarth: true };
  P.beginEarthReturn(s, 1, 'leo');
  s.air = { id: 'earth', h: altKm * 1000, relative: s.v.slice(),
    up: [Math.cos(a), Math.sin(a), 0], speed: vc };
  return s;
}
const step = (s, dt = 5) =>
  P.step(s, dt, { p: [0, 0, 0], v: [0, 0, 0] },
    [earth, moon, sun], 9.81, 30000);
/* Ship angle whose predicted splash centre sits at body-fixed
 * lon `lonDeg` (equatorial 197 km: ahead 161.8 deg, arc
 * 2808 s, Earth turns 11.7 deg during the arc). */
const shipDegForSplashLon = lonDeg =>
  lonDeg + OMEGA * 2808 * 180 / Math.PI - 161.8;

test('root278 arc calibration: altitude and inclination', { concurrency: false }, () => {
  const lo = P.predictSplashArc278(Re + 197000, 0);
  assert.ok(Math.abs(lo.aheadDeg - 161.8) < 0.1, '' + lo.aheadDeg);
  assert.ok(Math.abs(lo.arcS - 2808) < 1);
  const hi = P.predictSplashArc278(Re + 800000, 0);
  assert.ok(Math.abs(hi.aheadDeg - 238.3) < 0.5, '' + hi.aheadDeg); /* flown 238.3, table interp 238.1 */
  assert.ok(Math.abs(hi.arcS - 4232) < 10);
  const inc = P.predictSplashArc278(Re + 197000, 51.6);
  assert.ok(inc.aheadDeg > lo.aheadDeg + 10 &&
    inc.aheadDeg < lo.aheadDeg + 14, '' + inc.aheadDeg);
  /* The root277 fault point is DEM land; open Pacific water. */
  assert.equal(globalThis.UniverseRealism
    .surfaceClass(dem, 27.477, -113.310).kind, 'land');
  assert.equal(globalThis.UniverseRealism
    .surfaceClass(dem, 0, -150).kind, 'water');
});

test('root278 daylight land waits trunk-attached, releases daylight ocean, splashes ocean', { concurrency: false }, () => {
  P.setSplashSurfaceClassifier278(demClassifier);
  try {
    /* Predicted splash lon 20E equator = Africa land,
     * daylight (predicted Sun dot ~0.85). */
    const s = stateAt(shipDegForSplashLon(20));
    const fuel0 = s.propulsion.fuelKg;
    step(s, 1);
    const w0 = s.propulsion._daylightWait275;
    assert.equal(w0.waiting, true);
    assert.equal(w0.reason, 'land');
    assert.equal(w0.predictedSurfaceKind, 'land');
    assert.ok(Math.abs(w0.predictedLon - 20) < 2,
      'predicted lon ' + w0.predictedLon);
    assert.ok(Math.abs(w0.predictedLat) < 2);
    assert.ok(w0.predictedSunDot > 0.25,
      'daylight already: ' + w0.predictedSunDot);
    assert.ok(!s.returnVehicle.trunkJettisoned);
    assert.equal(s.propulsion.fuelKg, fuel0, 'no burn waiting');
    assert.match(s.propulsion._returnWarning,
      /daylight ocean splash window/);
    let guard = 0;
    while (!s.returnVehicle.trunkJettisoned && guard++ < 2000)
      step(s);
    const w1 = s.propulsion._daylightWait275;
    assert.equal(s.returnVehicle.trunkJettisoned, true,
      'released after wait, guard ' + guard);
    assert.equal(w1.waiting, false);
    assert.equal(w1.releasedReason, 'daylight-ocean');
    assert.equal(w1.predictedSurfaceKind, 'water');
    assert.equal(w1.marginLand, false);
    assert.ok(w1.predictedSunDot > 0.25,
      'release daylight ' + w1.predictedSunDot);
    assert.ok(w1.waitedS > 60 && w1.waitedS < 6000,
      'waited ' + w1.waitedS);
    /* Fly the real arc to contact: physics decides. */
    guard = 0;
    while (!s.returnVehicle.surfaceContact && guard++ < 3000)
      step(s);
    assert.equal(s.returnVehicle.surfaceContact, true,
      'contact, phase ' + s.returnVehicle.phase +
      ' failure ' + s.returnVehicle.failure);
    const r = Math.hypot(...s.p);
    const lat = Math.asin(s.p[2] / r) * 180 / Math.PI;
    const lon = wrapLon(Math.atan2(s.p[1], s.p[0]) * 180 / Math.PI -
      OMEGA * s.elapsed * 180 / Math.PI);
    const cls = globalThis.UniverseRealism
      .surfaceClass(dem, lat, lon);
    assert.equal(cls.kind, 'water',
      'contact lat ' + lat.toFixed(2) + ' lon ' + lon.toFixed(2));
    assert.ok(s.p[0] / r > 0.2,
      'contact daylight sunDot ' + (s.p[0] / r).toFixed(3));
  } finally { P.setSplashSurfaceClassifier278(null); }
});

test('root278 coast margin: centre water but land within 7 deg waits', { concurrency: false }, () => {
  P.setSplashSurfaceClassifier278(demClassifier);
  try {
    /* Centre lon 44E water, -7 deg sample lon 37E land. */
    const s = stateAt(shipDegForSplashLon(44));
    step(s, 1);
    const w = s.propulsion._daylightWait275;
    assert.equal(w.waiting, true);
    assert.equal(w.predictedSurfaceKind, 'water');
    assert.equal(w.marginLand, true);
    assert.equal(w.reason, 'coast-margin');
    assert.ok(!s.returnVehicle.trunkJettisoned);
    let guard = 0;
    while (!s.returnVehicle.trunkJettisoned && guard++ < 2000)
      step(s);
    assert.equal(s.propulsion._daylightWait275.releasedReason,
      'daylight-ocean');
    assert.equal(s.propulsion._daylightWait275.marginLand, false);
  } finally { P.setSplashSurfaceClassifier278(null); }
});

test('root278 cap fails open over land, warning named', { concurrency: false }, () => {
  P.setSplashSurfaceClassifier278(
    () => ({ kind: 'land', water: false, lat: 0, lon: 0 }));
  try {
    const s = stateAt(180); /* predicted splash daylight */
    step(s, 1);
    assert.equal(s.propulsion._daylightWait275.waiting, true);
    assert.equal(s.propulsion._daylightWait275.reason, 'land');
    s.elapsed += 7000; /* past 6000 s cap */
    step(s, 1);
    assert.equal(s.returnVehicle.trunkJettisoned, true,
      'cap reached, proceeds anyway');
    assert.equal(s.propulsion._daylightWait275.releasedReason,
      'cap');
    assert.match(s.propulsion._returnWarning, /cap \(6000 s\)/);
  } finally { P.setSplashSurfaceClassifier278(null); }
});

test('root278 no/unknown/throwing classifier fails open daylight-only', { concurrency: false }, () => {
  for (const fn of [null, () => null,
    () => ({ kind: 'unknown', water: false }),
    () => { throw new Error('dem gone'); }]) {
    P.setSplashSurfaceClassifier278(fn);
    const s = stateAt(180);
    step(s, 1);
    assert.equal(s.returnVehicle.trunkJettisoned, true,
      'daylight release without ocean data');
    assert.equal(s.propulsion._daylightWait275.oceanTargeted,
      false);
    assert.equal(s.propulsion._daylightWait275.releasedReason,
      'daylight-only');
  }
  P.setSplashSurfaceClassifier278(null);
  /* Night still waits with no classifier (root275 intact). */
  const s = stateAt(0);
  step(s, 1);
  assert.equal(s.propulsion._daylightWait275.waiting, true);
  assert.equal(s.propulsion._daylightWait275.reason, 'night');
  assert.match(s.propulsion._returnWarning, /ocean unverified/);
});

test('root278 eccentric/decaying/kit/non-Dragon never wait', { concurrency: false }, () => {
  P.setSplashSurfaceClassifier278(
    () => ({ kind: 'land', water: false, lat: 0, lon: 0 }));
  try {
    const eccState = (periKm, apoKm) => {
      /* At apoapsis, angle 180 deg: predicted splash would
       * be daylight land if the wait applied. */
      const rp = Re + periKm * 1000, ra = Re + apoKm * 1000,
        a = (rp + ra) / 2;
      const s = P.start([-ra, 0, 0],
        [0, -Math.sqrt(mu * (2 / ra - 1 / a)), 0]);
      s.propulsion = { dryKg: 10487, fuelKg: 2562, ispS: 300,
        thrustN: 1600, destinationId: 'earth',
        spacecraft: 'crew-dragon', shieldId: 'leo',
        heatShield: 'leo', guidancePhase: 'return-deorbit',
        returnToEarth: true };
      P.beginEarthReturn(s, 1, 'leo');
      return s;
    };
    const ecc = eccState(197, 397); /* apo-peri 200 km */
    step(ecc, 1);
    assert.ok(!ecc.propulsion._daylightWait275?.waiting,
      'eccentric fails open');
    assert.equal(ecc.returnVehicle.trunkJettisoned, true);
    const decay = eccState(110, 240); /* peri 110 km */
    step(decay, 1);
    assert.ok(!decay.propulsion._daylightWait275?.waiting,
      'decaying fails open');
    assert.equal(decay.returnVehicle.trunkJettisoned, true);
    const kit = stateAt(180);
    kit.returnVehicle.kitAttached = true;
    const kitFuel = kit.propulsion.fuelKg;
    step(kit, 5);
    assert.ok(!kit.propulsion._daylightWait275?.waiting,
      'kit fails open');
    assert.ok(!kit.returnVehicle.trunkJettisoned);
    assert.ok(kit.propulsion.fuelKg < kitFuel,
      'kit deorbit burn proceeds');
    const other = stateAt(180);
    other.propulsion.spacecraft = 'orion-esm';
    const otherFuel = other.propulsion.fuelKg;
    step(other, 5);
    assert.ok(!other.propulsion._daylightWait275?.waiting,
      'non-Dragon fails open');
    assert.ok(other.propulsion.fuelKg < otherFuel,
      'non-Dragon deorbit burn proceeds');
  } finally { P.setSplashSurfaceClassifier278(null); }
});
