/* deep-local-156 one Earth group.
 * Deleted: earthTileHolder borrow/return/save/restore, holder
 * partition/visibility helpers, destination-globe adoption and
 * the Earth wrapper. One continuous Earth group owns tile
 * surface, far globe, clouds and atmosphere; layer visibility
 * is altitude LOD with hysteresis only. Kept, honestly:
 * roots/slots/pose split (deleted in 157), capsule
 * adoption/residency (158), destination
 * Earth copy only before continuous Earth is ready / in
 * Observation. Headless proof only; owner device flight governs. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=r('app.js'),cont=r('universe-continuous-earth.js');
const Cont=require('../universe-continuous-earth.js');

test('156 holder borrow/adoption symbols absent from source and bundles',()=>{
 const dead=['earthTileHolder','borrowEarthTileHolder','returnEarthTileHolder',
  'driveEarthTileHolder','updateEarthHolderTiles','earthHolderEligible',
  'holderKids','saveHolderState','restoreHolderState','selectHolderPartition',
  'snapshotHolderVisibility','restoreHolderVisibility','setHolderActive',
  'adoptedEarth','earthWrapper','getEarthWrapper','tangentBasisGlobe',
  '_destCloudMs0','simulation-one-earth-mesh'];
 for(const f of ['app.js','universe-continuous-earth.js','universe-earth-tiles-flight.js',
  'universe-simulation-world.js','simulation-app.js','observation-app.js']){
  const src=r(f);
  for(const d of dead)assert.ok(!src.includes(d),f+' still has '+d);
 }
 const W=require('../universe-simulation-world.js');
 assert.equal(W.getEarthWrapper,undefined);
 assert.ok(W.getBodyWrapper('moon'),'Moon/Mars/Jupiter wrapper remains (158 scope)');
 assert.ok(r('universe-build.js').includes("STAMP = '2026-12-22-deep-local-184'"));
});

test('156 app wiring: one group, no destination Earth mesh, LOD only',()=>{
 assert.ok(app.includes('function driveEarthGroup(view)'));
 assert.ok(app.includes("if(id==='earth'&&earthGroupReady())return null;"),
  'destinationObject builds no Earth mesh once the group is ready');
 assert.ok(app.includes("if(destinationMeshes?.get?.('earth'))evictDestination('earth');"),
  'pre-group destination Earth copy evicted, never two Earths');
 assert.ok(app.includes("if(id==='earth'&&earthGroupReady()){"),
  'body loop Earth branch: near/far/target from body geometry, no mesh');
 assert.ok(app.includes('cont.pose(pm,q.multiply(_earthBasisQ),worldRoot.position'),
  'group posed at absolute Earth centre plus root offset');
 assert.ok(app.includes('_ec.pose([_ec.origin.x'),'surface frame tangent inputs to one pose');
 assert.ok(app.includes('selectEarthPartition'),'depth partition selects Earth layers');
 assert.ok(app.includes('snapshotEarthVisibility'),'partition snapshot includes Earth layers');
 assert.ok(app.includes("worldAdd(cont.group,'earth')"),'group under the one root');
 assert.ok(cont.includes('(scene||group).add(earthGroup)'),'group parented to the one root');
 assert.ok(cont.includes("earthGroup.name='Earth (one group: tiles/globe/clouds/atmosphere)'"));
 assert.ok(app.includes("globe:((typeof lcSurf==='function'?lcSurf():null)?.continuous?.group)?'simulation-one-earth-group'"),
  'recorder names the one Earth group');
});

/* ---- mock THREE + module globals for a real attach() ---- */
class Vec{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
 setScalar(s){return this.set(s,s,s);}clone(){return new Vec(this.x,this.y,this.z);}
 copy(v){return this.set(v.x,v.y,v.z);}add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z);}
 sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z);}
 multiplyScalar(s){return this.set(this.x*s,this.y*s,this.z*s);}
 applyQuaternion(){return this;}toArray(){return[this.x,this.y,this.z];}}
class Quat{constructor(){this.x=0;this.y=0;this.z=0;this.w=1;this.ang=0;}
 identity(){this.x=this.y=this.z=0;this.w=1;this.ang=0;return this;}
 copy(q){this.x=q.x;this.y=q.y;this.z=q.z;this.w=q.w;this.ang=q.ang||0;return this;}
 setFromAxisAngle(axis,ang){this.ang=ang;return this;}}
