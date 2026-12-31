/* Exact draw batching: original live objects remain authoritative.
 * Only the opaque, identical-geometry/material draw path is substituted,
 * and only during a surface render. Never changes source geometry or poses.
 */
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
function key(o){
 return [o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join('|');
}
// A GLB may export the same vertex/index data into separate BufferGeometry
// objects. Use a cheap sampled bucket, then prove byte equality before sharing.
// Interleaved/custom layouts retain the identity-only path.
function streams(g){
 const entries=Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b));
 if(g.index)entries.push(['@index',g.index]);
 /*195b CPU-released geometry: array emptied after GPU upload,
  * count preserved. Fingerprint/exact-proof must not read the
  * empty array (two released geometries would prove "equal");
  * identity-only path keeps same-geometry Heavy sharing. */
 if(entries.some(([,a])=>!a.array||!ArrayBuffer.isView(a.array)||a.array.length!==a.count*a.itemSize||a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||a.isGLBufferAttribute||a.isFloat16BufferAttribute))return null;
 return entries;
}
/* perf229: scan() signed every candidate mesh; thousands share one
 * geometry (Heavy cores, repeated hardware) and streams() sorts
 * attribute entries per mesh — scan was a 100+ ms hitch on the
 * vehicle-switch frame. Cache per geometry, validated by index/
 * attribute identity+version exactly like revision() below: a
 * swapped or version-bumped stream re-signs, identical geometry
 * signs once. Sampled values are read at sign time; in-place data
 * edits without a version bump were already invisible to the
 * sampled signature's contract (exactGeometry still proves bytes
 * before any cross-geometry sharing). */
const _sigCache229=new WeakMap();
function signature(g){
 const hit=_sigCache229.get(g);
 if(hit){
  if(hit.index!==g.index||hit.indexVersion!==(g.index?g.index.version:0))return signatureFresh229(g);
  let n=0;for(const k in g.attributes){n++;const e=hit.byName[k];
   if(!e||e.attr!==g.attributes[k]||e.version!==g.attributes[k].version)return signatureFresh229(g);}
  if(n!==hit.count)return signatureFresh229(g);
  return hit.sig;
 }
 return signatureFresh229(g);
}
function signatureFresh229(g){
 const a=streams(g);
 const sig=!a?'identity:'+g.uuid:a.map(([name,v])=>{const data=v.array,n=data.length;return [name,v.itemSize,v.normalized,v.gpuType,data.constructor.name,n,data[0],data[Math.floor(n/3)],data[Math.floor(n*2/3)],data[n-1]].join(':');}).join('|');
 const byName={};let count=0;
 for(const k in g.attributes){byName[k]={attr:g.attributes[k],version:g.attributes[k].version};count++;}
 _sigCache229.set(g,{index:g.index,indexVersion:g.index?g.index.version:0,byName,count,sig});
 return sig;
}
function exactGeometry(a,b){
 if(a===b)return true;
 const x=streams(a),y=streams(b);if(!x||!y||x.length!==y.length)return false;
 for(let i=0;i<x.length;i++){
  const [k,p]=x[i],[l,q]=y[i];
  if(k!==l||p.itemSize!==q.itemSize||p.normalized!==q.normalized||p.gpuType!==q.gpuType||p.array.constructor!==q.array.constructor||p.array.byteLength!==q.array.byteLength)return false;
  const u=new Uint8Array(p.array.buffer,p.array.byteOffset,p.array.byteLength),v=new Uint8Array(q.array.buffer,q.array.byteOffset,q.array.byteLength);
  for(let j=0;j<u.length;j++)if(u[j]!==v[j])return false;
 }
 return true;
}
// The hardware family string is originalMaterialUuid:kind:geometryUuid
// (universe-vehicle-detail.js). The geometry component only records
// which geometry the shared finish was authored against; batching may
// widen across geometries when exactGeometry proves byte equality
// (identical attributes, bounds and shader-finish uniforms), so the
// batch key uses material+kind and lets the exact proof protect it.
// Per-instance colour/roughness still ride the hardwareFinish stream.
/* Polish5: prepare() runs per frame and called hardwareFamily()
   (string split) and candidate() (ancestor walk + regex +
   batchEligible's Object.keys) for every batched item, plus
   revision() (Object.entries + sort + map/join) per group — pure
   submitMs CPU on desktop, where batching is the live path.
   Family parsing is cached per material and validated against the
   raw authored string, so a post-scan kind change still rejects
   (pinned by test). */
