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
/* deep-local-78 terrain cache TTL: site DEMs and global DEMs used to
 * be retained for the whole session (moon/mars global grids are
 * 1,036,800 Float32 heights = 3.96 MiB each, plus the lunar detail
 * survey), however long ago the body was left. Both caches now expire
 * entries idle for TERRAIN_CACHE_TTL_MS: lastAccess is touched on
 * every hit, expiry is swept opportunistically on terrain access and
 * by pruneTerrainCache() (app housekeeping), and an expired entry is
 * simply re-fetched — the same surveyed file, never a substitute, so
 * no quality is cut. Pending (unsettled) entries are never evicted:
 * an in-flight fetch must land for its waiters. Earth site/region/
 * global DEMs are pinned, mirroring the surfCache Earth exemption:
 * they are launch/return residency, and expiring them would only add
 * a re-fetch failure mode to the pad/return path. Eviction drops the
 * cache's reference only; a holder still using the DEM (descent
 * contactDem, destination terrain, a resident surface group's
 * cfg.realDem, the global DEM's localSurvey annotation) keeps the
 * heights alive until it releases them — residency follows use. */
const TERRAIN_CACHE_TTL_MS=15*60*1000;
function makeTtlCache(pinned,onEvict){
 const map=new Map();let evicted=0,bytesReleased=0;
 const bytesOf=v=>{let b=(v&&v.heights&&v.heights.byteLength)||0;if(v&&v.detailSurvey&&v.detailSurvey.heights)b+=v.detailSurvey.heights.byteLength||0;return b;};
 return {
  get(id,now){const e=map.get(id);if(!e)return null;e.lastAccess=now;return e;},
  set(id,promise,now){const e={promise:promise,lastAccess:now,settled:false,bytes:0};
   /* deep-local-100: cache grew without bound on distinct ids
    * (load() accepts any slug). Evict oldest settled unpinned
    * entries past 64; pending/pinned are never shed. */
   if(!map.has(id))for(const pair of map){if(map.size<64)break;if(!pinned.has(pair[0])&&pair[1].settled){map.delete(pair[0]);evicted++;bytesReleased+=pair[1].bytes;if(onEvict)onEvict(pair[0]);}}
   map.set(id,e);
   promise.then(v=>{e.settled=true;e.bytes=bytesOf(v);},()=>{e.settled=true;});return e;},
  deleteIf(id,e){if(map.get(id)===e)map.delete(id);},
  prune(now){const ids=[];let bytes=0;
   for(const pair of map){const id=pair[0],e=pair[1];
    if(pinned.has(id)||!e.settled)continue;
    if(now-e.lastAccess>TERRAIN_CACHE_TTL_MS){map.delete(id);evicted++;bytes+=e.bytes;ids.push(id);if(onEvict)onEvict(id);}}
   bytesReleased+=bytes;return{ids:ids,bytes:bytes};},
  stats(){let bytes=0;for(const e of map.values())bytes+=e.bytes;
   return{entries:map.size,bytes:bytes,evicted:evicted,bytesReleased:bytesReleased,ids:Array.from(map.keys())};}
 };
}
/* The lunar detail survey promise pins its heights independently of
 * the moon site entry; releasing it on moon expiry lets the next
 * moon entry re-fetch the same registered survey. */
const siteCache=makeTtlCache(new Set(['earth','earth-region']),id=>{if(id==='moon'){lunarDetailPromise=null;lunarDetailFailedAt=0;}});
const globalCache=makeTtlCache(new Set(['earth']),null);
function pruneTerrainCache(nowMs){
 const now=Number.isFinite(nowMs)?nowMs:Date.now();
 const site=siteCache.prune(now),global=globalCache.prune(now);
 return{site:site.ids,global:global.ids,bytesReleased:site.bytes+global.bytes};
}
function terrainCacheStats(){
 return{ttlMs:TERRAIN_CACHE_TTL_MS,site:siteCache.stats(),global:globalCache.stats()};
}
/* Polish31 residency: DEM heights were retained as packed-double JS
 * arrays (8 B/value). Global grids are integer metres (max 21,134 m,
 * far inside Float32's exact-integer range) and site grids carry
 * sub-millimetre Float32 rounding at their magnitudes, so one
 * Float32Array per grid halves retained DEM heap with no sampled
 * height changing by more than 0.1 mm. Indexing/.every/.length are
 * unchanged for every consumer. */
function packHeights(d){if(d&&Array.isArray(d.heights))d.heights=Float32Array.from(d.heights);return d;}
/* deep-local-86: pending cache entries are never TTL-evicted, so
 * every fetch feeding one must itself be deadline-bounded — a hung
 * loadGlobal/lunar-detail/manifest fetch pinned its promise (and
 * every waiter sharing it) for the whole session with no retry.
 * One helper: AbortController deadline covering headers + body. */
