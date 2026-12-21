/* deep-local-93 — audio/map allocation pooling, cue ETA strings,
 * draco clock NaN. Report-only items from the deep-local-92 audit.
 * Pooling is opt-in (`out` scratch) wherever a caller may retain
 * the result; defaults stay fresh objects. Values must be
 * bit-identical to the fresh path; invalid input must not poison
 * audio params or the map verdict. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-audio.js';
import '../universe-cues.js';
import '../universe-draco.js';

const A = globalThis.UniverseAudio;
const M = createRequire(import.meta.url)('../universe-trajectory-map.js');
const C = globalThis.UniverseCues;
const D = globalThis.UniverseDraco;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o,
  (k, v) => (v === Infinity ? '__INF__' : v)));
const F9 = 9 * 845000;

/* ---------------- audio: pooled params ---------------- */

test('93 audio: engineParams/propagation/eventParams out-scratch identity + value equivalence', () => {
  const input = { body: 'earth', listener: 'cabin', warp: 2.5,
    listenerAltM: 12000, pan: -0.4,
    sources: [{ thrustN: 981000, altM: 12000, distanceM: 30, qPa: 30000, rangeRateMs: 500 },
              { throttle: 0.7, engines: 1, altM: 11000, distanceM: 900, qPa: 1000 }] };
  const scratch = {};
  const pooled = A.engineParams(input, scratch);
  assert.equal(pooled, scratch, 'same object returned');
  assert.deepEqual(clone(pooled), clone(A.engineParams(input)),
    'pooled values bit-identical to fresh');
  const again = A.engineParams({ listener: 'ground', sources: [] }, scratch);
  assert.equal(again, scratch);
  assert.deepEqual(clone(again),
    clone(A.engineParams({ listener: 'ground', sources: [] })));
  assert.notEqual(A.engineParams(input), A.engineParams(input),
    'default path still fresh (callers may retain)');

  const propScratch = {};
  assert.equal(A.propagation({ body: 'mars', listener: 'ground',
    sourceAltM: 0, listenerAltM: 0, distanceM: 300 }, propScratch), propScratch);
  assert.deepEqual(clone(propScratch), clone(A.propagation(
    { body: 'mars', listener: 'ground', sourceAltM: 0, listenerAltM: 0, distanceM: 300 })));

  const evScratch = {};
  const ev = A.eventParams('touchdown',
    { listener: 'ground', sourceAltM: 0, listenerAltM: 0, distanceM: 355 }, evScratch);
  assert.equal(ev, evScratch);
  const propRef = ev.propagation;
  const ev2 = A.eventParams('sep',
    { listener: 'cabin', sourceAltM: 70000, listenerAltM: 70000, distanceM: 30 }, evScratch);
  assert.equal(ev2, evScratch);
  assert.equal(ev2.propagation, propRef, 'propagation scratch reused');
  assert.deepEqual(clone(ev2), clone(A.eventParams('sep',
    { listener: 'cabin', sourceAltM: 70000, listenerAltM: 70000, distanceM: 30 })));
});

test('93 audio: NaN/Infinity inputs cannot poison params', () => {
  const bad = A.engineParams({ body: 'toString', listener: 'ground',
    warp: NaN, pan: Infinity, listenerAltM: NaN,
    sources: [{ thrustN: Infinity, throttle: NaN, engines: NaN,
      altM: NaN, distanceM: NaN, qPa: Infinity, rangeRateMs: NaN }, null, 42] });
  for (const [k, v] of Object.entries(bad)) {
    assert.ok(Number.isFinite(v), `${k} finite, got ${v}`);
  }
  assert.equal(A.engineParams({ pan: 5, sources: [] }).pan, 1, 'pan clamped');
  assert.equal(A.engineParams({ pan: -5, sources: [] }).pan, -1);
  assert.equal(A.engineParams(null).engineGain, 0);
  assert.equal(A.engineParams({ sources: 'nope' }).engineGain, 0);
  /* Inherited-property type names used to return the constructor
   * function as the peak and poison gain to NaN. */
  for (const type of ['constructor', 'toString', '__proto__']) {
    const ev = A.eventParams(type, { listener: 'ground',
      sourceAltM: 0, listenerAltM: 0, distanceM: 300, warp: NaN });
    assert.ok(Number.isFinite(ev.gain), `${type} gain finite`);
    assert.ok(Number.isFinite(ev.startHz) && ev.startHz > 0);
  }
});

