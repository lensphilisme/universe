/* Simulation-owned world factory (deep-local-50 Stage C, 52 Stage D).
 * Simulation never constructs observatory controls/catalogue, and never borrows
 * observatory scene/camera/materials: it creates its own scenes,
 * cameras, inert control state and flight bodies here.
 * Observation page excludes this script (observation/manifest.json). */
(function(root){'use strict';
 /* deep-local-98: poisoned factory inputs built a Simulation
  * scene/camera that could never render (NaN background/fog,
  * NaN fov, aspect 0, near<0, far Infinity) instead of the
  * shipped defaults; a huge segment count allocated a sphere
  * without bound. Finite legit values pass through exact. */
 function finPos(v,d){return Number.isFinite(v)&&v>0?v:d;}
 function createScene(THREE,opts){opts=opts||{};var bg=Number.isFinite(opts.background)?opts.background:0x02030a;var s=new THREE.Scene();s.background=new THREE.Color(bg);if(opts.fog!==null)s.fog=new THREE.FogExp2(bg,Number.isFinite(opts.fogDensity)&&opts.fogDensity>=0?opts.fogDensity:0.00004);s.userData.simulationOwned=true;return s;}
 function createCamera(THREE,fov,aspect,near,far){var c=new THREE.PerspectiveCamera(Number.isFinite(fov)&&fov>0&&fov<180?fov:74,finPos(aspect,1),finPos(near,0.05),finPos(far,24000));c.userData.simulationOwned=true;return c;}
 /* Inert control state: drag is owned by launch/destination cameras.
  * No OrbitControls listeners are ever attached in Simulation. */
 function createControls(THREE){return {enabled:false,enableDamping:false,dampingFactor:0.06,minDistance:2.5,maxDistance:12000,target:new THREE.Vector3(),simulationOwned:true,update:function(){return false;},dispose:function(){}};}
 function createBodyMesh(THREE,geometry,material){var m=new THREE.Mesh(geometry,Array.isArray(material)?material.map(function(x){return x&&x.clone?x.clone():x;}):(material&&material.clone?material.clone():material)); /* deep-local-69 array clone elementwise */m.userData.simulationOwned=true;return m;}
 /* Stage D flight body: same real geometry/texture material the
  * caller prepared, owned by Simulation, no catalogue side effects. */
 function createBody(THREE,spec){spec=spec||{};var seg=function(v,d){return Number.isFinite(v)&&v>=3?Math.min(512,Math.floor(v)):d;};var g=new THREE.SphereGeometry(finPos(spec.radius,1),seg(spec.widthSeg,128),seg(spec.heightSeg,96)); /* deep-local-98 */var m=new THREE.Mesh(g,spec.material);m.userData.simulationOwned=true;m.userData.simulationBodyId=spec.id||null;m.name='Simulation body '+(spec.id||'');return m;}
 function createSun(THREE,spec){spec=spec||{};var m=createBody(THREE,{radius:spec.radius||6,widthSeg:48,heightSeg:48,material:spec.material,id:'sun'});return m;}
 /* One-Earth mesh adoption (deep-local-53): catalogue Earth mesh is
 * orphaned in Simulation, so destination/return adopt that exact
 * mesh object; ground/tiles/clouds stay near-field LOD
 * layers sharing one atlas. Wrapper identity (deep-local-52 Stage E):
  * surface, continuous launch globe and destination globe are views
  * of ONE wrapper object. Identity is object identity, not a tag:
  * every bind returns the same singleton and stamps userData.earthWrapper. */
 /* deep-local-82 destination adopt pattern: the one-Earth wrapper
  * generalized to the other Simulation flight bodies (Moon/Mars/
  * Jupiter catalogue meshes are likewise orphaned in Simulation).
  * One wrapper per body id, first adopt wins, base geometry/material
  * captured once and never recaptured from relief/detail swaps;
  * identity is object identity. Earth keeps its atlas/continuous
  * fields and earthMesh alias; other bodies simply never bind them. */
 /* deep-local-97: null-prototype registry — getBodyWrapper(
  * '__proto__') returned Object.prototype itself as the wrapper
  * and getBodyWrapper('constructor') the Object constructor. */
 var bodyWrappers=Object.create(null);
 function createBodyWrapper(id){return {id:id,simulationOwned:true,surface:null,continuous:null,destination:null,atlasTexture:null,bodyMesh:null,earthMesh:null,baseGeometry:null,baseMaterial:null,layers:{},adopt:function(mesh){if(mesh&&!this.bodyMesh){this.bodyMesh=mesh;if(id==='earth')this.earthMesh=mesh;this.baseGeometry=mesh.geometry||null;this.baseMaterial=mesh.material||null;}if(this.bodyMesh&&this.bodyMesh.userData){this.bodyMesh.userData.bodyWrapper=this;this.bodyMesh.userData.adoptedBody=id;if(id==='earth'){this.bodyMesh.userData.earthWrapper=this;this.bodyMesh.userData.adoptedEarth=true;}}return this.bodyMesh;},bind:function(kind,obj){
   /* deep-local-97: only the three real slots may bind — any
    * other kind overwrote methods (bind('adopt',x)) or, for
    * '__proto__', the wrapper's prototype. */
   if(kind!=='surface'&&kind!=='continuous'&&kind!=='destination')return this;
   if(obj)this[kind]=obj; /* deep-local-54 cont: null bind never erases a live binding */if(obj&&obj.userData){obj.userData.bodyWrapper=this;if(id==='earth')obj.userData.earthWrapper=this;}if(obj&&obj.mesh&&obj.mesh.userData){obj.mesh.userData.bodyWrapper=this;if(id==='earth')obj.mesh.userData.earthWrapper=this;}return this;},syncAtlas:function(tex){if(tex)this.atlasTexture=tex;var m=this.baseMaterial;if(tex&&m&&!Array.isArray(m)&&m.map!==tex){m.map=tex;m.needsUpdate=true;}return this.atlasTexture;},restoreBase:function(){var m=this.bodyMesh;if(m){if(this.baseGeometry&&m.geometry!==this.baseGeometry)m.geometry=this.baseGeometry;if(this.baseMaterial&&m.material!==this.baseMaterial)m.material=this.baseMaterial;}return m;},identity:function(){var d=this.destination;return {id:this.id,surface:!!this.surface,continuous:!!this.continuous,destination:!!d,sameWrapper:true,adopted:!!this.bodyMesh,sameMesh:!!(this.bodyMesh&&d&&d.mesh===this.bodyMesh),sameGeometry:!!(this.baseGeometry&&d&&d.baseGeometry===this.baseGeometry),sameMaterial:!!(this.baseMaterial&&d&&d.baseMaterial===this.baseMaterial),sameAtlas:!!(this.atlasTexture&&this.baseMaterial&&!Array.isArray(this.baseMaterial)&&this.baseMaterial.map===this.atlasTexture)};}};}
 var bodyWrapperCount=0;
 function getBodyWrapper(id){id=typeof id==='string'&&id?id.slice(0,64):'unknown';if(!bodyWrappers[id]){if(bodyWrapperCount>=256)return createBodyWrapper(id); /* deep-local-98: distinct ids retained wrappers without bound; past cap, unretained */bodyWrappers[id]=createBodyWrapper(id);bodyWrapperCount++;}return bodyWrappers[id];}
 function getEarthWrapper(){return getBodyWrapper('earth');}
 /* Unit frames (deep-local-80 audit + next safe unification step).
  * AUDIT of the two frames as shipped at deep-local-79:
  *  - surf: surfRoot identity scale, children authored in metres in a
  *    tangent frame, camera free in metres (near 0.3 m, far 12000 m,
  *    fog in metres, sky meshes camera-anchored in metres).
  *  - dest: destRoot scale unit/1000 (unit=100/rangeKm), children
  *    authored in LOCAL metres since deep-local-63 Step B (body scale
  *    ratio*1000, terrain/photo patches scale 1, capsule/lander group
  *    scale 1, sun at 90/200 local m, atmosphere in local m), so world
  *    units are eye-relative (100 world units = rangeKm, camera near
  *    origin; chase offsets/near written metres*unit/1000, far and
  *    clearance-near written km*unit). Stars are the one counter-
  *    scaled child (1000/unit, catalogue units preserved in world).
  *    The near-field partition pass toggles destRoot 1<->unit/1000 and
  *    rescales camera/shadow by 1000/unit (metre world) and back.
  *  So local authoring is ALREADY unified in metres; what remained
  *  un-unified was the writer contract: every root/star scale write
  *  re-derived unit/1000 or 1000/unit inline, publish() accepted any
  *  unit/rangeKm (NaN/0/mismatched poisoned every conversion), and
  *  nothing checked the live root scale against the published unit.
  * This contract is now the single writer for root/star scales and
  * the single conversion authority in Simulation. Formulas are the
  * exact shipped arithmetic (bit-identical scales), camera pose/near/
  * far writers in app.js are untouched, and an invalid publish keeps
  * the last good unit instead of writing a NaN/zero root scale.
  * Honest limit: world units still differ (surf metres vs dest
  * eye-relative) and origins still differ (tangent vs eye); merging
  * those needs camera near/far, fog, sky anchoring, shadow bounds
  * and atmosphere uniforms to move together with capture-diff proof.
  * Observation excludes this script, so app.js keeps an API-identical
  * fallback contract there (same formulas, second implementation). */
 function createFrameContract(){
  var live={unit:null,rangeKm:null},rejects=0;
  function valid(unit,rangeKm){return Number.isFinite(unit)&&unit>0&&Number.isFinite(rangeKm)&&rangeKm>0&&Math.abs(unit*rangeKm-100)<=1e-7;}
  function driftPpm(actual,expected){return (Number.isFinite(actual)&&expected)?(actual/expected-1)*1e6:null;}
  var api={
   publish:function(unit,rangeKm){if(!valid(unit,rangeKm)){rejects++;return false;}live.unit=unit;live.rangeKm=rangeKm;return true;},
   get unit(){return live.unit;},get rangeKm(){return live.rangeKm;},
   get publishRejects(){return rejects;},
   /* canonical metres <-> dest eye-relative world units */
   /* deep-local-98: an explicit Infinity/NaN/negative unit (or
    * non-finite value) poisoned every conversion; a null vector
    * threw. Invalid explicit unit falls back to the live unit. */
   m2u:function(m,unit){var u=Number.isFinite(unit)&&unit>0?unit:live.unit;return u&&Number.isFinite(m)?m*u/1000:0;},
   u2m:function(u,unit){var un=Number.isFinite(unit)&&unit>0?unit:live.unit;return un&&Number.isFinite(u)?u*1000/un:0;},
   km2u:function(km,unit){var u=Number.isFinite(unit)&&unit>0?unit:live.unit;return u&&Number.isFinite(km)?km*u:0;},
   u2km:function(u,unit){var un=Number.isFinite(unit)&&unit>0?unit:live.unit;return un&&Number.isFinite(u)?u/un:0;},
   vecM2u:function(v,unit){var k=api.m2u(1,unit);var f=function(x){return Number.isFinite(x)?x*k:0;};return [f(v&&v[0]),f(v&&v[1]),f(v&&v[2])];},
   vecU2m:function(v,unit){var k=api.u2m(1,unit);var f=function(x){return Number.isFinite(x)?x*k:0;};return [f(v&&v[0]),f(v&&v[1]),f(v&&v[2])];},
   metresToDestUnits:function(m,unit){return api.m2u(m,unit);},
   destUnitsToMetres:function(u,unit){return api.u2m(u,unit);},
   get metresPerUnit(){return live.unit?1000/live.unit:null;},
   get destRootScale(){return live.unit?live.unit/1000:null;},
   get starCounterScale(){return live.unit?1000/live.unit:null;},
   /* Single root/star writer: dest children stay metre-authored,
    * world becomes eye-relative; stars counter-scaled so catalogue
    * units survive in world. No live unit -> no write (never NaN). */
   applyDestRoot:function(root,stars){if(!live.unit||!root||!root.scale)return null;root.scale.setScalar(live.unit/1000);if(stars&&stars.scale)stars.scale.setScalar(1000/live.unit);return live.unit/1000;},
   /* Partition toggle writer: 'metre' = identity root (near-field
    * pass in true metres), 'eye' = published eye-relative scale. */
   setDestRootMode:function(root,mode){if(!root||!root.scale)return null;if(mode==='metre'){root.scale.setScalar(1);return 1;}if(mode==='eye'&&live.unit){root.scale.setScalar(live.unit/1000);return live.unit/1000;}return null;},
   /* Live-scale audit for recorder/census: meaningful between dest
    * frames (eye scale restored), not inside the metre partition.
    * Drift in ppm survives recorder number rounding at Moon range,
    * where rootScale itself (~2.6e-7) would round to 0. */
   audit:function(activeFrame,actualRootScale,actualStarScale,actualSurfScale){
    var expRoot=api.destRootScale,expStar=api.starCounterScale;
    var rootPpm=driftPpm(actualRootScale,expRoot),starPpm=driftPpm(actualStarScale,expStar);
    var surfPpm=driftPpm(actualSurfScale,1);
    var ok=null;
    if(activeFrame==='dest'&&rootPpm!==null)ok=Math.abs(rootPpm)<=0.001&&(starPpm===null||Math.abs(starPpm)<=0.001);
    else if(activeFrame==='surf'&&surfPpm!==null)ok=Math.abs(surfPpm)<=0.001;
    return {ok:ok,activeFrame:activeFrame||null,unit:live.unit,rangeKm:live.rangeKm,
     expectedRootScale:expRoot,actualRootScale:Number.isFinite(actualRootScale)?actualRootScale:null,
     rootDriftPpm:rootPpm===null?null:Math.round(rootPpm*1000)/1000,
     starDriftPpm:starPpm===null?null:Math.round(starPpm*1000)/1000,
     surfDriftPpm:surfPpm===null?null:Math.round(surfPpm*1000)/1000,
     publishRejects:rejects};},
   describe:function(activeFrame,surfFov,destFov){
    var os=root.UniverseOneScene||null;
    var act=activeFrame||(os?os.active:null);
    return {activeFrame:act,unit:live.unit,rangeKm:live.rangeKm,publishRejects:rejects,
     surf:{root:'surfRoot',units:'m',localUnits:'m',worldUnits:'m',rootScale:1,origin:'tangent',camera:'free',cameraFov:surfFov!=null?surfFov:(os?os.cameraState('surf').fov:null)},
     dest:{root:'destRoot',units:'eye-relative',localUnits:'m',worldUnits:'eye-relative',canonical:'m',metresPerUnit:api.metresPerUnit,destRootScale:api.destRootScale,starCounterScale:api.starCounterScale,origin:'eye',cameraAtOrigin:true,cameraFov:destFov!=null?destFov:(os?os.cameraState('dest').fov:null)}};}
  };
  return api;
 }
 var frames=createFrameContract();
 root.UniverseSimulationWorld={createScene:createScene,createCamera:createCamera,createControls:createControls,createBodyMesh:createBodyMesh,createBody:createBody,createSun:createSun,getEarthWrapper:getEarthWrapper,getBodyWrapper:getBodyWrapper,frames:frames,createFrameContract:createFrameContract};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseSimulationWorld;
})(typeof window!=='undefined'?window:globalThis);
