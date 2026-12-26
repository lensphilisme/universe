import assert from 'node:assert/strict';
import { test } from 'node:test';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon210 Batch C: full Moon round trip in the tli204/205
 * geometry (synthetic circular Moon, plane aligned, light
 * Dragon + lunar shield, S2 retained for MVac TLI), then
 * Return commanded at capture: TEI -> correction -> entry
 * -> 2 drogues -> 4 mains -> splashdown -> canopy collapse
 * + floating, all condition-driven through
 * UniversePhysics.step. Before the surface-contact fix the
 * capsule sank through the reference sphere after a nominal
 * 7.3 m/s splash, collapse removed canopy drag, and it
 * accelerated underground to impact-destruction. */

test('moon210 TEI to splashdown to canopy collapse chain', () => {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
  const incShip = 28.608 * Math.PI / 180, incMoon = -incShip;
  const D = 354217e3, rate = Math.sqrt(muE / D ** 3), phase0 = 4.8;
  const w = [0, Math.cos(incMoon), -Math.sin(incMoon)];
  const moonState = t => {
    const a = phase0 + rate * t, c = Math.cos(a), sn = Math.sin(a);
    return { id: 'moon',
      p: [D * c, D * sn * w[1], D * sn * w[2]],
      v: [-D * rate * sn, D * rate * c * w[1], D * rate * c * w[2]],
      mu: muM, radius: Rm };
  };
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: Re, pole: [0, 0, 1] };
  const rp = Re + 177e3, ra = Re + 241e3, aSma = (rp + ra) / 2;
  const vApo = Math.sqrt(muE * (2 / ra - 1 / aSma));
  const s = P.start([ra, 0, 0],
    [0, vApo * Math.cos(incShip), vApo * Math.sin(incShip)]);
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'upper-stage-tli-wait',
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  assert.equal(P.dragonVehicle.drogueCount, 2);
  assert.equal(P.dragonVehicle.mainCount, 4);
  let t = 0, capture = null, teiDv = null, entry = null;
  let drogue = null, main = null, splash = null, peakG = 0;
  const phases = [];
  while (t < 60 * 86400 && !splash) {
    const moon = moonState(t);
    const md = P.norm(P.sub(s.p, moon.p)), eAlt = P.norm(s.p) - Re;
    let dt = md < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 5 : 60;
    if (eAlt < 300000 &&
        s.propulsion.guidancePhase === 'earth-entry') dt = 0.5;
    if (eAlt < 20000) dt = 0.5;
    const target = capture
      ? { p: [Re + 400000, 0, 0],
          v: [0, Math.sqrt(muE / (Re + 400000)), 0] }
      : { p: moon.p, v: moon.v };
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    const ph = s.propulsion.guidancePhase, rv = s.returnVehicle;
    if (phases[phases.length - 1] !== ph) phases.push(ph);
    if (ph === 'lunar-orbit' && !capture) {
      const rel = P.sub(s.p, moon.p), relV = P.sub(s.v, moon.v);
      const rM = P.norm(rel), vM = P.norm(relV);
      const eps = vM * vM / 2 - muM / rM, h = P.cross(rel, relV);
      const e = P.norm(P.sub(P.mul(P.cross(relV, h), 1 / muM),
        P.mul(rel, 1 / rM)));
      const a = -muM / (2 * eps);
      capture = { t, fuel: s.propulsion.fuelKg,
        usedDv: s.propulsion.usedDeltaVMps,
        periKm: (a * (1 - e) - Rm) / 1000,
        apoKm: (a * (1 + e) - Rm) / 1000 };
      s.propulsion.returnToEarth = true;
    }
    if (ph === 'return-tei' && teiDv === null)
      teiDv = s.propulsion._teiDv;
    if (!entry && capture && eAlt < 130000)
      entry = { t, speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) *
          180 / Math.PI };
    if (entry) peakG = Math.max(peakG, s.load || 0);
    if (rv?.phase === 'drogue' && !drogue)
      drogue = { alt: eAlt, speed: P.norm(s.v) };
    if (rv?.phase === 'main' && !main)
      main = { alt: eAlt, speed: P.norm(s.v) };
    if (rv?.surfaceContact)
      splash = { t, speed: rv.contactSpeedMps,
        fuel: s.propulsion.fuelKg,
        usedDv: s.propulsion.usedDeltaVMps };
    assert.ok(P.norm(s.p) - Re > -100,
      `never sinks: alt ${Math.round(P.norm(s.p) - Re)} m`);
  }
  assert.ok(capture, `capture phases ${phases.join('>')}`);
  assert.ok(capture.periKm > 800 && capture.periKm < 1600,
    `capture peri ${Math.round(capture.periKm)} km`);
  assert.ok(capture.apoKm > 15000 && capture.apoKm < 40000,
    `capture apo ${Math.round(capture.apoKm)} km`);
  for (const ph of ['return-wait', 'return-tei', 'return-coast',
      'earth-entry'])
    assert.ok(phases.includes(ph), `phase ${ph} in ${phases.join('>')}`);
  /* Flown finite-burn TEI is ~327 m/s, not the 284 m/s
   * impulsive perilune price; margin to splash ~113 m/s. */
  assert.ok(teiDv > 300 && teiDv < 360, `TEI dv ${Math.round(teiDv)}`);
  assert.ok(entry.speed > 10500 && entry.speed < 11500,
    `entry speed ${Math.round(entry.speed)}`);
  assert.ok(entry.gammaDeg > -9 && entry.gammaDeg < -4,
    `entry gamma ${entry.gammaDeg.toFixed(2)}`);
  assert.ok(peakG > 4 && peakG < 9, `peak ${peakG.toFixed(1)} g`);
  assert.ok(drogue.alt <= 5486 && drogue.speed <= 180,
    `drogue ${Math.round(drogue.alt)} m ${Math.round(drogue.speed)} m/s`);
  assert.ok(main.alt <= 1829 && main.speed <= 80,
    `main ${Math.round(main.alt)} m ${Math.round(main.speed)} m/s`);
  assert.ok(splash, 'surface contact latched');
  assert.ok(splash.speed > 5 && splash.speed <= 15,
    `splash ${splash.speed.toFixed(1)} m/s`);
  /* integrate230 probe: capture fuel 1,698 kg, TEI 336 m/s,
   * two MCC trims 2.3+1.2 m/s, entry gamma -6.48, splash
   * 7.2 m/s — chain nominal, margin ~278 kg (~78 m/s). */
  assert.ok(splash.fuel > 200 && splash.fuel < 400,
    `fuel at splash ${Math.round(splash.fuel)} kg`);
  const rv = s.returnVehicle;
  assert.equal(rv.failure, null);
  assert.ok(rv.shieldRemaining > 0.3 && rv.shieldRemaining < 0.8,
    `lunar shield left ${(rv.shieldRemaining * 100).toFixed(0)}%`);
  /* 120 s floating: canopy collapses, capsule stays on the
   * surface moving with it (fixture Earth has no rotation,
   * so surface-relative speed -> ~0), never sinks. */
  for (let i = 0; i < 240; i++) {
    P.step(s, 0.5, { p: [Re + 400000, 0, 0],
      v: [0, Math.sqrt(muE / (Re + 400000)), 0] },
      [earth, moonState(t)], P.G0, 30000);
    t += 0.5;
  }
  assert.ok(Math.abs(P.norm(s.p) - Re) < 2,
    `floating alt ${(P.norm(s.p) - Re).toFixed(2)} m`);
  assert.ok(P.norm(s.v) < 1, `floating speed ${P.norm(s.v).toFixed(2)}`);
  assert.ok(rv.canopyCollapse > 0.99,
    `canopy collapse ${rv.canopyCollapse.toFixed(3)}`);
  assert.equal(rv.floating, true);
  assert.equal(rv.failure, null);
  assert.ok(t / 86400 > 28 && t / 86400 < 32,
    `round trip ${(t / 86400).toFixed(2)} d`);
});

