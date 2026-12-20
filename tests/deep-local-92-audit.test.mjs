/* deep-local-92 next audit gaps (local only, headless != fixed):
 *  1. Retarget NaN/Infinity guards: a NaN mu/state produced a NaN
 *     plan with a 'NaN km/s' warning; an infinite node wrote
 *     Infinity into the live ship velocity; spend(Infinity)
 *     poisoned the budget permanently; a zero-velocity ship
 *     applied 0 m/s and was charged the full total. Invalid input
 *     now throws before mutation/spend; finite unaffordable plans
 *     still warn and burn (no refusal).
 *  2. Cabin anchor Box3: cabinAnchors ran setFromObject over the
 *     cabin/console/seat subtrees every frame. Exact boxes now
 *     refresh at most every 500 ms into root-local cache; the
 *     world transform (exact centres) applies every frame.
 *     applyDirectCamera + both direct reports are pooled.
 *  3. Cues update() pooled: events/active/result, no pair-array
 *     forEach, no Object.keys/map/filter per frame.
 * Owner preset untouched; stamp stays deep-local-91. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as T from '../lib/three-r180/build/three.module.js';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const Cam = require('../universe-launch-cam.js');
const Cues = require('../universe-cues.js');
import '../universe-cabin-hero.js';
const CabinHero = globalThis.UniverseCabinHero;


/* ---------- 1. retarget retired (deep-local-98) ---------- */
test('92 retarget module deleted; inert stub, live travel preserved', () => {
  assert.equal(existsSync(new URL('../universe-retarget.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false);
  const app = read('app.js');
  assert.ok(!app.includes('var retargetFlight=')); /* inert name deleted */
  assert.ok(!app.includes('UniverseRetarget') && !app.includes('planRetarget'));
  assert.match(app, /function startObserverTransit\(from,to,opts\)/);
  assert.match(app, /function observationTeleport\(to,opts\)/);
});

/* ---------- 2. cabin anchor Box3 cache ---------- */
function cabinRoot() {
  const root = new T.Group(); root.name = 'LUNX_root';
  const upper = new T.Group(); upper.name = 'V26_Upper_stack_visual_ROOT';
  root.add(upper);
  const mat = new T.MeshStandardMaterial();
  const box = (parent, name, w, h, d, x, y, z) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.name = name; m.position.set(x, y, z); parent.add(m); return m;
  };
  const cabin = new T.Group();
  cabin.name = 'Falcon9Crew_DragonCabin_Interior_V4'; upper.add(cabin);
  box(cabin, 'cabin-shell', 3.4, 2.4, 3.4, 0, 1.2, 0);
  const seats = new T.Group();
  seats.name = 'Four_independent_seat_assemblies'; upper.add(seats);
  const seatMesh = box(seats, 'seat', 1.2, 1, 1, 0, 0.6, -0.8);
  const consoleNode = new T.Group();
  consoleNode.name = 'Flight_display_console'; upper.add(consoleNode);
  box(consoleNode, 'console-face', 2, 0.6, 0.4, 0, 1.1, 0.9);
  root.position.set(10, 500, -20);
  root.updateMatrixWorld(true);
  return { root, upper, cabin, seats, seatMesh, consoleNode };
}
/* deep-local-98: box98 bounded replica replaces Box3.setFromObject;
 * each subtree refresh unions exactly one geometry box per anchor
 * (cabin/console/seat), cached frames union nothing. Count unions,
 * and pin that the recursive THREE path is never used. */
function countSetFromObject() {
  const origUnion = T.Box3.prototype.union;
  const origSet = T.Box3.prototype.setFromObject;
  let n = 0, setCalls = 0;
  T.Box3.prototype.union = function (...a) { n++; return origUnion.apply(this, a); };
  T.Box3.prototype.setFromObject = function (...a) { setCalls++; return origSet.apply(this, a); };
  return { get: () => n, setCalls: () => setCalls,
    restore: () => { T.Box3.prototype.union = origUnion;
      T.Box3.prototype.setFromObject = origSet; } };
}

test('92 cabin anchors: subtree Box3 at most every 500 ms, centres exact per frame', () => {
  Cam.reset();
  const { root, seatMesh } = cabinRoot();
  const L = { lunxRoot: root };
  const counter = countSetFromObject();
  const realNow = Date.now;
  let now = realNow();
  Date.now = () => now;
  try {
    const a1 = Cam.cabinAnchors(T, L);
    assert.ok(a1, 'anchors found');
    assert.equal(counter.get(), 3, 'one exact refresh: cabin+console+seat');
    assert.equal(counter.setCalls(), 0, 'bounded box98, never recursive setFromObject');
    const centre1 = a1.center.clone(), seats1 = a1.seats.clone();
    /* 120 frames of capsule motion: no subtree re-measure, and the
     * centres track the root translation exactly. */
    for (let i = 1; i <= 120; i++) {
      root.position.set(10 + i, 500 + i * 2, -20 - i);
      root.updateMatrixWorld(true);
      const a = Cam.cabinAnchors(T, L);
      assert.ok(Math.abs(a.center.x - (centre1.x + i)) < 1e-9);
      assert.ok(Math.abs(a.center.y - (centre1.y + i * 2)) < 1e-9);
      assert.ok(Math.abs(a.seats.z - (seats1.z - i)) < 1e-9);
    }
    assert.equal(counter.get(), 3, '120 frames add zero subtree re-measures');
    /* Rotation: centre is the affine image of the local centre. */
    root.position.set(0, 0, 0); root.rotation.set(0.3, -0.9, 0.5);
    root.updateMatrixWorld(true);
    const a2 = Cam.cabinAnchors(T, L);
    const expected = new T.Vector3(0, 1.2, 0).applyMatrix4(root.matrixWorld);
    assert.ok(a2.center.distanceTo(expected) < 1e-9,
      `rotated centre ${a2.center.toArray()} vs ${expected.toArray()}`);
    assert.ok(a2.forward.length() > 0.999 && a2.forward.length() < 1.001);
    assert.equal(counter.get(), 3, 'rotation adds zero re-measures');
    /* Internal change (seat moved by reflow/streaming) is stale
     * for at most the refresh cadence, then self-heals. */
    const seatsBefore = a2.seats.clone();
    seatMesh.position.z += 0.5; root.updateMatrixWorld(true);
    const a3 = Cam.cabinAnchors(T, L);
    assert.ok(a3.seats.distanceTo(seatsBefore) < 1e-9, 'within cadence: cached');
    now += 501;
    const a4 = Cam.cabinAnchors(T, L);
    assert.equal(counter.get(), 6, 'refresh after 500 ms');
    assert.ok(a4.seats.distanceTo(seatsBefore) > 0.4, 'moved seat picked up');
  } finally {
    Date.now = realNow;
    counter.restore();
    Cam.reset();
  }
});

test('92 cabin anchors: empty cabin retries on cadence, info objects pooled', () => {
  Cam.reset();
  const { root, cabin, seats, consoleNode } = cabinRoot();
  cabin.clear(); /* geometry not landed yet: named group, no meshes */
  const L = { lunxRoot: root };
  const counter = countSetFromObject();
  const realNow = Date.now;
  let now = realNow();
  Date.now = () => now;
  try {
    for (let i = 0; i < 120; i++)
      assert.equal(Cam.cabinAnchors(T, L), null);
    assert.equal(counter.get(), 0, 'empty cabin unions nothing, not re-measured per frame');
    assert.equal(counter.setCalls(), 0, 'bounded box98 only');
    const shell = new T.Mesh(new T.BoxGeometry(3.4, 2.4, 3.4),
      new T.MeshStandardMaterial());
    shell.name = 'cabin-shell'; shell.position.set(0, 1.2, 0);
    cabin.add(shell); root.updateMatrixWorld(true);
    assert.equal(Cam.cabinAnchors(T, L), null, 'still within cadence');
    now += 501;
    const a = Cam.cabinAnchors(T, L);
    assert.ok(a, 'anchors appear at next refresh');
    const info1 = Cam.debug().anchorInfo;
    assert.ok(info1.cabinBox && info1.consoleBox && info1.seatBox);
    Cam.cabinAnchors(T, L);
    const info2 = Cam.debug().anchorInfo;
    assert.equal(info2, info1, 'anchorInfo pooled');
    assert.equal(info2.consoleBox, info1.consoleBox, 'box info pooled');
    /* Missing console/seat: null in the report, no fresh fallback
     * object allocated next frame (source pin for the old path). */
    seats.clear(); consoleNode.clear(); root.updateMatrixWorld(true);
    now += 501;
    assert.ok(Cam.cabinAnchors(T, L), 'cabin alone still anchors');
    assert.equal(Cam.debug().anchorInfo.consoleBox, null);
    assert.equal(Cam.debug().anchorInfo.seatBox, null);
    assert.ok(!read('universe-launch-cam.js').includes('|| {min:[0,0,0]'),
      'per-frame info fallback allocation gone');
  } finally {
    Date.now = realNow;
    counter.restore();
    Cam.reset();
  }
});

test('92 direct camera + reports pooled, values track the capsule', () => {
  const root = new T.Group(), cabin = new T.Group();
  cabin.name = 'Falcon9Crew_DragonCabin_Interior_V4'; root.add(cabin);
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide });
  const add = (name, geo, x, y, z) => {
    const m = new T.Mesh(geo, mat); m.name = name;
    m.position.set(x, y, z); cabin.add(m); return m;
  };
  const seats = new T.Group();
  seats.name = 'Four_independent_seat_assemblies'; cabin.add(seats);
  const seat = new T.Mesh(new T.BoxGeometry(.6, .35, .4), mat);
  seat.position.set(0, -.4, -.8); seats.add(seat);
  for (let i = 1; i <= 3; i++)
    add('Display_0' + i + '_glass', new T.PlaneGeometry(.44, .3),
      .48 * (i - 2), .15, .65);
  const cam = new T.PerspectiveCamera(60, 16 / 9, .025, 100);
  const d1 = CabinHero.applyDirectCamera(T, root, cam, 'screens');
  assert.ok(d1 && d1.visible === d1.total);
  const eye1 = cam.position.clone(), target1 = d1.target.clone();
  const localEye = d1.localEye, localTarget = d1.localTarget, normal = d1.normal;
  root.position.set(12, 50, -30); root.rotation.set(.3, -.9, .5);
  root.updateMatrixWorld(true);
  const d2 = CabinHero.applyDirectCamera(T, root, cam, 'screens');
  assert.equal(d2, d1, 'result object pooled');
  assert.equal(d2.localEye, localEye);
  assert.equal(d2.localTarget, localTarget);
  assert.equal(d2.normal, normal);
  assert.ok(cam.position.distanceTo(root.localToWorld(eye1.clone())) < 1e-8,
    'eye tracks capsule exactly');
  assert.ok(d2.target.distanceTo(root.localToWorld(target1.clone())) < 1e-8,
    'target tracks capsule exactly');

  /* Launch-cam direct report: pooled object + target array. */
  Cam.reset(); Cam.set('screens');
  const s2 = new T.Group(); s2.position.set(12, 50, -30);
  const L = { s1: new T.Group(), s2, falcon: new T.Group(),
    lunxRoot: root, padPos: new T.Vector3(0, 0, 0) };
  assert.equal(Cam.apply(T, L, cam, { trackPos: new T.Vector3(12, 50, -30) }), true);
  const rep1 = Cam.debug().direct;
  assert.ok(rep1 && rep1.mode === 'screens');
  const repTarget = rep1.target, repX1 = rep1.target[0];
  root.position.set(20, 60, -10); root.updateMatrixWorld(true);
  assert.equal(Cam.apply(T, L, cam, { trackPos: new T.Vector3(20, 60, -10) }), true);
  const rep2 = Cam.debug().direct;
  assert.equal(rep2, rep1, 'directReport pooled');
  assert.equal(rep2.target, repTarget, 'report target array pooled');
  assert.ok(Math.abs(rep2.target[0] - repX1) > 1,
    'report values moved with the capsule');
  Cam.reset();
  assert.equal(Cam.debug().direct, null, 'reset clears the report');
});

