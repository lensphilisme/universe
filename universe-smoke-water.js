/*
 * universe-smoke-water.js — launch-pad smoke cloud + deluge water.
 *
 * Classic script, no dependencies beyond THREE (browser) — the pure
 * profile math needs nothing at all. In the browser it attaches
 * window.UniverseSmokeWater; in Node it sets module.exports (same
 * pattern as universe-flame.js), so the node suite can import it.
 *
 * WHY THIS EXISTS (user direction, 2026-12-09): smoke already existed
 * but was NOT linked to the simulation, and there was no deluge water
 * at all — only pure-math steam estimates (universe-fluid.js
 * delugeSteamRate, universe-env.js steamDelugeEstimate) with no visual.
 *
 * WHAT THE OLD SMOKE DID (app.js, legacy 24 sprites): a ring of
 * sprites whose radius grew at a fixed 9 m/s whenever smokeAmt > 0.03
 * and whose scale was 5 + r*1.1 — so the cloud topped out at ~30 m
 * radius and ~38 m puffs, its size never knew the thrust or the fire,
 * and it was hidden entirely (opacity forced to 0) whenever the
 * WebGPU/CPU fluid volume reported ready. A 70 m rocket makes a smoke
 * cloud far bigger than 30 m: at a real Falcon 9 liftoff the cloud
 * billows ~100 m across the pad within seconds.
 *
 * WHAT THIS DOES INSTEAD, same contract as the flame: every dimension
 * is a continuous function of the LIVE thrust state — throttle, engine
 * count, altitude — plus the live flame profile (length/width), via
 * the pure smokeProfile()/waterProfile() below. Nothing is scripted
 * to mission time; the mission clock only phases the billow.
 *   - SMOKE: a 48-puff cloud. Full thrust on 9 Merlins: ~100 m
 *     radius, ~50 m high, ~34 m puffs, dense (all puffs lit). The
 *     landing burn on 1 engine: ~38 m radius, ~18 m high, thin.
 *     Engines off: no smoke. The cloud's eased state rises fast
 *     (tau ~1.5 sim-s) and falls slowly (tau ~15-25 sim-s), so it
 *     grows as the thrust/fire grow and keeps billowing after
 *     liftoff, fading as the rocket leaves the pad.
 *   - WATER (pad deluge): a ring of arcing spray jets + a spreading
 *     pool on the deck. Full thrust: jets ~30 m high arcing ~42 m
 *     out, pool ~26 m across. Active only while the exhaust still
 *     impinges on the deck (rocket within ~80 m of the pad); the pool
 *     lingers and drains after liftoff. No water without thrust.
 *
 * 2026-12-09 REAL-REFERENCE REBUILD, v2 (brief
 * ~/workspace/universe-gpu/falcon-fire-reference.md): v1 proved the
 * cloud visible at the right order of magnitude, but it froze at
 * liftoff size and faded in ~18 s — the real cloud keeps growing to
 * 200-400 m across by T+30 s and lingers for minutes. v2:
 *   - GROWTH WITH AGE: the cloud now tracks its own age (sim
 *     seconds since ignition, accumulated by the updater) and keeps
 *     growing after liftoff — +2.8 m radius/s, capped at +110 m, and
 *     +1.6 m height/s, capped at +45 m — so at T+30 s it is
 *     ~196 m radius (~390 m across) and ~99 m high, the brief's
 *     scaled Titan IV / Shuttle range. The fall is now slow on
 *     purpose (radius tau 150 s, opacity tau 90 s): the cloud
 *     lingers and drifts for minutes, it does not vanish in 18 s.
 *   - DARK PUFF AT IGNITION: a brief kerosene-rich black puff —
 *     the inner puffs tint toward near-black with a factor that
 *     decays over ~2 s from ignition, then the white steam takes
 *     over.
 *   - ORANGE-PINK GLOW near the flame: puffs close to the pad and
 *     low in the cloud tint toward flame-lit orange-pink while the
 *     exhaust is still on the deck.
 *   - LANDING-ZONE DUST: the LZ cloud is now a separate dust mode
 *     (opts.dust / smokeProfile dust:true) — small (≤20 m radius),
 *     low, brownish-grey tones, small puffs, no growth, no dark
 *     puff — not the big white liftoff cloud.
 *   - Puffs stay 20-40 m cauliflower puffs at full thrust (~34 m).
 *
 * 2026-12-09 SHAPE REBUILD, v7 (user verdict: the video-texture
 * round proved the flame surface better but the smoke still flat
 * olive discs and the pad not engulfed): the puffs used the app's
 * soft dot — a smooth radial gradient — so every puff read as a
 * flat round disc and the terrain showed through the
 * semi-transparent sprite and tinted it olive/khaki. v7 gives the
 * puffs a CAULIFLOWER texture (overlapping lumpy blobs), raises
 * the opacity floor to 1.00 at full thrust, makes each puff
 * NON-ROUND (per-puff aspect 0.75-1.25), and raises the liftoff
 * cloud to 64 puffs (app.js) so the pad is a solid white mass, not
 * a field of discs. The dust cloud keeps the dot fallback in Node
 * and its small brownish-grey behaviour.
 * The deluge is unchanged: its jets (~30 m) and 80 m cutoff already
 * match the brief (spray columns T-2 to T+5, dying as the rocket
 * clears ~80 m).
 *
 * Real Falcon 9 / LC-39A reference numbers used (published figures):
 *   - Deluge water flow is of order 1,000+ kg/s at ignition; boiling
 *     1 kg of water from 20 C takes ~2.59 MJ (same enthalpy model as
 *     universe-fluid.js delugeSteamRate), so the steam rate reported
 *     here is the same energy balance, not a new invention.
 *   - Liftoff smoke/steam cloud: hundreds of metres across within
 *     ~10 s in real footage; the ~100 m radius here is the dense
 *     core at the pad, not the full drifted cloud.
 */

