import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
await import('../universe-physics.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('119 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-151'));
});

test('119 shipBeta: mass/architecture in every phase, never generic 350', () => {
  const kit = { propulsion: { dryKg: 10487, fuelKg: 27500, kitKg: 24938, spacecraft: 'crew-dragon' } };
  assert.ok(Math.abs(P.shipBeta(kit) - 37987 / 20) < 1e-9);
  const bare = { propulsion: { dryKg: 9500, fuelKg: 2562, kitKg: 0, spacecraft: 'crew-dragon' } };
  assert.ok(Math.abs(P.shipBeta(bare) - 12062 / 14) < 1e-9);
  const orion = { propulsion: { dryKg: 15483, fuelKg: 8600, spacecraft: 'orion-esm' } };
  assert.ok(Math.abs(P.shipBeta(orion) - 24083 / 21) < 1e-9);
  // Beta falls as fuel burns (mass leaves), rises with top-up.
  const before = P.shipBeta(kit);
  kit.propulsion.fuelKg -= 10000;
  assert.ok(P.shipBeta(kit) < before);
  assert.ok(P.shipBeta({}) > 600, 'bare capsule beta, not 350');
});

test('119 parking maintenance holds orbit with fuel, dry ship decays', () => {
  const mu = P.bodies.earth[1], R = P.bodies.earth[0], r = R + 200000;
  const vc = Math.sqrt(mu / r);
  const mk = fuelKg => {
    const s = P.start([r, 0, 0], [0, vc, 0]);
    s.propulsion = { dryKg: 9500, fuelKg, kitKg: 0, spacecraft: 'crew-dragon',
      ispS: 300, thrustN: 1600, destinationId: 'earth', guidancePhase: null };
    return s;
  };
  const points = () => [
    { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], radius: R, mu },
    { id: 'moon', p: [384400000, 0, 0], v: [0, 1022, 0], radius: 1737400, mu: P.bodies.moon[1] },
  ];
  const target = { p: [r, 0, 0], v: [0, vc, 0] };
  const alt = s => Math.hypot(...s.p) - R;
  // 2 days at warp-sized steps; step() substeps internally.
  const wet = mk(2562), dry = mk(0);
  for (let t = 0; t < 2 * 86400; t += 60) {
    P.step(wet, 60, target, points(), P.G0, 30000);
    P.step(dry, 60, target, points(), P.G0, 30000);
  }
  assert.equal(wet.propulsion.guidancePhase, 'parking');
  assert.ok(wet.propulsion.fuelKg > 2450, 'deep-local-151 parking coasts, no ratchet burn: ' + wet.propulsion.fuelKg);
  assert.ok(alt(wet) > 170000, 'wet parking held, alt km ' + alt(wet) / 1000);
  assert.ok(alt(dry) < alt(wet) + 5000,
    `dry decays below maintained (dry ${alt(dry) / 1000} km vs wet ${alt(wet) / 1000} km)`);
});

test('119 wiring: aeroBeta + app parking route', () => {
  const g = read('universe-guidance.js'), app = read('app.js');
  assert.match(g, /return aero\?aero\.beta:shipBeta\(s\)/);
  assert.match(g, /parkingMaintenanceCmd\(s,earth\)/);
  assert.match(app, /f\.parking&&state\.propulsion\?\.fuelKg>0/);
});
