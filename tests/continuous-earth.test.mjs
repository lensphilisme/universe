import test from 'node:test';import assert from 'node:assert/strict';import E from '../universe-continuous-earth.js';
test('true-scale altitude and curved downrange',()=>{for(const h of [0,100,100000,400000])for(const d of [0,100,100000,1000000]){let p=E.position(h,d,1,0);assert.ok(Math.abs(E.altitude(p)-h)<1e-7);}assert.ok(E.position(0,100000,1,0)[1]<-700);});
test('LC39A tangent origin',()=>{const p=E.local(28.6084*Math.PI/180,-80.6043*Math.PI/180);assert.ok(Math.hypot(...p)<1e-7);});
