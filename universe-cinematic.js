/* High-quality image-based lighting. Preserve imported maps, UVs and
 * geometry. No pretend 4K upscaling. HDR environment is CC0 Poly Haven. */
(function(){'use strict';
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
// Governor anisotropy for non-spacecraft maps, read once at load/entry
// time only: changing it later would re-upload every texture. effects()
// is null under ?launchqa, so exact-QA keeps today's full 16. The flown
// spacecraft always keeps full quality.
function cappedAnisotropy(renderer){
 const max=renderer.capabilities?.getMaxAnisotropy?.()||8;
 return {full:Math.min(16,max),cap:Math.min(window.UniverseRuntime?.effects()?.anisotropy??16,max)};
}
/* One shared detail-normal clone per (source, repeat, offset,
   rotation, anisotropy) key. Pure over the cache Map so it is unit
   testable; the clone carries exactly the transform the per-material
   clone carried before sharing. */
/* deep-local-85: hoisted key/regex tables — the array and regex
 * literals were re-allocated per material/mesh in the traversals
 * below. No /g flag anywhere, so shared regexes carry no lastIndex. */
const TEXTURE_KEYS=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'];
const VEHICLE_TEXTURE_KEYS=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','transmissionMap','thicknessMap'];
const STEEL_RE=/galvanized|architectural steel|brushed steel/i;
const CONCRETE_RE=/concrete|pad apron/i;
const TERRAIN_RE=/terrain|ground|tiles/i;
/* deep-local-105 audit verdict, by design: this cache is
 * unbounded in the function contract — one clone per distinct
 * (source, repeat, offset, rotation, centre, channel,
 * anisotropy) key, each a separate ~85 MiB GPU upload. In the
 * shipped scene it is bounded by the asset, not by runtime
 * input: apply() builds a fresh local Map, walks each material
 * once (done set), only steel/concrete materials clone, a
 * retry skips materials already carrying the 4096px clone, and
 * cinematicReady latches success. No runtime path mints new
 * transforms. Capping clones would force a wrong-transform
 * texture onto later materials (visual/quality cut), and
 * capping only cache retention would not bound GPU residency
 * (materials retain their clones) — so no cap; the count is
 * exactly the distinct transforms present, censused in
 * L.cinematicDetailTextures / cinematicDetailClones. */
function detailNormalClone(cache,src,normalMap,anisotropy){
 const rx=normalMap?normalMap.repeat.x:1,ry=normalMap?normalMap.repeat.y:1,ox=normalMap?normalMap.offset.x:0,oy=normalMap?normalMap.offset.y:0,cx=normalMap?.center?normalMap.center.x:0,cy=normalMap?.center?normalMap.center.y:0,rot=normalMap?(normalMap.rotation||0):0,ch=normalMap?(normalMap.channel||0):0;
 const key=(src.uuid||'')+'|'+rx+'|'+ry+'|'+ox+'|'+oy+'|'+cx+'|'+cy+'|'+rot+'|'+ch+'|'+anisotropy;
 let t=cache.get(key);
 if(!t){t=src.clone();t.anisotropy=anisotropy;if(normalMap){t.repeat.copy(normalMap.repeat);t.offset.copy(normalMap.offset);if(t.center&&normalMap.center)t.center.copy(normalMap.center);t.rotation=normalMap.rotation;t.channel=normalMap.channel||0;}t.needsUpdate=true;cache.set(key,t);}
 return t;
}
/* Polish33: a shadow map whose light is not casting (governor off,
   mode exit, destination handoff) is invisible residency — three
   keeps the target until dispose(). Disposal is self-healing: if
   the light casts again, WebGLShadowMap reallocates at mapSize on
   the next render, so releasing never changes a visible frame. */
function disposeShadowMap(shadow){
 if(!shadow)return false;
 let freed=false;
 if(shadow.map){shadow.map.dispose();shadow.map=null;freed=true;}
 if(shadow.mapPass){shadow.mapPass.dispose();shadow.mapPass=null;freed=true;}
 if(freed)shadow.needsUpdate=true;
 return freed;
}
const VEHICLE_ROOT_RE=/V26_Booster_visual_ROOT|V26_Upper_stack_visual_ROOT/;
function isVehicleMesh(o){let found=false;ancestors98(o,function(p){if(VEHICLE_ROOT_RE.test(p.name||'')){found=true;return false;}});return found;} /* deep-local-98 */
/* deep-local-157 one scene state: cinematic environment is THE
 * scene environment for the whole flight (pad through return);
 * async completion assigns directly and the per-frame scene-state
 * drive owns environmentIntensity by altitude. Background is the
 * one scene colour, never replaced by the HDR. */
async function apply(T,renderer,scene,group,L){
 if(L.cinematicReady)return;const gen=(L._cinematicGen=(L._cinematicGen||0)+1);let hdrOk=!!L.cinematicEnv,detailOk=false;
 const {full:anis,cap:padAnis}=cappedAnisotropy(renderer);
 const roots=[L.lunxRoot,L.importedPad,L.siteGrade?.realism?.layer].filter(Boolean);
 // Vehicle meshes first, so a material shared with the pad keeps the
 // spacecraft's full anisotropy instead of the capped pad value.
 const meshes=[];for(const r of roots)walk98(r,o=>{if(o.isMesh)meshes.push(o);});
 /* deep-local-104: isVehicleMesh walks the ancestor chain; the
  * sort comparator ran it twice per comparison (O(n log n)
  * chain walks over thousands of vehicle/pad meshes at apply)
  * and both loops below re-walked per mesh. Membership once;
  * comparator values and stable order bit-identical. */
 const vehicleMeshes=new Set();for(const o of meshes)if(isVehicleMesh(o))vehicleMeshes.add(o);
 meshes.sort((a,b)=>(vehicleMeshes.has(b)?1:0)-(vehicleMeshes.has(a)?1:0));
 const seenMaterials=new Set(),seenTextures=new Set();
 const visitMaterial=(o,m,value)=>{if(!m)return;if(!seenMaterials.has(m)){seenMaterials.add(m);for(const k of TEXTURE_KEYS)if(m[k]&&!seenTextures.has(m[k])){seenTextures.add(m[k]);m[k].anisotropy=value;m[k].needsUpdate=true;}}if(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial){if(!o.userData.v60Finish)m.envMapIntensity=.85;m.needsUpdate=true;}};
 for(const o of meshes){const value=vehicleMeshes.has(o)?anis:padAnis;if(Array.isArray(o.material))for(const m of o.material)visitMaterial(o,m,value);else visitMaterial(o,o.material,value);}
 try{
  const {RGBELoader}=await import('three/addons/loaders/RGBELoader.js');
  /* Polish23: HDR decode + PMREM through the bounded queue, not
   * parallel with whatever heavy job is running. */
  const hdr=await (window.UniverseRuntime?UniverseRuntime.queueTexture(()=>new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'),UniverseRuntime.BASE_TEX_PRIORITY.hires,{disposeLate:t=>t.dispose?.()}):new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'));
  hdr.mapping=T.EquirectangularReflectionMapping;
  if(renderer.isWebGPURenderer){if(!scene.environment)scene.environment=hdr;} /* deep-local-157 environment slot claimed once */
  /* Polish33: live() may already hold the PMREM of this same HDR
     (1536x2048 HalfFloat = 24 MiB); share it instead of a second. */
  else if(L.liveSiteEnv){if(!scene.environment)scene.environment=L.liveSiteEnv.texture;L.cinematicEnv=L.liveSiteEnv;}
  else{const pmrem=new T.PMREMGenerator(renderer);const map=pmrem.fromEquirectangular(hdr);if(!scene.environment)scene.environment=map.texture;L.cinematicEnv=map;pmrem.dispose();}
  if(new URLSearchParams(location.search).get('realearth')!=='1'){L.cinematicSky=hdr;L.cinematicSkyReleased192=false;}else if(!renderer.isWebGPURenderer&&scene.environment!==hdr)hdr.dispose(); /* deep-local-157 background stays the one scene colour; HDR is environment only */
  if(gen!==L._cinematicGen){if(hdr!==L.cinematicSky)hdr.dispose?.();return;}
  scene.environmentIntensity=.48;hdrOk=true;
 }catch(e){console.warn('HDR environment missing',e.message);}
 // Direct sun and soft ambient fill, only in high-quality mode.
 {const _sky=group.userData?.sky;const _lights=_sky?[_sky.sunLight,_sky.hemiLight,_sky.ambientLight].filter(Boolean):group.children;for(const o of _lights){if(o.isDirectionalLight)o.intensity=2.65;else if(o.isHemisphereLight){o.intensity=.57;o.groundColor.set(0x77715f);}else if(o.isAmbientLight)o.intensity=.055;}} /* deep-local-157 one light rig */
 // Real shadow maps on a bounded launch complex. Avoid all-scene point-light shadows.
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap; /* root282: r186 removed PCFSoft; re-arming it after warmup recompiles the lit set under type 2 then again under PCF at shadow render */
  const sun=group.userData?.sky?.sunLight||group.children.find(o=>o.isDirectionalLight); /* deep-local-157 one sun */
  if(sun){sun.castShadow=true;sun.shadow.autoUpdate=false;sun.shadow.intensity=1;sun.shadow.needsUpdate=true; /* deep-local-157 constant shadow state, intensity carries on/off */sun.position.copy(L.padPos).add(new T.Vector3(-90,140,80));sun.target.position.copy(L.padPos).lerp(L.lzPos,.4);if(!sun.target.parent)group.add(sun.target); /* deep-local-157 rig target stays under worldRoot */sun.shadow.mapSize.set(innerWidth>=1920?8192:4096,innerWidth>=1920?8192:4096);Object.assign(sun.shadow.camera,{left:-155,right:155,top:155,bottom:-155,near:1,far:480});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00008;sun.shadow.normalBias=.035;sun.shadow.radius=3;L.shadowPass={mapSize:sun.shadow.mapSize.x,bounds:155,contactGrounding:true};
   for(const r of roots)walk98(r,o=>{if(o.isMesh){o.castShadow=shadowCaster(o,sun.shadow.mapSize.x);o.receiveShadow=true;}});
   walk98(group,o=>{if(o.isMesh&&TERRAIN_RE.test(o.name))o.receiveShadow=true;});
  }
 }
 // Genuine 4K photo-based microdetail for selected unbranded surfaces.
 // Keep original albedo, decals, metallic masks and geometry unchanged.
 try{
  const load=async name=>{/*191 detail normals KTX2 UASTC first: 4096px clones were 85.3MiB RGBA each, duplicate census 181.3MiB; same 4K image, GPU-compressed, JPG fallback*/const run=async()=>{try{const kt=await window.LunxAssets?.loadKTX2Texture?.('assets/lighting/detail/'+name.replace(/\.jpg$/,'.ktx2'));if(kt)return kt;}catch(e){}return new Promise((ok,bad)=>new T.TextureLoader().load('assets/lighting/detail/'+name,ok,undefined,bad));};const t=await (window.UniverseRuntime?UniverseRuntime.queueTexture(run,UniverseRuntime.BASE_TEX_PRIORITY.hires,{disposeLate:t=>t.dispose?.()}):run());t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=padAnis;t.needsUpdate=true;return t;};
  /* Polish23: two 4K detail decodes sequential through the queue
   * (was Promise.all parallel, outside every gate). */
  const needSteel=meshes.some(o=>o.geometry?.attributes?.uv&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.isMeshStandardMaterial&&!m.transparent&&!(m.transmission>0)&&STEEL_RE.test(m.name||'')&&!(m.normalMap?.image?.width>=4096)));
  const needConcrete=meshes.some(o=>o.geometry?.attributes?.uv&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.isMeshStandardMaterial&&!m.transparent&&!(m.transmission>0)&&CONCRETE_RE.test(m.name||'')&&!(m.normalMap?.image?.width>=4096)));
  const steel=needSteel?await load('steel-normal.jpg'):null,concrete=needConcrete?await load('concrete-normal.jpg'):null;let applied=0;const done=new Set();
  if(gen!==L._cinematicGen){steel?.dispose?.();concrete?.dispose?.();return;}
  /* Share one clone per (source, repeat, offset, rotation,
     anisotropy): each clone is a separate GPU texture upload of the
     same 4096x4096 image (~85 MiB with mips), so per-material clones
     duplicated that for every matching material with an identical
     transform. Identical key => identical sampling => identical
     visual output. */
  const clones=new Map();
  for(const r of roots)walk98(r,o=>{if(!o.isMesh||!o.geometry?.attributes?.uv)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||done.has(m)||!m.isMeshStandardMaterial||m.transparent||m.transmission>0)continue;done.add(m);const n=m.name||'';let src=STEEL_RE.test(n)?steel:CONCRETE_RE.test(n)?concrete:null;if(!src)continue;if(m.normalMap?.image?.width>=4096)continue;m.normalMap=detailNormalClone(clones,src,m.normalMap,vehicleMeshes.has(o)?anis:padAnis);m.normalScale.setScalar(src===steel ? .22 : .65);m.needsUpdate=true;applied++;}});
  L.cinematicDetailMaterials=applied;L.cinematicDetailTextures=clones.size;L.cinematicDetailClones=[...clones.values()];detailOk=true;
 }catch(e){console.warn('4K detail maps unavailable',e.message);}
 if(gen!==L._cinematicGen)return;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
 L.cinematicReady=hdrOk&&detailOk; /* failure retries on next apply, no one-shot latch */
}
// Live shadow casters: contact shadows only. The cabin interior, Merlin
// internals (v60Finish kind 'engine' only — bell/nozzle exteriors always
// keep casting), grass/leaf/canopy cards, flat ground and sub-texel
// detail cannot produce a visible shadow in a 280 m-wide map, so they
// are pruned from the shadow pass; everything else still casts and all
// opaque meshes still receive. Unknown geometry fails closed (no cast).
const CABIN_RE=/DragonCabin_Interior|Four_independent_seat_assemblies|Flight_display_console/i;
const FOLIAGE_RE=/grass|leaf|canopy/i;
const GROUND_RE=/terrain|ground|tiles|apron|pavement|asphalt|tarmac|runway|(?:^|[^a-z])road(?:[^a-z]|$)/i;
function worldRadius(o){
 const g=o.geometry;if(!g)return null;
 if(!g.boundingSphere&&g.computeBoundingSphere){try{g.computeBoundingSphere();}catch{return null;}}
 const r=g.boundingSphere?.radius;if(!Number.isFinite(r))return null;
 const e=o.matrixWorld?.elements;
 if(e&&e.length>=16)return r*Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
 const s=o.scale;return r*(s?Math.max(Math.abs(s.x??1),Math.abs(s.y??1),Math.abs(s.z??1)):1);
}
function shadowCaster(o,shadowSize=2048){
 if(!o?.isMesh)return false;
 /* deep-local-85: scalar opaque check (was [material] + some closure
    per mesh in every applyCasters traversal). */
 let opaque=false;
 if(Array.isArray(o.material)){for(const m of o.material)if(m&&!m.transparent){opaque=true;break;}}
 else opaque=!!(o.material&&!o.material.transparent);
 if(!opaque)return false;
 let _shadowBad=false;ancestors98(o,function(p){
  if(p.userData?.noSiteShadow||CABIN_RE.test(p.name||'')||FOLIAGE_RE.test(p.name||'')){_shadowBad=true;return false;}
 });if(_shadowBad)return false; /* deep-local-98 */
 const fin=o.userData?.v60Finish;
 const bell=fin?.bellExterior||fin?.kind==='bell'||/nozzle|bell/i.test(o.name||'');
 if(!bell&&fin?.kind==='engine')return false;
 if(GROUND_RE.test(o.name||''))return false;
 // One InstancedMesh spans the whole site; its per-instance geometry
 // says nothing about the shadow it casts, so it is never subpixel-pruned.
 if(o.isInstancedMesh)return true;
 const radius=worldRadius(o),texel=280/(shadowSize>0?shadowSize:2048);
 return radius!==null&&radius>=texel;
}
function applyCasters(st,shadowSize){
 const record=o=>{if(!st.casters.has(o))st.casters.set(o,{cast:o.castShadow,receive:o.receiveShadow});};
 for(const root of st.casterRoots){
  updateWorldMatrix98(root,true,true);
  walk98(root,o=>{
   if(!o.isMesh)return;record(o);
   o.castShadow=shadowCaster(o,shadowSize);
   if(Array.isArray(o.material)){for(const m of o.material)if(m&&!m.transparent){o.receiveShadow=true;break;}}
   else if(o.material&&!o.material.transparent)o.receiveShadow=true;
  });
 }
 walk98(st.group,o=>{if(o.isMesh&&TERRAIN_RE.test(o.name)){record(o);o.receiveShadow=true;}});
}
// Batch 11: governor transmission gate, reconciled per frame from
// updateLiveShadows (preset switches and auto step changes never
// re-enter live()). The traverse runs only when the allowed state
// actually flips; a flip is one material's needsUpdate (the water),
// whose two program variants three caches after first compile.
// effects() is null in exact-QA: leave authored/QA-variant state
// exactly as load set it. transmissionResolutionScale exists only on
// the WebGL renderer in vendored three r180 (the WebGPU build has no
// such control); the material gate itself applies on both backends.
// Gated off, the scale returns to 1 so no other scene inherits it.
function reconcileTransmission(renderer,L){
 /* root287 program-burst diagnostics, ?prog287=1 only (zero cost
  * otherwise): renderer is not otherwise exposed, and the pad
  * +51..60 burst (root286) needs a program cacheKey diff plus
  * gate-flip timing to attribute transmission-RT variants vs
  * detail-reveal first-use. Read-only; no render state touched. */
 if(!window.__prog287&&/[?&]prog287=1(?:&|$)/.test(location.search)){
  window.__prog287={gateLog:[],
   keys:()=>{try{return (renderer.info?.programs||[]).map(p=>p.cacheKey||String(p.id));}catch(e){return[];}},
   info:()=>{try{return {programs:renderer.info?.programs?.length??null,
    geometries:renderer.info?.memory?.geometries??null,textures:renderer.info?.memory?.textures??null,
    calls:renderer.info?.render?.calls??null,toneMapping:renderer.toneMapping??null,
    outputColorSpace:renderer.outputColorSpace??null,shadowEnabled:!!renderer.shadowMap?.enabled,
    shadowType:renderer.shadowMap?.type??null,localClipping:!!renderer.localClippingEnabled,
    transmissionResolutionScale:renderer.transmissionResolutionScale??null};}catch(e){return null;}}};
 }
 const st=L?.liveSiteLighting;if(!st)return;
 const q=window.UniverseRuntime?.effects();if(!q)return;
 const allowed=q.transmission!==false;
 /*193 native main buffer (3840x2160 stays 3840x2160); refraction
  * target capped at 1920x1080 px via UniverseRuntime.refractionScale
  * (cinematic scale 1 at 4K -> effective 0.5). Census estimate below
  * stores this effective scale, never the requested one. */
 const _dw193=renderer.domElement?.width||0,_dh193=renderer.domElement?.height||0;
 /*195b refraction on residency factor under the 193 cap; gate
  * closed defers to the 0.25 floor (a stray transmissive frame
  * allocates small; authored scale returns when gate reopens).
  * Three retains the target after close — census keeps counting
  * the last allowed size below, never reads zero. */
 const _rt195={allowed,constrained:!!window.UniverseRuntime?.constrained,weakDesktop:!!window.UniverseRuntime?.weakDesktop,widerMiB:window.__census191?.residencyWiderTotalMiBEstimate||0,cinematic:q.preset==='cinematic'};
 const scale=window.UniverseRuntime?.refractionScale195?UniverseRuntime.refractionScale195(_dw193,_dh193,q.transmissionScale??1,_rt195):(allowed?(q.transmissionScale??1):1);
 if('transmissionResolutionScale' in renderer&&renderer.transmissionResolutionScale!==scale)renderer.transmissionResolutionScale=scale;
 /* Polish33 census: three retains the transmission target after the
    gate closes; remember its last allowed size so the recorder can
    keep counting it instead of reading zero. */
 if(allowed&&renderer.domElement?.width>0){const e=L.transmissionTargetEstimate||(L.transmissionTargetEstimate={});e.width=renderer.domElement.width;e.height=renderer.domElement.height;e.scale=scale;}
 if(st.transmissionAllowed===allowed)return;
 st.transmissionAllowed=allowed;
 const gate=window.LunxModel?.applyTransmissionGate;
 let materials=0,changed=0;
 for(let ri=0;ri<2;ri++){const root=ri?L.importedPad:L.lunxRoot;if(!root||!gate)continue;const r=gate(root,allowed);materials+=r.materials;changed+=r.changed;}
 L.transmissionGate={materials,changed,allowed,scale};
 try{window.__prog287?.gateLog.push({at:Math.round(performance.now()),allowed,materials,changed,scale,
  programs:renderer.info?.programs?.length??null,preset:q.preset??null});}catch(e){}
}
// Live mode keeps the dynamic sky. Desktop PBR reflections and bounded
// shadows; phones keep the cheaper tuned Earth direct lighting.
async function live(T,renderer,scene,group,L){
 if(L.liveSiteLighting&&L.liveSiteEnv)return; /* env released at handoff: fall through to reload only */
 const _existing=L.liveSiteLighting;
 const old=_existing?_existing.old:{environment:scene.environment,environmentIntensity:scene.environmentIntensity,exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap?.enabled,shadowType:renderer.shadowMap?.type};
 const st=L.liveSiteLighting=_existing||{old};renderer.toneMappingExposure=1.02;
 // Entry-time gate, before the small-screen return: phones and
 // degraded desktops must not pay the transmission pass either.
 reconcileTransmission(renderer,L);
 const small=globalThis.UniverseRuntime?.constrained||Math.min(screen.width,screen.height)<=820||(navigator.deviceMemory&&navigator.deviceMemory<=4); /* batch202 */
 if(small)return;
 const sun=group.userData?.sky?.sunLight||group.children.find(o=>o.isDirectionalLight); /* deep-local-157 one sun */
 if(!_existing&&renderer.shadowMap&&sun){
  // Governor shadow state at entry; updateLiveShadows reconciles it
  // per frame because preset switches never re-enter live(). Casters
  // are classified even when shadows start off, so toggling the preset
  // back on needs no re-entry. renderer.shadowMap.enabled is never
  // toggled for a preset — only sun.castShadow.
  const q=window.UniverseRuntime?.effects(),size=q?.shadowSize??2048;
  st.sun=sun;st.position=sun.position.clone();st.target=sun.target.position.clone();st.cast=sun.castShadow;st.added=!sun.target.parent;st.shadowAuto=sun.shadow.autoUpdate;st.shadowCadence=window.UniverseRuntime?.createShadowCadence?.();sun.shadow.needsUpdate=true;
  st.shadowState={mapSize:[sun.shadow.mapSize.x,sun.shadow.mapSize.y],bias:sun.shadow.bias,normalBias:sun.shadow.normalBias,radius:sun.shadow.radius,camera:{left:sun.shadow.camera.left,right:sun.shadow.camera.right,top:sun.shadow.camera.top,bottom:sun.shadow.camera.bottom,near:sun.shadow.camera.near,far:sun.shadow.camera.far}};
  st.casters=new Map();st.casterRoots=[L.importedPad,L.lunxRoot,L.siteGrade?.realism?.layer].filter(Boolean);st.group=group;
  st.applied={shadows:q?q.shadows:true,size};
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap; /* root282: PCF is the only type r186 renders */
  sun.castShadow=true; /* deep-local-157 cast state constant once live, intensity carries governor */sun.shadow.intensity=st.applied.shadows?1:0;sun.shadow.needsUpdate=!!st.applied.shadows;sun.position.copy(L.padPos).add(new T.Vector3(-90,140,80));sun.target.position.copy(L.padPos).lerp(L.lzPos,.35);if(st.added&&!sun.target.parent)group.add(sun.target);
  sun.shadow.mapSize.set(size,size);Object.assign(sun.shadow.camera,{left:-140,right:140,top:140,bottom:-140,near:1,far:450});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00009;sun.shadow.normalBias=.035*2048/size;sun.shadow.radius=2;
  applyCasters(st,size);
  /* Shadows off at entry (performance/deep auto): a map retained
     from an earlier session is never sampled — release it. */
  if(!st.applied.shadows)disposeShadowMap(sun.shadow);
 }
 try{
  /* Polish33: reuse the QA cinematic PMREM of the same HDR if held. */
  if(!L.liveSiteEnv&&L.cinematicEnv)L.liveSiteEnv=L.cinematicEnv;
  if(!L.liveSiteEnv){
   const {RGBELoader}=await import('three/addons/loaders/RGBELoader.js');
   const hdr=await (window.UniverseRuntime?UniverseRuntime.queueTexture(()=>new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'),UniverseRuntime.BASE_TEX_PRIORITY.hires,{disposeLate:t=>t.dispose?.()}):new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'));hdr.mapping=T.EquirectangularReflectionMapping;
   if(renderer.isWebGPURenderer){L.liveSiteEnv={texture:hdr};L._liveEnvCreated=L.liveSiteEnv;}
   else{const pmrem=new T.PMREMGenerator(renderer);try{
     /*196 live PMREM cap: 2048x1024 HDR -> 1536x2048 cubeUV
      * HalfFloat = 24 MiB resident for roughness-blurred site
      * reflections. Box-downsample the equirect source to
      * 1024x512 before PMREM (768x1024 cubeUV = 6 MiB, -18);
      * sun/sky energy preserved by averaging, cinematic QA
      * apply() keeps the full HDR. ?envfull=1 opt-out. */
     let envSrc=hdr;
     try{
      const img=hdr.image,full=new URLSearchParams(location.search).get('envfull')==='1';
      if(!full&&img?.data&&img.width>1024&&T.DataUtils?.fromHalfFloat){
       const w=img.width>>1,h=img.height>>1,src=img.data,out=new Uint16Array(w*h*4);
       for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const o=(y*w+x)*4;
        for(let c=0;c<4;c++){
         let s=0;
         for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)
          s+=T.DataUtils.fromHalfFloat(src[(((y*2+dy)*img.width)+(x*2+dx))*4+c]);
         out[o+c]=T.DataUtils.toHalfFloat(s/4);
        }
       }
       envSrc=new T.DataTexture(out,w,h,T.RGBAFormat,T.HalfFloatType);
       envSrc.mapping=T.EquirectangularReflectionMapping;
       envSrc.colorSpace=hdr.colorSpace;envSrc.needsUpdate=true;
       L.liveEnvTier196={from:[img.width,img.height],to:[w,h]};
      }
     }catch(e){console.warn('196 env tier',e.message);envSrc=hdr;}
     L.liveSiteEnv=pmrem.fromEquirectangular(envSrc);L._liveEnvCreated=L.liveSiteEnv;
     if(envSrc!==hdr)envSrc.dispose();
    }finally{pmrem.dispose();hdr.dispose();}}
  }
  if(L.liveSiteLighting!==st){/* Exited/re-entered mid-load: dispose only the env this generation created, never a newer session's. */const mine=L._liveEnvCreated;if(mine&&mine!==L.cinematicEnv&&L.liveSiteEnv===mine){if(mine.dispose)mine.dispose();else mine.texture?.dispose?.();L.liveSiteEnv=null;}return;}
  if(!scene.environment)scene.environment=L.liveSiteEnv.texture;scene.environmentIntensity=.42; /* deep-local-157 claim once */
 }catch(e){console.warn('Live site reflection fallback',e.message);}
}
function updateLiveShadows(renderer,L,now,auto,moving){
 /* root287 pad burst root cause: an async job that binds a render
  * target and awaits between batches (geometry force-upload 197:
  * 4x4 RT bound, await setTimeout(0) per 48 geometries, restore
  * only in finally) leaks the target into the main loop — every
  * surface frame in the gap rendered the whole pad into the 4x4
  * target, compiling srgb-linear/NoToneMapping RT variants of
  * 54 drawn programs in one burst (cacheKey diff, probe287) and
  * leaving the canvas stale. The surface frame always draws to
  * canvas; shadow/transmission RTs are bound inside render()
  * itself, and every legitimate RT user here rebinds per batch
  * or restores synchronously. A target still bound at frame
  * start is leaked: drop it before the passes. */
 try{
  if(renderer.getRenderTarget&&renderer.getRenderTarget()!==null){
   renderer.setRenderTarget(null);
   window.__rtLeak287=(window.__rtLeak287||0)+1;
  }
 }catch(e){}
 // Transmission gate first: it must reconcile even when shadows are
 // absent (small screens return from live() before shadow setup).
 reconcileTransmission(renderer,L);
 const st=L?.liveSiteLighting,shadow=st?.sun?.shadow;
 if(!shadow)return;
 // Reconcile governor shadow state every frame: a preset switch (or a
 // deep auto step) never re-enters live(), so this is where shadows
 // turn off/on and where the map is resized. The map target is
 // disposed on a size change so three reallocates at the new size,
 // casters are reclassified against the new texel, and normalBias
 // scales with texel size. renderer.shadowMap.enabled stays untouched.
 const q=window.UniverseRuntime?.effects();
 const wantShadows=q?q.shadows:true;
 /*195b shadow depth target resizes on residency factor (2048
  * 32 MiB -> 1024 8 MiB under pressure, constrained/weak only). */
 const wantSize=window.UniverseRuntime?.shadowSize195?UniverseRuntime.shadowSize195(q?.shadowSize??2048,{constrained:!!window.UniverseRuntime.constrained,weakDesktop:!!window.UniverseRuntime.weakDesktop,widerMiB:window.__census191?.residencyWiderTotalMiBEstimate||0,cinematic:q?.preset==='cinematic'}):(q?.shadowSize??2048);
 if(st.applied?.shadows!==wantShadows){shadow.intensity=wantShadows?1:0;shadow.needsUpdate=!!wantShadows;}
 /* Polish33: governor shadows off (step>=8/performance) previously
    kept the 2048/1024 map resident (32/8 MiB) unsampled for the
    rest of the flight. Release on the off state; re-enable
    reallocates lazily at the first shadow render. */
 if(!wantShadows)disposeShadowMap(shadow);
 if(st.applied?.size!==wantSize){
  shadow.mapSize.set(wantSize,wantSize);
  if(shadow.map){shadow.map.dispose();shadow.map=null;}
  shadow.normalBias=.035*2048/wantSize;
  if(st.casters)applyCasters(st,wantSize);
  shadow.needsUpdate=true;
 }
 if(st.applied){st.applied.shadows=wantShadows;st.applied.size=wantSize;}else st.applied={shadows:wantShadows,size:wantSize};
 if(!wantShadows||!st.shadowCadence||renderer.isWebGPURenderer||!renderer.shadowMap?.enabled)return;
 // The light direction changes with the real sky. Refresh immediately
 // on a meaningful change, then use the cadence for animated casters.
 const p=st.sun.position,target=st.sun.target.position;
 const delta=st.lastShadowLight?Math.hypot(p.x-st.lastShadowLight[0],p.y-st.lastShadowLight[1],p.z-st.lastShadowLight[2],target.x-st.lastShadowLight[3],target.y-st.lastShadowLight[4],target.z-st.lastShadowLight[5]):Infinity;
 const tier=q?.name||'balanced';
 /* deep-local-85: per-frame call — pool the cadence options object
    (sample() destructures it synchronously, retains nothing) and
    reuse lastShadowLight instead of allocating both every frame. */
 const opts=st._cadenceOpts||(st._cadenceOpts={auto:true,moving:false,tier:'balanced',invalidate:false});
 opts.auto=auto;opts.moving=moving;opts.tier=tier;opts.invalidate=delta>.1||!shadow.map;
 const due=st.shadowCadence.sample(now,opts);
 shadow.autoUpdate=false; /* deep-local-157 dirty-only shadow refresh */
 if(due){shadow.needsUpdate=true;const last=st.lastShadowLight||(st.lastShadowLight=[0,0,0,0,0,0]);last[0]=p.x;last[1]=p.y;last[2]=p.z;last[3]=target.x;last[4]=target.y;last[5]=target.z;}
}
function endLive(renderer,scene,L){
 const st=L?.liveSiteLighting;if(!st)return;L.liveSiteLighting=null;L._cinematicGen=(L._cinematicGen||0)+1;
 // Materials keep their gated state (next live() reconciles); the
 // renderer-wide target scale does not leak into other scenes.
 if('transmissionResolutionScale' in renderer)renderer.transmissionResolutionScale=1;
 /* root251: environment slot is claim-once/monotonic (157) — endLive
  * must never clear a claimed environment back to null, or the next
  * claim recompiles every lit material in terminal count. */
 if(st.old.environment||!scene.environment){scene.environment=st.old.environment;scene.environmentIntensity=st.old.environmentIntensity;}
 renderer.toneMappingExposure=st.old.exposure;
 /* deep-local-157 shadowMap enabled/type are constant scene state, never restored/toggled */
 if(st.casters)for(const [o,orig] of st.casters){o.castShadow=orig.cast;o.receiveShadow=orig.receive;}
 if(st.sun){st.sun.position.copy(st.position);st.sun.target.position.copy(st.target);st.sun.shadow.intensity=0;
  if(st.sun.shadow){const shadow=st.sun.shadow,prior=st.shadowState;
   shadow.autoUpdate=st.shadowAuto;
   /* Polish33: always release the map on mode exit (was only when
      the restored size differed, so a same-size prior retained
      32 MiB through Observation). Re-entry reallocates lazily. */
   disposeShadowMap(shadow);
   if(prior){if(shadow.mapSize.x!==prior.mapSize[0]||shadow.mapSize.y!==prior.mapSize[1])shadow.mapSize.set(prior.mapSize[0],prior.mapSize[1]);shadow.bias=prior.bias;shadow.normalBias=prior.normalBias;shadow.radius=prior.radius;Object.assign(shadow.camera,prior.camera);shadow.camera.updateProjectionMatrix();}
   shadow.needsUpdate=true;}
  if(st.added)st.sun.target.removeFromParent();}
 /* Polish33: the live PMREM (24 MiB) was retained after exit for
    instant re-entry, resident through Observation/destination
    where the surface frame never renders. Release it; re-entry reloads
    through the polish23 queue exactly as first entry did. A
    shared QA cinematicEnv is not ours to dispose. */
 if(L.liveSiteEnv){if(L.liveSiteEnv!==L.cinematicEnv){if(L.liveSiteEnv.dispose)L.liveSiteEnv.dispose();else L.liveSiteEnv.texture?.dispose?.();}L.liveSiteEnv=null;}
}
/* Polish33 handoff release: after orbit handoff the surface scene
   stops rendering for the whole destination flight, but the pad
   shadow map (32 MiB desktop) stayed resident. Release only the
   map — castShadow/applied state untouched, so if the surface
   renders again three reallocates before sampling it. */
