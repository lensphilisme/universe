import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

/* Owner flight 2026-12-15: departure burn, then 'Phasing orbit
 * — waiting for Moon departure window' from December into
 * February. Root causes: (1) prediction rotated the Moon inside
 * the ship's orbital plane, hiding the parking-plane vs
 * lunar-plane mismatch; (2) phasing was passive — perigee
 * passages sample Moon phase in ~32-degree steps, so the
 * <16,000 km window could take months; (3) no plane-change
 * burn existed at all. Headless before fix, 10-degree plane:
 * phasing until day 173, final burn, 52,827 km miss, stuck in
 * 'arrival'. Guidance now: honest Moon-plane prediction,
 * node-gated departure burns (apsidal line in Moon plane),
 * apoapsis predictive plane/apsidal alignment
 * burns, period-adjust rescue after 60 days phasing, missed-arrival
 * re-phase. */

function chain(inclDeg, moonPhase, fuelKg) {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const md = 384400000, rate = Math.sqrt(muE / md ** 3);
  const moonAt = (t) => {
    const a = moonPhase + rate * t;
    return { id: 'moon',
      p: [md * Math.cos(a), md * Math.sin(a), 0],
      v: [-md * rate * Math.sin(a), md * rate * Math.cos(a), 0],
      mu: muM, radius: P.bodies.moon[0] };
  };
  const r0 = 6571000, vc = Math.sqrt(muE / r0);
  const i = inclDeg * Math.PI / 180;
  const s = P.start([r0, 0, 0], [0, vc * Math.cos(i), vc * Math.sin(i)]);
  s.propulsion = { dryKg: 9500, fuelKg, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0 };
  let t = 0, minMoon = Infinity, minEarthAlt = Infinity;
  const phases = new Set();
  while (t < 100 * 86400) {
    const moon = moonAt(t);
    const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
      mu: muE, radius: P.bodies.earth[0] };
    const dt = P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10
      : P.norm(s.p) < 3e7 ? 5 : 60;
    P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += dt;
    minMoon = Math.min(minMoon, P.norm(P.sub(s.p, moon.p)));
    minEarthAlt = Math.min(minEarthAlt,
      P.norm(s.p) - P.bodies.earth[0]);
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (s.propulsion.guidancePhase === 'lunar-orbit') break;
    if (s.propulsion.fuelKg <= 0) break;
  }
  return { s, t, minMoon, minEarthAlt, phases };
}

test('inclined parking plane (20 deg) reaches Moon arrival at 32,000 kg, no months-long phasing', () => {
  const r = chain(20, 2.5, 32000);
  assert.ok(['arrival', 'lunar-orbit'].includes(
    r.s.propulsion.guidancePhase),
    `ended ${r.s.propulsion.guidancePhase} at ${(r.t / 86400).toFixed(1)}d`);
  assert.ok(r.t < 60 * 86400,
    `arrival day ${(r.t / 86400).toFixed(1)} (was phasing into month 3+)`);
  assert.ok(r.minMoon < 20000000,
    `closest Moon approach ${Math.round(r.minMoon / 1000)} km`);
  assert.ok(r.minEarthAlt > 100000, 'no Earth impact');
  assert.ok(r.minMoon > P.bodies.moon[0], 'no lunar impact');
  for (const ph of ['departure', 'phasing', 'final', 'transfer', 'arrival'])
    assert.ok(r.phases.has(ph), `phase ${ph} flown`);
});

test('HUD names bodies and launch HUD stays live in mission-orbit', () => {
  assert.match(app, /altitude above '\+refName/); /* scale-truth nearest-body HUD supersedes destination-altitude label */
  assert.match(app, /flightReference\(state\.p,state\.v/);
  assert.match(app, /speed rel '\+refName/);
  assert.doesNotMatch(app, /' · altitude ref '/);
  assert.doesNotMatch(css,
    /body\.mission-orbit #launchHud[^{]*\{display:none/); /* HUD stays after handoff, fed live */
  assert.match(app, /aligning plane and timing for/);
  // polish27: 32,000 kg works from parking orbit (test above) but
  // Falcon Heavy cannot lift that declaration to parking orbit
  // (periapsis -4,402 km at 30 t/core), so the panel must not
  // recommend declaring it; it now says so plainly.
  assert.doesNotMatch(app, /up to ~32,000 kg when the parking-orbit plane is inclined/);
  assert.match(app, /32,000 kg declared is too heavy to reach parking orbit/);
});

test('off-node handoff still departs: apsis latch on node line, no drag-decay impact', () => {
  /* Owner flight 2026-12-16 (takeover-4): SECO ~203 km, phase
   * 'Departure burns', delta-v remaining 3,882 m/s never changed,
   * altitude oscillated and decayed to impact. Root cause: the
   * fixed apsidal direction was latched to the handoff radius
   * vector; when handoff sat far from a Moon-plane node, the
   * apsis arc (+/-0.8 rad) and node arc never intersected, e
   * stayed at the J2 artefact level, and no burn ever fired
   * while drag decayed the 178x204 km parking orbit. Headless
   * before fix (plane 28 deg, start 90 deg from node): usedDv
   * exactly 0, impact day 3.6. The latch now sits on the node
   * line nearest handoff, so the first node crossing burns. */
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const md = 384400000, rate = Math.sqrt(muE / md ** 3);
  const moonAt = (t) => {
    const a = 2.5 + rate * t;
    return { id: 'moon',
      p: [md * Math.cos(a), md * Math.sin(a), 0],
      v: [-md * rate * Math.sin(a), md * rate * Math.cos(a), 0],
      mu: muM, radius: P.bodies.moon[0] };
  };
  const rp = P.bodies.earth[0] + 178000, ra = P.bodies.earth[0] + 204000;
  const a = (rp + ra) / 2, i = 28 * Math.PI / 180, th = Math.PI / 2;
  const vc = Math.sqrt(muE * (2 / ra - 1 / a));
  const s = P.start(
    [ra * Math.cos(th), ra * Math.sin(th) * Math.cos(i),
     ra * Math.sin(th) * Math.sin(i)],
    [-vc * Math.sin(th), vc * Math.cos(th) * Math.cos(i),
     vc * Math.cos(th) * Math.sin(i)]);
  s.propulsion = { dryKg: 10030, fuelKg: 27500, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0 };
  let t = 0, minAlt = Infinity, firstBurnH = null;
  while (t < 3 * 86400) {
    const moon = moonAt(t);
    const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
      mu: muE, radius: P.bodies.earth[0], pole: [0, 0, 1] };
    P.step(s, 5, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += 5;
    if (firstBurnH === null && s.propulsion.usedDeltaVMps > 0)
      firstBurnH = t / 3600;
    minAlt = Math.min(minAlt, P.norm(s.p) - P.bodies.earth[0]);
  }
  assert.ok(firstBurnH !== null && firstBurnH < 2,
    `first departure burn at ${firstBurnH} h (was never)`);
  assert.ok(s.propulsion.usedDeltaVMps > 100,
    `burned ${s.propulsion.usedDeltaVMps.toFixed(1)} m/s in 3 d (was 0)`);
  assert.ok(minAlt > 120000,
    `perigee held: min alt ${Math.round(minAlt / 1000)} km (was impact day 3.6)`);
});
