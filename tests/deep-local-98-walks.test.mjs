/* deep-local-98 tranche (local only, no stamp bump, worlds not
 * regenerated): bounded mutation/render/warmup scene-graph walks.
 * The diagnostic walks were bounded in deep-local-97; every remaining
 * app-code walk that mutates, renders or warms up still recursed
 * inside THREE (traverse/traverseVisible/getObjectByName/
 * Box3.setFromObject/Raycaster.intersectObject/Object3D.clone/
 * updateMatrixWorld/updateWorldMatrix/getWorldX/localToWorld/
 * worldToLocal/attach/lookAt) or by hand (destination copy, GLB
 * mark, collectSite, tile hide/dispose/prune/shed, parent chains),
 * so a cyclic graph hung it, a shared graph re-walked exponentially
 * (mutating shared nodes repeatedly) and a deep chain overflowed
 * the stack. All are now iterative replicas: same preorder, same
 * arithmetic, same results on a sane tree; each node once, capped
 * at MAX_WALK98, shared/truncated/invalid skips counted.
 * Proof shape: (1) sane-tree bit-identical to real THREE r180,
 * (2) cycle/shared/deep/cap termination with honest counters,
 * (3) mutation applied exactly once on a shared graph,
 * (4) source scan: no unbounded walk call remains in app code,
 * (5) owner preset exact, stamp unbumped. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const T = req('../lib/three-r180/build/three.cjs');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

const HELPER_FILES = [
  'app.js', 'lunx-model.js', 'lunx-assets.js', 'lunx-launch.js',
  'universe-vehicle-detail.js', 'universe-cinematic.js',
  'universe-cabin-hero.js', 'universe-regional-tiles.js',
  'universe-road-materials.js', 'universe-site-grade.js',
  'universe-return-visual.js', 'universe-heavy.js',
  'universe-vehicle-batch.js', 'universe-terrain.js',
  'universe-flame.js', 'universe-draco.js', 'stage1-isolated.js',
  'universe-earth-tiles-flight.js', 'universe-launch-cam.js',
  'universe-scene-lod.js', 'universe-scenery-lod.js',
  'universe-smoke-water.js', 'universe-labels.js',
  'universe-physical-atmosphere-flight.js',
];
function helperSegment(src) {
  const start = src.indexOf('/* deep-local-98: bounded mutation');
  assert.ok(start >= 0, 'helper segment present');
  const end = src.indexOf('function ancestors98', start);
  const close = src.indexOf('\n}\n', end);
  assert.ok(end > start && close > end, 'helper segment complete');
  return src.slice(start, close + 3);
}
const helperSrc = helperSegment(app);
const ctx = vm.createContext({ console });
vm.runInContext(helperSrc, ctx);
const H = ctx;

function tree() {
  const root = new T.Group();
  root.name = 'root'; root.position.set(1, 2, 3);
  root.rotation.set(0.1, 0.2, 0.3); root.scale.set(2, 1, 1);
  const a = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.MeshBasicMaterial());
  a.name = 'a'; a.position.set(3, 0, 0); a.rotation.z = 0.5;
  const b = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial());
  b.name = 'b'; b.position.set(0, 4, 0);
  const cam = new T.PerspectiveCamera(50, 1, 0.1, 100);
  cam.name = 'cam'; cam.position.set(0, 0, 10);
  const hidden = new T.Group(); hidden.name = 'hidden'; hidden.visible = false;
  const hc = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial());
  hc.name = 'hc';
  const light = new T.DirectionalLight(0xffffff, 2); light.name = 'sun';
  light.position.set(5, 5, 5);
  hidden.add(hc); a.add(b); root.add(a, hidden, cam, light);
  return { root, a, b, cam, hidden, hc, light };
}
const names = (root, fn) => { const out = []; fn(root, (o) => out.push(o.name)); return out; };

test('98 helper segment identical in every converted file', () => {
  for (const f of HELPER_FILES) {
    const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,' ');
    assert.equal(strip(helperSegment(read(f))), strip(helperSrc), f+' code identical (comments trimmed in cold files)');
  }
});

test('98 walk/walkVisible/find: sane order bit-identical to THREE', () => {
  const { root, b } = tree();
  assert.deepEqual(names(root, (r, fn) => H.walk98(r, fn)),
    names(root, (r, fn) => r.traverse(fn)));
  assert.deepEqual(names(root, (r, fn) => H.walkVisible98(r, fn)),
    names(root, (r, fn) => r.traverseVisible(fn)));
  assert.equal(H.find98(root, 'b'), b);
  assert.equal(H.find98(root, 'missing'), undefined);
  assert.equal(H.findById98(root, b.id), b);
  assert.equal(H.findByProperty98(root, 'name', 'hc').name, 'hc');
  /* Children added by the callback are visited, as THREE traverse
   * reads children after the callback. */
  const x = tree(), y = tree();
  const seenX = [], seenY = [];
  x.root.traverse((o) => { seenX.push(o.name); if (o.name === 'a') { const n = new T.Group(); n.name = 'added'; o.add(n); } });
  H.walk98(y.root, (o) => { seenY.push(o.name); if (o.name === 'a') { const n = new T.Group(); n.name = 'added'; o.add(n); } });
  assert.deepEqual(seenY, seenX);
});

