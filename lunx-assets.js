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
/* deep-local-89 tranche C: bounded fetch (ephemeris 15 s pattern) —
 * race settles the caller even if fetch ignores the signal; the
 * armed abort covers a stalled body read. Failure lands in the
 * caller's existing catch: no fake fallback data. */
function fetchBounded89(url,init){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{timer=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}reject(Error('Fetch timed out: '+url));},15000);if(timer&&timer.unref)timer.unref();});
 const run=Promise.resolve().then(()=>fetch(url,ctl?{...init,signal:ctl.signal}:init));
 run.catch(()=>{});
 return Promise.race([run,timeout]); /* timer stays armed through the body read; abort after consumption is a no-op */
}
const base='assets/models/';
const source="https://muse.ai/files/1235464609659893/1732322601823706/xoeppteb4j7f2mj6z4szxihg/launchpad.glb";
async function retryAsset(fn,attempts=3){
 let last;
 for(let attempt=0;attempt<attempts;attempt++){
  try{return await fn(attempt);}catch(e){last=e;if(attempt+1<attempts)await new Promise(r=>setTimeout(r,250*2**attempt));}
 }
 throw last;
}
async function assetResponse(url,attempt,consume,immutable=false){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),60000);
 try{const r=await fetch(url,{cache:attempt?'reload':immutable?'force-cache':'no-cache',signal:c.signal});if(!r.ok)throw Error(url+' HTTP '+r.status);return await consume(r);}
 finally{clearTimeout(timer);}
}
const assetMetrics={},assetManifests={};
let persistentStorageRequest=null,chunkDB=null;
// Optional browser storage must never block verified asset loading indefinitely.
const STORAGE_TIMEOUT_MS=15000;
async function storageDeadline(operation,ms=STORAGE_TIMEOUT_MS){
 let timer;
 try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Asset storage operation timed out')),ms);})]);}
 finally{clearTimeout(timer);}
}
async function optionalStorage(operation){try{return await storageDeadline(operation);}catch{return null;}}
const startupKey='lunx-v60-startup-v2';
function startupJournal(value){
 try{if(value===undefined){return JSON.parse(sessionStorage.getItem(startupKey)||'null');}
  if(value===null)sessionStorage.removeItem(startupKey);else sessionStorage.setItem(startupKey,JSON.stringify({...value,at:Date.now()}));
 }catch{}return null;
}
function memoryConstrainedDevice(){
 /* Batch29: weak desktop constrained (dedupe/workers/caps). */
 if(globalThis.UniverseRuntime?.constrained)return true;
 return typeof navigator!=='undefined'&&(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||(navigator.deviceMemory>0&&navigator.deviceMemory<=4));
}
/*195-A distance texture admission: pad/site scenery is admitted at
  the far1024 tier on EVERY device, not only constrained/small-screen.
  Ground truth for the tier: the pad ground camera stands 55 m from
  padPos (app.js surfPos 0.42/0.91 x 55, pitch atan2(16,55)) and the
  site view is ~310 m out, so a 2048px scenery map is already sampled
  at its <=1024 mip there; admitting the authored 2048 tier only held
  ~88 MiB of pad GPU residency the screen cannot show (194 census
  flight tex 451.4 MiB, wider 835-859). far1024 is the same authored
  images capped at 1024px in the pinned KTX2 package (80/80 pad,
  49/49 site images, same geometry/nodes) -- no substitute, no fake.
  The flown vehicle is never admitted down: booster/upper keep their
  full packages incl. 4096px maps (4K close). Admission is decided
  once, before first paint, so there is no in-session package swap
  and no pop; ?padfull=1 is the load-time opt-out that admits the
  full 2048 pad/site tier for close-inspection QA. Staged upload
  (stageUpload191, <=16 MiB batches, CPU mip release with restore
  address) applies unchanged to the far packages via kind191. */
function sceneryFar1024_195(params){
 try{const q=params||new URLSearchParams(typeof location!=='undefined'?location.search:'');
  return q.get('padfull')!=='1';}catch{return true;}
}
function sceneryKind195(baseKind,gpuCandidate,params){
 if(!gpuCandidate)return baseKind;
 return baseKind+(sceneryFar1024_195(params)?'-far1024':'')+'-gpu-candidate';
}
function assemblyKind195(id,gpuCandidate,params){
 const p=V60_PARTITIONS[id];if(!p)return null;
 /* Vehicle assemblies (booster/upper) always full tier, 4K close. */
 return id==='site'?sceneryKind195(p.kind,gpuCandidate,params)
   :(gpuCandidate?p.kind+'-gpu-candidate':p.kind);
}
function textureAdmission195(params){
 return {pad:sceneryKind195('launchpad',true,params),
  site:assemblyKind195('site',true,params),
  booster:assemblyKind195('booster',true,params),
  upper:assemblyKind195('upper',true,params),
  vehicleTier:'full-4k',sceneryTier:sceneryFar1024_195(params)?'far1024':'full',
  padCameraM:55,stagedUploadBatchMiB:16,swapInSession:false};
}

function requestPersistence(){
 if(!persistentStorageRequest)persistentStorageRequest=(async()=>{
  try{const st=globalThis.navigator?.storage;if(!st)return {persistent:false};const persistent=await optionalStorage(()=>st.persisted?.())||await optionalStorage(()=>st.persist?.())||false;const estimate=await optionalStorage(()=>st.estimate?.());return {persistent,quota:estimate?.quota??null,usage:estimate?.usage??null};}
  catch{return {persistent:false};}
 })();
 return persistentStorageRequest;
}
function openChunkDB(){
 if(!globalThis.indexedDB)return Promise.resolve(null);
 if(!chunkDB){
  const opening=new Promise(resolve=>{
   let settled=false;
   const finish=db=>{if(settled){db?.close();return;}settled=true;clearTimeout(timer);resolve(db);};
   const timer=setTimeout(()=>finish(null),STORAGE_TIMEOUT_MS);
   try{
    const q=indexedDB.open('lunx-verified-assets-v1',1);
    q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('chunks'))q.result.createObjectStore('chunks');};
    q.onsuccess=()=>{const db=q.result;db.onversionchange=()=>{db.close();if(chunkDB===opening)chunkDB=null;};finish(db);};
    q.onerror=q.onblocked=()=>finish(null);
   }catch{finish(null);}
  });
  chunkDB=opening;
  opening.then(db=>{if(!db&&chunkDB===opening)chunkDB=null;});
 }
 return chunkDB;
}
async function chunkDBOp(mode,action,ms=STORAGE_TIMEOUT_MS){
 const db=await openChunkDB();if(!db)return null;
 return new Promise(resolve=>{
  let t,timer;const finish=value=>{clearTimeout(timer);resolve(value);};
  try{
   t=db.transaction('chunks',mode);const q=action(t.objectStore('chunks'));
   t.oncomplete=()=>finish(mode==='readonly'?q.result??null:true);t.onerror=t.onabort=()=>finish(null);
   timer=setTimeout(()=>{try{t.abort();}catch{}finish(null);},ms);
  }catch{try{t?.abort();}catch{}finish(null);}
 });
}
async function cacheStorageStatus(){const st=globalThis.navigator?.storage;return {persistent:!!(await optionalStorage(()=>st?.persisted?.())),...(await optionalStorage(()=>st?.estimate?.())||{})};}

const V60_PARTITIONS=Object.freeze({
 site:{kind:'lunx-site-v60',sha:'136f9fa15a180d1cc0cb5bbbddf179b78f0d314644a48a4d9107d4b77a6ced9b',bytes:24202780,owned:1072},
 booster:{kind:'lunx-booster-v60',sha:'1602df3000501c0b4a1e7b9a2b83596c923cd0dcad1351505d55a347e6563dcf',bytes:68965716,owned:4554},
 upper:{kind:'lunx-upper-v60',sha:'947a9e8935d45fc54702c68a40e9ec28da806ef8f8bb7a460eb077322561fc78',bytes:78370272,owned:1388}
});
// Pinned diagnostic candidates from successful compression run 48734138556.
const GPU_CANDIDATES=Object.freeze({
 'launchpad':{source:'64226114eae2322c54563053d79fb8c1d962c25c184cdc7f629a1efd43997022',sha:'faae4876e764b7ed7456aac3b5cb25e20138b7ca27808da55ab0ecec968c1a64',bytes:58836664,sourceBytes:49223152},
 'lunx-site-v60':{source:V60_PARTITIONS.site.sha,sha:'3c0df53d7fdf5d1ed262d8909a15af1e6b6bb5eb9115532aa01ffa2ff1eec4f9',bytes:10028176,sourceBytes:24202780},
 'lunx-booster-v60':{source:V60_PARTITIONS.booster.sha,sha:'bebb9585e1df70195e851c2f9db5cca52268114e361ff36b38adf4a07c102563',bytes:39129224,sourceBytes:68965716},
 'lunx-upper-v60':{source:V60_PARTITIONS.upper.sha,sha:'84c9e20b51c0e9443f37299c32f4b18d00d5b534ae5c94f10944851490d86308',bytes:37953312,sourceBytes:78370272},
 'lunx-dragon-v60':{source:'087aabd43786a77942d9a3b6366123180f6d8a390abc313d7cb87a0e2cf34d29',sha:'0cefe32595b5e3ce5314285f2bb83191b52490a8fcccd3ee5b10109d82176dbb',bytes:33799268,sourceBytes:53493624},
 /*191 far1024 distance tier: pad/site scenery only, vehicle stays 4K close*/
 'launchpad-far1024':{source:'64226114eae2322c54563053d79fb8c1d962c25c184cdc7f629a1efd43997022',sha:'75936b4de111a6d8c931f3c419a03810bad46ab18d5cf3737f3c7ba18a854b78',bytes:31837792,sourceBytes:49223152},
 'lunx-site-v60-far1024':{source:V60_PARTITIONS.site.sha,sha:'ea3416bc6f38e66c1bf2e384cadbfe625379bbc543f5e24b87be6c215522e34e',bytes:9421092,sourceBytes:24202780}
});
function validateGPUCandidate(m,kind){
 const original=kind.replace(/-gpu-candidate$/,''),p=GPU_CANDIDATES[original];
 return !!(p&&kind===original+'-gpu-candidate'&&m?.version===1&&(m.sourceKind===original||m.sourceKind===original.replace(/-far1024$/,''))&&m.sourceSHA256===p.source&&m.sourceBytes===p.sourceBytes&&m.sha256===p.sha&&m.bytes===p.bytes&&m.evidenceRunId==='48734138556'&&m.approvedForRuntime===false&&m.extensions?.includes('EXT_meshopt_compression')&&m.extensions?.includes('KHR_texture_basisu')&&Number.isSafeInteger(m.textureEvidenceCount)&&m.textureEvidenceCount>0);
}
const GPU_RELEASE_KINDS=['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60'];
function validateGPURelease(m){
 if(!m||m.version!==1||m.runtimeValidated!==true||m.sourceSHA256!==DRAGON_SOURCE.masterSHA256||!/^\d+$/.test(m.acceptanceRunId||'')||!/^([a-f0-9]{40})$/.test(m.acceptanceCommit||'')||!Array.isArray(m.profiles)||!m.profiles.includes('desktop-webgl')||!m.profiles.includes('mobile-emulated-webgl')||!Array.isArray(m.packages)||m.packages.length!==GPU_RELEASE_KINDS.length)return false;
 const byKind=new Map(m.packages.map(p=>[p?.kind,p]));
 return GPU_RELEASE_KINDS.every(k=>{const p=byKind.get(k+'-gpu-candidate'),v=GPU_CANDIDATES[k];return p?.sha256===v.sha&&p.bytes===v.bytes&&p.sourceSHA256===v.source;});
}
/*census235: admission failure used to be silent — auto() loaded the
 * original RGBA packages (11x4096 maps, census ~2.4 GiB, tier/CPU
 * release never registered) with gpuFallback null. Root measured:
 * an insecure origin (http://universe.local diag harness) has no
 * crypto.subtle, so pinned-package hash verification cannot run and
 * admission correctly refuses; https/localhost admits and pad wider
 * census is ~405 MiB. Every refusal now names its reason. */
let gpuAdmission235={admitted:null,reason:'not-checked'};
function gpuAdmissionReport235(){return {...gpuAdmission235};}
async function approvedGPURelease(params,previous){
 /*190 GPU-compressed packages ship in-tree (pinned SHA-256 in
   GPU_CANDIDATES, manifest-validated in readParts, full-package hash
   verified before parse). Owner order: 4K close detail under 500MB,
   no another context lost. Admission = pinned packages + GPU-native
   compressed format; any package failure falls back to originals in
   auto(). v60gpu=0 opts out. Approval marker, when present, must
   still validate; absence no longer blocks the pinned packages. */
 const refuse235=reason=>{gpuAdmission235={admitted:false,reason};return false;};
 if(params.get('v60gpu')==='0')return refuse235('v60gpu=0 opt-out');
 if(params.has('launchqa')||params.has('startupqa'))return refuse235('qa-variant');
 if(!globalThis.crypto?.subtle)return refuse235('crypto.subtle unavailable (insecure origin?) — pinned KTX2 package hashes cannot be verified');
 if(!activeRenderer?.isWebGLRenderer)return refuse235('no WebGL renderer');
 const extensions=activeRenderer.extensions;
 if(!extensions||!['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc'].some(name=>extensions.has(name)))return refuse235('no ASTC/ETC/S3TC/BPTC compressed-texture extension');
 /*240: no fetch of the optional v60-gpu-release-approved.json
  * marker — it does not ship, so every load 404'd (fix239 probe).
  * Admission is the pinned in-tree packages above (SHA-256 in
  * GPU_CANDIDATES, hash-verified in readParts); validateGPURelease
  * stays exported for a future shipped marker. */
 gpuAdmission235={admitted:true,reason:'pinned in-tree packages'};
 return true; /*190 pinned in-tree packages*/
}
function validatePartitionManifest(m,id){
 const p=V60_PARTITIONS[id],o=m?.ownership;if(!m)return false;
 return !!(p&&m.version===1&&m.assembly===id&&m.bytes===p.bytes&&m.sha256===p.sha&&m.sourceSHA256===DRAGON_SOURCE.masterSHA256&&m.geometryPolicy==='master-buffer-identical'&&o?.originalNodes?.length===p.owned&&Array.isArray(o.ancestorOnlyNodes)&&new Set([...o.originalNodes,...o.ancestorOnlyNodes]).size===m.nodes&&m.exactBufferViews>0&&Array.isArray(m.animations));
}

function transportEntry(p){
 const t=p.transport;
 if(!t||t.encoding!=='gzip'||t.path!==p.path+'.gz'||!Number.isSafeInteger(t.size)||t.size<=0||t.size>=p.size||typeof DecompressionStream!=='function')return null;
 return t;
}
async function readGzipPart(response,p){
 const t=transportEntry(p);if(!t)throw Error('Unsupported lossless transport');
 const compressed=await response.blob();
 if(compressed.size!==t.size)throw Error('Invalid compressed size');
 const reader=compressed.stream().pipeThrough(new DecompressionStream('gzip')).getReader(),parts=[];let size=0;
 try{while(true){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>p.size)throw Error('Inflated chunk exceeds verified length');parts.push(next.value);}}catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
 if(size!==p.size)throw Error('Inflated chunk length mismatch');
 return new Blob(parts,{type:'application/octet-stream'});
}
async function readParts(kind,onProgress){
 const dir=base+kind+'/';const m=await retryAsset(i=>assetResponse(dir+'manifest.json',i,r=>r.json()));if(m.version!==1||!Array.isArray(m.parts)||!m.parts.length||!Number.isSafeInteger(m.bytes)||m.bytes<20||m.bytes>800*1024*1024)throw Error('Invalid asset manifest');
 const gpuCandidate=kind.endsWith('-gpu-candidate');
 if(gpuCandidate&&(!globalThis.crypto?.subtle||!validateGPUCandidate(m,kind)))throw Error('Unverified GPU candidate '+kind);
 if(kind===DRAGON_SOURCE.isolated&&!validateDragonExtractManifest(m,false))throw Error('Standalone Dragon master provenance invalid');
 if(kind===DRAGON_SOURCE.master&&(m.sha256!==DRAGON_SOURCE.masterSHA256||m.bytes!==348943524))throw Error('V60 master identity mismatch');
 // Cache only verified immutable chunks, keyed by the complete SHA-256.
 // Retrying or reopening never requires downloading already verified parts.
 const partition=Object.keys(V60_PARTITIONS).find(id=>V60_PARTITIONS[id].kind===kind);
 if(partition&&!validatePartitionManifest(m,partition))throw Error('Original V60 assembly identity mismatch: '+partition);
 // Reject malformed manifests before issuing any binary requests.
 let declared=0;const paths=new Set();
 for(const p of m.parts){if(!p||!/^part-\d{3}\.bin$/.test(p.path)||!Number.isSafeInteger(p.size)||p.size<=0||!/^([a-f0-9]{64})$/.test(p.sha256)||paths.has(p.path))throw Error('Invalid part manifest');paths.add(p.path);declared+=p.size;if(declared>m.bytes)throw Error('Asset length mismatch');}
 if(declared!==m.bytes)throw Error('Asset length mismatch');
 assetManifests[kind]=m;
 const parts=new Array(m.parts.length);let size=0,complete=0,cachedBytes=0,next=0,persistedBytes=0,networkBytes=0;
 const cacheKey='lunx-original-chunks-v1';
 let store=null;try{if(globalThis.caches&&globalThis.crypto?.subtle)store=await storageDeadline(()=>caches.open(cacheKey));}catch(e){console.warn('Asset cache unavailable',e.message);}
 const started=performance.now();
 function progress(){if(onProgress)onProgress({kind,stage:'download',done:size,total:m.bytes,parts:m.parts.length,part:complete,cachedBytes,networkBytes,elapsedMs:performance.now()-started});}
 async function verify(b,p){if(b.byteLength!==p.size)throw Error('Truncated '+p.path);if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==p.sha256)throw Error('Hash mismatch '+p.path);}return b;}
 async function getPart(p){
  if(!/^part-\d{3}\.bin$/.test(p.path)||!Number.isSafeInteger(p.size)||p.size<=0||!/^([a-f0-9]{64})$/.test(p.sha256))throw Error('Invalid part manifest');
  const key=new URL('assets/models/.verified/'+p.sha256,new URL('.',location.href)).href;
  if(store)try{const hit=await storageDeadline(()=>store.match(key));if(hit){const blob=await storageDeadline(()=>hit.blob()),bytes=await storageDeadline(()=>blob.arrayBuffer());try{await verify(bytes,p);cachedBytes+=blob.size;return blob;}catch(e){await optionalStorage(()=>store.delete(key));}}}catch(e){console.warn('Asset cache read',e.message);}
  // IndexedDB is a second durable backend only when CacheStorage misses.
  // Do not duplicate all asset bytes in both storage systems.
  if(globalThis.crypto?.subtle){
   const hit=await chunkDBOp('readonly',os=>os.get(p.sha256));
   if(hit)try{const blob=hit instanceof Blob?hit:new Blob([hit]);await verify(await blob.arrayBuffer(),p);cachedBytes+=blob.size;return blob;}catch{await chunkDBOp('readwrite',os=>os.delete(p.sha256));}
  }
  let b=null,wireBytes=0;
  const transport=transportEntry(p);
  if(transport&&globalThis.crypto?.subtle){try{
   b=await assetResponse(dir+transport.path,0,async r=>{const blob=await readGzipPart(r,p);await verify(await blob.arrayBuffer(),p);return blob;},true);
   wireBytes=transport.size;
  }catch(e){console.warn('Lossless transport fallback',p.path,e.message);}}
  if(!b){b=await retryAsset(i=>assetResponse(dir+p.path,i,async r=>{const blob=await r.blob();await verify(await blob.arrayBuffer(),p);return blob;},true));wireBytes=b.size;}
  networkBytes+=wireBytes;
  let saved=false;
  if(store)try{await storageDeadline(()=>store.put(key,new Response(b,{headers:{'Content-Type':'application/octet-stream'}})));saved=true;}catch(e){console.warn('Asset cache write',e.message);}
  if(!saved&&globalThis.crypto?.subtle)saved=!!(await chunkDBOp('readwrite',os=>os.put(b,p.sha256)));
  if(saved)persistedBytes+=b.size;
  return b;
 }
 progress();
 // One verified chunk at a time on memory-constrained devices, up to three elsewhere. Keep byte ordering
 // independent of completion order. Do not duplicate a request on retry.
 const mobile=typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<=820;
 let firstError=null;
 async function worker(){while(!firstError&&next<m.parts.length){const i=next++;try{const b=await getPart(m.parts[i]);parts[i]=b;size+=b.size;complete++;progress();}catch(e){firstError=firstError||e;}}}
 const workers=memoryConstrainedDevice()?1:mobile?2:3;
 await Promise.all(Array.from({length:Math.min(m.parts.length,workers)},worker));if(firstError)throw firstError;
 assetMetrics[kind]={bytes:size,cachedBytes,networkBytes,persistedBytes,downloadMs:performance.now()-started,parts:complete,workers};

 if(size!==m.bytes)throw Error('Asset length mismatch');const blob=new Blob(parts,{type:'model/gltf-binary'});
 if(gpuCandidate){const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==m.sha256)throw Error('GPU candidate full SHA-256 mismatch');}
 return blob;
}
// Production spacecraft identity: geometry-preserving master/runtime only.
// The old lossy derivative is available solely to explicit developer QA.
const DRAGON_SOURCE=Object.freeze({canonical:'falcon-v60-runtime',master:'falcon-v60',isolated:'lunx-dragon-v60',masterSHA256:'46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc',experimentalLandingKit:false});
function validateDragonExtractManifest(m,requireRuntime=true){
 return !!(m&&m.version===1&&m.sourceSHA256===DRAGON_SOURCE.masterSHA256&&m.geometryPolicy==='master-buffer-identical'&&Number.isSafeInteger(m.bytes)&&m.bytes>20&&m.bytes<348943524&&Number.isSafeInteger(m.exactBufferViews)&&m.exactBufferViews>0&&Array.isArray(m.parts)&&m.parts.length>0&&['V26_Dragon_hatch_open_close','V26_Dragon_nose_cone_open','V26_Parachute_compartment_and_deployment'].every(c=>m.animations?.includes(c))&&(!requireRuntime||m.runtimeValidated===true));
}
async function approvedDragonExtract(candidate=false){
 try{const m=await assetResponse(base+DRAGON_SOURCE.isolated+'/manifest.json',0,r=>r.json());return validateDragonExtractManifest(m,!candidate);}
 catch(e){return false;}
}
function vehicleAssetOrder(forced='',diagnostic=false){
 const canonical=DRAGON_SOURCE.canonical,master=DRAGON_SOURCE.master;
 const explicit=forced==='master'?master:forced==='runtime'?canonical:diagnostic&&forced==='mobile'?'falcon-v60-mobile':diagnostic&&forced==='compressed'?'falcon-v60-compressed':canonical;
 return [...new Set([explicit,canonical,master])];
}
let activeRenderer=null;
function setRenderer(r){activeRenderer=r;}
/* Module-import failure recovery (owner iPhone, 2026-12-13 19:10 EST):
   WebKit threw "Importing a module script failed" for the launchpad
   GLTFLoader graph and the in-page Retry failed identically in 650 ms —
   a failed dynamic import is cached in the page's module map, so
   retrying import() in the same page can never heal it. Name the exact
   module, log URL + stack to the flight recorder, and recover with ONE
   automatic fresh reload (new module map, cache revalidation, resume
   straight into Simulation). A second failure shows the gate error and
   the Retry button performs the same fresh reload manually. */
