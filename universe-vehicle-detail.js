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
 if(/thermal.?shield/.test(n))return 'thermal';
 if(/m1d.?vac.?nozzle/.test(n))return 'vacuum';
 if(/pressure.?bottle/.test(n))return 'structure';
 if(/flush.?cap|skin.?attachment|cover.?fastener|visual.?latch/.test(n))return 'fastener';
 if(/decorative.?sectional.?band|panel.?perimeter/.test(n))return 'weld';
 if(part==='dragon'&&/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface/.test(n))return 'ceramic';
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
 if(/bolt|fastener|rivet|nut[_0-9]|flange|clamp|bracket|hinge|actuator|bearing/.test(n))return 'fastener';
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
 if(/grid.?fin/.test(a))return 'fin';if(/landing.?leg|leg_\d+_hinge|landing_legs|leg\d+_hinge/.test(a))return 'leg';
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
  const broad=noise(x,y,3),fine=noise(x,y,61);
  // Painted skins retain their artwork; their roughness and normal maps
  // carry the fine finish. The ablator's own map includes softly mottled
  // tonal variation, not an invented thermal history.
  h[i]=g*(kind==='ablator'?.13:.045)+f*.025+brush-cells*.008+(kind==='ablator'?broad*.06:0);
  const v=(kind==='ablator'?210:235)+c*(kind==='ablator'?100:hot?24:10)+f*4+g*7+(kind==='ablator'?broad*105+fine*18:0),rv=Math.max(0,Math.min(255,base[1]*255+c*(kind==='tank'?25:15)+g*10));
  a.set([Math.max(0,Math.min(255,v+cells*7)),Math.max(0,Math.min(255,v+cells*9)),Math.max(0,Math.min(255,v+cells*14)),255],4*i);r.set([rv,rv,rv,255],4*i);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(at(x-1,y)-at(x+1,y))*.85,dy=(at(x,y-1)-at(x,y+1))*.85,l=Math.hypot(dx,dy,1);nm.set([128+127*dx/l,128+127*dy/l,128+127/l,255],4*(y*n+x));}
 const tex=(data,color=false)=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;const repeat=kind==='solar'||kind==='ablator'?1:kind==='tank'?4:2;t.repeat.set(repeat,repeat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
 return {map:tex(a,true),normalMap:tex(nm),roughnessMap:tex(r)};
}
// Non-repeating 3D finish layered on authored maps, in mesh coordinates.
// Heat staining is visual only and never driven by unverified flight loads.
function shaderFinish(T,m,kind,bounds,section=null){
 if(!m.onBeforeCompile||!bounds||!T.Vector3)return;
 const size=bounds.getSize(new T.Vector3()),min=bounds.min.clone();
 size.set(Math.max(size.x,.0001),Math.max(size.y,.0001),Math.max(size.z,.0001));
 const heat=['bell','vacuum','draco','thermal','ablator'].includes(kind),skin=['tank','ceramic','radiator','insulation'].includes(kind);
 const strength=kind==='ablator'?.20:heat?.14:kind==='tank'?.085:skin?.075:.055;
 const old=m.onBeforeCompile;
 m.onBeforeCompile=function(shader,renderer){
  old.call(this,shader,renderer);
  shader.uniforms.v60FinishMin={value:min};shader.uniforms.v60FinishSize={value:size};if(section){shader.uniforms.v60SectionMatrix={value:section.matrix};shader.uniforms.v60SectionY={value:section.y};shader.uniforms.v60SectionCenter={value:section.center};}
  shader.vertexShader='varying vec3 v60FinishPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nv60FinishPosition=position;');
  shader.fragmentShader='varying vec3 v60FinishPosition;\nuniform vec3 v60FinishMin;\nuniform vec3 v60FinishSize;\nfloat v60Hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat v60Noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(v60Hash(i),v60Hash(i+vec3(1,0,0)),f.x),mix(v60Hash(i+vec3(0,1,0)),v60Hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(v60Hash(i+vec3(0,0,1)),v60Hash(i+vec3(1,0,1)),f.x),mix(v60Hash(i+vec3(0,1,1)),v60Hash(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader;
  let layer='\nvec3 v60P=(v60FinishPosition-v60FinishMin)/v60FinishSize; float v60N=v60Noise(v60P*vec3(9.0,17.0,9.0))*0.65+v60Noise(v60P*43.0)*0.35; diffuseColor.rgb*=1.0-'+strength.toFixed(3)+'*(0.25+v60N);'+(heat?'\nfloat v60H=smoothstep(0.28,0.85,v60N); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,0.91,0.73),v60H*0.42);':'');
  if(section){
   // Lower original shell is a merged mesh. Preserve all painted artwork;
   // add a restrained cell-grid finish only where authored albedo is dark.
   shader.fragmentShader='uniform mat4 v60SectionMatrix;\nuniform float v60SectionY;\nuniform vec3 v60SectionCenter;\n'+shader.fragmentShader;
   layer+='\nvec3 v60Q=(v60SectionMatrix*vec4(v60FinishPosition,1.0)).xyz; float v60Lower=1.0-smoothstep(v60SectionY-0.03,v60SectionY+0.03,v60Q.y); float v60Dark=1.0-smoothstep(0.035,0.16,dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722))); float v60U=atan(v60Q.z-v60SectionCenter.z,v60Q.x-v60SectionCenter.x); vec2 v60Cell=abs(fract(vec2(v60U*9.0,v60Q.y*4.0))-0.5); float v60Grid=smoothstep(0.455,0.49,max(v60Cell.x,v60Cell.y)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.90,1.04,1.25)+vec3(0.007,0.012,0.022),v60Lower*v60Dark*0.65); diffuseColor.rgb+=vec3(0.027,0.036,0.048)*v60Grid*v60Lower*v60Dark;';
  }
  if(kind==='vacuum'||kind==='bell'){
   // Cosmetic surface striations following the existing mesh UV-independent
   // local envelope, not cooling passage or functional engine geometry.
   layer+='\nfloat v60Bands=smoothstep(0.90,0.99,cos(v60P.y*31.4159)); diffuseColor.rgb*=1.0-v60Bands*0.075;';
  }
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>'+layer);
 };
 m.customProgramCacheKey=()=> 'v60-finish-3-'+kind+(section?'-merged-shell':'');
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

