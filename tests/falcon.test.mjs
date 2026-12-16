import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';

const { runMission, createMission } = Falcon;
const byType = (events, type) => events.find((e) => e.type === type);

test('liftoff only when thrust exceeds weight', () => {
  const r = runMission();
  const liftoff = byType(r.events, 'liftoff');
  assert.ok(liftoff, 'liftoff event emitted');
  assert.ok(liftoff.thrustN > liftoff.weightN,
    `thrust ${liftoff.thrustN} <= weight ${liftoff.weightN}`);

  // Half thrust can never lift the vehicle: it stays on the pad.
  const weak = runMission({ thrustScale: 0.5, maxTime: 30 });
  assert.equal(byType(weak.events, 'liftoff'), undefined);
  assert.equal(weak.finalState.altitude, 0);
  assert.equal(weak.success.overall, false);
});

test('Max-Q event is the local (and global ascent) maximum of q', () => {
  const mission = createMission();
  const samples = [];
  let snap = mission.snapshot();
  for (let i = 0; i < 20000 && !mission.done; i++) {
    snap = mission.step(0.1);
    samples.push({ t: snap.t, q: snap.q });
  }
  const maxq = byType(mission.events, 'maxq');
  assert.ok(maxq, 'maxq event emitted');
  assert.ok(maxq.q > 10000 && maxq.q < 60000, `q=${maxq.q} Pa implausible`);
  const near = samples.filter((s) => Math.abs(s.t - maxq.t) <= 10);
  const localMax = Math.max(...near.map((s) => s.q));
  assert.ok(Math.abs(localMax - maxq.q) / maxq.q < 0.01,
    `event q ${maxq.q} vs sampled local max ${localMax}`);
  const before = samples.filter((s) => s.t < maxq.t - 5 && s.t > maxq.t - 15);
  const after = samples.filter((s) => s.t > maxq.t + 5 && s.t < maxq.t + 15);
  assert.ok(Math.max(...before.map((s) => s.q)) < maxq.q, 'q still rising before');
  assert.ok(Math.max(...after.map((s) => s.q)) < maxq.q, 'q not falling after');
});

test('event order: MECO before separation before SECO, full event set', () => {
  const r = runMission();
  const types = r.events.map((e) => e.type);
  for (const expected of ['liftoff', 'maxq', 'meco', 'sep', 'boostback',
    'entryburn', 'seco', 'dragonsep', 'landingburn', 'touchdown']) {
    assert.ok(types.includes(expected), `missing event ${expected}`);
  }
  const t = (type) => byType(r.events, type).t;
  assert.ok(t('liftoff') < t('maxq') && t('maxq') < t('meco'));
  assert.ok(t('meco') < t('sep') && t('sep') < t('seco'));
  assert.ok(t('sep') < t('boostback') && t('boostback') < t('entryburn'));
  assert.ok(t('entryburn') < t('landingburn') && t('landingburn') < t('touchdown'));
  assert.ok(t('seco') < t('dragonsep'));
  for (const e of r.events) {
    assert.ok(Number.isFinite(e.t) && Number.isFinite(e.altitude) &&
      Number.isFinite(e.velocity), `event ${e.type} missing state fields`);
  }
});

test('final orbit: periapsis above 150 km, apoapsis below 400 km', () => {
  const r = runMission();
  assert.ok(r.orbit.periapsisAltitude > 150000,
    `periapsis ${(r.orbit.periapsisAltitude / 1000).toFixed(1)} km`);
  assert.ok(r.orbit.apoapsisAltitude < 400000,
    `apoapsis ${(r.orbit.apoapsisAltitude / 1000).toFixed(1)} km`);
  assert.equal(r.success.orbit, true);
  assert.equal(r.success.dragonSeparated, true);
});

test('booster touchdown velocity within limits', () => {
  const r = runMission();
  const touchdown = byType(r.events, 'touchdown');
  assert.ok(touchdown);
  assert.ok(touchdown.touchdownSpeed < 5,
    `touchdown speed ${touchdown.touchdownSpeed} m/s`);
  assert.equal(r.boosterState.phase, 'landed');
  assert.equal(r.success.boosterLanding, true);
  assert.ok(Math.abs(touchdown.downrangeErrorM) < 5000,
    `landing ${touchdown.downrangeErrorM} m from site`);
});

test('propellant never goes negative', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 20000 && !mission.done; i++) {
    snap = mission.step(0.1);
    assert.ok(snap.propellant.stage1Kg >= 0,
      `stage1 propellant ${snap.propellant.stage1Kg} at t=${snap.t}`);
    assert.ok(snap.propellant.stage2Kg >= 0,
      `stage2 propellant ${snap.propellant.stage2Kg} at t=${snap.t}`);
    assert.ok(snap.booster.propellantKg >= 0);
  }
  assert.ok(snap.done, 'mission completed');
});