/* Minimal fake AudioContext (same shape as tests/audio.test.mjs). */
function fakeCtx() {
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; },
    setValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; } });
  const node = extra => Object.assign({ connect() {}, disconnect() {} }, extra);
  return {
    state: 'suspended', currentTime: 0, sampleRate: 48000,
    destination: {}, closed: false,
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ type: '', frequency: param(0), Q: param(1) }),
    createDynamicsCompressor: () => node({ threshold: param(0), ratio: param(1),
      attack: param(0), release: param(0) }),
    createBuffer: (ch, len, rate) => ({ length: len, sampleRate: rate,
      getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => node({ buffer: null, loop: false,
      playbackRate: param(1), start() {}, stop() {} }),
    createOscillator: () => node({ type: '', frequency: param(0),
      onended: null, start() {}, stop() {} }),
    resume() { this.state = 'running'; return Promise.resolve(); },
    suspend() { this.state = 'suspended'; return Promise.resolve(); },
    close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); }
  };
}
const groundParams = (distanceM, thrustN = F9) => A.engineParams({
  body: 'earth', listener: 'ground', warp: 1, listenerAltM: 0,
  sources: [{ thrustN, altM: 0, distanceM, qPa: 0, rangeRateMs: 0 }] });

test('93 audio: queue copies params in — pooled scratch reuse cannot alias the delay line', () => {
  const ctx = fakeCtx();
  const eng = A.createEngine({ audioContextFactory: () => ctx });
  eng.start();
  const scratch = {};
  /* Loud wavefront, ~10 s acoustic delay, queued from the scratch. */
  A.engineParams({ body: 'earth', listener: 'ground', warp: 1,
    listenerAltM: 0,
    sources: [{ thrustN: F9, altM: 0, distanceM: 3400 }] }, scratch);
  const loudGain = scratch.engineGain;
  assert.ok(scratch.delayRealS > 9 && loudGain > 0);
  eng.update(scratch);
  /* Caller immediately reuses the scratch for silence. */
  A.engineParams({ listener: 'ground', sources: [] }, scratch);
  assert.equal(scratch.engineGain, 0);
  /* A second, quieter delayed wavefront queued behind it. */
  const quietDelayed = groundParams(3400, 845000);
  ctx.currentTime = 5;
  eng.update(quietDelayed);
  assert.equal(eng.lastParams(), null, 'nothing arrived yet');
  ctx.currentTime = 11;
  eng.update(quietDelayed);
  assert.equal(eng.lastParams().engineGain, loudGain,
    'queued wavefront kept its copied loud values, not the reused scratch');
  const lp = eng.lastParams();
  /* Later queue churn/recycling must not mutate lastParams. */
  for (let i = 0; i < 200; i++) {
    ctx.currentTime = 11 + i * 0.1;
    eng.update(groundParams(30000));
  }
  assert.equal(eng.lastParams(), lp, 'lastParams identity stable');
  assert.ok(Number.isFinite(lp.engineGain));
  eng.release();
});

test('93 audio: update() NaN params/clock cannot throw or poison the queue', () => {
  const ctx = fakeCtx();
  const eng = A.createEngine({ audioContextFactory: () => ctx });
  eng.start();
  assert.equal(eng.update(null), false);
  assert.equal(eng.update(undefined), false);
  assert.equal(eng.update({ engineGain: NaN, engineCutoffHz: NaN,
    windGain: Infinity, windCutoffHz: NaN, playbackRate: NaN,
    crackleGain: NaN, pan: NaN, delayRealS: NaN }), true);
  const lp = eng.lastParams();
  assert.ok(lp && Number.isFinite(lp.engineGain) && lp.engineGain === 0,
    'NaN gain applied as silence, not setTargetAtTime(NaN)');
  assert.ok(Number.isFinite(lp.engineCutoffHz));
  /* NaN clock: refused, queue not pinned; recovers when finite. */
  ctx.currentTime = NaN;
  assert.equal(eng.update(groundParams(300)), false);
  ctx.currentTime = 100;
  assert.equal(eng.update(groundParams(300)), true);
  ctx.currentTime = 102; /* past the 300 m acoustic delay */
  eng.update(groundParams(300));
  assert.ok(eng.lastParams().engineGain > 0, 'queue live again');
  /* Cap still holds under pooled entries. */
  const far = groundParams(30000);
  for (let i = 0; i < 5000; i++) { ctx.currentTime = 100 + i * 0.1; eng.update(far); }
  assert.ok(eng.queueLength() <= A.constants.MAX_QUEUE);
  eng.release();
  assert.equal(eng.queueLength(), 0);
});

