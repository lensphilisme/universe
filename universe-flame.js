/*
 * universe-flame.js — Falcon 9 engine fire / exhaust plume.
 *
 * Classic script, no dependencies beyond THREE (browser) — the pure
 * profile math needs nothing at all. In the browser it attaches
 * window.UniverseFlame; in Node it sets module.exports (same pattern as
 * universe-falcon.js), so the node suite can import it.
 *
 * WHY THIS EXISTS (user verdict, 2026-12-09): the old flame was ONE flat
 * billboard sprite (5 m wide, ~21 m long) hung behind the engine bells.
 * Seen from the ground the bells split it into separate vertical streaks
 * — the "four-plume X/starburst" the user saw at ignition and on the
 * landing burn — and at 21 m it was ~0.3 rocket lengths, a small sample,
 * not a Falcon 9 exhaust. The user is the final judge; the old audit's
 * "state-driven flame" claim did not survive that.
 *
 * WHAT THIS DOES INSTEAD: a real 3D plume, one single column, built from
 * turbulent shader cones (bright white-yellow core, orange outer plume,
 * Mach-diamond bands, flickering ragged tip) plus a base glow. Every
 * dimension is a continuous function of the LIVE thrust state from the
 * physics engine — throttle, engine count and altitude — via the pure
 * flameProfile() below. Full thrust on 9 Merlins gives a ~105 m
 * luminous trail with a ~50 m bright core (longer than the 70 m
 * rocket); the landing burn on 1 centre engine gives a single narrow
 * ~46 m column with a ~41 m core; engines off gives no flame at all.
 * All sizes are anchored on the real-reference brief
 * (~/workspace/universe-gpu/falcon-fire-reference.md): bright core
 * 40-70 m at full thrust, 30-46 m visible plume on 1 engine, Mach
 * diamonds 4.7 m apart.
 *
 * 2026-12-09 REAL-FIRE REBUILD, v4: v3 proved the diamonds (banding
 * now legible) but thinned the column into a wispy blowtorch — the
 * alpha mottle and dark brightness floor starved the plume's body.
 * v4 keeps the strong displacement and aligned knots and restores the
 * body: shallow alpha mottle, higher brightness floor, sheath back
 * up. A full-thrust plume must be FAT and opaque at the nozzle,
 * ragged only toward the tip.
 *   - the VERTEX shader displaces the cone wall radially (fbm noise,
 *     amplitude growing toward the tip, scaled by live throttle) and
 *     bends/sways the whole column toward the tip — the outline moves;
 *   - the FRAGMENT shader runs 3-octave fbm flowing DOWN the plume at
 *     a speed set by live throttle, with SHARP Mach-diamond knots
 *     (narrow bright peaks, dark gaps between them) strongest in the
 *     core, a white-hot nozzle zone, and a ragged tip torn by noise;
 *   - a third, wider, slower, more transparent SHEATH cone wraps the
 *     plume as its billowing outer envelope;
 *   - length/width wobble is now ±10-15% at full thrust, two
 *     incommensurate modes, so the flame never repeats a canned loop.
 * Nothing here is scripted to mission time: every parameter is a
 * continuous function of the live thrust state (throttle, engines,
 * altitude) and the mission clock only phases the noise.
 *
 * 2026-12-09 REAL-REFERENCE REBUILD, v5 (brief
 * ~/workspace/universe-gpu/falcon-fire-reference.md): v2.1 proved the
 * flame visible, but it is still a straight smooth orange column —
 * the bright core was only ~25 m (target 40-70 m), the landing burn
 * ~25 m total (target 30-46 m visible), and the diamonds were soft
 * bands. v5 re-anchors every number on the reference:
 *   - BRIGHT CORE is now the primary length: 40-70 m at full thrust
 *     on 9 engines (50 m), 30-46 m on 1 engine (41 m), lengthening
 *     as the air thins; the TOTAL luminous trail is the core times a
 *     tail factor (~2.1x on 9 engines, ~1.1x on 1) — ~105 m at
 *     liftoff, ~46 m on the landing burn;
 *   - WIDTH is now the tip DIAMETER: ~10 m at full thrust (4-6 m at
 *     the nozzles, 10-15 m at the end of the bright core), ~3.3 m on
 *     1 engine (2-4 m target); the cone scales are radius = diameter
 *     / 2, so the geometry radii changed to match;
 *   - MACH DIAMONDS are counted from the measured 4.7 m spacing:
 *     knots = round(coreLength / 4.7) = 11 at full thrust, 9 on one
 *     engine; the outer plume gets round(length / 4.7) = 22 so its
 *     spacing is also 4.7 m; the shader peaks are sharpened (pow 9)
 *     and flicker/shift with the flow — crisp white-yellow nodes,
 *     dark gas between them;
 *   - TORN EDGES are stronger: turbulence amplitude 0.80 at full
 *     thrust (was 0.57), bigger vertex displacement, stronger
 *     standing shock wave, deeper fragment mottle — the silhouette
 *     itself must read ragged at close-up distance;
 *   - OCTAWEB RING: at ignition of a 9-engine burn, 8 bright nodes
 *     in a ring at the nozzle plane, fading over the first 1.5 s
 *     before the exhausts merge into one column (observed in the
 *     SpaceX slow-mo reference, V1). Ignition is detected from the
 *     visible transition, so it stays driven by live thrust, not
 *     scripted to mission time.
 * The one number v5 does NOT change: the plume stays a function of
 * live thrust / engines / altitude only.
 *
 * 2026-12-09 SHAPE REBUILD, v7 (user verdict: the video-texture
 * round proved the SURFACE better but the SILHOUETTE still a
 * straight column, the smoke still flat olive discs, the pad not
 * engulfed, and the landing-burn bright core back to ~10 m): a
 * different skin on the same cone cannot fix the shape, so v7 works
 * the GEOMETRY and the SMOKE, not another texture:
 *   - TORN SILHOUETTE: the vertex lobes are much stronger (third
 *     lobe scale, bigger amplitudes, wider radius clamp) and two
 *     TONGUE cones — offset side lobes with their own seeds that
 *     wander laterally with the flicker — break the symmetric tube,
 *     plus a noise-driven SILHOUETTE TEAR in the fragment shader
 *     that cuts the rim in and out so the outline reads as torn gas;
 *   - BRIGHT CORE AT PARTIAL THROTTLE: the video brightness floor
 *     is 0.6 (was 0.4) and the fragment brightness floors are raised
 *     (0.62, was 0.45), so the valleys between the Mach-diamond
 *     knots stay bright and a ~0.55-throttle landing burn still
 *     reads as a continuous 30-46 m bright core, not a string of
 *     bright beads. The knot PEAKS are unchanged, so the diamonds
 *     stay crisp.
 * The smoke rebuild (cauliflower texture, denser puffs, non-round
 * puffs) lives in universe-smoke-water.js; the TLE banner fix lives
 * in style.css (hidden while launching).
 *
 * 2026-12-12 ENGINE-PLUMES REBUILD, v8 (owner direction: "after
 * liftoff the fire should be the one come from 9 engines and on
 * engine on second stage only the straight one, no need for the
 * huge large that widen all long — just use the one straight from
 * exactly the engines as long as it animates"): the merged
 * widening column volume (60 m long, ~20 m wide) is retired. Each
 * lit Merlin now carries its own straight raymarched plume the
 * full luminous length (~58 m at full thrust, ~2.2 m wide near the
 * 0.92 m nozzle exit), second stage the single straight MVac
 * plume, landing burn the centre engine alone. Mach diamonds at
 * the measured 4.7 m spacing, per-engine flicker, ignition fill
 * transient, length/width/density all continuous in live throttle
 * and altitude. Smoke (universe-smoke-water.js) is unchanged.
 *
 * Real Falcon 9 reference numbers used (published figures):
 *   - height 70 m, diameter 3.7 m; Merlin 1D 845 kN sea level each,
 *     9 engines = 7.6 MN; MVac 981 kN, 1 engine on stage 2.
 *   - Liftoff plume: the 9 exhausts merge within metres into one column
 *     ~4-5 m wide at the base, bright flame roughly one rocket length,
 *     with Mach diamonds and a huge smoke cloud at the pad.
 *   - Landing burn: 1 centre engine only (the solver burns 1 engine;
 *     boostback/entry burn 3). Single narrow plume.
 *   - Vacuum: the plume expands — wider, more transparent (MVac).
 */

