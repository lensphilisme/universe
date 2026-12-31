/* universe-heavy.js — Falcon Heavy visuals + integration helpers.
 *
 * Physics lives in universe-falcon.js (opts.vehicle='falcon-heavy',
 * snapshot.cores[] = [side-left, centre, side-right], per-core phase /
 * throttle / enginesLit / landingSite, cues.sideSep / centreMeco /
 * centreRecovery, command({vehicle}) pre-launch only and
 * command({controlBooster}) for manual return control). This module
 * owns only the Heavy-specific visual construction and the pure
 * decisions the app makes from a snapshot:
 *
 *  - Dimensions (real vehicle, metres): stack 70 m tall, 12.2 m across
 *    the three cores, core diameter 3.66 m, side booster 42.6 m
 *    including its nose cone. Centre-to-centre core spacing is
 *    therefore (12.2 - 3.66) / 2 = 4.27 m. Proportions were checked
 *    against the owner's reference models (Sketchfab Falcon Heavy GLB
 *    and the BlendSwap textured .blend) as reference only — no
 *    geometry or texture from either is shipped; the side cores are
 *    clones of the in-sim V60 booster sharing its geometry, materials
 *    and textures (one GPU copy per identical image, PR #11 pattern),
 *    with the owner's LUNX livery already painted on that booster.
 *    No SPACEX lettering is added anywhere.
 *  - Plume plan: which cores burn how many engines at what throttle,
 *    straight from snapshot.cores[]. 27 straight Merlin plumes at
 *    liftoff (9 per core, centre throttled visibly less), 9 on the
 *    centre after side separation, 1 straight MVac plume on the
 *    upper stage, centre-engine straight plume per recovering core
 *    on its landing burn (3 on boostback/entry, per physics).
 *  - Lift warning: vehicle-aware, so a Moon declaration that Heavy
 *    demonstrably lifts does not carry the Falcon 9 warning.
 *  - Follow/control selection and landing-site scene placement.
 *  - Functional LZ-1 / LZ-2 pads and the droneship deck: plain
 *    honest pads/deck at the physics landing sites, no fake scenery.
 *  - Residency accounting: unique geometry/texture counts and a MiB
 *    estimate, so Heavy vs Falcon 9 pad residency is measured, not
 *    asserted. Clones share, so Heavy adds only the nose cones,
 *    struts, pads, deck and two extra plume groups.
 *
 * UMD like universe-cues.js: window.UniverseHeavy in the browser,
 * module.exports in Node for the contract tests. THREE is passed in
 * by the caller; nothing here loads assets.
 */
