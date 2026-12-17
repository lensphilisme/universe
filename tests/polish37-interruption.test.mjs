import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const Anticipate = require('../universe-anticipate.js');
const Recorder = require('../universe-flight-recorder.js');
const Audio = require('../universe-audio.js');
const Gfx = require('../universe-gfx.js');

/* Polish37 interruption/recovery: synthetic context-lost/restore,
 * visibility, freeze, clock jumps and pointer-cancel injected into
 * the production handlers (guard, recorder, audio engine, gfx net,
 * and the app.js interruption block extracted verbatim). */

test('frame credit: one bounded 100 ms credit for every clock', () => {
  assert.equal(Anticipate.MAX_FRAME_CREDIT_MS, 100);
  assert.deepEqual(Anticipate.frameCredit(16),
    { gapMs: 16, creditMs: 16, discardedMs: 0, notableGap: false });
  const day = Anticipate.frameCredit(86400000);
  assert.equal(day.creditMs, 100);
  assert.equal(day.discardedMs, 86400000 - 100);
  assert.equal(day.notableGap, true);
  /* Warp consequence: at 1 d/s a day-long freeze credits 0.1 s of
   * wall = 2.4 h of sim, never the old min(gap,2 s)*warp = 2 days;
   * at 30 d/s it credits 3 days of sim, never 60. */
  assert.equal(day.creditMs / 1000 * 86400, 8640);
  assert.equal(day.creditMs / 1000 * 2592000, 259200);
  for (const bad of [-5, NaN, Infinity, undefined, 'x']) {
    const c = Anticipate.frameCredit(bad);
    assert.ok(c.creditMs >= 0 && c.creditMs <= 100, `bad gap ${bad} bounded`);
  }
});

test('guard: overlapping reasons hold until all clear, idempotent, monotonic durations', () => {
  let t = 1000;
  const events = [];
  const g = Anticipate.createInterruptionGuard({
    now: () => t, record: (type, data) => events.push([type, data]) });
  assert.equal(g.active(), false);
  assert.equal(g.begin('hidden'), true);
  assert.equal(g.begin('hidden'), false, 'duplicate begin ignored');
  assert.equal(g.begin('context-lost'), true);
  t = 61000; /* owner away a minute */
  assert.equal(g.end('hidden'), 60000);
  assert.equal(g.active(), true, 'context loss still holds the pause');
  assert.equal(g.end('hidden'), null, 'duplicate end ignored');
  t = 66000;
  assert.equal(g.end('context-lost'), 65000);
  assert.equal(g.active(), false);
  const r = g.report();
  assert.equal(r.counts.hidden, 1);
  assert.equal(r.counts['context-lost'], 1);
  assert.equal(r.totalMs, 125000);
  assert.equal(events.filter(e => e[1].state === 'begin').length, 2);
  assert.equal(events.filter(e => e[1].state === 'end').length, 2);
});

function fakeStorage(initial) {
  const m = {};
  if (initial !== undefined) m[Recorder.STORAGE_KEY] = initial;
  return { getItem: k => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = v; }, _m: m };
}

test('recorder snapshot: sealed round-trip, tamper/truncation/bad shape = honest fresh start', () => {
  const st = fakeStorage();
  const r = Recorder.createFlightRecorder({ storage: st });
  r.start('simulation', {});
  r.event('interruption', { state: 'begin', reason: 'context-lost' }, true);
  const sealed = st._m[Recorder.STORAGE_KEY];
  assert.match(sealed, /"checksum":"[0-9a-f]{8}"\}$/);
  const r2 = Recorder.createFlightRecorder({ storage: st });
  assert.ok(r2.previousUnclean(), 'sealed unclean session preserved as evidence');
  assert.equal(r2.report().corruptSnapshotsDiscarded, 0);

  const tampered = sealed.replace('simulation', 'observation');
  const r3 = Recorder.createFlightRecorder({ storage: fakeStorage(tampered) });
  assert.equal(r3.report().corruptSnapshotsDiscarded, 1);
  assert.equal(r3.previousUnclean(), null, 'tampered snapshot never trusted');
  r3.start('observation', {});
  assert.match(r3.currentLog(), /Mode: observation/, 'fresh start works');

  for (const bad of ['{"version":1,"curr', 'not json',
    JSON.stringify({ version: 2, current: null, previousUnclean: null }),
    JSON.stringify({ version: 1, current: 'x', previousUnclean: null }),
    JSON.stringify({ version: 1, previousUnclean: null,
      current: { mode: 'simulation', startedWall: 1, events: 'nope' } }),
    JSON.stringify({ version: 1, previousUnclean: null,
      current: { mode: 'simulation', startedWall: 1,
        events: [{ t: 'x', type: 'session' }] } })]) {
    const rx = Recorder.createFlightRecorder({ storage: fakeStorage(bad) });
    assert.equal(rx.report().corruptSnapshotsDiscarded, 1, `discarded: ${bad.slice(0, 40)}`);
    rx.start('simulation', {}); /* never a crash */
    assert.ok(rx.currentLog().length > 0);
  }
});

