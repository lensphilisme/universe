import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

/* V60 scene/animation integration (lunx-model.js) tested against fake
 * THREE/DOM objects: no 349 MB GLB needed. Clip names are the real
 * V60 names read from the published GLB header. */

const code=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');

class Vec{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
 copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
 clone(){return new Vec(this.x,this.y,this.z);}
 /* deep-local-98: bounded helpers use real vector/matrix math. */
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
 sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
 multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;}
 setScalar(s){this.x=s;this.y=s;this.z=s;return this;}
 min(v){this.x=Math.min(this.x,v.x);this.y=Math.min(this.y,v.y);this.z=Math.min(this.z,v.z);return this;}
 max(v){this.x=Math.max(this.x,v.x);this.y=Math.max(this.y,v.y);this.z=Math.max(this.z,v.z);return this;}
 applyMatrix4(m){const e=m.elements,x=this.x,y=this.y,z=this.z;
  this.x=e[0]*x+e[4]*y+e[8]*z+e[12];this.y=e[1]*x+e[5]*y+e[9]*z+e[13];
  this.z=e[2]*x+e[6]*y+e[10]*z+e[14];return this;}
 setFromMatrixPosition(){this.set(0,150,0);return this;}
}
class Mat{
 constructor(){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];}
 clone(){const m=new Mat();m.elements=this.elements.slice();return m;}
 copy(m){this.elements=m.elements.slice();return this;}
 invert(){const e=this.elements,r=[e[0],e[4],e[8],0,e[1],e[5],e[9],0,e[2],e[6],e[10],0,0,0,0,1];
  r[12]=-(r[0]*e[12]+r[4]*e[13]+r[8]*e[14]);r[13]=-(r[1]*e[12]+r[5]*e[13]+r[9]*e[14]);
  r[14]=-(r[2]*e[12]+r[6]*e[13]+r[10]*e[14]);this.elements=r;return this;}
 multiply(){return this;}
 multiplyMatrices(a,b){const ae=a.elements,be=b.elements,r=new Array(16);
  for(let c=0;c<4;c++)for(let row=0;row<4;row++){let s=0;
   for(let k=0;k<4;k++)s+=ae[k*4+row]*be[c*4+k];r[c*4+row]=s;}
  this.elements=r;return this;}
 decompose(pos,quat,scale){pos.set(0,0,0);if(scale)scale.set(1,1,1);}
}
class Obj{
 constructor(name=''){this.name=name;this.children=[];this.parent=null;
  this.position=new Vec();this.quaternion={x:0,y:0,z:0,w:1,clone(){return{x:0,y:0,z:0,w:1,identity(){return this;},copy(){return this;}};},identity(){return this;},copy(){return this;}};this.scale=new Vec(1,1,1);
  this.visible=true;this.userData={};this.matrixWorld=new Mat();this.matrix=new Mat();
  this.matrixAutoUpdate=true;this.matrixWorldAutoUpdate=true;this.matrixWorldNeedsUpdate=false;}
 updateMatrix(){}
 add(...objs){for(const o of objs){o.parent=this;this.children.push(o);}return this;}
 traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}
 updateMatrixWorld(){}
 updateWorldMatrix(){}
 worldToLocal(v){return v;} /* identity: alignment asserted in world coords */
 getWorldScale(v){return v.set(1,1,1);}
}
function disposable(extra={}){return{disposed:0,dispose(){this.disposed++;},...extra};}
function mesh(name,material){const o=new Obj(name);o.isMesh=true;o.geometry=disposable();
 /* bounds centre (10,35,20), height 70: flame alignment asserted in world coords */
 o.geometry.boundingBox={min:new Vec(9,0,19),max:new Vec(11,70,21)};o.material=material;return o;}

