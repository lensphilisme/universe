// Destination session caches (app.js): destinationMeshes/Atmospheres/
// Relief are capped at current target + recently drawn bodies. Stale
// LRU records evict, disposing ONLY owned clones (relief geometry,
// atmosphere, close-terrain patches, detail) — never shared source
// geometry/material. The live drawn set (touched every frame) and
// in-flight relief/photo loads are never evicted. Extracts and runs
// the shipped prune/evict code from app.js against mock caches.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const start = app.indexOf('// Destination cache cap');
const end = app.indexOf('// One body-fixed orientation');
assert.ok(start > 0 && end > start, 'prune block found in app.js');
const block = app.slice(start, end);

function harness() {
  const disposed = [];
  const mkMesh = (id) => ({
    id, removed: false,
    geometry: { dispose: () => disposed.push(id + ':atmo-geo') },
    material: { uniforms: { opticalDepth: { value: { dispose: () => disposed.push(id + ':lookup') } } }, dispose: () => disposed.push(id + ':atmo-mat') },
    removeFromParent() { this.removed = true; },
  });
  const sandbox = {
    console,
    destinationMeshes: new Map(), destinationAtmospheres: new Map(),
    destinationRelief: new Map(), destinationTerrainReady: new Map(), destinationReliefAccess: new Map(), detachSharedSphereTopology: g => g,
    destinationCloseTerrain: new Map(), destinationPhotoLoads: new Map(),
    S: { view: { destinationView: { id: 'moon' } } }, destinationDetail: null, /* deep-local-65 UniverseState */
    destinationCacheCap: () => 3, destinationPruneAt: 0,
    releaseDestinationDetail() { disposed.push('detail:' + sandbox.destinationDetail.id); sandbox.destinationDetail = null; },
  };
  sandbox.addBody = (id, lastUsed, opts = {}) => {
    const mesh = { removeFromParent() { this.removed = true; } };
    sandbox.destinationMeshes.set(id, { id, mesh, lastUsed, src: { geometry: { dispose: () => disposed.push(id + ':SHARED-GEO') }, material: { dispose: () => disposed.push(id + ':SHARED-MAT') } } });
    if (opts.atmo) sandbox.destinationAtmospheres.set(id, { mesh: mkMesh(id) });
    if (opts.relief) { sandbox.destinationRelief.set(id, Promise.resolve()); sandbox.destinationTerrainReady.set(id, { geometry: { dispose: () => disposed.push(id + ':relief') } }); }
    if (opts.reliefPending) sandbox.destinationRelief.set(id, new Promise(() => {}));
    if (opts.patch) sandbox.destinationCloseTerrain.set('photo-' + id, { id, dispose: () => disposed.push(id + ':patch') });
    return mesh;
  };
  vm.createContext(sandbox);
  vm.runInContext(block, sandbox);
  return { sandbox, disposed };
}

test('stale LRU records evict down to cap; current + recent stay; only owned clones disposed', () => {
  const { sandbox, disposed } = harness();
  const now = 100000;
  sandbox.addBody('earth', now - 60000, { atmo: true, relief: true, patch: true });
  sandbox.addBody('mars', now - 50000, { relief: true });
  sandbox.addBody('venus', now - 40000, { atmo: true });
  sandbox.addBody('moon', now - 60000, { relief: true }); // current target: never evicted
  sandbox.addBody('jupiter', now - 1000); // recently drawn
  const evicted = sandbox.pruneDestinationCaches(now);
  assert.equal(evicted, 2, 'evicts down to cap=3');
  assert.deepEqual([...sandbox.destinationMeshes.keys()].sort(), ['jupiter', 'moon', 'venus']);
  assert.ok(disposed.includes('earth:relief') && disposed.includes('earth:atmo-geo') && disposed.includes('earth:lookup') && disposed.includes('earth:patch'), 'owned clones disposed: ' + disposed);
  assert.ok(disposed.includes('mars:relief'));
  assert.ok(!disposed.some(d => d.includes('SHARED')), 'shared source geometry/material never disposed');
  assert.ok(!sandbox.destinationRelief.has('earth') && !sandbox.destinationTerrainReady.has('earth'), 'relief maps cleaned for rebuild');
  assert.ok(sandbox.destinationTerrainReady.has('moon'), 'current target relief kept');
});

test('drawn set never thrashes: all-recent records survive over cap', () => {
  const { sandbox } = harness();
  const now = 100000;
  for (const id of ['earth', 'mars', 'venus', 'jupiter', 'saturn']) sandbox.addBody(id, now - 500);
  assert.equal(sandbox.pruneDestinationCaches(now), 0);
  assert.equal(sandbox.destinationMeshes.size, 5, 'over cap but all recently drawn: no eviction, no rebuild churn');
});

test('in-flight relief and photo loads block eviction of their body', () => {
  const { sandbox } = harness();
  const now = 100000;
  sandbox.addBody('earth', now - 60000, { reliefPending: true });
  sandbox.addBody('mars', now - 60000, { patch: false });
  sandbox.destinationPhotoLoads.set('photo-mars', new Promise(() => {}));
  sandbox.addBody('venus', now - 60000);
  sandbox.addBody('jupiter', now - 60000);
  sandbox.pruneDestinationCaches(now);
  assert.ok(sandbox.destinationMeshes.has('earth'), 'pending relief not evicted');
  assert.ok(sandbox.destinationMeshes.has('mars'), 'pending photo not evicted');
  assert.equal(sandbox.destinationMeshes.size, 3, 'unblocked stale bodies evicted to cap');
});

test('evicting the detail body releases the detail clone first', () => {
  const { sandbox, disposed } = harness();
  const now = 100000;
  sandbox.addBody('earth', now - 60000);
  sandbox.addBody('mars', now - 50000);
  sandbox.addBody('venus', now - 40000);
  sandbox.addBody('jupiter', now - 1000);
  sandbox.destinationDetail = { id: 'earth' };
  sandbox.pruneDestinationCaches(now);
  assert.ok(disposed.includes('detail:earth'), 'detail released before its rec is removed');
  assert.equal(sandbox.destinationDetail, null);
});
