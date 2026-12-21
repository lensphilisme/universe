import test from 'node:test';import assert from 'node:assert/strict';
await import('../universe-physics.js');await import('../universe-guidance.js');const G=globalThis.UniversePhysics;
test('130 lunar shield mass survives trunk jettison',()=>{
 for(const [shield,mass] of [['leo',9500],['lunar',10030]]){const s={propulsion:{spacecraft:'crew-dragon',fuelKg:1000,dryKg:10487}};G.beginEarthReturn(s,1,shield);s.returnVehicle.massKg=37987;G.jettisonTrunk(s);assert.equal(s.returnVehicle.massKg,mass+1000);}
});