(function () {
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

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

/* ------------------------------------------------------------------ *
 * Pure plume profile — no THREE, no DOM, fully testable in Node.
 *
 * Input:  { throttle: 0..1 (live, from the mission solver),
 *           engines:  number of engines burning (9 / 3 / 1),
 *           altitudeM: altitude above sea level in metres }
 * Output: dimensions in metres + render parameters. At throttle 0 the
 *         plume is invisible (visible:false, all sizes 0).
 * ------------------------------------------------------------------ */
// Per-engine straight plume dimensions, in metres (owner direction
// 2026-12-12: fire from exactly the 9 engines, second stage single
// straight plume, NO huge widening merged column). Each lit Merlin
// carries its own straight plume the full luminous length; engine
// count changes how many plumes burn, never how wide one plume is.
// Length anchors on the reference brief: ~50 m bright core at full
// thrust (58 m with the fading tail), 30-46 m visible on the
// 1-engine landing burn. Not measured CFD boundaries.
//
// Polish29 pressure-ratio expansion: width, Mach-diamond spacing /
// strength and colour vacuum factor now derive from the nozzle exit
// pressure vs ambient pressure (ISA), not altitude exponentials.
// Nozzle data (published / isentropic, gamma 1.22 kerolox products,
// chamber pressure 9.7 MPa): Merlin 1D expansion ratio ~16, exit
// diameter 0.92 m (check: thrust gain sea-level->vacuum 69 kN over
// 101325 Pa gives exit area 0.681 m2, diameter 0.93 m), exit Mach
// 3.68, exit pressure ~61.7 kPa — overexpanded at sea level
// (pe/pa 0.61, shock diamonds), perfectly expanded near 4 km,
// underexpanded above. MVac expansion ratio ~165, exit diameter
// 2.7 m, exit Mach 5.46, exit pressure ~3.1 kPa.
// The REAL plume boundary turns through the Prandtl-Meyer angle:
// ~-6 deg (pinching in) at sea level, +12 deg at 12 km, +26 deg at
// 20 km, and tens of degrees in vacuum. The owner straight-plume
// rule bounds the RENDERED half-angle to OWNER_BOUND_HALF_ANGLE_DEG
// — about 1/20 of the real vacuum expansion, disclosed here and in
// polish29.md; the unbounded angle is still computed and exported
// (pmAngleDeg) so the bound is never hidden. Width growth with
// log10(pe/pa) is calibrated to the previously owner-approved
// sizes (2.2 m sea level full thrust, ~4.7 m in vacuum, per Merlin)
// and then capped by the bound, which binds for the wide MVac.
var OWNER_BOUND_HALF_ANGLE_DEG=1.5;
var NOZZLES={
 merlin:{exitDiameterM:0.92,exitPressurePa:61700,expansionRatio:16,exitMach:3.68,chamberPressurePa:9.7e6},
 mvac:{exitDiameterM:2.7,exitPressurePa:3100,expansionRatio:165,exitMach:5.46,chamberPressurePa:9.7e6}
};
var GAMMA=1.22;
function ambientPressurePa(altitudeM){
 var h=Math.max(0,Number(altitudeM)||0);
 if(h<=11000)return 101325*Math.pow((288.15-0.0065*h)/288.15,5.25588);
 var p11=101325*Math.pow(216.65/288.15,5.25588);
 return p11*Math.exp(-9.80665*(h-11000)/(287.05*216.65));
}
function prandtlMeyerDeg(mach){
 var m=Math.max(1,Number(mach)||1),g=GAMMA;
 return (Math.sqrt((g+1)/(g-1))*Math.atan(Math.sqrt((g-1)/(g+1)*(m*m-1)))
  -Math.atan(Math.sqrt(m*m-1)))*180/Math.PI;
}
function machFromChamberRatio(pcOverP){
 var r=Math.max(1,Number(pcOverP)||1),g=GAMMA;
 return Math.sqrt(2/(g-1)*(Math.pow(r,(g-1)/g)-1));
}
/* Expansion state of one nozzle at altitude. pmAngleDeg is the true
 * Prandtl-Meyer boundary turning (negative = overexpanded pinch);
 * shockStrength 0..1 fades at perfect expansion and in deep vacuum
 * (no shock cells in free expansion — MVac and entry/boostback
 * plumes carry no Mach diamonds); diamondSpacingM anchors on the
 * measured 4.7 m Merlin sea-level spacing, scaling with exit
 * diameter and sqrt(pe/pa) (shock-cell correlation), bounded. */
function plumeExpansionState(altitudeM,stage,throttle){
 var nz=stage==='s2'?NOZZLES.mvac:NOZZLES.merlin;
 var thr=throttle==null?1:Math.max(0.05,Math.min(1,Number(throttle)||1));
 /* Fixed-geometry nozzle: exit pressure scales with chamber pressure,
  * hence ~throttle. A throttled landing burn is far more overexpanded
  * (pinched, stronger shock cells) than full thrust at same altitude. */
 var pa=ambientPressurePa(altitudeM),pe=nz.exitPressurePa*thr;
 var ratio=pe/Math.max(pa,1e-9);
 var mAmb=machFromChamberRatio(nz.chamberPressurePa*thr/Math.max(pa,1e-9));
 var pm=prandtlMeyerDeg(Math.min(mAmb,12))-prandtlMeyerDeg(nz.exitMach);
 var x=Math.log10(Math.max(ratio,1e-9));
 var strength=x<0?Math.min(1,-x/0.15)
  :0.45*Math.min(1,x/0.2)*Math.max(0,1-Math.max(0,x-0.8)/0.9); /* batch35: underexpanded cells weaker than overexpanded */
 var spacing=Math.max(2,Math.min(14,
  4.7*(nz.exitDiameterM/0.92)*Math.sqrt(ratio/0.61)));
 return {stage:stage==='s2'?'s2':'s1',ambientPressurePa:pa,
  exitPressurePa:pe,exitDiameterM:nz.exitDiameterM,
  pressureRatio:ratio,
  regime:pa<10?'vacuum-expanded':ratio>1.15?'underexpanded':
   ratio<0.87?'overexpanded':'optimally-expanded',
  pmAngleDeg:pm,shockStrength:strength,diamondSpacingM:spacing,
  vacuumFactor:1-Math.pow(Math.min(1,pa/101325),0.25)};
}
function denseExhaustProfile(throttle,engines,altitudeM,stage,speedRelMps){
 var t=clamp01(Number(throttle)||0),n=Math.max(0,Math.min(9,Math.floor(Number(engines)||0))),h=Math.max(0,Number(altitudeM)||0);
 if(!n||t<=.02)return {lengthM:0,widthM:0,tailM:0,density:0,nozzleLengthM:0,nozzleWidthM:0,engineLengthM:0,engineWidthM:0,shockStrength:0,diamondSpacingM:0,vacuumFactor:0,pmAngleDeg:0,boundedAngleDeg:0,pressureRatio:0};
 var ex=plumeExpansionState(h,stage,t);
 /* batch103 */
 var mach=Math.max(0,Number(speedRelMps)||0)/295;
 var motionShorten=Math.max(0.45,1/(1+0.10*mach*mach*Math.exp(-h/8500)));
 var length=(30+28*t)*(1+.55*(1-Math.exp(-h/40000)))*motionShorten; /* batch115 s2 length = Merlin (owner rule) */
 // Width: sea-level base scaled by exit diameter, growing with
 // log10(1+pe/pa) normalised so Merlin sea level = 1 and vacuum
 // (pe/pa capped at 200) = 2.15, then capped by the owner bound.
 /* batch107 */
 var peForWidth=stage==='s2'?Math.min(61700*t,61700):ex.exitPressurePa;
 var f=Math.log10(1+Math.min(peForWidth/Math.max(ex.ambientPressurePa,1e-9),200))/Math.log10(201);
 var fSea=Math.log10(1+0.61)/Math.log10(201);
 /* Owner 2026-12-16: s2 rendered width = Merlin, one straight plume. */
 var base=(1.70+.50*t);
 var width=base*(1+1.26*Math.max(0,f-fSea)/(1-fSea))*(1+0.35*(1-motionShorten));
 var boundWidth=0.92+2*length*Math.tan(OWNER_BOUND_HALF_ANGLE_DEG*Math.PI/180);
 width=Math.min(width,boundWidth);
 var boundedAngle=Math.atan(Math.max(0,width-0.92)/(2*length))*180/Math.PI;
 return {lengthM:length,widthM:width,tailM:length*.15,
  engineLengthM:length,engineWidthM:width,
  density:(.70+1.90*Math.pow(t,1.2))*(stage==='s2'?.45+.55*Math.exp(-h/45000):.30+.70*Math.exp(-h/45000))*(stage==='s2'?1-0.22*ex.vacuumFactor:1), /*242 MVac core readable in vacuum (still paler than sea level); batch36/107 paler retained*/
  nozzleLengthM:length,nozzleWidthM:width,
  shockStrength:ex.shockStrength,diamondSpacingM:ex.diamondSpacingM,
  vacuumFactor:ex.vacuumFactor,pmAngleDeg:ex.pmAngleDeg,
  boundedAngleDeg:boundedAngle,pressureRatio:ex.pressureRatio,
  regime:ex.regime,exitDiameterM:ex.exitDiameterM};
}
function flameProfile(input) {
  var inp = input || {};
  var throttle = clamp01(Number(inp.throttle) || 0);
  var engines = Math.max(0, Math.floor(Number(inp.engines) || 0));
  var altitudeM = Math.max(0, Number(inp.altitudeM) || 0);
  if (throttle <= 0.02 || engines <= 0) {
    return {
      visible: false, throttle: throttle, engines: engines, altitudeM: altitudeM,
      lengthM: 0, widthM: 0, coreLengthM: 0, coreWidthM: 0,
      denseVolume:denseExhaustProfile(0,0,0),
      opacity: 0, coreOpacity: 0, glowOpacity: 0, glowScaleM: 0,
      flickerHz: 0, machDiamonds: 0, diamondSpacingM: 0, outerDiamonds: 0,
      lightFactor: 0,
      turbulenceAmp: 0, billow: 0, flowSpeed: 0, sheathOpacity: 0,
      // Base spread: no thrust, no exhaust on the deck.
      baseSpreadM: 0, baseSpreadFactor: 0, baseSpreadOpacity: 0,
      activeNozzleIds: [], enginePlumes: null,
      ventJets: Array.isArray(inp.ventJets) ? inp.ventJets : []
    };
  }
  // BRIGHT CORE is the primary length (reference brief §2): 40-70 m at
  // full thrust on 9 engines, 30-46 m on 1 engine. It scales weakly
  // with engine count — one Merlin still makes a ~41 m core — grows
  // with throttle, and lengthens as the air thins (ambient pressure
  // falls, the underexpanded exhaust expands more).
  var e = Math.sqrt(engines / 9);
  var power = throttle * engines / 9;
  var stretch = 1 + 0.60 * (1 - Math.exp(-altitudeM / 40000));
  /* batch59 motion coupling: retropropulsion into supersonic flow
     shortens/widens plume (bow-shock wrap); vacuum unaffected. */
  var mach = Math.max(0, Number(inp.speedRelMps) || 0) / 295;
  var rhoF = Math.exp(-altitudeM / 8500);
  var motionShorten = Math.max(0.45, 1 / (1 + 0.10 * mach * mach * rhoF));
  var coreLengthM = (26 + 24 * throttle) * (0.72 + 0.28 * e) * stretch * motionShorten;
  // TOTAL luminous trail = bright core + fading orange tail. The tail
  // is long on 9 merged engines (~2.1x the core, ~105 m at liftoff)
  // and short on 1 engine (~1.1x, ~46 m on the landing burn — the
  // whole visible landing plume is 30-46 m, so the tail barely
  // extends past the core there). It also lengthens with altitude.
  var tailFactor = (1.0 + 1.1 * (engines / 9)) * (1 + 0.30 * (1 - Math.exp(-altitudeM / 40000)));
  var lengthM = coreLengthM * tailFactor;
  // WIDTH is the plume DIAMETER at the tip of the outer cone: ~10 m at
  // full thrust on 9 engines (4-6 m at the nozzles, widening to
  // 10-15 m at the end of the bright core), ~3.3 m on 1 engine
  // (2-4 m target). It scales with sqrt of engine count, grows with
  // throttle, and widens a lot as the air thins (vacuum plume).
  var widthM = 10 * e * (0.55 + 0.45 * throttle) * (1 + 0.35 * (1 - motionShorten)) *
    (1 + 1.1 * (1 - Math.exp(-altitudeM / 30000)));
  // Mach diamonds counted from the shock-cell spacing: measured
  // 4.7 m for a Merlin at sea level (NASA MSFC-2022-PLUME-07 via
  // frameandfocal), scaling with sqrt(pe/pa) as the plume
  // underexpands, and fading to none at perfect expansion (~4 km)
  // and in deep vacuum where expansion is smooth (polish29 — MVac
  // and entry/boostback plumes previously carried sea-level
  // diamonds at every altitude). knots = coreLength / spacing, so
  // 11 at full thrust sea level, 9 on one engine. The outer plume
  // is longer, so it gets its own count at the same spacing (22 at
  // liftoff) instead of sharing the core count.
  var expansion = plumeExpansionState(altitudeM, inp.stage, throttle);
  var diamondSpacing = expansion.diamondSpacingM;
  var diamondsOn = throttle >= 0.15 && expansion.shockStrength > 0.05;
  var machDiamonds = !diamondsOn ? 0 :
    Math.max(0, Math.min(12, Math.round(coreLengthM / diamondSpacing)));
  var outerDiamonds = !diamondsOn ? 0 :
    Math.max(0, Math.min(26, Math.round(lengthM / diamondSpacing)));
  // BASE SPREAD (defect 7 — the base does not spread): where the
  // exhaust hits the deck the flame does NOT go straight down — it
  // widens and spreads outward along the ground. The spread is
  // strongest at ignition / low altitude and dies once the rocket
  // has climbed clear (about 80 m, same cutoff as the deluge).
  // baseSpreadFactor (0..1) drives the flare in the vertex shader;
  // baseSpreadM is the radius of the flat spreading sheet at the
  // deck; baseSpreadOpacity is that sheet's brightness. All three
  // are continuous functions of live thrust and altitude.
  var padFactor = Math.exp(-altitudeM / 80);
  var baseSpreadFactor = throttle * e * padFactor;
  var baseSpreadM = (8 + 17 * throttle * e) * padFactor;
  var baseSpreadOpacity = (0.35 + 0.55 * throttle) * padFactor;
  return {
    visible: true, throttle: throttle, engines: engines, altitudeM: altitudeM,
    lengthM: lengthM,
    widthM: widthM,
    coreLengthM: coreLengthM,
    coreWidthM: 0.88 * widthM,
    density: (0.35 + 1.9 * Math.pow(throttle, 1.3)) * (0.75 + 0.25 * e) * (0.45 + 0.55 * Math.exp(-altitudeM / 45000)),
    radiantPower: 0.45 + 1.5 * Math.pow(throttle, 1.4),
    relativeThrust: power,
    denseVolume:denseExhaustProfile(throttle,engines,altitudeM,inp.stage,inp.speedRelMps),
    expansion:expansion,
    opacity: 0.30 + 0.68 * throttle,
    coreOpacity: 0.55 + 0.45 * throttle,
    glowOpacity: 0.04 + 0.09 * throttle,
    glowScaleM: Math.min(3.8, widthM * 0.34),
    flickerHz: 7 + 15 * throttle,
    /* Mach diamonds count BRIGHT KNOTS (peaks of the shock-cell wave):
     * the shader runs sin(axial * D * 2PI), which peaks exactly D
     * times, so D is the knot count. Full thrust gives 11 knots at
     * 4.7 m spacing down the 50 m bright core — the real Merlin
     * spacing, measured, not the old soft-band guess. */
    machDiamonds: machDiamonds,
    diamondSpacingM: machDiamonds > 0 ? coreLengthM / machDiamonds : 0,
    outerDiamonds: outerDiamonds,
    lightFactor: throttle * (0.35 + 0.65 * engines / 9),
    /* Real-fire shape parameters — all continuous in live throttle:
     * turbulenceAmp: fractional radial displacement of the cone wall
     *   (0.18 throttled, 0.80 at full thrust — the silhouette itself
     *   goes ragged, worst at the tip; v5 raised it from 0.57 because
     *   the user still saw a straight smooth column);
     * billow: sideways sway of the column toward the tip, as a
     *   fraction of plume width; flowSpeed: how fast turbulent
     *   structure streams down the plume; sheathOpacity: the
     *   billowing outer envelope's brightness. */
    turbulenceAmp: 0.18 + 0.62 * throttle,
    /* Crosswind bend from momentum ratio: exhaust ~2.77 km/s Merlin /
       3.41 km/s MVac, relative wind deflects plume atan(w/ve); billow
       gains that fraction so tip leans downwind, vacuum/no wind = straight. */
    crosswindMps: Number(inp.crosswindMps)||Math.hypot(Number(inp.windEastMps)||0,Number(inp.windNorthMps)||0),
    /*batch41 wind vector, north=-z*/
    bendX:(Number(inp.windEastMps)||0)*Math.sqrt(expansion.ambientPressurePa/101325)/(inp.stage==='s2'?3412:2765)+Math.tan(Math.max(-6,Math.min(6,Number(inp.gimbalDeg)||0))*Math.PI/180)*Math.cos((Number(inp.gimbalAxisDeg)||0)*Math.PI/180), /* batch145 TVC */
    bendZ:-(Number(inp.windNorthMps)||0)*Math.sqrt(expansion.ambientPressurePa/101325)/(inp.stage==='s2'?3412:2765)+Math.tan(Math.max(-6,Math.min(6,Number(inp.gimbalDeg)||0))*Math.PI/180)*Math.sin((Number(inp.gimbalAxisDeg)||0)*Math.PI/180),
    bendDeg: Math.atan2(Math.abs(Number(inp.crosswindMps)||0), inp.stage==='s2'?3412:2765)*180/Math.PI,
    seed: Number(inp.seed)||0,
    billow: 0.06 + 0.30 * throttle + Math.min(.6,Math.abs(Number(inp.crosswindMps)||0)/(inp.stage==='s2'?3412:2765)*8),
    flowSpeed: 1.2 + 5.0 * throttle,
    sheathOpacity: 0.08 + 0.38 * throttle,
    speedRelMps: Math.max(0, Number(inp.speedRelMps) || 0),
    baseSpreadM: baseSpreadM,
    baseSpreadFactor: baseSpreadFactor,
    baseSpreadOpacity: baseSpreadOpacity,
    /* deep-local-160: exactly the nozzles actually firing (spine
     * firing set), per-engine plume states, vent/leak jets. */
    activeNozzleIds: Array.isArray(inp.activeNozzleIds)
      ? inp.activeNozzleIds.slice(0, 9) : null,
    enginePlumes: inp.enginePlumes || null,
    ventJets: Array.isArray(inp.ventJets) ? inp.ventJets : []
  };
}

/* How many engines the booster burns in each solver phase. The solver
 * itself burns 3 on boostback/entry and 1 on the landing burn; the
 * unpowered phases burn none, so the plume is off there by throttle. */
function enginesForBoosterPhase(phase) {
  if (phase === 'landingburn') return 1;
  if (phase === 'boostback' || phase === 'entryburn') return 3;
  if (phase === 'attached') return 9;
  return 0;
}

/* The GLB plume asset (assets/flame-plume.glb, built by
 * tools/build-flame-plume-glb.mjs to the BlendSwap "Thrusters and
 * Engine Flames" spec — conical meshes with a displace modifier and
 * alpha flame texturing — because the BlendSwap .blend itself is
 * login-gated). The 3 meshes match the sim's shader cones, unit
 * height, centred at the origin, uv.y = 1 at the nozzle (top), so the
 * GLB geometry drops into the plume without change. */
function plumeGLBSpec() {
  return {
    url: 'assets/flame-plume.glb',
    meshes: [
      { name: 'flame plume outer', radiusTop: 0.45, radiusBottom: 1.0, radialSegments: 32, heightSegments: 24 },
      { name: 'flame plume core', radiusTop: 0.42, radiusBottom: 1.0, radialSegments: 24, heightSegments: 16 },
      { name: 'flame plume sheath', radiusTop: 0.50, radiusBottom: 1.15, radialSegments: 24, heightSegments: 16 }
    ],
    texture: { width: 256, height: 512, alpha: true, diamondSpacingM: 4.7, knots: 11 },
    unitHeight: 1, uvNozzle: 1, uvTip: 0
  };
}

/* Video-texture playback parameters, scaled by LIVE throttle. The video
 * is the SKIN — thrust still decides the plume's length, width and
 * brightness. At full thrust the video plays fast and bright; throttled,
 * slow and dim. The mix is how strongly the video surface shows over
 * the procedural shader. */
function videoTextureParams(profile) {
  var throttle = clamp01(profile && profile.throttle != null ? Number(profile.throttle) : 0);
  return {
    playbackRate: 0.5 + 1.0 * throttle,
    // v7: the brightness floor is 0.6, not 0.4 — the videotex run
    // caught the landing burn at ~0.55 throttle with the real-fire
    // surface dimmed to 0.73 and the bright core read as a ~10 m
    // stub. The video is only the surface; it must never dim the
    // plume into a stub at partial throttle.
    brightness: 0.6 + 0.4 * throttle,
    mix: 0.85
  };
}

/* ------------------------------------------------------------------ *
 * THREE plume. One group, hung from the stage base (its origin sits at
 * the nozzle plane minus the drop the aligner applied). Children:
 *   outer  — turbulent orange cone (the visible plume body)
 *   core   — shorter, brighter white-yellow cone (the Mach core)
 *   sheath — wider, slower, more transparent cone (billowing envelope)
 *   glow   — soft additive sprite at the nozzle (the fireball light)
 * The cones are unit-height cylinders scaled by the profile, so the
 * same geometry serves a 75 m liftoff plume and a 23 m landing plume.
 * The vertex shader displaces the wall and sways the column; the
 * fragment shader streams fbm turbulence down the plume and draws
 * sharp Mach-diamond knots. Both are driven by live-thrust uniforms.
 * ------------------------------------------------------------------ */

/* Shared GLSL noise (GLSL ES 1.0): value noise + 3-octave fbm. The
 * vertex shader samples it on (cos,sin) of the angle around the cone
 * so there is no seam where the angle wraps from +PI to -PI. */
var NOISE_GLSL = [
  'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float noise(vec2 p){',
  '  vec2 i = floor(p), f = fract(p);',
  '  f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),',
  '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'float fbm(vec2 p){',
  '  float v = 0.0, a = 0.5;',
  '  for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.13; a *= 0.5; }',
  '  return v;',
  '}'
].join('\n');

var VERT = [
  'uniform float uMotion;',
  'varying vec2 vUv;',
  'varying vec3 vNormal;',
  'varying vec3 vView;',
  'uniform float uTime;',
  'uniform float uFlicker;',
  'uniform float uTurb;',
  'uniform float uBillow;',
  'uniform float uSpread;',
  'uniform float uSeed;',
  NOISE_GLSL,
  'void main(){',
  '  vUv = uv;',
  '  float axial = uv.y;', // 1 at the nozzle, 0 at the tip
  '  float tipness = 1.0 - axial;',
  '  float ang = atan(position.x, position.z);',
  '  vec2 circ = vec2(cos(ang), sin(ang));',
  // Radial turbulence: two fbm scales streaming down the plume, plus
  // a standing bulge/pinch wave (shock cells). Amplitude grows toward
  // the tip — the nozzle end stays tight, the tail tears apart. The
  // fbm values cluster near 0.5, so the multipliers are large: the
  // wall must move by ~±40% of the radius to read as ragged fire at
  // close-up distance, not a ±4 px wobble on a straight cone. v5
  // raised both multipliers (3.0/1.8 -> 3.8/2.6) and the standing
  // wave (0.28 -> 0.38) because the user still saw a straight smooth
  // column at the old amplitudes.
  // v6 (user verdict 2026-12-09: "the fire is not real" — the frame
  // showed a clean straight uniform tube with smooth parallel edges):
  // fine fbm alone cannot tear a silhouette — it only wobbles it.
  // A torn fire silhouette needs BIG LOW-FREQUENCY LOBES: a few large
  // bulges around the circumference and along the length, so the
  // outline bulges and pinches by tens of percent and the sides are
  // never parallel. lobe (2 around, ~1.5 along) and lobe2 (3 around,
  // ~2.5 along) stream down the plume with the flow, growing toward
  // the tip; bulge makes the column's width vary along its length
  // (fat and thin sections), not a straight linear taper. The radius
  // is clamped so the wall can never invert through the axis.
  '  float n1 = fbm(circ * 1.6 + vec2(axial * 2.5 - uMotion * 0.06, uSeed - uMotion * 0.10));',
  '  float n2 = fbm(circ * 3.4 + vec2(axial * 6.0 - uMotion * 0.16, uSeed * 2.7 + uMotion * 0.11));',
  '  float disp = (n1 - 0.5) * 4.2 + (n2 - 0.5) * 3.0;',
  '  float lobe = sin(ang * 2.0 + uSeed * 1.7 + uMotion * 0.22)',
  '             * sin(axial * 3.0 - uMotion * 0.30 + uSeed * 2.3);',
  '  float lobe2 = sin(ang * 3.0 - uMotion * 0.17 + uSeed * 4.1)',
  '              * sin(axial * 5.0 + uMotion * 0.24);',
  // v7 (user verdict 2026-12-09: the video-texture round proved the
  // surface better but the SILHOUETTE still a straight column — the
  // geometry lobes were too weak to read at 95 m): a third lobe
  // scale (4 around, ~3.5 along) and much stronger lobe/bulge
  // amplitudes, so the outline bulges and pinches by tens of
  // percent and the sides are never parallel. The radius clamp is
  // widened to match — the wall must be allowed to swing far
  // enough to read as torn fire, not a ±4 px wobble.
  '  float lobe3 = sin(ang * 4.0 + uMotion * 0.13 + uSeed * 6.3)',
  '              * sin(axial * 7.0 - uMotion * 0.19 + uSeed * 1.1);',
  '  float bulge = sin(axial * 4.0 - uMotion * 0.28 + uSeed * 0.9);',
  '  float r = 1.0 + uTurb * (',
  '    disp * (0.25 + 0.75 * tipness)',
  '    + lobe * 0.85 * (0.25 + 0.75 * tipness)',
  '    + lobe2 * 0.55 * (0.25 + 0.75 * tipness)',
  '    + lobe3 * 0.35 * (0.25 + 0.75 * tipness)',
  '    + bulge * 0.40 * (0.2 + 0.8 * tipness)',
  '  );',
  '  r *= 1.0 + 0.38 * sin(axial * 9.0 - uMotion * 0.35 + uSeed) * (0.3 + 0.7 * tipness);',
  // BASE SPREAD (defect 7): where the exhaust hits the deck the flame
  // flares outward along the ground instead of continuing straight
  // down. uSpread is 1 when the exhaust impinges on the deck (low
  // altitude, high thrust) and 0 once the rocket has climbed clear.
  // The flare is strongest at the tip (axial near 0) — the bottom of
  // the plume balloons outward into a flat spreading sheet, so the
  // base reads as spreading from a side view, not a neat narrow
  // column. A flat disc alone would be edge-on and invisible from
  // the chase camera; the flare is what makes the spread visible.
  '  r *= 1.0 + uSpread * 1.0 * (1.0 - smoothstep(0.0, 0.35, axial));',
  '  r = mix(1.0, r, smoothstep(0.0, 0.18, tipness));',
  '  r = clamp(r, 0.15, 3.4);',
  '  vec3 p = position;',
  '  p.x *= r; p.z *= r;',
  // Sway/bend: the whole column leans and wanders toward the tip.
  '  float sway = uBillow * tipness * tipness;',
  '  p.x += sway * sin(uMotion * 0.5 + 1.7 + uSeed);',
  '  p.z += sway * 0.6 * cos(uMotion * 0.42 + uSeed);',
  '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
  '  vNormal = normalMatrix * normal;',
  '  vView = -mv.xyz;',
  '  gl_Position = projectionMatrix * mv;',
  '}'
].join('\n');

var FRAG = [
  'precision highp float;',
  'varying vec2 vUv;',
  'varying vec3 vNormal;',
  'varying vec3 vView;',
  'uniform float uTime;',
  'uniform float uThrottle;',
  'uniform float uOpacity;',
  'uniform float uPlumeLength,uNearReveal;',
  'uniform float uDensity;',
  'uniform float uRadiant;',
  'uniform float uFlicker;',
  'uniform float uDiamonds;',
  'uniform float uFlow;',
  'uniform float uAdvect;',
  'uniform float uDiamondStrength;',
  'uniform float uFadeStart;',
  'uniform float uSeed;',
  'uniform sampler2D uVideoTex;',
  'uniform float uVideoMix;',
  'uniform float uVideoScroll;',
  'uniform float uVideoBright;',
  'uniform float uVideoRepeat;',
  'uniform vec3 uColorHot;',
  'uniform vec3 uColorBase;',
  'uniform vec3 uColorTip;',
  NOISE_GLSL,
  'void main(){',
  '  float axial = vUv.y;', // 1 at the nozzle, 0 at the tip
  '  float tipness = 1.0 - axial;',
  // Turbulence streaming DOWN the plume (exhaust flows nozzle -> tip):
  // two fbm octaves scrolling at the live-thrust flow speed.
  '  vec2 fp = vec2(vUv.x * 5.0 + uSeed, vUv.y * 7.0 + uAdvect * 0.55);',
  '  float turb = fbm(fp);',
  '  float turb2 = fbm(fp * 2.3 + vec2(uSeed * 3.1, uAdvect * 0.22));',
  // VOLUMETRIC MOTTLE (defect 3 — the flame looked FLAT / 2D, a
  // glowing shape pasted on the scene): a third, LARGE-SCALE fbm
  // makes big bright tongues and dark smoke pockets across the
  // width, so the plume has depth — bright gas in front, dark gas
  // behind — instead of one uniform brightness across the column.
  // The mottle is graded by tipness: shallow at the nozzle (the
  // v4 lesson — a full-thrust plume is FAT and opaque at the nozzle,
  // never wispy) and deep toward the tip, where the tail tears
  // apart into ragged gas.
  '  float tBig = fbm(vec2(vUv.x * 2.0 + uSeed * 1.3, vUv.y * 2.5 + uAdvect * 0.18));',
  '  float t = 0.42 * turb + 0.28 * turb2 + 0.30 * tBig;',
  // Ragged tip: the flame does not end in a smooth cone — noise tears
  // the end into tongues, and the tear moves with the flow.
  '  float tip = smoothstep(0.0, 0.30, axial + (t - 0.5) * 0.8);',
  // Axial falloff (defect 8 — the landing-burn bright core READ as
  // ~1/4 of the booster, ~10 m, against a 30-46 m target): the old
  // pow(axial, 1.5) fade dimmed the lower two-thirds of the core to
  // near-invisible, so the bright part was only the top ~1/3 of the
  // 40 m core. The core now stays bright through most of its length
  // and only fades near the tip — uFadeStart is the axial value
  // where full brightness is reached (small = bright further down).
  // The core gets 0.12 (bright through ~90% of its 40 m), the outer
  // plume 0.35 (bright through ~65%, fading into a thin trail), the
  // sheath 0.45. The tip tear above still cuts the end into
  // tongues, so the plume ends ragged, not in a flat cutoff.
  '  float fade = pow(smoothstep(0.0, uFadeStart, axial), 0.7);',
  // Mach diamonds: SHARP bright knots, dark gaps between them — the
  // shock cells of a supersonic jet. uDiamonds counts KNOTS, and the
  // shader wave sin(axial * D * 2PI) peaks exactly D times, so D is
  // the knot count. Narrow pow peaks (pow 9, v5 — was 5, still read
  // as soft bands) so the knots read as distinct bright nodes with
  // dim gas between them, strongest in the upper-mid plume where the
  // real knots sit, fading toward the white-hot nozzle zone and the
  // tip. The knot phase drifts with the live flow speed, so the
  // nodes flicker and shift slightly, as real diamonds do. The knot
  // phase deliberately carries NO per-layer seed: outer, core and
  // sheath knots sit at the same heights, so the layers reinforce
  // one banding pattern instead of washing each other out (the v2
  // fault).
  '  float knot = 0.0;',
  '  if (uDiamonds > 0.5) {',
  '    float ph = axial * uDiamonds * 6.28318;',
  '    float shockJitter = 0.20*sin(ph*0.31 + uAdvect*0.19) + 0.10*sin(uAdvect*0.37);',
  '    knot = pow(0.5 + 0.5 * sin(ph + shockJitter), 9.0);',
  '    knot *= 0.82 + 0.18*sin(ph*0.61+uAdvect*0.31);',
  '    knot *= smoothstep(0.30, 0.55, axial) * (1.0 - smoothstep(0.82, 0.98, axial));',
  '    knot *= uDiamondStrength;',
  '  }',
  // Brightness: turbulent pockets (dark smoke-filled gaps between
  // bright tongues), lifted by the diamond knots and dimmed between
  // them — the banding must survive even where the plume is bright.
  // The floor stays high: a full-thrust plume is a FAT opaque column
  // near the nozzle, ragged and transparent only toward the tip — v3
  // thinned the whole column into a wispy blowtorch by letting the
  // valleys go too dark. v5 lifts the knot contrast (0.45 + 1.15x)
  // so the crisp nodes are the brightest points in the plume.
  // v7: the floors are raised again (0.62 + 0.78x / 0.62 + 0.98x) —
  // the videotex landing burn read as a ~10 m stub because the
  // valleys between the knots went dark at partial throttle and the
  // bright core broke into isolated nodes. The peaks are unchanged
  // (1.40 / 1.60), so the diamonds stay crisp; the valleys now stay
  // bright enough that the core reads as a continuous 30-46 m
  // column, not a string of bright beads.
  '  float bright = fade * tip * (0.62 + 0.78 * t) * (0.62 + 0.98 * knot);',
  '  float rim = abs(dot(normalize(vNormal), normalize(vView)));',
  '  float edge = pow(max(rim, 0.0), 0.55);',
  // Colour (defect 4 — flat orange with a white core): the gradient
  // is now white-yellow at the nozzle, a yellow band mid-plume,
  // orange, then deep orange-red at the tip, with MOTTLED colour —
  // bright tongues read hotter (whiter) and dark pockets read cooler
  // (deep red, smoky), so the plume looks like gas, not a painted
  // tube. The white-hot zone is wider than before (axial > 0.70,
  // was 0.88) so the nozzle end reads as a white-hot core, not a
  // thin white cap.
  '  vec3 col = mix(uColorTip, uColorBase, pow(axial, 0.7));',
  '  col = mix(col, vec3(1.0, 0.72, 0.12), smoothstep(0.35, 0.60, axial) * (1.0 - smoothstep(0.72, 0.92, axial)) * 0.55);',
  '  col = mix(col, vec3(1.0, 0.98, 0.86), smoothstep(0.70, 0.92, axial) * 0.9);',
  '  col = mix(col, uColorHot, knot * 0.75 * step(0.30, axial));',
  '  col = mix(col * vec3(0.55, 0.22, 0.10), col, 0.30 + 0.70 * t);',
  '  col *= mix(0.55, 0.35, tipness) + mix(0.60, 0.95, tipness) * t;',
  // VIDEO TEXTURE SLOT (merged fire, 2026-12-09; real-fire video
  // 2026-12-09: Mixkit 52292 loop, real fire on pure black): an
  // animated real-fire texture mapped onto the plume surface. The
  // video is the SKIN — thrust still decides the plume's length,
  // width and brightness. The texture scrolls slowly with the flow
  // so even a static image still moves, and it repeats twice around
  // the circumference (uVideoRepeat) so the flame band faces the
  // camera from any view instead of striping one side only. The
  // video's bright base sits at the bottom of the frame and the
  // texture is uploaded flipY=false, so the base lands at the nozzle
  // (uv.y=1) — the same orientation the GLB texture already uses.
  // Black/transparent pixels contribute nothing
  // (luminance-weighted), so a fire-on-black clip blends cleanly.
  // uVideoBright (live throttle, via updatePlume) scales the video
  // surface brightness. uVideoMix = 0 leaves the procedural shader
  // untouched.
  '  if (uVideoMix > 0.001) {',
  '    vec2 vidUv = vec2(fract(vUv.x * uVideoRepeat), fract(vUv.y + uAdvect * uVideoScroll * 0.02));',
  '    vec4 vid = texture2D(uVideoTex, vidUv);',
  '    float vidLum = dot(vid.rgb, vec3(0.299, 0.587, 0.114));',
  '    col = mix(col, vid.rgb * uVideoBright, uVideoMix * clamp(vidLum * 1.6, 0.0, 1.0));',
  '  }',
  '  float opticalDepth = uDensity * fade * tip * (0.26 + 0.92 * t) * pow(max(edge,0.0),1.8);',
  '  float alpha = (1.0 - exp(-opticalDepth)) * uOpacity;',
  '  col *= uRadiant * (0.72 + 0.55 * knot + 0.35*smoothstep(0.88,1.0,axial));',
  /*197 selective emissive bloom (no composer/RT, 0 MiB): HDR
   * hot-core term + rim halo in the plume shader only. */
  '  col += vec3(1.0,0.62,0.22)*pow(clamp(bright,0.,1.6),3.0)*1.35*uThrottle; /*198fire selective plume bloom*/',
  '  alpha = clamp(alpha*(1.0+0.45*(1.0-rim)*clamp(bright,0.,1.)*uThrottle),0.,1.);',
  '  col = vec3(1.0)-exp(-col*0.85);',
  // SILHOUETTE TEAR (v7): geometry alone cannot tear the outline —
  // the rim falloff smooths it back into a soft tube, and the
  // vertex lobes were too weak to read at 95 m. Near the silhouette
  // (rim small) the alpha flickers with a noise field that streams
  // down the plume, so the edge reads as torn gas: tongues stick
  // out where the noise is high, the outline cuts in where it is
  // low. The tear is strongest toward the tip, where the tail
  // breaks apart, and weakest at the nozzle, which stays a fat
  // opaque column. It applies to the video surface too — the skin
  // tears with the shape.
  '  float tear = fbm(vec2(vUv.x * 6.0 + uSeed * 3.7, vUv.y * 9.0 + uAdvect * 0.25));',
  '  alpha *= mix(1.0, 0.30 + 0.70 * tear, (1.0-smoothstep(0.15, 0.55, rim)) * (0.35 + 0.65 * tipness));',
  // Ragged silhouette in the fragment too: turbulent gas is mottled
  // even where the geometry is smooth, so the edge flickers in and out
  // and the plume reads as torn gas, not a solid cone. v6 deepens
  // the mottle toward the tip (0.30 floor) while the nozzle end
  // keeps the v4 floor (0.55) so it never goes wispy.
  '  alpha *= mix(0.55, 0.30, tipness) + mix(0.60, 0.85, tipness) * t;',
  '  alpha *= smoothstep(0.0,uNearReveal,max(0.0,tipness*uPlumeLength));',
  '  if (alpha < 0.004) discard;',
  '  gl_FragColor = vec4(col, alpha);',
  '}'
].join('\n');

var glowTexCache = null;
function glowTexture(T) {
  if (typeof document === 'undefined' || !T || !T.CanvasTexture) return null;
  if (glowTexCache) return glowTexCache;
  var c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  var g = c.getContext('2d');
  var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,220,150,0.85)');
  grad.addColorStop(0.6, 'rgba(255,140,40,0.35)');
  grad.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTexCache = new T.CanvasTexture(c);
  return glowTexCache;
}

/* fadeStart is the axial value where the fragment fade reaches full
 * brightness (small = bright further down the plume): the core gets
 * 0.12 so its ~40 m bright core READS as ~40 m, the outer plume
 * 0.35, the sheath 0.45. uSpread (0..1) is the base-spread flare,
 * set live by updatePlume from the profile. */
function plumeMaterial(T, hot, base, tip, diamondStrength, seed, fadeStart) {
  // Default video texture: a 1x1 white texel, so the uVideoTex sampler
  // is always bound (an unbound sampler is undefined behaviour on some
  // drivers). The uVideoMix guard means it is never sampled until a
  // real video/GLB texture is set. Guarded for Node tests (fakeTHREE
  // has no DataTexture).
  var whiteTex = null;
  if (T.DataTexture) {
    try {
      whiteTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      whiteTex.needsUpdate = true;
    } catch (e) { whiteTex = null; }
  }
  return new T.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0 },
      uOpacity: { value: 0 },
      uPlumeLength:{value:1},uNearReveal:{value:5},
      uDensity: { value: 1 },
      uRadiant: { value: 1 },
      uFlicker: { value: 7 },
      uMotion: { value: 0 },
      uDiamonds: { value: 0 },
      uFlow: { value: 1 },
      uAdvect: { value: 0 },
      uDiamondStrength: { value: diamondStrength == null ? 0.5 : diamondStrength },
      uFadeStart: { value: fadeStart == null ? 0.35 : fadeStart },
      uSpread: { value: 0 },
      uSeed: { value: seed == null ? 0 : seed },
      uTurb: { value: 0 },
      uBillow: { value: 0 },
      uVideoTex: { value: whiteTex },
      uVideoMix: { value: 0 },
      uVideoScroll: { value: 1.0 },
      uVideoBright: { value: 1.0 },
      uVideoRepeat: { value: 2.0 },
      uColorHot: { value: new T.Color(hot) },
      uColorBase: { value: new T.Color(base) },
      uColorTip: { value: new T.Color(tip) }
    },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.FrontSide,
    fog: false
  });
}

