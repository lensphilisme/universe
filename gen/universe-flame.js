





































































































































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








































var OWNER_BOUND_HALF_ANGLE_DEG=1.5;
var NOZZLES={
 merlin:{exitDiameterM:0.92,exitPressurePa:61700,expansionRatio:16,exitMach:3.68,chamberPressurePa:9.7e6},
 mvac:{exitDiameterM:2.7,exitPressurePa:3100,expansionRatio:165,exitMach:5.46,chamberPressurePa:9.7e6}
};
var GAMMA=1.22;
function ambientPressurePa(altitudeM){
 var h=Math.max(0,Number(altitudeM)||0);
 if(h<=11000)return 101325*Math.pow((288.15-0.0065*h)/288.15,5.25588);
 var p11=101325*Math.pow(216.65/288.15,5.25588);
 return p11*Math.exp(-9.80665*(h-11000)/(287.05*216.65));
}
function prandtlMeyerDeg(mach){
 var m=Math.max(1,Number(mach)||1),g=GAMMA;
 return (Math.sqrt((g+1)/(g-1))*Math.atan(Math.sqrt((g-1)/(g+1)*(m*m-1)))
  -Math.atan(Math.sqrt(m*m-1)))*180/Math.PI;
}
function machFromChamberRatio(pcOverP){
 var r=Math.max(1,Number(pcOverP)||1),g=GAMMA;
 return Math.sqrt(2/(g-1)*(Math.pow(r,(g-1)/g)-1));
}







function plumeExpansionState(altitudeM,stage,throttle){
 var nz=stage==='s2'?NOZZLES.mvac:NOZZLES.merlin;
 var thr=throttle==null?1:Math.max(0.05,Math.min(1,Number(throttle)||1));



 var pa=ambientPressurePa(altitudeM),pe=nz.exitPressurePa*thr;
 var ratio=pe/Math.max(pa,1e-9);
 var mAmb=machFromChamberRatio(nz.chamberPressurePa*thr/Math.max(pa,1e-9));
 var pm=prandtlMeyerDeg(Math.min(mAmb,12))-prandtlMeyerDeg(nz.exitMach);
 var x=Math.log10(Math.max(ratio,1e-9));
 var strength=x<0?Math.min(1,-x/0.15)
  :0.45*Math.min(1,x/0.2)*Math.max(0,1-Math.max(0,x-0.8)/0.9);
 var spacing=Math.max(2,Math.min(14,
  4.7*(nz.exitDiameterM/0.92)*Math.sqrt(ratio/0.61)));
 return {stage:stage==='s2'?'s2':'s1',ambientPressurePa:pa,
  exitPressurePa:pe,exitDiameterM:nz.exitDiameterM,
  pressureRatio:ratio,
  regime:pa<10?'vacuum-expanded':ratio>1.15?'underexpanded':
   ratio<0.87?'overexpanded':'optimally-expanded',
  pmAngleDeg:pm,shockStrength:strength,diamondSpacingM:spacing,
  vacuumFactor:1-Math.pow(Math.min(1,pa/101325),0.25)};
}
function denseExhaustProfile(throttle,engines,altitudeM,stage,speedRelMps){
 var t=clamp01(Number(throttle)||0),n=Math.max(0,Math.min(9,Math.floor(Number(engines)||0))),h=Math.max(0,Number(altitudeM)||0);
 if(!n||t<=.02)return {lengthM:0,widthM:0,tailM:0,density:0,nozzleLengthM:0,nozzleWidthM:0,engineLengthM:0,engineWidthM:0,shockStrength:0,diamondSpacingM:0,vacuumFactor:0,pmAngleDeg:0,boundedAngleDeg:0,pressureRatio:0};
 var ex=plumeExpansionState(h,stage,t);

 var mach=Math.max(0,Number(speedRelMps)||0)/295;
 var motionShorten=Math.max(0.45,1/(1+0.10*mach*mach*Math.exp(-h/8500)));
 var length=(30+28*t)*(1+.55*(1-Math.exp(-h/40000)))*motionShorten;




 var peForWidth=stage==='s2'?Math.min(61700*t,61700):ex.exitPressurePa;
 var f=Math.log10(1+Math.min(peForWidth/Math.max(ex.ambientPressurePa,1e-9),200))/Math.log10(201);
 var fSea=Math.log10(1+0.61)/Math.log10(201);

 var base=(1.70+.50*t);
 var width=base*(1+1.26*Math.max(0,f-fSea)/(1-fSea))*(1+0.35*(1-motionShorten));
 var boundWidth=0.92+2*length*Math.tan(OWNER_BOUND_HALF_ANGLE_DEG*Math.PI/180);
 width=Math.min(width,boundWidth);
 var boundedAngle=Math.atan(Math.max(0,width-0.92)/(2*length))*180/Math.PI;
 return {lengthM:length,widthM:width,tailM:length*.15,
  engineLengthM:length,engineWidthM:width,
  density:(.70+1.90*Math.pow(t,1.2))*(stage==='s2'?.45+.55*Math.exp(-h/45000):.30+.70*Math.exp(-h/45000))*(stage==='s2'?1-0.22*ex.vacuumFactor:1),
  nozzleLengthM:length,nozzleWidthM:width,
  shockStrength:ex.shockStrength,diamondSpacingM:ex.diamondSpacingM,
  vacuumFactor:ex.vacuumFactor,pmAngleDeg:ex.pmAngleDeg,
  boundedAngleDeg:boundedAngle,pressureRatio:ex.pressureRatio,
  regime:ex.regime,exitDiameterM:ex.exitDiameterM};
}
function flameProfile(input) {
  var inp = input || {};
  var throttle = clamp01(Number(inp.throttle) || 0);
  var engines = Math.max(0, Math.floor(Number(inp.engines) || 0));
  var altitudeM = Math.max(0, Number(inp.altitudeM) || 0);
  if (throttle <= 0.02 || engines <= 0) {
    return {
      visible: false, throttle: throttle, engines: engines, altitudeM: altitudeM,
      lengthM: 0, widthM: 0, coreLengthM: 0, coreWidthM: 0,
      denseVolume:denseExhaustProfile(0,0,0),
      opacity: 0, coreOpacity: 0, glowOpacity: 0, glowScaleM: 0,
      flickerHz: 0, machDiamonds: 0, diamondSpacingM: 0, outerDiamonds: 0,
      lightFactor: 0,
      turbulenceAmp: 0, billow: 0, flowSpeed: 0, sheathOpacity: 0,

      baseSpreadM: 0, baseSpreadFactor: 0, baseSpreadOpacity: 0,
      activeNozzleIds: [], enginePlumes: null,
      ventJets: Array.isArray(inp.ventJets) ? inp.ventJets : []
    };
  }





  var e = Math.sqrt(engines / 9);
  var power = throttle * engines / 9;
  var stretch = 1 + 0.60 * (1 - Math.exp(-altitudeM / 40000));


  var mach = Math.max(0, Number(inp.speedRelMps) || 0) / 295;
  var rhoF = Math.exp(-altitudeM / 8500);
  var motionShorten = Math.max(0.45, 1 / (1 + 0.10 * mach * mach * rhoF));
  var coreLengthM = (26 + 24 * throttle) * (0.72 + 0.28 * e) * stretch * motionShorten;





  var tailFactor = (1.0 + 1.1 * (engines / 9)) * (1 + 0.30 * (1 - Math.exp(-altitudeM / 40000)));
  var lengthM = coreLengthM * tailFactor;





  var widthM = 10 * e * (0.55 + 0.45 * throttle) * (1 + 0.35 * (1 - motionShorten)) *
    (1 + 1.1 * (1 - Math.exp(-altitudeM / 30000)));










  var expansion = plumeExpansionState(altitudeM, inp.stage, throttle);
  var diamondSpacing = expansion.diamondSpacingM;
  var diamondsOn = throttle >= 0.15 && expansion.shockStrength > 0.05;
  var machDiamonds = !diamondsOn ? 0 :
    Math.max(0, Math.min(12, Math.round(coreLengthM / diamondSpacing)));
  var outerDiamonds = !diamondsOn ? 0 :
    Math.max(0, Math.min(26, Math.round(lengthM / diamondSpacing)));









  var padFactor = Math.exp(-altitudeM / 80);
  var baseSpreadFactor = throttle * e * padFactor;
  var baseSpreadM = (8 + 17 * throttle * e) * padFactor;
  var baseSpreadOpacity = (0.35 + 0.55 * throttle) * padFactor;
  return {
    visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
    lengthM: lengthM,
    widthM: widthM,
    coreLengthM: coreLengthM,
    coreWidthM: 0.88 * widthM,
    density: (0.35 + 1.9 * Math.pow(throttle, 1.3)) * (0.75 + 0.25 * e) * (0.45 + 0.55 * Math.exp(-altitudeM / 45000)),
    radiantPower: 0.45 + 1.5 * Math.pow(throttle, 1.4),
    relativeThrust: power,
    denseVolume:denseExhaustProfile(throttle,engines,altitudeM,inp.stage,inp.speedRelMps),
    expansion:expansion,
    opacity: 0.30 + 0.68 * throttle,
    coreOpacity: 0.55 + 0.45 * throttle,
    glowOpacity: 0.04 + 0.09 * throttle,
    glowScaleM: Math.min(3.8, widthM * 0.34),
    flickerHz: 7 + 15 * throttle,





    machDiamonds: machDiamonds,
    diamondSpacingM: machDiamonds > 0 ? coreLengthM / machDiamonds : 0,
    outerDiamonds: outerDiamonds,
    lightFactor: throttle * (0.35 + 0.65 * engines / 9),









    turbulenceAmp: 0.18 + 0.62 * throttle,



    crosswindMps: Number(inp.crosswindMps)||Math.hypot(Number(inp.windEastMps)||0,Number(inp.windNorthMps)||0),

    bendX:(Number(inp.windEastMps)||0)*Math.sqrt(expansion.ambientPressurePa/101325)/(inp.stage==='s2'?3412:2765)+Math.tan(Math.max(-6,Math.min(6,Number(inp.gimbalDeg)||0))*Math.PI/180)*Math.cos((Number(inp.gimbalAxisDeg)||0)*Math.PI/180),
    bendZ:-(Number(inp.windNorthMps)||0)*Math.sqrt(expansion.ambientPressurePa/101325)/(inp.stage==='s2'?3412:2765)+Math.tan(Math.max(-6,Math.min(6,Number(inp.gimbalDeg)||0))*Math.PI/180)*Math.sin((Number(inp.gimbalAxisDeg)||0)*Math.PI/180),
    bendDeg: Math.atan2(Math.abs(Number(inp.crosswindMps)||0), inp.stage==='s2'?3412:2765)*180/Math.PI,
    seed: Number(inp.seed)||0,
    billow: 0.06 + 0.30 * throttle + Math.min(.6,Math.abs(Number(inp.crosswindMps)||0)/(inp.stage==='s2'?3412:2765)*8),
    flowSpeed: 1.2 + 5.0 * throttle,
    sheathOpacity: 0.08 + 0.38 * throttle,
    speedRelMps: Math.max(0, Number(inp.speedRelMps) || 0),
    baseSpreadM: baseSpreadM,
    baseSpreadFactor: baseSpreadFactor,
    baseSpreadOpacity: baseSpreadOpacity,


    activeNozzleIds: Array.isArray(inp.activeNozzleIds)
      ? inp.activeNozzleIds.slice(0, 9) : null,
    enginePlumes: inp.enginePlumes || null,
    ventJets: Array.isArray(inp.ventJets) ? inp.ventJets : []
  };
}




