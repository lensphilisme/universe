import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Tiles from '../universe-earth-tiles.js';

/* Owner corrective log 2026-12-15T09:01:47Z (perf30-corrective-1):
 * pad dragon 19.7 fps median 50 ms, ascent 20.9 median 54, then
 * collapse 3.6-4.2 fps p95 255 ms at MAX-Q 156 s, session ended =
 * crash (owner confirmed) — iOS kill, memory ceiling primary.
 * Tiles resident 112/112 queue 38, programs 212, calls 444,
 * tris 631k, referenced textures ~458 MiB, median frame 57 ms.
 * Standard: >=30 fps, 4K everywhere possible, no crash, realism,
 * no quality cuts. */

test('tile refinement coarsens with altitude in displayed pixels', () => {
  assert.equal(Tiles.refinePolicy(true, 5000, 416).errorThreshold, 4);
  assert.equal(Tiles.refinePolicy(true, 8000, 416).errorThreshold, 6);
  assert.equal(Tiles.refinePolicy(true, 28000, 416).errorThreshold, 8);
  assert.equal(Tiles.refinePolicy(true, 193000, 416).errorThreshold, 12);
  assert.equal(Tiles.refinePolicy(false, 28000, 768).errorThreshold, 6);
});

test('tile builds stagger and incomplete sets evict under pressure', () => {
  const src = (readFileSync(new URL('../universe-earth-tiles.js', import.meta.url), 'utf8')+readFileSync(new URL('../universe-earth-tiles-flight.js', import.meta.url), 'utf8'));
  assert.match(src, /buildQueue\.push/);
  assert.match(src, /mobile\?1:8/);
  assert.match(src, /evictedIncomplete/);
  assert.match(src, /partial\.length&&n\.children\.some\(c=>!c\.mesh\)/); /* deep-local-85 whole-subtree prune */
});

test('scene LOD scan throttles same-view constrained, view switch immediate', () => {
  const src = readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');
  assert.match(src, /view === lastView &&/);
  assert.match(src, /nowMs - lastScanAt < Math\.max\(scanInterval, pendingShowCount > 0 \? 100 : 0\)/);
});

test('vehicle exterior exact-material dedupe excludes cabin/engine/glazing', () => {
  const src = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');
  assert.match(src, /vehicleMaterialDedupe=dedupeMaterials/);
  assert.match(src, /cabin\|interior\|seat\|console\|window\|glass/);
});

test('pass audit and texture-size census reach the recorder', () => {
  const src = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(src, /passAudit:\{transmissionAllowed/);
  assert.match(src, /shadowMapEnabled/);
  assert.match(src, /textureMiBBySize/);
});

test('transmission and shadows stay gated off mobile in governor', () => {
  const src = readFileSync(new URL('../universe-runtime.js', import.meta.url), 'utf8');
  assert.match(src, /transmission:!profile\.mobile&&\(!profile\.weakDesktop\|\|preset==='cinematic'\)&&step<=1/);
  assert.match(src, /shadows:!profile\.mobile&&step<\(profile\.weakDesktop\?3:8\)/);
  assert.match(src, /textureLimit:Math\.min\(profile\.maxTextureSize\|\|Infinity,\(profile\.mobile\|\|profile\.weakDesktop\)\?4096:8192\)/);
});

test('warp budgets shed demand and hold the memory ceiling at 10k/s', () => {
  assert.equal(Tiles.warpBudget(1).admission, Infinity);
  assert.equal(Tiles.warpBudget(10000).admission, 6);
  assert.equal(Tiles.warpBudget(10000).concurrency, 1);
  assert.equal(Tiles.warpBudget(10000).buildPerTick, 1);
  assert.ok(Tiles.warpBudget(10000).errorScale > Tiles.warpBudget(100).errorScale);
  const src = (readFileSync(new URL('../universe-earth-tiles.js', import.meta.url), 'utf8')+readFileSync(new URL('../universe-earth-tiles-flight.js', import.meta.url), 'utf8'));
  assert.match(src, /requestsShed/);
  assert.match(src, /UniverseSpeed\?\.\get/);
  const lod = readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');
  assert.match(lod, /warpRate > 1000 \? 250/);
});

test('separation variants precompile in idle warmup, not at separation', () => {
  const src = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(src, /leg\|fin\|interstage\|mvac/);
  assert.match(src, /launchState\.t<90/);
});
