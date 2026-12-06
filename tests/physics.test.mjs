import test from 'node:test';import assert from 'node:assert/strict';import '../universe-physics.js';const P=globalThis.UniversePhysics;
test('Earth and lunar gravity and inverse square',()=>{assert.ok(Math.abs(P.gravity('earth',0)-9.82)<.05);assert.ok(Math.abs(P.gravity('moon',0)-1.625)<.01);assert.ok(Math.abs(P.gravity('earth',6371000)/P.gravity('earth',0)-.25)<1e-9)});
test('vacuum produces no drag or heating',()=>{assert.equal(P.atmosphere('moon',0,8000).heat,0);assert.equal(P.atmosphere('moon',0,8000).drag,0);assert.ok(P.density('earth',100000)<P.density('earth',10000))});
test('flight thrust is bounded and cannot teleport',()=>{const s=P.start([0,0,0],[0,0,0]);P.step(s,1,{p:[1e9,0,0],v:[0,0,0]},[],P.G0,30000);assert.ok(s.load<=1.000001);assert.ok(P.norm(s.p)<6);assert.equal(s.arrived,false);assert.equal(s.elapsed,1)});
test('point gravity points toward attracting mass',()=>{const a=P.field([10,0,0],[{p:[0,0,0],mu:100,radius:1}]);assert.deepEqual(a,[-1,0,0])});
