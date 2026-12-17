import { test } from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
import falcon from '../universe-falcon.js';
import heavy from '../universe-heavy.js';
import vehicles from '../universe-vehicles.js';

/* Polish29 vehicle/plume realism audit: production constants and
 * geometry builders executed against published Falcon 9 / Heavy /
 * Crew Dragon values. Authored V60 GLB measurements are in
 * polish29.md (binary asset, measured headless from node bounds). */

const near = (a, b, tol, msg) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);

test('published dimensions in production constants', () => {
  const d = falcon.VEHICLE.dimensions;
  assert.equal(d.diameterM, 3.7);
  assert.equal(d.stage1LengthM, 42.6);
  assert.equal(d.stage2LengthM, 13.8);
  assert.equal(d.dragonLengthM, 8.1);
  assert.equal(d.fairingConfigHeightM, 70);
  assert.equal(falcon.VEHICLE.diameterM, 3.7);
  // Booster attitude/inertia length is the published stage length.
  assert.equal(falcon.BOOSTER_LENGTH_M, 42.6);
  // Heavy: 12.2 m across three cores, spacing from published width.
  assert.equal(heavy.DIMS.widthAcrossCoresM, 12.2);
  near(heavy.DIMS.coreSpacingM * 2 + heavy.DIMS.coreDiameterM, 12.2, 0.01,
    'heavy width = 2*spacing + core diameter');
  assert.equal(heavy.DIMS.sideBoosterLengthM, 42.6);
});

test('published masses, thrust and Isp in physics', () => {
  const v = falcon.VEHICLE;
  assert.equal(v.quotedGrossMassKg, 549054); // SpaceX published gross
  assert.equal(v.stage1.engines, 9);
  assert.equal(v.stage1.thrustSeaLevelPerEngineN, 845000);
  assert.equal(v.stage1.thrustVacuumPerEngineN, 914000);
  assert.equal(v.stage1.ispSeaLevelS, 282);
  assert.equal(v.stage1.ispVacuumS, 311);
  assert.equal(v.stage2.thrustVacuumN, 981000);
  assert.equal(v.stage2.ispVacuumS, 348);
  assert.equal(v.dragonMassKg, 12519); // capsule + trunk launch mass
  // Model liftoff mass is the component sum, below quoted gross —
  // disclosed estimate shortfall, not ballasted.
  const sum = v.stage1.dryMassKg + v.stage1.propellantKg +
    v.stage2.dryMassKg + v.stage2.propellantKg + v.dragonMassKg;
  assert.equal(v.modelLiftoffMassKg, sum);
  assert.ok(sum < v.quotedGrossMassKg && sum > 0.95 * v.quotedGrossMassKg,
    `model ${sum} vs quoted ${v.quotedGrossMassKg}`);
  assert.equal(falcon.HEAVY_VEHICLE.engines, 27);
  assert.equal(falcon.HEAVY_VEHICLE.quotedGrossMassKg, 1420788);
  // Crew Dragon dry floor and Draco axial model.
  const dragon = vehicles.get('crew-dragon');
  assert.equal(dragon.dryFloorKg, 9500);
  assert.equal(dragon.thrustPerThrusterN, 400); // Draco
  assert.equal(dragon.ispS, 300);
});

test('Merlin thrust gain implies the real exit diameter', () => {
  // F_vac - F_sl = p0 * Ae exactly for a fixed nozzle.
  const dF = falcon.VEHICLE.stage1.thrustVacuumPerEngineN -
    falcon.VEHICLE.stage1.thrustSeaLevelPerEngineN;
  const ae = dF / 101325;
  const dia = 2 * Math.sqrt(ae / Math.PI);
  near(dia, 0.92, 0.02, 'exit diameter from thrust gain');
  near(flame.NOZZLES.merlin.exitDiameterM, dia, 0.02,
    'flame nozzle exit matches physics thrust');
  assert.equal(flame.NOZZLES.mvac.exitDiameterM, 2.7);
  // Thrust interpolation is linear in ambient pressure ratio.
  const sl = falcon.merlinAt(0, 9), vac = falcon.merlinAt(100000, 9);
  near(sl.thrustN, 9 * 845000, 1, 'sea-level total thrust 7.61 MN');
  near(vac.thrustN, 9 * 914000, 2000, 'vacuum total thrust 8.23 MN');
  // Published Isp endpoints make mdot drift ~2% (disclosed in
  // polish29.md; proven flight settings depend on these numbers).
  const mdot = h => { const m = falcon.merlinAt(h, 1);
    return m.thrustN / (m.ispS * 9.80665); };
  near(mdot(0), 305.6, 0.5, 'mdot sea level');
  near(mdot(100000), 299.7, 0.5, 'mdot vacuum');
});

