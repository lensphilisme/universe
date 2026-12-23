/* iPhone 12 mini pad-arrival crash (2026-12-12): preparation
 * completed, first pad frame showed, tab died. Measured on the
 * shipped packages, referenced textures totalled ~1.93 GiB of
 * mipmapped GPU residency because every distinct Texture object
 * uploaded its own copy of byte-identical images. The fix shares
 * one canonical Texture per (image hash, sampling parameters) on
 * memory-constrained devices and tiers pad/site/road scenery —
 * same real images, flown spacecraft keeps full 4K maps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const code = readFileSync(new URL('../lunx-assets.js', import.meta.url), 'utf8');
const road = readFileSync(new URL('../universe-road-materials.js', import.meta.url), 'utf8');

function api() {
  const window = {};
  vm.runInContext(code, vm.createContext({ window, console }));
  return window.LunxAssets;
}

function tex(width, height, extra = {}) {
  return {
    isTexture: true,
    source: { data: { width, height } },
    colorSpace: '', wrapS: 1000, wrapT: 1000, magFilter: 1006, minFilter: 1008,
    flipY: false, channel: 0, generateMipmaps: true, format: 1023, type: 1009,
    anisotropy: 1, repeat: { x: 1, y: 1 }, offset: { x: 0, y: 0 },
    center: { x: 0, y: 0 }, rotation: 0, disposals: 0,
    dispose() { this.disposals++; },
    ...extra,
  };
}

function gltf(materials, hashes) {
  const textures = hashes.map((_, i) => ({ source: i }));
  const associations = new Map();
  const nodes = materials.map((material) => ({ material, children: [] }));
  // Each material slot texture registers its texture-def index.
  let next = 0;
  for (const m of materials)
    for (const v of Object.values(m))
      if (v?.isTexture && !associations.has(v)) associations.set(v, { textures: next++ });
  return {
    __imageHashes: hashes,
    parser: { associations, json: { textures } },
    scene: { children: nodes }, /* deep-local-98 bounded walk reads children */
  };
}

test('identical image + parameters share one canonical texture; duplicate disposed', () => {
  const a = tex(4096, 4096), b = tex(4096, 4096);
  const m1 = { map: a }, m2 = { map: b };
  const report = api().shareIdenticalTextures(gltf([m1, m2], ['skin', 'skin']));
  assert.equal(m1.map, a);
  assert.equal(m2.map, a, 'second slot reuses the canonical texture object');
  assert.equal(b.disposals, 1, 'duplicate texture object disposed before upload');
  assert.equal(report.shared, 1);
  assert.equal(report.bytesAvoided, Math.round(4096 * 4096 * 4 * 4 / 3));
});

test('same image in a different colour space is NOT shared', () => {
  const a = tex(4096, 4096, { colorSpace: 'srgb' });
  const b = tex(4096, 4096, { colorSpace: '' });
  const m1 = { map: a }, m2 = { aoMap: b };
  const report = api().shareIdenticalTextures(gltf([m1, m2], ['skin', 'skin']));
  assert.equal(m2.aoMap, b, 'sRGB base colour and linear data map stay distinct');
  assert.equal(report.shared, 0);
});

test('different images and different transforms are NOT shared', () => {
  const a = tex(1024, 1024), b = tex(1024, 1024);
  const c = tex(1024, 1024, { repeat: { x: 2, y: 2 } });
  const m1 = { map: a }, m2 = { map: b }, m3 = { map: c };
  const report = api().shareIdenticalTextures(gltf([m1, m2, m3], ['one', 'two', 'one']));
  assert.equal(m2.map, b);
  assert.equal(m3.map, c, 'same image, different repeat: distinct sampling, no share');
  assert.equal(report.shared, 0);
});

test('sharing registry persists across assembly loads (booster skin reused by upper)', () => {
  const assets = api();
  const boosterSkin = tex(4096, 4096);
  assets.shareIdenticalTextures(gltf([{ map: boosterSkin }], ['stage-skin']));
  const upperSkin = tex(4096, 4096);
  const m = { map: upperSkin };
  const report = assets.shareIdenticalTextures(gltf([m], ['stage-skin']));
  assert.equal(m.map, boosterSkin, 'upper stage reuses the booster canonical texture');
  assert.equal(report.shared, 1);
});

test('phone scenery tiers are pinned; spacecraft maps are never capped here', () => {
  assert.match(code, /capSceneTextures\(obj,256\)/, 'pad scenery capped at 256px on constrained devices');
  assert.match(code, /id==='site'&&memoryConstrainedDevice\(\)\)part\.textureCap=capSceneTextures\(part\.scene,512\)/,
    'site/tower scenery capped at 512px; booster/upper assemblies uncapped');
  assert.doesNotMatch(code, /id==='(booster|upper)'[^;]*capSceneTextures/,
    'flown spacecraft assemblies are never texture-capped');
  assert.match(code, /g\.__sharedTextures=shareIdenticalTextures\(g,memoryConstrainedDevice\(\)\)/,
    '187: identical-texture sharing runs on every device; only data-map cap is constrained-only');
  assert.match(code, /DATA_SLOTS=new Set\(\['normalMap','roughnessMap','metalnessMap','aoMap'/,
    'vehicle data maps tier on constrained devices; base colour stays full 4K');
  assert.match(road, /Number\.isFinite\(iw\)\|\|!Number\.isFinite\(ih\)/,
    'road decode dimensions validated before tiering (deep-local-106)');
  assert.match(road, /UniverseRuntime\?\.constrained&&Math\.max\(iw,ih\)>1024/,
    'road maps tier to 1024px on mobile');
});
