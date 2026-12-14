/* Owner screenshot 2026-12-14 (Heavy ascent): big white rectangle over
 * the ocean, yellow Sun disc and tiny Moon painted ON the terrain.
 * 1. White: baked near-white no-data rectangle in earth-region.jpg
 *    (x>=1597/2048, y<=1551/2048) — repaired at runtime from real
 *    ocean pixels in the same image, no-op if asset is fixed.
 * 2. Sun/Moon: borrowed meshes sit SKY_MESH_D=5 km from camera;
 *    terrain farther than that lost the depth test. Celestial pass
 *    must clear depth before the surface pass occludes them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window = globalThis;
await import('../universe-terrain.js');
const { fillRegionNoData } = globalThis.UniverseTerrain;

function synthetic(w = 2048, h = 2048, whiteRect = true) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    data[k] = 40; data[k + 1] = 80; data[k + 2] = 95; data[k + 3] = 255; // ocean
  }
  if (whiteRect) {
    const x0 = Math.round(w * 1597 / 2048), y1 = Math.round(h * 1552 / 2048);
    for (let y = 0; y < y1; y++) for (let x = x0; x < w; x++) {
      const k = (y * w + x) * 4;
      data[k] = data[k + 1] = data[k + 2] = 253;
    }
  }
  return data;
}

test('no-data white rectangle is filled with real ocean pixels', () => {
  const w = 2048, h = 2048, data = synthetic(w, h);
  const filled = fillRegionNoData(data, w, h);
  assert.ok(filled > 600000, `filled ${filled}`);
  let white = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245) white++;
  assert.equal(white, 0, 'no near-white pixels remain');
  // Land/ocean outside the rectangle untouched
  const k = (100 * w + 100) * 4;
  assert.deepEqual([data[k], data[k + 1], data[k + 2]], [40, 80, 95]);
});

test('repair is a no-op when the asset has no white rectangle', () => {
  const w = 2048, h = 2048, data = synthetic(w, h, false);
  const before = data.slice();
  assert.equal(fillRegionNoData(data, w, h), 0);
  assert.deepEqual(data, before);
});

test('celestial pass clears depth before surface occlusion', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const celestial = app.indexOf("draw('celestial')");
  assert.ok(celestial > 0);
  const after = app.slice(celestial, celestial + 900);
  const clear = after.indexOf('renderer.clearDepth');
  const surface = after.indexOf("draw('surface')");
  assert.ok(clear > 0 && surface > clear,
    'depth must clear after celestial, before surface, so terrain occludes Sun/Moon');
});

test('regional ring edge fade + repair are wired in backdrop', () => {
  const src = readFileSync(new URL('../universe-terrain.js', import.meta.url), 'utf8');
  assert.match(src, /repairRegionAlbedo\(far\)/);
  assert.match(src, /ringEdgeFade\(T,state\[s\.key\]\)/);
  assert.match(src, /ringEdgeFade\(T,state\[s\.key\+'Coarse'\]\)/);
});
