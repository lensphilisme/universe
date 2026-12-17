/* High-quality image-based lighting. Preserve imported maps, UVs and
 * geometry. No pretend 4K upscaling. HDR environment is CC0 Poly Haven. */
(function(){'use strict';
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
function detailNormalClone(cache,src,normalMap,anisotropy){
 const r=normalMap?normalMap.repeat:{x:1,y:1},o=normalMap?normalMap.offset:{x:0,y:0},rot=normalMap?(normalMap.rotation||0):0;
 const key=[src.uuid||'',r.x,r.y,o.x,o.y,rot,anisotropy].join('|');
 let t=cache.get(key);
 if(!t){t=src.clone();t.anisotropy=anisotropy;if(normalMap){t.repeat.copy(normalMap.repeat);t.offset.copy(normalMap.offset);t.rotation=normalMap.rotation;}t.needsUpdate=true;cache.set(key,t);}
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
function isVehicleMesh(o){for(let p=o;p;p=p.parent)if(VEHICLE_ROOT_RE.test(p.name||''))return true;return false;}
async function apply(T,renderer,scene,group,L){
 if(L.cinematicReady)return;L.cinematicReady=true;
 const {full:anis,cap:padAnis}=cappedAnisotropy(renderer);
 const roots=[L.lunxRoot,L.importedPad,L.siteGrade?.realism?.layer].filter(Boolean);
 // Vehicle meshes first, so a material shared with the pad keeps the
 // spacecraft's full anisotropy instead of the capped pad value.
 const meshes=[];for(const r of roots)r.traverse(o=>{if(o.isMesh)meshes.push(o);});
 meshes.sort((a,b)=>(isVehicleMesh(b)?1:0)-(isVehicleMesh(a)?1:0));
 const seenMaterials=new Set(),seenTextures=new Set();
 for(const o of meshes){const value=isVehicleMesh(o)?anis:padAnis;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;if(!seenMaterials.has(m)){seenMaterials.add(m);for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(m[k]&&!seenTextures.has(m[k])){seenTextures.add(m[k]);m[k].anisotropy=value;m[k].needsUpdate=true;}}if(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial){if(!o.userData.v60Finish)m.envMapIntensity=.85;m.needsUpdate=true;}}}
 try{
  const {RGBELoader}=await import('three/addons/loaders/RGBELoader.js');
  /* Polish23: HDR decode + PMREM through the bounded queue, not
   * parallel with whatever heavy job is running. */
  const hdr=await (window.UniverseRuntime?UniverseRuntime.queueTexture(()=>new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'),UniverseRuntime.BASE_TEX_PRIORITY.hires):new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'));
  hdr.mapping=T.EquirectangularReflectionMapping;
  if(renderer.isWebGPURenderer)scene.environment=hdr;
  /* Polish33: live() may already hold the PMREM of this same HDR
     (1536x2048 HalfFloat = 24 MiB); share it instead of a second. */
  else if(L.liveSiteEnv){scene.environment=L.liveSiteEnv.texture;L.cinematicEnv=L.liveSiteEnv;}
  else{const pmrem=new T.PMREMGenerator(renderer);const map=pmrem.fromEquirectangular(hdr);scene.environment=map.texture;L.cinematicEnv=map;pmrem.dispose();}
  if(new URLSearchParams(location.search).get('realearth')!=='1'){scene.background=hdr;scene.backgroundIntensity=.8;scene.backgroundBlurriness=0;L.cinematicSky=hdr;L.lunxSky.visible=false;const disc=group.getObjectByName('Surface sun sprite');if(disc)disc.visible=false;}else if(!renderer.isWebGPURenderer)hdr.dispose();
  scene.environmentIntensity=.48;
 }catch(e){console.warn('HDR environment missing',e.message);}
 // Direct sun and soft ambient fill, only in high-quality mode.
 for(const o of group.children){if(o.isDirectionalLight)o.intensity=2.65;else if(o.isHemisphereLight){o.intensity=.57;o.groundColor.set(0x77715f);}else if(o.isAmbientLight)o.intensity=.055;}
 // Real shadow maps on a bounded launch complex. Avoid all-scene point-light shadows.
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const sun=group.children.find(o=>o.isDirectionalLight);
  if(sun){sun.castShadow=true;sun.position.copy(L.padPos).add(new T.Vector3(-90,140,80));sun.target.position.copy(L.padPos).lerp(L.lzPos,.4);group.add(sun.target);sun.shadow.mapSize.set(innerWidth>=1920?8192:4096,innerWidth>=1920?8192:4096);Object.assign(sun.shadow.camera,{left:-155,right:155,top:155,bottom:-155,near:1,far:480});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00008;sun.shadow.normalBias=.035;sun.shadow.radius=3;L.shadowPass={mapSize:sun.shadow.mapSize.x,bounds:155,contactGrounding:true};
   for(const r of roots)r.traverse(o=>{if(o.isMesh&&!o.material?.transparent){o.castShadow=!o.userData.noSiteShadow;o.receiveShadow=true;}});
   group.traverse(o=>{if(o.isMesh&&/terrain|ground|tiles/i.test(o.name))o.receiveShadow=true;});
  }
 }
 // Genuine 4K photo-based microdetail for selected unbranded surfaces.
 // Keep original albedo, decals, metallic masks and geometry unchanged.
 try{
  const load=async name=>{const run=()=>new Promise((ok,bad)=>new T.TextureLoader().load('assets/lighting/detail/'+name,ok,undefined,bad));const t=await (window.UniverseRuntime?UniverseRuntime.queueTexture(run,UniverseRuntime.BASE_TEX_PRIORITY.hires):run());t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=padAnis;t.needsUpdate=true;return t;};
  /* Polish23: two 4K detail decodes sequential through the queue
   * (was Promise.all parallel, outside every gate). */
  const steel=await load('steel-normal.jpg'),concrete=await load('concrete-normal.jpg');let applied=0;const done=new Set();
  /* Share one clone per (source, repeat, offset, rotation,
     anisotropy): each clone is a separate GPU texture upload of the
     same 4096x4096 image (~85 MiB with mips), so per-material clones
     duplicated that for every matching material with an identical
     transform. Identical key => identical sampling => identical
     visual output. */
  const clones=new Map();
  for(const r of roots)r.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.uv)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||done.has(m)||!m.isMeshStandardMaterial||m.transparent||m.transmission>0)continue;done.add(m);const n=m.name||'';let src=/galvanized|architectural steel|brushed steel/i.test(n)?steel:/concrete|pad apron/i.test(n)?concrete:null;if(!src)continue;if(m.normalMap?.image?.width>=4096)continue;m.normalMap=detailNormalClone(clones,src,m.normalMap,isVehicleMesh(o)?anis:padAnis);m.normalScale.setScalar(src===steel ? .22 : .65);m.needsUpdate=true;applied++;}});
  L.cinematicDetailMaterials=applied;L.cinematicDetailTextures=clones.size;
 }catch(e){console.warn('4K detail maps unavailable',e.message);}
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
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
 const mats=Array.isArray(o.material)?o.material:[o.material];
 if(!mats.some(m=>m&&!m.transparent))return false;
 for(let p=o;p;p=p.parent){
  if(p.userData?.noSiteShadow)return false;
  if(CABIN_RE.test(p.name||'')||FOLIAGE_RE.test(p.name||''))return false;
 }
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
  root.updateWorldMatrix?.(true,true);
  root.traverse(o=>{
   if(!o.isMesh)return;record(o);
   o.castShadow=shadowCaster(o,shadowSize);
   const mats=Array.isArray(o.material)?o.material:[o.material];
   if(mats.some(m=>m&&!m.transparent))o.receiveShadow=true;
  });
 }
 st.group?.traverse(o=>{if(o.isMesh&&/terrain|ground|tiles/i.test(o.name)){record(o);o.receiveShadow=true;}});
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
 const st=L?.liveSiteLighting;if(!st)return;
 const q=window.UniverseRuntime?.effects();if(!q)return;
 const allowed=q.transmission!==false;
 const scale=allowed?(q.transmissionScale??1):1;
 if('transmissionResolutionScale' in renderer&&renderer.transmissionResolutionScale!==scale)renderer.transmissionResolutionScale=scale;
 /* Polish33 census: three retains the transmission target after the
    gate closes; remember its last allowed size so the recorder can
    keep counting it instead of reading zero. */
 if(allowed&&renderer.domElement?.width>0)L.transmissionTargetEstimate={width:renderer.domElement.width,height:renderer.domElement.height,scale};
 if(st.transmissionAllowed===allowed)return;
 st.transmissionAllowed=allowed;
 const gate=window.LunxModel?.applyTransmissionGate;
 let materials=0,changed=0;
 for(const root of [L.lunxRoot,L.importedPad]){if(!root||!gate)continue;const r=gate(root,allowed);materials+=r.materials;changed+=r.changed;}
 L.transmissionGate={materials,changed,allowed,scale};
}
// Live mode keeps the dynamic sky. Desktop PBR reflections and bounded
// shadows; phones keep the cheaper tuned Earth direct lighting.
async function live(T,renderer,scene,group,L){
 if(L.liveSiteLighting)return;
 const old={environment:scene.environment,environmentIntensity:scene.environmentIntensity,exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap?.enabled,shadowType:renderer.shadowMap?.type};
 const st=L.liveSiteLighting={old};renderer.toneMappingExposure=1.02;
 // Entry-time gate, before the small-screen return: phones and
 // degraded desktops must not pay the transmission pass either.
 reconcileTransmission(renderer,L);
 const small=globalThis.UniverseRuntime?.constrained||Math.min(screen.width,screen.height)<=820||(navigator.deviceMemory&&navigator.deviceMemory<=4); /* batch202 */
 if(small)return;
 const sun=group.children.find(o=>o.isDirectionalLight);
 if(renderer.shadowMap&&sun){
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
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=st.applied.shadows;sun.position.copy(L.padPos).add(new T.Vector3(-90,140,80));sun.target.position.copy(L.padPos).lerp(L.lzPos,.35);if(st.added)group.add(sun.target);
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
   const hdr=await (window.UniverseRuntime?UniverseRuntime.queueTexture(()=>new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'),UniverseRuntime.BASE_TEX_PRIORITY.hires):new RGBELoader().loadAsync('assets/lighting/launch-day.hdr'));hdr.mapping=T.EquirectangularReflectionMapping;
   if(renderer.isWebGPURenderer)L.liveSiteEnv={texture:hdr};
   else{const pmrem=new T.PMREMGenerator(renderer);try{L.liveSiteEnv=pmrem.fromEquirectangular(hdr);}finally{pmrem.dispose();hdr.dispose();}}
  }
  if(L.liveSiteLighting!==st){/* Exited mid-load: do not retain the env endLive already passed. */if(L.liveSiteEnv&&L.liveSiteEnv!==L.cinematicEnv){if(L.liveSiteEnv.dispose)L.liveSiteEnv.dispose();else L.liveSiteEnv.texture?.dispose?.();L.liveSiteEnv=null;}return;}
  scene.environment=L.liveSiteEnv.texture;scene.environmentIntensity=.42;
 }catch(e){console.warn('Live site reflection fallback',e.message);}
}
function updateLiveShadows(renderer,L,now,auto,moving){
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
 const wantShadows=q?q.shadows:true,wantSize=q?.shadowSize??2048;
 if(st.applied?.shadows!==wantShadows){st.sun.castShadow=wantShadows;shadow.needsUpdate=true;}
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
 const due=st.shadowCadence.sample(now,{auto,moving,tier,invalidate:delta>.1||!shadow.map});
 shadow.autoUpdate=!auto;
 if(due){shadow.needsUpdate=true;st.lastShadowLight=[p.x,p.y,p.z,target.x,target.y,target.z];}
}
function endLive(renderer,scene,L){
 const st=L?.liveSiteLighting;if(!st)return;L.liveSiteLighting=null;
 // Materials keep their gated state (next live() reconciles); the
 // renderer-wide target scale does not leak into other scenes.
 if('transmissionResolutionScale' in renderer)renderer.transmissionResolutionScale=1;
 scene.environment=st.old.environment;scene.environmentIntensity=st.old.environmentIntensity;renderer.toneMappingExposure=st.old.exposure;
 if(renderer.shadowMap){renderer.shadowMap.enabled=st.old.shadows;if(st.old.shadowType!==undefined)renderer.shadowMap.type=st.old.shadowType;}
 if(st.casters)for(const [o,orig] of st.casters){o.castShadow=orig.cast;o.receiveShadow=orig.receive;}
 if(st.sun){st.sun.position.copy(st.position);st.sun.target.position.copy(st.target);st.sun.castShadow=st.cast;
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
    where surfScene never renders. Release it; re-entry reloads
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
// A low-resolution, linear-radiance approximation of the actual target
// body's illuminated disk. No launch-site HDR or camera-fixed studio lights
// in space. Angular size and terminator follow the simulation state.
function planetRadiance(dir,sun,radiusRatio,ray,albedo,solar,out){
 const cos=dir[0]*ray[0]+dir[1]*ray[1]+dir[2]*ray[2];
 const disc=cos*cos-1+radiusRatio*radiusRatio;
 const rgb=out||[0,0,0];
 if(cos<=0||disc<=0){rgb[0]=rgb[1]=rgb[2]=0;return rgb;}
 const t=cos-Math.sqrt(disc),inv=1/radiusRatio;
 const lambert=Math.max(0,((ray[0]*t-dir[0])*sun[0]+(ray[1]*t-dir[1])*sun[1]+(ray[2]*t-dir[2])*sun[2])*inv);
 for(let k=0;k<3;k++)rgb[k]=Math.min(1,Math.max(0,albedo[k]*lambert*solar));
 return rgb;
}
const orbitalCache=new WeakMap();
function orbitalEnvironment(T,renderer,id,dir,sun,radiusRatio,solar){
 const colors={earth:[.23,.29,.37],moon:[.12,.115,.105],mars:[.22,.115,.065],mercury:[.12,.11,.10],venus:[.65,.60,.48],jupiter:[.45,.38,.30],saturn:[.46,.41,.31],uranus:[.34,.49,.52],neptune:[.24,.35,.55]};
 const albedo=colors[id];if(!albedo||!(radiusRatio>0))return null;
 radiusRatio=Math.min(.999999,radiusRatio);solar=Math.min(8,Math.max(0,solar));
 const old=orbitalCache.get(renderer),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 if(old&&old.id===id&&(dot(dir,old.dir)>.999&&dot(sun,old.sun)>.999&&Math.abs(radiusRatio-old.radiusRatio)<.008&&Math.abs(solar-old.solar)<.02||Date.now()-(old.at||0)<(globalThis.UniverseRuntime?.constrained?5000:1000)))return old.texture; /* batch195 PMREM constrained 5s */
 /* Batch31: reuse source/buffer/PMREM target. */
 const w=128,h=64,data=old?.data?.length===w*h*4?old.data:new Uint8Array(w*h*4),_rgb=[0,0,0];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const phi=((x+.5)/w-.5)*2*Math.PI,theta=(y+.5)/h*Math.PI,ray=[Math.sin(theta)*Math.cos(phi),-Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
  const rgb=planetRadiance(dir,sun,radiusRatio,ray,albedo,solar,_rgb),i=(y*w+x)*4;
  for(let k=0;k<3;k++)data[i+k]=Math.round(255*rgb[k]);data[i+3]=255;
 }
 const source=old?.source||new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType);
 if(source.image.data!==data)source.image.data=data;
 source.mapping=T.EquirectangularReflectionMapping;source.colorSpace=T.LinearSRGBColorSpace;source.minFilter=T.LinearFilter;source.magFilter=T.LinearFilter;source.needsUpdate=true;
 let target=old?.target||null,pmrem=old?.pmrem||null;
 try{
  /* batch106: generator cached per renderer */
  if(!renderer.isWebGPURenderer){pmrem=pmrem||new T.PMREMGenerator(renderer);target=pmrem.fromEquirectangular(source,target);}
 }catch(e){console.warn('Planet reflection fallback:',e.message);return old?.texture||null;}
 const texture=target?.texture||source;
 orbitalCache.set(renderer,{id,dir:[...dir],sun:[...sun],radiusRatio,solar,texture,source,target,data,pmrem,at:Date.now()});
 return texture;
}
/* Polish33 census reach: the retained orbital PMREM target lives in
   this WeakMap, invisible to the recorder census roots. */
function orbitalEnvironmentTarget(renderer){return orbitalCache.get(renderer)?.target||null;}
function tuneVehicleSampling(renderer,root){
 const anis=Math.min(16,renderer.capabilities?.getMaxAnisotropy?.()||8),seen=new Set();
 root?.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||seen.has(m))continue;seen.add(m);for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','transmissionMap','thicknessMap'])if(m[key]){m[key].anisotropy=anis;m[key].needsUpdate=true;}}});
}
window.UniverseCinematic={apply,live,updateLiveShadows,endLive,releaseLiveShadowMap,reconcileTransmission,orbitalEnvironment,orbitalEnvironmentTarget,planetRadiance,tuneVehicleSampling,shadowCaster,detailNormalClone,disposeShadowMap};
})();
