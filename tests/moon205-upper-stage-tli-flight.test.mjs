import assert from 'node:assert/strict';
import { test } from 'node:test';
import Falcon from '../universe-falcon.js';
await import('../universe-spine.js');
const V = (await import('../universe-vehicles.js')).default
  || globalThis.UniverseVehicles;
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon205 batch1: upper-stage TLI in the actual flight path.
 * Selector/preset, Falcon S2 retention after SECO, and the
 * guidance chain (wait -> MVac burn -> separation -> phasing/
 * final/transfer/capture) flown through UniversePhysics.step
 * in the tli204 geometry (synthetic circular Moon, plane
 * aligned). Browser/device proof is a separate gate. */

test('moon205 architecture selector: light kit TLI, heavy kit Dragon-alone warned', () => {
  const tli = V.moonFlightArchitecture({ vehicle: 'falcon-heavy',
    destination: 'moon', spacecraft: 'crew-dragon', kitKg: 1683 });
  assert.equal(tli.id, 'upper-stage-tli');
  assert.equal(tli.retainUpperStage, true);
  assert.equal(tli.preset.reserveTPerCore, 18);
  assert.equal(tli.preset.kitKg, 1683);
  assert.match(tli.warning, /cores are expended/);
  const alone = V.moonFlightArchitecture({ vehicle: 'falcon-heavy',
    destination: 'moon', spacecraft: 'crew-dragon', kitKg: 24938 });
  assert.equal(alone.id, 'dragon-alone');
  assert.equal(alone.retainUpperStage, false);
  assert.match(alone.warning, /313 m\/s short/);
  assert.equal(V.moonFlightArchitecture({ vehicle: 'falcon9',
    destination: 'moon', spacecraft: 'crew-dragon', kitKg: 1683 }).id,
    'dragon-alone');
  assert.equal(V.moonFlightArchitecture({ vehicle: 'falcon-heavy',
    destination: 'earth', spacecraft: 'crew-dragon', kitKg: 1683 }), null);
});

test('moon205 Falcon retains S2 after SECO when commanded', () => {
  const m = Falcon.createMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 14732, stage1ReserveKg: 18000,
    retainUpperStage: true });
  let snap = m.snapshot();
  for (let i = 0; i < 20000 && !(snap.phase === 'orbit' &&
      snap.t > (snap.seco?.timeS || 0) + 300); i++) {
    m.step(0.5); if (i % 20 === 0) snap = m.snapshot();
  }
  snap = m.snapshot();
  assert.equal(snap.phase, 'orbit', `phase ${snap.phase} t=${snap.t}`);
  assert.equal(snap.seco.success, true);
  assert.equal(snap.upperStageRetained, true);
  assert.ok(snap.propellant.stage2Kg > 24000,
    `S2 residual ${Math.round(snap.propellant.stage2Kg)}`);
  assert.ok(!snap.events?.some(e => e.type === 'dragonsep'),
    'no Dragon separation while retained');
  // Manual stage command overrides retention and separates.
  m.command({ stage: true });
  for (let i = 0; i < 2000 && snap.phase !== 'dragon-coast'; i++) {
    m.step(0.5); if (i % 20 === 0) snap = m.snapshot();
  }
  snap = m.snapshot();
  assert.equal(snap.phase, 'dragon-coast');
  assert.equal(snap.upperStageRetained, false);
});

test('moon205 guidance TLI burn then capture (tli204 geometry, app 1g limit)', () => {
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
    shieldId: 'lunar', guidancePhase: 'upper-stage-tli-wait',
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  let t = 0, dragonFuelAtCutoff = null, phases = [];
  while (t < 60 * 86400) {
    const moon = moonState(t);
    const md = P.norm(P.sub(s.p, moon.p));
    const dt = md < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 5 : 60;
    // App transfer limit is 1 g; MVac must not be capped by it.
    P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += dt;
    const ph = s.propulsion.guidancePhase;
    if (phases[phases.length - 1] !== ph) phases.push(ph);
    if (dragonFuelAtCutoff === null &&
        !s.propulsion.upperStage.attached)
      dragonFuelAtCutoff = s.propulsion.fuelKg;
    if (ph === 'lunar-orbit') break;
    assert.ok(P.norm(s.p) - Re > 90000, `Earth alt at t=${t / 86400}d`);
  }
  const us = s.propulsion.upperStage;
  assert.equal(us.attached, false, 'S2 separated after cutoff');
  assert.equal(us.separationReason, 'tli-cutoff');
  assert.ok(us.fuelKg <= 0.5, `S2 fuel left ${us.fuelKg}`);
  assert.ok(us.usedDvMps > 2850 && us.usedDvMps < 3050,
    `MVac dv ${Math.round(us.usedDvMps)}`);
  assert.ok(dragonFuelAtCutoff > 4200,
    `Dragon fuel at cutoff ${Math.round(dragonFuelAtCutoff)} (MVac debit only)`);
  assert.equal(s.propulsion.guidancePhase, 'lunar-orbit',
    `phases ${phases.join('>')} t=${(t / 86400).toFixed(2)}d`);
  assert.ok(t / 86400 < 30, `capture days ${(t / 86400).toFixed(2)}`);
  const moon = moonState(t);
  const rel = P.sub(s.p, moon.p), relV = P.sub(s.v, moon.v);
  const rM = P.norm(rel), vM = P.norm(relV);
  const epsM = vM * vM / 2 - muM / rM;
  assert.ok(epsM < 0, 'bound lunar orbit');
  const hM = P.cross(rel, relV);
  const eM = P.norm(P.sub(P.mul(P.cross(relV, hM), 1 / muM),
    P.mul(rel, 1 / rM)));
  const aM = -muM / (2 * epsM);
  const periAltKm = (aM * (1 - eM) - Rm) / 1000;
  const apoAltKm = (aM * (1 + eM) - Rm) / 1000;
  assert.ok(periAltKm > 800 && periAltKm < 1600, `peri ${Math.round(periAltKm)}`);
  assert.ok(apoAltKm > 15000 && apoAltKm < 40000, `apo ${Math.round(apoAltKm)}`);
  assert.ok(s.propulsion.usedDeltaVMps < 1000,
    `Dragon used ${Math.round(s.propulsion.usedDeltaVMps)} m/s`);
});
