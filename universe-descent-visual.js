/* Close terrain and fictional generic lander render adapters. SI metres.
   Geometry uses measured global DEM samples, not invented local obstacles. */
(function(root){'use strict';
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function dir(lat,lon){const a=lat*rad,b=(lon+180)*rad;return [-Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a)];}
function geo(p){return {lat:Math.asin(clamp(p[1],-1,1))/rad,lon:((Math.atan2(p[2],-p[0])/rad+360)%360)-180};}
function surface(id,dem,lat,lon){
 const R=root.UniverseRealism,b=R.BODIES[id],u=dir(lat,lon),eq=(b.equatorialRadiusKm||b.radiusKm)*1000,pol=(b.polarRadiusKm||b.radiusKm)*1000;
 const r=1/Math.sqrt((u[0]**2+u[2]**2)/eq**2+u[1]**2/pol**2),raw=R.sampleGlobalDem(dem,lat,lon);
 if(!Number.isFinite(raw))return null;
 const h=id==='earth'?Math.max(0,raw):raw;return u.map(v=>v*(r+h));
}
function patchData(id,dem,lat,lon,span=100000,n=65){
 const b=root.UniverseRealism.BODIES[id],center=surface(id,dem,lat,lon);if(!center)return null;
 const radius=b.radiusKm*1000,a=lat*rad,o=lon*rad,positions=[],uv=[],indices=[];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i/(n-1)-.5)*span,z=(j/(n-1)-.5)*span,d=Math.hypot(x,z)/radius,bearing=Math.atan2(x,-z);
  const la=Math.asin(clamp(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(bearing),-1,1)),lo=o+Math.atan2(Math.sin(bearing)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(la));
  const p=surface(id,dem,la/rad,lo/rad);if(!p)return null;
  positions.push(...p.map((v,k)=>v-center[k]));uv.push((lo/rad+180)/360,la/rad/180+.5);
 }
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;indices.push(a,c,b,b,c,d);}
 return {center,positions,uv,indices,span,n,lat,lon};
}
function makeTerrain(T,data,sourceMaterial){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=sourceMaterial.clone();m.side=T.DoubleSide;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2;
 if(m.map){m.map=m.map.clone();m.map.wrapS=T.RepeatWrapping;m.map.needsUpdate=true;}
 const mesh=new T.Mesh(g,m);mesh.name='Measured curved near-ground patch';mesh.frustumCulled=false;mesh.receiveShadow=true;
 return {mesh,data,dispose(){g.dispose();if(m.map&&m.map!==sourceMaterial.map)m.map.dispose();m.dispose();mesh.removeFromParent();}};
}

