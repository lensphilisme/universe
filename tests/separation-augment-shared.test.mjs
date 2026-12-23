import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* Separation augment tranche (local only, no stamp bump): one-world
   clusters out of shared cores via the register/augment pattern.
   Caller audit before the move:
   - earth-tiles mount (global quadtree): sole caller
     universe-continuous-earth.js, excluded from Observation.
     localPatch/localImagery stay core (both-worlds surface path).
   - physical-atmosphere attach + optical-depth lookup: callers
     universe-continuous-earth.js and the @world:simulation
     destination-atmosphere block in app.js. profiles stays core
     (both-worlds destination path reads it).
   - lod createController/isHero/textureTier/demTier + applier
     constants: sole caller universe-integration.js, excluded from
     Simulation. bandFor/BAND_* stay core (both-worlds app gates).
   Not tranched: terrain mountTiles/worldHeight/localPhotoSpec
   (internal to both-worlds apply/normals), realism orbitBounds
   (Simulation makeOrbitState path), env shadow chain
   (patchBodyMaterial both worlds), ephemeris pin/release (closure
   over core data, ~0.4 KB), physics controlled/advance* (internal
   to step/coast, guidance already split), earth-tiles shedResident
   (inside mount, moved with it). */
const SPLITS=[
 {core:'universe-earth-tiles.js',aug:'universe-earth-tiles-flight.js',key:'UniverseEarthTiles',
  moved:['mount'],kept:['bounds','tileFor','localPatch','localImagery','tileIndex'],
  world:'simulation'},
 {core:'universe-physical-atmosphere.js',aug:'universe-physical-atmosphere-flight.js',key:'UniversePhysicalAtmosphere',
  moved:['attach','lightOpticalDepth','opticalDepthTable','sampleOpticalDepth'],kept:['profiles'],
  world:'simulation'},
 {core:'universe-lod.js',aug:'universe-lod-observation.js',key:'UniverseLOD',
  moved:['createController','isHero','textureTier','demTier','HERO_IDS','HYSTERESIS_MS'],
  kept:['bandFor','BAND_0_MAX_R','BAND_1_MAX_R','BAND_2_MAX_R'],
  world:'observation'},
];
test('augment: core alone lacks moved exports, augment registers them (vm)',()=>{
 for(const s of SPLITS){
  const ctx={console,setTimeout,clearTimeout};ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(read(s.core),ctx);
  const api=ctx[s.key];assert.ok(api,s.key+' core installs');
  for(const k of s.moved)assert.equal(api[k],undefined,`${s.core} core must not ship ${k}`);
  for(const k of s.kept)assert.notEqual(api[k],undefined,`${s.core} core keeps ${k}`);
  vm.runInContext(read(s.aug),ctx);
  for(const k of s.moved)assert.notEqual(api[k],undefined,`${s.aug} registers ${k}`);
 }
 assert.ok(!read('universe-earth-tiles.js').includes('function mount('));
 assert.ok(read('universe-earth-tiles-flight.js').includes('function mount('));
 assert.ok(!read('universe-physical-atmosphere.js').includes('function attach('));
 assert.ok(read('universe-physical-atmosphere-flight.js').includes('function attach('));
 assert.ok(!read('universe-lod.js').includes('function createController('));
 assert.ok(read('universe-lod-observation.js').includes('function createController('));
});
test('augment: Node require of each core yields full API, golden values',()=>{
 const T=require('../universe-earth-tiles.js');
 assert.equal(typeof T.mount,'function');
 assert.deepEqual(T.bounds(2,1,1),
  {west:-1.5707963267948966,east:0,north:1.1608753909688045,south:0});
 assert.equal(T.warpBudget(10000).admission,6);
 const A=require('../universe-physical-atmosphere.js');
 assert.equal(typeof A.attach,'function');
 assert.deepEqual(A.lightOpticalDepth(6371,A.profiles.earth,0,1),
  [7.885743140922419,1.094510743075017]);
 const table=A.opticalDepthTable(6371,A.profiles.earth,4,3);
 assert.deepEqual(A.sampleOpticalDepth(table,6371,A.profiles.earth,0,1),
  [7.885743141174316,1.094510793685913]); /* Float32 table corner */
 const L=require('../universe-lod.js');
 assert.equal(L.bandFor(30,10),2);assert.equal(L.bandFor(100,10,{hero:true}),3);
 assert.equal(L.textureTier(2),'high');assert.equal(L.demTier(1),'coarse');
 assert.equal(L.isHero('dragon'),true);assert.equal(L.isHero('moon'),false);
 const ctl=L.createController({});
 assert.deepEqual(Object.keys(ctl),
  ['update','state','dispose','bandFor','textureTier','demTier']);
});
test('augment: shell/manifests/generated pages/TOTAL, stamp deep-local-98',()=>{
 const shell=read('tools/shell.html');
 assert.match(shell,/var TOTAL=78,/ /* deep-local-159 spine script */); /* sim-observation retired */
 const order=f=>shell.indexOf('src="'+f);
 for(const s of SPLITS){
  assert.ok(order(s.aug)>order(s.core),s.aug+' after core in shell');
  assert.ok(shell.includes('src="'+s.aug+'?v=2026-12-22-deep-local-183"'),s.aug+' same stamp, no bump');
 }
 const simMan=JSON.parse(read('simulation/manifest.json'));
 const obsMan=JSON.parse(read('observation/manifest.json'));
 const sim=read('simulation.html'),obs=read('observation.html');
 for(const s of SPLITS){
  const keepMan=s.world==='simulation'?simMan:obsMan;
  const dropMan=s.world==='simulation'?obsMan:simMan;
  const keepPage=s.world==='simulation'?sim:obs;
  const dropPage=s.world==='simulation'?obs:sim;
  assert.ok(dropMan.excludeScripts.includes(s.aug),s.aug+' excluded from other world');
  assert.ok(!keepMan.excludeScripts.includes(s.aug),s.aug+' kept in '+s.world);
  assert.ok(!dropPage.includes('src="'+s.aug),'other page drops '+s.aug);
  assert.ok(keepPage.includes('src="'+s.aug),s.world+' page keeps '+s.aug);
  for(const page of [sim,obs])assert.ok(page.includes('src="'+s.core),'both worlds keep core '+s.core);
 }
 assert.match(sim,/var TOTAL=69,/ /* deep-local-159 spine script */); /* shell 71 - 9 sim excludes */
 assert.match(obs,/var TOTAL=35,/); /* shell 70 - 35 obs excludes */
});
test('augment: sole callers are one-world-side (source audit)',()=>{
 const app=read('app.js');
 assert.ok(read('universe-continuous-earth.js').includes('UniverseEarthTiles.mount('));
 assert.ok(!app.includes('EarthTiles.mount('),'app never mounts the quadtree');
 assert.ok(read('universe-continuous-earth.js').includes('UniversePhysicalAtmosphere?.attach('));
 /* the one app attach call sits inside an @world:simulation block */
 const at=app.indexOf('UniversePhysicalAtmosphere.attach(THREE,worldRoot,');
 assert.ok(at>0);
 const before=app.slice(0,at);
 assert.ok(before.lastIndexOf('@world:simulation')>before.lastIndexOf('@world:observation')
  &&before.lastIndexOf('@world:simulation')>before.lastIndexOf('/*@/world*/'),
  'app attach caller is Simulation-marked');
 assert.ok(read('universe-integration.js').includes('L.createController({'));
 assert.ok(!app.includes('createController'),'app never creates the LOD controller');
});
