/* polish35 — audio realism: production parameter functions and the
 * bounded Web Audio engine executed headless. No claim about how it
 * sounds on a device; these pin gain/delay/filter vs distance,
 * density, throttle, listener and warp. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-audio.js';
import '../universe-physics.js';

const A = globalThis.UniverseAudio;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const near = (a, e, tol, msg) =>
  assert.ok(Math.abs(a - e) <= tol, `${msg || 'value'}: got ${a}, expected ${e} +/- ${tol}`);
const F9 = 9 * 845000, MVAC = 981000;
const params = (listener, altM, distanceM, thrustN, extra = {}) =>
  A.engineParams({ body: 'earth', listener, warp: extra.warp ?? 1,
    listenerAltM: listener === 'ground' ? 0 : altM,
    sources: [{ thrustN, altM, distanceM, qPa: extra.qPa ?? 0,
                rangeRateMs: extra.rangeRateMs ?? 0 }] });

test('module publishes UniverseAudio, no DOM needed at load', () => {
  assert.equal(typeof A.engineParams, 'function');
  assert.equal(typeof A.createEngine, 'function');
  assert.equal(typeof document, 'undefined');
});

test('density and sound speed match production atmosphere constants', () => {
  near(A.densityKgM3('earth', 0), 1.225, 1e-9, 'earth SL');
  near(A.densityKgM3('earth', 10000), 0.4135, 1e-9, 'earth 10 km US76');
  near(A.densityKgM3('earth', 70000), 0.00008283, 1e-12, 'earth 70 km');
  assert.equal(A.densityKgM3('moon', 0), 0);
  near(A.densityKgM3('mars', 0), 0.015, 1e-12, 'mars rho0');
  near(A.densityKgM3('titan', 0), 5.3, 1e-12, 'titan rho0');
  near(A.densityKgM3('venus', 0), 65, 1e-9, 'venus rho0');
  /* c = sqrt(gamma R T): Earth 340 m/s at 15 C, 295 at tropopause. */
  near(A.speedOfSoundMs('earth', 0), 340.3, 0.5, 'c earth SL');
  near(A.speedOfSoundMs('earth', 11000), 295.1, 0.5, 'c earth 11 km');
  near(A.speedOfSoundMs('mars', 0), 226, 3, 'c mars CO2 cold');
  near(A.speedOfSoundMs('titan', 0), 198, 3, 'c titan N2 cold');
  near(A.speedOfSoundMs('venus', 0), 409, 5, 'c venus hot CO2');
  assert.equal(A.speedOfSoundMs('moon', 0), 0, 'vacuum has no c');
  assert.equal(A.speedOfSoundMs('earth', 300000), 0, 'orbit is vacuum');
});

test('vacuum: external camera hears exactly nothing, cabin hears structure', () => {
  const ext = params('external', 200000, 300, MVAC);
  assert.equal(ext.engineGain, 0, 'S2 burn silent outside in orbit');
  assert.equal(ext.windGain, 0);
  const cabin = params('cabin', 200000, 30, MVAC);
  near(cabin.engineGain, 0.44 * Math.sqrt(MVAC / F9) * 0.8, 1e-9,
    'cabin MVac structure-borne');
  assert.ok(cabin.engineGain > 0.1, 'crew hears the MVac');
  const moon = A.engineParams({ body: 'moon', listener: 'external',
    listenerAltM: 0, sources: [{ thrustN: F9, altM: 0, distanceM: 300 }] });
  assert.equal(moon.engineGain, 0, 'Moon surface external silent');
  const moonCabin = A.engineParams({ body: 'moon', listener: 'cabin',
    listenerAltM: 0, sources: [{ thrustN: F9, altM: 0, distanceM: 30 }] });
  assert.ok(moonCabin.engineGain > 0.3, 'Moon cabin still hears it');
});

test('density scaling per body at the surface, same thrust and distance', () => {
  const at = body => A.engineParams({ body, listener: 'external',
    listenerAltM: 0, sources: [{ thrustN: F9, altM: 0, distanceM: 300 }] }).engineGain;
  const earth = at('earth'), mars = at('mars'), titan = at('titan'), venus = at('venus');
  near(earth, 0.44 * Math.pow(10, -A.absorptionDb(300, 250) / 20), 1e-9, 'earth ref');
  near(mars / earth, Math.sqrt(0.015 / 1.225), 0.01, 'Mars thin CO2 ~ -19 dB');
  assert.ok(titan > earth, 'Titan dense N2 louder than Earth');
  assert.equal(titan, A.constants.MAX_GAIN, 'Titan hits hearing cap');
  assert.equal(venus, A.constants.MAX_GAIN, 'Venus hits hearing cap');
  /* Altitude thins the coupling: chase at 30 km is far quieter. */
  const high = params('external', 30000, 300, F9);
  assert.ok(high.engineGain < earth * 0.2, `30 km chase ${high.engineGain}`);
});

