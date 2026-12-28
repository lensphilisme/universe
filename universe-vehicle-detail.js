/* V60 appearance-only refinement. Retains original geometry, animations,
 * textures and flight physics. Added rings are cosmetic simulator dressing,
 * not engineering dimensions or verified SpaceX hardware. */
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
function maps(T,kind){
 const n=(typeof navigator!=='undefined'&&(/iPhone|iPad|Android/i.test(navigator.userAgent)||(navigator.deviceMemory>0&&navigator.deviceMemory<=4)))?128:512,r=(()=>{let s=91243;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);})();
 const make=()=>{const c=document.createElement('canvas');c.width=c.height=n;return c;};
 const a=make(),b=make(),c=make(),ac=a.getContext('2d'),bc=b.getContext('2d'),cc=c.getContext('2d'),al=ac.createImageData(n,n),nm=bc.createImageData(n,n),rm=cc.createImageData(n,n),h=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,k=4*i,grain=r()-.5,streak=Math.sin(x*.13+Math.sin(y*.016)*2)*.4+Math.sin(x*.047+y*.012)*.35,cloud=Math.sin(x*.025)*Math.cos(y*.035);
  const metal=kind==='metal',v=metal?Math.max(65,Math.min(180,132+streak*30+cloud*12+grain*24)):Math.max(168,Math.min(250,231+streak*12+cloud*10+grain*11));
  al.data.set([v,metal?v*.98:v*.992,metal?v*.93:v*.973,255],k);
  h[i]=grain*(metal?.085:.032)+streak*.04+cloud*.012;
  const rough=(metal?132:171)+streak*20+grain*22+cloud*8;
  rm.data.set([rough,rough,rough,255],k);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x-1,y)-at(x+1,y))*2,dz=(at(x,y-1)-at(x,y+1))*2,l=Math.hypot(dx,dz,1);nm.data.set([128+127*dx/l,128+127*dz/l,128+127/l,255],(y*n+x)*4);}
 ac.putImageData(al,0,0);bc.putImageData(nm,0,0);cc.putImageData(rm,0,0);
 const tex=(canvas,srgb)=>{const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);t.anisotropy=(window.UniverseRuntime?.constrained?8:16) /* batch204 */;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;};
 const set192={map:tex(a,true),normalMap:tex(b,false),roughnessMap:tex(c,false)};return window.LunxAssets?.proceduralSet192?.(set192,'vehicle-legacy-'+kind,512)||set192; /*192 baked KTX2 twin, generator fallback*/
}
function legacyCabin(T,booster,upper,stage2){
 if(typeof document==='undefined'||!T.CanvasTexture||!T.TorusGeometry||!T.Box3||!stage2)return null;
 const report={paint:0,metal:0,cabin:0,details:0};const tex={paint:maps(T,'paint'),metal:maps(T,'metal')},cache=new Map(),candidates=[];
 const world=new T.Vector3();
 function visit(o,part){
  if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||Array.isArray(o.material))return;
  const m=o.material;if(!m.isMeshStandardMaterial||m.transparent||m.transmission>0)return;
  let path='';ancestors98(o,function(p){path+=' '+p.name;if(p===booster||p===upper)return false;}); /* deep-local-98 */
  const name=o.name+' '+m.name,lower=name.toLowerCase();
  if(/logo|decal|letter|text|emissive|screen|display|glass|window|visor|solar|flame|exhaust|plume|rubber|tire|astronaut/i.test(lower))return;
  const cabin=/DragonCabin_Interior/i.test(path);if(!cabin)return;
  const metal=/nozzle|bell|merlin|octaweb|turbopump|manifold|metal|steel|titanium|pipe|ring|flange|interstage|fastener|bracket|strut/i.test(lower);
  const paint=/skin|shell|fuselage|tank|body|barrel|trunk|panel|fairing|capsule|paint|white|ceramic|liner/i.test(lower);
  if(!metal&&!paint&&!cabin)return;
  const kind=metal?'metal':'paint',k=m.uuid+':'+kind+':'+cabin;
  let n=cache.get(k);
  if(!n){n=m.clone();const t=tex[kind];
   // Preserve original base color artwork and authored normal maps.
   if(o.geometry.attributes.uv){
    if(!n.map&&!cabin)n.map=t.map;
    if(!n.normalMap){n.normalMap=t.normalMap;n.normalScale.set(metal?.42:.22,metal?.42:.22);}
    if(!n.roughnessMap)n.roughnessMap=t.roughnessMap;
   }
   n.roughness=metal?Math.max(.36,Math.min(.72,m.roughness)):(cabin?Math.max(.55,m.roughness):Math.max(.48,Math.min(.83,m.roughness)));
   if(metal)n.metalness=Math.max(m.metalness,.48);else if(!cabin)n.metalness=Math.min(m.metalness,.12);
   n.envMapIntensity=metal?.78:.55;n.needsUpdate=true;cache.set(k,n);
  }
  o.material=n;o.castShadow=true;o.receiveShadow=true;report[cabin?'cabin':kind]++;
  if(!cabin&&/nozzle|bell|tank.*(?:skin|shell|barrel)|(?:skin|shell).*tank|interstage.*(?:shell|skin)|(?:stage|booster).*body/i.test(o.name))candidates.push({o,part});
 }
 walk98(booster,o=>visit(o,'stage1'));
 /* deep-local-98: was getObjectById (recursive) per upper node;
  * one bounded stage2 id set gives the same classification. */
 const _stage2Ids=new Set();walk98(stage2,function(n){_stage2Ids.add(n.id);});
 walk98(upper,o=>visit(o,stage2===o||_stage2Ids.has(o.id)?'stage2':'dragon'));
 updateWorldMatrix98(booster,true,true);updateWorldMatrix98(upper,true,true);
 // Cosmetic narrow rings follow the existing surface's sampled radius.
 // Reject non-axisymmetric meshes, short fittings, and duplicate bands.
 const bands=[],mat=new T.MeshStandardMaterial({color:0x747b80,metalness:.65,roughness:.52}),paintMat=new T.MeshStandardMaterial({color:0xa5a6a3,metalness:.18,roughness:.73});
 for(const {o,part} of candidates){
  if(report.details>=95)break;
  const b=box98(new T.Box3(),o),s=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
  if(!Number.isFinite(s.x+s.y+s.z)||s.y<.45||Math.min(s.x,s.z)<.40||Math.abs(s.x-s.z)>Math.max(s.x,s.z)*.15)continue;
  const engine=/nozzle|bell/i.test(o.name),r0=Math.max(s.x,s.z)/2;
  if(!engine&&s.y<1.2)continue;
  const geo=o.geometry.attributes.position,ys=engine?[.12,.42,.76,.96]:[.025,.33,.66,.975];
  for(const f of ys){
   const y=b.min.y+s.y*f;let max=0,count=0;const tolerance=Math.max(.035,s.y*.035);
   for(let i=0;i<geo.count;i++){world.fromBufferAttribute(geo,i).applyMatrix4(o.matrixWorld);if(Math.abs(world.y-y)>tolerance)continue;max=Math.max(max,Math.hypot(world.x-center.x,world.z-center.z));count++;}
   if(count<8||max<r0*.25||max>r0*1.1||bands.some(q=>Math.hypot(q.x-center.x,q.z-center.z)<.12&&Math.abs(q.y-y)<.055&&Math.abs(q.r-max)<.06))continue;
   bands.push({x:center.x,z:center.z,y,r:max});
   const ring=new T.Mesh(new T.TorusGeometry(max+.001,Math.min(engine?.014:.009,max*.008),6,72),engine?mat:paintMat);
   ring.name='V60 cosmetic '+(engine?'nozzle surface band':'skin seam')+' '+report.details;ring.rotation.x=Math.PI/2;ring.position.set(center.x,y,center.z);ring.updateMatrix();
   // Store ring in its actual parent mesh's frame to follow animation.
   ring.matrix.premultiply(new T.Matrix4().copy(o.matrixWorld).invert());ring.matrix.decompose(ring.position,ring.quaternion,ring.scale);o.add(ring);ring.castShadow=true;ring.receiveShadow=true;report.details++;
  }
 }
 return report;
}

// Appearance-only V60 exterior finishes. The first-stage LUNX paint is
// the only branding override; original moving joints, rigging and simulation data remain intact.
const FINISH={
 ceramic:[0xe5e3df,.82,0,.23,.14],ablator:[0x34302e,.94,0,.12,.22],
 glass:[0x263744,.24,0,.22,.00],hatch:[0xb8b9b5,.65,.12,.32,.10],
 seal:[0x282c2e,.91,0,.12,.07],draco:[0x45494c,.67,.60,.58,.15],
 solar:[0x263956,.32,.18,.58,.05],radiator:[0xd0d3d1,.65,.25,.45,.11],
 tank:[0xe5e5df,.73,.06,.40,.12],weld:[0xa1a5a3,.70,.42,.46,.12],
 thermal:[0x54514b,.88,.05,.24,.19],fin:[0x555c60,.67,.48,.50,.16],
 leg:[0xc5c9c7,.70,.16,.42,.14],insulation:[0xc1b5a1,.86,.05,.25,.19],
 pipe:[0x929a9b,.47,.68,.65,.10],fastener:[0x838a8b,.54,.62,.56,.11],
 engine:[0x777d80,.56,.68,.68,.14],bell:[0x62615d,.65,.65,.58,.15],
 vacuum:[0x64676a,.64,.70,.61,.13],structure:[0x737a7c,.66,.38,.48,.12]
};
/* deep-local-104: exported FINISH was mutable — one poisoned
 * preset repriced every later finish. Freeze entries + table. */
for(const k of Object.keys(FINISH))Object.freeze(FINISH[k]);
Object.freeze(FINISH);
/* deep-local-106: Symbol name/material threw on concat, and a
 * multi-MB name/path was lowercased + regex-scanned whole per
 * mesh. Coerce safely and cap each input at 4096 chars (real
 * mesh/material/path names are tens of chars; keywords past the
 * cap are corrupt input, classification falls through as before
 * for every sane name). */
