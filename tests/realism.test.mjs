import test from 'node:test';
import assert from 'node:assert';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const R=createRequire(import.meta.url)('../universe-realism.js');
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');

test('same registry: Earth from Moon apparent size ~1.9deg',()=>{
 const d=R.separationKm('moon','earth');assert.equal(d,384400);
 const a=R.angularDiameterDeg(R.BODIES.earth.radiusKm,d);
 assert.ok(a>1.8&&a<2.0,a);
 const s=R.angularDiameterDeg(R.BODIES.sun.radiusKm,R.separationKm('earth','sun'));
 assert.ok(s>0.5&&s<0.56,s);
 /* True close-range angular diameter is asin-based, not atan-based. */
 assert.ok(Math.abs(R.angularDiameterDeg(6371,12742)-60)<1e-9);
 assert.ok(Math.abs(R.apparentPx(1.8993,800,74)-35.2)<0.2);
});

test('destination picker groups: moons, planets, other objects',()=>{
 const g=R.destinations();
 assert.equal(g.planets.length,8);
 assert.equal(g.moons.length,24);
 assert.ok(g.other.some(b=>b.id==='iss'));
 assert.ok(g.other.some(b=>b.id==='voyager1'));
 assert.ok(g.other.some(b=>b.id==='ceres'));
 assert.ok(g.moons.some(b=>b.id==='phobos'));
 assert.equal(R.separationKm('triton','neptune'),354760);
 assert.ok(R.separationKm('triton','sun')>4e9);
 assert.match(html,/id="surfWhere"[^>]*>🧭 Where to go/);
 assert.match(html,/id="destPicker"/);
 assert.match(app,/labels=\{moons:'🌙 Moons',planets:'🪐 Planets',other:'🛰 Other objects'\}/);
});

test('travel continuous, current distance, arrival orbit, target grows',()=>{
 const positions={moon:[384400,0,0],earth:[0,0,0]};
 const p=R.travelPlan('moon','earth',1,{positions,arrivalDistanceKm:20000,source:'current lunar vector'});
 assert.equal(p.teleport,false);assert.equal(p.distanceKm,384400);
 assert.equal(p.source,'current lunar vector');
 let prev=Infinity,prevA=0;
 for(let i=0;i<=20;i++){const s=p.sample(i/20);
  assert.ok(s.remainingKm<=prev+1e-9);prev=s.remainingKm;
  assert.ok(s.apparentDeg>=prevA-1e-9);prevA=s.apparentDeg;}
 assert.equal(p.sample(1).remainingKm,20000);
 assert.ok(p.sample(0.5).remainingKm>20000&&p.sample(0.5).remainingKm<p.distanceKm);
 /* Live orbit-distance update while approaching changes arrival floor. */
 p.arrivalDistanceKm=30000;assert.equal(p.sample(1).remainingKm,30000);
});

test('orbit distance gives real velocity, period, gravity and angular size',()=>{
 const iss=R.orbitState('iss',1);
 assert.ok(Math.abs(iss.velocityKmS-7.668)<0.01,iss.velocityKmS);
 assert.ok(Math.abs(iss.periodSec/60-92.58)<0.2,iss.periodSec);
 assert.ok(iss.angularDeg>6&&iss.angularDeg<6.5);
 const moonLow=R.orbitState('moon',2000),moonHigh=R.orbitState('moon',20000);
 assert.ok(moonLow.velocityKmS>moonHigh.velocityKmS);
 assert.ok(moonLow.periodSec<moonHigh.periodSec);
 assert.ok(moonLow.angularDeg>moonHigh.angularDeg);
 assert.ok(Math.abs(moonLow.velocityKmS-Math.sqrt(R.BODIES.moon.muKm3S2/2000))<1e-12);
 const phobos=R.orbitState('phobos',1000);
 assert.ok(phobos.distanceKm<20,'Phobos orbit stays inside Hill sphere: '+phobos.distanceKm);
 const voyager=R.orbitState('voyager1',0.05,{dynamicsRadiusKm:162.7*R.AU_KM});
 assert.ok(voyager.rendezvous&&voyager.velocityKmS>2.3&&voyager.velocityKmS<2.4);
});

test('phase geometry: full, half and new',()=>{
 assert.equal(R.phaseAngleDeg([384400,0,0],[0,0,0],[149597870,0,0])<1,true);
 assert.ok(Math.abs(R.illuminatedFraction(0)-1)<1e-12);
 assert.ok(Math.abs(R.illuminatedFraction(90)-0.5)<1e-12);
 assert.ok(Math.abs(R.illuminatedFraction(180))<1e-12);
});

test('gravity floor, per-body jump/fall, no Earth fallback',()=>{
 assert.equal(R.clampAltitude(100,50),101.7);
 assert.equal(R.clampAltitude(100,200),200);
 for(const [id,apex] of [['earth',0.46],['moon',2.78],['mars',1.21],['enceladus',39.8]]){
  assert.ok(Math.abs(R.jumpApex(R.BODIES[id].gravity,3)-apex)<0.15,id);
 }
 assert.ok(R.BODIES.phobos.gravity<0.01);
 assert.ok(R.BODIES.mimas.gravity>0.05&&R.BODIES.mimas.gravity<0.08);
 let st={h:0,v:3};let max=0;
 for(let i=0;i<1000;i++){st=R.jumpStep(1.62,st.h,st.v,0.05);max=Math.max(max,st.h);assert.ok(st.h>=0);if(st.grounded&&i>5)break;}
 assert.ok(Math.abs(max-R.jumpApex(1.62,3))<0.15,max);
 assert.match(app,/surfGrounded=false;jumpHeight=prevTerrY-terrY/);
 assert.doesNotMatch(app,/parseFloat\(gTxt\)\|\|9\.8/);
});

test('swept collision cannot tunnel through a moon',()=>{
 const bodies=[{center:[0,0,0],radius:1,name:'Moon'}];
 const out=R.resolveSegmentCollision([-5,0,0],[5,0,0],bodies);
 assert.ok(Math.hypot(...out.position)>=0.999999);
 assert.ok(out.position[0]<0);
 const inside=R.resolveSegmentCollision([0.2,0,0],[0.3,0,0],bodies);
 assert.ok(Math.hypot(...inside.position)>=0.999999);
 assert.match(app,/enforceBodyCollisions\(prevCamPos\)/);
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

test('LAND only real DEM terrain; travel real-time cruise',()=>{
 const land=Object.values(R.BODIES).filter(b=>b.landable).map(b=>b.id).sort();
 assert.deepEqual(land,['ceres','dione','earth','enceladus','mars','mercury','mimas','moon','rhea','tethys','titan','venus']);
 for(const id of land){const d=JSON.parse(readFileSync(new URL('../assets/terrain/'+id+'.json',import.meta.url),'utf8'));assert.equal(d.heights.length,d.n*d.n,id);assert.ok(d.source&&d.site,id);}
 assert.ok(!Object.values(R.BODIES).some(b=>b.deck));
 const p=R.travelPlan('moon','earth',1,{distanceKm:384400,arrivalDistanceKm:20000});
 assert.equal(p.cruiseKmS,30);
 assert.ok(Math.abs(p.durationSec-(384400-20000)/30)<1e-9);
 assert.ok(Math.abs(p.sampleElapsed(3600).remainingKm-(384400-30*3600))<1e-6);
 assert.doesNotMatch(app,/time compressed/);
 assert.match(app,/UniverseSpeed\.simDt/);
});
