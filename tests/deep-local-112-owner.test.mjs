import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');
const Cont = require('../universe-continuous-earth.js');

/* ---- fake THREE-ish scene graph ---- */
class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(s) { return this.set(s, s, s); }
  clone() { return new Vec(this.x, this.y, this.z); }
  copy(v) { return this.set(v.x, v.y, v.z); }
  toArray() { return [this.x, this.y, this.z]; }
  fromArray(a) { return this.set(a[0], a[1], a[2]); }
}
class Quat {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  identity() { this.x = this.y = this.z = 0; this.w = 1; return this; }
  clone() { return new Quat(this.x, this.y, this.z, this.w); }
  copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  toArray() { return [this.x, this.y, this.z, this.w]; }
  fromArray(a) { this.x = a[0]; this.y = a[1]; this.z = a[2]; this.w = a[3]; return this; }
  multiply() { return this; }
  setFromRotationMatrix() { return this; }
}
class Obj {
  constructor(name = '') {
    this.name = name; this.children = []; this.parent = null; this.visible = true;
    this.position = new Vec(); this.quaternion = new Quat(); this.scale = new Vec(1, 1, 1);
    this.layers = { mask: 1, set(n) { this.mask = 1 << n; } };
    this.renderOrder = 0; this.matrixAutoUpdate = true; this.frustumCulled = true;
  }
  add(c) { if (c.parent) c.parent.children = c.parent.children.filter(x => x !== c); c.parent = this; this.children.push(c); return this; }
  updateMatrix() { this.matrixUpdates = (this.matrixUpdates || 0) + 1; }
}
const THREE = { Group: Obj, Vector3: Vec, Quaternion: Quat, Matrix4: class { makeBasis() { return this; } } };

/* Extract a top-level function declaration from app.js by brace
 * matching (string/comment aware) so the behaviour under test is
 * the shipped code, not a copy. */
function extractFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' present in app.js');
  let i = src.indexOf('{', start), depth = 0, state = null;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (state === 'line') { if (c === '\n') state = null; continue; }
    if (state === 'block') { if (c === '*' && n === '/') { state = null; i++; } continue; }
    if (state) { if (c === '\\') i++; else if (c === state) state = null; continue; }
    if (c === '/' && n === '/') { state = 'line'; i++; continue; }
    if (c === '/' && n === '*') { state = 'block'; i++; continue; }
    if (c === "'" || c === '"' || c === '`') { state = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error('unbalanced ' + name);
}

function holderHarness() {
  const home = new Obj('surf-earth'), destRoot = new Obj('destRoot');
  const surf = new Obj('tiles'), clouds = new Obj('clouds'), atmoMesh = new Obj('atmo');
  clouds.material = { alphaMap: { image: {} } };
  // Distinct pre-borrow state on every kid: borrow/return must
  // restore each field exactly, scale included.
  surf.position.set(1, 2, 3); surf.quaternion.set?.(0, 0, 0, 1);
  surf.quaternion.x = .1; surf.scale.set(2, 2, 2); surf.layers.mask = 4;
  surf.renderOrder = 5; surf.matrixAutoUpdate = false; surf.frustumCulled = false;
  clouds.position.set(4, 5, 6); clouds.scale.set(3, 3, 3); clouds.layers.mask = 2; clouds.renderOrder = 3;
  atmoMesh.position.set(7, 8, 9); atmoMesh.scale.set(.001, .001, .001);
  atmoMesh.layers.mask = 4; atmoMesh.renderOrder = -100; atmoMesh.visible = true;
  home.add(surf); home.add(clouds); home.add(atmoMesh);
  const holderCalls = [];
  const cont = {
    ready: true, clouds, _destCloudMs0: 123,
    tiles: { parent: surf, setHolderActive: v => holderCalls.push(v) },
    atmosphere: { mesh: atmoMesh, occluded: [], setGroundOccluded(v) { this.occluded.push(v); } },
  };
  const destAtmoMesh = new Obj('dest-atmo'); destAtmoMesh.visible = true;
  const destinationAtmospheres = new Map([['earth', { mesh: destAtmoMesh }]]);
  const holderDecl = app.match(/var earthTileHolder=\{[^;]*\};/)[0];
  const code = [
    holderDecl,
    extractFn(app, 'earthHolderEligible'),
    extractFn(app, 'borrowEarthTileHolder'),
    extractFn(app, 'returnEarthTileHolder'),
    'return {earthTileHolder, earthHolderEligible, borrowEarthTileHolder, returnEarthTileHolder};',
  ].join('\n');
  const api = new Function('THREE', 'isSimulationEntry', 'surfCache', 'ensureDestinationScene',
    'destRoot', 'UniverseContinuousEarth', 'destinationAtmospheres', code)(
    THREE, () => true, { earth: home }, () => {}, destRoot, Cont, destinationAtmospheres);
  return { ...api, home, destRoot, surf, clouds, atmoMesh, cont, destAtmoMesh, holderCalls };
}

