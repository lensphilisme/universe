import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

await import('../universe-components.js');
await import('../universe-draco.js');
await import('../universe-physics.js');
await import('../universe-guidance.js');
await import('../universe-sim.js');
await import('../universe-falcon.js');

const P = globalThis.UniversePhysics;
const Sim = globalThis.UniverseSim;
const F = globalThis.UniverseFalcon;
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const norm = v => Math.hypot(v[0], v[1], v[2]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

function harness(overrides = {}) {
  const a = app.indexOf('function lcMinimumDepartureDv(');
  const b = app.indexOf('function startLaunch()', a);
  assert.ok(a >= 0 && b > a, 'one-state slice present');
  const calls = [];
  const ctx = {
    console, Math, Number, Array, Object, String, Boolean, Set, Map,
    Date, JSON, Promise, setTimeout, clearTimeout,
    window: { UniversePhysics: P },
    document: { getElementById: () => ({ textContent: '', hidden: false, style: {}, click() {} }),
      body: { classList: { add() {}, remove() {} } } },
    S: { clock: { simMs: Date.UTC(2026, 11, 21, 6, 0, 0) },
      flight: { physicalTransfer: null, launchActive: true }, view: {} },
    skyReturnAll() {},
    D2R: Math.PI / 180,
    THREE: { Vector3: class {
      constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
      applyQuaternion(){return this;} /* identity orientation stub */
      clone(){return new this.constructor(this.x,this.y,this.z);}
      cross(v){return new this.constructor(this.y*v.z-this.z*v.y,this.z*v.x-this.x*v.z,this.x*v.y-this.y*v.x);}
      normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;this.x/=n;this.y/=n;this.z/=n;return this;}
      toArray(){return [this.x,this.y,this.z];}
    } },
    UniverseRealism: { BODIES: { earth: { radiusKm: 6371 } } },
    lcSpacecraft: () => ({ id:'crew-dragon', dryFloorKg:9957, ispS:300,
      thrustN:1600, thrusterCount:24, thrustPerThrusterN:400 }),
    canonicalBodyOrientation: () => [0, 0, 0, 1],
    physicalBody: () => [0, 0, 0],
    startPhysicalTransfer(to, opts) {
      calls.push({ to, opts });
      ctx.S.flight.physicalTransfer = { to, state: opts.flightState, epoch: opts.flightState.epochMs };
      return true;
    },
    ...overrides,
  };
  ctx.window.UniversePhysics = P;
  vm.createContext(ctx);
  vm.runInContext(app.slice(a, b) +
    '\n;globalThis.__x={lcSyncFlightState,lcContinueDragon,lcFuelPlan};', ctx);
  return { ctx, calls, ...ctx.__x };
}

const ignition = Date.UTC(2026, 11, 21, 6, 0, 0);
function launchState(snap, extra = {}) {
  return {
    launchEpoch: ignition,
    identity: { missionDestination: 'moon', declaredDragonFuel: 10000, payloadKg: 22519,
      spacecraftId: 'crew-dragon', heatShield: 'leo', lunarOrbitAltKm: 110 },
    continueArmed: true, handedOff: false, snap, ...extra,
  };
}
const coastSnap = (t = 670, extra = {}) => ({
  phase: 'dragon-coast', t, altitude: 200000, speed: 7790,
  position: [6571000, 0, 0], velocity: [0, 7790, 0],
  apoapsis: 200000, periapsis: 190000, feltG: 0,
  components: { capsule: { damage: 0.123, char: 0.4 }, stage2: { damage: 0.2 } },
  ...extra,
});

test('154 stamp and deleted conversion machinery', () => {
  assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-180'));
  for (const src of [app, read('universe-guidance.js'), read('universe-cabin-hero.js'),
      read('simulation-app.js')]) {
    assert.doesNotMatch(src, /buildHandoff|launchHandoff|missionElapsedOffset|handoffEpoch|rebaseReturnTimers|_handoffElapsed/);
  }
  assert.equal(P.handoffEpoch, undefined);
  assert.equal(P.rebaseReturnTimers, undefined);
  /* Staging no longer freezes the mission: launch step and
   * accumulator run at the clock step, state syncs every snapshot. */
  assert.match(app, /var launchStep=launchClockStep\(dt\)/);
  assert.doesNotMatch(app, /launchStep=st\.handoffStaging\?0/);
  assert.match(app, /st\.snap=snap;lcSyncFlightState\(st,snap\);/);
});

test('154 one state object from ignition: exact rigid transform, one clock', () => {
  const { lcSyncFlightState } = harness();
  const st = launchState(coastSnap(0, { position: [6371000, 0, 0], velocity: [0, 465, 0] }));
  const fs0 = lcSyncFlightState(st, st.snap);
  assert.equal(fs0.epochMs, ignition);
  assert.equal(fs0.elapsed, 0);
  assert.ok(Math.abs(norm(fs0.p) - 6371000) < 1e-6, 'pad radius preserved');
  assert.ok(Math.abs(norm(fs0.v) - 465) < 1e-9, 'pad speed preserved');

  const snap = coastSnap(670);
  const fs1 = lcSyncFlightState(st, snap);
  assert.equal(fs1, fs0, 'same object, never rebuilt');
  assert.equal(fs1.elapsed, 670, 'elapsed is seconds since ignition');
  assert.equal(fs1.epochMs + fs1.elapsed * 1000, ignition + 670000);
  assert.ok(Math.abs(norm(fs1.p) - norm(snap.position)) < 1e-6,
    'no radius forcing: ' + norm(fs1.p));
  assert.ok(Math.abs(norm(fs1.v) - norm(snap.velocity)) < 1e-9,
    'no velocity orthogonalisation: ' + norm(fs1.v));
  const dot = fs1.p[0] * fs1.v[0] + fs1.p[1] * fs1.v[1] + fs1.p[2] * fs1.v[2];
  const falconDot = snap.position[0] * snap.velocity[0] +
    snap.position[1] * snap.velocity[1] + snap.position[2] * snap.velocity[2];
  assert.ok(Math.abs(dot - falconDot) < 1e-3, 'flight-path angle preserved');
  assert.equal(fs1.componentSummaries.capsule.damage, 0.123,
    '153 component damage rides the same state');
  assert.equal(fs1.propulsion.fuelKg, 10000);
  assert.equal(fs1.missionElapsedOffset, undefined);
});