test('distance: inverse-square spreading, absorption lowpass, delay', () => {
  const near300 = params('ground', 0, 300, F9);
  const far3000 = params('ground', 0, 3000, F9);
  assert.ok(far3000.engineGain < near300.engineGain / 8,
    '10x distance is >18 dB down (spreading + absorption)');
  near(near300.delayS, 300 / A.speedOfSoundMs('earth', 0), 0.01, 'delay 300 m');
  near(far3000.delayS, 3000 / A.speedOfSoundMs('earth', 0), 0.05, 'delay 3 km');
  assert.ok(params('ground', 0, 30000, F9).engineCutoffHz <
    near300.engineCutoffHz, 'air absorption strips highs with distance');
  const far30k = params('ground', 0, 30000, F9);
  assert.ok(far30k.engineCutoffHz < 200, `30 km cutoff ${far30k.engineCutoffHz}`);
  assert.ok(far30k.engineGain < 0.005, '30 km ground rumble faint');
  /* Standing 55 m from the pad: capped, not 2.4x full scale. */
  assert.equal(params('ground', 0, 55, F9).engineGain, A.constants.MAX_GAIN);
});

test('throttle/thrust tracking: sqrt(thrust), Heavy louder, MVac quieter', () => {
  const full = params('external', 0, 300, F9).engineGain;
  const half = params('external', 0, 300, F9 / 2).engineGain;
  near(half / full, Math.SQRT1_2, 0.01, 'half thrust = -3 dB amplitude');
  const heavy = params('external', 0, 300, 27 * 845000).engineGain;
  near(heavy / full, Math.sqrt(3), 0.02, 'Heavy 27 engines');
  const landing = params('external', 0, 300, 845000).engineGain;
  near(landing / full, 1 / 3, 0.01, 'single landing Merlin');
  assert.equal(params('external', 0, 300, 0).engineGain, 0, 'no thrust, no rumble');
  /* Simultaneous sources sum: S2 + booster landing burn. */
  const both = A.engineParams({ listener: 'external', listenerAltM: 0,
    sources: [{ thrustN: MVAC, altM: 0, distanceM: 300 },
              { thrustN: 845000, altM: 0, distanceM: 300 }] });
  assert.ok(both.engineGain > params('external', 0, 300, MVAC).engineGain);
});

test('aero roar follows live q, co-moving only, dies in vacuum', () => {
  const cabinQ = params('cabin', 12000, 30, F9, { qPa: 30000 });
  near(cabinQ.windGain, 0.30, 1e-9, 'cabin max-Q roar');
  const chaseQ = params('external', 12000, 300, F9, { qPa: 30000 });
  assert.ok(chaseQ.windGain > 0 && chaseQ.windGain < cabinQ.windGain,
    'chase wind density-scaled below cabin');
  assert.equal(params('ground', 12000, 13000, F9, { qPa: 30000 }).windGain, 0,
    'ground listener does not hear vehicle airflow');
  assert.equal(params('cabin', 200000, 30, 0, { qPa: 0 }).windGain, 0,
    'no q in orbit, no roar');
  const quarter = params('cabin', 12000, 30, F9, { qPa: 7500 });
  near(quarter.windGain, 0.15, 1e-9, 'wind ~ sqrt(q)');
});

test('Doppler from range rate; cabin and co-moving have none', () => {
  const receding = params('ground', 5000, 6000, F9, { rangeRateMs: 170 });
  const c = A.speedOfSoundMs('earth', 2500);
  near(receding.dopplerFactor, c / (c + 170), 0.01, 'receding pitch down');
  assert.ok(receding.playbackRate < 1);
  const approaching = params('ground', 5000, 6000, F9, { rangeRateMs: -170 });
  assert.ok(approaching.dopplerFactor > 1, 'approaching pitch up');
  assert.equal(params('cabin', 5000, 30, F9, { rangeRateMs: 500 }).dopplerFactor, 1);
});

