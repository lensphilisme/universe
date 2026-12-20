// Surface-group cache cap (app.js surfCache): Earth exempt (launch
// state), current + two recent non-Earth groups kept, older groups
// evicted on activate with shared-resource-safe disposal (dotTex,
// skyMap, micro-detail normalMap and HYG star-bin geometry are never
// disposed; the star root leaves skyInstances). Terrain-pending
// groups are never evicted. Runs the shipped prune code from app.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const start = app.indexOf('/* Surface-group cache cap');
const end = app.indexOf('function activateSurface(cfg){');
assert.ok(start > 0 && end > start, 'surf prune block found');
/* deep-local-98: extracted block calls bounded *98 helpers; include segment. */
const helper98 = app.slice(app.indexOf('/* deep-local-98: bounded mutation'), app.indexOf('/* deep-local-89 tranche C'));
const block = helper98 + app.slice(start, end);

function harness() {
  const disposed = [];
  const tex = (name) => ({ name, dispose: () => disposed.push('tex:' + name) });
  const sandbox = {
    console, surfCache: {},
    dotTex: tex('dotTex'), skyMap: tex('skyMap'), skyInstances: new Set(),
  };
  sandbox.addGroup = (id, opts = {}) => {
    const groundTex = tex(id + '-albedo');
    const micro = tex(id + '-micro-normal');
    const starGeo = { dispose: () => disposed.push('geo:star-bin') };
    const stars = {
      userData: { isSurfStars: true }, parent: null, children: [],
      geometry: starGeo, material: { map: sandbox.skyMap, dispose: () => disposed.push('mat:stars') },
    };
    const ground = {
      userData: {}, parent: null, children: [],
      geometry: { dispose: () => disposed.push('geo:' + id + '-ground') },
      material: { map: groundTex, normalMap: micro, dispose: () => disposed.push('mat:' + id + '-ground') },
    };
    const grp = {
      userData: { terrainPending: !!opts.pending, presetGround: { map: tex(id + '-preset') } },
      children: [ground, stars], removed: false,
      removeFromParent() { this.removed = true; },
      traverse(fn) { fn(this); for (const c of this.children) { c.parent = this; fn(c); } },
    };
    stars.parent = grp; ground.parent = grp;
    sandbox.skyInstances.add(stars);
    sandbox.surfCache[id] = grp;
    return grp;
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL('../universe-state.js', import.meta.url), 'utf8'), sandbox); /* deep-local-65 S store */
  sandbox.S = sandbox.UniverseState.create();
  vm.runInContext(block, sandbox);
  return { sandbox, disposed };
}

test('keeps Earth + current + two recent; evicts older with safe disposal', () => {
  const { sandbox, disposed } = harness();
  for (const id of ['earth', 'moon', 'mars', 'venus', 'titan']) sandbox.addGroup(id);
  sandbox.surfCacheOrder = ['earth', 'moon', 'mars', 'venus', 'titan'];
  sandbox.S.view.currentSurf = { id: 'titan' };
  const evicted = sandbox.pruneSurfCache();
  assert.equal(evicted, 1, 'one over the keep-3 cap');
  assert.deepEqual(Object.keys(sandbox.surfCache).sort(), ['earth', 'mars', 'titan', 'venus']);
  assert.ok(disposed.includes('geo:moon-ground') && disposed.includes('tex:moon-albedo') && disposed.includes('tex:moon-preset'), 'owned resources disposed: ' + disposed);
  assert.ok(!disposed.includes('tex:dotTex') && !disposed.includes('tex:skyMap'), 'global textures kept');
  assert.ok(!disposed.includes('tex:moon-micro-normal'), 'shared micro-detail normal kept');
  assert.ok(!disposed.includes('geo:star-bin'), 'shared HYG bin geometry kept');
  assert.equal(sandbox.skyInstances.size, 4, 'evicted star root leaves skyInstances');
});

test('terrain-pending and current groups are never evicted', () => {
  const { sandbox } = harness();
  sandbox.addGroup('moon', { pending: true });
  sandbox.addGroup('mars'); sandbox.addGroup('venus'); sandbox.addGroup('titan'); sandbox.addGroup('europa');
  sandbox.surfCacheOrder = ['moon', 'mars', 'venus', 'titan', 'europa'];
  sandbox.S.view.currentSurf = { id: 'europa' };
  sandbox.pruneSurfCache();
  assert.ok(sandbox.surfCache.moon, 'pending terrain apply blocks eviction');
  assert.ok(sandbox.surfCache.europa, 'current surface kept');
  assert.deepEqual(Object.keys(sandbox.surfCache).sort(), ['europa', 'moon', 'titan'], 'mars+venus evicted down to cap, pending moon retained within it');
});

test('under cap is a no-op; Earth alone never counts', () => {
  const { sandbox, disposed } = harness();
  sandbox.addGroup('earth'); sandbox.addGroup('moon'); sandbox.addGroup('mars');
  sandbox.surfCacheOrder = ['earth', 'moon', 'mars'];
  sandbox.S.view.currentSurf = { id: 'mars' };
  assert.equal(sandbox.pruneSurfCache(), 0);
  assert.equal(disposed.length, 0);
});
