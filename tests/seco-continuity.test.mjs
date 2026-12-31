import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Owner phone log 2026-12-14 18:53Z (Build earth-white-1): gate
 * 30.8 s, pad 1.83M tris ~19-20 fps, liftoff survived, context lost
 * on top view 145.3 s restored 146.0 s, eye-cycle survived, CENTRE
 * SEPARATION 168 s, SECO orbit insertion 178.4 s, then 180.3 s
 * exitLaunch:true, launchActive:false, camera ground 2,789,567 m
 * from pad, site restore loading, session dead 182 s.
 *
 * Root cause: lcContinueDragon called exitLaunch() as its handoff —
 * disposing vehicle LOD/batches, resetting Falcon + camera, and
 * stripping body.launching (walkthrough died with it). Capsule
 * separation is not an exit. Only explicit user exit may end launch.
 * Recorder distanceM was camera-to-pad, misread as capsule drift. */

const app = readFileSync('app.js', 'utf8');

function handoffCtx() {
  const ctx = vm.createContext({ console });
  ctx.window = ctx; ctx.self = ctx;
  vm.runInContext(readFileSync('lib/three.min.js', 'utf8'), ctx);
  vm.runInContext(readFileSync('universe-physics.js', 'utf8'), ctx);
  vm.runInContext(readFileSync('universe-state.js', 'utf8'), ctx); /* deep-local-65 S store */
  const T = ctx.THREE;
  const start = app.indexOf('function lcMinimumDepartureDv(');
  const end = app.indexOf('function startLaunch()', start);
  assert.ok(start >= 0 && end > start);
  const calls = { exitLaunch: 0, phases: [], classes: [] };
  let handoff;
  Object.assign(ctx, {
    D2R: Math.PI / 180,
    S: (() => { const S = ctx.UniverseState.create({ simMs: 200000 }); S.flight.launchActive = true; S.flight.physicalTransfer = { chase: true }; return S; })(),
    canonicalBodyOrientation: () => new T.Quaternion(),
    physicalBody: (id, ms) => id === 'moon' ? [1e11 + 384400000, ms * 30, 0] : [1e11, ms * 30, 0],
    UniverseRealism: { BODIES: { earth: { radiusKm: 6371 } } },
    lcSetMsg: () => {}, lcAudioStop: () => {},
    lcSetPhase: (p) => calls.phases.push(p),
    startPhysicalTransfer: (target, opts) => { handoff = { target, ...opts }; return true; },
    exitLaunch: () => { calls.exitLaunch++; ctx.S.flight.launchActive = false; },
    skyReturnAll: () => {},
    document: {
      body: { classList: { remove() {}, add(c) { calls.classes.push(c); } } },
      getElementById: () => ({ hidden: true, click() {} }),
    },
  });
  vm.runInContext(app.slice(start, end), ctx);
  return { ctx, calls, get handoff() { return handoff; } };
}
const snap = (dragonMassKg) => ({
  phase: 'dragon-coast', t: 600, position: [6571000, 0, 0],
  velocity: [0, 7800, 0], altitude: 200000,
  orbit: { periapsisAltitude: 195000 }, dragonMassKg,
});

test('SECO handoff: parking orbit, launchActive stays true, no exitLaunch', () => {
  const h = handoffCtx();
  const st = { done: true, snap: snap(12519), missionDestination: 'earth', declaredDragonFuel: 0, launchEpoch: 100000 };
  assert.equal(h.ctx.lcContinueDragon(st), true);
  assert.equal(h.handoff.target, 'earth');
  assert.equal(h.handoff.parking, true);
  assert.equal(h.calls.exitLaunch, 0, 'SECO must not exitLaunch');
  assert.equal(h.ctx.S.flight.launchActive, true, 'mission continues after SECO');
  assert.equal(st.handedOff, true);
  assert.ok(h.calls.classes.includes('mission-orbit'));
  assert.match(h.calls.phases.join(' '), /parking orbit/i,
    'phase names parking orbit (walkthrough departure step keys on it)');
});

test('SECO handoff: Moon departure armed, launchActive stays true', () => {
  const h = handoffCtx();
  const st = { done: true, snap: snap(37530), missionDestination: 'moon', declaredDragonFuel: 27500, heatShield: 'lunar', launchEpoch: 100000 };
  assert.equal(h.ctx.lcContinueDragon(st), true);
  assert.equal(h.handoff.target, 'moon');
  assert.equal(h.handoff.parking, false);
  assert.equal(h.calls.exitLaunch, 0);
  assert.equal(h.ctx.S.flight.launchActive, true);
  assert.match(h.calls.phases.join(' '), /Departure/);
});

