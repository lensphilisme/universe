/* deep-local-101 Tranche A: flight/shipGroup excision
 * (local only, headless; owner device verdict governs).
 *
 * Reachability proof, both worlds, before deletion (98 retired the
 * dead Observation flight/voyage stack; this tranche removes the
 * state/status fields and shared guards it left behind):
 *  - var flight={active:false,...}: flight.active was never set in
 *    either world (startFlight deleted in 98; mode 'flight' refused
 *    by Observation setMode, button stripped at build, Simulation
 *    setMode stub launch-only). Every bare-flight guard term was
 *    therefore a constant false: simTrueScaleActive, simCraftTheta
 *    (always returned null), syncFollowHud, currentClockProfile,
 *    syncClockProfile lock, baseTex hold, UniverseTextureHold,
 *    wake lock, clock advance, closeDestinationPicker retarget
 *    clear, approach-destination route (_apprCentre always null).
 *  - var shipGroup=null: never assigned a group (buildShip deleted
 *    in 98). Ring visibility, UniverseTrueScaleDiag out.ship,
 *    freezeObsTree(shipGroup) (returns 0 for null) and the
 *    following===shipGroup min-distance branch were all dead.
 *  - Approach camera: gated on flight.active with _obj=null since
 *    98; S.view.approachViewOn was only ever set true inside it
 *    (init false in universe-state.js, other writes were resets),
 *    so its else-reset (which dereferenced null shipGroup),
 *    destinationOwned term, collision exemption, scratch vectors
 *    and the Simulation animateObservatoryCamera reset stub were
 *    dead. Coordinator finish also excised universe-state.js
 *    approachViewOn/W (no reader remained anywhere).
 *  - UniverseStatus flight/flightElapsed/flightRange/flightG/
 *    flightDiag/transit and camCheck transitActive were constants
 *    false/0/0/0/null/false/null since 98. Sole code consumer,
 *    universe-integration.js, already treated them as dead:
 *    getState clears captured.ship on !status.flight (undefined
 *    is falsy exactly as false was) and fillFlight was gated on
 *    flightActive; behaviour identical. Coordinator finish also
 *    excised that dead ship capture / fillFlight / shipIsLive /
 *    status.flight reads from universe-integration.js.
 * Live and preserved: Simulation flight (S.flight.* dispatch,
 * launchState, physicalTransfer/simOrbit/travelAnim), Observation
 * teleport/fly connected travel (destPicker/observerTransit),
 * SETTINGS.flight camera-flight speed, mode-'flight' refusal.
 * Owner preset exact; coordinator finish bumped stamp to
 * deep-local-101 and regenerated both worlds. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
/* Code only: excision comments legitimately name the deleted state. */
const code = app.replace(/\/\*[\s\S]*?\*\//g, '');
const require = createRequire(import.meta.url);
const Vehicles = require('../universe-vehicles.js');

test('100 app code: no shipGroup / bare flight state / approach state', () => {
  assert.doesNotMatch(code, /shipGroup/);
  assert.doesNotMatch(code, /var flight\s*=/);
  assert.doesNotMatch(code,
    /(?<![\w$.])flight\.(active|physical|arrived|range|targetKey|retargetPlan|retargetTarget)/);
  assert.doesNotMatch(code, /typeof flight(?![\w$])/);
  assert.doesNotMatch(code, /approachView|approachChaseDir|approachTmp|approachDir|_apprCentre|_apprOffset/);
  assert.doesNotMatch(code, /approach-destination/);
});

test('100 app code: dead status fields excised, live status kept', () => {
  assert.doesNotMatch(code, /flightDiag|flightElapsed|flightRange|flightG:|transitActive|out\.ship/);
  assert.doesNotMatch(code, /transit:false,simLocation/);
  assert.match(code, /window\.UniverseStatus=function\(\)\{var L=lcSurf\(\);return \{/);
  assert.match(code, /launchActive:S\.flight\.launchActive,launchPhase:launchTelemetry\.phase/);
  assert.match(code, /flightWorker:launchState\?\.mission\?\.report\?\.\(\)\|\|null/);
});

test('100 guards simplified to their exact live terms', () => {
  assert.match(code, /function simTrueScaleActive\(\)\{return S\.view\.mode==='flight'\|\|S\.view\.mode==='surface'\|\|!!S\.flight\.simOrbit\|\|!!S\.flight\.travelAnim\|\|S\.view\.surfaceActive;\}/);
  assert.match(code, /function simCraftTheta\(cr\)\{\s*return null;\s*\}/);
  assert.match(code, /var on=!!following;/);
  assert.match(code, /var locked=!!\(S\.flight\.physicalTransfer\|\|\(S\.flight\.launchActive/);
  assert.match(code, /window\.UniverseTextureHold=!!\(S\.flight\.launchActive\|\|S\.view\.surfaceActive\|\|S\.flight\.simOrbit\|\|S\.flight\.travelAnim\|\|S\.flight\.physicalTransfer\);/);
  assert.match(code, /if\(assetParityEpoch===null&&!S\.flight\.physicalTransfer\)\{/);
  assert.match(code, /const destinationOwned=!qaMode&&\(\(S\.flight\.physicalTransfer&&S\.view\.destinationView\)/);
  assert.match(code, /if\(S\.flight\.physicalTransfer&&S\.view\.destinationView\)\{S\.frame\.route='destination';/);
  assert.match(code, /if\(following\)controls\.minDistance=Math\.max\(0\.35,visRadius\(following\)\*1\.06\);/);
  assert.match(code, /controls\.update\(\); enforceBodyCollisions\(prevCamPos\);/);
  /* world markers balanced; Simulation camera stub is a plain no-op */
  assert.equal((app.match(/@world:/g) || []).length,
    (app.match(/@\/world/g) || []).length);
  assert.match(app, /@world:observation stub="var animateObservatoryCamera=function\(\)\{\};"/);
  assert.match(app, /@world:observation stub="var followHud=null,followHudTxt=null,followDist=12,lastFollowPos=null;"/);
});

test('100 live Simulation flight + Observation teleport/fly preserved', () => {
  assert.ok((code.match(/S\.flight\./g) || []).length > 200,
    'S.flight dispatch untouched');
  assert.match(code, /function startObserverTransit\(from,to,opts\)/);
  assert.match(code, /function observationTeleport\(to,opts\)/);
  assert.match(code, /function observationLand\(id\)/);
  assert.match(code, /destState\.travel==='teleport'\)observationTeleport\(destState\.to,_o\);else startObserverTransit\(destState\.from,destState\.to,_o\)/);
  assert.match(code, /SETTINGS\.flight/); /* camera-flight speed setting */
  assert.match(code, /_entry==='observation'&&\(m==='launch'\|\|m==='flight'\)\)return;/);
});

test('100 owner preset exact and stamp deep-local-101', () => {
  const owner = Vehicles.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(owner.kitKg, 24938);
  assert.equal(owner.onboardKg, 2562);
  assert.equal(owner.fuelKg, 27500); /* 24938 + 2562 */
  assert.equal(owner.flownMassKg, 37987);
  assert.equal(owner.shield, 'lunar');
  assert.match(app, /set\('lcDragonFuel','24938'\)/);
  assert.match(app, /set\('lcHeatShield','lunar'\)/);
  assert.match(app, /set\('lcReserve','30'\)/);
  assert.match(app, /24,938 kg kit \+ 2,562 kg onboard = 27,500 kg total fuel/);
  assert.match(read('universe-build.js'), /STAMP = '2026-12-21-deep-local-153'/);
  assert.doesNotMatch(read('universe-build.js'), /deep-local-99/);
  for (const page of ['index.html', 'simulation.html', 'observation.html', 'tools/shell.html']) {
    assert.match(read(page), /2026-12-21-deep-local-153/, page);
    assert.doesNotMatch(read(page), /deep-local-99/, page);
  }
});

test('100 leftovers: state approach fields + integration dead ship excised', () => {
  const State = require('../universe-state.js');
  const s = State.create();
  assert.equal('approachViewOn' in s.view, false);
  assert.equal('approachViewW' in s.view, false);
  const snap = State.snapshot(s);
  assert.equal('approachViewOn' in snap.view, false);
  assert.equal('approachViewW' in snap.view, false);
  assert.doesNotMatch(read('universe-state.js'), /approachViewOn:|approachViewW:/);
  const integ = read('universe-integration.js');
  const integCode = integ.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(integCode, /captured\.ship|status\.flight\b|fillFlight|shipIsLive|flightElapsed|flightG/);
  assert.doesNotMatch(integCode, /wrapFactory\(window\.UniversePhysics, 'start'/);
  /* Behavioural: gauges still dash with no flight status fields,
   * and UniversePhysics.start is left unwrapped. */
  const vm = require('node:vm');
  const start = () => ({ v: [1, 2, 3], load: 2, elapsed: 5 });
  const ctx = {
    console, setTimeout: () => 0, setInterval: () => 0,
    document: { readyState: 'loading', addEventListener() {},
      getElementById: () => null, querySelector: () => null, body: null },
    UniversePhysics: { start, gravity: () => 9.80665 },
    UniverseStatus: () => ({ launch: false, surface: null }),
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(integ, ctx);
  const state = ctx.UniverseState.getState();
  assert.equal(state.velocityMps, null);
  assert.equal(state.gForce, null);
  assert.equal(start.__universeStateWrapped, undefined);
});
