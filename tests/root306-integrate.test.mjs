/* root306 integrator: (i) updateEarthGroupTiles read `view.offset`
 * with no view in scope — the only unresolved `view` in app.js
 * (eslint-scope) — so every destination frame threw
 * 'view is not defined' before any render: red banner + frozen
 * black/teal Moon frames in root306-circ50. View is now a
 * parameter, both callers pass it; Earth view keeps the exact
 * root304 ship-radial up, other destinations use Earth->ship
 * radial. (ii) Live bubble map was Moon-only: Earth setup showed
 * Moon geometry + margin -3,408 while the designer prices +574.
 * Non-Moon now draws missionGeometry/drawMission priced by the
 * same designer plan as Review, labelled schematic; Moon live
 * geometry unchanged. Moonlight law untouched (root303-305
 * tests pin Moon-down exactly 0 / daylight authored). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root306 updateEarthGroupTiles takes view, callers pass it', () => {
  assert.match(app, /function updateEarthGroupTiles\(view\)\{/);
  assert.doesNotMatch(app, /function updateEarthGroupTiles\(\)\{/);
  const calls = app.match(/updateEarthGroupTiles\(([^)]*)\)/g) || [];
  assert.equal(calls.length, 3, calls.join(',')); // definition + 2 callers
  for (const c of calls) assert.equal(c, 'updateEarthGroupTiles(view)');
  // Earth up = view.offset exactly (root304 law); else Earth->ship
  assert.match(app, /const _up306=\(view&&view\.id==='earth'&&view\.offset\)\?view\.offset:/);
  assert.match(app, /lcMoonLight303\(S\.clock\.simMs,_up306\|\|undefined\)/);
  assert.doesNotMatch(app, /lcMoonLight303\(S\.clock\.simMs,view\.offset\)/);
});

test('root306 bubble non-Moon uses designer mission map, Moon live kept', () => {
  assert.match(app, /const _dest306=\(flying\?\(f\.requestedDestination\|\|f\.to/);
  assert.match(app, /if\(_dest306!=='moon'\)\{/);
  assert.match(app, /UniverseWalkthrough\.designerPlan\(\)/);
  assert.match(app, /M\.missionGeometry\(\{destination:_dest306/);
  assert.match(app, /_g306\.kind306='mission';_g306\.planeDeg=null;/);
  assert.match(app, /kind306:'unavailable'/);
  assert.match(app, /MAP UNAVAILABLE — designer plan not ready/);
  // render branch: drawMission + honest schematic label, no plane claim
  assert.match(app, /if\(g\.kind306\)\{/);
  assert.match(app, /M306\.drawMission\(ctx,w,h,g\)/);
  assert.match(app, /designer schematic \(setup Δv, not live remaining\)/);
  // Moon path still liveGeometry + plane title
  assert.match(app, /return M\.liveGeometry\(_mapLiveInput,_mapLiveGeom\);/);
  assert.match(app, /title\.textContent='LIVE — plane '\+g\.planeDeg\.toFixed\(1\)/);
});
