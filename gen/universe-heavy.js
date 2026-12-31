








































(function (root) {
  'use strict';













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

  var DIMS = {
    stackHeightM: 70,
    widthAcrossCoresM: 12.2,
    coreDiameterM: 3.66,
    coreRadiusM: 1.83,
    coreSpacingM: 4.27,
    sideBoosterLengthM: 42.6,
    noseConeHeightM: 2.7,
    noseConeBaseM: 39.9,
    padSeparationM: 300,

    strutGapM: 0.61,
    strutHeightsM: [4.2, 46.7]
  };

  var CORE_IDS = ['side-left', 'centre', 'side-right'];
  var VEHICLES = ['falcon9', 'falcon-heavy'];

  function isHeavyVehicle(v) { return v === 'falcon-heavy'; }
  function clamp01(x) {
    x = Number(x);
    return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  }







  function plumePlan(snap) {
    var cores = (snap && Array.isArray(snap.cores)) ? snap.cores : [];
    var plan = { cores: {}, upper: { engines: 0, throttle: 0 },
      totalMerlinPlumes: 0, vehicle: (snap && snap.vehicle) || 'falcon9' };
    cores.slice(0, 64).forEach(function (core) {
      if (!core || CORE_IDS.indexOf(core.id) < 0) return;
      var engines = Math.max(0, Math.min(9,
        Math.floor(Number(core.enginesLit) || 0)));
      var throttle = engines > 0 ? clamp01(core.throttle) : 0;
      if (throttle <= 0.02) engines = 0;
      plan.cores[core.id] = {
        engines: engines, throttle: throttle,
        phase: core.phase || null,
        altitudeM: Number.isFinite(core.altitude) ? core.altitude : 0,
        speedRelMps: Number.isFinite(core.speedRel) ? core.speedRel : 0
      };
    });



    plan.totalMerlinPlumes = 0;
    for (var cid in plan.cores) plan.totalMerlinPlumes += plan.cores[cid].engines;
    if (snap && snap.phase === 'ascent-s2' && clamp01(snap.throttle) > 0.02) {
      plan.upper = { engines: 1, throttle: clamp01(snap.throttle) };
    }
    return plan;
  }









  var HEAVY_PROVEN_FLOWN_KG = 38030;
  function liftWarning(input) {
    var inp = input || {};
    var flown = Number.isFinite(Number(inp.flownMassKg)) ? Number(inp.flownMassKg) : 0;
    var kit = Number.isFinite(Number(inp.kitKg)) ? Number(inp.kitKg) : 0;


    if (!Number.isFinite(Number(inp.flownMassKg)) && kit > 0) {
      return { warn: true, text: 'capsule mass flown is not a finite ' +
        'number including declared kit; physics decides' };
    }
    if (isHeavyVehicle(inp.vehicle)) {
      if (flown > HEAVY_PROVEN_FLOWN_KG) {
        return { warn: true, text: 'capsule mass flown ' +
          Math.round(flown).toLocaleString('en-US') +
          ' kg including declared kit; beyond the heaviest proven ' +
          'recoverable ship (38,030 kg flown) — 42,030 kg flown ' +
          'cannot reach parking orbit in the model, physics decides' };
      }
      if (kit > 0) {
        return { warn: false, text: 'capsule mass flown ' +
          Math.round(flown).toLocaleString('en-US') +
          ' kg including declared kit; Heavy lifts this mass to ' +
          'parking orbit in the model at Reserve 30 t/core (the ' +
          '37,987 kg flown round-trip Moon ship reaches orbit)' };
      }
      return { warn: false, text: null };
    }
    if (kit > 0) {
      return { warn: true, text: 'capsule mass flown ' +
        Math.round(flown).toLocaleString('en-US') +
        ' kg including declared kit; Falcon may not reach orbit — ' +
        'physics decides (lower Reserve helps lift, or select ' +
        'Falcon Heavy)' };
    }
    return { warn: false, text: null };
  }











  function reserveExplicitCurrent(explicitAtMs, lastIgnitionAtMs) {
    return Number.isFinite(explicitAtMs) && explicitAtMs > 0 &&
      explicitAtMs > (Number(lastIgnitionAtMs) || 0);
  }
  function reserveCorrectionDecision(input) {
    var inp = input || {};
    var reserveT = Number(inp.reserveT);
    if (!isHeavyVehicle(inp.vehicle)) return { correct: false, reason: 'not-heavy' };
    if (!(Number(inp.flownMassKg) > 27000)) return { correct: false, reason: 'light' };
    if (!Number.isFinite(reserveT) || reserveT <= 30) return { correct: false, reason: 'proven' };
    if (inp.explicitCurrent) return { correct: false, reason: 'explicit-current' };
    return { correct: true, reserveT: 30, fromT: reserveT, reason: 'stale-or-default' };
  }





  function followSelection(id, vehicle) {
    if (id === 'dragon') return { follow: 'dragon', controlBooster: null };
    if (CORE_IDS.indexOf(id) >= 0) {
      if (!isHeavyVehicle(vehicle) && id !== 'centre') {
        return { follow: 'centre', controlBooster: 'centre',
          note: 'Falcon 9 has one booster' };
      }
      return { follow: id, controlBooster: id };
    }
    return { follow: 'centre', controlBooster: 'centre' };
  }



  function coreLabel(id) {
    return id === 'side-left' ? 'Left booster'
      : id === 'side-right' ? 'Right booster'
      : id === 'centre' ? 'Centre booster' : 'Booster';
  }







  function padSitePositions(padPos, dirH) {
    if (!padPos || !dirH || !Number.isFinite(padPos.x) ||
        !Number.isFinite(padPos.y) || !Number.isFinite(padPos.z) ||
        !Number.isFinite(dirH.x) || !Number.isFinite(dirH.z))
      return { 'LZ-1': { x: 0, y: 0, z: 0, downrangeM: -DIMS.padSeparationM / 2 },
        'LZ-2': { x: 0, y: 0, z: 0, downrangeM: DIMS.padSeparationM / 2 } };
    function at(downrangeM) {
      return {
        x: padPos.x + dirH.x * downrangeM,
        y: padPos.y,
        z: padPos.z + dirH.z * downrangeM,
        downrangeM: downrangeM
      };
    }
    return { 'LZ-1': at(-DIMS.padSeparationM / 2),
      'LZ-2': at(DIMS.padSeparationM / 2) };
  }















  var SIDE_SEP229B = { separationMps: 1.6, strokeS: 0.8 };
  function sideCoreDriftM(ageS) {
    var t = Math.max(0, Number(ageS) || 0), T = SIDE_SEP229B.strokeS;
    var g = t >= T ? t - T / 2
      : t / 2 - T * Math.sin(Math.PI * t / T) / (2 * Math.PI);
    return SIDE_SEP229B.separationMps * g;
  }
  function sideCoreLateralOffsetM(ageS) {
    return DIMS.coreSpacingM + sideCoreDriftM(ageS);
  }







  function sideCoreSeparationPose(input) {
    var inp = input || {};
    var side = inp.side === 'side-left' ? -1 : 1;
    var ageS = Math.max(0, Number(inp.ageS) || 0);
    var T = SIDE_SEP229B.strokeS;
    var f = ageS >= T ? 1 : ageS <= 0 ? 0
      : (1 - Math.cos(Math.PI * ageS / T)) / 2;
    var mSide = Math.max(1, Number(inp.sideMassKg) || 30000);
    var mCentre = Math.max(1, Number(inp.centreMassKg) || 90000);
    var mu = mSide * mCentre / (mSide + mCentre);
    var J = mu * SIDE_SEP229B.separationMps;
    var vel = Array.isArray(inp.velocity) ? inp.velocity : [0, 0, 0];
    var omega = Array.isArray(inp.angularVelocity)
      ? inp.angularVelocity : [0, 0, 0];
    var offset0 = [side * DIMS.coreSpacingM, 0, 0];

    var inherited = [vel[0] + omega[1] * offset0[2] - omega[2] * offset0[1],
      vel[1] + omega[2] * offset0[0] - omega[0] * offset0[2],
      vel[2] + omega[0] * offset0[1] - omega[1] * offset0[0]];
    var cgY = Number.isFinite(inp.cgYM) ? inp.cgYM : 21;
    var imbalance = Number.isFinite(inp.pusherImbalance)
      ? inp.pusherImbalance : 0.02;
    var inertia = Math.max(1e-6, Number(inp.inertiaKgM2) ||
      mSide * 120);




    var foreArm = DIMS.strutHeightsM[1] - cgY;
    var aftArm = DIMS.strutHeightsM[0] - cgY;
    var meanArm = (Math.abs(foreArm) + Math.abs(aftArm)) / 2;
    var torqueImpulseZ = -side * J * imbalance * meanArm;
    var dOmegaZ = Math.max(-0.5, Math.min(0.5,
      torqueImpulseZ / inertia)) || 0;
    var g = ageS >= T ? ageS - T / 2
      : ageS / 2 - T * Math.sin(Math.PI * ageS / T) / (2 * Math.PI);
    return {
      side: inp.side || 'side-right', ageS: ageS,
      phase: ageS <= 0 ? 'attached' : ageS < T ? 'pushing'
        : 'coast-drift',
      lateralOffsetM: sideCoreLateralOffsetM(ageS),
      driftM: sideCoreDriftM(ageS),
      impulseNs: J, peakForceN: J * Math.PI / (2 * T),
      position: [offset0[0] + inherited[0] * ageS +
          side * (J / mSide) * g,
        inherited[1] * ageS, inherited[2] * ageS],
      velocity: [inherited[0] + side * (J / mSide) * f,
        inherited[1], inherited[2]],
      centreDeltaVMps: -side * (J / mCentre) * f,
      angularVelocity: [omega[0], omega[1],
        omega[2] + dOmegaZ * f],
      tipOffRad: dOmegaZ * g,
      separationRateMps: SIDE_SEP229B.separationMps * f
    };
  }












  var MAX_COLLECT_NODES = 250000, MAX_MATERIAL_KEYS = 4096;
  function collectResources(obj, into) {
    into = into || { geometries: new Set(), materials: new Set(),
      textures: new Set(), meshes: 0, nodes: 0 };
    if (into.truncated == null) into.truncated = 0;
    if (into.sharedSkipped == null) into.sharedSkipped = 0;
    if (into.collectionTruncated == null) into.collectionTruncated = 0;
    if (!obj || typeof obj !== 'object') return into;
    var seen = new Set(), stack = [obj], walked = 0;
    while (stack.length) {
      var o = stack.pop();
      if (!o || typeof o !== 'object') continue;
      if (seen.has(o)) { into.sharedSkipped++; continue; }
      if (walked >= MAX_COLLECT_NODES) { into.truncated += 1 + stack.length; break; }
      seen.add(o); walked++;
      into.nodes++;
      if (o.isMesh) into.meshes++;
      if (o.geometry) into.geometries.add(o.geometry);
      var materials = Array.isArray(o.material) ? o.material
        : o.material ? [o.material] : [];
      if (materials.length > MAX_MATERIAL_KEYS) {
        into.collectionTruncated += materials.length - MAX_MATERIAL_KEYS;
        materials = materials.slice(0, MAX_MATERIAL_KEYS);
      }
      materials.forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        into.materials.add(m);
        var keys = Object.keys(m);
        if (keys.length > MAX_MATERIAL_KEYS) {
          into.collectionTruncated += keys.length - MAX_MATERIAL_KEYS;
          keys = keys.slice(0, MAX_MATERIAL_KEYS);
        }
        keys.forEach(function (k) {
          var v = m[k];
          if (v && v.isTexture) into.textures.add(v);
        });
        if (m.uniforms && typeof m.uniforms === 'object') {
          var ukeys = Object.keys(m.uniforms);
          if (ukeys.length > MAX_MATERIAL_KEYS) {
            into.collectionTruncated += ukeys.length - MAX_MATERIAL_KEYS;
            ukeys = ukeys.slice(0, MAX_MATERIAL_KEYS);
          }
          ukeys.forEach(function (k) {
            var v = m.uniforms[k] && m.uniforms[k].value;
            if (v && v.isTexture) into.textures.add(v);
          });
        }
      });
      var kids = Array.isArray(o.children) ? o.children : [];
      for (var i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
    }
    return into;
  }







  function residencyEstimate(roots) {
    var res = { geometries: new Set(), materials: new Set(),
      textures: new Set(), meshes: 0, nodes: 0,
      truncated: 0, sharedSkipped: 0, collectionTruncated: 0 };
    var rootList = Array.isArray(roots) ? roots : [];
    if (rootList.length > 1024) { res.truncated += rootList.length - 1024; rootList = rootList.slice(0, 1024); }
    rootList.forEach(function (r) { collectResources(r, res); });
    var geometryBytes = 0;
    res.geometries.forEach(function (g) {
      var attrs = g.attributes || {};
      Object.keys(attrs).forEach(function (k) {
        var a = attrs[k];
        if (a && a.array && a.array.byteLength) {
          geometryBytes += a.array.byteLength;
        }
      });
      if (g.index && g.index.array) geometryBytes += g.index.array.byteLength;

      if (g.userData?.cpuRelease195?.state === 'released') geometryBytes += g.userData.cpuRelease195.bytes || 0;
    });
    var textureBytes = 0;
    res.textures.forEach(function (t) {
      if (Array.isArray(t.mipmaps) && t.mipmaps.length &&
          t.mipmaps[0] && t.mipmaps[0].data) {
        var mips = t.mipmaps;
        if (mips.length > 64) { res.collectionTruncated += mips.length - 64; mips = mips.slice(0, 64); }
        mips.forEach(function (m) {
          if (m && m.data && m.data.byteLength) textureBytes += m.data.byteLength;
        });
        return;
      }
      var img = t.image || (t.source && t.source.data);
      var w = img && img.width, h = img && img.height;
      if (w > 0 && h > 0) textureBytes += w * h * 4 * 4 / 3;
    });
    return {
      nodes: res.nodes, meshes: res.meshes,
      geometries: res.geometries.size, materials: res.materials.size,
      textures: res.textures.size,
      geometryMiB: geometryBytes / 1048576,
      textureMiB: textureBytes / 1048576,
      totalMiB: (geometryBytes + textureBytes) / 1048576,
      truncated: res.truncated, sharedSkipped: res.sharedSkipped,
      collectionTruncated: res.collectionTruncated
    };
  }







  function cloneBoosterCore(boosterRoot, id) {
    if (!boosterRoot || typeof boosterRoot.clone !== 'function') return null;





    var sourceNodes = [], cloneNodes = [], cloneStats = {};
    var clone = clone98(boosterRoot, cloneStats, sourceNodes, cloneNodes);
    if (!clone) return null;
    clone.name = 'Falcon Heavy ' + id + ' core (shared V60 booster)';
    clone.userData.heavyCoreId = id;








    for (var i = 0; i < cloneNodes.length; i++) {
      var s = sourceNodes[i], c = cloneNodes[i];







      if (c && c.isPointLight && c.userData && c.userData.census282)
        delete c.userData.census282;
      if (s && c && s.isInstancedMesh && c.isInstancedMesh) {
        c.instanceMatrix = s.instanceMatrix;
        if (s.instanceColor) c.instanceColor = s.instanceColor;
        c.count = s.count;
      }
    }
    return { root: clone, sourceNodes: sourceNodes,
      cloneNodes: cloneNodes, id: id,
      cloneSharedSkipped: cloneStats.sharedSkipped || 0,
      cloneTruncated: cloneStats.truncated || 0 };
  }






  function mirrorTransforms(core, indices) {
    if (!core) return 0;
    var copied = 0;
    (indices || []).forEach(function (i) {
      var s = core.sourceNodes[i], c = core.cloneNodes[i];
      if (!s || !c || s === core.sourceNodes[0]) return;
      c.position.copy(s.position);
      c.quaternion.copy(s.quaternion);
      c.scale.copy(s.scale);
      if (c.matrixAutoUpdate === false && c.updateMatrix) c.updateMatrix();
      copied++;
    });
    return copied;
  }






















  var _constrainedLOD = typeof navigator !== 'undefined' &&
    (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') ||
     (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4));
  var LOD = _constrainedLOD ? {
    merlinHidePx: 140, merlinShowPx: 170, merlinMinDistM: 0,
    detailHidePx: 3, detailShowPx: 7.5
  } : {
    merlinHidePx: 90, merlinShowPx: 110, merlinMinDistM: 45,
    detailHidePx: 0.5, detailShowPx: 1.25
  };
  var EFFECT_RE = /flame|exhaust|plume|smoke|water|deluge/i;
  var ENGINE_NAME_RE = /turbopump|injector|engine|merlin|octaweb|gimbal/i;





  function classifyBoosterMesh(info) {
    var o = info || {};
    var name = o.name || '';
    if (EFFECT_RE.test(name)) return null;
    var fin = o.fin || null;
    if ((fin && (fin.bellExterior || fin.kind === 'bell' ||
        fin.region === 'vacuum')) || /nozzle|bell/i.test(name)) return null;
    var isMerlin = false;
    if (fin && fin.region === 'merlin' &&
        (fin.kind === 'engine' || fin.kind === 'pipe' ||
         fin.kind === 'fastener')) isMerlin = true;
    else if (fin && !fin.region && fin.kind === 'engine') isMerlin = true;
    else if ((!fin || !fin.kind) && !/nozzle|bell/i.test(name)) {
      var path = (o.path || []).join('/');
      if (/merlin|octaweb/i.test(path) &&
          ENGINE_NAME_RE.test(name + ' ' + (o.materialName || ''))) {
        isMerlin = true;
      }
    }
    return isMerlin ? 'merlin' : 'detail';
  }


  function lodPixels(radius, dist, focal) {
    if (!(radius > 0) || !(dist > 0) || !(focal > 0)) return Infinity;
    return 2 * radius * focal / Math.max(1, dist - radius);
  }



  function lodShouldHide(kind, opts) {
    var o = opts || {};
    if (kind === 'merlin') {





      if (o.view === 'bottom' && !_constrainedLOD) return false;
      if (!(o.bayDistM > LOD.merlinMinDistM)) return false;
      var bayPx = Number.isFinite(o.bayPx) ? o.bayPx : Infinity;
      var hidePx = _constrainedLOD && o.view === 'bottom' ? 90 : LOD.merlinHidePx;
      var showPx = _constrainedLOD && o.view === 'bottom' ? 110 : LOD.merlinShowPx;
      return bayPx < (o.hidden ? showPx : hidePx);
    }
    if (kind === 'detail') {
      var px = Number.isFinite(o.px) ? o.px : Infinity;
      return px < (o.hidden ? LOD.detailShowPx : LOD.detailHidePx);
    }
    return false;
  }








  var sharedConeGeometry = null;
  function noseConeGeometry(T) {
    if (sharedConeGeometry) return sharedConeGeometry;
    var pts = [];
    var r = DIMS.coreRadiusM + 0.03;
    var h = DIMS.noseConeHeightM;

    for (var i = 0; i <= 16; i++) {
      var f = i / 16;
      var radius = r * Math.cos(Math.pow(f, 1.35) * Math.PI / 2);
      pts.push(new T.Vector2(Math.max(0.02, radius), f * h));
    }
    sharedConeGeometry = new T.LatheGeometry(pts, 40);
    sharedConeGeometry.name = 'Falcon Heavy nose cone (shared)';
    return sharedConeGeometry;
  }
  function buildNoseCone(T, material, id) {
    var mat = material || new T.MeshStandardMaterial({
      color: 0xf2f3f5, roughness: 0.42, metalness: 0.08 });
    var cone = new T.Mesh(noseConeGeometry(T), mat);
    cone.name = 'Falcon Heavy nose cone ' + id;
    cone.position.y = DIMS.noseConeBaseM;
    cone.castShadow = true; cone.receiveShadow = true;
    cone.userData.heavyNoseCone = {
      baseM: DIMS.noseConeBaseM, tipM: DIMS.sideBoosterLengthM,
      heightM: DIMS.noseConeHeightM, diameterM: DIMS.coreDiameterM
    };
    return cone;
  }





  var sharedStrutGeometry = null, sharedFittingGeometry = null, sharedBearingGeometry = null;
  function buildStruts(T, material) {




    if (!sharedStrutGeometry) {
      sharedStrutGeometry = new T.CylinderGeometry(0.07, 0.10, 1, 10);
      sharedStrutGeometry.name = 'Falcon Heavy attachment strut (shared)';
      sharedFittingGeometry = new T.BoxGeometry(0.22, 0.30, 0.34);
      sharedFittingGeometry.name = 'Falcon Heavy strut fitting (shared)';
      sharedBearingGeometry = new T.CylinderGeometry(0.055, 0.055, 0.42, 10);
      sharedBearingGeometry.name = 'Falcon Heavy strut bearing (shared)';
    }
    var mat = material || new T.MeshStandardMaterial({
      color: 0x2b2f36, roughness: 0.45, metalness: 0.55 });
    var group = new T.Group();
    group.name = 'Falcon Heavy attachment struts';

    var hardDx = Math.sqrt(DIMS.coreRadiusM * DIMS.coreRadiusM - 0.459 * 0.459);
    var up = new T.Vector3(0, 1, 0);
    [-1, 1].forEach(function (side) {
      DIMS.strutHeightsM.forEach(function (y) {
        [-0.459, 0.459].forEach(function (zSide) {

          var dy = (zSide > 0 ? 0.45 : -0.45);
          var a = new T.Vector3(side * (DIMS.coreSpacingM - hardDx), y + dy, zSide);
          var b = new T.Vector3(side * hardDx, y - dy, zSide);
          var dir = b.clone().sub(a), len = dir.length();
          var strut = new T.Mesh(sharedStrutGeometry, mat);
          strut.name = 'Falcon Heavy strut ' + (side < 0 ? 'left' : 'right') + ' y=' + y + ' z=' + zSide;
          strut.position.copy(a).add(b).multiplyScalar(0.5);
          strut.quaternion.setFromUnitVectors(up, dir.normalize());
          var aft=y<10;strut.scale.set(aft?1.7:1, len, aft?1.7:1);
          strut.castShadow = true; strut.receiveShadow = true;
          strut.userData.homePos = strut.position.clone(); strut.userData.retractTo = b.clone();
          group.add(strut);
          [a, b].forEach(function (pt) {



            var brg = new T.Mesh(sharedBearingGeometry, mat);
            brg.name = 'Falcon Heavy strut bearing';
            brg.position.copy(pt);
            brg.rotation.set(Math.PI / 2, Math.atan2(-pt.z, pt.x - (pt === a ? side * DIMS.coreSpacingM : 0)), 0, 'YXZ');
            group.add(brg);
          });



          var stub = new T.Mesh(sharedFittingGeometry, mat);
          stub.name = 'Falcon Heavy centre attach stub';
          stub.position.copy(b);
          stub.rotation.y = Math.atan2(-b.z, b.x); stub.receiveShadow = true;
          stub.userData.stub = 'centre'; group.add(stub);

          var sstub = new T.Mesh(sharedFittingGeometry, mat);
          sstub.name = 'Falcon Heavy side attach stub';
          sstub.position.copy(a);
          sstub.rotation.y = Math.atan2(-a.z, a.x - side * DIMS.coreSpacingM); sstub.receiveShadow = true;
          sstub.userData.stub = side < 0 ? 'side-left' : 'side-right';
          group.add(sstub);
        });
      });
    });



    [-1, 1].forEach(function (side) {
      DIMS.strutHeightsM.forEach(function (y) {
        [[-0.459, 0.459], [0.459, -0.459]].forEach(function (zz) {
          var a = new T.Vector3(side * (DIMS.coreSpacingM - hardDx), y + (zz[0] > 0 ? 0.45 : -0.45), zz[0]);
          var b = new T.Vector3(side * hardDx, y - (zz[1] > 0 ? 0.45 : -0.45), zz[1]);
          var dir = b.clone().sub(a), len = dir.length();
          var brace = new T.Mesh(sharedStrutGeometry, mat);
          brace.name = 'Falcon Heavy linkage brace';
          brace.position.copy(a).add(b).multiplyScalar(0.5);
          brace.quaternion.setFromUnitVectors(up, dir.normalize());
          brace.scale.set(0.55, len, 0.55);
          brace.userData.homePos = brace.position.clone(); brace.userData.retractTo = b.clone();
          group.add(brace);
        });
      });
    });

    group.children.forEach(function (c) {
      if (!c.userData.stub) { c.userData.homeScale = c.scale.clone(); c.updateMatrix(); c.matrixAutoUpdate = false; }
    });
    group.userData.heavyStruts = true;




    var stubs = group.children.filter(function (c) { return !!c.userData.stub; });
    stubs.forEach(function (c) {
      c.userData.stubHome = { position: c.position.clone(),
        quaternion: c.quaternion.clone(), scale: c.scale.clone() };
    });
    group.userData.stubs = stubs;

    group.userData.setDetail = function (far, veryFar) {
      group.userData._far = !!far; group.userData._veryFar = !!veryFar;
      if (group.userData._attached === false) return;
      group.children.forEach(function (c) {
        if (c.userData.stub) { c.visible = true; return; }
        c.visible = !veryFar && !(/bearing/.test(c.name) && far);
      });
    };
    group.userData.setFlex = function (thrust01, t) {
      var f = 1 + 0.004 * Math.max(0, Math.min(1, thrust01 || 0)) * (1 + 0.3 * Math.sin((t || 0) * 31));
      group.children.forEach(function (c) { if (/brace/.test(c.name)) c.scale.y = f; });
    };
    group.userData.restoreStubs = function () {
      stubs.forEach(function (c) {
        if (c.parent !== group) group.add(c);
        var h = c.userData.stubHome;
        c.position.copy(h.position); c.quaternion.copy(h.quaternion);
        c.scale.copy(h.scale); c.visible = true;
      });
    };

    group.userData.setAttached = function (attached, release) {
      group.userData._attached = attached;
      var rel = attached ? 0 : Math.max(0, Math.min(1, Number(release == null ? 1 : release) || 0));
      group.children.forEach(function (c) {
        if (c.userData.stub) { c.visible = true; return; }
        c.visible = rel < 1 && !group.userData._veryFar && !(group.userData._far && /bearing/.test(c.name));
        if (c.userData.homeScale) {
          var k = Math.max(0.001, 1 - rel);


          if (c.userData.retractTo) {
            c.scale.set(c.userData.homeScale.x, c.userData.homeScale.y * k, c.userData.homeScale.z);
            c.position.copy(c.userData.homePos).lerp(c.userData.retractTo, rel);
          } else {
            c.scale.set(c.userData.homeScale.x * k, c.userData.homeScale.y * k, c.userData.homeScale.z * k);
          }
          c.updateMatrix();
        }
      });
    };
    return group;
  }






  function buildLandingPad(T, name, radiusM) {
    var radius = Number(radiusM) > 0 ? Number(radiusM) : 12;
    var group = new T.Group();
    group.name = 'Falcon Heavy ' + name + ' pad';
    var concrete = new T.MeshStandardMaterial({
      color: 0x8a8d90, roughness: 0.95, metalness: 0 });
    var paint = new T.MeshStandardMaterial({
      color: 0xf5f6f7, roughness: 0.8, metalness: 0 });
    var disc = new T.Mesh(
      new T.CylinderGeometry(radius + 6, radius + 6, 0.35, 48), concrete);
    disc.name = name + ' concrete apron';
    disc.position.y = 0.175;
    disc.receiveShadow = true;
    group.add(disc);
    var ring = new T.Mesh(
      new T.RingGeometry(radius - 0.45, radius, 48), paint);
    ring.name = name + ' landing ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.36;
    ring.receiveShadow = true;
    group.add(ring);
    var mark = new T.Mesh(new T.CircleGeometry(1.6, 32), paint);
    mark.name = name + ' centre mark';
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 0.365;
    group.add(mark);
    group.userData.heavyPad = { name: name, radiusM: radius };
    return group;
  }





  function buildDroneship(T) {
    var group = new T.Group();
    group.name = 'Falcon Heavy droneship';
    var hullMat = new T.MeshStandardMaterial({
      color: 0x23272e, roughness: 0.75, metalness: 0.25 });
    var deckMat = new T.MeshStandardMaterial({
      color: 0x3a3f47, roughness: 0.9, metalness: 0.1 });
    var paint = new T.MeshStandardMaterial({
      color: 0xf5f6f7, roughness: 0.8, metalness: 0 });
    var hull = new T.Mesh(new T.BoxGeometry(70, 4, 46), hullMat);
    hull.name = 'droneship hull';
    hull.position.y = 0;
    hull.castShadow = true; hull.receiveShadow = true;
    group.add(hull);
    var deck = new T.Mesh(new T.BoxGeometry(68, 0.4, 44), deckMat);
    deck.name = 'droneship deck';
    deck.position.y = 2.2;
    deck.receiveShadow = true;
    group.add(deck);
    var ring = new T.Mesh(new T.RingGeometry(11.55, 12, 48), paint);
    ring.name = 'droneship landing ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 2.42;
    group.add(ring);
    var mark = new T.Mesh(new T.CircleGeometry(1.6, 32), paint);
    mark.name = 'droneship centre mark';
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 2.425;
    group.add(mark);
    group.userData.heavyDroneship = { deckLengthM: 70, deckWidthM: 46,
      deckTopY: 2.4 };
    return group;
  }









  function sharePlumeAssets(centre, side, flameApi) {
    if (!centre || !side || !centre.userData || !side.userData) return false;
    if (side.userData.heavyPlumeShared) return true;
    if (centre.userData.glbFailed) {
      side.userData.glbFailed = true;
      side.userData.glbLoaded = false;
      side.userData.glbSource = 'none';
      side.visible = false;
      side.userData.heavyPlumeShared = true;
      return true;
    }
    if (!centre.userData.glbLoaded) return false;
    ['outer', 'core', 'sheath'].forEach(function (k) {
      var c = centre.userData[k], s = side.userData[k];
      if (c && s && c.geometry) {
        if (s.geometry && s.geometry !== c.geometry &&
            s.geometry.dispose) {
          try { s.geometry.dispose(); } catch (e) {   }
        }
        s.geometry = c.geometry;
      }
    });
    var tex = centre.userData.videoTexture || centre.userData.videoTex;
    if (tex && flameApi && flameApi.setPlumeVideoTexture) {
      flameApi.setPlumeVideoTexture(side, tex,
        centre.userData.videoMix != null ? centre.userData.videoMix : 0.45);
    }
    if (Array.isArray(centre.userData.nozzleAnchors)) {
      side.userData.nozzleAnchors =
        centre.userData.nozzleAnchors.map(function (p) {
          return { x: p.x, y: p.y, z: p.z };
        });
      var cGas = centre.userData.nozzleGas, sGas = side.userData.nozzleGas;
      if (cGas && sGas && cGas.geometry && sGas.geometry) {
        var cp = cGas.geometry.getAttribute('position');
        var sp = sGas.geometry.getAttribute('position');
        if (cp && sp && cp.count === sp.count) {
          for (var i = 0; i < cp.count; i++) {
            sp.setXYZ(i, cp.getX(i), cp.getY(i), cp.getZ(i));
          }
          sp.needsUpdate = true;
          sGas.userData.nozzleSource = cGas.userData.nozzleSource;
        }
      }
    }
    side.userData.glbLoaded = true;
    side.userData.glbFailed = false;
    side.userData.glbSource = 'glb-shared';
    side.userData.heavyPlumeShared = true;
    return true;
  }

  var api = {
    DIMS: DIMS, CORE_IDS: CORE_IDS, VEHICLES: VEHICLES,
    HEAVY_PROVEN_FLOWN_KG: HEAVY_PROVEN_FLOWN_KG,
    isHeavyVehicle: isHeavyVehicle,
    plumePlan: plumePlan,
    liftWarning: liftWarning,
    reserveExplicitCurrent: reserveExplicitCurrent,
    reserveCorrectionDecision: reserveCorrectionDecision,
    followSelection: followSelection,
    coreLabel: coreLabel,
    padSitePositions: padSitePositions,
    SIDE_SEP229B: SIDE_SEP229B,
    sideCoreDriftM: sideCoreDriftM,
    sideCoreLateralOffsetM: sideCoreLateralOffsetM,
    sideCoreSeparationPose: sideCoreSeparationPose,
    collectResources: collectResources,
    residencyEstimate: residencyEstimate,
    cloneBoosterCore: cloneBoosterCore, walkStats98: walkStats98,
    mirrorTransforms: mirrorTransforms,
    LOD: LOD,
    classifyBoosterMesh: classifyBoosterMesh,
    lodPixels: lodPixels,
    lodShouldHide: lodShouldHide,
    noseConeGeometry: noseConeGeometry,
    buildNoseCone: buildNoseCone,
    buildStruts: buildStruts,
    buildLandingPad: buildLandingPad,
    buildDroneship: buildDroneship,
    sharePlumeAssets: sharePlumeAssets
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.UniverseHeavy = api;
})(typeof window !== 'undefined' ? window : globalThis);
