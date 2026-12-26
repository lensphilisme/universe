/* deep-local-101 tranche C audit (local only, headless; owner
 * device verdict governs). Modules OTHER than app.js /
 * universe-runtime.js. Every case was executed against the
 * deep-local-99 tree first and reproduced:
 *  1. Continuous Earth: finite-huge dx/dz overflowed
 *     to Infinity/NaN coordinates; returnFrame datum
 *     overflow gave NaN y; ocean cutout constant -Infinity never
 *     cut; sample(huge lon / NaN heights) returned NaN into globe
 *     displacement; cloud-atlas assigners unbounded; update()
 *     clone()+toArray() per frame.
 *  2. Observer: Infinity equatorial radius / NaN-negative axes /
 *     negative mu poisoned body(), clearance, gravity and
 *     syncPhysics; subnormal direction radialRadius Infinity;
 *     gravity NaN altitude; circularInto NaN mu wrote NaN into
 *     the live out state; syncPhysics 'toString' catalogue key
 *     wrote onto the inherited function; body cache unbounded;
 *     flightReference candidate scan unbounded, NaN speed.
 *  3. Labels: margin -Infinity showed truncated labels; pad
 *     -Infinity disabled the UI-rect fade; NaN rect ignored;
 *     rect scan unbounded; cull beyond-cap hide loop unbounded,
 *     project() throw killed the pass, second per-tag Set alloc.
 *  4. Scene LOD: NaN camera revealed the whole managed set in
 *     one frame; pixelsFor Infinity radius NaN px failed open;
 *     focalPx fov 360 negative focal; negative budgets/caps
 *     pending-held or hid wholesale, Infinity interval froze
 *     reveals; NaN sceneryScale/anticipateScan huge; triCount
 *     Infinity poisoned caps; NaN sphere centre/matrix scale
 *     failed open; siteKind 'constructor' range was a function;
 *     SITE_RANGE caller-mutable; records unbounded; coldRoots
 *     negative grace released instantly; NaN clocks latched.
 *  5. Ephemeris: ttMinusClockSec(-1e308) Infinity -> jd NaN ->
 *     NaN state past both window checks (fallback defeated);
 *     moonState NaN jd returned NaN state; keplerArc string r0
 *     threw; centre-offset memo keyed on pinned boolean served
 *     a stale snapshot after release+re-pin; memos unbounded;
 *     Voyager file path unguarded.
 *  6. Descent: clamp(NaN) NaN thrust/port/stain/glow poisoned
 *     exhaust scale, door position, TPS colour; lat past pole
 *     wrapped direction vs clamped DEM; Infinity equatorial /
 *     NaN axes contact surface; patch span wrapped the planet;
 *     footTerrain NaN height read withinStroke; null pose/profile.
 *  7. Terrain: TTL cache unbounded on distinct ids; site/global
 *     DEM n/width/span unbounded or NaN; detail-survey span NaN
 *     poisoned coarse height; rawHeight offset undefined NaN;
 *     makeRing segments unbounded; mountTiles 'constructor'
 *     radius was the Object constructor; NaN camera pruned shell.
 * Finite legit behaviour pinned bit-identical below. Owner
 * preset exact: capsule 12,519, kit 24,938 + onboard 2,562 =
 * 27,500, lunar shield, flown 37,987, Reserve 30 clean.
 * Coordinator finish bumped stamp to deep-local-101, regen worlds. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
import '../universe-physics.js';
import '../universe-draco.js';
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
globalThis.window = globalThis;

const CE = require('../universe-continuous-earth.js');
globalThis.UniverseRealism = { BODIES: {
  earth: { radiusKm: 6371, equatorialRadiusKm: 6378.137,
    polarRadiusKm: 6356.752, muKm3S2: 398600.4418 },
  moon: { radiusKm: 1737.4, muKm3S2: 4902.8 },
  bad: { radiusKm: 1000, equatorialRadiusKm: Infinity,
    axesKm: [Infinity, NaN, -5], muKm3S2: -3 },
  toString: { radiusKm: 1000, muKm3S2: 5 },
} };
const Obs = require('../universe-observer.js');
const Labels = require('../universe-labels.js');
const SceneLOD = require('../universe-scene-lod.js');
require('../universe-ephemeris.js');
const Eph = globalThis.UniverseEphemeris;
require('../universe-descent-visual.js');
const Descent = globalThis.UniverseDescentVisual;
require('../universe-terrain.js');
const Terrain = globalThis.UniverseTerrain;
const Vehicles = require('../universe-vehicles.js');
const W = require('../universe-walkthrough.js');

test('100 Dragon-alone heavy kit exact, warned capture-short (TLI preset is the clean one)', () => {
  const plan = Vehicles.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(plan.capsuleKg, 12519);
  assert.equal(plan.kitKg, 24938);
  assert.equal(plan.onboardKg, 2562);
  assert.equal(plan.fuelKg, 27500);
  assert.equal(plan.flownMassKg, 37987);
  const s = W.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
    dv: 3787, req: 3132, reqKg: 17355, flown: 37987,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200 });
  assert.equal(s.warn, true, s.line); /* moon229: dv 3787 < 4100 capture bound */
  assert.match(s.line, /capture unaffordable/);
});

