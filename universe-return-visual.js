/* Cosmetic, state-driven Dragon return renderer. No physical TPS data.
 * Uses original mesh UVs, authored markings and deterministic surface
 * variation. No AI imagery, no fixed elapsed-time burn animation. */
(function(root){'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const hash=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7+19.3)*43758.5453;return v-Math.floor(v);};
function clipVisualGeometry(T,g,frame,y){
 const p=g.attributes.position;if(!p||g.morphAttributes?.position?.length)return null;
 const e=frame.elements,ds=new Float32Array(p.count);let above=0;
 for(let i=0;i<p.count;i++){ds[i]=e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13]-y;if(ds[i]>=0)above++;}
 if(above===p.count)return {geometry:g,hidden:false};if(!above)return {geometry:g,hidden:true};
 const attrs=Object.entries(g.attributes).filter(([k,a])=>a.count===p.count&&a.itemSize<=4),data=Object.fromEntries(attrs.map(([k])=>[k,[]])),ids=new Map(),indices=[];
 const read=(a,i,k)=>a.getComponent?a.getComponent(i,k):a[['getX','getY','getZ','getW'][k]](i);
 function point(a,b=null){
  if(b!==null){if(Math.abs(ds[a])<1e-7)return point(a);if(Math.abs(ds[b])<1e-7)return point(b);}
  const key=b===null?'v'+a:'e'+Math.min(a,b)+':'+Math.max(a,b);if(ids.has(key))return ids.get(key);
  const id=data.position.length/3;ids.set(key,id);const t=b===null?0:clamp(ds[a]/(ds[a]-ds[b]));
  for(const [k,attr] of attrs)for(let j=0;j<attr.itemSize;j++){const v=read(attr,a,j);data[k].push(b===null?v:v+(read(attr,b,j)-v)*t);}
  return id;
 }
 const index=g.index,total=index?index.count:p.count;
 for(let i=0;i+2<total;i+=3){
  const a=[0,1,2].map(k=>index?index.getX(i+k):i+k),poly=[];
  for(let k=0;k<3;k++){const x=a[k],z=a[(k+1)%3],inside=ds[x]>=0,next=ds[z]>=0;if(inside)poly.push(point(x));if(inside!==next&&Math.abs(ds[x]-ds[z])>1e-10)poly.push(point(x,z));}
  for(let k=1;k+1<poly.length;k++)if(poly[0]!==poly[k]&&poly[0]!==poly[k+1]&&poly[k]!==poly[k+1])indices.push(poly[0],poly[k],poly[k+1]);
 }
 if(!indices.length)return {geometry:g,hidden:true};
 const out=new T.BufferGeometry();for(const [k,a] of attrs)out.setAttribute(k,new T.Float32BufferAttribute(data[k],a.itemSize));out.setIndex(indices);if(!out.attributes.normal)out.computeVertexNormals();out.computeBoundingBox();out.computeBoundingSphere();return {geometry:out,hidden:false};
}

// Partition existing triangles by spatial region, preserving local vertex
// coordinates for original UVs and the existing thermal-weathering shader.
// This is a visual surface partition, not a structural fracture prediction.
function partitionGeometry(T,g,matrix,origin,r,h,mode='whole'){
 const pos=g.attributes.position;if(!pos)return [];
 const attrs=Object.entries(g.attributes).filter(([k,a])=>a.count===pos.count&&a.itemSize<=4&&!/^skin/.test(k));
 const index=g.index,total=index?index.count:pos.count,groups=g.groups?.length?g.groups:[{start:0,count:total,materialIndex:0}],bins=new Map();
 const v=new T.Vector3(),c=new T.Vector3();
 const read=(a,i,k)=>a.getComponent?a.getComponent(i,k):a[['getX','getY','getZ','getW'][k]](i);
 for(const group of groups)for(let i=group.start;i+2<Math.min(total,group.start+group.count);i+=3){
  const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
  c.set(0,0,0);for(const id of ids)c.add(v.fromBufferAttribute(pos,id));c.multiplyScalar(1/3).applyMatrix4(matrix).sub(origin);
  const a=Math.atan2(c.z,c.x),sector=Math.floor((a+Math.PI)/(2*Math.PI)*(mode==='shield'?12:10));
  const ring=mode==='shield'?Math.min(3,Math.floor(Math.hypot(c.x,c.z)/Math.max(.001,r)*4)):Math.min(4,Math.max(0,Math.floor(c.y/Math.max(.001,h)*5)));
  const key=(mode==='whole'?'whole':mode==='secondary'?(c.x>=0?'1':'0')+':'+(c.y>=0?'1':'0')+':'+(c.z>=0?'1':'0'):ring+':'+sector)+':'+(group.materialIndex||0);
  let b=bins.get(key);if(!b){b={ids:[],materialIndex:group.materialIndex||0};bins.set(key,b);}b.ids.push(...ids);
 }
 const out=[];
 for(const b of bins.values()){
  const data=Object.fromEntries(attrs.map(([k])=>[k,[]])),ids=new Map(),indices=[];
  for(const id of b.ids){let n=ids.get(id);if(n===undefined){n=ids.size;ids.set(id,n);for(const [k,a] of attrs)for(let j=0;j<a.itemSize;j++)data[k].push(read(a,id,j));}indices.push(n);}
  const geo=new T.BufferGeometry();for(const [k,a] of attrs)geo.setAttribute(k,new T.Float32BufferAttribute(data[k],a.itemSize));geo.setIndex(indices);if(!geo.attributes.normal)geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const center=geo.boundingBox.getCenter(new T.Vector3()).applyMatrix4(matrix),size=geo.boundingBox.clone().applyMatrix4(matrix).getSize(new T.Vector3()).length();
  out.push({geometry:geo,center,size,materialIndex:b.materialIndex,triangles:indices.length/3});
 }
 return out;
}
function fragmentAge(age,release){return Math.max(0,age-release);}
function wakeStrength(glow,elapsed,size){return clamp(glow)*Math.exp(-Math.max(0,elapsed)/Math.max(.25,1.1+size*1.6));}


// Visually calibrated deformation and spread; no structural/material solver.
// Deterministic in simulation time, independent of renderer frame rate.
function fragmentMotion(age,release,size,id,r,h){
 const dt=fragmentAge(age,release),small=1/Math.max(.15,size),rise=1-Math.exp(-dt*1.8);
 const spread=r*(.16+hash(id,1)*.65)*(dt+.065*dt*dt*(.3+hash(id,12)));
 const lag=h*(.11+hash(id,2)*.31)*(dt+.045*dt*dt*Math.min(2,small*.3))*(.65+Math.min(1.6,small*.18));
 const curl=r*(hash(id,13)-.5)*.32*dt*rise;
 const bend=rise*(.08+hash(id,14)*.24);
 return {dt,spread,lag,curl,bend};
}
function cloudStrength(glow,age){return clamp(glow)*Math.exp(-Math.max(0,age)/1.65);}
function createReturnSky(T,parent){
 if(root.UniverseGPU)return null;
 // Altitude-aware spherical horizon and procedural cloud deck. This is
 // an optical backdrop, not georeferenced imagery or numerical weather.
 const altitude={value:0},clock={value:0};
 const m=new T.ShaderMaterial({uniforms:{altitude,clock},side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false,fog:false,
 vertexShader:'varying vec3 vRay;void main(){vRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 vRay;uniform float altitude,clock;\nfloat h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\nfloat fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}\nvoid main(){vec3 d=normalize(vRay);float R=6371.,alt=max(0.002,altitude*.001),rr=R+alt;float dip=sqrt(max(0.,1.-R*R/(rr*rr)));float above=d.y+dip;float air=exp(-alt/19.);float limb=exp(-abs(above)/(0.026+air*.13));vec3 space=vec3(.003,.006,.015),blue=vec3(.024,.115,.28);vec3 col=mix(space,blue,clamp(air*.85+limb*.52,0.,1.));col+=vec3(.025,.10,.24)*limb*(.35+.65*air);float b=rr*d.y,disc=b*b-(rr*rr-R*R);if(d.y<0.&&disc>0.){float dist=-b-sqrt(disc);vec3 p=(vec3(0.,rr,0.)+d*dist)/R;vec2 uv=p.xz*170.+vec2(clock*.00015,0.);float f=fb(uv),f2=fb(uv*3.8+12.);float clouds=smoothstep(.44,.67,f*.82+f2*.18);vec3 ocean=vec3(.023,.075,.145)*(0.72+f2*.65);vec3 cloud=vec3(.36,.43,.49)*(0.67+f2*.42);vec3 earth=mix(ocean,cloud,clouds);col=mix(earth,vec3(.064,.16,.30),clamp(limb*.76+air*.34,0.,1.));}gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}'});
 const mesh=new T.Mesh(new T.SphereGeometry(1,40,24),m);mesh.name='V60_return_atmospheric_horizon';mesh.renderOrder=-1000;mesh.frustumCulled=false;mesh.visible=false;mesh.userData.returnEffect=true;parent.add(mesh);
 return {mesh,set(cam,s){mesh.visible=!!s;if(!s)return;cam.getWorldPosition(mesh.position);parent.worldToLocal(mesh.position);mesh.scale.setScalar(Math.min(3000,cam.far*.35));altitude.value=s.altitude;clock.value=s.t;},dispose(){mesh.removeFromParent();mesh.geometry.dispose();m.dispose();}};
}

function attach(T,upper){
 const section=root.UniverseVehicleDetail?.dragonSection(T,upper);if(!section||section.source==='visual midpoint fallback')return null;
 const {root:body,inv,center,y,bounds}=section;
 const radius=Math.min(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)*.39,height=Math.max(1,bounds.max.y-y);
 const shield=body.getObjectByName('V60_visual_heatshield_surface');let r=radius;
 if(shield?.geometry?.boundingBox){const b=shield.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(shield.matrixWorld));r=Math.min(b.max.x-b.min.x,b.max.z-b.min.z)*.5||radius;}
 const frame=new T.Vector3(center.x,y,center.z),capsuleCenter=new T.Vector3(center.x,y+height*.48,center.z);
 const u={burn:{value:0},glow:{value:0},loss:{value:0},mode:{value:0}},entries=[],hidden=[],cut=[],restorable=[],cabin=[];
 const gpu=!!root.UniverseGPU,baseColors=[0x4d3424,0x403d38,0x51463c];
 body.updateWorldMatrix(true,true);
 body.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)return;
  const name=o.name,mat=o.material,kind=o.userData.v60Finish?.kind||'',isShield=/heat.?shield|ablator|pica/i.test(name);
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const matrix=inv.clone().multiply(o.matrixWorld),b=o.geometry.boundingBox.clone().applyMatrix4(matrix);
  const exclude=/parachute|crew|astronaut|glass|window.*(?:pane|lens)|solar|logo|decal|display|exhaust|flame/i.test(name);
  restorable.push({o,visible:o.visible});
  // Hide lower trunk and clip merged exterior surfaces on demand. Original
  // geometries remain available for launch, reset and static inspections.
  if(!isShield&&b.max.y<y-.025){hidden.push({o,visible:o.visible});return;}
  if(!isShield&&b.min.y<y-.02&&b.max.y>y+.02&&!Array.isArray(mat)&&!/parachute|astronaut/i.test(name))cut.push({o,original:o.geometry,matrix,visible:o.visible,clipped:null});
  if(exclude||Array.isArray(mat)||!mat?.isMeshStandardMaterial||mat.transparent||mat.transmission>0)return;
  if(!isShield&&!/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|ceramic|thermal|hatch|draco|seal|fastener|panel/i.test(name+' '+kind))return;
  const m=mat.clone(),old=mat.onBeforeCompile,key=mat.customProgramCacheKey?.call(mat)||'',base=m.color.clone();
  const isTile=/segmented_tiles/i.test(name),seed=hash(entries.length+1),target=new T.Color(baseColors[Math.floor(seed*baseColors.length)]);
  m.onBeforeCompile=function(shader,renderer){
   old?.call(this,shader,renderer);
   shader.uniforms.uDragonBurn=u.burn;shader.uniforms.uDragonGlow=u.glow;shader.uniforms.uDragonLoss=u.loss;shader.uniforms.uDragonReturnMode=u.mode;
   shader.uniforms.uDragonFrame={value:matrix};shader.uniforms.uDragonOrigin={value:frame};shader.uniforms.uDragonSize={value:new T.Vector2(r,height)};
   shader.vertexShader='uniform mat4 uDragonFrame; varying vec3 vDragonReturn;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDragonReturn=(uDragonFrame*vec4(position,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vDragonReturn; uniform vec3 uDragonOrigin; uniform vec2 uDragonSize; uniform float uDragonBurn,uDragonGlow,uDragonLoss,uDragonReturnMode;\nfloat drHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat drNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(drHash(i),drHash(i+vec3(1,0,0)),f.x),mix(drHash(i+vec3(0,1,0)),drHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(drHash(i+vec3(0,0,1)),drHash(i+vec3(1,0,1)),f.x),mix(drHash(i+vec3(0,1,1)),drHash(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader;
   let layer='\nvec3 drP=(vDragonReturn-uDragonOrigin)/vec3(uDragonSize.x,uDragonSize.y,uDragonSize.x); float drH=clamp(drP.y,0.0,1.0); float drAngle=atan(drP.z,drP.x); float drBroad=drNoise(drP*vec3(5.0,3.0,5.0)); float drGrain=drNoise(drP*vec3(145.0,35.0,145.0)); float drFine=drNoise(drP*vec3(58.0,8.0,58.0)); float drWarp=drNoise(drP*vec3(8.0,5.5,8.0)); float drStreak=pow(0.5+0.5*sin(drAngle*3.0+drBroad*4.8+drWarp*2.7+drH*1.9),2.8); float drIsland=smoothstep(.26,.72,drNoise(drP*vec3(9.,13.,9.)+drBroad)); float drExposure=clamp((0.23+drStreak*0.56+drIsland*.45+drBroad*.24)*(1.07-drH*0.51),0.0,1.0); float drBurn=clamp(uDragonBurn*drExposure*1.65,0.0,1.0);';
   if(isShield){
    layer+='\nfloat drChar=clamp(uDragonBurn*(0.65+drBroad*0.6+drGrain*0.2),0.0,1.0); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.47,0.39,0.33)+vec3(0.019,0.010,0.004),drChar);';
    if(isTile)layer+='\nfloat drSector=drHash(vec3(floor(drAngle*13.0),floor(length(drP.xz)*6.0),0.0)); if(uDragonLoss>0.0&&drSector<uDragonLoss*0.83)discard;';
   }else{
    layer+='\nfloat drPatch=smoothstep(0.28,0.62,drFine*0.65+drGrain*0.35); float drDark=smoothstep(0.34,0.93,drBurn)*(0.42+0.58*drPatch); float drLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); float drOx=clamp(drBurn*(0.35+0.65*drPatch)*(0.25+0.75*smoothstep(.025,.45,drLuma))*(1.0-.32*drH),0.0,0.85); vec3 drOchre=mix(vec3(0.30,0.17,0.065),vec3(0.53,0.35,0.16),drBroad); diffuseColor.rgb=mix(diffuseColor.rgb,drOchre,drOx); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.023,0.018,0.014),drDark*0.92); float drFlake=smoothstep(0.56,0.83,drNoise(drP*vec3(48.,63.,48.))*0.69+drGrain*.31)*drBurn; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.57,0.55,0.50),drFlake*0.65);';
   }
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>'+layer);
   if(isShield)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(0.45,0.075,0.008)*uDragonGlow*uDragonGlow*0.34;');
  };
  m.customProgramCacheKey=()=>key+'-dragon-return-3-'+(isShield?'shield':'shell')+(isTile?'-tile':'');m.needsUpdate=true;o.material=m;entries.push({o,m,base,target,isShield});
 });
 const existing=new Set(restorable.map(a=>a.o));
 upper.traverse(o=>{if(!o.isMesh||existing.has(o))return;let n=o,names=[];while(n&&n!==upper){names.push(n.name);n=n.parent;}const path=names.join('/');if(/DragonCabin_Interior|Astronaut/i.test(path))cabin.push({o,visible:o.visible});else if(/V13_visual_junction_trim|trunk|crew_adapter_join/i.test(path)){const a={o,visible:o.visible};hidden.push(a);restorable.push(a);}});
 const group=new T.Group();group.name='V60_return_effects';group.position.copy(frame);group.visible=false;body.add(group);
 // Optical proxy: a rounded detached shock layer and a turbulent wake,
 // integrated through a bounded volume. No fluid-chemistry prediction.
 // Coordinates are normalized by capsule radius and height.
 const clock={value:0};
 const plasmaSize=new T.Vector3(r*3.9,height*2.45,r*3.9);
 const geo=new T.BoxGeometry(plasmaSize.x,plasmaSize.y,plasmaSize.z);
 const plasmaMat=gpu?new T.MeshBasicMaterial({color:0xff7327,transparent:true,opacity:0,depthWrite:false,side:T.FrontSide}):new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.FrontSide,blending:T.NormalBlending,toneMapped:false,
 uniforms:{strength:u.glow,clock,extent:{value:plasmaSize},shape:{value:new T.Vector2(r,height)}},
 vertexShader:'varying vec3 vLocal,vEye;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){vLocal=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
 fragmentShader:'varying vec3 vLocal,vEye;uniform float strength,clock;uniform vec3 extent;uniform vec2 shape;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nfloat hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}\nvoid main(){\n#include <logdepthbuf_fragment>\nvec3 dir=normalize(vLocal-vEye);vec3 safeDir=sign(dir+vec3(1e-8))*max(abs(dir),vec3(1e-5));vec3 q0=(-extent*.5-vEye)/safeDir,q1=(extent*.5-vEye)/safeDir;vec3 lo=min(q0,q1),hi=max(q0,q1);float enter=max(0.,max(lo.x,max(lo.y,lo.z))),leave=min(hi.x,min(hi.y,hi.z));if(leave<=enter||strength<.015)discard;float ds=(leave-enter)/32.;vec4 acc=vec4(0.);for(int i=0;i<32;i++){vec3 p=(vEye+dir*(enter+(float(i)+.5)*ds))/vec3(shape.x,shape.y,shape.x);p.y+=.77;float rho=length(p.xz);float y=p.y;float ang=atan(p.z,p.x);float n=noise3(p*vec3(6.,9.,6.)+vec3(0.,-clock*.65,0.));float f=noise3(p*vec3(15.,23.,15.)+vec3(0.,-clock*1.9,0.));float turbulence=(n-.5)*.19+(f-.5)*.07;float front=-.13+.21*pow(clamp(rho/1.25,0.,1.6),2.);float nose=exp(-pow((y-front+turbulence*.21)/(.045+.028*strength),2.))*exp(-pow(rho/1.25,5.));float shoulderRadius=1.14+.10*sin(y*4.)+turbulence;float shoulder=exp(-pow((rho-shoulderRadius)/.14,2.))*smoothstep(-.06,.07,y)*(1.-smoothstep(.35,.80,y));float wakeRadius=max(.13,1.17-.51*max(0.,y-.30))+turbulence;float streak=pow(.5+.5*sin(ang*13.+n*6.+y*4.-clock*2.),2.);float wake=exp(-pow((rho-wakeRadius)/(.22+.07*n),2.))*smoothstep(.12,.4,y)*(1.-smoothstep(1.1,1.92,y))*(.23+.77*n)*(.3+.7*streak);float density=(nose*2.5+shoulder*1.2+wake*.53)*strength;float alpha=1.-exp(-density*ds/max(.1,shape.x)*1.85);vec3 c=mix(vec3(.65,.105,.055),vec3(1.,.49,.20),clamp(nose*.83+shoulder*.28,0.,1.));c=mix(c,vec3(.87,.91,1.),clamp(nose*strength*.57,0.,.58));c=mix(c,vec3(.34,.16,.38),wake*.24);c*=.82+.26*f;acc.rgb+=(1.-acc.a)*c*alpha;acc.a+=(1.-acc.a)*alpha;if(acc.a>.98)break;}if(acc.a<.004)discard;gl_FragColor=vec4(acc.rgb/max(acc.a,.001),acc.a);\n#include <colorspace_fragment>\n}'});
 // Native WebGPU keeps a compact rounded fallback, not a visible box.
 const plasma=new T.Mesh(gpu?new T.SphereGeometry(1,32,16):geo,plasmaMat);
 if(gpu){plasma.scale.set(r*1.12,height*.21,r*1.12);plasma.position.y=-height*.03;}else plasma.position.y=height*.77;
 plasma.name='V60_return_plasma_glow';plasma.frustumCulled=false;plasma.renderOrder=6;plasma.userData.returnEffect=true;group.add(plasma);
 const light=new T.PointLight(0xff6420,0,r*5,2);light.position.y=-.15*height;group.add(light);
 const mobile=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4);
 const fragmentRoot=new T.Group();fragmentRoot.name='V60_return_original_geometry_fragments';fragmentRoot.visible=false;body.add(fragmentRoot);
 const fragments=[],sources=[],hiddenSet=new Set(hidden.map(a=>a.o)),cutMap=new Map(cut.map(a=>[a.o,a]));
 const wakeMax=mobile?96:256,tw=32,th=128,alpha=new Uint8Array(tw*th*4);
 for(let j=0;j<th;j++)for(let i=0;i<tw;i++){
  const t=j/(th-1),x=(i/(tw-1)-.5)*2,spread=.58+.40*Math.sin(Math.PI*Math.min(1,t*1.4));
  const across=Math.exp(-Math.pow(x/Math.max(.08,spread),2)*4.5),along=Math.pow(1-t,1.65)*Math.min(1,t*14);
  const grain=.75+.25*hash(i+1,j+1);
  alpha.set([255,255,255,Math.round(155*across*along*grain)],(j*tw+i)*4);
 }
 const wakeMap=new T.DataTexture(alpha,tw,th,T.RGBAFormat);wakeMap.needsUpdate=true;wakeMap.magFilter=T.LinearFilter;wakeMap.minFilter=T.LinearFilter;wakeMap.wrapS=wakeMap.wrapT=T.ClampToEdgeWrapping;
 const wakeMat=new T.MeshBasicMaterial({map:wakeMap,transparent:true,opacity:.42,depthWrite:false,blending:T.NormalBlending,side:T.DoubleSide,toneMapped:false});
 // Two crossed, soft tapered ribbons, UV head at the fragment and tail
 // downstream. No opaque solid cone or white additive spike.
 const wakeGeo=new T.BufferGeometry(),wp=[],wu=[],wi=[];
 for(let j=0;j<2;j++){const base=wp.length/3;for(const [x,y,u,v] of [[-.5,-.5,0,0],[.5,-.5,1,0],[.5,.5,1,1],[-.5,.5,0,1]]){wp.push(j?0:x,y,j?x:0);wu.push(u,v);}wi.push(base,base+1,base+2,base,base+2,base+3);}
 wakeGeo.setAttribute('position',new T.Float32BufferAttribute(wp,3));wakeGeo.setAttribute('uv',new T.Float32BufferAttribute(wu,2));wakeGeo.setIndex(wi);wakeGeo.computeBoundingBox();
 const wakes=new T.InstancedMesh(wakeGeo,wakeMat,wakeMax);
 wakes.userData.returnEffect=true;
 wakes.name='V60_return_individual_fragment_wakes';wakes.count=0;wakes.visible=false;wakes.frustumCulled=false;wakes.renderOrder=7;fragmentRoot.add(wakes);
 const deform=new T.Matrix4(),wakeCandidates=[],cloudCandidates=[];
 const dummy=new T.Object3D(),rotation=new T.Matrix4(),shift=new T.Matrix4(),euler=new T.Euler(),color=new T.Color(),tail=new T.Vector3(),flow=new T.Vector3(0,1,0),childRotation=new T.Matrix4(),childShift=new T.Matrix4(),childCenter=new T.Vector3(),childOffset=new T.Vector3();
 let wasActive=false,last=null,built=false,activeCount=0,activeWakes=0,originalHidden=0,counts={},sourceTriangles=0,omittedInterior=0,maxTravel=0;
 let secondaryTotal=0,secondaryVisible=0,visibleFragments=0,visibleKinds={},cloudCount=0,deformedCount=0,cloudLevel=0;
 let fine=null;const fineAge={value:0},fineHeat={value:0},fineCount=mobile?4096:24576;

 // Fragment-centered soft emission puffs. Their centers follow source
 // geometry, not the old capsule envelope. The shader faces the camera
 // and fades radially; no fixed intact-capsule silhouette survives.
 const cloudMax=mobile?28:72,cloudFade={value:0},cloudClock={value:0};
 const cloudMat=gpu?null:new T.ShaderMaterial({uniforms:{fade:cloudFade,clock:cloudClock},transparent:true,depthWrite:false,blending:T.NormalBlending,toneMapped:false,
 vertexShader:'varying vec2 p;varying vec3 tint;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){p=uv*2.-1.;tint=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\n tint=instanceColor;\n#endif\n vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
 fragmentShader:'varying vec2 p;varying vec3 tint;uniform float fade,clock;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nfloat h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}\nfloat n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\nvoid main(){\n#include <logdepthbuf_fragment>\nfloat r=length(p);float turbulence=n(p*7.+vec2(clock*.51,-clock*.32))*.65+n(p*15.-clock*.7)*.35;float envelope=pow(max(0.,1.-r),2.2);float a=fade*envelope*(.23+.77*turbulence)*.23;if(a<.002)discard;vec3 c=mix(vec3(.22,.075,.095),tint,clamp(envelope*1.7+turbulence*.28,0.,1.));gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}'});
 const cloudMesh=cloudMat?new T.InstancedMesh(new T.PlaneGeometry(1,1),cloudMat,cloudMax):null;
 if(cloudMesh){cloudMesh.name='V60_return_fragment_emission_cloud';cloudMesh.userData.returnEffect=true;cloudMesh.frustumCulled=false;cloudMesh.renderOrder=6;cloudMesh.count=0;cloudMesh.visible=false;fragmentRoot.add(cloudMesh);}
 function addWake(pos,radial,size,dt,heat,seed){if(dt>.015&&heat>.022&&size>.035)wakeCandidates.push({pos:pos.clone(),radial,size,heat,seed,score:heat*Math.sqrt(size)});}

 function build(){
  if(built)return;built=true;body.updateWorldMatrix(true,true);
  const sourceList=[];
  for(const a of [...restorable,...cabin]){
   const o=a.o;if(hiddenSet.has(o)||(!cabin.includes(a)&&!a.visible)||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)continue;
   if(/astronaut|parachute|solar|exhaust|flame|plume|educational_display|illustrative_volume|avionics_exhibit|display_ring/i.test(o.name))continue;
   const isCabin=cabin.includes(a),isShield=/heat.?shield|ablator|pica/i.test(o.name);
   // Use the original clipped exterior and actual cabin components. Do
   // not include crew figures or the already detached trunk.
   const clipped=cutMap.get(o)?.clipped;if(clipped?.hidden)continue;
   const geo=clipped?.geometry||o.geometry,matrix=body.matrixWorld.clone().invert().multiply(o.matrixWorld);
   if(!geo.boundingBox)geo.computeBoundingBox();
   const bb=geo.boundingBox.clone().applyMatrix4(matrix),size=bb.getSize(new T.Vector3()).length();
   if(!Number.isFinite(size)||size<.008||(!isShield&&!isCabin&&bb.max.y<y-.025))continue;
   const kind=isShield?'shield':isCabin?'interior':/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|ceramic|shell/i.test(o.name)?'shell':'hardware';
   const mode=isShield?'shield':kind==='shell'&&size>r*.65?'shell':isCabin&&size>r*1.15?'shell':'whole';
   sourceList.push({o,a,geo,matrix,size,kind,mode});
  }
  // Retain every exterior source mesh; bound only small cabin accessories.
  // Large cabin fixtures are prioritized over decorative screws.
  const interior=sourceList.filter(s=>s.kind==='interior').sort((a,b)=>b.size-a.size);
  const keep=new Set(interior.slice(0,mobile?96:360));omittedInterior=Math.max(0,interior.length-keep.size);
  for(const s of sourceList){
   if(s.kind==='interior'&&!keep.has(s))continue;
   const pieces=partitionGeometry(T,s.geo,s.matrix,frame,r,height,s.mode);
   if(!pieces.length)continue;sources.push(s);
   for(const piece of pieces){
    const id=fragments.length+1,material=Array.isArray(s.o.material)?s.o.material[piece.materialIndex]:s.o.material;if(!material){piece.geometry.dispose();continue;}
    const mesh=new T.Mesh(piece.geometry,material);mesh.name='V60_return_fragment_'+s.kind+'_'+id+'_'+s.o.name;
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.castShadow=s.kind!=='shield';mesh.receiveShadow=true;mesh.visible=false;
    mesh.userData.returnFragment={source:s.o.name,kind:s.kind,triangles:piece.triangles};fragmentRoot.add(mesh);
    const center=piece.center,radial=new T.Vector3(center.x-frame.x,0,center.z-frame.z);if(radial.lengthSq()<1e-8)radial.set(Math.cos(id),0,Math.sin(id));radial.normalize();
    const release=s.kind==='shield'?.03+hash(id,4)*.65:s.kind==='shell'?.25+hash(id,4)*1.30:s.kind==='hardware'?.65+hash(id,4)*1.15:1.05+hash(id,4)*1.20;
    fragments.push({...piece,mesh,source:s,kind:s.kind,release,radial,seed:id,position:center.clone()});
    counts[s.kind]=(counts[s.kind]||0)+1;sourceTriangles+=piece.triangles;
   }
  }
  // Secondary pieces partition the same original triangles. The parent is
  // replaced, never rendered simultaneously, at a continuous visual split.
  const candidates=fragments.filter(f=>f.kind==='shell'&&f.size>r*.23&&f.triangles>=48).sort((a,b)=>b.size-a.size).slice(0,mobile?18:58);
  for(const f of candidates){
   const parts=partitionGeometry(T,f.geometry,f.source.matrix,f.center,r,height,'secondary');
   if(parts.length<2){for(const q of parts)q.geometry.dispose();continue;}
   f.splitAt=f.release+1.1+hash(f.seed,30)*2.5;f.children=[];
   for(const q of parts){const mesh=new T.Mesh(q.geometry,f.mesh.material);mesh.name=f.mesh.name+'_secondary_'+f.children.length;mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.visible=false;mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.returnFragment={source:f.source.o.name,kind:'shell',triangles:q.triangles,secondary:true};fragmentRoot.add(mesh);const offset=q.center.clone().sub(f.center),direction=offset.clone();if(direction.lengthSq()<1e-8)direction.copy(f.radial);direction.normalize();f.children.push({...q,mesh,offset,direction});secondaryTotal++;}
  }
 }

 // GPU point layer samples real fragment vertices as its origins. The
 // original large mesh pieces remain independent visible objects. The
 // point layer is an artistic fine-ceramic-dust approximation.
 function buildFine(){
  if(gpu||!fragments.length)return;
  const selected=fragments.filter(f=>f.kind==='shield'||f.kind==='shell');if(!selected.length)return;
  const p=new Float32Array(fineCount*3),v=new Float32Array(fineCount*3),a=new Float32Array(fineCount*3),vec=new T.Vector3();
  for(let i=0;i<fineCount;i++){
   const f=selected[Math.floor(hash(i+1,19)*selected.length)],attr=f.geometry.attributes.position,id=Math.min(attr.count-1,Math.floor(hash(i+1,20)*attr.count));
   vec.fromBufferAttribute(attr,id).applyMatrix4(f.source.matrix);p.set(vec.toArray(),i*3);
   const angle=hash(i+1,21)*Math.PI*2,spread=.12+hash(i+1,22)*1.2;
   v.set([(f.radial.x*.45+Math.cos(angle)*spread)*r,(.32+hash(i+1,23)*.70)*height,(f.radial.z*.45+Math.sin(angle)*spread)*r],i*3);
   a.set([f.release+.08+hash(i+1,24)*.9,.25+hash(i+1,25)*1.15,hash(i+1,26)],i*3);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('eject',new T.BufferAttribute(v,3));g.setAttribute('seedData',new T.BufferAttribute(a,3));
  // Uniform elapsed-time update: no per-particle JS work on each frame.
  const m=new T.ShaderMaterial({uniforms:{age:fineAge,heat:fineHeat},transparent:true,depthWrite:false,blending:T.NormalBlending,vertexShader:'attribute vec3 eject,seedData;uniform float age,heat;varying float alive,temperature,grain;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){float dt=max(0.,age-seedData.x);alive=step(seedData.x,age)*exp(-dt*(.22+seedData.z*.30));temperature=heat*exp(-dt*(.8+seedData.z));grain=seedData.z;vec3 p=position+eject*(dt+dt*dt*.025);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(seedData.y*55./max(1.,-mv.z),.6,3.5)*step(.015,alive);\n#include <logdepthbuf_vertex>\n}',fragmentShader:'varying float alive,temperature,grain;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main(){\n#include <logdepthbuf_fragment>\nfloat a=max(0.,1.-length(gl_PointCoord-.5)*2.);if(a<.02||alive<.015)discard;vec3 cold=mix(vec3(.19,.17,.15),vec3(.52,.46,.36),grain);vec3 hot=mix(vec3(.91,.29,.035),vec3(1.,.78,.33),temperature);gl_FragColor=vec4(mix(cold,hot,temperature),a*alive*.67);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  fine=new T.Points(g,m);fine.name='V60_return_fine_debris';fine.frustumCulled=false;fine.renderOrder=8;fragmentRoot.add(fine);
 }

 function set(snapshot){
  const active=!!snapshot,broken=snapshot?.failure==='thermal-breakup',age=broken?Math.max(0,snapshot.t-snapshot.failedAt):0;
  const loss=broken?clamp(age/3):active?clamp((.12-snapshot.shieldRemaining)/.12)*.60:0;
  if(active){for(const a of hidden)a.o.visible=false;for(const a of cut){if(!a.clipped&&!wasActive)a.clipped=clipVisualGeometry(T,a.original,a.matrix,y-.008);if(a.clipped){a.o.geometry=a.clipped.geometry;if(a.clipped.hidden)a.o.visible=false;}}}
  if(!active&&wasActive){for(const a of [...restorable,...cabin])a.o.visible=a.visible;for(const a of cut)a.o.geometry=a.original;}
  u.burn.value=clamp(snapshot?.stain||0);u.glow.value=clamp(snapshot?.glow||0);
  // The source shield is replaced by geometric segments at failure.
  // Do not discard the detached tile geometry in its material shader.
  u.loss.value=broken?0:loss;u.mode.value=active?1:0;
  if(gpu){for(const a of entries)a.m.color.copy(a.base).lerp(a.target,u.burn.value*(a.isShield?.45:.78));plasmaMat.opacity=u.glow.value*.21;}
  clock.value=snapshot?.t||0;
  group.visible=active&&!broken&&u.glow.value>.01;plasma.visible=group.visible;
  light.intensity=group.visible?u.glow.value*u.glow.value*48:0;
  fragmentRoot.visible=!!broken;wakes.visible=false;wakes.count=0;activeCount=0;activeWakes=0;originalHidden=0;maxTravel=0;secondaryVisible=0;visibleFragments=0;visibleKinds={};cloudCount=0;deformedCount=0;cloudLevel=0;wakeCandidates.length=0;cloudCandidates.length=0;if(cloudMesh){cloudMesh.count=0;cloudMesh.visible=false;}
  if(broken){
   build();if(!fine&&!gpu)buildFine();
   for(const a of [...restorable,...cabin]){a.o.visible=false;originalHidden++;}
   // At t=0 the source-derived pieces occupy their original locations.
   // Their independent release/tumble is driven by simulation elapsed time,
   // with different visually tuned inertia and cooling for different sizes.
   for(const f of fragments){
    const id=f.seed,{dt,spread,lag,curl,bend}=fragmentMotion(age,f.release,f.size,id,r,height);
    f.position.copy(f.center).addScaledVector(f.radial,spread);f.position.x-=f.radial.z*curl;f.position.z+=f.radial.x*curl;f.position.y+=lag;
    euler.set(dt*(.30+hash(id,3)),dt*(hash(id,5)-.5)*1.9,dt*(hash(id,6)-.5)*1.8);
    rotation.makeRotationFromEuler(euler);
    if(f.kind==='shell'&&dt>.001){deform.set(1+bend*.13,bend*(hash(id,15)-.5),0,0,bend*.18,1-bend*.24,bend*(hash(id,16)-.5),0,0,bend*.17,1+bend*.08,0,0,0,0,1);rotation.multiply(deform);deformedCount++;}
    f.mesh.matrix.makeTranslation(f.position.x,f.position.y,f.position.z).multiply(rotation).multiply(shift.makeTranslation(-f.center.x,-f.center.y,-f.center.z)).multiply(f.source.matrix);
    f.mesh.matrixWorldNeedsUpdate=true;const split=!!f.children&&age>=f.splitAt;f.mesh.visible=!split;maxTravel=Math.max(maxTravel,f.position.distanceTo(f.center));
    if(!split){visibleFragments++;visibleKinds[f.kind]=(visibleKinds[f.kind]||0)+1;if(dt>.0001)activeCount++;}
    if(f.children){for(let k=0;k<f.children.length;k++){const child=f.children[k];child.mesh.visible=split;if(!split)continue;
     const elapsed=age-f.splitAt;childCenter.copy(child.offset).applyMatrix4(rotation).add(f.position);childOffset.copy(child.direction).transformDirection(rotation).multiplyScalar(elapsed*r*(.09+hash(id+k,31)*.22));childCenter.add(childOffset);
     childRotation.makeRotationFromEuler(new T.Euler(elapsed*(hash(id+k,32)-.5),elapsed*(hash(id+k,33)-.5)*2,elapsed*(hash(id+k,34)-.5)*1.8)).multiply(rotation);
     child.mesh.matrix.makeTranslation(childCenter.x,childCenter.y,childCenter.z).multiply(childRotation).multiply(childShift.makeTranslation(-child.center.x,-child.center.y,-child.center.z)).multiply(f.source.matrix);child.mesh.matrixWorldNeedsUpdate=true;
     maxTravel=Math.max(maxTravel,childCenter.distanceTo(child.center));secondaryVisible++;visibleFragments++;visibleKinds.shell=(visibleKinds.shell||0)+1;activeCount++;addWake(childCenter,f.radial,child.size,elapsed,wakeStrength(u.glow.value,dt,child.size),id+k*.1);
    }}
    const heat=wakeStrength(u.glow.value,dt,f.size);
    if(!split)addWake(f.position,f.radial,f.size,dt,heat,id);
    if((f.kind==='shell'||f.kind==='shield')&&f.size>.09)cloudCandidates.push(f);
   }
   // Rank by heat and projected fragment size instead of array order.
   wakeCandidates.sort((a,b)=>b.score-a.score||a.seed-b.seed);
   for(const f of wakeCandidates.slice(0,wakeMax)){
    const heat=f.heat,w=Math.min(r*.33,Math.max(.025,f.size*.43)),length=Math.min(height*.76,Math.max(w*1.7,f.size*(.5+heat*1.8)));
    const axis=new T.Vector3(f.radial.x*.26,1,f.radial.z*.26).normalize();tail.copy(f.pos).addScaledVector(axis,length*.48);
    dummy.position.copy(tail);dummy.quaternion.setFromUnitVectors(flow,axis);dummy.scale.set(w*Math.sqrt(heat),length,w*Math.sqrt(heat));dummy.updateMatrix();
    wakes.setMatrixAt(activeWakes,dummy.matrix);color.setRGB(.47+heat*.40,.085+heat*.34,.034+heat*.14);wakes.setColorAt(activeWakes,color);activeWakes++;
   }
   cloudLevel=cloudStrength(u.glow.value,age);cloudFade.value=cloudLevel;cloudClock.value=snapshot.t;
   if(cloudMesh&&cloudLevel>.015&&cloudCandidates.length){
    const count=Math.min(cloudMax,cloudCandidates.length);
    for(let i=0;i<count;i++){
     const f=cloudCandidates[Math.min(cloudCandidates.length-1,Math.floor((i+.5)*cloudCandidates.length/count))],size=Math.max(r*.16,Math.min(r*.73,f.size*.68))*(1+age*.12);
     dummy.position.copy(f.position).addScaledVector(flow,size*(.30+age*.15));dummy.quaternion.identity();dummy.scale.set(size*(.85+hash(i+1,41)*.7),size*(1.05+hash(i+1,42)*.7),1);dummy.updateMatrix();cloudMesh.setMatrixAt(i,dummy.matrix);color.setRGB(.80+hash(i+1,43)*.18,.22+hash(i+1,44)*.23,.07+hash(i+1,45)*.15);cloudMesh.setColorAt(i,color);
    }
    cloudCount=count;cloudMesh.count=count;cloudMesh.visible=true;cloudMesh.instanceMatrix.needsUpdate=true;if(cloudMesh.instanceColor)cloudMesh.instanceColor.needsUpdate=true;
   }
   wakes.count=activeWakes;wakes.visible=activeWakes>0;wakes.instanceMatrix.needsUpdate=true;if(wakes.instanceColor)wakes.instanceColor.needsUpdate=true;
  }else if(built){for(const f of fragments){f.mesh.visible=false;for(const c of f.children||[])c.mesh.visible=false;}}
  fineAge.value=age;fineHeat.value=u.glow.value;if(fine)fine.visible=!!broken&&age>.1;
  last=snapshot;wasActive=active;return report();
 }
 const report=()=>({surfaceMeshes:entries.length,clippedMeshes:cut.filter(a=>a.clipped&&a.clipped.geometry!==a.original).length,hiddenTrunkMeshes:hidden.length,plasmaVisible:plasma.visible&&group.visible,fragmentCount:fragmentRoot.visible?visibleFragments:0,primaryFragments:fragmentRoot.visible?fragments.length:0,secondaryFragments:secondaryVisible,secondaryCapacity:secondaryTotal,detachedFragments:activeCount,fragmentKinds:fragmentRoot.visible?{...visibleKinds}:{},sourceTriangles:fragmentRoot.visible?sourceTriangles:0,originalHidden,wakeCount:activeWakes,cloudCount,cloudLevel,deformedCount,plasmaModel:gpu?'rounded fallback':'32-step optical volume',wakeModel:'soft crossed ribbons',fineDebrisCount:fine?.visible?fineCount:0,maxTravel,omittedInterior,shader:gpu?'uniform color fallback':'spatial weathering',stain:u.burn.value,glow:u.glow.value,loss:u.loss.value});
 return {set,report,section,body,capsuleCenter,reset:()=>set(null)};
}
root.UniverseReturnVisual={attach,clipVisualGeometry,partitionGeometry,fragmentAge,wakeStrength,fragmentMotion,cloudStrength,createReturnSky};
})(typeof window!=='undefined'?window:globalThis);