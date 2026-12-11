import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
test('live plume optical density and radiant power increase with throttle',()=>{const p=t=>flame.flameProfile({throttle:t,engines:9,altitudeM:0});for(const k of ['density','radiantPower','lengthM','widthM','relativeThrust','sheathOpacity'])assert.ok(p(1)[k]>p(.5)[k],k);assert.equal(p(0).visible,false);assert.ok(flame.flameProfile({throttle:1,engines:9,altitudeM:100000}).density<p(1).density);});