const MODULE_RECOVERY_KEY='universe-module-recovery-v1';
let moduleImportFailure=null;
function isModuleImportError(e){return /importing a module script failed|failed to fetch dynamically imported module|error loading dynamically imported module/i.test(String(e?.message||e||''));}
function moduleRecoveryUrl(href,stamp){const u=new URL(href);u.searchParams.set('fresh',String(stamp));u.searchParams.set('resume','simulation');return u.href;}
function moduleRecoveryAttempted(){try{if(sessionStorage.getItem(MODULE_RECOVERY_KEY)==='1')return true;}catch{}
 /* Polish36: storage-free loop guard via recovery URL params. */
 try{const q=new URLSearchParams(location.search);return q.has('fresh')&&q.get('resume')==='simulation';}catch{return false;}}
function freshReloadForModule(){try{sessionStorage.setItem(MODULE_RECOVERY_KEY,'1');}catch{}location.replace(moduleRecoveryUrl(location.href,Date.now()));}
async function importModule(spec){
 try{return await import(spec);}
 catch(e){
  const url=spec.startsWith('three/addons/')?new URL('lib/three-r180/examples/jsm/'+spec.slice('three/addons/'.length),new URL('.',location.href)).href:spec;
  moduleImportFailure={spec,url,message:String(e?.message||e)};
  try{window.UniverseFlightRecorder?.event('module',{state:'import-failed',spec,url,message:moduleImportFailure.message,stack:String(e?.stack||'').slice(0,600)},true);}catch{}
  const err=new Error('Module import failed: '+spec+' ('+url+') — '+moduleImportFailure.message);
  err.moduleImportFailure=moduleImportFailure;throw err;
 }
}
async function loader(){
 const {GLTFLoader}=await importModule('three/addons/loaders/GLTFLoader.js');
 const {MeshoptDecoder}=await importModule('three/addons/libs/meshopt_decoder.module.js');
 const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);
 if(activeRenderer){const {KTX2Loader}=await importModule('three/addons/loaders/KTX2Loader.js');
 const k=new KTX2Loader().setTranscoderPath('./lib/three-r180/examples/jsm/libs/basis/').setWorkerLimit(memoryConstrainedDevice()?1:2);
 try{if(activeRenderer.isWebGPURenderer&&k.detectSupportAsync)await k.detectSupportAsync(activeRenderer);else k.detectSupport(activeRenderer);l.setKTX2Loader(k);}catch(e){k.dispose();console.warn('KTX2 unsupported',e);}
 }
 return l;
}
/*190 standalone KTX2 maps (road/site/Earth): GPU-compressed, same
  resolution, CPU holds compressed mips only. Null when unsupported;
  caller falls back to the original JPG. */
let ktx2Loader190=null;
/*192 standalone KTX2 twins of ordinary JPG maps. Encodes bake a
  vertical flip (earth-region also bakes the no-data repair) so a
  KTX2 texture (flipY=false, compressed) samples identically to
  the JPG it replaces (flipY=true). Clouds are linear (alphaMap);
  the rest sRGB. Shared-registry/queue keys stay the JPG URL at
  every caller, so consumer identity/refcounts are unchanged. */
const KTX2_192={'assets/tex/sky/nasa-milkyway-2020.jpg':{ktx2:'assets/tex/sky/nasa-milkyway-2020.ktx2',srgb:true},'assets/tex/earth_daymap_2k.jpg':{ktx2:'assets/tex/earth_daymap_2k.ktx2',srgb:true},'assets/tex/sun_2k.jpg':{ktx2:'assets/tex/sun_2k.ktx2',srgb:true},'assets/tex/moon_lroc_2k.jpg':{ktx2:'assets/tex/moon_lroc_2k.ktx2',srgb:true},'assets/tex/earth_clouds_2k.jpg':{ktx2:'assets/tex/earth_clouds_2k.ktx2',srgb:false},'assets/terrain/earth-region.jpg':{ktx2:'assets/terrain/earth-region.ktx2',srgb:true},'assets/terrain/earth-site-hd.jpg':{ktx2:'assets/terrain/earth-site-hd.ktx2',srgb:true}};
function ktx2For192(url){const k=String(url||'').replace(/^\.?\//,'').split(/[?#]/)[0];return KTX2_192[k]||null;}
async function loadKTX2Texture(url,restoreParse191=false,opts192=null){
 if(!activeRenderer?.isWebGLRenderer)return null;
 const extensions=activeRenderer.extensions;
 if(!extensions||!['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc'].some(n=>extensions.has(n)))return null;
 if(!ktx2Loader190){const {KTX2Loader}=await importModule('three/addons/loaders/KTX2Loader.js');ktx2Loader190=new KTX2Loader().setTranscoderPath('./lib/three-r180/examples/jsm/libs/basis/').setWorkerLimit(memoryConstrainedDevice()?1:2);ktx2Loader190.detectSupport(activeRenderer);}
 const tex=await ktx2Loader190.loadAsync(url);if(tex){tex.name=tex.name||url;(tex.userData??={}).url192=url;/*192 configure (wrap/anisotropy/transform) BEFORE staged upload: wrap/anisotropy are in three's texture cache key, changing them after CPU mip release would force a re-upload from empty mips*/if(opts192?.configure)opts192.configure(tex);if(!restoreParse191)await stageUpload191([tex],()=>({url}));}return tex;
}

/*192 procedural maps baked to KTX2 (assets/tex/proc192, tools/
 * bake-procedural-ktx2.mjs): vehicle/cabin/road generator sets
 * (normal UASTC, albedo/roughness ETC1S, same pixels/dims; canvas
 * sets bake the flipY flip). The generator texture is assigned
 * immediately and stays the fallback on any failure/unsupported
 * device; the KTX2 twin loads async (bounded concurrency) and
 * swaps ONLY material slots still referencing the exact registered
 * generator texture or a registered variant clone of it (identity
 * check per binding, so later material edits are never clobbered).
 * Variant clones (roughness/panel phase) swap to a clone of the
 * KTX2 twin carrying the variant transform; clones created after
 * the swap get the KTX2 clone directly from registerProcedural-
 * Clone192. Phone tier generator sizes (128/256) do not match the
 * baked desktop size and keep the generator untouched. Fallback
 * textures are named proc192:<id>:<slot> so the census RGBA
 * identity list pins any that remain resident. */
const proc192ByTex=new Map(); /* fallback or clone tex -> entry */
const proc192Entries=new Set();
let proc192Active=0;const proc192Queue=[];
const proc192Stats={registered:0,swapped:0,failed:0,skippedSize:0,bindings:0,clones:0,rgbaBytesReleased:0};
function proc192Pump(){
 while(proc192Active<3&&proc192Queue.length){
  const entry=proc192Queue.shift();proc192Active++;
  proc192Load(entry).catch(()=>{}).finally(()=>{proc192Active--;proc192Pump();});
 }
}
function proc192CopyTransform192(dst,src){
 dst.wrapS=src.wrapS;dst.wrapT=src.wrapT;dst.anisotropy=src.anisotropy;
 dst.magFilter=src.magFilter;dst.minFilter=src.minFilter;
 dst.flipY=false;dst.generateMipmaps=false;
 if(dst.repeat&&src.repeat)dst.repeat.copy(src.repeat);
 if(dst.offset&&src.offset)dst.offset.copy(src.offset);
 if(dst.center&&src.center)dst.center.copy(src.center);
 dst.rotation=src.rotation||0;dst.channel=src.channel||0;
}
function proc192Replacement(entry,boundTex){
 if(boundTex===entry.fallback)return entry.ktx2;
 let rep=entry.replacements.get(boundTex);
 if(!rep){
  rep=entry.ktx2.clone();proc192CopyTransform192(rep,boundTex);
  rep.name=entry.name;
  /*199 owner frame crash Pe[0].width: entry.ktx2 is CPU-released
   * (mipmaps=[]) by stageUpload191, so the clone inherits empty
   * mips. needsUpdate before the guard bumped version, and first
   * render of the variant material uploaded empty compressed
   * mips (three uploadTexture Pe[0].width, boostback/dragon-coast
   * detail reveal). Resident mips: needsUpdate uploads them.
   * Empty mips: guard FIRST, never bump version (renderer binds
   * incomplete/black, no upload attempt), targeted restore refills
   * from the URL and re-releases. */
  (rep.userData??={}).gpuBytes191=entry.ktx2.userData?.gpuBytes191||0;
  rep.userData.url192=entry.url;
  rep.userData.restore191={url:entry.url,width:entry.size,height:entry.size,format:rep.format,type:rep.type,colorSpace:rep.colorSpace||''};
  try{released191.set(rep,rep.userData.restore191);}catch(e){}
  if(rep.mipmaps?.length)rep.needsUpdate=true;
  else{rep.version=0; /*clone() itself carries version 1*/ try{guardReleased191(rep);restoreReleased191(false,rep).catch(e=>console.warn('199 proc192 clone restore',e.message));}catch(e){}}
  entry.replacements.set(boundTex,rep);
 }
 return rep;
}
function proc192SwapBinding(entry,binding){
 const {material,slot,tex}=binding;
 if(material[slot]!==tex)return false; /* identity: never clobber a later edit */
 material[slot]=proc192Replacement(entry,tex);
 return true;
}
async function proc192Load(entry){
 let ktx2=null;
 /*199 restoreParse191=true: keep CPU mips resident through the
  * swap so variant clones copy a real mip chain; staged upload +
  * CPU release below covers ktx2 and every swap-time clone. */
 try{ktx2=await loadKTX2Texture(entry.url,true,{configure:t=>{proc192CopyTransform192(t,entry.fallback);t.name=entry.name;}});}catch(e){ktx2=null;}
 if(!ktx2||!ktx2.isCompressedTexture){entry.state='failed';proc192Stats.failed++;return;}
 entry.ktx2=ktx2;entry.state='swapped';proc192Stats.swapped++;
 entry.colorSpaceMismatch=(ktx2.colorSpace||'')!==(entry.fallback.colorSpace||'');
 let swapped=0;
 for(const binding of entry.bindings)if(proc192SwapBinding(entry,binding))swapped++;
 entry.swappedBindings=swapped;
 try{await stageUpload191([ktx2,...entry.replacements.values()],()=>({url:entry.url}));}catch(e){console.warn('199 proc192 staged upload',e.message);}
 /* Dispose generator GPU copies; an unregistered late clone that
  * still references one simply re-uploads (three dispose is
  * deallocation, not destruction) and stays visible in census. */
 for(const tex of [entry.fallback,...entry.clones])try{tex.dispose?.();}catch(e){}
 proc192Stats.rgbaBytesReleased+=Math.round(entry.size*entry.size*4*4/3);
}
function proceduralSet192(set,id,size){
 if(!set||!id||!size)return set;
 for(const slot of ['map','normalMap','roughnessMap']){
  const tex=set[slot];if(!tex?.isTexture||proc192ByTex.has(tex))continue;
  const w=tex.image?.width,h=tex.image?.height;
  if(w!==size||h!==size){proc192Stats.skippedSize++;continue;}
  tex.name=`proc192:${id}:${slot}`;
  const entry={id,slot,size,fallback:tex,name:tex.name,
   url:`assets/tex/proc192/${id}-${slot}.ktx2`,
   bindings:new Set(),clones:new Set(),replacements:new Map(),ktx2:null,state:'queued',swappedBindings:0};
  proc192ByTex.set(tex,entry);proc192Entries.add(entry);proc192Stats.registered++;
  proc192Queue.push(entry);
 }
 proc192Pump();
 return set;
}
/* Register every material slot under root that references a
 * registered generator texture/clone. Call after dressing; if the
 * KTX2 twin already arrived, the binding swaps immediately. */
function bindProcedural192(root){
 if(!root||!proc192ByTex.size)return 0;
 let bound=0;const seen=new Set();
 walk98(root,o=>{
  for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
   if(!m||seen.has(m))continue;seen.add(m);
   for(const slot of ['map','normalMap','roughnessMap']){
    const tex=m[slot],entry=tex&&proc192ByTex.get(tex);
    if(!entry)continue;
    /*196 re-bind passes (late material clones) must not grow
     * duplicate bindings: one binding per material+slot. */
    let binding=null;
    for(const b of entry.bindings)if(b.material===m&&b.slot===slot){binding=b;break;}
    if(!binding){binding={material:m,slot,tex};entry.bindings.add(binding);proc192Stats.bindings++;}
    else binding.tex=tex;
    bound++;
    if(entry.ktx2)proc192SwapBinding(entry,binding);
   }
  }
 });
 return bound;
}
/* Variant clone of a registered generator texture. Returns the
 * texture to actually assign: the clone itself before the swap
 * (registered for identity swap), or a KTX2 clone after it. */
function registerProceduralClone192(clone,base){
 const entry=base&&proc192ByTex.get(base);
 if(!entry||!clone)return clone;
 if(entry.ktx2)return proc192Replacement(entry,clone);
 entry.clones.add(clone);proc192ByTex.set(clone,entry);proc192Stats.clones++;
 return clone;
}
function proceduralReport192(){
 const byState={};
 for(const e of proc192Entries)byState[e.state]=(byState[e.state]||0)+1;
 return {...proc192Stats,entries:proc192Entries.size,byState,
  pending:proc192Queue.length+proc192Active,
  remaining:[...proc192Entries].filter(e=>e.state!=='swapped').slice(0,24).map(e=>e.name+':'+e.state)};
}

/*191 staged first-upload + CPU mip release with restore address.
  Compressed mipmaps retained on CPU double-counted census cpu580MiB
  and held RAM after GPU upload. Upload unique textures in <=16MiB
  batches (yield between), then release CPU mip payloads only when a
  restore address exists: package kind+image hash, or standalone URL.
  needsUpdate on a released texture schedules package/URL reload and
  is suppressed until mips return, so empty mips never upload.
  Context-lost starts restore immediately (app hook).*/
const released191=new Map();let restore191Promise=null;
/*197: resident mips outrank gpuBytes191. Tier upgrade/downgrade
 * replaces the mip chain while gpuBytes191 still prices the old
 * tier; checking it first made releaseCpuMips191 re-store the stale
 * far price after a full-4096 restore (and vice versa), so census
 * never moved on a close-view upgrade. gpuBytes191 is only the
 * price once CPU mips are released (mipmaps empty). */
function texBytes191(tex){if(Array.isArray(tex?.mipmaps)&&tex.mipmaps.length)return tex.mipmaps.reduce((n,m)=>n+(m?.data?.byteLength||0),0);if(tex?.userData?.gpuBytes191)return tex.userData.gpuBytes191;const d=texDim190(tex);return d?Math.round(d.width*d.height*4*4/3):0;}
/*197 resized re-upload: WebGL2 texStorage is immutable and three
 * r180 uploadTexture only allocates on first upload / forceUpload
 * (new WebGLTexture). needsUpdate alone compressedTexSubImage2Ds
 * the 4096 chain into 2048 storage (GL error, stays far) or the
 * 2048 chain into 4096 storage (stays full-size). Dispose first so
 * initTexture creates a fresh WebGLTexture at the new size, then
 * bump version and upload while mips are still resident. */
function reuploadResized197(tex){
 delete tex.needsUpdate;tex.__released191Guard=false;
 try{tex.dispose?.();}catch(e){}
 tex.needsUpdate=true;
 try{activeRenderer?.initTexture?.(tex);}catch(e){console.warn('197 resized upload',e.message);}
}
function collectTextures191(root){const out=new Set();walk98(root,o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const v of Object.values(m||{}))if(v?.isTexture)out.add(v);});return [...out];}
function guardReleased191(tex){
 if(tex.__released191Guard)return;tex.__released191Guard=true;
 Object.defineProperty(tex,'needsUpdate',{configurable:true,get(){return false;},set(v){if(v)restoreReleased191(false,tex).catch(e=>console.warn('191 texture restore',e.message));}}); /*199 targeted: one texture's needsUpdate restores only it, not every released texture*/
}
function releaseCpuMips191(tex,address){
 if(!tex?.isCompressedTexture||!Array.isArray(tex.mipmaps)||!tex.mipmaps.length||!address||(!address.kind&&!address.url))return 0;
 const bytes=texBytes191(tex),d=texDim190(tex);
 tex.userData.gpuBytes191=bytes;tex.userData.url192=address.url||tex.userData.url192||'';if(address.url&&!tex.name)tex.name=address.url;tex.userData.restore191={...address,width:d?.width,height:d?.height,format:tex.format,type:tex.type,colorSpace:tex.colorSpace||''};
 released191.set(tex,tex.userData.restore191);
 tex.mipmaps=[];if(tex.source)tex.source.data={width:d?.width,height:d?.height};tex.image=tex.source?.data||{width:d?.width,height:d?.height};
 /*201 Heavy pick gradient/Pe/context-restore: CPU-released texture
  * kept version>0; context loss/restore (or dispose) made three
  * re-upload empty mipmaps -> Pe[0].width, opaque rocket never
  * paints, sky gradient only, programs6/draw3. Version0 = no
  * upload attempt; GPU-resident bind unchanged; restore refills
  * mips then reuploadResized197 bumps needsUpdate. */
 tex.version=0;
 guardReleased191(tex);return bytes;
}
/*192 ordinary (JPG fallback) CPU release: same restore-address
  contract as 191 compressed mips. Caller presets colorSpace
  before this (initTexture is the upload; a later colorSpace
  change without needsUpdate would not re-upload). Anisotropy/
  wrap/repeat are bind-time parameters in three and need no
  re-upload. Restore reloads the URL image. */
function releaseOrdinary192(tex,url){
 if(!tex?.isTexture||tex.isCompressedTexture||!url||released191.has(tex)||!activeRenderer?.initTexture)return 0;
 const img=tex.image,w=img?.width,h=img?.height;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return 0;
 try{activeRenderer.initTexture(tex);}catch(e){console.warn('192 ordinary upload',e.message);return 0;}
 const bytes=Math.round(w*h*4*(tex.generateMipmaps===false?1:4/3));
 (tex.userData??={}).gpuBytes191=bytes;tex.userData.url192=url;if(!tex.name)tex.name=url;
 tex.userData.restore191={url,ordinary192:true,width:w,height:h,format:tex.format,type:tex.type,colorSpace:tex.colorSpace||''};
 released191.set(tex,tex.userData.restore191);
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)img.close();
 tex.image={width:w,height:h};if(tex.source)tex.source.data=tex.image;
 tex.version=0; /*201 see releaseCpuMips191*/
 guardReleased191(tex);return bytes;
}
/*census235 ordinary (RGBA fallback) CPU release: releaseCpuMips191
 * only covered compressed mips, so an admission/package fallback
 * kept every decoded bitmap resident (~980 MiB CPU at pad) beside
 * its GPU copy. Same restore-address contract as 191/192: upload
 * first (caller/stage), drop the bitmap, price GPU bytes in
 * gpuBytes191, version 0, needsUpdate guard refills from the
 * package kind+image hash. No address = only copy, kept. */