test('determinism: two runs are identical', () => {
  const a = runMission();
  const b = runMission();
  assert.deepEqual(a.events, b.events);
  assert.deepEqual(a.finalState.position, b.finalState.position);
  assert.deepEqual(a.finalState.velocity, b.finalState.velocity);
  assert.deepEqual(a.boosterState.position, b.boosterState.position);
  assert.equal(a.orbit.apoapsisAltitude, b.orbit.apoapsisAltitude);
});

test('frame-rate independence: dt 0.1 vs 0.05 final altitude agrees', () => {
  const coarse = runMission({ dt: 0.1 });
  const fine = runMission({ dt: 0.05 });
  assert.equal(coarse.success.overall, true);
  assert.equal(fine.success.overall, true);
  const diff = Math.abs(coarse.finalState.altitude - fine.finalState.altitude);
  assert.ok(diff < 2000, `final altitude differs by ${diff} m between dt steps`);
  assert.ok(Math.abs(coarse.orbit.periapsisAltitude -
    fine.orbit.periapsisAltitude) < 10000, 'periapsis disagrees between dt steps');
});

test('step-wise API snapshot carries renderer state', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 2000; i++) snap = mission.step(0.1); // t = 200 s
  assert.ok(Math.abs(snap.t - 200) < 0.2);
  assert.equal(snap.phase, 'ascent-s2');
  assert.equal(snap.position.length, 3);
  assert.equal(snap.velocity.length, 3);
  assert.ok(snap.altitude > 50000 && snap.altitude < 200000);
  assert.ok(Number.isFinite(snap.pitchDeg));
  assert.ok(snap.throttle > 0 && snap.throttle <= 1);
  assert.ok(snap.propellant.stage2Fraction < 1 &&
    snap.propellant.stage2Fraction > 0);
  assert.ok(snap.q >= 0);
  assert.ok(snap.booster.phase === 'coast' || snap.booster.phase === 'boostback');
  assert.ok(snap.booster.propellantFraction > 0 &&
    snap.booster.propellantFraction < 1);
});

test('relocated landing target is hit without a rendered snap and remains Earth-fixed',()=>{for(const dt of [.1,.05]){const target=Math.hypot(78-16,128+34),r=runMission({dt,landingSiteDownrangeM:target,landingSiteRadiusM:12});const e=byType(r.events,'touchdown');assert.ok(e.success,JSON.stringify(e));assert.ok(Math.abs(e.downrangeErrorM)<12);assert.ok(e.touchdownSpeed<5);assert.ok(Math.abs(r.boosterState.downrangeM-(target-e.downrangeErrorM))<.01);console.log('Relocated LZ',JSON.stringify({dt,target,error:e.downrangeErrorM,speed:e.touchdownSpeed,finalDownrange:r.boosterState.downrangeM}));}});

test('booster landing burn and contact use the same elevated surface',()=>{
 const surface={frame:{latitudeDeg:0,longitudeDeg:0},referenceElevationM:0,dem:{width:2,height:2,heights:[100,100,100,100],source:'synthetic elevation fixture'}};
 const r=runMission({surface});
 const td=byType(r.events,'touchdown');
 assert.ok(td&&td.contact,JSON.stringify(r.boosterState));
 assert.equal(td.contact.terrainElevationM,100);
 assert.equal(td.contact.contactAltitudeM,100);
 assert.equal(td.altitude,100);
 assert.equal(td.contact.terrainCollisionMode,'coarse-geographic-elevation');
 assert.equal(td.contact.surfaceVerified,false);
 assert.ok(Math.abs(r.boosterState.altitude-100)<1e-4);
 assert.ok(r.boosterState.clearanceM<1e-4);
 assert.ok(td.touchdownSpeed<5,JSON.stringify(td));
});
test('booster uses launch-origin elevation as the default datum',()=>{
 const surface={frame:{latitudeDeg:28.6084,longitudeDeg:-80.6043},dem:{width:2,height:2,heights:[400,400,400,400],source:'synthetic datum fixture'}};
 const r=runMission({surface});
 const td=byType(r.events,'touchdown');
 assert.ok(td&&td.success);
 assert.equal(td.contact.referenceElevationM,400);
 assert.equal(td.contact.terrainElevationM,400);
 assert.equal(td.contact.contactAltitudeM,0);
 assert.ok(Math.abs(r.boosterState.altitude)<1e-4);
 assert.ok(Math.abs(td.contact.projectedGeography.latitudeDeg-28.6084)<.001);
});

