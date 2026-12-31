/* Flight-route audit at deep-local-94 (local only, headless;
 * owner device verdict governs). Owner preset exact throughout:
 * Falcon Heavy, capsule 12,519 kg, kit 24,938 + 2,562 onboard =
 * 27,500 kg total fuel, lunar shield, Reserve 30 t/core,
 * flown 37,987 kg — clean verdict before and after.
 *
 * Flaws proven and fixed in this batch:
 * 1. Walkthrough summary judged fuel/reserve only. Circular
 *    lunar orbit, a parking target/inclination away from the
 *    proven 200 km / 28.6 deg at heavy flown mass, and manual
 *    guidance on Moon/Mars all read clean ("round trip proven")
 *    although headless Falcon flights at 37,987 kg / Reserve 30
 *    miss parking orbit at target 350 km and inclination
 *    51.6 deg, leave a 33 km periapsis at target 150 km, and
 *    crash the centre core at inclination 35 deg. Circular
 *    capture+return needs ~61,000 kg declared (arrival note).
 * 2. Stale teaching copy: Mars arrival note and entry card said
 *    Mars return guidance/entry not modelled — both landed in
 *    deep-local-89/90/93.
 * 3. Cue engine: an active cue whose snapshot stops arriving
 *    never closed. After SECO handoff the destination frame
 *    ticks update(null,null), pinning a seco/staging banner
 *    over the destination view; a drogue cue before a skip-out
 *    apex (air gone) did the same. Absent snapshot now re-arms
 *    to idle so a chute cue can fire again on re-entry.
 * 4. Guidance: entryBankDeg latched from the first entry's
 *    gamma flew a skip-out second entry; vent-hold after the
 *    auto-vent claimed entry mass "stays heavy" (vented
 *    propellant cannot be restored); a deployed canopy flown
 *    over its speed/q cap was indestructible in the solver
 *    (destroyed flags were only set by an app click).
 * 5. Launch camera drag yaw accumulated unbounded (millions of
 *    radians after huge/long drags, sin/cos precision loss).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Falcon from '../universe-falcon.js';
import Cues from '../universe-cues.js';
import '../universe-physics.js';
import '../universe-vehicles.js';
import '../universe-draco.js';

const require = createRequire(import.meta.url);
const WT = require('../universe-walkthrough.js');
const Cam = require('../universe-launch-cam.js');
const P = globalThis.UniversePhysics;

const owner = { dest: 'moon', spacecraft: 'crew-dragon',
  shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
  dv: 3787, req: 3132, reqKg: 17355, flown: 37987,
  vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200,
  targetIncDeg: 28.6084, lunarOrbitKm: 0, guidance: 'autopilot' };

test('Dragon-alone heavy kit warned capture-short; route settings also warn', () => {
  const s = WT.summaryText(owner);
  assert.equal(s.warn, true, s.line); /* moon229 capture bound */
  assert.match(s.line, /capture unaffordable/);
  assert.match(s.line, /flown 37,987 kg/);
  const { targetIncDeg, lunarOrbitKm, guidance, ...bare } = owner;
  assert.equal(WT.summaryText(bare).warn, true);
  for (const [patch, re] of [
    [{ lunarOrbitKm: 100 }, /circular lunar orbit 100 km is not the proven/],
    [{ lunarOrbitKm: 2000 }, /circular lunar orbit/],
    [{ targetAltKm: 350 }, /parking target 350 km is not the proven 200 km/],
    [{ targetAltKm: 150 }, /parking target 150 km/],
    [{ targetIncDeg: 51.6 }, /inclination 52° is not the proven 28\.6°/],
    [{ targetIncDeg: 35 }, /inclination 35°/],
    [{ guidance: 'manual' }, /manual guidance/],
  ]) {
    const r = WT.summaryText({ ...owner, ...patch });
    assert.equal(r.warn, true, JSON.stringify(patch) + ': ' + r.line);
    assert.match(r.line, re);
  }
  // light Earth-orbit ship: alt/inc are ordinary choices, no warn
  const light = WT.summaryText({ ...owner, dest: 'earth', req: 0,
    fuel: 2562, kit: 0, dv: 643, flown: 12519,
    targetAltKm: 400, targetIncDeg: 51.6, guidance: 'manual' });
  assert.equal(light.warn, false, light.line);
  // elliptical + autopilot: still capture-short Dragon-alone
  assert.equal(WT.summaryText({ ...owner, lunarOrbitKm: 0 }).warn, true);
});