function releaseCpuOrdinary235(tex,address){
 if(!tex?.isTexture||tex.isCompressedTexture||!address?.kind||(!address.hash&&!Number.isInteger(address.imageIndex235)))return 0; /*census235 index address*/
 const img=tex.image||tex.source?.data,w=img?.width,h=img?.height;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return 0;
 const drawable=img.src||img.tagName||(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap);
 if(!drawable&&!img.data)return 0; /* placeholder already released */
 const bytes=Math.round(w*h*4*(tex.generateMipmaps===false?1:4/3));
 (tex.userData??={}).gpuBytes191=bytes;
 tex.userData.restore191={kind:address.kind,hash:address.hash||null,imageIndex235:address.imageIndex235,ordinary235:true,width:w,height:h,format:tex.format,type:tex.type,colorSpace:tex.colorSpace||''};
 released191.set(tex,tex.userData.restore191);
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)try{img.close();}catch(e){}
 tex.image={width:w,height:h};if(tex.source)tex.source.data=tex.image;
 tex.version=0; /*201 empty payload must never re-upload*/
 guardReleased191(tex);return bytes;
}
/*196 vehicle texture distance tiers. Census gt2048 bucket is
 * 128-160 MiB: six booster/upper 4096 maps at 21.3 MiB transcoded
 * each. At pad ground (55 m) / chase (300 m) / booster (125 m)
 * those maps sample at <=2048 mip; the 4096 level is residency the
 * screen cannot show. Far tier uploads mips[1:] (2048 top) only:
 * same authored image, same UVs, GPU bytes /4. Close views
 * (dragon 24 m, cabin/screens/window, any orbit dist<40 m) upgrade
 * to the full 4096 chain via the 191 package restore address
 * (kind+image hash), staged, then CPU mips release again.
 * Hysteresis in the app trigger (full <40 m / close mode, far
 * >=60 m / far mode) prevents swap churn. ?vehiclefull=1 admits
 * full tier at load (close-inspection QA opt-out, like padfull).
 * Context restore refills full mips (191), then the far tier
 * re-slices if still far. Census gpuBytes191 always prices the
 * resident tier, never the authored tier. */
const vehicleTier196Tex=new Set();
let vehicleTier196Level=(typeof location!=='undefined'&&typeof URLSearchParams!=='undefined'&&new URLSearchParams(location.search).get('vehiclefull')==='1')?0:1;
/*197 per-assembly desired tier: dragon/cabin camera sits 24 m from
 * Dragon/upper stage while the booster is 50-70 m below it; upgrading
 * all 11 booster+upper 4096 maps close added +176 MiB (58.7 far ->
 * 234.7 full). Distance is per assembly: only the assembly actually
 * close restores full 4096, the far assembly stays 2048 tier. */
/*197 merge: booster far tier is level 2 (1024 top) at >=60 m.
 * Booster circumference ~11.6 m: 1024 px = 88 px/m, screen at
 * 60 m/959 px/fov60 is ~13.8 px/m — the 1024 chain still
 * exceeds screen pixels >6x, so this is residency, not a
 * visible quality cut. 40-60 m keeps 2048, <40 m full 4096.
 * Saves 4 maps x (5.33-1.33) = 16 MiB at pad/orbit/entry.
 * ?vehiclefull=1 still admits full everywhere. */
const vehicleTier197Desired={booster:vehicleTier196Level===0?0:2,upper:vehicleTier196Level};
const vehicleTier197Assembly=kind=>/upper/.test(kind||'')?'upper':'booster';
let vehicleTier196Promise=null;
/*198 idle-pad: a tier swap that fails (package read/parse error,
 * image hash missing from the fresh parse, chain too short to
 * slice) must not retry on the next 1 s poll — each retry is a
 * full package blob + GLB parse + transcode stacked on pad
 * residency, the idle tab-kill loop. Failed kinds back off 30 s;
 * a desired-tier change retries immediately; a missing-hash
 * texture is marked failedWant and only retries at a new want. */
const vehicleTier197FailAt=new Map();
function vehicleTier197Todo(){
 const now=Date.now();
 return [...vehicleTier196Tex].filter(tex=>{const a=tex.userData?.tier196;if(!a)return false;
  const want=vehicleTier197Want(tex);
  if(a.failedWant===want)return false;
  const fail=vehicleTier197FailAt.get(a.kind);
  if(fail&&now-fail.at<30000&&fail.booster===vehicleTier197Desired.booster&&fail.upper===vehicleTier197Desired.upper)return false;
  const dim=Math.max(tex.image?.width||0,tex.image?.height||0);
  const target=Math.max(a.fullWidth,a.fullHeight)>>want;
  return a.level!==want||dim>target||(want===0&&dim>0&&dim<target);});
}
const vehicleTier196Stats={sliced:0,upgrades:0,downgrades:0,upgradeFailures:0,bytesSaved:0};
/*census235 ordinary tier slice: an RGBA fallback texture has one
 * bitmap, no mip chain to slice, so tier registration refused it
 * (198) and 4096 maps stayed GPU-resident at every distance.
 * Canvas-downscale the same authored image to the far tier before
 * upload (capSceneTextures/capDataMap precedent, flipY unchanged);
 * close view restores the full bitmap from the package address.
 * Target derives from authored fullWidth, so a re-slice of an
 * already-sliced resident never over-slices. */
function ordinaryTierSlice235(tex,level){
 const img=tex.image||tex.source?.data;
 const a=tex.userData?.tier196;
 if(!img?.width||!img?.height||typeof document==='undefined')return 0;
 if(!(img.src||img.tagName||(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)))return 0;
 const fullW=a?.fullWidth||img.width,fullH=a?.fullHeight||img.height;
 const tw=Math.max(1,fullW>>level),th=Math.max(1,fullH>>level);
 if(img.width<=tw&&img.height<=th)return Math.round(img.width*img.height*4*4/3);
 const canvas=document.createElement('canvas');canvas.width=tw;canvas.height=th;
 canvas.getContext('2d').drawImage(img,0,0,tw,th);
 /*census235 never close here: a sibling texture may share this
  * bitmap (shareCanonicalImages) and still need to slice/upload;
  * CPU release after staged upload closes it once. */
 tex.image=canvas;if(tex.source)tex.source.data=canvas;
 const tierBytes=Math.round(tw*th*4*(tex.generateMipmaps===false?1:4/3));
 if(tex.userData?.gpuBytes191)tex.userData.gpuBytes191=tierBytes;
 vehicleTier196Stats.sliced++;
 vehicleTier196Stats.bytesSaved+=Math.max(0,Math.round(fullW*fullH*4*4/3)-tierBytes);
 return tierBytes;
}
function vehicleTier196Slice(tex,level=1){
 if(!tex.isCompressedTexture)return ordinaryTierSlice235(tex,level); /*census235*/
 const mips=tex.mipmaps;
 if(!Array.isArray(mips)||mips.length<=level||!mips[0]?.width)return 0; /*197 merge booster small maps slice too*/
 const fullBytes=mips.reduce((n,m)=>n+(m?.data?.byteLength||0),0);
 tex.mipmaps=mips.slice(level);
 const w=tex.mipmaps[0]?.width,h=tex.mipmaps[0]?.height;
 if(w&&h){tex.image={width:w,height:h};if(tex.source)tex.source.data=tex.image;}
 const tierBytes=tex.mipmaps.reduce((n,m)=>n+(m?.data?.byteLength||0),0);
 if(tex.userData?.gpuBytes191)tex.userData.gpuBytes191=tierBytes; /*197 census prices sliced tier*/
 vehicleTier196Stats.sliced++;vehicleTier196Stats.bytesSaved+=Math.max(0,fullBytes-tierBytes);
 return tierBytes;
}
/*197 merge booster small-map tier: booster address-backed small
 * maps are 27.3 MiB at pad (512/1024 detail). At booster >=40 m
 * screen is <=16.6 px/m; a 512 map over a 3.7 m booster part is
 * 138 px/m, sliced 256 is 69 px/m — still >4x screen, no
 * visible cut. Slice 1 mip far, restore full <40 m via package
 * address. Upper small maps never slice (close Dragon detail).
 * farLevel caps slice depth per texture (big 2, small 1). */
function vehicleTier197Want(tex){
 const a=tex.userData?.tier196;if(!a)return 0;
 const desired=vehicleTier197Desired[vehicleTier197Assembly(a.kind)];
 return Math.min(desired,a.farLevel??desired);
}
function vehicleTier196Register(tex,address){
 const d=texDim190(tex);
 if(!d||!address?.kind)return false;
 const dim=Math.max(d.width,d.height);
 const isBooster=/lunx-booster-v60/.test(address.kind);
 /*198 idle-pad: register only a texture whose resident mip chain
  * can actually reach the far tier. An ordinary PNG-fallback upper
  * 4096 texture has no mips to slice; registering it at level=want
  * with image dim 4096 > target 2048 made the 1 s tier poll
  * re-read + re-parse the whole upper package every second at idle
  * pad (owner refresh 4-5 s, no clicks). Same for a compressed
  * chain shorter than the far level. */
 /*census235: ordinary RGBA fallback registers too when its bitmap
  * is drawable to a canvas tier slice; a placeholder/non-drawable
  * image still refuses, preserving the 198 no-reparse-loop rule. */
 const ordinary235=!tex.isCompressedTexture;
 const drawable235=ordinary235&&typeof document!=='undefined'&&(()=>{const im=tex.image||tex.source?.data;return !!(im&&(im.src||im.tagName||(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap)));})();
 if(isBooster){if(dim<256||(!drawable235&&(!tex.isCompressedTexture||!Array.isArray(tex.mipmaps)||tex.mipmaps.length<=(dim>=4096?2:1))))return false;}
 else if(!/lunx-upper-v60/.test(address.kind)||dim<4096||(!drawable235&&(!tex.isCompressedTexture||!Array.isArray(tex.mipmaps)||tex.mipmaps.length<=1)))return false;
 /*197 re-staging an already tiered texture must not reset its
  * level or re-slice resident mips without a resized re-upload. */
 if(vehicleTier196Tex.has(tex)&&tex.userData?.tier196)return true;
 const farLevel=isBooster?(dim>=4096?2:1):1;
 (tex.userData??={}).tier196={kind:address.kind,hash:address.hash||null,imageIndex235:address.imageIndex235,fullWidth:d.width,fullHeight:d.height,level:0,farLevel}; /*census235*/
 vehicleTier196Tex.add(tex);
 const level197=vehicleTier197Want(tex);
 tex.userData.tier196.level=level197;
 if(level197>=1&&(ordinary235||tex.mipmaps?.length>level197))vehicleTier196Slice(tex,level197); /*census235*/
 return true;
}
async function setVehicleTextureTier196(level,assembly){
 level=assembly==='booster'?Math.max(0,Math.min(2,level|0)):(level===0?0:1);
 if(assembly==='booster'||assembly==='upper')vehicleTier197Desired[assembly]=level;
 else{vehicleTier197Desired.booster=level===0?0:2;vehicleTier197Desired.upper=level;}
 /*197: a request arriving mid-swap was dropped (returned the
  * in-flight promise), leaving full 4096 resident far away or far
  * tier close up until the next camera-mode change. Queue it. */
 if(vehicleTier196Promise)return vehicleTier196Promise; /*desired recorded; finally re-runs mismatch*/
 /*197: global level alone hid per-texture mismatch (late-staged
  * vehicle, partial failure). Only textures not already at the
  * requested level reload; none mismatched = no package re-read. */
 /*197 integrity: context restore can refill a far-tier texture
  * full-size while its level still says far (Heavy gate: booster
  * level1 w4096 resident 234.7). Image dims are truth; mismatch
  * re-runs the swap via the distance poll. */
 const todo=vehicleTier197Todo(); /*198 idle-pad backoff/failedWant aware*/
 if(!todo.length)return {level:vehicleTier196Level,desired:{...vehicleTier197Desired},
  textures:vehicleTier196Tex.size,changed:0};
 vehicleTier196Promise=(async()=>{
  let changed=0;
  const byKind=new Map();
  for(const tex of todo){
   const a=tex.userData.tier196;
   if(!byKind.has(a.kind))byKind.set(a.kind,[]);
   byKind.get(a.kind).push(tex);
  }
  for(const [kind,list] of byKind){
   try{
    const blob=await readParts(kind);
    const fresh=await load(blob,null,{restoreParse191:true});
    try{
     const byHash=new Map(),byIndex235=new Map();
     for(const tex of collectTextures191(fresh.scene)){
      const link=fresh.parser?.associations?.get(tex),def=fresh.parser?.json?.textures?.[link?.textures],srcIdx235=texDefSource190(def),hash=fresh.__imageHashes?.[srcIdx235];
      /*census235 ordinary fallback src carries a bitmap, no mips;
       * index address works when dedupe hashes are unavailable
       * (no crypto.subtle on an insecure origin) */
      if(tex.mipmaps?.length||(!tex.isCompressedTexture&&(tex.image||tex.source?.data)?.width)){
       if(hash&&!byHash.has(hash))byHash.set(hash,tex);
       if(Number.isInteger(srcIdx235)&&!byIndex235.has(srcIdx235))byIndex235.set(srcIdx235,tex);}
     }
     for(const tex of list){
      const src=byHash.get(tex.userData.tier196.hash)||byIndex235.get(tex.userData.tier196.imageIndex235);
      if(!src||(!src.mipmaps?.length&&!(src.image||src.source?.data)?.width)){tex.userData.tier196.failedWant=vehicleTier197Want(tex);vehicleTier196Stats.upgradeFailures++;continue;} /*198 idle-pad: never reparse for a hash that is not there*/
      tex.mipmaps=src.mipmaps||[];tex.image=src.image;
      if(tex.source)tex.source.data=src.source?.data||src.image;
      const texLevel=vehicleTier197Want(tex);
      if(texLevel>=1)vehicleTier196Slice(tex,texLevel);
      /*197 dispose+upload at the new size (immutable texStorage),
       * then release CPU mips; release re-prices gpuBytes191 from
       * the resident chain, so census moves with the tier. */
      reuploadResized197(tex);
      const address={kind,hash:tex.userData.tier196.hash,imageIndex235:tex.userData.tier196.imageIndex235}; /*census235*/
      if(tex.isCompressedTexture)releaseCpuMips191(tex,address);else releaseCpuOrdinary235(tex,address); /*census235*/
      tex.userData.tier196.level=texLevel;
      delete tex.userData.tier196.failedWant;
      changed++;
     }
    }finally{disposeAssetScenes([fresh.scene]);}
   vehicleTier197FailAt.delete(kind);
   }catch(e){vehicleTier196Stats.upgradeFailures++;vehicleTier197FailAt.set(kind,{at:Date.now(),booster:vehicleTier197Desired.booster,upper:vehicleTier197Desired.upper});console.warn('196 vehicle tier',kind,e.message);} /*198 idle-pad 30s kind backoff*/
  }
  if(changed){
   if(level===0)vehicleTier196Stats.upgrades++;else vehicleTier196Stats.downgrades++;
  }
  const levels=[...vehicleTier196Tex].map(tex=>tex.userData?.tier196?.level);
  vehicleTier196Level=levels.length&&levels.every(l=>l===levels[0])?levels[0]:'mixed';
  return {level:vehicleTier196Level,desired:{...vehicleTier197Desired},
   textures:vehicleTier196Tex.size,changed};
 })().finally(()=>{
  vehicleTier196Promise=null;
  /*197 a request recorded mid-swap (desired changed) re-runs here;
   * the 1 s distance poll is the backstop retry. */
  if(vehicleTier197Todo().length) /*198 idle-pad: backed-off/failedWant mismatch does not re-run*/
   setVehicleTextureTier196(vehicleTier197Desired.upper,'upper').catch(()=>{});
 });
 return vehicleTier196Promise;
}
function vehicleTextureTierReport196(){
 let resident=0,full=0;const dims=[];
 for(const tex of vehicleTier196Tex){resident+=texBytes191(tex);
  const a=tex.userData?.tier196;if(a&&Math.max(a.fullWidth,a.fullHeight)>=4096)full+=Math.round(a.fullWidth*a.fullHeight*4/3);
  dims.push({assembly:a?vehicleTier197Assembly(a.kind):null,level:a?.level??null,
   w:tex.image?.width||null,h:tex.image?.height||null,
   miB:Math.round(texBytes191(tex)/10485.76)/100});}
 const _lv=dims.map(d=>d.level);
 return {level:_lv.length&&_lv.every(l=>l===_lv[0])?_lv[0]:'mixed',desired:{...vehicleTier197Desired}, /*197 merge report actual per-texture level*/
  textures:vehicleTier196Tex.size,
  residentMiB:Math.round(resident/10485.76)/100,fullMiB:Math.round(full/10485.76)/100,
  dims,tierBackoffKinds:vehicleTier197FailAt.size,...vehicleTier196Stats}; /*198 idle-pad*/
}
async function stageUpload191(textures,addressFor){
 if(!activeRenderer?.initTexture)return {uploaded:0,bytes:0,releasedBytes:0,batches:0};
 let uploaded=0,bytes=0,releasedBytes=0,batches=0,batchBytes=0;
 /*census235 two-phase: upload every texture before releasing any
  * CPU payload — sibling textures can share one decoded bitmap
  * (shareCanonicalImages), and releasing/closing it after the
  * first upload would leave the sibling uploading a closed image.
  * Ordinary RGBA fallback textures now CPU-release too. */
 const staged235=[];
 for(const tex of textures){
  const b=texBytes191(tex);
  if(batchBytes>0&&batchBytes+b>16*1048576){batches++;batchBytes=0;await new Promise(r=>setTimeout(r,0));}
  const address=addressFor?.(tex);
  if(address)vehicleTier196Register(tex,address); /*196 far tier slices before first upload*/
  try{activeRenderer.initTexture(tex);uploaded++;bytes+=texBytes191(tex);batchBytes+=b;}catch(e){console.warn('191 staged upload',e.message);continue;}
  if(address)staged235.push([tex,address]);
 }
 for(const [tex,address] of staged235)
  releasedBytes+=tex.isCompressedTexture?releaseCpuMips191(tex,address):releaseCpuOrdinary235(tex,address);
 if(batchBytes)batches++;
 return {uploaded,bytes,releasedBytes,batches};
}
let restore191Queued199=null;
async function restoreReleased191(onlyEvicted197,onlyTex199){
 if(restore191Promise){if(!onlyTex199)restore191Queued199={onlyEvicted197};return restore191Promise;} /*199 a targeted restore in flight must not swallow a later all/evicted restore (context loss)*/
 const entries197=[...released191].filter(([tex])=>(!onlyTex199||tex===onlyTex199)&&(!onlyEvicted197||tex.userData?.evicted197));
 if(!entries197.length)return {restored:0};
 /*197 app calls restore on context LOST and restored. Uploading
  * (or CPU-releasing) while lost marks versions uploaded with no
  * GL data behind them; defer until the restored call. */
 try{if(activeRenderer?.getContext?.()?.isContextLost?.())return {restored:0,deferred:true};}catch(e){}
 restore191Promise=(async()=>{
  const byKind=new Map(),byUrl=new Map();
  for(const [tex,a] of entries197){const m=a.url?byUrl:byKind,k=a.url||a.kind;if(!m.has(k))m.set(k,[]);m.get(k).push([tex,a]);}
  let restored=0;
  /*197 upload now + release CPU mips again: 191 restore left every
   * refilled chain CPU-resident forever (orbit cpu 173 MiB after a
   * pad context loss), double-counting census wider. Far-tier
   * vehicle textures slice before upload. */
  const finish197=(tex,address)=>{
   if(tex.userData)delete tex.userData.evicted197;
   const tier=tex.userData?.tier196;
   const wantTier=tier?vehicleTier197Want(tex):0;
   if(tier&&wantTier>=1&&tex.mipmaps?.length>wantTier){
    vehicleTier196Slice(tex,wantTier);tier.level=wantTier;
   }
   reuploadResized197(tex);
   released191.delete(tex);
   if(address.ordinary192)releaseOrdinary192(tex,address.url);
   else if(tex.isCompressedTexture)releaseCpuMips191(tex,address);
   else releaseCpuOrdinary235(tex,address); /*census235*/
   restored++;
  };
  for(const [url,list] of byUrl){
   try{
    if(list[0][1].ordinary192){ /*192 JPG fallback restore*/
     const img=await new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=url;}).catch(()=>null);if(!img)continue;
     for(const [tex,a] of list){tex.image=img;if(tex.source)tex.source.data=img;finish197(tex,{url,ordinary192:true});}
     continue;
    }
    const fresh=await loadKTX2Texture(url,true);if(!fresh)continue;
    for(const [tex] of list){tex.mipmaps=fresh.mipmaps;tex.image=fresh.image;if(tex.source)tex.source.data=fresh.source?.data||fresh.image;finish197(tex,{url});}
   }catch(e){console.warn('197 texture restore',url,e.message);}
  }
  for(const [kind,list] of byKind){
   try{
    const blob=await readParts(kind);const fresh=await load(blob,null,{restoreParse191:true});
    try{
     const byHash=new Map(),byIndex235=new Map();
     for(const tex of collectTextures191(fresh.scene)){
      const link=fresh.parser?.associations?.get(tex),def=fresh.parser?.json?.textures?.[link?.textures],srcIdx235=texDefSource190(def),hash=fresh.__imageHashes?.[srcIdx235];
      /*census235 ordinary bitmap src; index address without hashes*/
      if(tex.mipmaps?.length||(!tex.isCompressedTexture&&(tex.image||tex.source?.data)?.width)){
       if(hash&&!byHash.has(hash))byHash.set(hash,tex);
       if(Number.isInteger(srcIdx235)&&!byIndex235.has(srcIdx235))byIndex235.set(srcIdx235,tex);}
     }
     for(const [tex,a] of list){const src=byHash.get(a.hash)||byIndex235.get(a.imageIndex235);if(!src)continue;tex.mipmaps=src.mipmaps||[];tex.image=src.image;if(tex.source)tex.source.data=src.source?.data||src.image;finish197(tex,{kind,hash:a.hash,imageIndex235:a.imageIndex235,ordinary235:a.ordinary235});}
    }finally{disposeAssetScenes([fresh.scene]);}
   }catch(e){console.warn('197 texture restore',kind,e.message);}
  }
  return {restored,remaining:released191.size};
 })().finally(()=>{restore191Promise=null;if(restore191Queued199){const q=restore191Queued199;restore191Queued199=null;restoreReleased191(q.onlyEvicted197).catch(()=>{});}});
 return restore191Promise;
}
function releasedReport191(){return {released:released191.size,bytes:[...released191.keys()].reduce((n,t)=>n+texBytes191(t),0)};}
/*197 evict a root's GPU textures before entry (pad/orbit
 * residency): only textures with a 191 restore address
 * (package kind+hash or URL) and CPU mips already released
 * are disposed; census prices evicted197 at 0 GPU bytes.
 * Restore: needsUpdate guard / restoreReleased191 refills
 * from the address and clears evicted197 (finish197).
 * Textures without an address stay resident (never lose
 * the only copy). */
