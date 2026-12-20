import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const app = readFileSync('app.js', 'utf8');
const model = readFileSync('lunx-model.js', 'utf8');
const css = readFileSync('style.css', 'utf8');

/* Route audit (takeover-2 owner logs): spacecraft disappears,
 * black view, blurry ground, overlapping panels, Watch booster,
 * residency retention. Each test replays a recorded state or
 * pins the wiring that removes the root cause. */

test('owner log 1 settle state: warmup incomplete after handoff no longer deadlocks capsule', () => {
  const state = { mobile: true, phase: 'departure', airborne: true, handedOff: true,
    warp: 86400, fps: 30, residency: { textureMiBEstimate: 350 }, programs: 120,
    queue: { running: 0, queued: 19 }, warmup: { complete: false },
    earthTiles: { resident: 50, cap: 112 } };
  const d = A.heavyLoadDecision(state, 'capsule');
  assert.equal(d.allow, true, d.reason);
  assert.equal(d.reason, 'post-handoff-settle-window');
  assert.ok(!A.assess(state).reasons.some(r => r.includes('warmup')), 'no warmup score after handoff');
});

test('settle waiver is narrow: fps collapse, queue running, or pre-handoff still defer', () => {
  const base = { mobile: true, phase: 'departure', airborne: true, handedOff: true,
    warp: 86400, fps: 30, residency: { textureMiBEstimate: 350 }, programs: 120,
    queue: { running: 0, queued: 19 }, warmup: { complete: false },
    earthTiles: { resident: 50, cap: 112 } };
  assert.equal(A.heavyLoadDecision({ ...base, fps: 6.3 }, 'capsule').allow, false, 'fps collapse defers');
  assert.equal(A.heavyLoadDecision({ ...base, queue: { running: 1, queued: 19 } }, 'capsule').allow, false, 'queue running defers');
  assert.equal(A.heavyLoadDecision({ ...base, handedOff: false }, 'capsule').allow, false, 'pre-handoff warmup still gates');
});

test('handoff clears a frozen streaming gate and releases the upper duplicate', () => {
  assert.match(app, /st\.handedOff=true;st\.orbitTarget=target;\/\* deep-local-15: stage2 stays visible through disconnect[\s\S]*?\*\/try\{const _g=document\.getElementById\('launchAssetGate'\);if\(_g&&_g\.dataset\.state==='streaming'\)\{_g\.dataset\.state='ready';_g\.style\.display='none';\}\}/);
  assert.match(app, /releaseLaunchDuplicate\(\);/);
  assert.match(app, /function releaseLaunchDuplicate\(\)\{try\{if\(destinationReturnModel\?\.adopted\)return;if\(launchDuplicateReleased\|\|typeof destinationReturnModel==='undefined'\|\|!destinationReturnModel\|\|typeof launchState==='undefined'\|\|!launchState\|\|!launchState\.handedOff\)return;/);
  assert.match(app, /shedResident\?\.\(18,16\)/, 'surface tiles shed after handoff');
});

test('upper duplicate release: policy flip, protected shared data, retire, reset restores', () => {
  assert.match(model, /let upperDuplicateReleased=false;const stage2Policy=\(g,source\)=>upperDuplicateReleased\|\|source\.assembly!=='upper'\|\|stage2Only\.has\(g\);/);
  assert.match(model, /releaseUpperDuplicate\(keep\)\{if\(upperDuplicateReleased\)return\{already:true\};/);
  assert.match(model, /sharedImagesReleased:shared/); /* takeover-8/9 */
  assert.match(model, /retireAssemblies\(\['upper'\]\)/);
  assert.match(model, /clearRetired\(\)\{retiredAssemblies\.clear\(\);wantedColdDirty=true;\}/); /* deep-local-89 O(1) counters */
  assert.match(model, /upperDuplicateReleased=false;for\(const t of originalResources\.textures\)if\(t\.source\?\.v60StreamSource\?\.assembly==='upper'\)streamImages\.delete\(t\.source\);geometryResidency\?\.clearRetired\?\.\(\);/);
});

test('Watch booster uses the real camera select so culling targets the booster', () => {
  assert.match(app, /watchBooster:function\(\)\{lcSelectCamera\('booster'\);\}/);
  assert.ok(!app.includes("watchBooster:function(){lcTrackS2=false;"), 'raw chase handler gone');
});

test('streaming restore is a compact banner, not an opaque black panel; cue clears time panel', () => {
  assert.match(css, /#launchAssetGate\[data-state="streaming"\]\{inset:auto 8px 118px 8px;background:rgba\(2,6,18,\.72\);/);
  assert.match(css, /#launchAssetGate\[data-state="streaming"\] button\{pointer-events:auto\}/);
  assert.match(css, /body\.launch-hud-open #lcCueBanner\{top:calc\(64px \+ var\(--timeH,0px\)/);
});

test('desktop Heavy: dragon view trackPos follows Dragon, not landed centre booster', () => {
  assert.match(app, /if\(st\.sep&&lcTrackS2\)\{ \/\* route-audit desktop/);
  const i = app.indexOf('if(st.sep&&lcTrackS2)');
  const j = app.indexOf("st.followCore==='centre'&&st.sep", i);
  assert.ok(i > 0 && j > i, 'lcTrackS2 branch precedes centre-follow override');
});

test('Return click keeps chosen view (deep-local-44/49)', () => {
  assert.match(app, /st\.returnAcc=0;lcTrackS2=true;\/\* deep-local-49 same view on return \*\//);
  assert.doesNotMatch(app, /st\.returnAcc=0;lcTrackS2=true;if\(window\.UniverseLaunchCam/);
});

test('thermal breakup debris never freezes: solver integrates to contact', () => {
  const src = readFileSync('universe-dragon-return.js', 'utf8');
  assert.ok(!src.includes("t-failedAt>=8"), '8 s freeze removed');
  assert.match(src, /breakup debris inherits velocity and keeps integrating gravity\+drag\+heating to contact/);
});

test('defaults load proven Moon setting; Step5 layout cannot overlap', () => {
  const html = readFileSync('tools/shell.html', 'utf8');
  assert.match(html, /<option value="falcon-heavy" selected>Falcon Heavy<\/option>/);
  assert.match(html, /<option value="moon" selected>Moon orbit<\/option>/);
  assert.match(html, /id="lcDragonFuel"[^>]*step="1" value="24938"/); /* deep-local-52: 24938 kit + 2562 onboard = 27500 total round-trip declaration */
  assert.match(html, /<option value="lunar" selected>Lunar-return shield/);
  assert.match(html, /id="lcReserve"[^>]*value="30"/);
  assert.ok(!html.includes('id="lcReserve" type="number" min="0" max="395" step="1" value="60"'));
  assert.match(css, /\.wt-step>button\{grid-column:1\/-1\}/);
  assert.match(css, /\.wt-step label,\.wt-step>button\{overflow-wrap:anywhere;box-sizing:border-box\}/);
});

test('walkthrough compact: tiny i visual with hit area, compact buttons', () => {
  assert.match(css, /#wtSheet \.wt-i\{width:26px;height:26px;min-width:26px;min-height:26px;padding:0;background:transparent;border:0\}/);
  assert.match(css, /\.wt-i::after\{content:'';position:absolute;inset:-9px\}/);
  assert.match(css, /#wtSheet \.wt-nav button\{min-height:40px/);
  assert.match(css, /#wtSheet \.wt-radio\{min-height:38px/);
});