/* Engine plumes: one straight luminous plume per lit engine, full
 * luminous length from its own nozzle (owner direction 2026-12-12).
 * Coordinates are the nominal Octaweb ring (metres), in the aligned
 * stage frame; validated imported FX markers replace them when
 * available. The 3-engine visual uses the centre and two opposing
 * outer nozzles. It is a rendering approximation, not a measured
 * gimbal solution. */
function activeNozzles(engines) {
  var count = Math.max(0, Math.min(9, Math.floor(Number(engines)||0)));
  if(count===3)return [0,1,5];
  return Array.from({length:count},function(_,i){return i;});
}
function nozzleParticleData(stage) {
  var jets=stage==='s2'?1:9, perJet=64, count=jets*perJet;
  var positions=new Float32Array(count*3), attributes=new Float32Array(count*4);
  function fract(v){return v-Math.floor(v);}
  for(var i=0;i<count;i++){
    var jet=Math.floor(i/perJet), k=i%perJet, a=(jet-1)*Math.PI/4;
    positions[i*3]=jet?0.95*Math.cos(a):0;
    positions[i*3+2]=jet?0.95*Math.sin(a):0;
    attributes[i*4]=jet;
    attributes[i*4+1]=(k+.5)/perJet;
    attributes[i*4+2]=fract((i+1)*.61803398875);
    attributes[i*4+3]=fract((i+1)*.75487766625);
  }
  return {positions,attributes,count,perJet,jets};
}
var JET_VERT=[
 'attribute vec4 aParcel;',
 'uniform float uDrop,uThrottle,uEngines,uAdvect,uExpansion,uViewport,uLength,uFill,uEnergy,uActiveMask;',
 'varying float vHeat,vAlpha,vSeed;',
 'void main(){',
 ' float id=aParcel.x; float activeJet=0.0;',
 ' if(uActiveMask>=0.0){ if(mod(floor(uActiveMask/pow(2.0,id)),2.0)>0.5) activeJet=1.0; }',
 ' else if(uEngines>8.5 || (uEngines>0.5 && id<0.5) || (uEngines>2.5 && (abs(id-1.0)<0.1 || abs(id-5.0)<0.1))) activeJet=1.0;',
 ' float age=fract(aParcel.y+uAdvect*(0.23+0.045*aParcel.z));',
 ' float downstream=age*uLength*(0.82+0.18*aParcel.w);',
 ' float merge=smoothstep(0.10,0.85,age);',
 ' float phase=6.2831853*aParcel.z+age*5.0+uAdvect*0.9;',
 ' float radius=(0.09+0.34*sqrt(age)+0.67*age*age*uExpansion)*(0.38+0.62*aParcel.w);',
 ' vec2 swirl=vec2(cos(phase),sin(phase))*radius;',
 ' swirl+=age*vec2(sin(age*14.0+uAdvect*1.6+aParcel.w*6.0),cos(age*10.0+uAdvect*1.3+aParcel.z*6.0))*0.28;',
 ' vec3 p=vec3(position.x*(1.0-0.63*merge)+swirl.x,uDrop-downstream+position.y,position.z*(1.0-0.63*merge)+swirl.y);',
 ' vec4 mv=modelViewMatrix*vec4(p,1.0);',
 ' float diameter=(0.22+0.58*age+0.48*age*age)*(0.65+0.35*uThrottle)*(0.65+0.7*aParcel.w);',
 ' gl_PointSize=clamp(diameter*projectionMatrix[1][1]*uViewport/max(2.0,-2.0*mv.z),1.0,36.0);',
 ' gl_Position=projectionMatrix*mv;',
 ' vHeat=1.0-smoothstep(0.05,1.0,age);',
 ' vAlpha=activeJet*(1.0-smoothstep(uFill,uFill+0.12,age))*uEnergy*(0.12+0.68*pow(uThrottle,1.3)) * smoothstep(0.0,0.025,age)*(1.0-smoothstep(0.50,1.0,age));',
 ' vSeed=aParcel.w;',
 '}'
].join('\n');
var JET_FRAG=[
 'precision mediump float;',
 'varying float vHeat,vAlpha,vSeed;',
 'void main(){',
 ' vec2 q=gl_PointCoord*2.0-1.0;',
 ' float r2=dot(q,q); if(r2>1.0 || vAlpha<0.001)discard;',
 ' float edge=(0.60*exp(-6.5*r2)+0.40*exp(-2.3*r2))*(1.0-smoothstep(0.55,1.0,r2));',
 ' vec3 c=mix(vec3(1.0,0.22,0.035),vec3(1.0,0.92,0.70),pow(vHeat,0.55));',
 ' c*=0.85+0.30*vSeed+0.30*vHeat;',
 ' c+=vec3(1.0,0.55,0.18)*pow(clamp(vHeat,0.0,1.0),3.0)*0.85; /*198fire selective jet bloom*/',
 ' c=vec3(1.0)-exp(-c*1.25);',
 ' gl_FragColor=vec4(c,edge*vAlpha);',
 '}'
].join('\n');
function createNozzleParticles(T,stage,drop){
  if(!T.Points||!T.BufferGeometry||!T.BufferAttribute)return null;
  var data=nozzleParticleData(stage), geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(data.positions,3));
  geometry.setAttribute('aParcel',new T.BufferAttribute(data.attributes,4));
  var material;
  try{material=new T.ShaderMaterial({vertexShader:JET_VERT,fragmentShader:JET_FRAG,
    uniforms:{uDrop:{value:drop},uThrottle:{value:0},uEngines:{value:0},uActiveMask:{value:-1},uAdvect:{value:0},uExpansion:{value:1},uViewport:{value:720},uLength:{value:10},uFill:{value:0},uEnergy:{value:1}},
    transparent:true,blending:T.AdditiveBlending,depthTest:true,depthWrite:false,fog:false});}
  catch(e){geometry.dispose();return null;}
  var particles=new T.Points(geometry,material);
  particles.name='live Merlin nozzle gas parcels';
  particles.frustumCulled=false;
  particles.userData.particleCount=data.count;
  particles.userData.nozzleSource='nominal Octaweb';
  particles.userData.perJet=data.perJet;
  particles.visible=false;
  var size=T.Vector2?new T.Vector2():null;
  particles.onBeforeRender=function(renderer){if(size&&renderer.getDrawingBufferSize)material.uniforms.uViewport.value=renderer.getDrawingBufferSize(size).y;};
  return particles;
}