function _name106(v){if(v==null)return '';try{return String(v).slice(0,4096);}catch(e){return '';}}
// A specific mesh/material name takes priority over its assembly ancestry.
function classify(name,material,path,part){
 const n=(_name106(name)+' '+_name106(material)).toLowerCase(),a=_name106(path).toLowerCase(); /* deep-local-104: null path threw */
 if(/astronaut|exhaust|flame|plume|smoke|particle|collision|helper|logo|decal|letter|(?:^|[ _])text(?:[ _]|$)|emissive|indicator|display|screen|parachute/.test(a+' '+n))return null;
 /* root268 window black hole: the window assembly lives in the cabin
  * subtree, so the cabin null below excluded it from every finish, and
  * a pane named just "window" fell through to hatch (colour x0.18, map
  * stripped, env .08) — pure black disc in orbit. Glass is exterior
  * optics wherever it sits in the tree; frames/seals keep their kinds. */
 if(/glass|glazing|window/.test(n)&&!/frame|rim|seal|gasket|trim|hatch/.test(n))return 'glass';
 if(/dragoncabin_interior/.test(a+' '+n))return null;
 if(/heat.?shield|pica|ablator|ablative/.test(n))return 'ablator';
 if(/thermal.?shield/.test(n))return 'thermal';
 if(/m1d.?vac.?nozzle/.test(n))return 'vacuum';
 if(/pressure.?bottle/.test(n))return 'structure';
 if(/flush.?cap|skin.?attachment|cover.?fastener|visual.?latch/.test(n))return 'fastener';
 if(/decorative.?sectional.?band|panel.?perimeter/.test(n))return 'weld';
 if(part==='dragon'&&/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface/.test(n))return 'ceramic';
 if(/glass|glazing|window.*(?:pane|lens)/.test(n))return 'glass';
 if(/gasket|rubber|elastomer|o.?ring|seal/.test(n))return 'seal';
 if(/solar|photovoltaic|solar.?cell/.test(n))return 'solar';
 if(/radiator/.test(n))return 'radiator';
 if(/weld|seam|joint.?band/.test(n))return 'weld';
 if(/insulat|blanket|multi.?layer|mli|foil/.test(n))return 'insulation';
 if(/thermal|heat.?protect|tps|scorch/.test(n))return 'thermal';
 if(/nozzle|bell|expansion.?skirt/.test(n)&&/draco/.test(a))return 'draco';
 if(/nozzle|bell|expansion.?skirt/.test(n))return part==='stage2'?'vacuum':'bell';
 if(/pipe|tube|tubing|manifold|duct|feedline|feed.line|coolant.line|hose/.test(n))return 'pipe';
 if(/bolt|fastener|rivet|nut[_0-9]|flange|clamp|bracket|hinge|actuator|bearing/.test(n))return 'fastener';
 if(/grid.?fin/.test(n))return 'fin';
 if(/landing.?leg|leg.*(?:shell|foot|strut|panel)/.test(n))return 'leg';
 if(/draco/.test(n))return 'draco';
 if(/hatch|nose.?cone|docking.?ring/.test(n)&&part==='dragon')return 'hatch'; /*root268 window is glass above, never hatch-black*/
 if(/turbopump|injector|engine|merlin|octaweb|chamber|gimbal/.test(n))return 'engine';
 if(/ceramic|capsule|dragon.*(?:skin|shell)|tile/.test(n)&&part==='dragon')return 'ceramic';
 if(/tank|barrel|fuselage|skin|outer.?shell|painted|body/.test(n))return part==='dragon'?'ceramic':'tank';
 if(/interstage|trunk|bulkhead|frame|support|rib|strut|metal|steel|titanium|panel/.test(n))return 'structure';
 if(/solar/.test(a))return 'solar';if(/radiator/.test(a))return 'radiator';
 if(/heat.?shield/.test(a))return 'ablator';if(/draco/.test(a))return 'draco';
 if(/grid.?fin/.test(a))return 'fin';if(/landing.?leg|leg_\d+_hinge|landing_legs|leg\d+_hinge/.test(a))return 'leg';
 if(/merlin|engine|octaweb/.test(a))return 'engine';
 return null;
}
function textureSet(T,kind){
 const n=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4)?128:512,a=new Uint8Array(n*n*4),r=new Uint8Array(n*n*4),h=new Float32Array(n*n),nm=new Uint8Array(n*n*4);
 let seed=81937;for(const ch of kind)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grids=new Map(),noise=(x,y,s)=>{let g=grids.get(s);if(!g){g=Float32Array.from({length:s*s},()=>rand()-.5);grids.set(s,g);}
  const u=x*s/n,v=y*s/n,i=Math.floor(u),j=Math.floor(v),fx=u-i,fy=v-j,px=fx*fx*(3-2*fx),py=fy*fy*(3-2*fy),at=(a,b)=>g[((b+s)%s)*s+(a+s)%s];return (at(i,j)*(1-px)+at(i+1,j)*px)*(1-py)+(at(i,j+1)*(1-px)+at(i+1,j+1)*px)*py;};
 const hot=['bell','vacuum','draco','thermal','ablator'].includes(kind),metal=['pipe','engine','fastener','weld','fin','bell','vacuum','draco'].includes(kind);
 const base=FINISH[kind],tau=Math.PI*2;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,g=rand()-.5,c=noise(x,y,5)*.62+noise(x,y,17)*.28+noise(x,y,43)*.10,f=noise(x,y,97);
  const brush=metal?Math.sin(tau*x*137/n+c*.8)*.009:0;
  const cells=kind==='solar'?Math.max(Math.exp(-Math.pow(Math.sin(tau*x*8/n)*28,2)),Math.exp(-Math.pow(Math.sin(tau*y*5/n)*28,2))):0;
  const broad=noise(x,y,3),fine=noise(x,y,61);
  // Painted skins retain their artwork; their roughness and normal maps
  // carry the fine finish. The ablator's own map includes softly mottled
  // tonal variation, not an invented thermal history.
  h[i]=g*(kind==='ablator'?.13:.045)+f*.025+brush-cells*.008+(kind==='ablator'?broad*.06:0);
  const v=(kind==='ablator'?210:235)+c*(kind==='ablator'?100:hot?24:10)+f*4+g*7+(kind==='ablator'?broad*105+fine*18:0),rv=Math.max(0,Math.min(255,base[1]*255+c*(kind==='tank'?25:15)+g*10));
  a.set([Math.max(0,Math.min(255,v+cells*7)),Math.max(0,Math.min(255,v+cells*9)),Math.max(0,Math.min(255,v+cells*14)),255],4*i);r.set([rv,rv,rv,255],4*i);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x-1,y)-at(x+1,y))*.85,dy=(at(x,y-1)-at(x,y+1))*.85,l=Math.hypot(dx,dy,1);nm.set([128+127*dx/l,128+127*dy/l,128+127/l,255],4*(y*n+x));}
 const tex=(data,color=false)=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;const repeat=kind==='solar'||kind==='ablator'?1:kind==='tank'?4:2;t.repeat.set(repeat,repeat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 const set192={map:tex(a,true),normalMap:tex(nm),roughnessMap:tex(r)};return window.LunxAssets?.proceduralSet192?.(set192,'vehicle-'+kind,512)||set192; /*192 baked KTX2 twin, generator fallback*/
}
/* Polish4 texture dedupe: per-panel roughness offsets used to clone
   the roughness texture for EVERY tank/ceramic/weld mesh. A clone
   shares the CPU image but uploads its own GL copy (128px phone /
   512px desktop, mipmapped), so hundreds of panels meant hundreds of
   duplicate GPU textures of one noise map — invisible to the old
   source-deduped census. Quantise the phase to 16 shared variants per
   texture set: same map, same resolution, same per-panel variation
   classes (colour step + shader finish noise still vary per panel),
   at most 16 GPU copies per kind instead of one per mesh. */
const ROUGHNESS_VARIANTS=16;
function roughnessVariant(maps,h){
 const cache=maps._roughnessVariants||(maps._roughnessVariants=new Map());
 /* deep-local-104: negative h gave buckets -15..15 (31 GPU
  * variants, breaking the 16-variant promise) and NaN/Infinity
  * a NaN bucket. Normalise into 0..15; sane h>=0 bit-identical. */
 const bucket=Number.isFinite(h)?((Math.trunc(h)%ROUGHNESS_VARIANTS)+ROUGHNESS_VARIANTS)%ROUGHNESS_VARIANTS:0;
 let tex=cache.get(bucket);
 if(!tex){tex=maps.roughnessMap.clone();tex.offset.set(((bucket*613)%997)/997,(((bucket*389)+197)%991)/991);tex.needsUpdate=true;tex=window.LunxAssets?.registerProceduralClone192?.(tex,maps.roughnessMap)||tex;cache.set(bucket,tex);} /*192 variant clone identity swap*/
 return tex;
}
/* Polish5: v60Hash was fract(sin(dot(...))*43758) — 8 sin() per
   v60Noise call, 2-4 calls per fragment on every finished vehicle
   pixel (16-32 sin/fragment). The sin-free hash below has the
   same [0,1) distribution and the noise frequencies/amplitudes are
   untouched; only the grain realisation changes. Program key
   bumped to v60-finish-6 so no stale program is reused. */
// Non-repeating 3D finish layered on authored maps, in mesh coordinates.
// Heat staining is visual only and never driven by unverified flight loads.
function shaderFinish(T,m,kind,bounds,section=null){
 if(!m||!m.onBeforeCompile||!bounds||!T.Vector3)return;
 const size=bounds.getSize(new T.Vector3()),min=bounds.min.clone();
 /* deep-local-106: NaN/Infinity bounds (corrupt geometry) passed
  * Math.max(NaN,.0001)=NaN straight into the finish uniforms —
  * every fragment of the mesh divided by NaN. No finish beats a
  * poisoned one; sane bounds unchanged. */
 if(!Number.isFinite(size.x)||!Number.isFinite(size.y)||!Number.isFinite(size.z)||
    !Number.isFinite(min.x)||!Number.isFinite(min.y)||!Number.isFinite(min.z))return;
 if(section&&(!Number.isFinite(section.y)||!section.center||
    !Number.isFinite(section.center.x)||!Number.isFinite(section.center.y)||
    !Number.isFinite(section.center.z)))section=null;
 size.set(Math.max(size.x,.0001),Math.max(size.y,.0001),Math.max(size.z,.0001));
 const heat=['bell','vacuum','draco','thermal','ablator'].includes(kind),skin=['tank','ceramic','radiator','insulation'].includes(kind);
 if(skin)return; /*242 no noise diffuse-darkening on shell/tank/trunk skins: stipple read as cracks post-separation; authored albedo exact*/
 const strength=kind==='ablator'?.13:heat?.14:kind==='tank'?.13:kind==='ceramic'?.03:skin?.095:.065; /*226 ceramic whole shell, noise read as cracks*/
 const old=m.onBeforeCompile;
 m.onBeforeCompile=function(shader,renderer){
  old.call(this,shader,renderer);
  shader.uniforms.v60FinishMin={value:min};shader.uniforms.v60FinishSize={value:size};if(section){shader.uniforms.v60SectionMatrix={value:section.matrix};shader.uniforms.v60SectionY={value:section.y};shader.uniforms.v60SectionCenter={value:section.center};}
  shader.vertexShader='varying vec3 v60FinishPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nv60FinishPosition=position;');
  shader.fragmentShader='varying vec3 v60FinishPosition;\nuniform vec3 v60FinishMin;\nuniform vec3 v60FinishSize;\nfloat v60Hash(vec3 p){vec3 q=fract(p*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nfloat v60Noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(v60Hash(i),v60Hash(i+vec3(1,0,0)),f.x),mix(v60Hash(i+vec3(0,1,0)),v60Hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(v60Hash(i+vec3(0,0,1)),v60Hash(i+vec3(1,0,1)),f.x),mix(v60Hash(i+vec3(0,1,1)),v60Hash(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader;
  let layer='\nvec3 v60P=(v60FinishPosition-v60FinishMin)/v60FinishSize; float v60N=v60Noise(v60P*vec3(9.0,17.0,9.0))*0.65+v60Noise(v60P*43.0)*0.35; diffuseColor.rgb*=1.0-'+strength.toFixed(3)+'*(0.25+v60N);'+(heat?'\nfloat v60H=smoothstep(0.28,0.85,v60N); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,0.91,0.73),v60H*0.42);':'');
  if(section){
   // Lower original shell is a merged mesh. Preserve all painted artwork;
   // add a restrained cell-grid finish only where authored albedo is dark.
   shader.fragmentShader='uniform mat4 v60SectionMatrix;\nuniform float v60SectionY;\nuniform vec3 v60SectionCenter;\n'+shader.fragmentShader;
   layer+='\nvec3 v60Q=(v60SectionMatrix*vec4(v60FinishPosition,1.0)).xyz; float v60Lower=1.0-smoothstep(v60SectionY-0.03,v60SectionY+0.03,v60Q.y); float v60Dark=1.0-smoothstep(0.035,0.16,dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722))); diffuseColor.rgb*=1.0-0.05*v60Lower*v60Dark; /*226 blue cell-grid seams removed: read as cracked panels*/';
  }
  if(kind==='tank'){ /*226 ceramic grain/speckle removed: cracked look*/
   // Restrict cosmetic streaks to light painted surfaces; retain markings.
   layer+='\nfloat v60White=smoothstep(0.25,0.65,dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722))); float v60Grain=v60Noise(v60P*vec3(95.0,8.0,95.0)); float v60Speck=v60Noise(v60P*140.0); diffuseColor.rgb*=1.0-v60White*(0.07*smoothstep(0.45,0.85,v60Grain)+0.028*v60Speck);';
  }
  if(kind==='vacuum'||kind==='bell'){
   // Cosmetic surface striations following the existing mesh UV-independent
   // local envelope, not cooling passage or functional engine geometry.
   layer+='\nfloat v60Bands=smoothstep(0.90,0.99,cos(v60P.y*31.4159)); float v60MetalGrain=v60Noise(v60P*vec3(32.0,120.0,32.0)); float v60Mottle=v60Noise(v60P*vec3(7.0,18.0,7.0)); diffuseColor.rgb*=1.0-v60Bands*0.065-v60MetalGrain*0.06; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.92,0.97,1.08),v60Mottle*0.4);';
  }
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>'+layer);
 };
 m.customProgramCacheKey=()=> 'v60-finish-226-'+kind+(section?'-merged-shell':'');
}
// Cosmetic collars around actual straight cylindrical tube sections only.
// No plumbing topology, moving hinge, or engine geometry is redesigned.
function collars(T,o,material){
 const p=o.geometry.attributes.position,b=o.geometry.boundingBox;if(!b||p.count<24||!T.TorusGeometry)return 0;
 /* deep-local-106: NaN bounds slipped every comparison below and
  * built NaN-radius torus rings; a huge/fake position count
  * pushed one radii entry per vertex without bound. Cosmetic
  * collars only — fail closed past 262,144 vertices (real tube
  * sections are thousands). */
 if(!Number.isFinite(p.count)||p.count>262144)return 0;
 const s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),keys=['x','y','z'],d=[s.x,s.y,s.z],axis=d.indexOf(Math.max(...d)),cross=[0,1,2].filter(i=>i!==axis),r=(d[cross[0]]+d[cross[1]])/4;
 if(!d.every(Number.isFinite)||!Number.isFinite(c.x)||!Number.isFinite(c.y)||!Number.isFinite(c.z))return 0;
 if(r<.004||r>.20||d[axis]<r*7||Math.abs(d[cross[0]]-d[cross[1]])>r*.25)return 0;
 const v=new T.Vector3(),bins=Array(12).fill(0),radii=[];
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const f=(v[keys[axis]]-b.min[keys[axis]])/d[axis];if(f<.10||f>.90)continue;
  const x=v[keys[cross[0]]]-c[keys[cross[0]]],y=v[keys[cross[1]]]-c[keys[cross[1]]],rr=Math.hypot(x,y);radii.push(rr);bins[Math.min(11,Math.floor((Math.atan2(y,x)+Math.PI)/(2*Math.PI)*12))]++;}
 if(radii.length<12||bins.filter(x=>x>0).length<9||radii.some(x=>Math.abs(x-r)>r*.18))return 0;
 let count=0;for(const f of [.19,.81]){
  const ring=new T.Mesh(new T.TorusGeometry(r*1.006,Math.min(r*.065,.004),8,32),material);
  ring.name='V60 cosmetic tube collar';ring.userData.v60Finish={kind:'fastener',region:o.userData.v60Finish?.region,cosmetic:true};ring.position.copy(c);ring.position[keys[axis]]=b.min[keys[axis]]+d[axis]*f;
  if(axis===0)ring.rotation.y=Math.PI/2;else if(axis===1)ring.rotation.x=Math.PI/2;
  ring.castShadow=true;ring.receiveShadow=true;o.add(ring);count++;
 }return count;
}

