/* High-quality image-based lighting. Preserve imported maps, UVs and
 * geometry. No pretend 4K upscaling. HDR environment is CC0 Poly Haven. */
(function(){'use strict';
async function apply(T,renderer,scene,group,L){
 if(L.cinematicReady)return;L.cinematicReady=true;
 const anis=Math.min(16,renderer.capabilities?.getMaxAnisotropy?.()||8);
 const roots=[L.lunxRoot,L.importedPad,L.siteGrade?.realism?.layer].filter(Boolean);
 for(const r of roots)r.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(m[k]){m[k].anisotropy=anis;m[k].needsUpdate=true;}if(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial){if(!o.userData.v60Finish)m.envMapIntensity=.85;m.needsUpdate=true;}}});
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
  st.sun=sun;st.position=sun.position.clone();st.target=sun.target.position.clone();st.cast=sun.castShadow;st.added=!sun.target.parent;st.shadowAuto=sun.shadow.autoUpdate;st.shadowCadence=window.UniverseRuntime?.createShadowCadence?.();sun.shadow.needsUpdate=true;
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
function updateLiveShadows(renderer,L,now,auto,moving){
 const st=L?.liveSiteLighting,shadow=st?.sun?.shadow;
 if(!shadow||!st.shadowCadence||renderer.isWebGPURenderer||!renderer.shadowMap?.enabled)return;
 // The light direction changes with the real sky. Refresh immediately
 // on a meaningful change, then use the cadence for animated casters.
 const p=st.sun.position,target=st.sun.target.position;
 const delta=st.lastShadowLight?Math.hypot(p.x-st.lastShadowLight[0],p.y-st.lastShadowLight[1],p.z-st.lastShadowLight[2],target.x-st.lastShadowLight[3],target.y-st.lastShadowLight[4],target.z-st.lastShadowLight[5]):Infinity;
 const tier=window.UniverseRuntime?.quality()?.name||'balanced';
 const due=st.shadowCadence.sample(now,{auto,moving,tier,invalidate:delta>.1||!shadow.map});
 shadow.autoUpdate=!auto;
 if(due){shadow.needsUpdate=true;st.lastShadowLight=[p.x,p.y,p.z,target.x,target.y,target.z];}
}
function endLive(renderer,scene,L){
 const st=L?.liveSiteLighting;if(!st)return;L.liveSiteLighting=null;
 scene.environment=st.old.environment;scene.environmentIntensity=st.old.environmentIntensity;renderer.toneMappingExposure=st.old.exposure;
 if(renderer.shadowMap)renderer.shadowMap.enabled=st.old.shadows;
 if(st.sun){st.sun.position.copy(st.position);st.sun.target.position.copy(st.target);st.sun.castShadow=st.cast;if(st.sun.shadow){st.sun.shadow.autoUpdate=st.shadowAuto;st.sun.shadow.needsUpdate=true;}if(st.added)st.sun.target.removeFromParent();}
}
// A low-resolution, linear-radiance approximation of the actual target
// body's illuminated disk. No launch-site HDR or camera-fixed studio lights
// in space. Angular size and terminator follow the simulation state.
function planetRadiance(dir,sun,radiusRatio,ray,albedo,solar){
 const cos=dir[0]*ray[0]+dir[1]*ray[1]+dir[2]*ray[2];
 const disc=cos*cos-1+radiusRatio*radiusRatio;
 if(cos<=0||disc<=0)return [0,0,0];
 const t=cos-Math.sqrt(disc);
 const n=ray.map((v,i)=>(v*t-dir[i])/radiusRatio);
 const lambert=Math.max(0,n.reduce((v,x,i)=>v+x*sun[i],0));
 return albedo.map(x=>Math.min(1,Math.max(0,x*lambert*solar)));
}
const orbitalCache=new WeakMap();
function orbitalEnvironment(T,renderer,id,dir,sun,radiusRatio,solar){
 const colors={earth:[.23,.29,.37],moon:[.12,.115,.105],mars:[.22,.115,.065],mercury:[.12,.11,.10],venus:[.65,.60,.48],jupiter:[.45,.38,.30],saturn:[.46,.41,.31],uranus:[.34,.49,.52],neptune:[.24,.35,.55]};
 const albedo=colors[id];if(!albedo||!(radiusRatio>0))return null;
 radiusRatio=Math.min(.999999,radiusRatio);solar=Math.min(8,Math.max(0,solar));
 const old=orbitalCache.get(renderer),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 if(old&&old.id===id&&dot(dir,old.dir)>.999&&dot(sun,old.sun)>.999&&Math.abs(radiusRatio-old.radiusRatio)<.008&&Math.abs(solar-old.solar)<.02)return old.texture;
 const w=128,h=64,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const phi=((x+.5)/w-.5)*2*Math.PI,theta=(y+.5)/h*Math.PI,ray=[Math.sin(theta)*Math.cos(phi),-Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
  const rgb=planetRadiance(dir,sun,radiusRatio,ray,albedo,solar),i=(y*w+x)*4;
  for(let k=0;k<3;k++)data[i+k]=Math.round(255*rgb[k]);data[i+3]=255;
 }
 const source=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType);
 source.mapping=T.EquirectangularReflectionMapping;source.colorSpace=T.LinearSRGBColorSpace;source.minFilter=T.LinearFilter;source.magFilter=T.LinearFilter;source.needsUpdate=true;
 let target=null;
 try{
  if(!renderer.isWebGPURenderer){const pmrem=new T.PMREMGenerator(renderer);try{target=pmrem.fromEquirectangular(source);}finally{pmrem.dispose();}}
 }catch(e){source.dispose();console.warn('Planet reflection fallback:',e.message);return old?.texture||null;}
 const texture=target?.texture||source;
 if(old){old.target?.dispose();old.source.dispose();}
 orbitalCache.set(renderer,{id,dir:[...dir],sun:[...sun],radiusRatio,solar,texture,source,target});
 return texture;
}
function tuneVehicleSampling(renderer,root){
 const anis=Math.min(16,renderer.capabilities?.getMaxAnisotropy?.()||8),seen=new Set();
 root?.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||seen.has(m))continue;seen.add(m);for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','transmissionMap','thicknessMap'])if(m[key]){m[key].anisotropy=anis;m[key].needsUpdate=true;}}});
}
window.UniverseCinematic={apply,live,updateLiveShadows,endLive,orbitalEnvironment,planetRadiance,tuneVehicleSampling};
})();