/* Reject partial or implausible original FX marker layouts. */
function validatedNozzleLayout(points,drop){
 if(!Array.isArray(points)||points.length!==9)return null;
 if(points.some(p=>!p||![p.x,p.y,p.z].every(Number.isFinite)))return null;
 var ranked=points.slice().sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
 if(Math.hypot(ranked[0].x,ranked[0].z)>.35)return null;
 var ring=ranked.slice(1).sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
 if(ring.some(p=>Math.hypot(p.x,p.z)<.7||Math.hypot(p.x,p.z)>1.9)||ranked.some(p=>Math.abs(p.y-drop)>1.5))return null;
 for(var i=0;i<8;i++){var a=ring[i],b=ring[(i+1)%8];if(Math.hypot(a.x-b.x,a.z-b.z)<.45)return null;}
 return [ranked[0]].concat(ring).map(p=>({x:p.x,y:p.y-drop,z:p.z}));
}
function setNozzleAnchors(plume,points){
 var gas=plume?.userData?.nozzleGas,layout=validatedNozzleLayout(points,plume?.userData?.drop||0);
 if(!gas||!layout||gas.userData.particleCount!==576)return false;
 var pos=gas.geometry.getAttribute('position');
 for(var i=0;i<gas.userData.particleCount;i++){var p=layout[Math.floor(i/gas.userData.perJet)];pos.setXYZ(i,p.x,p.y,p.z);}
 pos.needsUpdate=true;gas.userData.nozzleSource='validated imported FX markers';
 plume.userData.nozzleAnchors=layout.map(p=>({x:p.x,y:p.y,z:p.z}));
 // Octaweb ignition ring sits on the same validated nozzle ring.
 var ringNodes=plume.userData.ringNodes||[];
 for(var ri=0;ri<ringNodes.length&&ri+1<layout.length;ri++){
  ringNodes[ri].position.x=layout[ri+1].x;
  ringNodes[ri].position.z=layout[ri+1].z;
 }
 return true;
}
/* Real-time emission/absorption approximation: ray-march inside ONE
 * bounding proxy, not overlaid luminous polygon walls. The near field
 * remains the nine source-aligned GPU gas streams. No CFD claim. */
