



























































































(function () {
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

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function num(v, d) { var n = Number(v); return Number.isFinite(n) ? n : d; }










function cloudGrowthM(ageS) {
  var age = Math.max(0, Number(ageS) || 0);
  return { radius: Math.min(110, age * 2.8), height: Math.min(45, age * 1.6) };
}





function darkFactorForAge(ageS) {
  return Math.exp(-Math.max(0, Number(ageS) || 0) / 0.9);
}




function blendHex(base, overlay, t) {
  var k = Math.max(0, Math.min(1, Number(t) || 0));
  var r = Math.round(((base >> 16) & 255) + (((overlay >> 16) & 255) - ((base >> 16) & 255)) * k);
  var g = Math.round(((base >> 8) & 255) + (((overlay >> 8) & 255) - ((base >> 8) & 255)) * k);
  var b = Math.round((base & 255) + ((overlay & 255) - (base & 255)) * k);
  return ((r << 16) | (g << 8) | b) >>> 0;
}
















function smokeProfile(input) {
  var inp = input || {};
  var throttle = clamp01(num(inp.throttle, 0));
  var engines = Math.min(27, Math.max(0, Math.floor(num(inp.engines, 0))));
  var altitudeM = Math.max(0, num(inp.altitudeM, 0));
  var flameLengthM = Math.min(500, Math.max(0, num(inp.flameLengthM, 0)));
  var flameWidthM = Math.min(100, Math.max(0, num(inp.flameWidthM, 0)));
  var vapor = Math.min(3, num(inp.vapor, 1.5));
  var ageS = Math.max(0, num(inp.ageS, 0));
  var dust = !!inp.dust;
  var sunAltDeg = num(inp.sunAltDeg, 45); var sunFactor = Math.max(0, Math.min(1, (sunAltDeg + 6) / 24)); sunFactor = sunFactor*sunFactor*(3-2*sunFactor);
  var off = {
    visible: false, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: 0, radiusM: 0, heightM: 0, puffScaleM: 0, opacity: 0,
    density: 0, expansionMps: 0, billow: 0, dust: dust,
    growthM: 0, darkFactor: 0, glowFactor: 0, sunFactor: sunFactor,
    recirculation: 0, trenchSmoke: 0, dustDrive: 0, baseHeatWm2: 0,
    windEastMps: num(inp.windEastMps, 0), windNorthMps: num(inp.windNorthMps, 0)
  };
  if (throttle <= 0.02 || engines <= 0 || !(vapor > 0)) return off;


  var drive = Math.min(1.15, throttle * Math.sqrt(engines / 9));





  var ground = Math.exp(-altitudeM / 600);
  var vaporFactor = Math.min(1, 0.25 + 0.5 * vapor);
  if (dust) {




    return {
      visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
      drive: drive, dust: true,
      radiusM: 8 + 12 * drive,
      heightM: 3 + 7 * drive,
      puffScaleM: 6 + 8 * drive,
      opacity: (0.15 + 0.30 * drive) * vaporFactor * (0.3 + 0.7 * ground),
      density: 0.30 + 0.50 * drive,
      expansionMps: 3 + 8 * drive,
      billow: 0.10 + 0.30 * drive,
      growthM: 0, darkFactor: 0, glowFactor: 0.10 * drive * ground, sunFactor: sunFactor,
      windEastMps: num(inp.windEastMps, 0), windNorthMps: num(inp.windNorthMps, 0)
    };
  }
  var growth = cloudGrowthM(ageS);


  var _recirc = PLUMES_C ? PLUMES_C.padRecirculation({
    thrustN: num(inp.thrustN, throttle * engines *
      (SPINE_C ? SPINE_C.merlinSeaLevelN : 845000)),
    altitudeM: altitudeM, windEastMps: num(inp.windEastMps, 0),
    windNorthMps: num(inp.windNorthMps, 0),
    humidity01: inp.humidity01 }) : null;
  return {
    visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: drive, dust: false,



    radiusM: 20 + 55 * drive + 0.35 * flameLengthM * drive + growth.radius,
    heightM: 9 + 26 * drive + 0.18 * flameLengthM * drive + growth.height,







    puffScaleM: 15 + 22 * drive + 0.12 * flameWidthM,




    opacity: (0.45 + 0.55 * drive) * vaporFactor * (0.06 + 0.94 * ground),


    density: 0.35 + 0.65 * drive,
    expansionMps: 5 + 22 * drive,
    billow: 0.1 + 0.5 * drive,
    growthM: growth.radius,


    darkFactor: darkFactorForAge(ageS),
    glowFactor: drive * ground, sunFactor: sunFactor,
    recirculation: _recirc ? _recirc.recirculation : 0,
    trenchSmoke: _recirc ? _recirc.trenchSmoke : 0,
    dustDrive: _recirc ? _recirc.dust : 0,
    baseHeatWm2: _recirc ? _recirc.baseHeatWm2 : 0,
    windEastMps: num(inp.windEastMps, 0), windNorthMps: num(inp.windNorthMps, 0)
  };
}














var SPINE_C=(typeof globalThis!=='undefined'&&globalThis.UniverseSpine)?globalThis.UniverseSpine.CONSTANTS:(typeof require==='function'?require('./universe-spine.js').CONSTANTS:null);
var PLUMES_C=(typeof globalThis!=='undefined'&&globalThis.UniversePlumes)?globalThis.UniversePlumes:(typeof require==='function'?require('./universe-plumes.js'):null);
function waterProfile(input) {
  var inp = input || {};
  var throttle = clamp01(num(inp.throttle, 0));
  var engines = Math.min(27, Math.max(0, Math.floor(num(inp.engines, 0))));
  var altitudeM = Math.max(0, num(inp.altitudeM, 0));
  var flameLengthM = Math.min(500, Math.max(0, num(inp.flameLengthM, 0)));
  var off = {
    visible: false, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: 0, padFactor: 0, jetHeightM: 0, jetRadiusM: 0, jetOpacity: 0,
    jetSpeed: 0, poolRadiusM: 0, poolOpacity: 0, steamKgS: 0, waterFlowKgS: 0
  };
  if (throttle <= 0.02 || engines <= 0) return off;
  var drive = throttle * Math.sqrt(engines / 9);
  var pad = clamp01(1 - altitudeM / 80);
  if (pad <= 0) return off;


  var thrustN = engines * throttle * SPINE_C.merlinSeaLevelN;
  var ve = 2800;
  var exhaustPowerW = 0.5 * (thrustN / ve) * ve * ve;
  var heatToWaterW = 0.1 * exhaustPowerW;
  var steamKgS = heatToWaterW / 2.59e6;
  var waterFlowKgS = 1600 * (engines * throttle / 9);
  steamKgS = Math.min(waterFlowKgS, steamKgS);
  var drain = Math.exp(-altitudeM / 1500);
  return {
    visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: drive, padFactor: pad,
    jetHeightM: (6 + 24 * drive) * pad,
    jetRadiusM: (10 + 32 * drive) * pad,
    jetOpacity: (0.40 + 0.45 * drive) * pad,
    jetSpeed: 0.5 + 1.6 * drive,
    poolRadiusM: (11 + 15 * drive) * (0.45 + 0.55 * pad) * (0.4 + 0.6 * drain),
    poolOpacity: (0.25 + 0.45 * drive) * (0.35 + 0.65 * pad) * (0.4 + 0.6 * drain),
    steamKgS: steamKgS * pad,
    waterFlowKgS: waterFlowKgS
  };
}





function easeToward(current, target, simDt, tauRise, tauFall) {

  if (!Number.isFinite(target)) return Number.isFinite(current) ? current : 0;
  if (!Number.isFinite(current)) return target;
  if (!(simDt > 0) || !Number.isFinite(simDt)) return current;
  var tau = target > current ? tauRise : tauFall;
  if (!(tau > 0) || !Number.isFinite(tau)) return target;
  var k = 1 - Math.exp(-simDt / tau);
  return current + (target - current) * k;
}

function zeroSmokeState() {
  return { radius: 0, height: 0, puff: 0, opacity: 0, density: 0, expansion: 0, billow: 0, ageS: 0 };
}
function zeroWaterState() {
  return { jetHeight: 0, jetRadius: 0, jetOpacity: 0, jetSpeed: 0, poolRadius: 0, poolOpacity: 0 };
}







var streakTexCache = null;
function streakTexture(T) {
  if (typeof document === 'undefined' || !T || !T.CanvasTexture) return null;
  if (streakTexCache) return streakTexCache;
  var c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  var g = c.getContext('2d');
  var img = g.createImageData(64, 128);
  for (var y = 0; y < 128; y++) {

    var v = Math.pow(Math.sin(Math.PI * (y + 0.5) / 128), 0.7);
    for (var x = 0; x < 64; x++) {

      var u = Math.abs(x - 31.5) / 31.5;
      var a = Math.max(0, 1 - u * u) * v;
      var i = (y * 64 + x) * 4;
      img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * a);
    }
  }
  g.putImageData(img, 0, 0);
  streakTexCache = new T.CanvasTexture(c);
  return streakTexCache;
}












var cauliflowerTexCache = null;
function cauliflowerTexture(T) {
  if (typeof document === 'undefined' || !T || !T.CanvasTexture) return null;
  if (cauliflowerTexCache) return cauliflowerTexCache;
  var c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  var g = c.getContext('2d');
  var s = 1234567;
  function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
  var base = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  base.addColorStop(0, 'rgba(255,255,255,0.55)');
  base.addColorStop(0.7, 'rgba(255,255,255,0.28)');
  base.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (var i = 0; i < 11; i++) {
    var a = rnd() * Math.PI * 2;
    var r = rnd() * 62;
    var bx = 128 + Math.cos(a) * r, by = 128 + Math.sin(a) * r;
    var br = 34 + rnd() * 42;
    var grad = g.createRadialGradient(bx, by, 0, bx, by, br);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.55, 'rgba(238,242,246,0.55)');
    grad.addColorStop(0.85, 'rgba(210,218,226,0.28)');
    grad.addColorStop(1, 'rgba(210,218,226,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
  }
  cauliflowerTexCache = new T.CanvasTexture(c);
  return cauliflowerTexCache;
}












function cloudBatch(T,group,map,count){
  if(!T.InstancedMesh||!T.InstancedBufferAttribute||!T.PlaneGeometry)return null;
  const geometry=new T.PlaneGeometry(1,1);
  const colors=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute('color',colors);
  const material=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.015});
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=10;
  mesh.name='Instanced exhaust cloud';group.add(mesh);
  const matrix=new T.Matrix4(),view=new T.Matrix4(),rotation=new T.Quaternion(),spinQ=new T.Quaternion(),zAxis=new T.Vector3(0,0,1),active=[],flipScale=new T.Vector3();
  return function sync(camera){
    if(!camera){mesh.count=0;return;}
    updateMatrixWorld98(camera);updateWorldMatrix98(group,true,false);
    view.multiplyMatrices(camera.matrixWorldInverse,group.matrixWorld);
    rotation.setFromRotationMatrix(matrix.extractRotation(view)).invert();
    active.length=0;
    const e=view.elements;
    for(const puff of group.userData.puffs){
      if(!puff.visible)continue;
      const p=puff.position;
      puff.userData.depth=e[2]*p.x+e[6]*p.y+e[10]*p.z;
      active.push(puff);
    }
    active.sort((a,b)=>a.userData.depth-b.userData.depth);
    mesh.count=active.length;
    for(let i=0;i<active.length;i++){
      const puff=active[i],color=puff.material.color;
        spinQ.setFromAxisAngle(zAxis,puff.userData.rot||0);flipScale.copy(puff.scale);if(puff.userData.flip)flipScale.x*=-1;matrix.compose(puff.position,spinQ.premultiply(rotation),flipScale);
      mesh.setMatrixAt(i,matrix);
      colors.setXYZW(i,color.r,color.g,color.b,puff.material.opacity);
    }
    mesh.instanceMatrix.needsUpdate=true;colors.needsUpdate=true;
  };
}

