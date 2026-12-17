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
    'q = ½ρv²', "Isp ' + p.craft.ispS", 'p.craft.thrustN / 1000', 'This is how much fuel you promise the ship before launch.'])
    assert.ok(wt.includes(frag), 'teaches: ' + frag);
  // Same constants as app.js lcFuelPlan so taught numbers fly.
  assert.match(wt, /dryFloor = craft.dryFloorKg/);
  assert.match(wt, /isp = craft.ispS, g0 = 9\.80665/);
});

test('sheet fits a phone with no scroll and never traps the user', () => {
  assert.match(css, /#wtSheet\{position:fixed;left:8px;right:8px;bottom:/);
  assert.match(css, /\.wt-step select[^{]*\{min-height:44px;font-size:16px/);
  assert.match(wt, /id="wtClose"/, 'escape always visible');
  assert.match(wt, /wtBack.*wtNext/s, 'back/next navigation');
  assert.doesNotMatch(css, /#flightRecorderUI\{display:none/, 'Log bubble always reachable'); assert.match(css, /body\.wt-open #launchHud\{display:none!important\}/,
    'HUD and Log yield while sheet open — no overlaps');
  assert.match(css, /#flightRecorderUI\{bottom:calc\(116px/, 'Log bubble clear of HUD data');
  assert.match(css, /batch86 small\/landscape phone/);
  assert.match(css, /#wtSheet,#wtInfo\{max-height:calc\(100dvh/);
  assert.match(css, /\.wt-nav\{position:sticky/);
  assert.match(css, /body\.wt-open #lcCueBanner,body\.wt-open #lcCockpit\{display:none!important\}/);
});

test('Done dismisses for the flight; no phase redisplay mid-flight', () => {
  // Owner bug 2026-12-15: after Done, separation reopened the Fuel
  // step over the ascent, then arrival/return reopened theirs.
  assert.ok(!/separat\|dragon-coast/.test(wt), 'no separation phase trigger');
  assert.ok(!/seen\[key\]/.test(wt), 'no per-phase auto-open bookkeeping');
  assert.match(wt, /dismissedForFlight = true/, 'close() dismisses for the flight');
  // The only automatic open left is fresh prelaunch setup on
  // entering Simulation, which also resets the dismissal.
  assert.match(wt, /launching && !wasLaunching && !dismissedForFlight\) \{ syncRadios\(\); open\(0\); \}/);
  assert.equal((wt.match(/\bopen\(/g) || []).length, 3,
    'open() callers: entry setup, ✈ user tap, definition only');
  assert.match(wt, /sheet\.hidden \? open\(\) : close\(\)/, '✈ icon is the user-tap reopen');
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
  assert.match(wt, /var destName = destinationFor\(p\.dest \|\| 'earth'\)\.name/);
});

test('summary judges total mission delta-v, not departure alone', () => {
  // Moon total is shield-aware (polish27): LEO shield = one-way
  // ~3,600 m/s, lunar shield = round trip ~3,870 m/s flown, so
  // 27,000 kg + lunar shield (captures, cannot return) never
  // reads "enough with margin".
  assert.match(wt, /totalReq = p\.dest === 'moon' \? \(p\.shield\.id === 'lunar' \? 3870 : 3600\)/);
  assert.ok(wt.includes('departure only — capture total short'));
  assert.ok(!wt.includes("' · enough, with margin ✓'"), 'no departure-only enough claim');
});

test('walkthrough choices are radio groups with a visible selected state', () => {
  // Owner bug 2026-12-15: tapping e.g. Follow = Crew Dragon in the
  // native dropdown showed no persistent selected state on the phone.
  for (const frag of ["group.setAttribute('role', 'radiogroup')",
    "b.setAttribute('role', 'radio')",
    "b.setAttribute('aria-checked', 'false')",
    "o.btn.setAttribute('aria-checked', on ? 'true' : 'false')",
    "o.btn.classList.toggle('on', on)",
    'wt-radio-dot', 'RADIO_SHORT', "dragon: 'Crew Dragon'",
    'enhanceSelect(ctl)', 'syncRadios()'])
    assert.ok(wt.includes(frag), 'radio state: ' + frag);
  // Native select remains the source of truth app.js reads by id;
  // a radio tap sets it and fires the events existing handlers use.
  assert.ok(wt.includes("ctl.classList.add('wt-native-hidden')"));
  assert.ok(wt.includes("ctl.dispatchEvent(new Event('change', { bubbles: true }))"));
  assert.ok(wt.includes("ctl.dispatchEvent(new Event('input', { bubbles: true }))"));
  // Programmatic reverts (vehicle locked, Falcon 9 side follow) must
  // re-sync the pill to the value that will actually fly.
  assert.ok(wt.includes('setTimeout(syncRadios, 0)'));
  // Selected pill is unmistakable: accent fill/border + filled dot.
  assert.match(css, /\.wt-radio\.on\{[^}]*border-color:var\(--accent/);
  assert.match(css, /\.wt-radio\.on \.wt-radio-dot::after\{[^}]*content:/);
  assert.match(css, /\.wt-radio\{[^}]*min-height:44px/, 'touch target');
  assert.match(css, /\.wt-native-hidden\{[^}]*opacity:0/);
  // Keyboard: roving tabindex + arrows.
  assert.ok(wt.includes('o.btn.tabIndex = on ? 0 : -1'));
  assert.ok(wt.includes("e.key === 'ArrowRight'"));
});

test('selected state is felt: solid fill, check, bold, aria-pressed toggle', () => {
  // Owner screenshot 2026-12-15: 'Continue with Crew Dragon after
  // separation' did not feel selected when tapped.
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.ok(app.includes('window.__lcContinueArmed=true'), 'continue choice armed by default');
  assert.ok(app.includes("b.setAttribute('aria-pressed'"), 'aria-pressed synced');
  assert.ok(app.includes('window.__lcContinueArmed!==false'), 'auto handoff honours the choice');
  assert.ok(wt.includes("cont.setAttribute('aria-pressed'"), 'walkthrough syncs toggle');
  assert.match(css, /\.wt-radio\.on\{[^}]*background:var\(--accent/, 'radio solid accent fill');
  assert.match(css, /\.wt-radio\.on\{[^}]*font-weight:900/, 'radio bold');
  assert.match(css, /\.wt-step>button\[aria-pressed=true\]\{[^}]*background:var\(--accent/, 'toggle solid fill');
  assert.match(css, /\.wt-step>button\[aria-pressed=true\]::before\{[^}]*content:/, 'toggle check mark');
  assert.match(css, /\.wt-step>button\{[^}]*color:#94a3b8/, 'unselected muted');
});
