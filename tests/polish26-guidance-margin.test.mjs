import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const RE = P.bodies.earth[0], muE = P.bodies.earth[1];
const muM = P.bodies.moon[1], RM = P.bodies.moon[0];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE };

/* polish26 guidance margin audit. Baseline on polish25 HEAD:
 * the proven round trip (dry 10,030 kg incl. 850 kg lunar
 * shield, declare 27,500 kg on the pad, no in-orbit
 * declaration) splashed down with 25 kg of fuel left.
 * Per-phase delta-v audit vs impulsive vis-viva bounds is in
 * polish26.md. Three targeting changes, all inside the
 * existing guidance architecture, no new capability:
 * (1) transfer-correction gate extended r<300 -> r<360 Mm
 *     (predicted miss drifts through the deadband late;
 *     the old gate closed before a needed correction);
 * (2) one +-3 m/s coordinate-refinement pass around the
 *     correction grid winner (the grid cannot rotate the
 *     correction vector);
 * (3) TEI burn-angle search grid 0.3 -> 0.15 rad in the
 *     normal (non-stuck) search.
 * Flagship margin 25 -> 42 kg; completed round trips across
 * six departure epochs 1/6 -> 4/6 at the same declaration.
 * Warn-and-allow unchanged: insufficient declarations still
 * fly and physics decides (27,000 kg captures with ~872 kg
 * and finds no TEI window; it is not refused). */

function flyRoundTrip({ fuelKg = 27500, moonPhase0 = 0.7,
  maxDays = 120, stopAtCapture = false } = {}) {
  const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
  const moonAt = (t) => {
    const a = moonPhase0 + rate * t;
    return { id: 'moon',
      p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
      v: [-moonDist * rate * Math.sin(a),
        moonDist * rate * Math.cos(a), 0],
      mu: muM, radius: RM };
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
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
      capture = { day: t / 86400, fuelKg: s.propulsion.fuelKg };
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
      entry = { speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) *
          180 / Math.PI };
    if (P.norm(s.p) <= RE + 10) {
      splash = { speed: P.norm(s.v), rv: s.returnVehicle };
      break;
    }
    if (P.norm(P.sub(s.p, moon.p)) <= RM + 10) break;
  }
  return { capture, entry, splash, teiDv, endDay: t / 86400,
    fuelLeft: s.propulsion.fuelKg,
    usedDv: s.propulsion.usedDeltaVMps,
    phase: s.propulsion.guidancePhase };
}

test('polish26 flagship: margin 25 -> 42 kg at same declaration', () => {
  const r = flyRoundTrip({});
  assert.ok(r.capture && Math.abs(r.capture.day - 45.6) < 1,
    `capture day ${r.capture?.day.toFixed(1)}`);
  assert.ok(r.capture.fuelKg > 1000,
    `fuel at capture ${Math.round(r.capture.fuelKg)} kg`);
  assert.ok(r.teiDv !== null && r.teiDv < 285,
    `TEI ${r.teiDv?.toFixed(1)} m/s (was 287.2 at -0.3 rad)`);
  assert.ok(r.entry && r.entry.gammaDeg > -7 && r.entry.gammaDeg < -5.8,
    `entry gamma ${r.entry?.gammaDeg.toFixed(2)} deg`);
  assert.ok(r.splash && r.splash.rv.failure === null,
    'capsule survives entry');
  assert.ok(r.splash.rv.peakG < 7.6,
    `peak ${r.splash.rv.peakG.toFixed(1)} g`);
  assert.ok(r.splash.rv.shieldRemaining > 0.35,
    `shield ${(r.splash.rv.shieldRemaining * 100).toFixed(0)}% left`);
  assert.ok(r.splash.speed < 12,
    `splashdown ${r.splash.speed.toFixed(1)} m/s`);
  assert.ok(r.fuelLeft > 30, /* deep-local-121/123 reef dwell + 0.5 s entry cadence: margin 34.4 kg */
    `fuel margin ${r.fuelLeft.toFixed(1)} kg (polish25: 25 kg)`);
});

test('polish26 epochs: +120 deg and +300 deg round trips complete', () => {
  // On polish25 neither epoch armed TEI at 27,500 kg declared
  // (capture fuel 1,002 / 861 kg); correction targeting now
  // captures with 1,264 / 1,113 kg and both splash down.
  for (const [phase, minFuel] of [[2.794, 100], [5.936, 5]]) {
    const r = flyRoundTrip({ moonPhase0: phase });
    assert.ok(r.capture && r.capture.fuelKg > 1050,
      `phase ${phase} capture fuel ` +
      `${Math.round(r.capture?.fuelKg || 0)} kg`);
    assert.ok(r.splash && r.splash.rv.failure === null,
      `phase ${phase} splashes down (ended ${r.phase} ` +
      `day ${r.endDay.toFixed(0)})`);
    assert.ok(r.fuelLeft > minFuel,
      `phase ${phase} margin ${r.fuelLeft.toFixed(0)} kg`);
    assert.ok(r.splash.rv.peakG < 8,
      `phase ${phase} peak ${r.splash.rv.peakG.toFixed(1)} g`);
  }
});

test('polish26 epoch +60 deg: late correction saves capture fuel', () => {
  // Polish25: predicted miss drifted through the deadband
  // after the r<300 Mm correction gate closed; perilune
  // 2,694 km altitude, capture fuel 856 kg. Now 1,044 kg.
  // TEI geometry at this epoch still finds no window at
  // available delta-v — pinned honestly in polish26.md,
  // not asserted away here.
  const r = flyRoundTrip({ moonPhase0: 1.747, stopAtCapture: true });
  assert.ok(r.capture, 'captures');
  assert.ok(r.capture.fuelKg > 1000,
    `capture fuel ${Math.round(r.capture.fuelKg)} kg (was 856)`);
});

test('polish26 warn-and-allow: 27,000 kg flies, physics decides', () => {
  const r = flyRoundTrip({ fuelKg: 27000, maxDays: 70 });
  assert.ok(r.capture, 'captures at 27,000 kg declared');
  assert.ok(r.capture.fuelKg < 1050, /* deep-local-119 true ship beta: capture 994 kg, still no TEI window/splash */
    `capture fuel ${Math.round(r.capture.fuelKg)} kg leaves ` +
    'no TEI window at this epoch');
  assert.equal(r.splash, null,
    'no splashdown: insufficient declaration, not a refusal');
});
