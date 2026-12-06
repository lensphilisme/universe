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
 margin+=.5;let changed=0,maxExcess=0,checked=0;
 for(let i=0;i<p.count;i++){
  v.set(p.getX(i),raw[i],p.getZ(i)).applyMatrix4(mat);
  const h=height(s.zones,v.x,v.z,v.y,margin);
  if(Math.abs(h-v.y)>1e-6)changed++;
  v.y=h;
  for(const b of s.zones)if(distance(v.x,v.z,b)<=margin){checked++;maxExcess=Math.max(maxExcess,h-b.cap);}
  w.copy(v).applyMatrix4(inv);p.setY(i,w.y);
 }
 p.needsUpdate=true;mesh.geometry.computeVertexNormals();
 const box=new T.Box3().setFromBufferAttribute(p);mesh.geometry.boundingBox=box;mesh.geometry.boundingSphere=box.getBoundingSphere(new T.Sphere());
 mesh.userData.siteGradeReport={margin,changed,checked,maxExcess};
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
 const lz=L.lzPos;
 s.zones.push({minX:lz.x-17,maxX:lz.x+17,minZ:lz.z-17,maxZ:lz.z+17,cap,blend:26});
 // Connect the landing zone to the original asphalt ring with a short
 // separate service road. This is an authored simulator site improvement,
 // not a claim about the surveyed real Kennedy road network.
 if(s.road){s.road.removeFromParent();s.road.geometry.dispose();s.road.material.dispose();}
 const dx=lz.x-cx,dz=lz.z-cz,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 const start=54,end=len-12,roadLen=Math.max(1,end-start),mx=cx+ux*(start+end)/2,mz=cz+uz*(start+end)/2;
 const road=new T.Mesh(new T.BoxGeometry(6,.18,roadLen),new T.MeshStandardMaterial({color:0x4b4d4e,roughness:.96,metalness:0}));road.rotation.y=Math.atan2(ux,uz);road.position.set(mx,cap+.11,mz);road.name='Landing zone service road';road.receiveShadow=true;group.add(road);road.updateMatrixWorld(true);s.road=road;
 s.zones.push(boxZone(new T.Box3().setFromObject(road),cap,25,3));
 s.ready=true;s.cap=cap;s.padBounds={min:padBox.min.toArray(),max:padBox.max.toArray()};s.separation=len;
 if(group.userData.surfaceConfig)group.userData.surfaceConfig.siteGrade=s;
 L.siteGrade=s;L.lzPos.y=cap+.3;
 for(const o of L.legacyLanding||[])o.position.y=cap+(o===L.legacyLanding[0] ? .1 : .42);
 if(L.siteTags?.[1])L.siteTags[1].position.y=cap+16;
 if(group.userData.groundMesh)s.meshes.add(group.userData.groundMesh);
 for(const m of s.meshes)applyMesh(T,group,m);
 return s;
}
function report(s){if(!s?.ready)return null;let meshes=0,checked=0,changed=0,maxExcess=0;for(const m of s.meshes){const r=m.userData.siteGradeReport;if(!r)continue;meshes++;checked+=r.checked;changed+=r.changed;maxExcess=Math.max(maxExcess,r.maxExcess);}
 return {meshes,checked,changed,maxExcess,separation:s.separation,gradeY:s.cap,zones:s.zones.length,padBounds:s.padBounds};}
const api={height,distance,boxZone,applyMesh,install,report};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseSiteGrade=api;
})(typeof window!=='undefined'?window:globalThis);
