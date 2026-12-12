import test from 'node:test';import assert from 'node:assert/strict';import E from '../universe-continuous-earth.js';
test('true-scale altitude and curved downrange',()=>{for(const h of [0,100,100000,400000])for(const d of [0,100,100000,1000000]){let p=E.position(h,d,1,0);assert.ok(Math.abs(E.altitude(p)-h)<1e-7);}assert.ok(E.position(0,100000,1,0)[1]<-700);});
test('LC39A tangent origin',()=>{const p=E.local(28.6084*Math.PI/180,-80.6043*Math.PI/180);assert.ok(Math.hypot(...p)<1e-7);});

test('return coordinates align with the globe and preserve radial elevation and local basis',()=>{
 const E=E,p=[E.R,0,0],f=E.returnFrame(p,0,25);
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
 const E=E,center=[10,20,30],planes=E.oceanCutoutPlanes(center,[[1,0,0],[0,0,1],[0,1,0]]);
 const inside=p=>planes.every(q=>q.normal.reduce((sum,x,i)=>sum+x*p[i],q.constant)<0);
 assert.equal(planes.length,6);assert.equal(inside(center),true);
 assert.equal(inside([57,20,30]),false);assert.equal(inside([10,-81,30]),false);
 assert.equal(inside([10,20,-17]),false);assert.equal(inside([10,20-2*E.R,30]),false);
});