(function (root) {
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

  var DIMS = {
    stackHeightM: 70,
    widthAcrossCoresM: 12.2,
    coreDiameterM: 3.66,
    coreRadiusM: 1.83,
    coreSpacingM: 4.27, // (12.2 - 3.66) / 2, centre to centre
    sideBoosterLengthM: 42.6, // including nose cone
    noseConeHeightM: 2.7,
    noseConeBaseM: 39.9, // 42.6 - 2.7, above the booster base
    padSeparationM: 300, // LZ-1 / LZ-2, as modelled in physics
    // Attachment struts bridge the 0.61 m gap between core skins.
    strutGapM: 0.61,
    strutHeightsM: [4.2, 46.7] /* batch122 fore station at authored cone base (~48.3) minus 1.6, centre end on interstage skin; was textbook 38.4 on plain tank */
  };

  var CORE_IDS = ['side-left', 'centre', 'side-right'];
  var VEHICLES = ['falcon9', 'falcon-heavy'];

  function isHeavyVehicle(v) { return v === 'falcon-heavy'; }
  function clamp01(x) {
    x = Number(x);
    return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  }

  /* Per-core plume plan from a physics snapshot. Pure: the same
   * snapshot always yields the same plan. `upper` is the single
   * straight MVac plume, lit only after centre separation while the
   * upper stage burns (snapshot phase ascent-s2 with throttle).
   * totalMerlinPlumes counts lit Merlin engines across all cores:
   * 27 at liftoff, 9 after side separation, 1 per landing burn. */
  function plumePlan(snap) {
    var cores = (snap && Array.isArray(snap.cores)) ? snap.cores : [];
    var plan = { cores: {}, upper: { engines: 0, throttle: 0 },
      totalMerlinPlumes: 0, vehicle: (snap && snap.vehicle) || 'falcon9' };
    cores.slice(0, 64).forEach(function (core) { /* deep-local-98 bounded scan */
      if (!core || CORE_IDS.indexOf(core.id) < 0) return;
      var engines = Math.max(0, Math.min(9,
        Math.floor(Number(core.enginesLit) || 0)));
      var throttle = engines > 0 ? clamp01(core.throttle) : 0;
      if (throttle <= 0.02) engines = 0;
      plan.cores[core.id] = {
        engines: engines, throttle: throttle,
        phase: core.phase || null,
        altitudeM: Number.isFinite(core.altitude) ? core.altitude : 0,
        speedRelMps: Number.isFinite(core.speedRel) ? core.speedRel : 0 /* batch104 */
      };
    });
    /* deep-local-98: duplicate core ids overwrote plan.cores but
       still added to the total (100 centre copies read 900 plumes).
       The total is the sum of the final per-core plan. */
    plan.totalMerlinPlumes = 0;
    for (var cid in plan.cores) plan.totalMerlinPlumes += plan.cores[cid].engines;
    if (snap && snap.phase === 'ascent-s2' && clamp01(snap.throttle) > 0.02) {
      plan.upper = { engines: 1, throttle: clamp01(snap.throttle) };
    }
    return plan;
  }

  /* Vehicle-aware lift warning for the fuel panel. Returns
   * {warn:boolean, text:string|null}. Polish27 ascent matrix:
   * the heaviest proven recoverable Crew Dragon ship is 38,030 kg
   * flown (28,000 kg declared); 42,030 kg flown (32,000 kg
   * declared) cannot reach parking orbit at all, and 60,000 kg
   * demonstrably fails. The old 45 t assurance therefore claimed
   * lift for masses physics refuses — assurance now stops at the
   * proven flown mass, and only at the proven Reserve 30. */
  var HEAVY_PROVEN_FLOWN_KG = 38030;
  function liftWarning(input) {
    var inp = input || {};
    var flown = Number.isFinite(Number(inp.flownMassKg)) ? Number(inp.flownMassKg) : 0;
    var kit = Number.isFinite(Number(inp.kitKg)) ? Number(inp.kitKg) : 0;
    /* deep-local-98: Infinity flown printed 'Infinity kg' in the
       warning; a non-finite mass with a kit aboard warns honestly. */
    if (!Number.isFinite(Number(inp.flownMassKg)) && kit > 0) {
      return { warn: true, text: 'capsule mass flown is not a finite ' +
        'number including declared kit; physics decides' };
    }
    if (isHeavyVehicle(inp.vehicle)) {
      if (flown > HEAVY_PROVEN_FLOWN_KG) {
        return { warn: true, text: 'capsule mass flown ' +
          Math.round(flown).toLocaleString('en-US') +
          ' kg including declared kit; beyond the heaviest proven ' +
          'recoverable ship (38,030 kg flown) — 42,030 kg flown ' +
          'cannot reach parking orbit in the model, physics decides' };
      }
      if (kit > 0) {
        return { warn: false, text: 'capsule mass flown ' +
          Math.round(flown).toLocaleString('en-US') +
          ' kg including declared kit; Heavy lifts this mass to ' +
          'parking orbit in the model at Reserve 30 t/core (the ' +
          '37,987 kg flown round-trip Moon ship reaches orbit)' };
      }
      return { warn: false, text: null };
    }
    if (kit > 0) {
      return { warn: true, text: 'capsule mass flown ' +
        Math.round(flown).toLocaleString('en-US') +
        ' kg including declared kit; Falcon may not reach orbit — ' +
        'physics decides (lower Reserve helps lift, or select ' +
        'Falcon Heavy)' };
    }
    return { warn: false, text: null };
  }

  /* Reserve correction decision (owner retest 2026-12-15T19:50Z:
   * spacecraft crashed again on mission-crash-1). The first fix
   * only corrected the exact untouched default (60) and treated a
   * reserve touched in ANY earlier flight of the page session as
   * explicit forever — a stale touch or a leftover 45/50 t value
   * silently re-created the lethal plan. Explicit now means
   * chosen during the CURRENT setup (after the previous
   * ignition); anything above the proven 30 t/core at Moon mass
   * is corrected unless so chosen. Warn-and-allow preserved for
   * a truly current choice. */
  function reserveExplicitCurrent(explicitAtMs, lastIgnitionAtMs) {
    return Number.isFinite(explicitAtMs) && explicitAtMs > 0 &&
      explicitAtMs > (Number(lastIgnitionAtMs) || 0);
  }
  function reserveCorrectionDecision(input) {
    var inp = input || {};
    var reserveT = Number(inp.reserveT);
    if (!isHeavyVehicle(inp.vehicle)) return { correct: false, reason: 'not-heavy' };
    if (!(Number(inp.flownMassKg) > 27000)) return { correct: false, reason: 'light' };
    if (!Number.isFinite(reserveT) || reserveT <= 30) return { correct: false, reason: 'proven' };
    if (inp.explicitCurrent) return { correct: false, reason: 'explicit-current' };
    return { correct: true, reserveT: 30, fromT: reserveT, reason: 'stale-or-default' };
  }

  /* Follow/control selection. The user flies one booster manually;
   * the others stay guided (physics command({controlBooster})).
   * Following a core never traps the camera: the selection is just
   * an id, and 'dragon' / 'centre' are always available escapes. */
  function followSelection(id, vehicle) {
    if (id === 'dragon') return { follow: 'dragon', controlBooster: null };
    if (CORE_IDS.indexOf(id) >= 0) {
      if (!isHeavyVehicle(vehicle) && id !== 'centre') {
        return { follow: 'centre', controlBooster: 'centre',
          note: 'Falcon 9 has one booster' };
      }
      return { follow: id, controlBooster: id };
    }
    return { follow: 'centre', controlBooster: 'centre' };
  }

  /* Which core a snapshot event / cue belongs to, for the 2 s HUD
   * popups. No stage names: cores are named by position only. */
  function coreLabel(id) {
    return id === 'side-left' ? 'Left booster'
      : id === 'side-right' ? 'Right booster'
      : id === 'centre' ? 'Centre booster' : 'Booster';
  }

  /* Landing-site scene placement (pure arithmetic on plain vectors
   * so Node can test it): the physics model is planar, so LZ-1 and
   * LZ-2 sit at their modelled downrange offsets (-150 m / +150 m,
   * 300 m apart) from the pad along the downrange direction. The
   * droneship stations at the centre core's modelled downrange
   * site, which the caller maps through the scene compression. */
  function padSitePositions(padPos, dirH) {
    if (!padPos || !dirH || !Number.isFinite(padPos.x) ||
        !Number.isFinite(padPos.y) || !Number.isFinite(padPos.z) ||
        !Number.isFinite(dirH.x) || !Number.isFinite(dirH.z))
      return { 'LZ-1': { x: 0, y: 0, z: 0, downrangeM: -DIMS.padSeparationM / 2 },
        'LZ-2': { x: 0, y: 0, z: 0, downrangeM: DIMS.padSeparationM / 2 } }; /* deep-local-98 */
    function at(downrangeM) {
      return {
        x: padPos.x + dirH.x * downrangeM,
        y: padPos.y,
        z: padPos.z + dirH.z * downrangeM,
        downrangeM: downrangeM
      };
    }
    return { 'LZ-1': at(-DIMS.padSeparationM / 2),
      'LZ-2': at(DIMS.padSeparationM / 2) };
  }


  /* sep229b side-core separation posing. Audit fault in the
   * caller (app.js lcCorePose, outside this lane's edit scope):
   * lateral scale (4.27+0.35*min(age,60))/4.27*clamp(alt/3000)
   * stalls drift at 60 s and REVERSES the core inward as
   * altitude falls below 3 km — the owner's sudden-direction
   * fault. Replacement below is the analytic pusher pose from
   * universe-sever-debris.js SEPARATION_PROFILES229b['side-core']
   * (1.6 m/s relative, 0.8 s raised-cosine stroke, estimated):
   * offset starts at exactly the attached 4.27 m, grows
   * monotonically at every age and altitude, and never stalls
   * while the bodies are free. Landing-site capture is a
   * position blend to the pad in the caller, never a shrink of
   * this offset back toward the centreline. */
  var SIDE_SEP229B = { separationMps: 1.6, strokeS: 0.8 };
  function sideCoreDriftM(ageS) {
    var t = Math.max(0, Number(ageS) || 0), T = SIDE_SEP229B.strokeS;
    var g = t >= T ? t - T / 2
      : t / 2 - T * Math.sin(Math.PI * t / T) / (2 * Math.PI);
    return SIDE_SEP229B.separationMps * g;
  }
  function sideCoreLateralOffsetM(ageS) {
    return DIMS.coreSpacingM + sideCoreDriftM(ageS);
  }
  /* Full side-core pose in stack frame (x lateral, y up):
   * inherited stack velocity + omega x offset, pusher impulse
   * split by mass (side vs centre+upper), tip-off from the
   * fore/aft pusher pair at strutHeightsM: a fore/aft impulse
   * imbalance fraction (default 0.02, estimated) acting at the
   * strut stations about the side CG gives delta-omega about
   * z. Returns plain data; caller maps to scene anchors. */
  function sideCoreSeparationPose(input) {
    var inp = input || {};
    var side = inp.side === 'side-left' ? -1 : 1;
    var ageS = Math.max(0, Number(inp.ageS) || 0);
    var T = SIDE_SEP229B.strokeS;
    var f = ageS >= T ? 1 : ageS <= 0 ? 0
      : (1 - Math.cos(Math.PI * ageS / T)) / 2;
    var mSide = Math.max(1, Number(inp.sideMassKg) || 30000);
    var mCentre = Math.max(1, Number(inp.centreMassKg) || 90000);
    var mu = mSide * mCentre / (mSide + mCentre);
    var J = mu * SIDE_SEP229B.separationMps;
    var vel = Array.isArray(inp.velocity) ? inp.velocity : [0, 0, 0];
    var omega = Array.isArray(inp.angularVelocity)
      ? inp.angularVelocity : [0, 0, 0];
    var offset0 = [side * DIMS.coreSpacingM, 0, 0];
    /* omega x offset */
    var inherited = [vel[0] + omega[1] * offset0[2] - omega[2] * offset0[1],
      vel[1] + omega[2] * offset0[0] - omega[0] * offset0[2],
      vel[2] + omega[0] * offset0[1] - omega[1] * offset0[0]];
    var cgY = Number.isFinite(inp.cgYM) ? inp.cgYM : 21;
    var imbalance = Number.isFinite(inp.pusherImbalance)
      ? inp.pusherImbalance : 0.02;
    var inertia = Math.max(1e-6, Number(inp.inertiaKgM2) ||
      mSide * 120);
    /* Pusher pair is balanced about the CG by design (fore/aft
       stations strutHeightsM); only the residual imbalance
       fraction of J, acting at the mean station arm, tips the
       core. Balanced pushers tip nothing. */
    var foreArm = DIMS.strutHeightsM[1] - cgY;
    var aftArm = DIMS.strutHeightsM[0] - cgY;
    var meanArm = (Math.abs(foreArm) + Math.abs(aftArm)) / 2;
    var torqueImpulseZ = -side * J * imbalance * meanArm;
    var dOmegaZ = Math.max(-0.5, Math.min(0.5,
      torqueImpulseZ / inertia)) || 0;
    var g = ageS >= T ? ageS - T / 2
      : ageS / 2 - T * Math.sin(Math.PI * ageS / T) / (2 * Math.PI);
    return {
      side: inp.side || 'side-right', ageS: ageS,
      phase: ageS <= 0 ? 'attached' : ageS < T ? 'pushing'
        : 'coast-drift',
      lateralOffsetM: sideCoreLateralOffsetM(ageS),
      driftM: sideCoreDriftM(ageS),
      impulseNs: J, peakForceN: J * Math.PI / (2 * T),
      position: [offset0[0] + inherited[0] * ageS +
          side * (J / mSide) * g,
        inherited[1] * ageS, inherited[2] * ageS],
      velocity: [inherited[0] + side * (J / mSide) * f,
        inherited[1], inherited[2]],
      centreDeltaVMps: -side * (J / mCentre) * f,
      angularVelocity: [omega[0], omega[1],
        omega[2] + dOmegaZ * f],
      tipOffRad: dOmegaZ * g,
      separationRateMps: SIDE_SEP229B.separationMps * f
    };
  }

  /* ---------------- THREE construction (browser) ---------------- */

  /* deep-local-97 cyclic-graph bounds: collectResources walked
     via THREE traverse (plain recursion), so a cyclic/shared
     graph hung this residency report and a deep chain overflowed
     it. Iterative preorder now, same order and counts on a sane
     tree, each node once per call (re-encounters counted in
     sharedSkipped), capped at MAX_COLLECT_NODES with the excess
     counted in truncated. Material key/uniform scans are capped
     per material too (collectionTruncated): a corrupt material
     with a million keys must not hang the report either. */
  var MAX_COLLECT_NODES = 250000, MAX_MATERIAL_KEYS = 4096;
  function collectResources(obj, into) {
    into = into || { geometries: new Set(), materials: new Set(),
      textures: new Set(), meshes: 0, nodes: 0 };
    if (into.truncated == null) into.truncated = 0;
    if (into.sharedSkipped == null) into.sharedSkipped = 0;
    if (into.collectionTruncated == null) into.collectionTruncated = 0;
    if (!obj || typeof obj !== 'object') return into;
    var seen = new Set(), stack = [obj], walked = 0;
    while (stack.length) {
      var o = stack.pop();
      if (!o || typeof o !== 'object') continue;
      if (seen.has(o)) { into.sharedSkipped++; continue; }
      if (walked >= MAX_COLLECT_NODES) { into.truncated += 1 + stack.length; break; }
      seen.add(o); walked++;
      into.nodes++;
      if (o.isMesh) into.meshes++;
      if (o.geometry) into.geometries.add(o.geometry);
      var materials = Array.isArray(o.material) ? o.material
        : o.material ? [o.material] : [];
      if (materials.length > MAX_MATERIAL_KEYS) {
        into.collectionTruncated += materials.length - MAX_MATERIAL_KEYS;
        materials = materials.slice(0, MAX_MATERIAL_KEYS);
      }
      materials.forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        into.materials.add(m);
        var keys = Object.keys(m);
        if (keys.length > MAX_MATERIAL_KEYS) {
          into.collectionTruncated += keys.length - MAX_MATERIAL_KEYS;
          keys = keys.slice(0, MAX_MATERIAL_KEYS);
        }
        keys.forEach(function (k) {
          var v = m[k];
          if (v && v.isTexture) into.textures.add(v);
        });
        if (m.uniforms && typeof m.uniforms === 'object') {
          var ukeys = Object.keys(m.uniforms);
          if (ukeys.length > MAX_MATERIAL_KEYS) {
            into.collectionTruncated += ukeys.length - MAX_MATERIAL_KEYS;
            ukeys = ukeys.slice(0, MAX_MATERIAL_KEYS);
          }
          ukeys.forEach(function (k) {
            var v = m.uniforms[k] && m.uniforms[k].value;
            if (v && v.isTexture) into.textures.add(v);
          });
        }
      });
      var kids = Array.isArray(o.children) ? o.children : [];
      for (var i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
    }
    return into;
  }

  /* MiB estimate with the same accounting the residency tests use:
   * geometry attribute + index bytes, texture image bytes at
   * width*height*4 with a 4/3 mip factor (compressed textures count
   * their actual mip payload). Unique resources only — a shared
   * geometry/texture is counted once no matter how many cores draw
   * it, which is exactly the Heavy sharing claim. */
  function residencyEstimate(roots) {
    var res = { geometries: new Set(), materials: new Set(),
      textures: new Set(), meshes: 0, nodes: 0,
      truncated: 0, sharedSkipped: 0, collectionTruncated: 0 };
    var rootList = Array.isArray(roots) ? roots : [];
    if (rootList.length > 1024) { res.truncated += rootList.length - 1024; rootList = rootList.slice(0, 1024); }
    rootList.forEach(function (r) { collectResources(r, res); });
    var geometryBytes = 0;
    res.geometries.forEach(function (g) {
      var attrs = g.attributes || {};
      Object.keys(attrs).forEach(function (k) {
        var a = attrs[k];
        if (a && a.array && a.array.byteLength) {
          geometryBytes += a.array.byteLength;
        }
      });
      if (g.index && g.index.array) geometryBytes += g.index.array.byteLength;
      /*195b CPU-released geometry: GPU buffer still resident. */
      if (g.userData?.cpuRelease195?.state === 'released') geometryBytes += g.userData.cpuRelease195.bytes || 0;
    });
    var textureBytes = 0;
    res.textures.forEach(function (t) {
      if (Array.isArray(t.mipmaps) && t.mipmaps.length &&
          t.mipmaps[0] && t.mipmaps[0].data) {
        var mips = t.mipmaps;
        if (mips.length > 64) { res.collectionTruncated += mips.length - 64; mips = mips.slice(0, 64); }
        mips.forEach(function (m) {
          if (m && m.data && m.data.byteLength) textureBytes += m.data.byteLength;
        });
        return;
      }
      var img = t.image || (t.source && t.source.data);
      var w = img && img.width, h = img && img.height;
      if (w > 0 && h > 0) textureBytes += w * h * 4 * 4 / 3;
    });
    return {
      nodes: res.nodes, meshes: res.meshes,
      geometries: res.geometries.size, materials: res.materials.size,
      textures: res.textures.size,
      geometryMiB: geometryBytes / 1048576,
      textureMiB: textureBytes / 1048576,
      totalMiB: (geometryBytes + textureBytes) / 1048576,
      truncated: res.truncated, sharedSkipped: res.sharedSkipped,
      collectionTruncated: res.collectionTruncated
    };
  }

  /* Clone the V60 booster for a side core. Object3D.clone shares
   * geometry and material references, so the clone draws the exact
   * same GPU buffers and the exact same LUNX livery textures — no
   * second (or third) residency copy. Returns the clone plus the
   * traversal-order node list so the caller can mirror clip-posed
   * transforms (legs, grid fins, gimbals) from the original. */
  function cloneBoosterCore(boosterRoot, id) {
    if (!boosterRoot || typeof boosterRoot.clone !== 'function') return null;
    /* deep-local-98: Object3D.clone(true) recurses; clone98 is the
     * iterative replica (clone(false) per node, preorder attach) and
     * fills both node lists in the same traversal order the mirror
     * indices assume. Shared/cyclic/over-cap source nodes are
     * skipped once and counted, never hung on. */
    var sourceNodes = [], cloneNodes = [], cloneStats = {};
    var clone = clone98(boosterRoot, cloneStats, sourceNodes, cloneNodes);
    if (!clone) return null;
    clone.name = 'Falcon Heavy ' + id + ' core (shared V60 booster)';
    clone.userData.heavyCoreId = id;
    /* InstancedMesh.clone() is the one place Object3D.clone does NOT
     * share: it copies the instanceMatrix (and instanceColor) arrays,
     * minting a second CPU array and a second GPU buffer per side
     * core for transforms that are identical in booster-local space.
     * Re-share the source attributes so an instanced detail layer
     * costs one buffer for three cores, exactly like geometry and
     * materials. The clones are never disposed individually, so the
     * shared attribute is never double-freed. */
    for (var i = 0; i < cloneNodes.length; i++) {
      var s = sourceNodes[i], c = cloneNodes[i];
      /* root291: Object3D.clone copies userData, so a core cloned
       * after the centre booster froze would carry the census282
       * marker on its point lights and freezeLightCensus282 would
       * skip them as already-frozen — unfrozen clone lights in
       * the scene, nearest-6 toggling them per frame (lit-set
       * variant axis). A clone light is a new light: strip the
       * marker so its own freeze decides kept/culled. */
      if (c && c.isPointLight && c.userData && c.userData.census282)
        delete c.userData.census282;
      if (s && c && s.isInstancedMesh && c.isInstancedMesh) {
        c.instanceMatrix = s.instanceMatrix;
        if (s.instanceColor) c.instanceColor = s.instanceColor;
        c.count = s.count;
      }
    }
    return { root: clone, sourceNodes: sourceNodes,
      cloneNodes: cloneNodes, id: id,
      cloneSharedSkipped: cloneStats.sharedSkipped || 0,
      cloneTruncated: cloneStats.truncated || 0 };
  }

  /* Mirror the original booster's clip-posed node transforms onto a
   * clone. Only the listed source indices are copied (the caller
   * passes clip-target indices); everything else in the clone is
   * rigid. Visibility is NOT mirrored here — scene LOD and exhaust
   * gating are per-core decisions the caller makes. */
  function mirrorTransforms(core, indices) {
    if (!core) return 0;
    var copied = 0;
    (indices || []).forEach(function (i) {
      var s = core.sourceNodes[i], c = core.cloneNodes[i];
      if (!s || !c || s === core.sourceNodes[0]) return;
      c.position.copy(s.position);
      c.quaternion.copy(s.quaternion);
      c.scale.copy(s.scale);
      if (c.matrixAutoUpdate === false && c.updateMatrix) c.updateMatrix();
      copied++;
    });
    return copied;
  }

  /* ---- Side-core distance/detail LOD (detail only) ----
   * The scene LOD (universe-scene-lod.js) classifies only the centre
   * booster inside the V60 root; the side clones live outside that
   * root, so without this they drew EVERY detail and Merlin-internal
   * mesh at every distance — on-screen triangles roughly tripled
   * (4.9M -> 12.7M at the pad) and the shadow/transmission passes
   * paid the same triple. These helpers mirror the centre booster's
   * rules, with a stricter Merlin band for the side cores: their
   * internals are 3.26M of each clone's 3.39M managed triangles
   * (drive-measured), occluded by the bells/octaweb from every
   * exterior view, so they hide while the engine bay spans
   * <90 px (show again >110 px, never in the bottom view, never
   * within 45 m — a close inspection of that core's bay is full
   * quality). Everything else hides below 0.5 px (show >1.25 px),
   * identical to the centre. Bell/nozzle exteriors and
   * flame/exhaust effects are never
   * gated — the flown exterior and the 27 straight plumes stay at
   * full quality, and close up (the LUNX livery range) nothing is
   * hidden at all. LOD changes rendered detail only: no geometry,
   * texture, position or physics is touched, and it adds no
   * residency (records reference the shared geometry). */
  var _constrainedLOD = typeof navigator !== 'undefined' &&
    (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') ||
     (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4));
  var LOD = _constrainedLOD ? {
    merlinHidePx: 140, merlinShowPx: 170, merlinMinDistM: 0,
    detailHidePx: 3, detailShowPx: 7.5
  } : {
    merlinHidePx: 90, merlinShowPx: 110, merlinMinDistM: 45,
    detailHidePx: 0.5, detailShowPx: 1.25
  };
  var EFFECT_RE = /flame|exhaust|plume|smoke|water|deluge/i;
  var ENGINE_NAME_RE = /turbopump|injector|engine|merlin|octaweb|gimbal/i;
  /* Classify one booster mesh exactly as the scene LOD's
   * visitVehicle does for the centre booster. Input is plain data
   * so Node can test it: {name, path:[ancestor names], fin:
   * userData.v60Finish|null, materialName}. Returns 'merlin',
   * 'detail', or null (never gated). */
  function classifyBoosterMesh(info) {
    var o = info || {};
    var name = o.name || '';
    if (EFFECT_RE.test(name)) return null;
    var fin = o.fin || null;
    if ((fin && (fin.bellExterior || fin.kind === 'bell' ||
        fin.region === 'vacuum')) || /nozzle|bell/i.test(name)) return null;
    var isMerlin = false;
    if (fin && fin.region === 'merlin' &&
        (fin.kind === 'engine' || fin.kind === 'pipe' ||
         fin.kind === 'fastener')) isMerlin = true;
    else if (fin && !fin.region && fin.kind === 'engine') isMerlin = true;
    else if ((!fin || !fin.kind) && !/nozzle|bell/i.test(name)) {
      var path = (o.path || []).join('/');
      if (/merlin|octaweb/i.test(path) &&
          ENGINE_NAME_RE.test(name + ' ' + (o.materialName || ''))) {
        isMerlin = true;
      }
    }
    return isMerlin ? 'merlin' : 'detail';
  }
  /* Screen pixels spanned by a sphere, same formula as the scene
   * LOD. Invalid inputs fail open (Infinity = always shown). */
  function lodPixels(radius, dist, focal) {
    if (!(radius > 0) || !(dist > 0) || !(focal > 0)) return Infinity;
    return 2 * radius * focal / Math.max(1, dist - radius);
  }
  /* One LOD band decision with the centre booster's hysteresis.
   * kind 'merlin' uses bayPx/bayDistM/view; kind 'detail' uses the
   * mesh's own px. Returns true when the mesh should hide. */
  function lodShouldHide(kind, opts) {
    var o = opts || {};
    if (kind === 'merlin') {
      /* View-cycle budget (owner log 2026-12-14): bottom view no
         longer exempts every internal on constrained devices — it
         lowers the bay gate to 90/110 px, mirroring the centre
         booster, so cycling views cannot spike triangles or
         accumulate residency. Desktop keeps the bottom exemption. */
      if (o.view === 'bottom' && !_constrainedLOD) return false;
      if (!(o.bayDistM > LOD.merlinMinDistM)) return false;
      var bayPx = Number.isFinite(o.bayPx) ? o.bayPx : Infinity;
      var hidePx = _constrainedLOD && o.view === 'bottom' ? 90 : LOD.merlinHidePx;
      var showPx = _constrainedLOD && o.view === 'bottom' ? 110 : LOD.merlinShowPx;
      return bayPx < (o.hidden ? showPx : hidePx);
    }
    if (kind === 'detail') {
      var px = Number.isFinite(o.px) ? o.px : Infinity;
      return px < (o.hidden ? LOD.detailShowPx : LOD.detailHidePx);
    }
    return false;
  }

  /* Side-booster nose cone: a lathed ogive from the core diameter
   * at noseConeBaseM to a rounded tip at sideBoosterLengthM, in
   * booster-anchor space (y up from the booster base). One shared
   * geometry + one shared material for both sides. The material is
   * the caller's booster-white material when supplied (so the cone
   * matches the core paint and adds no texture), else a plain
   * painted-metal material. No lettering. */
  var sharedConeGeometry = null;
  function noseConeGeometry(T) {
    if (sharedConeGeometry) return sharedConeGeometry;
    var pts = [];
    var r = DIMS.coreRadiusM + 0.03; // covers the interstage skin
    var h = DIMS.noseConeHeightM;
    // Ogive profile: tangent at the base, rounded at the tip.
    for (var i = 0; i <= 16; i++) {
      var f = i / 16;
      var radius = r * Math.cos(Math.pow(f, 1.35) * Math.PI / 2);
      pts.push(new T.Vector2(Math.max(0.02, radius), f * h));
    }
    sharedConeGeometry = new T.LatheGeometry(pts, 40);
    sharedConeGeometry.name = 'Falcon Heavy nose cone (shared)';
    return sharedConeGeometry;
  }
  function buildNoseCone(T, material, id) {
    var mat = material || new T.MeshStandardMaterial({
      color: 0xf2f3f5, roughness: 0.42, metalness: 0.08 });
    var cone = new T.Mesh(noseConeGeometry(T), mat);
    cone.name = 'Falcon Heavy nose cone ' + id;
    cone.position.y = DIMS.noseConeBaseM;
    cone.castShadow = true; cone.receiveShadow = true;
    cone.userData.heavyNoseCone = {
      baseM: DIMS.noseConeBaseM, tipM: DIMS.sideBoosterLengthM,
      heightM: DIMS.noseConeHeightM, diameterM: DIMS.coreDiameterM
    };
    return cone;
  }

  /* Attachment struts between a side core and the centre core, in
   * stack-anchor space (x lateral, y up). Two struts per side at
   * the documented heights, bridging the 0.61 m skin gap. Visible
   * only while the side boosters are attached. */
  var sharedStrutGeometry = null, sharedFittingGeometry = null, sharedBearingGeometry = null;
  function buildStruts(T, material) {
    /* Real linkage, not a bar: at each attach height a pair of
     * slender tapered struts runs from two hardpoints on the side
     * core skin to a common centre-core hardpoint, with small end
     * fittings. Only the 0.61 m skin gap is bridged. */
    if (!sharedStrutGeometry) {
      sharedStrutGeometry = new T.CylinderGeometry(0.07, 0.10, 1, 10);
      sharedStrutGeometry.name = 'Falcon Heavy attachment strut (shared)';
      sharedFittingGeometry = new T.BoxGeometry(0.22, 0.30, 0.34);
      sharedFittingGeometry.name = 'Falcon Heavy strut fitting (shared)';
      sharedBearingGeometry = new T.CylinderGeometry(0.055, 0.055, 0.42, 10); /* batch121 pin, not sphere */
      sharedBearingGeometry.name = 'Falcon Heavy strut bearing (shared)';
    }
    var mat = material || new T.MeshStandardMaterial({
      color: 0x2b2f36, roughness: 0.45, metalness: 0.55 });
    var group = new T.Group();
    group.name = 'Falcon Heavy attachment struts';
    /* batch100 */
    var hardDx = Math.sqrt(DIMS.coreRadiusM * DIMS.coreRadiusM - 0.459 * 0.459);
    var up = new T.Vector3(0, 1, 0);
    [-1, 1].forEach(function (side) {
      DIMS.strutHeightsM.forEach(function (y) {
        [-0.459, 0.459].forEach(function (zSide) {
          /* batch57 vertical triangulation: hardpoints offset in y so */
          var dy = (zSide > 0 ? 0.45 : -0.45);
          var a = new T.Vector3(side * (DIMS.coreSpacingM - hardDx), y + dy, zSide);
          var b = new T.Vector3(side * hardDx, y - dy, zSide); /* batch38/100: two independent pushers per end, housings proud of skin, no coincident fittings */
          var dir = b.clone().sub(a), len = dir.length();
          var strut = new T.Mesh(sharedStrutGeometry, mat);
          strut.name = 'Falcon Heavy strut ' + (side < 0 ? 'left' : 'right') + ' y=' + y + ' z=' + zSide;
          strut.position.copy(a).add(b).multiplyScalar(0.5);
          strut.quaternion.setFromUnitVectors(up, dir.normalize());
          var aft=y<10;strut.scale.set(aft?1.7:1, len, aft?1.7:1); /* batch38 aft thrust path beefier than forward latch */
          strut.castShadow = true; strut.receiveShadow = true;
          strut.userData.homePos = strut.position.clone(); strut.userData.retractTo = b.clone();
          group.add(strut);
          [a, b].forEach(function (pt) {
            /* batch121 one housing per hardpoint (the stub, full
               size) + tangent pin through it. rotY sign: local +x
               maps to (cos,0,-sin), so radial needs atan2(-z,dx). */
            var brg = new T.Mesh(sharedBearingGeometry, mat);
            brg.name = 'Falcon Heavy strut bearing';
            brg.position.copy(pt);
            brg.rotation.set(Math.PI / 2, Math.atan2(-pt.z, pt.x - (pt === a ? side * DIMS.coreSpacingM : 0)), 0, 'YXZ');
            group.add(brg);
          });
          /* batch42: centre housing stub stays on centre core after
             separation (hardware does not vanish); setAttached hides
             only the linkage itself. */
          var stub = new T.Mesh(sharedFittingGeometry, mat);
          stub.name = 'Falcon Heavy centre attach stub';
          stub.position.copy(b);
          stub.rotation.y = Math.atan2(-b.z, b.x); stub.receiveShadow = true;
          stub.userData.stub = 'centre'; group.add(stub);
          /* batch57 side stub: hardware stays on side core too */
          var sstub = new T.Mesh(sharedFittingGeometry, mat);
          sstub.name = 'Falcon Heavy side attach stub';
          sstub.position.copy(a);
          sstub.rotation.y = Math.atan2(-a.z, a.x - side * DIMS.coreSpacingM); sstub.receiveShadow = true;
          sstub.userData.stub = side < 0 ? 'side-left' : 'side-right';
          group.add(sstub);
        });
      });
    });
    /* batch42 truss: crossed diagonal braces between the paired
       pushers at each height — a triangulated linkage holding side
       core to centre, not two parallel bars. */
    [-1, 1].forEach(function (side) {
      DIMS.strutHeightsM.forEach(function (y) {
        [[-0.459, 0.459], [0.459, -0.459]].forEach(function (zz) {
          var a = new T.Vector3(side * (DIMS.coreSpacingM - hardDx), y + (zz[0] > 0 ? 0.45 : -0.45), zz[0]);
          var b = new T.Vector3(side * hardDx, y - (zz[1] > 0 ? 0.45 : -0.45), zz[1]);
          var dir = b.clone().sub(a), len = dir.length();
          var brace = new T.Mesh(sharedStrutGeometry, mat);
          brace.name = 'Falcon Heavy linkage brace';
          brace.position.copy(a).add(b).multiplyScalar(0.5);
          brace.quaternion.setFromUnitVectors(up, dir.normalize());
          brace.scale.set(0.55, len, 0.55);
          brace.userData.homePos = brace.position.clone(); brace.userData.retractTo = b.clone();
          group.add(brace);
        });
      });
    });
    /* batch100 */
    group.children.forEach(function (c) {
      if (!c.userData.stub) { c.userData.homeScale = c.scale.clone(); c.updateMatrix(); c.matrixAutoUpdate = false; }
    });
    group.userData.heavyStruts = true;
    /* batch85: stubs are reparented onto their cores at separation
       (batch57); register each stub with its home transform so pad
       reset can return every stub to the linkage exactly, flight
       after flight — no missing/misplaced hardware on reflight. */
    var stubs = group.children.filter(function (c) { return !!c.userData.stub; });
    stubs.forEach(function (c) {
      c.userData.stubHome = { position: c.position.clone(),
        quaternion: c.quaternion.clone(), scale: c.scale.clone() };
    });
    group.userData.stubs = stubs;
    /* batch116 distance LOD: fittings/bearings subpixel beyond ~3 km */
    group.userData.setDetail = function (far, veryFar) { /* batch134 */
      group.userData._far = !!far; group.userData._veryFar = !!veryFar;
      if (group.userData._attached === false) return;
      group.children.forEach(function (c) {
        if (c.userData.stub) { c.visible = true; return; }
        c.visible = !veryFar && !(/bearing/.test(c.name) && far);
      });
    };
    group.userData.setFlex = function (thrust01, t) { /* batch147 mm flex */
      var f = 1 + 0.004 * Math.max(0, Math.min(1, thrust01 || 0)) * (1 + 0.3 * Math.sin((t || 0) * 31));
      group.children.forEach(function (c) { if (/brace/.test(c.name)) c.scale.y = f; });
    };
    group.userData.restoreStubs = function () {
      stubs.forEach(function (c) {
        if (c.parent !== group) group.add(c);
        var h = c.userData.stubHome;
        c.position.copy(h.position); c.quaternion.copy(h.quaternion);
        c.scale.copy(h.scale); c.visible = true;
      });
    };
    /* batch109 progressive release */
    group.userData.setAttached = function (attached, release) {
      group.userData._attached = attached;
      var rel = attached ? 0 : Math.max(0, Math.min(1, Number(release == null ? 1 : release) || 0));
      group.children.forEach(function (c) {
        if (c.userData.stub) { c.visible = true; return; }
        c.visible = rel < 1 && !group.userData._veryFar && !(group.userData._far && /bearing/.test(c.name)); /* batch134 */
        if (c.userData.homeScale) {
          var k = Math.max(0.001, 1 - rel);
          /* batch121 struts/braces retract into centre cradle:
             length shrinks, centre endpoint stays home. */
          if (c.userData.retractTo) {
            c.scale.set(c.userData.homeScale.x, c.userData.homeScale.y * k, c.userData.homeScale.z);
            c.position.copy(c.userData.homePos).lerp(c.userData.retractTo, rel);
          } else {
            c.scale.set(c.userData.homeScale.x * k, c.userData.homeScale.y * k, c.userData.homeScale.z * k);
          }
          c.updateMatrix();
        }
      }); /* batch57 stubs tagged centre/side-left/side-right for reparenting at separation */
    };
    return group;
  }

  /* Functional landing pad: concrete disc, painted ring and centre
   * mark, at the physics site. Plain materials, no scenery. The
   * usable landing disc in physics is landingSiteRadiusM (12 m
   * default; the app flies 8 m), so the pad disc is drawn at that
   * honest scale with a modest apron around it. */
  function buildLandingPad(T, name, radiusM) {
    var radius = Number(radiusM) > 0 ? Number(radiusM) : 12;
    var group = new T.Group();
    group.name = 'Falcon Heavy ' + name + ' pad';
    var concrete = new T.MeshStandardMaterial({
      color: 0x8a8d90, roughness: 0.95, metalness: 0 });
    var paint = new T.MeshStandardMaterial({
      color: 0xf5f6f7, roughness: 0.8, metalness: 0 });
    var disc = new T.Mesh(
      new T.CylinderGeometry(radius + 6, radius + 6, 0.35, 48), concrete);
    disc.name = name + ' concrete apron';
    disc.position.y = 0.175;
    disc.receiveShadow = true;
    group.add(disc);
    var ring = new T.Mesh(
      new T.RingGeometry(radius - 0.45, radius, 48), paint);
    ring.name = name + ' landing ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.36;
    ring.receiveShadow = true;
    group.add(ring);
    var mark = new T.Mesh(new T.CircleGeometry(1.6, 32), paint);
    mark.name = name + ' centre mark';
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 0.365;
    group.add(mark);
    group.userData.heavyPad = { name: name, radiusM: radius };
    return group;
  }

  /* Droneship: functional deck on a hull, sized like the real
   * autonomous spaceport droneships (~70 m x 46 m deck). The caller
   * stations it at the centre core's modelled landing site and
   * orients it to the local up; it carries no fake scenery. */
  function buildDroneship(T) {
    var group = new T.Group();
    group.name = 'Falcon Heavy droneship';
    var hullMat = new T.MeshStandardMaterial({
      color: 0x23272e, roughness: 0.75, metalness: 0.25 });
    var deckMat = new T.MeshStandardMaterial({
      color: 0x3a3f47, roughness: 0.9, metalness: 0.1 });
    var paint = new T.MeshStandardMaterial({
      color: 0xf5f6f7, roughness: 0.8, metalness: 0 });
    var hull = new T.Mesh(new T.BoxGeometry(70, 4, 46), hullMat);
    hull.name = 'droneship hull';
    hull.position.y = 0; // deck top at y=+2.2, waterline near y=-2
    hull.castShadow = true; hull.receiveShadow = true;
    group.add(hull);
    var deck = new T.Mesh(new T.BoxGeometry(68, 0.4, 44), deckMat);
    deck.name = 'droneship deck';
    deck.position.y = 2.2;
    deck.receiveShadow = true;
    group.add(deck);
    var ring = new T.Mesh(new T.RingGeometry(11.55, 12, 48), paint);
    ring.name = 'droneship landing ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 2.42;
    group.add(ring);
    var mark = new T.Mesh(new T.CircleGeometry(1.6, 32), paint);
    mark.name = 'droneship centre mark';
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 2.425;
    group.add(mark);
    group.userData.heavyDroneship = { deckLengthM: 70, deckWidthM: 46,
      deckTopY: 2.4 };
    return group;
  }

  /* Share the centre plume's loaded GLB geometry, video texture and
   * validated nozzle anchors with a side plume, so three cores burn
   * with one plume-geometry copy and one video texture/element.
   * Returns true once sharing is complete. The side plume keeps its
   * own materials/uniforms (per-core throttle) and its own nozzle
   * jet meshes (per-engine straight plumes); only the loaded assets
   * are shared. If the centre GLB failed, the side plume fails the
   * same honest way — no substitute plume. */
  function sharePlumeAssets(centre, side, flameApi) {
    if (!centre || !side || !centre.userData || !side.userData) return false;
    if (side.userData.heavyPlumeShared) return true;
    if (centre.userData.glbFailed) {
      side.userData.glbFailed = true;
      side.userData.glbLoaded = false;
      side.userData.glbSource = 'none';
      side.visible = false;
      side.userData.heavyPlumeShared = true;
      return true;
    }
    if (!centre.userData.glbLoaded) return false;
    ['outer', 'core', 'sheath'].forEach(function (k) {
      var c = centre.userData[k], s = side.userData[k];
      if (c && s && c.geometry) {
        if (s.geometry && s.geometry !== c.geometry &&
            s.geometry.dispose) {
          try { s.geometry.dispose(); } catch (e) { /* already gone */ }
        }
        s.geometry = c.geometry;
      }
    });
    var tex = centre.userData.videoTexture || centre.userData.videoTex;
    if (tex && flameApi && flameApi.setPlumeVideoTexture) {
      flameApi.setPlumeVideoTexture(side, tex,
        centre.userData.videoMix != null ? centre.userData.videoMix : 0.45);
    }
    if (Array.isArray(centre.userData.nozzleAnchors)) {
      side.userData.nozzleAnchors =
        centre.userData.nozzleAnchors.map(function (p) {
          return { x: p.x, y: p.y, z: p.z };
        });
      var cGas = centre.userData.nozzleGas, sGas = side.userData.nozzleGas;
      if (cGas && sGas && cGas.geometry && sGas.geometry) {
        var cp = cGas.geometry.getAttribute('position');
        var sp = sGas.geometry.getAttribute('position');
        if (cp && sp && cp.count === sp.count) {
          for (var i = 0; i < cp.count; i++) {
            sp.setXYZ(i, cp.getX(i), cp.getY(i), cp.getZ(i));
          }
          sp.needsUpdate = true;
          sGas.userData.nozzleSource = cGas.userData.nozzleSource;
        }
      }
    }
    side.userData.glbLoaded = true;
    side.userData.glbFailed = false;
    side.userData.glbSource = 'glb-shared';
    side.userData.heavyPlumeShared = true;
    return true;
  }

  var api = {
    DIMS: DIMS, CORE_IDS: CORE_IDS, VEHICLES: VEHICLES,
    HEAVY_PROVEN_FLOWN_KG: HEAVY_PROVEN_FLOWN_KG,
    isHeavyVehicle: isHeavyVehicle,
    plumePlan: plumePlan,
    liftWarning: liftWarning,
    reserveExplicitCurrent: reserveExplicitCurrent,
    reserveCorrectionDecision: reserveCorrectionDecision,
    followSelection: followSelection,
    coreLabel: coreLabel,
    padSitePositions: padSitePositions,
    SIDE_SEP229B: SIDE_SEP229B,
    sideCoreDriftM: sideCoreDriftM,
    sideCoreLateralOffsetM: sideCoreLateralOffsetM,
    sideCoreSeparationPose: sideCoreSeparationPose,
    collectResources: collectResources,
    residencyEstimate: residencyEstimate,
    cloneBoosterCore: cloneBoosterCore, walkStats98: walkStats98,
    mirrorTransforms: mirrorTransforms,
    LOD: LOD,
    classifyBoosterMesh: classifyBoosterMesh,
    lodPixels: lodPixels,
    lodShouldHide: lodShouldHide,
    noseConeGeometry: noseConeGeometry,
    buildNoseCone: buildNoseCone,
    buildStruts: buildStruts,
    buildLandingPad: buildLandingPad,
    buildDroneship: buildDroneship,
    sharePlumeAssets: sharePlumeAssets
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.UniverseHeavy = api;
})(typeof window !== 'undefined' ? window : globalThis);
