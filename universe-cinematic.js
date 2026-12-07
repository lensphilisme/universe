/* High-quality image-based lighting. Preserve imported maps, UVs and
 * geometry. No pretend 4K upscaling. HDR environment is CC0 Poly Haven. */
(function(){'use strict';
async function apply(T,renderer,scene,group,L){
 if(L.cinematicReady)return;L.cinematicReady=true;
 const anis=Math.min(16,renderer.capabilities?.getMaxAnisotropy?.()||8);
 const roots=[L.lunxRoot,L.importedPad].filter(Boolean);
 for(const r of roots)r.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(m[k]){m[k].anisotropy=anis;m[k].needsUpdate=true;}if(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial){m.envMapIntensity=.85;m.needsUpdate=true;}}});
 try{
  const {RGBELoader}=await import('three/addons/loaders/RGBELoader.js');
  const hdr=await new RGBELoader().loadAsync('assets/lighting/launch-day.hdr');
  hdr.mapping=T.EquirectangularReflectionMapping;
  if(renderer.isWebGPURenderer)scene.environment=hdr;
  else{const pmrem=new T.PMREMGenerator(renderer);const map=pmrem.fromEquirectangular(hdr);scene.environment=map.texture;L.cinematicEnv=map;pmrem.dispose();}
  if(new URLSearchParams(location.search).get('realearth')!=='1'){scene.background=hdr;scene.backgroundIntensity=.8;scene.backgroundBlurriness=0;L.cinematicSky=hdr;L.lunxSky.visible=false;const disc=group.getObjectByName('Surface sun sprite');if(disc)disc.visible=false;}else if(!renderer.isWebGPURenderer)hdr.dispose();
  scene.environmentIntensity=.65;
 }catch(e){console.warn('HDR environment missing',e.message);}
 // Direct sun and soft ambient fill, only in high-quality mode.
 for(const o of group.children){if(o.isDirectionalLight)o.intensity=3.3;else if(o.isHemisphereLight)o.intensity=.42;else if(o.isAmbientLight)o.intensity=.08;}
 // Real shadow maps on a bounded launch complex. Avoid all-scene point-light shadows.
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const sun=group.children.find(o=>o.isDirectionalLight);
  if(sun){sun.castShadow=true;sun.position.copy(L.padPos).add(new T.Vector3(-90,140,80));sun.target.position.copy(L.padPos);group.add(sun.target);sun.shadow.mapSize.set(innerWidth>=1920?8192:4096,innerWidth>=1920?8192:4096);Object.assign(sun.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:1,far:400});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00005;sun.shadow.normalBias=.04;sun.shadow.radius=2;L.shadowPass={mapSize:sun.shadow.mapSize.x,bounds:80,contactGrounding:true};
   for(const r of roots)r.traverse(o=>{if(o.isMesh&&!o.material?.transparent){o.castShadow=true;o.receiveShadow=true;}});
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
window.UniverseCinematic={apply};
})();