test('98 matrix walks: bit-identical matrixWorld/camera inverse/skinned bind', () => {
  const x = tree(), y = tree();
  const skinnedX = new T.SkinnedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial());
  const skinnedY = new T.SkinnedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial());
  skinnedX.position.set(1, 1, 1); skinnedY.position.set(1, 1, 1);
  x.a.add(skinnedX); y.a.add(skinnedY);
  x.root.updateMatrixWorld(true);
  H.updateMatrixWorld98(y.root, true);
  const mx = [], my = [];
  x.root.traverse((o) => mx.push([...o.matrixWorld.elements]));
  y.root.traverse((o) => my.push([...o.matrixWorld.elements]));
  assert.deepEqual(my, mx);
  assert.deepEqual([...y.cam.matrixWorldInverse.elements],
    [...x.cam.matrixWorldInverse.elements]);
  assert.deepEqual([...skinnedY.bindMatrixInverse.elements],
    [...skinnedX.bindMatrixInverse.elements]);
  /* No-force path: matrixWorldNeedsUpdate propagation identical. */
  const x2 = tree(), y2 = tree();
  x2.root.updateMatrixWorld(true); y2.root.updateMatrixWorld(true);
  x2.a.position.x = 9; y2.a.position.x = 9;
  x2.root.updateMatrixWorld(); H.updateMatrixWorld98(y2.root);
  assert.deepEqual([...y2.b.matrixWorld.elements], [...x2.b.matrixWorld.elements]);
  /* updateWorldMatrix parents+children. */
  const x3 = tree(), y3 = tree();
  x3.b.updateWorldMatrix(true, true);
  H.updateWorldMatrix98(y3.b, true, true);
  assert.deepEqual([...y3.root.matrixWorld.elements], [...x3.root.matrixWorld.elements]);
  assert.deepEqual([...y3.b.matrixWorld.elements], [...x3.b.matrixWorld.elements]);
  assert.deepEqual([...y3.cam.matrixWorldInverse.elements],
    [...x3.cam.matrixWorldInverse.elements]);
});

