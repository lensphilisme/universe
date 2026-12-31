import test from 'node:test';import assert from 'node:assert/strict';import '../universe-dragon-return.js';
const D=globalThis.UniverseDragonReturn,r=D.R+200000,initial={position:[r,0,0],velocity:[0,Math.sqrt(D.MU/r),0]};
function run(opts={},dt=.5,command){const m=D.create(initial,opts);let s=m.snapshot(),last=0;for(let i=0;i<Math.ceil(18001/dt)&&!m.done;i++){if(command)command(m,s);s=m.step(dt);assert.ok(Number.isFinite(s.heatWm2)&&Number.isFinite(s.temperatureK));assert.ok(s.stain>=last-1e-12);last=s.stain;}return s;}
test('standard atmosphere and speed dependence',()=>{assert.ok(D.density(80000)>D.density(100000));assert.ok(D.density(100000)>D.density(120000));assert.equal(D.heatIndicator(.00001,6000)/D.heatIndicator(.00001,3000),8);});
test('nominal orbital return, thermal exposure and parachute order',()=>{const s=run();assert.equal(s.phase,'sea-level-contact',JSON.stringify(s.events));assert.ok(s.speedRel<15);assert.deepEqual(s.events.map(e=>e.type),['deorbit','deorbit-burn-complete','propellant-vent','entry','drogue','main','sea-level-contact'] /* root277 residual shed post-deorbit */);assert.ok(s.canopyCollapse>.9&&s.mainFraction<.1&&s.floating===false,'root284 canopy collapses after contact, no float without water');const d=s.events.find(e=>e.type==='drogue'),c=s.events.find(e=>e.type==='main');assert.ok(d.altitude<=5486.4&&d.speed<=180);assert.ok(c.altitude<=1828.8&&c.speed<=80); /* solver gates deep-local-45: drogue 180, main 80 (nominal ~156/53) */assert.ok(s.hotSeconds>60&&s.entryElapsed>300);assert.ok(s.heatLoadJm2>0&&s.stain>0&&s.glow<.03&&s.shieldRemaining>0);});
test('different entry profiles produce different peak heat and total dose',()=>{const a=run({profile:'shallow'}),b=run({profile:'steep'});assert.ok(Math.abs(a.peakHeatWm2-b.peakHeatWm2)>10000);assert.ok(Math.abs(a.heatLoadJm2-b.heatLoadJm2)>100000);});
test('fragile shield can fail, hold without press fails, early Deploy queues and lands',()=>{const bad=run({condition:'fragile'});assert.equal(bad.failure,'thermal-breakup');assert.ok(bad.events.some(e=>e.type==='thermal-breakup'));const held=run({},.5,m=>m.controls({chuteMode:'hold'}));assert.equal(held.phase,'impact');assert.equal(held.failure,'parachute-failure');/* deep-local-42: one early descending press (entry, ~7.4 km/s) queues drogue->main until envelope; it must not destroy the chute. Hold proves the queued sequence alone flies it. */const early=run({},.5,(m,s)=>{if(s.phase==='entry'&&s.entryElapsed<1)m.controls({chuteMode:'hold',deploy:true});});assert.equal(early.failure,null);assert.equal(early.phase,'sea-level-contact');assert.ok(early.events.some(e=>e.type==='drogue')&&early.events.some(e=>e.type==='main'));});
test('fixed step convergence and invalid input',()=>{const a=run({},.5),b=run({},.2);assert.equal(a.phase,b.phase);assert.ok(Math.abs(a.heatLoadJm2-b.heatLoadJm2)/b.heatLoadJm2<.02);assert.throws(()=>D.create({}));assert.throws(()=>D.create({position:[D.R,0,0],velocity:[0,NaN,0]}));});
test('sub-orbital return is warned and allowed, not refused',()=>{
 // Behaviour intentionally changed (Package 2, Rule 1): a sub-orbital
 // state no longer throws — it plays out to its physical outcome.
 const low=D.create({position:[D.R+50000,0,0],velocity:[0,3000,0]});
 const s0=low.snapshot();
 assert.equal(s0.suborbital,true);
 assert.deepEqual(s0.events.map(e=>e.type),['deorbit','suborbital']);
 let s=s0;for(let i=0;i<36000&&!low.done;i++)s=low.step(.5);
 // 50 km at 3 km/s is a survivable ballistic entry: the auto chutes
 // still fire and it splashes down. The point is the physics decided,
 // not a gate — the outcome is whatever the state produces.
 assert.equal(s.phase,'sea-level-contact');
 assert.deepEqual(s.events.map(e=>e.type),['deorbit','suborbital','entry','drogue','main','sea-level-contact']);
 // A state already on the ground is an immediate impact, still no throw.
 const ground=D.create({position:[D.R,0,0],velocity:[0,0,0]});
 assert.equal(ground.step(.5).phase,'impact');
 // A low-but-fast state still flies its entry instead of throwing.
 const fast=D.create({position:[D.R+200000,0,0],velocity:[0,5000,0]});
 assert.equal(fast.snapshot().suborbital,true);
 let f=fast.snapshot();for(let i=0;i<36000&&!fast.done;i++)f=fast.step(.5);
 assert.ok(['impact','sea-level-contact'].includes(f.phase));
});

