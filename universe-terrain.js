(function(){'use strict';
const cache=new Map();
function load(id){if(!cache.has(id))cache.set(id,fetch('assets/terrain/'+id+'.json').then(r=>{if(!r.ok)throw Error('No surveyed grid');return r.json()}).then(d=>{if(!Number.isInteger(d.n)||d.n<2||d.heights.length!==d.n*d.n||!d.heights.every(Number.isFinite))throw Error('Bad DEM');return d;}).catch(()=>null));return cache.get(id);}
function sample(d,x,z){const u=Math.max(0,Math.min(d.n-1,(x/d.span+.5)*(d.n-1))),v=Math.max(0,Math.min(d.n-1,(z/d.span+.5)*(d.n-1))),i=Math.min(d.n-2,Math.floor(u)),j=Math.min(d.n-2,Math.floor(v)),a=u-i,b=v-j,at=(x,y)=>d.heights[y*d.n+x];return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;}
async function apply(T,cfg,group,heightFn){
 if(cfg.kind==='deck')return;
 const dem=await load(cfg.id);if(!dem||group.userData.demApplied)return;const ground=group.userData.groundMesh;if(!ground)return;
 // Keep launch structures grounded by preserving existing foundation datum.
 const oldBase=cfg.id==='earth'?heightFn(cfg,16,-34):heightFn(cfg,0,0),datum=cfg.id==='earth'?sample(dem,16,-34):sample(dem,0,0);
 cfg.realDem={...dem,offset:oldBase-datum};group.userData.demApplied=true;
 const p=ground.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,heightFn(cfg,p.getX(i),p.getZ(i)));p.needsUpdate=true;ground.geometry.computeVertexNormals();ground.geometry.computeBoundingSphere();if(dem.albedo){new T.TextureLoader().load('assets/terrain/'+dem.albedo,tex=>{tex.colorSpace=T.SRGBColorSpace;ground.material.map=tex;ground.material.vertexColors=false;ground.material.color.set(0xffffff);ground.material.needsUpdate=true;});}
 // Remove fictional foliage, lake and clutter where the source contains no such geometry.
 for(const o of group.userData.syntheticProps||[])o.visible=false;
 if(window.UniverseRegionalTiles)UniverseRegionalTiles.attach(T,cfg,group);
 const name=document.getElementById('surfDataSource');if(name&&document.body.classList.contains('surfacing')&&window.UniverseStatus?.().surface===cfg.id)name.textContent=dem.source+' · '+dem.resolution+' · '+dem.site;
}
window.UniverseTerrain={load,sample,apply};
})();