/* High-quality image-based lighting. Preserve imported maps, UVs and
 * geometry. No pretend 4K upscaling. HDR environment is CC0 Poly Haven. */
(function(){'use strict';
async function apply(T,renderer,scene,group,L){
 if(L.cinematicReady)return;L.cinematicReady=true;
 const anis=Math.min(16,renderer.capabilities?.getMaxAnisotropy?.()||8);
 const roots=[L.lunxRoot,L.importedPad,L.siteGrade?.realism?.layer].filter(Boolean);
 for(const r of roots)r.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(m[k]){m[k].anisotropy=anis;m[k].needsUpdate=true;}if(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial){m.envMapIntensity=.85;m.needsUpdate=true;}}});
 try{
  const {RGBELoader}=await import('three/addons/loaders/RGBELoader.js');
  const hdr=await new RGBELoader().loadAsync('assets/lighting/launch-day.hdr');
  hdr.mapping=T.EquirectangularReflectionMapping;
  if(renderer.isWebGPURenderer)scene.environment=hdr;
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
  const load=async name=>{const t=await new Promise((ok,bad)=>new T.TextureLoader().load('assets/lighting/detail/'+name,ok,undefined,bad));t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=anis;t.needsUpdate=true;return t;};
  const [steel,concrete]=await Promise.all([load('steel-normal.jpg'),load('concrete-normal.jpg')]);let applied=0;const done=new Set();
  for(const r of roots)r.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.uv)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||done.has(m)||!m.isMeshStandardMaterial||m.transparent||m.transmission>0)continue;done.add(m);const n=m.name||'';let src=/galvanized|architectural steel|brushed steel/i.test(n)?steel:/concrete|pad apron/i.test(n)?concrete:null;if(!src)continue;if(m.normalMap?.image?.width>=4096)continue;const t=src.clone();if(m.normalMap){t.repeat.copy(m.normalMap.repeat);t.offset.copy(m.normalMap.offset);t.rotation=m.normalMap.rotation;}t.needsUpdate=true;m.normalMap=t;m.normalScale.setScalar(src===steel ? .22 : .65);m.needsUpdate=true;applied++;}});
  L.cinematicDetailMaterials=applied;console.log('4K detail materials',applied);
 }catch(e){console.warn('4K detail maps unavailable',e.message);}
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
}
// Live mode keeps the dynamic sky. Desktop PBR reflections and bounded
// shadows; phones keep the cheaper tuned Earth direct lighting.
async function live(T,renderer,scene,group,L){
 if(L.liveSiteLighting)return;
 const old={environment:scene.environment,environmentIntensity:scene.environmentIntensity,exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap?.enabled};
 const st=L.liveSiteLighting={old};renderer.toneMappingExposure=1.02;
 const small=Math.min(screen.width,screen.height)<=820||(navigator.deviceMemory&&navigator.deviceMemory<=4);
 if(small)return;
 const sun=group.children.find(o=>o.isDirectionalLight);
 if(renderer.shadowMap&&sun){
  st.sun=sun;st.position=sun.position.clone();st.target=sun.target.position.clone();st.cast=sun.castShadow;st.added=!sun.target.parent;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;sun.position.copy(L.padPos).add(new T.Vector3(-90,140,80));sun.target.position.copy(L.padPos).lerp(L.lzPos,.35);if(st.added)group.add(sun.target);
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-140,right:140,top:140,bottom:-140,near:1,far:450});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00009;sun.shadow.normalBias=.035;sun.shadow.radius=2;
  for(const root of [L.importedPad,L.lunxRoot,L.siteGrade?.realism?.layer].filter(Boolean))root.traverse(o=>{if(o.isMesh&&!o.material?.transparent){o.castShadow=!o.userData.noSiteShadow;o.receiveShadow=true;}});
  group.traverse(o=>{if(o.isMesh&&/terrain|ground|tiles/i.test(o.name))o.receiveShadow=true;});
 }
 try{
  if(!L.liveSiteEnv){
   const {RGBELoader}=await import('three/addons/loaders/RGBELoader.js');
   const hdr=await new RGBELoader().loadAsync('assets/lighting/launch-day.hdr');hdr.mapping=T.EquirectangularReflectionMapping;
   if(renderer.isWebGPURenderer)L.liveSiteEnv={texture:hdr};
   else{const pmrem=new T.PMREMGenerator(renderer);try{L.liveSiteEnv=pmrem.fromEquirectangular(hdr);}finally{pmrem.dispose();hdr.dispose();}}
  }
  if(L.liveSiteLighting!==st)return;
  scene.environment=L.liveSiteEnv.texture;scene.environmentIntensity=.42;
 }catch(e){console.warn('Live site reflection fallback',e.message);}
}
function endLive(renderer,scene,L){
 const st=L?.liveSiteLighting;if(!st)return;L.liveSiteLighting=null;
 scene.environment=st.old.environment;scene.environmentIntensity=st.old.environmentIntensity;renderer.toneMappingExposure=st.old.exposure;
 if(renderer.shadowMap)renderer.shadowMap.enabled=st.old.shadows;
 if(st.sun){st.sun.position.copy(st.position);st.sun.target.position.copy(st.target);st.sun.castShadow=st.cast;if(st.added)st.sun.target.removeFromParent();}
}
window.UniverseCinematic={apply,live,endLive};
})();
