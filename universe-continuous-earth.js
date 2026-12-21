/* Earth continuous launch renderer. Coordinates are metres in a launch-site
 * tangent frame (east, up, south), with spherical geodesic downrange.
 * Global imagery is NASA Blue Marble. Global relief is a coarse measured
 * Terrarium grid, not a replacement for local surveyed terrain. */
(function(root){'use strict';
/* deep-local-89 tranche C: bounded fetch (ephemeris 15 s pattern) —
 * race settles the caller even if fetch ignores the signal; the
 * armed abort covers a stalled body read. Failure lands in the
 * caller's existing catch: no fake fallback data. */
function fetchBounded89(url,init){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{timer=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}reject(Error('Fetch timed out: '+url));},15000);if(timer&&timer.unref)timer.unref();});
 const run=Promise.resolve().then(()=>fetch(url,ctl?{...init,signal:ctl.signal}:init));
 run.catch(()=>{});
 return Promise.race([run,timeout]); /* timer stays armed through the body read; abort after consumption is a no-op */
}
const R=6371000,LAT=28.6084*Math.PI/180,LON=-80.6043*Math.PI/180;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const east=[-Math.sin(LON),Math.cos(LON),0],up=[Math.cos(LAT)*Math.cos(LON),Math.cos(LAT)*Math.sin(LON),Math.sin(LAT)],south=[Math.sin(LAT)*Math.cos(LON),Math.sin(LAT)*Math.sin(LON),-Math.cos(LAT)];
/* deep-local-100: finite-but-huge dx/dz (or a component product)
 * overflowed to Infinity/NaN coordinates in the launch frame.
 * Overflow is the same invalid-input contract as non-finite:
 * origin. Every in-range result is the identical arithmetic. */
function local(lat,lon,h=0){if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(h))return [0,0,0];const p=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)],out=[(R+h)*dot(p,east),(R+h)*dot(p,up)-R,(R+h)*dot(p,south)];return out.every(Number.isFinite)?out:[0,0,0];}
function position(alt,range,dx,dz){if(![alt,range,dx,dz].every(Number.isFinite))return [0,0,0];const theta=range/R,r=R+alt,out=[r*Math.sin(theta)*dx,r*Math.cos(theta)-R,r*Math.sin(theta)*dz];return out.every(Number.isFinite)?out:[0,0,0];}
function altitude(p){if(!p||![p[0],p[1],p[2]].every(Number.isFinite))return NaN;return Math.hypot(p[0],p[1]+R,p[2])-R;} /* deep-local-98 */
/* Adaptive near plane. The launch camera kept near=0.3 m while this
 * module set far=40,000 km; at 193 km altitude 24-bit depth resolution
 * is ~7 km, the same order as the 6.5 km cloud layer height, so cloud
 * vs terrain depth tests mottled in/out while dragging (owner report
 * 2026-12-14). Near now scales with altitude, capped so it never
 * reaches the focused vehicle: focusDistanceM is the camera-to-vehicle
 * distance (small inside the cabin, where near stays centimetres). */
