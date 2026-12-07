import test from 'node:test';import assert from 'node:assert/strict';import G from '../universe-site-grade.js';
const b={minX:-10,maxX:10,minZ:-10,maxZ:10,cap:-1,blend:20};
test('hard grading includes triangle margin and smooth outer transition',()=>{assert.equal(G.height([b],0,0,20,5),-1);assert.equal(G.height([b],15,0,20,5),-1);assert.equal(G.height([b],35,0,20,5),20);assert.ok(G.height([b],25,0,20,5)>-1);});
test('overlapping paved zones take the lower cap',()=>{assert.equal(G.height([b,{...b,cap:-3}],0,0,20,5),-3);});

test('road intersection detects fence segments even when their centers are off the road',()=>{const a={x:0,z:0},b={x:20,z:20};assert.equal(G.segmentHits(a,b,{minX:8,maxX:13,minZ:10,maxZ:11},1),true);assert.equal(G.segmentHits(a,b,{minX:0,maxX:2,minZ:15,maxZ:17},1),false);});
test('landing safety envelope uses full object extents',()=>{assert.equal(G.overlaps({minX:0,maxX:10,minZ:0,maxZ:10},{minX:9,maxX:13,minZ:2,maxZ:4}),true);assert.equal(G.overlaps({minX:0,maxX:10,minZ:0,maxZ:10},{minX:14,maxX:15,minZ:2,maxZ:4},2),false);});

test('vegetation exclusion uses extent, fence, graded shoulders and larger tree setbacks',()=>{const state={zones:[b],vegetationMasks:[{minX:40,maxX:41,minZ:-20,maxZ:20}],clutter:{compound:{minX:70,maxX:80,minZ:0,maxZ:10}}};assert.equal(G.vegetationExcluded(state,14.2,0,.5),true);assert.equal(G.vegetationExcluded(state,18,0,.5),false);assert.equal(G.vegetationExcluded(state,18,0,.5,true),true);assert.equal(G.vegetationExcluded(state,44,0,.5),true);assert.equal(G.vegetationExcluded(state,77,8,.5),true);assert.equal(G.vegetationExcluded(state,100,100,.5,true),false);});

test('invalid vegetation footprints are rejected rather than bypassing exclusion',()=>{assert.equal(G.vegetationExcluded({zones:[b]},NaN,0,1),true);assert.equal(G.vegetationExcluded({zones:[b]},20,0,-1),true);});
