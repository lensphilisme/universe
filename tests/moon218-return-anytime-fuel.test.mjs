import assert from 'node:assert/strict';
import { test } from 'node:test';
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon218 anytime-return, warn-and-allow fuel pin (local only).
 * Synthetic states only; asserts TRUE current behaviour of
 * returnCorrectionPlan + the return phase machine when fuel
 * cannot afford the priced corridor correction. Owner rule:
 * warn, never block/refuse; physics decides.
 *
 * Measured 2026-12-25, re-pinned after the TEI corridor
 * change (vector Newton MCC solver, entry corridor gamma
 * -7.0..-5.6 deg targeting -6.3; dry 10,487 kg, Isp 300 s,
 * 1,600 N). Cheaper prices verified, not just blessed: the
 * full-fuel state-B plan at the new 23.74 m/s lands
 * predicted perigee 65.5 km (65 km target), and a state
 * truly inside the corridor (gamma -6.24 deg) still prices
 * free-return dv 0 even dry, while the old 65 km-perigee
 * state (gamma -5.39 deg, shallow of the corridor) now
 * prices a 0.56 m/s along-track trim to gamma -6.29 deg.
 *  - avail is exact rocket equation; affordable <=>
 *    needed <= avail - 5 (5 m/s reserve withheld).
 *  - Unaffordable plan scales dv to exactly max(0, avail-5),
 *    direction preserved, needed > avail, affordable=false.
 *    60 kg: avail 16.78, dv 11.78. 30 kg: avail 8.40,
 *    dv 3.40. 10 kg: avail 2.80, dv 0 (reserve eats it all).
 *    0 kg: avail 0, dv 0. Never throws in any case below.
 *  - Flown return-coast / return-transfer with 60 kg burns
 *    exactly the scaled 11.78 m/s, lands in return-coast
 *    with 17.84 kg (~the 5 m/s reserve) still aboard, and
 *    latches _returnWarning naming needed (24 m/s) vs
 *    available (17 m/s).
 *  - Zero fuel: correction/TEI/deorbit/entry-skip-out all
 *    hand to return-coast; coast/transfer stay and coast
 *    honestly (usedDv 0, energy drift ~1.2e-7 over 1,800 s),
 *    warning latched, no burn invented, no phase stuck in a
 *    burning phase. Free-return corridor prices dv 0 and
 *    affordable=true even dry.
 *  - Re-press (returnPhaseFor) is identity for every
 *    return-* phase and earth-entry; mid-burn re-press does
 *    not restart the burn, re-price, or reset latches.
 *
 * GAPS pinned as-is (not endorsed):
 *  G1 FIXED moon229: needed is priced priceBurn (finite burn
 *     at current mass regardless of tank), so dry needed =
 *     funded needed (23.74 m/s), dry shallow trim needed
 *     0.5625 / affordable=false. Flown burn still fuel-gated.
 *  G2 FIXED 240: needed is the true corridor price (pricing-
 *     only Newton past the dvCap): 100 Mm circular needed
 *     ~1,307 m/s (analytic vis-viva ~1,303) landing predicted
 *     perigee ~67 km; flown dv stays the 90 m/s cap tranche,
 *     perigee 77,339 km, neededCapped=true.
 *  G3 avail < 5 m/s burns nothing (10 kg aboard, dv 0): the
 *     reserve floor, not physics, decides.
 *  G4 Partial burn deferral: return-coast only starts the
 *     scaled burn if it lands in corridor or improves perigee
 *     error >=25% (perigee <3,000 km / dv<=40 / total<90);
 *     a far-miss partial is deferred and re-priced every 3 h
 *     with only the warning latched. (Not flown here; the
 *     200 Mm state improves 996 -> 526 km and does burn.)
 *  G5 FIXED moon229: return-deorbit warns on short fuel.
 *  G6 FIXED moon229: NaN fuel sanitises to avail/dv 0 with
 *     needed still priced; negative fuel clamps to avail 0.
 */