test('warp: gain and rate scale, 10,000x effectively silent, pause silent', () => {
  near(A.warpGain(1), 1, 1e-12); near(A.warpGain(2), 1, 1e-12);
  near(A.warpGain(10000), Math.sqrt(2 / 10000), 1e-12);
  assert.equal(A.warpGain(0), 0);
  const w = params('external', 0, 300, F9, { warp: 10000 });
  assert.ok(w.engineGain < 0.01, `10,000x gain ${w.engineGain}`);
  assert.equal(w.playbackRate, 2, 'rate capped');
  near(params('external', 0, 300, F9, { warp: 0.5 }).playbackRate, 0.5, 1e-9,
    'slow motion pitches down');
  /* Delay compresses with warp: 3.4 km at 10x arrives in 1 s real. */
  near(params('ground', 0, 3400, F9, { warp: 10 }).delayRealS, 1, 0.05);
});

test('event transients: vacuum-silent outside, cabin clunk, delayed touchdown', () => {
  const sepGround = A.eventParams('sep', { listener: 'ground',
    sourceAltM: 70000, listenerAltM: 0, distanceM: 75000 });
  assert.equal(sepGround.audible, false, 'separation inaudible from ground');
  const sepCabin = A.eventParams('sep', { listener: 'cabin',
    sourceAltM: 70000, listenerAltM: 70000, distanceM: 30 });
  near(sepCabin.gain, 0.45, 1e-9, 'cabin separation clunk');
  assert.ok(sepCabin.delayRealS < 0.05, 'structure-borne, no air delay');
  const td = A.eventParams('touchdown', { listener: 'ground',
    sourceAltM: 0, listenerAltM: 0, distanceM: 355 });
  near(td.delayRealS, 355 / A.speedOfSoundMs('earth', 0), 0.02,
    'touchdown thump arrives after range/c');
  assert.ok(td.gain > 0.4 && td.gain < 0.6);
  const tdFar = A.eventParams('touchdown', { listener: 'ground',
    sourceAltM: 0, listenerAltM: 0, distanceM: 20000 });
  assert.equal(tdFar.audible, false, 'touchdown 20 km away inaudible');
  const warpEvent = A.eventParams('touchdown', { listener: 'ground',
    sourceAltM: 0, listenerAltM: 0, distanceM: 300, warp: 10000 });
  assert.equal(warpEvent.audible, false, 'no thump spam at 10,000x');
});

/* --- engine against a fake AudioContext --- */
function fakeCtx() {
  const nodes = [];
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; },
    setValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; } });
  const node = extra => Object.assign({ connect() {}, disconnect() {} }, extra);
  return {
    state: 'suspended', currentTime: 0, sampleRate: 48000,
    destination: {}, nodes, closed: false,
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ type: '', frequency: param(0), Q: param(1) }),
    createDynamicsCompressor: () => node({ threshold: param(0), ratio: param(1),
      attack: param(0), release: param(0) }),
    createBuffer: (ch, len, rate) => ({ length: len, sampleRate: rate,
      getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => { const n = node({ buffer: null, loop: false,
      playbackRate: param(1), started: false, stopped: false,
      start() { this.started = true; }, stop() { this.stopped = true; } });
      nodes.push(n); return n; },
    createOscillator: () => { const n = node({ type: '', frequency: param(0),
      onended: null, startAt: null,
      start(t) { this.startAt = t; }, stop() {} }); nodes.push(n); return n; },
    resume() { this.state = 'running'; return Promise.resolve(); },
    suspend() { this.state = 'suspended'; return Promise.resolve(); },
    close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); }
  };
}

