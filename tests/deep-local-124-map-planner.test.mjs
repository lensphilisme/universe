import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createRequire} from 'node:module';
const M=createRequire(import.meta.url)('../universe-trajectory-map.js');
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const STAMP='2026-12-22-deep-local-179';
const moon=[384400000,0,0];
test('124 planner verdict order',()=>{
 assert.equal(M.plannerVerdict({moonValid:false,planeDeg:0}).verdict,'MISS — no Moon state');
 assert.equal(M.plannerVerdict({moonValid:true,captured:true,planeDeg:40}).verdict,'IN LUNAR ORBIT');
 assert.match(M.plannerVerdict({moonValid:true,phase:'return-coast',planeDeg:0,dvAvailableMps:4000,dvRequiredMps:3800}).verdict,/RETURNING/);
 assert.match(M.plannerVerdict({moonValid:true,fuelShort:true,planeDeg:0}).verdict,/FUEL SHORT/);
 const short=M.plannerVerdict({moonValid:true,planeDeg:1,dvAvailableMps:3400,dvRequiredMps:3870});
 assert.match(short.verdict,/INSUFFICIENT/);assert.equal(short.intercept,false);assert.ok(short.dvMarginMps<0);
 assert.match(M.plannerVerdict({moonValid:true,planeDeg:52,dvAvailableMps:4000,dvRequiredMps:3800}).verdict,/plane misaligned/);
 const ok=M.plannerVerdict({moonValid:true,planeDeg:1,dvAvailableMps:4000,dvRequiredMps:3800});
 assert.equal(ok.verdict,'INTERCEPT');assert.equal(ok.intercept,true);assert.equal(ok.dvMarginMps,200);
 assert.match(M.plannerVerdict({moonValid:true,planeDeg:1}).verdict,/plane only/);
});
test('124 liveGeometry carries planner, returning ship never INTERCEPT',()=>{
 const g=M.liveGeometry({planeDeg:1,moonNowRel:moon,moonArrivalRel:moon,phase:'return-tei',dvAvailableMps:4000,dvRequiredMps:3800,parkingAltKm:200});
 assert.match(g.verdict,/RETURNING/);assert.equal(g.intercept,false);assert.ok(g.planner);
 const g2=M.liveGeometry({planeDeg:1,moonNowRel:moon,moonArrivalRel:moon,phase:'parking',dvAvailableMps:3400,dvRequiredMps:3870,parkingAltKm:200});
 assert.match(g2.verdict,/INSUFFICIENT/);assert.ok(g2.dvMarginMps<0);
});
test('124 app prices window + live verdicts',()=>{
 assert.match(app,/_mapWindowInput\.dvAvailableMps=_wp\.dvMps/);
 assert.match(app,/_mapLiveInput\.dvRequiredMps=/);
 assert.equal(STAMP,'2026-12-22-deep-local-179');
});
