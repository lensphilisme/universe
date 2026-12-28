/* Cabin-only visual refinement. Original V60 layout, screen artwork, animation
 * and simulation remain intact. Added details are decorative, not certified hardware. */
(function(root){'use strict';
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
const VIEWS=['pilot','aisle','beauty','rear-to-front','overhead','seats','console'];
const cabinName='Falcon9Crew_DragonCabin_Interior_V4';
function classification(name,mat=''){
 const n=name.toLowerCase(),m=mat.toLowerCase();
 if(/legend|indicator|emissive|decal|logo|pinstripe|patch|astronaut|visor|facial/.test(n))return null;
 if(/display_\d+_glass|screen_glass/.test(n))return 'displayGlass';
 if(/clear_curved_glass|window.*glass|porthole.*glass|glazing/.test(n))return 'windowGlass';
 if(/display_\d+_(?:screen|surface|face|image|lcd)|screen_surface|display_surface/.test(n))return 'displaySurface';
 if(/stitch|upholstery_seam|edge_piping/.test(n))return 'stitch';
 if(/webbing|restraint.*strap|harness.*strap/.test(n))return 'webbing';
 if(/headrest|seat_cushion|back_padding|lumbar_pad|bolster|thigh_support/.test(n))return 'fabric';
 if(/fastener|bracket|floor_rail|seat_\d+_frame|metal_inlay|satin_collar|adjuster|anchor_visual|release_ring|release_disc|grab_handle|hinge/.test(n))return 'metal';
 if(/bezel|glare_hood|key_surround|screen_\d+_edge/.test(n))return 'bezel';
 if(/contoured_deck|deck_panel|aisle_inspection_cover(?!_gasket)/.test(n))return 'floor';
 if(/elastomer|gasket|continuous_seal/.test(n))return 'seal';
 if(/v34_liner_\d+_\d+|interior_backing_sector/.test(n))return 'liner';
 if(/window.*beveled_surround/.test(n))return 'windowFrame';
 if(/sculpted_control_fascia|upper_cabin_console/.test(n))return 'fascia';
 if(/utility_door|recessed_utility_surround|vent_frame/.test(n))return 'utility';
 if(/fascia|rotary_grip|seat_pan|rear_composite|shell|elastomer|seal|vent_louver|utility_pull|handhold/.test(n))return 'trim';
 if(/liner|backing_sector|utility_door|surround|cabin_deck|deck_panel|console/.test(n+' '+m))return 'panel';
 return null;
}
// Deterministic material maps, not AI imagery. Separate scale bands for
// molded polymer, woven fabric, anti-slip floor and machined hardware.
function micro(T,kind){
 const n=(typeof navigator!=='undefined'&&(/iPhone|iPad|Android/i.test(navigator.userAgent)||(navigator.deviceMemory>0&&navigator.deviceMemory<=4)))?128:512,normal=new Uint8Array(n*n*4),rough=new Uint8Array(n*n*4),albedo=new Uint8Array(n*n*4),height=new Float32Array(n*n);
 let seed=193731;for(const ch of kind)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const fabrics=kind==='fabric'||kind==='fabricInsert'||kind==='webbing',insert=kind==='fabricInsert',metal=kind==='metal',floor=kind==='floor',liner=kind==='liner'||kind==='panel'||kind==='utility'||kind==='windowFrame',tau=Math.PI*2;
 // Random lattice value noise: no diagonal sine bands on molded walls.
 const fields=new Map();
 function noise(x,y,size){
  let field=fields.get(size);if(!field){field=new Float32Array(size*size);for(let i=0;i<field.length;i++)field[i]=rand()-.5;fields.set(size,field);}
  const px=x*size/n,py=y*size/n,ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
  const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),at=(a,b)=>field[((b+size)%size)*size+(a+size)%size];
  return (at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;
 }
 const baseR={fabric:239,fabricInsert:235,webbing:245,metal:144,floor:204,liner:192,panel:196,utility:184,windowFrame:169,seal:239,fascia:177,bezel:153,trim:207}[kind]??210;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,g=rand()-.5,cloud=noise(x,y,5)*.65+noise(x,y,13)*.25+noise(x,y,29)*.10,fine=noise(x,y,73);
  let detail=0;
  if(fabrics)detail=.018*Math.sin(tau*x*113/n+.9*cloud)*Math.sin(tau*y*109/n+.65*fine)+.020*g;
  else if(metal)detail=.015*Math.sin(tau*x*173/n+.3*cloud)+.007*g;
  else if(floor)detail=.055*g+.018*fine;
  else detail=.026*g+.009*fine+.006*cloud;
  height[i]=detail;
  const r=Math.max(0,Math.min(255,baseR+cloud*(floor?13:8)+fine*3+g*7));rough.set([r,r,r,255],4*i);
  const diamond=insert?Math.pow(Math.abs(Math.sin(tau*(x+y)*9/n)*Math.sin(tau*(x-y)*9/n)),3):0;
  const v=Math.max(0,Math.min(255,244+cloud*(liner?4:floor?10:5)+fine*(floor?4:2)+g*(fabrics?9:floor?10:5)-diamond*9));
  albedo.set([v,v,v,255],4*i);
 }
 const at=(x,y)=>height[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const dx=(at(x-1,y)-at(x+1,y))*.8,dy=(at(x,y-1)-at(x,y+1))*.8,l=Math.hypot(dx,dy,1);
  normal.set([128+127*dx/l,128+127*dy/l,128+127/l,255],4*(y*n+x));
 }
 const make=(data,color=false)=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;const scale=liner?1:insert?2:fabrics?3:floor?5:metal?2:3;t.repeat.set(scale,scale);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 const set192={normalMap:make(normal),roughnessMap:make(rough),map:make(albedo,true)};return window.LunxAssets?.proceduralSet192?.(set192,'cabin-'+kind,512)||set192; /*192 baked KTX2 twin, generator fallback*/
}
/*212 skip micro() when the baked KTX2 twin replaces it: on the
 * desktop tier every cabin kind has a 512 proc192 twin (same pixels
 * micro() would generate), so generating 13 sets of 512x512x3 maps
 * only to swap them async was seconds of cabin apply. Assign a 4x4
 * neutral placeholder set (same repeat/wrap/filter/anisotropy and
 * near-final mean values, so material colour carries the look while
 * loading), load the twins directly (bounded concurrency, same
 * transform copy + staged upload/CPU release as proc192), and swap
 * only material slots still referencing the exact placeholder or a
 * registered panel-variant clone of it. Any twin failure generates
 * micro() late for that kind and swaps that in instead — the
 * generator remains the fallback, just no longer the default.
 * Phone tier (128 generator, no matching twin) is unchanged. */
const TWIN212=new Set(['fabric','fabricInsert','webbing','metal','floor','liner','panel','utility','windowFrame','seal','fascia','bezel','trim']);
const texInfo212=new WeakMap(); /* placeholder/variant tex -> {ctx,kind,slot,variant} */
let twinActive212=0;const twinQueue212=[];
function twinPump212(){while(twinActive212<3&&twinQueue212.length){const job=twinQueue212.shift();twinActive212++;job().catch(()=>{}).finally(()=>{twinActive212--;twinPump212();});}}
function copyTransform212(dst,src){
 dst.wrapS=src.wrapS;dst.wrapT=src.wrapT;dst.anisotropy=src.anisotropy;
 dst.magFilter=src.magFilter;dst.minFilter=src.minFilter;
 dst.flipY=false;dst.generateMipmaps=false;
 if(dst.repeat&&src.repeat)dst.repeat.copy(src.repeat);
 if(dst.offset&&src.offset)dst.offset.copy(src.offset);
 if(dst.center&&src.center)dst.center.copy(src.center);
 dst.rotation=src.rotation||0;dst.channel=src.channel||0;
}
function swapSlot212(ctx,kind,slot,replacementFor){
 let swapped=0;const seen=new Set(),replaced=new Set();
 walk98(ctx.upper,o=>{
  for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
   if(!m||seen.has(m))continue;seen.add(m);
   const tex=m[slot],info=tex&&texInfo212.get(tex);
   if(!info||info.ctx!==ctx||info.kind!==kind||info.slot!==slot)continue; /* identity: never clobber a later edit */
   const rep=replacementFor(tex,info);
   if(rep&&rep!==tex){m[slot]=rep;swapped++;replaced.add(tex);}
  }
 });
 for(const tex of replaced)try{tex.dispose?.();}catch(e){}
 return swapped;
}
async function loadTwin212(T,ctx,kind,set){
 const report=ctx.report;let generated=null;
 for(const slot of ['map','normalMap','roughnessMap']){
  const url=`assets/tex/proc192/cabin-${kind}-${slot}.ktx2`;let ktx2=null;
  try{ktx2=await window.LunxAssets.loadKTX2Texture(url,true,{configure:t=>{copyTransform212(t,set[slot]);t.name=`proc192:cabin-${kind}:${slot}`;}});}catch(e){ktx2=null;}
  if(ktx2?.isCompressedTexture){
   const clones=new Map();
   report.bindings+=swapSlot212(ctx,kind,slot,(tex,info)=>{
    if(!info.variant)return ktx2;
    let rep=clones.get(tex);
    if(!rep){rep=ktx2.clone();copyTransform212(rep,tex);rep.name=ktx2.name;clones.set(tex,rep);}
    return rep;
   });
   report.swapped++;
   /*212 staged upload + CPU mip release with URL restore address,
    * variant clones included while mips are still resident. */
   try{await window.LunxAssets.stageUpload191?.([ktx2,...clones.values()],()=>({url}));}catch(e){}
  }else{
   report.failed++;
   if(!generated)generated=micro(T,kind); /*212 late generator fallback*/
   const gen=generated[slot],variantClones=new Map();
   report.bindings+=swapSlot212(ctx,kind,slot,(tex,info)=>{
    if(!info.variant)return gen;
    let rep=variantClones.get(tex);
    if(!rep){rep=gen.clone();copyTransform212(rep,tex);rep.flipY=gen.flipY;rep.generateMipmaps=true;rep.needsUpdate=true;rep=window.LunxAssets?.registerProceduralClone192?.(rep,gen)||rep;variantClones.set(tex,rep);}
    return rep;
   });
   report.fallback++;
  }
 }
 report.pending--;
}
function cabinTextureSet212(T,kind,ctx){
 const phone=typeof navigator!=='undefined'&&(/iPhone|iPad|Android/i.test(navigator.userAgent)||(navigator.deviceMemory>0&&navigator.deviceMemory<=4));
 if(!ctx||phone||!TWIN212.has(kind)||typeof window==='undefined'||!window.LunxAssets?.loadKTX2Texture)return micro(T,kind);
 const fabrics=kind==='fabric'||kind==='fabricInsert'||kind==='webbing',insert=kind==='fabricInsert',metal=kind==='metal',floor=kind==='floor',liner=kind==='liner'||kind==='panel'||kind==='utility'||kind==='windowFrame';
 const scale=liner?1:insert?2:fabrics?3:floor?5:metal?2:3;
 const baseR={fabric:239,fabricInsert:235,webbing:245,metal:144,floor:204,liner:192,panel:196,utility:184,windowFrame:169,seal:239,fascia:177,bezel:153,trim:207}[kind]??210;
 const make=(rgba,color=false)=>{const data=new Uint8Array(4*4*4);for(let i=0;i<16;i++)data.set(rgba,4*i);const t=new T.DataTexture(data,4,4,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(scale,scale);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 const set={normalMap:make([128,128,255,255]),roughnessMap:make([baseR,baseR,baseR,255]),map:make([244,244,244,255],true)};
 set._skip212={ctx,kind};
 for(const slot of ['map','normalMap','roughnessMap']){set[slot].name=`cabin212-placeholder:${kind}:${slot}`;texInfo212.set(set[slot],{ctx,kind,slot,variant:false});}
 ctx.report.kinds.push(kind);ctx.report.pending++;
 twinQueue212.push(()=>loadTwin212(T,ctx,kind,set));twinPump212();
 return set;
}
// Fit the optical normal to the actual pane's thinnest principal direction.
// Preserve every vertex and the original window rim. The central surface
// represents low-optical-power laminated glass, not a curved funhouse mirror.
function opticalPane(T,o){
 const source=o.geometry,p=source?.attributes?.position,n=source?.attributes?.normal;if(!p||!n||p.count<3)return null;
 const c=new T.Vector3(),v=new T.Vector3();for(let i=0;i<p.count;i++)c.add(v.fromBufferAttribute(p,i));c.multiplyScalar(1/p.count);
 const cov=[[0,0,0],[0,0,0],[0,0,0]],e=[[1,0,0],[0,1,0],[0,0,1]];
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).sub(c);const q=[v.x,v.y,v.z];for(let j=0;j<3;j++)for(let k=0;k<3;k++)cov[j][k]+=q[j]*q[k]/p.count;}
 for(let iter=0;iter<24;iter++){
  let i=0,j=1;for(const [a,b] of [[0,2],[1,2]])if(Math.abs(cov[a][b])>Math.abs(cov[i][j])){i=a;j=b;}
  if(Math.abs(cov[i][j])<1e-11)break;
  const phi=.5*Math.atan2(2*cov[i][j],cov[j][j]-cov[i][i]),cs=Math.cos(phi),sn=Math.sin(phi);
  for(let k=0;k<3;k++){const a=cov[k][i],b=cov[k][j];cov[k][i]=cs*a-sn*b;cov[k][j]=sn*a+cs*b;}
  for(let k=0;k<3;k++){const a=cov[i][k],b=cov[j][k];cov[i][k]=cs*a-sn*b;cov[j][k]=sn*a+cs*b;}
  for(let k=0;k<3;k++){const a=e[k][i],b=e[k][j];e[k][i]=cs*a-sn*b;e[k][j]=sn*a+cs*b;}
 }
 const k=[0,1,2].sort((a,b)=>cov[a][a]-cov[b][b])[0],axis=new T.Vector3(e[0][k],e[1][k],e[2][k]).normalize();
 if(!Number.isFinite(axis.lengthSq())||axis.lengthSq()<.9)return null;
 const clone=source.clone(),out=clone.attributes.normal;let adjusted=0;
 for(let i=0;i<out.count;i++){v.fromBufferAttribute(n,i).normalize();const dot=v.dot(axis);if(Math.abs(dot)<.35)continue;v.lerp(axis.clone().multiplyScalar(Math.sign(dot)),.92).normalize();out.setXYZ(i,v.x,v.y,v.z);adjusted++;}
 if(!adjusted){clone.dispose();return null;}out.needsUpdate=true;o.geometry=clone;return {adjusted,total:out.count};
}
// Fit furniture in a persistent cabin-relative frame. Coordinates are visual
// simulator metres, not certified pressure-vessel or human-factors dimensions.
function furniture(T,cabin){
 const consoleNode=find98(cabin,'Flight_display_console'),deck=find98(cabin,'Cabin_deck'),liner=find98(cabin,'Segmented_curved_cabin_liner');
 const seats=['01','02','03','04'].map(n=>find98(cabin,'Seat_'+n));
 if(!consoleNode||!deck||!liner||seats.some(o=>!o))throw Error('Missing original furniture/liner anchors');
 return {consoleNode,deck,liner,seats};
}
function framePoints(T,node,inv,step=1){
 const points=[],q=new T.Vector3(),m=new T.Matrix4();
 walk98(node,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||o.isSkinnedMesh)return;
  m.multiplyMatrices(inv,o.matrixWorld);const p=o.geometry.attributes.position;
  // Sample actual surface vertices (not rotated world AABB corners).
  // Every vertex is used for bounds and final envelope verification.
  for(let i=0;i<p.count;i+=step){q.fromBufferAttribute(p,i).applyMatrix4(m);if(Number.isFinite(q.x+q.y+q.z))points.push([q.x,q.y,q.z]);}
 });
 return points;
}
function pointBounds(T,pts){
 const b=new T.Box3(),q=new T.Vector3();for(const p of pts)b.expandByPoint(q.fromArray(p));return b;
}
function makeFrame(T,cabin,f){
 updateWorldMatrix98(cabin,true,true);
 const box=o=>box98(new T.Box3(),o);
 const center=box(f.liner).getCenter(new T.Vector3()),F=box(f.consoleNode).getCenter(new T.Vector3());
 const A=f.seats.reduce((v,o)=>v.add(box(o).getCenter(new T.Vector3())),new T.Vector3()).multiplyScalar(.25);
 const z=F.clone().sub(A);z.y=0;
 if(z.length()<.05)throw Error('Ambiguous cabin fore/aft axis');
 if(Math.abs(z.x)>Math.abs(z.z))z.set(Math.sign(z.x),0,0);else z.set(0,0,Math.sign(z.z));
 const y=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(y,z).normalize();
 const frame=new T.Matrix4().makeBasis(x,y,z).setPosition(center);
 return cabin.matrixWorld.clone().invert().multiply(frame);
}
function linerProfile(T,liner,inv,deckNode){
 const pts=framePoints(T,liner,inv),b=pointBounds(T,pts),n=32,dy=(b.max.y-b.min.y)/n,ys=Array(n+1).fill(Infinity);
 if(pts.length<100||!(dy>0))throw Error('Insufficient liner sampling');
 for(const p of pts){const k=Math.max(0,Math.min(n,Math.round((p[1]-b.min.y)/dy)));ys[k]=Math.min(ys[k],Math.hypot(p[0],p[2]));}
 // The deck closes the measured gap below the segmented liner.
 const floorPts=deckNode?framePoints(T,deckNode,inv):[];
 const floor=pointBounds(T,floorPts);
 const floorTop=floorPts.length?floor.max.y:b.min.y;
 const floorBottom=floorPts.length?floor.min.y:b.min.y;
 const floorRadius=floorPts.length?Math.min(floor.max.x,-floor.min.x,floor.max.z,-floor.min.z):0;
 const radius=y=>{
  if(y<Math.min(b.min.y,floorBottom)-.005||y>b.max.y+.005)return -Infinity;
  if(y<b.min.y-.005){
   if(!floorPts.length)return -Infinity;
   const bottomR=ys.find(Number.isFinite);
   return Math.min(floorRadius,bottomR??floorRadius);
  }
  const k=Math.max(0,Math.min(n,Math.round((y-b.min.y)/dy)));
  let near=[];for(let j=Math.max(0,k-1);j<=Math.min(n,k+1);j++)if(Number.isFinite(ys[j]))near.push(ys[j]);
  if(!near.length){for(let d=2;d<=n;d++){for(const j of [k-d,k+d])if(j>=0&&j<=n&&Number.isFinite(ys[j]))near.push(ys[j]);if(near.length)break;}}
  return near.length?Math.min(...near):0;
 };
 return {b,pts:pts.length,radius,floorTop,floorBottom,floorRadius};
}
function gapFor(pts,profile){let g=Infinity;for(const p of pts)g=Math.min(g,profile.radius(p[1])-Math.hypot(p[0],p[2]));return g;}
// Fast early-out for the search; the final audit still measures all vertices.
function fitGap(pts,plan,profile,required){
 let g=Infinity;
 for(const p of pts){
  const x=(p[0]-plan.cx)*plan.sx+plan.x,z=(p[2]-plan.cz)*plan.sz+plan.z;
  const v=(p[3]??profile.radius(p[1]+(plan.dy||0)))-Math.hypot(x,z);
  if(v<required)return v;g=Math.min(g,v);
 }return g;
}
function cacheRadius(pts,profile){for(const p of pts)p[3]=profile.radius(p[1]);}
/*212 fitGap search subsample: the console carries far more vertices
 * than the placement search needs (fitGap self ~10-16s of cabin
 * apply). Search on a deterministic stride sample plus the points
 * that can bind the wall gap (per-height-band max radius / max |x|,
 * global x/z extremes); every candidate that would become the best
 * plan is then audited on ALL console vertices before acceptance,
 * so plannedWallGap and the chosen plan keep full-vertex truth.
 * Seat pairs use the same subsample filter with a full-vertex audit
 * of the pair that would be chosen (a full pass always passes the
 * subset, so the chosen pair is identical to the full search). */
