import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const RE = P.bodies.earth[0], muE = P.bodies.earth[1];
const muM = P.bodies.moon[1], RM = P.bodies.moon[0];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: RE };

/* deep-local-55 TEI B-plane/total-mission targeting.
 * +240 deg departure epoch audit (deep-local-54 triage):
 * guidance created a capture orbit (inc 107 deg, perilune
 * pushed out of the Moon plane by scalar miss-distance
 * corrections) from which TEI was physically impossible at
 * available delta-v for ~107 days; resonance shape burns
 * are inhibited >=25 deg and a plane penalty alone proved
 * insufficient (planar capture, ~800 kg left, no TEI).
 * Root fix in universe-physics.js only: transfer-correction
 * candidates are priced correction + capture + TEI +
 * reserve against remaining delta-v (teiCapturePrice) when
 * the proven miss-distance winner is TEI-infeasible in
 * kind, and capture selection records the TEI price at
 * acceptance. Warn-and-allow throughout: infeasible price
 * never refuses capture or correction. */

test('teiCapturePrice: polar B-plane prices TEI-infeasible, planar feasible', () => {
  const prop = { dryKg: 10030, fuelKg: 2300, ispS: 300 };
  const base = { dist: 3000000, moonDir: [1, 0, 0],
    moonVelDir: [0, 1, 0], moonVel: [0, 1022, 0],
    moonDist: 384400000 };
  const planar = P.teiCapturePrice(
    { ...base, err: [-3000000, 0, 0], vRelMoon: [0, -2000, 0] },
    prop, 3);
  const polar = P.teiCapturePrice(
    { ...base, err: [0, 0, 3000000], vRelMoon: [0, -2000, 0] },
    prop, 14);
  assert.ok(planar && polar, 'both perilunes price');
  assert.ok(planar.incDeg < 1, `planar inc ${planar.incDeg}`);
  assert.equal(planar.outPlaneM, 0);
  assert.ok(planar.feasible,
    `planar margin ${planar.marginMps.toFixed(0)} m/s`);
  assert.ok(Math.abs(polar.incDeg - 90) < 1,
    `polar inc ${polar.incDeg}`);
  assert.equal(Math.abs(polar.outPlaneM), 3000000);
  assert.ok(polar.planePenaltyMps > 200,
    `plane penalty ${polar.planePenaltyMps.toFixed(0)} m/s`);
  assert.ok(!polar.feasible && polar.shortfallMps > 100,
    `polar shortfall ${polar.shortfallMps.toFixed(0)} m/s`);
  /* Capture-selection price (already captured): same orbit,
   * TEI feasibility flips with remaining fuel, never refused. */
  const rich = P.teiCapturePrice(
    { ...base, err: [-3000000, 0, 0], vRelMoon: [0, -1720, 0] },
    { dryKg: 10030, fuelKg: 1229, ispS: 300 }, 0,
    { alreadyCaptured: true, periM: 3000000, apoM: 2.8e7 });
  const poor = P.teiCapturePrice(
    { ...base, err: [-3000000, 0, 0], vRelMoon: [0, -1720, 0] },
    { dryKg: 10030, fuelKg: 700, ispS: 300 }, 0,
    { alreadyCaptured: true, periM: 3000000, apoM: 2.8e7 });
  assert.ok(rich.feasible, 'capture with reserve prices feasible');
  assert.ok(!poor.feasible, 'capture without reserve prices infeasible');
  assert.equal(rich.captureDvMps, 0);
});

