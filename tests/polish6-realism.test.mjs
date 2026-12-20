/* Polish6 — realism/textures batch: every-body audit (one real texture
 * globe = surface sky, DEM terrain, angular sizes, no fake fallback).
 * Fixes pinned here: sky site = DEM crop centre for every landable
 * body, painted ring canvas deleted + rings equatorial at true radii,
 * Triton hires unmapped fill, Sun disc asin like every other body.
 * No quality cut: same maps at the same or higher tier everywhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../universe-realism.js');
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');

/* ---------- sky site = DEM site, every landable body ---------- */

function surfSites() {
  const seg = app.slice(app.indexOf('var SURF_SITE={'), app.indexOf('var SURF_CUSTOM_SITE'));
  const out = {};
  for (const m of seg.matchAll(/(\w+):\{lat:(-?[\d.]+),lon:(-?[\d.]+)/g))
    out[m[1]] = { lat: Number(m[2]), lon: Number(m[3]) };
  return out;
}
function realTerrainIds() {
  const m = app.match(/var REAL_TERRAIN=\{([^}]+)\}/);
  assert.ok(m, 'REAL_TERRAIN table found');
  return [...m[1].matchAll(/(\w+):true/g)].map((x) => x[1]);
}

test('every landable body: surface-sky site is its DEM crop centre', () => {
  const sites = surfSites();
  const ids = realTerrainIds();
  assert.equal(ids.length, 15, '15 bodies with a real DEM on file');
  for (const id of ids) {
    const dem = JSON.parse(read(`assets/terrain/${id}.json`));
    assert.ok(Number.isFinite(dem.latitude) && Number.isFinite(dem.longitude),
      `${id} DEM carries its site coordinates`);
    assert.ok(sites[id], `${id} has an explicit SURF_SITE (no equator/prime fallback)`);
    /* Exact, except the Moon: its DEM json rounds the Apollo 11 site
     * to 0.674/23.473 while SURF_SITE keeps the true 0.6741/23.4731
     * (~3 m). Tolerance 0.0002 deg covers that rounding only — Mars
     * was 15 km off before polish6 and would fail this. */
    assert.ok(Math.abs(sites[id].lat - dem.latitude) <= 0.0002, `${id} sky latitude = DEM latitude`);
    assert.ok(Math.abs(sites[id].lon - dem.longitude) <= 0.0002, `${id} sky longitude = DEM longitude`);
    assert.ok(R.BODIES[id]?.landable, `${id} is landable in the realism registry`);
  }
});

test('Titan site stays anti-Saturn (Saturn never rises), Enceladus faces Saturn', () => {
  const sites = surfSites();
  /* Tidally locked moons: lon 0 is the sub-parent meridian in the sync
   * basis, lon 180 the anti-parent meridian. */
  assert.equal(sites.titan.lon, 180, 'Titan DEM site is anti-Saturn, like Huygens');
  assert.equal(sites.dione.lon, 180);
  assert.equal(sites.rhea.lon, 180);
  assert.equal(sites.enceladus.lon, 0, 'Enceladus DEM site is sub-Saturn');
  assert.match(app, /anti-Saturn hemisphere, like the Huygens site/);
});

/* ---------- rings: no painted canvas, equatorial, true radii ---------- */

