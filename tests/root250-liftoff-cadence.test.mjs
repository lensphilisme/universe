import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');

function loadRuntime() {
  const sandbox = { console, performance, Date, Math, Number, Object, Array, Set, Map, Promise, Error, TypeError, RangeError, JSON, String, Boolean, Symbol, Uint8Array, Float32Array, ArrayBuffer, DataView, isFinite, isNaN, parseFloat, parseInt, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, URL, TextEncoder, TextDecoder, navigator: {}, document: undefined, window: undefined, globalThis: null, self: null, location: undefined, localStorage: undefined, indexedDB: undefined, Worker: undefined, fetch: undefined, Image: undefined, createImageBitmap: undefined, OffscreenCanvas: undefined, HTMLCanvasElement: undefined, WebGL2RenderingContext: undefined, requestAnimationFrame: undefined, cancelAnimationFrame: undefined, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, screen: { width: 1280, height: 720 } };
  sandbox.globalThis = sandbox; sandbox.self = sandbox; sandbox.window = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(read('universe-runtime.js'), sandbox); } catch (e) { /* api may still be exposed */ }
  return sandbox.UniverseRuntime || sandbox.window?.UniverseRuntime;
}

test('root263 fence gate: pending fence never dropped for age, presented frame bounded', () => {
  const R = loadRuntime();
  assert.ok(R?.createGPUFrameGate, 'runtime exposes createGPUFrameGate');
  let deletes = 0;
  const gl = { SYNC_GPU_COMMANDS_COMPLETE: 3, TIMEOUT_EXPIRED: 1, fenceSync: () => ({}), clientWaitSync: () => 1, deleteSync: () => deletes++, flush: () => {} };
  const gate = R.createGPUFrameGate(2, 250);
  assert.equal(gate.ready(gl, 0), true);
  gate.submitted(gl, 0);
  assert.equal(gate.ready(gl, 16), true, 'second frame pipelines');
  gate.submitted(gl, 16);
  assert.equal(gate.ready(gl, 32), false, 'queue depth bounded at two');
  assert.equal(gate.ready(gl, 200), false, 'still bounded inside cap');
  assert.equal(gate.ready(gl, 300), false, 'root263: age never drops a pending fence (queue backlog = stale presented frame)');
  assert.equal(gate.ready(gl, 60000), false, 'still bounded until the GPU signals');
  assert.equal(gate.report().dropped, 0);
  assert.equal(gate.report().pending, true);
});

test('root250 warmup: no compiles in terminal count, pad-idle only', () => {
  const app = read('app.js');
  assert.ok(!app.includes('launchState.t<0&&launchState.t>=-10'), 'T-10..0 warmup drain removed');
  assert.ok(!app.includes('countdown drain exempt'), 'countdown pressure exemption removed');
  assert.ok(app.includes('root250: no warmup compiles in terminal count'), 'root250 guard present');
});

test('root250 fence: bounded pending in runtime source', () => {
  const rt = read('universe-runtime.js');
  assert.ok(rt.includes('maxPendingMs=5000'), 'pending cap is lost-fence recovery only');
  assert.ok(rt.includes('root263 presented-frame root'), 'pending fence never dropped for age');
});

test('root250 cadence: fence waits render submit only, never sim/camera', () => {
  const app = read('app.js');
  assert.ok(app.includes('const fenceReady250='), 'fence readiness is a render gate');
  assert.ok(!app.includes('launchFrameGate.ready(renderer.getContext?.()))return'), 'animate no longer returns on fence');
  assert.ok(app.includes('if(paced&&fenceReady250)launchFrameGate?.submitted'), 'fence submitted only after a render');
});
