import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
await import('../universe-components.js');await import('../universe-draco.js');
await import('../universe-physics.js');await import('../universe-guidance.js');
await import('../universe-sim.js');await import('../universe-falcon.js');
await import('../universe-dragon-return.js');
const C=globalThis.UniverseComponents,D=globalThis.UniverseDraco,
 P=globalThis.UniversePhysics,F=globalThis.UniverseFalcon,
 R=globalThis.UniverseDragonReturn,
 read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const earthPt={id:'earth',p:[0,0,0],v:[0,0,0],radius:P.bodies.earth[0],
 mu:P.bodies.earth[1],omega:[0,0,7.2921159e-5]};

test('153 stamp, Simulation-only wiring, pad destination deferral',()=>{
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-184'));
 assert.match(read('simulation.html'),/universe-components\.js/);
 assert.doesNotMatch(read('observation.html'),/universe-components\.js/);
 const app=read('app.js');
 assert.match(app,/pad-no-destination-prebuild/);
 assert.doesNotMatch(app,/deferred-until-seco|compileCapsuleForDestination/); /* deep-local-158 no destination capsule compile */
 assert.match(app,/flownCapsuleReady/);
 assert.match(app,/componentRegistry/);
 assert.match(read('lunx-model.js'),/baselinePad151/);
});

test('153 Draco fire is per-port condition physics, SuperDraco abort-only',()=>{
 const holder={fuelKg:2562,dryKg:9957,spacecraft:'crew-dragon'};
 let a=D.allocate({prop:holder,mode:'off',power:0,dt:.1});
 assert.equal(a.actualThrustN,0);assert.ok(a.ports.every(p=>!p.plume));
 a=D.allocate({prop:holder,mode:'aft',power:1,dt:.1,altitudeM:300000});
 assert.ok(a.force[2]<-1500);assert.ok(a.ports.filter(p=>p.plume).length===4);
 assert.ok(a.ports.every(p=>!p.abort||!p.plume));
 const roll=D.pulse(holder,'rollPlus',.2);
 assert.ok(roll.torque[2]>0);assert.ok(roll.spentKg>0);
 assert.ok(roll.ports.filter(p=>p.plume).every(p=>!p.abort));
 const abort=D.abortStep(6,.1,holder.fuelKg,{prop:holder,altitudeM:0});
 assert.equal(abort.ports.filter(p=>p.plume).length,8);
 assert.ok(abort.ports.filter(p=>p.plume).every(p=>p.abort));
 const damaged={fuelKg:2562,spacecraft:'crew-dragon'};
 D.ensureState(damaged);
 damaged.capsuleAssembly.byId.quad1_draco_axial_aft.shutdown=true;
 const cap=D.capability(damaged,'aft',0);
 assert.ok(cap.force[2]>-1591,'damaged capability degrades '+cap.force);
 assert.ok(!cap.ports.find(p=>p.name==='quad1_draco_axial_aft').plume);
 const empty=D.allocate({prop:{fuelKg:0},mode:'aft',power:1,dt:.1});
 assert.equal(empty.actualThrustN,0);assert.ok(empty.ports.every(p=>!p.plume));
});

test('153 guidance heats/damages without Return and vents committed entry',()=>{
 const mk=alt=>{const s=P.start([P.bodies.earth[0]+alt,0,0],[-500,7000,0]);
  s.propulsion={spacecraft:'crew-dragon',dryKg:9957,fuelKg:27500,
   thrustN:1600,ispS:300};return s;};
 const high=mk(194000);
 for(let i=0;i<10;i++)P.controlled(high,.5,[earthPt]);
 assert.equal(high.propulsion.fuelKg,1500,'failed-orbit excess vents before entry');
 assert.equal(high.componentSummaries.capsule.glow,0);
 const low=mk(80000);
 for(let i=0;i<40;i++)P.controlled(low,.5,[earthPt]);
 assert.ok(low.componentSummaries.capsule.glow>0||
  low.componentSummaries.trunk.char>0,'atmosphere heats without Return');
 assert.ok(low.componentAssemblies.separated.length>=1,'trunk separated body tracked');
});

