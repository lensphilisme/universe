import test from 'node:test';
import assert from 'node:assert';
import {createRequire} from 'node:module';
const R=createRequire(import.meta.url)('../universe-realism.js');

test('same registry: Earth from Moon apparent size ~1.9deg',()=>{
 const d=R.separationKm('moon','earth');assert.equal(d,384400);
 const a=R.angularDiameterDeg(R.BODIES.earth.radiusKm,d);
 assert.ok(a>1.8&&a<2.0,a);
 const s=R.angularDiameterDeg(R.BODIES.sun.radiusKm,R.separationKm('earth','sun'));
 assert.ok(s>0.5&&s<0.56,s);
});
test('travel continuous, no teleport, target grows',()=>{
 const p=R.travelPlan('moon','earth');assert.equal(p.teleport,false);
 let prev=Infinity,prevA=0;
 for(let i=0;i<=20;i++){const s=p.sample(i/20);
  assert.ok(s.remainingKm<=prev+1e-9);prev=s.remainingKm;
  assert.ok(s.apparentDeg>=prevA-1e-9);prevA=s.apparentDeg;}
 assert.equal(p.sample(1).remainingKm,0);
 assert.ok(p.sample(0.5).remainingKm>0&&p.sample(0.5).remainingKm<p.distanceKm);
});
test('gravity floor never under terrain',()=>{
 assert.equal(R.clampAltitude(100,50),101.7);
 assert.equal(R.clampAltitude(100,200),200);
 let st={h:0,v:3};let max=0;
 for(let i=0;i<1000;i++){st=R.jumpStep(1.62,st.h,st.v,0.05);max=Math.max(max,st.h);assert.ok(st.h>=0);if(st.grounded&&i>5)break;}
 assert.ok(Math.abs(max-R.jumpApex(1.62,3))<0.15,max);
});
test('land anywhere: places + global DEM patch',()=>{
 assert.ok(R.PLACES.some(p=>p.id==='ksc'));
 assert.ok(R.PLACES.some(p=>/Australia/.test(p.name)));
 const dem={width:4,height:3,heights:[0,10,20,30,40,50,60,70,80,90,100,110]};
 assert.ok(Number.isFinite(R.sampleGlobalDem(dem,-33.86,151.2)));
 const patch=R.localPatch(dem,-33.86,151.2,4000,9);
 assert.equal(patch.heights.length,81);
 assert.ok(Math.abs(patch.sample(0,0))<30);
});