/* ---------- 1. continuous earth ---------- */
test('100 continuous-earth: overflow and sample poison fail closed', () => {
  assert.ok(CE.local(0, 0, Number.MAX_VALUE).every(Number.isFinite));
  assert.deepEqual(CE.position(0, 1000, Number.MAX_VALUE, 0), [0, 0, 0]);
  assert.equal(CE.returnFrame([6371000, 0, 0], 0, 1e308).position[1] > 0, true);
  assert.equal(CE.returnFrame([1.7e308, 1.7e308, 0], 0), null);
  assert.deepEqual(CE.oceanCutoutPlanes([1e308, 0, 0],
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1e308, 100), []);
  const grid = { width: 2, height: 2, heights: [0, 10, 20, 30] };
  assert.ok(Number.isFinite(CE.sample(grid, 0, 1e308)));
  assert.ok(Number.isFinite(CE.sample(grid, 1e308, 0)));
  assert.equal(CE.sample({ width: 2, height: 2,
    heights: [NaN, 10, 20, 30] }, 0, 0), 0);
  // goldens bit-identical
  assert.equal(CE.sample({ width: 4, height: 3,
    heights: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110] },
    0.3, -0.7), 47.90422432501595);
  assert.deepEqual(CE.local(0.5, -1.4, 1000),
    [38083.310193494355, 884.6368055241182, -4453.844008266919]);
  assert.deepEqual(CE.position(200000, 50000, 0.6, 0.8),
    [30941.449756518592, 199797.6402934529, 41255.26634202479]);
  assert.deepEqual(CE.returnFrame([6371000, 100000, 0], 3600).position,
    [-1556772.536507877, -192318.8891499797, 0]);
  const src = read('universe-continuous-earth.js');
  assert.match(src, /_assigners\.length>=64/);
  assert.doesNotMatch(src, /camera\.position\.clone\(\)/);
});

/* ---------- 2. observer ---------- */
test('100 observer: poisoned catalogue and directions fail closed', () => {
  const bad = Obs.body('bad');
  assert.deepEqual([...bad.axesM], [1000000, 1000000, 1000000]);
  assert.equal(bad.mu, null);
  assert.ok(Number.isFinite(Obs.radialRadius('bad', [1, 0, 0])));
  assert.equal(Obs.gravity('earth', NaN), null);
  assert.equal(Obs.gravity('earth', undefined), null);
  assert.equal(Obs.gravity('earth', 0), 9.820250487063928);
  assert.equal(Obs.radialRadius('earth', [1, 2, 3]), 6372004.9875152735);
  assert.ok(Number.isFinite(Obs.radialRadius('earth', [1e-320, 0, 0])));
  assert.equal(Obs.radialRadius('earth', null), null);
  assert.equal(Obs.geographic(null), null);
  assert.deepEqual(Obs.bodyFixedDirection(NaN, 0), [0, 0, 0]);
  assert.equal(Obs.relative('earth', null, [0, 0, 0]), null);
  assert.equal(Obs.relative('earth', [1e-200, 0, 0], [0, 0, 0]), null);
  // circularInto leaves out untouched on invalid input
  const out = { p: [1, 2, 3], v: [4, 5, 6] };
  assert.equal(Obs.circularInto(NaN, 6771000, [1, 0, 0], [0, 0, 1], 0, out), out);
  assert.deepEqual(out, { p: [1, 2, 3], v: [4, 5, 6] });
  Obs.circularInto(3.986e14, 6771000, [1, 0, 0], [1, 0, 0], 0, out);
  assert.deepEqual(out, { p: [1, 2, 3], v: [4, 5, 6] });
  assert.deepEqual(Obs.circular(3.986e14, 6771000, [1, 2, 3], [0, 1, 0], 1234), {
    p: [6638804.092528974, 621167.6458569226, -1177655.2877481203],
    v: [-770.8978763215592, -4040.319755726318, -6476.900300770011] });
  // syncPhysics: 'toString' becomes an own body, inherited fn untouched
  globalThis.UniversePhysics = { bodies: {} };
  Obs.syncPhysics();
  assert.equal(Object.prototype.hasOwnProperty.call(
    globalThis.UniversePhysics.bodies, 'toString'), true);
  assert.equal(globalThis.UniversePhysics.bodies.toString[0], 1000000);
  assert.equal(Object.prototype.toString[0], undefined);
  // flightReference guards
  assert.equal(Obs.flightReference([NaN, 0, 0], null, []), null);
  const ref = Obs.flightReference([6771000, 0, 0], [NaN, 0, 0],
    [{ id: 'earth', center: [0, 0, 0], velocity: [0, 0, 0] }]);
  assert.equal(ref.id, 'earth');
  assert.equal(ref.speedRelativeMps, null);
});