test('112 borrow/return restores exact kid state, dest atmosphere, shed gate', () => {
  const h = holderHarness();
  const before = Cont.saveHolderState([h.surf, h.clouds, h.atmoMesh]);
  assert.equal(h.borrowEarthTileHolder(h.cont), true);
  const holder = h.earthTileHolder;
  assert.equal(holder.active, true);
  for (const kid of [h.surf, h.clouds, h.atmoMesh]) {
    assert.equal(kid.parent, holder.group);
    assert.deepEqual(kid.scale.toArray(), [1, 1, 1], 'holder metre scale');
  }
  assert.equal(holder.group.parent, h.destRoot);
  assert.equal(h.surf.visible, true);
  assert.equal(h.clouds.visible, true);
  assert.equal(h.atmoMesh.visible, true);
  assert.equal(h.atmoMesh.layers.mask, 1, 'atmosphere on destination layer 0');
  assert.equal(h.destAtmoMesh.visible, false, 'stale destination atmosphere hidden, no double draw');
  assert.deepEqual(h.holderCalls, [true], 'tile sheds gated at borrow');
  // Simulate a flight in the holder: partition modes + atmosphere
  // rescale + cloud advection mutate kid state.
  h.atmoMesh.scale.set(42, 42, 42);
  h.clouds.position.set(9, 9, 9); h.clouds.visible = false;
  h.surf.visible = false; h.atmoMesh.visible = false;
  h.returnEarthTileHolder('test');
  assert.equal(holder.active, false);
  assert.equal(holder.group.visible, false);
  const after = Cont.saveHolderState([h.surf, h.clouds, h.atmoMesh]);
  assert.deepEqual(after.map(s => ({ ...s, o: undefined })), before.map(s => ({ ...s, o: undefined })),
    'parent/pos/quat/scale/vis/layers/renderOrder/matrixAutoUpdate/frustumCulled all restored');
  for (const kid of [h.surf, h.clouds, h.atmoMesh]) assert.equal(kid.parent, h.home);
  assert.equal(h.destAtmoMesh.visible, true, 'destination atmosphere visibility restored');
  assert.deepEqual(h.holderCalls, [true, false], 'sheds resume only after return');
  assert.deepEqual(h.cont.atmosphere.occluded, [false, true]);
});

test('112 stolen kid is ineligible and borrow heals by clean re-borrow', () => {
  const h = holderHarness();
  assert.equal(h.borrowEarthTileHolder(h.cont), true);
  const elsewhere = new Obj('elsewhere');
  elsewhere.add(h.clouds); // scene rebuild reparents a borrowed kid
  assert.equal(h.earthHolderEligible(h.cont), false, 'partial Earth is not eligible');
  assert.equal(h.borrowEarthTileHolder(h.cont), true, 're-borrow heals');
  assert.equal(h.clouds.parent, h.earthTileHolder.group);
  assert.equal(h.surf.parent, h.earthTileHolder.group);
  assert.equal(h.atmoMesh.parent, h.earthTileHolder.group);
  assert.deepEqual(h.holderCalls, [true, false, true]);
});

