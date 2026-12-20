/* Polish4 (textures/realism/fps/crash): texture-clone dedupe, honest
 * census, painted-disc deletion. No quality cut: same maps, same
 * resolution, same variation classes — fewer duplicate GPU copies. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-vehicle-detail.js';
import '../universe-cabin-hero.js';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const terrain = read('universe-terrain.js');
const vehicle = read('universe-vehicle-detail.js');
const cabin = read('universe-cabin-hero.js');

function fakeTex() {
  return {
    offset: { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } },
    center: { set() {} }, rotation: 0, needsUpdate: false,
    clone() { const t = fakeTex(); t.clonedFrom = this; return t; },
  };
}

test('vehicle roughness variants: bounded shared clones, stable per bucket', () => {
  const { roughnessVariant, ROUGHNESS_VARIANTS } = globalThis.UniverseVehicleDetail;
  assert.equal(ROUGHNESS_VARIANTS, 16);
  const maps = { roughnessMap: fakeTex() };
  const seen = new Set();
  for (let h = 0; h < 5000; h++) seen.add(roughnessVariant(maps, h * 2654435761 >>> 0));
  assert.ok(seen.size <= 16, '5000 panels -> at most 16 GPU copies, got ' + seen.size);
  assert.equal(roughnessVariant(maps, 12345), roughnessVariant(maps, 12345 + 16),
    'same bucket returns the identical texture object');
  for (const t of seen) {
    assert.equal(t.clonedFrom, maps.roughnessMap, 'variant clones the same real map');
    assert.ok(t.offset.x >= 0 && t.offset.x < 1 && t.offset.y >= 0 && t.offset.y < 1);
  }
  assert.equal((vehicle.match(/maps\.roughnessMap\.clone\(\)/g) || []).length, 1,
    'only the bounded variant cache clones the roughness map');
});

test('cabin panel variants: 3 maps bounded to 16 shared sets', () => {
  const { panelVariant, PANEL_VARIANTS } = globalThis.UniverseCabinHero;
  assert.equal(PANEL_VARIANTS, 16);
  const t = { map: fakeTex(), normalMap: fakeTex(), roughnessMap: fakeTex() };
  const seen = new Set();
  for (let h = 0; h < 5000; h++) {
    const v = panelVariant(t, h * 40503 >>> 0);
    seen.add(v.map); seen.add(v.normalMap); seen.add(v.roughnessMap);
    // Same phase on all three maps, as before.
    assert.equal(v.map.offset.x, v.normalMap.offset.x);
    assert.equal(v.map.rotation, v.roughnessMap.rotation);
  }
  assert.ok(seen.size <= 48, '5000 panels -> at most 16x3 GPU copies, got ' + seen.size);
  assert.doesNotMatch(cabin, /t\[prop\]\.clone\(\)(?!;tex\.offset\.set\(\(\(bucket)/,
    'only the bounded variant cache clones panel maps');
});

test('surface ground shares the globe atlas texture object, never clones it', () => {
  assert.doesNotMatch(app, /atlas\.clone\(\)/);
  assert.doesNotMatch(terrain, /map\.clone\(\)/);
  assert.match(app, /function shareGlobeAtlas\(atlas,aniso,owner\)/); /* polish32: owner ref held */
  assert.match(app, /const tex=[^;]*\?atlas:shareGlobeAtlas\(atlas,governorAnisotropy\(8\),'surface-(preset|custom):'\+cfg\.id\);/g); /* deep-local-106: already-owned atlas reused directly, else shared */
  assert.equal((app.match(/shareGlobeAtlas\(atlas,governorAnisotropy\(8\),'surface-(?:preset|custom):'\+cfg\.id\)/g) || []).length, 2,
    'preset + custom ground both share');
  assert.match(terrain, /atlasSource=map;mat\.map=map;/);
  // Shared tag protects the globe map from every surface disposal path.
  assert.match(app, /sharedGlobeAtlas:true/);
  assert.match(app, /function disposeOwnedSurfaceTex\(t,owner\)\{[\s\S]*?sharedGlobeAtlas[\s\S]*?releaseSharedTexture\(t,owner\)/); /* polish32: borrowed atlas releases its ref, never disposed */
  assert.match(app, /if\(t&&t!==dotTex&&t!==skyMap&&!t\.userData\?\.sharedGlobeAtlas\)texs\.add\(t\)/);
  assert.doesNotMatch(app, /customImageryTexture\.dispose\(\)/);
  assert.doesNotMatch(app, /presetAtlasTexture\?\.dispose\(\)/);
  assert.match(terrain, /!mat\.map\.userData\?\.sharedGlobeAtlas\)mat\.map\.dispose\(\)/);
  // Anisotropy only ever rises to the ground value — no quality cut.
  assert.match(app, /if\(aniso&&\(atlas\.anisotropy\|\|1\)<aniso\)/);
});

test('Jupiter surface sky wears the exact globe texture; painted discs deleted', () => {
  // Borrowed-mesh sky (FIX3) is the only sky-body path.
  assert.match(app, /function skyRealObj\(target\)/);
  assert.match(app, /jupiter:'jupiter'/);
  // No painted Jupiter (or any planet/moon) disc remains.
  const disc = app.slice(app.indexOf('function discTex'), app.indexOf('FIX3 (item 12'));
  assert.deepEqual(disc.match(/kind==='\w+'/g), ["kind==='sunHalo'"]);
  assert.doesNotMatch(app, /function craterField/);
  assert.doesNotMatch(app, /function noiseOn/);
  assert.doesNotMatch(app, /function blob\(/);
  // The Sun forward-scatter halo (atmospheric effect, not a body) stays.
  assert.match(app, /discTex\('sunHalo'\)/);
  assert.equal((app.match(/discTex\(/g) || []).length, 2, 'definition + halo caller only');
});

test('census counts GPU copies per Texture object and reports duplicate waste', () => {
  assert.match(app, /duplicateTextureMiBEstimate/);
  assert.match(app, /uniqueTextureImages:seenImages\.size/);
  assert.match(app, /if\(seenImages\.has\(imgKey\)\)dupTexBytes\+=_bytes/);
  assert.doesNotMatch(app, /share one image\/source and one GPU copy/);
});
