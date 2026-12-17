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
  const T = ctx.THREE;
  const start = app.indexOf('function lcMinimumDepartureDv(');
  const end = app.indexOf('function startLaunch()', start);
  assert.ok(start >= 0 && end > start);
  const calls = { exitLaunch: 0, phases: [], classes: [] };
  let handoff;
  Object.assign(ctx, {
    D2R: Math.PI / 180, simMs: 200000, launchActive: true,
    canonicalBodyOrientation: () => new T.Quaternion(),
    physicalBody: (id, ms) => id === 'moon' ? [1e11 + 384400000, ms * 30, 0] : [1e11, ms * 30, 0],
    UniverseRealism: { BODIES: { earth: { radiusKm: 6371 } } },
    lcSetMsg: () => {}, lcAudioStop: () => {},
    lcSetPhase: (p) => calls.phases.push(p),
    startPhysicalTransfer: (target, opts) => { handoff = { target, ...opts }; return true; },
    exitLaunch: () => { calls.exitLaunch++; ctx.launchActive = false; },
    skyReturnAll: () => {},
    document: {
      body: { classList: { remove() {}, add(c) { calls.classes.push(c); } } },
      getElementById: () => ({ hidden: true, click() {} }),
    },
    physicalTransfer: { chase: true },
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
  assert.equal(h.ctx.launchActive, true, 'mission continues after SECO');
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
  assert.equal(h.ctx.launchActive, true);
  assert.match(h.calls.phases.join(' '), /Departure/);
});

test('every exitLaunch caller is an explicit user exit', () => {
  const callers = [...app.matchAll(/exitLaunch\(\)/g)].map(m => m.index);
  // Definition itself is `function exitLaunch(){`, not a call.
  assert.equal(callers.length, 7, 'six call sites + definition, all explicit user actions (batch64: Ignition-restart teardown is the sixth)');
  const cont = app.match(/function lcContinueDragon\(st\)\{([\s\S]*?)\n\}/)[1];
  assert.doesNotMatch(cont, /exitLaunch\(\)/);
  // Explicit exits: setMode away from launch, exitSurface, asset-gate
  // back, lcExit button. Each is a user action, never a flight event.
  assert.match(app, /if\(m==='launch'\)\{enterLaunchPad\(\)\} else if\(typeof launchActive!=='undefined'&&launchActive\)\{exitLaunch\(\)\}/);
  assert.match(app, /if\(launchActive\)exitLaunch\(\);\s+\/\/ leaving the ground/);
  assert.match(app, /function returnToEntryPicker\(\)\{[\s\S]*?if\(launchActive\)exitLaunch\(\);/,
    'gate back cancels to entry (explicit user exit)');
  assert.match(app, /lcExit'\)\.onclick=function\(\)\{exitLaunch\(\);/);
  // Explicit exit after handoff also ends the physical transfer.
  assert.match(app, /mission-orbit'\)\)\{document\.body\.classList\.remove\('mission-orbit'\);physicalTransfer=null;/);
});

test('recorder camera semantics: capsule distance separate from pad', () => {
  assert.match(app, /capsuleDistanceM:capsuleDist/);
  assert.match(app, /padDistanceM:dist/);
  assert.match(app, /L\.s2\.getWorldPosition\(_cp\)/);
  // Phase after handoff reads guidance label, not stale SECO telemetry.
  assert.match(app, /physicalTransfer\.fromLaunch\)\?physicalGuidanceLabel\(physicalTransfer\)/);
});

test('dragon view reframes stale zoom to 24 m on select', async () => {
  const Cam = (await import('../universe-launch-cam.js')).default ||
    globalThis.UniverseLaunchCam;
  const cam = Cam && Cam.set ? Cam : null;
  assert.ok(cam, 'launch cam api');
  cam.reset();
  cam.set('dragon');
  assert.equal(cam.debug().dist, 24);
  // Zoom far out, leave, return: framing restored.
  for (let i = 0; i < 40; i++) cam.zoomWheel(120);
  assert.ok(cam.debug().dist > 60, 'zoomed out ' + cam.debug().dist);
  cam.set('chase'); cam.set('dragon');
  assert.equal(cam.debug().dist, 24, 'dragon reframed on select');
  cam.reset();
});

test('top-view site reveals sub-budgeted; restore cooldown quarter-rate', async () => {
  const src = readFileSync('universe-scene-lod.js', 'utf8');
  assert.match(src, /siteRevealBudget = opts\.siteRevealBudget \|\| \(constrained \? 4 : Infinity\)/);
  assert.match(src, /restoreCooldownUntil = nowMs \+ 2000/);
  assert.match(src, /nowMs < restoreCooldownUntil/);
  assert.doesNotMatch(src, /lastRevealAt = -Infinity;\n      return rehidden;/);
});