function evictRootTextures197(root,kindRe197){
 let evicted=0,bytes=0,kept=0;
 for(const tex of collectTextures191(root)){
  if(tex.userData?.evicted197)continue;
  if(kindRe197&&!kindRe197.test(tex.userData?.restore191?.kind||'')){kept++;continue;}
  const addr=tex.userData?.restore191;
  const cpuReleased=!tex.mipmaps?.length&&!(tex.image?.data?.byteLength>0);
  if(!addr||(!addr.kind&&!addr.url)||!cpuReleased){kept++;continue;}
  bytes+=texBytes191(tex);
  try{tex.dispose?.();}catch(e){}
  /*201 owner200 Pe[0].width at return coast: dispose drops the GL
   * allocation but version stays >0, so a still-visible evicted
   * mesh re-uploads empty CPU mips next frame (three uploadTexture
   * Pe[0].width) and the frame throws / clock freezes. Version 0
   * = never uploaded: renderer binds incomplete, no upload attempt;
   * restore finish197 bumps needsUpdate after refilling mips. */
  tex.version=0;
  tex.userData.evicted197=true;
  released191.set(tex,addr);guardReleased191(tex);
  evicted++;
 }
 return {evicted,kept,miB:Math.round(bytes/10485.76)/100};
}
/*census234 cold-texture CPU eviction: the cold manager GPU-disposes
 * exclusive distance-hidden textures, but CPU payload (decoded
 * bitmap / mip chain) stayed resident and census kept pricing the
 * GPU copy too — separation census 2,371 MiB. With a 191 restore
 * address (package kind+hash or URL) the CPU copy is droppable:
 * restoreReleased191 refills it via the needsUpdate guard when the
 * mesh is wanted again. No address = only copy, kept untouched.
 * Caller (cold manager) guarantees exclusive-cold (not shared with
 * any used mesh). Returns dropped CPU bytes. */
function evictColdTexture234(tex){
 const addr=tex?.userData?.restore191;
 if(!tex?.isTexture||!addr||(!addr.kind&&!addr.url)||tex.userData.evicted197)return 0;
 let bytes=0;const d=texDim190(tex);
 if(Array.isArray(tex.mipmaps)&&tex.mipmaps.length){
  bytes=tex.mipmaps.reduce((n,m)=>n+(m?.data?.byteLength||0),0);tex.mipmaps=[];}
 const img=tex.image||tex.source?.data;
 if(img&&(img.src||img.tagName||(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap))){
  bytes+=Math.round((img.width||0)*(img.height||0)*4);
  if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)try{img.close();}catch(e){}
  tex.image={width:d?.width||img.width,height:d?.height||img.height};
  if(tex.source)tex.source.data=tex.image;
 }
 tex.version=0; /*201 empty payload must never re-upload*/
 tex.userData.evicted197=true;
 released191.set(tex,addr);guardReleased191(tex);
 return bytes;
}
/*195b geometry CPU array release after GPU upload. Census wider
 * counted geometry twice (GPU buffers + retained CPU attribute
 * arrays, ~104 MiB each at pad). Hot package geometry (site +
 * booster; upper/Dragon excluded — breakup, cabin and return
 * readers need its CPU arrays) releases its attribute/index
 * arrays once three confirms upload via onUploadCallback.
 * r180 BufferAttribute.count is a stored own property, so draw
 * counts, groups and precomputed bounds survive an emptied
 * array; the GPU buffer is untouched. Restore address is the
 * package identity already on the geometry (assembly+key+kind):
 * original packages restore selectively from verified accessor
 * ranges (direct), meshopt gpu-candidates decode only the needed
 * EXT_meshopt_compression bufferViews and slice accessors —
 * never a whole-package parse unless selective restore fails.
 * needsUpdate on a released attribute, context loss/restore and
 * explicit ensureGeometryCpu195 (cold-manager reuse) schedule
 * restore; empty arrays never re-upload as data. Constrained
 * devices only by default (desktop keeps CPU arrays and instant
 * cold-restore); opts.force is the QA/test path. Staged upload:
 * arming forces re-upload in byte-budgeted batches with yields,
 * held while window.__geometryStageHold195 (powered flight). */
const geom195=new Map();let geom195T=null,geom195RestorePromise=null;
const geom195Stats={armed:0,released:0,releasedBytes:0,restored:0,restoreFailures:0,skipped:0,batches:0,superseded:0,meshoptRestores:0,directRestores:0,skipReasons196:{},sliced196:0,derivedKept196:0};
const GEOM195_ATTRS=new Set(['position','normal','tangent','uv','uv1','uv2','uv3','color','skinIndex','skinWeight']);
/*196 eligibility/address/derived audit. 195 merged gate: constrained
 * staging armed 0 / skipped 2387 -- every geometry under lunxRoot
 * rejected, no reason breakdown recorded. Fixes, each preserving the
 * restore contract (package address or no release):
 * - upper + pad assemblies admitted (195 site/booster only; upper
 *   548 prims/30.7 MiB + pad 34/15.9 MiB offline audit). Upper CPU
 *   readers use count/bounds (preserved); array readers restore via
 *   needsUpdate guard, context restore, cold-manager reuse hook.
 *   Skinned prims stay excluded (normalizeSkinWeights mutates the
 *   authored weights in place; a package restore would refill
 *   unnormalized data). Morph excluded (targets have no address).
 * - derived attributes (hardwareFinish instanced stream, uv3 cabin
 *   clone, custom _semantics) no longer reject the geometry: only
 *   package-addressed attributes release, derived streams stay
 *   CPU-resident and are reported, never counted as released.
 * - instanced use no longer rejects: instanceMatrix is a separate
 *   attribute; the shared package attributes upload through the
 *   InstancedMesh draw and onUpload fires on the attribute itself.
 * - shared-backing views (meshopt/direct accessor views into a
 *   bufferView ArrayBuffer, byteOffset!=0 or oversized buffer) no
 *   longer reject: arming slices the view to an exact own buffer
 *   before the forced re-upload, so release actually frees it and
 *   the shared buffer dies with its last sibling slice.
 * - threshold 8192 -> 4096 (small prims are ~1-3 MiB in aggregate;
 *   below that callback/registry cost outweighs residency).
 * - skip reasons histogrammed (skipReasons196) so a future armed-0
 *   names its cause in the report instead of guessing. */
function geometryEligible195(g,meshFlags){
 /* root271 window black hole: the V34 window assembly is resident
  * exterior structure (root242/269), but its geometry was CPU-
  * released after force-upload and the GPU buffer did not survive
  * to the pad/orbit draw — pane posLen 0, state released, restore
  * timed out, red opaque DoubleSide renderOrder99 pane drew zero
  * red pixels after an eye cycle. Seats showed through the shell
  * cutout. Resident structure keeps its CPU arrays (~30 KB/pane)
  * so any GPU dispose/context restore re-uploads instantly. */
 const owner271=meshFlags?.obj;
 if(owner271&&(owner271.userData?.spacecraftGlazing||/V34_Window_|window.*(?:glass|surround|seal|inlay)/i.test(owner271.name||'')))
  return {ok:false,reason:'resident-window-assembly271'};
 const src=g?.userData?.v60StreamSource;
 if(!src||!['site','booster','upper','pad'].includes(src.assembly)||!src.key||!src.kind)return {ok:false,reason:'no-package-address'};
 if(src.kind.includes('gpu-candidate')&&!src.meshopt)return {ok:false,reason:'meshopt-address-missing'};
 if(!src.kind.includes('gpu-candidate')&&!src.direct&&src.assembly!=='pad')return {ok:false,reason:'direct-address-missing'};
 if(meshFlags&&(meshFlags.skinned||meshFlags.morph))return {ok:false,reason:'skinned-morph'};
 if(!g.attributes?.position||Object.keys(g.morphAttributes||{}).length)return {ok:false,reason:'morph-or-no-position'};
 if(g.attributes.skinIndex||g.attributes.skinWeight)return {ok:false,reason:'skinned-attributes'};
 if(!g.boundingSphere||!Number.isFinite(g.boundingSphere.radius)||!g.boundingBox)return {ok:false,reason:'bounds-not-precomputed'};
 const addressed=src.meshopt?.attributes||src.direct?.attributes||null;
 let bytes=0,derivedBytes=0;const attrs=[],derived=[];
 const check=(a,name)=>{
  if(!a||a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||a.isGLBufferAttribute)return false;
  if(a.usage!==undefined&&a.usage!==35044)return false; /* StaticDrawUsage only */
  const arr=a.array;
  if(!arr||!ArrayBuffer.isView(arr)||arr instanceof DataView)return false;
  if(a.count*a.itemSize!==arr.length)return false; /* released/truncated */
  bytes+=arr.byteLength;attrs.push([name,a]);return true;
 };
 for(const [name,a] of Object.entries(g.attributes)){
  const isPackage=addressed?Object.hasOwn(addressed,name):GEOM195_ATTRS.has(name);
  if(!isPackage){derived.push(name);derivedBytes+=a?.array?.byteLength||0;continue;}
  if(!check(a,name))return {ok:false,reason:'attribute-layout:'+name};
 }
 if(!attrs.some(([n])=>n==='position'))return {ok:false,reason:'position-not-addressed'};
 const indexAddressed=addressed?!!(src.meshopt?src.meshopt.index:src.direct?.index):!!g.index;
 if(g.index&&indexAddressed&&!check(g.index,'@index'))return {ok:false,reason:'index-layout'};
 if(g.index&&!indexAddressed){derived.push('@index');derivedBytes+=g.index.array?.byteLength||0;}
 if(bytes<1024)return {ok:false,reason:'below-threshold',bytes}; /*197 merge: 4096->1024, small prims aggregate ~1 MiB and force-upload now releases them*/
 return {ok:true,bytes,attrs,derived,derivedBytes,address:{assembly:src.assembly,key:src.key,kind:src.kind,meshopt:!!src.meshopt,direct:!!src.direct}};
}
function guardGeomAttr195(g,attr){
 if(attr.__geom195Guard)return;attr.__geom195Guard=true;
 Object.defineProperty(attr,'needsUpdate',{configurable:true,get(){return false;},
  set(v){if(v)restoreGeometryCpu195([g],{rearm:'upload'}).catch(e=>console.warn('195 geometry restore',e.message));}});
}
function releaseGeom195(g,entry){
 if(entry.state!=='armed')return;
 for(const [,a] of entry.attrs){
  if(a.array?.length)a.array=new a.array.constructor(0);
  guardGeomAttr195(g,a);
 }
 entry.state='released';entry.gpuDisposed=false;
 g.userData.cpuRelease195={...entry.address,bytes:entry.bytes,state:'released'};
 geom195Stats.released++;geom195Stats.releasedBytes+=entry.bytes;
}
function armGeom195(g,entry,forceUpload){
 /*196 slice shared-backing views to exact own buffers before the
  * forced re-upload: release then frees real bytes, and the
  * original bufferView backing is collectable once its last
  * sibling view has sliced. Same bytes, same attribute object
  * (vehicle-batch exact-geometry proof re-runs on revision). */
 for(const [,a] of entry.attrs){
  const arr=a.array;
  if(arr&&(arr.byteOffset!==0||arr.buffer.byteLength!==arr.byteLength)){a.array=arr.slice();geom195Stats.sliced196++;}
 }
 if(entry.derived?.length)geom195Stats.derivedKept196+=entry.derived.length;
 entry.state='armed';entry.uploaded=new Set();
 g.userData.cpuRelease195={...entry.address,bytes:entry.bytes,state:'armed'};
 for(const [,a] of entry.attrs){
  const prev=a.onUploadCallback;
  a.onUpload(function(){if(prev)prev();entry.uploaded.add(a);
   if(entry.uploaded.size>=entry.attrs.length)releaseGeom195(g,entry);});
 }
 if(!entry.disposeHooked&&g.addEventListener){
  entry.disposeHooked=true;
  g.addEventListener('dispose',()=>{entry.gpuDisposed=true;
   /* Cold CPU eviction drops attributes={} after dispose: that
    * path owns restore, our registry entry is superseded. GPU-only
    * dispose keeps attributes; restore is triggered by reuse
    * (ensureGeometryCpu195), needsUpdate or context restore, so
    * hidden detail does not re-add CPU residency while cold. */
   if(!g.attributes?.position){geom195.delete(g);geom195Stats.superseded++;}});
 }
 if(forceUpload)for(const [,a] of entry.attrs)a.needsUpdate=true;
}
/* Collect + arm eligible package geometry under roots, staged:
 * largest first, <=batchBytes of forced re-upload per task with
 * a yield between batches, held during powered flight. Returns
 * a promise for the staging report; release itself completes on
 * each geometry's next draw (onUpload), so culled detail stays
 * CPU-resident until it actually renders. */
async function stageGeometryCpu195(T,roots,opts={}){
 if(T)geom195T=T;
 /*196 desktop + constrained: staged batches + powered-flight hold
  * make the release safe on desktop too (restore address, context
  * restore and cold-reuse hooks are device-independent); the wider
  * census counts the CPU copy on every device. ?geomcpu=0 opt-out. */
 if(!opts.force&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('geomcpu')==='0')
  return {skipped:'opt-out',armed:0,bytes:0};
 const flags=new Map();
 for(const root of roots||[])walk98(root,o=>{
  if(!o.geometry)return;
  let f=flags.get(o.geometry);
  if(!f){f={skinned:false,instanced:false,morph:false,obj:o};flags.set(o.geometry,f);}
  if(o.isSkinnedMesh)f.skinned=true;
  if(o.isInstancedMesh)f.instanced=true;
  if(o.morphTargetInfluences)f.morph=true;
 });
 /*196 slice every shared-backing attribute view to an exact own
  * buffer, eligible or not: a below-threshold/derived sibling view
  * otherwise keeps the whole GLB bufferView backing alive after
  * its released siblings free their views (pad census
  * backingExtra 20 MiB). Same bytes/values; interleaved streams
  * keep their shared InterleavedBuffer untouched. */
 for(const g of flags.keys()){
  const lists=[Object.values(g.attributes||{}),g.index?[g.index]:[],
   ...Object.values(g.morphAttributes||{})];
  for(const list of lists)for(const a of list){
   const arr=a?.array;
   if(arr&&ArrayBuffer.isView(arr)&&!(arr instanceof DataView)&&!a.isInterleavedBufferAttribute
      &&arr.length&&(arr.byteOffset!==0||arr.buffer.byteLength!==arr.byteLength)){
    a.array=arr.slice();geom195Stats.sliced196++;}
  }
 }
 const candidates=[];
 for(const [g,f] of flags){
  if(geom195.has(g)&&geom195.get(g).state!=='restored')continue;
  const e=geometryEligible195(g,f);
  if(!e.ok){geom195Stats.skipped++;
   const r=e.reason||'unknown';geom195Stats.skipReasons196[r]=(geom195Stats.skipReasons196[r]||0)+1;continue;}
  candidates.push([g,e]);
 }
 candidates.sort((a,b)=>b[1].bytes-a[1].bytes);
 for(const [g,e] of candidates)e.obj=flags.get(g)?.obj||null; /*197 force-upload representative*/
 const batchBytes=opts.batchBytes>0?opts.batchBytes:(memoryConstrainedDevice()?4*1048576:8*1048576);
 let armed=0,bytes=0,batch=0,batches=0;
 for(const [g,e] of candidates){
  while(typeof window!=='undefined'&&window.__geometryStageHold195&&!opts.ignoreHold)
   await new Promise(r=>setTimeout(r,250));
  if(batch>0&&batch+e.bytes>batchBytes){batches++;batch=0;await new Promise(r=>setTimeout(r,0));}
  const entry={...e,state:'new',uploaded:new Set(),disposeHooked:false,gpuDisposed:false};
  geom195.set(g,entry);
  armGeom195(g,entry,true);
  armed++;bytes+=e.bytes;batch+=e.bytes;geom195Stats.armed++;
 }
 if(batch)batches++;
 geom195Stats.batches+=batches;
 /*197 merge force-upload: armed geometries release CPU arrays
  * only on their next draw (onUpload). Culled cabin/interior/
  * far-side prims never draw at pad/orbit, so ~28.5 MiB CPU
  * copy stayed resident forever (armed 573 at pad census).
  * Draw clones (shared geometry, override shader touching
  * every package attribute) to a 4x4 target in batches; the
  * real GPU buffers upload once, onUpload releases CPU, and
  * the first real draw reuses the same buffers. No visual
  * change: temp scene, state restored, held in powered flight
  * like staging. WebGPU/context-lost: skip, draw-release as
  * before. */
 let forceUploaded=0;
 try{forceUploaded=await forceUploadArmed197(T,candidates,opts);}catch(e){console.warn('197 geometry force-upload',e.message);}
 return {armed,bytes,batches,candidates:candidates.length,forceUploaded};
}
async function forceUploadArmed197(T,candidates,opts={}){
 const r=activeRenderer;
 if(!r?.isWebGLRenderer||!r.render||!T?.Scene||!T?.PerspectiveCamera||!T?.WebGLRenderTarget||!T?.ShaderMaterial)return 0;
 if(r.getContext?.()?.isContextLost?.())return 0;
 const pending=candidates.filter(([g,e])=>e.obj&&geom195.get(g)?.state==='armed');
 if(!pending.length)return 0;
 const scene=new T.Scene();
 const cam=new T.PerspectiveCamera(60,1,.01,1000);cam.position.set(0,0,10);cam.layers.enableAll();
 const mat=new T.ShaderMaterial({
  vertexShader:'attribute vec3 tangent;attribute vec2 uv1;attribute vec2 uv2;attribute vec2 uv3;attribute vec3 color;varying float v197;void main(){v197=normal.x+uv.x+uv1.x+uv2.x+uv3.x+color.x+tangent.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying float v197;void main(){gl_FragColor=vec4(v197*0.0,0.0,0.0,1.0);}',
  depthTest:false,depthWrite:false});
 const rt=new T.WebGLRenderTarget(4,4);
 const prevRT=r.getRenderTarget?r.getRenderTarget():null;
 let done=0;
 try{
  for(let i=0;i<pending.length;i+=48){
   while(typeof window!=='undefined'&&window.__geometryStageHold195&&!opts.ignoreHold)
    await new Promise(res=>setTimeout(res,250));
   if(r.getContext?.()?.isContextLost?.())break;
   scene.clear();
   for(const [g,e] of pending.slice(i,i+48)){
    if(geom195.get(g)?.state!=='armed')continue;
    /*197 fresh object, never clone: authored objects may carry
     * custom matrixWorld (floating origin) whose clone broke
     * render (determinantAffine is not a function, gate197). */
    let clone;
    try{
     if(e.obj.isInstancedMesh&&T.InstancedMesh){clone=new T.InstancedMesh(g,mat,e.obj.count);clone.instanceMatrix=e.obj.instanceMatrix;if(e.obj.instanceColor)clone.instanceColor=e.obj.instanceColor;}
     else if(e.obj.isPoints&&T.Points)clone=new T.Points(g,mat);
     else if(e.obj.isLine&&T.Line)clone=new T.Line(g,mat);
     else if(T.Mesh)clone=new T.Mesh(g,mat);
     else continue;
    }catch(err){continue;}
    clone.visible=true;clone.frustumCulled=false;
    clone.castShadow=false;clone.receiveShadow=false;
    scene.add(clone);done++;
   }
   try{r.setRenderTarget(rt);r.render(scene,cam);}
   catch(err){console.warn('197 geometry force-upload batch',err.message);}
   await new Promise(res=>setTimeout(res,0));
  }
 }finally{
  try{r.setRenderTarget(prevRT);}catch(e){}
  try{rt.dispose();mat.dispose();}catch(e){}
 }
 geom195Stats.forceUploaded197=(geom195Stats.forceUploaded197||0)+done;
 return done;
}
/* Meshopt selective restore: decode only the bufferViews the
 * released accessors live in, slice exact accessor bytes. The
 * address (view/offset/length/type) was captured at loadAssembly
 * from the parser JSON; decoded views live only for this job. */
