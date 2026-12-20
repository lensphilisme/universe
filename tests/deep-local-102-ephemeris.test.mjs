import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* deep-local-102 tranche C (ephemeris only):
 * - getInto/getStateInto/centerOffsetInto/keplerArcInto pooled-scratch
 *   variants; get/getState/centerOffset/keplerArc keep fresh
 *   retained-safe results, bit-identical arithmetic.
 * - Audit faults reproduced before the fix: voyager1 bad body blocked
 *   voyager2; finite-but-huge rows interpolated to Inf/NaN states
 *   (defeating the calculated fallback); 100k-char manifest key/file
 *   fetched as a 100k-char URL; declared body size unbounded. */

const SRC = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const resp = x => ({ ok: true, json: async () => x });
const JD0 = 2440587.5;
const rows = (p, v, n = 3, step = 1) =>
  Array.from({ length: n }, (_, i) => [JD0 + i * step,
    p[0] + v[0] * i * step * 86400, p[1] + v[1] * i * step * 86400,
    p[2] + v[2] * i * step * 86400, v[0], v[1], v[2]]);

async function load(fetchMock) {
  const w = {};
  new Function('window', 'fetch', SRC)(w, fetchMock);
  const E = w.UniverseEphemeris;
  await E.start();
  return E;
}
const standardFetch = async path => {
  if (path.endsWith('spice/manifest.json'))
    return resp({ bodies: { 'spice-pluto': { file: 'pluto.json' }, 'spice-earth': { file: 'earth.json' } } });
  if (path.endsWith('pluto.json')) return resp({ rows: rows([4.9e9, 1e8, -2e8], [0.5, 4.6, 0.1], 10, 0.25) });
  if (path.endsWith('earth.json')) return resp({ rows: rows([1.49e8, 0, 0], [0, 29.8, 0], 10, 0.25) });
  if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
  if (path.endsWith('charon.json')) return resp({ rows: rows([19596, 0, 0], [0, 0.21, 0.01], 100, 1 / 24) });
  return { ok: false };
};
const exact = (a, b, msg) => {
  assert.equal(a == null, b == null, msg);
  if (a == null) return;
  const fa = Array.isArray(a) ? a : [...a.p, ...a.v];
  const fb = Array.isArray(b) ? b : [...b.p, ...b.v];
  fa.forEach((v, i) => assert.ok(Object.is(v, fb[i]), `${msg} [${i}] ${v} !== ${fb[i]}`));
};

test('102 Into: reuse, bit-identical to fresh API, retained results safe', async () => {
  const E = await load(standardFetch);
  const out = [9, 9, 9], st = { p: [9, 9, 9], v: [9, 9, 9] };
  for (const key of ['spice-earth', 'spice-pluto', 'charon']) {
    for (const ms of [0, 3600000, 86400000, 123456789]) {
      assert.equal(E.getInto(key, ms, out), out, 'getInto returns caller array');
      exact(out, E.get(key, ms), `getInto ${key} ${ms}`);
      assert.equal(E.getStateInto(key, ms, st), st, 'getStateInto returns caller object');
      exact(st, E.getState(key, ms), `getStateInto ${key} ${ms}`);
      exact(st.p, out, `state p == get ${key} ${ms}`);
    }
  }
  // Fresh API: distinct arrays, later calls never mutate retained ones.
  const a = E.get('spice-pluto', 0), b = E.get('spice-pluto', 86400000);
  assert.notEqual(a, b);
  const snap = [...a];
  E.get('spice-pluto', 172800000); E.getInto('spice-pluto', 172800000, out);
  assert.deepEqual(a, snap, 'retained get() array untouched');
  const s1 = E.getState('spice-earth', 0), s2 = E.getState('spice-earth', 0);
  assert.notEqual(s1, s2); assert.notEqual(s1.p, s2.p); assert.notEqual(s1.v, s2.v);
  exact(s1, s2, 'same epoch same state');
  // Typed-array out works.
  const f = new Float64Array(3);
  assert.equal(E.getInto('spice-earth', 0, f), f);
  exact([...f], E.get('spice-earth', 0), 'Float64Array out');
  // centerOffsetInto / keplerArcInto reuse + exactness.
  const co = [9, 9, 9];
  assert.equal(E.centerOffsetInto('spice-pluto', 0, co), co);
  exact(co, E.centerOffset('spice-pluto', 0), 'centerOffsetInto');
  assert.equal(E.centerOffsetInto('spice-earth', 0, co), null, 'not a barycentre system');
  const arc = { p: [0, 0, 0], v: [0, 0, 0] };
  assert.equal(E.keplerArcInto([7000, 0, 0], [0, 7.5, 0], 398600, 100, arc), arc);
  exact(arc, { p: [6959.364470742286, 748.5481276217788, 0],
               v: [-0.8119520006649619, 7.456458857463556, 0] }, 'keplerArcInto known arc');
  exact(arc, E.keplerArc([7000, 0, 0], [0, 7.5, 0], 398600, 100), 'keplerArcInto == keplerArc');
});

