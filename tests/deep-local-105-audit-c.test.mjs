/* deep-local-105 audit tranche C (local only, headless != fixed):
 * handler-less texture-upload call sites besides road/app.
 *
 * universe-continuous-earth.js: cloud-atlas assigner + hires atlas
 * promotion were handler-less ("protected" in the deep-local-104
 * upload cap: displace cancellable, overflow to the 256 hard
 * ceiling, then shed with no settle path). Verdicts: cloud atlas
 * is app-owned, not a continuous shared ref — shed leaked nothing
 * but should shed as a cancellable upgrade at the soft cap,
 * releasing nothing (2K stays bound, cloudShared stays true).
 * Hires promotion shed DID leak the acquired continuous-earth
 * ref / private texture; now onCancel releases hi exactly once,
 * pending latched until assign/cancel (the old finally cleared it
 * right after queueing, letting a duplicate promotion release the
 * just-bound atlas). Success paths unchanged.
 *
 * universe-integration.js:442 LOD loadTexture onLoad is awaited
 * by the controller (loadingHi latch / low restore); a hard-
 * ceiling shed latched loadingHi forever and leaked the
 * globe:<id> ref. Now essential:true (prior protected admission
 * preserved) + onCancel releasing exactly once and settling the
 * controller via onError. Success unchanged.
 *
 * Plus NaN/Infinity/unbounded audit of both files: corrupt camera
 * height, NaN sunAlt/near, Infinity anisotropy (continuous);
 * poisoned proper-g vectors, negative-mass delta-v, fuel-sum
 * overflow, unchecked observer passthrough (integration).
 * Goldens bit-identical. App.js queuePlanetTexture/clouds are
 * coordinator territory: reported, not touched or pinned here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const Runtime = require('../universe-runtime.js');
const CE = require('../universe-continuous-earth.js');
const tick = () => new Promise((r) => setImmediate(r));

function fakeTex(url, w = 2048, h = 1024) {
  return { url, image: { width: w, height: h, src: 'https://example.test/' + url },
    anisotropy: 1, needsUpdate: false, disposed: 0,
    dispose() { this.disposed++; } };
}
function fakeTHREE(loads) {
  class Vec { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new Vec(this.x, this.y, this.z); }
    set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} setScalar(v){return this.set(v,v,v);}
    add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z);} multiplyScalar(v){return this.set(this.x*v,this.y*v,this.z*v);} applyQuaternion(){return this;}
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    sub(v) { return new Vec(this.x - v.x, this.y - v.y, this.z - v.z); } }
  class Geo { setAttribute() {} setIndex() {} computeVertexNormals() {} }
  class Mat { constructor(o) { Object.assign(this, o); } }
  class Obj { constructor(){this.children=[];this.parent=null;this.visible=true;this.position=new Vec();this.quaternion={identity(){return this;},copy(){return this;},setFromAxisAngle(){return this;}};this.scale=new Vec(1,1,1);this.layers={mask:1,set(n){this.mask=1<<n;}};this.userData={};} add(c){c.parent=this;this.children.push(c);return this;} updateMatrix(){} }
  class Mesh extends Obj { constructor(g, m) { super(); this.geometry = g; this.material = m; }
    updateMatrix() {} }
  return { Vector3: Vec, Group: Obj, Quaternion: class { identity(){return this;} copy(){return this;} setFromAxisAngle(){return this;} }, BufferGeometry: Geo, Float32BufferAttribute: class {},
    Mesh, MeshStandardMaterial: Mat, MeshLambertMaterial: Mat,
    SRGBColorSpace: 'srgb', NoColorSpace: '', DoubleSide: 2, BackSide: 1, FrontSide: 0,
    TextureLoader: class { load(path, ok) { loads.push(path);
      const hi = /hires/.test(path);
      ok(fakeTex(path, hi ? 4096 : 2048, hi ? 2048 : 1024)); } } };
}

/* Real deep-local-104 upload queue, extracted from app.js. */
function realQueue() {
  const app = read('app.js');
  const start = app.indexOf('var pendingTextureUploads=[];');
  const end = app.indexOf('function queuePlanetTexture');
  assert.ok(start > 0 && end > start, 'queue segment found');
  const window = { UniverseRuntime: null, UniverseFlightRecorder: { event() {} } };
  const ctx = vm.createContext({ console: { warn() {}, log() {} }, window,
    performance: { now: () => 0 } });
  vm.runInContext(app.slice(start, end), ctx);
  const tex = () => ({ image: { width: 100, height: 100 }, generateMipmaps: false });
  return { ctx, status: () => window.__textureUploadQueue(),
    fillCancellable(n) { for (let i = 0; i < n; i++)
      ctx.queueTextureUpload(tex(), () => {}, { tag: 'filler:' + i, onCancel() {} }); },
    fillEssential(n) { for (let i = 0; i < n; i++)
      ctx.queueTextureUpload(tex(), () => {}, { tag: 'filler:' + i, onSettle() {} }); } };
}

