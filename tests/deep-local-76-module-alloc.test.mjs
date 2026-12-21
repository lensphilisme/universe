import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Falcon from '../universe-falcon.js';
import '../universe-dragon-return.js';

const D = globalThis.UniverseDragonReturn;
const R = D.R;

/* deep-local-76: hot-path allocation removal in universe-falcon.js and
 * universe-dragon-return.js (per-step/per-frame array/object/closure
 * allocations -> pooled scratch / scalar math). Golden values below were
 * captured from the pre-batch modules; the pooled code must reproduce
 * them bit-identically (deepEqual on doubles, -0 distinguished). */

test('76-alloc golden: Falcon 9 full mission bit-identical', () => {
  const r = Falcon.runMission({});
  assert.equal(r.steps, 5849);
  assert.deepEqual(r.finalState.position,
    [5413149.800178874, 2254964.3990070242, 2952379.0324280034]);
  assert.deepEqual(r.finalState.velocity,
    [-2341.6295653572843, 7320.345299335876, -1277.1428236050042]);
  assert.deepEqual(r.finalState.propellant, {
    stage1Kg: 4079.9424732955804, centreKg: 4079.9424732955804,
    sideKg: 0, sideLeftKg: 0, sideRightKg: 0, sideTotalKg: 0,
    stage2Kg: 754.1612209728719,
    stage1Fraction: 0.010310696167034573,
    stage2Fraction: 0.008138137703386984,
  });
  assert.equal(r.finalState.booster.phase, 'landed');
  assert.deepEqual(r.finalState.booster.position,
    [5588095.484502616, 238482.62775049487, 3050566.487120278]);
  assert.deepEqual(r.events.map((e) => e.type),
    ['liftoff', 'maxq', 'meco', 'sep', 'boostback', 'entryburn',
     'seco', 'landingburn', 'touchdown', 'dragonsep']);
});

test('76-alloc golden: Falcon Heavy cores bit-identical', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy', dragonMassKg: 37530 });
  assert.equal(r.steps, 10223); /* deep-local-153 component physics */
  assert.deepEqual(r.finalState.position,
    [3955442.6398158963, 4501612.466526092, 2163238.2495562364]);
  assert.deepEqual(r.finalState.cores.map((c) => ({
    id: c.id, phase: c.phase, prop: c.propellantKg,
    td: c.touchdownSpeed, miss: c.missDistanceM,
  })), [
    { id: 'side-left', phase: 'landed', prop: 4280.650467230731,
      td: 1.7732003842728359, miss: 0.42464008165490286 },
    { id: 'centre', phase: 'crashed', prop: 8689.299262506769,
      td: 5.791063077880009, miss: 208.76501512565991 },
    { id: 'side-right', phase: 'landed', prop: 4710.667279567261,
      td: 1.4233604729595344, miss: 0.35741476233974645 },
  ]);
});

test('76-alloc golden: Heavy low reserve (pooled cfg alias guard)', () => {
  /* Regression guard: prediction/ignite scans must not clobber the
   * caller-held pooled thrust config; this case diverged when they did. */
  const r = Falcon.runMission({
    vehicle: 'falcon-heavy', dragonMassKg: 37530, stage1ReserveKg: 30000,
  });
  assert.equal(r.steps, 6704);
  assert.equal(r.finalState.booster.touchdownSpeed, 2.23822014440211);
  assert.equal(r.finalState.booster.missDistanceM, 2.863319827527052);
  assert.equal(r.finalState.propellant.stage1Kg, 1641.4581260204488);
});

test('76-alloc golden: Falcon weather mission + snapshot isolation', () => {
  const m = Falcon.createMission({ weather: {
    enabled: true, northMps: 20, eastMps: -5, jetNorthMps: 25,
    jetEastMps: 10, gustMps: 3, densityVariation: 0.04,
  } });
  let s;
  for (let i = 0; i < 3000; i++) s = m.step(0.1);
  assert.deepEqual(s.position,
    [5707668.923851276, 521712.9805158609, 3113083.6159367952]);
  assert.deepEqual(s.velocity,
    [180.95705013292263, 3363.211948067984, 98.76092298609413]);
  assert.deepEqual(s.weather, {
    eastMps: 0, northMps: 0, densityMultiplier: 1, windMps: [0, 0, 0],
    source: 'synthetic weather', observed: false,
  });
  assert.equal(s.q, 0.00857693258191249);
  assert.equal(s.q, s.dynamicPressure);
  /* Held snapshot must not be rewritten by later pooled-scratch steps. */
  const heldPos = s.position.slice();
  const heldWeather = JSON.parse(JSON.stringify(s.weather));
  for (let i = 0; i < 500; i++) m.step(0.1);
  assert.deepEqual(s.position, heldPos);
  assert.deepEqual(s.weather, heldWeather);
});

