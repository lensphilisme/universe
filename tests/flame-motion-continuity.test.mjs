import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
test('plume wall keeps its nozzle attached and shock cells use bounded phase jitter',()=>{
 assert.match(flame.vertexShader,/mix\(1\.0, r, smoothstep\(0\.0, 0\.18, tipness\)\)/);
 assert.match(flame.vertexShader,/uMotion/);
 assert.doesNotMatch(flame.vertexShader,/uTime \* uFlicker/);
 assert.match(flame.fragmentShader,/shockJitter/);
 assert.match(flame.fragmentShader,/uAdvect \* uVideoScroll/);
});
