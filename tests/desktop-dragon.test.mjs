import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import R from '../universe-runtime.js';

const desktopNav={userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131',deviceMemory:8,hardwareConcurrency:8,maxTouchPoints:0};
const screen={width:1920,height:1080};

test('Intel UHD desktop is weak+constrained; discrete GPU desktop unchanged',()=>{
 const uhd=R.deviceProfile({navigator:desktopNav,screen,devicePixelRatio:.75},16384,'ANGLE (Intel, Intel(R) UHD Graphics Direct3D11)');
 assert.equal(uhd.mobile,false);assert.equal(uhd.weakDesktop,true);assert.equal(uhd.weak,true);assert.equal(uhd.constrained,true);
 const rtx=R.deviceProfile({navigator:desktopNav,screen,devicePixelRatio:1},16384,'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)');
 assert.equal(rtx.weakDesktop,false);assert.equal(rtx.constrained,false);
 const rx=R.deviceProfile({navigator:desktopNav,screen,devicePixelRatio:1},16384,'ANGLE (AMD, AMD Radeon RX 7800 XT)');
 assert.equal(rx.weakDesktop,false);
 assert.equal(R.integratedGPU('Intel(R) Iris(R) Xe Graphics'),true);
});

test('weak desktop governor caps like mobile (launchCap/texture), strong desktop does not',()=>{
 const weak=R.createGovernor({mobile:false,weak:true,weakDesktop:true,constrained:true},null).get();
 const strong=R.createGovernor({mobile:false},null).get();
 assert.ok(weak.launchCap<=1,'weak launchCap '+weak.launchCap);
 assert.ok(weak.textureLimit<=4096,'weak textureLimit '+weak.textureLimit);
 assert.ok(strong.launchCap>weak.launchCap||strong.textureLimit>weak.textureLimit);
});

test('Dragon visibility/tracking pins (owner 2026-12-14)',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.ok(app.includes('L.s2.visible=true;'),'upper stack never distance-hidden');
 assert.ok(!app.includes('distanceTo(surfCamera.position)<=4200'),'old 4.2km hide removed');
 assert.ok(app.includes("['chase','orbit','top','bottom'].includes(view))lcTrackS2=true"),'post-sep chase/orbit follow Dragon');
 assert.ok(app.includes('viewSwitch:window.__lcViewSwitch'),'recorder viewSwitch field');
 const cam=readFileSync(new URL('../universe-launch-cam.js',import.meta.url),'utf8');
 assert.ok(!cam.includes("state.views.dragon.dist=DEFAULTS.dragon.dist"),'deep-local-114 dragon distance preserved on select');
 assert.ok(cam.includes('_liftToSurface(cam.position,centre,_applyRel,CE.R,3)'),'camera never inside globe texture');
 assert.ok(cam.includes('if(st&&st.done)_liftToSurface(target,centre,_applyRel,CE.R,4)'),'crash end-state target on surface');
});

test('constrained plumbing: scene LOD, tiles, restore cap; tile prune parent guard',()=>{
 const lunx=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 assert.ok(lunx.includes('createController(T,{constrained:productionConstrained})'));
 assert.ok(lunx.includes('restoreCap:productionConstrained?32:Infinity'));
 const tiles=(readFileSync(new URL('../universe-earth-tiles.js',import.meta.url),'utf8')+readFileSync(new URL('../universe-earth-tiles-flight.js',import.meta.url),'utf8'));
 assert.ok(tiles.includes('UniverseRuntime?.constrained'),'weak desktop tile caps (level/resident)');
 assert.ok(tiles.includes('n.mesh&&n.mesh.visible'),'prune never holes: parent visible first');
});
