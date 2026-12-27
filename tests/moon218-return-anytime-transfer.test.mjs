import assert from 'node:assert/strict';
import { test } from 'node:test';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon218 Return-anytime mid-transfer abort, pinned as-is
 * (local only; guidance/app untouched by this test).
 * Synthetic circular Moon, Earth at origin, ship on an
 * exact two-body conic (perifocal state, periapsis +x):
 * outbound / inbound Moon ellipse, free-return ellipse,
 * hyperbolic flyby. Return press = returnPhaseFor(
 * 'transfer') + returnToEarth, then UniversePhysics.step
 * must arm a correction burn or coast — never block.
 *
 * Honest gaps pinned below, NOT claimed fixed:
 *  - hyperbolic inbound, 20,000 km perigee: plan is priced
 *    (60 m/s cap, perigee 19,288 -> 18,846 km) but step
 *    defers it (not corridor, perigee > 3,000 km, dv > 40)
 *    and burns nothing in the first hour; re-price is 3 h.
 *  - hyperbolic inbound, 2,000 km perigee: 40 m/s cap moves
 *    perigee only ~42 km; step still burns the 25 m/s
 *    tranche (acts, corridor not reached by the plan).
 *  - dry ship: plan misreports neededMps=0 / affordable
 *    (predictor Jacobian is zero with no fuel to burn);
 *    step stays return-transfer, physics decides.
 * Re-pinned after the TEI corridor change (entry corridor
 * gamma -7.0..-5.6 deg targeting -6.3, vector Newton MCC,
 * 1-D along-track entry trims in 1.2 m/s tranches): the
 * old 65 km-perigee 'free return' (gamma -5.37 deg) is
 * shallow of the corridor and now prices a 12 m/s trim
 * (flown 1.2 m/s tranche in the first hour, <20 m/s trim
 * per moon218-tei/REPORT.md); a state truly inside the
 * corridor (50 km perigee, gamma -6.04 deg) still prices
 * free-return dv 0 and coasts burning nothing.
 *  - moon-impact base trajectory: pricing returns dv=0
 *    mode 'moon-impact'; step near the Moon hands to
 *    return-wait instead of pricing a correction. */

const mu = P.bodies.earth[1], Re = P.bodies.earth[0];
const muM = P.bodies.moon[1], Rm = P.bodies.moon[0];
const D = 384400e3, rate = Math.sqrt((mu + muM) / D ** 3);
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu, radius: Re, pole: [0, 0, 1] };
const moonAt = t => { const a = rate * t; return {
  id: 'moon',
  p: [D * Math.cos(a), D * Math.sin(a), 0],
  v: [-D * rate * Math.sin(a), D * rate * Math.cos(a), 0],
  mu: muM, radius: Rm }; };

/* Exact conic: rp periapsis radius, e eccentricity,
 * nu true anomaly (deg; >0 outbound, <0 inbound leg
 * before periapsis, 180..360 inbound after apoapsis). */
function conic(rp, e, nuDeg, fuelKg = 2000) {
  const p = rp * (1 + e), nu = nuDeg * Math.PI / 180;
  const r = p / (1 + e * Math.cos(nu)), k = Math.sqrt(mu / p);
  const s = P.start([r * Math.cos(nu), r * Math.sin(nu), 0],
    [-k * Math.sin(nu), k * (e + Math.cos(nu)), 0]);
  s.propulsion = { dryKg: 10487, fuelKg, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, destinationId: 'moon',
    spacecraft: 'crew-dragon', heatShield: 'lunar',
    guidancePhase: 'transfer' };
  return { s, r, vr: (s.p[0] * s.v[0] + s.p[1] * s.v[1]) / r };
}
const ellipse = (rp, ra, nu, fuel) =>
  conic(rp, (ra - rp) / (ra + rp), nu, fuel);
const hyper = (rp, vinf, nu, fuel) =>
  conic(rp, 1 + rp * vinf * vinf / mu, nu, fuel);
const price = s => P.returnCorrectionPlan(
  s, earth, moonAt(0), P.moonPredictor(earth, moonAt(0)));

function assertPlanShape(plan, label) {
  assert.ok(plan && typeof plan.mode === 'string', label);
  assert.equal(plan.vec.length, 3, label);
  for (const x of [...plan.vec, plan.dvMps, plan.neededMps,
      plan.availMps, plan.perigeeKm, plan.basePerigeeKm,
      plan.etaS])
    assert.ok(Number.isFinite(x), `${label} finite ${x}`);
  assert.ok(plan.gammaDeg === null ||
    Number.isFinite(plan.gammaDeg), `${label} gamma field`);
  assert.ok(plan.baseGammaDeg === null ||
    Number.isFinite(plan.baseGammaDeg), `${label} base gamma`);
  assert.ok(Math.abs(Math.hypot(...plan.vec) - plan.dvMps) < 1e-6,
    `${label} |vec| = dvMps`);
  assert.equal(typeof plan.affordable, 'boolean', label);
}

