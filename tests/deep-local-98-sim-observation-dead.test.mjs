/* deep-local-98 universe-sim-observation decision + transit leftovers
 * (local only, headless; owner device verdict governs).
 *
 * Reachability proof, both worlds, before deletion:
 *  - universe-sim-observation.js loaded Observation-only (Simulation
 *    manifest excluded it) and registered applyManeuverNode /
 *    rocketDeltaV on UniverseSim. Its sole browser caller was
 *    universe-retarget.js, deleted in the transit/flight retirement;
 *    after that, zero call sites remained in app.js or any shipped
 *    script in either world. The only remaining consumers were Node
 *    tests (tests/sim, separation-augment) via universe-sim.js's
 *    Node auto-require — test coverage of a dead API, not a live
 *    product API, so it is retired, not split/guarded/Node-preserved.
 *    propellantForDeltaV (the kept core inverse) stays.
 *  - fmtDur: definition only, zero callers. flightWarpReadout: the
 *    element was deleted with flightHud; its universe-speed listener
 *    was a guarded no-op on every speed change. #flightHud/#flHudBar:
 *    selector-list leftovers for a deleted element. Integration
 *    flHudTxt/flightHud DOM fallbacks likewise always false.
 *  - Inert stub names (retargetFlight, buildShip, shipHit,
 *    flightTarget, physicalStart, advancePhysical, displayPhysical,
 *    startFlight, abortFlight, abortVoyage, updateShip,
 *    updateFlightUI, VOYAGES, voyage, startVoyage, updateVoyage,
 *    voyageHud, FLIGHT_TARGETS, shipA/B/C, C_KM_S, LY_KM) deleted
 *    with their trivial callers/guards (setMode flight branch,
 *    uiTick, enterLaunchPad, syncFollowHud, wake guard,
 *    currentClockProfile, approach target, presence diag, status
 *    flightDiag). flight/shipGroup state stays: shared guards,
 *    approach camera and UniverseStatus still read it.
 * Stamp not bumped; worlds not regenerated in this slice
 * (coordinator regen: shell TOTAL 71, Simulation 62, Observation 35). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const require = createRequire(import.meta.url);
const app = read('app.js');
const shell = read('tools/shell.html');
const css = read('style.css');
const build = read('tools/build-entries.mjs');
const simManifest = JSON.parse(read('simulation/manifest.json'));
const obsManifest = JSON.parse(read('observation/manifest.json'));

test('98 sim-observation deleted: file, shell tag, manifest, Node require', () => {
  assert.equal(existsSync(new URL('../universe-sim-observation.js', import.meta.url)), false);
  assert.doesNotMatch(shell, /src="universe-sim-observation\.js/);
  assert.match(shell, /var TOTAL=78,/ /* deep-local-159 spine script */); /* 71 - sim-observation */
  assert.equal(simManifest.excludeScripts.includes('universe-sim-observation.js'), false);
  assert.equal(simManifest.excludeScripts.length, 9);
  assert.equal(obsManifest.excludeScripts.length, 43); /*165 sever-debris excluded*/
  const sim = read('universe-sim.js');
  assert.doesNotMatch(sim, /require\('\.\/universe-sim-observation\.js'\)/);
  assert.doesNotMatch(sim, /_registerObservation:/);
  assert.doesNotMatch(app, /applyManeuverNode\(|rocketDeltaV\(/);
  /* builder fail-loud: retired file + dead names cannot return */
  assert.match(build, /'universe-sim-observation\.js','transitHud','flightHud'/);
  assert.match(build, /'applyManeuverNode','rocketDeltaV','flightWarpReadout','fmtDur\('/);
});

test('98 Node UniverseSim: dead API absent, kept core exact', () => {
  const S = require('../universe-sim.js');
  assert.equal(S.applyManeuverNode, undefined);
  assert.equal(S.rocketDeltaV, undefined);
  assert.equal(S._registerObservation, undefined);
  /* Tsiolkovsky inverse kept: 500 kg burned, 1500->1000 kg, Isp 300 */
  assert.ok(Math.abs(S.propellantForDeltaV(300, 1500, 1192.876320728679) - 500) < 1e-6);
  assert.equal(typeof S.orbitalElements, 'function');
  assert.equal(typeof S.stepRigidBody, 'function');
});

test('98 fmtDur/flightWarpReadout/#flightHud leftovers gone, live paths kept', () => {
  assert.doesNotMatch(app, /\bfmtDur\(/);
  assert.doesNotMatch(app, /flightWarpReadout/);
  assert.doesNotMatch(css, /#flightHud|#flHud/);
  assert.doesNotMatch(read('universe-integration.js'), /elText\('flHudTxt'\)|el\('flightHud'\)/);
  /* live follow HUD + lcWarp sync + speed event untouched */
  assert.match(css, /#followHud\{pointer-events:none\}/);
  assert.match(css, /#followHud button\{pointer-events:auto\}/);
  assert.match(app, /lcWarpSel\.value=v/);
  assert.match(app, /new CustomEvent\('universe-speed'/);
});

test('98 inert stub names/guards deleted; flight/shipGroup excised in 100', () => {
  assert.doesNotMatch(app, /var (retargetFlight|buildShip|shipHit|flightTarget|physicalStart|advancePhysical|displayPhysical|startFlight|abortFlight|abortVoyage|updateShip|updateFlightUI|VOYAGES|voyage|startVoyage|updateVoyage|voyageHud|FLIGHT_TARGETS|shipA|shipB|shipC|C_KM_S|LY_KM)=/);
  assert.doesNotMatch(app, /\bvoyage\?\.active|\bvoyage\.active/);
  assert.doesNotMatch(app, /FLIGHT_TARGETS\[/);
  assert.match(app, /targets:function\(\)\{return \[\]\}/);
  assert.match(app, /flightTarget:false,/);
  assert.doesNotMatch(app, /flightDiag:/); /* deep-local-101 status field excised */
  assert.doesNotMatch(app, /var shipGroup=/);
  assert.doesNotMatch(app, /var flight=\{/);
  assert.doesNotMatch(app, /flight\.active=true|voyage\.active=true/);
});

test('98 integration getState: no flight-HUD fallback, gauges dash', () => {
  const ctx = {
    console, setTimeout: () => 0, setInterval: () => 0,
    document: {
      readyState: 'loading', addEventListener() {},
      getElementById: () => null, querySelector: () => null, body: null,
    },
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('universe-integration.js'), ctx);
  const state = ctx.UniverseState.getState();
  assert.equal(state.velocityMps, null);
  assert.equal(state.gForce, null);
});

test('98 live Observation teleport/fly + owner preset + stamp intact', () => {
  assert.match(app, /function startObserverTransit\(from,to,opts\)/);
  assert.match(app, /function observationTeleport\(to,opts\)/);
  assert.match(app, /destState\.travel='fly'/);
  assert.match(app, /destState\.travel='teleport'/);
  const walkthrough = read('universe-walkthrough.js');
  assert.match(walkthrough, /24,938/);
  assert.match(walkthrough, /Reserve 30/);
  assert.match(read('universe-build.js'), /2026-12-23-deep-local-187/);
});
