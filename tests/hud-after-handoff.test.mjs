import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

/* Owner 2026-12-15 desktop screenshots after handoff: capsule visible
   but top counter, eye camera and bottom links gone, only icon row.
   Cause: mission-orbit CSS hid #launchHud/#launchHudBubble/#lcCamEye
   while entry-simulation hides #travelTxt — no readout remained. */
test('mission-orbit keeps HUD, bubble, eye and full icon row live (deep-local-112)', () => {
  assert.doesNotMatch(css, /body\.mission-orbit #launchHud[^{]*\{display:none/);
  assert.doesNotMatch(css, /body\.mission-orbit #launchHudBubble[^{]*\{display:none/);
  assert.doesNotMatch(css, /#lcCamEye\{display:none/);
  assert.doesNotMatch(css, /body\.mission-orbit #(?:lcIgnite|lcSkip|lcFx)[^{]*\{display:none/); /* deep-local-112 no force-hide remnants */
});

test('transfer step feeds HUD phase and mission clock live', () => {
  assert.match(app, /launchTelemetry\.phase=f\.stop\|\|physicalGuidanceLabel\(f\)/);
  assert.match(app, /\['lcClock','clock'\],\['lcClockM','clock'\]/);
  // Polish39: phase popup once per change for 2 s, not rewritten
  // every frame (which pinned the phase name after handoff).
  assert.match(app, /f\._phaseShown!==launchTelemetry\.phase/);
  assert.match(app, /lcSetPhase\(launchTelemetry\.phase\)/);
});

test('eye cycles destination views after handoff', () => {
  assert.match(app, /mission-orbit'\)&&f&&f\.fromLaunch/);
  assert.match(app, /observer, top, bottom, chase, orbit, booster, dragon, cabin, screens, window-fwd, window-side/); /* deep-local-114 all stops */
});

test('drag pitch not stuck at 69 degrees; pause state recorded', () => {
  assert.match(app, /cabin pitch clamp, chase 360/);
  assert.match(app, /paused:!!S\.clock\.paused,warp:S\.clock\.speed/); /* deep-local-65 */
});

test('drag passes through bottom bar and HUD gaps', () => {
  assert.match(css, /#launchBtns\{pointer-events:none;/);
  assert.match(css, /#launchBtns>\*\{pointer-events:auto\}/);
  assert.match(css, /#launchHud\{pointer-events:none\}/);
});