test('153 Return press does not reset heat/damage',()=>{
 const s=P.start([P.bodies.earth[0]+80000,0,0],[-500,7000,0]);
 s.propulsion={spacecraft:'crew-dragon',dryKg:9957,fuelKg:1500,
  thrustN:1600,ispS:300};
 for(let i=0;i<20;i++)P.controlled(s,.5,[earthPt]);
 const heat=s.returnVehicle?.heatLoadJm2||0,
  dmg=s.componentAssemblies.capsule.byId.shell.damage;
 P.beginEarthReturn(s,1,'leo');
 assert.ok(s.returnVehicle.heatLoadJm2>=heat);
 assert.equal(s.componentAssemblies.capsule.byId.shell.damage,dmg);
});

test('153 Falcon nominal orbit and failed-orbit no-Return breakup',()=>{
 const nominal=F.runMission({vehicle:'falcon9',dragonMassKg:12519,
  stage1ReserveKg:15000,targetAltitudeM:200000,guidance:'autopilot',
  maxTime:1200});
 assert.equal(nominal.success.orbit,true,JSON.stringify(nominal.orbit));
 assert.ok(nominal.finalState.components.stage2);
 const failed=F.runMission({vehicle:'falcon9',dragonMassKg:37987,
  stage1ReserveKg:15000,targetAltitudeM:200000,guidance:'autopilot',
  dragonFuelKg:27500,dragonKitKg:24938,dragonOnboardKg:2562,
  maxTime:1200});
 assert.ok(failed.events.some(e=>e.type==='stage2-breakup'),
  JSON.stringify(failed.events.map(e=>e.type)));
 const breakup=failed.events.find(e=>e.type==='stage2-breakup');
 assert.ok(breakup.altitude<90000&&breakup.altitude>40000,
  'breakup altitude '+breakup.altitude);
 assert.ok(failed.finalState.debris.length>0);
});

test('153 GLB visible spacecraft nodes map to components',()=>{
 const parse=p=>{const b=fs.readFileSync(new URL('../'+p,import.meta.url));
  const len=b.readUInt32LE(12);return JSON.parse(b.subarray(20,20+len).toString());};
 const nodes=(gltf,kind)=>{const out=[],stack=(gltf.scenes?.[0]?.nodes||[])
   .map(i=>({i,path:''}));
  while(stack.length){const {i,path}=stack.pop(),n=gltf.nodes[i];
   const here=path+'/'+(n.name||'');
   if(n.mesh!==undefined)out.push({name:n.name,path:here,mesh:true,visible:true});
   for(const c of n.children||[])stack.push({i:c,path:here});}
  return C.auditNodes(out,kind);};
 const booster=nodes(parse('assets/models/lunx-booster-v60/part-000.bin'),'core');
 const upper=nodes(parse('assets/models/lunx-upper-v60/part-000.bin'),'capsule');
 assert.equal(booster.ok,true,JSON.stringify(booster.unmapped.slice(0,5)));
 assert.equal(upper.ok,true,JSON.stringify(upper.unmapped.slice(0,5)));
 assert.ok(booster.counts['merlin-1']>0&&booster.counts.tank>0);
 assert.ok(upper.counts.mvac>0&&upper.counts.shell>0);
 const prop=nodes(parse('assets/models/dragon-propulsion.glb'),'capsule');
 assert.equal(prop.ok,true,JSON.stringify(prop.unmapped));
 assert.ok(Object.keys(prop.counts).filter(k=>k.startsWith('quad')).length>=24);
});

