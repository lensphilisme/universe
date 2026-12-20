/* deep-local-96 tranche C (local only, no stamp bump): sprite/prune
 * call-site scratches + small audit gaps.
 *  - labels.spriteScreenHalfSize: optional pooled `out`, bit-identical
 *    formula; NaN/Infinity/degenerate inputs yield Infinity halves
 *    (always hidden) instead of NaN / near-zero halves that could show.
 *  - labels.terrainOccluded: samples capped at 64 (Infinity hung).
 *  - labels.labelFade: NaN feather/pad fall back to defaults (NaN pad
 *    silently disabled the UI-rect check).
 *  - surface-passes.hideList/prune: optional pooled array/handle,
 *    steady-state zero allocation per pass; active/frozen/aliasing
 *    scratches fall back fresh; primitive roots and non-array ctx
 *    fields fail open; a mid-hide throw rolls back.
 *  - app.js wiring: _tagHalfScratch + _pruneScratch at the two
 *    call sites. NOTE: the sprite culler body is currently
 *    unreachable (updateSiteTags returns early, simNoLabels), so the
 *    sprite scratch saves 0 live allocations until/unless the
 *    observatory culler is re-enabled; the prune scratch is live on
 *    every 3-pass surface frame. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const Labels = req('../universe-labels.js');
const P = req('../universe-surface-passes.js');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

/* ---------------- sprite half-size scratch ---------------- */

function oracleHalf(scaleX, scaleY, dist, fovDeg, aspect, vw, vh) {
  const d = Math.max(dist, 0.001);
  const tanV = Math.tan((fovDeg * Math.PI / 180) / 2);
  const tanH = tanV * Math.max(aspect, 0.001);
  return {
    halfW: (scaleX * 0.5 / d) * (vw * 0.5) / tanH,
    halfH: (scaleY * 0.5 / d) * (vh * 0.5) / tanV,
  };
}

test('96 sprite: pooled out identity + bit-identical values across grid', () => {
  const scratch = { halfW: -1, halfH: -1 };
  for (const scaleX of [0, 13, 26, 52]) {
    for (const dist of [0, -5, 0.0005, 5, 100, 300, 10000]) {
      for (const fov of [30, 55, 74, 90, 120]) {
        for (const [vw, vh] of [[390, 844], [1920, 1080], [844, 390]]) {
          const got = Labels.spriteScreenHalfSize(
            scaleX, 4.8, dist, fov, vw / vh, vw, vh, scratch);
          assert.equal(got, scratch, 'same object returned');
          const want = oracleHalf(scaleX, 4.8, dist, fov, vw / vh, vw, vh);
          assert.equal(got.halfW, want.halfW);
          assert.equal(got.halfH, want.halfH);
          /* No-out path: fresh object, same values. */
          const fresh = Labels.spriteScreenHalfSize(
            scaleX, 4.8, dist, fov, vw / vh, vw, vh);
          assert.notEqual(fresh, scratch);
          assert.equal(fresh.halfW, want.halfW);
          assert.equal(fresh.halfH, want.halfH);
        }
      }
    }
  }
});