test('76-alloc golden: Falcon pure helpers bit-identical', () => {
  assert.deepEqual(
    Falcon.separationVelocities([100, 200, 300], [0.3, -0.5, 0.8], 1000, 4000, 2.5),
    { forward: [100.60609152673133, 198.9898474554478, 301.6162440712835],
      aft: [99.84847711831716, 200.25253813613804, 299.5959389821791],
      inherited: [100, 200, 300], forwardMass: 1000, aftMass: 4000,
      relativeSpeed: 2.5 });
  const zero = Falcon.separationVelocities([0, -0, 5], [0, 0, 0], 10, 10, 0);
  assert.deepEqual(zero.forward, [0, 0, 5]);
  assert.ok(Object.is(zero.aft[1], -0), 'scalar path preserves -0');
  assert.ok(Object.is(zero.inherited[1], -0));
  assert.equal(Falcon.dynamicPressure([6771000, 1000, -500], [10, 7600, 30]),
    0.00007077536831641795);
  assert.deepEqual(
    [Falcon.merlinAt(0, 9), Falcon.merlinAt(30000, 3), Falcon.merlinAt(120000, 1)],
    [{ thrustN: 7605000, ispS: 282 },
     { thrustN: 2739578.0999999996, ispS: 310.6607 },
     { thrustN: 913999.99824878, ispS: 310.99999926398 }]);
  const assess = Falcon.assessTouchdown({
    position: [6371000, 0, 0], axis: [0.99, 0.1, 0.05],
    relativeVelocity: [-3, 1.5, -0.5],
    angularVelocityRadS: [0.01, -0.02, 0.03], massKg: 30000,
  }, {});
  assert.equal(assess.tiltDeg, 6.4432690636541965);
  assert.equal(assess.conservativeSupportMarginM, 4.10530650795187);
  const foot = Falcon.simulateFootLoads({
    position: [6371000, 0, 0], quaternion: [0, 0, 0, 1],
    relativeVelocity: [-2, 0.5, 0.2],
    angularVelocityRadS: [0.01, 0.02, -0.01], massKg: 30000,
  }, {});
  assert.equal(foot.peakCombinedNormalLoadN, 885023.3492933634);
  assert.equal(foot.finalSpeedMps, 0.05512340282781169);
  assert.equal(foot.legs[0].peakNormalLoadN, 236922.89049866254);
});

function dragonRun(initial, opts, controls) {
  const m = D.create(initial, opts);
  let s = m.snapshot();
  let n = 0;
  while (!m.done && n < 40000) {
    if (controls && n === 100) m.controls(controls);
    s = m.step(0.5);
    n++;
  }
  return { steps: n, snap: s, mission: m };
}

test('76-alloc golden: Dragon nominal return bit-identical', () => {
  const { steps, snap } = dragonRun(
    { position: [R + 400000, 0, 0], velocity: [0, 7660, 0] }, {});
  assert.equal(steps, 6514); /* deep-local-121 smooth reef+dwell */
  assert.equal(snap.phase, 'sea-level-contact');
  assert.equal(snap.t, 3256.9634526371956);
  assert.deepEqual(snap.position, [-6314892.759391966, -843664.884524021, 0]);
  assert.deepEqual(snap.velocity, [68.85753171344167, -459.50991280858625, 0]);
  assert.equal(snap.contact.speedMps, 7.401593345873189);
  assert.equal(snap.contact.downrangeM, 19348114.874669336);
});

test('76-alloc golden: Dragon steep/fragile breakup debris bit-identical', () => {
  const { steps, snap } = dragonRun(
    { position: [R + 400000, 0, 0], velocity: [0, 7660, 0] },
    { profile: 'steep', condition: 'fragile' });
  assert.equal(steps, 5121);
  assert.equal(snap.phase, 'impact');
  assert.equal(snap.debris.falling, 0);
  assert.equal(snap.debris.burned, 1);
  assert.equal(snap.debris.impacted, 11);
  const f0 = snap.debris.fragments[0];
  assert.deepEqual(f0.positionM,
    [-5576983.791808618, 3079995.9414772326, -139.99866441577808]);
  assert.deepEqual(f0.velocityMps,
    [-148.98765125558526, -448.57677400208854, 0.0019046495427288471]);
  assert.equal(f0.heatLoadJm2, 70461520.16446409);
  assert.equal(f0.impactSpeedMps, 86.44121708082491);
});

test('76-alloc golden: Dragon weather return + snapshot isolation', () => {
  const m = D.create(
    { position: [R + 300000, 0, 0], velocity: [0, 7700, 100] },
    { weather: { enabled: true, northMps: 15, eastMps: 5, gustMps: 2,
                 densityVariation: 0.03 } });
  let s = m.snapshot();
  let n = 0;
  let held = null;
  while (!m.done && n < 40000) {
    if (n === 100) m.controls({ bank: 40 });
    if (n === 2000) held = s;
    s = m.step(0.5);
    n++;
  }
  assert.equal(n, 5646); /* deep-local-121 */
  assert.equal(s.phase, 'impact');
  assert.deepEqual(s.position,
    [-6060800.119024966, 1962666.4384324611, -65447.44974249344]);
  assert.deepEqual(s.weather, {
    eastMps: 3.42239120681596, northMps: 14.064781970810195,
    densityMultiplier: 1.0257123308166893,
    windMps: [-1.1918220649264355, -3.211416697922106, 14.064039832735839],
    source: 'synthetic weather', observed: false,
  });
  /* Pooled internal weather must not rewrite a held snapshot. */
  assert.ok(held && held.weather.windMps !== s.weather.windMps);
  assert.notDeepEqual(held.weather, s.weather);
});