function enginesForBoosterPhase(phase) {
  if (phase === 'landingburn') return 1;
  if (phase === 'boostback' || phase === 'entryburn') return 3;
  if (phase === 'attached') return 9;
  return 0;
}








function plumeGLBSpec() {
  return {
    url: 'assets/flame-plume.glb',
    meshes: [
      { name: 'flame plume outer', radiusTop: 0.45, radiusBottom: 1.0, radialSegments: 32, heightSegments: 24 },
      { name: 'flame plume core', radiusTop: 0.42, radiusBottom: 1.0, radialSegments: 24, heightSegments: 16 },
      { name: 'flame plume sheath', radiusTop: 0.50, radiusBottom: 1.15, radialSegments: 24, heightSegments: 16 }
    ],
    texture: { width: 256, height: 512, alpha: true, diamondSpacingM: 4.7, knots: 11 },
    unitHeight: 1, uvNozzle: 1, uvTip: 0
  };
}






function videoTextureParams(profile) {
  var throttle = clamp01(profile && profile.throttle != null ? Number(profile.throttle) : 0);
  return {
    playbackRate: 0.5 + 1.0 * throttle,





    brightness: 0.6 + 0.4 * throttle,
    mix: 0.85
  };
}


















var NOISE_GLSL = [
  'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float noise(vec2 p){',
  '  vec2 i = floor(p), f = fract(p);',
  '  f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),',
  '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'float fbm(vec2 p){',
  '  float v = 0.0, a = 0.5;',
  '  for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.13; a *= 0.5; }',
  '  return v;',
  '}'
].join('\n');

var VERT = [
  'uniform float uMotion;',
  'varying vec2 vUv;',
  'varying vec3 vNormal;',
  'varying vec3 vView;',
  'uniform float uTime;',
  'uniform float uFlicker;',
  'uniform float uTurb;',
  'uniform float uBillow;',
  'uniform float uSpread;',
  'uniform float uSeed;',
  NOISE_GLSL,
  'void main(){',
  '  vUv = uv;',
  '  float axial = uv.y;',
  '  float tipness = 1.0 - axial;',
  '  float ang = atan(position.x, position.z);',
  '  vec2 circ = vec2(cos(ang), sin(ang));',




















  '  float n1 = fbm(circ * 1.6 + vec2(axial * 2.5 - uMotion * 0.06, uSeed - uMotion * 0.10));',
  '  float n2 = fbm(circ * 3.4 + vec2(axial * 6.0 - uMotion * 0.16, uSeed * 2.7 + uMotion * 0.11));',
  '  float disp = (n1 - 0.5) * 4.2 + (n2 - 0.5) * 3.0;',
  '  float lobe = sin(ang * 2.0 + uSeed * 1.7 + uMotion * 0.22)',
  '             * sin(axial * 3.0 - uMotion * 0.30 + uSeed * 2.3);',
  '  float lobe2 = sin(ang * 3.0 - uMotion * 0.17 + uSeed * 4.1)',
  '              * sin(axial * 5.0 + uMotion * 0.24);',








  '  float lobe3 = sin(ang * 4.0 + uMotion * 0.13 + uSeed * 6.3)',
  '              * sin(axial * 7.0 - uMotion * 0.19 + uSeed * 1.1);',
  '  float bulge = sin(axial * 4.0 - uMotion * 0.28 + uSeed * 0.9);',
  '  float r = 1.0 + uTurb * (',
  '    disp * (0.25 + 0.75 * tipness)',
  '    + lobe * 0.85 * (0.25 + 0.75 * tipness)',
  '    + lobe2 * 0.55 * (0.25 + 0.75 * tipness)',
  '    + lobe3 * 0.35 * (0.25 + 0.75 * tipness)',
  '    + bulge * 0.40 * (0.2 + 0.8 * tipness)',
  '  );',
  '  r *= 1.0 + 0.38 * sin(axial * 9.0 - uMotion * 0.35 + uSeed) * (0.3 + 0.7 * tipness);',









  '  r *= 1.0 + uSpread * 1.0 * (1.0 - smoothstep(0.0, 0.35, axial));',
  '  r = mix(1.0, r, smoothstep(0.0, 0.18, tipness));',
  '  r = clamp(r, 0.15, 3.4);',
  '  vec3 p = position;',
  '  p.x *= r; p.z *= r;',

  '  float sway = uBillow * tipness * tipness;',
  '  p.x += sway * sin(uMotion * 0.5 + 1.7 + uSeed);',
  '  p.z += sway * 0.6 * cos(uMotion * 0.42 + uSeed);',
  '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
  '  vNormal = normalMatrix * normal;',
  '  vView = -mv.xyz;',
  '  gl_Position = projectionMatrix * mv;',
  '}'
].join('\n');

var FRAG = [
  'precision highp float;',
  'varying vec2 vUv;',
  'varying vec3 vNormal;',
  'varying vec3 vView;',
  'uniform float uTime;',
  'uniform float uThrottle;',
  'uniform float uOpacity;',
  'uniform float uPlumeLength,uNearReveal;',
  'uniform float uDensity;',
  'uniform float uRadiant;',
  'uniform float uFlicker;',
  'uniform float uDiamonds;',
  'uniform float uFlow;',
  'uniform float uAdvect;',
  'uniform float uDiamondStrength;',
  'uniform float uFadeStart;',
  'uniform float uSeed;',
  'uniform sampler2D uVideoTex;',
  'uniform float uVideoMix;',
  'uniform float uVideoScroll;',
  'uniform float uVideoBright;',
  'uniform float uVideoRepeat;',
  'uniform vec3 uColorHot;',
  'uniform vec3 uColorBase;',
  'uniform vec3 uColorTip;',
  NOISE_GLSL,
  'void main(){',
  '  float axial = vUv.y;',
  '  float tipness = 1.0 - axial;',


  '  vec2 fp = vec2(vUv.x * 5.0 + uSeed, vUv.y * 7.0 + uAdvect * 0.55);',
  '  float turb = fbm(fp);',
  '  float turb2 = fbm(fp * 2.3 + vec2(uSeed * 3.1, uAdvect * 0.22));',









  '  float tBig = fbm(vec2(vUv.x * 2.0 + uSeed * 1.3, vUv.y * 2.5 + uAdvect * 0.18));',
  '  float t = 0.42 * turb + 0.28 * turb2 + 0.30 * tBig;',


  '  float tip = smoothstep(0.0, 0.30, axial + (t - 0.5) * 0.8);',











  '  float fade = pow(smoothstep(0.0, uFadeStart, axial), 0.7);',













  '  float knot = 0.0;',
  '  if (uDiamonds > 0.5) {',
  '    float ph = axial * uDiamonds * 6.28318;',
  '    float shockJitter = 0.20*sin(ph*0.31 + uAdvect*0.19) + 0.10*sin(uAdvect*0.37);',
  '    knot = pow(0.5 + 0.5 * sin(ph + shockJitter), 9.0);',
  '    knot *= 0.82 + 0.18*sin(ph*0.61+uAdvect*0.31);',
  '    knot *= smoothstep(0.30, 0.55, axial) * (1.0 - smoothstep(0.82, 0.98, axial));',
  '    knot *= uDiamondStrength;',
  '  }',















  '  float bright = fade * tip * (0.62 + 0.78 * t) * (0.62 + 0.98 * knot);',
  '  float rim = abs(dot(normalize(vNormal), normalize(vView)));',
  '  float edge = pow(max(rim, 0.0), 0.55);',








  '  vec3 col = mix(uColorTip, uColorBase, pow(axial, 0.7));',
  '  col = mix(col, vec3(1.0, 0.72, 0.12), smoothstep(0.35, 0.60, axial) * (1.0 - smoothstep(0.72, 0.92, axial)) * 0.55);',
  '  col = mix(col, vec3(1.0, 0.98, 0.86), smoothstep(0.70, 0.92, axial) * 0.9);',
  '  col = mix(col, uColorHot, knot * 0.75 * step(0.30, axial));',
  '  col = mix(col * vec3(0.55, 0.22, 0.10), col, 0.30 + 0.70 * t);',
  '  col *= mix(0.55, 0.35, tipness) + mix(0.60, 0.95, tipness) * t;',
















  '  if (uVideoMix > 0.001) {',
  '    vec2 vidUv = vec2(fract(vUv.x * uVideoRepeat), fract(vUv.y + uAdvect * uVideoScroll * 0.02));',
  '    vec4 vid = texture2D(uVideoTex, vidUv);',
  '    float vidLum = dot(vid.rgb, vec3(0.299, 0.587, 0.114));',
  '    col = mix(col, vid.rgb * uVideoBright, uVideoMix * clamp(vidLum * 1.6, 0.0, 1.0));',
  '  }',
  '  float opticalDepth = uDensity * fade * tip * (0.26 + 0.92 * t) * pow(max(edge,0.0),1.8);',
  '  float alpha = (1.0 - exp(-opticalDepth)) * uOpacity;',
  '  col *= uRadiant * (0.72 + 0.55 * knot + 0.35*smoothstep(0.88,1.0,axial));',


  '  col += vec3(1.0,0.62,0.22)*pow(clamp(bright,0.,1.6),3.0)*1.35*uThrottle; /*198fire selective plume bloom*/',
  '  alpha = clamp(alpha*(1.0+0.45*(1.0-rim)*clamp(bright,0.,1.)*uThrottle),0.,1.);',
  '  col = vec3(1.0)-exp(-col*0.85);',










  '  float tear = fbm(vec2(vUv.x * 6.0 + uSeed * 3.7, vUv.y * 9.0 + uAdvect * 0.25));',
  '  alpha *= mix(1.0, 0.30 + 0.70 * tear, (1.0-smoothstep(0.15, 0.55, rim)) * (0.35 + 0.65 * tipness));',





  '  alpha *= mix(0.55, 0.30, tipness) + mix(0.60, 0.85, tipness) * t;',
  '  alpha *= smoothstep(0.0,uNearReveal,max(0.0,tipness*uPlumeLength));',
  '  if (alpha < 0.004) discard;',
  '  gl_FragColor = vec4(col, alpha);',
  '}'
].join('\n');

var glowTexCache = null;
function glowTexture(T) {
  if (typeof document === 'undefined' || !T || !T.CanvasTexture) return null;
  if (glowTexCache) return glowTexCache;
  var c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  var g = c.getContext('2d');
  var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,220,150,0.85)');
  grad.addColorStop(0.6, 'rgba(255,140,40,0.35)');
  grad.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTexCache = new T.CanvasTexture(c);
  return glowTexCache;
}






