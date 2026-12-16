(function(){'use strict';
const cache=new Map();
/* Polish31 residency: DEM heights were retained as packed-double JS
 * arrays (8 B/value). Global grids are integer metres (max 21,134 m,
 * far inside Float32's exact-integer range) and site grids carry
 * sub-millimetre Float32 rounding at their magnitudes, so one
 * Float32Array per grid halves retained DEM heap with no sampled
 * height changing by more than 0.1 mm. Indexing/.every/.length are
 * unchanged for every consumer. */
function packHeights(d){if(d&&Array.isArray(d.heights))d.heights=Float32Array.from(d.heights);return d;}
function load(id,label,fallback){if(!cache.has(id))cache.set(id,fetch('assets/terrain/'+id+'.json',{signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(60000):undefined}) /* polish36: 60 s bound, else gate hangs */.then(r=>{if(!r.ok)throw Error('No surveyed grid');return r.json()}).then(d=>{if(!Number.isInteger(d.n)||d.n<2||d.heights.length!==d.n*d.n||!d.heights.every(Number.isFinite))throw Error('Bad DEM');packHeights(d);return id==='moon'?loadLunarDetail(d).then(q=>q?{...d,detailSurvey:q}:d):d;}).catch(()=>{cache.delete(id);/* fix2 (2026-12-08): a failed fetch must not poison the session — without this delete the cached null made every later surface entry serve illustrative terrain with a banner that could never clear. The next entry retries the fetch; apply() clears the banner when the DEM lands. */window.UniverseLoadIssue&&UniverseLoadIssue(label||'Terrain data',fallback||'surface unavailable — real terrain failed to load');return null}));return cache.get(id);}
function sampleGrid(d,x,z){const u=Math.max(0,Math.min(d.n-1,(x/d.span+.5)*(d.n-1))),v=Math.max(0,Math.min(d.n-1,(z/d.span+.5)*(d.n-1))),i=Math.min(d.n-2,Math.floor(u)),j=Math.min(d.n-2,Math.floor(v)),a=u-i,b=v-j,at=(x,y)=>d.heights[y*d.n+x];return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;}
// Optional, verified nested surveys retain the broad parent DEM outside
// their footprint. Both surface geometry and descent contact share this
// sampling policy. A local survey is never extrapolated beyond coverage.
function sample(d,x,z){
 const coarse=sampleGrid(d,x,z),q=d.detailSurvey;
 if(!q)return coarse;
 const edge=Math.max(Math.abs(x),Math.abs(z))/(q.span*.5);
 if(edge>=1)return coarse;
 const f=Math.max(0,Math.min(1,(1-edge)/.15)),w=f*f*(3-2*f);
 return coarse+(sampleGrid(q,x,z)-coarse)*w;
}
let lunarDetailPromise=null;
function loadLunarDetail(parent){
 if(!lunarDetailPromise)lunarDetailPromise=fetch('assets/terrain/moon-site-hd.json').then(r=>r.ok?r.json():null).then(q=>{
  if(!q)return null;
  if(q.id!=='moon'||q.latitude!==parent.latitude||q.longitude!==parent.longitude||q.span!==680||q.n!==341||q.nativeSpacingM!==2||q.nativeMPerPixel!==.5||q.albedoSpanM!==680||q.albedo!=='moon-apollo11-orthophoto-50cm.jpg'||!q.sourceUrl||!q.albedoSourceUrl||q.heights?.length!==q.n*q.n||!q.heights.every(h=>Number.isFinite(h)&&Math.abs(h)<20000))throw Error('Invalid measured lunar survey registration');
  return packHeights(q);
 }).catch(e=>{console.warn('High resolution lunar survey unavailable',e.message);return null;});
 return lunarDetailPromise;
}
// Identical DEM sampling, normals and grade guard at all local tile edges.
const SITE_STEP=680/128,GUARD=Math.SQRT2*SITE_STEP+.5;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const texture=async(T,path,priority)=>{const run=()=>new Promise((ok,bad)=>new T.TextureLoader().load(path,ok,undefined,bad));const t=window.UniverseRuntime?await UniverseRuntime.queueTexture(run,priority??UniverseRuntime.BASE_TEX_PRIORITY.approach):await run();t.colorSpace=T.SRGBColorSpace;if((t.anisotropy||1)<8)t.anisotropy=8;return t;}; /* polish32: raise-only, shared textures keep the max consumer anisotropy */
// One registered photographic footprint for orbit/descent and landed views.
const photoSpecs=new Map();
function localPhotoSpec(id,dem){
 if(!dem?.albedo||!['moon','mars'].includes(id))return Promise.resolve(null);
 const key=[id,dem.latitude,dem.longitude,dem.albedo,dem.detailSurvey?.albedo||''].join(':');
 if(!photoSpecs.has(key))photoSpecs.set(key,(async()=>{
  let image=dem.albedo,source=dem.albedoSource||image,nativeMPerPixel=id==='moon'?1:5,span=680;
  if(id==='moon'&&dem.detailSurvey){const q=dem.detailSurvey;image=q.albedo;source=q.albedoSource;nativeMPerPixel=q.nativeMPerPixel;span=q.albedoSpanM;}
  if(id==='mars')try{const response=await fetch('assets/terrain/mars-hirise-site.json');if(response.ok){const m=await response.json();if(m.siteLatitude===dem.latitude&&m.siteLongitude===dem.longitude&&m.span===680&&m.nativeMPerPixel<=.3){image=m.image;source=m.source;nativeMPerPixel=m.nativeMPerPixel;span=m.span;}}}catch(e){console.warn('HiRISE manifest unavailable; registered CTX retained');}
  return Object.freeze({id,image,source,nativeMPerPixel,span,latitude:dem.latitude,longitude:dem.longitude});
 })());
 return photoSpecs.get(key);
}
// Sub-pixel material approximation only: never alters DEM elevations,
// contact, geographic albedo or invents identifiable rocks/craters.
const microMaps=new WeakMap();
function applyMicroDetail(T,id,mesh,span){
 const strength={moon:.24,mars:.20,mercury:.22,ceres:.18,pluto:.14,europa:.12,enceladus:.12,mimas:.18,tethys:.18,dione:.18,rhea:.18,triton:.12}[id];
 if(!strength||!mesh?.geometry||!mesh.material?.isMeshStandardMaterial)return false;
 let maps=microMaps.get(T);if(!maps){maps=new Map();microMaps.set(T,maps);}
 let tex=maps.get(id);
 if(!tex){
  const n=256,buf=new Uint8Array(n*n*4);
  const hash=(x,y)=>{let v=Math.imul(x+17,374761393)^Math.imul(y+31,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295;};
  const h=(x,y)=>{x=(x+n)%n;y=(y+n)%n;return hash(x,y)*.55+hash(Math.floor(x/4),Math.floor(y/4))*.3+hash(Math.floor(x/16),Math.floor(y/16))*.15;};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(h(x+1,y)-h(x-1,y))*.65,dy=(h(x,y+1)-h(x,y-1))*.65,l=Math.hypot(dx,dy,1),k=(y*n+x)*4;buf[k]=Math.round(127.5*(1-dx/l));buf[k+1]=Math.round(127.5*(1-dy/l));buf[k+2]=Math.round(127.5*(1+1/l));buf[k+3]=255;}
  tex=new T.DataTexture(buf,n,n,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=8;tex.channel=1;tex.needsUpdate=true;maps.set(id,tex);
 }
 const p=mesh.geometry.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2);
 // 1.28 m material period = 5 mm texel spacing. Independent UVs leave
 // geographic image registration untouched. Mipmaps suppress distant grain.
 const period=1.28;
 if(Number.isFinite(span)){const n=Math.round(Math.sqrt(p.count));if(n*n!==p.count)return false;for(let j=0;j<n;j++)for(let i=0;i<n;i++)uv.setXY(j*n+i,(i/(n-1)-.5)*span/period,(.5-j/(n-1))*span/period);}
 else for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/period,-p.getZ(i)/period);
 mesh.geometry.setAttribute('uv1',uv);mesh.material.normalMap=tex;mesh.material.normalScale.set(strength,strength);mesh.material.needsUpdate=true;
 mesh.userData.microDetail={kind:'illustrative material micro-normal only',texelM:.005,periodM:period,strength};
 return true;
}
async function siteImagery(T,group){
 if(group.userData.siteImageryPromise)return group.userData.siteImageryPromise;
 return group.userData.siteImageryPromise=(async()=>{
  try{const r=await fetch('assets/terrain/earth-site-hd.json');if(!r.ok)throw Error('HD imagery not published');const m=await r.json();const small=Math.min(screen.width,screen.height)<=820&&new URLSearchParams(location.search).get('v60')!=='master';
   /* Essential, not approach: launch preparation awaits this imagery
    * (apply() Earth path) while the launch gate holds every
    * non-essential queue job — at approach priority the gate waited
    * for terrain that waited for the gate, hanging Simulation entry
    * forever (2026-12-12). Same real imagery, correct tier. */
   const map=await texture(T,'assets/terrain/'+(small?m.mobile:m.full),window.UniverseRuntime?.BASE_TEX_PRIORITY.essential);
   const state={map,span:m.span,pixels:map.image.width,source:m.source};group.userData.siteImagery=state;return state;
  }catch(e){console.warn('Site imagery fallback',e.message);window.UniverseLoadIssue&&UniverseLoadIssue('Site imagery','HD site imagery unavailable — surveyed ground in use');return null;}
 })();
}
function rawHeight(cfg,x,z){
 const d=cfg.realDem,inner=d.span/2,dist=Math.max(Math.abs(x),Math.abs(z))-inner;
 const q=cfg.regionDem?smooth(dist/240):0;
 /* Polish24: sample(d) ran twice per call (three times with a
  * detail survey); the value is identical, sample once. */
 const innerH=sample(d,x,z);
 const coarse=cfg.regionDem?sample(cfg.regionDem,x,z):innerH;
 return innerH*(1-q)+coarse*q+d.offset-(x*x+z*z)/(2*6378137)*q;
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
/* Backdrop ring densities. Desktop keeps the fine rings (262k tris).
 * Pad benchmark 2026-12-14 (iPhone 12 mini, ground view): the fine
 * near+far rings alone were 262,144 of 1.62M pad triangles at 16 fps,
 * yet the near ring starts 340 m from the pad and the far ring
 * 680 m — at phone resolution their 2.7 m / 5.3 m vertex spacing is
 * far below one pixel. Mobile therefore builds the mid band directly
 * (same surveyed DEM, same imagery, coarser vertex spacing only):
 * near 24,576 + far 40,960 = 65,536 tris. The near/far shared edge
 * still matches segment-for-segment (128 = 128); only the 340 m tile
 * boundary is sampled at 64 segments, exactly as the existing coarse
 * altitude band already samples it at 32. The coarse band beyond
 * 3.5 km is unchanged. Detail only — no terrain is substituted. */
function backdropSpecs(mobile,hasHd,span){
 if(hasHd)return mobile?[
  {key:'near',inner:340,outer:680,center:64,outerSeg:32,name:'HD measured near-site terrain',coarseCenter:32,coarseOuter:16},
  {key:'far',inner:680,outer:span/2,center:128,outerSeg:32,name:'Measured Cape Canaveral region',coarseCenter:64,coarseOuter:16}]:[
  {key:'near',inner:340,outer:680,center:128,outerSeg:64,name:'HD measured near-site terrain',coarseCenter:32,coarseOuter:16},
  {key:'far',inner:680,outer:span/2,center:256,outerSeg:64,name:'Measured Cape Canaveral region',coarseCenter:64,coarseOuter:16}];
 return mobile?[
  {key:'far',inner:340,outer:span/2,center:64,outerSeg:32,name:'Measured Cape Canaveral region',coarseCenter:32,coarseOuter:16}]:[
  {key:'far',inner:340,outer:span/2,center:128,outerSeg:64,name:'Measured Cape Canaveral region',coarseCenter:32,coarseOuter:16}];
}
function ringTriangles(spec){const total=spec.center+2*spec.outerSeg;return 2*(total*total-spec.center*spec.center);}
/* Regional albedo no-data repair (owner screenshot 2026-12-14: "big
 * white stuff" over the ocean during ascent). The shipped
 * earth-region.jpg (USGS export) carries a baked near-white no-data
 * rectangle over the Atlantic: x>=1597/2048, y<=1551/2048 of the
 * image. It is not a tile failure — the white is in the asset. Fill
 * ONLY that verified-white rectangle, only if it is still white, by
 * mirroring the real ocean pixels directly below it in the same
 * image upward (same water, same day, no invented land, no fake
 * texture). If a future asset fixes the export, this is a no-op. */
function fillRegionNoData(data,w,h){
 const x0=Math.round(w*1597/2048),y1=Math.round(h*1552/2048);
 if(!(w>64&&h>64&&x0<w&&y1<h))return 0;
 let white=0,total=0;
 for(let y=8;y<y1-8;y+=16)for(let x=x0+8;x<w-8;x+=16){const k=(y*w+x)*4;total++;if(data[k]>245&&data[k+1]>245&&data[k+2]>245)white++;}
 if(!total||white/total<0.9)return 0;
 const srcH=h-y1,period=2*srcH;
 for(let y=0;y<y1;y++){
  let t=(y1-1-y)%period;if(t>=srcH)t=period-1-t;
  let srcY=y1+t;
  /* The source ocean patch itself carries a 1 px white export seam;
   * never mirror that row into the fill. */
  const sk0=(srcY*w+x0+16)*4;if(data[sk0]>245&&data[sk0+1]>245&&data[sk0+2]>245)srcY=Math.min(h-1,srcY+3);
  for(let x=x0-4;x<w;x++){
   const k=(y*w+x)*4,sk=(srcY*w+Math.max(x,x0))*4;
   /* Feather the west edge against real ocean beside the no-data
    * block (the columns immediately beside it are white edge bleed). */
   const edge=Math.min(1,(x-(x0-4)+1)/25),lk=(y*w+x0-8)*4;
   for(let c=0;c<3;c++)data[k+c]=Math.round(data[lk+c]*(1-edge)+data[sk+c]*edge);
   data[k+3]=255;
  }
 }
 return (w-x0)*y1;
}
function repairRegionAlbedo(tex){
 try{
  const img=tex&&tex.image;if(!img||!img.width||typeof document==='undefined')return 0;
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
  const d=ctx.getImageData(0,0,c.width,c.height);
  const filled=fillRegionNoData(d.data,c.width,c.height);
  if(!filled)return 0;
  ctx.putImageData(d,0,0);tex.image=c;tex.needsUpdate=true;return filled;
 }catch(e){console.warn('Regional albedo repair skipped',e.message);return 0;}
}
/* Square-edge fade for the regional backdrop ring: USGS regional
 * imagery meets EOX/Blue-Marble global tiles at a hard square seam
 * visible from ascent altitude (owner screenshot patchwork). Fade
 * the ring's outer edge to transparent so the real global imagery
 * beneath carries the transition. Alpha only; geometry, DEM and
 * imagery registration unchanged. */
function ringEdgeFade(T,mesh){
 try{
  const n=256,c=document.createElement('canvas');c.width=c.height=n;
  const ctx=c.getContext('2d'),img=ctx.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const d=Math.min(x,y,n-1-x,n-1-y)/(n*0.06),a=Math.max(0,Math.min(1,d)),k=(y*n+x)*4;
   img.data[k]=img.data[k+1]=img.data[k+2]=Math.round(255*a*a*(3-2*a));img.data[k+3]=255;
  }
  ctx.putImageData(img,0,0);
  const alpha=new T.CanvasTexture(c);alpha.wrapS=alpha.wrapT=T.ClampToEdgeWrapping;
  mesh.material.alphaMap=alpha;mesh.material.transparent=true;mesh.material.depthWrite=true;mesh.material.needsUpdate=true;
  return true;
 }catch(e){return false;}
}
async function backdrop(T,cfg,group){
 if(cfg.id!=='earth'||group.userData.earthBackdrop)return;
 const state={ready:false};group.userData.earthBackdrop=state;
 try{
  const d=cfg.regionDem||await load('earth-region','Regional terrain','regional terrain unavailable');if(!d||!d.albedo)throw Error('Regional data unavailable');cfg.regionDem=d;
  /* Regional backdrop is launch-site terrain: essential so the pad
   * surroundings are ready with the pad, not held behind the gate
   * and popped in after it opens. */
  const far=await texture(T,'assets/terrain/'+d.albedo,window.UniverseRuntime?.BASE_TEX_PRIORITY.essential);repairRegionAlbedo(far);const hd=await siteImagery(T,group);
  // Matching 128/256 subdivisions at both common boundaries. At 680m
  // use exactly the same vertices as the sixteen highest-detail tiles.
  const mobile=window.UniverseRuntime?.report().mobile??(typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<820);
  const specs=backdropSpecs(mobile,!!hd,d.span);
  for(const s of specs){if(s.key==='near'){s.map=hd.map;s.span=hd.span;}else{s.map=far;s.span=d.span;}}
  state.mobileBand=mobile;state.ringTriangles=specs.reduce((v,s)=>v+ringTriangles(s),0);
  for(const s of specs){state[s.key]=makeRing(T,cfg,group,s.inner,s.outer,s.center,s.outerSeg,s.map,s.span,s.name);if(s.key==='far')ringEdgeFade(T,state[s.key]);}
  /* Altitude band: the fine rings are ~262k always-drawn triangles.
   * Beyond a few kilometres the same surveyed DEM and the same imagery
   * are drawn from coarse rings (21.25 m spacing at the shared
   * boundaries, so coarse near/far edges still meet vertex-for-vertex;
   * only the tile boundary at 340 m is sampled more coarsely, where
   * both surfaces still share the boundary line and DEM heights).
   * Coarse rings build lazily on first crossing and are retained;
   * hysteresis prevents band flicker. Detail only — no terrain or
   * imagery is substituted, and the fine rings return on descent. */
  state.coarse=false;
  state.update=camera=>{
   if(!camera?.position)return;
   const dist=Math.hypot(camera.position.x,camera.position.y,camera.position.z);
   const coarse=state.coarse?dist>2500:dist>3500;
   if(coarse===state.coarse)return;
   state.coarse=coarse;
   for(const s of specs){
    /* Same name as the fine ring: app.js hides/restores the preset
     * backdrop by exact name for custom terrain, saving each mesh's
     * prior visibility, so both bands hide and restore exactly. */
    if(coarse&&!state[s.key+'Coarse']){state[s.key+'Coarse']=makeRing(T,cfg,group,s.inner,s.outer,s.coarseCenter,s.coarseOuter,s.map,s.span,s.name);if(s.key==='far')ringEdgeFade(T,state[s.key+'Coarse']);}
    state[s.key].visible=!coarse;
    if(state[s.key+'Coarse'])state[s.key+'Coarse'].visible=coarse;
   }
  };
  state.ready=true;if(window.UniverseClearLoadIssue)window.UniverseClearLoadIssue('Regional terrain');state.edgeSegments=128;state.sharedHeight=true;
 }catch(e){state.error=e.message;console.warn('Measured regional backdrop:',e.message);}
}
// Recolour the ground from the SURVEYED heights (worlds with no real
// albedo imagery): the vertex colours built at mesh time came from the
// flat pre-DEM build, so they no longer match the ground once apply()
// re-sets the vertices to the DEM. The ramp is the world's own
// low/mid/high ground colours, scaled across the DEM's real height range
// on this mesh — never a flat placeholder amplitude, which would
// saturate to two flat tones on real relief of tens of metres.
function recolorGround(T,cfg,ground){
 const G=cfg.ground;if(!G)return;const p=ground.geometry.attributes.position;
 let mn=Infinity,mx=-Infinity;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<mn)mn=y;if(y>mx)mx=y;}
 if(!(mx>mn))return;
 const cols=ground.geometry.attributes.color;if(!cols)return;
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),t=Math.max(0,Math.min(1,(p.getY(i)-mn)/(mx-mn)));
  const c=t<0.5?mix(G.low,G.mid,t*2):mix(G.mid,G.high,(t-0.5)*2);
  const n01=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,v=0.86+0.28*n01;
  cols.setXYZ(i,c[0]*v,c[1]*v,c[2]*v);
 }
 cols.needsUpdate=true;ground.material.vertexColors=true;ground.material.needsUpdate=true;
}
// ---- Dynamic LOD: shared bands + surveyed-DEM tile shell ----
// Bands (distance d from camera to body centre, in units of body radius R).
// Package C owns the shared policy module (universe-lod.js); until it
// lands, terrain implements the bands directly and delegates to it the
// moment it exists — there is only ever ONE definition of these bands.
//   d > 50R  LOD 0: no terrain displacement; globe only.
//   10R < d <= 50R  LOD 1: coarse DEM mesh only.
//   2R < d <= 10R   LOD 2: high-detail DEM tiles streaming in.
//   d <= 2R  LOD 3: full detail — full tile density + HD site imagery.
// LOD changes rendered detail only, never distances, positions or physics.
const LOD_BANDS=[{band:0,maxDepth:-1},{band:1,maxDepth:0},{band:2,maxDepth:3},{band:3,maxDepth:6}];
function lodBand(d,R){
 if(typeof window!=='undefined'&&window.UniverseLod&&typeof window.UniverseLod.band==='function')return window.UniverseLod.band(d,R);
 if(!(R>0)||!(d>=0))return 3;const r=d/R;
 if(r>50)return 0;if(r>10)return 1;if(r>2)return 2;return 3;
}
const BODY_RADIUS_M={mercury:2439700,venus:6051800,earth:6371000,mars:3389500,moon:1737400,titan:2574700,enceladus:252100,mimas:198200,tethys:531100,dione:561400,rhea:763800,ceres:469700,pluto:1188300,europa:1560800,triton:1352600};
// Local spherical DEM tile shell — the Earth quadtree pattern
// (universe-earth-tiles.js: roots, parent replacement, skirts, finite
// residency, screen-space-error refinement, prune), generalised to any
// body and driven by THAT body's surveyed local DEM instead of Terrarium.
// Same DEM source at every level, so detail increases smoothly as you
// approach and a child never shows different terrain from its parent:
// a parent stays visible until ALL four children are ready. Tiles load
// only inside LOD 2/3 and are pruned (meshes disposed) when the camera
// moves away, so far-away bodies cost almost nothing.
function mountTiles(T,cfg,group){
 const dem=cfg.realDem;if(!dem)throw Error('No surveyed DEM for '+cfg.id);
 const R=BODY_RADIUS_M[cfg.id];if(!R)throw Error('No radius for '+cfg.id);
 const lat0=(dem.latitude||0)*Math.PI/180,lon0=(dem.longitude||0)*Math.PI/180;
 const east=[-Math.sin(lon0),Math.cos(lon0),0],up=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],south=[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const local=(lat,lon,h)=>{const p=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];return [(R+h)*dot(p,east),(R+h)*dot(p,up)-R,(R+h)*dot(p,south)];};
 const toGeo=(x,z)=>{const gx=east[0]*x+up[0]*R+south[0]*z,gy=east[1]*x+up[1]*R+south[1]*z,gz=east[2]*x+up[2]*R+south[2]*z,l=Math.hypot(gx,gy,gz);return [Math.asin(gz/l),Math.atan2(gy,gx)];};
 let demMin=Infinity,demMax=-Infinity,demSum=0;for(const h of dem.heights){if(h<demMin)demMin=h;if(h>demMax)demMax=h;demSum+=h;}
 const demMean=demSum/dem.heights.length,span=dem.span,half=span/2,G=cfg.ground||{low:[0.5,0.5,0.5],mid:[0.6,0.6,0.6],high:[0.7,0.7,0.7]};
 const demH=(x,z)=>{
  let h=sample(dem,x,z);const dOut=Math.max(Math.abs(x),Math.abs(z))-half;
  if(dOut>0){const q=smooth(dOut/20000);h=h*(1-q)+demMean*q;}
  h+=dem.offset;
  // Sink the shell below the HD ground mesh inside its 680 m footprint
  // only (no z-fight: the dense mesh owns the centre, exactly as Earth
  // keeps its coarse globe below the measured regional survey near the
  // pad). Polish30: the sink used to feather back to zero between
  // 340 m and 2 km, i.e. OUTSIDE the ground mesh — a 60 m artificial
  // moat ring around every preset site, false relief the walker could
  // see. The feather now completes at the footprint edge (r=340), so
  // every shell vertex the ground mesh does not cover stands at its
  // surveyed height; inside the footprint the dense mesh is what
  // renders and what surfHeight samples.
  const r=Math.hypot(x,z);h-=60*(1-smooth((r-200)/140));
  return h;
 };
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 const N=32,mobile=window.UniverseRuntime?.report().mobile??(typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<820),maxResident=mobile?96:180,maxBuildPerUpdate=mobile?8:16;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:T.DoubleSide});
 const parent=new T.Group();parent.name='Surveyed DEM tile shell — '+cfg.id;group.add(parent);
 /* Static local matrices: tile geometry is baked in group coordinates,
  * tile meshes are identity-transform, and refinement writes visibility
  * only (prune disposes). Freeze parent + each tile at build. */
 const freezeTile=o=>{if(o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(parent);
 const stats={resident:0,visible:0,level:0,band:3,builtThisUpdate:0,maxBuildPerUpdate};let tick=0,last=0;
 const nodes=new Map();
 function make(x0,z0,x1,z1,depth){const id=depth+':'+x0+':'+z0,n={id,x0,z0,x1,z1,depth,mesh:null,children:null,last:0,lastRefine:0};nodes.set(id,n);return n;}
 function geom(n){
  const pos=[],col=[],uv=[],idx=[],spanX=n.x1-n.x0,spanZ=n.z1-n.z0;
  function vertex(i,j,hOff){
   const x=n.x0+spanX*i/N,z=n.z0+spanZ*j/N,g=toGeo(x,z),h=demH(x,z)+(hOff||0),p=local(g[0],g[1],h);
   pos.push(p[0],p[1],p[2]);
   const q=window.UniverseRealism?.surfaceGeo(cfg.id,dem.latitude,dem.longitude,x,z);uv.push(q?.u??(g[1]/(2*Math.PI)+.5),q?.v??(g[0]/Math.PI+.5));
   const t=Math.max(0,Math.min(1,(h-(demMin+dem.offset))/(Math.max(1e-9,(demMax-demMin)))));
   const c=t<0.5?mix(G.low,G.mid,t*2):mix(G.mid,G.high,(t-0.5)*2);
   const n01=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,v=0.86+0.28*n01;
   col.push(c[0]*v,c[1]*v,c[2]*v);return pos.length/3-1;
  }
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)vertex(i,j);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1);}
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const skirt=Math.max(20,spanX/N*0.04),start=pos.length/3;
  edge.forEach(([i,j])=>vertex(i,j,-skirt));
  for(let k=0;k<edge.length;k++){const [i,j]=edge[k],[ii,jj]=edge[(k+1)%edge.length],a=j*(N+1)+i,b=jj*(N+1)+ii,c=start+k,d=start+(k+1)%edge.length;idx.push(a,c,b,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.name='DEM tile '+n.id;m.visible=false;parent.add(m);freezeTile(m);n.mesh=m;stats.resident++;return m;
 }
 const roots=[];for(let j=0;j<2;j++)for(let i=0;i<2;i++){const n=make(-half+i*half,-half+j*half,-half+(i+1)*half,-half+(j+1)*half,0);geom(n);roots.push(n);}
 function children(n){return n.children||(n.children=[0,1,2,3].map(k=>{const mx=(n.x0+n.x1)/2,mz=(n.z0+n.z1)/2,qx=k%2,qz=(k>>1);return make(qx?mx:n.x0,qz?mz:n.z0,qx?n.x1:mx,qz?n.z1:mz,n.depth+1);}));}
 function hide(n){if(n.mesh)n.mesh.visible=false;for(const c of n.children||[])hide(c);}
 function dispose(n){for(const c of n.children||[])dispose(c);if(n.mesh){n.mesh.geometry.dispose();n.mesh.removeFromParent();n.mesh=null;stats.resident--;}nodes.delete(n.id);}
 function prune(n){if(n.children&&tick-n.lastRefine>8){n.children.forEach(dispose);n.children=null;}else for(const c of n.children||[])prune(c);}
 function build(n){if(n.mesh||stats.resident>=maxResident||stats.builtThisUpdate>=maxBuildPerUpdate)return;geom(n);stats.builtThisUpdate++;}
 function distance(n,p){return Math.hypot(Math.max(0,n.x0-p.x,p.x-n.x1),Math.max(0,n.z0-p.z,p.z-n.z1));}
 function visit(n,camPos,screenH,maxDepth,frustum){
  if(!n.mesh)return;const cx=(n.x0+n.x1)/2,cz=(n.z0+n.z1)/2,spanX=n.x1-n.x0;
  const dx=Math.max(0,Math.abs(camPos.x-cx)-spanX/2),dz=Math.max(0,Math.abs(camPos.z-cz)-spanX/2),dy=Math.max(0,camPos.y-demH(cx,cz));
  const dist=Math.max(50,Math.hypot(dx,dy,dz)),error=spanX/N,refine=(!frustum||frustum.intersectsObject(n.mesh))&&n.depth<maxDepth&&error*screenH/dist>10;
  n.last=tick;
  if(refine){n.lastRefine=tick;const cs=children(n).slice().sort((a,b)=>distance(a,camPos)-distance(b,camPos));for(const c of cs)build(c);if(cs.every(c=>c.mesh)){n.mesh.visible=false;for(const c of cs)visit(c,camPos,screenH,maxDepth,frustum);return;}}
  for(const c of n.children||[])hide(c);n.mesh.visible=true;stats.visible++;stats.level=Math.max(stats.level,n.depth);
 }
 function update(camera){
  /* FIX3 item 16 — the tile shell is the preset site's surveyed DEM; at a
     chosen landing spot it is the wrong ground, so it stays hidden until
     the preset site is restored (its parent is hidden too — belt and braces). */
  if(cfg.customTerrain){for(const n of roots)hide(n);return;}
  const now=typeof performance!=='undefined'?performance.now():Date.now();if(now-last<350)return;last=now;tick++;stats.visible=0;stats.level=0;stats.builtThisUpdate=0;
  const cx=0,cy=-R,cz=0,d=Math.hypot(camera.position.x-cx,camera.position.y-cy,camera.position.z-cz);
  const band=lodBand(d,R);stats.band=band;
  if(band===0){for(const n of roots)hide(n);for(const n of roots)prune(n);return;}
  const maxDepth=LOD_BANDS[band].maxDepth,screenH=typeof innerHeight!=='undefined'?Math.min(900,innerHeight):844;
  let frustum=null;
  if(T.Frustum&&T.Matrix4&&camera.projectionMatrix&&camera.matrixWorldInverse){camera.updateMatrixWorld?.();parent.updateWorldMatrix?.(true,true);frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);}
  // Reclaim expired children first; process nearest roots before the rest.
  for(const n of roots)prune(n);
  for(const n of roots.slice().sort((a,b)=>distance(a,camera.position)-distance(b,camera.position)))visit(n,camera.position,screenH,maxDepth,frustum);
 }
 roots.forEach(n=>{n.mesh.visible=true;});
 let atlasSource=null,atlasHeld=false;
 /* Polish32: hold a registry ref while the shell binds a shared
  * globe atlas, so globe promotion/eviction cannot dispose it
  * under the shell; releaseAtlas (surface-group eviction) and
  * atlas swaps release it. Owned ground atlases (Venus) are not
  * registry-shared and keep their legacy disposal. */
 function releaseAtlas(){
  if(atlasHeld&&atlasSource)window.UniverseRuntime?.sharedTextures?.release(atlasSource,'surface-tiles:'+cfg.id);
  atlasHeld=false;
 }
 function setAtlas(map){
  if(!map?.image?.width||map===atlasSource)return false;
  /* Polish4: share the globe atlas texture object, never clone it —
     a clone is a second full GPU copy of the same hires map. The
     shared tag keeps surface disposal from freeing the globe's map;
     wrap/anisotropy match what the clone carried. */
  if(mat.map&&mat.map!==map&&!mat.map.userData?.sharedGlobeAtlas)mat.map.dispose();
  releaseAtlas();
  atlasSource=map;mat.map=map;map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;
  atlasHeld=!!window.UniverseRuntime?.sharedTextures?.hold(map,'surface-tiles:'+cfg.id);
  if((map.anisotropy||1)<8){map.anisotropy=8;map.needsUpdate=true;}
  /* A ground-only atlas (Venus surface map) is owned by the surface
     group and must dispose with it; only the borrowed globe texture
     carries the shared tag that protects it from group disposal. */
  if(!map.userData?.ownedGroundAtlas)map.userData=Object.assign({},map.userData,{sharedGlobeAtlas:true});
  mat.vertexColors=false;mat.color.set(0xffffff);mat.needsUpdate=true;
  stats.imagery='shared orbital atlas';stats.atlasWidth=map.image.width;return true;
 }
 return {update,stats,parent,roots,setAtlas,releaseAtlas};
}
async function apply(T,cfg,group){
 if(cfg.kind==='deck')return false;
 // Read-only probe handle: the live surface group, so verification can
 // read the ground mesh on worlds with no site tags (same pattern as
 // UniverseLabelCull._tags/_cam). Set before the early return so it is
 // current on every entry, including cached groups.
 window.UniverseSurfGroup=group;
 const dem=await load(cfg.id);if(!dem)return false;if(group.userData.demApplied)return true;const ground=group.userData.groundMesh;if(!ground)return false;
 // Package A — the ground mesh is REAL SURVEYED TERRAIN for every world.
 // Heights come from rawHeight(), i.e. the world's real DEM (cfg.realDem)
 // at true scale. There is no procedural height function anywhere in the
 // ground path any more (deleted 2026-12-10): the mesh is built flat and
 // apply() re-sets every vertex to the DEM. If a world's real DEM failed
 // to load we already returned false above — no terrain is silently
 // substituted, and the caller must refuse the surface instead of
 // standing the user on fake ground. The vertical datum is read off the
 // ground mesh itself (nearest vertex to the anchor), so the surveyed
 // ground sits at the same absolute height the scene was built around.
 const ax=cfg.id==='earth'?16:0,az=cfg.id==='earth'?-34:0;
 // Re-seat everything built on the old ground: record each prop/tag's
 // height above the ground as built, then restore that offset over the
 // surveyed heights once the vertices move. Without this, labels and
 // models float or sink when the ground changes under them (on Mars the
 // surveyed ground differs from the flat build by tens of metres). The
 // offset is measured off the ground mesh itself at the prop's own
 // (x,z) — the mesh is what the scene was built on, so the offset is
 // exact (e.g. 5.6 m for the Perseverance tag). This MUST run before
 // cfg.realDem is assigned below and before the vertex re-set loop:
 // measuring after would read DEM heights and bake the build-vs-DEM
 // difference into the offset, leaving every tag at its old absolute
 // height.
 const seat=[];{const pp=ground.geometry.attributes.position;
  const meshH=(x,z)=>{let b=Infinity,h=0;for(let i=0;i<pp.count;i++){const dx=pp.getX(i)-x,dz=pp.getZ(i)-z,d=dx*dx+dz*dz;if(d<b){b=d;h=pp.getY(i);}}return h;};
  const builtH=meshH;
  // groundSeated (app.js) lists EVERY ground-seated object — rovers,
  // landers, tags, pad, tower, Falcon — including the per-world
  // props added after syntheticProps was sliced; it already contains
  // syntheticProps, so prefer it and fall back for older callers.
  const seatSrc=group.userData.groundSeated||group.userData.syntheticProps||[];
  for(const o of seatSrc)seat.push([o,o.position.y-builtH(o.position.x,o.position.z)]);}
 const gp=ground.geometry.attributes.position;let oldBase=0,best=Infinity;
 for(let i=0;i<gp.count;i++){const dx=gp.getX(i)-ax,dz=gp.getZ(i)-az,d=dx*dx+dz*dz;if(d<best){best=d;oldBase=gp.getY(i);}}
 const datum=sample(dem,ax,az);
 cfg.realDem={...dem,offset:oldBase-datum};
 if(cfg.id==='earth'){cfg.regionDem=await load('earth-region','Regional terrain','site terrain only');const hd=await siteImagery(T,group);prepare(T,cfg,group,ground);if(hd)setMap(T,ground,hd.map,hd.span);}
 if(dem.detailSurvey){const old=ground.geometry;const geo=new T.PlaneGeometry(680,680,340,340);geo.rotateX(-Math.PI/2);geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(.5),3));ground.geometry=geo;old.dispose();}
 const p=ground.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,rawHeight(cfg,p.getX(i),p.getZ(i)));p.needsUpdate=true;ground.geometry.computeVertexNormals();ground.geometry.computeBoundingSphere();window.UniverseSiteGrade?.applyMesh(T,group,ground,true);for(const [o,off] of seat)o.position.y=rawHeight(cfg,o.position.x,o.position.z)+off;if(!dem.albedo&&!group.userData.siteImagery)recolorGround(T,cfg,ground);if(dem.albedo&&!group.userData.siteImagery){
  group.userData.imageryStatus={state:'loading',source:dem.albedoSource||dem.albedo};
  try{
   const spec=await localPhotoSpec(cfg.id,dem);
   if(cfg.id==='titan'){
    group.userData.referenceImagery={source:dem.albedoSource||dem.albedo,reason:'DISR crop not georeferenced to the loaded DEM; reference only'};
    group.userData.imageryStatus={state:'reference-only',source:dem.albedoSource||dem.albedo};
   }else{
    /* Polish32: the registered site photo is the same file the
     * descent patch binds — acquire it shared (Mars HiRISE crop is
     * 37.6 MiB GPU; surface cache + destination patch held two). */
    const photoPath='assets/terrain/'+(spec?.image||dem.albedo);
    const tex=spec&&window.UniverseRuntime?.sharedTextures
     ?await UniverseRuntime.sharedTextures.acquire(photoPath,'surface-photo:'+cfg.id,()=>texture(T,photoPath))
     :await texture(T,photoPath);
    if(spec)tex.userData=Object.assign({},tex.userData,{sharedPhoto:cfg.id});
    if(group.userData.customTerrainApplied){if(spec&&window.UniverseRuntime?.sharedTextures)UniverseRuntime.sharedTextures.release(tex,'surface-photo:'+cfg.id);else tex.dispose();}
    else{
     tex.anisotropy=16;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
     if(spec){setMap(T,ground,tex,spec.span);group.userData.surfaceAlbedo={source:spec.source,span:spec.span,pixels:tex.image.width,nativeResolutionM:spec.nativeMPerPixel,detailElevationM:dem.detailSurvey?.nativeSpacingM||null,latitude:spec.latitude,longitude:spec.longitude};}
     else{ground.material.map=tex;ground.material.vertexColors=false;ground.material.color.set(0xffffff);ground.material.needsUpdate=true;}
     group.userData.imageryStatus={state:'ready',registered:!!spec,source:spec?.source||dem.albedoSource||dem.albedo,pixels:tex.image.width};
    }
   }
  }catch(e){group.userData.imageryStatus={state:'unavailable',source:dem.albedoSource||dem.albedo,error:e.message};recolorGround(T,cfg,ground);console.warn('Real albedo unavailable for '+cfg.id,e.message);window.UniverseLoadIssue&&UniverseLoadIssue('Surface imagery','surveyed ground colour in use');}
 }else group.userData.imageryStatus={state:group.userData.siteImagery?'ready':'no-local-photo'};
 applyMicroDetail(T,cfg.id,ground);

 // Remove fictional foliage, lake and clutter where the source contains no such geometry.
 for(const o of group.userData.syntheticProps||[])o.visible=false;
 // Dynamic LOD shell: real regional terrain around the site, refining as
 // the camera approaches (Earth keeps its own backdrop + regional tiles).
 if(cfg.id!=='earth'){try{group.userData.terrainTiles=mountTiles(T,cfg,group);}catch(e){console.warn('Terrain LOD shell unavailable for '+cfg.id,e.message);}}
 if(window.UniverseRegionalTiles)UniverseRegionalTiles.attach(T,cfg,group);
 backdrop(T,cfg,group);
 if(cfg.id==='earth')window.UniverseRoadMaterials?.grass(T,group);
 const name=document.getElementById('surfDataSource');if(name&&document.body.classList.contains('surfacing')&&window.UniverseStatus?.().surface===cfg.id)name.textContent=dem.source+' · '+dem.resolution+' · '+dem.site
  /* Polish30 honest labels: where no registered photo covers the
   * ground, its colour is a height ramp over the surveyed DEM (not
   * imagery), and the sub-pixel micro-normal grain is illustrative
   * material detail — say both where the user reads the source. */
  +((!dem.albedo||['reference-only','unavailable','no-local-photo'].includes(group.userData.imageryStatus?.state))?' · ground colour from surveyed heights, not imagery':'')
  +(group.userData.groundMesh?.userData.microDetail?' · fine surface grain illustrative':'');
 /* Static local matrices: the DEM re-seat above is the last transform
    write these props ever get (custom-landing hide/show writes
    visibility only). Freeze the ground mesh and the seated props —
    rovers, landers, tags, scatter — except lights (globeSun tracks
    the Sun per frame) and, on Earth, everything launch-dynamic in
    groundSeated (Falcon anchors, flame, smoke, deluge, tags the
    site-grade pass still moves): Earth freezes scatter only, the
    pad/V60/site-detail freezes own the rest. Invisible scatter
    still recomposed matrices every frame before this. */
 if(window.LunxModel?.freezeStaticPad){
  const freezeOne=o=>{if(!o||o.isLight||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone)return 0;o.updateMatrix();o.matrixAutoUpdate=false;return 1;};
  let frozen=freezeOne(group.userData.groundMesh);
  const props=cfg.id==='earth'?(group.userData.syntheticProps||[]):(group.userData.groundSeated||group.userData.syntheticProps||[]);
  for(const o of props)if(o&&!o.isLight)frozen+=freezeOne(o)+LunxModel.freezeStaticPad(o);
  group.userData.frozenTransforms=frozen;
 }
 group.userData.demApplied=true;if(window.UniverseClearLoadIssue)window.UniverseClearLoadIssue('Terrain data');return true;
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