test('persistent discoloration does not saturate to one identical final color',()=>{const a=run(),b=run({profile:'steep'});assert.ok(a.stain<1&&b.stain<1&&Math.abs(a.stain-b.stain)>.02);});
test('bank input changes the integrated trajectory and heating',()=>{const a=run(),b=run({},.5,(m,s)=>{if(s.phase==='entry')m.controls({bank:180});});assert.ok(Math.abs(a.peakHeatWm2-b.peakHeatWm2)>10000);});

test('finite burn preserves initial state and consumes only declared propellant',()=>{
 const m=D.create({...initial,propulsion:{dryKg:9500,fuelKg:10,ispS:300,thrustN:1600}});
 assert.deepEqual(m.snapshot().position,initial.position);
 assert.deepEqual(m.snapshot().velocity,initial.velocity);
 let s=m.step(.5);assert.ok(s.propulsion.fuelKg<10&&s.propulsion.fuelKg>=0);
 assert.ok(s.burnedDeltaV>0&&s.burnedDeltaV<1);
 for(let i=0;i<100;i++)s=m.step(.5);
 assert.equal(s.propulsion.fuelKg,0);assert.ok(s.events.some(e=>e.type==='deorbit-fuel-exhausted'));
 assert.ok(s.burnedDeltaV<=300*9.80665*Math.log1p(10/9500)+1e-8);
});
test('zero fuel and held burn do not create a deorbit impulse',()=>{
 const m=D.create({...initial,propulsion:{dryKg:9500,fuelKg:0,ispS:300,thrustN:1600}});
 for(let i=0;i<100;i++)m.step(.5);
 assert.equal(m.snapshot().burnedDeltaV,0);assert.equal(m.snapshot().contact,null);
 const held=D.create(initial);held.controls({burnEnabled:false});for(let i=0;i<100;i++)held.step(.5);
 assert.equal(held.snapshot().burnedDeltaV,0);assert.equal(held.snapshot().propulsion.fuelKg,2562); /* deep-local-43 shared onboard inventory (Draco+SuperDraco), replaces 500 kg allowance */
 held.controls({burnEnabled:true});assert.ok(held.step(.5).burnedDeltaV>0);
});
test('opposite signed bank commands generate opposite physical crossrange',()=>{
 const left=run({},.5,(m,s)=>{if(s.phase==='entry')m.controls({bank:-60});});
 const right=run({},.5,(m,s)=>{if(s.phase==='entry')m.controls({bank:60});});
 assert.ok(left.contact&&right.contact);
 assert.equal(left.contact.target,null);assert.equal(right.contact.target,null);
 assert.ok(left.contact.referenceLatitudeDeg>.2&&right.contact.referenceLatitudeDeg<-.2);
 assert.ok(Math.abs(left.contact.positionM[2]-right.contact.positionM[2])>50000);
 assert.ok(Math.abs(left.contact.referenceLatitudeDeg+right.contact.referenceLatitudeDeg)<1e-6);
});