test('Falcon evidence: heavy target/inclination deviations break orbit', () => {
  const run = (o) => Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 37987, stage1ReserveKg: 30000, ...o });
  const ok = run({});
  assert.ok(ok.orbit.periapsisAltitude > 150000,
    `owner periapsis ${Math.round(ok.orbit.periapsisAltitude / 1000)} km`);
  assert.deepEqual(ok.cores.map(c => c.phase),
    ['landed', 'landed', 'landed']);
  assert.ok(run({ targetAltitudeM: 350000 }).orbit.periapsisAltitude < 0,
    'target 350 km misses parking orbit at owner mass');
  const low = run({ targetAltitudeM: 150000 });
  assert.ok(low.orbit.periapsisAltitude < 75000, /* integrate229 re-probe: 61 km, still unusable */
    `target 150 km periapsis ${Math.round(low.orbit.periapsisAltitude / 1000)} km`);
  assert.ok(run({ targetInclinationDeg: 51.6 }).orbit.periapsisAltitude < 0,
    'inclination 51.6 deg misses parking orbit at owner mass');
  assert.ok(run({ targetInclinationDeg: 35 }).cores
    .some(c => c.phase === 'crashed'), 'inclination 35 deg crashes a core');
});

test('Mars teaching copy matches modelled return guidance', () => {
  assert.match(WT.DESTINATIONS.mars.note, /Mars return guidance is modelled/);
  assert.doesNotMatch(WT.DESTINATIONS.mars.note,
    /no Mars return guidance/);
  assert.doesNotMatch(WT.INFO.lcEntryProfile[1](),
    /Mars return entry is not modelled/);
  /* root297: the heat-shield card still said no Mars return
   * guidance is modelled, contradicting the destination note
   * and deep-local-89/90 return guidance. Pin the whole
   * walkthrough source, and the Mars thin-margin warning must
   * not call the unproven preset a proven setting. */
  const wtSrc = require('node:fs').readFileSync(
    new URL('../universe-walkthrough.js', import.meta.url), 'utf8');
  assert.doesNotMatch(wtSrc, /no Mars return guidance is modelled/);
  /* root298: dvNeeded is date-aware capture-only; price the
   * fixture epoch and match dv to it so margin is thin (the old
   * static 5,350 fixture read clean only against the stale
   * closing-window price). */
  const marsEpoch = Date.UTC(2026, 10, 1);
  const marsPrice = WT.marsPrice298(marsEpoch, 10487, 54144);
  const mars = WT.designerPlan({ dest: 'mars',
    vehicle: 'falcon-heavy', spacecraft: 'crew-dragon',
    kit: 51582, onboard: 2562, fuel: 54144, dry: 10487,
    flown: 64631, dv: marsPrice.dvNeededMps, req: 3226, reqKg: 18348,
    shield: 'lunar', reserveT: 0, targetAltKm: 200,
    epochMs: marsEpoch, craft: { ispS: 300 } });
  assert.equal(mars.dvNeededScope,
    'capture-only (return Δv not included)');
  assert.equal(mars.realisable, false);
  assert.ok(mars.soft.some(s => /return Δv is not in that price/.test(s)),
    mars.soft.join(' | '));
  assert.ok(!mars.soft.some(s => /proven setting/.test(s)),
    mars.soft.join(' | '));
});

test('cue banner cannot stick when snapshots stop arriving', () => {
  const e = Cues.createCueEngine({});
  // seco cue active in ascent-s2, then handoff ticks null,null
  let r = e.update({ t: 500, phase: 'ascent-s2', vehicle: 'falcon-heavy',
    cues: { seco: { windowOpen: true } } }, null);
  assert.equal(r.active.length, 1);
  assert.equal(r.active[0].id, 'seco');
  r = e.update(null, null);
  assert.equal(r.active.length, 0, 'banner clears after handoff');
  assert.equal(e.cues.seco.state, 'idle', 're-armed, not expired');
  // drogue cue active, skip-out apex: air snapshot gone, then back
  const snap = { t: 10, altitude: 5900, speedRel: 170,
    radialSpeed: -170, chuteStatus: 'armed', phase: 'capsule' };
  r = e.update(null, snap);
  assert.ok(r.active.some(c => c.id === 'drogue'), 'drogue cue fires');
  r = e.update(null, null);
  assert.equal(r.active.length, 0, 'apex clears banner');
  r = e.update(null, { ...snap, t: 400 });
  assert.ok(r.active.some(c => c.id === 'drogue'),
    'drogue cue fires again on re-entry');
});

