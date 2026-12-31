/* root284 owner log2 2026-12-29 (build 275): Return after liftoff,
 * Dragon escape T+21, drogue/main while mission alt 2->0 km,
 * capsuleDistance 17->159->67 m, warp 86400 effective 5.
 * Causes: (1) recorder/HUD read the Falcon ghost capsule (ballistic,
 * no chutes, crashes) + telemetry DOM writes overwritten by the
 * frozen launchTelemetry store — altitude stuck/wrong, clock frozen;
 * (2) return/booster stepping capped 0.6 sim-s/frame backlogged the
 * clock freeze, delivering ~1x at phone fps while claiming eff 5 —
 * descent/camera looked fixed for minutes under mains;
 * (3) standalone return classifySurface 3-degree 'L' cell at the Cape
 * made offshore splashdowns land: never floated; land contact froze
 * mainFraction=1/canopyCollapse=0 (done at contact instant). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../universe-physics.js';
import '../universe-draco.js';
import Falcon from '../universe-falcon.js';
import Return from '../universe-dragon-return.js';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const lunx = fs.readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');

function abortReturn(surface) {
  const m = Falcon.createMission({ vehicle: 'falcon9', dragonMassKg: 12519,
    stage1ReserveKg: 15000, targetAltitudeM: 200000,
    targetInclinationDeg: 28.608, guidance: 'autopilot', dragonFuelKg: 2562 });
  let s; for (let i = 0; i < 210; i++) s = m.step(0.1); /* T+21 */
  m.command({ abort: true, dragonEscape: true });
  for (let i = 0; i < 60; i++) s = m.step(0.1); /* 6 s SuperDraco burn */
  assert.equal(s.phase, 'dragon-coast');
  assert.ok(s.escape.thrustN === 0 && s.escape.spentKg > 1000,
    'SuperDraco escape burn spent onboard propellant');
  const r = Return.create({ ...s, propulsion: { dryKg: 12519 - 2562,
    fuelKg: Math.max(0, s.escape.fuelRemainingKg),
    onboardKg: Math.max(0, s.escape.fuelRemainingKg), kitKg: 0,
    ispS: 235, thrustN: 1600, heatShield: 'leo' } },
    { surface, ocean: { currentEastMps: .25, currentNorthMps: -.1,
      waves: [{ amplitudeM: .35, periodS: 8, headingRad: .5, phaseRad: 1 }] } });
  return r;
}
const frame = { latitudeDeg: 28.6084, longitudeDeg: -80.6043 };

test('284 abort T+21: drogue/main alt+q gated, alt continuous, land collapse no float', () => {
  const r = abortReturn({ frame, dem: null, referenceElevationM: 0 });
  let rs = r.snapshot(), prevAlt = rs.altitude, maxJump = 0, floatedEarly = false;
  for (let i = 0; i < 20000 && !rs.done; i++) {
    rs = r.step(0.2);
    if (!rs.contact) maxJump = Math.max(maxJump, Math.abs(rs.altitude - prevAlt));
    if (rs.floating && !rs.contact) floatedEarly = true;
    prevAlt = rs.altitude;
  }
  const drogue = rs.events.find(e => e.type === 'drogue');
  const main = rs.events.find(e => e.type === 'main');
  assert.ok(drogue && drogue.altitude <= 5486 && drogue.speed <= 180,
    'drogue gate ' + JSON.stringify(drogue));
  assert.ok(main && main.altitude <= 1829 && main.speed <= 80,
    'main gate ' + JSON.stringify(main));
  assert.ok(main.t - drogue.t >= 5, 'drogue dwell before mains');
  assert.ok(maxJump < 60, 'altitude continuous per 0.2 s step, max jump ' + maxJump);
  assert.equal(floatedEarly, false, 'float only at water contact');
  assert.equal(rs.floating, false, 'unknown/land surface never floats');
  assert.equal(rs.waterContact, false);
  assert.ok(rs.surfaceContact && rs.contactAgeS >= 12, 'post-contact session ran');
  assert.ok(rs.canopyCollapse > .9 && rs.mainFraction < .1,
    'canopy collapses after contact, not inflated forever');
  assert.equal(rs.failure, null);
});

test('284 offshore DEM below sea level floats only after contact', () => {
  assert.equal(Return.classifySurface(
    { latitudeDeg: 28.6, longitudeDeg: -80.48 }, -12).kind,
    'open-water-candidate', 'Cape offshore DEM water, not 3-degree land cell');
  const dem = { width: 4, height: 4, spacingDegrees: 90,
    heights: new Array(16).fill(-20), source: 'test DEM' };
  const r = abortReturn({ frame, dem, referenceElevationM: 0 });
  let rs = r.snapshot(), floatedEarly = false, sawWater = false;
  for (let i = 0; i < 20000 && !rs.done; i++) {
    rs = r.step(0.2);
    if (rs.floating && !rs.contact) floatedEarly = true;
    if (rs.waterMotion) sawWater = true;
  }
  assert.equal(floatedEarly, false);
  assert.ok(sawWater && rs.floating && rs.waterContact,
    'floats after water contact');
  assert.ok(rs.canopyCollapse > .9, 'canopy collapses while floating');
});

test('284 app: one capsule truth, clock/telemetry/recorder, escape batch', () => {
  assert.match(app, /_returnEpoch284/);
  assert.match(app, /st\.t=returnEpoch\+rs\.t/);
  assert.match(app, /_lcSetT\('lcAlt',\(rs\.altitude\/1000\)/);
  assert.match(app, /altM284:_rs284\?Math\.round\(_rs284\.altitude\)/);
  assert.match(app, /standalone return solver in recorder/);
  assert.match(app, /budget=st\.snap\?\.escape\?13:3/);
  assert.match(app, /_escSteps=Math\.min\(26/);
  assert.match(lunx, /float\/splash only at water contact/);
});
