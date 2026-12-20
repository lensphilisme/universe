// Polish30 — terrain/DEM realism audit pins. Executes production
// sampling (UniverseRealism.sampleGlobalDem, UniverseTerrain.sample /
// mountTiles) against the shipped DEM files and published landmark
// values; pins vertical scale 1.0 on the globe shell, seam/pole
// continuity, the removed 60 m moat, and per-body gravity.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../universe-realism.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const json = p => JSON.parse(read(p));
const app = read('app.js');
const terrainSrc = read('universe-terrain.js');

const LANDABLE = ['mercury', 'venus', 'earth', 'mars', 'moon', 'europa', 'mimas',
  'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'ceres', 'triton', 'pluto'];

test('global DEM registration: synthetic grids sample their own peaks at the stated coords', () => {
  // Cell-centred (Moon/Mars form): 1440x720, 0.25 deg, centres offset
  // half a cell from -180/90. A peak in column i, row j sits at
  // lon=-180+(i+0.5)*0.25, lat=90-(j+0.5)*0.25.
  const cell = { width: 1440, height: 720, spacingDegrees: 0.25, heights: new Array(1440 * 720).fill(0) };
  cell.heights[300 * 1440 + 1000] = 5000;
  assert.equal(R.sampleGlobalDem(cell, 90 - 300.5 * 0.25, -180 + 1000.5 * 0.25), 5000);
  // Node-registered (Earth form): 720x361, 0.5 deg, lon=-180+i*0.5,
  // lat=90-j*0.5 exactly.
  const node = { width: 720, height: 361, spacingDegrees: 0.5, heights: new Array(720 * 361).fill(0) };
  node.heights[100 * 720 + 400] = 7000;
  assert.equal(R.sampleGlobalDem(node, 90 - 100 * 0.5, -180 + 400 * 0.5), 7000);
  // Antimeridian wrap: peak in the last column is reached from both sides.
  const wrap = { width: 1440, height: 720, spacingDegrees: 0.25, heights: new Array(1440 * 720).fill(0) };
  wrap.heights[360 * 1440 + 1439] = 4000;
  const east = R.sampleGlobalDem(wrap, -0.125, 179.875);
  const west = R.sampleGlobalDem(wrap, -0.125, -180.125);
  assert.equal(east, 4000);
  assert.ok(Math.abs(west - 4000) < 1e-6, 'same meridian, same height: ' + west);
});

test('global DEMs sample published landmarks (coarse-grid aware) via production sampler', () => {
  const earth = json('assets/terrain/earth-global.json');
  const moon = json('assets/terrain/moon-global.json');
  const mars = json('assets/terrain/mars-global.json');
  const S = (d, lat, lon) => R.sampleGlobalDem(d, lat, lon);
  // Earth 0.5 deg grid, ocean clamped to sea level: Everest cell is
  // thousands of metres but below the 8,849 m summit; Florida land is
  // above zero, the Atlantic beside it exactly zero.
  assert.ok(S(earth, 27.9886, 86.925) > 5000 && S(earth, 27.9886, 86.925) < 8849, 'Everest cell');
  assert.ok(S(earth, 28.6, -81.7) > 0, 'Florida interior is land');
  assert.equal(S(earth, 28.6, -79), 0, 'Atlantic is sea-level surface');
  assert.equal(S(earth, 11.35, 142.2), 0, 'Mariana: no bathymetry, sea level');
  assert.ok(S(earth, -80, 90) > 2000, 'Antarctic plateau inside coverage');
  assert.equal(S(earth, -90, 0), 0, 'polar cap beyond 85.05 deg is datum zero (disclosed)');
  // Moon LOLA: Apollo 11 mare ~-1.9 km, SPA deep, highest point region.
  assert.ok(Math.abs(S(moon, 0.674, 23.473) - (-1920)) < 150, 'Apollo 11 ' + S(moon, 0.674, 23.473));
  assert.ok(S(moon, -53, 169) < -3000, 'South Pole-Aitken deep');
  assert.ok(S(moon, 5.4, -158.6) > 9500, 'lunar high point region ' + S(moon, 5.4, -158.6));
  assert.ok(S(moon, -43.31, -11.36) < -1500, 'Tycho floor below datum');
  // Mars MOLA: Olympus Mons high, Hellas deep, Gale floor ~-4.4 km.
  assert.ok(S(mars, 18.65, -133.8) > 18000, 'Olympus Mons ' + S(mars, 18.65, -133.8));
  assert.ok(S(mars, -42.7, 70.5) < -5500, 'Hellas ' + S(mars, -42.7, 70.5));
  assert.ok(Math.abs(S(mars, -4.59, 137.44) - (-4400)) < 400, 'Gale floor ' + S(mars, -4.59, 137.44));
  assert.ok(Math.abs(S(mars, 18.4447, 77.4508) - (-2450)) < 400, 'Jezero ' + S(mars, 18.4447, 77.4508));
});

test('global DEM seam and poles are continuous / single-valued', () => {
  for (const id of ['earth', 'moon', 'mars']) {
    const d = json(`assets/terrain/${id}-global.json`);
    let jump = 0;
    for (let lat = -80; lat <= 80; lat += 5)
      jump = Math.max(jump, Math.abs(R.sampleGlobalDem(d, lat, 179.99) - R.sampleGlobalDem(d, lat, -179.99)));
    // 0.02 deg apart across the seam: real gradient only. The old
    // (width-1) stretch sampled 1,192 m (Moon) / 835 m (Mars) jumps.
    assert.ok(jump < 150, `${id} seam jump ${jump.toFixed(1)} m`);
    for (const lat of [90, -90]) {
      const vals = [];
      for (let lon = -180; lon < 180; lon += 30) vals.push(R.sampleGlobalDem(d, lat, lon));
      assert.ok(Math.max(...vals) - Math.min(...vals) < 1e-6,
        `${id} pole ${lat} single-valued, range ${Math.max(...vals) - Math.min(...vals)}`);
    }
  }
});

test('every landable body: real DEM file, sane relief/slopes, site = SURF_SITE', () => {
  const siteBlock = app.match(/var SURF_SITE=\{([\s\S]*?)\n\};/)[1]
    + (app.match(/Object\.assign\(SURF_SITE,\{([\s\S]*?)\n\}\);/)?.[1] || ''); /* deep-local-82 SURF_SITE rest */
  for (const id of LANDABLE) {
    const d = json(`assets/terrain/${id}.json`);
    assert.ok(d.source && d.resolution && d.site, id + ' source/resolution/site stated');
    assert.equal(d.heights.length, d.n * d.n, id + ' grid complete');
    const mn = Math.min(...d.heights), mx = Math.max(...d.heights);
    assert.ok(mx > mn, id + ' has relief');
    const post = d.span / (d.n - 1);
    let maxSlope = 0;
    for (let j = 0; j < d.n; j++) for (let i = 0; i < d.n - 1; i++)
      maxSlope = Math.max(maxSlope, Math.abs(d.heights[j * d.n + i + 1] - d.heights[j * d.n + i]) / post);
    assert.ok(Math.atan(maxSlope) * 180 / Math.PI < 50, id + ' no spike/no-data cliff, max slope ' +
      (Math.atan(maxSlope) * 180 / Math.PI).toFixed(1) + ' deg');
    const m = siteBlock.match(new RegExp(id + ':\\{lat:(-?[\\d.]+),lon:(-?[\\d.]+)'));
    assert.ok(m, id + ' in SURF_SITE');
    assert.ok(Math.abs(parseFloat(m[1]) - d.latitude) < 0.01, id + ' sky lat = DEM lat');
    assert.ok(Math.abs(((parseFloat(m[2]) - d.longitude + 540) % 360) - 180) < 0.01, id + ' sky lon = DEM lon');
  }
  // Published spot values inside the local crops.
  const venus = json('assets/terrain/venus.json');
  assert.ok(Math.max(...venus.heights) > 10500 && Math.max(...venus.heights) < 12500,
    'Maxwell Montes summit ~11 km above mean radius');
  const titan = json('assets/terrain/titan.json');
  assert.ok(Math.max(...titan.heights) - Math.min(...titan.heights) < 300,
    'Titan equatorial crop relief is genuinely low (11 km source)');
  const moonHd = json('assets/terrain/moon-site-hd.json');
  assert.ok(Math.abs(moonHd.heights.reduce((a, b) => a + b, 0) / moonHd.heights.length - (-1928)) < 5,
    'Apollo 11 NAC DTM mean -1,928 m');
});

test('vertical scale is exactly 1.0 on globe, destination and surface terrain', () => {
  assert.match(app, /var exag=1;/, 'globe DEM shell vertical scale pinned at 1.0');
  assert.doesNotMatch(app, /0\.025\*radiusM/, 'old 2.5%-of-radius exaggeration retired');
  assert.match(app, /\(r\+\(id==='earth'\?Math\.max\(0,h\):h\)\/1000\)/,
    'destination relief adds DEM metres at true scale');
  assert.doesNotMatch(terrainSrc, /sample\(d,x,z\)\*/, 'surface rawHeight applies no height multiplier');
  // All 15 landable bodies get a globe shell (Europa/Triton added).
  assert.match(app, /'europa','triton'\]\.indexOf\(id\)<0/, 'Europa/Triton globe shells mounted');
  assert.match(app, /europa:1560800,triton:1352600/, 'Europa/Triton globe radii present');
});

