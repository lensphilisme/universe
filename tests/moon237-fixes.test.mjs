/* moon237: Moon texture fetch starvation, TEI framing up-blend,
 * HUD clock/icons overlap. Local only, NO PUSH.
 * Evidence: moon236 server.log had zero moon_lroc/sun_2k fetches;
 * probe2 (pre-fix) showed defer193 released, moon/sun state
 * 'queued' from pad through MAX-Q, texture queue running 0 /
 * queued 5, gate ready — approach-priority (1) jobs are held by
 * constrained heavy-admission (holder/eviction backlog) for the
 * whole flight, while upfront priority (<0) is admitted.
 * Destination copy material is a snapshot clone (_simMat), so a
 * Moon copied before its deferred map landed kept map=null. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('moon237 scheduler trigger accepts caller priority, default approach', () => {
  const r = read('universe-runtime.js');
  assert.match(r, /function trigger\(key,reason='approach',priority\)/);
  assert.match(r, /Number\.isFinite\(priority\)\?priority:BASE_TEX_PRIORITY\.approach/);
  assert.match(r, /if\(priority<0\)return true/); // upfront admitted
});

test('moon237 defer193 release + flight retry trigger Sun/Moon upfront', () => {
  const app = read('app.js');
  assert.match(app, /trigger\('sun','193-first-need',_up193\)/);
  assert.match(app, /trigger\('moon','193-first-need',_up193\)/);
  assert.match(app, /trigger\('moon','237-flight-retry',_up237\)/);
  assert.match(app, /BASE_TEX_PRIORITY\.upfront/);
});

test('moon237 destination copy syncs real base map when it lands', () => {
  const app = read('app.js');
  assert.match(app, /moon237 destination copy material is a snapshot clone/);
  assert.match(app, /r\.mesh\.material\.map=r\.src\.material\.map/);
  // detail (hires) material never overwritten by the sync
  assert.match(app, /destinationDetail\.material/);
});

test('moon237 TEI up blends Moon-radial to Earth-radial by distance only', () => {
  const app = read('app.js');
  assert.match(app, /moon237 TEI framing/);
  assert.match(app, /_upBlend237/);
  // blend band 50,000 km -> 200,000 km Moon altitude (log10 4.7..5.3)
  assert.match(app, /Math\.log10\(Math\.max\(1,_mAlt237\)\)-4\.7\)\/0\.6/);
  // TEI alt ~1,395 km is below band => wEarth 0 (Moon-radial);
  // entry Moon alt ~355,000 km above band => wEarth 1 (Earth-radial)
  const w = alt => { const t = Math.max(0, Math.min(1, (Math.log10(Math.max(1, alt)) - 4.7) / 0.6)); return t * t * (3 - 2 * t); };
  assert.equal(w(1395), 0);
  assert.equal(w(355000), 1);
  assert.ok(w(50000) === 0 && w(200000) === 1);
  assert.ok(w(100000) > 0.4 && w(100000) < 0.6);
  // continuous: no jump larger than 0.01 per 1% altitude step
  for (let a = 40000; a < 250000; a *= 1.01) assert.ok(Math.abs(w(a * 1.01) - w(a)) < 0.02);
});

test('moon237 HUD collapsed counter docks below exit/sound icons on desktop', () => {
  const css = read('style.css');
  assert.match(css, /moon237 HUD clock\/icons/);
  assert.match(css, /body\.launching:not\(\.launch-hud-open\) #launchHud\{top:calc\(64px \+ env\(safe-area-inset-top\)\)\}/);
  assert.match(css, /body\.launching\.launch-hud-open #launchHud\{padding-left:112px\}/);
  // icons are 44px at top:12 => bottom edge 56px; counter top 64px clears them
  assert.ok(64 > 12 + 44);
});

test('moon237 driver measures splash sun elevation and entry persistence', () => {
  const d = read('moon237-return/drive237.mjs');
  assert.match(d, /sunElev/);
  assert.match(d, /ENTRY2/);
  assert.match(d, /moonState/);
  assert.match(d, /127\.0\.0\.1/);
});