function consoleSearchPoints212(pts,b){
 const CAP=4096;if(pts.length<=CAP)return pts;
 const keep=new Set(),stride=Math.ceil(pts.length/CAP);
 for(let i=0;i<pts.length;i+=stride)keep.add(pts[i]);
 const bands=96,dy=(b.max.y-b.min.y)/bands||1,bandR=new Array(bands),bandX=new Array(bands);
 let minX=pts[0],maxX=pts[0],minZ=pts[0],maxZ=pts[0];
 for(const p of pts){
  if(p[0]<minX[0])minX=p;if(p[0]>maxX[0])maxX=p;if(p[2]<minZ[2])minZ=p;if(p[2]>maxZ[2])maxZ=p;
  const k=Math.max(0,Math.min(bands-1,Math.floor((p[1]-b.min.y)/dy))),r=Math.hypot(p[0],p[2]);
  if(!bandR[k]||r>bandR[k].r)bandR[k]={p,r};
  if(!bandX[k]||Math.abs(p[0])>Math.abs(bandX[k][0]))bandX[k]=p;
 }
 for(const e of bandR)if(e)keep.add(e.p);
 for(const p of bandX)if(p)keep.add(p);
 keep.add(minX);keep.add(maxX);keep.add(minZ);keep.add(maxZ);
 return [...keep];
}

