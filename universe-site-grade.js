/* Shared earth-site grading. All coordinates are metres in the local Earth
 * scene. The surveyed elevation is retained outside the engineered site.
 * Grade every terrain LOD with a triangle-size guard band: a triangle
 * crossing a paved footprint cannot interpolate from an ungraded vertex.
 * No texture overlay or screenshot manipulation. */
(function(root){'use strict';
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function distance(x,z,b){return Math.max(b.minX-x,0,x-b.maxX,b.minZ-z,z-b.maxZ);}
function height(zones,x,z,y,margin=0){
 let result=y,active=false;
 for(const b of zones){const d=distance(x,z,b);if(d>=margin+b.blend)continue;
  const w=smooth((d-margin)/b.blend),candidate=b.cap*(1-w)+y*w;
  result=active?Math.min(result,candidate):candidate;active=true;
 }
 return result;
}
function boxZone(box,cap,blend=30,pad=0){return {minX:box.min.x-pad,maxX:box.max.x+pad,minZ:box.min.z-pad,maxZ:box.max.z+pad,cap,blend};}
function state(group){return group.userData.siteGrade||(group.userData.siteGrade={zones:[],meshes:new Set(),ready:false});}
function applyMesh(T,group,mesh,reset=false){
 const s=state(group),p=mesh.geometry?.attributes?.position;if(!p)return;
 s.meshes.add(mesh);
 if(reset||!mesh.userData.siteOriginalY)mesh.userData.siteOriginalY=Float32Array.from({length:p.count},(_,i)=>p.getY(i));
 if(!s.ready)return;
 mesh.updateWorldMatrix(true,false);
 const mat=mesh.matrixWorld,inv=new T.Matrix4().copy(mat).invert(),v=new T.Vector3(),w=new T.Vector3(),raw=mesh.userData.siteOriginalY;
 // Maximum horizontal edge length of an actual terrain triangle. The
 // nonuniform regional ring has much larger cells than the local DEM.
 let margin=0;const idx=mesh.geometry.index;
 const at=i=>idx?idx.getX(i):i;
 const n=idx?idx.count:p.count;
 for(let k=0;k+2<n;k+=3){const ids=[at(k),at(k+1),at(k+2)];for(let j=0;j<3;j++){
  const i=ids[j],l=ids[(j+1)%3];margin=Math.max(margin,Math.hypot(p.getX(i)-p.getX(l),p.getZ(i)-p.getZ(l)));
 }}
 margin=mesh.userData.siteGradeMargin??(margin+.5);let changed=0,maxExcess=0,checked=0;
 for(let i=0;i<p.count;i++){
  v.set(p.getX(i),raw[i],p.getZ(i)).applyMatrix4(mat);
  const h=height(s.zones,v.x,v.z,v.y,margin);
  if(Math.abs(h-v.y)>1e-6)changed++;
  v.y=h;
  for(const b of s.zones)if(distance(v.x,v.z,b)<=margin){checked++;maxExcess=Math.max(maxExcess,h-b.cap);}
  w.copy(v).applyMatrix4(inv);p.setY(i,w.y);
 }
 p.needsUpdate=true;if(mesh.userData.siteNormals)mesh.userData.siteNormals();else mesh.geometry.computeVertexNormals();
 const box=new T.Box3().setFromBufferAttribute(p);mesh.geometry.boundingBox=box;mesh.geometry.boundingSphere=box.getBoundingSphere(new T.Sphere());
 mesh.userData.siteGradeReport={margin,changed,checked,maxExcess};
}
/* Imported scene dressing is independent of DEM grading. The source
 * actually contains env_grass_cards, env_scrub_patches and individually
 * authored fence panels. Use measured world-space bounds, not guessed
 * fence coordinates. Preserve all original asset files. */
const fenceName=n=>/^env_dl_fence_\d+_\d+$/.test(n);
const plantName=n=>/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/.test(n);
function rect(b){return {minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z};}
function overlaps(a,b,pad=0){return a.minX<=b.maxX+pad&&a.maxX>=b.minX-pad&&a.minZ<=b.maxZ+pad&&a.maxZ>=b.minZ-pad;}
// Conservative rectangular masks include the complete plant footprint, not just its origin.
function vegetationExcluded(s,x,z,radius=0,tree=false){
 // Invalid geometry must fail closed rather than bypass the vegetation mask.
 if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)return true;
 const pad=radius+(tree?12:4);
 const b={minX:x-pad,maxX:x+pad,minZ:z-pad,maxZ:z+pad};
 return (s.zones||[]).some(z=>overlaps(b,z))||
  (s.clutter?.compound&&overlaps(b,s.clutter.compound))||
  (s.vegetationMasks||[]).some(z=>overlaps(b,z))||false;
}
function segmentHits(a,b,box,pad=0){
 let lo=0,hi=1;
 for(const [k,mn,mx] of [['x','minX','maxX'],['z','minZ','maxZ']]){
  const v=b[k]-a[k],l=box[mn]-pad,h=box[mx]+pad;
  if(Math.abs(v)<1e-9){if(a[k]<l||a[k]>h)return false;continue;}
  const t1=(l-a[k])/v,t2=(h-a[k])/v;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)return false;
 }return true;
}
function layout(T,L,group,obj,s){
 const fences=[],plants=[],scatter=[];
 obj.updateMatrixWorld(true);
 obj.traverse(o=>{
  if(!fenceName(o.name)&&!plantName(o.name)&&!['env_grass_cards','env_scrub_patches','env_puddles'].includes(o.name))return;
  if(['env_grass_cards','env_scrub_patches','env_puddles'].includes(o.name)){scatter.push(o);return;}
  const b=new T.Box3().setFromObject(o);if(b.isEmpty()||!Number.isFinite(b.min.x+b.max.x+b.min.z+b.max.z))return;
  const entry={o,box:rect(b)};
  if(fenceName(o.name))fences.push(entry);else plants.push(entry);
 });
 if(!fences.length)throw Error('Original perimeter fence not found');
 const fence={minX:Math.min(...fences.map(v=>v.box.minX)),maxX:Math.max(...fences.map(v=>v.box.maxX)),minZ:Math.min(...fences.map(v=>v.box.minZ)),maxZ:Math.max(...fences.map(v=>v.box.maxZ))};
 if(fence.maxZ-fence.minZ>600||fence.maxX-fence.minX>600)throw Error('Unexpected fence extent');
 const lz=L.lzPos,cx=L.padPos.x,cz=L.padPos.z;
 // 24 m original landing disc; reserve a 20 m paved/cleared envelope,
 // plus 12 m separation from the existing perimeter. Keep the pad in
 // the local 680 m measured terrain rather than placing it on a fence.
 lz.x=78;lz.z=Math.max(128,fence.maxZ+32);
 const dx=lz.x-cx,dz=lz.z-cz,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 L.dirH.set(ux,0,uz);L.axis.set(uz,0,-ux);
 const roadA={x:cx+ux*54,z:cz+uz*54},roadB={x:lz.x-ux*11,z:lz.z-uz*11};
 const landing={minX:lz.x-20,maxX:lz.x+20,minZ:lz.z-20,maxZ:lz.z+20};
 const compound={minX:fence.minX-3,maxX:fence.maxX+3,minZ:fence.minZ-3,maxZ:fence.maxZ+3};
 const clear=b=>overlaps(b,compound)||overlaps(b,landing,2)||segmentHits(roadA,roadB,b,5);
 // The grass cards and scrub patches are batched meshes, so disable
 // those source layers as a whole. Preserve individually authored
 // trees outside the cleared industrial site.
 for(const o of scatter)o.visible=false;
 let plantsHidden=0,panelsHidden=0;
 for(const v of plants){v.o.visible=!clear(v.box);if(!v.o.visible)plantsHidden++;}
 for(const v of fences){v.o.visible=!overlaps(v.box,landing,2)&&!segmentHits(roadA,roadB,v.box,4.5);if(!v.o.visible)panelsHidden++;}
 // No other fence panels are removed. The opening remains accessible.
 const violations=()=>({vegetation:scatter.filter(o=>o.visible).length+plants.filter(v=>v.o.visible&&clear(v.box)).length,fence:fences.filter(v=>v.o.visible&&(overlaps(v.box,landing,2)||segmentHits(roadA,roadB,v.box,4.5))).length});
 s.vegetationMasks=fences.map(v=>v.box);s.clutter={fence,landing,compound,roadA,roadB,scatterHidden:scatter.length,plantsHidden,panelsHidden,panelsRetained:fences.length-panelsHidden,landingClearance:lz.z-20-fence.maxZ,violations};
 for(const o of L.legacyLanding||[]){o.position.x=lz.x;o.position.z=lz.z;}
 if(L.siteTags?.[1]){L.siteTags[1].position.x=lz.x;L.siteTags[1].position.z=lz.z;}
 return s.clutter;
}