function plumeMaterial(T, hot, base, tip, diamondStrength, seed, fadeStart) {





  var whiteTex = null;
  if (T.DataTexture) {
    try {
      whiteTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      whiteTex.needsUpdate = true;
    } catch (e) { whiteTex = null; }
  }
  return new T.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0 },
      uOpacity: { value: 0 },
      uPlumeLength:{value:1},uNearReveal:{value:5},
      uDensity: { value: 1 },
      uRadiant: { value: 1 },
      uFlicker: { value: 7 },
      uMotion: { value: 0 },
      uDiamonds: { value: 0 },
      uFlow: { value: 1 },
      uAdvect: { value: 0 },
      uDiamondStrength: { value: diamondStrength == null ? 0.5 : diamondStrength },
      uFadeStart: { value: fadeStart == null ? 0.35 : fadeStart },
      uSpread: { value: 0 },
      uSeed: { value: seed == null ? 0 : seed },
      uTurb: { value: 0 },
      uBillow: { value: 0 },
      uVideoTex: { value: whiteTex },
      uVideoMix: { value: 0 },
      uVideoScroll: { value: 1.0 },
      uVideoBright: { value: 1.0 },
      uVideoRepeat: { value: 2.0 },
      uColorHot: { value: new T.Color(hot) },
      uColorBase: { value: new T.Color(base) },
      uColorTip: { value: new T.Color(tip) }
    },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.FrontSide,
    fog: false
  });
}








function activeNozzles(engines) {
  var count = Math.max(0, Math.min(9, Math.floor(Number(engines)||0)));
  if(count===3)return [0,1,5];
  return Array.from({length:count},function(_,i){return i;});
}
function nozzleParticleData(stage) {
  var jets=stage==='s2'?1:9, perJet=64, count=jets*perJet;
  var positions=new Float32Array(count*3), attributes=new Float32Array(count*4);
  function fract(v){return v-Math.floor(v);}
  for(var i=0;i<count;i++){
    var jet=Math.floor(i/perJet), k=i%perJet, a=(jet-1)*Math.PI/4;
    positions[i*3]=jet?0.95*Math.cos(a):0;
    positions[i*3+2]=jet?0.95*Math.sin(a):0;
    attributes[i*4]=jet;
    attributes[i*4+1]=(k+.5)/perJet;
    attributes[i*4+2]=fract((i+1)*.61803398875);
    attributes[i*4+3]=fract((i+1)*.75487766625);
  }
  return {positions,attributes,count,perJet,jets};
}
var JET_VERT=[
 'attribute vec4 aParcel;',
 'uniform float uDrop,uThrottle,uEngines,uAdvect,uExpansion,uViewport,uLength,uFill,uEnergy,uActiveMask;',
 'varying float vHeat,vAlpha,vSeed;',
 'void main(){',
 ' float id=aParcel.x; float activeJet=0.0;',
 ' if(uActiveMask>=0.0){ if(mod(floor(uActiveMask/pow(2.0,id)),2.0)>0.5) activeJet=1.0; }',
 ' else if(uEngines>8.5 || (uEngines>0.5 && id<0.5) || (uEngines>2.5 && (abs(id-1.0)<0.1 || abs(id-5.0)<0.1))) activeJet=1.0;',
 ' float age=fract(aParcel.y+uAdvect*(0.23+0.045*aParcel.z));',
 ' float downstream=age*uLength*(0.82+0.18*aParcel.w);',
 ' float merge=smoothstep(0.10,0.85,age);',
 ' float phase=6.2831853*aParcel.z+age*5.0+uAdvect*0.9;',
 ' float radius=(0.09+0.34*sqrt(age)+0.67*age*age*uExpansion)*(0.38+0.62*aParcel.w);',
 ' vec2 swirl=vec2(cos(phase),sin(phase))*radius;',
 ' swirl+=age*vec2(sin(age*14.0+uAdvect*1.6+aParcel.w*6.0),cos(age*10.0+uAdvect*1.3+aParcel.z*6.0))*0.28;',
 ' vec3 p=vec3(position.x*(1.0-0.63*merge)+swirl.x,uDrop-downstream+position.y,position.z*(1.0-0.63*merge)+swirl.y);',
 ' vec4 mv=modelViewMatrix*vec4(p,1.0);',
 ' float diameter=(0.22+0.58*age+0.48*age*age)*(0.65+0.35*uThrottle)*(0.65+0.7*aParcel.w);',
 ' gl_PointSize=clamp(diameter*projectionMatrix[1][1]*uViewport/max(2.0,-2.0*mv.z),1.0,36.0);',
 ' gl_Position=projectionMatrix*mv;',
 ' vHeat=1.0-smoothstep(0.05,1.0,age);',
 ' vAlpha=activeJet*(1.0-smoothstep(uFill,uFill+0.12,age))*uEnergy*(0.12+0.68*pow(uThrottle,1.3)) * smoothstep(0.0,0.025,age)*(1.0-smoothstep(0.50,1.0,age));',
 ' vSeed=aParcel.w;',
 '}'
].join('\n');
var JET_FRAG=[
 'precision mediump float;',
 'varying float vHeat,vAlpha,vSeed;',
 'void main(){',
 ' vec2 q=gl_PointCoord*2.0-1.0;',
 ' float r2=dot(q,q); if(r2>1.0 || vAlpha<0.001)discard;',
 ' float edge=(0.60*exp(-6.5*r2)+0.40*exp(-2.3*r2))*(1.0-smoothstep(0.55,1.0,r2));',
 ' vec3 c=mix(vec3(1.0,0.22,0.035),vec3(1.0,0.92,0.70),pow(vHeat,0.55));',
 ' c*=0.85+0.30*vSeed+0.30*vHeat;',
 ' c+=vec3(1.0,0.55,0.18)*pow(clamp(vHeat,0.0,1.0),3.0)*0.85; /*198fire selective jet bloom*/',
 ' c=vec3(1.0)-exp(-c*1.25);',
 ' gl_FragColor=vec4(c,edge*vAlpha);',
 '}'
].join('\n');
function createNozzleParticles(T,stage,drop){
  if(!T.Points||!T.BufferGeometry||!T.BufferAttribute)return null;
  var data=nozzleParticleData(stage), geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(data.positions,3));
  geometry.setAttribute('aParcel',new T.BufferAttribute(data.attributes,4));
  var material;
  try{material=new T.ShaderMaterial({vertexShader:JET_VERT,fragmentShader:JET_FRAG,
    uniforms:{uDrop:{value:drop},uThrottle:{value:0},uEngines:{value:0},uActiveMask:{value:-1},uAdvect:{value:0},uExpansion:{value:1},uViewport:{value:720},uLength:{value:10},uFill:{value:0},uEnergy:{value:1}},
    transparent:true,blending:T.AdditiveBlending,depthTest:true,depthWrite:false,fog:false});}
  catch(e){geometry.dispose();return null;}
  var particles=new T.Points(geometry,material);
  particles.name='live Merlin nozzle gas parcels';
  particles.frustumCulled=false;
  particles.userData.particleCount=data.count;
  particles.userData.nozzleSource='nominal Octaweb';
  particles.userData.perJet=data.perJet;
  particles.visible=false;
  var size=T.Vector2?new T.Vector2():null;
  particles.onBeforeRender=function(renderer){if(size&&renderer.getDrawingBufferSize)material.uniforms.uViewport.value=renderer.getDrawingBufferSize(size).y;};
  return particles;
}