async function attachContinuous({ dayAniso = 1 } = {}) {
  const reg = Runtime.createSharedTextureRegistry();
  const loads = [];
  const T = fakeTHREE(loads);
  const globeDay = await reg.acquire('assets/tex/earth_daymap_2k.jpg', 'globe:earth',
    async () => { const t = fakeTex('assets/tex/earth_daymap_2k.jpg'); t.anisotropy = dayAniso; return t; });
  const globeCloud = await reg.acquire('assets/tex/earth_clouds_2k.jpg', 'globe:earth-clouds',
    async () => fakeTex('assets/tex/earth_clouds_2k.jpg'));
  globalThis.UniverseRuntime = { sharedTextures: reg, queueTexture: (run) => run(),
    quality: () => ({ anisotropy: 8, name: 'high' }),
    hiresTextureFile: () => 'earth-4k.jpg',
    BASE_TEX_PRIORITY: { essential: 0, hires: 30 } };
  globalThis.UniverseTerrain = { loadGlobal: async () => ({ width: 2, height: 2, heights: [0, 0, 0, 0] }) };
  globalThis.UniverseCloudAtlas = { report: () => ({ width: 2048 }), prepare: async () => null };
  delete globalThis.UniverseEarthTiles;
  delete globalThis.UniversePhysicalAtmosphere;
  delete globalThis.UniverseQueueTextureUpload;
  globalThis.__cloudAtlasAssigners = [];
  const L = { padPos: new T.Vector3(0, 0, 0) };
  const group = { userData: {}, add() {} };
  const scene = { background: { setRGB() {} }, fog: null, add() {} };
  const state = await CE.attach(T, L, group, scene);
  return { reg, loads, T, globeDay, globeCloud, L, group, scene, state };
}
const camAt = (T, y) => ({ position: new T.Vector3(0, y, 0), near: 0.3, far: 1000,
  updateProjectionMatrix() {} });

