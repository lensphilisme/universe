/* Earth continuous launch renderer. Coordinates are metres in a launch-site
 * tangent frame (east, up, south), with spherical geodesic downrange.
 * Global imagery is NASA Blue Marble. Global relief is a coarse measured
 * Terrarium grid, not a replacement for local surveyed terrain. */
(function(root){'use strict';
const R=6371000,LAT=28.6084*Math.PI/180,LON=-80.6043*Math.PI/180;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const east=[-Math.sin(LON),Math.cos(LON),0],up=[Math.cos(LAT)*Math.cos(LON),Math.cos(LAT)*Math.sin(LON),Math.sin(LAT)],south=[Math.sin(LAT)*Math.cos(LON),Math.sin(LAT)*Math.sin(LON),-Math.cos(LAT)];
function local(lat,lon,h=0){const p=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];return [(R+h)*dot(p,east),(R+h)*dot(p,up)-R,(R+h)*dot(p,south)];}
function position(alt,range,dx,dz){const theta=range/R,r=R+alt;return [r*Math.sin(theta)*dx,r*Math.cos(theta)-R,r*Math.sin(theta)*dz];}
function altitude(p){return Math.hypot(p[0],p[1]+R,p[2])-R;}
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
 const r=Math.hypot(...p);if(!(r>0))return null;
 const spin=7.292115e-5*seconds,c=Math.cos(spin),s=Math.sin(spin);
 function vector(v){return [-s*v[0]+c*v[1],c*v[0]+s*v[1],-v[2]];}
 const u=vector(p).map(x=>x/r),lon=Math.atan2(u[0],u[1]),lat=Math.asin(Math.max(-1,Math.min(1,-u[2])));
 const e=[Math.cos(lon),-Math.sin(lon),0],n=[-Math.sin(lat)*Math.sin(lon),-Math.sin(lat)*Math.cos(lon),-Math.cos(lat)];
 return {position:[u[0]*(r+datum)||0,u[1]*(r+datum)-R,u[2]*(r+datum)||0],up:u,east:e,north:n,vector};
}
// Six outward half-spaces: their negative intersection is a bounded local
// prism, not an infinite hole extending through the far side of Earth.
function oceanCutoutPlanes(center,axes,extent=46,depth=100){
 if(center.length!==3||axes.length!==3||!center.every(Number.isFinite)||!axes.every(a=>a.length===3&&a.every(Number.isFinite))||!(extent>0&&depth>0))return [];
 return axes.flatMap((axis,i)=>[-1,1].map(sign=>{const normal=axis.map(v=>v*sign);return {normal,constant:-dot(normal,center)-(i===2?depth:extent)};}));
}
function sample(d,lat,lon){if(!d)return 0;let x=((lon*180/Math.PI+180)%360+360)%360/360*d.width,y=Math.max(0,Math.min(d.height-1,(90-lat*180/Math.PI)/180*(d.height-1)));const i=Math.floor(x)%d.width,j=Math.min(d.height-2,Math.floor(y)),u=x-Math.floor(x),v=y-j,f=(i,j)=>d.heights[j*d.width+(i%d.width)];return (f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v;}
/* batch99 synthetic cloud volume deleted (batch87) */
async function attach(T,L,group,scene){
 if(L.continuous)return L.continuous;
 const state={ready:false};L.continuous=state;
 const origin=L.padPos.clone();origin.y=group.userData.groundMesh?origin.y-1.7:origin.y;state.origin=origin;
 /* Polish31: share the one earth-global fetch/parse/heights with the
    globe DEM shell and loadGlobalDem instead of a third copy. */
 let d=null;try{d=root.UniverseTerrain?.loadGlobal?await root.UniverseTerrain.loadGlobal('earth'):await (await fetch('assets/terrain/earth-global.json')).json();}catch{d=null;}
 const qa=typeof location!=='undefined'&&/launchqa|altitudeqa|cinematic=1/.test(location.search);
 /* Decode through the bounded texture queue: the initial atlas and
    cloud map are launch-scene essential; the altitude promotion is
    a hires job. Uploads already release under the frame budget. */
 const loadAtlas=(path,prio)=>{const run=()=>new Promise((ok,bad)=>new T.TextureLoader().load(path,ok,undefined,bad));return root.UniverseRuntime?root.UniverseRuntime.queueTexture(run,prio??root.UniverseRuntime.BASE_TEX_PRIORITY.essential):run();};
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
  try{return {tex:await shared.acquire(path,owner,()=>loadAtlas(path,prio)),shared:true};}
  catch(e){return {tex:await loadAtlas(path,prio),shared:false};}
 };
 const releaseShared=(tex,owner,wasShared)=>{if(tex&&wasShared&&shared)shared.release(tex,owner);else if(tex)tex.dispose();};
 const daymap=qa?{tex:await loadAtlas('assets/tex/hires/earth.jpg'),shared:false}:await acquireShared('assets/tex/earth_daymap_2k.jpg','continuous-earth');
 const tex=daymap.tex;tex.colorSpace=T.SRGBColorSpace;if((tex.anisotropy||1)<8){tex.anisotropy=8;tex.needsUpdate=true;}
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
 const _cloudAxis=new T.Vector3(0,Math.sin(LAT),-Math.cos(LAT)),_cloudC=new T.Vector3(0,-R,0),_cloudQc=new T.Vector3();
 state.globe=globe;state.clouds=clouds;state.ready=true;state.relief=!!d;
 /* batch136: register assigner only — atlas decode waits for approach/destination, never pad attach */
 (root.__cloudAtlasAssigners??=[]).push(tex=>{if(!tex)return;const assign=()=>{const old=clouds.material.alphaMap;clouds.material.alphaMap=tex;clouds.material.needsUpdate=true;if(old&&old!==tex)releaseShared(old,'continuous-earth-clouds',state.cloudShared);state.cloudShared=false;};if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(tex,assign);else assign();});
 if(root.UniverseCloudAtlas?.report?.().width>2048)root.UniverseCloudAtlas.prepare().then(tex=>root.__cloudAtlasAssigners.forEach(fn=>fn(tex)));
 try{state.atmosphere=root.UniversePhysicalAtmosphere?.attach(T,group,origin,{fastLookup:!qa,groundOccluded:true})||null;}catch(e){console.warn('Physical atmosphere fallback',e);}
 if(state.atmosphere){state.atmosphere.mesh.layers.set(2);state.atmosphere.mesh.renderOrder=-100;}
 state.residency=()=>({tiled:!!state.tiles,duplicateGlobe:!!state.tiles&&!!state.globe,atlas:state.atlas.high?Math.round((state.atlas.width||8192)/1024)+'K':'2K',atlasPending:state.atlas.pending,atmosphere:state.atmosphere?.report?.()||null});
 state.update=(camera,focusDistanceM,simSeconds)=>{
 /* Cloud advection: archived map drifts eastward relative to surface
  * (~1 rev/30 d prevailing flow) about the polar axis through Earth
  * centre (0,-R,0) in tangent frame; pivot-compensated position. */
 if(Number.isFinite(simSeconds)&&clouds.visible){
  const ang=simSeconds*2*Math.PI/(30*86400);
  clouds.quaternion.setFromAxisAngle(_cloudAxis,ang);
  _cloudQc.copy(_cloudC).applyQuaternion(clouds.quaternion);
  clouds.position.copy(origin).add(_cloudC).sub(_cloudQc);
 }const p=camera.position.clone().sub(origin);const h=Math.max(0,altitude(p.toArray()));const mix=1-Math.exp(-h/14500);
 const wantNear=depthNear(h,focusDistanceM);
 if(camera.near&&Math.abs(Math.log(wantNear/camera.near))>.25){camera.near=wantNear;camera.updateProjectionMatrix();}
 const wantCoarse=cloudIsCoarse?h<30000:h<25000;
 if(wantCoarse!==cloudIsCoarse){cloudIsCoarse=wantCoarse;if(wantCoarse&&!cloudCoarse)cloudCoarse=cloudGeometry(180,90);clouds.geometry=wantCoarse?cloudCoarse:cloudFine;}
 /* One shell side only: BackSide from beneath the layer, FrontSide
  * from above it. DoubleSide rasterised the far side of the sphere
  * through the depth-precision gap and bled patches at the limb. */
 const wantSide=h>6500?T.FrontSide:T.BackSide;
 if(clouds.material.side!==wantSide){clouds.material.side=wantSide;clouds.material.needsUpdate=true;}
 if(state.atmosphere){scene.background.setRGB(.002,.003,.008);state.atmosphere.update(camera);}else scene.background.setRGB(.42*(1-mix)+.003*mix,.65*(1-mix)+.005*mix,.9*(1-mix)+.012*mix);
 if(scene.fog){scene.fog.near=1000+h*.5;scene.fog.far=60000+h*20;const a=group.userData.sky?.sunAlt??30,day=Math.max(0,Math.min(1,(a+6)/16));scene.fog.color.setRGB(.42*day*(1-mix)+.003,.58*day*(1-mix)+.004,.76*day*(1-mix)+.008);}
 if(L.lunxSky)L.lunxSky.visible=false;state.tiles?.update(camera);
 const a=state.atlas; /* batch183 */
 if(!a.high&&!a.pending&&h>25000&&root.UniverseRuntime?.quality()?.name!=='low'&&Date.now()-a.attemptedAt>30000){
  a.pending=true;a.attemptedAt=Date.now();const tierFile=root.UniverseRuntime?root.UniverseRuntime.hiresTextureFile('earth'):'earth.jpg';acquireShared('assets/tex/hires/'+tierFile,'continuous-earth',root.UniverseRuntime?.BASE_TEX_PRIORITY.hires).then(({tex:hi,shared:hiShared})=>{
   hi.colorSpace=T.SRGBColorSpace;const wantAniso=Math.min(8,root.UniverseRuntime?.quality?.().anisotropy||8);if((hi.anisotropy||1)<wantAniso){hi.anisotropy=wantAniso;hi.needsUpdate=true;}
   const assign=()=>{state.tiles?.setAtlas(hi);if(globe){globe.material.map=hi;globe.material.needsUpdate=true;}
   const old=a.texture,oldShared=a.shared;a.texture=hi;a.shared=hiShared;a.high=true;a.width=hi.image?.width||a.width;releaseShared(old,'continuous-earth',oldShared);};
   if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(hi,assign);else assign();
  }).catch(e=>console.warn('Earth atlas promotion deferred',e)).finally(()=>a.pending=false);
 }
 if(camera.far!==40000000){camera.far=40000000;camera.updateProjectionMatrix();}
 return h;};
 return state;
}
const api={R,local,position,altitude,depthNear,sample,attach,returnFrame,oceanCutoutPlanes};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseContinuousEarth=api;
})(typeof window!=='undefined'?window:globalThis);