function fakeAction(clip){
 return{clip,enabled:false,paused:false,playing:false,time:0,
  setLoop(){},play(){this.playing=true;},reset(){this.time=0;},
  getClip(){return clip;}};
}
const fakeTHREE={
 LoopOnce:1,LoopRepeat:2,Vector3:Vec,Group:Obj,Matrix4:Mat,Sphere:class{constructor(){this.center=new Vec();this.radius=1;}},
 Box3:class{
  constructor(){this.min=new Vec(Infinity,Infinity,Infinity);this.max=new Vec(-Infinity,-Infinity,-Infinity);}
  makeEmpty(){this.min.set(Infinity,Infinity,Infinity);this.max.set(-Infinity,-Infinity,-Infinity);return this;}
  isEmpty(){return this.max.x<this.min.x;}
  copy(b){this.min.copy(b.min);this.max.copy(b.max);return this;}
  union(b){this.min.min(b.min);this.max.max(b.max);return this;}
  expandByPoint(p){this.min.min(p);this.max.max(p);return this;}
  applyMatrix4(m){const mn=this.min.clone(),mx=this.max.clone();this.makeEmpty();
   for(const x of[mn.x,mx.x])for(const y of[mn.y,mx.y])for(const z of[mn.z,mx.z])
    this.expandByPoint(new Vec(x,y,z).applyMatrix4(m));return this;}
  getCenter(v){return v.copy(this.min).add(this.max).multiplyScalar(.5);}
  getSize(v){return v.copy(this.max).sub(this.min);}
  getBoundingSphere(s){this.getCenter(s.center);
   s.radius=this.isEmpty()?0:this.max.clone().sub(this.min).multiplyScalar(.5).x*0+35;return s;}
 },
 AnimationMixer:class{
  constructor(root){this.root=root;this.stopped=0;}
  clipAction(clip){return clip._action??=fakeAction(clip);}
  stopAllAction(){this.stopped++;}
  update(dt){this.lastDt=dt;}
 }
};

function loadScript(gltf){
 const clipSelect={options:[{value:'',textContent:'Mission mode'}],value:'',
  appendChild(o){this.options.push(o);}};
 const sandbox={
  window:{LunxAssets:{load:async()=>gltf}},
  document:{getElementById:()=>clipSelect,
   createElement:()=>({value:'',textContent:''})},
  performance,console
 };
 vm.createContext(sandbox);
 vm.runInContext(code,sandbox);
 return{window:sandbox.window,clipSelect};
}

const WIRED=[
 'V26_First_stage_separation','V26_Dragon_separation',
 'V26_Dragon_nose_cone_open','V26_Parachute_compartment_and_deployment',
 'V26_First_stage_landing_visual','V26_Cinematic_liftoff',
 'V20_Merlin_Gimbal_Preview','V25_Baked_water_surface_and_spray_loop',
 'V25_Water_visibility_preview'
];

function fakeGltf(clipNames){
 const root=new Obj('world');
 const booster=new Obj('V26_Booster_visual_ROOT');
 booster.userData.boxCenter={x:10,z:20};
 const upper=new Obj('V26_Upper_stack_visual_ROOT');
 upper.userData.boxCenter={x:10,z:20};
 const lz=new Obj('V26_Landing_zone_visual_ASSEMBLY');
 booster.add(mesh('original booster mesh',disposable()));
 root.add(booster,upper,lz,mesh('original tower mesh',disposable()));
 return{scene:root,booster,upper,lz,
  animations:clipNames.map(name=>({name,duration:6}))};
}
function fakeLaunch(){
 const shared=disposable({map:disposable({isTexture:true})});
 const skinTex=disposable({isTexture:true});
 const skin=disposable({map:skinTex});
 const parent=new Obj('earth');
 const falcon=new Obj('falcon'),s1=new Obj('s1'),s2=new Obj('s2');
 const flame=new Obj('flame'),flame2=new Obj('flame2');
 const leg=new Obj('leg');leg.add(mesh('legMesh',shared));
 s1.add(mesh('legacyBooster',skin),flame,leg);s1.userData.legs=[leg];
 s2.add(mesh('legacyUpper',skin),flame2);
 falcon.add(s1,s2);
 const legacyTower=new Obj('tower');legacyTower.add(mesh('towerMesh',shared));
 const legacyPad=[mesh('padDisc',disposable())];
 const legacyLanding=[mesh('lzDisc',disposable())];
 const bystander=mesh('rover',shared); /* visible scene sharing MAT_DARK-like material */
 parent.add(falcon,legacyTower,...legacyPad,...legacyLanding,bystander);
 const L={falcon,s1,s2,flame,flame2,legacyTower,legacyPad,legacyLanding,
  padPos:new Vec(10,100,20),lzPos:new Vec(60,5,20)};
 return{L,parent,shared,skin,skinTex,bystander,leg};
}
const all42=()=>{const{window}=loadScript(fakeGltf([]));
 const names=[...window.LunxModel.MISSION_CLIPS];
 while(names.length<42)names.push('Preview_filler_'+names.length);
 return names;};

