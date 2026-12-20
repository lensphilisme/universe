/* universe-labels.js — floating-label visibility (Package B).
 * DOM-free: pure functions over projected screen geometry, so they can be
 * headless-tested. The rule they enforce, for EVERY floating label (site
 * tags, craft labels, tour labels, DOM labels):
 *   a label must NEVER render truncated, clipped at a screen edge, or
 *   floating detached from what it labels. A label whose anchor is
 *   off-screen, behind the camera, or occluded HIDES — it never renders
 *   half a sentence in the sky.
 * The observed defect: the LC-39A pad tag (a world-space THREE.Sprite,
 * 26 m wide at padY+86) rendered as the clipped fragment "and lo…" at
 * the left screen edge during ascent, because sprites had no visibility
 * culling at all. app.js projects each tag's anchor per frame and hides
 * it unless its whole projected rect fits inside the viewport.
 *
 * Occlusion: a full raycast per tag per frame is too expensive, so the
 * cheap check is terrain line-of-sight — sample the terrain height
 * along the camera→anchor segment; if terrain rises above the sight
 * line (plus a small clearance) the tag is behind a hill and hides.
 * That covers ground scenes; it does not cover occlusion by buildings
 * or the rocket itself, which is recorded as a known gap, not claimed.
 */
(function(root){'use strict';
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

/* Is the label's projected rect fully inside the viewport?
 * ndcX/ndcY/ndcZ: anchor in Normalised Device Coordinates (three.js
 * Vector3.project output). halfW/halfH: label half-size in CSS pixels.
 * vw/vh: viewport size in CSS pixels. margin: inset the rect must
 * respect (default 4 px). Behind the camera (ndcZ outside [-1,1])
 * is always hidden. */
function labelRectVisible(ndcX,ndcY,ndcZ,halfW,halfH,vw,vh,margin){
 if(!(vw>0)||!(vh>0)||!isFinite(vw)||!isFinite(vh))return false;
 if(!(halfW>=0)||!(halfH>=0))return false;
 if(ndcZ>1||ndcZ<-1||!isFinite(ndcX)||!isFinite(ndcY)||!isFinite(ndcZ))return false;
 var m=margin==null?4:margin;
 /* deep-local-100: margin -Infinity made every rect "fit" (label
  * shown truncated off-screen — the defect this module exists to
  * prevent); an invalid margin hides, never widens. */
 if(!(m>=0)||!isFinite(m))return false;
 var cx=(ndcX*0.5+0.5)*vw, cy=(-ndcY*0.5+0.5)*vh;
 return cx-halfW>=m&&cx+halfW<=vw-m&&cy-halfH>=m&&cy+halfH<=vh-m;
}

/* Projected half-size, in CSS pixels, of a camera-facing sprite.
 * scaleX/scaleY: sprite world size. dist: camera→anchor distance
 * (metres). fovDeg: vertical field of view. aspect: vw/vh.
 * A sprite that fills more than the viewport has a half-size larger
 * than the viewport — labelRectVisible then hides it, which is the
 * required behaviour for a camera pressed up against the pad tag. */
function spriteScreenHalfSize(scaleX,scaleY,dist,fovDeg,aspect,vw,vh,out){
 /* deep-local-96 tranche C: optional pooled `out` scratch (the tag
    culler reads halfW/halfH immediately and retains nothing), so the
    per-tag per-frame object allocation is opt-in-free for callers
    that pass one. A non-object/frozen scratch falls back to a fresh
    object rather than throwing in strict mode. Formula and operand
    order unchanged: bit-identical for every valid input. */
 var r=(out&&typeof out==='object'&&Object.isExtensible(out))?out:{};
 /* NaN/Infinity audit: NaN dist/fov used to yield NaN halves (hidden
    only by labelRectVisible's >=0 check), Infinity aspect yielded
    halfW=0 and fov>=180 a near-zero half — both could SHOW a label
    that must hide. Any non-finite input, negative scale, non-positive
    viewport/aspect or fov outside (0,180) now yields Infinity halves,
    which labelRectVisible always hides. dist<=0 keeps the old
    clamp-to-0.001 behaviour (huge half, hides). */
 if(!isFinite(scaleX)||!isFinite(scaleY)||!isFinite(dist)||
    !isFinite(fovDeg)||!isFinite(aspect)||!isFinite(vw)||!isFinite(vh)||
    scaleX<0||scaleY<0||fovDeg<=0||fovDeg>=180||aspect<=0||vw<=0||vh<=0){
  r.halfW=Infinity;r.halfH=Infinity;return r;
 }
 var d=Math.max(dist,0.001);
 var tanV=Math.tan((fovDeg*Math.PI/180)/2);
 var tanH=tanV*Math.max(aspect,0.001);
 r.halfW=(scaleX*0.5/d)*(vw*0.5)/tanH;
 r.halfH=(scaleY*0.5/d)*(vh*0.5)/tanV;
 return r;
}

/* Cheap terrain occlusion: is the anchor hidden behind a hill?
 * (camX,camY,camZ) camera, (ax,ay,az) anchor, heightAt(x,z) the
 * terrain height function, samples how many points to test along the
 * segment (default 5). Only the middle of the segment is sampled:
 * near the anchor the sight line drops to the anchor's own height
 * above its own ground, so terrain there must not count. A sample
 * counts as occluding only when terrain clears the sight line by
 * more than CLEARANCE, so gentle undulation never hides a label. */
var CLEARANCE=0.75;
function terrainOccluded(camX,camY,camZ,ax,ay,az,heightAt,samples){
 if(typeof heightAt!=='function')return false;
 var n=samples||5;
 /* deep-local-96: samples=Infinity (or any huge count) looped
    forever; cap at 64. Counts <=64, including fractional ones the
    loop already truncated, are bit-identical. */
 if(n>64)n=64;
 for(var i=1;i<=n;i++){
  var t=i/(n+1);
  var x=camX+(ax-camX)*t, z=camZ+(az-camZ)*t;
  var lineY=camY+(ay-camY)*t;
  var h;
  try{h=heightAt(x,z);}catch(e){return false;}
  if(typeof h!=='number'||!isFinite(h))return false;
  if(h>lineY+CLEARANCE)return true;
 }
 return false;
}

/* Edge/UI fade for DOM body labels (2026-12-12). The observatory pills
 * used to clamp to the viewport edge and slide UNDER the right-hand
 * shortcut rail / open panels at full opacity ("Neptune" half behind
 * the search bubble, "Makemake" clipped at the left edge). Now a pill
 * fades out as it approaches a viewport edge or a cached UI rect, and
 * is fully transparent before it would touch either — it never renders
 * underneath chrome and never sits pinned to an edge detached from its
 * body. ax/ay: pill centre BEFORE viewport clamping (CSS px).
 * halfW/halfH: pill half-size. rects: cached UI rects {l,t,r,b} in
 * viewport px (measured on resize/panel change, never per frame).
 * feather: px over which opacity ramps 0→1 (default 24). pad: extra
 * clearance around each UI rect (default 2). Returns opacity 0..1,
 * smoothstepped so the ramp has no visible kink at either end. */
function labelFade(ax,ay,halfW,halfH,vw,vh,rects,feather,pad){
 if(!(vw>0)||!(vh>0)||!(halfW>=0)||!(halfH>=0))return 0;
 if(!isFinite(ax)||!isFinite(ay))return 0;
 /* deep-local-96: NaN feather faded everything out and NaN pad
    silently disabled the UI-rect check (NaN clearance never lowered
    d); both now fall back to the defaults, like null/undefined. */
 /* deep-local-100: pad -Infinity disabled the UI-rect check
  * entirely (label at full opacity under chrome); feather/pad
  * Infinity faded everything. Non-finite falls back like NaN. */
 var f=(feather==null||!isFinite(feather))?24:feather,
     p=(pad==null||!isFinite(pad)||pad<0)?2:pad;
 var cx=vw>=2*halfW?Math.max(halfW,Math.min(vw-halfW,ax)):vw/2;
 var cy=vh>=2*halfH?Math.max(halfH,Math.min(vh-halfH,ay)):vh/2;
 /* Clearance of the clamped pill from the viewport edges, minus how
    far the true anchor had to be dragged back inside: a pill pinned
    to the edge (clearance 0) or detached from an off-screen anchor
    (drag >= feather) is fully faded. */
 var d=Math.min(cx-halfW,vw-cx-halfW,cy-halfH,vh-cy-halfH);
 d=Math.min(d,f-Math.abs(ax-cx),f-Math.abs(ay-cy));
 /* Rect clearance can only lower d, so d<=0 is already fully faded:
    skip the per-rect sqrt loop (per label per frame at screen
    edges, where most labels sit). Exact: every exit below returns
    0 for d<=0. */
 if(d<=0)return 0;
 /* deep-local-100: rect scan bounded per label per frame, and a
  * non-finite rect coordinate used to be silently ignored
  * (rd NaN never lowered d). Unknown chrome geometry hides the
  * label rather than rendering it underneath. */
 if(rects&&rects.length>256)return 0;
 if(rects)for(var i=0;i<rects.length;i++){var r=rects[i];if(!r)continue;
  if(!isFinite(r.l)||!isFinite(r.t)||!isFinite(r.r)||!isFinite(r.b))return 0;
  var dx=Math.max(r.l-p-(cx+halfW),(cx-halfW)-(r.r+p));
  var dy=Math.max(r.t-p-(cy+halfH),(cy-halfH)-(r.b+p));
  var rd=(dx<0&&dy<0)?Math.max(dx,dy)
   :Math.sqrt(Math.max(dx,0)*Math.max(dx,0)+Math.max(dy,0)*Math.max(dy,0));
  if(rd<d)d=rd;
  if(d<=0)return 0;}
 if(!(f>0))return d>0?1:0;
 var t=d/f;if(t<=0)return 0;if(t>=1)return 1;
 return t*t*(3-2*t);
}

/* Site-tag culler (deep-local-97 tranche B): the per-frame loop that
 * used to live inline in app.js updateSiteTags, extracted so its
 * allocations can be pooled and its decisions golden-tested. It is
 * currently UNREACHABLE in app.js (updateSiteTags hides every tag and
 * returns — no labels in the Simulation, and this script is not even
 * loaded there); pooling it here means re-enabling it for an
 * observatory surface preview costs zero steady-state allocation
 * instead of a dbg array + per-tag debug objects + ndc arrays + a
 * height closure per shown tag + a fresh snapshot object/cam/tags
 * array/per-tag records every frame.
 *
 * tags: duck-typed sprites {visible,userData:{_tagOff,_culled},
 *   scale:{x,y},position:{x,y,z},getWorldPosition(vec)}.
 * view: caller-pooled {surface,labelsOn,vw,vh,camX,camY,camZ,fov,
 *   aspect,camera,vec,heightAt} — vec is the caller's scratch vector
 *   (getWorldPosition target, then vec.project(camera) in place, as
 *   the inline code did with tmpV); heightAt(x,z) or null.
 * scratch: from createTagCullScratch(), reused every frame; the
 *   returned snapshot (scratch.snapshot) and its cam/tags/records/
 *   ndc arrays keep identity across frames. Callers must not retain
 *   values across frames expecting them frozen — it is a live debug
 *   snapshot, exactly what window.UniverseLabelCull was, minus the
 *   per-frame garbage. A missing/frozen/malformed scratch falls back
 *   to a fresh one rather than throwing in strict mode.
 *
 * Decisions and snapshot values are bit-identical to the old inline
 * loop on sane inputs, including its quirks: _tagOff tags keep their
 * previous _culled flag, off/labels-off records carry undefined
 * ndc/halfW/halfH/dist/show, snapshot x/y/z are the tag's LOCAL
 * position rounded, ndc/cam are +toFixed(2/1), a terrain-check throw
 * shows the tag. Degenerate inputs the old loop threw on or could
 * show (null tag, missing userData/scale/position/getWorldPosition,
 * NaN world position) now hide that tag and continue. Work is
 * bounded: at most TAG_CULL_MAX tags are culled/recorded per call
 * (real surfaces register a handful); any beyond that are hidden
 * unrecorded — never shown unculled. */
var TAG_CULL_MAX=256;
function createTagCullScratch(){
 return {half:{halfW:0,halfH:0},records:[],ndcs:[],
  snapshot:{surface:null,labelsOn:false,
   cam:{x:0,y:0,z:0,fov:0},tags:[]}};
}
function _tagRecord(scratch,i){
 var rec=scratch.records[i];
 if(!rec||typeof rec!=='object'||!Object.isExtensible(rec)){
  rec={x:0,y:0,z:0,visible:false,culled:true,off:false,
   ndc:undefined,halfW:undefined,halfH:undefined,
   dist:undefined,show:undefined};
  scratch.records[i]=rec;
 }
 return rec;
}
function cullSiteTags(tags,view,scratch){
 if(!scratch||typeof scratch!=='object'||!Object.isExtensible(scratch)||
    !scratch.snapshot||typeof scratch.snapshot!=='object'||
    !Object.isExtensible(scratch.snapshot)||
    !scratch.snapshot.cam||typeof scratch.snapshot.cam!=='object'||
    !Object.isExtensible(scratch.snapshot.cam)||
    !Array.isArray(scratch.snapshot.tags)||
    !Object.isExtensible(scratch.snapshot.tags)||
    !Array.isArray(scratch.records)||!Object.isExtensible(scratch.records)||
    !scratch.half||typeof scratch.half!=='object')
  scratch=createTagCullScratch();
 if(!Array.isArray(scratch.ndcs)||!Object.isExtensible(scratch.ndcs))
  scratch.ndcs=[];
 var snap=scratch.snapshot, out=snap.tags;
 var list=Array.isArray(tags)?tags:[];
 var v=(view&&typeof view==='object')?view:{};
 var n=Math.min(list.length,TAG_CULL_MAX);
 var i,s,ud,rec;
 /* Beyond the cap: hidden, never shown unculled, no record kept.
  * deep-local-100: the beyond-cap hide loop itself was unbounded
  * (a huge/sparse tags array hung the frame it was meant to
  * protect); total work per call is now capped. Real surfaces
  * register a handful of tags. */
 var scanMax=Math.min(list.length,8192);
 for(i=n;i<scanMax;i++){s=list[i];
  if(s&&typeof s==='object'){if(s.visible)s.visible=false;
   if(s.userData&&typeof s.userData==='object')s.userData._culled=true;}}
 out.length=n;
 for(i=0;i<n;i++){
  s=list[i]; rec=_tagRecord(scratch,i); out[i]=rec;
  if(!s||typeof s!=='object'){
   rec.x=NaN;rec.y=NaN;rec.z=NaN;rec.visible=false;rec.culled=true;
   rec.off=false;rec.ndc=undefined;rec.halfW=undefined;
   rec.halfH=undefined;rec.dist=undefined;rec.show=undefined;
   continue;
  }
  ud=(s.userData&&typeof s.userData==='object')?s.userData:null;
  var pos=(s.position&&typeof s.position==='object')?s.position:null;
  rec.x=Math.round(pos?pos.x:NaN);
  rec.y=Math.round(pos?pos.y:NaN);
  rec.z=Math.round(pos?pos.z:NaN);
  rec.off=ud?!!ud._tagOff:false;
  rec.ndc=undefined;rec.halfW=undefined;rec.halfH=undefined;
  rec.dist=undefined;rec.show=undefined;
  if(rec.off){ /* preset-site switch-off: _culled left as it was */
   if(s.visible)s.visible=false;
   rec.visible=s.visible;rec.culled=ud?!!ud._culled:true;continue;
  }
  if(!v.labelsOn){
   if(s.visible)s.visible=false;if(ud)ud._culled=true;
   rec.visible=s.visible;rec.culled=true;continue;
  }
  var vec=v.vec, wx=NaN,wy=NaN,wz=NaN, ok=false;
  if(vec&&typeof s.getWorldPosition==='function'){
   /* deep-local-98: getWorldPosition recurses up the parent chain
    * inside THREE; refuse a cyclic/over-deep chain (tag hides, the
    * existing unprojectable path) instead of hanging the cull. */
   /* deep-local-100: ancestors98 already dedupes with its own
    * seen set; the second Set here was a per-tag per-frame alloc. */
   var _chain=0,_cyclic=false;
   ancestors98(s,function(p){if(++_chain>2000){_cyclic=true;return false;}});
   if(s.parent&&_chain>0){var _tail=s;for(var _ti=0;_ti<_chain&&_tail;_ti++)_tail=_tail.parent;if(_tail)_cyclic=true;}
   if(!_cyclic&&_chain<=2000){
    try{s.getWorldPosition(vec);wx=vec.x;wy=vec.y;wz=vec.z;
     ok=isFinite(wx)&&isFinite(wy)&&isFinite(wz);}catch(e){ok=false;}
   }
  }
  if(!ok||typeof vec.project!=='function'){
   /* Unprojectable anchor hides; the old loop threw or fed NaN
      through project() and hid only by comparison fall-through. */
   if(s.visible)s.visible=false;if(ud)ud._culled=true;
   rec.visible=s.visible;rec.culled=true;rec.show=false;continue;
  }
  /* cam.distanceTo(tmpV), operand order kept: dx=camX-wx etc. */
  var dx=v.camX-wx, dy=v.camY-wy, dz=v.camZ-wz;
  var dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
  /* deep-local-100: project() was the one unguarded throw in the
   * cull (a poisoned camera matrix killed the whole tag pass);
   * a non-finite projection hides that tag like any other
   * unprojectable anchor. */
  try{vec.project(v.camera);}catch(e){ok=false;}
  if(ok&&(!isFinite(vec.x)||!isFinite(vec.y)||!isFinite(vec.z)))ok=false;
  if(!ok){
   if(s.visible)s.visible=false;if(ud)ud._culled=true;
   rec.visible=s.visible;rec.culled=true;rec.show=false;continue;
  }
  var scale=(s.scale&&typeof s.scale==='object')?s.scale:null;
  var half=spriteScreenHalfSize(scale?scale.x:NaN,scale?scale.y:NaN,
   dist,v.fov,v.aspect,v.vw,v.vh,scratch.half);
  var show=labelRectVisible(vec.x,vec.y,vec.z,
   half.halfW,half.halfH,v.vw,v.vh,4);
  if(show){try{show=!terrainOccluded(v.camX,v.camY,v.camZ,wx,wy,wz,
   v.heightAt,5)}catch(e){show=true}}
  if(!Array.isArray(scratch.ndcs[i])||!Object.isExtensible(scratch.ndcs[i]))
   scratch.ndcs[i]=[0,0,0];
  rec.ndc=scratch.ndcs[i];
  rec.ndc[0]=+vec.x.toFixed(2);rec.ndc[1]=+vec.y.toFixed(2);
  rec.ndc[2]=+vec.z.toFixed(2);
  rec.halfW=Math.round(half.halfW);rec.halfH=Math.round(half.halfH);
  rec.dist=Math.round(dist);rec.show=show;
  if(show){if(!s.visible)s.visible=true;if(ud)ud._culled=false}
  else{if(s.visible)s.visible=false;if(ud)ud._culled=true}
  rec.visible=s.visible;rec.culled=ud?!!ud._culled:!show;
 }
 snap.surface=v.surface;snap.labelsOn=v.labelsOn;
 snap.cam.x=+(+v.camX).toFixed(1);snap.cam.y=+(+v.camY).toFixed(1);
 snap.cam.z=+(+v.camZ).toFixed(1);snap.cam.fov=v.fov;
 return snap;
}

var api={labelRectVisible:labelRectVisible,labelFade:labelFade,
 spriteScreenHalfSize:spriteScreenHalfSize,
 terrainOccluded:terrainOccluded,CLEARANCE:CLEARANCE,
 cullSiteTags:cullSiteTags,createTagCullScratch:createTagCullScratch,
 TAG_CULL_MAX:TAG_CULL_MAX,walkStats98:walkStats98};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseLabels=api;
})(typeof window!=='undefined'?window:globalThis);
