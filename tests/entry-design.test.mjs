import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const html = read('index.html');
const css = read('style.css');

/* Entry homepage + loading gate design (owner 2026-12-14): orbital front,
   cinematic loading steps. Real assets only, honest mode wording, ring
   progress from measured bytes only — never a fake percentage. */

test('entry homepage: orbital front from existing real assets only', () => {
  assert.match(html, /class="entry-sky"/, 'orbital front layer exists');
  assert.match(html, /class="entry-earth"/, 'Earth limb exists');
  assert.match(html, /class="entry-orbit"/, 'orbit ring exists');
  for (const asset of [
    'assets/tex/earth_daymap_2k.jpg',
    'assets/tex/earth_nightmap_2k.jpg',
    'assets/ds/milky-way-center.jpg',
    'assets/tex/falcon_dragon.jpg',
  ]) {
    assert.ok(css.includes(asset), 'entry uses existing real asset ' + asset);
    assert.ok(existsSync(new URL('../' + asset, import.meta.url)), asset + ' exists in repo');
  }
  // No new imagery is introduced: every url() in the entry/gate CSS block
  // points at one of the four existing files above.
  const block = css.slice(css.indexOf('Entry homepage + loading gate'),
    css.indexOf('/* Simulation uses the actual observatory clock DOM'));
  const urls = [...block.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(urls.length >= 4, 'entry imagery is wired');
  for (const u of urls) assert.ok([
    'assets/tex/earth_daymap_2k.jpg',
    'assets/tex/earth_nightmap_2k.jpg',
    'assets/ds/milky-way-center.jpg',
    'assets/tex/falcon_dragon.jpg',
  ].includes(u), 'no new/fake entry imagery: ' + u);
  assert.doesNotMatch(block, /backdrop-filter/, 'no backdrop blur over a live canvas');
});

test('entry homepage: honest mode wording matches mode separation', () => {
  assert.match(html, /BYPASS · NO FUEL, NO COST/, 'Observation is the no-fuel bypass');
  assert.match(html, /Teleport or fly anywhere/, 'Observation teleports or flies');
  assert.match(html, /REAL PHYSICS · FUEL &amp; GUIDANCE/, 'Simulation is real physics');
  assert.match(html, /Declare your fuel/, 'Simulation declares fuel');
  assert.match(html, /physics decides/, 'Simulation outcome is physics');
  // Wiring unchanged: same ids the choose() handler binds.
  assert.match(html, /id="entryPickObservation"/);
  assert.match(html, /id="entryPickSimulation"/);
  assert.match(app, /getElementById\('entryPickObservation'\)/);
  assert.match(app, /getElementById\('entryPickSimulation'\)/);
});

test('entry homepage: phone fits without scroll, motion is reducible', () => {
  assert.match(css, /#entryPicker\{position:fixed;inset:0;[^}]*overflow:hidden/, 'picker never scrolls');
  assert.match(css, /\.entry-choices\{grid-template-columns:1fr;gap:12px\}/, 'phone stacks the choices');
  assert.match(css, /\.entry-earth-night\{display:none\}/, 'phone skips the night-map download');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.entry-sat,\.entry-earth-day\{animation:none\}/,
    'reduced motion stops entry animation');
  assert.match(css, /\.entry-choice:hover,\.entry-choice:focus-visible/, 'hover and keyboard focus states');
});

test('loading gate: orbit ring shows measured progress only', () => {
  assert.match(app, /id="launchRingWrap"/, 'ring exists in gate markup');
  assert.match(app, /id="launchStages"/, 'named stages exist');
  assert.match(app, /function paintGateRing\(p,valid,pct\)/, 'ring painter exists');
  // Fraction comes from verified bytes or completed assemblies only.
  assert.match(app, /if\(valid\)frac=Math\.max\(0,Math\.min\(1,p\.done\/p\.total\)\)/);
  assert.match(app, /else if\(p\.steps&&p\.completed!==undefined\)frac=/);
  assert.match(app, /wrap\.classList\.add\('indeterminate'\)/, 'unknown progress is indeterminate, not faked');
  assert.match(css, /\.gate-ringwrap\.indeterminate svg\{animation:gateSpin/, 'indeterminate arc rotates');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.gate-ringwrap\.indeterminate svg/, 'reduced motion respected');
});

test('loading gate: stages map from the real loader labels', () => {
  assert.match(app, /var GATE_STAGE_RULES=\[\[\/terrain\/i,1\],\[\/launchpad\/i,2\],\[\/tower\/i,3\],\[\/first stage\/i,4\],\[\/upper stage\|dragon\/i,5\]/);
  assert.match(app, /function gateStageIndex\(label\)/);
  for (const stage of ['Device &amp; saved assets', 'Measured terrain', 'Launchpad',
    'Tower &amp; launch complex', 'First stage', 'Upper stage &amp; Crew Dragon',
    'Flight systems', 'First frame']) {
    assert.ok(app.includes('<li>' + stage + '</li>'), 'stage listed: ' + stage);
  }
  // Existing truthful readouts and escape routes survive the redesign.
  for (const id of ['launchProgressPhase', 'launchProgressCount', 'launchProgressBar',
    'launchProgressBytes', 'launchProgressCache', 'launchProgressETA',
    'launchProgressElapsed', 'launchAssetRetry', 'launchAssetBack',
    'launchAssetReturnFlight', 'launchAssetRestoreRetry']) {
    assert.ok(app.includes('id="' + id + '"'), 'gate keeps #' + id);
  }
  assert.match(app, /Original Falcon and tower\. No substitute models\./);
});

test('initial loading veil: orbital ring, reduced-motion safe', () => {
  assert.match(html, /id="appLoading"[^>]*><span class="ring"/, 'appLoading has the orbit ring');
  assert.match(html, /@media\(prefers-reduced-motion:reduce\)\{#appLoading \.ring\{animation:none\}\}/);
});
