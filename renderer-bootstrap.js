// Native renderer is opt-in until device QA. WebGL stays the safe default.
(async function(){
 const start=()=>{const s=document.createElement('script');s.src='app.js';document.body.appendChild(s);};
 if(new URLSearchParams(location.search).get('renderer')!=='webgpu'||!navigator.gpu){start();return;}
 try{
 const T=await import('three/webgpu'),S=await import('three/tsl');
 const {OrbitControls}=await import('three/addons/controls/OrbitControls.js');
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {RaymarchingBox}=await import('three/addons/tsl/utils/Raymarching.js');
 const renderer=new T.WebGPURenderer({antialias:true});await renderer.init();
 if(!renderer.backend.isWebGPUBackend){renderer.dispose();throw Error('Native WebGPU unavailable');}
 function shell(opts){const m=new T.MeshBasicNodeMaterial({transparent:true,blending:opts.blending,side:opts.side,depthWrite:false});const a=S.uniform(opts.uniforms.a.value),c=S.uniform(opts.uniforms.c.value);const rim=S.float(1).sub(S.abs(S.dot(S.normalView,S.positionViewDirection))).pow(2.6);m.colorNode=c;m.opacityNode=rim.mul(.9).add(.035).mul(a);m.uniforms={a,c};return m;}
 function volume(opts){const m=new T.NodeMaterial();m.transparent=true;m.depthWrite=false;m.side=T.BackSide;
 const eye=opts.uniforms.eye,glow=S.uniform(opts.uniforms.glow.value),power=S.uniform(0),tex=S.texture3D(opts.uniforms.vol.value,null,0);
 m.colorNode=S.Fn(()=>{const acc=S.vec4(0).toVar();RaymarchingBox(S.float(56),({positionRay})=>{const p=positionRay.add(.5);const d=tex.sample(p).r;const shade=tex.sample(p.add(S.vec3(.02,.045,.01)).clamp(0,1)).r;const lit=d.sub(shade).mul(2).add(.78).clamp(.32,1);const v=p.sub(glow);const hot=power.mul(S.exp(S.dot(v,v).mul(-170))).clamp(0,.8);const rgb=S.mix(S.vec3(.68,.73,.8).mul(lit),S.vec3(1,.57,.22),hot);const alpha=S.float(1).sub(S.exp(d.mul(-.48)));acc.rgb.addAssign(acc.a.oneMinus().mul(alpha).mul(rgb));acc.a.addAssign(acc.a.oneMinus().mul(alpha));S.If(acc.a.greaterThanEqual(.985),()=>S.Break());});return S.vec4(acc.rgb.div(acc.a.max(.00001)),acc.a);})();m.uniforms={eye,glow,power};return m;}
 function sky(opts){const m=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false});const sun=S.uniform(opts.uniforms.sun.value),clock=S.uniform(0),alt=S.uniform(0);const d=S.positionLocal.normalize(),y=d.y.max(0),mu=S.dot(d,sun);const ray=mu.mul(mu).add(1).mul(.75);const mie=S.float(1-.76*.76).div(S.float(1+.76*.76).sub(mu.mul(1.52)).max(.05).pow(1.5));const base=S.mix(S.vec3(.73,.84,.95),S.vec3(.12,.32,.67),y.pow(.45)).mul(ray).mul(.8).add(S.vec3(1,.81,.52).mul(mie).mul(.025));const q=d.xz.div(d.y.max(.1)).mul(4).add(S.vec2(clock.mul(.009),0));const noise=S.sin(q.x.mul(1.7).add(S.sin(q.y.mul(2.3)))).add(S.sin(q.y.mul(2.9).add(S.sin(q.x.mul(3.1))))).mul(.25).add(.5);const cloud=S.smoothstep(.52,.82,noise).mul(S.smoothstep(.025,.16,d.y)).mul(S.smoothstep(85,220,alt).oneMinus());m.colorNode=S.mix(S.mix(base,S.vec3(.88,.92,.97),cloud),S.vec3(.006,.012,.025),S.smoothstep(100,1500,alt));m.uniforms={sun,clock,alt};return m;}
 function Material(opts){if(opts.uniforms?.vol)return volume(opts);if(opts.uniforms?.sun)return sky(opts);if(opts.uniforms?.c&&opts.uniforms?.a)return shell(opts);throw Error('Unported custom shader');}
 window.THREE={...T,OrbitControls,ShaderMaterial:Material};
 window.UniverseGPU={renderer,GLTFLoader,tsl:S};document.documentElement.dataset.renderer='webgpu';
 }catch(e){console.warn('Native renderer initialization failed; using original WebGL',e);document.documentElement.dataset.renderer='webgl-fallback';}
 start();
})();