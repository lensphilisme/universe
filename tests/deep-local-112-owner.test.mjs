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

function earthHarness() {
  const group = new Obj('Earth (one group)');
  const surf = new Obj('tiles'), globeFar = new Obj('far-globe'),
    clouds = new Obj('clouds'), atmoMesh = new Obj('atmo');
  clouds.material = { alphaMap: { image: {} } };
  group.add(surf); group.add(globeFar); group.add(clouds); group.add(atmoMesh);
  globeFar.visible = false;
  const cont = { ready: true, group, surface: surf, globeFar, clouds, lodNear: true,
    tiles: { parent: surf },
    atmosphere: { mesh: atmoMesh } };
  return { group, surf, globeFar, clouds, atmoMesh, cont };
}

test('112 one Earth group: kids permanent, no borrow/return state', () => {
  const h = earthHarness();
  for (const kid of [h.surf, h.globeFar, h.clouds, h.atmoMesh])
    assert.equal(kid.parent, h.group);
  assert.equal(Cont.holderKids, undefined);
  assert.equal(Cont.saveHolderState, undefined);
  assert.equal(Cont.restoreHolderState, undefined);
  assert.deepEqual(Cont.earthLayers(h.cont), [h.surf, h.globeFar, h.clouds, h.atmoMesh]);
  assert.ok(!app.includes('earthTileHolder'));
});

test('112 partition select: Earth atmosphere pass draws, nested restore exact', () => {
  const h = earthHarness();
  const foreground = new Obj('capsule'), patch = new Obj('patch'),
    destAtmo = new Obj('dest-atmo'), distant = new Obj('moon'), light = new Obj('sun');
  light.isLight = true;
  const children = [foreground, patch, destAtmo, distant, light, h.group];
  const savedObj = [...children], savedVis = children.map(o => o.visible);
  const code = extractFn(app, '_destSelect') + '\nreturn _destSelect;';
  const select = new Function('_destSavedObj', '_destSavedVis', '_destForeground', '_destAtmoSet',
    '_destPatchSet', 'worldSun', 'earthGroupReady', 'earthCont', 'window', code)(
    savedObj, savedVis, new Set([foreground, patch]), new Set([destAtmo]),
    new Set([patch]), { target: new Obj('target') }, () => true, () => h.cont,
    { UniverseContinuousEarth: Cont });
  const [nestedObj, nestedVis] = Cont.snapshotEarthVisibility(h.cont, [], []);
  select(0); // distant, near LOD
  assert.equal(h.group.visible, true);
  assert.deepEqual([h.surf.visible, h.globeFar.visible, h.clouds.visible, h.atmoMesh.visible],
    [true, false, true, false]);
  assert.equal(foreground.visible, false); assert.equal(distant.visible, true);
  select(1); // atmosphere — group must survive, only its atmosphere draws
  assert.equal(h.group.visible, true, 'Earth group survives atmosphere pass');
  assert.deepEqual([h.surf.visible, h.globeFar.visible, h.clouds.visible, h.atmoMesh.visible],
    [false, false, false, true]);
  assert.equal(destAtmo.visible, true); assert.equal(distant.visible, false);
  select(2); assert.equal(h.group.visible, false); assert.equal(foreground.visible, true);
  select(3); assert.equal(h.group.visible, false);
  assert.equal(patch.visible, true); assert.equal(foreground.visible, false);
  select(4); assert.equal(h.group.visible, false);
  assert.equal(foreground.visible, true); assert.equal(patch.visible, false);
  assert.equal(light.visible, true, 'lights always selected');
  children.forEach((o, i) => { o.visible = savedVis[i]; });
  Cont.restoreEarthVisibility(nestedObj, nestedVis);
  assert.deepEqual([h.group.visible, h.surf.visible, h.globeFar.visible, h.clouds.visible, h.atmoMesh.visible],
    [true, true, false, true, true], 'single-scene frame after partition shows near Earth');
  // Far LOD in distant pass; clouds without alphaMap never resurrect;
  // a group hidden before the pass stays hidden in every mode.
  h.cont.lodNear = false; h.clouds.material.alphaMap = null;
  Cont.snapshotEarthVisibility(h.cont, nestedObj, nestedVis);
  select(0);
  assert.deepEqual([h.surf.visible, h.globeFar.visible, h.clouds.visible], [false, true, false]);
  Cont.restoreEarthVisibility(nestedObj, nestedVis);
  savedVis[savedObj.indexOf(h.group)] = false;
  for (const mode of [0, 1, 2, 3, 4]) { select(mode); assert.equal(h.group.visible, false, 'mode ' + mode); }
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
  assert.equal(cssDisplay(css, collapsed, 'launchHud'), 'block', 'collapsed live mini-counter');
  assert.equal(cssDisplay(css, collapsed, 'launchHudBubble'), 'flex');
});

test('112 stamp everywhere', () => {
  for (const f of ['universe-build.js', 'index.html', 'simulation.html', 'observation.html', 'tools/shell.html'])
    assert.ok(read(f).includes('2026-12-22-deep-local-179'), f);
});
