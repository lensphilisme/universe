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
 /* deep-local-82 destination adopt pattern for the Simulation
  * flight bodies Moon/Mars/Jupiter (catalogue meshes orphaned in
  * Simulation). One wrapper per body id, first adopt wins, base
  * geometry/material captured once and never recaptured from
  * relief/detail swaps; identity is object identity.
  * deep-local-156: Earth has no wrapper and is never adopted —
  * the one Earth group owns tiles/globe/clouds/atmosphere. */
 /* deep-local-97: null-prototype registry — getBodyWrapper(
  * '__proto__') returned Object.prototype itself as the wrapper
  * and getBodyWrapper('constructor') the Object constructor. */
 var bodyWrappers=Object.create(null);
 function createBodyWrapper(id){return {id:id,simulationOwned:true,surface:null,continuous:null,destination:null,bodyMesh:null,baseGeometry:null,baseMaterial:null,layers:{},adopt:function(mesh){if(mesh&&!this.bodyMesh){this.bodyMesh=mesh;this.baseGeometry=mesh.geometry||null;this.baseMaterial=mesh.material||null;}if(this.bodyMesh&&this.bodyMesh.userData){this.bodyMesh.userData.bodyWrapper=this;this.bodyMesh.userData.adoptedBody=id;}return this.bodyMesh;},bind:function(kind,obj){
   /* deep-local-97: only the three real slots may bind — any
    * other kind overwrote methods (bind('adopt',x)) or, for
    * '__proto__', the wrapper's prototype. */
   if(kind!=='surface'&&kind!=='continuous'&&kind!=='destination')return this;
   if(obj)this[kind]=obj; /* deep-local-54 cont: null bind never erases a live binding */if(obj&&obj.userData)obj.userData.bodyWrapper=this;if(obj&&obj.mesh&&obj.mesh.userData)obj.mesh.userData.bodyWrapper=this;return this;},restoreBase:function(){var m=this.bodyMesh;if(m){if(this.baseGeometry&&m.geometry!==this.baseGeometry)m.geometry=this.baseGeometry;if(this.baseMaterial&&m.material!==this.baseMaterial)m.material=this.baseMaterial;}return m;},identity:function(){var d=this.destination;return {id:this.id,surface:!!this.surface,continuous:!!this.continuous,destination:!!d,sameWrapper:true,adopted:!!this.bodyMesh,sameMesh:!!(this.bodyMesh&&d&&d.mesh===this.bodyMesh),sameGeometry:!!(this.baseGeometry&&d&&d.baseGeometry===this.baseGeometry),sameMaterial:!!(this.baseMaterial&&d&&d.baseMaterial===this.baseMaterial)};}};}
 var bodyWrapperCount=0;
 function getBodyWrapper(id){id=typeof id==='string'&&id?id.slice(0,64):'unknown';if(!bodyWrappers[id]){if(bodyWrapperCount>=256)return createBodyWrapper(id); /* deep-local-98: distinct ids retained wrappers without bound; past cap, unretained */bodyWrappers[id]=createBodyWrapper(id);bodyWrapperCount++;}return bodyWrappers[id];}
 /* One floating-origin metre frame (155) under one root and one
  * scene state (157). The eye-relative unit contract and the
  * surf/dest root partition are deleted, not shimmed: worldRoot
  * is identity-scale metres, its position is the floating-origin
  * offset (-observerM in destination frames, zero in the pad
  * tangent frame), destination children are absolute
  * heliocentric metres, and the star sky is a fixed metre shell.
  * Depth: dynamic near/far fitted per pass (155 proof numbers in
  * deep-local-155-one-frame-report.md). */
 var metreFrame={units:'m',rootScale:1,starRadiusM:5e11,farFloorM:5.5e11,
  describe:function(){return {units:'m',rootScale:1,starRadiusM:5e11,farFloorM:5.5e11,
   root:'worldRoot',origin:'floating-observer',cameraRelative:'root-offset'};}};
 root.UniverseSimulationWorld={createScene:createScene,createCamera:createCamera,createControls:createControls,createBodyMesh:createBodyMesh,createBody:createBody,createSun:createSun,getBodyWrapper:getBodyWrapper,metreFrame:metreFrame};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseSimulationWorld;
})(typeof window!=='undefined'?window:globalThis);