function depthNear(altitudeM,focusDistanceM){
 let near=Math.max(.3,Math.min(50,(altitudeM||0)*.002));
 if(Number.isFinite(focusDistanceM)&&focusDistanceM>0)near=Math.min(near,Math.max(.05,focusDistanceM*.08));
 return near;
}
// The simplified launch solver's co-rotating axes are pad up/east/north.
// Map them to the same east/up/south Cartesian frame as geographic tiles.
function returnFrame(p,seconds,datum=0){
 if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||!Number.isFinite(seconds)||!Number.isFinite(datum))return null;
 const r=Math.hypot(...p);if(!(r>0)||!Number.isFinite(r)||!Number.isFinite(r+datum))return null; /* deep-local-100: r/datum overflow gave NaN y (the ||0 rescued only x/z) */
 const spin=7.292115e-5*seconds,c=Math.cos(spin),s=Math.sin(spin);
 function vector(v){return [-s*v[0]+c*v[1],c*v[0]+s*v[1],-v[2]];}
 const u=vector(p).map(x=>x/r),lon=Math.atan2(u[0],u[1]),lat=Math.asin(Math.max(-1,Math.min(1,-u[2])));
 const e=[Math.cos(lon),-Math.sin(lon),0],n=[-Math.sin(lat)*Math.sin(lon),-Math.sin(lat)*Math.cos(lon),-Math.cos(lat)];
 return {position:[u[0]*(r+datum)||0,u[1]*(r+datum)-R,u[2]*(r+datum)||0],up:u,east:e,north:n,vector};
}
// Six outward half-spaces: their negative intersection is a bounded local
// prism, not an infinite hole extending through the far side of Earth.
function oceanCutoutPlanes(center,axes,extent=46,depth=100){
 if(!center||!axes||center.length!==3||axes.length!==3||!center.every(Number.isFinite)||!axes.every(a=>a&&a.length===3&&a.every(Number.isFinite))||!(extent>0&&depth>0)||!Number.isFinite(extent)||!Number.isFinite(depth))return [];
 const planes=axes.flatMap((axis,i)=>[-1,1].map(sign=>{const normal=axis.map(v=>v*sign);return {normal,constant:-dot(normal,center)-(i===2?depth:extent)};}));
 /* deep-local-100: centre/extent near 1e308 overflowed the plane
  * constant to -Infinity, a half-space that never cuts (the ocean
  * hole silently became infinite). No planes beats wrong planes. */
 return planes.every(pl=>Number.isFinite(pl.constant))?planes:[];
}
/* deep-local-80 tiles-vs-relief unification: tile roots / fallback
 * globe and destination relief (app.js prepareDestinationRelief)
 * displace from the same shared earth-global DEM object, but each
 * carried its own bilinear sampler. They agreed on the shipped
 * grid (720x361, spacingDegrees 0.5: not cell-centred, so both
 * formulas coincide) yet would diverge half a cell — and at the
 * poles — on a cell-centred DEM (the Moon/Mars global grids are
 * cell-centred), i.e. tiles and relief would silently become
 * different terrain. One sampler now: delegate to the relief
 * sampler (UniverseRealism.sampleGlobalDem, loaded before app
 * attach in Simulation) so a given lat/lon yields the same
 * height in both surfaces (rad/deg round-trip <1e-9 m). The local formula remains only as the
 * standalone fallback when realism is absent (unit/QA loads);
 * it is exact for the shipped Earth grid. Geometry itself is
 * NOT merged: tiles live in the launch tangent frame with
 * pad fade/skirts/tile-local imagery, relief in catalogue
 * geometry units under the destination body quaternion, and
 * Observation (no continuous Earth) still needs relief alone. */
