/* Photograph-based asphalt with metre-scaled UVs, separate road markings.
 * Existing painted markings and other site objects are retained. */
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
/* deep-local-106: bounded auto-retry. The only caller
 * (universe-site-grade install) calls apply() once, so a shed /
 * decode failure used to leave the plain authored road forever:
 * deep-local-105 cleared the promise for a caller retry that
 * never comes. Now a failed attempt schedules its own retry —
 * at most ROAD_MAX_ATTEMPTS attempts per chain, backoff
 * ROAD_RETRY_DELAYS_MS between them, then it stops (a later
 * explicit apply() starts a fresh chain). No fake material is
 * substituted while waiting and no quality is cut on retry:
 * the same three real maps at the same tier. Explicit cancel
 * (cancelRetry, or an upload cancelled by tag) is never
 * resurrected; deterministic faults (missing road, non-finite
 * road length) do not burn retries. State is per-site in a
 * WeakMap, so a rebuilt site gets a fresh budget and a stale
 * timer for a replaced road no-ops. */
var ROAD_MAX_ATTEMPTS=3;
var ROAD_RETRY_DELAYS_MS=[1000,3000];
var roadRetryStates=new WeakMap();
function roadRetryState(s){
 var st=roadRetryStates.get(s);
 if(!st){st={attempts:0,timer:null,delayMs:0,cancelled:false,exhausted:false,generation:0};roadRetryStates.set(s,st);}
 return st;
}
function clearRoadTimer(st){
 if(st.timer!==null&&typeof clearTimeout==='function')clearTimeout(st.timer);
 st.timer=null;st.delayMs=0;
}
function roadRetryReport(s){
 if(!s||typeof s!=='object')return null;
 var st=roadRetryStates.get(s);
 if(!st)return {attempts:0,maxAttempts:ROAD_MAX_ATTEMPTS,pending:false,delayMs:0,cancelled:false,exhausted:false};
 return {attempts:st.attempts,maxAttempts:ROAD_MAX_ATTEMPTS,pending:st.timer!==null,delayMs:st.delayMs,cancelled:st.cancelled,exhausted:st.exhausted};
}
/* Cancel a pending retry and any queued road upload. An attempt
 * still decoding settles as cancelled at its next checkpoint
 * (before upload / before material assignment) and disposes its
 * maps; it is not retried. A later explicit apply() overrides. */
function cancelRoadRetry(s){
 if(!s||typeof s!=='object')return false;
 var st=roadRetryState(s);
 st.cancelled=true;st.generation++;clearRoadTimer(st);
 try{window.UniverseCancelTextureUpload?.(job=>typeof job?.tag==='string'&&job.tag.startsWith('road:'));}catch(_){}
 return true;
}
function roadCancelledError(k){
 var e=new Error('Road texture upload cancelled: road:'+k);e.roadCancelled=true;return e;
}
/* laneB241 black ring/roads/wedge root cause: dressed clones of
 * authored pad geometry reached the renderer with every uv, normal
 * and colour component NaN (measured in product: env_asphalt_ring
 * uvNan=288/288, normalAvg NaN, colour NaN), so PBR lighting and
 * map sampling produced black regardless of map/normalMap/shadow
 * toggles; emissive still showed. The clone copies userData, so it
 * kept the authored geometry's v60StreamSource residency address
 * (measured cpuRelease195 state 'released', every attribute array
 * emptied to length 0): CPU-payload release/restore for the
 * authored accessor could then empty/overwrite the dressed
 * clone's attributes, and a GPU buffer recreated from the empty
 * CPU arrays draws black. A dressed clone is a
 * new geometry with world-metre UVs: detach it from the authored
 * stream source, drop the unused authored colour attribute
 * (vertexColors is off; NaN colour must not reach a program), and
 * rebuild normals when any component is missing/non-finite/zero. */