function fetchWithTimeout(url,ms){
 if(typeof AbortController==='undefined'||typeof setTimeout==='undefined')return fetch(url);
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),ms);timer?.unref?.();
 /* Deadline stays armed through the body read (r.json()): clearing
  * it at headers would leave a stalled body unbounded. Aborting an
  * already-consumed response is a no-op. */
 return fetch(url,{signal:abort.signal});
}
function load(id,label,fallback,nowMs){if(typeof id!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(id))return Promise.resolve(null); /* deep-local-98: id was interpolated into the fetch path and cache key unchecked (traversal / unbounded distinct entries) */const now=Number.isFinite(nowMs)?nowMs:Date.now();pruneTerrainCache(now);const hit=siteCache.get(id,now);if(hit){/* deep-local-86: a moon DEM cached without its detail survey (detail fetch failed/timed out) retries the survey on later entries, cooldown-bounded in loadLunarDetail, and attaches it to the shared DEM object sample() reads. */if(id==='moon')hit.promise.then(d=>{if(d&&!d.detailSurvey)loadLunarDetail(d).then(q=>{if(q&&!d.detailSurvey)d.detailSurvey=q;});},()=>{});return hit.promise;}let entry;const promise=fetchWithTimeout('assets/terrain/'+id+'.json',60000) /* polish36: 60 s bound, else gate hangs */.then(r=>{if(!r.ok)throw Error('No surveyed grid');return r.json()}).then(d=>{if(!d||!Number.isInteger(d.n)||d.n<2||d.n>4096||!(d.span>0)||!Number.isFinite(d.span)||!d.heights||d.heights.length!==d.n*d.n||!d.heights.every(Number.isFinite))throw Error('Bad DEM');packHeights(d); /* deep-local-100: n/span unbounded, span NaN sampled NaN geometry */return id==='moon'?loadLunarDetail(d).then(q=>q?{...d,detailSurvey:q}:d):d;}).catch(()=>{siteCache.deleteIf(id,entry);/* fix2 (2026-12-08): a failed fetch must not poison the session — without this delete the cached null made every later surface entry serve illustrative terrain with a banner that could never clear. The next entry retries the fetch; apply() clears the banner when the DEM lands. */window.UniverseLoadIssue&&UniverseLoadIssue(label||'Terrain data',fallback||'surface unavailable — real terrain failed to load');return null});entry=siteCache.set(id,promise,now);return promise;}
function sampleGrid(d,x,z){if(!d||!Number.isInteger(d.n)||d.n<2||!(d.span>0)||!Number.isFinite(d.span)||!d.heights||d.heights.length<d.n*d.n||!Number.isFinite(x)||!Number.isFinite(z))return NaN; /* deep-local-98: malformed DEM threw inside the frame */const u=Math.max(0,Math.min(d.n-1,(x/d.span+.5)*(d.n-1))),v=Math.max(0,Math.min(d.n-1,(z/d.span+.5)*(d.n-1))),i=Math.min(d.n-2,Math.floor(u)),j=Math.min(d.n-2,Math.floor(v)),a=u-i,b=v-j,at=(x,y)=>d.heights[y*d.n+x];return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;}
// Optional, verified nested surveys retain the broad parent DEM outside
// their footprint. Both surface geometry and descent contact share this
// sampling policy. A local survey is never extrapolated beyond coverage.
function sample(d,x,z){
 const coarse=sampleGrid(d,x,z),q=d&&d.detailSurvey;
 if(!q||!(q.span>0)||!Number.isFinite(q.span))return coarse; /* deep-local-100: detail span NaN made edge/w NaN and poisoned a valid coarse height */
 const edge=Math.max(Math.abs(x),Math.abs(z))/(q.span*.5);
 if(edge>=1)return coarse;
 const f=Math.max(0,Math.min(1,(1-edge)/.15)),w=f*f*(3-2*f);
 return coarse+(sampleGrid(q,x,z)-coarse)*w;
}
let lunarDetailPromise=null,lunarDetailFailedAt=0;
function loadLunarDetail(parent){
 /* deep-local-86: was an unbounded fetch whose failure resolved
  * null into a permanently cached promise — one transient failure
  * (or one hang, pinning the whole moon load) lost the registered
  * detail survey for the session. Now deadline-bounded, failure
  * clears the promise, retry after a 60 s cooldown. */
 if(!lunarDetailPromise){
  if(Date.now()-lunarDetailFailedAt<60000)return Promise.resolve(null);
  lunarDetailPromise=fetchWithTimeout('assets/terrain/moon-site-hd.json',60000).then(r=>r.ok?r.json():null).then(q=>{
   if(!q)throw Error('Lunar survey unavailable');
   if(q.id!=='moon'||q.latitude!==parent.latitude||q.longitude!==parent.longitude||q.span!==680||q.n!==341||q.nativeSpacingM!==2||q.nativeMPerPixel!==.5||q.albedoSpanM!==680||q.albedo!=='moon-apollo11-orthophoto-50cm.jpg'||!q.sourceUrl||!q.albedoSourceUrl||q.heights?.length!==q.n*q.n||!q.heights.every(h=>Number.isFinite(h)&&Math.abs(h)<20000))throw Error('Invalid measured lunar survey registration');
   return packHeights(q);
  }).catch(e=>{console.warn('High resolution lunar survey unavailable',e.message);lunarDetailPromise=null;lunarDetailFailedAt=Date.now();return null;});
 }
 return lunarDetailPromise;
}
// Identical DEM sampling, normals and grade guard at all local tile edges.
const SITE_STEP=680/128,GUARD=Math.SQRT2*SITE_STEP+.5;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const texture=async(T,path,priority,sharedKey)=>{/*190 site Earth KTX2 first; 192 earth-region KTX2 (repair+flip baked), JPG fallback. Region JPG is not CPU-released here: repairRegionAlbedo needs its pixels, backdrop releases after repair. Site JPG fallback presets sRGB + CPU release.*/const run=async()=>{const m=window.LunxAssets?.ktx2For192?.(path);if(m){try{const kt=await window.LunxAssets.loadKTX2Texture(m.ktx2);if(kt)return kt;}catch(e){}}const t=await new Promise((ok,bad)=>new T.TextureLoader().load(path,ok,undefined,bad));if(m&&!path.endsWith('earth-region.jpg')){t.colorSpace=T.SRGBColorSpace;window.LunxAssets?.releaseOrdinary192?.(t,path);}return t;};const t=window.UniverseRuntime?await UniverseRuntime.queueTexture(run,priority??UniverseRuntime.BASE_TEX_PRIORITY.approach,sharedKey?{key:sharedKey}:{disposeLate:x=>x.dispose?.()}):await run(); /* deep-local-87 */t.colorSpace=T.SRGBColorSpace;if((t.anisotropy||1)<8)t.anisotropy=8;return t;}; /* polish32: raise-only, shared textures keep the max consumer anisotropy */
// One registered photographic footprint for orbit/descent and landed views.
const photoSpecs=new Map();
function localPhotoSpec(id,dem){
 if(!dem?.albedo||!['moon','mars'].includes(id))return Promise.resolve(null);
 const key=[id,dem.latitude,dem.longitude,dem.albedo,dem.detailSurvey?.albedo||''].join(':');
 /* deep-local-98: photoSpecs grew without bound on distinct keys */
 while(photoSpecs.size>=64&&!photoSpecs.has(key))photoSpecs.delete(photoSpecs.keys().next().value);
 if(!photoSpecs.has(key))photoSpecs.set(key,(async()=>{
  let image=dem.albedo,source=dem.albedoSource||image,nativeMPerPixel=id==='moon'?1:5,span=680;
  if(id==='moon'&&dem.detailSurvey){const q=dem.detailSurvey;image=q.albedo;source=q.albedoSource;nativeMPerPixel=q.nativeMPerPixel;span=q.albedoSpanM;}
  if(id==='mars')try{const response=await fetchWithTimeout('assets/terrain/mars-hirise-site.json',30000);if(response.ok){const m=await response.json();if(m.siteLatitude===dem.latitude&&m.siteLongitude===dem.longitude&&m.span===680&&m.nativeMPerPixel<=.3){image=m.image;source=m.source;nativeMPerPixel=m.nativeMPerPixel;span=m.span;}}}catch(e){console.warn('HiRISE manifest unavailable; registered CTX retained');photoSpecs.delete(key);} /* deep-local-86: bounded fetch; a transient failure retries on the next call instead of caching the fallback spec for the session (a definitive non-ok/mismatch stays cached) */
  return Object.freeze({id,image,source,nativeMPerPixel,span,latitude:dem.latitude,longitude:dem.longitude});
 })());
 return photoSpecs.get(key);
}
function applyMicroDetail(){return false;} /* batch99 no invented grain */
async function siteImagery(T,group){
 if(group.userData.siteImageryPromise)return group.userData.siteImageryPromise;
 const promise=(async()=>{
  try{const r=await fetchWithTimeout('assets/terrain/earth-site-hd.json',30000);if(!r.ok)throw Error('HD imagery not published');const m=await r.json();const small=(window.UniverseRuntime?.constrained||Math.min(screen.width,screen.height)<=820)&&new URLSearchParams(location.search).get('v60')!=='master' /* batch202 */;
   /* Essential, not approach: launch preparation awaits this imagery
    * (apply() Earth path) while the launch gate holds every
    * non-essential queue job — at approach priority the gate waited
    * for terrain that waited for the gate, hanging Simulation entry
    * forever (2026-12-12). Same real imagery, correct tier. */
   const map=await texture(T,'assets/terrain/'+(small?m.mobile:m.full),window.UniverseRuntime?.BASE_TEX_PRIORITY.essential);
   const state={map,span:m.span,pixels:map.image.width,source:m.source};group.userData.siteImagery=state;return state;
  }catch(e){console.warn('Site imagery fallback',e.message);window.UniverseLoadIssue&&UniverseLoadIssue('Site imagery','HD site imagery unavailable — surveyed ground in use');return null;}
 })();
 group.userData.siteImageryPromise=promise;
 /* deep-local-86: failure was cached as a resolved null for the
  * group's life; clear it so the next apply() retries the same HD
  * imagery. (Cleared here, not in the catch: a synchronous throw
  * would run the catch before `promise` is assigned.) */
 promise.then(v=>{if(v===null&&group.userData.siteImageryPromise===promise)group.userData.siteImageryPromise=null;},()=>{});
 return promise;
}
function rawHeight(cfg,x,z){
 if(!cfg||!cfg.realDem||!Number.isFinite(x)||!Number.isFinite(z))return NaN;
 const d=cfg.realDem,inner=d.span/2,dist=Math.max(Math.abs(x),Math.abs(z))-inner;
 const q=cfg.regionDem?smooth(dist/240):0;
 /* Polish24: sample(d) ran twice per call (three times with a
  * detail survey); the value is identical, sample once. */
 const innerH=sample(d,x,z);
 if(!Number.isFinite(innerH))return NaN;
 let coarse=cfg.regionDem?sample(cfg.regionDem,x,z):innerH;
 if(!Number.isFinite(coarse))coarse=innerH; /* deep-local-100: poisoned region DEM NaN'd the whole ground */
 const offset=Number.isFinite(d.offset)?d.offset:0; /* deep-local-100: undefined/NaN offset */
 return innerH*(1-q)+coarse*q+offset-(x*x+z*z)/(2*6378137)*q;
}
function worldHeight(cfg,x,z){const y=rawHeight(cfg,x,z);return cfg?.siteGrade?.ready?window.UniverseSiteGrade.height(cfg.siteGrade.zones,x,z,y,GUARD):y;} /* deep-local-100: null cfg threw after rawHeight guarded it */
function normals(T,cfg,m){
 const p=m.geometry.attributes.position,n=m.geometry.attributes.normal||new T.Float32BufferAttribute(new Float32Array(p.count*3),3);
 updateWorldMatrix98(m,true,false);const v=new T.Vector3();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const e=1,dx=(worldHeight(cfg,v.x+e,v.z)-worldHeight(cfg,v.x-e,v.z))/(2*e),dz=(worldHeight(cfg,v.x,v.z+e)-worldHeight(cfg,v.x,v.z-e))/(2*e),l=Math.hypot(dx,1,dz);n.setXYZ(i,-dx/l,1/l,-dz/l);}
 n.needsUpdate=true;m.geometry.setAttribute('normal',n);
}
function prepare(T,cfg,group,m,reset=true){
 const p=m.geometry.attributes.position;updateWorldMatrix98(m,true,false);const v=new T.Vector3(),inv=new T.Matrix4().copy(m.matrixWorld).invert();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);v.y=rawHeight(cfg,v.x,v.z);v.applyMatrix4(inv);p.setY(i,v.y);}
 m.userData.siteGradeMargin=GUARD;m.userData.siteNormals=()=>normals(T,cfg,m);
 p.needsUpdate=true;window.UniverseSiteGrade?.applyMesh(T,group,m,reset);normals(T,cfg,m);
}
function setMap(T,m,map,span){
 const p=m.geometry.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2),v=new T.Vector3();
 updateWorldMatrix98(m,true,false);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);uv.setXY(i,v.x/span+.5,.5-v.z/span);}
 m.geometry.setAttribute('uv',uv);m.material.map=map;m.material.vertexColors=false;m.material.color.set(0xffffff);m.material.needsUpdate=true;
}
function makeRing(T,cfg,group,inner,outer,centerSegments,outerSegments,map,span,name){
 /* deep-local-100: segment counts/inner/outer/span were unbounded
  * — a huge count allocated/hung before any budget. Shipped rings
  * are centre<=256, outerSeg<=64. */
 if(!Number.isInteger(centerSegments)||!Number.isInteger(outerSegments)||
    centerSegments<1||outerSegments<1||centerSegments>1024||outerSegments>1024||
    !Number.isFinite(inner)||!Number.isFinite(outer)||inner<0||!(outer>inner)||
    !(span>0)||!Number.isFinite(span))return null;
 const a=[];for(let i=0;i<=outerSegments;i++)a.push(-outer+(outer-inner)*i/outerSegments);
 for(let i=1;i<=centerSegments;i++)a.push(-inner+2*inner*i/centerSegments);
 for(let i=1;i<=outerSegments;i++)a.push(inner+(outer-inner)*i/outerSegments);
 const N=a.length,pos=[],idx=[];
 for(const z of a)for(const x of a)pos.push(x,rawHeight(cfg,x,z),z);
 for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){if(i>=outerSegments&&i<outerSegments+centerSegments&&j>=outerSegments&&j<outerSegments+centerSegments)continue;
 const k=j*N+i;idx.push(k,k+N,k+1,k+1,k+N,k+1+N);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({map,roughness:1,metalness:0}));m.name=name;m.receiveShadow=true;group.add(m);prepare(T,cfg,group,m);setMap(T,m,map,span);
 /* root257: same Earth surface shader as the global tiles
  * (aerial perspective etc.) when Simulation's continuous
  * Earth is present; Observation never loads it, no-op there.
  * Rings built before continuous attach are patched there. */
 try{window.UniverseContinuousEarth?.patchEarthMaterial?.(m.material,0);}catch(_){}
 return m;
}
/* Backdrop ring densities. Desktop keeps the fine rings (262k tris).
 * Pad benchmark 2026-12-14 (iPhone 12 mini, ground view): the fine
 * near+far rings alone were 262,144 of 1.62M pad triangles at 16 fps,
 * yet the near ring starts 340 m from the pad and the far ring
 * 680 m — at phone resolution their 2.7 m / 5.3 m vertex spacing is
 * far below one pixel. Mobile therefore builds the mid band directly
 * (same surveyed DEM, same imagery, coarser vertex spacing only):
 * near 24,576 + far 40,960 = 65,536 tris. The near/far shared edge
 * still matches segment-for-segment (128 = 128); only the 340 m tile
 * boundary is sampled at 64 segments, exactly as the existing coarse
 * altitude band already samples it at 32. The coarse band beyond
 * 3.5 km is unchanged. Detail only — no terrain is substituted. */
