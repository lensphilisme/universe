// Package A — real terrain + dynamic LOD (Phase 1).
// Loads universe-terrain.js (a classic-script IIFE) in a vm sandbox with a
// minimal THREE mock and the REAL surveyed DEMs from assets/terrain/.
// Proves: apply() writes real DEM heights (never the procedural function),
// real albedo is applied, props are re-seated on the surveyed ground,
// the LOD bands are exact, and the DEM tile shell samples the same DEM.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const terrainSrc = readFileSync(new URL('../universe-terrain.js', import.meta.url), 'utf8');
const appSrc = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const marsDem = JSON.parse(readFileSync(new URL('../assets/terrain/mars.json', import.meta.url), 'utf8'));
const moonDem = JSON.parse(readFileSync(new URL('../assets/terrain/moon.json', import.meta.url), 'utf8'));
const titanDem = JSON.parse(readFileSync(new URL('../assets/terrain/titan.json', import.meta.url), 'utf8'));

// --- minimal THREE mock -------------------------------------------------
class Attr {
  constructor(arr, size) { this.array = arr; this.itemSize = size; this.count = arr.length / size; this.needsUpdate = false; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
  setY(i, v) { this.array[i * this.itemSize + 1] = v; }
  setXY(i,x,y) { this.array[i*this.itemSize]=x;this.array[i*this.itemSize+1]=y; }
  setXYZ(i, x, y, z) { this.array[i * this.itemSize] = x; this.array[i * this.itemSize + 1] = y; this.array[i * this.itemSize + 2] = z; }
}
class Geometry {
  constructor() { this.attributes = {}; this.index = null; }
  setAttribute(n, a) { this.attributes[n] = a; }
  setIndex(i) { this.index = i; }
  computeVertexNormals() {}
  computeBoundingSphere() {}
  dispose() {}
}
class Mesh {
  constructor(g, m) { this.geometry = g; this.material = m; this.visible = true; this.name = ''; this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; this.userData = {}; }
  removeFromParent() {}
  updateWorldMatrix() {}
}
class Group {
  constructor() { this.children = []; this.userData = {}; this.name = ''; this.position = { x: 0, y: 0, z: 0 }; }
  add(o) { this.children.push(o); return this; }
}
class TextureLoader {
  load(path, ok) { setTimeout(() => ok({ image:{width:1024,height:1024}, repeat: { set(x, y) { this.x = x; this.y = y; } }, offset: { set(x, y) { this.x = x; this.y = y; } } }), 0); }
}
const T = {
  Float32BufferAttribute: Attr, BufferGeometry: Geometry, Mesh, Group,
  MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); this.needsUpdate = false; this.color = { set() {} }; } },
  Vector3: class { fromBufferAttribute(p,i){this.x=p.getX(i);this.y=p.getY(i);this.z=p.getZ(i);return this;} applyMatrix4(){return this;} },
  TextureLoader, SRGBColorSpace: 'srgb',
};

