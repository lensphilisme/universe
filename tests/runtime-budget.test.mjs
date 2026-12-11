import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../universe-runtime.js';
test('adaptive quality uses hysteresis and keeps full quality available',()=>{const c=R.controller(false);for(let i=1;i<=4;i++)c.sample(15,i*1000);assert.equal(c.get().name,'balanced');for(let i=5;i<=8;i++)c.sample(15,i*1000);assert.equal(c.get().name,'low');for(let i=9;i<=17;i++)c.sample(55,i*1000);assert.equal(c.get().name,'balanced');assert.equal(c.sample(10,18000,false).name,'high');});
test('warp cap never changes integration step or permits unbounded catch-up',()=>{assert.equal(R.boundedStep(60,24),2.4000000000000004);assert.equal(R.boundedStep(.016,24),.016);assert.equal(R.boundedStep(-1,24),0);});
test('persistent cache scope is restricted to public terrain',()=>{assert.equal(R.eligible('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/1.png'),true);assert.equal(R.eligible('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/2/1/1.jpg'),true);assert.equal(R.eligible('https://example.com/private'),false);});