class Obj{constructor(name=''){this.name=name;this.children=[];this.parent=null;this.visible=true;
 this.position=new Vec();this.quaternion=new Quat();this.scale=new Vec(1,1,1);
 this.layers={mask:1,set(n){this.mask=1<<n;}};this.renderOrder=0;this.matrixAutoUpdate=true;this.userData={};}
 add(c){if(c.parent)c.parent.children=c.parent.children.filter(x=>x!==c);c.parent=this;this.children.push(c);return this;}
 updateMatrix(){}}
class Mesh extends Obj{constructor(geo,mat){super();this.geometry=geo;this.material=mat;this.isMesh=true;}}
class Geo{setAttribute(){return this;}setIndex(){return this;}computeVertexNormals(){}}
const THREE={Group:Obj,Mesh,Vector3:Vec,Quaternion:Quat,BufferGeometry:Geo,
 Float32BufferAttribute:class{constructor(a,n){this.array=a;this.itemSize=n;}},
 MeshStandardMaterial:class{constructor(o){Object.assign(this,o);}},
 MeshLambertMaterial:class{constructor(o){Object.assign(this,o);}},
 TextureLoader:class{load(path,ok){ok({image:{width:2048,height:1024},dispose(){}});}},
 SRGBColorSpace:'srgb',NoColorSpace:'none',FrontSide:0,BackSide:1,DoubleSide:2};

async function attachEarth(){
 const gateCalls=[];
 globalThis.UniverseEarthTiles={mount(T,E,group,origin,tex){
  const parent=new Obj('tiles');parent.position.copy(origin);group.add(parent);
  return{parent,stats:{resident:16,cap:112},update(){},setAtlas(t){this.atlas=t;},
   setDrawnInDestination(v){gateCalls.push(v);}};}};
 globalThis.UniversePhysicalAtmosphere={attach(T,group,origin,opts){
  const mesh=new Mesh(new Geo(),{});mesh.position.copy(origin);group.add(mesh);
  return{mesh,occluded:null,setGroundOccluded(v){this.occluded=v;},update(){},report:()=>({})};}};
 globalThis.fetch=()=>Promise.reject(Error('no terrain in test'));
 const scene=new Obj('scene'),surfGroup=new Obj('surf-earth');surfGroup.userData={};
 const L={padPos:new Vec(0,1.7,0)};
 const state=await Cont.attach(THREE,L,surfGroup,scene);
 return{state,scene,surfGroup,L,gateCalls};
}

test('156 one Earth identity across surface/destination poses',async()=>{
 const{state,scene,surfGroup}=await attachEarth();
 assert.equal(state.group.parent,scene,'group parented to the one root');
 assert.equal(surfGroup.children.length,0,'no Earth kids borrowed into surf group');
 const kids=[state.surface,state.globeFar,state.clouds,state.atmosphere.mesh];
 for(const k of kids)assert.equal(k.parent,state.group,'every layer owned by the one group');
 assert.equal(state.group.children.length,kids.length);for(const k of kids)assert.ok(state.group.children.includes(k));
 /* coastline continuity: near surface and far globe share the
  * one atlas object; clouds/atmosphere are single meshes */
 assert.equal(state.globeFar.material.map,state.atlas.texture);
 assert.ok(state.clouds.material.alphaMap,'real cloud map bound');
 const group=state.group,surface=state.surface,clouds=state.clouds,atmo=state.atmosphere.mesh;
 /* pad/climb pose */
 state.pose([state.origin.x,state.origin.y-Cont.R,state.origin.z],new Quat(),[0,0,0],200);state.applyLod(0.2);
 assert.equal(state.group,group);assert.equal(state.surface,surface);
 assert.equal(surface.visible,true);assert.equal(state.globeFar.visible,false);
 assert.equal(atmo.layers.mask,4,'surface atmosphere layer 2');
 assert.equal(state.atmosphere.occluded,true);
 /* orbit/departure pose: same objects, children unmoved */
 const kidPos=kids.map(k=>k.position.toArray());
 state.pose([1.496e11,0,0],new Quat(),new Vec(-1.496e11+6771000,0,0),400000);
 state.applyLod(400);
 assert.equal(state.group,group);assert.equal(state.clouds,clouds);assert.equal(state.atmosphere.mesh,atmo);
 assert.deepEqual(kids.map(k=>k.position.toArray()),kidPos,'kids never reposed/reparented');
 for(const k of kids)assert.equal(k.parent,group);
 assert.equal(atmo.layers.mask,4,'atmosphere layer 2 in every frame (157)');
 assert.equal(state.atmosphere.occluded,false);
 /* return pose */
 state.pose([state.origin.x,state.origin.y-Cont.R,state.origin.z],new Quat(),[0,0,0],100000);state.applyLod(100);
 assert.equal(state.group,group);assert.equal(surface.visible,true);
 assert.equal(state.atmosphere.occluded,true,'occlusion by altitude only');
});

