/* Photograph-based asphalt with metre-scaled UVs, separate road markings.
 * Existing painted markings and other site objects are retained. */
(function(){'use strict';
async function apply(T,L,group,obj,s){
 if(s.roadMaterialPromise)return s.roadMaterialPromise;
 s.roadMaterialPromise=(async()=>{
  const load=async(k,srgb)=>{const t=await new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/road-'+k+'.jpg',ok,undefined,bad));t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;};
  const [map,normal,roughness]=await Promise.all([load('albedo',true),load('normal',false),load('roughness',false)]);
  const mat=new T.MeshStandardMaterial({map,normalMap:normal,roughnessMap:roughness,normalScale:new T.Vector2(.65,.65),roughness:1,metalness:0,color:0xd6d6d6});
  let count=0;const p=new T.Vector3();
  function surface(o,force=false){
   if(!o.isMesh||!o.geometry?.attributes?.position||Array.isArray(o.material)||o.material.transparent)return;
   const n=(o.name+' '+(o.material.name||'')).toLowerCase();
   if(/stripe|marking|paint|line|curb|barrier|guard|post|sign|bollard|lamp/.test(n))return;
   if(!force&&!/asphalt|tarmac|road|pavement/.test(n))return;
   const g=o.geometry.clone(),pos=g.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(pos.count*2),2);
   o.updateWorldMatrix(true,false);
   for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);uv.setXY(i,p.x/3,p.z/3);}
   g.setAttribute('uv',uv);o.geometry=g;o.material=mat;o.receiveShadow=true;count++;
  }
  surface(s.road,true);const ring=obj.getObjectByName('env_asphalt_ring');ring?.traverse(o=>surface(o,true));obj.getObjectByName('env_roads')?.traverse(o=>surface(o));
  s.roadMaterials=count;dressRoad(T,s);
  // Matte edge paint, with dashed centreline on the authored service road.
  const len=s.road.geometry.parameters.depth,paint=new T.MeshStandardMaterial({color:0xbab9ab,roughness:.95,metalness:0});
  function strip(x,z,w,l){const m=new T.Mesh(new T.BoxGeometry(w,.008,l),paint);m.position.set(x,.096,z);m.name='Service road marking';s.road.add(m);}
  strip(-2.72,0,.10,len-1);strip(2.72,0,.10,len-1);
  for(let z=-len/2+4;z<len/2-4;z+=9)strip(0,z,.10,3);
  console.log('Photo asphalt material meshes',count);
 })().catch(e=>{console.warn('Asphalt PBR unavailable',e.message);s.roadMaterials=0;});
 return s.roadMaterialPromise;
}

/* Close-range site dressing, in world metres. Keep source placement and
 * surveyed terrain; replace only stylised surfaces and visible tree meshes. */