test('mission clips include every event-wired V60 clip',()=>{
 const{window}=loadScript(fakeGltf([]));
 for(const name of WIRED)assert.ok(window.LunxModel.MISSION_CLIPS.includes(name),name);
});

test('clipFractions: physics events drive separation, dragon, nose, landing',()=>{
 const{window}=loadScript(fakeGltf([]));
 const f=window.LunxModel.clipFractions;
 /* Separation follows the live gap between the stack and the booster:
  * 10 m apart poses the clip halfway, whatever the clock says. */
 const snap=(boosterPhase,throttle=0)=>({phase:'ascent-s2',throttle:1,altitude:70000,
  position:[6571000,0,0],
  booster:{phase:boosterPhase,throttle,altitude:69000,position:[6571000,10,0],
   attitude:{gimbalDeg:0}},events:[]});
 let fr=f({t:142,sep:true,snap:snap('flip'),
  mission:{events:[{type:'sep',t:139}]}});
 assert.equal(fr['V26_First_stage_separation'],0.5);
 assert.equal(fr['V26_Dragon_separation'],0);
 assert.equal(fr['V20_Merlin_Gimbal_Preview'],0); /* booster not burning, gimbal 0 */
 fr=f({t:601,sep:true,snap:snap('landed'),
  mission:{events:[{type:'sep',t:139},{type:'dragonsep',t:593},
   {type:'touchdown',t:535}]}});
 assert.equal(fr['V26_Dragon_separation'],1);
 assert.equal(fr['V26_Dragon_nose_cone_open'],0); /* deep-local-151 closed, no docking state */
 assert.equal(fr['V26_Landing_leg_deployment'],1);
 assert.equal(fr['V26_First_stage_landing_visual'],1);
 assert.equal(fr['V26_Parachute_compartment_and_deployment'],0,
  'no Dragon descent state: parachute stays closed, never faked');
 /* Legs follow booster altitude during the landing burn: 2250 m of
  * the 3000 m window poses them halfway. */
 fr=f({t:525,sep:true,snap:{phase:'ascent-s2',throttle:1,altitude:2000,
  position:[6571000,0,0],
  booster:{phase:'landingburn',throttle:1,altitude:2250,position:[6571000,30,0],
   attitude:{gimbalDeg:3}},events:[]},
  mission:{events:[{type:'landingburn',t:520}]}});
 assert.equal(fr['V26_First_stage_landing_visual'],0.5);
 assert.equal(fr['V26_Landing_leg_deployment'],0.5);
 assert.equal(fr['V20_Engine_Ignition_And_Exhaust'],0.65); /* booster burn */
 assert.equal(fr['V20_Merlin_Gimbal_Preview'],0.5); /* live TVC 3 of 6 deg */
 /* Grid fins are a discrete state from the descent on. */
 fr=f({t:435,sep:true,snap:snap('entryburn',1),
  mission:{events:[{type:'entryburn',t:430}]}});
 assert.equal(fr['V26_Grid_fin_deployment'],1);
});

