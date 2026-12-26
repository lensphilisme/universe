import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('physics core alone: 31 core exports + register, generic step works',()=>{
 const ctx={console};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(read('universe-physics.js'),ctx);
 const P=ctx.UniversePhysics;
 assert.equal(Object.keys(P).length,32);
 for(const k of ['predictMoonApproach','beginEarthReturn','planMarsTransfer','dragonVehicle'])assert.equal(P[k],undefined,k);
 const s=P.start([0,0,6771000],[7660,0,0]);
 const earth={id:'earth',p:[0,0,0],v:[0,0,0],radius:6371000,mu:3.986004418e14,omega:[0,0,0.0000729]};
 P.step(s,10,{p:[0,0,6771000],v:[7660,0,0]},[earth],0.01,100);
 assert.ok(Number.isFinite(s.p[0])&&s.elapsed>0);
 vm.runInContext(read('universe-guidance.js'),ctx);
 assert.equal(Object.keys(P).length,97); /* integrate231: +component assemblies/Into/surfaceContactStep since 93 */
 for(const k of ['stepComponentAssemblies','surfaceContactStep','teiCapturePrice'])assert.equal(typeof P[k],'function',k);
 for(const k of ['shipBeta','parkingMaintenanceCmd','entryStepCapS'])assert.equal(typeof P[k],'function',k);
 assert.equal(P.handoffEpoch,undefined,'one clock: handoff epoch deleted');
 for(const k of ['entryVentPlan','ventExcessPropellant'])assert.equal(typeof P[k],'function',k);
 assert.equal(typeof P.predictMoonApproach,'function');
});
test('guidance Simulation-only in generated worlds',()=>{
 assert.match(read('simulation.html'),/src="gen\/universe-guidance\.js\?v=2026-12-26-deep-local-229"/);
 assert.ok(!read('observation.html').includes('universe-guidance.js'));
 assert.ok(read('universe-physics.js').length<40000);
});
test('cold Into wrappers keep fresh-result contracts',async()=>{
 await import('../universe-physics.js');const P=globalThis.UniversePhysics;
 const a=P.keplerPropagate([1.5e11,0,0],[0,0,29780],1.32712440018e20,86400*30);
 const b=P.keplerPropagate([1.5e11,0,0],[0,0,29780],1.32712440018e20,86400*30);
 assert.deepEqual(a,b);assert.notEqual(a.p,b.p);assert.equal('keplerFailed' in a,false);
 const sol=P.lambertTransfer([1.5e11,0,0],[0,0,2.28e11],86400*200,1.32712440018e20);
 assert.ok(sol&&sol.v1.every(Number.isFinite));
 const guid=read('universe-guidance.js');
 assert.match(guid,/predictMoonApproachInto/);assert.match(guid,/predictEarthReturnInto/);
 assert.match(guid,/keplerPropagateInto/);assert.match(guid,/_earthGridPool/);
});

test('descent pose pools leg vectors',()=>{
 const src=read('universe-descent-visual.js');
 const seg=src.slice(src.lastIndexOf('function pose('),src.indexOf('function makeLegClip'));
 assert.ok(!seg.includes('.clone()')&&!seg.includes('new T.Vector3')&&!seg.includes('new T.Matrix4')&&!seg.includes('new T.Color'));
});
test('circularInto bit-identical, transfer step pooled, dead relative gone',async()=>{
 await import('../universe-observer.js');const O=globalThis.UniverseObserver;
 const out={p:[0,0,0],v:[0,0,0]};
 const a=O.circular(3.986e14,6771000,[1,2,3],[0,1,0],1234);
 assert.equal(O.circularInto(3.986e14,6771000,[1,2,3],[0,1,0],1234,out),out);
 assert.deepEqual(out,a);
 const app=read('app.js');
 assert.match(app,/circularInto\(b\.muKm3S2\*1e9,f\.desiredRange,f\.direction,f\.targetNormal,state\.elapsed,_stepOrbit\)/);
 assert.ok(!app.includes('const g=UniverseObserver.relative'));
});
