import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

// fix3 — NO LABELS, NO OBSERVATORY PANELS IN THE SIMULATION (user rule,
// 2026-12-08; governing rule: every object as in real life). The real
// simulation is flight, surface and launch mode — plus orbiting a body
// and running a real voyage, which ARE simulation even though mode stays
// 'solar' while they run. In those modes the sky must show objects as
// they truly are: no floating name tags on planets, moons or spacecraft,
// and no observatory info card. The flight HUD, flight controls and
// arrival messages are interface and are untouched by these gates.
test('sim-view: simViewActive is the true-scale predicate plus launch', () => {
  assert.match(app, /function simViewActive\(\)\{return S\.view\.mode==='launch'\|\|simTrueScaleActive\(\)\}/);
  assert.match(app, /function simTrueScaleActive\(\)\{return S\.view\.mode==='flight'\|\|S\.view\.mode==='surface'\|\|!!S\.flight\.simOrbit\|\|!!S\.flight\.travelAnim\|\|S\.view\.surfaceActive;\}/); /* deep-local-101 dead flight.active term excised */
  assert.doesNotMatch(app, /typeof flight!=='undefined'&&flight\.active/);
});

test('sim-view: updateLabels hides every label and the info card in the sim, and restores the labels container in the observatory', () => {
  assert.match(app, /function updateLabels\(\)\{\s*if\(simViewActive\(\)\)\{hideAllLabels\(\);hideInfoPanel\(\);return\}/);
  assert.match(app, /wantDisplay=labelsOn\?'':'none'/);
});

test('sim-view: hideAllLabels hides each label item and the labels container', () => {
  assert.match(app, /function hideAllLabels\(\)\{if\(labelsHidden\)return;labelsHidden=true;labelItems\.forEach\(hideLabel\);/);
});

test('sim-view: showInfo is a no-op in Simulation, records selection in Observation', () => {
  assert.match(app, /if\(!simViewActive\(\)\)\{infoPanel\?\.classList\.add\('show'\);armSheet\(infoPanel\);if\(window\.innerWidth<=700\)sidePanel\?\.classList\.remove\('show'\)\}/); /* split-DOM guards */
  // deep-local-49: Simulation early-returns before any observatory DOM;
  // Observation still sets the selection first.
  assert.match(app, /function showInfo\(ud\)\{if\(typeof isSimulationEntry==='function'&&isSimulationEntry\(\)\)return; \/\* deep-local-49 \*\/selected=ud;/);
});

test('sim-view: surface frames hide labels and the info card (updateLabels does not run while surfaceActive)', () => {
  assert.match(app, /updateSiteTags\(\); hideAllLabels\(\); hideInfoPanel\(\); if\(!qaMode\)\{const L=S\.flight\.launchActive\?lcSurf\(\):null;if\(!L\?\.assetLoading\)\{renderSurfaceFrame\(\)/);
});

test('sim-view: site tags never render in the surface sim — every tag is hidden and reported as such', () => {
  // deep-local-97: pooled for-loop hide-all (no forEach closure).
  assert.match(app, /for\(var _ti=0;_ti<tags\.length;_ti\+\+\)\{var _s=tags\[_ti\];/);
  assert.match(app, /if\(_s\.visible\)_s\.visible=false;/);
  assert.match(app, /_s\.userData\._culled=true;\}/);
  assert.match(app, /window\.UniverseLabelCull=\{surface:S\.view\.currentSurf\.id,labelsOn:labelsOn,simNoLabels:true,/);
});

test('sim-view: read-only verification handle exposes camera, scene, mode and Saturn ring geometry', () => {
  assert.match(app, /window\.UniverseSimDebug=\{/);
  assert.match(app, /saturnRing:function\(\)\{var rec=planetRecs\.saturn;/);
  assert.match(app, /innerFactor:ring\.geometry\.parameters\.innerRadius\/rec\.el\.vr,/);
  assert.match(app, /outerFactor:ring\.geometry\.parameters\.outerRadius\/rec\.el\.vr/);
});

test('sim-view: Saturn ring factors are the true edges (D-ring inner 1.149, outer 2.404)', () => {
  assert.match(app, /var rInF=el\.id==='saturn'\?1\.149:el\.id==='haumea'\?\(2287-35\)\/797\.5:1\.481,rOutF=el\.id==='saturn'\?2\.404:el\.id==='haumea'\?\(2287\+35\)\/797\.5:2\.001;/);
});
