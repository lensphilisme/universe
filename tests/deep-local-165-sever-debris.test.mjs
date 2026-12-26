/* deep-local-165 runtime sever/debris/contact: failure planes on
 * 153 integrity thresholds, fragments inherit v/omega/mass/inertia,
 * gravity/drag/heating/contact decide fall/burn/impact/float, cut
 * caps watertight, debris residency-bounded with mass accounted,
 * contact on 164 hulls. Routes: failed-orbit breakup, MAX-Q abort
 * to splash, ground-impact pieces. Headless only; own code,
 * Sculta/FlightGear GPL not copied. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
globalThis.UniverseSpine=require('../universe-spine.js');
globalThis.UniversePlumes=require('../universe-plumes.js');
const C=require('../universe-components.js');
globalThis.UniverseComponents=C;
globalThis.UniverseAssetConditioning=
 require('../universe-asset-conditioning.js');
const S=require('../universe-sever-debris.js');
const shell=r('tools/shell.html');

test('165 failure planes: thresholds, rupture gate, commanded',()=>{
 const ids=S.FAILURE_PLANES.map(p=>p.id);
 for(const id of ['core-tank-rupture','stage2-tank-rupture',
  'interstage','trunk-capsule','capsule-service','grid-fin-loss',
  'leg-loss','solar-loss','heat-shield-failure'])
  assert.ok(ids.includes(id),id);
 const core=C.createAssembly('core','healthy');
 assert.deepEqual(S.evaluateSever(core),[],'healthy never severs');
 const refused=S.sever(core,'leg-loss',
  {position:[0,1000,0],velocity:[0,0,0]});
 assert.equal(refused.severed,false);
 assert.match(refused.reason,/above threshold/);
 /* Tank plane needs rupture, not damage alone. */
 core.byId.tank.damage=0.6;
 assert.ok(!S.evaluateSever(core)
  .some(e=>e.planeId==='core-tank-rupture'));
 core.byId.tank.ruptured=true;
 const ev=S.evaluateSever(core)
  .find(e=>e.planeId==='core-tank-rupture');
 assert.ok(ev&&ev.integrity<=ev.severAt&&ev.commanded===false);
 /* Appendage plane at the 153 detach threshold. */
 const core2=C.createAssembly('core','appendage');
 core2.byId.legs.damage=0.72;
 assert.ok(S.evaluateSever(core2)
  .some(e=>e.planeId==='leg-loss'));
 /* Commanded sever is labelled commanded, never faked as failure. */
 const cap=C.createAssembly('capsule','cap-cmd');
 const trunk=C.createAssembly('trunk','trunk-cmd');
 const pair=S.severPair(cap,trunk,'trunk-capsule',
  {position:[0,5000,0],velocity:[100,200,0]},
  {hullA:'capsule',hullB:'trunk',reason:'abort'});
 assert.equal(pair.commanded,true);
 assert.equal(pair.reason,'abort');
});

test('165 inheritance: v/omega/mass/inertia, cap, exact mass',()=>{
 const core=C.createAssembly('core','inherit');
 core.byId.tank.damage=0.7;core.byId.tank.ruptured=true;
 const body={position:[0,40000,0],velocity:[3000,-500,100],
  angularVelocity:[0.1,0,0.05],propellantKg:1000};
 const sev=S.sever(core,'core-tank-rupture',body);
 assert.equal(sev.severed,true);
 assert.ok(Math.abs(sev.accountedMassKg-sev.totalMassKg)<1e-9);
 assert.ok(sev.ventedMassKg>0,'rupture vents propellant, accounted');
 for(const f of sev.fragments){
  assert.ok(f.massKg>0&&f.inertiaKgM2>0,f.id);
  assert.equal(f.inertiaKind,'estimated',f.id);
  /* Inherits parent velocity (within separation impulse + omega x r). */
  assert.ok(Math.abs(f.velocity[0]-3000)<30,f.id+' vx inherited');
  assert.ok(Math.abs(f.velocity[1]+500)<30,f.id+' vy inherited');
  assert.ok(Math.hypot(...f.angularVelocity)>0,f.id+' omega');
  assert.equal(f.cap.capped,true,f.id);
  assert.equal(f.cap.watertight,true,f.id);
  assert.match(f.cap.interiorMaterial,/tank/,f.id);
  assert.ok(f.cap.areaM2>0,f.id);
 }
 assert.ok(sev.remainder&&sev.remainder.kind==='core');
 /* Sequential sever never double-counts mass. */
 const core2=C.createAssembly('core','sequential');
 core2.byId.legs.damage=0.9;core2.byId['grid-fins'].damage=0.9;
 const field=S.createField({});
 let last=null;
 for(const pid of ['leg-loss','grid-fin-loss']){
  last=S.sever(core2,pid,{position:[0,100,0],velocity:[0,0,0]});
  S.addToField(field,last.fragments);
 }
 S.addToField(field,[last.remainder]);
 assert.ok(Math.abs(field.initialMassKg-core2.massKg)<1e-9,
  'sequential mass exact');
});

