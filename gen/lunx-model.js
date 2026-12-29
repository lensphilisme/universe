(function(){'use strict';



var MAX_WALK98=250000;
var walkStats98={walks:0,walked:0,sharedSkipped:0,truncated:0,invalidSkipped:0};
function _walkCount98(stats,key,n){walkStats98[key]+=n;if(stats)stats[key]=(stats[key]||0)+n;}
function walk98(root,fn,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object'){if(root!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 var seen=new Set(),stack=[root],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  fn(o);
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
}
function walkVisible98(root,fn,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object'){if(root!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 var seen=new Set(),stack=[root],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(o.visible===false){seen.add(o);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  fn(o);
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
}
function findByProperty98(root,prop,value,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object')return undefined;
 var seen=new Set(),stack=[root],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  if(o[prop]===value)return o;
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
 return undefined;
}
function find98(root,name,stats){return findByProperty98(root,'name',name,stats);}
function findById98(root,id,stats){return findByProperty98(root,'id',id,stats);}

function _matrixNode98(o,force){
 if(o.matrixAutoUpdate)o.updateMatrix();
 if(o.matrixWorldNeedsUpdate||force){
  if(o.matrixWorldAutoUpdate===true){
   if(o.parent===null||o.parent===undefined)o.matrixWorld.copy(o.matrix);
   else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);
  }
  o.matrixWorldNeedsUpdate=false;force=true;
 }
 if(o.isCamera&&o.matrixWorldInverse)o.matrixWorldInverse.copy(o.matrixWorld).invert();
 else if(o.isSkinnedMesh&&o.bindMatrixInverse){
  if(o.bindMode==='attached')o.bindMatrixInverse.copy(o.matrixWorld).invert();
  else if(o.bindMode==='detached')o.bindMatrixInverse.copy(o.bindMatrix).invert();
 }
 return force;
}
function updateMatrixWorld98(root,force,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object'){if(root!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 var seen=new Set(),stack=[{o:root,force:force}],walked=0;
 while(stack.length){
  var item=stack.pop(),o=item.o;
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  var childForce=_matrixNode98(o,item.force);
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push({o:kids[i],force:childForce});
 }
}

function _worldMatrixNode98(o){
 if(o.matrixAutoUpdate)o.updateMatrix();
 if(o.matrixWorldAutoUpdate===true){
  if(o.parent===null||o.parent===undefined)o.matrixWorld.copy(o.matrix);
  else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);
 }
 if(o.isCamera&&o.matrixWorldInverse)o.matrixWorldInverse.copy(o.matrixWorld).invert();
}
function updateWorldMatrix98(o,updateParents,updateChildren,stats){
 walkStats98.walks++;
 if(!o||typeof o!=='object'){if(o!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 if(updateParents===true&&o.parent){
  var chain=[],seenAnc=new Set([o]),p=o.parent;
  while(p&&typeof p==='object'){
   if(seenAnc.has(p)){_walkCount98(stats,'sharedSkipped',1);break;}
   if(chain.length>=MAX_WALK98){_walkCount98(stats,'truncated',1);break;}
   seenAnc.add(p);chain.push(p);p=p.parent;
  }
  for(var i=chain.length-1;i>=0;i--){_worldMatrixNode98(chain[i]);_walkCount98(stats,'walked',1);}
 }
 _worldMatrixNode98(o);_walkCount98(stats,'walked',1);
 if(updateChildren===true){
  var seen=new Set([o]),stack=[],walked=0;
  var kids0=Array.isArray(o.children)?o.children:[];
  for(var j=kids0.length-1;j>=0;j--)stack.push(kids0[j]);
  while(stack.length){
   var c=stack.pop();
   if(!c||typeof c!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
   if(seen.has(c)){_walkCount98(stats,'sharedSkipped',1);continue;}
   if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
   seen.add(c);walked++;_walkCount98(stats,'walked',1);
   _worldMatrixNode98(c);
   var kids=Array.isArray(c.children)?c.children:[];
   for(var k=kids.length-1;k>=0;k--)stack.push(kids[k]);
  }
 }
}
function getWorldPosition98(o,target){updateWorldMatrix98(o,true,false);return target.setFromMatrixPosition(o.matrixWorld);}
function getWorldQuaternion98(o,target){updateWorldMatrix98(o,true,false);o.matrixWorld.decompose(o.position.clone(),target,o.scale.clone());return target;}
function getWorldScale98(o,target){updateWorldMatrix98(o,true,false);o.matrixWorld.decompose(o.position.clone(),o.quaternion.clone(),target);return target;}
function getWorldDirection98(o,target){
 updateWorldMatrix98(o,true,false);
 var e=o.matrixWorld.elements;
 target.set(e[8],e[9],e[10]).normalize();
 if(o.isCamera)target.negate();
 return target;
}
function localToWorld98(o,vector){updateWorldMatrix98(o,true,false);return vector.applyMatrix4(o.matrixWorld);}
function worldToLocal98(o,vector){
 updateWorldMatrix98(o,true,false);
 var m=new o.matrixWorld.constructor();
 return vector.applyMatrix4(m.copy(o.matrixWorld).invert());
}
function lookAt98(o,x,y,z){
 var target=o.position.clone();
 if(x&&x.isVector3)target.copy(x);else target.set(x,y,z);
 var parent=o.parent;
 updateWorldMatrix98(o,true,false);
 var pos=o.position.clone().setFromMatrixPosition(o.matrixWorld);
 var m=new o.matrixWorld.constructor();
 if(o.isCamera||o.isLight)m.lookAt(pos,target,o.up);
 else m.lookAt(target,pos,o.up);
 o.quaternion.setFromRotationMatrix(m);
 if(parent){
  m.extractRotation(parent.matrixWorld);
  var q=o.quaternion.clone();q.setFromRotationMatrix(m);
  o.quaternion.premultiply(q.invert());
 }
}
function attach98(parent,object){
 updateWorldMatrix98(parent,true,false);
 var m=new parent.matrixWorld.constructor();
 m.copy(parent.matrixWorld).invert();
 if(object.parent!==null&&object.parent!==undefined){
  updateWorldMatrix98(object.parent,true,false);
  m.multiply(object.parent.matrixWorld);
 }
 object.applyMatrix4(m);
 object.removeFromParent();
 object.parent=parent;
 parent.children.push(object);
 updateWorldMatrix98(object,false,true);
 if(object.dispatchEvent)object.dispatchEvent({type:'added'});
 if(parent.dispatchEvent)parent.dispatchEvent({type:'childadded',child:object});
 return parent;
}

function expandBox98(box,object,precise,stats){
 walkStats98.walks++;
 if(!object||typeof object!=='object'){if(object!=null)_walkCount98(stats,'invalidSkipped',1);return box;}
 var seen=new Set(),stack=[object],walked=0;
 var tmpBox=new box.constructor(),tmpVec=box.min.clone();
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  updateWorldMatrix98(o,false,false);
  var geometry=o.geometry;
  if(geometry!==undefined&&geometry!==null){
   var positionAttribute=geometry.getAttribute?geometry.getAttribute('position'):undefined;
   if(precise===true&&positionAttribute!==undefined&&o.isInstancedMesh!==true){
    for(var i=0,l=positionAttribute.count;i<l;i++){
     if(o.isMesh===true)o.getVertexPosition(i,tmpVec);
     else tmpVec.fromBufferAttribute(positionAttribute,i);
     tmpVec.applyMatrix4(o.matrixWorld);
     box.expandByPoint(tmpVec);
    }
   }else{
    if(o.boundingBox!==undefined){
     if(o.boundingBox===null)o.computeBoundingBox();
     tmpBox.copy(o.boundingBox);
    }else{
     if(geometry.boundingBox===null)geometry.computeBoundingBox();
     tmpBox.copy(geometry.boundingBox);
    }
    tmpBox.applyMatrix4(o.matrixWorld);
    box.union(tmpBox);
   }
  }
  var kids=Array.isArray(o.children)?o.children:[];
  for(var j=kids.length-1;j>=0;j--)stack.push(kids[j]);
 }
 return box;
}
function box98(box,object,precise,stats){box.makeEmpty();return expandBox98(box,object,precise,stats);}

function _intersectWalk98(ray,object,recursive,intersects,stats){
 var seen=new Set(),stack=[object],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  var propagate=true;
  if(o.layers&&ray.layers&&o.layers.test(ray.layers)&&typeof o.raycast==='function'){
   if(o.raycast(ray,intersects)===false)propagate=false;
  }
  if(propagate&&recursive){
   var kids=Array.isArray(o.children)?o.children:[];
   for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
 }
}
function intersect98(ray,object,recursive,intersects,stats){
 walkStats98.walks++;
 intersects=intersects||[];
 _intersectWalk98(ray,object,recursive===undefined?true:recursive,intersects,stats);
 intersects.sort(function(a,b){return a.distance-b.distance;});
 return intersects;
}
function intersectObjects98(ray,objects,recursive,intersects,stats){
 walkStats98.walks++;
 intersects=intersects||[];
 var list=Array.isArray(objects)?objects:[];
 if(list.length>MAX_WALK98){_walkCount98(stats,'truncated',list.length-MAX_WALK98);list=list.slice(0,MAX_WALK98);}
 for(var i=0;i<list.length;i++)_intersectWalk98(ray,list[i],recursive===undefined?true:recursive,intersects,stats);
 intersects.sort(function(a,b){return a.distance-b.distance;});
 return intersects;
}

function clone98(root,stats,sourceNodes,cloneNodes){
 walkStats98.walks++;
 if(!root||typeof root!=='object'||typeof root.clone!=='function'){
  if(root!=null)_walkCount98(stats,'invalidSkipped',1);return null;
 }
 var seen=new Set(),stack=[{src:root,parentClone:null}],walked=0,rootClone=null;
 while(stack.length){
  var item=stack.pop(),src=item.src;
  if(!src||typeof src!=='object'||typeof src.clone!=='function'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(src)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(src);walked++;_walkCount98(stats,'walked',1);
  var c=src.clone(false);
  if(item.parentClone)item.parentClone.add(c);else rootClone=c;
  if(sourceNodes)sourceNodes.push(src);
  if(cloneNodes)cloneNodes.push(c);
  var kids=Array.isArray(src.children)?src.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push({src:kids[i],parentClone:c});
 }
 return rootClone;
}

function ancestors98(o,fn,stats){
 walkStats98.walks++;
 var seen=new Set(),n=o,walked=0;
 while(n&&typeof n==='object'){
  if(seen.has(n)){_walkCount98(stats,'sharedSkipped',1);break;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1);break;}
  seen.add(n);walked++;_walkCount98(stats,'walked',1);
  if(fn(n)===false)break;
  n=n.parent;
 }
}


const clamp01=v=>Math.max(0,Math.min(1,v));
const loopFrac=(t,period)=>(((t%period)+period)%period)/period;






const MISSION_CLIPS=[
 'V26_Crew_access_arm_retract',
 'V26_Cinematic_liftoff',
 'V20_Engine_Ignition_And_Exhaust',
 'V20_Merlin_Gimbal_Preview',
 'V25_Baked_water_surface_and_spray_loop',
 'V25_Water_visibility_preview',
 'V26_First_stage_separation',
 'V26_Grid_fin_deployment',
 'V26_Landing_leg_deployment',
 'V26_First_stage_landing_visual',
 'V26_Dragon_separation',
 'V26_Dragon_nose_cone_open',
 'V26_Parachute_compartment_and_deployment',
 'V26_Dragon_hatch_open_close',
 'V26_Tower_elevator_travel',
 'V45 All crew coordinated seated idle',
 'V45 Ground engineer tablet inspection'
];


function createPoseCache(){
 const last=new Map();
 return {changed(name,fraction){if(last.has(name)&&Object.is(last.get(name),fraction))return false;last.set(name,fraction);return true;},reset(){last.clear();}};
}
function landingExhaustEngine(name){
 const match=String(name||'').match(/^V20_Merlin_(\d{2})_(?:EXHAUST_SCALE|Exhaust_Plume|Ignition_Core)(?:_\d+)?$|^V29_FX_Flame_(\d{2})(?:_\d+)?$/i);
 return match?Number(match[1]||match[2]):null;
}
function eventTime(st,type){
 const events=(st&&st.mission&&st.mission.events)||(st&&st.snap&&st.snap.events)||[];
 const ev=events.find(e=>e&&e.type===type);
 return ev&&Number.isFinite(ev.t)?ev.t:null;
}








function physicalReturnSnapshot(s){
 const r=s?.returnVehicle;if(r?.type!=='dragon-earth')return null;
 const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
 const collapse=Math.max(0,Math.min(1,r.canopyCollapse||0));


 const canopy=r.canopy||(window.UniverseEntryAero?UniverseEntryAero.canopyState({phase:r.phase,phaseTimeS:r.phaseTime,qPa:s.air?.q,speedMps:s.air?.speed,  canopyCollapse:collapse,floating:r.floating,contactAgeS:r.contactAgeS,elapsedS:s.elapsed}):null);
 const drogueFraction=(r.phase==='main'?1:r.phase==='drogue'?(canopy?canopy.canopyScale:smooth(r.phaseTime/5)):0)*(r.phase==='drogue'?1:1-collapse);
 const mainFraction=r.phase==='main'?(canopy?canopy.canopyScale:smooth(r.phaseTime/12)*(1-collapse)):0;






 const _sep220=(s.componentAssemblies?.separated||[]).find(b=>(b.kind==='trunk'||b.kind==='service')&&Array.isArray(b.positionM)&&Array.isArray(s.p));
 const separatedTrunk=_sep220?{kind:_sep220.kind,phase:_sep220.phase||'falling',ageS:_sep220.ageS||0,



  quaternion:_sep220.quaternion?.slice()||null,
  angularVelocityRadS:_sep220.angularVelocityRadS?.slice()||null,
  axisM:_sep220.axisM?.slice()||null,aoaDeg:_sep220.aoaDeg??null,
  loadG:_sep220.loadG??null,air:_sep220.air?{..._sep220.air}:null,
  relativeM:[_sep220.positionM[0]-s.p[0],_sep220.positionM[1]-s.p[1],_sep220.positionM[2]-s.p[2]],
  attachedOffsetM:_sep220.attachedOffsetM?.slice()||[0,0,0],
  displacementM:[_sep220.positionM[0]-s.p[0]-(_sep220.attachedOffsetM?.[0]||0),_sep220.positionM[1]-s.p[1]-(_sep220.attachedOffsetM?.[1]||0),_sep220.positionM[2]-s.p[2]-(_sep220.attachedOffsetM?.[2]||0)]}:null;
 return {t:s.elapsed,phase:r.phase,drogueFraction,mainFraction,bank:r.bankRad*180/Math.PI,heatWm2:(s.air?.heat||0),heatLoadJm2:r.heatLoadJm2||0,
  trunkJettisoned:!!r.trunkJettisoned,separatedTrunk,
  capsuleAttitude261:s.capsuleAttitude261?{noseAxisM:s.capsuleAttitude261.noseAxisM?.slice(),targetMode:s.capsuleAttitude261.targetMode,errorRad:s.capsuleAttitude261.errorRad,rateRadS:s.capsuleAttitude261.rateRadS}:null,
  velocity:s.v,weather:s.weather||s.air?.weather,impactVerticalMps:r.impactVerticalMps,aoaDeg:r.aoaDeg??s.air?.aoaDeg,orientation:r.orientation||null,daylight01:Number.isFinite(r.daylight01)?r.daylight01:null,sunDotUp:Number.isFinite(r.sunDotUp)?r.sunDotUp:null,phaseTime:r.phaseTime,
  speedRel:s.air?.speed||0,altitude:s.air?.h??null,g:s.load,shieldRemaining:r.shieldRemaining??1,stain:r.stain||0,glow:r.glow||0,temperatureK:r.temperatureK,peakTemperatureK:r.peakTemperatureK,failure:r.failure,failedAt:r.failedAt,destroyed:!!r.destroyed,position:s.p,debris:r.debris||null,canopyCollapse:collapse,floating:!!r.floating,canopy,densityKgM3:s.air?.rho??null,qPa:s.air?.q??null,mach:s.air&&window.UniverseComponents?s.air.speed/UniverseComponents.ambient(s.air.h).soundMps:null,entryAero:r.entryAero||(window.UniverseEntryAero&&s.air?UniverseEntryAero.entryState({densityKgM3:s.air.rho,speedMps:s.air.speed,heatWm2:s.air.heat,qPa:s.air.q,altitudeM:s.air.h,aoaDeg:r.aoaDeg??s.air?.aoaDeg??12,orientation:r.orientation||'shield',shieldRemaining:r.shieldRemaining,componentGlow:r.componentGlow}):null),massKg:r.massKg||null,contactAgeS:r.contactAgeS||0,contactSpeedMps:r.contactSpeedMps??null,surfaceContact:!!r.surfaceContact,waterContact:!!r.waterContact,components:s.componentSummaries||r.componentSummaries||null,propulsion:s.propulsion||null};
}





function coldPoseKey220(snapshot){
 const sep=snapshot?.separatedTrunk;
 if(sep&&sep.phase==='falling'&&Array.isArray(sep.relativeM)&&
  Math.hypot(sep.relativeM[0],sep.relativeM[1],sep.relativeM[2])<600)return null;
 return snapshot?.trunkJettisoned?'cold-jettisoned':'cold-attached';
}
function clipFractions(st){
 const t=st&&Number.isFinite(st.t)?st.t:-10;
 const snap=st&&st.snap?st.snap:null;
 const booster=snap&&snap.booster?snap.booster:null;
 const sepT=eventTime(st,'sep'),
       touchT=eventTime(st,'touchdown'),
       dragonT=eventTime(st,'dragonsep');
 const separated=!!(st&&st.sep)||sepT!==null;
 const boosterPhase=booster?booster.phase:null;
 const landed=boosterPhase==='landed'||boosterPhase==='crashed'||touchT!==null;



 const liveThrottle=snap?(separated?(booster?booster.throttle||0:0):(snap.throttle||0)):0;





 var sepGapM=null;
 if(snap&&Array.isArray(snap.position)&&booster&&Array.isArray(booster.position)){
  var dx=snap.position[0]-booster.position[0],dy=snap.position[1]-booster.position[1],dz=snap.position[2]-booster.position[2];
  sepGapM=Math.sqrt(dx*dx+dy*dy+dz*dz);
 }
 const separation=sepGapM!==null?clamp01(sepGapM/20):(separated?1:0);


 const finsDeployed=boosterPhase==='descent'||boosterPhase==='entryburn'||boosterPhase==='landingburn'||landed;






 const legAlt=booster&&Number.isFinite(booster.altitude)?booster.altitude:0;
 const legVr=booster&&Number.isFinite(booster.vrRel)?booster.vrRel:null;
 const legTgo=legVr!==null&&legVr<-2?legAlt/Math.max(2,-legVr):null;
 const landing=landed?1:boosterPhase==='landingburn'
  ?(legTgo!==null?clamp01((12-legTgo)/6):clamp01((3000-legAlt)/1500)):0;


 const liftoff=snap?clamp01((snap.altitude||0)/100):0;



 const gimbalDeg=booster&&booster.attitude&&Number.isFinite(booster.attitude.gimbalDeg)?booster.attitude.gimbalDeg:0;
 const gimbal=separated?clamp01(gimbalDeg/6):0;



 const rs=st?.returnSnap||physicalReturnSnapshot(st?.physicalState);
 const drogueFrac=rs?clamp01(rs.drogueFraction||0):0;
 const mainFrac=rs?clamp01(rs.mainFraction||0):0;





 const collapse203=rs?clamp01(rs.canopyCollapse||0):0;
 const mainsOut203=mainFrac>0||(collapse203>0&&['main','sea-level-contact','terrain-contact','water-entry'].includes(rs.phase));






 const parachute=((mainsOut203&&collapse203>0)?1:mainFrac>0?1/3+2/3*mainFrac:drogueFrac/3)*(1-0.38*collapse203);
 const deluge=!!(st&&!st.done&&!separated&&t>=0&&snap&&snap.altitude<400&&liveThrottle>0.02);
 return {
  'V26_Crew_access_arm_retract':clamp01((t+10)/9),

  'V26_Cinematic_liftoff':liftoff,
  'V20_Engine_Ignition_And_Exhaust':0.65*clamp01(liveThrottle),
  'V20_Merlin_Gimbal_Preview':gimbal,
  'V25_Baked_water_surface_and_spray_loop':deluge?loopFrac(t+5,6):0,
  'V25_Water_visibility_preview':deluge?loopFrac(t+5,6):0,
  'V26_First_stage_separation':separation,
  'V26_Grid_fin_deployment':finsDeployed?1:0,


  'V26_Landing_leg_deployment':landing,
  'V26_First_stage_landing_visual':landing,
  'V26_Dragon_separation':dragonT!==null?clamp01((t-dragonT)/6):0,

  'V26_Dragon_nose_cone_open':0,
  'V26_Parachute_compartment_and_deployment':parachute,
  'V26_Dragon_hatch_open_close':0,
  'V26_Tower_elevator_travel':0,
  'V45 All crew coordinated seated idle':loopFrac(Math.max(0,t+10),8),
  'V45 Ground engineer tablet inspection':loopFrac(Math.max(0,t+10),6)
 };
}






function boosterPitchAngle(phase,pitchRad){
 var p=Number.isFinite(pitchRad)?pitchRad:Math.PI/2;
 var bp=Math.PI/2-p;
 if(phase==='landed')return 0;
 if(phase==='crashed')return Math.PI/2*0.85;
 return bp;
}


function stage2SeparationDist(ageS,mode){
 var age=Math.max(0,Number(ageS)||0);



 if(mode==='escape')return 12*(age-3*(1-Math.exp(-age/3)));
 return 1.2*(age-4*(1-Math.exp(-age/4)));
}
function createStage2Separation(stage2Visual){
 var home=stage2Visual&&stage2Visual.position?stage2Visual.position.clone():null;
 var mode='attached',age=0,retired=false;
 function apply(nextAge,nextMode){
  if(!stage2Visual||!home)return false;
  if(nextMode==='attached'){mode='attached';age=0;retired=false;
   stage2Visual.position.copy(home);stage2Visual.visible=true;return true;}
  if(nextMode==='retired'){mode='retired';retired=true;
   stage2Visual.visible=false;return false;}
  if(nextMode)mode=nextMode;
  if(nextAge!==undefined&&nextAge!==null){
   var a=Number(nextAge);
   if(!Number.isFinite(a)){mode='retired';retired=true;stage2Visual.visible=false;return false;}
   age=Math.max(age,Math.max(0,a));
  }
  var dist=stage2SeparationDist(age,mode);
  if(age>240||dist>240){retired=true;stage2Visual.visible=false;return false;}
  retired=false;
  stage2Visual.position.copy(home);stage2Visual.position.y-=dist;
  stage2Visual.visible=true;return true;
 }
 return {
  apply:apply,
  reset:function(){return apply(0,'attached');},
  retire:function(){return apply(undefined,'retired');},
  report:function(){return {mode,ageS:age,retired,visible:!!stage2Visual?.visible,distM:stage2SeparationDist(age,mode),home:home?[home.x,home.y,home.z]:null};},
 };
}



function splashRadius(speedMps){
 return Math.max(3,Math.min(40,3+Math.max(0,speedMps||0)*0.5));
}
function splashState(returnSnap){
 if(!returnSnap)return {visible:false,radiusM:0};
 var splash=returnSnap.phase==='sea-level-contact'||returnSnap.phase==='impact'||!!returnSnap.surfaceContact;


 var EA=typeof window!=='undefined'?window.UniverseEntryAero:null;
 var spray=splash&&EA?EA.splashState({impactSpeedMps:returnSnap.contactSpeedMps??returnSnap.speedRel??0,
  massKg:returnSnap.massKg||9500,contactAgeS:returnSnap.contactAgeS||0,
  water:returnSnap.phase==='sea-level-contact'||!!returnSnap.waterContact}):null;
 var dust=splash&&EA&&(returnSnap.phase==='impact'||(returnSnap.surfaceContact&&!returnSnap.waterContact))?EA.groundImpactState({
  impactSpeedMps:returnSnap.contactSpeedMps??returnSnap.speedRel??0,massKg:returnSnap.massKg||9500,
  contactAgeS:returnSnap.contactAgeS||0}):null;
 return {visible:splash,radiusM:splash?(spray&&spray.water?spray.radiusM:splashRadius(returnSnap.contactSpeedMps??returnSnap.speedRel??0)):0,spray,dust};
}








const canopyNodes204=new WeakMap();
function applyCanopyCount204(root,rs){
 if(!root||!rs)return null;
 let nodes=canopyNodes204.get(root);
 if(!nodes){nodes=[];walk98(root,o=>{if(/^V26_Parachute_canopy_[1-4]$/.test(o.name||''))nodes.push(o);});
  nodes.sort((a,b)=>a.name.localeCompare(b.name));canopyNodes204.set(root,nodes);}
 if(nodes.length!==4)return {found:nodes.length,visible:nodes.filter(o=>o.visible).length};
 const drogueOnly=rs.phase==='drogue'&&!(rs.mainFraction>0);
 const visible=[];




 const mortar=rs.mainFraction>0?Math.min(1,rs.mainFraction/.15):1;
 nodes.forEach((o,i)=>{o.visible=!drogueOnly||i%2===0;if(o.visible)visible.push(o.name);
  if(i%2===1&&o.scale&&o.userData){
   if(o.userData._mortarFrac!==rs.mainFraction){
    if(mortar>=1||o.userData._mortarBase==null)
     o.userData._mortarBase=[o.scale.x,o.scale.y,o.scale.z];
    const b=o.userData._mortarBase;
    o.scale.set(b[0]*mortar,b[1]*mortar,b[2]*mortar);
    o.userData._mortarFrac=rs.mainFraction;
    if(mortar>=1)o.userData._mortarBase=null;
   }
  }});
 const report={found:4,visible:visible.length,names:visible,phase:rs.phase,drogueOnly};
 try{if(typeof window!=='undefined')window.__canopy204=report;}catch(e){}
 return report;
}
function collectResources(obj,into){
 if(obj.geometry)into.geometries.add(obj.geometry);
 const materials=Array.isArray(obj.material)?obj.material:obj.material?[obj.material]:[];
 for(const material of materials){
  into.materials.add(material);
  for(const value of Object.values(material))
   if(value&&value.isTexture)into.textures.add(value);
  if(material.uniforms)for(const uniform of Object.values(material.uniforms))
   if(uniform&&uniform.value&&uniform.value.isTexture)into.textures.add(uniform.value);
 }
}









function disposeLegacy(parent,roots){
 const legacy=new Set();
 for(const root of roots)if(root&&root.traverse)walk98(root,o=>legacy.add(o));
 const inUse={geometries:new Set(),materials:new Set(),textures:new Set()};
 if(parent&&parent.traverse)walk98(parent,o=>{if(!legacy.has(o))collectResources(o,inUse);});
 const own={geometries:new Set(),materials:new Set(),textures:new Set()};
 for(const obj of legacy){obj.visible=false;collectResources(obj,own);}
 const stats={nodes:legacy.size,geometries:0,materials:0,textures:0,retainedShared:0};
 for(const kind of ['geometries','materials','textures'])
  for(const resource of own[kind]){
   if(inUse[kind].has(resource)){stats.retainedShared++;continue;}
   if(resource.dispose)resource.dispose();
   stats[kind]++;
  }
 return stats;
}








function heavyAdmissionHeld(){
 if(typeof window==='undefined')return null;
 try{
  const holder=(typeof window.__heavyHolder==='function'?window.__heavyHolder():window.__heavyHolderKind)||null;
  if(holder)return holder;
  if(window.__evictionPending&&window.__evictionPending()>0)return 'eviction-drain';
 }catch(e){}
 return null;
}


function createColdResourceManager(scope,eligible,opts={}){
 const released=new Set();
 const counts={geometries:0,textures:0,materials:0,materialsRestored:0,restored:0,retainedShared:0,restoreDeferred:0};











 const restoreCap=opts.restoreCap||Infinity;
 let restoreWindowAt=0,restoredInWindow=0;









 const disposeBudget=opts.disposeBudget>0?opts.disposeBudget:Infinity;
 const disposeMaxMs=opts.disposeMaxMs>0?opts.disposeMaxMs:Infinity;
 let disposeQueue=[],disposeHead=0;const disposeQueued=new Set();
 const disposeSize=()=>disposeQueue.length-disposeHead;
 let disposeMaterials=!!opts.disposeMaterials;
 let disposeScheduled=false,disposeCancelled=0,disposeErrors=0,lastUsed=null;




 let disposeQueuedBytes=0;
 function resourceBytes(resource,kind){
  try{
   if(kind==='geometries'){const arrays=new Set([...Object.values(resource.attributes||{}).map(a=>a?.array),resource.index?.array].filter(Boolean));let n=0;for(const a of arrays)n+=a.byteLength||0;return n;}
   if(kind==='textures'){if(resource.mipmaps?.length){let n=0;for(const m of resource.mipmaps)n+=m?.data?.byteLength||m?.data?.length||0;if(n)return n;}const img=resource.image||resource.source?.data;return img?.width>0&&img?.height>0?Math.round(img.width*img.height*4*(resource.generateMipmaps===false?1:4/3)):0;}
  }catch(e){}
  return 0;
 }
 function recordDispose(action,extra){try{window.UniverseFlightRecorder?.event('dispose-queue',{label:'cold-resources',action,queued:disposeSize(),disposeBudget:disposeBudget===Infinity?null:disposeBudget,...extra},true);}catch(e){}}











 function pumpDispose(){
  let ran=0,processed=0,cancelledHere=0;const _started=typeof performance!=='undefined'?performance.now():Date.now();
  while(disposeSize()&&processed<disposeBudget){
   if(processed>=8&&processed%8===0&&(typeof performance!=='undefined'?performance.now():Date.now())-_started>=disposeMaxMs)break;
   const {resource,kind,bytes:jobBytes}=disposeQueue[disposeHead++];disposeQueued.delete(resource);disposeQueuedBytes=Math.max(0,disposeQueuedBytes-(jobBytes||0));processed++;
   let wanted=false;
   try{wanted=!!(lastUsed&&lastUsed[kind].has(resource));}catch(e){disposeErrors++;disposeCancelled++;cancelledHere++;recordDispose('error',{phase:'stillWanted',error:String(e&&e.message||e)});continue;}
   if(wanted){disposeCancelled++;cancelledHere++;continue;}
   if(released.has(resource))continue;
   try{resource.dispose();}catch(e){disposeErrors++;recordDispose('error',{phase:'dispose',error:String(e&&e.message||e)});continue;}








   if(kind==='textures'){try{(resource.userData??={}).coldDisposed234=true;
     window.LunxAssets?.evictColdTexture234?.(resource);}catch(e){}}
   released.add(resource);counts[kind]++;ran++;
  }
  if(disposeHead&&(disposeHead===disposeQueue.length||(disposeHead>1024&&disposeHead*2>=disposeQueue.length))){disposeQueue=disposeQueue.slice(disposeHead);disposeHead=0;}
  if(!disposeSize()&&(ran||cancelledHere))recordDispose('drained',{cancelled:disposeCancelled,errors:disposeErrors});
  if(disposeSize()&&!disposeScheduled&&typeof setTimeout==='function'){
   disposeScheduled=true;
   setTimeout(()=>{disposeScheduled=false;pumpDispose();},16);
  }
  return ran;
 }
 function update(roots){
  const cold=new Set();for(const root of roots)walk98(root,o=>cold.add(o));
  const owned={geometries:new Set(),materials:new Set(),textures:new Set()};
  const used={geometries:new Set(),materials:new Set(),textures:new Set()};
  walk98(scope,o=>collectResources(o,cold.has(o)?owned:used));
  lastUsed=used;


  const nowMs=typeof performance!=='undefined'?performance.now():Date.now();
  if(nowMs-restoreWindowAt>=100){restoreWindowAt=nowMs;restoredInWindow=0;}
  counts.restoreDeferred=0;





  const restoreHeld=restoreCap!==Infinity?heavyAdmissionHeld():null;
  for(const resource of restoreHeld?[]:[...released]){
   if(used.geometries.has(resource)||used.textures.has(resource)||used.materials.has(resource)){
    if(restoredInWindow>=restoreCap){counts.restoreDeferred++;continue;}



    if(resource.isMaterial)resource.needsUpdate=true;
    else if(resource.isTexture){





     const _empty201=(resource.isCompressedTexture&&!resource.mipmaps?.length)||!resource.image||(resource.source&&!resource.source.data);
     if(_empty201&&!resource.userData?.restore191)resource.version=0;
     else resource.needsUpdate=true;
    }




    if(resource.userData?.cpuRelease195?.state==='released')
     window.LunxAssets?.restoreGeometryCpu195?.([resource],{rearm:'natural'})?.catch?.(()=>{});
    if(resource.isMaterial)counts.materialsRestored++;
    if(resource.isTexture&&resource.userData)delete resource.userData.coldDisposed234;
    released.delete(resource);counts.restored++;restoredInWindow++;
   }
  }
  counts.retainedShared=0;









  const kinds=disposeMaterials?['geometries','textures','materials']:['geometries','textures'];
  let enqueued=0;const enqueueCap240=disposeBudget===Infinity?Infinity:192;
  for(const kind of kinds)for(const resource of owned[kind]){if(enqueued>=enqueueCap240)break;
   if(!eligible[kind]?.has(resource)||!resource.dispose||released.has(resource)||disposeQueued.has(resource))continue;
   if(used[kind].has(resource)){counts.retainedShared++;continue;}
   if(kind==='textures'&&(resource.isRenderTargetTexture||resource.isVideoTexture||resource.isCanvasTexture||resource.isDepthTexture))continue;
   const _bytes=resourceBytes(resource,kind);disposeQueue.push({resource,kind,bytes:_bytes});disposeQueued.add(resource);disposeQueuedBytes+=_bytes;enqueued++;
  }
  if(enqueued&&disposeBudget!==Infinity)recordDispose('enqueue',{added:enqueued});
  pumpDispose();
  return {...counts,residentReleased:released.size,disposeQueued:disposeSize(),disposeQueuedBytes,disposeCancelled,disposeErrors};
 }
 return {update,pumpDispose,setDisposeMaterials(v){disposeMaterials=!!v;return disposeMaterials;},report:()=>({...counts,residentReleased:released.size,disposeQueued:disposeSize(),disposeQueuedBytes,disposeCancelled,disposeErrors,disposeBudget:disposeBudget===Infinity?null:disposeBudget,disposeMaterials})};
}



function createGeometryResidency(scope,eligible,reload,allowSource=(g,source)=>source.assembly!=='upper',imageEligible=new Set(),opts={}){





 const cold=new Map(),coldImages=new Map(),pending=new Map(),retryAfter=new Map(),consecutiveFailures=new Map(),pendingSince=new Map(),restoreQueue=[],restoredAt=new Map();









 const restartBuffers=new WeakSet(),siteRestartBudget=opts.siteRestartBudget||0;
 let restartBytes=0;
 function retainSite(g){
  const buffers=new Set();
  for(const a of [...Object.values(g.attributes),g.index]){
   if(!a)continue;
   const buf=a.array?.buffer||a.data?.array?.buffer;
   if(!buf)return false;
   if(!restartBuffers.has(buf))buffers.add(buf);
  }
  let bytes=0;
  for(const buf of buffers)bytes+=buf.byteLength;
  if(restartBytes+bytes>siteRestartBudget)return false;
  for(const buf of buffers)restartBuffers.add(buf);
  restartBytes+=bytes;
  return true;
 }
 const mergedCold192=new Set();let mergedColdBytes192=0;
 let lastWantedGeometries=new Set(),lastWantedImages=new Set();











 let coldVersion=0;const coldMemo=new WeakMap();
 const retiredAssemblies=new Set();
 let restoreRunning=false,lastRestoreError=null;






 const evictBudget=opts.evictBudget>0?opts.evictBudget:Infinity;
 const evictMaxMs=opts.evictMaxMs>0?opts.evictMaxMs:Infinity;
 let evictQueue=[],evictHead=0;const evictQueued=new Set();
 const evictSize=()=>evictQueue.length-evictHead;
 let evictScheduled=false,evictCancelled=0,evictErrors=0;








 let evictQueuedBytes=0,wantedColdCount=0,wantedColdDirty=true,oldestPendingSince=0;
 const coldCounts=new Map();
 const coldCountAdd=(id,delta)=>{const n=(coldCounts.get(id)||0)+delta;if(n>0)coldCounts.set(id,n);else coldCounts.delete(id);};
 function recomputeWantedCold(){let n=0;for(const [g,e] of cold)if(!mergedCold192.has(g)&&lastWantedGeometries.has(g)&&!retiredAssemblies.has(e.assembly))n++;for(const [src,e] of coldImages)if(lastWantedImages.has(src)&&!retiredAssemblies.has(e.address.assembly))n++;wantedColdCount=n;wantedColdDirty=false;return n;}
 function recordEvict(action,extra){try{window.UniverseFlightRecorder?.event('dispose-queue',{label:'geometry-eviction',action,queued:evictSize(),evictBudget:evictBudget===Infinity?null:evictBudget,...extra},true);}catch(e){}}








 function pumpEvict(){
  let ran=0,processed=0,cancelledHere=0;const _started=typeof performance!=='undefined'?performance.now():Date.now();
  while(evictSize()&&processed<evictBudget){
   if((ran>0||processed>=48)&&(typeof performance!=='undefined'?performance.now():Date.now())-_started>=evictMaxMs)break;
   const job=evictQueue[evictHead++];evictQueued.delete(job.key);evictQueuedBytes=Math.max(0,evictQueuedBytes-(job.bytes||0));processed++;
   let evictWanted=false;
   try{evictWanted=!job.stillWanted||job.stillWanted();}catch(e){evictErrors++;evictCancelled++;cancelledHere++;recordEvict('error',{phase:'stillWanted',error:String(e&&e.message||e)});continue;}
   if(!evictWanted){evictCancelled++;cancelledHere++;continue;}
   try{job.run();ran++;}catch(e){evictErrors++;recordEvict('error',{phase:'run',error:String(e&&e.message||e)});}
  }
  if(evictHead&&(evictHead===evictQueue.length||(evictHead>1024&&evictHead*2>=evictQueue.length))){evictQueue=evictQueue.slice(evictHead);evictHead=0;}
  if(!evictSize()&&(ran||cancelledHere))recordEvict('drained',{cancelled:evictCancelled,errors:evictErrors});
  if(evictSize()&&!evictScheduled&&typeof setTimeout==='function'){
   evictScheduled=true;
   setTimeout(()=>{evictScheduled=false;pumpEvict();},16);
  }
  return ran;
 }
 function enqueueEvict(key,run,stillWanted,bytes){
  if(evictQueued.has(key))return false;
  const b=Number.isFinite(bytes)&&bytes>0?bytes:0;
  evictQueue.push({key,run,stillWanted,bytes:b});evictQueued.add(key);evictQueuedBytes+=b;return true;
 }
 const MAX_AUTO_RETRIES=3;
 const stats={evicted:0,restored:0,bytesReleased:0,imagesEvicted:0,imagesRestored:0,imageBytesEstimateReleased:0,compressedEvicted:0,compressedRestored:0,compressedBytesReleased:0,cacheBytesRead:0,selectiveRestores:0,fullAssemblyRestores:0,selectivePayloadBytes:0,rangeRestores:0,rangeChunkReads:0,rangeVerifiedBytes:0,rangeRequestedBytes:0,failures:0};
 let restoreHeldSince=0,restoreRetryTimer=null;
 function pumpRestores(){
  if(restoreRunning)return;
  if(restoreQueue.length&&evictBudget!==Infinity){
   const held=heavyAdmissionHeld();
   if(held){
    if(!restoreHeldSince)restoreHeldSince=Date.now();



    if(Date.now()-restoreHeldSince<180000){
     if(!restoreRetryTimer&&typeof setTimeout==='function')
      restoreRetryTimer=setTimeout(()=>{restoreRetryTimer=null;pumpRestores();},500);
     return;
    }
    try{window.UniverseFlightRecorder?.event('anticipation',{action:'geometry-restore-escape',held,heldMs:Date.now()-restoreHeldSince},true);}catch(e){}
   }
   restoreHeldSince=0;
  }
  restoreQueue.sort((a,b)=>b.priority-a.priority);
  const job=restoreQueue.shift();if(!job)return;
  restoreRunning=true;
  job.run().finally(()=>{restoreRunning=false;pumpRestores();});
 }
 function enqueueRestore(id,{geometries,images,compressed},priority){
  const queued=restoreQueue.find(j=>j.id===id);
  if(queued){queued.priority=Math.max(queued.priority,priority);return;}
  if(pending.has(id))return;
  let settle;const p=new Promise(resolve=>{settle=resolve;});
  pending.set(id,p);const _since=Date.now();pendingSince.set(id,_since);if(!oldestPendingSince||_since<oldestPendingSince)oldestPendingSince=_since;
  restoreQueue.push({id,priority,run:async()=>{
   try{
    const result=await reload(id,geometries,images,compressed);
    for(const g of geometries.values())if(!g.attributes.position)throw Error('Missing restored position');
    for(const source of images.values())if(!source.data)throw Error('Missing restored image');
    for(const {source,textures} of compressed.values())if(!source.data||[...textures].some(t=>!t.mipmaps?.length))throw Error('Missing restored compressed image');
    for(const g of geometries.values()){const _e=cold.get(g);if(_e&&cold.delete(g))coldCountAdd(_e.assembly,-1);mergedCold192.delete(g);restoredAt.set(g,Date.now());stats.restored++;}wantedColdDirty=true;
    for(const source of images.values()){const _e=coldImages.get(source);for(const t of _e?.textures||[])t.needsUpdate=true;if(_e&&coldImages.delete(source))coldCountAdd(_e.address.assembly,-1);restoredAt.set(source,Date.now());stats.imagesRestored++;}
    for(const {source,textures} of compressed.values()){const _e=coldImages.get(source);for(const t of textures)t.needsUpdate=true;if(_e&&coldImages.delete(source))coldCountAdd(_e.address.assembly,-1);stats.compressedRestored++;}coldVersion++;
    stats.cacheBytesRead+=result?.cachedBytes||0;if(result?.selective){stats.selectiveRestores++;stats.selectivePayloadBytes+=result.payloadBytes||0;}else stats.fullAssemblyRestores++;if(result?.range){stats.rangeRestores++;stats.rangeChunkReads+=result.range.chunkReads;stats.rangeVerifiedBytes+=result.range.verifiedBytes;stats.rangeRequestedBytes+=result.range.requestedBytes;}
    retryAfter.delete(id);consecutiveFailures.delete(id);lastRestoreError=null;
   }catch(e){
    const n=(consecutiveFailures.get(id)||0)+1;consecutiveFailures.set(id,n);



    retryAfter.set(id,n>=MAX_AUTO_RETRIES?Infinity:Date.now()+3000);
    stats.failures++;lastRestoreError={assembly:id,message:String(e?.message||e).slice(0,300),attempts:n,at:Date.now()};
    console.warn('V60 assembly reload',e.message);
   }finally{pending.delete(id);const _was=pendingSince.get(id);pendingSince.delete(id);if(_was&&_was===oldestPendingSince){oldestPendingSince=0;for(const v of pendingSince.values())if(!oldestPendingSince||v<oldestPendingSince)oldestPendingSince=v;}settle();}
  }});
  pumpRestores();
 }
 function imageUses(o,fn){


  const mat=o.material;if(!mat)return;
  const one=m=>{if(!m)return;for(const k in m){const v=m[k];if(v?.isTexture&&v.source)fn(v.source,v);}
   const u=m.uniforms;if(u)for(const k in u){const v=u[k]?.value;if(v?.isTexture&&v.source)fn(v.source,v);}};
  if(Array.isArray(mat))for(const m of mat)one(m);else one(mat);
 }




 function scan(roots,allowEviction=true,demanded=null,opts={}){
  const coldNodes=new Set();for(const r of roots)walk98(r,o=>coldNodes.add(o));









  const detailNodes=new Set();for(const r of opts.detailRoots||[])walk98(r,o=>detailNodes.add(o));
  const detailAssemblies=opts.detailAssemblies||null;
  const wanted=new Set(),used=new Set(),wantedImages=new Map(),usedImages=new Set(),usedData=new Set(),mipOwners=new Map(),assemblyWantedGeometry=new Set(),assemblyWantedImages=new Set(),mergedWanted192=new Set();
  walk98(scope,o=>{
   const isCold=coldNodes.has(o)||detailNodes.has(o);
   if(o.geometry){const merged192=!!(!opts.restoreMerged&&o.userData?.rigidMerged&&o.geometry.userData?.v60StreamSource?.assembly==='site');if(merged192)mergedWanted192.add(o.geometry);(isCold||merged192?wanted:used).add(o.geometry);if(coldNodes.has(o))assemblyWantedGeometry.add(o.geometry);}
   if(imageEligible.size)imageUses(o,(source,texture)=>{
    if(texture.isCompressedTexture)for(const m of texture.mipmaps||[]){const buf=m.data?.buffer;if(!buf)continue;let owners=mipOwners.get(buf);if(!owners)mipOwners.set(buf,owners=new Set());owners.add(source);}
    if(isCold){if(!wantedImages.has(source))wantedImages.set(source,new Set());wantedImages.get(source).add(texture);if(coldNodes.has(o))assemblyWantedImages.add(source);}
    else{usedImages.add(source);if(source.data)usedData.add(source.data);}
   });
  });
  for(const g of used)wanted.delete(g);
  for(const source of wantedImages.keys())if(usedImages.has(source)||usedData.has(source.data))wantedImages.delete(source);
  lastWantedGeometries=wanted;lastWantedImages=new Set(wantedImages.keys());wantedColdDirty=true;coldVersion++;
  const restores=new Map();
  const bucket=id=>{if(!restores.has(id))restores.set(id,{geometries:new Map(),images:new Map(),compressed:new Map()});return restores.get(id);};







  const wantedDemand=id=>(demanded?.get(id)||0)>=20;
  for(const [g,entry] of cold)if(!wanted.has(g)||(wantedDemand(entry.assembly)&&!mergedCold192.has(g)))bucket(entry.assembly).geometries.set(entry.key,g);
  for(const [source,entry] of coldImages)if(!wantedImages.has(source)||wantedDemand(entry.address.assembly)){const b=bucket(entry.address.assembly);if(entry.address.compressed)b.compressed.set(entry.address.key,{source,textures:entry.textures});else b.images.set(entry.address.key,source);}
  for(const [id,payload] of restores){
   if(retiredAssemblies.has(id))continue;


   if((id==='site'||id==='pad')&&typeof window!=='undefined'&&(window.__anticipateLevel==='pressure'||window.__anticipateLevel==='critical'))continue;
   if(demanded&&!demanded.has(id))continue;
   if((retryAfter.get(id)||0)>Date.now())continue;
   enqueueRestore(id,payload,demanded?(demanded.get(id)||0):1);
  }
  let evictEnqueued=0;
  if(allowEviction)for(const g of wanted){
   const source=g.userData?.v60StreamSource;
   if(!source||!eligible.has(g)||cold.has(g)||pending.has(source.assembly)||Date.now()-(restoredAt.get(g)||0)<30000||!g.attributes?.position||!allowSource(g,source))continue;
   if(detailAssemblies&&!detailAssemblies.has(source.assembly)&&!assemblyWantedGeometry.has(g))continue;
   const merged192=mergedWanted192.has(g);
   if(siteRestartBudget&&source.assembly==='site'&&!mergedWanted192.has(g)&&retainSite(g))continue;
   if(enqueueEvict(g,()=>{
    if(cold.has(g)||pending.has(source.assembly)||!g.attributes?.position)return;
    if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();
    if(!g.boundingBox||!g.boundingSphere||!Number.isFinite(g.boundingSphere.radius))return;
    const arrays=new Set([...Object.values(g.attributes).map(a=>a.array),g.index?.array].filter(Boolean));
    const bytes=[...arrays].reduce((n,a)=>n+a.byteLength,0);
    g.dispose();g.attributes={};g.index=null;
    cold.set(g,source);coldVersion++;coldCountAdd(source.assembly,1);wantedColdDirty=true;stats.evicted++;stats.bytesReleased+=bytes;
    if(merged192&&!mergedCold192.has(g)){mergedCold192.add(g);mergedColdBytes192+=bytes;}
   },()=>lastWantedGeometries.has(g),(()=>{const arrays=new Set([...Object.values(g.attributes||{}).map(a=>a?.array),g.index?.array].filter(Boolean));let n=0;for(const a of arrays)n+=a.byteLength||0;return n;})()))evictEnqueued++;
  }
  if(allowEviction)for(const [source,textures] of wantedImages){
   const address=source.v60StreamSource,data=source.data;
   if(!imageEligible.has(source)||!address||coldImages.has(source)||pending.has(address.assembly)||Date.now()-(restoredAt.get(source)||0)<30000||!data||!Number.isFinite(data.width)||!Number.isFinite(data.height))continue;
   if(detailAssemblies&&!detailAssemblies.has(address.assembly)&&!assemblyWantedImages.has(source))continue;
   if(enqueueEvict(source,()=>{
   if(coldImages.has(source)||pending.has(address.assembly)||!source.data)return;
   if(address.compressed){


    const all=[...textures],first=all[0],mips=first?.mipmaps;
    const layout=window.LunxAssets?.compressedTextureLayout;
    if(!mips?.length||!layout||all.some(t=>layout(t)!==address.layout||t.mipmaps.some((m,i)=>m.data!==mips[i].data)))return;
    const buffers=new Set(mips.map(m=>m.data.buffer));
    if([...buffers].some(b=>mipOwners.get(b)?.size!==1))return;
    const released=[...buffers].reduce((n,b)=>n+b.byteLength,0);
    for(const t of all){t.dispose?.();t.mipmaps=[];t.version=0;}
    source.data=null;coldImages.set(source,{address,textures});coldCountAdd(address.assembly,1);wantedColdDirty=true;coldVersion++;
    stats.compressedEvicted++;stats.compressedBytesReleased+=released;return;
   }


   for(const t of textures){t.dispose?.();t.version=0;}
   source.data=null;coldImages.set(source,{address,textures});coldCountAdd(address.assembly,1);wantedColdDirty=true;coldVersion++;stats.imagesEvicted++;
   stats.imageBytesEstimateReleased+=data.width*data.height*4;
   },()=>lastWantedImages.has(source),address.compressed?(()=>{const mips=[...textures][0]?.mipmaps||[];const buffers=new Set(mips.map(m=>m.data?.buffer).filter(Boolean));let n=0;for(const b of buffers)n+=b.byteLength||0;return n;})():data.width*data.height*4))evictEnqueued++;
  }
  if(evictEnqueued&&evictBudget!==Infinity)recordEvict('enqueue',{added:evictEnqueued});
  pumpEvict();recomputeWantedCold();
 }









 function coldWalk(root,excludeGeometries,excludeImages,excludeWanted){
  const stack=[root];
  while(stack.length){
   const o=stack.pop();if(!o)continue;
   const g=o.geometry;
   if(g&&cold.has(g)&&!mergedCold192.has(g)&&!(excludeWanted&&lastWantedGeometries.has(g))&&!(excludeGeometries&&excludeGeometries.has(g)))return true;
   if(coldImages.size){
    let hit=false;
    imageUses(o,source=>{if(!hit&&coldImages.has(source)&&!(excludeWanted&&lastWantedImages.has(source))&&!(excludeImages&&excludeImages.has(source)))hit=true;});
    if(hit)return true;
   }
   const kids=o.children;if(kids)for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
  return false;
 }
 function coldMemoised(root,slot,excludeGeometries,excludeImages,excludeWanted){
  if(!cold.size&&!coldImages.size)return false;
  if(!root||typeof root!=='object')return coldWalk(root,excludeGeometries,excludeImages,excludeWanted);
  const now=Date.now();let memo=coldMemo.get(root);
  if(memo&&memo.version===coldVersion&&now-memo.at<5000){
   const hit=memo[slot];
   if(hit&&hit.eg===excludeGeometries&&hit.ei===excludeImages&&hit.ew===!!excludeWanted)return hit.result;
  }else memo={version:coldVersion,at:now};
  const result=coldWalk(root,excludeGeometries,excludeImages,excludeWanted);
  memo[slot]={eg:excludeGeometries,ei:excludeImages,ew:!!excludeWanted,result};
  coldMemo.set(root,memo);
  return result;
 }
 function isCold(root,excludeWanted=false){return coldMemoised(root,'isCold',null,null,excludeWanted);}




 function coldIn(root,excludeGeometries=null,excludeImages=null,excludeWanted=false){return coldMemoised(root,'coldIn',excludeGeometries,excludeImages,excludeWanted);}
 function coldByAssembly(){return Object.fromEntries(coldCounts);}
 async function restoreAll(){evictQueue=[];evictHead=0;evictQueued.clear();evictQueuedBytes=0;retiredAssemblies.clear();wantedColdDirty=true;retryAfter.clear();consecutiveFailures.clear();for(let n=0;n<3&&(cold.size||coldImages.size);n++){scan([],false,null,{restoreMerged:true});await Promise.all([...pending.values()]);if(!pending.size&&retryAfter.size)break;}return cold.size===0&&coldImages.size===0;}
 function retireAssemblies(ids){for(const id of ids||[])retiredAssemblies.add(id);wantedColdDirty=true;
   for(let i=restoreQueue.length-1;i>=0;i--)if(retiredAssemblies.has(restoreQueue[i].id)){const j=restoreQueue.splice(i,1)[0];pending.delete(j.id);const _was=pendingSince.get(j.id);pendingSince.delete(j.id);if(_was&&_was===oldestPendingSince){oldestPendingSince=0;for(const v of pendingSince.values())if(!oldestPendingSince||v<oldestPendingSince)oldestPendingSince=v;}}
   return [...retiredAssemblies];}
 return {scan,isCold,coldIn,coldByAssembly,restoreAll,retireAssemblies,clearRetired(){retiredAssemblies.clear();wantedColdDirty=true;},pumpEvict,report:()=>({...stats,siteRestartBytes:restartBytes,mergedCold192:{geometries:mergedCold192.size,bytesReleased:mergedColdBytes192},evictQueued:evictSize(),evictQueuedBytes,evictCancelled,evictErrors,evictBudget:evictBudget===Infinity?null:evictBudget,coldGeometries:cold.size,coldImages:coldImages.size,coldByAssembly:coldByAssembly(),loading:[...pending.keys()],queued:restoreQueue.map(j=>j.id),pendingAgeMs:oldestPendingSince?Date.now()-oldestPendingSince:0,wantedCold:wantedColdDirty?recomputeWantedCold():wantedColdCount,retiredAssemblies:[...retiredAssemblies],lastError:lastRestoreError})};
}
function named(root,name){return find98(root,name);}






function alignFlame(T,stage,flame,visualRoot,baseY,drop){
 if(!stage||!flame||!visualRoot||!T.Box3||!Number.isFinite(baseY))return false;
 try{
  const box=box98(new T.Box3(),visualRoot);
  if(!box||!Number.isFinite(box.min.y+box.max.y))return false;
  const center=box.getCenter(new T.Vector3());



  const base=new T.Vector3(center.x,baseY,center.z);
  if(!Number.isFinite(base.x+base.y+base.z))return false;
  updateWorldMatrix98(stage,true,false);
  const local=worldToLocal98(stage,base.clone());
  if(!Number.isFinite(local.x+local.y+local.z))return false;
  local.y-=drop;
  flame.position.copy(local);
  return true;
 }catch(e){return false;}
}









function freezeStaticPad(root){
 let frozen=0;
 walk98(root,o=>{
  if(o===root||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone)return;
  o.updateMatrix();o.matrixAutoUpdate=false;frozen++;
 });
 return frozen;
}

function freezeRigid(T,root,clips,protectedNodes=[]){
 const stats={frozen:0,clipTargets:0,protected:0,protectedAncestors:0,skipped:0};
 if(!root||!T?.PropertyBinding||typeof root.traverse!=='function')return stats;
 const keep=new Set([root,...protectedNodes.filter(Boolean)]);







 for(const n of protectedNodes.filter(Boolean)){
  let a=n.parent,guard=0;
  while(a&&guard++<1024){if(!keep.has(a)){keep.add(a);stats.protectedAncestors++;}if(a===root)break;a=a.parent;}
 }
 const targets=new Set();
 try{
  for(const clip of clips||[])for(const track of clip.tracks){
   const p=T.PropertyBinding.parseTrackName(track.name),node=T.PropertyBinding.findNode(root,p.nodeName);
   if(node)targets.add(node);
  }
 }catch(e){return stats;}
 const excluded=new Set();
 walk98(root,o=>{
  if(/^V60_return_(effects|original_geometry_fragments|detached_module)$/.test(o.name||''))walk98(o,n=>excluded.add(n));
 });
 walk98(root,o=>{
  if(keep.has(o)){stats.protected++;return;}
  if(targets.has(o)){stats.clipTargets++;return;}
  if(excluded.has(o)||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone){stats.skipped++;return;}
  o.updateMatrix();o.matrixAutoUpdate=false;stats.frozen++;
 });
 return stats;
}
function batchEligible(o){
 const g=o.geometry,m=o.material;
 if(!g||!m||Array.isArray(m)||!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.children.length||o.morphTargetInfluences||Object.keys(g.morphAttributes||{}).length)return false;
 if(m.transparent||m.transmission>0||m.alphaTest>0||m.isShaderMaterial||m.isRawShaderMaterial||o.customDepthMaterial||o.customDistanceMaterial)return false;
 if(o.onBeforeRender!==undefined&&o.onBeforeRender!==Object.getPrototypeOf(o).onBeforeRender||o.onAfterRender!==undefined&&o.onAfterRender!==Object.getPrototypeOf(o).onAfterRender)return false;
 const count=g.index?.count??g.attributes.position?.count??0,range=g.drawRange;
 if(!count||count%3!==0||range&&(range.start!==0||range.count<count))return false;
 if(g.groups?.length&&(g.groups.length!==1||g.groups[0].start!==0||g.groups[0].count!==count))return false;
 return true;
}







function tagRigidBatch(mesh,items,kind,merged192=false){
 mesh.userData=mesh.userData||{};mesh.userData.rigidBatch={instances:items.length};
 if(kind)mesh.userData.siteKind=kind;



 for(const {o} of items){o.userData=o.userData||{};o.userData.rigidBatched=true;if(merged192)o.userData.rigidMerged=true;o.visible=false;}
}
function rigidKindStats(stats,kind,instances){
 const k=kind||'other',s=stats.byKind[k]||(stats.byKind[k]={batches:0,instances:0,savedDraws:0});
 s.batches++;s.instances+=instances;s.savedDraws+=instances-1;
}










function materialSignature(m){
 if(!m||m.isShaderMaterial||m.isRawShaderMaterial||m.uniforms)return null;
 if(m.onBeforeCompile&&m.onBeforeCompile!==Object.getPrototypeOf(m).onBeforeCompile)return null;
 const parts=[m.type];
 for(const k of Object.keys(m).sort()){
  if(['uuid','name','userData','version','_listeners'].includes(k))continue;
  const v=m[k];
  if(v==null||typeof v==='number'||typeof v==='boolean'||typeof v==='string')parts.push(k+'='+v);
  else if(v.isTexture)parts.push(k+'=tex:'+v.uuid);
  else if(v.isColor)parts.push(k+'=col:'+v.r+','+v.g+','+v.b);
  else if(v.isVector2||v.isVector3||v.isVector4)parts.push(k+'=vec:'+v.toArray().join(','));
  else if(k==='defines')parts.push(k+'='+JSON.stringify(v));
  else return null;
 }
 return parts.join('|');
}
function dedupeMaterials(T,root,clips,allow=()=>true){
 const stats={materials:0,canonical:0,deduped:0};
 const targets=new Set();
 try{for(const clip of clips||[])for(const track of clip.tracks){
  const parsed=T.PropertyBinding.parseTrackName(track.name),node=T.PropertyBinding.findNode(root,parsed.nodeName);
  if(node)targets.add(node);
 }}catch(e){return stats;}
 const canonical=new Map();
 walk98(root,o=>{
  if(!allow(o)||targets.has(o)||!o.isMesh||Array.isArray(o.material)||!o.material)return;
  const sig=materialSignature(o.material);if(!sig)return;
  stats.materials++;
  const existing=canonical.get(sig);
  if(existing&&existing!==o.material){o.material=existing;stats.deduped++;}
  else if(!existing){canonical.set(sig,o.material);stats.canonical++;}
 });
 return stats;
}
function batchRigid(T,root,clips,protectedNodes=[],allow=()=>true,classify=null){




 const stats={batches:0,instances:0,savedDraws:0,byKind:{},eligibleLeaves:0,groups:0,unbatchedLeaves:0,pairBatches:0};
 if(!T.InstancedMesh||!T.PropertyBinding||!T.Matrix4||typeof root.updateWorldMatrix!=='function')return stats;
 const anchors=new Set([root,...root.children,...protectedNodes.filter(Boolean)]);
 const targets=new Set();
 try{for(const clip of clips)for(const track of clip.tracks){
  const p=T.PropertyBinding.parseTrackName(track.name),node=T.PropertyBinding.findNode(root,p.nodeName);
  if(!node)continue;
  if(p.objectName||!['position','quaternion','scale','rotation','visible','morphTargetInfluences'].includes(p.propertyName)){targets.add(node);anchors.add(node);continue;}
  targets.add(node);anchors.add(node);
 }}catch(e){return stats;}
 updateWorldMatrix98(root,true,true);
 const sets=new Map();
 walk98(root,o=>{
  if(!allow(o)||!batchEligible(o)||targets.has(o)||!o.visible)return;
  let p=null,_badAnc=false;ancestors98(o.parent,function(q){if(anchors.has(q)){p=q;return false;}if(!q.visible){_badAnc=true;return false;}});
  if(_badAnc||!p||!p.visible)return;
  const matrix=new T.Matrix4().copy(p.matrixWorld);
  if(Math.abs(matrix.determinant())<1e-12)return;
  matrix.invert().multiply(o.matrixWorld);
  if(!(matrix.determinant()>0)||!matrix.elements.every(Number.isFinite))return;


  const cell=[matrix.elements[12],matrix.elements[13],matrix.elements[14]].map(v=>Math.floor(v/64)).join(',');
  const kind=classify?classify(o)||null:null;
  const k=[p.uuid,o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask,cell,kind||''].join(':');
  if(!sets.has(k))sets.set(k,{p,items:[],kind});sets.get(k).items.push({o,matrix});stats.eligibleLeaves++;
 });
 stats.groups=sets.size;
 for(const {p,items,kind} of sets.values()){

  if(items.length<2||(items.length===2&&(items[0].o.geometry.attributes.position?.count||0)>8192)){stats.unbatchedLeaves+=items.length;continue;}
  let mesh;
  try{
   const sample=items[0].o;
   mesh=new T.InstancedMesh(sample.geometry,sample.material,items.length);
   mesh.name='V60 rigid batch';mesh.castShadow=sample.castShadow;mesh.receiveShadow=sample.receiveShadow;mesh.renderOrder=sample.renderOrder;mesh.layers.mask=sample.layers.mask;
   items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;
   mesh.computeBoundingSphere?.();mesh.frustumCulled=!!mesh.boundingSphere&&Number.isFinite(mesh.boundingSphere.radius);
   p.add(mesh);tagRigidBatch(mesh,items,kind);
   stats.batches++;stats.instances+=items.length;stats.savedDraws+=items.length-1;if(items.length===2)stats.pairBatches++;rigidKindStats(stats,kind,items.length);
  }catch(e){stats.unbatchedLeaves+=items.length;if(mesh){mesh.removeFromParent();mesh.dispose?.();}console.warn('V60 batch skipped',e);}
 }
 return stats;
}





async function mergeRigid(T,root,clips,protectedNodes=[],allow=()=>true,maxBytes=Infinity,classify=null,cellSize=10){


 const stats={batches:0,instances:0,savedDraws:0,mergedBytes:0,byKind:{},eligibleLeaves:0,groups:0,unbatchedLeaves:0,skippedCapChunks:0,skippedCapSavedDraws:0};
 if(!T.PropertyBinding||!T.Matrix4||!T.Mesh||!T.BufferGeometry)return stats;
 const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
 const anchors=new Set([root,...root.children,...protectedNodes.filter(Boolean)]),targets=new Set();
 for(const clip of clips)for(const tr of clip.tracks){
  try{const p=T.PropertyBinding.parseTrackName(tr.name),node=T.PropertyBinding.findNode(root,p.nodeName);if(node){anchors.add(node);targets.add(node);}}catch(e){return stats;}
 }
 updateWorldMatrix98(root,true,true);
 const sets=new Map();
 walk98(root,o=>{
  const g=o.geometry,m=o.material;
  if(!allow(o)||!batchEligible(o)||targets.has(o)||!o.visible)return;
  if(!g.attributes.position||g.attributes.position.count>60000||Object.values(g.attributes).some(a=>a.isInterleavedBufferAttribute)||['position','normal','tangent'].some(k=>g.attributes[k]&&(g.attributes[k].normalized||!(g.attributes[k].array instanceof Float32Array))))return;
  let p=null,_badAnc=false;ancestors98(o.parent,function(q){if(anchors.has(q)){p=q;return false;}if(!q.visible){_badAnc=true;return false;}});if(_badAnc||!p||!p.visible)return;
  const matrix=new T.Matrix4().copy(p.matrixWorld);if(Math.abs(matrix.determinant())<1e-12)return;
  matrix.invert().multiply(o.matrixWorld);if(!(matrix.determinant()>0)||!matrix.elements.every(Number.isFinite))return;
  const schema=Object.keys(g.attributes).sort().map(k=>{const a=g.attributes[k];return [k,a.itemSize,a.normalized,a.array.constructor.name].join('/');}).join(',');
  const center=new T.Vector3().setFromMatrixPosition(matrix);
  const cell=[center.x,center.y,center.z].map(v=>Math.floor(v/cellSize)).join(',');
  const kind=classify?classify(o)||null:null;
  const k=[p.uuid,m.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask,!!g.index,schema,cell,kind||''].join(':');
  if(!sets.has(k))sets.set(k,{p,items:[],kind});sets.get(k).items.push({o,matrix});stats.eligibleLeaves++;
 });
 stats.groups=sets.size;

 const planned=[];
 for(const {p,items,kind} of sets.values()){
  const chunks=[];
  for(let i=0;i<items.length;){
   let end=i,n=0;while(end<items.length&&n+items[end].o.geometry.attributes.position.count<=120000){n+=items[end++].o.geometry.attributes.position.count;}if(end===i)end++;
   chunks.push(items.slice(i,end));i=end;
  }
  const last=chunks[chunks.length-1],prev=chunks[chunks.length-2];
  if(last&&prev&&last.length<3){
   while(last.length<3&&prev.length>3){
    const moved=prev[prev.length-1];
    const verts=last.reduce((s,{o})=>s+o.geometry.attributes.position.count,0)+moved.o.geometry.attributes.position.count;
    if(verts>120000)break;
    last.unshift(prev.pop());
   }
  }
  for(const group of chunks){
   if(group.length<3){stats.unbatchedLeaves+=group.length;continue;}
   const bytes=group.reduce((sum,{o})=>sum+Object.values(o.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(o.geometry.index?.count||0)*4,0);
   planned.push({p,group,kind,bytes,saved:group.length-1});
  }
 }







 const simulate=order=>{let spent=0,saved=0;const chosen=new Set();
  for(const c of order)if(spent+c.bytes<=maxBytes){spent+=c.bytes;saved+=c.saved;chosen.add(c);}
  return {spent,saved,chosen};};
 const byEfficiency=simulate([...planned].sort((a,b)=>(b.saved/Math.max(b.bytes,1))-(a.saved/Math.max(a.bytes,1))||b.saved-a.saved));
 const bySize=simulate([...planned].sort((a,b)=>b.saved-a.saved||a.bytes-b.bytes));
 const plan=byEfficiency.saved>bySize.saved||(byEfficiency.saved===bySize.saved&&byEfficiency.spent<=bySize.spent)?byEfficiency:bySize;
 for(const chunk of planned)if(!plan.chosen.has(chunk)){stats.skippedCapChunks++;stats.skippedCapSavedDraws+=chunk.saved;stats.unbatchedLeaves+=chunk.group.length;}
 for(const chunk of planned){
   if(!plan.chosen.has(chunk))continue;
   const {p,group,kind,bytes}=chunk;
   let g,mesh;const copies=[];
   try{
    for(const {o,matrix} of group){const copy=o.geometry.clone();copy.applyMatrix4(matrix);copies.push(copy);}
    g=mergeGeometries(copies,false);if(!g)continue;
    const box=new T.Box3().setFromBufferAttribute(g.attributes.position);g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const o=group[0].o;mesh=new T.Mesh(g,o.material);mesh.name='V60 spatial rigid batch';mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;mesh.renderOrder=o.renderOrder;mesh.layers.mask=o.layers.mask;mesh.frustumCulled=true;
    p.add(mesh);tagRigidBatch(mesh,group,kind,true);
    stats.batches++;stats.instances+=group.length;stats.savedDraws+=group.length-1;stats.mergedBytes+=bytes;rigidKindStats(stats,kind,group.length);
   }catch(e){stats.unbatchedLeaves+=group.length;if(mesh)mesh.removeFromParent();if(g)g.dispose();console.warn('V60 merge skipped',e);}finally{copies.forEach(c=>c.dispose());}
 }
 return stats;
}


const transmissionAuthored=new WeakMap();
function applyTransmissionGate(root,allowed){
 const seen=new Set();let changed=0;
 walk98(root,o=>{
  for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
   if(!m||seen.has(m))continue;seen.add(m);
   let authored=transmissionAuthored.get(m);
   if(!authored){
    if(!(m.transmission>0))continue;
    authored={transmission:m.transmission,transparent:!!m.transparent,opacity:m.opacity,depthWrite:m.depthWrite!==false};
    transmissionAuthored.set(m,authored);
   }
   const want=allowed?authored:{transmission:0,transparent:true,opacity:authored.transparent?authored.opacity:.55,depthWrite:false};
   if(m.transmission!==want.transmission||!!m.transparent!==want.transparent||m.opacity!==want.opacity||(m.depthWrite!==false)!==want.depthWrite){
    m.transmission=want.transmission;m.transparent=want.transparent;m.opacity=want.opacity;m.depthWrite=want.depthWrite;m.needsUpdate=true;changed++;
   }
  }
 });
 let materials=0;for(const m of seen)if(transmissionAuthored.has(m))materials++;
 return {materials,changed,allowed:!!allowed};
}




function createSurfaceLightBudget276(T,root,lights,scope=root){
 const spare=[];
 const target=Math.min(6,lights.length);
 for(let i=0;i<target;i++){
  const slot=new T.PointLight(0xffffff,0,1,2);
  slot.name='Surface light reserve '+i;
  slot.visible=false;
  root.add(slot);spare.push(slot);
 }
 return function balance(){
  let active=0;
  for(const lamp of lights){
   if(!lamp.visible||!(lamp.layers.mask&1))continue;
   let p=lamp.parent,depth=0;
   while(p&&p!==scope&&p.visible&&depth++<128)p=p.parent;
   if(p===scope)active++;
  }
  for(let i=0;i<spare.length;i++)spare[i].visible=i<target-active;
  return Math.max(0,target-active);
 };
}
window.LunxModel={createSurfaceLightBudget276,freezeStaticPad,freezeRigid,batchEligible,applyTransmissionGate,createGeometryResidency,createColdResourceManager,dedupeMaterials,materialSignature,createPoseCache,landingExhaustEngine,physicalReturnSnapshot,coldPoseKey220,clipFractions,boosterPitchAngle,createStage2Separation,stage2SeparationDist,splashRadius,splashState,applyCanopyCount204,disposeLegacy,MISSION_CLIPS,batchRigid,mergeRigid,walkStats98};



function widenFoundations(T,root,L,parent){
 const platform=named(root,'Launch_platform'),tower=named(root,'Launch_tower');
 if(!platform||!tower||!T.Box3||!T.BoxGeometry)return null;
 updateMatrixWorld98(root,true);
 const pb=box98(new T.Box3(),platform),tb=new T.Box3(),limit=root.position.y+8;
 walk98(tower,o=>{if(!o.isMesh||!o.geometry)return;const b=box98(new T.Box3(),o);if(!b.isEmpty()&&b.max.y<=limit&&b.min.y>=root.position.y-1)tb.union(b);});
 if(tb.isEmpty())return null;
 let mat;walk98(platform,o=>{if(!mat&&o.isMesh&&o.material?.isMeshStandardMaterial&&/concrete/i.test(o.material.name))mat=o.material;});
 mat=mat||new T.MeshStandardMaterial({color:0x777b7e,roughness:.93,metalness:0});
 const make=(name,b,f,y,h)=>{
  const size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
  const m=new T.Mesh(new T.BoxGeometry(size.x*f,h,size.z*f),mat);m.name=name;m.position.copy(worldToLocal98(parent,new T.Vector3(center.x,y+h/2,center.z)));m.receiveShadow=true;m.castShadow=true;parent.add(m);
  return {mesh:m,before:[size.x,size.z],after:[size.x*f,size.z*f],factor:f};
 };
 const p=make('V60 widened launch foundation',pb,1.2,L.padDeckY+.015,.38);
 const t=make('V60 widened tower lower foundation',tb,1.2,L.padDeckY+.395,.30);
 L.widenedFoundations=[p.mesh,t.mesh];return {platform:{before:p.before,after:p.after,factor:p.factor},tower:{before:t.before,after:t.after,factor:t.factor}};
}
function alignLandingZone(T,L,lz){
 if(!lz)return null;
 updateWorldMatrix98(lz,true,true);const b=box98(new T.Box3(),lz),center=b.getCenter(new T.Vector3());
 const y=(L.siteGrade?.cap??(L.lzPos.y-.35))+.04;
 const from=worldToLocal98(lz.parent,center.clone()),to=worldToLocal98(lz.parent,new T.Vector3(L.lzPos.x,center.y+y-b.min.y,L.lzPos.z));
 lz.position.add(to.sub(from));updateMatrixWorld98(lz,true);
 const after=box98(new T.Box3(),lz),c=after.getCenter(new T.Vector3());
 L.lzPos.y=after.max.y;L.landingVisual=lz;return {center:c.toArray(),bottom:after.min.y,deck:after.max.y};
}














function budgetDestinationLights205(rootNode){
 const authored=[];let plasma=null;
 walkVisible98(rootNode,o=>{
  if(!o.isPointLight)return;
  if(o.name==='V60_return_plasma_light')plasma=o;else authored.push(o);
 });
 authored.sort((a,b)=>((b.intensity||0)-(a.intensity||0))||String(a.name||'').localeCompare(String(b.name||'')));
 const kept=authored.slice(0,6),culled=authored.slice(6);
 const assert=()=>{
  for(const o of kept)if(!o.visible)o.visible=true;
  for(const o of culled)if(o.visible)o.visible=false;
  if(plasma&&!plasma.visible)plasma.visible=true;
 };
 assert();
 return {total:authored.length+(plasma?1:0),visible:kept.length+(plasma?1:0),
  budget:6,culled:culled.length,plasma:!!plasma,assert};
}




window.LunxModel.loadPhysicalReturn=async function(T,variant=window.LunxAssets.DRAGON_SOURCE.canonical,progress){
 const policy=window.LunxAssets.DRAGON_SOURCE;
 if(variant!==policy.canonical&&variant!==policy.master&&variant!==policy.isolated)throw Error('Clean Crew Dragon requires the original geometry-preserving V60 source');
 const file=await window.LunxAssets.readParts(variant,progress),gltf=await window.LunxAssets.load(file,T);
 const model=gltf.scene,upper=named(model,'V26_Upper_stack_visual_ROOT');
 const clip=gltf.animations.find(c=>c.name==='V26_Parachute_compartment_and_deployment');
 if(!upper||!clip)throw Error('Original V60 return assembly or parachute clip missing');
 const group=new T.Group();group.name='Original V60 physical return';group.add(model);

 ancestors98(upper,function(n){if(n===model)return false;if(n.parent)for(const sibling of n.parent.children)if(sibling!==n)sibling.visible=false;});
 const stage2=upper.children.find(o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'));if(stage2)stage2.visible=false;
 updateMatrixWorld98(group,true);
 const finishReport=window.UniverseVehicleDetail?.apply(T,null,upper,stage2,{dragonOnly:true});
 if(!finishReport?.assemblies?.dragon?.meshes)throw Error('Original Dragon exterior finish unavailable');

 const cabinHeroReport=window.UniverseCabinHero?.apply(T,upper)||null;
 const visual=window.UniverseReturnVisual?.attach(T,upper);if(!visual)throw Error('Original capsule section unavailable');
 const lightBudget=budgetDestinationLights205(model);
 const mixer=new T.AnimationMixer(model),action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;
 const initial=model.position.clone(),center=new T.Vector3();
 let poseKey=null;
 function pose(state){
  lightBudget.assert();
  const snapshot=physicalReturnSnapshot(state);if(!snapshot)return null;
  const fraction=clipFractions({returnSnap:snapshot})[clip.name],clean=!snapshot.failure&&!snapshot.stain&&!snapshot.glow&&fraction===0&&!(visual.glowValue?.()>.01);


  const coldKey=clean?coldPoseKey220(snapshot):null;
  if(coldKey&&poseKey===coldKey)return {...visual.report(),variant,clip:clip.name,clipFraction:0,drogueFraction:0,mainFraction:0};
  poseKey=coldKey;
  action.time=window.UniverseRecovery?0:fraction*clip.duration;mixer.update(0);applyCanopyCount204(upper,snapshot);
  model.position.copy(initial);updateWorldMatrix98(group,true,true);visual.set(snapshot);
  localToWorld98(visual.body,center.copy(visual.capsuleCenter));worldToLocal98(group,center);model.position.sub(center);updateWorldMatrix98(group,true,true);
  return {...visual.report(),variant,clip:clip.name,clipFraction:fraction,drogueFraction:snapshot.drogueFraction,mainFraction:snapshot.mainFraction,heatWm2:snapshot.heatWm2,speedRel:snapshot.speedRel,temperatureK:snapshot.temperatureK};
 }






 const frozenTransforms=freezeRigid(T,model,[clip],[upper]);
 group.userData.vehicleIdentity='LUNX-Crew-Dragon-V60';group.userData.assetVariant=variant;group.userData.landingKit=false;

 const cabinCamera=find98(upper,'V33_Cabin_camera')||gltf.cameras.find(c=>/V33.*cabin/i.test(c.name));
 group.visible=false;return {group,pose,draco:visual.draco,variant,finishReport,cabinHeroReport,lightBudget,frozenTransforms,cabinCamera:cabinCamera?.isPerspectiveCamera?cabinCamera:null,updateCockpit:data=>window.UniverseCabinHero?.updateTelemetry(upper,data),cockpitReport:()=>window.UniverseCabinHero?.telemetryReport(upper)};
};




window.LunxModel.loadDragonX=async function(T,variant=window.LunxAssets.DRAGON_SOURCE.isolated,progress){
 const file=await window.LunxAssets.readParts(variant,progress),gltf=await window.LunxAssets.load(file,T);
 const model=gltf.scene,upper=named(model,'V26_Upper_stack_visual_ROOT');
 if(!upper)throw Error('Original V60 upper assembly missing');
 const group=new T.Group();group.name='LUNX Dragon X V61';group.add(model);
 ancestors98(upper,function(n){if(n===model)return false;if(n.parent)for(const sibling of n.parent.children)if(sibling!==n)sibling.visible=false;});
 const stage2=upper.children.find(o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'));if(stage2)stage2.visible=false;
 updateMatrixWorld98(group,true);
 const section=window.UniverseVehicleDetail?.dragonSection(T,upper);
 if(!section||section.source==='visual midpoint fallback')throw Error('V60 capsule interface not verified');
 const {root:body,inv,center,y,bounds,frame}=section;
 const base=new T.Vector3(center.x,y,center.z).applyMatrix4(frame),axis=new T.Vector3(0,1,0).transformDirection(frame);
 if(axis.y<.98)throw Error('V60 capsule not upright');
 const diameter=Math.min(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z),scale=new T.Vector3().setFromMatrixScale(frame);


 const envelopeRadius=diameter*Math.min(scale.x,scale.z)*.5,shellRadii=[],point=new T.Vector3();
 walk98(body,o=>{
  if(!o.isMesh||!/Dragon_outer_surface_A_panel/i.test(o.name)||!o.geometry?.attributes?.position)return;
  const pos=o.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
   const h=point.y-base.y;
   if(h>=-.12&&h<=.95)shellRadii.push(Math.hypot(point.x-base.x,point.z-base.z));
  }
 });
 shellRadii.sort((a,b)=>a-b);
 const sampledRadius=shellRadii.length>=24?shellRadii[Math.floor((shellRadii.length-1)*.97)]:null;
 const radius=sampledRadius!==null&&sampledRadius>=1&&sampledRadius<=envelopeRadius?sampledRadius:envelopeRadius;
 const module=window.UniverseDescentVisual.makeDragonXModule(T,radius);
 const capsuleShield=window.UniverseVehicleDetail.ensureCapsuleShield(T,section);updateMatrixWorld98(group,true);
 const keep=new Set();let clipped=0,hidden=0,cabin=0,exterior=0,refinished=0,originalShieldMeshes=0;


 walk98(body,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position)return;keep.add(o);
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const matrix=inv.clone().multiply(o.matrixWorld),b=o.geometry.boundingBox.clone().applyMatrix4(matrix);
  const shield=/heat.?shield|ablator|pica/i.test(o.name);if(shield&&o.visible)originalShieldMeshes++;
  if(!shield&&!/parachute/i.test(o.name)&&(b.max.y<y-.025||/solar|trunk/i.test(o.name))){o.visible=false;hidden++;return;}
  if(!shield&&!/parachute/i.test(o.name)&&b.min.y<y-.02&&b.max.y>y+.02&&!Array.isArray(o.material)&&!o.isSkinnedMesh){
   const c=window.UniverseReturnVisual.clipVisualGeometry(T,o.geometry,matrix,y-.008);
   if(c){if(c.hidden){o.visible=false;hidden++;return;}if(c.geometry!==o.geometry){o.geometry=c.geometry;clipped++;}}
  }
  if(o.visible){exterior++;o.castShadow=true;o.receiveShadow=true;}
 });
 walk98(upper,o=>{
  if(!o.isMesh)return;
  let names=[];ancestors98(o,function(n){if(n===upper)return false;names.push(n.name);});const path=names.join('/');
  if(/DragonCabin_Interior/i.test(path)){cabin++;return;}
  if(keep.has(o))return;
  if(/trunk|crew_adapter_join|V13_visual_junction_trim|solar/i.test(path)){o.visible=false;hidden++;}
 });
 if(!exterior||!cabin)throw Error('Original V60 exterior or cabin geometry unavailable');
 model.position.add(new T.Vector3(-base.x,module.baseY-base.y,-base.z));group.add(module.group);updateMatrixWorld98(group,true);
 const clips=gltf.animations.filter(c=>/V26_Dragon_(?:nose_cone_open|hatch_open_close)|V26_Parachute_compartment_and_deployment/.test(c.name));
 const mixer=new T.AnimationMixer(model),actions=new Map();
 for(const c of clips){const a=mixer.clipAction(c);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();a.paused=true;a.time=0;actions.set(c.name,a);}mixer.update(0);








 const frozenTransforms=freezeRigid(T,model,clips,[upper]);
 function pose(l,profile,stopped=false){
  lightBudget.assert();
  module.group.visible=true;const report=module.pose(l,profile,stopped);
  return {...report,vehicle:'LUNX Dragon X V61',sourceVariant:variant,originalExteriorMeshes:exterior,originalCabinMeshes:cabin,refinishedMaterials:refinished,retainedOriginalShieldMeshes:originalShieldMeshes,capsuleShield,clippedTrunkMeshes:clipped,hiddenTrunkMeshes:hidden,capsuleRadiusM:radius,originalEnvelopeRadiusM:envelopeRadius,interfaceShellSamples:shellRadii.length,interfaceShellRadiusM:sampledRadius,interfaceSource:section.source,originalClipNames:[...actions.keys()]};
 }
 function returnPose(state){
  lightBudget.assert();
  const r=state.returnVehicle,snap=physicalReturnSnapshot(state);if(!r||!snap)return null;
  module.group.visible=!!r.kitAttached;
  const action=actions.get('V26_Parachute_compartment_and_deployment');
  const fraction=clipFractions({returnSnap:snap})['V26_Parachute_compartment_and_deployment'];
  if(action){action.time=window.UniverseRecovery?0:fraction*action.getClip().duration;mixer.update(0);}applyCanopyCount204(upper,snap);
  const report=module.pose({id:'earth',legFraction:0,thrustN:0,tps:r.kitThermal||{portFraction:0,engineInhibited:true}},{thrustN:1},true);
  return {...report,vehicle:r.kitAttached?'LUNX Dragon X V61 attached recovery':'LUNX Dragon clean capsule',kitAttached:!!r.kitAttached,clipFraction:fraction,drogueFraction:snap.drogueFraction,mainFraction:snap.mainFraction,massKg:r.massKg,shieldRemaining:r.shieldRemaining};
 }
 async function exportGLB(){


  const {GLTFExporter}=await import('./lib/three-r180/examples/jsm/exporters/GLTFExporter.js');
  const saved={visible:group.visible,position:group.position.clone(),quaternion:group.quaternion.clone(),scale:group.scale.clone()};
  group.visible=true;group.position.set(0,0,0);group.quaternion.identity();group.scale.setScalar(1);
  const legClip=module.makeLegClip(),shieldClip=module.makeShieldClip();updateMatrixWorld98(group,true);
  let decodeRenderer=null,decodeGeometry=null,decodeMaterial=null,decodeScene=null,decodeCamera=null;
  const decoded=new Map(),dataMaps=new Map(),restoredMaps=[];
  try{



   walk98(group,o=>{if(!o.isMesh)return;for(const m of (Array.isArray(o.material)?o.material:[o.material])){
    if(!m)continue;for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap']){
     const t=m[key],im=t?.image;if(!t?.isDataTexture||!im?.data||!(im.data instanceof Uint8Array||im.data instanceof Uint8ClampedArray)||im.data.length!==im.width*im.height*4)continue;
     let c=dataMaps.get(t);if(!c){const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.data),im.width,im.height),0,0);c=new T.CanvasTexture(cv);c.name=t.name;c.colorSpace=t.colorSpace;c.flipY=t.flipY;c.wrapS=t.wrapS;c.wrapT=t.wrapT;c.minFilter=t.minFilter;c.magFilter=t.magFilter;c.offset.copy(t.offset);c.repeat.copy(t.repeat);c.rotation=t.rotation;c.center.copy(t.center);c.channel=t.channel;c.userData={...t.userData,mimeType:'image/png'};dataMaps.set(t,c);}
     restoredMaps.push({m,key,t});m[key]=c;
    }
   }});
   const exporter=new GLTFExporter();



   if(window.UniverseGPU){
    const utils=await import('./lib/three-r180/examples/jsm/utils/WebGPUTextureUtils.js');exporter.setTextureUtils(utils);
   }else{
    exporter.setTextureUtils({decompress(texture,maxTextureSize=2048){
     if(decoded.has(texture))return decoded.get(texture);
     if(!decodeRenderer){
      decodeRenderer=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true});
      decodeRenderer.setPixelRatio(1);decodeRenderer.toneMapping=T.NoToneMapping;
      decodeGeometry=new T.PlaneGeometry(2,2);
      decodeMaterial=new T.ShaderMaterial({uniforms:{blitTexture:{value:null},encodeSRGB:{value:0}},vertexShader:'varying vec2 uvDecode;void main(){uvDecode=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D blitTexture;uniform float encodeSRGB;varying vec2 uvDecode;void main(){vec4 c=texture2D(blitTexture,uvDecode);gl_FragColor=encodeSRGB>0.5?sRGBTransferOETF(c):c;}',depthTest:false,depthWrite:false,toneMapped:false});
      decodeScene=new T.Scene();const quad=new T.Mesh(decodeGeometry,decodeMaterial);quad.frustumCulled=false;decodeScene.add(quad);decodeCamera=new T.Camera();
     }
     const w=Math.min(texture.image.width,maxTextureSize),h=Math.min(texture.image.height,maxTextureSize);
     decodeRenderer.setSize(w,h,false);decodeMaterial.uniforms.blitTexture.value=texture;decodeMaterial.uniforms.encodeSRGB.value=texture.colorSpace===T.SRGBColorSpace?1:0;decodeRenderer.clear();decodeRenderer.render(decodeScene,decodeCamera);
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(decodeRenderer.domElement,0,0,w,h);
     const result=new T.CanvasTexture(canvas);result.name=texture.name;result.colorSpace=texture.colorSpace;result.wrapS=texture.wrapS;result.wrapT=texture.wrapT;result.minFilter=texture.minFilter;result.magFilter=texture.magFilter;result.userData={...texture.userData,mimeType:'image/png'};
     decoded.set(texture,result);return result;
    }});
   }
   return await exporter.parseAsync(group,{binary:true,onlyVisible:true,trs:true,animations:[...clips,legClip,shieldClip],maxTextureSize:2048});
  }
  finally{for(const {m,key,t} of restoredMaps)m[key]=t;for(const t of dataMaps.values())t.dispose();for(const t of decoded.values())t.dispose();decodeGeometry?.dispose();decodeMaterial?.dispose();if(decodeRenderer){decodeRenderer.dispose();decodeRenderer.forceContextLoss();}group.visible=saved.visible;group.position.copy(saved.position);group.quaternion.copy(saved.quaternion);group.scale.copy(saved.scale);updateMatrixWorld98(group,true);}
 }
 const lightBudget=budgetDestinationLights205(group);
 group.visible=false;return {group,pose,returnPose,variant,vehicle:'dragon-x',module,original:model,clips:[...actions.keys()],lightBudget,frozenTransforms,exportGLB};
};
window.loadLunxAsset=async function(T,L,parent,file){
 if(L.model)throw Error('Reload before replacing imported asset');



 const stage=async label=>{try{window.UniverseLaunchProgress?.({label,detail:'Binding original materials, animations and physics.'});}catch(e){}await new Promise(r=>typeof setTimeout==='function'?setTimeout(r,0):r());};
 const gltf=file.parsedGLTF||await window.LunxAssets.load(file,T);
 const root=gltf.scene;const booster=named(root,'V26_Booster_visual_ROOT'),upper=named(root,'V26_Upper_stack_visual_ROOT');if(!booster||!upper)throw Error('Expected LUNX V26+ assembly');
 let towerMeshes=0,vehicleMeshes=0;walk98(root,o=>{if(o.isMesh){vehicleMeshes++;ancestors98(o,function(p){if(/tower|strongback|crew.?access/i.test(p.name)){towerMeshes++;return false;}});}});
 if(!towerMeshes||!vehicleMeshes||!gltf.animations?.length)throw Error('Original tower, vehicle or animation assembly missing');
 const originalResources={geometries:new Set(),materials:new Set(),textures:new Set()};walk98(root,o=>collectResources(o,originalResources));
 L.lunxRoot=root;root.visible=false;L.originalAssembly={towerMeshes,vehicleMeshes,clips:gltf.animations.length,partitioned:!!gltf.partitioned,ownedNodes:gltf.ownerCount||null};

 const baseY=L.padDeckY ?? (L.padPos.y-1.4);root.position.set(L.padPos.x-14,baseY+.24,L.padPos.z);parent.add(root);L.padPos.y=root.position.y+4.008;L.falcon.position.copy(L.padPos);updateMatrixWorld98(parent,true);
 const lz=named(root,'V26_Landing_zone_visual_ASSEMBLY');
 if(lz&&L.siteGrade&&T.BoxGeometry)L.landingReport=alignLandingZone(T,L,lz);else if(lz){const lp=worldToLocal98(lz.parent,L.lzPos.clone());lz.position.copy(lp);lz.position.y+=.25;}
 if(L.siteGrade)L.foundationReport=widenFoundations(T,root,L,parent);
 L.lunxRoot=root;root.userData.foundationY=root.position.y;








 const tier=typeof location!=='undefined'?new URLSearchParams(location.search):null;const mobile=tier?.get('launchqa')==='1'&&tier?.get('v60')==='mobile';
 const productionMobile=!!(tier&&!tier.has('launchqa')&&window.UniverseRuntime?.mobile  );
 const productionConstrained=productionMobile||!!(tier&&!tier.has('launchqa')&&window.UniverseRuntime?.constrained);
 const gateQuality=window.UniverseRuntime?.effects();
 L.transmissionGate=applyTransmissionGate(root,mobile?false:gateQuality?gateQuality.transmission!==false:!productionMobile);
 await stage('Preparing flight systems · vehicle detail');
 const stage2Visual=upper.children.find(o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'));const s2Sep=createStage2Separation(stage2Visual);  const detailReport=window.UniverseVehicleDetail?.apply(T,booster,upper,stage2Visual)||null;const cabinHeroReport=window.UniverseCabinHero?.apply(T,upper)||null;const batchStats=file.size<250*1024*1024&&typeof location!=='undefined'&&(new URLSearchParams(location.search).get('v60batch')==='1'||(mobile&&new URLSearchParams(location.search).get('v60batch')!=='0'))?await mergeRigid(T,root,gltf.animations,[booster,upper,lz,stage2Visual]):{batches:0,instances:0,savedDraws:0};

 const production=typeof location!=='undefined'&&!new URLSearchParams(location.search).has('launchqa');
 if(production&&typeof T.InstancedMesh==='function'){
  const siteStatic=o=>{let ok=false,bad=false;ancestors98(o,function(p){if(p===root){ok=true;return false;}if(p===booster||p===upper||p===lz||/hatch|arm|elevator|hinge|water|exhaust|flame|crew|cutaway|section/i.test(p.name)){bad=true;return false;}});return ok&&!bad;};
  if(production){ batchStats.materialDedupe=dedupeMaterials(T,root,gltf.animations,siteStatic);







   const vehicleStatic=o=>{let veh=false,ok=false,bad=false;ancestors98(o,function(p){if(p===root){ok=true;return false;}if(p===booster||p===upper)veh=true;if(/cabin|interior|seat|console|window|glass|hatch|arm|elevator|hinge|water|exhaust|flame|crew|cutaway|section|merlin|engine/i.test(p.name)){bad=true;return false;}});return veh&&ok&&!bad;};
   batchStats.vehicleMaterialDedupe=dedupeMaterials(T,root,gltf.animations,vehicleStatic);}
  const inst=batchRigid(T,root,gltf.animations,[booster,upper,lz,stage2Visual],siteStatic);
  batchStats.batches+=inst.batches;batchStats.instances+=inst.instances;batchStats.savedDraws+=inst.savedDraws;









  if(tier?.get('v60batch')!=='0')try{const merged=await mergeRigid(T,root,gltf.animations,[booster,upper,lz,stage2Visual],siteStatic,productionMobile?4*1024*1024:24*1024*1024,null,32);batchStats.batches+=merged.batches;batchStats.instances+=merged.instances;batchStats.savedDraws+=merged.savedDraws;batchStats.mergedBytes=merged.mergedBytes;}catch(e){console.warn('Static site merge unavailable',e.message);}
 }




 batchStats.savedDrawsScope='per-opaque-pass';
 await stage('Preparing flight systems · animations');
 const returnVisual=window.UniverseReturnVisual?.attach(T,upper)||null;const mixer=new T.AnimationMixer(root),actions={};let previewAction=null,previewStamp=0;



 const clipSelect=document.getElementById('lcClip');
 if(clipSelect){
  const listed=new Set(Array.from(clipSelect.options||[],o=>o.value));
  for(const clip of gltf.animations){
   if(listed.has(clip.name))continue;
   const option=document.createElement('option');option.value=clip.name;option.textContent=clip.name;clipSelect.appendChild(option);
  }
 }
 for(const name of MISSION_CLIPS){
  const clip=gltf.animations.find(a=>a.name===name);
  if(!clip)continue;
  const a=mixer.clipAction(clip);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;actions[name]=a;
 }
 const authoredUpperQ=upper.quaternion.clone(),authoredUpperS=upper.scale.clone();
 const offset=(stage,obj)=>stage.matrixWorld.clone().invert().multiply(obj.matrixWorld),b=offset(L.s1,booster),u=offset(L.s2,upper),tmp=new T.Matrix4();
 function follow(o,s,off){updateWorldMatrix98(s,true,false);updateWorldMatrix98(o.parent,true,false);tmp.copy(o.parent.matrixWorld).invert().multiply(s.matrixWorld).multiply(off);tmp.decompose(o.position,o.quaternion,o.scale);o.updateMatrix?.();updateWorldMatrix98(o,true,false);o.matrixWorldNeedsUpdate=true;}
 const poseCache=createPoseCache();let mixerEvaluations=0,mixerSkipped=0;
 function pose(name,f){const a=actions[name];if(!a||!poseCache.changed(name,clamp01(f)))return false;a.enabled=true;a.play();a.paused=true;a.time=clamp01(f)*a.getClip().duration;return true;}


 updateWorldMatrix98(L.s2,true,false);
 const s2BaseY=new T.Vector3().setFromMatrixPosition(L.s2.matrixWorld).y;
 const flameAligned={
  booster:alignFlame(T,L.s1,L.flame,booster,L.padPos.y,4),
  upper:alignFlame(T,L.s2,L.flame2,upper,s2BaseY,3.4)
 };


 if(flameAligned.booster&&window.UniverseFlame?.setNozzleAnchors&&L.flame?.worldToLocal){
  const markers=new Map();
  walk98(booster,o=>{const m=String(o.name||'').match(/^V20_Merlin_(\d{2})_Ignition_Core(?:_\d+)?$/i);if(m&&!markers.has(+m[1])&&o.getWorldPosition)markers.set(+m[1],o);});
  if(markers.size===9){updateWorldMatrix98(L.flame,true,false);const points=Array.from(markers.values(),o=>worldToLocal98(L.flame,getWorldPosition98(o,new T.Vector3())));window.UniverseFlame.setNozzleAnchors(L.flame,points);}
 }



 const legacyRoots=[
  ...L.s1.children.filter(o=>o!==L.flame),
  ...L.s2.children.filter(o=>o!==L.flame2),
  L.legacyTower,
  ...(L.legacyPad||[]),
  ...(lz?(L.legacyLanding||[]):[])
 ];
 await stage('Preparing flight systems · releasing legacy scene');
 L.legacyDisposed=disposeLegacy(parent,legacyRoots);
 L.legacyHidden=true;









 const renderAssemblies=[],visibilitySaved=new Map();
 function registerAssembly(o,kind,knownSphere=null){
  if(!o)return null;





  if(knownSphere&&Number.isFinite(knownSphere.radius)&&knownSphere.radius>0){
   const entry={o,kind,local:knownSphere.local.clone(),radius:knownSphere.radius,culled:false};
   renderAssemblies.push(entry);return entry;
  }
  const box=box98(new T.Box3(),o),sphere=box.getBoundingSphere(new T.Sphere());
  if(!Number.isFinite(sphere.radius)||sphere.radius<=0)return null;
  const local=worldToLocal98(o,sphere.center.clone()),scale=getWorldScale98(o,new T.Vector3());
  const radius=sphere.radius/Math.max(scale.x,scale.y,scale.z,1e-8);
  const entry={o,kind,local,radius,culled:false};
  renderAssemblies.push(entry);return entry;
 }






 const _vehicleAncestors=new Set();
 ancestors98(booster,function(n){_vehicleAncestors.add(n);});
 ancestors98(upper,function(n){_vehicleAncestors.add(n);});
 {const _seenSite=new Set(),_stackSite=[];let _walkedSite=0;
  const _kids0=Array.isArray(root.children)?root.children:[];
  for(let i=_kids0.length-1;i>=0;i--)_stackSite.push(_kids0[i]);
  while(_stackSite.length){
   const o=_stackSite.pop();
   if(!o||typeof o!=='object')continue;
   if(_seenSite.has(o)){walkStats98.sharedSkipped++;continue;}
   if(_walkedSite>=MAX_WALK98){walkStats98.truncated+=1+_stackSite.length;break;}
   _seenSite.add(o);_walkedSite++;
   if(o===booster||o===upper)continue;
   if(_vehicleAncestors.has(o)){
    const kids=Array.isArray(o.children)?o.children:[];
    for(let i=kids.length-1;i>=0;i--)_stackSite.push(kids[i]);
   }else registerAssembly(o,'site');
  }}
 const boosterAssembly=registerAssembly(booster,'booster');registerAssembly(upper,'upper');registerAssembly(L.importedPad,'pad');

 const heavyState={vehicle:'falcon9',cores:{},clipIndices:null,exhaustIndices:null,created:false,lodTransitions:0,lodCalls:0};
 function ensureHeavyCores(){
  const H=window.UniverseHeavy;
  if(heavyState.created||!H)return heavyState.created;
  const sourceNodes=[];walk98(booster,o=>sourceNodes.push(o));
  const indexOf=new Map(sourceNodes.map((o,i)=>[o,i]));
  const clipIndices=new Set();
  try{
   for(const clip of gltf.animations)for(const track of clip.tracks){
    const p=T.PropertyBinding.parseTrackName(track.name),node=T.PropertyBinding.findNode(root,p.nodeName);
    if(node&&indexOf.has(node)&&node!==booster)clipIndices.add(indexOf.get(node));
   }
  }catch(e){ }
  heavyState.clipIndices=[...clipIndices];





  heavyState.poseTracks={legs:[],fins:[]};
  try{
   for(const clip of gltf.animations){
    const kind=/Landing_leg_deployment|First_stage_landing_visual/.test(clip.name)?'legs'
      :/Grid_fin_deployment/.test(clip.name)?'fins':null;
    if(!kind)continue;
    for(const track of clip.tracks){
     const p=T.PropertyBinding.parseTrackName(track.name),node=T.PropertyBinding.findNode(root,p.nodeName);








     if(!node||!indexOf.has(node)||node===booster)continue;
     const size=track.values.length/Math.max(1,track.times.length);
     if(![3,4].includes(size))continue;
     heavyState.poseTracks[kind].push({i:indexOf.get(node),prop:p.propertyName,size,
      from:Array.from(track.values.slice(0,size)),
      to:Array.from(track.values.slice(track.values.length-size))});
    }
   }
  }catch(e){heavyState.poseTracks={legs:[],fins:[]};}
  heavyState.exhaustIndices=sourceNodes.map((o,i)=>({i,engine:landingExhaustEngine(o.name),authored:o.visible})).filter(q=>q.engine!==null);








  try{sceneLod?.classify(L);}catch(e){ }
  const exhaustSet=new Set(heavyState.exhaustIndices.map(q=>q.i));
  for(const id of ['side-left','side-right']){
   const core=H.cloneBoosterCore(booster,id);
   if(!core)continue;




   walk98(core.root,o=>{
    const proto=(v,C)=>{if(v&&C&&C.prototype)Object.setPrototypeOf(v,C.prototype);};
    proto(o.position,T.Vector3);proto(o.scale,T.Vector3);
    proto(o.quaternion,T.Quaternion);proto(o.rotation,T.Euler);
    proto(o.matrix,T.Matrix4);proto(o.matrixWorld,T.Matrix4);
    proto(o.normalMatrix,T.Matrix3);
    if(o.boundingSphere){proto(o.boundingSphere,T.Sphere);proto(o.boundingSphere.center,T.Vector3);}
    if(o.boundingBox){proto(o.boundingBox,T.Box3);proto(o.boundingBox.min,T.Vector3);proto(o.boundingBox.max,T.Vector3);}
    if(o.isMesh&&typeof o.intersectsFrustum!=='function')o.intersectsFrustum=function(f){return f.intersectsObject(this);};
   });

   try{registerCloneLights190(core.root);updateLighting(null,true);}catch(e){}








   core.lodRecords=[];core.merlinRecords=[];core.detailRecords=[];core.merlinHidden=null;core.visibleSync=[];core.lodHiddenTris=0;core.lodManagedTris=0;
   for(let i=1;i<core.cloneNodes.length;i++){
    const src=core.sourceNodes[i],dst=core.cloneNodes[i];
    if(!src||!dst)continue;
    const authored=sceneLod?.authoredVisible?sceneLod.authoredVisible(src):src.visible;
    let rec=null;
    if(dst.isMesh&&!exhaustSet.has(i)&&H.classifyBoosterMesh){
     const fin=src.userData?.v60Finish||null;
     let path=null;
     if(!fin||!fin.kind){path=[];ancestors98(src.parent,function(p){if(p===booster)return false;path.push(p.name||'');});}
     const kind=H.classifyBoosterMesh({name:src.name,path,fin,
      materialName:Array.isArray(src.material)?'':(src.material?.name||'')});
     const sphere=dst.geometry?.boundingSphere||
      (dst.geometry?.computeBoundingSphere?(dst.geometry.computeBoundingSphere(),dst.geometry.boundingSphere):null);
     if(kind&&sphere&&Number.isFinite(sphere.radius)&&sphere.radius>0){
      const count=(dst.geometry.index?dst.geometry.index.count:
        (dst.geometry.attributes?.position?.count||0))/3;
      rec={o:dst,i,kind,center:sphere.center.clone(),radius:sphere.radius,
       tris:Math.round(count*(dst.isInstancedMesh?dst.count:1)),
       baseVisible:authored!==false,
       hidden:authored!==false&&src.visible===false,plain:false};
      try{
       Object.defineProperty(dst,'visible',{configurable:true,enumerable:true,
        get:()=>rec.baseVisible&&!rec.hidden,
        set:v=>{rec.baseVisible=!!v;}});
      }catch(e){rec.plain=true;dst.visible=rec.baseVisible&&!rec.hidden;}
      core.lodRecords.push(rec);(kind==='merlin'?core.merlinRecords:core.detailRecords).push(rec);core.lodManagedTris+=rec.tris;
      if(rec.hidden)core.lodHiddenTris+=rec.tris;
     }
    }
    if(!exhaustSet.has(i))core.visibleSync.push({i,rec});
   }
   core.merlinHidden=core.merlinRecords.some(r=>r.hidden);
   core.root.visible=false;
   parent.add(core.root);











   core.root.matrixAutoUpdate=true;
   const anchor=L.heavyAnchors?.[id];
   if(anchor)follow(core.root,anchor,b);
   core.root.updateMatrix();updateMatrixWorld98(core.root,true);
   freezeRigid(T,core.root,[],[core.root]);
   core.assembly=registerAssembly(core.root,'booster',
    boosterAssembly?{local:boosterAssembly.local,radius:boosterAssembly.radius}:null);


   try{
    let bay=null;
    for(const rec of core.lodRecords){
     if(rec.kind!=='merlin')continue;
     const wc=rec.center.clone().applyMatrix4(rec.o.matrixWorld);
     const lc=worldToLocal98(core.root,wc);
     if(!bay)bay={min:lc.clone(),max:lc.clone()};
     else{bay.min.min(lc);bay.max.max(lc);}
    }
    if(bay){
     const center=bay.min.clone().add(bay.max).multiplyScalar(.5);
     core.bayLocal={center,radius:Math.max(.5,bay.max.clone().sub(bay.min).length()/2)};
    }
   }catch(e){core.bayLocal=null;}
   heavyState.cores[id]=core;
  }
  heavyState.created=Object.keys(heavyState.cores).length===2;






  try{
   const anchor=L.heavyAnchors?.['side-left'];
   if(anchor&&L.heavyCones){
    updateWorldMatrix98(booster,true,true);updateWorldMatrix98(anchor,true,false);
    const box=box98(new T.Box3(),booster);
    const anchorY=getWorldPosition98(anchor,new T.Vector3()).y;
    const topM=box.max.y-anchorY;
    if(Number.isFinite(topM)&&topM>10){
     heavyState.coneBaseM=topM-0.3;
     for(const cone of Object.values(L.heavyCones)){
      cone.position.y=heavyState.coneBaseM;
      cone.userData.heavyNoseCone.baseM=heavyState.coneBaseM;
      cone.userData.heavyNoseCone.tipM=heavyState.coneBaseM+cone.userData.heavyNoseCone.heightM;
     }
    }
   }
  }catch(e){ }
  return heavyState.created;
 }
 function setHeavyVehicle(vehicle){
  heavyState.vehicle=vehicle==='falcon-heavy'?'falcon-heavy':'falcon9';
  const heavy=heavyState.vehicle==='falcon-heavy';
  if(heavy)ensureHeavyCores();
  for(const [id,core] of Object.entries(heavyState.cores)){
   if(heavy){
    if(core.root.parent!==parent)parent.add(core.root);




    core.root.matrixAutoUpdate=true;
    const anchor=L.heavyAnchors?.[id];
    if(anchor)follow(core.root,anchor,b);
    core.root.updateMatrix();updateMatrixWorld98(core.root,true);
    core.root.visible=true;
   }
   else{core.root.visible=false;core.root.removeFromParent();}
  }
  return heavyReport();
 }






 const heavyLodScratch=new T.Vector3();
 function heavyLodUpdate(cam){
  const H=window.UniverseHeavy;
  if(!H||heavyState.vehicle!=='falcon-heavy'||!heavyState.created||!cam?.position)return;
  heavyState.lodCalls++;
  const h=(productionPaging&&cam.userData?.renderViewportHeight)||
   (typeof innerHeight==='number'?innerHeight:780);
  const focal=h/(2*Math.tan((cam.fov||60)*Math.PI/360));
  const view=(typeof window!=='undefined'&&window.UniverseLaunchCam&&
   typeof window.UniverseLaunchCam.mode==='function')?
   window.UniverseLaunchCam.mode():'ground';
  for(const core of Object.values(heavyState.cores)){
   if(!core.root.parent||!core.root.visible||core.assembly?.culled)continue;
   let bayPx=Infinity,bayDistM=0;
   if(core.bayLocal){
    const bp=heavyLodScratch.copy(core.bayLocal.center)
     .applyMatrix4(core.root.matrixWorld);
    bayDistM=Math.hypot(cam.position.x-bp.x,cam.position.y-bp.y,cam.position.z-bp.z);
    const e=core.root.matrixWorld.elements;
    const s=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],
     e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10],1e-16));
    bayPx=H.lodPixels(core.bayLocal.radius*s,bayDistM,focal);
   }


   const hideMerlin=H.lodShouldHide('merlin',
    {hidden:core.merlinHidden===true,bayPx,bayDistM,view});
   if(hideMerlin!==core.merlinHidden){
    core.merlinHidden=hideMerlin;
    for(const rec of core.merlinRecords||[]){
     if(hideMerlin!==rec.hidden){
      rec.hidden=hideMerlin;heavyState.lodTransitions++;
      core.lodHiddenTris+=(hideMerlin?rec.tris:-rec.tris);
      if(rec.plain)rec.o.visible=rec.baseVisible&&!rec.hidden;
     }
    }
   }
   for(const rec of core.detailRecords||[]){
    const wc=heavyLodScratch.copy(rec.center).applyMatrix4(rec.o.matrixWorld);
    const d=Math.hypot(cam.position.x-wc.x,cam.position.y-wc.y,cam.position.z-wc.z);
    const e=rec.o.matrixWorld.elements;
    const sc=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],
     e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10],1e-16));
    const px=H.lodPixels(rec.radius*sc,d,focal);
    const hide=px<(rec.hidden?H.LOD.detailShowPx:H.LOD.detailHidePx);
    if(hide!==rec.hidden){
     rec.hidden=hide;heavyState.lodTransitions++;
     core.lodHiddenTris+=(hide?rec.tris:-rec.tris);
     if(rec.plain)rec.o.visible=rec.baseVisible&&!rec.hidden;
    }
   }
  }
 }
 function heavyLodRestore(){
  for(const core of Object.values(heavyState.cores)){
   for(const rec of core.lodRecords||[]){
    if(rec.hidden){rec.hidden=false;heavyState.lodTransitions++;
     if(rec.plain)rec.o.visible=rec.baseVisible;}
   }
   core.lodHiddenTris=0;core.merlinHidden=false;
  }
 }
 function heavyReport(includeResidency=false){
  const H=window.UniverseHeavy;
  const clones=Object.values(heavyState.cores).map(c=>c.root);
  const wp=o=>{try{return getWorldPosition98(o,new T.Vector3()).toArray().map(v=>+v.toFixed(2));}catch(e){return null;}};
  const report={vehicle:heavyState.vehicle,created:heavyState.created,
   cores:Object.fromEntries(Object.entries(heavyState.cores).map(([id,c])=>[id,{nodes:c.cloneNodes.length,inScene:!!c.root.parent,visible:c.root.visible,legFraction:c.legFraction??null,finFraction:c.finFraction??null,
    culled:!!c.assembly?.culled,rootWorld:wp(c.root),
    anchorWorld:L.heavyAnchors?.[id]?wp(L.heavyAnchors[id]):null,
    lodManaged:c.lodRecords?.length||0,
    lodMerlin:c.merlinRecords?.length||0,lodDetail:c.detailRecords?.length||0,
    lodMerlinTris:(c.merlinRecords||[]).reduce((n,r)=>n+r.tris,0),
    lodDetailTris:(c.detailRecords||[]).reduce((n,r)=>n+r.tris,0),
    lodHidden:(c.lodRecords||[]).filter(r=>r.hidden).length,
    lodManagedTris:c.lodManagedTris||0,lodHiddenTris:c.lodHiddenTris||0}])),
   boosterWorld:wp(booster),
   lod:{calls:heavyState.lodCalls,transitions:heavyState.lodTransitions,
    managedTris:Object.values(heavyState.cores).reduce((n,c)=>n+(c.lodManagedTris||0),0),
    hiddenTris:Object.values(heavyState.cores).reduce((n,c)=>n+(c.lodHiddenTris||0),0)},
   clipMirroredNodes:heavyState.clipIndices?.length||0,coneBaseM:heavyState.coneBaseM??null};
  if(H&&includeResidency){



   report.residencyFalcon9=H.residencyEstimate([booster,upper]);
   report.residencyHeavy=H.residencyEstimate([booster,upper,...clones]);
  }
  return report;
 }
 function heavyFollow(st){
  if(heavyState.vehicle!=='falcon-heavy'||!heavyState.created)return;
  const H=window.UniverseHeavy;if(!H)return;
  const snap=st?.snap||null;
  const byId={};for(const c of snap?.cores||[])byId[c.id]=c;
  for(const [id,core] of Object.entries(heavyState.cores)){
   const anchor=L.heavyAnchors?.[id];
   core.root.matrixAutoUpdate=true;
   if(anchor)follow(core.root,anchor,b);
   H.mirrorTransforms(core,heavyState.clipIndices);





   for(const q of core.visibleSync||[]){
    const src=core.sourceNodes[q.i];if(!src)continue;
    const authored=sceneLod?.authoredVisible?sceneLod.authoredVisible(src):src.visible;
    if(q.rec){if(q.rec.baseVisible!==(authored!==false)){q.rec.baseVisible=authored!==false;
      if(q.rec.plain)q.rec.o.visible=q.rec.baseVisible&&!q.rec.hidden;}}
    else{const dst=core.cloneNodes[q.i];
     if(dst&&dst.visible!==(authored!==false))dst.visible=authored!==false;}
   }


   const coreState=byId[id];
   const legFrac=!coreState?0:(coreState.phase==='landed'||coreState.phase==='crashed')?1
     :coreState.phase==='landingburn'?clamp01((3000-(coreState.altitude||0))/1500):0;
   const finFrac=coreState&&['descent','entryburn','landingburn','landed','crashed'].includes(coreState.phase)?1:0;
   core.legFraction=legFrac;core.finFraction=finFrac;
   for(const [tracks,frac] of [[heavyState.poseTracks?.legs,legFrac],[heavyState.poseTracks?.fins,finFrac]]){
    for(const q of tracks||[]){
     if(q.i===0)continue;
     const node=core.cloneNodes[q.i];if(!node)continue;
     const target=node[q.prop];if(!target)continue;
     if(q.size===4&&target.isQuaternion){
      target.set(q.from[0],q.from[1],q.from[2],q.from[3])
        .slerp(new T.Quaternion(q.to[0],q.to[1],q.to[2],q.to[3]),frac);
     }else if(q.size===3&&target.isVector3){
      target.set(q.from[0]+(q.to[0]-q.from[0])*frac,
        q.from[1]+(q.to[1]-q.from[1])*frac,
        q.from[2]+(q.to[2]-q.from[2])*frac);
     }
     node.updateMatrix();
    }
   }



   const state=byId[id];
   const live=L.heavyFlames?.[id]?.userData?.isFlamePlume&&!!L.heavyFlames[id].userData.gasVolume;
   const central=state?.phase==='landingburn';
   const hide=!st||st.t<0||st.done||!(state?.throttle>.02)||live;
   for(const q of heavyState.exhaustIndices){
    const node=core.cloneNodes[q.i];
    if(node)node.visible=q.authored&&!hide&&!(central&&q.engine!==1);
   }
  }
 }
 function restoreVisibility(){for(const [o,v] of visibilitySaved)if(o!==stage2Visual)o.visible=v;visibilitySaved.clear();}
 let renderBudget={registered:renderAssemblies.length,culled:0,visible:renderAssemblies.length,policy:'full-resolution; subpixel and far-plane culling only'};







 const sceneLod=(typeof window!=='undefined'&&window.UniverseSceneLOD)?window.UniverseSceneLOD.createController(T,{constrained:productionConstrained}):null;
 const sceneryLOD=production?(window.UniverseSceneryLOD?.create(T,L)??null):null;



 let sceneLodCalls=0,sceneLodLastError=null,lastColdView=null,sceneLodGate=null;
 function sceneLodUpdate(cam){
  if(!sceneLod)return;
  try{
   var view=(typeof window!=='undefined'&&window.UniverseLaunchCam&&typeof window.UniverseLaunchCam.mode==='function')?window.UniverseLaunchCam.mode():'ground';







   if(productionConstrained&&cam?.position){
    const now=performance.now(),p=cam.position,q=cam.quaternion;
    const rep=sceneLod.report();
    if(sceneLodGate&&sceneLodGate.view===view&&!(rep.pendingShow>0)&&now-sceneLodGate.at<200&&
       Math.abs(p.x-sceneLodGate.x)<.05&&Math.abs(p.y-sceneLodGate.y)<.05&&Math.abs(p.z-sceneLodGate.z)<.05&&
       (!q||Math.abs(q.x-sceneLodGate.qx)<.001&&Math.abs(q.y-sceneLodGate.qy)<.001&&Math.abs(q.z-sceneLodGate.qz)<.001&&Math.abs(q.w-sceneLodGate.qw)<.001))return;
    sceneLodGate={view,at:now,x:p.x,y:p.y,z:p.z,qx:q?.x||0,qy:q?.y||0,qz:q?.z||0,qw:q?.w??1};
   }
   sceneLodCalls++;
   sceneLod.classify(L);
   const h=productionPaging&&cam?.userData?.renderViewportHeight|| (typeof innerHeight==='number'?innerHeight:780);
   sceneLod.update(cam,view,L.padPos||null,h);

   if(view==='ground'&&!(missionT>10))sceneLod.revealExterior?.();




   if(productionPaging&&productionConstrained&&cam&&lastColdView!==null&&view!==lastColdView){




    if(window.__anticipateColdScanTimer)clearTimeout(window.__anticipateColdScanTimer);
    window.__anticipateColdScanTimer=setTimeout(()=>{window.__anticipateColdScanTimer=null;try{coldScan(performance.now(),true,new Map());}catch(e){}},400);
   }
   lastColdView=view;
   if(productionPaging&&cam){const q=window.UniverseRuntime?.quality()?.name||'high';window.UniverseRoadMaterials?.updateGrassLOD?.(L,cam,h,q);if(L.assetLoading||previewAction||cam.userData?.fullSceneryQuality)sceneryLOD?.restore();else sceneryLOD?.update(cam,h,q);}
  }catch(e){if(!sceneLodLastError)sceneLodLastError=String(e&&e.message||e).slice(0,300);}
 }
 function sceneLodRestore(preserveHistory=false){try{if(sceneLod)sceneLod.restore(preserveHistory);}catch(e){}}



 const authoredVisible=o=>sceneLod?.authoredVisible?sceneLod.authoredVisible(o):o.visible;
 function sceneLodReport(){try{var r=sceneLod?sceneLod.report():null;return r?Object.assign({},r,{calls:sceneLodCalls,lastError:sceneLodLastError,controller:!!sceneLod}):{calls:sceneLodCalls,lastError:sceneLodLastError,controller:!!sceneLod};}catch(e){return {calls:sceneLodCalls,lastError:sceneLodLastError,controller:!!sceneLod};}}
 const center=new T.Vector3(),scale=new T.Vector3();


 const gpuResources={geometries:new Set(),materials:new Set(),textures:new Set()};
 walk98(root,o=>collectResources(o,gpuResources));
 walk98(L.importedPad,o=>collectResources(o,gpuResources));
 const coldManager=createColdResourceManager(parent,gpuResources,{restoreCap:productionConstrained?32:Infinity,disposeBudget:productionConstrained?48:Infinity,disposeMaxMs:productionConstrained?4:Infinity  });
 const productionPaging=typeof location!=='undefined'&&!new URLSearchParams(location.search).has('launchqa');
 let detailColdRoots=0;


 const stage2Nodes=new Set(),stage2Only=new Set(),stage2Shared=new Set();
 if(stage2Visual&&stage2Visual!==upper){
  walk98(stage2Visual,o=>stage2Nodes.add(o));
  const overlapsCapsule=returnVisual?.body&&stage2Nodes.has(returnVisual.body);
  let containsCapsule=false;
  if(returnVisual?.body)walk98(returnVisual.body,o=>{if(o===stage2Visual)containsCapsule=true;});
  if(!overlapsCapsule&&!containsCapsule){
   walk98(stage2Visual,o=>{if(o.geometry)stage2Only.add(o.geometry);});
   walk98(parent,o=>{if(!stage2Nodes.has(o)&&o.geometry&&stage2Only.has(o.geometry))stage2Shared.add(o.geometry);});
   for(const g of stage2Shared)stage2Only.delete(g);
  }
 }

 const stage2Policy=(g,source)=>source.assembly!=='upper'||stage2Only.has(g);
 const stage2Images=new Set(),stage2ProtectedImages=new Set(),protectedData=new Set();
 if(stage2Only.size){
  walk98(parent,o=>{
   const res={geometries:new Set(),materials:new Set(),textures:new Set()};collectResources(o,res);
   for(const t of res.textures){
    const source=t.source;
    if(!source)continue;
    if(stage2Nodes.has(o)){if(source.v60StreamSource?.assembly==='upper')stage2Images.add(source);}
    else{stage2ProtectedImages.add(source);if(source.data)protectedData.add(source.data);}
   }
  });
  for(const source of stage2Images)if(stage2ProtectedImages.has(source)||protectedData.has(source.data))stage2Images.delete(source);
 }




 const streamImages=new Set(stage2Images);
 for(const t of originalResources.textures){const s=t.source;if(s?.v60StreamSource&&['site','booster'].includes(s.v60StreamSource.assembly))streamImages.add(s);}
 const geometryResidency=gltf.partitioned?createGeometryResidency(parent,originalResources.geometries,(id,targets,images,compressed)=>LunxAssets.reloadAssemblyGeometry(T,id,targets,images,compressed),stage2Policy,streamImages,{siteRestartBudget:productionConstrained?1048576:0,evictBudget:productionConstrained?48:Infinity,evictMaxMs:productionConstrained?4:Infinity}  ):null;
 const hasColdPayload=()=>{const r=geometryResidency?.report();return !!(r&&(r.coldGeometries>r.mergedCold192.geometries||r.coldImages));};
 let stage2RetiredAt=null,stage2Cold=false,stage2WasRetired=false,qaResidencyHold=false;
 const stage2Report=()=>({identified:!!stage2Visual,exclusiveGeometries:stage2Only.size,exclusiveImageSources:stage2Images.size,sharedProtected:stage2Shared.size,retired:stage2WasRetired,cold:stage2Cold,awaitingRestore:!!(stage2Visual&&geometryResidency?.isCold(stage2Visual)),separation:s2Sep.report(),policy:'retired propulsion stage only; capsule, heat shield, cabin and parachute remain resident'});
 let lastColdScan=0,streamGate=false,streamDismissed=false,streamSince=0,streamPaintedAt=0,prefetchAssembly=null,prefetchUntil=0,prefetchRequests=0;
 function streamLoading(active,info=null){
  L.streamLoading=active;
  if(typeof document==='undefined')return;
  const gate=document.getElementById('launchAssetGate'),label=document.getElementById('launchAssetGateText');
  if(!gate||!label)return;
  if(!active){
   streamGate=false;streamDismissed=false;streamSince=0;
   const row=document.getElementById('launchStreamActions');if(row?.style)row.style.display='none';
   if(gate.dataset?.state==='streaming'){gate.dataset.state='ready';gate.style.display='none';}
   return;
  }
  if(!streamGate){streamGate=true;streamSince=performance.now();streamPaintedAt=0;}



  gate.style.display='none';if(gate.dataset?.state==='streaming')gate.dataset.state='ready';return;
  if(streamDismissed){gate.style.display='none';return;}



  if(gate.dataset?.state!=='streaming'||gate.style.display==='none'){
   if(gate.dataset)gate.dataset.state='streaming';gate.style.display='flex';
  }
  const now=performance.now();
  if(now-streamPaintedAt<1000&&streamPaintedAt)return;
  streamPaintedAt=now;
  const report=geometryResidency?.report();
  const failed=report?.lastError&&report.loading.length===0;
  label.textContent=failed?'Original V60 assembly restore failed. The flight continues — return to it, or retry the restore.':'Restoring original V60 assembly from local cache… The flight continues behind this screen.';
  const phase=document.getElementById('launchProgressPhase'),detail=document.getElementById('launchProgressBytes'),count=document.getElementById('launchProgressCount'),elapsed=document.getElementById('launchProgressElapsed'),eta=document.getElementById('launchProgressETA'),bar=document.getElementById('launchProgressBar');
  if(phase)phase.textContent=failed?'Restore failed':'Restoring assembly';
  if(count)count.textContent=failed?'Failed':'In progress';
  if(bar)bar.removeAttribute('value');
  if(detail)detail.textContent=failed?String(report.lastError.message):'Restoring '+(info?.demanded?.join(', ')||report?.loading?.join(', ')||'assembly')+' from verified local cache.';
  if(eta)eta.textContent='Return to flight at any time — restoring continues in the background.';
  if(elapsed)elapsed.textContent='Elapsed '+Math.max(0,Math.round((now-streamSince)/1000))+'s';
  let row=document.getElementById('launchStreamActions');
  if(!row){
   row=document.createElement('div');row.id='launchStreamActions';
   row.style.cssText='display:flex;gap:10px;flex-wrap:wrap;margin-top:18px';
   const back=document.createElement('button');back.id='launchAssetReturnFlight';back.type='button';back.textContent='Return to flight';
   back.style.cssText='padding:12px 18px;border-radius:999px;border:1px solid #ed89ba;background:#ed89ba;color:#160a12;font-weight:700;cursor:pointer';
   const retry=document.createElement('button');retry.id='launchAssetRestoreRetry';retry.type='button';retry.textContent='Retry restore';
   retry.style.cssText='padding:12px 18px;border-radius:999px;border:1px solid #4a5163;background:transparent;color:#f4f5f7;cursor:pointer';
   row.append(back,retry);
   (gate.querySelector('div')||gate).appendChild(row);
  }
  const back=document.getElementById('launchAssetReturnFlight'),retry=document.getElementById('launchAssetRestoreRetry');
  if(back&&back.dataset&&!back.dataset.bound){back.dataset.bound='1';back.onclick=()=>{streamDismissed=true;gate.style.display='none';if(gate.dataset?.state==='streaming')gate.dataset.state='ready';};}
  if(retry&&retry.dataset&&!retry.dataset.bound){retry.dataset.bound='1';retry.onclick=()=>{streamPaintedAt=0;geometryResidency?.restoreAll();};}
  if(row.style)row.style.display='flex';
 }

 let missionT=null,returningToSite276=false;
 function coldScan(now,force=false,demanded=null){













  const frozen=missionT!==null&&missionT>-10&&missionT<=10;
  if(frozen&&!demanded?.size)return;
  if(!force&&now-lastColdScan<(productionMobile?5000:2000))return;
  lastColdScan=now;
  const roots=renderAssemblies.filter(a=>a!==prefetchAssembly&&a.coldSince!==undefined&&now-a.coldSince>=12000&&a.culled).map(a=>a.o);
  stage2Cold=!!(stage2Visual&&stage2WasRetired&&stage2RetiredAt!==null&&now-stage2RetiredAt>=12000&&stage2Only.size);
  if(stage2Cold)roots.push(stage2Visual);







  const details=productionPaging&&!previewAction?(sceneLod?.coldRoots?.(now,productionConstrained?2500:8000)||[]):[];
  detailColdRoots=details.length;







  if(!returningToSite276&&missionT!==null&&missionT>30)geometryResidency?.retireAssemblies?.(['site','pad']);
  if(!frozen)coldManager.update([...roots,...details]);





  geometryResidency?.scan(frozen?[]:roots,!frozen,demanded);
 }

 let streamGateInfo={waitingIds:[],inFlightIds:[],stalledIds:[],failedId:null},lastGateForceAt=-Infinity;














 function gateDecision(waitingIds,forceScan){
  if(!waitingIds.length){streamGateInfo={waitingIds:[],inFlightIds:[],stalledIds:[],failedId:null};return false;}
  let report=geometryResidency?.report();
  const inFlight=()=>[...(report?.loading||[]),...(report?.queued||[])].filter(id=>waitingIds.includes(id));
  if(forceScan&&!inFlight().length){forceScan();report=geometryResidency?.report();}
  const flying=[...new Set(inFlight())];
  const failedId=report?.lastError&&waitingIds.includes(report.lastError.assembly)?report.lastError.assembly:null;
  streamGateInfo={waitingIds:[...waitingIds],inFlightIds:flying,stalledIds:flying.length||failedId?[]:[...waitingIds],failedId};
  return flying.length>0||!!failedId;
 }
 function applyRenderBudget(cam,st){
  missionT=st&&Number.isFinite(st.t)?st.t:null;
  if(qaResidencyHold)return;
  restoreVisibility();sceneLodRestore(true);


  const retired=!!(st?.returnSnap&&!st?.snap?.escape&&stage2Visual&&stage2Only.size);
  returningToSite276=!!st?.returnSnap;
  if(returningToSite276)geometryResidency?.clearRetired?.();
  const retirementChanged=retired!==stage2WasRetired;
  if(retirementChanged){stage2RetiredAt=retired?performance.now():null;stage2WasRetired=retired;stage2Cold=false;lastColdScan=0;}
  if(!cam||!st||previewAction){prefetchAssembly=null;prefetchUntil=0;for(const a of renderAssemblies)a.predictSample=null;stage2Cold=false;stage2RetiredAt=null;stage2WasRetired=false;for(const a of renderAssemblies){a.culled=false;a.coldSince=undefined;}if(!productionPaging||previewAction){detailColdRoots=0;if(coldManager.report().residentReleased)coldManager.update([]);}if(hasColdPayload()&&performance.now()-lastColdScan>=1000){lastColdScan=performance.now();geometryResidency.scan([],false);}const waitingIds=[];for(const a of renderAssemblies)if(geometryResidency?.isCold(a.o)){ if(window.UniverseLaunchCam?.mode?.()!=='ground'){visibilitySaved.set(a.o,authoredVisible(a.o));a.o.visible=false;}else a.o.visible=true; const id=a.kind==='pad'?'site':a.kind;if(!waitingIds.includes(id))waitingIds.push(id);}streamLoading(gateDecision(waitingIds,()=>{if(hasColdPayload()){lastColdScan=performance.now();geometryResidency.scan([],false);}}),{demanded:waitingIds});renderBudget.culled=0;renderBudget.visible=renderAssemblies.length; sceneLodUpdate(cam);heavyLodUpdate(cam);if(productionPaging&&!previewAction&&cam)coldScan(performance.now());return;}
  const height=typeof innerHeight==='number'?Math.max(1,innerHeight):780;
  const focal=height/(2*Math.tan((cam.fov||60)*Math.PI/360));
  let culled=0;const now=performance.now();let returning=false;let candidate=null,bestScore=0;







  const camMode0=(typeof window!=='undefined'&&window.UniverseLaunchCam?.mode)?window.UniverseLaunchCam.mode():'ground';
  const camTarget0=camMode0==='booster'?'booster'
   :['dragon','cabin','screens','window-fwd','window-side'].includes(camMode0)?'upper'
   :['chase','orbit','top','bottom'].includes(camMode0)?'upper'
   :null;
  for(const a of renderAssemblies){
   const o=a.o;

   if((a.kind!=='site'&&a.kind!=='pad'&&!st.sep)||(a.kind==='upper'&&(st.returnSnap||!st.handedOff))){if(a.culled)returning=true;a.culled=false;a.coldSince=undefined;a.predictSample=null;a.pixels=Infinity;continue;}



   if(!authoredVisible(o)){a.culled=true;a.pixels=0;culled++;if(a.coldSince===undefined&&(a.kind==='site'||a.kind==='pad'))a.coldSince=now;a.predictSample=null;continue;}
   localToWorld98(o,center.copy(a.local));getWorldScale98(o,scale);
   const radius=a.radius*Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
   const d=center.distanceTo(cam.position),near=Math.max(0,d-radius);
   const pixels=2*radius*focal/Math.max(near,1);a.pixels=pixels;a.near195d=near;












   const scenery195d=(a.kind==='site'||a.kind==='pad');
   const far195d=scenery195d&&near>(a.culled?4500:6000);
   const hide=far195d||near>(cam.far||Infinity)*1.5||(pixels<(a.culled?1.25:.5)&&(a.kind==='pad'?'site':a.kind)!==camTarget0);
   if(productionPaging&&a.culled&&hide&&near<=(cam.far||Infinity)*1.5){
    const score=window.UniverseRuntime?.prefetchScore(a.predictSample,pixels,now)||0;
    if(score>bestScore&&geometryResidency?.isCold(a.o)){candidate=a;bestScore=score;}
   }


   if(!a.predictSample||now-a.predictSample.at>=150)a.predictSample={pixels,at:now};
   if(hide){if(a.coldSince===undefined)a.coldSince=now;}else{if(a.culled)returning=true;a.coldSince=undefined;}
   a.culled=hide;
   if(hide){visibilitySaved.set(o,authoredVisible(o));o.visible=false;culled++;}
  }
  sceneLodUpdate(cam);heavyLodUpdate(cam);

  const oldPrefetch=prefetchAssembly;
  if(prefetchAssembly&&(!prefetchAssembly.culled||now>=prefetchUntil))prefetchAssembly=null;
  if(!prefetchAssembly&&candidate){prefetchAssembly=candidate;prefetchUntil=now+3000;prefetchRequests++;}




  const demanded=new Map(),assemblyId=a=>a.kind==='pad'?'site':a.kind;
  const camMode=camMode0;
  const camTarget=camTarget0;




  for(const a of renderAssemblies)if(!a.culled&&authoredVisible(a.o)&&!(a.kind==='upper'&&retired)&&((a.pixels??Infinity)>=2||assemblyId(a)===camTarget))demanded.set(assemblyId(a),assemblyId(a)===camTarget?20:10);
  if(prefetchAssembly)demanded.set(assemblyId(prefetchAssembly),Math.max(demanded.get(assemblyId(prefetchAssembly))||0,1));




  if(st.returnSnap)for(const a of renderAssemblies)
   if((a.kind==='site'||a.kind==='pad')&&a.culled&&(a.near195d??Infinity)<9000)
    demanded.set(assemblyId(a),Math.max(demanded.get(assemblyId(a))||0,20));
  coldScan(now,returning||retirementChanged||oldPrefetch!==prefetchAssembly,demanded);
  const waitingIds=[];





  const cabinFamily=['cabin','screens','window-fwd','window-side'].includes(camMode);
  for(const a of renderAssemblies)if(!a.culled&&authoredVisible(a.o)){
   const cold=a.kind==='upper'&&(retired||cabinFamily)
    ?geometryResidency?.coldIn(a.o,stage2Only,stage2Images,true)
    :geometryResidency?.isCold(a.o,true);
   if(!cold)continue;
   if(a.kind==='upper'&&retired)continue;

   if(!(camMode==='ground'&&!(missionT>10))){visibilitySaved.set(a.o,authoredVisible(a.o));a.o.visible=false;}else a.o.visible=true;
   if(((a.pixels??Infinity)>=2||assemblyId(a)===camTarget)&&!waitingIds.includes(assemblyId(a)))waitingIds.push(assemblyId(a));
  }
  const upperAssembly=renderAssemblies.find(a=>a.kind==='upper');
  if(!retired&&!cabinFamily&&upperAssembly&&!upperAssembly.culled&&authoredVisible(upperAssembly.o)&&stage2Visual&&geometryResidency?.isCold(stage2Visual)){
   if(!visibilitySaved.has(stage2Visual))visibilitySaved.set(stage2Visual,authoredVisible(stage2Visual));

   if(camMode==='ground'&&!(missionT>10))stage2Visual.visible=true;else stage2Visual.visible=false;if(!waitingIds.includes('upper'))waitingIds.push('upper');
  }




  streamLoading(gateDecision(waitingIds,()=>{


   if(now-lastGateForceAt>=(productionMobile?5000:2000)){lastGateForceAt=now;coldScan(now,true,demanded);}
  }),{demanded:waitingIds});
  renderBudget={registered:renderAssemblies.length,culled,visible:renderAssemblies.length-culled,policy:'full-resolution; subpixel, far-plane and 195-D pad/site 6km distance culling',scenery195d:renderAssemblies.filter(a=>a.kind==='site'||a.kind==='pad').map(a=>({kind:a.kind,culled:!!a.culled,nearM:a.near195d!=null?Math.round(a.near195d):null,cold:geometryResidency?geometryResidency.isCold(a.o,true):null}))};
 }








 const componentRegistry={groups:{},audit:{mapped:0,excluded:0,unmapped:[]},
  clonedMaterials:0,registeredRoots:new Set(),lastKey:''};
 function registerComponentRoot(rootNode,assemblyKey,kind,splitUpper=false){
  if(!rootNode||componentRegistry.registeredRoots.has(assemblyKey))return;
  componentRegistry.registeredRoots.add(assemblyKey);
  const C=window.UniverseComponents;if(!C)return;
  const stack=[{o:rootNode,path:rootNode.name||'',inStage2:rootNode===stage2Visual}];
  const seen=new Set();
  while(stack.length){
   const {o,path,inStage2}=stack.pop();
   if(!o||seen.has(o))continue;seen.add(o);
   const here=path+'/'+(o.name||'');
   const childInStage2=inStage2||o===stage2Visual;
   if(o!==rootNode&&(o.isMesh||o.isPoints||o.isSprite)){
    let aKey=assemblyKey,aKind=kind;
    if(splitUpper){
     if(childInStage2){aKey='stage2';aKind='stage2';}
     else if(/trunk|solar.*fin|photovoltaic/i.test(here)){aKey='trunk';aKind='trunk';}
     else{aKey='capsule';aKind='capsule';}
    }
    const id=C.classifyNode(o.name,here,aKind);
    if(!id){componentRegistry.audit.unmapped.push({name:o.name,path:here});}
    else if(id.startsWith('exclude:'))componentRegistry.audit.excluded++;
    else{
     componentRegistry.audit.mapped++;
     const key=aKey+':'+id;
     (componentRegistry.groups[key] ||= []).push({o,mesh:!!o.isMesh,
      material:Array.isArray(o.material)?o.material[0]:o.material,
      geometry:o.geometry||null,visible:o.visible!==false,
      scale:o.scale?.clone?.()||null,originalMaterial:o.material,
      clone:null,skipVisual:/exhaust|plume|ignition|flame/i.test(o.name||'')});
    }
   }
   const kids=Array.isArray(o.children)?o.children:[];
   for(let i=kids.length-1;i>=0;i--)
    stack.push({o:kids[i],path:here,inStage2:childInStage2});
  }
 }
 registerComponentRoot(booster,'center','core');
 registerComponentRoot(upper,'upper','capsule',true);
 function componentRegistryReport(){
  const C=window.UniverseComponents;
  const budget=C?.registryBudget?C.registryBudget(componentRegistry):{};
  return {...budget,audit:{mapped:componentRegistry.audit.mapped,
   excluded:componentRegistry.audit.excluded,
   unmapped:componentRegistry.audit.unmapped.slice(0,20),
   ok:componentRegistry.audit.unmapped.length===0},
   baselinePad151:{programs:158,textureMiB:604.5,geometryMiB:99.5,
    cpuImageMiB:447,drawCalls:484,triangles:750869,nodes:11103,
    flightNodes:10350,materials:3023,geometries:2876,padFps:'30-34'},
   delta:{newNodes:0,newGeometries:0,newTextures:0,
    clonedMaterials:componentRegistry.clonedMaterials,
    newProgramsExpected:0},


   assetConditioning:window.UniverseAssetConditioning
    ?window.UniverseAssetConditioning.report():null,


   severDebris:window.UniverseSeverDebris
    ?window.UniverseSeverDebris.report():null};
 }
 function resetComponentRegistry(){
  if(typeof cutawayGhost!=='undefined'&&cutawayGhost){
   for(const{rec}of cutawayGhost.records)rec.o.material=rec.originalMaterial;
   for(const clone of cutawayGhost.clones.values())clone.dispose?.();
   cutawayGhost=null;window.__cutawayActive=false;
  }
  for(const list of Object.values(componentRegistry.groups))
   for(const rec of list){
    if(rec.clone){rec.o.material=rec.originalMaterial;
     rec.clone.dispose?.();rec.clone=null;}
    if(!rec.skipVisual)rec.o.visible=rec.visible;
    if(rec.scale&&rec.o.scale)rec.o.scale.copy(rec.scale);
   }
  componentRegistry.clonedMaterials=0;componentRegistry.lastKey='';
 }
 function applyComponentSummaries(summaries){
  if(!summaries)return;
  for(const [id,core] of Object.entries(heavyState.cores||{}))
   if(core?.root)registerComponentRoot(core.root,id,'core');
  const byAssembly={center:summaries.center,core:summaries.center,
   'side-left':summaries.sideLeft,'side-right':summaries.sideRight,
   stage2:summaries.stage2,trunk:summaries.trunk,
   capsule:summaries.capsule,service:summaries.service};
  for(const [key,list] of Object.entries(componentRegistry.groups)){
   const [assembly,id]=key.split(':');
   const summary=byAssembly[assembly];if(!summary)continue;


   const c=window.UniverseSpine?.geometryState(summary,id);if(!c)continue;
   const hide=!c.visible;
   for(const rec of list){
    if(rec.skipVisual)continue;
    if(hide&&rec.o.visible!==false)rec.o.visible=false;
    else if(!hide&&rec.o.visible===false&&rec.visible)rec.o.visible=true;
    if(rec.scale&&rec.o.scale&&['grid-fins','legs','solar','mains','drogue'].includes(id)){
     const k=1-.25*Math.max(0,Math.min(1,c.deformation||0));
     rec.o.scale.set(rec.scale.x,rec.scale.y*k,rec.scale.z);
    }
   }


   const rec=list.find(r=>r.mesh&&r.material&&!Array.isArray(r.originalMaterial)&&
    r.material.emissive&&r.material.color);
   if(rec&&(c.char>.01||c.glow>.01)){
    if(!rec.clone&&rec.material.clone){
     rec.clone=rec.material.clone();


     rec.clone.onBeforeCompile=rec.material.onBeforeCompile;
     rec.clone.customProgramCacheKey=rec.material.customProgramCacheKey;
     rec.o.material=rec.clone;
     componentRegistry.clonedMaterials++;
    }
    if(rec.clone){
     const char=Math.max(0,Math.min(1,c.char||0));
     const base=rec.material.color;
     rec.clone.color.setRGB(base.r*(1-.72*char),base.g*(1-.72*char),
      base.b*(1-.72*char));
     const glow=Math.max(0,Math.min(1,c.glow||0));
     rec.clone.emissive.setRGB(glow,glow*.32,glow*.06);
     if('emissiveIntensity' in rec.clone)rec.clone.emissiveIntensity=1+2*glow;
    }
   }
  }
 }
 const exhaustNodes=[];walk98(booster,o=>{const engine=landingExhaustEngine(o.name);if(engine!==null)exhaustNodes.push({o,engine,prior:null});});
 let landingExhaustReport=null;
 let splashRing=null;


 try{if(T.RingGeometry&&T.MeshBasicMaterial&&T.Mesh&&T.DoubleSide&&parent){splashRing=new T.Mesh(new T.RingGeometry(0.55,1,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.8,side:T.DoubleSide,depthWrite:false}));splashRing.name='V60 splashdown ring';splashRing.rotation.x=-Math.PI/2;splashRing.renderOrder=4;splashRing.visible=false;parent.add(splashRing);L.splashRing=splashRing;}}catch(e){splashRing=null;}




 let aeroRig=null,aeroReport=null;const aeroDummy=T.Object3D?new T.Object3D():null;
 try{aeroRig=window.UniverseEntryAero?.createInstancedRig(T,48,'entry/aero family (instanced)');
  if(aeroRig&&parent){parent.add(aeroRig.mesh);L.aeroRig=aeroRig;}}catch(e){aeroRig=null;}





 let severCapRig=null,severCapReport=null;
 try{severCapRig=window.UniverseSeverDebris?.createCapRig(T,48);
  if(severCapRig&&parent){parent.add(severCapRig.mesh);L.severCapRig=severCapRig;}}catch(e){severCapRig=null;}
 function updateSeverCaps(st){
  const SD=window.UniverseSeverDebris;
  if(!severCapRig||!SD){severCapReport={instances:0,visible:false};return;}
  const summaries=st?.snap?.components||st?.returnSnap?.components||
   st?.physicalState?.componentSummaries||null;
  const caps=SD.capsFromSummaries(summaries);
  const axis=new T.Vector3(0,1,0);





  const anchor=(obj,dy)=>{
   if(!obj?.position||!parent)return null;
   obj.updateWorldMatrix?.(true,false);parent.updateWorldMatrix?.(true,false);
   const wq=obj.getWorldQuaternion(new T.Quaternion());
   const wp=obj.getWorldPosition(new T.Vector3())
    .add(axis.clone().applyQuaternion(wq).multiplyScalar(dy));
   const pq=parent.getWorldQuaternion(new T.Quaternion());
   return {position:parent.worldToLocal(wp.clone()),
    quaternion:pq.clone().invert().multiply(wq),
    worldPosition:wp,worldQuaternion:wq};};
  const anchors={center:anchor(L.s1,1),stage2:anchor(L.s2,0),
   capsule:anchor(L.s2,20.3)};
  severCapReport=SD.updateCapRig(severCapRig,caps,anchors,T);
  severCapReport.caps=caps.map(c=>c.planeId);
 }
 const wakeAxis=new T.Vector3(0,0,1),wakeDir=new T.Vector3();
 function updateAero(st){
  if(!aeroRig||!aeroDummy)return;
  const EA=window.UniverseEntryAero;let n=0;
  const put=(pos,kind,strength,width,length,turb)=>{
   if(!(strength>.02)||n>=aeroRig.capacity)return;
   aeroDummy.position.set(pos.x,pos.y,pos.z);
   const airborne=kind!=='spray'&&kind!=='dust';
   const vehicle=pos===L.s2.position?L.s2:L.s1;
   wakeDir.set(0,airborne&&vehicle===L.s2?-1:1,0);


   if(!airborne&&vehicle.quaternion)wakeDir.applyQuaternion(vehicle.quaternion);
   if(airborne){
    wakeDir.applyQuaternion(vehicle.quaternion);
    const weather=st?.snap?.weather, speed=vehicle===L.s1?st?.snap?.booster?.speedRel:st?.snap?.speedRel;
    if(speed>1){
     wakeDir.multiplyScalar(speed);wakeDir.x+=weather?.eastMps||0;wakeDir.z-=weather?.northMps||0;
     wakeDir.normalize();
    }
   }
   aeroDummy.quaternion.setFromUnitVectors(wakeAxis,wakeDir);
   aeroDummy.scale.set(Math.max(.1,width),Math.max(.1,width),Math.max(.1,length));
   aeroDummy.updateMatrix();aeroRig.mesh.setMatrixAt(n,aeroDummy.matrix);
   EA.packInstance(aeroRig,n,{kind,strength,turbulence:turb,seed:n*.37});n++;};
  const snap=st?.snap,ea=snap?.entryAero;
  if(ea?.vapourCone?.active)put(L.s2.position,'vapour',ea.vapourCone.strength,7,26,.25);
  if(ea?.gridFinVortex?.active){const v=ea.gridFinVortex;
   put({x:L.s1.position.x-2,y:L.s1.position.y,z:L.s1.position.z},'vortex',v.strength,1.2,v.lengthM,.5);
   put({x:L.s1.position.x+2,y:L.s1.position.y,z:L.s1.position.z},'vortex',v.strength,1.2,v.lengthM,.5);}
  const s2=ea?.byAssembly?.stage2;
  if(s2?.visible)put(L.s2.position,'plasma',s2.shockGlow,3.4,s2.wakeLengthM,.8);
  const core=ea?.byAssembly?.centre;
  if(core?.visible&&snap?.booster?.phase!=='attached')put(L.s1.position,'plasma',core.shockGlow,3.4,core.wakeLengthM,.8);
  if(st?.returnSnap){const sp=splashState(st.returnSnap);
   if(!window.UniverseRecovery&&sp.spray?.active)put(L.s2.position,'spray',Math.min(1,sp.spray.crownStrength*1.6),sp.spray.radiusM,Math.max(2,sp.spray.sprayHeightM),.6);
   if(sp.dust?.active)put(L.s2.position,'dust',sp.dust.debrisCue,sp.dust.dustRadiusM*.5,Math.max(2,sp.dust.dustRadiusM*.4),.7);}
  EA.finishRig(aeroRig,n,st?.t??st?.returnSnap?.t??0);
  aeroReport={instances:n,vapourCone:ea?.vapourCone||null,
   gridFinVortex:ea?.gridFinVortex||null,stage2:s2||null,
   budget:EA.budgetReport()};
 }






 let cutawayRig=null,cutawayReport=null,cutawayGhost=null;
 try{cutawayRig=window.UniverseCutaway?.createRig(T);
  if(cutawayRig&&parent){parent.add(cutawayRig.group);L.cutawayRig=cutawayRig;}}catch(e){cutawayRig=null;}
 const cutawayPlane=T.Plane&&T.Vector3?new T.Plane(new T.Vector3(0,0,1),0):null;
 function cutawayActive(){
  return window.UniverseLaunchCam?.mode?.()==='cutaway'||
   window.__destinationEyeStop==='cutaway';
 }
 function prepareCutaway(){
  const clones=cutawayGhost?.clones||new Map();
  const records=cutawayGhost?.records||[];
  const seen=new Set(records.map(r=>r.rec));
  for(const[key,list]of Object.entries(componentRegistry.groups)){
   const id=key.split(':')[1];
   if(!['structure','tank','nose','shell','interstage','solar'].includes(id))continue;
   for(const rec of list){
    if(seen.has(rec)||rec.skipVisual||!rec.mesh||
     Array.isArray(rec.originalMaterial)||!rec.originalMaterial?.clone)continue;
    let clone=clones.get(rec.originalMaterial);
    if(!clone){
     clone=rec.originalMaterial.clone();
     clone.onBeforeCompile=rec.originalMaterial.onBeforeCompile;
     clone.customProgramCacheKey=rec.originalMaterial.customProgramCacheKey;
     clone.transparent=true;clone.opacity=.30;clone.depthWrite=false;
     if(cutawayPlane){clone.clippingPlanes=[cutawayPlane];clone.clipShadows=false;}
     clone.needsUpdate=true;clones.set(rec.originalMaterial,clone);
    }
    records.push({rec,clone});seen.add(rec);
   }
  }
  cutawayGhost={clones,records,applied:cutawayGhost?.applied||false,
   groupCount:Object.keys(componentRegistry.groups).length};



  if(!T.Mesh||!T.CylinderGeometry)return[];
  const geo=prepareCutaway._geo||(prepareCutaway._geo=new T.CylinderGeometry(1,1,1,8,1,false));
  return[...clones.values()].map(m=>{const o=new T.Mesh(geo,m);
   o.name='cutaway shell clip variant (precompile)';return o;});
 }
 function setCutawayGhost(on){

  if(on&&(!cutawayGhost||cutawayGhost.groupCount!==
   Object.keys(componentRegistry.groups).length))prepareCutaway();
  const g=cutawayGhost;if(!g||g.applied===on)return;
  for(const{rec,clone}of g.records)
   rec.o.material=on?clone:(rec.clone||rec.originalMaterial);
  g.applied=on;
 }
 function updateCutaway(st){
  const CA=window.UniverseCutaway;
  const active=!!(CA&&cutawayRig&&cutawayActive());
  window.__cutawayActive=active;
  if(!active){
   if(cutawayGhost?.applied)setCutawayGhost(false);
   if(CA&&cutawayRig)CA.updateRig(cutawayRig,{active:false});
   if(cutawayRig?.group)cutawayRig.group.visible=false;
   if(cutawayReport?.active!==false)cutawayReport={active:false};
   return;
  }
  const snap=st?.snap,ret=st?.returnSnap;
  const summaries=snap?.components||ret?.components||
   st?.physicalState?.componentSummaries||null;
  const state=CA.cutawayState({active:true,summaries,
   propellant:snap?.propellant||null,
   capsuleFuelKg:ret?.propulsion?.fuelKg??
    st?.physicalState?.propulsion?.fuelKg??null,
   capacities:{stage1Kg:snap?.propellantCapacities?.stage1Kg,
    stage2Kg:snap?.propellantCapacities?.stage2Kg,
    capsuleKg:ret?.propulsion?.capacityKg??null},
   shieldRemaining:ret?.shieldRemaining??null});
  const axis=new T.Vector3(0,1,0);





  const anchor=(obj,dy)=>{
   if(!obj?.position||!parent)return null;
   obj.updateWorldMatrix?.(true,false);parent.updateWorldMatrix?.(true,false);
   const wq=obj.getWorldQuaternion(new T.Quaternion());
   const wp=obj.getWorldPosition(new T.Vector3())
    .add(axis.clone().applyQuaternion(wq).multiplyScalar(dy));
   const pq=parent.getWorldQuaternion(new T.Quaternion());
   return {position:parent.worldToLocal(wp.clone()),
    quaternion:pq.clone().invert().multiply(wq),
    worldPosition:wp,worldQuaternion:wq};};
  const destination=!!ret||flownCapsuleActive;
  const anchors=destination
   ?{capsule:anchor(flownGroup,0)}
   :{centre:anchor(L.s1,1),stage2:anchor(L.s2,0),
     capsule:anchor(L.s2,20.3)};
  const view=window.UniverseLaunchCam?.viewsSnapshot?.()?.cutaway;
  const dist=view?.dist||110;
  const lod=CA.lodForAngularSize(70/Math.max(12,dist)*900);
  const rigReport=CA.updateRig(cutawayRig,state,anchors,lod);
  if(cutawayPlane&&anchors.capsule){
   const cp=CA.clipPlaneState(view?.yaw);
   const normal=new T.Vector3(cp.normal[0],cp.normal[1],cp.normal[2])
    .applyQuaternion(anchors.capsule.worldQuaternion||anchors.capsule.quaternion);
   cutawayPlane.setFromNormalAndCoplanarPoint(normal,
    anchors.capsule.worldPosition||anchors.capsule.position);
  }
  setCutawayGhost(true);
  cutawayReport={active:true,label:state.label,counts:state.counts,
   levels:Object.fromEntries(Object.entries(state.levels)
    .map(([k,v])=>[k,v.fraction])),
   rigMeshes:rigReport.meshes,lod:lod.detail,
   ghostRecords:cutawayGhost?.records.length||0,
   ghostClones:cutawayGhost?.clones.size||0,
   budget:CA.budgetReport()};
 }
 function showSplash(x,y,z,speedMps,contactAgeS,upQuat){
  if(!T.RingGeometry||!T.MeshBasicMaterial||!T.Mesh||!T.DoubleSide)return false;
  if(!splashRing){
   splashRing=new T.Mesh(new T.RingGeometry(0.55,1,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.8,side:T.DoubleSide,depthWrite:false}));
   splashRing.name='V60 splashdown ring';splashRing.rotation.x=-Math.PI/2;splashRing.renderOrder=4;splashRing.visible=false;parent.add(splashRing);L.splashRing=splashRing;
  }



  const age=Math.max(0,Number.isFinite(contactAgeS)?contactAgeS:0);
  if(age>8){splashRing.visible=false;return true;}
  splashRing.position.set(x,y,z);
  splashRing.scale.setScalar(splashRadius(speedMps)*(1+age*.8));
  if(splashRing.material)splashRing.material.opacity=.8*Math.exp(-age/2.8);
  if(upQuat&&T.Vector3&&splashRing.quaternion){
   const up=new T.Vector3(0,1,0).applyQuaternion(upQuat).normalize();
   splashRing.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),up);
  }
  splashRing.visible=true;return true;
 }
 function update(st){
  if(qaResidencyHold)return;









  const H=window.UniverseCabinHero,_now=performance.now();
  if(H){const _camMode=window.UniverseLaunchCam?.mode?.()||'ground';
   const _cabinMs=['cabin','screens','window-fwd','window-side'].includes(_camMode)?200:2000;
   if(_now-(update._cabinAt||0)>=_cabinMs){update._cabinAt=_now;H.updateTelemetry(upper,H.launchData(st),_now);}}
  restoreVisibility();sceneLodRestore(true);
  for(const q of exhaustNodes)if(q.prior!==null){q.o.visible=q.prior;q.prior=null;}
  if(previewAction&&!st){
   const now=performance.now(),dt=previewStamp?Math.min(.1,(now-previewStamp)/1000):0;
   previewStamp=now;mixer.update(dt);heavyFollow(null);return;
  }
  if(!st&&splashRing)splashRing.visible=false;
  const fractions=clipFractions(st);
  let poseChanged=false;
  for(const name of MISSION_CLIPS){

   const procedural=/Ignition_And_Exhaust|Baked_water|Water_visibility|Parachute_compartment/.test(name);
   if(pose(name,procedural?0:fractions[name]))poseChanged=true;
  }
  if(poseChanged){mixer.update(0);mixerEvaluations++;}else mixerSkipped++;
  const central=st?.sep&&st?.snap?.booster?.phase==='landingburn';
  const liveExhaust=L.flame?.userData?.isFlamePlume&&!!L.flame.userData.gasVolume;
  for(const q of exhaustNodes){const _eng=st?.snap?.components?.center?.components?.find(c=>c.id==='merlin-'+q.engine);const _dead=_eng&&(_eng.shutdown||_eng.destroyed||_eng.detached||_eng.actualThrottle<=0);if(!st||st.t<0||st.done||!(st.sep?st.snap?.booster?.throttle>.02:st.snap?.throttle>.02)||liveExhaust||(central&&q.engine!==1)||_dead){q.prior=q.o.visible;q.o.visible=false;}}
  landingExhaustReport={landingBurn:!!central,centerEngine:1,matchedNodes:exhaustNodes.length,outerNodesHidden:central?exhaustNodes.filter(q=>q.engine!==1&&!q.o.visible).length:0};

  follow(booster,L.s1,b);follow(upper,L.s2,u);heavyFollow(st);
  if(L.s1.userData.legs)L.s1.userData.legs.forEach(x=>x.visible=false);
  upper.visible=st?.returnSnap?true:L.s2.visible;




  booster.visible=!st?.returnSnap;

  if(stage2Visual){
   if(st?.snap?.escape){var _escAge=(st.snap.escape.elapsed||0)+(st.dragonSepT!==undefined&&st.snap.t!==undefined?Math.max(0,st.snap.t-st.dragonSepT):0);s2Sep.apply(_escAge,'escape');}
   else if(st?.returnSnap)s2Sep.retire();
   else if(flownCapsuleActive){ }
   else if(st?.dragonSepT!==undefined&&st?.snap)s2Sep.apply(Math.max(0,st.snap.t-st.dragonSepT),'separating');
   else if(!st||st.t<0||!st.sep)s2Sep.reset();
  }
  if(st&&st.returnSnap){
   var sp=splashState(st.returnSnap);
   if(!window.UniverseRecovery&&sp.visible)showSplash(L.s2.position.x,L.s2.position.y,L.s2.position.z,st.returnSnap.contactSpeedMps??st.returnSnap.speedRel??0,st.returnSnap.contactAgeS||0,L.s2.quaternion);
  }
  updateAero(st);
  applyComponentSummaries(st?.snap?.components||st?.returnSnap?.components||st?.physicalState?.componentSummaries||null);
  if(st?.returnSnap)applyCanopyCount204(upper,st.returnSnap);
  updateSeverCaps(st);
  updateCutaway(st);
  if(returnVisual){
   if(st?.returnSnap){const wanted=getWorldPosition98(L.s2,new T.Vector3()),actual=localToWorld98(returnVisual.body,returnVisual.capsuleCenter.clone());const delta=worldToLocal98(upper.parent,wanted).sub(worldToLocal98(upper.parent,actual));upper.position.add(delta);updateMatrixWorld98(upper,true);}
   returnVisual.set(st?.returnSnap||null);
   returnVisual.draco?.update(st?.returnSnap?Object.assign({},globalThis.UniverseDraco?.command(st.returnSnap.propulsion)||{ports:[]},{ventRateKgS:st.returnSnap.ventRateKgS||0}):st?.snap?.escape,st?.returnSnap?.t??st?.snap?.t??0);
  }
 }
 function preview(name){
  if(hasColdPayload()){streamLoading(true);geometryResidency.restoreAll().then(ok=>{streamLoading(false);if(ok)preview(name);});return false;}
  restoreVisibility();sceneLodRestore();heavyLodRestore();coldManager.update([]);
  mixer.stopAllAction();poseCache.reset();previewAction=null;previewStamp=0;
  if(!name){update(null);return false;}
  const clip=gltf.animations.find(c=>c.name===name);
  if(!clip){update(null);return false;}
  previewAction=mixer.clipAction(clip);previewAction.reset();previewAction.paused=false;previewAction.enabled=true;previewAction.setLoop(T.LoopRepeat,Infinity);previewAction.clampWhenFinished=false;previewAction.play();
  return true;
 }






 const lights=[];if(production||mobile||productionConstrained)walk98(root,o=>{if(o.isPointLight&&o.name!=='V60_return_plasma_light')lights.push(o);});
 let lastLight=0,lightBudget190={total:lights.length,visible:0,budget:6};
 function registerCloneLights190(cloneRoot){let added=0;walk98(cloneRoot,o=>{if(o.isPointLight&&o.name!=='V60_return_plasma_light'&&!lights.includes(o)){lights.push(o);added++;}});if(added)lightBudget190.total=lights.length;return added;}
 function updateLighting(cam,force=false){if(!lights.length)return;const now=performance.now();if(!force&&now-lastLight<500)return;lastLight=now;const p=new T.Vector3();const eye=cam?.position||L.padPos||new T.Vector3();const sorted=lights.map(o=>({o,d:getWorldPosition98(o,p).distanceToSquared(eye)})).sort((a,b)=>a.d-b.d);let vis=0;sorted.forEach(({o},i)=>{o.visible=i<6;if(o.visible)vis++;});lightBudget190={total:lights.length,visible:vis,budget:6};}
 updateLighting(null,true);
 const balanceLights276=createSurfaceLightBudget276(T,root,lights,parent);
 function balanceSurfaceLights(){
  lightBudget190.reserve=balanceLights276();
  return lightBudget190.reserve;
 }