test('156 LOD transitions by altitude with hysteresis, never two Earths',async()=>{
 const{state}=await attachEarth();
 const seq=[[0,true],[200,true],[2499,true],[2500,true],[3000,true],[3199,true],
  [3200,false],[100000,false],[378000,false],[3200,false],[3000,false],[2500,false],[2499,true],[0,true]];
 for(const[alt,near]of seq){
  state.applyLod(alt);
  assert.equal(state.lodNear,near,'alt '+alt);
  assert.equal(state.surface.visible,near,'surface alt '+alt);
  assert.equal(state.globeFar.visible,!near,'far globe alt '+alt);
  assert.ok(!(state.surface.visible&&state.globeFar.visible),'never two Earths alt '+alt);
  assert.equal(state.clouds.visible,true,'clouds continuous alt '+alt);
  assert.equal(state.atmosphere.mesh.visible,true,'atmosphere continuous alt '+alt);
 }
 assert.equal(Cont.lodNearAltitude(NaN,true),true,'non-finite keeps layer');
 assert.equal(Cont.lodNearAltitude(Infinity,false),false);
 /* depth partition: exactly one Earth surface per mode */
 state.applyLod(400);
 for(const[mode,surf,far,cloud,atmo]of[[0,true,false,true,false],[1,false,false,false,true],[2,false,false,false,false],[3,false,false,false,false]]){
  Cont.selectEarthPartition(state,mode,true);
  assert.equal(state.surface.visible,surf,'mode '+mode);
  assert.equal(state.globeFar.visible,far,'mode '+mode);
  assert.equal(state.clouds.visible,cloud,'mode '+mode);
  assert.equal(state.atmosphere.mesh.visible,atmo,'mode '+mode);
 }
 state.applyLod(100000);
 Cont.selectEarthPartition(state,0,true);
 assert.equal(state.surface.visible,false);assert.equal(state.globeFar.visible,true);
 Cont.selectEarthPartition(state,0,false);
 assert.equal(state.group.visible,false,'culled group stays hidden in partition');
});

test('156 cloud angle from the one clock in both frames; shed gate',async()=>{
 const{state,gateCalls}=await attachEarth();
 const simMs=1766296800000;
 state.updateAltitude(400000,simMs);
 const angSurf=state._cloudAng;
 state.pose([0,0,0],new Quat(),new Vec(0,0,0),400000);
 state.updateAltitude(400000,simMs);
 assert.equal(state._cloudAng,angSurf,'same simMs, same cloud angle, no reseeding');
 assert.ok(Math.abs(angSurf-simMs/1000*2*Math.PI/(30*86400))<1e-9);
 /* shed gate only while near tiles drawn in destination */
 gateCalls.length=0;
 state.tilesHeld=false;state.applyLod(400);
 assert.equal(gateCalls.at(-1),false,'surface near: shed allowed (ascent staging)');
 state.tilesHeld=true;state.applyLod(400);
 assert.equal(gateCalls.at(-1),true,'destination near: drawn tiles never shed');
 state.applyLod(100000);
 assert.equal(gateCalls.at(-1),false,'far LOD: tile shed resumes');
});

test('156 stamp everywhere required',()=>{
 for(const f of ['universe-build.js','index.html','simulation.html','observation.html','tools/shell.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-184'),f);
});
