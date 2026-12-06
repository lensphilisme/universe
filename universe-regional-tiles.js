/* Local 3D Tiles 1.1 runtime subset (REPLACE, box, GLB). Uses native
   app coordinates east/up/south; tileset ENU-to-ECEF transform is for
   external Cesium clients. Existing surveyed mesh remains until root
   tile is ready; parent remains visible until every child is ready. */
(function(){'use strict';
const base='assets/terrain-tiles/earth-lc39a/';
async function attach(T,cfg,group){
 if(cfg.id!=='earth'||group.userData.regionalTiles)return;
 const state={root:null,ready:0,loading:0,error:null};group.userData.regionalTiles=state;
 try{
 const res=await fetch(base+'tileset.json');if(!res.ok)throw Error('Tileset unavailable');
 const doc=await res.json();if(doc.asset.version!=='1.1')throw Error('Unsupported 3D Tiles version');
 const rootGroup=new T.Group();rootGroup.name='Measured LC-39A 3D Tiles';rootGroup.position.y=cfg.realDem.offset;group.add(rootGroup);
 state.root=doc.root;
 function load(tile){
  if(tile.loading||tile.object||tile.failed||state.loading>=4)return;
  tile.loading=true;state.loading++;
  fetch(base+tile.content.uri).then(r=>{if(!r.ok)throw Error('Tile fetch failed');return r.blob();}).then(b=>window.LunxAssets.load(b,T)).then(g=>{
   tile.object=g.scene;
   // Keep the original apron clear even if an older cached tileset is served.
   tile.object.traverse(o=>{const p=o.geometry?.attributes?.position;if(!p)return;const datum=window.UniverseTerrain.sample(cfg.realDem,16,-34);for(let i=0;i<p.count;i++){const dist=Math.max(Math.abs(p.getX(i)-16),Math.abs(p.getZ(i)+34));if(dist>=60)continue;const t=Math.max(0,Math.min(1,(dist-39)/21)),w=t*t*(3-2*t);p.setY(i,datum*(1-w)+p.getY(i)*w);}p.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();if(o.geometry.boundingSphere&&T.Sphere){const sphere=o.geometry.boundingSphere;o.geometry.boundingSphere=new T.Sphere(new T.Vector3(sphere.center.x,sphere.center.y,sphere.center.z),sphere.radius);}});
   tile.object.visible=false;rootGroup.add(tile.object);state.ready++;
  }).catch(e=>{tile.failed=true;state.error=e.message;}).finally(()=>{tile.loading=false;state.loading--;});
 }
 function hide(t){if(t.object)t.object.visible=false;for(const c of t.children||[])hide(c);}
 function visit(t,camera){
  load(t);if(!t.object)return false;
  const box=t.boundingVolume.box,dist=Math.max(1,Math.hypot(camera.position.x-box[0],camera.position.z+box[1],camera.position.y-rootGroup.position.y-box[2]));
  const refine=t.children&&t.geometricError/dist>0.018;
  if(refine){for(const c of t.children)load(c);if(t.children.every(c=>c.object)){t.object.visible=false;for(const c of t.children)visit(c,camera);return true;}}
  for(const c of t.children||[])hide(c);t.object.visible=true;return true;
 }
 state.update=camera=>{if(visit(doc.root,camera))group.userData.groundMesh.visible=false;};
 load(doc.root);
 }catch(e){state.error=e.message;console.warn('Regional tiles fallback:',e.message);}
}
window.UniverseRegionalTiles={attach};
})();