test('clipFractions: ascent gimbal/ignition, cinematic clamp, deluge window',()=>{
 const{window}=loadScript(fakeGltf([]));
 const f=window.LunxModel.clipFractions;
 /* Exhaust follows live throttle (0.8 -> 0.52); the gimbal clip has
  * no main-stack state, so it stays unposed before separation. */
 let fr=f({t:10,snap:{phase:'ascent-s1',throttle:0.8,altitude:3000,
  position:[6571000,0,0],
  booster:{phase:'attached',throttle:0.8,altitude:3000,position:[6571000,0,0],
   attitude:{gimbalDeg:0}},events:[]}});
 assert.equal(fr['V20_Engine_Ignition_And_Exhaust'],0.52);
 assert.equal(fr['V20_Merlin_Gimbal_Preview'],0);
 assert.equal(fr['V26_Cinematic_liftoff'],1);
 /* Liftoff follows live altitude: 50 m poses it halfway; with no
  * snapshot nothing is posed. */
 assert.equal(f({t:3.5,snap:{phase:'ascent-s1',throttle:1,altitude:50,booster:{phase:'attached',throttle:1,altitude:50},events:[]}})['V26_Cinematic_liftoff'],0.5);
 assert.equal(f({t:3.5})['V26_Cinematic_liftoff'],0);
 assert.equal(f({t:-5})['V26_Cinematic_liftoff'],0);
 assert.equal(f(null)['V26_Crew_access_arm_retract'],0);
 assert.equal(f({t:-2})['V25_Baked_water_surface_and_spray_loop'],0);
 assert.equal(f({t:-2})['V25_Water_visibility_preview'],0);
 assert.equal(f({t:20})['V25_Baked_water_surface_and_spray_loop'],0);
 const low=f({t:20,snap:{phase:'ascent-s1',throttle:1,altitude:100,
  booster:{phase:'attached',throttle:1,altitude:100},events:[]}});
 assert.ok(Math.abs(low['V25_Baked_water_surface_and_spray_loop']-1/6)<1e-9);
 /* No snapshot means no pose: the old mission-time fallbacks are gone. */
 assert.equal(f({t:85})['V26_Grid_fin_deployment'],0);
 assert.equal(f({t:185})['V26_Landing_leg_deployment'],0);
 assert.equal(f({t:85})['V20_Engine_Ignition_And_Exhaust'],0);
});

test('clipFractions: separation follows the live gap, not the clock',()=>{
 const{window}=loadScript(fakeGltf([]));
 const f=window.LunxModel.clipFractions;
 const at=(t,gap)=>f({t,sep:true,
  snap:{phase:'ascent-s2',throttle:1,altitude:70000,position:[6571000,0,0],
   booster:{phase:'flip',throttle:0,altitude:69900,position:[6571000,gap,0]},events:[]},
  mission:{events:[{type:'sep',t:139}]}});
 assert.equal(at(142,0)['V26_First_stage_separation'],0);
 assert.equal(at(142,10)['V26_First_stage_separation'],0.5);
 assert.equal(at(142,20)['V26_First_stage_separation'],1);
 assert.equal(at(142,500)['V26_First_stage_separation'],1);
 /* Same gap at a different mission time poses the same frame. */
 assert.equal(at(300,10)['V26_First_stage_separation'],at(142,10)['V26_First_stage_separation']);
});

test('clipFractions: legs follow booster altitude during the landing burn',()=>{
 const{window}=loadScript(fakeGltf([]));
 const f=window.LunxModel.clipFractions;
 const at=(phase,alt)=>f({t:525,sep:true,
  snap:{phase:'ascent-s2',throttle:1,altitude:alt,position:[6571000,0,0],
   booster:{phase,throttle:1,altitude:alt,position:[6571000,30,0]},events:[]},
  mission:{events:[{type:'landingburn',t:520}]}});
 assert.equal(at('landingburn',3000)['V26_Landing_leg_deployment'],0);
 assert.equal(at('landingburn',2250)['V26_Landing_leg_deployment'],0.5);
 assert.equal(at('landingburn',1500)['V26_Landing_leg_deployment'],1);
 assert.equal(at('landingburn',0)['V26_Landing_leg_deployment'],1);
 assert.equal(at('descent',500)['V26_Landing_leg_deployment'],0);
 /* Polish29: with a live descent rate, legs deploy on predicted
  * time to touchdown (start 12 s out, full 6 s out), not altitude:
  * at 1500 m falling 100 m/s they are still stowed (15 s out),
  * at 600 m / 100 m/s fully out (6 s out). */
 const atVr=(alt,vr)=>f({t:525,sep:true,
  snap:{phase:'ascent-s2',throttle:1,altitude:alt,position:[6571000,0,0],
   booster:{phase:'landingburn',throttle:1,altitude:alt,vrRel:vr,position:[6571000,30,0]},events:[]},
  mission:{events:[{type:'landingburn',t:520}]}});
 assert.equal(atVr(1500,-100)['V26_Landing_leg_deployment'],0);
 assert.equal(atVr(900,-100)['V26_Landing_leg_deployment'],0.5);
 assert.equal(atVr(600,-100)['V26_Landing_leg_deployment'],1);
 assert.equal(at('landed',0)['V26_Landing_leg_deployment'],1);
 assert.equal(at('crashed',0)['V26_Landing_leg_deployment'],1);
});

