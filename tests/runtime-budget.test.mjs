import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../universe-runtime.js';
test('adaptive quality uses hysteresis and keeps full quality available',()=>{const c=R.controller(false);for(let i=1;i<=4;i++)c.sample(15,i*1000);assert.equal(c.get().name,'balanced');for(let i=5;i<=8;i++)c.sample(15,i*1000);assert.equal(c.get().name,'low');for(let i=9;i<=17;i++)c.sample(55,i*1000);assert.equal(c.get().name,'balanced');assert.equal(c.sample(10,18000,false).name,'high');});
test('warp cap never changes integration step or permits unbounded catch-up',()=>{assert.equal(R.boundedStep(60,24),2.4000000000000004);assert.equal(R.boundedStep(.016,24),.016);assert.equal(R.boundedStep(-1,24),0);});
test('persistent cache scope is restricted to public terrain',()=>{assert.equal(R.eligible('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/1.png'),true);assert.equal(R.eligible('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/2/1/1.jpg'),true);assert.equal(R.eligible('https://example.com/private'),false);});

test('GPU frame gate never waits synchronously and releases a pending fence on navigation',()=>{let status=1,deletes=0,flushes=0;const gl={SYNC_GPU_COMMANDS_COMPLETE:3,TIMEOUT_EXPIRED:1,fenceSync:()=>({}),clientWaitSync:(f,flags,timeout)=>{assert.equal(timeout,0);return status;},deleteSync:()=>deletes++,flush:()=>flushes++};const gate=R.createGPUFrameGate();assert.equal(gate.ready(gl),true);gate.submitted(gl);assert.equal(flushes,1);assert.equal(gate.ready(gl),false);assert.equal(gate.report().skipped,1);status=2;assert.equal(gate.ready(gl),true);assert.equal(deletes,1);gate.submitted(gl);gate.reset();assert.equal(deletes,2);assert.equal(gate.report().pending,false);assert.equal(gate.ready({}),true);});

test('terrain persistence exposes a bounded pending write budget',()=>{const c=R.report().cache;assert.equal(c.pendingCacheWrites,0);assert.ok(c.maxPendingCacheWrites>=1&&c.maxPendingCacheWrites<=4);});

test('predictive paging requires a recent approach toward visible size',()=>{assert.ok(R.prefetchScore({pixels:.2,at:1000},.5,1500)>1.25);assert.equal(R.prefetchScore({pixels:.5,at:1000},.2,1500),0);assert.equal(R.prefetchScore({pixels:.2,at:1000},.5,5000),0);assert.equal(R.prefetchScore({pixels:.02,at:1000},.1,1500),0);assert.equal(R.prefetchScore({pixels:.4,at:1000},.5,1500),0);});