async function restoreMeshopt195(T,kind,targets){
 const blob=await readParts(kind);
 const bin=await glbBinaryRange(blob);
 const head=new DataView(await blob.slice(0,20).arrayBuffer());
 const jsonLength=head.getUint32(12,true);
 const json=JSON.parse(await blob.slice(20,20+jsonLength).text());
 const {MeshoptDecoder}=await importModule('three/addons/libs/meshopt_decoder.module.js');
 await MeshoptDecoder.ready;
 const views=new Map();
 async function decodedView(index){
  if(views.has(index))return views.get(index);
  const view=json.bufferViews?.[index],ext=view?.extensions?.EXT_meshopt_compression;
  if(!ext)throw Error('195 meshopt view missing '+index);
  const source=new Uint8Array(await blob.slice(bin.offset+ext.byteOffset,bin.offset+ext.byteOffset+ext.byteLength).arrayBuffer());
  const target=new Uint8Array(ext.count*ext.byteStride);
  MeshoptDecoder.decodeGltfBuffer(target,ext.count,ext.byteStride,source,ext.mode,ext.filter);
  views.set(index,target);return target;
 }
 const prepared=[];
 for(const [g,entry] of targets){
  const addr=g.userData.v60StreamSource.meshopt;
  const attributes={};let index=null;
  const build=async(spec)=>{
   const view=await decodedView(spec.view);
   const C=directTypes[spec.componentType];
   if(!C||spec.offset+spec.length>view.byteLength)throw Error('195 meshopt accessor out of range');
   const bytes=view.slice(spec.offset,spec.offset+spec.length);
   return new T.BufferAttribute(new C(bytes.buffer,0,spec.count*spec.itemSize),spec.itemSize,spec.normalized);
  };
  for(const [name,spec] of Object.entries(addr.attributes))attributes[name]=await build(spec);
  if(addr.index)index=await build(addr.index);
  if(!attributes.position)throw Error('195 meshopt position missing');
  prepared.push({g,entry,attributes,index});
 }
 for(const {g,attributes,index} of prepared){
  for(const [name,a] of Object.entries(g.attributes||{}))if(!attributes[name])attributes[name]=a; /*196 derived kept*/
  g.attributes=attributes;g.index=index||g.index;}
 return prepared.length;
}
/*196 pad restore fallback: selective meshopt decode is primary;
 * if it fails (or direct original package), re-parse the exact
 * admitted pad kind and copy attributes by primitive association
 * key. Live mesh/material/transform identities never replaced. */
async function reloadPadGeometry196(T,kind,targets){
 const blob=await readParts(kind);
 const fresh=await load(blob,T,{restoreParse191:true});
 try{
  const byKey=new Map();
  walk98(fresh.scene,o=>{
   if(!o.geometry)return;
   const link=fresh.parser?.associations?.get(o);
   if(link?.meshes===undefined||link?.primitives===undefined)return;
   const key='pad:'+link.meshes+':'+link.primitives;
   if(!byKey.has(key))byKey.set(key,o.geometry);
  });
  let restored=0;
  for(const [key,g] of targets){
   const src=byKey.get(key);
   if(!src?.attributes?.position)throw Error('Pad geometry unavailable '+key);
   const attributes={};
   for(const [name,a] of Object.entries(src.attributes))
    if(g.attributes?.[name]||GEOM195_ATTRS.has(name))attributes[name]=a;
   /* Derived streams on the live geometry survive restore. */
   for(const [name,a] of Object.entries(g.attributes||{}))
    if(!attributes[name])attributes[name]=a;
   g.attributes=attributes;g.index=src.index||g.index;restored++;
  }
  return restored;
 }finally{disposeAssetScenes([fresh.scene]);}
}
async function restoreGeometryCpu195(list,opts={}){
 const wanted=list?[...list]:[...geom195.keys()];
 const targets=wanted.filter(g=>geom195.get(g)?.state==='released');
 if(!targets.length)return {restored:0};
 if(geom195RestorePromise&&!list)return geom195RestorePromise;
 const run=(async()=>{
  const byAssembly=new Map();
  for(const g of targets){
   const entry=geom195.get(g);
   if(!g.attributes?.position){geom195.delete(g);geom195Stats.superseded++;continue;}
   entry.state='restoring';
   if(!byAssembly.has(entry.address.assembly))byAssembly.set(entry.address.assembly,[]);
   byAssembly.get(entry.address.assembly).push([g,entry]);
  }
  let restored=0;
  for(const [assembly,items] of byAssembly){
   try{
    const meshopt=items.filter(([g])=>g.userData.v60StreamSource?.meshopt);
    const direct=items.filter(([g])=>!g.userData.v60StreamSource?.meshopt);
    if(meshopt.length){
     try{restored+=await restoreMeshopt195(geom195T,meshopt[0][1].address.kind,meshopt);geom195Stats.meshoptRestores+=meshopt.length;}
     catch(e){console.warn('195 meshopt selective restore fallback',e.message);
      if(assembly==='pad')await reloadPadGeometry196(geom195T,meshopt[0][1].address.kind,new Map(meshopt.map(([g,e])=>[e.address.key,g])));
      else await reloadAssemblyGeometry(geom195T,assembly,new Map(meshopt.map(([g,e])=>[e.address.key,g])));
      restored+=meshopt.length;}
    }
    if(direct.length){
     if(assembly==='pad')await reloadPadGeometry196(geom195T,direct[0][1].address.kind,new Map(direct.map(([g,e])=>[e.address.key,g])));
     else await reloadAssemblyGeometry(geom195T,assembly,new Map(direct.map(([g,e])=>[e.address.key,g])));
     restored+=direct.length;geom195Stats.directRestores+=direct.length;
    }
    for(const [g,entry] of items){
     if(!g.attributes?.position?.array?.length)throw Error('195 geometry restore empty '+entry.address.key);
     geom195Stats.restored++;
     const fresh=geometryEligible195(g,null);
     if(fresh.ok&&opts.rearm){
      Object.assign(entry,fresh);
      armGeom195(g,entry,opts.rearm==='upload');
     }else{
      entry.state='restored';
      if(g.userData.cpuRelease195)g.userData.cpuRelease195.state='restored';
     }
    }
   }catch(e){
    geom195Stats.restoreFailures++;
    for(const [,entry] of items)entry.state='released';
    console.warn('195 geometry restore',assembly,e.message);
    if(opts.throwOnError)throw e;
   }
  }
  return {restored};
 })();
 if(!list){geom195RestorePromise=run.finally(()=>{geom195RestorePromise=null;});return geom195RestorePromise;}
 return run;
}
/*196 audit: eligibility histogram over roots (or last staged roots
 * via window.__geometryRoots196) with MiB per reason+assembly, so
 * upper/pad/derived residency is named, not guessed. Read-only. */
function geometryAudit196(roots){
 const use=roots||(typeof window!=='undefined'?window.__geometryRoots196:null);
 const out={report:geometryCpuReport195(),roots:{}};
 if(!use)return out;
 for(const [rn,root] of Object.entries(use)){
  if(!root){out.roots[rn]=null;continue;}
  const flags=new Map();
  walk98(root,o=>{if(!o.geometry)return;
   let f=flags.get(o.geometry);
   if(!f){f={skinned:false,instanced:false,morph:false};flags.set(o.geometry,f);}
   if(o.isSkinnedMesh)f.skinned=true;if(o.isInstancedMesh)f.instanced=true;
   if(o.morphTargetInfluences)f.morph=true;});
  const hist={};let total=0;
  for(const [g,f] of flags){
   const e=geometryEligible195(g,f);
   const arrs=new Set();for(const a of Object.values(g.attributes||{}))if(a?.array)arrs.add(a.array);
   if(g.index?.array)arrs.add(g.index.array);
   let bytes=0;for(const a of arrs)bytes+=a.byteLength||0;total+=bytes;
   const src=g.userData?.v60StreamSource;
   const key=(e.ok?'ELIGIBLE':e.reason)+'|'+(src?src.assembly+'/'+(src.meshopt?'meshopt':src.direct?'direct':'noaddr'):'nosrc')
     +(e.derived?.length?'|derived='+e.derived.join(','):'');
   const h=hist[key]||(hist[key]={n:0,miB:0});h.n++;h.miB+=bytes/1048576;
  }
  out.roots[rn]={geometries:flags.size,totalMiB:Math.round(total/10485.76)/100,
   hist:Object.entries(hist).map(([k,v])=>({k,n:v.n,miB:Math.round(v.miB*100)/100}))
    .sort((a,b)=>b.miB-a.miB).slice(0,40)};
 }
 return out;
}
function geometryCpuReport195(){
 let released=0,releasedBytes=0,armed=0,armedBytes=0;
 for(const e of geom195.values()){
  if(e.state==='released'){released++;releasedBytes+=e.bytes;}
  else if(e.state==='armed'){armed++;armedBytes+=e.bytes;}
 }
 return {...geom195Stats,entries:geom195.size,released,releasedBytes,armed,armedBytes};
}
// Selective restoration reads only the original embedded accessor/image bytes.
// Unsupported layouts (sparse, interleaved, compressed, external images) use
// the existing complete-package loader instead. Never retain the parser.
const directSemantics={POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv',TEXCOORD_1:'uv1',TEXCOORD_2:'uv2',TEXCOORD_3:'uv3',COLOR_0:'color',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'};
const directTypes={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
function directView(json,index){
 const v=json.bufferViews?.[index];
 if(!v||v.buffer!==0||v.extensions||!Number.isSafeInteger(v.byteLength)||v.byteLength<1)return null;
 const offset=v.byteOffset||0;
 if(!Number.isSafeInteger(offset)||offset<0||offset+v.byteLength>json.buffers?.[0]?.byteLength)return null;
 return {offset,length:v.byteLength};
}
function directAccessor(json,index,attribute){
 const a=json.accessors?.[index],v=directView(json,a?.bufferView),C=directTypes[a?.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a?.type];
 if(!a||!v||!C||!n||a.sparse||!attribute||attribute.isInterleavedBufferAttribute||attribute.array?.constructor!==C||attribute.itemSize!==n||attribute.count!==a.count||!!attribute.normalized!==!!a.normalized)return null;
 const stride=json.bufferViews[a.bufferView].byteStride,offset=a.byteOffset||0,length=a.count*n*C.BYTES_PER_ELEMENT;
 if((stride&&stride!==n*C.BYTES_PER_ELEMENT)||!Number.isSafeInteger(offset)||offset<0||length!==attribute.array.byteLength||offset+length>v.length)return null;
 return {offset:v.offset+offset,length,componentType:a.componentType,itemSize:n,normalized:!!a.normalized};
}
function directGeometry(parser,o){
 const link=parser.associations?.get(o),p=parser.json.meshes?.[link?.meshes]?.primitives?.[link?.primitives],g=o.geometry;
 if(!p||(p.mode??4)!==4||p.extensions||p.targets)return null;
 const attributes={};
 for(const [semantic,index] of Object.entries(p.attributes||{})){
  const name=directSemantics[semantic];if(!name)continue; /*196 custom semantic: derived, kept resident */
  const a=directAccessor(parser.json,index,g.attributes[name]);if(!a)return null;attributes[name]=a;
 }
 if(!attributes.position)return null; /*196 extra derived attrs on geometry do not void the address */
 const index=p.indices===undefined?null:directAccessor(parser.json,p.indices,g.index);
 if((p.indices!==undefined&&!index)||(p.indices===undefined&&g.index))return null;
 return {attributes,index};
}
/*195b meshopt restore address: accessor -> EXT_meshopt_compression
 * bufferView slice, validated against the live attribute exactly
 * like directAccessor (type/count/itemSize/normalized/stride), so
 * selective decode reproduces the authored arrays byte for byte.
 * Interleaved/sparse/derived layouts return null (geometry stays
 * CPU-resident; no address, no release). */
function meshoptAccessor195(json,index,attribute){
 const a=json.accessors?.[index],v=json.bufferViews?.[a?.bufferView];
 const C=directTypes[a?.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a?.type];
 if(!a||!v?.extensions?.EXT_meshopt_compression||!C||!n||a.sparse||!attribute||attribute.isInterleavedBufferAttribute||attribute.array?.constructor!==C||attribute.itemSize!==n||attribute.count!==a.count||!!attribute.normalized!==!!a.normalized)return null;
 const stride=v.byteStride,offset=a.byteOffset||0,length=a.count*n*C.BYTES_PER_ELEMENT;
 if((stride&&stride!==n*C.BYTES_PER_ELEMENT)||!Number.isSafeInteger(offset)||offset<0||length!==attribute.array.byteLength)return null;
 return {view:a.bufferView,offset,length,componentType:a.componentType,itemSize:n,normalized:!!a.normalized,count:a.count};
}
function meshoptGeometry195(parser,o){
 const link=parser.associations?.get(o),p=parser.json.meshes?.[link?.meshes]?.primitives?.[link?.primitives],g=o.geometry;
 if(!p||(p.mode??4)!==4||p.targets)return null;
 const attributes={};
 for(const [semantic,index] of Object.entries(p.attributes||{})){
  const name=directSemantics[semantic];if(!name)continue; /*196 custom semantic: derived, kept resident */
  const a=meshoptAccessor195(parser.json,index,g.attributes[name]);if(!a)return null;attributes[name]=a;
 }
 if(!attributes.position)return null; /*196 extra derived attrs on geometry do not void the address */
 const index=p.indices===undefined?null:meshoptAccessor195(parser.json,p.indices,g.index);
 if((p.indices!==undefined&&!index)||(p.indices===undefined&&g.index))return null;
 return {attributes,index};
}
function directImage(parser,tex,src){
 if(!parser.textureLoader?.isImageBitmapLoader)return null;
 const link=parser.associations?.get(tex),t=parser.json.textures?.[link?.textures],im=parser.json.images?.[t?.source];
 if(!t||t.extensions||!im||im.uri||!['image/png','image/jpeg'].includes(im.mimeType))return null;
 const v=directView(parser.json,im.bufferView);
 return v?{...v,mimeType:im.mimeType,width:src.data.width,height:src.data.height}:null;
}
// A bounded, lazy reader over content-addressed cached GLB chunks.
// Verify each touched chunk before exposing any slice. Untouched chunks
// are never opened. No whole-package Blob or GLTF parser is created.
async function openVerifiedRangeReader(kind){
 const manifest=assetManifests[kind];
 if(!manifest||!globalThis.crypto?.subtle)throw Error('Verified range manifest unavailable');
 const spans=[];let end=0;
 for(const p of manifest.parts){
  if(!Number.isSafeInteger(p.size)||p.size<=0||!/^part-\d{3}\.bin$/.test(p.path)||!/^([a-f0-9]{64})$/.test(p.sha256))throw Error('Invalid verified range part');
  spans.push({p,start:end,end:end+p.size});end+=p.size;
 }
 if(end!==manifest.bytes)throw Error('Invalid verified range size');
 let store=null;try{if(globalThis.caches)store=await storageDeadline(()=>caches.open('lunx-original-chunks-v1'),4000);}catch{}
 const held=new Map(),limit=memoryConstrainedDevice()?1:2,stats={chunkReads:0,verifiedBytes:0,requestedBytes:0,peakHeldChunks:0};
 async function chunk(p){
  if(held.has(p.sha256)){const b=held.get(p.sha256);held.delete(p.sha256);held.set(p.sha256,b);return b;}
  while(held.size>=limit)held.delete(held.keys().next().value);
  const key=new URL('assets/models/.verified/'+p.sha256,new URL('.',location.href)).href;
  let b=null;
  if(store)try{const hit=await storageDeadline(()=>store.match(key),4000);if(hit)b=await storageDeadline(()=>hit.blob(),4000);}catch{}
  if(!b){const hit=await chunkDBOp('readonly',os=>os.get(p.sha256),4000);if(hit)b=hit instanceof Blob?hit:new Blob([hit]);}
  if(!b)throw Error('Verified range cache miss');
  if(b.size!==p.size)throw Error('Verified range chunk size mismatch');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==p.sha256)throw Error('Verified range chunk hash mismatch');
  stats.chunkReads++;stats.verifiedBytes+=b.size;held.set(p.sha256,b);stats.peakHeldChunks=Math.max(stats.peakHeldChunks,held.size);return b;
 }
 return {size:end,async read(start,stop,type){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(stop)||start<0||stop<start||stop>end)throw Error('Verified byte range out of bounds');
  const parts=[];stats.requestedBytes+=stop-start;
  for(const span of spans){if(span.end<=start||span.start>=stop)continue;const b=await chunk(span.p);parts.push(b.slice(Math.max(start,span.start)-span.start,Math.min(stop,span.end)-span.start));}
  return new Blob(parts,{type});
 },report:()=>({...stats}),close:()=>held.clear()};
}
const readRange=(source,start,end,type)=>source.read?source.read(start,end,type):Promise.resolve(source.slice(start,end,type));
async function glbBinaryRange(blob){
 const header=new DataView(await (await readRange(blob,0,20)).arrayBuffer());
 if(header.byteLength!==20||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==blob.size||header.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid original GLB header');
 const end=20+header.getUint32(12,true),bin=new DataView(await (await readRange(blob,end,end+8)).arrayBuffer());
 if(bin.byteLength!==8||bin.getUint32(4,true)!==0x004e4942||end+8+bin.getUint32(0,true)>blob.size)throw Error('Invalid original GLB binary range');
 return {offset:end+8,length:bin.getUint32(0,true)};
}
/* deep-local-87 hung-bitmap bound: createImageBitmap has no abort;
 * one wedged original-image decode held the serial restore queue
 * (and every decoded bitmap) for the session. Per-image 30 s race
 * over slice+decode with an ownership token — late bitmap closed,
 * never cached. Coded timeout rethrows past the package/full
 * fallbacks so a second parse never stacks on the zombie; restore
 * retry re-requests the same original bytes later. */
let imageDecodeZombie=false;
function boundedImageDecode(slicePromise){
 return new Promise((resolve,reject)=>{
  let decided=false;
  const timer=setTimeout(()=>{
   if(decided)return;decided=true;imageDecodeZombie=true;
   const e=Error('Original image decode timed out');e.code='IMAGE_DECODE_TIMEOUT';reject(e);
  },30000);timer?.unref?.();
  Promise.resolve(slicePromise).then(blob=>{
   if(decided)return; /* late slice: start no decode nobody wants */
   let raw;try{raw=createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});}catch(e){raw=Promise.reject(e);}
   Promise.resolve(raw).then(bmp=>{
    clearTimeout(timer);
    if(decided){imageDecodeZombie=false;bmp.close?.();return;}
    decided=true;resolve(bmp);
   },e=>{
    clearTimeout(timer);
    if(decided){imageDecodeZombie=false;return;}
    decided=true;reject(e);
   });
  },e=>{clearTimeout(timer);if(decided){imageDecodeZombie=false;return;}decided=true;reject(e);});
 });
}
async function restoreDirect(T,blob,targets,images){
 const bin=await glbBinaryRange(blob),prepared=new Map(),decoded=[],imageCache=new Map();let payloadBytes=0;
 function slice(d,type){if(!Number.isSafeInteger(d.offset)||!Number.isSafeInteger(d.length)||d.offset<0||d.length<1||d.offset+d.length>bin.length)throw Error('Original slice out of range');payloadBytes+=d.length;return readRange(blob,bin.offset+d.offset,bin.offset+d.offset+d.length,type);}
 try{
  // Read every slice in byte-offset order. Traverse order alternates
  // between verified 40 MiB cache chunks; with a 1-2 chunk held set
  // that re-reads and re-hashes whole chunks repeatedly — the
  // follow-booster restore that sat behind the overlay for 50 s+.
  // Sorted order touches each chunk once. Exact bytes unchanged.
  const jobs=[];
  for(const dest of targets.values()){
   const d=dest.userData.v60StreamSource.direct;
   if(!prepared.has(dest))prepared.set(dest,{dest,attributes:{},index:null});
   for(const [name,a] of Object.entries(d.attributes))jobs.push({offset:a.offset,kind:'attr',dest,name,d:a});
   if(d.index)jobs.push({offset:d.index.offset,kind:'index',dest,d:d.index});
  }
  const imageJobs=new Map();
  for(const dest of images.values()){
   const d=dest.v60StreamSource.direct,key=d.offset+':'+d.length;
   if(!imageJobs.has(key))imageJobs.set(key,{offset:d.offset,kind:'image',d,dests:[]});
   imageJobs.get(key).dests.push(dest);
  }
  jobs.push(...imageJobs.values());
  jobs.sort((a,b)=>a.offset-b.offset);
  /* Yield between slice batches: a many-slice restore must not hold
     the main thread through whole frames behind a live flight
     (owner log 2026-12-14: p95 frame 848 ms at 299k triangles). */
  let sinceYield=0,yieldAt=performance.now();
  for(const job of jobs){
   if(++sinceYield>=16||performance.now()-yieldAt>12){sinceYield=0;await new Promise(r=>setTimeout(r,0));yieldAt=performance.now();}
   if(job.kind==='image'){
    const data=await boundedImageDecode(slice(job.d,job.d.mimeType));
    imageCache.set(job.d.offset+':'+job.d.length,data);
    if(data.width!==job.d.width||data.height!==job.d.height)throw Error('Original image dimensions changed');
    for(const dest of job.dests)decoded.push({dest,data});
   }else{
    const C=directTypes[job.d.componentType];if(!C)throw Error('Unsupported original accessor');
    const attribute=new T.BufferAttribute(new C(await (await slice(job.d)).arrayBuffer()),job.d.itemSize,job.d.normalized);
    const entry=prepared.get(job.dest);
    if(job.kind==='index')entry.index=attribute;else entry.attributes[job.name]=attribute;
   }
  }
  // Transactional: do not touch live objects until all requested data is valid.
  for(const {dest,attributes,index} of prepared.values()){for(const [n,a] of Object.entries(dest.attributes||{}))if(!attributes[n])attributes[n]=a;dest.attributes=attributes;dest.index=index||dest.index;} /*196 derived kept*/
  for(const {dest,data} of decoded){dest.data=data;dest.needsUpdate=true;}
  return {restored:prepared.size,imagesRestored:decoded.length,payloadBytes,selective:true};
 }catch(e){for(const im of imageCache.values())im.close?.();throw e;}
}
// Load a single original package, independently of the other assemblies.
// A failed parse/assembly must not leave decoded GPU resources alive on
// retry. Deduplicate across all partially reparented scene roots.
function disposeAssetScenes(roots){
 const nodes=new Set(),gs=new Set(),ms=new Set(),ts=new Set();
 for(const root of roots)walk98(root,o=>{
  if(nodes.has(o))return;nodes.add(o);
  if(o.geometry)gs.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
   ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);
  }
 });
 for(const resources of [gs,ms])for(const item of resources)try{item.dispose?.();}catch(e){console.warn('Asset resource cleanup',e.message);}
 /*201 fresh-parse cleanup disposed canonical live textures borrowed
  * via shareCanonicalImages: CPU-released (version0) live texture lost
  * its only GPU copy with no restore trigger (gradient/black rocket),
  * cold-evicted empty-mip copy re-uploaded Pe[0].width. A texture with
  * a 191 restore address / evicted197 / canonical registration is
  * owned by the live scene, not this parse: never dispose it here. */
 let _canon201=null;try{_canon201=new Set([...canonicalTextures.values()].map(r=>r?.deref?.()).filter(Boolean));}catch(e){}
 for(const item of ts){
  if(item.userData?.restore191||item.userData?.evicted197||released191.has(item)||_canon201?.has(item))continue;
  try{item.dispose?.();if((item.isCompressedTexture&&!item.mipmaps?.length)||!item.image)item.version=0;}catch(e){console.warn('Asset resource cleanup',e.message);}
 }
 for(const root of new Set(roots))if(root){root.removeFromParent?.();root.clear?.();}
 return {geometries:gs.size,materials:ms.size,textures:ts.size};
}

