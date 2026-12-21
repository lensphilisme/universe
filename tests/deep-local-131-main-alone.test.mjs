import test from 'node:test';import assert from 'node:assert/strict';
await import('../universe-physics.js');await import('../universe-guidance.js');const G=globalThis.UniversePhysics;
test('131 mains deploy after drogue destroyed, then overload destroys',()=>{
 const s={propulsion:{spacecraft:'crew-dragon',fuelKg:0}};G.beginEarthReturn(s,1,'leo');const r=s.returnVehicle;r.massKg=9500;r.drogueDestroyed=true;r.mainRequested=true;
 const air={id:'earth',speed:107,q:7070,h:1800,up:[0,1,0],relative:[0,-107,0]};
 let out=G.returnAerodynamics(s,air,.5);assert.equal(out.phase,'main');
 out=G.returnAerodynamics(s,air,.5);assert.equal(r.mainDestroyed,true);assert.equal(out.phase,'capsule');
});
