/* Local 3D Tiles 1.1 runtime subset (REPLACE, box, GLB). Uses native
   app coordinates east/up/south; tileset ENU-to-ECEF transform is for
   external Cesium clients. Existing surveyed mesh remains until root
   tile is ready; parent remains visible until every child is ready. */
(function(){'use strict';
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
const base='assets/terrain-tiles/earth-lc39a/';
/* deep-local-61: Observation no longer loads lunx-assets.js (capsule
 * chain removal), but LC-39A regional tiles are real terrain in both
 * worlds. Simulation keeps the LunxAssets loader (image dedupe);
 * Observation uses this local GLB loader with the same adopt()
 * proto re-homing (r180 GLTFLoader math vs renderer THREE). */
function adoptTile(T,obj){const seen=new WeakSet();walk98(obj,o=>{
 const proto=(v,C)=>{if(v&&C&&C.prototype)Object.setPrototypeOf(v,C.prototype);};
 proto(o.position,T.Vector3);proto(o.scale,T.Vector3);proto(o.quaternion,T.Quaternion);proto(o.rotation,T.Euler);
 proto(o.matrix,T.Matrix4);proto(o.matrixWorld,T.Matrix4);proto(o.normalMatrix,T.Matrix3);
 if(o.boundingSphere){proto(o.boundingSphere,T.Sphere);proto(o.boundingSphere.center,T.Vector3);}
 if(o.boundingBox){proto(o.boundingBox,T.Box3);proto(o.boundingBox.min,T.Vector3);proto(o.boundingBox.max,T.Vector3);}
 if(o.isMesh){o.frustumCulled=!o.isSkinnedMesh&&!o.isInstancedMesh&&!o.morphTargetInfluences;
  if(typeof o.intersectsFrustum!=='function')o.intersectsFrustum=function(f){return f.intersectsObject(this);};}
 if(o.geometry){const g=o.geometry;if(seen.has(g))return;seen.add(g);
  const pos=g.attributes&&g.attributes.position;
  if(pos&&pos.count){const box=new T.Box3(),v=new T.Vector3();
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);box.expandByPoint(v);}
   g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());}
  else{if(g.boundingSphere){proto(g.boundingSphere,T.Sphere);proto(g.boundingSphere.center,T.Vector3);}
  if(g.boundingBox){proto(g.boundingBox,T.Box3);proto(g.boundingBox.min,T.Vector3);proto(g.boundingBox.max,T.Vector3);}}}
});return obj;}
async function loadTileGlb(blob,T){
 if(window.LunxAssets?.load)return window.LunxAssets.load(blob,T);
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const url=URL.createObjectURL(blob);
 try{const g=await new GLTFLoader().loadAsync(url);if(T&&g.scene)adoptTile(T,g.scene);return g;}
 finally{URL.revokeObjectURL(url);}
}
function freezeStaticTile(root){let frozen=0;walk98(root,o=>{
 if(o===root||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone)return;
 o.updateMatrix();o.matrixAutoUpdate=false;frozen++;});return frozen;}