function backdropSpecs(mobile,hasHd,span){
 if(!(span>0)||!Number.isFinite(span))return []; /* deep-local-100: NaN span built NaN rings */
 if(hasHd)return mobile?[
  {key:'near',inner:340,outer:680,center:64,outerSeg:32,name:'HD measured near-site terrain',coarseCenter:32,coarseOuter:16},
  {key:'far',inner:680,outer:span/2,center:128,outerSeg:32,name:'Measured Cape Canaveral region',coarseCenter:64,coarseOuter:16}]:[
  {key:'near',inner:340,outer:680,center:128,outerSeg:64,name:'HD measured near-site terrain',coarseCenter:32,coarseOuter:16},
  {key:'far',inner:680,outer:span/2,center:256,outerSeg:64,name:'Measured Cape Canaveral region',coarseCenter:64,coarseOuter:16}];
 return mobile?[
  {key:'far',inner:340,outer:span/2,center:64,outerSeg:32,name:'Measured Cape Canaveral region',coarseCenter:32,coarseOuter:16}]:[
  {key:'far',inner:340,outer:span/2,center:128,outerSeg:64,name:'Measured Cape Canaveral region',coarseCenter:32,coarseOuter:16}];
}
function ringTriangles(spec){if(!spec||!Number.isFinite(spec.center)||!Number.isFinite(spec.outerSeg))return 0;const total=spec.center+2*spec.outerSeg;return 2*(total*total-spec.center*spec.center);} /* deep-local-100 */
/* Regional albedo no-data repair (owner screenshot 2026-12-14: "big
 * white stuff" over the ocean during ascent). The shipped
 * earth-region.jpg (USGS export) carries a baked near-white no-data
 * rectangle over the Atlantic: x>=1597/2048, y<=1551/2048 of the
 * image. It is not a tile failure — the white is in the asset. Fill
 * ONLY that verified-white rectangle, only if it is still white, by
 * mirroring the real ocean pixels directly below it in the same
 * image upward (same water, same day, no invented land, no fake
 * texture). If a future asset fixes the export, this is a no-op. */
function fillRegionNoData(data,w,h){
 /* deep-local-98: w/h far beyond the buffer looped over the
    claimed image area reading undefined */
 if(!data||!Number.isInteger(w)||!Number.isInteger(h)||w>16384||h>16384||
    data.length<w*h*4)return 0;
 const x0=Math.round(w*1597/2048),y1=Math.round(h*1552/2048);
 if(!(w>64&&h>64&&x0<w&&y1<h))return 0;
 let white=0,total=0;
 for(let y=8;y<y1-8;y+=16)for(let x=x0+8;x<w-8;x+=16){const k=(y*w+x)*4;total++;if(data[k]>245&&data[k+1]>245&&data[k+2]>245)white++;}
 if(!total||white/total<0.9)return 0;
 const srcH=h-y1,period=2*srcH;
 for(let y=0;y<y1;y++){
  let t=(y1-1-y)%period;if(t>=srcH)t=period-1-t;
  let srcY=y1+t;
  /* The source ocean patch itself carries a 1 px white export seam;
   * never mirror that row into the fill. */
  const sk0=(srcY*w+x0+16)*4;if(data[sk0]>245&&data[sk0+1]>245&&data[sk0+2]>245)srcY=Math.min(h-1,srcY+3);
  for(let x=x0-4;x<w;x++){
   const k=(y*w+x)*4,sk=(srcY*w+Math.max(x,x0))*4;
   /* Feather the west edge against real ocean beside the no-data
    * block (the columns immediately beside it are white edge bleed). */
   const edge=Math.min(1,(x-(x0-4)+1)/25),lk=(y*w+x0-8)*4;
   for(let c=0;c<3;c++)data[k+c]=Math.round(data[lk+c]*(1-edge)+data[sk+c]*edge);
   data[k+3]=255;
  }
 }
 return (w-x0)*y1;
}
function repairRegionAlbedo(tex){
 if(tex?.isCompressedTexture)return 0; /*192 repair baked into earth-region.ktx2; JPG fallback still repairs below*/
 try{
  const img=tex&&tex.image;if(!img||!img.width||typeof document==='undefined')return 0;
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
  const d=ctx.getImageData(0,0,c.width,c.height);
  const filled=fillRegionNoData(d.data,c.width,c.height);
  if(!filled)return 0;
  ctx.putImageData(d,0,0);tex.image=c;tex.needsUpdate=true;return filled;
 }catch(e){console.warn('Regional albedo repair skipped',e.message);return 0;}
}
/* Square-edge fade for the regional backdrop ring: USGS regional
 * imagery meets EOX/Blue-Marble global tiles at a hard square seam
 * visible from ascent altitude (owner screenshot patchwork). Fade
 * the ring's outer edge to transparent so the real global imagery
 * beneath carries the transition. Alpha only; geometry, DEM and
 * imagery registration unchanged. */