function install(T,L,group,obj,apron){
 const s=state(group),padBox=new T.Box3().setFromObject(apron),boxes=[];
 for(const name of ['env_asphalt_ring','env_roads','env_pad_detail']){
  const o=obj.getObjectByName(name);if(!o)continue;const b=new T.Box3().setFromObject(o);if(!b.isEmpty()&&Number.isFinite(b.min.y)&&b.max.x-b.min.x<3000&&b.max.z-b.min.z<3000)boxes.push({name,box:b});
 }
 // The ring and service roads are lower than the apron top. Grading to
 // the rocket datum, as before, buried them. Use the lowest actual paved
 // surface, with a small vertical clearance below its base instead.
 let cap=padBox.min.y-.06;
 for(const b of boxes)if(b.name!=='env_pad_detail')cap=Math.min(cap,b.box.min.y-.06);
 const cx=L.padPos.x,cz=L.padPos.z;
 const half=Math.max(76,(padBox.max.x-padBox.min.x)*.8);
 s.zones=[{minX:cx-half,maxX:cx+half,minZ:cz-half,maxZ:cz+half,cap,blend:36}];
 for(const b of boxes)s.zones.push(boxZone(b.box,Math.min(cap,b.box.min.y-.06),32,3));
 const clutter=layout(T,L,group,obj,s),lz=L.lzPos;
 s.zones.push({...clutter.landing,cap,blend:26});
 // Connect the landing zone to the original asphalt ring with a short
 // separate service road. This is an authored simulator site improvement,
 // not a claim about the surveyed real Kennedy road network.
 if(s.road){s.road.removeFromParent();s.road.geometry.dispose();s.road.material.dispose();}
 const dx=lz.x-cx,dz=lz.z-cz,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 const start=54,end=len-11,roadLen=Math.max(1,end-start),mx=cx+ux*(start+end)/2,mz=cz+uz*(start+end)/2;
 const road=new T.Mesh(new T.BoxGeometry(6,.18,roadLen),new T.MeshStandardMaterial({color:0x4b4d4e,roughness:.96,metalness:0}));road.rotation.y=Math.atan2(ux,uz);road.position.set(mx,cap+.11,mz);road.name='Landing zone service road';road.receiveShadow=true;group.add(road);road.updateMatrixWorld(true);s.road=road;window.UniverseRoadMaterials?.apply(T,L,group,obj,s);
 s.zones.push(boxZone(new T.Box3().setFromObject(road),cap,25,3));
 // Actual imported drainage, shoulders and paved features, including fences.
 obj.traverse(o=>{
  if(!/drain|ditch|culvert|swale|shoulder|gravel|parking|staging|sidewalk|runway|hardstand/i.test(o.name))return;
  const b=new T.Box3().setFromObject(o);
  if(!b.isEmpty()&&Number.isFinite(b.min.x+b.max.x+b.min.z+b.max.z)&&b.max.x-b.min.x<600&&b.max.z-b.min.z<600)s.vegetationMasks.push(rect(b));
 });
 s.ready=true;s.cap=cap;s.padBounds={min:padBox.min.toArray(),max:padBox.max.toArray()};s.separation=len;
 if(group.userData.surfaceConfig)group.userData.surfaceConfig.siteGrade=s;
 L.siteGrade=s;L.lzPos.y=cap+.3;
 for(const o of L.legacyLanding||[])o.position.y=cap+(o===L.legacyLanding[0] ? .1 : .42);
 if(L.siteTags?.[1])L.siteTags[1].position.y=cap+16;
 if(group.userData.groundMesh)s.meshes.add(group.userData.groundMesh);
 for(const m of s.meshes)applyMesh(T,group,m);
 if(window.UniverseRoadMaterials?.enhance){try{UniverseRoadMaterials.enhance(T,L,group,obj,s);UniverseRoadMaterials.grass(T,group);}catch(e){s.realismError=String(e.message||e);console.warn('Site realism:',e);}}
 return s;
}
function report(s){if(!s?.ready)return null;let meshes=0,checked=0,changed=0,maxExcess=0;for(const m of s.meshes){const r=m.userData.siteGradeReport;if(!r)continue;meshes++;checked+=r.checked;changed+=r.changed;maxExcess=Math.max(maxExcess,r.maxExcess);}
 return {meshes,checked,changed,maxExcess,realism:s.realism?.report??null,realismError:s.realismError??null,separation:s.separation,gradeY:s.cap,zones:s.zones.length,padBounds:s.padBounds,clutter:s.clutter?{fence:s.clutter.fence,landing:s.clutter.landing,scatterHidden:s.clutter.scatterHidden,plantsHidden:s.clutter.plantsHidden,panelsHidden:s.clutter.panelsHidden,panelsRetained:s.clutter.panelsRetained,landingClearance:s.clutter.landingClearance,violations:s.clutter.violations()}:null};}