function createSmokeCloud(T, dotTex, opts) {
  var o = opts || {};
  var count = Math.min(512, Math.max(8, Math.floor(num(o.count, 48))));
  var dust = !!o.dust;
  var group = new T.Group();
  group.name = dust ? 'smoke cloud dust' : 'smoke cloud';
  group.userData.isSmokeCloud = true;
  group.userData.dust = dust;
  group.userData.puffs = [];
  group.userData.state = zeroSmokeState();




  var puffTex = cauliflowerTexture(T) || dotTex;
  group.userData.puffTexture = puffTex;
  const batch=o.camera?cloudBatch(T,group,puffTex,count):null;
  if(batch)group.userData.syncBillboards=()=>batch(o.camera);


  var tones = dust ? [0x8a7a68, 0x9c8a76, 0x6f6255] : [0xdde3e8, 0xc9d2da, 0xe8edf2];
  for (var i = 0; i < count; i++) {
    var seed = (i * 2654435761) % 2147483648 / 2147483648;
    var seed2 = ((i + 13) * 40503) % 1000 / 1000;
    var tone = tones[i % tones.length];
    var mat = new T.SpriteMaterial({
      map: puffTex, color: tone,
      transparent: true, opacity: 0,









      depthWrite: false, alphaTest: 0.015
    });




    mat.color = new T.Color(tone);
    var s = new T.Sprite(mat);
    s.name = dust ? 'smoke cloud dust puff' : 'smoke cloud puff';
    s.visible=false;
    s.frustumCulled = false;


    s.renderOrder = 10;
    s.userData = {
      a: seed * Math.PI * 2,



      f: i===0?0.04:0.04 + 0.96 * Math.sqrt(((i + .5) * .61803398875)%1),
      size: 0.7 + 0.7 * seed2,
      h: 0.15 + 0.85 * seed,
      threshold: seed2,
      spin: (seed - 0.5) * 0.25,
      phase: seed * Math.PI * 2, flip: seed > 0.5,



      asp: 0.75 + 0.5 * seed2,
      baseHex: tone
    };
    if(!batch)group.add(s);
    group.userData.puffs.push(s);
  }
  group.visible = false;
  return group;
}













