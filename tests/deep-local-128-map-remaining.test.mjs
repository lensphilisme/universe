import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../universe-trajectory-map.js');const moon=[384400000,0,0];
test('128 mid-departure remaining price not pad total',()=>{
 const g=M.liveGeometry({planeDeg:1,moonNowRel:moon,moonArrivalRel:moon,shipRel:[200000000,0,0],phase:'departure',dvAvailableMps:1000,dvRequiredMps:4082,parkingAltKm:200});
 assert.equal(g.fuelShort,false);assert.equal(g.verdict,'INTERCEPT');assert.equal(g.dvRequiredMps,950);assert.equal(g.dvMarginMps,50);
 /* moon229: transfer remaining is capture+TEI ~650, not 950;
  * 900 aboard is sufficient, 600 is not. */
 const ok=M.liveGeometry({planeDeg:1,moonNowRel:moon,moonArrivalRel:moon,shipRel:[200000000,0,0],phase:'transfer',dvAvailableMps:900,dvRequiredMps:4082,parkingAltKm:200});
 assert.equal(ok.dvRequiredMps,650);assert.equal(ok.dvMarginMps,250);assert.equal(ok.verdict,'INTERCEPT');
 const short=M.liveGeometry({planeDeg:1,moonNowRel:moon,moonArrivalRel:moon,shipRel:[200000000,0,0],phase:'transfer',dvAvailableMps:600,dvRequiredMps:4082,parkingAltKm:200});
 assert.equal(short.fuelShort,false);assert.match(short.verdict,/INSUFFICIENT/);assert.equal(short.dvMarginMps,-50);
 assert.equal(M.remainingRequiredMps('return-coast',4082),100);
});
