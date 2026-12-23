// Surface render-pass traversal pruning — universe-surface-passes.js.
// Proves: each pass hides only roots that cannot contribute to it,
// contributors (drawables + lights on the pass layer) stay visible,
// exact previous visibility is restored (including already-hidden
// roots), guards fail open, and visited-node counts collapse for
// the atmosphere/celestial passes on a pad-shaped mock tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../universe-surface-passes.js', import.meta.url), 'utf8');
const sandbox = { console };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const P = sandbox.UniverseSurfacePasses;
assert.ok(P, 'module attaches UniverseSurfacePasses');

let seq = 0;
function node(name, opts = {}) {
  const o = {
    name, type: opts.type || 'Group', visible: opts.visible !== false,
    layers: { mask: opts.mask ?? 1 }, children: [], parent: null,
    isMesh: !!opts.mesh, isLight: !!opts.light, isSprite: !!opts.sprite,
    isPoints: !!opts.points, matrixAutoUpdate: opts.matrixAuto !== false,
    castShadow: !!opts.castShadow,
  };
  o.add = (...kids) => { for (const k of kids) { k.parent = o; o.children.push(k); } return o; };
  return o;
}
function bulk(name, n, opts = {}) {
  const root = node(name, opts);
  for (let i = 0; i < n; i++) root.add(node(name + '-' + i, { mesh: true }));
  return root;
}
// Pad-shaped tree: group (lights, ground, pad bulk, vehicle bulk,
// dome/stars/halo layer 2, globeSun layer 1, atmosphere layer 2)
// + borrowed sun/moon subtrees (layer 1) as scene children.
function fixture() {
  const dome = node('dome', { mesh: true, mask: 4 });
  const stars = node('stars', { mask: 4 }).add(
    node('bin0', { points: true, mask: 4 }), node('milkyway', { mesh: true, mask: 4 }));
  const halo = node('halo', { sprite: true, mask: 4 });
  const atmoMesh = node('atmosphere', { mesh: true, mask: 4 });
  const globeSun = node('globeSun', { light: true, mask: 2 });
  const hemi = node('hemi', { light: true });
  const dl = node('sunLight', { light: true, castShadow: true });
  const ground = node('ground', { mesh: true });
  const pad = bulk('pad', 800);
  const vehicle = bulk('vehicle', 600);
  const hiddenProp = bulk('synthetic', 50, { visible: false });
  const group = node('earthGroup').add(hemi, dl, ground, pad, vehicle, hiddenProp, stars, dome, globeSun, halo, atmoMesh);
  const sun = node('sun', { mesh: true, mask: 2 }).add(node('sunChild', { mesh: true, mask: 2 }));
  const moon = node('moon', { mesh: true, mask: 2 });
  const scene = node('scene', { type: 'Scene' }).add(group, sun, moon);
  const ctx = {
    scene, group,
    sky: { dome, stars, sunHalo: halo, globeSun },
    atmosphereMesh: atmoMesh, borrowed: [sun, moon],
  };
  return { ctx, scene, group, dome, stars, halo, atmoMesh, globeSun, hemi, dl, pad, vehicle, hiddenProp, sun, moon };
}
function visibleContributors(root, bit) {
  const out = [];
  (function walk(o, visAnc) {
    const vis = visAnc && o.visible !== false;
    if (vis && (o.layers.mask & bit) && (o.isMesh || o.isPoints || o.isSprite || o.isLight)) out.push(o.name);
    if (o.visible === false) return;
    o.children.forEach(k => walk(k, vis));
  })(root, true);
  return out.sort();
}

test('atmosphere prune visits only layer-2 contributors, restores exactly', () => {
  const f = fixture();
  const before = P.visitedCount(f.scene);
  const contributors = visibleContributors(f.scene, 4);
  const p = P.prune('atmosphere', f.ctx);
  assert.ok(p.hidden > 0);
  assert.deepEqual(visibleContributors(f.scene, 4), contributors, 'same layer-2 contributors');
  assert.deepEqual(contributors, ['atmosphere', 'bin0', 'dome', 'halo', 'milkyway']);
  const after = P.visitedCount(f.scene);
  assert.ok(after < 30, `visited ${before} -> ${after}`);
  assert.equal(f.pad.visible, false);
  assert.equal(f.sun.visible, false);
  p.restore();
  assert.equal(P.visitedCount(f.scene), before);
  assert.equal(f.pad.visible, true);
  assert.equal(f.hiddenProp.visible, false, 'already-hidden root untouched');
  p.restore(); // idempotent
  assert.equal(f.pad.visible, true);
});

test('celestial prune keeps borrowed globes and globeSun lit, hides group bulk', () => {
  const f = fixture();
  const before = P.visitedCount(f.scene);
  const contributors = visibleContributors(f.scene, 2);
  const p = P.prune('celestial', f.ctx);
  assert.deepEqual(visibleContributors(f.scene, 2), contributors);
  assert.deepEqual(contributors, ['globeSun', 'moon', 'sun', 'sunChild']);
  assert.ok(P.visitedCount(f.scene) < 40, `visited ${before} -> ${P.visitedCount(f.scene)}`);
  assert.equal(f.dome.visible, false, 'layer-2 dome not a celestial contributor');
  p.restore();
  assert.equal(P.visitedCount(f.scene), before);
});

