import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
test('full thrust drives straight per-engine plumes, never a widening merged column',()=>{
 // Owner direction 2026-12-12: fire from exactly the 9 engines,
 // second stage single straight plume, no huge widening column.
 const p=flame.denseExhaustProfile(1,9,0);
 assert.equal(p.engineLengthM,58);assert.ok(Math.abs(p.engineWidthM-2.2)<1e-9);
 assert.equal(p.nozzleLengthM,p.engineLengthM);assert.equal(p.nozzleWidthM,p.engineWidthM);
 assert.ok(p.density>2.5);
 // Straight: width is a small fraction of length at every throttle.
 for(const t of [.3,.55,.8,1]){const q=flame.denseExhaustProfile(t,9,0);assert.ok(q.engineWidthM/q.engineLengthM<.05,t+' straight');}
 const low=flame.denseExhaustProfile(.5,9,0),one=flame.denseExhaustProfile(1,1,0);
 assert.ok(low.density<p.density&&low.widthM<p.widthM&&low.lengthM<p.lengthM);
 // Engine count changes how many plumes burn, not one plume's size:
 // the 1-engine landing plume is the same straight Merlin plume.
 assert.equal(one.engineLengthM,p.engineLengthM);assert.equal(one.engineWidthM,p.engineWidthM);
 assert.equal(flame.denseExhaustProfile(0,9,0).density,0);
 // Plume expands only as the air thins, and lengthens with altitude.
 assert.ok(flame.denseExhaustProfile(1,9,50000).widthM>p.widthM);
 assert.ok(flame.denseExhaustProfile(1,9,50000).lengthM>p.lengthM);
});
test('engine plume gas has bounded emission absorption and 4.7 m Mach diamonds',()=>{
 const p=flame.flameProfile({engines:9,throttle:1,altitudeM:0});
 assert.ok(p.glowScaleM<=3.8);assert.ok(p.glowOpacity<.15);
 assert.match(flame.volumeFragmentShader,/trans\*=1\.0-opacity/);assert.match(flame.volumeFragmentShader,/i<28/);
 // Mach-diamond knots at the pressure-ratio shock-cell spacing
 // (4.7 m measured Merlin sea level; polish29 uniform, was the
 // hardcoded 2*PI/4.7 = 1.337 rad/m at every altitude).
 assert.match(flame.volumeFragmentShader,/uShockStrength\*pow\(0\.5\+0\.5\*sin\(distanceM\*6\.2831853\/max\(uShockSpacingM/);
 // No merged-column near-mix branch remains.
 assert.doesNotMatch(flame.volumeFragmentShader,/nearMix/);
});
test('volume steps adapt to projected plume size, full tier close up',()=>{
 const a=flame.adaptVolumeSteps;
 // Close-up: identical to the governor tier for every tier.
 for(const [main,nozzle] of [[12,7],[18,10],[28,14]]){
  assert.equal(a(400,main,false,null).steps,main);
  assert.equal(a(1200,main,false,null).steps,main);
  assert.equal(a(400,nozzle,true,null).steps,nozzle);
 }
 // Far: minimum steps, nozzle jets suppressed (main column covers root).
 assert.equal(a(60,28,false,null).steps,6);
 assert.equal(a(20,28,false,null).steps,6);
 assert.equal(a(60,14,true,null).steps,4);
 assert.equal(a(60,14,true,null).nozzleVisible,false);
 assert.equal(a(200,14,true,null).nozzleVisible,true);
 // Monotonic in projected size, never above tier or below minimum.
 let prev=0;for(const px of [10,40,60,90,130,170,250,400,900]){const s=a(px,28,false,null).steps;assert.ok(s>=prev&&s>=6&&s<=28,px+'px -> '+s);prev=s;}
 // Chase-distance plume (~170 px): materially fewer steps than high tier.
 const chase=a(170,28,false,null);assert.ok(chase.steps<28&&chase.steps>6,'chase steps '+chase.steps);
 // Invalid projection fails closed to full tier with jets visible.
 for(const bad of [null,undefined,NaN,0,-5,Infinity]){const r=a(bad,28,true,null);assert.equal(r.steps,28);assert.equal(r.nozzleVisible,true);}
});
test('volume step smoothing and nozzle hysteresis avoid popping',()=>{
 const a=flame.adaptVolumeSteps;
 // Nozzle hysteresis: hide below 80, stay hidden until above 105.
 let s=a(70,14,true,null);assert.equal(s.nozzleVisible,false);
 s=a(95,14,true,s);assert.equal(s.nozzleVisible,false,'95 px inside band stays hidden');
 for(let i=0;i<20;i++)s=a(120,14,true,s);
 assert.equal(s.nozzleVisible,true,'sustained 120 px re-shows jets');
 s=a(90,14,true,s);assert.equal(s.nozzleVisible,true,'90 px inside band stays visible');
 // Smoothing: a one-frame distance spike barely moves the budget,
 // while sustained approach restores full steps quickly.
 let b=a(500,28,false,null);assert.equal(b.steps,28);
 b=a(50,28,false,b);assert.ok(b.steps>20,'single far frame does not collapse steps: '+b.steps);
 let c=a(50,28,false,null);assert.equal(c.steps,6);
 for(let i=0;i<6;i++)c=a(600,28,false,c);
 assert.equal(c.steps,28,'sustained close-up restores full tier');
});
test('projected plume height uses live length, camera distance and viewport',()=>{
 const mesh={matrixWorld:{elements:[1,0,0,0,0,70,0,0,0,0,1,0,0,0,0,1]},
  material:{uniforms:{uLength:{value:70}}},parent:{userData:{}}};
 const cam={fov:60,userData:{renderViewportHeight:844}};
 const px=flame.projectedPlumePx(mesh,cam,null,{x:0,y:0,z:300});
 // focal=844/(2*tan30)=731; 70*731/(300-35)=193 px.
 assert.ok(Math.abs(px-193)<2,'projected '+px);
 // A nozzle jet (8 m own length) projects the whole plume column.
 const jet={matrixWorld:{elements:[1,0,0,0,0,8,0,0,0,0,1,0,0,0,0,1]},
  material:{uniforms:{uLength:{value:8}}},
  parent:{userData:{liveVolumeDimensions:{proxyLengthM:70}}}};
 assert.ok(Math.abs(flame.projectedPlumePx(jet,cam,null,{x:0,y:0,z:300})-px)<2);
 // Unusable camera/transform fails closed (null -> full steps).
 assert.equal(flame.projectedPlumePx(mesh,null,null,{x:0,y:0,z:300}),null);
 assert.equal(flame.projectedPlumePx({},cam,null,{x:0,y:0,z:300}),null);
});
