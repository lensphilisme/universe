import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
test('integrated gas has bounded emission absorption, a near-nozzle transition and no oversized glow',()=>{const p=flame.flameProfile({engines:9,throttle:1,altitudeM:0});assert.ok(p.glowScaleM<=3.8);assert.ok(p.glowOpacity<.15);assert.match(flame.volumeFragmentShader,/trans\*=1\.0-opacity/);assert.match(flame.volumeFragmentShader,/i<20/);assert.match(flame.volumeFragmentShader,/smoothstep\(0\.35,uNear,distanceM\)/);});