/* Step 1 h at 10 s with the Moon on its synthetic circle,
 * Return already pressed; record the phase trail. */
function stepReturn(s, seconds = 3600) {
  s.propulsion.returnToEarth = true;
  s.propulsion.guidancePhase =
    P.returnPhaseFor(s.propulsion.guidancePhase, 'moon');
  const fuel0 = s.propulsion.fuelKg, phases = [];
  for (let t = 0; t < seconds; t += 10) {
    P.step(s, 10, { p: earth.p, v: earth.v },
      [earth, moonAt(t)], P.G0, 30000);
    const ph = s.propulsion.guidancePhase;
    if (phases.at(-1) !== ph) phases.push(ph);
  }
  return { phases, fuelUsed: fuel0 - s.propulsion.fuelKg };
}

test('moon218 returnPhaseFor arms every phase, never no-ops', () => {
  const want = {
    'transfer': 'return-transfer',
    'lunar-orbit': 'return-wait', 'arrival': 'return-wait',
    'lunar-circularise': 'return-wait',
    'departure': 'return-deorbit', 'phasing': 'return-deorbit',
    'final': 'return-deorbit', 'rephase': 'return-deorbit',
    'parking': 'return-deorbit', '': 'return-deorbit',
    /* Re-press while already returning preserves the phase
     * exactly (TEI timers / burn latches not reset). */
    'return-transfer': 'return-transfer',
    'return-coast': 'return-coast',
    'return-wait': 'return-wait',
    'earth-entry': 'earth-entry',
    'mars-cruise': 'return-mars',
  };
  for (const [phase, armed] of Object.entries(want))
    assert.equal(P.returnPhaseFor(phase, 'moon'), armed, phase);
  assert.equal(P.returnPhaseFor('coast-dry', 'moon'),
    'return-deorbit');
  assert.equal(P.returnPhaseFor('coast-dry', 'mars'),
    'return-mars');
  assert.equal(P.returnPhaseFor(null, 'moon'), 'return-deorbit');
  assert.equal(P.returnPhaseFor(42, 'moon'), 'return-deorbit');
});

