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
function apply(T,booster,upper,stage2){
 if(typeof document==='undefined'||!T.CanvasTexture||!T.TorusGeometry||!T.Box3||!stage2)return null;
 const report={paint:0,metal:0,cabin:0,details:0};const tex={paint:maps(T,'paint'),metal:maps(T,'metal')},cache=new Map(),candidates=[];
 const world=new T.Vector3();
 function visit(o,part){
  if(!o.isMesh||!o.geometry?.attributes?.position||!o.material||Array.isArray(o.material))return;
  const m=o.material;if(!m.isMeshStandardMaterial||m.transparent||m.transmission>0)return;
  let path='',p=o;while(p){path+=' '+p.name;if(p===booster||p===upper)break;p=p.parent;}
  const name=o.name+' '+m.name,lower=name.toLowerCase();
  if(/logo|decal|letter|text|emissive|screen|display|glass|window|visor|solar|flame|exhaust|plume|rubber|tire|astronaut/i.test(lower))return;
  const cabin=/DragonCabin_Interior/i.test(path);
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
root.UniverseVehicleDetail={apply};
})(typeof window!=='undefined'?window:globalThis);