/* ---------- 3. labels ---------- */
test('100 labels: margin/pad/rect fail-open closed, cull bounded', () => {
  assert.equal(Labels.labelRectVisible(2, 0, 0, 10, 10, 400, 800, -Infinity), false);
  assert.equal(Labels.labelRectVisible(0, 0, 0, 10, 10, 400, 800, NaN), false);
  assert.equal(Labels.labelRectVisible(0, 0, 0, 10, 10, Infinity, 800), false);
  assert.equal(Labels.labelRectVisible(0, 0, 0, 10, 10, 400, 800), true);
  const cover = [{ l: 0, t: 0, r: 400, b: 800 }];
  assert.equal(Labels.labelFade(200, 400, 50, 20, 400, 800, cover, 24, -Infinity), 0);
  assert.equal(Labels.labelFade(200, 400, 50, 20, 400, 800,
    [{ l: NaN, t: 0, r: 400, b: 800 }]), 0);
  assert.equal(Labels.labelFade(200, 400, 50, 20, 400, 800,
    new Array(300).fill({ l: 0, t: 0, r: 1, b: 1 })), 0);
  assert.equal(Labels.labelFade(200, 400, 50, 20, 400, 800,
    [{ l: 0, t: 0, r: 100, b: 100 }]), 1);
  // project() throw hides the tag, does not kill the pass
  const tag = { visible: true, userData: {}, scale: { x: 1, y: 1 },
    position: { x: 0, y: 0, z: 0 },
    getWorldPosition: (v) => { v.x = 0; v.y = 0; v.z = 0; } };
  const view = { labelsOn: true, vw: 400, vh: 800, camX: 0, camY: 0,
    camZ: 10, fov: 60, aspect: 0.5, camera: {},
    vec: { x: 0, y: 0, z: 0, project() { throw Error('proj'); } } };
  const snap = Labels.cullSiteTags([tag], view, Labels.createTagCullScratch());
  assert.equal(tag.visible, false);
  assert.equal(snap.tags[0].show, false);
  // beyond-cap scan bounded: sparse huge array returns promptly
  const huge = new Array(1000000);
  const snap2 = Labels.cullSiteTags(huge, view, Labels.createTagCullScratch());
  assert.equal(snap2.tags.length, Labels.TAG_CULL_MAX);
});

/* ---------- 4. scene LOD ---------- */
class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new V3(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  applyMatrix4() { return this; }
}
function fakeObj(name, extra = {}) {
  return { uuid: name + Math.random(), name, children: [], parent: null,
    visible: true, userData: {}, matrixAutoUpdate: false,
    matrixWorldAutoUpdate: false,
    matrix: { elements: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1] },
    matrixWorld: { elements: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
      copy() {}, multiplyMatrices() {} },
    add(c) { c.parent = this; this.children.push(c); return this; },
    ...extra };
}
function fakeMesh(name, radius, extra = {}) {
  return fakeObj(name, { isMesh: true, material: { name: '' },
    geometry: { attributes: { position: { count: 12 } },
      boundingSphere: { center: new V3(), radius } }, ...extra });
}
test('100 scene-lod: px/focal/budgets sanitised, NaN camera holds', () => {
  assert.equal(SceneLOD.pixelsFor(Infinity, 100, 500), Infinity);
  assert.equal(SceneLOD.pixelsFor(2, Infinity, 500), 0);
  assert.equal(SceneLOD.pixelsFor(2, 100, 731), 29.836734693877553);
  assert.equal(SceneLOD.focalPx(844, 60), 730.9254407940663);
  assert.ok(SceneLOD.focalPx(844, 360) > 0);
  assert.ok(SceneLOD.focalPx(844, -60) > 0);
  assert.ok(Number.isFinite(SceneLOD.focalPx(Infinity, 60)));
  assert.ok(Object.isFrozen(SceneLOD.SITE_RANGE));

  const T = { Vector3: V3 };
  const api = SceneLOD.createController(T,
    { constrained: true, revealBudget: -5, cabinTriCap: -1,
      revealIntervalMs: Infinity });
  const root = fakeObj('Scene');
  const bolt = fakeMesh('detail_bolt', 0.01);
  root.add(bolt);
  const pad = fakeObj('ImportedPad');
  const pine = fakeMesh('env_dl_pine_3', 8);
  pine.userData.siteKind = 'constructor'; // inherited-range poison
  pad.add(pine);
  api.classify({ lunxRoot: root, importedPad: pad });
  const cam = (x, y, z) => ({ position: new V3(x, y, z), fov: 60 });
  api.update(cam(0, 0, 10000), 'chase', new V3(), 844, 1000);
  assert.equal(bolt.visible, false, 'subpixel detail hidden far');
  // NaN camera: last decision stands, nothing reveals
  api.update(cam(NaN, 0, 0), 'chase', new V3(), 844, 2000);
  assert.equal(bolt.visible, false, 'NaN camera must not reveal');
  // siteKind poison: tree range still applies at 2000 m
  api.update(cam(0, 0, 2000), 'orbit', new V3(), 844, 3000);
  assert.equal(pine.visible, false, 'siteKind constructor must not disable range');
  // coldRoots clock/grace guards
  assert.deepEqual(api.coldRoots(NaN), []);
  assert.deepEqual(api.coldRoots(1000, -1), []);
  const src = read('universe-scene-lod.js');
  assert.match(src, /records\.length >= 65536/);
  assert.match(src, /Math\.min\(1000, anticipateScan\)/);
});