// One ray integral per firing bell. The dense core scale stays available
// to the ground model. The optical envelope follows free expansion. A
// sheared, tapered box bounds the integral even at large gimbal angles.
var VOLUME_VERT=`
varying vec3 vLocal;
uniform float uExitFrac,uLength,uWidth;
uniform vec2 uBend;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
 float a=.5-position.y;
 vLocal=position;
 vLocal.xz=vLocal.xz*mix(uExitFrac,1.,a)+uBend*(a*uLength/uWidth);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(vLocal,1.);
 #include <logdepthbuf_vertex>
}`;
var VOLUME_FRAG=`
precision highp float;
varying vec3 vLocal;
uniform vec3 uEye;
uniform float uAdvect,uDensity,uThrottle,uLength,uWidth,uSteps,uSeed;
uniform float uShockStrength,uShockSpacingM,uVacuum,uExitFrac,uGroundDistM,uShear;
uniform vec2 uBend;
#include <common>
#include <logdepthbuf_pars_fragment>
// A continuous convected field. Radial waves and longitudinal eddies
// have different scales but advect together with the exhaust.
float hash12(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),
            mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);
}
void main(){
 #include <logdepthbuf_fragment>
 vec3 rd=normalize(vLocal-uEye);
 // Intersect six planes in sheared coordinates. A tight integration
 // interval keeps even a four-step distant sample on the exit plane.
 vec2 bend=uBend*uLength/uWidth;
 vec2 o=uEye.xz-bend*(.5-uEye.y),v=rd.xz+bend*rd.y;
 float taper=.5*(1.-uExitFrac);
 vec4 dist=vec4(.5*uExitFrac+taper*(.5-uEye.y))-vec4(o,-o);
 vec4 rate=vec4(v,-v)+taper*rd.y;
 vec4 hit=dist/(rate+vec4(1.e-8));
 vec4 nearT=mix(hit,vec4(-1.e7),greaterThanEqual(rate,vec4(0.)));
 vec4 farT=mix(vec4(1.e7),hit,greaterThanEqual(rate,vec4(0.)));
 vec2 caps=(vec2(-.5,.5)-uEye.y)/(rd.y+1.e-8);
 float begin=max(max(0.,min(caps.x,caps.y)),max(max(nearT.x,nearT.y),max(nearT.z,nearT.w)));
 float end=min(max(caps.x,caps.y),min(min(farT.x,farT.y),min(farT.z,farT.w)));
 if(end<=begin)discard;
 float ds=(end-begin)/uSteps;
 float opticalStep=ds*length(rd*vec3(uWidth,uLength,uWidth));
 vec3 accum=vec3(0.);float trans=1.;
 float flow=mod(uAdvect,1024.)*2.7;
 for(int i=0;i<28;i++){
  if(float(i)>=uSteps||trans<.012)break;
  float tRay=begin+(float(i)+.5)*ds;
  float axial=clamp(.5-uEye.y-rd.y*tRay,0.,1.);
  float distanceM=axial*uLength;
  if(distanceM>uGroundDistM+.45)continue;
  float span=mix(uExitFrac,1.,axial);
  vec2 uv=(o+v*tRay)*2./span;
  float shear=(.22+.78*smoothstep(0.,.24,axial))*uShear;
  // Convect fine shear streaks faster than the rolling boundary.
  float adv=distanceM*1.18-flow*(1.48+.57*uThrottle);
  float outerFlow=smoothstep(.025,.44,axial)*(1.-.68*uVacuum);
  float roll=noise2(vec2(adv*.43+flow*.29,uSeed+uv.y*1.6))-.5;
  uv+=outerFlow*shear*vec2(.39*roll,.23*sin(adv*.52+roll*4.+uSeed));
  uv+=.20*shear*vec2(sin(adv*.71+uSeed),cos(adv*.49-uSeed));
  float r=length(uv); if(r>1.)continue;
  vec2 eddy=vec2(uv.x*2.5+uv.y*1.7+uSeed*7.,adv+uv.y*.83);
  float billow=noise2(eddy);
  float filament=noise2(eddy*vec2(3.9,2.57)+billow*1.95);
  float shred=noise2(eddy*vec2(15.,3.1)+2.6*filament);
  float n=.48*billow+.32*filament+.20*shred-.5;
  // Compression/expansion fronts intersect off axis, giving oblique
  // cells instead of parallel bands. Pressure matching removes them.
  float phase=distanceM*6.2831853/max(uShockSpacingM,.5)+n*.7;
  float shock=uShockStrength*pow(0.5+0.5*sin(distanceM*6.2831853/max(uShockSpacingM,.5)+n*.7+r*3.9),5.);
  shock=(shock+uShockStrength*pow(.5+.5*sin(phase-r*3.9),5.))*exp(-distanceM/max(3.45*uShockSpacingM,1.))*.72;
  float mixLayer=smoothstep(.14,.78,r)*outerFlow;
  float radius=.53-.078*axial+(.78+mixLayer*.43)*shear*n-.12*shock;
  radius+=outerFlow*.18*roll;
  float rr=r/max(.2,radius);
  float core=exp(-2.25*rr*rr);
  float mixGas=core*(1.-smoothstep(.68,1.,r))*(max(.0,1.+2.6*n*shear));
  float tail=(1.-smoothstep(.42+.32*n+.17*roll,.998,axial))/(1.+2.15*axial);
  // Conservation of mass in the expanding stream. Integrated column
  // density falls with radius even when several plumes overlap.
  float dilution=pow(uExitFrac/span,1.68*uVacuum);
  float density=uDensity*mixGas*tail*dilution*(1.+1.05*shock);
  density*=1.-smoothstep(uGroundDistM-.15,uGroundDistM+.45,distanceM);
  // Oxygen entrainment breaks up the luminous outer mixing layer.
  float entrain=mixLayer*clamp(.57-1.6*n-.52*roll,0.,1.);
  density*=1.-.81*entrain;
  float hot=clamp(.44+core*.64-.78*axial+.54*shock+shear*n*1.42-.25*entrain,0.,1.);
  vec3 ember=vec3(.65,.082,.023);
  vec3 rgb=mix(ember,vec3(1.,.465,.099),smoothstep(.04,.66,hot));
  rgb=mix(rgb,vec3(1.,.993,.932),smoothstep(.58,1.,hot));
  rgb=mix(rgb,vec3(.6,.69,.86)+hot*vec3(.39,.25,.14),uVacuum*.88);
  float opacity=1.-exp(-max(0.,density)*opticalStep*(.82+1.08*uThrottle));
  accum+=trans*opacity*rgb;trans*=1.0-opacity;
 }
 float alpha=1.-trans;if(alpha<.002)discard;
 gl_FragColor=vec4(accum/alpha,alpha);
}`;

// Optical radii in metres. Empirical mixing angles, not a CFD solution.
/* root290 tiny-fire root cause (owner log 2026-12-29, dragon view,
 * MECO T+144 / sep T+148 / boostback T+170, alt 108 km): the vacuum
 * term length*.49*rare^2 widened the optical box to 52.2 m at 108 km
 * (16.5 deg half-angle) while the owner straight-plume bound keeps the
 * dense plume at 4.97 m / 1.32 deg. The shader then applied mass
 * dilution pow(uExitFrac/span,1.68*uVacuum) for that 52 m envelope:
 * density fell to 18% at 4.4 m, 8% at 8.8 m and 0.8% at mid-plume, so
 * the 87.8 m MVac/Merlin plume rendered as a ~5-9 m luminous stub at
 * separation/boostback. Rarefaction is already carried by dense
 * density altitude falloff and the (1-.36*rare) factor below; the
 * envelope must stay the bounded straight plume (soft edge only:
 * 1.61x dense width + .028*length), so dilution now describes the
 * plume actually drawn. Sea-level width is unchanged (rare=0). */
function jetEnvelope(d,length,throttle,seed,speedRelMps){
 var rare=d.vacuumFactor||0,exit=d.exitDiameterM||.92;
 var edge=exit*1.54;
 var width=Math.max(edge,d.engineWidthM*1.61+length*.028);
 var air=Math.pow(1-rare,4),mach=Math.abs(speedRelMps||0)/310;
 return {widthM:width,exitFrac:edge/width,
  density:d.density*(.05+.95*throttle)*(1-.36*rare),
  shear:Math.min(1.42,(.78+.36*throttle+Math.min(.34,.055*mach*mach*air))*(1-.63*rare)),
  seed:seed};
}
/* Projected-size adaptivity for the raymarched volumes (detail only:
 * thrust, plume dimensions, density and colour are untouched). The
 * governor tier sets the CLOSE-UP step count; when the whole plume is
 * small on screen fewer steps integrate the same column, and below
 * ~80 px the nine nozzle jets are a merged root the main volume
 * already covers, so they are not drawn at all. Full tier steps at
 * >=400 px projected plume height, minimum 6 main / 4 nozzle steps
 * at <=60 px, log-interpolated between (perceptual, not linear).
 * prev carries {px, nozzleVisible} between frames: the projected
 * height is exponentially smoothed (fast attack when approaching so
 * close-up quality returns immediately, slower release) and nozzle
 * visibility has an 80/105 px hysteresis band, so neither steps nor
 * jets pop on camera jitter or the plume's own length wobble.
 * Pure and exported for the node suite. */
var VOLUME_FULL_PX=400,VOLUME_MIN_PX=60,NOZZLE_HIDE_PX=80,NOZZLE_SHOW_PX=105;
function adaptVolumeSteps(projectedPx,tierSteps,nozzle,prev,activeJets){
 /* batch112 */
 var tier=Math.max(1,Math.round((Number(tierSteps)||1)/Math.sqrt(Math.max(1,(Number(activeJets)||9)/9))));
 var min=Math.min(tier,nozzle?4:6);
 var px=Number(projectedPx);
 if(!Number.isFinite(px)||px<=0)return {steps:tier,nozzleVisible:true,px:prev&&Number.isFinite(prev.px)?prev.px:null};
 var smoothed=px;
 if(prev&&Number.isFinite(prev.px)&&prev.px>0){
  var alpha=px>prev.px?0.5:0.15;
  smoothed=prev.px+(px-prev.px)*alpha;
 }
 var t=(Math.log(smoothed)-Math.log(VOLUME_MIN_PX))/(Math.log(VOLUME_FULL_PX)-Math.log(VOLUME_MIN_PX));
 t=t<0?0:t>1?1:t;
 var steps=Math.round(min+(tier-min)*t);
 var nozzleVisible=prev&&prev.nozzleVisible===false?smoothed>NOZZLE_SHOW_PX:smoothed>=NOZZLE_HIDE_PX;
 return {steps:steps,nozzleVisible:nozzleVisible,px:smoothed};
}
/* Projected plume height in device px for a volume mesh: world
 * length of the plume column (the main volume's length, recovered
 * for a nozzle jet via the group's live dimensions) over camera
 * distance, through the vertical focal length. Returns null when
 * the camera or transforms cannot support the estimate — callers
 * then keep full tier steps (fail closed, never degrade blind). */
