/* Shared clear-air single-scattering renderer. All optical distances in km.
 * Earth Rayleigh coefficients are representative visible wavelengths.
 * Other atmospheres are explicitly approximate effective profiles, not
 * spectral retrievals or live weather. Airless bodies have no shell.
 * WebGL only until an equivalent native TSL implementation is validated. */
(function(root){'use strict';
const profiles={
 earth:{top:100,hr:8,hm:1.2,br:[.005802,.013558,.033100],bm:[.003996,.003996,.003996],be:[.00444,.00444,.00444],g:.76,source:'standard terrestrial clear air'},
 mars:{top:110,hr:10.8,hm:11,br:[.00024,.00056,.0012],bm:[.027,.017,.010],be:[.039,.032,.027],g:.64,source:'approximate CO2 and dust, clear-to-moderate opacity'},
 venus:{top:250,hr:15.9,hm:18,br:[.018,.039,.075],bm:[.16,.13,.09],be:[.21,.19,.16],g:.78,source:'approximate dense CO2 and aerosol; vertical cloud profile unresolved'},
 titan:{top:600,hr:40,hm:45,br:[.001,.002,.004],bm:[.018,.010,.004],be:[.025,.018,.012],g:.7,source:'approximate nitrogen and photochemical haze'},
 jupiter:{top:600,hr:27,hm:20,br:[.0015,.003,.006],bm:[.025,.022,.019],be:[.03,.027,.024],g:.7,source:'approximate hydrogen/helium cloud-top profile'},
 saturn:{top:900,hr:59.5,hm:40,br:[.001,.002,.004],bm:[.019,.016,.011],be:[.023,.020,.016],g:.7,source:'approximate hydrogen/helium cloud-top profile'},
 uranus:{top:500,hr:27.7,hm:24,br:[.002,.004,.008],bm:[.002,.012,.015],be:[.035,.015,.012],g:.65,source:'approximate methane-bearing cloud-top profile'},
 neptune:{top:500,hr:19.7,hm:20,br:[.002,.005,.012],bm:[.002,.011,.018],be:[.04,.014,.012],g:.65,source:'approximate methane-bearing cloud-top profile'},
 pluto:{top:500,hr:50,hm:50,br:[.000001,.000003,.000008],bm:[.00002,.00006,.00015],be:[.00004,.00008,.00017],g:.7,source:'illustrative tenuous haze'}
};
// Spherical optical depth depends on altitude and zenith cosine only.
// Reference quadrature retained, with dense samples near the horizon.
function lightOpticalDepth(R,p,h,mu){
 const r=R+h,top=R+p.top,horizon=-Math.sqrt(Math.max(0,1-(R/r)**2));
 if(mu<horizon-1e-10)return [1e6,1e6];
 const b=r*mu,end=Math.max(0,-b+Math.sqrt(Math.max(0,b*b-(r-top)*(r+top))));
 let rayleigh=0,mie=0;
 for(let i=0;i<12;i++){const x=(i/12)**2*end,y=((i+1)/12)**2*end,d=(x+y)*.5,alt=Math.max(0,Math.sqrt(r*r+2*b*d+d*d)-R);rayleigh+=Math.exp(-alt/p.hr)*(y-x);mie+=Math.exp(-alt/p.hm)*(y-x);}
 return [rayleigh,mie];
}
function opticalDepthTable(R,p,width=256,height=192){
 const data=new Float32Array(width*height*4);
 for(let y=0;y<height;y++){const h=p.top*(y/(height-1))**2,horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2));
  for(let x=0;x<width;x++){const mu=horizon+(1-horizon)*(x/(width-1))**2,d=lightOpticalDepth(R,p,h,mu),i=(y*width+x)*4;data[i]=d[0];data[i+1]=d[1];data[i+3]=1;}
 }
 return {data,width,height};
}
function sampleOpticalDepth(t,R,p,h,mu){
 const horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2));if(mu<horizon-1e-10)return [1e6,1e6];
 const x=Math.sqrt(Math.max(0,Math.min(1,(mu-horizon)/(1-horizon))))*(t.width-1),y=Math.sqrt(Math.max(0,Math.min(1,h/p.top)))*(t.height-1),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 const at=(u,v,k)=>t.data[(Math.min(t.height-1,v)*t.width+Math.min(t.width-1,u))*4+k];
 return [0,1].map(k=>(1-b)*((1-a)*at(i,j,k)+a*at(i+1,j,k))+b*((1-a)*at(i,j+1,k)+a*at(i+1,j+1,k)));
}
function attach(T,group,origin,options={}){
 if(root.UniverseGPU)return null;
 const id=options.id||'earth',p=profiles[id];if(!p)return null;
 const R=options.radiusKm||6371,Ra=R+p.top,k=options.unitsPerKm||1000;
 let opticalTexture=null,lookupRadius=null,attemptedRadius=null;const lookupEnabled=!!options.fastLookup&&!!T.DataTexture&&!!T.FloatType;
 const uniforms={eyeKm:{value:new T.Vector3()},sunDir:{value:new T.Vector3(-.45,.7,.5).normalize()},center:{value:new T.Vector3()},radius:{value:R},top:{value:Ra},toKm:{value:1/k},hr:{value:p.hr},hm:{value:p.hm},br:{value:new T.Vector3(...p.br)},bm:{value:new T.Vector3(...p.bm)},be:{value:new T.Vector3(...p.be)},asym:{value:p.g},solar:{value:1},opticalDepth:{value:null},lookupSize:{value:new T.Vector2(256,192)},useLookup:{value:0},viewSamples:{value:32},groundOccluded:{value:options.groundOccluded?1:0}}; /* batch123 */
 const vertex=`
 varying vec3 w;
 #include <common>
 #include <logdepthbuf_pars_vertex>
 void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 #include <logdepthbuf_vertex>
 }`;
 const fragment=`
 precision highp float;
 varying vec3 w;
 uniform vec3 eyeKm,sunDir,center,br,bm,be;
 uniform float radius,top,toKm,hr,hm,asym,solar,useLookup,viewSamples,groundOccluded;
 uniform sampler2D opticalDepth;uniform vec2 lookupSize;
 #include <common>
 #include <logdepthbuf_pars_fragment>
 vec2 hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=(length(p)-r)*(length(p)+r),h=b*b-c;if(h<0.)return vec2(1e20,-1e20);h=sqrt(h);return vec2(-b-h,-b+h);}
 vec2 density(vec3 p){float h=max(0.,length(p)-radius);return vec2(exp(-h/hr),exp(-h/hm));}
 vec2 lightDepth(vec3 p,vec3 d){
 if(useLookup>.5){
  // Polish5: no hit() pair here. The lookup table already encodes
  // the planet shadow (lightOpticalDepth returns 1e6 below the
  // horizon cosine), so the old ground-hit test duplicated it at
  // two sphere intersections per view sample. Bilinear mixing at
  // the terminator texel only softens exp(-beta*OD) where it is
  // already ~0. The reference path below keeps the exact test.
  float r=length(p),alt=max(0.,r-radius),horizon=-sqrt(max(0.,1.-radius*radius/(r*r))),mu=dot(p/r,d);
  vec2 q=sqrt(clamp(vec2((mu-horizon)/(1.-horizon),alt/(top-radius)),0.,1.))*(lookupSize-1.);
  vec2 i=floor(q),f=fract(q),j=min(i+1.,lookupSize-1.);
  vec2 a=texture2D(opticalDepth,(i+.5)/lookupSize).rg,b=texture2D(opticalDepth,(vec2(j.x,i.y)+.5)/lookupSize).rg,c=texture2D(opticalDepth,(vec2(i.x,j.y)+.5)/lookupSize).rg,d0=texture2D(opticalDepth,(j+.5)/lookupSize).rg;
  return mix(mix(a,b,f.x),mix(c,d0,f.x),f.y);
 }
 vec2 h=hit(p,d,top),g=hit(p,d,radius);if(g.x>.001&&g.x<h.y)return vec2(1e6);
 float end=max(0.,h.y);vec2 od=vec2(0.);for(int i=0;i<12;i++){float a=float(i)/12.,b=float(i+1)/12.;float x=a*a*end,y=b*b*end;od+=density(p+d*((x+y)*.5))*(y-x);}return od;}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize((w-center)*toKm-eyeKm);
 vec2 shell=hit(eyeKm,d,top);float a=max(0.,shell.x),b=shell.y;if(b<=a)discard;
 vec2 ground=hit(eyeKm,d,radius);bool groundRay=ground.x>a&&ground.x<b;if(groundRay)b=ground.x;
 if(groundOccluded>.5&&groundRay)discard; /* batch123 opaque Earth overwrites ground haze in launch pass; exact image */
 if(b<=a)discard;
 vec2 viewOD=vec2(0.);vec3 sumR=vec3(0.),sumM=vec3(0.);
 // Polish5: same midpoint quadrature, cheaper arithmetic. ds is
 // constant along the segment (was two divisions + two mixes per
 // sample); altitude comes from the ray quadratic |eye+d*t|^2
 // instead of length(p) per sample. Sample positions identical.
 float ds=(b-a)/viewSamples,eye2=dot(eyeKm,eyeKm),eyeD=dot(eyeKm,d);
 for(int i=0;i<32;i++){if(float(i)>=viewSamples)break;float t=a+ds*(float(i)+.5);vec3 p=eyeKm+d*t;float alt=max(0.,sqrt(max(0.,eye2+2.*eyeD*t+t*t))-radius);vec2 den=vec2(exp(-alt/hr),exp(-alt/hm)),mid=viewOD+den*ds*.5,light=lightDepth(p,sunDir);vec3 tr=exp(-(br*(mid.x+light.x)+be*(mid.y+light.y)));sumR+=tr*den.x*ds;sumM+=tr*den.y*ds;viewOD+=den*ds;}
 float mu=dot(d,sunDir),pr=3./(16.*3.14159265)*(1.+mu*mu),g=asym,hg=max(.001,1.+g*g-2.*g*mu),pm=(1.-g*g)/(4.*3.14159265*hg*sqrt(hg));
 vec3 radiance=solar*8.0*(sumR*br*pr+sumM*bm*pm);
 vec3 trans=exp(-(br*viewOD.x+be*viewOD.y));
 // Sky rays already represent integrated radiance. Do not multiply
 // by optical opacity a second time over black space (old dark-sky bug).
 // Ground rays blend haze with the surface using mean transmittance.
 float alpha=groundRay?clamp(1.-dot(trans,vec3(.2126,.7152,.0722)),.0001,1.):1.;
 gl_FragColor=vec4(radiance/max(alpha,.02),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,fog:false}); (mat.userData??={}).sideFlip=true; /* Front<->Back at atmosphere top: warmup precompiles both, no ascent compile */
 const mesh=new T.Mesh(new T.SphereGeometry(Ra*k,128,96),mat);mesh.position.copy(origin);if(!options.centered)mesh.position.y-=R*k;
 uniforms.center.value.copy(mesh.position);mesh.frustumCulled=false;mesh.renderOrder=8;mesh.name=id+' integrated atmosphere';group.add(mesh);
 let _lookupAt=0;function updateLookup(){ /* batch181 throttle */
  const _now=Date.now();if(_now-_lookupAt<500)return;_lookupAt=_now;
  const quality=lookupEnabled?root.UniverseRuntime?.quality()?.name:null,fast=!!quality; /* lookup at every quality: removes inner 12-sample light loop, view samples unchanged */
  if(fast&&attemptedRadius!==uniforms.radius.value){attemptedRadius=uniforms.radius.value;
   try{const table=opticalDepthTable(attemptedRadius,p),tex=new T.DataTexture(table.data,table.width,table.height,T.RGBAFormat,T.FloatType);tex.minFilter=tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;opticalTexture?.dispose();opticalTexture=tex;lookupRadius=attemptedRadius;uniforms.opticalDepth.value=tex;uniforms.lookupSize.value.set(table.width,table.height);}catch(e){console.warn('Atmosphere lookup unavailable',e.message);}
  }
  uniforms.useLookup.value=fast&&opticalTexture&&lookupRadius===uniforms.radius.value?1:0;
  uniforms.viewSamples.value=root.UniverseRuntime?.constrained?16:quality==='low'?16:quality==='balanced'?24:32; /* batch203 */
 }
 return {mesh,profile:p,report:()=>({lookup:!!uniforms.useLookup.value,viewSamples:uniforms.viewSamples.value,referenceLightSamples:12}),setRadius(radiusKm){if(Number.isFinite(radiusKm)&&radiusKm>0){uniforms.radius.value=radiusKm;uniforms.top.value=radiusKm+p.top;}},update(camera,unitsPerKm=k){updateLookup();mesh.scale.setScalar(unitsPerKm/k*uniforms.top.value/Ra);uniforms.toKm.value=1/unitsPerKm;mesh.getWorldPosition(uniforms.center.value);uniforms.eyeKm.value.copy(camera.position).sub(uniforms.center.value).multiplyScalar(1/unitsPerKm);const side=uniforms.eyeKm.value.length()>uniforms.top.value?T.FrontSide:T.BackSide;if(mat.side!==side){mat.side=side;mat.needsUpdate=true;}},setSun(direction,relativeIrradiance=1){uniforms.sunDir.value.copy(direction).normalize();uniforms.solar.value=relativeIrradiance;}};
}
const api={attach,profiles,lightOpticalDepth,opticalDepthTable,sampleOpticalDepth};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniversePhysicalAtmosphere=api;
})(typeof window==='undefined'?globalThis:window);
