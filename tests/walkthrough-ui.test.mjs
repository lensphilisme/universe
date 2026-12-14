import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html'), css = read('style.css'), wt = read('universe-walkthrough.js');

test('walkthrough module loads before app.js bootstrap', () => {
  assert.ok(/<script src="universe-walkthrough\.js\?v=[^"]+"><\/script>/.test(html));
  assert.ok(html.indexOf('universe-walkthrough.js') < html.indexOf('renderer-bootstrap.js'),
    'DOM restructuring happens before app.js binds by id');
});

test('no labelled camera buttons; eye icon only', () => {
  for (const id of ['lcCamBooster', 'lcCamDragon', 'lcCamScreens', 'lcCamWindow', 'lcZoomIn', 'lcZoomOut'])
    assert.ok(!html.includes('id="' + id + '"'), id + ' removed');
  assert.match(html, /id="lcCamEye"[^>]*>👁<\/button>/);
  assert.match(wt, /wt-eye-dots/, 'cycle position dots on the eye');
});

test('every flight-control setting is a walkthrough step with an info card', () => {
  const ids = ['lcVehicle', 'lcFollowCore', 'lcGuidance', 'lcMissionDestination', 'lcTargetAlt',
    'lcTargetInc', 'lcDragonFuel', 'lcPayload', 'lcHeatShield', 'lcLunarOrbit', 'lcReserve',
    'lcLandDown', 'lcFreeLanding', 'lcContinueDragon', 'lcThrottle', 'lcPitch', 'lcStageBtn',
    'lcThrottleAuto', 'lcAbortBtn'];
  for (const id of ids) {
    assert.ok(html.includes('id="' + id + '"'), id + ' control preserved');
    assert.ok(wt.includes("'" + id + "'"), id + ' placed in a step / info card');
  }
  assert.match(wt, /lcFx.*lcReturnLab|lcReturnLab/, 'labs moved into the sheet');
});

test('teaching copy carries real formulas with live numbers', () => {
  for (const frag of ['Δv = Isp·g₀·ln(m₀/m_f)', 'v = √(μ/r)', 'Δv = 2·v·sin(Δi/2)',
    'q = ½ρv²', '300 s', '1.6 kN', 'This is how much fuel you promise the ship before launch.'])
    assert.ok(wt.includes(frag), 'teaches: ' + frag);
  // Same constants as app.js lcFuelPlan so taught numbers fly.
  assert.match(wt, /dryFloor = 9500/);
  assert.match(wt, /isp = 300, g0 = 9\.80665/);
});

test('sheet fits a phone with no scroll and never traps the user', () => {
  assert.match(css, /#wtSheet\{position:fixed;left:8px;right:8px;bottom:/);
  assert.match(css, /\.wt-step select[^{]*\{min-height:44px;font-size:16px/);
  assert.match(wt, /id="wtClose"/, 'escape always visible');
  assert.match(wt, /wtBack.*wtNext/s, 'back/next navigation');
  assert.match(css, /body\.wt-open #launchHud,body\.wt-open #flightRecorderUI\{display:none!important\}/,
    'HUD and Log yield while sheet open — no overlaps');
  assert.match(css, /#flightRecorderUI\{bottom:calc\(116px/, 'Log bubble clear of HUD data');
});

test('phase setups open at the relevant step, once, dismissible', () => {
  assert.match(wt, /departure.*step = 2/);
  assert.match(wt, /arrival.*step = 3/);
  assert.match(wt, /return.*step = 6/);
  assert.match(wt, /seen\[key\]/, 'once per phase');
});

test('arrival step is destination-aware, never Moon-only', () => {
  assert.ok(!wt.includes("'Shield & Moon orbit'"), 'old Moon-only title gone');
  for (const frag of ["arrivalTitle: 'Shield & lunar orbit'",
    "arrivalTitle: 'Shield & Mars capture'",
    "arrivalTitle: 'Shield & Earth orbit'",
    "arrivalTitle: 'Arrival & shield'",
    'function stepTitle(i)', 'destination().arrivalTitle',
    'wtArrivalNote', 'arrivalNote.textContent = destination().note'])
    assert.ok(wt.includes(frag), 'destination-aware: ' + frag);
  // Honest per-destination status, no fake capability.
  for (const frag of ['proven recoverable round trip', '~61,000 kg declared, beyond Heavy lift',
    'capture is proven headless from transfer state', '~49,100 kg declared — beyond Heavy lift',
    'no Mars return guidance', 'no departure or capture burn',
    'guidance will not capture for you', 'manual arrival — guidance will not capture',
    'no departure burn needed'])
    assert.ok(wt.includes(frag), 'honest status: ' + frag);
  // Lunar selector only for the Moon; summary follows destination.
  assert.match(wt, /lcMissionDestination'\) === 'moon'/);
  assert.match(wt, /var destName = destination\(\)\.name/);
});

test('summary judges total mission delta-v, not departure alone', () => {
  assert.match(wt, /totalReq = p\.dest === 'moon' \? 3600 : p\.dest === 'mars' \? 5350/);
  assert.ok(wt.includes('departure only — capture total short'));
  assert.ok(!wt.includes("' · enough, with margin ✓'"), 'no departure-only enough claim');
});