function measureLayout(T,cabin){
 const f=furniture(T,cabin),local=cabin.userData.heroLayoutFrame;if(!local)return {error:'No stable cabin reference frame'};
 updateWorldMatrix98(cabin,true,true);
 const frame=cabin.matrixWorld.clone().multiply(new T.Matrix4().fromArray(local)),inv=frame.clone().invert(),profile=linerProfile(T,f.liner,inv,f.deck);
 const seatPts=f.seats.map(o=>framePoints(T,o,inv)),consolePts=framePoints(T,f.consoleNode,inv),seatBoxes=seatPts.map(p=>pointBounds(T,p)),cb=pointBounds(T,consolePts);
 const floor=pointBounds(T,framePoints(T,f.deck,inv));
 const seatDeckOffsets=seatBoxes.map(b=>b.min.y-floor.max.y);
 const sorted=seatBoxes.slice().sort((a,b)=>a.getCenter(new T.Vector3()).z-b.getCenter(new T.Vector3()).z),rows=[sorted.slice(0,2),sorted.slice(2)];
 const ranges=rows.map(r=>[Math.min(...r.map(b=>b.min.z)),Math.max(...r.map(b=>b.max.z))]);ranges.push([cb.min.z,cb.max.z]);
 const aisle=rows.map(r=>{const a=r.slice().sort((a,b)=>a.min.x-b.min.x);return a[1].min.x-a[0].max.x;});
 // Radial profile is conservative for the circular liner. Also raycast
 // actual liner triangles at a deterministic sample of console vertices.
 const wallMat=new T.MeshBasicMaterial({side:T.DoubleSide}),walls=[];
 walk98(f.liner,o=>{if(!o.isMesh||!o.geometry)return;const m=new T.Mesh(o.geometry,wallMat);m.matrixAutoUpdate=false;m.matrix.multiplyMatrices(inv,o.matrixWorld);m.matrixWorld.copy(m.matrix);walls.push(m);});
 const ray=new T.Raycaster(),origin=new T.Vector3(),dir=new T.Vector3();
 let rayGap=Infinity,hits=0,misses=0;
 const stride=Math.max(1,Math.floor(consolePts.length/360));
 // Include the lateral extremes of the full bank as well as sampled vertices.
 const extremes=consolePts.slice().sort((a,b)=>a[0]-b[0]);
 const samples=consolePts.filter((p,i)=>i%stride===0).concat(extremes.slice(0,8),extremes.slice(-8));
 for(const p of samples){const r=Math.hypot(p[0],p[2]);if(r<.01)continue;origin.set(0,p[1],0);dir.set(p[0]/r,0,p[2]/r);ray.set(origin,dir);ray.near=.01;ray.far=8;const hit=intersectObjects98(ray,walls,false)[0];if(hit){hits++;rayGap=Math.min(rayGap,hit.distance-r);}else misses++;}
 wallMat.dispose();
 return {seatCount:4,seatDeckOffsets,linerY:[profile.b.min.y,profile.b.max.y],deckY:[floor.min.y,floor.max.y],seatBounds:seatBoxes.map(b=>[b.min.toArray(),b.max.toArray()]),consoleBounds:[cb.min.toArray(),cb.max.toArray()],clearances:[ranges[1][0]-ranges[0][1],ranges[2][0]-ranges[1][1]],aisle,consoleWallGap:gapFor(consolePts,profile),seatWallGaps:seatPts.map(p=>gapFor(p,profile)),rayWallGap:Number.isFinite(rayGap)?rayGap:null,rayHits:hits,rayMisses:misses,consoleWidth:cb.max.x-cb.min.x,consoleDepth:cb.max.z-cb.min.z,linerVertices:profile.pts,ranges,frame:'cabin-relative actual mesh vertices'};
}
function reflow(T,cabin){
 let f;try{f=furniture(T,cabin);}catch(e){return {error:e.message};}
 updateWorldMatrix98(cabin,true,true);
 const local=makeFrame(T,cabin,f),frame=cabin.matrixWorld.clone().multiply(local),inv=frame.clone().invert();
 cabin.userData.heroLayoutFrame=local.toArray();
 const profile=linerProfile(T,f.liner,inv,f.deck),deck=pointBounds(T,framePoints(T,f.deck,inv));
 const items=f.seats.map(o=>{const pts=framePoints(T,o,inv),b=pointBounds(T,pts);
  // Align complete seat bases and their crew to the real deck top.
  const dy=deck.max.y+.008-b.min.y;
  return {o,pts,b,c:b.getCenter(new T.Vector3()),s:b.getSize(new T.Vector3()),dy};
 }).sort((a,b)=>a.c.z-b.c.z);
 const cp=framePoints(T,f.consoleNode,inv),cb=pointBounds(T,cp),cc=cb.getCenter(new T.Vector3()),cs=cb.getSize(new T.Vector3());
 cacheRadius(cp,profile);items.forEach(i=>{for(const p of i.pts)p[3]=profile.radius(p[1]+i.dy);});
 const cpSearch=consoleSearchPoints212(cp,cb); /*212 subsample for search, full cp for audit*/
 items.forEach(i=>{i.searchPts=consoleSearchPoints212(i.pts,i.b);}); /*212 seat search subsample; chosen pair full-audited below (console-only left seat fitGap as the remaining ~12s)*/
 const rows=[items.slice(0,2),items.slice(2)],before=measureLayout(T,cabin);
 const rowDepth=rows.map(r=>Math.max(...r.map(i=>i.s.z)));
 const gap=.14,frontGap=.22,minAisle=.30,wallGap=.055;
 // Start near the existing display bank. Search for compact, collision-free
 // placement in the actual liner; keep seat proportions as far as possible.
 /*212 search on subsampled console+seat points, collect every
  * candidate, then full-vertex audit in score order: the first
  * candidate passing ALL console and seat vertices is the plan
  * (plannedWallGap is that full audit). Auditing every candidate
  * inline cost as much as the old full search. If no subsample
  * candidate survives the full audit, rerun the exact full-vertex
  * search (old behaviour) rather than fail. */
 const rearLimit=Math.max(deck.min.z+.045,profile.b.min.z+.10);
 function search212(consolePts,useFullSeats){
  const candidates=[],diagnostic={longitudinal:0,consoleFits:0,seatFits:0};
  for(const cDepthScale of [.85,.78,.68,.58,.50,.44,.38])for(const seatDepthScale of [1,.95,.90,.85,.80,.75,.70,.66]){
   const cd=cs.z*cDepthScale,d0=rowDepth[0]*seatDepthScale,d1=rowDepth[1]*seatDepthScale;
   const earliest=rearLimit+d0+gap+d1+frontGap+cd/2;
   const latest=Math.min(deck.max.z+.04,profile.b.max.z-.08)-cd/2;
   if(earliest>latest)continue;diagnostic.longitudinal++;
   const start=Math.min(latest,Math.max(earliest,cc.z+.08)),zs=[start,earliest];for(let z=start-.035;z>earliest;z-=.035)zs.push(z);
   for(const z of zs){
    for(const sx of [.94,.88,.82,.76,.70,.64,.58,.52,.46,.40]){
     const plan={cx:cc.x,cz:cc.z,x:0,z,sx,sz:cDepthScale};
     if(fitGap(consolePts,plan,profile,wallGap)<wallGap)continue;diagnostic.consoleFits++;
     const frontZ=z-cd/2-frontGap-d1/2,rearZ=frontZ-d1/2-gap-d0/2;
     const plans=[];let valid=true,seatQuality=0;
     for(let j=0;j<2;j++){
      const rr=rows[j].slice().sort((a,b)=>a.c.x-b.c.x),rz=j?frontZ:rearZ;let fit=null;
      for(const width of [1,.95,.90,.85,.80,.75,.70]){
       for(const extra of [.008,.025,.07,.12]){
        const pair=rr.map((a,k)=>({a,plan:{cx:a.c.x,cz:a.c.z,x:(k?1:-1)*(minAisle/2+a.s.x*width/2+extra),z:rz,sx:width,sz:seatDepthScale,dy:a.dy}}));
        if(pair.every(v=>fitGap(useFullSeats?v.a.pts:v.a.searchPts,v.plan,profile,.025)>=.025)){fit=pair;break;}
       }if(fit)break;
      }
      if(!fit){valid=false;break;}plans.push(...fit);seatQuality+=fit[0].plan.sx;
     }
     if(!valid)continue;diagnostic.seatFits++;
     const score=seatDepthScale*5+seatQuality*2+sx*2+cDepthScale-Math.abs(z-cc.z)*.25;
     candidates.push({score,plan,plans});
     break;
    }
   }
  }
  candidates.sort((a,b)=>b.score-a.score);
  return {candidates,diagnostic};
 }
 let {candidates,diagnostic}=search212(cpSearch,false),best=null,audited212=0;
 for(const cand of candidates){
  audited212++;
  const cg=fitGap(cp,cand.plan,profile,wallGap); /*212 full-vertex final audit*/
  if(cg<wallGap)continue;
  if(!cand.plans.every(v=>fitGap(v.a.pts,v.plan,profile,.025)>=.025))continue;
  best={...cand,cg};break;
 }
 if(!best&&candidates.length){
  const full=search212(cp,true);diagnostic=full.diagnostic;
  if(full.candidates.length){const cand=full.candidates[0];best={...cand,cg:fitGap(cp,cand.plan,profile,wallGap)};}
 }
 if(!best)return {error:'No furniture arrangement fits sampled liner with required clearances',before,diagnostic,deck:deck.min.toArray().concat(deck.max.toArray()),liner:[profile.b.min.toArray(),profile.b.max.toArray()],seatMountCorrections:items.map(i=>i.dy)};
 // Store real TRS on wrappers, not a manually frozen matrix. Preserve all
 // original node names/TRS for the existing animation mixer and ray controls.
 function wrap(o,plan){
  const parent=o.parent;updateWorldMatrix98(parent,true,false);
  const xf=new T.Matrix4().makeTranslation(plan.x,plan.dy||0,plan.z).multiply(new T.Matrix4().makeScale(plan.sx,1,plan.sz)).multiply(new T.Matrix4().makeTranslation(-plan.cx,0,-plan.cz));
  const world=frame.clone().multiply(xf).multiply(inv),m=parent.matrixWorld.clone().invert().multiply(world).multiply(parent.matrixWorld);
  const wrapper=new T.Group();wrapper.name='V60 fitted '+o.name;wrapper.matrixAutoUpdate=false;wrapper.matrix.copy(m);parent.add(wrapper);wrapper.add(o);wrapper.matrixWorldNeedsUpdate=true;updateMatrixWorld98(wrapper,true);
 }
 const crew=[];walk98(cabin,o=>{if(!/^Astronaut_\d+_ROOT$/i.test(o.name))return;let _seated=false;ancestors98(o.parent,function(a){if(a===cabin)return false;if(f.seats.includes(a)){_seated=true;return false;}});if(_seated)return; /* deep-local-98 */
  const c=box98(new T.Box3(),o).getCenter(new T.Vector3()).applyMatrix4(inv);const p=best.plans.slice().sort((a,b)=>a.a.c.distanceToSquared(c)-b.a.c.distanceToSquared(c))[0];crew.push({o,plan:p.plan});
 });
 wrap(f.consoleNode,best.plan);best.plans.forEach(({a,plan})=>wrap(a.o,plan));crew.forEach(({o,plan})=>wrap(o,plan));
 updateWorldMatrix98(cabin,true,true);
 const supportCount=consoleSupports(T,cabin,f,frame);
 const after=measureLayout(T,cabin);
 return {...after,before,diagnostic,supportCount,consoleScale:[best.plan.sx,best.plan.sz],seatScales:best.plans.map(v=>[v.plan.sx,v.plan.sz]),crewAligned:crew.length,plannedWallGap:best.cg,consoleSearchPts:cpSearch.length,consoleFullPts:cp.length,seatSearchPts:items.map(i=>i.searchPts.length),seatFullPts:items.map(i=>i.pts.length),candidatesAudited212:audited212};
}
// Cosmetic support geometry uses existing console and deck anchors. Every
// added support is inside the fitted console envelope and sampled liner.
function consoleSupports(T,cabin,f,frame){
 if(!T.CylinderGeometry||!T.BoxGeometry)return 0;
 updateWorldMatrix98(cabin,true,true);
 const inv=frame.clone().invert(),profile=linerProfile(T,f.liner,inv,f.deck);
 const cb=pointBounds(T,framePoints(T,f.consoleNode,inv)),db=pointBounds(T,framePoints(T,f.deck,inv)),size=cb.getSize(new T.Vector3()),c=cb.getCenter(new T.Vector3());
 const housing=find98(f.consoleNode,'V37_sculpted_control_fascia');
 if(!housing)return 0;
 const hb=pointBounds(T,framePoints(T,housing,inv)),hc=hb.getCenter(new T.Vector3());
 const upperY=Math.max(cb.min.y+.08,hb.min.y+.045);
 // The lower feet meet the top of the original deck; supports do not
 // extend behind the fitted rear face into seat/leg clearance.
 const lowerY=db.max.y+.015;
 if(upperY-lowerY<.12)return 0;
 const mat=new T.MeshStandardMaterial({color:0x4a535c,metalness:.65,roughness:.51});
 const footMat=new T.MeshStandardMaterial({color:0x798087,metalness:.48,roughness:.63});
 const parts=[];let count=0;
 const add=(geometry,material,position,rotation,name)=>{
  const m=new T.Mesh(geometry,material);m.name='V60 fitted console '+name;m.position.copy(position);if(rotation)m.quaternion.copy(rotation);m.updateMatrix();
  const transform=f.consoleNode.matrixWorld.clone().invert().multiply(frame).multiply(m.matrix);
  transform.decompose(m.position,m.quaternion,m.scale);m.updateMatrix();f.consoleNode.add(m);m.castShadow=true;m.receiveShadow=true;updateWorldMatrix98(f.consoleNode,true,true);
  const pts=framePoints(T,m,inv),b=pointBounds(T,pts);
  if(b.min.z<cb.min.z-.005||b.max.z>cb.max.z+.005||b.min.x<cb.min.x||b.max.x>cb.max.x||gapFor(pts,profile)<.055){f.consoleNode.remove(m);geometry.dispose();return false;}
  parts.push(m);count++;return true;
 };
 for(const side of [-1,1]){
  const x=c.x+side*size.x*.24,z=Math.min(cb.max.z-.045,Math.max(cb.min.z+.045,hc.z+.06));
  const a=new T.Vector3(x,lowerY,z),b=new T.Vector3(x,upperY,z),d=b.clone().sub(a);
  if(add(new T.CylinderGeometry(.035,.042,d.length(),12),mat,a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),'support '+side)){
   add(new T.BoxGeometry(.13,.035,.075),footMat,a.clone().add(new T.Vector3(0,.005,0)),null,'foot plate '+side);
   add(new T.BoxGeometry(.13,.06,.075),mat,b.clone(),null,'upper mount '+side);
  }
 }
 return count;
}
// The original display-glass meshes are the actual visible screen faces.
// Three independent textures per cabin, no new screen geometry or HUD.
const liveBanks=new WeakMap(),bankByUpper=new WeakMap();
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const value=(v,d=0,unit='')=>finite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})+unit:'—';
const pct=v=>finite(v)?value(v*100,0,'%'):'—';
const km=v=>value(finite(v)?v/1000:null,2,' km');
const speed=v=>value(v,0,' m/s');
const clock=v=>finite(v)?(v<0?'T−':'T+')+Math.floor(Math.abs(v)/3600).toString().padStart(2,'0')+':'+Math.floor(Math.abs(v)/60%60).toString().padStart(2,'0')+':'+Math.floor(Math.abs(v)%60).toString().padStart(2,'0'):'—';
function displayIndex(o,cabin){
 let idx=null;ancestors98(o,function(n){if(n===cabin)return false;const m=n.name?.match(/(?:display|screen)[_ -]*0?([123])(?:\D|$)/i);if(m){idx=+m[1];return false;}}); /* deep-local-98 */
 return idx;
}
function launchData(st){
 const s=st?.snap,r=st?.returnSnap,active=r||s,detached=s?.phase==='dragon-coast'||!!s?.spentUpper;
 return {source:r?'INTEGRATED RETURN':s?'INTEGRATED ASCENT':'PAD / STANDBY',phase:r?.phase||s?.phase||'on pad',elapsed:r?(s?.t||0)+r.t:s?.t??st?.t,epoch:null,
  destination:st?.missionDestination||'earth',altitudeM:active?.altitude,speedMps:r?.speedInertial??s?.speed,speedLabel:'INERTIAL SPEED',verticalMps:r?.radialSpeed??s?.vr,pitchDeg:r?null:s?.pitchDeg,
  apoapsisM:r?null:s?.orbit?.apoapsisAltitude,periapsisM:r?null:s?.orbit?.periapsisAltitude,
  boosterKg:s?.propellant?.stage1Kg,upperKg:detached||r?null:s?.propellant?.stage2Kg,dragonFuelKg:r?.propulsion?.fuelKg??null,deltaVMps:r?(r.propulsion?.dryKg>0?r.propulsion.ispS*9.80665*Math.log1p(r.propulsion.fuelKg/r.propulsion.dryKg):null):detached?null:s?.deltaV?.remainingMps,
  massKg:r?.massKg??s?.massKg,throttle:r?(r.propulsion?.thrustN>0?r.propulsion.actualThrustN/r.propulsion.thrustN:null):s?.throttle,thrustN:r?r.propulsion?.actualThrustN:s?.actualThrustN,massFlowKgS:r?r.propulsion?.massFlowKgS:s?.massFlowKgS,loadG:r?.g??s?.feltG,pressurePa:active?.q,shield:r?.shieldRemaining,heatWm2:r?.heatWm2,chutes:r?.chuteStatus,
  guidance:r?'return':s?.guidance,warning:r?.failure||(s?.aborted?'MISSION ABORTED':s?.warnings?.[0])||null,boosterPhase:s?.booster?.phase,detached};
}
function orbitalData(obs,transfer,orbit){
 const s=transfer?.state,p=s?.propulsion,r=s?.returnVehicle,l=s?.lander;
 const landProfile=l&&root.UniversePhysics?.landingProfile?.(l.id,l.vehicle);
 const fuel=p?.fuelKg??l?.fuelKg;
 const dry=p?.dryKg??l?.dryKg,isp=p?.ispS??landProfile?.ispS;
 const dv=finite(fuel)&&finite(dry)&&dry>0&&finite(isp)?isp*9.80665*Math.log1p(fuel/dry):null;
 return {source:obs?.kind==='integrated'?'INTEGRATED FLIGHT':'ANALYTICAL ORBIT',phase:transfer?.stop||l?.phase||r?.phase||(transfer?.coasting?'coasting':transfer?'transfer':'orbit'),
  elapsed:s?s.elapsed:null /* deep-local-154 one clock */,epoch:obs?.epochMs,destination:transfer?.to||orbit?.id||obs?.id,altitudeM:obs?.referenceAltitudeM,speedMps:obs?.relativeSpeedMps,speedLabel:'BODY-RELATIVE SPEED',verticalMps:obs?.verticalSpeedMps,
  pitchDeg:null,apoapsisM:obs?.apoapsisM,periapsisM:obs?.periapsisM,boosterKg:null,upperKg:null,dragonFuelKg:fuel,deltaVMps:dv,
  massKg:p?p.dryKg+p.fuelKg:l?.massKg??r?.massKg,throttle:p&&finite(p.actualThrustN)&&p.thrustN>0?p.actualThrustN/p.thrustN:null,thrustN:p?.actualThrustN??l?.thrustN,massFlowKgS:p?.massFlowKgS,loadG:obs?.feltG,
  pressurePa:obs?.dynamicPressurePa,shield:r?.shieldRemaining??l?.tps?.shieldRemaining,heatWm2:s?.air?.heat,chutes:r?.phase==='drogue'||r?.phase==='main'?r.phase:null,
  guidance:transfer?.parking?'parking coast':transfer?.coasting?'coast':transfer?'transfer':'orbit preview',warning:transfer?.stop||transfer?.departureWarning||r?.failure||null,detached:true};
}
function pages(d={}){
 return [
  {title:'PROPULSION / VEHICLE',rows:[['VEHICLE MASS',value(d.massKg,0,' kg')],['THROTTLE',pct(d.throttle)],['BOOSTER PROP. / SEPARATE',value(d.boosterKg,0,' kg')],['UPPER STAGE PROP.',d.detached?'DETACHED':value(d.upperKg,0,' kg')],['DRAGON / LANDER PROP.',value(d.dragonFuelKg,1,' kg')],['REMAINING Δv',speed(d.deltaVMps)]],footer:'THRUST '+value(d.thrustN,0,' N')+'   FLOW '+value(d.massFlowKgS,2,' kg/s')+'   LOAD '+value(d.loadG,2,' g')},
  {title:'FLIGHT / NAVIGATION',rows:[['REFERENCE ALTITUDE',km(d.altitudeM)],[d.speedLabel||'SPEED',speed(d.speedMps)],['VERTICAL SPEED',speed(d.verticalMps)],['PITCH',value(d.pitchDeg,1,'°')],['APOAPSIS ALTITUDE',km(d.apoapsisM)],['PERIAPSIS ALTITUDE',km(d.periapsisM)]],footer:'TARGET  '+String(d.destination||'—').toUpperCase()},
  {title:'MISSION / SYSTEMS',rows:[['MISSION PHASE',String(d.phase||'—').toUpperCase()],['GUIDANCE',String(d.guidance||'—').toUpperCase()],['DYNAMIC PRESSURE',value(finite(d.pressurePa)?d.pressurePa/1000:null,2,' kPa')],['HEAT FLUX (MODEL)',value(finite(d.heatWm2)?d.heatWm2/1000:null,1,' kW/m²')],['SHIELD REMAINING',pct(d.shield)],['PARACHUTES',String(d.chutes||'—').toUpperCase()]],footer:d.warning?'CAUTION  '+d.warning:'LIFE SUPPORT / POWER: NO MODEL DATA'}
 ];
}
function fitText(g,s,x,y,max,size,color){
 g.fillStyle=color;g.font='600 '+size+'px monospace';
 while(size>15&&g.measureText(s).width>max)g.font='600 '+(--size)+'px monospace';
 if(g.measureText(s).width>max){while(s.length>1&&g.measureText(s+'…').width>max)s=s.slice(0,-1);s+='…';}
 g.fillText(s,x,y);
}
function drawScreen(entry,page,d){
 const g=entry.ctx,W=entry.canvas.width,H=entry.canvas.height;
 g.fillStyle='#08131e';g.fillRect(0,0,W,H);g.fillStyle='#122b3c';g.fillRect(0,0,W,58);
 fitText(g,page.title,24,37,575,27,'#e6f7ff');fitText(g,clock(d.elapsed),690,37,306,25,'#89dcfc');
 for(let i=0;i<page.rows.length;i++){const x=24+(i%2)*496,y=78+Math.floor(i/2)*122;g.fillStyle='#0e2230';g.fillRect(x,y,480,108);g.strokeStyle='#28495c';g.lineWidth=1.5;g.strokeRect(x+.75,y+.75,478.5,106.5);
  fitText(g,page.rows[i][0],x+15,y+27,450,17,'#91b6c8');fitText(g,page.rows[i][1],x+15,y+77,450,38,'#e4f5fa');}
 g.fillStyle='#102936';g.fillRect(0,451,W,61);fitText(g,page.footer,24,476,976,19,d.warning&&entry.index===3?'#ffca75':'#b8e9ef');
 fitText(g,'LUNX  /  '+(d.source||'NO LIVE DATA')+'  /  SIMULATED',24,501,976,16,'#7099ae');
 entry.texture.needsUpdate=true;
}
function screenTexture(T,index,source){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const texture=new T.CanvasTexture(canvas);texture.name='LUNX live cockpit display '+index;texture.colorSpace=T.SRGBColorSpace;texture.flipY=source?.flipY??true;
 texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;texture.anisotropy=1;
 // Preserve the authored texture orientation and UV channel. Original geometry remains untouched.
 if(source){texture.channel=source.channel||0;texture.wrapS=source.wrapS;texture.wrapT=source.wrapT;texture.offset.copy(source.offset);texture.repeat.copy(source.repeat);texture.center.copy(source.center);texture.rotation=source.rotation;texture.matrixAutoUpdate=source.matrixAutoUpdate;if(!source.matrixAutoUpdate)texture.matrix.copy(source.matrix);}

 const entry={index,canvas,ctx:canvas.getContext('2d'),texture,names:[]};drawScreen(entry,pages()[index-1],{});return entry;
}
function updateTelemetry(upper,data,now=performance.now()){
 let bank=upper&&bankByUpper.get(upper);
 if(!bank){const cabin=find98(upper,cabinName);bank=cabin&&liveBanks.get(cabin);if(bank&&upper)bankByUpper.set(upper,bank);}
 if(!bank)return null;
 if(now-bank.last<200)return bank.report; /* throttle before page build/JSON: was full traversal+pages+stringify every frame */
 const d=data||{},pg=pages(d),key=JSON.stringify([clock(d.elapsed),d.source,pg]);
 /* deep-local-91: re-arm the throttle even when unchanged —
  * bank.last only moved on a redraw, so a steady pad state
  * rebuilt pages + JSON on every call past the first 200 ms. */
 if(key===bank.key){bank.last=now;return bank.report;}
 bank.key=key;bank.last=now;
 for(const [index,entry] of bank.screens)drawScreen(entry,pg[index-1],d);
 bank.report.updates++;bank.report.lastData={...d};bank.report.pages=pg;return bank.report;
}
function telemetryReport(upper){return (upper&&bankByUpper.get(upper))?.report||(()=>{const cabin=find98(upper,cabinName);return cabin&&liveBanks.get(cabin)?.report||null;})();}

