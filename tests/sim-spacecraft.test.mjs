import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-sim.js';
const S = globalThis.UniverseSim;

// Voyager 1: 172.5801 AU on 2026-12-08, +3.56109 AU/yr, lon 256.7892, lat 35.1596
// (fit to the cached JPL Horizons vectors, polish18; the old lon/lat
// 255/33 sat 2.7 deg off the cache).
const V1 = { refAU: 172.5801, auPerYr: 3.56109, lon: 256.7892, lat: 35.1596, ref: Date.parse('2026-12-08') };
// Voyager 2: 144.6765 AU on 2026-12-08, +3.17429 AU/yr, lon 290.7308, lat -38.5426 (polish18 cache fit).
const V2 = { refAU: 144.6765, auPerYr: 3.17429, lon: 290.7308, lat: -38.5426, ref: Date.parse('2026-12-08') };

test('escape craft sits at its reference distance on the reference date', () => {
  const s = S.escapeCraftState(V1.refAU, V1.auPerYr, V1.lon, V1.lat, V1.ref, V1.ref);
  assert.ok(Math.abs(s.au - 172.5801) < 1e-9);
  assert.ok(Math.abs(S.vNorm(s.position) - 172.5801 * S.AU) / (172.5801 * S.AU) < 1e-12);
});

test('escape craft direction matches ecliptic lon/lat in the scene frame', () => {
  const s = S.escapeCraftState(V1.refAU, V1.auPerYr, V1.lon, V1.lat, V1.ref, V1.ref);
  const d = s.direction;
  // Scene frame is (x, z_ecl, -y_ecl), exactly like keplerAU: ecliptic
  // longitude lon maps to scene (cos lat * cos lon, sin lat, -cos lat * sin lon).
  // The minus sign is what puts the craft at ecliptic longitude +lon (256.7892 deg
  // for Voyager 1, verified live against JPL Horizons 2026-12-08); without it
  // the craft renders at -lon (105 deg) and Earth-relative distances read ~1.5 AU short.
  const lat = 35.1596 * Math.PI / 180, lon = 256.7892 * Math.PI / 180;
  assert.ok(Math.abs(d[0] - Math.cos(lat) * Math.cos(lon)) < 1e-12);
  assert.ok(Math.abs(d[1] - Math.sin(lat)) < 1e-12);
  assert.ok(Math.abs(d[2] - (-Math.cos(lat) * Math.sin(lon))) < 1e-12);
  assert.ok(Math.abs(S.vNorm(d) - 1) < 1e-12);
});

test('escape craft gains exactly its stated rate per year', () => {
  const yr = 365.25 * 86400000;
  const s0 = S.escapeCraftState(V1.refAU, V1.auPerYr, V1.lon, V1.lat, V1.ref, V1.ref);
  const s1 = S.escapeCraftState(V1.refAU, V1.auPerYr, V1.lon, V1.lat, V1.ref, V1.ref + yr);
  assert.ok(Math.abs((s1.au - s0.au) - 3.56109) < 1e-9);
  // Voyager 2: same check with its own rate.
  const t0 = S.escapeCraftState(V2.refAU, V2.auPerYr, V2.lon, V2.lat, V2.ref, V2.ref);
  const t1 = S.escapeCraftState(V2.refAU, V2.auPerYr, V2.lon, V2.lat, V2.ref, V2.ref + yr);
  assert.ok(Math.abs((t1.au - t0.au) - 3.17429) < 1e-9);
  assert.ok(Math.abs(t0.au - 144.6765) < 1e-9);
});

test('escape craft velocity is radial at the stated rate in m/s', () => {
  const s = S.escapeCraftState(V1.refAU, V1.auPerYr, V1.lon, V1.lat, V1.ref, V1.ref);
  // 3.56109 AU/yr in m/s
  const expect = 3.56109 * S.AU / (365.25 * 86400);
  assert.ok(Math.abs(s.speedMps - expect) < 1e-6);
  assert.ok(Math.abs(S.vNorm(s.velocity) - s.speedMps) < 1e-6);
  // Velocity is parallel to position (purely radial escape).
  const cross = S.vCross(s.position, s.velocity);
  assert.ok(S.vNorm(cross) / (S.vNorm(s.position) * s.speedMps) < 1e-12);
});

test('New Horizons reference: 66.25 AU, 2.86 AU/yr', () => {
  const ref = Date.parse('2026-12-08');
  const s = S.escapeCraftState(66.25, 2.86, 288.55, 2.0, ref, ref); /* polish38: direction refit to 2026-12-14 Horizons state (was 287/-4) */
  assert.ok(Math.abs(s.au - 66.25) < 1e-9);
  assert.ok(Math.abs(s.speedMps - 2.86 * S.AU / (365.25 * 86400)) < 1e-6);
});
