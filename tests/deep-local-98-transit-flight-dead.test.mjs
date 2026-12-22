/* deep-local-98 transit/flight/voyage dead-stack retirement
 * (local only, headless; owner device verdict governs).
 *
 * Reachability proof, both worlds, before deletion:
 *  - universe-transit.js: loaded Observation-only (Simulation
 *    manifest excluded it), but UniverseTransit.start had ZERO
 *    call sites tree-wide; frame()/active() could only ever see
 *    tr=null. Dead in Observation, absent in Simulation.
 *  - Newtonian flight/voyage: startFlight/startVoyage were only
 *    called from data-flyto/data-voyage buttons rendered by
 *    renderSide's mode==='flight' branch. Mode 'flight' is
 *    unreachable in both worlds: Observation setMode refuses
 *    flight/launch and the build strips its mode button;
 *    Simulation's setMode stub is launch-only and the flight
 *    bodies shipped there as inert stubs. flight.active /
 *    voyage.active were therefore never set anywhere; every
 *    advance/retarget/HUD path gated on them was dead.
 *  - universe-retarget.js: sole consumer was retargetFlight,
 *    itself gated on flight.active.
 * Live and preserved: Observation teleport/fly connected travel
 * (destPicker destFlyMode/destTeleportMode -> observationTeleport
 * / startObserverTransit, observationLand). Do not restore the
 * dead stack. Owner preset exact; stamp not bumped; worlds not
 * regenerated in this slice (parent regen). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const shell = read('tools/shell.html');
const css = read('style.css');
const build = read('tools/build-entries.mjs');
const simManifest = JSON.parse(read('simulation/manifest.json'));
const obsManifest = JSON.parse(read('observation/manifest.json'));

test('98 dead files deleted, not restored', () => {
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../universe-retarget.js', import.meta.url)), false);
});

test('98 shell: no transit/retarget/flightHud/transitHud/flight button; TOTAL exact', () => {
  assert.doesNotMatch(shell, /src="universe-(transit|retarget)\.js/);
  assert.doesNotMatch(shell, /id="(transitHud|flightHud|flHudTxt|flHudBar|flHudLand|flHudAbort)"/);
  assert.doesNotMatch(shell, /data-mode="flight"/);
  assert.match(shell, /var TOTAL=78,/ /* deep-local-159 spine script */); /* 73 - transit - retarget - sim-observation */
  /* live connected-travel DOM stays */
  assert.match(shell, /id="destPicker"/);
  assert.match(shell, /id="travelOv"/);
  assert.match(shell, /id="destFlyMode"/);
  assert.match(shell, /id="destTeleportMode"/);
});

test('98 manifests: Simulation no longer excludes deleted units; Observation unchanged', () => {
  for (const f of ['universe-transit.js', 'universe-retarget.js'])
    assert.equal(simManifest.excludeScripts.includes(f), false, f);
  for (const d of ['transitHud', 'flightHud'])
    assert.equal(simManifest.excludeDomIds.includes(d), false, d);
  assert.equal(simManifest.excludeScripts.length, 9); /* sim-observation exclusion retired with file */
  assert.equal(obsManifest.excludeScripts.length, 43); /*165 sever-debris excluded*/
});

test('98 app: no transit/retarget/flight-panel wiring; flight/shipGroup excised in 100', () => {
  assert.doesNotMatch(app, /UniverseTransit|UniverseRetarget|data-flyto|data-voyage|data-abort|flightHud|transitHud|flHud/);
  assert.doesNotMatch(app, /flight\.active=true|voyage\.active=true/);
  /* inert stub names deleted, not kept: zero/trivial callers removed */
  assert.doesNotMatch(app, /var (startFlight|startVoyage|retargetFlight|advancePhysical|displayPhysical|abortFlight|abortVoyage|updateShip|updateFlightUI|updateVoyage|voyageHud|buildShip|shipHit|flightTarget|physicalStart)=/);
  assert.doesNotMatch(app, /var (FLIGHT_TARGETS|VOYAGES|voyage)=/);
  assert.doesNotMatch(app, /\bfmtDur\(/);
  assert.doesNotMatch(app, /flightWarpReadout/);
  /* deep-local-101: flight/shipGroup state excised entirely (was
   * constant-false/null shared guards + status since 98) */
  assert.doesNotMatch(app, /var shipGroup=/);
  assert.doesNotMatch(app, /var flight=\{/);
  assert.doesNotMatch(app, /flightDiag:|flightElapsed:/); /* field forms; excision comment may name them */
  /* mode flight remains refused in Observation, launch-only stub in Simulation */
  assert.match(app, /_entry==='observation'&&\(m==='launch'\|\|m==='flight'\)\)return;/);
});

test('98 live Observation teleport/fly connected travel preserved', () => {
  assert.match(app, /function startObserverTransit\(from,to,opts\)/);
  assert.match(app, /function observationTeleport\(to,opts\)/);
  assert.match(app, /function observationLand\(id\)/);
  assert.match(app, /destState\.travel==='teleport'\)observationTeleport\(destState\.to,_o\);else startObserverTransit\(destState\.from,destState\.to,_o\)/);
  assert.match(app, /destState\.travel='fly'/);
  assert.match(app, /destState\.travel='teleport'/);
});

test('98 css: transitHud gone, dedicated flightHud rules gone', () => {
  assert.doesNotMatch(css, /transitHud|transitMetrics|transitPhysics/);
  assert.doesNotMatch(css, /#flightHud|#flHud/);
  /* followHud sheet rule kept */
  assert.match(css, /body:has\(#followHud\.show\) \.side/);
});

test('98 build fail-loud guards pin the retirement', () => {
  assert.match(build, /'universe-transit\.js','universe-retarget\.js','universe-sim-observation\.js','transitHud','flightHud'/);
  assert.match(build, /retired transit\/flight\/voyage leak/);
});

test('98 owner preset exact and stamp deep-local-98', () => {
  const walkthrough = read('universe-walkthrough.js');
  assert.match(walkthrough, /24,938/);
  assert.match(walkthrough, /Reserve 30/);
  assert.match(read('universe-build.js'), /2026-12-22-deep-local-179/);
});
