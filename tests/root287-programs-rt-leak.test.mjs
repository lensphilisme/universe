/* root287 Lane A programs: pad burst +51..60 attributed by
 * cacheKey diff (probe287, SwiftShader 320x568 F9/Earth/Dragon):
 * 54 of 55 new keys t100->119 are srgb-linear RT variants
 * outputColorSpace srgb->srgb-linear + toneMapping 4->0 — the
 * render-target variant set. Transmission ruled out by numbers:
 * gate allowed=false whole run, 1 material zeroed at entry, 0
 * transmissive materials in scene census, surface pass calls
 * flat 170. Detail-reveal ruled out: visible/hidden mesh census
 * flat 437/4312 across the burst, draws flat 173.
 * Root cause: geometry force-upload (lunx-assets 197) binds a
 * 4x4 RT, awaits setTimeout(0) between 48-geometry batches and
 * restores the target only in finally — main-loop surface
 * frames in the gaps rendered the whole pad into the 4x4
 * target, compiling RT variants of every drawn program (and
 * geometries jumped 186->1742 in the same window, the upload
 * itself). Pins: warmup compiles canvas-state even under a
 * leaked target; cinematic frame guard drops a leaked target
 * before the passes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const cinematic = readFileSync(new URL('../universe-cinematic.js', import.meta.url), 'utf8');

const geo = { attributes: { position: {}, uv: {}, normal: {} }, morphAttributes: {} };
const mesh = (id) => ({ isMesh: true, children: [], geometry: geo, layers: { mask: 1 },
  material: { type: 'MeshStandardMaterial', side: 0, transparent: false, blending: 1,
    customProgramCacheKey: () => 'k' + id },
  clone() { return { ...this }; } });

test('root287 warmup compile ignores a leaked render target', () => {
  const leaked = { isWebGLRenderTarget: true };
  let bound = leaked;
  const seen = [];
  const renderer = { localClippingEnabled: false, shadowMap: { type: 1 },
    getContext: () => ({ getExtension: () => null }),
    getRenderTarget: () => bound,
    setRenderTarget: (rt) => { bound = rt; },
    compile() { seen.push(bound); } };
  const w = R.createShaderWarmup(renderer, {}, { layers: { mask: 7 } },
    [mesh('a'), mesh('b')], () => true);
  for (let i = 0; i < 6 && !w.report().complete; i++) w.pump({ behindGate: true });
  assert.equal(w.report().compiled, 2);
  assert.deepEqual(seen, [null, null],
    'canvas variants compiled, never srgb-linear RT variants');
  assert.equal(bound, leaked, 'prior target restored exactly after compile');
});

test('root287 cinematic frame guard drops leaked target before passes', () => {
  assert.match(cinematic, /__rtLeak287/,
    'leak counter for recorder/probe attribution');
  const guard = cinematic.indexOf('__rtLeak287');
  const reconcile = cinematic.indexOf('reconcileTransmission(renderer,L);', guard);
  assert.ok(guard > 0 && reconcile > guard,
    'guard runs at updateLiveShadows entry, before transmission/shadow reconcile and the surface passes');
  assert.match(cinematic, /\[?&\]prog287=1/,
    'cacheKey diagnostics stay query-gated, zero cost otherwise');
});