test('96 sprite: NaN/Infinity/degenerate inputs hide (Infinity halves)', () => {
  const base = [26, 4.8, 300, 74, 390 / 844, 390, 844];
  const bad = [
    [NaN, 4.8, 300, 74, 0.46, 390, 844],
    [26, NaN, 300, 74, 0.46, 390, 844],
    [26, 4.8, NaN, 74, 0.46, 390, 844],
    [26, 4.8, Infinity, 74, 0.46, 390, 844],
    [26, 4.8, 300, NaN, 0.46, 390, 844],
    [26, 4.8, 300, 0, 0.46, 390, 844],
    [26, 4.8, 300, 180, 0.46, 390, 844],   // was near-zero half: could show
    [26, 4.8, 300, 270, 0.46, 390, 844],
    [26, 4.8, 300, 74, Infinity, 390, 844], // was halfW=0: could show
    [26, 4.8, 300, 74, NaN, 390, 844],
    [26, 4.8, 300, 74, 0, 390, 844],
    [-26, 4.8, 300, 74, 0.46, 390, 844],   // was negative halfW
    [26, -4.8, 300, 74, 0.46, 390, 844],
    [26, 4.8, 300, 74, 0.46, 0, 844],
    [26, 4.8, 300, 74, 0.46, 390, NaN],
    [Infinity, 4.8, 300, 74, 0.46, 390, 844],
  ];
  const scratch = {};
  for (const args of bad) {
    const got = Labels.spriteScreenHalfSize(...args, scratch);
    assert.equal(got, scratch);
    assert.equal(got.halfW, Infinity, `halfW for ${args}`);
    assert.equal(got.halfH, Infinity, `halfH for ${args}`);
    assert.equal(
      Labels.labelRectVisible(0, 0, 0, got.halfW, got.halfH, 390, 844, 4),
      false, `hidden for ${args}`);
  }
  /* Valid base still shows at centre; scratch fully overwritten. */
  const ok = Labels.spriteScreenHalfSize(...base, scratch);
  assert.ok(Number.isFinite(ok.halfW) && ok.halfW > 0);
  assert.equal(Labels.labelRectVisible(0, 0, 0, ok.halfW, ok.halfH, 390, 844, 4), true);
});

test('96 sprite: frozen/non-object scratch falls back fresh, inherited out works', () => {
  const frozen = Object.freeze({ halfW: 1, halfH: 1 });
  const got = Labels.spriteScreenHalfSize(26, 4.8, 300, 74, 0.46, 390, 844, frozen);
  assert.notEqual(got, frozen);
  assert.equal(got.halfW, oracleHalf(26, 4.8, 300, 74, 0.46, 390, 844).halfW);
  assert.equal(frozen.halfW, 1, 'frozen scratch untouched');
  for (const junk of [null, undefined, 42, 'x', true]) {
    const r = Labels.spriteScreenHalfSize(26, 4.8, 300, 74, 0.46, 390, 844, junk);
    assert.equal(typeof r, 'object');
    assert.ok(r.halfW > 0);
  }
  const inherited = Object.create({ halfW: 999, halfH: 999 });
  const r2 = Labels.spriteScreenHalfSize(26, 4.8, 300, 74, 0.46, 390, 844, inherited);
  assert.equal(r2, inherited);
  assert.ok(Object.prototype.hasOwnProperty.call(inherited, 'halfW'));
  assert.notEqual(inherited.halfW, 999);
});

/* ---------------- labels audit gaps ---------------- */

test('96 labels: terrainOccluded samples capped, <=64 unchanged', () => {
  let calls = 0;
  const flat = () => { calls++; return 0; };
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, flat, Infinity), false);
  assert.equal(calls, 64, 'Infinity capped at 64 samples, no hang');
  calls = 0;
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, flat, 1e9), false);
  assert.equal(calls, 64);
  calls = 0;
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, flat, 5), false);
  assert.equal(calls, 5, 'caller count unchanged');
  calls = 0;
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, flat, 5.5), false);
  assert.equal(calls, 5, 'fractional count truncates as before');
  const hill = (x) => (x > 30 && x < 70 ? 20 : 0);
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, hill, Infinity), true);
});

test('96 labels: labelFade NaN feather/pad use defaults', () => {
  const rects = [{ l: 150, t: 400, r: 240, b: 444 }];
  /* Pill centre inside the rect: default pad fades it fully out;
     NaN pad used to return 1 (rect check silently disabled). */
  assert.equal(Labels.labelFade(195, 422, 40, 11, 390, 844, rects, 24, 2), 0);
  assert.equal(Labels.labelFade(195, 422, 40, 11, 390, 844, rects, 24, NaN), 0);
  assert.equal(
    Labels.labelFade(195, 422, 40, 11, 390, 844, [], NaN, 2),
    Labels.labelFade(195, 422, 40, 11, 390, 844, [], 24, 2));
  assert.ok(Labels.labelFade(195, 422, 40, 11, 390, 844, [], NaN, NaN) > 0);
});

