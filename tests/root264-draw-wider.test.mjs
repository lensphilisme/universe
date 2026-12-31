/* root264: draw/wider gate iPhone risk.
 * Owner iPhone 262 died MAX-Q T+97 alt 26 km; pad draws 722,
 * wider 421.8 MiB liftoff. Local pad (Heavy, SwiftShader
 * constrained): 816 draws, vehicleLOD eligible 2442 generated 0
 * active 0 admissionHeld anticipate:critical — LOD replaced
 * batching but never generated, vehicle drew unbatched.
 * Batching A/B (?vehiclelod=0): pad-ready draws 443 vs 647,
 * savedDraws 204/opaque pass, identical ship pixels.
 * Wider: atlas+clouds+night all trigger h>25 km, each checked
 * the same stale census, night unguarded — three essential
 * loads stacked in the MAX-Q band. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const earth = readFileSync(new URL('../universe-continuous-earth.js', import.meta.url), 'utf8');
const batchSrc = readFileSync(new URL('../universe-vehicle-batch.js', import.meta.url), 'utf8');

test('constrained composes LOD + batching; forced LOD stays exclusive QA', () => {
  assert.match(app, /const batching=liveVehicle&&!_padWindow184&&batchAllowed&&\s*\(!vehicleLOD\|\|\(runtimeConstrained&&!vehicleLODForced\)\)/);
  // LOD prepare still runs before batch prepare (swaps first,
  // swapped meshes fail exact-geometry proof and draw reduced).
  const lodAt = app.indexOf('L.vehicleLOD.prepare(worldCamera');
  const batchAt = app.indexOf('L.vehicleBatch?.prepare(worldCamera');
  assert.ok(lodAt > 0 && batchAt > lodAt, 'LOD prepare precedes batch prepare');
});

test('batch frustum filtering follows sampled shadow, not renderer flag', () => {
  assert.match(app, /worldSun\.shadow\?\.intensity\?\?1\)>0/);
  assert.doesNotMatch(app, /vehicleBatch\?\.prepare\(worldCamera,!!renderer\.shadowMap\?\.enabled\)/);
});

test('batch prepare updates matrices only for candidate chains', () => {
  assert.doesNotMatch(batchSrc, /else for\(const n of matrixNodes229\)_worldMatrixNode98\(n\)/,
    'no whole-tree matrix update per frame');
  assert.match(batchSrc, /updateChain264/);
  assert.match(batchSrc, /stats\.matrixUpdated264/);
});

test('hidden group items cost no matrix updates; visible still batch exact', () => {
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  for (const file of ['lunx-model.js', 'universe-vehicle-batch.js'])
    vm.runInContext(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), sandbox);
  const scene = new T.Scene(), root = new T.Group(), booster = new T.Group();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 100);
  scene.add(root); root.add(booster); booster.name = 'V26_Booster_visual_ROOT';
  const geometry = new T.BoxGeometry(); geometry.clearGroups();
  const material = new T.MeshStandardMaterial();
  const hiddenRoot = new T.Group(); booster.add(hiddenRoot); hiddenRoot.visible = false;
  // Deep hidden subtree sharing the batch geometry: ancestors must
  // not be matrix-updated while hidden.
  let parent = hiddenRoot;
  for (let i = 0; i < 40; i++) { const g = new T.Group(); parent.add(g); parent = g; }
  const hiddenMeshes = Array.from({ length: 5 }, (_, i) => {
    const o = new T.Mesh(geometry, material); o.position.set(i, 0, -10); parent.add(o); return o;
  });
  const meshes = Array.from({ length: 5 }, (_, i) => {
    const o = new T.Mesh(geometry, material); o.position.set(i - 2, 0, -10); booster.add(o); return o;
  });
  const batch = sandbox.window.UniverseVehicleBatch.create(T, scene, root);
  try {
    batch.prepare(camera, true);
    const r = batch.report();
    assert.equal(r.instances, 5);
    assert.equal(r.savedDraws, 4);
    assert.ok(r.matrixUpdated264 < 20,
      'only visible candidate chains updated, got ' + r.matrixUpdated264);
    const inst = scene.children.find(o => o.isInstancedMesh);
    assert.ok(inst && inst.count === 5);
    batch.restore();
    assert.ok(meshes.every(o => o.visible));
    // Reveal the hidden subtree: its chain updates that frame and
    // all ten batch with correct transforms.
    hiddenRoot.visible = true; hiddenRoot.position.x = 100;
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 10);
    const xs = [];
    for (let i = 0; i < inst.count; i++) { const m = new T.Matrix4(); inst.getMatrixAt(i, m); xs.push(m.elements[12]); }
    assert.ok(xs.some(x => Math.abs(x - hiddenMeshes[4].matrixWorld.elements[12]) < 1e-6),
      'revealed hidden item batched at its world transform');
  } finally { batch.dispose(); }
});

test('Earth promotions sequenced one at a time, night guarded, priority order', () => {
  assert.match(earth, /const promo264=\{inFlight:null/);
  assert.match(earth, /gate264\('atlas',44\)/);
  assert.match(earth, /gate264\('clouds',reserve\)/);
  assert.match(earth, /gate264\('night',11\)/);
  assert.match(earth, /settle264\('atlas'\)/);
  assert.match(earth, /settle264\('clouds'\)/);
  assert.match(earth, /settle264\('night'\)/);
  assert.match(earth, /promoteAtlas\(admitH\);promoteClouds\(admitH\);admitNight\(admitH\)/);
  // Busy deferral must not consume the retry window.
  assert.match(earth, /if\(gateA264==='busy'\|\|gateA264==='census'\)return;/); /* root291 census-complete gate */
  assert.match(earth, /if\(gateC264==='busy'\|\|gateC264==='census'\)return;/);
  assert.match(earth, /if\(gateN264==='busy'\|\|gateN264==='census'\)return;/);
  // Wider gate still hard <500 inside the sequencer.
  assert.match(earth, /wider\+reserved291\+deltaMiB>=500/); /* root291 stolen-claim reserve counted */
});
console.log('root264 draw/wider: ok');
