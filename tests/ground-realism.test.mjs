import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sg=require('../universe-site-grade.js');

test('classifier separates material families',()=>{
  assert.equal(sg.classify(220,218,210,1).paved,1);
  assert.ok(sg.classify(70,120,60,1).sparseGrass>0);
  assert.ok(sg.classify(60,80,50,1).scrub>0);
  assert.ok(sg.classify(200,170,130,1).sand>0);
  assert.ok(sg.classify(140,138,132,1).gravel>0);
  assert.equal(sg.classify(70,120,60,0).paved,1);
});
test('clearance weight zero in compound, rises outside',()=>{
  const s={zones:[],clutter:{compound:{minX:-50,maxX:50,minZ:-50,maxZ:50},landing:{minX:60,maxX:100,minZ:120,maxZ:160},roadA:{x:0,z:54},roadB:{x:70,z:120}}};
  assert.equal(sg.clearanceWeight(s,0,0),0);
  assert.ok(sg.clearanceWeight(s,0,54)<.2);
  assert.ok(sg.clearanceWeight(s,-180,-180)>.9);
});
