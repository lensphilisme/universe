import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const html = read('index.html');
const pickerJs = read('picker.js');
const css = read('picker.css');
const worldCss = read('style.css');

/* Entry homepage hero ring + loading gate (owner 2026-12-14, reference
   design language): one enormous animated plasma ring dominates the
   viewport, centred type, two pill choices, noise cut. Ring is canvas
   2D — no WebGL, no image downloads. Honest mode wording; gate ring
   progress from measured bytes only — never a fake percentage. */

test('entry homepage: single hero plasma ring, no image downloads', () => {
  assert.match(html, /<canvas id="entryHeroCanvas" aria-hidden="true"><\/canvas>/, 'hero ring canvas exists');
  assert.match(pickerJs, /createConicGradient/, 'blue-violet-red plasma gradient');
  for (const stop of ['#ff5a3c', '#a855f7', '#22d3ee']) {
    assert.ok(pickerJs.includes(stop), 'plasma stop ' + stop);
  }
  // Card clutter / Earth-limb composition is gone.
  assert.doesNotMatch(html, /entry-choice-img|entry-earth|entry-sky/, 'no cards, no limb composition');
  const block = css.slice(css.indexOf('Entry homepage (owner'),
    css.indexOf('/* ==== Launch loading gate'));
  assert.doesNotMatch(block, /url\(/, 'entry CSS downloads no imagery');
  assert.doesNotMatch(block, /backdrop-filter/, 'no backdrop blur over a live canvas');
  // The one real asset left is the gate Earth (existing scene file).
  assert.ok(worldCss.includes('assets/tex/earth_daymap_2k.jpg'), 'gate Earth is the existing real map');
  assert.ok(existsSync(new URL('../assets/tex/earth_daymap_2k.jpg', import.meta.url)));
});

test('entry homepage: animation is cheap, pausable, reducible', () => {
  assert.match(pickerJs, /Math\.min\(window\.devicePixelRatio\|\|1,innerWidth<700\?1\.5:2\)/, 'DPR capped');
  assert.match(pickerJs, /var minGap=W<700\?33:16/, 'phone frame-throttled to ~30fps');
  assert.match(pickerJs, /document\.hidden\|\|!picker\|\|picker\.style\.display==='none'/, 'pauses hidden/chosen');
  assert.match(pickerJs, /prefers-reduced-motion: reduce/, 'reduced motion draws static ring');
  assert.match(pickerJs, /if\(!reduced\)raf=requestAnimationFrame\(frame\)/, 'no animation loop when reduced');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.entry-choice\{transition:none\}\}/);
});

test('entry homepage: honest pill wording matches mode separation', () => {
  assert.match(html, /REAL DATA &middot; REAL PHYSICS/, 'eyebrow');
  assert.match(html, /Bypass &middot; no fuel, no cost &mdash; teleport or fly anywhere/,
    'Observation is the no-fuel bypass');
  assert.match(html, /Real physics &middot; fuel &amp; guidance &mdash; declare your fuel, physics decides/,
    'Simulation is real physics');
  // Wiring unchanged: same ids the choose() handler binds.
  assert.match(html, /id="entryPickObservation"/);
  assert.match(html, /id="entryPickSimulation"/);
  assert.doesNotMatch(app, /entryPickObservation/, 'picker handler not in world app');
  assert.doesNotMatch(app, /entryPickSimulation/, 'picker handler not in world app');
});

test('entry homepage: phone fits without scroll, pills are real targets', () => {
  assert.match(css, /#entryPicker\{position:fixed;inset:0;[^}]*overflow:hidden/, 'picker never scrolls');
  assert.match(css, /\.entry-choices\{flex-direction:column;align-items:center;gap:12px/, 'phone stacks pills');
  assert.match(css, /\.entry-choice\{[^}]*min-height:64px/, 'pill tap target >= 56px');
  assert.match(css, /\.entry-choice:hover,\.entry-choice:focus-visible/, 'hover and keyboard focus states');
  assert.match(css, /\.entry-foot\{position:absolute/, 'footer clear of centred content');
});

test('loading gate: same ring, measured progress only', () => {
  assert.match(app, /id="launchRingWrap"/, 'ring exists in gate markup');
  assert.match(app, /class="gate-halo"/, 'plasma halo harmonises gate with entry ring');
  assert.match(app, /id="gateGrad"/, 'plasma gradient arc');
  assert.match(worldCss, /#launchRingArc\{[^}]*stroke:url\(#gateGrad\)/, 'arc uses plasma gradient');
  assert.match(app, /id="launchStages"/, 'named stages exist');
  assert.match(app, /function paintGateRing\(p,valid,pct\)/, 'ring painter exists');
  // Fraction comes from verified bytes or completed assemblies only.
  assert.match(app, /if\(valid\)frac=Math\.max\(0,Math\.min\(1,p\.done\/p\.total\)\)/);
  assert.match(app, /else if\(p\.steps&&p\.completed!==undefined\)frac=/);
  assert.match(app, /wrap\.classList\.add\('indeterminate'\)/, 'unknown progress is indeterminate, not faked');
  assert.match(worldCss, /\.gate-ringwrap\.indeterminate svg\{animation:gateSpin/, 'indeterminate arc rotates');
  assert.match(worldCss, /@media\(prefers-reduced-motion:reduce\)\{\.gate-ringwrap\.indeterminate svg,\.gate-halo/, 'reduced motion respected');
  // Animation energy is driven by the same measured fraction, smoothed
  // by CSS transition between real updates; unknown = gentle idle.
  assert.match(app, /wrap\.style\.setProperty\('--gate-frac',String\(frac===null\?0\.25:frac\)\)/);
  assert.match(worldCss, /opacity:calc\(\.45 \+ var\(--gate-frac,\.25\)\*\.55\);transition:opacity \.9s ease,filter \.9s ease/);
  // Entry ring: continuous animation + cheap scroll/drag parallax.
  assert.match(pickerJs, /addEventListener\('wheel'/, 'scroll parallax');
  assert.match(pickerJs, /addEventListener\('touchmove'/, 'drag parallax');
  assert.match(pickerJs, /px\+=\(tx-px\)\*0\.06/, 'parallax lerped smooth');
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

test('initial loading veil: plasma ring, reduced-motion safe', () => {
  const shell=read('tools/shell.html');
  assert.match(shell, /id="appLoading"[^>]*><span class="ring"/, 'appLoading has the ring');
  assert.match(shell, /conic-gradient\(from 0deg,#ff5a3c/, 'veil ring is the plasma ring');
  assert.match(shell, /@media\(prefers-reduced-motion:reduce\)\{#appLoading \.ring\{animation:none\}\}/);
});
