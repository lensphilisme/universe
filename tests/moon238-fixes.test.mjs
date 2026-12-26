/* moon238: entry orange disc (Earth residency alt/LOD frozen) +
 * flown-duration splash-daylight solver. Local only, NO PUSH.
 * Evidence moon237: residency altKm 1.5157, lodNear true,
 * tileResident 18, globeFar false, atmosphere null at every
 * checkpoint orbit->splash; texture queue running 0 / completed
 * frozen 8; server.log zero earth_clouds fetches. Root:
 * attachInner awaited the shared cloud load (queued hires by the
 * globe consumer, held all flight) before globeFar/atmosphere/
 * ready, so driveEarthGroup never posed/LOD'd Earth. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('moon238 continuous Earth ready never waits on cloud texture', () => {
  const s = read('universe-continuous-earth.js');
  assert.doesNotMatch(s, /const cloudLoad=await acquireShared\('assets\/tex\/earth_clouds_2k\.jpg'/);
  assert.match(s, /moon238 entry orange disc root/);
  assert.match(s, /cloudPromise238=acquireShared\('assets\/tex\/earth_clouds_2k\.jpg','continuous-earth-clouds',root\.UniverseRuntime\?\.BASE_TEX_PRIORITY\?\.essential/);
  // shell built hidden with no alphaMap, real map assigns on land,
  // hires atlas never downgraded
  assert.match(s, /const cloudTex=null/);
  assert.match(s, /cloudPromise238\.then\(cloudLoad=>/);
  assert.match(s, /never downgrade it/);
  assert.match(s, /clouds\.material\.alphaMap=ct/);
  // ready/globeFar still built in attachInner after the shell
  const iShell = s.indexOf('cloudPromise238=acquireShared');
  const iReady = s.indexOf('state.globeFar=globeFar;state.ready=true');
  assert.ok(iShell > 0 && iReady > iShell, 'ready built without awaiting cloud');
});

test('moon238 globe clouds queue essential, not hires default', () => {
  const app = read('app.js');
  assert.match(app, /acquireSharedTexture\(TEX_CLOUDS,'globe:earth-clouds',window\.UniverseRuntime\?UniverseRuntime\.BASE_TEX_PRIORITY\.essential:0\)/);
  // essential is gate/hold exempt in promotionAllowed
  const r = read('universe-runtime.js');
  assert.match(r, /if\(priority<=BASE_TEX_PRIORITY\.essential\)return true/);
});

test('moon238 splash daylight scored at flown duration, not Hohmann bound', () => {
  const app = read('app.js');
  const block = app.slice(app.indexOf('/* launch-window-solver:start */'),
    app.indexOf('/* launch-window-solver:end */'));
  assert.match(block, /moon238 flown-duration splash daylight/);
  assert.match(block, /flownSplashDays238=planeDeg<=LC_WINDOW\.thresholdDeg\?52\.8:55\.5/);
  assert.match(block, /const recovery=lcSunAtSite\(flownSplashMs/);
  assert.doesNotMatch(block, /const recovery=lcSunAtSite\(splashMs/);
  assert.match(block, /flown-duration est/);
  assert.match(block, /ballistic splash site varies/);
  // Hohmann bound retained and labelled, not presented as flown
  assert.match(block, /hohmannMissionDays/);
});

test('moon238 solver math: recovery epoch = liftoff + 52.8 d feasible', () => {
  const app = read('app.js');
  const block = app.slice(app.indexOf('/* launch-window-solver:start */'),
    app.indexOf('/* launch-window-solver:end */'));
  const D2R = Math.PI / 180;
  const api = new Function('D2R', block +
    ';return{lcMoonWindowSolve,LC_CAPE};')(D2R);
  const lat = 28.6084 * D2R, lon = -80.6043 * D2R;
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const up0 = norm([Math.cos(lat)*Math.cos(lon), Math.sin(lat), -Math.cos(lat)*Math.sin(lon)]);
  const east0 = norm([-Math.sin(lon), 0, -Math.cos(lon)]);
  const north0 = norm(cross(up0, east0));
  const NOW = Date.UTC(2026, 11, 26, 4, 26, 0);
  const moonR = east0.map(x => x * 384400e3);
  const moonV = norm(cross(north0, moonR)).map(x => x * 1022);
  const deps = {
    bodyInto(id, ms, out) { const p = { earth: [0,0,0], sun: up0.map(x => x * 1.496e11), moon: moonR }[id];
      out[0]=p[0]; out[1]=p[1]; out[2]=p[2]; return out; },
    bodyVelInto(id, ms, out) { const v = id === 'moon' ? moonV : [0,0,0];
      out[0]=v[0]; out[1]=v[1]; out[2]=v[2]; return out; },
    orientation(id, ms) { const th = 2 * Math.PI * (ms - NOW) / 86164000;
      return { x: 0, y: Math.sin(th/2), z: 0, w: Math.cos(th/2) }; },
  };
  const win = api.lcMoonWindowSolve({ nowMs: NOW, incDeg: 28.6084,
    parkingAltKm: 200, lunarOrbitAltKm: 0, deps });
  const best = win.best;
  assert.ok(best.feasible, 'feasible window in analytic geometry');
  assert.equal(best.flownSplashDays, 52.8);
  assert.equal(best.flownSplashMs, best.ms + 52.8 * 86400000);
  assert.ok(best.flownSplashMs > best.splashMs + 30 * 86400000,
    'flown splash well past Hohmann bound');
  assert.ok(best.recovery && Number.isFinite(best.recovery.elevDeg));
});

test('moon238 plane dominates epoch choice, recovery tie-break', () => {
  const app = read('app.js');
  assert.match(app, /plane:35\*Math\.exp\(-Math\.pow\(planeDeg\/4,2\)\)/);
  assert.match(app, /recovery:3\*recovery01/);
  const plane = d => 35 * Math.exp(-((d / 4) ** 2));
  assert.ok(plane(1.2) - plane(5.0) > 3, 'plane gap beats max recovery');
});