test('165 route: failed-orbit breakup burns/rests, never frozen',()=>{
 const core=C.createAssembly('core','core1');
 const body={position:[0,55000,0],velocity:[4200,-900,0],
  angularVelocity:[0.08,0,0.05],propellantKg:1500};
 const field=S.createField({});const severed=[];let last=null;
 for(let t=0;t<120;t++){
  C.stepAssembly(core,{altitudeM:55000,densityKgM3:0.0004,
   speedMps:6200,orientation:'tumbling'},1);
  for(const ev of S.evaluateSever(core)){
   const res=S.sever(core,ev.planeId,body);
   if(res.severed){severed.push(ev.planeId);last=res;
    S.addToField(field,res.fragments,
     {ventedMassKg:res.ventedMassKg});}
  }
  if(severed.includes('core-tank-rupture'))break;
 }
 assert.ok(severed.includes('core-tank-rupture'),severed.join(','));
 assert.ok(severed.includes('leg-loss'),'appendages go first');
 assert.ok(core.byId.tank.ruptured);
 if(last.remainder)S.addToField(field,[last.remainder]);
 assert.ok(Math.abs(field.initialMassKg-(core.massKg+1500))<1e-9);
 for(let t=0;t<900;t++){
  S.stepField(field,1,{surface:'ground'});
  if(field.fragments.every(f=>
   ['resting','burned','merged'].includes(f.state)))break;
 }
 for(const f of field.fragments){
  assert.ok(['resting','burned'].includes(f.state),
   f.id+' '+f.state+' (never frozen in space)');
  assert.ok(f.position[1]>0,f.id+' centre never under Earth');
  if(f.state==='resting')
   assert.ok(Math.abs(f.position[1]-(f.radiusM-f.crushM))<1e-6,
    f.id+' rests on surface');
  assert.ok(f.char>0||f.cap.char>0,f.id+' char from heat dose');
 }
 assert.ok(field.fragments.some(f=>f.state==='burned'),
  'some pieces burn up');
 assert.ok(field.fragments.some(f=>f.state==='resting'),
  'some pieces reach ground');
 const acct=S.massAccount(field);
 assert.ok(Math.abs(acct.errorKg)<1e-6,'mass accounted '+acct.errorKg);
 assert.ok(acct.ablatedMassKg>0&&acct.ventedMassKg>0);
});