// The V60 source groups capsule and trunk surfaces under common names.
// Establish a visual section plane from the actual capsule mesh and outer
// bounds. This is an inspection partition, not an engineering interface.
function dragonSection(T,upper){
 const root=find98(upper,'Falcon9Crew_DragonExterior');if(!root)return null;
 updateWorldMatrix98(upper,true,true);
 const frame=root.matrixWorld.clone(),inv=frame.clone().invert(),all=new T.Box3(),capsule=new T.Box3(),join=new T.Box3(),samples=[];
 walk98(root,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position)return;
  if(!/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|crew_adapter_join/i.test(o.name))return;
  const p=o.geometry.attributes.position,v=new T.Vector3(),matrix=inv.clone().multiply(o.matrixWorld),b=new T.Box3();
  for(let i=0;i<p.count;i++)b.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(matrix));
  if(b.isEmpty())return;all.union(b);
  if(/dragon_capsule_surface/i.test(o.name))capsule.union(b);
  if(/crew_adapter_join/i.test(o.name))join.union(b);
  if(samples.length<128)samples.push({name:o.name,bounds:[b.min.toArray(),b.max.toArray()]}); /* deep-local-106: retained per matching mesh without bound (walk cap 250k) */
 });
 if(all.isEmpty())return null;
 const s=all.getSize(new T.Vector3()),c=all.getCenter(new T.Vector3());
 /* deep-local-106: NaN size passed s.y<2 (false) and returned a
  * section with y/center NaN, poisoning visualShield/trunkTiles. */
 if(!Number.isFinite(s.x)||!Number.isFinite(s.y)||!Number.isFinite(s.z)||
    !Number.isFinite(c.x)||!Number.isFinite(c.y)||!Number.isFinite(c.z)||s.y<2)return null;
 const plausible=y=>Number.isFinite(y)&&y>all.min.y+s.y*.25&&y<all.min.y+s.y*.70;
 const capY=capsule.isEmpty()?NaN:capsule.min.y,joinY=join.isEmpty()?NaN:join.getCenter(new T.Vector3()).y;
 const source=plausible(capY)?'capsule mesh minimum':plausible(joinY)?'adapter join center':'visual midpoint fallback';
 const y=plausible(capY)?capY:plausible(joinY)?joinY:all.min.y+s.y*.49;
 return {root,frame,inv,y,center:c,bounds:all,source,samples};
}


// Surface-only underside dressing, attached to the original capsule root.
// The radius is obtained from the existing exterior mesh intersection.
// No pressure vessel, flight physics, or operational heat-shield model.
function visualDisc(cx,cz,y,radius,N=128,R=12){
 /* deep-local-106: N/R were unbounded allocation (N=2e6 built a
  * 6M-number array; N=Infinity threw RangeError) and NaN centre/
  * radius returned NaN geometry. Clamp to 1024x256 (defaults
  * 128x12, the only production call), non-finite N/R read as the
  * defaults, non-finite centre/radius or negative radius is an
  * empty disc. Sane inputs bit-identical. */
 if(!Number.isFinite(cx)||!Number.isFinite(cz)||!Number.isFinite(y)||
    !Number.isFinite(radius)||radius<0)return {positions:[],uv:[],indices:[]};
 N=Number.isFinite(N)?Math.min(1024,Math.max(3,Math.floor(N))):128;
 R=Number.isFinite(R)?Math.min(256,Math.max(1,Math.floor(R))):12;
 const positions=[cx,y+.004,cz],uv=[.5,.5],indices=[];
 for(let j=1;j<=R;j++){
  const f=j/R,r=radius*f,py=y+.004+.040*f*f;
  for(let k=0;k<=N;k++){
   const a=k/N*Math.PI*2,x=Math.cos(a),z=Math.sin(a);
   positions.push(cx+x*r,py,cz+z*r);uv.push(.5+.5*x*f,.5+.5*z*f);
  }
 }
 for(let k=0;k<N;k++)indices.push(0,1+k,2+k);
 for(let j=0;j<R-1;j++)for(let k=0;k<N;k++){const i=1+j*(N+1)+k,a=i,b=i+1,c=i+N+1,d=c+1;indices.push(a,c,b,b,c,d);}
 return {positions,uv,indices};
}


// Artistic reference-inspired charcoal tile dressing. The geometry is
// deliberately a cosmetic layer over the existing measured circular disc.
// It does not represent actual Orion/Dragon TPS construction or mechanics.
function shieldTileLayout(cx,cz,y,radius){
 const positions=[],uv=[],indices=[],colors=[],normals=[],tiles=[];
 /* deep-local-106: radius 0/NaN made every normal NaN
  * (.08*x/0=Infinity, Infinity/Infinity) and positions NaN.
  * Empty layout instead; shieldDecor is only called with the
  * measured ~1.85 m rim radius. */
 if(!Number.isFinite(cx)||!Number.isFinite(cz)||!Number.isFinite(y)||
    !Number.isFinite(radius)||radius<=0)return {positions,uv,indices,normals,colors,tiles,rings:0};
 const rings=[.009,.19,.36,.54,.72,.88,.994],counts=[4,10,16,22,28,34];
 const tau=2*Math.PI,hash=(a,b)=>{const x=Math.sin(a*127.1+b*311.7+41.3)*43758.5453;return x-Math.floor(x);};
 const boundary=(j,a)=>rings[j]+(j===0||j===6?0:.004*Math.sin(a*5+j*.9)+.002*Math.sin(a*13-j*1.4));
 const angle=(j,k,n)=>tau*(k+(j%2)*.36)/n+.018*(hash(j,((k%n)+n)%n)-.5);
 const gap=.0025,subU=8,subV=4;
 for(let j=0;j<counts.length;j++)for(let k=0;k<counts[j];k++){
  const n=counts[j],a0=angle(j,k,n),a1=angle(j,k+1,n),base=positions.length/3;
  const tint=.78+hash(j,k)*.24,outer=j>=4?.88:1.0; /*217 warm PICA tint, was blue-boosted*/
  // Each tile is an irregular curved quadrilateral with a small recessed
  // perimeter; seams expose the dark warm backing rather than painted lines.
  for(let v=0;v<=subV;v++)for(let u=0;u<=subU;u++){
   const f=v/subV,t=u/subU,mid=(rings[j]+rings[j+1])*.5;
   const angularGap=gap/Math.max(.035,mid);
   const a=a0+angularGap+(a1-a0-2*angularGap)*t+.005*Math.sin(Math.PI*f)*Math.sin(k*2.4+j);
   const r0=boundary(j,a)+gap,r1=boundary(j+1,a)-gap,r=r0+(r1-r0)*f;
   const edge=Math.min(u,subU-u,v,subV-v)===0;
   const py=y+.004+.040*r*r-(edge?.003:.007);
   const x=Math.cos(a)*r,z=Math.sin(a)*r;
   positions.push(cx+x*radius,py,cz+z*radius);
   /* deep-local-106: radius<0.01 overflowed .08*x/radius toward
    * Infinity/NaN normals; the same direction scaled by radius
    * (.08x,-radius,.08z) is finite at any positive radius. The
    * production-radius formula above is untouched. */
   if(radius<.01){const len=Math.hypot(.08*x,radius,.08*z);normals.push(.08*x/len,-radius/len,.08*z/len);}
   else{const len=Math.hypot(.08*x/radius,1,.08*z/radius);normals.push(.08*x/radius/len,-1/len,.08*z/radius/len);}
   // Independent texture phase and rotation per tile.
   const rot=hash(j+9,k)*tau,du=(t-.5)*.52,dv=(f-.5)*.52;
   uv.push(.5+(du*Math.cos(rot)-dv*Math.sin(rot))+hash(j,k+44)*.30,.5+(du*Math.sin(rot)+dv*Math.cos(rot))+hash(j+44,k)*.30);
   const tone=tint*outer*(edge?.84:1);colors.push(tone*1.04,tone*.95,tone*.83); /*217*/
  }
  for(let v=0;v<subV;v++)for(let u=0;u<subU;u++){
   const a=base+v*(subU+1)+u,b=a+1,c=a+subU+1,d=c+1;indices.push(a,c,b,b,c,d);
  }
  tiles.push({ring:j,index:k,base,count:(subU+1)*(subV+1)});
 }
 return {positions,uv,indices,normals,colors,tiles,rings:counts.length};
}
function shieldFinishMaps(T){
 const n=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4)?256:1024;
 const a=new Uint8Array(n*n*4),r=new Uint8Array(n*n*4),h=new Float32Array(n*n),normal=new Uint8Array(n*n*4);
 let seed=37891;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const fields=new Map(),noise=(x,y,s)=>{let g=fields.get(s);if(!g){g=Float32Array.from({length:s*s},()=>rand()-.5);fields.set(s,g);}
  const u=x*s/n,v=y*s/n,i=Math.floor(u),j=Math.floor(v),f=u-i,q=v-j,px=f*f*(3-2*f),py=q*q*(3-2*q),at=(a,b)=>g[((b+s)%s)*s+(a+s)%s];return (at(i,j)*(1-px)+at(i+1,j)*px)*(1-py)+(at(i,j+1)*(1-px)+at(i+1,j+1)*px)*py;};
 const clamp=v=>Math.max(0,Math.min(255,v));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,g=rand()-.5,cloud=noise(x,y,7)*.65+noise(x,y,23)*.35,grain=noise(x,y,89);
  const streak=noise(x*5+y*.7,y*.8,61),scratch=Math.max(0,streak-.23)*2.5;
  const stain=Math.max(0,noise(x,y,13)-.16)*1.7;
  const v=64+cloud*36+grain*15+g*11+scratch*22; /*217 charcoal-brown PICA-X albedo; was blue-grey v~104 = blue-white disc in orbit sun*/
  a.set([clamp(v+stain*18),clamp(v*.92+stain*7),clamp(v*.78-stain*8),255],4*i);
  const rough=clamp(238+cloud*14-grain*6-scratch*10);r.set([rough,rough,rough,255],4*i);
  h[i]=g*.11+grain*.08+streak*.08+cloud*.045;
 }
 const at=(x,y)=>h[((y+n)%n)*n+((x+n)%n)];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x-1,y)-at(x+1,y))*1.35,dy=(at(x,y-1)-at(x,y+1))*1.35,l=Math.hypot(dx,dy,1);normal.set([128+127*dx/l,128+127*dy/l,128+127/l,255],4*(y*n+x));}
 const tex=(data,color=false)=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 const set192={map:tex(a,true),normalMap:tex(normal),roughnessMap:tex(r)};return window.LunxAssets?.proceduralSet192?.(set192,'vehicle-shield',1024)||set192; /*192 baked KTX2 twin, generator fallback*/
}
function shieldDecor(T,root,cx,cz,y,radius){
 const tile=shieldTileLayout(cx,cz,y,radius),g=new T.BufferGeometry();
 for(const [key,arr,n] of [['position',tile.positions,3],['uv',tile.uv,2],['normal',tile.normals,3],['color',tile.colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(arr,n));
 g.setIndex(tile.indices);g.computeBoundingBox();
 const maps=shieldFinishMaps(T),m=new T.MeshStandardMaterial({name:'Reference-inspired charcoal thermal tile finish',...maps,color:0xffffff,vertexColors:true,roughness:1,metalness:0,envMapIntensity:.03,side:T.FrontSide});m.normalScale /*217 low env: sky reflection blued the disc*/ /*202batchB tiles underside only, no blue backface*/.setScalar(.52);
 const mesh=new T.Mesh(g,m);mesh.name='V60_visual_heatshield_segmented_tiles';mesh.userData.v60Finish={kind:'ablator',region:'dragon',cosmetic:true,tileCount:tile.tiles.length};mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 // Pale decorative surface patches and small inspection marks inspired by
 // the reference photograph. These have no mechanical or functional role.
 const pos=[],norm=[],col=[],idx=[];
 function mark(x,z,w,h,a,shade,offset=.0095){
  const base=pos.length/3,cs=Math.cos(a),sn=Math.sin(a);
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const xx=x+u*w*cs-v*h*sn,zz=z+u*w*sn+v*h*cs,rr=xx*xx+zz*zz;
   pos.push(cx+xx*radius,y+.004+.040*rr-offset,cz+zz*radius);norm.push(0,-1,0);col.push(...shade);
  }
  idx.push(base,base+1,base+2,base,base+2,base+3);
 }
 for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2,rr=.87;mark(rr*Math.cos(a),rr*Math.sin(a),.034,.029,a,[.34,.31,.26]);mark(rr*Math.cos(a),rr*Math.sin(a),.015,.013,a,[.13,.12,.11],.0115); /*217 dimmer marks*/}
 for(let k=0;k<22;k++){const a=k/22*Math.PI*2+.03,rr=.81+.018*Math.sin(k*4);mark(rr*Math.cos(a),rr*Math.sin(a),.007,.005,a,[.24,.23,.21]); /*217*/}
 const mg=new T.BufferGeometry();mg.setAttribute('position',new T.Float32BufferAttribute(pos,3));mg.setAttribute('normal',new T.Float32BufferAttribute(norm,3));mg.setAttribute('color',new T.Float32BufferAttribute(col,3));mg.setIndex(idx);
 const marks=new T.Mesh(mg,new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.92,envMapIntensity:.03,side:T.FrontSide}) /*225 marks env .03*/ /*202batchB marks underside only*/);marks.name='V60_visual_heatshield_surface_marks';marks.userData.v60Finish={kind:'ablator',region:'dragon',cosmetic:true};root.add(marks);
 return {tiles:tile.tiles.length,rings:tile.rings,decorativeMarks:30,textureResolution:maps.map.image.width};
}