test('surface prune hides only non-layer-0 roots, keeps every surface light/drawable', () => {
  const f = fixture();
  const contributors = visibleContributors(f.scene, 1);
  const p = P.prune('surface', f.ctx);
  assert.deepEqual(visibleContributors(f.scene, 1), contributors);
  assert.ok(contributors.includes('hemi') && contributors.includes('sunLight'));
  assert.equal(f.sun.visible, false);
  assert.equal(f.dome.visible, false);
  assert.equal(f.globeSun.visible, false);
  assert.equal(f.pad.visible, true);
  p.restore();
  assert.equal(f.sun.visible, true);
});

test('guards fail open: no group, group not in scene, missing sky roots', () => {
  const f = fixture();
  assert.equal(P.hideList('atmosphere', { scene: f.scene }).length, 0);
  const stray = node('stray');
  assert.equal(P.hideList('atmosphere', { ...f.ctx, group: stray }).length, 0);
  assert.equal(P.hideList('atmosphere', { ...f.ctx, sky: {}, atmosphereMesh: null }).length, 0);
  assert.equal(P.hideList('celestial', { ...f.ctx, sky: { dome: f.dome } }).length, 0);
  const wrongMask = { ...f.ctx, sky: { ...f.ctx.sky, globeSun: node('x', { light: true, mask: 1 }) } };
  assert.equal(P.hideList('celestial', wrongMask).length, 0);
});

test('unlisted direct layer roots are never hidden; layer-0 gainers stay in surface pass', () => {
  const f = fixture();
  const extraAtmo = node('extraAtmo', { mesh: true, mask: 4 });
  const extraCel = node('extraCel', { mesh: true, mask: 2 });
  f.group.add(extraAtmo, extraCel);
  let p = P.prune('atmosphere', f.ctx);
  assert.equal(extraAtmo.visible, true);
  p.restore();
  p = P.prune('celestial', f.ctx);
  assert.equal(extraCel.visible, true);
  p.restore();
  f.dome.layers.mask = 5; // gained layer 0: now a surface contributor
  p = P.prune('surface', f.ctx);
  assert.equal(f.dome.visible, true);
  p.restore();
});

test('report censuses layers and simulates visited before/after without leaving state', () => {
  const f = fixture();
  const r = P.report({ ...f.ctx, lastStats: { passes: [] } });
  assert.ok(r.total.nodes > 1400);
  assert.equal(r.total.lights[1], 2);
  assert.equal(r.total.lights[2], 1);
  assert.equal(r.passes.atmosphere.visitedBefore, r.passes.celestial.visitedBefore);
  assert.ok(r.passes.atmosphere.visitedAfter < r.passes.atmosphere.visitedBefore / 20);
  assert.ok(r.passes.celestial.visitedAfter < r.passes.celestial.visitedBefore / 20);
  assert.ok(r.passes.surface.visitedAfter < r.passes.surface.visitedBefore);
  assert.ok(r.layered.every(e => /earthGroup|sun|moon/.test(e.path)));
  assert.equal(f.pad.visible, true, 'report leaves visibility untouched');
  assert.equal(f.sun.visible, true);
});

test('app wiring: module loaded, diagnostic exposed, ctx built from live roots', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../tools/shell.html', import.meta.url), 'utf8');
  assert.match(html, /<script defer src="universe-surface-passes\.js\?v=[^"]+"><\/script>/);
  assert.match(app, /window\.UniverseSurfacePassReport=function\(\)/);
  assert.match(app, /function surfacePassCtx\(\)/);
  // Polish5: scratch ctx refilled in place; roots still read fresh.
  assert.match(app, /ctx\.atmosphereMesh=\(S\.flight\.launchActive\?lcSurf\(\)\?\.continuous\?\.atmosphere\?\.mesh:null\)\|\|null;/); /* deep-local-65 */
  // Pruning is wired only into the 3-pass path: passCtx is null on
  // the single-pass path, set before the atmosphere pass, and every
  // draw restores visibility in its finally.
  assert.match(app, /let passCtx=null;/);
  assert.match(app, /if\(window\.UniverseSurfacePasses\)passCtx=surfacePassCtx\(\);/);
  assert.match(app, /pruned=passCtx\?UniverseSurfacePasses\.prune\(name,passCtx,_pruneScratch\):null/); /* deep-local-96 pooled handle */
  assert.match(app, /if\(!vehicleLOD\)L\?\.vehicleLOD\?\.restore\(\);L\?\.vehicleBatch\?\.restore\(\);pruned\?\.restore\(\);/);
  assert.match(app, /prunedRoots:pruned\?pruned\.hidden:0/);
  // Layer order, clear behaviour and pass sequence unchanged.
  assert.match(app, /renderer\.autoClear=true;worldCamera\.layers\.set\(2\);try\{draw\('atmosphere'\);\}catch/); /* 157 */
  assert.match(app, /worldCamera\.layers\.set\(1\);try\{draw\('celestial'\);\}catch/); /* 157 */
  assert.match(app, /worldCamera\.layers\.set\(0\);draw\('surface'\);/); /* 157 */
  // One matrix update for the three passes, restored in finally.
  assert.match(app, /updateMatrixWorld98\(worldScene\);worldScene\.matrixWorldAutoUpdate=false;/); /* 157 one scene, deep-local-98 bounded */
  assert.match(app, /\}finally\{worldScene\.matrixWorldAutoUpdate=autoM;/); /* 157 */
});