test('initial reference-surface contact records the original state at t=0',()=>{
 const v=[-20,100,0],m=D.create({position:[D.R,0,0],velocity:v});
 const s=m.step(.5);
 assert.equal(s.phase,'impact');assert.equal(s.t,0);assert.equal(s.done,true);
 assert.deepEqual(s.contact.velocityMps,v);assert.deepEqual(s.contact.positionM,[D.R,0,0]);
 assert.equal(s.contact.target,null);assert.equal(s.contact.waterOrLandUnverified,true);
 assert.equal(s.propulsion.actualThrustN,0);assert.equal(s.propulsion.massFlowKgS,0);
 assert.equal(s.events.at(-1).t,0);
 assert.deepEqual(m.step(.5),s);
});
test('reference longitude is normalized for multiple positive and negative Earth rotations',()=>{
 const period=2*Math.PI/7.292115e-5;
 for(const rotations of [-100.25,-2.25,2.25,100.25]){
  const m=D.create({position:[D.R,0,0],velocity:[0,0,0],t:rotations*period});
  const lon=m.step(.5).contact.referenceLongitudeDeg;
  assert.ok(lon>=-180&&lon<180);
  assert.ok(Math.abs(lon+(rotations>0?90:-90))<1e-8);
 }
});
test('malformed underground or non-finite epoch states are rejected, snapshots isolated',()=>{
 assert.throws(()=>D.create({position:[0,0,0],velocity:[0,0,0]}));
 assert.throws(()=>D.create({position:[D.R-10,0,0],velocity:[0,0,0]}));
 assert.throws(()=>D.create({...initial,t:Infinity}));
 const m=D.create({position:[D.R,0,0],velocity:[0,0,0]});
 const s=m.step(.5);s.contact.positionM[0]=0;s.events.at(-1).type='tampered';
 assert.equal(m.snapshot().contact.positionM[0],D.R);
 assert.equal(m.snapshot().events.at(-1).type,'impact');
});

test('ECI geography: latitude from polar axis, longitude rotates with Earth',()=>{
 /* Solver frame is true ECI: +Z north polar axis, +X the LC-39A
  * meridian at t=0. [R,0,0] is the equator point on that
  * meridian: latitude 0, longitude = frame longitude. */
 const frame={latitudeDeg:28.6084,longitudeDeg:-80.6043},p=[D.R,0,0];
 const a=D.projectedGeography(p,0,frame);
 assert.ok(Math.abs(a.latitudeDeg)<1e-9);
 assert.ok(Math.abs(a.longitudeDeg-frame.longitudeDeg)<1e-9);
 const b=D.projectedGeography(p,Math.PI/2/7.292115e-5,frame);
 assert.ok(Math.abs(b.latitudeDeg)<1e-9);
 assert.ok(Math.abs(b.longitudeDeg-(a.longitudeDeg-90))<1e-9);
 const fixed=D.projectedGeography([0,D.R,0],Math.PI/2/7.292115e-5,frame);
 assert.ok(Math.abs(fixed.latitudeDeg)<1e-9);
 assert.ok(Math.abs(fixed.longitudeDeg-a.longitudeDeg)<1e-9);
 const q=D.projectedGeography([0,D.R,0],0,frame);
 assert.ok(Math.abs(q.latitudeDeg)<1e-9);
 assert.ok(Math.abs(q.longitudeDeg-(frame.longitudeDeg+90))<1e-9);
 const pad=D.projectedGeography(
   [D.R*Math.cos(frame.latitudeDeg*Math.PI/180),0,
    D.R*Math.sin(frame.latitudeDeg*Math.PI/180)],0,frame);
 assert.ok(Math.abs(pad.latitudeDeg-frame.latitudeDeg)<1e-9);
 assert.ok(Math.abs(pad.longitudeDeg-frame.longitudeDeg)<1e-9);
});
test('coarse elevation contact resolves the crossing above sea level',()=>{
 const surface={frame:{latitudeDeg:0,longitudeDeg:0},dem:{width:2,height:2,heights:[1000,1000,1000,1000],source:'synthetic fixture'}};
 const m=D.create({position:[D.R+1010,0,0],velocity:[-100,7.292115e-5*(D.R+1010),0]},{surface});
 const s=m.step(.5);
 assert.equal(s.done,true);assert.equal(s.phase,'impact');
 assert.ok(s.t>0&&s.t<.5);assert.ok(Math.abs(s.altitude-1000)<1e-5);
 assert.equal(s.contact.terrainElevationM,1000);assert.equal(s.contact.terrainSource,'synthetic fixture');
 assert.equal(s.contact.waterOrLandUnverified,true);assert.equal(s.contact.target,null);
 assert.equal(s.contact.terrainCollisionMode,'coarse-geographic-elevation');
});
test('missing polar coverage does not masquerade as surveyed sea level',()=>{
 const dem={width:2,height:2,heights:[0,0,0,0],missingPolarCoverageBeyondDegrees:85};
 assert.equal(D.terrainAt(dem,{latitudeDeg:89,longitudeDeg:0}),null);
 assert.equal(D.terrainAt(dem,{latitudeDeg:0,longitudeDeg:0}),0);
 assert.equal(D.terrainAt({...dem,heights:[0,NaN,0,0]},{latitudeDeg:0,longitudeDeg:0}),null);
});