/* ---------------- prune scratch ---------------- */

let seq = 0;
function node(name, mask = 1, visible = true) {
  return {
    name: name || ('n' + (seq++)), type: 'Group', visible,
    layers: { mask }, children: [], parent: null,
  };
}
function fixture() {
  const dome = node('dome', 4), stars = node('stars', 4);
  const halo = node('halo', 4), atmo = node('atmo', 4);
  const globeSun = node('globeSun', 2);
  const bulk = node('bulk'), ground = node('ground');
  const hidden = node('hidden', 1, false);
  const group = node('group');
  group.children = [bulk, ground, hidden, dome, stars, halo, atmo, globeSun];
  const sun = node('sun', 2), moon = node('moon', 2);
  const scene = node('scene');
  scene.children = [group, sun, moon];
  group.parent = scene;
  const ctx = {
    scene, group,
    sky: { dome, stars, sunHalo: halo, globeSun },
    atmosphereMesh: atmo, borrowed: [sun, moon],
  };
  return { ctx, scene, group, dome, stars, halo, atmo, globeSun, bulk, ground, hidden, sun, moon };
}
const names = (arr) => arr.map((o) => o.name);

test('96 prune: pooled handle/array/restore identity across 3 passes, values exact', () => {
  const f = fixture();
  const scratch = { hidden: 0, restore: null };
  const expected = {
    atmosphere: ['sun', 'moon', 'bulk', 'ground', 'globeSun'],
    celestial: ['bulk', 'ground', 'dome', 'stars', 'halo', 'atmo'],
    surface: ['sun', 'moon', 'dome', 'stars', 'halo', 'atmo', 'globeSun'],
  };
  let hideRef = null, restoreRef = null;
  for (let frame = 0; frame < 3; frame++) {
    for (const pass of ['atmosphere', 'celestial', 'surface']) {
      const p = P.prune(pass, f.ctx, scratch);
      assert.equal(p, scratch, `${pass} handle identity`);
      assert.deepEqual(names(p._hide), expected[pass], `${pass} hide list`);
      assert.equal(p.hidden, expected[pass].length);
      if (hideRef) assert.equal(p._hide, hideRef, 'hide array reused');
      if (restoreRef) assert.equal(p.restore, restoreRef, 'restore closure reused');
      hideRef = p._hide; restoreRef = p.restore;
      for (const o of p._hide) assert.equal(o.visible, false);
      assert.equal(f.hidden.visible, false, 'already-hidden untouched');
      p.restore();
      for (const o of expected[pass]) {
        const obj = [f.sun, f.moon, f.bulk, f.ground, f.dome, f.stars,
          f.halo, f.atmo, f.globeSun].find((x) => x.name === o);
        assert.equal(obj.visible, true, `${o} restored`);
      }
      p.restore(); // idempotent
    }
  }
  /* Pooled results match fresh-handle results pass for pass. */
  for (const pass of ['atmosphere', 'celestial', 'surface']) {
    const freshNames = names(P.hideList(pass, f.ctx));
    const fresh = P.prune(pass, f.ctx);
    assert.equal(fresh.hidden, freshNames.length);
    fresh.restore();
    const pooled = P.prune(pass, f.ctx, scratch);
    assert.deepEqual(names(pooled._hide), freshNames, pass);
    pooled.restore();
  }
});