/* ---------------- trajectory map: pooled geometry/draw ---------------- */

const at = (deg, r = 384400000) =>
  [Math.cos(deg * Math.PI / 180) * r, 0, -Math.sin(deg * Math.PI / 180) * r];
const liveInput = (over = {}) => Object.assign({ planeDeg: 51.9,
  moonNowRel: at(0), moonArrivalRel: at(247), shipRel: at(40, 7000000),
  phase: 'departure', parkingAltKm: 200, targetLunarOrbitKm: 300,
  dvAvailableMps: 3600 }, over);

test('93 map: liveGeometry/geometry/projectNorthPole out-scratch identity + equivalence', () => {
  const scratch = {};
  const g = M.liveGeometry(liveInput(), scratch);
  assert.equal(g, scratch, 'same object returned');
  assert.deepEqual(clone(g), clone(M.liveGeometry(liveInput())),
    'pooled values bit-identical to fresh');
  const shipRef = g.ship;
  assert.ok(shipRef);
  const g2 = M.liveGeometry(liveInput({ shipRel: null, planeDeg: 1 }), scratch);
  assert.equal(g2, scratch);
  assert.equal(g2.ship, null, 'no shipRel keeps exact null shape');
  assert.deepEqual(clone(g2),
    clone(M.liveGeometry(liveInput({ shipRel: null, planeDeg: 1 }))));
  const g3 = M.liveGeometry(liveInput(), scratch);
  assert.equal(g3.ship, shipRef, 'ship scratch reused across null gap');
  assert.notEqual(M.liveGeometry(liveInput()), M.liveGeometry(liveInput()),
    'default path still fresh');

  const geoScratch = {};
  assert.equal(M.geometry({ mode: 'now', planeDeg: 51.9,
    moonNowRel: at(0), moonArrivalRel: at(247), orbitSpeedMps: 7780 },
    geoScratch), geoScratch);
  assert.deepEqual(clone(geoScratch), clone(M.geometry({ mode: 'now',
    planeDeg: 51.9, moonNowRel: at(0), moonArrivalRel: at(247),
    orbitSpeedMps: 7780 })));
  const ptScratch = {};
  assert.equal(M.projectNorthPole([1, 2, 3], ptScratch), ptScratch);
  assert.deepEqual(ptScratch, { x: 1, y: 3 });
});

test('93 map: NaN dv/plane/input degrade to honest verdict, never poison', () => {
  const nanDv = M.liveGeometry(liveInput({ planeDeg: 1, dvAvailableMps: NaN }));
  assert.equal(nanDv.fuelShort, false, 'NaN dv is unknown, not fuel-short');
  assert.equal(nanDv.dvAvailableMps, null);
  assert.equal(nanDv.verdict, 'INTERCEPT — plane only, Δv unpriced', 'plane verdict decides, labelled unpriced');
  const nanPlane = M.liveGeometry(liveInput({ planeDeg: NaN, dvAvailableMps: NaN }));
  assert.equal(nanPlane.verdict, 'MISS — plane misaligned, no lunar orbit');
  assert.equal(nanPlane.intercept, false);
  for (const inp of [null, undefined, 42, 'x']) {
    assert.equal(M.liveGeometry(inp).intercept, false);
    assert.equal(M.geometry(inp).verdict, 'MISS');
  }
  const inf = M.liveGeometry(liveInput({ parkingAltKm: Infinity,
    targetLunarOrbitKm: Infinity, orbitSpeedMps: Infinity,
    dvAvailableMps: Infinity }));
  assert.ok(Number.isFinite(inf.parkingAltKm));
  assert.ok(Number.isFinite(inf.targetLunarOrbitKm));
  assert.ok(Number.isFinite(inf.dvMps) && inf.dvMps > 0);
  assert.equal(inf.dvAvailableMps, null);
  /* Real fuel-short still reads fuel-short. */
  assert.equal(M.liveGeometry(liveInput({ planeDeg: 1, dvAvailableMps: 100 }))
    .verdict, 'INSUFFICIENT Δv — cannot complete round trip'); /* deep-local-128/150 underway */
});