test('periodic Earth grid uses the registered half-degree columns and wraps the seam',()=>{
 const dem={width:4,height:2,spacingDegrees:90,heights:[0,100,200,300,0,100,200,300]};
 assert.equal(D.terrainAt(dem,{latitudeDeg:0,longitudeDeg:0}),200);
 assert.equal(D.terrainAt(dem,{latitudeDeg:0,longitudeDeg:135}),150);
 assert.equal(D.terrainAt(dem,{latitudeDeg:0,longitudeDeg:180}),0);
});

test('constant elevation remains exact under fractional bilinear sampling',()=>{
 const dem={width:2,height:2,heights:[400,400,400,400]};
 assert.equal(D.terrainAt(dem,{latitudeDeg:28.6084,longitudeDeg:-80.6043}),400);
});

test('Dragon chute gate follows terrain clearance while atmospheric altitude remains separate',()=>{
 const surface={frame:{latitudeDeg:0,longitudeDeg:0},dem:{width:2,height:2,heights:[3000,3000,3000,3000]}};
 const initial={position:[D.R+6500,0,0],velocity:[-80,7.292115e-5*(D.R+6500),0]};
 const high=D.create(initial,{surface}),sea=D.create(initial);
 const a=high.step(.1),b=sea.step(.1);
 assert.equal(a.chuteStatus,'drogue');assert.equal(b.chuteStatus,'armed');
 const event=a.events.find(x=>x.type==='drogue');
 assert.equal(event.altitude,6500);assert.equal(event.clearanceM,3500);
 assert.ok(a.altitude>6000&&a.clearanceM<3500);
});
test('Dragon shares launch elevation datum without changing terrain metadata',()=>{
 const surface={frame:{latitudeDeg:0,longitudeDeg:0},referenceElevationM:400,dem:{width:2,height:2,heights:[1000,1000,1000,1000]}};
 const m=D.create({position:[D.R+610,0,0],velocity:[-100,7.292115e-5*(D.R+610),0]},{surface});
 const s=m.step(.5);
 assert.equal(s.done,true);assert.equal(s.contact.terrainElevationM,1000);
 assert.equal(s.contact.referenceElevationM,400);assert.equal(s.contact.contactAltitudeM,600);
 assert.ok(Math.abs(s.altitude-600)<1e-5);
});

test('coarse surface classifier separates interior land and open-ocean candidates, with unknowns',()=>{
 assert.equal(D.classifySurface({latitudeDeg:0,longitudeDeg:-140},0).kind,'open-water-candidate');
 assert.equal(D.classifySurface({latitudeDeg:48,longitudeDeg:90},1500).kind,'land-candidate');
 assert.equal(D.classifySurface({latitudeDeg:0,longitudeDeg:-140},50).kind,'unknown');
 assert.equal(D.classifySurface({latitudeDeg:89,longitudeDeg:0},0).kind,'unknown');
 assert.equal(D.classifySurface({latitudeDeg:0,longitudeDeg:-140},null).kind,'unknown');
 assert.equal(D.classifySurface({latitudeDeg:0,longitudeDeg:-140},0).verified,false);
});
test('water entry diagnostic uses initial speed and mass, never certifies survival',()=>{
 const a=D.waterEntry(2,10000),b=D.waterEntry(8,10000);
 assert.ok(a.peakImmersionM>0&&b.peakImmersionM>a.peakImmersionM);
 assert.ok(b.peakWaterForceN>a.peakWaterForceN);
 assert.equal(b.survivalVerified,false);assert.equal(b.hydrodynamicsValidated,false);
 assert.equal(D.waterEntry(80,10000),null);
});
test('live contact uses surface candidates without imposing a destination or verifying recovery',()=>{
 const surface={frame:{latitudeDeg:0,longitudeDeg:-140},dem:{width:2,height:2,heights:[0,0,0,0]}};
 const m=D.create({position:[D.R,0,0],velocity:[-3,7.292115e-5*D.R,0]},{surface});
 const s=m.step(.1);
 assert.equal(s.contact.surfaceClass.kind,'open-water-candidate');
 assert.ok(s.contact.waterEntry.peakWaterForceN>0);
 assert.equal(s.contact.target,null);assert.equal(s.contact.waterOrLandUnverified,false); /* root277 classified open-water candidate (surfaceClass.verified stays false); unverified only when kind unknown */
 const changed=m.snapshot();changed.contact.waterEntry.peakWaterForceN=0;
 assert.ok(m.snapshot().contact.waterEntry.peakWaterForceN>0);
});

