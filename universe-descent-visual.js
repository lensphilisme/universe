/* Close terrain and fictional generic lander render adapters. SI metres.
   Geometry uses measured global DEM samples, not invented local obstacles. */
(function(root){'use strict';
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function dir(lat,lon){const a=lat*rad,b=(lon+180)*rad;return [-Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a)];}
function geo(p){return {lat:Math.asin(clamp(p[1],-1,1))/rad,lon:((Math.atan2(p[2],-p[0])/rad+360)%360)-180};}
function surface(id,dem,lat,lon){
 const R=root.UniverseRealism,b=R.BODIES[id],u=dir(lat,lon),eq=(b.equatorialRadiusKm||b.radiusKm)*1000,pol=(b.polarRadiusKm||b.radiusKm)*1000;
 /* Triaxial datum [a,c,b] on (x,y,z), same frame as clearance:
    an oblate formula would put the contact surface up to a/b too
    far out along z on Haumea/Amalthea-class bodies. */
 const r=b.axesKm?1/Math.sqrt((u[0]/(b.axesKm[0]*1000))**2+(u[1]/(b.axesKm[2]*1000))**2+(u[2]/(b.axesKm[1]*1000))**2)
  :1/Math.sqrt((u[0]**2+u[2]**2)/eq**2+u[1]**2/pol**2),raw=R.sampleGlobalDem(dem,lat,lon);
 if(!Number.isFinite(raw))return null;
 const h=id==='earth'?Math.max(0,raw):raw;return u.map(v=>v*(r+h));
}
// Sample each foot in the same body-fixed datum as the contact solver.
 // The stroke estimate is kinematic, not a load-bearing suspension solver.
function footTerrain(id,dem,contact,feet,strokeM=.22){
 const length=Math.hypot(...contact);if(!(length>0)||!dem||!feet?.length)return null;
 const up=contact.map(x=>x/length),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),heights=[];
 for(const off of feet){
  const p=contact.map((x,i)=>x+off[i]),r=Math.hypot(...p),g=geo(p.map(x=>x/r)),ground=surface(id,dem,g.lat,g.lon);
  if(!ground)return null;
  heights.push(dot(ground.map((x,i)=>x-p[i]),up));
 }
 const strokes=heights.map(h=>clamp(h,-strokeM,strokeM));
 return {heightsM:heights,strokesM:strokes,strokeLimitM:strokeM,withinStroke:heights.every(h=>Math.abs(h)<=strokeM),method:'kinematic foot contact sampled from available DEM; obstacle clearance and load dynamics unverified'};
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
 // Local regolith is diffuse, not the globe's specular/normal-map shader.
 // Retain the actual measured global albedo; avoid a glossy or emissive
 // cloned globe material at metre-scale magnification.
 const m=new T.MeshLambertMaterial({color:0xffffff,side:T.FrontSide,toneMapped:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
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
  if(m.color){if(m.map)m.color.copy(currentMaterial.color).multiplyScalar(id==='earth'?1:.38);else m.color.set(id==='mars'?0x8d6550:0x777674).multiplyScalar(.6);}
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
  const loadPhoto=()=>root.UniverseRuntime?root.UniverseRuntime.queueTexture(()=>new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/'+image,ok,undefined,bad)),root.UniverseRuntime.BASE_TEX_PRIORITY.approach):new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/'+image,ok,undefined,bad));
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
 function setLink(o,a,b){const d=b.clone().sub(a);o.position.copy(a).addScaledVector(d,.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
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
  legs.push({at,hinge,upper,main,sleeve,brace,joint,pad,lock,pin});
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
  const f=clamp(l.legFraction||0,0,1),s=f*f*(3-2*f),port=clamp(l.tps?.portFraction??1,0,1),portEase=port*port*(3-2*port),throttle=stopped||l.tps?.engineInhibited?0:clamp((l.thrustN||0)/profile.thrustN,0,1);
  for(const p of portDoors){p.door.position.set(p.ex+p.dx*(portR+.035)*portEase,.315+.13*portEase,p.ez+p.dz*(portR+.035)*portEase);}
  
  const scorch=clamp(l.tps?.stain||0,0,1);tps.color.set(0x352d2a).lerp(new T.Color(0x1b1918),scorch);tps.emissive.setRGB(.22,.035,.005).multiplyScalar((l.tps?.glow||0)**2);
  for(const [i,leg] of legs.entries()){
   const stroke=stopped&&f>.999?clamp(l.suspension?.strokesM?.[i]||0,-.22,.22):0;
   const foot=leg.at(R*.66+(R+2-R*.66)*s,1.04-.96*s+stroke),knee=leg.hinge.clone().lerp(foot,.48);
   setLink(leg.main,leg.hinge,foot);setLink(leg.sleeve,leg.hinge,knee);setLink(leg.brace,leg.upper,knee);leg.joint.position.copy(knee);leg.pad.position.copy(foot);const lower=knee.clone().lerp(foot,.62);setLink(leg.lock,leg.upper.clone().lerp(leg.hinge,.35),lower);leg.pin.position.copy(lower);
   const p=bayCovers[i],stowedTop=leg.at(R*.985,2.53),stowedBottom=leg.at(R*.91,.99),panelTop=stowedTop.lerp(leg.hinge,s),panelBottom=stowedBottom.lerp(foot,s),axis=panelTop.clone().sub(panelBottom),y=axis.clone().normalize(),x=new T.Vector3(Math.sin(p.a),0,-Math.cos(p.a)),z=x.clone().cross(y).normalize();
   p.bay.position.copy(panelTop).add(panelBottom).multiplyScalar(.5);p.bay.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));p.bay.scale.set(1,axis.length(),1);
  }
  for(const e of engines){e.plume.visible=throttle>.001;e.plume.scale.set(l.id==='moon'?1.5:1,Math.max(.001,(l.id==='moon'?4:2.5)*Math.sqrt(throttle)),l.id==='moon'?1.5:1);for(const {mat,f} of e.slices)mat.opacity=throttle*.22*(1-f)**1.7;}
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
 return {group,baseY,radius:R,pose,makeLegClip,makeShieldClip,footOffsets:()=>legs.map(l=>l.at(R+2,0))};
}
root.UniverseDescentVisual={dir,geo,surface,footTerrain,patchData,makeTerrain,makeRegisteredPhoto,makeLander,makeDragonXModule};
})(typeof window==='undefined'?globalThis:window);