function validatedNozzleLayout(points,drop){
 if(!Array.isArray(points)||points.length!==9)return null;
 if(points.some(p=>!p||![p.x,p.y,p.z].every(Number.isFinite)))return null;
 var ranked=points.slice().sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
 if(Math.hypot(ranked[0].x,ranked[0].z)>.35)return null;
 var ring=ranked.slice(1).sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
 if(ring.some(p=>Math.hypot(p.x,p.z)<.7||Math.hypot(p.x,p.z)>1.9)||ranked.some(p=>Math.abs(p.y-drop)>1.5))return null;
 for(var i=0;i<8;i++){var a=ring[i],b=ring[(i+1)%8];if(Math.hypot(a.x-b.x,a.z-b.z)<.45)return null;}
 return [ranked[0]].concat(ring).map(p=>({x:p.x,y:p.y-drop,z:p.z}));
}
function setNozzleAnchors(plume,points){
 var gas=plume?.userData?.nozzleGas,layout=validatedNozzleLayout(points,plume?.userData?.drop||0);
 if(!gas||!layout||gas.userData.particleCount!==576)return false;
 var pos=gas.geometry.getAttribute('position');
 for(var i=0;i<gas.userData.particleCount;i++){var p=layout[Math.floor(i/gas.userData.perJet)];pos.setXYZ(i,p.x,p.y,p.z);}
 pos.needsUpdate=true;gas.userData.nozzleSource='validated imported FX markers';
 plume.userData.nozzleAnchors=layout.map(p=>({x:p.x,y:p.y,z:p.z}));

 var ringNodes=plume.userData.ringNodes||[];
 for(var ri=0;ri<ringNodes.length&&ri+1<layout.length;ri++){
  ringNodes[ri].position.x=layout[ri+1].x;
  ringNodes[ri].position.z=layout[ri+1].z;
 }
 return true;
}






var VOLUME_VERT=`
varying vec3 vLocal;
uniform float uExitFrac,uLength,uWidth;
uniform vec2 uBend;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
 float a=.5-position.y;
 vLocal=position;
 vLocal.xz=vLocal.xz*mix(uExitFrac,1.,a)+uBend*(a*uLength/uWidth);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(vLocal,1.);
 #include <logdepthbuf_vertex>
}`;
var VOLUME_FRAG=`
precision highp float;
varying vec3 vLocal;
uniform vec3 uEye;
uniform float uAdvect,uDensity,uThrottle,uLength,uWidth,uSteps,uSeed;
uniform float uShockStrength,uShockSpacingM,uVacuum,uExitFrac,uGroundDistM,uShear;
uniform vec2 uBend;
#include <common>
#include <logdepthbuf_pars_fragment>
// A continuous convected field. Radial waves and longitudinal eddies
// have different scales but advect together with the exhaust.
float hash12(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),
            mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);
}
void main(){
 #include <logdepthbuf_fragment>
 vec3 rd=normalize(vLocal-uEye);
 // Intersect six planes in sheared coordinates. A tight integration
 // interval keeps even a four-step distant sample on the exit plane.
 vec2 bend=uBend*uLength/uWidth;
 vec2 o=uEye.xz-bend*(.5-uEye.y),v=rd.xz+bend*rd.y;
 float taper=.5*(1.-uExitFrac);
 vec4 dist=vec4(.5*uExitFrac+taper*(.5-uEye.y))-vec4(o,-o);
 vec4 rate=vec4(v,-v)+taper*rd.y;
 vec4 hit=dist/(rate+vec4(1.e-8));
 vec4 nearT=mix(hit,vec4(-1.e7),greaterThanEqual(rate,vec4(0.)));
 vec4 farT=mix(vec4(1.e7),hit,greaterThanEqual(rate,vec4(0.)));
 vec2 caps=(vec2(-.5,.5)-uEye.y)/(rd.y+1.e-8);
 float begin=max(max(0.,min(caps.x,caps.y)),max(max(nearT.x,nearT.y),max(nearT.z,nearT.w)));
 float end=min(max(caps.x,caps.y),min(min(farT.x,farT.y),min(farT.z,farT.w)));
 if(end<=begin)discard;
 float ds=(end-begin)/uSteps;
 float opticalStep=ds*length(rd*vec3(uWidth,uLength,uWidth));
 vec3 accum=vec3(0.);float trans=1.;
 float flow=mod(uAdvect,1024.)*2.7;
 for(int i=0;i<28;i++){
  if(float(i)>=uSteps||trans<.012)break;
  float tRay=begin+(float(i)+.5)*ds;
  float axial=clamp(.5-uEye.y-rd.y*tRay,0.,1.);
  float distanceM=axial*uLength;
  if(distanceM>uGroundDistM+.45)continue;
  float span=mix(uExitFrac,1.,axial);
  vec2 uv=(o+v*tRay)*2./span;
  float shear=(.22+.78*smoothstep(0.,.24,axial))*uShear;
  // Convect fine shear streaks faster than the rolling boundary.
  float adv=distanceM*1.18-flow*(1.48+.57*uThrottle);
  float outerFlow=smoothstep(.025,.44,axial)*(1.-.68*uVacuum);
  float roll=noise2(vec2(adv*.43+flow*.29,uSeed+uv.y*1.6))-.5;
  uv+=outerFlow*shear*vec2(.39*roll,.23*sin(adv*.52+roll*4.+uSeed));
  uv+=.20*shear*vec2(sin(adv*.71+uSeed),cos(adv*.49-uSeed));
  float r=length(uv); if(r>1.)continue;
  vec2 eddy=vec2(uv.x*2.5+uv.y*1.7+uSeed*7.,adv+uv.y*.83);
  float billow=noise2(eddy);
  float filament=noise2(eddy*vec2(3.9,2.57)+billow*1.95);
  float shred=noise2(eddy*vec2(15.,3.1)+2.6*filament);
  float n=.48*billow+.32*filament+.20*shred-.5;
  // Compression/expansion fronts intersect off axis, giving oblique
  // cells instead of parallel bands. Pressure matching removes them.
  float phase=distanceM*6.2831853/max(uShockSpacingM,.5)+n*.7;
  float shock=uShockStrength*pow(0.5+0.5*sin(distanceM*6.2831853/max(uShockSpacingM,.5)+n*.7+r*3.9),5.);
  shock=(shock+uShockStrength*pow(.5+.5*sin(phase-r*3.9),5.))*exp(-distanceM/max(3.45*uShockSpacingM,1.))*.72;
  float mixLayer=smoothstep(.14,.78,r)*outerFlow;
  float radius=.53-.078*axial+(.78+mixLayer*.43)*shear*n-.12*shock;
  radius+=outerFlow*.18*roll;
  float rr=r/max(.2,radius);
  float core=exp(-2.25*rr*rr);
  float mixGas=core*(1.-smoothstep(.68,1.,r))*(max(.0,1.+2.6*n*shear));
  float tail=(1.-smoothstep(.42+.32*n+.17*roll,.998,axial))/(1.+2.15*axial);
  // Conservation of mass in the expanding stream. Integrated column
  // density falls with radius even when several plumes overlap.
  float dilution=pow(uExitFrac/span,1.68*uVacuum);
  float density=uDensity*mixGas*tail*dilution*(1.+1.05*shock);
  density*=1.-smoothstep(uGroundDistM-.15,uGroundDistM+.45,distanceM);
  // Oxygen entrainment breaks up the luminous outer mixing layer.
  float entrain=mixLayer*clamp(.57-1.6*n-.52*roll,0.,1.);
  density*=1.-.81*entrain;
  float hot=clamp(.44+core*.64-.78*axial+.54*shock+shear*n*1.42-.25*entrain,0.,1.);
  vec3 ember=vec3(.65,.082,.023);
  vec3 rgb=mix(ember,vec3(1.,.465,.099),smoothstep(.04,.66,hot));
  rgb=mix(rgb,vec3(1.,.993,.932),smoothstep(.58,1.,hot));
  rgb=mix(rgb,vec3(.6,.69,.86)+hot*vec3(.39,.25,.14),uVacuum*.88);
  float opacity=1.-exp(-max(0.,density)*opticalStep*(.82+1.08*uThrottle));
  accum+=trans*opacity*rgb;trans*=1.0-opacity;
 }
 float alpha=1.-trans;if(alpha<.002)discard;
 gl_FragColor=vec4(accum/alpha,alpha);
}`;


function jetEnvelope(d,length,throttle,seed,speedRelMps){
 var rare=d.vacuumFactor||0,exit=d.exitDiameterM||.92;
 var edge=exit*1.54;
 var width=Math.max(edge,d.engineWidthM*1.61+length*(.028+.49*rare*rare));
 var air=Math.pow(1-rare,4),mach=Math.abs(speedRelMps||0)/310;
 return {widthM:width,exitFrac:edge/width,
  density:d.density*(.05+.95*throttle)*(1-.36*rare),
  shear:Math.min(1.42,(.78+.36*throttle+Math.min(.34,.055*mach*mach*air))*(1-.63*rare)),
  seed:seed};
}














