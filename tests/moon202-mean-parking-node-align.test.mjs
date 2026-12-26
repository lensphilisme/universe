import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('moon202 mean-elements parking: no osculating-perigee ratchet', () => {
  const mu = P.bodies.earth[1], R = P.bodies.earth[0];
  const inc = 28.608 * Math.PI / 180;
  const rp = R + 180000, ra = R + 203000, a = (rp + ra) / 2;
  const vApo = Math.sqrt(mu * (2 / ra - 1 / a));
  const s = P.start([ra, 0, 0],
    [0, vApo * Math.cos(inc), vApo * Math.sin(inc)]);
  s.propulsion = { dryKg: 10487, fuelKg: 27500, kitKg: 24938,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'earth', spacecraft: 'crew-dragon',
    shieldId: 'lunar', guidancePhase: null };
  const points = () => [
    { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], radius: R, mu, pole: [0, 0, 1] },
    { id: 'moon', p: [354217000, 0, 0], v: [0, 1050, 0],
      radius: P.bodies.moon[0], mu: P.bodies.moon[1] },
  ];
  let minAltKm = Infinity;
  for (let t = 0; t < 3 * 86400; t += 30) {
    P.step(s, 30, { p: [ra, 0, 0], v: [0, vApo, 0] },
      points(), P.G0, 30000);
    minAltKm = Math.min(minAltKm, (Math.hypot(...s.p) - R) / 1000);
  }
  // Old osculating law burned ~18 m/s/day chasing J2 perigee
  // swing and ratcheted apoapsis; mean law must stay near zero
  // while holding altitude safely above entry.
  assert.ok(s.propulsion.usedDeltaVMps < 10,
    'mean parking dv ' + s.propulsion.usedDeltaVMps);
  assert.ok(minAltKm > 150, 'min alt km ' + minAltKm);
  assert.ok(Number.isFinite(s.propulsion._parkingMeanPeriAltKm),
    'mean perigee reported');
});

test('moon202 align latch/budget/node + recorder null guard wiring', () => {
  const g = read('universe-guidance.js'), app = read('simulation-app.js');
  assert.match(g, /_alignPassBudget/);
  assert.match(g, /r<0\.75\*rApo\)\{prop\._alignChecked=false/);
  assert.doesNotMatch(g, /r<8e7\|\|_rOff>0\.05\)\{prop\._alignChecked=false/);
  assert.match(g, /node-crossing align/);
  assert.match(g, /_nodeAlignPlannedDv/);
  // Recorder: null guard + canonical fallback, never m[0] unchecked.
  assert.match(app, /var canonicalKm=bodyPositionKm\(id,ms\);if\(!canonicalKm\)return null;/); /* recorder null guard, generalised id */
  assert.match(app, /return canonicalKm\.map\(v=>v\*1000\)/);
  // Departure plane-wait must not overwrite guidancePhase.
  assert.match(g, /plane-wait maintenance during Moon departure must not overwrite/);
});