test('96 prune: hideList pooled out emptied on fail-open, no stale roots', () => {
  const f = fixture();
  const out = [f.bulk, f.ground];
  assert.equal(P.hideList('atmosphere', f.ctx, out), out);
  assert.ok(out.length > 0);
  /* Fail-open exits return the same array, emptied. */
  assert.equal(P.hideList('atmosphere', null, out), out);
  assert.equal(out.length, 0);
  P.hideList('atmosphere', f.ctx, out);
  assert.ok(out.length > 0);
  assert.equal(P.hideList('celestial',
    { ...f.ctx, sky: {} }, out), out);
  assert.equal(out.length, 0, 'missing globeSun fails open, emptied');
  P.hideList('surface', f.ctx, out);
  assert.ok(out.length > 0);
  assert.equal(P.hideList('constructor', f.ctx, out), out);
  assert.equal(out.length, 0, 'inherited-property pass name hides nothing');
  assert.equal(P.hideList('__proto__', f.ctx, out).length, 0);
  /* No-out: fresh array each call. */
  assert.notEqual(P.hideList('surface', f.ctx), P.hideList('surface', f.ctx));
});

test('96 prune: active scratch never clobbered (nested prune falls back fresh)', () => {
  const f = fixture();
  const scratch = { hidden: 0, restore: null };
  const outer = P.prune('atmosphere', f.ctx, scratch);
  assert.equal(outer, scratch);
  const outerNames = names(outer._hide);
  const inner = P.prune('surface', f.ctx, scratch);
  assert.notEqual(inner, scratch, 'nested call gets a fresh handle');
  inner.restore();
  assert.deepEqual(names(scratch._hide), outerNames, 'outer list intact');
  assert.equal(f.bulk.visible, false, 'outer hide still in force');
  outer.restore();
  assert.equal(f.bulk.visible, true);
  /* After restore the scratch is reusable again. */
  assert.equal(P.prune('surface', f.ctx, scratch), scratch);
  scratch.restore();
});

test('96 prune: frozen/non-object scratch and input-aliasing array fall back safely', () => {
  const f = fixture();
  const frozen = Object.freeze({ hidden: 0 });
  const p = P.prune('atmosphere', f.ctx, frozen);
  assert.notEqual(p, frozen);
  assert.ok(p.hidden > 0);
  p.restore();
  assert.equal(f.bulk.visible, true);
  for (const junk of [null, undefined, 42, 'x']) {
    const q = P.prune('surface', f.ctx, junk);
    assert.ok(q.hidden > 0);
    q.restore();
  }
  /* Scratch hide array aliasing ctx.borrowed must not corrupt input. */
  const scratch = { hidden: 0, restore: null, _hide: f.ctx.borrowed };
  const r = P.prune('atmosphere', f.ctx, scratch);
  assert.equal(r, scratch);
  assert.notEqual(r._hide, f.ctx.borrowed, 'adopted a fresh hide list');
  assert.deepEqual(names(f.ctx.borrowed), ['sun', 'moon'], 'borrowed intact');
  r.restore();
  assert.equal(f.sun.visible, true);
  /* hideList out aliasing group.children likewise. */
  const kids = f.group.children;
  const list = P.hideList('atmosphere', f.ctx, kids);
  assert.notEqual(list, kids);
  assert.equal(f.group.children.length, 8, 'group children intact');
});

test('96 prune: primitive roots / non-array ctx fail open, no mid-hide throw', () => {
  const f = fixture();
  f.group.children = [f.bulk, 'stray', 42, null, f.dome, f.stars, f.halo, f.atmo, f.globeSun];
  const scratch = { hidden: 0, restore: null };
  const p = P.prune('atmosphere', f.ctx, scratch); // used to throw on 'stray'
  assert.ok(!names(p._hide).includes(undefined));
  assert.equal(f.bulk.visible, false);
  p.restore();
  assert.equal(f.bulk.visible, true);
  /* Non-array borrowed/children: empty, not string characters. */
  const g = fixture();
  const ctx2 = { ...g.ctx, borrowed: 'sunmoon' };
  assert.deepEqual(names(P.hideList('atmosphere', ctx2)),
    ['bulk', 'ground', 'globeSun']);
  const ctx3 = { ...g.ctx, group: { ...g.group, children: 'bulk' } };
  assert.deepEqual(names(P.hideList('surface', ctx3)), ['sun', 'moon', 'dome', 'stars', 'halo', 'atmo', 'globeSun']);
});

