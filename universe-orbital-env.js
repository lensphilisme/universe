/* Orbital environment reflection (deep-local-78 split from
 * universe-cinematic.js): the only cinematic part Observation uses
 * (destination-body reflected radiance). The launch-site HDR/live
 * shadow/detail stack stays Simulation-only in universe-cinematic.js,
 * excluded from Observation. Publishes UniverseOrbitalEnv and merges
 * the same functions into UniverseCinematic so existing callers in
 * both worlds are unchanged; cinematic merges its site functions
 * into the same object in Simulation. */
(function(){'use strict';
// A low-resolution, linear-radiance approximation of the actual target
// body's illuminated disk. No launch-site HDR or camera-fixed studio lights
// in space. Angular size and terminator follow the simulation state.
function planetRadiance(dir,sun,radiusRatio,ray,albedo,solar,out){
 const rgb0=out||[0,0,0];
 if(!dir||!sun||!ray||!albedo||![dir[0],dir[1],dir[2],sun[0],sun[1],sun[2],ray[0],ray[1],ray[2],albedo[0],albedo[1],albedo[2],radiusRatio,solar].every(Number.isFinite)){rgb0[0]=rgb0[1]=rgb0[2]=0;return rgb0;} /* deep-local-98 NaN radiance */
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
/* deep-local-94 perf audit: the cache-hit test ran per frame with a
   fresh dot closure + up to four reduce() passes (the same two dot
   products computed twice). Compute each once, scalar, only when
   the cached body matches. Same thresholds, same summation order. */
function dot3(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];} /* deep-local-98: looped over caller array length per frame */
function orbitalEnvironment(T,renderer,id,dir,sun,radiusRatio,solar){
 const colors=orbitalEnvironment._colors||(orbitalEnvironment._colors={earth:[.23,.29,.37],moon:[.12,.115,.105],mars:[.22,.115,.065],mercury:[.12,.11,.10],venus:[.65,.60,.48],jupiter:[.45,.38,.30],saturn:[.46,.41,.31],uranus:[.34,.49,.52],neptune:[.24,.35,.55]});
 /* hasOwnProperty: inherited names ('constructor') resolved to
    Object.prototype members and produced NaN radiance. */
 const albedo=Object.prototype.hasOwnProperty.call(colors,id)?colors[id]:null;if(!albedo||!(radiusRatio>0))return null;
 /* deep-local-98: NaN dir/sun/solar never hit the cache and
    regenerated the PMREM every frame */
 if(!dir||!sun||![dir[0],dir[1],dir[2],sun[0],sun[1],sun[2]].every(Number.isFinite))return null;
 radiusRatio=Math.min(.999999,radiusRatio);solar=Number.isFinite(solar)?Math.min(8,Math.max(0,solar)):0;
 const old=orbitalCache.get(renderer);
 if(old&&old.id===id){
  const dirDot=dot3(dir,old.dir),sunDot=dot3(sun,old.sun);
  const _geomClose=dirDot>.999&&sunDot>.999&&Math.abs(radiusRatio-old.radiusRatio)<.008&&Math.abs(solar-old.solar)<.02;
  if(_geomClose||(dirDot>.99&&sunDot>.99&&Date.now()-(old.at||0)<(globalThis.UniverseRuntime?.constrained?5000:1000)))return old.texture; /* batch195 PMREM constrained 5s */
 }
 /* Batch31: reuse source/buffer/PMREM target. */
 const w=128,h=64,data=old?.data?.length===w*h*4?old.data:new Uint8Array(w*h*4),_rgb=[0,0,0],ray=[0,0,0];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const phi=((x+.5)/w-.5)*2*Math.PI,theta=(y+.5)/h*Math.PI;ray[0]=Math.sin(theta)*Math.cos(phi);ray[1]=-Math.cos(theta);ray[2]=Math.sin(theta)*Math.sin(phi);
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
 }catch(e){console.warn('Planet reflection fallback:',e.message);if(old)old.at=Date.now();return old?.texture||null;}
 const texture=target?.texture||source;
 orbitalCache.set(renderer,{id,dir:[...dir],sun:[...sun],radiusRatio,solar,texture,source,target,data,pmrem,at:Date.now()});
 return texture;
}
/* Polish33 census reach: the retained orbital PMREM target lives in
   this WeakMap, invisible to the recorder census roots. */
function orbitalEnvironmentTarget(renderer){return orbitalCache.get(renderer)?.target||null;}
const api={orbitalEnvironment,orbitalEnvironmentTarget,planetRadiance};
window.UniverseOrbitalEnv=api;
window.UniverseCinematic=Object.assign(window.UniverseCinematic||{},api);
})();