function updateSmokeCloud(cloud, profile, time, simDt, origin) {
  if (!cloud || !cloud.userData || !cloud.userData.isSmokeCloud) return null;
  var st = cloud.userData.state;
  var t = num(time, 0);
  var dt = Math.min(86400, Math.max(0, num(simDt, 0)));
  var p = profile || smokeProfile({ throttle: 0, engines: 0 });
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) && Number.isFinite(origin.z)) {




    var driftS = 0.6 * st.ageS;
    var dx = num(p.windEastMps, 0) * driftS, dz = -num(p.windNorthMps, 0) * driftS;
    var driftM = Math.hypot(dx, dz);
    if (driftM > 800) { dx *= 800 / driftM; dz *= 800 / driftM; }
    cloud.position.set(origin.x + dx, origin.y, origin.z + dz);
  }
  var wasAlive = st.opacity > 0.01 || st.radius > 1;
  if (p.visible || wasAlive) st.ageS += dt; else st.ageS = 0;
  var growth = p.dust ? { radius: 0, height: 0 } : cloudGrowthM(st.ageS);







  var radiusTarget = p.visible ? p.radiusM + growth.radius : 0;
  var heightTarget = p.visible ? p.heightM + growth.height : 0;
  var puffTarget = p.visible ? p.puffScaleM : 0;
  st.radius = easeToward(st.radius, radiusTarget, dt, 1.5, 150);
  st.height = easeToward(st.height, heightTarget, dt, 1.5, 150);
  st.puff = easeToward(st.puff, puffTarget, dt, 1.5, 150);
  st.opacity = easeToward(st.opacity, p.opacity, dt, 0.8, 90);
  st.density = easeToward(st.density, p.density, dt, 1.0, 90);
  st.expansion = easeToward(st.expansion, p.expansionMps, dt, 1.0, 60);
  st.billow = easeToward(st.billow, p.billow, dt, 1.0, 60);
  var puffs = cloud.userData.puffs;
  var alive = st.opacity > 0.01 && st.radius > 1;
  cloud.visible = alive;
  const strideRaw=globalThis.UniverseRuntime?.effects()?.smokeStride;
  const stride=Number.isInteger(strideRaw)&&strideRaw>=1?Math.min(16,strideRaw):1;



  var dark = p.dust ? 0 : darkFactorForAge(st.ageS);
  var glowF = p.dust ? 0 : (p.glowFactor || 0);
  for (var i = 0; i < puffs.length; i++) {
    var s = puffs[i];
    var u = s.userData;
    s.visible=alive&&i%stride===0&&u.threshold<=st.density;
    if (!s.visible) { s.material.opacity = 0; continue; }



    var pulse = 1 + st.billow * 0.14 * Math.sin(t * (0.4 + st.expansion * 0.03) + u.phase);

    var ph = u.f + st.ageS * st.expansion / Math.max(st.radius, 20);
    ph = ph - Math.floor(ph);
    var r = ph * st.radius * pulse;
    var ang = u.a + u.spin * t * 0.1;
    u.rot = u.phase + u.spin * t * 0.6; if(s.material)s.material.rotation=u.rot;



    s.position.set(Math.cos(ang) * r, 1.2 + u.h * st.height * (0.45 + 0.55 * ph) +
      Math.sin(t * 0.9 + u.phase) * 0.8 * st.billow, Math.sin(ang) * r);





    var pw = Math.max(0.1, st.puff * u.size * (0.55 + 0.8 * ph) *
      (0.9 + 0.2 * Math.sin(t * 0.7 + u.phase)));
    pw*=1+.09*(stride-1);
    s.scale.set(pw, Math.max(0.1, pw * u.asp), 1);
    s.material.opacity = Math.min(1, st.opacity * (1+.13*(stride-1)) * (0.73 + 0.22 * u.size) * Math.pow(Math.sin(Math.PI * ph), 0.35));
    if (s.material.color && typeof s.material.color.setHex === 'function') {
      var hex = u.baseHex;
      if (dark > 0.01) hex = blendHex(hex, 0x241c17, dark * (1 - ph) * 0.85);
      if (glowF > 0.01) hex = blendHex(hex, 0xff9a70, glowF * (1 - ph) * (1 - u.h) * 0.5);
      var _sun = p.sunFactor == null ? 1 : p.sunFactor; if (_sun < 0.99) hex = blendHex(hex, 0x2a3444, (1 - _sun) * 0.75);
      s.material.color.setHex(hex);
    }
  }
  if(alive)cloud.userData.syncBillboards?.();
  return { visible: alive, radiusM: st.radius, heightM: st.height,
    puffScaleM: st.puff, opacity: st.opacity, density: st.density,
    ageS: st.ageS, growthM: growth.radius };
}


