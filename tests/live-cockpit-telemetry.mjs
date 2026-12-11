import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({console});ctx.window=ctx;
vm.runInContext(readFileSync('universe-cabin-hero.js','utf8'),ctx);
const H=ctx.UniverseCabinHero;
const names=['Display_01_glass','Display_02_glass','Display_03_glass'];
for(let i=0;i<names.length;i++)assert.equal(H.displayIndex({name:names[i]},null),i+1);
assert.equal(H.displayIndex({name:'Window_glass'},null),null);
assert.equal(H.displayIndex({name:'Display_12_glass'},null),null);
const snap={t:100,phase:'ascent-s1',altitude:12345,speed:765,vr:120,pitchDeg:48,throttle:.67,propellant:{stage1Kg:300000,stage2Kg:90000},massKg:420000,orbit:{apoapsisAltitude:100000,periapsisAltitude:-6000000},deltaV:{remainingMps:6000},booster:{phase:'attached'}};
const l=H.launchData({snap,missionDestination:'moon'}),a=H.pages(l);
assert.equal(a.length,3);assert.equal(a[0].rows[0][1],'420,000 kg');assert.equal(a[0].rows[1][1],'67%');assert.equal(a[1].rows[0][1],'12.35 km');assert.equal(a[1].rows[1][1],'765 m/s');assert.match(a[1].footer,/MOON/);
assert.equal(a[2].rows[4][1],'—');assert.match(a[2].footer,/NO MODEL DATA/);
const detached=H.launchData({snap:{...snap,phase:'dragon-coast',spentUpper:{massKg:4000}}});
assert.equal(H.pages(detached)[0].rows[3][1],'DETACHED');
const prop={dryKg:9500,fuelKg:1000,ispS:300,thrustN:1600,actualThrustN:800};
const obs={kind:'integrated',referenceAltitudeM:220000,relativeSpeedMps:7800,verticalSpeedMps:-10,apoapsisM:240000,periapsisM:210000,feltG:.1,epochMs:123};
const t={to:'earth',state:{elapsed:25,missionElapsedOffset:500,propulsion:prop}};
const o=H.orbitalData(obs,t,null);assert.equal(o.elapsed,525);assert.equal(o.dragonFuelKg,1000);assert.equal(o.massKg,10500);assert.equal(o.throttle,.5);assert.ok(Math.abs(o.deltaVMps-300*9.80665*Math.log(10500/9500))<1e-9);
const b=H.pages(o);assert.equal(b[0].rows[4][1],'1,000.0 kg');assert.equal(b[1].rows[1][0],'BODY-RELATIVE SPEED');assert.equal(b[1].rows[4][1],'240.00 km');assert.match(b[0].footer,/800 N/);
const zero=H.orbitalData(obs,{...t,state:{...t.state,propulsion:{...prop,fuelKg:0,actualThrustN:0}}},null);assert.equal(zero.deltaVMps,0);assert.equal(zero.thrustN,0);
const r=H.launchData({snap,returnSnap:{t:30,phase:'entry',altitude:80000,speedInertial:7200,shieldRemaining:.8,heatWm2:200000,g:2.5,chuteStatus:'armed'}});assert.equal(r.elapsed,130);assert.equal(H.pages(r)[2].rows[4][1],'80%');
// Verify cabin lighting adjustment does not mutate shared exterior materials,
// does not dim the glazing, and preserves the live screen texture identity.
function color(r,g,b){return {r,g,b,multiplyScalar(k){this.r*=k;this.g*=k;this.b*=k;return this;}};}
function material(id,name,basic=false){return {uuid:id,name,isMeshStandardMaterial:!basic,isMeshBasicMaterial:basic,color:color(.9,.9,.9),emissive:color(1,1,1),emissiveIntensity:4,envMapIntensity:1,userData:{},map:{id:'original texture'},clone(){return {...this,color:color(this.color.r,this.color.g,this.color.b),emissive:color(this.emissive.r,this.emissive.g,this.emissive.b)};}};}
const shared=material('wall','wall'),display=material('screen','matte simulator display',true),glass=material('glass','glass');
const wall={name:'wall',isMesh:true,material:shared,userData:{}},lcd={name:'display',isMesh:true,material:display,userData:{}},pane={name:'window',isMesh:true,material:glass,userData:{spacecraftGlazing:true}},light={isLight:true,isPointLight:true,type:'PointLight',intensity:40};
const cabin={traverse(fn){[wall,lcd,pane,light].forEach(fn);}};
const balance=H.balanceCabinLighting(null,cabin);
assert.equal(shared.color.r,.9);assert.notEqual(wall.material,shared);
assert.ok(wall.material.color.r<=H.CABIN_LIGHTING.maxDiffuseLuminance+1e-12);
assert.ok(wall.material.emissiveIntensity<=.06);assert.equal(lcd.material.map,display.map);
assert.ok(Math.abs(lcd.material.color.r-.9*.72)<1e-12);assert.equal(pane.material,glass);
assert.equal(light.intensity,3);assert.equal(balance.lightTypes.PointLight.after,3);
assert.equal(balance.screenMaterials,1);
const ring={name:'Docking_compartment_ring',isMesh:true,material:material('ring','V36 sectional trim'),userData:{}};
const diffuser={name:'V34_diffuser_1_000',isMesh:true,material:material('diffuser','V48 warm-white light diffuser'),userData:{}};
H.balanceCabinLighting(null,{traverse(fn){[ring,diffuser].forEach(fn);}});
assert.ok(ring.material.color.r<=.160000000001,'Measured bright docking ring must use ceiling cap');
assert.ok(diffuser.material.color.r<=.260000000001,'Lamp diffuser must not retain unbounded diffuse reflectance');
assert.ok(diffuser.material.emissiveIntensity<=.085,'Lamp surface should not glow excessively');
assert.ok(ring.material.envMapIntensity<=.24);
const liner={name:'V34_liner_2_06',isMesh:true,material:material('liner','V48 warm ivory ceramic'),userData:{}};
liner.material.metalness=.6;liner.material.metalnessMap={id:'legacy'};
H.balanceCabinLighting(null,{traverse(fn){fn(liner);}});
assert.ok(liner.material.color.r<=.300000000001,'Bright ivory side-wall must use independent luminance ceiling');
assert.equal(liner.material.metalness,0);
assert.equal(liner.material.metalnessMap,null);
assert.ok(liner.material.roughness>=.82||liner.material.roughness===undefined);


// Exercise the actual mission integrator, not only sample telemetry.
vm.runInContext(readFileSync('universe-sim.js','utf8'),ctx);
vm.runInContext(readFileSync('universe-falcon.js','utf8'),ctx);
const mission=ctx.UniverseFalcon.createMission();
let prev=mission.snapshot(),next=prev,powered=0;
assert.equal(prev.actualThrustN,0);
for(let i=0;i<180;i++){
 next=mission.step(.1);
 assert.ok(Number.isFinite(next.feltG)&&next.feltG>=0);
 const used=prev.propellant.stage1Kg-next.propellant.stage1Kg;
 if(next.phase==='ascent-s1'&&prev.phase==='ascent-s1'){
  assert.ok(Math.abs(used-next.massFlowKgS*.1)<1e-6);
  assert.ok(next.actualThrustN>0);
  const live=H.launchData({snap:next});
  assert.equal(live.thrustN,next.actualThrustN);
  assert.equal(live.massFlowKgS,next.massFlowKgS);
  assert.equal(live.loadG,next.feltG);
  powered++;
 }
 prev=next;
}
assert.ok(powered>100);
console.log('Three live pages, display IDs, integrated ascent forces and fuel flow, separation, orbital propulsion, fuel exhaustion and return passed.');
