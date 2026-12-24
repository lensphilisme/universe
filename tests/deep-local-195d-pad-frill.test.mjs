/* deep-local-195-D: owner suggestion remove pad frill (walls/cars/
 * vegetation/GSE), keep tower/essential; evict pad/site by camera
 * distance after ascent, restore before return. Local, headless. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const assets = read('lunx-assets.js');
const model = read('lunx-model.js');

function helpers() {
  const seg = assets.slice(assets.indexOf('const PAD_FRILL195D'),
    assets.indexOf('\nasync function pad('));
  const ctx = vm.createContext({});
  vm.runInContext(`
    function walk98(root,fn){const seen=new Set(),st=[root];
      while(st.length){const o=st.pop();if(!o||seen.has(o))continue;
        seen.add(o);fn(o);for(const c of o.children||[])st.push(c);}}
    function find98(root,name){let hit=null;walk98(root,o=>{if(o.name===name)hit=o;});return hit;}
  ` + seg, ctx);
  return ctx;
}

test('195-D classification: frill removed, essential/unknown kept', () => {
  const h = helpers();
  for (const n of ['env_dl_fence_0_0', 'env_dl_gate', 'env_dl_firetruck',
    'env_dl_crewvan', 'env_dl_crawler', 'env_dl_pickup', 'env_dl_forklift',
    'env_dl_bush_12', 'env_dl_tree_3', 'env_dl_horizon_pine_9',
    'env_grass_cards', 'env_scrub_patches', 'env_puddles',
    'env_dl_office', 'env_dl_sign_n', 'env_dl_cam_s', 'env_dl_flood_ne',
    'env_dl_prop_sphere', 'env_dl_helium', 'env_dl_electronics_2',
    'env_dl_cabletray_tower', 'env_dl_generator_1', 'env_terrain',
    'env_lagoon'])
    assert.ok(h.padFrillKind195d(n), n + ' is frill');
  for (const n of ['pad_apron', 'env_pad_detail', 'env_roads',
    'env_asphalt_ring', 'env_dirt', 'env_guard', 'env_dl_mast_ne',
    'env_dl_anchor_sw', 'env_dl_arrestor_farm', 'env_dl_blast_n',
    'env_dl_deluge_s', 'env_dl_delugepipe_e', 'Launch_tower',
    'Launch_platform', 'V26_Landing_zone_visual_ASSEMBLY',
    'some_unknown_future_root'])
    assert.equal(h.padFrillKind195d(n), null, n + ' kept');
});

function node(name, children = [], mesh = null) {
  const o = { name, children, parent: null, visible: true,
    removeFromParent() { if (this.parent) {
      this.parent.children = this.parent.children.filter(c => c !== this);
      this.parent = null; } } };
  for (const c of children) c.parent = o;
  if (mesh) Object.assign(o, { isMesh: true, geometry: mesh.geometry,
    material: mesh.material });
  return o;
}
const res = () => ({ disposed: 0, dispose() { this.disposed++; } });
const tex = () => Object.assign(res(), { isTexture: true });

test('195-D prune: removes frill roots, disposes exclusive only', () => {
  const h = helpers();
  const sharedTex = tex(), frillTex = tex();
  const apron = node('pad_apron', [], {
    geometry: Object.assign(res(), { index: { count: 300 },
      attributes: { position: { count: 100 } } }),
    material: { map: sharedTex } });
  const mast = node('env_dl_mast_ne', [node('lightning-mast_1', [], {
    geometry: Object.assign(res(), { index: { count: 60 },
      attributes: { position: { count: 20 } } }),
    material: { map: sharedTex } })]);
  const fence = node('env_dl_fence_0_0', [node('perimeter-fence-panel', [], {
    geometry: Object.assign(res(), { index: { count: 36 },
      attributes: { position: { count: 12 } } }),
    material: { map: sharedTex } })]);
  const car = node('env_dl_pickup', [node('pickup-body', [], {
    geometry: Object.assign(res(), { index: { count: 900 },
      attributes: { position: { count: 300 } } }),
    material: { map: frillTex } })]);
  const obj = node('pad-scene', [apron, mast, fence, car]);
  const parent = node('world', [obj]);
  const rep = h.prunePadFrill195d(obj, parent);
  assert.equal(rep.removedRoots, 2);
  assert.equal(rep.removedDraws, 2);
  assert.equal(rep.removedTris, 312);
  assert.deepEqual([...obj.children.map(c => c.name)],
    ['pad_apron', 'env_dl_mast_ne']);
  assert.equal(sharedTex.disposed, 0, 'shared texture protected');
  assert.equal(frillTex.disposed, 1, 'exclusive frill texture disposed');
  assert.equal(apron.geometry.disposed, 0);
});

test('195-D engineer defer: hidden, exclusive disposed, node kept', () => {
  const h = helpers();
  const engTex = tex();
  const eng = node('V45_Ground_flight-support_engineer_ROOT',
    [node('V45 engineer vest', [], {
      geometry: Object.assign(res(), { index: { count: 300 },
        attributes: { position: { count: 100 } } }),
      material: { map: engTex } })]);
  const tower = node('Launch_tower');
  const root = node('world', [tower, eng]);
  const rep = h.deferSiteFrill195d(root);
  assert.equal(rep.engineer, true);
  assert.equal(rep.draws, 1);
  assert.equal(eng.visible, false);
  assert.equal(eng.parent, root, 'node kept for clip binding');
  assert.equal(eng.children.length, 0, 'meshes stripped, pivots only in real tree');
  assert.equal(engTex.disposed, 1);
});

function glbRoots(kind) {
  const man = JSON.parse(read(`assets/models/${kind}/manifest.json`));
  const data = Buffer.concat(man.parts.map(p =>
    readFileSync(new URL(`../assets/models/${kind}/${p.path}`, import.meta.url))));
  const jsonLen = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + jsonLen).toString());
  return { json, roots: json.scenes[json.scene || 0].nodes
    .map(i => json.nodes[i].name) };
}

test('195-D audit: real pad GLB frill/essential root counts', () => {
  const h = helpers();
  const { roots } = glbRoots('launchpad-far1024-gpu-candidate');
  const byKind = {};
  let kept = 0;
  for (const n of roots) {
    const k = h.padFrillKind195d(n);
    if (k) byKind[k] = (byKind[k] || 0) + 1; else kept++;
  }
  assert.equal(roots.length, 774);
  assert.equal(byKind['fence-walls'], 160);
  assert.equal(byKind.vehicles, 5);
  assert.equal(byKind.gse, 24);
  assert.equal(byKind['buildings-signs'], 13);
  assert.equal(byKind.vegetation, 544);
  assert.equal(byKind.scatter, 3);
  assert.equal(kept, 23, 'apron/detail/roads/ring/dirt/guard/masts/anchors/arrestors/blast/deluge');
  const site = glbRoots('lunx-site-v60-far1024-gpu-candidate');
  const world = site.json.nodes[site.json.scenes[0].nodes[0]];
  const units = world.children.map(i => site.json.nodes[i].name);
  assert.ok(units.includes('Launch_tower') && units.includes('Launch_platform'));
  assert.ok(units.some(n => /engineer/i.test(n)));
});

test('195-D wiring: prune after layout, opt-out, distance eviction', () => {
  const install = assets.indexOf('UniverseSiteGrade.install(T,L,parent,obj,anchor)');
  const prune = assets.indexOf('L.padFrill195d=prunePadFrill195d');
  const batch = assets.indexOf('const inst=LunxModel.batchRigid');
  assert.ok(install > 0 && prune > install && batch > prune,
    'layout -> prune -> batch');
  assert.match(assets, /padfrill'\)==='1'/);
  assert.match(assets, /window\.__padFrill195d/);
  assert.match(assets, /deferSiteFrill195d\(root\)/);
  assert.match(model, /near>\(a\.culled\?4500:6000\)/);
  assert.match(model, /st\.returnSnap\)for\(const a of renderAssemblies\)/);
  assert.match(model, /near195d\?\?Infinity\)<9000/);
  assert.match(model, /scenery195d:/);
  /* Vehicle assemblies never distance-culled by the scenery rule. */
  assert.match(model, /const scenery195d=\(a\.kind==='site'\|\|a\.kind==='pad'\)/);
});
