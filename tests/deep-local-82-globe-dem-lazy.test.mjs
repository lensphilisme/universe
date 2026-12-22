/* deep-local-82 — lazy globe DEM (Observation only).
 *
 * Audit: maybeStartGlobeDem -> globeDemBoot used to fetch every DEM and
 * build every shell on the first Observation frame: 15 bodies, ~1.9 MB
 * of site/global grids plus the Moon's 1.0 MB detail survey that
 * T.load('moon') drags in and the globe shell never samples, and
 * 15 x 4 root tile meshes from mountTiles — while the entry camera
 * sits ~1,500 units out and every shell is in LOD band 0 (d > 50R:
 * hidden, globe only). Boot now only registers candidates; a DEM
 * loads when the camera is within 80R (band 1 starts at 50R, so this
 * is prefetch margin only — same DEM, same shell, same bands, no
 * quality cut, no fake), on intent (following / selected / camera
 * flight destination), or via probe ensure(). Loads sequence one at
 * a time, nearest first; failures stay pending with backoff retry.
 *
 * The globe-DEM block is extracted from app.js and run against the
 * real THREE with a counting fake UniverseTerrain, so load behaviour
 * is proven, not just grepped.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const T = require('../lib/three-r180/build/three.cjs');

function globeBlock(src) {
  const a = src.indexOf('\nvar globeDemShells=[];\nvar globeDemLastFrame') + 1;
  const b = src.indexOf('\n};', src.indexOf('window.UniverseGlobeDem={'));
  assert.ok(a > 0 && b > a, 'globe DEM block found');
  /* deep-local-98: block calls bounded *98 helpers; include segment. */
  const helper98 = src.slice(src.indexOf('/* deep-local-98: bounded mutation'), src.indexOf('/* deep-local-89 tranche C'));
  return helper98 + src.slice(a, b + 3);
}

const siteDem = () => ({ n: 3, heights: new Float32Array([0, 10, 0, 10, 100, 10, 0, 10, 0]), span: 120000, latitude: 18.4, longitude: 77.4 });
const globalDem = () => ({ width: 4, height: 3, heights: new Float32Array(12).fill(500) });

function harness(loadImpl) {
  let now = 100000;
  const loads = [], mounts = [], shellUpdates = [];
  const meshAt = (vr, x) => {
    const m = new T.Mesh(new T.SphereGeometry(vr, 8, 8), new T.MeshStandardMaterial());
    m.position.set(x, 0, 0); m.updateMatrixWorld(true); return m;
  };
  const ctx = {
    console, THREE: T,
    performance: { now: () => now },
    window: {
      UniverseEntry: { chosen: true },
      UniverseTerrain: {
        load: id => { loads.push(id); return loadImpl ? loadImpl(id) : Promise.resolve(siteDem()); },
        mountTiles: (THREE, cfg, group) => {
          mounts.push(cfg.id);
          const parent = new T.Group(); group.add(parent);
          return { parent, stats: { band: 0, level: 0, resident: 4, visible: 0 },
                   update: cam => shellUpdates.push({ id: cfg.id, cam }) };
        },
      },
    },
    camera: { position: new T.Vector3(0, 470, 1420) }, /* entry framing */
    controls: { target: new T.Vector3(0, 0, 0) },
    following: null, selected: null, camAnim: null, lastFollowPos: null,
    planetRecs: {
      earth:   { mesh: meshAt(1.55, 20),  el: { vr: 1.55 } },
      mars:    { mesh: meshAt(1.15, 300), el: { vr: 1.15 } },
      jupiter: { mesh: meshAt(4.1, 104),  el: { vr: 4.1 } },
    },
    moonRecs: [
      { mn: { n: 'Moon' }, mesh: meshAt(0.42, 315) },
      { mn: { n: 'Io' },   mesh: meshAt(0.3, 105) },
    ],
    loadGlobalDem: id => { loads.push('global:' + id); return Promise.resolve(globalDem()); },
    SURF: {}, freezeObsNode: () => {},
    isSimulationEntry: () => false,
    S: { flight: { launchActive: false } }, lcSurf: () => null,
  };
  vm.createContext(ctx);
  vm.runInContext(globeBlock(read('app.js')), ctx);
  const tick = async (advanceMs = 400) => {
    now += advanceMs;
    ctx.updateGlobeDem();
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
  };
  return { ctx, loads, mounts, shellUpdates, tick, setNow: v => { now = v; }, getNow: () => now };
}

test('boot registers candidates and loads nothing at entry distance', async () => {
  const h = harness();
  h.ctx.maybeStartGlobeDem();
  assert.deepEqual(h.loads, [], 'no DEM fetch on boot');
  assert.deepEqual(h.mounts, [], 'no shell built on boot');
  const pending = [...h.ctx.window.UniverseGlobeDem.pending().map(p => p.id)].sort();
  assert.deepEqual(pending, ['earth', 'mars', 'moon'], 'only surveyed-DEM bodies registered (no Jupiter/Io)');
  await h.tick(); await h.tick();
  assert.deepEqual(h.loads, [], 'still nothing while every body is beyond prefetch radius');
  assert.equal(h.ctx.window.UniverseGlobeDem.shells().length, 0);
});

