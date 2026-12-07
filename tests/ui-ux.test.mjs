import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = read('style.css');
const html = read('index.html');
const uiux = read('universe-ui-ux.js');
const integration = read('universe-integration.js');
const app = read('app.js');

test('chrome is compact: brand paragraph and wrapping nav rows are gone', () => {
  assert.match(css, /\.brand p\{display:none\}/);
  assert.match(css, /\.modes,\.scalebar\{flex-wrap:nowrap;overflow-x:auto/);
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

test('cockpit starts collapsed, clear of controls, hidden in immersive modes', () => {
  assert.match(integration, /collapsed: true/);
  assert.match(html, /#cockpitMount\{[^}]*bottom:calc\(var\(--ctlH,84px\) \+ 10px\)[^}]*max-height:45dvh/);
  assert.match(css, /body\.surfacing #cockpitMount\{display:none!important\}/);
});

test('cockpit time scale drives the real speed control, dead hooks removed', () => {
  assert.match(integration, /getElementById\('speedSel'\)/);
  assert.doesNotMatch(integration, /onAbort|onAutopilot|onSound/);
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
  assert.match(html, /<script src="universe-ui-ux\.js"><\/script>/);
});

test('info close does not stop following; inspect does not lock follow', () => {
  assert.match(app, /closeInfo'\).onclick=function\(\)\{infoPanel\.classList\.remove\('show'\)\}/);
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
  assert.match(integration, /window\.UniverseState = \{ getState: getState/);
  assert.match(integration, /UniverseState\.getState\(\)/);
});

test('compaction: icon transport, green-dot status, compact speed labels', () => {
  assert.match(html, /id="pauseBtn"[^>]*aria-label="Pause"[^>]*>⏸<\/button>/);
  assert.match(html, /id="revBtn"[^>]*aria-label="Reverse time"[^>]*>⏪<\/button>/);
  assert.match(html, /id="motionStatus"[^>]*aria-label="Running"[^>]*><span class="dot"><\/span><\/span>/);
  assert.doesNotMatch(html, />RUNNING</);
  assert.match(html, /<option value="86400" selected>1d\/s<\/option>/);
  assert.match(app, /'d\/s'/);
  assert.doesNotMatch(app, /day'\+.*'\/sec'/);
  assert.match(css, /#pauseBtn,#revBtn,#labelsBtn,#resetBtn,#timeToggle,#goDate\{min-width:44px/);
});

test('compaction: no duplicate nav row, single modes line', () => {
  assert.doesNotMatch(html, /class="scalebar"/);
  assert.doesNotMatch(html, /data-scale=/);
  const modes = [...html.matchAll(/data-mode="([a-z]+)"/g)].map(m => m[1]);
  assert.equal(new Set(modes).size, modes.length, 'duplicate mode buttons');
  assert.equal(modes.length, 18);
});