/* ---------- 3. cues pooling ---------- */
test('92 cues: update result/events/active pooled, semantics unchanged', () => {
  const engine = Cues.createCueEngine({});
  const near = { t: 1, altitude: 5600, speedRel: 150, radialSpeed: -150,
    chuteStatus: 'armed', failure: null, phase: 'entry', done: false };
  const r1 = engine.update(null, near);
  assert.equal(r1.events.length, 1);
  assert.equal(r1.events[0].id, 'drogue');
  assert.equal(r1.active.length, 1);
  assert.equal(r1.active[0].id, 'drogue');
  const events = r1.events, active = r1.active;
  for (let i = 0; i < 120; i++) {
    const r = engine.update(null, { ...near, t: 1 + i * 0.1 });
    assert.equal(r, r1, 'result pooled');
    assert.equal(r.events, events);
    assert.equal(r.active, active);
    assert.equal(r.events.length, 0, 'no repeat fire');
    assert.equal(r.active[0].id, 'drogue');
  }
  const r2 = engine.update(null,
    { ...near, t: 20, failure: 'structural-breakup', destroyed: true });
  assert.ok(r2.events.some((e) => e.type === 'cue-missed' && e.id === 'drogue'));
  assert.equal(r2.active.length, 0);
  engine.reset();
  assert.equal(engine.active().length, 0);
  const src = read('universe-cues.js');
  assert.equal((src.match(/Object\.keys\(cues\)\.map/g) || []).length, 1,
    'Object.keys/map runs once at engine creation, not per update');
  assert.ok(!src.includes("[['drogue',DROGUE],['main',MAIN]]"),
    'no per-frame pair array');
});

/* ---------- app wiring pins (minimal app.js edits) ---------- */
test('92 app: retarget retired, destination report pooled', () => {
  const app = read('app.js');
  assert.ok(!app.includes('retarget unavailable: '),
    'dead planner error path deleted with the module');
  assert.ok(!app.includes('cabinDirectReport=direct?{...direct'),
    'destination direct report no longer spreads per frame');
  assert.ok(!app.includes('state.directReport={...direct'),
    'launch direct report no longer spreads per frame');
});
