/* Cosmetic, state-driven Dragon return renderer. No physical TPS data.
 * Uses original mesh UVs, authored markings and deterministic surface
 * variation. No AI imagery, no fixed elapsed-time burn animation. */
(function(root){'use strict';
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
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const hash=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7+19.3)*43758.5453;return v-Math.floor(v);};
function clipVisualGeometry(T,g,frame,y,below=false){
 const p=g.attributes.position;if(!p||g.morphAttributes?.position?.length)return null;
 /* root244: CPU-released geometry keeps count/bounds but empties
  * arrays. Reading it here yielded NaN distances, above=0 and a
  * false hidden:true for every spanning capsule panel. Refuse a
  * released source; attach() precomputes before release. */
 if(!p.array?.length||p.array.length<p.count*p.itemSize)return null;
 const e=frame.elements,ds=new Float32Array(p.count);let above=0;
 /* laneA241 below=true keeps the trunk side of a spanning panel
  * for the detached clone (same plane, opposite half-space). */
 for(let i=0;i<p.count;i++){const d=e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13]-y;ds[i]=below?-d:d;if(ds[i]>=0)above++;}
 if(above===p.count)return {geometry:g,hidden:false};if(!above)return {geometry:g,hidden:true};
 const attrs=Object.entries(g.attributes).filter(([k,a])=>a.count===p.count&&a.itemSize<=4),data=Object.fromEntries(attrs.map(([k])=>[k,[]])),ids=new Map(),indices=[];
 const read=(a,i,k)=>a.getComponent?a.getComponent(i,k):a[['getX','getY','getZ','getW'][k]](i);
 function point(a,b=null){
  if(b!==null){if(Math.abs(ds[a])<1e-7)return point(a);if(Math.abs(ds[b])<1e-7)return point(b);}
  const key=b===null?'v'+a:'e'+Math.min(a,b)+':'+Math.max(a,b);if(ids.has(key))return ids.get(key);
  const id=data.position.length/3;ids.set(key,id);const t=b===null?0:clamp(ds[a]/(ds[a]-ds[b]));
  for(const [k,attr] of attrs)for(let j=0;j<attr.itemSize;j++){const v=read(attr,a,j);data[k].push(b===null?v:v+(read(attr,b,j)-v)*t);}
  return id;
 }
 const index=g.index,total=index?index.count:p.count;
 for(let i=0;i+2<total;i+=3){
  const a=[0,1,2].map(k=>index?index.getX(i+k):i+k),poly=[];
  for(let k=0;k<3;k++){const x=a[k],z=a[(k+1)%3],inside=ds[x]>=0,next=ds[z]>=0;if(inside)poly.push(point(x));if(inside!==next&&Math.abs(ds[x]-ds[z])>1e-10)poly.push(point(x,z));}
  for(let k=1;k+1<poly.length;k++)if(poly[0]!==poly[k]&&poly[0]!==poly[k+1]&&poly[k]!==poly[k+1])indices.push(poly[0],poly[k],poly[k+1]);
 }
 if(!indices.length)return {geometry:g,hidden:true};
 const out=new T.BufferGeometry();for(const [k,a] of attrs)out.setAttribute(k,new T.Float32BufferAttribute(data[k],a.itemSize));out.setIndex(indices);if(!out.attributes.normal)out.computeVertexNormals();out.computeBoundingBox();out.computeBoundingSphere();return {geometry:out,hidden:false};
}

// Partition existing triangles by spatial region, preserving local vertex
// coordinates for original UVs and the existing thermal-weathering shader.
// This is a visual surface partition, not a structural fracture prediction.
function partitionGeometry(T,g,matrix,origin,r,h,mode='whole'){
 const pos=g.attributes.position;if(!pos)return [];
 const attrs=Object.entries(g.attributes).filter(([k,a])=>a.count===pos.count&&a.itemSize<=4&&!/^skin/.test(k));
 const index=g.index,total=index?index.count:pos.count,groups=g.groups?.length?g.groups:[{start:0,count:total,materialIndex:0}],bins=new Map();
 const v=new T.Vector3(),c=new T.Vector3();
 const read=(a,i,k)=>a.getComponent?a.getComponent(i,k):a[['getX','getY','getZ','getW'][k]](i);
 for(const group of groups)for(let i=group.start;i+2<Math.min(total,group.start+group.count);i+=3){
  const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
  c.set(0,0,0);for(const id of ids)c.add(v.fromBufferAttribute(pos,id));c.multiplyScalar(1/3).applyMatrix4(matrix).sub(origin);
  const a=Math.atan2(c.z,c.x),sector=Math.floor((a+Math.PI)/(2*Math.PI)*(mode==='shield'?12:10));
  const ring=mode==='shield'?Math.min(3,Math.floor(Math.hypot(c.x,c.z)/Math.max(.001,r)*4)):Math.min(4,Math.max(0,Math.floor(c.y/Math.max(.001,h)*5)));
  const key=(mode==='whole'?'whole':ring+':'+sector)+':'+(group.materialIndex||0);
  let b=bins.get(key);if(!b){b={ids:[],materialIndex:group.materialIndex||0};bins.set(key,b);}b.ids.push(...ids);
 }
 const out=[];
 for(const b of bins.values()){
  const data=Object.fromEntries(attrs.map(([k])=>[k,[]])),ids=new Map(),indices=[];
  for(const id of b.ids){let n=ids.get(id);if(n===undefined){n=ids.size;ids.set(id,n);for(const [k,a] of attrs)for(let j=0;j<a.itemSize;j++)data[k].push(read(a,id,j));}indices.push(n);}
  const geo=new T.BufferGeometry();for(const [k,a] of attrs)geo.setAttribute(k,new T.Float32BufferAttribute(data[k],a.itemSize));geo.setIndex(indices);if(!geo.attributes.normal)geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const center=geo.boundingBox.getCenter(new T.Vector3()).applyMatrix4(matrix),size=geo.boundingBox.clone().applyMatrix4(matrix).getSize(new T.Vector3()).length();
  out.push({geometry:geo,center,size,materialIndex:b.materialIndex,triangles:indices.length/3});
 }
 return out;
}
/* entry224 fragmentAge/release schedule removed: fragments exist from the breakup condition. */
function wakeStrength(glow,elapsed,size){return clamp(glow)*Math.exp(-Math.max(0,elapsed)/Math.max(.25,1.1+size*1.6));}
/* root307 disclosed fill is real moonlight only: level =
 * illum x sin(Moon alt) x night (root303 law), exactly 0 Moon
 * below horizon/new Moon/daylight — the old (1-daylight) term
 * was a blanket night floor that would have lit a Moon-down
 * splash. Disclosed caps (60 chute / 26 contact cd) are reached
 * at QA full-up level .85; the root306 real splash (level .387)
 * gets ~12 cd at contact. No Moon fields = no invented fill. */
function moonFill307(snapshot,fallback){
 const src=Number.isFinite(snapshot?.moonDotUp)&&Number.isFinite(snapshot?.moonIllum)
  ?snapshot:(fallback||null);
 const day=Number.isFinite(snapshot?.daylight01)?clamp(snapshot.daylight01)
  :Number.isFinite(snapshot?.sunDotUp)?clamp((snapshot.sunDotUp+.12)/.35)
  :Number.isFinite(src?.daylight01)?clamp(src.daylight01):0;
 const level=src&&Number.isFinite(src.moonDotUp)&&Number.isFinite(src.moonIllum)
  ?clamp(src.moonIllum)*Math.min(1,Math.max(0,src.moonDotUp))*(1-day):0;
 const contact=!!(snapshot?.surfaceContact||snapshot?.floating||
  (snapshot?.contactAgeS>0)||/contact|water-entry/.test(snapshot?.phase||''));
 const cap=(snapshot?.phase==='main'||snapshot?.phase==='drogue')&&!contact?60:26;
 return {level,daylight:day,contact,fill:cap*Math.min(1,level/.85)};
}