(function () {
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

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function num(v, d) { var n = Number(v); return Number.isFinite(n) ? n : d; }

/* Growth with age (reference brief §3): after ignition the ground
 * cloud keeps expanding and rising long after the rocket leaves —
 * it does not freeze at liftoff size. +2.8 m radius/s and +1.6 m
 * height/s, capped so the cloud tops out at ~+110 m radius and
 * ~+45 m height: ~196 m radius (~390 m across) and ~99 m high at
 * T+30 s, inside the brief's 200-400 m across / 50-100 m high range
 * scaled from Titan IV and Shuttle measurements. Pure, so the node
 * suite can pin it; updateSmokeCloud applies the same growth from
 * its own accumulated age. */
function cloudGrowthM(ageS) {
  var age = Math.max(0, Number(ageS) || 0);
  return { radius: Math.min(110, age * 2.8), height: Math.min(45, age * 1.6) };
}

/* Dark puff at ignition (reference brief §3): a brief black
 * kerosene-rich puff before the white steam dominates — "a flash of
 * orange light, a cloud of steam and black smoke". Factor 1 at
 * ignition, ~0.1 by 2 s, ~0.04 by 3 s. */
function darkFactorForAge(ageS) {
  return Math.exp(-Math.max(0, Number(ageS) || 0) / 0.9);
}

/* Channel-wise hex lerp, pure: blend `base` toward `overlay` by t
 * (0 = base, 1 = overlay). Used to tint smoke puffs dark at
 * ignition and orange-pink near the flame. */
function blendHex(base, overlay, t) {
  var k = Math.max(0, Math.min(1, Number(t) || 0));
  var r = Math.round(((base >> 16) & 255) + (((overlay >> 16) & 255) - ((base >> 16) & 255)) * k);
  var g = Math.round(((base >> 8) & 255) + (((overlay >> 8) & 255) - ((base >> 8) & 255)) * k);
  var b = Math.round((base & 255) + ((overlay & 255) - (base & 255)) * k);
  return ((r << 16) | (g << 8) | b) >>> 0;
}

/* ------------------------------------------------------------------ *
 * Pure smoke profile — no THREE, no DOM, fully testable in Node.
 *
 * Input:  { throttle: 0..1 (live, from the mission solver),
 *           engines:  number of engines burning (9 / 3 / 1),
 *           altitudeM: altitude above the pad in metres,
 *           flameLengthM, flameWidthM: live flame profile (0 if none),
 *           vapor: the lcVapor setting (0 off, 0.6 low, 1.5 high, 3 extreme),
 *           ageS: seconds since ignition (0 = just lit; drives the
 *             growth-with-age and the dark ignition puff),
 *           dust: true for the landing-zone dust cloud (small,
 *             brownish-grey, no growth) }
 * Output: dimensions in metres + render parameters. At throttle 0 the
 *         cloud is invisible (visible:false, all sizes 0).
 * ------------------------------------------------------------------ */
function smokeProfile(input) {
  var inp = input || {};
  var throttle = clamp01(num(inp.throttle, 0));
  var engines = Math.min(27, Math.max(0, Math.floor(num(inp.engines, 0)))); /* deep-local-98: Heavy 27 is the real max */
  var altitudeM = Math.max(0, num(inp.altitudeM, 0));
  var flameLengthM = Math.min(500, Math.max(0, num(inp.flameLengthM, 0)));
  var flameWidthM = Math.min(100, Math.max(0, num(inp.flameWidthM, 0)));
  var vapor = Math.min(3, num(inp.vapor, 1.5));
  var ageS = Math.max(0, num(inp.ageS, 0));
  var dust = !!inp.dust;
  var sunAltDeg = num(inp.sunAltDeg, 45); var sunFactor = Math.max(0, Math.min(1, (sunAltDeg + 6) / 24)); sunFactor = sunFactor*sunFactor*(3-2*sunFactor); /* batch133 sun tint */
  var off = {
    visible: false, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: 0, radiusM: 0, heightM: 0, puffScaleM: 0, opacity: 0,
    density: 0, expansionMps: 0, billow: 0, dust: dust,
    growthM: 0, darkFactor: 0, glowFactor: 0, sunFactor: sunFactor,
    windEastMps: num(inp.windEastMps, 0), windNorthMps: num(inp.windNorthMps, 0)
  };
  if (throttle <= 0.02 || engines <= 0 || !(vapor > 0)) return off;
  // Live thrust fraction: 9 engines at full throttle drive the cloud;
  // 1 engine at part throttle barely stirs it.
  var drive = Math.min(1.15, throttle * Math.sqrt(engines / 9)); /* batch35: Heavy 27 engines cannot make an unbounded cloud */
  // Exhaust-ground coupling: the plume only feeds the cloud while it
  // still hits the pad. The cloud itself keeps its footprint after
  // liftoff (radius/height have no altitude factor); only its
  // brightness fades with altitude, and the updater's slow fall eases
  // the whole state down as the rocket leaves.
  var ground = Math.exp(-altitudeM / 600);
  var vaporFactor = Math.min(1, 0.25 + 0.5 * vapor);
  if (dust) {
    // LANDING-ZONE DUST (reference brief §3): the landing burn kicks
    // up a dust/debris cloud at the pad — brownish-grey, low,
    // spreading outward, MUCH smaller than the liftoff ground cloud.
    // No growth with age, no dark ignition puff, almost no glow.
    return {
      visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
      drive: drive, dust: true,
      radiusM: 8 + 12 * drive,
      heightM: 3 + 7 * drive,
      puffScaleM: 6 + 8 * drive,
      opacity: (0.15 + 0.30 * drive) * vaporFactor * (0.3 + 0.7 * ground),
      density: 0.30 + 0.50 * drive,
      expansionMps: 3 + 8 * drive,
      billow: 0.10 + 0.30 * drive,
      growthM: 0, darkFactor: 0, glowFactor: 0.10 * drive * ground, sunFactor: sunFactor,
      windEastMps: num(inp.windEastMps, 0), windNorthMps: num(inp.windNorthMps, 0)
    };
  }
  var growth = cloudGrowthM(ageS);
  return {
    visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: drive, dust: false,
    // Bigger with thrust AND with the fire: the cloud is fed by the
    // plume, so a longer/wider flame makes a bigger cloud — and it
    // keeps growing with age after liftoff (see cloudGrowthM).
    radiusM: 20 + 55 * drive + 0.35 * flameLengthM * drive + growth.radius,
    heightM: 9 + 26 * drive + 0.18 * flameLengthM * drive + growth.height,
    // v6 (user verdict 2026-12-09: the pad is NOT engulfed — the
    // cloud was a thin pale haze the pad and trench showed through):
    // the puffs are bigger (38 m at full thrust, still inside the
    // 20-40 m cauliflower range) and the cloud is much denser
    // (opacity 0.90 at full thrust, was 0.67) so it reads as a dense
    // billowing cloud, not a haze. The updater's occlusion (depth
    // write + render order, below) does the rest of the wrapping.
    puffScaleM: 15 + 22 * drive + 0.12 * flameWidthM,
    // v7: the opacity floor is 0.45 (was 0.35), so full thrust is
    // 1.00 — the cloud must be a solid white mass that hides the
    // pad, not a veil the terrain shows through (the terrain
    // showing through is what tinted the old cloud olive/khaki).
    opacity: (0.45 + 0.55 * drive) * vaporFactor * (0.06 + 0.94 * ground), /* batch35: lingering cloud fades with altitude, not 30% floor forever */
    // Density is the fraction of puffs lit: a throttled engine makes a
    // thin cloud, full thrust lights every puff.
    density: 0.35 + 0.65 * drive,
    expansionMps: 5 + 22 * drive,
    billow: 0.1 + 0.5 * drive,
    growthM: growth.radius,
    // Dark at ignition, fading over ~2 s; orange-pink glow near the
    // flame while the exhaust is still on the deck.
    darkFactor: darkFactorForAge(ageS),
    glowFactor: drive * ground, sunFactor: sunFactor,
    windEastMps: num(inp.windEastMps, 0), windNorthMps: num(inp.windNorthMps, 0)
  };
}

/* ------------------------------------------------------------------ *
 * Pure deluge-water profile — same input shape as smokeProfile.
 *
 * The deluge only exists while the exhaust impinges on the deck:
 * padFactor falls to 0 once the rocket is ~80 m above the pad. The
 * pool target keeps a fraction of its size past that point and fades
 * with altitude, so it lingers and drains after liftoff instead of
 * vanishing in one frame; the updater's slow fall does the rest.
 * steamKgS is the delugeSteamRate energy balance (boiling 1 kg from
 * 20 C takes 2.59 MJ; heat to the water is a fraction of the exhaust
 * kinetic power, 0.5*mdot*ve^2, with mdot ~ thrust/ve).
 * ------------------------------------------------------------------ */
function waterProfile(input) {
  var inp = input || {};
  var throttle = clamp01(num(inp.throttle, 0));
  var engines = Math.min(27, Math.max(0, Math.floor(num(inp.engines, 0))));
  var altitudeM = Math.max(0, num(inp.altitudeM, 0));
  var flameLengthM = Math.min(500, Math.max(0, num(inp.flameLengthM, 0)));
  var off = {
    visible: false, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: 0, padFactor: 0, jetHeightM: 0, jetRadiusM: 0, jetOpacity: 0,
    jetSpeed: 0, poolRadiusM: 0, poolOpacity: 0, steamKgS: 0, waterFlowKgS: 0
  };
  if (throttle <= 0.02 || engines <= 0) return off;
  var drive = throttle * Math.sqrt(engines / 9);
  var pad = clamp01(1 - altitudeM / 80);
  if (pad <= 0) return off;
  // Exhaust kinetic power ~ 0.5 * mdot * ve^2, mdot ~ thrust/ve:
  // 9 Merlins at full thrust ~ 7.6 MN, ve ~ 2800 m/s sea level.
  var thrustN = engines * throttle * 845e3; /* actual total thrust: Heavy 27 engines = 22.8 MN, not sqrt-scaled drive */
  var ve = 2800;
  var exhaustPowerW = 0.5 * (thrustN / ve) * ve * ve;
  var heatToWaterW = 0.1 * exhaustPowerW;
  var steamKgS = heatToWaterW / 2.59e6;
  var waterFlowKgS = 1600 * (engines * throttle / 9);
  steamKgS = Math.min(waterFlowKgS, steamKgS);
  var drain = Math.exp(-altitudeM / 1500);
  return {
    visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
    drive: drive, padFactor: pad,
    jetHeightM: (6 + 24 * drive) * pad,
    jetRadiusM: (10 + 32 * drive) * pad,
    jetOpacity: (0.40 + 0.45 * drive) * pad,
    jetSpeed: 0.5 + 1.6 * drive,
    poolRadiusM: (11 + 15 * drive) * (0.45 + 0.55 * pad) * (0.4 + 0.6 * drain),
    poolOpacity: (0.25 + 0.45 * drive) * (0.35 + 0.65 * pad) * (0.4 + 0.6 * drain),
    steamKgS: steamKgS * pad,
    waterFlowKgS: waterFlowKgS
  };
}

/* Eased approach: fast toward a growing target, slow toward a shrinking
 * one, in SIM seconds (the mission clock) — under SwiftShader a frame
 * is 0.1 s of wall time but up to 100 sim-seconds, so wall dt would
 * never converge the cloud inside a short liftoff window. */
function easeToward(current, target, simDt, tauRise, tauFall) {
  /* deep-local-98: NaN target/tau poisoned the eased state forever */
  if (!Number.isFinite(target)) return Number.isFinite(current) ? current : 0;
  if (!Number.isFinite(current)) return target;
  if (!(simDt > 0) || !Number.isFinite(simDt)) return current;
  var tau = target > current ? tauRise : tauFall;
  if (!(tau > 0) || !Number.isFinite(tau)) return target;
  var k = 1 - Math.exp(-simDt / tau);
  return current + (target - current) * k;
}

function zeroSmokeState() {
  return { radius: 0, height: 0, puff: 0, opacity: 0, density: 0, expansion: 0, billow: 0, ageS: 0 };
}
function zeroWaterState() {
  return { jetHeight: 0, jetRadius: 0, jetOpacity: 0, jetSpeed: 0, poolRadius: 0, poolOpacity: 0 };
}

/* Streak texture for the spray jets: a vertical bar, opaque in the
 * middle and fading to the sides and at both ends — falling water
 * reads as a streak, not a ball. The soft dot the smoke uses would
 * make a jet indistinguishable from a smoke puff in a still. Cached
 * like the flame's glow texture; falls back to the dot texture where
 * there is no document (Node tests). */
var streakTexCache = null;
function streakTexture(T) {
  if (typeof document === 'undefined' || !T || !T.CanvasTexture) return null;
  if (streakTexCache) return streakTexCache;
  var c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  var g = c.getContext('2d');
  var img = g.createImageData(64, 128);
  for (var y = 0; y < 128; y++) {
    // Rounded ends: opaque mid-bar, fading to nothing top and bottom.
    var v = Math.pow(Math.sin(Math.PI * (y + 0.5) / 128), 0.7);
    for (var x = 0; x < 64; x++) {
      // Hard-ish core with soft sides: a jet has an edge, a puff does not.
      var u = Math.abs(x - 31.5) / 31.5;
      var a = Math.max(0, 1 - u * u) * v;
      var i = (y * 64 + x) * 4;
      img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * a);
    }
  }
  g.putImageData(img, 0, 0);
  streakTexCache = new T.CanvasTexture(c);
  return streakTexCache;
}

/* Cauliflower texture for the smoke puffs (v7 — the pad is NOT
 * engulfed and the cloud reads as flat olive discs): the old puffs
 * used the app's soft dot, a smooth radial gradient, so every puff
 * read as a flat round disc and the green/brown terrain showed
 * through the semi-transparent sprite and tinted it olive. This
 * texture is a lumpy cloud: a soft round base falloff (no hard
 * square edge) plus ~11 overlapping blobs with bright cores and
 * grey-blue shaded edges, so each puff reads as a cauliflower
 * lobe, not a disc. Deterministic pseudo-random, so the texture is
 * stable across loads. Cached like the streak texture; falls back
 * to the dot texture where there is no document (Node tests). */
var cauliflowerTexCache = null;
function cauliflowerTexture(T) {
  if (typeof document === 'undefined' || !T || !T.CanvasTexture) return null;
  if (cauliflowerTexCache) return cauliflowerTexCache;
  var c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  var g = c.getContext('2d');
  var s = 1234567;
  function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
  var base = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  base.addColorStop(0, 'rgba(255,255,255,0.55)');
  base.addColorStop(0.7, 'rgba(255,255,255,0.28)');
  base.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (var i = 0; i < 11; i++) {
    var a = rnd() * Math.PI * 2;
    var r = rnd() * 62;
    var bx = 128 + Math.cos(a) * r, by = 128 + Math.sin(a) * r;
    var br = 34 + rnd() * 42;
    var grad = g.createRadialGradient(bx, by, 0, bx, by, br);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.55, 'rgba(238,242,246,0.55)');
    grad.addColorStop(0.85, 'rgba(210,218,226,0.28)');
    grad.addColorStop(1, 'rgba(210,218,226,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
  }
  cauliflowerTexCache = new T.CanvasTexture(c);
  return cauliflowerTexCache;
}

/* ------------------------------------------------------------------ *
 * THREE smoke cloud. A group of sprite puffs around the pad, each with
 * a seeded angle / radius fraction / size / height / threshold so the
 * cloud is a billowing disc, not a ring: inner puffs sit low and small,
 * outer puffs ride high and large. `dotTex` is the app's soft-dot
 * sprite texture. The group is positioned at the pad (or LZ) by the
 * updater, from the live origin each frame, so an imported pad deck
 * that re-seats the site carries the cloud with it.
 * ------------------------------------------------------------------ */
// Billboards share one plane and one RGBA instance stream. Sort the live
// puffs in camera space before drawing so alpha composition stays stable.
function cloudBatch(T,group,map,count){
  if(!T.InstancedMesh||!T.InstancedBufferAttribute||!T.PlaneGeometry)return null;
  const geometry=new T.PlaneGeometry(1,1);
  const colors=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute('color',colors);
  const material=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.015});
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=10; /* above flame renderOrder 9: smoke wraps/occludes lower flame */
  mesh.name='Instanced exhaust cloud';group.add(mesh);
  const matrix=new T.Matrix4(),view=new T.Matrix4(),rotation=new T.Quaternion(),spinQ=new T.Quaternion(),zAxis=new T.Vector3(0,0,1),active=[],flipScale=new T.Vector3(); /* batch146 */
  return function sync(camera){
    if(!camera){mesh.count=0;return;}
    updateMatrixWorld98(camera);updateWorldMatrix98(group,true,false);
    view.multiplyMatrices(camera.matrixWorldInverse,group.matrixWorld);
    rotation.setFromRotationMatrix(matrix.extractRotation(view)).invert();
    active.length=0;
    const e=view.elements;
    for(const puff of group.userData.puffs){
      if(!puff.visible)continue;
      const p=puff.position;
      puff.userData.depth=e[2]*p.x+e[6]*p.y+e[10]*p.z;
      active.push(puff);
    }
    active.sort((a,b)=>a.userData.depth-b.userData.depth);
    mesh.count=active.length;
    for(let i=0;i<active.length;i++){
      const puff=active[i],color=puff.material.color;
      /*batch43 per-puff tumble*/ spinQ.setFromAxisAngle(zAxis,puff.userData.rot||0);flipScale.copy(puff.scale);if(puff.userData.flip)flipScale.x*=-1;matrix.compose(puff.position,spinQ.premultiply(rotation),flipScale);
      mesh.setMatrixAt(i,matrix);
      colors.setXYZW(i,color.r,color.g,color.b,puff.material.opacity);
    }
    mesh.instanceMatrix.needsUpdate=true;colors.needsUpdate=true;
  };
}