test('flat-plane touchdown screen distinguishes upright and tipped low-speed contacts',()=>{
 const base={position:[6371000,0,0],axis:[1,0,0],relativeVelocity:[-2,1,0],angularVelocityRadS:[0,0,.1],massKg:30000};
 const upright=Falcon.assessTouchdown(base);
 assert.equal(upright.status,'within-assumed-support-unverified');
 assert.equal(upright.verticalSpeedMps,-2);assert.equal(upright.lateralSpeedMps,1);
 assert.equal(upright.translationalEnergyJ,75000);assert.equal(upright.verticalImpactEnergyJ,60000);
 assert.ok(upright.conservativeSupportMarginM>0);
 assert.equal(upright.dynamicSurvivalVerified,false);
 const tipped=Falcon.assessTouchdown({...base,axis:[Math.sqrt(.5),Math.sqrt(.5),0]});
 assert.equal(tipped.status,'outside-assumed-support');
 assert.ok(tipped.conservativeSupportMarginM<0);
 const inverted=Falcon.assessTouchdown({...base,axis:[-1,0,0]});
 assert.equal(inverted.status,'outside-assumed-support');
 assert.equal(inverted.conservativeSupportMarginM,null);
});
test('live booster contact reports stability and never claims verified dynamic survival',()=>{
 const r=runMission();
 const td=byType(r.events,'touchdown');
 assert.ok(td&&td.contact.stability);
 const st=td.contact.stability;
 assert.equal(st.dynamicSurvivalVerified,false);
 assert.equal(st.individualLegContactVerified,false);
 assert.ok(Number.isFinite(st.tiltDeg)&&Number.isFinite(st.angularRateDegS));
 assert.ok(st.translationalEnergyJ>=st.verticalImpactEnergyJ);
 assert.equal(td.contact.kinematicSuccess,true);
 assert.equal(td.success,true,JSON.stringify(st));
});

test('four-foot compliant diagnostic shares symmetric loads on a flat surface',()=>{
 const state={position:[6371000,0,0],quaternion:[0,0,0,1],relativeVelocity:[-1,0,0],angularVelocityRadS:[0,0,0],massKg:30000};
 const a=Falcon.simulateFootLoads(state);
 assert.equal(a.diagnosticOnly,true);
 assert.equal(a.dynamicSurvivalVerified,false);
 assert.equal(a.maxSimultaneousLoadedFeet,4);
 assert.ok(a.legs.every(x=>x.firstContactS===0&&x.peakNormalLoadN>0&&x.peakCompressionM>0));
 assert.ok(a.legs.every(x=>Math.abs(x.peakNormalLoadN-a.legs[0].peakNormalLoadN)<1e-4));
 assert.ok(a.peakTiltDeg<1e-4);
 assert.ok(a.legs.every(x=>!x.strokeExceeded));
});
test('sloped plane yields distinct initial foot clearances and non-simultaneous loads',()=>{
 const a=Falcon.simulateFootLoads({position:[6371000,0,0],quaternion:[0,0,0,1],relativeVelocity:[-1,0,0],angularVelocityRadS:[0,0,0],massKg:30000,surfaceNormal:[Math.cos(.1),Math.sin(.1),0]});
 assert.ok(Math.abs(a.assumedSurfaceSlopeDeg-.1*180/Math.PI)<1e-6);
 assert.ok(Math.max(...a.initialFootGapsM)>1);
 assert.ok(a.legs.some(x=>x.firstContactS===0));
 assert.ok(a.legs.some(x=>x.firstContactS!==0));
});
test('stroke limit ends the compliant diagnostic without claiming a safe landing',()=>{
 const a=Falcon.simulateFootLoads({position:[6371000,0,0],quaternion:[0,0,0,1],relativeVelocity:[-3,0,0],angularVelocityRadS:[0,0,0],massKg:30000},{strokeM:.001});
 assert.equal(a.status,'assumed-stroke-exceeded');
 assert.ok(a.legs.some(x=>x.strokeExceeded));
 assert.equal(a.dynamicSurvivalVerified,false);
});
test('live contact exposes individual diagnostic leg loads',()=>{
 const td=byType(runMission().events,'touchdown');
 assert.ok(td.contact.footLoads);
 assert.equal(td.contact.footLoads.diagnosticOnly,true);
 assert.equal(td.contact.footLoads.dynamicSurvivalVerified,false);
 assert.equal(td.contact.footLoads.legs.length,4);
});