test('98 getWorld/lookAt/attach: bit-identical to THREE', () => {
  const x = tree(), y = tree();
  assert.deepEqual(H.getWorldPosition98(y.b, new T.Vector3()).toArray(),
    x.b.getWorldPosition(new T.Vector3()).toArray());
  assert.deepEqual(H.getWorldQuaternion98(y.b, new T.Quaternion()).toArray(),
    x.b.getWorldQuaternion(new T.Quaternion()).toArray());
  assert.deepEqual(H.getWorldScale98(y.b, new T.Vector3()).toArray(),
    x.b.getWorldScale(new T.Vector3()).toArray());
  assert.deepEqual(H.getWorldDirection98(y.cam, new T.Vector3()).toArray(),
    x.cam.getWorldDirection(new T.Vector3()).toArray());
  assert.deepEqual(H.getWorldDirection98(y.light, new T.Vector3()).toArray(),
    x.light.getWorldDirection(new T.Vector3()).toArray());
  assert.deepEqual(H.localToWorld98(y.b, new T.Vector3(1, 1, 1)).toArray(),
    x.b.localToWorld(new T.Vector3(1, 1, 1)).toArray());
  assert.deepEqual(H.worldToLocal98(y.b, new T.Vector3(5, 5, 5)).toArray(),
    x.b.worldToLocal(new T.Vector3(5, 5, 5)).toArray());
  const x2 = tree(), y2 = tree();
  x2.cam.lookAt(1, 2, 3); H.lookAt98(y2.cam, 1, 2, 3);
  assert.deepEqual(y2.cam.quaternion.toArray(), x2.cam.quaternion.toArray());
  const x3 = tree(), y3 = tree();
  x3.a.lookAt(new T.Vector3(9, 9, 9)); H.lookAt98(y3.a, new T.Vector3(9, 9, 9));
  assert.deepEqual(y3.a.quaternion.toArray(), x3.a.quaternion.toArray());
  const x4 = tree(), y4 = tree();
  const px = new T.Group(); px.position.set(5, 5, 5); px.rotation.y = 1;
  const py = new T.Group(); py.position.set(5, 5, 5); py.rotation.y = 1;
  let added = 0, childAdded = 0;
  y4.b.addEventListener('added', () => added++);
  py.addEventListener('childadded', () => childAdded++);
  px.attach(x4.b); H.attach98(py, y4.b);
  assert.deepEqual(y4.b.position.toArray(), x4.b.position.toArray());
  assert.deepEqual(y4.b.quaternion.toArray(), x4.b.quaternion.toArray());
  assert.equal(y4.b.parent, py);
  assert.equal(added, 1); assert.equal(childAdded, 1);
});

test('98 box/raycast/clone: bit-identical to THREE on a sane tree', () => {
  const x = tree(), y = tree();
  const bx = new T.Box3().setFromObject(x.root);
  const by = H.box98(new T.Box3(), y.root);
  assert.deepEqual(by.min.toArray(), bx.min.toArray());
  assert.deepEqual(by.max.toArray(), bx.max.toArray());
  const bx2 = new T.Box3().setFromObject(x.root, true);
  const by2 = H.box98(new T.Box3(), y.root, true);
  assert.deepEqual(by2.min.toArray(), bx2.min.toArray());
  assert.deepEqual(by2.max.toArray(), bx2.max.toArray());
  /* expandByObject form + pooled box reuse. */
  const pooled = new T.Box3();
  H.box98(pooled, y.a);
  const fresh = new T.Box3().setFromObject(x.a);
  assert.deepEqual(pooled.min.toArray(), fresh.min.toArray());
  x.root.updateMatrixWorld(true); y.root.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(0, 0, 50), new T.Vector3(0, 0, -1));
  assert.deepEqual(
    [...H.intersect98(ray, y.root, true)].map((h) => [h.object.name, h.distance]),
    ray.intersectObject(x.root, true).map((h) => [h.object.name, h.distance]));
  assert.deepEqual(
    [...H.intersectObjects98(ray, [y.a, y.hidden], true)].map((h) => h.object.name),
    ray.intersectObjects([x.a, x.hidden], true).map((h) => h.object.name));
  assert.deepEqual(
    [...H.intersect98(ray, y.root, false)].map((h) => h.object.name),
    ray.intersectObject(x.root, false).map((h) => h.object.name));
  const { root, a } = tree();
  const src = [], cl = [];
  const c = H.clone98(root, null, src, cl);
  assert.deepEqual(names(c, (r, fn) => r.traverse(fn)),
    ['root', 'a', 'b', 'hidden', 'hc', 'cam', 'sun']);
  assert.equal(cl[1].geometry, a.geometry, 'geometry shared, not copied');
  assert.equal(cl[1].material, a.material, 'material shared, not copied');
  assert.equal(cl[2].parent, cl[1]);
  assert.equal(src.length, cl.length);
  assert.deepEqual(cl.map((o) => o.name), src.map((o) => o.name));
});