function loadTerrain({ lunarHD = false } = {}) {
  const sandbox = {
    console, setTimeout, clearTimeout,
    screen: { width: 390, height: 844 },
    innerHeight: 844,
    performance: { now: () => sandbox.__clock },
    __clock: 0,
    document: { getElementById: () => null, body: { classList: { contains: () => false } } },
    fetch: async (url) => {
      const id = String(url).split('/').pop().replace('.json', '');
      if (id === 'moon-site-hd' && !lunarHD) return {ok:false};
      const data = readFileSync(new URL('../assets/terrain/' + id + '.json', import.meta.url), 'utf8');
      return { ok: true, json: async () => JSON.parse(data) };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(terrainSrc, sandbox);
  return { UT: sandbox.UniverseTerrain, sandbox };
}

// --- independent DEM sampler (same bilinear rule as the module) ---------
function sampleDem(d, x, z) {
  const n = d.n, u = Math.max(0, Math.min(n - 1, (x / d.span + .5) * (n - 1))), v = Math.max(0, Math.min(n - 1, (z / d.span + .5) * (n - 1)));
  const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), a = u - i, b = v - j;
  const at = (X, Y) => d.heights[Y * n + X];
  return at(i, j) * (1 - a) * (1 - b) + at(i + 1, j) * a * (1 - b) + at(i, j + 1) * (1 - a) * b + at(i + 1, j + 1) * a * b;
}
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

function mockGroundMesh(coords, initY) {
  const n = coords.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  coords.forEach(([x, z], i) => { pos[i * 3] = x; pos[i * 3 + 1] = initY(x, z); pos[i * 3 + 2] = z; col[i * 3] = 0.5; col[i * 3 + 1] = 0.3; col[i * 3 + 2] = 0.1; });
  const g = new Geometry();
  g.setAttribute('position', new Attr(pos, 3));
  g.setAttribute('color', new Attr(col, 3));
  const m = new Mesh(g, { vertexColors: true, map: null, color: { set() {} }, needsUpdate: false });
  m.userData = {};
  return m;
}

test('LOD bands are exact (d in units of body radius R)', () => {
  const { UT, sandbox } = loadTerrain();
  const R = 3389500; // Mars
  assert.equal(UT.lodBand(51 * R, R), 0);
  assert.equal(UT.lodBand(50 * R, R), 1);
  assert.equal(UT.lodBand(11 * R, R), 1);
  assert.equal(UT.lodBand(10 * R, R), 2); // 2R < d <= 10R is LOD 2; just above 10R is LOD 1
  assert.equal(UT.lodBand(10.5 * R, R), 1);
  assert.equal(UT.lodBand(9 * R, R), 2);
  assert.equal(UT.lodBand(2.5 * R, R), 2);
  assert.equal(UT.lodBand(2 * R, R), 3); // d <= 2R is LOD 3; just above 2R is LOD 2
  assert.equal(UT.lodBand(2.0001 * R, R), 2);
  assert.equal(UT.lodBand(1.5 * R, R), 3);
  assert.equal(UT.lodBand(0, R), 3);
  // Package C's shared policy module takes over the moment it exists.
  sandbox.window.UniverseLod = { band: () => 99 };
  assert.equal(UT.lodBand(51 * R, R), 99);
  delete sandbox.window.UniverseLod;
  assert.equal(UT.lodBand(51 * R, R), 0);
});

test('apply() writes REAL DEM heights for Mars (never the procedural function)', async () => {
  const { UT } = loadTerrain();
  const coords = [];
  for (const x of [-340, -170, 0, 170, 340]) for (const z of [-340, -170, 0, 170, 340]) coords.push([x, z]);
  const initY = (x, z) => Math.sin(x * 0.05) * 3 + Math.cos(z * 0.04) * 2; // arbitrary non-DEM heights
  const ground = mockGroundMesh(coords, initY);
  const prop = { position: { x: 15, y: initY(0, 0) + 5.6, z: -11 }, visible: true };
  const group = new Group();
  group.userData.groundMesh = ground;
  group.userData.syntheticProps = [prop];
  const cfg = { id: 'mars', ground: { low: [0.45, 0.18, 0.07], mid: [0.62, 0.28, 0.11], high: [0.78, 0.45, 0.24] } };
  await UT.apply(T, cfg, group);
  assert.equal(group.userData.demApplied, true);
  // Datum: nearest mesh vertex to (0,0) is (0,0) itself in this grid.
  const offset = initY(0, 0) - sampleDem(marsDem, 0, 0);
  const p = ground.geometry.attributes.position;
  let changed = 0;
  for (let i = 0; i < coords.length; i++) {
    const [x, z] = coords[i];
    const expected = sampleDem(marsDem, x, z) + offset;
    assert.ok(Math.abs(p.getY(i) - expected) < 1e-4, `vertex (${x},${z}) y=${p.getY(i)} expected DEM ${expected}`); // Float32 storage
    if (Math.abs(p.getY(i) - initY(x, z)) > 1e-6) changed++;
  }
  assert.ok(changed > 0, 'ground heights actually changed to the DEM'); // (0,0) is the datum anchor, so it legitimately stays put
  // Prop re-seated on the surveyed ground, same 5.6 m offset above it.
  const expectedPropY = sampleDem(marsDem, 15, -11) + offset + 5.6;
  assert.ok(Math.abs(prop.position.y - expectedPropY) < 1e-6, `prop y=${prop.position.y} expected ${expectedPropY}`);
  // Real CTX albedo applied (async texture load): map set, vertex colours off.
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(ground.material.map, 'Mars CTX albedo texture applied');
  assert.equal(ground.material.vertexColors, false);
  assert.equal(group.userData.surfaceAlbedo.span,680);
  const uv=ground.geometry.attributes.uv;
  assert.equal(uv.getX(0),0);assert.equal(uv.getY(0),1);
  assert.equal(uv.getX(24),1);assert.equal(uv.getY(24),0);
  assert.ok(!ground.material.map.repeat.x||ground.material.map.repeat.x===1,'No artificial CTX repetition');
  // LOD shell attached for a non-Earth world.
  assert.ok(group.userData.terrainTiles, 'DEM tile shell attached');
  assert.equal(group.userData.terrainTiles.stats.resident, 4, 'four root tiles');
});

test('apply() for the Moon without a local HD survey writes real LOLA heights + NAC albedo', async () => {
  const { UT } = loadTerrain();
  const coords = [[0, 0], [100, -50], [-200, 150]];
  const ground = mockGroundMesh(coords, () => 1.5);
  const group = new Group();
  group.userData.groundMesh = ground;
  group.userData.syntheticProps = [];
  const cfg = { id: 'moon', ground: { low: [0.30, 0.31, 0.33], mid: [0.45, 0.46, 0.48], high: [0.62, 0.63, 0.65] } };
  await UT.apply(T, cfg, group);
  const offset = 1.5 - sampleDem(moonDem, 0, 0);
  const p = ground.geometry.attributes.position;
  for (let i = 0; i < coords.length; i++) {
    const [x, z] = coords[i];
    assert.ok(Math.abs(p.getY(i) - (sampleDem(moonDem, x, z) + offset)) < 1e-6);
  }
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(ground.material.map, 'Moon NAC albedo texture applied');
});

test('apply() for Titan preserves Cassini DEM heights and treats unregistered DISR imagery as reference only', async () => {
  const { UT } = loadTerrain();
  const coords = [[0, 0], [100, -50], [-200, 150]];
  const ground = mockGroundMesh(coords, () => 1.5);
  const group = new Group();
  group.userData.groundMesh = ground;
  group.userData.syntheticProps = [];
  const cfg = { id: 'titan', ground: { low: [0.36, 0.26, 0.15], mid: [0.48, 0.36, 0.20], high: [0.62, 0.52, 0.36] } };
  await UT.apply(T, cfg, group);
  assert.equal(group.userData.demApplied, true);
  const offset = 1.5 - sampleDem(titanDem, 0, 0);
  const p = ground.geometry.attributes.position;
  for (let i = 0; i < coords.length; i++) {
    const [x, z] = coords[i];
    assert.ok(Math.abs(p.getY(i) - (sampleDem(titanDem, x, z) + offset)) < 1e-6);
  }
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(!ground.material.map, 'Unregistered DISR photograph must not be tiled over the DEM');
  assert.equal(ground.material.vertexColors, true);
  assert.match(group.userData.referenceImagery.reason, /not georeferenced/);
  // The DEM names its albedo file, and that file is the real DISR crop.
  assert.equal(titanDem.albedo, 'titan-albedo.jpg');
  assert.ok(String(titanDem.albedoSource || '').includes('PIA07871'), 'Titan albedo source is the Huygens DISR mosaic');
});

test('DEM tile shell samples the same real DEM and follows the bands', () => {
  const { UT, sandbox } = loadTerrain();
  const R = 3389500, lat0 = marsDem.latitude * Math.PI / 180, lon0 = marsDem.longitude * Math.PI / 180;
  const east = [-Math.sin(lon0), Math.cos(lon0), 0], up = [Math.cos(lat0) * Math.cos(lon0), Math.cos(lat0) * Math.sin(lon0), Math.sin(lat0)], south = [Math.sin(lat0) * Math.cos(lon0), Math.sin(lat0) * Math.sin(lon0), -Math.cos(lat0)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const local = (lat, lon, h) => { const p = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; return [(R + h) * dot(p, east), (R + h) * dot(p, up) - R, (R + h) * dot(p, south)]; };
  const toGeo = (x, z) => { const gx = east[0] * x + up[0] * R + south[0] * z, gy = east[1] * x + up[1] * R + south[1] * z, gz = east[2] * x + up[2] * R + south[2] * z, l = Math.hypot(gx, gy, gz); return [Math.asin(gz / l), Math.atan2(gy, gx)]; };
  const demMean = marsDem.heights.reduce((s, v) => s + v, 0) / marsDem.heights.length;
  const demH = (x, z) => {
    let h = sampleDem(marsDem, x, z);
    const dOut = Math.max(Math.abs(x), Math.abs(z)) - marsDem.span / 2;
    if (dOut > 0) { const q = smooth(dOut / 20000); h = h * (1 - q) + demMean * q; }
    const r = Math.hypot(x, z);
    return h - 60 * (1 - smooth((r - 340) / 1660));
  };
  const group = new Group();
  const cfg = { id: 'mars', ground: { low: [0.45, 0.18, 0.07], mid: [0.62, 0.28, 0.11], high: [0.78, 0.45, 0.24] }, realDem: { ...marsDem, offset: 0 } };
  const shell = UT.mountTiles(T, cfg, group);
  assert.equal(shell.stats.resident, 4);
  assert.equal(shell.roots.length, 4);
  // First vertex of the first root tile is at tangent (-60000,-60000).
  const m0 = shell.roots[0].mesh, pos = m0.geometry.attributes.position;
  assert.ok(Number.isFinite(pos.getX(0)) && Number.isFinite(pos.getY(0)) && Number.isFinite(pos.getZ(0)));
  const g = toGeo(-60000, -60000), expected = local(g[0], g[1], demH(-60000, -60000));
  assert.ok(Math.abs(pos.getX(0) - expected[0]) < 1e-3, `shell x ${pos.getX(0)} vs DEM ${expected[0]}`);
  assert.ok(Math.abs(pos.getY(0) - expected[1]) < 1e-3, `shell y ${pos.getY(0)} vs DEM ${expected[1]}`);
  assert.ok(Math.abs(pos.getZ(0) - expected[2]) < 1e-3, `shell z ${pos.getZ(0)} vs DEM ${expected[2]}`);
  // No NaN anywhere in the root geometry; colours in range.
  for (let i = 0; i < pos.count; i++) assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
  const col = m0.geometry.attributes.color;
  for (let i = 0; i < col.count; i++) assert.ok(col.getX(i) >= 0 && col.getX(i) <= 1 && col.getY(i) >= 0 && col.getY(i) <= 1);
  const cam = (d) => ({ position: { x: 0, y: -R + d, z: 0 } });
  // LOD 0 (d = 100R): no terrain displacement, globe only.
  sandbox.__clock = 1000; shell.update(cam(100 * R));
  assert.equal(shell.stats.band, 0);
  assert.equal(shell.stats.visible, 0);
  // LOD 1 (d = 20R): coarse mesh only — roots, no refinement.
  sandbox.__clock = 2000; shell.update(cam(20 * R));
  assert.equal(shell.stats.band, 1);
  assert.equal(shell.stats.level, 0);
  assert.ok(shell.stats.visible > 0);
  // LOD 3 (on the surface, d = R): full refinement near the camera.
  sandbox.__clock = 3000; shell.update(cam(R));
  assert.equal(shell.stats.band, 3);
  assert.ok(shell.stats.level > 0, 'tiles refined near the camera, level=' + shell.stats.level);
  assert.ok(shell.stats.resident <= 96, 'finite residency, resident=' + shell.stats.resident);
  // Moving far away again drops back to LOD 0 (tiles hidden).
  sandbox.__clock = 4000; shell.update(cam(100 * R));
  assert.equal(shell.stats.band, 0);
  assert.equal(shell.stats.visible, 0);
});

test('re-seat measures the built offset with the build-time height function', async () => {
  const { UT } = loadTerrain();
  const coords = [];
  for (const x of [-340, -170, 0, 170, 340]) for (const z of [-340, -170, 0, 170, 340]) coords.push([x, z]);
  const initY = (x, z) => Math.sin(x * 0.05) * 3 + Math.cos(z * 0.04) * 2;
  const ground = mockGroundMesh(coords, initY);
  const prop = { position: { x: 15, y: initY(0, 0) + 5.6, z: -11 }, visible: true };
  const group = new Group();
  group.userData.groundMesh = ground;
  group.userData.syntheticProps = [prop];
  const cfg = { id: 'mars', ground: { low: [0.45, 0.18, 0.07], mid: [0.62, 0.28, 0.11], high: [0.78, 0.45, 0.24] } };
  // The build-time function at the prop's own (x,z) — NOT the nearest
  // vertex, which on steep ground is metres away in height. It behaves
  // like the real surfHeight: it switches to the DEM once cfg.realDem
  // exists, so the offset MUST be measured before apply() assigns it —
  // measuring after would return 9999 and leave the tag stranded.
  const heightFn = (c, x, z) => c.realDem ? 9999 : initY(x, z) + 100;
  await UT.apply(T, cfg, group, heightFn);
  const offset = initY(0, 0) - sampleDem(marsDem, 0, 0);
  const expectedY = sampleDem(marsDem, 15, -11) + offset + (initY(0, 0) + 5.6 - (initY(15, -11) + 100));
  assert.ok(Math.abs(prop.position.y - expectedY) < 1e-6, `prop y=${prop.position.y} expected ${expectedY}`);
});

test('apply() re-seats groundSeated objects (per-world props added after the syntheticProps slice)', async () => {
  const { UT } = loadTerrain();
  const coords = [];
  for (const x of [-340, -170, 0, 170, 340]) for (const z of [-340, -170, 0, 170, 340]) coords.push([x, z]);
  const initY = (x, z) => Math.sin(x * 0.05) * 3 + Math.cos(z * 0.04) * 2;
  const ground = mockGroundMesh(coords, initY);
  // A tag (+5.6 m) and a rover model (on the ground) that live in
  // groundSeated only — they were added after syntheticProps was sliced,
  // so the old seat loop never touched them and they floated / sank.
  const tag = { position: { x: 15, y: initY(0, 0) + 5.6, z: -11 }, visible: true };
  const rover = { position: { x: -24, y: initY(0, 0) + 0.7, z: 18 }, visible: true };
  const untouched = { position: { x: 100, y: 50, z: 100 }, visible: true }; // in neither list
  const group = new Group();
  group.userData.groundMesh = ground;
  group.userData.syntheticProps = [];
  group.userData.groundSeated = [tag, rover];
  const cfg = { id: 'mars', ground: { low: [0.45, 0.18, 0.07], mid: [0.62, 0.28, 0.11], high: [0.78, 0.45, 0.24] } };
  const heightFn = (c, x, z) => c.realDem ? 9999 : initY(x, z) + 100;
  await UT.apply(T, cfg, group, heightFn);
  const offset = initY(0, 0) - sampleDem(marsDem, 0, 0);
  const expectedTag = sampleDem(marsDem, 15, -11) + offset + (initY(0, 0) + 5.6 - (initY(15, -11) + 100));
  const expectedRover = sampleDem(marsDem, -24, 18) + offset + (initY(0, 0) + 0.7 - (initY(-24, 18) + 100));
  assert.ok(Math.abs(tag.position.y - expectedTag) < 1e-6, `tag y=${tag.position.y} expected ${expectedTag}`);
  assert.ok(Math.abs(rover.position.y - expectedRover) < 1e-6, `rover y=${rover.position.y} expected ${expectedRover}`);
  assert.equal(untouched.position.y, 50, 'objects in neither list are left alone');
});

test('no procedural height path remains in the ground code', () => {
  // Ground vertices come from rawHeight (the real DEM) — heightFn is used
  // ONLY to measure the built offset of props/tags, never to set a vertex.
  assert.match(terrainSrc, /p\.setY\(i,rawHeight\(cfg,p\.getX\(i\),p\.getZ\(i\)\)\)/);
  assert.doesNotMatch(terrainSrc, /setY\(i,heightFn/);
  assert.match(terrainSrc, /heightFn is used ONLY/);
  assert.doesNotMatch(terrainSrc, /cfg\.id==='earth'\?rawHeight/);
  // The old 20x DEM stretch in the walk height is gone.
  assert.doesNotMatch(appSrc, /x\*ds|ds=cfg\.id==='earth'\?1:20/);
  // The walk clamps a grounded camera to terrain + eye height every frame.
  assert.match(appSrc, /surfGrounded\)eyeY=terrY\+1\.7\+\(walkBob\|\|0\)/);
  // The per-frame tile update hook is wired next to the regional tiles.
  assert.match(appSrc, /terrainTiles\?\.update\?\.?\(surfCamera\)/);
  // The re-seat covers groundSeated (all ground props), not just the
  // early-sliced syntheticProps.
  assert.match(terrainSrc, /groundSeated\|\|group\.userData\.syntheticProps/);
  assert.match(appSrc, /groundSeated=g\.children\.slice\(syntheticStart\)\.filter/);
  // apply() stashes the live group for probes on tag-less worlds.
  assert.match(terrainSrc, /window\.UniverseSurfGroup=group/);
});

test('installed lunar HD survey is selected and preserves the coarse survey outside its footprint', async () => {
  const { UT } = loadTerrain({lunarHD:true});
  const dem=await UT.load('moon');
  assert.ok(dem);
  let installed=false;try{readFileSync(new URL('../assets/terrain/moon-site-hd.json',import.meta.url));installed=true;}catch{}
  if(!installed){assert.equal(dem.detailSurvey,undefined);return;}
  assert.equal(dem.detailSurvey.n,341);
  assert.equal(dem.detailSurvey.nativeSpacingM,2);
  assert.equal(UT.sample(dem,0,0),dem.detailSurvey.heights[170*341+170]);
  assert.ok(Math.abs(UT.sample(dem,500,0)-sampleDem(moonDem,500,0))<1e-8);
  assert.equal((await UT.localPhotoSpec('moon',dem)).nativeMPerPixel,.5);
});
