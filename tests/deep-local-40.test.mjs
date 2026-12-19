import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';
const P = globalThis.UniversePhysics;
test('deep-local-40 Heavy Moon-mass inserts, non-east inclinations insert', () => {
  for (const mass of [36500, 37530]) {
    const r = Falcon.runMission({vehicle:'falcon-heavy',dragonMassKg:mass,stage1ReserveKg:30000});
    assert.ok(r.orbit.periapsisAltitude > 150000, `${mass} peri ${r.orbit.periapsisAltitude}`);
    assert.ok(r.orbit.apoapsisAltitude < 230000);
  }
  for (const inc of [51.6, 90, 98]) {
    const r = Falcon.runMission({vehicle:'falcon9',dragonMassKg:12519,stage1ReserveKg:15000,targetInclinationDeg:inc});
    assert.ok(r.orbit.periapsisAltitude > 150000, `inc ${inc} peri ${r.orbit.periapsisAltitude}`);
    assert.ok(r.orbit.apoapsisAltitude < 300000, `inc ${inc} apo ${r.orbit.apoapsisAltitude}`);
  }
});
test('deep-local-40 kepler hyperbolic and negative dt finite', () => {
  const mu = P.bodies.earth[1], vesc = Math.sqrt(2*mu/7000000);
  const v = Math.sqrt(vesc*vesc + 5000*5000);
  for (const dt of [864000, -432000]) {
    const s = P.keplerPropagate([7000000,0,0],[0,v,0],mu,dt);
    assert.ok(Number.isFinite(Math.hypot(...s.p)) && Math.hypot(...s.p) < 1e13);
    assert.ok(!s.keplerFailed);
  }
});