test('93 map: drawLive reuses dash patterns, identical labels across draws', () => {
  const dashArgs = [], texts = [];
  const ctx = {};
  for (const k of ['clearRect', 'fillRect', 'beginPath', 'arc', 'stroke',
    'fill', 'moveTo', 'lineTo', 'closePath', 'ellipse', 'roundRect']) {
    ctx[k] = () => {};
  }
  ctx.setLineDash = a => dashArgs.push(a);
  ctx.fillText = t => texts.push(t);
  ctx.createRadialGradient = () => ({ addColorStop() {} });
  const g = M.liveGeometry(liveInput());
  M.drawLive(ctx, 390, 300, g);
  const firstDash = dashArgs.slice(), firstTexts = texts.slice();
  dashArgs.length = 0; texts.length = 0;
  M.drawLive(ctx, 390, 300, g);
  assert.equal(dashArgs.length, firstDash.length);
  dashArgs.forEach((a, i) =>
    assert.equal(a, firstDash[i], 'dash pattern object reused, not re-allocated'));
  assert.deepEqual(texts, firstTexts);
  assert.ok(texts.some(t => t.includes('MISS')));
});

/* ---------------- cues: ETA strings ---------------- */

test('93 cues: detail strings value-identical, cached by displayed tenth', () => {
  const src = read('universe-cues.js');
  assert.ok(src.includes('_detailKey'), 'detail cache present');
  const e = C.createCueEngine({});
  const snap = (alt, spd, rad, st) =>
    ({ t: 100, altitude: alt, speedRel: spd, radialSpeed: rad, chuteStatus: st });
  e.update(null, snap(6000, 200, -100, 'armed'));      // eta 5.1, no cue
  let r = e.update(null, snap(5800, 170, -100, 'armed')); // eta ~3.1? fires <=3 check below
  r = e.update(null, snap(5750, 170, -100, 'armed'));
  e.update(null, snap(5750, 170, -100, 'armed')); // active wording settles
  const cue = e.cues.drogue;
  assert.equal(cue.state, 'active');
  const detailAt = cue.detail;
  /* eta moves within the same displayed tenth: text unchanged,
   * secondsToWindow still live. */
  const etaBefore = cue.secondsToWindow;
  e.update(null, snap(5749, 170, -100, 'armed'));
  assert.equal(cue.detail, detailAt);
  assert.notEqual(cue.secondsToWindow, etaBefore);
  /* eta crosses a tenth: text updates. */
  e.update(null, snap(5600, 170, -100, 'armed'));
  assert.notEqual(cue.detail, detailAt);
  assert.ok(cue.detail.includes('~1.1 s'), cue.detail);
});

test('93 cues: booster-heat detail not built while idle, values unchanged when active', () => {
  const e = C.createCueEngine({});
  const f = { t: 50, phase: 'descent', vehicle: 'falcon9',
    booster: { phase: 'descent', thermal: { thermalRemaining: 0.9 } },
    cues: { boosterHeat: { windowOpen: false, secondsToWindow: 42.34 } } };
  e.update(f, null);
  assert.equal(e.cues['booster-heat'].detail, '', 'idle: no detail churn');
  f.cues.boosterHeat.windowOpen = true;
  f.booster.thermal.thermalRemaining = 0.55;
  const r = e.update(f, null);
  assert.equal(r.events.length, 1);
  assert.equal(e.cues['booster-heat'].detail,
    'Thermal protection at 55% — exhausted in ~42.3 s at the current damage rate.');
  f.booster.thermal.thermalRemaining = 0.549; // same displayed 55%
  e.update(f, null);
  assert.equal(e.cues['booster-heat'].detail,
    'Thermal protection at 55% — exhausted in ~42.3 s at the current damage rate.');
  f.booster.thermal.thermalRemaining = 0.5;
  e.update(f, null);
  assert.ok(e.cues['booster-heat'].detail.startsWith('Thermal protection at 50%'));
  /* Reset clears the cache: re-fire rebuilds the same string. */
  e.reset();
  assert.equal(e.cues['booster-heat'].detail, '');
  const r2 = e.update(f, null);
  assert.equal(r2.events.length, 1);
  assert.ok(e.cues['booster-heat'].detail.startsWith('Thermal protection at 50%'));
});