test('102 Into: invalid out / missing epoch is null, out untouched, no throw', async () => {
  const E = await load(standardFetch);
  const out = [7, 7, 7];
  assert.equal(E.getInto('spice-earth', 1e15, out), null, 'outside window');
  assert.deepEqual(out, [7, 7, 7], 'out untouched on null');
  assert.equal(E.getInto('spice-earth', NaN, out), null);
  assert.deepEqual(out, [7, 7, 7]);
  for (const bad of [null, undefined, 'abc', [1, 2], 42, Object.freeze([0, 0, 0])])
    assert.equal(E.getInto('spice-earth', 0, bad), null, `bad out ${String(bad)}`);
  assert.equal(E.getStateInto('spice-earth', 0, null), null);
  assert.equal(E.getStateInto('spice-earth', 0, { p: [0, 0, 0] }), null);
  const shared = [0, 0, 0];
  assert.equal(E.getStateInto('spice-earth', 0, { p: shared, v: shared }), null, 'p===v alias rejected');
  assert.equal(E.keplerArcInto([7000, 0, 0], [0, 7.5, 0], 398600, 100, { p: shared, v: shared }), null);
  assert.equal(E.centerOffsetInto('spice-pluto', 0, null), null);
});

test('102 audit: overflow state is null (fallback), velocity-only overflow keeps get', async () => {
  const E = await load(async path => {
    if (path.endsWith('spice/manifest.json'))
      return resp({ bodies: { 'spice-huge': { file: 'huge.json' }, 'spice-vel': { file: 'vel.json' } } });
    if (path.endsWith('huge.json'))
      return resp({ rows: [[JD0, 1e308, 1e308, 0, 1e308, 0, 0], [JD0 + 1, -1e308, 1e308, 0, -1e308, 0, 0]] });
    if (path.endsWith('vel.json'))
      return resp({ rows: [[JD0, 1.7e308, 0, 0, 0, 0, 0], [JD0 + 1, 1.7e308, 0, 0, 0, 0, 0]] });
    return { ok: false };
  });
  assert.equal(E.get('spice-huge', 43200000), null, 'was [Infinity,0,-1e308]');
  assert.equal(E.getState('spice-huge', 43200000), null);
  const out = [7, 7, 7];
  assert.equal(E.getInto('spice-huge', 43200000, out), null);
  assert.deepEqual(out, [7, 7, 7], 'out untouched on overflow null');
  const p = E.get('spice-vel', 43200000);
  assert.ok(p && p.every(Number.isFinite), 'position finite despite velocity overflow');
  assert.equal(E.getState('spice-vel', 43200000), null, 'velocity overflow is null state');
});

test('102 audit: overflowed moon offset drops correction, never poisons planet', async () => {
  const E = await load(async path => {
    if (path.endsWith('spice/manifest.json'))
      return resp({ bodies: { 'spice-pluto': { file: 'pluto.json' } } });
    if (path.endsWith('pluto.json')) return resp({ rows: rows([4.9e9, 0, 0], [0, 4.6, 0], 10, 0.25) });
    if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json'))
      return resp({ rows: [[JD0, 1e308, 1e308, 0, 0, 0, 0], [JD0 + 1, 1e308, 1e308, 0, 0, 0, 0]] });
    return { ok: false };
  });
  assert.equal(E.centerOffset('spice-pluto', 43200000), null, 'was Inf/NaN offset');
  const p = E.get('spice-pluto', 43200000);
  assert.ok(p && p.every(Number.isFinite), 'uncorrected barycentre, finite');
});

test('102 audit: voyager1 failure does not block voyager2', async () => {
  const E = await load(async path => {
    if (path.endsWith('ephemeris/manifest.json')) return resp({});
    if (path.endsWith('voyager-manifest.json'))
      return resp({ voyager1: { file: 'v1.json' }, voyager2: { file: 'v2.json' } });
    if (path.endsWith('v1.json')) return resp(null); /* was: threw, v2 never attempted */
    if (path.endsWith('v2.json')) return resp({ center: 10, rows: rows([1, 2, 3], [0, 0, 0]) });
    return { ok: false };
  });
  assert.equal(E.voyagerLoaded(), 1);
  assert.ok(E.get('voyager2', 0), 'voyager2 loaded');
});

test('102 audit: manifest key/file length and declared body size bounded', async () => {
  const fetched = [];
  const long = 'a'.repeat(100000) + '.json';
  await load(async path => {
    fetched.push(path);
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ ['k'.repeat(100000)]: { file: 'x.json' }, ok: { file: long } });
    return { ok: false };
  });
  assert.ok(Math.max(...fetched.map(p => p.length)) < 300,
    `no unbounded URL fetched: ${fetched.map(p => p.length)}`);
  // Declared content-length over the cap: body never parsed/landed.
  const E = await load(async path => {
    if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json'))
      return { ok: true, headers: { get: () => '999999999' },
               json: async () => ({ rows: rows([19596, 0, 0], [0, 0.21, 0]) }) };
    return { ok: false };
  });
  assert.equal(E.get('charon', 0), null, 'oversized declared body not landed');
  assert.equal(E.loaded(), 0);
});

test('102 source: no row subarray views, Into API exported', () => {
  assert.ok(!SRC.includes('.subarray('), 'interp/moon edge use index offsets, no view allocs');
  assert.match(SRC, /get,getInto,getState,getStateInto/);
  assert.match(SRC, /centerOffset,centerOffsetInto,keplerArc,keplerArcInto/);
});
