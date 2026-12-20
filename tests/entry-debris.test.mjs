import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-physics.js';
import '../universe-dragon-return.js';

/* Entry/debris pins (owner decaying-orbit report 2026-12-16):
 * an uncommanded decaying orbit showed no burn/heating and the
 * capsule impacted intact at ~1,598 km/h. Entry physics must arm
 * itself, heat/glow/ablate, break up into fragments that inherit
 * velocity and integrate gravity+drag+heating to burn/impact, and
 * destroy the capsule on high-g or high-speed impact. */

const P = globalThis.UniversePhysics, D = globalThis.UniverseDragonReturn;
const R = 6371000, MU = 3.986004418e14;
const earthPt = [{ id: 'earth', p: [0, 0, 0], v: [0, 0, 0], omega: [0, 0, 7.292115e-5], mu: MU, radius: R }];

function flyPhysics(p, v, setup) {
  const s = P.start(p, v);
  s.propulsion = { dryKg: 9500, fuelKg: 0, ispS: 300, thrustN: 1600 };
  if (setup) setup(s);
  let peakGlow = 0;
  for (let i = 0; i < 800000 && P.norm(s.p) - R > 0; i++) {
    const flow = P.atmosphericFlow(s.p, s.v, earthPt);
    P.coast(s, flow && flow.rho > 1e-8 ? .05 : 5, earthPt);
    if (s.returnVehicle) peakGlow = Math.max(peakGlow, s.returnVehicle.glow);
  }
  const rv = s.returnVehicle;
  for (let i = 0; i < 3000 && rv?.debris && !rv.debris.resolved; i++)
    P.advanceDebris(rv.debris, 1, earthPt);
  return { s, rv, peakGlow };
}

test('decaying parking orbit arms entry physics itself: burn, shield, chutes, splash', () => {
  const rp = R + 130000, ra = R + 220000, a = (rp + ra) / 2;
  const v0 = Math.sqrt(MU * (2 / ra - 1 / a));
  const { s, rv, peakGlow } = flyPhysics([ra, 0, 0], [0, v0, 0]);
  assert.ok(rv, 'returnVehicle auto-armed on atmospheric entry');
  assert.equal(rv.autoArmedEntry, true);
  assert.ok(peakGlow > .5, `plasma glow shown, peak ${peakGlow.toFixed(2)}`);
  assert.ok(rv.peakHeatWm2 > 2e5, `real heating, peak ${(rv.peakHeatWm2 / 1e6).toFixed(2)} MW/m2`);
  assert.ok(rv.shieldRemaining > 0 && rv.shieldRemaining < 1,
    `shield ablated but survived decay: ${(rv.shieldRemaining * 100).toFixed(0)}%`);
  assert.equal(rv.failure, null);
  assert.equal(rv.phase, 'main', 'auto chutes deployed');
  assert.ok(s.air.speed < 15, `splashdown air speed ${s.air.speed.toFixed(1)} m/s, not intact 444 m/s impact`);
});

test('ablation threshold: long low-flux graze heats without consuming shield', () => {
  const s = P.beginEarthReturn(P.start([R + 110000, 0, 0], [0, 7800, 0]), 1, 'leo');
  const r = s.returnVehicle;
  for (let i = 0; i < 600; i++) P.returnThermal(r, 5e4, 7600, 1, 1, i);
  assert.equal(r.damage, 0, '50 kW/m2 reradiates; no ablation');
  assert.ok(r.glow > 0, 'but it still glows');
  for (let i = 0; i < 100; i++) P.returnThermal(r, 1e6, 7600, 3, 1, 600 + i);
  assert.ok(r.damage > 0 && r.shieldRemaining < 1, 'entry pulse ablates');
});

test('structural breakup above 28 g even with shield remaining', () => {
  const s = P.beginEarthReturn(P.start([R + 80000, 0, 0], [0, 7000, 0]), 1, 'leo');
  P.returnThermal(s.returnVehicle, 1e5, 7000, 40, .1, 0);
  assert.equal(s.returnVehicle.failure, 'structural-breakup');
  assert.ok(s.returnVehicle.shieldRemaining > .9);
});

test('debris fragments inherit velocity (momentum conserved) and resolve by burn/impact', () => {
  const v = [0, 7300, 0];
  const debris = P.breakupDebris([R + 80000, 0, 0], v, 9500, 0);
  const total = debris.fragments.reduce((m, f) => m + f.massKg, 0);
  assert.ok(Math.abs(total - 9500) < 1, 'fragment masses partition the vehicle');
  for (let k = 0; k < 3; k++) {
    const mean = debris.fragments.reduce((m, f) => m + f.massKg * f.velocityMps[k], 0) / total;
    assert.ok(Math.abs(mean - v[k]) < 1e-6, 'mass-weighted fragment velocity = vehicle velocity');
  }
  assert.ok(debris.fragments.every(f => f.beta > 50 && f.beta < 600),
    'fragment betas below intact-capsule beta');
  let sawGlow = false;
  for (let i = 0; i < 3000 && !debris.resolved; i++) {
    P.advanceDebris(debris, 1, earthPt);
    if (debris.fragments.some(f => f.glow > .1)) sawGlow = true;
  }
  const sum = debris.summary();
  assert.equal(sum.falling, 0, 'no fragment frozen in space');
  assert.equal(sum.burned + sum.impacted, sum.total);
  assert.ok(sawGlow, 'fragments heat/glow while falling');
  for (const f of debris.fragments)
    if (f.phase === 'impact') assert.ok(f.impactSpeedMps < 130,
      `fragment impact ${f.impactSpeedMps.toFixed(0)} m/s at its own terminal velocity`);
});