function sample(d,lat,lon){if(!d||!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<2||d.height<2||!d.heights||d.heights.length<d.width*d.height)return 0; /* deep-local-98 NaN sample poisoned globe displacement */
 /* deep-local-100: finite huge lon overflowed the rad->deg
  * conversion to Infinity and the local fallback returned NaN;
  * NaN heights likewise. Clamp/wrap only outside the geographic
  * range (in-range arithmetic bit-identical) and never return a
  * non-finite height into globe displacement. */
 if(lat>Math.PI/2)lat=Math.PI/2;else if(lat<-Math.PI/2)lat=-Math.PI/2;
 if(lon>Math.PI||lon<-Math.PI)lon=((lon+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
 const shared=root.UniverseRealism?.sampleGlobalDem;if(shared){const h=shared(d,lat*180/Math.PI,lon*180/Math.PI);if(Number.isFinite(h))return h;}let x=((lon*180/Math.PI+180)%360+360)%360/360*d.width,y=Math.max(0,Math.min(d.height-1,(90-lat*180/Math.PI)/180*(d.height-1)));const i=Math.floor(x)%d.width,j=Math.min(d.height-2,Math.floor(y)),u=x-Math.floor(x),v=y-j,f=(i,j)=>d.heights[j*d.width+(i%d.width)],out=(f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v;return Number.isFinite(out)?out:0;}
/* batch99 synthetic cloud volume deleted (batch87) */
async function attach(T,L,group,scene){
 /* deep-local-82: key by group, not holder — QA altitude holder and
  * launch holder on the same Earth group double-mounted tiles. */
 group.userData??={};
 if(group.userData.continuous){L.continuous=group.userData.continuous;return L.continuous;}
 if(L.continuous)return L.continuous;
 const state={ready:false};L.continuous=state;group.userData.continuous=state;
 try{return await attachInner(T,L,group,scene,state);}
 catch(e){ /* partial state must not block retry / leak atlas ref */
  try{state.tiles?.dispose?.();}catch(_){}
  if(L.continuous===state)L.continuous=null;
  if(group.userData.continuous===state)delete group.userData.continuous;
  throw e;
 }
}
async function attachInner(T,L,group,scene,state){
 const origin=L.padPos.clone();origin.y=group.userData.groundMesh?origin.y-1.7:origin.y;state.origin=origin;
 /* Polish31: share the one earth-global fetch/parse/heights with the
    globe DEM shell and loadGlobalDem instead of a third copy. */
 let d=null;try{d=root.UniverseTerrain?.loadGlobal?await root.UniverseTerrain.loadGlobal('earth'):await (await fetchBounded89('assets/terrain/earth-global.json')).json();}catch{d=null;}
 const qa=typeof location!=='undefined'&&/launchqa|altitudeqa|cinematic=1/.test(location.search);
 /* Decode through the bounded texture queue: the initial atlas and
    cloud map are launch-scene essential; the altitude promotion is
    a hires job. Uploads already release under the frame budget. */
 const loadAtlas=(path,prio,sharedKey)=>{const run=()=>new Promise((ok,bad)=>new T.TextureLoader().load(path,ok,undefined,bad));return root.UniverseRuntime?root.UniverseRuntime.queueTexture(run,prio??root.UniverseRuntime.BASE_TEX_PRIORITY.essential,sharedKey?{key:sharedKey}:{disposeLate:t=>t.dispose?.()}):run();}; /* deep-local-87: key only on the registry-owned path; private QA/fallback loads dispose late, never join a shared job */
 /* Polish32: the daymap and 2K clouds are acquired shared by URL —
  * the observatory globe already holds both objects, so the pad no
  * longer pays a second fetch/decode/GPU copy of each (10.7 MiB
  * apiece). Promotion/atlas swaps release this consumer's ref
  * instead of disposing, so the globe's texture survives. QA keeps
  * its private 8K atlas exactly as before. If the shared load
  * failed (globe load error), fall back to a private load so
  * continuous Earth never goes missing because sharing did. */
 const shared=root.UniverseRuntime?.sharedTextures||null;
 const acquireShared=async(path,owner,prio)=>{
  if(!shared)return {tex:await loadAtlas(path,prio),shared:false};
  try{return {tex:await shared.acquire(path,owner,()=>loadAtlas(path,prio,'shared:'+(root.UniverseRuntime.sharedTextureKey?.(path)??path))),shared:true};}
  catch(e){return {tex:await loadAtlas(path,prio),shared:false};}
 };
 const releaseShared=(tex,owner,wasShared)=>{if(tex&&wasShared&&shared)shared.release(tex,owner);else if(tex)tex.dispose();};
 const daymap=qa?{tex:await loadAtlas('assets/tex/hires/earth.jpg'),shared:false}:await acquireShared('assets/tex/earth_daymap_2k.jpg','continuous-earth');
 const tex=daymap.tex;tex.colorSpace=T.SRGBColorSpace;if(!(tex.anisotropy>=8&&Number.isFinite(tex.anisotropy))){tex.anisotropy=8;tex.needsUpdate=true;} /* deep-local-105: Infinity anisotropy stayed; a shared 16 is still never lowered */
 state.atlas={texture:tex,shared:daymap.shared,high:qa,width:qa?8192:2048,pending:false,attemptedAt:0};
 if(root.UniverseEarthTiles){try{state.tiles=root.UniverseEarthTiles.mount(T,api,group,origin,tex,d);}catch(e){console.warn('Global tile fallback',e);}}
 // Do not allocate a second 260k-vertex globe behind complete tiled coverage.
 let globe=null;
 if(!state.tiles){
 const seg=720,rings=360,xyz=[],uv=[],idx=[];
 for(let j=0;j<=rings;j++)for(let i=0;i<=seg;i++){
  const lat=Math.PI/2-j/rings*Math.PI,lon=-Math.PI+i/seg*2*Math.PI;
  const p=local(lat,lon,0),ang=Math.acos(Math.max(-1,Math.min(1,dot([Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)],up)))),dist=ang*R;
  // Keep the coarse globe below the measured regional survey near the pad.
  const fade=Math.max(0,Math.min(1,(dist-12000)/80000));const h=sample(d,lat,lon)*fade-100*(1-fade);
  const v=local(lat,lon,h);xyz.push(...v);uv.push(i/seg,1-j/rings);
 }
 for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){let a=j*(seg+1)+i,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 globe=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,roughness:.82,metalness:0,side:T.DoubleSide,fog:false}) /* batch149 sun glint */);globe.position.copy(origin);globe.name='Continuous Earth globe — NASA imagery and coarse surveyed relief';group.add(globe);globe.updateMatrix();globe.matrixAutoUpdate=false; /* static local: origin set once, updates swap material maps only */
 }
 // Existing archived real cloud map, registered to the same geographic UVs as terrain.
 const cloudLoad=await acquireShared('assets/tex/earth_clouds_2k.jpg','continuous-earth-clouds').catch(()=>null);
 const cloudTex=cloudLoad?.tex||null;state.cloudShared=!!cloudLoad?.shared;
 if(cloudTex){cloudTex.colorSpace=T.NoColorSpace;const wantAniso=Math.min(8,root.UniverseRuntime?.quality?.().anisotropy||8);if((cloudTex.anisotropy||1)<wantAniso){cloudTex.anisotropy=wantAniso;cloudTex.needsUpdate=true;}}
 /* Same archived cloud map at both segment counts; detail only. The
  * 360x180 sphere is ~130k always-drawn triangles (its bounding
  * sphere never frustum-culls). Below 25 km the disc/limb is not
  * visible as a silhouette, so a 180x90 sphere carries the identical
  * geographic UVs; the fine sphere returns for orbital views, where
  * limb smoothness matters. Coarse geometry builds lazily, both are
  * retained, and hysteresis prevents band flicker. */
 const cloudGeometry=(cs,cr)=>{
  const cxyz=[],cuv=[],cidx=[];
  for(let j=0;j<=cr;j++)for(let i=0;i<=cs;i++){cxyz.push(...local(Math.PI/2-j/cr*Math.PI,-Math.PI+i/cs*2*Math.PI,6500));cuv.push(i/cs,1-j/cr);}
  for(let j=0;j<cr;j++)for(let i=0;i<cs;i++){const a=j*(cs+1)+i,b=a+cs+1;cidx.push(a,a+1,b,a+1,b+1,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(cxyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(cuv,2));g.setIndex(cidx);g.computeVertexNormals();return g;
 };
 const _cseg=root.UniverseRuntime?.constrained?240:360;const cloudFine=cloudGeometry(_cseg,_cseg/2); /* batch219 */let cloudCoarse=null,cloudIsCoarse=false;
 /* Lit clouds (Lambert, budget-safe): the old unlit near-white shell
 * read as a grey daylight veil over the night side, with black
 * clear-sky gaps — half the owner screenshot. Same real alphaMap;
 * the terminator now applies to clouds as it does to terrain. */
 const clouds=new T.Mesh(cloudFine,new T.MeshLambertMaterial({color:0xf7f8fa,emissive:0x1a2028,alphaMap:cloudTex,transparent:true,opacity:.90, /* batch168 cloud scatter */depthWrite:false,side:T.BackSide,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));(clouds.material.userData??={}).sideFlip=true; /* shell side flip precompiled */clouds.position.copy(origin);clouds.visible=!!cloudTex;clouds.renderOrder=3;clouds.name='Archived Earth cloud coverage, representative 6.5 km layer';group.add(clouds);clouds.updateMatrix();clouds.matrixAutoUpdate=true; /* advected about polar axis in update() */
 const _cloudAxis=new T.Vector3(0,Math.sin(LAT),-Math.cos(LAT)),_cloudC=new T.Vector3(0,-R,0),_cloudQc=new T.Vector3(),_camP=new T.Vector3(); /* deep-local-100 pooled update scratch */
 state.globe=globe;state.clouds=clouds;state.ready=true;state.relief=!!d;
 /* batch136: register assigner only — atlas decode waits for approach/destination, never pad attach */
 const _assigners=(root.__cloudAtlasAssigners??=[]);
 /* deep-local-100: one assigner (retaining its clouds/material)
  * per attach, unbounded across groups/retries. Detail-only
  * registry: cap it, oldest shed first. */
 while(_assigners.length>=64)_assigners.shift();
 /* deep-local-105 audit C: the hires cloud atlas is a cancellable
  * upgrade (the bound 2K map stays), so annotate onCancel only —
  * handler-less it was "protected", displacing cancellable work
  * and overflowing to the 256 hard ceiling before shedding with
  * no settle path. The atlas texture is app-owned (cloudAtlas
  * singleton, also bound on the globe material), NOT a
  * continuous-earth shared ref, so a shed/cancel must release
  * nothing: the old map stays bound and state.cloudShared stays
  * true for the later successful assign to release exactly
  * once. Settled guard: a shed job can never assign afterwards. */
 _assigners.push(tex=>{if(!tex)return;let settled=false;const assign=()=>{if(settled)return;settled=true;const old=clouds.material.alphaMap;clouds.material.alphaMap=tex;clouds.material.needsUpdate=true;if(old&&old!==tex)releaseShared(old,'continuous-earth-clouds',state.cloudShared);state.cloudShared=false;};if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(tex,assign,{onCancel:()=>{settled=true;}});else assign();});
 if(root.UniverseCloudAtlas?.report?.().width>2048)root.UniverseCloudAtlas.prepare().then(tex=>root.__cloudAtlasAssigners.forEach(fn=>fn(tex))).catch(()=>{}); /* deep-local-105: a throwing assigner must not surface as an unhandled rejection */
 try{state.atmosphere=root.UniversePhysicalAtmosphere?.attach(T,group,origin,{fastLookup:!qa,groundOccluded:true})||null;}catch(e){console.warn('Physical atmosphere fallback',e);}
 if(state.atmosphere){state.atmosphere.mesh.layers.set(2);state.atmosphere.mesh.renderOrder=-100;}
 /* deep-local-80: residency names the tiles half of the
  * tiles+destination-relief co-residency (relief geometry is
  * destination-cache owned; see audit in
  * tests/deep-local-80-tiles.test.mjs) so a log can prove how
  * many tile meshes ride beside the relief sphere, and that
  * both sample the one shared DEM through the one sampler. */
 state.residency=()=>({tiled:!!state.tiles,duplicateGlobe:!!state.tiles&&!!state.globe,tileResident:state.tiles?.stats?.resident??0,tileCap:state.tiles?.stats?.cap??null,reliefSampler:root.UniverseRealism?.sampleGlobalDem?'shared-global-dem':'local-fallback',atlas:state.atlas.high?Math.round((state.atlas.width||8192)/1024)+'K':'2K',atlasPending:state.atlas.pending,atmosphere:state.atmosphere?.report?.()||null});
 state.update=(camera,focusDistanceM,simSeconds)=>{
 /* Cloud advection: archived map drifts eastward relative to surface
  * (~1 rev/30 d prevailing flow) about the polar axis through Earth
  * centre (0,-R,0) in tangent frame; pivot-compensated position. */
 if(Number.isFinite(simSeconds)&&clouds.visible){
  const ang=simSeconds*2*Math.PI/(30*86400);state._cloudAng=ang;state._cloudSimSeconds=simSeconds;root.__UniverseCloudAng=ang; /* deep-local-147 far globe inherits */
  clouds.quaternion.setFromAxisAngle(_cloudAxis,ang);
  _cloudQc.copy(_cloudC).applyQuaternion(clouds.quaternion);
  clouds.position.copy(origin).add(_cloudC).sub(_cloudQc);
 }const p=_camP.copy(camera.position).sub(origin);const h=Math.max(0,Math.hypot(p.x,p.y+R,p.z)-R); /* deep-local-100: was clone()+toArray() per frame; altitude() arithmetic inlined exactly */
 /* deep-local-105 audit C: a NaN/Infinity camera height poisoned
  * fog near/far + bg mix with NaN, swapped cloud geometry/side,
  * and (Infinity) spuriously triggered the hires promotion.
  * Fail closed for that frame: return h, mutate nothing else.
  * Every finite-height frame is the identical arithmetic. */
 if(!Number.isFinite(h))return h;
 const mix=1-Math.exp(-h/14500);
 const wantNear=depthNear(h,focusDistanceM);
 if(!(camera.near>0)||Math.abs(Math.log(wantNear/camera.near))>.25){camera.near=wantNear;camera.updateProjectionMatrix();} /* deep-local-105: NaN/0 near never healed (log ratio NaN) */
 const wantCoarse=cloudIsCoarse?h<30000:h<25000;
 if(wantCoarse!==cloudIsCoarse){cloudIsCoarse=wantCoarse;if(wantCoarse&&!cloudCoarse)cloudCoarse=cloudGeometry(180,90);clouds.geometry=wantCoarse?cloudCoarse:cloudFine;}
 /* One shell side only: BackSide from beneath the layer, FrontSide
  * from above it. DoubleSide rasterised the far side of the sphere
  * through the depth-precision gap and bled patches at the limb. */
 const wantSide=h>6500?T.FrontSide:T.BackSide;
 if(clouds.material.side!==wantSide){clouds.material.side=wantSide;clouds.material.needsUpdate=true;}
 /* deep-local-59 one-scene: bg/fog are surf-slot objects even when
  * update runs while dest renders; never mutate dest bg/fog. */
 const _os=root.UniverseOneScene,_slot=_os&&_os.scene===scene?_os.state('surf'):scene,_bg=_slot.background,_fog=_slot.fog;
 if(state.atmosphere){_bg?.setRGB?.(.002,.003,.008);state.atmosphere.update(camera);}else _bg?.setRGB?.(.42*(1-mix)+.003*mix,.65*(1-mix)+.005*mix,.9*(1-mix)+.012*mix);
 if(_fog){_fog.near=1000+h*.5;_fog.far=Math.max(60000+h*20,1.2*Math.sqrt(2*6371000*Math.max(0,h))); /* deep-local-111 horizon not fogged out */const _sa=group.userData.sky?.sunAlt,a=Number.isFinite(_sa)?_sa:30,day=Math.max(0,Math.min(1,(a+6)/16));_fog.color.setRGB(.42*day*(1-mix)+.003,.58*day*(1-mix)+.004,.76*day*(1-mix)+.008);} /* deep-local-105: NaN sunAlt gave NaN fog colour */
 if(L.lunxSky)L.lunxSky.visible=false;state.tiles?.update(camera);
 const a=state.atlas; /* batch183 */
 if(!a.high&&!a.pending&&h>25000&&root.UniverseRuntime?.quality()?.name!=='low'&&Date.now()-a.attemptedAt>30000){
  a.pending=true;a.attemptedAt=Date.now();const tierFile=root.UniverseRuntime?root.UniverseRuntime.hiresTextureFile('earth'):'earth.jpg';acquireShared('assets/tex/hires/'+tierFile,'continuous-earth',root.UniverseRuntime?.BASE_TEX_PRIORITY.hires).then(({tex:hi,shared:hiShared})=>{
   hi.colorSpace=T.SRGBColorSpace;const wantAniso=Math.min(8,root.UniverseRuntime?.quality?.().anisotropy||8);if((hi.anisotropy||1)<wantAniso){hi.anisotropy=wantAniso;hi.needsUpdate=true;}
   /* deep-local-105 audit C: hires promotion is a cancellable
    * upgrade (2K atlas stays bound; 30 s retry), so onCancel
    * only. Handler-less it was "protected" to the 256 hard
    * ceiling, where a shed leaked the acquired continuous-earth
    * ref (shared) or the private texture undisposed, pinned
    * until a later retry happened to bind it. onCancel releases
    * hi exactly once (settled guard; never if already bound).
    * a.pending now clears on assign/cancel/error, not in a
    * finally right after queueing: the old finally let a second
    * promotion acquire+queue the same hi while the first assign
    * was still queued, and the second assign then released the
    * just-bound atlas (old===hi). Success path unchanged. */
   let settled=false;
   const assign=()=>{if(settled)return;settled=true;try{state.tiles?.setAtlas(hi);if(globe){globe.material.map=hi;globe.material.needsUpdate=true;}try{root.UniverseSimulationWorld?.getEarthWrapper().syncAtlas(hi);}catch(e){} /* deep-local-54 cont: destination Earth shares promoted atlas object */
   const old=a.texture,oldShared=a.shared;a.texture=hi;a.shared=hiShared;a.high=true;a.width=Number.isFinite(hi.image?.width)&&hi.image.width>0?hi.image.width:a.width;if(old&&old!==hi)releaseShared(old,'continuous-earth',oldShared);}finally{a.pending=false;}};
   const cancel=()=>{if(settled)return;settled=true;try{if(a.texture!==hi)releaseShared(hi,'continuous-earth',hiShared);}finally{a.pending=false;}};
   try{if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(hi,assign,{onCancel:cancel});else assign();}catch(e){cancel();console.warn('Earth atlas promotion deferred',e);}
  }).catch(e=>{a.pending=false;console.warn('Earth atlas promotion deferred',e);});
 }
 if(camera.far!==40000000){camera.far=40000000;camera.updateProjectionMatrix();}
 return h;};
 state.updateDest=(h,simMs)=>{ /* deep-local-111 same clouds/atlas in destination holder, no surf bg/fog/camera mutation */
  if(!Number.isFinite(h))return h;
  if(clouds.visible&&Number.isFinite(simMs)){
   if(state._destCloudMs0==null){state._destCloudMs0=simMs;state._destCloudAng0=state._cloudAng||0;}
   const ang=state._destCloudAng0+(simMs-state._destCloudMs0)/1000*2*Math.PI/(30*86400);state._cloudAng=ang;root.__UniverseCloudAng=ang;
   clouds.quaternion.setFromAxisAngle(_cloudAxis,ang);
   _cloudQc.copy(_cloudC).applyQuaternion(clouds.quaternion);
   clouds.position.copy(_cloudQc).multiplyScalar(-1); /* deep-local-126 holder: geometry centre C=(0,-R,0), position=-Q*C puts centre at holder origin (Earth centre); old C-Q*C displaced shell by R */
  }
  const wantCoarse=cloudIsCoarse?h<30000:h<25000;
  if(wantCoarse!==cloudIsCoarse){cloudIsCoarse=wantCoarse;if(wantCoarse&&!cloudCoarse)cloudCoarse=cloudGeometry(180,90);clouds.geometry=wantCoarse?cloudCoarse:cloudFine;}
  const wantSide=h>6500?T.FrontSide:T.BackSide;
  if(clouds.material.side!==wantSide){clouds.material.side=wantSide;clouds.material.needsUpdate=true;}
  const a=state.atlas;
  if(!a.high&&!a.pending&&h>25000&&root.UniverseRuntime?.quality()?.name!=='low'&&Date.now()-a.attemptedAt>30000){
   a.pending=true;a.attemptedAt=Date.now();const tierFile=root.UniverseRuntime?root.UniverseRuntime.hiresTextureFile('earth'):'earth.jpg';acquireShared('assets/tex/hires/'+tierFile,'continuous-earth',root.UniverseRuntime?.BASE_TEX_PRIORITY.hires).then(({tex:hi,shared:hiShared})=>{
    hi.colorSpace=T.SRGBColorSpace;const wantAniso=Math.min(8,root.UniverseRuntime?.quality?.().anisotropy||8);if((hi.anisotropy||1)<wantAniso){hi.anisotropy=wantAniso;hi.needsUpdate=true;}
    let settled=false;
    const assign=()=>{if(settled)return;settled=true;try{state.tiles?.setAtlas(hi);if(globe){globe.material.map=hi;globe.material.needsUpdate=true;}try{root.UniverseSimulationWorld?.getEarthWrapper().syncAtlas(hi);}catch(e){}
    const old=a.texture,oldShared=a.shared;a.texture=hi;a.shared=hiShared;a.high=true;a.width=Number.isFinite(hi.image?.width)&&hi.image.width>0?hi.image.width:a.width;if(old&&old!==hi)releaseShared(old,'continuous-earth',oldShared);}finally{a.pending=false;}};
    const cancel=()=>{if(settled)return;settled=true;try{if(a.texture!==hi)releaseShared(hi,'continuous-earth',hiShared);}finally{a.pending=false;}};
    try{if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(hi,assign,{onCancel:cancel});else assign();}catch(e){cancel();}
   }).catch(()=>{a.pending=false;});
  }
  return h;};
 return state;
}
function tangentBasisGlobe(){return {east:[-Math.sin(LON),0,-Math.cos(LON)],up:[Math.cos(LAT)*Math.cos(LON),Math.sin(LAT),-Math.cos(LAT)*Math.sin(LON)],south:[Math.sin(LAT)*Math.cos(LON),-Math.cos(LAT),-Math.sin(LAT)*Math.sin(LON)]};} /* deep-local-111 holder basis geo->globe-local */
/* deep-local-112 Earth holder ownership helpers. The 111 holder
 * borrowed tiles/clouds/atmosphere into the destination root, but
 * the depth-partition pass then (a) overwrote the holder group
 * visibility in its top-level loop, so the atmosphere pass never
 * drew, and (b) left the nested surf/clouds/atmosphere visibility
 * at whatever the last partition mode set, so a following
 * single-scene frame could show no Earth at all. Borrow also
 * restored only pos/quat/vis/layers/renderOrder — scale (the
 * atmosphere update rescales its mesh), matrixAutoUpdate and
 * frustumCulled leaked back into the launch scene. These helpers
 * are the single owner for holder kid state: borrow saves/restores
 * exactly, partition selection is applied AFTER the top-level loop
 * and nested visibility is snapshotted/restored around the pass. */
function holderKids(cont){
 if(!cont)return [];
 const kids=[cont.tiles?.parent||cont.globe,cont.clouds,cont.atmosphere?.mesh].filter(Boolean);
 return kids.filter((o,i)=>kids.indexOf(o)===i);
}
const _vecArr=v=>v?(typeof v.toArray==='function'?v.toArray():[v.x,v.y,v.z,...(v.w!==undefined?[v.w]:[])]):null;
const _vecSet=(v,a)=>{if(!v||!a)return;if(typeof v.fromArray==='function')v.fromArray(a);else{v.x=a[0];v.y=a[1];v.z=a[2];if(a.length>3)v.w=a[3];}};
function saveHolderState(kids){
 return (kids||[]).map(o=>({o,parent:o.parent||null,pos:_vecArr(o.position),quat:_vecArr(o.quaternion),
  scale:_vecArr(o.scale),vis:o.visible,layers:o.layers?o.layers.mask:undefined,
  renderOrder:o.renderOrder,matrixAutoUpdate:o.matrixAutoUpdate,frustumCulled:o.frustumCulled}));
}
function restoreHolderState(saved,home){
 for(const sv of saved||[]){
  const o=sv.o;if(!o)continue;
  const parent=sv.parent||home||null;
  if(parent&&o.parent!==parent)parent.add(o);
  _vecSet(o.position,sv.pos);_vecSet(o.quaternion,sv.quat);_vecSet(o.scale,sv.scale);
  o.visible=sv.vis;if(o.layers&&sv.layers!==undefined)o.layers.mask=sv.layers;
  o.renderOrder=sv.renderOrder;o.matrixAutoUpdate=sv.matrixAutoUpdate;o.frustumCulled=sv.frustumCulled;
  if(o.updateMatrix)o.updateMatrix();
 }
}
/* Partition modes: 0 distant, 1 atmosphere, 2 foreground,
 * 3 patches, 4 foreground-patches. Holder surface/clouds belong
 * to the distant pass, its atmosphere to the atmosphere pass;
 * foreground/patch passes hide the whole holder. baseVisible is
 * the holder group's pre-partition visibility: a holder hidden
 * before the pass stays hidden in every mode. Clouds without an
 * alphaMap never show (borrow already hides them; mode 0 must not
 * resurrect an untextured shell). */
function selectHolderPartition(holder,mode,baseVisible){
 if(!holder||!holder.active||!holder.group)return false;
 const base=baseVisible===undefined?true:!!baseVisible;
 holder.group.visible=base&&(mode===0||mode===1);
 const c=holder.cont;if(!c)return true;
 const surf=c.tiles?.parent||c.globe;
 if(surf)surf.visible=base&&mode===0;
 if(c.clouds)c.clouds.visible=base&&mode===0&&!!c.clouds.material?.alphaMap;
 if(c.atmosphere?.mesh)c.atmosphere.mesh.visible=base&&mode===1;
 return true;
}
/* Nested visibility snapshot/restore around a partition pass.
 * Reuse arrays are caller-owned scratch (no per-frame allocation);
 * returns the filled [objs,vis] pair. */
function snapshotHolderVisibility(holder,objs,vis){
 objs=objs||[];vis=vis||[];objs.length=0;vis.length=0;
 if(holder&&holder.active)for(const o of holderKids(holder.cont)){objs.push(o);vis.push(o.visible);}
 return [objs,vis];
}
function restoreHolderVisibility(objs,vis){
 if(!objs||!vis)return;
 for(let i=0;i<objs.length;i++)objs[i].visible=vis[i];
}
const api={R,LAT,LON,local,position,altitude,depthNear,sample,attach,returnFrame,oceanCutoutPlanes,tangentBasisGlobe,holderKids,saveHolderState,restoreHolderState,selectHolderPartition,snapshotHolderVisibility,restoreHolderVisibility};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseContinuousEarth=api;
})(typeof window!=='undefined'?window:globalThis);
