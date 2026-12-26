import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-entry-aero.js';
const EA=globalThis.UniverseEntryAero;

/* Owner 201: entry 76 km, 28,616 km/h, peri 60 / apo 2,096 km, SECO
 * false. Capsule stuck, then teleport, fire not gradual, backwards
 * with heat-shield fire on the opposite side. */
test('glow target is gradual in altitude at owner entry speed',()=>{
 const v=28616/3.6;
 const layers=[[130,8e-9],[120,2.2e-8],[110,9.7e-8],[100,5.6e-7],[90,3.416e-6],[80,1.846e-5],[76,3.5e-5],[70,8.28e-5],[60,3.097e-4]];
 const glows=layers.map(([km,rho])=>EA.entryState({densityKgM3:rho,speedMps:v,altitudeM:km*1000,orientation:'shield'}).shockGlow);
 assert.equal(glows[0],0); /* no fire at interface */
 for(let i=1;i<glows.length;i++)assert.ok(glows[i]>=glows[i-1],`monotone ${i}`);
 assert.ok(glows[6]>.6&&glows[6]<.75,`76 km glow ${glows[6]}`); /* owner fire point */
});

test('entry224: no glow slew timeline — plasma is the condition target',()=>{
 /* The wall-clock glowSlew (tau .45/.9 s, dt clamp .1 s) made fire
  * lag physics at warp and slower after a stuck frame. Removed:
  * gradual rise comes from Sutton-Graves flux vs altitude (test
  * above) + entry223 per-painted-frame solver sampling bound. */
 assert.equal(EA.glowSlew,undefined);
 const ea=fs.readFileSync(new URL('../universe-entry-aero.js',import.meta.url),'utf8');
 assert.doesNotMatch(ea,/function glowSlew/);
 const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
 assert.match(rv,/u\.glow\.value=!active\?0:_glowTarget/);
 assert.match(rv,/u\.enthalpy\.value=!active\?0:_enthTarget/);
 assert.doesNotMatch(rv,/glowSlew\(/);
});

test('shield-forward blend completes before interface/glow, never in parking orbit',()=>{
 const v=28616/3.6;
 assert.equal(EA.shieldForwardBlend(450000,-600,v),0);
 assert.ok(EA.shieldForwardBlend(320000,-600,v)>.3);
 assert.equal(EA.shieldForwardBlend(200000,-600,v),1); /* done by 200 km */
 assert.equal(EA.shieldForwardBlend(130000,-400,v),1); /* interface */
 assert.equal(EA.shieldForwardBlend(76000,-200,v),1); /* owner fire point */
 /* Circular parking / departure coast: no pitch-over. */
 assert.equal(EA.shieldForwardBlend(300000,0,7700),0);
 assert.equal(EA.shieldForwardBlend(300000,-50,7700),0);
 assert.equal(EA.shieldForwardBlend(300000,400,7700),0); /* ascending */
 assert.equal(EA.shieldForwardBlend(300000,-600,900),0); /* subsonic: no entry attitude */
 /* Monotone through the descent band. */
 let prev=0;for(let alt=450000;alt>=160000;alt-=10000){
  const b=EA.shieldForwardBlend(alt,-600,v);assert.ok(b>=prev);prev=b;}
 assert.equal(prev,1);
});

test('pose wiring: physics-rate slew + pitch-over in app, condition-direct glow, cold cache cannot freeze glow',()=>{
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/function _poseSlewBasis\(group,owner,matrix,bankRad,simElapsedS\)/);
 assert.match(app,/_poseSlewBasis\(group,transfer,_poseMatrix\.makeBasis\(_bx,_by,_bz\),st\.returnVehicle\.bankRad,st\.elapsed\)/);
 assert.match(app,/_poseSlewBasis\(group,transfer\|\|S\.flight\.simOrbit,_poseMatrix\.makeBasis\(_bx,_by,_bz\),0,transfer\?\.state\?\.elapsed\)/);
 assert.match(app,/shieldForwardBlend\(refF\.altitudeM,nose\.dot\(up\)\*_spd,_spd\)/);
 const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
 assert.match(rv,/u\.glow\.value=!active\?0:_glowTarget/); /* entry223 plasma from conditions, no artificial slew */
 assert.match(rv,/glowValue:\(\)=>u\.glow\.value/);
 const lm=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 assert.match(lm,/!\(visual\.glowValue\?\.\(\)>\.01\)/);
 assert.match(lm,/!\(returnVisual\.glowValue\?\.\(\)>\.01\)/);
});