function createSmokeCloud(T, dotTex, opts) {
  var o = opts || {};
  var count = Math.min(512, Math.max(8, Math.floor(num(o.count, 48)))); /* deep-local-98 unbounded sprites */
  var dust = !!o.dust;
  var group = new T.Group();
  group.name = dust ? 'smoke cloud dust' : 'smoke cloud';
  group.userData.isSmokeCloud = true;
  group.userData.dust = dust;
  group.userData.puffs = [];
  group.userData.state = zeroSmokeState();
  // v7: the puffs use the cauliflower texture (lumpy cloud lobes),
  // not the app's soft dot (a smooth disc) — the dot is what made
  // the cloud read as flat olive discs with terrain showing
  // through. Falls back to dotTex where there is no document.
  var puffTex = cauliflowerTexture(T) || dotTex;
  group.userData.puffTexture = puffTex;
  const batch=o.camera?cloudBatch(T,group,puffTex,count):null;
  if(batch)group.userData.syncBillboards=()=>batch(o.camera);
  // White steam / grey exhaust vapour for the liftoff cloud; brownish-
  // grey dust for the landing-zone cloud (reference brief §3).
  var tones = dust ? [0x8a7a68, 0x9c8a76, 0x6f6255] : [0xdde3e8, 0xc9d2da, 0xe8edf2];
  for (var i = 0; i < count; i++) {
    var seed = (i * 2654435761) % 2147483648 / 2147483648; // deterministic
    var seed2 = ((i + 13) * 40503) % 1000 / 1000;
    var tone = tones[i % tones.length];
    var mat = new T.SpriteMaterial({
      map: puffTex, color: tone,
      transparent: true, opacity: 0,
      // Soft smoke must blend over the flame without a rectangular depth occluder.
      // Historical v6 design:
      // the old puffs had depthWrite:false and the additive flame
      // rendered over them, so the flame shone through any smoke and
      // stayed fully visible and clean. The puffs now WRITE DEPTH
      // (alphaTest discards the wispy quad edge so no card shows) and
      // render AFTER the flame (renderOrder 10 > flame 9), so smoke in front of the flame blends over it and hides
      // it — the lower flame is half-wrapped in cloud at T+7, as the
      // reference shows, instead of shining through a thin haze.
      depthWrite: false, alphaTest: 0.015
    });
    // Keep the colour as a real Color object (not a bare hex) so the
    // updater can tint puffs dark at ignition / orange-pink near the
    // flame with setHex. THREE already converts the hex; the fake
    // THREE in the node suite does not, so force it here.
    mat.color = new T.Color(tone);
    var s = new T.Sprite(mat);
    s.name = dust ? 'smoke cloud dust puff' : 'smoke cloud puff';
    s.visible=false;
    s.frustumCulled = false;
    // Render after the flame (renderOrder 10 > flame 9) so cloud blends
    // over the flame and wraps it; see the material comment above.
    s.renderOrder = 10; /* above flame renderOrder 9 */
    s.userData = {
      a: seed * Math.PI * 2,
      // v6: uniform by radius, not area-weighted — more puffs near
      // the centre, where the flame is, so the cloud wraps the lower
      // flame instead of leaving a clear hole around it.
      f: i===0?0.04:0.04 + 0.96 * Math.sqrt(((i + .5) * .61803398875)%1),
      size: 0.7 + 0.7 * seed2,
      h: 0.15 + 0.85 * seed,
      threshold: seed2, // lit when profile density exceeds this
      spin: (seed - 0.5) * 0.25,
      phase: seed * Math.PI * 2, flip: seed > 0.5, /* batch146 */
      // v7: non-round aspect (0.75-1.25) so the puffs are elliptical
      // lumps, not perfect circles — a round sprite always reads as
      // a disc, however lumpy its texture is.
      asp: 0.75 + 0.5 * seed2,
      baseHex: tone // un-tinted colour; the updater blends from this
    };
    if(!batch)group.add(s);
    group.userData.puffs.push(s);
  }
  group.visible = false;
  return group;
}

