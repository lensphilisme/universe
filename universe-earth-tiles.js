/* Global Earth quadtree terrain: public Mapzen Terrarium elevation tiles,
 * actual spherical positions, 33x33 mesh per tile, parent replacement,
 * finite residency and skirts. NASA imagery is shared, not duplicated.
 * Mercator polar caps remain at datum; no false high-resolution imagery. */
(function(root){'use strict';
const PI=Math.PI,MAX_LAT=Math.atan(Math.sinh(PI)),R=6371000;
const terrainFetch=(url,init)=>root.UniverseRuntime?root.UniverseRuntime.terrainFetch(url,init):fetch(url,init);
async function decodePixels(blob,signal){if(root.UniverseRuntime)return root.UniverseRuntime.decodePixels(blob,signal);/* deep-local-87: no runtime = no bounded decode path. The old fallback decoded unbounded (no queue/cap/timeout) and a hung bitmap wedged its caller past every abort timer; fail honestly instead — both shipped manifests load the runtime first, parent tile stays visible. */throw Error('Terrain decode unavailable');}
/* deep-local-86: patch grid size is caller-supplied; an unbounded or
 * non-finite n allocated n*n refs before any tile budget applied.
 * Real callers use 65 (DEM) / 128 (imagery); cap well above both. */
function patchGrid(n,spanM,lat,lon){if(!Number.isInteger(n)||n<2||n>512||!Number.isFinite(spanM)||spanM<=0||!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Invalid terrain patch grid');}
const latAt=(y,n)=>Math.atan(Math.sinh(PI*(1-2*y/n)));
function bounds(z,x,y){if(!Number.isInteger(z)||z<0||z>22||!Number.isFinite(x)||!Number.isFinite(y))throw Error('Invalid tile address');const n=2**z;return {west:x/n*2*PI-PI,east:(x+1)/n*2*PI-PI,north:latAt(y,n),south:latAt(y+1,n)};} /* deep-local-98 */
function tileFor(lat,lon,z){if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isInteger(z)||z<0||z>22)throw Error('Invalid tile address');const n=2**z;lon=((lon+PI)%(2*PI)+2*PI)%(2*PI)-PI;lat=Math.max(-MAX_LAT,Math.min(MAX_LAT,lat));return {z,x:Math.min(n-1,Math.floor((lon+PI)/(2*PI)*n)),y:Math.max(0,Math.min(n-1,Math.floor((1-Math.asinh(Math.tan(lat))/PI)*n/2)))};}
function pixels(a){if(!a||![a[0],a[1],a[2]].every(Number.isFinite))return NaN;return a[0]*256+a[1]+a[2]/256-32768;}
/* deep-local-81 globe/DEM dedupe: every tile is the same (N+1)x(N+1)
 * grid + 4N skirt ring, so the index topology is identical for all
 * resident tiles (112 mobile / 224 desktop) and the imagery UVs are
 * the same unit-square grid for every EOX tile. Both were duplicated
 * per tile (index 6,912 Uint16 = 13.5 KiB, imagery UV 1,217x2
 * Float32 = 9.5 KiB, CPU + GPU each). One cached BufferAttribute per
 * (N,winding) — winding is part of the key and the flipped variant is
 * a separate attribute, never an alias — and one imagery-UV attribute
 * per N, shared by identity across tiles. Non-imagery UVs depend on
 * lon/lat and stay per-tile. The shared arrays are immutable: nothing
 * writes them or sets needsUpdate, and computeVertexNormals only
 * reads the index.
 * Dispose semantics (verified against lib/three-r180): disposing one
 * tile geometry makes WebGLGeometries.onGeometryDispose remove every
 * attribute buffer, including a shared one (gl.deleteBuffer + WeakMap
 * delete). Surviving tiles keep drawing correctly — a VAO-referenced
 * deleted buffer keeps its immutable contents until the VAO dies —
 * and the next draw's attributes.update() re-creates the buffer from
 * the retained CPU array (one 13.5 KiB re-upload). Our own dispose
 * path detaches the shared attributes first (detachSharedTileAttrs),
 * so routine prune/shed churn never deletes the shared buffer at
 * all; only a generic whole-group dispose can, and re-upload covers
 * it. Worst case under churn is a few generation-pinned copies, never
 * more than the per-tile copies this replaces, and never wrong
 * pixels: the contents are byte-identical by construction. */
const tileAttrCache=new WeakMap(); /* T -> Map(key -> BufferAttribute) */
const sharedTileAttrs=new WeakSet();
function cachedTileAttr(T,key,make){
 let byKey=tileAttrCache.get(T);if(!byKey){byKey=new Map();tileAttrCache.set(T,byKey);}
 let attr=byKey.get(key);if(!attr){while(byKey.size>=16)byKey.delete(byKey.keys().next().value);attr=make();sharedTileAttrs.add(attr);byKey.set(key,attr);} /* deep-local-98 bounded cache */
 return attr;
}
function tileIndex(T,N,winding){
 if(!Number.isInteger(N)||N<1||N>512)throw Error('Invalid tile grid '+N); /* deep-local-98 */
 winding=winding||'grid-skirt';
 if(winding!=='grid-skirt'&&winding!=='grid-skirt-flipped')throw Error('Unknown tile winding '+winding);
 return cachedTileAttr(T,'index:'+N+':'+winding,()=>{
  const idx=[],flip=winding==='grid-skirt-flipped';
  const tri=(a,b,c)=>{if(flip)idx.push(a,c,b);else idx.push(a,b,c);};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;tri(a,b,a+1);tri(a+1,b,b+1);}
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const start=(N+1)*(N+1);
  for(let k=0;k<edge.length;k++){const [i,j]=edge[k],[ii,jj]=edge[(k+1)%edge.length],a=j*(N+1)+i,b=jj*(N+1)+ii,c=start+k,d=start+(k+1)%edge.length;tri(a,c,b);tri(b,c,d);}
  const verts=start+4*N,Arr=verts>65536?Uint32Array:Uint16Array;
  const Attr=(verts>65536?T.Uint32BufferAttribute:T.Uint16BufferAttribute)||T.BufferAttribute||T.Float32BufferAttribute;
  return new Attr(new Arr(idx),1);
 });
}
function tileImageryUv(T,N){
 if(!Number.isInteger(N)||N<1||N>512)throw Error('Invalid tile grid '+N);
 return cachedTileAttr(T,'imagery-uv:'+N,()=>{
  const uv=new Float32Array(((N+1)*(N+1)+4*N)*2);let k=0;
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){uv[k++]=i/N;uv[k++]=1-j/N;}
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  for(const [i,j] of edge){uv[k++]=i/N;uv[k++]=1-j/N;}
  return new T.Float32BufferAttribute(uv,2);
 });
}
/* Detach shared attributes before geometry.dispose() so the shared
 * GL buffers survive routine tile eviction (see cache note above). */
function detachSharedTileAttrs(g){
 if(!g)return;
 if(g.index&&sharedTileAttrs.has(g.index))g.setIndex(null);
 if(g.attributes&&g.attributes.uv&&sharedTileAttrs.has(g.attributes.uv))delete g.attributes.uv;
}
/* Refinement policy. On a phone at orbital altitude the old rule
 * (screenH clamped >=720 CSS px, error>4) demanded hundreds of leaves
 * plus retained ancestors against 112 resident slots and 1-at-a-time
 * loading, so the surface was a permanently shifting patchwork of
 * refinement levels while dragging (owner report 2026-12-14, black
 * stains in/out at 193 km). Mobile now refines for the pixels actually
 * displayed and, above 50 km, to a coarser error target the residency
 * budget can actually complete; descent restores the fine target.
 * Desktop policy is unchanged. */
function refinePolicy(mobile,h,bufferHeight){
 if(!mobile)return {screenH:Math.max(720,Math.min(1080,bufferHeight||720)),errorThreshold:h>50000?8:h>15000?6:4,pruneTicks:8,disposeBudget:Infinity}; /* deep-local-146 desktop orbital demand fits residency */
 /* Altitude tiers (owner MAX-Q kill 2026-12-15: at 28 km the h<50 km
   fine target demanded deep refinement against 112 slots, queue 38,
   loading 0, fps 3.6-4.2 p95 255 ms, tab killed). Error is in
   displayed pixels, so coarsening with altitude keeps the same
   on-screen terrain error the residency budget can complete;
   descent restores the fine target. Realism is distance-scaled
   detail only, never different terrain. */
 return {screenH:Math.max(240,Math.min(480,bufferHeight||480)),errorThreshold:h>50000?12:h>15000?8:h>6000?6:4,pruneTicks:40,disposeBudget:4};
}
// Distance to a closed longitude interval on the circle, including the date line.
const tilePressure=(requests,resident,loading,maxResident)=>requests>0&&resident+loading>=maxResident;
/* Warp-aware budgets (owner 2026-12-15: speeding to 10k/s likely
   contributed to the MAX-Q kill — at 10,000x the camera crosses
   tile bands thousands of times faster than loads complete, so
   demand rate, not steady-state detail, blows the memory ceiling).
   High warp coarsens the displayed-pixel error target, caps load
   concurrency and per-tick builds, and sheds farthest requests
   beyond a small admission cap. Residency ceiling (112 mobile)
   is warp-invariant; dropping warp restores full refinement.
   Detail is distance/time-scaled only — same real terrain. */
function warpBudget(warp){
 const w=Number.isFinite(Number(warp))?Math.max(1,Number(warp)):100000; /* deep-local-98: Infinity warp returned as-is; invalid warp takes the most conservative tier, not the unlimited 1x tier */
 if(w<=10)return {warp:w,errorScale:1,concurrency:Infinity,buildPerTick:Infinity,admission:Infinity};
 if(w<=100)return {warp:w,errorScale:1.5,concurrency:2,buildPerTick:2,admission:24};
 if(w<=1000)return {warp:w,errorScale:2.5,concurrency:1,buildPerTick:1,admission:12};
 return {warp:w,errorScale:4,concurrency:1,buildPerTick:1,admission:6};
}
function longitudeGap(lon,west,east){
 if(!Number.isFinite(lon)||!Number.isFinite(west)||!Number.isFinite(east))return Infinity;
 lon=((lon+PI)%(2*PI)+2*PI)%(2*PI)-PI;
 let best=Infinity;for(let o=-2*PI;o<=2*PI;o+=2*PI){const g=Math.max(west-(lon+o),0,lon+o-east);if(g<best)best=g;}return best;
}
function releaseTileImage(image){if(!image)return;image.dispose?.();image.image?.close?.();}
async function loadTilePair(dem,imagery,onDemFailure){
 // Both branches must settle before an abandoned image is released.
 // root243-earth: imagery detail was hostage to the DEM service —
 // a DEM failure discarded a successfully fetched real imagery
 // tile and the quadtree stayed at atlas level. Each real data
 // source now stands alone: imagery without DEM builds on the
 // coarse measured global DEM sampler (geom fallback), DEM
 // without imagery builds on the atlas; only both failing (or
 // imagery absent with DEM failed) rejects into failure cooldown.
 const [d,i]=await Promise.allSettled([Promise.resolve().then(dem),Promise.resolve().then(imagery)]);
 const image=i.status==='fulfilled'?i.value:null;
 if(d.status==='rejected'){
  if(image){try{onDemFailure?.(d.reason);}catch(_){}return [null,image];}
  throw d.reason;
 }
 return [d.value,image];
}

// Bounded, georeferenced near-site sampling for arbitrary Earth landings.
// Same measured Terrarium elevation service used by the global quadtree.
// Never substitute invented relief for a failed tile.
async function localPatch(lat,lon,spanM=680,n=65){
 patchGrid(n,spanM,lat,lon);
 const lat0=lat*PI/180,lon0=lon*PI/180;
 if(Math.abs(lat0)>=MAX_LAT-0.001)throw Error('Outside Mercator terrain coverage');
 const points=[];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const dx=(i/(n-1)-.5)*spanM,dz=(j/(n-1)-.5)*spanM,s=Math.hypot(dx,dz)/R,b=Math.atan2(dx,-dz);
  const la=Math.asin(Math.max(-1,Math.min(1,Math.sin(lat0)*Math.cos(s)+Math.cos(lat0)*Math.sin(s)*Math.cos(b))));
  const lo=lon0+Math.atan2(Math.sin(b)*Math.sin(s)*Math.cos(lat0),Math.cos(s)-Math.sin(lat0)*Math.sin(la));
  points.push([la,lo]);
 }
 let z=15,refs,keys;
 function project(la,lo,z){const N=2**z*256;return [((lo+PI)%(2*PI)+2*PI)%(2*PI)/(2*PI)*N-.5,(1-Math.asinh(Math.tan(la))/PI)/2*N-.5];}
 function pixelRef(x,y,z){const N=2**z*256;x=((x%N)+N)%N;y=Math.max(0,Math.min(N-1,y));return {key:z+'/'+Math.floor(x/256)+'/'+Math.floor(y/256),index:((y%256)*256+x%256)*4};}
 for(;z>=10;z--){
  keys=new Set();refs=points.map(([la,lo])=>{const [x,y]=project(la,lo,z),i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;const p=[pixelRef(i,j,z),pixelRef(i+1,j,z),pixelRef(i,j+1,z),pixelRef(i+1,j+1,z)];p.forEach(t=>keys.add(t.key));return {p,u,v};});
  if(keys.size<=12)break;
 }
 if(z<10)throw Error('Local patch exceeds tile budget');
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),30000),tiles=new Map();
 try{ /* polish23: sequential tile fetch+decode (was 4 parallel) */
  for(const key of keys){
   const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+key+'.png';
   const response=await terrainFetch(url,{mode:'cors',signal:abort.signal});if(!response.ok)throw Error('Elevation tile '+response.status);
   /* deep-local-86: same 256 raster via the bounded worker FIFO
    * (was an uncancellable main-thread canvas decode per tile, so
    * the 30 s abort could not stop a wedged decode). */
   tiles.set(key,await decodePixels(await response.blob(),abort.signal));
  }
 }finally{clearTimeout(timer);}
 const abs=refs.map(({p,u,v})=>{const h=p.map(t=>{const d=tiles.get(t.key),i=t.index;return d[i]*256+d[i+1]+d[i+2]/256-32768;});return h[0]*(1-u)*(1-v)+h[1]*u*(1-v)+h[2]*(1-u)*v+h[3]*u*v;});
 if(abs.some(h=>!Number.isFinite(h)||h< -12000||h>10000))throw Error('Invalid measured elevation');
 const base=abs[Math.floor(n/2)*n+Math.floor(n/2)],heights=abs.map(h=>h-base);
 return {lat,lon,spanM,n,bodyId:'earth',radiusM:R,baseElevationM:base,heights,zoom:z,tileCount:keys.size,nominalMPerPixel:2*PI*R*Math.cos(lat0)/(256*2**z),
 sample(x,z){const u=Math.max(0,Math.min(n-1,(x/spanM+.5)*(n-1))),v=Math.max(0,Math.min(n-1,(z/spanM+.5)*(n-1))),i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v)),s=u-i,t=v-j;return heights[j*n+i]*(1-s)*(1-t)+heights[j*n+i+1]*s*(1-t)+heights[(j+1)*n+i]*(1-s)*t+heights[(j+1)*n+i+1]*s*t;}};
}