function ringEdgeFade(T,mesh){
 try{
  const n=256,c=document.createElement('canvas');c.width=c.height=n;
  const ctx=c.getContext('2d'),img=ctx.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const d=Math.min(x,y,n-1-x,n-1-y)/(n*0.06),a=Math.max(0,Math.min(1,d)),k=(y*n+x)*4;
   img.data[k]=img.data[k+1]=img.data[k+2]=Math.round(255*a*a*(3-2*a));img.data[k+3]=255;
  }
  ctx.putImageData(img,0,0);
  const alpha=new T.CanvasTexture(c);alpha.wrapS=alpha.wrapT=T.ClampToEdgeWrapping;
  mesh.material.alphaMap=alpha;mesh.material.transparent=true;mesh.material.depthWrite=true;mesh.material.needsUpdate=true;
  return true;
 }catch(e){return false;}
}
async function backdrop(T,cfg,group){
 if(cfg.id!=='earth'||group.userData.earthBackdrop)return;
 const state={ready:false};group.userData.earthBackdrop=state;
 try{
  const d=cfg.regionDem||await load('earth-region','Regional terrain','regional terrain unavailable');if(!d||!d.albedo)throw Error('Regional data unavailable');cfg.regionDem=d;
  /* Regional backdrop is launch-site terrain: essential so the pad
   * surroundings are ready with the pad, not held behind the gate
   * and popped in after it opens. */
  const far=await texture(T,'assets/terrain/'+d.albedo,window.UniverseRuntime?.BASE_TEX_PRIORITY.essential);repairRegionAlbedo(far);window.LunxAssets?.releaseOrdinary192?.(far,'assets/terrain/'+d.albedo); /*192 JPG fallback CPU release after repair; KTX2 no-op*/const hd=await siteImagery(T,group);
  // Matching 128/256 subdivisions at both common boundaries. At 680m
  // use exactly the same vertices as the sixteen highest-detail tiles.
  const mobile=window.UniverseRuntime?.constrained?? /* batch170 */(typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<820);
  const specs=backdropSpecs(mobile,!!hd,d.span);
  for(const s of specs){if(s.key==='near'){s.map=hd.map;s.span=hd.span;}else{s.map=far;s.span=d.span;}}
  state.mobileBand=mobile;state.ringTriangles=specs.reduce((v,s)=>v+ringTriangles(s),0);
  for(const s of specs){state[s.key]=makeRing(T,cfg,group,s.inner,s.outer,s.center,s.outerSeg,s.map,s.span,s.name);if(s.key==='far')ringEdgeFade(T,state[s.key]);}
  /* Altitude band: the fine rings are ~262k always-drawn triangles.
   * Beyond a few kilometres the same surveyed DEM and the same imagery
   * are drawn from coarse rings (21.25 m spacing at the shared
   * boundaries, so coarse near/far edges still meet vertex-for-vertex;
   * only the tile boundary at 340 m is sampled more coarsely, where
   * both surfaces still share the boundary line and DEM heights).
   * Coarse rings build lazily on first crossing and are retained;
   * hysteresis prevents band flicker. Detail only — no terrain or
   * imagery is substituted, and the fine rings return on descent. */
  state.coarse=false;
  state.update=camera=>{
   if(!camera?.position)return;
   const dist=Math.hypot(camera.position.x,camera.position.y,camera.position.z);
   const coarse=state.coarse?dist>2500:dist>3500;
   if(coarse===state.coarse)return;
   state.coarse=coarse;
   for(const s of specs){
    /* Same name as the fine ring: app.js hides/restores the preset
     * backdrop by exact name for custom terrain, saving each mesh's
     * prior visibility, so both bands hide and restore exactly. */
    if(coarse&&!state[s.key+'Coarse']){state[s.key+'Coarse']=makeRing(T,cfg,group,s.inner,s.outer,s.coarseCenter,s.coarseOuter,s.map,s.span,s.name);if(s.key==='far')ringEdgeFade(T,state[s.key+'Coarse']);}
    if(state[s.key])state[s.key].visible=!coarse; /* deep-local-100 makeRing may refuse */
    if(state[s.key+'Coarse'])state[s.key+'Coarse'].visible=coarse;
   }
  };
  state.ready=true;if(window.UniverseClearLoadIssue)window.UniverseClearLoadIssue('Regional terrain');state.edgeSegments=128;state.sharedHeight=true;
 }catch(e){state.error=e.message;console.warn('Measured regional backdrop:',e.message);}
}
// Recolour the ground from the SURVEYED heights (worlds with no real
// albedo imagery): the vertex colours built at mesh time came from the
// flat pre-DEM build, so they no longer match the ground once apply()
// re-sets the vertices to the DEM. The ramp is the world's own
// low/mid/high ground colours, scaled across the DEM's real height range
// on this mesh — never a flat placeholder amplitude, which would
// saturate to two flat tones on real relief of tens of metres.
function recolorGround(T,cfg,ground){
 const G=cfg.ground;if(!G)return;const p=ground.geometry.attributes.position;
 let mn=Infinity,mx=-Infinity;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<mn)mn=y;if(y>mx)mx=y;}
 if(!(mx>mn))return;
 const cols=ground.geometry.attributes.color;if(!cols)return;
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),t=Math.max(0,Math.min(1,(p.getY(i)-mn)/(mx-mn)));
  const c=t<0.5?mix(G.low,G.mid,t*2):mix(G.mid,G.high,(t-0.5)*2);
  const n01=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,v=0.86+0.28*n01;
  cols.setXYZ(i,c[0]*v,c[1]*v,c[2]*v);
 }
 cols.needsUpdate=true;ground.material.vertexColors=true;ground.material.needsUpdate=true;
}
// ---- Dynamic LOD: shared bands + surveyed-DEM tile shell ----
// Bands (distance d from camera to body centre, in units of body radius R).
// Package C owns the shared policy module (universe-lod.js); until it
// lands, terrain implements the bands directly and delegates to it the
// moment it exists — there is only ever ONE definition of these bands.
//   d > 50R  LOD 0: no terrain displacement; globe only.
//   10R < d <= 50R  LOD 1: coarse DEM mesh only.
//   2R < d <= 10R   LOD 2: high-detail DEM tiles streaming in.
//   d <= 2R  LOD 3: full detail — full tile density + HD site imagery.
// LOD changes rendered detail only, never distances, positions or physics.
const LOD_BANDS=[{band:0,maxDepth:-1},{band:1,maxDepth:0},{band:2,maxDepth:3},{band:3,maxDepth:6}];
function lodBand(d,R){
 if(typeof window!=='undefined'&&window.UniverseLod&&typeof window.UniverseLod.band==='function')return window.UniverseLod.band(d,R);
 if(!(R>0)||!(d>=0)||!Number.isFinite(d)||!Number.isFinite(R))return 0; /* deep-local-98: invalid distance demanded full-detail refinement (band 3); globe-only matches universe-lod bandFor */const r=d/R;
 if(r>50)return 0;if(r>10)return 1;if(r>2)return 2;return 3;
}
const BODY_RADIUS_M={mercury:2439700,venus:6051800,earth:6371000,mars:3389500,moon:1737400,titan:2574700,enceladus:252100,mimas:198200,tethys:531100,dione:561400,rhea:763800,ceres:469700,pluto:1188300,europa:1560800,triton:1352600};
/* deep-local-81 globe/DEM dedupe: every DEM-shell tile is the same
 * (N+1)x(N+1) grid + 4N skirt ring, so one cached index
 * BufferAttribute per (N,winding) serves every tile of every body
 * shell (96 mobile / 180 desktop resident per shell, shells of
 * several bodies co-resident in the surface cache) instead of a
 * 6,912-Uint16 (13.5 KiB, CPU + GPU) copy per tile. Winding is part
 * of the key; the flipped variant is a separate attribute, never an
 * alias. This cache is deliberately separate from
 * universe-earth-tiles.js: that module is excluded from Observation,
 * so terrain must stand alone, and two 13.5 KiB copies when both are
 * resident is cheaper than a cross-module load-order dependency.
 * The backdrop rings (makeRing) are NOT shared: each ring spec has a
 * unique index (centre hole, different segment counts), at most four
 * are resident, and caching would pin 0.14-1.97 MiB of CPU array for
 * the session to save nothing between distinct specs.
 * Dispose semantics (verified against lib/three-r180): disposing one
 * tile geometry removes every attribute buffer, including a shared
 * one (gl.deleteBuffer + WeakMap delete in onGeometryDispose).
 * Surviving tiles keep drawing correctly — a VAO-referenced deleted
 * buffer keeps its immutable contents until the VAO dies — and the
 * next draw's attributes.update() re-creates the buffer from the
 * retained CPU array (one 13.5 KiB re-upload). The shell's own
 * dispose detaches the shared index first, so prune churn never
 * deletes it; only the generic surface-group eviction dispose can,
 * and re-upload covers it. The shared array is immutable: nothing
 * writes it or sets needsUpdate, computeVertexNormals only reads. */