function visualShield(T,section,texture){
 if(!section||section.source==='visual midpoint fallback')return {created:false,reason:'No named capsule or adapter boundary'};
 const {root,inv,y,center,bounds}=section;
 /* deep-local-106: bins retained one radius per triangle-edge
  * crossing without bound, then Math.max(...bin) spread a huge
  * bin onto the call stack (RangeError on a dense shell). Only
  * each bin's max is ever read — keep the running max, plus a
  * NaN latch so a NaN radius still poisons its bin and fails
  * closed below exactly as Math.max did. Samples identical. */
 const bins=Array.from({length:48},()=>null),binNaN=Array.from({length:48},()=>false),v=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
 const plane=y+.016,span=bounds.getSize(new T.Vector3()),rMax=Math.min(span.x,span.z)*.5;
 walk98(root,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||!/dragon_(?:outer|capsule)_surface/i.test(o.name))return;
  const a=o.geometry.attributes.position,ix=o.geometry.index,matrix=inv.clone().multiply(o.matrixWorld);
  const count=ix?ix.count:a.count;
  for(let i=0;i+2<count;i+=3){
   for(let k=0;k<3;k++)v[k].fromBufferAttribute(a,ix?ix.getX(i+k):i+k).applyMatrix4(matrix);
   if(Math.min(v[0].y,v[1].y,v[2].y)>plane||Math.max(v[0].y,v[1].y,v[2].y)<plane)continue;
   for(let k=0;k<3;k++){
    const u=v[k],w=v[(k+1)%3];if((u.y-plane)*(w.y-plane)>0||Math.abs(w.y-u.y)<1e-8)continue;
    const f=(plane-u.y)/(w.y-u.y);if(f<0||f>1)continue;
    const x=u.x+(w.x-u.x)*f-center.x,z=u.z+(w.z-u.z)*f-center.z,r=Math.hypot(x,z);
    if(r<rMax*.40||r>rMax*1.1)continue;
    const a=(Math.atan2(z,x)+Math.PI)/(2*Math.PI),j=Math.min(bins.length-1,Math.floor(a*bins.length));
    if(Number.isNaN(r))binNaN[j]=true;else if(bins[j]===null||r>bins[j])bins[j]=r;
   }
  }
 });
 const samples=bins.map((v,j)=>binNaN[j]?NaN:v).filter(v=>v!==null).sort((a,b)=>a-b);
 // Fail closed for sparse or non-circular cross-sections. Do not create an
 // unsupported component extending beyond the source shell.
 if(samples.length<30)return {created:false,reason:'Incomplete measured underside rim',angularBins:samples.length};
 const low=samples[Math.floor(samples.length*.12)],high=samples[Math.floor(samples.length*.88)];
 if(!Number.isFinite(low)||low<rMax*.45||high/low>1.28)return {created:false,reason:'Non-circular measured interface',angularBins:samples.length};
 const radius=low*.94; /*225 disc inside capsule rim: .965 annulus read as flat ring wider than trunk head-on (owner 219)*/ 
 const {positions,uv,indices}=visualDisc(center.x,center.z,y,radius);
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
 const normals=[];for(let i=0;i<positions.length;i+=3){const dx=positions[i]-center.x,dz=positions[i+2]-center.z,normal=new T.Vector3(.08*dx/(radius*radius),-1,.08*dz/(radius*radius)).normalize();normals.push(...normal.toArray());}geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.computeBoundingBox();
 const material=new T.MeshStandardMaterial({name:'V60 visual ablator finish',color:0x3a2f26,map:texture.map,normalMap:texture.normalMap,roughnessMap:texture.roughnessMap,roughness:1,metalness:0,envMapIntensity:.03 /*225 env sky reflection blued disc rim navy*/ /*217 dark seam backing, was light tan*/,side:T.FrontSide}); /*202batchB shield underside only: DoubleSide backface caught sky/env blue from above = owner blue disc; 210batchB charcoal-brown PICA-X: 0x51473c x map(~0.45) rendered pitch-black disc, tiles invisible in isolated underside pixels*/
 material.normalScale.setScalar(.27);
 shaderFinish(T,material,'ablator',geometry.boundingBox);
 const mesh=new T.Mesh(geometry,material);mesh.name='V60_visual_heatshield_surface';mesh.userData.v60Finish={kind:'ablator',region:'dragon',cosmetic:true,derivedFrom:'original capsule rim'};
 mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 const decor=shieldDecor(T,root,center.x,center.z,y,radius);
 return {created:true,source:section.source,angularBins:samples.length,vertices:positions.length/3,...decor,visualOnly:true,style:'reference-inspired segmented charcoal surface'};
}


// Purely cosmetic conforming photovoltaic surface tiles. Sample the source
// mesh and its actual authored paint color; do not assume a dark hemisphere
// or change the source trunk shape. Every patch is registered to its
// original panel node so existing animations still move it correctly.
// Appearance-only region, centered on the rear (dark) hemisphere seen
// in the original inspection. Leave the opposite radiator face and fins
// unmodified. Never use paint luminance as a geometry admission criterion.
function inSolarRegion(angle,axis,margin=.10){
 return Math.cos(angle-axis)>=Math.sin(margin);
}
function trunkTiles(T,section){
 if(!section||section.source==='visual midpoint fallback')return {created:0,reason:'Unresolved source section'};
 const {root,inv,center,y,bounds}=section,ray=new T.Raycaster(),probeMat=new T.MeshBasicMaterial({side:T.DoubleSide}),probes=[],groups=new Map();
 const c=new T.Vector3(),dir=new T.Vector3(),normal=new T.Vector3();
 const rear=new T.Vector3(0,0,-1).transformDirection(inv);
 const axis=Math.atan2(rear.z,rear.x);
 const diagnostics={rays:0,miss:0,normal:0,radius:0,accepted:0,crossPanel:0,probes:0,regionRejected:0,shapeRejected:0};
 const r=Math.min(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)*.5;
 const low=bounds.min.y+.22,high=y-.20;
 if(high-low<.5)return {created:0,reason:'Insufficient lower shell'};
 updateWorldMatrix98(root,true,true);
 walkVisible98(root,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||!/Dragon_outer_surface_[AB]_panel/i.test(o.name)||Array.isArray(o.material))return;
  const m=new T.Mesh(o.geometry,probeMat);m.matrixAutoUpdate=false;m.matrix.multiplyMatrices(inv,o.matrixWorld);m.matrixWorld.copy(m.matrix);m.userData.source=o;probes.push(m);
 });diagnostics.probes=probes.length;
 function at(a,h){
  diagnostics.rays++;if(!inSolarRegion(a,axis)){diagnostics.regionRejected++;return null;}
  const x=Math.cos(a),z=Math.sin(a);c.set(center.x+x*r*1.35,h,center.z+z*r*1.35);dir.set(-x,0,-z);
  ray.set(c,dir);ray.near=0;ray.far=r*.95;
  const hits=intersectObjects98(ray,probes,false);if(!hits.length){diagnostics.miss++;return null;}
  for(const hit of hits){
   if(!hit.face)continue;
   normal.copy(hit.face.normal).applyMatrix3(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
   const rr=Math.hypot(hit.point.x-center.x,hit.point.z-center.z);
   if(Math.abs(normal.x*x+normal.z*z)<.70||Math.abs(normal.y)>.45){diagnostics.normal++;continue;}
   if(rr<r*.60||rr>r*.91){diagnostics.radius++;continue;}
   hit.point.addScaledVector(new T.Vector3(x,0,z),.012);diagnostics.accepted++;return hit;
  }
  return null;
 }
 let count=0,attempts=0;
 try{
  const mobile=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4),rows=mobile?8:14,cols=mobile?32:56;
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
   const a0=(k+.012)/cols*Math.PI*2,a1=(k+.988)/cols*Math.PI*2,h0=low+(high-low)*(j+.012)/rows,h1=low+(high-low)*(j+.988)/rows /*202batchB tight panel seams: wide gaps read as broken panels*/,am=(a0+a1)/2,hm=(h0+h1)/2;
   if(!inSolarRegion(a0,axis)||!inSolarRegion(a1,axis)){diagnostics.regionRejected++;continue;}
   attempts++;const middle=at(am,hm);if(!middle)continue;
   const corners=[at(a0,h0),at(a1,h0),at(a1,h1),at(a0,h1)];
   if(corners.some(h=>!h||h.object!==middle.object)){diagnostics.crossPanel++;continue;}
   const edges=corners.map((h,i)=>h.point.distanceTo(corners[(i+1)%4].point));
   if(Math.min(...edges)<.015||Math.max(...edges)>Math.max((high-low)/rows,r*Math.PI*2/cols)*1.6){diagnostics.shapeRejected++;continue;}
   const source=middle.object.userData.source,transform=source.matrixWorld.clone().invert().multiply(section.frame);
   let g=groups.get(source);if(!g){g={pos:[],uv:[],idx:[],color:[]};groups.set(source,g);}
   const base=g.pos.length/3;
   for(const h of [...corners,middle])g.pos.push(...h.point.applyMatrix4(transform).toArray());
   // Sampled center keeps each curved tile close to the actual shell.
   g.uv.push(0,0,1,0,1,1,0,1,.5,.5);
   for(let i=0;i<4;i++)g.idx.push(base+i,base+4,base+(i+1)%4);
   const tone=.90+((j*41+k*17)%9)/100; /*225 per-tile tone spread so wrap reads as panels end-on, not one flat navy disc*/for(let i=0;i<5;i++)g.color.push(tone,tone,Math.min(1,tone*1.035));
   count++;
  }
  if(count){
   const n=256,p=new Uint8Array(n*n*4);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const edge=i<3||j<3||i>=n-3||j>=n-3,grid=i%32===0,bus=j===85||j===171,noise=((i*13+j*29)%17)-8;
    const v=edge?26:bus?45:grid?19:0;
    p.set([13+v*.9+noise,17+v*.9+noise,26+v*1.1+noise,255],(j*n+i)*4); /*225 desaturated charcoal-navy cells, stronger grid contrast; flat saturated navy read as ring disc head-on*/
   }
   const map=new T.DataTexture(p,n,n,T.RGBAFormat);map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true;
   window.LunxAssets?.proceduralSet192?.({map},'vehicle-trunk-solar',256); /*192 baked KTX2 twin, generator fallback*/
   const mat=new T.MeshStandardMaterial({name:'V60 visual photovoltaic laminate',color:0xffffff,map,vertexColors:true,roughness:.42,metalness:.05,envMapIntensity:.38,side:T.FrontSide}); /*242 solar cells readable, not black slab (scalar only)*/ /*225 FrontSide+matte: DoubleSide backfaces formed flat navy annulus around capsule head-on (owner 219 ring); real panels only face outward*/
   for(const [source,g] of groups){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(g.color,3));geo.setIndex(g.idx);geo.computeVertexNormals();geo.computeBoundingBox();
    const mesh=new T.Mesh(geo,mat);mesh.name='V60_visual_trunk_photovoltaic_tiles';mesh.userData.v60Finish={kind:'solar',region:'trunk',cosmetic:true,tiles:g.pos.length/15};mesh.castShadow=false;mesh.receiveShadow=true;source.add(mesh);
   }
  }
 }finally{probeMat.dispose();}
 return {created:count,panels:groups.size,attempts,diagnostics,source:'explicit rear visual hemisphere, fitted to original shell',axis,visualOnly:true};
}


