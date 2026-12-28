import test from 'node:test';import assert from 'node:assert/strict';import T from '../universe-earth-tiles.js';
test('global tile addresses and boundaries',()=>{let a=T.tileFor(28.6084*Math.PI/180,-80.6043*Math.PI/180,12),b=T.bounds(a.z,a.x,a.y);assert.ok(b.north>=28.6084*Math.PI/180&&b.south<=28.6084*Math.PI/180);assert.ok(b.west<=-80.6043*Math.PI/180&&b.east>=-80.6043*Math.PI/180);assert.equal(T.tileFor(0,Math.PI,2).x,0);assert.equal(T.pixels([128,0,0]),0);});

test('EPSG:3031 projection has correct origin, standard parallel and longitude orientation',()=>{const p=T.antarcticXY(-Math.PI/2,0);assert.ok(Math.hypot(...p)<1e-6);const q=T.antarcticXY(-71*Math.PI/180,0);assert.ok(Math.abs(q[0])<1e-6);assert.ok(q[1]>2000000&&q[1]<2200000);const r=T.antarcticXY(-71*Math.PI/180,Math.PI/2);assert.ok(Math.abs(r[0]-q[1])<1e-6&&Math.abs(r[1])<1e-6);});

test('longitude gaps are correct at the antimeridian',()=>{const d=Math.PI/180;assert.ok(Math.abs(T.longitudeGap(-179*d,170*d,180*d)-d)<1e-10);assert.equal(T.longitudeGap(179*d,170*d,180*d),0);assert.ok(Math.abs(T.longitudeGap(179*d,-180*d,-170*d)-d)<1e-10);});
test('failed elevation keeps independently completed imagery (root243-earth)',async()=>{const image={dispose(){},image:{close(){}}};assert.deepEqual(await T.loadTilePair(()=>Promise.reject(Error('DEM missing')),async()=>image),[null,image]);assert.deepEqual(await T.loadTilePair(async()=>42,async()=>{throw Error('image missing')}),[42,null]);await assert.rejects(T.loadTilePair(()=>Promise.reject(Error('DEM missing')),async()=>null),/DEM missing/);});
test('mobile orbital refinement policy fits residency; desktop unchanged',()=>{
 // Owner black-patch report 2026-12-14 at 193 km: demand must fit the
 // 112-resident / concurrency-1 phone budget instead of patchworking.
 const orbital=T.refinePolicy(true,193000,416);
 assert.equal(orbital.screenH,416);assert.equal(orbital.errorThreshold,12);
 assert.equal(orbital.pruneTicks,40);assert.equal(orbital.disposeBudget,4);
 const low=T.refinePolicy(true,5000,416);
 assert.equal(low.errorThreshold,4); // descent restores fine target
 assert.equal(T.refinePolicy(true,193000,2000).screenH,480); // never refine past displayed pixels
 const desktop=T.refinePolicy(false,193000,768);
 assert.deepEqual(desktop,{screenH:768,errorThreshold:8,pruneTicks:8,disposeBudget:Infinity});
 assert.equal(T.refinePolicy(false,193000,400).screenH,720);
});
