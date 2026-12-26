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

test('rendered glow slews: catch-up burst cannot pop fire on in one frame',()=>{
 /* Solver jumps 130 km -> 76 km between painted frames (target
  * 0 -> ~0.69). One 16 ms frame and one stuck-then-catch-up frame
  * (dt clamped) both stay gradual; ~1.5 s of frames reaches it. */
 assert.ok(EA.glowSlew(0,.69,1/60)<.03);
 assert.ok(EA.glowSlew(0,.69,5)<.15,'long stuck frame clamps dt');
 let g=0;for(let i=0;i<90;i++)g=EA.glowSlew(g,.69,1/60);
 assert.ok(g>.64&&g<.69,`1.5 s in, near target ${g}`);
 for(let i=0;i<90;i++)g=EA.glowSlew(g,.69,1/60);
 assert.ok(Math.abs(g-.69)<.01,`settles ${g}`);
 /* Dies gradually too, never instant off while active. */
 assert.ok(EA.glowSlew(.69,0,1/60)>.65);
 let d=.69;for(let i=0;i<240;i++)d=EA.glowSlew(d,0,1/60);
 assert.ok(d<.01,`below visible threshold ${d}`);
 for(let i=0;i<360;i++)d=EA.glowSlew(d,0,1/60);
 assert.equal(d,0);
 assert.equal(EA.glowSlew(.5,.9,0),.5);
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

test('pose wiring: slew + pitch-over in app, glow slew in return visual, cold cache cannot freeze glow',()=>{
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/function _poseSlewBasis\(group,owner,matrix,bankRad\)/);
 assert.match(app,/_poseSlewBasis\(group,transfer,_poseMatrix\.makeBasis\(_bx,_by,_bz\),st\.returnVehicle\.bankRad\)/);
 assert.match(app,/_poseSlewBasis\(group,transfer\|\|S\.flight\.simOrbit,_poseMatrix\.makeBasis\(_bx,_by,_bz\),0\)/);
 assert.match(app,/shieldForwardBlend\(refF\.altitudeM,nose\.dot\(up\)\*_spd,_spd\)/);
 const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
 assert.match(rv,/glowSlew\(u\.glow\.value,_glowTarget,_dt\)/);
 assert.match(rv,/glowValue:\(\)=>u\.glow\.value/);
 const lm=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 assert.match(lm,/!\(visual\.glowValue\?\.\(\)>\.01\)/);
 assert.match(lm,/!\(returnVisual\.glowValue\?\.\(\)>\.01\)/);
});
