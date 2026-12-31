





































(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseLaunchCam = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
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
     if(Number.isFinite(tmpVec.x)&&Number.isFinite(tmpVec.y)&&
        Number.isFinite(tmpVec.z))box.expandByPoint(tmpVec);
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





    if(Number.isFinite(tmpBox.min.x)&&Number.isFinite(tmpBox.min.y)&&
       Number.isFinite(tmpBox.min.z)&&Number.isFinite(tmpBox.max.x)&&
       Number.isFinite(tmpBox.max.y)&&Number.isFinite(tmpBox.max.z))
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




  var VIEWS = ['ground', 'top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'cabin', 'screens', 'window-fwd', 'window-side'];
  var ORBIT_VIEWS = ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway'];
  var CABIN_VIEWS = ['cabin', 'screens', 'window-fwd', 'window-side'];



  var DEFAULTS = {
    'top': { yaw: 0, pitch: 1.35, dist: 135, fov: 60 },
    'bottom': { yaw: 0, pitch: -1.35, dist: 130, fov: 60 },










    'chase': { yaw: 0.9, pitch: 0.14, dist: 215, fov: 60 },
    'orbit': { yaw: 0.7, pitch: 0.38, dist: 230, fov: 60 },
    'booster': { yaw: 0.7, pitch: 0.18, dist: 125, fov: 60 },
    'dragon': { yaw: 0.7, pitch: 0.18, dist: 17, fov: 60 },
    'cutaway': { yaw: 0.7, pitch: 0.12, dist: 100, fov: 60 },
    'cabin': { yaw: 0, pitch: 0, dist: 0, fov: 70 },
    'screens': { yaw: 0, pitch: 0, dist: 0, fov: 55 },
    'window-fwd': { yaw: 0, pitch: 0, dist: 0, fov: 70 },
    'window-side': { yaw: 0, pitch: 0, dist: 0, fov: 70 }
  };
  var DIST_LIMITS = { top: [40, 600], bottom: [30, 500], chase: [15, 400], orbit: [60, 1200], booster: [12, 2000], dragon: [7, 1000], cutaway: [12, 600] };
  var FOV_LIMITS = [24, 100];





  var ORBIT_PITCH_LIMIT = 1.45, CABIN_PITCH_LIMIT = 1.20;








  var DESTINATION_VIEWS = ['observer', 'top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'cabin', 'screens', 'window-fwd', 'window-side'];
  var DESTINATION_EXTERNAL_VIEWS = ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway'];
  function isDestinationExternal(m) { return DESTINATION_EXTERNAL_VIEWS.indexOf(m) > -1; }
  function destinationEyeNext(current, cutaway) {




    if (cutaway && current === 'cutaway' && cutaway.returnTo &&
        DESTINATION_VIEWS.indexOf(cutaway.returnTo) > -1) {
      var back = cutaway.returnTo;
      cutaway.returnTo = null; cutaway.skip = true;
      return back;
    }
    var i = DESTINATION_VIEWS.indexOf(current);
    var nxt = DESTINATION_VIEWS[(i < 0 ? 0 : i + 1) % DESTINATION_VIEWS.length];
    if (cutaway && cutaway.skip && nxt === 'cutaway') {
      cutaway.skip = false;
      nxt = DESTINATION_VIEWS[(DESTINATION_VIEWS.indexOf('cutaway') + 1) %
        DESTINATION_VIEWS.length];
    }
    if (cutaway && nxt === 'cutaway') cutaway.returnTo = current;
    return nxt;
  }











  function _norm3(v){if(!v||!Number.isFinite(v[0])||!Number.isFinite(v[1])||!Number.isFinite(v[2]))return [0,0,0];var l=Math.hypot(v[0],v[1],v[2])||1;if(!Number.isFinite(l)){var m=Math.max(Math.abs(v[0]),Math.abs(v[1]),Math.abs(v[2]));return _norm3([v[0]/m,v[1]/m,v[2]/m]);}return [v[0]/l,v[1]/l,v[2]/l];}
  function _perpDir(b,u){
   var bu=b[0]*u[0]+b[1]*u[1]+b[2]*u[2];
   var p=[b[0]-bu*u[0],b[1]-bu*u[1],b[2]-bu*u[2]];
   if(Math.hypot(p[0],p[1],p[2])<1e-9){
    var a=Math.abs(u[0])<0.9?[1,0,0]:[0,0,1];
    var au=a[0]*u[0]+a[1]*u[1]+a[2]*u[2];
    p=[a[0]-au*u[0],a[1]-au*u[1],a[2]-au*u[2]];
   }
   return _norm3(p);
  }



  function observerLookDirInto(base,up,yaw,pitch,out){


   if(!base||!Number.isFinite(base[0])||!Number.isFinite(base[1])||!Number.isFinite(base[2]))base=[0,0,0];
   if(!up||!Number.isFinite(up[0])||!Number.isFinite(up[1])||!Number.isFinite(up[2]))up=[0,1,0];
   if(!Number.isFinite(yaw))yaw=0;
   if(!Number.isFinite(pitch))pitch=0;
   var bl=Math.hypot(base[0],base[1],base[2])||1;
   var bx=base[0]/bl,by=base[1]/bl,bz=base[2]/bl;
   var ul=Math.hypot(up[0],up[1],up[2])||1;
   if(!Number.isFinite(bl)){var bm=Math.max(Math.abs(base[0]),Math.abs(base[1]),Math.abs(base[2]));base=[base[0]/bm,base[1]/bm,base[2]/bm];bl=Math.hypot(base[0],base[1],base[2])||1;}
   if(!Number.isFinite(ul)){var um=Math.max(Math.abs(up[0]),Math.abs(up[1]),Math.abs(up[2]));up=[up[0]/um,up[1]/um,up[2]/um];ul=Math.hypot(up[0],up[1],up[2])||1;}
   var ux=up[0]/ul,uy=up[1]/ul,uz=up[2]/ul;
   var bu=clamp(bx*ux+by*uy+bz*uz,-1,1);
   var buRaw=bx*ux+by*uy+bz*uz;
   var px=bx-buRaw*ux,py=by-buRaw*uy,pz=bz-buRaw*uz;
   if(Math.hypot(px,py,pz)<1e-9){
    var ax=Math.abs(ux)<0.9?1:0,az=Math.abs(ux)<0.9?0:1;
    var au=ax*ux+az*uz;
    px=ax-au*ux;py=-au*uy;pz=az-au*uz;
   }
   var pl=Math.hypot(px,py,pz)||1;
   var ex=px/pl,ey=py/pl,ez=pz/pl;
   var cy=Math.cos(yaw||0),sy=Math.sin(yaw||0);

   var cxx=uy*ez-uz*ey,cxy=uz*ex-ux*ez,cxz=ux*ey-uy*ex;
   var epx=ex*cy+cxx*sy,epy=ey*cy+cxy*sy,epz=ez*cy+cxz*sy;
   var elev=Math.asin(bu)+(pitch||0);
   var ce=Math.cos(elev),se=Math.sin(elev);
   out[0]=ux*se+epx*ce;out[1]=uy*se+epy*ce;out[2]=uz*se+epz*ce;
   return out;
  }
  function observerLookDir(base,up,yaw,pitch){
   return observerLookDirInto(base,up,yaw,pitch,[0,0,0]);
  }
  function lookFromDirection(desired,base,up){
   var d=_norm3(desired),b=_norm3(base),u=_norm3(up);
   var bu=clamp(b[0]*u[0]+b[1]*u[1]+b[2]*u[2],-1,1);
   var du=clamp(d[0]*u[0]+d[1]*u[1]+d[2]*u[2],-1,1);
   var e=_perpDir(b,u),ed=_perpDir(d,u);
   var cx=[u[1]*e[2]-u[2]*e[1],u[2]*e[0]-u[0]*e[2],u[0]*e[1]-u[1]*e[0]];
   var yaw=Math.atan2(ed[0]*cx[0]+ed[1]*cx[1]+ed[2]*cx[2],
                      ed[0]*e[0]+ed[1]*e[1]+ed[2]*e[2]);
   return {yaw:yaw,pitch:Math.asin(du)-Math.asin(bu)};
  }

























  var _observerTransports = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  var _observerTransportFallback = null;
  function _seedTransport(t, base, up, key) {
    var u = _norm3(up && up.every(Number.isFinite) ? up : [0, 1, 0]);
    if (!(Math.hypot(u[0], u[1], u[2]) > 0)) u = [0, 1, 0];
    var b = _norm3(base && base.every(Number.isFinite) ? base : [0, 0, 0]);
    if (!(Math.hypot(b[0], b[1], b[2]) > 0)) b = [-u[0], -u[1], -u[2]];
    t.key = key == null ? null : key;
    t.base = b; t.up = u; t.e = _perpDir(b, u);
    t.elev = Math.asin(clamp(b[0] * u[0] + b[1] * u[1] + b[2] * u[2], -1, 1));
    t.valid = true;
    return t;
  }
  function _transportFor(state, base, up, key, force) {
    var keyed = state && (typeof state === 'object' || typeof state === 'function') && _observerTransports;
    var t = keyed ? _observerTransports.get(state) : _observerTransportFallback;
    if (!t) {
      t = { key: null, base: [0, 0, 0], e: [1, 0, 0], up: [0, 1, 0], elev: 0, valid: false };
      if (keyed) _observerTransports.set(state, t); else _observerTransportFallback = t;
    }
    if (force || !t.valid || t.key !== (key == null ? null : key)) _seedTransport(t, base, up, key);
    return t;
  }



  function _rotateMinimalInto(v, cx, cy, cz, d) {
    var x = v[0], y = v[1], z = v[2];
    var px = cy * z - cz * y, py = cz * x - cx * z, pz = cx * y - cy * x;
    var s = 1 / (1 + d);
    v[0] = x + px + (cy * pz - cz * py) * s;
    v[1] = y + py + (cz * px - cx * pz) * s;
    v[2] = z + pz + (cx * py - cy * px) * s;
  }
  function _transportAdvance(t, base) {
    if (!base || !base.every(Number.isFinite)) return;
    var bl = Math.hypot(base[0], base[1], base[2]);
    if (!(bl > 0)) return;
    var bx = base[0] / bl, by = base[1] / bl, bz = base[2] / bl;
    var a = t.base;
    var d = clamp(a[0] * bx + a[1] * by + a[2] * bz, -1, 1);
    if (d < 1 - 1e-15) {
      if (d <= -1 + 1e-12) {




        var k = t.e, ke = k[0] * t.e[0] + k[1] * t.e[1] + k[2] * t.e[2],
            ku = k[0] * t.up[0] + k[1] * t.up[1] + k[2] * t.up[2];
        for (var i = 0; i < 3; i++) {
          t.e[i] = 2 * ke * k[i] - t.e[i];
          t.up[i] = 2 * ku * k[i] - t.up[i];
        }
      } else {
        var cx = a[1] * bz - a[2] * by, cy = a[2] * bx - a[0] * bz, cz = a[0] * by - a[1] * bx;
        _rotateMinimalInto(t.e, cx, cy, cz, d);
        _rotateMinimalInto(t.up, cx, cy, cz, d);
      }



      var ul = Math.hypot(t.up[0], t.up[1], t.up[2]) || 1;
      t.up[0] /= ul; t.up[1] /= ul; t.up[2] /= ul;
      var eu = t.e[0] * t.up[0] + t.e[1] * t.up[1] + t.e[2] * t.up[2];
      t.e[0] -= eu * t.up[0]; t.e[1] -= eu * t.up[1]; t.e[2] -= eu * t.up[2];
      var el = Math.hypot(t.e[0], t.e[1], t.e[2]);
      if (el > 1e-12) { t.e[0] /= el; t.e[1] /= el; t.e[2] /= el; }
      else t.e = _perpDir([bx, by, bz], t.up);
    }
    a[0] = bx; a[1] = by; a[2] = bz;
  }
  function observerTransportLookInto(state, base, up, yaw, pitch, out, outUp, key) {
    var t = _transportFor(state, base, up, key, false);
    _transportAdvance(t, base);
    var yw = Number.isFinite(yaw) ? yaw : 0, pt = Number.isFinite(pitch) ? pitch : 0;
    var e = t.e, u = t.up;
    var cy = Math.cos(yw), sy = Math.sin(yw);

    var fx = u[1] * e[2] - u[2] * e[1], fy = u[2] * e[0] - u[0] * e[2], fz = u[0] * e[1] - u[1] * e[0];
    var ex = e[0] * cy + fx * sy, ey = e[1] * cy + fy * sy, ez = e[2] * cy + fz * sy;
    var elev = t.elev + pt, ce = Math.cos(elev), se = Math.sin(elev);
    out[0] = u[0] * se + ex * ce; out[1] = u[1] * se + ey * ce; out[2] = u[2] * se + ez * ce;
    if (outUp) {
      outUp[0] = u[0] * ce - ex * se; outUp[1] = u[1] * ce - ey * se; outUp[2] = u[2] * ce - ez * se;
    }
    return out;
  }
  function transportLookFromDirection(state, desired, base, up, key) {
    var t = _transportFor(state, base, up, key, false);
    _transportAdvance(t, base);
    var d = _norm3(desired && desired.every(Number.isFinite) ? desired : t.base);
    var u = t.up, e = t.e;
    var du = clamp(d[0] * u[0] + d[1] * u[1] + d[2] * u[2], -1, 1);
    var px = d[0] - du * u[0], py = d[1] - du * u[1], pz = d[2] - du * u[2];
    var yaw = 0;
    if (Math.hypot(px, py, pz) > 1e-9) {
      var fx = u[1] * e[2] - u[2] * e[1], fy = u[2] * e[0] - u[0] * e[2], fz = u[0] * e[1] - u[1] * e[0];
      yaw = Math.atan2(px * fx + py * fy + pz * fz, px * e[0] + py * e[1] + pz * e[2]);
    }
    return { yaw: yaw, pitch: Math.asin(du) - t.elev };
  }
  function seedObserverTransport(state, base, up, key) {
    _transportFor(state, base, up, key, true);
    return true;
  }
  function resetObserverTransport(state) {
    if (state && (typeof state === 'object' || typeof state === 'function') && _observerTransports)
      _observerTransports.delete(state);
    else _observerTransportFallback = null;
    return true;
  }
  function carryOrbit(from, to) {
    if (!from || !to) return to;
    var untouched = !to.yaw && !to.pitch && (to.zoom === 1 || to.zoom == null);


    if (untouched && (from.yaw || from.pitch)) {
      to.yaw = Number.isFinite(from.yaw) ? from.yaw : 0;
      to.pitch = Number.isFinite(from.pitch) ? from.pitch : 0;
    }
    return to;
  }







  var DESTINATION_ZOOM_LIMITS = { chase: [7/24, 2000/24],   cabin: [0.24, 1.82], observer: [0.3, 1.5] };
  function destinationZoomLimits(kind) { return Object.prototype.hasOwnProperty.call(DESTINATION_ZOOM_LIMITS, kind) ? DESTINATION_ZOOM_LIMITS[kind] : DESTINATION_ZOOM_LIMITS.chase; }
  function observerFov(zoom) { return clamp(60 * (zoom > 0 ? zoom : 1), 18, 90); }










  function handoffView(launchMode, viewState) {
    var v = viewState || {};
    if (isCabin(launchMode)) {
      return { kind: 'cabin', cabinMode: launchMode, chase: true, cabinView: true,
        cabinOrbit: { yaw: Number.isFinite(v.yaw) ? v.yaw : 0,   pitch: clamp(v.pitch || 0, -CABIN_PITCH_LIMIT, CABIN_PITCH_LIMIT),
          zoom: clamp((v.fov || DEFAULTS[launchMode].fov) / DEFAULTS[launchMode].fov,
            DESTINATION_ZOOM_LIMITS.cabin[0], DESTINATION_ZOOM_LIMITS.cabin[1]) } };
    }
    if (isOrbit(launchMode)) {
      var dist = v.dist > 0 ? v.dist : DEFAULTS[launchMode].dist;
      return { kind: 'dragon', cabinMode: null, chase: true, cabinView: false,
        cameraOrbit: { yaw: Number.isFinite(v.yaw) ? v.yaw : 0, pitch: clamp(v.pitch || 0, -ORBIT_PITCH_LIMIT, ORBIT_PITCH_LIMIT), fov: clamp(v.fov || DEFAULTS[launchMode].fov, FOV_LIMITS[0], FOV_LIMITS[1]),
          zoom: clamp(dist / 24,
            DESTINATION_ZOOM_LIMITS.chase[0], DESTINATION_ZOOM_LIMITS.chase[1]) } };
    }

    return { kind: 'observer', cabinMode: null, chase: false, cabinView: false,
      lookOrbit: { yaw: Number.isFinite(v.yaw) ? v.yaw : 0, pitch: clamp(v.pitch || 0, -Math.PI, Math.PI), zoom: clamp((v.fov || 74) / 60, DESTINATION_ZOOM_LIMITS.observer[0], DESTINATION_ZOOM_LIMITS.observer[1]) } };
  }
































  var _chaseFrames = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  var _orbitPoses = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  var _transportUps = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  var _chaseFrameFallback = null, _orbitPoseFallback = null, _transportUpFallback = null;
  var _opYawed=[0,0,0],_opRight=[0,0,0],_opOffset=[0,0,0],_opUpYawed=[0,0,0],_opCross=[0,0,0];
  function _finite3(v) { return v && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]); }
  function _unit3(v, fallback) {
    var n = _finite3(v) ? _norm3(v) : [0, 0, 0];
    return Math.hypot(n[0], n[1], n[2]) > 0 ? n : (fallback || [0, 1, 0]).slice();
  }
  function _cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function _dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function _anyPerp(a) {
    var axis = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
    var d = _dot3(axis, a);
    return _unit3([axis[0] - d * a[0], axis[1] - d * a[1], axis[2] - d * a[2]], [1, 0, 0]);
  }




  function _transportVec(v, a, b) {
    var d = clamp(_dot3(a, b), -1, 1);
    if (d >= 1 - 1e-15) return v;
    if (d <= -1 + 1e-12) {
      var k = _unit3(v, _anyPerp(a)), kd = _dot3(k, v);
      v[0] = 2 * kd * k[0] - v[0]; v[1] = 2 * kd * k[1] - v[1]; v[2] = 2 * kd * k[2] - v[2];
      return v;
    }
    var c = _cross3(a, b);
    _rotateMinimalInto(v, c[0], c[1], c[2], d);
    return v;
  }


  function _orthonormalize(v, a) {
    var d = _dot3(v, a);
    v[0] -= d * a[0]; v[1] -= d * a[1]; v[2] -= d * a[2];
    var l = Math.hypot(v[0], v[1], v[2]);
    if (!(l > 1e-12)) { var p = _anyPerp(a); v[0] = p[0]; v[1] = p[1]; v[2] = p[2]; return v; }
    v[0] /= l; v[1] /= l; v[2] /= l;
    return v;
  }
  function _transportSlot(map, fallbackName, state, make) {
    var keyed = state && (typeof state === 'object' || typeof state === 'function') && map;
    var t = keyed ? map.get(state) : (fallbackName === 'chase' ? _chaseFrameFallback
      : fallbackName === 'orbit' ? _orbitPoseFallback : _transportUpFallback);
    if (!t) {
      t = make();
      if (keyed) map.set(state, t);
      else if (fallbackName === 'chase') _chaseFrameFallback = t;
      else if (fallbackName === 'orbit') _orbitPoseFallback = t;
      else _transportUpFallback = t;
    }
    return t;
  }
  function _seedChaseFrame(t, nose, upHint, key) {
    var n = _unit3(nose, [0, 1, 0]);
    var u = _unit3(upHint, [0, 1, 0]);
    var side = _cross3(n, u);
    if (Math.hypot(side[0], side[1], side[2]) < 1e-9) side = _anyPerp(n);
    else side = _unit3(side, _anyPerp(n));
    t.key = key == null ? null : key;
    t.nose = n; t.side = side; t.valid = true;
    return t;
  }
  function chaseFrameInto(state, nose, upHint, out, key) {
    var t = _transportSlot(_chaseFrames, 'chase', state,
      function () { return { key: null, nose: [0, 1, 0], side: [1, 0, 0], valid: false }; });
    if (!t.valid || t.key !== (key == null ? null : key)) _seedChaseFrame(t, nose, upHint, key);
    var n = _unit3(nose, t.nose);
    _transportVec(t.side, t.nose, n);
    _orthonormalize(t.side, n);
    t.nose = n;
    var up = _cross3(t.side, n);
    out.side[0] = t.side[0]; out.side[1] = t.side[1]; out.side[2] = t.side[2];
    out.up[0] = up[0]; out.up[1] = up[1]; out.up[2] = up[2];
    out.nose[0] = n[0]; out.nose[1] = n[1]; out.nose[2] = n[2];
    return out;
  }





















  function returnChaseOffsetInto(flow, up, side, distance, out) {
    var u = _unit3(up, [0, 1, 0]);
    var s = _unit3(side, _anyPerp(u));
    var speed = _finite3(flow) ? Math.hypot(flow[0], flow[1], flow[2]) : 0;
    var w = clamp(speed / 600, 0, 1);
    w = w * w * (3 - 2 * w);
    var flowK = 0.16 * w;
    var fx = speed > 1e-9 ? flow[0] / speed : 0;
    var fy = speed > 1e-9 ? flow[1] / speed : 0;
    var fz = speed > 1e-9 ? flow[2] / speed : 0;




















    var sideK = 1 - 0.58 * w;
    var upK = 0.92 + 0.08 * w;
    var x = sideK * s[0] + upK * u[0] + flowK * fx;
    var y = sideK * s[1] + upK * u[1] + flowK * fy;
    var z = sideK * s[2] + upK * u[2] + flowK * fz;
    var len = Math.hypot(x, y, z) || 1;
    var d = (Number.isFinite(distance) && distance > 0 ? distance : 24) / len;
    out[0] = x * d; out[1] = y * d; out[2] = z * d;
    return out;
  }
  function seedChaseFrame(state, nose, upHint, key) {
    var t = _transportSlot(_chaseFrames, 'chase', state,
      function () { return { key: null, nose: [0, 1, 0], side: [1, 0, 0], valid: false }; });
    _seedChaseFrame(t, nose, upHint, key);
    return true;
  }
  function resetChaseFrame(state) {
    if (state && (typeof state === 'object' || typeof state === 'function') && _chaseFrames)
      _chaseFrames.delete(state);
    else _chaseFrameFallback = null;
    return true;
  }

  function _rotateAxisInto(v, axis, angle, out) {
    var c = Math.cos(angle), s = Math.sin(angle);
    var cr = _opCross;
    cr[0]=axis[1]*v[2]-axis[2]*v[1];cr[1]=axis[2]*v[0]-axis[0]*v[2];cr[2]=axis[0]*v[1]-axis[1]*v[0];
    var d = _dot3(axis, v) * (1 - c);
    out[0] = v[0] * c + cr[0] * s + axis[0] * d;
    out[1] = v[1] * c + cr[1] * s + axis[1] * d;
    out[2] = v[2] * c + cr[2] * s + axis[2] * d;
    return out;
  }
  function _seedOrbitPose(t, baseDir, upHint, key) {





    var ref = _unit3(upHint, [0, 1, 0]);
    if (Math.abs(_dot3(baseDir, ref)) > 1 - 1e-12) ref = _anyPerp(baseDir);
    t.key = key == null ? null : key;
    t.baseDir = baseDir.slice(); t.refUp = ref; t.valid = true;
    return t;
  }
  function _orbitPoseTransport(state, base, upHint, key) {
    var t = _transportSlot(_orbitPoses, 'orbit', state,
      function () { return { key: null, baseDir: [0, 0, 1], refUp: [0, 1, 0], valid: false }; });
    var baseDir = _unit3(base, t.valid ? t.baseDir : [0, 0, 1]);
    if (!t.valid || t.key !== (key == null ? null : key)) _seedOrbitPose(t, baseDir, upHint, key);
    else {
      _transportVec(t.refUp, t.baseDir, baseDir);
      var rl = Math.hypot(t.refUp[0], t.refUp[1], t.refUp[2]) || 1;
      t.refUp[0] /= rl; t.refUp[1] /= rl; t.refUp[2] /= rl;
      t.baseDir = baseDir;
    }








    var hint = _unit3(upHint, t.refUp);
    if (Math.abs(_dot3(baseDir, hint)) <= 1 - 1e-9) t.refUp = hint;
    return t;
  }







  function orbitPoseInto(state, base, upHint, yaw, pitch, zoom, outPos, outUp, key) {
    var t = _orbitPoseTransport(state, base, upHint, key);
    var baseLen = _finite3(base) ? Math.hypot(base[0], base[1], base[2]) : 0;
    if (!(baseLen > 0)) baseLen = 1;
    var yw = Number.isFinite(yaw) ? yaw : 0, pt = Number.isFinite(pitch) ? pitch : 0;
    var zm = (Number.isFinite(zoom) && zoom > 0) ? zoom : 1;
    var u = t.refUp, b = t.baseDir;
    var yawed = _rotateAxisInto(b, u, yw, _opYawed);
    var right = _opRight;
    right[0]=yawed[1]*u[2]-yawed[2]*u[1];right[1]=yawed[2]*u[0]-yawed[0]*u[2];right[2]=yawed[0]*u[1]-yawed[1]*u[0];
    var rl = Math.hypot(right[0], right[1], right[2]);
    if (rl < 1e-12) { var rp = _anyPerp(yawed); right[0]=rp[0];right[1]=rp[1];right[2]=rp[2]; }
    else { right[0]/=rl;right[1]/=rl;right[2]/=rl; }
    var offset = _rotateAxisInto(yawed, right, pt, _opOffset);
    var scale = baseLen * zm;
    outPos[0] = offset[0] * scale; outPos[1] = offset[1] * scale; outPos[2] = offset[2] * scale;
    if (outUp) {
      var upYawed = _rotateAxisInto(u, u, yw, _opUpYawed);
      _rotateAxisInto(upYawed, right, pt, outUp);
      var ul = Math.hypot(outUp[0], outUp[1], outUp[2]) || 1;
      outUp[0] /= ul; outUp[1] /= ul; outUp[2] /= ul;
    }
    return outPos;
  }





  function orbitSolveInto(state, desired, base, upHint, prevYaw, out, key) {
    var t = _orbitPoseTransport(state, base, upHint, key);
    var u = t.refUp, b = t.baseDir;
    var d = _unit3(desired, b);
    var bu = clamp(_dot3(b, u), -1, 1), du = clamp(_dot3(d, u), -1, 1);
    var e = [b[0] - bu * u[0], b[1] - bu * u[1], b[2] - bu * u[2]];
    var el = Math.hypot(e[0], e[1], e[2]);
    var yaw = Number.isFinite(prevYaw) ? prevYaw : 0;
    if (el > 1e-12 && Math.abs(du) < 1 - 1e-12) {
      e = [e[0] / el, e[1] / el, e[2] / el];
      var f = _cross3(u, e);
      yaw = Math.atan2(_dot3(d, f), _dot3(d, e));
    }
    out.yaw = yaw;
    out.pitch = Math.acos(bu) - Math.acos(du);
    return out;
  }
  function seedOrbitPose(state, base, upHint, key) {
    var t = _transportSlot(_orbitPoses, 'orbit', state,
      function () { return { key: null, baseDir: [0, 0, 1], refUp: [0, 1, 0], valid: false }; });
    _seedOrbitPose(t, _unit3(base, [0, 0, 1]), upHint, key);
    return true;
  }
  function resetOrbitPose(state) {
    if (state && (typeof state === 'object' || typeof state === 'function') && _orbitPoses)
      _orbitPoses.delete(state);
    else _orbitPoseFallback = null;
    return true;
  }




  function transportUpInto(state, lookDir, upHint, outUp, key) {
    var t = _transportSlot(_transportUps, 'up', state,
      function () { return { key: null, dir: [0, 0, -1], up: [0, 1, 0], valid: false }; });
    var dir = _unit3(lookDir, t.valid ? t.dir : [0, 0, -1]);
    if (!t.valid || t.key !== (key == null ? null : key)) {
      t.key = key == null ? null : key;
      t.up = _unit3(upHint, [0, 1, 0]);
      var seedUp = t.up.slice();
      _orthonormalize(t.up, dir);
      t.dir = dir; t.valid = true;





      if (Math.abs(_dot3(seedUp, dir)) <= 1 - 1e-12) {
        outUp[0] = seedUp[0]; outUp[1] = seedUp[1]; outUp[2] = seedUp[2];
        return outUp;
      }
    } else {
      _transportVec(t.up, t.dir, dir);
      _orthonormalize(t.up, dir);
      t.dir = dir;
    }
    outUp[0] = t.up[0]; outUp[1] = t.up[1]; outUp[2] = t.up[2];
    return outUp;
  }
  function resetTransportUp(state) {
    if (state && (typeof state === 'object' || typeof state === 'function') && _transportUps)
      _transportUps.delete(state);
    else _transportUpFallback = null;
    return true;
  }









  function handoffStops(launchMode, views, ground) {
    var vs = views || {}, g = ground || {};
    var eyeOrbits = {}, cabinOrbits = {};
    for (var i = 0; i < DESTINATION_EXTERNAL_VIEWS.length; i++) {
      var m = DESTINATION_EXTERNAL_VIEWS[i], v = vs[m] || DEFAULTS[m];
      var dist = (Number.isFinite(v.dist) && v.dist > 0) ? v.dist : DEFAULTS[m].dist;
      eyeOrbits[m] = {
        yaw: Number.isFinite(v.yaw) ? v.yaw : 0,
        pitch: clamp(Number.isFinite(v.pitch) ? v.pitch : 0, -ORBIT_PITCH_LIMIT, ORBIT_PITCH_LIMIT),
        fov: clamp(Number.isFinite(v.fov) && v.fov > 0 ? v.fov : DEFAULTS[m].fov, FOV_LIMITS[0], FOV_LIMITS[1]),
        zoom: clamp(dist / 24, DESTINATION_ZOOM_LIMITS.chase[0], DESTINATION_ZOOM_LIMITS.chase[1])
      };
    }
    for (var j = 0; j < CABIN_VIEWS.length; j++) {
      var cm = CABIN_VIEWS[j], cv = vs[cm] || DEFAULTS[cm];
      cabinOrbits[cm] = {
        yaw: Number.isFinite(cv.yaw) ? cv.yaw : 0,
        pitch: clamp(Number.isFinite(cv.pitch) ? cv.pitch : 0, -CABIN_PITCH_LIMIT, CABIN_PITCH_LIMIT),
        zoom: clamp((Number.isFinite(cv.fov) && cv.fov > 0 ? cv.fov : DEFAULTS[cm].fov) / DEFAULTS[cm].fov,
          DESTINATION_ZOOM_LIMITS.cabin[0], DESTINATION_ZOOM_LIMITS.cabin[1])
      };
    }
    var lookOrbit = {
      yaw: Number.isFinite(g.yaw) ? g.yaw : 0,
      pitch: clamp(Number.isFinite(g.pitch) ? g.pitch : 0, -Math.PI, Math.PI),
      zoom: clamp((Number.isFinite(g.fov) && g.fov > 0 ? g.fov : 74) / 60,
        DESTINATION_ZOOM_LIMITS.observer[0], DESTINATION_ZOOM_LIMITS.observer[1])
    };
    var eyeStop = launchMode === 'ground' ? 'observer'
      : (isDestinationExternal(launchMode) || isCabin(launchMode)) ? launchMode : 'dragon';
    var cabinMode = isCabin(launchMode) ? launchMode : null;
    return {
      eyeStop: eyeStop,
      kind: eyeStop === 'observer' ? 'observer' : isCabin(eyeStop) ? 'cabin' : 'dragon',
      chase: eyeStop !== 'observer',
      cabinView: isCabin(eyeStop),
      cabinMode: cabinMode,
      eyeOrbits: eyeOrbits,
      cabinOrbits: cabinOrbits,
      lookOrbit: lookOrbit,
      cameraOrbit: eyeOrbits[isDestinationExternal(eyeStop) ? eyeStop : 'dragon'],
      cabinOrbit: cabinOrbits[cabinMode || 'cabin']
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function orbitFromDirection(dir, base) {


    var ok = function (v) { return v && Number.isFinite(v[0]) &&
      Number.isFinite(v[1]) && Number.isFinite(v[2]); };
    if (!ok(dir) || !ok(base)) return { yaw: 0, pitch: 0 };
    var phi = function (v) { return Math.atan2(v[2], v[0]); };
    var theta = function (v) { var r = Math.hypot(v[0], v[1], v[2]) || 1; return Math.acos(clamp(v[1] / r, -1, 1)); };
    var yaw = phi(base) - phi(dir);
    while (yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw < -Math.PI) yaw += Math.PI * 2;
    var pitch = clamp(theta(base) - theta(dir), -3, 3);
    return { yaw: Number.isFinite(yaw) ? yaw : 0,
      pitch: Number.isFinite(pitch) ? pitch : 0 };
  }
  function freshViews() {
    var o = {};
    for (var k in DEFAULTS) o[k] = { yaw: DEFAULTS[k].yaw, pitch: DEFAULTS[k].pitch, dist: DEFAULTS[k].dist, fov: DEFAULTS[k].fov };
    return o;
  }
  var state = { mode: 'ground', views: freshViews(), anchors: null, anchorsFor: null, lastPos: null, lastTarget: null, cutawayReturn: null, cutawaySkip: false };

  function next(m) { var i = VIEWS.indexOf(m); return VIEWS[(i < 0 ? 0 : i + 1) % VIEWS.length]; }
  function isOrbit(m) { return ORBIT_VIEWS.indexOf(m) > -1; }
  function isCabin(m) { return CABIN_VIEWS.indexOf(m) > -1; }
  function mode() { return state.mode; }
  function setBodyClass() {
    if (typeof document === 'undefined' || !document.body) return;
    for (var i = 0; i < VIEWS.length; i++) document.body.classList.remove('launch-cam-' + VIEWS[i]);
    if (state.mode !== 'ground') document.body.classList.add('launch-cam-' + state.mode);
  }
  function set(m) {
    if (VIEWS.indexOf(m) < 0) m = 'ground';


    if (m === 'cutaway' && state.mode !== 'cutaway')
      state.cutawayReturn = state.mode;
    state.cutawaySkip = false;
    state.mode = m;
    state.directReport=null;







    pointers={};pinchLast=0;
    setBodyClass();
    return m;
  }
  function cycle() {


    if (state.mode === 'cutaway' && state.cutawayReturn) {
      var back = state.cutawayReturn;
      state.cutawayReturn = null;
      var r = set(back);
      state.cutawaySkip = true;
      return r;
    }
    var nxt = next(state.mode);
    if (state.cutawaySkip && nxt === 'cutaway') nxt = next('cutaway');
    return set(nxt);
  }
  function cutawayReturn() { return state.cutawayReturn; }
  function reset() {
    state.mode = 'ground';
    state.cutawayReturn = null; state.cutawaySkip = false;
    state.views = freshViews();
    state.anchors = null;
    state.anchorsFor = null;
    state.anchorsMissAt = 0;
    state.anchorInfo = null;
    state.directReport = null;
    _anchorCacheFor = null; _anchorCacheRoot = null; _anchorCacheAt = 0;
    state._T = null;
    state._L = null;
    state.lastPos = null;
    state.lastTarget = null;
    _sepReset();
    setBodyClass();
  }


  function cockpitPanelOn() { return false; }



  function drag(dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    var v = state.views[state.mode];
    if (!v) return false;
    if (isOrbit(state.mode)) {
      v.yaw -= dx * 0.00755;




      v.yaw = Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw));
      v.pitch = clamp(v.pitch + dy * 0.00755, -ORBIT_PITCH_LIMIT, ORBIT_PITCH_LIMIT);
    } else if (isCabin(state.mode)) {
      v.yaw -= dx * 0.0075;
      v.yaw = Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw));
      v.pitch = clamp(v.pitch - dy * 0.0075, -CABIN_PITCH_LIMIT, CABIN_PITCH_LIMIT);
    } else return false;
    return true;
  }


  function zoomWheel(deltaY) {
    if (!Number.isFinite(deltaY)) return false;
    var v = state.views[state.mode];
    if (!v) return false;
    if (isOrbit(state.mode)) {
      var lim = DIST_LIMITS[state.mode];
      v.dist = clamp(v.dist * Math.exp(deltaY * 0.001), lim[0], lim[1]);
    } else if (isCabin(state.mode)) {
      v.fov = clamp(v.fov + deltaY * 0.03, FOV_LIMITS[0], FOV_LIMITS[1]);
    } else return false;
    return true;
  }


  function zoomPinch(scale) {
    var v = state.views[state.mode];
    if (!v || !(scale > 0)) return false;
    if (isOrbit(state.mode)) {
      var lim = DIST_LIMITS[state.mode];
      v.dist = clamp(v.dist / scale, lim[0], lim[1]);
    } else if (isCabin(state.mode)) {
      v.fov = clamp(v.fov / scale, FOV_LIMITS[0], FOV_LIMITS[1]);
    } else return false;
    return true;
  }






  function setDist(d) {
    var v = state.views[state.mode];
    if (!v || !isOrbit(state.mode) || !(d > 0)) return false;
    var lim = DIST_LIMITS[state.mode];
    v.dist = clamp(d, lim[0], lim[1]);
    return v.dist;
  }




  function orbitOffsetInto(yaw, pitch, dist, out) {
    var cp = Math.cos(pitch);
    out[0] = Math.sin(yaw) * cp * dist;
    out[1] = Math.sin(pitch) * dist;
    out[2] = Math.cos(yaw) * cp * dist;
    return out;
  }
  function orbitOffset(yaw, pitch, dist) {
    return orbitOffsetInto(yaw, pitch, dist, [0, 0, 0]);
  }






















































  var SEP229 = { tau: 0.20, velTau: 0.12, velAccelCap: 120,
    minDt: 1 / 240, maxDt: 0.5, rigidRate: 8, blendS: 4.5,
    pull: 0.45, multTau: 0.35, multRate: 1.2, upRate: 3.0,
    glideTau: 0.45 };
  function _sepSmooth01(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }


  function sepEnvelope229(u) {
    if (!(u > 0) || u >= 1) return 0;
    return _sepSmooth01(u / 0.15) * (1 - _sepSmooth01((u - 0.5) / 0.5));
  }




  function sepNeededDist229(fovDeg, aspect, radius) {
    if (!(radius > 0)) return 0;
    var halfV = clamp(fovDeg || 60, 10, 120) * Math.PI / 360;
    var tanH = Math.tan(halfV) * clamp(aspect > 0 ? aspect : 1, 0.2, 4);
    var tanEff = Math.min(Math.tan(halfV), tanH);
    return radius / Math.max(tanEff, 1e-6);
  }
  function sepFrameMult229(dist, fovDeg, aspect, radius, limitMax) {
    if (!(dist > 0) || !(radius > 0)) return 1;
    var needed = sepNeededDist229(fovDeg, aspect, radius);
    if (needed <= dist) return 1;
    if (needed > limitMax * 1.5) return 1;
    return clamp(needed / dist, 1, 8);
  }








  function sepFollow229(s, desired, dtE, dtSim, dtReal, dist, opts) {
    var i, disp = [0, 0, 0], dispLen = 0;
    for (i = 0; i < 3; i++) { disp[i] = desired[i] - s.prevDes[i]; dispLen += disp[i] * disp[i]; }
    dispLen = Math.sqrt(dispLen);
    if (!s.eV) s.eV = [0, 0, 0];
    var rate = dtReal > 0 ? dtSim / dtReal : 0;
    if (rate > SEP229.rigidRate || dispLen > Math.max(600, 10 * (dist || 0))) {


      for (i = 0; i < 3; i++) {
        s.x[i] = desired[i];
        s.VF[i] = disp[i] / dtE; s.xV[i] = s.VF[i]; s.prevDes[i] = desired[i];
        s.eV[i] = 0;
      }
      s.seededVel = true;
      return 0;
    }
    var redefine = !!(opts && opts.redefine);





    for (i = 0; i < 3; i++)
      s.x[i] += redefine && s.seededVel ? s.VF[i] * dtE : disp[i];
    if (!s.seededVel) {
      for (i = 0; i < 3; i++) s.VF[i] = disp[i] / dtE;
      s.seededVel = true;
    } else if (!redefine) {





      var aV = 1 - Math.exp(-dtE / SEP229.velTau);
      for (i = 0; i < 3; i++) s.VF[i] += (disp[i] / dtE - s.VF[i]) * aV;
    }





    var u = dtE / SEP229.tau, E = Math.exp(-u);
    var move = [0, 0, 0], moveLen = 0, residLen = 0;
    for (i = 0; i < 3; i++) {
      var e0 = desired[i] - s.x[i];
      var e1 = E * ((1 + u) * e0 + dtE * s.eV[i]);
      move[i] = e0 - e1;
      moveLen += move[i] * move[i]; residLen += e0 * e0;
      s.eV[i] = E * (-dtE / (SEP229.tau * SEP229.tau) * e0 + (1 - u) * s.eV[i]);
      s.prevDes[i] = desired[i];
    }
    moveLen = Math.sqrt(moveLen);
    var moveCap = Math.max(8, dist || 0) * dtE;
    var k = moveLen > moveCap ? moveCap / moveLen : 1;
    for (i = 0; i < 3; i++) {
      s.x[i] += move[i] * k;
      if (k < 1) s.eV[i] = -move[i] * k / dtE;
      s.xV[i] = s.VF[i] - s.eV[i];
    }
    return Math.sqrt(residLen);
  }
  var _sep229 = null;
  function _sepState() {
    if (!_sep229) _sep229 = {
      x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0], prevDes: [0, 0, 0],
      seeded: false, seededVel: false, lastMode: null, followKey: null,
      prevNowMs: null, prevSimT: null, lastApplySimT: null,
      flags: { sep: false, side: false, trunk: false, dragonSepT: null },
      blendT: -1, blendKind: null, mult: 1, lagM: 0, residM: 0,
      up: [0, 1, 0], upSeeded: false,
      prevCamPos: null, prevTarget: null,
      glide: false, offDisp: [0, 0, 0],
      other: [0, 0, 0], otherCount: 0, otherRadius: 0, desiredArr: [0, 0, 0]
    };
    return _sep229;
  }
  function _sepReset() { _sep229 = null; }












  var CABIN_RE = /DragonCabin_Interior/i, CONSOLE_RE = /Flight_display_console/i, SEAT_RE = /Four_independent_seat_assemblies/i;
  var UPPER_NAME = 'V26_Upper_stack_visual_ROOT';












  var MAX_WALK_NODES = 250000;
  function walkBounded(root, fn, stats) {
    if (!root || typeof root !== 'object') return;
    var seen = new Set(), stack = [{ o: root, depth: 0 }], walked = 0;
    while (stack.length) {
      var item = stack.pop(), o = item.o;
      if (!o || typeof o !== 'object') continue;
      if (seen.has(o)) { if (stats) stats.sharedSkipped++; continue; }
      if (walked >= MAX_WALK_NODES) { if (stats) stats.truncated += 1 + stack.length; break; }
      seen.add(o); walked++;
      if (fn(o, item.depth) === false) return;
      var kids = Array.isArray(o.children) ? o.children : [];
      for (var i = kids.length - 1; i >= 0; i--) stack.push({ o: kids[i], depth: item.depth + 1 });
    }
  }
  function findNamedBounded(root, name, stats) {
    var hit = null;
    walkBounded(root, function (o) {
      if (o.name === name) { hit = o; return false; }
    }, stats);
    return hit;
  }

  function chainState(o) {
    var p = o, vis = true, seen = new Set();
    while (p) {
      if (seen.has(p)) return { visible: vis, cyclic: true };
      seen.add(p);
      if (p.visible === false) vis = false;
      p = p.parent;
    }
    return { visible: vis, cyclic: false };
  }
  function findAnchors(L) {
    if (!L || !L.lunxRoot || typeof L.lunxRoot !== 'object') return null;
    if (state.anchors && state.anchorsFor === L.lunxRoot) return state.anchors;





    var nowMs = Date.now();
    if (state.anchorsFor === L.lunxRoot && state.anchorsMissAt &&
        nowMs - state.anchorsMissAt < 500) return null;
    var walkStats = { truncated: 0, sharedSkipped: 0 };
    var scope = findNamedBounded(L.lunxRoot, UPPER_NAME, walkStats) || L.lunxRoot;
    var found = { cabin: [], console: [], seat: [] };
    walkBounded(scope, function (o) {
      if (!o.name) return;
      if (CABIN_RE.test(o.name)) found.cabin.push(o);
      else if (CONSOLE_RE.test(o.name)) found.console.push(o);
      else if (SEAT_RE.test(o.name)) found.seat.push(o);
    }, walkStats);
    state.anchorWalk = walkStats;
    function topmost(list) {
      var inList = new Set(list);
      return list.filter(function (o) {
        var p = o.parent, seen = new Set();
        while (p && !seen.has(p)) {
          if (inList.has(p)) return false;
          seen.add(p); p = p.parent;
        }
        return true;
      });
    }
    var a = (found.cabin.length || found.console.length || found.seat.length)
      ? { cabin: topmost(found.cabin), console: topmost(found.console), seat: topmost(found.seat) }
      : null;
    state.anchors = a;
    state.anchorsFor = L.lunxRoot;
    state.anchorsMissAt = a ? 0 : nowMs;
    return a;
  }






  var _anchorT=null,_tmpBox=null,_cabinBox=null,_consoleBox=null,_seatBox=null;
  var _cc=null,_cs=null,_fc=null,_sc=null,_forward=null,_lateral=null,
      _middle=null,_sizeTmp=null,_upTmp=null;
  var _anchorOut=null,_anchorInfo=null;














  var _localCabin=null,_localConsole=null,_localSeat=null,_invRoot=null;
  var _cabinInfo=null,_consoleInfo=null,_seatInfo=null;
  var _anchorCacheFor=null,_anchorCacheRoot=null,_anchorCacheAt=0,
      _anchorCacheEmpty=false,_anchorCacheHasConsole=false,
      _anchorCacheHasSeat=false;
  function _ensureAnchorScratch(T){
   if(_anchorT===T)return;
   _anchorT=T;
   _tmpBox=new T.Box3();_cabinBox=new T.Box3();
   _consoleBox=new T.Box3();_seatBox=new T.Box3();
   _cc=new T.Vector3();_cs=new T.Vector3();_fc=new T.Vector3();
   _sc=new T.Vector3();_forward=new T.Vector3();_lateral=new T.Vector3();
   _middle=new T.Vector3();_sizeTmp=new T.Vector3();_upTmp=new T.Vector3();
   _anchorOut={center:_cc,size:_cs,console:_fc,seats:_sc,middle:_middle,
    forward:_forward,lateral:_lateral,minY:0,maxY:0};
   _localCabin=new T.Box3();_localConsole=new T.Box3();_localSeat=new T.Box3();
   _invRoot=new T.Matrix4();
   _anchorCacheFor=null;_anchorCacheRoot=null;_anchorCacheAt=0;



   _cabinInfo={min:[0,0,0],max:[0,0,0],size:[0,0,0]};
   _consoleInfo={min:[0,0,0],max:[0,0,0],size:[0,0,0]};
   _seatInfo={min:[0,0,0],max:[0,0,0],size:[0,0,0]};
   _anchorInfo={cabinNames:[],consoleNames:[],seatNames:[],
    cabinBox:_cabinInfo,consoleBox:_consoleInfo,seatBox:_seatInfo,
    middle:[0,0,0],console:[0,0,0],seats:[0,0,0]};
  }
  function boxOf(T, objects, outBox) {
    var box = null;
    for (var i = 0; i < objects.length; i++) {
      var o = objects[i];



      var stats = { truncated: 0, sharedSkipped: 0 }, maxDepth = 0;
      walkBounded(o, function (n, depth) { if (depth > maxDepth) maxDepth = depth; }, stats);
      if (stats.truncated || stats.sharedSkipped || maxDepth > 2000 || chainState(o).cyclic) {
        if (!state.anchorWalk) state.anchorWalk = { truncated: 0, sharedSkipped: 0 };
        state.anchorWalk.truncated += stats.truncated + (maxDepth > 2000 ? 1 : 0);
        state.anchorWalk.sharedSkipped += stats.sharedSkipped;
        continue;
      }
      if (o.updateWorldMatrix) updateWorldMatrix98(o,true, false);
      var b = box98(_tmpBox,o);
      if (!b || b.isEmpty()) continue;
      if (!box) { outBox.copy(b); box = outBox; }
      else box.union(b);
    }
    return box;
  }
  function _fillBoxInfo(info, b) {
    if (!b) return null;
    info.min[0]=b.min.x;info.min[1]=b.min.y;info.min[2]=b.min.z;
    info.max[0]=b.max.x;info.max[1]=b.max.y;info.max[2]=b.max.z;
    b.getSize(_sizeTmp);
    info.size[0]=_sizeTmp.x;info.size[1]=_sizeTmp.y;info.size[2]=_sizeTmp.z;
    return info;
  }
  function _fillNames(dst, list) {
    dst.length = list.length;
    for (var i = 0; i < list.length; i++) dst[i] = list[i].name;
  }








  function cabinAnchors(T, L) {
    var found = findAnchors(L);
    if (!found) return null;
    _ensureAnchorScratch(T);
    var rootM = L.lunxRoot && L.lunxRoot.matrixWorld;
    var cabinBox, consoleBox, seatBox;
    if (!rootM || !rootM.elements) {

      cabinBox = boxOf(T, found.cabin, _cabinBox);
      if (!cabinBox) return null;
      consoleBox = found.console.length ? boxOf(T, found.console, _consoleBox) : null;
      seatBox = found.seat.length ? boxOf(T, found.seat, _seatBox) : null;
    } else {
      var nowMs = Date.now();
      if (_anchorCacheFor !== found || _anchorCacheRoot !== L.lunxRoot ||
          nowMs - _anchorCacheAt >= 500) {
        if (L.lunxRoot.updateWorldMatrix && !chainState(L.lunxRoot).cyclic) updateWorldMatrix98(L.lunxRoot,true, false);
        var cabinWorld = boxOf(T, found.cabin, _cabinBox);
        _anchorCacheFor = found; _anchorCacheRoot = L.lunxRoot;
        _anchorCacheAt = nowMs; _anchorCacheEmpty = !cabinWorld;
        _anchorCacheHasConsole = false; _anchorCacheHasSeat = false;
        if (cabinWorld) {
          _invRoot.copy(rootM).invert();
          _localCabin.copy(cabinWorld).applyMatrix4(_invRoot);
          var consoleWorld = found.console.length ? boxOf(T, found.console, _consoleBox) : null;
          if (consoleWorld) {
            _anchorCacheHasConsole = true;
            _localConsole.copy(consoleWorld).applyMatrix4(_invRoot);
          }
          var seatWorld = found.seat.length ? boxOf(T, found.seat, _seatBox) : null;
          if (seatWorld) {
            _anchorCacheHasSeat = true;
            _localSeat.copy(seatWorld).applyMatrix4(_invRoot);
          }
        }
      }
      if (_anchorCacheEmpty) return null;
      if (L.lunxRoot.updateWorldMatrix && !chainState(L.lunxRoot).cyclic) updateWorldMatrix98(L.lunxRoot,true, false);
      cabinBox = _cabinBox.copy(_localCabin).applyMatrix4(rootM);
      consoleBox = _anchorCacheHasConsole
        ? _consoleBox.copy(_localConsole).applyMatrix4(rootM) : null;
      seatBox = _anchorCacheHasSeat
        ? _seatBox.copy(_localSeat).applyMatrix4(rootM) : null;
    }



    if(![cabinBox.min.x,cabinBox.min.y,cabinBox.min.z,
         cabinBox.max.x,cabinBox.max.y,cabinBox.max.z].every(Number.isFinite)){
      _anchorCacheEmpty=true;_anchorCacheAt=0;return null;}
    if(consoleBox&&![consoleBox.min.x,consoleBox.max.x].every(Number.isFinite))consoleBox=null;
    if(seatBox&&![seatBox.min.x,seatBox.max.x].every(Number.isFinite))seatBox=null;
    cabinBox.getCenter(_cc); cabinBox.getSize(_cs);
    if (consoleBox) consoleBox.getCenter(_fc); else _fc.copy(_cc);
    if (seatBox) seatBox.getCenter(_sc); else _sc.copy(_cc);






    _forward.copy(_fc).sub(_sc);
    if (_forward.length() < 0.05) _forward.set(0, 1, 0);
    _forward.normalize();
    _lateral.crossVectors(_forward, _upTmp.set(0, 1, 0));
    if (_lateral.lengthSq() < 1e-8) _lateral.set(1, 0, 0);
    _lateral.normalize();
    _middle.copy(_sc).addScaledVector(_forward, -1.05);
    _middle.y += 0.30;
    _middle.x = Math.max(cabinBox.min.x + 0.30, Math.min(cabinBox.max.x - 0.30, _middle.x));
    _middle.y = Math.max(cabinBox.min.y + 0.30, Math.min(cabinBox.max.y - 0.30, _middle.y));
    _middle.z = Math.max(cabinBox.min.z + 0.30, Math.min(cabinBox.max.z - 0.30, _middle.z));
    _fillNames(_anchorInfo.cabinNames, found.cabin);
    _fillNames(_anchorInfo.consoleNames, found.console);
    _fillNames(_anchorInfo.seatNames, found.seat);
    _anchorInfo.cabinBox = _fillBoxInfo(_cabinInfo, cabinBox);
    _anchorInfo.consoleBox = consoleBox ? _fillBoxInfo(_consoleInfo, consoleBox) : null;
    _anchorInfo.seatBox = seatBox ? _fillBoxInfo(_seatInfo, seatBox) : null;
    _anchorInfo.middle[0]=_middle.x;_anchorInfo.middle[1]=_middle.y;_anchorInfo.middle[2]=_middle.z;
    _anchorInfo.console[0]=_fc.x;_anchorInfo.console[1]=_fc.y;_anchorInfo.console[2]=_fc.z;
    _anchorInfo.seats[0]=_sc.x;_anchorInfo.seats[1]=_sc.y;_anchorInfo.seats[2]=_sc.z;
    state.anchorInfo = _anchorInfo;
    _anchorOut.minY = cabinBox.min.y; _anchorOut.maxY = cabinBox.max.y;
    return _anchorOut;
  }

  function setCamFov(cam, fov, near) {
    var changed = false;
    if (cam.fov !== fov) { cam.fov = fov; changed = true; }
    if (near != null && cam.near !== near) { cam.near = near; changed = true; }
    if (changed && cam.updateProjectionMatrix) cam.updateProjectionMatrix();
  }





  var _directReport=null;
  var _applyT=null,_applyTarget=null,_applyQ=null,_applyTmp=null,
      _applyCentre=null,_applyRel=null,_applyAxis=null,
      _applyEye=null,_applyLook=null,_applyOff=[0,0,0];
  var _applyLookArr=[0,0,0],_applyUpArr=[0,1,0],_applyHintArr=[0,1,0];
  function _ensureApplyScratch(T){
   if(_applyT===T)return;
   _applyT=T;
   _applyTarget=new T.Vector3();_applyQ=new T.Quaternion();
   _applyTmp=new T.Vector3();_applyCentre=new T.Vector3();
   _applyRel=new T.Vector3();_applyAxis=new T.Vector3();
   _applyEye=new T.Vector3();_applyLook=new T.Vector3();
  }
  function _liftToSurface(p,centre,rel,R,minAlt){
   rel.copy(p).sub(centre);
   var r=rel.length();
   if(r>0&&r<R+minAlt)p.copy(centre).addScaledVector(rel,(R+minAlt)/r);
  }
  function _rememberPose(cam,target){
   if(state.lastPos&&state.lastPos.copy)state.lastPos.copy(cam.position);
   else state.lastPos=cam.position.clone();
   if(state.lastTarget&&state.lastTarget.copy)state.lastTarget.copy(target);
   else state.lastTarget=target.clone();
  }













  var GROUND_TRACK = { shipM: 70, fill: 0.5, minFov: 1.5 };
  function groundTrackFov(rangeM, baseFov) {
    var base = Number.isFinite(baseFov) && baseFov > 0 ? baseFov : 74;
    if (!Number.isFinite(rangeM) || rangeM <= 0) return base;
    var want = 2 * Math.atan(GROUND_TRACK.shipM /
      (2 * GROUND_TRACK.fill * rangeM)) * 180 / Math.PI;
    return clamp(want, Math.min(GROUND_TRACK.minFov, base), base);
  }
  var _groundZoom = { baseFov: null, userZoom: false, rangeM: null, fov: null };



  function apply(T, L, cam, st) {
    var m = state.mode;
    if (T && L) { state._T = T; state._L = L; }
    if (m === 'ground') {
      var gf = (typeof window !== 'undefined' && window.surfFov) || 74;
      var gt = (st && Number.isFinite(st.t)) ? st.t : null;
      if (gt == null || gt <= 0) {
        _groundZoom.baseFov = gf; _groundZoom.userZoom = false;
        _groundZoom.rangeM = null; _groundZoom.fov = gf;
        setCamFov(cam, gf, 0.3);
      } else {
        if (_groundZoom.baseFov == null) _groundZoom.baseFov = gf;
        else if (Math.abs(gf - _groundZoom.baseFov) > 0.01)
          _groundZoom.userZoom = true;
        if (_groundZoom.userZoom || !cam || !cam.position ||
            !st.trackPos) {
          _groundZoom.fov = gf; setCamFov(cam, gf, 0.3);
        } else {
          var range = Math.hypot(st.trackPos.x - cam.position.x,
            st.trackPos.y - cam.position.y,
            st.trackPos.z - cam.position.z);
          _groundZoom.rangeM = range;
          _groundZoom.fov = groundTrackFov(range, _groundZoom.baseFov);
          setCamFov(cam, _groundZoom.fov, 0.3);
        }
      }




      if (cam && cam.position) {
        var gs = _sepState();
        gs.lastMode = 'ground';
        gs.prevCamPos = gs.prevCamPos || [0, 0, 0];
        gs.prevCamPos[0] = cam.position.x; gs.prevCamPos[1] = cam.position.y; gs.prevCamPos[2] = cam.position.z;
        if (st && st.trackPos) {
          gs.prevTarget = gs.prevTarget || [0, 0, 0];
          gs.prevTarget[0] = st.trackPos.x; gs.prevTarget[1] = st.trackPos.y; gs.prevTarget[2] = st.trackPos.z;
        }
        gs.prevNowMs = (st && Number.isFinite(st.camNowMs)) ? st.camNowMs : Date.now();
        if (st && Number.isFinite(st.t)) { gs.prevSimT = st.t; gs.lastApplySimT = st.t; }
      }
      return false;
    }
    if (!L || !cam || !T) return false;
    var v = state.views[m];
    _ensureApplyScratch(T);
    var target = _applyTarget, q = _applyQ, tmp = _applyTmp;
    if (isOrbit(m)) {
      var tracked = (st && st.trackPos) ? st.trackPos : (L.falcon ? L.falcon.position : null);
      if (!tracked) return false;
      target.copy(tracked);
      if(m==='booster'&&L.s1){


        var anchor=(st&&st.followCore&&L.heavyAnchors&&L.heavyAnchors[st.followCore])||L.s1;
        getWorldQuaternion98(anchor,q);getWorldPosition98(anchor,target);
        target.add(tmp.set(0,22.25,0).applyQuaternion(q));
      }else if(m==='dragon'&&L.s2){
        if(L.s2.updateWorldMatrix)updateWorldMatrix98(L.s2,true,false);
        var body=L.model?.returnVisual?.body;
        if(body&&body.updateWorldMatrix)updateWorldMatrix98(body,true,false);
        if(body&&L.model.returnVisual.capsuleCenter)localToWorld98(body,target.copy(L.model.returnVisual.capsuleCenter));
        else{getWorldQuaternion98(L.s2,q);getWorldPosition98(L.s2,target);target.add(tmp.set(0,20.3,0).applyQuaternion(q));}










        {
          getWorldQuaternion98(L.s2,q);getWorldPosition98(L.s2,tmp);
          if(!(st&&st.returnSnap))tmp.add(_applyRel.set(0,20.3,0).applyQuaternion(q));




















          var _capsule294=!!(body&&L.model.returnVisual.capsuleCenter);
          var _dragonSep294=_capsule294&&st&&Number.isFinite(st.dragonSepT)&&
            Number.isFinite(st.t)&&st.t>=st.dragonSepT&&
            target.distanceTo(tmp)<=60;
          if(!(st&&st.returnSnap)){if(!_dragonSep294)target.copy(tmp);}
          else if(target.distanceTo(tmp)>15)target.copy(tmp);
        }
      }





      var _sepDistEff = v.dist;
      {
        var ss = _sepState();
        var nowMs = (st && Number.isFinite(st.camNowMs)) ? st.camNowMs : Date.now();
        var simT = (st && Number.isFinite(st.t)) ? st.t : null;
        var dtReal = ss.prevNowMs == null ? SEP229.minDt
          : clamp((nowMs - ss.prevNowMs) / 1000, SEP229.minDt, SEP229.maxDt);
        var dtSim = (simT != null && ss.prevSimT != null)
          ? clamp(simT - ss.prevSimT, 0, 3600) : dtReal;





        var dtE = clamp(dtReal, SEP229.minDt, SEP229.maxDt);


        var fSep = !!(st && st.sep), fSide = !!(st && st.sideSep);
        var fTrunk = !!(st && (st.trunkJettisoned ||
          (st.returnSnap && st.returnSnap.trunkJettisoned)));
        var fDragonT = (st && Number.isFinite(st.dragonSepT)) ? st.dragonSepT : null;
        var sepKind = null;
        if (fSide && !ss.flags.side) sepKind = 'side';
        else if (fSep && !ss.flags.sep) sepKind = 'stage';
        else if (fTrunk && !ss.flags.trunk) sepKind = 'trunk';
        else if (fDragonT != null && ss.flags.dragonSepT !== fDragonT &&
                 ss.flags.dragonSepT != null) sepKind = 'dragon';
        else if (fDragonT != null && ss.flags.dragonSepT == null && ss.seeded) sepKind = 'dragon';
        var followKey = m + '|' + ((st && st.followCore) || '');
        var followChanged = ss.seeded && ss.followKey != null &&
          ss.followKey !== followKey && ss.lastMode === m;





        if (!sepKind && followChanged && simT != null && simT > 0) sepKind = 'follow';
        var modeChanged = ss.lastMode != null && ss.lastMode !== m;


        var staleSep = simT != null && ss.lastApplySimT != null &&
          simT - ss.lastApplySimT > 30 && modeChanged;
        if (sepKind && !staleSep) { ss.blendT = 0; ss.blendKind = sepKind; }
        var desired = ss.desiredArr;
        desired[0] = target.x; desired[1] = target.y; desired[2] = target.z;
        if ((!ss.seeded || modeChanged) && !(sepKind && !staleSep && ss.prevCamPos)) {

          ss.x[0] = desired[0]; ss.x[1] = desired[1]; ss.x[2] = desired[2];
          ss.prevDes[0] = desired[0]; ss.prevDes[1] = desired[1]; ss.prevDes[2] = desired[2];
          ss.xV[0] = ss.xV[1] = ss.xV[2] = 0;
          ss.VF[0] = ss.VF[1] = ss.VF[2] = 0;
          if (ss.eV) ss.eV[0] = ss.eV[1] = ss.eV[2] = 0;
          ss.seeded = true; ss.seededVel = false;
          ss.mult = 1; ss.glide = false; ss.upSeeded = false; ss.lagM = 0;
        } else {
          if (modeChanged && sepKind && ss.prevCamPos) {



            if (ss.prevTarget) {
              ss.x[0] = ss.prevTarget[0]; ss.x[1] = ss.prevTarget[1]; ss.x[2] = ss.prevTarget[2];
            } else if (!ss.seeded) {
              ss.x[0] = desired[0]; ss.x[1] = desired[1]; ss.x[2] = desired[2];
            }
            ss.seeded = true;
            ss.offDisp[0] = ss.prevCamPos[0] - ss.x[0];
            ss.offDisp[1] = ss.prevCamPos[1] - ss.x[1];
            ss.offDisp[2] = ss.prevCamPos[2] - ss.x[2];
            ss.glide = Math.hypot(ss.offDisp[0], ss.offDisp[1], ss.offDisp[2]) > 1e-6;
            ss.seededVel = false;
          }



          ss.residM = sepFollow229(ss, desired, dtE, dtSim, dtReal, v.dist,
            (sepKind && !staleSep) ? { redefine: true } : undefined);
          ss.lagM = Math.hypot(desired[0] - ss.x[0], desired[1] - ss.x[1], desired[2] - ss.x[2]);
        }

        ss.otherCount = 0; ss.other[0] = ss.other[1] = ss.other[2] = 0;
        ss.otherRadius = 0;
        var blendActive = ss.blendT >= 0 && ss.blendT < SEP229.blendS;
        if (blendActive) {
          var cand = [];
          var anchorPoint = function (obj, axial) {
            if (!obj || !obj.getWorldPosition) return;
            getWorldQuaternion98(obj, q); getWorldPosition98(obj, _applyEye);
            _applyEye.add(_applyLook.set(0, axial, 0).applyQuaternion(q));
            cand.push([_applyEye.x, _applyEye.y, _applyEye.z]);
          };
          if (ss.blendKind === 'side' && L.heavyAnchors) {
            if (!st || st.followCore !== 'side-left') anchorPoint(L.heavyAnchors['side-left'], 22.25);
            if (!st || st.followCore !== 'side-right') anchorPoint(L.heavyAnchors['side-right'], 22.25);
            if (!cand.length) anchorPoint(L.s1, 22.25);
          } else if (ss.blendKind === 'trunk') {




            if (L.s2) {
              getWorldQuaternion98(L.s2, q);
              _applyLook.set(0, -7, 0).applyQuaternion(q);
              cand.push([desired[0] + _applyLook.x, desired[1] + _applyLook.y, desired[2] + _applyLook.z]);
            }
          } else if (ss.blendKind === 'dragon') {
            anchorPoint(L.s2, 8);
          } else if (m === 'booster') {
            anchorPoint(L.s2, 20.3);
          } else {
            anchorPoint(L.s1, 22.25);
          }
          if (cand.length) {
            var ci;
            for (ci = 0; ci < cand.length; ci++) {
              ss.other[0] += cand[ci][0]; ss.other[1] += cand[ci][1]; ss.other[2] += cand[ci][2];
            }
            ss.other[0] /= cand.length; ss.other[1] /= cand.length; ss.other[2] /= cand.length;
            ss.otherCount = cand.length;
            var midX = (desired[0] + ss.other[0]) / 2,
                midY = (desired[1] + ss.other[1]) / 2,
                midZ = (desired[2] + ss.other[2]) / 2;
            var rad = Math.hypot(desired[0] - midX, desired[1] - midY, desired[2] - midZ);
            for (ci = 0; ci < cand.length; ci++)
              rad = Math.max(rad, Math.hypot(cand[ci][0] - midX, cand[ci][1] - midY, cand[ci][2] - midZ));
            ss.otherRadius = rad + 14;
          }
        }










        var lim = DIST_LIMITS[m] || [1, 2000];
        var multTarget = 1, pullScale = 0;


        var aMult = 1 - Math.exp(-dtE / SEP229.multTau);
        var dLog = clamp((Math.log(multTarget) - Math.log(ss.mult)) * aMult,
          -SEP229.multRate * dtE, SEP229.multRate * dtE);
        ss.mult = clamp(ss.mult * Math.exp(dLog), 1, 8);
        _sepDistEff = Math.min(lim[1], v.dist * ss.mult); ss.effDistM = _sepDistEff; ss.chosenDistM = v.dist;


        target.set(
          ss.x[0] + pullScale * ((desired[0] + ss.other[0]) / 2 - desired[0]),
          ss.x[1] + pullScale * ((desired[1] + ss.other[1]) / 2 - desired[1]),
          ss.x[2] + pullScale * ((desired[2] + ss.other[2]) / 2 - desired[2]));
        if (blendActive) {
          ss.blendT += dtE;
          if (ss.blendT >= SEP229.blendS) { ss.blendT = -1; ss.blendKind = null; }
        }
        ss.flags.sep = fSep; ss.flags.side = fSide; ss.flags.trunk = fTrunk;
        if (fDragonT != null) ss.flags.dragonSepT = fDragonT;
        ss.followKey = followKey;
        ss.prevNowMs = nowMs;
        if (simT != null) { ss.prevSimT = simT; ss.lastApplySimT = simT; }
        ss._dtE = dtE;
      }





      var CE=(typeof UniverseContinuousEarth!=='undefined')?UniverseContinuousEarth:null;
      var off = orbitOffsetInto(v.yaw, v.pitch, _sepDistEff, _applyOff);





      var _ssGlide = _sepState();
      if (_ssGlide.glide) {
        var gDtE = _ssGlide._dtE || SEP229.minDt;
        var gA = 1 - Math.exp(-gDtE / SEP229.glideTau);
        var od = _ssGlide.offDisp;
        var odLen = Math.hypot(od[0], od[1], od[2]) || 1;
        var offLen = Math.hypot(off[0], off[1], off[2]) || 1;
        var dirX = od[0] / odLen + (off[0] / offLen - od[0] / odLen) * gA;
        var dirY = od[1] / odLen + (off[1] / offLen - od[1] / odLen) * gA;
        var dirZ = od[2] / odLen + (off[2] / offLen - od[2] / odLen) * gA;
        var dirLen = Math.hypot(dirX, dirY, dirZ) || 1;
        var newLen = Math.exp(Math.log(odLen) + (Math.log(offLen) - Math.log(odLen)) * gA);
        od[0] = dirX / dirLen * newLen; od[1] = dirY / dirLen * newLen; od[2] = dirZ / dirLen * newLen;
        var cosAng = clamp((od[0] * off[0] + od[1] * off[1] + od[2] * off[2]) / (newLen * offLen), -1, 1);
        if (cosAng > 0.99995 && Math.abs(Math.log(newLen / offLen)) < 0.02) _ssGlide.glide = false;
        off = od;
      }
      if(CE&&L.continuous&&L.continuous.origin){
        var centre=_applyCentre.set(L.continuous.origin.x,L.continuous.origin.y-CE.R,L.continuous.origin.z);
        if(st&&st.done)_liftToSurface(target,centre,_applyRel,CE.R,4);
        cam.position.copy(target).add(tmp.set(off[0], off[1], off[2]));
        _liftToSurface(cam.position,centre,_applyRel,CE.R,3);
      }else{
        cam.position.copy(target).add(tmp.set(off[0], off[1], off[2]));
      }









      var axisObj = m === 'booster' ? (L.s1 || L.falcon) : (L.s2 || L.falcon);
      if (axisObj && axisObj.getWorldQuaternion) {
        getWorldQuaternion98(axisObj,q);
        var axis = _applyAxis.set(0, 1, 0).applyQuaternion(q);
        var rel = _applyRel.copy(cam.position).sub(target);
        var axial = rel.dot(axis);
        var halfLen = m === 'booster' ? 24 : m === 'dragon' ? 8 : 40;
        var minRadial = m === 'booster' || m === 'dragon' ? 3 : 4;
        if (Math.abs(axial) < halfLen) {
          var radial = rel.addScaledVector(axis, -axial);
          var rl = radial.length();
          if (rl < minRadial) {
            if (rl < 1e-6) radial.set(1, 0, 0).addScaledVector(axis, -axis.x).normalize();
            else radial.multiplyScalar(1 / rl);
            cam.position.copy(target).addScaledVector(axis, axial).addScaledVector(radial, minRadial);
          }
        }
      }















      if (L.padPos && !(CE && L.continuous && L.continuous.origin)) {
        var minY = L.padPos.y + 2;
        if (cam.position.y < minY) cam.position.y = minY;
      }














      _applyLookArr[0]=target.x-cam.position.x;_applyLookArr[1]=target.y-cam.position.y;_applyLookArr[2]=target.z-cam.position.z;
      var _upArr=_applyUpArr;
      var _lookLen=Math.hypot(_applyLookArr[0],_applyLookArr[1],_applyLookArr[2]);
      if(_lookLen>0&&Math.abs(_applyLookArr[1])<=0.98*_lookLen){
        resetTransportUp(v);



        var _ly=_applyLookArr[1]/_lookLen,_ul=Math.sqrt(Math.max(1e-12,1-_ly*_ly));
        _upArr[0]=-_ly*_applyLookArr[0]/_lookLen/_ul;
        _upArr[1]=_ul;
        _upArr[2]=-_ly*_applyLookArr[2]/_lookLen/_ul;
      }else transportUpInto(v,_applyLookArr,_applyHintArr,_upArr,m);



      {
        var us = _sepState();
        if (!us.upSeeded) {
          us.up[0] = _upArr[0]; us.up[1] = _upArr[1]; us.up[2] = _upArr[2];
          us.upSeeded = true;
        } else {
          var uDtE = us._dtE || SEP229.minDt;
          var maxAng = SEP229.upRate * uDtE;
          var cur = us.up;
          var curLen = Math.hypot(cur[0], cur[1], cur[2]) || 1;
          var desLen = Math.hypot(_upArr[0], _upArr[1], _upArr[2]) || 1;
          var cosA = clamp((cur[0] * _upArr[0] + cur[1] * _upArr[1] + cur[2] * _upArr[2]) / (curLen * desLen), -1, 1);
          var ang = Math.acos(cosA);
          if (ang > 1e-9) {
            var f = Math.min(1, maxAng / ang);
            cur[0] += (_upArr[0] / desLen - cur[0] / curLen) * f;
            cur[1] += (_upArr[1] / desLen - cur[1] / curLen) * f;
            cur[2] += (_upArr[2] / desLen - cur[2] / curLen) * f;
            var nl = Math.hypot(cur[0], cur[1], cur[2]) || 1;
            cur[0] /= nl; cur[1] /= nl; cur[2] /= nl;
          }
          _upArr[0] = cur[0]; _upArr[1] = cur[1]; _upArr[2] = cur[2];
        }
      }
      cam.up.set(_upArr[0],_upArr[1],_upArr[2]);
      lookAt98(cam,target);
      setCamFov(cam, clamp(Number.isFinite(v.fov)&&v.fov>0?v.fov:60,FOV_LIMITS[0],FOV_LIMITS[1]), 0.3);
      _rememberPose(cam, target);
      {
        var rs = _sepState();
        rs.lastMode = m;
        rs.prevCamPos = rs.prevCamPos || [0, 0, 0];
        rs.prevCamPos[0] = cam.position.x; rs.prevCamPos[1] = cam.position.y; rs.prevCamPos[2] = cam.position.z;
        rs.prevTarget = rs.prevTarget || [0, 0, 0];
        rs.prevTarget[0] = target.x; rs.prevTarget[1] = target.y; rs.prevTarget[2] = target.z;
      }
      return true;
    }

    var body = L.s2 || L.falcon;
    if (!body) return false;
    _sepState().lastMode = m;
    getWorldPosition98(body,target);
    getWorldQuaternion98(body,q);
    var eye = _applyEye.set(0,0,0), look = _applyLook.set(0,0,0);
    const hero=typeof window!=='undefined'?window.UniverseCabinHero:globalThis.UniverseCabinHero;
    const direct=m!=='cabin'&&hero?.applyDirectCamera(T,L.lunxRoot,cam,m);
    if(direct){
      cam.rotateY(v.yaw);cam.rotateX(v.pitch);
      setCamFov(cam,clamp(direct.baseFov*v.fov/DEFAULTS[m].fov,24,100),.025);
      _rememberPose(cam,direct.target);



      if(!_directReport)_directReport={target:[0,0,0]};
      _directReport.mode=direct.mode;_directReport.baseFov=direct.baseFov;
      _directReport.visible=direct.visible;_directReport.total=direct.total;
      _directReport.meshes=direct.meshes;_directReport.localEye=direct.localEye;
      _directReport.localTarget=direct.localTarget;_directReport.normal=direct.normal;
      direct.target.toArray(_directReport.target);
      state.directReport=_directReport;return true;
    }

    state.directReport=null;
    var a = cabinAnchors(T, L);
    if (a) {
      if (m === 'cabin') { eye.copy(a.middle); look.copy(a.console).lerp(a.seats, 0.30); }
      else if (m === 'screens') { eye.copy(a.seats).lerp(a.console, 0.18); eye.y += 0.35; look.copy(a.console); }
      else {eye.copy(a.middle);look.copy(a.console);}





      {
        var cs=_sepState();
        if(!cs._cabin240)cs._cabin240={eye:{x:[eye.x,eye.y,eye.z],xV:[0,0,0],VF:[0,0,0],prevDes:[eye.x,eye.y,eye.z],seededVel:false},
          look:{x:[look.x,look.y,look.z],xV:[0,0,0],VF:[0,0,0],prevDes:[look.x,look.y,look.z],seededVel:false},mode:null,now:null};
        var c240=cs._cabin240,now240=(st&&Number.isFinite(st.camNowMs))?st.camNowMs:Date.now();
        var dt240=c240.now==null?SEP229.minDt:clamp((now240-c240.now)/1000,SEP229.minDt,SEP229.maxDt);
        c240.now=now240;
        if(c240.mode!==m){c240.mode=m;
          c240.eye.x=[eye.x,eye.y,eye.z];c240.eye.prevDes=[eye.x,eye.y,eye.z];c240.eye.seededVel=false;
          c240.look.x=[look.x,look.y,look.z];c240.look.prevDes=[look.x,look.y,look.z];c240.look.seededVel=false;}
        else{
          sepFollow229(c240.eye,[eye.x,eye.y,eye.z],dt240,dt240,dt240,2);
          sepFollow229(c240.look,[look.x,look.y,look.z],dt240,dt240,dt240,2);
          eye.set(c240.eye.x[0],c240.eye.x[1],c240.eye.x[2]);
          look.set(c240.look.x[0],c240.look.x[1],c240.look.x[2]);}
      }
      cam.position.copy(eye);



      _applyLookArr[0]=look.x-eye.x;_applyLookArr[1]=look.y-eye.y;_applyLookArr[2]=look.z-eye.z;
      var _cUp=_applyUpArr;
      transportUpInto(v,_applyLookArr,_applyHintArr,_cUp,m);
      cam.up.set(_cUp[0],_cUp[1],_cUp[2]);
      lookAt98(cam,look);
    } else {


      cam.position.copy(target).add(tmp.set(0, 20.3, 0.65).applyQuaternion(q));
      cam.quaternion.copy(q);
      if (m === 'window-fwd') cam.rotateY(Math.PI);
      else if (m === 'window-side') cam.rotateY(Math.PI / 2);
    }

    cam.rotateY(v.yaw);
    cam.rotateX(v.pitch);
    setCamFov(cam, v.fov, 0.1);
    _rememberPose(cam, look);
    return true;
  }





  function isActive() {
    return (typeof document !== 'undefined') && document.body &&
      document.body.classList.contains('launching') && !document.body.classList.contains('mission-orbit') && state.mode !== 'ground';
  }
  var attachedCanvas = null, pointers = {}, pinchLast = 0;
  function attach(canvas) {
    if (!canvas || attachedCanvas === canvas || !canvas.addEventListener) return;
    attachedCanvas = canvas;
    (typeof window!=='undefined'?window:canvas).addEventListener('pointerdown', function (e) {
      if (e.target&&e.target.closest&&e.target.closest('button,input,select,a,summary,label,textarea,#wtSheet,#wtInfo,#trajectoryMapPanel,#wtGuide,#lcCueBanner,[role=dialog]')) return;
      if (!isActive()) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try{canvas.setPointerCapture?.(e.pointerId);}catch{}
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinchLast = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    (typeof window!=='undefined'?window:canvas).addEventListener('pointermove', function (e) {
      if (!isActive() || !pointers[e.pointerId]) return;
      var prev = pointers[e.pointerId];
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var p = pointers[ids[0]], r = pointers[ids[1]];
        var d = Math.hypot(p.x - r.x, p.y - r.y);
        if (pinchLast > 0 && d > 0) zoomPinch(d / pinchLast);
        pinchLast = d;
        return;
      }
      drag(e.clientX - prev.x, e.clientY - prev.y);
    });
    function endPointer(e) {
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) pinchLast = 0;
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', endPointer);




    (typeof window!=='undefined'?window:canvas).addEventListener('pointerup', endPointer);
    (typeof window!=='undefined'?window:canvas).addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', function (e) {
      if (!isActive()) return;
      e.preventDefault();
      zoomWheel(e.deltaY);
    }, { passive: false });
  }




  function viewsSnapshot() {
    var o = {};
    for (var k in DEFAULTS) {
      var v = state.views[k] || DEFAULTS[k];
      o[k] = {
        yaw: Number.isFinite(v.yaw) ? v.yaw : DEFAULTS[k].yaw,
        pitch: Number.isFinite(v.pitch) ? v.pitch : DEFAULTS[k].pitch,
        dist: (Number.isFinite(v.dist) && v.dist > 0) ? v.dist : DEFAULTS[k].dist,
        fov: (Number.isFinite(v.fov) && v.fov > 0) ? v.fov : DEFAULTS[k].fov
      };
    }
    return o;
  }
  function debug() {
    var v = state.views[state.mode];
    return {
      mode: state.mode,
      yaw: v ? v.yaw : null, pitch: v ? v.pitch : null,
      dist: v ? v.dist : null, fov: v ? v.fov : null,
      anchors: !!state.anchors,
      anchorWalk: state.anchorWalk || null,
      anchorInfo: state.anchorInfo || null,
      direct:state.directReport||null,
      lastPos: state.lastPos ? state.lastPos.toArray() : null,
      lastTarget: state.lastTarget ? state.lastTarget.toArray() : null,
      groundTrack: { rangeM: _groundZoom.rangeM, fov: _groundZoom.fov,
        userZoom: _groundZoom.userZoom }
    };
  }





  function inspect() {
    var T = state._T, L = state._L;
    if (!T || !L) return null;
    var walkStats = { truncated: 0, sharedSkipped: 0, cyclicChains: 0 };
    function worldPos(o) {
      if (!o || !o.getWorldPosition) return null;
      if (chainState(o).cyclic) { walkStats.cyclicChains++; return null; }
      var p = new T.Vector3();
      getWorldPosition98(o,p);
      return p.toArray();
    }
    function describe(list) {
      if (list && list.length > 1024) walkStats.truncated += list.length - 1024;
      return (list || []).slice(0, 1024).map(function (o) {
        var meshes = 0, visMeshes = 0;



        var anchorChain = chainState(o);
        if (anchorChain.cyclic) walkStats.cyclicChains++;
        var seen = new Set(), stack = [{ o: o, vis: anchorChain.visible }], walked = 0;
        while (stack.length) {
          var item = stack.pop(), c = item.o;
          if (!c || typeof c !== 'object') continue;
          if (seen.has(c)) { walkStats.sharedSkipped++; continue; }
          if (walked >= MAX_WALK_NODES) { walkStats.truncated += 1 + stack.length; break; }
          seen.add(c); walked++;
          var vis = item.vis && c.visible !== false;
          if (c.isMesh) { meshes++; if (vis) visMeshes++; }
          var kids = Array.isArray(c.children) ? c.children : [];
          for (var i = kids.length - 1; i >= 0; i--) stack.push({ o: kids[i], vis: vis });
        }
        var p = worldPos(o);
        return { name: o.name, visible: o.visible, chainVisible: anchorChain.visible,
          world: p || [0, 0, 0], meshes: meshes, visMeshes: visMeshes };
      });
    }
    var a = state.anchors || {};
    var upper = L.lunxRoot ? findNamedBounded(L.lunxRoot, UPPER_NAME, walkStats) : null;
    return {
      cabin: describe(a.cabin), console: describe(a.console), seat: describe(a.seat),
      s2: L.s2 ? { pos: worldPos(L.s2), visible: L.s2.visible } : null,
      falcon: L.falcon ? { pos: worldPos(L.falcon) } : null,
      upperVisible: upper
        ? { visible: upper.visible, chainVisible: chainState(upper).visible, pos: worldPos(upper) }
        : null,
      walk: walkStats
    };
  }

  return {
    VIEWS: VIEWS, ORBIT_VIEWS: ORBIT_VIEWS, CABIN_VIEWS: CABIN_VIEWS,
    DEFAULTS: DEFAULTS, DIST_LIMITS: DIST_LIMITS, FOV_LIMITS: FOV_LIMITS,
    ORBIT_PITCH_LIMIT: ORBIT_PITCH_LIMIT, CABIN_PITCH_LIMIT: CABIN_PITCH_LIMIT,
    DESTINATION_VIEWS: DESTINATION_VIEWS, DESTINATION_EXTERNAL_VIEWS: DESTINATION_EXTERNAL_VIEWS,
    isDestinationExternal: isDestinationExternal, destinationEyeNext: destinationEyeNext,
    DESTINATION_ZOOM_LIMITS: DESTINATION_ZOOM_LIMITS,
    destinationZoomLimits: destinationZoomLimits, observerFov: observerFov, carryOrbit: carryOrbit, observerLookDir: observerLookDir, observerLookDirInto: observerLookDirInto, lookFromDirection: lookFromDirection,
    observerTransportLookInto: observerTransportLookInto, transportLookFromDirection: transportLookFromDirection,
    seedObserverTransport: seedObserverTransport, resetObserverTransport: resetObserverTransport,
    handoffView: handoffView, handoffStops: handoffStops, orbitFromDirection: orbitFromDirection,
    chaseFrameInto: chaseFrameInto, seedChaseFrame: seedChaseFrame, resetChaseFrame: resetChaseFrame,
    returnChaseOffsetInto: returnChaseOffsetInto,
    orbitPoseInto: orbitPoseInto, orbitSolveInto: orbitSolveInto,
    seedOrbitPose: seedOrbitPose, resetOrbitPose: resetOrbitPose,
    transportUpInto: transportUpInto, resetTransportUp: resetTransportUp,
    viewsSnapshot: viewsSnapshot,
    clamp: clamp, next: next, mode: mode, set: set, cycle: cycle, cutawayReturn: cutawayReturn,
    reset: reset, cockpitPanelOn: cockpitPanelOn,
    drag: drag, zoomWheel: zoomWheel, zoomPinch: zoomPinch, setDist: setDist,
    orbitOffset: orbitOffset, orbitOffsetInto: orbitOffsetInto, cabinAnchors: cabinAnchors,
    SEP229: SEP229, sepEnvelope229: sepEnvelope229,
    sepNeededDist229: sepNeededDist229, sepFrameMult229: sepFrameMult229,
    sepFollow229: sepFollow229,
    sepDebug229: function () { return _sep229 ? { blendKind: _sep229.blendKind,
      blendU: _sep229.blendT >= 0 ? _sep229.blendT / SEP229.blendS : null,
      mult: _sep229.mult, lagM: _sep229.lagM, residM: _sep229.residM,
      glide: _sep229.glide, otherCount: _sep229.otherCount,
      otherRadius: _sep229.otherRadius, effDistM: _sep229.effDistM ?? null,
      chosenDistM: _sep229.chosenDistM ?? null } : null; },
    apply: apply, attach: attach, debug: debug, isActive: isActive, inspect: inspect,
    GROUND_TRACK: GROUND_TRACK, groundTrackFov: groundTrackFov,



    clearPointers: function () { pointers = {}; pinchLast = 0; },
    pointerCount: function () { return Object.keys(pointers).length; },
    walkStats98: walkStats98
  };
});