test('plume expansion regimes from exit vs ambient pressure', () => {
  const at = h => flame.plumeExpansionState(h, 's1');
  assert.equal(at(0).regime, 'overexpanded'); // pe/pa 0.61
  near(at(0).pressureRatio, 0.61, 0.02, 'Merlin pe/pa sea level');
  assert.equal(at(4000).regime, 'optimally-expanded');
  assert.equal(at(12000).regime, 'underexpanded');
  assert.equal(at(70000).regime, 'vacuum-expanded');
  // True Prandtl-Meyer boundary turning (unbounded, exported).
  assert.ok(at(0).pmAngleDeg < -3 && at(0).pmAngleDeg > -10,
    `sea-level pinch ${at(0).pmAngleDeg} deg`);
  near(at(12000).pmAngleDeg, 13, 3, 'PM angle 12 km');
  near(at(20000).pmAngleDeg, 26, 4, 'PM angle 20 km');
  assert.ok(at(70000).pmAngleDeg > 40, 'vacuum PM angle is tens of degrees');
  // ISA ambient pressure anchors.
  near(flame.ambientPressurePa(0), 101325, 1, 'p0');
  near(flame.ambientPressurePa(11000), 22632, 60, 'p11km');
});

test('rendered plume stays straight: owner bound disclosed and enforced', () => {
  for (const h of [0, 4000, 12000, 20000, 40000, 100000]) {
    const d = flame.denseExhaustProfile(1, 9, h);
    assert.ok(d.boundedAngleDeg <= flame.OWNER_BOUND_HALF_ANGLE_DEG + 1e-9,
      `half-angle ${d.boundedAngleDeg} at ${h} m within owner bound`);
  }
  // Owner-approved sizes preserved: 2.2 m sea level, ~5 m vacuum.
  near(flame.denseExhaustProfile(1, 9, 0).widthM, 2.2, 0.05, 'SL width');
  const vac = flame.denseExhaustProfile(1, 9, 100000).widthM;
  assert.ok(vac > 4.5 && vac < 5.3, `vacuum width ${vac}`);
  // MVac: owner 2026-12-16 — same rendered plume as Merlin, just
  // one straight plume from the engine (supersedes wider MVac).
  const mvac = flame.denseExhaustProfile(1, 1, 70000, 's2');
  near(mvac.widthM, flame.denseExhaustProfile(1, 1, 70000, 's1').widthM, 1e-9,
    'MVac rendered width equals Merlin');
  assert.ok(mvac.boundedAngleDeg <= flame.OWNER_BOUND_HALF_ANGLE_DEG + 1e-9);
  assert.equal(mvac.shockStrength, 0, 'no Mach diamonds on MVac in vacuum');
});

test('Mach diamonds: spacing grows, strength fades with pressure ratio', () => {
  const at = h => flame.plumeExpansionState(h, 's1');
  near(at(0).diamondSpacingM, 4.7, 0.15, 'measured SL spacing');
  assert.equal(at(0).shockStrength, 1);
  assert.ok(at(4000).shockStrength < 0.1, 'fade at perfect expansion');
  assert.ok(at(12000).diamondSpacingM > at(0).diamondSpacingM,
    'cells spread underexpanded');
  assert.equal(at(40000).shockStrength, 0, 'no cells in thin air');
  assert.equal(at(70000).shockStrength, 0, 'no cells in vacuum');
  // Profile-level: landing burn keeps diamonds, entry burn does not.
  assert.ok(flame.flameProfile({ throttle: 0.6, engines: 1, altitudeM: 200 })
    .machDiamonds > 0, 'landing burn diamonds');
  assert.equal(flame.flameProfile({ throttle: 1, engines: 3, altitudeM: 45000 })
    .machDiamonds, 0, 'entry burn: no diamonds');
  assert.equal(flame.flameProfile({ throttle: 1, engines: 1, altitudeM: 70000, stage: 's2' })
    .machDiamonds, 0, 'MVac: no diamonds');
});

test('plume colour vacuum factor and length vs throttle', () => {
  assert.equal(flame.plumeExpansionState(0).vacuumFactor, 0);
  assert.ok(flame.plumeExpansionState(12000).vacuumFactor > 0.25);
  assert.ok(flame.plumeExpansionState(100000).vacuumFactor > 0.9);
  const lo = flame.denseExhaustProfile(0.4, 1, 0);
  const hi = flame.denseExhaustProfile(1, 1, 0);
  assert.ok(hi.lengthM > lo.lengthM && hi.widthM > lo.widthM,
    'length and width grow with throttle');
  near(hi.lengthM, 58, 1, 'full-thrust luminous length anchor');
  // Engine count changes plume count, never one plume's width.
  assert.equal(flame.denseExhaustProfile(1, 9, 0).widthM,
    flame.denseExhaustProfile(1, 1, 0).widthM);
});