test('approaching one body loads only that body, before band 1', async () => {
  const h = harness();
  h.ctx.maybeStartGlobeDem();
  /* Mars at x=300, vr 1.15: 80R = 92 units, band 1 at 50R = 57.5.
     Park the camera 70 units out (60.9R: inside prefetch, still
     band 0) — the DEM must already be loading/mounted. Earth
     (350 away, 80R=124) and Moon (55 away, 80R=33.6) stay unloaded. */
  h.ctx.camera.position.set(370, 0, 0);
  await h.tick();
  assert.deepEqual(h.loads, ['mars']);
  assert.deepEqual(h.mounts, ['mars']);
  assert.deepEqual([...h.ctx.window.UniverseGlobeDem.shells().map(s => s.id)], ['mars']);
  assert.deepEqual([...h.ctx.window.UniverseGlobeDem.pending().map(p => p.id)].sort(), ['earth', 'moon']);
  /* Mount settles the LOD band synchronously (root tiles build
     visible; no flash while still in band 0). */
  assert.ok(h.shellUpdates.some(u => u.id === 'mars'), 'shell.update ran at mount');
});

test('intent triggers: selected body loads while camera is far', async () => {
  const h = harness();
  h.ctx.maybeStartGlobeDem();
  h.ctx.selected = { obj: h.ctx.moonRecs[0].mesh };
  await h.tick();
  assert.deepEqual(h.loads, ['moon']);
  assert.deepEqual(h.mounts, ['moon']);
});

test('loads sequence one at a time, nearest first', async () => {
  const resolvers = new Map();
  const h = harness(id => new Promise(res => resolvers.set(id, () => res(siteDem()))));
  h.ctx.maybeStartGlobeDem();
  h.ctx.selected = { obj: h.ctx.planetRecs.mars.mesh };
  h.ctx.following = h.ctx.moonRecs[0].mesh; /* both needed at once; Mars is nearer in radii */
  h.ctx.updateGlobeDem();
  await new Promise(r => setImmediate(r));
  assert.equal(h.loads.length, 1, 'exactly one DEM load in flight');
  const first = h.loads[0];
  resolvers.get(first)();
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(h.loads.length, 2, 'next candidate starts only after the first lands');
  resolvers.get(h.loads[1])();
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.deepEqual(h.loads, ['mars', 'moon'], 'nearest first, Earth never needed');
  assert.deepEqual([...h.mounts].sort(), ['mars', 'moon']);
  assert.deepEqual([...h.ctx.window.UniverseGlobeDem.pending().map(p => p.id)], ['earth']);
});

test('failed load stays pending, backs off, then retries while needed', async () => {
  let attempts = 0;
  const h = harness(() => Promise.resolve(++attempts === 1 ? null : siteDem()));
  h.ctx.maybeStartGlobeDem();
  h.ctx.selected = { obj: h.ctx.planetRecs.mars.mesh };
  await h.tick();
  assert.equal(attempts, 1);
  assert.deepEqual(h.mounts, [], 'no shell, no fake substitute');
  const p = h.ctx.window.UniverseGlobeDem.pending().find(x => x.id === 'mars');
  assert.equal(p.attempts, 1, 'failure recorded, candidate retained');
  await h.tick(); await h.tick();
  assert.equal(attempts, 1, 'backoff: no immediate retry storm');
  await h.tick(31000);
  assert.equal(attempts, 2, 'retries after backoff while still needed');
  assert.deepEqual(h.mounts, ['mars']);
});

test('probe ensure() force-loads; aim() on pending kicks load honestly', async () => {
  const h = harness();
  h.ctx.maybeStartGlobeDem();
  const aim = h.ctx.window.UniverseGlobeDem.aim('earth', 2.5);
  assert.equal(aim.ok, false);
  assert.equal(aim.pending, true, 'aim reports pending instead of a missing shell');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.deepEqual(h.loads, ['global:earth'], 'Earth uses the global grid, loaded on demand');
  assert.deepEqual(h.mounts, ['earth']);
  assert.equal(await h.ctx.window.UniverseGlobeDem.ensure('earth'), true, 'already mounted');
  assert.equal(await h.ctx.window.UniverseGlobeDem.ensure('jupiter'), false, 'no DEM, reported not faked');
});

test('source: boot fetches nothing, prefetch exceeds band 1, bundles agree', () => {
  const app = read('app.js'), obs = read('observation-app.js'), sim = read('simulation-app.js');
  const boot = app.slice(app.indexOf('function globeDemBoot(){'), app.indexOf('function globeDemNeed(c){'));
  assert.doesNotMatch(boot, /T\.load\(|loadGlobalDem\(|globeDemMount\(/, 'boot registers only');
  const prefetch = Number(app.match(/GLOBE_DEM_PREFETCH_R=(\d+)/)[1]);
  assert.ok(prefetch > 50, 'prefetch radius beyond LOD band-1 threshold (50R)');
  /* Edited region is byte-identical in the generated Observation app;
     Simulation keeps only the stub (no globe DEM code ships there). */
  const seg = s => s.slice(s.indexOf('function globeDemMount(cfg){'), s.indexOf('function globeDemVertexProbe(s){'));
  /*162 generated bundle strips comments: mirror = same code modulo comments/blank lines*/
  const norm = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ').replace(/\s+/g, ' ').trim();
  assert.equal(norm(seg(obs)), norm(seg(app)), 'observation-app.js mirrors app.js globe DEM block');
  assert.doesNotMatch(sim, /globeDemBoot|globeDemPending/, 'no globe DEM in Simulation bundle');
  assert.match(sim, /var maybeStartGlobeDem=function\(\)\{\}/, 'Simulation stub intact');
});