// Cabin-only light budget. The same original interior gets this finish
// in launch, orbit and reentry. No global exposure or exterior material edits.
const CABIN_LIGHTING=Object.freeze({diffuseScale:.88,maxDiffuseLuminance:.58,environmentScale:.68,nonLampEmission:.07,screenLinearGain:1,pointCandela:5.5,spotCandela:7,areaIntensity:2.2,directionalIntensity:.55,ambientIntensity:.38}); /* laneC240: was diffuse .68/lights halved/screen gain .72 — cabin read near-black in proof240 */
function balanceCabinLighting(T,cabin){
 const policy=CABIN_LIGHTING,report={materials:0,screenMaterials:0,lights:0,lightTypes:{},emissionReduced:0,maxDiffuseLuminance:0,policy:{...policy}};
 const materials=new Map(),lights=[];
 walk98(cabin,o=>{
  if(o.isLight){lights.push(o);return;}
  if(!o.isMesh||!o.material||o.userData.spacecraftGlazing)return;
  const name=o.name||'';
  const adapt=m=>{
   if(!m||m.userData?.spacecraftGlazing)return m;
   const screen=m.name?.includes('matte simulator display');
   const lamp=/luminaire|light[_ -]?(?:panel|strip|diffuser)|led[_ -]?strip|lamp/i.test(name+' '+(m.name||''));
   const ceiling=/ceiling|roof|overhead|docking[_ -]?(?:compartment[_ -]?)?(?:ring|collar|hatch)|upper[_ -]?cabin[_ -]?liner/i.test(name+' '+(m.name||''));
   const liner=/V34_liner_\d+_\d+|interior_backing_sector/i.test(name);
   const key=m.uuid+':'+(screen?'screen':lamp?'lamp':ceiling?'ceiling':liner?'liner':'surface');
   if(materials.has(key))return materials.get(key);
   const n=m.clone();
   if(screen){n.color.multiplyScalar(policy.screenLinearGain);report.screenMaterials++;}
   else if(n.isMeshStandardMaterial||n.isMeshPhysicalMaterial){
    if(n.color){
     const y=.2126*n.color.r+.7152*n.color.g+.0722*n.color.b;
     const limit=lamp?.38:ceiling?.34:liner?.46:policy.maxDiffuseLuminance; /* laneC240 lit liner/ceiling */
     const factor=Math.min(policy.diffuseScale,y>0?limit/y:1);
     n.color.multiplyScalar(factor);
     report.maxDiffuseLuminance=Math.max(report.maxDiffuseLuminance,.2126*n.color.r+.7152*n.color.g+.0722*n.color.b);
    }
    if(Number.isFinite(n.envMapIntensity))n.envMapIntensity*=policy.environmentScale;
    if(n.emissive&&Number.isFinite(n.emissiveIntensity)){
     const peak=Math.max(n.emissive.r,n.emissive.g,n.emissive.b);
     const emissionCap=lamp?.30:policy.nonLampEmission; /* laneC240 luminaires actually glow */
     if(peak*n.emissiveIntensity>emissionCap){n.emissiveIntensity=emissionCap/peak;report.emissionReduced++;}
    }
   }else if(n.isMeshBasicMaterial&&n.color){n.color.multiplyScalar(lamp?.35:ceiling?.45:.68);}
   if(!screen&&(ceiling||lamp||liner)){if('roughness'in n)n.roughness=Math.max(n.roughness,.82);if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=Math.min(n.specularIntensity,liner?.16:.10);if(Number.isFinite(n.envMapIntensity))n.envMapIntensity*=liner?.8:.5;}
   // Standard glTF dielectric trim can still retain metallic response from
   // the original material. These measured liner panels are molded polymer.
   if(liner&&!screen&&!lamp){n.metalness=0;n.metalnessMap=null;}
   n.needsUpdate=true;materials.set(key,n);report.materials++;return n;
  };
  o.material=Array.isArray(o.material)?o.material.map(adapt):adapt(o.material);
 });
 // Preserve the original light positions, colors, visibility and animations.
 // Cap authored brightness by light type; no additional fake light sources.
 for(const light of lights){
  const before=light.intensity;if(!Number.isFinite(before))continue;
  const ceiling=light.isPointLight?policy.pointCandela:light.isSpotLight?policy.spotCandela:light.isRectAreaLight?policy.areaIntensity:light.isDirectionalLight?policy.directionalIntensity:policy.ambientIntensity;
  light.intensity=Math.min(before*.92,ceiling); /* laneC240: authored cabin lights keep their level (capped), not halved */
  report.lights++;const type=light.type||'Light',entry=report.lightTypes[type]||(report.lightTypes[type]={count:0,before:0,after:0});entry.count++;entry.before+=before;entry.after+=light.intensity;
 }
 return report;
}
// Geometry-derived, cabin-local indirect occlusion. The original vertex
// positions, normals, albedo, UVs and emissive display maps are untouched.
// Bake once, into a spare UV channel; no per-frame ray tracing or postprocess.
// A bounded set of short hemisphere rays provides local contact shading,
// not a claim of full light transport or path-traced global illumination.
// Exact BVH over the same cabin-local occluder triangles the bake used to
// brute-force through Mesh.raycast (every nearby mesh, every triangle, per
// ray — the ~90 s gate block in moon208). Same rays, same material-side
// culling, same near/far and closest-hit rule, so visibility values are
// unchanged; only the triangle search is accelerated. Morph-target
// occluders (none expected in the cabin) stay on the legacy raycast path.
function buildOcclusionBVH(T,occluders,regions){
 const relevant=occluders.filter(q=>!q.legacy&&regions.some(r=>q.bounds.intersectsBox(r)));
 let triCount=0;const spans=[];
 for(const q of relevant){
  const g=q.source.geometry,pos=g.attributes.position,idx=g.index;
  const total=idx?idx.count:pos.count,dr=g.drawRange||{start:0,count:Infinity};
  const start=Math.max(0,dr.start||0),end=Math.min(total,start+(dr.count??Infinity));
  const tris=Math.max(0,Math.floor((end-start)/3));spans.push({q,start,tris});triCount+=tris;
 }
 if(!triCount)return null;
 const verts=new Float32Array(triCount*9),cent=new Float32Array(triCount*3);
 const triSource=new Int32Array(triCount),triSide=new Uint8Array(triCount);
 let w=0;
 for(const {q,start,tris} of spans){
  const g=q.source.geometry,pos=g.attributes.position,idx=g.index,e=q.matrix.elements;
  const tv=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   tv[3*i]=e[0]*x+e[4]*y+e[8]*z+e[12];tv[3*i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];tv[3*i+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
  }
  // Mirrored transforms flip winding: three culls in local space, so a
  // negative determinant swaps front/back in cabin space.
  let side=q.side===T.BackSide?1:q.side===T.DoubleSide?2:0;
  if(side!==2&&q.matrix.determinant()<0)side=side?0:1;
  for(let t=0;t<tris;t++){
   const o=w*9;let cx=0,cy=0,cz=0;
   for(let v=0;v<3;v++){
    const vi=idx?idx.getX(start+3*t+v):start+3*t+v;
    verts[o+3*v]=tv[3*vi];verts[o+3*v+1]=tv[3*vi+1];verts[o+3*v+2]=tv[3*vi+2];
    cx+=tv[3*vi];cy+=tv[3*vi+1];cz+=tv[3*vi+2];
   }
   cent[3*w]=cx/3;cent[3*w+1]=cy/3;cent[3*w+2]=cz/3;
   triSource[w]=q.index;triSide[w]=side;w++;
  }
 }
 const order=new Uint32Array(triCount);for(let i=0;i<triCount;i++)order[i]=i;
 const nb=[],nl=[],nr=[],ns=[],nc=[]; // node bounds(6), left, right, start, count
 const build=(start,count)=>{
  const node=nb.length/6;nb.push(0,0,0,0,0,0);nl.push(-1);nr.push(-1);ns.push(start);nc.push(count);
  let mnx=Infinity,mny=Infinity,mnz=Infinity,mxx=-Infinity,mxy=-Infinity,mxz=-Infinity;
  let cnx=Infinity,cny=Infinity,cnz=Infinity,cxx=-Infinity,cxy=-Infinity,cxz=-Infinity;
  for(let i=start;i<start+count;i++){
   const t=order[i],o=t*9;
   for(let v=0;v<3;v++){
    const x=verts[o+3*v],y=verts[o+3*v+1],z=verts[o+3*v+2];
    if(x<mnx)mnx=x;if(y<mny)mny=y;if(z<mnz)mnz=z;if(x>mxx)mxx=x;if(y>mxy)mxy=y;if(z>mxz)mxz=z;
   }
   const cx=cent[3*t],cy=cent[3*t+1],cz=cent[3*t+2];
   if(cx<cnx)cnx=cx;if(cy<cny)cny=cy;if(cz<cnz)cnz=cz;if(cx>cxx)cxx=cx;if(cy>cxy)cxy=cy;if(cz>cxz)cxz=cz;
  }
  nb[node*6]=mnx;nb[node*6+1]=mny;nb[node*6+2]=mnz;nb[node*6+3]=mxx;nb[node*6+4]=mxy;nb[node*6+5]=mxz;
  const ex=cxx-cnx,ey=cxy-cny,ez=cxz-cnz;
  if(count<=16||(ex<=0&&ey<=0&&ez<=0))return node;
  const axis=ex>=ey&&ex>=ez?0:ey>=ez?1:2,mid=start+(count>>1);
  // Quickselect partition of order[start..start+count) at mid by centroid.
  let lo=start,hi=start+count-1;
  while(lo<hi){
   const pivot=cent[3*order[(lo+hi)>>1]+axis];let i=lo,j=hi;
   while(i<=j){
    while(cent[3*order[i]+axis]<pivot)i++;
    while(cent[3*order[j]+axis]>pivot)j--;
    if(i<=j){const tmp=order[i];order[i]=order[j];order[j]=tmp;i++;j--;}
   }
   if(mid<=j)hi=j;else if(mid>=i)lo=i;else break;
  }
  nl[node]=build(start,mid-start);nr[node]=build(mid,start+count-mid);nc[node]=0;
  return node;
 };
 build(0,triCount);
 return {verts,order,triSource,triSide,nb,nl,nr,ns,nc,triangles:triCount,nodes:nl.length};
}
function occlusionClosest(bvh,ox,oy,oz,dx,dy,dz,near,far,excludeIndex){
 let closest=far;const {verts,order,triSource,triSide,nb,nl,nr,ns,nc}=bvh,stack=[0];
 while(stack.length){
  const node=stack.pop(),b=node*6;
  let tmin=near,tmax=closest,miss=false;
  const o=[ox,oy,oz],d=[dx,dy,dz];
  for(let a=0;a<3;a++){
   const mn=nb[b+a],mx=nb[b+3+a];
   if(Math.abs(d[a])<1e-12){if(o[a]<mn||o[a]>mx){miss=true;break;}continue;}
   let t1=(mn-o[a])/d[a],t2=(mx-o[a])/d[a];if(t1>t2){const tmp=t1;t1=t2;t2=tmp;}
   if(t1>tmin)tmin=t1;if(t2<tmax)tmax=t2;if(tmin>tmax){miss=true;break;}
  }
  if(miss)continue;
  if(nl[node]>=0){stack.push(nl[node],nr[node]);continue;}
  for(let i=ns[node];i<ns[node]+nc[node];i++){
   const t=order[i];if(triSource[t]===excludeIndex)continue;
   const v=t*9,ax=verts[v],ay=verts[v+1],az=verts[v+2];
   const e1x=verts[v+3]-ax,e1y=verts[v+4]-ay,e1z=verts[v+5]-az;
   const e2x=verts[v+6]-ax,e2y=verts[v+7]-ay,e2z=verts[v+8]-az;
   const px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x;
   const det=e1x*px+e1y*py+e1z*pz;
   // FrontSide: hit only when dir·normal<0, i.e. det>0. BackSide is the
   // mirror (three swaps winding and still culls): det<0. DoubleSide: both.
   if(triSide[t]===0?!(det>0):triSide[t]===1?!(det<0):det===0)continue;
   const inv=1/det,tx=ox-ax,ty=oy-ay,tz=oz-az;
   const u=(tx*px+ty*py+tz*pz)*inv;if(u<0||u>1)continue;
   const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x;
   const vv=(dx*qx+dy*qy+dz*qz)*inv;if(vv<0||u+vv>1)continue;
   const dist=(e2x*qx+e2y*qy+e2z*qz)*inv;
   if(dist>=near&&dist<closest)closest=dist;
  }
 }
 return closest;
}
function bakeCabinOcclusion(T,cabin,options={}){
 const bakeT0=performance.now();
 const budget=options.vertexBudget??85000,maxSamples=options.sampleBudget??720,radius=options.radius??.34;
 const report={method:'short-range hemisphere geometry AO',receivers:0,occluders:0,vertices:0,samples:0,rays:0,bytes:0,minVisibility:1,meanVisibility:1,skippedExistingAO:0};
 if(!T.BufferGeometry||!T.DataTexture||!T.Raycaster||!cabin?.updateWorldMatrix)return report;
 updateWorldMatrix98(cabin,true,true);
 const inv=cabin.matrixWorld.clone().invert(),occluders=[],receivers=[],seen=new Set();
 walk98(cabin,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh||o.userData?.spacecraftGlazing||Array.isArray(o.material)||!o.material)return;
  if(o.material.transparent||o.material.opacity===0||o.material.name?.includes('matte simulator display'))return;
  let path='';ancestors98(o,function(n){if(n===cabin)return false;path+=' '+n.name;}); /* deep-local-98 */
  // Dynamic people and articulated hatch parts cannot contribute to a
  // static bake. Lamps and displays must remain independently readable.
  if(/astronaut|crew_\d|hatch|nose_cone|parachute|light[_ -]?(?:panel|strip|diffuser)|luminaire|display_\d/i.test(path))return;
  const k=classification(o.name,o.material.name||'');
  const mat=o.material;if(!mat.isMeshStandardMaterial&&!mat.isMeshPhysicalMaterial)return;
  const matrix=inv.clone().multiply(o.matrixWorld);
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const bounds=o.geometry.boundingBox.clone().applyMatrix4(matrix);
  if(bounds.isEmpty())return;
  const proxy=new T.Mesh(o.geometry,mat);proxy.matrixAutoUpdate=false;proxy.matrixWorld.copy(matrix);
  occluders.push({source:o,proxy,bounds,matrix,side:mat.side,index:occluders.length,legacy:!!o.geometry.morphAttributes?.position?.length});
  if(!['floor','liner','panel','fascia','utility','fabric','trim','bezel','windowFrame'].includes(k)||!o.geometry.attributes.normal)return;
  if(mat.aoMap||o.geometry.attributes.uv3){report.skippedExistingAO++;return;}
  if(o.geometry.attributes.position.count>budget||seen.has(o))return;
  seen.add(o);const size=bounds.getSize(new T.Vector3()),area=size.x*size.y+size.y*size.z+size.z*size.x;
  receivers.push({o,matrix,bounds,area,k,priority:k==='floor'?4:k==='liner'?3:k==='fabric'||k==='fascia'?2:1});
 });
 report.occluders=occluders.length;
 receivers.sort((a,b)=>b.priority-a.priority||b.area-a.area||a.o.name.localeCompare(b.o.name));
 const occluderIndex=new Map(occluders.map(q=>[q.source,q.index]));
 const bvh=buildOcclusionBVH(T,occluders,receivers.map(r=>r.bounds.clone().expandByScalar(radius)));
 report.bvhTriangles=bvh?bvh.triangles:0;report.bvhNodes=bvh?bvh.nodes:0;
 const data=new Uint8Array(256*4);for(let i=0;i<256;i++)data.set([i,i,i,255],i*4);
 const atlas=new T.DataTexture(data,256,1,T.RGBAFormat);atlas.name='LUNX cabin indirect visibility';atlas.colorSpace=T.NoColorSpace;atlas.channel=3;atlas.minFilter=T.LinearFilter;atlas.magFilter=T.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;
 const ray=new T.Raycaster(),p=new T.Vector3(),n=new T.Vector3(),tangent=new T.Vector3(),bitangent=new T.Vector3(),dir=new T.Vector3(),origin=new T.Vector3();
 const normalMatrix=new T.Matrix3();let sum=0;
 for(const item of receivers){
  const {o,matrix,bounds}=item,g=o.geometry,a=g.attributes.position,normal=g.attributes.normal,N=a.count;
  const bytes=Object.values(g.attributes).reduce((s,x)=>s+(x.array?.byteLength||x.data?.array?.byteLength||0),0)+(g.index?.array?.byteLength||0)+N*8;
  if(report.vertices+N>budget||report.samples>=maxSamples||report.bytes+bytes>8*1024*1024)continue;
  // Only nearby original triangles can intersect a short AO ray.
  const region=bounds.clone().expandByScalar(radius),nearby=occluders.filter(q=>q.source!==o&&q.bounds.intersectsBox(region));
  if(!nearby.length)continue;
  const count=Math.min(N,Math.max(8,Math.min(24,Math.ceil(item.area*16))),maxSamples-report.samples);
  if(count<4)continue;
  normalMatrix.getNormalMatrix(matrix);
  const points=[];
  for(let j=0;j<count;j++){
   const i=Math.min(N-1,Math.floor((j+.5)*N/count));
   p.fromBufferAttribute(a,i).applyMatrix4(matrix);n.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();
   if(n.lengthSq()<.5)continue;
   tangent.set(Math.abs(n.y)>.9?1:0,Math.abs(n.y)>.9?0:1,0).cross(n).normalize();bitangent.crossVectors(n,tangent).normalize();
   origin.copy(p).addScaledVector(n,.006);
   let obscured=0;const rays=8;
   for(let k=0;k<rays;k++){
    const u=(k+.5)/rays,phi=k*2.399963229728653,s=Math.sqrt(u);
    dir.copy(n).multiplyScalar(Math.sqrt(1-u)).addScaledVector(tangent,s*Math.cos(phi)).addScaledVector(bitangent,s*Math.sin(phi)).normalize();
    ray.set(origin,dir);ray.near=.004;ray.far=radius;
    // BVH closest hit over the same triangles (own mesh excluded, as
    // before); legacy morph occluders keep the original raycast path.
    let closest=bvh?occlusionClosest(bvh,origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,.004,radius,occluderIndex.get(o)):radius;
    for(const q of nearby){
     if(!q.legacy)continue;
     if(!ray.ray.intersectsBox(q.bounds))continue;
     ray.far=closest;const hit=intersect98(ray,q.proxy,false)[0];if(hit)closest=Math.min(closest,hit.distance);
    }
    obscured+=Math.pow(Math.max(0,1-closest/radius),1.4);report.rays++;
   }
   const visibility=Math.max(.55,1-.65*obscured/rays);
   points.push({p:p.clone(),n:n.clone(),visibility});report.samples++;
  }
  if(points.length<4||points.every(q=>q.visibility>.997))continue;
  // Interpolate sampled visibility over the actual surface vertices.
  // Normals prevent bleeding across opposite sides of thin furnishings.
  const uv=new Float32Array(N*2);
  for(let i=0;i<N;i++){
   p.fromBufferAttribute(a,i).applyMatrix4(matrix);n.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();
   let weight=0,acc=0;
   for(const q of points){const w=Math.pow(Math.max(0,n.dot(q.n)),4)/(p.distanceToSquared(q.p)+.0025);weight+=w;acc+=w*q.visibility;}
   const v=weight>1e-10?acc/weight:1;
   uv[2*i]=(v*255+.5)/256;uv[2*i+1]=.5;sum+=v;report.minVisibility=Math.min(report.minVisibility,v);
  }
  // Keep the source geometry immutable, including shared buffers. Count
  // real cloned attributes against a separate memory ceiling.
  const replacement=g.clone();replacement.setAttribute('uv3',new T.BufferAttribute(uv,2));
  const material=o.material.clone();material.aoMap=atlas;material.aoMapIntensity=.9;material.needsUpdate=true;
  o.geometry=replacement;o.material=material;o.userData.cabinOcclusion=true;
  report.receivers++;report.vertices+=N;report.bytes+=bytes;
 }
 if(!report.receivers)atlas.dispose();else report.meanVisibility=Math.min(1,sum/report.vertices);
 report.bakeMs=Math.round((performance.now()-bakeT0)*10)/10;
 return report;
}
const PANEL_VARIANTS=16;
function panelVariant(t,hashName){
 const cache=t._panelVariants||(t._panelVariants=new Map());
 const bucket=hashName%PANEL_VARIANTS;
 let variant=cache.get(bucket);
 if(!variant){variant={};for(const prop of ['map','normalMap','roughnessMap']){const tex=t[prop].clone();tex.offset.set(((bucket*613)%991)/991,(((bucket*389)+197)%983)/983);tex.rotation=(bucket%4)*Math.PI/2;tex.center.set(.5,.5);tex.needsUpdate=true;variant[prop]=(typeof window!=='undefined'&&window.LunxAssets?.registerProceduralClone192?.(tex,t[prop]))||tex;const skip=t._skip212;if(skip)texInfo212.set(variant[prop],{ctx:skip.ctx,kind:skip.kind,slot:prop,variant:true});} /*192 panel variant clone identity swap; 212 placeholder variant registry*/cache.set(bucket,variant);}
 return variant;
}
function apply(T,upper){
 if(!T.DataTexture||!T.MeshStandardMaterial)return null;
 const cabin=find98(upper,cabinName);if(!cabin)return null;if(cabin.userData.heroReport)return cabin.userData.heroReport;
 const report={classes:{},originalMeshes:0,decorativeDetails:0,layout:reflow(T,cabin),upholstery:{count:0,minLuminance:1,maxLuminance:0},glazing:{count:0,maxSpecular:0,maxClearcoat:0,minTransmission:1,normalAdjustedPanes:0,normalAdjustedVertices:0,closedPaneFrontSide:0,framebufferBlendPanes:0,minOpticalThroughput:1},surfaceMaps:{},linerPalette:{},design:{theme:'Aurora / warm ivory, eucalyptus and midnight teal',panelFinishes:0,patternedInserts:0,seatTones:{},accentStitch:0}};const textures={},cache=new Map(),anchors=[];
 const skipCtx212={upper,report:{kinds:[],pending:0,swapped:0,failed:0,fallback:0,bindings:0}};report.ktx2Skip212=skipCtx212.report; /*212 live-updated as twins land*/
 const bank={screens:new Map(),last:-Infinity,key:null,report:{bound:0,ids:[],meshes:[],updates:0,lastData:null,pages:null}};
 liveBanks.set(cabin,bank);bankByUpper.set(upper,bank);
 walk98(cabin,o=>{
  if(!o.isMesh||!o.material||Array.isArray(o.material))return;report.originalMeshes++;
  const m=o.material;if(!m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial)return;
  let parent=o,_pd=0;while(parent&&parent!==cabin&&_pd++<512){if(/Astronaut_\d+_ROOT/i.test(parent.name))return;parent=parent.parent;} /* deep-local-98 parent cycle */
  const k=classification(o.name,m.name||'');if(!k)return;
  const insert=k==='fabric'&&/seat_cushion|back_padding|lumbar_pad/i.test(o.name);
  const hashName=Array.from(o.name).reduce((h,ch)=>(Math.imul(h,31)+ch.charCodeAt(0))>>>0,2166136261);
  const wallFinish=['liner','panel','utility','windowFrame'].includes(k);
  const textureReady=!!o.geometry?.attributes?.uv;
  if(k==='windowGlass'){const optics=opticalPane(T,o);if(optics){report.glazing.normalAdjustedPanes++;report.glazing.normalAdjustedVertices+=optics.adjusted;}}
  const key=m.uuid+':'+k+':'+!!o.geometry?.attributes?.uv+((['displayGlass','panel','fabric','liner','utility','floor','windowFrame','fascia','stitch'].includes(k))?':'+o.name:'');let n=cache.get(key);
  if(!n){
   n=m.clone();
   const preset={fabric:[.97,0,.03],webbing:[.98,0,.02],stitch:[.94,0,.04],metal:[.53,.66,.44],trim:[.80,.02,.12],bezel:[.57,.09,.20],panel:[.79,.015,.20],liner:[.76,.01,.24],floor:[.85,.01,.12],seal:[.96,0,.03],windowFrame:[.62,.18,.25],fascia:[.73,.04,.16],utility:[.77,.015,.16],displayGlass:[.32,0,.025],windowGlass:[.16,0,.25],displaySurface:[.87,0,.015]}[k];
   n.roughness=preset[0];n.metalness=preset[1];n.envMapIntensity=preset[2];
   if(!['displayGlass','windowGlass','displaySurface','stitch'].includes(k)&&o.geometry?.attributes?.uv){
    const textureKind=insert?'fabricInsert':k;
    const t=textures[textureKind]||(textures[textureKind]=cabinTextureSet212(T,textureKind,skipCtx212));
    // Preserve authored albedo, emissive/display artwork and AO.
    const finish=['fabric','webbing','trim','panel','liner','floor','seal','windowFrame','fascia','utility','bezel','metal'];
    if(finish.includes(k)){n.normalMap=t.normalMap;n.roughnessMap=t.roughnessMap;n.roughness=1;}
    n.normalScale?.setScalar(k==='fabric'?.085:k==='webbing'?.075:k==='metal'?.13:k==='floor'?.22:k==='liner'?.17:.09);
    // Remove the old obvious repeating upholstery albedo from padding only;
    // use a neutral fiber map over its original base color. Keep original
    // webbing markings, display graphics and panel artwork intact.
    if(['fabric','liner','floor','seal','windowFrame','fascia','utility'].includes(k))n.map=t.map;else if(!n.map)n.map=t.map;
    if(!n.roughnessMap){n.roughnessMap=t.roughnessMap;n.roughness=1;}
    if(wallFinish){
     // Different sample phase/orientation for every panel. The same transform
     // is applied to all three maps; original UV/geometry stays intact.
     /* Polish4: quantise panel phase to 16 shared variants per
        texture set instead of 3 fresh GPU texture clones per panel
        (same maps/resolution/variation classes, bounded copies). */
     const variant=panelVariant(t,hashName);
     for(const prop of ['map','normalMap','roughnessMap'])n[prop]=variant[prop];
     report.design.panelFinishes++;
    }
   }
   if(k==='fabric'){
    // glTF used a white color multiplier and a colored upholstery map.
    // Replacing the map without replacing the multiplier bleached the seat.
    // Explicit sRGB textile colors, converted by Three to working linear RGB.
    const base=insert?0x486a70:/headrest/i.test(o.name)?0x405b64:0x2f4457;
    const tone=insert?'eucalyptus insert':/headrest/i.test(o.name)?'muted teal headrest':'midnight blue bolsters';report.design.seatTones[tone]=(report.design.seatTones[tone]||0)+1;if(insert)report.design.patternedInserts++;
    n.color.setHex(base);n.metalness=0;n.roughness=1;n.envMapIntensity=.035;
    if('sheen'in n){n.sheen=.13;n.sheenColor.setHex(0x687f86);n.sheenRoughness=.95;}
    if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.22;
   }
   if(k==='liner'){
    // Establish a measured vertical palette using the original liner mesh
    // positions, not hard-coded row numbers or an exterior shell change.
    const local=cabin.userData.heroLayoutFrame;
    const inv=local?cabin.matrixWorld.clone().multiply(new T.Matrix4().fromArray(local)).invert():cabin.matrixWorld.clone().invert();
    const pts=framePoints(T,o,inv),bounds=pointBounds(T,pts),y=bounds.getCenter(new T.Vector3()).y;
    const name=o.name.toLowerCase(),band=y<-.65?'lower':y>.68?'upper':'middle';
    const palette={lower:0x344c50,middle:0xd3d6cf,upper:0xe8e1d5};
    n.color.setHex(palette[band]);let hash=0;for(const ch of name)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
    n.color.multiplyScalar(.97+(hash%7)*.009);report.linerPalette[band]=(report.linerPalette[band]||0)+1;
    if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.22;
   }
   if(k==='floor'){n.color.setHex(/inspection_cover/i.test(o.name)?0x4c5c61:0x36474c);if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.19;}
   if(k==='seal'){n.color.setHex(0x252a2c);n.metalness=0;if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.16;}
   if(k==='windowFrame'){n.color.setHex(0xb9bcb6);if('clearcoat'in n)n.clearcoat=.02;if('specularIntensity'in n)n.specularIntensity=.30;}
   if(k==='fascia'){n.color.setHex(0x293c43);if('clearcoat'in n)n.clearcoat=.025;if('specularIntensity'in n)n.specularIntensity=.24;}
   if(k==='utility'){n.color.setHex(0x587371);if('clearcoat'in n)n.clearcoat=.01;if('specularIntensity'in n)n.specularIntensity=.22;}
   if(k==='panel'){
    n.color.lerp(new T.Color(0xd1d2ce),.18);
    let hash=0;for(const ch of o.name)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
    n.color.multiplyScalar(.96+(hash%9)*.007);
    if('clearcoat'in n)n.clearcoat=.025;if('specularIntensity'in n)n.specularIntensity=.26;
   }
   if(k==='stitch'){n.color.setHex(0xc1ad85);n.metalness=0;n.roughness=.94;report.design.accentStitch++;}
   if(k==='trim'){n.color.lerp(new T.Color(0x343b42),.12);if('clearcoat'in n)n.clearcoat=.025;if('specularIntensity'in n)n.specularIntensity=.25;}
   if(k==='bezel'){n.color.lerp(new T.Color(0x56616b),.18);if('clearcoat'in n)n.clearcoat=.08;if('specularIntensity'in n)n.specularIntensity=.32;}
   if(k==='displayGlass'||k==='displaySurface'){
    n.roughnessMap=null;n.normalMap=null;if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.08;
    if(k==='displayGlass'){
     // Use an optically neutral, low-opacity cover over the unchanged screen art.
     // MeshBasicMaterial removes direct lamp specular hotspots, not screen content.
     const index=displayIndex(o,cabin);
     let live=index&&textureReady?bank.screens.get(index):null;
     if(index&&textureReady&&!live){live=screenTexture(T,index,m.map);bank.screens.set(index,live);}
     if(live)live.names.push(o.name);
     const cover=new T.MeshBasicMaterial({color:0xffffff,map:live?.texture||m.map||null,side:m.side,toneMapped:false});
     cover.name=m.name+' matte simulator display';n=cover;
    }
   }
   if(k==='windowGlass'){
    // The distant world is already in the framebuffer when the metre-scale
    // cabin is drawn. Three's screen-space transmission creates a separate
    // opaque-scene texture that does NOT contain that distant world.
    // Blend a restrained dielectric reflection over the actual framebuffer
    // instead. This preserves visibility and depth in WebGL/WebGPU, including
    // split-scale orbit, entry, launch and standalone cabin inspection.
    // Closed panes use front faces only; the original vertices are retained.
    /* root269: alpha .075 + specular .055 scaled the pane's whole
       shaded output to ~nothing from outside (black hole over lining).
       root270 pixel proof (orbit crop, root268/269 served): opacity
       .22 still read as a see-through black hole — dark cabin/seats
       behind a near-invisible pane, dark-pixel fraction worse than
       before. Real Dragon glazing is dark-tinted and reflective from
       outside in daylight; the pane is FrontSide, so from inside it
       is backface-culled and window views stay clear regardless of
       exterior opacity. Exterior tint carries the read. */
    n=new T.MeshPhysicalMaterial({name:m.name+' clear shared spacecraft glazing',
     color:0x39586b,metalness:0,roughness:.06,ior:1.46,
     transmission:0,transparent:true,opacity:.86,depthTest:true,depthWrite:false,
     clearcoat:0,specularIntensity:1.0,specularColor:0xffffff,
     envMapIntensity:.95,side:T.FrontSide});
    n.userData.spacecraftGlazing=true;
   }
   n.needsUpdate=true;cache.set(key,n);
  }
  o.material=n;if(textureReady&&n.map&&n.normalMap&&n.roughnessMap)report.surfaceMaps[k]=(report.surfaceMaps[k]||0)+1;if(k==='windowGlass'){report.glazing.count++;o.userData.spacecraftGlazing=true;if(n.transparent&&!n.depthWrite&&n.depthTest&&n.transmission===0)report.glazing.framebufferBlendPanes++;report.glazing.minOpticalThroughput=Math.min(report.glazing.minOpticalThroughput,1-n.opacity);if(n.side===T.FrontSide)report.glazing.closedPaneFrontSide++;report.glazing.maxSpecular=Math.max(report.glazing.maxSpecular,n.specularIntensity);report.glazing.maxClearcoat=Math.max(report.glazing.maxClearcoat,n.clearcoat);report.glazing.minTransmission=Math.min(report.glazing.minTransmission,n.transmission);}if(k==='fabric'){const v=.2126*n.color.r+.7152*n.color.g+.0722*n.color.b;report.upholstery.count++;report.upholstery.minLuminance=Math.min(report.upholstery.minLuminance,v);report.upholstery.maxLuminance=Math.max(report.upholstery.maxLuminance,v);}o.castShadow=!['displayGlass','windowGlass'].includes(k);o.receiveShadow=!['displayGlass','windowGlass'].includes(k);report.classes[k]=(report.classes[k]||0)+1;
  if(/floor_rail|rear_composite_insert/i.test(o.name))anchors.push(o);
 });
 // Decorative capped fasteners on existing rail/insert surfaces, using their
 // actual local bounding boxes; no changes to functional restraint geometry.
 const capMat=new T.MeshStandardMaterial({color:0x8c969d,metalness:.7,roughness:.49});
 const capGeo=new T.SphereGeometry(1,12,6);
 for(const o of anchors){
  if(report.decorativeDetails>=48||!o.geometry?.attributes?.position)break;
  o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
  const dims=[s.x,s.y,s.z],axis=dims.indexOf(Math.min(...dims)),long=dims.indexOf(Math.max(...dims));
  if(axis===long||dims[axis]<1e-5||dims[long]<.025)continue;
  const keys=['x','y','z'],a=keys[axis],l=keys[long],rad=Math.min(dims[long]*.023,Math.max(.001,dims[axis]*.23));
  for(const f of [-.32,.32]){
   const m=new T.Mesh(capGeo,capMat);m.name='Cabin decorative rail cap '+report.decorativeDetails;m.position.copy(c);m.position[l]+=dims[long]*f;m.position[a]=b.max[a];m.scale.setScalar(rad);m.scale[a]*=.32;m.castShadow=true;m.receiveShadow=true;o.add(m);report.decorativeDetails++;
  }
 }
 bank.report.ids=[...bank.screens.keys()].sort((a,b)=>a-b);bank.report.bound=bank.screens.size;bank.report.meshes=[...bank.screens.values()].flatMap(e=>e.names);
 report.liveDisplays={bound:bank.report.bound,ids:bank.report.ids,meshes:bank.report.meshes,complete:bank.report.bound===3};
 if(bank.report.bound!==3)console.warn('Original cockpit display binding incomplete',report.liveDisplays);
 report.lighting=balanceCabinLighting(T,cabin);
 report.indirectOcclusion=bakeCabinOcclusion(T,cabin);
 try{report.procedural192=window.LunxAssets?.bindProcedural192?.(cabin)||0;}catch(e){} /*192 bind cabin procedural slots for async KTX2 swap*/
 cabin.userData.heroReport=report;return report;
}
// Dedicated console shot: keep all seat and wall geometry present. Render
// temporary semantic masks at 480x270 with normal depth testing, using the
// same camera and geometry as the 4K beauty pass. No occluders are hidden.
async function solveConsole(T,renderer,scene,camera,clones,consoleBox,F,front,up,right,B){
 const targets=clones.filter(a=>/Flight_display_console/.test(a.name)&&!/V60 fitted console (?:support|foot plate|upper mount)/i.test(a.name)),seatSet=new Set(clones.filter(a=>/Four_independent_seat_assemblies/.test(a.name)).map(a=>a.m));
 const consoleSet=new Set(targets.map(a=>a.m)),W=480,H=270;
 const maskCanvas=document.createElement('canvas');maskCanvas.width=W;maskCanvas.height=H;const ctx=maskCanvas.getContext('2d',{willReadFrequently:true});
 const saved=clones.map(a=>({m:a.m,material:a.m.material,order:a.m.renderOrder}));
 const mask=(color,side=T.FrontSide)=>new T.MeshBasicMaterial({color,toneMapped:false,side,depthTest:true,depthWrite:true,transparent:false});
 const red=mask(0xff0000,T.DoubleSide),green=mask(0x00ff00,T.DoubleSide),black=mask(0x000000,T.DoubleSide),clear=mask(0x000000);
 clear.colorWrite=false;clear.depthWrite=false;clear.depthTest=false;
 const oldBackground=scene.background,oldExposure=renderer.toneMappingExposure;
 const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio();
 const v=new T.Vector3(),q=new T.Vector3(),corners=[];
 // Use original visible geometry extents for whole-bank composition,
 // including switches, both end pods and the lower fascia.
 // Frame the original display bank, end pods, switches and fascia rather
 // than the newly added floor-mount struts. The struts remain in the scene.
 const focus=new T.Box3();for(const a of targets)focus.union(a.b);
 if(focus.isEmpty())throw Error('No console focus geometry');
 for(const x of [focus.min.x,focus.max.x])for(const y of [focus.min.y,focus.max.y])for(const z of [focus.min.z,focus.max.z])corners.push(new T.Vector3(x,y,z));
 const target=focus.getCenter(new T.Vector3()),candidates=[];
 const original=clones.map(a=>a.m);
 function project(p,fov){
  camera.position.copy(p);camera.fov=fov;lookAt98(camera,target);camera.updateProjectionMatrix();updateMatrixWorld98(camera,true);
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];let behind=false;
  for(const c of corners){q.copy(c).applyMatrix4(camera.matrixWorldInverse);if(q.z>=-.035)behind=true;v.copy(c).project(camera);bounds[0]=Math.min(bounds[0],v.x);bounds[1]=Math.min(bounds[1],v.y);bounds[2]=Math.max(bounds[2],v.x);bounds[3]=Math.max(bounds[3],v.y);}
  return {bounds,behind,max:Math.max(...bounds.map(Math.abs))};
 }
 // Search higher, centered viewpoints, including the narrow gap in front
 // of the seat row. Do not force a farther-back camera into an occluding seat.
 for(const d of [.55,.65,.75,.85,.95,1.05,1.15,1.30,1.45,.45,.35])for(const lift of [.35,.50,.65,.80,.95,1.10,1.25,1.40,1.55,1.70])for(const side of [0,.035,-.035]){
  const p=F.clone().addScaledVector(front,-d).addScaledVector(up,lift).addScaledVector(right,side);
  if(p.y>B.max.y-.18||p.y<B.min.y+.35)continue;
  let pr=project(p,65);if(pr.behind)continue;
  const fov=Math.max(54,2*Math.atan(Math.tan(65*Math.PI/360)*pr.max/.88)*180/Math.PI);
  if(fov>112)continue;pr=project(p,fov);
  if(pr.behind||pr.max>.94)continue;
  const cost=Math.abs(d-.75)*.65+Math.abs(lift-1.12)*.55+Math.abs(side)*7+Math.max(0,fov-85)*.012;
  candidates.push({p,fov,pr,cost});
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 function assign(reference){
  for(const a of saved){
   a.m.renderOrder=0;
   a.m.material=consoleSet.has(a.m)?green:reference?clear:seatSet.has(a.m)?red:/window.*glass|clear_curved_glass/i.test(a.m.name)?clear:black;
  }
 }
 async function pixels(){
  renderer.render(scene,camera);
  const img=new Image();img.src=renderer.domElement.toDataURL('image/png');await img.decode();
  ctx.clearRect(0,0,W,H);ctx.drawImage(img,0,0,W,H);return ctx.getImageData(0,0,W,H).data;
 }
 let best=null,attempts=0;
 try{
  renderer.setPixelRatio(1);renderer.setSize(W,H);renderer.toneMappingExposure=1;scene.background=new T.Color(0x000000);
  for(const candidate of candidates.slice(0,220)){
   attempts++;const pr=project(candidate.p,candidate.fov);
   assign(true);const ref=await pixels();assign(false);const actual=await pixels();
   let total=0,visible=0,seatOverlap=0,centralSeat=0,seatPixels=0;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=4*(y*W+x),isRef=ref[i+1]>180&&ref[i]<70,isGreen=actual[i+1]>180&&actual[i]<70,isRed=actual[i]>180&&actual[i+1]<70;
    if(isRef){total++;if(isGreen)visible++;if(isRed)seatOverlap++;}
    if(isRed){seatPixels++;if(x>W*.10&&x<W*.90&&y>H*.10&&y<H*.90)centralSeat++;}
   }
   if(total<W*H*.06)continue;
   const metrics={referencePixels:total,visiblePixels:visible,visibleFraction:visible/total,seatOverlapPixels:seatOverlap,centralSeatPixels:centralSeat,seatPixels,maskResolution:[W,H]};
   if(!best||metrics.centralSeatPixels+metrics.seatOverlapPixels+(1-metrics.visibleFraction)*W*H<best.metrics.centralSeatPixels+best.metrics.seatOverlapPixels+(1-best.metrics.visibleFraction)*W*H)best={...candidate,metrics};
   if(metrics.visibleFraction>=.985&&seatOverlap===0&&centralSeat===0){best={...candidate,metrics};break;}
  }
 }finally{
  saved.forEach(a=>{a.m.material=a.material;a.m.renderOrder=a.order;});
  scene.background=oldBackground;renderer.toneMappingExposure=oldExposure;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y);
  [red,green,black,clear].forEach(m=>m.dispose());
 }
 if(!best)throw Error('No usable console mask candidate');
 project(best.p,best.fov);
 return {position:best.p,target,fov:best.fov,metrics:best.metrics,attempts,contained:!best.pr.behind&&best.pr.max<=.94,passed:best.metrics.visibleFraction>=.985&&best.metrics.seatOverlapPixels===0&&best.metrics.centralSeatPixels===0};
}