function projectedPlumePx(mesh,camera,renderer,eyeWorld){
 try{
  var m=mesh.matrixWorld&&mesh.matrixWorld.elements;
  if(!m||!camera||!eyeWorld)return null;
  var ownLength=mesh.material.uniforms.uLength.value;
  var plumeLength=ownLength;
  var live=mesh.parent&&mesh.parent.userData&&mesh.parent.userData.liveVolumeDimensions;
  if(live&&live.proxyLengthM>0)plumeLength=live.proxyLengthM;
  if(!(ownLength>0)||!(plumeLength>0))return null;
  var worldLength=Math.hypot(m[4],m[5],m[6])*(plumeLength/ownLength);
  var dist=Math.hypot(eyeWorld.x-m[12],eyeWorld.y-m[13],eyeWorld.z-m[14]);
  if(!(worldLength>0)||!(dist>0))return null;
  var viewportH=(camera.userData&&camera.userData.renderViewportHeight)||
   (renderer&&renderer.domElement&&renderer.domElement.height)||
   (typeof innerHeight==='number'?innerHeight:0);
  if(!(viewportH>0))return null;
  var focal=viewportH/(2*Math.tan(((camera.fov||60)*Math.PI)/360));
  return worldLength*focal/Math.max(1,dist-worldLength/2);
 }catch(e){return null;}
}
function createExhaustVolume(T,nozzle,geometry){
 if(!T.BoxGeometry||!T.Vector3||!T.Points||!T.NormalBlending)return null;
 var material=new T.ShaderMaterial({vertexShader:VOLUME_VERT,fragmentShader:VOLUME_FRAG,
 uniforms:{uEye:{value:new T.Vector3()},uShear:{value:1},uAdvect:{value:0},uDensity:{value:1},uThrottle:{value:0},uLength:{value:1},uWidth:{value:1},uNear:{value:7},uSteps:{value:16},uNozzle:{value:nozzle?1:0},uSeed:{value:0},uShockStrength:{value:1},uShockSpacingM:{value:4.7},uVacuum:{value:0},uExitFrac:{value:0.42},uGroundDistM:{value:1e6},uDenseLength:{value:1},uBend:{value:new T.Vector2()}},
 transparent:true,depthTest:true,depthWrite:false,side:T.FrontSide,blending:T.NormalBlending,fog:false});
 material.userData.sideFlip=true; /* onBeforeRender flips Front<->Back inside the plume: warmup precompiles both, needed-only */
 var mesh=new T.Mesh(geometry||new T.BoxGeometry(1,1,1),material);mesh.name=nozzle?'continuous Merlin nozzle flame':'integrated luminous exhaust gas';mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=nozzle?9:0; /* above limb/clouds: no depth write */
 var stepState=null;
 mesh.onBeforeRender=function(renderer,scene,camera){
  var eye=material.uniforms.uEye.value;getWorldPosition98(camera,eye);
  var eyeWorld={x:eye.x,y:eye.y,z:eye.z};
  worldToLocal98(mesh,eye);
  var u=material.uniforms,a=.5-eye.y,r=.5*(u.uExitFrac.value+(1-u.uExitFrac.value)*a);
  var b=u.uBend.value,k=a*u.uLength.value/u.uWidth.value;
  var inside=a>0&&a<1&&Math.abs(eye.x-b.x*k)<r&&Math.abs(eye.z-b.y*k)<r;
  var side=inside?T.BackSide:T.FrontSide;if(material.side!==side){material.side=side;material.needsUpdate=true;}
  var mobile=globalThis.UniverseRuntime?.constrained; /* batch159 */
  var quality=globalThis.UniverseRuntime?.effects();
  var tierSteps=quality?(nozzle?quality.nozzleSteps:quality.fireSteps):(nozzle?(mobile?8:14):(mobile?16:28));
  /* effects() is null in exact-QA mode: keep the fixed fallback
   * steps and every nozzle jet so QA frames stay deterministic. */
  if(!quality){material.uniforms.uSteps.value=tierSteps;stepState=null;
   if(!nozzle&&mesh.parent&&mesh.parent.userData)mesh.parent.userData.nozzleVolumesSuppressed=false;return;}
  var budget=adaptVolumeSteps(projectedPlumePx(mesh,camera,renderer,eyeWorld),tierSteps,nozzle,stepState,globalThis.__UniverseActiveJets||mesh.parent?.userData?.activeEngines); /* batch112 total across Heavy groups */
  stepState=budget;
  material.uniforms.uSteps.value=budget.steps;
  mesh.userData.stepBudget=budget;
  if(!nozzle){
   /* The main volume owns nozzle-jet suppression: a hidden jet
    * never gets its own onBeforeRender, so it could not re-show
    * itself. The flag is honoured by updateNozzleVolumes (which
    * re-asserts visibility every frame); toggling here too makes
    * the change land this frame where the render list allows. */
   var group=mesh.parent;
   if(group&&group.userData){
    group.userData.nozzleVolumesSuppressed=!budget.nozzleVisible;
    var jets=group.userData.nozzleVolumes||[];
    for(var i=0;i<jets.length;i++)jets[i].visible=!!jets[i].userData.active&&budget.nozzleVisible;
   }
  }
 };
 return mesh;
}
function createNozzleVolumes(T,group,stage,volume){
 if(!volume)return;
 var count=stage==='s2'?1:9,anchors=[],jets=[];
 for(var i=0;i<count;i++){
  var a=(i-1)*Math.PI/4;
  anchors.push({x:i?0.95*Math.cos(a):0,y:0,z:i?0.95*Math.sin(a):0}); // authored V60 Merlin ring radius (polish29 GLB audit); validated markers override
  var jet=createExhaustVolume(T,true,volume.geometry);
  if(jet){jet.name+=' '+(i+1);group.add(jet);jets.push(jet);}
 }
 group.userData.nozzleAnchors=anchors;group.userData.nozzleVolumes=jets;
}
function updateNozzleVolumes(plume,profile,advect,drop,lengthScale,ignitionAge){
 var jets=plume.userData.nozzleVolumes||[],anchors=plume.userData.nozzleAnchors||[];
 var active=Array.isArray(profile.activeNozzleIds)?profile.activeNozzleIds:activeNozzles(profile.engines),d=profile.denseVolume; /* deep-local-160 actual firing nozzles, not count habit */
 if(!d)return;
 // MVac width comes from the profile itself (2.7 m exit, pressure
 // ratio, owner bound — polish29); the old 1.7x stage multiplier is
 // retired. Callers pass stage:'s2' for the upper-stage profile;
 // updatePlume's fallback rebuilds with the plume's own stage.
 var fill=Number.isFinite(lengthScale)?lengthScale:1;
 for(var i=0;i<jets.length;i++){
  var jet=jets[i],p=anchors[i];jet.userData.active=!!p&&active.indexOf(i)>=0;
  jet.visible=jet.userData.active;if(!jet.userData.active)continue;
  // The validated marker is the exit plane, not a detached particle
  // origin. Each plume runs the full luminous length, straight from
  // its own nozzle, with a per-engine length/width flicker so the
  // nine never pulse in lockstep.
  var ep=profile.enginePlumes?.[i];
  var throttle=clamp01(Math.min(ep?.throttle??profile.throttle,plume.userData.spool));
  var length=ep?.lengthM>0?ep.lengthM:d.engineLengthM; // per-engine health/feed length from the solver
  var seed=(profile.seed||0)*4.79+i*.731;
  length*=fill*(1+.029*Math.sin(advect*2.3+seed));
  var cell=ep||d;
  var dir=ep?.direction;
  var bendX=profile.bendX||0,bendZ=profile.bendZ||0;
  if(dir&&dir[1]<-.5){bendX=dir[0]/-dir[1];bendZ=dir[2]/-dir[1];}
  var optics=jetEnvelope(d,length,throttle,seed,profile.speedRelMps);
  var width=optics.widthM;
  jet.position.set(p.x,drop+p.y-length/2,p.z);jet.scale.set(width,length,width);
  setUniforms(jet,{uAdvect:advect,uDensity:optics.density,uShear:optics.shear,uThrottle:throttle,
    uLength:length,uWidth:width,uSeed:seed,uShockStrength:cell.shockStrength||0,
    uShockSpacingM:cell.diamondSpacingM||4.7,uVacuum:d.vacuumFactor||0,
    uExitFrac:optics.exitFrac,uGroundDistM:Math.min(length+10,(profile.altitudeM||0)+1.7),
    uBend:[bendX,bendZ]});
 }
}
function createPlume(T, opts) {
  var o = opts || {};
  var drop = Number.isFinite(o.drop) ? o.drop : 4;
  var group = new T.Group();
  group.name = 'flame plume';
  group.userData.isFlamePlume = true;
  group.userData.three = T;
  group.userData.drop = drop;
  group.userData.stage = o.stage || 's1';
  // The merged widening column volume is retired (owner direction
  // 2026-12-12): the mesh stays only as the shared geometry donor
  // for the per-engine straight plumes and is never shown.
  var gasVolume=createExhaustVolume(T);if(gasVolume){gasVolume.visible=false;group.add(gasVolume);group.userData.gasVolume=gasVolume;createNozzleVolumes(T,group,o.stage,gasVolume);}
  /* deep-local-160 vent/leak jets: shared plume family, instanced,
   * created with the plume so pad-settle warmup precompiles it. */
  var _Plumes=(typeof globalThis!=='undefined'&&globalThis.UniversePlumes)||null;
  var ventRig=_Plumes?_Plumes.createInstancedRig(T,8,'vent/leak gas jets (shared plume family)'):null;
  if(ventRig){group.add(ventRig.mesh);group.userData.ventRig=ventRig;}
  // Live Three.js has the volume pipeline. Do not allocate the old
  // texture meshes, glow, ignition ring or nozzle sprites alongside it.
  if(gasVolume){
    group.userData.prevVisible=false;group.userData.ignitionT=0;
    group.visible=false;return group;
  }
  var nozzleGas=createNozzleParticles(T,o.stage,drop);
  if(nozzleGas){group.add(nozzleGas);group.userData.nozzleGas=nozzleGas;}
  // Width is now the tip DIAMETER (profile.widthM): the cone scales
  // are radius = diameter / 2, so the geometry radii are fractions
  // of the tip diameter — 0.45 at the nozzle (4-6 m wide at the
  // nozzles on a 10 m tip), 1.0 at the tip.
  var outer = new T.Mesh(
    new T.CylinderGeometry(0.45, 1.0, 1, 32, 24, true),
    plumeMaterial(T, 0xffc040, 0xff7300, 0xbf1500, 0.8, 0, 0.35));
  outer.name = 'flame plume outer';
  outer.frustumCulled = false;
  // Core: shorter, brighter white-yellow Mach core — strongest diamonds.
  // fadeStart 0.12: the core stays bright through ~90% of its length,
  // so the landing-burn bright core READS as its 30-46 m, not ~10 m.
  var core = new T.Mesh(
    new T.CylinderGeometry(0.42, 1.0, 1, 24, 16, true),
    plumeMaterial(T, 0xfffbe0, 0xffd95a, 0xff8000, 1.0, 7.3, 0.12));
  core.name = 'flame plume core';
  core.frustumCulled = false;
  // Sheath: wider, slower, more transparent billowing envelope around
  // the plume — the turbulent outer gas that makes the column look
  // like fire instead of a solid cone. No diamonds of its own.
  var sheath = new T.Mesh(
    new T.CylinderGeometry(0.50, 1.15, 1, 24, 16, true),
    plumeMaterial(T, 0xffb060, 0xe85d00, 0x8f1a00, 0.0, 3.1, 0.45));
  sheath.name = 'flame plume sheath';
  sheath.frustumCulled = false;
  // Tongue cones (v7 — the silhouette is still a straight column):
  // two extra plume layers, offset sideways from the axis with
  // different seeds, lengths and widths, so the composite outline
  // reads as lobes and tongues instead of one set of parallel
  // lines. They share the plume material (same video texture, same
  // Mach-diamond count and phase, so the banding reinforces instead
  // of washing out) and wander laterally with the flicker in
  // updatePlume, so the silhouette never settles into a symmetric
  // tube. Their radii are smaller than the outer cone's, so they
  // read as side lobes, not a second column.
  var tongueA = new T.Mesh(
    new T.CylinderGeometry(0.50, 1.0, 1, 24, 16, true),
    plumeMaterial(T, 0xffc040, 0xff7300, 0xbf1500, 0.8, 11.7, 0.35));
  tongueA.name = 'flame plume tongue A';
  tongueA.frustumCulled = false;
  var tongueB = new T.Mesh(
    new T.CylinderGeometry(0.50, 1.0, 1, 24, 16, true),
    plumeMaterial(T, 0xffb060, 0xe85d00, 0x8f1a00, 0.8, 5.9, 0.45));
  tongueB.name = 'flame plume tongue B';
  tongueB.frustumCulled = false;
  // Base glow: soft fireball light at the nozzle.
  var glow = new T.Sprite(new T.SpriteMaterial({
    map: glowTexture(T), color: 0xffc46b, transparent: true, opacity: 0,
    depthWrite: false, blending: T.AdditiveBlending
  }));
  glow.name = 'flame plume glow';
  // Octaweb ring: the 9 Merlins show as 8 bright nodes in a ring at
  // the nozzle plane in the first instant at ignition (SpaceX slow-mo
  // reference, V1), before the exhausts merge into one column. 8
  // additive glow sprites on the authored octaweb radius (0.95 m in
  // the V60; the real vehicle ring is ~1.2 m — polish29 audit); updatePlume shows them only for the first 1.5 s
  // of a 9-engine burn, fading as the column forms. A 1-engine
  // landing burn has no ring.
  var ring = new T.Group();
  ring.name = 'flame plume octaweb ring';
  ring.visible = false;
  var ringNodes = [];
  var ringTex = glowTexture(T);
  /* Shared ring material (deferred-crash item 12): all eight
   * octaweb nodes carry identical opacity every frame, so one
   * material/program serves the ring instead of eight. */
  var ringMaterial = new T.SpriteMaterial({
    map: ringTex, color: 0xfff2c0, transparent: true, opacity: 0,
    depthWrite: false, blending: T.AdditiveBlending
  });
  for (var ri = 0; ri < 8; ri++) {
    var node = new T.Sprite(ringMaterial);
    node.name = 'flame plume octaweb node';
    node.frustumCulled = false;
    var ra = (ri / 8) * Math.PI * 2;
    node.position.set(Math.cos(ra) * 0.95, 0, Math.sin(ra) * 0.95); // authored Merlin ring; setNozzleAnchors re-seats on validated markers
    node.scale.set(0.9, 0.9, 1);
    ring.add(node);
    ringNodes.push(node);
  }
  group.add(outer);
  group.add(core);
  group.add(sheath);
  group.add(tongueA);
  group.add(tongueB);
  group.add(glow);
  group.add(ring);
  // Base spread disc: the flat sheet of flame spreading outward along
  // the deck where the exhaust hits it (defect 7). A flat disc alone
  // would be edge-on and invisible from the chase camera — the vertex
  // flare does the spreading in the side view; this disc is the
  // bright spreading sheet at the deck itself, visible from above
  // and at an angle, and it is what the pad/plan cameras see. It is
  // positioned live by updatePlume just above the deck (local y =
  // drop - altitudeM - 0.2) and scaled to the profile's
  // baseSpreadM, so it tracks the ground under the rocket as it
  // climbs and fades with the pad factor.
  var spread = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ map: glowTexture(T), transparent: true,
      opacity: 0, depthWrite: false, blending: T.AdditiveBlending,
      side: T.DoubleSide }));
  spread.name = 'flame plume base spread';
  spread.rotation.x = -Math.PI / 2;
  spread.frustumCulled = false;
  spread.visible = false;
  group.add(spread);
  /* batch120 ground wall-jet sheet: camera-facing wide flat sprite
     at deck level so impingement reads from side/chase views where
     the horizontal disc is edge-on invisible. */
  var sheet = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(T),
    color: 0xffb37a, transparent: true, opacity: 0, depthWrite: false,
    blending: T.AdditiveBlending }));
  sheet.name = 'flame plume ground sheet';
  sheet.frustumCulled = false; sheet.visible = false; sheet.renderOrder = 9;
  group.add(sheet);
  [outer,core,sheath,tongueA,tongueB,glow,spread].forEach(function(m){m.renderOrder=9;});
  ringNodes.forEach(function(m){m.renderOrder=10;}); /* batch111 TEA-TEB flash above jets */
  group.userData.outer = outer;
  group.userData.core = core;
  group.userData.sheath = sheath;
  group.userData.tongueA = tongueA;
  group.userData.tongueB = tongueB;
  group.userData.glow = glow;
  group.userData.spread = spread;
  group.userData.sheet = sheet;
  group.userData.ring = ring;
  group.userData.ringNodes = ringNodes;
  group.userData.prevVisible = false;
  group.userData.ignitionT = 0;
  group.visible = false;
  return group;
}

function setUniforms(mesh, vals) {
  var u = mesh && mesh.material && mesh.material.uniforms;
  if (!u) return;
  for (var k in vals) if (u[k]){if(u[k].value&&u[k].value.isVector2)u[k].value.set(vals[k][0],vals[k][1]);else u[k].value = vals[k];}
}

/* Apply a live profile to a plume group. `time` is the mission clock
 * (st.t) so the flicker is deterministic per snapshot. Returns the
 * applied dimensions, or {visible:false} when the engines are off. */
/* deep-local-160 vent/leak jets on the shared family rig. Each jet:
 * {x,y,z, dir:[x,y,z] exhaust direction, state: ventState}. Actual
 * component location supplied by the caller from spine summaries. */
function updateVentJets(plume, ventJets, time) {
  var rig = plume.userData.ventRig, T = plume.userData.three;
  var Plumes = (typeof globalThis !== 'undefined' &&
    globalThis.UniversePlumes) || null;
  if (!rig || !T || !Plumes) return 0;
  var jets = Array.isArray(ventJets) ? ventJets.slice(0, rig.capacity) : [];
  var m = new T.Matrix4(), q = new T.Quaternion(),
    pos = new T.Vector3(), scl = new T.Vector3(),
    dir = new T.Vector3(), zAxis = new T.Vector3(0, 0, 1);
  var j = 0;
  for (var i = 0; i < jets.length; i++) {
    var jet = jets[i], st = jet && jet.state;
    if (!st || !(st.lengthM > 0)) continue;
    dir.set(jet.dir[0], jet.dir[1], jet.dir[2]);
    if (!(dir.lengthSq() > 0)) continue;
    dir.normalize();
    q.setFromUnitVectors(zAxis, dir);
    pos.set(jet.x || 0, jet.y || 0, jet.z || 0);
    var w = Math.max(0.03, (st.widthM || 0.1) / 2);
    scl.set(w, w, st.lengthM);
    m.compose(pos, q, scl);
    rig.mesh.setMatrixAt(j, m);
    Plumes.packInstance(rig, j, st);
    j++;
  }
  Plumes.finishRig(rig, j, time);
  return j;
}