var VOLUME_FULL_PX=400,VOLUME_MIN_PX=60,NOZZLE_HIDE_PX=80,NOZZLE_SHOW_PX=105;
function adaptVolumeSteps(projectedPx,tierSteps,nozzle,prev,activeJets){

 var tier=Math.max(1,Math.round((Number(tierSteps)||1)/Math.sqrt(Math.max(1,(Number(activeJets)||9)/9))));
 var min=Math.min(tier,nozzle?4:6);
 var px=Number(projectedPx);
 if(!Number.isFinite(px)||px<=0)return {steps:tier,nozzleVisible:true,px:prev&&Number.isFinite(prev.px)?prev.px:null};
 var smoothed=px;
 if(prev&&Number.isFinite(prev.px)&&prev.px>0){
  var alpha=px>prev.px?0.5:0.15;
  smoothed=prev.px+(px-prev.px)*alpha;
 }
 var t=(Math.log(smoothed)-Math.log(VOLUME_MIN_PX))/(Math.log(VOLUME_FULL_PX)-Math.log(VOLUME_MIN_PX));
 t=t<0?0:t>1?1:t;
 var steps=Math.round(min+(tier-min)*t);
 var nozzleVisible=prev&&prev.nozzleVisible===false?smoothed>NOZZLE_SHOW_PX:smoothed>=NOZZLE_HIDE_PX;
 return {steps:steps,nozzleVisible:nozzleVisible,px:smoothed};
}






function projectedPlumePx(mesh,camera,renderer,eyeWorld){
 try{
  var m=mesh.matrixWorld&&mesh.matrixWorld.elements;
  if(!m||!camera||!eyeWorld)return null;
  var ownLength=mesh.material.uniforms.uLength.value;
  var plumeLength=ownLength;
  var live=mesh.parent&&mesh.parent.userData&&mesh.parent.userData.liveVolumeDimensions;
  if(live&&live.proxyLengthM>0)plumeLength=live.proxyLengthM;
  if(!(ownLength>0)||!(plumeLength>0))return null;
  var worldLength=Math.hypot(m[4],m[5],m[6])*(plumeLength/ownLength);
  var dist=Math.hypot(eyeWorld.x-m[12],eyeWorld.y-m[13],eyeWorld.z-m[14]);
  if(!(worldLength>0)||!(dist>0))return null;
  var viewportH=(camera.userData&&camera.userData.renderViewportHeight)||
   (renderer&&renderer.domElement&&renderer.domElement.height)||
   (typeof innerHeight==='number'?innerHeight:0);
  if(!(viewportH>0))return null;
  var focal=viewportH/(2*Math.tan(((camera.fov||60)*Math.PI)/360));
  return worldLength*focal/Math.max(1,dist-worldLength/2);
 }catch(e){return null;}
}
function createExhaustVolume(T,nozzle,geometry){
 if(!T.BoxGeometry||!T.Vector3||!T.Points||!T.NormalBlending)return null;
 var material=new T.ShaderMaterial({vertexShader:VOLUME_VERT,fragmentShader:VOLUME_FRAG,
 uniforms:{uEye:{value:new T.Vector3()},uShear:{value:1},uAdvect:{value:0},uDensity:{value:1},uThrottle:{value:0},uLength:{value:1},uWidth:{value:1},uNear:{value:7},uSteps:{value:16},uNozzle:{value:nozzle?1:0},uSeed:{value:0},uShockStrength:{value:1},uShockSpacingM:{value:4.7},uVacuum:{value:0},uExitFrac:{value:0.42},uGroundDistM:{value:1e6},uDenseLength:{value:1},uBend:{value:new T.Vector2()}},
 transparent:true,depthTest:true,depthWrite:false,side:T.FrontSide,blending:T.NormalBlending,fog:false});
 material.userData.sideFlip=true;
 var mesh=new T.Mesh(geometry||new T.BoxGeometry(1,1,1),material);mesh.name=nozzle?'continuous Merlin nozzle flame':'integrated luminous exhaust gas';mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=nozzle?9:0;
 var stepState=null;
 mesh.onBeforeRender=function(renderer,scene,camera){
  var eye=material.uniforms.uEye.value;getWorldPosition98(camera,eye);
  var eyeWorld={x:eye.x,y:eye.y,z:eye.z};
  worldToLocal98(mesh,eye);
  var u=material.uniforms,a=.5-eye.y,r=.5*(u.uExitFrac.value+(1-u.uExitFrac.value)*a);
  var b=u.uBend.value,k=a*u.uLength.value/u.uWidth.value;
  var inside=a>0&&a<1&&Math.abs(eye.x-b.x*k)<r&&Math.abs(eye.z-b.y*k)<r;
  var side=inside?T.BackSide:T.FrontSide;if(material.side!==side){material.side=side;material.needsUpdate=true;}
  var mobile=globalThis.UniverseRuntime?.constrained;
  var quality=globalThis.UniverseRuntime?.effects();
  var tierSteps=quality?(nozzle?quality.nozzleSteps:quality.fireSteps):(nozzle?(mobile?8:14):(mobile?16:28));


  if(!quality){material.uniforms.uSteps.value=tierSteps;stepState=null;
   if(!nozzle&&mesh.parent&&mesh.parent.userData)mesh.parent.userData.nozzleVolumesSuppressed=false;return;}
  var budget=adaptVolumeSteps(projectedPlumePx(mesh,camera,renderer,eyeWorld),tierSteps,nozzle,stepState,globalThis.__UniverseActiveJets||mesh.parent?.userData?.activeEngines);
  stepState=budget;
  material.uniforms.uSteps.value=budget.steps;
  mesh.userData.stepBudget=budget;
  if(!nozzle){





   var group=mesh.parent;
   if(group&&group.userData){
    group.userData.nozzleVolumesSuppressed=!budget.nozzleVisible;
    var jets=group.userData.nozzleVolumes||[];
    for(var i=0;i<jets.length;i++)jets[i].visible=!!jets[i].userData.active&&budget.nozzleVisible;
   }
  }
 };
 return mesh;
}
function createNozzleVolumes(T,group,stage,volume){
 if(!volume)return;
 var count=stage==='s2'?1:9,anchors=[],jets=[];
 for(var i=0;i<count;i++){
  var a=(i-1)*Math.PI/4;
  anchors.push({x:i?0.95*Math.cos(a):0,y:0,z:i?0.95*Math.sin(a):0});
  var jet=createExhaustVolume(T,true,volume.geometry);
  if(jet){jet.name+=' '+(i+1);group.add(jet);jets.push(jet);}
 }
 group.userData.nozzleAnchors=anchors;group.userData.nozzleVolumes=jets;
}
function updateNozzleVolumes(plume,profile,advect,drop,lengthScale,ignitionAge){
 var jets=plume.userData.nozzleVolumes||[],anchors=plume.userData.nozzleAnchors||[];
 var active=Array.isArray(profile.activeNozzleIds)?profile.activeNozzleIds:activeNozzles(profile.engines),d=profile.denseVolume;
 if(!d)return;




 var fill=Number.isFinite(lengthScale)?lengthScale:1;
 for(var i=0;i<jets.length;i++){
  var jet=jets[i],p=anchors[i];jet.userData.active=!!p&&active.indexOf(i)>=0;
  jet.visible=jet.userData.active;if(!jet.userData.active)continue;




  var ep=profile.enginePlumes?.[i];
  var throttle=clamp01(Math.min(ep?.throttle??profile.throttle,plume.userData.spool));
  var length=ep?.lengthM>0?ep.lengthM:d.engineLengthM;
  var seed=(profile.seed||0)*4.79+i*.731;
  length*=fill*(1+.029*Math.sin(advect*2.3+seed));
  var cell=ep||d;
  var dir=ep?.direction;
  var bendX=profile.bendX||0,bendZ=profile.bendZ||0;
  if(dir&&dir[1]<-.5){bendX=dir[0]/-dir[1];bendZ=dir[2]/-dir[1];}
  var optics=jetEnvelope(d,length,throttle,seed,profile.speedRelMps);
  var width=optics.widthM;
  jet.position.set(p.x,drop+p.y-length/2,p.z);jet.scale.set(width,length,width);
  setUniforms(jet,{uAdvect:advect,uDensity:optics.density,uShear:optics.shear,uThrottle:throttle,
    uLength:length,uWidth:width,uSeed:seed,uShockStrength:cell.shockStrength||0,
    uShockSpacingM:cell.diamondSpacingM||4.7,uVacuum:d.vacuumFactor||0,
    uExitFrac:optics.exitFrac,uGroundDistM:Math.min(length+10,(profile.altitudeM||0)+1.7),
    uBend:[bendX,bendZ]});
 }
}
function createPlume(T, opts) {
  var o = opts || {};
  var drop = Number.isFinite(o.drop) ? o.drop : 4;
  var group = new T.Group();
  group.name = 'flame plume';
  group.userData.isFlamePlume = true;
  group.userData.three = T;
  group.userData.drop = drop;
  group.userData.stage = o.stage || 's1';



  var gasVolume=createExhaustVolume(T);if(gasVolume){gasVolume.visible=false;group.add(gasVolume);group.userData.gasVolume=gasVolume;createNozzleVolumes(T,group,o.stage,gasVolume);}


  var _Plumes=(typeof globalThis!=='undefined'&&globalThis.UniversePlumes)||null;
  var ventRig=_Plumes?_Plumes.createInstancedRig(T,8,'vent/leak gas jets (shared plume family)'):null;
  if(ventRig){group.add(ventRig.mesh);group.userData.ventRig=ventRig;}


  if(gasVolume){
    group.userData.prevVisible=false;group.userData.ignitionT=0;
    group.visible=false;return group;
  }
  var nozzleGas=createNozzleParticles(T,o.stage,drop);
  if(nozzleGas){group.add(nozzleGas);group.userData.nozzleGas=nozzleGas;}




  var outer = new T.Mesh(
    new T.CylinderGeometry(0.45, 1.0, 1, 32, 24, true),
    plumeMaterial(T, 0xffc040, 0xff7300, 0xbf1500, 0.8, 0, 0.35));
  outer.name = 'flame plume outer';
  outer.frustumCulled = false;



  var core = new T.Mesh(
    new T.CylinderGeometry(0.42, 1.0, 1, 24, 16, true),
    plumeMaterial(T, 0xfffbe0, 0xffd95a, 0xff8000, 1.0, 7.3, 0.12));
  core.name = 'flame plume core';
  core.frustumCulled = false;



  var sheath = new T.Mesh(
    new T.CylinderGeometry(0.50, 1.15, 1, 24, 16, true),
    plumeMaterial(T, 0xffb060, 0xe85d00, 0x8f1a00, 0.0, 3.1, 0.45));
  sheath.name = 'flame plume sheath';
  sheath.frustumCulled = false;










  var tongueA = new T.Mesh(
    new T.CylinderGeometry(0.50, 1.0, 1, 24, 16, true),
    plumeMaterial(T, 0xffc040, 0xff7300, 0xbf1500, 0.8, 11.7, 0.35));
  tongueA.name = 'flame plume tongue A';
  tongueA.frustumCulled = false;
  var tongueB = new T.Mesh(
    new T.CylinderGeometry(0.50, 1.0, 1, 24, 16, true),
    plumeMaterial(T, 0xffb060, 0xe85d00, 0x8f1a00, 0.8, 5.9, 0.45));
  tongueB.name = 'flame plume tongue B';
  tongueB.frustumCulled = false;

  var glow = new T.Sprite(new T.SpriteMaterial({
    map: glowTexture(T), color: 0xffc46b, transparent: true, opacity: 0,
    depthWrite: false, blending: T.AdditiveBlending
  }));
  glow.name = 'flame plume glow';







  var ring = new T.Group();
  ring.name = 'flame plume octaweb ring';
  ring.visible = false;
  var ringNodes = [];
  var ringTex = glowTexture(T);



  var ringMaterial = new T.SpriteMaterial({
    map: ringTex, color: 0xfff2c0, transparent: true, opacity: 0,
    depthWrite: false, blending: T.AdditiveBlending
  });
  for (var ri = 0; ri < 8; ri++) {
    var node = new T.Sprite(ringMaterial);
    node.name = 'flame plume octaweb node';
    node.frustumCulled = false;
    var ra = (ri / 8) * Math.PI * 2;
    node.position.set(Math.cos(ra) * 0.95, 0, Math.sin(ra) * 0.95);
    node.scale.set(0.9, 0.9, 1);
    ring.add(node);
    ringNodes.push(node);
  }
  group.add(outer);
  group.add(core);
  group.add(sheath);
  group.add(tongueA);
  group.add(tongueB);
  group.add(glow);
  group.add(ring);










  var spread = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ map: glowTexture(T), transparent: true,
      opacity: 0, depthWrite: false, blending: T.AdditiveBlending,
      side: T.DoubleSide }));
  spread.name = 'flame plume base spread';
  spread.rotation.x = -Math.PI / 2;
  spread.frustumCulled = false;
  spread.visible = false;
  group.add(spread);



  var sheet = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(T),
    color: 0xffb37a, transparent: true, opacity: 0, depthWrite: false,
    blending: T.AdditiveBlending }));
  sheet.name = 'flame plume ground sheet';
  sheet.frustumCulled = false; sheet.visible = false; sheet.renderOrder = 9;
  group.add(sheet);
  [outer,core,sheath,tongueA,tongueB,glow,spread].forEach(function(m){m.renderOrder=9;});
  ringNodes.forEach(function(m){m.renderOrder=10;});
  group.userData.outer = outer;
  group.userData.core = core;
  group.userData.sheath = sheath;
  group.userData.tongueA = tongueA;
  group.userData.tongueB = tongueB;
  group.userData.glow = glow;
  group.userData.spread = spread;
  group.userData.sheet = sheet;
  group.userData.ring = ring;
  group.userData.ringNodes = ringNodes;
  group.userData.prevVisible = false;
  group.userData.ignitionT = 0;
  group.visible = false;
  return group;
}