async function capture(T,renderer,source,L,view){
 const cabin=find98(L.lunxRoot,cabinName);if(!cabin)throw Error('Original V60 cabin missing');if(!VIEWS.includes(view))throw Error('Unknown cabin hero view '+view);
 updateWorldMatrix98(cabin,true,true);
 const scene=new T.Scene();scene.background=new T.Color(view==='seats'?0x777e84:view==='overhead'?0x85898e:0x343a40);
 const all=[],B=new T.Box3();const by=(regex)=>{const b=new T.Box3();for(const a of all)if(regex.test(a.name))b.union(a.b);return b;};
 walkVisible98(cabin,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)return;
  const path=[];let p=o;while(p&&path.length<512){path.push(p.name);if(p===cabin)break;p=p.parent;}const name=path.join(' / ');
  if(/Astronaut_\d+_ROOT/i.test(name))return; // Empty-cabin inspection only; original crew is unchanged.
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(b.isEmpty()||!Number.isFinite(b.min.x+b.max.y+b.max.z))return;
  all.push({o,b,name});B.union(b);
 });
 const seatPath=/\bSeat_0?1(?:\s*\/|$)/i;
 const seats=by(/Four_independent_seat_assemblies/i),consoleBox=by(/Flight_display_console/i),seat1=by(seatPath);
 // Blender/GLTFLoader may suffix names on imported partitions. Match the
 // actual seat hierarchy rather than one spelling of its leaf mesh names.
 const cushion=by(/Seat_0?1_Seat_cushion/i),head=by(/Seat_0?1_Headrest/i);
 for(const a of all){if(!seatPath.test(a.name))continue;if(/seat_cushion|back_padding|thigh_support/i.test(a.o.name))cushion.union(a.b);if(/headrest/i.test(a.o.name))head.union(a.b);}
 const missing=Object.entries({seats,consoleBox,seat1,cushion,head}).filter(([,b])=>b.isEmpty()).map(([name])=>name);
 if(missing.length)throw Error('Original cabin anchors incomplete: '+missing.join(', ')+'; observed names: '+all.filter(a=>/seat|console/i.test(a.name)).slice(0,12).map(a=>a.name).join('; '));
 const C=B.getCenter(new T.Vector3()),S=B.getSize(new T.Vector3()),F=consoleBox.getCenter(new T.Vector3()),A=seats.getCenter(new T.Vector3()),H=head.getCenter(new T.Vector3());
 const up=new T.Vector3(0,1,0),front=F.clone().sub(A);front.y=0;if(front.length()<.05)front.set(0,0,1);front.normalize();const right=new T.Vector3().crossVectors(front,up).normalize();
 const cut=view==='overhead'||view==='beauty'||view==='seats';
 // An explicit furniture-only cutaway removes backing sectors as well as
 // the segmented liner, roof trim and docking ring that hid earlier views.
 const chosen=view==='seats'?all.filter(a=>seatPath.test(a.name)):cut?all.filter(a=>/Four_independent_seat_assemblies|Flight_display_console|Cabin_deck|Foot_restraint/.test(a.name)):all;
 // An isolated single-seat inspection is intentionally a cutaway, not an
 // inside-cabin view. No foreground console or neighboring seat can obscure it.
 const visibleBounds=new T.Box3(),clones=[];
 for(const a of chosen){
  const m=new T.Mesh(a.o.geometry,a.o.material);m.name=a.o.name;m.matrixAutoUpdate=false;m.matrix.copy(a.o.matrixWorld);m.castShadow=a.o.castShadow!==false&&!a.o.material?.transparent;m.receiveShadow=a.o.receiveShadow!==false;m.frustumCulled=false;scene.add(m);visibleBounds.union(a.b);clones.push({m,...a});
 }
 let camera=new T.PerspectiveCamera(70,3840/2160,.018,80);
 const target=F.clone(),pos=C.clone(),middle=A.clone().lerp(F,.42);
 const eye=Math.max(B.min.y+.6,Math.min(B.max.y-.55,H.y+.12));
 const limit=(p)=>{p.y=Math.max(B.min.y+.24,Math.min(B.max.y-.22,p.y));return p;};
 let targetType='console';
 if(view==='pilot'){
  // The old camera was between the seat and screen, looking at the console
  // from its side. Use the visible display face from the rearward eye region.
  // Use the corrected forward pilot seat, not the center of both rows.
  // Pilot-facing eye-height centerline view: avoid the old steep
  // sideways view from the offset seat. This is a centered inspection
  // perspective, not a literal camera embedded in the pilot's head.
  const displays=by(/display_\d+_glass|screen_glass/i);
  const D=displays.isEmpty()?F.clone():displays.getCenter(new T.Vector3());
  pos.copy(D).addScaledVector(front,-1.02);pos.y=Math.max(H.y+.10,D.y+.10);
  target.copy(D);target.y=pos.y-.08;camera.fov=70;
 }
 if(view==='aisle'){pos.copy(middle).addScaledVector(front,-.38);pos.y=eye+.08;target.copy(F).lerp(C,.12);camera.fov=80;}
 if(view==='rear-to-front'){pos.copy(A).addScaledVector(front,-.72);pos.y=eye+.24;target.copy(F).lerp(C,.28);camera.fov=84;}
 if(view==='console'){
  // Center the full bank with both ends and neighboring wall visible.
  pos.copy(F).addScaledVector(front,-1.30);pos.y=F.y+.11;target.copy(F);camera.fov=69;
 }
 if(view==='beauty'){target.copy(visibleBounds.getCenter(new T.Vector3()));pos.copy(target).addScaledVector(front,-2.6).addScaledVector(right,2.2).addScaledVector(up,2.05);camera.fov=48;targetType='cutaway';}
 if(view==='overhead'){
  // True orthographic plan photograph: the tall console must not force a
  // distant perspective camera. Fit the horizontal footprint instead.
  target.copy(visibleBounds.getCenter(new T.Vector3()));
  const extent=visibleBounds.getSize(new T.Vector3()),fore=Math.abs(front.x)*extent.x+Math.abs(front.z)*extent.z,lateral=Math.abs(right.x)*extent.x+Math.abs(right.z)*extent.z;
  const landscape=fore>lateral,vertical=landscape?lateral:fore,horizontal=landscape?fore:lateral,aspect=3840/2160;
  const half=.5*Math.max(vertical,horizontal/aspect)*1.16;
  camera=new T.OrthographicCamera(-half*aspect,half*aspect,half,-half,.018,80);
  camera.up.copy(landscape?right:front);
  pos.copy(target).addScaledVector(up,extent.y/2+3);targetType='cutaway';
 }
 if(view==='seats'){
  target.copy(visibleBounds.getCenter(new T.Vector3()));camera.fov=44;
  const facing=cushion.getCenter(new T.Vector3()).sub(H);facing.y=0;if(facing.length()<.06)facing.copy(front);facing.normalize();
  const side=new T.Vector3().crossVectors(facing,up).normalize(),dir=facing.clone().addScaledVector(side,.52).addScaledVector(up,.32).normalize();
  const r=new T.Vector3().crossVectors(up,dir).normalize(),u=new T.Vector3().crossVectors(dir,r).normalize(),v=Math.tan(camera.fov*Math.PI/360),h=v*camera.aspect;let distance=.2;
  for(const x of [visibleBounds.min.x,visibleBounds.max.x])for(const y of [visibleBounds.min.y,visibleBounds.max.y])for(const z of [visibleBounds.min.z,visibleBounds.max.z]){const q=new T.Vector3(x,y,z).sub(target);distance=Math.max(distance,q.dot(dir)+1.12*Math.max(Math.abs(q.dot(r))/h,Math.abs(q.dot(u))/v));}
  pos.copy(target).addScaledVector(dir,distance);targetType='seat';
 }
 updateMatrixWorld98(scene,true);
 // Select a nearby candidate when the original cabin geometry blocks the
 // center line. Prefer a clear console/seat target and no near-plane obstruction.
 let clearance=null,score=0,screenVisibility=null;
 if(!cut&&view!=='console'){
  const ray=new T.Raycaster(),targets=clones.filter(a=>/Flight_display_console/.test(a.name)),blockers=clones.filter(a=>! /glass|diffuser|legend|indicator/i.test(a.name)).map(a=>a.m);
  const displayMeshes=targets.filter(a=>/display_\d+_glass|screen_glass|display_\d+_(?:screen|surface|face|image|lcd)/i.test(a.o.name));
  // Project multiple points across the screen bank, not merely the console
  // center. A rear-facing console or a large foreground seat must not pass.
  const points=displayMeshes.length?displayMeshes.map(a=>a.b.getCenter(new T.Vector3())):[F.clone(),F.clone().addScaledVector(right,.42),F.clone().addScaledVector(right,-.42)];
  const consoleSet=new Set(targets.map(a=>a.m));
  const nonConsole=blockers.filter(m=>!consoleSet.has(m));
  let best=null;
  const ds=view==='pilot'?[0,-.14,.14,-.28,.28,-.40]:[0,.16,-.16,.32,-.32];
  const lateral=view==='pilot'?[0,.025,-.025,.05,-.05]:[0,.18,-.18,.36,-.36];
  for(const dz of ds)for(const dx of lateral)for(const dy of [0,.15,-.15,.30]){
   const q=limit(pos.clone().addScaledVector(front,dz).addScaledVector(right,dx).addScaledVector(up,dy));
   if(Math.hypot(q.x-C.x,q.z-C.z)>Math.min(S.x,S.z)*.45)continue;
   if(q.clone().sub(F).dot(front)>-.16)continue;
   let visible=0,minDist=Infinity;
   for(const point of points){
    const dir=point.clone().sub(q),distance=dir.length();if(distance<.20)continue;
    ray.set(q,dir.normalize());ray.near=.02;ray.far=Math.max(.02,distance-.035);
    const hit=intersectObjects98(ray,nonConsole,false)[0];
    if(!hit)visible++;minDist=Math.min(minDist,hit?.distance??distance);
   }
   const ratio=visible/points.length;
   const rating=ratio*100+Math.min(minDist,.65)*2-Math.hypot(dx,dy,dz)*(view==='pilot'?8:view==='console'?5:2);
   if(!best||rating>best.rating)best={q,rating,ratio,nearest:minDist};
   if(ratio===1&&Math.hypot(dx,dy,dz)<.01)break;
  }
  if(best){pos.copy(best.q);clearance=best.nearest;screenVisibility=best.ratio;score=best.ratio>=.8?1:0;}else limit(pos);
  if(view==='pilot'){target.copy(pos).addScaledVector(front,1);target.y-=.08;}
 }
 camera.position.copy(pos);lookAt98(camera,target);camera.updateProjectionMatrix();updateMatrixWorld98(camera,true);
 let consoleFrame=null,consoleOcclusion=null,pilotYaw=null;
 if(view==='pilot'){
  const d=target.clone().sub(pos);d.y=0;d.normalize();pilotYaw=Math.acos(Math.max(-1,Math.min(1,d.dot(front))))*180/Math.PI;
 }
 if(view==='console'){
  const shot=await solveConsole(T,renderer,scene,camera,clones,consoleBox,F,front,up,right,B);
  pos.copy(shot.position);target.copy(shot.target);camera.position.copy(pos);camera.fov=shot.fov;lookAt98(camera,target);camera.updateProjectionMatrix();updateMatrixWorld98(camera,true);
  consoleFrame={contained:shot.contained,fov:shot.fov,scope:'display bank, end pods and fascia; floor mounts not required in close-up'};consoleOcclusion={...shot.metrics,attempts:shot.attempts,passed:shot.passed};
  clearance=pos.distanceTo(target);screenVisibility=shot.metrics.visibleFraction;score=shot.passed?1:0;
 }
 scene.environment=source.environment;scene.environmentIntensity=view==='overhead'?.30:.19;
 scene.add(new T.HemisphereLight(0xe6edf7,0x49423d,view==='overhead'?.82:cut?.58:.36));
 const oldShadow=renderer.shadowMap?.enabled,oldShadowType=renderer.shadowMap?.type;
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;}
 function light(offset,intensity,color,shadow){
  const l=new T.DirectionalLight(color,intensity);l.position.copy(C).add(offset);l.target.position.copy(C);scene.add(l,l.target);
  if(shadow&&renderer.shadowMap){l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-2.2,right:2.2,top:2.2,bottom:-2.2,near:.08,far:12});l.shadow.camera.updateProjectionMatrix();l.shadow.bias=-.000035;l.shadow.normalBias=.003;l.shadow.radius=3;l.shadow.intensity=.82;}
  return l;
 }
 // Directional key is placed just inside the original liner to prevent
 // the opaque cutaway shell from shadowing the entire cabin.
 const key=light(front.clone().multiplyScalar(view==='overhead'?.52:.40).addScaledVector(up,view==='overhead'?3.6:1.15).addScaledVector(right,.40),view==='overhead'?3.15:cut?1.55:1.12,0xfff5ed,true);
 light(front.clone().multiplyScalar(-.8).addScaledVector(up,.85).addScaledVector(right,-.7),.35,0xe3ebf4,false);
 const soft=light(front.clone().multiplyScalar(view==='overhead'?-.7:.15).addScaledVector(up,view==='overhead'?2.7:1.05).addScaledVector(right,view==='overhead'?-1.1:-.40),view==='overhead'?1.25:cut?.75:.62,0xf0f5ff,true);
 const bounce=light(front.clone().multiplyScalar(-.65).addScaledVector(up,.9),cut?.35:.30,0xe7eef7,false);
 const fill=new T.PointLight(0xe7effa,1.15,5,2);fill.position.copy(C).addScaledVector(up,.75);scene.add(fill);
 const rim=new T.PointLight(0xffeedb,.55,4,2);rim.position.copy(A).addScaledVector(up,.7);scene.add(rim);
 renderer.setPixelRatio(1);renderer.setSize(3840,2160);const oldExposure=renderer.toneMappingExposure;renderer.toneMappingExposure=view==='overhead'?1.28:cut?1.03:.96;
 // Native 4K area-light sampling: keep camera and geometry fixed while
 // sampling two broad luminaires at six deterministic offsets. Average the
 // actual framebuffer outputs; no image synthesis, blur or upscaling.
 const samples=[[-.32,-.18],[.29,-.22],[-.17,.28],[.23,.25],[0,-.08],[-.04,.06]];
 const keyBase=key.position.clone(),softBase=soft.position.clone(),acc=document.createElement('canvas');acc.width=3840;acc.height=2160;
 const context=acc.getContext('2d',{alpha:false});
 let png,overheadMask=null,windowMask=null,reflectionProbe=null,probeTarget=null,probePMREM=null;const windowOverrides=[];
 try{
  // Capture the actual modeled cabin as a local reflection probe. This is
  // not a generated backdrop: only real cabin mesh and light are rendered.
  // During the probe only, exclude glazing to avoid recursive reflection.
  const panes=clones.filter(a=>/clear_curved_glass|window.*glass/i.test(a.o.name));
  if(panes.length&&renderer.isWebGLRenderer&&T.CubeCamera&&T.WebGLCubeRenderTarget&&T.PMREMGenerator){
   probeTarget=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
   const cube=new T.CubeCamera(.025,12,probeTarget);cube.position.copy(C).addScaledVector(up,.18);
   const prior=renderer.toneMapping;const visible=panes.map(a=>a.m.visible);let generator;
   try{
    for(const a of panes)a.m.visible=false;renderer.toneMapping=T.NoToneMapping;cube.update(renderer,scene);
    generator=new T.PMREMGenerator(renderer);probePMREM=generator.fromCubemap(probeTarget.texture);
   }finally{renderer.toneMapping=prior;panes.forEach((a,i)=>a.m.visible=visible[i]);generator?.dispose();}
   for(const a of panes){const original=a.m.material,material=original.clone();material.envMap=probePMREM.texture;material.envMapIntensity=.30;material.needsUpdate=true;a.m.material=material;windowOverrides.push({m:a.m,original,material});}
   reflectionProbe={source:'actual cabin mesh and light',resolution:128,faces:6,panes:panes.length};
  }
  for(let i=0;i<samples.length;i++){
   const [a,b]=samples[i];
   key.position.copy(keyBase).addScaledVector(right,a).addScaledVector(front,b);
   soft.position.copy(softBase).addScaledVector(right,-b*.8).addScaledVector(front,a*.8);
   key.shadow.needsUpdate=true;soft.shadow.needsUpdate=true;
   renderer.render(scene,camera);context.globalAlpha=1/(i+1);context.drawImage(renderer.domElement,0,0,3840,2160);
  }
  context.globalAlpha=1;png=acc.toDataURL('image/png');
  if(panes.length){
   // Measure glare on actual visible glazing only, excluding the bright rim.
   const set=new Set(panes.map(a=>a.m)),saved=clones.map(a=>({m:a.m,material:a.m.material})),prior=scene.background;
   const white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide}),black=new T.MeshBasicMaterial({color:0x000000,toneMapped:false,side:T.DoubleSide});
   try{scene.background=new T.Color(0);for(const a of saved)a.m.material=set.has(a.m)?white:black;renderer.render(scene,camera);windowMask=renderer.domElement.toDataURL('image/png');}
   finally{for(const a of saved)a.m.material=a.material;scene.background=prior;white.dispose();black.dispose();}
  }
  if(view==='overhead'){
   // An independent same-camera silhouette at full native dimensions lets
   // QA assess only the real subject, not the brighter studio background.
   const prior=scene.background,override=scene.overrideMaterial;
   const mask=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide});
   try{scene.background=new T.Color(0x000000);scene.overrideMaterial=mask;renderer.render(scene,camera);overheadMask=renderer.domElement.toDataURL('image/png');}
   finally{scene.background=prior;scene.overrideMaterial=override;mask.dispose();}
  }
 }finally{for(const x of windowOverrides){x.m.material=x.original;x.material.dispose();}probePMREM?.dispose();probeTarget?.dispose();renderer.toneMappingExposure=oldExposure;if(renderer.shadowMap){renderer.shadowMap.enabled=oldShadow;renderer.shadowMap.type=oldShadowType;}key.shadow?.dispose?.();soft.shadow?.dispose?.();bounce.shadow?.dispose?.();}
 return {png,overheadMask,windowMask,projection:camera.isOrthographicCamera?'orthographic':'perspective',part:'interior',layoutAudit:measureLayout(T,cabin),consoleFrame,consoleOcclusion,pilotYaw,reflectionProbe,lightingSamples:samples.length,view,source:L.assetVariant,meshes:chosen.length,cutaway:cut,crewHiddenForInspection:true,targetType,camera:pos.toArray(),target:target.toArray(),clearance,screenVisibility,clearCenterLine:score===1,report:cabin.userData.heroReport||null};
}
// Shared geometry-relative inspection cameras, used by launch AND orbit.
// Derive the viewing plane from the broad triangles of the original mesh.
// Cache poses in capsule-local coordinates, never in the moving world frame.
const directCameraCache=new WeakMap();
function directCamera(T,upper,mode,aspect=16/9){
 if(!upper||!['screens','window-fwd','window-side'].includes(mode))return null;
 const cabin=find98(upper,cabinName);if(!cabin)return null;
 /* deep-local-91: a null pose (screens not yet revealed/ready)
  * was never cached, so applyDirectCamera re-ran the full cabin
  * traverse + per-vertex clones + raycast search EVERY frame in
  * a cabin view until it succeeded; and the aspect-keyed cache
  * grew without bound across window resizes. Negative results
  * retry at most every 500 ms, the cache caps at 16 entries
  * (oldest evicted), and a non-finite aspect falls back to 16/9
  * instead of keying 'NaN' and solving with NaN fit. */
 const aspectKey=Math.round(Math.max(.2,Number.isFinite(aspect)?aspect:16/9)*100)/100;
 let cache=directCameraCache.get(cabin);if(!cache){cache=new Map();directCameraCache.set(cabin,cache);}
 const key=mode+':'+aspectKey;
 const hit=cache.get(key);
 if(hit&&(hit.pose||Date.now()-hit.at<500)){cache.delete(key);cache.set(key,hit);return hit.pose;}
 const remember=pose=>{cache.delete(key);cache.set(key,{pose,at:Date.now()});
  while(cache.size>16)cache.delete(cache.keys().next().value);return pose;};
 updateWorldMatrix98(cabin,true,true);
 const inverse=cabin.matrixWorld.clone().invert(),localUp=new T.Vector3(0,1,0);
 const box=new T.Box3(),surfaces=[],opaque=[];
 walk98(cabin,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position)return;
  /* laneC240: scene-LOD hides cabin meshes until revealed;
     pose discovery must use geometry regardless of current
     visibility, or screens/window fall back to the cabin pose
     (proof240 black screens / wall window views). */
  let n=o,_nd=0;while(n&&n!==cabin&&_nd++<512){n=n.parent;}
  const matrix=inverse.clone().multiply(o.matrixWorld),p=o.geometry.attributes.position;
  const name=o.name||'',kind=classification(name,o.material?.name||'');
  const screen=kind==='displayGlass'&&displayIndex(o,cabin);
  const pane=kind==='windowGlass'||o.userData.spacecraftGlazing;
  if(!screen&&!pane){
   if(o.geometry.attributes.position.array?.length&&!Array.isArray(o.material)&&o.material&&!o.material.transparent&&o.material.opacity!==0){ /* fix242 laneG: skip CPU-released proxies */
    const proxy=new T.Mesh(o.geometry,o.material);proxy.matrixAutoUpdate=false;proxy.matrixWorld.copy(matrix);opaque.push(proxy);
   }
   return;
  }
  const bounds=new T.Box3(),points=[],v=new T.Vector3();
  /* fix242 laneG: CPU-released pane geometry (count>0, array
   * length 0) made every point NaN, so window-fwd/side poses
   * were always null and fell back to the cabin pose. Skip
   * non-finite points; if none survive, use the preserved
   * geometry boundingBox corners (real pane extent, no fake
   * geometry) transformed into cabin-local space. */
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);
   if(Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)){bounds.expandByPoint(v);points.push(v.clone());}}
  if(!points.length&&o.geometry.boundingBox){
   const bb=o.geometry.boundingBox;
   for(const x of[bb.min.x,bb.max.x])for(const y of[bb.min.y,bb.max.y])for(const z of[bb.min.z,bb.max.z]){
    v.set(x,y,z).applyMatrix4(matrix);
    if(Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)){bounds.expandByPoint(v);points.push(v.clone());}}
  }
  if(!points.length)return;
  const idx=o.geometry.index,count=idx?idx.count:p.count,normal=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  // Opposite faces cancel in a closed pane. Align each triangle normal
  // to the largest triangle before averaging the dominant plane.
  let largest=0,reference=new T.Vector3();const faces=[];
  for(let i=0;i+2<count;i+=3){
   const x=points[idx?idx.getX(i):i],y=points[idx?idx.getX(i+1):i+1],z=points[idx?idx.getX(i+2):i+2];
   if(!x||!y||!z)continue;const cross=a.copy(y).sub(x).cross(b.copy(z).sub(x)).clone(),area=cross.length();if(area<1e-12)continue;
   if(area>largest){largest=area;reference.copy(cross).normalize();}faces.push(cross);
  }
  for(const cross of faces){const dot=cross.dot(reference);if(Math.abs(dot)>cross.length()*.65)normal.addScaledVector(cross,dot<0?-1:1);}
  const center=bounds.getCenter(new T.Vector3());
  if(!Number.isFinite(center.x+center.y+center.z))return;
  /* fix242 laneG: released panes have no triangles to average;
   * normal is filled from cabin centre below. */
  const hasNormal=normal.lengthSq()>=1e-20;
  if(hasNormal)normal.normalize();
  surfaces.push({name,screen,pane,center,normal:hasNormal?normal:null,points});box.union(bounds);
 });
 const cabinCenter=new T.Vector3();
 const seat=find98(cabin,'Four_independent_seat_assemblies');
 if(seat){updateWorldMatrix98(seat,true,true);box98(new T.Box3(),seat).getCenter(cabinCenter).applyMatrix4(inverse);}
 else{const liner=find98(cabin,'Segmented_curved_cabin_liner')||cabin;box98(new T.Box3(),liner).getCenter(cabinCenter).applyMatrix4(inverse);}
 if(!Number.isFinite(cabinCenter.x+cabinCenter.y+cabinCenter.z)){
  if(box.isEmpty())return remember(null);
  box.getCenter(cabinCenter);
 }
 for(const s of surfaces)if(!s.normal){
  s.normal=cabinCenter.clone().sub(s.center);
  if(s.normal.lengthSq()<1e-12)s.normal.set(0,1,0);s.normal.normalize();
 }
 const screens=surfaces.filter(s=>s.screen).sort((a,b)=>a.screen-b.screen),panes=surfaces.filter(s=>s.pane);
 /* laneC240: panes were picked by name order ([0]=fwd,[1]=side),
    which need not match geometry — proof240 window views faced
    interior wall/grey slab. Pick by outward direction: forward
    pane faces most along seat->console, side pane is the most
    lateral remaining pane. Outward = away from cabin centre. */
 let chosen=screens;
 if(mode!=='screens'){
  const consoleNode=find98(cabin,'Flight_display_console');
  const consoleCenter=new T.Vector3();
  if(consoleNode){updateWorldMatrix98(consoleNode,true,true);box98(new T.Box3(),consoleNode).getCenter(consoleCenter).applyMatrix4(inverse);}
  else consoleCenter.copy(cabinCenter).add(new T.Vector3(0,1,0));
  const fwd=consoleCenter.clone().sub(cabinCenter);
  if(fwd.lengthSq()<1e-8)fwd.set(0,1,0);fwd.normalize();
  const scored=panes.map(pn=>{
   const out=pn.center.clone().sub(cabinCenter);
   if(out.lengthSq()<1e-8)out.copy(pn.normal);out.normalize();
   return{pn,out,along:out.dot(fwd)};});
  scored.sort((a,b)=>b.along-a.along);
  const fwdPane=scored[0]||null;
  const sidePane=scored.slice(1).sort((a,b)=>Math.abs(a.along)-Math.abs(b.along))[0]||fwdPane;
  const pick=mode==='window-side'?sidePane:fwdPane;
  chosen=pick?[pick.pn]:[];
 }
 if(!chosen.length||mode==='screens'&&new Set(chosen.map(s=>s.screen)).size!==3)return remember(null);
 const center=chosen.reduce((v,s)=>v.add(s.center),new T.Vector3()).multiplyScalar(1/chosen.length),toward=cabinCenter.clone().sub(center),normal=new T.Vector3();
 for(const s of chosen){const n=s.normal.clone();if(n.dot(toward)<0)n.negate();normal.add(n);}
 if(normal.lengthSq()<1e-12)return remember(null);normal.normalize();
 const up=localUp.clone().addScaledVector(normal,-localUp.dot(normal));if(up.lengthSq()<1e-8)up.set(0,0,1).addScaledVector(normal,-normal.z);up.normalize();
 const right=new T.Vector3().crossVectors(up,normal).normalize();
 let halfW=0,halfH=0,depth=0;
 for(const s of chosen)for(const p of s.points){const d=p.clone().sub(center);halfW=Math.max(halfW,Math.abs(d.dot(right)));halfH=Math.max(halfH,Math.abs(d.dot(up)));depth=Math.max(depth,Math.abs(d.dot(normal)));}
 const extent=Math.max(halfH,halfW/aspectKey),fit=extent/Math.tan(70*Math.PI/360)+depth;
 const ray=new T.Raycaster(),dir=new T.Vector3();
 function blocked(eye,point,extra=0){
  dir.copy(point).sub(eye);const distance=dir.length();if(distance<1e-8)return true;
  ray.set(eye,dir.normalize());ray.near=.004;ray.far=Math.max(.004,distance-.008+extra);
  return intersectObjects98(ray,opaque,false).some(h=>h.distance<ray.far);
 }
 let pose=null;
 if(mode==='screens'){
  // Stay on the display normal; never slide to an oblique side angle.
  /* laneC240: portrait phones need a closer eye + wider fov or
     the eye sits behind the seat backs and the bank reads black;
     prefer all three displays clear, then fov near 82. */
  const candidates=[0.55,0.7,0.85,1,1.15,1.35].map(k=>Math.max(.35,fit*k));
  let best=null;
  for(const distance of candidates){
   const eye=center.clone().addScaledVector(normal,distance),fov=2*Math.atan(extent*1.06/Math.max(.01,distance-depth))*180/Math.PI;
   const visible=chosen.filter(s=>!blocked(eye,s.center)).length,score=visible*100-Math.max(0,fov-98)*2-Math.abs(fov-82)*.05;
   if(!best||score>best.score)best={eye,fov:Math.max(24,Math.min(100,fov)),visible,score};
  }
  if(best)pose={eye:best.eye,target:center,up,fov:best.fov,visible:best.visible,total:chosen.length,normal};
 }else{
  // Eye remains INSIDE the pane and looks along its outward normal.
  // Try only straight-line positions; never move outside the capsule.
  /* laneC240: eye close to the pane so the outside view fills
     the frame instead of dark liner around a small porthole. */
  const d=Math.max(.14,Math.min(.42,fit*.45));let best=null;
  for(const distance of [d,d*.75,d*1.3,d*.55]){
   const eye=center.clone().addScaledVector(normal,distance),clear=!blocked(eye,center);
   if(!best||clear&&!best.clear)best={eye,clear};if(clear)break;
  }
  if(best)pose={eye:best.eye,target:center.clone().addScaledVector(normal,-2),up,fov:72,visible:best.clear?1:0,total:1,normal};
 }
 if(pose){pose.cabin=cabin;pose.meshes=chosen.map(s=>s.name);pose.mode=mode;}
 return remember(pose);
}
/* deep-local-93: applyDirectCamera runs every frame in screens/
 * window views and allocated two Vector3 clones, a result object
 * and three toArray() arrays per call. Scratch vectors, the
 * result object and its arrays are pooled (keyed by T); callers
 * (launch-cam apply, app destinationCabinCamera) copy the fields
 * into their own pooled reports synchronously, and tests that
 * need a retained target clone it themselves. */