test('moon218 pricing: outbound + inbound ellipse, free return', () => {
  /* Outbound, nu=150, r=79.3 Mm, vr=+2,684 m/s on a
   * 200 km x 380,000 km ellipse. Uncorrected prediction is
   * steep (base gamma ~-13.2 deg, lunar perturbation has
   * dropped osculating perigee below the surface). */
  const out = ellipse(Re + 200e3, Re + 380e6, 150);
  assert.ok(out.vr > 2000, `outbound vr ${out.vr.toFixed(0)}`);
  const outPlan = price(out.s);
  assertPlanShape(outPlan, 'outbound');
  assert.equal(outPlan.mode, 'correction-corridor');
  assert.ok(outPlan.dvMps > 15 && outPlan.dvMps < 30,
    `outbound dv ${outPlan.dvMps.toFixed(2)} m/s`);
  assert.ok(outPlan.perigeeKm > 40 && outPlan.perigeeKm < 100,
    `outbound perigee ${outPlan.perigeeKm.toFixed(1)} km`);
  assert.ok(outPlan.gammaDeg > -6.5 && outPlan.gammaDeg < -4.5,
    `outbound gamma ${outPlan.gammaDeg.toFixed(2)} deg`);
  assert.ok(outPlan.baseGammaDeg < -10,
    `outbound base gamma ${outPlan.baseGammaDeg.toFixed(2)}`);
  assert.equal(outPlan.affordable, true);
  assert.ok(outPlan.availMps > 500 && outPlan.availMps < 530,
    `avail ${outPlan.availMps.toFixed(1)} m/s`);

  /* Inbound after apoapsis, nu=200, r=140.9 Mm,
   * vr=-1,836 m/s, same ellipse: cheap 5.5 m/s trim. */
  const inn = ellipse(Re + 200e3, Re + 380e6, 200);
  assert.ok(inn.vr < -1500, `inbound vr ${inn.vr.toFixed(0)}`);
  const innPlan = price(inn.s);
  assertPlanShape(innPlan, 'inbound');
  assert.equal(innPlan.mode, 'correction-corridor');
  assert.ok(innPlan.dvMps > 3 && innPlan.dvMps < 10,
    `inbound dv ${innPlan.dvMps.toFixed(2)} m/s`);
  assert.ok(innPlan.perigeeKm > 40 && innPlan.perigeeKm < 100,
    `inbound perigee ${innPlan.perigeeKm.toFixed(1)} km`);
  assert.ok(innPlan.gammaDeg > -6.5 && innPlan.gammaDeg < -4.5,
    `inbound gamma ${innPlan.gammaDeg.toFixed(2)} deg`);
  assert.ok(innPlan.basePerigeeKm > 150 &&
    innPlan.basePerigeeKm < 260,
    `inbound base perigee ${innPlan.basePerigeeKm.toFixed(1)}`);

  /* Free return: 50 km perigee ellipse inbound, nu=240,
   * gamma -6.04 deg — inside the -7.0..-5.6 corridor,
   * priced dv=0, no burn needed. */
  const free = ellipse(Re + 50e3, Re + 380e6, 240);
  const freePlan = price(free.s);
  assertPlanShape(freePlan, 'free-return');
  assert.equal(freePlan.mode, 'free-return');
  assert.equal(freePlan.dvMps, 0);
  assert.deepEqual(freePlan.vec, [0, 0, 0]);
  assert.ok(freePlan.perigeeKm > 30 && freePlan.perigeeKm < 120,
    `free perigee ${freePlan.perigeeKm.toFixed(1)} km`);
  assert.ok(freePlan.gammaDeg > -7.0 && freePlan.gammaDeg < -5.6,
    `free gamma ${freePlan.gammaDeg.toFixed(2)} deg in corridor`);

  /* Shallow entry: 65 km perigee, gamma -5.37 deg — outside
   * (shallow of) the corridor, so the 1-D along-track trim
   * prices 12 m/s (grid cap) to gamma -6.28 deg on target.
   * Dry, the same state collapses to dv 0 / affordable and
   * is mislabelled 'correction-corridor' (dry-price gap). */
  const shallow = ellipse(Re + 65e3, Re + 380e6, 240);
  const shallowPlan = price(shallow.s);
  assertPlanShape(shallowPlan, 'shallow-trim');
  assert.equal(shallowPlan.mode, 'correction-corridor');
  assert.equal(shallowPlan.trim, true);
  assert.ok(shallowPlan.dvMps > 10 && shallowPlan.dvMps <= 12.01,
    `shallow trim dv ${shallowPlan.dvMps.toFixed(2)} m/s`);
  assert.ok(shallowPlan.baseGammaDeg > -5.6,
    `shallow base gamma ${shallowPlan.baseGammaDeg.toFixed(2)}`);
  assert.ok(shallowPlan.gammaDeg > -6.5 &&
    shallowPlan.gammaDeg < -6.1,
    `trimmed gamma ${shallowPlan.gammaDeg.toFixed(2)} on target`);
  assert.equal(shallowPlan.affordable, true);
  const dryShallowPlan = price(ellipse(Re + 65e3, Re + 380e6, 240, 0).s);
  assert.equal(dryShallowPlan.mode, 'correction-corridor');
  assert.equal(dryShallowPlan.dvMps, 0); /* dry collapse */
  assert.ok(dryShallowPlan.neededMps > 10 && dryShallowPlan.neededMps <= 12.01,
    `dry needed honest ${dryShallowPlan.neededMps}`); /* moon229 priceBurn */
  assert.equal(dryShallowPlan.affordable, false); /* moon229 honest */
});