function smokeCold(cloud) {
  if (!cloud || !cloud.userData || !cloud.userData.isSmokeCloud) return;
  cloud.userData.state = zeroSmokeState();
  cloud.visible = false;
  var puffs = cloud.userData.puffs || [];
  for (var i = 0; i < puffs.length; i++) puffs[i].material.opacity = 0;
}








function createDeluge(T, dotTex, opts) {
  var o = opts || {};
  var jets = Math.min(256, Math.max(6, Math.floor(num(o.jets, 20))));
  var group = new T.Group();
  group.name = 'deluge water';
  group.userData.isDeluge = true;
  group.userData.jets = [];
  group.userData.state = zeroWaterState();
  var jetTex = streakTexture(T) || dotTex;
  group.userData.jetTexture = jetTex;
  for (var i = 0; i < jets; i++) {
    var seed = (i * 2654435761) % 2147483648 / 2147483648;
    var seed2 = ((i + 7) * 40503) % 1000 / 1000;
    var mat = new T.SpriteMaterial({
      map: jetTex, color: 0xa8d8ff,
      transparent: true, opacity: 0, depthWrite: false
    });
    var s = new T.Sprite(mat);
    s.name = 'deluge water jet';
    s.frustumCulled = false;
    s.userData = {
      a: (i / jets) * Math.PI * 2,
      ring: 9 + 6 * seed,
      size: 0.7 + 0.6 * seed2,
      phase: seed * Math.PI * 2
    };
    group.add(s);
    group.userData.jets.push(s);
  }
  var poolMat = new T.MeshBasicMaterial({
    color: 0x8fb8d8, transparent: true, opacity: 0, depthWrite: false
  });
  var pool = new T.Mesh(new T.CircleGeometry(1, 40), poolMat);
  pool.name = 'deluge water pool';
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.55;
  pool.frustumCulled = false;
  group.add(pool);
  var rimMat = new T.MeshBasicMaterial({
    color: 0xd6ecff, transparent: true, opacity: 0, depthWrite: false
  });
  var rim = new T.Mesh(new T.RingGeometry(0.82, 1.0, 40), rimMat);
  rim.name = 'deluge water pool rim';
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.56;
  rim.frustumCulled = false;
  group.add(rim);
  group.userData.pool = pool;
  group.userData.rim = rim;
  group.visible = false;
  return group;
}




