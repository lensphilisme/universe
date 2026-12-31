/* deep-local-85: Simulation-only atmosphere shell attach + optical-depth
   lookup, verbatim from core. Callers: universe-continuous-earth.js and
   the @world:simulation destination-atmosphere block in app.js;
   Observation never loads this file (observation manifest excludes it).
   Core keeps profiles, read by the both-worlds destination path. */
(function (root) {
/* deep-local-98: bounded mutation/render/warmup scene-graph walks.
 * Iterative *98 replicas; sane-tree results identical, cyclic/
 * shared/deep graphs bounded (full rationale in reports). */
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
/* updateMatrixWorld node, verbatim + Camera/SkinnedMesh post-steps. */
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
/* updateWorldMatrix node, verbatim + Camera inverse post-step. */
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
/* Box3 expandByObject replica, iterative preorder. */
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
/* Raycaster intersect replica, iterative preorder. */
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
/* Object3D.clone(true) replica, iterative preorder. */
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
/* Ancestor-chain walk, capped, each node once. */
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
  'use strict';
  root.UniversePhysicalAtmosphere._registerFlight(function (core) {
  var profiles = core.profiles;

// Spherical optical depth depends on altitude and zenith cosine only.
// Reference quadrature retained, with dense samples near the horizon.
/* 171: third column is the ozone tent-density integral (km at
 * peak density); bo (env OZONE171) turns it into optical depth.
 * lightOpticalDepth keeps its 2-column contract for old callers. */
function ozoneDensity171(p,alt){const pk=p.ozPeakKm??25,wd=p.ozWidthKm??15;
 return Math.max(0,Math.min(1,1-Math.abs(alt-pk)/wd));}
function lightOpticalDepth171(R,p,h,mu){
 const r=R+h,top=R+p.top,horizon=-Math.sqrt(Math.max(0,1-(R/r)**2));
 if(mu<horizon-1e-10)return [1e6,1e6,1e6];
 const b=r*mu,end=Math.max(0,-b+Math.sqrt(Math.max(0,b*b-(r-top)*(r+top))));
 let rayleigh=0,mie=0,ozone=0;
 for(let i=0;i<12;i++){const x=(i/12)**2*end,y=((i+1)/12)**2*end,d=(x+y)*.5,alt=Math.max(0,Math.sqrt(r*r+2*b*d+d*d)-R);rayleigh+=Math.exp(-alt/p.hr)*(y-x);mie+=Math.exp(-alt/p.hm)*(y-x);ozone+=ozoneDensity171(p,alt)*(y-x);}
 return [rayleigh,mie,ozone];
}
function lightOpticalDepth(R,p,h,mu){
 const d=lightOpticalDepth171(R,p,h,mu);return [d[0],d[1]];
}
function opticalDepthTable(R,p,width=256,height=192){
 const data=new Float32Array(width*height*4);
 for(let y=0;y<height;y++){const h=p.top*(y/(height-1))**2,horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2));
  for(let x=0;x<width;x++){const mu=horizon+(1-horizon)*(x/(width-1))**2,d=lightOpticalDepth171(R,p,h,mu),i=(y*width+x)*4;data[i]=d[0];data[i+1]=d[1];data[i+2]=d[2];data[i+3]=1; /*171 ozone in free B channel, same table*/}
 }
 return {data,width,height};
}
function sampleOpticalDepth171(t,R,p,h,mu){
 const horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2));if(mu<horizon-1e-10)return [1e6,1e6,1e6];
 const x=Math.sqrt(Math.max(0,Math.min(1,(mu-horizon)/(1-horizon))))*(t.width-1),y=Math.sqrt(Math.max(0,Math.min(1,h/p.top)))*(t.height-1),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 const at=(u,v,k)=>t.data[(Math.min(t.height-1,v)*t.width+Math.min(t.width-1,u))*4+k];
 return [0,1,2].map(k=>(1-b)*((1-a)*at(i,j,k)+a*at(i+1,j,k))+b*((1-a)*at(i,j+1,k)+a*at(i+1,j+1,k)));
}
function sampleOpticalDepth(t,R,p,h,mu){
 const horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2));if(mu<horizon-1e-10)return [1e6,1e6];
 const x=Math.sqrt(Math.max(0,Math.min(1,(mu-horizon)/(1-horizon))))*(t.width-1),y=Math.sqrt(Math.max(0,Math.min(1,h/p.top)))*(t.height-1),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 const at=(u,v,k)=>t.data[(Math.min(t.height-1,v)*t.width+Math.min(t.width-1,u))*4+k];
 return [0,1].map(k=>(1-b)*((1-a)*at(i,j,k)+a*at(i+1,j,k))+b*((1-a)*at(i,j+1,k)+a*at(i+1,j+1,k)));
}
function attach(T,group,origin,options={}){
 if(root.UniverseGPU)return null;
 const id=options.id||'earth',p=profiles[id];if(!p)return null;
 const R=options.radiusKm||6371,Ra=R+p.top,k=options.unitsPerKm||1000;
 let opticalTexture=null,lookupRadius=null,attemptedRadius=null;const lookupEnabled=!!options.fastLookup&&!!T.DataTexture&&!!T.FloatType;
 const uniforms={eyeKm:{value:new T.Vector3()},sunDir:{value:new T.Vector3(-.45,.7,.5).normalize()},center:{value:new T.Vector3()},radius:{value:R},top:{value:Ra},toKm:{value:1/k},hr:{value:p.hr},hm:{value:p.hm},br:{value:new T.Vector3(...p.br)},bm:{value:new T.Vector3(...p.bm)},be:{value:new T.Vector3(...p.be)},bo171:{value:new T.Vector3(...(p.bo||[0,0,0]))},albedo171:{value:new T.Vector3(...[0,1,2].map(i=>Math.max(0,Math.min(1,(p.br[i]+p.bm[i])/Math.max(1e-12,p.br[i]+p.be[i]+((p.bo||[0,0,0])[i]))))))},oz171:{value:new T.Vector2(p.ozPeakKm??25,p.ozWidthKm??15)},ms171:{value:1},asym:{value:p.g},solar:{value:1},opticalDepth:{value:null},lookupSize:{value:new T.Vector2(256,192)},useLookup:{value:0},viewSamples:{value:32},groundOccluded:{value:options.groundOccluded?1:0}}; /* batch123 */
 const vertex=`
 varying vec3 w;
 #include <common>
 #include <logdepthbuf_pars_vertex>
 void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 #include <logdepthbuf_vertex>
 }`;
 const fragment=`
 precision highp float;
 varying vec3 w;
 uniform vec3 eyeKm,sunDir,center,br,bm,be,bo171,albedo171;uniform vec2 oz171;uniform float ms171;
 uniform float radius,top,toKm,hr,hm,asym,solar,useLookup,viewSamples,groundOccluded;
 uniform sampler2D opticalDepth;uniform vec2 lookupSize;
 #include <common>
 #include <logdepthbuf_pars_fragment>
 vec2 hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=(length(p)-r)*(length(p)+r),h=b*b-c;if(h<0.)return vec2(1e20,-1e20);h=sqrt(h);return vec2(-b-h,-b+h);}
 vec3 density171(vec3 p){float h=max(0.,length(p)-radius);return vec3(exp(-h/hr),exp(-h/hm),clamp(1.-abs(h-oz171.x)/oz171.y,0.,1.));}
 vec3 lightDepth(vec3 p,vec3 d){
 if(useLookup>.5){
  // Polish5: no hit() pair here. The lookup table already encodes
  // the planet shadow (lightOpticalDepth returns 1e6 below the
  // horizon cosine), so the old ground-hit test duplicated it at
  // two sphere intersections per view sample. Bilinear mixing at
  // the terminator texel only softens exp(-beta*OD) where it is
  // already ~0. The reference path below keeps the exact test.
  float r=length(p),alt=max(0.,r-radius),horizon=-sqrt(max(0.,1.-radius*radius/(r*r))),mu=dot(p/r,d);
  vec2 q=sqrt(clamp(vec2((mu-horizon)/(1.-horizon),alt/(top-radius)),0.,1.))*(lookupSize-1.);
  vec2 i=floor(q),f=fract(q),j=min(i+1.,lookupSize-1.);
  vec3 a=texture2D(opticalDepth,(i+.5)/lookupSize).rgb,b=texture2D(opticalDepth,(vec2(j.x,i.y)+.5)/lookupSize).rgb,c=texture2D(opticalDepth,(vec2(i.x,j.y)+.5)/lookupSize).rgb,d0=texture2D(opticalDepth,(j+.5)/lookupSize).rgb;
  return mix(mix(a,b,f.x),mix(c,d0,f.x),f.y);
 }
 vec2 h=hit(p,d,top),g=hit(p,d,radius);if(g.x>.001&&g.x<h.y)return vec3(1e6);
 float end=max(0.,h.y);vec3 od=vec3(0.);for(int i=0;i<12;i++){float a=float(i)/12.,b=float(i+1)/12.;float x=a*a*end,y=b*b*end;od+=density171(p+d*((x+y)*.5))*(y-x);}return od;}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize((w-center)*toKm-eyeKm);
 vec2 shell=hit(eyeKm,d,top);float a=max(0.,shell.x),b=shell.y;if(b<=a)discard;
 vec2 ground=hit(eyeKm,d,radius);bool groundRay=ground.x>a&&ground.x<b;float shellEnd=b;if(groundRay)b=ground.x;
 /* root266 limb gap: batch123 discarded every analytic-sphere
  * ground ray, but the faceted tile mesh sags below the datum
  * sphere between vertices (z2 root cell chord sag ~1.92 km),
  * so limb pixels with no surface fragment kept the near-black
  * atmosphere-pass background: dark segments at the horizon.
  * Discard only rays guaranteed mesh-covered (hit a sphere
  * shrunk past worst sag + vertex depression); gap-band rays
  * integrate tangent haze to the true ground hit instead. */
 if(groundOccluded>.5&&groundRay){vec2 mesh=hit(eyeKm,d,radius-2.5);if(mesh.x>a&&mesh.x<shellEnd)discard;}
 if(b<=a)discard;
 vec3 viewOD=vec3(0.);vec3 sumR=vec3(0.),sumM=vec3(0.),sumMS171=vec3(0.);
 // Polish5: same midpoint quadrature, cheaper arithmetic. ds is
 // constant along the segment (was two divisions + two mixes per
 // sample); altitude comes from the ray quadratic |eye+d*t|^2
 // instead of length(p) per sample. Sample positions identical.
 float ds=(b-a)/viewSamples,eye2=dot(eyeKm,eyeKm),eyeD=dot(eyeKm,d);
 for(int i=0;i<32;i++){if(float(i)>=viewSamples)break;float t=a+ds*(float(i)+.5);vec3 p=eyeKm+d*t;float alt=max(0.,sqrt(max(0.,eye2+2.*eyeD*t+t*t))-radius);vec3 den=vec3(exp(-alt/hr),exp(-alt/hm),clamp(1.-abs(alt-oz171.x)/oz171.y,0.,1.)),mid=viewOD+den*ds*.5,light=lightDepth(p,sunDir);vec3 eSun171=exp(-(br*light.x+be*light.y+bo171*light.z)),tView171=exp(-(br*mid.x+be*mid.y+bo171*mid.z)),tr=tView171*eSun171;sumR+=tr*den.x*ds;sumM+=tr*den.y*ds;sumMS171+=tView171*albedo171*(1.-eSun171)*sqrt(eSun171)*(br*den.x+bm*den.y)*ds;/*174 aerosol re-scatters too*/viewOD+=den*ds;}
 float mu=dot(d,sunDir),pr=3./(16.*3.14159265)*(1.+mu*mu),g=asym,hg=max(.001,1.+g*g-2.*g*mu),pm=(1.-g*g)/(4.*3.14159265*hg*sqrt(hg));
 vec3 radiance=solar*4.2*(sumR*br*pr+sumM*bm*pm+ms171*sumMS171*0.05); /*197earth ISS limb thinner paler, disc skylight in surface shader*/ /*171/174 second-order isotropic 1/4pi, labelled approx*/
 vec3 trans=exp(-(br*viewOD.x+be*viewOD.y+bo171*viewOD.z));
 // laneB241: optically thick tangent rays are the brightest part
 // of a real daytime sky (multiple scattering), never black. The
 // single-scatter sum alone can come out near zero on those rays
 // in the product pass, painting the black horizon band. Floor
 // the radiance by the opaque fraction with a daylight horizon
 // tint, scaled by solar so night/terminator stays dark.
 radiance+=solar*vec3(.055,.075,.095)*(1.-dot(trans,vec3(.2126,.7152,.0722)));
 // laneB241 black horizon band: sky rays forced alpha=1, so any
 // near-horizon ray whose integrated radiance came out near zero
 // replaced the daylight sky dome with opaque black (measured
 // (3,4,4) band over a (131,158,165) dome; uniforms eyeKm/sunDir/
 // radius/top/toKm all sane, lookup on/off and solar x5 unchanged).
 // Alpha is optical opacity for every ray: rgb=radiance/alpha
 // blended at alpha still contributes exactly radiance over black
 // space (no double opacity), and over the dome/surface the
 // background shows through by the ray's real transmittance.
 float alpha=clamp(1.-dot(trans,vec3(.2126,.7152,.0722)),.0001,1.);
 gl_FragColor=vec4(radiance/max(alpha,.02),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,fog:false}); (mat.userData??={}).sideFlip=true; /* Front<->Back at atmosphere top: warmup precompiles both, no ascent compile */
 const mesh=new T.Mesh(new T.SphereGeometry(Ra*k,128,96),mat);mesh.position.copy(origin);if(!options.centered)mesh.position.y-=R*k;
 uniforms.center.value.copy(mesh.position);mesh.frustumCulled=false;mesh.renderOrder=8;mesh.name=id+' integrated atmosphere';group.add(mesh);
 let _lookupAt=0;function updateLookup(){ /* batch181 throttle */
  const _now=Date.now();if(_now-_lookupAt<500)return;_lookupAt=_now;
  const quality=lookupEnabled?root.UniverseRuntime?.quality()?.name:null,fast=!!quality; /* lookup at every quality: removes inner 12-sample light loop, view samples unchanged */
  if(fast&&attemptedRadius!==uniforms.radius.value){attemptedRadius=uniforms.radius.value;
   try{const table=opticalDepthTable(attemptedRadius,p),tex=new T.DataTexture(table.data,table.width,table.height,T.RGBAFormat,T.FloatType);tex.minFilter=tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;opticalTexture?.dispose();opticalTexture=tex;lookupRadius=attemptedRadius;uniforms.opticalDepth.value=tex;uniforms.lookupSize.value.set(table.width,table.height);}catch(e){console.warn('Atmosphere lookup unavailable',e.message);}
  }
  uniforms.useLookup.value=fast&&opticalTexture&&lookupRadius===uniforms.radius.value?1:0;
  uniforms.viewSamples.value=root.UniverseRuntime?.constrained?16:quality==='low'?16:quality==='balanced'?24:32; /* batch203 */
 }
 return {mesh,profile:p,setMarsDust(opacity){
  if(options.id!=='mars'||!Number.isFinite(opacity))return;
  const k=Math.max(.5,Math.min(6,opacity/.43));
  uniforms.bm.value.fromArray(p.bm).multiplyScalar(k);
  uniforms.be.value.fromArray(p.be).multiplyScalar(k);
  for(let i=0;i<3;i++)uniforms.albedo171.value.setComponent(i,(p.br[i]+k*p.bm[i])/(p.br[i]+k*p.be[i]));
 },report:()=>({lookup:!!uniforms.useLookup.value,viewSamples:uniforms.viewSamples.value,referenceLightSamples:12,ozone171:(p.bo||[]).some(v=>v>0),msStrength171:uniforms.ms171.value,multipleScattering171:'second-order-approx'}),setRadius(radiusKm){if(Number.isFinite(radiusKm)&&radiusKm>0){uniforms.radius.value=radiusKm;uniforms.top.value=radiusKm+p.top;}},update(camera,unitsPerKm=k,eyePosition){updateLookup(); /* deep-local-155 eye may be absolute metres while mesh world is root-offset relative; caller passes the eye in mesh-world metres */const _ps=mesh.parent?getWorldScale98(mesh.parent,new T.Vector3()).x:1;mesh.scale.setScalar((unitsPerKm/_ps)/k*uniforms.top.value/Ra); /* deep-local-63 Step B localPerKm */uniforms.toKm.value=1/unitsPerKm;getWorldPosition98(mesh,uniforms.center.value);uniforms.eyeKm.value.copy(eyePosition||camera.position).sub(uniforms.center.value).multiplyScalar(1/unitsPerKm);uniforms.ms171.value=root.UniverseEnv?.msStrength171?root.UniverseEnv.msStrength171(uniforms.eyeKm.value.length()/uniforms.radius.value):1; /*171 angular LOD, distance only*/const side=uniforms.eyeKm.value.length()>uniforms.top.value?T.FrontSide:T.BackSide;if(mat.side!==side){mat.side=side;mat.needsUpdate=true;}},setSun(direction,relativeIrradiance=1){uniforms.sunDir.value.copy(direction).normalize();uniforms.solar.value=relativeIrradiance;},setGroundOccluded(v){uniforms.groundOccluded.value=v?1:0;}}; /* deep-local-111 holder atmosphere */
}

  return { attach: attach, lightOpticalDepth: lightOpticalDepth,
           lightOpticalDepth171: lightOpticalDepth171,
           ozoneDensity171: ozoneDensity171,
           opticalDepthTable: opticalDepthTable,
           sampleOpticalDepth: sampleOpticalDepth,
           sampleOpticalDepth171: sampleOpticalDepth171 };
  });
})(typeof window !== 'undefined' ? window : globalThis);