test('165 route: MAX-Q abort, capsule splash/float, trunk falls',()=>{
 const cap=C.createAssembly('capsule','cap1');
 const trunk=C.createAssembly('trunk','trunk1');
 const q=0.5*0.31*470*470;
 assert.ok(q>30000&&q<40000,'MAX-Q class q='+Math.round(q));
 for(let t=0;t<5;t++){
  const env={altitudeM:12000,densityKgM3:0.31,speedMps:470,
   orientation:'axial'};
  C.stepAssembly(cap,env,1);C.stepAssembly(trunk,env,1);
 }
 assert.deepEqual(S.evaluateSever(trunk),[],
  'axial MAX-Q alone does not sever a healthy trunk');
 const pair=S.severPair(cap,trunk,'trunk-capsule',
  {position:[0,12000,0],velocity:[330,330,0],
   angularVelocity:[0,0,0.02]},
  {separationMps:10,hullA:'capsule',hullB:'trunk',
   reason:'maxq-abort'});
 assert.equal(pair.clearance.clear,true,'separation clearance');
 assert.ok(pair.clearance.clearanceM>=pair.clearance.requiredM);
 const [capsule,trunkBody]=pair.fragments;
 /* Momentum conserved about pre-sever velocity. */
 const pBefore=(capsule.massKg+trunkBody.massKg)*330;
 const pAfter=capsule.massKg*capsule.velocity[1]+
  trunkBody.massKg*trunkBody.velocity[1];
 assert.ok(Math.abs(pAfter-pBefore)<1,'momentum '+pAfter+'/'+pBefore);
 assert.ok(capsule.velocity[1]>trunkBody.velocity[1],
  'capsule pushed away from trunk');
 const field=S.createField({});S.addToField(field,pair.fragments);
 let apex=0;
 for(let t=0;t<2400;t++){
  /* Mains drag area is an input here; 161 gates deployment. */
  if(capsule.velocity[1]<0&&capsule.position[1]<3000){
   capsule.areaM2=180;capsule.cd=1.4;}
  S.stepField(field,0.5,{surface:'water'});
  apex=Math.max(apex,capsule.position[1]);
  if(capsule.state==='floating'&&capsule.canopyCollapse>0.9&&
     trunkBody.state!=='flying')break;
 }
 assert.ok(apex>12000,'abort arc rises: '+Math.round(apex));
 assert.equal(capsule.state,'floating');
 assert.equal(capsule.floating,true);
 assert.ok(capsule.position[1]>0&&capsule.position[1]<capsule.radiusM,
  'capsule floats at draft, not sunk/flying');
 assert.ok(capsule.canopyCollapse>0.9,'canopy collapses');
 assert.ok(capsule.lineSlack>0.9,'lines slacken');
 assert.ok(capsule.events.some(e=>e.type==='splash'));
 assert.ok(['resting','floating'].includes(trunkBody.state),
  'trunk waterborne '+trunkBody.state);
 assert.ok(trunkBody.position[1]>=-trunkBody.radiusM,
  'trunk never under Earth');
 assert.ok(Math.abs(S.massAccount(field).errorKg)<1e-9);
});

test('165 route: ground impact pieces crush and rest',()=>{
 const core=C.createAssembly('core','core2');
 core.byId.legs.damage=0.9;core.byId['grid-fins'].damage=0.9;
 const field=S.createField({});let last=null;
 for(const pid of ['leg-loss','grid-fin-loss']){
  last=S.sever(core,pid,{position:[0,120,0],velocity:[5,-20,0],
   angularVelocity:[0.2,0,0]});
  S.addToField(field,last.fragments);
 }
 last.remainder.position=[0,120,0];
 last.remainder.velocity=[5,-20,0];
 S.addToField(field,[last.remainder]);
 for(let t=0;t<240;t++){
  S.stepField(field,0.25,{surface:'ground'});
  if(field.fragments.every(f=>f.state==='resting'))break;
 }
 assert.equal(field.fragments.length,9,'4 legs + 4 fins + remainder');
 for(const f of field.fragments){
  assert.equal(f.state,'resting',f.id);
  assert.ok(Math.abs(f.position[1]-(f.radiusM-f.crushM))<1e-6,
   f.id+' on surface, never sunk');
  assert.ok(f.events.some(e=>e.type==='ground-impact'),f.id);
  assert.ok(f.deformation>0,f.id+' crush/deform from impact energy');
  assert.ok(Math.hypot(...f.velocity)<0.5,f.id+' settled');
 }
 assert.ok(Math.abs(S.massAccount(field).errorKg)<1e-9);
});

