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
function attach(T,group,origin,options={}){
 if(root.UniverseGPU)return null;
 const id=options.id||'earth',p=profiles[id];if(!p)return null;
 const R=options.radiusKm||6371,Ra=R+p.top,k=options.unitsPerKm||1000;
 const uniforms={eyeKm:{value:new T.Vector3()},sunDir:{value:new T.Vector3(-.45,.7,.5).normalize()},center:{value:new T.Vector3()},radius:{value:R},top:{value:Ra},toKm:{value:1/k},hr:{value:p.hr},hm:{value:p.hm},br:{value:new T.Vector3(...p.br)},bm:{value:new T.Vector3(...p.bm)},be:{value:new T.Vector3(...p.be)},asym:{value:p.g},solar:{value:1}};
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
 uniform float radius,top,toKm,hr,hm,asym,solar;
 #include <common>
 #include <logdepthbuf_pars_fragment>
 vec2 hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=(length(p)-r)*(length(p)+r),h=b*b-c;if(h<0.)return vec2(1e20,-1e20);h=sqrt(h);return vec2(-b-h,-b+h);}
 vec2 density(vec3 p){float h=max(0.,length(p)-radius);return vec2(exp(-h/hr),exp(-h/hm));}
 vec2 lightDepth(vec3 p,vec3 d){vec2 h=hit(p,d,top),g=hit(p,d,radius);if(g.x>.001&&g.x<h.y)return vec2(1e6);float end=max(0.,h.y);vec2 od=vec2(0.);for(int i=0;i<12;i++){float a=float(i)/12.,b=float(i+1)/12.;float x=a*a*end,y=b*b*end;od+=density(p+d*((x+y)*.5))*(y-x);}return od;}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize((w-center)*toKm-eyeKm);
 vec2 shell=hit(eyeKm,d,top);float a=max(0.,shell.x),b=shell.y;if(b<=a)discard;
 vec2 ground=hit(eyeKm,d,radius);bool groundRay=ground.x>a&&ground.x<b;if(groundRay)b=ground.x;
 if(b<=a)discard;
 vec2 viewOD=vec2(0.);vec3 sumR=vec3(0.),sumM=vec3(0.);
 for(int i=0;i<32;i++){float u=float(i)/32.,v=float(i+1)/32.;float x=mix(a,b,u),y=mix(a,b,v);float ds=y-x;vec3 p=eyeKm+d*((x+y)*.5);vec2 den=density(p),mid=viewOD+den*ds*.5,light=lightDepth(p,sunDir);vec3 tr=exp(-(br*(mid.x+light.x)+be*(mid.y+light.y)));sumR+=tr*den.x*ds;sumM+=tr*den.y*ds;viewOD+=den*ds;}
 float mu=dot(d,sunDir),pr=3./(16.*3.14159265)*(1.+mu*mu),g=asym,pm=(1.-g*g)/(4.*3.14159265*pow(max(.001,1.+g*g-2.*g*mu),1.5));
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
 const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,fog:false});
 const mesh=new T.Mesh(new T.SphereGeometry(Ra*k,128,96),mat);mesh.position.copy(origin);if(!options.centered)mesh.position.y-=R*k;
 uniforms.center.value.copy(mesh.position);mesh.frustumCulled=false;mesh.renderOrder=8;mesh.name=id+' integrated atmosphere';group.add(mesh);
 return {mesh,profile:p,setRadius(radiusKm){if(Number.isFinite(radiusKm)&&radiusKm>0){uniforms.radius.value=radiusKm;uniforms.top.value=radiusKm+p.top;}},update(camera,unitsPerKm=k){mesh.scale.setScalar(unitsPerKm/k*uniforms.top.value/Ra);uniforms.toKm.value=1/unitsPerKm;mesh.getWorldPosition(uniforms.center.value);uniforms.eyeKm.value.copy(camera.position).sub(uniforms.center.value).multiplyScalar(1/unitsPerKm);const side=uniforms.eyeKm.value.length()>uniforms.top.value?T.FrontSide:T.BackSide;if(mat.side!==side){mat.side=side;mat.needsUpdate=true;}},setSun(direction,relativeIrradiance=1){uniforms.sunDir.value.copy(direction).normalize();uniforms.solar.value=relativeIrradiance;}};
}
const api={attach,profiles};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniversePhysicalAtmosphere=api;
})(typeof window==='undefined'?globalThis:window);