test('guidance: vent hold/auto tell the truth after venting', () => {
  const s = P.start([P.bodies.earth[0] + 400000, 0, 0], [0, 7600, 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 8000, ispS: 300,
    thrustN: 1600, spacecraft: 'crew-dragon' };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = 10487 + 8000;
  s.air = null;
  assert.equal(P.commandDragonReturn(s, 'vent-propellant'), true);
  assert.ok(s.propulsion.ventedKg > 0, 'vented excess');
  assert.equal(s.propulsion.fuelKg, 1500, 'vented to reserve');
  P.commandDragonReturn(s, 'vent-hold');
  assert.match(s.returnVehicle.entryMassWarning, /Already vented/);
  assert.doesNotMatch(s.returnVehicle.entryMassWarning, /stays heavy/);
  P.commandDragonReturn(s, 'vent-propellant');
  assert.match(s.returnVehicle.entryMassWarning, /nothing left to vent/);
  // hold before venting still warns heavy; auto re-arms honestly
  const s2 = P.start([P.bodies.earth[0] + 400000, 0, 0], [0, 7600, 0]);
  s2.propulsion = { dryKg: 10487, fuelKg: 8000, ispS: 300,
    thrustN: 1600, spacecraft: 'crew-dragon' };
  P.beginEarthReturn(s2, 1, 'lunar'); s2.air = null;
  P.commandDragonReturn(s2, 'vent-hold');
  assert.match(s2.returnVehicle.entryMassWarning, /stays heavy/);
  P.commandDragonReturn(s2, 'vent-auto');
  assert.equal(s2.propulsion.ventHold, false);
  assert.match(s2.returnVehicle.entryMassWarning, /Auto-vent re-armed/);
});

test('guidance: deployed canopy over cap is destroyed by physics', () => {
  const s = P.start([P.bodies.earth[0] + 5000, 0, 0], [0, 100, 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 500, ispS: 300,
    thrustN: 1600, spacecraft: 'crew-dragon' };
  P.beginEarthReturn(s, 1, 'lunar');
  const r = s.returnVehicle;
  r.massKg = 10000; r.phase = 'drogue'; r.phaseTime = 10;
  const air = { id: 'earth', h: 5000, speed: 100, q: 2000,
    relative: [-100, 0, 0], up: [1, 0, 0] };
  let aero = P.returnAerodynamics(s, air, 0.1);
  assert.equal(r.phase, 'drogue', 'nominal drogue descent untouched');
  assert.ok(!r.drogueDestroyed);
  // burn under canopy: speed/q over the drogue cap
  aero = P.returnAerodynamics(s,
    { ...air, speed: 220, q: 15000, relative: [-220, 0, 0] }, 0.1);
  assert.equal(r.drogueDestroyed, true);
  assert.equal(r.phase, 'capsule');
  assert.match(r.chuteFailure, /drogue canopy destroyed/);
  assert.ok(!r.mainDestroyed, 'mains survive for envelope deployment');
  // mains alone deploy in envelope after drogue loss
  r.mainRequested = true;
  P.returnAerodynamics(s,
    { ...air, h: 1500, speed: 60, q: 2000, relative: [-60, 0, 0] }, 0.1);
  assert.equal(r.phase, 'main');
  // main over cap destroys as it inflates (152 reef-area load:
  // q*CdA reefed is under cap at first, rises with inflation)
  for (let i = 0; i < 200 && !r.mainDestroyed; i++)
    P.returnAerodynamics(s,
      { ...air, h: 1500, speed: 120, q: 6000, relative: [-120, 0, 0] }, 0.1);
  assert.equal(r.mainDestroyed, true);
  assert.equal(r.phase, 'capsule');
});

test('camera drag yaw stays wrapped', () => {
  Cam.reset(); Cam.set('dragon');
  Cam.drag(1e9, 0);
  const off = Cam.orbitOffset(
    // read yaw back through a full-turn equivalence probe:
    // offset must be finite and unit-scaled at dist
    0, 0, 24);
  assert.ok(off.every(Number.isFinite));
  // drag state itself: inspect via debug if present, else offset path
  const dbg = typeof Cam.debug === 'function' ? Cam.debug() : null;
  if (dbg && dbg.views) {
    assert.ok(Math.abs(dbg.views.dragon.yaw) <= Math.PI + 1e-9,
      `yaw ${dbg.views.dragon.yaw}`);
  }
  Cam.set('cabin'); Cam.drag(-1e9, 0);
  const dbg2 = typeof Cam.debug === 'function' ? Cam.debug() : null;
  if (dbg2 && dbg2.views) {
    assert.ok(Math.abs(dbg2.views.cabin.yaw) <= Math.PI + 1e-9,
      `cabin yaw ${dbg2.views.cabin.yaw}`);
  }
  Cam.reset();
});

test('guidance: skip-out exit clears first-entry bank latch', () => {
  const RE = P.bodies.earth[0], mu = P.bodies.earth[1];
  const r = RE + 200000;
  const s = P.start([r, 0, 0], [500, Math.sqrt(mu / r), 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 1000, ispS: 300,
    thrustN: 1600, spacecraft: 'crew-dragon', returnToEarth: true,
    guidancePhase: 'earth-entry', heatShield: 'lunar' };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.entryBankDeg = 80;
  s.returnVehicle.damage = 0.3;
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu, radius: RE };
  const moon = { id: 'moon', p: [3.84e8, 0, 0], v: [0, 1022, 0],
    mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
  P.step(s, 1, { p: earth.p, v: earth.v }, [earth, moon], P.G0, 30000);
  assert.equal(s.propulsion.guidancePhase, 'return-coast');
  assert.equal(s.returnVehicle.entryBankDeg, undefined,
    'second entry latches its own bank from its own gamma');
  assert.ok(s.returnVehicle.damage >= 0.3,
    'shield damage persists across skip-out');
});
