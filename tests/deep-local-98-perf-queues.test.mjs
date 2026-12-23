/* deep-local-98 performance/queue audit gaps (local only,
 * headless; owner device verdict governs). Reproduced first:
 *  - Benchmark: '__proto__' stage vanished into the prototype,
 *    300k samples threw RangeError from spread-max, samples/
 *    route/stage counts unbounded.
 *  - Smoke/deluge: sprite/jets counts unbounded, water drive
 *    uncapped (huge engines -> Infinity jets/steam), NaN profile
 *    poisoned eased state permanently, Infinity wind/dt wrote
 *    NaN group position, fractional stride broke puff cycling.
 *  - Site grade: NaN height/classify/clearance propagated,
 *    blend 0 divided 0/0, per-triangle ids array allocation,
 *    fence extent spread-max.
 *  - Remaining raw parent walks (cabin-hero, road-materials,
 *    vehicle-batch) hung on a cyclic parent graph.
 *  - Regional tiles: collect/hide/visit recursed over tileset
 *    JSON unbounded; tile uri unchecked; attach(null) threw.
 * Finite goldens bit-identical; caps sit far above real counts
 * (smoke 64, deluge 20, Heavy 27 engines) — no quality cut. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const Bench = require('../universe-benchmark.js');
const Smoke = require('../universe-smoke-water.js');
const Grade = require('../universe-site-grade.js');

test('98 benchmark golden, proto stage, bounded samples', () => {
  const samples = [60, 62, 58].map((fps, i) => ({ stage: 'pad', fps,
    frameMs: [16, 15, 17][i], calls: [10, 12, 9][i],
    triangles: [100, 110, 90][i], programs: [5, 6, 4][i] }));
  assert.equal(JSON.stringify(Bench.score(samples, { route: ['pad'] })),
    '{"targetFps":60,"minSamples":3,"stages":{"pad":{"samples":3,' +
    '"medianFps":60,"p95FrameMs":17,"maxCalls":12,"maxTriangles":110,' +
    '"maxPrograms":6,"pass":true}},"missingStages":[],"pass":true,' +
    '"route":["pad"]}');
  const proto = Bench.score(
    samples.map((s) => ({ ...s, stage: '__proto__' })),
    { route: ['__proto__'] });
  assert.equal(proto.stages['__proto__'].samples, 3);
  assert.deepEqual(proto.missingStages, []);
  const big = Array.from({ length: 300000 }, () => ({ stage: 'pad',
    fps: 60, frameMs: 16, calls: 1, triangles: 1, programs: 1 }));
  assert.equal(Bench.score(big, { route: ['pad'] })
    .stages.pad.samples, 200000);
});

test('98 smoke/water goldens, engine cap, finite profiles', () => {
  const s = Smoke.smokeProfile({ throttle: 1, engines: 9, altitudeM: 0,
    flameLengthM: 60, flameWidthM: 10, vapor: 1.5, ageS: 5 });
  assert.equal(s.radiusM, 110);
  assert.equal(s.heightM, 53.8);
  assert.equal(s.puffScaleM, 38.2);
  assert.equal(s.darkFactor, 0.0038659201394728076);
  const w = Smoke.waterProfile({ throttle: 1, engines: 27, altitudeM: 10 });
  assert.equal(w.drive, 1.7320508075688772);
  assert.equal(w.jetHeightM, 41.623066958946424);
  assert.equal(w.steamKgS, 1079.087837837838);
  assert.equal(Smoke.waterProfile({ throttle: 1, engines: 1e9,
    altitudeM: 10 }).drive, w.drive);
  const huge = Smoke.smokeProfile({ throttle: 1, engines: 9,
    flameLengthM: 1e308, flameWidthM: 1e308, vapor: 1.5 });
  assert.ok(Number.isFinite(huge.radiusM));
  assert.ok(Number.isFinite(huge.puffScaleM));
});

test('98 site grade goldens + NaN fail-closed', () => {
  const zone = { minX: -10, maxX: 10, minZ: -10, maxZ: 10,
    cap: 5, blend: 20 };
  assert.equal(Grade.height([zone], 15, 0, 25, 0), 8.125);
  assert.deepEqual(Grade.classify(100, 150, 80), { sand: 0,
    sparseGrass: 0.75, scrub: 0.25, gravel: 0, compactedSoil: 0,
    paved: 0 });
  assert.equal(Grade.clearanceWeight({ zones: [zone] }, 30, 0),
    0.7742375967228038);
  assert.equal(Grade.height([zone], NaN, 0, 25, 0), 25);
  assert.equal(Grade.height([{ ...zone, blend: 0 }], 15, 0, 25, 0), 25);
  assert.equal(Grade.classify(NaN, 0, 0).paved, 1);
  assert.equal(Grade.classify(100, 150, 80, NaN).paved, 1);
  assert.equal(Grade.clearanceWeight({ zones: [zone] }, NaN, 0), 0);
  assert.equal(Grade.segmentHits({ x: NaN, z: 0 }, { x: 1, z: 1 },
    zone), true);
});

test('98 parent walks and regional recursion are bounded', () => {
  for (const f of ['universe-cabin-hero.js', 'universe-road-materials.js',
    'universe-vehicle-batch.js']) {
    assert.match(read(f), /deep-local-98/, f);
    assert.ok(!/while\(p\)\{/.test(read(f)), f + ' raw parent loop');
  }
  const regional = read('universe-regional-tiles.js');
  assert.ok(!/children\.forEach\(collect\)/.test(regional));
  assert.ok(!/for\(const c of t\.children\|\|\[\]\)hide\(c\)/.test(regional));
  assert.match(regional, /Tile uri rejected/);
  assert.match(read('tools/shell.html'), /2026-12-23-deep-local-186/);
});