test('water entry advances in deterministic fixed substeps with horizontal resistance',()=>{
 const a=D.createWaterEntry(5,10000,{horizontalSpeedMps:3}),b=D.createWaterEntry(5,10000,{horizontalSpeedMps:3});
 a.advance(.2);b.advance(.07);b.advance(.13);
 assert.deepEqual(a.report(),b.report());
 assert.ok(a.report().finalImmersionM>0);
 assert.ok(a.report().horizontalDisplacementM>0);
 assert.ok(a.report().finalHorizontalSpeedMps<3);
 a.advance(5);assert.equal(a.done,true);
 assert.deepEqual(a.report(),D.waterEntry(5,10000,{horizontalSpeedMps:3}));
});
test('intact open-water descent advances live capsule position after contact',()=>{
 const surface={frame:{latitudeDeg:0,longitudeDeg:-140},dem:{width:2,height:2,heights:[0,0,0,0]}};
 const r=D.R+1500,m=D.create({position:[r,0,0],velocity:[-15,7.292115e-5*r+2,0]},{surface});
 let first=null,last=null;
 for(let i=0;i<20000&&!m.done;i++){
  const s=m.step(.2);if(s.waterMotion){if(!first)first=s;last=s;}
 }
 assert.ok(first&&last,JSON.stringify(m.snapshot().events));
 assert.equal(first.phase,'water-entry');assert.equal(first.done,false);
 assert.equal(last.done,true);assert.equal(last.phase,'sea-level-contact');
 assert.deepEqual(last.contact.positionM,first.contact.positionM);
 assert.ok(last.waterMotion.elapsedS>0&&last.waterMotion.peakImmersionM>0);
 assert.notDeepEqual(last.position,first.position);
 assert.equal(last.waterMotion.survivalVerified,false);
});

test('provisional flotation equilibrium conserves displaced mass and reports stability separately',()=>{
 const a=D.flotationEquilibrium(10000),b=D.flotationEquilibrium(12500);
 assert.ok(Math.abs(a.displacedVolumeM3*1025-10000)<1e-7);
 assert.ok(b.equilibriumDraftM>a.equilibriumDraftM&&b.freeboardM<a.freeboardM);
 assert.ok(Math.abs(a.metacentricHeightM-(a.buoyancyCenterAboveBaseM+a.metacentricRadiusM-a.assumedComAboveBaseM))<1e-12);
 const low=D.flotationEquilibrium(10000,{comAboveBaseM:.1}),high=D.flotationEquilibrium(10000,{comAboveBaseM:3});
 assert.ok(low.metacentricHeightM>0&&high.metacentricHeightM<0);
 assert.equal(a.stabilityVerified,false);
 const overload=D.flotationEquilibrium(100000);
 assert.equal(overload.status,'no-positive-freeboard-equilibrium');
 assert.equal(overload.equilibriumDraftM,null);
});
test('live flotation can continue beyond the short diagnostic without asserting survival',()=>{
 const m=D.createWaterEntry(2,10000,{durationS:30});
 m.advance(5);
 assert.equal(m.done,false);
 assert.equal(m.report().elapsedS,5);
 m.advance(25);
 const r=m.report();
 assert.equal(m.done,true);assert.ok(r.elapsedS>5&&r.elapsedS<=30);
 assert.ok(r.flotation.equilibriumDraftM>0);
 assert.ok(['vertical-equilibrium-model','bounded-window','full-immersion-model-limit'].includes(r.status));
 assert.equal(r.survivalVerified,false);
 assert.ok(Number.isFinite(r.currentSpecificForceG));
});