test('93 cues: infinite ETA is null, never rendered', () => {
  assert.equal(C.secondsToChuteWindow(
    { altitude: 9000, radialSpeed: -1e-320 }, 'drogue'), null);
  assert.equal(C.secondsToChuteWindow(
    { altitude: NaN, radialSpeed: -10 }, 'drogue'), null);
  const e = C.createCueEngine({});
  e.update(null, { t: 1, altitude: 5800, speedRel: 170,
    radialSpeed: -100, chuteStatus: 'armed' });
  e.update(null, { t: 2, altitude: 9000, speedRel: 170,
    radialSpeed: -1e-320, chuteStatus: 'armed' });
  assert.ok(!String(e.cues.drogue.detail).includes('Infinity'));
});

/* ---------------- draco: plume clock NaN ---------------- */

test('93 draco: plume clock keeps last finite value on NaN/Infinity/undefined time', () => {
  class V3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    setScalar(k) { this.x = this.y = this.z = k; return this; }
    fromBufferAttribute(attr, j) {
      this.x = attr.array[j * 3]; this.y = attr.array[j * 3 + 1];
      this.z = attr.array[j * 3 + 2]; return this;
    }
    applyMatrix4() { return this; }
    toArray() { return [this.x, this.y, this.z]; }
  }
  class M4 {
    compose() { return this; } makeRotationY() { return this; }
    setPosition() { return this; } copy() { return this; }
    scale() { return this; }
  }
  class Geo {
    constructor() { this.attributes = {}; this.index = null; }
    setAttribute(name, attr) { this.attributes[name] = attr; }
    setIndex(idx) {
      this.index = Array.isArray(idx)
        ? { array: idx, count: idx.length } : idx;
    }
    computeVertexNormals() {} dispose() {}
  }
  class F32 {
    constructor(array) { this.array = array; this.count = array.length / 3; }
  }
  class Obj {
    constructor() {
      this.children = []; this.visible = true; this.name = '';
      this.position = new V3(); this.quaternion = {};
      this.scale = new V3(1, 1, 1);
      this.matrix = { copy() {}, decompose() {} };
    }
    add(...kids) { this.children.push(...kids); }
    traverse(cb) { cb(this); this.children.forEach(k => k.traverse?.(cb)); }
    updateMatrix() {} updateMatrixWorld() {}
  }
  const T = {
    Color: class { constructor() { this.r = this.g = this.b = 0.5; } },
    BufferGeometry: Geo, Float32BufferAttribute: F32,
    Vector3: V3, Matrix4: M4,
    Quaternion: class { setFromUnitVectors() { return this; } },
    Box3: class {
      expandByPoint() {} isEmpty() { return false; }
      getCenter(v) { v.set(0, 0, 0); return v; }
    },
    Group: Obj, Object3D: Obj,
    Mesh: class extends Obj {
      constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; }
    },
    InstancedMesh: class extends Obj {
      constructor(geometry, material, count) {
        super(); this.geometry = geometry; this.material = material;
        this.count = count; this.instanceMatrix = { needsUpdate: false };
      }
      setMatrixAt() {}
    },
    MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } },
    CylinderGeometry: class { translate() { return this; } rotateX() { return this; } },
    ShaderMaterial: class { constructor(o) { this.uniforms = o.uniforms; } },
    AdditiveBlending: 2, DoubleSide: 2
  };
  const body = new Obj();
  const rig = D.attach(T, { root: body, y: 0,
    samples: [{ name: 'dragon_capsule_surface', bounds: [[0, 0, 0], [1, 1, 1]] }] });
  assert.ok(rig && rig.group);
  rig.update({ mode: 'aft', power: 1 }, 10);
  const plume = rig.group.children.find(k => k.name === 'Dragon pooled exhaust');
  assert.ok(plume, 'plume mesh created');
  assert.equal(plume.material.uniforms.clock.value, 10);
  for (const badTime of [NaN, Infinity, -Infinity, undefined, null]) {
    rig.update({ mode: 'aft', power: 1 }, badTime);
    assert.equal(plume.material.uniforms.clock.value, 10,
      `clock not poisoned by ${String(badTime)}`);
  }
  rig.update({ mode: 'aft', power: 1 }, 305);
  assert.equal(plume.material.uniforms.clock.value, 5, 'finite time still wraps %300');
  rig.update({ mode: 'aft', power: NaN }, 20);
  assert.equal(plume.visible, false, 'NaN power hides plume, no throw');
});
