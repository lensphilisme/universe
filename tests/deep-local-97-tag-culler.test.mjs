/* deep-local-97 tranche B (local only, no stamp bump, worlds not
 * regenerated): dead tag culler allocations if re-enabled.
 * updateSiteTags (app.js, Observation world only — Simulation gets a
 * hide-all stub and never loads universe-labels.js) hides every tag
 * and returns; the culler below that return was unreachable and, if
 * re-enabled, allocated per frame: dbg array + per-tag debug objects
 * + ndc arrays, a height closure per shown tag, tags.forEach closure,
 * and a fresh UniverseLabelCull snapshot/cam/tags/per-tag records.
 * The loop now lives in UniverseLabels.cullSiteTags with a pooled
 * scratch (snapshot/cam/tags/records/ndc/half keep identity), the
 * live hide-all path pools its _tagOff change cache (no per-frame
 * _offKey string / forEach closure), work is capped at TAG_CULL_MAX,
 * and degenerate inputs hide instead of throwing/showing. It is NOT
 * re-enabled anywhere: the early return stands.
 * Golden: decisions + snapshot values bit-identical to the old inline
 * loop (oracle below) on sane inputs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const L = req('../universe-labels.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

/* Fake THREE-ish tag/vector. project() applies the scenario's
 * projection function stored on the fake camera. */
function makeTag(o) {
  return {
    visible: o.visible !== false,
    userData: { _tagOff: !!o.off, _culled: o.culled },
    scale: { x: o.scaleX ?? 13, y: o.scaleY ?? 2.4 },
    position: { x: o.lx ?? o.wx, y: o.ly ?? o.wy, z: o.lz ?? o.wz },
    _world: { x: o.wx, y: o.wy, z: o.wz },
    getWorldPosition(v) { v.x = this._world.x; v.y = this._world.y; v.z = this._world.z; },
  };
}
function makeVec() {
  return { x: 0, y: 0, z: 0, project(cam) { cam.projectFn(this); } };
}
/* Simple pinhole-ish projection: ndc from world offset / depth. */
function projectFnFactory(cam) {
  return (v) => {
    const dz = v.z - cam.z;
    if (dz === 0) { v.x = 0; v.y = 0; v.z = 2; return; }
    v.x = (v.x - cam.x) / Math.abs(dz);
    v.y = (v.y - cam.y) / Math.abs(dz);
    v.z = dz > 0 ? 0.5 : 1.5; /* behind camera: ndcZ > 1 */
  };
}

/* Oracle: the pre-97 inline dead loop, verbatim semantics. */
function oracleCull(tags, view) {
  const tmpV = makeVec();
  const cam = { x: view.camX, y: view.camY, z: view.camZ };
  const dbg = [];
  tags.forEach(function (s) {
    if (s.userData._tagOff) { if (s.visible) s.visible = false; dbg.push({ off: true }); return; }
    if (!view.labelsOn) { if (s.visible) s.visible = false; s.userData._culled = true; dbg.push({ labelsOff: true }); return; }
    s.getWorldPosition(tmpV);
    const wx = tmpV.x, wy = tmpV.y, wz = tmpV.z;
    const dx = cam.x - wx, dy = cam.y - wy, dz = cam.z - wz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    tmpV.project(view.camera);
    const half = L.spriteScreenHalfSize(s.scale.x, s.scale.y, dist, view.fov, view.aspect, view.vw, view.vh);
    let show = L.labelRectVisible(tmpV.x, tmpV.y, tmpV.z, half.halfW, half.halfH, view.vw, view.vh, 4);
    if (show) { try { show = !L.terrainOccluded(cam.x, cam.y, cam.z, wx, wy, wz, view.heightAt, 5); } catch (e) { show = true; } }
    dbg.push({ x: Math.round(wx), y: Math.round(wy), z: Math.round(wz), ndc: [+tmpV.x.toFixed(2), +tmpV.y.toFixed(2), +tmpV.z.toFixed(2)], halfW: Math.round(half.halfW), halfH: Math.round(half.halfH), dist: Math.round(dist), show });
    if (show) { if (!s.visible) s.visible = true; s.userData._culled = false; }
    else { if (s.visible) s.visible = false; s.userData._culled = true; }
  });
  return {
    surface: view.surface, labelsOn: view.labelsOn,
    cam: { x: +cam.x.toFixed(1), y: +cam.y.toFixed(1), z: +cam.z.toFixed(1), fov: view.fov },
    tags: tags.map(function (s, i) {
      const d = dbg[i] || {};
      return { x: Math.round(s.position.x), y: Math.round(s.position.y), z: Math.round(s.position.z), visible: s.visible, culled: !!s.userData._culled, off: !!s.userData._tagOff, ndc: d.ndc, halfW: d.halfW, halfH: d.halfH, dist: d.dist, show: d.show };
    }),
  };
}