test('small-angle rotational flotation responds to signed hydrostatic restoring torque',()=>{
 const m=D.createWaterEntry(1,10000,{comAboveBaseM:.1,initialTiltEastRad:.08,initialTiltNorthRad:-.04,durationS:30});
 m.advance(4);const a=m.report().rotation;
 assert.ok(a.restoringStiffnessNmPerRad>0);
 assert.ok(Math.hypot(a.tiltEastRad,a.tiltNorthRad)<Math.hypot(.08,.04));
 assert.equal(a.validated,false);
 const unstable=D.createWaterEntry(1,10000,{comAboveBaseM:3,initialTiltEastRad:.08,durationS:30});
 unstable.advance(3);const b=unstable.report().rotation;
 assert.ok(b.restoringStiffnessNmPerRad<0);
 assert.ok(b.peakTiltRad>.08);
});
test('large-angle flotation is flagged without inventing a capsize trajectory',()=>{
 const m=D.createWaterEntry(1,10000,{initialTiltEastRad:.5});
 m.advance(.2);
 assert.equal(m.report().rotation.status,'outside-small-angle-envelope');
 assert.equal(m.report().rotation.validated,false);
});

test('analytic wave field has coherent height, slope and vertical velocity at fixed coordinates',()=>{
 const f=D.createOceanField({currentEastMps:.3,currentNorthMps:-.2,waves:[{amplitudeM:.4,periodS:8,headingRad:.7,phaseRad:1}]});
 assert.ok(Math.abs(f.sample(0,0,0).heightM)<1e-12);
 const s=f.sample(2,3,4),eps=1e-4;
 assert.ok(Math.abs((f.sample(2+eps,3,4).heightM-f.sample(2-eps,3,4).heightM)/(2*eps)-s.slopeEast)<1e-8);
 assert.ok(Math.abs((f.sample(2,3,4+eps).heightM-f.sample(2,3,4-eps).heightM)/(2*eps)-s.verticalVelocityMps)<1e-8);
 assert.equal(f.description.observed,false);
 assert.equal(D.createOceanField({waves:Array(12).fill({amplitudeM:1,periodS:8})}).description.waveCount,4);
});
test('uniform current accelerates a stationary floating capsule in both signed axes',()=>{
 const m=D.createWaterEntry(0,10000,{ocean:{currentEastMps:-1,currentNorthMps:.6}});
 m.advance(3);const r=m.report();
 assert.ok(r.eastDisplacementM<0&&r.northDisplacementM>0);
 assert.ok(r.finalEastSpeedMps<0&&r.finalNorthSpeedMps>0);
 assert.equal(r.ocean.observed,false);
});
test('wave forcing separates immersion from physical elevation and is deterministic',()=>{
 const model={ocean:{waves:[{amplitudeM:.4,periodS:8,headingRad:.5,phaseRad:1}]}};
 const a=D.createWaterEntry(1,10000,model),b=D.createWaterEntry(1,10000,model);
 a.advance(2);b.advance(.7);b.advance(1.3);
 const r=a.report();assert.deepEqual(r,b.report());
 assert.ok(Math.abs(r.finalImmersionM-r.finalDepthBelowContactM-r.ocean.heightM)<1e-10);
 assert.ok(Math.abs(r.ocean.heightM)>.01);
 assert.ok(r.rotation.peakTiltRad>0);
});

test('local wave mesh shares the exact physics height and analytic normal without reallocating buffers',()=>{
 const field=D.createOceanField({waves:[{amplitudeM:.4,periodS:8,headingRad:.7,phaseRad:1}]});
 const p=new Float32Array([-1,2,0,3,4,0]),n=new Float32Array(6);
 assert.equal(D.writeOceanSurface(field,p,n,5,6,3),true);
 for(let i=0;i<p.length;i+=3){
  const s=field.sample(5+p[i],6+p[i+1],3);
  assert.ok(Math.abs(p[i+2]-s.heightM)<1e-7);
  assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-7);
  assert.ok(Math.abs(n[i]/n[i+2]+s.slopeEast)<1e-7);
 }
 const x=p[0],y=p[1],z=p[2];
 D.writeOceanSurface(field,p,n,6,7,4);
 assert.equal(p[0],x);assert.equal(p[1],y);assert.notEqual(p[2],z);
 assert.equal(D.writeOceanSurface(field,new Float32Array(3300),new Float32Array(3300),0,0,0),false);
});
test('flat sea produces planar mesh normals and contact datum remains zero',()=>{
 const p=new Float32Array([0,0,0,5,-3,0]),n=new Float32Array(6);
 assert.ok(D.writeOceanSurface(D.createOceanField(),p,n,0,0,10));
 assert.deepEqual(Array.from(p),[0,0,0,5,-3,0]);
 assert.ok(n[0]===0&&n[1]===0&&n[2]===1&&n[5]===1);
});