// Openly licensed 2016 Sentinel-2 mosaic, georeferenced in the same
// local east/north tangent plane as the elevation patch.
// EPSG:3031, WGS84 ellipsoidal polar stereographic, standard parallel -71°.
// Landsat LIMA (15 m), MODIS (250 m) below -82.5°. Use actual cached tiles,
// not a Web Mercator ocean placeholder falsely labelled as satellite imagery.
function antarcticXY(lat,lon){
 const a=6378137,e=Math.sqrt(0.0066943799901413165),phi=-lat,standard=71*PI/180;
 const t=p=>Math.tan(PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2);
 const m=Math.cos(standard)/Math.sqrt(1-e*e*Math.sin(standard)**2),rho=a*m*t(phi)/t(standard);
 return [rho*Math.sin(lon),rho*Math.cos(lon)];
}
async function antarcticImagery(lat,lon,spanM=680,n=128){
 patchGrid(n,spanM,lat,lon);
 const lat0=lat*PI/180,lon0=lon*PI/180,level=lat<-82.5?7:11,res=lat<-82.5?250:15,origin=30636100,keys=new Set(),refs=[];
 function ref(x,y){const tx=Math.floor(x/256),ty=Math.floor(y/256),key=ty+'/'+tx;keys.add(key);return [key,((y-ty*256)*256+x-tx*256)*4];}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const dx=((i+.5)/n-.5)*spanM,dz=((j+.5)/n-.5)*spanM,s=Math.hypot(dx,dz)/R,b=Math.atan2(dx,-dz);
  const la=Math.asin(Math.max(-1,Math.min(1,Math.sin(lat0)*Math.cos(s)+Math.cos(lat0)*Math.sin(s)*Math.cos(b))));
  const lo=lon0+Math.atan2(Math.sin(b)*Math.sin(s)*Math.cos(lat0),Math.cos(s)-Math.sin(lat0)*Math.sin(la));
  const [px,py]=antarcticXY(la,lo),x=(px+origin)/res-.5,y=(origin-py)/res-.5,ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
  refs.push({p:[ref(ix,iy),ref(ix+1,iy),ref(ix,iy+1),ref(ix+1,iy+1)],w:[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v]});
 }
 if(keys.size>12)throw Error('Antarctic imagery tile budget exceeded');
 const tiles=new Map(),abort=new AbortController(),timer=setTimeout(()=>abort.abort(),30000);
 try{for(const key of keys){ /* polish23: sequential, was up to 12 parallel decodes */
   const url='https://overlord.pgc.umn.edu/arcgis/rest/services/imagery/ant_pgc_composite_mosaic/MapServer/tile/'+level+'/'+key;
   const r=await terrainFetch(url,{mode:'cors',signal:abort.signal});if(!r.ok)throw Error('PGC tile '+r.status);
   tiles.set(key,await decodePixels(await r.blob(),abort.signal)); /* bounded worker FIFO, see localPatch */
 }}finally{clearTimeout(timer);}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);let covered=0;
 for(let k=0;k<refs.length;k++){const {p,w}=refs[k];for(let c=0;c<4;c++)image.data[k*4+c]=Math.round(p.reduce((a,[key,index],i)=>a+tiles.get(key)[index+c]*w[i],0));if(image.data[k*4+3]>250)covered++;}
 const coverage=covered/refs.length;if(coverage<.95)throw Error('PGC imagery missing coverage');
 ctx.putImageData(image,0,0);return {canvas,lat,lon,spanM,n,zoom:level,tileCount:keys.size,nativeResolutionM:res,nominalTileResolutionM:res,coverage,source:'PGC Antarctic Composite Mosaic: USGS / BAS / NASA Landsat LIMA and MODIS MOA',sourceUrl:'https://overlord.pgc.umn.edu/arcgis/rest/services/imagery/ant_pgc_composite_mosaic/MapServer'};
}
async function localImagery(lat,lon,spanM=680,n=128){
 patchGrid(n,spanM,lat,lon);
 if(lat<=-60)return antarcticImagery(lat,lon,spanM,n);
 const lat0=lat*PI/180,lon0=lon*PI/180;
 if(Math.abs(lat0)>MAX_LAT-.002)throw Error('Outside imagery coverage');
 let zoom=14,N,keys,refs;
 // Web Mercator magnifies high-latitude ground patches; choose the highest
 // usable zoom within the same bounded request budget, not a failed patch.
 for(;zoom>=9;zoom--){N=2**zoom*256;keys=new Set();refs=[];
 function ref(x,y){x=((x%N)+N)%N;y=Math.max(0,Math.min(N-1,y));const key=Math.floor(x/256)+'/'+Math.floor(y/256);keys.add(key);return [key,((y%256)*256+x%256)*4];}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const dx=((i+.5)/n-.5)*spanM,dz=((j+.5)/n-.5)*spanM,s=Math.hypot(dx,dz)/R,b=Math.atan2(dx,-dz);
  const la=Math.asin(Math.max(-1,Math.min(1,Math.sin(lat0)*Math.cos(s)+Math.cos(lat0)*Math.sin(s)*Math.cos(b))));
  const lo=lon0+Math.atan2(Math.sin(b)*Math.sin(s)*Math.cos(lat0),Math.cos(s)-Math.sin(lat0)*Math.sin(la));
  const x=((lo+PI)%(2*PI)+2*PI)%(2*PI)/(2*PI)*N-.5,y=(1-Math.asinh(Math.tan(la))/PI)/2*N-.5;
  const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
  refs.push({p:[ref(ix,iy),ref(ix+1,iy),ref(ix,iy+1),ref(ix+1,iy+1)],w:[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v]});
 }
 if(keys.size<=12)break;
 }
 if(zoom<9||keys.size>12)throw Error('Imagery tile budget exceeded');
 const tiles=new Map(),abort=new AbortController(),timer=setTimeout(()=>abort.abort(),30000);
 try{for(const key of keys){ /* polish23: sequential, was 4 parallel decodes */
   const [x,y]=key.split('/');const url='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/'+zoom+'/'+y+'/'+x+'.jpg';
   const r=await terrainFetch(url,{mode:'cors',signal:abort.signal});if(!r.ok)throw Error('EOX tile '+r.status);
   tiles.set(key,await decodePixels(await r.blob(),abort.signal)); /* bounded worker FIFO, see localPatch */
  }}finally{clearTimeout(timer);}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);let nonBlack=0;
 for(let k=0;k<refs.length;k++){const {p,w}=refs[k];let sum=0;for(let c=0;c<3;c++){const val=Math.round(p.reduce((a,[key,index],i)=>a+tiles.get(key)[index+c]*w[i],0));image.data[k*4+c]=val;sum+=val;}image.data[k*4+3]=255;if(sum>10)nonBlack++;}
 if(nonBlack<refs.length*.95)throw Error('Imagery has missing coverage');
 ctx.putImageData(image,0,0);
 return {canvas,lat,lon,spanM,n,zoom,tileCount:keys.size,nativeResolutionM:10,nominalTileResolutionM:2*PI*R*Math.cos(lat0)/N,coverage:nonBlack/refs.length,source:'Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017), CC BY 4.0',sourceUrl:'https://s2maps.eu/'};
}
/* deep-local-85: mount (global quadtree) in
   universe-earth-tiles-flight.js (Simulation only; sole caller
   universe-continuous-earth.js is excluded from Observation). */
const api={longitudeGap,loadTilePair,bounds,tileFor,pixels,refinePolicy,tilePressure,warpBudget,localPatch,localImagery,antarcticXY,tileIndex,tileImageryUv,detachSharedTileAttrs,
 _registerFlight(factory){Object.assign(api,factory({root,PI,MAX_LAT,R,terrainFetch,decodePixels,latAt,bounds,tileIndex,tileImageryUv,detachSharedTileAttrs,refinePolicy,tilePressure,warpBudget,longitudeGap,releaseTileImage,loadTilePair}));return api;}};
root.UniverseEarthTiles=api;
if(typeof module!=='undefined'&&module.exports){module.exports=api;
 /* Node: auto-load sibling augment for full API (guidance pattern). */
 if(typeof require==='function'){try{require('./universe-earth-tiles-flight.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}}
})(typeof window!=='undefined'?window:globalThis);