test('surface gravity per landable body matches published values', () => {
  const published = { mercury: 3.70, venus: 8.87, earth: 9.81, mars: 3.71, moon: 1.62,
    europa: 1.315, mimas: 0.064, enceladus: 0.113, tethys: 0.146, dione: 0.232,
    rhea: 0.264, titan: 1.352, ceres: 0.27, triton: 0.779, pluto: 0.62 };
  for (const id of LANDABLE) {
    const g = R.BODIES[id].gravity;
    assert.ok(Math.abs(g - published[id]) / published[id] < 0.06,
      `${id} g=${g.toFixed(3)} vs published ${published[id]}`);
  }
  // Horizon dip at 1.7 m eye height from the same radii (geometry the
  // curved tile shell reproduces): Moon ~0.080 deg, Earth ~0.042 deg.
  const dip = id => Math.acos(R.BODIES[id].radiusKm * 1000 / (R.BODIES[id].radiusKm * 1000 + 1.7)) * 180 / Math.PI;
  assert.ok(Math.abs(dip('moon') - 0.080) < 0.005, 'Moon horizon dip ' + dip('moon'));
  assert.ok(Math.abs(dip('earth') - 0.042) < 0.005, 'Earth horizon dip ' + dip('earth'));
});

// --- tile shell harness (same stub shape as terrain-lod.test) ---
class Attr {
  constructor(arr, size) { this.array = arr; this.itemSize = size; this.count = arr.length / size; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
  setXY(i, x, y) { this.array[i * this.itemSize] = x; this.array[i * this.itemSize + 1] = y; }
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
  constructor(g, m) { this.geometry = g; this.material = m; this.visible = true; this.name = ''; this.userData = {}; this.position = { x: 0, y: 0, z: 0 }; }
  removeFromParent() {}
  updateWorldMatrix() {}
}
class Group {
  constructor() { this.children = []; this.userData = {}; this.name = ''; }
  add(o) { this.children.push(o); return this; }
}
const T = {
  Float32BufferAttribute: Attr, BufferGeometry: Geometry, Mesh, Group,
  MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); this.color = { set() {} }; } },
  DoubleSide: 2, RepeatWrapping: 1, ClampToEdgeWrapping: 0, SRGBColorSpace: 'srgb',
  TextureLoader: class { load(p, ok) { setTimeout(() => ok({ image: { width: 8, height: 8 } }), 0); } },
};
function loadTerrain() {
  const sandbox = {
    console, setTimeout, clearTimeout,
    screen: { width: 390, height: 844 }, innerHeight: 844,
    performance: { now: () => sandbox.__clock }, __clock: 0,
    document: { getElementById: () => null, body: { classList: { contains: () => false } } },
    fetch: async () => ({ ok: false }),
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(terrainSrc, sandbox);
  return { UT: sandbox.UniverseTerrain, sandbox };
}

test('tile shell: no moat outside the ground footprint, same DEM at every LOD', () => {
  const { UT, sandbox } = loadTerrain();
  const dem = json('assets/terrain/mars.json');
  const Rm = 3389500;
  const cfg = { id: 'mars', ground: { low: [0.45, 0.18, 0.07], mid: [0.62, 0.28, 0.11], high: [0.78, 0.45, 0.24] },
    realDem: { ...dem, offset: 0 } };
  const shell = UT.mountTiles(T, cfg, new Group());
  sandbox.__clock = 1000;
  shell.update({ position: { x: 0, y: 0, z: 0 } }); // on the surface: refine near centre
  let checked = 0, worst = 0;
  const seen = new Map();
  const visit = node => {
    if (node.mesh) {
      const p = node.mesh.geometry.attributes.position;
      for (let i = 0; i < 33 * 33; i++) { // grid vertices only; the rest is the edge skirt
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const r = Math.hypot(x, z);
        if (r < 340 || r > 3000) continue; // outside footprint; near enough that chord/tangent recovery is exact
        const h = Math.hypot(x, y + Rm, z) - Rm;
        const expected = UT.sample(dem, x, z);
        worst = Math.max(worst, Math.abs(h - expected));
        checked++;
        const key = Math.round(x) + ':' + Math.round(z);
        if (seen.has(key)) assert.ok(Math.abs(seen.get(key) - h) < 0.01,
          'shared vertex height identical across LOD depths at ' + key);
        else seen.set(key, h);
      }
    }
    for (const c of node.children || []) visit(c);
  };
  for (const root of shell.roots) visit(root);
  assert.ok(checked > 50, 'shell vertices checked: ' + checked);
  // Before polish30 the sink depressed these by up to 60 m (moat ring;
  // ~39 m at r=1 km). 0.25 m covers chord/tangent coordinate recovery.
  assert.ok(worst < 0.25, 'shell height = surveyed DEM height outside footprint, worst ' + worst.toFixed(3) + ' m');
});

test('walk height (bilinear DEM) matches rendered ground mesh within millimetres', () => {
  const { UT } = loadTerrain();
  for (const id of ['mars', 'moon', 'venus', 'mimas']) {
    const dem = json(`assets/terrain/${id}.json`);
    const seg = 150, step = 680 / seg;
    let worst = 0;
    for (let k = 0; k < 4000; k++) {
      const x = -230 + 460 * ((k * 7919) % 1000) / 1000;
      const z = -230 + 460 * ((k * 104729) % 1000) / 1000;
      const gx = (x + 340) / step, gz = (z + 340) / step;
      const i = Math.min(seg - 1, Math.floor(gx)), j = Math.min(seg - 1, Math.floor(gz));
      const a = gx - i, b = gz - j, x0 = -340 + i * step, z0 = -340 + j * step;
      const h00 = UT.sample(dem, x0, z0), h10 = UT.sample(dem, x0 + step, z0);
      const h01 = UT.sample(dem, x0, z0 + step), h11 = UT.sample(dem, x0 + step, z0 + step);
      const tri = a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b
        : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
      worst = Math.max(worst, Math.abs(tri - UT.sample(dem, x, z)));
    }
    assert.ok(worst < 0.01, `${id} sampled-vs-rendered worst ${worst.toFixed(4)} m`);
  }
});

test('honest labels for misplaced props and illustrative grain', () => {
  assert.match(app, /CURIOSITY · at Gale Crater, shown here for scale/);
  assert.match(app, /HUYGENS PROBE · landed 10\.2°S 167\.6°E, shown for scale/);
  assert.match(terrainSrc, /ground colour from surveyed heights, not imagery/);
  assert.match(terrainSrc, /fine surface grain illustrative/);
  assert.match(app, /ocean at sea level, no bathymetry; polar caps beyond 85° at datum/);
});