const tileIndexCache=new WeakMap(); /* T -> Map(key -> BufferAttribute) */
const sharedTileIndexes=new WeakSet();
function tileIndex(T,N,winding){
 winding=winding||'grid-skirt';
 if(winding!=='grid-skirt'&&winding!=='grid-skirt-flipped')throw Error('Unknown tile winding '+winding);
 if(!Number.isInteger(N)||N<1||N>512)throw Error('Invalid tile grid '+N); /* deep-local-98 unbounded index allocation + cache growth */
 let byKey=tileIndexCache.get(T);if(!byKey){byKey=new Map();tileIndexCache.set(T,byKey);}
 const key=N+':'+winding;let attr=byKey.get(key);if(attr)return attr;
 while(byKey.size>=16)byKey.delete(byKey.keys().next().value);
 const idx=[],flip=winding==='grid-skirt-flipped';
 const tri=(a,b,c)=>{if(flip)idx.push(a,c,b);else idx.push(a,b,c);};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;tri(a,b,a+1);tri(a+1,b,b+1);}
 const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
 const start=(N+1)*(N+1);
 for(let k=0;k<edge.length;k++){const [i,j]=edge[k],[ii,jj]=edge[(k+1)%edge.length],a=j*(N+1)+i,b=jj*(N+1)+ii,c=start+k,d=start+(k+1)%edge.length;tri(a,c,b);tri(b,c,d);}
 const verts=start+4*N,Arr=verts>65536?Uint32Array:Uint16Array;
 const Attr=(verts>65536?T.Uint32BufferAttribute:T.Uint16BufferAttribute)||T.BufferAttribute||T.Float32BufferAttribute;
 attr=new Attr(new Arr(idx),1);sharedTileIndexes.add(attr);byKey.set(key,attr);return attr;
}
function detachSharedTileIndex(g){if(g&&g.index&&sharedTileIndexes.has(g.index))g.setIndex(null);}
// Local spherical DEM tile shell — the Earth quadtree pattern
// (universe-earth-tiles.js: roots, parent replacement, skirts, finite
// residency, screen-space-error refinement, prune), generalised to any
// body and driven by THAT body's surveyed local DEM instead of Terrarium.
// Same DEM source at every level, so detail increases smoothly as you
// approach and a child never shows different terrain from its parent:
// a parent stays visible until ALL four children are ready. Tiles load
// only inside LOD 2/3 and are pruned (meshes disposed) when the camera
// moves away, so far-away bodies cost almost nothing.
function mountTiles(T,cfg,group){
 const dem=cfg?.realDem;if(!dem)throw Error('No surveyed DEM for '+(cfg&&cfg.id));
 /* deep-local-100: cfg.id 'constructor' read the inherited Object
  * constructor as the radius (truthy) and built NaN tiles; DEM
  * span/heights were trusted raw into the quadtree. */
 const R=Object.prototype.hasOwnProperty.call(BODY_RADIUS_M,cfg.id)?BODY_RADIUS_M[cfg.id]:null;
 if(!R)throw Error('No radius for '+cfg.id);
 if(!(dem.span>0)||!Number.isFinite(dem.span)||!dem.heights||dem.heights.length<4||dem.heights.length>16777216)throw Error('Bad DEM for '+cfg.id);
 const lat0=(dem.latitude||0)*Math.PI/180,lon0=(dem.longitude||0)*Math.PI/180;
 const east=[-Math.sin(lon0),Math.cos(lon0),0],up=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],south=[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const local=(lat,lon,h)=>{const p=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];return [(R+h)*dot(p,east),(R+h)*dot(p,up)-R,(R+h)*dot(p,south)];};
 const toGeo=(x,z)=>{const gx=east[0]*x+up[0]*R+south[0]*z,gy=east[1]*x+up[1]*R+south[1]*z,gz=east[2]*x+up[2]*R+south[2]*z,l=Math.hypot(gx,gy,gz);return [Math.asin(gz/l),Math.atan2(gy,gx)];};
 let demMin=Infinity,demMax=-Infinity,demSum=0;for(const h of dem.heights){if(h<demMin)demMin=h;if(h>demMax)demMax=h;demSum+=h;}
 const demMean=demSum/dem.heights.length,span=dem.span,half=span/2,G=(cfg.ground&&cfg.ground.low&&cfg.ground.mid&&cfg.ground.high)?cfg.ground:{low:[0.5,0.5,0.5],mid:[0.6,0.6,0.6],high:[0.7,0.7,0.7]}; /* deep-local-100 partial ground ramp threw in mix */
 const demH=(x,z)=>{
  let h=sample(dem,x,z);const dOut=Math.max(Math.abs(x),Math.abs(z))-half;
  if(dOut>0){const q=smooth(dOut/20000);h=h*(1-q)+demMean*q;}
  h+=Number.isFinite(dem.offset)?dem.offset:0; /* deep-local-100 */
  // Sink the shell below the HD ground mesh inside its 680 m footprint
  // only (no z-fight: the dense mesh owns the centre, exactly as Earth
  // keeps its coarse globe below the measured regional survey near the
  // pad). Polish30: the sink used to feather back to zero between
  // 340 m and 2 km, i.e. OUTSIDE the ground mesh — a 60 m artificial
  // moat ring around every preset site, false relief the walker could
  // see. The feather now completes at the footprint edge (r=340), so
  // every shell vertex the ground mesh does not cover stands at its
  // surveyed height; inside the footprint the dense mesh is what
  // renders and what surfHeight samples.
  const r=Math.hypot(x,z);h-=60*(1-smooth((r-200)/140));
  return h;
 };
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 const N=32,mobile=window.UniverseRuntime?.constrained??window.UniverseRuntime?.mobile /* batch172 */??(typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<820),maxResident=mobile?96:180,maxBuildPerUpdate=mobile?8:16; /* batch138 constrained */
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:T.DoubleSide});
 const parent=new T.Group();parent.name='Surveyed DEM tile shell — '+cfg.id;group.add(parent);
 /* Static local matrices: tile geometry is baked in group coordinates,
  * tile meshes are identity-transform, and refinement writes visibility
  * only (prune disposes). Freeze parent + each tile at build. */
 const freezeTile=o=>{if(o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(parent);
 const stats={resident:0,visible:0,level:0,band:3,builtThisUpdate:0,maxBuildPerUpdate,sharedIndexBytes:0,buildHeld:null,prunedThisUpdate:0};let tick=0,last=0,buildGateHeld=false,pruneBudget=Infinity; /* deep-local-89 tranche C */
 const nodes=new Map();let _frustumPool=null,_matrixPool=null,_frustumPoolT=null; /* deep-local-101 */
 function make(x0,z0,x1,z1,depth){const id=depth+':'+x0+':'+z0,n={id,x0,z0,x1,z1,depth,mesh:null,children:null,last:0,lastRefine:0};nodes.set(id,n);return n;}
 function geom(n){
  const pos=[],col=[],uv=[],spanX=n.x1-n.x0,spanZ=n.z1-n.z0;
  function vertex(i,j,hOff){
   const x=n.x0+spanX*i/N,z=n.z0+spanZ*j/N,g=toGeo(x,z),h=demH(x,z)+(hOff||0),p=local(g[0],g[1],h);
   pos.push(p[0],p[1],p[2]);
   const q=window.UniverseRealism?.surfaceGeo(cfg.id,dem.latitude,dem.longitude,x,z);uv.push(q?.u??(g[1]/(2*Math.PI)+.5),q?.v??(g[0]/Math.PI+.5));
   const t=Math.max(0,Math.min(1,(h-(demMin+(Number.isFinite(dem.offset)?dem.offset:0)))/(Math.max(1e-9,(demMax-demMin)))));
   const c=t<0.5?mix(G.low,G.mid,t*2):mix(G.mid,G.high,(t-0.5)*2);
   const n01=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,v=0.86+0.28*n01;
   col.push(c[0]*v,c[1]*v,c[2]*v);return pos.length/3-1;
  }
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)vertex(i,j);
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const skirt=Math.max(20,spanX/N*0.04);
  edge.forEach(([i,j])=>vertex(i,j,-skirt));
  /* deep-local-81: shared index topology for every shell tile. */
  const index=tileIndex(T,N,'grid-skirt');stats.sharedIndexBytes=index.array.byteLength;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.name='DEM tile '+n.id;m.visible=false;parent.add(m);freezeTile(m);n.mesh=m;stats.resident++;return m;
 }
 const roots=[];for(let j=0;j<2;j++)for(let i=0;i<2;i++){const n=make(-half+i*half,-half+j*half,-half+(i+1)*half,-half+(j+1)*half,0);geom(n);roots.push(n);}
 function children(n){return n.children||(n.children=[0,1,2,3].map(k=>{const mx=(n.x0+n.x1)/2,mz=(n.z0+n.z1)/2,qx=k%2,qz=(k>>1);return make(qx?mx:n.x0,qz?mz:n.z0,qx?n.x1:mx,qz?n.z1:mz,n.depth+1);}));}
 function hide(n){walk98(n,function(c){if(c.mesh)c.mesh.visible=false;});} /* deep-local-98 iterative */
 /* deep-local-89: prune disposed a whole expired subtree in one
  * update (geometry dispose burst beside the build burst), and
  * builds had no central admission at all — the flight quadtree
  * got the polish23 gate, the surface shell never did. Prune now
  * spends a per-update disposal budget (subtree stays reachable
  * and hidden under the visible parent until drained); builds
  * hold on mobile while a heavy holder runs or evictions are
  * undrained. Parent tile stays visible either way: no hole,
  * same surveyed tiles, detail by distance only. */
 /* deep-local-98: dispose/prune were hand recursion over the tile
  * quadtree. Iterative post-order with the same budget semantics:
  * children first, a budget-exhausted mesh keeps its node (and its
  * ancestors incomplete) exactly as the recursive form did. */
 function dispose(root){
  const seen=new Set(),stack=[{n:root,stage:0,complete:true}];let result=true;
  while(stack.length){
   const f=stack[stack.length-1];
   if(f.stage===0){
    f.stage=1;
    if(!f.n||typeof f.n!=='object'||seen.has(f.n)||seen.size>=MAX_WALK98){
     if(f.n&&seen.has(f.n))walkStats98.sharedSkipped++;
     stack.pop();
     if(stack.length)stack[stack.length-1].complete=false;else result=false;
     continue;
    }
    seen.add(f.n);
    const kids=Array.isArray(f.n.children)?f.n.children:[];
    for(let i=kids.length-1;i>=0;i--)stack.push({n:kids[i],stage:0,complete:true});
    continue;
   }
   stack.pop();
   let complete=f.complete;
   if(f.n.mesh){
    if(pruneBudget<=0)complete=false;
    else{pruneBudget--;stats.prunedThisUpdate++;detachSharedTileIndex(f.n.mesh.geometry);f.n.mesh.geometry.dispose();f.n.mesh.removeFromParent();f.n.mesh=null;stats.resident--;}
   }
   if(complete)nodes.delete(f.n.id);
   if(stack.length){if(!complete)stack[stack.length-1].complete=false;}
   else result=complete;
  }
  return result;
 }
 function prune(root){ /* deep-local-98 iterative preorder */
  const seen=new Set(),stack=[root];
  while(stack.length){
   const n=stack.pop();
   if(!n||typeof n!=='object')continue;
   if(seen.has(n)){walkStats98.sharedSkipped++;continue;}
   if(seen.size>=MAX_WALK98){walkStats98.truncated+=1+stack.length;break;}
   seen.add(n);
   if(n.children&&tick-n.lastRefine>8){let complete=true;for(const c of n.children)if(!dispose(c))complete=false;if(complete)n.children=null;else for(const c of n.children)hide(c);}
   else{const kids=Array.isArray(n.children)?n.children:[];for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);}
  }
 }
 function build(n){if(buildGateHeld||n.mesh||stats.resident>=maxResident||stats.builtThisUpdate>=maxBuildPerUpdate)return;geom(n);stats.builtThisUpdate++;}
 function distance(n,p){return Math.hypot(Math.max(0,n.x0-p.x,p.x-n.x1),Math.max(0,n.z0-p.z,p.z-n.z1));}
 function visit(n,camPos,screenH,maxDepth,frustum,_d98){
  if(!n.mesh||(_d98||0)>64)return; /* deep-local-98: quadtree depth is band-capped (<=6); guard only stops a corrupt cycle */const cx=(n.x0+n.x1)/2,cz=(n.z0+n.z1)/2,spanX=n.x1-n.x0;
  const dx=Math.max(0,Math.abs(camPos.x-cx)-spanX/2),dz=Math.max(0,Math.abs(camPos.z-cz)-spanX/2),dy=Math.max(0,camPos.y-demH(cx,cz));
  const dist=Math.max(50,Math.hypot(dx,dy,dz)),error=spanX/N,refine=(!frustum||frustum.intersectsObject(n.mesh))&&n.depth<maxDepth&&error*screenH/dist>10;
  n.last=tick;
  if(refine){n.lastRefine=tick;const cs=children(n).slice().sort((a,b)=>distance(a,camPos)-distance(b,camPos));for(const c of cs)build(c);if(cs.every(c=>c.mesh)){n.mesh.visible=false;for(const c of cs)visit(c,camPos,screenH,maxDepth,frustum,(_d98||0)+1);return;}}
  for(const c of n.children||[])hide(c);n.mesh.visible=true;stats.visible++;stats.level=Math.max(stats.level,n.depth);
 }
 function update(camera){
  if(!camera||!camera.position||!Number.isFinite(camera.position.x)||!Number.isFinite(camera.position.y)||!Number.isFinite(camera.position.z))return; /* deep-local-100: null/NaN camera threw or pruned the shell */
  /* FIX3 item 16 — the tile shell is the preset site's surveyed DEM; at a
     chosen landing spot it is the wrong ground, so it stays hidden until
     the preset site is restored (its parent is hidden too — belt and braces). */
  if(cfg.customTerrain){for(const n of roots)hide(n);return;}
  const now=typeof performance!=='undefined'?performance.now():Date.now();if(now-last<350)return;last=now;tick++;stats.visible=0;stats.level=0;stats.builtThisUpdate=0;stats.prunedThisUpdate=0;pruneBudget=mobile?8:32;
  buildGateHeld=false;stats.buildHeld=null;
  if(mobile){const holder=(typeof window.__heavyHolder==='function'?window.__heavyHolder():window.__heavyHolderKind)||null;let evict=0;try{evict=window.__evictionPending?.()||0;}catch(e){}if(holder){buildGateHeld=true;stats.buildHeld='heavy:'+holder;}else if(evict>0){buildGateHeld=true;stats.buildHeld='eviction-drain';}}
  const cx=0,cy=-R,cz=0,d=Math.hypot(camera.position.x-cx,camera.position.y-cy,camera.position.z-cz);
  const band=lodBand(d,R);stats.band=band;
  if(band===0){for(const n of roots)hide(n);for(const n of roots)prune(n);return;}
  const maxDepth=LOD_BANDS[band].maxDepth,screenH=typeof innerHeight!=='undefined'?Math.min(900,innerHeight):844;
  let frustum=null;
  /* deep-local-101: pooled frustum/matrix (was two allocations
   * per 350 ms update, each Frustum carrying six Plane objects).
   * Rebuilt from the live camera matrices every update, used
   * synchronously by visit(); identical planes, identical
   * refine decisions. A different THREE namespace (world swap)
   * rebuilds the pool. */
  if(T.Frustum&&T.Matrix4&&camera.projectionMatrix&&camera.matrixWorldInverse){updateMatrixWorld98(camera);updateWorldMatrix98(parent,true,true);if(!_frustumPool||_frustumPoolT!==T){_frustumPool=new T.Frustum();_matrixPool=new T.Matrix4();_frustumPoolT=T;}frustum=_frustumPool.setFromProjectionMatrix(_matrixPool.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);}
  // Reclaim expired children first; process nearest roots before the rest.
  for(const n of roots)prune(n);
  for(const n of roots.slice().sort((a,b)=>distance(a,camera.position)-distance(b,camera.position)))visit(n,camera.position,screenH,maxDepth,frustum);
 }
 roots.forEach(n=>{n.mesh.visible=true;});
 let atlasSource=null,atlasHeld=false;
 /* Polish32: hold a registry ref while the shell binds a shared
  * globe atlas, so globe promotion/eviction cannot dispose it
  * under the shell; releaseAtlas (surface-group eviction) and
  * atlas swaps release it. Owned ground atlases (Venus) are not
  * registry-shared and keep their legacy disposal. */
 function releaseAtlas(){
  if(atlasHeld&&atlasSource)window.UniverseRuntime?.sharedTextures?.release(atlasSource,'surface-tiles:'+cfg.id);
  atlasHeld=false;
 }
 function setAtlas(map){
  if(!map?.image?.width||map===atlasSource)return false;
  /* Polish4: share the globe atlas texture object, never clone it —
     a clone is a second full GPU copy of the same hires map. The
     shared tag keeps surface disposal from freeing the globe's map;
     wrap/anisotropy match what the clone carried. */
  if(mat.map&&mat.map!==map&&!mat.map.userData?.sharedGlobeAtlas)mat.map.dispose();
  releaseAtlas();
  atlasSource=map;mat.map=map;map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;
  atlasHeld=!!window.UniverseRuntime?.sharedTextures?.hold(map,'surface-tiles:'+cfg.id);
  if((map.anisotropy||1)<8){map.anisotropy=8;map.needsUpdate=true;}
  /* A ground-only atlas (Venus surface map) is owned by the surface
     group and must dispose with it; only the borrowed globe texture
     carries the shared tag that protects it from group disposal. */
  if(!map.userData?.ownedGroundAtlas)map.userData=Object.assign({},map.userData,{sharedGlobeAtlas:true});
  mat.vertexColors=false;mat.color.set(0xffffff);mat.needsUpdate=true;
  stats.imagery='shared orbital atlas';stats.atlasWidth=map.image.width;return true;
 }
 return {update,stats,parent,roots,setAtlas,releaseAtlas};
}
async function apply(T,cfg,group){
 if(cfg.kind==='deck')return false;
 // Read-only probe handle: the live surface group, so verification can
 // read the ground mesh on worlds with no site tags (same pattern as
 // UniverseLabelCull._tags/_cam). Set before the early return so it is
 // current on every entry, including cached groups.
 window.UniverseSurfGroup=group;
 const dem=await load(cfg.id);if(!dem)return false;if(group.userData.demApplied)return true;const ground=group.userData.groundMesh;if(!ground)return false;
 // Package A — the ground mesh is REAL SURVEYED TERRAIN for every world.
 // Heights come from rawHeight(), i.e. the world's real DEM (cfg.realDem)
 // at true scale. There is no procedural height function anywhere in the
 // ground path any more (deleted 2026-12-10): the mesh is built flat and
 // apply() re-sets every vertex to the DEM. If a world's real DEM failed
 // to load we already returned false above — no terrain is silently
 // substituted, and the caller must refuse the surface instead of
 // standing the user on fake ground. The vertical datum is read off the
 // ground mesh itself (nearest vertex to the anchor), so the surveyed
 // ground sits at the same absolute height the scene was built around.
 const ax=cfg.id==='earth'?16:0,az=cfg.id==='earth'?-34:0;
 // Re-seat everything built on the old ground: record each prop/tag's
 // height above the ground as built, then restore that offset over the
 // surveyed heights once the vertices move. Without this, labels and
 // models float or sink when the ground changes under them (on Mars the
 // surveyed ground differs from the flat build by tens of metres). The
 // offset is measured off the ground mesh itself at the prop's own
 // (x,z) — the mesh is what the scene was built on, so the offset is
 // exact (e.g. 5.6 m for the Perseverance tag). This MUST run before
 // cfg.realDem is assigned below and before the vertex re-set loop:
 // measuring after would read DEM heights and bake the build-vs-DEM
 // difference into the offset, leaving every tag at its old absolute
 // height.
 const seat=[];{const pp=ground.geometry.attributes.position;
  const meshH=(x,z)=>{let b=Infinity,h=0;for(let i=0;i<pp.count;i++){const dx=pp.getX(i)-x,dz=pp.getZ(i)-z,d=dx*dx+dz*dz;if(d<b){b=d;h=pp.getY(i);}}return h;};
  const builtH=meshH;
  // groundSeated (app.js) lists EVERY ground-seated object — rovers,
  // landers, tags, pad, tower, Falcon — including the per-world
  // props added after syntheticProps was sliced; it already contains
  // syntheticProps, so prefer it and fall back for older callers.
  const seatSrc=group.userData.groundSeated||group.userData.syntheticProps||[];
  for(const o of seatSrc)seat.push([o,o.position.y-builtH(o.position.x,o.position.z)]);}
 const gp=ground.geometry.attributes.position;let oldBase=0,best=Infinity;
 for(let i=0;i<gp.count;i++){const dx=gp.getX(i)-ax,dz=gp.getZ(i)-az,d=dx*dx+dz*dz;if(d<best){best=d;oldBase=gp.getY(i);}}
 const datum=sample(dem,ax,az);
 cfg.realDem={...dem,offset:oldBase-datum};
 if(cfg.id==='earth'){cfg.regionDem=await load('earth-region','Regional terrain','site terrain only');const hd=await siteImagery(T,group);prepare(T,cfg,group,ground);if(hd)setMap(T,ground,hd.map,hd.span);}
 if(dem.detailSurvey){const old=ground.geometry;const geo=new T.PlaneGeometry(680,680,340,340);geo.rotateX(-Math.PI/2);geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(.5),3));ground.geometry=geo;old.dispose();}
 const p=ground.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,rawHeight(cfg,p.getX(i),p.getZ(i)));p.needsUpdate=true;ground.geometry.computeVertexNormals();ground.geometry.computeBoundingSphere();window.UniverseSiteGrade?.applyMesh(T,group,ground,true);for(const [o,off] of seat)o.position.y=rawHeight(cfg,o.position.x,o.position.z)+off;if(!dem.albedo&&!group.userData.siteImagery)recolorGround(T,cfg,ground);if(dem.albedo&&!group.userData.siteImagery){
  group.userData.imageryStatus={state:'loading',source:dem.albedoSource||dem.albedo};
  try{
   const spec=await localPhotoSpec(cfg.id,dem);
   if(cfg.id==='titan'){
    group.userData.referenceImagery={source:dem.albedoSource||dem.albedo,reason:'DISR crop not georeferenced to the loaded DEM; reference only'};
    group.userData.imageryStatus={state:'reference-only',source:dem.albedoSource||dem.albedo};
   }else{
    /* Polish32: the registered site photo is the same file the
     * descent patch binds — acquire it shared (Mars HiRISE crop is
     * 37.6 MiB GPU; surface cache + destination patch held two). */
    const photoPath='assets/terrain/'+(spec?.image||dem.albedo);
    const tex=spec&&window.UniverseRuntime?.sharedTextures
     ?await UniverseRuntime.sharedTextures.acquire(photoPath,'surface-photo:'+cfg.id,()=>texture(T,photoPath,undefined,'shared:'+(UniverseRuntime.sharedTextureKey?.(photoPath)??photoPath)))
     :await texture(T,photoPath);
    if(spec)tex.userData=Object.assign({},tex.userData,{sharedPhoto:cfg.id});
    if(group.userData.customTerrainApplied){if(spec&&window.UniverseRuntime?.sharedTextures)UniverseRuntime.sharedTextures.release(tex,'surface-photo:'+cfg.id);else tex.dispose();}
    else{
     tex.anisotropy=(window.UniverseRuntime?.constrained?8:16) /* batch204 */;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
     if(spec){setMap(T,ground,tex,spec.span);group.userData.surfaceAlbedo={source:spec.source,span:spec.span,pixels:tex.image.width,nativeResolutionM:spec.nativeMPerPixel,detailElevationM:dem.detailSurvey?.nativeSpacingM||null,latitude:spec.latitude,longitude:spec.longitude};}
     else{ground.material.map=tex;ground.material.vertexColors=false;ground.material.color.set(0xffffff);ground.material.needsUpdate=true;}
     group.userData.imageryStatus={state:'ready',registered:!!spec,source:spec?.source||dem.albedoSource||dem.albedo,pixels:tex.image.width};
    }
   }
  }catch(e){group.userData.imageryStatus={state:'unavailable',source:dem.albedoSource||dem.albedo,error:e.message};recolorGround(T,cfg,ground);console.warn('Real albedo unavailable for '+cfg.id,e.message);window.UniverseLoadIssue&&UniverseLoadIssue('Surface imagery','surveyed ground colour in use');}
 }else group.userData.imageryStatus={state:group.userData.siteImagery?'ready':'no-local-photo'};
 applyMicroDetail(T,cfg.id,ground);

 // Remove fictional foliage, lake and clutter where the source contains no such geometry.
 for(const o of group.userData.syntheticProps||[])o.visible=false;
 // Dynamic LOD shell: real regional terrain around the site, refining as
 // the camera approaches (Earth keeps its own backdrop + regional tiles).
 if(cfg.id!=='earth'){try{group.userData.terrainTiles=mountTiles(T,cfg,group);}catch(e){console.warn('Terrain LOD shell unavailable for '+cfg.id,e.message);}}
 if(window.UniverseRegionalTiles)UniverseRegionalTiles.attach(T,cfg,group);
 backdrop(T,cfg,group);
 if(cfg.id==='earth')window.UniverseRoadMaterials?.grass(T,group);
 const name=document.getElementById('surfDataSource');if(name&&document.body.classList.contains('surfacing')&&window.UniverseStatus?.().surface===cfg.id)name.textContent=dem.source+' · '+dem.resolution+' · '+dem.site
  /* Polish30 honest labels: where no registered photo covers the
   * ground, its colour is a height ramp over the surveyed DEM (not
   * imagery), and the sub-pixel micro-normal grain is illustrative
   * material detail — say both where the user reads the source. */
  +((!dem.albedo||['reference-only','unavailable','no-local-photo'].includes(group.userData.imageryStatus?.state))?' · ground colour from surveyed heights, not imagery':'')
  +(group.userData.groundMesh?.userData.microDetail?' · fine surface grain illustrative':'');
 /* Static local matrices: the DEM re-seat above is the last transform
    write these props ever get (custom-landing hide/show writes
    visibility only). Freeze the ground mesh and the seated props —
    rovers, landers, tags, scatter — except lights (globeSun tracks
    the Sun per frame) and, on Earth, everything launch-dynamic in
    groundSeated (Falcon anchors, flame, smoke, deluge, tags the
    site-grade pass still moves): Earth freezes scatter only, the
    pad/V60/site-detail freezes own the rest. Invisible scatter
    still recomposed matrices every frame before this. */
 if(window.LunxModel?.freezeStaticPad){
  const freezeOne=o=>{if(!o||o.isLight||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone)return 0;o.updateMatrix();o.matrixAutoUpdate=false;return 1;};
  let frozen=freezeOne(group.userData.groundMesh);
  const props=cfg.id==='earth'?(group.userData.syntheticProps||[]):(group.userData.groundSeated||group.userData.syntheticProps||[]);
  for(const o of props)if(o&&!o.isLight)frozen+=freezeOne(o)+LunxModel.freezeStaticPad(o);
  group.userData.frozenTransforms=frozen;
 }
 group.userData.demApplied=true;if(window.UniverseClearLoadIssue)window.UniverseClearLoadIssue('Terrain data');return true;
}
// Compare real transformed vertices on every shared tile/ring boundary.
// Only invoked by the explicit QA capture hook (not in the render loop).
function auditEdges(T,group){
 const tileState=group.userData.regionalTiles,back=group.userData.earthBackdrop;
 if(!tileState?.stitched||!back?.ready)return null;
 const map=new Map(),v=new T.Vector3();let pairs=0,maxGap=0,maxNormal=0,outerPairs=0,localPairs=0;
 const consume=(m,filter,type)=>{
  const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;updateWorldMatrix98(m,true,false);
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);if(!filter(v))continue;
   const key=Math.round(v.x*1000)+':'+Math.round(v.z*1000),a=[v.y,n.getX(i),n.getY(i),n.getZ(i),type];
   if(map.has(key)){const b=map.get(key);pairs++;maxGap=Math.max(maxGap,Math.abs(a[0]-b[0]));maxNormal=Math.max(maxNormal,Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3]));if(type!==b[4]){if(Math.abs(Math.max(Math.abs(v.x),Math.abs(v.z))-340)<.001)localPairs++;else outerPairs++;}}
   else map.set(key,a);
  }
 };
 const on=(v,d)=>Math.abs(Math.max(Math.abs(v.x),Math.abs(v.z))-d)<.001;
 for(const root of tileState.leafObjects||[])walk98(root,o=>{if(o.isMesh)consume(o,v=>Math.abs(v.x/170-Math.round(v.x/170))<1e-5||Math.abs(v.z/170-Math.round(v.z/170))<1e-5,'tile');});
 if(back.near)consume(back.near,v=>on(v,340)||on(v,680),'near');
 if(back.far)consume(back.far,v=>on(v,back.near?680:340),'far');
 return {pairs,localPairs,outerPairs,maxGapM:maxGap,maxNormalDelta:maxNormal};
}

