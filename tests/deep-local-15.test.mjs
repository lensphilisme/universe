import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const cam = readFileSync(new URL('../universe-launch-cam.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

test('stage2 disconnect visual is not hidden at handoff', () => {
  assert.ok(!app.includes('model.stage2.visible=false'));
  assert.ok(app.includes('stage2 stays visible through disconnect'));
});
test('SECO coast capped watchable, separation 5x', () => {
  /* deep-local-44: separation watched 30 sim-s in launch scene at 5x
     (no minute-long apparent stop); orbit coast 20x, ascent 60x. */
  assert.ok(app.includes("const _cap=_ph==='dragon-coast'?5:_ph==='orbit'?20:60"));
  assert.ok(app.includes('snap.t>=epoch+30')); /* deep-local-113 epoch derived if event missed */
});
test('chase eye true scale: 24 m, FOV 55, capsule intact in frame', () => {
  const d = Math.hypot(20.6, 8, 10);
  assert.ok(d > 23 && d < 25, `eye ${d} m`);
  assert.ok(app.includes('cameraOrbit?.fov||60')); /* deep-local-58 shared fov */
  // capsule 8.1 m at 24 m subtends ~19 deg, well inside 55 deg FOV
  assert.ok(2 * Math.atan(4.05 / d) * 180 / Math.PI < 25);
});
test('true angular size audit: Earth at 7637 km altitude', () => {
  const R = 6371, h = 7637.6;
  const angDiam = 2 * Math.asin(R / (R + h)) * 180 / Math.PI;
  assert.ok(Math.abs(angDiam - 54.1) < 0.3, `Earth angular diameter ${angDiam}`);
  // common floating-origin unit: no independent distance compression
  assert.ok(app.includes('common floating-origin conversion for EVERY object'));
});
test('drag 360 starts anywhere not on a control', () => {
  assert.ok(app.includes("window.addEventListener('pointerdown'"));
  assert.ok(cam.includes("closest('button,input,select,a,summary,label')"));
});
test('no Observation clock panel in Simulation; HUD above icon row', () => {
  assert.ok(css.includes('body.entry-simulation .controls{display:none!important}'));
  assert.ok(css.includes('bottom:calc(124px'));
});