function setUniforms(mesh, vals) {
  var u = mesh && mesh.material && mesh.material.uniforms;
  if (!u) return;
  for (var k in vals) if (u[k]){if(u[k].value&&u[k].value.isVector2)u[k].value.set(vals[k][0],vals[k][1]);else u[k].value = vals[k];}
}







function updateVentJets(plume, ventJets, time) {
  var rig = plume.userData.ventRig, T = plume.userData.three;
  var Plumes = (typeof globalThis !== 'undefined' &&
    globalThis.UniversePlumes) || null;
  if (!rig || !T || !Plumes) return 0;
  var jets = Array.isArray(ventJets) ? ventJets.slice(0, rig.capacity) : [];
  var m = new T.Matrix4(), q = new T.Quaternion(),
    pos = new T.Vector3(), scl = new T.Vector3(),
    dir = new T.Vector3(), zAxis = new T.Vector3(0, 0, 1);
  var j = 0;
  for (var i = 0; i < jets.length; i++) {
    var jet = jets[i], st = jet && jet.state;
    if (!st || !(st.lengthM > 0)) continue;
    dir.set(jet.dir[0], jet.dir[1], jet.dir[2]);
    if (!(dir.lengthSq() > 0)) continue;
    dir.normalize();
    q.setFromUnitVectors(zAxis, dir);
    pos.set(jet.x || 0, jet.y || 0, jet.z || 0);
    var w = Math.max(0.03, (st.widthM || 0.1) / 2);
    scl.set(w, w, st.lengthM);
    m.compose(pos, q, scl);
    rig.mesh.setMatrixAt(j, m);
    Plumes.packInstance(rig, j, st);
    j++;
  }
  Plumes.finishRig(rig, j, time);
  return j;
}

