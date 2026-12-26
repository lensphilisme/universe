/* integrate229: app-lane handoffs from perf229 / moon229-guidance /
 * visual229c / laneD229 reports, pinned at the integration seams. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js'), wt = read('universe-walkthrough.js'),
  cam = read('universe-launch-cam.js'), lunx = read('lunx-model.js'),
  guidance = read('universe-guidance.js'), css = read('style.css'),
  recovery = read('universe-recovery.js'), dragon = read('universe-dragon-return.js');

test('229 pad/window map passes upperStageTli from the flying selector', () => {
  assert.match(app, /function lcUpperStageTli\(\)/);
  assert.match(app, /moonFlightArchitecture\(\{vehicle:lcIsHeavy\(\)/);
  assert.match(app, /_mapLiveInput\.upperStageTli=lcUpperStageTli\(\)/);
  assert.match(app, /_mapWindowInput\.upperStageTli=lcUpperStageTli\(\)/);
  assert.match(app, /upperStage\.attached/);
});

test('229 solver duration: Hohmann bound labelled, flown range carried', () => {
  assert.match(app, /hohmannMissionDays:/);
  assert.match(app, /flownCaptureDaysRange:/);
  assert.match(app, /flownSplashDaysRange:\(globalThis\.UniverseTrajectoryMap/); /* extracted solver has no window */
  assert.match(app, /Hohmann lower bound/);
  assert.match(app, /flown phasing est: capture/);
  assert.doesNotMatch(app, /' Cape \(est '\+win\.best\.missionDays/);
});

test('229 guidance label surfaces TLI-wait and return warnings', () => {
  assert.match(app, /_tliWaitWarning\|\|_us\?\.waitWarning/);
  assert.match(app, /RETURNING — in lunar orbit, waiting for TEI window/);
  assert.match(app, /case 'return-deorbit':\{const _rw=f\.state\.propulsion\._returnWarning/);
  assert.match(app, /RETURNING — transfer coast toward Earth/);
});

test('229 walkthrough: correct TLI preset clean, off-preset reserve warns', () => {
  globalThis.UniverseSpine = require('../universe-spine.js');
  globalThis.UniverseEvidence = require('../universe-evidence.js');
  delete require.cache[require.resolve('../universe-walkthrough.js')];
  const core = require('../universe-walkthrough.js');
  const preset = { dest: 'moon', spacecraft: 'crew-dragon', shield: { id: 'lunar' },
    fuel: 4245, onboard: 2562, kit: 1683, dv: 997, req: 3132, reqKg: 20000,
    flown: 14732, vehicle: 'falcon-heavy', reserveT: 18,
    targetAltKm: 200, targetIncDeg: 28.6084, lunarOrbitKm: 0, guidance: 'autopilot' };
  const clean = core.summaryText(preset);
  assert.equal(clean.warn, false, clean.line);
  assert.match(clean.line, /upper-stage TLI/);
  assert.match(clean.line, /Reserve 18 t\/core, cores expended \(preset trade, known\)/);
  const off = core.summaryText({ ...preset, reserveT: 30 });
  assert.equal(off.warn, true, off.line);
  assert.match(off.line, /preset is 18 t\/core/);
  /* reserve/vehicle/arrival copy cites the current architecture */
  assert.match(wt, /Current Moon preset \(upper-stage TLI\): Reserve 18 t\/core with kit 1,683 kg/);
  assert.match(wt, /Current preset: upper-stage TLI on Falcon Heavy/);
});

test('229 daylight/AoA producer threaded to return visual snapshot', () => {
  assert.match(guidance, /rv\.daylight01=/);
  assert.match(guidance, /rv\.sunDotUp=/);
  assert.match(guidance, /rv\.aoaDeg=contact\?0:/);
  assert.match(lunx, /daylight01:Number\.isFinite\(r\.daylight01\)/);
  assert.match(lunx, /aoaDeg:r\.aoaDeg\?\?s\.air\?\.aoaDeg\?\?12/);
  assert.doesNotMatch(lunx, /aoaDeg:12,orientation:'shield'/);
  assert.doesNotMatch(dragon, /aoaDeg:12,orientation:'shield'/);
  assert.match(app, /rs\.daylight01=Math\.max\(0,Math\.min\(1,\(_sun\.elevDeg\+2\)\/17\)\)/);
});

test('229 drogue/spray pose: mortar ramp, fixed slots, ring fade', () => {
  assert.match(recovery, /const slot=h\.main\?k:k\*2/);
  assert.match(recovery, /const mortar=h\.main&&slot%2===1\?clamp\(h\.area\/\.15\):1/);
  assert.match(lunx, /const mortar=rs\.mainFraction>0\?Math\.min\(1,rs\.mainFraction\/\.15\):1/);
  assert.match(lunx, /if\(!airborne&&vehicle\.quaternion\)wakeDir\.applyQuaternion\(vehicle\.quaternion\)/);
  assert.match(lunx, /splashRing\.material\.opacity=\.8\*Math\.exp\(-age\/2\.8\)/);
  assert.match(lunx, /contactSpeedMps\?\?st\.returnSnap\.speedRel/);
});

test('229 drag excludes panels; guide rebuild signature; map Escape', () => {
  assert.match(cam, /#wtSheet,#wtInfo,#trajectoryMapPanel,#wtGuide,#lcCueBanner,\[role=dialog\]/);
  assert.match(wt, /var guideSig = null/);
  assert.match(wt, /if \(sig !== guideSig\)/);
  assert.match(wt, /guideBubble\.setAttribute\('aria-expanded', String\(!guideStrip\.hidden\)\)/);
  assert.match(app, /e\.key==='Escape'&&!panel\.hidden/);
  assert.match(app, /setOpen\(false,true\)/);
});

test('229 laneD CSS lives in style.css source, not only generated', () => {
  assert.match(css, /body\.launching #trajectoryMapBubble\{display:flex\}/);
  assert.match(css, /body\.launching\.wt-open:not\(\.launch-hud-open\) #launchHud\{display:block!important/); /* counter beats deep-local-150 hide */
  assert.match(css, /body\.launching\.wt-open #launchBtns\{display:flex!important\}/);
  assert.match(css, /#trajectoryMapPanel\[hidden\]\{display:none!important\}/);
});
