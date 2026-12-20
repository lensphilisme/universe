import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import Tiles from '../universe-earth-tiles.js';

/* Owner phone log 2026-12-14 21:10:33Z (Build desktop-dragon-1):
 * pad -> liftoff -> eye-cycle -> dragon view ascent. At 299k
 * triangles / 197 draw calls fps collapsed to 1.2-1.9 (p95 frame
 * 848 ms), restore loading:[site] pendingAgeMs 24,209, earth tiles
 * resident 112/112 with requestsQueued 42 and loading 0, programs
 * 275. Previous session: context lost at side-booster separation.
 *
 * Root causes pinned here:
 * 1. Evict/restore churn: assembly-id demand (visible site subtree,
 *    priority 10) restored payload that sat exclusively under a
 *    culled site subtree (invisible), and the next scan re-evicted
 *    it — cache reads + image decodes + GPU re-uploads in a loop
 *    behind the ascent. Wanted-only payload now restores only for
 *    camera-target demand (>=20) or undemanded pad/preview scans,
 *    isCold no longer hides a visible assembly for culled-only
 *    payload, and restored payload cannot re-evict for 30 s.
 * 2. Tile queue starvation: residency full + requests waiting now
 *    pressure-prunes retained non-refining subtrees (sequenced,
 *    visible parent only) instead of starving for the 14 s grace.
 * 3. Restore main-thread holds: slice restore yields between
 *    batches; range-reader storage deadlines are 4 s, not stacked
 *    15 s waits. */

const geometry = (assembly, key) => ({
  attributes: { position: { array: new Float32Array([1, 2, 3]) } },
  index: null, userData: { v60StreamSource: { assembly, key } },
  boundingBox: {}, boundingSphere: { radius: 2 }, dispose() {},
});
const node = (geometry, children = []) => ({
  geometry, children,
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
});
function residencyHarness() {
  const window = {};
  vm.runInContext(readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8'),
    vm.createContext({ window, console }));
  // Route: visible site subtree + culled site dressing subtree share
  // assembly id 'site'; booster is the camera target later.
  const visibleSite = geometry('site', 'visible');
  const culledDressing = geometry('site', 'dressing');
  const booster = geometry('booster', 'b');
  const visibleRoot = node(visibleSite);
  const culledRoot = node(culledDressing);
  const boosterRoot = node(booster);
  const scope = node(null, [visibleRoot, culledRoot, boosterRoot]);
  const calls = [];
  const m = window.LunxModel.createGeometryResidency(
    scope, new Set([visibleSite, culledDressing, booster]),
    async (id, targets) => {
      calls.push(id);
      for (const g of targets.values())
        g.attributes = { position: { array: new Float32Array([1, 2, 3]) } };
      return { cachedBytes: 10 };
    }, () => true);
  return { m, calls, visibleRoot, culledRoot, boosterRoot, culledDressing };
}
const tick = () => new Promise(r => setTimeout(r, 20));

test('owner route: dragon ascent, culled site dressing evicts once and never churns', async () => {
  const h = residencyHarness();
  // Ascent scan: culled dressing root evicts; visible site demands
  // 'site' at priority 10 (visible-size, not camera target).
  for (let i = 0; i < 5; i++) {
    h.m.scan([h.culledRoot], true, new Map([['site', 10]]));
    await tick();
  }
  assert.deepEqual(h.calls, [], 'invisible wanted-only payload must not restore at priority 10');
  assert.equal(h.m.report().coldGeometries, 1);
  assert.equal(h.m.report().wantedCold, 1);
  assert.equal(h.m.report().evicted, 1, 'evicted exactly once, no churn loop');
  assert.deepEqual([...h.m.report().loading], []);
  // Visible site assembly is not hidden/gated by culled-only payload.
  assert.equal(h.m.isCold(h.visibleRoot, true), false, 'hiding path excludes culled-only payload');
  assert.equal(h.m.isCold(h.culledRoot), true, 'culled root itself still reports cold');
});

test('camera-target demand and pad scan still restore wanted payload; hysteresis blocks re-evict', async () => {
  const h = residencyHarness();
  h.m.scan([h.culledRoot], true, new Map([['site', 10]]));
  await tick();
  assert.deepEqual(h.calls, []);
  // User targets the site (priority 20): payload restores.
  h.m.scan([h.culledRoot], false, new Map([['site', 20]]));
  await tick();
  assert.deepEqual(h.calls, ['site']);
  assert.equal(h.m.report().coldGeometries, 0);
  // Immediately culled again: 30 s hysteresis prevents re-eviction.
  h.m.scan([h.culledRoot], true, new Map());
  await tick();
  assert.equal(h.m.report().coldGeometries, 0, 'restored payload cannot re-evict inside hysteresis');
  assert.equal(h.m.report().evicted, 1);
});

test('shared payload used by a visible node still restores at priority 10', async () => {
  const window = {};
  vm.runInContext(readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8'),
    vm.createContext({ window, console }));
  const shared = geometry('site', 'shared');
  const visibleRoot = node(shared), culledRoot = node(shared);
  const scope = node(null, [visibleRoot, culledRoot]);
  const calls = [];
  const m = window.LunxModel.createGeometryResidency(scope, new Set([shared]),
    async (id, targets) => {
      calls.push(id);
      for (const g of targets.values())
        g.attributes = { position: { array: new Float32Array([1, 2, 3]) } };
      return { cachedBytes: 10 };
    }, () => true);
  // Evict via a scan where every user is culled, then visible demand.
  m.scan([visibleRoot, culledRoot], true, new Map());
  assert.equal(m.report().coldGeometries, 1);
  m.scan([culledRoot], false, new Map([['site', 10]]));
  await tick();
  assert.deepEqual(calls, ['site'], 'visible shared payload is not wanted-only');
  assert.equal(m.isCold(visibleRoot), false);
});

test('tile residency pressure: full residency + waiting requests pressure-prunes', () => {
  // Owner log state: resident 112, loading 0, requestsQueued 42.
  assert.equal(Tiles.tilePressure(42, 112, 0, 112), true);
  assert.equal(Tiles.tilePressure(0, 112, 0, 112), false, 'no waiting requests, no pressure');
  assert.equal(Tiles.tilePressure(42, 100, 1, 112), false, 'slots free, normal grace');
  const src = (readFileSync(new URL('../universe-earth-tiles.js', import.meta.url), 'utf8')+readFileSync(new URL('../universe-earth-tiles-flight.js', import.meta.url), 'utf8'));
  assert.match(src, /pressure&&!n\.refining\?4:policy\.pruneTicks/,
    'pressure shortens grace only for non-refining subtrees');
  assert.match(src, /stats\.loading>=concurrency\|\|stats\.resident\+stats\.loading\+buildQueue\.length>=Math\.min\(maxResident/,
    'load attempts stop at concurrency/residency caps');
});

test('restore yields and bounded storage deadlines are wired', () => {
  const assets = readFileSync(new URL('../lunx-assets.js', import.meta.url), 'utf8');
  assert.match(assets, /sinceYield>=16\|\|performance\.now\(\)-yieldAt>12/,
    'slice restore yields between batches');
  assert.match(assets, /caches\.open\('lunx-original-chunks-v1'\),4000\)/,
    'range reader cache open deadline 4 s');
  assert.match(assets, /chunkDBOp\('readonly',os=>os\.get\(p\.sha256\),4000\)/,
    'range reader IndexedDB deadline 4 s');
  const model = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');
  assert.match(model, /productionMobile\?5000:2000/,
    'gate forced full scan at most every 5 s on mobile');
});
