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
  assert.match(app, /updateSurface\(dt\); if\(S\.flight\.launchActive\)updateLaunch\(dt\); updateSiteTags\(\);/);
  // deep-local-97: the (still unreachable) culler loop moved to
  // UniverseLabels.cullSiteTags with pooled scratch; app.js wires the
  // pooled view/scratch and the one height closure.
  assert.match(app, /window\.UniverseLabelCull=L\.cullSiteTags\(tags,_tagCullView,_tagCullScratch\);/);
  assert.match(app, /heightAt:function\(x,z\)\{return surfHeight\(_tagCullView\._surf,x,z\);\}/);
  const labelsSrc = read('universe-labels.js');
  assert.match(labelsSrc, /labelRectVisible\(vec\.x,vec\.y,vec\.z,\s*half\.halfW,half\.halfH,v\.vw,v\.vh,4\)/);
  assert.match(labelsSrc, /terrainOccluded\(v\.camX,v\.camY,v\.camZ,wx,wy,wz,\s*v\.heightAt,5\)/);
});

// fix3 — the isKsc switch-off is gone. Site tags belong to the preset
// site (KSC pad / landing zone): a custom landing hides them with
// _tagOff=true (prior visibility saved in _visBeforeCustom, so restore
// is exact) and restoring the preset site re-shows them with
// _tagOff=false. In the sim itself every tag is hidden outright
// (simNoLabels) — the culler below is kept for an observatory preview.
test('labels: culler respects the labels toggle and the preset-site switch-off', () => {
  // deep-local-97: off/labels-off decisions now in cullSiteTags
  // (golden-tested in deep-local-97-tag-culler.test.mjs).
  const labelsSrc2 = read('universe-labels.js');
  assert.match(labelsSrc2, /if\(rec\.off\)\{/);
  assert.match(labelsSrc2, /if\(!v\.labelsOn\)\{/);
  // Custom landing: site tags hide, _tagOff set, prior visibility saved.
  assert.match(app, /function _hideForCustom\(o\)\{if\(!o\|\|o\.userData\._visBeforeCustom!==undefined\)return;o\.userData\._visBeforeCustom=o\.visible;o\.visible=false;\}/);
  assert.match(app, /\(grp\.userData\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_hideForCustom\(o\);o\.userData\._tagOff=true\}\)/);
  assert.match(app, /\(L\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_hideForCustom\(o\);o\.userData\._tagOff=true\}\)/);
  // Preset-site restore: tags re-show, _tagOff cleared.
  assert.match(app, /function _showAfterCustom\(o\)\{if\(!o\)return;if\(o\.userData\._visBeforeCustom!==undefined\)o\.visible=o\.userData\._visBeforeCustom;delete o\.userData\._visBeforeCustom;\}/);
  assert.match(app, /\(grp\.userData\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_showAfterCustom\(o\);o\.userData\._tagOff=false\}\)/);
  assert.match(app, /\(L\.siteTags\|\|\[\]\)\.forEach\(function\(o\)\{_showAfterCustom\(o\);o\.userData\._tagOff=false\}\)/);
  // In the sim every site tag is hidden outright, and the run reports it.
  // deep-local-97: pooled for-loop hide-all (no forEach closure).
  assert.match(app, /for\(var _ti=0;_ti<tags\.length;_ti\+\+\)\{var _s=tags\[_ti\];/);
  assert.match(app, /if\(_s\.visible\)_s\.visible=false;/);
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

// labelFade: pills fade out before touching a viewport edge or UI rect
// (2026-12-12: "Neptune"/"Pluto" rendered half under the right bubble
// rail, "Makemake" clipped at the left edge, both at full opacity).
test('labels: fade is 1 in open space, 0 at the edge and under UI', () => {
  const rail = [{ l: 334, t: 342, r: 382, b: 502 }]; // phone bubble rail
  // Centre of a 390x844 phone, no UI near: fully visible.
  assert.equal(Labels.labelFade(195, 422, 30, 11, 390, 844, rail, 24, 2), 1);
  // Pill centre under the rail: transparent, never slides underneath.
  assert.equal(Labels.labelFade(355, 403, 30, 11, 390, 844, rail, 24, 2), 0);
  // Pill right edge exactly at the rail (pad 2): transparent.
  assert.equal(Labels.labelFade(334 - 2 - 30, 403, 30, 11, 390, 844, rail, 24, 2), 0);
  // Approaching the rail: partial, and nearer means fainter.
  const far = Labels.labelFade(270, 403, 30, 11, 390, 844, rail, 24, 2);
  const near = Labels.labelFade(290, 403, 30, 11, 390, 844, rail, 24, 2);
  assert.ok(far > near && near > 0, `far ${far} near ${near}`);
  // Pinned to the left viewport edge (anchor off-screen): transparent
  // instead of a detached clipped pill; 24px of clearance: full.
  assert.equal(Labels.labelFade(-10, 422, 30, 11, 390, 844, [], 24, 2), 0);
  assert.equal(Labels.labelFade(30, 422, 30, 11, 390, 844, [], 24, 2), 0);
  assert.equal(Labels.labelFade(54, 422, 30, 11, 390, 844, [], 24, 2), 1);
  const edge = Labels.labelFade(42, 422, 30, 11, 390, 844, [], 24, 2);
  assert.ok(edge > 0 && edge < 1, `edge ${edge}`);
  // Anchor dragged far past the right edge stays faded (no reappear).
  assert.equal(Labels.labelFade(900, 422, 30, 11, 390, 844, [], 24, 2), 0);
  // Degenerate inputs hide.
  assert.equal(Labels.labelFade(195, 422, 30, 11, 0, 844, [], 24, 2), 0);
  assert.equal(Labels.labelFade(NaN, 422, 30, 11, 390, 844, [], 24, 2), 0);
});

test('labels: fade wiring — cached rects, no layout reads per frame, change-only opacity', () => {
  // Rects are measured inside the key-guarded measureLabelClear only.
  assert.match(app, /var labelUiRects=\[\];/);
  assert.match(app, /document\.querySelectorAll\(LABEL_UI_SELECTORS\)\.forEach/);
  assert.match(app, /#bubbleRail/);
  const upd = app.slice(app.indexOf('function updateLabels()'),
    app.indexOf('/* Package B — site-tag culling'));
  assert.ok(upd.length > 0);
  assert.doesNotMatch(upd, /getBoundingClientRect/);
  assert.match(upd, /UniverseLabels\.labelFade\(ax,Math\.min\(ay,yBot\)-20,halfW-4,11,innerWidth,innerHeight,labelUiRects,24,2\)\*pen/);
  assert.match(upd, /if\(fadePre<=0\.05\)\{hideLabel\(it\);return\}/);
  assert.match(upd, /var op=Math\.round\(fade\*20\)\/20;/);
  assert.match(upd, /if\(it\._op!==op\)\{it\._op=op;it\.el\.style\.opacity=op\}/);
  // Chrome hidden to its tab frees the top band for labels again.
  assert.match(app, /else if\(_bc\.contains\('chrome-hidden'\)\)labelTopClear=66;/);
});

test('labels: module is loaded before app.js', () => {
  const html = read('tools/shell.html');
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
  assert.match(app, /function simViewActive\(\)\{return S\.view\.mode==='launch'\|\|simTrueScaleActive\(\)\}/);
  assert.match(app, /function simTrueScaleActive\(\)\{return S\.view\.mode==='flight'\|\|S\.view\.mode==='surface'\|\|!!S\.flight\.simOrbit\|\|!!S\.flight\.travelAnim\|\|S\.view\.surfaceActive;\}/); /* deep-local-101 dead flight.active term excised */
  assert.doesNotMatch(app, /typeof flight!=='undefined'&&flight\.active/);
});

test('labels: updateLabels hides everything while the sim is active', () => {
  assert.match(app, /function updateLabels\(\)\{\s*if\(simViewActive\(\)\)\{hideAllLabels\(\);hideInfoPanel\(\);return\}/);
});

test('labels: the info card can only open outside the sim', () => {
  assert.match(app, /if\(!simViewActive\(\)\)\{infoPanel\?\.classList\.add\('show'\);armSheet\(infoPanel\);if\(window\.innerWidth<=700\)sidePanel\?\.classList\.remove\('show'\)\}/); /* split-DOM guards */
});

test('labels: launch-only frames hide labels; dive-transit deleted', () => {
  assert.match(app, /else if\(S\.flight\.launchActive\)\{S\.frame\.route='launch';updateLaunch\(dt\);hideAllLabels\(\);hideInfoPanel\(\);if\(typeof isSimulationEntry==='function'&&isSimulationEntry\(\)\)\{if\(S\.view\.destinationView\)renderDestinationFrame\(\);[\s\S]*?\}else renderer\.render\(scene,camera\)\}/); /* deep-local-34: observatory scene never renders in Simulation */
  assert.doesNotMatch(app, /UniverseTransit|S\.frame\.route='transit'/, 'deep-local-98: transit frame deleted both worlds');
  assert.match(app, /function startObserverTransit\(from,to,opts\)/, 'live Observation fly preserved');
});