test('moon210 high-speed impact stays on surface, destroyed', () => {
  const Re = P.bodies.earth[0], muE = P.bodies.earth[1];
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: Re, pole: [0, 0, 1] };
  const s = P.start([Re + 3000, 0, 0], [-120, 0, 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 0, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, destinationId: 'earth',
    spacecraft: 'crew-dragon', heatShield: 'lunar',
    guidancePhase: 'earth-entry' };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = 10487;
  s.returnVehicle.drogueDestroyed = true;
  s.returnVehicle.mainDestroyed = true; /* no canopy: honest impact */
  for (let i = 0; i < 400 && !s.returnVehicle.surfaceContact; i++)
    P.step(s, 0.5, { p: [Re + 400000, 0, 0], v: [0, 7000, 0] },
      [earth], P.G0, 30000);
  assert.equal(s.returnVehicle.failure, 'impact-destruction');
  assert.ok(s.returnVehicle.impactSpeedMps > 15);
  for (let i = 0; i < 120; i++)
    P.step(s, 0.5, { p: [Re + 400000, 0, 0], v: [0, 7000, 0] },
      [earth], P.G0, 30000);
  assert.ok(Math.abs(P.norm(s.p) - Re) < 2,
    `wreck alt ${(P.norm(s.p) - Re).toFixed(2)} m, never sinks`);
});
