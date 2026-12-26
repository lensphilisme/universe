// Native renderer is opt-in until device QA. WebGL stays the safe default.
(async function(){
 /* deep-local-88 fail closed: a missing/unknown entry lock must load
  * NOTHING. The old fallback loaded shared app.js, i.e. both worlds'
  * code on a page that never declared which world it is — exactly
  * the Observation-in-Simulation leak class. No lock, no program. */
 const lock=window.__UNIVERSE_ENTRY_LOCK;
 if(lock!=='simulation'&&lock!=='observation'){
  const msg='Universe entry lock missing or unknown ('+String(lock)+') — refusing to load a world program. Open Universe from its entry page.';
  console.error(msg);
  document.documentElement.dataset.entryLock='invalid';
  try{window.UniverseEntryWatch?.fail(msg);}catch(e){}
  const banner=document.getElementById('err');
  if(banner){banner.style.display='block';banner.textContent=msg;}
  return;
 }
 let started=false;
 const start=()=>{if(started)return;started=true;
  /* fix239-gen fail closed, self-debug: live deep-local-239 shipped
   * simulation/observation HTML pointing at gen/* modules while the
   * release snapshot omitted gen/ entirely — every module 404'd and
   * the world app died on window.UniverseState.create with no named
   * cause. Deferred modules run before this bootstrap, so a missing
   * UniverseBuild/UniverseState here means their files failed to
   * load; name them and load nothing instead of throwing blind. */
  const missing=[];
  if(!window.UniverseBuild?.stamp)missing.push('universe-build.js (UniverseBuild)');
  if(typeof window.UniverseState?.create!=='function')missing.push('universe-state.js (UniverseState)');
  if(missing.length){
   const msg='Universe cannot start: required module(s) failed to load — '+missing.join(', ')+'. The served build is incomplete (missing gen/ files); reload will not fix it.';
   console.error(msg);
   document.documentElement.dataset.entryLock='missing-modules';
   try{window.UniverseEntryWatch?.fail(msg);}catch(e){}
   const banner=document.getElementById('err');
   if(banner){banner.style.display='block';banner.textContent=msg;}
   return;
  }
  try{window.UniverseObserver?.syncPhysics();}catch(e){} /* deep-local-72 defer-all: sync after deferred Observer */const s=document.createElement('script');s.src=(lock==='simulation'?'simulation-app.js':'observation-app.js')+(window.UniverseBuild?.stamp?'?v='+window.UniverseBuild.stamp:'');s.onerror=()=>{window.UniverseEntryWatch?.fail('The main Universe program failed to load.');}; /* deep-local-53 own app per world; deep-local-88 no app.js fallback */document.body.appendChild(s);};
 /* Polish36: 15 s bound on opt-in WebGPU; late success ignored. */
 const gpuDeadline=setTimeout(()=>{if(!started){console.warn('Native renderer initialization timed out; using original WebGL');document.documentElement.dataset.renderer='webgl-fallback';start();}},15000);
 if(new URLSearchParams(location.search).get('renderer')!=='webgpu'||!navigator.gpu){clearTimeout(gpuDeadline);start();return;}
 try{
 const T=await import('three/webgpu'),S=await import('three/tsl');
 const {OrbitControls}=await import('three/addons/controls/OrbitControls.js');
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {RaymarchingBox}=await import('three/addons/tsl/utils/Raymarching.js');
 // Match the WebGL renderer's flags in app.js (alpha:false,
 // stencil:false, powerPreference:'high-performance'). WebGPURenderer
 // defaults alpha to true, so without this the WebGPU canvas would be
 // transparent where the WebGL one is opaque. All three parameters are
 // supported by the vendored three r180 WebGPUBackend (powerPreference
 // is forwarded to requestAdapter). Fallback below is unchanged: any
 // init failure still lands in the catch and the world app builds WebGL.
 const renderer=new T.WebGPURenderer({antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'});await renderer.init();
 if(!renderer.backend.isWebGPUBackend){renderer.dispose();throw Error('Native WebGPU unavailable');}
 function shell(opts){const m=new T.MeshBasicNodeMaterial({transparent:true,blending:opts.blending,side:opts.side,depthWrite:false});const a=S.uniform(opts.uniforms.a.value),c=S.uniform(opts.uniforms.c.value);const rim=S.float(1).sub(S.abs(S.dot(S.normalView,S.positionViewDirection))).pow(2.6);m.colorNode=c;m.opacityNode=rim.mul(.9).add(.035).mul(a);m.uniforms={a,c};return m;}
 function volume(opts){const m=new T.NodeMaterial();m.transparent=true;m.depthWrite=false;m.side=T.BackSide;
 const eye=opts.uniforms.eye,glow=S.uniform(opts.uniforms.glow.value),power=S.uniform(0),tex=S.texture3D(opts.uniforms.vol.value,null,0);
 m.colorNode=S.Fn(()=>{const acc=S.vec4(0).toVar();RaymarchingBox(S.float(56),({positionRay})=>{const p=positionRay.add(.5);const d=tex.sample(p).r;const shade=tex.sample(p.add(S.vec3(.02,.045,.01)).clamp(0,1)).r;const lit=d.sub(shade).mul(2).add(.78).clamp(.32,1);const v=p.sub(glow);const hot=power.mul(S.exp(S.dot(v,v).mul(-170))).clamp(0,.8);const rgb=S.mix(S.vec3(.68,.73,.8).mul(lit),S.vec3(1,.57,.22),hot);const alpha=S.float(1).sub(S.exp(d.mul(-.48)));acc.rgb.addAssign(acc.a.oneMinus().mul(alpha).mul(rgb));acc.a.addAssign(acc.a.oneMinus().mul(alpha));S.If(acc.a.greaterThanEqual(.985),()=>S.Break());});return S.vec4(acc.rgb.div(acc.a.max(.00001)),acc.a);})();m.uniforms={eye,glow,power};return m;}
 function sky(opts){const m=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false});const sun=S.uniform(opts.uniforms.sun.value),clock=S.uniform(0),alt=S.uniform(0);const d=S.positionLocal.normalize(),y=d.y.max(0),mu=S.dot(d,sun);const ray=mu.mul(mu).add(1).mul(.75);const mie=S.float(1-.76*.76).div(S.float(1+.76*.76).sub(mu.mul(1.52)).max(.05).pow(1.5));const base=S.mix(S.vec3(.73,.84,.95),S.vec3(.12,.32,.67),y.pow(.45)).mul(ray).mul(.8).add(S.vec3(1,.81,.52).mul(mie).mul(.025));const q=d.xz.div(d.y.max(.1)).mul(4).add(S.vec2(clock.mul(.009),0));const noise=S.sin(q.x.mul(1.7).add(S.sin(q.y.mul(2.3)))).add(S.sin(q.y.mul(2.9).add(S.sin(q.x.mul(3.1))))).mul(.25).add(.5);const cloud=S.smoothstep(.52,.82,noise).mul(S.smoothstep(.025,.16,d.y)).mul(S.smoothstep(85,220,alt).oneMinus());m.colorNode=S.mix(S.mix(base,S.vec3(.88,.92,.97),cloud),S.vec3(.006,.012,.025),S.smoothstep(100,1500,alt));m.uniforms={sun,clock,alt};return m;}
 function surfaceSky(opts){const m=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false,toneMapped:false});const u={};for(const [k,v] of Object.entries(opts.uniforms))u[k]=S.uniform(v.value);const d=S.positionLocal.normalize(),el=d.y.clamp(-1,1).asin(),mu=S.dot(d,u.uSunDir.normalize()).max(0);let col=S.mix(u.uHor,u.uZen,el.div(1.5708).clamp(0,1).pow(.55));col=S.mix(col,u.uHor.mul(.82),S.smoothstep(-.12,0,el).oneMinus());col=col.add(u.uHaloCol.mul(mu.pow(6).mul(.28).add(mu.pow(32).mul(.30))).mul(u.uHalo));col=S.mix(col,u.uNightCol,u.uNight);const tc=S.mix(S.vec3(.85,.16,.018),S.vec3(.025,.22,.72),u.uMars);const glow=mu.pow(S.mix(S.float(6),S.float(18),u.uMars)).mul(u.uTwilight).mul(u.uMars.max(u.uEarth));m.colorNode=S.mix(col,tc,glow.mul(.96).clamp(0,1)).mul(u.uDarken.oneMinus()).mul(u.uAirless.oneMinus());m.uniforms=u;return m;}
 function Material(opts){if(opts.uniforms?.uZen)return surfaceSky(opts);if(opts.uniforms?.vol)return volume(opts);if(opts.uniforms?.sun)return sky(opts);if(opts.uniforms?.c&&opts.uniforms?.a)return shell(opts);throw Error('Unported custom shader');}
 if(started)return;clearTimeout(gpuDeadline);
 /* deep-local-100: patch the WebGPU module's Object3D/Material/
  * WebGPURenderer prototypes before the world app loads, so objects
  * created pre-bootstrap (renderer internals included; prototype
  * patching is retroactive) get the same add/attach prevention,
  * children-mutation epoch and render-callback validation as the
  * WebGL prototype universe-runtime.js patched at load. */
 try{window.UniverseRenderGuard100?.install(T);}catch(e){}
 window.THREE={...T,OrbitControls,ShaderMaterial:Material};
 window.UniverseGPU={renderer,GLTFLoader,tsl:S,deviceLost:false};document.documentElement.dataset.renderer='webgpu';
 // A GPU reset can occur long after initialization. Do not leave a frozen
 // canvas labelled as a working native renderer or reload without consent.
 const onLost=renderer.onDeviceLost?.bind(renderer);renderer.onDeviceLost=function(info){if(onLost)onLost(info);window.UniverseGPU.deviceLost=true;document.documentElement.dataset.renderer='webgpu-lost';const banner=document.getElementById('err');if(banner){banner.style.display='block';banner.textContent='Graphics device lost. Your current simulation cannot render. ';const button=document.createElement('button');button.textContent='Restart using WebGL';button.onclick=()=>{const u=new URL(location.href);u.searchParams.set('renderer','webgl');location.assign(u.href);};banner.appendChild(button);}};
 }catch(e){clearTimeout(gpuDeadline);if(!started){console.warn('Native renderer initialization failed; using original WebGL',e);document.documentElement.dataset.renderer='webgl-fallback';}}
 start();
})();