test('recorder snapshot: legacy unsealed valid record kept, sealed on next flush', () => {
  const legacy = JSON.stringify({ version: 1, previousUnclean: null,
    current: { mode: 'simulation', startedWall: 1, cleanExit: false,
      events: [{ t: 0, wall: 1, type: 'session', data: null }],
      lastState: null, dropped: 0 } });
  const st = fakeStorage(legacy);
  const r = Recorder.createFlightRecorder({ storage: st });
  assert.ok(r.previousUnclean(), 'pre-seal crash evidence not destroyed');
  r.start('simulation', {});
  assert.match(st._m[Recorder.STORAGE_KEY], /"checksum":"[0-9a-f]{8}"/);
});

test('gfx context net: synthetic lost preventDefaults, restore only on real event', () => {
  const handlers = {};
  const canvas = {
    addEventListener: (n, fn) => { handlers[n] = fn; },
    removeEventListener: n => { delete handlers[n]; } };
  let lost = 0, restored = 0, prevented = 0;
  const detach = Gfx.attachContextLossRecovery(canvas,
    () => { restored++; }, { onLost: () => { lost++; } });
  handlers.webglcontextlost({ preventDefault: () => { prevented++; } });
  assert.equal(prevented, 1, 'preventDefault allows restore to fire');
  assert.equal(lost, 1);
  assert.equal(restored, 0, 'no fake restore');
  handlers.webglcontextrestored({});
  assert.equal(restored, 1);
  detach();
  assert.equal(handlers.webglcontextlost, undefined);
});

/* Extract the production app.js interruption block verbatim and
 * drive it with synthetic events. */
function appInterruptionContext() {
  const start = app.indexOf('var interruptionGuard=');
  const end = app.indexOf('var controls=new THREE.OrbitControls');
  assert.ok(start > 0 && end > start, 'interruption block found');
  const block = app.slice(start, end);
  const restoredStart = app.indexOf("try{renderer.domElement.addEventListener('webglcontextrestored'");
  const restoredEnd = app.indexOf('var interruptionGuard=');
  const restoredBlock = app.slice(restoredStart,
    app.lastIndexOf('/* ===== Polish37', restoredEnd));

  const canvasHandlers = {};
  const recorded = [];
  const buttons = {};
  const overlayChildren = {};
  const fakeEl = () => ({
    style: {}, children: [], textContent: '',
    setAttribute() {}, appendChild(c) { this.children.push(c); },
    querySelector(sel) {
      if (!overlayChildren[sel]) {
        overlayChildren[sel] = { style: {}, textContent: '', onclick: null };
      }
      return overlayChildren[sel];
    } });
  let nowMs = 5000;
  const ctx = vm.createContext({
    console, setTimeout, clearTimeout, URL,
    performance: { now: () => nowMs },
    location: { href: 'https://example.test/', reload() { ctx._reloaded = true; },
      assign() { ctx._assigned = true; } },
    document: {
      hidden: false,
      createElement: () => fakeEl(),
      body: { appendChild(el) { ctx._overlay = el; } } },
    renderer: { domElement: {
      addEventListener: (n, fn) => { canvasHandlers[n] = fn; } } },
    lcSurf: () => null,
    lcAudioStop: () => { ctx._audioStopped = (ctx._audioStopped || 0) + 1; },
    launchActive: true, launchState: { snap: { phase: 'ascent' } },
    physicalTransfer: null, simOrbit: null, surfaceActive: false,
    observerTransit: null, lastT: 0,
    downPos: [1, 2], lookDrag: { x: 1, y: 2 }, pinchD: 42, walking: true,
    dcPointers: new Map([[7, [0, 0]]]), dcPinch: 9,
    destinationActivation: { id: 'moon', frames: 3 },
    destinationPrebuilt: new Map([['moon', 1]]),
    resizeViewport: () => { ctx._resized = (ctx._resized || 0) + 1; },
  });
  ctx.UniverseAnticipate = Anticipate;
  ctx.window = {
    UniverseAnticipate: Anticipate,
    UniverseEntry: { chosen: 'simulation' },
    UniverseFlightRecorder: { event: (t, d) => recorded.push([t, d]) },
    UniverseLaunchCam: { clearPointers: () => { ctx._camCleared = true; } },
  };
  vm.runInContext(block + '\n' + restoredBlock, ctx);
  return { ctx, canvasHandlers, recorded, overlayChildren,
    setNow: v => { nowMs = v; } };
}

