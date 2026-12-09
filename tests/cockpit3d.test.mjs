import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import C3D from '../universe-cockpit3d.js';

const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);

test('module loads in Node, registers the browser global, no DOM needed', () => {
  assert.equal(typeof C3D.createCockpitScene, 'function');
  assert.equal(globalThis.UniverseCockpit3D, C3D);
  assert.equal(typeof document, 'undefined');
});

test('cockpit scene description is structurally valid', () => {
  const scene = C3D.createCockpitScene();
  const check = C3D.validateCockpitScene(scene);
  assert.deepEqual(check, { ok: true, errors: [] });
  assert.equal(scene.units, 'm');
  assert.equal(scene.panels.length, 5);
  assert.equal(scene.seats.length, 4);
  assert.ok(scene.instruments.length >= 15);
  for (const panel of scene.panels) {
    assert.ok(panel.instrumentIds.length > 0, panel.id);
    for (const id of panel.instrumentIds) {
      assert.ok(scene.instruments.some((i) => i.id === id && i.panelId === panel.id));
    }
  }
  const navball = scene.instruments.find((i) => i.id === 'navball');
  assert.equal(navball.panelId, 'main-panel');
  assert.equal(navball.kind, 'navball');
});

test('validateCockpitScene catches broken scenes', () => {
  const scene = C3D.createCockpitScene();
  scene.instruments.push({ id: 'altitude', panelId: 'nope',
    localPositionM: [0, 0, 0], binding: { path: 'altitude' } });
  scene.instruments.push({ id: 'orphan', panelId: 'main-panel',
    localPositionM: 'x', binding: {} });
  const check = C3D.validateCockpitScene(scene);
  assert.equal(check.ok, false);
  assert.ok(check.errors.some((e) => e.includes('duplicate instrument')));
  assert.ok(check.errors.some((e) => e.includes('unknown panel')));
  assert.ok(check.errors.some((e) => e.includes('no binding path')));
  assert.equal(C3D.validateCockpitScene(null).ok, false);
});

test('instruments bind to Falcon snapshot / cockpit state keys', () => {
  const state = {
    t: 120, phase: 'ascent', altitude: 200000, speed: 4000, vr: 250,
    pitchDeg: 45,
    throttle: 0.8, dynamicPressure: 12000, aborted: false,
    propellant: { stage1Fraction: 0.5, stage2Fraction: 0.9 },
    orbit: { apoapsisAltitude: 210000, periapsisAltitude: -5000 },
    booster: { phase: 'attached', propellantFraction: 0.5 },
    cabin: { o2Percent: 18, pressureKpa: 101 }
  };
  const readings = Object.fromEntries(
    C3D.evaluateInstruments(state).map((r) => [r.id, r]));
  assert.equal(readings.navball.value, 45);
  assert.equal(readings.altitude.value, 200000);
  near(readings.altitude.normalized, 0.5, 1e-12);
  assert.equal(readings.altitude.status, 'normal');
  assert.equal(readings.phase.value, 'ascent');
  assert.equal(readings['booster-phase'].value, 'attached');
  // Periapsis below the surface warns (normal during ascent, so no
  // alert); low cabin O2 is a warning too.
  assert.equal(readings.periapsis.status, 'warn');
  assert.equal(readings['cabin-o2'].status, 'warn');
  assert.equal(readings['stage1-propellant'].value, 0.5);
  assert.equal(readings['mission-clock'].value, 120);
});

test('absent state reads as unknown, never invented', () => {
  const reading = C3D.readInstrument('altitude', {});
  assert.equal(reading.value, null);
  assert.equal(reading.normalized, null);
  assert.equal(reading.status, 'unknown');
  assert.equal(C3D.getStatePath({ a: { b: 3 } }, 'a.b'), 3);
  assert.equal(C3D.getStatePath({ a: { b: 3 } }, 'a.c'), null);
  assert.equal(C3D.getStatePath({ a: Number.NaN }, 'a'), null);
  assert.throws(() => C3D.readInstrument('nope', {}), /unknown instrument/);
});