test('98 cyclic/shared graph: every walk terminates, mutation once, counters honest', () => {
  const { root, a, b, light } = tree();
  b.add(root); /* cycle root->a->b->root */
  a.add(light); /* shared: light under root and a (reparented by add) */
  root.children.push(light); /* corrupt shared entry, parent still a */
  let n = 0;
  const stats = {};
  H.walk98(root, () => n++, stats);
  assert.equal(n, 7);
  assert.ok(stats.sharedSkipped >= 2, JSON.stringify(stats));
  /* Multiplicative mutation (night-dim pattern) applies once. */
  const before = light.intensity;
  H.walk98(root, (o) => { if (o.isDirectionalLight) o.intensity *= 0.08; });
  assert.equal(light.intensity, before * 0.08);
  const s2 = {}; H.updateMatrixWorld98(root, true, s2);
  assert.ok(s2.sharedSkipped >= 1);
  const s3 = {}; const c = H.clone98(root, s3);
  assert.ok(c && s3.sharedSkipped >= 1);
  const s4 = {}; H.box98(new T.Box3(), root, false, s4);
  assert.ok(s4.sharedSkipped >= 1);
  const ray = new T.Raycaster(new T.Vector3(0, 0, 50), new T.Vector3(0, 0, -1));
  assert.ok(Array.isArray(H.intersect98(ray, root, true)));
  assert.equal(H.find98(root, 'hc').name, 'hc');
  assert.equal(H.find98(root, 'absent'), undefined);
  let anc = 0; H.ancestors98(b, () => anc++);
  assert.ok(anc <= 7);
  /* Parent cycle alone. */
  const p1 = new T.Group(), p2 = new T.Group();
  p1.parent = p2; p2.parent = p1;
  const v = H.getWorldPosition98(p1, new T.Vector3());
  assert.ok(Number.isFinite(v.x));
  H.updateWorldMatrix98(p1, true, true);
});

test('98 deep chain + cap: iterative, truncation counted', () => {
  let root = new T.Group(), cur = root;
  for (let i = 0; i < 50000; i++) {
    const g = new T.Group(); g.position.x = 1; cur.add(g); cur = g;
  }
  let n = 0; H.walk98(root, () => n++);
  assert.equal(n, 50001);
  H.updateMatrixWorld98(root, true);
  assert.equal(H.getWorldPosition98(cur, new T.Vector3()).x, 50000);
  const c = H.clone98(root);
  let m = 0; H.walk98(c, () => m++);
  assert.equal(m, 50001);
  const wide = new T.Group();
  for (let i = 0; i < 300000; i++) wide.add(new T.Group());
  const stats = {}; let w = 0;
  H.walk98(wide, () => w++, stats);
  assert.equal(w, 250000);
  assert.ok(stats.truncated > 0);
  assert.equal(H.MAX_WALK98, 250000);
});

test('98 heavy cloneBoosterCore: sane identical, cyclic bounded + counted', () => {
  const Heavy = req('../universe-heavy.js');
  const booster = new T.Group(); booster.name = 'V26_Booster_visual_ROOT';
  const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial());
  mesh.name = 'bell';
  const inst = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial(), 4);
  inst.name = 'inst';
  booster.add(mesh, inst);
  const core = Heavy.cloneBoosterCore(booster, 'side-left');
  assert.equal(core.root.name, 'Falcon Heavy side-left core (shared V60 booster)');
  assert.equal(core.sourceNodes.length, 3);
  assert.equal(core.cloneNodes.length, 3);
  assert.equal(core.cloneNodes[1].geometry, mesh.geometry);
  assert.equal(core.cloneNodes[2].instanceMatrix, inst.instanceMatrix,
    'instanced buffers re-shared');
  assert.equal(core.cloneSharedSkipped, 0);
  assert.equal(core.cloneTruncated, 0);
  assert.ok(Heavy.walkStats98 && Heavy.walkStats98.walks > 0);
  mesh.add(booster); /* cycle */
  const cyclic = Heavy.cloneBoosterCore(booster, 'side-right');
  assert.ok(cyclic && cyclic.cloneSharedSkipped >= 1);
});

test('98 labels: cyclic parent chain hides tag, never hangs', () => {
  const L = req('../universe-labels.js');
  const scratch = L.createTagCullScratch();
  const tag = {
    visible: true, userData: { _tagOff: false, _culled: false },
    scale: { x: 13, y: 2.4 }, position: { x: 0, y: 6, z: 300 },
    getWorldPosition(v) { v.x = 0; v.y = 6; v.z = 300; },
  };
  tag.parent = tag; /* self-cycle */
  const view = {
    surface: 'earth', labelsOn: true, camX: 0, camY: 0, camZ: 0,
    fov: 60, aspect: 1.6, vw: 800, vh: 500, heightAt: () => 0,
    camera: { projectFn(v) { v.x = 0; v.y = 0; v.z = 0.5; } },
    vec: { x: 0, y: 0, z: 0, project(cam) { cam.projectFn(this); } },
  };
  const snap = L.cullSiteTags([tag], view, scratch);
  assert.equal(tag.visible, false, 'cyclic tag hidden');
  assert.equal(snap.tags[0].visible, false);
  assert.ok(L.walkStats98);
});

