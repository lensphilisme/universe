import test from 'node:test';import assert from 'node:assert';
import A from '../universe-anticipate.js';
const base={mobile:true,phase:'On the pad',queue:{running:0,queued:19},warmup:{complete:true},fps:29.9,warp:1,textureMiB:470,programs:127};
test('owner takeover-6: no capsule parse T-5/liftoff/ascent',()=>{
 for(const launchT of [-5,0,60,600]){
  const d=A.heavyLoadDecision({...base,launchT,phase:launchT<0?'terminal count':'liftoff-ascent',airborne:launchT>=0,warp:10000,fps:3.4},'capsule');
  assert.equal(d.allow,false,JSON.stringify(d));
 }
});
test('pad idle before count still allowed; post-handoff settle allowed',()=>{
 assert.equal(A.heavyLoadDecision({...base,launchT:-60},'capsule').allow,true);
 assert.equal(A.heavyLoadDecision({...base,launchT:700,airborne:true,handedOff:true,phase:'departure',warp:1000},'capsule').allow,true);
});
test('warp10000 admission by warp, not liftoff phase (158)',()=>{
 const a=A.admission({...base,launchT:0,phase:'liftoff-ascent',warp:10000});
 const b=A.admission({...base,launchT:600,phase:'departure',warp:10000});
 assert.equal(a.tileAdmission,b.tileAdmission,'phase does not change admission');
 assert.ok(a.tileAdmission<=3);assert.equal(a.holdPlanetIdle,true);
});