function sanitizeDressedGeometry(g){
 if(!g||typeof g!=='object')return g;
 if(g.userData){delete g.userData.v60StreamSource;delete g.userData.cpuRelease195;}
 if(g.attributes&&g.attributes.color&&g.deleteAttribute)g.deleteAttribute('color');
 var n=g.attributes&&g.attributes.normal,bad=!n||!n.count;
 if(n&&!bad){
  for(var i=0;i<n.count;i++){
   var x=n.getX(i),y=n.getY(i),z=n.getZ(i);
   if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||(x===0&&y===0&&z===0)){bad=true;break;}
  }
 }
 if(bad&&g.computeVertexNormals)g.computeVertexNormals();
 return g;
}
async function apply(T,L,group,obj,s){
 if(!s||typeof s!=='object')return;
 if(s.roadMaterialPromise)return s.roadMaterialPromise;
 var st=roadRetryState(s);
 /* Explicit caller call: run now instead of waiting out the
  * backoff; after exhaustion/cancel it starts a fresh chain. */
 clearRoadTimer(st);st.generation++;
 if(st.cancelled||st.exhausted){st.attempts=0;st.cancelled=false;st.exhausted=false;}
 st.attempts++;
 var roadRef=s.road;
 let roadP;roadP=(async()=>{
  /* Deterministic geometry fault: retrying cannot heal a
   * missing road or a non-finite length, and dressing with a
   * NaN length used to claim success with NaN repeats and no
   * markings. Fail closed before any load or mutation. */
  var roadLen=s.road?.geometry?.parameters?.depth;
  if(!s.road||!Number.isFinite(roadLen)||roadLen<=0){
   var badRoad=new Error('Road geometry unavailable');badRoad.roadNonRetryable=true;throw badRoad;
  }
  /* Bounded decode: three pad-scenery maps used to decode in
     parallel outside every queue. Essential priority (launch scene),
     one at a time through the texture queue, uploads released under
     the per-frame budget before the material is used. */
  const load=async(k,srgb)=>{if(st.cancelled)throw roadCancelledError(k);
  /*190 road KTX2 first (UASTC, same 2048px, GPU-compressed), JPG fallback*/
  const run=async()=>{try{const kt=await window.LunxAssets?.loadKTX2Texture?.('assets/terrain/road-'+k+'.ktx2');if(kt)return kt;}catch(e){}return new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/road-'+k+'.jpg',ok,undefined,bad));};const t=window.UniverseRuntime?await UniverseRuntime.queueTexture(run,UniverseRuntime.BASE_TEX_PRIORITY.essential,{disposeLate:t=>t.dispose?.()}):await run(); /* deep-local-87 exclusive */
  let disposed=false;const disposeOnce=()=>{if(disposed)return;disposed=true;try{t.dispose?.();}catch(_){}};
  try{
  if(st.cancelled)throw roadCancelledError(k);
  /* Corrupt decode (missing / NaN / infinite dimensions) fails
   * closed and disposes instead of uploading a broken map. */
  var iw=t.image?.width,ih=t.image?.height;
  if(!Number.isFinite(iw)||!Number.isFinite(ih)||iw<=0||ih<=0)throw new Error('Road texture decode invalid: road:'+k);
  /* Phone tier: the same real asphalt maps at 1024px instead of
     2048px (48 MiB decoded -> 12 MiB) — pad scenery detail beyond
     phone resolution, capped before the upload queue releases it. */
  if(!t.isCompressedTexture&&window.UniverseRuntime?.constrained&&Math.max(iw,ih)>1024){ /*190 compressed road keeps 2048*/const c=document.createElement('canvas'),sc=1024/Math.max(iw,ih);c.width=Math.max(1,Math.round(iw*sc));c.height=Math.max(1,Math.round(ih*sc));c.getContext('2d').drawImage(t.image,0,0,c.width,c.height);t.image.close?.();t.image=c;t.needsUpdate=true;}
  t.wrapS=t.wrapT=T.RepeatWrapping;
  /* NaN anisotropy must not reach the texture; fall back to the
   * same 16 cap a sane report would give, never a quality cut. */
  var aniso=window.UniverseRuntime?.effects()?.anisotropy;
  t.anisotropy=Number.isFinite(aniso)&&aniso>0?Math.min(16,aniso):16;
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  /* deep-local-105: essential upload with a settle path. This await
     used to pass no opts, so a handler-less shed at the upload
     queue's hard ceiling (deep-local-104) could never settle it:
     roadMaterialPromise hung forever and the decoded map leaked.
     Now essential + tag road:<k>; onError (shed / assignment
     failure) and onSettle(false) (cancel by tag) reject and
     dispose the decoded texture exactly once (guarded, so the
     pump's onLoad + onSettle(true) pair and any duplicate settle
     are no-ops). Success is unchanged: same texture returned,
     never disposed. deep-local-106: a settle with no error is
     an explicit cancel — marked so auto-retry never resurrects
     it; a shed/assignment error stays retryable (bounded). */
  if(window.UniverseQueueTextureUpload)await new Promise((done,fail)=>{let settled=false;const ok=()=>{if(settled)return;settled=true;done();};const bad=e=>{if(settled)return;settled=true;disposeOnce();fail(e&&typeof e==='object'?e:roadCancelledError(k));};try{window.UniverseQueueTextureUpload(t,ok,{essential:true,tag:'road:'+k,onError:bad,onSettle:uploaded=>{if(uploaded)ok();else bad();}});}catch(e){bad(e);}});
  }catch(e){disposeOnce();throw e;}
  return t;};
  /* Sequential as before; if a later map fails/sheds, the maps
     already uploaded are disposed instead of leaking (the shed
     map itself is disposed by load's settle handler, and is not
     in loaded, so each texture is disposed exactly once). */
  let map,normal,roughness;const loaded=[];
  try{map=await load('albedo',true);loaded.push(map);normal=await load('normal',false);loaded.push(normal);roughness=await load('roughness',false);loaded.push(roughness);
   if(st.cancelled)throw roadCancelledError('apply');}
  catch(e){for(const t of loaded)try{t.dispose?.();}catch(_){}throw e;}
  /* fix242 laneG: normal/roughness KTX2 samples read black on this
   * route (g10: normal-on any-albedo = pitch black ring/roads,
   * normal-off = asphalt grey; z-reconstruct patch g11 no effect,
   * likely cloned-material program). Fallback: albedo-only asphalt,
   * no fake detail. Textures still loaded/disposed by caller paths. */
  const mat=new T.MeshStandardMaterial({map,roughness:1,metalness:0,color:0xffffff});
  let count=0;const p=new T.Vector3();
  function surface(o,force=false){
   if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||Array.isArray(o.material)||o.material.transparent)return;
   const n=((o.name||'')+' '+(o.material.name||'')).toLowerCase();
   if(/stripe|marking|paint|line|curb|barrier|guard|post|sign|bollard|lamp/.test(n))return;
   if(!force&&!/asphalt|tarmac|road|pavement/.test(n))return;
   const pos=o.geometry.attributes.position;
   /* NaN / fractional vertex count or non-finite world position
    * skips this mesh untouched instead of assigning NaN UVs. */
   if(!Number.isInteger(pos.count)||pos.count<=0)return;
   const g=o.geometry.clone(),uv=new T.Float32BufferAttribute(new Float32Array(pos.count*2),2);
   updateWorldMatrix98(o,true,false);
   for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z)){try{g.dispose?.();}catch(_){}return;}
    uv.setXY(i,p.x/3,p.z/3);}
   g.setAttribute('uv',uv);sanitizeDressedGeometry(g);o.geometry=g;o.material=mat;o.receiveShadow=true;count++;
  }
  surface(s.road,true);const ring=find98(obj,'env_asphalt_ring');walk98(ring,o=>surface(o,true));walk98(find98(obj,'env_roads'),o=>surface(o));
  /* Nothing dressed (e.g. NaN vertices skipped every mesh):
   * do not cache a hollow success or add markings to a plain
   * road. Dispose the maps; deterministic, so no auto-retry. */
  if(!count){for(const t of loaded)try{t.dispose?.();}catch(_){}try{mat.dispose?.();}catch(_){}
   var noSurface=new Error('Road surface unavailable');noSurface.roadNonRetryable=true;throw noSurface;}
  s.roadMaterials=count;dressRoad(T,s);try{window.LunxAssets?.bindProcedural192?.(s.road);}catch(e){} /*192 bind road gravel slot*/
  // Matte edge paint, with dashed centreline on the authored service road.
  const len=roadLen,paint=new T.MeshStandardMaterial({color:0xbab9ab,roughness:.95,metalness:0});
  function strip(x,z,w,l){const m=new T.Mesh(new T.BoxGeometry(w,.008,l),paint);m.position.set(x,.096,z);m.name='Service road marking';s.road.add(m);}
  strip(-2.72,0,.10,len-1);strip(2.72,0,.10,len-1);
  for(let z=-len/2+4;z<len/2-4;z+=9)strip(0,z,.10,3);
  /* Static local matrices: the service road and its markings are
     placed once at install and never moved (grass LOD writes only
     instance counts; nothing rewrites road transforms). Freeze the
     markings; the road root stays live like the pad root. */
  if(window.LunxModel?.freezeStaticPad)s.roadFrozenTransforms=LunxModel.freezeStaticPad(s.road);
  st.attempts=0;st.exhausted=false;
 })().catch(e=>{/* deep-local-105: clear only our own failed promise
     (identity check, so a replacement is never clobbered) so a
     later apply() can retry after a shed/decode failure; success
     stays cached as before. deep-local-106: if we cleared it
     (nobody replaced us), the failure is retryable and the
     attempt budget remains, schedule the bounded backoff retry
     ourselves — the caller never re-calls. A replaced promise,
     an explicit cancel and a deterministic fault schedule
     nothing. */
    var ours=s.roadMaterialPromise===roadP;
    if(s.roadMaterialPromise===roadP)s.roadMaterialPromise=null;
    console.warn('Asphalt PBR unavailable',e?.message);s.roadMaterials=0;
    if(!ours||st.cancelled||e?.roadCancelled||e?.roadNonRetryable)return;
    if(st.attempts>=ROAD_MAX_ATTEMPTS){st.exhausted=true;return;}
    if(typeof setTimeout!=='function'){st.exhausted=true;return;}
    var delay=ROAD_RETRY_DELAYS_MS[Math.min(st.attempts-1,ROAD_RETRY_DELAYS_MS.length-1)];
    if(!Number.isFinite(delay)||delay<0)delay=1000;
    var generation=++st.generation;
    st.delayMs=delay;
    st.timer=setTimeout(()=>{
     if(st.generation!==generation)return;
     st.timer=null;st.delayMs=0;
     if(st.cancelled||s.roadMaterialPromise||s.road!==roadRef)return;
     apply(T,L,group,obj,s);
    },delay);
    st.timer?.unref?.();
  });
 s.roadMaterialPromise=roadP;
 return s.roadMaterialPromise;
}