function random(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function texture(T,canvas,srgb){const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;}
function concreteMaps(T){
 const n=512,r=random(173),c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d'),im=ctx.createImageData(n,n),h=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,v=r(),cloud=6*Math.sin(x*2*Math.PI/n)*Math.cos(y*4*Math.PI/n)+4*Math.sin((x+y)*6*Math.PI/n);
  const base=151+cloud+(v-.5)*27-(r()<.025?31:0)-Math.max(0,Math.sin(x*2*Math.PI/n)*Math.sin(y*4*Math.PI/n))*9;
  h[i]=v*.22+cloud*.018;im.data.set([base+5,base+3,base,255],i*4);
 }
 ctx.putImageData(im,0,0);
 const nc=document.createElement('canvas');nc.width=nc.height=n;const nx=nc.getContext('2d'),nm=nx.createImageData(n,n);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*.7,b=(at(x,y-1)-at(x,y+1))*.7,l=Math.hypot(a,b,1);nm.data.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 nx.putImageData(nm,0,0);return {map:texture(T,c,true),normalMap:texture(T,nc,false)};
}
// Gravel shoulders and irregular translucent tire/dirt traces on the new service road.
function dressRoad(T,s){
 const road=s.road;if(!road||road.userData.dressed)return;road.userData.dressed=true;
 const len=road.geometry.parameters.depth,r=random(6482),n=256,c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d'),im=ctx.createImageData(n,n);
 for(let i=0;i<n*n;i++){const v=94+r()*62;im.data.set([v+17,v+9,v,255],i*4);}ctx.putImageData(im,0,0);
 const map=texture(T,c,true);map.repeat.set(1,Math.max(1,len/2));
 const gravel=new T.MeshStandardMaterial({map,color:0xb9ad98,roughness:.99,metalness:0});
 for(const side of [-1,1]){
  const pos=[],uv=[],ix=[];const steps=Math.ceil(len/2);
  for(let j=0;j<=steps;j++){const z=-len/2+len*j/steps,w=.65+r()*.6;pos.push(side*3,-.087,z,side*(3+w),-.087,z);uv.push(0,j/steps,1,j/steps);if(j){const k=j*2;ix.push(k-2,k,k-1,k-1,k,k+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(side<0?ix.reverse():ix);g.computeVertexNormals();const m=new T.Mesh(g,gravel);m.name='Compacted gravel shoulder';m.receiveShadow=true;road.add(m);
 }
 const wear=document.createElement('canvas');wear.width=128;wear.height=512;const w=wear.getContext('2d');
 for(let i=0;i<1400;i++){const x=r()*128,y=r()*512,edge=Math.pow(Math.abs(x-64)/64,5),track=Math.exp(-Math.pow((Math.abs(x-64)-25)/6,2));w.fillStyle= 'rgba('+(edge>.3?'115,92,63':'29,29,27')+','+((edge*.11+track*.055)*r()).toFixed(3)+')';w.fillRect(x,y,1+r()*7,2+r()*21);}
 const t=texture(T,wear,true);t.repeat.set(1,Math.max(1,len/28));const m=new T.Mesh(new T.PlaneGeometry(5.98,len-.05),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.rotation.x=-Math.PI/2;m.position.y=.091;m.name='Subtle wheel wear and dusty edges';m.receiveShadow=true;road.add(m);
}
function metreUV(T,o,scale){
 const g=o.geometry.clone(),p=g.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2),v=new T.Vector3();
 o.updateWorldMatrix(true,false);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);uv.setXY(i,v.x/scale,v.z/scale);}
 g.setAttribute('uv',uv);o.geometry=g;
}
function leafMap(T){
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),r=random(2929);
 // Broken silhouette: small individual leaves, gaps and fine twig structure.
 for(let i=0;i<650;i++){const a=r()*Math.PI*2,d=Math.sqrt(r())*(.84+.15*Math.sin(a*5)),u=128+Math.cos(a)*d*118,v=128+Math.sin(a)*d*118;
  const tone=67+Math.floor(r()*51);x.fillStyle='rgb('+Math.round(tone*.87)+','+tone+','+Math.round(tone*.63)+')';
  x.beginPath();x.ellipse(u,v,2+r()*4,1+r()*2,a+r(),0,Math.PI*2);x.fill();
 }
 const t=texture(T,c,true);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t;
}
function batch(T,group,name,geometry,material,items){
 if(!items.length)return null;
 const mesh=new T.InstancedMesh(geometry,material,items.length),dummy=new T.Object3D();
 items.forEach((v,i)=>{dummy.position.copy(v.p);dummy.quaternion.copy(v.q);dummy.scale.copy(v.s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(v.c)mesh.setColorAt(i,v.c);});
 mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere?.();group.add(mesh);return mesh;
}
function enhance(T,L,group,obj,s){
 if(s.realism?.root===obj)return s.realism.report;
 if(s.realism?.layer){const old=s.realism.layer;old.removeFromParent();old.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
 const layer=new T.Group();layer.name='Launch site detail — metres';group.add(layer);
 const report={concreteMeshes:0,vehicleMeshes:0,vehiclesScaled:0,vehiclesHidden:0,vegetationMeshes:0,treesRebuilt:0,treesExcluded:0,leafClusters:0,grassClumps:0,grassSpecies:{},maskViolations:0,grassReady:false};
 s.realism={root:obj,layer,report};
 const maps=concreteMaps(T),concrete=new T.MeshStandardMaterial({...maps,color:0xe1dfd9,roughness:.94,metalness:0,normalScale:new T.Vector2(.6,.6)});
 const treeNodes=[],vehicleNodes=[],seen=new Set(),r=random(20261206),G=window.UniverseSiteGrade;
 const plantNode=/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i;
 const vehicleNode=/^(?:env_dl_)?(?:car|truck|pickup|suv|van|vehicle|sedan|bus|service_truck)(?:[_ .-]?\d+)*$/i;
 const footprint=b=>Math.max(b.max.x-b.min.x,b.max.z-b.min.z)*.71;
 const acceptedTrees=[];
 const safeVehicle=(x,z,rad)=>!G.overlaps({minX:x-rad,maxX:x+rad,minZ:z-rad,maxZ:z+rad},s.clutter.landing,3)&&Math.hypot(x-L.padPos.x,z-L.padPos.z)>55;

 obj.updateMatrixWorld(true);
 obj.traverse(o=>{
  if(!o.visible)return;const name=o.name.toLowerCase();
  if(plantNode.test(name)){
   const b=new T.Box3().setFromObject(o),center=b.getCenter(new T.Vector3()),radius=footprint(b);
   if(G.vegetationExcluded(s,center.x,center.z,radius,true)){o.visible=false;report.treesExcluded++;return;}
   if(/^env_dl_(?:tree2?|liveoak(?:_landmark)?|birch|pine)_\d+$/.test(name))treeNodes.push(o);
  }
  if(vehicleNode.test(name))vehicleNodes.push(o);
  if(!o.isMesh||!o.material||Array.isArray(o.material))return;
  let ancestry='',p=o;while(p&&p!==obj){if(!p.visible)return;ancestry+=' '+p.name.toLowerCase();p=p.parent;}
  const n=name+' '+(o.material.name||'').toLowerCase();
  const vehicle=/(?:^|[^a-z])(?:car|cars|truck|pickup|suv|van|vehicle|sedan|bus)(?:[^a-z]|$)/.test(ancestry+' '+n);
  const plant=/env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+/.test(ancestry);
  if(vehicle&&o.material.isMeshStandardMaterial){
   const m=o.material.clone();o.material=m;const k=n;
   if(/tire|tyre|rubber/.test(k)){m.color.set(0x292a29);m.roughness=.88;m.metalness=0;}
   else if(/glass|window|windshield/.test(k)){m.roughness=.19;m.metalness=.08;m.color.lerp(new T.Color(0x35434a),.45);}
   else if(/rim|chrome|metal|wheel_hub/.test(k)){m.roughness=.38;m.metalness=.72;}
   else{m.color.lerp(new T.Color(0x858785),.65);m.roughness=.37;m.metalness=.22;} m.envMapIntensity=/glass|window|windshield/.test(k)?1:.65;
   m.needsUpdate=true;o.castShadow=true;o.receiveShadow=true;report.vehicleMeshes++;
  }else if(plant&&o.material.isMeshStandardMaterial){
   const m=o.material.clone();o.material=m;
   m.color.lerp(new T.Color(/bark|trunk|wood/.test(n)?0x75675a:0x737b53),.38);m.roughness=.93;m.metalness=0;m.needsUpdate=true;o.castShadow=true;o.receiveShadow=true;report.vegetationMeshes++;
  }else if(/concrete|cement/.test(n+' '+ancestry)&&!/paint|stripe|marking|sign|bolt|pipe|grate/.test(n)&&!o.material.transparent&&o.geometry?.attributes?.position){
   // Only horizontal concrete; preserve tower, equipment, vertical faces and markings.
   const b=new T.Box3().setFromObject(o),v=b.getSize(new T.Vector3());
   if(v.x>1&&v.z>1&&v.y<Math.min(v.x,v.z)*.22){metreUV(T,o,3.5);o.material=concrete;o.receiveShadow=true;report.concreteMeshes++;}
  }
 });
 // Retain only identifiable vehicles in authored service/parking areas or near a service road,
 // not on the landing envelope or in the immediate launch safety space.
 const vehicles=new Set(vehicleNodes);
 for(const o of vehicleNodes){
  let ancestor=o.parent,names='';while(ancestor&&ancestor!==obj){if(vehicles.has(ancestor))break;names+=' '+ancestor.name;ancestor=ancestor.parent;}if(ancestor&&vehicles.has(ancestor))continue;
  const b=new T.Box3().setFromObject(o),v=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),length=Math.max(v.x,v.z);
  if(!Number.isFinite(length)||length<.5||v.y<.3)continue;
  const target=/truck|bus/i.test(o.name)?6.4:4.7;
  if(length<target*.72||length>target*1.28){o.scale.multiplyScalar(target/length);o.updateWorldMatrix(true,true);
   const after=new T.Box3().setFromObject(o),ac=after.getCenter(new T.Vector3()),wp=o.getWorldPosition(new T.Vector3());
   wp.add(new T.Vector3(c.x-ac.x,b.min.y-after.min.y,c.z-ac.z));o.position.copy(o.parent.worldToLocal(wp));o.updateWorldMatrix(true,true);report.vehiclesScaled++;}
  const bb=new T.Box3().setFromObject(o),center=bb.getCenter(new T.Vector3()),radius=footprint(bb);
  const staged=/parking|service|staging|garage/i.test(names+' '+o.name);
  const roadside=G.segmentHits(s.clutter.roadA,s.clutter.roadB,{minX:center.x-radius,maxX:center.x+radius,minZ:center.z-radius,maxZ:center.z+radius},14);
  const onRoad=G.segmentHits(s.clutter.roadA,s.clutter.roadB,{minX:center.x-radius,maxX:center.x+radius,minZ:center.z-radius,maxZ:center.z+radius},3.1);
  const fenced=s.vegetationMasks.some(b=>G.overlaps({minX:center.x-radius,maxX:center.x+radius,minZ:center.z-radius,maxZ:center.z+radius},b,0));
  if(!safeVehicle(center.x,center.z,radius)||onRoad||(!staged&&(!roadside||fenced))){o.visible=false;report.vehiclesHidden++;}
 }
 const leaves=[],branches=[],up=new T.Vector3(0,1,0),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
 function branch(from,to,radius){dir.subVectors(to,from);const len=dir.length();if(len<.05)return;branches.push({p:from.clone().add(to).multiplyScalar(.5),q:new T.Quaternion().setFromUnitVectors(up,dir.normalize()),s:new T.Vector3(radius,len,radius),c:new T.Color().setRGB(.78+r()*.19,.76+r()*.20,.70+r()*.22)});}
 // Preserve authored tree locations, replace only close-range broadleaf/pine silhouettes.
 for(const o of treeNodes){
  if(seen.has(o)||!o.visible)continue;let parent=o.parent,visible=true;while(parent&&parent!==obj){if(!parent.visible||seen.has(parent)){visible=false;break;}parent=parent.parent;}if(!visible)continue;
  const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),h=size.y*(.78+r()*.48),w=Math.max(size.x,size.z)*(.75+r()*.50);
  if(!Number.isFinite(h+w)||h<1.8||h>28||w<.65||Math.hypot(center.x-L.padPos.x,center.z-L.padPos.z)>300||report.treesRebuilt>=180)continue;
  // Break authored rows using bounded deterministic offsets and reject overlaps.
  const old=center.clone();center.x+=(r()-.5)*8;center.z+=(r()-.5)*8;
  const radius=Math.max(.45,w*.56);
  if(G.vegetationExcluded(s,center.x,center.z,radius+2,true))center.copy(old);
  if(G.vegetationExcluded(s,center.x,center.z,radius+2,true)||acceptedTrees.some(t=>Math.hypot(t.x-center.x,t.z-center.z)<(t.r+radius)*.9)){o.visible=false;report.treesExcluded++;continue;}
  acceptedTrees.push({x:center.x,z:center.z,r:radius});
  const cfg=group.userData.surfaceConfig,ground=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,center.x,center.z):box.min.y;
  const y=Number.isFinite(ground)?ground:box.min.y,pine=/pine/.test(o.name);
  a.set(center.x,y,center.z);b.set(center.x+(r()-.5)*h*.17,y+h*.82,center.z+(r()-.5)*h*.17);
  branch(a,b,Math.max(.055,h*(.017+r()*.017)));
  const clusters=pine?24:32;
  for(let j=0;j<clusters;j++){
   const angle=j*2.399963+r()*.3,level=pine?.32+.62*j/clusters:.49+r()*.43;
   const spread=radius*(pine?(1-level)*1.45:Math.sqrt(Math.max(.12,1-Math.pow((level-.72)/.27,2))))*(.4+r()*.6);
   const p=new T.Vector3(center.x+Math.cos(angle)*spread,y+h*level,center.z+Math.sin(angle)*spread);
   if(j%4===0)branch(new T.Vector3(center.x,y+h*Math.max(.22,level-.26),center.z),p,Math.max(.026,h*.009));
   const width=Math.max(.5,radius*(.65+r()*.48)),height=width*(pine?.75:.78+r()*.32);
   for(let k=0;k<3;k++){q.setFromEuler(new T.Euler((r()-.5)*.65,angle+k*Math.PI/3,(r()-.5)*.45));leaves.push({p:p.clone(),q:q.clone(),s:new T.Vector3(width,height,1),c:new T.Color().setRGB(.68+r()*.24,.72+r()*.22,.55+r()*.25)});}
  }
  o.visible=false;seen.add(o);report.treesRebuilt++;
 }
 const bark=new T.MeshStandardMaterial({color:0x66594b,roughness:1,metalness:0});
 batch(T,layer,'Tree trunks and branches',new T.CylinderGeometry(.6,1,1,7),bark,branches);
 const foliage=new T.MeshStandardMaterial({map:leafMap(T),color:0xffffff,alphaTest:.48,side:T.DoubleSide,roughness:1,metalness:0});
 batch(T,layer,'Individual leaf canopy clusters',new T.PlaneGeometry(1,1),foliage,leaves);report.leafClusters=leaves.length;
 console.log('Launch site realism',JSON.stringify(report));return report;
}
// Four actual blade geometries: no billboard grass, deterministic dry coastal patches.
const species=[
 {name:'coastal wiregrass',blades:9,height:[.15,.40],width:[.006,.018],lean:.17,root:0x595b3b,tip:0xa7a17a},
 {name:'salt-tolerant broadleaf grass',blades:7,height:[.09,.23],width:[.015,.029],lean:.13,root:0x4c5638,tip:0x868b58},
 {name:'dry broom sedge',blades:12,height:[.24,.56],width:[.005,.013],lean:.24,root:0x756044,tip:0xc1aa78},
 {name:'sparse low scrub',blades:5,height:[.035,.12],width:[.014,.035],lean:.07,root:0x646347,tip:0x96916b}
];
function tuft(T,d,seed){
 const r=random(seed),pos=[],idx=[],colors=[],root=new T.Color(d.root),tip=new T.Color(d.tip);
 for(let j=0;j<d.blades;j++){
  const a=r()*Math.PI*2,w=d.width[0]+r()*(d.width[1]-d.width[0]),h=d.height[0]+r()*(d.height[1]-d.height[0]),lean=d.lean*(.35+r()*.65),x=(r()-.5)*.15,z=(r()-.5)*.15,dx=Math.cos(a)*w,dz=Math.sin(a)*w,lx=Math.sin(a)*lean,lz=-Math.cos(a)*lean,k=pos.length/3;
  pos.push(x-dx,0,z-dz,x+dx,0,z+dz,x+lx*.28-dx*.65,h*.48,z+lz*.28-dz*.65,x+lx*.28+dx*.65,h*.48,z+lz*.28+dz*.65,x+lx,h,z+lz);
  idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
  for(const c of [root,root,root.clone().lerp(tip,.43),root.clone().lerp(tip,.43),tip])colors.push(c.r,c.g,c.b);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function grass(T,group){
 const s=group.userData.siteGrade,st=s?.realism,cfg=group.userData.surfaceConfig,hd=group.userData.siteImagery,G=window.UniverseSiteGrade;
 if(!st||st.grassReady||!cfg?.realDem||!hd?.map?.image||!window.UniverseTerrain)return;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;const ctx=canvas.getContext('2d',{willReadFrequently:true});let pixels;
 try{ctx.drawImage(hd.map.image,0,0,1024,1024);pixels=ctx.getImageData(0,0,1024,1024).data;}catch(e){console.warn('Grass imagery sampling unavailable',e.message);return;}
 const r=random(87212),items=species.map(()=>[]),patch=(x,z)=>.5+.23*Math.sin(x*.072+Math.sin(z*.11))+.18*Math.cos(z*.088-x*.027)+.09*Math.sin(x*.37+z*.28);
 const small=Math.min(screen.width,screen.height)<=820&&new URLSearchParams(location.search).get('v60')!=='master',budget=small?8500:23000;
 let count=0;
 for(let j=0;j<budget*18&&count<budget;j++){
  const x=(r()-.5)*520,z=(r()-.5)*520,scale=.48+r()*1.05;
  if(G.vegetationExcluded(s,x,z,.53*scale))continue;
  const px=Math.floor((x/hd.span+.5)*1024),py=Math.floor((z/hd.span+.5)*1024);if(px<0||py<0||px>=1024||py>=1024)continue;
  const k=(py*1024+px)*4,rr=pixels[k],gg=pixels[k+1],bb=pixels[k+2];
  const green=gg>rr*.97&&gg>bb*1.08&&gg>35&&gg<184;
  const dry=rr>bb*1.16&&gg>bb*1.10&&rr>65&&rr<195&&Math.abs(rr-gg)<35;
  if(!green&&!dry)continue;
  const density=patch(x,z);if(density<.30||r()>density*(green?.83:.34))continue;
  const y=UniverseTerrain.worldHeight(cfg,x,z);if(!Number.isFinite(y))continue;
  const i=dry||density<.46?(r()<.72?2:3):(r()<.56?0:r()<.75?1:3);
  const tone=.75+r()*.24;items[i].push({p:new T.Vector3(x,y-.009,z),q:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r()*Math.PI*2),s:new T.Vector3(scale*(.75+r()*.3),scale,scale),c:new T.Color().setRGB(tone*(.96+r()*.06),tone,tone*(.87+r()*.12))});count++;
 }
 for(let i=0;i<species.length;i++){const d=species[i],m=batch(T,st.layer,d.name,tuft(T,d,912+i),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96,metalness:0}),items[i]);if(m){m.castShadow=false;m.userData.noSiteShadow=true;}st.report.grassSpecies[d.name]=items[i].length;}
 st.report.maskViolations=items.flat().filter(v=>G.vegetationExcluded(s,v.p.x,v.p.z,.50*Math.max(v.s.x,v.s.z))).length;
 st.grassReady=true;st.report.grassReady=true;st.report.grassClumps=count;console.log('Launch site grass clumps',JSON.stringify(st.report));
}

window.UniverseRoadMaterials={apply,enhance,grass};
})();