test('112 partition select: holder atmosphere pass draws, nested restore exact', () => {
  const h = holderHarness();
  h.borrowEarthTileHolder(h.cont);
  const holder = h.earthTileHolder;
  const foreground = new Obj('capsule'), patch = new Obj('patch'),
    destAtmo = new Obj('dest-atmo'), distant = new Obj('moon'), light = new Obj('sun');
  light.isLight = true;
  const children = [holder.group, foreground, patch, destAtmo, distant, light];
  const savedObj = [...children], savedVis = children.map(o => o.visible);
  const code = extractFn(app, '_destSelect') + '\nreturn _destSelect;';
  const select = new Function('_destSavedObj', '_destSavedVis', '_destForeground', '_destAtmoSet',
    '_destPatchSet', 'destinationSun', 'earthTileHolder', 'UniverseContinuousEarth', code)(
    savedObj, savedVis, new Set([foreground, patch]), new Set([destAtmo]),
    new Set([patch]), { target: new Obj('target') }, holder, Cont);
  // Snapshot nested exactly as the partition block does.
  const [nestedObj, nestedVis] = Cont.snapshotHolderVisibility(holder, holder._nestedObj, holder._nestedVis);
  select(0); // distant
  assert.equal(holder.group.visible, true);
  assert.deepEqual([h.surf.visible, h.clouds.visible, h.atmoMesh.visible], [true, true, false]);
  assert.equal(foreground.visible, false); assert.equal(distant.visible, true);
  select(1); // atmosphere — the 111 bug: top-level loop hid the group here
  assert.equal(holder.group.visible, true, 'holder group survives atmosphere pass');
  assert.deepEqual([h.surf.visible, h.clouds.visible, h.atmoMesh.visible], [false, false, true],
    'only holder atmosphere in atmosphere pass');
  assert.equal(destAtmo.visible, true); assert.equal(distant.visible, false);
  select(2); // foreground
  assert.equal(holder.group.visible, false);
  assert.equal(foreground.visible, true);
  select(3); // patches
  assert.equal(holder.group.visible, false);
  assert.equal(patch.visible, true); assert.equal(foreground.visible, false);
  select(4); // foreground-patches
  assert.equal(holder.group.visible, false);
  assert.equal(foreground.visible, true); assert.equal(patch.visible, false);
  assert.equal(light.visible, true, 'lights always selected');
  // Partition finally: top-level + nested restore.
  children.forEach((o, i) => { o.visible = savedVis[i]; });
  Cont.restoreHolderVisibility(nestedObj, nestedVis);
  assert.deepEqual([holder.group.visible, h.surf.visible, h.clouds.visible, h.atmoMesh.visible],
    [true, true, true, true], 'single-scene frame after partition shows full Earth');
  // Clouds without alphaMap never resurrect in mode 0, and a holder
  // hidden before the pass stays hidden in every mode.
  h.clouds.material.alphaMap = null;
  Cont.snapshotHolderVisibility(holder, holder._nestedObj, holder._nestedVis);
  select(0);
  assert.equal(h.clouds.visible, false);
  Cont.restoreHolderVisibility(holder._nestedObj, holder._nestedVis);
  savedVis[0] = false;
  for (const mode of [0, 1, 2, 3, 4]) { select(mode); assert.equal(holder.group.visible, false, 'mode ' + mode); }
});

test('112 shedResident gated while holder, resumes after', async () => {
  const Tiles = require('../universe-earth-tiles.js');
  class V3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new V3(this.x, this.y, this.z); } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    sub(v) { return new V3(this.x - v.x, this.y - v.y, this.z - v.z); } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
  class O { constructor() { this.children = []; this.visible = true; this.position = new V3(); this.matrixAutoUpdate = true; }
    add(c) { this.children.push(c); c.parent = this; } removeFromParent() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
    updateMatrix() {} updateMatrixWorld() {} updateWorldMatrix() {} }
  class Mesh extends O { constructor(g, m) { super(); this.geometry = g; this.material = m; this.isMesh = true; } }
  class Geo { setAttribute() {} setIndex() {} computeVertexNormals() {} computeBoundingSphere() {} dispose() { this.disposed = true; } }
  const T = { Group: O, Mesh, BufferGeometry: Geo, Float32BufferAttribute: class { constructor(a) { this.array = a; } },
    MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
    Vector3: V3, DoubleSide: 2, SRGBColorSpace: 'srgb' };
  globalThis.UniverseRuntime = { report: () => ({ mobile: true, device: { constrained: true } }),
    quality: () => ({ tileConcurrency: 4, anisotropy: 4 }),
    terrainFetch: async () => ({ ok: true, blob: async () => ({}) }),
    decodePixels: async () => new Uint8ClampedArray(256 * 256 * 4) };
  const E = { local: (lat, lon) => [Math.cos(lat) * Math.sin(lon) * 6371000, Math.sin(lat) * 6371000, Math.cos(lat) * Math.cos(lon) * 6371000], sample: () => 0 };
  try {
    const tiles = Tiles.mount(T, E, new O(), new V3(), {}, null);
    const cam = { position: new V3(0, 200000, 0), userData: {}, projectionMatrix: null, matrixWorldInverse: null };
    const realPerf = globalThis.performance; let fakeNow = 0;
    globalThis.performance = { now: () => fakeNow };
    try {
      for (let i = 0; i < 80 && tiles.stats.resident < 38; i++) {
        fakeNow += 400; tiles.update(cam);
        await new Promise(r => setTimeout(r, 5));
      }
    } finally { globalThis.performance = realPerf; }
    const before = tiles.stats.resident;
    assert.ok(before > 24, 'resident grew to ' + before);
    tiles.setHolderActive(true);
    const gated = tiles.shedResident(24, 500);
    assert.equal(gated.gated, 'earth-holder');
    assert.equal(gated.evicted, 0);
    assert.equal(tiles.stats.resident, before, 'no drawn tile shed under holder');
    tiles.setHolderActive(false);
    const shed = tiles.shedResident(24, 500);
    assert.ok(shed.after <= 24 && shed.evicted > 0, 'shed resumes after holder return');
  } finally { delete globalThis.UniverseRuntime; }
});