// LUNX first-stage paint: contours traced from the supplied black L/u/n and
// golden X reference, not a font approximation or a generated picture.
// The artwork is a base-color operation on the original removable skin.
// It follows the surface, including during separation and shell inspection.
const LUNX_PAINT={
 // Alpha-mask contours traced from the replacement transparent reference.
 // Each deliberate diagonal cut is preserved, including the separated N stem.
 black:[
 [[337,99],[294,99],[294,288],[337,245]],
 [[306,299],[440,299],[461,259],[346,259]],
 [[294,444],[294,546],[298,566],[306,580],[320,592],[339,599],[355,600],[387,567],[354,567],[343,563],[337,557],[333,547],[333,444]],
 [[461,444],[422,444],[421,551],[415,562],[377,601],[401,601],[423,597],[438,590],[452,576],[458,563],[461,547]],
 [[295,743],[295,757],[422,898],[460,898],[460,743],[423,744],[422,843],[333,744]],
 [[295,782],[295,898],[332,898],[332,823]]
 ],
 gold:[
 [[655,1010],[626,1009],[600,1011],[547,1021],[489,1041],[442,1065],[410,1086],[367,1121],[315,1174],[256,1244],[317,1244],[378,1169],[425,1120],[459,1091],[504,1060],[542,1040],[593,1021],[627,1013]],
 [[256,1043],[333,1134],[367,1102],[317,1043]],
 [[383,1185],[432,1244],[493,1244],[414,1151]]
 ],
 // Source medians: black #0b0c10, gold #ffd500. Darker saturated gold
 // base pigment compensates for the bright PBR studio lighting/tonemap.
 goldColor:'#e0ae00',referenceGold:'#ffd500',blackColor:'#0b0c10',
 bounds:{x:252,y:95,width:408,height:1154},gap:{top:601,bottom:743}
};
/* deep-local-106: Symbol name threw in RegExp.test; an absurdly
 * long name cannot be a paint skin (pattern is ~50 chars). */
const isStage1PaintSkin=name=>typeof name==='string'&&name.length<=512&&/^Booster_skin_panel_\d+_V38_compact_topology(?:_\d+)?$/i.test(name);
// Original SPACEX lettering band on the first stage, measured live from the
// rendered booster (fix4-lunx-spacex-phone.png): the dark vertical SPACEX
// text runs down the lower body on the LUNX axis meridian, spanning lh
// 0.18-0.32. The paint system's cleaning covers this band so no SPACEX
// text survives under or beside the wordmark.
// User direction 2026-12-09 ("put LUNX where SPACEX was", then "stretch
// the letters" and "raise it so the 4 land feet dont hide the x"): the
// single LUNX wordmark started centred on this band, but is now stretched
// vertically (heightFraction .30) and raised (centre .38, rect lh .23-.53)
// so the gold X sits clear of the landing-leg fairings (~lh .19).
// (An earlier estimate of 0.279-0.385 from a screen-space fit was too high
// and left SPACEX visible below the wordmark; this band corrects it.)
const SPACEX_BAND={bottom:.18,top:.32};
function stage1LiveryLayout(radius,height,cableAngle,seam=.569){
 // User direction 2026-12-09: stretch the letters so the 4-letter LUNX
 // wordmark takes more space (it reads smaller than the old 6-letter
 // SPACEX wordmark), and raise it so the gold X clears the 4 landing-leg
 // fairings, which reach to ~lh .19 and partly hid the X. The stretch is
 // vertical only: heightFraction grows to .30 while the angular width
 // (halfAngle) stays on the .21 basis, so the artwork does not wrap
 // further around the cylinder and the halfAngle/clearance guards are
 // unchanged.
 const heightFraction=.30,widthFraction=.21,logoHeight=height*heightFraction,halfAngle=height*widthFraction*(LUNX_PAINT.bounds.width/LUNX_PAINT.bounds.height)/(2*radius);
 /* deep-local-106: NaN cableAngle returned a layout with axis
  * NaN (cos/sin NaN in the caller); Infinity seam reported
  * seamHeight Infinity. Non-finite seam reads as the default. */
 if(!Number.isFinite(halfAngle)||!Number.isFinite(radius)||!Number.isFinite(height)||
    !Number.isFinite(cableAngle)||radius<=0||height<=0||halfAngle>1.13)return null;
 if(!Number.isFinite(seam))seam=.569;
 const offset=1.37,axis=cableAngle+offset;
 // Raised above the original SPACEX band: the wordmark rect is now
 // lh .23-.53 (centre .38), so the gold X (bottom of the artwork) sits at
 // lh ~.23, clear of the leg fairings. The seam is still measured and
 // reported (seamHeight) but does not centre the mark.
 const centerHeight=.38;
 return {logoHeight,heightFraction,halfAngle,offset,axis,centerHeight,seamHeight:seam,gapClearanceMeters:logoHeight*(LUNX_PAINT.gap.bottom-LUNX_PAINT.gap.top)/(2*LUNX_PAINT.bounds.height),clearanceRadians:Math.min(offset,Math.PI-offset)-halfAngle};
}
function stage1LiveryTexture(T){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2896;
 const ctx=canvas.getContext('2d'),b=LUNX_PAINT.bounds;ctx.scale(canvas.width/b.width,canvas.height/b.height);ctx.translate(-b.x,-b.y);
 // Smooth curved edges of U and the long sweep of X with the measured
 // alpha-contour landmarks. Straight diagonal stencil cuts stay sharp.
 const paths=[
 ['M337 99 H294 V288 L337 245 Z','M306 299 H440 L461 259 H346 Z',
 'M294 444 V546 C294 579 318 600 355 600 L387 567 H354 C340 567 333 559 333 547 V444 Z',
 'M461 444 H422 V546 Q422 555 415 562 L377 601 H401 C437 601 461 580 461 547 Z',
 'M295 743 V757 L422 898 H460 V743 H423 V843 L333 744 Z',
 'M295 782 V898 H332 V823 Z'],
 ['M655 1010 C575 1001 492 1037 410 1086 C347 1130 299 1194 256 1244 H317 C373 1173 422 1118 482 1074 C540 1037 600 1015 655 1010 Z',
 'M256 1043 L333 1134 L367 1102 L317 1043 Z','M383 1185 L432 1244 H493 L414 1151 Z']
 ];
 for(const [i,color] of [[0,LUNX_PAINT.blackColor],[1,LUNX_PAINT.goldColor]]){
  ctx.fillStyle=color;for(const path of paths[i])ctx.fill(new Path2D(path));
 }
 const tex=new T.CanvasTexture(canvas);tex.name='LUNX uppercase split-stroke reference stage 1 paint';tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=8;return tex;
}
/* Real Falcon 9 photo skin for the V60 first stage — DISABLED (user
   correction 2026-12-09): the V60 Falcon is built entirely in 3D and its
   first-stage livery is the user's own LUNX paint (vertical black L-U-N-X
   + gold X, remote 20a211b) — no photo wrap is needed. The photo file
   (assets/tex/falcon_s1.jpg: sooty booster, grid-fin band, US flag) stays
   on disk for reference only; with STAGE1_PHOTO_ENABLED=false the photo is
   never loaded, lunxPhotoOn stays 0, and the LUNX paint renders. The photo
   is sampled with the same cylindrical projection as the paint (full 360
   deg, full height), so if it is ever re-enabled it wraps the skin
   correctly regardless of the authored UVs. */
const STAGE1_PHOTO='assets/tex/falcon_s1.jpg';
const STAGE1_PHOTO_ENABLED=false; // photo overlay OFF — LUNX paint is the livery (user correction 2026-12-09)
let stage1PhotoTex=null,stage1PhotoFailed=false,stage1PhotoLoading=false;
const stage1PhotoTargets=[]; // {uniforms} (WebGL) or {photoTex,photoOn} (WebGPU) per skin material
/* deep-local-104: every onBeforeCompile (recompile, context
 * restore) and every native re-apply pushed a new retained
 * entry, so stale shader uniforms/textures accumulated for the
 * session and stage1PhotoUniforms() scanned them all. One entry
 * per skin mesh, replaced in place on re-register; first-compile
 * order/count bit-identical. */