test('76-alloc: Into variants reuse caller storage', () => {
  const w = D.createAtmosphericWeather({
    enabled: true, eastMps: 10, northMps: -5, jetEastMps: 30,
    gustMps: 4, densityVariation: 0.05, phaseRad: 1,
  });
  const out = { windMps: [9, 9, 9] };
  const wind = out.windMps;
  const a = w.sampleInto(out, [R + 1000, 0, 0], 100);
  assert.equal(a, out);
  assert.equal(a.windMps, wind, 'wind array reused in place');
  assert.deepEqual(a, {
    eastMps: 6.328079025947369, northMps: -4.690863567473568,
    densityMultiplier: 1.0441435884336285,
    windMps: [0, 6.328079025947369, -4.690863567473568],
    source: 'synthetic weather', observed: false,
  });
  /* Fresh sample() still returns an independent object. */
  const fresh = w.sample([R + 1000, 0, 0], 100);
  assert.notEqual(fresh, out);
  assert.deepEqual(fresh, a);

  const field = D.createOceanField({
    currentEastMps: 0.5, currentNorthMps: -0.2,
    waves: [{ amplitudeM: 0.3, periodS: 6, headingRad: 0.5, phaseRad: 1 },
            { amplitudeM: 0.1, periodS: 4, headingRad: -1 }],
  });
  const oOut = {};
  assert.equal(field.sampleInto(oOut, 10, -20, 3.5), oOut);
  assert.deepEqual(oOut, {
    heightM: -0.44053172226626885, verticalVelocityMps: -0.10308055481471308,
    slopeEast: 0.009767835779765657, slopeNorth: 0.008077543918868741,
    eastVelocityMps: 0.3290149085733081, northVelocityMps: -0.47113032747606565,
  });

  const geo = {};
  assert.equal(D.projectedGeographyInto(
    geo, [R + 1000, 2000, 3000], 3600,
    { latitudeDeg: 28.6, longitudeDeg: -80.6 }), geo);
  assert.equal(D.projectedGeographyInto(
    geo, [0, 0, 0], 0, { latitudeDeg: 0, longitudeDeg: 0 }), null);

  const splash = {};
  assert.equal(D.splashDisturbanceInto(splash, 10, -5, 2, 7), splash);
  assert.deepEqual(splash, D.splashDisturbance(10, -5, 2, 7));
});

test('76-alloc golden: ocean surface write + water entry bit-identical', () => {
  const field = D.createOceanField({
    currentEastMps: 0.5, currentNorthMps: -0.2,
    waves: [{ amplitudeM: 0.3, periodS: 6, headingRad: 0.5, phaseRad: 1 },
            { amplitudeM: 0.1, periodS: 4, headingRad: -1 }],
  });
  const pos = new Float64Array(3 * 33 * 33);
  const nor = new Float64Array(3 * 33 * 33);
  for (let j = 0; j < 33; j++) {
    for (let i = 0; i < 33; i++) {
      const k = (j * 33 + i) * 3;
      pos[k] = -48 + i * 3;
      pos[k + 1] = -48 + j * 3;
    }
  }
  D.writeOceanSurface(field, pos, nor, 5, -7, 2.5, { verticalSpeedMps: 7 });
  assert.equal(pos[100], -45);
  assert.equal(pos[1000], -18);
  assert.equal(nor[100], -0.03151359113486845);
  assert.equal(nor[2000], 0.9995838561835879);

  const we = D.createWaterEntry(7, 9500, {
    initialEastMps: 1, initialNorthMps: -1,
    ocean: { waves: [{ amplitudeM: 0.2, periodS: 5 }] }, durationS: 30,
  });
  we.advance(1);
  we.advance(10);
  const end = we.report();
  assert.equal(end.status, 'integrating-water-entry');
  assert.equal(end.elapsedS, 11);
  assert.equal(end.peakImmersionM, 2.025665571639184);
  assert.equal(end.eastDisplacementM, 4.356274280945159);
});

test('76-alloc source guard: no per-step Sim vector/closure helpers left', () => {
  const falcon = fs.readFileSync(
    new URL('../universe-falcon.js', import.meta.url), 'utf8');
  /* Only the explanatory comment may mention Sim.vUnit. */
  const simVec = falcon.match(/Sim\.v[A-Z]\w*/g) || [];
  assert.deepEqual(simVec, ['Sim.vUnit']);
  assert.ok(!/Sim\.quat/.test(falcon), 'quaternion helpers pooled/scalar');
  assert.ok(!/\.(map|forEach|every|concat)\(/.test(falcon),
    'no closure-allocating array helpers in falcon module');
});