test('105 cloud assigner: cancellable, shed releases nothing, success releases old once', async () => {
  const h = await attachContinuous();
  const atlas = fakeTex('assets/tex/hires/earth-clouds-4k.jpg', 4096, 2048);
  assert.equal(h.state.clouds.material.alphaMap, h.globeCloud);
  assert.deepEqual(h.reg.refs(h.globeCloud).sort(), ['continuous-earth-clouds', 'globe:earth-clouds']);

  /* Real queue at soft cap: the upgrade sheds itself, 2K stays. */
  const q = realQueue();
  q.fillCancellable(64);
  globalThis.UniverseQueueTextureUpload = q.ctx.queueTextureUpload;
  globalThis.__cloudAtlasAssigners.forEach((fn) => fn(atlas));
  assert.equal(q.status().shed, 1, 'cloud upgrade shed at soft cap, not protected overflow');
  assert.equal(q.status().queued, 64);
  assert.equal(h.state.clouds.material.alphaMap, h.globeCloud, 'standard cloud map stays bound');
  assert.equal(h.state.cloudShared, true, 'shared flag survives shed for the later assign');
  assert.deepEqual(h.reg.refs(h.globeCloud).sort(), ['continuous-earth-clouds', 'globe:earth-clouds'],
    'shed released no ref (atlas is app-owned, old map still bound)');
  assert.equal(atlas.disposed, 0, 'app-owned atlas never disposed by continuous shed');
  q.ctx.pumpTextureUploads();
  assert.equal(h.state.clouds.material.alphaMap, h.globeCloud, 'shed job never assigns on drain');

  /* Clean retry after drain: assign binds atlas, old ref released once. */
  globalThis.__cloudAtlasAssigners.forEach((fn) => fn(atlas));
  q.ctx.pumpTextureUploads();
  assert.equal(h.state.clouds.material.alphaMap, atlas);
  assert.equal(h.state.cloudShared, false);
  assert.deepEqual(h.reg.refs(h.globeCloud), ['globe:earth-clouds'],
    'continuous cloud ref released exactly once on success');
  assert.equal(h.globeCloud.disposed, 0);
  delete globalThis.UniverseQueueTextureUpload;
});

test('105 cloud assigner: captured opts are onCancel-only, settled guard holds', async () => {
  const h = await attachContinuous();
  const atlas = fakeTex('assets/tex/hires/earth-clouds-4k.jpg', 4096, 2048);
  const jobs = [];
  globalThis.UniverseQueueTextureUpload = (tex, assign, opts) => jobs.push({ tex, assign, opts });
  globalThis.__cloudAtlasAssigners.forEach((fn) => fn(atlas));
  assert.equal(jobs.length, 1);
  assert.equal(typeof jobs[0].opts.onCancel, 'function');
  assert.equal(jobs[0].opts.essential, undefined, 'not essential: cancellable upgrade');
  assert.equal(jobs[0].opts.onError, undefined);
  assert.equal(jobs[0].opts.onSettle, undefined);
  jobs[0].opts.onCancel(new Error('shed'));
  jobs[0].opts.onCancel(new Error('shed again'));
  jobs[0].assign();
  assert.equal(h.state.clouds.material.alphaMap, h.globeCloud, 'assign after shed is a no-op');
  assert.equal(h.state.cloudShared, true);
  delete globalThis.UniverseQueueTextureUpload;
});

test('105 hires promotion: shed releases acquired ref once, clean retry binds', async () => {
  const h = await attachContinuous();
  const q = realQueue();
  q.fillCancellable(64);
  globalThis.UniverseQueueTextureUpload = q.ctx.queueTextureUpload;
  h.state.updateAltitude(30000, 1766296800000); /* deep-local-157 altitude-only update */
  await tick(); await tick();
  assert.equal(q.status().shed, 2, 'hires + 168 night-map upgrades shed at soft cap');
  assert.equal(h.state.atlas.high, false);
  assert.equal(h.state.atlas.texture, h.globeDay, '2K atlas stays bound');
  assert.equal(h.state.atlas.pending, false, 'pending cleared on shed, retry re-armed');
  const hiLoads = h.loads.filter((p) => /hires/.test(p));
  assert.equal(hiLoads.length, 1);
  assert.equal(h.reg.peek('assets/tex/hires/earth-4k.jpg'), null,
    'acquired continuous-earth ref released on shed: registry entry cleared, no pin');
  assert.deepEqual(h.reg.refs(h.globeDay).sort(), ['continuous-earth', 'globe:earth']);

  /* Retry after drain + throttle: fresh load, assign binds, old released. */
  q.ctx.pumpTextureUploads();
  h.state.atlas.attemptedAt = 0;
  h.state.updateAltitude(30000, 1766296800000); /* deep-local-157 altitude-only update */
  await tick(); await tick();
  assert.equal(h.loads.filter((p) => /hires/.test(p)).length, 2, 'shed promotion retries cleanly');
  q.ctx.pumpTextureUploads();
  assert.equal(h.state.atlas.high, true);
  assert.equal(h.state.atlas.width, 4096);
  assert.equal(h.state.atlas.pending, false);
  assert.deepEqual(h.reg.refs(h.state.atlas.texture), ['continuous-earth']);
  assert.deepEqual(h.reg.refs(h.globeDay), ['globe:earth'],
    'daymap continuous ref released exactly once on success');
  assert.equal(h.globeDay.disposed, 0);
  delete globalThis.UniverseQueueTextureUpload;
});