function attach(T,upper){
 const section=root.UniverseVehicleDetail?.dragonSection(T,upper);if(!section||section.source==='visual midpoint fallback')return null;
 const {root:body,inv,center,y,bounds}=section;
 const radius=Math.min(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)*.39,height=Math.max(1,bounds.max.y-y);
 const shield=find98(body,'V60_visual_heatshield_surface');let r=radius;
 if(shield?.geometry?.boundingBox){const b=shield.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(shield.matrixWorld));r=Math.min(b.max.x-b.min.x,b.max.z-b.min.z)*.5||radius;}
 const frame=new T.Vector3(center.x,y,center.z),capsuleCenter=new T.Vector3(center.x,y+height*.48,center.z);
 const u={burn:{value:0},glow:{value:0},loss:{value:0},mode:{value:0},enthalpy:{value:0}} /* batch45 */,entries=[],hidden=[],cut=[],restorable=[],cabin=[];
 const gpu=!!root.UniverseGPU,baseColors=[0x4d3424,0x403d38,0x51463c];
 updateWorldMatrix98(body,true,true);
 walk98(body,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)return;
  const name=o.name,mat=o.material,kind=o.userData.v60Finish?.kind||'',isShield=/heat.?shield|ablator|pica/i.test(name);
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const matrix=inv.clone().multiply(o.matrixWorld),b=o.geometry.boundingBox.clone().applyMatrix4(matrix);
  const exclude=/parachute|crew|astronaut|glass|window.*(?:pane|lens)|solar|logo|decal|display|exhaust|flame/i.test(name);
  restorable.push({o,visible:o.visible});
  // Hide lower trunk and clip merged exterior surfaces on demand. Original
  // geometries remain available for launch, reset and static inspections.
  if(!isShield&&b.max.y<y-.025){hidden.push({o,visible:o.visible});return;}
  if(!isShield&&b.min.y<y-.02&&b.max.y>y+.02&&!Array.isArray(mat)&&!/parachute|astronaut/i.test(name))
   /* root244 exact cause: capsule half was clipped lazily at
    * jettison, after geometry CPU release emptied source arrays;
    * detached trunk half was already precomputed here and survived.
    * Precompute both halves at attach, before CPU release. */
   cut.push({o,original:o.geometry,matrix,visible:o.visible,clipped:clipVisualGeometry(T,o.geometry,matrix,y-.008)});
  /* laneA241 cracked-after-separation: section inner lining shares
   * panel bounds with the outer shell; at product distance its dark
   * faces won depth at seams/recess edges and read as cracks in the
   * intact capsule, worst after the trunk clip exposed the base
   * ring. Lining is interior only: stronger depth bias behind the
   * shell, and no burn-stipple entry (it is not exterior paint).
   * Hidden/cut membership above is unchanged, so trunk jettison
   * still hides/clips lining with its panel. */
  if(/section inner lining/i.test(mat?.name||'')){
   if(!Array.isArray(mat)){mat.polygonOffset=true;mat.polygonOffsetFactor=2;mat.polygonOffsetUnits=6;}
   return;}
  if(exclude||Array.isArray(mat)||!mat?.isMeshStandardMaterial||mat.transparent||mat.transmission>0)return;
  if(!isShield&&!/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|ceramic|thermal|hatch|draco|seal|fastener|panel/i.test(name+' '+kind))return;
  const m=mat.clone(),old=mat.onBeforeCompile,key=mat.customProgramCacheKey?.call(mat)||'',base=m.color.clone();
  /* laneA241: merged shell panels are open at the trunk interface
   * after the shield-plane clip; FrontSide-only faces vanished at
   * seams/base ring and the capsule read split/cracked. Exterior
   * shell/shield clones render both faces (depth-tested, opaque);
   * albedo/gradient unchanged. */
  if(T.DoubleSide!==undefined)m.side=T.DoubleSide;
  const isTile=/segmented_tiles/i.test(name),seed=hash(entries.length+1),target=new T.Color(baseColors[Math.floor(seed*baseColors.length)]);
  m.onBeforeCompile=function(shader,renderer){
   old?.call(this,shader,renderer);
   shader.uniforms.uDragonBurn=u.burn;shader.uniforms.uDragonGlow=u.glow;shader.uniforms.uDragonLoss=u.loss;shader.uniforms.uDragonReturnMode=u.mode;
   shader.uniforms.uDragonFrame={value:matrix};shader.uniforms.uDragonOrigin={value:frame};shader.uniforms.uDragonSize={value:new T.Vector2(r,height)};
   shader.vertexShader='uniform mat4 uDragonFrame; varying vec3 vDragonReturn;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDragonReturn=(uDragonFrame*vec4(position,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vDragonReturn; uniform vec3 uDragonOrigin; uniform vec2 uDragonSize; uniform float uDragonBurn,uDragonGlow,uDragonLoss,uDragonReturnMode;\nfloat drHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat drNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(drHash(i),drHash(i+vec3(1,0,0)),f.x),mix(drHash(i+vec3(0,1,0)),drHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(drHash(i+vec3(0,0,1)),drHash(i+vec3(1,0,1)),f.x),mix(drHash(i+vec3(0,1,1)),drHash(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader;
   /* laneA241: char is broad and smooth over the owner gradient.
    * The old 145x grain + 58x fine patch + light flake stipple
    * broke the shell into cracked-looking material sections at
    * product distance, even at modest stain. Broad noise only,
    * low-band darkening, no flake speckle; stain amount is still
    * the condition-driven uDragonBurn, gradient untouched at 0. */
   let layer='\nvec3 drP=(vDragonReturn-uDragonOrigin)/vec3(uDragonSize.x,uDragonSize.y,uDragonSize.x); float drH=clamp(drP.y,0.0,1.0); float drAngle=atan(drP.z,drP.x); float drBroad=drNoise(drP*vec3(3.0,2.0,3.0)); float drGrain=drNoise(drP*vec3(24.0,10.0,24.0)); float drStreak=pow(0.5+0.5*sin(drAngle*3.0+drBroad*2.0+drH*0.7),2.5); float drExposure=clamp((0.42+drStreak*0.42+drBroad*0.22)*(1.03-drH*0.48),0.0,1.0); float drBurn=clamp(uDragonBurn*drExposure*1.35,0.0,1.0);';
   if(isShield){
    layer+='\nfloat drChar=clamp(uDragonBurn*(0.70+drBroad*0.35+drGrain*0.08),0.0,1.0); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.47,0.39,0.33)+vec3(0.019,0.010,0.004),drChar);';
    if(isTile)layer+='\nfloat drSector=drHash(vec3(floor(drAngle*13.0),floor(length(drP.xz)*6.0),0.0)); if(uDragonLoss>0.0&&drSector<uDragonLoss*0.83)discard;';
   }else{
    layer+='\nfloat drPatch=smoothstep(0.30,0.72,drBroad); float drLow=1.0-smoothstep(0.05,0.55,drH); float drDark=smoothstep(0.38,0.95,drBurn)*(0.55+0.45*drPatch)*drLow; float drOx=clamp(drBurn*(0.55+0.35*drPatch),0.0,0.95)*(0.08+0.26*drLow); vec3 drOchre=mix(vec3(0.30,0.17,0.065),vec3(0.53,0.35,0.16),drBroad); diffuseColor.rgb=mix(diffuseColor.rgb,drOchre,drOx); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.023,0.018,0.014),drDark*0.42);'; /* laneA241 smooth char, no flake stipple */
   }
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>'+layer);
   /* entry226 fault 1: shield emissive is radial, not a flat disc —
    * stagnation centre hottest/whitest, rim cooler/darker, tile
    * grain breaks it up. drP is shield-radius-normalised (layer
    * above), so length(drP.xz)=1 at the rim. Same glow^2 law. */
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(isShield?'float drRad=clamp(length(drP.xz),0.0,1.0); vec3 drShieldHot=mix(vec3(2.05,0.72,0.16),vec3(0.74,0.20,0.025),smoothstep(0.0,1.0,drRad)); totalEmissiveRadiance+=drShieldHot*mix(1.25,0.45,smoothstep(0.0,1.0,drRad))*(0.82+0.36*drGrain)*uDragonGlow*uDragonGlow; /*entry226 radial shield emissive*/':'totalEmissiveRadiance+=vec3(1.15,0.28,0.035)*uDragonGlow*uDragonGlow*0.30*pow(1.0-drH,1.6); /*198fire shell lower-band emissive root259 no base-edge line*/'));
  };
  m.customProgramCacheKey=()=>key+'-dragon-return-198fire-entry226-root259-'+(isShield?'shield':'shell')+(isTile?'-tile':'');m.needsUpdate=true;o.material=m;entries.push({o,m,base,target,isShield});
 });
 const existing=new Set(restorable.map(a=>a.o));
 walk98(upper,o=>{if(!o.isMesh||existing.has(o))return;let names=[];ancestors98(o,function(n){if(n===upper)return false;names.push(n.name);});const path=names.join('/'); /* deep-local-98 */if(/DragonCabin_Interior|Astronaut/i.test(path))cabin.push({o,visible:o.visible});else if(/V13_visual_junction_trim|trunk|crew_adapter_join/i.test(path)){const a={o,visible:o.visible};hidden.push(a);restorable.push(a);}});
 /* realism220 fault 2: detached trunk/service-module clone. The
  * hidden list IS the trunk+solar+junction meshes below the shield
  * plane. Clones share the original geometries/materials (no new
  * programs, textures or geometry memory; draw calls only while the
  * separated trunk is near enough to see) and carry their attached
  * body-local matrices, so at jettison (relative offset ~0) the
  * clone sits exactly where the attached trunk was and then drifts
  * with the guidance separated body — separation is rendered, not
  * a disappearance. Pivot = trunk bounds centre for tumble. */
 const detachedRoot=new T.Group();detachedRoot.name='V60_return_detached_module';detachedRoot.visible=false;body.add(detachedRoot);
 const detachedMeshes=[];const _detBox=new T.Box3();let _detBounds=null;
 {const bodyInv=body.matrixWorld.clone().invert();
  /* laneA241 grey-disc trunk root cause: the trunk shell panels
   * (Dragon_outer_surface A/B) SPAN the shield plane, so they are
   * in `cut`, not `hidden` — the detached clone got only disc,
   * tiles and fins, no shell wall. Clone the below-plane half of
   * every cut panel too (clipped geometry, shared material), so
   * the separated trunk is a whole cylinder with solar/white
   * sides, matching the capsule's clipped-above half. */
  const detSources=[...hidden.map(a=>({a,geometry:a.o.geometry})),
   ...cut.map(a=>{const c=clipVisualGeometry(T,a.original,a.matrix,y+.008,true);
    return c&&!c.hidden?{a,geometry:c.geometry,shell:true}:null;}).filter(Boolean)];
  for(const {a,geometry,shell} of detSources){
   if(/parachute|astronaut/i.test(a.o.name||''))continue;
   let detMat=a.o.material;
   if(shell&&detMat&&!Array.isArray(detMat)&&detMat.clone){detMat=detMat.clone();if(T.DoubleSide!==undefined)detMat.side=T.DoubleSide;}
   const clone=new T.Mesh(geometry,detMat);
   /* root243-entry: the detached trunk IS the flown exterior after
    * jettison, so its clones inherit the source mesh's finish
    * identity. A fresh Mesh has no v60Finish, so scene-LOD treated
    * every trunk shell/solar panel as disposable detail: subpixel
    * gating + reveal governor could hide panels piecemeal during
    * separation and cold-release released their GPU geometry while
    * attached-hidden through ascent/orbit (constrained). Same
    * resident-exterior invariant root242 declared for the shell;
    * visibility itself stays owned by set() below. */
   clone.userData.v60Finish=a.o.userData?.v60Finish||{kind:'structure',region:'trunk',cosmetic:true,entryResident:true};
   clone.name='V60_return_detached_module_mesh_'+detachedMeshes.length;
   clone.matrixAutoUpdate=false;
   clone.matrix.copy(bodyInv).multiply(a.o.matrixWorld);
   clone.castShadow=a.o.castShadow;clone.receiveShadow=a.o.receiveShadow;
   clone.visible=a.visible;detachedRoot.add(clone);
   detachedMeshes.push({o:clone,visible:a.visible});
   if(a.visible&&clone.geometry?.boundingBox){
    _detBox.copy(clone.geometry.boundingBox).applyMatrix4(clone.matrix);
    if(!_detBox.isEmpty())_detBounds=_detBounds?_detBounds.union(_detBox):_detBox.clone();}
  }}
 const detachedPivot=_detBounds?_detBounds.getCenter(new T.Vector3()):new T.Vector3(center.x,y-1.8,center.z);
 /* laneA241 trunk-interface rim: the shield-plane clip left a
  * knife edge with no separation ring, so post-jettison capsule
  * base and trunk mouth read cracked/hollow (grey disc end-on).
  * One shared torus geometry/material: a rim on the capsule at
  * the shield plane (visible only once jettisoned, set() below)
  * and the matching rim carried by the detached trunk clone.
  * Estimated interface hardware, no new texture/program family
  * beyond one standard material, precompiled at pad settle. */
 let interfaceRim=null,detachedRim=null;
 if(T.TorusGeometry&&T.MeshStandardMaterial){
  const rimGeo=new T.TorusGeometry(Math.max(.2,r*.985),.055,10,72);
  const rimMat=new T.MeshStandardMaterial({color:0x2b2e30,roughness:.78,metalness:.35});
  interfaceRim=new T.Mesh(rimGeo,rimMat);interfaceRim.name='V60_return_trunk_interface_rim';
  interfaceRim.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true}; /* root243-entry resident, see detached clone */
  interfaceRim.position.set(center.x,y+.01,center.z);interfaceRim.rotation.x=Math.PI/2;
  interfaceRim.visible=false;body.add(interfaceRim);
  detachedRim=new T.Mesh(rimGeo,rimMat);detachedRim.name='V60_return_detached_interface_rim';
  detachedRim.userData.v60Finish={kind:'structure',region:'trunk',cosmetic:true,entryResident:true}; /* root243-entry resident */
  detachedRim.position.set(center.x,y-.01,center.z);detachedRim.rotation.x=Math.PI/2;
  detachedRoot.add(detachedRim);
 }
 let _trunkReport={attached:true,jettisoned:false,separatedVisible:false,separatedDistM:null,detachedMeshes:detachedMeshes.length};
 const _detQ=new T.Quaternion(),_detQ2=new T.Quaternion(),_detQ3=new T.Quaternion(),_detM=new T.Matrix4(),_detV=new T.Vector3(),_detS=new T.Vector3(),_detAxis=new T.Vector3(1,.3,.2).normalize();
 const group=new T.Group();group.name='V60_return_effects';group.position.copy(frame);group.visible=false;body.add(group);
 // Thermal emission/absorption proxy: outward-wound shock layer with a turbulent trailing wake, not reacting-flow CFD.
 const segments=72,rings=[[-.27,.035],[-.25,.42],[-.19,.88],[-.10,1.12],[.015,1.24],[.17,1.27],[.39,1.17],[.68,1.06],[1.02,.93],[1.36,.78],[1.72,.60],[2.06,.32],[2.28,.025]],pos=[],uv=[],indices=[];
 for(let j=0;j<rings.length;j++)for(let k=0;k<=segments;k++){const a=k/segments*Math.PI*2,[z,rr]=rings[j];pos.push(Math.cos(a)*rr*r,z*height,Math.sin(a)*rr*r);uv.push(k/segments,(z+.27)/2.55);}
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<segments;k++){const a=j*(segments+1)+k,b=a+1,c=a+segments+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingBox();
 const clock={value:0};
 const plasmaMat=gpu?new T.MeshBasicMaterial({color:0xff4a0c,transparent:true,opacity:0,depthWrite:false,side:T.FrontSide,toneMapped:false}):new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.NormalBlending,toneMapped:false,uniforms:{strength:u.glow,clock},vertexShader:'varying vec2 vUv;varying vec3 vN,vV;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',fragmentShader:'varying vec2 vUv;varying vec3 vN,vV;uniform float strength,clock;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main(){\n#include <logdepthbuf_fragment>\nfloat y=vUv.y,a=vUv.x*6.2831853;float rim=1.-abs(dot(normalize(vN),normalize(vV)));float bx=(y-.105)/.105,sx=(y-.24)/.19;float bow=exp(-bx*bx);float shoulder=exp(-sx*sx);float wake=pow(max(0.,1.-y),1.6);float eddy=.5+.25*sin(a*7.+y*16.-clock*3.+sin(a*13.-y*21.+clock*2.))+.25*sin(a*17.-y*32.+clock*4.);float streak=pow(.5+.5*sin(a*29.+y*24.+eddy*4.-clock*4.),3.);float filament=mix(.53,1.30,clamp(eddy*.72+streak*.45,0.,1.));float path=1.+2.2*pow(rim,2.);float density=(bow*1.25+shoulder*.85+wake*.34)*filament*path*(0.82+0.36*cos(a)); /* batch160 windward */float alpha=(1.-exp(-strength*strength*density*1.7))*(1.-smoothstep(.83,1.,y));vec3 hot=mix(vec3(1.,.27,.018),vec3(1.,.075,.004),smoothstep(.13,.78,y));hot=mix(hot,vec3(1.,.66,.16),bow*(.38+.42*eddy));hot*=.52+.48*strength;hot+=vec3(1.,.45,.10)*pow(bow,2.)*strength*strength*1.5;alpha=clamp(alpha*(1.+.5*pow(rim,2.)*strength),0.,.98);gl_FragColor=vec4(hot,clamp(alpha,0.,.98)); /*197 selective entry bloom, 0 MiB*/\n#include <colorspace_fragment>\n}'});
 // Ray-integrated emissive gas, not a painted shock surface. Coordinates
 // are capsule-local so the same field follows the actual animated vehicle.
 // The analytical density and interior exclusion remain visual proxies.
 const volumeQuality={value:48},flowState={value:new T.Vector3()};
 /* entry226 fault 2: physics wake length (entryState.wakeLengthM)
  * drives the capsule plasma wake. Default = authored tail
  * 2.87*height, so scale 1 until a snapshot says otherwise. */
 const wakeLengthU={value:2.87*height};let _wakeScaleY=1;
 let volumeGeometry=null,volumeMaterial=null;
 if(!gpu){
  volumeGeometry=new T.BoxGeometry(3.6*r,3.45*height,3.6*r);volumeGeometry.translate(0,1.225*height,0);
  volumeMaterial=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.BackSide,blending:T.NormalBlending,toneMapped:false, /*batch45*/
   uniforms:{strength:u.glow,enthalpy:u.enthalpy,clock,flowState,sampleCount:volumeQuality,wakeLengthM:wakeLengthU,dimensions:{value:new T.Vector3(r,height,r)}},
   vertexShader:`varying vec3 vPoint,vEye;uniform vec3 dimensions;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){vPoint=position/dimensions;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/dimensions;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,
   fragmentShader:`varying vec3 vPoint,vEye;uniform float strength,clock,sampleCount,enthalpy,wakeLengthM;uniform vec3 dimensions,flowState;
#include <common>
#include <logdepthbuf_pars_fragment>
float gasHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float gasNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gasHash(i),gasHash(i+vec3(1,0,0)),f.x),mix(gasHash(i+vec3(0,1,0)),gasHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(gasHash(i+vec3(0,0,1)),gasHash(i+vec3(1,0,1)),f.x),mix(gasHash(i+vec3(0,1,1)),gasHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
#include <logdepthbuf_fragment>
 vec3 dir=normalize(vPoint-vEye),inv=1./(dir+vec3(1.e-8));
 vec3 ta=(vec3(-1.8,-.5,-1.8)-vEye)*inv,tb=(vec3(1.8,2.95,1.8)-vEye)*inv;
 vec3 lo=min(ta,tb),hi=max(ta,tb);
 float t0=max(0.,max(lo.x,max(lo.y,lo.z))),t1=min(hi.x,min(hi.y,hi.z));
 if(t1<=t0||strength<=.01)discard;
 float ds=(t1-t0)/sampleCount,trans=1.;vec3 sum=vec3(0.);
 // Normalized capsule coordinates are anisotropic; use the actual ray
 // distance in units of heat-shield radius for optical-depth integration.
 float opticalStep=ds*length(dir*dimensions)/dimensions.x;
 for(int i=0;i<64;i++){
  if(float(i)>=sampleCount||trans<.008)break;
  vec3 p=vEye+dir*(t0+(float(i)+.5)*ds);
  // Wake elongation must never stretch the bow shock through the shield.
  float stretch=clamp(wakeLengthM/(2.87*dimensions.y),.35,2.2);
  float worldY=p.y*stretch;
  float y=mix(worldY,p.y,smoothstep(.26,1.7,worldY));
  if(worldY<-.17)continue;
  p.y=worldY;
  float rad=length(p.xz);
  float damage=flowState.x,wake=flowState.y;
  float trail=smoothstep(.15,2.1,y);
  vec2 edgeFlow=p.xz+vec2(flowState.z,.0)*trail;
  // Approximate solid interior prevents rear-side gas glowing through the
  // heat shield. The actual capsule remains the separately depth-tested mesh.
  float bodyR=mix(.94,.25,smoothstep(.08,1.,y));
  if(y>.015&&y<.98&&rad<bodyR)break;
  rad=length(edgeFlow);
  float axial=clamp((y-.05)/.205,-1.,0.);float cap=sqrt(max(0.,1.-axial*axial));
  float shockR=mix(1.15+.09*strength,.26+.22*damage,smoothstep(.18,1.8+.94*wake,y))*cap;
  float flow=gasNoise(p*vec3(5.,3.,5.)-vec3(0.,clock*2.3,0.));
  float detail=gasNoise(p*vec3(11.,6.,11.)-vec3(0.,clock*4.2,0.));
  float ribbons=gasNoise(vec3(edgeFlow*26.,y*7.-clock*6.)+detail*2.);
  float edge=shockR+(.08+(.29+.18*damage)*trail)*(flow-.5)+.09*(ribbons-.5);
  float sigma=.16+.22*trail; /*root259 broad shock layer: thin shell tangent ray drew bright limb line*/
  float q=(rad-edge)/sigma;
  float layer=exp(-q*q*.65);
  // Populate the post-shock gas between the hot outer edge and the
  // vehicle, rather than concentrating all radiance on a thin shell.
  float inner=y<.02?0.:bodyR*(1.-smoothstep(.90,1.24,y));
  float fill=smoothstep(inner-.035,inner+.12,rad)*(1.-smoothstep(edge-.12,edge+.11,rad));
  float wakeCore=exp(-rad*rad/max(.025,edge*edge*.65))*smoothstep(.92,1.35,y);
  /* entry226: axial decay from physics wakeLengthM — a longer
   * wake decays slower inside the Y-stretched volume (set());
   * wakeLengthM=2.87*height reproduces the authored .9 decay. */
  float tail=exp(-max(0.,y)*.9*2.87*dimensions.y/max(1.,wakeLengthM))*(1.-smoothstep(2.05,2.87,y))*smoothstep(-.42,-.23,y);
  float bow=exp(-pow(abs(y+.055)/.086,2.));
  float bowFill=bow*exp(-rad*rad*1.15)*smoothstep(-.16,-.055,y)*(1.-smoothstep(-.05,.12,y));
  float turbulence=mix(.12,2.1,smoothstep(.24,.77,flow*.35+detail*.32+ribbons*.33));
  turbulence*=1.+(ribbons-.5)*(.85+damage*.83);
  /* laneA241: downstream gas thins fast — fill/core fade past the
   * shoulder so the tail is translucent filament over Earth, not
   * a solid orange slab hiding capsule and ground (day240-final
   * 59 km). Bow/shock layer near the shield keeps its density. */
  float downstream=exp(-max(0.,y-.85)*.85);
  float stripping=smoothstep(.20,1.3,y)*smoothstep(.32,.92,ribbons);
  turbulence*=mix(1.,.64+stripping*(.86+.5*damage),smoothstep(.24,.92,y));
  float density=smoothstep(-.165,-.095,worldY)*(layer*tail*.30+fill*tail*.48*downstream+wakeCore*tail*.20*downstream+bowFill*.75)*turbulence; /*root259 volume fill over shell*/
  float opacity=1.-exp(-max(0.,density)*strength*strength*2.3*opticalStep);
  float temp=clamp((bow*.55+.16*layer+.33*ribbons+.14*detail)*(strength+enthalpy*.34),0.,1.); /*root259 limb not hottest*/
  vec3 hot=mix(vec3(.68,.024,.001),vec3(1.,.235,.025),smoothstep(.07,.67,temp));
  hot=mix(hot,vec3(1.,.955,.87),smoothstep(.58,.995,temp));
  hot*=1.-vec3(.10,.40,.62)*(1.-downstream)*(1.-stripping);
  sum+=trans*opacity*hot;trans*=1.-opacity;
 }
 float alpha=1.-trans;if(alpha<.002)discard;
 gl_FragColor=vec4(sum/max(alpha,.0001)*(1.0+strength*.24),alpha); /*198fire selective HDR plasma, no composer*/
#include <colorspace_fragment>
}`
  });
 }
 const plasma=new T.Mesh(volumeGeometry||geo,volumeMaterial||plasmaMat);plasma.name='V60_return_plasma_glow';plasma.frustumCulled=false;plasma.renderOrder=6;group.add(plasma);
 /* root243-entry: entry plasma is resident structure, not detail.
  * Untagged, scene-LOD classified it detail (name matches no
  * exterior/effect rule): on constrained it needed >=7.5 px to
  * reveal through the governor and its geometry was cold-released
  * after 8 s hidden through ascent/orbit, so first entry fire
  * could be gated/delayed/re-uploaded exactly at peak heating on
  * device while desktop SwiftShader showed it. Glow/visibility
  * remain condition-driven in set(); this only removes the
  * budget system from owning whether fire may exist. */
 plasma.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true};
 const recovery=root.UniverseRecovery?.create(T,body,frame,height);
 // The authored canopy/cord exhibit belongs to model inspection only.
 const exhibit=find98(upper,'V26_Recovery_parachute_visual_FX');
 /* batch101: plasma light is constant-count */
 const light=new T.PointLight(0xff6420,0,r*18,2); /*198fire range reaches canopy (~12m), was r*5=cut off before chute*/light.name='V60_return_plasma_light';light.position.set(frame.x,frame.y-.15*height,frame.z);body.add(light);
 const _lightPos307=new T.Vector3(); /*root307 fill writer scratch, no per-frame alloc*/
 const mobile=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4);
 const fragmentRoot=new T.Group();fragmentRoot.name='V60_return_original_geometry_fragments';fragmentRoot.visible=false;body.add(fragmentRoot);
 const fragments=[],sources=[],hiddenSet=new Set(hidden.map(a=>a.o)),cutMap=new Map(cut.map(a=>[a.o,a]));
 const wakeMax=mobile?96:256;
 // Integrate an approximately Gaussian cross-section on a plane through
 // each physical trail. Its axis and projected length follow velocity,
 // including foreshortening. Only its cross-section turns to the eye.
 const wakeMat=gpu?new T.MeshBasicMaterial({transparent:true,opacity:.16,depthWrite:false}):new T.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`uniform float clock; varying vec2 coord; varying vec3 gas; varying float phase;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
 mat4 modelView=modelViewMatrix*instanceMatrix;
 vec3 origin=modelView[3].xyz;
 vec3 along=modelView[1].xyz;
 vec3 width=cross(along,origin);
 width=dot(width,width)<1.e-10?modelView[0].xyz:normalize(width)*length(modelView[0].xyz);
 phase=fract(float(gl_InstanceID)*.618034)*37.;
 coord=vec2(position.x*2.,position.y+.5);
 gas=instanceColor;
 gl_Position=projectionMatrix*vec4(origin+along*position.y+width*coord.x*2.1,1.);
#include <logdepthbuf_vertex>
}`,
  fragmentShader:`uniform float clock; varying vec2 coord; varying vec3 gas; varying float phase;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 float t=coord.y, s=t*11.-clock*4.+phase;
 float x=coord.x+(.025+.14*t)*(sin(s)+.46*sin(2.31*s+phase));
 float r=x/(.16+.36*t);
 float gasColumn=exp(-r*r)*(1.-smoothstep(.18,1.,t))*smoothstep(.0,.12,t);
 gasColumn*=.72+.20*sin(s*2.+x*5.)+.08*sin(s*5.-x*8.);
 float alpha=gasColumn*gas.r;
 if(alpha<.003)discard;
 gl_FragColor=vec4(mix(gas,vec3(.46,.046,.009),t),alpha);