test('165 contact solver: recontact, clearance, legs (164 hulls)',()=>{
 const mk=(id,mass,vy)=>({id,kind:'fragment',massKg:mass,
  radiusM:1.83,inertiaKgM2:mass*10,position:[0,0,0],
  velocity:[0,vy,0],angularVelocity:[0,0,0],deformation:0,events:[]});
 const lower=mk('stage1',25000,0),upper=mk('stage2',4000,-3);
 const hit=S.solveContact(lower,upper,
  {pairId:'stage-separation',separationM:1,axis:[0,1,0]});
 assert.equal(hit.contact,true,'MVac-in-interstage is recontact');
 assert.ok(hit.impulseNs>0);
 assert.ok(upper.velocity[1]>-3,'impulse slows closing body');
 assert.ok(lower.velocity[1]<0,'reaction on lower stage');
 const clear=S.clearanceForSeparation('stage-separation',
  {separationM:5,closingMps:0});
 assert.equal(clear.clear,true);assert.equal(clear.safe,true);
 const closing=S.clearanceForSeparation('trunk-capsule',
  {separationM:0.1,closingMps:5});
 assert.equal(closing.safe,false,'closing too fast is unsafe');
 assert.ok(closing.timeToContactS<1);
 const leg=S.legContact({position:[0,3,0],velocity:[0,-2,0],
  massKg:25000});
 assert.equal(leg.contact,true);
 assert.ok(leg.strokeM>0&&leg.loadPerLegN>0);
 const legAir=S.legContact({position:[0,30,0],velocity:[0,-2,0],
  massKg:25000});
 assert.equal(legAir.contact,false);
});

test('165 residency bound: merge smallest, mass accounted',()=>{
 const field=S.createField({maxFragments:8});
 const cap=C.createAssembly('capsule','keep-me');
 const trunk=C.createAssembly('trunk','keep-trunk');
 const pair=S.severPair(cap,trunk,'trunk-capsule',
  {position:[0,9000,0],velocity:[0,0,0]},
  {hullA:'capsule',hullB:'trunk'});
 S.addToField(field,pair.fragments);
 const many=[];
 for(let i=0;i<30;i++){
  const c=C.createAssembly('core','cx'+i);
  c.byId.legs.damage=0.95;
  many.push(...S.sever(c,'leg-loss',
   {position:[0,1000,0],velocity:[0,0,0]}).fragments);
 }
 S.addToField(field,many);
 const acct=S.massAccount(field);
 assert.ok(acct.fragments<=8,'bounded '+acct.fragments);
 assert.ok(acct.bytes<=acct.budgetBytes,'bytes bounded');
 assert.ok(acct.mergedCount>0&&acct.mergedMassKg>0,
  'smallest merged to particles, mass kept');
 assert.ok(Math.abs(acct.errorKg)<1e-9,'mass exact');
 assert.equal(pair.fragments[0].state,'flying',
  'capsule never merged away');
});

test('165 separation, load order, stamp, bytes, licence',()=>{
 const order=['universe-components.js',
  'universe-asset-conditioning.js','universe-sever-debris.js',
  'universe-draco.js'];
 const at=order.map(f=>shell.indexOf('src="'+f));
 assert.ok(at.every((v,i)=>v>0&&(i===0||v>at[i-1])),
  'load order '+at);
 assert.match(shell,/var TOTAL=79,/);
 assert.match(r('simulation.html'),/var TOTAL=70,/);
 assert.match(r('observation.html'),/var TOTAL=35,/);
 assert.ok(r('simulation.html').includes('universe-sever-debris.js'));
 assert.ok(!r('observation.html').includes('universe-sever-debris.js'));
 assert.ok(!r('observation-app.js').includes('UniverseSeverDebris'));
 assert.match(r('universe-build.js'),/var STAMP = '20[0-9-]+deep-local-/);
 assert.match(r('universe-sever-debris.js'),
  /Sculta \(GPL\) external-only/);
 assert.match(r('lunx-model.js'),/severDebris/);
 const html=r('simulation.html');
 const refs=[...new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 let bytes=fs.statSync(new URL('../simulation.html',
  import.meta.url)).size;
 for(const ref of refs)
  bytes+=fs.statSync(new URL('../'+ref,import.meta.url)).size;
 assert.ok(bytes<4.70*1048576-150000,
  `simulation cold entry ${bytes} B, margin `+
  `${Math.floor(4.70*1048576)-bytes} B`);
});