// The V60 source groups capsule and trunk surfaces under common names.
// Establish a visual section plane from the actual capsule mesh and outer
// bounds. This is an inspection partition, not an engineering interface.
function dragonSection(T,upper){
 const root=upper.getObjectByName('Falcon9Crew_DragonExterior');if(!root)return null;
 upper.updateWorldMatrix(true,true);
 const frame=root.matrixWorld.clone(),inv=frame.clone().invert(),all=new T.Box3(),capsule=new T.Box3(),join=new T.Box3(),samples=[];
 root.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position)return;
  if(!/dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|crew_adapter_join/i.test(o.name))return;
  const p=o.geometry.attributes.position,v=new T.Vector3(),matrix=inv.clone().multiply(o.matrixWorld),b=new T.Box3();
  for(let i=0;i<p.count;i++)b.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(matrix));
  if(b.isEmpty())return;all.union(b);
  if(/dragon_capsule_surface/i.test(o.name))capsule.union(b);
  if(/crew_adapter_join/i.test(o.name))join.union(b);
  samples.push({name:o.name,bounds:[b.min.toArray(),b.max.toArray()]});
 });
 if(all.isEmpty())return null;
 const s=all.getSize(new T.Vector3()),c=all.getCenter(new T.Vector3());
 if(s.y<2)return null;
 const plausible=y=>Number.isFinite(y)&&y>all.min.y+s.y*.25&&y<all.min.y+s.y*.70;
 const capY=capsule.isEmpty()?NaN:capsule.min.y,joinY=join.isEmpty()?NaN:join.getCenter(new T.Vector3()).y;
 const source=plausible(capY)?'capsule mesh minimum':plausible(joinY)?'adapter join center':'visual midpoint fallback';
 const y=plausible(capY)?capY:plausible(joinY)?joinY:all.min.y+s.y*.49;
 return {root,frame,inv,y,center:c,bounds:all,source,samples};
}


