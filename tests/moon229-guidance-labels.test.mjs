import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;
const M = createRequire(import.meta.url)('../universe-trajectory-map.js');

/* moon229 Lane B: return-anytime / daylight / duration / labels.
 * Settings: Heavy, kit 1,683 kg (+2,562 onboard = 4,245 kg Dragon
 * fuel), reserve 18 t/core, payload 12,519 kg. Dragon dv at
 * dry 10,487 kg = ~1,000 m/s; stage 2 flies TLI. */

const muE = P.bodies.earth[1], RE = P.bodies.earth[0];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0] };
const moon = { id: 'moon', p: [-384400000, 0, 0], v: [0, -1022, 0] };
function ship(p, v, prop = {}) {
  const s = P.start(p, v);
  s.propulsion = { dryKg: 10487, fuelKg: 4245, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, destinationId: 'moon', ...prop };
  return s;
}
const apoState = (rpAlt, prop) => {
  const ra = 2e8, rp = RE + rpAlt, a = (rp + ra) / 2;
  return ship([ra, 0, 0],
    [0, Math.sqrt(muE * (2 / ra - 1 / a)), 0],
    { returnToEarth: true, destinationId: 'earth', ...prop });
};
const planOf = s =>
  P.returnCorrectionPlan(s, earth, moon, P.moonPredictor(earth, moon));

test('moon229 return-anytime: dry needed price = funded price', () => {
  const funded = planOf(apoState(996000, { fuelKg: 4245 }));
  const dry = planOf(apoState(996000, { fuelKg: 0 }));
  const nan = planOf(apoState(996000, { fuelKg: NaN }));
  assert.ok(Math.abs(funded.neededMps - 23.64) < 0.05);
  assert.ok(Math.abs(dry.neededMps - funded.neededMps) < 0.05,
    `dry needed ${dry.neededMps} vs funded ${funded.neededMps}`);
  assert.equal(dry.dvMps, 0);
  assert.equal(dry.affordable, false);
  assert.equal(nan.availMps, 0);
  assert.ok(nan.neededMps > 20 && nan.affordable === false);
  /* Free return stays free dry; shallow dry trim warns. */
  assert.equal(planOf(apoState(45000, { fuelKg: 0 })).mode,
    'free-return');
  const shallow = planOf(apoState(65000, { fuelKg: 0 }));
  assert.ok(shallow.neededMps > 0.5 && !shallow.affordable);
});

test('moon229 labels: S2 TLI is not Dragon dv (kit1683/reserve18)', () => {
  const moonRel = [384400000, 0, 0];
  const base = { planeDeg: 1, moonNowRel: moonRel,
    moonArrivalRel: moonRel, dvAvailableMps: 997,
    dvRequiredMps: 4082, parkingAltKm: 200 };
  for (const phase of ['upper-stage-tli-wait', 'upper-stage-tli']) {
    const g = M.liveGeometry({ ...base, phase });
    assert.equal(g.dvRequiredMps, 950, phase);
    assert.equal(g.dvMarginMps, 47, phase);
    assert.equal(g.fuelShort, false, phase);
    assert.equal(g.verdict, 'INTERCEPT', phase);
  }
  const padS2 = M.liveGeometry({ ...base, phase: 'pad',
    upperStageTli: true });
  assert.equal(padS2.verdict, 'INTERCEPT');
  assert.equal(padS2.dvMarginMps, 47);
  /* Dragon-alone pad keeps the honest total price. */
  const padAlone = M.liveGeometry({ ...base, phase: 'pad' });
  assert.equal(padAlone.dvRequiredMps, 4082);
  assert.match(padAlone.verdict, /FUEL SHORT/);
});