function updatePlume(plume, profile, time) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return null;
  var drop = plume.userData.drop || 0;
  var t = Number(time) || 0;
  /* batch107 spool transient */
  var _spoolDt = plume.userData.spoolT == null || t < plume.userData.spoolT ? 1/60 : t - plume.userData.spoolT;
  plume.userData.spoolT = t;
  var _target = profile && profile.visible ? profile.throttle : 0;
  var _spool = plume.userData.spool || 0;
  _spool += (_target - _spool) * (1 - Math.exp(-_spoolDt / (_target > _spool ? 0.10 : 0.22)));
  if (_target === 0 && _spool < 0.01) _spool = 0;
  plume.userData.spool = _spool;
  var _tailOff = false;
  if ((!profile || !profile.visible) && _spool > 0.01 && plume.userData.lastProfile &&
      !plume.userData.glbFailed && plume.userData.glbSource !== 'pending') {
    profile = Object.assign({}, plume.userData.lastProfile,
      { visible: true, throttle: _spool, baseSpreadOpacity: 0, baseSpreadFactor: 0 });
    _tailOff = true;
  }
  if (plume.userData.glbFailed || plume.userData.glbSource === 'pending' || !profile || !profile.visible) {
    /* deep-local-160: a leak/vent with engines off still jets gas
     * at its actual location; only the vent rig shows. */
    var _vents = (!plume.userData.glbFailed && profile &&
      Array.isArray(profile.ventJets)) ? profile.ventJets : [];
    var _ventCount = updateVentJets(plume, _vents, t);
    plume.visible = _ventCount > 0;
    if (_ventCount > 0) {
      for (const _m of [plume.userData.outer, plume.userData.core,
        plume.userData.sheath, plume.userData.tongueA,
        plume.userData.tongueB, plume.userData.glow])
        if (_m) _m.visible = false;
      for (const _j of (plume.userData.nozzleVolumes || []))
        _j.visible = false;
      if (plume.userData.gasVolume) plume.userData.gasVolume.visible = false;
    }
    plume.userData.prevVisible = false;
    plume.userData.flowTime=null;plume.userData.flowPhase=0;
    plume.userData.motionTime=null;plume.userData.motionPhase=0;
    if(plume.userData.nozzleGas)plume.userData.nozzleGas.visible=false;
    if (plume.userData.ring) plume.userData.ring.visible = false;
    if (plume.userData.spread) plume.userData.spread.visible = false;
    if (plume.userData.sheet) plume.userData.sheet.visible = false;
    // Engines off: pause the video skin too — it resumes on ignition.
    var vel0 = plume.userData.videoEl;
    if (vel0 && !vel0.paused) { try { vel0.pause(); } catch (e) {} }
    return { visible: false, lengthM: 0, widthM: 0, ventJets: _ventCount };
  }
  /* No fake fallback (2026-12-10): when the GLB plume failed to load the
     plume stays hidden — the shader cylinders are never rendered as a
     substitute. updatePlume returns invisible until a real GLB is attached. */
  if (plume.userData.glbFailed && !plume.userData.gasVolume) {
    plume.visible = false;
    plume.userData.prevVisible = false;
    return { visible: false, lengthM: 0, widthM: 0 };
  }
  // Ignition detection: the first visible frame after being off starts
  // the clock for the octaweb ring. Driven by the live visible
  // transition, not scripted to mission time.
  if (!_tailOff && (!plume.userData.prevVisible || t < plume.userData.ignitionT)) plume.userData.ignitionT = t;
  if (!_tailOff) plume.userData.lastProfile = profile;
  plume.userData.prevVisible = !_tailOff; /* batch107 tail-off is not a burn: re-ignition flashes ring again */
  // Turbulent length/width wobble: two incommensurate flicker modes, so
  // the flame never repeats a canned loop. Amplitude grows with live
  // throttle — a full-thrust plume surges ±10% in length, a throttled
  // one barely trembles.
  var lastMotion=plume.userData.motionTime;
  if(lastMotion==null || t<lastMotion)plume.userData.motionPhase=t*profile.flickerHz;
  else plume.userData.motionPhase+=(t-lastMotion)*profile.flickerHz;
  plume.userData.motionTime=t;
  var motion=plume.userData.motionPhase+(profile.seed||0)*0.6180339887; /* per-core flicker phase, Heavy cores not in lockstep */
  var wob = 0.4 + 0.6 * profile.throttle;
  var f1 = Math.sin(motion * 2 * Math.PI * 0.9);
  var f2 = Math.sin(motion * 2 * Math.PI * 1.7 + 1.3);
  var len = profile.lengthM * (1 + (0.09 * f1 + 0.05 * f2) * wob);
  var wid = profile.widthM * (1 + 0.06 * f1 * wob);
  var coreLen = profile.coreLengthM * (1 + 0.09 * f1 * wob);
  var coreWid = profile.coreWidthM * (1 + 0.06 * f2 * wob);
  var sheathLen = len * 1.15;
  var sheathWid = wid * (1.6 + 0.35 * profile.throttle);
  var outer = plume.userData.outer;
  var core = plume.userData.core;
  var sheath = plume.userData.sheath;
  var glow = plume.userData.glow;
  var turb = profile.turbulenceAmp == null ? 0 : profile.turbulenceAmp;
  var billow = profile.billow == null ? 0 : profile.billow;
  var flow = profile.flowSpeed == null ? 1 : profile.flowSpeed;
  // Integrate flow phase instead of multiplying absolute time by changing throttle.
  var last = plume.userData.flowTime;
  if(last == null || t < last) plume.userData.flowPhase = 0;
  else plume.userData.flowPhase += (t-last)*flow;
  plume.userData.flowTime = t;
  var advect = plume.userData.flowPhase;
  var volume=plume.userData.gasVolume;
  var gas=plume.userData.nozzleGas;
  if(!volume){
  if(gas){gas.visible=true;setUniforms(gas,{uThrottle:profile.throttle,uEngines:profile.engines,uActiveMask:Array.isArray(profile.activeNozzleIds)?profile.activeNozzleIds.reduce(function(a,i){return a+Math.pow(2,i);},0):-1,uAdvect:advect,uFill:clamp01((t-plume.userData.ignitionT)*8),uEnergy:0.48+0.26*profile.throttle,uExpansion:1+1.5*(1-Math.exp(-profile.altitudeM/25000)),uLength:Math.min(profile.coreLengthM*.55, (7+10*profile.throttle)*(1+.4*(1-Math.exp(-profile.altitudeM/40000))))});}
  [outer,core,sheath,plume.userData.tongueA,plume.userData.tongueB].forEach(function(m){if(m)setUniforms(m,{uDensity:profile.density||1,uRadiant:profile.radiantPower||1,uAdvect:advect,uMotion:motion});});
  }
  // Base spread (defect 7): 0..1, live thrust x deck proximity.
  var spreadFactor = profile.baseSpreadFactor == null ? 0 : profile.baseSpreadFactor;
  var spreadM = profile.baseSpreadM == null ? 0 : profile.baseSpreadM;
  var spreadOpacity = profile.baseSpreadOpacity == null ? 0 : profile.baseSpreadOpacity;
  // Real-fire video skin: playback rate and brightness follow LIVE
  // throttle (videoTextureParams). The video is only the surface —
  // the plume's length/width/brightness stay on the profile above.
  // A paused video resumes here so ignition always restarts the skin.
  var vel = plume.userData.videoEl;
  if(volume&&vel&&!vel.paused)vel.pause();
  if(!volume){
  if (vel) {
    var vp = videoTextureParams(profile);
    if (Math.abs(vel.playbackRate - vp.playbackRate) > 0.01) {
      try { vel.playbackRate = vp.playbackRate; } catch (e) {}
    }
    if (vel.paused) { var pp = vel.play(); if (pp && pp.catch) pp.catch(function () {}); }
    var vb = vp.brightness;
    [outer, core, sheath, plume.userData.tongueA, plume.userData.tongueB].forEach(function (m) {
      var u = m && m.material && m.material.uniforms;
      if (u && u.uVideoBright) u.uVideoBright.value = vb;
    });
  }
  if (outer) {
    /* widthM is the tip DIAMETER: the cone scale is the radius. */
    outer.scale.set(wid / 2, len, wid / 2);
    outer.position.y = drop - len / 2;
    setUniforms(outer, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.opacity * 0.65, uPlumeLength:len,uNearReveal:7,uFlicker: profile.flickerHz,
      /* The outer plume is ~105 m long, so it gets its own knot count
       * at the same 4.7 m spacing (22 knots), not the core count —
       * sharing the core count would stretch its spacing to ~10 m. */
      uDiamonds: profile.outerDiamonds != null ? profile.outerDiamonds : profile.machDiamonds,
      uFlow: flow,
      uTurb: turb, uBillow: billow, uSpread: spreadFactor });
  }
  if (core) {
    core.scale.set(coreWid / 2, coreLen, coreWid / 2);
    core.position.y = drop - coreLen / 2;
    setUniforms(core, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.coreOpacity, uPlumeLength:coreLen,uNearReveal:5,uFlicker: profile.flickerHz,
      /* The core gets the FULL knot count over its own length: 11
       * knots over the 50 m core = 4.7 m spacing, the measured
       * Merlin spacing. (v4 halved the count, which doubled the
       * spacing to ~9 m.) */
      uDiamonds: profile.machDiamonds, uFlow: flow * 1.4,
      uTurb: turb * 0.55, uBillow: billow * 0.5, uSpread: spreadFactor * 0.4 });
  }
  if (sheath) {
    sheath.scale.set(sheathWid / 2, sheathLen, sheathWid / 2);
    sheath.position.y = drop - sheathLen / 2;
    setUniforms(sheath, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.sheathOpacity * 0.65, uPlumeLength:sheathLen,uNearReveal:12,uFlicker: profile.flickerHz,
      uDiamonds: 0, uFlow: flow * 0.6,
      uTurb: turb * 2.0, uBillow: billow * 1.4, uSpread: spreadFactor });
  }
  /* Tongue cones (v7): side lobes that break the symmetric tube.
   * Each tongue is shorter and narrower than the outer cone and
   * wanders laterally with the flicker, on opposite sides, so the
   * composite outline bulges on one side and cuts in on the other
   * and never reads as one set of parallel lines. They carry the
   * same Mach-diamond count and phase as the outer plume, so the
   * banding reinforces instead of washing out. */
  var tongueA = plume.userData.tongueA;
  var tongueB = plume.userData.tongueB;
  var tongueDiamonds = profile.outerDiamonds != null ? profile.outerDiamonds : profile.machDiamonds;
  if (tongueA) {
    var tA = 0.85 * len * (1 + 0.08 * Math.sin(motion * 2 * Math.PI * 1.3 + 2.1) * wob);
    var wA = wid * 0.62;
    tongueA.scale.set(wA / 2, tA, wA / 2);
    tongueA.position.set(wid * 0.38 * Math.sin(motion * 0.9 + 0.7),
      drop - tA / 2, wid * 0.30 * Math.cos(motion * 0.7 + 2.9));
    setUniforms(tongueA, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.opacity * 0.25, uPlumeLength:tA,uNearReveal:12,uFlicker: profile.flickerHz,
      uDiamonds: tongueDiamonds, uFlow: flow * 1.1,
      uTurb: turb * 1.3, uBillow: billow, uSpread: spreadFactor });
  }
  if (tongueB) {
    var tB = 0.95 * len * (1 + 0.08 * Math.sin(motion * 2 * Math.PI * 1.1 + 4.4) * wob);
    var wB = wid * 0.55;
    tongueB.scale.set(wB / 2, tB, wB / 2);
    tongueB.position.set(-wid * 0.42 * Math.sin(motion * 0.8 + 1.2),
      drop - tB / 2, -wid * 0.32 * Math.cos(motion * 0.6 + 1.2));
    setUniforms(tongueB, { uTime: t, uThrottle: profile.throttle,
      uOpacity: profile.opacity * 0.23, uPlumeLength:tB,uNearReveal:12,uFlicker: profile.flickerHz,
      uDiamonds: tongueDiamonds, uFlow: flow * 0.9,
      uTurb: turb * 1.3, uBillow: billow, uSpread: spreadFactor });
  }
  if (glow) {
    glow.scale.set(profile.glowScaleM, profile.glowScaleM, 1);
    glow.position.y = drop - 1.5;
    if (glow.material) glow.material.opacity = profile.glowOpacity;
  }
  }
  /* Base spread disc: a flat sheet of flame spreading outward along
   * the deck where the exhaust hits it. It sits just above the deck
   * in the plume group's local frame (local y = drop - altitudeM -
   * 0.2): the group origin sits `drop` metres below the nozzle
   * plane and the rocket base sits 1.7 m (pad) / 0.35 m (LZ) above
   * the ground, so the deck is at local y = drop-1.7-altitudeM (pad)
   * or drop-0.35-altitudeM (LZ) — drop-altitudeM-0.2 is 1.5 m above
   * the pad deck and 0.15 m above the LZ deck, so the disc is never
   * buried under the terrain. It tracks the ground under the rocket
   * as it climbs, and fades with the pad factor — gone once the
   * rocket is ~80 m up. The vertex flare (uSpread) does the
   * spreading in the side view; this disc is the bright sheet at
   * the deck itself. */
  var spread = plume.userData.spread;
  if (spread) {
    var spreadOn = spreadOpacity > 0.02 && spreadM > 0.5;
    spread.visible = spreadOn;
    spread.scale.set(Math.max(0.1, spreadM * (1 + 0.08 * f1 * wob)),
      Math.max(0.1, spreadM * (1 + 0.08 * f1 * wob)), 1);
    spread.position.y = drop - profile.altitudeM - 0.2;
    if (spread.material) spread.material.opacity = spreadOpacity * (0.85 + 0.15 * f1);
  }
  var sheet = plume.userData.sheet;
  if (sheet) {
    sheet.visible = spreadOpacity > 0.02 && spreadM > 0.5;
    sheet.scale.set(Math.max(0.1, spreadM * 2 * (1 + 0.08 * f1 * wob)), 3.5, 1);
    sheet.position.y = drop - profile.altitudeM + 1.2;
    if (sheet.material) sheet.material.opacity = spreadOpacity * 0.55 * (0.85 + 0.15 * f1);
  }
  /* Octaweb ring: 8 bright nodes at the nozzle plane for the first
   * 1.5 s of a 9-engine burn, fading as the exhausts merge. The ring
   * sits at y = drop, the cone top (nozzle plane). A 1-engine burn
   * never shows it. */
  var ring = plume.userData.ring;
  var ringAge = t - (plume.userData.ignitionT || 0);
  var ringOn = profile.engines >= 9 && ringAge >= 0 && ringAge < 1.5;
  if (ring) {
    ring.visible = ringOn;
    ring.position.y = drop;
    var ringNodes = plume.userData.ringNodes || [];
    for (var ni = 0; ni < ringNodes.length; ni++) {
      if (ringNodes[ni].material) {
        ringNodes[ni].material.opacity = ringOn ?
          (1 - ringAge / 1.5) * profile.coreOpacity * 0.25 : 0;
        /* batch37 TEA-TEB: green igniter flash first ~0.35 s, then warm exhaust */
        if(typeof ringNodes[ni].material.color?.setHex==='function')ringNodes[ni].material.color.setHex(ringAge<0.35?0x7dff9a:0xfff2c0);
      }
    }
  }
  // Per-engine straight plumes only (owner direction 2026-12-12):
  // the merged widening column stays hidden, the five old surface
  // layers stay disabled, and each lit engine's plume runs the full
  // luminous length from its own nozzle. Ignition fill extends the
  // plumes over ~0.35 s; shutdown shrinks them through the live
  // throttle in the profile. Jets are never suppressed at distance
  // (there is no merged column to cover for them) — only their
  // raymarch step count adapts.
  if(volume){
    var dense=profile.denseVolume||denseExhaustProfile(profile.throttle,profile.engines,profile.altitudeM,plume.userData.stage,profile.speedRelMps);
    // The live volumetric renderer lights the deck with the real point
    // lights. No billboard, ring of sprites or luminous ground disc.
    if(sheet)sheet.visible=false;
    if(spread)spread.visible=false;
    if(ring)ring.visible=false;
    volume.visible=false;
    var fill=(0.25+0.75*clamp01((t-plume.userData.ignitionT)*2.8))*(1+.035*f1*wob)*Math.min(1,Math.sqrt(_spool/Math.max(profile.throttle,0.01))); /* batch107 spool-scaled fill */
    updateNozzleVolumes(plume,profile,advect,drop,fill,t-plume.userData.ignitionT);
    plume.userData.liveVolumeDimensions={denseLengthM:dense.lengthM,denseWidthM:dense.widthM,tailM:dense.tailM,proxyLengthM:dense.engineLengthM,proxyWidthM:jetEnvelope(dense,dense.engineLengthM,profile.throttle,0,profile.speedRelMps).widthM,density:dense.density,activeNozzles:(plume.userData.nozzleVolumes||[]).filter(j=>j.visible).length};
    if(!plume.userData.surfacesHidden){
      for(const m of [outer,core,sheath,plume.userData.tongueA,plume.userData.tongueB])if(m)m.visible=false;
      plume.userData.surfacesHidden=true;
    }
    // Continuous nozzle volumes replace the distracting point-spark layer.
    if(gas)gas.visible=false;
    if(glow)glow.visible=false;
  }
  var _ventShown = updateVentJets(plume, profile.ventJets, t);
  plume.visible = true;
  return { visible: true, lengthM: len, widthM: wid, ventJets: _ventShown,
    coreLengthM: coreLen, coreWidthM: coreWid,
    sheathLengthM: sheathLen, sheathWidthM: sheathWid,
    opacity: profile.opacity,
    machDiamonds: profile.machDiamonds,
    diamondSpacingM: profile.diamondSpacingM || 0,
    baseSpreadM: spreadM, baseSpreadOpacity: spreadOpacity,
    ringVisible: !volume&&ringOn };
}

