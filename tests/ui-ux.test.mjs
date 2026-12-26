import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = read('style.css');
const html = read('tools/shell.html');
const uiux = read('universe-ui-ux.js');
const integration = read('universe-integration.js');
const app = read('app.js');

test('chrome is compact: brand paragraph and wrapping nav rows are gone', () => {
  assert.match(css, /\.brand p\{display:none\}/);
  assert.match(css, /\.modes\{flex-wrap:nowrap;overflow-x:auto/);
  assert.match(css, /\.controls \.row\{flex-wrap:nowrap;overflow-x:auto/);
  assert.match(css, /\.controls \.row\.jumps\{display:none\}/);
});

test('telemetry and legend start collapsed to strips', () => {
  assert.match(css, /#telemetry \.trow,#telemetry \.tnote\{display:none\}/);
  assert.match(css, /#telemetry\.open \.trow\{display:flex\}/);
  assert.match(css, /\.legend\{[^}]*max-height:42px;overflow:hidden/);
  assert.match(css, /\.legend\.open\{max-height:42dvh;overflow-y:auto/);
  assert.match(uiux, /legendTgl/);
});

test('one panel at a time: info hides telemetry, side hides legend', () => {
  assert.match(css, /body:has\(\.info\.show\) #telemetry,body:has\(\.side\.show\) \.legend\{display:none\}/);
});

test('cockpit retired entirely (deep-local-78)', () => {
  assert.doesNotMatch(integration, /UniverseCockpit\.mount/);
  assert.doesNotMatch(html, /cockpitMount/);
  assert.doesNotMatch(css, /cockpitMount|cockpit-open/);
  assert.doesNotMatch(uiux, /cockpitMount|cockpit-open/);
});

test('cockpit hooks gone with panel (deep-local-64)', () => {
  assert.doesNotMatch(integration, /getElementById\('speedSel'\)/);
  /* polish35: sound is wired to the real launch toggle; abort and
   * autopilot still have no app API and stay unwired/disabled. */
  assert.doesNotMatch(integration, /onSound/);
  assert.doesNotMatch(integration, /onAbort|onAutopilot/);
  assert.doesNotMatch(integration, /window\.speed|window\.simMs/);
});

test('panels are height-capped and scrollable at every size', () => {
  assert.match(css, /\.side,\.info\{[^}]*max-height:min\(58dvh/);
  assert.match(css, /#telemetry\{[^}]*max-height:52dvh;overflow-y:auto/);
  assert.match(css, /\.sheetTgl\{display:inline-flex/);
  assert.match(css, /\.info\.min #infoFact[^}]*\.info\.min \.actions/);
});

test('mobile touch targets are at least 44px and inputs avoid iOS zoom', () => {
  const uiuxCss = css.slice(css.indexOf('UI/UX pass'));
  const mobile = uiuxCss.slice(uiuxCss.indexOf('@media(max-width:700px)'));
  assert.match(mobile, /\.controls button[^{]*\{min-height:44px;font-size:16px\}/);
  assert.match(mobile, /\.searchbar input\{font-size:16px\}/);
  assert.match(mobile, /\.sheetTgl,#surfToggle\{min-height:44px\}/);
  assert.match(mobile, /\.searchbar \.clearBtn\{width:44px;height:44px/);
});

test('veils do not intercept input or bury the scene', () => {
  assert.match(css, /#atmoEntry\{pointer-events:none\}/);
  assert.match(css, /#cinemaVeil\.on\{opacity:\.16\}/);
});

test('escape closes topmost chrome layer; space activates focused controls', () => {
  assert.match(uiux, /e\.key !== 'Escape'/);
  assert.match(uiux, /topstack\.classList\.contains\('open'\)/);
  assert.match(uiux, /e\.code === 'Space'/);
  assert.match(uiux, /BUTTON\|A\|INPUT\|SELECT\|TEXTAREA/);
});

test('ui-ux script is loaded by the page', () => {
  assert.match(html, /<script defer src="universe-ui-ux\.js\?v=[^"]+"><\/script>/);
});

test('info close does not stop following; inspect does not lock follow', () => {
  assert.match(app, /\(document\.getElementById\('closeInfo'\)\|\|\{\}\)\.onclick=function\(\)\{infoPanel\?\.classList\.remove\('show'\)\}/); /* split-DOM guards */
  assert.doesNotMatch(app, /flyToObject\(r\.obj,followDist,true\)/);
  assert.doesNotMatch(app, /flyToObject\(ud\.obj,followDist,true\)/);
});

test('settings persist and restore with validation', () => {
  assert.match(app, /universe\.settings\.v1/);
  assert.match(app, /localStorage/);
  assert.doesNotMatch(app, /held in memory only|Nothing is stored/);
});

test('catalogue entries disable Fly/Follow instead of dead buttons', () => {
  assert.match(app, /Fly to — catalogue only/);
  assert.match(css, /button:disabled\{opacity:\.45/);
});

test('cockpit gauges fed by real state API', () => {
  assert.match(integration, /Object\.assign\(window\.UniverseState/);
  assert.doesNotMatch(integration, /UniverseState\.getState\(\)/);
});

test('compaction: icon transport, green-dot status, compact speed labels', () => {
  assert.match(html, /id="pauseBtn"[^>]*aria-label="Pause"[^>]*>⏸<\/button>/);
  assert.match(html, /id="revBtn"[^>]*aria-label="Reverse time"[^>]*>⏪<\/button>/);
  assert.match(html, /id="motionStatus"[^>]*aria-label="Running"[^>]*><span class="dot"><\/span><\/span>/);
  assert.doesNotMatch(html, />RUNNING</);
  assert.match(html, /<option value="86400" selected>1d\/s<\/option>/);   // remote 8f54492d: visible astronomical time — the observatory opens at 1 day/sec
  assert.match(app, /'d\/s'/);
  assert.doesNotMatch(app, /day'\+.*'\/sec'/);
  assert.match(css, /#pauseBtn,#revBtn,#labelsBtn,#resetBtn,#timeToggle,#goDate\{min-width:44px/);
});

test('compaction: no duplicate nav row, single modes line', () => {
  assert.doesNotMatch(html, /class="scalebar"/);
  assert.doesNotMatch(html, /data-scale=/);
  const modes = [...html.matchAll(/data-mode="([a-z]+)"/g)].map(m => m[1]);
  assert.equal(new Set(modes).size, modes.length, 'duplicate mode buttons');
  assert.equal(modes.length, 17); /* deep-local-98: flight mode button deleted */
  assert.ok(!modes.includes('flight'), 'no flight mode');
});

const lunxLaunch = read('lunx-launch.js');
const ephemeris = read('universe-ephemeris.js');
const terrain = read('universe-terrain.js');
const universeHtml = read('universe.html');

test('round 2: short date, k speed, no repeated speed after date', () => {
  assert.match(html, /<option value="1000">1k×<\/option><option value="10000">10k×<\/option>/);
  assert.doesNotMatch(html, /1,000×|10,000×/);
  assert.match(app, /function fmtShortDate/);
  assert.match(app, /simClockEl\.textContent=fmtClock\(\);/);
  assert.doesNotMatch(app, /simClockEl\.textContent=fmtClock\(\)\+' · '/);
});

test('round 2: loading shell, deploy truth, stale duplicate stub', () => {
  assert.match(html, /id="appLoading"/);
  assert.match(app, /getElementById\('appLoading'\)/);
  assert.doesNotMatch(app, /one static HTML page plus one JS library|exactly one HTML file/);
  assert.match(app, /Static multi-file site/);
  assert.ok(universeHtml.length < 1000);
  assert.match(universeHtml, /index\.html/);
  assert.doesNotMatch(css, /scalebar/);
});

test('round 2: follow only explicit, zoom NEVER auto-lands (2026-12-10)', () => {
  assert.match(app, /function inspectObject/);
  assert.match(app, /following&&following!==ud\.obj\)following=null/);
  // No auto-land, ever: the zoom-in atmosphere dive is deleted entirely —
  // no dive function, no lowered zoom floor, no dive lock. Descent starts
  // only from the Land button / Surface list, on a body with real terrain.
  assert.doesNotMatch(app, /function checkAtmosphereDive/);
  assert.doesNotMatch(app, /checkAtmosphereDive\(\)/);
  assert.doesNotMatch(app, /checkAtmosphereDive\(/);
  assert.doesNotMatch(app, /unfollowedMinDistance/);
  assert.doesNotMatch(app, /diveLockUntil|lastDiveExit/);
  assert.match(app, /Zooming in NEVER auto-lands/);
  assert.match(app, /NO AUTO-LAND \(2026-12-10\)/);
  assert.match(app, /else controls\.minDistance=2\.5;/);
  assert.match(app, /function enterAtmosphere/);
  assert.match(app, /function canLandOn/);
  assert.match(app, /function enforceBodyCollisions\(/);
});

test('round 2: search ranking beyond substring', () => {
  assert.match(app, /function normSearch/);
  assert.match(app, /function searchScore/);
  assert.match(app, /subsequence fuzzy/);
});

test('round 2: fetch failures surface, labels cached, launch single source', () => {
  assert.match(html, /window\.UniverseLoadIssue/);
  assert.match(app, /reportLoadIssue\('Star catalogue'/);
  assert.match(ephemeris, /UniverseLoadIssue/);
  assert.match(terrain, /UniverseLoadIssue/);
  assert.match(app, /function hideLabel/);
  assert.match(app, /translate3d/);
  assert.match(app, /window\.UniverseLaunchTelemetry=launchTelemetry/);
  assert.match(lunxLaunch, /UniverseLaunchTelemetry/);
  assert.match(css, /body\.launch-open #launchHud \.lmini\{display:none\}/);
});

test('round 2: single synced speed state', () => {
  assert.match(app, /window\.UniverseSpeed=\{get:/);
  assert.match(app, /universe-speed/);
  assert.doesNotMatch(integration, /UniverseSpeed\.set/); /* cockpit mount deleted */
  assert.match(app, /function syncSpeedPair/);
});

test('round 2: iOS Safari compatibility markers (not device proof)', () => {
  assert.match(html, /viewport-fit=cover/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /100dvh/);
  assert.match(css, /@supports not \(\(backdrop-filter/);
  assert.match(css, /\.legendTgl\{min-height:44px;min-width:44px\}/);
});

test('round 3: right-side bubbles for search/distances', () => {
  assert.match(uiux, /bubbleRail/);
  assert.match(uiux, /search-open/);
  assert.match(uiux, /dist-open/);
  assert.doesNotMatch(uiux, /cockpit-open/); /* deep-local-78 */
  assert.match(css, /#bubbleRail\{position:fixed;right:/);
  assert.match(css, /body\.search-open \.searchbar\{display:block/);
  assert.match(css, /body\.dist-open #telemetry\{display:block/);
  assert.match(uiux, /infoPanel.*sidePanel|closeBubbles\(null\)/s);
});

test('round 3: nav scrolls, panels never hide behind each other', () => {
  assert.match(css, /\.modes\{pointer-events:auto;touch-action:pan-x pan-y/);
  assert.match(css, /\.topstack\.open \.modes\{pointer-events:auto;touch-action:pan-y/);
  assert.doesNotMatch(app, /telemetry'\)\.style\.display/);
  assert.match(app, /searchInput\.blur\(\)/);
  assert.match(css, /\.info\.min \.actions\{display:flex\}/);
});

test('round 3: surface/launch exit returns to a live mode', () => {
  assert.match(app, /surfReturnMode/);
  assert.match(app, /function restoreSurfMode/);
  assert.match(app, /body\.classList\.add\('entering'\)/);
  assert.match(css, /body\.entering \.topstack/);
  assert.match(css, /#lcExit\{order:-1\}/);
});

test('round 3: parked personal spacecraft object removed', () => {
  assert.doesNotMatch(app, /Your spacecraft|your spacecraft/);
  assert.doesNotMatch(app, /var shipGroup=/,
    'deep-local-101: ship object/state excised entirely, not merely nulled');
  assert.doesNotMatch(app, /var flight=\{/);
  assert.doesNotMatch(app, /var buildShip=|var shipHit=/);
});

test('package A: cue banner is a slim fixed edge strip, outside the launch HUD', () => {
  // The banner element sits after the launch HUD's closing tag (the HUD
  // closes just before the cockpit section), never inside it.
  const hudStart = html.indexOf('id="launchHud"');
  const cockpitStart = html.indexOf('id="lcCockpit"');
  const bannerAt = html.indexOf('id="lcCueBanner"');
  assert.ok(hudStart > -1 && cockpitStart > -1 && bannerAt > -1);
  assert.ok(bannerAt > hudStart && bannerAt < cockpitStart);
  assert.ok(html.slice(hudStart, bannerAt).includes('</div>'), 'banner is outside the HUD div');
  // Fix3 — the strip is a wrapping column card, never a one-line pill:
  // the label wraps in full on its own row, the detail is a visible
  // wrapped block, the action button sits on its own row below. No
  // nowrap, no ellipsis anywhere on the cue text.
  assert.match(css, /#lcCueBanner\{position:fixed;top:calc\(var\(--topH,150px\) \+ 48px \+ env\(safe-area-inset-top\)\);right:/);
  assert.match(css, /#lcCueBanner\{[^}]*width:min\(480px,calc\(100vw - 24px\)\)/);
  assert.match(css, /#lcCueBanner\{[^}]*flex-direction:column/);
  assert.match(css, /#lcCueBanner #lcCueText\{[^}]*overflow-wrap:break-word/);
  assert.match(css, /#lcCueBanner #lcCueDetail\{[^}]*overflow-wrap:break-word/);
  assert.match(css, /#lcCueBanner #lcCueDetail:empty\{display:none\}/);
  assert.match(css, /#lcCueBanner #lcCueAction\{align-self:flex-start\}/);
  assert.doesNotMatch(css, /#lcCueBanner #lcCueText\{[^}]*white-space:nowrap/);
  assert.doesNotMatch(css, /#lcCueBanner #lcCueText\{[^}]*text-overflow:ellipsis/);
  assert.doesNotMatch(css, /#lcCueBanner\{[^}]*border-radius:999px/);
  assert.match(css, /body:not\(\.launching\) #lcCueBanner\{display:none\}/);
  assert.doesNotMatch(css, /#lcCueBanner\{[^}]*margin-top:6px/);
  // Rendering only: the engine still owns expiry, the tick hides the strip.
  assert.match(app, /if\(!cue\)\{banner\.hidden=true;var _ann=lcEl\('lcCueAnnounce'\);if\(_ann\)_ann\._cueId=null;return;\}/); /* polish40: also resets the once-per-cue SR announcement */
  assert.match(app, /dis\._cueId=cue\.id;dis\.onclick=function\(\)\{st\.cues\.dismiss\(cue\.id\);banner\.hidden=true;\}/); /* rebound only when the live cue changes */
  // Strip shows label + time on its row and the full detail as visible
  // wrapped text (never tooltip-only); the full cue text, including the
  // detail, is also kept as a tooltip.
  assert.match(app, /var _ct=cue\.label\+\(cue\.secondsToWindow!=null\?' — '\+cue\.secondsToWindow\.toFixed\(1\)\+' s':''\);if\(txt\._txt!==_ct\)\{txt\._txt=_ct;txt\.textContent=_ct\}if\(txt\.title!==full\)txt\.title=full;/); /* change-guarded writes, same countdown + title */
  assert.match(app, /lcEl\('lcCueDetail'\)/);
  assert.match(app, /det\._txt=cue\.detail\|\|'';det\.textContent=det\._txt/); /* change-guarded write, same detail text */
  assert.match(html, /id="lcCueBanner"[^>]*><span id="lcCueAnnounce" class="sr-only" role="alert"><\/span><div class="lcCueHead"><span id="lcCueText"><\/span>/); /* polish40 sr-only alert span precedes the head row */
  assert.match(html, /<div id="lcCueDetail"><\/div><button id="lcCueAction"/);
});

test('package A: launch bar is icon-only and fits a 390px phone with no scroll', () => {
  assert.match(html, /id="lcIgnite"[^>]*class="icon-btn"[^>]*aria-label="Ignition[^>]*>🔥<\/button>/);
  assert.match(html, /id="lcDragonReturn"[^>]*class="icon-btn"[^>]*aria-label="Return"[^>]*>🐉<\/button>/);
  assert.match(html, /id="lcSound"[^>]*class="icon-btn"[^>]*aria-label="Sound on"[^>]*>🔊<\/button>/);
  assert.match(html, /id="lcSkip"[^>]*class="icon-btn"[^>]*aria-label="Next event"[^>]*>⏭<\/button>/);
  assert.match(html, /id="lcDetails"[^>]*class="icon-btn"[^>]*aria-label="Telemetry"[^>]*>📊 ▾<\/button>/);
  assert.match(html, /id="lcExit"[^>]*class="icon-btn"[^>]*aria-label="Leave launch"[^>]*><svg[^>]*aria-hidden="true">/); /* inline SVG exit icon, no text */
  assert.match(html, /id="lcAbortBtn"[^>]*aria-label="Abort"[^>]*>🛑<\/button>/);
  assert.doesNotMatch(html, />🔥 IGNITION</);
  assert.doesNotMatch(html, />Dragon return</);
  assert.doesNotMatch(html, />✕ Leave launch</);
  assert.doesNotMatch(html, />Abort</);
  assert.match(css, /#launchBtns\{flex-wrap:wrap;overflow:visible;justify-content:center/);
  assert.doesNotMatch(css, /#launchBtns\{flex-wrap:nowrap;overflow-x:auto/);
  assert.match(css, /#launchBtns button\.icon-btn\{width:44px/);
  // Handlers stay icon-only: flying state is an icon + class, not text.
  assert.match(app, /this\.textContent='🔥'; this\.classList\.add\('flying'\)/);
  assert.match(app, /this\.textContent=lcSoundOn\?'🔊':'🔇'/);
  assert.match(app, /this\.textContent=open\?'📊 ▴':'📊 ▾'/);
  // Stage now keeps its short text: no single icon unambiguously means
  // "separate the stages now" — a rocket would read as "launch".
  assert.match(html, /id="lcStageBtn">Stage now<\/button>/);
});

test('package A: flight action shows once, for 2 s, then disappears — no title mirror, no stage name', () => {
  // No vehicle/stage name in the flight HUD: the mirrored title is gone.
  assert.doesNotMatch(html, /id="lcTitle"/);
  assert.doesNotMatch(html, /Falcon 9 — LC-39A/);
  assert.doesNotMatch(html, /<dt>S1<\/dt>/);
  assert.doesNotMatch(html, /<dt>S2<\/dt>/);
  assert.doesNotMatch(html, /STAGE 2 FUEL/);
  assert.doesNotMatch(html, /LUNX \/ DRAGON/);
  assert.doesNotMatch(html, /Payload — Dragon/);
  assert.doesNotMatch(html, /Stage-1 reserve/);
  assert.doesNotMatch(html, /standing on Earth land/);
  // lcSetPhase shows the action once and hides it after 2000 ms; it
  // never writes a second copy anywhere, and it records the action on
  // the shared telemetry so a live drive can identify it after it clears.
  assert.match(app, /var lcPhaseTimer=null;/);
  assert.match(app, /function lcSetPhase\(t\)\{var e=document\.getElementById\('lcPhase'\); if\(!e\)return;/);
  assert.match(app, /launchTelemetry\.lastAction=t;launchTelemetry\.lastActionAt=Date\.now\(\);/);
  assert.match(app, /setTimeout\(function\(\)\{e\.textContent=''; e\.hidden=true; lcPhaseTimer=null;\},2000\);/);
  assert.doesNotMatch(app, /getElementById\('lcTitle'\)/);
  assert.match(app, /lcSetPhase\('On the pad'\)/);
  // The per-tick call sites only re-show an action when it changes, so
  // a 2 s popup is not re-armed every frame.
  assert.match(app, /if\(st\.countShown!==_cc\)\{st\.countShown=_cc; lcSetPhase\(_cc\);\}/);
  assert.match(app, /if\(st\.returnPhaseShown!==rs\.phase\)\{st\.returnPhaseShown=rs\.phase; lcSetPhase\('Return — '\+rs\.phase\);\}/);
});

test('flight HUDs are transparent and stack their data vertically', () => {
  // No panel behind the data anywhere in a flight HUD: no background,
  // no border, no backdrop blur, no shadow — so no background can hide
  // the exhaust. Text stays legible over the scene via text-shadow.
  assert.match(css, /#launchHud\{[^}]*background:transparent;[^}]*border:0;[^}]*text-shadow:/);
  assert.doesNotMatch(css, /#launchHud\{[^}]*background:var\(--panel\)/);
  assert.doesNotMatch(css, /#launchHud\{[^}]*backdrop-filter:blur/);
  assert.match(css, /#lcCockpit\{[^}]*background:transparent;[^}]*border:0;[^}]*box-shadow:none;/);
  assert.match(css, /#lcCueBanner\{[^}]*background:transparent;[^}]*border:0;/);
  assert.match(css, /\.atmo-card\{background:transparent;[^}]*border:0;/);
  assert.match(css, /#followHud\{[^}]*background:transparent;[^}]*border:0;/);
  assert.doesNotMatch(css, /^#transitHud\{/m, 'deep-local-98: transitHud rule deleted');
  assert.doesNotMatch(css, /#flightHud|#flHud/, 'deep-local-98: flightHud selectors deleted');
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false, 'transit module deleted');
  // Data stacks vertically in every flight HUD: one item per row.
  assert.match(css, /#launchTel\{display:grid;grid-template-columns:1fr;/);
  assert.match(css, /#launchHud \.lmini\{display:flex;flex-direction:column;/);
  assert.match(css, /#lcCockpit \.lcCpMetrics\{display:grid;grid-template-columns:1fr;/);
  assert.match(css, /#lcCockpit \.lcCpHead,#lcCockpit \.lcCpClock\{display:flex;flex-direction:column;/);
  assert.doesNotMatch(css, /#transitMetrics/, 'transit metrics CSS deleted');
  assert.match(css, /#followHud\{[^}]*background:transparent;border:0;/, 'live follow HUD stays transparent');
});

test('flight HUD collapses to one small bubble; the bubble opens it, nothing hides the flame', () => {
  // Default state is collapsed: panels hide behind a 44px bubble in
  // the top-right corner (the bottom icon row stays live — see
  // hud-panels-phone.test.mjs), so the screen — and the flame below
  // the booster — stays clear. Tapping the bubble opens the HUD (telemetry +
  // controls); tapping it again collapses it back to the bubble.
  // Applies to every flight HUD, every stage, every mission.
  assert.match(html, /<button id="launchHudBubble" type="button" aria-label="Flight data — show HUD" title="Flight data" aria-expanded="false">🎛️<\/button>/);
  assert.match(css, /#launchHudBubble\{position:fixed;top:calc\(12px \+ env\(safe-area-inset-top\)\);right:calc\(12px \+ env\(safe-area-inset-right\)\);[^}]*width:44px;height:44px;[^}]*border-radius:50%/);
  assert.match(css, /body\.launching #launchHudBubble\{display:flex\}/);
  assert.match(css, /body\.launching:not\(\.launch-hud-open\) #launchHud>\*:not\(\.lmini\)\{display:none!important\}/); /* deep-local-127/150 collapsed live mini-counter */
  // The HUD never gets a background, even where backdrop-filter is
  // unsupported: #launchHud is deliberately excluded from the fallback.
  assert.doesNotMatch(css, /@supports not \(\(backdrop-filter[^}]*#launchHud/);
  // The bubble toggles the open class and syncs its label; entering or
  // leaving a launch resets it to collapsed (bubble only).
  assert.match(app, /function lcHudBubbleSync\(\)\{var b=document\.getElementById\('launchHudBubble'\); if\(!b\)return;/);
  assert.match(app, /lcBind\('launchHudBubble','onclick',function\(\)\{document\.body\.classList\.toggle\('launch-hud-open'\); lcHudBubbleSync\(\);/);
  assert.match(app, /deep-local-111 HUD state owner-only, no force-close/); /* integrate229 re-pin: behaviour is no force-close on profile flip */
});

test('the TLE fallback banner never crosses the booster during a launch', () => {
  // The brown "Live Hubble TLE — bundled seed in use" banner crossed
  // the rocket body in all 5 videotex frames: on phone widths it
  // docks at top:calc(var(--topH) + 8px), mid-screen, exactly where
  // the chase camera puts the booster. While launching it is hidden
  // outright — the issue is still recorded (window.__loadIssues +
  // console.warn) and the banner returns after the flight.
  assert.match(css, /body\.launching[^{]*#loadIssue\{display:none!important\}/);
  assert.match(app, /document\.body\.classList\.add\('launching'\)/);
  assert.match(app, /document\.body\.classList\.remove\('launching'\)/);
});

test('package A: UniverseStatus exposes the Falcon flight; dead voyage fields excised in 100', () => {
  assert.match(app, /launchActive:S\.flight\.launchActive,launchPhase:launchTelemetry\.phase,launchClock:launchTelemetry\.clock/);
  assert.doesNotMatch(app, /flight:flight\.active|flightElapsed:|flightRange:|flightG:|flightDiag:/);
  assert.doesNotMatch(app, /var flight=\{/);
});

test('panel view fix: orbit/descent/time/chrome panels hide to tabs, none overlap', () => {
  // Owner report 2026-12-12 (Moon orbit, phone): title overlapped the
  // body status line, the time panel covered the nav stack, and the
  // orbit/descent panel covered half the screen with no way to hide it.
  // Every overlay panel now has a hide control leaving only a small
  // tab; hiding is display:none so no click-blocker remains.
  assert.match(uiux, /hideable\('orbitCtl', 'orbitHide', 'orbitShow', 'orbit-hidden'/);
  assert.match(uiux, /hideable\('physicalViewCtl', 'physicalHide', 'physicalShow', 'physical-hidden'/);
  assert.match(uiux, /mkBtn\('controlsHide'/);
  assert.match(uiux, /mkBtn\('chromeHide'/);
  assert.match(css, /body\.orbit-hidden #orbitCtl\{display:none!important\}/);
  assert.match(css, /body\.physical-hidden #physicalViewCtl\{display:none!important\}/);
  assert.match(css, /body\.controls-hidden \.controls\{display:none!important\}/);
  assert.match(css, /body\.chrome-hidden \.top,body\.chrome-hidden \.topstack\{display:none!important\}/);
  // Status line below the measured nav stack, clear of the title.
  assert.match(css, /#travelTxt\{top:calc\(var\(--topH,120px\) \+ 6px\)/);
  // Time panel opens below the nav stack, never over it.
  assert.match(css, /body\.sim-clock-context\.launch-hud-open \.controls\{top:calc\(var\(--topH,120px\) \+ 6px\)\}/);
  // Nav stack stops short of the bubble; cancel docks below the bubble.
  assert.match(css, /body\.sim-clock-context \.topstack\{right:calc\(64px/);
  assert.match(css, /#travelCancel\{top:calc\(62px/);
  // Orbit panel capped + internal scroll at both widths.
  assert.match(css, /#orbitCtl\{max-height:min\(46dvh/);
  assert.match(css, /#orbitCtl\{left:calc\(8px[^}]*max-height:min\(42dvh/);
  // Measured open-time-panel height feeds the stacking offsets.
  assert.match(app, /rs\.setProperty\('--timeH'/);
});

test('observation landing teleports to real terrain; no preview descent', () => {
  // Owner direction 2026-12-14 supersedes the 2026-12-12 continuity
  // rule: Observation landing is an instant teleport onto real terrain,
  // rising teleports back to the picked orbit. No descent/ascent
  // animation or gravity-ease preview flight exists any more.
  assert.doesNotMatch(app, /function startPreviewDescent/);
  assert.doesNotMatch(app, /function startPreviewAscent/);
  assert.doesNotMatch(app, /previewFlight/);
  assert.match(app, /function observationTeleportSurface\(id,site\)/);
  assert.match(app, /function observationTeleport\(to,opts\)/);
  assert.match(app, /enterOrbit\(cfgC\.id,makeOrbitState\(cfgC\.id,pickedC\)\.distanceKm,0\)/);
  assert.match(app, /lastPickedOrbitKm\[id\]=state\.distanceKm/);
  // Surface 🚀 still rises to the picked distance (teleport in Observation).
  assert.match(app, /exitSurface\(\{continuous:true\}\)/);
  assert.match(app, /opts&&opts\.continuous/);
});

test('hiding time controls via the panel restores the HUD bubble collapsed state', () => {
  // The bubble click path syncs icon/aria/title via lcHudBubbleSync; the
  // in-panel hide path must leave the identical collapsed state, not a
  // stale ✕ icon on a closed HUD.
  assert.match(uiux, /bub\.textContent = '🎛️';/);
  assert.match(uiux, /bub\.setAttribute\('aria-label', 'Flight data — show HUD'\);/);
  assert.match(app, /b\.textContent=open\?'✕':'🎛️'/);
});

test('ui polish: eclipse banner docks once on phones, never stretched top+bottom', () => {
  // Measured 390x844 before: banner rect 195x593 — phone bottom: dock
  // plus a later top: rule stretched the fixed banner between them.
  const polish = css.slice(css.indexOf('UI/UX polish (2026-12-12)'));
  assert.match(polish, /@media\(max-width:700px\)\{#eclipseBanner\{top:auto\}\}/);
});

test('ui polish: touch targets 40px floor, 44px on touch pointers', () => {
  const polish = css.slice(css.indexOf('UI/UX polish (2026-12-12)'));
  // #controlsHide measured 24x44 on the phone before this pass.
  assert.match(polish, /#controlsHide\{min-width:40px;min-height:40px\}/);
  assert.match(polish, /\.info \.actions button\{min-width:40px;min-height:40px\}/);
  assert.match(polish, /@media\(max-width:700px\),\(pointer:coarse\)\{/);
  assert.match(polish, /#controlsHide,\.info \.actions button,#telemetry h4,#lcCueBanner button\{min-width:44px;min-height:44px\}/);
  assert.match(polish, /#lcReturnLab select,#lcFlightLab select,#lcFlightLab input\{min-height:44px;font-size:16px\}/);
  assert.match(polish, /\.setrow input\[type=range\]\{min-height:44px\}/);
});

test('ui polish: panel scroll is contained with momentum and a visible scrollbar', () => {
  const polish = css.slice(css.indexOf('UI/UX polish (2026-12-12)'));
  assert.match(polish, /\.side,\.info,#telemetry,\.legend\.open,\.searchres,#destList,#surfHud,\n#launchHud\{touch-action:pan-y\}/);
  assert.match(polish, /overscroll-behavior:contain;-webkit-overflow-scrolling:touch/);
  assert.match(polish, /scrollbar-width:thin/);
  assert.match(polish, /::-webkit-scrollbar-thumb\{background:rgba\(125,211,252,\.4\)/);
  // No backdrop blur reintroduced, no layout-property animation added.
  assert.doesNotMatch(polish, /backdrop-filter:blur/);
  assert.doesNotMatch(polish, /transition:[^}]*\b(width|height|top|left|margin|padding)\b/);
});

test('ui polish: safe-area landscape, landscape-phone and tablet rules', () => {
  const polish = css.slice(css.indexOf('UI/UX polish (2026-12-12)'));
  assert.match(polish, /\.controls\{left:calc\(8px \+ env\(safe-area-inset-left\)\);right:calc\(8px \+ env\(safe-area-inset-right\)\)\}/);
  assert.match(polish, /#launchBtns,#surfBar\{padding-left:env\(safe-area-inset-left\)/);
  assert.match(polish, /@media\(max-height:500px\)\{\.hint,\.legend\{display:none\}\}/);
  assert.match(polish, /@media\(min-width:701px\) and \(max-width:900px\)\{\n \.side,\.info\{width:min\(300px,calc\(50vw - 44px\)\)\}/);
  assert.match(polish, /\.modes :focus-visible,\.controls :focus-visible\{outline-offset:-3px\}/);
});

test('ui polish: legend toggle and custom-speed input reach the target floor', () => {
  const polish = css.slice(css.indexOf('UI/UX polish (2026-12-12)'));
  assert.match(polish, /\.legend\{max-height:62px\}\n\.legend \.legendTgl\{min-height:44px\}/);
  assert.match(polish, /\.controls input\[type=number\],\.controls input\[type=datetime-local\]\{min-height:40px\}/);
});

test('ui polish: focus follows panel hide/show, never dropped to body', () => {
  assert.match(uiux, /document\.body\.classList\.add\(bodyCls\); sync\(\);\n        if \(!show\.hidden\) show\.focus\(\);/);
  assert.match(uiux, /document\.body\.classList\.remove\(bodyCls\); sync\(\);\n        hide\.focus\(\);/);
  assert.match(uiux, /cShow\.hidden = false;\n          cShow\.focus\(\);/);
  assert.match(uiux, /cShow\.hidden = true;\n        cHide\.focus\(\);/);
  assert.match(uiux, /chromeShow\.hidden = false;\n        chromeShow\.focus\(\);/);
  assert.match(uiux, /chromeShow\.hidden = true;\n        chromeHide\.focus\(\);/);
  // Escape closing a bubble panel returns focus to its rail button.
  assert.match(uiux, /p\.contains\(document\.activeElement\)\) focusIdx = i;/);
  assert.match(uiux, /querySelectorAll\('#bubbleRail button'\)\[focusIdx\]/);
  // Dismissible banners are keyboard-operable.
  assert.match(uiux, /\['err', 'loadIssue'\]\.forEach/);
  assert.match(uiux, /el\.setAttribute\('tabindex', '0'\);/);
  assert.match(uiux, /getElementById\('closeInfo'\)/);
});

test('beginning at the pad does not force-close a HUD the user opened while loading', () => {
  const begin = app.match(/function beginLaunchAtPad\(\)\{[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(begin, 'beginLaunchAtPad found');
  assert.doesNotMatch(begin, /classList\.remove\('launch-hud-open'\)/);
  // Collapsed-by-default still comes from the clock-context change.
  // (document.body: bare `body` was the takeover-1 entry crash on the
  // owner's phone — this pin previously matched the buggy text while
  // no test executed the route; tests/entry-clock-profile.test.mjs does.)
  assert.match(app, /if\(changed\)\{lcHudBubbleSync\(\);\}/); /* deep-local-111 */
});