test('clipFractions: exhaust follows live throttle, gimbal follows live TVC',()=>{
 const{window}=loadScript(fakeGltf([]));
 const f=window.LunxModel.clipFractions;
 const at=(throttle,gimbalDeg,separated)=>f({t:200,sep:separated,
  snap:{phase:separated?'ascent-s2':'ascent-s1',throttle,altitude:70000,position:[6571000,0,0],
   booster:{phase:separated?'boostback':'attached',throttle,altitude:69000,position:[6571000,30,0],
    attitude:{gimbalDeg}},events:[]}});
 assert.equal(at(1,0,true)['V20_Engine_Ignition_And_Exhaust'],0.65);
 assert.equal(at(0.5,0,true)['V20_Engine_Ignition_And_Exhaust'],0.325);
 assert.equal(at(0,0,true)['V20_Engine_Ignition_And_Exhaust'],0);
 assert.equal(at(1,6,true)['V20_Merlin_Gimbal_Preview'],1);
 assert.equal(at(1,3,true)['V20_Merlin_Gimbal_Preview'],0.5);
 assert.equal(at(1,0,true)['V20_Merlin_Gimbal_Preview'],0);
 assert.equal(at(1,6,false)['V20_Merlin_Gimbal_Preview'],0,
  'no main-stack gimbal state: unposed before separation');
});

test('clipFractions: parachute follows drogue then main fractions',()=>{
 const{window}=loadScript(fakeGltf([]));
 const f=window.LunxModel.clipFractions;
 const at=(drogueFraction,mainFraction)=>f({t:900,sep:true,
  snap:{phase:'dragon-coast',throttle:0,altitude:200000,booster:{phase:'landed',throttle:0,altitude:0},events:[]},
  returnSnap:{drogueFraction,mainFraction}});
 assert.equal(at(0,0)['V26_Parachute_compartment_and_deployment'],0);
 assert.equal(at(0.5,0)['V26_Parachute_compartment_and_deployment'],0.25);
 assert.equal(at(1,0)['V26_Parachute_compartment_and_deployment'],0.5);
 assert.equal(at(1,0.5)['V26_Parachute_compartment_and_deployment'],0.75);
 assert.equal(at(1,1)['V26_Parachute_compartment_and_deployment'],1);
 assert.equal(f({t:900,sep:true,
  snap:{phase:'dragon-coast',throttle:0,altitude:200000,booster:{phase:'landed',throttle:0,altitude:0},events:[]}}
 )['V26_Parachute_compartment_and_deployment'],0);
});

test('boosterPitchAngle: landed upright, crashed tipped, flying from live pitch',()=>{
 const{window}=loadScript(fakeGltf([]));
 const a=window.LunxModel.boosterPitchAngle;
 assert.equal(a('landed',0),0);
 assert.equal(a('landed',Math.PI/2),0);
 assert.equal(a('crashed',Math.PI/2),Math.PI/2*0.85);
 assert.equal(a('crashed',0),Math.PI/2*0.85);
 assert.equal(a('descent',Math.PI/2),0);
 assert.equal(a('descent',0),Math.PI/2);
 assert.equal(a('landingburn',Math.PI/4),Math.PI/4);
});

test('splashState: visible only on water contact, radius from impact speed',()=>{
 const{window}=loadScript(fakeGltf([]));
 const s=window.LunxModel.splashState;
 /* Field-by-field: the state crosses the vm boundary, so its
  * prototype differs from a local literal and deepEqual would fail
  * on that alone. */
 const check=(snap,visible,radiusM)=>{
  const st=s(snap);assert.equal(st.visible,visible);assert.equal(st.radiusM,radiusM);
 };
 check(null,false,0);
 check({phase:'entry',speedRel:7000},false,0);
 check({phase:'drogue',speedRel:120},false,0);
 check({phase:'sea-level-contact',speedRel:8},true,7);
 check({phase:'sea-level-contact',speedRel:0},true,3);
 check({phase:'impact',speedRel:100},true,40);
 check({phase:'impact',speedRel:14},true,10);
});