let _directT=null,_directEye=null,_directTarget=null,_directOut=null;
function applyDirectCamera(T,upper,cam,mode){
 const p=directCamera(T,upper,mode,cam.aspect);if(!p)return null;
 if(_directT!==T){_directT=T;_directEye=new T.Vector3();_directTarget=new T.Vector3();
  _directOut={mode:null,baseFov:0,target:_directTarget,visible:0,total:0,meshes:null,localEye:[0,0,0],localTarget:[0,0,0],normal:[0,0,0]};}
 updateWorldMatrix98(p.cabin,true,false);
 cam.position.copy(localToWorld98(p.cabin,_directEye.copy(p.eye)));
 const target=localToWorld98(p.cabin,_directTarget.copy(p.target));
 cam.up.copy(p.up).transformDirection(p.cabin.matrixWorld);lookAt98(cam,target);
 cam.fov=p.fov;
 _directOut.mode=mode;_directOut.baseFov=p.fov;_directOut.target=target;
 _directOut.visible=p.visible;_directOut.total=p.total;_directOut.meshes=p.meshes;
 p.eye.toArray(_directOut.localEye);p.target.toArray(_directOut.localTarget);
 p.normal.toArray(_directOut.normal);
 return _directOut;
}
root.UniverseCabinHero={apply,panelVariant,PANEL_VARIANTS,capture,VIEWS,classification,measureLayout,reflow,updateTelemetry,telemetryReport,launchData,orbitalData,pages,displayIndex,directCamera,applyDirectCamera,balanceCabinLighting,CABIN_LIGHTING,bakeCabinOcclusion,walkStats98};
})(typeof window!=='undefined'?window:globalThis);