test('moon229 labels: arrival/return-wait are not IN LUNAR ORBIT', () => {
  const moonRel = [384400000, 0, 0];
  const base = { planeDeg: 1, moonNowRel: moonRel,
    moonArrivalRel: moonRel, dvAvailableMps: 997,
    dvRequiredMps: 4082, parkingAltKm: 200 };
  assert.equal(M.liveGeometry({ ...base, phase: 'arrival' }).verdict,
    'INTERCEPT');
  assert.equal(M.liveGeometry({ ...base, phase: 'arrival' })
    .dvRequiredMps, 650);
  const wait = M.liveGeometry({ ...base, phase: 'return-wait',
    dvAvailableMps: 150 });
  assert.equal(wait.verdict, 'RETURNING — waiting for TEI window');
  assert.equal(wait.dvRequiredMps, 380);
  assert.ok(wait.dvMarginMps < 0, '150 m/s cannot fund TEI');
  assert.equal(M.liveGeometry({ ...base, phase: 'lunar-orbit' })
    .verdict, 'IN LUNAR ORBIT');
  assert.equal(M.remainingRequiredMps('return-tei-armed', 4082), 380);
  assert.equal(M.remainingRequiredMps('return-coast', 4082), 100);
});

test('moon229 duration: estimate is a flown range, not 12 d Hohmann', () => {
  assert.equal(M.GUIDANCE_ESTIMATE_DAYS, 46);
  assert.deepEqual(M.GUIDANCE_ESTIMATE_RANGE_DAYS, [18, 67]);
  assert.deepEqual(M.MISSION_ESTIMATE_RANGE_DAYS, [29, 82]);
  const texts = [];
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'fillText') return s => texts.push(String(s));
      if (k === 'createRadialGradient')
        return () => ({ addColorStop() {} });
      return t[k] !== undefined ? t[k] : () => {};
    },
    set(t, k, v) { t[k] = v; return true; } });
  const g = M.geometry({ planeDeg: 1,
    moonNowRel: [384400000, 0, 0],
    moonArrivalRel: [0, 0, -384400000], orbitSpeedMps: 7780 });
  M.draw(ctx, 390, 300, g);
  assert.ok(texts.some(x => /Moon at arrival \(est\. ~46 d\)/.test(x)),
    texts.join('|'));
});

test('moon229 daylight: TLI wait at plane 53.5deg is priced, not silent', () => {
  const r = RE + 200e3, vc = Math.sqrt(muE / r);
  const th = 53.5 * Math.PI / 180;
  const tiltedMoon = { id: 'moon', p: [384400000, 0, 0],
    v: [0, 1022 * Math.cos(th), 1022 * Math.sin(th)] };
  const s = ship([r, 0, 0], [0, vc, 0], {
    guidancePhase: 'upper-stage-tli-wait',
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504 } });
  P.step(s, 10, { p: earth.p, v: earth.v }, [earth, tiltedMoon],
    P.G0, 30000);
  assert.equal(s.propulsion.guidancePhase, 'upper-stage-tli-wait',
    'no TLI burn at infeasible plane');
  assert.match(s.propulsion._tliWaitWarning,
    /plane 53\.5° > 5° feasible/);
  assert.match(s.propulsion._tliWaitWarning, /TLI waits ~10 d/);
  assert.match(s.propulsion._tliWaitWarning,
    /no proven capture/);
  assert.ok(s.propulsion.upperStage.tliWaitDaysEst > 9 &&
    s.propulsion.upperStage.tliWaitDaysEst < 11);
});

test('moon229 return-anytime: deorbit short-fuel warns, burn unchanged', () => {
  const rPark = RE + 400e3, vPark = Math.sqrt(muE / rPark);
  const s = ship([rPark, 0, 0], [0, vPark, 0], {
    fuelKg: 30, returnToEarth: true, destinationId: 'earth',
    guidancePhase: 'return-deorbit' });
  for (let i = 0; i < 2; i++) /* warning during burn; corridor clears it */
    P.step(s, 10, { p: earth.p, v: earth.v }, [earth, moon],
      P.G0, 30000);
  assert.equal(s.propulsion.guidancePhase, 'return-deorbit');
  assert.ok(s.propulsion.usedDeltaVMps > 3,
    'warn-and-allow: burns what is aboard');
  assert.match(s.propulsion._returnWarning,
    /Return deorbit needs ~\d+ m\/s at apoapsis, available \d+ m\/s/);
});
