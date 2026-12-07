/* V60 appearance-only refinement. Retains original geometry, animations,
 * textures and flight physics. Added rings are cosmetic simulator dressing,
 * not engineering dimensions or verified SpaceX hardware. */
(function(root){'use strict';
function maps(T,kind){
 const n=512,r=(()=>{let s=91243;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);})();
 const make=()=>{const c=document.createElement('canvas');c.width=c.height=n;return c;};
 const a=make(),b=make(),c=make(),ac=a.getContext('2d'),bc=b.getContext('2d'),cc=c.getContext('2d'),al=ac.createImageData(n,n),nm=bc.createImageData(n,n),rm=cc.createImageData(n,n),h=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,k=4*i,grain=r()-.5,streak=Math.sin(x*.13+Math.sin(y*.016)*2)*.4+Math.sin(x*.047+y*.012)*.35,cloud=Math.sin(x*.025)*Math.cos(y*.035);
  const metal=kind==='metal',v=metal?Math.max(65,Math.min(180,132+streak*30+cloud*12+grain*24)):Math.max(168,Math.min(250,231+streak*12+cloud*10+grain*11));
  al.data.set([v,metal?v*.98:v*.992,metal?v*.93:v*.973,255],k);
  h[i]=grain*(metal?.085:.032)+streak*.04+cloud*.012;
  const rough=(metal?132:171)+streak*20+grain*22+cloud*8;
  rm.data.set([rough,rough,rough,255],k);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x-1,y)-at(x+1,y))*2,dz=(at(x,y-1)-at(x,y+1))*2,l=Math.hypot(dx,dz,1);nm.data.set([128+127*dx/l,128+127*dz/l,128+127/l,255],(y*n+x)*4);}
 ac.putImageData(al,0,0);bc.putImageData(nm,0,0);cc.putImageData(rm,0,0);
 const tex=(canvas,srgb)=>{const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);t.anisotropy=16;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;};
 return {map:tex(a,true),normalMap:tex(b,false),roughnessMap:tex(c,false)};
}
function legacyCabin(T,booster,upper,stage2){
 if(typeof document==='undefined'||!T.CanvasTexture||!T.TorusGeometry||!T.Box3||!stage2)return null;
 const report={paint:0,metal:0,cabin:0,details:0};const tex={paint:maps(T,'paint'),metal:maps(T,'metal')},cache=new Map(),candidates=[];
 const world=new T.Vector3();
 function visit(o,part){
  if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||Array.isArray(o.material))return;
  const m=o.material;if(!m.isMeshStandardMaterial||m.transparent||m.transmission>0)return;
  let path='',p=o;while(p){path+=' '+p.name;if(p===booster||p===upper)break;p=p.parent;}
  const name=o.name+' '+m.name,lower=name.toLowerCase();
  if(/logo|decal|letter|text|emissive|screen|display|glass|window|visor|solar|flame|exhaust|plume|rubber|tire|astronaut/i.test(lower))return;
  const cabin=/DragonCabin_Interior/i.test(path);if(!cabin)return;
  const metal=/nozzle|bell|merlin|octaweb|turbopump|manifold|metal|steel|titanium|pipe|ring|flange|interstage|fastener|bracket|strut/i.test(lower);
  const paint=/skin|shell|fuselage|tank|body|barrel|trunk|panel|fairing|capsule|paint|white|ceramic|liner/i.test(lower);
  if(!metal&&!paint&&!cabin)return;
  const kind=metal?'metal':'paint',k=m.uuid+':'+kind+':'+cabin;
  let n=cache.get(k);
  if(!n){n=m.clone();const t=tex[kind];
   // Preserve original base color artwork and authored normal maps.
   if(o.geometry.attributes.uv){
    if(!n.map&&!cabin)n.map=t.map;
    if(!n.normalMap){n.normalMap=t.normalMap;n.normalScale.set(metal?.42:.22,metal?.42:.22);}
    if(!n.roughnessMap)n.roughnessMap=t.roughnessMap;
   }
   n.roughness=metal?Math.max(.36,Math.min(.72,m.roughness)):(cabin?Math.max(.55,m.roughness):Math.max(.48,Math.min(.83,m.roughness)));
   if(metal)n.metalness=Math.max(m.metalness,.48);else if(!cabin)n.metalness=Math.min(m.metalness,.12);
   n.envMapIntensity=metal?.78:.55;n.needsUpdate=true;cache.set(k,n);
  }
  o.material=n;o.castShadow=true;o.receiveShadow=true;report[cabin?'cabin':kind]++;
  if(!cabin&&/nozzle|bell|tank.*(?:skin|shell|barrel)|(?:skin|shell).*tank|interstage.*(?:shell|skin)|(?:stage|booster).*body/i.test(o.name))candidates.push({o,part});
 }
 booster.traverse(o=>visit(o,'stage1'));upper.traverse(o=>visit(o,stage2===o||stage2.getObjectById(o.id)?'stage2':'dragon'));
 booster.updateWorldMatrix(true,true);upper.updateWorldMatrix(true,true);
 // Cosmetic narrow rings follow the existing surface's sampled radius.
 // Reject non-axisymmetric meshes, short fittings, and duplicate bands.
 const bands=[],mat=new T.MeshStandardMaterial({color:0x747b80,metalness:.65,roughness:.52}),paintMat=new T.MeshStandardMaterial({color:0xa5a6a3,metalness:.18,roughness:.73});
 for(const {o,part} of candidates){
  if(report.details>=95)break;
  const b=new T.Box3().setFromObject(o),s=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
  if(!Number.isFinite(s.x+s.y+s.z)||s.y<.45||Math.min(s.x,s.z)<.40||Math.abs(s.x-s.z)>Math.max(s.x,s.z)*.15)continue;
  const engine=/nozzle|bell/i.test(o.name),r0=Math.max(s.x,s.z)/2;
  if(!engine&&s.y<1.2)continue;
  const geo=o.geometry.attributes.position,ys=engine?[.12,.42,.76,.96]:[.025,.33,.66,.975];
  for(const f of ys){
   const y=b.min.y+s.y*f;let max=0,count=0;const tolerance=Math.max(.035,s.y*.035);
   for(let i=0;i<geo.count;i++){world.fromBufferAttribute(geo,i).applyMatrix4(o.matrixWorld);if(Math.abs(world.y-y)>tolerance)continue;max=Math.max(max,Math.hypot(world.x-center.x,world.z-center.z));count++;}
   if(count<8||max<r0*.25||max>r0*1.1||bands.some(q=>Math.hypot(q.x-center.x,q.z-center.z)<.12&&Math.abs(q.y-y)<.055&&Math.abs(q.r-max)<.06))continue;
   bands.push({x:center.x,z:center.z,y,r:max});
   const ring=new T.Mesh(new T.TorusGeometry(max+.001,Math.min(engine?.014:.009,max*.008),6,72),engine?mat:paintMat);
   ring.name='V60 cosmetic '+(engine?'nozzle surface band':'skin seam')+' '+report.details;ring.rotation.x=Math.PI/2;ring.position.set(center.x,y,center.z);ring.updateMatrix();
   // Store ring in its actual parent mesh's frame to follow animation.
   ring.matrix.premultiply(new T.Matrix4().copy(o.matrixWorld).invert());ring.matrix.decompose(ring.position,ring.quaternion,ring.scale);o.add(ring);ring.castShadow=true;ring.receiveShadow=true;report.details++;
  }
 }
 console.log('V60 appearance refinement',JSON.stringify(report));return report;
}

