// FIX3 item 16 — FREE LANDING ANYWHERE + ORBIT ONLY WHERE THERE IS NO
// REAL TERRAIN. Proves, from the files on disk and the product source:
//  - the land-or-orbit list is exactly the bodies with a real surveyed
//    ground DEM on file (assets/terrain/<id>.json), and the orbit-only
//    list is exactly the bodies without one (gas giants, Io/Ganymede/
//    Callisto, Phobos/Deimos, Amalthea, Iapetus, Uranian moons, Charon,
//    Proteus, Nereid, Haumea, Makemake, Eris);
//  - Moon/Mars global DEMs are real PDS data (LOLA LDEM_4 / MOLA MEGDR
//    meg004, 4 px/deg) and sample to the right elevations at known places
//    (Apollo 11 matches the local DEM; Olympus Mons is the high point;
//    Hellas is deep; Gale floor matches the known -4.4 km);
//  - every landing gate in app.js reads canLandOn() (picker badge/mode,
//    Land button, flight HUD, Surface list, debug entry);
//  - the landing-location UI exists for every global-DEM body (lat/lon
//    inputs + named spots) and landAtPlace() is body-general, not
//    Earth-hardcoded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../universe-realism.js');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const json = p => JSON.parse(read(p));

function sampleGlobalDem(dem, lat, lon) {
  const w = dem.width, h = dem.height;
  const u = (((lon + 180) % 360) + 360) % 360 / 360 * (w - 1);
  const v = (90 - Math.max(-90, Math.min(90, lat))) / 180 * (h - 1);
  const i = Math.floor(u), j = Math.min(h - 2, Math.floor(v)), a = u - i, b = v - j;
  const at = (x, y) => dem.heights[y * w + ((x % w) + w) % w];
  return at(i, j) * (1 - a) * (1 - b) + at(i + 1, j) * a * (1 - b) + at(i, j + 1) * (1 - a) * b + at(i + 1, j + 1) * a * b;
}

test('land-or-orbit list is exactly the bodies with a real DEM on file', () => {
  const m = app.match(/var REAL_TERRAIN=\{([^}]*)\}/);
  assert.ok(m, 'REAL_TERRAIN table found in app.js');
  const listed = [...m[1].matchAll(/([a-z]+):true/g)].map(x => x[1]);
  const onDisk = readdirSync(new URL('../assets/terrain/', import.meta.url))
    .filter(f => f.endsWith('.json') && !f.includes('global') && !f.includes('region') && !f.includes('site-hd'))
    .map(f => f.replace('.json', ''))
    .filter(id => {const d=json('assets/terrain/'+id+'.json');return Number.isInteger(d.n)&&Array.isArray(d.heights);});
  assert.deepEqual(new Set(listed), new Set(onDisk),
    'REAL_TERRAIN must match the DEM files on disk (no guessing, no drift)');
  assert.equal(listed.length, 15, 'fifteen bodies have a real surveyed DEM');
  for (const id of listed) {
    const d = json('assets/terrain/' + id + '.json');
    assert.ok(Number.isInteger(d.n) && d.n >= 2, id + ' DEM has a grid');
    assert.equal(d.heights.length, d.n * d.n, id + ' DEM heights fill the grid');
    assert.ok(d.heights.every(Number.isFinite), id + ' DEM heights are finite');
  }
});

test('orbit-only bodies have no DEM anywhere and are not landable', () => {
  const noDem = ['jupiter', 'saturn', 'uranus', 'neptune', 'io', 'ganymede', 'callisto',
    'phobos', 'deimos', 'amalthea', 'iapetus', 'miranda', 'ariel', 'umbriel', 'titania',
    'oberon', 'charon', 'proteus', 'nereid', 'haumea', 'makemake', 'eris'];
  for (const id of noDem) {
    assert.ok(!existsSync(new URL('../assets/terrain/' + id + '.json', import.meta.url)),
      id + ' must have no DEM file');
    assert.ok(!app.includes("REAL_TERRAIN") || !new RegExp('\\b' + id + ':true').test(
      app.match(/var REAL_TERRAIN=\{([^}]*)\}/)[1]), id + ' must not be in REAL_TERRAIN');
    assert.equal(R.BODIES[id].landable, false, id + ' must not be landable in the realism registry');
  }
});

