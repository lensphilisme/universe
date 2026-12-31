/* root304 walkthrough redesign: one decision per main step,
 * short amber warnings (never block), lunar free entry with
 * mascon/terrain warning, plain planner verdict, existing
 * input IDs/semantics preserved. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.UniverseVehicles = require('../universe-vehicles.js');
const W = require('../universe-walkthrough.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const wt = read('universe-walkthrough.js'), css = read('style.css'),
  simCss = read('simulation.css'), shell = read('tools/shell.html');

test('main flow: one decision per step, arrival stays index 3', () => {
  assert.equal(W.mainSteps304, 13);
  const main = W.steps304.slice(0, W.mainSteps304);
  assert.deepEqual(main.map(s => s.title), [
    'Spacecraft', 'Rocket', 'Destination', 'Return protection',
    'Moon loops', 'Parking orbit height', 'Orbit tilt',
    'Ship mass & fuel', 'Heat shield', 'Booster reserve',
    'Landing', 'Guidance', 'Review & fly']);
  for (const s of main)
    assert.ok(s.ids.length <= 3, s.title + ' not crammed');
  assert.deepEqual(main[3].ids, ['lcLunarOrbit']);
  assert.deepEqual(main[4].ids, ['lcLunarOrbits', 'lcLunarOrbitsCustom']);
  /* every preserved input id still placed exactly once in main */
  const ids = main.flatMap(s => s.ids);
  for (const id of ['lcVehicle', 'lcSpacecraft', 'lcMissionDestination',
    'lcLunarOrbit', 'lcLunarOrbits', 'lcDragonFuel', 'lcPayload',
    'lcReserve', 'lcTargetAlt', 'lcTargetInc', 'lcHeatShield',
    'lcGuidance'])
    assert.equal(ids.filter(x => x === id).length, 1, id);
});

test('short summary: two lines, warn amber, full judgement kept', () => {
  const p = { dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 4245, onboard: 2562, kit: 1683,
    dv: 1000, req: 3132, reqKg: 1683, flown: 14732,
    vehicle: 'falcon-heavy', reserveT: 18, targetAltKm: 200,
    lunarOrbitKm: 50, lunarOrbitsChoice: '1', guidance: 'autopilot' };
  const full = W.summaryText(p);
  const short = W.shortSummaryText(p, full);
  assert.equal(full.warn, true, 'circ 50 km warns in full judgement');
  assert.ok(short.length < 180, short);
  assert.match(short, /Moon orbit · fuel 4,245 kg total \(1,683 kit \+ 2,562 onboard\)/);
  assert.match(short, /flown 14,732 kg/);
  assert.match(short, /⚠ warning — tap i \(never blocked\)/);
  assert.ok(!/61,000|upper-stage TLI:/.test(short), 'no text wall');
});

test('lunar altitude: free entry warning, floor, terrain, readout', () => {
  assert.match(W.lunarAltitudeWarning(30), /Below the 50 km floor/);
  assert.match(W.lunarAltitudeWarning(30), /Terrain rises 10\.8 km/);
  assert.match(W.lunarAltitudeWarning(30), /mascons/);
  assert.match(W.lunarAltitudeWarning(50), /Low: terrain 10\.8 km/);
  assert.equal(W.lunarAltitudeWarning(0), '');
  assert.match(W.lunarOrbitReadout(0), /Ellipse/);
  assert.match(W.lunarOrbitReadout(50), /50 km · 1\.9 h/);
  assert.match(W.lunarOrbitReadout(30), /flown clamped/);
  /* presentation only: native select remains stored value */
  assert.match(wt, /wtLunarOrbitKm/);
  assert.match(wt, /setLunarOrbitKm/);
  assert.match(shell, /id="lcLunarOrbit"/);
});

test('orbit-count cards short; planner verdict plain', () => {
  const p = { dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 4245, onboard: 2562, kit: 1683,
    dv: 1000, flown: 14732, dry: 10487, craft: { ispS: 300 },
    vehicle: 'falcon-heavy', reserveT: 18, lunarOrbitKm: 50,
    lunarOrbitsChoice: '1', guidance: 'autopilot' };
  const card = W.lunarOrbitShortLabel(p, 1);
  assert.ok(card.split('\n').length <= 3, card);
  assert.match(card, /1 orbit · 1\.9 h each/);
  assert.match(card, /⚠ short/);
  assert.match(W.plannerVerdictLine({ state: 'result',
    verdict: 'closes', captureDay: 5.9, splashDay: 18.5 }),
    /Planner: closes ✓ · capture day 5\.9 · splash day 18\.5/);
  assert.match(W.plannerVerdictLine({ state: 'result',
    verdict: 'incomplete-budget', captureDay: 6 }),
    /incomplete — closure unproven/);
  assert.match(W.plannerVerdictLine({ state: 'result',
    verdict: 'does-not-close' }), /does not close/);
  assert.match(W.plannerVerdictLine({ state: 'idle' }),
    /not checked/);
});

test('portrait CSS: big targets, sheet clear of launch row', () => {
  assert.match(css, /root304 walkthrough redesign/);
  for (const src of [css, simCss]) {
    /* root305 integrate: generated simulation.css strips comments
       (filterCss), so the redesign comment is pinned in source
       style.css only; the rules below are pinned in both. */
    assert.match(src, /body\.wt-open #wtSheet[^{]*\{bottom:calc\(68px/);
    assert.match(src, /#wtSheet \.wt-radio\{min-height:56px;font-size:16px/);
    assert.match(src, /#wtSheet \.wt-nav button\{min-height:56px/);
    assert.match(src, /#wtSheet\{pointer-events:none\}/,
      'drag passes through sheet gaps');
  }
  /* stamp untouched, no gen edit in this lane */
  assert.match(read('simulation.html'), /deep-local-275/);
});