test('thermal breakup in flight spawns debris; wreck falls at fragment beta', () => {
  const { s, rv } = flyPhysics([R + 130000, 0, 0], [0, 7800, 0],
    st => { P.beginEarthReturn(st, .15, 'leo'); st.returnVehicle.massKg = 9500; });
  assert.equal(rv.failure, 'thermal-breakup');
  assert.ok(rv.debris, 'debris spawned at breakup');
  const sum = rv.debris.summary();
  assert.equal(sum.falling, 0);
  assert.ok(sum.burned > 0 && sum.impacted > 0,
    `small fragments burn, dense pieces impact: ${JSON.stringify(sum)}`);
  assert.ok(s.air.speed < 130, `tracked wreck impact ${s.air.speed.toFixed(0)} m/s, not capsule speed`);
});

test('no-chute capsule impact destroys the vehicle', () => {
  const { s, rv } = flyPhysics([R + 130000, 0, 0], [0, 7800, 0],
    st => { P.beginEarthReturn(st, 1, 'leo'); st.returnVehicle.massKg = 9500; st.returnVehicle.chutesArmed = false; });
  assert.equal(rv.failure, 'impact-destruction');
  assert.equal(rv.destroyed, true);
  assert.ok(rv.impactSpeedMps > 15);
});

function runDragon(opts = {}, init = null, cmd = null) {
  const r = R + 220000;
  const m = D.create(init || { position: [r, 0, 0], velocity: [0, Math.sqrt(MU / r), 0] }, opts);
  let s = m.snapshot(), peakGlow = 0;
  for (let i = 0; i < 60000 && !m.done; i++) {
    if (cmd) cmd(m, s);
    s = m.step(.5); peakGlow = Math.max(peakGlow, s.glow);
  }
  return { s, peakGlow, done: m.done };
}

test('dragon-return nominal entry still splashes intact under mains', () => {
  const { s, peakGlow } = runDragon();
  assert.equal(s.phase, 'sea-level-contact');
  assert.equal(s.destroyed, false);
  assert.equal(s.failure, null);
  assert.ok(s.shieldRemaining > 0 && s.shieldRemaining < 1);
  assert.ok(peakGlow > .5, 'entry burn visible');
  assert.ok(s.contact.speedMps < 15);
});

test('dragon-return fragile shield: breakup debris burns and impacts, capsule destroyed', () => {
  const { s, done } = runDragon({ condition: 'fragile' });
  assert.equal(done, true, 'mission ends only after debris resolves');
  assert.equal(s.failure, 'thermal-breakup');
  assert.equal(s.destroyed, true);
  assert.ok(s.debris, 'debris state exposed on snapshot');
  assert.equal(s.debris.falling, 0, 'no fragment left frozen');
  assert.ok(s.debris.burned > 0 && s.debris.impacted > 0,
    `burned ${s.debris.burned}, impacted ${s.debris.impacted}`);
  assert.ok(s.contact.speedMps < 130,
    `largest fragment impact ${s.contact.speedMps.toFixed(0)} m/s at fragment terminal velocity`);
  for (const f of s.debris.fragments)
    if (f.phase === 'impact') assert.ok(f.impactSpeedMps < 130);
});

test('dragon-return held chutes: high-speed impact destroys capsule', () => {
  const { s } = runDragon({}, null, m => m.controls({ chuteMode: 'hold' }));
  assert.equal(s.phase, 'impact');
  assert.equal(s.destroyed, true);
  assert.equal(s.contact.destroyed, true);
  assert.ok(s.contact.impactG > 100, `impact ${s.contact.impactG.toFixed(0)} g over 1 m crush`);
});

test('dragon-return steep dive: structural breakup with debris', () => {
  const { s } = runDragon({}, { position: [R + 400000, 0, 0], velocity: [-6000, 4500, 0] });
  assert.equal(s.failure, 'structural-breakup');
  assert.ok(s.peakG > 28);
  assert.ok(s.shieldRemaining > .5, 'shield was not the limit');
  assert.equal(s.debris.falling, 0);
  assert.equal(s.destroyed, true);
});

test('app transfer loop: auto-armed decay arms f.deorbit, breakup waits for debris resolved', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.ok(!app.includes('failedAt>=8'), 'no failedAt+8 freeze/stop in transfer loop');
  assert.match(app, /if\(!f\.deorbit&&state\.returnVehicle\?\.autoArmedEntry&&state\.propulsion\?\.guidancePhase!=='return-deorbit'\)\{/,
    'auto-armed entry arms descent bookkeeping (deep-local-41: never overwrites return-deorbit)');
  assert.match(app, /f\.deorbit=\{remaining:0,burned:0\};f\.parking=false;\/\* deep-local-44 keep chosen view \*\/if\(state\.propulsion&&!state\.propulsion\.guidancePhase\?\.startsWith\('return-'\)\)state\.propulsion\.guidancePhase='earth-entry';/,
    'decaying departure retargets to Earth, chosen view kept');
  assert.match(app, /state\.returnVehicle\.debris\?\.resolved\)\{const ds2=/,
    'breakup stop waits for debris resolved');
  assert.match(app, /rvBreak==='structural-breakup'/, 'structural breakup stops too, not only thermal');
  assert.match(app, /f\._wreckRel=P\.sub\(state\.p,contactCenter\)/,
    'wreck pinned at contact while fragments still fall');
});