test('154 activation reads live state while staging runs (no freeze, no jump-back)', () => {
  let steps = null;
  const { ctx, calls, lcSyncFlightState, lcContinueDragon } = harness({
    anticipateStageHandoff(s) { steps = s; return true; },
  });
  const st = launchState(coastSnap(670));
  const before = lcSyncFlightState(st, st.snap);
  assert.equal(lcContinueDragon(st), true);
  assert.ok(Array.isArray(steps) && steps.length > 0, 'staging captured');
  /* Mission keeps flying during residency/UI staging. */
  st.snap = coastSnap(690, { position: [6400000, 1500000, 0], velocity: [-1700, 7600, 0] });
  lcSyncFlightState(st, st.snap);
  for (const step of steps) step.run();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].opts.flightState, before, 'identical state object activated');
  assert.equal(calls[0].opts.flightState.elapsed, 690,
    'activation uses live elapsed, not the frozen staging snapshot');
  assert.equal(ctx.S.flight.physicalTransfer.state, before);
  assert.equal(before.componentSummaries.capsule.damage, 0.123);
});

test('154 nominal Falcon orbit: transformed state keeps snapshot orbit', () => {
  const { lcSyncFlightState } = harness();
  const m = F.createMission({ vehicle: 'falcon9', dragonMassKg: 12519,
    stage1ReserveKg: 15000, targetAltitudeM: 200000, guidance: 'autopilot' });
  let snap;
  for (let i = 0; i < 9000; i++) {
    snap = m.step(0.1);
    if (snap.phase === 'dragon-coast') break;
  }
  assert.equal(snap.phase, 'dragon-coast', 'reaches dragon-coast t=' + snap.t);
  const st = launchState(snap, {
    identity: { missionDestination: 'earth', declaredDragonFuel: 0, payloadKg: 12519,
      spacecraftId: 'crew-dragon', heatShield: 'leo' } });
  const fs = lcSyncFlightState(st, snap);
  const relP = fs.p, relV = fs.v; /* harness Earth centre/velocity are zero */
  assert.ok(Math.abs(norm(relP) - norm(snap.position)) < 1e-6);
  assert.ok(Math.abs(norm(relV) - norm(snap.velocity)) < 1e-9);
  const el = Sim.orbitalElements(relP, relV, Sim.BODIES.earth.mu, Sim.BODIES.earth.radius);
  assert.ok(el.periapsisAltitude > 100000 && el.periapsisAltitude < 300000,
    'periapsis km ' + el.periapsisAltitude / 1000);
  assert.ok(el.apoapsisAltitude > 100000 && el.apoapsisAltitude < 300000,
    'apoapsis km ' + el.apoapsisAltitude / 1000);
  const raw = Sim.orbitalElements(snap.position, snap.velocity,
    Sim.BODIES.earth.mu, Sim.BODIES.earth.radius);
  assert.ok(Math.abs(el.periapsisAltitude - raw.periapsisAltitude) < 1,
    'periapsis preserved ' + raw.periapsisAltitude + ' -> ' + el.periapsisAltitude);
  assert.ok(Math.abs(el.apoapsisAltitude - raw.apoapsisAltitude) < 1,
    'apoapsis preserved ' + raw.apoapsisAltitude + ' -> ' + el.apoapsisAltitude);
  /* Inclination vs each frame's own pole (Falcon +Z, canonical +Y):
   * orbitalElements assumes +Z north, so compare h.pole directly. */
  const hRaw = raw.angularMomentum, hNew = el.angularMomentum;
  const incRaw = Math.acos(hRaw[2] / norm(hRaw));
  const incNew = Math.acos(hNew[1] / norm(hNew));
  assert.ok(Math.abs(incNew - incRaw) < 1e-9,
    'inclination vs pole preserved ' + incRaw + ' -> ' + incNew);
});

test('154 retarget/return preserve state identity and absolute timers (source)', () => {
  assert.match(app, /initial=old\.state;/);
  assert.match(app, /initial=opts\.flightState;/);
  assert.doesNotMatch(app, /initial=P\.start\(old\.state\.p,old\.state\.v\)/);
  assert.doesNotMatch(app, /initial=P\.start\(h\.p,h\.v\)/);
  assert.match(app, /initial\.lander\.departureWaitS=initial\.elapsed\+landingPlan\.waitS/);
  /* HUD/recorder read the one clock directly. */
  assert.match(app, /const met=Math\.max\(0,state\.elapsed\)/);
  assert.match(app, /t:Math\.round\(_f\.state\.elapsed\)/);
});