test('153 Dragon return deorbit Draco allocation and canopy collapse state',()=>{
 const m=R.create({position:[P.bodies.earth[0]+300000,0,0],
  velocity:[0,7700,0],propulsion:{dryKg:9957,fuelKg:2562,
  thrustN:1600,ispS:300}});
 let s;for(let i=0;i<10;i++)s=m.step(.5);
 assert.ok(s.propulsion.dracoAllocation.ports.some(p=>p.plume&&!p.abort));
 assert.ok(s.propulsion.dracoAllocation.ports.every(p=>!p.abort||!p.plume));
 assert.ok(s.components.capsule.components.length>=31);
 const a=C.createAssembly('capsule','capsule');
 C.stepAssembly(a,{altitudeM:0,speedMps:7,contact:true,waterContact:true,
  orientation:'axial'},10);
 assert.ok(a.canopyCollapse>.95);assert.equal(a.floating,true);
});

test('153 component registry budget is reuse-only',()=>{
 const budget=C.registryBudget({groups:{capsule:[
  {mesh:true,material:{},geometry:{}},{mesh:true,material:{},geometry:{}}]},
  clonedMaterials:1});
 assert.equal(budget.newGeometries,0);assert.equal(budget.newTextures,0);
 assert.equal(budget.newProgramsExpected,0);
});

test('153 owner MAX-Q escape: worker solver contract cannot lose step',()=>{
 const app=read('app.js');
 assert.match(app,/function lcMissionAdvance\(st,seconds\)/);
 assert.match(app,/st\.mission\.advance/);
 assert.doesNotMatch(app,/st\.snap=st\.mission\.step\(0\.1\);st\._escAcc/);
 assert.match(app,/t:Math\.round\(_f\.state\.elapsed\)/); /*154 one clock*/
 for(const ret of [false,true]){
  const m=F.createMission({vehicle:'falcon9',dragonMassKg:12519,
   stage1ReserveKg:15000,targetAltitudeM:200000,guidance:'autopilot'});
  let s;for(let i=0;i<980;i++)s=m.step(.1);
  assert.equal(s.phase,'ascent-s1');assert.ok(s.altitude>20000&&s.altitude<40000);
  m.command({abort:true,dragonEscape:true});
  for(let i=0;i<60;i++)s=m.step(.1);
  assert.ok(s.escape);assert.ok(s.escape.ports.filter(p=>p.plume).every(p=>p.abort));
  assert.ok(s.spentUpper);assert.ok(s.booster);
  assert.ok(s.components.capsule&&s.components.stage2&&s.components.trunk);
  const before=s.t;for(let i=0;i<100;i++)s=m.step(.1);
  assert.ok(s.t>before+9,'mission clock advances after escape');
  if(ret)m.command({abort:true,dragonReturn:true});
 }
});

test('153 reset/relaunch warp and handoff clock contracts',()=>{
 const app=read('app.js');
 assert.match(app,/launchState\?\.mission\?\.dispose/);
 assert.match(app,/launchState\?\.returnMission\?\.dispose/);
 assert.match(read('lunx-model.js'),/resetComponentRegistry\(\)/);
 assert.match(app,/flightState:liveState/); /*154 same state object*/
 assert.match(app,/_rawDt\*60/);
});

test('153 Abort click pad/ascent/MAX-Q repeated solver remains steppable',()=>{
 for(const steps of [0,200,980]){
  const m=F.createMission({vehicle:'falcon9',dragonMassKg:12519,
   stage1ReserveKg:15000,targetAltitudeM:200000,guidance:'autopilot'});
  let s=m.snapshot();for(let i=0;i<steps;i++)s=m.step(.1);
  m.command({abort:true,dragonEscape:true});
  for(let i=0;i<80;i++)s=m.step(.1);
  assert.ok(s.escape.ports.filter(p=>p.plume).every(p=>p.abort));
  assert.ok(s.escape.spentKg>0);assert.ok(s.spentUpper||steps===0);
  const t=s.t;for(let i=0;i<50;i++)s=m.step(.1);
  assert.ok(s.t>t+4);
 }
 const app=read('app.js');
 assert.match(app,/surface contact completion cannot depend on deorbit flag/);
});