test('splash ring is bounded, decays and provides consistent radial slope',()=>{
 const a=D.splashDisturbance(7,0,2,8),b=D.splashDisturbance(7,0,2,2),eps=1e-4;
 assert.ok(Math.abs(a.heightM)>Math.abs(b.heightM));
 assert.ok(Math.abs(a.heightM)<=.55);
 const grad=(D.splashDisturbance(7+eps,0,2,8).heightM-D.splashDisturbance(7-eps,0,2,8).heightM)/(2*eps);
 assert.ok(Math.abs(grad-a.slopeEast)<1e-7);
 assert.equal(D.splashDisturbance(0,0,0,8).heightM,0);
 assert.equal(D.splashDisturbance(42,0,17,8).heightM,0);
});
test('local mesh concentrates existing vertices without moving outer edges',()=>{
 const p=new Float32Array([-48,48,0,6,-6,0,0,0,0]);
 assert.ok(D.concentrateOceanMesh(p,48));
 assert.equal(p[0],-48);assert.equal(p[1],48);
 assert.ok(p[3]>0&&p[3]<6&&p[4]<0&&p[4]>-6);
 assert.equal(p[6],0);assert.equal(p.length,9);
});
test('visual splash disturbance tapers to the undisturbed wave field at the mesh edge',()=>{
 const field=D.createOceanField(),p=new Float32Array([7,0,0,48,0,0]),n=new Float32Array(6);
 assert.ok(D.writeOceanSurface(field,p,n,0,0,2,{verticalSpeedMps:8}));
 assert.ok(p[2]>0);assert.equal(p[5],0);
 assert.equal(n[3],0);assert.equal(n[4],0);assert.equal(n[5],1);
});

test('synthetic wind field is tangent, time-dependent and fades out at high altitude',()=>{
 const f=D.createAtmosphericWeather({enabled:true,eastMps:8,northMps:-5,jetEastMps:25,gustMps:2,densityVariation:.08});
 const p=[D.R+1000,0,0],a=f.sample(p,0),b=f.sample(p,45);
 assert.equal(a.windMps[0],0);
 assert.notDeepEqual(a.windMps,b.windMps);
 assert.ok(a.densityMultiplier>=.92&&a.densityMultiplier<=1.08);
 assert.equal(a.observed,false);
 assert.deepEqual(f.sample([D.R+90000,0,0],0).windMps,[0,0,0]);
 assert.deepEqual(D.createAtmosphericWeather().sample(p,0).windMps,[0,0,0]);
});
test('wind alters actual descent and keeps ground-relative velocity distinct',()=>{
 const r=D.R+2500,initial={position:[r,0,0],velocity:[-45,7.292115e-5*r,0]};
 const calm=D.create(initial),wind=D.create(initial,{weather:{enabled:true,northMps:15}});
 const a=calm.snapshot(),b=wind.snapshot();
 assert.equal(a.groundSpeedMps,b.groundSpeedMps);
 assert.ok(b.speedRel>a.speedRel);
 assert.ok(b.relativeVelocityMps[2]<0);
 let c,d;for(let i=0;i<100;i++){c=calm.step(.2);d=wind.step(.2);}
 assert.ok(d.position[2]>c.position[2]+1);
 assert.ok(d.weather.northMps>0);
});
test('surface impact reports ground-relative speed even in a moving atmosphere',()=>{
 const p=[D.R,0,0],m=D.create({position:p,velocity:[-3,7.292115e-5*D.R,0]},{weather:{enabled:true,northMps:20}});
 const a=m.step(.1);
 assert.equal(a.contact.speedMps,3);
 assert.ok(a.speedRel>3);
 assert.equal(a.events.at(-1).speed,3);
 const old=a.weather.windMps[2];a.weather.windMps[2]=999;
 assert.equal(m.snapshot().weather.windMps[2],old);
});