test('moon218 pricing: hyperbolic flyby outbound and inbound', () => {
  /* Outbound hyperbola, vinf 800 m/s, 200 km perigee,
   * nu=60, r=8.8 Mm: capped 40 m/s correction, perigee
   * 200 -> ~158 km, no entry gamma (never enters). */
  const out = hyper(Re + 200e3, 800, 60);
  assert.ok(out.vr > 4000, `hyp outbound vr ${out.vr.toFixed(0)}`);
  const outPlan = price(out.s);
  assertPlanShape(outPlan, 'hyp-outbound');
  assert.equal(outPlan.mode, 'correction');
  assert.ok(outPlan.dvMps > 30 && outPlan.dvMps <= 40.01,
    `hyp outbound dv ${outPlan.dvMps.toFixed(2)} m/s (cap)`);
  assert.ok(outPlan.perigeeKm < outPlan.basePerigeeKm,
    `hyp outbound perigee ${outPlan.basePerigeeKm.toFixed(0)}` +
    ` -> ${outPlan.perigeeKm.toFixed(0)} km`);
  assert.equal(outPlan.gammaDeg, null);

  /* GAP: inbound hyperbola, 20,000 km perigee, nu=-60.
   * Priced at the 60 m/s cap but perigee barely moves
   * (~19,288 -> ~18,846 km); corridor not reached. */
  const high = hyper(Re + 20e6, 800, -60);
  assert.ok(high.vr < -2000, `hyp inbound vr ${high.vr.toFixed(0)}`);
  const highPlan = price(high.s);
  assertPlanShape(highPlan, 'hyp-inbound-high');
  assert.equal(highPlan.mode, 'correction');
  assert.ok(highPlan.dvMps > 50 && highPlan.dvMps <= 60.01,
    `hyp high dv ${highPlan.dvMps.toFixed(2)} m/s (cap)`);
  assert.ok(highPlan.perigeeKm > 15000,
    `hyp high perigee still ${highPlan.perigeeKm.toFixed(0)} km`);
  assert.equal(highPlan.gammaDeg, null);

  /* GAP: inbound hyperbola, 2,000 km perigee, nu=-60:
   * 40 m/s cap moves perigee only tens of km this late. */
  const late = hyper(Re + 2e6, 800, -60);
  const latePlan = price(late.s);
  assertPlanShape(latePlan, 'hyp-inbound-late');
  assert.equal(latePlan.mode, 'correction');
  assert.ok(latePlan.dvMps > 30 && latePlan.dvMps <= 40.01,
    `hyp late dv ${latePlan.dvMps.toFixed(2)} m/s (cap)`);
  assert.ok(latePlan.basePerigeeKm - latePlan.perigeeKm < 200,
    `hyp late perigee gain ` +
    `${(latePlan.basePerigeeKm - latePlan.perigeeKm).toFixed(0)} km`);
});

test('moon218 step arms correction/coast from mid-transfer', () => {
  /* Outbound ellipse: full priced burn (~20.8 m/s, under
   * the 25 m/s tranche cap), then return-coast. */
  const out = ellipse(Re + 200e3, Re + 380e6, 150);
  const outRun = stepReturn(out.s);
  assert.deepEqual(outRun.phases,
    ['return-correction', 'return-coast']);
  assert.ok(out.s.propulsion.usedDeltaVMps > 15 &&
    out.s.propulsion.usedDeltaVMps < 30,
    `outbound flown dv ${out.s.propulsion.usedDeltaVMps.toFixed(2)}`);
  assert.ok(outRun.fuelUsed > 50 && outRun.fuelUsed < 130,
    `outbound fuel used ${outRun.fuelUsed.toFixed(1)} kg`);
  assert.equal(out.s.propulsion._returnPlan.mode,
    'correction-corridor');

  /* Inbound ellipse: cheap trim flown in full (~5.5 m/s). */
  const inn = ellipse(Re + 200e3, Re + 380e6, 200);
  const innRun = stepReturn(inn.s);
  assert.deepEqual(innRun.phases,
    ['return-correction', 'return-coast']);
  assert.ok(inn.s.propulsion.usedDeltaVMps > 3 &&
    inn.s.propulsion.usedDeltaVMps < 10,
    `inbound flown dv ${inn.s.propulsion.usedDeltaVMps.toFixed(2)}`);

  /* Free return (gamma in corridor): coasts, burns
   * nothing, never blocks. */
  const free = ellipse(Re + 50e3, Re + 380e6, 240);
  const freeRun = stepReturn(free.s);
  assert.deepEqual(freeRun.phases, ['return-coast']);
  assert.equal(freeRun.fuelUsed, 0);
  assert.equal(free.s.propulsion._returnPlan.mode, 'free-return');

  /* Shallow entry (gamma -5.37 deg): flies the trim in
   * 1.2 m/s tranches — first tranche completes inside the
   * first 10 s step, so the trail reads return-coast with
   * 1.2 m/s / ~5.1 kg spent and the 12 m/s plan stored
   * for the 3 h re-price. Never a blind full burn. */
  const shallow = ellipse(Re + 65e3, Re + 380e6, 240);
  const shallowRun = stepReturn(shallow.s);
  assert.deepEqual(shallowRun.phases, ['return-coast']);
  assert.ok(Math.abs(shallow.s.propulsion.usedDeltaVMps - 1.2) < 0.01,
    `trim tranche flown ${shallow.s.propulsion.usedDeltaVMps} m/s`);
  assert.ok(shallowRun.fuelUsed > 4 && shallowRun.fuelUsed < 6,
    `trim fuel used ${shallowRun.fuelUsed.toFixed(2)} kg`);
  assert.equal(shallow.s.propulsion._returnPlan.mode,
    'correction-corridor');
  assert.ok(Math.abs(shallow.s.propulsion._returnPlan.dvMps - 1.2) < 0.01,
    'stored plan is the 1.2 m/s tranche');
  assert.ok(shallow.s.propulsion._returnPlan.neededMps > 10,
    'stored plan still prices the full 12 m/s trim');

  /* Warn-and-allow: 30 kg aboard outbound (avail ~8.4 m/s,
   * priced need ~34.9 m/s) still burns the affordable
   * partial (~3.4 m/s = avail - 5 reserve) and warns. */
  const low = ellipse(Re + 200e3, Re + 380e6, 90, 30);
  const lowPlan = price(low.s);
  assertPlanShape(lowPlan, 'low-fuel');
  assert.equal(lowPlan.affordable, false);
  assert.ok(lowPlan.neededMps > 25,
    `low-fuel needed ${lowPlan.neededMps.toFixed(1)} m/s`);
  assert.ok(lowPlan.dvMps > 2 && lowPlan.dvMps < 6,
    `low-fuel partial dv ${lowPlan.dvMps.toFixed(2)} m/s`);
  const lowRun = stepReturn(low.s);
  assert.deepEqual(lowRun.phases,
    ['return-correction', 'return-coast']);
  assert.ok(lowRun.fuelUsed > 5 && lowRun.fuelUsed < 25,
    `low-fuel burned ${lowRun.fuelUsed.toFixed(1)} kg`);
  assert.match(low.s.propulsion._returnWarning,
    /Return correction needs \d+ m\/s, available \d+ m\/s/);
});

