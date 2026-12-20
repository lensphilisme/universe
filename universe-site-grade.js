/* Shared earth-site grading. All coordinates are metres in the local Earth
 * scene. The surveyed elevation is retained outside the engineered site.
 * Grade every terrain LOD with a triangle-size guard band: a triangle
 * crossing a paved footprint cannot interpolate from an ungraded vertex.
 * No texture overlay or screenshot manipulation. */
(function(root){'use strict';
/* deep-local-98: bounded mutation/render/warmup scene-graph walks.
 * THREE traverse/traverseVisible/getObjectByName/Box3.setFromObject/
 * Raycaster.intersectObject/Object3D.clone/updateMatrixWorld/
 * updateWorldMatrix/getWorldX/localToWorld/worldToLocal/attach/lookAt
 * all recurse (subtree or parent chain): a cyclic graph hangs them, a
 * shared graph re-walks exponentially and a deep chain overflows the
 * stack. The *98 helpers are iterative replicas: same preorder, same
 * arithmetic (the same Matrix4/Box3 methods on the same values), same
 * results on a sane tree. Each node is visited once, walks cap at
 * MAX_WALK98 nodes, and shared/truncated/invalid skips are counted in
 * walkStats98 (and in a caller stats object when one is passed). No
 * quality cut: on a sane tree nothing is skipped or reordered.
 * Children are read after the callback, as THREE traverse does. */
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
/* One node of Object3D.updateMatrixWorld, verbatim logic, plus the
 * Camera/SkinnedMesh post-steps their overrides perform. Returns the
 * force flag children inherit. */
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
/* One node of Object3D.updateWorldMatrix (always recomputes, never
 * clears matrixWorldNeedsUpdate), plus Camera's inverse post-step.
 * SkinnedMesh does not override updateWorldMatrix, so no bind step. */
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
/* Box3.setFromObject/expandByObject replica: same per-node
 * updateWorldMatrix(false,false), same geometry/object boundingBox
 * handling, same precise vertex path, iterative preorder. */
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
/* Raycaster.intersectObject(s) replica: same layers test, same
 * raycast() leaf call, propagate=false prunes children, same
 * distance-ascending sort, iterative preorder. */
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
/* Object3D.clone(true) replica: clone(false) per node (same
 * polymorphic copy, shared geometry/material), children attached in
 * preorder. Optional source/clone arrays fill in traversal order. */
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
/* Ancestor-chain walk (parent loops): fn(node) leaf-to-root, each
 * node once, capped; fn returning false stops early. */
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
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function distance(x,z,b){return Math.max(b.minX-x,0,x-b.maxX,b.minZ-z,z-b.maxZ);}
function height(zones,x,z,y,margin=0){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(y))return Number.isFinite(y)?y:0; /* deep-local-98 */
 if(!Number.isFinite(margin)||margin<0)margin=0;
 let result=y,active=false,scanned=0;
 for(const b of Array.isArray(zones)?zones:[]){
  if(++scanned>256)break; /* bounded per-vertex scan */
  if(!b||![b.minX,b.maxX,b.minZ,b.maxZ,b.cap].every(Number.isFinite))continue;
  const blend=Number.isFinite(b.blend)&&b.blend>0?b.blend:0;
  const d=distance(x,z,b);if(d>=margin+blend)continue;
  const w=blend>0?smooth((d-margin)/blend):0,candidate=b.cap*(1-w)+y*w;
  result=active?Math.min(result,candidate):candidate;active=true;
 }
 return result;
}
function boxZone(box,cap,blend=30,pad=0){return {minX:box.min.x-pad,maxX:box.max.x+pad,minZ:box.min.z-pad,maxZ:box.max.z+pad,cap,blend};}
function state(group){return group.userData.siteGrade||(group.userData.siteGrade={zones:[],meshes:new Set(),ready:false});}
function applyMesh(T,group,mesh,reset=false){
 const s=state(group),p=mesh.geometry?.attributes?.position;if(!p)return;
 s.meshes.add(mesh);
 if(reset||!mesh.userData.siteOriginalY)mesh.userData.siteOriginalY=Float32Array.from({length:p.count},(_,i)=>p.getY(i));
 if(!s.ready)return;
 updateWorldMatrix98(mesh,true,false);
 const mat=mesh.matrixWorld,inv=new T.Matrix4().copy(mat).invert(),v=new T.Vector3(),w=new T.Vector3(),raw=mesh.userData.siteOriginalY;
 // Maximum horizontal edge length of an actual terrain triangle. The
 // nonuniform regional ring has much larger cells than the local DEM.
 let margin=0;const idx=mesh.geometry.index;
 const at=i=>idx?idx.getX(i):i;
 const n=idx?idx.count:p.count;
 for(let k=0;k+2<n;k+=3){ /* deep-local-98: no per-triangle ids array */
  const i0=at(k),i1=at(k+1),i2=at(k+2);
  margin=Math.max(margin,Math.hypot(p.getX(i0)-p.getX(i1),p.getZ(i0)-p.getZ(i1)));
  margin=Math.max(margin,Math.hypot(p.getX(i1)-p.getX(i2),p.getZ(i1)-p.getZ(i2)));
  margin=Math.max(margin,Math.hypot(p.getX(i2)-p.getX(i0),p.getZ(i2)-p.getZ(i0)));
 }
 margin=mesh.userData.siteGradeMargin??(margin+.5);let changed=0,maxExcess=0,checked=0;
 for(let i=0;i<p.count;i++){
  v.set(p.getX(i),raw[i],p.getZ(i)).applyMatrix4(mat);
  const h=height(s.zones,v.x,v.z,v.y,margin);
  if(Math.abs(h-v.y)>1e-6)changed++;
  v.y=h;
  for(const b of s.zones)if(distance(v.x,v.z,b)<=margin){checked++;maxExcess=Math.max(maxExcess,h-b.cap);}
  w.copy(v).applyMatrix4(inv);p.setY(i,w.y);
 }
 p.needsUpdate=true;if(mesh.userData.siteNormals)mesh.userData.siteNormals();else mesh.geometry.computeVertexNormals();
 const box=new T.Box3().setFromBufferAttribute(p);mesh.geometry.boundingBox=box;mesh.geometry.boundingSphere=box.getBoundingSphere(new T.Sphere());
 mesh.userData.siteGradeReport={margin,changed,checked,maxExcess};
}
/* Imported scene dressing is independent of DEM grading. The source
 * actually contains env_grass_cards, env_scrub_patches and individually
 * authored fence panels. Use measured world-space bounds, not guessed
 * fence coordinates. Preserve all original asset files. */
const fenceName=n=>/^env_dl_fence_\d+_\d+$/.test(n);
const plantName=n=>/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/.test(n);
function rect(b){return {minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z};}
function overlaps(a,b,pad=0){return a.minX<=b.maxX+pad&&a.maxX>=b.minX-pad&&a.minZ<=b.maxZ+pad&&a.maxZ>=b.minZ-pad;}
// Conservative rectangular masks include the complete plant footprint, not just its origin.
function vegetationExcluded(s,x,z,radius=0,tree=false){
 // Invalid geometry must fail closed rather than bypass the vegetation mask.
 if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)return true;
 const pad=radius+(tree?12:4);
 const b={minX:x-pad,maxX:x+pad,minZ:z-pad,maxZ:z+pad};
 return (s.zones||[]).some(z=>overlaps(b,z))||
  (s.clutter?.compound&&overlaps(b,s.clutter.compound))||
  (s.vegetationMasks||[]).some(z=>overlaps(b,z))||false;
}
function segmentHits(a,b,box,pad=0){
 if(!a||!b||!box||![a.x,a.z,b.x,b.z,box.minX,box.maxX,box.minZ,box.maxZ,pad].every(Number.isFinite))return true; /* deep-local-98 fail closed */
 let lo=0,hi=1;
 for(const [k,mn,mx] of [['x','minX','maxX'],['z','minZ','maxZ']]){
  const v=b[k]-a[k],l=box[mn]-pad,h=box[mx]+pad;
  if(Math.abs(v)<1e-9){if(a[k]<l||a[k]>h)return false;continue;}
  const t1=(l-a[k])/v,t2=(h-a[k])/v;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)return false;
 }return true;
}
function layout(T,L,group,obj,s){
 const fences=[],plants=[],scatter=[];
 updateMatrixWorld98(obj,true);
 walk98(obj,o=>{
  if(!fenceName(o.name)&&!plantName(o.name)&&!['env_grass_cards','env_scrub_patches','env_puddles'].includes(o.name))return;
  if(['env_grass_cards','env_scrub_patches','env_puddles'].includes(o.name)){scatter.push(o);return;}
  const b=box98(new T.Box3(),o);if(b.isEmpty()||!Number.isFinite(b.min.x+b.max.x+b.min.z+b.max.z))return;
  const entry={o,box:rect(b)};
  if(fenceName(o.name))fences.push(entry);else plants.push(entry);
 });
 if(!fences.length)throw Error('Original perimeter fence not found');
 const fence={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
 for(const v of fences){fence.minX=Math.min(fence.minX,v.box.minX);fence.maxX=Math.max(fence.maxX,v.box.maxX);fence.minZ=Math.min(fence.minZ,v.box.minZ);fence.maxZ=Math.max(fence.maxZ,v.box.maxZ);} /* deep-local-98 spread */
 if(fence.maxZ-fence.minZ>600||fence.maxX-fence.minX>600)throw Error('Unexpected fence extent');
 const lz=L.lzPos,cx=L.padPos.x,cz=L.padPos.z;
 // 24 m original landing disc; reserve a 20 m paved/cleared envelope,
 // plus 12 m separation from the existing perimeter. Keep the pad in
 // the local 680 m measured terrain rather than placing it on a fence.
 lz.x=78;lz.z=Math.max(128,fence.maxZ+32);
 const dx=lz.x-cx,dz=lz.z-cz,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 L.dirH.set(ux,0,uz);L.axis.set(uz,0,-ux);
 const roadA={x:cx+ux*54,z:cz+uz*54},roadB={x:lz.x-ux*11,z:lz.z-uz*11};
 const landing={minX:lz.x-20,maxX:lz.x+20,minZ:lz.z-20,maxZ:lz.z+20};
 const compound={minX:fence.minX-3,maxX:fence.maxX+3,minZ:fence.minZ-3,maxZ:fence.maxZ+3};
 const clear=b=>overlaps(b,compound)||overlaps(b,landing,2)||segmentHits(roadA,roadB,b,5);
 // The grass cards and scrub patches are batched meshes, so disable
 // those source layers as a whole. Preserve individually authored
 // trees outside the cleared industrial site.
 for(const o of scatter)o.visible=false;
 let plantsHidden=0,panelsHidden=0;
 for(const v of plants){v.o.visible=!clear(v.box);if(!v.o.visible)plantsHidden++;}
 for(const v of fences){v.o.visible=!overlaps(v.box,landing,2)&&!segmentHits(roadA,roadB,v.box,4.5);if(!v.o.visible)panelsHidden++;}
 // No other fence panels are removed. The opening remains accessible.
 const violations=()=>({vegetation:scatter.filter(o=>o.visible).length+plants.filter(v=>v.o.visible&&clear(v.box)).length,fence:fences.filter(v=>v.o.visible&&(overlaps(v.box,landing,2)||segmentHits(roadA,roadB,v.box,4.5))).length});
 s.vegetationMasks=fences.map(v=>v.box);s.clutter={fence,landing,compound,roadA,roadB,scatterHidden:scatter.length,plantsHidden,panelsHidden,panelsRetained:fences.length-panelsHidden,landingClearance:lz.z-20-fence.maxZ,violations};
 for(const o of L.legacyLanding||[]){o.position.x=lz.x;o.position.z=lz.z;}
 if(L.siteTags?.[1]){L.siteTags[1].position.x=lz.x;L.siteTags[1].position.z=lz.z;}
 return s.clutter;
}

function install(T,L,group,obj,apron){
 const s=state(group),padBox=box98(new T.Box3(),apron),boxes=[];
 for(const name of ['env_asphalt_ring','env_roads','env_pad_detail']){
  const o=find98(obj,name);if(!o)continue;const b=box98(new T.Box3(),o);if(!b.isEmpty()&&Number.isFinite(b.min.y)&&b.max.x-b.min.x<3000&&b.max.z-b.min.z<3000)boxes.push({name,box:b});
 }
 // The ring and service roads are lower than the apron top. Grading to
 // the rocket datum, as before, buried them. Use the lowest actual paved
 // surface, with a small vertical clearance below its base instead.
 let cap=padBox.min.y-.06;
 for(const b of boxes)if(b.name!=='env_pad_detail')cap=Math.min(cap,b.box.min.y-.06);
 const cx=L.padPos.x,cz=L.padPos.z;
 const half=Math.max(76,(padBox.max.x-padBox.min.x)*.8);
 s.zones=[{minX:cx-half,maxX:cx+half,minZ:cz-half,maxZ:cz+half,cap,blend:36}];
 for(const b of boxes)s.zones.push(boxZone(b.box,Math.min(cap,b.box.min.y-.06),32,3));
 const clutter=layout(T,L,group,obj,s),lz=L.lzPos;
 s.zones.push({...clutter.landing,cap,blend:26});
 // Connect the landing zone to the original asphalt ring with a short
 // separate service road. This is an authored simulator site improvement,
 // not a claim about the surveyed real Kennedy road network.
 if(s.road){s.road.removeFromParent();s.road.geometry.dispose();s.road.material.dispose();}
 const dx=lz.x-cx,dz=lz.z-cz,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 const start=54,end=len-11,roadLen=Math.max(1,end-start),mx=cx+ux*(start+end)/2,mz=cz+uz*(start+end)/2;
 const road=new T.Mesh(new T.BoxGeometry(6,.18,roadLen),new T.MeshStandardMaterial({color:0x4b4d4e,roughness:.96,metalness:0}));road.rotation.y=Math.atan2(ux,uz);road.position.set(mx,cap+.11,mz);road.name='Landing zone service road';road.receiveShadow=true;group.add(road);updateMatrixWorld98(road,true);s.road=road;window.UniverseRoadMaterials?.apply(T,L,group,obj,s);
 s.zones.push(boxZone(box98(new T.Box3(),road),cap,25,3));
 // Actual imported drainage, shoulders and paved features, including fences.
 walk98(obj,o=>{
  if(!/drain|ditch|culvert|swale|shoulder|gravel|parking|staging|sidewalk|runway|hardstand/i.test(o.name))return;
  const b=box98(new T.Box3(),o);
  if(!b.isEmpty()&&Number.isFinite(b.min.x+b.max.x+b.min.z+b.max.z)&&b.max.x-b.min.x<600&&b.max.z-b.min.z<600)s.vegetationMasks.push(rect(b));
 });
 s.ready=true;s.cap=cap;s.padBounds={min:padBox.min.toArray(),max:padBox.max.toArray()};s.separation=len;
 if(group.userData.surfaceConfig)group.userData.surfaceConfig.siteGrade=s;
 L.siteGrade=s;L.lzPos.y=cap+.3;
 for(const o of L.legacyLanding||[])o.position.y=cap+(o===L.legacyLanding[0] ? .1 : .42);
 if(L.siteTags?.[1])L.siteTags[1].position.y=cap+16;
 if(group.userData.groundMesh)s.meshes.add(group.userData.groundMesh);
 for(const m of s.meshes)applyMesh(T,group,m);
 if(window.UniverseRoadMaterials?.enhance){try{UniverseRoadMaterials.enhance(T,L,group,obj,s);UniverseRoadMaterials.grass(T,group);}catch(e){s.realismError=String(e.message||e);console.warn('Site realism:',e);}}
 return s;
}
function report(s){if(!s?.ready)return null;let meshes=0,checked=0,changed=0,maxExcess=0;for(const m of s.meshes){const r=m.userData.siteGradeReport;if(!r)continue;meshes++;checked+=r.checked;changed+=r.changed;maxExcess=Math.max(maxExcess,r.maxExcess);}
 return {meshes,checked,changed,maxExcess,realism:s.realism?.report??null,realismError:s.realismError??null,separation:s.separation,gradeY:s.cap,zones:s.zones.length,padBounds:s.padBounds,clutter:s.clutter?{fence:s.clutter.fence,landing:s.clutter.landing,scatterHidden:s.clutter.scatterHidden,plantsHidden:s.clutter.plantsHidden,panelsHidden:s.clutter.panelsHidden,panelsRetained:s.clutter.panelsRetained,landingClearance:s.clutter.landingClearance,violations:s.clutter.violations()}:null};}
/* Classification masks from aerial pixel + zone logic. Returns weights
 * for sand/sparseGrass/scrub/gravel/compactedSoil/paved summing ~1. */
function classify(r,g,b,clearance=1){
 if(![r,g,b].every(Number.isFinite)){const w0={sand:0,sparseGrass:0,scrub:0,gravel:0,compactedSoil:0,paved:1};return w0;} /* deep-local-98 fail closed like vegetationExcluded */
 const veg=g>r*.99&&g>b*1.07&&g>=35, bright=(r+g+b)/3;
 const w={sand:0,sparseGrass:0,scrub:0,gravel:0,compactedSoil:0,paved:0};
 if(bright>165&&Math.abs(r-g)<28)w.paved=1;
 else if(veg&&g>95)w.sparseGrass=.75,w.scrub=.25;
 else if(veg)w.scrub=.8,w.sparseGrass=.2;
 else if(r>g*1.12&&bright>110)w.sand=.7,w.compactedSoil=.3;
 else if(bright>95)w.gravel=.55,w.compactedSoil=.45;
 else w.compactedSoil=.65,w.scrub=.35;
 if(!(clearance>0)){for(const k in w)w[k]=0;w.paved=1;}
 return w;
}
/* 0 inside operational footprints, rising to 1 away from them. */
function clearanceWeight(s,x,z){
 if(!s)return 1;
 if(!Number.isFinite(x)||!Number.isFinite(z))return 0; /* deep-local-98 */
 let w=1,scanned=0;
 for(const b of s.zones||[]){if(++scanned>256)break;if(!b||![b.minX,b.maxX,b.minZ,b.maxZ].every(Number.isFinite))continue;w=Math.min(w,smooth((distance(x,z,b)-2)/26));}
 const c=s.clutter;
 if(c){w=Math.min(w,smooth((distance(x,z,c.compound)-1)/22),smooth((distance(x,z,c.landing)-1)/22));
  // distance to service-road segment
  const a=c.roadA,b=c.roadB,dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  w=Math.min(w,smooth((Math.hypot(x-(a.x+dx*t),z-(a.z+dz*t))-5)/20));}
 return w;
}
const api={height,distance,boxZone,overlaps,segmentHits,vegetationExcluded,applyMesh,install,report,classify,clearanceWeight,walkStats98};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseSiteGrade=api;
})(typeof window!=='undefined'?window:globalThis);