test('engine: lazy start, retarded queue, bounded voices, release closes', () => {
  const ctx = fakeCtx();
  const eng = A.createEngine({ audioContextFactory: () => ctx });
  assert.equal(eng.isStarted(), false, 'no context before gesture');
  assert.equal(eng.bufferBytes(), 0, 'no buffer resident before start');
  assert.equal(eng.start(), true);
  assert.equal(ctx.state, 'running', 'suspended context resumed on start');
  near(eng.bufferBytes(), 3 * 4 * 48000 * 4, 0, 'batch129 three 4 s buffers counted');

  /* Ground params with 10 s acoustic delay must not apply early. */
  const loud = params('ground', 0, 3400, F9);
  assert.ok(loud.delayRealS > 9);
  eng.update(loud);
  assert.equal(eng.lastParams(), null, 'wavefront has not arrived');
  ctx.currentTime = 5;
  eng.update(loud);
  assert.equal(eng.lastParams(), null, 'still in flight at 5 s');
  ctx.currentTime = 11;
  eng.update(loud);
  assert.ok(eng.lastParams() && eng.lastParams().engineGain > 0,
    'applied after range/c');

  /* Listener switch flushes queued wavefronts for the old ears. */
  eng.setListenerKey('ground');
  eng.update(params('ground', 0, 34000, F9));
  assert.ok(eng.queueLength() > 0);
  eng.setListenerKey('cabin');
  assert.equal(eng.queueLength(), 0, 'queue flushed on viewpoint switch');

  /* Inaudible events spawn no voice; audible ones are bounded. */
  const before = ctx.nodes.length;
  eng.playEvent('sep', { listener: 'external', sourceAltM: 200000,
    listenerAltM: 200000, distanceM: 300 });
  assert.equal(ctx.nodes.length, before, 'vacuum event spawns nothing');
  for (let i = 0; i < 10; i++) {
    eng.playEvent('touchdown', { listener: 'ground', sourceAltM: 0,
      listenerAltM: 0, distanceM: 300 });
  }
  assert.ok(eng.voiceCount() <= A.constants.MAX_VOICES,
    `voices bounded at ${eng.voiceCount()}`);

  eng.release();
  assert.equal(ctx.closed, true, 'release closes the context');
  assert.equal(eng.isStarted(), false);
  assert.equal(eng.bufferBytes(), 0, 'buffer released');
});

test('engine: iOS interrupted state resumes; queue stays capped', () => {
  const ctx = fakeCtx();
  const eng = A.createEngine({ audioContextFactory: () => ctx });
  eng.start();
  ctx.state = 'interrupted';
  eng.resume();
  assert.equal(ctx.state, 'running', 'interrupted resumed');
  const far = params('ground', 0, 30000, F9);
  for (let i = 0; i < 5000; i++) {
    ctx.currentTime = i * 0.1;
    eng.update(far);
  }
  assert.ok(eng.queueLength() <= A.constants.MAX_QUEUE,
    `queue capped at ${eng.queueLength()}`);
  eng.release();
});

test('sonic boom detector: descending Mach-1 crossing only, re-arms', () => {
  const d = A.createBoomDetector();
  assert.equal(d.step(0.5, false), false, 'ascent subsonic');
  assert.equal(d.step(1.4, false), false, 'ascent supersonic: no boom');
  assert.equal(d.step(0.9, false), false, 'not descending: no boom');
  const d2 = A.createBoomDetector();
  d2.step(2.0, true);
  assert.equal(d2.step(1.2, true), false);
  assert.equal(d2.step(0.98, true), true, 'descent through Mach 1 booms');
  assert.equal(d2.step(0.9, true), false, 'once only');
  d2.step(1.3, true);
  assert.equal(d2.step(0.95, true), true, 're-armed above Mach 1.05');
});

test('production wiring: script loaded, physics fed, release on exit', () => {
  const index = read('tools/shell.html');
  assert.ok(!index.includes('universe-audio.js'),
    'audio module stays out of the cold entry shell (polish31 budget)');
  const app = read('app.js');
  assert.ok(app.includes("UniverseBuild.versionedUrl('universe-audio.js'"),
    'audio module lazy-loads on first gesture');
  assert.ok(app.includes('lcAudioFrame(st,st._audioSources||_EMPTY_SOURCES,t)'),
    'launch frame feeds solver sources');
  assert.ok(app.includes("_audioSource(st,0,'main',snap.actualThrustN||0"), 'live thrust, not script');
  assert.ok(app.includes('snap.downrangeM,snap.q||0'), 'live q for aero roar');
  assert.ok(app.includes('lcBoomCheck(st,\'booster\''), 'booster boom wired');
  assert.ok(app.includes("lcThump(_rev.type,_rev.altitude,0)"),
    'chute events wired');
  assert.ok(app.includes("rs.contact.waterEntry?'splashdown'"),
    'splashdown wired');
  assert.ok(app.includes('lcAudioRelease(); /* polish35'),
    'released on mode exit');
  assert.ok(!app.includes('lcAudioSet('), 'old fixed-level path gone');
  assert.ok(!app.includes('0.14+0.3*Math.max(thrust'), 'old gain formula gone');
  const integration = read('universe-integration.js');
  assert.ok(!integration.includes('onSound'), 'cockpit panel removed deep-local-64');
});