test('105 hires promotion: pending latched while assign queued, no duplicate acquire', async () => {
  const h = await attachContinuous();
  const q = realQueue();
  globalThis.UniverseQueueTextureUpload = q.ctx.queueTextureUpload;
  h.state.updateAltitude(30000, 1766296800000); /* deep-local-157 altitude-only update */
  await tick(); await tick();
  assert.equal(h.state.atlas.pending, true, 'pending holds until assign settles');
  assert.equal(q.status().queued, 2, 'atlas + 168 night-map assigns queued');
  h.state.atlas.attemptedAt = 0; /* throttle would allow a duplicate */
  h.state.updateAltitude(30000, 1766296800000); /* deep-local-157 altitude-only update */
  await tick();
  assert.equal(h.loads.filter((p) => /hires/.test(p)).length, 1, 'no second acquire while queued');
  q.ctx.pumpTextureUploads();
  assert.equal(h.state.atlas.high, true);
  assert.equal(h.state.atlas.pending, false);
  assert.deepEqual(h.reg.refs(h.state.atlas.texture), ['continuous-earth'],
    'bound atlas ref intact (duplicate assign used to release it)');
  assert.equal(h.state.atlas.texture.disposed, 0);
  delete globalThis.UniverseQueueTextureUpload;
});

test('105 continuous update: NaN/Infinity camera fails closed, goldens identical', async () => {
  const h = await attachContinuous();
  const bg = [];
  h.scene.background = { setRGB: (...a) => bg.push(a) };
  const fogColor = [];
  h.scene.fog = { near: 111, far: 222, color: { setRGB: (...a) => fogColor.push(a) } };
  h.group.userData.sky = { sunAlt: NaN };
  /* deep-local-157: tangentAltitude is pure arithmetic,
   * updateAltitude fails closed on non-finite height, and
   * background/fog belong to driveSceneState, never Earth. */
  const cam = camAt(h.T, NaN);
  assert.ok(Number.isNaN(h.state.tangentAltitude(cam)), 'NaN height returned, not hidden');
  assert.ok(Number.isNaN(h.state.updateAltitude(NaN, 1766296800000)));
  assert.equal(h.scene.fog.near, 111); assert.equal(h.scene.fog.far, 222);
  assert.equal(bg.length, 0, 'Earth never writes background');
  assert.equal(fogColor.length, 0, 'Earth never writes fog');
  assert.equal(h.state.atlas.pending, false);
  const camInf = camAt(h.T, Infinity);
  assert.equal(h.state.tangentAltitude(camInf), Infinity);
  assert.equal(h.state.updateAltitude(Infinity, 1766296800000), Infinity);
  await tick();
  assert.equal(h.loads.filter((p) => /hires/.test(p)).length, 0,
    'Infinity height does not spuriously trigger hires promotion');
  assert.equal(h.scene.fog.far, 222);
  assert.equal(h.state.updateAltitude(30000, 1766296800000), 30000);
  assert.equal(h.state.depthNear(30000, 100), 8, 'depthNear golden');
  await tick(); /* promotion acquire settles direct-assign (no queue) */
  /* Pure goldens bit-identical. */
  assert.deepEqual(CE.local(0.5, -1.4, 1000),
    [38083.310193494355, 884.6368055241182, -4453.844008266919]);
  assert.deepEqual(CE.position(200000, 50000, 0.6, 0.8),
    [30941.449756518592, 199797.6402934529, 41255.26634202479]);
  assert.equal(CE.depthNear(193000, 100), 8);
  assert.equal(CE.sample({ width: 4, height: 3,
    heights: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110] }, 0.3, -0.7),
    47.90422432501595);
});

