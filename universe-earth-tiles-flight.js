/* deep-local-85: Simulation-only global Earth quadtree mount, verbatim
   from core. Sole caller is universe-continuous-earth.js, which
   Observation never loads (observation manifest excludes both files).
   Core keeps the shared tile helpers + localPatch/localImagery used by
   the both-worlds surface path. */
(function (root) {
  'use strict';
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
  root.UniverseEarthTiles._registerFlight(function (core) {
  var PI = core.PI, MAX_LAT = core.MAX_LAT, R = core.R,
      terrainFetch = core.terrainFetch, decodePixels = core.decodePixels,
      latAt = core.latAt, bounds = core.bounds,
      tileIndex = core.tileIndex, tileImageryUv = core.tileImageryUv,
      detachSharedTileAttrs = core.detachSharedTileAttrs,
      refinePolicy = core.refinePolicy, tilePressure = core.tilePressure,
      warpBudget = core.warpBudget, longitudeGap = core.longitudeGap,
      releaseTileImage = core.releaseTileImage,
      loadTilePair = core.loadTilePair;

function mount(T,E,group,origin,texture,globalDEM){
 const mobile=(root.UniverseRuntime?.constrained??root.UniverseRuntime?.mobile??root.UniverseRuntime?.report?.().device?.constrained)?? /* batch172/176 */(typeof navigator!=='undefined'&&/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)),maxZoom=mobile?11:13,maxResident=mobile?112:224,N=32;
 const mat=E.patchEarthMaterial?E.patchEarthMaterial(new T.MeshStandardMaterial({map:texture,roughness:1,metalness:0,side:T.FrontSide /* batch217 */,fog:false}),0):new T.MeshStandardMaterial({map:texture,roughness:1,metalness:0,side:T.FrontSide,fog:false}); /*168*/
 const roots=[],nodes=new Map(),parent=new T.Group();parent.name='Earth spherical elevation quadtree';parent.position.copy(origin);group.add(parent);
 /* Static local matrices: parent sits at the origin offset and each tile
  * mesh at its centre, both set once; refinement/eviction write
  * visibility and disposal only. Freeze at mount/build. */
 const freezeTile=o=>{if(o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(parent);
 const stats={resident:0,loaded:0,loading:0,visible:0,level:2,failures:0,imageryLoaded:0,imageryFailures:0,demFailures:0, /*root243-earth*/evicted:0,abandoned:0,requestsQueued:0,buildQueued:0,evictedIncomplete:0,requestsShed:0,imageryDecodeZombies:0,imageryDeferred:0,effectiveConcurrency:1,buildBudget:1,lookaheadKm:0,pruneHeld:0,nearRequestKm:null,admissionFieldKm:0,warp:1,shedEvicted:0,residentTarget:null,cap:maxResident,committed:0,evictionPending:0,admissionHeld:null,sharedIndexBytes:0,sharedImageryUvBytes:0,nodes:0,subLatDeg:null,subLonDeg:null,ceiling288:null,target288:null,admissionCap288:null,decision288:null,loadsStarted288:0,loadAborted288:0,groundKmS289:0,demand289:0,centreLevel291:null,centreImagery291:0,aheadLevel291:null,aheadImagery291:0,chainRequested291:0,loadLatencyMs291:null,preload296:null}; /* root288 orbit turnover observability: recorder/probe must see tile subpoint vs ship subpoint, ceiling/target and load aborts (root287 resident pinned 70, loaded 52, evicted 0, no fetches after parking, cause invisible in stats) */ /* deep-local-88: node census (roots+children retained, resident or not) */let last=0,tick=0,policy=refinePolicy(mobile,0);const requests=new Set();const buildQueue=[]; /* deep-local-101: request ground/ready live on the node (_reqGround/_reqReady) — a {ground,ready} object per request per tick was up to ~1,343 allocations in the owner wantedCold logs; Set membership/order and last-write-wins match the Map exactly */
 /* root278: turnover throughput must rise with ground-track speed,
 * not fall with warp. warpBudget caps (concurrency 2 / build 2 at
 * warp100) plus quality tileConcurrency 1 (low governor) plus the
 * mobile 1-build/tick cap admitted exactly one tile per 350 ms tick
 * while the subpoint crossed a level-7 tile every ~0.42 s: sibling
 * sets (all 4 children before any shows) never completed ahead, so
 * visible detail decayed level7->3 and prune drained resident
 * 53->25 (root277). Bounded floors instead: at warp>10, up to 4
 * concurrent loads and 4 builds/tick (one sibling set), still under
 * the unchanged resident cap (112 mobile), admission cap and
 * build-held gate, so wider residency is unchanged. */
 /* root289: root278 keyed throughput floors to warp>10, but warp1
 * orbit is the fastest real-time ground demand there is: subpoint
 * ~7.8 km/s crosses a level-8 tile (~156 km) in ~20 s while one
 * load takes 18-68 s wall under saturation (root288). Three
 * independent 1-caps multiplied -- anticipate tileAdmission 1
 * (fps-collapse severe deferral; pressure alone allows 6), quality
 * tileConcurrency 1, mobile build 1/tick -- so a sibling set (all
 * 4 children before any shows) took 4 sequential loads and centre
 * detail never completed before passing (root288b: 8 starts,
 * 5 completions parking->coast01, evicted 1, pruneHeld 1, resident
 * 63-68 vs ceiling 84: headroom was never the limit). Demand is
 * measured ground-track speed (km per wall second between ticks),
 * not warp/phase. Above 0.5 km/s the same bounded sibling-set
 * floors apply, widened to a two-set pipeline (centre set + ahead
 * set, Little's law: 40 s latency / 20 s tile-column period needs
 * ~2 columns in flight): 8 concurrent loads, 8 admissions/tick,
 * builds stay 4/tick (main-thread geometry; fetch/decode are
 * async/worker). Sim (root289-admission/sim.mjs, latency 50 ticks
 * = 40 s, 7.8 km/s): completions 6 -> 44 per 1872 km, near>=7
 * 0 -> 94/300 ticks, committed max 84 = ceiling, never over.
 * Committed ceiling min(cap,residentTarget), heavy-holder/eviction/ascent decision
 * gates and build-held sequencing are unchanged -- the floor only
 * raises the count cap the decision then gates. */
 /* root291: root289 probe still tilesPass=false, land level3-5.
  * Two root causes the root289 sim did not model. (1) Demand was
  * warp<=10 only, so the warp1000 coast (measured ground
  * 19-114 km/wall-s) ran admission cap1/conc4 the whole way and
  * the centre pipeline only started at the warp10/1 drop, ~5 s
  * before the land shot. Demand is measured ground speed at ANY
  * warp (ascent window still excluded); lookahead is 45 s of
  * that speed bounded 120-1800 km. (2) Serial hierarchy: visit()
  * requested children only of a resident refining parent and
  * recursed only when all 4 siblings were resident, so centre
  * detail latency was the SUM of load latencies z3+z4+z5+z6+z7
  * (probe imgMs/demMs 36-58 s each) while the subpoint moved on.
  * Virtual traversal instead: the sibling sets along the
  * subpoint and ahead-point chains are requested in parallel
  * down to the screen-error-demanded level (requestChain291),
  * centre chain first in admission/build order. Same admission/
  * concurrency/build floors, committed ceiling, heavy/eviction/
  * ascent gates and residency cap -- only the request graph and
  * its priority change, no detail/quality cut. stats.level is
  * max visible ANYWHERE (probe read 8 while centre was 4);
  * centreLevel291/centreImagery291 report the drawn tile
  * actually containing the subpoint. */
 let groundKmS289=0,demand289=false,lastTickWall289=0;
 /* root296 pad-idle preload: audit showed pad-point chain sets are
  * already requested to z11 (requestChain291, threshold4 at pad
  * altitude) but throughput at pad idle is quality tileConcurrency1
  * (low governor) / build1 / admission pressure6-critical1, heavy
  * holder and eviction backlog zeroing starts -- root295 probe pad
  * shot: 3 starts, resident20, centreLevel3 at T-10. Worse, the
  * side-sep centre z9 tile (27.861,-80.281, demanded z9 at 85 km:
  * errorPx z8=24.4, z9=12.2 vs threshold12) is never requested at
  * the pad at all: pad and side-sep share the z7 tile and the z8
  * sibling set, but their z9 tiles sit under different z8 parents,
  * so even a perfect pad-point preload caps side-sep centre at z8.
  * Ascent-window demand exclusion (T-30..T+120, MAXQ sequencing)
  * is untouched; the only honest lever is pad idle, before the
  * terminal count. Bounded preload: sibling sets z3..z9 along the
  * centre chains of the pad point plus 8 ring points 90 km out
  * (every ascent azimuth; side-sep subpoint is ~89 km from pad),
  * 40 unique tiles vs 28 pad-only (+12), resident ceiling/cap and
  * heavy/eviction sequencing unchanged, concurrency floor 4 (one
  * sibling set, warp>10 precedent) and build floor 2 only while
  * preload targets are incomplete, admission floor 4 never
  * overriding a severe 1, complete-census wider>=450 holds the
  * floors (preload delta ~12 tiles over pad-only complete).
  * Flown latch: after an ascent window or h>50 km, preload stays
  * off (booster-landing camera near pad must not restart it) until
  * 90 consecutive pad-idle ticks (~31 s, relaunch setup). */
 let padPreload296=false,padPreloadDone296=true,flown296=false,padIdleTicks296=0,censusHold296=false;
 const preloadNodes296=new Set();
 function effConc278(){const q=root.UniverseRuntime?.quality?.().tileConcurrency||4;return Math.min(12,Math.max(q,stats.warp>10?4:0,demand289?12:0,(padPreload296&&!padPreloadDone296&&!censusHold296)?4:0)); /* root291 three sibling sets: centre demand rate ~0.31 tiles/tick at 7.8km/s (sets z3-z8) x 50-tick latency needs ~16 in flight by Little's law; 12 = DEM worker pending cap mobile, beyond it DEM queue-full would build imagery on coarse relief */}
 let aheadLat278=null,aheadLon278=null,ceiling278=maxResident;
 const shedCooldown278=new Map(); /* id -> tick shed (anti-thrash) */
 let buildsThisTick278=0,buildHeld278=false,wb0={warp:1},shedFloor278=null;
 const lat0=28.6084*PI/180,lon0=-80.6043*PI/180;
 /* deep-local-101: tangent-frame basis precomputed once (was
  * three arrays + a map closure + a position clone per update
  * tick); scalar update math below is operand-identical. */
 const _e0=-Math.sin(lon0),_e1=Math.cos(lon0),_u0=Math.cos(lat0)*Math.cos(lon0),_u1=Math.cos(lat0)*Math.sin(lon0),_u2=Math.sin(lat0),_s0=Math.sin(lat0)*Math.cos(lon0),_s1=Math.sin(lat0)*Math.sin(lon0),_s2=-Math.cos(lat0);
 let _frustumPool=null,_matrixPool=null,_frustumPoolT=null;
 function nearPad(lat,lon){return R*Math.acos(Math.max(-1,Math.min(1,Math.sin(lat)*Math.sin(lat0)+Math.cos(lat)*Math.cos(lat0)*Math.cos(lon-lon0))));}
 function make(z,x,y,b){const id=z+':'+x+':'+y,n={id,z,x,y,b:b||bounds(z,x,y),mesh:null,loading:false,failedAt:0,children:null,last:0,lastRefine:0};nodes.set(id,n);stats.nodes=nodes.size;return n;}
 function geom(n,dem,image){
  const b=n.b,center=E.local((b.north+b.south)/2,(b.west+b.east)/2,0),pos=[],uv=image?null:[];
  function vertex(i,j,hOffset=0){
   const fx=i/N,fy=j/N,lon=b.west+(b.east-b.west)*fx,lat=n.z<0?b.north+(b.south-b.north)*fy:latAt(n.y+fy,2**n.z);
   const fine=dem?dem(Math.min(255,fx*255),Math.min(255,fy*255)):E.sample(globalDEM,lat,lon);
   const d=nearPad(lat,lon),fade=Math.max(0,Math.min(1,(d-12000)/80000)),height=Math.max(0,fine)*fade-100*(1-fade)+hOffset;
   const p=E.local(lat,lon,height);pos.push(p[0]-center[0],p[1]-center[1],p[2]-center[2]);if(uv)uv.push((lon+PI)/(2*PI),(lat+PI/2)/PI);return pos.length/3-1;
  }
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)vertex(i,j);
  // Downward skirts hide cracks while adjacent tiles refine independently.
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const skirt=Math.max(20,R*(b.east-b.west)/N*.04);
  edge.forEach(([i,j])=>vertex(i,j,-skirt));
  /* deep-local-81: shared index for every tile; shared unit-square
   * UV for imagery tiles (identical by construction), per-tile
   * lon/lat UV only for atlas tiles. */
  const index=tileIndex(T,N,'grid-skirt');stats.sharedIndexBytes=index.array.byteLength;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(image){const iuv=tileImageryUv(T,N);stats.sharedImageryUvBytes=iuv.array.byteLength;g.setAttribute('uv',iuv);}
  else g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,image?(E.patchEarthMaterial?E.patchEarthMaterial(new T.MeshStandardMaterial({map:image,roughness:1,metalness:0,side:T.FrontSide,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}) /* root291 partial child wins depth over parent beneath */,0):new T.MeshStandardMaterial({map:image,roughness:1,metalness:0,side:T.FrontSide,fog:false})):mat); /*168 same program*/m.position.set(...center);m.name='Earth DEM '+n.id;m.visible=false;parent.add(m);freezeTile(m);n.mesh=m;stats.resident++;return m;
 }
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){const n=make(2,x,y);geom(n,null);roots.push(n);}
 for(const [y,north,south] of [[-1,PI/2,MAX_LAT],[-2,-MAX_LAT,-PI/2]]){const n=make(-1,0,y,{west:-PI,east:PI,north,south});geom(n,null);roots.push(n);}
 async function fetchDEM(n,signal){
  const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+n.z+'/'+n.x+'/'+n.y+'.png',r=await terrainFetch(url,{mode:'cors',signal});if(!r.ok)throw Error('DEM '+r.status);const a=await decodePixels(await r.blob(),signal); /* deep-local-86: abort cancels a queued decode, abandons an in-flight one */
  return (x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,at=(i,j)=>{const k=(Math.min(255,j)*256+Math.min(255,i))*4;return a[k]*256+a[k+1]+a[k+2]/256-32768;};return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;};
 }
 async function fetchImagery(n,signal){
  if(n.z<3||n.z>13)return null;
  /* deep-local-87 hung-bitmap bound: createImageBitmap takes no
 * (trimmed 168; rationale in reports) */
  /* root278 imageryFailures diagnosis: 'EOX decode busy' is
   * backpressure from an aborted decode still settling (zombie),
   * not a network/decode failure -- with tileConcurrency 1 a single
   * zombie made every next imagery attempt throw and count as an
   * imageryFailure (root277: 4-8 failures, 0 network failures), and
   * the tile then built atlas-only, losing real imagery detail.
   * Wait bounded for the zombie to settle; if still busy, defer
   * (counted separately, never as a failure). */
  const conc=effConc278();
  for(let waited278=0;stats.imageryDecodeZombies>=conc&&waited278<2000&&!signal?.aborted;waited278+=50)await new Promise(r=>setTimeout(r,50));
  if(stats.imageryDecodeZombies>=conc)throw Object.assign(Error('EOX decode busy'),{code:'EOX_DECODE_BUSY'});
  const url='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/'+n.z+'/'+n.y+'/'+n.x+'.jpg';
  const r=await terrainFetch(url,{mode:'cors',signal});if(!r.ok)throw Error('EOX '+r.status);
  const blob=await r.blob();
  if(blob&&Number.isFinite(blob.size)&&blob.size>2*1024*1024)throw Error('EOX tile too large');
  if(signal?.aborted)throw Object.assign(Error('Aborted'),{name:'AbortError'});
  const bitmap=await new Promise((resolve,reject)=>{
   let decided=false;
   const onAbort=()=>{if(decided)return;decided=true;stats.imageryDecodeZombies++;reject(Object.assign(Error('Aborted'),{name:'AbortError'}));};
   if(signal?.aborted){decided=true;reject(Object.assign(Error('Aborted'),{name:'AbortError'}));return;} /* never start a decode nobody wants */
   if(signal)signal.addEventListener?.('abort',onAbort,{once:true});
   let raw;try{raw=createImageBitmap(blob,{imageOrientation:'flipY'});}catch(e){raw=Promise.reject(e);}
   Promise.resolve(raw).then(bmp=>{
    signal?.removeEventListener?.('abort',onAbort);
    if(decided){stats.imageryDecodeZombies=Math.max(0,stats.imageryDecodeZombies-1);bmp.close?.();return;}
    decided=true;resolve(bmp);
   },e=>{
    signal?.removeEventListener?.('abort',onAbort);
    if(decided){stats.imageryDecodeZombies=Math.max(0,stats.imageryDecodeZombies-1);return;}
    decided=true;reject(e);
   });
  });
  if(bitmap.width>512||bitmap.height>512){bitmap.close?.();throw Error('EOX tile dimensions too large');}
  const t=new T.Texture(bitmap);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(16,root.UniverseRuntime?.quality?.().anisotropy||8) /*root286: imagery tiles capped at 4 while atlas/clouds sample at 8-16; grazing orbit view footprint ratio exceeds 4 toward frame edges, mip blur along view direction (soft coast). Same texture/residency, sampler state only, governor still decides*/;t.needsUpdate=true;return t;
 }
 function load(n){
  if(disposed||n.mesh||n.loading||n.buildQueued||Date.now()-n.failedAt<60000||stats.loading>=effConc278()||stats.resident+stats.loading+buildQueue.length>=maxResident)return false; /* committed cap: build-queued tiles are residency already */
  n.loading=true;stats.loading++;const abort=new AbortController();n.abort=abort;
  stats.loadsStarted288++;const st288={id:n.id,t0:Date.now()};(stats.loadStages288=stats.loadStages288||[]).push(st288);if(stats.loadStages288.length>24)stats.loadStages288.shift();const timeout=setTimeout(()=>{st288.abortReason='timeout90s';abort.abort();},90000); /* root288: 15s wall timeout aborted every orbit tile load under main-thread saturation (SwiftShader/owner fps0.5-6): stage proof both branches AbortError at 23-26s, neither DEM nor imagery settled, network already fulfilled - each await hop queues behind multi-second frames, timer wins race, resident/loaded pinned, centre land atlas-soft. 90s bounded by loading concurrency + committed resident cap; prune/disposeOne still aborts stale tiles promptly. */n.stage288=st288;
  loadTilePair(()=>fetchDEM(n,abort.signal).then(v=>{st288.demMs=Date.now()-st288.t0;return v;},e=>{st288.demErrMs=Date.now()-st288.t0;st288.demErr=String(e&&e.name||e);throw e;}),()=>fetchImagery(n,abort.signal).then(v=>{st288.imgMs=Date.now()-st288.t0;return v;},e=>{st288.imgErrMs=Date.now()-st288.t0;st288.imgErr=String(e&&e.name||e);throw e;}).catch(e=>{if(e&&e.code==='EOX_DECODE_BUSY')stats.imageryDeferred++;else if(!abort.signal.aborted)stats.imageryFailures++;return null;}),()=>{if(!abort.signal.aborted)stats.demFailures++;}).then(([d,image])=>{
   if(abort.signal.aborted||nodes.get(n.id)!==n){releaseTileImage(image);stats.abandoned++;return;}
   /* Build stagger: geometry construction (33x33 vertices +
 * (trimmed 168; rationale in reports) */
   {const ms291=Date.now()-st288.t0;stats.loadLatencyMs291=stats.loadLatencyMs291==null?ms291:Math.round(stats.loadLatencyMs291*0.7+ms291*0.3);}n.buildQueued=true;buildQueue.push({n,d,image});stats.buildQueued=buildQueue.length;drainBuilds278(); /* root278: build on completion within same per-tick budget, halving set pipeline latency */ /* marked: visit/load must not re-request a tile whose build is queued (duplicate fetch + double residency) */
  }).catch(()=>{st288.endMs=Date.now()-st288.t0;if(abort.signal.aborted)stats.loadAborted288++;else{n.failedAt=Date.now();stats.failures++;}}).finally(()=>{clearTimeout(timeout);if(n.abort===abort)n.abort=null;n.loading=false;stats.loading=Math.max(0,stats.loading-1);}); /* deep-local-86: dispose() zeroes stats.loading while loads are in flight; their finally used to drive it negative */
  return true;
 }
 function children(n){return n.children||(n.children=[0,1,2,3].map(i=>make(n.z+1,n.x*2+i%2,n.y*2+(i>>1))));}
 function hide(n){walk98(n,function(c){if(c.mesh)c.mesh.visible=false;});} /* deep-local-98 iterative */
 function disposeOne(n){if(n.stage288&&n.loading)n.stage288.abortReason='disposeOne';n.abort?.abort();
  /* Polish8: a build-queued tile disposed by shed/prune left its
   * queue entry (and decoded imagery) behind — committed
   * accounting kept counting dead residency, admission stayed
   * held behind it, and the image freed only when the drain
   * reached it ticks later. Purge + release now. */
  if(n.buildQueued){const qi=buildQueue.findIndex(j=>j.n===n);if(qi>=0){releaseTileImage(buildQueue[qi].image);buildQueue.splice(qi,1);stats.buildQueued=buildQueue.length;}n.buildQueued=false;}
  if(n.mesh){detachSharedTileAttrs(n.mesh.geometry);n.mesh.geometry.dispose();if(n.mesh.material!==mat){const tex=n.mesh.material.map;releaseTileImage(tex);n.mesh.material.dispose();if(tex)stats.imageryLoaded--;}n.mesh.removeFromParent();n.mesh=null;stats.resident--;stats.evicted++;}nodes.delete(n.id);stats.nodes=nodes.size;}
 function prune(n,budget,pressure,_d98,_seen105){/* deep-local-105: shared-child DAG re-walk — prune recursed per child with no seen set, so a node shared under k parents re-pruned its whole subtree k times per level (exponential in depth, depth cap 64). Seen Map node->shallowest depth pruned this tick: a repeat at same/deeper depth is skipped, a shallower repeat still runs (it may recurse where the deep one could not), so walks are O(65*nodes). Sane quadtree: each node once, order/budget/results bit-identical. */
  const _seenP=_seen105||new Map(),_depthP=_d98||0;
  if(!n||typeof n!=='object'||(_seenP.has(n)&&_seenP.get(n)<=_depthP))return;_seenP.set(n,_depthP);/* Residency pressure (owner log 2026-12-14 21:10Z: resident
 * (trimmed 168; rationale in reports) */
  const grace=pressure&&!n.refining?4:policy.pruneTicks;
  /* Incomplete-set pressure eviction: a partially resident sibling
 * (trimmed 168; rationale in reports) */
  if(pressure&&n.children&&n.mesh&&n.mesh.visible&&tick-n.lastRefine>2){
   /* deep-local-104: these three prune walks had no seen set —
    * a cyclic/shared children graph (the corrupt-graph class
    * walk98 bounds everywhere else) hung prune forever or
    * disposed shared tiles repeatedly. Each node once; sane
    * quadtree order/results bit-identical. */
   /* deep-local-105: subtreeBusy was re-walked fresh for every
 * (trimmed 168; rationale in reports) */
   const busyMemo=new Map();
   const subtreeBusy=c=>{
    if(busyMemo.has(c))return busyMemo.get(c);
    const st=[[c,false]],seenBusy=new Set();let cyclic=false;
    while(st.length){const [x,expanded]=st.pop();if(!x||typeof x!=='object'||busyMemo.has(x))continue;
     if(!expanded){if(seenBusy.has(x)){cyclic=true;continue;}seenBusy.add(x);st.push([x,true]);for(const k of x.children||[])if(k&&typeof k==='object'&&!busyMemo.has(k))st.push([k,false]);}
     else{let busy=!!(x.mesh||x.loading||x.buildQueued);if(!busy)for(const k of x.children||[])if(k&&typeof k==='object'&&busyMemo.get(k)){busy=true;break;}busyMemo.set(x,busy);}}
    if(cyclic){busyMemo.clear();const st2=[c],seen2=new Set();while(st2.length){const x=st2.pop();if(!x||typeof x!=='object'||seen2.has(x))continue;seen2.add(x);if(x.mesh||x.loading||x.buildQueued)return true;for(const k of x.children||[])st2.push(k);}return false;}
    return busyMemo.get(c)||false;};
   /* Incomplete direct set with anything resident beneath it —
    * including the continuation state where a previous budget
    * disposed the direct children and only grandchildren remain. */
   const partial=n.children.filter(subtreeBusy);
   if(partial.length&&n.children.some(c=>!c.mesh)){
    /* Perf audit: dispose the partial subtrees WHOLE, deepest
 * (trimmed 168; rationale in reports) */
    for(const c of partial)hide(c);
    const stack=[];for(const c of partial)stack.push(c);
    const order=[],seenOrder=new Set();while(stack.length){const c=stack.pop();if(!c||typeof c!=='object'||seenOrder.has(c))continue;seenOrder.add(c);order.push(c);for(const k of c.children||[])stack.push(k);}
    order.sort((a,b)=>b.z-a.z);
    for(const c of order){
     if(!c.mesh&&!c.loading&&!c.buildQueued)continue;
     if(budget.left<=0)break;
     budget.left--;const wasResident=!!c.mesh;disposeOne(c);
     if(wasResident)stats.evictedIncomplete++;
    }
    busyMemo.clear(); /* disposal changed busy flags */
    const anyLeft=n.children.some(subtreeBusy);
    if(!anyLeft)n.children=null;
    return;
   }
  }
  if(n.children&&tick-n.lastRefine>grace&&n.mesh&&n.mesh.visible){
   /* Sequenced eviction: disposing a whole subtree at once (geometry +
    * imagery textures) is the same burst pattern as the screens/cabin
    * restore storm. Mobile disposes a few meshes per update, and the
    * parent is already visible, so the surface never holes. */
   const stack=[...n.children],seenPrune=new Set();let done=true;
   while(stack.length){const c=stack.pop();if(!c||typeof c!=='object'||seenPrune.has(c))continue;seenPrune.add(c);if(c.children)stack.push(...c.children);
    /* Perf audit: aborting/purging a loading or build-queued tile
     * is work too (abort + queue splice + image release); it used
     * to run unbounded beside the mesh budget in one tick. */
    if(c.mesh||c.loading||c.buildQueued){if(budget.left<=0){done=false;break;}budget.left--;}
    disposeOne(c);}
   if(done)n.children=null;
  }else if((_d98||0)<=64)for(const c of n.children||[])prune(c,budget,pressure,(_d98||0)+1,_seenP);} /* deep-local-98 depth guard, quadtree <=13 sane */
 function groundDistance(n,lat,lon){const b=n.b;const dx=longitudeGap(lon,b.west,b.east);const dy=Math.max(b.south-lat,0,lat-b.north);return Math.hypot(R*dy,R*dx*Math.max(.05,Math.cos(lat)));}
 function contains291(n,lat,lon){const b=n.b;return lat>=b.south&&lat<=b.north&&lon>=b.west&&lon<=b.east;}
 function markReq291(c,chain){if(c._chainTick291===tick)c._chain291=Math.max(c._chain291||0,chain);else{c._chain291=chain;c._chainTick291=tick;}}
 /* root291 virtual chain traversal (see demand comment): request
  * every sibling set on the centre/ahead path in parallel, down
  * to the level screen error demands at arrival distance. A set
  * is demanded while its parent error exceeds the plain policy
  * threshold (no hysteresis: chain stops at the honest level,
  * visit() hysteresis may still refine one more once resident). */
 function requestChain291(node,lat,lon,h,screenH,seen,capZ296){
  if(!node||node.z<0||node.z>=(capZ296||maxZoom)||seen.has(node))return;seen.add(node);
  const adm=root.__anticipateAdmission;
  if(adm&&(adm.ascentWindow||adm.launchWindow==='ascent'))return; /* MAXQ sequencing caps stay */
  const groundC=groundDistance(node,lat,lon);
  const groundA=aheadLat278==null?Infinity:groundDistance(node,aheadLat278,aheadLon278);
  const ground=Math.min(groundC,groundA),b=node.b;
  const error=R*Math.max(b.north-b.south,(b.east-b.west)*Math.cos(lat))/N;
  if(error*screenH/Math.max(50,Math.hypot(h,ground))<=policy.errorThreshold)return;
  node.refining=true;node.lastRefine=tick; /* prune grace: chain sets are wanted, not stale */
  const cs=children(node),ready=cs.filter(c=>c.mesh||c.buildQueued).length;
  for(const c of cs){
   if(capZ296){c._preload296=true;c._reqPad296=groundDistance(c,lat0,lon0);preloadNodes296.add(c);} /* root296 mark even if visit already requested/loaded it: priority + completion accounting */
   const chain=contains291(c,lat,lon)?2:(aheadLat278!=null&&contains291(c,aheadLat278,aheadLon278)?1:0);
   if(!c.mesh&&!c.loading&&!c.buildQueued&&(!c.failedAt||requestNow-c.failedAt>=60000)&&!(shedCooldown278.has(c.id)&&tick-shedCooldown278.get(c.id)<180)){
    c._reqGround=Math.min(groundDistance(c,lat,lon),aheadLat278==null?Infinity:groundDistance(c,aheadLat278,aheadLon278));
    c._reqReady=ready;c._reqSetGround=ground;markReq291(c,contains291(node,lat,lon)?2:1);requests.add(c);stats.chainRequested291++;} /* root291 set-level priority, gate level first; centre set before ahead set (ahead-first at coast speed sim-tested: ahead sets evicted before arrival, land centre>=7 181->0) */
   else if(chain)markReq291(c,contains291(node,lat,lon)?2:1);
   if(chain)requestChain291(c,lat,lon,h,screenH,seen,capZ296);
  }
 }
 function drawnLevel291(lat,lon,residentOnly){
  let best=null;
  for(const r of roots){let n=r;
   while(n&&contains291(n,lat,lon)){
    if(n.mesh&&(n.mesh.visible||residentOnly))best=n;
    if(n.children){const c=n.children.find(c=>contains291(c,lat,lon));if(c&&c.mesh){n=c;continue;}} /* root291 partial display: resident containing child is drawn over parent */
    break;}}
  return best?{level:best.z,imagery:best.mesh.material!==mat?1:0}:{level:null,imagery:0};
 }
 function visit(n,lat,lon,h,screenH,frustum,_d98,_seen105,display278){const display=display278!==false;if(!n.mesh||(_d98||0)>64)return; /* deep-local-105: same shared-child DAG bound as prune — visit recursed per child with no seen set (exponential re-walk + stats.visible double-counted shared tiles). Seen Map node->shallowest depth this tick; mesh/depth refusal above does not mark seen, so a shallower path can still visit. Sane tree bit-identical. */
  const _seenV=_seen105||new Map(),_depthV=_d98||0;
  if(_seenV.has(n)&&_seenV.get(n)<=_depthV)return;_seenV.set(n,_depthV); /* deep-local-98: refine depth is maxZoom-capped (<=13); guard only stops a corrupt cycle */const b=n.b,ground=groundDistance(n,lat,lon),distance=Math.max(50,Math.hypot(h,ground));
  const error=R*Math.max(b.north-b.south,(b.east-b.west)*Math.cos(lat))/N,inView=!frustum||frustum.intersectsObject(n.mesh);
  const groundCap=Math.max(45000,1.3*Math.sqrt(h*(2*R+h))),errorPx=error*screenH/distance;
  /* Hysteresis: a tile that is refining keeps refining until the error
   * falls well below the enter threshold or it leaves the ground cap
   * by a margin, so dragging across the frustum/threshold edge does
   * not toggle parent<->children (and prune/reload) every sweep. */
  /* root278 lookahead: refine/request the ground track ahead of the
   * subpoint (predicted from last tick's movement, distance-capped)
   * so sibling sets complete before arrival instead of starting
   * when the tile enters the frustum. Screen error for a prefetch
   * tile is judged at its predicted-arrival distance -- detail is
   * still decided by distance/screen error, never by warp/phase. */
  const groundAhead=aheadLat278==null?Infinity:groundDistance(n,aheadLat278,aheadLon278);
  const prefetch=!inView&&groundAhead<groundCap*.65;
  const errorPx278=prefetch?error*screenH/Math.min(distance,Math.max(50,Math.hypot(h,groundAhead))):errorPx;
  const refine=(inView||prefetch)&&n.z>=0&&n.z<maxZoom&&(ground<groundCap*(n.refining?1.15:1)||prefetch)&&errorPx278>policy.errorThreshold*(n.refining?.6:1);
  n.refining=refine;n.last=tick;
  if(refine){n.lastRefine=tick;const cs=children(n);const sorted=cs.slice().sort((a,b)=>groundDistance(a,lat,lon)-groundDistance(b,lat,lon));
   /* Completion-first: sibling sets that are nearly resident load
    * before fresh fronts, so resident slots produce visible swaps
    * instead of hidden 1-3-of-4 sets that can never show. */
   const ready=cs.filter(c=>c.mesh||c.buildQueued).length;
   /* deep-local-88: a child inside its 60 s failure cooldown is
 * (trimmed 168; rationale in reports) */
   for(const c of sorted)if(!c.mesh&&!c.loading&&!c.buildQueued&&(!c.failedAt||requestNow-c.failedAt>=60000)&&!(shedCooldown278.has(c.id)&&tick-shedCooldown278.get(c.id)<180)) /* root278 shed cooldown */{c._reqGround=Math.min(groundDistance(c,lat,lon),aheadLat278==null?Infinity:groundDistance(c,aheadLat278,aheadLon278));c._reqReady=ready;c._reqSetGround=Math.min(ground,groundAhead);markReq291(c,contains291(n,lat,lon)?2:(aheadLat278!=null&&contains291(n,aheadLat278,aheadLon278)?1:0));requests.add(c); /* root278 set-level field; root291 gate set chain-marked */}
   {const seen291=new Set();for(const c of cs)if(contains291(c,lat,lon)||(aheadLat278!=null&&contains291(c,aheadLat278,aheadLon278)))requestChain291(c,lat,lon,h,screenH,seen291);} /* root291 parallel centre/ahead chains */
   if(cs.every(c=>c.mesh)){
    if(display&&inView){n.mesh.visible=false;for(const c of sorted)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV,true);return;}
   }else if(cs.some(c=>c.mesh)){
    /* root291 partial sibling display: a resident child draws over
     * its parent (parent stays visible beneath, covering missing
     * siblings at coarse detail; imagery material polygonOffset
     * wins depth over the parent). All-4-or-nothing meant centre
     * detail waited for far siblings thousands of km away and
     * demand rate was 4 tiles/level/column (~0.31/tick at
     * 7.8 km/s) against conc/latency throughput 0.16-0.24/tick:
     * centre could never catch up. Containing tile alone now
     * sharpens centre; siblings fill the frame as slots allow.
     * No hole, no invented detail: missing area is the real
     * parent tile, resident area is real imagery. */
    if(display&&inView){n.mesh.visible=true;stats.visible++;stats.level=Math.max(stats.level,n.z);
     for(const c of sorted)if(c.mesh)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV,true);else hide(c);return;}
    n.mesh.visible=display;for(const c of sorted)if(c.mesh)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV,false);return;
   }
   if(cs.every(c=>c.mesh)){
    /* Prefetch-complete: parent stays the drawn tile, children stay
     * resident-hidden until they enter the frustum, but keep
     * refining deeper ahead (display=false subtree). */
    n.mesh.visible=display;for(const c of sorted)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV,false);return;}}
  /* Display retention: resident children stay on screen through a
   * frustum excursion within the prune grace, so dragging away and
   * back does not swap parent<->children each sweep. Loading new
   * refinement still requires inView above. */
  /* root278 retention: complete deep sets stay shown while residency
   * has headroom under the ceiling -- hiding/evicting them below cap
   * freed nothing and only destroyed detail (resident 53->25 at cap
   * 112). Near the ceiling the pruneTicks grace applies as before. */
  if(n.children&&n.children.every(c=>c.mesh)&&(tick-n.lastRefine<=policy.pruneTicks||stats.resident<ceiling278-8)){
   n.mesh.visible=false;for(const c of n.children)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV,display);return;}
  for(const c of n.children||[])hide(c);n.mesh.visible=display;if(display){stats.visible++;stats.level=Math.max(stats.level,n.z);}
 }
 let lastLat=lat0,lastLon=lon0,requestNow=0; /* deep-local-88: one failure-cooldown clock per update tick */
 /* anticipate-2 proactive resident reduction (owner log
 * (trimmed 168; rationale in reports) */
 /* deep-local-156: while the one Earth group draws these tiles
 * (trimmed 168; rationale in reports) */
 let drawnInDestination=false;
 function setDrawnInDestination(v){drawnInDestination=!!v;stats.drawnInDestination=drawnInDestination;return drawnInDestination;}
 function shedResident(target,budget,turnover){
  /* root247: blanket destination gate deadlocked coast turnover —
   * resident sat at the anticipate ceiling (63/63, loading 0,
   * requestsShed thousands at warp 100) so nearest coast/land
   * tiles ahead could never be admitted and the drawn surface
   * stayed stale flat ocean. External watchdog sheds stay gated
   * while destination draws the tiles; the tile system's own
   * bounded turnover (farthest subtree first, parent tile shown
   * in its place, no hole) is the LOD mechanism itself. */
  if(drawnInDestination&&!turnover)return {before:stats.resident,after:stats.resident,evicted:0,cancelled:0,gated:'earth-destination'}; /* deep-local-156 */
  if(!mobile||!Number.isFinite(target)||stats.resident<=target)return {before:stats.resident,after:stats.resident,evicted:0,cancelled:0};
  const before=stats.resident;let left=budget==null?24:budget,evicted=0,cancelled=0;
  /* takeover-seq: the first candidate subtree used to dispose
 * (trimmed 168; rationale in reports) */
  while(stats.resident>target&&left>0){
   let best=null,bestKey=null;
   /* deep-local-98: shed candidate scan + descendant collect were
    * hand recursion; iterative preorder/postorder, same order. */
   for(const r of roots)walk98(r,function(n){if(n.children&&n.mesh&&n.children.some(c=>c.mesh||c.loading||c.buildQueued)){
      const hidden=n.mesh.visible?0:1;
      /* root278: candidate distance is nearest of current/ahead
       * ground, so prefetched ahead tiles are never shed for the
       * demand they themselves serve. */
      const candGround278=Math.min(groundDistance(n,lastLat,lastLon),aheadLat278==null?Infinity:groundDistance(n,aheadLat278,aheadLon278));
      const key=[hidden,candGround278,n.z];
      if(!bestKey||key[0]>bestKey[0]||(key[0]===bestKey[0]&&(key[1]>bestKey[1]||(key[1]===bestKey[1]&&key[2]>bestKey[2])))){best=n;bestKey=key;}}});
   if(!best)break;
   /* root278 anti-thrash: turnover shed only frees slots from a
    * subtree materially farther than the nearest waiting request.
    * Demand>cap frontier sets otherwise alternately shed/reload
    * each other forever (sim: two level-8 sets cycling 4/tick
    * stationary); the nearer resident detail simply stays. */
   if(turnover&&Number.isFinite(shedFloor278)&&bestKey[1]<=shedFloor278)break;
   const descendants=[];
   {const _seenC=new Set(),_stackC=[{n:best,stage:0}];
    while(_stackC.length){const _f=_stackC[_stackC.length-1];
     if(_f.stage===0){_f.stage=1;
      if(!_f.n||typeof _f.n!=='object'||_seenC.has(_f.n)){_stackC.pop();continue;}
      _seenC.add(_f.n);
      const _kids=Array.isArray(_f.n.children)?_f.n.children:[];
      for(let i=_kids.length-1;i>=0;i--)_stackC.push({n:_kids[i],stage:0});
      continue;}
     _stackC.pop();
     if(_f.n!==best)descendants.push(_f.n);}} /* root278: all descendants, orphans below */
   const _gd=new Map(descendants.map(c=>[c,groundDistance(c,lastLat,lastLon)]));descendants.sort((a,b)=>b.z-a.z||_gd.get(b)-_gd.get(a)); /* distance once per tile, not per comparison */
   let disposedHere=0;
   for(const c of descendants)if(!c.mesh&&!c.loading&&!c.buildQueued)nodes.delete(c.id); /* root278: shed orphan node objects accumulated unbounded in the map (438 nodes vs 108 resident in sim) */
   stats.nodes=nodes.size;
   for(const c of descendants){
    if(left<=0||stats.resident<=target)break;
    if(!c.mesh&&!c.loading&&!c.buildQueued)continue;
    const wasResident=!!c.mesh;
    if(wasResident){shedCooldown278.set(c.id,tick);if(shedCooldown278.size>512)shedCooldown278.delete(shedCooldown278.keys().next().value);}
    disposeOne(c);disposedHere++;left--; /* budget bounds cancellations too: aborting a whole loading/build-queued subtree in one call was an unbounded burst */
    if(wasResident)evicted++;else cancelled++;
   }
   if(!disposedHere)break; /* no progress possible: never spin */
   if(!best.children.some(c=>c.mesh||c.loading||c.buildQueued))best.children=null;
   best.refining=false;best.mesh.visible=true;
  }
  stats.shedEvicted+=evicted;stats.residentTarget=target;
  return {before,after:stats.resident,evicted,cancelled};
 }
 let disposed=false;
 function drainBuilds278(){
  if(buildHeld278)return;
  if((wb0.warp>10||demand289||(padPreload296&&!padPreloadDone296))&&buildQueue.length>1)buildQueue.sort((a,b)=>{const ca=a.n._chainTick291===tick?a.n._chain291||0:0,cb=b.n._chainTick291===tick?b.n._chain291||0:0;return ((b.n._preload296?1:0)-(a.n._preload296?1:0))||((cb?0:1)-(ca?0:1))||cb-ca||((ca&&cb)||(a.n._preload296&&b.n._preload296)?a.n.z-b.n.z:0)||groundDistance(a.n,lastLat,lastLon)-groundDistance(b.n,lastLat,lastLon);}); /* root291 centre chain builds first; root296 preload sets gate-first at pad idle */
  while(buildsThisTick278<stats.buildBudget&&buildQueue.length){const job=buildQueue.shift();job.n.buildQueued=false;buildsThisTick278++;
   if(nodes.get(job.n.id)!==job.n||job.n.mesh){releaseTileImage(job.image);stats.abandoned++;}
   else{try{geom(job.n,job.d,job.image);stats.loaded++;if(job.image)stats.imageryLoaded++;}catch(e){releaseTileImage(job.image);stats.failures++;}}}
  stats.buildQueued=buildQueue.length;
 }
 function update(camera){if(disposed)return;const now=performance.now();if(now-last<350)return;last=now;tick++;
  /* Polish23: read the central gate once per tick. Tile geometry
   * builds (build-queue drain) are admission too — on mobile they
   * wait while a heavy holder runs or evictions are undrained;
   * the parent tile stays visible, so no hole. */
  let evictionPending=0,heavyHolder=null;
  try{evictionPending=root.__evictionPending?.()||0;}catch(e){}
  try{heavyHolder=(typeof root.__heavyHolder==='function'?root.__heavyHolder():root.__heavyHolderKind)||null;}catch(e){}
  const buildHeld=mobile&&(heavyHolder||evictionPending>0); /* batch33 1 build/tick */
  wb0=warpBudget(root.UniverseSpeed?.get?.());
  /* root247: at warp the FIFO build queue built stale ocean tiles
   * behind the ship while the coast/land tile under it waited.
   * Nearest-to-ship builds first (last tick ground point); the
   * per-tick build budget itself is unchanged. */
  stats.buildBudget=(wb0.warp>10||demand289)?4:Math.min(mobile?((padPreload296&&!padPreloadDone296&&!censusHold296)?2:1):8,wb0.buildPerTick); /* root278/289 sibling-set build floor at warp or ground-track demand, bounded 4; root296 pad-idle preload build floor 2; buildHeld gate above still holds all builds */
  buildsThisTick278=0;buildHeld278=buildHeld;drainBuilds278();stats.visible=0;stats.level=2;
  let vx=camera.position.x-origin.x,vy=camera.position.y-origin.y+R,vz=camera.position.z-origin.z;
  if(!Number.isFinite(vx)||!Number.isFinite(vy)||!Number.isFinite(vz)){const p=camera.position.clone?.().sub?.(origin);if(p){vx=p.x;vy=p.y+R;vz=p.z;}} /* duck-typed camera without x/y/z keeps the old clone path */
  const r=Math.hypot(vx,vy,vz),h=Math.max(0,r-R);
  // Rotate tangent frame back to geocentric coordinates.
  const q0=_e0*vx+_u0*vy+_s0*vz,q1=_e1*vx+_u1*vy+_s1*vz,q2=0*vx+_u2*vy+_s2*vz,lat=Math.asin(q2/r),lon=Math.atan2(q1,q0);
  // Refine visible tiles only, but retain their coarse parent when not in
  // view so a fast camera turn never exposes a missing part of Earth.
  let frustum=null;
  if(T.Frustum&&T.Matrix4&&camera.projectionMatrix&&camera.matrixWorldInverse){
   updateMatrixWorld98(camera);updateWorldMatrix98(parent,true,true);
   if(!_frustumPool||_frustumPoolT!==T){_frustumPool=new T.Frustum();_matrixPool=new T.Matrix4();_frustumPoolT=T;} /* deep-local-101 pooled, rebuilt per tick */
   frustum=_frustumPool.setFromProjectionMatrix(_matrixPool.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  }
  requests.clear();requestNow=Date.now();
  stats.subLatDeg=+(lat*180/PI).toFixed(3);stats.subLonDeg=+(lon*180/PI).toFixed(3);stats.altKm288=Math.round(h/1000);policy=refinePolicy(mobile,h,mobile?camera.userData?.renderViewportHeight:(typeof innerHeight!=='undefined'?innerHeight:800) /* batch176 */);
  const wb=warpBudget(root.UniverseSpeed?.get?.());stats.warp=wb.warp;
  /* root278: warp errorScale no longer coarsens detail -- screen
   * error/distance alone decides refinement at any warp (the 1.5x
   * warp100 threshold dropped a whole level borderline). Churn is
   * bounded by residency/admission/build caps, not by detail. */
  const anticipateTarget278=root.__anticipateAdmission?.residentTarget;
  ceiling278=Number.isFinite(anticipateTarget278)?Math.min(maxResident,anticipateTarget278):maxResident;stats.ceiling288=ceiling278;stats.target288=Number.isFinite(anticipateTarget278)?anticipateTarget278:null;
  {const dLat278=lat-lastLat;let dLon278=lon-lastLon;dLon278=Math.atan2(Math.sin(dLon278),Math.cos(dLon278));
   const moveKm278=R*Math.hypot(dLat278,dLon278*Math.cos(lat))/1000;
   /* root289 measured ground speed: move per wall second between
    * update ticks (EMA, stall/teleport ticks excluded). Ascent
    * window never raises demand: MAXQ sequencing caps stay. */
   {const dtWall289=lastTickWall289?(now-lastTickWall289)/1000:0;lastTickWall289=now;
    if(tick>1&&dtWall289>0.05&&dtWall289<10&&moveKm278<2000){const inst289=moveKm278/dtWall289;groundKmS289=groundKmS289?groundKmS289*0.5+inst289*0.5:inst289;}else if(dtWall289>=10)groundKmS289*=0.5; /* long stall: stale speed decays, no floor on resume */
    const adm289=root.__anticipateAdmission;
    demand289=mobile&&groundKmS289>0.5&&!(adm289&&(adm289.ascentWindow||adm289.launchWindow==='ascent')); /* root291 any warp: warp1000 coast ground 19-114 km/wall-s is the highest demand there is; ascent window still excluded */
    stats.groundKmS289=+groundKmS289.toFixed(2);stats.demand289=demand289?1:0;}
   if(tick>1&&moveKm278>1&&moveKm278<2000){/* root289 lookahead was capped at 8 ticks (29 km in root288, <1/5 tile): sets started at the centre and finished behind it. Ahead distance now covers load latency at measured ground speed (45 s, root288 loads 18-68 s), bounded 120-600 km inside the admission field; detail still judged at predicted-arrival distance. */
    const aheadSec291=stats.loadLatencyMs291?Math.min(60,Math.max(15,stats.loadLatencyMs291/1000*1.2)):45;const aheadTicks278=demand289?Math.min(1800,Math.max(120,groundKmS289*aheadSec291))/moveKm278:Math.min(8,1800/moveKm278); /* root291 lookahead = measured load latency x1.2 of ground track (45 s default, warp coast included; fixed 45 s prefetched too far at low latency, sets evicted before arrival, and too near at probe 36-58 s latency) */
    aheadLat278=Math.max(-MAX_LAT,Math.min(MAX_LAT,lat+dLat278*aheadTicks278));
    aheadLon278=Math.atan2(Math.sin(lon+dLon278*aheadTicks278),Math.cos(lon+dLon278*aheadTicks278));
    stats.lookaheadKm=Math.round(moveKm278*aheadTicks278);}
   else{aheadLat278=null;aheadLon278=null;stats.lookaheadKm=0;}}
  const _visitSeen105=new Map();for(const n of roots.slice().sort((a,b)=>groundDistance(a,lat,lon)-groundDistance(b,lat,lon)))visit(n,lat,lon,h,policy.screenH,frustum,0,_visitSeen105);
  {const adm296=root.__anticipateAdmission,ascent296=!!(adm296&&(adm296.ascentWindow||adm296.launchWindow==='ascent'));
   if(ascent296||h>50000){flown296=true;padIdleTicks296=0;}
   const candidate296=mobile&&wb.warp<=10&&!ascent296&&h<3000&&nearPad(lat,lon)<25000;
   if(candidate296){padIdleTicks296++;if(flown296&&padIdleTicks296>=90)flown296=false;}else if(!ascent296&&h<=50000)padIdleTicks296=0;
   padPreload296=candidate296&&!flown296;
   const c296=root.__census191,w296=c296?.residencyWiderTotalMiBEstimate;
   censusHold296=!!(c296&&!c296.censusPartial&&!c296.censusDeferred&&!c296.censusStale227&&!c296.censusPartialLowerBound&&!c296.censusTruncated&&Number.isFinite(w296)&&w296>=450); /* root296 complete-census wider gate for the floors; partial census never holds (root291 scope honesty) */
   if(padPreload296){
    for(let i296=0;i296<9;i296++){
     let pLat296=lat0,pLon296=lon0;
     if(i296>0){const brg296=(i296-1)*PI/4,ang296=90000/R;
      pLat296=Math.asin(Math.sin(lat0)*Math.cos(ang296)+Math.cos(lat0)*Math.sin(ang296)*Math.cos(brg296));
      pLon296=lon0+Math.atan2(Math.sin(brg296)*Math.sin(ang296)*Math.cos(lat0),Math.cos(ang296)-Math.sin(lat0)*Math.sin(pLat296));}
     const root296=roots.find(n=>n.z===2&&contains291(n,pLat296,pLon296));
     if(root296)requestChain291(root296,pLat296,pLon296,85000,policy.screenH,new Set(),9); /* per-point seen: ring chains share ancestors, a shared seen would prune every divergent ring set (targets28 pad-only in sim) */ /* judged at side-sep altitude, capped z9: detail the ascent centre actually demands */
    }
   }
   let resident296=0;for(const n of preloadNodes296){if(nodes.get(n.id)!==n){preloadNodes296.delete(n);continue;}if(n.mesh)resident296++;} /* shed/pruned target nodes leave the set, else done could never re-complete after orbit turnover */
   padPreloadDone296=preloadNodes296.size>0&&resident296>=preloadNodes296.size;
   stats.preload296={active:padPreload296?1:0,done:padPreloadDone296?1:0,targets:preloadNodes296.size,resident:resident296,flown:flown296?1:0,censusHold:censusHold296?1:0};
  }
  {const c291=drawnLevel291(lat,lon);stats.centreLevel291=c291.level;stats.centreImagery291=c291.imagery;
   if(aheadLat278!=null){const a291=drawnLevel291(aheadLat278,aheadLon278,true);stats.aheadLevel291=a291.level;stats.aheadImagery291=a291.imagery;}
   else{stats.aheadLevel291=null;stats.aheadImagery291=0;}}
  lastLat=lat;lastLon=lon;
  /* Proactive shed BEFORE admission: watchdog resident target
   * (pressure 75% / critical 57% of cap) shrinks the resident
   * set itself, farthest first, ahead of burst/handoff. */
  const anticipateTarget=root.__anticipateAdmission?.residentTarget;
  const anticipateAdmission=root.__anticipateAdmission?.tileAdmission;
  let admissionCap0=Math.min(wb.admission,mobile?12:Infinity,Number.isFinite(anticipateAdmission)?anticipateAdmission:Infinity);
  /* root289 admission floor under ground-track demand (see
   * effConc278): two sibling sets per tick. Never while a heavy
   * holder runs or evictions are undrained -- sequencing first;
   * tileAdmissionDecision below still zeroes those cases and
   * ascent-severe, and headroom to the committed ceiling still
   * bounds the count. reserve247 follows, so turnover sheds to
   * ceiling-8 instead of ceiling-1. */
  if(demand289&&!heavyHolder&&!evictionPending)admissionCap0=Math.max(admissionCap0,12); /* root291 three sets/tick, ceiling still bounds */
  if(padPreload296&&!padPreloadDone296&&!censusHold296&&!heavyHolder&&!evictionPending&&admissionCap0>1)admissionCap0=Math.max(admissionCap0,4); /* root296 one sibling set/tick at pad idle; severe 1 (critical/defer) never overridden, ceiling still bounds */
  /* root247 turnover reserve: shedding only TO the ceiling left
   * headroom 0 forever (admission decision 'committed-at-ceiling',
   * loading 0, coast tiles shed every tick at warp). When tiles
   * are wanted, shed farthest subtrees to ceiling-reserve so the
   * nearest requests actually load; ceiling itself unchanged. */
  const ceiling247=Number.isFinite(anticipateTarget)?Math.min(maxResident,anticipateTarget):maxResident;
  /* root278 admission field: only near/ahead requests (ground or
   * predicted-arrival distance inside a height-scaled field) may
   * evict resident detail or start loads. Frontier requests beyond
   * the field keep their real parent tile and are admitted as the
   * ship approaches; without this, demand>cap at the honest
   * screen-error threshold shed/reloaded the frontier forever
   * (stationary sim: 146 shed in 60 ticks, resident pinned at cap). */
  const field278=Math.max(450000,Math.min(1200000,3.2*h));stats.admissionFieldKm=Math.round(field278/1000);
  /* Completing an already-started sibling set is always near demand:
     * all 4 children must load before any shows, and a coarse set's
     * far siblings can sit thousands of km from the subpoint. */
  let nearReq278=Infinity;for(const n of requests){const d278=n._reqReady>0?0:Math.min(n._reqGround,n._reqSetGround??Infinity);if(d278<nearReq278)nearReq278=d278;}
  stats.nearRequestKm=Number.isFinite(nearReq278)?Math.round(nearReq278/1000):null;
  const nearDemand278=nearReq278<field278;
  const reserve247=mobile&&requests.size?Math.max(1,Math.min(demand289?(Number.isFinite(anticipateTarget)?8:4):4,Number.isFinite(admissionCap0)?admissionCap0:4)):0; /* root291 reserve 8 under anticipate ceiling84 (sim centre>=7 181 vs 136 at reserve4), 4 at full cap112 where reserve12/8 over-shed frontier imagery (root278 min 82/84 vs 85) */
  stats.turnoverReserve=reserve247;
  shedFloor278=nearReq278+250000;
  if(reserve247&&nearDemand278)shedResident(Math.max(0,ceiling247-reserve247),24+reserve247,true);
  else if(Number.isFinite(anticipateTarget))shedResident(anticipateTarget);
  const pressure=tilePressure(requests.size,stats.resident,stats.loading,maxResident);
  /* root278: prune eviction only when slots are actually needed
   * (committed near ceiling or tile pressure). Below cap it drained
   * resident/imagery with no memory benefit while replacements
   * lagged at warp; shedResident turnover + this gated prune still
   * bound residency at the ceiling, farthest first. */
  stats.pruneHeld=((pressure||stats.resident+stats.loading+buildQueue.length>=ceiling278-4)&&nearReq278<field278)?0:1;
  if(!stats.pruneHeld){const budget={left:pressure?Math.max(policy.disposeBudget,4):policy.disposeBudget};const _pruneSeen105=new Map();for(const n of roots)prune(n,budget,pressure,0,_pruneSeen105);}
  /* Queue shedding: admit only the nearest/most-complete requests
     up to the warp admission cap; the rest are dropped this tick
     (re-requested next tick if still wanted) instead of queueing
     unbounded demand behind a full residency. root247: at warp
     nearest ground wins over sibling completeness — a nearly
     complete stale ocean set behind the ship must not starve
     the fresh coast/land set under it. */
  const sorted=[...requests].sort((wb.warp>10||demand289||(padPreload296&&!padPreloadDone296)) /* root296 priority only while incomplete: after done the normal ready/ground order resumes so pad z10/11 centre detail is not starved by frontier sets */ /* root291: centre chain, then ahead chain, then set-level distance -- a coarse far sibling of the centre set (setGround 0, reqGround thousands of km) must not starve behind frontier tiles, it gates every deeper level */
   ?(a,b)=>{const ca=a._chainTick291===tick?a._chain291||0:0,cb=b._chainTick291===tick?b._chain291||0:0;return ((b._preload296?1:0)-(a._preload296?1:0))||((cb?0:1)-(ca?0:1))||cb-ca||((ca&&cb)||(a._preload296&&b._preload296)?a.z-b.z:0)||(a._preload296&&b._preload296?(a._reqPad296??Infinity)-(b._reqPad296??Infinity):Math.min(a._reqGround,a._reqSetGround??Infinity)-Math.min(b._reqGround,b._reqSetGround??Infinity))||b._reqReady-a._reqReady||a._reqGround-b._reqGround;} /* gate levels first: a missing z3 sibling hides every deeper chain tile (sim centre stuck level2 with z8 resident-hidden) */
   :(a,b)=>b._reqReady-a._reqReady||a._reqGround-b._reqGround);
  /* Normal-ascent admission cap too (real-time log 2026-12-15
     09:05Z, no warp/drag: queue 34, loading 0, resident 112/112,
     median frame 66->138 ms, killed 224 s): unbounded queued
     demand behind full residency is churn with no visible gain. */
  /* Anticipation shed: under watchdog pressure/critical, farthest
   * tile requests are shed first (detail by distance; nearest
   * detail and residency ceiling unchanged, no texture cut). */
  /* Eviction drain before tile admission (takeover-seq): the
 * (trimmed 168; rationale in reports) */
  stats.evictionPending=evictionPending;stats.heavyHolder=heavyHolder;
  const admissionCap=admissionCap0;
  const decision=root.UniverseAnticipate?.tileAdmissionDecision
   ?root.UniverseAnticipate.tileAdmissionDecision({resident:stats.resident,loading:stats.loading,buildQueued:buildQueue.length,cap:maxResident,residentTarget:Number.isFinite(anticipateTarget)?anticipateTarget:null,evictionPending,admissionCap,constrained:mobile,heavyHolder})
   :{admit:admissionCap,reason:'admit'};
  stats.admissionHeld=decision.admit>0?null:decision.reason;stats.admissionCap288=admissionCap;stats.decision288=decision.reason+':'+decision.admit;
  stats.committed=stats.resident+stats.loading+buildQueue.length;
  stats.requestsShed+=Math.max(0,sorted.length-decision.admit);
  const concurrency=effConc278();stats.effectiveConcurrency=concurrency; /* root278: no warp concurrency cap */
  let started=0;
  /* deep-local-88 refill: walk past refused requests (failure
   * cooldown raced in, node pruned) until the admission slots are
   * actually started or requests run out — a refused slot is
   * refilled by the next-nearest loadable tile, not lost. The
   * concurrency/residency ceilings still break the walk. */
  for(const n of sorted){if(demand289&&stats.loadLatencyMs291&&stats.loadLatencyMs291<30000&&!(n._chainTick291===tick&&n._chain291>0)&&stats.loading>=concurrency-4)continue; /* root291 low-latency only: frontier fills churned centre sets (sim LAT25 centre>=7 99->236 with slot reserve); at probe 36-58 s latency frontier fills are useful future sets (LAT50 88 with reserve vs 181 without) */ if(n._reqReady===0&&Math.min(n._reqGround,n._reqSetGround??Infinity)>=field278)continue; /* root278 field, started sets always complete */ if(started>=decision.admit)break;if(stats.loading>=concurrency||stats.resident+stats.loading+buildQueue.length>=Math.min(maxResident,Number.isFinite(anticipateTarget)?anticipateTarget:maxResident))break;if(nodes.get(n.id)===n&&load(n))started++;}
  stats.requestsQueued=started; /* polish8: was admitted.length — requests concurrency/cap never started read as queued load in the log */
  stats.committed=stats.resident+stats.loading+buildQueue.length;
 }
 roots.forEach(n=>n.mesh.visible=true);
 /* deep-local-82 unmount: no dispose path existed — roots, queue
  * imagery, atlas material and closures were session-pinned behind
  * the Earth surf pin. Idempotent; atlas texture itself is the
  * caller's shared registry ref and is NOT disposed here. */
 function dispose(){
  if(disposed)return false;disposed=true;
  for(const job of buildQueue)releaseTileImage(job.image);
  buildQueue.length=0;requests.clear();preloadNodes296.clear();
  for(const n of [...nodes.values()])disposeOne(n);
  nodes.clear();roots.length=0;
  mat.dispose();parent.removeFromParent();
  stats.resident=0;stats.loading=0;stats.buildQueued=0;stats.visible=0;stats.committed=0;stats.nodes=0;
  return true;
 }
 return {update,stats,parent,shedResident,setDrawnInDestination,dispose,setAtlas(texture){mat.map=texture;mat.needsUpdate=true;},async settle(camera,ms=10000){/* deep-local-104: ms=Infinity/huge looped settle forever; live callers pass 3500/14000. */const wait=Number.isFinite(ms)?Math.max(0,Math.min(60000,ms)):10000;const end=performance.now()+wait;do{update(camera);await new Promise(r=>setTimeout(r,400));}while(performance.now()<end);update(camera);}};
}

  return { mount: mount };
  });
})(typeof window !== 'undefined' ? window : globalThis);
