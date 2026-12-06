import test from 'node:test';import assert from 'node:assert/strict';import G from '../universe-site-grade.js';
const b={minX:-10,maxX:10,minZ:-10,maxZ:10,cap:-1,blend:20};
test('hard grading includes triangle margin and smooth outer transition',()=>{assert.equal(G.height([b],0,0,20,5),-1);assert.equal(G.height([b],15,0,20,5),-1);assert.equal(G.height([b],35,0,20,5),20);assert.ok(G.height([b],25,0,20,5)>-1);});
test('overlapping paved zones take the lower cap',()=>{assert.equal(G.height([b,{...b,cap:-3}],0,0,20,5),-3);});