/* ---------- 5. ephemeris ---------- */
test('100 ephemeris: NaN jd is null, memo generation, kepler guard', () => {
  assert.ok(Number.isNaN(Eph.ttMinusClockSec(-1e308)));
  assert.equal(Eph.ttMinusClockSec(0), 64.184);
  assert.equal(Eph.get('earth', -1e308), null);
  assert.equal(Eph.getState('spice-mars', -1e308), null);
  assert.equal(Eph.keplerArc('abc', [0, 1, 0], 398600, 10), null);
  assert.deepEqual(Eph.keplerArc([7000, 0, 0], [0, 7.5, 0], 398600, 100), {
    p: [6959.364470742286, 748.5481276217788, 0],
    v: [-0.8119520006649619, 7.456458857463556, 0] });
  const src = read('universe-ephemeris.js');
  assert.match(src, /memo\.gen===dataGen/);
  assert.match(src, /interpMemo\.size>=512/);
});

/* ---------- 6. descent ---------- */
test('100 descent: clamp NaN, pole clamp, span/axes guards', () => {
  globalThis.UniverseRealism.sampleGlobalDem = () => 0;
  assert.deepEqual(Descent.dir(90, 0), Descent.dir(1e308, 0));
  const surf = Descent.surface('earth', {}, 28.6, -80.6);
  assert.ok(surf.every(Number.isFinite));
  const badSurf = Descent.surface('bad', {}, 0, 0);
  assert.ok(badSurf.every(Number.isFinite), 'bad axes fall back, finite surface');
  assert.equal(Descent.patchData('earth', {}, 0, 0, 1e308, 3), null);
  const patch = Descent.patchData('earth', {}, 0, 0, 100000, 3);
  assert.ok(patch.positions.every(Number.isFinite));
  const src = read('universe-descent-visual.js');
  assert.match(src, /clamp=\(x,a,b\)=>x!==x\?a:/);
  assert.match(src, /clamp\(l\.tps\?\.glow\|\|0,0,1\)/);
});

/* ---------- 7. terrain ---------- */
test('100 terrain: sample/rawHeight/ring/mount guards', () => {
  const dem = { n: 2, span: 100, heights: [1, 1, 1, 1] };
  assert.equal(Terrain.sample({ ...dem,
    detailSurvey: { n: 2, span: NaN, heights: [10, 10, 10, 10] } }, 0, 0), 1);
  assert.equal(Terrain.rawHeight({ realDem: dem }, 0, 0), 1);
  assert.equal(Terrain.rawHeight({ realDem: { ...dem, offset: 5 },
    regionDem: { n: 2, span: NaN, heights: [9, 9, 9, 9] } }, 1000, 0) > 0, true);
  assert.ok(Number.isNaN(Terrain.worldHeight(null, 0, 0)));
  assert.deepEqual(Terrain.backdropSpecs(false, false, NaN), []);
  assert.equal(Terrain.ringTriangles(null), 0);
  assert.equal(Terrain.ringTriangles({ center: 128, outerSeg: 64 }),
    2 * (256 * 256 - 128 * 128));
  assert.throws(() => Terrain.mountTiles({}, { id: 'constructor',
    realDem: dem }, { add() {} }), /No radius/);
  assert.throws(() => Terrain.mountTiles({}, { id: 'moon',
    realDem: { ...dem, span: NaN } }, { add() {} }), /Bad DEM/);
  const src = read('universe-terrain.js');
  assert.match(src, /map\.size<64/);
  assert.match(src, /centerSegments>1024/);
  assert.match(src, /d\.n>4096/);
});