let flownCapsuleActive=false;
const flownGroup=new T.Group();flownGroup.name='Flown Crew Dragon (one model)';
const flownHome={parent:upper.parent,local:{p:upper.position.clone(),q:upper.quaternion.clone(),s:upper.scale.clone()}};
if(upper.parent){upper.parent.add(flownGroup);flownGroup.add(upper);}
const flownBase=upper.position.clone(),flownCenter=new T.Vector3();
const flownClip=actions['V26_Parachute_compartment_and_deployment'],flownNoseClip=actions['V26_Dragon_nose_cone_open'],flownHatchClip=actions['V26_Dragon_hatch_open_close'];
let flownPoseKey=null,flownNoseReset=false;
function flownPose(state){
 upper.quaternion.copy(authoredUpperQ);upper.scale.copy(authoredUpperS);
 for(const [n,a] of Object.entries(actions))if(a&&a!==flownClip&&a!==flownNoseClip&&a!==flownHatchClip)a.enabled=false;
 const snapshot=physicalReturnSnapshot(state);if(!snapshot)return null;
 const fraction=clipFractions({returnSnap:snapshot})['V26_Parachute_compartment_and_deployment'],clean=!snapshot.failure&&!snapshot.stain&&!snapshot.glow&&fraction===0&&!(returnVisual.glowValue?.()>.01);
 if(!flownNoseReset||['entry','drogue','main','impact','sea-level-contact'].includes(snapshot.phase)){flownNoseReset=true;for(const c of [flownNoseClip,flownHatchClip])if(c){c.enabled=true;c.play();c.paused=true;c.time=0;}mixer.update(0);}
 const coldKey=clean&&!cutawayActive()?coldPoseKey220(snapshot):null;
 if(coldKey&&flownPoseKey===coldKey){updateCutaway({returnSnap:snapshot,physicalState:state});return {...returnVisual.report(),variant:'flown',clip:'V26_Parachute_compartment_and_deployment',clipFraction:0,drogueFraction:0,mainFraction:0};}
 flownPoseKey=coldKey;
 if(flownClip){flownClip.enabled=true;flownClip.play();flownClip.paused=true;flownClip.time=window.UniverseRecovery?0:fraction*flownClip.getClip().duration;mixer.update(0);}
 upper.position.copy(flownBase);updateWorldMatrix98(flownGroup,true,true);applyComponentSummaries(snapshot.components);applyCanopyCount204(upper,snapshot);  updateCutaway({returnSnap:snapshot,physicalState:state});   returnVisual.set(snapshot);returnVisual.draco?.update(Object.assign({},state.propulsion?.dracoAllocation||globalThis.UniverseDraco?.command(state.propulsion)||{ports:[]},{ventRateKgS:(state.elapsed||0)<=(state.propulsion?.ventUntilElapsed||-1)?(state.propulsion?.ventRateKgS||0):0}),state.elapsed||0);
 localToWorld98(returnVisual.body,flownCenter.copy(returnVisual.capsuleCenter));worldToLocal98(flownGroup,flownCenter);upper.position.sub(flownCenter);updateWorldMatrix98(flownGroup,true,true);
 return {...returnVisual.report(),variant:'flown',clip:'V26_Parachute_compartment_and_deployment',clipFraction:fraction,drogueFraction:snapshot.drogueFraction,mainFraction:snapshot.mainFraction,heatWm2:snapshot.heatWm2,speedRel:snapshot.speedRel,temperatureK:snapshot.temperatureK};
}
const flownCabinCamera=find98(upper,'V33_Cabin_camera');
const flownCapsule={group:flownGroup,draco:returnVisual?.draco||null,glowValue:()=>returnVisual?.glowValue?.()??0,pose:flownPose,stage2Separation:function(ageS){return s2Sep.apply(ageS,'separating');},variant:'flown',flown:true,finishReport:detailReport,cabinHeroReport,cabinCamera:flownCabinCamera?.isPerspectiveCamera?flownCabinCamera:null,updateCockpit:data=>window.UniverseCabinHero?.updateTelemetry(upper,data),cockpitReport:()=>window.UniverseCabinHero?.telemetryReport(upper)};
flownGroup.userData.vehicleIdentity='LUNX-Crew-Dragon-V60';
function flownCapsuleModel(){if(!returnVisual)return null;restoreVisibility();sceneLodRestore();heavyLodRestore();upper.visible=true;updateLighting(null,true);  flownCapsuleActive=true;return flownCapsule;}
function resetFlownCapsule(){flownCapsuleActive=false;flownPoseKey=null;flownNoseReset=false;if(flownHome.parent&&flownGroup.parent!==flownHome.parent)flownHome.parent.add(flownGroup);flownGroup.position.set(0,0,0);flownGroup.quaternion.identity();flownGroup.scale.setScalar(1);flownGroup.visible=true;delete flownGroup.userData.worldKind;delete flownGroup.userData._slewAt;delete flownGroup.userData._slewSimAt;delete flownGroup.userData._slewOwner;  upper.position.copy(flownHome.local.p);upper.quaternion.copy(flownHome.local.q);upper.scale.copy(flownHome.local.s);s2Sep.reset();updateMatrixWorld98(flownGroup,true);return true;}
 L.model={
  update,preview,upperRoot:()=>upper,   restoreInspectionDetail(){restoreVisibility();sceneLodRestore();heavyLodRestore();sceneryLOD?.restore();},contextRestored(){try{return sceneLod?.contextRestored?.()||0;}catch(e){return 0;}},cockpitReport:()=>window.UniverseCabinHero?.telemetryReport(upper),applyRenderBudget,renderBudget:()=>({...renderBudget,mixerEvaluations,mixerSkipped,sceneLod:sceneLodReport(),sceneryLOD:sceneryLOD?.report()||null,gpuRelease:{...coldManager.report(),detailColdRoots},geometryStreaming:geometryResidency?.report()||null,streamGate:{...streamGateInfo},predictivePaging:{requests:prefetchRequests,active:prefetchAssembly?.kind||null},upperStage:stage2Report()}),landingExhaustReport:()=>landingExhaustReport,componentRegistryReport,applyComponentSummaries,

  precompileObjects:()=>[splashRing,aeroRig?.mesh,severCapRig?.mesh,...(cutawayRig?.precompileObjects||[]),...(returnVisual?.precompileObjects||[]),...(returnVisual?.draco?.precompileObjects||[])].filter(Boolean),
  entryAeroReport:()=>aeroReport,prepareCutaway,cutawayReport:()=>cutawayReport,
  severCapReport:()=>severCapReport,
  flameAligned,batchStats,updateLighting,balanceSurfaceLights,lightBudgetReport:()=>({...lightBudget190}),detailReport,cabinHeroReport,returnVisual,

  stage2SeparationLaunch(ageS){return s2Sep.apply(ageS,'separating');},
  stage2SeparationReport(){return s2Sep.report();},
  clips:gltf.animations.map(x=>x.name),
  missionClips:Object.keys(actions),
  legacyDisposed:L.legacyDisposed,
  splashAt:function(x,y,z,speedMps){return showSplash(x,y,z,speedMps);},
  heavy:{setVehicle:setHeavyVehicle,report:heavyReport,vehicle:()=>heavyState.vehicle,cores:()=>heavyState.cores},
  disposeSceneryLOD(){sceneryLOD?.dispose();},
  pumpDisposeQueues(){const a=coldManager.pumpDispose();const b=geometryResidency?.pumpEvict?.()||0;return {disposed:a,evicted:b,disposeQueued:coldManager.report().disposeQueued,evictQueued:geometryResidency?.report().evictQueued||0};},evictionPending(){return (coldManager.report().disposeQueued||0)+(geometryResidency?.report().evictQueued||0);},








  distanceResidency(distanceM){const d=Number.isFinite(distanceM)?Math.max(1,distanceM):Infinity;let culled=0,admitted=0;const now=performance.now();const demand=new Map();
   for(const a of renderAssemblies){if(a.kind==='upper')continue;const radius=Math.max(1,a.radius||1);const pixels=2*radius*1000/Math.max(1,d-radius);
    if(pixels<0.5){if(!a.culled){a.culled=true;culled++;}a.coldSince=now-12001;if(a.o){if(!visibilitySaved.has(a.o))visibilitySaved.set(a.o,authoredVisible(a.o));a.o.visible=false;}}
    else if(pixels>1.25&&a.culled){a.culled=false;a.coldSince=undefined;admitted++;if(a.o){if(visibilitySaved.has(a.o)){a.o.visible=visibilitySaved.get(a.o);visibilitySaved.delete(a.o);}demand.set(a.o,20);}}}
   coldManager.setDisposeMaterials?.(true);lastColdScan=0;coldScan(now,true,demand);
   return {distanceM:d,culled,admitted,disposeQueued:coldManager.report().disposeQueued,evictQueued:geometryResidency?.report().evictQueued||0};},
  flownCapsule:flownCapsuleModel,resetFlownCapsule,
  reset(){resetComponentRegistry();resetFlownCapsule();streamLoading(false);coldManager.setDisposeMaterials?.(false);  sceneryLOD?.restore();for(const t of originalResources.textures)if(t.source?.v60StreamSource?.assembly==='upper')streamImages.delete(t.source);geometryResidency?.clearRetired?.();stage2RetiredAt=null;stage2Cold=false;stage2WasRetired=false;if(hasColdPayload())geometryResidency.scan([],false); previewAction=null;if(clipSelect)clipSelect.value='';mixer.stopAllAction();poseCache.reset();s2Sep.reset();update(null);}
 };


 if(geometryResidency&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('v60stream')==='1'){
  L.model.qaStreamCycle=async(assembly='booster')=>{
   const target=assembly==='upper'?stage2Visual:booster;
   if(!target||assembly==='upper'&&!stage2Only.size)throw Error('Unverified independent '+assembly+' geometry');
   const candidates=new Set(),protectedGeometries=new Map();
   walk98(target,o=>{const g=o.geometry;if(g?.userData?.v60StreamSource?.assembly===assembly&&originalResources.geometries.has(g)&&g.attributes.position&&stage2Policy(g,g.userData.v60StreamSource))candidates.add(g);});
   if(assembly==='upper')walk98(upper,o=>{if(o.geometry?.attributes?.position&&!stage2Nodes.has(o))protectedGeometries.set(o.geometry,o.geometry.attributes.position);});
   async function digest(g){
    const parts=Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b));if(g.index)parts.push(['index',g.index]);
    const out=[];for(const [key,a] of parts){const buf=a.array;const hash=await crypto.subtle.digest('SHA-256',new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength));out.push([key,a.itemSize,a.normalized,Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')]);}return JSON.stringify(out);
   }

   const mipFingerprints=new Map();
   async function mipDigest(t){
    const out=[];for(const m of t.mipmaps||[]){const a=m.data;const hash=await crypto.subtle.digest('SHA-256',new Uint8Array(a.buffer,a.byteOffset,a.byteLength));out.push([m.width,m.height,Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')]);}return JSON.stringify(out);
   }
   const textureCandidates=new Set();
   walk98(target,o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const t of Object.values(m))if(t?.isCompressedTexture&&t.source?.v60StreamSource?.compressed&&streamImages.has(t.source))textureCandidates.add(t);});
   for(const t of textureCandidates)if(t.mipmaps?.length)mipFingerprints.set(t,await mipDigest(t));
   const before=geometryResidency.report(),fingerprints=new Map();
   for(const g of [...candidates].slice(0,8))fingerprints.set(g,await digest(g));
   if(!fingerprints.size)throw Error('No eligible original geometry for '+assembly);
   const prior=target.visible;qaResidencyHold=true;target.visible=false;streamLoading(true);
   try{
    coldManager.update([target]);geometryResidency.scan([target]);
    const evicted=geometryResidency.report(),gpuEvicted=coldManager.report();
    const evictedMips=[...mipFingerprints].filter(([t])=>!t.mipmaps.length);
    if(evicted.coldGeometries<=0||evicted.evicted<=before.evicted)throw Error('No real '+assembly+' geometry evicted');
    for(const [g,p] of protectedGeometries)if(g.attributes.position!==p)throw Error('Active Dragon geometry changed during upper-stage unloading');
    if(!await geometryResidency.restoreAll())throw Error('Original '+assembly+' restoration incomplete');
    for(const [g,hash] of fingerprints)if(await digest(g)!==hash)throw Error('Restored source bytes changed');
    for(const [t,hash] of evictedMips)if(await mipDigest(t)!==hash)throw Error('Restored compressed mip bytes changed');
    for(const [g,p] of protectedGeometries)if(g.attributes.position!==p)throw Error('Active Dragon geometry changed during restoration');
    return {assembly,before,evicted,gpuEvicted,restored:geometryResidency.report(),protectedGeometryCount:protectedGeometries.size,stage2ImagesEligible:stage2Images.size,verifiedGeometrySamples:fingerprints.size,verifiedCompressedTextures:evictedMips.length};
   }finally{coldManager.update([]);target.visible=prior;qaResidencyHold=false;streamLoading(false);}
  };
 }





 batchStats.frozenTransforms=freezeRigid(T,root,gltf.animations,[booster,upper,lz,stage2Visual]);
 L.model.reset();root.visible=true;
};})();
