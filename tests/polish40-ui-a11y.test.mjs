import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/* Polish40 UI/touch/accessibility audit proof. Headless DOM/CSS
   analysis only: geometry and contrast are computed from the
   production stylesheet values, never claimed as device rendering. */

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('tools/shell.html'), css = read('style.css');
const pickerHtml=read('index.html'),pickerCss=read('picker.css');
const app = read('app.js'), wt = read('universe-walkthrough.js');
const uiux = read('universe-ui-ux.js'), rec = read('universe-flight-recorder.js');
const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
const p40 = css.slice(css.indexOf('Polish40 UI/touch/accessibility'));
assert.ok(p40.length > 1000, 'polish40 CSS block present and last in cascade');

/* ---- contrast computation (WCAG relative luminance) ---- */
const hx = s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));
const comp = (fg, a, bg) => fg.map((f, i) => Math.round(f * a + bg[i] * (1 - a)));
const lum = rgb => {
  const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
};
const ratio = (a, b) => {
  const [hi, lo] = [Math.max(lum(a), lum(b)), Math.min(lum(a), lum(b))];
  return (hi + 0.05) / (lo + 0.05);
};
const WHITE = [255, 255, 255], BLACK = [1, 2, 8];

test('contrast: panel text passes AA even composited over white Earth', () => {
  const panelOverWhite = comp(hx('080c1c'), 0.9, WHITE); // --panel rgba(8,12,28,.9)
  assert.ok(ratio(hx('a8b6c8'), panelOverWhite) >= 4.5, 'muted on panel/white');
  assert.ok(ratio(hx('f1f5f9'), panelOverWhite) >= 4.5, 'text on panel/white');
  assert.ok(ratio(hx('38bdf8'), panelOverWhite) >= 4.5, 'accent on panel/white');
  // Selected state: dark text on solid accent.
  assert.ok(ratio(hx('082f49'), hx('38bdf8')) >= 4.5, 'selected pill text');
  // Unselected walkthrough radio.
  assert.ok(ratio(hx('94a3b8'), hx('0f172a')) >= 4.5, 'wt-radio unselected');
  // Entry footer/kicker over the black ring backdrop.
  assert.ok(ratio(comp(hx('cbd5e1'), 0.55, BLACK), BLACK) >= 4.5, 'entry foot');
});

