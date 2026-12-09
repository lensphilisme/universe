import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import '../universe-vehicle-detail.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. The real Falcon 9 photo textures stay on disk (reference only) and are
//    valid JPEGs (same files as the Space's working directory: US Space
//    Force / NASA photos).
for (const f of ['falcon_s1.jpg', 'falcon_s2.jpg', 'falcon_dragon.jpg', 'falcon_trunk.jpg']) {
  const b = readFileSync(path.join(root, 'assets/tex', f));
  assert.ok(b.length > 10000, f + ' too small to be a real texture');
  assert.equal(b[0], 0xFF); assert.equal(b[1], 0xD8); assert.equal(b[2], 0xFF);
}

// 2. The V60 stage-1 photo overlay is OFF by user correction (2026-12-09):
//    the V60 Falcon is built entirely in 3D and its first-stage livery is
//    the user's own LUNX paint — no photo wrap. The wiring stays (so the
//    overlay can be re-enabled if the user asks), but it is disabled.
const src = readFileSync(path.join(root, 'universe-vehicle-detail.js'), 'utf8');
assert.ok(src.includes("STAGE1_PHOTO='assets/tex/falcon_s1.jpg'"), 'photo path');
assert.ok(src.includes('STAGE1_PHOTO_ENABLED=false'), 'photo overlay flag off');
assert.ok(src.includes('lunxPhoto'), 'photo uniform');
assert.ok(src.includes('lunxPhotoOn'), 'photo on/off uniform');
assert.ok(src.includes('texture2D(lunxPhoto'), 'photo sampled in the stage-1 shader');
assert.ok(!src.includes('UniverseFalconTex'), 'V60 photo skin must not use the embedded procedural set');

// 3. The LUNX paint is the ACTIVE livery (not a fallback): the photo is
//    never loaded, so lunxPhotoOn stays 0 and the LUNX artwork renders.
const { LUNX_PAINT, STAGE1_PHOTO, STAGE1_PHOTO_ENABLED, stage1PhotoState, stage1PhotoUniforms } = globalThis.UniverseVehicleDetail;
assert.equal(STAGE1_PHOTO, 'assets/tex/falcon_s1.jpg');
assert.equal(STAGE1_PHOTO_ENABLED, false, 'photo overlay off — LUNX paint is the livery');
assert.equal(LUNX_PAINT.referenceGold, '#ffd500');
assert.equal(stage1PhotoState().enabled, false, 'photo overlay disabled');
assert.equal(stage1PhotoState().loaded, false, 'photo never loads while overlay is off');
assert.equal(stage1PhotoState().pending, false, 'overlay off, not pending');
assert.equal(stage1PhotoState().failed, false);
assert.ok(src.includes('lunxArtwork'), 'LUNX artwork uniform still wired');
assert.equal(typeof stage1PhotoUniforms, 'function', 'live uniform diagnostic present');
assert.deepEqual(stage1PhotoUniforms(), [], 'no skins compiled in Node — no uniforms registered');

console.log('V60 stage-1 photo overlay OFF (LUNX paint is the livery; 4 photo JPGs stay on disk for reference)');