function fly({ fuelKg = 27500, moonPhase0 = 0.7,
  maxDays = 90, stopAtCapture = false } = {}) {
  const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
  const moonAt = (t) => {
    const a = moonPhase0 + rate * t;
    return { id: 'moon',
      p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
      v: [-moonDist * rate * Math.sin(a),
        moonDist * rate * Math.cos(a), 0],
      mu: muM, radius: RM };
  };
  const r0 = RE + 200000;
  const s = P.start([r0, 0, 0], [0, Math.sqrt(muE / r0), 0]);
  s.propulsion = { dryKg: 10030, fuelKg, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, heatShield: 'lunar' };
  let t = 0, capture = null, retStart = null, stayEnd = null;
  let entry = null, splash = null, teiDv = null;
  while (t < maxDays * 86400) {
    const moon = moonAt(t);
    const earthAlt = P.norm(s.p) - RE;
    const dt = capture && !retStart ? 60
      : !retStart ? (P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10
        : P.norm(s.p) < 3e7 ? 5 : 60)
      : earthAlt < 200000 ? 0.1 : earthAlt < 2e7 ? 2
        : P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10 : 60;
    const target = retStart
      ? { p: [RE + 400000, 0, 0],
          v: [0, Math.sqrt(muE / (RE + 400000)), 0] }
      : { p: moon.p, v: moon.v };
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    if (!capture && s.propulsion.guidancePhase === 'lunar-orbit') {
      const m2 = moonAt(t);
      const rM = P.sub(s.p, m2.p), vM = P.sub(s.v, m2.v);
      const epsM = P.norm(vM) ** 2 / 2 - muM / P.norm(rM);
      const aM = -muM / (2 * epsM);
      const hM = P.cross(rM, vM), hMoon = P.cross(m2.p, m2.v);
      capture = { day: t / 86400, fuelKg: s.propulsion.fuelKg,
        incDeg: Math.acos(Math.max(-1, Math.min(1,
          P.dot(P.unit(hM), P.unit(hMoon))))) * 180 / Math.PI,
        price: s.propulsion._captureTeiPrice,
        retargeted: !!s.propulsion._corrTeiRetargeted };
      stayEnd = t + 2 * Math.PI * Math.sqrt(aM ** 3 / muM);
      if (stopAtCapture) break;
    }
    if (capture && !retStart && t >= stayEnd) {
      s.propulsion.returnToEarth = true;
      retStart = t;
    }
    if (retStart && teiDv === null &&
        s.propulsion.guidancePhase === 'return-tei')
      teiDv = s.propulsion._teiDv;
    if (retStart && !entry && earthAlt < 120000)
      entry = { gammaDeg: Math.asin(
        P.dot(P.unit(s.p), P.unit(s.v))) * 180 / Math.PI };
    if (P.norm(s.p) <= RE + 10) {
      splash = { speed: P.norm(s.v), rv: s.returnVehicle };
      break;
    }
    if (P.norm(P.sub(s.p, moon.p)) <= RM + 10) break;
  }
  return { capture, entry, splash, teiDv, endDay: t / 86400,
    fuelLeft: s.propulsion.fuelKg,
    phase: s.propulsion.guidancePhase };
}

test('deep-local-55 +240 deg epoch: TEI-feasible capture, round trip splashes', () => {
  /* Was: capture day 27.1, 1,215 kg, inc 107 deg, TEI
   * impossible ~107 d, eventual entry -41.7 deg breakup. */
  const r = fly({ moonPhase0: 0.7 + 240 * Math.PI / 180 });
  assert.ok(r.capture, 'captures');
  assert.ok(r.capture.retargeted,
    'transfer correction was TEI re-targeted');
  assert.ok(r.capture.incDeg < 25 || r.capture.incDeg > 155,
    `capture inc ${r.capture.incDeg.toFixed(1)} deg (was 107)`);
  assert.ok(r.capture.fuelKg > 1100,
    `capture fuel ${Math.round(r.capture.fuelKg)} kg`);
  assert.ok(r.capture.price && r.capture.price.feasible,
    'capture selection prices TEI feasible ' +
    `(margin ${r.capture.price?.marginMps.toFixed(0)} m/s)`);
  assert.ok(r.teiDv !== null && r.teiDv < 300,
    `TEI ${r.teiDv?.toFixed(1)} m/s`);
  assert.ok(r.entry && r.entry.gammaDeg > -7 &&
    r.entry.gammaDeg < -5.8,
    `entry gamma ${r.entry?.gammaDeg.toFixed(2)} deg`);
  assert.ok(r.splash && r.splash.rv.failure === null,
    `splashes down (ended ${r.phase} day ${r.endDay.toFixed(0)})`);
  assert.ok(r.endDay < 70,
    `round trip day ${r.endDay.toFixed(1)} (was breakup day 196)`);
  assert.ok(r.fuelLeft > 50,
    `fuel margin ${r.fuelLeft.toFixed(0)} kg`);
});

test('deep-local-55 warn-and-allow: infeasible price still captures', () => {
  const r = fly({ fuelKg: 27000, stopAtCapture: true });
  assert.ok(r.capture, 'captures at 27,000 kg declared, not refused');
  assert.ok(r.capture.price && !r.capture.price.feasible,
    'capture selection honestly prices TEI infeasible ' +
    `(shortfall ${r.capture.price?.shortfallMps.toFixed(0)} m/s)`);
});