// Surface-only underside dressing, attached to the original capsule root.
// The radius is obtained from the existing exterior mesh intersection.
// No pressure vessel, flight physics, or operational heat-shield model.
function visualDisc(cx,cz,y,radius,N=128,R=12){
 const positions=[cx,y+.004,cz],uv=[.5,.5],indices=[];
 for(let j=1;j<=R;j++){
  const f=j/R,r=radius*f,py=y+.004+.040*f*f;
  for(let k=0;k<=N;k++){
   const a=k/N*Math.PI*2,x=Math.cos(a),z=Math.sin(a);
   positions.push(cx+x*r,py,cz+z*r);uv.push(.5+.5*x*f,.5+.5*z*f);
  }
 }
 for(let k=0;k<N;k++)indices.push(0,1+k,2+k);
 for(let j=0;j<R-1;j++)for(let k=0;k<N;k++){const i=1+j*(N+1)+k,a=i,b=i+1,c=i+N+1,d=c+1;indices.push(a,c,b,b,c,d);}
 return {positions,uv,indices};
}

function visualShield(T,section,texture){
 if(!section||section.source==='visual midpoint fallback')return {created:false,reason:'No named capsule or adapter boundary'};
 const {root,inv,y,center,bounds}=section;
 const bins=Array.from({length:48},()=>[]),v=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
 const plane=y+.016,span=bounds.getSize(new T.Vector3()),rMax=Math.min(span.x,span.z)*.5;
 root.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||!/dragon_(?:outer|capsule)_surface/i.test(o.name))return;
  const a=o.geometry.attributes.position,ix=o.geometry.index,matrix=inv.clone().multiply(o.matrixWorld);
  const count=ix?ix.count:a.count;
  for(let i=0;i+2<count;i+=3){
   for(let k=0;k<3;k++)v[k].fromBufferAttribute(a,ix?ix.getX(i+k):i+k).applyMatrix4(matrix);
   if(Math.min(v[0].y,v[1].y,v[2].y)>plane||Math.max(v[0].y,v[1].y,v[2].y)<plane)continue;
   for(let k=0;k<3;k++){
    const u=v[k],w=v[(k+1)%3];if((u.y-plane)*(w.y-plane)>0||Math.abs(w.y-u.y)<1e-8)continue;
    const f=(plane-u.y)/(w.y-u.y);if(f<0||f>1)continue;
    const x=u.x+(w.x-u.x)*f-center.x,z=u.z+(w.z-u.z)*f-center.z,r=Math.hypot(x,z);
    if(r<rMax*.40||r>rMax*1.1)continue;
    const a=(Math.atan2(z,x)+Math.PI)/(2*Math.PI),j=Math.min(bins.length-1,Math.floor(a*bins.length));bins[j].push(r);
   }
  }
 });
 const samples=bins.map(v=>v.length?Math.max(...v):null).filter(v=>v!==null).sort((a,b)=>a-b);
 // Fail closed for sparse or non-circular cross-sections. Do not create an
 // unsupported component extending beyond the source shell.
 if(samples.length<30)return {created:false,reason:'Incomplete measured underside rim',angularBins:samples.length};
 const low=samples[Math.floor(samples.length*.12)],median=samples[Math.floor(samples.length*.5)],high=samples[Math.floor(samples.length*.88)];
 if(!Number.isFinite(low)||low<rMax*.45||high/low>1.28)return {created:false,reason:'Non-circular measured interface',angularBins:samples.length};
 const radius=low*.965;
 const {positions,uv,indices}=visualDisc(center.x,center.z,y,radius);
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
 const normals=[];for(let i=0;i<positions.length;i+=3){const dx=positions[i]-center.x,dz=positions[i+2]-center.z,normal=new T.Vector3(.08*dx/(radius*radius),-1,.08*dz/(radius*radius)).normalize();normals.push(...normal.toArray());}geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.computeBoundingBox();
 const material=new T.MeshStandardMaterial({name:'V60 visual ablator finish',color:0x89786a,map:texture.map,normalMap:texture.normalMap,roughnessMap:texture.roughnessMap,roughness:1,metalness:0,envMapIntensity:.12,side:T.DoubleSide});
 material.normalScale.setScalar(.27);
 shaderFinish(T,material,'ablator',geometry.boundingBox);
 const mesh=new T.Mesh(geometry,material);mesh.name='V60_visual_heatshield_surface';mesh.userData.v60Finish={kind:'ablator',region:'dragon',cosmetic:true,derivedFrom:'original capsule rim'};
 mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 return {created:true,source:section.source,angularBins:samples.length,vertices:positions.length/3,visualOnly:true};
}


