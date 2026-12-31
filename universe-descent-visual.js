/* Close terrain and fictional generic lander render adapters. SI metres.
   Geometry uses measured global DEM samples, not invented local obstacles. */
(function(root){'use strict';
const rad=Math.PI/180,clamp=(x,a,b)=>x!==x?a:Math.max(a,Math.min(b,x)); /* deep-local-100: clamp(NaN) was NaN — NaN thrust/port/stain wrote NaN into exhaust scale, door position and TPS colour; NaN now reads the low end (off/closed/clean), finite values identical */
function dir(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon))return [0,0,0];lat=Math.max(-90,Math.min(90,lat));const a=lat*rad,b=(lon+180)*rad;return [-Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a)];} /* deep-local-100: lat beyond the pole wrapped the direction while the DEM sampler clamps — surface and height disagreed */
function geo(p){if(!p||![p[0],p[1],p[2]].every(Number.isFinite))return {lat:0,lon:0};return {lat:Math.asin(clamp(p[1],-1,1))/rad,lon:((Math.atan2(p[2],-p[0])/rad+360)%360)-180};} /* deep-local-98 */
/* deep-local-85: surfaceInto writes into a caller scratch so the
 * per-frame footTerrain scan and the 65x65 patchData grid stop
 * allocating a dir array + result array per sample. Arithmetic and
 * operand order are unchanged (dir() components inlined). */
function surfaceInto(id,dem,lat,lon,out){
 const R=root.UniverseRealism;
 const b=R&&typeof id==='string'&&Object.prototype.hasOwnProperty.call(R.BODIES,id)?R.BODIES[id]:null;
 if(!b||!Number.isFinite(lat)||!Number.isFinite(lon)||!out)return null; /* deep-local-98: unknown id threw, 'constructor' returned NaN surface */
 lat=Math.max(-90,Math.min(90,lat)); /* deep-local-100 pole clamp, as dir() */
 /* deep-local-100: Infinity equatorial radius / NaN axes produced
  * an Infinity/NaN contact surface. Invalid optional fields fall
  * back to the mean radius / oblate datum. */
 const posKm=v=>Number.isFinite(v*1000)&&v>0?v:b.radiusKm;
 const eq=posKm(b.equatorialRadiusKm)*1000,pol=posKm(b.polarRadiusKm)*1000;
 if(!(eq>0)||!(pol>0)||!Number.isFinite(eq)||!Number.isFinite(pol))return null;
 const axesOk=Array.isArray(b.axesKm)&&b.axesKm.length>=3&&Number.isFinite(b.axesKm[0]*1000)&&b.axesKm[0]>0&&Number.isFinite(b.axesKm[1]*1000)&&b.axesKm[1]>0&&Number.isFinite(b.axesKm[2]*1000)&&b.axesKm[2]>0 /* scalar: no per-sample slice/closure */;
 const a=lat*rad,bb=(lon+180)*rad,u0=-Math.cos(bb)*Math.cos(a),u1=Math.sin(a),u2=Math.sin(bb)*Math.cos(a);
 /* Triaxial datum [a,c,b] on (x,y,z), same frame as clearance:
    an oblate formula would put the contact surface up to a/b too
    far out along z on Haumea/Amalthea-class bodies. */
 const r=axesOk?1/Math.sqrt((u0/(b.axesKm[0]*1000))**2+(u1/(b.axesKm[2]*1000))**2+(u2/(b.axesKm[1]*1000))**2)
  :1/Math.sqrt((u0**2+u2**2)/eq**2+u1**2/pol**2),raw=R.sampleGlobalDem(dem,lat,lon);
 if(!Number.isFinite(raw)||!(r>0)||!Number.isFinite(r))return null;
 const h=id==='earth'?Math.max(0,raw):raw,rh=r+h;
 const ox=u0*rh,oy=u1*rh,oz=u2*rh;
 if(!Number.isFinite(ox)||!Number.isFinite(oy)||!Number.isFinite(oz))return null; /* deep-local-100: never write a poisoned surface into the caller's scratch */
 out[0]=ox;out[1]=oy;out[2]=oz;return out;
}
function surface(id,dem,lat,lon){return surfaceInto(id,dem,lat,lon,[0,0,0]);}
const _ground=[0,0,0],_patchP=[0,0,0];
// Sample each foot in the same body-fixed datum as the contact solver.
 // The stroke estimate is kinematic, not a load-bearing suspension solver.