/* Apply a live profile to a smoke cloud. `time` is the mission clock
 * (st.t) so the billow is deterministic per snapshot; `simDt` is the
 * mission seconds that passed this frame. Returns the eased state.
 *
 * AGE AND LINGER (v2): the cloud tracks its own age in sim-seconds
 * since ignition and keeps GROWING with it (cloudGrowthM) even after
 * the profile target stops rising — the real cloud keeps expanding
 * and rising for minutes after the rocket leaves. The fall taus are
 * slow on purpose (radius 150 s, opacity 90 s): the cloud lingers
 * and drifts, it does not vanish 18 s after liftoff. Age resets
 * only once the cloud has fully decayed (or smokeCold is called),
 * so a fresh launch starts from zero. Dust clouds never grow. */
function updateSmokeCloud(cloud, profile, time, simDt, origin) {
  if (!cloud || !cloud.userData || !cloud.userData.isSmokeCloud) return null;
  var st = cloud.userData.state;
  var t = num(time, 0);
  var dt = Math.min(86400, Math.max(0, num(simDt, 0)));
  var p = profile || smokeProfile({ throttle: 0, engines: 0 });
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) && Number.isFinite(origin.z)) {
    /* Wind advection: cloud drifts downwind over its linger, partially
     * coupled (0.6). batch102: cap is 800 m of displacement, not
     * 800 s of drift multiplied by wind speed (kilometres at storm
     * wind). Tangent frame: x east, z south. */
    var driftS = 0.6 * st.ageS;
    var dx = num(p.windEastMps, 0) * driftS, dz = -num(p.windNorthMps, 0) * driftS;
    var driftM = Math.hypot(dx, dz);
    if (driftM > 800) { dx *= 800 / driftM; dz *= 800 / driftM; }
    cloud.position.set(origin.x + dx, origin.y, origin.z + dz);
  }
  var wasAlive = st.opacity > 0.01 || st.radius > 1;
  if (p.visible || wasAlive) st.ageS += dt; else st.ageS = 0;
  var growth = p.dust ? { radius: 0, height: 0 } : cloudGrowthM(st.ageS);
  // While thrust feeds the cloud it grows with age; once the profile
  // is off, the whole cloud eases down slowly (radius tau 150 s) so
  // it lingers at near-full size for minutes while fading — and
  // eventually decays to nothing, which is what lets ageS reset for
  // the next launch. (Easing toward the growth cap while off would
  // pin the radius at ~110 m forever and the dark ignition puff
  // would never show again.)
  var radiusTarget = p.visible ? p.radiusM + growth.radius : 0;
  var heightTarget = p.visible ? p.heightM + growth.height : 0;
  var puffTarget = p.visible ? p.puffScaleM : 0;
  st.radius = easeToward(st.radius, radiusTarget, dt, 1.5, 150);
  st.height = easeToward(st.height, heightTarget, dt, 1.5, 150);
  st.puff = easeToward(st.puff, puffTarget, dt, 1.5, 150);
  st.opacity = easeToward(st.opacity, p.opacity, dt, 0.8, 90);
  st.density = easeToward(st.density, p.density, dt, 1.0, 90);
  st.expansion = easeToward(st.expansion, p.expansionMps, dt, 1.0, 60);
  st.billow = easeToward(st.billow, p.billow, dt, 1.0, 60);
  var puffs = cloud.userData.puffs;
  var alive = st.opacity > 0.01 && st.radius > 1;
  cloud.visible = alive;
  const strideRaw=globalThis.UniverseRuntime?.effects()?.smokeStride;
  const stride=Number.isInteger(strideRaw)&&strideRaw>=1?Math.min(16,strideRaw):1; /* deep-local-98 */
  // Tint: brief dark puff at ignition (inner puffs, first ~2 s),
  // orange-pink glow near the flame while the exhaust is on the
  // deck (inner, low puffs). Dust clouds get neither.
  var dark = p.dust ? 0 : darkFactorForAge(st.ageS);
  var glowF = p.dust ? 0 : (p.glowFactor || 0);
  for (var i = 0; i < puffs.length; i++) {
    var s = puffs[i];
    var u = s.userData;
    s.visible=alive&&i%stride===0&&u.threshold<=st.density;
    if (!s.visible) { s.material.opacity = 0; continue; }
    // Billow: the disc breathes — each puff's radius pulses with the
    // live expansion speed, phased per puff so the edge never moves
    // as one ring.
    var pulse = 1 + st.billow * 0.14 * Math.sin(t * (0.4 + st.expansion * 0.03) + u.phase);
    /* batch108 advection */
    var ph = u.f + st.ageS * st.expansion / Math.max(st.radius, 20);
    ph = ph - Math.floor(ph);
    var r = ph * st.radius * pulse;
    var ang = u.a + u.spin * t * 0.1;
    u.rot = u.phase + u.spin * t * 0.6; if(s.material)s.material.rotation=u.rot;
    // v6: inner puffs ride HIGHER (0.70 floor, was 0.55) so the cloud
    // wraps the lower flame instead of sitting flat under it, and
    // are BIGGER (0.85 floor, was 0.60) so the centre is dense.
    s.position.set(Math.cos(ang) * r, 1.2 + u.h * st.height * (0.45 + 0.55 * ph) +
      Math.sin(t * 0.9 + u.phase) * 0.8 * st.billow, Math.sin(ang) * r);
    // v7: non-round scale (per-puff aspect) so the puffs are
    // elliptical lumps, not perfect circles; and a denser per-puff
    // floor (0.72, was 0.60) with a smaller inner falloff (0.08,
    // was 0.15) so the centre stays opaque and the pad is engulfed,
    // not veiled.
    var pw = Math.max(0.1, st.puff * u.size * (0.55 + 0.8 * ph) * /* batch119 puffs grow as they travel out */
      (0.9 + 0.2 * Math.sin(t * 0.7 + u.phase)));
    pw*=1+.09*(stride-1);
    s.scale.set(pw, Math.max(0.1, pw * u.asp), 1);
    s.material.opacity = Math.min(1, st.opacity * (1+.13*(stride-1)) * (0.73 + 0.22 * u.size) * Math.pow(Math.sin(Math.PI * ph), 0.35)); /* batch119 unclamped: recycle pop gone */
    if (s.material.color && typeof s.material.color.setHex === 'function') {
      var hex = u.baseHex;
      if (dark > 0.01) hex = blendHex(hex, 0x241c17, dark * (1 - ph) * 0.85);
      if (glowF > 0.01) hex = blendHex(hex, 0xff9a70, glowF * (1 - ph) * (1 - u.h) * 0.5);
      var _sun = p.sunFactor == null ? 1 : p.sunFactor; if (_sun < 0.99) hex = blendHex(hex, 0x2a3444, (1 - _sun) * 0.75); /* batch133 night smoke */
      s.material.color.setHex(hex);
    }
  }
  if(alive)cloud.userData.syncBillboards?.();
  return { visible: alive, radiusM: st.radius, heightM: st.height,
    puffScaleM: st.puff, opacity: st.opacity, density: st.density,
    ageS: st.ageS, growthM: growth.radius };
}

