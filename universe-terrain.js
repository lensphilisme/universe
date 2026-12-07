(function(){'use strict';
const cache=new Map();
function load(id){if(!cache.has(id))cache.set(id,fetch('assets/terrain/'+id+'.json').then(r=>{if(!r.ok)throw Error('No surveyed grid');return r.json()}).then(d=>{if(!Number.isInteger(d.n)||d.n<2||d.heights.length!==d.n*d.n||!d.heights.every(Number.isFinite))throw Error('Bad DEM');return d;}).catch(()=>{window.UniverseLoadIssue&&UniverseLoadIssue('Terrain data','illustrative terrain in use');return null}));return cache.get(id);}
function sample(d,x,z){const u=Math.max(0,Math.min(d.n-1,(x/d.span+.5)*(d.n-1))),v=Math.max(0,Math.min(d.n-1,(z/d.span+.5)*(d.n-1))),i=Math.min(d.n-2,Math.floor(u)),j=Math.min(d.n-2,Math.floor(v)),a=u-i,b=v-j,at=(x,y)=>d.heights[y*d.n+x];return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;}
// Identical DEM sampling, normals and grade guard at all local tile edges.
const SITE_STEP=680/128,GUARD=Math.SQRT2*SITE_STEP+.5;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const texture=async(T,path)=>{const t=await new Promise((ok,bad)=>new T.TextureLoader().load(path,ok,undefined,bad));t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};
async function siteImagery(T,group){
 if(group.userData.siteImageryPromise)return group.userData.siteImageryPromise;
 return group.userData.siteImageryPromise=(async()=>{
  try{const r=await fetch('assets/terrain/earth-site-hd.json');if(!r.ok)throw Error('HD imagery not published');const m=await r.json();const small=Math.min(screen.width,screen.height)<=820&&new URLSearchParams(location.search).get('v60')!=='master';
   const map=await texture(T,'assets/terrain/'+(small?m.mobile:m.full));
   const state={map,span:m.span,pixels:map.image.width,source:m.source};group.userData.siteImagery=state;return state;
  }catch(e){console.warn('Site imagery fallback',e.message);window.UniverseLoadIssue&&UniverseLoadIssue('Site imagery','fallback ground in use');return null;}
 })();
}
function rawHeight(cfg,x,z){
 const d=cfg.realDem,inner=d.span/2,dist=Math.max(Math.abs(x),Math.abs(z))-inner;
 const q=cfg.regionDem?smooth(dist/240):0;
 const coarse=cfg.regionDem?sample(cfg.regionDem,x,z):sample(d,x,z);
 return sample(d,x,z)*(1-q)+coarse*q+d.offset-(x*x+z*z)/(2*6378137)*q;
}
function worldHeight(cfg,x,z){const y=rawHeight(cfg,x,z);return cfg.siteGrade?.ready?window.UniverseSiteGrade.height(cfg.siteGrade.zones,x,z,y,GUARD):y;}
function normals(T,cfg,m){
 const p=m.geometry.attributes.position,n=m.geometry.attributes.normal||new T.Float32BufferAttribute(new Float32Array(p.count*3),3);
 m.updateWorldMatrix(true,false);const v=new T.Vector3();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const e=1,dx=(worldHeight(cfg,v.x+e,v.z)-worldHeight(cfg,v.x-e,v.z))/(2*e),dz=(worldHeight(cfg,v.x,v.z+e)-worldHeight(cfg,v.x,v.z-e))/(2*e),l=Math.hypot(dx,1,dz);n.setXYZ(i,-dx/l,1/l,-dz/l);}
 n.needsUpdate=true;m.geometry.setAttribute('normal',n);
}
function prepare(T,cfg,group,m,reset=true){
 const p=m.geometry.attributes.position;m.updateWorldMatrix(true,false);const v=new T.Vector3(),inv=new T.Matrix4().copy(m.matrixWorld).invert();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);v.y=rawHeight(cfg,v.x,v.z);v.applyMatrix4(inv);p.setY(i,v.y);}
 m.userData.siteGradeMargin=GUARD;m.userData.siteNormals=()=>normals(T,cfg,m);
 p.needsUpdate=true;window.UniverseSiteGrade?.applyMesh(T,group,m,reset);normals(T,cfg,m);
}
function setMap(T,m,map,span){
 const p=m.geometry.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2),v=new T.Vector3();
 m.updateWorldMatrix(true,false);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);uv.setXY(i,v.x/span+.5,.5-v.z/span);}
 m.geometry.setAttribute('uv',uv);m.material.map=map;m.material.vertexColors=false;m.material.color.set(0xffffff);m.material.needsUpdate=true;
}
function makeRing(T,cfg,group,inner,outer,centerSegments,outerSegments,map,span,name){
 const a=[];for(let i=0;i<=outerSegments;i++)a.push(-outer+(outer-inner)*i/outerSegments);
 for(let i=1;i<=centerSegments;i++)a.push(-inner+2*inner*i/centerSegments);
 for(let i=1;i<=outerSegments;i++)a.push(inner+(outer-inner)*i/outerSegments);
 const N=a.length,pos=[],idx=[];
 for(const z of a)for(const x of a)pos.push(x,rawHeight(cfg,x,z),z);
 for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){if(i>=outerSegments&&i<outerSegments+centerSegments&&j>=outerSegments&&j<outerSegments+centerSegments)continue;
 const k=j*N+i;idx.push(k,k+N,k+1,k+1,k+N,k+1+N);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({map,roughness:1,metalness:0}));m.name=name;m.receiveShadow=true;group.add(m);prepare(T,cfg,group,m);setMap(T,m,map,span);return m;
}
async function backdrop(T,cfg,group){
 if(cfg.id!=='earth'||group.userData.earthBackdrop)return;
 const state={ready:false};group.userData.earthBackdrop=state;
 try{
  const d=cfg.regionDem||await load('earth-region');if(!d||!d.albedo)throw Error('Regional data unavailable');cfg.regionDem=d;
  const far=await texture(T,'assets/terrain/'+d.albedo),hd=await siteImagery(T,group);
  // Matching 128/256 subdivisions at both common boundaries. At 680m
  // use exactly the same vertices as the sixteen highest-detail tiles.
  if(hd){state.near=makeRing(T,cfg,group,340,680,128,64,hd.map,hd.span,'HD measured near-site terrain');
    state.far=makeRing(T,cfg,group,680,d.span/2,256,64,far,d.span,'Measured Cape Canaveral region');}
  else state.far=makeRing(T,cfg,group,340,d.span/2,128,64,far,d.span,'Measured Cape Canaveral region');
  state.ready=true;state.edgeSegments=128;state.sharedHeight=true;
 }catch(e){state.error=e.message;console.warn('Measured regional backdrop:',e.message);}
}
async function apply(T,cfg,group,heightFn){
 if(cfg.kind==='deck')return;
 const dem=await load(cfg.id);if(!dem||group.userData.demApplied)return;const ground=group.userData.groundMesh;if(!ground)return;
 // Keep launch structures grounded by preserving existing foundation datum.
 const oldBase=cfg.id==='earth'?(group.userData.launch?.groundDatum??heightFn(cfg,16,-34)):heightFn(cfg,0,0),datum=cfg.id==='earth'?sample(dem,16,-34):sample(dem,0,0);
 cfg.realDem={...dem,offset:oldBase-datum};group.userData.demApplied=true;
 if(cfg.id==='earth'){cfg.regionDem=await load('earth-region');const hd=await siteImagery(T,group);prepare(T,cfg,group,ground);if(hd)setMap(T,ground,hd.map,hd.span);}
 const p=ground.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,cfg.id==='earth'?rawHeight(cfg,p.getX(i),p.getZ(i)):heightFn(cfg,p.getX(i),p.getZ(i)));p.needsUpdate=true;ground.geometry.computeVertexNormals();ground.geometry.computeBoundingSphere();window.UniverseSiteGrade?.applyMesh(T,group,ground,true);if(dem.albedo&&!group.userData.siteImagery){new T.TextureLoader().load('assets/terrain/'+dem.albedo,tex=>{tex.colorSpace=T.SRGBColorSpace;ground.material.map=tex;ground.material.vertexColors=false;ground.material.color.set(0xffffff);ground.material.needsUpdate=true;});}
 // Remove fictional foliage, lake and clutter where the source contains no such geometry.
 for(const o of group.userData.syntheticProps||[])o.visible=false;
 if(window.UniverseRegionalTiles)UniverseRegionalTiles.attach(T,cfg,group);
 backdrop(T,cfg,group);
 if(cfg.id==='earth')window.UniverseRoadMaterials?.grass(T,group);
 const name=document.getElementById('surfDataSource');if(name&&document.body.classList.contains('surfacing')&&window.UniverseStatus?.().surface===cfg.id)name.textContent=dem.source+' · '+dem.resolution+' · '+dem.site;
}
// Compare real transformed vertices on every shared tile/ring boundary.
// Only invoked by the explicit QA capture hook (not in the render loop).
function auditEdges(T,group){
 const tileState=group.userData.regionalTiles,back=group.userData.earthBackdrop;
 if(!tileState?.stitched||!back?.ready)return null;
 const map=new Map(),v=new T.Vector3();let pairs=0,maxGap=0,maxNormal=0,outerPairs=0,localPairs=0;
 const consume=(m,filter,type)=>{
  const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;m.updateWorldMatrix(true,false);
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);if(!filter(v))continue;
   const key=Math.round(v.x*1000)+':'+Math.round(v.z*1000),a=[v.y,n.getX(i),n.getY(i),n.getZ(i),type];
   if(map.has(key)){const b=map.get(key);pairs++;maxGap=Math.max(maxGap,Math.abs(a[0]-b[0]));maxNormal=Math.max(maxNormal,Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3]));if(type!==b[4]){if(Math.abs(Math.max(Math.abs(v.x),Math.abs(v.z))-340)<.001)localPairs++;else outerPairs++;}}
   else map.set(key,a);
  }
 };
 const on=(v,d)=>Math.abs(Math.max(Math.abs(v.x),Math.abs(v.z))-d)<.001;
 for(const root of tileState.leafObjects||[])root.traverse(o=>{if(o.isMesh)consume(o,v=>Math.abs(v.x/170-Math.round(v.x/170))<1e-5||Math.abs(v.z/170-Math.round(v.z/170))<1e-5,'tile');});
 if(back.near)consume(back.near,v=>on(v,340)||on(v,680),'near');
 if(back.far)consume(back.far,v=>on(v,back.near?680:340),'far');
 return {pairs,localPairs,outerPairs,maxGapM:maxGap,maxNormalDelta:maxNormal};
}

window.UniverseTerrain={load,sample,apply,siteImagery,prepare,setMap,worldHeight,rawHeight,GUARD,auditEdges};
})();