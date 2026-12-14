import test from 'node:test';import assert from 'node:assert/strict';import E from '../universe-continuous-earth.js';
test('true-scale altitude and curved downrange',()=>{for(const h of [0,100,100000,400000])for(const d of [0,100,100000,1000000]){let p=E.position(h,d,1,0);assert.ok(Math.abs(E.altitude(p)-h)<1e-7);}assert.ok(E.position(0,100000,1,0)[1]<-700);});
test('LC39A tangent origin',()=>{const p=E.local(28.6084*Math.PI/180,-80.6043*Math.PI/180);assert.ok(Math.hypot(...p)<1e-7);});

test('return coordinates align with the globe and preserve radial elevation and local basis',()=>{
 const p=[E.R,0,0],f=E.returnFrame(p,0,25);
 assert.deepEqual(f.position,[0,25,0]);
 const q=E.returnFrame([0,E.R,0],Math.PI/2/7.292115e-5,25);
 assert.ok(Math.hypot(q.position[0],q.position[1]-25,q.position[2])<1e-6);
 const g=E.returnFrame([E.R*.8,E.R*.5,E.R*.3],123,25);
 const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
 assert.ok(Math.abs(dot(g.up,g.east))<1e-12&&Math.abs(dot(g.up,g.north))<1e-12);
 assert.ok(Math.abs(Math.hypot(...g.north)-1)<1e-12);
 assert.ok(Math.abs(E.altitude(g.position)-(Math.hypot(E.R*.8,E.R*.5,E.R*.3)-E.R+25))<1e-6);
});
test('ocean cutout intersection is bounded on all six sides',()=>{
 const center=[10,20,30],planes=E.oceanCutoutPlanes(center,[[1,0,0],[0,0,1],[0,1,0]]);
 const inside=p=>planes.every(q=>q.normal.reduce((sum,x,i)=>sum+x*p[i],q.constant)<0);
 assert.equal(planes.length,6);assert.equal(inside(center),true);
 assert.equal(inside([57,20,30]),false);assert.equal(inside([10,-81,30]),false);
 assert.equal(inside([10,20,-17]),false);assert.equal(inside([10,20-2*E.R,30]),false);
});

test('local cloud volume uses bounded deterministic geographic cells',()=>{
 const a=E.cloudVolumeCells(.4,-1.4,0,5,-2,36),b=E.cloudVolumeCells(.4,-1.4,0,5,-2,36);
 assert.equal(a.length,36);assert.deepEqual(a,b);
 assert.equal(new Set(a.map(c=>c.id)).size,a.length);
 assert.ok(a.every(c=>Math.abs(E.altitude(c.position)-c.heightM)<1e-6));
 const c=E.cloudVolumeCells(.4,-1.4,30,5,-2,8);
 assert.equal(c.length,8);assert.equal(c[0].id,a[0].id);
 assert.notDeepEqual(c[0].position,a[0].position);
 assert.ok(Math.hypot(...c[0].position.map((v,i)=>v-a[0].position[i]))<200);
 assert.equal(E.cloudVolumeCells(1.5,0,0,0,0).length,0);
});
test('cloud cell budget is bounded across dateline and invalid inputs',()=>{
 assert.equal(E.cloudVolumeCells(0,Math.PI,0,0,0,1000).length,36);
 assert.deepEqual(E.cloudVolumeCells(0,Math.PI,0),E.cloudVolumeCells(0,-Math.PI,0));
 assert.deepEqual(E.cloudVolumeCells(NaN,0,0),[]);
});
test('adaptive near plane keeps cloud/terrain depth separable at orbital altitude',()=>{
 // near=0.3 with far=40,000 km gave ~7 km depth resolution at 193 km,
 // the cloud-layer height: mottled in/out while dragging.
 assert.equal(E.depthNear(0,38),0.3); // pad close-up unchanged
 assert.equal(E.depthNear(193000,undefined),50); // orbital, no focus cap
 assert.ok(Math.abs(E.depthNear(193000,100)-8)<1e-9); // never reaches the vehicle
 assert.ok(Math.abs(E.depthNear(193000,0.5)-0.05)<1e-9); // cabin: centimetres
 const res=(z,near)=>z*z/(near*2**24);
 assert.ok(res(193000,E.depthNear(193000,100))<6500/10); // << cloud height
 assert.ok(res(193000,0.3)>6500); // old value: resolution worse than cloud height
});