/* Engines off (reset / cutoff): hide the cloud, zero its eased state. */
function smokeCold(cloud) {
  if (!cloud || !cloud.userData || !cloud.userData.isSmokeCloud) return;
  cloud.userData.state = zeroSmokeState();
  cloud.visible = false;
  var puffs = cloud.userData.puffs || [];
  for (var i = 0; i < puffs.length; i++) puffs[i].material.opacity = 0;
}

/* ------------------------------------------------------------------ *
 * THREE deluge. A ring of arcing spray jets around the mount + a
 * spreading pool disc on the deck. Each jet cycles: it bursts from
 * the ring, arcs outward and up, and falls — phased per jet so the
 * spray never pulses as one ring. The pool is a flat disc (+ a
 * brighter rim ring) that grows with thrust and drains after liftoff.
 * ------------------------------------------------------------------ */
function createDeluge(T, dotTex, opts) {
  var o = opts || {};
  var jets = Math.min(256, Math.max(6, Math.floor(num(o.jets, 20))));
  var group = new T.Group();
  group.name = 'deluge water';
  group.userData.isDeluge = true;
  group.userData.jets = [];
  group.userData.state = zeroWaterState();
  var jetTex = streakTexture(T) || dotTex;
  group.userData.jetTexture = jetTex;
  for (var i = 0; i < jets; i++) {
    var seed = (i * 2654435761) % 2147483648 / 2147483648;
    var seed2 = ((i + 7) * 40503) % 1000 / 1000;
    var mat = new T.SpriteMaterial({
      map: jetTex, color: 0xa8d8ff,
      transparent: true, opacity: 0, depthWrite: false
    });
    var s = new T.Sprite(mat);
    s.name = 'deluge water jet';
    s.frustumCulled = false;
    s.userData = {
      a: (i / jets) * Math.PI * 2,
      ring: 9 + 6 * seed, // spray ring radius around the mount
      size: 0.7 + 0.6 * seed2,
      phase: seed * Math.PI * 2
    };
    group.add(s);
    group.userData.jets.push(s);
  }
  var poolMat = new T.MeshBasicMaterial({
    color: 0x8fb8d8, transparent: true, opacity: 0, depthWrite: false
  });
  var pool = new T.Mesh(new T.CircleGeometry(1, 40), poolMat);
  pool.name = 'deluge water pool';
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.55;
  pool.frustumCulled = false;
  group.add(pool);
  var rimMat = new T.MeshBasicMaterial({
    color: 0xd6ecff, transparent: true, opacity: 0, depthWrite: false
  });
  var rim = new T.Mesh(new T.RingGeometry(0.82, 1.0, 40), rimMat);
  rim.name = 'deluge water pool rim';
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.56;
  rim.frustumCulled = false;
  group.add(rim);
  group.userData.pool = pool;
  group.userData.rim = rim;
  group.visible = false;
  return group;
}