test('105 continuous attach: Infinity anisotropy normalised, shared 16 kept', async () => {
  const a = await attachContinuous({ dayAniso: Infinity });
  assert.equal(a.globeDay.anisotropy, 8);
  const b = await attachContinuous({ dayAniso: 16 });
  assert.equal(b.globeDay.anisotropy, 16, 'never lowered');
});

/* ---------- universe-integration.js harness ---------- */
function integrationHarness() {
  const reg = Runtime.createSharedTextureRegistry();
  const loads = [];
  let controllerOpts = null;
  const sandbox = { console, setTimeout: () => 0, setInterval: () => 0,
    document: { readyState: 'complete', hidden: false,
      getElementById: () => null, querySelector: () => null,
      addEventListener() {}, body: { classList: { contains: () => false } } },
    THREE: { SRGBColorSpace: 'srgb',
      TextureLoader: class { load(url, ok) { loads.push(url);
        ok(fakeTex(url, /hires/.test(url) ? 4096 : 2048)); } } },
    UniverseLOD: { createController(opts) { controllerOpts = opts;
      return { update() {}, state: () => ({}) }; } },
    UniverseLODSource: { bodies: () => [], cameraPosition: () => ({ x: 0, y: 0, z: 0 }) },
    UniverseRuntime: { sharedTextures: reg, queueTexture: (run) => run(),
      pumpTextures() {}, promotionAllowed: () => true,
      BASE_TEX_PRIORITY: { hires: 30, approach: 1 },
      sharedTextureKey: (u) => String(u).replace(/^\//, '') },
    UniversePhysics: { bodies: { earth: [0, 3.986004418e14] },
      gravity: () => 9.80665 },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('universe-integration.js'), sandbox);
  sandbox.UniverseLODCheck(); /* tick: builds controller with loadTexture */
  assert.ok(controllerOpts && controllerOpts.loadTexture, 'controller captured');
  return { sandbox, reg, loads, opts: controllerOpts };
}

test('105 integration LOD: essential job, hard-ceiling shed settles + releases once', async () => {
  const h = integrationHarness();
  const q = realQueue();
  q.fillEssential(256);
  h.sandbox.UniverseQueueTextureUpload = q.ctx.queueTextureUpload;
  const body = { id: 'earth', material: { map: fakeTex('low.jpg') } };
  let loaded = 0; const errs = [];
  h.opts.loadTexture('assets/tex/hires/earth-4k.jpg',
    () => loaded++, (e) => errs.push(e), body, 'high');
  await tick(); await tick();
  assert.equal(q.status().shed, 1, 'essential excess shed at hard ceiling');
  assert.equal(q.status().essentialShed, 1);
  assert.equal(loaded, 0, 'onLoad never fires on shed');
  assert.equal(errs.length, 1, 'controller settled exactly once via onError (loadingHi clears)');
  assert.equal(errs[0].code, 'TEXTURE_QUEUE_SHED');
  assert.equal(h.reg.peek('assets/tex/hires/earth-4k.jpg'), null,
    'globe:earth ref released on shed, texture not pinned');
  q.ctx.pumpTextureUploads();
  assert.equal(loaded, 0, 'shed job never assigns on drain');
});

test('105 integration LOD: captured opts essential/onCancel, exactly-once, bound guard', async () => {
  const h = integrationHarness();
  const jobs = [];
  h.sandbox.UniverseQueueTextureUpload = (tex, assign, opts) => jobs.push({ tex, assign, opts });
  const low = fakeTex('low.jpg');
  const body = { id: 'mars', material: { map: low } };
  let loaded = 0; const errs = [];
  h.opts.loadTexture('assets/tex/hires/mars-4k.jpg',
    () => loaded++, (e) => errs.push(e), body, 'high');
  await tick(); await tick();
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].opts.essential, true, 'awaited onLoad: essential admission preserved');
  assert.equal(typeof jobs[0].opts.onCancel, 'function');
  assert.equal(jobs[0].opts.onError, undefined, 'pump-throw semantics unchanged');
  assert.equal(jobs[0].opts.onSettle, undefined);
  const hi = jobs[0].tex;
  jobs[0].opts.onCancel(new Error('shed'));
  jobs[0].opts.onCancel(new Error('again'));
  jobs[0].assign();
  assert.equal(loaded, 0);
  assert.equal(errs.length, 1, 'settled exactly once');
  assert.equal(hi.disposed, 1, 'ref released exactly once (disposed at zero refs)');
  assert.deepEqual(h.reg.refs(hi), []);

  /* Success: assign once, late cancel releases nothing. */
  const body2 = { id: 'venus', material: { map: low } };
  let loaded2 = 0; const errs2 = [];
  h.opts.loadTexture('assets/tex/hires/venus-4k.jpg',
    () => loaded2++, (e) => errs2.push(e), body2, 'low');
  await tick(); await tick();
  const job2 = jobs[1];
  job2.assign(); job2.assign();
  job2.opts.onCancel(new Error('late'));
  assert.equal(loaded2, 1, 'onLoad exactly once');
  assert.equal(errs2.length, 0);
  assert.equal(job2.tex.disposed, 0, 'bound texture never released by late cancel');
  assert.deepEqual(h.reg.refs(job2.tex), ['globe:venus']);

  /* Already-bound same object: shed keeps the binding ref. */
  const body3 = { id: 'venus', material: { map: job2.tex } };
  const errs3 = [];
  h.opts.loadTexture('assets/tex/hires/venus-4k.jpg',
    () => assert.fail('must not load'), (e) => errs3.push(e), body3, 'low');
  await tick(); await tick();
  const job3 = jobs[2];
  assert.equal(job3.tex, job2.tex, 'shared object re-acquired');
  job3.opts.onCancel(new Error('shed'));
  assert.equal(errs3.length, 1, 'controller still settled');
  assert.equal(job2.tex.disposed, 0, 'bound map not disposed under the material');
  assert.deepEqual(h.reg.refs(job2.tex), ['globe:venus'], 'binding ref retained');
});

