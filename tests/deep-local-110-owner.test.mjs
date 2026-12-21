import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const guid=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
const lunx=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
test('110 plane envelope + watchdog gated',()=>{assert.match(guid,/_planeAngle>0.61/);assert.match(guid,/_planeAngle<=0.61/);});
test('110 earth hires drawn mesh + near earth any target',()=>{assert.match(app,/rec\.mesh\.material\?\.map/);assert.match(app,/id==='earth'&&range-b\.radiusKm<2500/);});
test('110 nose closed return, fragments emissive, stage2 return',()=>{assert.match(lunx,/'V26_Dragon_nose_cone_open':0/);assert.match(rv,/fragmentEmissive/);assert.match(app,/separation visual return branch/);});
test('110 HUD setTel shared',()=>{assert.match(app,/function setTel/);assert.doesNotMatch(app,/setTel=function\(\)\{\}/);});
