import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import Falcon from '../universe-falcon.js';
await import('../universe-physics.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

/* deep-local-194: 192 gate F9 reserve15 SECO 187x198, Return clicked
 * in orbit phase, Dragon separated ~T+519, mission done T+530
 * (booster contact resolved) — before sep+30. snap.t then freezes
 * forever and the launch clock crawls <=0.5 sim-s/frame in
 * dragon-coast, so guidance never armed ('Mission aborted' frozen).
 * Commanded return + solver done must hand off immediately. */
function predicate() {
  const app = read('app.js');
  const start = app.indexOf('function lcDragonSepEpoch(');
  const end = app.indexOf('function _lcValue(', start);
  assert.ok(start >= 0 && end > start);
  const ctx = vm.createContext({ console, qaMode: false });
  ctx.window = ctx;
  vm.runInContext(app.slice(start, end), ctx);
  return ctx.lcSeparationHandoffReady;
}

test('194 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-24-deep-local-198'));
  assert.ok(read('simulation.html').includes('deep-local-198'));
  assert.ok(!read('simulation.html').includes('deep-local-195'));
});

test('194 handoff gate: commanded return + solver done bypasses sep+30, normal keeps it', () => {
  const ready = predicate();
  const snap = { phase: 'dragon-coast', t: 530, aborted: true, escape: null,
    events: [{ type: 'dragonsep', t: 519.5 }] };
  // Frozen snap 530 < 519.5+30, launch clock also behind: old gate false.
  assert.equal(ready({ t: 529, done: false, mission: { done: false, events: snap.events } }, snap), false);
  assert.equal(ready({ t: 529, done: true, mission: { done: true, events: snap.events } }, snap), true);
  // Normal separation: solver done alone does not bypass sep+30.
  const normal = { ...snap, aborted: false };
  assert.equal(ready({ t: 529, done: true, mission: { done: true, events: snap.events } }, normal), false);
  assert.equal(ready({ t: 550, done: true, mission: { done: true, events: snap.events } }, normal), true);
  // Escape never orbit-handoffs; disarmed continue never hands off.
  assert.equal(ready({ t: 600, done: true, mission: { done: true, events: snap.events } },
    { ...snap, escape: { fuelKg: 1 } }), false);
});

test('194 solver timeline: F9 orbit return click separates, done before sep+30', () => {
  const m = Falcon.createMission({ vehicle: 'falcon9', dragonMassKg: 12519,
    dragonFuelKg: 2562, dragonOnboardKg: 2562, dragonKitKg: 0,
    stage1ReserveKg: 15000, targetAltitudeM: 200000 });
  let s;
  while (m.t < 464 && !m.done) s = m.step(0.1);
  assert.equal(s.phase, 'orbit');
  assert.equal(Math.round(s.orbit.periapsisAltitude / 1000), 187);
  assert.equal(Math.round(s.orbit.apoapsisAltitude / 1000), 198);
  // Gate click was queued behind worker batches and applied ~T+519.
  while (m.t < 519.5 && !m.done) s = m.step(0.1);
  m.command({ abort: true, dragonReturn: true });
  s = m.snapshot();
  assert.equal(s.phase, 'dragon-coast');
  assert.equal(s.aborted, true);
  while (!m.done && m.t < 900) s = m.step(0.1);
  const sep = m.events.find(e => e.type === 'dragonsep');
  assert.ok(sep && Math.abs(sep.t - 519.5) < 0.2, `sep ${sep?.t}`);
  assert.ok(s.t < sep.t + 30, `done ${s.t} must precede sep+30 ${sep.t + 30}`);
  assert.ok(Math.abs(s.t - 530.1) < 1, `done t ${s.t}`);
  const ready = predicate();
  assert.equal(ready({ t: 529, done: true, mission: m }, s), true);
});

test('194 guidance: return-deorbit from 187x198 drops perigee into entry corridor', () => {
  const mu = P.bodies.earth[1], RE = P.bodies.earth[0];
  const rp = RE + 187000, ra = RE + 198000, a = (rp + ra) / 2;
  const s = P.start([rp, 0, 0], [0, Math.sqrt(mu * (2 / rp - 1 / a)), 0]);
  s.propulsion = { dryKg: 9957, fuelKg: 2562, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0, returnToEarth: true, guidancePhase: 'return-deorbit',
    heatShield: 'leo' };
  P.beginEarthReturn(s, 1, 'leo');
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu, radius: RE };
  const moon = { id: 'moon', p: [384400000, 0, 0], v: [0, 1022, 0],
    mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
  let t = 0;
  while (t < 3 * 86400 && s.propulsion.guidancePhase === 'return-deorbit') {
    P.step(s, 5, { p: earth.p, v: earth.v }, [earth, moon], P.G0, 30000);
    t += 5;
  }
  assert.equal(s.propulsion.guidancePhase, 'return-coast',
    `phase ${s.propulsion.guidancePhase} after ${t}s fuel ${s.propulsion.fuelKg}`);
  assert.ok(s.propulsion.fuelKg < 2562 && s.propulsion.fuelKg > 2000,
    `deorbit fuel remaining ${s.propulsion.fuelKg}`);
  console.log(`194 deorbit: return-coast after ${t}s, fuel ${s.propulsion.fuelKg.toFixed(1)}kg, usedDv ${s.propulsion.usedDeltaVMps.toFixed(1)}m/s`);
});

test('194 labels: commanded return is not Mission aborted / parking orbit', () => {
  const app = read('app.js');
  assert.match(app, /Dragon return — deorbit armed/);
  assert.match(app, /snap\.aborted\?'Dragon return — deorbit burn':target==='earth'\?'Earth parking orbit'/);
  assert.match(read('simulation-app.js'), /returnSolverDone/);
});
