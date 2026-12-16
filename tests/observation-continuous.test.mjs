import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Obs = require('../universe-observation.js');

const sub = (a, b) => a.map((x, i) => x - b[i]);
const norm = (a) => Math.hypot(...a);
const dist = (a, b) => norm(sub(a, b));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const unit = (a) => a.map((x) => x / norm(a));
const close = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} +/- ${tolerance}, got ${actual}`);

test('module is UMD: module.exports and the global agree', () => {
  assert.equal(globalThis.UniverseObservation, Obs);
  for (const name of ['predictiveIntercept', 'createTransitPlan', 'transitPoint',
    'gravityDescentEase', 'descentState', 'latLonFromBodyFixed',
    'bodyFixedDirection', 'subObserverSite', 'rotationDelta']) {
    assert.equal(typeof Obs[name], 'function', name);
  }
});

/* Moon -> Earth style hop in an inertial (heliocentric) frame: Earth circles
 * the Sun at ~29.8 km/s, the observer starts one lunar distance from Earth,
 * and the transit duration follows from the hop length at a fixed speed, so
 * the intercept has to iterate: a longer hop gives Earth more time to move. */
function earthMoonSetup() {
  const AU_KM = 149597870.7;
  const yearMs = 365.25 * 86400e3;
  const omega = 2 * Math.PI / yearMs; // rad per ms
  const targetAt = (ms) => [AU_KM * Math.cos(omega * ms), 0, -AU_KM * Math.sin(omega * ms)];
  const epochMs = Date.UTC(2026, 0, 1);
  const earthAtStart = targetAt(epochMs);
  const startKm = [earthAtStart[0] + 384400, 0, earthAtStart[2]]; // lunar distance out
  return { targetAt, epochMs, startKm, earthAtStart };
}

test('predictive intercept converges on a moving Earth, residual < 1 km', () => {
  const { targetAt, epochMs, startKm } = earthMoonSetup();
  const speedKmS = 60;
  const result = Obs.predictiveIntercept({
    startKm,
    epochMs,
    durationMs: ({ distanceKm }) => distanceKm / speedKmS * 1000,
    targetAt,
    arrivalOffsetKm: 7000, // arrive 7,000 km from Earth's centre, Moon side
  });

  assert.equal(result.converged, true);
  assert.ok(result.iterations > 2, `expected real iteration, got ${result.iterations}`);
  assert.ok(result.residualKm < 1, `residual ${result.residualKm} km`);
  assert.ok(result.targetMovedKm > 1000,
    `Earth should move far during the hop, moved ${result.targetMovedKm} km`);

  /* Independent check: arrival is where Earth is at arrival epoch, offset
   * 7,000 km toward the start point. */
  const earthAtArrival = targetAt(epochMs + result.durationMs);
  assert.ok(dist(result.targetAtArrivalKm, earthAtArrival) < 1e-6);
  close(dist(result.arrivalKm, earthAtArrival), 7000, 1e-6, 'arrival offset distance');
  const offsetDir = unit(sub(result.arrivalKm, earthAtArrival));
  const towardStart = unit(sub(startKm, earthAtArrival));
  close(dot(offsetDir, towardStart), 1, 1e-9, 'offset faces the start point');
  close(result.distanceKm, dist(startKm, result.arrivalKm), 1e-9, 'hop distance');
  close(result.durationMs, result.distanceKm / speedKmS * 1000, 1, 'duration from distance/speed');
});

test('predictive intercept with fixed duration and vector offset is exact', () => {
  const { targetAt, epochMs, startKm } = earthMoonSetup();
  const durationMs = 6 * 3600e3;
  const offset = [7000, 0, 0];
  const result = Obs.predictiveIntercept({
    startKm, epochMs, durationMs, targetAt, arrivalOffsetKm: offset,
  });
  const expected = targetAt(epochMs + durationMs).map((x, i) => x + offset[i]);
  assert.ok(dist(result.arrivalKm, expected) < 1e-9);
  assert.ok(result.residualKm < 1);
  assert.ok(result.targetMovedKm > 1000, 'Earth moves >1000 km in 6 h');
  assert.equal(result.arrivalEpochMs, epochMs + durationMs);

  /* Aiming at where Earth is at departure would miss by the moved distance. */
  const naive = targetAt(epochMs).map((x, i) => x + offset[i]);
  assert.ok(dist(naive, result.arrivalKm) > 1000);
});

test('predictive intercept rejects unusable input', () => {
  const { targetAt, epochMs, startKm } = earthMoonSetup();
  assert.throws(() => Obs.predictiveIntercept({ startKm, epochMs, durationMs: 1 }), TypeError);
  /* polish38: negative duration is now valid (reverse timelapse
     arrival epoch is earlier); NaN still throws. */
  assert.throws(() => Obs.predictiveIntercept(
    { startKm, epochMs, durationMs: NaN, targetAt }), RangeError);
  assert.throws(() => Obs.predictiveIntercept(
    { epochMs, durationMs: 1, targetAt, arrivalOffsetKm: 7000 }), TypeError);
});

test('transit path: exact endpoints, measurable bow, monotonic progress', () => {
  /* Collinear Moon -> Earth geometry: the hard case, where radial lift alone
   * would lie along the chord. */
  const sourceCenterKm = [384400, 0, 0];
  const startKm = [384400 - 1737, 0, 0];       // Moon surface, Earth-facing
  const targetCenterArrivalKm = [0, 0, 0];      // Earth centre at arrival
  const arrivalKm = [7000, 0, 0];               // 7,000 km out, Moon side
  const plan = Obs.createTransitPlan({
    startKm, arrivalKm, sourceCenterKm, targetCenterArrivalKm, liftKm: 30000,
  });

  assert.deepEqual(Obs.transitPoint(plan, 0), startKm);
  assert.deepEqual(Obs.transitPoint(plan, 1), arrivalKm);
  assert.deepEqual(Obs.transitPoint(plan, -0.5), startKm, 'k clamps below 0');
  assert.deepEqual(Obs.transitPoint(plan, 1.5), arrivalKm, 'k clamps above 1');

  assert.ok(plan.maxDeviationKm > 0.01 * plan.distanceKm,
    `deviation ${plan.maxDeviationKm} km should exceed 1% of ${plan.distanceKm} km`);

  /* Sampled deviation agrees with the plan's reported maximum. */
  const chord = sub(arrivalKm, startKm);
  const chordDir = unit(chord);
  let sampledMax = 0;
  let previousAlong = -Infinity;
  for (let i = 0; i <= 200; i++) {
    const p = Obs.transitPoint(plan, i / 200);
    const along = dot(sub(p, startKm), chordDir);
    const perp = norm(sub(sub(p, startKm), chordDir.map((x) => x * along)));
    sampledMax = Math.max(sampledMax, perp);
    assert.ok(along > previousAlong, `progress along chord must increase (i=${i})`);
    previousAlong = along;
  }
  assert.ok(sampledMax > 0.01 * plan.distanceKm);
  assert.ok(plan.maxDeviationKm >= sampledMax - 1e-6);
  assert.ok(plan.maxDeviationKm < sampledMax * 1.05 + 1);

  /* The path rises away from the source first: early points are farther
   * from the Moon's centre than the start point, and the final approach
   * comes down toward the arrival radius around Earth. */
  assert.ok(dist(Obs.transitPoint(plan, 0.1), sourceCenterKm) > dist(startKm, sourceCenterKm));
  assert.ok(dist(Obs.transitPoint(plan, 0.9), targetCenterArrivalKm) > dist(arrivalKm, targetCenterArrivalKm));

  /* Raw plan objects work too, and agree with the built plan. */
  const raw = { startKm, arrivalKm, sourceCenterKm, targetCenterArrivalKm, liftKm: 30000 };
  assert.deepEqual(Obs.transitPoint(raw, 0.5), Obs.transitPoint(plan, 0.5));

  /* Default lift (8% of distance) still bows measurably. */
  const defaulted = Obs.createTransitPlan({ startKm, arrivalKm, sourceCenterKm, targetCenterArrivalKm });
  assert.ok(defaulted.maxDeviationKm > 0.01 * defaulted.distanceKm);
});

test('gravity descent: still at both ends, fastest halfway, smooth touchdown', () => {
  assert.equal(Obs.gravityDescentEase(0), 1);
  assert.equal(Obs.gravityDescentEase(1), 0);
  close(Obs.gravityDescentEase(0.5), 0.5, 1e-15, 'halfway altitude fraction');

  const fromAltKm = 400;
  const start = Obs.descentState(0, fromAltKm);
  const mid = Obs.descentState(0.5, fromAltKm);
  const end = Obs.descentState(1, fromAltKm);
  assert.equal(start.altKm, fromAltKm);
  assert.equal(end.altKm, 0);
  close(mid.altKm, fromAltKm / 2, 1e-12, 'mid-descent altitude');
  close(start.rateFactor, 0, 1e-15, 'rate at departure');
  close(end.rateFactor, 0, 1e-12, 'rate at touchdown');
  close(mid.rateFactor, Math.PI / 2, 1e-15, 'peak rate factor');

  /* Peak is at mid-descent and altitude falls monotonically; the first and
   * last tenths cover far less altitude than the middle tenth (gravity
   * gathers speed, then the touchdown eases). */
  let previousAlt = Infinity;
  let peakK = 0, peakRate = -1;
  for (let i = 0; i <= 1000; i++) {
    const s = Obs.descentState(i / 1000, fromAltKm);
    assert.ok(s.altKm <= previousAlt + 1e-12, 'altitude must not rise');
    previousAlt = s.altKm;
    if (s.rateFactor > peakRate) { peakRate = s.rateFactor; peakK = i / 1000; }
  }
  close(peakK, 0.5, 0.002, 'peak-rate position');
  const firstTenth = fromAltKm - Obs.descentState(0.1, fromAltKm).altKm;
  const middleTenth = Obs.descentState(0.45, fromAltKm).altKm - Obs.descentState(0.55, fromAltKm).altKm;
  const lastTenth = Obs.descentState(0.9, fromAltKm).altKm;
  assert.ok(middleTenth > 4 * firstTenth, 'mid-descent falls much faster than the start');
  assert.ok(middleTenth > 4 * lastTenth, 'mid-descent falls much faster than touchdown');
});

test('lat/lon matches the bodyFixedDirection convention and round-trips', () => {
  /* Axes pin the convention: dir = [cosLat cosLon, sinLat, -cosLat sinLon]. */
  assert.deepEqual(
    (({ lat, lon }) => [lat, lon])(Obs.latLonFromBodyFixed([1, 0, 0])), [0, 0]);
  close(Obs.latLonFromBodyFixed([0, 1, 0]).lat, 90, 1e-12, 'north pole');
  close(Obs.latLonFromBodyFixed([0, -1, 0]).lat, -90, 1e-12, 'south pole');
  close(Obs.latLonFromBodyFixed([0, 0, -1]).lon, 90, 1e-12, '-z is lon +90');
  close(Obs.latLonFromBodyFixed([0, 0, 1]).lon, -90, 1e-12, '+z is lon -90');
  close(Obs.latLonFromBodyFixed([-1, 0, 0]).lon, -180, 1e-12, 'dateline normalises to -180');

  const sites = [
    [0, 0], [28.5, -80.6], [-33.9, 151.2], [51.5, -0.12],
    [89, 45], [-89, -45], [12.3, 179.9], [12.3, -179.9], [-0.5, 179.999],
  ];
  for (const [lat, lon] of sites) {
    /* Direction built independently from the stated convention... */
    const a = lat * Math.PI / 180, b = lon * Math.PI / 180;
    const dir = [Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)];
    const got = Obs.latLonFromBodyFixed(dir);
    close(got.lat, lat, 1e-9, `lat round-trip ${lat},${lon}`);
    const lonDiff = ((got.lon - lon + 540) % 360) - 180;
    close(lonDiff, 0, 1e-9, `lon round-trip ${lat},${lon}`);
    /* ...and the module's bodyFixedDirection agrees with that direction. */
    assert.ok(dist(Obs.bodyFixedDirection(lat, lon), dir) < 1e-12);
    /* Non-unit offsets (e.g. km from centre) give the same site. */
    const scaled = Obs.subObserverSite(dir.map((x) => x * 6771));
    close(scaled.lat, got.lat, 1e-12, 'sub-observer lat');
    close(scaled.lon, got.lon, 1e-12, 'sub-observer lon');
  }
  assert.throws(() => Obs.latLonFromBodyFixed([0, 0, 0]), RangeError);
});

test('rotation delta: one sidereal period is 360 degrees', () => {
  const earthRotH = 23.934;
  /* Exactly one rotation period of simulated time. */
  close(Obs.rotationDelta(earthRotH, earthRotH * 3600), 360, 1e-9, 'one period');
  /* At 1000x, that period takes 23.934 * 3.6 = 86.1624 s of real time. */
  close(Obs.rotationDelta(earthRotH, 86.1624 * 1000), 360, 1e-3, '1000x for 86.1624 s real');
  /* 86.4 s real at 1000x is one simulated solar day (86,400 s): Earth turns
   * 360 * 24 / 23.934 = 360.99 degrees in it, because the sidereal period
   * is shorter than the solar day. Assert the physical value, not 360. */
  close(Obs.rotationDelta(earthRotH, 86.4 * 1000), 360 * 24 / 23.934, 1e-9, 'one solar day');
  assert.ok(Math.abs(Obs.rotationDelta(earthRotH, 86.4 * 1000) - 360.99) < 0.01);
  /* Sign and accumulation: retrograde is negative, spans are not wrapped. */
  close(Obs.rotationDelta(-earthRotH, earthRotH * 3600), -360, 1e-9, 'retrograde');
  close(Obs.rotationDelta(earthRotH, 2 * earthRotH * 3600), 720, 1e-9, 'two periods');
  assert.equal(Obs.rotationDelta(earthRotH, 0), 0);
  assert.throws(() => Obs.rotationDelta(0, 10), TypeError);
});
