/* Numerical spherical Earth atmosphere for WebGL continuous launch.
 * Single scattering with Rayleigh and Henyey-Greenstein Mie phases;
 * finite solar optical depth and planet shadow at each view sample.
 * Clear-air standard profile only; no weather/cloud multiple scattering. */
(function(){'use strict';
function attach(T,group,origin){
 if(window.UniverseGPU)return null; // TSL port not yet validated
 const R=6371,Ra=6471;
 const uniforms={eyeKm:{value:new T.Vector3()},sunDir:{value:new T.Vector3(-.45,.7,.5).normalize()},center:{value:new T.Vector3()},outside:{value:0}};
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
 uniform vec3 eyeKm,sunDir,center;
 uniform float outside;
 #include <common>
 #include <logdepthbuf_pars_fragment>
 const float R=6371.,A=6471.;
 const vec3 BR=vec3(.005802,.013558,.033100);
 const vec3 BM=vec3(.003996);
 const vec3 BE=vec3(.004440);
 vec2 hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
 vec2 density(vec3 p){float h=max(0.,length(p)-R);return vec2(exp(-h/8.),exp(-h/1.2));}
 vec2 lightDepth(vec3 p,vec3 d){vec2 h=hit(p,d,A),g=hit(p,d,R);if(g.x>.001&&g.x<h.y)return vec2(1e6);float ds=max(0.,h.y)/8.;vec2 od=vec2(0.);for(int i=0;i<8;i++)od+=density(p+d*(float(i)+.5)*ds)*ds;return od;}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize((w-center)*.001-eyeKm);
 vec2 shell=hit(eyeKm,d,A);float a=max(0.,shell.x),b=shell.y;if(b<=a)discard;
 vec2 ground=hit(eyeKm,d,R);if(ground.x>a)b=min(b,ground.x);
 if(b<=a)discard;
 float ds=(b-a)/16.;vec2 viewOD=vec2(0.);vec3 sumR=vec3(0.),sumM=vec3(0.);
 for(int i=0;i<16;i++){vec3 p=eyeKm+d*(a+(float(i)+.5)*ds);vec2 den=density(p),mid=viewOD+den*ds*.5,light=lightDepth(p,sunDir);vec3 tr=exp(-(BR*(mid.x+light.x)+BE*(mid.y+light.y)));sumR+=tr*den.x*ds;sumM+=tr*den.y*ds;viewOD+=den*ds;}
 float mu=dot(d,sunDir),pr=3./(16.*3.14159265)*(1.+mu*mu),g=.76,pm=(1.-g*g)/(4.*3.14159265*pow(max(.001,1.+g*g-2.*g*mu),1.5));
 vec3 radiance=18.*(sumR*BR*pr+sumM*BM*pm);
 vec3 trans=exp(-(BR*viewOD.x+BE*viewOD.y));
 float alpha=clamp(1.-dot(trans,vec3(.2126,.7152,.0722)),.0001,1.);
 gl_FragColor=vec4(radiance/max(alpha,.02),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,fog:false});
 const mesh=new T.Mesh(new T.SphereGeometry(Ra*1000,96,64),mat);mesh.position.copy(origin).add(new T.Vector3(0,-R*1000,0));uniforms.center.value.copy(mesh.position);mesh.frustumCulled=false;mesh.renderOrder=2;mesh.name='Numerically integrated spherical atmosphere';group.add(mesh);
 return {mesh,setSun(direction){uniforms.sunDir.value.copy(direction).normalize();},update(camera){uniforms.eyeKm.value.copy(camera.position).sub(mesh.position).multiplyScalar(.001);const outside=uniforms.eyeKm.value.length()>Ra;uniforms.outside.value=outside?1:0;const side=outside?T.FrontSide:T.BackSide;if(mat.side!==side){mat.side=side;mat.needsUpdate=true;}}};
}
window.UniversePhysicalAtmosphere={attach};
})();