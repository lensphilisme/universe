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

/* Is the label's projected rect fully inside the viewport?
 * ndcX/ndcY/ndcZ: anchor in Normalised Device Coordinates (three.js
 * Vector3.project output). halfW/halfH: label half-size in CSS pixels.
 * vw/vh: viewport size in CSS pixels. margin: inset the rect must
 * respect (default 4 px). Behind the camera (ndcZ outside [-1,1])
 * is always hidden. */
function labelRectVisible(ndcX,ndcY,ndcZ,halfW,halfH,vw,vh,margin){
 if(!(vw>0)||!(vh>0))return false;
 if(!(halfW>=0)||!(halfH>=0))return false;
 if(ndcZ>1||ndcZ<-1)return false;
 var m=margin==null?4:margin;
 var cx=(ndcX*0.5+0.5)*vw, cy=(-ndcY*0.5+0.5)*vh;
 return cx-halfW>=m&&cx+halfW<=vw-m&&cy-halfH>=m&&cy+halfH<=vh-m;
}

/* Projected half-size, in CSS pixels, of a camera-facing sprite.
 * scaleX/scaleY: sprite world size. dist: camera→anchor distance
 * (metres). fovDeg: vertical field of view. aspect: vw/vh.
 * A sprite that fills more than the viewport has a half-size larger
 * than the viewport — labelRectVisible then hides it, which is the
 * required behaviour for a camera pressed up against the pad tag. */
function spriteScreenHalfSize(scaleX,scaleY,dist,fovDeg,aspect,vw,vh){
 var d=Math.max(dist,0.001);
 var tanV=Math.tan((fovDeg*Math.PI/180)/2);
 var tanH=tanV*Math.max(aspect,0.001);
 return {
  halfW:(scaleX*0.5/d)*(vw*0.5)/tanH,
  halfH:(scaleY*0.5/d)*(vh*0.5)/tanV
 };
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
 var f=feather==null?24:feather, p=pad==null?2:pad;
 var cx=vw>=2*halfW?Math.max(halfW,Math.min(vw-halfW,ax)):vw/2;
 var cy=vh>=2*halfH?Math.max(halfH,Math.min(vh-halfH,ay)):vh/2;
 /* Clearance of the clamped pill from the viewport edges, minus how
    far the true anchor had to be dragged back inside: a pill pinned
    to the edge (clearance 0) or detached from an off-screen anchor
    (drag >= feather) is fully faded. */
 var d=Math.min(cx-halfW,vw-cx-halfW,cy-halfH,vh-cy-halfH);
 d=Math.min(d,f-Math.abs(ax-cx),f-Math.abs(ay-cy));
 if(rects)for(var i=0;i<rects.length;i++){var r=rects[i];if(!r)continue;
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

var api={labelRectVisible:labelRectVisible,labelFade:labelFade,
 spriteScreenHalfSize:spriteScreenHalfSize,
 terrainOccluded:terrainOccluded,CLEARANCE:CLEARANCE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseLabels=api;
})(typeof window!=='undefined'?window:globalThis);