test('disposeLegacy: hides all legacy, disposes own GPU, retains shared',()=>{
 const{window}=loadScript(fakeGltf([]));
 const{L,parent,shared,skin,skinTex,leg}=fakeLaunch();
 const roots=[...L.s1.children.filter(o=>o!==L.flame),
  ...L.s2.children.filter(o=>o!==L.flame2),L.legacyTower,...L.legacyPad];
 const stats=window.LunxModel.disposeLegacy(parent,roots);
 assert.equal(skin.disposed,1);
 assert.equal(skinTex.disposed,1);
 assert.equal(shared.disposed,0,'shared material retained for visible scene');
 assert.equal(shared.map.disposed,0,'shared texture retained');
 assert.ok(stats.retainedShared>=2);
 assert.ok(stats.geometries>=4&&stats.materials>=2&&stats.textures>=1);
 assert.equal(leg.visible,false);
 assert.equal(leg.children[0].visible,false,'descendants hidden too');
 assert.equal(L.flame.visible,true,'flame sprite kept');
});

test('loadLunxAsset: 42 clips listed, legacy released, flame aligned, preview',async()=>{
 const names=all42();
 const gltf=fakeGltf(names);
 const{window,clipSelect}=loadScript(gltf);
 const{L,parent,skin,shared}=fakeLaunch();
 await window.loadLunxAsset(fakeTHREE,L,parent,'file');
 assert.equal(L.model.clips.length,42);
 assert.equal(clipSelect.options.length,43,'placeholder + all 42 clips');
 assert.equal(clipSelect.options[0].value,'');
 assert.deepEqual(new Set(clipSelect.options.slice(1).map(o=>o.value)),new Set(names));
 assert.equal(L.legacyHidden,true);
 assert.equal(L.legacyTower.visible,false);
 assert.ok(L.legacyPad.every(o=>!o.visible));
 assert.ok(L.legacyLanding.every(o=>!o.visible));
 assert.equal(skin.disposed,1);
 assert.equal(shared.disposed,0);
 assert.equal(L.model.flameAligned.booster,true);
 /* booster axis x/z from bounds, base Y = corrected padPos.y, drop 4 */
 assert.equal(L.flame.position.x,10);
 assert.equal(L.flame.position.z,20);
 assert.ok(Math.abs(L.flame.position.y-(L.padPos.y-4))<1e-9);
 assert.equal(L.model.preview('V26_Cinematic_liftoff'),true);
 assert.equal(L.model.preview('no_such_clip'),false);
 assert.equal(L.model.preview(''),false);
 await assert.rejects(()=>window.loadLunxAsset(fakeTHREE,L,parent,'file'),
  /Reload before replacing/);
});

test('loadLunxAsset: missing clips guarded, update poses from events',async()=>{
 const names=all42().filter(n=>n!=='V26_Parachute_compartment_and_deployment'
  &&n!=='V20_Merlin_Gimbal_Preview');
 const gltf=fakeGltf(names);
 const{window}=loadScript(gltf);
 const{L,parent}=fakeLaunch();
 await window.loadLunxAsset(fakeTHREE,L,parent,'file');
 assert.ok(!L.model.missionClips.includes('V20_Merlin_Gimbal_Preview'));
 const sepClip=gltf.animations.find(a=>a.name==='V26_First_stage_separation');
 L.model.update({t:142,sep:true,
  snap:{phase:'ascent-s2',throttle:1,altitude:70000,position:[6571000,0,0],
   booster:{phase:'flip',throttle:0,altitude:69000,position:[6571000,10,0]},events:[]},
  mission:{events:[{type:'sep',t:139}]}});
 assert.equal(sepClip._action.time,3,'10 m gap poses the clip halfway: fraction 0.5 x duration 6');
 assert.equal(sepClip._action.paused,true);
 L.model.reset(); /* must not throw with missing clips */
});
