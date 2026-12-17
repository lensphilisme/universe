/* Global Earth quadtree terrain: public Mapzen Terrarium elevation tiles,
 * actual spherical positions, 33x33 mesh per tile, parent replacement,
 * finite residency and skirts. NASA imagery is shared, not duplicated.
 * Mercator polar caps remain at datum; no false high-resolution imagery. */
(function(root){'use strict';
const PI=Math.PI,MAX_LAT=Math.atan(Math.sinh(PI)),R=6371000;
const terrainFetch=(url,init)=>root.UniverseRuntime?root.UniverseRuntime.terrainFetch(url,init):fetch(url,init);
async function decodePixels(blob){if(root.UniverseRuntime)return root.UniverseRuntime.decodePixels(blob);const bmp=await createImageBitmap(blob),c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bmp,0,0,256,256);bmp.close();return ctx.getImageData(0,0,256,256).data;}
const latAt=(y,n)=>Math.atan(Math.sinh(PI*(1-2*y/n)));
function bounds(z,x,y){const n=2**z;return {west:x/n*2*PI-PI,east:(x+1)/n*2*PI-PI,north:latAt(y,n),south:latAt(y+1,n)};}
function tileFor(lat,lon,z){const n=2**z;lon=((lon+PI)%(2*PI)+2*PI)%(2*PI)-PI;lat=Math.max(-MAX_LAT,Math.min(MAX_LAT,lat));return {z,x:Math.min(n-1,Math.floor((lon+PI)/(2*PI)*n)),y:Math.max(0,Math.min(n-1,Math.floor((1-Math.asinh(Math.tan(lat))/PI)*n/2)))};}
function pixels(a){return a[0]*256+a[1]+a[2]/256-32768;}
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
 if(!mobile)return {screenH:Math.max(720,Math.min(1080,bufferHeight||720)),errorThreshold:4,pruneTicks:8,disposeBudget:Infinity};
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
 const w=Math.max(1,Number(warp)||1);
 if(w<=10)return {warp:w,errorScale:1,concurrency:Infinity,buildPerTick:Infinity,admission:Infinity};
 if(w<=100)return {warp:w,errorScale:1.5,concurrency:2,buildPerTick:2,admission:24};
 if(w<=1000)return {warp:w,errorScale:2.5,concurrency:1,buildPerTick:1,admission:12};
 return {warp:w,errorScale:4,concurrency:1,buildPerTick:1,admission:6};
}
function longitudeGap(lon,west,east){
 lon=((lon+PI)%(2*PI)+2*PI)%(2*PI)-PI;
 let best=Infinity;for(let o=-2*PI;o<=2*PI;o+=2*PI){const g=Math.max(west-(lon+o),0,lon+o-east);if(g<best)best=g;}return best;
}
function releaseTileImage(image){if(!image)return;image.dispose?.();image.image?.close?.();}
async function loadTilePair(dem,imagery){
 // Both branches must settle before an abandoned image is released.
 const [d,i]=await Promise.allSettled([Promise.resolve().then(dem),Promise.resolve().then(imagery)]);
 if(d.status==='rejected'){if(i.status==='fulfilled')releaseTileImage(i.value);throw d.reason;}
 return [d.value,i.status==='fulfilled'?i.value:null];
}
function mount(T,E,group,origin,texture,globalDEM){
 const mobile=(root.UniverseRuntime?.constrained??root.UniverseRuntime?.mobile??root.UniverseRuntime?.report?.().device?.constrained)?? /* batch172/176 */(typeof navigator!=='undefined'&&/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)),maxZoom=mobile?11:13,maxResident=mobile?112:224,N=32;
 const mat=new T.MeshStandardMaterial({map:texture,roughness:1,metalness:0,side:T.FrontSide /* batch217 */,fog:false});
 const roots=[],nodes=new Map(),parent=new T.Group();parent.name='Earth spherical elevation quadtree';parent.position.copy(origin);group.add(parent);
 /* Static local matrices: parent sits at the origin offset and each tile
  * mesh at its centre, both set once; refinement/eviction write
  * visibility and disposal only. Freeze at mount/build. */
 const freezeTile=o=>{if(o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(parent);
 const stats={resident:0,loaded:0,loading:0,visible:0,level:2,failures:0,imageryLoaded:0,imageryFailures:0,evicted:0,abandoned:0,requestsQueued:0,buildQueued:0,evictedIncomplete:0,requestsShed:0,warp:1,shedEvicted:0,residentTarget:null,cap:maxResident,committed:0,evictionPending:0,admissionHeld:null};let last=0,tick=0,policy=refinePolicy(mobile,0);const requests=new Map();const buildQueue=[];
 const lat0=28.6084*PI/180,lon0=-80.6043*PI/180;
 function nearPad(lat,lon){return R*Math.acos(Math.max(-1,Math.min(1,Math.sin(lat)*Math.sin(lat0)+Math.cos(lat)*Math.cos(lat0)*Math.cos(lon-lon0))));}
 function make(z,x,y,b){const id=z+':'+x+':'+y,n={id,z,x,y,b:b||bounds(z,x,y),mesh:null,loading:false,failedAt:0,children:null,last:0,lastRefine:0};nodes.set(id,n);return n;}
 function geom(n,dem,image){
  const b=n.b,center=E.local((b.north+b.south)/2,(b.west+b.east)/2,0),pos=[],uv=[],idx=[];
  function vertex(i,j,hOffset=0){
   const fx=i/N,fy=j/N,lon=b.west+(b.east-b.west)*fx,lat=n.z<0?b.north+(b.south-b.north)*fy:latAt(n.y+fy,2**n.z);
   const fine=dem?dem(Math.min(255,fx*255),Math.min(255,fy*255)):E.sample(globalDEM,lat,lon);
   const d=nearPad(lat,lon),fade=Math.max(0,Math.min(1,(d-12000)/80000)),height=Math.max(0,fine)*fade-100*(1-fade)+hOffset;
   const p=E.local(lat,lon,height);pos.push(p[0]-center[0],p[1]-center[1],p[2]-center[2]);uv.push(image?fx:(lon+PI)/(2*PI),image?1-fy:(lat+PI/2)/PI);return pos.length/3-1;
  }
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)vertex(i,j);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1);}
  // Downward skirts hide cracks while adjacent tiles refine independently.
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const skirt=Math.max(20,R*(b.east-b.west)/N*.04),start=pos.length/3;
  edge.forEach(([i,j])=>vertex(i,j,-skirt));
  for(let k=0;k<edge.length;k++){const [i,j]=edge[k],[ii,jj]=edge[(k+1)%edge.length],a=j*(N+1)+i,b=jj*(N+1)+ii,c=start+k,d=start+(k+1)%edge.length;idx.push(a,c,b,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,image?new T.MeshStandardMaterial({map:image,roughness:1,metalness:0,side:T.FrontSide /* batch217 */,fog:false}):mat);m.position.set(...center);m.name='Earth DEM '+n.id;m.visible=false;parent.add(m);freezeTile(m);n.mesh=m;stats.resident++;return m;
 }
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){const n=make(2,x,y);geom(n,null);roots.push(n);}
 for(const [y,north,south] of [[-1,PI/2,MAX_LAT],[-2,-MAX_LAT,-PI/2]]){const n=make(-1,0,y,{west:-PI,east:PI,north,south});geom(n,null);roots.push(n);}
 async function fetchDEM(n,signal){
  const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+n.z+'/'+n.x+'/'+n.y+'.png',r=await terrainFetch(url,{mode:'cors',signal});if(!r.ok)throw Error('DEM '+r.status);const a=await decodePixels(await r.blob());
  return (x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,at=(i,j)=>{const k=(Math.min(255,j)*256+Math.min(255,i))*4;return a[k]*256+a[k+1]+a[k+2]/256-32768;};return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;};
 }
 async function fetchImagery(n,signal){if(n.z<3||n.z>13)return null;const url='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/'+n.z+'/'+n.y+'/'+n.x+'.jpg';const r=await terrainFetch(url,{mode:'cors',signal});if(!r.ok)throw Error('EOX '+r.status);const bitmap=await createImageBitmap(await r.blob(),{imageOrientation:'flipY'});const t=new T.Texture(bitmap);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(4,root.UniverseRuntime?.quality?.().anisotropy||4);t.needsUpdate=true;return t;}
 function load(n){
  if(n.mesh||n.loading||n.buildQueued||Date.now()-n.failedAt<60000||stats.loading>=(root.UniverseRuntime?.quality().tileConcurrency||4)||stats.resident+stats.loading+buildQueue.length>=maxResident)return false; /* committed cap: build-queued tiles are residency already */
  n.loading=true;stats.loading++;const abort=new AbortController();n.abort=abort;
  const timeout=setTimeout(()=>abort.abort(),15000);
  loadTilePair(()=>fetchDEM(n,abort.signal),()=>fetchImagery(n,abort.signal).catch(e=>{if(!abort.signal.aborted)stats.imageryFailures++;return null;})).then(([d,image])=>{
   if(abort.signal.aborted||nodes.get(n.id)!==n){releaseTileImage(image);stats.abandoned++;return;}
   /* Build stagger: geometry construction (33x33 vertices +
      computeVertexNormals) + imagery upload landing in the load
      completion callback put multi-ms blocks inside ascent frames
      (p95 255 ms at MAX-Q). Queue builds; update() drains a bounded
      number per tick. Parent stays visible meanwhile: no hole. */
   n.buildQueued=true;buildQueue.push({n,d,image});stats.buildQueued=buildQueue.length; /* marked: visit/load must not re-request a tile whose build is queued (duplicate fetch + double residency) */
  }).catch(()=>{if(!abort.signal.aborted){n.failedAt=Date.now();stats.failures++;}}).finally(()=>{clearTimeout(timeout);n.abort=null;n.loading=false;stats.loading--;});
  return true;
 }
 function children(n){return n.children||(n.children=[0,1,2,3].map(i=>make(n.z+1,n.x*2+i%2,n.y*2+(i>>1))));}
 function hide(n){if(n.mesh)n.mesh.visible=false;for(const c of n.children||[])hide(c);}
 function disposeOne(n){n.abort?.abort();
  /* Polish8: a build-queued tile disposed by shed/prune left its
   * queue entry (and decoded imagery) behind — committed
   * accounting kept counting dead residency, admission stayed
   * held behind it, and the image freed only when the drain
   * reached it ticks later. Purge + release now. */
  if(n.buildQueued){const qi=buildQueue.findIndex(j=>j.n===n);if(qi>=0){releaseTileImage(buildQueue[qi].image);buildQueue.splice(qi,1);stats.buildQueued=buildQueue.length;}n.buildQueued=false;}
  if(n.mesh){n.mesh.geometry.dispose();if(n.mesh.material!==mat){const tex=n.mesh.material.map;releaseTileImage(tex);n.mesh.material.dispose();if(tex)stats.imageryLoaded--;}n.mesh.removeFromParent();n.mesh=null;stats.resident--;stats.evicted++;}nodes.delete(n.id);}
 function prune(n,budget,pressure){/* Residency pressure (owner log 2026-12-14 21:10Z: resident
   112/112, requestsQueued 42, loading 0 — the queue starved behind
   retained children for the 14 s prune grace while ascent demanded
   new tiles): when requests wait and residency is full, retained
   non-refining subtrees prune after a short grace, still sequenced
   by the dispose budget and only under a visible parent. */
  const grace=pressure&&!n.refining?4:policy.pruneTicks;
  /* Incomplete-set pressure eviction: a partially resident sibling
     set (1-3 of 4) can never display (parent stays visible) yet
     holds resident slots the queue starves behind (112/112,
     queue 38, loading 0 at MAX-Q). Under pressure, dispose partial
     sets farthest-first via the same sequenced budget; complete
     sets and the visible parent are untouched. */
  if(pressure&&n.children&&n.mesh&&n.mesh.visible&&tick-n.lastRefine>2){
   const partial=n.children.filter(c=>c.mesh);
   if(partial.length&&partial.length<4){
    for(const c of partial){if(budget.left<=0)break;budget.left--;disposeOne(c);stats.evictedIncomplete++;}
    if(!n.children.some(c=>c.mesh||c.loading))n.children=null;
    return;
   }
  }
  if(n.children&&tick-n.lastRefine>grace&&n.mesh&&n.mesh.visible){
   /* Sequenced eviction: disposing a whole subtree at once (geometry +
    * imagery textures) is the same burst pattern as the screens/cabin
    * restore storm. Mobile disposes a few meshes per update, and the
    * parent is already visible, so the surface never holes. */
   const stack=[...n.children];let done=true;
   while(stack.length){const c=stack.pop();if(c.children)stack.push(...c.children);
    if(c.mesh){if(budget.left<=0){done=false;break;}budget.left--;}
    disposeOne(c);}
   if(done)n.children=null;
  }else for(const c of n.children||[])prune(c,budget,pressure);}
 function groundDistance(n,lat,lon){const b=n.b;const dx=longitudeGap(lon,b.west,b.east);const dy=Math.max(b.south-lat,0,lat-b.north);return Math.hypot(R*dy,R*dx*Math.max(.05,Math.cos(lat)));}
 function visit(n,lat,lon,h,screenH,frustum){if(!n.mesh)return;const b=n.b,ground=groundDistance(n,lat,lon),distance=Math.max(50,Math.hypot(h,ground));
  const error=R*Math.max(b.north-b.south,(b.east-b.west)*Math.cos(lat))/N,inView=!frustum||frustum.intersectsObject(n.mesh);
  const groundCap=Math.max(45000,1.3*Math.sqrt(h*(2*R+h))),errorPx=error*screenH/distance;
  /* Hysteresis: a tile that is refining keeps refining until the error
   * falls well below the enter threshold or it leaves the ground cap
   * by a margin, so dragging across the frustum/threshold edge does
   * not toggle parent<->children (and prune/reload) every sweep. */
  const refine=inView&&n.z>=0&&n.z<maxZoom&&ground<groundCap*(n.refining?1.15:1)&&errorPx>policy.errorThreshold*(n.refining?.6:1);
  n.refining=refine;n.last=tick;
  if(refine){n.lastRefine=tick;const cs=children(n);const sorted=cs.slice().sort((a,b)=>groundDistance(a,lat,lon)-groundDistance(b,lat,lon));
   /* Completion-first: sibling sets that are nearly resident load
    * before fresh fronts, so resident slots produce visible swaps
    * instead of hidden 1-3-of-4 sets that can never show. */
   const ready=cs.filter(c=>c.mesh||c.buildQueued).length;
   for(const c of sorted)if(!c.mesh&&!c.loading&&!c.buildQueued)requests.set(c,{ground:groundDistance(c,lat,lon),ready});
   if(cs.every(c=>c.mesh)){n.mesh.visible=false;for(const c of sorted)visit(c,lat,lon,h,screenH,frustum);return;}}
  /* Display retention: resident children stay on screen through a
   * frustum excursion within the prune grace, so dragging away and
   * back does not swap parent<->children each sweep. Loading new
   * refinement still requires inView above. */
  if(n.children&&n.children.every(c=>c.mesh)&&tick-n.lastRefine<=policy.pruneTicks){
   n.mesh.visible=false;for(const c of n.children)visit(c,lat,lon,h,screenH,frustum);return;}
  for(const c of n.children||[])hide(c);n.mesh.visible=true;stats.visible++;stats.level=Math.max(stats.level,n.z);
 }
 let lastLat=lat0,lastLon=lon0;
 /* anticipate-2 proactive resident reduction (owner log
  * 2026-12-16 03:43Z): admission shedding never reduced the
  * resident set — 110/112 tiles rode through handoff and the
  * tab died. Evict farthest resident subtrees (parent mesh
  * stays/becomes visible, so no hole; nearest detail kept,
  * same textures/terrain, detail by distance only) until
  * resident <= target. Sequenced budget per call so disposal
  * itself is not a burst. */
 function shedResident(target,budget){
  if(!mobile||!Number.isFinite(target)||stats.resident<=target)return {before:stats.resident,after:stats.resident,evicted:0,cancelled:0};
  const before=stats.resident;let left=budget==null?24:budget,evicted=0,cancelled=0;
  /* takeover-seq: the first candidate subtree used to dispose
   * whole even when it exceeded the budget (disposal burst in
   * the handoff frame). Now at most `budget` resident tiles
   * dispose per call, deepest/farthest first; a partially shed
   * subtree keeps its remaining children hidden under the
   * visible parent and the next call continues the drain. */
  while(stats.resident>target&&left>0){
   let best=null,bestKey=null;
   const walk=n=>{if(n.children&&n.mesh&&n.children.some(c=>c.mesh||c.loading||c.buildQueued)){
      const hidden=n.mesh.visible?0:1,key=[hidden,groundDistance(n,lastLat,lastLon),n.z];
      if(!bestKey||key[0]>bestKey[0]||(key[0]===bestKey[0]&&(key[1]>bestKey[1]||(key[1]===bestKey[1]&&key[2]>bestKey[2])))){best=n;bestKey=key;}}
     for(const c of n.children||[])walk(c);};
   for(const r of roots)walk(r);
   if(!best)break;
   const descendants=[];
   const collect=n=>{for(const c of n.children||[]){collect(c);if(c.mesh||c.loading||c.buildQueued)descendants.push(c);}};
   collect(best);
   const _gd=new Map(descendants.map(c=>[c,groundDistance(c,lastLat,lastLon)]));descendants.sort((a,b)=>b.z-a.z||_gd.get(b)-_gd.get(a)); /* distance once per tile, not per comparison */
   let disposedHere=0;
   for(const c of descendants){
    if(left<=0||stats.resident<=target)break;
    const wasResident=!!c.mesh;
    disposeOne(c);disposedHere++;left--; /* budget bounds cancellations too: aborting a whole loading/build-queued subtree in one call was an unbounded burst */
    if(wasResident)evicted++;else cancelled++;
   }
   if(!disposedHere)break; /* no progress possible: never spin */
   if(!best.children.some(c=>c.mesh||c.loading||c.buildQueued))best.children=null;
   best.refining=false;best.mesh.visible=true;
  }
  stats.shedEvicted+=evicted;stats.residentTarget=target;
  return {before,after:stats.resident,evicted,cancelled};
 }
 function update(camera){const now=performance.now();if(now-last<350)return;last=now;tick++;
  /* Polish23: read the central gate once per tick. Tile geometry
   * builds (build-queue drain) are admission too — on mobile they
   * wait while a heavy holder runs or evictions are undrained;
   * the parent tile stays visible, so no hole. */
  let evictionPending=0,heavyHolder=null;
  try{evictionPending=root.__evictionPending?.()||0;}catch(e){}
  try{heavyHolder=(typeof root.__heavyHolder==='function'?root.__heavyHolder():root.__heavyHolderKind)||null;}catch(e){}
  const buildHeld=mobile&&(heavyHolder||evictionPending>0); /* batch33 1 build/tick */
  for(let bi=0;!buildHeld&&bi<Math.min(mobile?1:8,warpBudget(root.UniverseSpeed?.get?.()).buildPerTick)&&buildQueue.length;bi++){const job=buildQueue.shift();job.n.buildQueued=false;
   if(nodes.get(job.n.id)!==job.n||job.n.mesh){releaseTileImage(job.image);stats.abandoned++;}
   else{try{geom(job.n,job.d,job.image);stats.loaded++;if(job.image)stats.imageryLoaded++;}catch(e){releaseTileImage(job.image);stats.failures++;}}}
  stats.buildQueued=buildQueue.length;stats.visible=0;stats.level=2;const p=camera.position.clone().sub(origin),v=[p.x,p.y+R,p.z],r=Math.hypot(...v),h=Math.max(0,r-R);
  // Rotate tangent frame back to geocentric coordinates.
  const e=[-Math.sin(lon0),Math.cos(lon0),0],u=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],s=[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)];
  const q=e.map((x,i)=>x*v[0]+u[i]*v[1]+s[i]*v[2]),lat=Math.asin(q[2]/r),lon=Math.atan2(q[1],q[0]);
  // Refine visible tiles only, but retain their coarse parent when not in
  // view so a fast camera turn never exposes a missing part of Earth.
  let frustum=null;
  if(T.Frustum&&T.Matrix4&&camera.projectionMatrix&&camera.matrixWorldInverse){
   camera.updateMatrixWorld?.();parent.updateWorldMatrix?.(true,true);
   frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  }
  requests.clear();
  policy=refinePolicy(mobile,h,mobile?camera.userData?.renderViewportHeight:(typeof innerHeight!=='undefined'?innerHeight:800) /* batch176 */);
  const wb=warpBudget(root.UniverseSpeed?.get?.());stats.warp=wb.warp;
  if(mobile)policy={...policy,errorThreshold:policy.errorThreshold*wb.errorScale};
  for(const n of roots.slice().sort((a,b)=>groundDistance(a,lat,lon)-groundDistance(b,lat,lon)))visit(n,lat,lon,h,policy.screenH,frustum);
  lastLat=lat;lastLon=lon;
  /* Proactive shed BEFORE admission: watchdog resident target
   * (pressure 75% / critical 57% of cap) shrinks the resident
   * set itself, farthest first, ahead of burst/handoff. */
  const anticipateTarget=root.__anticipateAdmission?.residentTarget;
  if(Number.isFinite(anticipateTarget))shedResident(anticipateTarget);
  const pressure=tilePressure(requests.size,stats.resident,stats.loading,maxResident);
  const budget={left:pressure?Math.max(policy.disposeBudget,4):policy.disposeBudget};for(const n of roots)prune(n,budget,pressure);
  /* Queue shedding: admit only the nearest/most-complete requests
     up to the warp admission cap; the rest are dropped this tick
     (re-requested next tick if still wanted) instead of queueing
     unbounded demand behind a full residency. */
  const sorted=[...requests].sort((a,b)=>b[1].ready-a[1].ready||a[1].ground-b[1].ground);
  /* Normal-ascent admission cap too (real-time log 2026-12-15
     09:05Z, no warp/drag: queue 34, loading 0, resident 112/112,
     median frame 66->138 ms, killed 224 s): unbounded queued
     demand behind full residency is churn with no visible gain. */
  /* Anticipation shed: under watchdog pressure/critical, farthest
   * tile requests are shed first (detail by distance; nearest
   * detail and residency ceiling unchanged, no texture cut). */
  const anticipateAdmission=root.__anticipateAdmission?.tileAdmission;
  /* Eviction drain before tile admission (takeover-seq): the
   * app publishes queued budgeted evictions (app dispose queue
   * + cold/geometry queues, drained a chunk first); the pure
   * policy holds admission while they drain at high committed
   * residency and never admits past the committed ceiling
   * (resident+loading+buildQueued). Shed/prune above already
   * ran this tick; this gates NEW loads on the drain. */
  stats.evictionPending=evictionPending;stats.heavyHolder=heavyHolder;
  const admissionCap=Math.min(wb.admission,mobile?12:Infinity,Number.isFinite(anticipateAdmission)?anticipateAdmission:Infinity);
  const decision=root.UniverseAnticipate?.tileAdmissionDecision
   ?root.UniverseAnticipate.tileAdmissionDecision({resident:stats.resident,loading:stats.loading,buildQueued:buildQueue.length,cap:maxResident,residentTarget:Number.isFinite(anticipateTarget)?anticipateTarget:null,evictionPending,admissionCap,constrained:mobile,heavyHolder})
   :{admit:admissionCap,reason:'admit'};
  stats.admissionHeld=decision.admit>0?null:decision.reason;
  stats.committed=stats.resident+stats.loading+buildQueue.length;
  const admitted=sorted.slice(0,decision.admit);
  stats.requestsShed+=sorted.length-admitted.length;
  const concurrency=Math.min(root.UniverseRuntime?.quality().tileConcurrency||4,wb.concurrency);
  let started=0;
  for(const [n] of admitted){if(stats.loading>=concurrency||stats.resident+stats.loading+buildQueue.length>=Math.min(maxResident,Number.isFinite(anticipateTarget)?anticipateTarget:maxResident))break;if(nodes.get(n.id)===n&&load(n))started++;}
  stats.requestsQueued=started; /* polish8: was admitted.length — requests concurrency/cap never started read as queued load in the log */
  stats.committed=stats.resident+stats.loading+buildQueue.length;
 }
 roots.forEach(n=>n.mesh.visible=true);return {update,stats,parent,shedResident,setAtlas(texture){mat.map=texture;mat.needsUpdate=true;},async settle(camera,ms=10000){const end=performance.now()+ms;do{update(camera);await new Promise(r=>setTimeout(r,400));}while(performance.now()<end);update(camera);}};
}