test('Moon global DEM is real LOLA data and matches known elevations', () => {
  const dem = json('assets/terrain/moon-global.json');
  assert.equal(dem.width, 1440);
  assert.equal(dem.height, 720);
  assert.equal(dem.spacingDegrees, 0.25);
  assert.match(dem.source, /LRO LOLA/);
  assert.equal(dem.heights.length, 1440 * 720);
  assert.ok(dem.heights.reduce((a, b) => Math.min(a, b), Infinity) < -8000 &&
    dem.heights.reduce((a, b) => Math.max(a, b), -Infinity) > 10000,
    'LOLA range covers the SPA basin and the highlands');
  // Apollo 11 must agree with the local surveyed DEM (mean -1808 m, spawn -1915 m).
  const apollo = sampleGlobalDem(dem, 0.674, 23.473);
  assert.ok(apollo > -2100 && apollo < -1700, 'Apollo 11 global sample ' + apollo.toFixed(0) + ' m');
  const local = json('assets/terrain/moon.json');
  assert.ok(Math.abs(apollo - local.heights.reduce((a, b) => a + b, 0) / local.heights.length) < 200,
    'global Apollo 11 within 200 m of the local DEM mean');
  // South Pole-Aitken basin is deep; Tycho sits below the mare around it.
  assert.ok(sampleGlobalDem(dem, -53, 169) < -3000, 'SPA basin is deep');
  assert.ok(sampleGlobalDem(dem, -43.3, -11.4) < sampleGlobalDem(dem, 32.8, -15.6) + 500,
    'Tycho region is not higher than Mare Imbrium by more than 500 m');
});

test('Mars global DEM is real MOLA data and matches known elevations', () => {
  const dem = json('assets/terrain/mars-global.json');
  assert.equal(dem.width, 1440);
  assert.equal(dem.height, 720);
  assert.equal(dem.spacingDegrees, 0.25);
  assert.match(dem.source, /MOLA/);
  assert.equal(dem.heights.length, 1440 * 720);
  assert.ok(dem.heights.reduce((a, b) => Math.min(a, b), Infinity) < -8000 &&
    dem.heights.reduce((a, b) => Math.max(a, b), -Infinity) > 20000,
    'MOLA range covers Hellas and Olympus Mons');
  // Jezero must agree with the local surveyed DEM (mean -2084 m).
  const jezero = sampleGlobalDem(dem, 18.38, 77.58);
  assert.ok(jezero > -2900 && jezero < -2200, 'Jezero global sample ' + jezero.toFixed(0) + ' m');
  // Olympus Mons is the high point; Hellas is deep; Gale floor is ~-4.4 km.
  assert.ok(sampleGlobalDem(dem, 18.65, -133.8) > 18000, 'Olympus Mons is high');
  assert.ok(sampleGlobalDem(dem, -42.7, 70.5) < -6000, 'Hellas Basin is deep');
  const gale = sampleGlobalDem(dem, -4.6, 137.4);
  assert.ok(gale > -4800 && gale < -4000, 'Gale floor ' + gale.toFixed(0) + ' m');
});

test('every landing gate reads canLandOn()', () => {
  // 2026-12-10: the auto-dive loop and its dive floor are deleted, so
  // their "canLandOn(b.name.toLowerCase())" enumeration is gone with
  // them — every SURVIVING landing gate is listed below and still read.
  assert.ok(!app.includes('canLandOn(b.name.toLowerCase())'), 'dive enumeration is gone');
  for (const needle of [
    "canLandOn(_lid)",           // info-panel Land button
    "canLandOn(b.id)",           // picker badge, mode, footer
    "canLandOn(id)",             // orbit Land button
    "canLandOn(to)",             // travel mode default
    "canLandOn(S.view.currentSurf.id)", // surface bar
    "canLandOn(String(n)",      // catalogue/search gate
    "if(!canLandOn(_id))",       // the central entry gate in enterAtmosphere
  ]) assert.ok(app.includes(needle), 'missing gate: ' + needle);
  assert.ok(!/landable&&SURF/.test(app.replace(/function canLandOn\(id\)\{[^\n]*\n/, '')),
    'no landing gate outside canLandOn() may still use the bare landable&&SURF check');
  assert.ok(!app.includes('canLandOn(T.land'), 'deep-local-98: flight HUD Land gate deleted with flightHud');
  assert.ok(app.includes('REAL_TERRAIN_ORDER'), 'Surface list is built from the terrain inventory');
});

test('landing-location choice exists for every global-DEM body', () => {
  const m = app.match(/var GLOBAL_DEM_FILE=\{([^}]*)\}/);
  assert.ok(m, 'GLOBAL_DEM_FILE found');
  for (const id of ['earth', 'moon', 'mars']) {
    assert.ok(new RegExp(id + ":'" + id + "-global'").test(m[1]), id + ' has a global DEM file');
    assert.ok(existsSync(new URL('../assets/terrain/' + id + '-global.json', import.meta.url)),
      id + '-global.json exists');
  }
  // The picker carries lat/lon inputs; the surface bar carries lat/lon + spots.
  assert.ok(app.includes("getElementById('destLat')"), 'destination picker has a latitude input');
  assert.ok(app.includes("getElementById('destLon')"), 'destination picker has a longitude input');
  assert.ok(app.includes("landAtPlace(p,cfg.id)"), 'surface spot chips land on the current body');
  assert.ok(app.includes("FREE_LAND_SPOTS"), 'named free-landing spots exist');
  // landAtPlace is body-general: no hardcoded Earth group in its body.
  const fn = app.slice(app.indexOf('function landAtPlace(p,bodyId)'));
  assert.ok(!fn.slice(0, 600).includes('surfCache.earth'), 'landAtPlace must not hardcode the Earth group');
  assert.ok(fn.includes('hasGlobalDem(id)'), 'landAtPlace refuses bodies without a global DEM');
  assert.ok(fn.includes('restorePresetSite(id)'), 'preset chip restores the preset site');
});