async function makeRegisteredPhoto(T,id,dem,sourceMaterial){
 const survey=dem?.localSurvey;if(!survey||!['moon','mars'].includes(id)||!survey.albedo)return null;
 let image=survey.albedo,source=survey.albedoSource||image,nativeMPerPixel=id==='moon'?1:5,span=680;
 if(id==='mars')try{const response=await fetch('assets/terrain/mars-hirise-site.json');if(response.ok){const m=await response.json();if(m.siteLatitude===survey.latitude&&m.siteLongitude===survey.longitude&&m.span===680&&m.nativeMPerPixel<=.3){image=m.image;source=m.source;nativeMPerPixel=m.nativeMPerPixel;}}}catch(e){console.warn('HiRISE descent imagery unavailable',e.message);}
 const data=patchData(id,dem,survey.latitude,survey.longitude,span,65);if(!data)return null;
 for(let j=0;j<data.n;j++)for(let i=0;i<data.n;i++){const k=(j*data.n+i)*2;data.uv[k]=i/(data.n-1);data.uv[k+1]=1-j/(data.n-1);}
 const patch=makeTerrain(T,data,sourceMaterial),m=patch.mesh.material;
 try{
  const tex=await new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/'+image,ok,undefined,bad));
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
  if(m.map&&m.map!==sourceMaterial.map)m.map.dispose();m.map=tex;m.color?.set(0xffffff);m.vertexColors=false;
  // Feather only the edge of the registered photographic crop. No texture
  // repetition or invented survey features outside the observed footprint.
  const n=64,mask=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const edge=Math.min(x,y,n-1-x,n-1-y)/(n-1),a=Math.round(255*clamp(edge/.09,0,1)),k=(y*n+x)*4;mask[k]=mask[k+1]=mask[k+2]=a;mask[k+3]=255;}
  const alpha=new T.DataTexture(mask,n,n,T.RGBAFormat);alpha.needsUpdate=true;alpha.magFilter=T.LinearFilter;alpha.minFilter=T.LinearFilter;
  m.alphaMap=alpha;m.transparent=true;m.depthWrite=false;m.polygonOffsetFactor=-4;m.polygonOffsetUnits=-4;m.needsUpdate=true;
  patch.mesh.renderOrder=4;patch.mesh.name='Registered '+id+' local photographic crop';
  const dispose=patch.dispose;patch.dispose=()=>{alpha.dispose();dispose();};
  patch.photo={source,spanM:span,nativeMPerPixel,latitude:survey.latitude,longitude:survey.longitude};return patch;
 }catch(e){patch.dispose();throw e;}
}
function makeLander(T){
 const group=new T.Group();group.name='Universe generic powered lander (fictional)';
 const metal=new T.MeshStandardMaterial({color:0xadb1b5,metalness:.72,roughness:.32}),dark=new T.MeshStandardMaterial({color:0x272c32,metalness:.55,roughness:.45}),foil=new T.MeshStandardMaterial({color:0xb69a54,metalness:.65,roughness:.48}),white=new T.MeshStandardMaterial({color:0xe3e4df,metalness:.18,roughness:.55}),glass=new T.MeshStandardMaterial({color:0x172c3d,metalness:.65,roughness:.15});
 function mesh(g,m,x,y,z){const o=new T.Mesh(g,m);o.position.set(x,y,z);group.add(o);o.castShadow=true;o.receiveShadow=true;return o;}
 function rod(a,b,r,m=metal){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),c=A.clone().add(B).multiplyScalar(.5);const q=mesh(new T.CylinderGeometry(r,r,d.length(),8),m,c.x,c.y,c.z);q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return q;}
 mesh(new T.CylinderGeometry(1.85,2.1,1.3,24),foil,0,1.25,0);
 mesh(new T.CylinderGeometry(1.2,1.6,2.0,32),white,0,2.9,0);mesh(new T.CylinderGeometry(.65,1.2,.55,32),white,0,4.17,0);
 const frame=new T.MeshStandardMaterial({color:0x68737e,metalness:.45,roughness:.48}),insulation=new T.MeshStandardMaterial({color:0xc2a665,metalness:.43,roughness:.58});
 for(const [y,radius] of [[.62,2.08],[1.9,1.85],[2.03,1.57],[3.87,1.21],[4.43,.65]])mesh(new T.TorusGeometry(radius,.036,8,48),frame,0,y,0).rotation.x=Math.PI/2;
 // Real modeled fictional assembly hardware: seams, blanket panels, fasteners,
 // service piping and attachment lugs; no changes to the original Dragon.
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
  rod([2.08*c,.65,2.08*s],[1.86*c,1.86,1.86*s],.017,dark);
  for(const [y,r] of [[.72,2.07],[1.82,1.87],[2.08,1.56],[3.8,1.23]])mesh(new T.SphereGeometry(.028,6,4),frame,r*c,y,r*s);
  if(i%2===0){const p=mesh(new T.BoxGeometry(.35,.88,.035),insulation,1.96*c,1.22,1.96*s);p.rotation.y=Math.PI/2-a;p.rotation.x=-.12*Math.sin(a);p.rotation.z=.12*Math.cos(a);}
 }
 for(let i=0;i<8;i++){const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a);rod([1.53*c,2.14,1.53*s],[1.23*c,3.78,1.23*s],.014,frame);}

 mesh(new T.CylinderGeometry(.65,.65,.15,16),dark,0,4.51,0);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,c=Math.cos(a),s=Math.sin(a);
  mesh(new T.SphereGeometry(.68,16,12),metal,1.42*c,1.6,1.42*s);
  const w=mesh(new T.BoxGeometry(.79,.58,.1),frame,1.4*c,3.26,1.4*s);w.rotation.y=Math.PI/2-a;
  const pane=mesh(new T.BoxGeometry(.68,.47,.065),glass,1.46*c,3.26,1.46*s);pane.rotation.y=Math.PI/2-a;
  const hatch=mesh(new T.BoxGeometry(.48,.8,.085),white,1.49*Math.cos(a+.39),2.7,1.49*Math.sin(a+.39));hatch.rotation.y=Math.PI/2-a-.39;
  rod([1.7*c,1.86,1.7*s],[1.66*c,2.16,1.66*s],.055,frame);
  rod([2.28*c,.72,2.28*s],[2.92*c,.19,2.92*s],.095,frame);
  mesh(new T.SphereGeometry(.14,12,8),dark,1.65*c,1.15,1.65*s);
  mesh(new T.SphereGeometry(.12,12,8),frame,2.8*c,.37,2.8*s);
  rod([1.65*c,1.15,1.65*s],[3.02*c,.16,3.02*s],.12);rod([1.7*c,1.85,1.7*s],[2.8*c,.37,2.8*s],.075,dark);
  mesh(new T.CylinderGeometry(.34,.52,.14,16),dark,3.02*c,.08,3.02*s);
  for(let j=0;j<3;j++){const q=a+(j-1)*.22;rod([1.9*Math.cos(q),1.0,1.9*Math.sin(q)],[1.9*Math.cos(q),1.8,1.9*Math.sin(q)],.035,dark);}
 }
 const engine=mesh(new T.CylinderGeometry(.28,.65,.75,24,1,true),dark,0,.64,0);engine.name='Main engine bell';
 for(let i=0;i<5;i++)mesh(new T.TorusGeometry(.34+i*.065,.035,8,24),metal,0,.92-i*.13,0).rotation.x=Math.PI/2;
 rod([.35,4.45,0],[.35,5.18,0],.025);mesh(new T.SphereGeometry(.07,8,8),metal,.35,5.18,0);
 const exhaust=new T.Group();exhaust.name='Thrust-driven exhaust proxy';exhaust.position.y=.25;group.add(exhaust);
 // Nested translucent axial slices soften the plume instead of drawing
 // one opaque cone. This is a visualization, not combustion CFD.
 const layers=[];for(let i=0;i<18;i++){const t=i/18,r=.25+.21*Math.sin(Math.PI*t)+.17*t,m=new T.MeshBasicMaterial({color:i<3?0xffefd2:i<9?0xffae72:0x9bb4ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});const o=new T.Mesh(new T.CylinderGeometry(r,r*.98,1/18,24,1,true),m);o.position.y=-(i+.5)/18;exhaust.add(o);layers.push({o,t});}
 const coreMat=new T.MeshBasicMaterial({color:0xfffff2,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
 const core=new T.Mesh(new T.CylinderGeometry(.19,.065,.35,20,1,true),coreMat);core.position.y=-.175;exhaust.add(core);
 function pose(l,profile,stopped=false){const throttle=stopped?0:clamp((l.thrustN||0)/profile.thrustN,0,1);exhaust.visible=throttle>.001;const length=(l.id==='moon'?5:3)*Math.sqrt(throttle);exhaust.scale.set((l.id==='moon'?1.6:1)+throttle*.35,Math.max(.001,length), (l.id==='moon'?1.6:1)+throttle*.35);
  for(const {o,t} of layers)o.material.opacity=throttle*.20*Math.pow(1-t,1.7);
  coreMat.opacity=throttle*.45;
  return {throttle,exhaustVisible:exhaust.visible,meshCount:group.children.length,geometry:'fictional realtime mesh; not a flight-qualified design',plume:'translucent visual proxy, not CFD'};}
 return {group,pose};
}
root.UniverseDescentVisual={dir,geo,surface,patchData,makeTerrain,makeRegisteredPhoto,makeLander};
})(typeof window==='undefined'?globalThis:window);
