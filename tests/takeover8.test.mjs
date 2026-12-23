import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Cam from '../universe-launch-cam.js';
import '../universe-anticipate.js';
import '../universe-physics.js';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

test('takeover-9 stamp', () => {
  assert.match(read('universe-build.js'), /2026-12-23-deep-local-188/);
  assert.match(read('index.html'), /universe-build" content="2026-12-23-deep-local-188"/);
});

test('SECO visibility: ground handoff keeps observer eye (deep-local-47)', () => {
  const g = Cam.handoffView('ground', {});
  assert.equal(g.kind, 'observer'); assert.equal(g.chase, false);
});

test('camera follow: return chase not gated on view.id, recorder uses destination camera', () => {
  assert.doesNotMatch(app, /returnVehicle&&\(destinationReturnModel\|\|destinationDragonX\)&&view\.id==='earth'/);
  assert.match(app, /_gw\.distanceTo\(worldCamera\.position\.clone\(\)\.add\(worldRoot\.position\)\)/); /* deep-local-155/157 capsule distance metres */
  assert.match(app, /worldCamera:_destCam/);
});

test('no duplicate capsule to release (158)', () => {
  const m = read('lunx-model.js');
  assert.doesNotMatch(m, /sharedImagesReleased|releaseUpperDuplicate/);
  assert.match(m, /flownCapsule:flownCapsuleModel/);
});

test('exit sequencing: staged jobs serial, no capsule compile, LOD quarter rate (158)', () => {
  assert.doesNotMatch(app, /compileCapsuleForDestination|deferred-restore-burst/);
  assert.match(read('universe-scene-lod.js'), /__anticipateLevel === 'critical'/);
  const A = globalThis.UniverseAnticipate;
  const order = []; const queue = [];
  const sched = (fn) => queue.push(fn);
  const mk = (label, n) => Array.from({length:n},(_,i)=>({name:label+i,run(){order.push(label+i);}}));
  A.runStaged(mk('a',3), {staged:true,label:'a',schedule:sched});
  A.runStaged(mk('b',2), {staged:true,label:'b',schedule:sched});
  while (queue.length) queue.shift()();
  assert.deepEqual(order, ['a0','a1','a2','b0','b1'], 'no interleaving');
});

test('departure: wider perigee/node arcs, progress label, earlier phasing adjust', () => {
  const p = read('universe-physics.js')+read('universe-guidance.js');
  assert.match(p, /_departureProgress/);
  assert.match(p, /warp|_departureProgress/);
  assert.match(p, /_departureProgress=\{phase/);
  assert.match(p, /e>=0\.1&&r<3e7/);
  assert.match(app, /apoapsis '\+Math\.round\(_dp\?\.apoAltKm/);
});

test('entry appearance: shell stain capped to lower shell', () => {
  const v = read('universe-return-visual.js');
  assert.match(v, /drLow=1\.0-smoothstep\(0\.05,0\.55,drH\)/);
  assert.match(v, /a\.isShield\?\.45:\.30/);
});

test('panels preserve HUD state at handoff/departure/entry', () => {
  assert.match(app, /phaseNow==='earth-entry'\|\|phaseNow==='departure'/);
  assert.ok((app.match(/classList\.remove\('launch-hud-open'\)/g)||[]).length <= 1); /* deep-local-111 no force-close, exitLaunch only */
});

test('terminal clock: stop advances time, travel-step throw requeues', () => {
  assert.match(app, /if\(f\.stop&&qaBudget===undefined\)\{used=Math\.min\(requested,budget\);state\.elapsed\+=used/);
  assert.match(app, /where:'travel-step'/);
  assert.match(app, /queueTravelStep\(_ts\)/);
});

test('interactive: chute command anytime, physics decides; change destination rebuilds', () => {
  const p = read('universe-physics.js')+read('universe-guidance.js');
  assert.match(p, /canopy destroyed/);
  assert.match(p, /manual request queues above 12 km/);
  assert.match(app, /simDestChooser/);
  assert.match(app, /simDestChooser/);
  const P = globalThis.UniversePhysics;
  const s = P.start([P.bodies.earth[0]+3000,0,0],[0,100,0]);
  P.beginEarthReturn(s);
  s.air={id:'earth',h:3000,speed:300,q:20000,relative:[-300,0,0],up:[1,0,0]};
  assert.equal(P.commandDragonReturn(s,'main'), true, 'accepted, not locked');
  /* deep-local-45: early Deploy queues whole sequence; canopy is
     destroyed only on actual out-of-envelope deployment, not request. */
  assert.match(s.returnVehicle.chuteFailure, /Deploy queued/);
  assert.equal(s.returnVehicle.mainRequested, true);
  assert.equal(s.returnVehicle.drogueRequested, true);
});