const familyCache=new WeakMap();
function hardwareFamily(o){
 const family=o.material.userData?.v60Hardware;
 if(!family)return null;
 const hit=familyCache.get(o.material);
 if(hit&&hit.raw===family)return hit.parsed;
 const parts=String(family).split(':');
 const parsed=parts.length>=2?parts[0]+':'+parts[1]:family;
 familyCache.set(o.material,{raw:family,parsed});
 return parsed;
}
const _excludedName229=/exhaust|flame|plume|smoke|water|deluge|cutaway|section|cabin|seat|console|window|hatch/i;
function candidate(o,chainCache229){
 if(!root.LunxModel?.batchEligible(o)||o.isInstancedMesh||o.material.wireframe||o.material.vertexColors&&o.geometry.attributes.color?.itemSize===4)return false;
 // Any special visual ownership stays on the original draw path.
 // perf229: scan passes a per-scan memo — siblings share the whole
 // ancestor chain, so the regex walk runs once per unique ancestor
 // instead of once per candidate mesh. Scan-local only: a rename/
 // reparent after scan is rechecked by prepare()'s dynamic rules.
 if(chainCache229){
  const chain=[];let p=o,_pd=0,result=false;
  while(p&&_pd++<512){
   const hit=chainCache229.get(p);
   if(hit!==undefined){result=hit;break;}
   chain.push(p);
   if(_excludedName229.test(p.name||'')){result=true;break;}
   p=p.parent;
  }
  for(const n of chain)chainCache229.set(n,result);
  return !result;
 }
 let p=o,_pd=0;while(p&&_pd++<512){if(_excludedName229.test(p.name||''))return false;p=p.parent;} /* deep-local-98 parent cycle */
 return true;
}
// Each variant shares the authored vertex streams. A compact fourth
// component keeps the source roughness alongside its linear RGB colour.
function hardwareProxy(T,source,capacity){
 const geometry=new T.BufferGeometry();
 geometry.setIndex(source.geometry.index);
 for(const [name,a] of Object.entries(source.geometry.attributes))geometry.setAttribute(name,a);
 const finish=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4);
 finish.setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('hardwareFinish',finish);
 const material=source.material.clone();
 material.color.setScalar(1);
 const tsl=root.UniverseGPU?.tsl;
 if(tsl){
  const values=tsl.attribute('hardwareFinish','vec4');
  const node=new T.MeshStandardNodeMaterial();
  node.copy(material);
  node.colorNode=material.map?tsl.texture(material.map).mul(values.rgb):values.rgb;
  node.roughnessNode=values.a;
  return {material:node,geometry,finish};
 }
 const compile=source.material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.vertexShader='attribute vec4 hardwareFinish;\nvarying vec4 vHardware;\n'+
   shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHardware=hardwareFinish;');
  shader.fragmentShader='varying vec4 vHardware;\n'+shader.fragmentShader
   .replace('#include <map_fragment>','diffuseColor.rgb*=vHardware.rgb;\n#include <map_fragment>')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vHardware.a;');
 };
 material.customProgramCacheKey=()=>source.material.customProgramCacheKey()+'-hardware';
 return {geometry,material,finish};
}
function create(T,scene,model,extraRoots){
 /* extraRoots: Falcon Heavy side cores — clones sharing the centre
  * booster's geometry/materials, batched with it so three cores do
  * not triple the draw calls. Identical parts group across cores. */
 const groups=[],hidden=[],matrix=new T.Matrix4(),inverse=new T.Matrix4();
 /* perf229: prepare() re-propagated the WHOLE model+extraRoots
  * matrix tree every frame (updateWorldMatrix98(model,true,true))
  * although batching reads only group items' matrixWorld. The
  * unique ancestor+item nodes are collected at scan, depth-sorted
  * parent-before-child, and only those update per frame. A
  * reparented item (separation) is detected by parent identity
  * and falls back to the full propagation + rebuild that frame. */
 let matrixNodes229=[],itemParents229=new Map();
 let stats={groups:0,eligible:0,active:0,instances:0,savedDraws:0,candidates:0,exactDuplicateGeometries:0,assemblyRoots:0},prepared=false;
 const ids=new WeakMap();let serial=0;
 function token(a){if(!ids.has(a))ids.set(a,++serial);return ids.get(a);}
 /* Revision string cached per geometry: recomputed only when an
    attribute/index identity or version actually changes (cold
    restore swaps identities; in-place edits bump version). The
    validation walk is identity compares, no entries/sort/strings
    on the unchanged path. */
 const revisionCache=new WeakMap();
 function revision(g){
  const hit=revisionCache.get(g);
  if(hit){
   if(hit.index!==g.index||hit.indexVersion!==(g.index?g.index.version:0))return recomputeRevision(g);
   const attrs=g.attributes;let n=0;
   for(const k in attrs){n++;const e=hit.byName[k];if(!e||e.attr!==attrs[k]||e.array!==attrs[k].array||e.version!==attrs[k].version)return recomputeRevision(g);}
   if(n!==hit.count)return recomputeRevision(g);
   return hit.rev;
  }
  return recomputeRevision(g);
 }
 function recomputeRevision(g){
  const a=streams(g);
  const rev=a?a.map(([k,v])=>[k,token(v),token(v.array),v.version,v.itemSize,v.normalized,v.gpuType].join(':')).join('|'):null;
  const byName={};let count=0;
  for(const k in g.attributes){byName[k]={attr:g.attributes[k],array:g.attributes[k].array,version:g.attributes[k].version};count++;}
  revisionCache.set(g,{index:g.index,indexVersion:g.index?g.index.version:0,byName,count,rev});
  return rev;
 }
 let frustumScratch=null,projScratch=null; // lazy: shadow path never builds a frustum
 function visible(o){let vis=true;ancestors98(o,function(p){if(!p.visible){vis=false;return false;}});return vis;} /* deep-local-98 */
 function scan(){
  const map=new Map();
  const roots=[];
  for(const name of ['V26_Booster_visual_ROOT','V26_Upper_stack_visual_ROOT']){
   const part=find98(model,name);
   if(part){stats.assemblyRoots++;roots.push(part);}
  }
  for(const part of extraRoots||[])if(part){stats.assemblyRoots++;roots.push(part);}
  const chainCache229=new Map();
  for(const part of roots){
   walk98(part,o=>{
    if(!candidate(o,chainCache229))return;stats.candidates++;
    const family=hardwareFamily(o);
    const k=[signature(o.geometry),family||o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join('|');
    if(!map.has(k))map.set(k,[]);
    const sets=map.get(k);let group=sets.find(s=>exactGeometry(s[0].geometry,o.geometry));
    if(!group){group=[];sets.push(group);}
    else if(group[0].geometry!==o.geometry)stats.exactDuplicateGeometries++;
    group.push(o);
   });
  }
  let capacity=0;
  for(const items of [...map.values()].flat().sort((a,b)=>b.length-a.length)){
   if(items.length<3||capacity+items.length>10000)continue;
   const o=items[0];
   const family=hardwareFamily(o);
   const proxy=family?hardwareProxy(T,o,items.length):null;
   const mesh=new T.InstancedMesh(proxy?.geometry||o.geometry,proxy?.material||o.material,items.length);
   mesh.name='Live identical vehicle draw batch';mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;mesh.renderOrder=o.renderOrder;mesh.layers.mask=o.layers.mask;
   // Off-screen shadow casters must be preserved; the active set is
   // intentionally not frustum-filtered when shadows are enabled.
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.matrix.identity();
   mesh.instanceMatrix.setUsage?.(T.DynamicDrawUsage);
   groups.push({items,mesh,proxy,family,source:o.geometry,used:[],sourceRevision:revision(o.geometry),pairs:new Map()});capacity+=items.length;
  }
  stats.groups=groups.length;stats.eligible=capacity;
  rebuildMatrixNodes229();
 }
 function rebuildMatrixNodes229(){
  const depth=new Map(),nodes=new Set();itemParents229=new Map();
  const depthOf=n=>{let d=depth.get(n);if(d!==undefined)return d;
   const chain=[];let p=n,_pd=0;
   while(p&&_pd++<512&&depth.get(p)===undefined){chain.push(p);p=p.parent;}
   let base=p?depth.get(p)+1:0;
   for(let i=chain.length-1;i>=0;i--)depth.set(chain[i],base++);
   return depth.get(n);};
  for(const g of groups)for(const o of g.items){
   itemParents229.set(o,o.parent||null);
   let p=o,_pd=0;while(p&&_pd++<512){if(nodes.has(p))break;nodes.add(p);p=p.parent;}
  }
  matrixNodes229=[...nodes].sort((a,b)=>depthOf(a)-depthOf(b));
  stats.matrixNodes=matrixNodes229.length;
 }
 function restore(){
  for(const o of hidden)o.visible=true;hidden.length=0;
  for(const {mesh} of groups)if(mesh.parent)mesh.removeFromParent();
  prepared=false;
 }
 function prepare(camera,shadows){
  restore();stats.active=stats.instances=stats.savedDraws=0;stats.rejected={hidden:0,layer:0,material:0,unavailable:0,changed:0,ineligible:0,flags:0,frustum:0,transform:0,shear:0,smallGroup:0};
  if(!camera)return;
  prepared=true;
  try{
   // The application already updates live vehicle poses. Propagate
   // matrices once before gathering the current instance transforms.
   let reparented229=false;
   for(const g of groups){for(const o of g.items)if(itemParents229.get(o)!==(o.parent||null)){reparented229=true;break;}if(reparented229)break;}
   if(reparented229){updateWorldMatrix98(model,true,true);for(const r of extraRoots||[])updateWorldMatrix98(r,true,true);rebuildMatrixNodes229();}
   /* root264: matrixNodes229 is every ancestor of every eligible
    * item (12,998 nodes at the Heavy pad, mostly cabin/Merlin/
    * detail the scene LOD has hidden). Updating all of them every
    * frame cost more CPU than the draws batching saved on the
    * constrained profile. Only candidate items that pass the
    * non-matrix checks below get their ancestor chain updated,
    * deduped per prepare; hidden items keep stale matrices until
    * the frame they become visible, when their chain updates. */
   const updated264=new Set();stats.matrixUpdated264=0;
   const updateChain264=o=>{const chain=[];let p=o,_pd=0;
    while(p&&_pd++<512&&!updated264.has(p)){chain.push(p);p=p.parent;}
    for(let i=chain.length-1;i>=0;i--){_worldMatrixNode98(chain[i]);updated264.add(chain[i]);stats.matrixUpdated264++;}};
   updateWorldMatrix98(scene,true,false);
   updateMatrixWorld98(camera);
   inverse.copy(scene.matrixWorld).invert();
   const ie=inverse.elements;
   const inverseIdentity229=ie[0]===1&&ie[5]===1&&ie[10]===1&&ie[15]===1&&ie[1]===0&&ie[2]===0&&ie[3]===0&&ie[4]===0&&ie[6]===0&&ie[7]===0&&ie[8]===0&&ie[9]===0&&ie[11]===0&&ie[12]===0&&ie[13]===0&&ie[14]===0;
   /* perf229: ancestor visibility memoised per prepare — items
    * share parents, the old visible() walked the full chain with
    * a callback per item per frame. */
   const visCache229=new Map(),matElig229=new Map(),geoElig229=new Map();
   const visible229=o=>{
    if(o.visible===false)return false;
    const par=o.parent;if(!par)return true;
    const hit=visCache229.get(par);if(hit!==undefined)return hit;
    const chain=[];let p=par,_pd=0,result=true;
    while(p&&_pd++<512){const h=visCache229.get(p);if(h!==undefined){result=h;break;}
     chain.push(p);if(p.visible===false){result=false;break;}p=p.parent;}
    for(const n of chain)visCache229.set(n,result);return result;};
   if(!shadows&&!frustumScratch){frustumScratch=new T.Frustum();projScratch=new T.Matrix4();}
   const frustum=!shadows?frustumScratch.setFromProjectionMatrix(projScratch.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem):null;
   for(const group of groups){
    const {items,mesh,pairs,proxy,family,source,used}=group;
    if(proxy){
     // Streaming may replace attributes during a cold restore.
     if(mesh.geometry.index!==source.index)mesh.geometry.setIndex(source.index);
     for(const name in source.attributes)if(mesh.geometry.attributes[name]!==source.attributes[name])mesh.geometry.setAttribute(name,source.attributes[name]);
    }
    const sourceRevision=revision(source);
    if(group.sourceRevision!==sourceRevision){group.sourceRevision=sourceRevision;pairs.clear();}
    const reject=stats.rejected;
    let count=0;used.length=0;
    const cand264=[];
    for(const o of items){
     if(!visible229(o)){reject.hidden++;continue;}
     if(!o.layers.test(camera.layers)){reject.layer++;continue;}
     if(proxy?hardwareFamily(o)!==family:o.material!==mesh.material){reject.material++;continue;}
     if(!o.geometry.attributes.position?.array||o.geometry.index&&!o.geometry.index.array||!mesh.geometry.attributes.position?.array||mesh.geometry.index&&!mesh.geometry.index.array){reject.unavailable++;continue;}
     /* Dynamic eligibility only (Polish5): scan() already proved
        candidate() — name/ancestor ownership, mesh kind, morphs,
        onBeforeRender. Those cannot change without reparenting or
        renaming flight hardware mid-flight. What CAN change under
        a live batch is rechecked here every frame: material
        transparency/transmission (governor gate), wireframe,
        children appearing, custom depth materials, and a geometry
        swap to a partial draw range / multi-group layout (the
        exact-geometry proof below covers byte changes). */
     const om=o.material,og=o.geometry;
     /* perf229: material/geometry eligibility memoised per prepare
      * (shared across the group's items; rechecked next frame, so
      * a governor transparency flip still lands within one frame).
      * Object-local terms stay per item. */
     let matOk229=om?matElig229.get(om):false;
     if(matOk229===undefined){matOk229=!Array.isArray(om)&&!om.transparent&&!(om.transmission>0)&&!(om.alphaTest>0)&&!om.isShaderMaterial&&!om.isRawShaderMaterial&&!om.wireframe;matElig229.set(om,matOk229);}
     let geoOk229=geoElig229.get(og);
     if(geoOk229===undefined){geoOk229=!(og.groups?.length>1)&&!(og.drawRange&&(og.drawRange.start!==0||og.drawRange.count<(og.index?.count??og.attributes.position?.count??0)));geoElig229.set(og,geoOk229);}
     if(!matOk229||!geoOk229||o.children?.length||o.morphTargetInfluences||o.customDepthMaterial||o.customDistanceMaterial){reject.ineligible++;continue;}
     if(o.geometry!==source){
      const current=revision(o.geometry);
      if(!sourceRevision||!current){reject.changed++;continue;}
      // Recheck actual bytes once per changed buffer revision. Restored
      // cache arrays have new identities even when their content is exact.
      let proof=pairs.get(o);
      // Compare against the source geometry, not the proxy geometry
      // (which carries the extra hardwareFinish stream).
      if(!proof||proof.revision!==current){proof={revision:current,equal:exactGeometry(source,o.geometry)};pairs.set(o,proof);}
      if(!proof.equal){reject.changed++;continue;}
     }
     if(o.castShadow!==mesh.castShadow||o.receiveShadow!==mesh.receiveShadow||o.renderOrder!==mesh.renderOrder||o.layers.mask!==mesh.layers.mask){reject.flags++;continue;}
     cand264.push(o);
    }
    if(cand264.length<3){reject.smallGroup+=cand264.length;continue;}
    for(const o of cand264)updateChain264(o);
    for(const o of cand264){
     if(frustum&&o.frustumCulled&&!frustum.intersectsObject(o)){reject.frustum++;continue;}
     if(inverseIdentity229)matrix.copy(o.matrixWorld);else matrix.copy(inverse).multiply(o.matrixWorld);
     const e=matrix.elements;
     /* perf229: one sum replaces 16 Number.isFinite calls (the
      * profiled prepare hot spot): any NaN/Inf element makes the
      * sum non-finite; finite elements large enough to overflow
      * the sum reject to the original path, never a wrong draw. */
     const finite=Number.isFinite(e[0]+e[1]+e[2]+e[3]+e[4]+e[5]+e[6]+e[7]+e[8]+e[9]+e[10]+e[11]+e[12]+e[13]+e[14]+e[15]);
     /* perf229: sign of determinant via column triple product
      * (reuses the basis vectors the shear check needs) instead of
      * Matrix4.determinant()'s full expansion, and sqrt-of-squares
      * instead of Math.hypot's overflow-safe slow path. A basis
      * large enough to overflow the squares is non-finite here and
      * rejects to the original draw path, never a wrong instance. */
     const det229=e[0]*(e[5]*e[10]-e[6]*e[9])-e[1]*(e[4]*e[10]-e[6]*e[8])+e[2]*(e[4]*e[9]-e[5]*e[8]);
     if(!(det229>0)||!finite){reject.transform++;continue;}
     // Three's instanced normal transform assumes orthogonal basis vectors.
     // Nested nonuniform scales and rotations can introduce shear, which
     // requires the original mesh's inverse-transpose normal matrix.
     const x=Math.sqrt(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]),y=Math.sqrt(e[4]*e[4]+e[5]*e[5]+e[6]*e[6]),z=Math.sqrt(e[8]*e[8]+e[9]*e[9]+e[10]*e[10]);
     if(!(x>0&&y>0&&z>0)||Math.abs(e[0]*e[4]+e[1]*e[5]+e[2]*e[6])>1e-6*x*y||Math.abs(e[0]*e[8]+e[1]*e[9]+e[2]*e[10])>1e-6*x*z||Math.abs(e[4]*e[8]+e[5]*e[9]+e[6]*e[10])>1e-6*y*z){reject.shear++;continue;}
     if(proxy){
      const m=o.material;
      proxy.finish.setXYZW(count,m.color.r,m.color.g,m.color.b,m.roughness);
     }
     mesh.setMatrixAt(count++,matrix);used.push(o);
    }
    if(count<3){reject.smallGroup+=count;continue;}
    mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
    if(proxy)proxy.finish.needsUpdate=true;
    scene.add(mesh);updateWorldMatrix98(mesh,true,false);
    for(const o of used){o.visible=false;hidden.push(o);}
    stats.active++;stats.instances+=count;stats.savedDraws+=count-1;
   }
  }catch(e){restore();stats.error=String(e.message||e);stats.active=stats.instances=stats.savedDraws=0;}
 }
 scan();
 // savedDraws scope: draws removed from ONE opaque submission of the
 // surface pass (sum of count-1 per active group), not a per-frame
 // total. When a transmissive material is in the surface render list
 // (e.g. desktop water/glass), three resubmits the whole opaque list
 // into its transmission render target before the main pass, and both
 // submissions count in renderer.info (info.reset runs after the
 // shadow pass, before transmission+main) — so a measured frame delta
 // is exactly 2x savedDraws. The shadow-pass saving is real but never
 // counted in info, for the same reset-order reason. Verified against
 // the frozen A/B/A drive: savedDraws 1,480, measured delta 2,960.
 /* root282: hardware-proxy InstancedMesh reps for shader warmup.
  * Batch groups activate on detail/heavy reveal; without reps
  * their instanced '-hardware' variants first-compile in that
  * reveal frame. Registry dedupes by program key. */
 return {prepare,restore,precompileObjects:()=>groups.map(g=>g.mesh),dispose(){restore();for(const {mesh,proxy} of groups){mesh.dispose?.();proxy?.geometry.dispose();proxy?.material.dispose();}groups.length=0;},report:()=>({...stats,savedDrawsScope:'per-opaque-pass',prepared})};
}
root.UniverseVehicleBatch={create,key,exactGeometry,walkStats98};
if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseVehicleBatch;
})(typeof window==='undefined'?globalThis:window);
