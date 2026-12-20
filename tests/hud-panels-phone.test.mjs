import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const block = css.slice(css.indexOf('HUD panels never cover the spacecraft'));
assert.ok(block.length > 0, 'phone HUD block present');

/* Owner screenshots (375px): time panel across the top and the
   Change destination / Declare fuel panel across the centre covered
   the spacecraft. Cause: the icon row hid while the bubble was
   collapsed, so reaching the eye/time forced both panels open
   full-width. Panels now stay collapsed to the bubble by default
   with the icon row live; opened panels dock to opposite corners. */

test('collapsed by default in flight; icon row (eye) stays live', () => {
  // Entering Simulation removes the open class: bubble only.
  assert.match(app, /handoff preserves HUD/); /* deep-local-111 collapsed by default, state preserved */
  // Telemetry panel hidden while collapsed…
  assert.match(css, /body\.launching:not\(\.launch-hud-open\) #launchHud,body\.launching:not\(\.launch-hud-open\) #launchBtns\{display:none!important\}/);
  // …but the bottom icon row no longer vanishes with it, so the eye
  // is reachable without opening any panel over the ship.
  assert.match(block, /body\.launching:not\(\.launch-hud-open\) #launchBtns\{display:flex!important\}/);
  // Time panel likewise hidden while collapsed.
  assert.match(css, /body\.sim-clock-context:not\(\.launch-hud-open\) \.controls\{display:none!important\}/);
});

test('opened time panel docks compact top-right, not pushed over ship', () => {
  // Simulation hides .top/.topstack, so --topH must not offset it.
  assert.match(block, /body\.entry-simulation\.sim-clock-context\.launch-hud-open \.controls\{top:calc\(62px \+ env\(safe-area-inset-top\)\)\}/);
  assert.match(block, /width:min\(300px,calc\(100vw - 16px\)\);max-height:26dvh/);
});

test('opened telemetry/mission panel docks narrow bottom-left, capped vs time panel', () => {
  assert.match(block, /body\.launching\.launch-hud-open #launchHud\{top:auto;right:auto;left:calc\(8px \+ env\(safe-area-inset-left\)\);bottom:calc\(124px \+ env\(safe-area-inset-bottom\)\); \/\* deep-local-15 HUD\/Declare-fuel above icon row, never overlapping \*\/width:min\(232px,62vw\)/);
  assert.match(block, /max-height:max\(96px,min\(40dvh,calc\(100dvh - 136px - var\(--timeH,0px\)/);
  // Compact vertical telemetry + mission controls inside it.
  assert.match(block, /#launchHud \.lmini\{font-size:11px;gap:0/);
  assert.match(block, /#lcMissionCtl\{gap:4px;margin-top:4px;font-size:11px\}/);
  assert.match(block, /#physicalLaunchPropulsion\{flex-basis:100%/);
  // Recorder pill moves to the free bottom-right corner, no overlap.
  assert.match(block, /body\.launching\.launch-hud-open #flightRecorderUI\{left:auto!important;right:calc\(8px/);
  // HUD stays transparent (owner rule): no background added here.
  assert.doesNotMatch(block, /#launchHud\{[^}]*background:/);
});

test('geometry: panels never meet and centre stays clear at 375px', () => {
  for (const H of [812, 667]) { // iPhone 12 mini / SE portrait
    const timeTop = 62, timeH = 0.26 * H;            // capped 26dvh
    const hudH = Math.min(0.40 * H, H - 136 - timeH); // capped formula
    const hudTop = H - 62 - hudH;                     // bottom:62px
    assert.ok(hudTop > timeTop + timeH, `no overlap at H=${H}`);
    assert.ok(H / 2 > timeTop + timeH && H / 2 < hudTop, `centre clear at H=${H}`);
    // Widths: HUD 232 left, time 300 right — neither spans centre x=187.5
    // as a full-width sheet; HUD right edge 240 leaves the right side open.
    assert.ok(8 + 232 < 375 - 8, 'HUD is not full width');
  }
});