test('105 integration state: corrupt vectors/masses dash, goldens identical', async () => {
  const h = integrationHarness();
  const s = h.sandbox;
  const snap = { t: 0, phase: 'ascent', pitchDeg: 80, speedRel: 100,
    position: [6371000, 0, 0], velocity: [0, 0, 0],
    booster: { phase: 'attached' },
    propellant: { stage1Kg: 395700, stage2Kg: 92670 } };
  const mission = { done: false, options: {}, snapshot: () => snap };
  s.UniverseFalcon = { VEHICLE: { dragonMassKg: 12519, stage1ReserveKg: 30000,
      stage1: { dryMassKg: 25600, propellantKg: 395700, ispVacuumS: 311 },
      stage2: { dryMassKg: 3900, propellantKg: 92670, ispVacuumS: 348 } },
    createMission: () => mission };
  s.UniverseStatus = () => ({ launch: true });
  s.UniverseState.getState(); /* ensureWraps installs the factory capture */
  s.UniverseFalcon.createMission(); /* wrapped: captures mission, seeds g */
  let st = s.UniverseState.getState();
  assert.equal(st.fuel.fraction, 1);
  assert.equal(st.fuel.massKg, 488370);
  assert.equal(st.deltaV.remainingMps, 10029.720672861919, 'delta-v golden');
  assert.equal(st.deltaV.usedMps, 0);
  /* Proper g over 2 s: dv/dt = 9.80665 up, gravity -9.82025... */
  snap.t = 2; snap.velocity = [19.6133, 0, 0];
  st = s.UniverseState.getState();
  const goodG = st.gForce;
  assert.ok(Number.isFinite(goodG) && goodG > 1.9 && goodG < 2.1, 'proper g sane: ' + goodG);
  /* NaN velocity: last good g, never NaN. */
  snap.t = 4; snap.velocity = [NaN, 0, 0];
  st = s.UniverseState.getState();
  assert.equal(st.gForce, goodG, 'NaN sample does not poison g');
  /* Overflow dv/dt: still last good, never Infinity. */
  snap.t = 6; snap.velocity = [1e308, 0, 0];
  st = s.UniverseState.getState();
  assert.equal(st.gForce, goodG, 'overflow sample does not store Infinity g');
  snap.velocity = [30, 0, 0];
  /* Fuel sum overflow dashes. */
  snap.propellant = { stage1Kg: 1e308, stage2Kg: 1e308 };
  st = s.UniverseState.getState();
  assert.equal(st.fuel.massKg, null);
  assert.equal(st.fuel.fraction, null);
  assert.equal(st.fuel.percent, null);
  snap.propellant = { stage1Kg: 395700, stage2Kg: 92670 };
  /* Negative-mass vehicle: delta-v dashes, never NaN log. */
  s.UniverseFalcon.VEHICLE.dragonMassKg = -20000;
  st = s.UniverseState.getState();
  assert.equal(st.deltaV.remainingMps, null);
  s.UniverseFalcon.VEHICLE.dragonMassKg = 12519;
  /* Snapshot delta-v extremes: used dashes instead of Infinity. */
  snap.deltaV = { remainingMps: -1e308, budgetMps: 1e308, requiredMps: 9000 };
  st = s.UniverseState.getState();
  assert.equal(st.deltaV.usedMps, null);
  assert.equal(st.deltaV.requiredMps, 9000);
  delete snap.deltaV;
  /* Observer passthrough dashes non-finite. */
  s.UniverseStatus = () => ({ launch: false });
  s.UniverseSimulation = { observerState: () => ({ id: 'earth', kind: 'orbit',
    relativeSpeedMps: NaN, gravityMps2: Infinity, feltG: NaN }) };
  st = s.UniverseState.getState();
  assert.equal(st.velocityMps, null);
  assert.equal(st.bodyGravityMps2, null);
  assert.equal(st.gForce, null);
  s.UniverseSimulation = { observerState: () => ({ id: 'earth', kind: 'orbit',
    relativeSpeedMps: 7660, gravityMps2: 8.7, feltG: 0 }) };
  st = s.UniverseState.getState();
  assert.equal(st.velocityMps, 7660);
  assert.equal(st.gForce, 0);
});

test('105 source pins: annotations present, stamp 105', () => {
  const ce = read('universe-continuous-earth.js');
  const integ = read('universe-integration.js');
  assert.match(ce, /UniverseQueueTextureUpload\(tex,assign,\{onCancel:/);
  assert.match(ce, /UniverseQueueTextureUpload\(hi,assign,\{onCancel:cancel\}\)/);
  assert.doesNotMatch(ce, /UniverseQueueTextureUpload\((tex|hi),assign\)/,
    'no handler-less continuous upload remains');
  assert.match(integ, /\{ essential: true, onCancel: function \(err\)/);
  assert.doesNotMatch(integ, /UniverseQueueTextureUpload\(t, function \(\) \{ onLoad\(t\); \}\)/,
    'no handler-less integration upload remains');
  assert.match(read('universe-build.js'), /STAMP = '2026-12-22-deep-local-183'/,
    'stamp not bumped by tranche C');
});