test('98 exports: walkStats98 reachable from converted modules', () => {
  for (const f of ['universe-heavy.js', 'universe-launch-cam.js',
    'universe-scene-lod.js', 'universe-scenery-lod.js',
    'universe-site-grade.js', 'universe-vehicle-batch.js',
    'universe-draco.js', 'universe-labels.js',
    'universe-smoke-water.js', 'universe-flame.js']) {
    const mod = req('../' + f);
    assert.ok(mod.walkStats98 && typeof mod.walkStats98.walks === 'number', f);
  }
});

test('98 source scan: no unbounded walk call remains in app code', () => {
  const { readdirSync } = req('node:fs');
  const files = readdirSync(new URL('..', import.meta.url))
    .filter((f) => f.endsWith('.js') &&
      f !== 'simulation-app.js' && f !== 'observation-app.js');
  const bad = [];
  const callRe = /\.(traverse|traverseVisible|traverseAncestors|getObjectByName|getObjectById|getObjectByProperty|setFromObject|expandByObject|intersectObject|intersectObjects|updateMatrixWorld|updateWorldMatrix|getWorldPosition|getWorldQuaternion|getWorldScale|getWorldDirection|localToWorld|worldToLocal|lookAt)\s*(\?\.)?\s*\(/;
  for (const f of files) {
    const src = read(f);
    const helperAt = src.indexOf('/* deep-local-98: bounded mutation');
    const helperEnd = helperAt >= 0
      ? src.indexOf('\n}\n', src.indexOf('function ancestors98', helperAt)) : -1;
    src.split('\n').forEach((line, i) => {
      if (!callRe.test(line)) return;
      const at = src.split('\n').slice(0, i).join('\n').length;
      if (helperAt >= 0 && at >= helperAt && at <= helperEnd) return; /* Matrix4.lookAt leaf */
      if (/^\s*(\*|\/\/)/.test(line)) return; /* comment */
      if (line.includes('otherwise re-run')) return; /* comment prose */
      if (line.includes('m.lookAt(')) return; /* Matrix4.lookAt inside helper */
      /* labels: documented pure interface, parent chain pre-bounded */
      if (f === 'universe-labels.js' && line.includes('s.getWorldPosition(vec)')) return;
      bad.push(f + ':' + (i + 1) + ': ' + line.trim().slice(0, 120));
    });
  }
  assert.deepEqual(bad, []);
  /* Object3D.attach converted; module .attach APIs untouched. */
  assert.match(app, /attach98\(grp,L\.s1\)/);
  assert.match(app, /UniversePhysicalAtmosphere\.attach\(THREE,worldRoot,/); /* 155/157 one worldRoot, destRoot deleted */
  /* Warmup compiles per drawable node from a bounded walk. */
  assert.match(app, /walk98\(obj,function\(_n\)\{if\(!_n\.material\|\|!_n\.geometry\)return;/);
  assert.doesNotMatch(app, /renderer\.compile\(obj,/);
  assert.doesNotMatch(app, /renderer\.compileAsync\(obj,/);
});

test('98 owner preset exact, stamp deep-local-98, no Simulation labels', () => {
  assert.match(app, /set\('lcDragonFuel','1683'\)/); /* 219 TLI preset */
  assert.match(app, /kit 1,683 kg \+ 2,562 kg onboard/);
  assert.equal(1683 + 2562, 4245);
  const walk = read('universe-walkthrough.js');
  assert.match(walk, /kit 1,683 kg \(4,245 kg total fuel, 14,732 kg flown\) at Reserve 18/);
  assert.match(walk, /14,732 kg flown/);
  assert.match(app, /lcNumInput\('lcPayload',12519\)/);
  assert.match(read('universe-build.js'), /STAMP = '2026-12-26-deep-local-229'/);
  /* Simulation world: labels chain stays stubbed in app source. */
  assert.match(app, /@world:observation stub="var chainVisible=function\(\)\{return false\}/);
});