test('navball: level, pitched, rolled, heading wrap', () => {
  const level = C3D.navballState({ pitchDeg: 0, rollDeg: 0, headingDeg: 0 });
  near(level.horizonOffsetFraction, 0, 1e-12);
  near(level.skyFraction, 0.5, 1e-12);
  near(level.ballRotationDeg, 0, 1e-12);

  const pitched = C3D.navballState({ pitchDeg: 30, rollDeg: 0, headingDeg: 90 });
  near(pitched.horizonOffsetFraction, -0.5, 1e-12); // horizon drops
  assert.ok(pitched.skyFraction > 0.5);
  const down = C3D.navballState({ pitchDeg: -30, rollDeg: 0, headingDeg: 0 });
  assert.ok(down.skyFraction < 0.5);
  near(pitched.skyFraction + down.skyFraction, 1, 1e-12);

  const rolled = C3D.navballState({ pitchDeg: 0, rollDeg: 45, headingDeg: 370 });
  near(rolled.ballRotationDeg, -45, 1e-12); // ball tilts opposite the roll
  near(rolled.headingDeg, 10, 1e-12);
  near(rolled.skyFraction, 0.5, 1e-12); // roll does not change sky area
});

test('pitch ladder lines sit at sin(line - pitch)', () => {
  const lines = C3D.pitchLadder(20, 10);
  const horizon = lines.find((l) => l.pitchDeg === 0);
  near(horizon.offsetFraction, -Math.sin(20 * Math.PI / 180), 1e-12);
  assert.equal(horizon.hemisphere, 'horizon');
  const atPitch = lines.find((l) => l.pitchDeg === 20);
  near(atPitch.offsetFraction, 0, 1e-12);
  for (const line of lines) assert.ok(Math.abs(line.offsetFraction) <= 1);
});

test('attitude basis is orthonormal; quaternion round-trips', () => {
  const cases = [
    { pitchDeg: 0, rollDeg: 0, headingDeg: 0 },
    { pitchDeg: 25, rollDeg: -40, headingDeg: 123 },
    { pitchDeg: -20, rollDeg: 40, headingDeg: 350 },
    { pitchDeg: 80, rollDeg: 170, headingDeg: 270 }
  ];
  for (const attitude of cases) {
    const basis = C3D.attitudeBasis(attitude);
    for (const axis of ['forward', 'port', 'up']) {
      near(Math.hypot(...basis[axis]), 1, 1e-12, axis);
    }
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    near(dot(basis.forward, basis.port), 0, 1e-12);
    near(dot(basis.forward, basis.up), 0, 1e-12);
    near(dot(basis.port, basis.up), 0, 1e-12);

    const q = C3D.quaternionFromAttitude(attitude);
    near(Math.hypot(...q), 1, 1e-12);
    const back = C3D.attitudeFromQuaternion(q);
    near(back.pitchDeg, attitude.pitchDeg, 1e-9, 'pitch');
    near(back.rollDeg, attitude.rollDeg, 1e-9, 'roll');
    const headingDiff = ((back.headingDeg - attitude.headingDeg + 540) % 360) - 180;
    near(headingDiff, 0, 1e-9, 'heading');

    // navballState accepts the quaternion form and agrees.
    const viaQ = C3D.navballState({ quaternion: q });
    near(viaQ.pitchDeg, attitude.pitchDeg, 1e-9);
  }
  assert.throws(() => C3D.attitudeFromQuaternion([0, 0, 1]), /quaternion/);
});

test('prograde marker expresses velocity in the body frame', () => {
  // Level, heading north: body +X is world +Y (north), +Z is up.
  const q = C3D.quaternionFromAttitude({ pitchDeg: 0, rollDeg: 0, headingDeg: 0 });
  const ahead = C3D.progradeMarker([0, 100, 0], q);
  near(ahead.pitchDeg, 0, 1e-9);
  near(ahead.yawDeg, 0, 1e-9);
  const climbing = C3D.progradeMarker([0, 100, 100], q);
  near(climbing.pitchDeg, 45, 1e-9);
  assert.equal(C3D.progradeMarker([0, 0, 0], q), null);
  assert.equal(C3D.progradeMarker(null, q), null);
});

test('EVA avatar defaults agree with universe-human constants', () => {
  const eva = C3D.createEvaAvatar({ tetherLengthM: 15 });
  assert.equal(eva.suitPressurePa, 29600);
  assert.equal(eva.deltaVBudgetMs, 3.05);
  assert.equal(eva.oxygenRateKgS, 1.8e-5);
  assert.equal(eva.tether.attached, true);
  assert.equal(C3D.createEvaAvatar().tether.attached, false);
  assert.equal(
    C3D.createEvaAvatar({ tetherLengthM: 15, tetherAttached: false })
      .tether.attached, false);
});

test('EVA RCS delta-v is charged against the budget and clamped', () => {
  const eva = C3D.createEvaAvatar({ deltaVBudgetMs: 0.5 });
  C3D.stepEvaAvatar(eva, 1, { rcsDeltaV: [1, 0, 0] });
  near(eva.velocity[0], 0.5, 1e-12);
  near(eva.deltaVUsedMs, 0.5, 1e-12);
  assert.equal(eva.deltaVDepleted, true);
  assert.equal(eva.lastStep.requestedDeltaVMs, 1);
  near(eva.lastStep.appliedDeltaVMs, 0.5, 1e-12);
  // No budget left: a further puff does nothing.
  C3D.stepEvaAvatar(eva, 1, { rcsDeltaV: [1, 0, 0] });
  near(eva.velocity[0], 0.5, 1e-12);
});