test('custom landing moves the sky, the walking height and the sights', () => {
  assert.ok(app.includes('SURF_CUSTOM_SITE[cfg.id]={lat:p.lat,lon:p.lon'),
    'chosen spot is recorded for the sky engine');
  assert.ok(app.includes('if(cfg.customTerrain){var _p=cfg.customTerrain.patch'),
    'surfHeight reads the chosen patch');
  assert.ok(app.includes('buildSurfaceSights(cfg);\n updateSurface(0);\n return true;'),
    'custom landing rebuilds sights and re-seats the walker');
  assert.ok(app.includes("if(!cfg.customTerrain){"),
    'preset-site sight chips are suppressed at a chosen spot');
});

test('sim-view gate contract: craft are hidden in surface/flight mode (the drive shoots only when this holds)', () => {
  assert.ok(app.includes("function simTrueScaleActive(){return S.view.mode==='flight'||S.view.mode==='surface'"),
    'surface and flight modes count as the simulation');
  assert.ok(app.includes('if(th==null||th<simPixelAngle()){R.grp.visible=false'),
    'a craft whose true angular size is null or sub-pixel is hidden in the sim');
  assert.ok(app.includes('window.UniverseTrueScaleDiag=function()'),
    'the live sim-gate diagnostic hook exists for drives');
});

test('preset restore snapshots Y heights only (not the interleaved xyz array)', () => {
  const fn = app.slice(app.indexOf('function applyCustomLanding'));
  assert.ok(!fn.slice(0, 1500).includes('Float32Array.from(pos.array)'),
    'the preset snapshot must not store the whole xyz array as heights');
  assert.ok(fn.includes('pos.getY(_yi)'), 'the snapshot extracts Y components one by one');
  const restore = app.slice(app.indexOf('function restorePresetSite'));
  assert.ok(restore.includes('pos.setY(i,pg.y[i])'), 'restore writes the snapshotted Y back per vertex');
});
test('a real globe texture is not terrain: textured moons without a DEM stay orbit-only', () => {
  for (const id of ['io', 'ganymede', 'callisto', 'charon']) {
    assert.ok(existsSync(new URL('../assets/tex/' + id + '_2k.jpg', import.meta.url)) ||
      existsSync(new URL('../assets/tex/hires/' + id + '.jpg', import.meta.url)),
      id + ' has a real globe texture');
    assert.ok(!existsSync(new URL('../assets/terrain/' + id + '.json', import.meta.url)),
      id + ' has no DEM despite its texture');
  }
});

test('custom terrain sampling uses body-specific radii and uncompressed local metres',()=>{
  const dem={width:360,height:181,spacingDegrees:1,heights:Array.from({length:360*181},(_,i)=>Math.floor(i/360)*100)};
  const earth=R.localPatch(dem,0,0,680,65,'earth');
  const moon=R.localPatch(dem,0,0,680,65,'moon');
  const mars=R.localPatch(dem,0,0,680,65,'mars');
  assert.equal(earth.spanM,680);assert.equal(moon.radiusM,1737400);
  assert.ok(Math.abs(moon.sample(0,200))>Math.abs(mars.sample(0,200)));
  assert.ok(Math.abs(mars.sample(0,200))>Math.abs(earth.sample(0,200)));
  assert.ok(Math.abs(earth.sample(0,0))<1e-6);
  assert.ok(app.includes('return _p.sample(x,z);')&&app.includes('var h=patch.sample(x,z);'));
  assert.ok(!app.includes('patch.sample(x*8,z*8)'));
});
