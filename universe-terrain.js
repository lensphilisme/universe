(function(){'use strict';
const cache=new Map();
function load(id){if(!cache.has(id))cache.set(id,fetch('assets/terrain/'+id+'.json').then(r=>{if(!r.ok)throw Error('No surveyed grid');return r.json()}).then(d=>{if(!Number.isInteger(d.n)||d.n<2||d.heights.length!==d.n*d.n||!d.heights.every(Number.isFinite))throw Error('Bad DEM');return d;}).catch(()=>null));return cache.get(id);}
function sample(d,x,z){const u=Math.max(0,Math.min(d.n-1,(x/d.span+.5)*(d.n-1))),v=Math.max(0,Math.min(d.n-1,(z/d.span+.5)*(d.n-1))),i=Math.min(d.n-2,Math.floor(u)),j=Math.min(d.n-2,Math.floor(v)),a=u-i,b=v-j,at=(x,y)=>d.heights[y*d.n+x];return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;}
/* Local tangent-plane measured terrain ring. The detailed 680m grid
 * is retained inside the central hole, and the coarse survey fades into
 * its border over 240 m. No fictitious elevations outside the data. */
async function backdrop(T,cfg,group){
 if(cfg.id!=='earth'||group.userData.earthBackdrop)return;
 const state={ready:false};group.userData.earthBackdrop=state;
 try{
  const d=await load('earth-region');if(!d||!d.albedo)throw Error('Regional data unavailable');
  const tex=await new Promise((resolve,reject)=>new T.TextureLoader().load('assets/terrain/'+d.albedo,resolve,undefined,reject));
  tex.colorSpace=T.SRGBColorSpace;const e=d.span/2,inner=cfg.realDem.span/2,a=[];
  for(let i=0;i<=64;i++)a.push(-e+(e-inner)*i/64);
  for(let i=1;i<=64;i++)a.push(-inner+2*inner*i/64);
  for(let i=1;i<=64;i++)a.push(inner+(e-inner)*i/64);
  const N=a.length,pos=[],uv=[],idx=[];
  for(const z of a)for(const x of a){
   const distance=Math.max(Math.abs(x),Math.abs(z))-inner,q=Math.max(0,Math.min(1,distance/240)),w=q*q*(3-2*q);
   const fine=sample(cfg.realDem,x,z),coarse=sample(d,x,z),curvature=(x*x+z*z)/(2*6378137)*w;
   pos.push(x,fine*(1-w)+coarse*w+cfg.realDem.offset-curvature,z);uv.push(x/d.span+.5,.5-z/d.span);
  }
  for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){
   if(i>=64&&i<128&&j>=64&&j<128)continue;
   const k=j*N+i;idx.push(k,k+N,k+1,k+1,k+N,k+N+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,roughness:1,metalness:0}));m.name='Measured 16km Cape Canaveral region';group.add(m);window.UniverseSiteGrade?.applyMesh(T,group,m,true);state.ready=true;
 }catch(e){state.error=e.message;console.warn('Measured regional backdrop:',e.message);}
}

async function apply(T,cfg,group,heightFn){
 if(cfg.kind==='deck')return;
 const dem=await load(cfg.id);if(!dem||group.userData.demApplied)return;const ground=group.userData.groundMesh;if(!ground)return;
 // Keep launch structures grounded by preserving existing foundation datum.
 const oldBase=cfg.id==='earth'?(group.userData.launch?.groundDatum??heightFn(cfg,16,-34)):heightFn(cfg,0,0),datum=cfg.id==='earth'?sample(dem,16,-34):sample(dem,0,0);
 cfg.realDem={...dem,offset:oldBase-datum};group.userData.demApplied=true;
 const p=ground.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,heightFn(cfg,p.getX(i),p.getZ(i)));p.needsUpdate=true;ground.geometry.computeVertexNormals();ground.geometry.computeBoundingSphere();window.UniverseSiteGrade?.applyMesh(T,group,ground,true);if(dem.albedo){new T.TextureLoader().load('assets/terrain/'+dem.albedo,tex=>{tex.colorSpace=T.SRGBColorSpace;ground.material.map=tex;ground.material.vertexColors=false;ground.material.color.set(0xffffff);ground.material.needsUpdate=true;});}
 // Remove fictional foliage, lake and clutter where the source contains no such geometry.
 for(const o of group.userData.syntheticProps||[])o.visible=false;
 if(window.UniverseRegionalTiles)UniverseRegionalTiles.attach(T,cfg,group);
 backdrop(T,cfg,group);
 const name=document.getElementById('surfDataSource');if(name&&document.body.classList.contains('surfacing')&&window.UniverseStatus?.().surface===cfg.id)name.textContent=dem.source+' · '+dem.resolution+' · '+dem.site;
}
window.UniverseTerrain={load,sample,apply};
})();