/* Polish31: ONE shared global-DEM fetch/parse per body. Earth-global
 * was fetched and retained three times (globe DEM shell, continuous
 * Earth, loadGlobalDem cache) — three parses and three height arrays
 * for one grid. Every caller now shares this promise and object;
 * a failed fetch clears the cache so the next caller retries. */
const globalCache=new Map();
const GLOBAL_FILE={earth:'earth-global',moon:'moon-global',mars:'mars-global'};
function loadGlobal(id){
 const file=GLOBAL_FILE[id];if(!file)return Promise.resolve(null);
 if(!globalCache.has(id))globalCache.set(id,fetch('assets/terrain/'+file+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(d=>{
  if(!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<2||d.height<2||!d.heights||d.heights.length!==d.width*d.height||!d.heights.every(Number.isFinite))throw Error('Bad global DEM');
  return packHeights(d);
 }).catch(e=>{globalCache.delete(id);throw e;}));
 return globalCache.get(id);
}
window.UniverseTerrain={load,loadGlobal,packHeights,sample,apply,siteImagery,localPhotoSpec,applyMicroDetail,prepare,setMap,worldHeight,rawHeight,GUARD,auditEdges,lodBand,mountTiles,LOD_BANDS,backdropSpecs,ringTriangles,fillRegionNoData,repairRegionAlbedo};
})();