test('app handlers: context lost pauses + overlay + clears stuck input; restore resumes staged', () => {
  const { ctx, canvasHandlers, recorded, setNow } = appInterruptionContext();
  assert.equal(typeof canvasHandlers.webglcontextlost, 'function');
  assert.equal(typeof canvasHandlers.webglcontextrestored, 'function');
  let prevented = 0;
  canvasHandlers.webglcontextlost({ preventDefault: () => { prevented++; } });
  assert.equal(prevented, 1);
  assert.equal(ctx.interruptionGuard.active(), true);
  assert.deepEqual(ctx.interruptionGuard.reasons(), ['context-lost']);
  assert.ok(ctx._overlay, 'honest overlay shown');
  assert.equal(ctx._overlay.style.display, 'flex');
  assert.equal(ctx.walking, false, 'stuck walk key cleared');
  assert.equal(ctx.lookDrag, null, 'stuck drag cleared');
  assert.equal(ctx.downPos, null);
  assert.equal(ctx.pinchD, 0);
  assert.equal(ctx.dcPointers.size, 0);
  assert.equal(ctx._camCleared, true);
  assert.ok(ctx._audioStopped >= 1, 'audio silenced/suspended');
  const begin = recorded.find(([t, d]) => t === 'interruption' && d.state === 'begin');
  assert.ok(begin && begin[1].reason === 'context-lost' && begin[1].phase === 'ascent',
    'recorder logs loss with flight phase');

  /* Keep-waiting escape: overlay hides, pause still held. */
  ctx._overlay.querySelector('#interruptionWait').onclick();
  assert.equal(ctx._overlay.style.display, 'none');
  assert.equal(ctx.interruptionGuard.active(), true, 'flight still held, not trapped');

  ctx.window.__resizeDeferred = true;
  setNow(65000);
  canvasHandlers.webglcontextrestored({});
  assert.equal(ctx.interruptionGuard.active(), false, 'restore releases the pause');
  assert.equal(ctx._overlay.style.display, 'none');
  assert.equal(ctx.lastT, 65000, 'resume clock starts at restore, no catch-up');
  assert.ok(ctx.window.__contextRestoreUntil > 65000 &&
    ctx.window.__contextRestoreUntil <= 69000,
    'staged re-upload window is monotonic performance time');
  assert.equal(ctx._resized, 1, 'deferred resize applied once on restore');
  assert.equal(ctx.destinationPrebuilt.size, 0, 'destination re-activates staged');
  const end = recorded.find(([t, d]) => t === 'interruption' && d.state === 'end');
  assert.ok(end && typeof end[1].durationMs === 'number' && end[1].durationMs >= 0, 'duration recorded (guard monotonic clock)');
  assert.ok(recorded.some(([t]) => t === 'context-restore-staged'));
});