test('96 prune: frozen root mid-hide rolls back and releases scratch', () => {
  const f = fixture();
  const frozenRoot = Object.freeze(node('frozenRoot'));
  f.group.children = [f.bulk, frozenRoot, f.dome, f.stars, f.halo, f.atmo, f.globeSun];
  const scratch = { hidden: 0, restore: null };
  assert.throws(() => P.prune('atmosphere', f.ctx, scratch), TypeError);
  assert.equal(f.bulk.visible, true, 'already-hidden root rolled back');
  assert.equal(f.sun.visible, true, 'borrowed root rolled back');
  assert.equal(scratch.hidden, 0);
  /* Scratch released: next prune reuses it instead of falling back. */
  f.group.children = [f.bulk, f.dome, f.stars, f.halo, f.atmo, f.globeSun];
  assert.equal(P.prune('atmosphere', f.ctx, scratch), scratch);
  scratch.restore();
  /* Fresh-handle path rolls back too. */
  f.group.children = [f.bulk, frozenRoot, f.dome, f.stars, f.halo, f.atmo, f.globeSun];
  assert.throws(() => P.prune('atmosphere', f.ctx), TypeError);
  assert.equal(f.bulk.visible, true);
});

test('96 prune: inherited ctx/sky/layers read normally; NaN mask fails open', () => {
  const f = fixture();
  const ctx = Object.create(f.ctx); // inherited scene/group/sky/borrowed
  const scratch = Object.create({ restore: () => { throw new Error('inherited'); } });
  scratch.hidden = 0;
  const p = P.prune('atmosphere', ctx, scratch);
  assert.equal(p, scratch);
  assert.ok(p.hidden > 0);
  p.restore(); // own restore, not the inherited one
  assert.equal(f.bulk.visible, true);
  /* NaN layer masks: maskOf -> 0. One corrupt root is identity-kept
     in its own pass (camera layers decide drawing) but hidden in the
     surface pass; if EVERY layer-2 root lost its bit, the atmosphere
     pass fails open like celestial always did. */
  const g = fixture();
  g.dome.layers = { mask: NaN };
  assert.ok(!P.hideList('atmosphere', g.ctx).includes(g.dome));
  assert.ok(P.hideList('surface', g.ctx).includes(g.dome));
  for (const o of [g.stars, g.halo, g.atmo]) o.layers = { mask: NaN };
  assert.equal(P.hideList('atmosphere', g.ctx).length, 0,
    'no layer-2 contributor left: fail open');
});

/* ---------------- app wiring ---------------- */

test('96 wiring: app.js passes both scratches at the call sites', () => {
  // deep-local-97: tag half-size scratch moved into the pooled
  // cullSiteTags scratch (scratch.half); app.js passes the pooled
  // view/scratch to the still-unreachable culler.
  assert.match(app, /var _tagCullScratch=null,_tagOffCache=\[\];/);
  assert.match(app,
    /window\.UniverseLabelCull=L\.cullSiteTags\(tags,_tagCullView,_tagCullScratch\);/);
  const labelsSrc = readFileSync(new URL('../universe-labels.js', import.meta.url), 'utf8');
  assert.match(labelsSrc,
    /spriteScreenHalfSize\(scale\?scale\.x:NaN,scale\?scale\.y:NaN,\s*dist,v\.fov,v\.aspect,v\.vw,v\.vh,scratch\.half\)/);
  assert.match(app, /var _pruneScratch=\{hidden:0,restore:null\};/);
  assert.match(app,
    /pruned=passCtx\?UniverseSurfacePasses\.prune\(name,passCtx,_pruneScratch\):null/);
  /* Restore + hidden-read contract unchanged. */
  assert.match(app, /pruned\?\.restore\(\)/);
  assert.match(app, /prunedRoots:pruned\?pruned\.hidden:0/);
});