// Appearance-only V60 exterior finishes. All source markings, meshes,
// moving joints, rigging and simulation data remain the original asset.
const FINISH={
 ceramic:[0xe5e3df,.82,0,.23,.14],ablator:[0x34302e,.94,0,.12,.22],
 glass:[0x263744,.24,0,.22,.00],hatch:[0xb8b9b5,.65,.12,.32,.10],
 seal:[0x282c2e,.91,0,.12,.07],draco:[0x45494c,.67,.60,.58,.15],
 solar:[0x263956,.32,.18,.58,.05],radiator:[0xd0d3d1,.65,.25,.45,.11],
 tank:[0xe5e5df,.73,.06,.40,.12],weld:[0xa1a5a3,.70,.42,.46,.12],
 thermal:[0x54514b,.88,.05,.24,.19],fin:[0x555c60,.67,.48,.50,.16],
 leg:[0xc5c9c7,.70,.16,.42,.14],insulation:[0xc1b5a1,.86,.05,.25,.19],
 pipe:[0x929a9b,.47,.68,.65,.10],fastener:[0x838a8b,.54,.62,.56,.11],
 engine:[0x777d80,.56,.68,.68,.14],bell:[0x62615d,.65,.65,.58,.15],
 vacuum:[0x64676a,.64,.70,.61,.13],structure:[0x737a7c,.66,.38,.48,.12]
};
// A specific mesh/material name takes priority over its assembly ancestry.
function classify(name,material,path,part){
 const n=(name+' '+material).toLowerCase(),a=path.toLowerCase();
 if(/astronaut|dragoncabin_interior|exhaust|flame|plume|smoke|particle|collision|helper|logo|decal|letter|(?:^|[ _])text(?:[ _]|$)|emissive|indicator|display|screen|parachute/.test(a+' '+n))return null;
 if(/heat.?shield|pica|ablator|ablative/.test(n))return 'ablator';
 if(/glass|glazing|window.*(?:pane|lens)/.test(n))return 'glass';
 if(/gasket|rubber|elastomer|o.?ring|seal/.test(n))return 'seal';
 if(/solar|photovoltaic|solar.?cell/.test(n))return 'solar';
 if(/radiator/.test(n))return 'radiator';
 if(/weld|seam|joint.?band/.test(n))return 'weld';
 if(/insulat|blanket|multi.?layer|mli|foil/.test(n))return 'insulation';
 if(/thermal|heat.?protect|tps|scorch/.test(n))return 'thermal';
 if(/nozzle|bell|expansion.?skirt/.test(n)&&/draco/.test(a))return 'draco';
 if(/nozzle|bell|expansion.?skirt/.test(n))return part==='stage2'?'vacuum':'bell';
 if(/pipe|tube|tubing|manifold|duct|feedline|feed.line|coolant.line|hose/.test(n))return 'pipe';
 if(/bolt|fastener|rivet|nut_|flange|clamp|bracket|hinge|actuator|bearing/.test(n))return 'fastener';
 if(/grid.?fin/.test(n))return 'fin';
 if(/landing.?leg|leg.*(?:shell|foot|strut|panel)/.test(n))return 'leg';
 if(/draco/.test(n))return 'draco';
 if(/window|hatch|nose.?cone|docking.?ring/.test(n)&&part==='dragon')return 'hatch';
 if(/turbopump|injector|engine|merlin|octaweb|chamber|gimbal/.test(n))return 'engine';
 if(/ceramic|capsule|dragon.*(?:skin|shell)|tile/.test(n)&&part==='dragon')return 'ceramic';
 if(/tank|barrel|fuselage|skin|outer.?shell|painted|body/.test(n))return part==='dragon'?'ceramic':'tank';
 if(/interstage|trunk|bulkhead|frame|support|rib|strut|metal|steel|titanium|panel/.test(n))return 'structure';
 if(/solar/.test(a))return 'solar';if(/radiator/.test(a))return 'radiator';
 if(/heat.?shield/.test(a))return 'ablator';if(/draco/.test(a))return 'draco';
 if(/grid.?fin/.test(a))return 'fin';if(/landing.?leg|leg_\d+_hinge/.test(a))return 'leg';
 if(/merlin|engine|octaweb/.test(a))return 'engine';
 return null;
}
function textureSet(T,kind){
 const n=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4)?128:512,a=new Uint8Array(n*n*4),r=new Uint8Array(n*n*4),h=new Float32Array(n*n),nm=new Uint8Array(n*n*4);
 let seed=81937;for(const ch of kind)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grids=new Map(),noise=(x,y,s)=>{let g=grids.get(s);if(!g){g=Float32Array.from({length:s*s},()=>rand()-.5);grids.set(s,g);}
  const u=x*s/n,v=y*s/n,i=Math.floor(u),j=Math.floor(v),fx=u-i,fy=v-j,px=fx*fx*(3-2*fx),py=fy*fy*(3-2*fy),at=(a,b)=>g[((b+s)%s)*s+(a+s)%s];return (at(i,j)*(1-px)+at(i+1,j)*px)*(1-py)+(at(i,j+1)*(1-px)+at(i+1,j+1)*px)*py;};
 const hot=['bell','vacuum','draco','thermal','ablator'].includes(kind),metal=['pipe','engine','fastener','weld','fin','bell','vacuum','draco'].includes(kind);
 const base=FINISH[kind],tau=Math.PI*2;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,g=rand()-.5,c=noise(x,y,5)*.62+noise(x,y,17)*.28+noise(x,y,43)*.10,f=noise(x,y,97);
  const brush=metal?Math.sin(tau*x*137/n+c*.8)*.009:0;
  const cells=kind==='solar'?Math.max(Math.exp(-Math.pow(Math.sin(tau*x*8/n)*28,2)),Math.exp(-Math.pow(Math.sin(tau*y*5/n)*28,2))):0;
  h[i]=g*(kind==='ablator'?.09:.035)+f*.023+brush-cells*.008;
  const v=235+c*(hot?24:10)+f*4+g*7,rv=Math.max(0,Math.min(255,base[1]*255+c*15+g*10));
  a.set([v+cells*7,v+cells*9,v+cells*14,255],4*i);r.set([rv,rv,rv,255],4*i);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x-1,y)-at(x+1,y))*.85,dy=(at(x,y-1)-at(x,y+1))*.85,l=Math.hypot(dx,dy,1);nm.set([128+127*dx/l,128+127*dy/l,128+127/l,255],4*(y*n+x));}
 const tex=(data,color=false)=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;const repeat=kind==='solar'?1:kind==='tank'?4:2;t.repeat.set(repeat,repeat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 return {map:tex(a,true),normalMap:tex(nm),roughnessMap:tex(r)};
}
// Non-repeating 3D finish layered on authored maps, in mesh coordinates.
// Heat staining is visual only and never driven by unverified flight loads.
function shaderFinish(T,m,kind,bounds){
 if(!m.onBeforeCompile||!bounds||!T.Vector3)return;
 const size=bounds.getSize(new T.Vector3()),min=bounds.min.clone();
 size.set(Math.max(size.x,.0001),Math.max(size.y,.0001),Math.max(size.z,.0001));
 const heat=['bell','vacuum','draco','thermal','ablator'].includes(kind),skin=['tank','ceramic','radiator','insulation'].includes(kind);
 const strength=heat?.20:skin?.065:.08;
 const old=m.onBeforeCompile;
 m.onBeforeCompile=function(shader,renderer){
  old.call(this,shader,renderer);
  shader.uniforms.v60FinishMin={value:min};shader.uniforms.v60FinishSize={value:size};
  shader.vertexShader='varying vec3 v60FinishPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nv60FinishPosition=position;');
  shader.fragmentShader='varying vec3 v60FinishPosition;\nuniform vec3 v60FinishMin;\nuniform vec3 v60FinishSize;\nfloat v60Hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat v60Noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(v60Hash(i),v60Hash(i+vec3(1,0,0)),f.x),mix(v60Hash(i+vec3(0,1,0)),v60Hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(v60Hash(i+vec3(0,0,1)),v60Hash(i+vec3(1,0,1)),f.x),mix(v60Hash(i+vec3(0,1,1)),v60Hash(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader;
  const layer='\nvec3 v60P=(v60FinishPosition-v60FinishMin)/v60FinishSize; float v60N=v60Noise(v60P*vec3(9.0,17.0,9.0))*0.65+v60Noise(v60P*43.0)*0.35; diffuseColor.rgb*=1.0-'+strength.toFixed(3)+'*(0.25+v60N);'+(heat?'\nfloat v60H=smoothstep(0.28,0.85,v60N); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,0.91,0.73),v60H*0.42);':'');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>'+layer);
 };
 m.customProgramCacheKey=()=> 'v60-finish-2-'+kind;
}
// Cosmetic collars around actual straight cylindrical tube sections only.
// No plumbing topology, moving hinge, or engine geometry is redesigned.
function collars(T,o,material){
 const p=o.geometry.attributes.position,b=o.geometry.boundingBox;if(!b||p.count<24||!T.TorusGeometry)return 0;
 const s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),keys=['x','y','z'],d=[s.x,s.y,s.z],axis=d.indexOf(Math.max(...d)),cross=[0,1,2].filter(i=>i!==axis),r=(d[cross[0]]+d[cross[1]])/4;
 if(r<.004||r>.20||d[axis]<r*7||Math.abs(d[cross[0]]-d[cross[1]])>r*.25)return 0;
 const v=new T.Vector3(),bins=Array(12).fill(0),radii=[];
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const f=(v[keys[axis]]-b.min[keys[axis]])/d[axis];if(f<.10||f>.90)continue;
  const x=v[keys[cross[0]]]-c[keys[cross[0]]],y=v[keys[cross[1]]]-c[keys[cross[1]]],rr=Math.hypot(x,y);radii.push(rr);bins[Math.min(11,Math.floor((Math.atan2(y,x)+Math.PI)/(2*Math.PI)*12))]++;}
 if(radii.length<12||bins.filter(x=>x>0).length<9||radii.some(x=>Math.abs(x-r)>r*.18))return 0;
 let count=0;for(const f of [.19,.81]){
  const ring=new T.Mesh(new T.TorusGeometry(r*1.006,Math.min(r*.065,.004),8,32),material);
  ring.name='V60 cosmetic tube collar';ring.userData.v60Finish={kind:'fastener',region:o.userData.v60Finish?.region,cosmetic:true};ring.position.copy(c);ring.position[keys[axis]]=b.min[keys[axis]]+d[axis]*f;
  if(axis===0)ring.rotation.y=Math.PI/2;else if(axis===1)ring.rotation.x=Math.PI/2;
  ring.castShadow=true;ring.receiveShadow=true;o.add(ring);count++;
 }return count;
}
function apply(T,booster,upper,stage2){
 if(typeof document==='undefined'||!T.DataTexture||!T.Box3||!stage2)return null;
 const prior=legacyCabin(T,booster,upper,stage2)||{};
 const report={paint:0,metal:0,cabin:prior.cabin||0,details:0,assemblies:{},preservedAlbedo:0,authoredNormal:0,materialMaps:0,inventory:[]};
 const textures={},candidates=[],collarMat=new T.MeshStandardMaterial({color:0x747e81,metalness:.67,roughness:.52});
 const seen=new Set();
 function visit(o,part,root){
  if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||Array.isArray(o.material)||seen.has(o))return;
  seen.add(o);const original=o.material;if(!original.isMeshStandardMaterial)return;
  let p=o,names=[];while(p){names.push(p.name);if(p===root)break;p=p.parent;}const path=names.join(' / ');
  if(/DragonCabin_Interior|Astronaut/i.test(path))return;
  const region=part==='dragon'&&/trunk/i.test(path)?'trunk':part==='stage1'&&/merlin|engine|octaweb/i.test(path)?'merlin':part==='stage2'&&/merlin|engine|nozzle|bell/i.test(path)?'vacuum':part;
  const kind=classify(o.name,original.name||'',path,part);
  if(report.inventory.length<6000)report.inventory.push({name:o.name,path,region,kind,material:original.name||''});
  if(!kind||original.transparent&&kind!=='glass'||original.transmission>0&&kind!=='glass')return;
  const stats=report.assemblies[region]||(report.assemblies[region]={meshes:0,classes:{},details:0});
  const preset=FINISH[kind],m=original.clone();o.geometry.computeBoundingBox();
  if(kind==='glass'){
   // Keep original exterior pane transparency and authored tint.
   m.metalness=0;m.roughness=Math.max(.18,Math.min(.30,original.roughness));m.envMapIntensity=.28;
   if('clearcoat'in m)m.clearcoat=0;if('specularIntensity'in m)m.specularIntensity=.24;
  }else{
   const authored=!!m.map;if(authored)report.preservedAlbedo++;else m.color.lerp(new T.Color(preset[0]),.36);
   if(o.geometry.attributes.uv){
    const maps=textures[kind]||(textures[kind]=textureSet(T,kind));
    if(!m.map)m.map=maps.map;
    if(m.normalMap)report.authoredNormal++;else{m.normalMap=maps.normalMap;m.normalScale?.setScalar(preset[4]);}
    if(!m.roughnessMap){m.roughnessMap=maps.roughnessMap;m.roughness=1;}else m.roughness=Math.max(.58,Math.min(1,original.roughness));
    report.materialMaps++;
   }else m.roughness=preset[1];
   m.metalness=kind==='solar'?Math.min(original.metalness,.24):preset[2];m.envMapIntensity=preset[3];
   if('clearcoat'in m)m.clearcoat=Math.min(m.clearcoat,kind==='solar'?.16:.06);
   shaderFinish(T,m,kind,o.geometry.boundingBox);
  }
  m.needsUpdate=true;o.material=m;o.userData.v60Finish={kind,region,authoredAlbedo:!!original.map,authoredNormal:!!original.normalMap};o.castShadow=kind!=='glass';o.receiveShadow=true;
  stats.meshes++;stats.classes[kind]=(stats.classes[kind]||0)+1;
  if(preset[2]>.3)report.metal++;else report.paint++;
  if(kind==='pipe'&&/^(?!.*(?:bend|elbow|flex|hose|cable)).*(?:pipe|tube|feedline)/i.test(o.name))candidates.push({o,stats});
 }
 booster.traverse(o=>visit(o,'stage1',booster));
 stage2.traverse(o=>visit(o,'stage2',stage2));
 upper.traverse(o=>visit(o,'dragon',upper));
 for(const {o,stats} of candidates){if(report.details>=64)break;const n=collars(T,o,collarMat);report.details+=n;stats.details+=n;}
 console.log('V60 exterior material audit',JSON.stringify({...report,inventory:undefined}));return report;
}

root.UniverseVehicleDetail={apply,classify,FINISH};
})(typeof window!=='undefined'?window:globalThis);