/* iOS startup-memory guard (exact-image deduplication).
   The original GLBs embed some byte-identical images more than once.
   GLTFLoader decodes every image entry separately, so on a phone the
   duplicates become separate full-size bitmaps. Before parsing, point
   each duplicate texture at the first byte-identical image entry. The
   geometry, materials, texture identity and resolution are unchanged;
   only redundant decodes are removed. Hashing is sequential, one
   encoded image at a time. */
async function dedupeGLBImages(blob){
 const empty={blob,remapped:0,hashes:[]};
 if(!blob||blob.size<28||!globalThis.crypto?.subtle)return empty;
 const head=new DataView(await blob.slice(0,20).arrayBuffer());
 if(head.getUint32(0,true)!==0x46546c67||head.getUint32(4,true)!==2||head.getUint32(8,true)!==blob.size||head.getUint32(16,true)!==0x4e4f534a)return empty;
 const jsonLength=head.getUint32(12,true),binHeaderAt=20+jsonLength;
 if(binHeaderAt+8>blob.size)return empty;
 const binHead=new DataView(await blob.slice(binHeaderAt,binHeaderAt+8).arrayBuffer());
 if(binHead.getUint32(4,true)!==0x004e4942)return empty;
 const binLength=binHead.getUint32(0,true),binStart=binHeaderAt+8;
 if(binStart+binLength>blob.size)return empty;
 let json;try{json=JSON.parse(await blob.slice(20,20+jsonLength).text());}catch{return empty;}
 if(!Array.isArray(json.images)||!Array.isArray(json.textures)||!Array.isArray(json.bufferViews))return empty;
 const hashes=new Array(json.images.length).fill(null),canonical=new Map(),remap=new Map();
 for(let i=0;i<json.images.length;i++){
  const im=json.images[i],bv=json.bufferViews[im?.bufferView];
  if(im&&!im.uri&&bv&&bv.buffer===0&&Number.isSafeInteger(bv.byteLength)){
   const offset=binStart+(bv.byteOffset||0);
   if(offset<binStart||offset+bv.byteLength>binStart+binLength)continue;
   const digest=await crypto.subtle.digest('SHA-256',await blob.slice(offset,offset+bv.byteLength).arrayBuffer());
   const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
   hashes[i]=hash;
   const key=(json.images[i].mimeType||'')+':'+bv.byteLength+':'+hash;
   if(canonical.has(key))remap.set(i,canonical.get(key));else canonical.set(key,i);
  }
 }
 if(!remap.size)return {blob,remapped:0,hashes};
 let remapped=0;
 for(const tex of json.textures){
  if(remap.has(tex?.source)){tex.source=remap.get(tex.source);remapped++;}
  const basisu=tex?.extensions?.KHR_texture_basisu;
  if(basisu&&remap.has(basisu.source)){basisu.source=remap.get(basisu.source);remapped++;}
 }
 if(!remapped)return {blob,remapped:0,hashes};
 const jsonBytes=new TextEncoder().encode(JSON.stringify(json));
 const paddedLength=Math.ceil(jsonBytes.length/4)*4,total=blob.size-jsonLength+paddedLength;
 const header=new ArrayBuffer(20),hv=new DataView(header);
 hv.setUint32(0,0x46546c67,true);hv.setUint32(4,2,true);hv.setUint32(8,total,true);
 hv.setUint32(12,paddedLength,true);hv.setUint32(16,0x4e4f534a,true);
 const padding=new Uint8Array(paddedLength-jsonBytes.length).fill(0x20);
 return {blob:new Blob([header,jsonBytes,padding,blob.slice(binHeaderAt)],{type:'model/gltf-binary'}),remapped,hashes};
}
/* deep-local-105: canonicalImageData/canonicalTextures hold
 * WeakRefs keyed by image hash / share key, but a dead entry
 * was only ever replaced when its exact key was revisited —
 * across assembly loads with distinct hashes the Maps retained
 * one dead key+WeakRef per image ever seen, unbounded. Sweep
 * dead entries opportunistically once a Map passes 512 entries
 * (live canonicals are never touched; sharing results are
 * unchanged). Retained dead entries are then bounded by 512
 * plus one call's inserts. The no-WeakRef fallback object
 * derefs to its target forever, so it is never swept — that
 * path only runs where WeakRef is unavailable. */
function pruneDeadWeakRefs(map){if(map.size<=512)return 0;let pruned=0;for(const [k,ref] of map)if(!ref?.deref?.()){map.delete(k);pruned++;}return pruned;}
const canonicalImageData=new Map();
/*190 KTX2 textures carry source under KHR_texture_basisu, not texDef.source; hash lookup must follow it or compressed duplicates never share*/
function texDefSource190(texDef){return texDef?.extensions?.KHR_texture_basisu?.source??texDef?.source;}
function texDim190(tex){const d=tex?.image||tex?.source?.data||tex?.mipmaps?.[0];return d&&Number.isFinite(d.width)&&Number.isFinite(d.height)?d:null;}
function shareCanonicalImages(gltf){
 pruneDeadWeakRefs(canonicalImageData);
 const hashes=gltf?.__imageHashes,parser=gltf?.parser;
 if(!hashes?.length||!parser?.json?.textures||!gltf.scene)return 0;
 let shared=0;const seen=new Set();
 walk98(gltf.scene,o=>{
  const materials=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  for(const m of materials)for(const tex of Object.values(m||{})){
   const src=tex?.isTexture?tex.source:null;
   if(!src?.data||tex.isCompressedTexture||seen.has(src))continue;seen.add(src); /*190 compressed sharing is canonical-texture level below*/
   const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
   const hash=hashes[texDefSource190(texDef)];if(!hash)continue;
   const existing=canonicalImageData.get(hash)?.deref?.();
   if(existing&&existing!==src.data&&existing.width===src.data.width&&existing.height===src.data.height){
    src.data.close?.();src.data=existing;src.needsUpdate=true;shared++;
   }else if(!existing||existing.width!==src.data.width||existing.height!==src.data.height){
    canonicalImageData.set(hash,typeof WeakRef==='function'?new WeakRef(src.data):{deref:()=>src.data});
   }
  }
 });
 return shared;
}
/* iPhone pad-arrival crash (2026-12-12): byte-identical images were
   shared as CPU bitmaps, but every distinct THREE.Texture object still
   uploaded its own full GPU copy at the first pad frame. Measured on
   the shipped packages: referenced textures total ~1.93 GiB of
   mipmapped GPU residency, while the same images grouped by exact
   bytes + sampling parameters total ~1.04 GiB. On memory-constrained
   devices, point every material slot at one canonical Texture per
   (image hash, colour space, wrap, filter, transform) group. Same
   real image, same parameters, same resolution — the flown
   spacecraft keeps its full 4K maps; only duplicate GPU uploads are
   removed. Cold/eviction managers already protect any resource a
   warm node still uses, so a shared texture is never released under
   a live assembly. */
const canonicalTextures=new Map();
function textureShareKey(tex,hash){
 const v=(x)=>x?x.x+','+x.y:'';
 /*188 anisotropy excluded from share key: tuneVehicleSampling raises
  * vehicle maps to max anisotropy after sharing, so anisotropy-split
  * duplicates were pure duplicate GPU uploads (residual duplicate
  * residency at pad). Canonical keeps the max anisotropy — quality
  * never lowers. UV transform/channel/wrap/filter stay in key. */
 return [hash,tex.colorSpace||'',tex.wrapS,tex.wrapT,tex.magFilter,tex.minFilter,
  tex.flipY?1:0,tex.channel||0,tex.generateMipmaps?1:0,tex.format,tex.type,
  v(tex.repeat),v(tex.offset),v(tex.center),tex.rotation||0].join('|');
}
function shareIdenticalTextures(gltf,capData){ /*187 capData only constrained; sharing itself is lossless*/
 pruneDeadWeakRefs(canonicalTextures);
 const hashes=gltf?.__imageHashes,parser=gltf?.parser;
 if(!hashes?.length||!parser?.json?.textures||!gltf.scene)return {shared:0,bytesAvoided:0};
 let shared=0,bytesAvoided=0,dataCapped=0;
 /* Phone tier for vehicle DATA maps only (normal/roughness/metalness/
    AO): the 4096px stage-skin data maps tier to 2048px on
    memory-constrained devices (~128 MiB GPU + ~96 MiB CPU). Base
    colour — the LUNX livery — stays at full 4K, and any image also
    used as a colour map is never capped. Detail-only change. */
 const DATA_SLOTS=new Set(['normalMap','roughnessMap','metalnessMap','aoMap','bumpMap','displacementMap']);
 const colorHashes=new Set(),cappedSources=new Set();
 walk98(gltf.scene,o=>{
  const materials=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  for(const m of materials){if(!m)continue;
   for(const [key,tex] of Object.entries(m)){
    if(!tex?.isTexture||DATA_SLOTS.has(key))continue;
    const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
    const hash=hashes[texDefSource190(texDef)];if(hash)colorHashes.add(hash);
   }}
 });
 const capDataMap=(holder,key)=>{
  if(!capData||!DATA_SLOTS.has(key))return; /*187 desktop keeps full data maps*/
  const tex=holder[key],src=tex?.isTexture?tex.source:null,data=src?.data;
  if(tex?.isCompressedTexture)return; /*190 never canvas-cap KTX2*/
  if(!src||!data||cappedSources.has(src)||!Number.isFinite(data.width)||Math.max(data.width,data.height)<=512)return;
  if(!(data.src||data.tagName||(typeof ImageBitmap!=='undefined'&&data instanceof ImageBitmap)))return; /*census235 CPU-released placeholder is not drawable*/
  const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
  if(colorHashes.has(hashes[texDefSource190(texDef)]))return;
  cappedSources.add(src);
  const scale=512/Math.max(data.width,data.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(data.width*scale));canvas.height=Math.max(1,Math.round(data.height*scale));
  canvas.getContext('2d').drawImage(data,0,0,canvas.width,canvas.height);
  data.close?.();src.data=canvas;tex.needsUpdate=true;dataCapped++;
 };
 const replace=(holder,key)=>{
  const tex=holder[key];
  /*190 compressed KTX2 duplicates share one canonical GPU texture too:
    same image hash + sampling/format key, same resolution, lossless.
    Previously isCompressedTexture was excluded, so every duplicate
    KTX2 material slot uploaded its own GPU copy (census 977MiB).*/
  if(!tex?.isTexture||tex.isDataTexture||tex.isRenderTargetTexture||tex.isCanvasTexture||tex.isVideoTexture||tex.isDepthTexture)return;
  const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
  const hash=hashes[texDefSource190(texDef)];if(!hash)return;
  const data=texDim190(tex);
  if(!data)return;
  const shareKey=textureShareKey(tex,hash)+(tex.isCompressedTexture?'|ktx2':'');
  const existing=canonicalTextures.get(shareKey)?.deref?.();
  const exDim=existing?texDim190(existing):null;
  if(existing&&existing!==tex&&exDim&&exDim.width===data.width&&exDim.height===data.height){
   if((existing.anisotropy||1)<(tex.anisotropy||1)){existing.anisotropy=tex.anisotropy;const _empty201=(existing.isCompressedTexture&&!existing.mipmaps?.length)||!existing.image;if(_empty201&&!existing.userData?.restore191)existing.version=0;else existing.needsUpdate=true;} /*188 canonical max anisotropy; 201 empty-payload bump was Pe, restore191 setter refills*/
   holder[key]=existing;tex.dispose?.();shared++;
   bytesAvoided+=Array.isArray(tex.mipmaps)&&tex.mipmaps.length?tex.mipmaps.reduce((n,m)=>n+(m?.data?.byteLength||0),0):Math.round(data.width*data.height*4*4/3);
  }else if(!existing||!exDim){
   canonicalTextures.set(shareKey,typeof WeakRef==='function'?new WeakRef(tex):{deref:()=>tex});
  }
 };
 walk98(gltf.scene,o=>{
  const materials=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  for(const m of materials){
   if(!m)continue;
   for(const key of Object.keys(m)){capDataMap(m,key);replace(m,key);}
   for(const u of Object.values(m.uniforms||{}))if(u&&typeof u==='object')replace(u,'value');
  }
 });
 return {shared,bytesAvoided,dataCapped};
}
/* Phone tier for launch-complex scenery only: the same real pad images,
   capped after decode and before the vehicle assemblies load (512px
   on memory-constrained devices: pad scenery at phone resolution,
   ~269 MiB of mipmapped GPU residency at the old 1024px cap). The flown
   spacecraft is never capped. */
function capSceneTextures(root,maxDimension){
 const sources=new Map();let capped=0,bytesBefore=0,bytesAfter=0;
 walk98(root,o=>{
  const materials=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  for(const m of materials)for(const tex of Object.values(m||{})){
   const src=tex?.isTexture?tex.source:null;
   if(tex?.isCompressedTexture)continue; /*190 KTX2 scenery already GPU-compressed; canvas cap would break it*/
   if(!src?.data||!Number.isFinite(src.data.width)||!Number.isFinite(src.data.height))continue;
   /*census235 CPU-released ordinary placeholder {width,height} is
    * not drawable; its GPU copy is resident and restore-addressed,
    * capping it here would throw drawImage and fail the load. */
   if(!(src.data.src||src.data.tagName||(typeof ImageBitmap!=='undefined'&&src.data instanceof ImageBitmap)))continue;
   if(!sources.has(src))sources.set(src,new Set());
   sources.get(src).add(tex);
  }
 });
 for(const [src,textures] of sources){
  const img=src.data,w=img.width,h=img.height;
  bytesBefore+=w*h*4;
  if(Math.max(w,h)<=maxDimension){bytesAfter+=w*h*4;continue;}
  const scale=maxDimension/Math.max(w,h),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  img.close?.();src.data=canvas;src.needsUpdate=true;
  for(const tex of textures)tex.needsUpdate=true;
  capped++;bytesAfter+=canvas.width*canvas.height*4;
 }
 return {sources:sources.size,capped,bytesBefore,bytesAfter};
}
async function loadAssembly(T,id,onProgress,gpuCandidate=false,opts195={}){
 /*195-A: a far1024 admission failure retries the full GPU package
   once before any original-RGBA fallback, so a missing/corrupt far
   package can never silently re-inflate residency to originals.
   Restore passes kindOverride195 so it reloads the exact admitted
   representation (layout-checked), never a different tier. */
 try{return await loadAssemblyOnce195(T,id,onProgress,gpuCandidate,opts195);}
 catch(e){
  const admitted=opts195.kindOverride195||assemblyKind195(id,gpuCandidate);
  if(gpuCandidate&&id==='site'&&admitted&&admitted.includes('-far1024-')&&!opts195.noFallback195){
   console.warn('195 far1024 site admission failed, full GPU package',e.message);
   return loadAssemblyOnce195(T,id,onProgress,gpuCandidate,{...opts195,kindOverride195:V60_PARTITIONS[id].kind+'-gpu-candidate',noFallback195:true,farFallback195:e.message});
  }
  throw e;
 }
}
async function loadAssemblyOnce195(T,id,onProgress,gpuCandidate=false,opts195={}){
 const p=V60_PARTITIONS[id];if(!p)throw Error('Unknown V60 assembly');
 const kind=opts195.kindOverride195||assemblyKind195(id,gpuCandidate); /*195-A far1024 site every device, vehicle full 4K*/
 // Use canonical original ownership metadata, never candidate-supplied IDs.
 const original=gpuCandidate?await retryAsset(i=>assetResponse(base+p.kind+'/manifest.json',i,r=>r.json())):null;
 if(gpuCandidate&&!validatePartitionManifest(original,id))throw Error('Original ownership metadata invalid');
 const blob=await readParts(kind,onProgress);
 onProgress?.({kind,stage:'parse',assembly:id});
 const gltf=await load(blob,T,{kind191:kind}),manifest=original||assetManifests[kind];
 try{
 if(gpuCandidate&&gltf.parser.json.nodes.length!==manifest.nodes)throw Error('GPU candidate node inventory mismatch');
 const ids=[...manifest.ownership.originalNodes,...manifest.ownership.ancestorOnlyNodes].sort((a,b)=>a-b);
 const owned=new Set(manifest.ownership.originalNodes),objects=new Map();
 for(let i=0;i<ids.length;i++){
  const node=await gltf.parser.getDependency('node',i);
  if(!node)throw Error('Missing assembly node '+ids[i]);objects.set(ids[i],node);
 }
 // Resolve channels BEFORE reparenting and use exact object identity rather
 // than potentially duplicated exporter names across independent packages.
 const reverse=new Map([...objects].map(([id,node])=>[node,id]));
 // Stable original-node / primitive paths, independent of runtime UUIDs.
 // Only ordinary, non-morph, non-interleaved geometry is eligible for
 // CPU payload streaming; keep all unsupported geometry intact.
 const geometrySources=new Map(),imageSources=new Map(),compressedSources=new Map();
 // Keep derivative identity attached to every pageable resource. Compressed
 // offsets cannot be used with the original verified range reader.
 for(const originalId of owned){
  const node=objects.get(originalId);
  /* deep-local-98: mark was hand recursion over the GLB node tree
   * (stack-bound on a deep export, exponential on a shared one).
   * Iterative preorder carrying the same stable path strings, same
   * prune at other assemblies' roots, each node once, capped. */
  function mark(rootNode,rootPath){
   const seenMark=new Set(),stackMark=[{o:rootNode,path:rootPath}];let walkedMark=0;
   while(stackMark.length){
   const itemMark=stackMark.pop(),o=itemMark.o,path=itemMark.path;
   if(!o||typeof o!=='object')continue;
   if(seenMark.has(o)){walkStats98.sharedSkipped++;continue;}
   if(walkedMark>=MAX_WALK98){walkStats98.truncated+=1+stackMark.length;break;}
   seenMark.add(o);walkedMark++;
   if(o!==node&&reverse.has(o))continue;
   const g=o.geometry;
   if(g&&o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!Object.keys(g.morphAttributes||{}).length&&Object.values(g.attributes).every(a=>!a.isInterleavedBufferAttribute&&a.array)&&!g.userData.v60StreamSource){
    const key=originalId+':'+path;g.userData.v60StreamSource={assembly:id,key,kind,direct:gpuCandidate?null:directGeometry(gltf.parser,o),meshopt:gpuCandidate?meshoptGeometry195(gltf.parser,o):null};geometrySources.set(key,g);
   }
   if(o.isMesh){
    const materials=Array.isArray(o.material)?o.material:[o.material];
    materials.forEach((m,i)=>{if(!m)return;for(const [slot,tex] of Object.entries(m)){
     const src=tex?.isTexture?tex.source:null;
     if(!src?.data||src.v60StreamSource||tex.isRenderTargetTexture||tex.isDataTexture||tex.isVideoTexture||tex.isCanvasTexture||tex.isDepthTexture||!Number.isFinite(src.data.width)||!Number.isFinite(src.data.height))continue;
     const key=originalId+':'+path+':'+i+':'+slot;
     if(tex.isCompressedTexture){
      const layout=gpuCandidate?compressedTextureLayout(tex):null;if(!layout)continue;
      src.v60StreamSource={assembly:id,key,kind,direct:null,compressed:true,layout};compressedSources.set(key,tex);
     }else{
      src.v60StreamSource={assembly:id,key,kind,direct:gpuCandidate?null:directImage(gltf.parser,tex,src)};imageSources.set(key,src);
     }
    }});
   }
   const kidsMark=Array.isArray(o.children)?o.children:[];
   for(let i=kidsMark.length-1;i>=0;i--)stackMark.push({o:kidsMark[i],path:path+'.'+i});
   }
  }
  mark(node,'root');
 }
 const clips=gltf.animations.map(clip=>{
  const tracks=[];
  for(const t of clip.tracks){
   const binding=T.PropertyBinding.parseTrackName(t.name),node=T.PropertyBinding.findNode(gltf.scene,binding.nodeName);
   if(!node||!reverse.has(node))throw Error('Unresolved V60 channel '+t.name);
   if(!owned.has(reverse.get(node)))continue; // owner package drives shared ancestor
   const suffix=t.name.slice(binding.nodeName.length);
   if(!suffix.startsWith('.'))throw Error('Unsupported V60 channel '+t.name);
   const copy=t.clone();copy.name=node.uuid+suffix;tracks.push(copy);
  }
  return {name:clip.name,duration:clip.duration,tracks};
 });
 return {id,kind,scene:gltf.scene,objects,owned,manifest,clips,geometrySources,imageSources,compressedSources,bytes:blob.size,loadedSHA256:assetManifests[kind].sha256,farFallback195:opts195.farFallback195||null};
 }catch(e){disposeAssetScenes([gltf.scene]);throw e;}
}
// Restore original attribute buffers from just one verified cached package.
 // Temporary parsed resources are discarded; live mesh identities, material
 // refinements, animation state and world transforms are never replaced.