const stage1PhotoTargetByMesh=new WeakMap();
function registerStage1PhotoTarget(mesh,entry){
 const prev=stage1PhotoTargetByMesh.get(mesh);
 if(prev){for(const k of Object.keys(prev))delete prev[k];Object.assign(prev,entry);return prev;}
 stage1PhotoTargetByMesh.set(mesh,entry);stage1PhotoTargets.push(entry);return entry;
}
function loadStage1Photo(T){
 if(!STAGE1_PHOTO_ENABLED)return; // overlay off: never load the photo, lunxPhotoOn stays 0
 if(stage1PhotoTex||stage1PhotoFailed||stage1PhotoLoading||typeof document==='undefined'||!T.TextureLoader)return;
 stage1PhotoLoading=true;
 new T.TextureLoader().load(STAGE1_PHOTO,function(tex){
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  tex.wrapS=T.ClampToEdgeWrapping;tex.wrapT=T.ClampToEdgeWrapping;
  stage1PhotoTex=tex;stage1PhotoLoading=false;
  for(const t of stage1PhotoTargets){
   if(t.uniforms){t.uniforms.lunxPhoto.value=tex;t.uniforms.lunxPhotoOn.value=1;}
   if(t.photoTex){t.photoTex.value=tex;t.photoOn.value=1;}
  }
 },undefined,function(){stage1PhotoFailed=true;stage1PhotoLoading=false;console.warn('V60 stage-1 photo skin failed to load ('+STAGE1_PHOTO+') — keeping LUNX paint');});
}
function stage1PhotoState(){return {url:STAGE1_PHOTO,enabled:STAGE1_PHOTO_ENABLED,loaded:!!stage1PhotoTex,pending:STAGE1_PHOTO_ENABLED&&!stage1PhotoTex&&!stage1PhotoFailed,failed:stage1PhotoFailed};}
// Read-only diagnostic for live verification: the current lunxPhotoOn value
// on every registered stage-1 skin material (0 = photo overlay off, LUNX
// paint renders; 1 = photo wrap active). Empty until the skins compile.
function stage1PhotoUniforms(){
 return stage1PhotoTargets.map(function(t){
  if(t.uniforms){return {kind:'webgl',lunxPhotoOn:t.uniforms.lunxPhotoOn?t.uniforms.lunxPhotoOn.value:null};}
  if(t.photoOn){return {kind:'webgpu',lunxPhotoOn:t.photoOn.value};}
  return {kind:'unknown',lunxPhotoOn:null};
 });
}
function stage1Livery(T,booster){
 const skins=[],tunnels=[],bands=[],report={applied:0,source:'reference contours on original V60 skin',originalGeometryPreserved:true,cableTunnelPreserved:true,stage1Photo:stage1PhotoState()};
 updateWorldMatrix98(booster,true,true);const inv=booster.matrixWorld.clone().invert(),box=new T.Box3(),p=new T.Vector3();
 walk98(booster,o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position)return;
  if(/^Falcon_stage_one_primary_cable_tunnel/i.test(o.name))tunnels.push(o);
  if(/V38[ _]+decorative[ _]+sectional[ _]+band/i.test(o.name))bands.push(o);
  if(isStage1PaintSkin(o.name)&&o.material?.isMeshStandardMaterial&&!Array.isArray(o.material)){
   const matrix=inv.clone().multiply(o.matrixWorld),positions=o.geometry.attributes.position;
   for(let i=0;i<positions.count;i++)box.expandByPoint(p.fromBufferAttribute(positions,i).applyMatrix4(matrix));
   skins.push({o,matrix});
  }
 });
 if(!skins.length||!tunnels.length||box.isEmpty())return {...report,reason:'Named V60 skin or cable tunnel missing'};
 const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),radius=(size.x+size.z)*.25;
 // Determine the cable meridian from the actual hardware, including meshes
 // containing opposite-side pieces. The second harmonic is pi-periodic.
 let sx=0,sy=0,count=0;
 for(const tunnel of tunnels){
  const matrix=inv.clone().multiply(tunnel.matrixWorld),pos=tunnel.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).applyMatrix4(matrix).sub(center);
   if(Math.hypot(p.x,p.z)<radius*.7)continue;
   const a=Math.atan2(p.z,p.x);sx+=Math.cos(2*a);sy+=Math.sin(2*a);count++;
  }
 }
 if(!count||Math.hypot(sx,sy)/count<.15)return {...report,reason:'Cable meridian ambiguous'};
 const seamCandidates=[];
 for(const band of bands){
  if(!band.geometry.boundingBox)band.geometry.computeBoundingBox();
  const q=band.geometry.boundingBox.getCenter(new T.Vector3()).applyMatrix4(inv.clone().multiply(band.matrixWorld));
  const h=(q.y-box.min.y)/size.y;if(h>.45&&h<.68)seamCandidates.push(h);
 }
 const seam=seamCandidates.length?seamCandidates.reduce((a,b)=>a+b,0)/seamCandidates.length:.569;
 const cableAngle=Math.atan2(sy,sx)*.5,layout=stage1LiveryLayout(radius,size.y,cableAngle,seam);
 if(!layout||layout.clearanceRadians<.15)return {...report,reason:'Insufficient clear shell width'};
 const axis=new T.Vector2(Math.cos(layout.axis),Math.sin(layout.axis)),cable=new T.Vector2(Math.cos(cableAngle),Math.sin(cableAngle));
 const tangent=new T.Vector2(-axis.y,axis.x),origin=new T.Vector2(center.x,center.z);
 loadStage1Photo(T);
 const tex=stage1LiveryTexture(T),S=root.UniverseGPU?.tsl;
 const native=!!root.UniverseGPU?.renderer;
 const basePaint=new T.Color(0xd4d4cf);
 for(const {o,matrix} of skins){
  let m=o.material;const nMatrix=new T.Matrix3().getNormalMatrix(matrix);
  if(native){
   if(!S||!T.MeshStandardNodeMaterial)continue;
   // Native WebGPU counterpart of the same projection, preserving all
   // standard PBR channels instead of depending on onBeforeCompile.
   const NodeClass=m.isMeshPhysicalMaterial&&T.MeshPhysicalNodeMaterial?T.MeshPhysicalNodeMaterial:T.MeshStandardNodeMaterial;
   const node=new NodeClass();
   for(const key of ['name','color','map','normalMap','normalScale','normalMapType','roughness','roughnessMap','metalness','metalnessMap','aoMap','aoMapIntensity','lightMap','lightMapIntensity','envMap','envMapIntensity','emissive','emissiveMap','emissiveIntensity','vertexColors','side','shadowSide','opacity','transparent','alphaTest','depthTest','depthWrite','fog','flatShading','clearcoat','clearcoatMap','clearcoatRoughness','clearcoatRoughnessMap','clearcoatNormalMap','clearcoatNormalScale','ior','specularIntensity','specularIntensityMap','specularColor','specularColorMap','sheen','sheenColor','sheenRoughness','transmission','thickness','attenuationColor','attenuationDistance']){
    if(key in m&&key in node){const v=m[key];node[key]=v&&(v.isColor||v.isVector2||v.isVector3)?v.clone():v;}
   }
   const q=S.uniform(matrix).mul(S.vec4(S.positionLocal,1)).xyz;
   const r=q.xz.sub(S.uniform(origin)),d=r.div(S.max(S.length(r),.0001));
   const n=S.normalize(S.uniform(nMatrix).mul(S.normalLocal));
   const outer=S.smoothstep(.2,.65,S.dot(n.xz,d)).mul(S.smoothstep(radius*.86,radius*.94,S.length(r)));
   const h=q.y.sub(box.min.y).div(size.y);
   const rgb=S.materialColor.rgb;
   const blue=S.smoothstep(.018,.11,rgb.b.sub(rgb.r)).mul(S.smoothstep(.008,.06,rgb.b.sub(rgb.g)));
   const oldBand=S.smoothstep(.055,.085,h).mul(S.float(1).sub(S.smoothstep(.34,.38,h)));
   const oldX=S.smoothstep(.055,.08,h).mul(S.float(1).sub(S.smoothstep(.18,.21,h))).mul(S.smoothstep(.56,.70,S.abs(S.dot(d,S.uniform(cable))))).mul(S.float(1).sub(S.smoothstep(.32,.52,S.dot(rgb,S.vec3(.2126,.7152,.0722)))));
   // Original SPACEX lettering: dark text on the LUNX axis meridian in the
   // lower body (SPACEX_BAND, lh 0.18-0.32). Cleaned to base white so the
   // single LUNX wordmark — now centred on this band — is the only
   // lettering. NO darkness gate: the SPACEX albedo is a medium
   // blue-grey, so a luminance gate only lightens it and leaves faint
   // ghost letters behind the LUNX wordmark (seen in the 4K proof).
   // Cleaning everything in the band to white is safe — the band is
   // white body plus SPACEX, and the LUNX artwork is drawn on top of
   // the cleaned skin afterwards. The band is widened past the measured
   // text (lh 0.08-0.38) so no SPACEX tip survives below the wordmark.
   const spacex=S.smoothstep(.08,.10,h).mul(S.float(1).sub(S.smoothstep(.36,.38,h))).mul(S.smoothstep(.60,.75,S.dot(d,S.uniform(axis))));
   const cleaned=S.mix(rgb,S.uniform(basePaint),S.max(S.max(blue.mul(oldBand),oldX),spacex).mul(outer));
   const facing=S.dot(d,S.uniform(axis)),delta=S.asin(S.clamp(S.dot(d,S.uniform(tangent)).mul(S.sign(facing)),-1,1));
   const u=S.float(.5).sub(delta.div(2*layout.halfAngle)),v=h.sub(layout.centerHeight).div(layout.heightFraction).add(.5);
   const mask=S.step(0,u).mul(S.step(u,1)).mul(S.step(0,v)).mul(S.step(v,1)).mul(outer);
   const art=S.texture(tex,S.vec2(S.clamp(u,0,1),S.clamp(v,0,1)));
   const photoTexUniform=S.uniform(stage1PhotoTex||tex),photoOnUniform=S.uniform(stage1PhotoTex?1:0);
   registerStage1PhotoTarget(o,{photoTex:photoTexUniform,photoOn:photoOnUniform});
   const pAxisAng=S.atan2(S.uniform(axis).y,S.uniform(axis).x);
   const pAng=S.atan2(d.y,d.x);
   const pu=S.fract(pAxisAng.sub(pAng).div(6.283185307179586).add(.45));
   const photoCol=S.texture(photoTexUniform,S.vec2(pu,h));
   node.colorNode=S.vec4(S.mix(S.mix(cleaned,art.rgb,art.a.mul(mask)),photoCol.rgb,photoOnUniform.mul(outer)),1);node.userData={...m.userData};node.needsUpdate=true;o.material=node;
  }else{
   // The existing finish callback remains active, including fine
   // weathering and original normal/roughness maps.
   const old=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);
   m.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    Object.assign(shader.uniforms,{
     lunxMatrix:{value:matrix},lunxNormalMatrix:{value:nMatrix},lunxOrigin:{value:origin},
     lunxAxis:{value:axis},lunxTangent:{value:tangent},lunxCable:{value:cable},
     lunxY:{value:box.min.y},lunxHeight:{value:size.y},lunxRadius:{value:radius},
     lunxHalf:{value:layout.halfAngle},lunxCenterH:{value:layout.centerHeight},lunxHeightFrac:{value:layout.heightFraction},lunxPaint:{value:basePaint},lunxArtwork:{value:tex},
     lunxPhoto:{value:stage1PhotoTex},lunxPhotoOn:{value:stage1PhotoTex?1:0}
    });
    m.userData.lunxUniforms=shader.uniforms;registerStage1PhotoTarget(o,{uniforms:shader.uniforms});
    shader.vertexShader='varying vec3 lunxPosition;\nvarying vec3 lunxNormal;\nuniform mat4 lunxMatrix;\nuniform mat3 lunxNormalMatrix;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlunxPosition=(lunxMatrix*vec4(position,1.0)).xyz;\nlunxNormal=lunxNormalMatrix*normal;');
    shader.fragmentShader='varying vec3 lunxPosition;\nvarying vec3 lunxNormal;\nuniform vec2 lunxOrigin,lunxAxis,lunxTangent,lunxCable;\nuniform float lunxY,lunxHeight,lunxRadius,lunxHalf,lunxCenterH,lunxHeightFrac;\nuniform vec3 lunxPaint;\nuniform sampler2D lunxArtwork;\nuniform sampler2D lunxPhoto;\nuniform float lunxPhotoOn;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+
     'vec2 lr=lunxPosition.xz-lunxOrigin; vec2 ld=lr/max(length(lr),0.0001); float lh=(lunxPosition.y-lunxY)/lunxHeight; float lo=smoothstep(0.2,0.65,dot(normalize(lunxNormal).xz,ld))*smoothstep(lunxRadius*0.86,lunxRadius*0.94,length(lr));'+
     'vec3 lc=diffuseColor.rgb; float lb=smoothstep(0.018,0.11,lc.b-lc.r)*smoothstep(0.008,0.06,lc.b-lc.g); float lband=smoothstep(0.055,0.085,lh)*(1.0-smoothstep(0.34,0.38,lh));'+
     'float lx=smoothstep(0.055,0.08,lh)*(1.0-smoothstep(0.18,0.21,lh))*smoothstep(0.56,0.70,abs(dot(ld,lunxCable)))*(1.0-smoothstep(0.32,0.52,dot(lc,vec3(0.2126,0.7152,0.0722))));'+
     'float lsp=smoothstep(0.08,0.10,lh)*(1.0-smoothstep(0.36,0.38,lh))*smoothstep(0.60,0.75,dot(ld,lunxAxis));'+
     'diffuseColor.rgb=mix(lc,lunxPaint,max(max(lb*lband,lx),lsp)*lo); float lf=dot(ld,lunxAxis); float ldelta=asin(clamp(dot(ld,lunxTangent)*sign(lf),-1.0,1.0));'+
     'vec2 luv=vec2(0.5-ldelta/(2.0*lunxHalf),(lh-lunxCenterH)/lunxHeightFrac+0.5); float lm=step(0.0,luv.x)*step(luv.x,1.0)*step(0.0,luv.y)*step(luv.y,1.0)*lo; vec4 la=texture2D(lunxArtwork,clamp(luv,0.0,1.0)); diffuseColor.rgb=mix(diffuseColor.rgb,la.rgb,la.a*lm);'+
     'vec2 lpuv=vec2(fract((atan(lunxAxis.y,lunxAxis.x)-atan(ld.y,ld.x))/6.283185307179586+0.45),lh); vec4 lp=texture2D(lunxPhoto,lpuv); diffuseColor.rgb=mix(diffuseColor.rgb,lp.rgb,lunxPhotoOn*lo);\n');
   };
   m.customProgramCacheKey=()=>key()+'-lunx-stage1-photo-1';m.needsUpdate=true;
  }
  o.userData.lunxStage1Paint=true;report.applied++;
 }
 if(!report.applied){tex.dispose();return {...report,reason:'Renderer cannot apply paint'};}
 return {...report,renderer:native?'webgpu':'webgl',shells:skins.length,cableMeshes:tunnels.length,radius,layout,skinCenter:center.toArray(),skinMinY:box.min.y,skinHeight:size.y,measuredSeamMeshes:seamCandidates.length,faces:2,originalAlbedoRetainedOutsideMarkings:true};
}

