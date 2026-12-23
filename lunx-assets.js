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
 'launchpad':{source:'64226114eae2322c54563053d79fb8c1d962c25c184cdc7f629a1efd43997022',sha:'66b81e76e1858a7fa36e46e1c2f0b0120baf506b9c8938735b8d252196061f05',bytes:41373032,sourceBytes:49223152},
 'lunx-site-v60':{source:V60_PARTITIONS.site.sha,sha:'c931fe1cc74055aa521b8fb2b075459638865756f28cc5487827fe1be4d27004',bytes:18800284,sourceBytes:24202780},
 'lunx-booster-v60':{source:V60_PARTITIONS.booster.sha,sha:'a5cd9aadaacc3d81e6bf1c490e2f9ef88b349aedb3185bb017edbb99dbde11f4',bytes:60954400,sourceBytes:68965716},
 'lunx-upper-v60':{source:V60_PARTITIONS.upper.sha,sha:'ddb79162e21f07ba09b522e1ec69db9a206b6967983e19153fda7a96379a6c32',bytes:63198772,sourceBytes:78370272},
 'lunx-dragon-v60':{source:'087aabd43786a77942d9a3b6366123180f6d8a390abc313d7cb87a0e2cf34d29',sha:'0cefe32595b5e3ce5314285f2bb83191b52490a8fcccd3ee5b10109d82176dbb',bytes:33799268,sourceBytes:53493624}
});
function validateGPUCandidate(m,kind){
 const original=kind.replace(/-gpu-candidate$/,''),p=GPU_CANDIDATES[original];
 return !!(p&&kind===original+'-gpu-candidate'&&m?.version===1&&m.sourceKind===original&&m.sourceSHA256===p.source&&m.sourceBytes===p.sourceBytes&&m.sha256===p.sha&&m.bytes===p.bytes&&m.evidenceRunId==='48734138556'&&m.approvedForRuntime===false&&m.extensions?.includes('EXT_meshopt_compression')&&m.extensions?.includes('KHR_texture_basisu')&&Number.isSafeInteger(m.textureEvidenceCount)&&m.textureEvidenceCount>0);
}
const GPU_RELEASE_KINDS=['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60'];
function validateGPURelease(m){
 if(!m||m.version!==1||m.runtimeValidated!==true||m.sourceSHA256!==DRAGON_SOURCE.masterSHA256||!/^\d+$/.test(m.acceptanceRunId||'')||!/^([a-f0-9]{40})$/.test(m.acceptanceCommit||'')||!Array.isArray(m.profiles)||!m.profiles.includes('desktop-webgl')||!m.profiles.includes('mobile-emulated-webgl')||!Array.isArray(m.packages)||m.packages.length!==GPU_RELEASE_KINDS.length)return false;
 const byKind=new Map(m.packages.map(p=>[p?.kind,p]));
 return GPU_RELEASE_KINDS.every(k=>{const p=byKind.get(k+'-gpu-candidate'),v=GPU_CANDIDATES[k];return p?.sha256===v.sha&&p.bytes===v.bytes&&p.sourceSHA256===v.source;});
}
async function approvedGPURelease(params,previous){
 // Diagnostic mode deliberately bypasses this deployment gate. Ordinary
 // users need actual package approval and a GPU-native WebGL format.
 if(params.get('v60gpu')==='0'||params.has('launchqa')||params.has('startupqa')||previous?.mode==='partitioned-gpu-candidate'||!globalThis.crypto?.subtle||!activeRenderer?.isWebGLRenderer)return false;
 const extensions=activeRenderer.extensions;
 if(!extensions||!['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc'].some(name=>extensions.has(name)))return false;
 try{const r=await fetch(base+'v60-gpu-release-approved.json',{cache:'no-store',signal:AbortSignal.timeout(5000)});return r.ok&&validateGPURelease(await r.json());}catch{return false;}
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
// Selective restoration reads only the original embedded accessor/image bytes.
// Unsupported layouts (sparse, interleaved, compressed, external images) use
// the existing complete-package loader instead. Never retain the parser.
const directSemantics={POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv',TEXCOORD_1:'uv1',TEXCOORD_2:'uv2',TEXCOORD_3:'uv3',COLOR_0:'color'};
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
  const name=directSemantics[semantic];if(!name)return null;
  const a=directAccessor(parser.json,index,g.attributes[name]);if(!a)return null;attributes[name]=a;
 }
 if(!attributes.position||Object.keys(attributes).length!==Object.keys(g.attributes).length)return null;
 const index=p.indices===undefined?null:directAccessor(parser.json,p.indices,g.index);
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
  for(const {dest,attributes,index} of prepared.values()){dest.attributes=attributes;dest.index=index;}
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
 for(const resources of [gs,ms,ts])for(const item of resources)try{item.dispose?.();}catch(e){console.warn('Asset resource cleanup',e.message);}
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
function shareCanonicalImages(gltf){
 pruneDeadWeakRefs(canonicalImageData);
 const hashes=gltf?.__imageHashes,parser=gltf?.parser;
 if(!hashes?.length||!parser?.json?.textures||!gltf.scene)return 0;
 let shared=0;const seen=new Set();
 walk98(gltf.scene,o=>{
  const materials=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  for(const m of materials)for(const tex of Object.values(m||{})){
   const src=tex?.isTexture?tex.source:null;
   if(!src?.data||seen.has(src))continue;seen.add(src);
   const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
   const hash=hashes[texDef?.source];if(!hash)continue;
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
    const hash=hashes[texDef?.source];if(hash)colorHashes.add(hash);
   }}
 });
 const capDataMap=(holder,key)=>{
  if(!capData||!DATA_SLOTS.has(key))return; /*187 desktop keeps full data maps*/
  const tex=holder[key],src=tex?.isTexture?tex.source:null,data=src?.data;
  if(!src||!data||cappedSources.has(src)||!Number.isFinite(data.width)||Math.max(data.width,data.height)<=512)return;
  const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
  if(colorHashes.has(hashes[texDef?.source]))return;
  cappedSources.add(src);
  const scale=512/Math.max(data.width,data.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(data.width*scale));canvas.height=Math.max(1,Math.round(data.height*scale));
  canvas.getContext('2d').drawImage(data,0,0,canvas.width,canvas.height);
  data.close?.();src.data=canvas;tex.needsUpdate=true;dataCapped++;
 };
 const replace=(holder,key)=>{
  const tex=holder[key];
  if(!tex?.isTexture||tex.isCompressedTexture||tex.isDataTexture||tex.isRenderTargetTexture||tex.isCanvasTexture||tex.isVideoTexture||tex.isDepthTexture)return;
  const link=parser.associations?.get(tex),texDef=parser.json.textures?.[link?.textures];
  const hash=hashes[texDef?.source];if(!hash)return;
  const data=tex.source?.data;
  if(!data||!Number.isFinite(data.width)||!Number.isFinite(data.height))return;
  const shareKey=textureShareKey(tex,hash);
  const existing=canonicalTextures.get(shareKey)?.deref?.();
  if(existing&&existing!==tex&&existing.source?.data&&existing.source.data.width===data.width&&existing.source.data.height===data.height){
   if((existing.anisotropy||1)<(tex.anisotropy||1)){existing.anisotropy=tex.anisotropy;existing.needsUpdate=true;} /*188 canonical max anisotropy*/
   holder[key]=existing;tex.dispose?.();shared++;
   bytesAvoided+=Math.round(data.width*data.height*4*4/3);
  }else if(!existing||!existing.source?.data){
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
   if(!src?.data||!Number.isFinite(src.data.width)||!Number.isFinite(src.data.height))continue;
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
async function loadAssembly(T,id,onProgress,gpuCandidate=false){
 const p=V60_PARTITIONS[id];if(!p)throw Error('Unknown V60 assembly');
 const kind=gpuCandidate?p.kind+'-gpu-candidate':p.kind;
 // Use canonical original ownership metadata, never candidate-supplied IDs.
 const original=gpuCandidate?await retryAsset(i=>assetResponse(base+p.kind+'/manifest.json',i,r=>r.json())):null;
 if(gpuCandidate&&!validatePartitionManifest(original,id))throw Error('Original ownership metadata invalid');
 const blob=await readParts(kind,onProgress);
 onProgress?.({kind,stage:'parse',assembly:id});
 const gltf=await load(blob,T),manifest=original||assetManifests[kind];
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
    const key=originalId+':'+path;g.userData.v60StreamSource={assembly:id,key,kind,direct:gpuCandidate?null:directGeometry(gltf.parser,o)};geometrySources.set(key,g);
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
 return {id,kind,scene:gltf.scene,objects,owned,manifest,clips,geometrySources,imageSources,compressedSources,bytes:blob.size,loadedSHA256:assetManifests[kind].sha256};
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
  if(kind!==originalKind&&kind!==originalKind+'-gpu-candidate')throw Error('Invalid restore representation');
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
  const part=await loadAssembly(T,id,undefined,gpuCandidate);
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
   for(const {dest,src} of prepared){dest.attributes=src.attributes;dest.index=src.index;dest.morphAttributes=src.morphAttributes;}
   for(const {dest,src} of preparedImages){dest.data=src.data;dest.needsUpdate=true;}
   for(const {entry,tex} of preparedCompressed){entry.source.data=tex.source.data;for(const t of entry.textures){t.mipmaps=tex.mipmaps;t.needsUpdate=true;}entry.source.needsUpdate=true;}
   return {restored:prepared.length,imagesRestored:preparedImages.length,compressedRestored:preparedCompressed.length,cachedBytes:assetMetrics[kind]?.cachedBytes||0};
  }finally{
   disposeAssetScenes([part.scene]);
  }
 }
async function loadPartitioned(T,onProgress,gpuCandidate=false){
 const total=gpuCandidate?['site','booster','upper'].reduce((n,id)=>n+GPU_CANDIDATES[V60_PARTITIONS[id].kind].bytes,0):171538768;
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
async function load(blob,T){const prepared=await dedupeGLBImages(blob); /*187 canonical sharing every device: duplicate GPU uploads were desktop-only residency (2610MiB pad, context lost); same image/params/resolution, data-map cap stays constrained-only*/const l=await loader(),url=URL.createObjectURL(prepared.blob);try{const g=await l.loadAsync(url);g.__imageHashes=prepared.hashes;shareCanonicalImages(g);g.__sharedTextures=shareIdenticalTextures(g,memoryConstrainedDevice());if(T&&g.scene)adopt(T,g.scene);return g;}finally{URL.revokeObjectURL(url);l.ktx2Loader?.dispose();}}
async function pad(T,L,parent,blob){
 const gltf=blob?.parsedGLTF||await load(blob,T),obj=gltf.scene;updateMatrixWorld98(obj,true);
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
  const materialDedupe=padConstrained&&LunxModel.dedupeMaterials?LunxModel.dedupeMaterials(T,root,[],allow):null;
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
   let padKind=gpuCandidate?'launchpad-gpu-candidate':'launchpad',padBlob;
   if(productionGPU){
    try{padBlob={parsedGLTF:await load(await readParts(padKind,progress),T)};}
    catch(e){L.gpuFallback='launchpad: '+e.message;gpuCandidate=false;padKind='launchpad';startupJournal({phase:'pad',mode:journalMode()});}
   }
   if(!padBlob)padBlob=await readParts(padKind,progress);
   window.UniverseLaunchProgress?.({label:'Preparing launchpad',detail:'Decoding original geometry and materials'});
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
     L.gpuFallback='spacecraft: '+e.message;gpuCandidate=false;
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
window.LunxAssets={moduleImportFailed:()=>moduleImportFailure,moduleRecoveryAttempted,freshReloadForModule,isModuleImportError,moduleRecoveryUrl,dedupeGLBImages,capSceneTextures,shareIdenticalTextures,disposeAssetScenes,openVerifiedRangeReader,directAccessor,glbBinaryRange,restoreDirect,transportEntry,readGzipPart,finishStartup:()=>startupJournal(null),requestPersistence,cacheStorageStatus,readParts,load,loadAssembly,reloadAssemblyGeometry,loadPartitioned,validatePartitionManifest,validateGPUCandidate,validateGPURelease,approvedGPURelease,compressedTextureLayout,GPU_CANDIDATES,V60_PARTITIONS,pad,auto,source,setRenderer,DRAGON_SOURCE,vehicleAssetOrder,launchAssetVariant,assetMetrics,validateDragonExtractManifest,approvedDragonExtract,walkStats98};
})();