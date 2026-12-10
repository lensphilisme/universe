import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-realism.js';
import '../universe-physics.js';
import '../universe-observer.js';
const O=globalThis.UniverseObserver,R=globalThis.UniverseRealism,P=globalThis.UniversePhysics;
test('astronomical origin projection preserves metre-scale craft and true planetary separation',()=>{
 const eye=[149597870700,1000000,-32000000],craft=eye.map((x,i)=>x+[3.8,2,-1][i]),planet=eye.map((x,i)=>x+[0,0,-6771000][i]);
 for(const unit of [1,.001,100/6771000,1e-9]){
  const f=O.worldFrame(eye,unit),p=f.project(craft),b=f.project(planet);
  assert.ok(Math.abs(p[0]/unit-3.8)<.0001);
  assert.ok(Math.abs(Math.hypot(...b)/unit-6771000)<1e-7);
  assert.deepEqual(f.unproject(p),craft);
  assert.ok(Math.abs(f.length(6371000)/Math.hypot(...b)-6371/6771)<1e-12);
 }
});
test('same geographic coordinates register on surface DEM and orbital sphere',()=>{
 for(const [lat,lon] of [[0,0],[28.6084,-80.6043],[.674,23.473],[18.4447,77.4508],[-45,179.99],[89,-120]]){
  const v=O.bodyFixedDirection(lat,lon),g=O.geographic(v);
  assert.ok(Math.abs(Math.hypot(...v)-1)<1e-12);
  assert.ok(Math.abs(g.lat-lat)<1e-10);
  assert.ok(Math.abs(g.lon-lon)<1e-10);
 }
});
test('every gravitational body uses a common radius and GM in runtime physics',()=>{
 O.syncPhysics();
 for(const id of Object.keys(R.BODIES)){const b=O.body(id);if(!b.mu)continue;
  assert.equal(P.bodies[id][0],b.meanRadiusM);
  assert.equal(P.bodies[id][1],b.mu);
  assert.ok(Math.abs(P.gravity(id,100000)-O.gravity(id,100000))<1e-12);
 }
});

test('same geodesic registers terrain and global atlas, including antimeridian',()=>{
 const q=R.surfaceGeo('moon',.674,23.473,0,0);
 assert.ok(Math.abs(q.lat-.674)<1e-10);assert.ok(Math.abs(q.lon-23.473)<1e-10);
 assert.ok(Math.abs(q.u-(23.473+180)/360)<1e-12);
 const east=R.surfaceGeo('moon',0,179.999,200,0);
 assert.ok(east.u>1&&east.u<1.001,'UV must remain continuous across longitude seam');
 const north=R.surfaceGeo('mars',0,0,0,-1000);
 assert.ok(north.lat>0&&north.v>.5);
});