// Shared optical finish, independent of camera or flight mode.
// Retain all authored tint, alpha, transmission, thickness and map data.
// Dielectric Fresnel is evaluated by the renderer, not painted onto glass.
function authoredDragonPaint(name){return /V44\s+(?:LunX painted front shell|wraparound satin gradient)/i.test(_name106(name));} /* deep-local-106 Symbol/huge name */
function dragonPaintFinish(m){
 // Owner correction 241: his own authored gradient, exactly. The GLB
 // albedo (black nose -> gradient -> white shell, LunX lettering, painted
 // windows) is NOT transformed: no 217 black-floor lift, no 218/225 pow
 // lift, no 226 black/white binarisation. diffuseColor reaches lighting
 // exactly as authored; only scalar surface response is bounded so the
 // shell stays whole (no env wash, no normal stipple reading as cracks).
 m.metalness=0;m.metalnessMap=null;m.roughness=.72;m.roughnessMap=null;m.envMapIntensity=.22; /*242 readable whole shell in orbit light, still no env wash*/
 if(m.normalMap)m.normalScale?.setScalar(.02); /*242 stipple read as cracked panels post-separation*/
 if('clearcoat'in m)m.clearcoat=0;if('clearcoatRoughness'in m)m.clearcoatRoughness=.5;
 if('specularIntensity'in m)m.specularIntensity=.35; /*226*/
 return m;
}
function dragonGlassFinish(m){
 m.metalness=0;m.metalnessMap=null;
 m.roughness=Math.max(.15,Math.min(.28,Number.isFinite(m.roughness)?m.roughness:.18));
 m.envMapIntensity=.95; /*root270 exterior tint reflects sky/Earth; .50 still black hole in orbit crop*/
 if(m.transparent)m.opacity=Math.max(Number.isFinite(m.opacity)?m.opacity:0,.86); /*root270 pane tint carries exterior read; FrontSide keeps interior view clear*/
 if(m.normalMap)m.normalScale?.setScalar(.03); /*226 no cracked stipple on panes*/
 if('ior'in m)m.ior=Math.max(1.40,Math.min(1.60,Number.isFinite(m.ior)?m.ior:1.46));
 if('clearcoat'in m)m.clearcoat=0;
 if('specularIntensity'in m)m.specularIntensity=.6; /*226*/
 return m;
}

/* root272 shell/hatch/window alignment: inventory (root271) proved the
 * authored V34 cabin window+hatch assembly sits on the opposite side of
 * the capsule axis from the shell/side-hatch cutout the camera sees
 * (pane centres z=-35.06 vs capsule axis z=-34, camera/front z>-34;
 * shell opening showed seats, no pane). Material values cannot fix a
 * pane that is behind the shell. Rotate the whole authored assembly
 * (surround/inlay/seal/glass/fasteners + hatch trim/light ring) 180
 * degrees about the capsule axis derived from the exterior section
 * frame, so glazing seats flush in the shell cutout. Geometry,
 * materials and the owner gradient are untouched; guard makes it
 * idempotent across apply() calls and clones. */
function alignShellHatchWindow272(T,upper,section){
 if(!T||!upper||!section?.frame||!section?.center)return {aligned:0,reason:'no-section'};
 updateWorldMatrix98(upper,true,true);
 const axisPoint=section.center.clone().applyMatrix4(section.frame);
 const axisDir=new T.Vector3(0,1,0).transformDirection(section.frame).normalize();
 const rot=new T.Matrix4().makeRotationAxis(axisDir,Math.PI);
 const toAxis=new T.Matrix4().makeTranslation(-axisPoint.x,-axisPoint.y,-axisPoint.z);
 const fromAxis=new T.Matrix4().makeTranslation(axisPoint.x,axisPoint.y,axisPoint.z);
 const world=fromAxis.multiply(rot).multiply(toAxis);
 let aligned=0;const names=[];
 walk98(upper,o=>{
  if(!o.isMesh||!/^V34_(?:Window_|window_|hatch_)/.test(o.name||''))return;
  if(o.userData?.shellHatchWindowAligned272)return;
  const parentWorld=o.parent?o.parent.matrixWorld.clone():new T.Matrix4();
  const local=parentWorld.invert().multiply(world).multiply(o.matrixWorld);
  local.decompose(o.position,o.quaternion,o.scale);
  o.userData.shellHatchWindowAligned272=true;
  o.updateMatrix();o.updateMatrixWorld(true);
  aligned++;if(names.length<8)names.push(o.name);
 });
 return {aligned,names,axisPoint:axisPoint.toArray(),axisDir:axisDir.toArray()};
}


/* root272 shell cutout: after alignment the pane centres project onto
 * solid gradient shell (pad ray grid: pane first hit px620-640/py390,
 * pixels there are shell) — the authored shell has painted windows, no
 * cutout. Discard shell/lining fragments inside the pane ellipse in
 * section frame so the real glazing/surround seats in the shell.
 * Ellipse is smaller than the surround, so the frame covers the edge;
 * gradient elsewhere untouched. */
function shellWindowCut272(T,m,matrix,centers){
 if(!m||!matrix||!centers?.length||m.userData?.shellWindowCut272)return false;
 m.userData={...(m.userData||{}),shellWindowCut272:true};
 const old=m.onBeforeCompile;
 m.onBeforeCompile=function(shader,renderer){
  if(old)old.call(this,shader,renderer);
  shader.uniforms.winCutMatrix272={value:matrix};
  shader.uniforms.winCutCenters272={value:[centers[0],centers[1]||centers[0]]};
  shader.vertexShader='varying vec3 vWinCut272;\nuniform mat4 winCutMatrix272;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWinCut272=(winCutMatrix272*vec4(position,1.0)).xyz;');
  shader.fragmentShader='varying vec3 vWinCut272;\nuniform vec3 winCutCenters272[2];\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfor(int i=0;i<2;i++){vec3 d=vWinCut272-winCutCenters272[i];float e=(d.x*d.x)/0.16+(d.y*d.y)/0.1024;if(e<1.0&&d.z>-0.35)discard;}');
 };
 m.customProgramCacheKey=()=>'shell-window-cut272';
 m.needsUpdate=true;return true;
}

/* root273 closed side-hatch panel: ray grid at pad proved the black
 * hatch recess (px~635-685,py~415-470) is painted into the authored
 * shell texture (first hit Dragon_outer_surface_A_panel_03_1, section
 * x15.0-15.8/y66.3-67.7/z>0.5); hiding cabin interior, showing V34
 * trim, or painting V36 liner red left it unchanged. Real Crew Dragon
 * flies with the side hatch closed flush. Fill that section-frame
 * rect on shell/lining with the owner gradient at that height plus a
 * dark seam, so orbit/entry show a closed hatch, not an open recess
 * with seat shapes. Gradient elsewhere untouched. */
function hatchPanel273(T,m,matrix,discardOnly=false){
 if(!m||!matrix||m.userData?.hatchPanel273)return false;
 m.userData={...(m.userData||{}),hatchPanel273:true};
 const old=m.onBeforeCompile,oldKey=m.customProgramCacheKey?m.customProgramCacheKey():'';
 m.onBeforeCompile=function(shader,renderer){
  if(old)old.call(this,shader,renderer);
  shader.uniforms.hatchMatrix273={value:matrix};
  /* root274: quad pods/bells are InstancedMesh created by Draco
   * attach after detail apply; section coords must include the
   * per-instance mount or the hatch rect never matches. */
  shader.vertexShader='varying vec3 vHatch273;\nuniform mat4 hatchMatrix273;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvHatch273=(hatchMatrix273*instanceMatrix*vec4(position,1.0)).xyz;\n#else\nvHatch273=(hatchMatrix273*vec4(position,1.0)).xyz;\n#endif');
  shader.fragmentShader='varying vec3 vHatch273;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>','{vec3 hp=vHatch273;if(hp.z>0.35&&hp.x>15.02&&hp.x<15.78&&hp.y>66.22&&hp.y<67.88){float gt=clamp((hp.y-66.22)/1.66,0.0,1.0);vec3 panel=mix(vec3(0.93,0.93,0.92),vec3(0.52,0.53,0.54),gt*gt);float edge=min(min(hp.x-15.02,15.78-hp.x),min(hp.y-66.22,67.88-hp.y));if(edge<0.045)panel=vec3(0.16,0.16,0.17);'+(discardOnly?'discard;':'diffuseColor.rgb=panel;')+'}}\n#include <roughnessmap_fragment>');
 };
 m.customProgramCacheKey=()=>oldKey+'-hatch-panel273'+(discardOnly?'-discard':''); /*273 preserve prior key: constant key collided with pre-hatch compiled program, fill never executed*/
 m.needsUpdate=true;return true;
}
function windowCenters272(T,upper,section){
 const centers=[];if(!upper||!section?.inv)return centers;
 updateWorldMatrix98(upper,true,true);
 walk98(upper,o=>{
  if(!o.isMesh||!/^V34_Window_\d_clear_curved_glass$/.test(o.name||''))return;
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  const c=o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld).applyMatrix4(section.inv);
  centers.push(c);
 });
 return centers.slice(0,2);
}