test('no painted ring texture survives anywhere', () => {
  assert.ok(!app.includes('canvasTex(512,32'), 'random-streak ring canvas deleted');
  assert.ok(!/ring[^;]*Math\.random/.test(app), 'no random ring painting');
  /* Saturn: uniform annulus until the real SSS strip loads; failure
   * leaves the uniform annulus, never a painted substitute. */
  assert.match(app, /color:el\.id==='saturn'\?0xd8c49a:el\.id==='haumea'\?0xe7e5e4:0x9fb4bc/); /* polish10: Haumea uniform annulus too */
  assert.match(app, /queuePlanetTexture\(TEX_RING/, 'real Saturn ring strip still loads');
});

test('rings lie in the equatorial plane at their real radii', () => {
  assert.match(app, /var rInF=el\.id==='saturn'\?1\.149:el\.id==='haumea'\?\(2287-35\)\/797\.5:1\.481,rOutF=el\.id==='saturn'\?2\.404:el\.id==='haumea'\?\(2287\+35\)\/797\.5:2\.001;/,
    'Saturn 1.149-2.404 R, Uranus 1.481-2.001 R, Haumea 2287±35 km (polish10)');
  assert.match(app, /ring\.rotation\.x=Math\.PI\/2; mesh\.add\(ring\)/);
  assert.ok(!app.includes('ring.rotation.z=el.tilt'), 'no fake ring tilt out of the equator');
  assert.ok(!app.includes('Math.PI/2+ (el.id'), 'no fake ring x-offset');
  /* Saturn sky sizing stays consistent with the geometry: the borrowed
   * mesh is scaled by ring outer radius 140,000 km / 58,232 km = 2.404. */
  assert.ok(Math.abs(140000 / R.BODIES.saturn.radiusKm - 2.404) < 0.001);
  assert.match(app, /b\.extF=\(b\.target==='saturn'\)\?2\.404:1;/);
  /* Uranus epsilon-ring outer edge 51,149 km on the 25,559 km
   * equatorial radius; main-ring inner edge ~37,850 km. */
  assert.ok(Math.abs(51149 / 25559 - 2.001) < 0.001);
  assert.ok(Math.abs(37850 / 25559 - 1.481) < 0.001);
});

/* ---------- Triton hires: same unmapped fill as the base map ---------- */

test('Triton hires carries the grey-112 unmapped fill, not a black globe', () => {
  const b = readFileSync(new URL('../assets/tex/hires/triton.jpg', import.meta.url));
  /* Asset pin for the filled file (79.6% of pixels were pure black
   * unmapped data before polish6; after the fill, black<8 is 0.015%
   * JPEG ringing at the fill boundary — measured with PIL, recorded
   * in polish6.md; node has no JPEG decoder to re-measure here). */
  assert.equal(createHash('sha256').update(b).digest('hex'),
    'a744491b4fe46953f97eba9ec4cff1efc8b9ce7c93bd7724dbc42f51998bd69f');
  assert.match(read('assets/tex/README-real-textures.md'),
    /hires file itself now carries the same grey-112 unmapped fill/);
});

/* ---------- angular sizes: asin everywhere, true values ---------- */

test('surface-sky Sun disc uses asin like every other sky body', () => {
  assert.match(app, /var angD=2\*Math\.asin\(Math\.min\(1,695700\/Math\.max\(1,sunDist\)\)\)/); /* polish28: IAU nominal radius */
  assert.ok(!app.includes('2*Math.atan(695700'), 'atan Sun disc is gone');
  assert.match(app, /var ang=2\*Math\.asin\(Math\.min\(1,rad\/dist\)\)/,
    'parent/moon sky discs already asin');
});

test('true angular diameters the surface skies must reproduce', () => {
  const deg = R.angularDiameterDeg;
  assert.ok(Math.abs(deg(6371, 384400) - 1.899) < 0.01, 'Earth from the Moon ~1.90 deg');
  assert.ok(Math.abs(deg(69911, 671034) - 11.96) < 0.05, 'Jupiter from Europa ~12 deg');
  assert.ok(Math.abs(deg(58232, 237948) - 28.33) < 0.05, 'Saturn disc from Enceladus');
  assert.ok(Math.abs(deg(140000, 237948) - 72.08) < 0.1, 'Saturn rings from Enceladus');
  assert.ok(Math.abs(deg(24622, 354760) - 7.96) < 0.05, 'Neptune from Triton ~8 deg');
  assert.ok(Math.abs(deg(695700, 149597870.7) - 0.533) < 0.005, 'Sun from Earth');
  assert.ok(Math.abs(deg(606, 19591) - 3.545) < 0.02, 'Charon from Pluto');
});

/* ---------- one texture per body: hires manifest integrity ---------- */

test('every hires manifest entry is a real file; destination hires list is covered', () => {
  const manifest = JSON.parse(read('assets/tex/hires/manifest.json'));
  for (const [id, e] of Object.entries(manifest)) {
    assert.ok(existsSync(new URL(`../assets/tex/hires/${e.file}`, import.meta.url)),
      `${id} hires file ${e.file} exists`);
    assert.equal(e.width / e.height, 2, `${id} hires is 2:1 equirectangular`);
    for (const tier of e.tiers || [])
      assert.ok(existsSync(new URL(`../assets/tex/hires/${tier.file}`, import.meta.url)),
        `${id} tier ${tier.file} exists`);
  }
  /* deep-local-83: destinationTexture (dead, zero call sites) deleted;
   * hires coverage is the manifest itself + tier selection at the
   * live loadTex/detail call sites (texture-tiers pins those). */
  assert.ok(!app.includes('function destinationTexture('), 'dead destinationTexture stays deleted');
  for (const id of ['earth','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','io','europa','ganymede','callisto','mimas','enceladus','tethys','dione','rhea','iapetus','triton'])
    assert.ok(manifest[id], `hires body ${id} is in the manifest`);
});

test('surface sky borrows the globe mesh itself (globe = surface sky)', () => {
  assert.match(app, /function skyRealObj\(target\)/);
  assert.match(app, /skyBorrowObj\(_sunObj\)/);
  assert.match(app, /var o=b\.target\?skyRealObj\(b\.target\):null;/);
  /* No second texture is loaded for a sky body: discTex is halo-only. */
  const disc = app.slice(app.indexOf('function discTex'), app.indexOf('/* ===== FIX3 (item 12'));
  assert.ok(!/moon|earth|jupiter|saturn|mars|neptune|uranus/.test(disc.replace(/Polish4[\s\S]*?exact same texture object as the Jupiter globe\./, '')),
    'discTex paints no body');
});