/* Engines off (reset / cutoff): hide the plume, or zero a legacy sprite. */
function plumeCold(plume, engines) {
  if (!plume) return;
  if (plume.userData) { plume.userData.spool = 0; plume.userData.spoolT = null; plume.userData.lastProfile = null; } /* batch107 cold = no residual */
  if (plume.userData && plume.userData.isFlamePlume) {
    updatePlume(plume, flameProfile({ throttle: 0, engines: engines || 9, altitudeM: 0 }), 0);
  } else if (plume.material) {
    plume.material.opacity = 0;
  }
}

/* Set the video texture on a plume group's shader materials (outer,
 * core, sheath). `texture` is the REAL-fire video texture — the video is
 * the only texture ever set on this slot (2026-12-10: the GLB plume's
 * generated flame texture is never used as the surface; if the video is
 * unavailable the shader renders alone). `mix` (0..1) is how strongly
 * the video surface shows over the procedural shader. Returns true when
 * at least one material took the texture. The plume's length/width/
 * brightness stay driven by live thrust via updatePlume — the video is
 * only the skin. */
function setPlumeVideoTexture(plume, texture, mix) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return false;
  var m = (mix == null ? 0.85 : Math.max(0, Math.min(1, Number(mix) || 0)));
  var parts = [plume.userData.outer, plume.userData.core, plume.userData.sheath,
    plume.userData.tongueA, plume.userData.tongueB];
  var any = false;
  for (var i = 0; i < parts.length; i++) {
    var u = parts[i] && parts[i].material && parts[i].material.uniforms;
    if (!u) continue;
    if (texture && u.uVideoTex) u.uVideoTex.value = texture;
    if (u.uVideoMix) u.uVideoMix.value = m;
    any = true;
  }
  plume.userData.videoTexture = texture || null;
  plume.userData.videoMix = m;
  return any;
}

/* Load the GLB plume geometry (browser only). Returns a Promise of
 * {outer, core, sheath, texture} — the three cone geometries plus the
 * GLB's embedded alpha flame texture (returned as data only; it is never
 * applied as the plume surface) — or null when it cannot load (no
 * browser, no GLTFLoader, fetch failure). On failure the caller hides
 * the plume instead of substituting geometry: no fake fallback. The
 * CylinderGeometry initialization geometry is never displayed if the
 * asset load fails. */
var plumeGLBCache = {};
function loadPlumeGLB(url) {
  if (typeof window === 'undefined') return Promise.resolve(null);
  var u = url || plumeGLBSpec().url;
  /* Polish23: stage-1 and stage-2 exhausts each parsed the same
   * plume GLB in parallel at surface build. One parse, shared
   * geometries (Heavy side plumes already share centre assets);
   * a failed parse clears the cache so a later attach retries. */
  if (plumeGLBCache[u]) return plumeGLBCache[u];
  /* deep-local-87: a hung embedded-image decode held the cached
   * promise forever — plume neither attached nor failed, never
   * retried. 20 s race; while the zombie parse is unsettled the
   * cache keeps returning the honest failure (no second parse),
   * and a late gltf is disposed/closed, never attached. */
  var rawParse = import('three/addons/loaders/GLTFLoader.js').then(function (mod) {
    var Loader = mod.GLTFLoader || (mod.default && mod.default.GLTFLoader);
    if (!Loader) return null;
    var loader = new Loader();
    return loader.loadAsync(u).then(function (gltf) {
      var geos = { outer: null, core: null, sheath: null, texture: null };
      var scene = gltf && gltf.scene;
      if (!scene) return null;
      walk98(scene,function (o) {
        if (!o || !o.geometry) return;
        var n = String(o.name || '').toLowerCase();
        if (n.indexOf('outer') >= 0) geos.outer = o.geometry;
        else if (n.indexOf('core') >= 0) geos.core = o.geometry;
        else if (n.indexOf('sheath') >= 0) geos.sheath = o.geometry;
        if (!geos.texture && o.material && o.material.map) geos.texture = o.material.map;
      });
      if (!geos.outer || !geos.core || !geos.sheath) return null;
      return geos;
    });
  });
  var decided = false;
  plumeGLBCache[u] = new Promise(function (resolve) {
    var timer = setTimeout(function () {
      if (decided) return; decided = true;
      rawParse.then(function (geos) {
        if (geos) { ['outer','core','sheath'].forEach(function (k) { try { geos[k] && geos[k].dispose && geos[k].dispose(); } catch (e) {} });
          try { if (geos.texture) { if (geos.texture.image && geos.texture.image.close) geos.texture.image.close(); geos.texture.dispose && geos.texture.dispose(); } } catch (e) {} }
        delete plumeGLBCache[u]; /* zombie settled: a later attach may retry the same real GLB */
      }, function () { delete plumeGLBCache[u]; });
      resolve(null);
    }, 20000); if (timer && timer.unref) timer.unref();
    rawParse.then(function (geos) {
      if (decided) return; decided = true; clearTimeout(timer);
      if (!geos) delete plumeGLBCache[u];
      resolve(geos);
    }, function () {
      if (decided) return; decided = true; clearTimeout(timer);
      delete plumeGLBCache[u]; resolve(null);
    });
  });
  return plumeGLBCache[u];
}

/* Attach the GLB plume geometry to a plume group: swap the cone
 * geometries for the GLB ones. The GLB's own generated flame texture is
 * NOT used as the surface — the real-fire video is the only texture
 * (attachPlumeVideo); until it arrives the shader renders alone.
 * Never rejects; on failure the plume is HIDDEN (userData.glbFailed) and
 * logged honestly — no cylinder substitute is ever rendered.
 * Tracks progress on window.UniverseFlameGlb {loaded, failed} for the
 * drive to wait on. */
function attachPlumeGLB(plume, url) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return Promise.resolve(false);
  plume.userData.glbLoaded = false;
  plume.userData.glbFailed = false;
  plume.userData.glbSource = 'pending';
  plume.visible = false;
  if (typeof window !== 'undefined') {
    if (!window.UniverseFlameGlb) window.UniverseFlameGlb = { loaded: 0, failed: 0 };
  }
  function done(ok) {
    if (typeof window !== 'undefined' && window.UniverseFlameGlb) {
      if (ok) window.UniverseFlameGlb.loaded++; else window.UniverseFlameGlb.failed++;
    }
    return ok;
  }
  /* No fake fallback: a failed GLB means NO plume — hide it, flag it so
     updatePlume never re-shows it, and say so plainly. */
  function fail() {
    plume.userData.glbLoaded = false;
    plume.userData.glbFailed = true;
    plume.userData.glbSource = 'none';
    plume.visible = false;
    if (typeof console !== 'undefined' && console.warn) console.warn('Plume GLB unavailable — no plume shown (no substitute geometry)');
    if (typeof window !== 'undefined' && window.UniverseLoadIssue) window.UniverseLoadIssue('Plume geometry', 'GLB unavailable — no substitute plume rendered');
    return done(false);
  }
  return loadPlumeGLB(url).then(function (geos) {
    if (!geos) return fail();
    var map = { outer: plume.userData.outer, core: plume.userData.core, sheath: plume.userData.sheath };
    var ok = true;
    ['outer', 'core', 'sheath'].forEach(function (k) {
      var mesh = map[k];
      if (mesh && geos[k]) {
        if (mesh.geometry && mesh.geometry.dispose) { try { mesh.geometry.dispose(); } catch (e) {} }
        mesh.geometry = geos[k];
      } else ok = false;
    });
    if (!ok) return fail();
    plume.userData.glbLoaded = true;
    plume.userData.glbFailed = false;
    plume.userData.glbSource = 'glb';
    /* The GLB's embedded texture is NOT applied: the video is the only
       texture. Until the real-fire video attaches, the shader renders
       alone (uVideoMix stays 0). */
    if (typeof window !== 'undefined' && window.UniverseClearLoadIssue) window.UniverseClearLoadIssue('Plume geometry');
    return done(true);
  }).catch(function () { return fail(); });
}

/* Load the real-fire video as a THREE.VideoTexture (browser only).
 * `urls` is tried in order — mp4 first, webm fallback (some Chromium
 * builds cannot decode H.264). The video loops, muted, playsInline;
 * playback rate and brightness are driven live by updatePlume via
 * videoTextureParams(). flipY=false so the video's bright base
 * (bottom of frame) lands at the nozzle (uv.y=1) — the same
 * orientation the GLB texture already uses. The texture colour is
 * sampled raw (no sRGB decode): the procedural palette is authored
 * in the same space, so the video and shader colours mix directly.
 * A stalled load falls through to the next URL after 20 s instead
 * of hanging the attach. Returns a Promise of
 * {texture, video, src} or null. */
function loadPlumeVideo(T, urls) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  var list = [].concat(urls || []).filter(function (u) { return !!u; });
  if (!list.length || !T || !T.VideoTexture) return Promise.resolve(null);
  function tryOne(i) {
    if (i >= list.length) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('crossorigin', 'anonymous');
      var settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      function onCan() {
        video.removeEventListener('canplay', onCan);
        var tex = null;
        try {
          tex = new T.VideoTexture(video);
          tex.flipY = false;
          tex.minFilter = T.LinearFilter || tex.minFilter;
          tex.magFilter = T.LinearFilter || tex.magFilter;
          tex.wrapS = T.RepeatWrapping || tex.wrapS;
          tex.wrapT = T.RepeatWrapping || tex.wrapT;
        } catch (e) { tex = null; }
        if (!tex) return done(null);
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
        done({ texture: tex, video: video, src: list[i] });
      }
      function onErr() {
        video.removeEventListener('error', onErr);
        done(null);
      }
      video.addEventListener('canplay', onCan);
      video.addEventListener('error', onErr);
      video.src = list[i];
      video.load();
      // Give a slow device/connection a full minute: the 8 MB fire video
      // can take >20 s to reach canplay on a slow first load, and aborting
      // it then (src='') only produces an ERR_ABORTED and a shader-only
      // plume. The load is async and never blocks the pad, so a longer
      // grace costs nothing.
      setTimeout(function () {
        if (!settled) { try { video.src = ''; video.load(); } catch (e) {} done(null); }
      }, 60000);
    }).then(function (r) { return r || tryOne(i + 1); });
  }
  return tryOne(0);
}

/* Attach the real-fire video to a plume group: load it, apply it to
 * the video slot (mix 0.85 from videoTextureParams at full thrust),
 * and store the element on userData so updatePlume can drive its
 * playback rate and brightness from live throttle. The video is the
 * surface once it arrives — and the ONLY texture ever on this slot.
 * Never rejects; on failure the shader renders alone (no generated-
 * texture substitute) and the failure is logged honestly. Tracks
 * progress on window.UniverseFlameVideo {loaded, failed, src,
 * videos:[{el, src}]} for the drive to wait on. */
function attachPlumeVideo(plume, T, urls) {
  if (!plume || !plume.userData || !plume.userData.isFlamePlume) return Promise.resolve(false);
  if (typeof window !== 'undefined') {
    if (!window.UniverseFlameVideo) window.UniverseFlameVideo = { loaded: 0, failed: 0, src: null, videos: [] };
  }
  function done(ok, src) {
    if (typeof window !== 'undefined' && window.UniverseFlameVideo) {
      if (ok) { window.UniverseFlameVideo.loaded++; window.UniverseFlameVideo.src = src || null; }
      else window.UniverseFlameVideo.failed++;
    }
    return ok;
  }
  return loadPlumeVideo(T, urls).then(function (r) {
    if (!r) {
      if (typeof console !== 'undefined' && console.warn) console.warn('Real-fire video unavailable — shader surface only (no substitute texture)');
      if (typeof window !== 'undefined' && window.UniverseLoadIssue) window.UniverseLoadIssue('Real-fire video', 'shader surface only — video failed to load');
      return done(false);
    }
    if (typeof window !== 'undefined' && window.UniverseClearLoadIssue) window.UniverseClearLoadIssue('Real-fire video');
    var mix = videoTextureParams({ throttle: 1 }).mix;
    if (!setPlumeVideoTexture(plume, r.texture, mix)) return done(false);
    plume.userData.videoEl = r.video;
    plume.userData.videoTex = r.texture;
    plume.userData.videoSrc = r.src;
    if (typeof window !== 'undefined' && window.UniverseFlameVideo) {
      window.UniverseFlameVideo.videos.push({ el: r.video, src: r.src });
    }
    return done(true, r.src);
  }).catch(function () { return done(false); });
}

var api = {
  flameProfile: flameProfile,
  enginesForBoosterPhase: enginesForBoosterPhase,
  activeNozzles: activeNozzles,
  nozzleParticleData: nozzleParticleData,
  validatedNozzleLayout: validatedNozzleLayout,
  setNozzleAnchors: setNozzleAnchors,
  nozzleVertexShader: JET_VERT,
  denseExhaustProfile:denseExhaustProfile,
  plumeExpansionState:plumeExpansionState,
  ambientPressurePa:ambientPressurePa,
  NOZZLES:NOZZLES,
  OWNER_BOUND_HALF_ANGLE_DEG:OWNER_BOUND_HALF_ANGLE_DEG,
  adaptVolumeSteps:adaptVolumeSteps,
  projectedPlumePx:projectedPlumePx,
  jetEnvelope: jetEnvelope, volumeFragmentShader: VOLUME_FRAG,
  nozzleFragmentShader: JET_FRAG,
  plumeGLBSpec: plumeGLBSpec,
  videoTextureParams: videoTextureParams,
  createPlume: createPlume,
  updatePlume: updatePlume,
  updateVentJets: updateVentJets,
  plumeCold: plumeCold,
  setPlumeVideoTexture: setPlumeVideoTexture,
  loadPlumeGLB: loadPlumeGLB,
  attachPlumeGLB: attachPlumeGLB,
  loadPlumeVideo: loadPlumeVideo,
  attachPlumeVideo: attachPlumeVideo,
  /* Exported so the node suite can pin the shader structure (torn
   * silhouette lobes, volumetric mottle, per-layer fade start) —
   * the realism targets live in the shaders, not only in the
   * profile numbers. */
  vertexShader: VERT,
  fragmentShader: FRAG,
  walkStats98: walkStats98
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.UniverseFlame = api;
})();