// Metadata only: never retain a reference to evicted mip payloads.
function compressedTextureLayout(t){
 if(!t?.isCompressedTexture||t.isCompressedArrayTexture||t.isCompressedCubeTexture||t.isCubeTexture||t.isDataArrayTexture||t.isData3DTexture||!Number.isFinite(t.image?.width)||!Number.isFinite(t.image?.height)||!t.mipmaps?.length)return null;
 const levels=[];
 for(const m of t.mipmaps){if(!ArrayBuffer.isView(m.data)||!m.data.byteLength||!Number.isFinite(m.width)||!Number.isFinite(m.height))return null;levels.push([m.width,m.height,m.data.byteLength,m.data.constructor.name]);}
 return JSON.stringify([t.format,t.type,t.image.width,t.image.height,levels]);
}
 async function reloadAssemblyGeometry(T,id,targets,images=new Map(),compressed=new Map()){
  if(imageDecodeZombie){const e=Error('Original image decode still settling');e.code='IMAGE_DECODE_TIMEOUT';throw e;}
  const originalKind=V60_PARTITIONS[id]?.kind;if(!originalKind)throw Error('Unknown restore assembly');
  const kinds=new Set([...targets.values()].map(g=>g.userData?.v60StreamSource?.kind||originalKind).concat([...images.values()].map(s=>s.v60StreamSource?.kind||originalKind),[...compressed.values()].map(e=>e.source.v60StreamSource?.kind||originalKind)));
  if(kinds.size>1)throw Error('Mixed asset representations in restore');
  const kind=kinds.values().next().value||originalKind;
  if(kind!==originalKind&&kind!==originalKind+'-gpu-candidate'&&kind!==originalKind+'-far1024-gpu-candidate')throw Error('Invalid restore representation');
  const gpuCandidate=kind!==originalKind;
  const selective=!gpuCandidate&&!compressed.size&&!!T.BufferAttribute&&[...targets.values()].every(g=>g.userData?.v60StreamSource?.direct)&&[...images.values()].every(s=>s.v60StreamSource?.direct)&&(!images.size||typeof createImageBitmap==='function');
  if(selective&&(targets.size||images.size)){
   try{
    let reader;
    try{
     reader=await openVerifiedRangeReader(kind);
     const result=await restoreDirect(T,reader,targets,images),range=reader.report();
     return {...result,cachedBytes:range.verifiedBytes,range};
    }catch(e){
     if(e&&e.code==='IMAGE_DECODE_TIMEOUT')throw e; /* zombie alive: no second parse */
     console.warn('Verified range unavailable; restoring via verified package',e.message);
    }finally{reader?.close();}
    const blob=await readParts(kind);
    const result=await restoreDirect(T,blob,targets,images);
    return {...result,cachedBytes:assetMetrics[kind]?.cachedBytes||0};
   }catch(e){if(e&&e.code==='IMAGE_DECODE_TIMEOUT')throw e;console.warn('Selective original restore fallback',id,e.message);}
  }
  const part=await loadAssembly(T,id,undefined,gpuCandidate,{kindOverride195:kind,noFallback195:true}); /*195-A restore exact admitted tier*/
  const prepared=[],preparedImages=[],preparedCompressed=[];
  try{
   for(const [key,dest] of targets){
    const src=part.geometrySources.get(key);if(!src?.attributes?.position)throw Error('Original geometry unavailable '+id+':'+key);
    prepared.push({dest,src});
   }
   for(const [key,dest] of images){
    const src=part.imageSources.get(key);
    if(!src?.data)throw Error('Original image unavailable '+id+':'+key);
    preparedImages.push({dest,src});
   }
   for(const [key,entry] of compressed){
    const tex=part.compressedSources.get(key);if(!tex||compressedTextureLayout(tex)!==entry.source.v60StreamSource.layout)throw Error('Compressed mip layout mismatch '+id+':'+key);
    preparedCompressed.push({entry,tex});
   }
   for(const {dest,src} of prepared){const at={...src.attributes};for(const [n,a] of Object.entries(dest.attributes||{}))if(!at[n])at[n]=a;dest.attributes=at;dest.index=src.index||dest.index;dest.morphAttributes=src.morphAttributes;} /*196 derived kept*/
   for(const {dest,src} of preparedImages){dest.data=src.data;dest.needsUpdate=true;}
   for(const {entry,tex} of preparedCompressed){entry.source.data=tex.source.data;for(const t of entry.textures){t.mipmaps=tex.mipmaps;try{t.dispose?.();}catch(e){}t.needsUpdate=true;}entry.source.needsUpdate=true;} /*199 dispose first: a skipped empty-mip upload leaves unallocated texStorage; needsUpdate alone would compressedTexSubImage into it (black forever)*/
   return {restored:prepared.length,imagesRestored:preparedImages.length,compressedRestored:preparedCompressed.length,cachedBytes:assetMetrics[kind]?.cachedBytes||0};
  }finally{
   disposeAssetScenes([part.scene]);
  }
 }
async function loadPartitioned(T,onProgress,gpuCandidate=false){
 const total=gpuCandidate?['site','booster','upper'].reduce((n,id)=>n+GPU_CANDIDATES[assemblyKind195(id,true).replace(/-gpu-candidate$/,'')].bytes,0):171538768; /*195-A admitted far1024 site bytes*/
 const loaded=[],root=new T.Group(),owners=new Map(),clips=new Map(),progress={},cached={},network={},started=performance.now();
 try{
  // Site first, then one stage at a time: no simultaneous 349 MB GLB parse.
  for(const id of ['site','booster','upper']){
   const part=await loadAssembly(T,id,info=>{
    if(info.stage==='parse'){onProgress?.({stage:'parse',assembly:id,completed:loaded.length,steps:3});return;}
    progress[id]=info.done;cached[id]=info.cachedBytes||0;network[id]=info.networkBytes||0;
    onProgress?.({cachedBytes:Object.values(cached).reduce((a,b)=>a+b,0),networkBytes:Object.values(network).reduce((a,b)=>a+b,0),elapsedMs:performance.now()-started,kind:'falcon-v60-partitioned',stage:'download',done:Object.values(progress).reduce((a,b)=>a+b,0),total,part:loaded.length,parts:3,assembly:id});
   },gpuCandidate);
   /* Tower/launch-complex scenery phone tier (not the flown
      spacecraft): cap site images at 1024px before the vehicle
      assemblies decode, so pad-arrival residency does not stack
      full-size scenery under the full-quality vehicle. */
   if(id==='site'&&memoryConstrainedDevice())part.textureCap=capSceneTextures(part.scene,512);
   loaded.push(part);
   onProgress?.({stage:'assembly-ready',assembly:id,completed:loaded.length,steps:3});
   // Yield to the browser after each independent decode; do not stack large
   // temporary ArrayBuffers or monopolize the startup event loop.
   await new Promise(resolve=>setTimeout(resolve,0));
   for(const i of part.owned){if(owners.has(i))throw Error('Duplicate V60 node ownership');owners.set(i,part.objects.get(i));}
  }
  onProgress?.({stage:'assemble',completed:3,steps:3});
  if(owners.size!==7014)throw Error('Incomplete active-scene node ownership '+owners.size);
  // Reassemble original hierarchy with its canonical shared ancestors.
  // Local authored transforms are unchanged (add, not attach).
  const site=loaded[0];root.name='Original V60 streamed scene';
  for(const child of [...site.scene.children])root.add(child);
  for(const part of loaded.slice(1)){
   const reverse=new Map([...part.objects].map(([id,node])=>[node,id]));
   for(const i of part.owned){
    const node=part.objects.get(i),pid=reverse.get(node.parent);
    if(pid===undefined){if(node.parent===part.scene)root.add(node);else throw Error('Missing original parent for '+i);}
    else if(!part.owned.has(pid)){const p=owners.get(pid);if(!p)throw Error('Missing shared ancestor '+pid);p.add(node);}
   }
  }
  for(const part of loaded)for(const clip of part.clips){
   if(!clips.has(clip.name))clips.set(clip.name,{duration:0,tracks:[]});
   const out=clips.get(clip.name);out.duration=Math.max(out.duration,clip.duration);out.tracks.push(...clip.tracks);
  }
  const animations=[...clips].filter(([,c])=>c.tracks.length).map(([name,c])=>new T.AnimationClip(name,c.duration,c.tracks));
  if(animations.length!==41)throw Error('Active launch clip inventory mismatch '+animations.length);
  /*195-D defer engineer frill; clip inventory unchanged (node kept)*/
  const siteFrill195d=(typeof location!=='undefined'&&new URLSearchParams(location.search).get('padfrill')==='1')?null:deferSiteFrill195d(root);
  if(typeof window!=='undefined')window.__siteFrill195d=siteFrill195d;
  updateMatrixWorld98(root,true);
  return {scene:root,animations,partitioned:true,size:total,assemblyReport:loaded.map(p=>({id:p.id,kind:p.kind,bytes:p.bytes,nodes:p.owned.size,clips:p.clips.length,sha256:p.manifest.sha256,loadedSHA256:p.loadedSHA256})),ownerCount:owners.size};
 }catch(e){disposeAssetScenes([root,...loaded.map(p=>p.scene)]);throw e;}
}
async function usePartitionedLaunch(params){
 if(params.get('v60stream')==='1')return true;
 if(params.get('v60stream')==='0'||params.has('launchqa')||params.has('v60'))return false;
 try{const r=await fetchBounded89(base+'v60-streaming-approved.json',{cache:'no-store'}); /* deep-local-89 bounded approval check */if(!r.ok)return false;const m=await r.json();return m.sourceSHA256===DRAGON_SOURCE.masterSHA256&&m.runtimeValidated===true&&m.packages?.every(p=>V60_PARTITIONS[p.id]?.sha===p.sha256)&&m.packages.length===3;}catch{return false;}
}
/* The GLTFLoader build (three r180) creates math objects (Matrix4,
   Sphere, ...) whose prototypes lack methods the newer renderer build
   calls (determinantAffine, intersectsFrustum) — the CI browser job
   died on exactly that. Re-home every imported node's math objects
   into the renderer's THREE classes, copying values. */
function adopt(T,obj){const seen=new WeakSet();walk98(obj,o=>{
 const proto=(v,C)=>{if(v&&C&&C.prototype)Object.setPrototypeOf(v,C.prototype);};
 proto(o.position,T.Vector3);proto(o.scale,T.Vector3);
 proto(o.quaternion,T.Quaternion);proto(o.rotation,T.Euler);
 proto(o.matrix,T.Matrix4);proto(o.matrixWorld,T.Matrix4);
 proto(o.normalMatrix,T.Matrix3);
 if(o.boundingSphere){proto(o.boundingSphere,T.Sphere);proto(o.boundingSphere.center,T.Vector3);}
 if(o.boundingBox){proto(o.boundingBox,T.Box3);proto(o.boundingBox.min,T.Vector3);proto(o.boundingBox.max,T.Vector3);}
 if(o.isMesh){o.frustumCulled=!o.isSkinnedMesh&&!o.isInstancedMesh&&!o.morphTargetInfluences; /* bounds below use active renderer classes */
  // The legacy renderer calls a newer per-object method, absent from r180 GLTFLoader objects.
  if(typeof o.intersectsFrustum!=='function')o.intersectsFrustum=function(f){return f.intersectsObject(this);};
 }
 if(o.geometry){const g=o.geometry;if(seen.has(g))return;seen.add(g);
  /* precompute bounds with renderer classes: the loader geometry's own
     computeBoundingSphere would mint loader-build Sphere objects */
  const pos=g.attributes&&g.attributes.position;
  if(pos&&pos.count){const box=new T.Box3(),v=new T.Vector3();
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);box.expandByPoint(v);}
   g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());}
  else{if(g.boundingSphere){proto(g.boundingSphere,T.Sphere);proto(g.boundingSphere.center,T.Vector3);}
  if(g.boundingBox){proto(g.boundingBox,T.Box3);proto(g.boundingBox.min,T.Vector3);proto(g.boundingBox.max,T.Vector3);}}}
});return obj;}
async function load(blob,T,opts191={}){if(T)geom195T=T; /*195-B geometry restore needs renderer THREE*/const prepared=await dedupeGLBImages(blob); /*187 canonical sharing every device: duplicate GPU uploads were desktop-only residency (2610MiB pad, context lost); same image/params/resolution, data-map cap stays constrained-only*/const l=await loader(),url=URL.createObjectURL(prepared.blob);try{const g=await l.loadAsync(url);g.__imageHashes=prepared.hashes;if(!opts191.restoreParse191){shareCanonicalImages(g);g.__sharedTextures=shareIdenticalTextures(g,memoryConstrainedDevice());}if(T&&g.scene)adopt(T,g.scene);if(!opts191.restoreParse191&&opts191.kind191&&g.scene)g.__stage191=await stageUpload191(collectTextures191(g.scene),tex=>{const link=g.parser?.associations?.get(tex),def=g.parser?.json?.textures?.[link?.textures],srcIdx235=texDefSource190(def),hash=prepared.hashes[srcIdx235];return Number.isInteger(srcIdx235)?{kind:opts191.kind191,hash:hash||null,imageIndex235:srcIdx235}:(hash?{kind:opts191.kind191,hash}:null);}); /*census235 index restore address when hashes unavailable*/return g;}finally{URL.revokeObjectURL(url);l.ktx2Loader?.dispose();}}
/*195-D owner suggestion: remove pad frill, keep tower/essential.
  Audit (far1024 pad GLB, 2875 nodes/1423 draws/2.76M tris authored):
  vegetation/scatter 547 roots/801 draws/2.45M tris, fence/gate walls
  160/326/66k, GSE tanks/racks/cable 21/126/55k, buildings/signs/
  cams/floodlights 15/76/62k, vehicles (firetruck/crewvan/crawler/
  pickup/forklift) 6/14/81k, already-hidden terrain/lagoon 2/2/32k.
  Essential kept exactly: pad_apron/env_pad_detail (2 draws),
  roads/asphalt-ring/dirt/guard ground (4), lightning masts/anchors/
  arrestors (48), deluge/blast (24). Unknown roots are KEPT (fail
  safe). Prune runs after site-grade layout (fence bounds place the
  landing zone) and before rigid batching, so no batch/LOD record is
  ever built for frill; exclusive geometry/material/texture GPU
  allocations are disposed (shared-with-kept protected by a kept-set
  scan of the whole parent scene). ?padfrill=1 is the load-time
  opt-out for QA comparison. Vehicle 4K untouched. */
const PAD_FRILL195D=[
 ['vegetation',/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i],
 ['scatter',/^env_(?:grass_cards|scrub_patches|puddles)$/i],
 ['fence-walls',/^(?:env_dl_fence_\d+_\d+|env_dl_gate)$/i],
 ['vehicles',/^env_dl_(?:firetruck|crewvan|crawler|pickup|forklift)$/i],
 ['buildings-signs',/^env_dl_(?:office|office_container|container_\d+|sign_[ns]|windsock|cam_[ns]|flood_(?:ne|nw|se|sw))$/i],
 ['gse',/^env_dl_(?:prop_sphere|prop_cyl|vent|flare|chilldown|helium|nitrogen|gpu|shower|watertower|electronics_\d+|cabletray_\w+|cabletrench_\w+|payload_container|stage_cradle|debris_net|generator_\d+)$/i],
 ['hidden-landscape',/^env_(?:terrain|lagoon)$/i]];
function padFrillKind195d(name){for(const [kind,re] of PAD_FRILL195D)if(re.test(name||''))return kind;return null;}
function collectRes195d(root,into,skip){
 walk98(root,o=>{if(skip&&skip.has(o))return;
  if(o.geometry)into.geometries.add(o.geometry);
  const mats=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  for(const m of mats){if(!m)continue;into.materials.add(m);
   for(const k in m){const v=m[k];if(v?.isTexture)into.textures.add(v);}
   const u=m.uniforms;if(u)for(const k in u){const v=u[k]?.value;if(v?.isTexture)into.textures.add(v);}}});
 return into;}
function prunePadFrill195d(obj,parent){
 const removed=[],byKind={};
 for(const child of [...obj.children]){
  const kind=padFrillKind195d(child.name);if(!kind)continue;
  removed.push(child);byKind[kind]=(byKind[kind]||0)+1;}
 if(!removed.length)return {removedRoots:0,byKind};
 const removedSet=new Set();let nodes=0,draws=0,tris=0;
 for(const r of removed)walk98(r,o=>{removedSet.add(o);nodes++;
  if(o.isMesh||o.isInstancedMesh){draws++;
   const g=o.geometry,idx=g?.index,pos=g?.attributes?.position;
   tris+=Math.floor((idx?idx.count:pos?pos.count:0)/3)*(o.isInstancedMesh?o.count||1:1);}});
 const kept=collectRes195d(parent||obj,{geometries:new Set(),materials:new Set(),textures:new Set()},removedSet);
 const mine=collectRes195d(obj,{geometries:new Set(),materials:new Set(),textures:new Set()});
 /* mine includes kept pad resources; only removed-subtree resources
    not referenced by anything kept are disposed. */
 const removedRes={geometries:new Set(),materials:new Set(),textures:new Set()};
 for(const r of removed)collectRes195d(r,removedRes);
 const disposed={geometries:0,materials:0,textures:0};
 for(const kind of ['textures','geometries','materials'])
  for(const res of removedRes[kind])if(!kept[kind].has(res)){try{res.dispose?.();disposed[kind]++;}catch(e){}}
 for(const r of removed)r.removeFromParent();
 return {removedRoots:removed.length,removedNodes:nodes,removedDraws:draws,
  removedTris:tris,byKind,disposed,
  keptRoots:obj.children.length,keptNames:obj.children.map(c=>c.name)};
}
/*195-D site frill: the animated ground-engineer figure (22 draws,
  28.8k tris, 6 exclusive images) is deferred permanently: node kept
  so its authored clip still binds, hidden + exclusive GPU disposed.
  Tower/mount/landing-zone/water-deluge FX are essential and kept. */