function assertSnapshotIdentical(got, want, label) {
  assert.equal(got.surface, want.surface, label);
  assert.equal(got.labelsOn, want.labelsOn, label);
  for (const k of ['x', 'y', 'z', 'fov']) assert.ok(Object.is(got.cam[k], want.cam[k]), `${label} cam.${k}`);
  assert.equal(got.tags.length, want.tags.length, label);
  got.tags.forEach((g, i) => {
    const w = want.tags[i];
    for (const k of ['x', 'y', 'z', 'visible', 'culled', 'off', 'halfW', 'halfH', 'dist', 'show'])
      assert.ok(Object.is(g[k], w[k]), `${label} tag${i}.${k}: ${g[k]} vs ${w[k]}`);
    if (w.ndc === undefined) assert.equal(g.ndc, undefined, `${label} tag${i}.ndc undefined`);
    else {
      assert.equal(g.ndc.length, 3);
      w.ndc.forEach((v, j) => assert.ok(Object.is(g.ndc[j], v), `${label} tag${i}.ndc[${j}]`));
    }
  });
}

const TAG_SPECS = [
  { wx: 0, wy: 6, wz: 300 },                                  /* centred far: shows */
  { wx: 0, wy: 6, wz: 300, lx: 15.4, ly: 5.6, lz: -11.2 },   /* local != world */
  { wx: 290, wy: 6, wz: 300 },                                /* edge: rect clips, hides */
  { wx: 0, wy: 6, wz: -50 },                                  /* behind camera */
  { wx: 0, wy: 2, wz: 5, scaleX: 26, scaleY: 4.8 },           /* pressed close: hides */
  { wx: 0, wy: 6, wz: 300, off: true, culled: undefined },    /* preset-site off */
  { wx: 0, wy: 6, wz: 300, off: true, culled: false },        /* off keeps _culled */
  { wx: -40, wy: 20, wz: 180, visible: false },               /* shows, was hidden */
  { wx: 0, wy: 6, wz: 300, scaleX: 0, scaleY: 0 },            /* zero scale */
];
const HEIGHTS = {
  flat: () => 0,
  hill: (x, z) => (z > 100 && z < 200 ? 40 : 0),
  throwing: () => { throw new Error('dem'); },
  none: null,
};

test('97 golden: cullSiteTags bit-identical to old inline loop across grid', () => {
  const scratch = L.createTagCullScratch();
  for (const labelsOn of [true, false]) {
    for (const [hName, heightAt] of Object.entries(HEIGHTS)) {
      for (const [vw, vh, fov] of [[390, 844, 74], [1920, 1080, 55], [844, 390, 90]]) {
        const camPos = { x: 1.25, y: 3.5, z: 0 };
        const mkView = () => ({
          surface: 'moon', labelsOn, vw, vh,
          camX: camPos.x, camY: camPos.y, camZ: camPos.z,
          fov, aspect: vw / vh,
          camera: { projectFn: projectFnFactory(camPos) },
          vec: makeVec(), heightAt,
        });
        const gotTags = TAG_SPECS.map(makeTag);
        const wantTags = TAG_SPECS.map(makeTag);
        const got = L.cullSiteTags(gotTags, mkView(), scratch);
        const want = oracleCull(wantTags, mkView());
        const label = `labelsOn=${labelsOn} h=${hName} ${vw}x${vh} fov=${fov}`;
        assertSnapshotIdentical(got, want, label);
        gotTags.forEach((g, i) => {
          assert.equal(g.visible, wantTags[i].visible, `${label} tag${i}.visible`);
          assert.ok(Object.is(g.userData._culled, wantTags[i].userData._culled),
            `${label} tag${i}._culled ${g.userData._culled} vs ${wantTags[i].userData._culled}`);
        });
      }
    }
  }
});