test('moon218 step gaps pinned: deferral, dry, moon-impact', () => {
  /* 240 FIXED: hyperbolic high-perigee inbound burns its
   * 25 m/s tranche now (improves-any gate) instead of
   * deferring whole to the 3 h re-price; corridor still
   * far, cumulative cap guards the tank. */
  const high = hyper(Re + 20e6, 800, -60);
  const highRun = stepReturn(high.s);
  assert.deepEqual(highRun.phases,
    ['return-correction', 'return-coast']);
  assert.ok(highRun.fuelUsed > 50 && highRun.fuelUsed < 200,
    `tranche fuel ${highRun.fuelUsed.toFixed(0)} kg`);
  assert.equal(high.s.propulsion._returnPlan.mode, 'correction');
  assert.ok(high.s.propulsion._returnPlan.perigeeKm > 15000,
    `still far perigee ` +
    `${high.s.propulsion._returnPlan.perigeeKm.toFixed(0)} km`);
  assert.ok(high.s.propulsion._returnPlan.perigeeKm <
    high.s.propulsion._returnPlan.basePerigeeKm,
    'tranche moves perigee toward corridor');

  /* Dry outbound — moon229 pricing reports need honestly
   * (~20.8 m/s, unaffordable); step coasts return-transfer. */
  const dry = ellipse(Re + 200e3, Re + 380e6, 150, 0);
  const dryPlan = price(dry.s);
  assertPlanShape(dryPlan, 'dry');
  assert.equal(dryPlan.dvMps, 0);
  assert.ok(dryPlan.neededMps > 15 && dryPlan.neededMps < 30,
    `dry needed honest ${dryPlan.neededMps}`); /* moon229 */
  assert.equal(dryPlan.affordable, false); /* moon229 */
  assert.equal(dryPlan.availMps, 0);
  const dryRun = stepReturn(dry.s);
  assert.deepEqual(dryRun.phases, ['return-transfer']);
  assert.equal(dryRun.fuelUsed, 0);

  /* Moon-impact base: pricing is a dv=0 no-op, but step
   * near the Moon hands to return-wait (TEI/free-return
   * regime) rather than blocking. One step only — the
   * TEI window search is another test's territory. */
  const moon = moonAt(0);
  const s = P.start([moon.p[0] + 20e6, moon.p[1], 0],
    [moon.v[0] - 600, moon.v[1], 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 2000, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, destinationId: 'moon',
    spacecraft: 'crew-dragon', heatShield: 'lunar',
    guidancePhase: 'transfer' };
  const impactPlan = price(s);
  assertPlanShape(impactPlan, 'moon-impact');
  assert.equal(impactPlan.mode, 'moon-impact');
  assert.equal(impactPlan.dvMps, 0);
  const run = stepReturn(s, 10);
  assert.deepEqual(run.phases, ['return-wait']);
});