/* Close-range site dressing, in world metres. Keep source placement and
 * surveyed terrain; replace only stylised surfaces and visible tree meshes. */
function random(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function texture(T,canvas,srgb){const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=(window.UniverseRuntime?.constrained?8:16) /* batch204 */;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;}
/* Layered ground detail: orthophoto stays low-frequency base; these
 * world-metre detail families break it up. Each family gets albedo +
 * normal + roughness from a procedural height field. */
function detailMaps(T,seed,base,speckle,roughBase,id192){
 const n=256,r=random(seed),c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d'),im=ctx.createImageData(n,n),h=new Float32Array(n*n),rc=document.createElement('canvas');rc.width=rc.height=n;
 const rx=rc.getContext('2d'),rim=rx.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,v=r(),cl=.5+.5*Math.sin(x*.11+seed)*Math.cos(y*.09);
  h[i]=v*.7+cl*.3;const s=v<.12?speckle:base,contr=1+(v-.5)*.55+(cl-.5)*.3;
  // contrast recovery + warm/dry bias baked into detail albedo
  im.data.set([Math.min(255,s[0]*contr*1.06),Math.min(255,s[1]*contr),Math.min(255,s[2]*contr*.92),255],i*4);
  const rv=Math.max(0,Math.min(255,roughBase+(v-.5)*70));rim.data.set([rv,rv,rv,255],i*4);}
 ctx.putImageData(im,0,0);rx.putImageData(rim,0,0);
 const nc=document.createElement('canvas');nc.width=nc.height=n;const nx=nc.getContext('2d'),nm=nx.createImageData(n,n);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*1.4,b=(at(x,y-1)-at(x,y+1))*1.4,l=Math.hypot(a,b,1);nm.data.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 nx.putImageData(nm,0,0);
 const set192={map:texture(T,c,true),normalMap:texture(T,nc,false),roughnessMap:texture(T,rc,false)};return id192?window.LunxAssets?.proceduralSet192?.(set192,id192,256)||set192:set192; /*192 baked KTX2 twin, generator fallback*/
}
const FAMILIES=[
 ['sand',[196,178,140],[150,128,96],235],['scrub',[112,116,78],[70,78,48],250],
 ['gravel',[150,146,138],[96,94,90],242],['dirt',[156,132,104],[104,84,62],248],
 ['drygrass',[168,158,104],[116,110,66],252]];