#include <colorspace_fragment>
}`
 });
 const wakes=new T.InstancedMesh(gpu?new T.ConeGeometry(1,1,10,1,true):new T.PlaneGeometry(),wakeMat,wakeMax);
 // Ensure pad warm-up compiles the same vertex attributes as breakup.
 wakes.setColorAt(0,new T.Color(0,0,0));
 wakes.name='V60_return_individual_fragment_wakes';wakes.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true}; /* root243-entry resident */wakes.count=0;wakes.visible=false;wakes.frustumCulled=false;wakes.renderOrder=7;fragmentRoot.add(wakes);
 const invPose=new T.Quaternion(),wakeAxis=new T.Vector3(),dummy=new T.Object3D(),rotation=new T.Matrix4(),shift=new T.Matrix4(),euler=new T.Euler(),color=new T.Color(),tail=new T.Vector3(),flow=new T.Vector3(0,1,0),debrisDir=new T.Vector3();
 let wasActive=false,built=false,_fragHeat=0,_debrisBound=false,activeCount=0,activeWakes=0,originalHidden=0,counts={},sourceTriangles=0,omittedInterior=0,maxTravel=0;
 const fineAge={value:0},fineHeat={value:0},fineEject={value:1} /* entry224 eject scale from live speedRel */,fineCount=mobile?4096:24576;
 /* deep-local-159 precompile audit: fine-debris ShaderMaterial and
  * Points exist from attach (pad-settle warmup compiles the program);
  * buildFine only fills geometry at breakup, never a new material. */
 let fine=null,fineMaterial=null;
 if(!gpu){
  fineMaterial=new T.ShaderMaterial({uniforms:{age:fineAge,heat:fineHeat,ejectScale:fineEject,shedding:{value:0}},transparent:true,depthWrite:false,blending:T.NormalBlending,vertexShader:'attribute vec3 eject,seedData;uniform float age,heat,ejectScale,shedding;varying float alive,temperature,grain;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){float dt=shedding>.5?fract(age+seedData.x):max(0.,age);alive=exp(-dt*(.22+seedData.z*.30));if(shedding>.5)alive*=1.-smoothstep(.5,1.,dt);temperature=heat*exp(-dt*(.8+seedData.z));grain=seedData.z;vec3 p=position+eject*ejectScale*(dt+dt*dt*.025);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(seedData.y*55./max(1.,-mv.z),.6,3.5)*step(.015,alive);\n#include <logdepthbuf_vertex>\n}',fragmentShader:'varying float alive,temperature,grain;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main(){\n#include <logdepthbuf_fragment>\nfloat a=max(0.,1.-length(gl_PointCoord-.5)*2.);if(a<.02||alive<.015)discard;vec3 cold=mix(vec3(.19,.17,.15),vec3(.52,.46,.36),grain);vec3 hot=mix(vec3(.91,.29,.035),vec3(1.,.78,.33),temperature);gl_FragColor=vec4(mix(cold,hot,temperature),a*alive*.67);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  const _fg=new T.BufferGeometry();
  _fg.setAttribute('position',new T.BufferAttribute(new Float32Array(3),3));
  _fg.setAttribute('eject',new T.BufferAttribute(new Float32Array(3),3));
  _fg.setAttribute('seedData',new T.BufferAttribute(new Float32Array(3),3));
  fine=new T.Points(_fg,fineMaterial);fine.name='V60_return_fine_debris';fine.frustumCulled=false;fine.renderOrder=8;fine.visible=false;fragmentRoot.add(fine);
 }
 function build(){
  if(built)return;built=true;updateWorldMatrix98(body,true,true);
  const sourceList=[];
  for(const a of [...restorable,...cabin]){
   const o=a.o;if(hiddenSet.has(o)||(!cabin.includes(a)&&!a.visible)||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)continue;
   if(/astronaut|parachute|solar|exhaust|flame|plume|educational_display|illustrative_volume|avionics_exhibit|display_ring/i.test(o.name))continue;
   const isCabin=cabin.includes(a),isShield=/heat.?shield|ablator|pica/i.test(o.name);
   // Use the original clipped exterior and actual cabin components. Do
   // not include crew figures or the already detached trunk.
   const clipped=cutMap.get(o)?.clipped;if(clipped?.hidden)continue;
   const geo=clipped?.geometry||o.geometry,matrix=body.matrixWorld.clone().invert().multiply(o.matrixWorld);
   if(!geo.boundingBox)geo.computeBoundingBox();
   const bb=geo.boundingBox.clone().applyMatrix4(matrix),size=bb.getSize(new T.Vector3()).length();
   if(!Number.isFinite(size)||size<.008||(!isShield&&!isCabin&&bb.max.y<y-.025))continue;
   const kind=isShield?'shield':isCabin?'interior':/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|ceramic|shell/i.test(o.name)?'shell':'hardware';
   const mode=isShield?'shield':kind==='shell'&&size>r*.65?'shell':isCabin&&size>r*1.15?'shell':'whole';
   sourceList.push({o,a,geo,matrix,size,kind,mode});
  }
  // Retain every exterior source mesh; bound only small cabin accessories.
  // Large cabin fixtures are prioritized over decorative screws.
  const interior=sourceList.filter(s=>s.kind==='interior').sort((a,b)=>b.size-a.size);
  const keep=new Set(interior.slice(0,mobile?64:180));omittedInterior=Math.max(0,interior.length-keep.size);
  for(const s of sourceList){
   if(s.kind==='interior'&&!keep.has(s))continue;
   const pieces=partitionGeometry(T,s.geo,s.matrix,frame,r,height,s.mode);
   if(!pieces.length)continue;sources.push(s);
   for(const piece of pieces){
    const id=fragments.length+1,material=Array.isArray(s.o.material)?s.o.material[piece.materialIndex]:s.o.material;if(!material){piece.geometry.dispose();continue;}
    const _fm=material.clone?material.clone():material;
    /* deep-local-159 same-program clone: Material.clone drops
     * onBeforeCompile/customProgramCacheKey and nulling emissiveMap
     * changed map slots — breakup first-compiled a new variant.
     * Preserve both; emissive is driven by intensity/colour only. */
    if(_fm!==material){_fm.onBeforeCompile=material.onBeforeCompile;_fm.customProgramCacheKey=material.customProgramCacheKey;}
    if(_fm.emissive){_fm.emissiveIntensity=1;} /* deep-local-111 normalize kind emissive */const mesh=new T.Mesh(piece.geometry,_fm); /* deep-local-110 fragment own material for emissive burning, source capsule untouched */mesh.name='V60_return_fragment_'+s.kind+'_'+id+'_'+s.o.name;mesh.userData.v60Finish=s.o.userData?.v60Finish||{kind:'structure',region:'dragon',cosmetic:true,entryResident:true}; /* root243-entry fragments are original exterior geometry, resident */
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.castShadow=s.kind!=='shield';mesh.receiveShadow=true;mesh.visible=false;
    mesh.userData.returnFragment={source:s.o.name,kind:s.kind,triangles:piece.triangles};fragmentRoot.add(mesh);
    const center=piece.center,radial=new T.Vector3(center.x-frame.x,0,center.z-frame.z);if(radial.lengthSq()<1e-8)radial.set(Math.cos(id),0,Math.sin(id));radial.normalize();
    /* entry224: no hash release schedule by kind. Every fragment
     * exists from the breakup condition; where it is comes from the
     * solver debris body's actual relative position in set(). */
    fragments.push({...piece,mesh,source:s,kind:s.kind,radial,seed:id,position:center.clone(),baseColor:_fm.color?.clone?.()||null});
    counts[s.kind]=(counts[s.kind]||0)+1;sourceTriangles+=piece.triangles;
   }
  }
 }

 // GPU point layer samples real fragment vertices as its origins. The
 // original large mesh pieces remain independent visible objects. The
 // point layer is an artistic fine-ceramic-dust approximation.
 let fineBuilt=false;
 function buildFine(){
  if(gpu||fineBuilt||!fragments.length)return;
  const selected=fragments.filter(f=>f.kind==='shield'||f.kind==='shell');if(!selected.length)return;fineBuilt=true;
  const p=new Float32Array(fineCount*3),v=new Float32Array(fineCount*3),a=new Float32Array(fineCount*3),vec=new T.Vector3();
  for(let i=0;i<fineCount;i++){
   const f=selected[Math.floor(hash(i+1,19)*selected.length)],attr=f.geometry.attributes.position,id=Math.min(attr.count-1,Math.floor(hash(i+1,20)*attr.count));
   vec.fromBufferAttribute(attr,id).applyMatrix4(f.source.matrix);p.set(vec.toArray(),i*3);
   const angle=hash(i+1,21)*Math.PI*2,spread=.12+hash(i+1,22)*1.2;
   v.set([(f.radial.x*.45+Math.cos(angle)*spread)*r,(.32+hash(i+1,23)*.70)*height,(f.radial.z*.45+Math.sin(angle)*spread)*r],i*3);
   a.set([0,.25+hash(i+1,25)*1.15,hash(i+1,26)],i*3); /* entry224 no per-particle release delay: dust exists from the breakup condition */
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('eject',new T.BufferAttribute(v,3));g.setAttribute('seedData',new T.BufferAttribute(a,3));
  // Uniform elapsed-time update: no per-particle JS work on each frame.
  /* deep-local-159: geometry only — material/Points from attach. */
  if(fine){const _old=fine.geometry;fine.geometry=g;_old?.dispose?.();}
 }

 function set(snapshot){
  /* Destroyed is destroyed: thermal/structural breakup and
   * high-speed impact all replace the intact capsule with its
   * original-geometry fragments — never an intact vehicle sitting
   * at the surface after a lethal arrival. */
  const active=!!snapshot,broken=snapshot?.failure==='thermal-breakup'||snapshot?.failure==='structural-breakup'||snapshot?.failure==='impact-destruction'||!!snapshot?.destroyed,age=broken?Math.max(0,snapshot.t-(snapshot.failedAt??snapshot.t)):0;
  /* root278 contact datum (report only; pose/gradient/trunk/
   * canopy untouched): producer may supply snapshot.contactDatum
   * (UniverseRealism.contactDatum) or datumRadiusM+rangeM.
   * altitudeM here is above the LOCAL datum (ellipsoid+DEM,
   * ocean 0) and must read ~0 at contact; a mean-radius
   * altitude at Baja/ocean/Kansas is off by +2.94/+7.14/
   * -0.94 km and buried the capsule in the patch frame. */
  set._contactDatum=!active?null:(snapshot.contactDatum?{...snapshot.contactDatum}
   :Number.isFinite(snapshot.datumRadiusM)&&Number.isFinite(snapshot.rangeM)?
    {datumRadiusM:snapshot.datumRadiusM,rangeM:snapshot.rangeM,
     altitudeM:snapshot.rangeM-snapshot.datumRadiusM,
     buriedM:Math.max(0,snapshot.datumRadiusM-snapshot.rangeM),
     terrainM:Number.isFinite(snapshot.terrainM)?snapshot.terrainM:null,
     kind:snapshot.surfaceClass?.kind||'unknown'}:null);
  if(draco)draco.group.visible=!broken;
  if(recovery){
   if(exhibit)exhibit.visible=false;
   recovery.update(broken?null:snapshot);
  }
  const loss=broken?1:active?clamp((.12-snapshot.shieldRemaining)/.12)*.60:0; /* entry224 loss from breakup/shield state, not a 3 s ramp */
  /* realism220 fault 2: trunk+solar stay on the flown capsule
   * through TEI/coast/deorbit until the physics jettison event
   * (snapshot.trunkJettisoned, guidance <130 km descending or
   * component failure). Only then are the attached trunk meshes
   * hidden/clipped at the shield plane, and the detached clone is
   * posed from the separated body's real relative position
   * (snapshot.separatedTrunk.relativeM, world metres) drifting
   * away — capsule pulls ahead, trunk falls behind/below — with a
   * slow tumble about its own centre. It hides only when the body
   * burned/impacted or is >2 km away (subpixel at chase framing:
   * fading by distance, not a switch at jettison). Snapshots
   * without the field (none in tree) read as attached: the real
   * vehicle carries its trunk until separation. */
  const trunkJettisoned=active&&snapshot.trunkJettisoned===true;
  if(active&&!broken){
   if(trunkJettisoned){for(const a of hidden)a.o.visible=false;for(const a of cut){if(!a.clipped)a.clipped=clipVisualGeometry(T,a.original,a.matrix,y-.008);if(a.clipped){a.o.geometry=a.clipped.geometry;if(a.clipped.hidden)a.o.visible=false;}}}
   else{for(const a of hidden)a.o.visible=a.visible;for(const a of cut){a.o.geometry=a.original;a.o.visible=a.visible;}}
   if(interfaceRim)interfaceRim.visible=trunkJettisoned; /* laneA241 rim only once the interface is open */
  }
  {const sep=active?snapshot.separatedTrunk:null;
   const rel=sep&&Array.isArray(sep.relativeM)?sep.relativeM:null;
   const disp=sep&&Array.isArray(sep.displacementM)?sep.displacementM:rel;
   const dist=rel?Math.hypot(rel[0],rel[1],rel[2]):null;
   const show=!!(trunkJettisoned&&!broken&&sep&&sep.phase==='falling'&&Number.isFinite(dist)&&dist<2000);
   detachedRoot.visible=show;
   if(show){
    for(const a of detachedMeshes)a.o.visible=a.visible;
    updateWorldMatrix98(body,true,false);
    _detM.extractRotation(body.matrixWorld);_detQ.setFromRotationMatrix(_detM).invert();
    const scale=Math.max(1e-6,_detS.setFromMatrixScale(body.matrixWorld).x);
    _detV.set(disp[0],disp[1],disp[2]).applyQuaternion(_detQ).divideScalar(scale); /*root261 clone starts at attached centre; displacement only*/
    /* root258 rotation is the physics state, not age x rate:
     * snapshot quaternion is the world-frame delta from the
     * attached orientation; conjugate into body-local frame
     * (R_body^-1 * q_world * R_body). Fallback keeps the old
     * tip-off only for snapshots without physics rotation. */
    if(Array.isArray(sep.quaternion)&&sep.quaternion.length===4&&
       sep.quaternion.every(Number.isFinite)){
     _detQ2.set(sep.quaternion[0],sep.quaternion[1],
      sep.quaternion[2],sep.quaternion[3]).normalize();
     _detQ3.copy(_detQ).invert();
     detachedRoot.quaternion.copy(_detQ)
      .multiply(_detQ2).multiply(_detQ3);
    }else detachedRoot.quaternion.setFromAxisAngle(_detAxis,Math.max(0,sep.ageS||0)*(root.UniverseEntryAero?.trunkTipOffRadS?.()??0.0908));
    detachedRoot.position.copy(_detV).add(detachedPivot)
     .sub(_detV.copy(detachedPivot).applyQuaternion(detachedRoot.quaternion));
   }
   _trunkReport={attached:active&&!trunkJettisoned,jettisoned:trunkJettisoned,
    separatedVisible:show,separatedDistM:dist,detachedMeshes:detachedMeshes.length,
    ageS:sep?.ageS??null,relativeM:rel?rel.slice():null,
    displacementM:disp?disp.slice():null,axisM:sep?.axisM?.slice()||null};} /*root261 direction self-debug*/
  if(!active&&wasActive){for(const a of [...restorable,...cabin])a.o.visible=a.visible;for(const a of cut)a.o.geometry=a.original;detachedRoot.visible=false;if(interfaceRim)interfaceRim.visible=false;}
  u.burn.value=clamp(snapshot?.stain||0);
  /*161 plasma from Sutton-Graves conditions + shield damage (snapshot
   * entryAero from guidance/dragon-return, else recomputed here from
   * density/speed/flux); identical failed-orbit vs Return, glow dies
   * as flux dies. Aggregate snapshot.glow is only the fallback. */
  const _ea=snapshot?.entryAero||(snapshot&&root.UniverseEntryAero?
   root.UniverseEntryAero.entryState({densityKgM3:snapshot.densityKgM3,
    speedMps:snapshot.speedRel,heatWm2:snapshot.heatWm2,qPa:snapshot.qPa,
    altitudeM:snapshot.altitude,aoaDeg:snapshot.aoaDeg??12,orientation:snapshot.orientation||'shield',
    shieldRemaining:snapshot.shieldRemaining}):null);
  /* entry224: plasma/enthalpy are the flux/speed condition target
   * directly — no wall-clock slew timeline (glowSlew removed).
   * Gradual because flux is gradual; entry223 frame sampling bounds
   * solver jumps between painted frames. Inactive/reset clears
   * instantly so no fire can ride back to the pad. */
  const _now=(typeof performance!=='undefined'?performance.now():Date.now());const _dt=active&&snapshot.t!==set._paintedTime?Math.min(.08,Math.max(0,(_now-(set._lastMs??_now))/1000)):0;
  set._lastMs=_now;set._paintedTime=snapshot?.t;
  const _glowTarget=_ea?clamp(_ea.shockGlow):clamp(snapshot?.glow||0);
  u.glow.value=!active?0:_glowTarget; /* entry223 plasma from heating conditions directly; gradual because flux is, frame sampling bounds solver jumps */
  set._glowTarget=_glowTarget;
  /* Enthalpy whitening likewise direct from speed condition. */
  const _enthTarget=clamp(_ea?_ea.enthalpy:((snapshot?.speedRel||0)-7000)/4500);
  u.enthalpy.value=!active?0:_enthTarget;
  set._entryAero=_ea;
  flowState.value.set(_ea?.shieldDamage||0,clamp((_ea?.wakeLengthM||0)/33),
   .29*Math.sin((_ea?.aoaDeg||0)*Math.PI/180));
  /* entry226 fault 2: stretch the plasma volume (only the plasma
   * mesh, about the shield plane at group origin — halo/ablation/
   * capsule untouched) so the rendered tail tracks the physics
   * wakeLengthM instead of a geometry-fixed ~2.87*height. Clamp
   * .35..2.2: below, glow is faint anyway; above, the damaged-
   * shield wake (~50 m) would swallow the chase framing. The
   * shader uniform slows axial decay to match. No wake field
   * (cold/reset) returns to authored scale 1. */
  {const _wl=active&&Number.isFinite(_ea?.wakeLengthM)?_ea.wakeLengthM:2.87*height;
   wakeLengthU.value=Math.max(1,_wl);
   _wakeScaleY=clamp(_wl/(2.87*height),.35,2.2);
   plasma.scale.y=_wakeScaleY;}
  // The source shield is replaced by geometric segments at failure.
  // Do not discard the detached tile geometry in its material shader.
  u.loss.value=broken?0:loss;u.mode.value=active?1:0;
  if(gpu){for(const a of entries)a.m.color.copy(a.base).lerp(a.target,u.burn.value*(a.isShield?.45:.30));plasmaMat.opacity=1-Math.exp(-u.glow.value*u.glow.value*1.6);}
  /* visual229c entry225 fault3: turbulence phase from FLOW time, not
   * wall clock. Advance = sim dt (snapshot.t delta) x speed factor
   * (speedRel/7900, entry reference) x (2+6glow), capped .5/painted
   * frame so warp churns fast instead of crawling or strobing;
   * at 1x/7.9km/s it equals the old wall rate. No sim t (cold
   * harness) falls back to wall _dt. Pure condition, no timeline. */
  {const _simDt=active&&Number.isFinite(snapshot?.t)&&Number.isFinite(set._flowT)?snapshot.t-set._flowT:NaN;
   if(active&&Number.isFinite(snapshot?.t))set._flowT=snapshot.t;
   const _flowDt=Number.isFinite(_simDt)&&_simDt>=0?Math.min(_simDt*Math.min(1.6,Math.max(.15,(snapshot?.speedRel||7900)/7900)),.5/(2+6*u.glow.value)):_dt;
   set._flow={simDt:Number.isFinite(_simDt)?_simDt:null,advance:_flowDt*(2+6*u.glow.value),clock:clock.value};
   if(active&&(broken||u.glow.value>.01)){clock.value+=set._flow.advance;set._flow.clock=clock.value;}}
  const quality=root.UniverseRuntime?.quality()?.name;volumeQuality.value=Math.min(quality==='low'?20:quality==='balanced'?32:48,root.UniverseRuntime?.constrained?24:48);
  const phys=snapshot?.debris?.fragments?.length?snapshot.debris.fragments:null;let fragHeat=0;
  if(broken&&phys)for(const pf of phys)fragHeat=Math.max(fragHeat,pf.phase==='falling'?clamp(pf.glow||0):wakeStrength(clamp(pf.glow||0),age,1));
  _fragHeat=fragHeat;_debrisBound=!!phys;const heatLight=broken?Math.max(fragHeat,wakeStrength(u.glow.value,age,1)):u.glow.value;
  group.visible=active&&(u.glow.value>.01||broken);plasma.visible=active&&!broken&&u.glow.value>.01;
  /*197earth entry/chute night: plasma light at peak heat, faint
   * blue-grey earthshine/moonlight fill otherwise so capsule and
   * canopy read against black space (disclosed fill, return only). */
  if(active){const _hl=heatLight>.01?heatLight*heatLight*110*(broken?.65:1):0;
   /*198fire: one existing point light, two jobs by heat. Peak entry:
    * orange plasma light at shield. Cold/chute: same light rises
    * between capsule and canopy as disclosed earthshine fill (60 cd:
    * ~2.4 at capsule top, ~1.2 at canopy) so white/orange canopy and
    * capsule read at night; no new light/program. */
   /* entry226 fault 8 + root307: disclosed fill is real
    * moonlight only (moonFill307: illum x sin(Moon alt) x
    * night, exactly 0 Moon-down/new/daylight; snapshot Moon
    * fields, standalone producer fallback __splashLight303
    * like recovery). The old (1-daylight) term was a blanket
    * night floor. Caps 60 chute / 26 contact at level .85. */
   const _mf=moonFill307(snapshot,root.__splashLight303||null);
   set._fill={intensity:_mf.fill,daylight:_mf.daylight,contact:_mf.contact,
    moonlightLevel:_mf.level};
   light.intensity=Math.max(_hl,_mf.fill);
   light.color.setHex(heatLight>.08?0xff6420:0x9fc0e0);
   const _k=Math.min(1,heatLight*3);
   /* root307: census freeze reparents this light to the rig
    * (worldRoot); writing body-local coords there parked the
    * fill at the pad (diag: [14,65,0] at splash 619 km away).
    * Write the desired body point in the light's actual parent
    * frame; livePosition census name keeps sync off it. */
   _lightPos307.set(frame.x,frame.y+(-.15*_k+1.9*(1-_k))*height,frame.z);
   if(light.parent&&light.parent!==body){
    localToWorld98(body,_lightPos307);
    worldToLocal98(light.parent,_lightPos307);}
   light.position.copy(_lightPos307);
  }else light.intensity=0;
  fragmentRoot.visible=!!broken;wakes.visible=false;wakes.count=0;activeCount=0;activeWakes=0;originalHidden=0;maxTravel=0;
  if(broken){
   build();if(!gpu&&!fineBuilt)buildFine();
   for(const a of [...restorable,...cabin]){a.o.visible=false;originalHidden++;}
   getWorldQuaternion98(body,invPose).invert();
   for(const f of fragments){
    const pf=phys?phys[f.seed%phys.length]:null;
    if(pf&&pf.phase==='burned'){f.mesh.visible=false;continue;}
    const dt=pf&&pf.phase==='impact'?Math.min(age,30):age,id=f.seed;
    f.position.copy(f.center);
    if(pf?.positionM&&snapshot.position){
     debrisDir.set(pf.positionM[0]-snapshot.position[0],pf.positionM[1]-snapshot.position[1],
      pf.positionM[2]-snapshot.position[2]);
     f.position.add(debrisDir.applyQuaternion(invPose));
    }else{
     // An impact without airborne solver fragments scatters locally.
     const speed=Math.min(20,(snapshot.contactSpeedMps??snapshot.speedRel??0)*.21);
     const rise=speed*(.3+hash(id,2)*.5),airTime=Math.min(dt,2*rise/9.81);
     f.position.addScaledVector(f.radial,airTime*speed*(.27+hash(id,1)*.45));
     f.position.y+=rise*airTime-4.905*airTime*airTime;
    }
    const lag=f.position.y-f.center.y,spread=Math.hypot(f.position.x-f.center.x,f.position.z-f.center.z);
    const tumble=Math.hypot(spread,lag)/Math.max(.05,f.size);
    euler.set(tumble,tumble*.63,tumble*.41);
    rotation.makeRotationFromEuler(euler);
    f.mesh.matrix.makeTranslation(f.position.x,f.position.y,f.position.z).multiply(rotation).multiply(shift.makeTranslation(-f.center.x,-f.center.y,-f.center.z)).multiply(f.source.matrix);
    f.mesh.matrixWorldNeedsUpdate=true;f.mesh.visible=true;maxTravel=Math.max(maxTravel,f.position.distanceTo(f.center));if(tumble>.0001)activeCount++;
    const heat=pf?.phase==='impact'?wakeStrength(clamp(pf.glow||0),dt,f.size):pf?clamp(pf.glow||0):wakeStrength(u.glow.value,dt,f.size);
    const _ke=fragmentEmissive(f.kind,heat,dt);if(f.mesh.material?.emissive)f.mesh.material.emissive.setRGB(_ke[0],_ke[1],_ke[2]);else if(f.mesh.material?.color&&f.baseColor)f.mesh.material.color.copy(f.baseColor).lerp(color.setRGB(1,.35,.05),heat*heat*.8); /* deep-local-111 kind emissive */
    if(tumble*f.size>.015&&heat>.025&&activeWakes<wakeMax&&f.size>.035){
     const w=Math.min(r*.21,Math.max(.014,f.size*.17)),length=Math.min(height*1.3,Math.max(w*2.2,f.size*(.7+heat*3.3)));
     if(pf?.velocityMps)wakeAxis.fromArray(pf.velocityMps).negate().normalize().applyQuaternion(invPose);
     if(!pf?.velocityMps||wakeAxis.lengthSq()<.001)wakeAxis.copy(flow);
     tail.copy(f.position).addScaledVector(wakeAxis,length*.5);
     dummy.position.copy(tail);dummy.quaternion.setFromUnitVectors(flow,wakeAxis);dummy.scale.set(w*Math.sqrt(heat),length,w*Math.sqrt(heat));dummy.updateMatrix();
     wakes.setMatrixAt(activeWakes,dummy.matrix);color.setRGB(Math.sqrt(heat),heat*.47,heat*heat*.22);wakes.setColorAt(activeWakes,color);activeWakes++;
    }
   }
   wakes.count=activeWakes;wakes.visible=activeWakes>0;wakes.instanceMatrix.needsUpdate=true;if(wakes.instanceColor)wakes.instanceColor.needsUpdate=true;
  }else if(built){for(const f of fragments)f.mesh.visible=false;}
  fineAge.value=age;fineHeat.value=broken?Math.max(u.glow.value,fragHeat):u.glow.value;fineEject.value=clamp((snapshot?.speedRel||0)/3000,.15,1.5); /* entry224 dust ejection from flow speed condition */
  /*161 ablation particles while intact: rate from excess flux over
   * pyrolysis; draw count scales with particleRate, zero rate = none. */
  const _abl=set._entryAero?.particleRate||0;
  if(ablation){ablation.visible=!broken&&_abl>0;
   if(ablation.visible){ablation.geometry.setDrawRange(0,
    Math.max(1,Math.min(ablationCount,Math.round(_abl*u.glow.value))));
    ablation.material.uniforms.age.value=clock.value*.38;
    ablation.material.uniforms.heat.value=u.glow.value;}}
  if(fine)fine.visible=!!broken&&age>.1;
  wasActive=active;return report();
 }
 /*161 intact ablation Points: shield-disc origins, same fine-debris
  * program family, created at attach for pad-settle precompile. */
 let ablation=null;const ablationCount=mobile?1024:4096;
 if(!gpu&&fineMaterial){
  const _ap=new Float32Array(ablationCount*3),_av=new Float32Array(ablationCount*3),_as=new Float32Array(ablationCount*3);
  for(let i=0;i<ablationCount;i++){const a=hash(i+1,31)*Math.PI*2,rr=(.96+.15*hash(i+1,32))*r;
   _ap.set([Math.cos(a)*rr,-.06*height,Math.sin(a)*rr],i*3);
   _av.set([Math.cos(a)*r*.35,(1.6+hash(i+1,33)*2.3)*height,Math.sin(a)*r*.35],i*3);
   _as.set([hash(i+1,34)*2.4,.25+hash(i+1,35)*1.15,hash(i+1,36)],i*3);}
  const _ag=new T.BufferGeometry();
  _ag.setAttribute('position',new T.BufferAttribute(_ap,3));
  _ag.setAttribute('eject',new T.BufferAttribute(_av,3));
  _ag.setAttribute('seedData',new T.BufferAttribute(_as,3));
  const _am=fineMaterial.clone();_am.uniforms={age:{value:0},heat:{value:0},ejectScale:{value:1},shedding:{value:1}};
  _am.customProgramCacheKey=fineMaterial.customProgramCacheKey;
  ablation=new T.Points(_ag,_am);ablation.name='V60_return_ablation_particles';
  ablation.frustumCulled=false;ablation.renderOrder=8;ablation.visible=false;
  group.add(ablation);
 }
 const report=()=>({recovery:recovery?.report(),entryAero:set._entryAero||null,ablationVisible:!!ablation?.visible,surfaceMeshes:entries.length,clippedMeshes:cut.filter(a=>a.clipped&&a.clipped.geometry!==a.original).length,hiddenTrunkMeshes:hidden.length,trunk:{..._trunkReport},plasmaVisible:plasma.visible&&group.visible,plasmaLightIntensity:light.intensity,fire198:{haloOpacity:0,haloScale:0,lightDistance:light.distance,lightY:light.position.y},plasmaWake:{lengthM:wakeLengthU.value,scaleY:_wakeScaleY},fillLight:set._fill||{intensity:0,daylight:0,contact:false},contactDatum:set._contactDatum||null,flowClock:set._flow||null,fragmentHeat:_fragHeat,debrisBound:_debrisBound,fragmentCount:fragmentRoot.visible?fragments.length:0,detachedFragments:activeCount,fragmentKinds:fragmentRoot.visible?{...counts}:{},sourceTriangles:fragmentRoot.visible?sourceTriangles:0,originalHidden,wakeCount:activeWakes,fineDebrisCount:fine?.visible?fineCount:0,maxTravel,omittedInterior,plasmaModel:gpu?'thermal opacity fallback':'ray-integrated turbulent plasma volume',plasmaSamples:gpu?0:volumeQuality.value,shader:gpu?'uniform color fallback':'spatial weathering',stain:u.burn.value,glow:u.glow.value,loss:u.loss.value});
 const draco=root.UniverseDraco?.attach(T,section);
 /* deep-local-159 pad-settle warmup set: plasma volume/shell, wakes,
  * fine debris and every return-weathering clone mesh. */
 const precompileObjects=[plasma,...(recovery?.objects||[]),wakes,...(fine?[fine]:[]),...(ablation?[ablation]:[]),...entries.map(e=>e.o),...detachedMeshes.map(a=>a.o),...(interfaceRim?[interfaceRim,detachedRim]:[])]; /*161 + realism220 trunk materials compile at pad settle, not first TEI frame; laneA241 rim too */
 return {set,report,section,body,draco,capsuleCenter,precompileObjects,detachedRoot,glowValue:()=>u.glow.value,reset:()=>set(null)};
}
const KIND_HEAT={shield:[1.25,.36,.05],shell:[1.05,.25,.03],hardware:[.80,.15,.02],interior:[.65,.11,.015]};
function fragmentEmissive(kind,heat,dt){const exposure=1; /* entry224 breakup exposes every kind at once; heat itself is the live condition, no exposure timeline */const k=KIND_HEAT[kind]||KIND_HEAT.hardware,s=clamp(heat)**2*exposure;return [k[0]*s,k[1]*s,k[2]*s];}
root.UniverseReturnVisual={attach,clipVisualGeometry,partitionGeometry,wakeStrength,fragmentEmissive,walkStats98,moonFill307};
})(typeof window!=='undefined'?window:globalThis);