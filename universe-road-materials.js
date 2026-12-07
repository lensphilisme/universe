/* Photograph-based asphalt with metre-scaled UVs, separate road markings.
 * Existing painted markings and other site objects are retained. */
(function(){'use strict';
async function apply(T,L,group,obj,s){
 if(s.roadMaterialPromise)return s.roadMaterialPromise;
 s.roadMaterialPromise=(async()=>{
  const load=async(k,srgb)=>{const t=await new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/road-'+k+'.jpg',ok,undefined,bad));t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;};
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
  s.roadMaterials=count;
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
function texture(T,canvas,srgb){const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;}
/* Layered ground detail: orthophoto stays low-frequency base; these
 * world-metre detail families break it up. Each family gets albedo +
 * normal + roughness from a procedural height field. */
function detailMaps(T,seed,base,speckle,roughBase){
 const n=256,r=random(seed),c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d'),im=ctx.createImageData(n,n),h=new Float32Array(n*n),rc=document.createElement('canvas');rc.width=rc.height=n;
 const rx=rc.getContext('2d'),rim=rx.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,v=r(),cl=.5+.5*Math.sin(x*.11+seed)*Math.cos(y*.09);
  h[i]=v*.7+cl*.3;const s=v<.12?speckle:base,contr=1+(v-.5)*.55+(cl-.5)*.3;
  // contrast recovery + warm/dry bias baked into detail albedo
  im.data.set([Math.min(255,s[0]*contr*1.06),Math.min(255,s[1]*contr),Math.min(255,s[2]*contr*.92),255],i*4);
  const rv=Math.max(0,Math.min(255,roughBase+(v-.5)*70));rim.data.set([rv,rv,rv,255],i*4);}
 ctx.putImageData(im,0,0);rx.putImageData(rim,0,0);
 const nc=document.createElement('canvas');nc.width=nc.height=n;const nx=nc.getContext('2d'),nm=nx.createImageData(n,n);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*1.4,b=(at(x,y-1)-at(x,y+1))*1.4,l=Math.hypot(a,b,1);nm.data.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 nx.putImageData(nm,0,0);
 return {map:texture(T,c,true),normalMap:texture(T,nc,false),roughnessMap:texture(T,rc,false)};
}
const FAMILIES=[
 ['sand',[196,178,140],[150,128,96],235],['scrub',[112,116,78],[70,78,48],250],
 ['gravel',[150,146,138],[96,94,90],242],['dirt',[156,132,104],[104,84,62],248],
 ['drygrass',[168,158,104],[116,110,66],252]];
function concreteMaps(T){
 const n=512,r=random(173),c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d'),im=ctx.createImageData(n,n),h=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,v=r(),cloud=6*Math.sin(x*2*Math.PI/n)*Math.cos(y*4*Math.PI/n)+4*Math.sin((x+y)*6*Math.PI/n);
  const base=151+cloud+(v-.5)*20-(r()<.018?24:0);
  h[i]=v*.22+cloud*.018;im.data.set([base+5,base+3,base,255],i*4);
 }
 ctx.putImageData(im,0,0);
 const nc=document.createElement('canvas');nc.width=nc.height=n;const nx=nc.getContext('2d'),nm=nx.createImageData(n,n);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*.7,b=(at(x,y-1)-at(x,y+1))*.7,l=Math.hypot(a,b,1);nm.data.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 nx.putImageData(nm,0,0);return {map:texture(T,c,true),normalMap:texture(T,nc,false)};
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
  const tone=75+Math.floor(r()*45);x.fillStyle='rgb('+Math.round(tone*.81)+','+tone+','+Math.round(tone*.53)+')';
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
function groundDetail(T,L,layer,group,s,report){
 const cfg=group.userData.surfaceConfig,hd=group.userData.siteImagery,r=random(4451);
 let pixels=null;
 if(hd?.map?.image){try{const cv=document.createElement('canvas');cv.width=cv.height=512;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(hd.map.image,0,0,512,512);pixels=cx.getImageData(0,0,512,512).data;}catch(e){}}
 const items={};for(const [name] of FAMILIES)items[name]=[];
 let violations=0;
 for(let j=0;j<26000;j++){
  const x=(r()-.5)*420,z=(r()-.5)*420;
  const cw=window.UniverseSiteGrade?UniverseSiteGrade.clearanceWeight(s,x,z):1;
  if(cw<.25)continue;
  let fam;
  if(pixels&&hd.span){const px=Math.floor((x/hd.span+.5)*512),py=Math.floor((z/hd.span+.5)*512);
   if(px<0||py<0||px>=512||py>=512)continue;const k=(py*512+px)*4;
   const w=UniverseSiteGrade.classify(pixels[k],pixels[k+1],pixels[k+2],cw);
   if(w.paved>.5)continue;
   fam=w.sand>=w.scrub&&w.sand>=w.gravel?'sand':w.scrub>=w.gravel?'scrub':w.gravel>=w.compactedSoil?'gravel':r()<.5?'dirt':'drygrass';
   if(w.sparseGrass>.5)fam='drygrass';
  }else fam=FAMILIES[Math.floor(r()*FAMILIES.length)][0];
  const y=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,x,z):s.cap;
  if(!Number.isFinite(y))continue;
  if(cw<=0)violations++;
  const rad=1.6+r()*4.2;
  items[fam].push({p:new T.Vector3(x,y+.02+r()*.02,z),q:new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,r()*Math.PI*2)),s:new T.Vector3(rad,rad*(.6+r()*.6),1),c:new T.Color().setRGB(.82+r()*.3,.82+r()*.3,.8+r()*.28)});
 }
 report.groundFamilies=0;report.detailPatches=0;
 FAMILIES.forEach(([name,base,speck,rough],i)=>{
  const list=items[name].slice(0,900);if(!list.length)return;
  const maps=detailMaps(T,900+i*37,base,speck,rough);
  const mat=new T.MeshStandardMaterial({...maps,roughness:1,metalness:0,normalScale:new T.Vector2(.85,.85),polygonOffset:true,polygonOffsetFactor:-1});
  const m=batch(T,layer,'Ground detail '+name,new T.CircleGeometry(1,18),mat,list);
  if(m){m.castShadow=false;report.groundFamilies++;report.detailPatches+=list.length;}
 });
 report.exclusionViolations=violations;
}
function speciesScatter(T,L,layer,group,s,report){
 const cfg=group.userData.surfaceConfig,r=random(77123);
 const pineTrunk=[],pineCanopy=[],oakTrunk=[],oakCanopy=[],palmetto=[],contact=[];
 const up=new T.Vector3(0,1,0);
 // Ecological clusters outside compound; meso patchiness via cluster centres.
 for(let c=0;c<46;c++){
  const a=r()*Math.PI*2,dist=105+r()*105,cx=L.padPos.x+Math.cos(a)*dist,cz=L.padPos.z+Math.sin(a)*dist;
  const kind=c%3,members=4+Math.floor(r()*9);
  for(let j=0;j<members;j++){
   const x=cx+(r()-.5)*34,z=cz+(r()-.5)*34;
   if(window.UniverseSiteGrade&&UniverseSiteGrade.clearanceWeight(s,x,z)<.55)continue;
   const y=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,x,z):s.cap;
   if(!Number.isFinite(y))continue;
   const age=.45+r()*1.05,lean=(r()-.5)*.14,q=new T.Quaternion().setFromEuler(new T.Euler(lean,r()*Math.PI*2,(r()-.5)*.12));
   contact.push({p:new T.Vector3(x,y+.03,z),q:new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0)),s:new T.Vector3(1.4*age,1.4*age,1)});
   if(kind===0){ // Florida slash pine: tall straight trunk, high sparse crown
    const h=(11+r()*6)*age;
    pineTrunk.push({p:new T.Vector3(x,y+h/2,z),q,s:new T.Vector3(.16,h,.16)});
    for(let k=0;k<5;k++)pineCanopy.push({p:new T.Vector3(x+(r()-.5)*1.6,y+h*(.78+k*.05),z+(r()-.5)*1.6),q:new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.5,r()*3,(r()-.5)*.5)),s:new T.Vector3(2.6*age,1.5*age,1),c:new T.Color().setRGB(.62+r()*.2,.72+r()*.2,.6+r()*.18)});
   }else if(kind===1){ // live oak: short thick trunk, wide low spreading crown
    const h=(5.5+r()*3)*age;
    oakTrunk.push({p:new T.Vector3(x,y+h/2,z),q,s:new T.Vector3(.34*age,h,.34*age)});
    for(let k=0;k<7;k++){const aa=k*2.4+r(),rr=(1.8+r()*2.4)*age;
     oakCanopy.push({p:new T.Vector3(x+Math.cos(aa)*rr,y+h*(.85+r()*.3),z+Math.sin(aa)*rr),q:new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.6,aa,(r()-.5)*.6)),s:new T.Vector3(3.4*age,2*age,1),c:new T.Color().setRGB(.7+r()*.22,.76+r()*.2,.64+r()*.2)});}
   }else{ // scrub palmetto: low fan rosette, no trunk
    for(let k=0;k<6;k++){const aa=k*Math.PI/3+r()*.5;
     palmetto.push({p:new T.Vector3(x+Math.cos(aa)*.5*age,y+.55*age,z+Math.sin(aa)*.5*age),q:new T.Quaternion().setFromEuler(new T.Euler(-.7,aa,0)),s:new T.Vector3(1.5*age,1.1*age,1),c:new T.Color().setRGB(.66+r()*.2,.74+r()*.2,.6+r()*.18)});}
   }
  }
 }
 const bark=new T.MeshStandardMaterial({color:0x6b5a49,roughness:1,metalness:0});
 const foliage=new T.MeshStandardMaterial({map:leafMap(T),alphaTest:.45,side:T.DoubleSide,roughness:1,metalness:0});
 batch(T,layer,'Slash pine trunks',new T.CylinderGeometry(.55,1,1,7),bark,pineTrunk);
 batch(T,layer,'Slash pine crowns',new T.PlaneGeometry(1,1),foliage,pineCanopy);
 batch(T,layer,'Live oak trunks',new T.CylinderGeometry(.6,1,1,8),bark,oakTrunk);
 batch(T,layer,'Live oak crowns',new T.PlaneGeometry(1,1),foliage,oakCanopy);
 batch(T,layer,'Scrub palmetto fans',new T.PlaneGeometry(1,1),foliage,palmetto);
 const cm=new T.MeshBasicMaterial({color:0x141a12,transparent:true,opacity:.34,depthWrite:false});
 const cmesh=batch(T,layer,'Contact grounding shadows',new T.CircleGeometry(1,20),cm,contact);
 if(cmesh)cmesh.castShadow=false;
 report.species={slashPine:pineTrunk.length,liveOak:oakTrunk.length,palmetto:Math.round(palmetto.length/6)};
 report.contactShadows=contact.length;
 report.vegetationTotal=pineTrunk.length+oakTrunk.length+Math.round(palmetto.length/6);
}
function shoulders(T,L,layer,group,s,report){
 if(!s.road)return;const r=random(31337);
 const maps=detailMaps(T,1207,[152,146,136],[98,95,90],242);
 const mat=new T.MeshStandardMaterial({...maps,vertexColors:true,roughness:1,metalness:0,normalScale:new T.Vector2(.9,.9),polygonOffset:true,polygonOffsetFactor:-2});
 s.road.updateWorldMatrix(true,false);
 const len=s.road.geometry.parameters.depth,halfW=3;
 report.shoulderMeshes=0;
 for(const side of[-1,1]){
  const pos=[],col=[],uv=[],idx=[],segs=90;
  for(let i=0;i<=segs;i++){
   const t=i/segs,z=-len/2+t*len;
   const wCore=1.1+Math.sin(t*23+side)*.45+r()*.7,wFringe=wCore+1+r()*1.8;
   const rows=[[halfW,0,[.62,.60,.56]],[halfW+wCore,.015,[.58,.55,.5]],[halfW+wFringe,-.03,[.72,.64,.5]]];
   for(const [off,dy,c] of rows){
    const v=new T.Vector3(side*off,.1+dy,z).applyMatrix4(s.road.matrixWorld);
    pos.push(v.x,v.y,v.z);const streak=r()<.14?.72:1;col.push(c[0]*streak,c[1]*streak,c[2]*streak);uv.push(v.x/2.5,v.z/2.5);
   }
   if(i<segs){const k=i*3;idx.push(k,k+3,k+1,k+1,k+3,k+4,k+1,k+4,k+2,k+2,k+4,k+5);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,mat);m.name='Procedural gravel shoulder';m.receiveShadow=true;layer.add(m);report.shoulderMeshes++;
 }
}
function enhance(T,L,group,obj,s){
 if(s.realism?.root===obj)return s.realism.report;
 if(s.realism?.layer){const old=s.realism.layer;old.removeFromParent();old.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
 const layer=new T.Group();layer.name='Launch site detail — metres';group.add(layer);
 const report={concreteMeshes:0,vehicleMeshes:0,vegetationMeshes:0,treesRebuilt:0,leafClusters:0,grassClumps:0};
 s.realism={root:obj,layer,report};
 const maps=concreteMaps(T),concrete=new T.MeshStandardMaterial({...maps,color:0xe1dfd9,roughness:.94,metalness:0,normalScale:new T.Vector2(.6,.6)});
 const treeNodes=[],seen=new Set(),r=random(20261206);
 obj.updateMatrixWorld(true);
 obj.traverse(o=>{
  if(!o.visible)return;const name=o.name.toLowerCase();
  if(/^env_dl_(?:tree2?|liveoak(?:_landmark)?|birch|pine)_\d+$/.test(name))treeNodes.push(o);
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
   else{m.color.lerp(new T.Color(0x858785),.30);m.roughness=.38;m.metalness=.20;}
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
 const leaves=[],branches=[],up=new T.Vector3(0,1,0),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
 function branch(from,to,radius){dir.subVectors(to,from);const len=dir.length();if(len<.05)return;branches.push({p:from.clone().add(to).multiplyScalar(.5),q:new T.Quaternion().setFromUnitVectors(up,dir.normalize()),s:new T.Vector3(radius,len,radius)});}
 // Preserve authored tree locations, replace only close-range broadleaf/pine silhouettes.
 for(const o of treeNodes){
  if(seen.has(o)||!o.visible)continue;let parent=o.parent,visible=true;while(parent&&parent!==obj){if(!parent.visible||seen.has(parent)){visible=false;break;}parent=parent.parent;}if(!visible)continue;
  const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),h=size.y,w=Math.max(size.x,size.z);
  if(!Number.isFinite(h+w)||h<1.8||h>28||w<.65||Math.hypot(center.x-L.padPos.x,center.z-L.padPos.z)>200||report.treesRebuilt>=120)continue;
  // Never replace plants excluded by the existing grading/layout pass.
  const cfg=group.userData.surfaceConfig,ground=cfg?.realDem&&window.UniverseTerrain?UniverseTerrain.worldHeight(cfg,center.x,center.z):box.min.y;
  const y=Number.isFinite(ground)?ground:box.min.y,pine=/pine/.test(o.name),radius=Math.max(.45,w*.46);
  a.set(center.x,y,center.z);b.set(center.x+(r()-.5)*h*.08,y+h*.82,center.z+(r()-.5)*h*.08);
  branch(a,b,Math.max(.055,h*.023));
  const clusters=pine?24:32;
  for(let j=0;j<clusters;j++){
   const angle=j*2.399963+r()*.3,level=pine?.32+.62*j/clusters:.49+r()*.43;
   const spread=radius*(pine?(1-level)*1.45:Math.sqrt(Math.max(.12,1-Math.pow((level-.72)/.27,2))))*(.4+r()*.6);
   const p=new T.Vector3(center.x+Math.cos(angle)*spread,y+h*level,center.z+Math.sin(angle)*spread);
   if(j%4===0)branch(new T.Vector3(center.x,y+h*Math.max(.22,level-.26),center.z),p,Math.max(.026,h*.009));
   const width=Math.max(.5,radius*(.65+r()*.48)),height=width*(pine?.75:.78+r()*.32);
   for(let k=0;k<3;k++){q.setFromEuler(new T.Euler((r()-.5)*.65,angle+k*Math.PI/3,(r()-.5)*.45));leaves.push({p:p.clone(),q:q.clone(),s:new T.Vector3(width,height,1),c:new T.Color().setRGB(.77+r()*.20,.80+r()*.17,.72+r()*.20)});}
  }
  o.visible=false;seen.add(o);report.treesRebuilt++;
 }
 const bark=new T.MeshStandardMaterial({color:0x66594b,roughness:1,metalness:0});
 batch(T,layer,'Tree trunks and branches',new T.CylinderGeometry(.6,1,1,7),bark,branches);
 const foliage=new T.MeshStandardMaterial({map:leafMap(T),color:0xffffff,alphaTest:.48,side:T.DoubleSide,roughness:1,metalness:0});
 batch(T,layer,'Individual leaf canopy clusters',new T.PlaneGeometry(1,1),foliage,leaves);report.leafClusters=leaves.length;
 try{groundDetail(T,L,layer,group,s,report);speciesScatter(T,L,layer,group,s,report);shoulders(T,L,layer,group,s,report);}catch(e){report.detailError=String(e.message||e);console.warn('Ground detail',e);}
 console.log('Launch site realism',JSON.stringify(report));return report;
}
function grass(T,group){
 const s=group.userData.siteGrade,st=s?.realism,cfg=group.userData.surfaceConfig,hd=group.userData.siteImagery;
 if(!st||st.grassReady||!cfg?.realDem||!hd?.map?.image||!window.UniverseTerrain)return;
 // Place actual blades only on vegetation-colored aerial pixels and outside
 // every graded footprint. No cards over roads, the apron or landing area.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d',{willReadFrequently:true});let pixels;
 try{ctx.drawImage(hd.map.image,0,0,512,512);pixels=ctx.getImageData(0,0,512,512).data;}catch(e){console.warn('Grass imagery sampling unavailable',e.message);return;}
 const r=random(87212),items=[],pos=[],idx=[],col=[];
 const dark=new T.Color(0x535b34),light=new T.Color(0x92916a);
 for(let j=0;j<7;j++){const angle=j*2.399963,w=.018+r()*.022,h=.13+r()*.17,lean=.035+r()*.055,x=(r()-.5)*.14,z=(r()-.5)*.14,dx=Math.cos(angle)*w,dz=Math.sin(angle)*w,k=pos.length/3;
  pos.push(x-dx,0,z-dz,x+dx,0,z+dz,x+Math.sin(angle)*lean,h,z+Math.cos(angle)*lean);idx.push(k,k+1,k+2);for(const c of [dark,dark,light])col.push(c.r,c.g,c.b);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
 for(let j=0;j<70000&&items.length<9500;j++){
  const x=(r()-.5)*390,z=(r()-.5)*390;
  if(s.zones.some(b=>window.UniverseSiteGrade.distance(x,z,b)<3))continue;
  if(s.clutter&&window.UniverseSiteGrade.overlaps({minX:x,maxX:x,minZ:z,maxZ:z},s.clutter.compound,2))continue;
  const px=Math.floor((x/hd.span+.5)*512),py=Math.floor((z/hd.span+.5)*512);if(px<0||py<0||px>=512||py>=512)continue;
  const k=(py*512+px)*4,rr=pixels[k],gg=pixels[k+1],bb=pixels[k+2];if(gg<rr*.99||gg<bb*1.07||gg<35||gg>180)continue;
  const y=UniverseTerrain.worldHeight(cfg,x,z);if(!Number.isFinite(y))continue;
  const scale=.65+r()*.65;items.push({p:new T.Vector3(x,y+.015,z),q:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r()*Math.PI*2),s:new T.Vector3(scale,scale,scale),c:new T.Color().setRGB(.78+r()*.2,.80+r()*.18,.75+r()*.2)});
 }
 const m=batch(T,st.layer,'Native sparse grass and coastal ground cover',g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1,metalness:0}),items);if(m)m.castShadow=false;
 st.grassReady=true;st.report.grassClumps=items.length;console.log('Launch site grass clumps',items.length);
}

window.UniverseRoadMaterials={apply,enhance,grass};
})();