// Bounded, georeferenced near-site sampling for arbitrary Earth landings.
// Same measured Terrarium elevation service used by the global quadtree.
// Never substitute invented relief for a failed tile.
async function localPatch(lat,lon,spanM=680,n=65){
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
   const bmp=await createImageBitmap(await response.blob());const c=document.createElement('canvas');c.width=c.height=256;
   const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bmp,0,0,256,256);bmp.close();tiles.set(key,ctx.getImageData(0,0,256,256).data);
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
   const bitmap=await createImageBitmap(await r.blob());const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,256,256);bitmap.close();tiles.set(key,ctx.getImageData(0,0,256,256).data);
 }}finally{clearTimeout(timer);}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);let covered=0;
 for(let k=0;k<refs.length;k++){const {p,w}=refs[k];for(let c=0;c<4;c++)image.data[k*4+c]=Math.round(p.reduce((a,[key,index],i)=>a+tiles.get(key)[index+c]*w[i],0));if(image.data[k*4+3]>250)covered++;}
 const coverage=covered/refs.length;if(coverage<.95)throw Error('PGC imagery missing coverage');
 ctx.putImageData(image,0,0);return {canvas,lat,lon,spanM,n,zoom:level,tileCount:keys.size,nativeResolutionM:res,nominalTileResolutionM:res,coverage,source:'PGC Antarctic Composite Mosaic: USGS / BAS / NASA Landsat LIMA and MODIS MOA',sourceUrl:'https://overlord.pgc.umn.edu/arcgis/rest/services/imagery/ant_pgc_composite_mosaic/MapServer'};
}
async function localImagery(lat,lon,spanM=680,n=128){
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
   const bitmap=await createImageBitmap(await r.blob());const c=document.createElement('canvas');c.width=c.height=256;
   const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,256,256);bitmap.close();tiles.set(key,ctx.getImageData(0,0,256,256).data);
  }}finally{clearTimeout(timer);}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);let nonBlack=0;
 for(let k=0;k<refs.length;k++){const {p,w}=refs[k];let sum=0;for(let c=0;c<3;c++){const val=Math.round(p.reduce((a,[key,index],i)=>a+tiles.get(key)[index+c]*w[i],0));image.data[k*4+c]=val;sum+=val;}image.data[k*4+3]=255;if(sum>10)nonBlack++;}
 if(nonBlack<refs.length*.95)throw Error('Imagery has missing coverage');
 ctx.putImageData(image,0,0);
 return {canvas,lat,lon,spanM,n,zoom,tileCount:keys.size,nativeResolutionM:10,nominalTileResolutionM:2*PI*R*Math.cos(lat0)/N,coverage:nonBlack/refs.length,source:'Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017), CC BY 4.0',sourceUrl:'https://s2maps.eu/'};
}
const api={longitudeGap,loadTilePair,bounds,tileFor,pixels,refinePolicy,tilePressure,warpBudget,mount,localPatch,localImagery,antarcticXY};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseEarthTiles=api;
})(typeof window!=='undefined'?window:globalThis);