test('archived weather profiles interpolate signed geographic winds and reject distant or stale queries',()=>{
 const epoch=Date.UTC(2026,5,21,12),frame={latitudeDeg:0,longitudeDeg:0},pack={version:1,source:'synthetic test fixture, not observations',profiles:[{latitudeDeg:0,longitudeDeg:0,timeMs:epoch,levels:[{altitudeM:0,eastMps:2,northMps:-4},{altitudeM:2000,eastMps:10,northMps:0}]}]};
 const f=D.createAtmosphericWeather({enabled:true,archive:pack,frame,epochMs:epoch});
 const s=f.sample([D.R+1000,0,0],0);
 assert.equal(s.source,'archived forecast profile');assert.equal(s.eastMps,6);assert.equal(s.northMps,-2);assert.ok(Math.abs(s.windMps[0])<1e-10&&Math.abs(s.windMps[1]-6)<1e-10&&Math.abs(s.windMps[2]+2)<1e-10);
 assert.equal(s.observed,false);
 assert.equal(f.sample([D.R+3000,0,0],0).source,'synthetic weather');
 assert.equal(f.sample([D.R,0,0],7200).source,'synthetic weather');
 assert.equal(f.sample([0,D.R,0],0).source,'synthetic weather');
 assert.equal(D.createArchivedWeather({...pack,profiles:Array(33).fill(pack.profiles[0])},frame,epoch),null);
});

test('radiosonde source preserves station provenance without claiming a local observation',()=>{
 const epoch=Date.UTC(2026,5,21,12),frame={latitudeDeg:0,longitudeDeg:0};
 const pack={version:1,sourceKind:'igra-radiosonde',source:'NOAA IGRA synthetic test fixture',profiles:[{stationId:'TEST',latitudeDeg:0,longitudeDeg:0,timeMs:epoch,levels:[{altitudeM:0,eastMps:2,northMps:0},{altitudeM:1000,eastMps:4,northMps:2}]}]};
 const w=D.createAtmosphericWeather({enabled:true,archive:pack,frame,epochMs:epoch}).sample([D.R+500,0,0],0);
 assert.equal(w.source,'archived radiosonde profile');assert.equal(w.stationId,'TEST');
 assert.equal(w.observed,true);assert.equal(w.localObservationVerified,false);assert.equal(w.eastMps,3);
});

test('published Florida soundings supply Cape winds only inside their coverage',async()=>{
 const {readFile}=await import('node:fs/promises');
 const data=await readFile(new URL('../assets/data/weather/2026-06-21.json',import.meta.url));
 assert.ok(data.length<=128*1024);
 const archive=JSON.parse(data),frame={latitudeDeg:28.6084,longitudeDeg:-80.6043};
 function at(hour,height){
  const weather=D.createAtmosphericWeather({enabled:true,archive,frame,epochMs:Date.UTC(2026,5,21,hour)});
  /* ECI position above LC-39A: latitude from the polar axis. */
  const phi=frame.latitudeDeg*Math.PI/180;
  return weather.sample([(D.R+height)*Math.cos(phi),0,(D.R+height)*Math.sin(phi)],0);
 }
 assert.equal(at(0,1000).stationId,'USM00072210');
 assert.equal(at(12,1000).localObservationVerified,false);
 // At 18 UTC the launch site is just inside Jacksonville's sampling radius.
 assert.equal(at(18,1000).stationId,'USM00072206');
 assert.equal(at(6,1000).source,'synthetic weather');
 assert.equal(at(12,40000).source,'synthetic weather');
 // In the overlap region, the closer Jacksonville noon sounding ends below this altitude.
 const noon=D.createAtmosphericWeather({enabled:true,archive,frame:{latitudeDeg:29.7,longitudeDeg:-82.0},epochMs:Date.UTC(2026,5,21,12)});
 assert.equal(noon.sample([(D.R+33200)*Math.cos(29.7*Math.PI/180),0,(D.R+33200)*Math.sin(29.7*Math.PI/180)],0).stationId,'USM00072210');
});