test('97 pooling: snapshot/cam/tags/records/ndc identity across frames, shrink/grow', () => {
  const scratch = L.createTagCullScratch();
  const camPos = { x: 0, y: 3, z: 0 };
  const view = {
    surface: 'mars', labelsOn: true, vw: 390, vh: 844,
    camX: 0, camY: 3, camZ: 0, fov: 74, aspect: 390 / 844,
    camera: { projectFn: projectFnFactory(camPos) },
    vec: makeVec(), heightAt: () => 0,
  };
  let tags = TAG_SPECS.map(makeTag);
  const snap1 = L.cullSiteTags(tags, view, scratch);
  const camRef = snap1.cam, tagsRef = snap1.tags;
  const recRefs = [...snap1.tags];
  const ndcRefs = snap1.tags.map((r) => r.ndc);
  for (let frame = 0; frame < 5; frame++) {
    view.camX = frame * 0.5; /* moving camera, same scratch */
    const snap = L.cullSiteTags(tags, view, scratch);
    assert.equal(snap, snap1);
    assert.equal(snap.cam, camRef);
    assert.equal(snap.tags, tagsRef);
    snap.tags.forEach((r, i) => assert.equal(r, recRefs[i]));
    snap.tags.forEach((r, i) => {
      if (ndcRefs[i]) assert.equal(r.ndc, ndcRefs[i], `ndc[${i}] reused`);
    });
  }
  /* Shrink then grow: records/ndc come back from the pool. */
  const small = L.cullSiteTags(tags.slice(0, 2), view, scratch);
  assert.equal(small.tags.length, 2);
  assert.equal(small.tags[0], recRefs[0]);
  const grown = L.cullSiteTags(tags, view, scratch);
  assert.equal(grown.tags.length, tags.length);
  grown.tags.forEach((r, i) => assert.equal(r, recRefs[i], `record ${i} pooled after regrow`));
  assert.equal(grown.tags[0].ndc, ndcRefs[0]);
  /* Off -> on transition reuses the pooled ndc array, not a fresh one. */
  tags[0].userData._tagOff = true;
  assert.equal(L.cullSiteTags(tags, view, scratch).tags[0].ndc, undefined);
  tags[0].userData._tagOff = false;
  assert.equal(L.cullSiteTags(tags, view, scratch).tags[0].ndc, ndcRefs[0]);
});

test('97 degenerate: NaN/missing/throwing inputs hide, never throw, others unaffected', () => {
  const camPos = { x: 0, y: 3, z: 0 };
  const view = {
    surface: 'moon', labelsOn: true, vw: 390, vh: 844,
    camX: 0, camY: 3, camZ: 0, fov: 74, aspect: 390 / 844,
    camera: { projectFn: projectFnFactory(camPos) },
    vec: makeVec(), heightAt: () => 0,
  };
  const good = makeTag({ wx: 0, wy: 6, wz: 300 });
  const nanTag = makeTag({ wx: NaN, wy: 6, wz: 300 });
  const infTag = makeTag({ wx: Infinity, wy: 6, wz: 300 });
  const noUd = makeTag({ wx: 0, wy: 6, wz: 300 }); delete noUd.userData;
  const noScale = makeTag({ wx: 0, wy: 6, wz: 300 }); delete noScale.scale;
  const noPos = makeTag({ wx: 0, wy: 6, wz: 300 }); delete noPos.position;
  const noGwp = makeTag({ wx: 0, wy: 6, wz: 300 }); delete noGwp.getWorldPosition;
  const throwGwp = makeTag({ wx: 0, wy: 6, wz: 300 });
  throwGwp.getWorldPosition = () => { throw new Error('detached'); };
  const tags = [good, nanTag, infTag, null, 42, noUd, noScale, noPos, noGwp, throwGwp];
  const snap = L.cullSiteTags(tags, view, L.createTagCullScratch());
  assert.equal(good.visible, true, 'good tag still shows');
  for (const t of [nanTag, infTag, noScale, noGwp, throwGwp])
    assert.equal(t.visible, false, 'degenerate tag hidden');
  assert.equal(snap.tags.length, tags.length);
  assert.equal(snap.tags[3].visible, false);
  assert.ok(Number.isNaN(snap.tags[3].x));
  assert.ok(Number.isNaN(snap.tags[7].x), 'missing position -> NaN record, no throw');
  /* NaN camera/fov/viewport: everything hides, snapshot still sane. */
  for (const patch of [{ camX: NaN }, { fov: NaN }, { vw: NaN }, { vh: 0 }, { aspect: Infinity }]) {
    const t = makeTag({ wx: 0, wy: 6, wz: 300 });
    const s = L.cullSiteTags([t], { ...view, vec: makeVec(), ...patch }, L.createTagCullScratch());
    assert.equal(t.visible, false, JSON.stringify(patch));
    assert.equal(s.tags[0].show, false);
  }
  /* Non-array tags / null view / junk scratch: no throw, empty snapshot. */
  for (const junk of [null, undefined, 42, 'x', Object.freeze({})]) {
    const s = L.cullSiteTags([makeTag({ wx: 0, wy: 6, wz: 300 })], view, junk);
    assert.equal(s.tags.length, 1);
    assert.equal(s.tags[0].visible, true);
  }
  assert.equal(L.cullSiteTags(null, view, null).tags.length, 0);
  assert.equal(L.cullSiteTags('tags', null, null).tags.length, 0);
  const frozenRec = L.createTagCullScratch();
  frozenRec.records[0] = Object.freeze({ x: 1 });
  const s2 = L.cullSiteTags([makeTag({ wx: 0, wy: 6, wz: 300 })], view, frozenRec);
  assert.equal(s2.tags[0].visible, true, 'frozen pooled record replaced');
});

