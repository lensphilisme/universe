/*
 * universe-scene-lod.js — dynamic LOD for the launch-scene bulk.
 *
 * The user's dynamic LOD rule (2026-12-08): a body renders at full
 * quality ONLY when the camera is close enough to see the detail; far
 * away it renders low-detail (correct body/position/size, low-res
 * texture) and real high-detail terrain/textures stream in on
 * approach, dropping back when moving away. Only the spacecraft the
 * user is flying (Falcon booster and crewed second stage/Dragon)
 * always renders at full 4K.
 *
 * This module applies that rule to the launch scene's invisible bulk
 * — the parts that cost draw calls and triangles without being
 * seeable. It is VISIBILITY gating of real geometry only:
 *
 *   - Cabin interior (DragonCabin_Interior subtree: seats, console,
 *     crew, liners): the capsule is a sealed shell. From any exterior
 *     camera the interior is occluded by the shell itself, so it
 *     costs nothing there. It renders at full detail the moment the
 *     camera is in a cabin view or physically inside the cabin box.
 *   - Merlin engine internals (V60 finish kinds 'engine', 'pipe' and
 *     'fastener' in the merlin region: turbopump, injector, chamber,
 *     octaweb parts, feedlines and hardware inside the bells): shown only
 *     while the whole engine bay still spans >= MERLIN_MIN_PX on
 *     screen. The nozzle/bell exteriors (kind 'bell'/'vacuum') are
 *     never gated by this rule — the flown vehicle keeps its full
 *     exterior at every distance.
 *   - Site dressing (imported-pad vegetation, fences, MASH scatter,
 *     vehicles, rebuilt-tree/grass/detail instanced layers): gated by
 *     camera distance to each object's own position. A tree 2 km away
 *     is a subpixel speck; the surveyed ground and its real imagery
 *     still show the site.
 *   - Subpixel detail: every other small mesh in the launch scene
 *     hides below 0.5 px (1.25 px to come back, the same hysteresis
 *     the assembly budget in lunx-model.js already uses). Flame,
 *     exhaust, plume, smoke and water meshes are excluded — they are
 *     animated effects owned by other modules.
 *
 * LOD changes rendered detail ONLY — never distances, positions or
 * physics. No mesh is moved, rescaled, retextured or replaced; no
 * fake placeholder is ever substituted. A hidden mesh keeps its exact
 * authored transform and animation state and reappears unchanged when
 * its band wants it again. Meshes with an invalid bounding sphere
 * fail closed: they are never hidden.
 *
 * Classic script, no dependencies beyond THREE's Vector3/Box3 at
 * runtime (injected as T). In the browser it attaches
 * window.UniverseSceneLOD; in Node it sets module.exports. The
 * decision core (bands, hysteresis, cabin rule) is pure and unit
 * testable with a minimal THREE mock.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseSceneLOD = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';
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

  /* The eye-icon camera cycle (universe-launch-cam.js). Only these
     views put the camera inside the Dragon cabin. */
  var CABIN_VIEWS = ['cabin', 'screens', 'window-fwd', 'window-side'];
  /* Engine-bay screen size: hide the Merlin internals while the whole
     bay spans less than this; show again above SHOW_PX. At 390x844,
     60 deg fov, a 4.4 m bay spans 8 px at ~300 m (chase distance) and
     10 px at ~240 m — the bottom view (130 m) keeps the internals. */
  var MERLIN_HIDE_PX = 14, MERLIN_SHOW_PX = 18;
  /* Subpixel detail: the assembly budget's own thresholds. */
  var DETAIL_HIDE_PX = 0.5, DETAIL_SHOW_PX = 1.25;
  /* Site dressing ranges (scene metres from the camera). Grass blades
     are 0.1-0.5 m: invisible beyond a few hundred metres. Trees are
     5-25 m: a 20 m tree at 1500 m spans ~11 px — kept until then. */
  var SITE_RANGE = { tree: 1500, fence: 1500, mash: 1500, vehicle: 1500, grass: 600, detail: 600 };
  var SITE_HYSTERESIS = 1.1; // hide beyond range*1.1, show again inside range
  Object.freeze(SITE_RANGE); /* deep-local-100: exported shared table was caller-mutable across every controller */

  var CABIN_RE = /DragonCabin_Interior/i;
  var SEAT_RE = /Four_independent_seat_assemblies/i;
  var CONSOLE_RE = /Flight_display_console/i;
  var PLANT_RE = /^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i;
  var FENCE_RE = /^env_dl_fence_\d+_\d+$/i;
  var SCATTER_RE = /^(?:env_grass_cards|env_scrub_patches|env_puddles)$/i;
  var MASH_RE = /^MASH\d+_/i;
  var VEHICLE_RE = /^(?:env_dl_)?(?:car|truck|pickup|suv|van|vehicle|sedan|bus|service_truck)(?:[_ .-]?\d+)*$/i;
  var EFFECT_RE = /flame|exhaust|plume|smoke|water|deluge/i;
  var ENGINE_NAME_RE = /turbopump|injector|engine|merlin|octaweb|chamber|gimbal/i;
  var BOOSTER_NAME = 'V26_Booster_visual_ROOT';
  var UPPER_NAME = 'V26_Upper_stack_visual_ROOT';

  function isCabinView(view) { return CABIN_VIEWS.indexOf(view) >= 0; }

  /* Screen pixels spanned by a sphere of radius r at distance d,
     given the vertical focal length in pixels. */
  function pixelsFor(radius, dist, focal) {
    /* deep-local-100: radius/focal Infinity gave NaN px, and every
     * px<threshold hide comparison is false for NaN — detail failed
     * OPEN. Unknown size reads Infinity (show), as invalid always
     * did; dist Infinity is the true 0 px limit and still hides. */
    if (!(radius > 0) || !(dist > 0) || !(focal > 0) ||
        !isFinite(radius) || !isFinite(focal)) return Infinity;
    return 2 * radius * focal / Math.max(1, dist - radius);
  }
  function focalPx(viewportH, fovDeg) {
    /* deep-local-100: fov 360/negative gave a huge negative focal
     * (negative px hid everything); viewport Infinity gave
     * Infinity focal. Out-of-range reads the documented defaults;
     * legit viewport/fov arithmetic is identical. */
    var h = (isFinite(viewportH) && viewportH > 0) ? Math.min(65536, Math.max(1, viewportH)) : 780;
    var fovDegOk = (isFinite(fovDeg) && fovDeg > 0 && fovDeg < 180) ? fovDeg : 60;
    var fov = fovDegOk * Math.PI / 360;
    return h / (2 * Math.tan(fov));
  }

  /* deep-local-97 cyclic-graph bounds: classify() walked via
     THREE traverse/getObjectByName (plain recursion) plus a raw
     parent-chain walk per mesh (pathHas/siteKind), so a cyclic
     graph hung classify, a shared graph re-walked exponentially,
     and a deep chain overflowed the stack / cost O(n x depth).
     walkBounded is iterative preorder — same visit order, same
     records on a sane tree — each node once per walk, capped at
     MAX_WALK_NODES with truncation counted in stats and surfaced
     in report(). fn(o, ctx, depth) returns the ctx its children
     inherit, WALK_PRUNE to skip the subtree, or WALK_STOP to end
     the walk. Path predicates (cabin/seat/console/merlin/site
     kind) ride in ctx instead of re-walking parents per mesh. */
  var MAX_WALK_NODES = 250000;
  var WALK_PRUNE = {}, WALK_STOP = {};
  function walkBounded(root, ctx, fn, stats) {
    if (!root || typeof root !== 'object') return;
    var seen = new Set(), stack = [{ o: root, ctx: ctx, depth: 0 }], walked = 0;
    while (stack.length) {
      var item = stack.pop(), o = item.o;
      if (!o || typeof o !== 'object') continue;
      if (seen.has(o)) { if (stats) stats.sharedSkipped++; continue; }
      if (walked >= MAX_WALK_NODES) {
        if (stats) stats.truncated += 1 + stack.length;
        break;
      }
      seen.add(o); walked++;
      if (stats && item.depth > stats.maxDepth) stats.maxDepth = item.depth;
      var childCtx = fn(o, item.ctx, item.depth);
      if (childCtx === WALK_STOP) return;
      if (childCtx === WALK_PRUNE) continue;
      var kids = Array.isArray(o.children) ? o.children : [];
      for (var i = kids.length - 1; i >= 0; i--) {
        stack.push({ o: kids[i], ctx: childCtx, depth: item.depth + 1 });
      }
    }
  }
  function named(root, name, stats) {
    var hit = null;
    walkBounded(root, null, function (o) {
      if (o.name === name) { hit = o; return WALK_STOP; }
      return null;
    }, stats);
    return hit;
  }
  /* THREE Box3.setFromObject recurses internally; only hand it a
     subtree proven acyclic/shared-free and shallow enough. A
     skipped box degrades to the existing no-sphere fallbacks and
     is counted as truncation, never a hang. */
  function boxSane(root, stats) {
    var st = { truncated: 0, sharedSkipped: 0, maxDepth: 0 };
    walkBounded(root, null, function () { return null; }, st);
    if (st.truncated || st.sharedSkipped || st.maxDepth > 2000) {
      if (stats) {
        stats.truncated += st.truncated + (st.maxDepth > 2000 ? 1 : 0);
        stats.sharedSkipped += st.sharedSkipped;
      }
      return false;
    }
    return true;
  }

  function createController(T, opts) {
    opts = opts || {};
    /* Approach upload budget (2026-12-12, iPhone 12 mini drag-zoom
       crash): detail hidden long enough is GPU-released (coldRoots);
       dragging closer used to unhide EVERYTHING in one frame, so
       hundreds of geometries/textures re-uploaded at once on top of
       pad residency and iOS jetsammed the tab. On memory-constrained
       devices, reveals are now sequenced: largest-on-screen first,
       a bounded batch per interval, the rest pending (still hidden,
       never evicted while pending). Same real detail, same final
       state — only the arrival is spread over frames. Desktop is
       unbudgeted and unchanged. */
    var constrained = opts.constrained !== undefined ? !!opts.constrained :
      (typeof navigator !== 'undefined' &&
        (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') ||
         (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)));
    /* deep-local-100: negative budgets/caps were truthy and kept —
     * a negative reveal budget pending-held every mesh forever, a
     * negative tri cap hid wholesale, an Infinity interval froze
     * reveals after the first batch. Invalid reads the default for
     * the device class; Infinity stays the desktop "unbudgeted". */
    function budgetOpt(v, dflt) { return (v === Infinity || (isFinite(v) && v > 0)) ? v : dflt; }
    var revealBudget = budgetOpt(opts.revealBudget, constrained ? 16 : Infinity);
    var revealIntervalMs = (isFinite(opts.revealIntervalMs) && opts.revealIntervalMs > 0) ?
      Math.min(5000, opts.revealIntervalMs) : 100;
    /* Screens/cabin storm (owner log 2026-12-13, session 03:39Z):
       liftoff survived, then entering the LCD/screens view at ~16 km
       wanted all 842 cabin meshes at once. Visibility was sequenced
       16/100 ms, but that is still ~160 cold meshes/s re-uploading
       GPU-released geometry/textures (~3 resources each), and
       coldSince was cleared for every wanted mesh immediately, so
       the cold-resource manager wholesale-restored 1,267 resources
       in one scan. fps 16.7 -> 2, tab killed in ~5 s at low render
       load. Cabin reveals therefore get their own much smaller
       sub-budget, screens/console first, and a wanted-but-pending
       mesh stays cold-owned until the frame it actually reveals. */
    var cabinRevealBudget = budgetOpt(opts.cabinRevealBudget, constrained ? 4 : Infinity);
    /* View-cycle residency (owner log 2026-12-14, session 08:14Z):
       eye-cycling all views at the pad accumulated residency —
       textures 131->259, geometries 460->1142, programs 73->188 —
       and bottom view spiked to 8.41M triangles / 742 calls with
       pendingShow 2142, because bottom view exempted ALL Merlin
       internals from the bay-size gate and reveals were capped by
       mesh count only (a few mega-meshes = millions of triangles).
       Merlin gets the cabin treatment: own sub-budget, per-mesh
       pixel tier, a visible-triangle cap, and a per-interval
       reveal-triangle budget across every scope. Leaving a view
       backdates exclusive-scope (cabin/Merlin) cold history so
       the cold manager releases that view's detail in ~2 s instead
       of the full 8 s grace the owner cycled inside of. */
    var merlinRevealBudget = budgetOpt(opts.merlinRevealBudget, constrained ? 4 : Infinity);
    /* Site sub-budget (owner phone log 2026-12-14 18:53Z): selecting
       top view at ~2.3 km flipped 1,131 LOD transitions and the
       context was lost 0.3 s later. Site scenery reveals now get the
       cabin/Merlin treatment — own small sub-budget per interval —
       so a view switch can never demand a scenery re-upload burst. */
    var siteRevealBudget = budgetOpt(opts.siteRevealBudget, constrained ? 4 : Infinity);
    var restoreCooldownUntil = -Infinity;
    /* Cabin residency ceiling (owner log 2026-12-14, entry-pad-1):
       cabin at 2,998,016 m revealed 883 meshes over ~34 s at
       4/100 ms and re-revealed all 883 after the context restore,
       yet live residency stayed tiny (23 textures / 25 geometries /
       107k tris / 26 calls — the 1495/4905 in that log are
       cumulative gpuRelease counters, not residency). The sequenced
       reveal works; what was missing is a hard visible-triangle
       ceiling like Merlin's, so a future cabin asset change cannot
       turn the reveal into a residency storm, plus recorder fields
       proving cabin residency directly. Cap sits well above the
       measured 107k cabin total: no visual change today, tier-0
       console/LCD always reveals first. Desktop unchanged. */
    var cabinTriCap = budgetOpt(opts.cabinTriCap, constrained ? 300000 : Infinity);
    var revealTriBudget = budgetOpt(opts.revealTriBudget, constrained ? 200000 : Infinity);
    var merlinTriCap = budgetOpt(opts.merlinTriCap, constrained ? 600000 : Infinity);
    /* Corrective: perf30 site/detail tri caps removed — they deferred
     * real detail into a cartoon read (owner verdict) for no fps win.
     * Merlin/cabin caps (pre-perf30, proven) stay. Recorder fields kept. */
    var siteTriCap = budgetOpt(opts.siteTriCap, Infinity);
    var detailTriCap = budgetOpt(opts.detailTriCap, Infinity);
    var lastScanAt=-Infinity,scansSkipped=0;
    var lastRevealAt = -Infinity, pendingShowCount = 0, cabinPendingCount = 0, merlinPendingCount = 0, sitePendingCount = 0;
    var revealedTotal = 0, cabinRevealedTotal = 0, merlinRevealedTotal = 0;
    var lastView = null, viewSwitches = 0, contextRestores = 0;
    var nowFn = opts.now || function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); };
    var records = []; // {o, kind, center:V3 local, radius, scaleRef, static, world:V3|null, baseVisible, hidden, range}
    var classified = false, rootsKey = null;
    var _keyLunx = null, _keyPad = null, _keyLayer = null, _keyRev = null, _keyGrass = null; /* deep-local-101 scalar classify identity */
    var cabinRoots = [], cabinOwner = null, cabinLocal = null;
    var bayCenter = null, bayRadius = 0, bayOwner = null;
    /* Visibility ownership via accessor capture (2026-12-12): each
       managed mesh gets a configurable own-property accessor for
       `visible`. The getter returns EFFECTIVE visibility
       (baseVisible && !hidden && !rigidBatched) — what the renderer
       and any between-frame reader should see. The setter captures
       AUTHORED writes (animation visible tracks, return-visual,
       batching) into rec.baseVisible, even while LOD-hidden, so an
       authored hide/show is never lost or resurrected. LOD itself
       flips rec.hidden only on band transitions and never writes
       o.visible: steady state is 0 visibility writes per frame
       (previously restore(true)+update() rewrote every hidden mesh
       twice per surface frame, ~2H writes + H Map inserts). */
    var byMesh = new WeakMap(); // mesh -> record (authoredVisible lookup, duplicate guard)
    var transitions = 0; // cumulative LOD hide/show transitions (diagnostic)
    var stats = { cabin: 0, merlin: 0, site: 0, detail: 0 };
    var classifyWalk = { truncated: 0, sharedSkipped: 0, maxDepth: 0 }; /* deep-local-97 */
    var lastReport = null;

    function installAccessor(rec) {
      try {
        Object.defineProperty(rec.o, 'visible', {
          configurable: true, enumerable: true,
          get: function () {
            return rec.baseVisible && !rec.hidden &&
              !(rec.o.userData && rec.o.userData.rigidBatched);
          },
          set: function (v) { rec.baseVisible = !!v; }
        });
        return true;
      } catch (e) { return false; }
    }
    /* Classify-rebuild teardown ONLY: hand `visible` back as a plain
       data property holding the authored value (a since-batched
       original stays false). Full restore() keeps accessors — the
       records are still managed and the next update re-gates. */
    function uninstallAccessor(rec) {
      try {
        Object.defineProperty(rec.o, 'visible', {
          configurable: true, enumerable: true, writable: true,
          value: rec.baseVisible && !(rec.o.userData && rec.o.userData.rigidBatched)
        });
      } catch (e) { /* gone */ }
    }
    /* Register a record: duplicate meshes and meshes whose visible
       accessor cannot be installed fail closed (never managed,
       never hidden). */
    function registerRecord(rec) {
      if (records.length >= 65536) return false; /* deep-local-100: scan cost bounded (real sets ~5k) */
      if (byMesh.has(rec.o)) return false;
      if (!installAccessor(rec)) return false;
      byMesh.set(rec.o, rec);
      records.push(rec);
      stats[rec.kind] = (stats[rec.kind] || 0) + 1;
      return true;
    }

    /* Rendered triangles for one mesh (instancing included), from
       the geometry the renderer will actually draw. Unknown counts
       read 0 — the mesh-count budgets still apply. */
    function triCount(o) {
      var g = o && o.geometry;
      if (!g) return 0;
      var n = 0;
      if (g.index && g.index.count) n = g.index.count / 3;
      else if (g.attributes && g.attributes.position) n = (g.attributes.position.count || 0) / 3;
      if (o.isInstancedMesh && o.count > 1) n *= o.count;
      /* deep-local-100: Infinity/NaN counts poisoned every tri cap
       * sum they joined. Unknown reads 0 (mesh budgets still bind);
       * absurd finite counts clamp instead of overflowing sums. */
      if (!isFinite(n) || n < 0) return 0;
      return Math.min(2147483647, Math.round(n)) || 0;
    }

    function localSphere(o) {
      var g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position) return null;
      if(o.isInstancedMesh){if(!o.boundingSphere)try{o.computeBoundingSphere?.();}catch(e){return null;}var b=o.boundingSphere;return b&&b.center&&Number.isFinite(b.radius)&&b.radius>0?b:null;}
      if (!g.boundingSphere) {
        try { if (g.computeBoundingSphere) g.computeBoundingSphere(); } catch (e) { return null; }
      }
      var s = g.boundingSphere;
      if (!s || !isFinite(s.radius) || !(s.radius > 0) || !s.center ||
          !isFinite(s.center.x) || !isFinite(s.center.y) || !isFinite(s.center.z)) return null; /* deep-local-100: NaN centre -> NaN dist -> px Infinity -> shown */
      return s;
    }

    /* World-space centre of a record's sphere, honouring animation:
       static records use their precomputed world centre; dynamic ones
       transform the local centre by the live matrixWorld. */
    var _v = null;
    /* Per-scan ancestor-refresh memo (deep-local-94 perf audit):
       worldCenter used updateWorldMatrix(true,false) per dynamic
       record, so shared ancestors (booster/upper roots and every
       intermediate group) recomposed + remultiplied their matrices
       once per descendant record — thousands of identical refreshes
       per scan on desktop (unthrottled) and per 60 ms scan on
       constrained. Nothing mutates transforms inside one synchronous
       scan (setHidden flips flags only), so each ancestor refreshes
       exactly once per scan generation and every record still
       refreshes its own matrix against the fresh parent. Results
       are bit-identical to the repeated refresh. WeakMap keys let
       dead ancestors collect; the generation counter makes a
       mid-scan exception harmless (next scan is a new generation). */
    var _refreshGen = 0, _refreshed = new WeakMap(), _inScan = false;
    var _wantShow = []; // pooled: internal only, cleared per scan
    /* deep-local-101 perf: refreshWorld allocated a chain array
     * plus a visited Set per dynamic record per scan (thousands
     * of records, every frame on desktop, every 60 ms scan on
     * constrained) even when the memo made the chain length 1.
     * Pooled chain/seen, cleared on exit; a re-entrant call
     * (poison parent/matrixWorld getter) falls back to fresh
     * scratch so the outer chain is never clobbered. Same
     * collect order, same top-down refresh, bit-identical. */
    var _chainPool = [], _seenPool = new Set(), _refreshDepth = 0;
    function refreshWorld(o) {
      /* deep-local-97: was recursion up the parent chain (deep
         chain overflowed, parent cycle relied on the memo to
         terminate). Collect the unrefreshed ancestor chain
         iteratively — visited set ends a parent cycle — then
         refresh top-down, exactly the old order and memo. */
      var pooled = _refreshDepth === 0;
      var chain = pooled ? _chainPool : [], seen = pooled ? _seenPool : new Set(), p = o;
      if (pooled) { chain.length = 0; seen.clear(); }
      _refreshDepth++;
      try {
        while (p && !seen.has(p)) {
          if (_inScan && _refreshed.get(p) === _refreshGen) break;
          seen.add(p);
          if (_inScan) _refreshed.set(p, _refreshGen);
          chain.push(p);
          p = p.parent;
        }
        for (var i = chain.length - 1; i >= 0; i--) {
          if (chain[i].matrixWorld) updateWorldMatrix98(chain[i],false, false); /* deep-local-98: guard on matrix, helper does the walk */
        }
      } finally {
        _refreshDepth--;
        if (pooled) { chain.length = 0; seen.clear(); }
      }
    }
    /* Returns a scratch vector (or the static world centre): callers
       read x/y/z immediately and never retain it. Previously this
       allocated a fresh {x,y,z} per dynamic record per frame. */
    function worldCenter(rec) {
      if (rec.static && rec.world) return rec.world;
      if (!T || !T.Vector3) return null;
      if (!_v) _v = new T.Vector3();
      /* deep-local-5 (owner: spacecraft builds up then disappears):
         follow() updates only the assembly root matrixWorld; child
         matrixWorld is last render's pose. At warp the ship moves
         kilometres per frame, so px vs the stale centre read ~0,
         detail hid wholesale, then trickle-revealed (pendingShow)
         until the next scan hid it again. Refresh ancestors. */
      refreshWorld(rec.o);
      return _v.copy(rec.center).applyMatrix4(rec.o.matrixWorld);
    }
    function worldRadius(rec) {
      if(rec.static&&Number.isFinite(rec.worldRadius))return rec.worldRadius;
      var m = rec.o.matrixWorld ? rec.o.matrixWorld.elements : null;
      if (!m) return rec.radius;
      var sx = m[0]*m[0]+m[1]*m[1]+m[2]*m[2], sy = m[4]*m[4]+m[5]*m[5]+m[6]*m[6], sz = m[8]*m[8]+m[9]*m[9]+m[10]*m[10];
      var wr = rec.radius * Math.sqrt(Math.max(sx, sy, sz, 1e-16));
      return isFinite(wr) ? wr : rec.radius; /* deep-local-100: NaN matrix scale -> NaN px -> fail-open show */
    }

    function addRecord(o, kind, range, isStatic, cabinTier) {
      /* A rigid-batched original is permanently replaced by its batch
         mesh: never manage it. A record would let coldRoots release
         geometry the batch still draws, and restore() could resurrect
         the original on top of the batch. The batch mesh itself is
         managed (siteKind-tagged batches gate at their kind's range). */
      if (o.userData && o.userData.rigidBatched) return false;
      var s = localSphere(o);
      if (!s) return false; // fail closed: no valid sphere, never hidden
      var rec = {
        o: o, kind: kind, range: range || 0, tris: triCount(o),
        center: s.center.clone ? s.center.clone() : { x: s.center.x, y: s.center.y, z: s.center.z },
        radius: s.radius, static: !!isStatic, world: null,
        baseVisible: o.visible !== false, hidden: false, coldSince:null,
        cabinTier: cabinTier == null ? 2 : cabinTier
      };
      if (isStatic) {
        try {
          refreshWorld(o); /* deep-local-97 iterative ancestors, same refresh order */
          var w = rec.center.clone ? rec.center.clone() : { x: rec.center.x, y: rec.center.y, z: rec.center.z };
          if (w.applyMatrix4) w.applyMatrix4(o.matrixWorld);
          rec.world = w;
          rec.worldRadius=worldRadius(rec);
        } catch (e) { rec.static = false; }
      }
      return registerRecord(rec);
    }

    /* Build the LOD sets from the launch surface L. L is the app.js
       launch object: { lunxRoot, importedPad, siteGrade, padPos }.
       Returns the number of managed meshes. Safe to call repeatedly:
       it rebuilds only when the scene roots change identity. */
    function classify(L) {
      if (!L || !T) return 0;
      var layer = L.siteGrade && L.siteGrade.realism ? L.siteGrade.realism.layer : null;
      /* classify() runs every frame before update(); the roots key
         was an array + map closure + join per call, then a scalar
         concat. deep-local-101: compare the five components
         directly — no string built on the steady-state path.
         Component equality is stricter than the joined key (a
         '|' inside a name could collide two root sets into one
         key and skip a needed rebuild); rebuild decisions are
         otherwise identical. The joined key is still recorded
         on rebuild for diagnostics. */
      var kLunx = L.lunxRoot ? (L.lunxRoot.uuid || L.lunxRoot.name || '?') : '-';
      var kPad = L.importedPad ? (L.importedPad.uuid || L.importedPad.name || '?') : '-';
      var kLayer = layer ? (layer.uuid || layer.name || '?') : '-';
      var kRev = L.siteLodRevision || 0;
      var kGrass = L.siteGrade?.realism?.grassTiles?.length || 0;
      if (classified && kLunx === _keyLunx && kPad === _keyPad &&
          kLayer === _keyLayer && kRev === _keyRev && kGrass === _keyGrass)
        return records.length;
      var key = kLunx + '|' + kPad + '|' + kLayer + '|' + kRev + '|' + kGrass;
      /* Rebuild: uninstall every accessor before discarding records,
         so no mesh keeps a getter closing over a dead record and a
         reclassified mesh recaptures its authored base cleanly. */
      for (var ti = 0; ti < records.length; ti++) uninstallAccessor(records[ti]);
      records = []; byMesh = new WeakMap();
      stats = { cabin: 0, merlin: 0, site: 0, detail: 0 };
      cabinRoots = []; cabinOwner=null;cabinLocal=null;bayCenter = null; bayRadius = 0; bayOwner = null;
      classifyWalk = { truncated: 0, sharedSkipped: 0, maxDepth: 0 };
      var booster = named(L.lunxRoot, BOOSTER_NAME, classifyWalk);
      var upper = named(L.lunxRoot, UPPER_NAME, classifyWalk);
      var bayMin = null, bayMax = null;

      function considerCabin(o) {
        if (CABIN_RE.test(o.name || '') || SEAT_RE.test(o.name || '') || CONSOLE_RE.test(o.name || '')) {
          if (cabinRoots.indexOf(o) < 0) cabinRoots.push(o);
          return true;
        }
        return false;
      }
      function visitVehicle(o, root, flags) {
        if (!o.isMesh && !o.isInstancedMesh) return;
        if (EFFECT_RE.test(o.name || '')) return;
        var fin = o.userData && o.userData.v60Finish;
        var inCabin = flags.cabin || flags.seat || flags.console;
        if (inCabin) {
          /* Reveal order inside the cabin: flight-display console /
             LCD screens first (the point of the screens view, never
             subpixel-culled), then seats, then everything else by
             size. Tier is classify-time only; nothing is retextured. */
          var tier = (flags.console ||
            /screen|display|console|lcd|monitor/i.test(o.name || '')) ? 0
            : flags.seat ? 1 : 2;
          addRecord(o, 'cabin', 0, false, tier); return;
        }
        if (fin?.bellExterior || fin?.kind === 'bell' || fin?.region === 'vacuum' || /nozzle|bell/i.test(o.name || '')) return;
        var isMerlin = false;
        /* Pipe/fastener finishes in the merlin region are engine-bay
           internals like kind 'engine' (feedlines, clamps, bolts
           inside the octaweb): gate them on the same bay screen size
           instead of leaving them to the 0.5 px subpixel rule, which
           kept them drawn at chase distance. Exterior pipe/fastener
           (tank raceway feedlines, skin hardware: region not merlin)
           stays subpixel-only — the flown exterior is never gated.
           Bell/bellExterior/vacuum/nozzle names already returned
           above and are never gated. */
        if (root === booster && fin && fin.region === 'merlin' &&
            (fin.kind === 'engine' || fin.kind === 'pipe' || fin.kind === 'fastener')) isMerlin = true;
        /* Legacy records without a region: kind 'engine' alone was
           the historical Merlin marker. */
        else if (root === booster && fin && !fin.region && fin.kind === 'engine') isMerlin = true;
        /* Name-based fallback only for meshes the detail pass never
           classified (no v60Finish kind): a classified bell/nozzle
           exterior must never be reclassified as interior. */
        else if ((!fin || !fin.kind) && root === booster && !/nozzle|bell/i.test(o.name || '') &&
            flags.merlin && ENGINE_NAME_RE.test((o.name || '') + ' ' + ((o.material && o.material.name) || ''))) isMerlin = true;
        if (isMerlin) {
          if (addRecord(o, 'merlin', 0, false) && (!fin || fin.kind === 'engine')) {
            /* Engine-bay sphere: union of the Merlin engine internals
               in booster-local space, recomputed in world space per
               frame. Pipe/fastener records gate on this same sphere
               but do not enlarge it, so the 14/18 px calibration is
               unchanged from the engine-only rule. */
            try {
              refreshWorld(o);
              var b = boxSane(o, classifyWalk) ? box98(new T.Box3(),o) : null;
              if (b && !b.isEmpty()) {
                var lo = worldToLocal98(booster,b.min.clone()), hi = worldToLocal98(booster,b.max.clone());
                if (!bayMin) { bayMin = lo; bayMax = hi; }
                else { bayMin.min(lo); bayMax.max(hi); }
              }
            } catch (e) { /* bay falls back below */ }
          }
          return;
        }
        /* Everything else in the vehicle: subpixel detail gating. */
        addRecord(o, 'detail', 0, false);
      }
      /* Flags = pathHas(o, RE, root) carried down: the root's own
         name never counts (pathHas stopped at root), every node
         below adds its own name for itself and its subtree. */
      function walkVehicle(root) {
        walkBounded(root, { cabin: false, seat: false, console: false, merlin: false },
          function (o, inherited) {
            considerCabin(o);
            var flags = o === root ? inherited : {
              cabin: inherited.cabin || CABIN_RE.test(o.name || ''),
              seat: inherited.seat || SEAT_RE.test(o.name || ''),
              console: inherited.console || CONSOLE_RE.test(o.name || ''),
              merlin: inherited.merlin || /merlin|octaweb/i.test(o.name || '')
            };
            visitVehicle(o, root, flags);
            return flags;
          }, classifyWalk);
      }
      if (booster) walkVehicle(booster);
      if (upper) walkVehicle(upper);
      /* Cabin interior sphere in UPPER-local space (computed once):
         the cabin rides the upper stack, so per frame it costs one
         matrix transform, not a subtree traversal. A camera inside
         this sphere is inside the capsule — the interior shows even
         when the view mode is not a cabin view (QA interior
         inspection positions its camera by hand). */
      if (upper && cabinRoots.length && T.Box3) {
        try {
          var cbox = null;
          for (var ci = 0; ci < cabinRoots.length; ci++) {
            if (!boxSane(cabinRoots[ci], classifyWalk)) continue;
            var cb = box98(new T.Box3(),cabinRoots[ci]);
            if (cb && !cb.isEmpty()) { if (!cbox) cbox = cb; else cbox.union(cb); }
          }
          if (cbox) {
            var lmin = worldToLocal98(upper,cbox.min.clone()), lmax = worldToLocal98(upper,cbox.max.clone());
            cabinLocal = { center: lmin.clone().add(lmax).multiplyScalar(0.5), radius: Math.max(0.5, lmax.clone().sub(lmin).length() / 2) };
            cabinOwner = upper;
          }
        } catch (e) { cabinLocal = null; cabinOwner = null; }
      }
      if (bayMin && bayMax && booster) {
        var c = bayMin.clone().add(bayMax).multiplyScalar(0.5);
        bayCenter = c; bayRadius = Math.max(0.5, bayMax.clone().sub(bayMin).length() / 2);
        bayOwner = booster;
      } else if (booster) {
        try {
          var bb = boxSane(booster, classifyWalk) ? box98(new T.Box3(),booster) : null;
          if (bb && !bb.isEmpty()) {
            var bc = bb.getCenter(new T.Vector3()), bs = bb.getSize(new T.Vector3());
            bayCenter = worldToLocal98(booster,new T.Vector3(bc.x, bb.min.y + 2, bc.z));
            bayRadius = Math.max(0.5, Math.max(bs.x, bs.z) / 2);
            bayOwner = booster;
          }
        } catch (e) { /* no bay gating without a sphere */ }
      }

      /* Site dressing under the imported pad: static, so world
         centres are precomputed once. Plants, fences, scatter,
         MASH reproductions and staged vehicles all share the same
         distance rule; the range differs by kind. */
      function ownSiteKind(o) {
        /* deep-local-100: siteKind 'constructor'/'__proto__' read an
         * inherited SITE_RANGE value (a function/object) as the
         * range, lim went NaN and the mesh never hid. Only known
         * kinds are honoured; anything else falls to the name. */
        var sk = o.userData?.siteKind;
        if (typeof sk === 'string' &&
            Object.prototype.hasOwnProperty.call(SITE_RANGE, sk)) return sk;
        var n = o.name || '';
        if (FENCE_RE.test(n) || /^perimeter-fence-panel/i.test(n)) return 'fence';
        if (PLANT_RE.test(n) || /^CommonTree/i.test(n)) return 'tree';
        if (SCATTER_RE.test(n)) return 'detail';
        if (MASH_RE.test(n)) return 'mash';
        if (VEHICLE_RE.test(n)) return 'vehicle';
        return null;
      }
      // The original V60 tower/site is separate from the imported pad.
      // Include its small leaves too, respecting moving arm transforms.
      // Booster/upper subtrees are pruned whole (the old parent walk
      // excluded exactly those nodes); the root itself never is.
      if (L.lunxRoot) walkBounded(L.lunxRoot, null, function (o) {
        if (o !== L.lunxRoot && (o === booster || o === upper)) return WALK_PRUNE;
        if ((o.isMesh || o.isInstancedMesh) &&
            !EFFECT_RE.test(o.name || '') && !o.isSkinnedMesh && !o.morphTargetInfluences) {
          addRecord(o, 'detail', 0, false);
        }
        return null;
      }, classifyWalk);
      if (L.importedPad) walkBounded(L.importedPad, null, function (o, inheritedKind) {
        /* Nearest self-or-ancestor kind wins; the pad root's own
           name/userData never counted (siteKind stopped at it). */
        var k = o === L.importedPad ? null : (ownSiteKind(o) || inheritedKind);
        if (o.isMesh || o.isInstancedMesh) {
          if (!EFFECT_RE.test(o.name || '')) {
            if (k) addRecord(o, 'site', SITE_RANGE[k] || 1500, true);
            /* Unnamed pad dressing: subpixel detail gating (static). */
            else addRecord(o, 'detail', 0, true);
          }
        }
        return k;
      }, classifyWalk);
      /* Rebuilt site layers (realism layer): instanced grass, leaf
         clusters, trunks — gated by camera distance to the pad, since
         one InstancedMesh spans the whole site. */
      if (layer) walkBounded(layer, null, function (o) {
        if (!o.isMesh && !o.isInstancedMesh) return null;
        if (o.userData && o.userData.rigidBatched) return null;
        if (EFFECT_RE.test(o.name || '')) return null;
        var n = (o.name || '').toLowerCase();
        var range = /grass|leaf|trunk|branch|detail|shoulder|ground/.test(n) ? SITE_RANGE.grass : SITE_RANGE.detail;
        /* Instanced layers have no per-instance sphere; gate the whole
           mesh by pad distance. Mark static with a pad-centred world
           sphere (radius = site half-extent) via a synthetic record. */
        var rec = {
          o: o, kind: 'site', range: range, center: { x: 0, y: 0, z: 0 }, radius: 260,
          static: true, world: null, baseVisible: o.visible !== false, hidden: false,
          padGated: true, coldSince: null, tris: triCount(o)
        };
        registerRecord(rec);
        return null;
      }, classifyWalk);

      rootsKey = key; classified = true;
      _keyLunx = kLunx; _keyPad = kPad; _keyLayer = kLayer; _keyRev = kRev; _keyGrass = kGrass;
      return records.length;
    }

    /* Is the camera inside the cabin sphere (upper-local, live)? */
    var _cabinScratch = null, _bayScratch = null;
    function cameraInCabin(cam) {
      if (!cam || !cam.position || !cabinLocal || !cabinOwner) return false;
      try {
        if (!_cabinScratch) _cabinScratch = cabinLocal.center.clone();
        var wc = localToWorld98(cabinOwner,_cabinScratch.copy(cabinLocal.center));
        var e = cabinOwner.matrixWorld ? cabinOwner.matrixWorld.elements : null;
        var s = 1;
        if (e) s = Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2], e[4]*e[4]+e[5]*e[5]+e[6]*e[6], e[8]*e[8]+e[9]*e[9]+e[10]*e[10], 1e-16));
        if (!isFinite(s)) s = 1; /* deep-local-100 */
        var d = Math.hypot(cam.position.x - wc.x, cam.position.y - wc.y, cam.position.z - wc.z);
        return d <= cabinLocal.radius * s;
      } catch (err) { return false; }
    }

    /* Transition-only: flip rec.hidden, never write o.visible. The
       accessor getter folds hidden into effective visibility; the
       setter has already captured any authored write. Steady state
       (same band as last frame) costs zero writes. */
    function setHidden(rec, hide) {
      /* Stale record for a since-batched original: the batch owns
         this mesh now; the getter already reports it invisible. */
      if (rec.o.userData && rec.o.userData.rigidBatched) { rec.hidden = true; rec.coldSince = null; return; }
      if (rec.hidden === hide) return;
      rec.hidden = hide;
      transitions++;
    }

    /* Per-frame update. cam: {position, fov}; view: launch-cam mode
       string ('ground', 'chase', 'cabin', ...); padPos: {x,y,z} or
       null; viewportH: CSS viewport height in px. Never moves,
       rescales or retextures anything. */
    function update(cam, view, padPos, viewportH, nowMs) {
      _inScan = false; /* deep-local-100: a scan that threw left the ancestor memo latched; a fresh call is never inside that scan */
      if (!classified || !cam || !cam.position) return report();
      /* deep-local-100: a NaN camera made every distance NaN, px
       * Infinity and site hide false — the whole managed set
       * revealed in one frame (the upload storm this module exists
       * to prevent). Unknown camera: keep the last decision. */
      if (!isFinite(cam.position.x) || !isFinite(cam.position.y) ||
          !isFinite(cam.position.z)) return report();
      if (padPos && (!isFinite(padPos.x) || !isFinite(padPos.y) ||
          !isFinite(padPos.z))) padPos = null;
      if (nowMs == null || !isFinite(nowMs)) nowMs = nowFn();
      if (!isFinite(nowMs)) nowMs = lastScanAt === -Infinity ? 0 : lastScanAt;
      /* Scan throttle (next batch, owner MAX-Q kill): the full
         4,875-record scan + visible-tri recount ran every frame on
         constrained devices inside a 57 ms median frame. Same-view
         scans at most every 60 ms; view switches and pending
         reveals scan immediately. LOD bands are distance-based and
         hysteresis-guarded, so a <=60 ms delay changes no visible
         detail — it only stops re-deciding the same answer. */
      var warpRate = 1;
      try { warpRate = Math.max(1, globalThis.UniverseSpeed?.get?.() || 1); } catch (e) {}
      var scanInterval = warpRate > 1000 ? 250 : warpRate > 100 ? 150 : 60;
      /* Anticipation: under watchdog pressure the full-record scan
       * coalesces to a longer interval (view switches still scan
       * immediately below); detail bands are hysteresis-guarded,
       * so this sheds churn, not visible detail. */
      var anticipateScan = globalThis.__anticipateAdmission?.scanIntervalMs;
      /* deep-local-100: anticipate's own ceiling is 1000 ms; a
       * finite-huge value throttled same-view scans forever. */
      if (Number.isFinite(anticipateScan)) scanInterval = Math.max(scanInterval, Math.min(1000, anticipateScan));
      /* anticipate-4 audit: pending reveals used to defeat this
         throttle — full 4,875-record scan + recount + sort EVERY
         frame for ~20 s of cabin reveal. Reveal cadence is
         100 ms; scanning faster only re-decides the same answer.
         View switches (view!==lastView) still scan immediately. */
      if (constrained && view === lastView &&
          nowMs - lastScanAt < Math.max(scanInterval, pendingShowCount > 0 ? 100 : 0)) { scansSkipped++; return report(); }
      lastScanAt = nowMs;
      _refreshGen++; _inScan = true; // ancestor memo scope (above)
      var focal = focalPx(viewportH, cam.fov);
      if (view !== lastView) {
        if (lastView !== null) {
          viewSwitches++;
          /* View-switch release: exclusive-scope detail the new
             view does not want (cabin outside cabin views, Merlin
             outside bottom/close inspection) becomes cold-eligible
             in ~2 s, not after the full grace — cycling all 11
             views must return residency toward pad baseline
             instead of accumulating every view's detail. Returning
             within the window clears coldSince on reveal, so rapid
             cycling does not thrash release/restore. */
          if (constrained) {
            var cabinWanted = isCabinView(view);
            for (var vi = 0; vi < records.length; vi++) {
              var vrec = records[vi];
              if (!vrec.hidden) continue;
              if ((vrec.kind === 'cabin' && !cabinWanted) ||
                  (vrec.kind === 'merlin' && view !== 'bottom')) {
                var backdated = nowMs - 6000;
                if (vrec.coldSince === null || vrec.coldSince > backdated) vrec.coldSince = backdated;
              }
            }
          }
        }
        lastView = view;
      }
      var sceneryScale=globalThis.UniverseRuntime?.effects()?.sceneryScale;
      /* deep-local-100: NaN/Infinity scenery scale made lim
       * NaN/Infinity and site dressing never hid. Runtime only
       * ever sends 0.65 or 1. */
      if (!(sceneryScale > 0) || !isFinite(sceneryScale)) sceneryScale = 1;
      var cabinVisible = isCabinView(view);
      if (!cabinVisible) cabinVisible = cameraInCabin(cam);
      /* Engine-bay screen size (world space, live: the booster moves). */
      var bayPx = Infinity;
      if (bayCenter && bayOwner) {
        try {
          if (!_bayScratch) _bayScratch = bayCenter.clone();
          var bp = localToWorld98(bayOwner,_bayScratch.copy(bayCenter));
          var bd = Math.hypot(cam.position.x - bp.x, cam.position.y - bp.y, cam.position.z - bp.z);
          var bs = 1;
          if (bayOwner.matrixWorld) {
            var e = bayOwner.matrixWorld.elements;
            bs = Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2], e[4]*e[4]+e[5]*e[5]+e[6]*e[6], e[8]*e[8]+e[9]*e[9]+e[10]*e[10], 1e-16));
            if (!isFinite(bs)) bs = 1; /* deep-local-100: NaN bay scale -> NaN bayPx -> Merlin fail-open */
          }
          bayPx = pixelsFor(bayRadius * bs, bd, focal);
        } catch (e) { bayPx = Infinity; }
      }
      var hidden = { cabin: 0, merlin: 0, site: 0, detail: 0 };
      var wantShow = _wantShow; wantShow.length = 0;
      for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.o.userData && rec.o.userData.rigidBatched) { rec.coldSince = null; rec.pendingShow = false; continue; }
        var hide = false, showScore = 0;
        if (rec.kind === 'cabin') {
          hide = !cabinVisible;
          /* Screens/console first, seats next, then largest first. */
          showScore = 1e6 - (rec.cabinTier == null ? 2 : rec.cabinTier) * 1e4 + Math.min(rec.radius || 0, 10) * 100;
          if (cabinVisible && constrained && (rec.cabinTier == null ? 2 : rec.cabinTier) > 0) {
            /* Far/small cabin detail on a 243x416 render: meshes
               spanning under ~2 CSS px are invisible; keeping them
               hidden caps the reveal count itself (842 wanted in
               the owner log) instead of only slowing arrival.
               Hysteresis (show >= 3.5 px) stops drag thrash.
               Console/LCD tier 0 is exempt — legibility is the
               point of the screens view. Desktop unchanged. */
            var cw = worldCenter(rec);
            if (cw) {
              var cdx = cam.position.x - cw.x, cdy = cam.position.y - cw.y, cdz = cam.position.z - cw.z;
              var cpx = pixelsFor(worldRadius(rec), Math.sqrt(cdx*cdx + cdy*cdy + cdz*cdz), focal);
              hide = rec.hidden ? cpx < 3.5 : cpx < 2;
            }
          }
        } else if (rec.kind === 'merlin') {
          /* Phone budget (owner logs 2026-12-13): Merlin internals are
             ~3.26M of the pad's 4.7M triangles and never hid at the
             38 m ground view (bd>145 guard, bay 54 px). On constrained
             devices internals show only in bottom view or when the bay
             truly fills the screen (close inspection, bay >=140 px);
             bells/exteriors are never gated. Desktop unchanged. */
          if (constrained) {
            /* Bottom view no longer exempts every internal: it
               lowers the bay threshold (bay ~98 px in the owner
               log) but each mesh must still span real pixels, and
               the reveal loop caps visible Merlin triangles.
               Genuine close inspection (bay >= 140/170 px, any
               view) keeps full detail subject to the same cap. */
            var bayGate = view === 'bottom' ? (rec.hidden ? 110 : 90) : (rec.hidden ? 170 : 140);
            hide = bayPx < bayGate;
            if (!hide) {
              var mw = worldCenter(rec);
              if (mw) {
                var mdx = cam.position.x - mw.x, mdy = cam.position.y - mw.y, mdz = cam.position.z - mw.z;
                var mpx = pixelsFor(worldRadius(rec), Math.sqrt(mdx*mdx + mdy*mdy + mdz*mdz), focal);
                hide = rec.hidden ? mpx < 4 : mpx < 2.5;
                showScore = 1e5 + mpx;
              }
            }
          } else {
            hide = (view !== 'bottom' && bd > 145 && bayPx < (rec.hidden ? MERLIN_SHOW_PX : MERLIN_HIDE_PX));
            showScore = 1e5 + bayPx;
          }
        } else if (rec.kind === 'site') {
          var ref = rec.padGated && padPos ? padPos : worldCenter(rec);
          if (!ref) continue;
          var dx = cam.position.x - ref.x, dy = cam.position.y - ref.y, dz = cam.position.z - ref.z;
          var d = Math.sqrt(dx*dx + dy*dy + dz*dz);
          var lim = (rec.range || 1500)*sceneryScale*(constrained ? 0.35 : 1);
          hide = rec.hidden ? d > lim : d > lim * SITE_HYSTERESIS; showScore = 1000 / (1 + d / 100);
        } else { /* detail: subpixel */
          var wc = worldCenter(rec);
          if (!wc) continue;
          var ex = cam.position.x - wc.x, ey = cam.position.y - wc.y, ez = cam.position.z - wc.z;
          var dd = Math.sqrt(ex*ex + ey*ey + ez*ez);
          var px = pixelsFor(worldRadius(rec), dd, focal);
          /* Constrained drag-reveal budget (owner pad drag crash
             2026-12-13): resident textures/geometries crept for 30 s
             of dragging as new angles revealed subpixel detail.
             Detail under ~1 px on a 243x416 render is invisible;
             hiding it on constrained devices caps first-upload creep
             without touching close-up quality. Desktop unchanged. */
          var detailScale = constrained ? 6 : 1;
          hide = rec.hidden ? px < DETAIL_SHOW_PX * detailScale : px < DETAIL_HIDE_PX * detailScale; showScore = px;
        }
        if (hide) {
          hidden[rec.kind]++;
          if (rec.coldSince === null) rec.coldSince = nowMs;
          rec.pendingShow = false;
          setHidden(rec, true);
        } else {
          if (rec.hidden && revealBudget !== Infinity) {
            /* Wanted visible but budget-held: stays hidden and
               COLD-OWNED (coldSince kept) until the frame it
               actually reveals. Clearing coldSince for every wanted
               mesh at once is what made the cold-resource manager
               wholesale-restore 1,267 cabin resources in one scan
               (owner screens-view kill, 2026-12-13); now restores
               spread with the reveal batches below. */
            rec.pendingShow = true;
            rec._showScore = showScore;
            hidden[rec.kind]++;
            wantShow.push(rec);
          } else {
            rec.coldSince = null;
            rec.pendingShow = false;
            setHidden(rec, false);
          }
        }
      }
      pendingShowCount = 0; cabinPendingCount = 0; merlinPendingCount = 0; sitePendingCount = 0;
      var visibleMerlinTris = 0, visibleCabinTris = 0, visibleSiteTris=0, visibleDetailTris=0;
      if (constrained) {
        for (var mi = 0; mi < records.length; mi++) {
          if (records[mi].hidden || !records[mi].baseVisible) continue;
          if (records[mi].kind === 'merlin') visibleMerlinTris += records[mi].tris || 0;
          else if (records[mi].kind === 'cabin') visibleCabinTris += records[mi].tris || 0;
          else if (records[mi].kind === 'site') visibleSiteTris += records[mi].tris || 0;
          else if (records[mi].kind === 'detail') visibleDetailTris += records[mi].tris || 0;
        }
      }
      if (wantShow.length) {
        wantShow.sort(function (a, b) { return b._showScore - a._showScore; });
        var intervalOpen = nowMs - lastRevealAt >= revealIntervalMs;
        var revealCap = intervalOpen ? revealBudget : 0;
        var cabinCap = intervalOpen ? cabinRevealBudget : 0;
        var merlinCap = intervalOpen ? merlinRevealBudget : 0;
        var siteCap = intervalOpen ? siteRevealBudget : 0;
        var triCap = intervalOpen ? revealTriBudget : 0;
        /* Post-restore cooldown: the first 2 s after a context restore
           re-reveal at a quarter rate while Three re-uploads the
           unmanaged exterior — no second loss from our own burst. */
        if (constrained && nowMs < restoreCooldownUntil) {
          revealCap = Math.min(revealCap, 4);
          triCap = Math.min(triCap, 50000);
        }
        /* takeover-8 */
        if (constrained && globalThis.__anticipateLevel === 'critical') {
          /* deep-local-20: programs 175->206 at departure warp;
             one reveal per interval under critical, detail kept
             by distance, nothing cut. */
          revealCap = Math.min(revealCap, 1);
          cabinCap = Math.min(cabinCap, 1);
          merlinCap = Math.min(merlinCap, 1);
          siteCap = Math.min(siteCap, 1);
          triCap = Math.min(triCap, 25000);
        }
        var revealed = 0, cabinRevealed = 0, merlinRevealed = 0, siteRevealed = 0, revealedTris = 0;
        for (var ri = 0; ri < wantShow.length; ri++) {
          var wrec = wantShow[ri];
          var isCabin = wrec.kind === 'cabin';
          var isMerlin = wrec.kind === 'merlin';
          var isSite = wrec.kind === 'site';
          var wtris = wrec.tris || 0;
          /* Mesh-count caps per scope, a triangle budget per
             interval across scopes, and a hard visible-Merlin
             triangle ceiling: a handful of mega-meshes must never
             again take the phone from 1.3M to 8.4M triangles in
             one view switch. Deferred meshes stay pending and
             cold-owned; smaller later candidates still reveal. */
          if (revealed >= revealCap || (isCabin && cabinRevealed >= cabinCap) ||
              (isMerlin && merlinRevealed >= merlinCap) ||
              (isSite && siteRevealed >= siteCap) ||
              (revealed > 0 && revealedTris + wtris > triCap) ||
              (isMerlin && visibleMerlinTris + wtris > merlinTriCap &&
               !(visibleMerlinTris === 0 && bayPx >= 170)) ||
              (isCabin && (wrec.cabinTier == null ? 2 : wrec.cabinTier) > 0 &&
               visibleCabinTris + wtris > cabinTriCap && visibleCabinTris > 0) ||
              (isSite && visibleSiteTris + wtris > siteTriCap && visibleSiteTris > 0) ||
              (wrec.kind==='detail' && visibleDetailTris + wtris > detailTriCap && visibleDetailTris > 0)) {
            pendingShowCount++;
            if (isCabin) cabinPendingCount++;
            if (isMerlin) merlinPendingCount++;
            if (isSite) sitePendingCount++;
            continue;
          }
          wrec.pendingShow = false;
          wrec.coldSince = null;
          hidden[wrec.kind]--;
          setHidden(wrec, false);
          revealed++; revealedTotal++; revealedTris += wtris;
          if (isCabin) { cabinRevealed++; cabinRevealedTotal++; visibleCabinTris += wtris; }
          if (isMerlin) { merlinRevealed++; merlinRevealedTotal++; visibleMerlinTris += wtris; }
          if (isSite) {siteRevealed++; visibleSiteTris+=wtris;} if(wrec.kind==='detail')visibleDetailTris+=wtris;
        }
        if (revealed > 0) lastRevealAt = nowMs;
      }
      wantShow.length = 0; /* pooled: release record refs between scans */
      /* Cap enforcement, not just reveal gating (owner ascent log
       * 2026-12-14 09:51Z, pre-cap build: bottom view at bay 18.6 px
       * drew 11.16M tris, Merlin hidden only 218/1834, context lost):
       * internals already visible before the first gated update, or
       * revealed under a larger bay, must not stay wholesale above
       * the ceiling. Hide largest-first until within cap (one single
       * oversize mesh may remain — it cannot be split); cap-held
       * meshes stay pending/cold-owned like budget-held reveals. */
      if (constrained && visibleMerlinTris > merlinTriCap) {
        var excess = [];
        for (var ei = 0; ei < records.length; ei++) {
          var erec = records[ei];
          if (erec.kind === 'merlin' && !erec.hidden && erec.baseVisible) excess.push(erec);
        }
        excess.sort(function (a, b) { return (b.tris || 0) - (a.tris || 0); });
        for (var ej = 0; ej < excess.length && visibleMerlinTris > merlinTriCap && excess.length - ej > 1; ej++) {
          var xrec = excess[ej];
          if (xrec.coldSince === null) xrec.coldSince = nowMs;
          xrec.pendingShow = true;
          hidden.merlin++;
          pendingShowCount++;
          merlinPendingCount++;
          visibleMerlinTris -= xrec.tris || 0;
          setHidden(xrec, true);
        }
      }
      if (constrained && visibleCabinTris > cabinTriCap) {
        var cexcess = [];
        for (var ci2 = 0; ci2 < records.length; ci2++) {
          var crec = records[ci2];
          if (crec.kind === 'cabin' && !crec.hidden && crec.baseVisible &&
              (crec.cabinTier == null ? 2 : crec.cabinTier) > 0) cexcess.push(crec);
        }
        cexcess.sort(function (a, b) { return (b.tris || 0) - (a.tris || 0); });
        for (var cj = 0; cj < cexcess.length && visibleCabinTris > cabinTriCap; cj++) {
          var yrec = cexcess[cj];
          if (yrec.coldSince === null) yrec.coldSince = nowMs;
          yrec.pendingShow = true;
          hidden.cabin++;
          pendingShowCount++;
          cabinPendingCount++;
          visibleCabinTris -= yrec.tris || 0;
          setHidden(yrec, true);
        }
      }
      lastReport = {
        managed: records.length, sets: stats,
        classifyTruncated: classifyWalk.truncated,
        classifySharedSkipped: classifyWalk.sharedSkipped,
        hidden: hidden, cabinVisible: cabinVisible, engineBayPx: bayPx === Infinity ? null : +bayPx.toFixed(2),
        visibilityTransitions: transitions, pendingShow: pendingShowCount,
        cabinPending: cabinPendingCount, revealedTotal: revealedTotal,
        cabinRevealedTotal: cabinRevealedTotal,
        cabinRevealBudget: cabinRevealBudget === Infinity ? null : cabinRevealBudget,
        revealBudget: revealBudget === Infinity ? null : revealBudget, constrained: constrained,
        viewCycle: {
          view: view, switches: viewSwitches,
          merlinPending: merlinPendingCount, merlinRevealedTotal: merlinRevealedTotal,
          merlinVisibleTris: visibleMerlinTris,
          merlinTriCap: merlinTriCap === Infinity ? null : merlinTriCap,
          merlinRevealBudget: merlinRevealBudget === Infinity ? null : merlinRevealBudget,
          cabinVisibleTris: visibleCabinTris,
          cabinTriCap: cabinTriCap === Infinity ? null : cabinTriCap,
          cabinRevealBudget: cabinRevealBudget === Infinity ? null : cabinRevealBudget,
          sitePending: sitePendingCount, siteVisibleTris:visibleSiteTris, siteTriCap:siteTriCap===Infinity?null:siteTriCap, detailVisibleTris:visibleDetailTris, detailTriCap:detailTriCap===Infinity?null:detailTriCap, scansSkipped:scansSkipped,
          contextRestores: contextRestores
        }
      };
      _inScan = false;
      return lastReport;
    }

    /* restore(true) is now a no-op: authored writes are captured by
       the accessor setter continuously, so there is no ownership to
       relinquish between frames and hysteresis history simply
       persists. Full restore() unhides every record (transition-
       only) and clears cold history; accessors stay installed and
       the next update() re-gates by band, exactly as before. A
       rigid-batched original is never resurrected: the getter
       reports it invisible regardless of hidden/baseVisible. */
    function restore(preserveHistory) {
      if (preserveHistory) return;
      for (var i = 0; i < records.length; i++) {
        if (records[i].hidden) { records[i].hidden = false; transitions++; }
        records[i].coldSince = null;
        records[i].pendingShow = false;
      }
      pendingShowCount = 0;
    }

    /* Authored (base) visibility of a managed mesh, for save/restore
       patterns that must not capture LOD-effective visibility (the
       assembly budget in lunx-model.js). Unmanaged objects report
       their plain visible value. */
    function authoredVisible(o) {
      var rec = o ? byMesh.get(o) : null;
      return rec ? rec.baseVisible : (o ? o.visible : true);
    }

    function report() {
      if (lastReport) return lastReport;
      return { managed: records.length, sets: stats, hidden: { cabin: 0, merlin: 0, site: 0, detail: 0 }, cabinVisible: null, engineBayPx: null, visibilityTransitions: transitions, classifyTruncated: classifyWalk.truncated, classifySharedSkipped: classifyWalk.sharedSkipped };
    }

    /* WebGL context restored (owner log 2026-12-14: lost+restored
       at 947.5 s in chase view, tab died after): Three re-uploads
       every visible geometry/texture on the next draw — wholesale.
       On constrained devices, re-hide managed detail so the next
       updates re-reveal it under the same sequenced budgets
       (cabin/Merlin sub-budgets, triangle budget) instead of one
       re-upload storm. Authored visibility and physics state are
       untouched; unmanaged exterior re-uploads as before. */
    function contextRestored(nowMs) {
      contextRestores++;
      if (!constrained) return 0;
      if (nowMs == null || !isFinite(nowMs)) nowMs = nowFn();
      if (!isFinite(nowMs)) nowMs = 0; /* deep-local-100: NaN clock latched coldSince/lastRevealAt and reveals stopped */
      var rehidden = 0;
      for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.hidden || (rec.o.userData && rec.o.userData.rigidBatched)) continue;
        rec.coldSince = nowMs;
        rec.pendingShow = true;
        setHidden(rec, true);
        rehidden++;
      }
      /* Cooldown, not immediate reveal: lastRevealAt=-Infinity let a
         full budget batch re-upload in the same frame Three was
         restoring the unmanaged exterior (fps 1.4 snapshot in the
         owner log). Hold one interval, then quarter-rate for 2 s. */
      lastRevealAt = nowMs;
      restoreCooldownUntil = nowMs + 2000;
      return rehidden;
    }

    return {
      classify: classify, update: update, restore: restore, report: report,
      contextRestored: contextRestored,
      authoredVisible: authoredVisible,
      /* Pending-show records stay cold-owned until revealed: they
         are still hidden, so their GPU resources must remain
         released/owned by the cold manager, not wholesale-restored
         the moment they are wanted (screens storm, 2026-12-13). */
      /* Single loop: filter+map built an intermediate record array
         plus two closures over ~4,875 records per cold scan. Same
         predicate, same order, same returned roots. */
      coldRoots:function(now,grace=8000){if(!isFinite(now))return[];if(!(grace>=0)||!isFinite(grace))grace=8000;var out=[];for(var i=0;i<records.length;i++){var r=records[i];if(r.hidden&&r.coldSince!==null&&now-r.coldSince>=grace&&(r.kind==='cabin'||r.kind==='merlin'||r.kind==='site'||(constrained&&r.kind==='detail'))&&!(r.o.userData&&r.o.userData.rigidBatched))out.push(r.o);}return out;}, /* deep-local-100: negative grace released cold detail instantly; NaN clock/grace never released */
      isCabinView: isCabinView, pixelsFor: pixelsFor, focalPx: focalPx,
      CABIN_VIEWS: CABIN_VIEWS.slice(), MERLIN_HIDE_PX: MERLIN_HIDE_PX,
      MERLIN_SHOW_PX: MERLIN_SHOW_PX, DETAIL_HIDE_PX: DETAIL_HIDE_PX,
      DETAIL_SHOW_PX: DETAIL_SHOW_PX, SITE_RANGE: SITE_RANGE
    };
  }

  return { createController: createController, isCabinView: isCabinView, pixelsFor: pixelsFor, focalPx: focalPx, CABIN_VIEWS: CABIN_VIEWS.slice(), MERLIN_HIDE_PX: MERLIN_HIDE_PX, MERLIN_SHOW_PX: MERLIN_SHOW_PX, DETAIL_HIDE_PX: DETAIL_HIDE_PX, DETAIL_SHOW_PX: DETAIL_SHOW_PX, SITE_RANGE: SITE_RANGE, walkStats98: walkStats98 };
});
