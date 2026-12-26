/* moon236: secure-origin (localhost) browser Moon capture/TEI/entry/
 * splash census + screenshots, orbit pixels stale fix.
 * census235 orbit shot was stale pad canvas (HUD live): frame gate
 * holds 2 GPU frames in flight, renderedFrames counts submitted
 * frames, presentation lags. Driver now waits renderedFrames+4
 * with rAF before CDP fromSurface capture, and status must expose
 * frame-gate pending + frame route so stale is diagnosable.
 * Local only, NO PUSH. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('moon236 driver is secure-origin with presented-frame wait', () => {
  const d = read('moon236-return/drive236.mjs');
  assert.match(d, /127\.0\.0\.1/);
  assert.match(d, /waitPresented/);
  assert.match(d, /renderedFrames/);
  assert.match(d, /fromSurface:true/);
  for (const tag of ['ORBIT-SECO','LUNAR-CAPTURE','TEI-DEPART','ENTRY','SPLASH','FLOAT'])
    assert.ok(d.includes(tag), tag);
});

test('moon236 status exposes frame gate + route (stale diagnosis)', () => {
  const app = read('app.js');
  assert.match(app, /frameGate236/);
  assert.match(app, /frameRoute236/);
});
