/* root278 CONTACT DATUM (local only, headless).
 * Fault (root277 product splash): contact lat 27.483,
 * lon -113.300 (Baja land), altitudeM -1021, capsule not
 * visible, frame = terrain-patch interior. Mean radius is
 * not the surface: local datum = reference-ellipsoid
 * radius along the geocentric direction + DEM elevation
 * (Earth ocean clamped to 0). UniverseRealism.contactDatum
 * is the single source; altitude above it is ~0 at DEM
 * contact at Baja land, Pacific ocean and Kansas alike,
 * while mean-radius altitude is off by kilometres. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-realism.js');
const R = globalThis.UniverseRealism;
const dem = JSON.parse(fs.readFileSync(
  new URL('../assets/terrain/earth-global.json', import.meta.url), 'utf8'));

const SITES = [
  ['Baja land (root277 contact)', 27.4828, -113.2996, 'land'],
  ['Pacific ocean', 0, -150, 'water'],
  ['Kansas land', 39, -98, 'land'],
];

test('root278 datum at Baja/ocean/Kansas: contact altitude ~0', () => {
  for (const [name, lat, lon, kind] of SITES) {
    const d = R.contactDatum(dem, lat, lon, 'earth');
    assert.ok(d, name);
    assert.equal(d.kind, kind, name + ' kind');
    assert.equal(d.datumRadiusM, d.ellipsoidRadiusM + d.terrainM, name);
    assert.equal(d.surfaceRadiusKm, d.datumRadiusM / 1000, name);
    /* Capsule physics range at DEM contact = datum radius. */
    const at = R.contactDatum(dem, lat, lon, 'earth', d.datumRadiusM);
    assert.ok(Math.abs(at.altitudeM) < 1e-6,
      name + ' contact altitude ' + at.altitudeM);
    assert.equal(at.buriedM, 0, name + ' not buried');
    console.log(name, 'terrainM', d.terrainM.toFixed(1),
      'ellipsoidM', d.ellipsoidRadiusM.toFixed(1),
      'datumM', d.datumRadiusM.toFixed(1),
      'meanOffsetM', d.meanOffsetM.toFixed(1),
      'meanAltAtContactM', at.meanAltitudeM.toFixed(1));
  }
  const baja = R.contactDatum(dem, 27.4828, -113.2996, 'earth');
  const ocean = R.contactDatum(dem, 0, -150, 'earth');
  const kansas = R.contactDatum(dem, 39, -98, 'earth');
  assert.equal(ocean.terrainM, 0, 'ocean datum is sea level');
  assert.ok(Math.abs(ocean.ellipsoidRadiusM - 6378137) < 1, 'equator eq radius');
  /* Mean-radius error is kilometre-scale and sign-changing:
   * that is the burial/float fault, not a rounding issue. */
  assert.ok(baja.meanOffsetM > 2500 && baja.meanOffsetM < 3400,
    'Baja datum above mean sphere ' + baja.meanOffsetM.toFixed(0));
  assert.ok(ocean.meanOffsetM > 7000, 'ocean datum above mean');
  assert.ok(kansas.meanOffsetM < -500 && kansas.meanOffsetM > -1500,
    'Kansas datum below mean sphere ' + kansas.meanOffsetM.toFixed(0));
});

test('root278 descent is continuous: no teleport to datum', () => {
  const d = R.contactDatum(dem, 27.4828, -113.2996, 'earth');
  let prev = Infinity;
  for (let alt = 2000; alt >= 0; alt -= 100) {
    const s = R.contactDatum(dem, 27.4828, -113.2996, 'earth',
      d.datumRadiusM + alt);
    assert.ok(Math.abs(s.altitudeM - alt) < 1e-6);
    assert.ok(s.altitudeM < prev, 'monotonic descent');
    assert.ok(prev === Infinity || prev - s.altitudeM <= 100.001,
      'no jump larger than the descent step');
    prev = s.altitudeM;
  }
  assert.equal(prev, 0, 'ends exactly on datum');
  /* Datum itself is continuous in lat/lon (bilinear DEM):
   * a 100 m ground drift cannot step the surface. */
  const a = R.contactDatum(dem, 27.4828, -113.2996, 'earth');
  const b = R.contactDatum(dem, 27.4837, -113.2986, 'earth');
  assert.ok(Math.abs(b.datumRadiusM - a.datumRadiusM) < 50,
    'datum step over ~140 m drift ' +
    Math.abs(b.datumRadiusM - a.datumRadiusM).toFixed(1) + ' m');
});

test('root278 localPatch carries datum; centre height is datum', () => {
  const p = R.localPatch(dem, 27.4828, -113.2996, 6000, 33, 'earth');
  const d = R.contactDatum(dem, 27.4828, -113.2996, 'earth');
  assert.ok(p);
  assert.equal(p.datumRadiusM, d.datumRadiusM);
  assert.equal(p.meanOffsetM, d.meanOffsetM);
  assert.ok(Math.abs(p.sample(0, 0)) < 1e-6, 'patch centre on datum');
  assert.equal(p.baseElevationM, d.terrainM);
});

test('root278 no DEM / bad input is honest, never mean-radius fake', () => {
  const d = R.contactDatum(null, 27.4828, -113.2996, 'earth');
  assert.equal(d.terrainM, null);
  assert.equal(d.kind, 'unknown');
  assert.equal(d.datumRadiusM, d.ellipsoidRadiusM);
  assert.equal(R.contactDatum(dem, NaN, 0, 'earth'), null);
  assert.equal(R.contactDatum(dem, 0, 0, 'nope'), null);
  assert.ok(Math.abs(R.ellipsoidRadiusM('earth', 90) - 6356752) < 1);
  assert.ok(Math.abs(R.ellipsoidRadiusM('earth', 0) - 6378137) < 1);
});

test('root278 return-visual reports datum, pose code untouched', () => {
  const src = fs.readFileSync(
    new URL('../universe-return-visual.js', import.meta.url), 'utf8');
  assert.match(src, /contactDatum:set\._contactDatum\|\|null/);
  assert.match(src, /altitudeM:snapshot\.rangeM-snapshot\.datumRadiusM/);
});