// Purely cosmetic conforming photovoltaic surface tiles. Sample the source
// mesh and its actual authored paint color; do not assume a dark hemisphere
// or change the source trunk shape. Every patch is registered to its
// original panel node so existing animations still move it correctly.
function trunkTiles(T,section){
 if(!section||section.source==='visual midpoint fallback')return {created:0,reason:'Unresolved source section'};
 const {root,inv,center,y,bounds}=section,ray=new T.Raycaster(),probeMat=new T.MeshBasicMaterial({side:T.DoubleSide}),probes=[],images=new Map(),groups=new Map();
 const c=new T.Vector3(),dir=new T.Vector3(),normal=new T.Vector3();const diagnostics={rays:0,miss:0,normal:0,radius:0,unreadable:0,light:0,accepted:0,crossPanel:0,probes:0};
 const r=Math.min(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)*.5;
 const low=bounds.min.y+.18,high=y-.16;
 if(high-low<.5)return {created:0,reason:'Insufficient lower shell'};
 root.updateWorldMatrix(true,true);
 root.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||!/Dragon_outer_surface_[AB]_panel/i.test(o.name)||Array.isArray(o.material)||!o.visible)return;
  const m=new T.Mesh(o.geometry,probeMat);m.matrixAutoUpdate=false;m.matrix.multiplyMatrices(inv,o.matrixWorld);m.matrixWorld.copy(m.matrix);m.userData.source=o;probes.push(m);
 });diagnostics.probes=probes.length;
 function imageData(tex){
  if(!tex?.image)return null;if(images.has(tex))return images.get(tex);
  let result=null;
  try{const im=tex.image,w=im.width,h=im.height;if(w&&h){if(im.data&&im.data.length>=w*h*3){result={w,h,data:im.data,channels:im.data.length/(w*h)};}else{const can=document.createElement('canvas');can.width=w;can.height=h;const ctx=can.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);result={w,h,data:ctx.getImageData(0,0,w,h).data,channels:4};}}}catch(e){}
  images.set(tex,result);return result;
 }
 function sample(hit){
  const source=hit.object.userData.source,m=source.material,tex=m.map,im=imageData(tex),color=m.color||new T.Color(1,1,1);
  const rgb=color.clone();let evidence=!tex;
  if(im&&hit.uv){
   const uv=hit.uv.clone();tex.updateMatrix();tex.transformUv(uv);
   const i=(Math.min(im.h-1,Math.max(0,Math.floor(uv.y*im.h)))*im.w+Math.min(im.w-1,Math.max(0,Math.floor(uv.x*im.w))))*im.channels;
   const t=new T.Color(im.data[i]/255,im.data[i+1]/255,im.data[i+2]/255);if(tex.colorSpace===T.SRGBColorSpace)t.convertSRGBToLinear();rgb.multiply(t);evidence=true;
  }
  const attr=source.geometry.attributes.color;
  if(m.vertexColors&&attr&&hit.face){
   const local=hit.object.worldToLocal(hit.point.clone()),p=source.geometry.attributes.position;
   const a=new T.Vector3().fromBufferAttribute(p,hit.face.a),b=new T.Vector3().fromBufferAttribute(p,hit.face.b),c=new T.Vector3().fromBufferAttribute(p,hit.face.c);
   const weights=T.Triangle.getBarycoord(local,a,b,c,new T.Vector3());
   if(weights){const v=new T.Color(0,0,0);for(const [idx,w] of [[hit.face.a,weights.x],[hit.face.b,weights.y],[hit.face.c,weights.z]]){v.r+=attr.getX(idx)*w;v.g+=attr.getY(idx)*w;v.b+=attr.getZ(idx)*w;}rgb.multiply(v);evidence=true;}
  }
  // A dark base material remains dark even when an unreadable map is white.
  const l=.2126*rgb.r+.7152*rgb.g+.0722*rgb.b;
  return evidence||l<.09?l:null;
 }
 function at(a,h){
  diagnostics.rays++;const x=Math.cos(a),z=Math.sin(a);c.set(center.x+x*r*1.35,h,center.z+z*r*1.35);dir.set(-x,0,-z);
  ray.set(c,dir);ray.near=0;ray.far=r*.95;
  const hits=ray.intersectObjects(probes,false);if(!hits.length){diagnostics.miss++;return null;}
  // The asset includes overlapping inner and outer panel primitives.
  // Choose the first cylindrical shell hit; never paint through a light
  // outer panel to a darker internal mesh.
  for(const hit of hits){
   if(!hit.face)continue;
   normal.copy(hit.face.normal).applyMatrix3(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
   const rr=Math.hypot(hit.point.x-center.x,hit.point.z-center.z);
   if(Math.abs(normal.x*x+normal.z*z)<.70||Math.abs(normal.y)>.45){diagnostics.normal++;continue;}
   if(rr<r*.60||rr>r*.91){diagnostics.radius++;continue;}
   const l=sample(hit);if(l===null){diagnostics.unreadable++;return null;}if(l>.22){diagnostics.light++;return null;}
   hit.point.addScaledVector(new T.Vector3(x,0,z),.009);diagnostics.accepted++;return hit;
  }
  return null;
 }
 let count=0,attempts=0;
 try{
  const mobile=typeof navigator!=='undefined'&&(/iPhone|Android/i.test(navigator.userAgent)||navigator.deviceMemory&&navigator.deviceMemory<=4),rows=mobile?8:12,cols=mobile?32:48;
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
   const a0=(k+.07)/cols*Math.PI*2,a1=(k+.93)/cols*Math.PI*2,h0=low+(high-low)*(j+.07)/rows,h1=low+(high-low)*(j+.93)/rows;
   attempts++;const middle=at((a0+a1)/2,(h0+h1)/2);if(!middle)continue;
   const corners=[at(a0,h0),at(a1,h0),at(a1,h1),at(a0,h1)];
   if(corners.some(h=>!h||h.object!==middle.object)){diagnostics.crossPanel++;continue;}
   const source=middle.object.userData.source,transform=source.matrixWorld.clone().invert().multiply(section.frame);
   let g=groups.get(source);if(!g){g={pos:[],uv:[],idx:[]};groups.set(source,g);}
   const base=g.pos.length/3;for(const h of corners)g.pos.push(...h.point.applyMatrix4(transform).toArray());
   g.uv.push(0,0,1,0,1,1,0,1);g.idx.push(base,base+1,base+2,base,base+2,base+3);count++;
  }
  // Use a deterministic fine conductor-line texture, authored here without
  // external images. The tile gaps expose the original painted shell.
  if(count){
   const n=128,p=new Uint8Array(n*n*4);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const edge=i<2||j<2||i>=n-2||j>=n-2,line=i%16===0||i===64;const v=edge?72:line?85:0,noise=((i*13+j*29)%17)-8;p.set([22+v+noise,43+v+noise,72+v+noise,255],(j*n+i)*4);}
   const map=new T.DataTexture(p,n,n,T.RGBAFormat);map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
   const mat=new T.MeshStandardMaterial({color:0xffffff,map,roughness:.46,metalness:.12,envMapIntensity:.35,side:T.DoubleSide});
   for(const [source,g] of groups){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));geo.setIndex(g.idx);geo.computeVertexNormals();geo.computeBoundingBox();const mesh=new T.Mesh(geo,mat);mesh.name='V60_visual_trunk_photovoltaic_tiles';mesh.userData.v60Finish={kind:'solar',region:'trunk',cosmetic:true};mesh.castShadow=false;mesh.receiveShadow=true;source.add(mesh);}
  }
 }finally{probeMat.dispose();}
 return {created:count,panels:groups.size,attempts,diagnostics,source:'sampled original dark trunk panels',visualOnly:true};
}