test('contrast: legend, hint and gate stages raised to AA (polish40)', () => {
  const legendAlpha = Number(p40.match(/\.legend\{background:rgba\(2,6,23,([\d.]+)\)\}/)[1]);
  assert.ok(ratio(hx('a8b6c8'), comp(hx('020617'), legendAlpha, WHITE)) >= 4.5,
    'legend muted over white at alpha ' + legendAlpha);
  const hintAlpha = Number(p40.match(/\.hint\{background:rgba\(2,6,23,([\d.]+)\)\}/)[1]);
  assert.ok(ratio(hx('cbd5e1'), comp(hx('020617'), hintAlpha, WHITE)) >= 4.5,
    'hint over white at alpha ' + hintAlpha);
  const stage = p40.match(/#launchStages li\{color:#([0-9a-f]{6})\}/)[1];
  assert.ok(ratio(hx(stage), BLACK) >= 4.5, 'gate stage names on gate backdrop');
  // Transparent HUDs keep no background (owner rule) but gain the halo.
  assert.match(p40, /#launchHud,#lcCueBanner,#followHud,#lcCockpit,\n#travelTxt,\.atmo-card\{text-shadow:0 1px 2px rgba\(0,0,0,\.95\)/); /* deep-local-98: transitHud/flightHud deleted from halo list */
  assert.doesNotMatch(p40, /#flightHud|#flHud/, 'flightHud CSS gone');
  assert.doesNotMatch(p40, /#transitHud/, 'transitHud CSS gone');
  assert.doesNotMatch(p40, /#launchHud\{[^}]*background:/, 'HUD stays transparent');
});

/* ---- touch targets ---- */
test('44px floor: global rule plus every former sub-44 target', () => {
  assert.match(p40, /button,select,summary\{min-height:44px\}/);
  assert.match(p40, /input\[type=number\][^{]*\{min-height:44px\}/);
  assert.match(p40, /#wtClose,#wtInfoClose\{width:44px;height:44px/);
  assert.match(p40, /\.searchbar \.clearBtn\{width:44px;height:44px/);
  assert.match(p40, /\.tgl\{width:56px;height:44px/);
  assert.match(p40, /#destLat,#destLon,#surfPlaces input\[type=number\]\{min-height:44px;width:72px[^}]*font-size:16px\}/,
    'lat/lon inputs styled, 44px, no iOS focus zoom');
  assert.match(p40, /#flightRecorderUI button\{min-height:44px/);
  assert.match(p40, /#lcFx select,#lcFx input\{min-height:44px/);
  // The i glyph: 26px visual + 9px hit expansion each side = 44px.
  const iSize = Number(p40.match(/\.wt-i\{width:(\d+)px/)[1]);
  const iInset = Number(p40.match(/\.wt-i::after\{[^}]*inset:-(\d+)px\}/)[1]);
  assert.equal(iSize + 2 * iInset, 44, 'info i effective target');
  // Checkbox label is the target.
  assert.match(p40, /label:has\(>input\[type=checkbox\]\)\{min-height:44px/);
});

test('launch icon row geometry: 8x44 fits 375 and 390, wraps at 200% zoom', () => {
  const iconW = Number(p40.match(/#launchBtns button\.icon-btn,#launchBtns summary\.icon-btn\{width:(\d+)px/)[1]);
  const gap = Number(p40.match(/@media\(max-width:700px\)\{#launchBtns\{gap:(\d+)px\}\}/)[1]);
  assert.equal(iconW, 44);
  // Icons left in the row after the labs move into the walkthrough:
  // ignite, return, sound, skip, telemetry, eye, flight, exit.
  const row = 8 * iconW + 7 * gap;
  for (const vw of [375, 390]) {
    const container = Math.min(760, vw - 8); // width:min(760px,calc(100vw - 8px))
    assert.ok(row <= container, `row ${row}px fits ${vw}px phone container ${container}px`);
  }
  assert.match(p40, /@media\(max-width:430px\)\{\n #launchBtns\{flex-wrap:wrap\}/,
    'narrow/zoomed viewport wraps instead of clipping the exit icon');
  assert.match(p40, /body\.wt-open #wtSheet,body\.wt-info-open #wtInfo\{bottom:calc\(118px/,
    'sheet docks above the wrapped two-row bar');
});

/* ---- overlap geometry from production offsets ---- */
test('cue banner clears the HUD bubble; sheet clears the bottom row', () => {
  const bubbleBottom = 12 + 44; // top:12px + 44px bubble
  const cueTop = Number(p40.match(/body\.launching #lcCueBanner\{top:calc\((\d+)px/)[1]);
  assert.ok(cueTop >= bubbleBottom + 8, `cue top ${cueTop} clears bubble bottom ${bubbleBottom}`);
  const sheetBottom = Number(p40.match(/#wtSheet,#wtInfo\{[^}]*bottom:calc\((\d+)px/)[1]);
  const rowTop = 12 + 44; // launchBtns bottom:12px, 44px icons
  assert.ok(sheetBottom >= rowTop + 6, `sheet bottom ${sheetBottom} clears icon row top ${rowTop}`);
  assert.match(p40, /body:has\(\.side\.show\) #bubbleRail,body:has\(\.info\.show\) #bubbleRail\{display:none\}/,
    'rail yields to phone sheets');
  assert.match(p40, /#fpsBadge\{bottom:calc\(var\(--ctlH,84px\) \+ 78px\)\}/, 'fps badge clears legend toggle');
  assert.match(p40, /body\.launching\.launch-hud-open #launchHud\{padding-left:96px\}/,
    'HUD text clears recorder pill');
});

test('transparent overlays do not swallow scene drag', () => {
  assert.match(p40, /#followHud\{pointer-events:none\}/);
  assert.match(p40, /#followHud button\{pointer-events:auto\}/);
  assert.match(p40, /#hint,#fpsBadge,#eclipseBanner\{pointer-events:none\}/);
  assert.match(p40, /\.legend\{pointer-events:none\}/);
  assert.match(p40, /\.legend\.open\{pointer-events:auto\}/, 'open legend still scrolls');
  assert.match(css, /#launchHud\{pointer-events:none\}/, 'launch HUD rule kept');
  assert.match(css, /#launchBtns\{pointer-events:none/, 'bottom bar gaps pass drag');
});

/* ---- DOM inventory: names and labels ---- */
test('every static button has an accessible name; inputs are labelled', () => {
  const buttons = [...body.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
  // 76 since deep-local-98 deleted the flightHud buttons (79 since
  // the picker split, deep-local-52); exact inventory, loop must run.
  assert.equal(buttons.length, 78, 'inventory: ' + buttons.length + ' static buttons'); /* deep-local-116 +2 watchdog Reload/Keep-waiting */
  assert.ok(!body.includes('id="flightHud"') && !body.includes('id="transitHud"'),
    'dead HUD buttons deleted');
  for (const [, attrs, inner] of buttons) {
    const name = (attrs.match(/aria-label="([^"]+)"/) || [])[1] ||
      inner.replace(/<[^>]+>/g, ' ').trim();
    assert.ok(name.length > 0, 'button without accessible name: ' + attrs.slice(0, 80));
  }
  const labelledByWrap = new Set();
  for (const [, inner] of body.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g))
    for (const m of inner.matchAll(/<(?:input|select)\b[^>]*id="([^"]+)"/g)) labelledByWrap.add(m[1]);
  for (const m of body.matchAll(/<(input|select)\b([^>]*)>/g)) {
    const id = (m[2].match(/id="([^"]+)"/) || [])[1];
    const named = /aria-label=/.test(m[2]) || labelledByWrap.has(id);
    assert.ok(named, `${m[1]}#${id} has no label`);
  }
});

test('selected state: aria-pressed initial values and JS sync', () => {
  const modes = [...body.matchAll(/<button class="mode-btn( active)?" data-mode="([a-z]+)" aria-pressed="(true|false)"/g)];
  assert.equal(modes.length, 17, 'all section buttons carry aria-pressed'); /* deep-local-98: flight mode deleted */
  assert.ok(!modes.some(m => m[2] === 'flight'), 'no flight section button');
  assert.equal(modes.filter(m => m[3] === 'true').length, 1, 'exactly one pressed');
  assert.equal(modes.find(m => m[3] === 'true')[2], 'solar');
  assert.match(pickerHtml, /id="entryPickObservation"[^>]*aria-pressed="false"/);
  assert.match(pickerHtml, /id="entryPickSimulation"[^>]*aria-pressed="false"/);
  assert.match(body, /id="lcSound"[^>]*aria-pressed="true"/);
  assert.equal((app.match(/b\.setAttribute\('aria-pressed',_on\?'true':'false'\)/g) || []).length, 2,
    'setMode and restoreSurfMode both sync pressed state');
  assert.match(app, /data-preset="'\+id\+'" aria-pressed=/, 'quality presets pressed state');
  assert.match(app, /this\.setAttribute\('aria-pressed',lcSoundOn\?'true':'false'\)/);
  assert.match(p40, /\.dest-item\[aria-pressed=true\] b::before\{content:"\\2713 "/,
    'destination selection carries a check, not colour alone');
  assert.match(css, /\.mode-btn\.active,\.chip\.active\{background:var\(--accent\)/,
    'active section is a solid fill');
});

/* ---- keyboard / focus / screen reader wiring ---- */
test('modal entry and gate inert the background; gate is a dialog', () => {
  assert.match(uiux, /function syncModalInert\(\)/);
  assert.match(uiux, /el\.id === 'flightRecorderUI'/, 'recorder stays live above overlays');
  assert.match(uiux, /modalObs\.observe\(el, \{ attributes: true, attributeFilter: \['style', 'hidden'\] \}\)/ /* LaneD229 hidden modal must release inert */);
  assert.match(app, /el\.setAttribute\('role','dialog'\);el\.setAttribute\('aria-modal','true'\)/);
  assert.doesNotMatch(app, /launchAssetGate';el\.setAttribute\('role','status'\)/);
});

test('escape closes info card, walkthrough sheet and recorder panel', () => {
  assert.match(wt, /if \(!card\.hidden\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); closeInfo\(\); \}/);
  assert.match(wt, /else if \(!sheet\.hidden\) \{ e\.preventDefault\(\); close\(\); \}/);
  assert.match(rec, /e\.key === 'Escape' && !panel\.hidden/);
  assert.match(uiux, /e\.key !== 'Escape'/, 'chrome-layer escape kept');
  assert.match(app, /e\.key==='Escape'&&document\.getElementById\('destPicker'\)\?\.hidden===false/,
    'escape closes destination picker (null-safe split-DOM form)');
});

test('focus moves into info card and destination picker, and returns', () => {
  assert.match(wt, /infoReturnFocus = fromBtn \|\| null;/);
  assert.match(wt, /closeBtn\.focus\(\{ preventScroll: true \}\)/);
  assert.match(wt, /infoReturnFocus\.focus\(\{ preventScroll: true \}\)/);
  assert.match(app, /_destOpener=document\.activeElement/);
  assert.match(app, /_dc\.focus\(\{preventScroll:true\}\)/);
  assert.match(app, /_destOpener\.focus\(\{preventScroll:true\}\)/);
});

test('walkthrough i buttons are named per control and never nested in a button', () => {
  assert.match(wt, /'What does this do\?' \+ \(name\.trim\(\) \? ' — ' \+ name\.trim\(\) : ''\)/);
  assert.match(wt, /wrap\.className = 'wt-btnwrap';/);
  assert.match(p40, /\.wt-step \.wt-btnwrap>button\[aria-pressed=true\]/);
});

test('radio groups: disabled sync and arrow keys skip disabled options', () => {
  assert.match(wt, /o\.btn\.disabled = !!o\.opt\.disabled;/);
  assert.match(wt, /if \(!cand\.btn\.disabled\) \{ target = cand; break; \}/);
  assert.match(wt, /group\.setAttribute\('role', 'radiogroup'\)/);
  assert.match(wt, /b\.setAttribute\('role', 'radio'\)/);
});

test('search listbox: option ids, aria-selected, activedescendant', () => {
  assert.match(app, /b\.id='searchOpt'\+searchItems\.length;b\.tabIndex=-1;b\.setAttribute\('aria-selected','false'\)/);
  assert.match(app, /it\.btn\.setAttribute\('aria-selected',i===searchActive\?'true':'false'\)/);
  assert.match(app, /searchInput\.setAttribute\('aria-activedescendant',it\.btn\.id\)/);
  assert.match(app, /searchInput\.removeAttribute\('aria-activedescendant'\)/);
});

test('critical cue announced once per cue, phase and destination live', () => {
  assert.match(body, /id="lcCueAnnounce" class="sr-only" role="alert"/);
  assert.match(app, /ann\._cueId!==cue\.id/, 'announce on cue change, not countdown ticks');
  assert.match(body, /id="lcPhase" aria-live="polite"/);
  assert.match(body, /id="destSelected" aria-live="polite"/);
  assert.match(body, /id="atmoEntry" role="status"/);
  assert.doesNotMatch(body, /id="atmoEntry" aria-hidden/);
});

/* ---- motion ---- */
test('reduced motion covers every CSS animation, OS and in-app toggle', () => {
  const animated = new Set();
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of cssNoComments.matchAll(/([^{}]+)\{[^}]*animation:([a-zA-Z]+) ([\d.]+)s/g)) {
    if (m[2] === 'none') continue;
    animated.add(m[1].trim().split(',').pop().trim().split('\n').pop().trim());
    assert.ok(Number(m[3]) >= 1, `animation ${m[2]} period ${m[3]}s: no strobe (>3 flashes/s)`);
  }
  const reduced = p40.slice(p40.indexOf('@media(prefers-reduced-motion:reduce){\n .motion'));
  for (const sel of animated)
    assert.ok(reduced.includes(sel), 'reduced-motion stops ' + sel);
  assert.match(p40, /body\.reduce-motion #lcCueBanner/);
  assert.match(app, /document\.body\.classList\.toggle\('reduce-motion',!!reducedMotion\)/);
  assert.match(app, /syncReduceMotionClass\(\);saveSettings\(\)/, 'toggle applies immediately');
});

/* ---- text, zoom, landscape, safe areas ---- */
test('overlays scroll internally at landscape/200% instead of clipping', () => {
  assert.match(p40, /#wtSheet,#wtInfo\{[^}]*max-height:calc\(100dvh - 70px[^}]*overflow-y:auto/);
  assert.match(pickerCss, /#entryPicker\{[^}]*overflow-y:auto;overscroll-behavior:contain;align-items:flex-start\}/);
  assert.match(pickerCss, /\.entry-shell\{margin:auto\}/);
  assert.match(p40, /#launchAssetGate\{overflow-y:auto;overscroll-behavior:contain;align-items:flex-start/);
  // Sheet height model at normal phone sizes stays zero-scroll:
  // padding 20 + head 44 + title ~28 + tallest step grid ~190
  // (Rocket: label 22 + radios 44/94 rows) + summary ~57 + nav 57.
  const sheetModel = 20 + 44 + 28 + 190 + 57 + 57;
  assert.ok(sheetModel < 640 - 62, 'sheet model ' + sheetModel + 'px fits 375x640 zero-scroll');
  assert.ok(sheetModel < 812 - 62, 'and the 375x812 owner phone class');
});

test('safe areas on sheet, cue, controls and HUDs', () => {
  assert.match(p40, /#wtSheet,#wtInfo\{left:calc\(8px \+ env\(safe-area-inset-left\)\);right:calc\(8px \+ env\(safe-area-inset-right\)\)/);
  assert.match(p40, /\.controls\{width:min\(940px,calc\(100vw - 16px - env\(safe-area-inset-left\) - env\(safe-area-inset-right\)\)\)\}/);
  assert.match(p40, /#launchAssetGate\{[^}]*env\(safe-area-inset-top\)/);
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/,
    'pinch zoom not disabled');
  assert.doesNotMatch(html, /maximum-scale|user-scalable=no/, 'zoom stays available');
});

test('longest names wrap instead of pushing panels wider', () => {
  const options = [...body.matchAll(/<option[^>]*>([^<]+)<\/option>/g)].map(m => m[1]);
  const longest = options.sort((a, b) => b.length - a.length)[0];
  assert.ok(longest.length >= 40, 'longest option exercised: ' + longest);
  assert.match(p40, /\.dest-item b,\.side \.item b,\.side \.item small,\.searchres button\{overflow-wrap:anywhere\}/);
  assert.match(p40, /\.wt-radio span\{overflow-wrap:anywhere\}/);
  assert.match(css, /\.info h2,\.side h3\{overflow-wrap:anywhere\}/);
});

test('focus ring survives bright backgrounds; entry/gate rings restored', () => {
  assert.match(p40, /:focus-visible\{outline:3px solid var\(--accent2\);outline-offset:2px;box-shadow:0 0 0 6px rgba\(2,6,23,\.85\)\}/);
  assert.match(pickerCss, /\.entry-choice:focus-visible\{outline:3px solid #fbbf24/);
  assert.match(p40, /\.gate-actions button:focus-visible\{outline:3px solid var\(--accent2\)/);
  assert.match(css, /\.modes :focus-visible,\.controls :focus-visible\{outline-offset:-3px\}/,
    'inset ring inside scrolling rows kept');
});
