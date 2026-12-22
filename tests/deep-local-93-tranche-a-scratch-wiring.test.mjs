/* Tranche A (deep-local-93 wiring): app.js call-site adoption of the
 * pooled `out` scratches added in deep-local-93.
 *
 * Wired: UniverseAudio.engineParams input/mapped-sources/out in
 * lcAudioFrame (20 Hz), pooled playEvent input in lcThump, pooled
 * listener + in-place range-rate history, pooled capsule source at
 * the 10 Hz post-handoff caller, and pooled liveGeometry input/out
 * for BOTH map consumers (bubble lcLiveMapState and window-choice
 * render, distinct scratches).
 *
 * Deliberately NOT wired: eventParams/propagation/geometry/
 * projectNorthPole have no app.js call site, and playEvent returns
 * its params fresh by contract (callers/tests may retain it), so
 * pooling eventParams inside playEvent would alias retained
 * results. Proven below.
 *
 * The audio/map functions under test are extracted verbatim from
 * app.js and driven with stubs — not re-implementations. Values
 * must be bit-identical to the fresh-object path (goldens pinned).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-audio.js';
import '../universe-draco.js'; /* deep-local-101: pad map prices via lcFuelPlan */
import '../universe-vehicles.js';

const A = globalThis.UniverseAudio;
const M = createRequire(import.meta.url)('../universe-trajectory-map.js');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o,
  (k, v) => (v === Infinity ? '__INF__' : v)));
const F9 = 9 * 845000;

function slice(startMarker, endMarker) {
  const a = app.indexOf(startMarker);
  const b = app.indexOf(endMarker, a);
  assert.ok(a >= 0 && b > a, `markers ${startMarker} .. ${endMarker}`);
  return app.slice(a, b);
}

/* ---------------- source wiring ---------------- */