const muE = P.bodies.earth[1], RE = P.bodies.earth[0];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: RE };
const moon = { id: 'moon', p: [-384400000, 0, 0], v: [0, -1022, 0],
  mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
const DRY = 10487, ISP = 300;
const availOf = fuelKg =>
  ISP * P.G0 * Math.log((DRY + Math.max(0, fuelKg)) / DRY);

function ship(p, v, prop = {}) {
  const s = P.start(p, v);
  s.propulsion = { dryKg: DRY, fuelKg: 0, ispS: ISP,
    thrustN: 1600, usedDeltaVMps: 0, returnToEarth: true,
    destinationId: 'earth', ...prop };
  return s;
}
/* State A: 100 Mm circular, perigee alt ~93,045 km (far miss,
 * clear of the Moon). State B: apoapsis 200 Mm, perigee alt
 * ~996 km. Corridor state: apoapsis 200 Mm, perigee alt
 * 45 km, gamma ~-6.24 deg (inside -7.0..-5.6 free-return
 * corridor). Shallow state: perigee alt 65 km, gamma
 * ~-5.39 deg (shallow of corridor, trim regime). */
function stateA(prop) {
  const r = 1e8;
  return ship([r, 0, 0], [0, Math.sqrt(muE / r), 0], prop);
}
function apoState(rpAlt, prop) {
  const ra = 2e8, rp = RE + rpAlt, a = (rp + ra) / 2;
  return ship([ra, 0, 0],
    [0, Math.sqrt(muE * (2 / ra - 1 / a)), 0], prop);
}
const planOf = s =>
  P.returnCorrectionPlan(s, earth, moon, P.moonPredictor(earth, moon));
function fly(s, steps, dt) {
  const phases = [];
  for (let i = 0; i < steps; i++) {
    P.step(s, dt, { p: earth.p, v: earth.v }, [earth, moon],
      P.G0, 30000);
    const ph = s.propulsion.guidancePhase;
    if (phases[phases.length - 1] !== ph) phases.push(ph);
  }
  return phases;
}
const near = (x, y, tol, msg) =>
  assert.ok(Math.abs(x - y) <= tol, `${msg}: ${x} vs ${y}`);

test('tiny fuel: plan scales dv to avail-5, affordable=false, needed>avail, never throws', () => {
  const cases = [
    // [fuelKg, dvMps, neededMps] measured on state A
    /* moon229: needed priced priceBurn = 90 cap (G2) at every
     * tank level; the old 41.02 was a truncated-burn artefact
     * (Newton vec 41, only ~16 could actually burn). */
    [60, 11.784271063656725, 1307.3], /*240 true price*/
    [30, 3.4041049341002, 1307.3],
    [10, 0, 1307.3], // G3: reserve floor eats avail 2.80
    [0, 0, 1307.3],
  ];
  const dirs = [];
  for (const [fuelKg, dv, needed] of cases) {
    let plan;
    assert.doesNotThrow(() => { plan = planOf(stateA({ fuelKg })); },
      `fuel ${fuelKg} must not throw/block`);
    near(plan.availMps, availOf(fuelKg), 1e-9, 'avail rocket eq');
    near(plan.dvMps, dv, 1e-6, `fuel ${fuelKg} scaled dv`);
    near(plan.dvMps, Math.max(0, plan.availMps - 5), 1e-9,
      'dv = max(0, avail-5)');
    near(plan.neededMps, needed, 1, `fuel ${fuelKg} needed`); /*240*/
    assert.ok(plan.neededMps > plan.availMps,
      `needed ${plan.neededMps} > avail ${plan.availMps}`);
    assert.equal(plan.affordable, false);
    assert.equal(plan.affordable,
      plan.neededMps <= plan.availMps); /*240 corridor-now*/
    assert.equal(plan.mode, 'correction');
    near(Math.hypot(...plan.vec), plan.dvMps, 1e-9, '|vec| = dv');
    near(plan.basePerigeeKm, 93045.19, 1, 'base perigee km');
    if (plan.dvMps > 0) {
      dirs.push(plan.vec.map(x => x / plan.dvMps));
      assert.ok(plan.perigeeKm < plan.basePerigeeKm,
        'partial burn moves perigee toward corridor');
    } else {
      assert.ok(plan.vec.every(x => x === 0),
        'scaled vec is zero (components may be -0)');
      near(plan.perigeeKm, plan.basePerigeeKm, 1e-6,
        'zero dv predicts the base trajectory');
    }
  }
  /* Scaling preserves burn direction: 60 vs 30 kg unit vecs
   * agree to ~1e-5 (residual is predictor mass, not scaling). */
  for (let i = 0; i < 3; i++)
    near(dirs[0][i], dirs[1][i], 1e-3, `direction[${i}] preserved`);
});

test('full fuel affords the capped plan; free-return zero even dry; shallow trims', () => {
  const full = planOf(stateA({ fuelKg: 20000 }));
  assert.equal(full.affordable, true);
  near(full.availMps, 3139.591059187318, 1e-6, 'full avail');
  near(full.neededMps, 1326.5, 2, '240 G2: true corridor price');
  assert.equal(full.neededCapped, true);
  near(full.neededPerigeeKm, 67.8, 2, '240 priced burn lands perigee');
  near(full.dvMps, 90, 1e-9, 'flown dv stays dvCap tranche');
  near(full.perigeeKm, 77338.91, 1, 'capped tranche still far');
  assert.equal(full.mode, 'correction');

  /* Inside the corridor (gamma -6.24 deg): free return,
   * dv 0 even dry — no trim burned chasing predictor noise. */
  for (const fuelKg of [0, 60]) {
    const free = planOf(apoState(45000, { fuelKg }));
    assert.equal(free.mode, 'free-return');
    assert.equal(free.dvMps, 0);
    assert.equal(free.neededMps, 0);
    assert.equal(free.affordable, true,
      'dry free-return is not warned/blocked');
    near(free.perigeeKm, 40, 2, 'free perigee km');
    near(free.gammaDeg, -6.24, 0.05, 'free gamma deg');
  }

  /* Shallow of the corridor (gamma -5.39 deg): 1-D
   * along-track trim to the -6.3 deg target, 0.56 m/s.
   * Dry (moon229): needed priced honestly, dv scaled to 0,
   * affordable=false — warn, never block. */
  const trim = planOf(apoState(65000, { fuelKg: 60 }));
  assert.equal(trim.mode, 'correction-corridor');
  assert.equal(trim.trim, true);
  near(trim.dvMps, 0.5625, 1e-9, 'shallow trim dv');
  near(trim.neededMps, trim.dvMps, 1e-9, 'trim needed = dv');
  assert.equal(trim.affordable, true);
  near(trim.baseGammaDeg, -5.39, 0.05, 'shallow base gamma');
  near(trim.gammaDeg, -6.29, 0.05, 'trimmed gamma on target');
  near(trim.perigeeKm, 38.78, 1, 'trimmed perigee km');
  const dryTrim = planOf(apoState(65000, { fuelKg: 0 }));
  assert.equal(dryTrim.mode, 'correction-corridor');
  assert.equal(dryTrim.dvMps, 0);
  near(dryTrim.neededMps, 0.5625, 1e-9, 'moon229 dry needed priced');
  assert.equal(dryTrim.affordable, false);
  near(dryTrim.gammaDeg, -5.39, 0.05,
    'moon229 flown dv 0: gamma stays shallow, needed priced');
});

test('state B partial improves perigee monotonically; dry price honest (moon229)', () => {
  const p60 = planOf(apoState(1e6, { fuelKg: 60 }));
  const p30 = planOf(apoState(1e6, { fuelKg: 30 }));
  const p0 = planOf(apoState(1e6, { fuelKg: 0 }));
  for (const [plan, dv, needed, peri] of [
    [p60, 11.784271063656725, 23.742889, 526],
    [p30, 3.4041049341002, 23.742889, 859],
    [p0, 0, 23.742889, 996], /* moon229 dry needed = funded needed */
  ]) {
    assert.equal(plan.affordable, false);
    assert.ok(plan.neededMps > plan.availMps);
    near(plan.dvMps, dv, 1e-6, 'scaled dv');
    near(plan.neededMps, needed, 0.05, 'needed');
    near(plan.perigeeKm, peri, 2, 'predicted perigee km');
    near(plan.basePerigeeKm, 996, 2, 'base perigee km');
  }
  assert.ok(p60.perigeeKm < p30.perigeeKm &&
    p30.perigeeKm < p0.perigeeKm,
    'more aboard -> closer to 65 km corridor, never refused');

  /* The cheaper 23.74 m/s price is real, not an underprice:
   * fully funded it lands predicted perigee on the 65 km
   * target (gamma -5.14 deg, shallow of the free corridor,
   * so a later entry trim is still expected on coast). */
  const full = planOf(apoState(1e6, { fuelKg: 2000 }));
  assert.equal(full.mode, 'correction-corridor');
  assert.equal(full.affordable, true);
  near(full.neededMps, 23.742889, 1e-4, 'full needed');
  near(full.dvMps, full.neededMps, 1e-9, 'full dv = needed');
  near(full.perigeeKm, 65.46, 1, 'full perigee on 65 km target');
  near(full.gammaDeg, -5.14, 0.05, 'full gamma shallow of corridor');
});

test('weird propulsion values never throw (G6)', () => {
  const neg = planOf(stateA({ fuelKg: -50 }));
  assert.equal(neg.availMps, 0);
  assert.equal(neg.dvMps, 0);
  assert.equal(neg.affordable, false);
  const noIsp = planOf(stateA({ fuelKg: 30, ispS: 0 }));
  near(noIsp.availMps, availOf(30), 1e-9, 'Isp fallback 300 s');
  near(noIsp.dvMps, 3.4041049341002, 1e-6, 'fallback scaled dv');
  let nan;
  assert.doesNotThrow(() => { nan = planOf(stateA({ fuelKg: NaN })); });
  assert.equal(nan.availMps, 0, 'moon229 NaN fuel sanitised');
  assert.equal(nan.dvMps, 0);
  assert.ok(nan.neededMps > 0, 'moon229 needed still priced');
  assert.equal(nan.affordable, false);
});

test('flown tiny-fuel return-coast burns exactly the scaled dv, warns, keeps reserve', () => {
  const s = apoState(1e6, { fuelKg: 60, guidancePhase: 'return-coast' });
  const phases = fly(s, 30, 60);
  assert.deepEqual(phases, ['return-correction', 'return-coast']);
  near(s.propulsion.usedDeltaVMps, 11.784271063656725, 1e-6,
    'burned exactly avail-5, no more');
  near(s.propulsion.fuelKg, 17.838093743381968, 1e-6,
    'reserve fuel remains aboard');
  assert.equal(s.propulsion._returnWarning,
    'Return correction needs 24 m/s, available 17 m/s — ' +
    'burning what is aboard toward the entry corridor; ' +
    'physics decides.');
  assert.equal(s.propulsion._returnPlan.affordable, false);
  near(s.propulsion._returnPlan.neededMps, 23.74, 0.05, 'plan needed');
});

test('flown tiny-fuel return-transfer abort burns the scaled dv, never no-ops', () => {
  const s = apoState(1e6,
    { fuelKg: 60, guidancePhase: 'return-transfer' });
  const phases = fly(s, 10, 60);
  assert.deepEqual(phases, ['return-correction', 'return-coast']);
  near(s.propulsion.usedDeltaVMps, 11.784271063656725, 1e-6,
    'transfer abort burned scaled dv');
  assert.match(s.propulsion._returnWarning,
    /needs 24 m\/s, available 17 m\/s/);
});

test('zero-fuel return phases hand to coast / coast honestly, warning latched', () => {
  // return-coast: stays, no invented burn, gravity-only motion.
  const coast = apoState(1e6,
    { fuelKg: 0, guidancePhase: 'return-coast' });
  const ra = 2e8, rp = RE + 1e6, a = (rp + ra) / 2;
  const va = Math.sqrt(muE * (2 / ra - 1 / a));
  const eps0 = va * va / 2 - muE / ra;
  assert.deepEqual(fly(coast, 30, 60), ['return-coast']);
  assert.equal(coast.propulsion.usedDeltaVMps, 0);
  assert.equal(coast.propulsion.fuelKg, 0);
  assert.equal(coast.propulsion.noFuel, true);
  assert.equal(coast.propulsion._returnWarning,
    'Return correction needs 24 m/s, available 0 m/s — ' +
    'physics decides.'); // moon229: dry price = funded 23.74
  assert.equal(coast.propulsion._returnPlan.dvMps, 0);
  assert.equal(coast.propulsion._returnPlan.affordable, false);
  const rKm = P.norm(coast.p) / 1000, v = P.norm(coast.v);
  near(rKm, 199984.98, 0.5, 'fell 15 km from apoapsis in 1,800 s');
  assert.ok(v > va, 'speed grows under gravity alone');
  const eps = v * v / 2 - muE / P.norm(coast.p);
  assert.ok(Math.abs(eps - eps0) / Math.abs(eps0) < 1e-6,
    'coast energy conserved (no hidden thrust)');

  // Burning phases never stick dry: correction and TEI -> coast.
  for (const extra of [
    { guidancePhase: 'return-correction', _retCorrDv: 10,
      _retCorrVec: [0, -10, 0] },
    { guidancePhase: 'return-tei', _teiDv: 300 },
  ]) {
    const s = apoState(1e6, { fuelKg: 0, ...extra });
    const phases = fly(s, 5, 60);
    assert.equal(phases[phases.length - 1], 'return-coast',
      `${extra.guidancePhase} dry -> return-coast`);
    assert.equal(s.propulsion.usedDeltaVMps, 0);
    assert.equal(s.propulsion.fuelKg, 0);
  }

  // Dry deorbit -> coast; tiny-fuel deorbit burns retrograde
  // with short-fuel warning latched (moon229 G5 fixed).
  const rPark = RE + 400e3, vPark = Math.sqrt(muE / rPark);
  const dry = ship([rPark, 0, 0], [0, vPark, 0],
    { fuelKg: 0, guidancePhase: 'return-deorbit' });
  assert.deepEqual(fly(dry, 5, 10), ['return-coast']);
  assert.equal(dry.propulsion.usedDeltaVMps, 0);
  const tiny = ship([rPark, 0, 0], [0, vPark, 0],
    { fuelKg: 30, guidancePhase: 'return-deorbit' });
  assert.deepEqual(fly(tiny, 5, 10), ['return-deorbit']);
  near(tiny.propulsion.usedDeltaVMps, 7.616582807801405, 1e-6,
    'deorbit burns what is aboard');
  assert.ok(tiny.propulsion.fuelKg < 30);
  assert.match(tiny.propulsion._returnWarning,
    /Return deorbit needs ~\d+ m\/s at apoapsis, available \d+ m\/s/,
    'moon229 G5: deorbit short-fuel warns, burn unchanged');

  // Entry skip-out dry -> coast (re-arms, never orbits in entry).
  const skip = ship([RE + 200e3, 0, 0], [300, 7500, 0],
    { fuelKg: 0, guidancePhase: 'earth-entry' });
  assert.deepEqual(fly(skip, 3, 10), ['return-coast']);
  assert.equal(skip.propulsion.usedDeltaVMps, 0);

  // Dry transfer abort coasts in phase, priced + warned, no burn.
  const tr = apoState(1e6,
    { fuelKg: 0, guidancePhase: 'return-transfer' });
  assert.deepEqual(fly(tr, 10, 60), ['return-transfer']);
  assert.equal(tr.propulsion.usedDeltaVMps, 0);
  assert.match(tr.propulsion._returnWarning,
    /needs 24 m\/s, available 0 m\/s/,
    'moon229 dry transfer warning prices real needed');
});

test('re-press preserves every return phase and mid-burn latches', () => {
  for (const phase of ['return-wait', 'return-tei-armed',
    'return-tei', 'return-coast', 'return-correction',
    'return-deorbit', 'return-transfer', 'return-mars',
    'earth-entry'])
    assert.equal(P.returnPhaseFor(phase, 'moon'), phase,
      `re-press preserves ${phase}`);
  assert.equal(P.returnPhaseFor('transfer', 'moon'),
    'return-transfer');
  assert.equal(P.returnPhaseFor('lunar-orbit', 'moon'),
    'return-wait');
  assert.equal(P.returnPhaseFor('mars-cruise', 'mars'),
    'return-mars');

  /* Mid-burn re-press: burn is not restarted (total stays the
   * scaled 11.78, not 2x), plan object and pricing latch are
   * untouched, phase completes correction -> coast. */
  const s = apoState(1e6, { fuelKg: 60, guidancePhase: 'return-coast' });
  fly(s, 1, 10);
  assert.equal(s.propulsion.guidancePhase, 'return-correction');
  const planRef = s.propulsion._returnPlan;
  const atRef = s.propulsion._retCorrAt;
  const warnRef = s.propulsion._returnWarning;
  assert.ok(s.propulsion.usedDeltaVMps > 0 &&
    s.propulsion.usedDeltaVMps < 11.784271063656725,
    're-press lands mid-burn');
  for (let i = 0; i < 3; i++) {
    s.propulsion.guidancePhase = P.returnPhaseFor(
      s.propulsion.guidancePhase, s.propulsion.destinationId);
    s.propulsion.returnToEarth = true;
    fly(s, 1, 10);
    assert.equal(s.propulsion._returnPlan, planRef,
      're-press does not re-price');
    assert.equal(s.propulsion._retCorrAt, atRef,
      're-press does not reset correction latch');
    assert.equal(s.propulsion._returnWarning, warnRef);
  }
  fly(s, 30, 10);
  assert.equal(s.propulsion.guidancePhase, 'return-coast');
  near(s.propulsion.usedDeltaVMps, 11.784271063656725, 1e-6,
    'one scaled burn total despite re-presses');
  near(s.propulsion.fuelKg, 17.838093743381968, 1e-6,
    'reserve untouched by re-press');
});