function apply(T,booster,upper,stage2){
 if(typeof document==='undefined'||!T.DataTexture||!T.Box3||!stage2)return null;
 const prior=legacyCabin(T,booster,upper,stage2)||{},section=dragonSection(T,upper);
 const report={paint:0,metal:0,cabin:prior.cabin||0,details:0,assemblies:{},preservedAlbedo:0,authoredNormal:0,materialMaps:0,inventory:[],dragonSection:section?{y:section.y,source:section.source,bounds:[section.bounds.min.toArray(),section.bounds.max.toArray()],samples:section.samples}:null};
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
   const merged=section&&part==='dragon'&&/dragon_(?:outer|capsule)_surface/i.test(o.name);
   // Stronger matte response on the original black and white ceramic shell.
   // Authored paint and logo maps remain intact, while glossy metal behavior
   // from source maps is disabled on these opaque visual panels.
   if(kind==='ceramic'){
    m.roughness=.78;m.roughnessMap=null;m.metalness=0;m.metalnessMap=null;m.envMapIntensity=.16;
    if('clearcoat'in m)m.clearcoat=0;if('specularIntensity'in m)m.specularIntensity=.20;
    if(m.normalMap)m.normalScale?.setScalar(.25);
   }
   if(kind==='tank'){m.envMapIntensity=.27;m.metalness=.025;m.metalnessMap=null;if(m.normalMap)m.normalScale?.setScalar(.20);}
   if(kind==='weld'){m.color.lerp(new T.Color(0x8a9291),.30);m.envMapIntensity=.34;m.roughness=Math.max(.65,m.roughness);}
   if(kind==='tank'||kind==='ceramic'||kind==='weld'){
    // Vary finish per original panel without touching the authored artwork.
    let h=0;for(const ch of o.name)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
    m.color.multiplyScalar(.96+(h%9)*.005);
    if(o.geometry.attributes.uv){const maps=textures[kind]||(textures[kind]=textureSet(T,kind));const rr=maps.roughnessMap.clone();rr.offset.set((h%997)/997,((h>>>10)%991)/991);rr.needsUpdate=true;m.roughnessMap=rr;m.roughness=1;}
   }
   if(kind==='vacuum'){m.roughness=Math.max(.72,m.roughness);m.metalness=.42;m.envMapIntensity=.32;if('clearcoat'in m)m.clearcoat=0;}
   if(kind==='engine'){m.envMapIntensity=.50;if('clearcoat'in m)m.clearcoat=0;}
   shaderFinish(T,m,kind,o.geometry.boundingBox,merged?{matrix:section.inv.clone().multiply(o.matrixWorld),y:section.y,center:section.center}:null);
  }
  m.needsUpdate=true;o.material=m;o.userData.v60Finish={kind,region,authoredAlbedo:!!original.map,authoredNormal:!!original.normalMap};o.castShadow=kind!=='glass';o.receiveShadow=true;
  stats.meshes++;stats.classes[kind]=(stats.classes[kind]||0)+1;
  if(preset[2]>.3)report.metal++;else report.paint++;
  if(kind==='pipe'&&/^(?!.*(?:bend|elbow|flex|hose|cable)).*(?:pipe|tube|feedline)/i.test(o.name))candidates.push({o,stats});
 }
 booster.traverse(o=>visit(o,'stage1',booster));
 stage2.traverse(o=>visit(o,'stage2',stage2));
 upper.traverse(o=>visit(o,'dragon',upper));
 report.trunkTiles=trunkTiles(T,section);
 if(report.trunkTiles.created){report.assemblies.trunk={meshes:report.trunkTiles.panels,classes:{solar:report.trunkTiles.panels},details:report.trunkTiles.created};report.details+=report.trunkTiles.created;report.paint+=report.trunkTiles.panels;}
 report.heatshield=visualShield(T,section,textures.ablator||(textures.ablator=textureSet(T,'ablator')));
 if(report.heatshield.created){const a=report.assemblies.dragon||(report.assemblies.dragon={meshes:0,classes:{},details:0});a.meshes++;a.details++;a.classes.ablator=(a.classes.ablator||0)+1;report.paint++;report.details++;report.materialMaps++;}
 let collarCount=0;for(const {o,stats} of candidates){if(collarCount>=64)break;const n=collars(T,o,collarMat);collarCount+=n;report.details+=n;stats.details+=n;}report.collars=collarCount;
 console.log('V60 exterior material audit',JSON.stringify({...report,inventory:undefined}));return report;
}

root.UniverseVehicleDetail={apply,classify,FINISH,dragonSection,visualDisc};
})(typeof window!=='undefined'?window:globalThis);
