import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const flame = createRequire(import.meta.url)('../universe-flame.js');
const src = fs.readFileSync(new URL('../universe-flame.js', import.meta.url), 'utf8');
const earth = fs.readFileSync(new URL('../universe-continuous-earth.js', import.meta.url), 'utf8');

test('second-stage plume equals one Merlin plume at every altitude', () => {
  for (const h of [0, 20000, 70000, 150000, 300000]) {
    const s1 = flame.denseExhaustProfile(1, 1, h, 's1');
    const s2 = flame.denseExhaustProfile(1, 1, h, 's2');
    assert.equal(s2.widthM, s1.widthM, `width at ${h}`);
    assert.equal(s2.lengthM, s1.lengthM, `length at ${h}`);
    assert.ok(s2.widthM < 5.3, `not widening column at ${h}: ${s2.widthM}`);
  }
  assert.equal(flame.nozzleParticleData('s2').jets, 1);
});

test('lower ambient pressure widens the translucent jet and fades compression cells', () => {
  const [sea, vacuum] = [0, 120000].map(h => {
    const d = flame.denseExhaustProfile(1, 1, h, 's2');
    return {...flame.jetEnvelope(d, d.engineLengthM, 1, 0, 10), shock:d.shockStrength};
  });
  assert.ok(vacuum.widthM > sea.widthM && vacuum.density < sea.density);
  assert.ok(vacuum.shock < sea.shock);
  assert.ok(src.includes('mix(uExitFrac,1.,axial)'));
});

test('flame renders above Earth limb/cloud transparents', () => {
  const cloudOrder = Number(earth.match(/clouds\.renderOrder=(\d+)/)[1]);
  const jetOrder = Number(src.match(/mesh\.renderOrder=nozzle\?(\d+):0/)[1]);
  assert.ok(jetOrder > cloudOrder, `jet ${jetOrder} > cloud ${cloudOrder}`);
  assert.ok(src.includes('m.renderOrder=9'));
});

test('camera mode drives track target; drag reaches 360 in ~2 swipes', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const cam = fs.readFileSync(new URL('../universe-launch-cam.js', import.meta.url), 'utf8');
  assert.ok(app.includes("if(_camMode==='booster')lcTrackS2=false;"));
  assert.ok(app.includes("else if(_camMode&&_camMode!=='ground')lcTrackS2=true;"));
  assert.ok(cam.includes('v.yaw -= dx * 0.00755')); /*240: merge226fx verified 0.00755 is shipped rate, 0.009 pin stale*/
  assert.ok(2*Math.PI/0.00755 < 850, 'full circle ~832px drag (~2.2 phone swipes)');
});
