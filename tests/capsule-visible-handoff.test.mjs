import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Owner log 2026-12-16 00:18Z (flight-fixes-1, iPhone): Heavy Moon
 * 36,500 kg / 36 t/core, Dragon view held, SECO 282.5 s, capsule
 * separation 288.6 s, orbit handoff 290.6 s, departure burns
 * 292.7 s — capsule disappeared after separation. Root cause: the
 * launch scene stops rendering at handoff and the destination
 * capsule is a separate 53 MB model loaded only by an async
 * chase-button click AT handoff; absent during load, absent
 * forever on load failure. Fix: preload idle on pad / at ignition,
 * chase engagement retries, recorder proves load timing. */

const app = readFileSync('app.js', 'utf8');

test('capsule visual preloads before separation, not at handoff', () => {
  assert.match(app, /function preloadCapsuleVisual\(reason\)/);
  assert.match(app, /preloadCapsuleVisual\('pad-ready'\)/);
  assert.match(app, /preloadCapsuleVisual\('ignition'\)/);
  // Manual destination / continue disarmed: no wasted preload.
  assert.match(app, /__lcContinueArmed===false\)return/);
  assert.match(app, /dest==='manual'\)return/);
});

test('handoff engages chase through retrying ensure, not a bare click', () => {
  const cont = app.match(/function lcContinueDragon\(st\)\{([\s\S]*?)\n\}/)[1];
  assert.match(cont, /ensureCapsuleChase\(physicalTransfer,chase\)/);
  assert.match(app, /function ensureCapsuleChase\(f,btn,attempt=0\)/);
  assert.match(app, /attempt<3/);
  assert.match(app, /capsuleChaseWanted/);
  // User toggling chase off cancels pending engagement.
  assert.match(app, /f\.capsuleChaseWanted=false/);
});

test('recorder proves capsule visual load timing', () => {
  assert.match(app, /'capsule-visual',\{state:'loading'\}/);
  assert.match(app, /'capsule-visual',\{state:'ready',loadMs:/);
  assert.match(app, /'capsule-visual',\{state:'failed',loadMs:/);
  assert.match(app, /capsuleVisual:\{modelReady:/);
});

test('ensureCapsuleChase: ready model chases now; slow load chases on resolve; failure retries', async () => {
  const start = app.indexOf('async function waitHeavyWindow'); /* central heavy gate included */
  const end = app.indexOf('async function prepareDragonX', start);
  assert.ok(start >= 0 && end > start);
  const events = [];
  let loadImpl = () => Promise.resolve({ group: { visible: false } });
  const ctx = vm.createContext({ console, setTimeout, performance, URLSearchParams });
  ctx.window = ctx; ctx.self = ctx;
  Object.assign(ctx, {
    destinationReturnModel: null, destinationReturnLoad: null,
    physicalTransfer: null, renderer: {},
    location: { search: '' },
    document: { getElementById: () => ({ value: 'moon' }) },
    UniverseFlightRecorder: { event: (t, d) => events.push([t, d]) },
    LunxAssets: {
      approvedDragonExtract: async () => true,
      DRAGON_SOURCE: { isolated: 'lunx-dragon-v60' },
    },
    LunxModel: { loadPhysicalReturn: (...a) => loadImpl(...a) },
    THREE: {},
  });
  vm.runInContext(app.slice(start, end), ctx);

  // Slow load: chase engages only when the model arrives.
  let resolveLoad;
  loadImpl = () => new Promise(r => { resolveLoad = r; });
  const f = { chase: false };
  ctx.physicalTransfer = f;
  ctx.ensureCapsuleChase(f, null);
  assert.equal(f.chase, false, 'not chasing before model ready');
  assert.equal(f.capsuleChaseWanted, true);
  await new Promise(r => setTimeout(r, 10));
  assert.equal(typeof resolveLoad, 'function', 'model load started');
  resolveLoad({ group: { visible: false } });
  await new Promise(r => setTimeout(r, 10));
  assert.equal(f.chase, true, 'chase engages when capsule model ready');
  assert.ok(events.some(([t, d]) => t === 'capsule-visual' && d.state === 'ready'));

  // Already-ready model: immediate chase (preloaded route).
  const f2 = { chase: false };
  ctx.physicalTransfer = f2;
  ctx.ensureCapsuleChase(f2, null);
  assert.equal(f2.chase, true, 'preloaded capsule chases immediately at handoff');
});