function footTerrain(id,dem,contact,feet,strokeM=.22){
 /* deep-local-85: per-frame during powered descent; scalar form of
  * the map/reduce/geo-object version, identical arithmetic (geo()
  * lat/lon expressions inlined, dot reduce order kept with the
  * leading 0+). heights/strokes stay fresh: retained as suspension. */
 if(!contact||!Number.isFinite(contact[0])||!Number.isFinite(contact[1])||!Number.isFinite(contact[2]))return null; /* deep-local-98 scalar guard: no per-frame array alloc (85-alloc pin) */
 if(!Number.isFinite(strokeM)||strokeM<0)strokeM=.22;
 const length=Math.hypot(contact[0],contact[1],contact[2]);if(!(length>0)||!dem||!feet?.length||feet.length>64)return null; /* deep-local-98 bounded feet scan */
 const up0=contact[0]/length,up1=contact[1]/length,up2=contact[2]/length,heights=[],strokes=[];
 let withinStroke=true;
 for(let fi=0;fi<feet.length;fi++){
  const off=feet[fi];
  if(!off||!Number.isFinite(off[0])||!Number.isFinite(off[1])||!Number.isFinite(off[2]))return null;
  const p0=contact[0]+off[0],p1=contact[1]+off[1],p2=contact[2]+off[2],r=Math.hypot(p0,p1,p2);
  const lat=Math.asin(clamp(p1/r,-1,1))/rad,lon=((Math.atan2(p2/r,-(p0/r))/rad+360)%360)-180;
  if(!surfaceInto(id,dem,lat,lon,_ground))return null;
  const h=0+(_ground[0]-p0)*up0+(_ground[1]-p1)*up1+(_ground[2]-p2)*up2;
  if(!Number.isFinite(h))return null; /* deep-local-100: overflowed foot offset read withinStroke=true on NaN */
  heights.push(h);strokes.push(clamp(h,-strokeM,strokeM));
  if(Math.abs(h)>strokeM)withinStroke=false;
 }
 return {heightsM:heights,strokesM:strokes,strokeLimitM:strokeM,withinStroke,method:'kinematic foot contact sampled from available DEM; obstacle clearance and load dynamics unverified'};
}
function patchData(id,dem,lat,lon,span=100000,n=65){
 /* deep-local-98: n/span unbounded allocated n*n*3 before any budget */
 if(!Number.isInteger(n)||n<2||n>512||!Number.isFinite(span)||span<=0||
    !Number.isFinite(lat)||!Number.isFinite(lon))return null;
 const R=root.UniverseRealism;
 const b=R&&typeof id==='string'&&Object.prototype.hasOwnProperty.call(R.BODIES,id)?R.BODIES[id]:null;
 if(!b||!(b.radiusKm>0)||!Number.isFinite(b.radiusKm))return null;
 /* deep-local-100: span was unbounded above — a finite-huge span
  * wrapped the patch around the planet many times (uv far outside
  * [0,1]). A near-ground patch wider than the body is invalid;
  * shipped spans are 680 m-120 km. */
 if(span>8*b.radiusKm*1000)return null;
 const center=surface(id,dem,lat,lon);if(!center)return null;
 /* deep-local-85: pre-sized retained arrays + scratch sample point;
  * was push(...map) growth reallocations over the whole grid. */
 const radius=b.radiusKm*1000,a=lat*rad,o=lon*rad,positions=new Array(n*n*3),uv=new Array(n*n*2),indices=new Array((n-1)*(n-1)*6);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i/(n-1)-.5)*span,z=(j/(n-1)-.5)*span,d=Math.hypot(x,z)/radius,bearing=Math.atan2(x,-z);
  const la=Math.asin(clamp(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(bearing),-1,1)),lo=o+Math.atan2(Math.sin(bearing)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(la));
  if(!surfaceInto(id,dem,la/rad,lo/rad,_patchP))return null;
  const k=(j*n+i)*3;positions[k]=_patchP[0]-center[0];positions[k+1]=_patchP[1]-center[1];positions[k+2]=_patchP[2]-center[2];
  const m=(j*n+i)*2;uv[m]=(lo/rad+180)/360;uv[m+1]=la/rad/180+.5;
 }
 let ii=0;
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;indices[ii++]=a;indices[ii++]=c;indices[ii++]=b;indices[ii++]=b;indices[ii++]=c;indices[ii++]=d;}
 return {center,positions,uv,indices,span,n,lat,lon};
}
function makeTerrain(T,data,sourceMaterial,id){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);g.computeVertexNormals();g.computeBoundingSphere();
 // Local regolith is diffuse, not the globe's specular/normal-map shader.
 // Retain the actual measured global albedo; avoid a glossy or emissive
 // cloned globe material at metre-scale magnification.
 /* root285: Earth is the exception — the close patch IS the same
  * Earth surface as the tiles/globe and must shade in the same
  * family. Diffuse-only Lambert over near-black satellite ocean
  * albedo rendered daylight splashdown uniform (0,0,18): no ocean
  * skylight/Fresnel/glint/aerial haze, while the photo-shaded
  * tiles underneath read daylight. Standard material here, photo
  * patch applied by the caller with the Earth-group uniforms. */
 const m=id==='earth'
  ?new T.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,side:T.FrontSide,toneMapped:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,fog:false})
  :new T.MeshLambertMaterial({color:0xffffff,side:T.FrontSide,toneMapped:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 let sourceMap=null,boundShared=false,boundId=null;
 /* Polish32: the patch used to CLONE the globe/destination atlas —
  * a second full GPU copy of the same hires map (42.7 MiB at the
  * phone tier) that polish4 removed from the surface ground but
  * missed here. A registry-shared atlas is now bound directly
  * under a descent ref (wrapS Repeat is a no-op for globe UVs in
  * [0,1], polish4 precedent); an unregistered map keeps the legacy
  * clone, whose disposal this patch owns outright. */
 function releaseBoundMap(){
  if(!m.map)return;
  if(boundShared)root.UniverseRuntime?.sharedTextures?.release(m.map,'descent:'+boundId);
  else if(m.map.userData?.sharedPhotoDescent)root.UniverseRuntime?.sharedTextures?.release(m.map,'descent-photo:'+m.map.userData.sharedPhotoDescent);
  else if(m.map!==sourceMap)m.map.dispose();
  m.map=null;boundShared=false;boundId=null;
 }
 function syncMaterial(id,currentMaterial=sourceMaterial){
  // The destination material can be replaced when the native atlas arrives.
  // Keep the original UV convention and refresh already-resident patches.
  if(!currentMaterial)currentMaterial=sourceMaterial||{}; /* deep-local-100: explicit null threw */
  const incoming=currentMaterial.map;
  if(incoming!==sourceMap){
   releaseBoundMap();sourceMap=incoming;
   if(incoming&&root.UniverseRuntime?.sharedTextures?.hold(incoming,'descent:'+id)){m.map=incoming;boundShared=true;boundId=id;}
   else m.map=incoming?incoming.clone():null;
   if(m.map){m.map.wrapS=T.RepeatWrapping;m.map.needsUpdate=true;}
   m.needsUpdate=true;
  }
  // Earth imagery already includes natural albedo; avoid an extra 62%
  // attenuation unique to the local patch. Keep other bodies unchanged.
  if(m.color){if(m.map&&currentMaterial.color)m.color.copy(currentMaterial.color).multiplyScalar(id==='earth'?1:.38);else if(!m.map)m.color.set(id==='mars'?0x8d6550:0x777674).multiplyScalar(.6);}
  m.emissive.set(0x000000);
 }
 m.map=null;syncMaterial('moon');
 const mesh=new T.Mesh(g,m);mesh.name='Measured curved near-ground patch';mesh.frustumCulled=false;mesh.receiveShadow=true;
 return {mesh,data,syncMaterial,releaseBoundMap,dispose(){g.dispose();releaseBoundMap();m.dispose();mesh.removeFromParent();}};
}

async function makeRegisteredPhoto(T,id,dem,sourceMaterial){
 const survey=dem?.localSurvey;if(!survey||!['moon','mars'].includes(id)||!survey.albedo)return null;
 const spec=await root.UniverseTerrain.localPhotoSpec(id,survey);if(!spec)return null;
 const {image,source,nativeMPerPixel,span}=spec;
 const data=patchData(id,dem,survey.latitude,survey.longitude,span,65);if(!data)return null;
 for(let j=0;j<data.n;j++)for(let i=0;i<data.n;i++){const k=(j*data.n+i)*2;data.uv[k]=i/(data.n-1);data.uv[k+1]=1-j/(data.n-1);}
 const patch=makeTerrain(T,data,sourceMaterial),m=patch.mesh.material;
 try{
  /* Polish32: same registered photo file the surface ground binds
   * — one shared GPU copy between descent patch and surface cache. */
  const loadPhoto=()=>root.UniverseRuntime?root.UniverseRuntime.queueTexture(()=>new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/'+image,ok,undefined,bad)),root.UniverseRuntime.BASE_TEX_PRIORITY.approach,root.UniverseRuntime.sharedTextures?{key:'shared:'+(root.UniverseRuntime.sharedTextureKey?.('assets/terrain/'+image)??('assets/terrain/'+image))}:{disposeLate:t=>t.dispose?.()}):new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/'+image,ok,undefined,bad)); /* deep-local-87 registry-owned key */
  const tex=root.UniverseRuntime?.sharedTextures
   ?await root.UniverseRuntime.sharedTextures.acquire('assets/terrain/'+image,'descent-photo:'+id,loadPhoto)
   :await loadPhoto();
  tex.userData=Object.assign({},tex.userData,{sharedPhotoDescent:id});
  tex.colorSpace=T.SRGBColorSpace;if((tex.anisotropy||1)<8)tex.anisotropy=8;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
  patch.releaseBoundMap();m.map=tex;m.color?.setScalar(.38);m.vertexColors=false;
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
 const _rodD=new T.Vector3(),_rodUp=new T.Vector3(0,1,0);
 /* deep-local-85: scalar rod (three's length() is sqrt(x*x+y*y+z*z),
    kept literally); was 5 Vector3 allocations per rod. */
 function rod(a,b,r,m=metal){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.sqrt(dx*dx+dy*dy+dz*dz);const q=mesh(new T.CylinderGeometry(r,r,len,8),m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);q.quaternion.setFromUnitVectors(_rodUp,_rodD.set(dx,dy,dz).normalize());return q;}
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
 function pose(l,profile,stopped=false){l=l||{};const throttle=stopped||!(profile&&profile.thrustN>0)?0:clamp((l.thrustN||0)/profile.thrustN,0,1); /* deep-local-100 null/zero profile */exhaust.visible=throttle>.001;const length=(l.id==='moon'?5:3)*Math.sqrt(throttle);exhaust.scale.set((l.id==='moon'?1.6:1)+throttle*.35,Math.max(.001,length), (l.id==='moon'?1.6:1)+throttle*.35);
  for(let li=0;li<layers.length;li++){const layer=layers[li];layer.o.material.opacity=throttle*.20*Math.pow(1-layer.t,1.7);}
  coreMat.opacity=throttle*.45;
  return {throttle,exhaustVisible:exhaust.visible,meshCount:group.children.length,geometry:'fictional realtime mesh; not a flight-qualified design',plume:'translucent visual proxy, not CFD'};}
 return {group,pose};
}

/* Fictional V61 landing module, in metres, fitted to the original V60
   capsule section by LunxModel. Its foot plane is the point-mass contact
   reference, not a structural center-of-mass or certified leg design. */
function makeDragonXModule(T,radius){
 if(!Number.isFinite(radius)||radius<1||radius>3)throw Error('Unexpected V60 capsule radius: '+radius);
 const group=new T.Group();group.name='LUNX Dragon X V61 landing propulsion module';
 const dark=new T.MeshStandardMaterial({color:0x202429,metalness:.55,roughness:.42}),metal=new T.MeshStandardMaterial({color:0x9fa8b0,metalness:.7,roughness:.31}),white=new T.MeshStandardMaterial({color:0xe1e3e5,metalness:.18,roughness:.42}),pink=new T.MeshStandardMaterial({color:0xb81875,metalness:.4,roughness:.35}),tps=new T.MeshStandardMaterial({color:0x352d2a,roughness:.87});
 const baseY=2.65,R=radius*.96,legs=[],engines=[],portDoors=[],bayCovers=[];
 function mesh(g,m,x,y,z,parent=group){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function ring(r,y,m=metal,t=.035){const o=mesh(new T.TorusGeometry(r,t,8,64),m,0,y,0);o.rotation.x=Math.PI/2;return o;}
 function link(r,m=metal){return mesh(new T.CylinderGeometry(r,r,1,12),m,0,0,0);}
 const _linkD=new T.Vector3(),_upY=new T.Vector3(0,1,0),_foot=new T.Vector3(),_knee=new T.Vector3(),_lower=new T.Vector3(),_lockA=new T.Vector3(),_stTop=new T.Vector3(),_stBot=new T.Vector3(),_pTop=new T.Vector3(),_pBot=new T.Vector3(),_axis=new T.Vector3(),_axisY=new T.Vector3(),_axisX=new T.Vector3(),_axisZ=new T.Vector3(),_basisM=new T.Matrix4(),_scorchCol=new T.Color();
 function setLink(o,a,b){const d=_linkD.copy(b).sub(a);o.position.copy(a).addScaledVector(d,.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(_upY,d.normalize());}
 mesh(new T.CylinderGeometry(R*.72,R*.78,1.65,64),white,0,1.79,0);
 mesh(new T.CylinderGeometry(R*.78,R*.69,.38,64),dark,0,.78,0);
 // The original capsule heat shield remains above this module. A new
 // independent external TPS protects the propulsion assembly. This is a
 // conceptual visual envelope, not a qualified thermal structure.
 const shieldR=radius*.995,shieldShape=new T.Shape();
 shieldShape.absarc(0,0,shieldR,0,Math.PI*2,false);
 const portR=.47;
 for(let i=0;i<4;i++){const b=(i+1)*Math.PI/2,ex=R*.66*Math.cos(b),ez=R*.66*Math.sin(b),hole=new T.Path();hole.absarc(ex,-ez,portR,0,Math.PI*2,true);shieldShape.holes.push(hole);}
 const shield=mesh(new T.ExtrudeGeometry(shieldShape,{depth:.10,bevelEnabled:false,curveSegments:48}),tps,0,.32,0);
 shield.rotation.x=-Math.PI/2;shield.name='V61 external propulsion-module thermal shield';
 ring(shieldR-.035,.38,tps,.045);
 // The annular thermal skirt remains fixed; four movable local fairings
 // shelter the folded leg assemblies. Clearance is still to be audited.
 mesh(new T.CylinderGeometry(R*.83,shieldR,.43,64,1,true),tps,0,.65,0).name='V61 thermal rim';

 ring(R*.98,2.61,white,.018);ring(R*.925,1.05,dark,.018);
 mesh(new T.CylinderGeometry(radius*.998,R, .18,64),dark,0,2.60,0);ring(radius*.986,2.65,dark,.018);
 // Surface seam and fastener geometry follows the tapered service shell.
 for(let i=0;i<24;i++){const a=i*Math.PI/12,c=Math.cos(a),z=Math.sin(a);
  const rail=link(.012,dark);setLink(rail,new T.Vector3(R*.77*c,.99,R*.77*z),new T.Vector3(R*.90*c,2.56,R*.90*z));
  for(const y of [1.07,2.54]){const r=y>2?R*.92:R*.78;mesh(new T.SphereGeometry(.016,8,6),metal,r*c,y,r*z);}
 }
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2+Math.PI/4,c=Math.cos(a),z=Math.sin(a),at=(r,y)=>new T.Vector3(r*c,y,r*z);
  const hinge=at(R*.91,1.92),upper=at(R*.96,2.35);
  mesh(new T.SphereGeometry(.16,12,8),dark,hinge.x,hinge.y,hinge.z);
  const main=link(.12,metal),sleeve=link(.16,dark),brace=link(.075,metal),joint=mesh(new T.SphereGeometry(.13,16,12),metal,0,0,0);
  const pad=mesh(new T.CylinderGeometry(.27,.40,.16,32),dark,0,0,0);
  const cap=mesh(new T.CylinderGeometry(.30,.30,.035,24),metal,0,0,0,pad);cap.position.y=.095;
  const lock=link(.064,pink),pin=mesh(new T.SphereGeometry(.105,12,8),dark,0,0,0);
  legs.push({at,c,z,hinge,upper,main,sleeve,brace,joint,pad,lock,pin});
  // Curved, tapered petals are the outer body panels when stowed.
  // When extended, each panel follows the existing telescoping strut.
  // A continuous sculpted panel replaces the visible spider-leg silhouette.
  const bay=new T.Group();bay.name='V61 flush landing petal '+(i+1);group.add(bay);
  const pos=[],idx=[],segments=24,rings=16,stride=segments+1,layer=(rings+1)*stride;
  // Closed, curved shell: the outer arc follows the same taper as the
  // stationary fairings, instead of floating as a flat sheet over them.
  // Coordinates are in the moving panel basis; the radial axis points out.
  for(let side=0;side<2;side++)for(let j=0;j<=rings;j++){
   const u=j/rings,rad=R*(.91+.075*u),thickness=side*.034;
   for(let k=0;k<=segments;k++){const theta=(k/segments*2-1)*.36;
    pos.push((rad-thickness)*Math.sin(theta),u-.5,(rad-thickness)*Math.cos(theta)-rad+.018);}
  }
  for(let j=0;j<rings;j++)for(let k=0;k<segments;k++){const a0=j*stride+k,b0=a0+1,c0=a0+stride,d0=c0+1;idx.push(a0,b0,c0,b0,d0,c0,a0+layer,c0+layer,b0+layer,b0+layer,c0+layer,d0+layer);}
  const rim=(a,b)=>idx.push(a,a+layer,b,b,a+layer,b+layer);
  for(let k=0;k<segments;k++){rim(k,k+1);rim(rings*stride+k+1,rings*stride+k);}
  for(let j=0;j<rings;j++){rim((j+1)*stride,j*stride);rim(j*stride+segments,(j+1)*stride+segments);}
  const panelGeo=new T.BufferGeometry();panelGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));panelGeo.setIndex(idx);panelGeo.computeVertexNormals();
  const panelMat=white.clone();panelMat.side=T.FrontSide;const cover=mesh(panelGeo,panelMat,0,0,0,bay);cover.name='V61 tapered ceramic landing petal';bayCovers.push({bay,a,leg:legs.at(-1)});
  // The intervening fixed panels complete the rounded lower skirt.
  const segment=mesh(new T.CylinderGeometry(R*.985,R*.91,1.54,32,1,true,a+.37,Math.PI/2-.74),white,0,1.76,0);segment.name='V61 fixed smooth service skirt';

  const b=a+Math.PI/4,ex=R*.66*Math.cos(b),ez=R*.66*Math.sin(b);
  mesh(new T.CylinderGeometry(.21,.43,.57,32,1,true),dark,ex,.73,ez);
  for(let j=0;j<4;j++){const ring=mesh(new T.TorusGeometry(.23+j*.055,.025,8,32),metal,ex,.94-j*.12,ez);ring.rotation.x=Math.PI/2;}
  // Two independently animated sliding covers occupy the four real
  // apertures in the outer TPS. They retract behind its face when open.
  for(const sign of [-1,1]){
   const half=new T.Shape(),start=sign>0?-Math.PI/2:Math.PI/2;
   half.moveTo(0,0);half.absarc(0,0,portR+.008,start,start+Math.PI,false);half.lineTo(0,0);
   const door=mesh(new T.ExtrudeGeometry(half,{depth:.025,bevelEnabled:false,curveSegments:32}),tps,ex,.315,ez);
   door.rotation.x=-Math.PI/2;door.rotation.z=-b;door.name='V61 engine port '+(i+1)+' cover '+(sign>0?'A':'B');
   portDoors.push({door,ex,ez,dx:Math.cos(b)*sign,dz:Math.sin(b)*sign});
  }
  const plume=new T.Group();plume.name='Dragon X landing-engine plume '+(i+1);plume.position.set(ex,.44,ez);group.add(plume);
  const slices=[];for(let j=0;j<12;j++){const f=j/12,rr=.16+.18*Math.sin(f*Math.PI)+.22*f,mat=new T.MeshBasicMaterial({color:j<3?0xffeed6:j<7?0xffa869:0xa4c4ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});const o=new T.Mesh(new T.CylinderGeometry(rr,rr*.99,1/12,20,1,true),mat);o.position.y=-(j+.5)/12;plume.add(o);slices.push({mat,f});}
  engines.push({plume,slices});
 }
 // Explicitly articulated telescoping legs; no baked change of flight state.
 function pose(l,profile,stopped=false){
  l=l||{}; /* deep-local-100 */
  const f=clamp(l.legFraction||0,0,1),s=f*f*(3-2*f),port=clamp(l.tps?.portFraction??1,0,1),portEase=port*port*(3-2*port),throttle=stopped||l.tps?.engineInhibited||!(profile&&profile.thrustN>0)?0:clamp((l.thrustN||0)/profile.thrustN,0,1);
  for(const p of portDoors){p.door.position.set(p.ex+p.dx*(portR+.035)*portEase,.315+.13*portEase,p.ez+p.dz*(portR+.035)*portEase);}
  
  const scorch=clamp(l.tps?.stain||0,0,1);tps.color.set(0x352d2a).lerp(_scorchCol.set(0x1b1918),scorch);tps.emissive.setRGB(.22,.035,.005).multiplyScalar(clamp(l.tps?.glow||0,0,1)**2); /* deep-local-100: glow Infinity/NaN poisoned emissive */
  for(let i=0;i<legs.length;i++){const leg=legs[i];
   const stroke=stopped&&f>.999?clamp(l.suspension?.strokesM?.[i]||0,-.22,.22):0;
   const footR=R*.66+(R+2-R*.66)*s;
   const foot=_foot.set(footR*leg.c,1.04-.96*s+stroke,footR*leg.z),knee=_knee.copy(leg.hinge).lerp(foot,.48);
   setLink(leg.main,leg.hinge,foot);setLink(leg.sleeve,leg.hinge,knee);setLink(leg.brace,leg.upper,knee);leg.joint.position.copy(knee);leg.pad.position.copy(foot);const lower=_lower.copy(knee).lerp(foot,.62);setLink(leg.lock,_lockA.copy(leg.upper).lerp(leg.hinge,.35),lower);leg.pin.position.copy(lower);
   const p=bayCovers[i];
   _stTop.set(R*.985*leg.c,2.53,R*.985*leg.z);_stBot.set(R*.91*leg.c,.99,R*.91*leg.z);
   const panelTop=_pTop.copy(_stTop).lerp(leg.hinge,s),panelBottom=_pBot.copy(_stBot).lerp(foot,s),axis=_axis.copy(panelTop).sub(panelBottom),y=_axisY.copy(axis).normalize(),x=_axisX.set(Math.sin(p.a),0,-Math.cos(p.a)),z=_axisZ.copy(x).cross(y).normalize();
   p.bay.position.copy(panelTop).add(panelBottom).multiplyScalar(.5);p.bay.quaternion.setFromRotationMatrix(_basisM.makeBasis(x,y,z));p.bay.scale.set(1,axis.length(),1);
  }
  for(let ei=0;ei<engines.length;ei++){const e=engines[ei];e.plume.visible=throttle>.001;e.plume.scale.set(l.id==='moon'?1.5:1,Math.max(.001,(l.id==='moon'?4:2.5)*Math.sqrt(throttle)),l.id==='moon'?1.5:1);for(let si=0;si<e.slices.length;si++){const slice=e.slices[si];slice.mat.opacity=throttle*.22*(1-slice.f)**1.7;}}
  return {throttle,exhaustVisible:throttle>.001,legFraction:f,legCount:legs.length,engineCount:engines.length,heatShield:'external V61 TPS plus retained original capsule shield',shieldPortFraction:port,shieldPortCount:4,shieldRemaining:l.tps?.shieldRemaining??1,entryLock:!!l.tps?.entryLock,engineInhibited:!!l.tps?.engineInhibited,footPlaneM:1.04-.96*s-.08,suspension:l.suspension||null,meshCount:group.children.length,geometry:'V61 fictional integrated landing module; engineering validation outstanding'};
 }
 function makeLegClip(){
  const nodes=[...legs.flatMap(l=>[l.main,l.sleeve,l.brace,l.joint,l.pad,l.lock,l.pin]),...bayCovers.map(p=>p.bay)],times=[],frames=nodes.map(()=>({p:[],q:[],s:[]}));
  const profile={thrustN:1};
  for(let i=0;i<=16;i++){
   times.push(i*.5);pose({id:'moon',legFraction:i/16,thrustN:0},profile,true);
   nodes.forEach((o,j)=>{const f=frames[j];f.p.push(...o.position.toArray());f.q.push(...o.quaternion.toArray());f.s.push(...o.scale.toArray());});
  }
  const tracks=[];
  nodes.forEach((o,j)=>{if(j<28)o.name='V61_Articulated_Leg_'+Math.floor(j/7+1)+'_Link_'+j%7;const f=frames[j];tracks.push(new T.VectorKeyframeTrack(o.uuid+'.position',times,f.p),new T.QuaternionKeyframeTrack(o.uuid+'.quaternion',times,f.q),new T.VectorKeyframeTrack(o.uuid+'.scale',times,f.s));});
  pose({id:'moon',legFraction:0,thrustN:0},profile,true);
  return new T.AnimationClip('V61_Dragon_X_Landing_Leg_Deployment',8,tracks);
 }
 function makeShieldClip(){
  const nodes=portDoors.map(p=>p.door),tracks=[],times=[0,.5,1,1.5,2],frames=nodes.map(()=>[]);
  for(const t of times){pose({id:'moon',legFraction:0,thrustN:0,tps:{portFraction:t/2,engineInhibited:true}},{thrustN:1},true);nodes.forEach((o,j)=>frames[j].push(...o.position.toArray()));}
  nodes.forEach((o,j)=>tracks.push(new T.VectorKeyframeTrack(o.uuid+'.position',times,frames[j])));
  pose({id:'moon',legFraction:0,thrustN:0,tps:{portFraction:0,engineInhibited:true}},{thrustN:1},true);
  return new T.AnimationClip('V61_Heat_Shield_Engine_Port_Opening',2,tracks);
 }
 /* deep-local-85: footOffsets() runs per descent frame; the sole
    caller applyQuaternion-mutates each point and copies components
    out synchronously, so pool the array + Vector3s and reset them
    to the authored offsets on every call. */
 const _footPts=legs.map(l=>l.at(R+2,0));
 function footOffsets(){for(let i=0;i<legs.length;i++)_footPts[i].set((R+2)*legs[i].c,0,(R+2)*legs[i].z);return _footPts;}
 return {group,baseY,radius:R,pose,makeLegClip,makeShieldClip,footOffsets};
}
root.UniverseDescentVisual={dir,geo,surface,footTerrain,patchData,makeTerrain,makeRegisteredPhoto,makeLander,makeDragonXModule};
})(typeof window==='undefined'?globalThis:window);
