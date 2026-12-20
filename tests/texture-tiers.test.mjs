import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import R from '../universe-runtime.js';
import '../universe-lod.js';
const L = globalThis.UniverseLOD;
const root = path.dirname(fileURLToPath(new URL('../app.js', import.meta.url)));
const manifest = JSON.parse(readFileSync(path.join(root, 'assets/tex/hires/manifest.json'), 'utf8'));
const TIERED = ['earth', 'moon', 'mars', 'mercury'];

function jpegSize(b) {
  let i = 2;
  while (i < b.length - 1) {
    if (b[i] !== 0xFF) { i++; continue; }
    const marker = b[i + 1];
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no SOF marker');
}

test('manifest tiers: 4K tier of the same map for earth/moon/mars/mercury, legacy fields intact', () => {
  for (const id of TIERED) {
    const e = manifest[id];
    assert.equal(e.file, id + '.jpg', id + ' legacy file field unchanged');
    assert.equal(e.width, 8192); assert.equal(e.height, 4096);
    assert.ok(e.source, id + ' source retained');
    assert.deepEqual(e.tiers, [
      { file: id + '.jpg', width: 8192, height: 4096 },
      { file: id + '-4k.jpg', width: 4096, height: 2048 },
    ]);
    for (const tier of e.tiers) {
      const p = path.join(root, 'assets/tex/hires', tier.file);
      assert.ok(existsSync(p), tier.file + ' exists');
      assert.deepEqual(jpegSize(readFileSync(p)), [tier.width, tier.height], tier.file + ' real dimensions');
    }
    // The runtime sync table must never drift from the manifest.
    assert.deepEqual(R.PLANETARY_TEXTURE_TIERS[id].map(t => ({ ...t })), e.tiers, id + ' runtime table matches manifest');
  }
  for (const [id, e] of Object.entries(manifest)) {
    if (!TIERED.includes(id)) assert.ok(e.width <= 4096, id + ' single hires map already <=4096');
  }
});

test('effectiveTextureLimit: min(hardware, governor), phone fallback only without governor', () => {
  assert.equal(R.effectiveTextureLimit({ maxTextureSize: 16384, textureLimit: 4096 }), 4096, 'phone governor caps big GPU');
  assert.equal(R.effectiveTextureLimit({ maxTextureSize: 4096, textureLimit: 8192 }), 4096, 'hardware caps desktop governor');
  assert.equal(R.effectiveTextureLimit({ maxTextureSize: 16384, textureLimit: 8192 }), 8192, 'desktop/cinematic unchanged');
  assert.equal(R.effectiveTextureLimit({ textureLimit: 2048 }), 2048, 'performance step>=9');
  assert.equal(R.effectiveTextureLimit({ governor: false, mobile: true }), 4096, 'phone fallback');
  assert.equal(R.effectiveTextureLimit({ governor: false, mobile: false }), 8192, 'desktop fallback');
  assert.equal(R.effectiveTextureLimit({ governor: false, mobile: true, maxTextureSize: 2048 }), 2048, 'fallback still hardware-capped');
  assert.equal(R.effectiveTextureLimit({ renderer: { capabilities: { maxTextureSize: 4096 } }, textureLimit: 8192 }), 4096, 'renderer object accepted');
});

test('governor textureLimit values feed selection per device class', () => {
  const phone = R.createGovernor({ mobile: true, maxTextureSize: 16384 }, null);
  assert.equal(phone.get().textureLimit, 4096);
  assert.equal(phone.setPreset('cinematic').textureLimit, 4096, 'cinematic phone keeps the 4K texture ceiling');
  assert.equal(phone.setPreset('performance').textureLimit, 4096, 'phone 4K tier at deepest step');
  const desktop = R.createGovernor({ mobile: false, maxTextureSize: 16384 }, null);
  assert.equal(desktop.get().textureLimit, 8192);
  assert.equal(desktop.setPreset('performance').textureLimit, 8192, 'desktop hires unchanged');
});

test('selectTextureTier picks highest tier <= limit, smallest (never 8K) below 4096', () => {
  for (const id of TIERED) {
    const e = manifest[id];
    assert.equal(R.selectTextureTier(e, { limit: 8192 }).file, id + '.jpg', id + ' desktop 8K');
    assert.equal(R.selectTextureTier(e, { limit: 16384 }).file, id + '.jpg', id + ' above 8K still 8K map');
    const phone = R.selectTextureTier(e, { limit: 4096 });
    assert.equal(phone.file, id + '-4k.jpg', id + ' phone 4K');
    assert.equal(phone.downscale, false);
    const perf = R.selectTextureTier(e, { limit: 2048 });
    assert.equal(perf.file, id + '-4k.jpg', id + ' limit<4096 still 4K tier, never 8K');
    assert.equal(perf.downscale, true, id + ' canvas downscale flagged as last resort');
  }
  // Untiered entries keep their single map.
  assert.equal(R.selectTextureTier(manifest.venus, { limit: 4096 }).file, 'venus.jpg');
  assert.equal(R.selectTextureTier(manifest.io, { limit: 2048 }).file, 'io.jpg');
  assert.equal(R.selectTextureTier(null, { limit: 4096 }), null);
  assert.equal(R.selectTextureTier({}, { limit: 4096 }), null);
  // Hardware narrower than the smallest tier is flagged, not silently loaded.
  assert.equal(R.selectTextureTier(manifest.earth, { limit: 2048, maxTextureSize: 2048 }).exceedsHardware, true);
  assert.equal(R.selectTextureTier(manifest.earth, { limit: 4096, maxTextureSize: 4096 }).exceedsHardware, false);
});

test('hiresTextureFile: sync choice for manifest-less call sites', () => {
  for (const id of TIERED) {
    assert.equal(R.hiresTextureFile(id, { limit: 8192 }), id + '.jpg');
    assert.equal(R.hiresTextureFile(id, { limit: 4096 }), id + '-4k.jpg');
    assert.equal(R.hiresTextureFile(id, { limit: 2048 }), id + '-4k.jpg');
  }
  assert.equal(R.hiresTextureFile('venus', { limit: 4096 }), 'venus.jpg');
  assert.equal(R.hiresTextureFile('ganymede', { limit: 8192 }), 'ganymede.jpg');
});

test('LOD controller streams the selected tier, not the manifest 8K file', () => {
  const loaded = [];
  const ctl = L.createController({
    loadTexture(url, onLoad) { loaded.push(url); onLoad({ url, dispose() {} }); },
    fetchJson(url, onOk) { onOk(manifest); },
    selectTextureTier: entry => R.selectTextureTier(entry, { limit: 4096 }),
    now: () => 0,
  });
  const b = { id: 'mars', name: 'Mars', kind: 'planet', radius: 1, material: { map: null, needsUpdate: false }, position: { x: 1, y: 0, z: 0 }, lowUrl: 'assets/tex/mars_2k.jpg' };
  ctl.update([b], { x: 0, y: 0, z: 0 }, 0);
  assert.equal(ctl.state().bodies.mars.tier, 'high');
  assert.deepEqual(loaded, ['assets/tex/hires/mars-4k.jpg'], 'phone-limit LOD loads mars-4k.jpg');
});

test('every hires call site routes through the shared tier selection', () => {
  const app = readFileSync(path.join(root, 'app.js'), 'utf8');
  const continuous = readFileSync(path.join(root, 'universe-continuous-earth.js'), 'utf8');
  const integration = readFileSync(path.join(root, 'universe-integration.js'), 'utf8');
  assert.match(app, /UniverseRuntime\.selectTextureTier\(m\[key\]/, 'loadTex selects a tier');
  assert.match(app, /UniverseRuntime\.selectTextureTier\(m\[k\]/, 'moon hires selects a tier');
  /* deep-local-83: destinationTexture deleted (dead); hiresTextureFile live pin is continuous-Earth below. */
  assert.ok(!app.includes('function destinationTexture('), 'dead destinationTexture stays deleted');
  assert.match(app, /UniverseRuntime\.selectTextureTier\(item,\{renderer\}\)/, 'destination detail selects a tier');
  assert.match(app, /UniverseRuntime\.effectiveTextureLimit\(\{renderer\}\)/, 'cloud atlas honours the governor limit');
  assert.equal(existsSync(path.join(root, 'universe-transit.js')), false, 'deep-local-98: transit tier call site deleted with module');
  assert.match(continuous, /UniverseRuntime\.hiresTextureFile\('earth'\)/, 'continuous-Earth promotion selects a tier');
  assert.match(integration, /selectTextureTier: function \(entry\)/, 'LOD loop injects the selector');
  assert.ok(!app.includes("queuePlanetTexture('assets/tex/hires/'+m[key].file"), 'no direct 8K loadTex download');
  assert.match(app, /acquireSharedTexture\('assets\/tex\/hires\/'\+tier\.file,'destination:'\+id/, 'destination detail downloads the selected tier (shared, polish32), not the 8K file to downscale it');
});
