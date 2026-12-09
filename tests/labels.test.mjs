import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Labels from '../universe-labels.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

// labelRectVisible: the whole projected rect must fit, with margin.
test('labels: centred anchor with a small rect is visible', () => {
  assert.equal(Labels.labelRectVisible(0, 0, 0, 50, 10, 390, 844, 4), true);
});

test('labels: behind the camera (ndcZ outside [-1,1]) is hidden', () => {
  assert.equal(Labels.labelRectVisible(0, 0, 1.2, 10, 10, 390, 844, 4), false);
  assert.equal(Labels.labelRectVisible(0, 0, -1.2, 10, 10, 390, 844, 4), false);
  assert.equal(Labels.labelRectVisible(0, 0, 1, 10, 10, 390, 844, 4), true);
});

test('labels: rect crossing any screen edge is hidden, not clipped', () => {
  // Left edge: centre at x=20 with half-width 50 crosses x=0.
  assert.equal(Labels.labelRectVisible(-0.9, 0, 0, 50, 10, 390, 844, 4), false);
  // Right edge.
  assert.equal(Labels.labelRectVisible(0.9, 0, 0, 50, 10, 390, 844, 4), false);
  // Top and bottom edges.
  assert.equal(Labels.labelRectVisible(0, 0.95, 0, 10, 30, 390, 844, 4), false);
  assert.equal(Labels.labelRectVisible(0, -0.95, 0, 10, 30, 390, 844, 4), false);
});

test('labels: the 4 px margin is respected, and a zero viewport hides', () => {
  // Rect ending exactly at the margin line is visible; 1 px past it hides.
  assert.equal(Labels.labelRectVisible(0, 0, 0, 191, 10, 390, 844, 4), true);
  assert.equal(Labels.labelRectVisible(0, 0, 0, 192, 10, 390, 844, 4), false);
  assert.equal(Labels.labelRectVisible(0, 0, 0, 10, 10, 0, 844, 4), false);
});

// spriteScreenHalfSize: perspective size of a camera-facing sprite.
test('labels: sprite half-size shrinks with distance and grows with scale', () => {
  const near = Labels.spriteScreenHalfSize(26, 4.8, 100, 74, 390 / 844, 390, 844);
  const far = Labels.spriteScreenHalfSize(26, 4.8, 1000, 74, 390 / 844, 390, 844);
  assert.ok(near.halfW > far.halfW * 9, `near ${near.halfW} vs far ${far.halfW}`);
  assert.ok(near.halfH > far.halfH * 9);
  const big = Labels.spriteScreenHalfSize(52, 4.8, 100, 74, 390 / 844, 390, 844);
  assert.ok(Math.abs(big.halfW - near.halfW * 2) < 0.01);
});

test('labels: a sprite pressed against the camera exceeds the viewport, so it hides', () => {
  // The pad tag (26 m wide) 5 m from the camera: half-width dwarfs 390 px.
  const half = Labels.spriteScreenHalfSize(26, 4.8, 5, 74, 390 / 844, 390, 844);
  assert.ok(half.halfW > 390, `halfW ${half.halfW}`);
  assert.equal(Labels.labelRectVisible(0, 0, 0, half.halfW, half.halfH, 390, 844, 4), false);
});

test('labels: the pad tag at a normal viewing distance fits and shows', () => {
  // 26 m tag, 300 m away, centred: fits comfortably on a 390 px phone.
  const half = Labels.spriteScreenHalfSize(26, 4.8, 300, 74, 390 / 844, 390, 844);
  assert.equal(Labels.labelRectVisible(0, 0, 0, half.halfW, half.halfH, 390, 844, 4), true);
});

// terrainOccluded: cheap line-of-sight over the terrain height function.
test('labels: flat terrain never occludes, a hill between camera and tag does', () => {
  const flat = () => 0;
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, flat, 5), false);
  const hill = (x) => (x > 30 && x < 70 ? 20 : 0);
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, hill, 5), true);
  // A hill beyond the anchor does not count.
  const beyond = (x) => (x > 120 ? 20 : 0);
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, beyond, 5), false);
  // Gentle undulation below the clearance never hides a label.
  const bump = () => 0.5;
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, bump, 5), false);
  // No height function: fail open, never hide on a missing check.
  assert.equal(Labels.terrainOccluded(0, 2, 0, 100, 6, 0, null, 5), false);
});