function concreteMaps(T){
 const n=512,r=random(173),c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d'),im=ctx.createImageData(n,n),h=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,v=r(),cloud=6*Math.sin(x*2*Math.PI/n)*Math.cos(y*4*Math.PI/n)+4*Math.sin((x+y)*6*Math.PI/n);
  const base=151+cloud+(v-.5)*27-(r()<.025?31:0)-Math.max(0,Math.sin(x*2*Math.PI/n)*Math.sin(y*4*Math.PI/n))*9;
  h[i]=v*.22+cloud*.018;im.data.set([base+5,base+3,base,255],i*4);
 }
 ctx.putImageData(im,0,0);
 const nc=document.createElement('canvas');nc.width=nc.height=n;const nx=nc.getContext('2d'),nm=nx.createImageData(n,n);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*.7,b=(at(x,y-1)-at(x,y+1))*.7,l=Math.hypot(a,b,1);nm.data.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 nx.putImageData(nm,0,0);const set192={map:texture(T,c,true),normalMap:texture(T,nc,false)};return window.LunxAssets?.proceduralSet192?.(set192,'road-concrete',512)||set192; /*192 baked KTX2 twin, generator fallback*/
}
// Gravel shoulders and irregular translucent tire/dirt traces on the new service road.
function dressRoad(T,s){
 const road=s.road;if(!road||road.userData.dressed)return;
 const len=road.geometry?.parameters?.depth;
 if(!Number.isFinite(len)||len<=0)return; /* NaN length: no NaN repeats, dressed stays unset for a valid retry */
 road.userData.dressed=true;const r=random(6482),n=256,c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d'),im=ctx.createImageData(n,n);
 for(let i=0;i<n*n;i++){const v=94+r()*62;im.data.set([v+17,v+9,v,255],i*4);}ctx.putImageData(im,0,0);
 const map=texture(T,c,true);map.repeat.set(1,Math.max(1,len/2));window.LunxAssets?.proceduralSet192?.({map},'road-gravel',256); /*192 baked KTX2 twin, generator fallback; wear alpha map stays generator*/
 const gravel=new T.MeshStandardMaterial({map,color:0xb9ad98,roughness:.99,metalness:0});
 for(const side of [-1,1]){
  const pos=[],uv=[],ix=[];const steps=Math.ceil(len/2);
  for(let j=0;j<=steps;j++){const z=-len/2+len*j/steps,w=.65+r()*.6;pos.push(side*3,-.087,z,side*(3+w),-.087,z);uv.push(0,j/steps,1,j/steps);if(j){const k=j*2;ix.push(k-2,k,k-1,k-1,k,k+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(side<0?ix.reverse():ix);g.computeVertexNormals();const m=new T.Mesh(g,gravel);m.name='Compacted gravel shoulder';m.receiveShadow=true;road.add(m);
 }
 const wear=document.createElement('canvas');wear.width=128;wear.height=512;const w=wear.getContext('2d');
 for(let i=0;i<1400;i++){const x=r()*128,y=r()*512,edge=Math.pow(Math.abs(x-64)/64,5),track=Math.exp(-Math.pow((Math.abs(x-64)-25)/6,2));w.fillStyle= 'rgba('+(edge>.3?'115,92,63':'29,29,27')+','+((edge*.11+track*.055)*r()).toFixed(3)+')';w.fillRect(x,y,1+r()*7,2+r()*21);}
 const t=texture(T,wear,true);t.repeat.set(1,Math.max(1,len/28));const m=new T.Mesh(new T.PlaneGeometry(5.98,len-.05),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.rotation.x=-Math.PI/2;m.position.y=.091;m.name='Subtle wheel wear and dusty edges';m.receiveShadow=true;road.add(m);
}
function metreUV(T,o,scale){
 const g=o.geometry.clone(),p=g.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2),v=new T.Vector3();
 updateWorldMatrix98(o,true,false);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);uv.setXY(i,v.x/scale,v.z/scale);}
 g.setAttribute('uv',uv);sanitizeDressedGeometry(g);o.geometry=g;
}
function leafMap(T){
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),r=random(2929);
 // Broken silhouette: small individual leaves, gaps and fine twig structure.
 for(let i=0;i<650;i++){const a=r()*Math.PI*2,d=Math.sqrt(r())*(.84+.15*Math.sin(a*5)),u=128+Math.cos(a)*d*118,v=128+Math.sin(a)*d*118;
  const tone=67+Math.floor(r()*51);x.fillStyle='rgb('+Math.round(tone*.87)+','+tone+','+Math.round(tone*.63)+')';
  x.beginPath();x.ellipse(u,v,2+r()*4,1+r()*2,a+r(),0,Math.PI*2);x.fill();
 }
 const t=texture(T,c,true);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t;
}
function batch(T,group,name,geometry,material,items){
 if(!items.length)return null;
 const mesh=new T.InstancedMesh(geometry,material,items.length),dummy=new T.Object3D();
 items.forEach((v,i)=>{dummy.position.copy(v.p);dummy.quaternion.copy(v.q);dummy.scale.copy(v.s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(v.c)mesh.setColorAt(i,v.c);});
 mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere?.();group.add(mesh);return mesh;
}
/* laneB241: ground-detail patches were opaque hard-edged circles
 * (day240-pad yellow/purple flower discs): CircleGeometry with no
 * alpha falloff and per-channel random instance tint, up to 5.8 m
 * radius. Patches now fade radially into the surveyed imagery
 * beneath, have an irregular rim, smaller radius, and luminance-
 * only tint variation (no hue invention). */
let _patchAlpha=null;
function patchAlphaMap(T){
 if(_patchAlpha)return _patchAlpha;
 const n=128,c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d'),im=ctx.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const d=Math.hypot(x/(n-1)*2-1,y/(n-1)*2-1);
  const a=Math.max(0,Math.min(1,(1-d)/.45)),s=a*a*(3-2*a),k=(y*n+x)*4;
  im.data[k]=im.data[k+1]=im.data[k+2]=Math.round(255*s);im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);
 _patchAlpha=new T.CanvasTexture(c);
 _patchAlpha.wrapS=_patchAlpha.wrapT=T.ClampToEdgeWrapping;
 return _patchAlpha;
}
function patchGeometry(T){
 const g=new T.CircleGeometry(1,24),p=g.attributes.position,r=random(90210);
 for(let i=1;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),d=Math.hypot(x,y);
  if(d>.5){const s=.74+r()*.26;p.setXY(i,x*s,y*s);}
 }
 const uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2);
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/2+.5,p.getY(i)/2+.5);
 g.setAttribute('uv',uv);
 return g;
}
function groundDetail(T,L,layer,group,s,report){
 const cfg=group.userData.surfaceConfig,hd=group.userData.siteImagery,r=random(4451);
 let pixels=null;
 if(hd?.map?.image){try{const cv=document.createElement('canvas');cv.width=cv.height=512;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(hd.map.image,0,0,512,512);pixels=cx.getImageData(0,0,512,512).data;}catch(e){}}
 const items={};for(const [name] of FAMILIES)items[name]=[];
 let violations=0;
 for(let j=0;j<26000;j++){
  const x=(r()-.5)*420,z=(r()-.5)*420;
  const cw=window.UniverseSiteGrade?UniverseSiteGrade.clearanceWeight(s,x,z):1;
  if(cw<.25)continue;
  let fam;
  if(pixels&&hd.span){const px=Math.floor((x/hd.span+.5)*512),py=Math.floor((z/hd.span+.5)*512);
   if(px<0||py<0||px>=512||py>=512)continue;const k=(py*512+px)*4;
   const w=UniverseSiteGrade.classify(pixels[k],pixels[k+1],pixels[k+2],cw);
   if(w.paved>.5)continue;
   fam=w.sand>=w.scrub&&w.sand>=w.gravel?'sand':w.scrub>=w.gravel?'scrub':w.gravel>=w.compactedSoil?'gravel':r()<.5?'dirt':'drygrass';
   if(w.sparseGrass>.5)fam='drygrass';
  }else fam=FAMILIES[Math.floor(r()*FAMILIES.length)][0];
  const y=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,x,z):s.cap;
  if(!Number.isFinite(y))continue;
  if(cw<=0)violations++;
  const rad=1.1+r()*2.6; /* laneB241 was 1.6+r()*4.2 hard discs */
  const lum=.86+r()*.22; /* luminance only, no yellow/purple tint */
  items[fam].push({p:new T.Vector3(x,y+.02+r()*.02,z),q:new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,r()*Math.PI*2)),s:new T.Vector3(rad,rad*(.6+r()*.6),1),c:new T.Color().setRGB(lum*.97,lum,lum*1.02)});
 }
 report.groundFamilies=0;report.detailPatches=0;
 FAMILIES.forEach(([name,base,speck,rough],i)=>{
  const list=items[name].slice(0,900);if(!list.length)return;
  const maps=detailMaps(T,900+i*37,base,speck,rough,'road-'+name);
  const mat=new T.MeshStandardMaterial({...maps,alphaMap:patchAlphaMap(T),transparent:true,opacity:.88,depthWrite:false,roughness:1,metalness:0,normalScale:new T.Vector2(.85,.85),polygonOffset:true,polygonOffsetFactor:-1});
  const m=batch(T,layer,'Ground detail '+name,patchGeometry(T),mat,list);
  if(m){m.castShadow=false;report.groundFamilies++;report.detailPatches+=list.length;}
 });
 report.exclusionViolations=violations;
}
function speciesScatter(T,L,layer,group,s,report){
 const cfg=group.userData.surfaceConfig,r=random(77123);
 const pineTrunk=[],pineCanopy=[],oakTrunk=[],oakCanopy=[],palmetto=[],contact=[];
 const up=new T.Vector3(0,1,0);
 // Ecological clusters outside compound; meso patchiness via cluster centres.
 for(let c=0;c<46;c++){
  const a=r()*Math.PI*2,dist=105+r()*105,cx=L.padPos.x+Math.cos(a)*dist,cz=L.padPos.z+Math.sin(a)*dist;
  const kind=c%3,members=4+Math.floor(r()*9);
  for(let j=0;j<members;j++){
   const x=cx+(r()-.5)*34,z=cz+(r()-.5)*34;
   if(window.UniverseSiteGrade&&UniverseSiteGrade.clearanceWeight(s,x,z)<.55)continue;
   const y=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,x,z):s.cap;
   if(!Number.isFinite(y))continue;
   const age=.45+r()*1.05,lean=(r()-.5)*.14,q=new T.Quaternion().setFromEuler(new T.Euler(lean,r()*Math.PI*2,(r()-.5)*.12));
   contact.push({p:new T.Vector3(x,y+.03,z),q:new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0)),s:new T.Vector3(1.4*age,1.4*age,1)});
   if(kind===0){ // Florida slash pine: tall straight trunk, high sparse crown
    const h=(11+r()*6)*age;
    pineTrunk.push({p:new T.Vector3(x,y+h/2,z),q,s:new T.Vector3(.16,h,.16)});
    for(let k=0;k<5;k++)pineCanopy.push({p:new T.Vector3(x+(r()-.5)*1.6,y+h*(.78+k*.05),z+(r()-.5)*1.6),q:new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.5,r()*3,(r()-.5)*.5)),s:new T.Vector3(2.6*age,1.5*age,1),c:new T.Color().setRGB(.62+r()*.2,.72+r()*.2,.6+r()*.18)});
   }else if(kind===1){ // live oak: short thick trunk, wide low spreading crown
    const h=(5.5+r()*3)*age;
    oakTrunk.push({p:new T.Vector3(x,y+h/2,z),q,s:new T.Vector3(.34*age,h,.34*age)});
    for(let k=0;k<7;k++){const aa=k*2.4+r(),rr=(1.8+r()*2.4)*age;
     oakCanopy.push({p:new T.Vector3(x+Math.cos(aa)*rr,y+h*(.85+r()*.3),z+Math.sin(aa)*rr),q:new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.6,aa,(r()-.5)*.6)),s:new T.Vector3(3.4*age,2*age,1),c:new T.Color().setRGB(.7+r()*.22,.76+r()*.2,.64+r()*.2)});}
   }else{ // scrub palmetto: low fan rosette, no trunk
    for(let k=0;k<6;k++){const aa=k*Math.PI/3+r()*.5;
     palmetto.push({p:new T.Vector3(x+Math.cos(aa)*.5*age,y+.55*age,z+Math.sin(aa)*.5*age),q:new T.Quaternion().setFromEuler(new T.Euler(-.7,aa,0)),s:new T.Vector3(1.5*age,1.1*age,1),c:new T.Color().setRGB(.66+r()*.2,.74+r()*.2,.6+r()*.18)});}
   }
  }
 }
 const bark=new T.MeshStandardMaterial({color:0x6b5a49,roughness:1,metalness:0});
 const foliage=new T.MeshStandardMaterial({map:leafMap(T),alphaTest:.45,side:T.DoubleSide,roughness:1,metalness:0});
 batch(T,layer,'Slash pine trunks',new T.CylinderGeometry(.55,1,1,7),bark,pineTrunk);
 batch(T,layer,'Slash pine crowns',new T.PlaneGeometry(1,1),foliage,pineCanopy);
 batch(T,layer,'Live oak trunks',new T.CylinderGeometry(.6,1,1,8),bark,oakTrunk);
 batch(T,layer,'Live oak crowns',new T.PlaneGeometry(1,1),foliage,oakCanopy);
 batch(T,layer,'Scrub palmetto fans',new T.PlaneGeometry(1,1),foliage,palmetto);
 const cm=new T.MeshBasicMaterial({color:0x141a12,alphaMap:patchAlphaMap(T),transparent:true,opacity:.34,depthWrite:false});
 const cmesh=batch(T,layer,'Contact grounding shadows',patchGeometry(T),cm,contact); /* laneB241 soft rim, was hard disc */
 if(cmesh)cmesh.castShadow=false;
 report.species={slashPine:pineTrunk.length,liveOak:oakTrunk.length,palmetto:Math.round(palmetto.length/6)};
 report.contactShadows=contact.length;
 report.vegetationTotal=pineTrunk.length+oakTrunk.length+Math.round(palmetto.length/6);
}
function shoulders(T,L,layer,group,s,report){
 if(!s.road)return;const r=random(31337);
 const maps=detailMaps(T,1207,[152,146,136],[98,95,90],242,'road-shoulder');
 const mat=new T.MeshStandardMaterial({...maps,vertexColors:true,roughness:1,metalness:0,normalScale:new T.Vector2(.9,.9),polygonOffset:true,polygonOffsetFactor:-2});
 updateWorldMatrix98(s.road,true,false);
 const len=s.road.geometry.parameters.depth,halfW=3;
 report.shoulderMeshes=0;
 for(const side of[-1,1]){
  const pos=[],col=[],uv=[],idx=[],segs=90;
  for(let i=0;i<=segs;i++){
   const t=i/segs,z=-len/2+t*len;
   const wCore=1.1+Math.sin(t*23+side)*.45+r()*.7,wFringe=wCore+1+r()*1.8;
   const rows=[[halfW,0,[.62,.60,.56]],[halfW+wCore,.015,[.58,.55,.5]],[halfW+wFringe,-.03,[.72,.64,.5]]];
   for(const [off,dy,c] of rows){
    const v=new T.Vector3(side*off,.1+dy,z).applyMatrix4(s.road.matrixWorld);
    pos.push(v.x,v.y,v.z);const streak=r()<.14?.72:1;col.push(c[0]*streak,c[1]*streak,c[2]*streak);uv.push(v.x/2.5,v.z/2.5);
   }
   if(i<segs){const k=i*3;idx.push(k,k+3,k+1,k+1,k+3,k+4,k+1,k+4,k+2,k+2,k+4,k+5);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,mat);m.name='Procedural gravel shoulder';m.receiveShadow=true;layer.add(m);report.shoulderMeshes++;
 }
}
function enhance(T,L,group,obj,s){
 if(s.realism?.root===obj)return s.realism.report;
 if(s.realism?.layer){const old=s.realism.layer;old.removeFromParent();walk98(old,o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
 const layer=new T.Group();layer.name='Launch site detail — metres';group.add(layer);
 const report={concreteMeshes:0,vehicleMeshes:0,vehiclesScaled:0,vehiclesHidden:0,vegetationMeshes:0,treesRebuilt:0,treesExcluded:0,leafClusters:0,grassClumps:0,grassSpecies:{},maskViolations:0,grassReady:false};
 s.realism={root:obj,layer,report};
 const maps=concreteMaps(T),concrete=new T.MeshStandardMaterial({...maps,color:0xe8e4da,roughness:.94,metalness:0,normalScale:new T.Vector2(.3,.3) /* fix242 laneG: slab read dark grey-brown; proc base ~151 x b9 tint x .6 normal */}); /* laneB241 weathered tone: e1dfd9 read as a flat pale-grey slab inset from top/orbit */
 const treeNodes=[],vehicleNodes=[],seen=new Set(),r=random(20261206),G=window.UniverseSiteGrade;
 /* Deterministic material-clone dedupe: the dressing below depends only
  * on the source material and a name-derived class (vehicle tire/glass/
  * rim/body, plant bark/non-bark), so meshes sharing both share one
  * clone. Per-mesh clones made every fence/plant prim a unique material
  * and defeated rigid batching's identical geometry+material grouping.
  * Nothing later mutates these clones per mesh (checked: no other module
  * writes plant/vehicle material properties), so sharing is safe. The
  * cache is per-enhance-call: a rebuilt pad re-clones from its sources. */
 const cloneCache=new Map();
 const dedupedClone=(source,cls,mutate)=>{
  const key=source.uuid+':'+cls;
  let m=cloneCache.get(key);
  if(!m){m=source.clone();mutate(m);m.needsUpdate=true;cloneCache.set(key,m);}
  return m;
 };
 const plantNode=/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i;
 const vehicleNode=/^(?:env_dl_)?(?:car|truck|pickup|suv|van|vehicle|sedan|bus|service_truck)(?:[_ .-]?\d+)*$/i;
 const footprint=b=>Math.max(b.max.x-b.min.x,b.max.z-b.min.z)*.71;
 const acceptedTrees=[];
 const safeVehicle=(x,z,rad)=>!G.overlaps({minX:x-rad,maxX:x+rad,minZ:z-rad,maxZ:z+rad},s.clutter.landing,3)&&Math.hypot(x-L.padPos.x,z-L.padPos.z)>55;

 updateMatrixWorld98(obj,true);
 walk98(obj,o=>{
  if(!o.visible)return;const name=o.name.toLowerCase();
  if(plantNode.test(name)){
   const b=box98(new T.Box3(),o),center=b.getCenter(new T.Vector3()),radius=footprint(b);
   if(G.vegetationExcluded(s,center.x,center.z,radius,true)){o.visible=false;report.treesExcluded++;return;}
   if(/^env_dl_(?:tree2?|liveoak(?:_landmark)?|birch|pine)_\d+$/.test(name))treeNodes.push(o);
  }
  if(vehicleNode.test(name))vehicleNodes.push(o);
  if(!o.isMesh||!o.material||Array.isArray(o.material))return;
  let ancestry='',p=o,_ad=0;while(p&&p!==obj&&_ad++<512){if(!p.visible)return;ancestry+=' '+p.name.toLowerCase();p=p.parent;} /* deep-local-98 */
  const n=name+' '+(o.material.name||'').toLowerCase();
  const vehicle=/(?:^|[^a-z])(?:car|cars|truck|pickup|suv|van|vehicle|sedan|bus)(?:[^a-z]|$)/.test(ancestry+' '+n);
  const plant=/env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+/.test(ancestry);
  if(vehicle&&o.material.isMeshStandardMaterial){
   const k=n,glass=/glass|window|windshield/.test(k),cls=/tire|tyre|rubber/.test(k)?'vehicle-tire':glass?'vehicle-glass':/rim|chrome|metal|wheel_hub/.test(k)?'vehicle-rim':'vehicle-body';
   o.material=dedupedClone(o.material,cls+(glass?':glass':''),m=>{
    if(cls==='vehicle-tire'){m.color.set(0x292a29);m.roughness=.88;m.metalness=0;}
    else if(cls==='vehicle-glass'){m.roughness=.19;m.metalness=.08;m.color.lerp(new T.Color(0x35434a),.45);}
    else if(cls==='vehicle-rim'){m.roughness=.38;m.metalness=.72;}
    else{m.color.lerp(new T.Color(0x858785),.65);m.roughness=.37;m.metalness=.22;}
    m.envMapIntensity=glass?1:.65;
   });
   o.castShadow=true;o.receiveShadow=true;report.vehicleMeshes++;
  }else if(plant&&o.material.isMeshStandardMaterial){
   const bark=/bark|trunk|wood/.test(n);
   o.material=dedupedClone(o.material,bark?'plant-bark':'plant-leaf',m=>{
    m.color.lerp(new T.Color(bark?0x75675a:0x737b53),.38);m.roughness=.93;m.metalness=0;
   });
   o.castShadow=true;o.receiveShadow=true;report.vegetationMeshes++;
  }else if(/concrete|cement/.test(n+' '+ancestry)&&!/paint|stripe|marking|sign|bolt|pipe|grate/.test(n)&&!o.material.transparent&&o.geometry?.attributes?.position){
   // Only horizontal concrete; preserve tower, equipment, vertical faces and markings.
   const b=box98(new T.Box3(),o),v=b.getSize(new T.Vector3());
   if(v.x>1&&v.z>1&&v.y<Math.min(v.x,v.z)*.22){metreUV(T,o,7);o.material=concrete;o.receiveShadow=true;report.concreteMeshes++;} /* laneB241 7 m repeat: 3.5 m checker read as tiles from top view */
  }
 });
 // Retain only identifiable vehicles in authored service/parking areas or near a service road,
 // not on the landing envelope or in the immediate launch safety space.
 const vehicles=new Set(vehicleNodes);
 for(const o of vehicleNodes){
  let ancestor=o.parent,names='',_and=0;while(ancestor&&ancestor!==obj&&_and++<512){if(vehicles.has(ancestor))break;names+=' '+ancestor.name;ancestor=ancestor.parent;}if(ancestor&&vehicles.has(ancestor))continue;
  const b=box98(new T.Box3(),o),v=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),length=Math.max(v.x,v.z);
  if(!Number.isFinite(length)||length<.5||v.y<.3)continue;
  const target=/truck|bus/i.test(o.name)?6.4:4.7;
  if(length<target*.72||length>target*1.28){o.scale.multiplyScalar(target/length);updateWorldMatrix98(o,true,true);
   const after=box98(new T.Box3(),o),ac=after.getCenter(new T.Vector3()),wp=getWorldPosition98(o,new T.Vector3());
   wp.add(new T.Vector3(c.x-ac.x,b.min.y-after.min.y,c.z-ac.z));o.position.copy(worldToLocal98(o.parent,wp));updateWorldMatrix98(o,true,true);report.vehiclesScaled++;}
  const bb=box98(new T.Box3(),o),center=bb.getCenter(new T.Vector3()),radius=footprint(bb);
  const staged=/parking|service|staging|garage/i.test(names+' '+o.name);
  const roadside=G.segmentHits(s.clutter.roadA,s.clutter.roadB,{minX:center.x-radius,maxX:center.x+radius,minZ:center.z-radius,maxZ:center.z+radius},14);
  const onRoad=G.segmentHits(s.clutter.roadA,s.clutter.roadB,{minX:center.x-radius,maxX:center.x+radius,minZ:center.z-radius,maxZ:center.z+radius},3.1);
  const fenced=s.vegetationMasks.some(b=>G.overlaps({minX:center.x-radius,maxX:center.x+radius,minZ:center.z-radius,maxZ:center.z+radius},b,0));
  if(!safeVehicle(center.x,center.z,radius)||onRoad||(!staged&&(!roadside||fenced))){o.visible=false;report.vehiclesHidden++;}
 }
 const leaves=[],branches=[],up=new T.Vector3(0,1,0),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
 function branch(from,to,radius){dir.subVectors(to,from);const len=dir.length();if(len<.05)return;branches.push({p:from.clone().add(to).multiplyScalar(.5),q:new T.Quaternion().setFromUnitVectors(up,dir.normalize()),s:new T.Vector3(radius,len,radius),c:new T.Color().setRGB(.78+r()*.19,.76+r()*.20,.70+r()*.22)});}
 // Preserve authored tree locations, replace only close-range broadleaf/pine silhouettes.
 for(const o of treeNodes){
  if(seen.has(o)||!o.visible)continue;let parent=o.parent,visible=true,_pvd=0;while(parent&&parent!==obj){if(!parent.visible||seen.has(parent)||_pvd++>=512){visible=false;break;}parent=parent.parent;}if(!visible)continue;
  const box=box98(new T.Box3(),o),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),h=size.y*(.78+r()*.48),w=Math.max(size.x,size.z)*(.75+r()*.50);
  if(!Number.isFinite(h+w)||h<1.8||h>28||w<.65||Math.hypot(center.x-L.padPos.x,center.z-L.padPos.z)>300||report.treesRebuilt>=180)continue;
  // Break authored rows using bounded deterministic offsets and reject overlaps.
  const old=center.clone();center.x+=(r()-.5)*8;center.z+=(r()-.5)*8;
  const radius=Math.max(.45,w*.56);
  if(G.vegetationExcluded(s,center.x,center.z,radius+2,true))center.copy(old);
  if(G.vegetationExcluded(s,center.x,center.z,radius+2,true)||acceptedTrees.some(t=>Math.hypot(t.x-center.x,t.z-center.z)<(t.r+radius)*.9)){o.visible=false;report.treesExcluded++;continue;}
  acceptedTrees.push({x:center.x,z:center.z,r:radius});
  const cfg=group.userData.surfaceConfig,ground=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,center.x,center.z):box.min.y;
  const y=Number.isFinite(ground)?ground:box.min.y,pine=/pine/.test(o.name);
  a.set(center.x,y,center.z);b.set(center.x+(r()-.5)*h*.17,y+h*.82,center.z+(r()-.5)*h*.17);
  branch(a,b,Math.max(.055,h*(.017+r()*.017)));
  const clusters=pine?24:32;
  for(let j=0;j<clusters;j++){
   const angle=j*2.399963+r()*.3,level=pine?.32+.62*j/clusters:.49+r()*.43;
   const spread=radius*(pine?(1-level)*1.45:Math.sqrt(Math.max(.12,1-Math.pow((level-.72)/.27,2))))*(.4+r()*.6);
   const p=new T.Vector3(center.x+Math.cos(angle)*spread,y+h*level,center.z+Math.sin(angle)*spread);
   if(j%4===0)branch(new T.Vector3(center.x,y+h*Math.max(.22,level-.26),center.z),p,Math.max(.026,h*.009));
   const width=Math.max(.5,radius*(.65+r()*.48)),height=width*(pine?.75:.78+r()*.32);
   for(let k=0;k<3;k++){q.setFromEuler(new T.Euler((r()-.5)*.65,angle+k*Math.PI/3,(r()-.5)*.45));leaves.push({p:p.clone(),q:q.clone(),s:new T.Vector3(width,height,1),c:new T.Color().setRGB(.68+r()*.24,.72+r()*.22,.55+r()*.25)});}
  }
  o.visible=false;seen.add(o);report.treesRebuilt++;
 }
 const bark=new T.MeshStandardMaterial({color:0x66594b,roughness:1,metalness:0});
 batch(T,layer,'Tree trunks and branches',new T.CylinderGeometry(.6,1,1,7),bark,branches);
 const foliage=new T.MeshStandardMaterial({map:leafMap(T),color:0xffffff,alphaTest:.48,side:T.DoubleSide,roughness:1,metalness:0});
 batch(T,layer,'Individual leaf canopy clusters',new T.PlaneGeometry(1,1),foliage,leaves);report.leafClusters=leaves.length;
 try{groundDetail(T,L,layer,group,s,report);speciesScatter(T,L,layer,group,s,report);shoulders(T,L,layer,group,s,report);}catch(e){report.detailError=String(e.message||e);console.warn('Ground detail',e);}
 report.materialClones=cloneCache.size;
 /* Static local matrices: every site-detail child is an identity-
    transform instanced batch or a world-baked shoulder mesh, built
    once here; later passes write visibility/instance counts only
    (scene LOD, grass LOD). Freeze the layer's descendants; grass
    tiles added later freeze in grass() below. */
 if(window.LunxModel?.freezeStaticPad)report.frozenTransforms=LunxModel.freezeStaticPad(layer);
 try{report.procedural192=(window.LunxAssets?.bindProcedural192?.(layer)||0)+(window.LunxAssets?.bindProcedural192?.(obj)||0);}catch(e){} /*192 bind site procedural slots for async KTX2 swap*/
 return report;
}
// Four actual blade geometries: no billboard grass, deterministic dry coastal patches.
const species=[
 {name:'coastal wiregrass',blades:9,height:[.15,.40],width:[.006,.018],lean:.17,root:0x595b3b,tip:0xa7a17a},
 {name:'salt-tolerant broadleaf grass',blades:7,height:[.09,.23],width:[.015,.029],lean:.13,root:0x4c5638,tip:0x868b58},
 {name:'dry broom sedge',blades:12,height:[.24,.56],width:[.005,.013],lean:.24,root:0x756044,tip:0xc1aa78},
 {name:'sparse low scrub',blades:5,height:[.035,.12],width:[.014,.035],lean:.07,root:0x646347,tip:0x96916b}
];
function tuft(T,d,seed){
 const r=random(seed),pos=[],idx=[],colors=[],root=new T.Color(d.root),tip=new T.Color(d.tip);
 for(let j=0;j<d.blades;j++){
  const a=r()*Math.PI*2,w=d.width[0]+r()*(d.width[1]-d.width[0]),h=d.height[0]+r()*(d.height[1]-d.height[0]),lean=d.lean*(.35+r()*.65),x=(r()-.5)*.15,z=(r()-.5)*.15,dx=Math.cos(a)*w,dz=Math.sin(a)*w,lx=Math.sin(a)*lean,lz=-Math.cos(a)*lean,k=pos.length/3;
  pos.push(x-dx,0,z-dz,x+dx,0,z+dz,x+lx*.28-dx*.65,h*.48,z+lz*.28-dz*.65,x+lx*.28+dx*.65,h*.48,z+lz*.28+dz*.65,x+lx,h,z+lz);
  idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
  for(const c of [root,root,root.clone().lerp(tip,.43),root.clone().lerp(tip,.43),tip])colors.push(c.r,c.g,c.b);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Preserve every authored instance; use stable, geographically bounded
// draw ranges rather than drawing every blade across the entire launch site.
function grassFraction(projectedPixels,quality){
 if(quality==='high')return 1;
 if(!Number.isFinite(projectedPixels))return 1;
 if(projectedPixels<.55)return 0;
 if(projectedPixels<1.5)return .125;
 if(projectedPixels<3)return .25;
 if(projectedPixels<6)return .5;
 return 1;
}
/* Instance order within a cell decides what count truncation drops.
 * Sorted near->far from the PAD, not the cell centre and not the
 * camera: the camera moves, so no static order is right from every
 * viewpoint, but the pad is where the camera spends the launch, the
 * surface walk and the chase, and grass cells only truncate when far
 * enough that their tufts are a few pixels. From the pad, distance-to-
 * pad ordering matches distance-to-camera ordering within a cell, so
 * the largest (nearest) tufts survive and the sub-pixel far ones drop.
 * Cell-centre ordering would instead keep a clump at every 64 m cell
 * centre and thin every cell edge — a visible grid. Pad ordering's
 * known weak case is a camera just outside the field looking in: the
 * nearest cell then truncates its camera-side tufts first, but that
 * cell is near, so its fraction is 1 or 1/2 and the loss is bounded;
 * cells across the pad still order correctly from that viewpoint. */
function sortGrassNearFar(list,ref){
 const rx=Number.isFinite(ref?.x)?ref.x:0,rz=Number.isFinite(ref?.z)?ref.z:0;
 const dist=v=>{const d=(v.p.x-rx)**2+(v.p.z-rz)**2;return Number.isFinite(d)?d:Infinity;};
 return list.sort((a,b)=>{const da=dist(a),db=dist(b);return da<db?-1:da>db?1:0;});
}
function updateGrassLOD(L,camera,viewportH,quality){
 const st=L?.siteGrade?.realism,tiles=st?.grassTiles;
 if(!tiles||!camera)return null;
 /* Invalid viewport/fov leaves counts untouched (full quality)
  * instead of a NaN focal length silently truncating grass. */
 if(!Number.isFinite(viewportH)||viewportH<=0)return null;
 const fov=Number.isFinite(camera.fov)&&camera.fov>0&&camera.fov<180?camera.fov:60;
 const focal=Math.max(1,viewportH)/(2*Math.tan(fov*Math.PI/360));
 const report={total:0,submitted:0,tiles:tiles.length,active:0};
 for(const tile of tiles){
  const p=camera.position,b=tile.bounds;
  const d=Math.max(1,Math.hypot(Math.max(b.minX-p.x,0,p.x-b.maxX),Math.max(b.minY-p.y,0,p.y-b.maxY),Math.max(b.minZ-p.z,0,p.z-b.maxZ)));
  const px=tile.maxSize*focal/d,desired=grassFraction(px,quality);
  const fraction=desired;
  tile.lastPx=px;tile.fraction=fraction;
  if(!Number.isFinite(tile.count)||tile.count<0)continue;
  tile.mesh.count=Math.min(tile.count,Math.ceil(tile.count*fraction));report.total+=tile.count;report.submitted+=tile.mesh.count;if(tile.mesh.count)report.active++;
 }
 st.report.grassLOD=report;return report;
}
function grass(T,group){
 const s=group.userData.siteGrade,st=s?.realism,cfg=group.userData.surfaceConfig,hd=group.userData.siteImagery,G=window.UniverseSiteGrade;
 if(!st||st.grassReady||!cfg?.realDem||!hd?.map?.image||!window.UniverseTerrain)return;
 if(!Number.isFinite(hd.span)||hd.span<=0)return; /* NaN span sampled nothing yet marked grass ready */
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;const ctx=canvas.getContext('2d',{willReadFrequently:true});let pixels;
 try{ctx.drawImage(hd.map.image,0,0,1024,1024);pixels=ctx.getImageData(0,0,1024,1024).data;}catch(e){console.warn('Grass imagery sampling unavailable',e.message);return;}
 const r=random(87212),items=species.map(()=>[]),patch=(x,z)=>.5+.23*Math.sin(x*.072+Math.sin(z*.11))+.18*Math.cos(z*.088-x*.027)+.09*Math.sin(x*.37+z*.28);
 const small=(window.UniverseRuntime?.constrained||Math.min(screen.width,screen.height)<=820)&&new URLSearchParams(location.search).get('v60')!=='master' /* batch202 */,budget=small?8500:23000;
 let count=0;
 for(let j=0;j<budget*18&&count<budget;j++){
  const x=(r()-.5)*520,z=(r()-.5)*520,scale=.48+r()*1.05;
  if(G.vegetationExcluded(s,x,z,.53*scale))continue;
  const px=Math.floor((x/hd.span+.5)*1024),py=Math.floor((z/hd.span+.5)*1024);if(px<0||py<0||px>=1024||py>=1024)continue;
  const k=(py*1024+px)*4,rr=pixels[k],gg=pixels[k+1],bb=pixels[k+2];
  const green=gg>rr*.97&&gg>bb*1.08&&gg>35&&gg<184;
  const dry=rr>bb*1.16&&gg>bb*1.10&&rr>65&&rr<195&&Math.abs(rr-gg)<35;
  if(!green&&!dry)continue;
  const density=patch(x,z);if(density<.30||r()>density*(green?.83:.34))continue;
  const y=UniverseTerrain.worldHeight(cfg,x,z);if(!Number.isFinite(y))continue;
  const i=dry||density<.46?(r()<.72?2:3):(r()<.56?0:r()<.75?1:3);
  const tone=.75+r()*.24;items[i].push({p:new T.Vector3(x,y-.009,z),q:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r()*Math.PI*2),s:new T.Vector3(scale*(.75+r()*.3),scale,scale),c:new T.Color().setRGB(tone*(.96+r()*.06),tone,tone*(.87+r()*.12))});count++;
 }
 st.grassTiles=[];
 for(let i=0;i<species.length;i++){
  const d=species[i],geometry=tuft(T,d,912+i),material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96,metalness:0}),cells=new Map();
  for(const v of items[i]){const key=Math.floor(v.p.x/64)+':'+Math.floor(v.p.z/64);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(v);}
  /* Pad reference: site-grade zone 0 is centred on the pad. */
  const zone=s.zones?.[0],padRef=zone?{x:(zone.minX+zone.maxX)/2,z:(zone.minZ+zone.maxZ)/2}:null;
  for(const [key,list] of cells){
   sortGrassNearFar(list,padRef);
   const mesh=batch(T,st.layer,d.name+' cell '+key,geometry,material,list);if(!mesh)continue;
   mesh.castShadow=false;mesh.userData.noSiteShadow=true;
   const bounds={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};let maxSize=0;
   for(const v of list){const s=Math.max(v.s.x,v.s.y,v.s.z);maxSize=Math.max(maxSize,s*(d.height[1]+d.lean+.2));for(const k of ['X','Y','Z']){const p=v.p[k.toLowerCase()];bounds['min'+k]=Math.min(bounds['min'+k],p-s);bounds['max'+k]=Math.max(bounds['max'+k],p+s);}}
   st.grassTiles.push({mesh,bounds,maxSize,count:list.length,fraction:1,lastPx:Infinity});
  }
  st.report.grassSpecies[d.name]=items[i].length;
 }
 st.report.maskViolations=items.flat().filter(v=>G.vegetationExcluded(s,v.p.x,v.p.z,.50*Math.max(v.s.x,v.s.z))).length;
 st.grassReady=true;st.report.grassReady=true;st.report.grassClumps=count;
 /* Grass tiles are identity-transform instanced batches; updateGrassLOD
    writes mesh.count only. Freeze them (and re-freeze is a no-op for
    the site-detail children enhance() already froze). */
 if(window.LunxModel?.freezeStaticPad)st.report.frozenTransforms=(st.report.frozenTransforms||0)+LunxModel.freezeStaticPad(st.layer);
 
}

window.UniverseRoadMaterials={apply,enhance,grass,grassFraction,updateGrassLOD,sortGrassNearFar,walkStats98,cancelRoadRetry,roadRetryReport};
})();