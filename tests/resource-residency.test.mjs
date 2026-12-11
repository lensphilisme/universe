import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../universe-runtime.js';
test('active emitters remain allocated regardless of distance',()=>assert.equal(R.volumeResidency({active:true,distance:10000,idle:60}),'active'));
test('nearby visible residual smoke is retained',()=>assert.equal(R.volumeResidency({visible:true,distance:100,idle:120}),'retain'));
test('idle far or empty domains release only after grace period',()=>{assert.equal(R.volumeResidency({visible:true,distance:3000,idle:4}),'retain');assert.equal(R.volumeResidency({visible:true,distance:3000,idle:5}),'release');assert.equal(R.volumeResidency({visible:false,distance:100,idle:30}),'release');});