test('contact session advances on fixed substeps and exposes actual local pose',()=>{
 const state={position:[6371000,0,0],quaternion:[0,0,0,1],relativeVelocity:[-1,.5,0],angularVelocityRadS:[0,0,0],massKg:30000};
 const a=Falcon.createFootContact(state),b=Falcon.createFootContact(state);
 assert.equal(a.pose().elapsedS,0);assert.equal(a.done,false);
 assert.ok(a.pose().baseOffsetENU.every(x=>x===0));
 a.advance(.1);b.advance(.03);b.advance(.07);
 assert.deepEqual(a.pose(),b.pose());
 assert.ok(Math.hypot(...a.pose().baseOffsetENU)>0);
 assert.equal(a.report().status,'integrating-contact');
 const old=a.report();a.advance(1.9);
 assert.equal(a.done,true);assert.equal(old.elapsedS,.1);
 assert.deepEqual(a.report(),Falcon.simulateFootLoads(state));
});
test('mission advances post-contact pose without altering first contact reference',()=>{
 const m=createMission();let initial=null,last=null,observed=false;
 for(let i=0;i<20000&&!m.done;i++){
  const s=m.step(.1),p=s.booster.contactMotion;
  if(!p)continue;
  if(!initial)initial=s.booster.contact.positionM.slice();
  assert.deepEqual(s.booster.contact.positionM,initial);
  if(last&&p.elapsedS>last.elapsedS&&Math.hypot(...p.baseOffsetENU)>0)observed=true;
  last=p;
 }
 assert.ok(observed);
 assert.ok(last&&!last.active);
});

test('contact world state transports full attitude and base velocity into the rotating frame',()=>{
 const s={position:[6371000,0,0],quaternion:[0,0,0,1],relativeVelocity:[-1,0,0],angularVelocityRadS:[0,0,.1],massKg:30000};
 const a=Falcon.createFootContact(s),p=a.pose(),w=a.worldState(0);
 assert.deepEqual(w.positionM,s.position);
 assert.ok(Math.abs(p.relativeVelocityENU[0]+2)<1e-10);
 assert.equal(p.comVelocityENU[0],0);
 const quarter=Math.PI/2/7.2921159e-5,r=a.worldState(quarter);
 assert.ok(Math.abs(r.positionM[0])<1e-6);
 assert.ok(Math.abs(r.positionM[1]-6371000)<1e-6);
 assert.ok(Math.abs(r.relativeVelocityMps[0]-2)<1e-8);
 assert.ok(Math.abs(Math.hypot(...r.quaternion)-1)<1e-12);
});
test('live contact reports world-state displacement exactly once relative to reference',()=>{
 const m=createMission();let moving=null;
 for(let i=0;i<20000&&!m.done;i++){
  const s=m.step(.1),w=s.booster.physicalState;
  if(!w||!w.active||Math.hypot(...w.offsetM)<.001)continue;
  assert.deepEqual(w.referencePositionM,s.booster.position);
  for(let k=0;k<3;k++)assert.ok(Math.abs(w.positionM[k]-w.referencePositionM[k]-w.offsetM[k])<1e-8);
  assert.ok(Math.abs(Math.hypot(...w.relativeVelocityMps)-w.speedRelativeMps)<1e-10);
  moving=w;break;
 }
 assert.ok(moving);
});

test('Falcon weather adds air-relative pressure without moving a grounded rocket',()=>{
 const calm=createMission({thrustScale:0}),wind=createMission({thrustScale:0,weather:{enabled:true,northMps:15}});
 let a=calm.snapshot(),b=wind.snapshot();
 for(let i=0;i<30;i++){a=calm.step(.1);b=wind.step(.1);}
 assert.deepEqual(b.position,a.position);assert.deepEqual(b.velocity,a.velocity);
 assert.equal(b.groundSpeedMps,a.groundSpeedMps);
 assert.ok(b.q>a.q&&b.speedRel>a.speedRel);
 assert.equal(b.weather.observed,false);
});
test('Falcon weather alters the integrated ascent without changing the simulation clock',()=>{
 const calm=createMission(),wind=createMission({weather:{enabled:true,northMps:20,jetNorthMps:25,densityVariation:.04}});
 let a,b;for(let i=0;i<600;i++){a=calm.step(.1);b=wind.step(.1);}
 assert.equal(a.t,b.t);
 assert.ok(Math.hypot(b.position[0]-a.position[0],b.position[1]-a.position[1],b.position[2]-a.position[2])>.1,
   'weather changed the integrated trajectory');
 assert.ok(Number.isFinite(b.q)&&Number.isFinite(b.groundSpeedMps));
});