function releaseLiveShadowMap(L){
 const shadow=L?.liveSiteLighting?.sun?.shadow;
 return disposeShadowMap(shadow);
}
/*192 far PMREM-source release after ascent (handoff hook): the
 * retained HDR equirect source (cinematicSky) is not the scene
 * environment (157 identity kept: liveSiteEnv/cinematicEnv PMREM
 * stays whole flight) and is only read as a truthy sky flag, so
 * dispose it and keep the flag. Shadow map release stays
 * releaseLiveShadowMap/disposeShadowMap, which re-arms
 * needsUpdate — the armed rule is not weakened to suppress
 * reallocation. */
function releaseFarEnv192(L,scene){
 const sky=L?.cinematicSky;
 if(!sky||sky===scene?.environment||sky===L.liveSiteEnv?.texture||sky===L.cinematicEnv?.texture)return false;
 sky.dispose?.();L.cinematicSky=null;L.cinematicSkyReleased192=true;return true;
}
function tuneVehicleSampling(renderer,root){
 const anis=Math.min(16,renderer.capabilities?.getMaxAnisotropy?.()||8),seen=new Set();
 const visit=m=>{if(!m||seen.has(m))return;seen.add(m);for(const key of VEHICLE_TEXTURE_KEYS)if(m[key]){m[key].anisotropy=anis;m[key].needsUpdate=true;}};
 walk98(root,o=>{if(!o.isMesh)return;if(Array.isArray(o.material))for(const m of o.material)visit(m);else visit(o.material);});
}
/* deep-local-78: orbital reflection split to universe-orbital-env.js (both worlds); this site stack is Simulation-only. Merge, never overwrite the orbital keys. */
window.UniverseCinematic=Object.assign(window.UniverseCinematic||{},{apply,live,updateLiveShadows,endLive,releaseLiveShadowMap,releaseFarEnv192,reconcileTransmission,tuneVehicleSampling,shadowCaster,detailNormalClone,disposeShadowMap,walkStats98});
})();