/* Classification masks from aerial pixel + zone logic. Returns weights
 * for sand/sparseGrass/scrub/gravel/compactedSoil/paved summing ~1. */
function classify(r,g,b,clearance=1){
 const veg=g>r*.99&&g>b*1.07&&g>=35, bright=(r+g+b)/3;
 const w={sand:0,sparseGrass:0,scrub:0,gravel:0,compactedSoil:0,paved:0};
 if(bright>165&&Math.abs(r-g)<28)w.paved=1;
 else if(veg&&g>95)w.sparseGrass=.75,w.scrub=.25;
 else if(veg)w.scrub=.8,w.sparseGrass=.2;
 else if(r>g*1.12&&bright>110)w.sand=.7,w.compactedSoil=.3;
 else if(bright>95)w.gravel=.55,w.compactedSoil=.45;
 else w.compactedSoil=.65,w.scrub=.35;
 if(clearance<=0){for(const k in w)w[k]=0;w.paved=1;}
 return w;
}
/* 0 inside operational footprints, rising to 1 away from them. */
function clearanceWeight(s,x,z){
 if(!s)return 1;let w=1;
 for(const b of s.zones||[])w=Math.min(w,smooth((distance(x,z,b)-2)/26));
 const c=s.clutter;
 if(c){w=Math.min(w,smooth((distance(x,z,c.compound)-1)/22),smooth((distance(x,z,c.landing)-1)/22));
  // distance to service-road segment
  const a=c.roadA,b=c.roadB,dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  w=Math.min(w,smooth((Math.hypot(x-(a.x+dx*t),z-(a.z+dz*t))-5)/20));}
 return w;
}
const api={height,distance,boxZone,overlaps,segmentHits,vegetationExcluded,applyMesh,install,report,classify,clearanceWeight};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseSiteGrade=api;
})(typeof window!=='undefined'?window:globalThis);