/* Minimal CSS cascade for body-class + #id display rules (desktop
 * sheet: @media/@supports blocks stripped). Behaviour, not regex:
 * compute the winning display for a body class set. */
function cssDisplay(css, bodyClasses, id) {
  let s = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const at of ['@media', '@supports']) {
    let i;
    while ((i = s.indexOf(at)) >= 0) {
      const open = s.indexOf('{', i); let depth = 0, j = open;
      for (; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}' && --depth === 0) break; }
      s = s.slice(0, i) + s.slice(j + 1);
    }
  }
  let best = null;
  const rules = [...s.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  rules.forEach((m, order) => {
    const decl = m[2].match(/(?:^|;)display\s*:\s*([a-z-]+)(\s*!important)?/);
    if (!decl) return;
    for (const part of m[1].split(',').map(x => x.trim())) {
      const tokens = part.split(/\s+/).filter(Boolean);
      if (tokens[tokens.length - 1] !== '#' + id) continue;
      let ok = true, spec = 100; // the id itself
      for (const tok of tokens.slice(0, -1)) {
        const bm = tok.match(/^body((?:\.[a-z-]+|:not\(\.[a-z-]+\))*)$/);
        if (!bm) { ok = false; break; }
        spec += 1;
        for (const cm of bm[1].matchAll(/\.([a-z-]+)|:not\(\.([a-z-]+)\)/g)) {
          spec += 10;
          if (cm[1] && !bodyClasses.includes(cm[1])) ok = false;
          if (cm[2] && bodyClasses.includes(cm[2])) ok = false;
        }
      }
      if (!ok) continue;
      const cand = { value: decl[1], important: !!decl[2], spec, order };
      if (!best || (cand.important !== best.important ? cand.important
        : cand.spec !== best.spec ? cand.spec > best.spec : cand.order > best.order)) best = cand;
    }
  });
  return best ? best.value : null;
}

test('112 HUD CSS: no force-hide remnants, bubble/map/icon row live, panels yield', () => {
  const css = read('style.css');
  const orbit = ['entry-simulation', 'launching', 'mission-orbit'];
  for (const id of ['lcIgnite', 'lcSkip', 'lcFx'])
    assert.notEqual(cssDisplay(css, orbit, id), 'none', id + ' live in orbit');
  const wt = ['entry-simulation', 'launching', 'wt-open'];
  assert.equal(cssDisplay(css, wt, 'launchHudBubble'), 'flex', 'HUD bubble live while walkthrough open');
  assert.equal(cssDisplay(css, wt, 'trajectoryMapBubble'), 'flex', 'map bubble live while walkthrough open');
  assert.equal(cssDisplay(css, wt, 'launchHud'), 'none', 'HUD panel yields to sheet (state preserved)');
  assert.equal(cssDisplay(css, wt, 'launchBtns'), 'none', 'bottom row yields to sheet (overlap)');
  const cabinHud = ['entry-simulation', 'launching', 'launch-hud-open', 'launch-cockpit-cam'];
  assert.notEqual(cssDisplay(css, cabinHud, 'launchHud'), 'none', 'open HUD survives cabin view');
  assert.equal(cssDisplay(css, cabinHud, 'trajectoryMapBubble'), 'flex', 'map bubble live with HUD open');
  const collapsed = ['entry-simulation', 'launching'];
  assert.equal(cssDisplay(css, collapsed, 'launchHud'), 'none', 'bubble state alone collapses HUD');
  assert.equal(cssDisplay(css, collapsed, 'launchHudBubble'), 'flex');
});

test('112 stamp everywhere', () => {
  for (const f of ['universe-build.js', 'index.html', 'simulation.html', 'observation.html', 'tools/shell.html'])
    assert.ok(read(f).includes('2026-12-20-deep-local-125'), f);
});