test('every exitLaunch caller is an explicit user exit', () => {
  const callers = [...app.matchAll(/exitLaunch\(\)/g)].map(m => m.index);
  // Definition itself is `function exitLaunch(){`, not a call.
  assert.equal(callers.length, 6, 'five call sites + definition, all explicit user actions (setMode, exitSurface, gate back, ignition-restart teardown, lcExit)');
  const cont = app.match(/function lcContinueDragon\(st\)\{([\s\S]*?)\n\}/)[1];
  assert.doesNotMatch(cont, /exitLaunch\(\)/);
  // Explicit exits: setMode away from launch, exitSurface, asset-gate
  // back, lcExit button. Each is a user action, never a flight event.
  assert.match(app, /if\(m==='launch'\)\{enterLaunchPad\(\)\} else if\(typeof S\.flight\.launchActive!=='undefined'&&S\.flight\.launchActive\)\{exitLaunch\(\)\}/); /* deep-local-65 */
  assert.match(app, /if\(S\.flight\.launchActive\)exitLaunch\(\);\s+\/\/ leaving the ground/);
  assert.match(app, /function returnToEntryPicker\(\)\{[\s\S]*?if\(S\.flight\.launchActive\)exitLaunch\(\);/,
    'gate back cancels to entry (explicit user exit)');
  assert.match(app, /lcBind\('lcExit','onclick',function\(\)\{exitLaunch\(\);/);
  // Explicit exit after handoff also ends the physical transfer.
  assert.match(app, /mission-orbit'\)\)\{document\.body\.classList\.remove\('mission-orbit'\);S\.flight\.physicalTransfer=null;/);
});

test('recorder camera semantics: capsule distance separate from pad', () => {
  assert.match(app, /capsuleDistanceM:capsuleDist/);
  assert.match(app, /padDistanceM:dist/);
  /* root298: capsuleDistanceM measures the capsule CENTRE
   * (s2+20.3 attached / real centre after dragon sep), not the
   * s2 origin — origin distance drifted 29->37 m in ascent
   * while the chosen 17 m view stayed exact (root297). */
  assert.match(app, /getWorldPosition98\(L\.s2,capsuleCentre298=new THREE\.Vector3\(\)\)/);
  assert.match(app, /distanceTo\(capsuleCentre298\)/);
  // Phase after handoff reads guidance label, not stale SECO telemetry.
  assert.match(app, /S\.flight\.physicalTransfer\.fromLaunch\)\?physicalGuidanceLabel\(S\.flight\.physicalTransfer\)/);
});

test('dragon view preserves chosen zoom on select (deep-local-114)', async () => {
  const Cam = (await import('../universe-launch-cam.js')).default ||
    globalThis.UniverseLaunchCam;
  const cam = Cam && Cam.set ? Cam : null;
  assert.ok(cam, 'launch cam api');
  cam.reset();
  cam.set('dragon');
  assert.equal(cam.debug().dist, 24);
  // Zoom far out, leave, return: chosen distance preserved.
  for (let i = 0; i < 40; i++) cam.zoomWheel(120);
  const zoomed = cam.debug().dist;
  assert.ok(zoomed > 60, 'zoomed out ' + zoomed);
  cam.set('chase'); cam.set('dragon');
  assert.equal(cam.debug().dist, zoomed, 'dragon distance preserved on select');
  cam.reset();
});

test('top-view site reveals sub-budgeted; restore cooldown quarter-rate', async () => {
  const src = readFileSync('universe-scene-lod.js', 'utf8');
  assert.match(src, /siteRevealBudget = budgetOpt\(opts\.siteRevealBudget, constrained \? 4 : Infinity\)/); /* deep-local-101 NaN budget safe */
  assert.match(src, /restoreCooldownUntil = nowMs \+ 2000/);
  assert.match(src, /if \(!isFinite\(nowMs\)\) nowMs = 0;/); /* deep-local-101 NaN clock cannot latch cooldown */
  assert.match(src, /nowMs < restoreCooldownUntil/);
  assert.doesNotMatch(src, /lastRevealAt = -Infinity;\n      return rehidden;/);
});
