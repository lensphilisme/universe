/* root282: owner iPhone 275 programs 378 peak gate/pad, burst
 * 169->245, cutaway +35 to 350, cabin context lost at 356,
 * warmup 77/77 yet firstUse 147-188. Root: warmup compiled
 * under a different scene state than first draw — camera mask
 * 7 (dir2 incl. celestial globeSun) vs surface pass mask 1
 * (dir1) / atmosphere mask 4 (dir0); cutaway clones compiled
 * with localClippingEnabled=false, drawn with true
 * (numClippingPlanes 0 -> 1); GLB point-light census changed
 * with detail/cabin/site reveal or retire (pad point9
 * effVisible, 25 hidden); batch hardware-proxy variants were
 * never warmup reps; and PCFSoftShadowMap is REMOVED in
 * vendored three r186 (shadow render flips type 2->PCF 1),
 * so type-2 warmup programs never matched the draw.
 * SwiftShader pad before: warmup 78/78,
 * programs 136 at ready. Pins the architecture. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const batch = read('universe-vehicle-batch.js');
const cinematic = read('universe-cinematic.js');

const geo = { attributes: { position: {}, uv: {}, normal: {} }, morphAttributes: {} };
const mesh = (m, mask) => ({ isMesh: true, children: [], geometry: geo, material: m,
  layers: { mask }, clone() { return { ...this, material: this.material }; } });
const std = (extra = {}) => ({ type: 'MeshStandardMaterial', side: 0, transparent: false,
  blending: 1, customProgramCacheKey: () => 'k' + (extra.id || ''), ...extra });

test('root282 warmup compiles each rep under its own draw state', () => {
  const seen = [];
  const camera = { layers: { mask: 7 } };
  /* shadowMap.type 2 = PCFSoft, removed in vendored three
   * r186: its shadow render flips 2->1 (PCF) before the main
   * pass, so warmup must normalize to PCF or every warmed
   * program first-uses again at draw. */
  const renderer = { localClippingEnabled: false, shadowMap: { type: 2 },
    getContext: () => ({ getExtension: () => null }),
    compile(o, cam) { seen.push({ mask: cam.layers.mask, clip: renderer.localClippingEnabled, shadowType: renderer.shadowMap.type }); } };
  const objs = [
    mesh(std({ id: 'surface' }), 1),
    mesh(std({ id: 'celestial' }), 2),
    mesh(std({ id: 'atmosphere' }), 4),
    mesh(std({ id: 'cutaway', transparent: true, clippingPlanes: [{}] }), 1),
  ];
  const w = R.createShaderWarmup(renderer, {}, camera, objs, () => true);
  for (let i = 0; i < 8 && !w.report().complete; i++) w.pump({ behindGate: true });
  assert.equal(w.report().compiled, 4);
  assert.deepEqual(seen, [
    { mask: 1, clip: false, shadowType: 1 }, { mask: 2, clip: false, shadowType: 1 },
    { mask: 4, clip: false, shadowType: 1 }, { mask: 1, clip: true, shadowType: 1 },
  ], 'surface/celestial/atmosphere masks, clipping on for clones, PCF shadow type');
  assert.equal(renderer.shadowMap.type, 1, 'removed PCFSoft normalized to PCF permanently');
  assert.equal(w.report().shadowTypeNormalized282, 1);
  assert.equal(camera.layers.mask, 7, 'camera mask restored');
  assert.equal(renderer.localClippingEnabled, false, 'clipping flag restored');
  assert.equal(w.report().exactStateCompiles, 4);
});

const node = (name, extra = {}) => ({ name, visible: true, children: [], parent: null,
  position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
  matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] },
  updateWorldMatrix() {}, userData: {}, ...extra });
const light = (name, intensity = 2) => node(name, { isPointLight: true, intensity });
const add = (parent, child) => { child.parent = parent; parent.children.push(child); return child; };

test('root282 census freeze: kept rig-resident, culled never reveal', () => {
  const rig = node('rig'); rig.add = (o) => add(rig, o);
  const stack = node('stack'), cabin = add(stack, node('cabin'));
  const cabinLight = add(cabin, light('V34_Cabin_light_2', 3));
  cabinLight.position.set(1, 2, 3);
  const bay = add(stack, node('bay')); bay.visible = false;
  const bayLight = add(bay, light('V20_engine_bay_light_1', 5));
  const exhaust = add(stack, light('exhaustLight282', 0));
  const r = R.freezeLightCensus282([stack], rig,
    { livePositionNames: ['exhaustLight282'], liveIntensityNames: ['exhaustLight282'] });
  assert.equal(r.kept, 2); assert.equal(r.culled, 1);
  assert.equal(cabinLight.parent, rig, 'kept light rig-resident');
  assert.equal(exhaust.parent, rig);
  assert.equal(bayLight.visible, false);
  /* Reveal of the hidden family cannot add a light. */
  bay.visible = true; bayLight.visible = true;
  R.syncLightCensus282(r.entries, rig);
  assert.equal(bayLight.visible, false, 'culled stays culled on reveal');
  /* Owner ancestor hides: census unchanged, intensity gated. */
  cabin.visible = false;
  R.syncLightCensus282(r.entries, rig);
  assert.equal(cabinLight.visible, true, 'kept light never leaves census');
  assert.equal(cabinLight.intensity, 0, 'intensity gated while owner hidden');
  cabin.visible = true;
  cabin.matrixWorld.elements[12] = 100; /* owner moved +100 x */
  R.syncLightCensus282(r.entries, rig);
  assert.equal(cabinLight.intensity, 3, 'authored intensity restored');
  assert.equal(cabinLight.position.x, 101, 'position follows original parent');
  /* Idempotent: second freeze adds nothing. */
  const r2 = R.freezeLightCensus282([stack], rig, {});
  assert.equal(r2.kept + r2.culled, 0);
});

test('root282 app wiring: freeze before gate compiles, batch reps enqueued', () => {
  assert.match(app, /freezeCensus282\(L,\[L\.lunxRoot,L\.importedPad,L\.exhaust,L\.exhaust2\]/);
  assert.match(app, /vehicleBatch\?\.precompileObjects/);
  assert.match(app, /syncLightCensus282\?\.\(_Lc282\._census282Entries,worldRoot\)/);
  assert.match(app, /exhaust\.name='exhaustLight282'/);
  assert.match(batch, /precompileObjects:\(\)=>groups\.map\(g=>g\.mesh\)/);
  /* Dragon gradient/trunk/pose untouched by this lane: no
   * gradient or trunk-sequence edits in the census wiring. */
  assert.doesNotMatch(app, /census282[^\n]*gradient/i);
  /* No path re-arms the removed PCFSoft type (r186 flips it
   * to PCF at shadow render = whole lit set recompiles). */
  assert.doesNotMatch(app, /shadowMap\.type\s*=\s*THREE\.PCFSoftShadowMap/);
  assert.doesNotMatch(cinematic, /shadowMap\.type\s*=\s*T\.PCFSoftShadowMap/);
  assert.match(app, /shadowMap\.type=THREE\.PCFShadowMap/);
});
