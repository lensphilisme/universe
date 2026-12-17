import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const F=createRequire(import.meta.url)('../universe-flame.js');
test('crosswind bends plume by momentum ratio, seed phases cores',()=>{
 const calm=F.flameProfile({throttle:1,engines:9,altitudeM:0});
 const wind=F.flameProfile({throttle:1,engines:9,altitudeM:0,crosswindMps:20,seed:2});
 assert.equal(calm.bendDeg,0);assert.ok(wind.bendDeg>0.3&&wind.bendDeg<0.6);assert.ok(wind.billow>calm.billow);assert.equal(wind.seed,2);
 assert.equal(wind.lengthM,calm.lengthM); /* mean length unchanged */
});
