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
 const mesh=new T.Mesh(g,m);mesh.name='Measured curved near-ground patch';mesh.frustumCulled=false;
 return {mesh,data,dispose(){g.dispose();if(m.map&&m.map!==sourceMaterial.map)m.map.dispose();m.dispose();mesh.removeFromParent();}};
}
function makeLander(T){
 const group=new T.Group();group.name='Universe generic powered lander (fictional)';
 const metal=new T.MeshStandardMaterial({color:0xadb1b5,metalness:.72,roughness:.32}),dark=new T.MeshStandardMaterial({color:0x272c32,metalness:.55,roughness:.45}),foil=new T.MeshStandardMaterial({color:0xb69a54,metalness:.65,roughness:.48}),white=new T.MeshStandardMaterial({color:0xe3e4df,metalness:.18,roughness:.55}),glass=new T.MeshStandardMaterial({color:0x172c3d,metalness:.65,roughness:.15});
 function mesh(g,m,x,y,z){const o=new T.Mesh(g,m);o.position.set(x,y,z);group.add(o);return o;}
 function rod(a,b,r,m=metal){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),c=A.clone().add(B).multiplyScalar(.5);const q=mesh(new T.CylinderGeometry(r,r,d.length(),8),m,c.x,c.y,c.z);q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return q;}
 mesh(new T.CylinderGeometry(1.85,2.1,1.3,12),foil,0,1.25,0);
 mesh(new T.CylinderGeometry(1.2,1.6,2.0,12),white,0,2.9,0);mesh(new T.CylinderGeometry(.65,1.2,.55,12),white,0,4.17,0);
 mesh(new T.CylinderGeometry(.65,.65,.15,16),dark,0,4.51,0);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,c=Math.cos(a),s=Math.sin(a);
  mesh(new T.SphereGeometry(.68,16,12),metal,1.42*c,1.6,1.42*s);
  const w=mesh(new T.BoxGeometry(.73,.52,.09),glass,.0,3.26,0);w.position.set(1.44*c,3.26,1.44*s);w.rotation.y=Math.PI/2-a;
  rod([1.65*c,1.15,1.65*s],[3.02*c,.16,3.02*s],.12);rod([1.7*c,1.85,1.7*s],[2.8*c,.37,2.8*s],.075,dark);
  mesh(new T.CylinderGeometry(.34,.52,.14,16),dark,3.02*c,.08,3.02*s);
  for(let j=0;j<3;j++){const q=a+(j-1)*.22;rod([1.9*Math.cos(q),1.0,1.9*Math.sin(q)],[1.9*Math.cos(q),1.8,1.9*Math.sin(q)],.035,dark);}
 }
 const engine=mesh(new T.CylinderGeometry(.28,.65,.75,24,1,true),dark,0,.64,0);engine.name='Main engine bell';
 for(let i=0;i<5;i++)mesh(new T.TorusGeometry(.34+i*.065,.035,8,24),metal,0,.92-i*.13,0).rotation.x=Math.PI/2;
 rod([.35,4.45,0],[.35,5.18,0],.025);mesh(new T.SphereGeometry(.07,8,8),metal,.35,5.18,0);
 const exhaust=new T.Group();exhaust.name='Thrust-driven exhaust proxy';exhaust.position.y=.25;group.add(exhaust);
 const layers=[];for(let i=0;i<3;i++){const m=new T.MeshBasicMaterial({color:[0xfff4d8,0xff9d45,0x799aff][i],transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});const o=new T.Mesh(new T.CylinderGeometry(.25+i*.11,.065+i*.06,1,20,1,true),m);o.position.y=-.5;exhaust.add(o);layers.push(o);}
 function pose(l,profile,stopped=false){const throttle=stopped?0:clamp((l.thrustN||0)/profile.thrustN,0,1);exhaust.visible=throttle>.001;const length=(l.id==='moon'?5:3)*(Math.sqrt(throttle));exhaust.scale.set(1+throttle*.4,Math.max(.001,length),1+throttle*.4);layers.forEach((o,i)=>o.material.opacity=throttle*[.6,.26,.13][i]);return {throttle,exhaustVisible:exhaust.visible,geometry:'fictional realtime mesh; not a flight-qualified design'};}
 return {group,pose};
}
root.UniverseDescentVisual={dir,geo,surface,patchData,makeTerrain,makeLander};
})(typeof window==='undefined'?globalThis:window);