test('EVA tether clamps position and removes outward velocity', () => {
  const eva = C3D.createEvaAvatar({
    position: [9, 0, 0], velocity: [2, 0.5, 0], tetherLengthM: 10
  });
  C3D.stepEvaAvatar(eva, 1, {});
  near(Math.hypot(...eva.position), 10, 1e-9);
  assert.equal(eva.tether.taut, true);
  const radial = eva.position.map((v) => v / 10);
  const outward = eva.velocity[0] * radial[0] + eva.velocity[1] * radial[1];
  near(outward, 0, 1e-9);
  // Unclipping frees the avatar.
  C3D.stepEvaAvatar(eva, 10, { tetherAttached: false });
  assert.ok(Math.hypot(...eva.position) > 10);
});

test('EVA oxygen use, depletion, suit pressure decay, warnings', () => {
  const eva = C3D.createEvaAvatar({ oxygenSeconds: 100 });
  C3D.stepEvaAvatar(eva, 10, { activityFactor: 1 });
  near(eva.lastStep.oxygenRemainingSeconds, 90, 1e-9);
  assert.equal(eva.suitPressurePa, eva.nominalSuitPressurePa);
  C3D.stepEvaAvatar(eva, 50, { activityFactor: 2 }); // burns the rest
  assert.equal(eva.oxygenKg, 0);
  assert.equal(eva.oxygenDepleted, true);
  assert.ok(eva.suitPressurePa < eva.nominalSuitPressurePa);
  const summary = C3D.evaSummary(eva);
  assert.ok(summary.warnings.some((w) => w.id === 'oxygen-depleted'));
  assert.equal(summary.oxygenFraction, 0);
});

test('EVA summary: drift, delta-v to stop, untethered warning', () => {
  const eva = C3D.createEvaAvatar({
    position: [10, 0, 0], velocity: [1, 0, 0], deltaVBudgetMs: 0.5
  });
  const summary = C3D.evaSummary(eva);
  near(summary.distanceFromAnchorM, 10, 1e-12);
  near(summary.radialVelocityMps, 1, 1e-12);
  near(summary.deltaVToStopMs, 1, 1e-12);
  assert.equal(summary.canStopDrift, false);
  assert.ok(summary.warnings.some(
    (w) => w.id === 'delta-v-insufficient-to-stop'));
  assert.ok(summary.warnings.some(
    (w) => w.id === 'untethered-drifting-away'));
});

test('EVA avatar scene description carries parts and tether segment', () => {
  const eva = C3D.createEvaAvatar({
    position: [3, 4, 0], tetherLengthM: 20
  });
  const scene = C3D.createEvaAvatarScene(eva);
  assert.deepEqual(scene.position, [3, 4, 0]);
  const ids = scene.parts.map((p) => p.id);
  for (const id of ['torso', 'helmet', 'visor', 'backpack']) {
    assert.ok(ids.includes(id), id);
  }
  assert.deepEqual(scene.tether.segment, [[0, 0, 0], [3, 4, 0]]);
});

test('airlock: pressure interlock blocks opening until equalised', () => {
  const airlock = C3D.createAirlock({
    cabinPressurePa: 101325, exteriorPressurePa: 0
  });
  assert.equal(airlock.phase, 'closed');
  const denied = C3D.requestAirlock(airlock, 'open', { crewSuited: true });
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'pressure-differential');
  assert.equal(airlock.phase, 'closed');

  assert.equal(C3D.requestAirlock(airlock, 'equalize-to-exterior').ok, true);
  assert.equal(airlock.phase, 'equalizing');
  // Cannot open mid-equalisation either.
  assert.equal(C3D.requestAirlock(airlock, 'open', { crewSuited: true }).ok, false);
  const stepped = C3D.stepAirlock(airlock, 200, {});
  assert.equal(airlock.phase, 'closed');
  assert.equal(airlock.equalizedTo, 'exterior');
  assert.equal(airlock.airlockPressurePa, 0);
  assert.ok(stepped.events.some((e) => e.type === 'airlock-equalized'));
});