test('tranche A source: every app.js engineParams/liveGeometry call passes a pooled out', () => {
  assert.ok(app.includes(
    'lcAudioEngine.update(UniverseAudio.engineParams(_lcAudioInput,_lcAudioParams))'));
  assert.ok(app.includes('return M.liveGeometry(_mapLiveInput,_mapLiveGeom)'));
  assert.ok(app.includes('g=M.liveGeometry(_mapWindowInput,_mapWindowGeom)'));
  assert.ok(app.includes("lcAudioEngine.playEvent(type||'sep',_lcThumpInput)"));
  /* No fresh-object call sites remain for the pooled APIs. */
  assert.ok(!/engineParams\(\{/.test(app), 'no fresh engineParams input literal');
  assert.ok(!/liveGeometry\(\{/.test(app), 'no fresh liveGeometry input literal');
  assert.ok(!/playEvent\([^,]+,\{/.test(app), 'no fresh playEvent input literal');
  /* Distinct map scratches per consumer (timers cannot clobber). */
  assert.ok(app.includes('const _mapLiveGeom={};'));
  assert.ok(app.includes('const _mapWindowGeom={};'));
  /* No app.js call site exists for these pooled APIs — nothing to
   * wire, and playEvent's fresh return must stay fresh. */
  assert.ok(!/UniverseAudio\.(eventParams|propagation)\(/.test(app));
  assert.ok(!/\bM\.(geometry|projectNorthPole)\(/.test(app));
  assert.ok(!/UniverseTrajectoryMap\.(geometry|projectNorthPole)\(/.test(app));
});

/* ---------------- audio: extracted app.js functions ---------------- */

class V3 {
  copy() { return this; } sub() { return this; } set() { return this; }
  normalize() { return this; } applyQuaternion() { return this; }
  dot() { return 0.25; } cross() { return this; }
  multiplyScalar() { return this; } addScaledVector() { return this; }
  length() { return 1; }
}

function loadAudio() {
  const state = {
    mode: 'ground', warp: 1, perfNow: 0,
    updates: [], events: [], listenerKeys: [], engineCalls: [],
    target: null,
  };
  /* Recording wrapper around the real engineParams: captures the
   * exact input app.js built (cloned at call time) and the out
   * identity, then delegates to the real implementation. */
  const UniverseAudio = Object.assign({}, A, {
    engineParams(input, out) {
      const rec = { inputRef: input, input: clone(input), outRef: out };
      const r = A.engineParams(input, out);
      rec.result = clone(r);
      state.engineCalls.push(rec);
      return r;
    },
  });
  const proxy = {
    setListenerKey(k) { state.listenerKeys.push(k); state.target?.setListenerKey?.(k); },
    update(p) { state.updates.push(p); return state.target?.update(p); },
    playEvent(t, i) {
      state.events.push({ type: t, inputRef: i, input: clone(i) });
      return state.target?.playEvent(t, i);
    },
  };
  const window = { UniverseAudio, UniverseLaunchCam: {
    mode: () => state.mode, CABIN_VIEWS: ['cabin', 'screens'] } };
  const worldCamera = { position: { distanceTo: () => 300 }, quaternion: {} };
  const code = slice('var _lcAudioListener=', '/* Sonic boom')
    + '\nreturn {lcAudioFrame,lcThump,lcAudioListener,lcAudioRangeRate,'
    + '_lcAudioInput,_lcAudioParams,_lcAudioMapped,_lcThumpInput,_lcAudioListener};';
  /* app.js reads bare UniverseLaunchCam (a window prop in browser). */
  const fn = new Function('window', 'UniverseLaunchCam', 'UniverseAudio',
    'lcAudioEngine', 'lcSoundOn', 'lcAudioWarp', 'lcSurf', 'launchState',
    'THREE', 'worldCamera', 'performance', code);
  const api = fn(window, window.UniverseLaunchCam, UniverseAudio, proxy,
    true, () => state.warp,
    () => ({ padPos: {} }), { trackPos: {} }, { Vector3: V3 },
    worldCamera, { now: () => state.perfNow });
  return { api, state };
}
const frame = (h, st, sources, simT) => {
  h.state.perfNow += 100; /* clear the 20 Hz gate */
  h.api.lcAudioFrame(st, sources, simT);
};

test('tranche A audio: lcAudioFrame reuses input/mapped/params, values bit-identical to fresh', () => {
  const h = loadAudio();
  const st = { trackPos: {} };
  const src = (key, thrustN, altM, downrangeM, qPa) =>
    ({ key, thrustN, altM, downrangeM, qPa });

  /* Ground, 3 sources (Heavy-like), then range-rate history. */
  frame(h, st, [src('main', F9, 1200, 800, 20000),
    src('side1', 9 * 845000, 1100, 900, 19000),
    src('side2', 9 * 845000, 1100, 700, 19000)], 10);
  frame(h, st, [src('main', F9, 2400, 1600, 30000)], 12);
  /* Cabin, then external, then silence (source count 3 -> 1 -> 0). */
  h.state.mode = 'cabin';
  frame(h, st, [src('main', 981000, 70000, 50000, 0)], 80);
  h.state.mode = 'chase'; h.state.warp = 10;
  frame(h, st, [src('capsule', 1600, 200000, 0, 0)], 900);
  frame(h, st, [], 901);
  /* Regrow after shrink: slots beyond the old length are rebuilt. */
  h.state.mode = 'ground'; h.state.warp = 1;
  frame(h, st, [src('booster', 300000, 300, 200, 5000),
    src('main', 0, 5000, 4000, 0)], 1000);

  assert.equal(h.state.engineCalls.length, 6);
  const first = h.state.engineCalls[0];
  for (const [i, call] of h.state.engineCalls.entries()) {
    assert.equal(call.inputRef, h.api._lcAudioInput, `call ${i} pooled input`);
    assert.equal(call.outRef, h.api._lcAudioParams, `call ${i} pooled out`);
    assert.equal(h.state.updates[i], h.api._lcAudioParams,
      `call ${i} update received the scratch`);
    assert.deepEqual(call.result, clone(A.engineParams(call.input)),
      `call ${i} values bit-identical to fresh-object path`);
  }
  assert.equal(first.input.sources.length, 3);
  assert.equal(h.state.engineCalls[4].input.sources.length, 0);
  assert.equal(h.api._lcAudioMapped.length, 2, 'mapped array truncated/regrown');
  /* Listener keys tracked the view changes. */
  assert.deepEqual(h.state.listenerKeys,
    ['ground', 'ground', 'cabin', 'external:chase', 'external:chase', 'ground']);
});

test('tranche A audio: pooled params scratch cannot alias the acoustic delay line', () => {
  const h = loadAudio();
  const ctx = fakeCtx();
  const eng = A.createEngine({ audioContextFactory: () => ctx });
  eng.start();
  h.state.target = eng;
  const st = { trackPos: {} };
  /* Loud ground wavefront, ~10 s acoustic delay, queued from the
   * app.js scratch via the real lcAudioFrame. */
  frame(h, st, [{ key: 'main', thrustN: F9, altM: 3400, downrangeM: 0, qPa: 0 }], 20);
  const loud = h.state.engineCalls.at(-1).result;
  assert.ok(loud.delayRealS > 9 && loud.engineGain > 0, JSON.stringify(loud));
  assert.equal(eng.lastParams(), null, 'wavefront still in flight');
  /* Next frame's compute reuses the scratch for silence (direct
   * reuse, as lcAudioFrame would before its update). */
  A.engineParams({ listener: 'ground', sources: [] }, h.api._lcAudioParams);
  assert.equal(h.api._lcAudioParams.engineGain, 0);
  /* Advance past the delay; a quiet delayed frame triggers update,
   * which must apply the COPIED loud wavefront, not the scratch. */
  ctx.currentTime = 11;
  frame(h, st, [{ key: 'main', thrustN: 845000, altM: 3400, downrangeM: 0, qPa: 0 }], 31);
  assert.equal(eng.lastParams().engineGain, loud.engineGain,
    'queued wavefront kept its copied values');
  eng.release();
});

test('tranche A audio: lcThump pools its input; playEvent return stays fresh', () => {
  const h = loadAudio();
  h.api.lcThump('sep', 70000, 50000);
  h.state.mode = 'cabin';
  h.api.lcThump('touchdown', 0, 1200);
  assert.equal(h.state.events.length, 2);
  const [e1, e2] = h.state.events;
  assert.equal(e1.inputRef, h.api._lcThumpInput);
  assert.equal(e2.inputRef, h.api._lcThumpInput, 'same pooled input reused');
  assert.deepEqual(e1.input, { body: 'earth', listener: 'ground', warp: 1,
    pan: 0.25, sourceAltM: 70000, listenerAltM: 0,
    distanceM: Math.hypot(70000, 50000, 300) });
  assert.deepEqual(e2.input, { body: 'earth', listener: 'cabin', warp: 1,
    pan: 0, sourceAltM: 0, listenerAltM: 0, distanceM: 30 });
  /* Why eventParams out is not pooled inside playEvent: the return
   * is retained by contract — two calls, two objects, equal values
   * to the fresh eventParams path. */
  const eng = A.createEngine({});
  const p1 = eng.playEvent('sep', e1.input);
  const p2 = eng.playEvent('sep', e1.input);
  assert.notEqual(p1, p2, 'playEvent params fresh per call');
  assert.deepEqual(clone(p1), clone(A.eventParams('sep', e1.input)));
});

test('tranche A audio: listener scratch + range-rate history mutated in place, values exact', () => {
  const h = loadAudio();
  const l1 = h.api.lcAudioListener({});
  assert.deepEqual({ ...l1 }, { kind: 'ground', key: 'ground' });
  h.state.mode = 'cabin';
  const l2 = h.api.lcAudioListener({});
  assert.equal(l2, l1, 'listener object reused');
  assert.deepEqual({ ...l2 }, { kind: 'cabin', key: 'cabin' });
  h.state.mode = 'orbit';
  assert.deepEqual({ ...h.api.lcAudioListener({}) },
    { kind: 'external', key: 'external:orbit' });

  const st = {};
  assert.equal(h.api.lcAudioRangeRate(st, 'main', 1000, 10), 0);
  const hist = st._audioRange.main;
  assert.deepEqual(hist, { range: 1000, t: 10 });
  assert.equal(h.api.lcAudioRangeRate(st, 'main', 1600, 12), 300);
  assert.equal(st._audioRange.main, hist, 'history object identity preserved');
  assert.deepEqual(hist, { range: 1600, t: 12 });
  /* Non-advancing sim time: rate 0, stored values still updated
   * (exactly as the old replace-per-frame code behaved). */
  assert.equal(h.api.lcAudioRangeRate(st, 'main', 900, 11), 0);
  assert.deepEqual(hist, { range: 900, t: 11 });
  assert.equal(h.api.lcAudioRangeRate(st, 'side', 500, 11), 0);
  assert.notEqual(st._audioRange.side, hist, 'per-key histories stay distinct');
});

test('tranche A audio golden: engineParams values pinned', () => {
  const scratch = {};
  const p = A.engineParams({ body: 'earth', listener: 'ground', warp: 1,
    pan: 0.25, listenerAltM: 0,
    sources: [{ thrustN: 7605000, altM: 1200, distanceM: 1500, qPa: 20000, rangeRateMs: 180 },
              { thrustN: 845000, altM: 900, distanceM: 2600, qPa: 0, rangeRateMs: 120 }] },
    scratch);
  assert.equal(p, scratch);
  assert.deepEqual(clone(p), {
    engineGain: 0.08409467289034474, crackleGain: 0.04333427555560116,
    engineCutoffHz: 560, windGain: 0, windCutoffHz: 717.4234614174767,
    playbackRate: 0.6524972944547628, dopplerFactor: 0.6524972944547628,
    delayS: 4.438111704299812, delayRealS: 4.438111704299812, warpGain: 1,
    dominantGain: 0.071504126286652, pan: 0.25 });
});

/* Minimal fake AudioContext (same shape as deep-local-93-alloc). */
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

/* ---------------- map: extracted lcLiveMapState ---------------- */

function loadMap() {
  const calls = [];
  const Mw = Object.assign({}, M, {
    liveGeometry(input, out) {
      const rec = { inputRef: input, input: clone(input), outRef: out };
      const g = M.liveGeometry(input, out);
      rec.result = clone(g);
      calls.push(rec);
      return g;
    },
  });
  const S = { flight: { physicalTransfer: null }, clock: { simMs: 0 } };
  const physicalBodyInto = (body, ms, out) => {
    if (body === 'moon') {
      const th = ms / 86400000 * 13.2 * Math.PI / 180, r = 384400000;
      out[0] = Math.cos(th) * r; out[1] = 0; out[2] = -Math.sin(th) * r;
    } else { out[0] = 0; out[1] = 0; out[2] = 0; }
    return out;
  };
  const bodyVelocityMpsInto = (body, ms, out) => {
    if (body === 'moon') {
      const th = ms / 86400000 * 13.2 * Math.PI / 180;
      out[0] = -Math.sin(th) * 1022; out[1] = 0; out[2] = -Math.cos(th) * 1022;
    } else { out[0] = 0; out[1] = 0; out[2] = 0; }
    return out;
  };
  const code = slice('const _mapEp=', 'let lcMapTimer=null;')
    + '\nreturn {lcLiveMapState,_mapLiveInput,_mapLiveGeom,'
    + '_mapWindowInput,_mapWindowGeom};';
  const fn = new Function('window', 'THREE', 'canonicalBodyOrientation',
    '_qScratch', 'physicalBodyInto', 'bodyVelocityMpsInto', 'lcNumInput',
    'lcVal', 'S', 'launchState', 'D2R', 'lcFuelPlan', code);
  const api = fn({ UniverseTrajectoryMap: Mw }, { Vector3: V3 },
    () => ({}), () => ({}), physicalBodyInto, bodyVelocityMpsInto,
    (id, d) => d, () => '300', S, null, Math.PI / 180,
    (fuel, capsule, dest, shield) =>
      globalThis.UniverseVehicles.plan(fuel, capsule, dest, shield));
  return { api, calls, S };
}

test('tranche A map: lcLiveMapState reuses input/out/ship, values bit-identical to fresh', () => {
  const h = loadMap();
  const t0 = Date.UTC(2026, 11, 19, 12, 0, 0);
  /* Pad (no ship), then flying (ship), then flying again, then pad. */
  const g1 = h.api.lcLiveMapState(t0);
  h.S.flight.physicalTransfer = { parking: false, state: {
    p: [7000000, 0, 0], v: [0, 0, -7500],
    propulsion: { guidancePhase: 'departure', lunarOrbitAltKm: 300,
      ispS: 300, dryKg: 10000, fuelKg: 5000 } } };
  const g2 = h.api.lcLiveMapState(t0 + 3600000);
  const shipRef = g2.ship;
  assert.ok(shipRef, 'flying geometry carries ship');
  h.S.flight.physicalTransfer.state.p = [50000000, 0, -20000000];
  const g3 = h.api.lcLiveMapState(t0 + 7200000);
  assert.equal(g3.ship, shipRef, 'ship scratch reused');
  h.S.flight.physicalTransfer = null;
  const g4 = h.api.lcLiveMapState(t0 + 10800000);
  assert.equal(g4.ship, null, 'pad geometry ship stays exact null');

  for (const g of [g1, g2, g3, g4]) {
    assert.equal(g, h.api._mapLiveGeom, 'same pooled geometry object');
  }
  assert.equal(h.calls.length, 4);
  for (const [i, call] of h.calls.entries()) {
    assert.equal(call.inputRef, h.api._mapLiveInput, `call ${i} pooled input`);
    assert.equal(call.outRef, h.api._mapLiveGeom, `call ${i} pooled out`);
    assert.deepEqual(call.result, clone(M.liveGeometry(call.input)),
      `call ${i} values bit-identical to fresh-object path`);
  }
});

test('tranche A map: window scratch distinct from bubble scratch — interleave cannot clobber', () => {
  const h = loadMap();
  const t0 = Date.UTC(2026, 11, 19, 12, 0, 0);
  const gLive = h.api.lcLiveMapState(t0);
  const liveBefore = clone(gLive);
  /* Window-choice pattern: fill its own pooled input/out. */
  const at = (deg, r = 384400000) =>
    [Math.cos(deg * Math.PI / 180) * r, 0, -Math.sin(deg * Math.PI / 180) * r];
  Object.assign(h.api._mapWindowInput, { planeDeg: 1.0, moonNowRel: at(0),
    moonArrivalRel: at(247), shipRel: null, phase: 'hold-preview',
    dvAvailableMps: null, parkingAltKm: 200, targetLunarOrbitKm: 300,
    orbitSpeedMps: M.parkingSpeedMps(200) });
  const gWin = M.liveGeometry(h.api._mapWindowInput, h.api._mapWindowGeom);
  assert.equal(gWin, h.api._mapWindowGeom);
  assert.notEqual(gWin, gLive, 'distinct scratches');
  assert.equal(gWin.verdict, 'INTERCEPT — plane only, Δv unpriced');
  assert.deepEqual(clone(gLive), liveBefore,
    'bubble geometry untouched by window render');
  /* dvAvailableMps:null (pooled) === omitted field (old literal). */
  const omitted = { planeDeg: 1.0, moonNowRel: at(0), moonArrivalRel: at(247),
    shipRel: null, phase: 'hold-preview', parkingAltKm: 200,
    targetLunarOrbitKm: 300, orbitSpeedMps: M.parkingSpeedMps(200) };
  assert.deepEqual(clone(gWin), clone(M.liveGeometry(omitted)));
});

test('tranche A map golden: liveGeometry values pinned', () => {
  const at = (deg, r = 384400000) =>
    [Math.cos(deg * Math.PI / 180) * r, 0, -Math.sin(deg * Math.PI / 180) * r];
  const scratch = {};
  const g = M.liveGeometry({ planeDeg: 51.9, moonNowRel: at(0),
    moonArrivalRel: at(247), shipRel: at(40, 7000000), phase: 'departure',
    dvAvailableMps: 3600, parkingAltKm: 200, targetLunarOrbitKm: 300,
    orbitSpeedMps: 7780 }, scratch);
  assert.equal(g, scratch);
  assert.deepEqual(clone(g), {
    live: true, phase: 'departure', planeDeg: 51.9, intercept: false,
    verdict: 'MISS — plane misaligned, no lunar orbit', fuelShort: false, fuelPriced: true,
    planner: { verdict: 'MISS — plane misaligned, no lunar orbit', intercept: false,
      planeOk: false, fuelOk: true, dvMarginMps: 2650, dvRequiredMps: null, returning: false },
    dvRequiredMps: null, dvMarginMps: 2650,
    moonStateValid: true, dvAvailableMps: 3600, /* deep-local-101 fields */
    reachableApoKm: null, apoFrac: null, moonDeg: 0,
    arrivalDeg: -113.00000000000001, arrivalAheadDeg: 247,
    missFrac: 0.6170358751407488,
    ship: { deg: 40, frac: 0.18009376994472337, distKm: 7000 },
    parkingAltKm: 200, targetLunarOrbitKm: 300, dvMps: 6808.848028136727,
    moonDistKm: 384400, shipMoonKm: 379064.39456233673 });
});