async function attach(T,cfg,group){
 if(!cfg||cfg.id!=='earth'||!group||!group.userData||group.userData.regionalTiles)return; /* deep-local-98 */
 const state={root:null,ready:0,loading:0,error:null,parseZombies:0};group.userData.regionalTiles=state;
 try{
 const res=await fetch(base+'tileset.json',{signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(30000):undefined});if(!res.ok)throw Error('Tileset unavailable'); /* deep-local-86: bounded, was hang-forever */
 const doc=await res.json();if(doc.asset.version!=='1.1')throw Error('Unsupported 3D Tiles version');
 const rootGroup=new T.Group();rootGroup.name='Measured LC-39A 3D Tiles';rootGroup.position.y=cfg.realDem.offset;group.add(rootGroup);
 /* Static local matrices: rootGroup offset and each tile's authored GLB
  * transforms are set once; refinement writes visibility only. */
 const freezeTile=o=>{if(o&&o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(rootGroup);
 state.root=doc.root;const hd=await UniverseTerrain.siteImagery(T,group);const leaves=[];
 /* deep-local-98: tileset JSON walks were recursive/unbounded
    (cyclic or huge children overflowed); iterative, each tile
    once, capped. Real tileset: 21 tiles. */
 (function collect(root){const seen=new Set(),stack=[root];
  while(stack.length&&seen.size<4096){const t=stack.pop();
   if(!t||typeof t!=='object'||seen.has(t))continue;seen.add(t);
   if(Array.isArray(t.children)&&t.children.length){for(let i=t.children.length-1;i>=0;i--)stack.push(t.children[i]);}
   else leaves.push(t);}})(doc.root);
 function load(tile){
  /* deep-local-86 timeout/retry: a hung fetch or GLB parse used to
   * hold its concurrency slot forever (four wedged tiles = no
   * regional terrain for the session) and a failed tile never
   * retried. Each attempt now has a 15 s deadline; failure frees
   * the slot and retries after a 60 s cooldown via the normal
   * update() path, parent/surveyed mesh visible meanwhile. A
   * generation token makes a late completion after the deadline
   * inert — it cannot add a duplicate object or double-count. */
  if(tile.loading||tile.object||(tile.failed&&Date.now()-(tile.failedAt||0)<60000)||state.loading>=(window.UniverseRuntime?.quality().tileConcurrency||4)||state.parseZombies>=(window.UniverseRuntime?.quality().tileConcurrency||4))return; /* deep-local-87: timed-out parses still resident cap admission */
  /* Polish23: regional GLB tile parses never stack on a heavy
   * holder or undrained evictions on mobile; update() retries
   * next frame, parent/surveyed mesh stays visible. */
  if(window.UniverseRuntime?.constrained){ /* batch154 weak desktop */
   const holder=(typeof window.__heavyHolder==='function'?window.__heavyHolder():window.__heavyHolderKind)||null;
   let evict=0;try{evict=window.__evictionPending?.()||0;}catch(e){}
   if(holder||evict>0)return;
  }
  const uri=tile.content&&tile.content.uri;
  if(typeof uri!=='string'||uri.includes('..')||uri.startsWith('/')||uri.includes('://')){tile.failed=true;tile.failedAt=Date.now();state.error='Tile uri rejected';return;}
  tile.loading=true;tile.failed=false;state.loading++;
  const generation=(tile.loadGeneration=(tile.loadGeneration||0)+1);
  const abort=typeof AbortController!=='undefined'?new AbortController():null;
  const attempt=(window.UniverseRuntime?UniverseRuntime.terrainFetch(base+tile.content.uri,abort?{signal:abort.signal}:undefined):fetch(base+tile.content.uri,abort?{signal:abort.signal}:undefined)).then(r=>{if(!r.ok)throw Error('Tile fetch failed');return r.blob();}).then(b=>loadTileGlb(b,T));
  let timer=null;
  const deadline=new Promise((_,reject)=>{if(typeof setTimeout!=='undefined'){timer=setTimeout(()=>{abort?.abort();reject(Error('Tile load timeout'));},15000);timer?.unref?.();}});
  /* deep-local-87: a parse settling after the deadline used to be
   * dropped undisposed (geometries/textures/bitmaps resident) and
   * each retry could stack another zombie. Dispose late scenes,
   * close their bitmaps, count zombies until raw settle. */
  let decided=false;
  const disposeLate=g=>{try{walk98(g?.scene,o=>{o.geometry?.dispose?.();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){for(const v of Object.values(m))if(v?.isTexture){v.image?.close?.();v.dispose?.();}m.dispose?.();}});}catch(e){}};
  attempt.then(g=>{if(decided)disposeLate(g);},()=>{});
  Promise.race([attempt,deadline]).then(g=>{
   decided=true;
   if(tile.loadGeneration!==generation||tile.object){disposeLate(g);return;} /* late/stale completion: disposed, never added */
   tile.object=g.scene;
   tile.object.visible=false;rootGroup.add(tile.object);updateMatrixWorld98(tile.object,true);walk98(tile.object,o=>{if(o.isMesh){UniverseTerrain.prepare(T,cfg,group,o,true);if(hd)UniverseTerrain.setMap(T,o,hd.map,hd.span);}});freezeTile(tile.object);if(window.LunxModel?.freezeStaticPad)LunxModel.freezeStaticPad(tile.object);else freezeStaticTile(tile.object); /* deep-local-61 */state.ready++;
  }).catch(e=>{if(!decided){decided=true;state.parseZombies++;attempt.then(()=>{state.parseZombies=Math.max(0,state.parseZombies-1);},()=>{state.parseZombies=Math.max(0,state.parseZombies-1);});}if(tile.loadGeneration===generation&&!tile.object){tile.failed=true;tile.failedAt=Date.now();state.error=e.message;}}).finally(()=>{if(timer&&typeof clearTimeout!=='undefined')clearTimeout(timer);tile.loading=false;state.loading=Math.max(0,state.loading-1);});
 }
 /* deep-local-101 perf: update() runs per surface frame; visit()
  * allocated a Set+stack and hide() another pair per shown tile
  * per frame. Separate pooled scratch for visit and hide (hide
  * nests inside visit), depth-guarded with fresh-scratch
  * fallback on re-entry. Same walk order and visibility writes. */
 const _hideSeen=new Set(),_hideStack=[];let _hideDepth=0;
 function hide(root){const pooled=_hideDepth===0,seen=pooled?_hideSeen:new Set(),stack=pooled?_hideStack:[];
  if(pooled){seen.clear();stack.length=0;}
  stack.push(root);_hideDepth++;
  try{
   while(stack.length&&seen.size<4096){const t=stack.pop();
    if(!t||typeof t!=='object'||seen.has(t))continue;seen.add(t);
    if(t.object)t.object.visible=false;
    for(const c of Array.isArray(t.children)?t.children:[])stack.push(c);}
  }finally{_hideDepth--;if(pooled){seen.clear();stack.length=0;}}}
 /* Screen-space-error refinement (REPLACE): a tile is shown coarse when
  * far and replaced by its children only once EVERY child is resident,
  * so refinement never opens a hole and a failed child simply keeps the
  * parent. Only tiles on the refinement path are ever requested —
  * load() is bounded by quality().tileConcurrency and called again on
  * the next update, so a full queue defers rather than drops a tile.
  * Resident tiles are retained (21 tiles, ~1.4 MB total): coarsening
  * on ascent and re-refining on descent then costs no re-download and
  * cannot pop different terrain in, every level being the same
  * surveyed DEM and HD imagery at coarser vertex spacing. */
 const _visitSeen=new Set(),_visitStack=[];let _visitDepth=0;
 function visit(root,camera){
  /* Iterative form of the recursive REPLACE walk, same order and
     visibility writes on a sane tileset. */
  const pooled=_visitDepth===0,seen=pooled?_visitSeen:new Set(),stack=pooled?_visitStack:[];
  if(pooled){seen.clear();stack.length=0;}
  stack.push(root);_visitDepth++;
  let rootShown=false;
  try{
  while(stack.length&&seen.size<4096){const t=stack.pop();
   if(!t||typeof t!=='object'||seen.has(t))continue;seen.add(t);
   load(t);if(!t.object)continue;
   const box=t.boundingVolume&&t.boundingVolume.box;
   if(!box||!Number.isFinite(box[0])||!Number.isFinite(box[1])||!Number.isFinite(box[2]))continue; /* deep-local-101: was an array+closure per tile per frame */
   const dist=Math.max(1,Math.hypot(camera.position.x-box[0],camera.position.z+box[1],camera.position.y-rootGroup.position.y-box[2]));
   const kids=Array.isArray(t.children)?t.children:[];
   const refine=kids.length&&Number.isFinite(t.geometricError)&&t.geometricError/dist>0.018;
   if(refine){for(const c of kids)load(c);
    if(kids.every(c=>c&&c.object)){t.object.visible=false;
     for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
     if(t===root)rootShown=true;continue;}}
   for(const c of kids)hide(c);
   t.object.visible=true;state.visibleTiles++;
   if(t===root)rootShown=true;}
  }finally{_visitDepth--;if(pooled){seen.clear();stack.length=0;}}
  return rootShown;
 }
 state.update=camera=>{
  /* FIX3 item 16 — LC-39A 3D Tiles are the preset site's ground; at a chosen spot they stay hidden until the preset site is restored. */
  if(cfg.customTerrain){hide(doc.root);if(group.userData.groundMesh)group.userData.groundMesh.visible=true;return;}
  group.userData.earthBackdrop?.update?.(camera);
  state.visibleTiles=0;
  const shown=camera?.position?visit(doc.root,camera):false;
  if(!shown&&doc.root.object){hide(doc.root);doc.root.object.visible=true;state.visibleTiles=1;}
  /* The surveyed ground mesh stays until a tile actually covers it;
   * if the root tile failed, it remains the ground (no substitute). */
  if(group.userData.groundMesh&&(shown||doc.root.object))group.userData.groundMesh.visible=false;
  /* Stitched = every leaf resident, so the edge audit can compare the
   * real shared boundaries; leaves need not all be visible. At the pad
   * the refinement path loads all sixteen, as before. */
  if(!state.stitched&&leaves.every(t=>t.object)){state.stitched=true;state.leafObjects=leaves.map(t=>t.object);}
 };
 load(doc.root);
 }catch(e){state.error=e.message;console.warn('Regional tiles fallback:',e.message);}
}
window.UniverseRegionalTiles={attach,walkStats98};
})();