test('airlock: suit interlock, open/close cycle, equalise denied while open', () => {
  const airlock = C3D.createAirlock({
    cabinPressurePa: 101325, exteriorPressurePa: 0, airlockPressurePa: 0
  });
  const unsuited = C3D.requestAirlock(airlock, 'open', { crewSuited: false });
  assert.equal(unsuited.ok, false);
  assert.equal(unsuited.reason, 'crew-not-suited');

  assert.equal(C3D.requestAirlock(airlock, 'open', { crewSuited: true }).ok, true);
  assert.equal(airlock.phase, 'opening');
  C3D.stepAirlock(airlock, 2, {});
  near(airlock.hatchOpenFraction, 0.5, 1e-12);
  const opened = C3D.stepAirlock(airlock, 2, {});
  assert.equal(airlock.phase, 'open');
  assert.ok(opened.events.some((e) => e.type === 'hatch-open'));

  const denied = C3D.requestAirlock(airlock, 'equalize-to-cabin');
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'equalize-requires-closed-hatch');

  assert.equal(C3D.requestAirlock(airlock, 'close').ok, true);
  C3D.stepAirlock(airlock, 4, {});
  assert.equal(airlock.phase, 'closed');
  assert.equal(airlock.hatchOpenFraction, 0);

  // Repressurise back to cabin pressure.
  assert.equal(C3D.requestAirlock(airlock, 'equalize-to-cabin').ok, true);
  C3D.stepAirlock(airlock, 300, {});
  assert.equal(airlock.equalizedTo, 'cabin');
  assert.equal(airlock.airlockPressurePa, 101325);
});

test('airlock: inner hatch interlock and abort-equalize', () => {
  const airlock = C3D.createAirlock({
    exteriorPressurePa: 0, airlockPressurePa: 0, innerHatchOpen: true
  });
  const denied = C3D.requestAirlock(airlock, 'open', { crewSuited: true });
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'inner-hatch-open');
  assert.equal(C3D.requestAirlock(airlock, 'open',
    { crewSuited: true, innerHatchOpen: false }).ok, true);

  const second = C3D.createAirlock({});
  C3D.requestAirlock(second, 'equalize-to-exterior');
  assert.equal(C3D.requestAirlock(second, 'abort-equalize').ok, true);
  assert.equal(second.phase, 'closed');
  assert.equal(C3D.requestAirlock(second, 'bogus').ok, false);
});

/* JPEG dimension parse: walk markers to the start-of-frame. */
function jpegSize(buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8); // SOI
  let offset = 2;
  while (offset < buffer.length - 9) {
    assert.equal(buffer[offset], 0xff);
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf &&
        marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7)
      };
    }
    offset += 2 + length;
  }
  throw new Error('no SOF marker');
}

test('Falcon textures exist at the paths app.js loads, real photo JPEG', () => {
  // Real photo dimensions (US Space Force / NASA wraps): s1/s2 are
  // 1024x1024, dragon is 512x512, trunk is 512x256. The embedded
  // procedural set in universe-falcon-tex.js is 1024x1024 throughout
  // and is only the fallback when a JPG is not in the repo.
  const expected = {
    stage1: ['assets/tex/falcon_s1.jpg', 0.62, 1024, 1024],
    stage2: ['assets/tex/falcon_s2.jpg', 0.5, 1024, 1024],
    dragon: ['assets/tex/falcon_dragon.jpg', 0.45, 512, 512],
    trunk: ['assets/tex/falcon_trunk.jpg', 0.6, 512, 256]
  };
  for (const [part, [file, roughness, w, h]] of Object.entries(expected)) {
    const entry = C3D.FALCON_TEXTURES[part];
    assert.equal(entry.file, file, part);
    assert.equal(entry.roughness, roughness, part);
    assert.equal(entry.metalness, 0.08, part);
    const url = new URL('../' + file, import.meta.url);
    let buffer, fromDisk = true;
    try {
      buffer = readFileSync(url);
    } catch {
      fromDisk = false;
      // Snapshot push is UTF-8 only: textures ship embedded as data
      // URIs in universe-falcon-tex.js when the JPG is not in repo.
      const texJs = readFileSync(new URL('../universe-falcon-tex.js', import.meta.url), 'utf8');
      const name = file.split('/').pop();
      const m = texJs.match(new RegExp("'" + name + "':'data:image/jpeg;base64,([A-Za-z0-9+/=]+)'"));
      assert.ok(m, part + ' embedded texture missing');
      buffer = Buffer.from(m[1], 'base64');
    }
    if (fromDisk) assert.deepEqual(jpegSize(buffer), { width: w, height: h }, part + ' real photo');
    else assert.deepEqual(jpegSize(buffer), { width: 1024, height: 1024 }, part + ' embedded');
    assert.ok(buffer.length > 10000, part + ' suspiciously small');
  }
});