function apply(T,booster,upper,stage2,options={}){
 const dragonOnly=!!options&&options.dragonOnly===true; /* deep-local-106: apply(...,null) threw */
 if(typeof document==='undefined'||!T||!T.DataTexture||!T.Box3||(!booster&&!dragonOnly)||dragonOnly&&!upper)return null;
 const full=!!(upper&&(stage2||dragonOnly));
 const prior=full&&!dragonOnly?(legacyCabin(T,booster,upper,stage2)||{}):{},section=full?dragonSection(T,upper):null;
 const report={paint:0,metal:0,cabin:prior.cabin||0,details:0,assemblies:{},preservedAlbedo:0,authoredNormal:0,materialMaps:0,inventory:[],dragonSection:section?{y:section.y,source:section.source,bounds:[section.bounds.min.toArray(),section.bounds.max.toArray()],samples:section.samples}:null};
 report.windowAlign272=full?alignShellHatchWindow272(T,upper,section):{aligned:0,reason:'not-full'};
 const winCenters272=full?windowCenters272(T,upper,section):[];report.windowCenters272=winCenters272.map(c=>c.toArray());
 const textures={},candidates=[],collarMat=new T.MeshStandardMaterial({color:0x747e81,metalness:.67,roughness:.52});
 const seen=new Set(),hardware=new Map();
 function visit(o,part,root){
  if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||Array.isArray(o.material)||seen.has(o))return;
  seen.add(o);const original=o.material;if(!original.isMeshStandardMaterial)return;
  let names=[];ancestors98(o,function(p){names.push(p.name);if(p===root)return false;});const path=names.join(' / '); /* deep-local-98 */
  if(/DragonCabin_Interior|Astronaut/i.test(path)&&classify(o.name,original.name||'',path,part)!=='glass')return; /*root268 cabin-owned window pane still gets exterior glass finish*/
  const region=part==='dragon'&&/trunk/i.test(path)?'trunk':part==='stage1'&&/merlin|engine|octaweb/i.test(path)?'merlin':part==='stage2'&&/merlin|engine|nozzle|bell/i.test(path)?'vacuum':part;
  // Inner sectional liners must not compete with the visible paint shell
  // at shared boundaries. Offset only their depth; keep inspection geometry.
  if(part==='dragon'&&/section inner lining/i.test(original.name||'')){
   const m=original.clone();m.polygonOffset=true;m.polygonOffsetFactor=1;m.polygonOffsetUnits=2;m.color?.set?.(0x141618); /*226 black recess, whole not cracked*/m.map=null;m.normalMap=null;m.roughnessMap=null;m.side=0;m.roughness=.92;m.metalness=0;m.envMapIntensity=.06; /*225 recess: authored map/normal stipple + DoubleSide backface read as broken grey cards / flat disc; smooth dark composite, front faces only*/if(section&&winCenters272.length&&/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface/i.test(o.name)){shellWindowCut272(T,m,section.inv.clone().multiply(o.matrixWorld),winCenters272);hatchPanel273(T,m,section.inv.clone().multiply(o.matrixWorld));}m.needsUpdate=true;o.material=m;report.linerDepthBias=(report.linerDepthBias||0)+1;return;
  }
  if(part==='dragon'&&section&&/quad mounting saddles|dragon quad fairings|dragon bells/i.test(o.name)){
   const m=original.clone();hatchPanel273(T,m,section.inv.clone().multiply(o.matrixWorld),true);m.needsUpdate=true;o.material=m;
   report.hatchQuadDiscard273=(report.hatchQuadDiscard273||0)+1;return;} /*273 quad hardware in front of closed hatch panel: discard only inside hatch rect, shell fill behind shows*/
  const kind=classify(o.name,original.name||'',path,part);
  if(report.inventory.length<6000)report.inventory.push({name:o.name,path,region,kind,material:original.name||''});
  if(part==='dragon'&&!kind&&/graphite|silver|adapter|grab/i.test(original.name+' '+o.name)){const m=original.clone();m.color?.multiplyScalar?.(.35); /*226 black base band/hardware, not grey*/m.envMapIntensity=Math.min(m.envMapIntensity??1,.22); /*225*/m.metalness=Math.min(m.metalness??.5,.55);m.roughness=Math.max(m.roughness??.5,.45);m.needsUpdate=true;o.material=m;report.dragonHardwareCapped=(report.dragonHardwareCapped||0)+1;return;} /*218 cap env1 hardware*/
  if(!kind||original.transparent&&kind!=='glass'||original.transmission>0&&kind!=='glass')return;
  const stats=report.assemblies[region]||(report.assemblies[region]={meshes:0,classes:{},details:0});
  const preset=FINISH[kind];
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  // These finishes vary only by diffuse colour and scalar roughness.
  // Keep panel UV offsets, glass and authored paint on their own paths.
  const variable=region==='merlin'&&['engine','pipe','fastener'].includes(kind);
  const family=variable?original.uuid+':'+kind+':'+o.geometry.uuid:null;
  let h=113;
  if(variable)for(const ch of o.name)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
  const bucket=variable?family+':'+(h%92):null;
  let m=variable?hardware.get(bucket):null;
  if(m){
   if(original.map)report.preservedAlbedo++;
   if(original.normalMap)report.authoredNormal++;
   if(o.geometry.attributes.uv)report.materialMaps++;
  }else{
  m=original.clone();
  if(part==='dragon'&&authoredDragonPaint(original.name)){
   dragonPaintFinish(m);if(m.map)report.preservedAlbedo++;if(m.normalMap)report.authoredNormal++;
   report.authoredDragonPaint=(report.authoredDragonPaint||0)+1;
  }else if(kind==='glass'){
   if(part==='dragon')dragonGlassFinish(m);
   else{m.metalness=0;m.roughness=Math.max(.18,Math.min(.30,original.roughness));m.envMapIntensity=.28;if('clearcoat'in m)m.clearcoat=0;if('specularIntensity'in m)m.specularIntensity=.24;}
  }else{
   const authored=!!m.map;if(authored)report.preservedAlbedo++;else m.color.lerp(new T.Color(preset[0]),.36);
   if(o.geometry.attributes.uv){
    const maps=textures[kind]||(textures[kind]=textureSet(T,kind));
    if(!m.map)m.map=maps.map;
    if(m.normalMap)report.authoredNormal++;else{m.normalMap=maps.normalMap;m.normalScale?.setScalar(preset[4]);}
    if(!m.roughnessMap){m.roughnessMap=maps.roughnessMap;m.roughness=1;}else m.roughness=Math.max(.58,Math.min(1,original.roughness));
    report.materialMaps++;
   }else m.roughness=preset[1];
   m.metalness=kind==='solar'?Math.min(original.metalness,.24):preset[2];m.envMapIntensity=preset[3];
   if('clearcoat'in m)m.clearcoat=Math.min(m.clearcoat,kind==='solar'?.16:.06);
   const merged=section&&part==='dragon'&&/dragon_(?:outer|capsule)_surface/i.test(o.name);
   // Stronger matte response on the original black and white ceramic shell.
   // Authored paint and logo maps remain intact, while glossy metal behavior
   // from source maps is disabled on these opaque visual panels.
   if(kind==='ceramic'){
    m.roughness=.80;m.roughnessMap=null;m.metalness=0;m.metalnessMap=null;m.envMapIntensity=region==='trunk'?.20:.22; /*242 orbit-readable shell/trunk*/m.color.multiplyScalar(region==='trunk'?.90:.94); /*226 owner white shell: .56/.70 grey wash removed; blowout is rig exposure, not albedo*/
    if('clearcoat'in m)m.clearcoat=0;if('specularIntensity'in m)m.specularIntensity=.25;
    if(m.normalMap)m.normalScale?.setScalar(.03); /*242 cracked-panel stipple off*/
   }
   /* root242: no blanket black ceramic override. The authored
    * plastic shell panels (B/capsule/nose) are exterior structure
    * with their own grey albedo/map/DoubleSide; recolouring every
    * non-trunk ceramic panel black erased the shell in orbit and
    * exposed cabin/lining as a cracked capsule. Recess treatment
    * belongs only to explicit inner-lining meshes above. */
   if(kind==='hatch'){if(part==='dragon'){m.color.multiplyScalar(.18);m.map=null;m.normalMap=null;}m.envMapIntensity=.08; /*226, visual229c pale hatch-liner triangle by X -> black recess, whole black/white */m.roughness=Math.max(m.roughness,.8);if('specularIntensity'in m)m.specularIntensity=.25;} /*218 hatch surround*/
   if(kind==='tank'){m.envMapIntensity=.32;m.metalness=.025;m.metalnessMap=null;if(m.normalMap)m.normalScale?.setScalar(.06);} /*242 stage2/trunk tank whole, no stipple*/
   if(kind==='weld'){m.color.lerp(new T.Color(0x8a9291),.30);m.envMapIntensity=.34;m.roughness=Math.max(.65,m.roughness);}
   if(kind==='tank'||kind==='ceramic'||kind==='weld'){
    /*242 whole shell: no per-panel colour multiply and no per-panel
     * roughness-offset variant — adjacent panels stepped in albedo and
     * sheen at every seam and read as cracked/broken panels after
     * capsule separation (owner). One shared finish across panels;
     * authored albedo/gradient untouched. */
    if(o.geometry.attributes.uv&&!m.roughnessMap){const maps=textures[kind]||(textures[kind]=textureSet(T,kind));m.roughnessMap=maps.roughnessMap;m.roughness=1;}
   }
   if(kind==='vacuum'){m.roughness=.77;m.metalness=.32;m.envMapIntensity=.24;m.metalnessMap=null;if('clearcoat'in m)m.clearcoat=0;}
   if(kind==='engine'||kind==='pipe'||kind==='fastener'){
    const h=Array.from(o.name).reduce((v,ch)=>(Math.imul(v,31)+ch.charCodeAt(0))>>>0,113);
    m.envMapIntensity=kind==='pipe'?.42:.28;m.roughnessMap=null;m.roughness=.52+(h%23)*.012;
    m.metalnessMap=null;m.metalness=kind==='fastener'?.45:.56;
    if(!authored)m.color.lerp(new T.Color([0x8d9698,0x646b70,0x9b9185,0x777e81][h%4]),.25);
    if('clearcoat'in m)m.clearcoat=0;
   }
   shaderFinish(T,m,kind,o.geometry.boundingBox,merged?{matrix:section.inv.clone().multiply(o.matrixWorld),y:section.y,center:section.center}:null);
  }
  m.needsUpdate=true;
  if(variable){hardware.set(bucket,m);m.userData.v60Hardware=family;}
  }
  // V60 exports the nine instanced nozzle shells under this Maya mesh ID.
  // Keep their authored material class and tag visibility independently.
  const bellExterior=region==='merlin'&&/^pCube1_2918987466176_mesh(?:_\d+)?$/i.test(o.name);
  if(part==='dragon'&&section&&winCenters272.length&&/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|quad mounting saddles|dragon quad fairings|dragon bells/i.test(o.name)){report.shellWindowCuts272=(report.shellWindowCuts272||0)+(shellWindowCut272(T,m,section.inv.clone().multiply(o.matrixWorld),winCenters272)?1:0);report.hatchPanels273=(report.hatchPanels273||0)+(hatchPanel273(T,m,section.inv.clone().multiply(o.matrixWorld))?1:0);}
  o.material=m;o.userData.v60Finish={kind,region,bellExterior,authoredAlbedo:!!original.map,authoredNormal:!!original.normalMap};o.castShadow=kind!=='glass';o.receiveShadow=true;
  stats.meshes++;stats.classes[kind]=(stats.classes[kind]||0)+1;
  if(preset[2]>.3)report.metal++;else report.paint++;
  if(kind==='pipe'&&/^(?!.*(?:bend|elbow|flex|hose|cable)).*(?:pipe|tube|feedline)/i.test(o.name))candidates.push({o,stats});
 }
 if(!dragonOnly){walk98(booster,o=>visit(o,'stage1',booster));report.stage1Livery=stage1Livery(T,booster);}
 if(full){
 if(!dragonOnly)walk98(stage2,o=>visit(o,'stage2',stage2));
 walk98(upper,o=>{if(dragonOnly&&stage2){let _inStage2=false;ancestors98(o,function(p){if(p===upper)return false;if(p===stage2){_inStage2=true;return false;}});if(_inStage2)return;}visit(o,'dragon',upper);}); /* deep-local-98 */
 report.trunkTiles=dragonOnly?{created:0}:trunkTiles(T,section);
 if(report.trunkTiles.created){report.assemblies.trunk={meshes:report.trunkTiles.panels,classes:{solar:report.trunkTiles.panels},details:report.trunkTiles.created};report.details+=report.trunkTiles.created;report.paint+=report.trunkTiles.panels;}
 report.heatshield=visualShield(T,section,textures.ablator||(textures.ablator=textureSet(T,'ablator')));
 if(report.heatshield.created){const a=report.assemblies.dragon||(report.assemblies.dragon={meshes:0,classes:{},details:0});a.meshes++;a.details++;a.classes.ablator=(a.classes.ablator||0)+1;report.paint++;report.details++;report.materialMaps++;}
 }
 let collarCount=0;for(const {o,stats} of candidates){if(collarCount>=64)break;const n=collars(T,o,collarMat);collarCount+=n;report.details+=n;stats.details+=n;}report.collars=collarCount;
 /*192 bind procedural material slots for async KTX2 identity swap*/
 try{report.procedural192=(window.LunxAssets?.bindProcedural192?.(booster)||0)+(window.LunxAssets?.bindProcedural192?.(upper)||0);}catch(e){}
 return report;
}

// Shared cosmetic capsule TPS, usable without modifying the booster.
function ensureCapsuleShield(T,section){
 if(find98(section?.root,'V60_visual_heatshield_surface'))return {created:false,existing:true};
 const shield192=visualShield(T,section,textureSet(T,'ablator'));try{window.LunxAssets?.bindProcedural192?.(section?.root);}catch(e){}return shield192; /*192 bind shield procedural slots*/
}
root.UniverseVehicleDetail={apply,alignShellHatchWindow272,hatchPanel273,roughnessVariant,ROUGHNESS_VARIANTS,dragonGlassFinish,dragonPaintFinish,authoredDragonPaint,classify,FINISH,dragonSection,ensureCapsuleShield,visualDisc,inSolarRegion,shieldTileLayout,isStage1PaintSkin,stage1LiveryLayout,LUNX_PAINT,SPACEX_BAND,STAGE1_PHOTO,STAGE1_PHOTO_ENABLED,stage1PhotoState,stage1PhotoUniforms,walkStats98};
})(typeof window!=='undefined'?window:globalThis);
