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
 /* Static local matrices: rootGroup offset and each tile's authored GLB
  * transforms are set once; refinement writes visibility only. */
 const freezeTile=o=>{if(o&&o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(rootGroup);
 state.root=doc.root;const hd=await UniverseTerrain.siteImagery(T,group);const leaves=[];function collect(t){if(t.children)t.children.forEach(collect);else leaves.push(t);}collect(doc.root);
 function load(tile){
  if(tile.loading||tile.object||tile.failed||state.loading>=(window.UniverseRuntime?.quality().tileConcurrency||4))return;
  /* Polish23: regional GLB tile parses never stack on a heavy
   * holder or undrained evictions on mobile; update() retries
   * next frame, parent/surveyed mesh stays visible. */
  if(window.UniverseRuntime?.constrained){ /* batch154 weak desktop */
   const holder=(typeof window.__heavyHolder==='function'?window.__heavyHolder():window.__heavyHolderKind)||null;
   let evict=0;try{evict=window.__evictionPending?.()||0;}catch(e){}
   if(holder||evict>0)return;
  }
  tile.loading=true;state.loading++;
  (window.UniverseRuntime?UniverseRuntime.terrainFetch(base+tile.content.uri):fetch(base+tile.content.uri)).then(r=>{if(!r.ok)throw Error('Tile fetch failed');return r.blob();}).then(b=>window.LunxAssets.load(b,T)).then(g=>{
   tile.object=g.scene;
   tile.object.visible=false;rootGroup.add(tile.object);tile.object.updateMatrixWorld(true);tile.object.traverse(o=>{if(o.isMesh){UniverseTerrain.prepare(T,cfg,group,o,true);if(hd)UniverseTerrain.setMap(T,o,hd.map,hd.span);}});freezeTile(tile.object);if(window.LunxModel?.freezeStaticPad)LunxModel.freezeStaticPad(tile.object);state.ready++;
  }).catch(e=>{tile.failed=true;state.error=e.message;}).finally(()=>{tile.loading=false;state.loading--;});
 }
 function hide(t){if(t.object)t.object.visible=false;for(const c of t.children||[])hide(c);}
 /* Screen-space-error refinement (REPLACE): a tile is shown coarse when
  * far and replaced by its children only once EVERY child is resident,
  * so refinement never opens a hole and a failed child simply keeps the
  * parent. Only tiles on the refinement path are ever requested —
  * load() is bounded by quality().tileConcurrency and called again on
  * the next update, so a full queue defers rather than drops a tile.
  * Resident tiles are retained (21 tiles, ~1.4 MB total): coarsening
  * on ascent and re-refining on descent then costs no re-download and
  * cannot pop different terrain in, every level being the same
  * surveyed DEM and HD imagery at coarser vertex spacing. */
 function visit(t,camera){
  load(t);if(!t.object)return false;
  const box=t.boundingVolume.box,dist=Math.max(1,Math.hypot(camera.position.x-box[0],camera.position.z+box[1],camera.position.y-rootGroup.position.y-box[2]));
  const refine=t.children&&t.geometricError/dist>0.018;
  if(refine){for(const c of t.children)load(c);if(t.children.every(c=>c.object)){t.object.visible=false;for(const c of t.children)visit(c,camera);return true;}}
  for(const c of t.children||[])hide(c);t.object.visible=true;state.visibleTiles++;return true;
 }
 state.update=camera=>{
  /* FIX3 item 16 — LC-39A 3D Tiles are the preset site's ground; at a chosen spot they stay hidden until the preset site is restored. */
  if(cfg.customTerrain){hide(doc.root);if(group.userData.groundMesh)group.userData.groundMesh.visible=true;return;}
  group.userData.earthBackdrop?.update?.(camera);
  state.visibleTiles=0;
  const shown=camera?.position?visit(doc.root,camera):false;
  if(!shown&&doc.root.object){hide(doc.root);doc.root.object.visible=true;state.visibleTiles=1;}
  /* The surveyed ground mesh stays until a tile actually covers it;
   * if the root tile failed, it remains the ground (no substitute). */
  if(group.userData.groundMesh&&(shown||doc.root.object))group.userData.groundMesh.visible=false;
  /* Stitched = every leaf resident, so the edge audit can compare the
   * real shared boundaries; leaves need not all be visible. At the pad
   * the refinement path loads all sixteen, as before. */
  if(!state.stitched&&leaves.every(t=>t.object)){state.stitched=true;state.leafObjects=leaves.map(t=>t.object);}
 };
 load(doc.root);
 }catch(e){state.error=e.message;console.warn('Regional tiles fallback:',e.message);}
}
window.UniverseRegionalTiles={attach};
})();