// Wiring: the culler must actually run every surface frame, after the
// launch camera is final, and every tag must register for it.
test('labels: tagSprite registers every site tag; culler runs after updateLaunch', () => {
  assert.match(app, /s\.userData\.isSiteTag=true;\(g\.userData\.siteTags=g\.userData\.siteTags\|\|\[\]\)\.push\(s\)/);
  assert.match(app, /function updateSiteTags\(\)\{/);
  assert.match(app, /updateSurface\(dt\); if\(launchActive\)updateLaunch\(dt\); updateSiteTags\(\);/);
  assert.match(app, /labelRectVisible\(tmpV\.x,tmpV\.y,tmpV\.z,half\.halfW,half\.halfH,vw,vh,4\)/);
  assert.match(app, /terrainOccluded\(cam\.x,cam\.y,cam\.z,wx,wy,wz,function\(x,z\)\{return surfHeight\(currentSurf,x,z\);\},5\)/);
});

// fix3 — the isKsc switch-off is gone. Site tags belong to the preset
// site (KSC pad / landing zone): a custom landing hides them with
// _tagOff=true (prior visibility saved in _visBeforeCustom, so restore
// is exact) and restoring the preset site re-shows them with
// _tagOff=false. In the sim itself every tag is hidden outright
// (simNoLabels) — the culler below is kept for an observatory preview.
test('labels: culler respects the labels toggle and the preset-site switch-off', () => {
  assert.match(app, /if\(!labelsOn\)\{if\(s\.visible\)s\.visible=false;s\.userData\._culled=true;dbg\.push\(\{labelsOff:true\}\);return\}/);
  assert.match(app, /if\(s\.userData\._tagOff\)\{if\(s\.visible\)s\.visible=false;dbg\.push\(\{off:true\}\);return\}/);
  // Custom landing: site tags hide, _tagOff set, prior visibility saved.
  assert.match(app, /function _hideForCustom\(o\)\{if\(!o\|\|o\.userData\._visBeforeCustom!==undefined\)return;o\.userData\._visBeforeCustom=o\.visible;o\.visible=false;\}/);
  assert.match(app, /\(grp\.userData\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_hideForCustom\(o\);o\.userData\._tagOff=true\}\)/);
  assert.match(app, /\(L\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_hideForCustom\(o\);o\.userData\._tagOff=true\}\)/);
  // Preset-site restore: tags re-show, _tagOff cleared.
  assert.match(app, /function _showAfterCustom\(o\)\{if\(!o\)return;if\(o\.userData\._visBeforeCustom!==undefined\)o\.visible=o\.userData\._visBeforeCustom;delete o\.userData\._visBeforeCustom;\}/);
  assert.match(app, /\(grp\.userData\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_showAfterCustom\(o\);o\.userData\._tagOff=false\}\)/);
  assert.match(app, /\(L\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_showAfterCustom\(o\);o\.userData\._tagOff=false\}\)/);
  // In the sim every site tag is hidden outright, and the run reports it.
  assert.match(app, /tags\.forEach\(function\(s\)\{if\(s\.visible\)s\.visible=false;s\.userData\._culled=true\}\)/);
  assert.match(app, /simNoLabels:true/);
});

test('labels: tag texture fits its text — long labels shrink the font instead of clipping inside the pill', () => {
  // 'LC-39A · FALCON 9 — walk up and look' at 30 px is ~600 px wide on a
  // 512 px canvas, so it rendered as "39A · FALCON 9 — walk up and lo"
  // even when the sprite was fully on screen. The draw callback must
  // measure and fit the text to the 472 px pill interior, floor 15 px.
  assert.match(app, /var fs=30;x\.font='700 '\+fs\+'px Inter,sans-serif';/);
  assert.match(app, /var tw=x\.measureText\(text\)\.width;/);
  assert.match(app, /if\(tw>472\)\{fs=Math\.max\(15,Math\.floor\(30\*472\/tw\)\);x\.font='700 '\+fs\+'px Inter,sans-serif'\}/);
  assert.match(app, /x\.fillText\(text,w\/2,48\+fs\*0\.36\)/);
});

test('labels: module is loaded before app.js', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('universe-labels.js') !== -1, 'script tag missing');
  // app.js is injected dynamically by renderer-bootstrap.js, so the
  // labels module must precede that bootstrap script.
  assert.ok(html.indexOf('universe-labels.js') < html.indexOf('renderer-bootstrap.js'), 'labels must load before renderer-bootstrap.js (which injects app.js)');
});

// fix3 — NO LABELS IN THE SIMULATION: the label gate must be the same
// predicate as the true-scale gate, not a mode-only check. Orbiting a
// body (simOrbit) and running a real voyage (travelAnim) ARE simulation
// even though mode stays 'solar' while they run; a mode-only check left
// the name tags on during an orbit or a voyage.
test('labels: simViewActive is the true-scale predicate plus launch', () => {
  assert.match(app, /function simViewActive\(\)\{return mode==='launch'\|\|simTrueScaleActive\(\)\}/);
  assert.match(app, /function simTrueScaleActive\(\)\{return mode==='flight'\|\|mode==='surface'\|\|!!simOrbit\|\|!!travelAnim\|\|\(typeof flight!=='undefined'&&flight\.active\)\|\|surfaceActive;\}/);
});

test('labels: updateLabels hides everything while the sim is active', () => {
  assert.match(app, /function updateLabels\(\)\{\s*if\(simViewActive\(\)\)\{hideAllLabels\(\);hideInfoPanel\(\);return\}/);
});

test('labels: the info card can only open outside the sim', () => {
  assert.match(app, /if\(!simViewActive\(\)\)\{infoPanel\.classList\.add\('show'\)/);
});

test('labels: launch-only and dive-transit frames hide labels too', () => {
  assert.match(app, /else if\(launchActive\)\{updateLaunch\(dt\);hideAllLabels\(\);hideInfoPanel\(\);renderer\.render\(scene,camera\)\}/);
  assert.match(app, /UniverseTransit\.frame\(renderer,Math\.min\(rawDt,2\)\)\)\{hideAllLabels\(\);hideInfoPanel\(\)\}/);
});