/* Apply a live profile to the deluge. Same clock convention as the
 * smoke updater: `time` is the mission clock, `simDt` the mission
 * seconds this frame. Returns the eased state. */
function updateDeluge(deluge, profile, time, simDt, origin) {
  if (!deluge || !deluge.userData || !deluge.userData.isDeluge) return null;
  var st = deluge.userData.state;
  var t = num(time, 0);
  var dt = Math.min(86400, Math.max(0, num(simDt, 0)));
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) && Number.isFinite(origin.z)) deluge.position.set(origin.x, origin.y, origin.z);
  var p = profile || waterProfile({ throttle: 0, engines: 0 });
  // Jets die fast once the rocket leaves the deck; the pool drains
  // slowly, like real standing water.
  st.jetHeight = easeToward(st.jetHeight, p.jetHeightM, dt, 0.8, 3);
  st.jetRadius = easeToward(st.jetRadius, p.jetRadiusM, dt, 0.8, 3);
  st.jetOpacity = easeToward(st.jetOpacity, p.jetOpacity, dt, 0.8, 3);
  st.jetSpeed = easeToward(st.jetSpeed, p.jetSpeed, dt, 0.8, 3);
  st.poolRadius = easeToward(st.poolRadius, p.poolRadiusM, dt, 1.5, 25);
  st.poolOpacity = easeToward(st.poolOpacity, p.poolOpacity, dt, 1.5, 25);
  var jets = deluge.userData.jets;
  var strideRaw=globalThis.UniverseRuntime?.effects()?.waterStride;
  var stride=Number.isInteger(strideRaw)&&strideRaw>=1?Math.min(16,strideRaw):1;
  var jetsAlive = st.jetHeight > 1.5 && st.jetOpacity > 0.02;
  for (var i = 0; i < jets.length; i++) {
    var s = jets[i];
    var u = s.userData;
    s.visible=jetsAlive&&i%stride===0;
    if (!s.visible) { s.material.opacity = 0; continue; }
    // One arc per jet per cycle: burst out from the ring, rise, fall.
    var cyc = (t * st.jetSpeed * 0.35 + u.phase / (Math.PI * 2)) % 1;
    var r = u.ring + cyc * st.jetRadius;
    var h = 0.6 + st.jetHeight * Math.sin(cyc * Math.PI) * (0.7 + 0.3 * u.size);
    s.position.set(Math.cos(u.a) * r, h, Math.sin(u.a) * r);
    /* Spray reads as falling water, not smoke: the sprite is a
     * vertical streak (tall, narrow), blue-white, brightest just
     * after the burst and fading as it falls. A round soft blob
     * would be indistinguishable from a smoke puff in a still. */
    var w = Math.max(0.1, (3 + cyc * st.jetRadius * 0.28) * u.size);
    s.scale.set(w, w * 1.8, 1);
    s.material.opacity = st.jetOpacity * (1 - 0.55 * cyc);
  }
  var pool = deluge.userData.pool;
  var rim = deluge.userData.rim;
  var poolAlive = st.poolRadius > 1.5 && st.poolOpacity > 0.02;
  if (pool) {
    pool.scale.set(Math.max(0.1, st.poolRadius), Math.max(0.1, st.poolRadius), 1);
    pool.visible=poolAlive;
    pool.material.opacity = poolAlive ? st.poolOpacity : 0;
  }
  if (rim) {
    rim.scale.set(Math.max(0.1, st.poolRadius * 0.98), Math.max(0.1, st.poolRadius * 0.98), 1);
    rim.visible=poolAlive;
    rim.material.opacity = poolAlive ? st.poolOpacity * 0.7 : 0;
  }
  deluge.visible = jetsAlive || poolAlive;
  return { visible: deluge.visible, jetHeightM: st.jetHeight,
    jetRadiusM: st.jetRadius, jetOpacity: st.jetOpacity,
    poolRadiusM: st.poolRadius, poolOpacity: st.poolOpacity,
    steamKgS: p.steamKgS, waterFlowKgS: p.waterFlowKgS };
}

function delugeCold(deluge) {
  if (!deluge || !deluge.userData || !deluge.userData.isDeluge) return;
  deluge.userData.state = zeroWaterState();
  deluge.visible = false;
  var jets = deluge.userData.jets || [];
  for (var i = 0; i < jets.length; i++) jets[i].material.opacity = 0;
  if (deluge.userData.pool) deluge.userData.pool.material.opacity = 0;
  if (deluge.userData.rim) deluge.userData.rim.material.opacity = 0;
}

var api = {
  smokeProfile: smokeProfile,
  waterProfile: waterProfile,
  cloudGrowthM: cloudGrowthM,
  darkFactorForAge: darkFactorForAge,
  blendHex: blendHex,
  createSmokeCloud: createSmokeCloud,
  updateSmokeCloud: updateSmokeCloud,
  smokeCold: smokeCold,
  createDeluge: createDeluge,
  updateDeluge: updateDeluge,
  delugeCold: delugeCold,
  walkStats98: walkStats98
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.UniverseSmokeWater = api;
})();