function updatePlume(plume, profile, time) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return null;
  var drop = plume.userData.drop || 0;
  var t = Number(time) || 0;

  var _spoolDt = plume.userData.spoolT == null || t < plume.userData.spoolT ? 1/60 : t - plume.userData.spoolT;
  plume.userData.spoolT = t;
  var _target = profile && profile.visible ? profile.throttle : 0;
  var _spool = plume.userData.spool || 0;
  _spool += (_target - _spool) * (1 - Math.exp(-_spoolDt / (_target > _spool ? 0.10 : 0.22)));
  if (_target === 0 && _spool < 0.01) _spool = 0;
  plume.userData.spool = _spool;
  var _tailOff = false;
  if ((!profile || !profile.visible) && _spool > 0.01 && plume.userData.lastProfile &&
      !plume.userData.glbFailed && plume.userData.glbSource !== 'pending') {
    profile = Object.assign({}, plume.userData.lastProfile,
      { visible: true, throttle: _spool, baseSpreadOpacity: 0, baseSpreadFactor: 0 });
    _tailOff = true;
  }
  if (plume.userData.glbFailed || plume.userData.glbSource === 'pending' || !profile || !profile.visible) {


    var _vents = (!plume.userData.glbFailed && profile &&
      Array.isArray(profile.ventJets)) ? profile.ventJets : [];
    var _ventCount = updateVentJets(plume, _vents, t);
    plume.visible = _ventCount > 0;
    if (_ventCount > 0) {
      for (const _m of [plume.userData.outer, plume.userData.core,
        plume.userData.sheath, plume.userData.tongueA,
        plume.userData.tongueB, plume.userData.glow])
        if (_m) _m.visible = false;
      for (const _j of (plume.userData.nozzleVolumes || []))
        _j.visible = false;
      if (plume.userData.gasVolume) plume.userData.gasVolume.visible = false;
    }
    plume.userData.prevVisible = false;
    plume.userData.flowTime=null;plume.userData.flowPhase=0;
    plume.userData.motionTime=null;plume.userData.motionPhase=0;
    if(plume.userData.nozzleGas)plume.userData.nozzleGas.visible=false;
    if (plume.userData.ring) plume.userData.ring.visible = false;
    if (plume.userData.spread) plume.userData.spread.visible = false;
    if (plume.userData.sheet) plume.userData.sheet.visible = false;

    var vel0 = plume.userData.videoEl;
    if (vel0 && !vel0.paused) { try { vel0.pause(); } catch (e) {} }
    return { visible: false, lengthM: 0, widthM: 0, ventJets: _ventCount };
  }



  if (plume.userData.glbFailed && !plume.userData.gasVolume) {
    plume.visible = false;
    plume.userData.prevVisible = false;
    return { visible: false, lengthM: 0, widthM: 0 };
  }



  if (!_tailOff && (!plume.userData.prevVisible || t < plume.userData.ignitionT)) plume.userData.ignitionT = t;
  if (!_tailOff) plume.userData.lastProfile = profile;
  plume.userData.prevVisible = !_tailOff;




  var lastMotion=plume.userData.motionTime;
  if(lastMotion==null || t<lastMotion)plume.userData.motionPhase=t*profile.flickerHz;
  else plume.userData.motionPhase+=(t-lastMotion)*profile.flickerHz;
  plume.userData.motionTime=t;
  var motion=plume.userData.motionPhase+(profile.seed||0)*0.6180339887;
  var wob = 0.4 + 0.6 * profile.throttle;
  var f1 = Math.sin(motion * 2 * Math.PI * 0.9);
  var f2 = Math.sin(motion * 2 * Math.PI * 1.7 + 1.3);
  var len = profile.lengthM * (1 + (0.09 * f1 + 0.05 * f2) * wob);
  var wid = profile.widthM * (1 + 0.06 * f1 * wob);
  var coreLen = profile.coreLengthM * (1 + 0.09 * f1 * wob);
  var coreWid = profile.coreWidthM * (1 + 0.06 * f2 * wob);
  var sheathLen = len * 1.15;
  var sheathWid = wid * (1.6 + 0.35 * profile.throttle);
  var outer = plume.userData.outer;
  var core = plume.userData.core;
  var sheath = plume.userData.sheath;
  var glow = plume.userData.glow;
  var turb = profile.turbulenceAmp == null ? 0 : profile.turbulenceAmp;
  var billow = profile.billow == null ? 0 : profile.billow;
  var flow = profile.flowSpeed == null ? 1 : profile.flowSpeed;

  var last = plume.userData.flowTime;
  if(last == null || t < last) plume.userData.flowPhase = 0;
  else plume.userData.flowPhase += (t-last)*flow;
  plume.userData.flowTime = t;
  var advect = plume.userData.flowPhase;
  var volume=plume.userData.gasVolume;
  var gas=plume.userData.nozzleGas;
  if(!volume){
  if(gas){gas.visible=true;setUniforms(gas,{uThrottle:profile.throttle,uEngines:profile.engines,uActiveMask:Array.isArray(profile.activeNozzleIds)?profile.activeNozzleIds.reduce(function(a,i){return a+Math.pow(2,i);},0):-1,uAdvect:advect,uFill:clamp01((t-plume.userData.ignitionT)*8),uEnergy:0.48+0.26*profile.throttle,uExpansion:1+1.5*(1-Math.exp(-profile.altitudeM/25000)),uLength:Math.min(profile.coreLengthM*.55, (7+10*profile.throttle)*(1+.4*(1-Math.exp(-profile.altitudeM/40000))))});}
  [outer,core,sheath,plume.userData.tongueA,plume.userData.tongueB].forEach(function(m){if(m)setUniforms(m,{uDensity:profile.density||1,uRadiant:profile.radiantPower||1,uAdvect:advect,uMotion:motion});});
  }

  var spreadFactor = profile.baseSpreadFactor == null ? 0 : profile.baseSpreadFactor;
  var spreadM = profile.baseSpreadM == null ? 0 : profile.baseSpreadM;
  var spreadOpacity = profile.baseSpreadOpacity == null ? 0 : profile.baseSpreadOpacity;




  var vel = plume.userData.videoEl;
  if(volume&&vel&&!vel.paused)vel.pause();
  if(!volume){
  if (vel) {
    var vp = videoTextureParams(profile);
    if (Math.abs(vel.playbackRate - vp.playbackRate) > 0.01) {
      try { vel.playbackRate = vp.playbackRate; } catch (e) {}
    }
    if (vel.paused) { var pp = vel.play(); if (pp && pp.catch) pp.catch(function () {}); }
    var vb = vp.brightness;
    [outer, core, sheath, plume.userData.tongueA, plume.userData.tongueB].forEach(function (m) {
      var u = m && m.material && m.material.uniforms;
      if (u && u.uVideoBright) u.uVideoBright.value = vb;
    });
  }
  if (outer) {

    outer.scale.set(wid / 2, len, wid / 2);
    outer.position.y = drop - len / 2;
    setUniforms(outer, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.opacity * 0.65, uPlumeLength:len,uNearReveal:7,uFlicker: profile.flickerHz,



      uDiamonds: profile.outerDiamonds != null ? profile.outerDiamonds : profile.machDiamonds,
      uFlow: flow,
      uTurb: turb, uBillow: billow, uSpread: spreadFactor });
  }
  if (core) {
    core.scale.set(coreWid / 2, coreLen, coreWid / 2);
    core.position.y = drop - coreLen / 2;
    setUniforms(core, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.coreOpacity, uPlumeLength:coreLen,uNearReveal:5,uFlicker: profile.flickerHz,




      uDiamonds: profile.machDiamonds, uFlow: flow * 1.4,
      uTurb: turb * 0.55, uBillow: billow * 0.5, uSpread: spreadFactor * 0.4 });
  }
  if (sheath) {
    sheath.scale.set(sheathWid / 2, sheathLen, sheathWid / 2);
    sheath.position.y = drop - sheathLen / 2;
    setUniforms(sheath, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.sheathOpacity * 0.65, uPlumeLength:sheathLen,uNearReveal:12,uFlicker: profile.flickerHz,
      uDiamonds: 0, uFlow: flow * 0.6,
      uTurb: turb * 2.0, uBillow: billow * 1.4, uSpread: spreadFactor });
  }







  var tongueA = plume.userData.tongueA;
  var tongueB = plume.userData.tongueB;
  var tongueDiamonds = profile.outerDiamonds != null ? profile.outerDiamonds : profile.machDiamonds;
  if (tongueA) {
    var tA = 0.85 * len * (1 + 0.08 * Math.sin(motion * 2 * Math.PI * 1.3 + 2.1) * wob);
    var wA = wid * 0.62;
    tongueA.scale.set(wA / 2, tA, wA / 2);
    tongueA.position.set(wid * 0.38 * Math.sin(motion * 0.9 + 0.7),
      drop - tA / 2, wid * 0.30 * Math.cos(motion * 0.7 + 2.9));
    setUniforms(tongueA, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.opacity * 0.25, uPlumeLength:tA,uNearReveal:12,uFlicker: profile.flickerHz,
      uDiamonds: tongueDiamonds, uFlow: flow * 1.1,
      uTurb: turb * 1.3, uBillow: billow, uSpread: spreadFactor });
  }
  if (tongueB) {
    var tB = 0.95 * len * (1 + 0.08 * Math.sin(motion * 2 * Math.PI * 1.1 + 4.4) * wob);
    var wB = wid * 0.55;
    tongueB.scale.set(wB / 2, tB, wB / 2);
    tongueB.position.set(-wid * 0.42 * Math.sin(motion * 0.8 + 1.2),
      drop - tB / 2, -wid * 0.32 * Math.cos(motion * 0.6 + 1.2));
    setUniforms(tongueB, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.opacity * 0.23, uPlumeLength:tB,uNearReveal:12,uFlicker: profile.flickerHz,
      uDiamonds: tongueDiamonds, uFlow: flow * 0.9,
      uTurb: turb * 1.3, uBillow: billow, uSpread: spreadFactor });
  }
  if (glow) {
    glow.scale.set(profile.glowScaleM, profile.glowScaleM, 1);
    glow.position.y = drop - 1.5;
    if (glow.material) glow.material.opacity = profile.glowOpacity;
  }
  }













  var spread = plume.userData.spread;
  if (spread) {
    var spreadOn = spreadOpacity > 0.02 && spreadM > 0.5;
    spread.visible = spreadOn;
    spread.scale.set(Math.max(0.1, spreadM * (1 + 0.08 * f1 * wob)),
      Math.max(0.1, spreadM * (1 + 0.08 * f1 * wob)), 1);
    spread.position.y = drop - profile.altitudeM - 0.2;
    if (spread.material) spread.material.opacity = spreadOpacity * (0.85 + 0.15 * f1);
  }
  var sheet = plume.userData.sheet;
  if (sheet) {
    sheet.visible = spreadOpacity > 0.02 && spreadM > 0.5;
    sheet.scale.set(Math.max(0.1, spreadM * 2 * (1 + 0.08 * f1 * wob)), 3.5, 1);
    sheet.position.y = drop - profile.altitudeM + 1.2;
    if (sheet.material) sheet.material.opacity = spreadOpacity * 0.55 * (0.85 + 0.15 * f1);
  }




  var ring = plume.userData.ring;
  var ringAge = t - (plume.userData.ignitionT || 0);
  var ringOn = profile.engines >= 9 && ringAge >= 0 && ringAge < 1.5;
  if (ring) {
    ring.visible = ringOn;
    ring.position.y = drop;
    var ringNodes = plume.userData.ringNodes || [];
    for (var ni = 0; ni < ringNodes.length; ni++) {
      if (ringNodes[ni].material) {
        ringNodes[ni].material.opacity = ringOn ?
          (1 - ringAge / 1.5) * profile.coreOpacity * 0.25 : 0;

        if(typeof ringNodes[ni].material.color?.setHex==='function')ringNodes[ni].material.color.setHex(ringAge<0.35?0x7dff9a:0xfff2c0);
      }
    }
  }








  if(volume){
    var dense=profile.denseVolume||denseExhaustProfile(profile.throttle,profile.engines,profile.altitudeM,plume.userData.stage,profile.speedRelMps);


    if(sheet)sheet.visible=false;
    if(spread)spread.visible=false;
    if(ring)ring.visible=false;
    volume.visible=false;
    var fill=(0.25+0.75*clamp01((t-plume.userData.ignitionT)*2.8))*(1+.035*f1*wob)*Math.min(1,Math.sqrt(_spool/Math.max(profile.throttle,0.01)));
    updateNozzleVolumes(plume,profile,advect,drop,fill,t-plume.userData.ignitionT);
    plume.userData.liveVolumeDimensions={denseLengthM:dense.lengthM,denseWidthM:dense.widthM,tailM:dense.tailM,proxyLengthM:dense.engineLengthM,proxyWidthM:jetEnvelope(dense,dense.engineLengthM,profile.throttle,0,profile.speedRelMps).widthM,density:dense.density,activeNozzles:(plume.userData.nozzleVolumes||[]).filter(j=>j.visible).length};
    if(!plume.userData.surfacesHidden){
      for(const m of [outer,core,sheath,plume.userData.tongueA,plume.userData.tongueB])if(m)m.visible=false;
      plume.userData.surfacesHidden=true;
    }

    if(gas)gas.visible=false;
    if(glow)glow.visible=false;
  }
  var _ventShown = updateVentJets(plume, profile.ventJets, t);
  plume.visible = true;
  return { visible: true, lengthM: len, widthM: wid, ventJets: _ventShown,
    coreLengthM: coreLen, coreWidthM: coreWid,
    sheathLengthM: sheathLen, sheathWidthM: sheathWid,
    opacity: profile.opacity,
    machDiamonds: profile.machDiamonds,
    diamondSpacingM: profile.diamondSpacingM || 0,
    baseSpreadM: spreadM, baseSpreadOpacity: spreadOpacity,
    ringVisible: !volume&&ringOn };
}