test('97 bound: work capped at TAG_CULL_MAX, extras hidden unrecorded', () => {
  let projections = 0;
  const camPos = { x: 0, y: 3, z: 0 };
  const view = {
    surface: 'moon', labelsOn: true, vw: 390, vh: 844,
    camX: 0, camY: 3, camZ: 0, fov: 74, aspect: 390 / 844,
    camera: { projectFn: (v) => { projections++; projectFnFactory(camPos)(v); } },
    vec: makeVec(), heightAt: () => 0,
  };
  const tags = Array.from({ length: L.TAG_CULL_MAX + 50 },
    () => makeTag({ wx: 0, wy: 6, wz: 300 }));
  const snap = L.cullSiteTags(tags, view, L.createTagCullScratch());
  assert.equal(snap.tags.length, L.TAG_CULL_MAX);
  assert.equal(projections, L.TAG_CULL_MAX, 'no projection work beyond cap');
  assert.ok(tags.slice(L.TAG_CULL_MAX).every((t) => t.visible === false && t.userData._culled === true),
    'extras hidden + culled, never shown unculled');
  assert.ok(tags.slice(0, L.TAG_CULL_MAX).every((t) => t.visible === true));
});

test('97 wiring: still unreachable, Simulation stub/no-labels intact, stamp deep-local-98', () => {
  const start = app.indexOf('function updateSiteTags(){');
  const end = app.indexOf('/*@/world*/', start);
  const body = app.slice(start, end);
  const ret = body.indexOf('\n return;');
  const call = body.indexOf('L.cullSiteTags(tags,_tagCullView,_tagCullScratch)');
  assert.ok(ret > 0 && call > ret, 'early return still precedes the culler: not re-enabled');
  /* Live hide-all path: pooled cache, no forEach closure, no dbg. */
  const live = body.slice(0, ret);
  assert.match(live, /_tagOffCache/);
  assert.ok(!live.includes('tags.forEach'), 'no per-frame forEach closure');
  assert.ok(!body.includes('dbg'), 'dbg allocation gone');
  assert.ok(!body.includes('tags.map(function(s,i)'), 'per-frame snapshot map gone');
  /* Simulation: stub hides tags, labels script not loaded there. */
  assert.match(app, /@world:observation stub="var updateSiteTags=function\(\)\{[^"]*s\.visible=false/);
  assert.ok(!read('simulation.html').includes('universe-labels.js'),
    'universe-labels.js not loaded in Simulation');
  assert.ok(read('observation.html').includes('universe-labels.js'));
  assert.ok(read('universe-build.js').includes('2026-12-23-deep-local-186'),
    'stamp deep-local-98');
});