test('app wiring: animate holds pause, credited dt everywhere, lifecycle + input clearing', () => {
  assert.match(app, /if\(interruptionGuard&&interruptionGuard\.active\(\)\)\{lastT=now\?\?performance\.now\(\);displayGovernor\?\.reset\(lastT\);return;\}/,
    'animate credits nothing while interrupted');
  assert.match(app, /UniverseGPU\?\.deviceLost&&interruptionGuard&&!interruptionGuard\.has\('webgpu-lost'\)/,
    'WebGPU loss holds the same pause');
  assert.match(app, /UniverseAnticipate\.frameCredit\(gapMs\)/);
  assert.match(app, /simMs\+=\(\(launchActive&&launchState\?\.handoffStaging\)\?0:poweredLaunch\?launchClockStep\(dt\):dt\*speed\*dirSign\)\*1000/,
    'warp clock uses credited dt, not min(gap,2 s)');
  assert.doesNotMatch(app, /Math\.min\(rawDt,2\)/, 'no 2 s catch-up remains');
  assert.match(app, /UniverseTransit\.frame\(renderer,frameDt\)/,
    'descent transit credited + pause-aware');
  assert.match(app, /tr\.elapsedMs\+=_credit\.creditMs/,
    'observer transit accumulates credited time');
  assert.doesNotMatch(app, /now-tr\.t0/, 'observer transit no longer wall-clock');
  assert.match(app, /document\.addEventListener\('freeze'/);
  assert.match(app, /document\.addEventListener\('resume'/);
  assert.match(app, /window\.addEventListener\('blur',function\(\)\{clearStuckInputs\(\);\}\)/);
  assert.match(app, /window\.addEventListener\('pointercancel',function\(\)\{clearStuckInputs\(\);\}\)/);
  assert.match(app, /window\.addEventListener\('touchcancel'/);
  assert.match(app, /e\.code==='Space'&&!e\.repeat/, 'held Space cannot flip pause');
  assert.match(app, /'clock-gap'/, 'notable gaps recorded with discarded remainder');
  assert.match(app, /orientationchange/);
  assert.match(app, /matchMedia\('\(resolution: '\+window\.devicePixelRatio\+'dppx\)'\)/,
    'DPR change watched');
  assert.match(app, /__resizeDeferred=true;return;/,
    'resize during context loss deferred');
  const runtime = read('universe-runtime.js');
  assert.match(runtime, /document\.hidden\|\|root\.__interruptionGuard\?\.active\?\.\(\)/,
    'non-essential decodes held while interrupted');
  assert.match(runtime, /root\.performance\?root\.performance\.now\(\)/,
    'restore window read in monotonic domain');
});

test('audio: suspend drops stale retarded queue; resume replays nothing old', () => {
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; },
    setValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; } });
  const node = extra => Object.assign({ connect() {}, disconnect() {} }, extra);
  const ctx = {
    state: 'suspended', currentTime: 0, sampleRate: 48000, destination: {},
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
    close() { this.state = 'closed'; return Promise.resolve(); } };
  const eng = Audio.createEngine({ audioContextFactory: () => ctx });
  eng.start();
  const far = Audio.engineParams({ body: 'earth', listener: 'ground',
    warp: 1, listenerAltM: 0,
    sources: [{ thrustN: 7.6e6, altM: 0, distanceM: 34000, qPa: 0 }] });
  assert.ok(far.delayRealS >= 30, 'long acoustic delay queued (capped 60 s)');
  eng.update(far);
  assert.ok(eng.queueLength() > 0);
  eng.suspend(); /* hidden tab / call interruption */
  assert.equal(ctx.state, 'suspended');
  assert.equal(eng.queueLength(), 0, 'stale wavefronts dropped at suspend');
  ctx.state = 'interrupted';
  eng.resume();
  assert.equal(ctx.state, 'running', 'iOS interrupted resumes');
  ctx.currentTime = 200; /* long after the old wavefront would land */
  const quiet = Audio.engineParams({ body: 'earth', listener: 'ground',
    warp: 1, listenerAltM: 0, sources: [] });
  eng.update(quiet);
  assert.equal(eng.lastParams().engineGain, quiet.engineGain,
    'only live params apply after resume');
  eng.release();
});

test('launch-cam: clearPointers drops tracked drag/pinch pointers', () => {
  const Cam = require('../universe-launch-cam.js');
  const handlers = {};
  const canvas = { addEventListener: (n, fn) => { handlers[n] = fn; },
    setPointerCapture() {} };
  /* isActive needs document.body.launching; in Node it is false, so
   * drive the exported clearing directly after a synthetic attach. */
  Cam.attach(canvas);
  assert.equal(Cam.pointerCount(), 0);
  Cam.clearPointers();
  assert.equal(Cam.pointerCount(), 0);
  assert.match(read('universe-launch-cam.js'),
    /clearPointers: function \(\) \{ pointers = \{\}; pinchLast = 0; \}/);
  assert.match(read('universe-launch-cam.js'), /'pointercancel', endPointer/);
  assert.match(read('universe-launch-cam.js'), /'lostpointercapture', endPointer/);
});