function plumeCold(plume, engines) {
  if (!plume) return;
  if (plume.userData) { plume.userData.spool = 0; plume.userData.spoolT = null; plume.userData.lastProfile = null; }
  if (plume.userData && plume.userData.isFlamePlume) {
    updatePlume(plume, flameProfile({ throttle: 0, engines: engines || 9, altitudeM: 0 }), 0);
  } else if (plume.material) {
    plume.material.opacity = 0;
  }
}










function setPlumeVideoTexture(plume, texture, mix) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return false;
  var m = (mix == null ? 0.85 : Math.max(0, Math.min(1, Number(mix) || 0)));
  var parts = [plume.userData.outer, plume.userData.core, plume.userData.sheath,
    plume.userData.tongueA, plume.userData.tongueB];
  var any = false;
  for (var i = 0; i < parts.length; i++) {
    var u = parts[i] && parts[i].material && parts[i].material.uniforms;
    if (!u) continue;
    if (texture && u.uVideoTex) u.uVideoTex.value = texture;
    if (u.uVideoMix) u.uVideoMix.value = m;
    any = true;
  }
  plume.userData.videoTexture = texture || null;
  plume.userData.videoMix = m;
  return any;
}









var plumeGLBCache = {};
function loadPlumeGLB(url) {
  if (typeof window === 'undefined') return Promise.resolve(null);
  var u = url || plumeGLBSpec().url;




  if (plumeGLBCache[u]) return plumeGLBCache[u];





  var rawParse = import('three/addons/loaders/GLTFLoader.js').then(function (mod) {
    var Loader = mod.GLTFLoader || (mod.default && mod.default.GLTFLoader);
    if (!Loader) return null;
    var loader = new Loader();
    return loader.loadAsync(u).then(function (gltf) {
      var geos = { outer: null, core: null, sheath: null, texture: null };
      var scene = gltf && gltf.scene;
      if (!scene) return null;
      walk98(scene,function (o) {
        if (!o || !o.geometry) return;
        var n = String(o.name || '').toLowerCase();
        if (n.indexOf('outer') >= 0) geos.outer = o.geometry;
        else if (n.indexOf('core') >= 0) geos.core = o.geometry;
        else if (n.indexOf('sheath') >= 0) geos.sheath = o.geometry;
        if (!geos.texture && o.material && o.material.map) geos.texture = o.material.map;
      });
      if (!geos.outer || !geos.core || !geos.sheath) return null;
      return geos;
    });
  });
  var decided = false;
  plumeGLBCache[u] = new Promise(function (resolve) {
    var timer = setTimeout(function () {
      if (decided) return; decided = true;
      rawParse.then(function (geos) {
        if (geos) { ['outer','core','sheath'].forEach(function (k) { try { geos[k] && geos[k].dispose && geos[k].dispose(); } catch (e) {} });
          try { if (geos.texture) { if (geos.texture.image && geos.texture.image.close) geos.texture.image.close(); geos.texture.dispose && geos.texture.dispose(); } } catch (e) {} }
        delete plumeGLBCache[u];
      }, function () { delete plumeGLBCache[u]; });
      resolve(null);
    }, 20000); if (timer && timer.unref) timer.unref();
    rawParse.then(function (geos) {
      if (decided) return; decided = true; clearTimeout(timer);
      if (!geos) delete plumeGLBCache[u];
      resolve(geos);
    }, function () {
      if (decided) return; decided = true; clearTimeout(timer);
      delete plumeGLBCache[u]; resolve(null);
    });
  });
  return plumeGLBCache[u];
}









function attachPlumeGLB(plume, url) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return Promise.resolve(false);
  plume.userData.glbLoaded = false;
  plume.userData.glbFailed = false;
  plume.userData.glbSource = 'pending';
  plume.visible = false;
  if (typeof window !== 'undefined') {
    if (!window.UniverseFlameGlb) window.UniverseFlameGlb = { loaded: 0, failed: 0 };
  }
  function done(ok) {
    if (typeof window !== 'undefined' && window.UniverseFlameGlb) {
      if (ok) window.UniverseFlameGlb.loaded++; else window.UniverseFlameGlb.failed++;
    }
    return ok;
  }


  function fail() {
    plume.userData.glbLoaded = false;
    plume.userData.glbFailed = true;
    plume.userData.glbSource = 'none';
    plume.visible = false;
    if (typeof console !== 'undefined' && console.warn) console.warn('Plume GLB unavailable — no plume shown (no substitute geometry)');
    if (typeof window !== 'undefined' && window.UniverseLoadIssue) window.UniverseLoadIssue('Plume geometry', 'GLB unavailable — no substitute plume rendered');
    return done(false);
  }
  return loadPlumeGLB(url).then(function (geos) {
    if (!geos) return fail();
    var map = { outer: plume.userData.outer, core: plume.userData.core, sheath: plume.userData.sheath };
    var ok = true;
    ['outer', 'core', 'sheath'].forEach(function (k) {
      var mesh = map[k];
      if (mesh && geos[k]) {
        if (mesh.geometry && mesh.geometry.dispose) { try { mesh.geometry.dispose(); } catch (e) {} }
        mesh.geometry = geos[k];
      } else ok = false;
    });
    if (!ok) return fail();
    plume.userData.glbLoaded = true;
    plume.userData.glbFailed = false;
    plume.userData.glbSource = 'glb';



    if (typeof window !== 'undefined' && window.UniverseClearLoadIssue) window.UniverseClearLoadIssue('Plume geometry');
    return done(true);
  }).catch(function () { return fail(); });
}













function loadPlumeVideo(T, urls) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  var list = [].concat(urls || []).filter(function (u) { return !!u; });
  if (!list.length || !T || !T.VideoTexture) return Promise.resolve(null);
  function tryOne(i) {
    if (i >= list.length) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('crossorigin', 'anonymous');
      var settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      function onCan() {
        video.removeEventListener('canplay', onCan);
        var tex = null;
        try {
          tex = new T.VideoTexture(video);
          tex.flipY = false;
          tex.minFilter = T.LinearFilter || tex.minFilter;
          tex.magFilter = T.LinearFilter || tex.magFilter;
          tex.wrapS = T.RepeatWrapping || tex.wrapS;
          tex.wrapT = T.RepeatWrapping || tex.wrapT;
        } catch (e) { tex = null; }
        if (!tex) return done(null);
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
        done({ texture: tex, video: video, src: list[i] });
      }
      function onErr() {
        video.removeEventListener('error', onErr);
        done(null);
      }
      video.addEventListener('canplay', onCan);
      video.addEventListener('error', onErr);
      video.src = list[i];
      video.load();





      setTimeout(function () {
        if (!settled) { try { video.src = ''; video.load(); } catch (e) {} done(null); }
      }, 60000);
    }).then(function (r) { return r || tryOne(i + 1); });
  }
  return tryOne(0);
}










function attachPlumeVideo(plume, T, urls) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return Promise.resolve(false);
  if (typeof window !== 'undefined') {
    if (!window.UniverseFlameVideo) window.UniverseFlameVideo = { loaded: 0, failed: 0, src: null, videos: [] };
  }
  function done(ok, src) {
    if (typeof window !== 'undefined' && window.UniverseFlameVideo) {
      if (ok) { window.UniverseFlameVideo.loaded++; window.UniverseFlameVideo.src = src || null; }
      else window.UniverseFlameVideo.failed++;
    }
    return ok;
  }
  return loadPlumeVideo(T, urls).then(function (r) {
    if (!r) {
      if (typeof console !== 'undefined' && console.warn) console.warn('Real-fire video unavailable — shader surface only (no substitute texture)');
      if (typeof window !== 'undefined' && window.UniverseLoadIssue) window.UniverseLoadIssue('Real-fire video', 'shader surface only — video failed to load');
      return done(false);
    }
    if (typeof window !== 'undefined' && window.UniverseClearLoadIssue) window.UniverseClearLoadIssue('Real-fire video');
    var mix = videoTextureParams({ throttle: 1 }).mix;
    if (!setPlumeVideoTexture(plume, r.texture, mix)) return done(false);
    plume.userData.videoEl = r.video;
    plume.userData.videoTex = r.texture;
    plume.userData.videoSrc = r.src;
    if (typeof window !== 'undefined' && window.UniverseFlameVideo) {
      window.UniverseFlameVideo.videos.push({ el: r.video, src: r.src });
    }
    return done(true, r.src);
  }).catch(function () { return done(false); });
}

var api = {
  flameProfile: flameProfile,
  enginesForBoosterPhase: enginesForBoosterPhase,
  activeNozzles: activeNozzles,
  nozzleParticleData: nozzleParticleData,
  validatedNozzleLayout: validatedNozzleLayout,
  setNozzleAnchors: setNozzleAnchors,
  nozzleVertexShader: JET_VERT,
  denseExhaustProfile:denseExhaustProfile,
  plumeExpansionState:plumeExpansionState,
  ambientPressurePa:ambientPressurePa,
  NOZZLES:NOZZLES,
  OWNER_BOUND_HALF_ANGLE_DEG:OWNER_BOUND_HALF_ANGLE_DEG,
  adaptVolumeSteps:adaptVolumeSteps,
  projectedPlumePx:projectedPlumePx,
  jetEnvelope: jetEnvelope, volumeFragmentShader: VOLUME_FRAG,
  nozzleFragmentShader: JET_FRAG,
  plumeGLBSpec: plumeGLBSpec,
  videoTextureParams: videoTextureParams,
  createPlume: createPlume,
  updatePlume: updatePlume,
  updateVentJets: updateVentJets,
  plumeCold: plumeCold,
  setPlumeVideoTexture: setPlumeVideoTexture,
  loadPlumeGLB: loadPlumeGLB,
  attachPlumeGLB: attachPlumeGLB,
  loadPlumeVideo: loadPlumeVideo,
  attachPlumeVideo: attachPlumeVideo,




  vertexShader: VERT,
  fragmentShader: FRAG,
  walkStats98: walkStats98
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.UniverseFlame = api;
})();