function deferSiteFrill195d(root){
 let eng=null;walk98(root,o=>{if(!eng&&/engineer.*ROOT/i.test(o.name||''))eng=o;}); /* loader sanitizes spaces in node names */
 if(!eng)return {engineer:false};
 /* Strip meshes, keep transform pivots: clip tracks bind by node
    name, and first-frame warmup traverses hidden meshes (disposing
    their staged-release textures broke first frame: width of
    undefined on re-upload). No mesh => no traverse, no draw. */
 const skip=new Set(),meshes=[];let draws=0,tris=0;
 walk98(eng,o=>{if(o.isMesh){skip.add(o);meshes.push(o);draws++;
  const g=o.geometry;tris+=Math.floor((g?.index?g.index.count:g?.attributes?.position?.count||0)/3);}});
 const kept=collectRes195d(root,{geometries:new Set(),materials:new Set(),textures:new Set()},skip);
 const mine={geometries:new Set(),materials:new Set(),textures:new Set()};
 for(const m of meshes)collectRes195d(m,mine);
 const disposed={geometries:0,materials:0,textures:0};
 for(const kind of ['textures','geometries','materials'])
  for(const res of mine[kind])if(!kept[kind].has(res)){try{res.dispose?.();disposed[kind]++;}catch(e){}}
 for(const m of meshes)m.removeFromParent();
 eng.visible=false;
 return {engineer:true,draws,tris,disposed};
}
async function pad(T,L,parent,blob){
 const gltf=blob?.parsedGLTF||await load(blob,T),obj=gltf.scene;updateMatrixWorld98(obj,true);
 /*196 pad geometry restore address: mark package geometries with
  * assembly 'pad' + exact admitted kind + meshopt/direct accessor
  * address, same contract as V60 assemblies, so pad CPU arrays can
  * release after upload and restore selectively. QA local-file
  * pads carry no kind and stay unmarked (never released). */
 const padKind196=blob?.padKind196||null;
 if(padKind196&&gltf.parser){
  const gpuCandidate196=padKind196.includes('gpu-candidate');
  walk98(obj,o=>{
   const g=o.geometry;
   if(!g||!o.isMesh||o.isSkinnedMesh||Object.keys(g.morphAttributes||{}).length||g.userData.v60StreamSource)return;
   if(!Object.values(g.attributes).every(a=>!a.isInterleavedBufferAttribute&&a.array))return;
   const link=gltf.parser.associations?.get(o);
   if(link?.meshes===undefined||link?.primitives===undefined)return;
   g.userData.v60StreamSource={assembly:'pad',key:'pad:'+link.meshes+':'+link.primitives,kind:padKind196,
    direct:gpuCandidate196?null:directGeometry(gltf.parser,o),
    meshopt:gpuCandidate196?meshoptGeometry195(gltf.parser,o):null};
  });
 }
 if(memoryConstrainedDevice()&&!(typeof location!=='undefined'&&new URLSearchParams(location.search).has('launchqa')))L.padTextureCap=capSceneTextures(obj,256);
 const apron=find98(obj,'pad_apron'),anchor=apron||obj;
 const box=box98(new T.Box3(),anchor),sz=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 if(!Number.isFinite(sz.x+sz.y+sz.z)||Math.max(sz.x,sz.z)<=0)throw Error('Invalid pad apron bounds');
 const root=new T.Group();root.name='Original imported launch complex';root.add(obj);
 // The whole source includes terrain, roads, lagoon, trees and lightning masts.
 // The named concrete apron, not the entire landscape, is the scale and deck datum.
 const scale=75/Math.max(sz.x,sz.z);root.scale.setScalar(scale);
 obj.position.sub(new T.Vector3(center.x,box.max.y,center.z));
 const ground=L.importedPad?.userData.groundY??(L.padPos.y-1.7);
 root.position.set(L.padPos.x,ground+.18,L.padPos.z);
 // Replace only the source's generic landscape, retaining its authored structures.
 for(const name of ['env_terrain','env_lagoon']){const node=find98(obj,name);if(node)node.visible=false;}
 parent.add(root);updateMatrixWorld98(root,true);
 /* Batch 11: the pad GLB authors no transmission material today
  * (its glass/water are opaque), but gate generically so a future
  * transmissive pad material cannot silently reintroduce three's
  * whole-opaque-list transmission pass outside governor control.
  * Exact-QA (effects() null) keeps authored values. */
 const padGateQuality=window.UniverseRuntime?.effects();
 L.transmissionGatePad=window.LunxModel?.applyTransmissionGate?.(root,padGateQuality?padGateQuality.transmission!==false:true)||null;
 const b=box98(new T.Box3(),root),a=box98(new T.Box3(),anchor);
 root.userData.baseScale=scale;root.userData.baseY=root.position.y;root.userData.groundY=ground;root.userData.height=sz.y*scale;root.userData.deckOffset=0;root.userData.originalBounds={min:box.min.toArray(),max:box.max.toArray()};root.userData.apronBounds={min:a.min.toArray(),max:a.max.toArray()};root.userData.siteBounds={min:b.min.toArray(),max:b.max.toArray()};root.userData.anchorName=anchor.name;
 const ui=document.getElementById('lcPadScale');if(ui)ui.value='75';const y=document.getElementById('lcPadOffset');if(y)y.value='0';
 if(L.importedPad)L.importedPad.removeFromParent();L.importedPad=root;if(L.legacyPad?.[0])L.legacyPad[0].visible=false;L.padDeckY=root.position.y;
 if(window.UniverseSiteGrade)UniverseSiteGrade.install(T,L,parent,obj,anchor);
 /*195-D prune frill after layout, before batching/LOD classify*/
 if(!(typeof location!=='undefined'&&new URLSearchParams(location.search).get('padfrill')==='1')){
  L.padFrill195d=prunePadFrill195d(obj,parent);
  if(typeof window!=='undefined')window.__padFrill195d=L.padFrill195d;
  L.siteLodRevision=(L.siteLodRevision||0)+1;
 }
 // Grade and dress the original pad first, then batch only rigid leaves.
 // Keep all authored objects and never batch an animated pad package.
 if(!gltf.animations.length&&window.LunxModel?.batchRigid&&typeof location!=='undefined'&&!new URLSearchParams(location.search).has('launchqa')&&new URLSearchParams(location.search).get('v60batch')!=='0'){
  /* Fence and opaque plant dressing batch like any rigid leaf (BLEND/
     alphaTest foliage stays ineligible inside batchEligible); animated,
     effect, road-surface and vehicle subtrees stay unbatched. */
  const allow=o=>{let ok=false,bad=false;ancestors98(o,function(p){if(p===root){ok=true;return false;}if(/hatch|arm|elevator|hinge|water|exhaust|flame|crew|cutaway|section|road|asphalt|tarmac|pavement|apron|vehicle|car|truck/i.test(p.name+' '+(p.material?.name||''))){bad=true;return false;}});return ok&&!bad;}; /* deep-local-98 */
  /* Same plant/fence classification universe-scene-lod.js uses, so a
     fence batch and a tree batch never merge and each batch mesh is
     distance-gated at the 1500 m site range for its kind. */
  const classify=o=>{let kind=null;ancestors98(o,function(p){if(p===root)return false;const n=p.name||'';
   if(/^env_dl_fence_\d+_\d+$/i.test(n)||/^perimeter-fence-panel/i.test(n)){kind='fence';return false;}
   if(/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i.test(n)||/^CommonTree/i.test(n)){kind='tree';return false;}});return kind;}; /* deep-local-98 */
  /* Perf30 batch 2: exact material dedupe for the imported pad, the
   * same gate batch 1 used for V60 site scenery (constrained/mobile
   * production only, never launchqa — this whole block already
   * excludes it). Headless GLB audit: the pad authors 191 materials
   * of which only 51 are exact-unique, and mergeRigid groups by
   * material uuid, so identical pad materials were fragmenting merge
   * groups and forcing per-draw state changes. Dedupe runs after
   * site-grade dressing (road/vegetation clones already applied, so
   * only still-identical materials canonicalise) and under the same
   * allow() exclusion as batching: road/vehicle/hatch/effect leaves
   * keep their authored material objects. Appearance is unchanged —
   * signature covers type, every scalar/colour/vector prop, texture
   * objects and defines; animated/shader/custom materials excluded
   * inside dedupeMaterials. */
  const padConstrained=!!(window.UniverseRuntime?.mobile /* batch171 */||window.UniverseRuntime?.constrained);
  const materialDedupe=LunxModel.dedupeMaterials?LunxModel.dedupeMaterials(T,root,[],allow):null; /*189 pad exact-material dedupe every device (was constrained-only)*/
  try{const inst=LunxModel.batchRigid(T,root,[],[],allow,classify),merged=await LunxModel.mergeRigid(T,root,[],[],allow,window.UniverseRuntime?.constrained?6*1024*1024:16*1024*1024 /* batch202 */,classify);
   const byKind={};for(const src of [inst.byKind,merged.byKind])for(const [k,v] of Object.entries(src||{})){const s=byKind[k]||(byKind[k]={batches:0,instances:0,savedDraws:0});s.batches+=v.batches;s.instances+=v.instances;s.savedDraws+=v.savedDraws;}
   /* savedDraws is per opaque submission, like vehicleBatch: with
    * transmission active the opaque list is submitted twice per
    * frame, so a measured frame delta is 2x this number. */
   L.padBatchStats={batches:inst.batches+merged.batches,instances:inst.instances+merged.instances,savedDraws:inst.savedDraws+merged.savedDraws,savedDrawsScope:'per-opaque-pass',mergedBytes:merged.mergedBytes,byKind,materialDedupe,instancing:{eligibleLeaves:inst.eligibleLeaves,groups:inst.groups,unbatchedLeaves:inst.unbatchedLeaves,pairBatches:inst.pairBatches},merging:{eligibleLeaves:merged.eligibleLeaves,groups:merged.groups,unbatchedLeaves:merged.unbatchedLeaves,skippedCapChunks:merged.skippedCapChunks,skippedCapSavedDraws:merged.skippedCapSavedDraws},frozenTransforms:LunxModel.freezeStaticPad(root)};
   /* Batching replaced originals with tagged batch meshes; force scene
      LOD to reclassify even if it classified during the merge await. */
   L.siteLodRevision=(L.siteLodRevision||0)+1;
  }catch(e){console.warn('Original pad batching unavailable',e.message);}
 }
 
 return {scale,animations:gltf.animations.length};
}

function progressUI(){
 let bar=document.getElementById('lcV60Progress');
 if(!bar){const status=document.getElementById('lcAssetStatus');
  bar=document.createElement('div');bar.id='lcV60Progress';
  bar.style.cssText='margin:6px 0;font-size:12px;color:#e2e8f0';
  bar.innerHTML='<div id="lcV60ProgressLabel">Loading LUNX V60…</div><div style="height:10px;background:#1e293b;border-radius:5px;overflow:hidden"><div id="lcV60ProgressFill" style="height:100%;width:0%;background:#38bdf8;transition:width .2s"></div></div>';
  if(status&&status.parentNode)status.parentNode.insertBefore(bar,status.nextSibling);else document.body.appendChild(bar);}
 return bar;
}
function showProgress(info){
 const bar=progressUI(),fill=document.getElementById('lcV60ProgressFill'),label=document.getElementById('lcV60ProgressLabel');
 bar.style.display='block';
 if(info.stage==='download'){const pct=info.total?Math.floor(info.done/info.total*100):0;
  fill.style.width=pct+'%';
  label.textContent=(info.done>0&&info.cachedBytes===info.done?'Reading saved original assets':'Preparing original assets')+' — '+(info.done/1048576).toFixed(1)+' / '+(info.total/1048576).toFixed(1)+' MiB · '+pct+'% · '+((info.cachedBytes||0)/1048576).toFixed(1)+' MiB cached';}
 else if(info.stage==='parse'){fill.style.width='100%';label.textContent='LUNX V60 downloaded ('+info.kind+') — parsing model…';}
 else if(info.stage==='done'){fill.style.width='100%';label.textContent='LUNX V60 loaded ('+info.kind+') — original verified';setTimeout(()=>{bar.style.display='none';},4000);}
 else if(info.stage==='error'){label.textContent='LUNX V60 load failed ('+info.kind+'): '+info.message;}
}
function hideLegacyNow(L){
 const roots=[...(L.s1?L.s1.children.filter(o=>o!==L.flame):[]),...(L.s2?L.s2.children.filter(o=>o!==L.flame2):[]),L.legacyTower,...(L.legacyLanding||[])];
 for(const r of roots)if(r)r.visible=false;
 L.legacyHiddenEarly=true;
}
// Production launch uses only the full original master, never a fallback
// or a derivative. Existing vehicleAssetOrder remains a diagnostic API
// for the separate flight asset tests.
function launchAssetVariant(params){return params.get('launchqa')==='1'&&params.get('v60')==='mobile'?'falcon-v60-mobile':params.get('launchqa')==='1'&&params.get('v60')==='runtime'?'falcon-v60-runtime':params.get('launchqa')==='1'&&params.get('v60')==='compressed'?'falcon-v60-compressed':DRAGON_SOURCE.master;}
function launchGate(state,message){
 if(window.UniverseLaunchGate){window.UniverseLaunchGate(state,message);return;}
 const el=document.getElementById('launchAssetGate');if(!el)return;
 el.dataset.state=state;el.style.display=state==='ready'?'none':'flex';
 const _gt=document.getElementById('launchAssetGateText');if(_gt)_gt.textContent=message||'';
 const _gr=document.getElementById('launchAssetRetry');if(_gr)_gr.hidden=state!=='error';const _gb=document.getElementById('launchAssetBack');if(_gb)_gb.hidden=!(state==='error'||state==='loading'); /* polish36 escape */
}
async function auto(T,L,parent,onReady){
 if(L.assetLoading)return;
 if(L.model&&L.importedPad&&!L.assetError){if(onReady)onReady();return;}
 L.assetsAttempted=true;L.assetLoading=true;L.assetError=null;
 const status=document.getElementById('lcAssetStatus'),button=document.getElementById('lcIgnite');if(button)button.disabled=true;
 hideLegacyNow(L);
 try{
  const params=new URLSearchParams(location.search),variant=launchAssetVariant(params);
  const stream=variant===DRAGON_SOURCE.master&&await usePartitionedLaunch(params);
  const previous=startupJournal(),diagnosticGPU=stream&&params.get('startupqa')==='1'&&params.get('v60gpu')==='1';
  const productionGPU=stream&&!diagnosticGPU&&await approvedGPURelease(params,previous);
  let gpuCandidate=diagnosticGPU||productionGPU;
  L.gpuFallback=null;
  /*census235: a refused admission loads original RGBA packages —
   * name it in status/log instead of silently inflating census. */
  if(stream&&!gpuCandidate&&!diagnosticGPU){L.gpuFallback='admission: '+gpuAdmission235.reason;console.warn('KTX2 admission refused, original RGBA packages:',gpuAdmission235.reason);}
  const journalMode=()=>gpuCandidate?'partitioned-gpu-candidate':stream?'partitioned':'master';
  // A phone must not repeatedly decode a monolithic 349 MB GLB after a
  // browser process restart. Never silently fall back from approved parts.
  if(!L.model&&!stream&&memoryConstrainedDevice()&&!params.has('launchqa')){
   throw Error(previous?.phase==='decode'?'Previous full V60 decode was interrupted. Independent original V60 packages are required on this device.':'Independent original V60 packages are not yet available on this deployment; full-master decoding is disabled on this device to prevent browser reloads.');
  }
  startupJournal({phase:'pad',mode:journalMode()});
  if(!L.importedPad){
   status.textContent='Loading original launchpad…';launchGate('loading',status.textContent);
   const progress=info=>window.UniverseLaunchProgress?.({...info,label:'Launchpad · verified bytes'});
   let padKind=sceneryKind195('launchpad',gpuCandidate),padBlob; /*195-A far1024 pad every device, padfull=1 opt-out*/
   L.textureAdmission195=textureAdmission195();window.__textureAdmission195=L.textureAdmission195;
   if(productionGPU){
    try{padBlob={parsedGLTF:await load(await readParts(padKind,progress),T,{kind191:padKind})};}
    catch(e){
     /*195-A far admission failure -> full GPU pad, only then originals*/
     if(padKind.includes('-far1024-')){
      try{padKind='launchpad-gpu-candidate';padBlob={parsedGLTF:await load(await readParts(padKind,progress),T,{kind191:padKind})};L.gpuFallback='launchpad-far1024: '+e.message;}
      catch(e2){L.gpuFallback='launchpad: '+e2.message;gpuCandidate=false;padKind='launchpad';startupJournal({phase:'pad',mode:journalMode()});}
     }else{L.gpuFallback='launchpad: '+e.message;gpuCandidate=false;padKind='launchpad';startupJournal({phase:'pad',mode:journalMode()});}
    }
   }
   if(!padBlob)padBlob=await readParts(padKind,progress);
   window.UniverseLaunchProgress?.({label:'Preparing launchpad',detail:'Decoding original geometry and materials'});
   if(padBlob&&typeof padBlob==='object')padBlob.padKind196=padKind; /*196 restore address kind*/
  await pad(T,L,parent,padBlob);L.padAssetKind=padKind;
   if(!L.importedPad)throw Error('Original launchpad missing');
  }
  if(!L.model){
   status.textContent='Loading original LUNX V60 ('+variant+')…';
   const names={site:'Tower and launch complex',booster:'First stage',upper:'Upper stage and Crew Dragon'};
   const progress=info=>{
    const name=names[info.assembly]||'Original Falcon V60';
    if(info.stage==='download'){
     showProgress(info);
     window.UniverseLaunchProgress?.({...info,label:name+' · verified bytes'});
     launchGate('loading',info.cachedBytes===info.done&&info.done>0?'Reading verified assets saved on this device.':'Checking local files and retrieving missing assets.');
    }else{
     const label=info.stage==='parse'?'Decoding '+name:info.stage==='assembly-ready'?name+' ready':'Assembling original flight vehicle';
     window.UniverseLaunchProgress?.({label,completed:info.completed,steps:info.steps,detail:'Preserving original geometry, textures and animations.'});
     launchGate('loading',label+'.');
    }
   };
   if(stream){
    if(previous?.phase==='decode'&&previous.mode==='partitioned'&&memoryConstrainedDevice()&&!params.has('launchqa'))L.recoveringStartup=true;
    startupJournal({phase:'decode',mode:journalMode()});
    let g;
    try{g=await loadPartitioned(T,progress,gpuCandidate);}
    catch(e){
     if(!productionGPU||!gpuCandidate)throw e;
     L.gpuFallback='spacecraft: '+e.message;gpuCandidate=false;console.warn('KTX2 spacecraft admission failed, original RGBA packages:',e.message); /*census235*/
     startupJournal({phase:'decode',mode:journalMode()});
     g=await loadPartitioned(T,progress,false);
    }
    window.UniverseLaunchProgress?.({label:'Preparing flight systems',detail:'Binding original materials, animations and physics.'});
    await window.loadLunxAsset(T,L,parent,{size:g.size,parsedGLTF:g});
    L.assetMode=gpuCandidate?'partitioned-gpu-candidate':'partitioned';L.assetAssemblies=g.assemblyReport;L.assetDownloadMetrics={bytes:g.size,cachedBytes:g.assemblyReport.reduce((n,p)=>n+(assetMetrics[p.kind]?.cachedBytes||0),0),parts:3};
   }else{
    startupJournal({phase:'download',mode:'master'});
    const blob=await readParts(variant,progress);
    startupJournal({phase:'decode',mode:'master'});
    showProgress({kind:variant,stage:'parse'});launchGate('loading','Decoding the original spacecraft.');window.UniverseLaunchProgress?.({label:'Decoding original master',detail:'Building geometry and material resources; duration depends on device.'});
    await window.loadLunxAsset(T,L,parent,blob);
    L.assetMode='master';L.assetDownloadMetrics=assetMetrics[variant];
   }
   if(!L.model||!L.lunxRoot)throw Error('Original V60 assembly missing');
   L.assetVariant=variant;showProgress({kind:variant,stage:'done'});
  }
  window.UniverseLaunchProgress?.({label:'Final readiness checks',detail:'Validating original vehicle and launchpad.'});
  L.assetStorage=await cacheStorageStatus();
  status.textContent='Original LUNX V60 loaded · original launchpad'+(L.assetDownloadMetrics?.cachedBytes===L.assetDownloadMetrics?.bytes?' · local cache':'');
  window.UniverseClearLoadIssue?.('V60 model');
  L.assetError=null;moduleImportFailure=null;
  try{sessionStorage.removeItem(MODULE_RECOVERY_KEY);}catch{}
 }catch(e){
  if((e.moduleImportFailure||isModuleImportError(e))&&!moduleRecoveryAttempted()){
   try{window.UniverseFlightRecorder?.event('module',{state:'fresh-reload-recovery',spec:e.moduleImportFailure?.spec||null,url:e.moduleImportFailure?.url||null},true);}catch{}
   launchGate('loading','A launch module failed to load on this device. Reloading fresh and returning to Simulation…');
   freshReloadForModule();return;
  }
  L.assetError=e.message||String(e);L.assetsAttempted=false;
  if(startupJournal()?.mode!=='partitioned-gpu-candidate')startupJournal(null);
  for(const _b of new Set([...Object.values(L.vehicleBatches||{}),L.vehicleBatch]))_b?.dispose();L.vehicleBatches={};L.vehicleBatch=null;L.vehicleBatchKey=null;L.vehicleBatchRoot=null;L.model?.disposeSceneryLOD?.();if(L.lunxRoot){L.lunxRoot.removeFromParent();L.lunxRoot=null;}L.model=null;L.assetVariant=null;L.assetMode=null;L.assetAssemblies=null;L.originalAssembly=null;
  status.textContent='Original launch asset failed: '+L.assetError;
  launchGate('error',status.textContent+' — no substitute geometry is available.');
  window.UniverseLoadIssue?.('V60 model','original asset required; retry available');
  console.warn('Original launch asset failed',e);
 }finally{
  L.assetLoading=false;if(button)button.disabled=!!L.assetError||!L.model||!L.importedPad;
  if(button&&!button.disabled&&onReady)onReady();
 }
}
window.LunxAssets={moduleImportFailed:()=>moduleImportFailure,moduleRecoveryAttempted,freshReloadForModule,isModuleImportError,moduleRecoveryUrl,dedupeGLBImages,capSceneTextures,shareIdenticalTextures,disposeAssetScenes,openVerifiedRangeReader,directAccessor,glbBinaryRange,restoreDirect,transportEntry,readGzipPart,finishStartup:()=>startupJournal(null),requestPersistence,cacheStorageStatus,readParts,load,loadKTX2Texture,ktx2For192,proceduralSet192,bindProcedural192,registerProceduralClone192,proceduralReport192,releaseOrdinary192,restoreReleased191,releasedReport191,evictRootTextures197,evictColdTexture234,stageUpload191,releaseCpuOrdinary235,gpuAdmissionReport235,stageGeometryCpu195,restoreGeometryCpu195,geometryCpuReport195,geometryEligible195,geometryAudit196,setVehicleTextureTier196,vehicleTextureTierReport196,meshoptGeometry195,loadAssembly,reloadAssemblyGeometry,loadPartitioned,validatePartitionManifest,validateGPUCandidate,validateGPURelease,approvedGPURelease,compressedTextureLayout,GPU_CANDIDATES,V60_PARTITIONS,pad,auto,source,setRenderer,DRAGON_SOURCE,vehicleAssetOrder,launchAssetVariant,assetMetrics,validateDragonExtractManifest,approvedDragonExtract,walkStats98,sceneryFar1024_195,sceneryKind195,assemblyKind195,textureAdmission195,padFrillKind195d,prunePadFrill195d,deferSiteFrill195d};
})();