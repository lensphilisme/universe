import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../universe-components.js';import '../universe-entry-aero.js';
import '../universe-physics.js';import '../universe-guidance.js';
const P=globalThis.UniversePhysics,EA=globalThis.UniverseEntryAero;

/* deep-local-197a: canopy hang/splash. Live route contact is the
 * app clearance solver (ellipsoid+DEM), which can fire while
 * air.h vs the 6371 km reference radius is still ~1.2 km over
 * terrain. Before 197a components only saw contact at air.h<=0,
 * which the stop pin prevented: canopy stayed inflated, HUD froze
 * at descent alt/speed, clock raced. Actual contact must age,
 * collapse the canopy and float the capsule. */

function contactState({water=true}={}){
  const s=P.start([6371000+1200,0,0],[0,0,0]);
  s.propulsion={dryKg:9500,fuelKg:0,ispS:300,thrustN:1600,
    spacecraft:'crew-dragon'};
  P.beginEarthReturn(s,1,'leo');
  const rv=s.returnVehicle;
  rv.phase='main';rv.phaseTime=120;rv.massKg=9500;
  rv.trunkJettisoned=true;
  /* App contact record at terrain clearance 0, air.h still 1.2 km
   * before the app air-truth write; components must honour the
   * actual contact flag, not the reference-radius altitude. */
  rv.surfaceContact=true;rv.waterContact=water;
  rv.contactSpeedMps=7.4;rv.contactLowSpeed=true;
  s.air={id:'earth',h:1200,speed:0,q:0,rho:1.1,heat:0,
    relative:[0,0,0],up:[1,0,0],beta:9500/3400};
  return s;
}

test('197a water contact: canopy collapses and capsule floats',()=>{
  const s=contactState({water:true}),rv=s.returnVehicle;
  for(let i=0;i<30;i++)P.stepComponentAssemblies(s,0.5); /* 15 s */
  assert.equal(rv.phase,'main','phase stays main, canopy collapses not vanishes');
  assert.ok(rv.contactAgeS>=14.9,'contact age advances '+rv.contactAgeS);
  assert.ok(rv.canopyCollapse>0.99,'canopy collapsed '+rv.canopyCollapse);
  assert.equal(rv.floating,true,'capsule floats after splashdown');
  assert.ok(rv.canopy&&rv.canopy.canopyScale<0.02,
    'canopy visual scale collapsed '+(rv.canopy&&rv.canopy.canopyScale));
  assert.ok(rv.canopy.lineSlack>0.99,'lines slack '+rv.canopy.lineSlack);
});

test('197a land contact: canopy collapses, no float claim',()=>{
  const s=contactState({water:false}),rv=s.returnVehicle;
  for(let i=0;i<30;i++)P.stepComponentAssemblies(s,0.5);
  assert.ok(rv.canopyCollapse>0.99,'canopy collapsed '+rv.canopyCollapse);
  assert.equal(rv.floating,false,'land contact does not float');
});

test('197a canopy contact scale is smooth, no q=0 snap',()=>{
  const at0=EA.canopyState({phase:'main',phaseTimeS:120,qPa:0,
    contact:true,contactAgeS:0,canopyCollapse:0});
  assert.ok(at0.canopyScale>0.95,
    'contact instant keeps canopy, collapse law owns deflation: '+at0.canopyScale);
  const at10=EA.canopyState({phase:'main',phaseTimeS:130,qPa:0,
    contact:true,contactAgeS:10,
    canopyCollapse:1-Math.exp(-9/2.5),floating:true});
  assert.ok(at10.canopyScale<0.05,'collapsed by 10 s: '+at10.canopyScale);
  assert.equal(at10.floating,true);
});

test('197a app wires actual contact into stop ageing',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  assert.match(app,/_rv\.surfaceContact=true/);
  assert.match(app,/_rv\.waterContact=!!\(low&&f\.to==='earth'&&c\.terrainM===0\)/);
  assert.match(app,/state\.returnVehicle\?\.surfaceContact&&used>0&&P\.stepComponentAssemblies/);
  const lunx=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
  assert.match(lunx,/surfaceContact:!!r\.surfaceContact/);
  assert.match(lunx,/contactSpeedMps\?\?returnSnap\.speedRel/);
});

test('197a destination frame: root offset applied once, eye shifted at render',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  const cont=readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
  /* Earth group local = absolute centre; uCentre world = centre+root. */
  assert.match(cont,/earthGroup\.position\.set\(centreM\[0\],centreM\[1\],centreM\[2\]\)/);
  assert.match(cont,/photoU\.uCentre168\.value\.set\(centreM\[0\]\+ox/);
  /* Camera absolute for pose/recorder, shifted by root only per pass. */
  assert.match(app,/const _renderDest197=\(\)=>\{worldCamera\.position\.add\(worldRoot\.position\);/);
  assert.match(app,/finally\{worldCamera\.position\.sub\(worldRoot\.position\);/);
  const renders=(app.match(/_renderDest197\(\)/g)||[]).length;
  assert.ok(renders>=6,'all destination passes use shifted eye: '+renders);
  /* Frame maths: observer O, Earth centre C, rel=O-C, eye offset e.
   * Dragon local O -> world 0; Earth local C -> world -rel;
   * rendered eye e. Distances are the real 24 m / |rel+e|. */
  const O=[-6.2e9,-9.2e6,-1.47e11],C=[O[0]-4.0e6,O[1]-1.0e6,O[2]-5.0e6];
  const e=[7.7,-15.3,-16.8];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]);
  const root=O.map(v=>-v);
  assert.deepEqual(add(O,root),[0,0,0],'Dragon world at observer origin');
  const earthWorld=add(C,root),rel=sub(O,C);
  assert.deepEqual(earthWorld,rel.map(v=>-v),'Earth world at -rel');
  const dEyeDragon=Math.hypot(...sub(e,[0,0,0]));
  assert.ok(Math.abs(dEyeDragon-24)<0.2,'eye-Dragon 24 m: '+dEyeDragon);
});