/* Polish31: ONE shared global-DEM fetch/parse per body. Earth-global
 * was fetched and retained three times (globe DEM shell, continuous
 * Earth, loadGlobalDem cache) — three parses and three height arrays
 * for one grid. Every caller now shares this promise and object;
 * a failed fetch clears the cache so the next caller retries. */
const GLOBAL_FILE={earth:'earth-global',moon:'moon-global',mars:'mars-global'};
function loadGlobal(id,nowMs){
 const file=Object.prototype.hasOwnProperty.call(GLOBAL_FILE,id)?GLOBAL_FILE[id]:null; /* deep-local-98 'constructor' fetched a function string */
 if(!file)return Promise.resolve(null);
 const now=Number.isFinite(nowMs)?nowMs:Date.now();pruneTerrainCache(now);
 const hit=globalCache.get(id,now);if(hit)return hit.promise;
 let entry;const promise=fetchWithTimeout('assets/terrain/'+file+'.json',60000).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(d=>{ /* deep-local-86: was unbounded — a hung global DEM pinned every shared waiter */
  if(!d||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<2||d.height<2||d.width>8192||d.height>8192||d.width*d.height>16777216||!d.heights||d.heights.length!==d.width*d.height||!d.heights.every(Number.isFinite))throw Error('Bad global DEM'); /* deep-local-100 grid budget (shipped max 1440x720) */
  return packHeights(d);
 }).catch(e=>{globalCache.deleteIf(id,entry);throw e;});
 entry=globalCache.set(id,promise,now);return promise;
}
window.UniverseTerrain={load,loadGlobal,pruneTerrainCache,terrainCacheStats,TERRAIN_CACHE_TTL_MS,packHeights,sample,apply,siteImagery,localPhotoSpec,applyMicroDetail,prepare,setMap,worldHeight,rawHeight,GUARD,auditEdges,lodBand,mountTiles,LOD_BANDS,backdropSpecs,ringTriangles,fillRegionNoData,repairRegionAlbedo,tileIndex,detachSharedTileIndex,walkStats98};
})();