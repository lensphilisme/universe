import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
test('full thrust drives a dense 60 by 20 metre visible body and continuous exit jets',()=>{
 const p=flame.denseExhaustProfile(1,9,0);
 assert.equal(p.lengthM,60);assert.equal(p.widthM,20);assert.ok(p.density>5);assert.equal(p.nozzleLengthM,8);
 const low=flame.denseExhaustProfile(.5,9,0),one=flame.denseExhaustProfile(1,1,0);
 assert.ok(low.density<p.density&&low.widthM<p.widthM&&low.lengthM<p.lengthM);
 assert.ok(one.widthM<4);assert.equal(flame.denseExhaustProfile(0,9,0).density,0);
 assert.ok(flame.denseExhaustProfile(1,9,50000).widthM>p.widthM);
});
test('integrated gas has bounded emission absorption and individual nozzle volume branch',()=>{
 const p=flame.flameProfile({engines:9,throttle:1,altitudeM:0});
 assert.ok(p.glowScaleM<=3.8);assert.ok(p.glowOpacity<.15);
 assert.match(flame.volumeFragmentShader,/trans\*=1\.0-opacity/);assert.match(flame.volumeFragmentShader,/i<28/);
 assert.match(flame.volumeFragmentShader,/if\(uNozzle>0.5\)/);assert.match(flame.volumeFragmentShader,/smoothstep\(1\.5,uNear,distanceM\)/);
});