function updateDeluge(deluge, profile, time, simDt, origin) {
  if (!deluge || !deluge.userData || !deluge.userData.isDeluge) return null;
  var st = deluge.userData.state;
  var t = num(time, 0);
  var dt = Math.min(86400, Math.max(0, num(simDt, 0)));
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) && Number.isFinite(origin.z)) deluge.position.set(origin.x, origin.y, origin.z);
  var p = profile || waterProfile({ throttle: 0, engines: 0 });


  st.jetHeight = easeToward(st.jetHeight, p.jetHeightM, dt, 0.8, 3);
  st.jetRadius = easeToward(st.jetRadius, p.jetRadiusM, dt, 0.8, 3);
  st.jetOpacity = easeToward(st.jetOpacity, p.jetOpacity, dt, 0.8, 3);
  st.jetSpeed = easeToward(st.jetSpeed, p.jetSpeed, dt, 0.8, 3);
  st.poolRadius = easeToward(st.poolRadius, p.poolRadiusM, dt, 1.5, 25);
  st.poolOpacity = easeToward(st.poolOpacity, p.poolOpacity, dt, 1.5, 25);
  var jets = deluge.userData.jets;
  var strideRaw=globalThis.UniverseRuntime?.effects()?.waterStride;
  var stride=Number.isInteger(strideRaw)&&strideRaw>=1?Math.min(16,strideRaw):1;
  var jetsAlive = st.jetHeight > 1.5 && st.jetOpacity > 0.02;
  for (var i = 0; i < jets.length; i++) {
    var s = jets[i];
    var u = s.userData;
    s.visible=jetsAlive&&i%stride===0;
    if (!s.visible) { s.material.opacity = 0; continue; }

    var cyc = (t * st.jetSpeed * 0.35 + u.phase / (Math.PI * 2)) % 1;
    var r = u.ring + cyc * st.jetRadius;
    var h = 0.6 + st.jetHeight * Math.sin(cyc * Math.PI) * (0.7 + 0.3 * u.size);
    s.position.set(Math.cos(u.a) * r, h, Math.sin(u.a) * r);




    var w = Math.max(0.1, (3 + cyc * st.jetRadius * 0.28) * u.size);
    s.scale.set(w, w * 1.8, 1);
    s.material.opacity = st.jetOpacity * (1 - 0.55 * cyc);
  }
  var pool = deluge.userData.pool;
  var rim = deluge.userData.rim;
  var poolAlive = st.poolRadius > 1.5 && st.poolOpacity > 0.02;
  if (pool) {
    pool.scale.set(Math.max(0.1, st.poolRadius), Math.max(0.1, st.poolRadius), 1);
    pool.visible=poolAlive;
    pool.material.opacity = poolAlive ? st.poolOpacity : 0;
  }
  if (rim) {
    rim.scale.set(Math.max(0.1, st.poolRadius * 0.98), Math.max(0.1, st.poolRadius * 0.98), 1);
    rim.visible=poolAlive;
    rim.material.opacity = poolAlive ? st.poolOpacity * 0.7 : 0;
  }
  deluge.visible = jetsAlive || poolAlive;
  return { visible: deluge.visible, jetHeightM: st.jetHeight,
    jetRadiusM: st.jetRadius, jetOpacity: st.jetOpacity,
    poolRadiusM: st.poolRadius, poolOpacity: st.poolOpacity,
    steamKgS: p.steamKgS, waterFlowKgS: p.waterFlowKgS };
}

function delugeCold(deluge) {
  if (!deluge || !deluge.userData || !deluge.userData.isDeluge) return;
  deluge.userData.state = zeroWaterState();
  deluge.visible = false;
  var jets = deluge.userData.jets || [];
  for (var i = 0; i < jets.length; i++) jets[i].material.opacity = 0;
  if (deluge.userData.pool) deluge.userData.pool.material.opacity = 0;
  if (deluge.userData.rim) deluge.userData.rim.material.opacity = 0;
}

var api = {
  smokeProfile: smokeProfile,
  waterProfile: waterProfile,
  cloudGrowthM: cloudGrowthM,
  darkFactorForAge: darkFactorForAge,
  blendHex: blendHex,
  createSmokeCloud: createSmokeCloud,
  updateSmokeCloud: updateSmokeCloud,
  smokeCold: smokeCold,
  createDeluge: createDeluge,
  updateDeluge: updateDeluge,
  delugeCold: delugeCold,
  walkStats98: walkStats98
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.UniverseSmokeWater = api;
})();
