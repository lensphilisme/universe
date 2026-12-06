import test from 'node:test';
import assert from 'node:assert/strict';
import Scene from '../universe-scene.js';
import Core from '../universe-core.js';

const AU = Core.AU_M;
const R_EARTH = 6371000;
const OMEGA_EARTH = 7.2921159e-5; // rad/s
const MOON_DISTANCE = 384400000;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);
const vecNear = (actual, expected, tol, msg) => {
  assert.equal(actual.length, 3);
  for (let i = 0; i < 3; i += 1) near(actual[i], expected[i], tol, `${msg || ''} component ${i}`);
};

function earthMoonScene() {
  const scene = Scene.createScene();
  scene.registerBody({
    id: 'earth', radiusM: R_EARTH, rotationRate: OMEGA_EARTH, position: [0, 0, 0]
  });
  scene.registerBody({
    id: 'moon', radiusM: 1737400, rotationRate: 2.6617e-6,
    parent: { body: 'earth', frame: 'inertial' },
    position: [MOON_DISTANCE, 0, 0], velocity: [0, 1022, 0]
  });
  return scene;
}

test('bands are surface/atmosphere/orbit/deep with core-matching boundaries', () => {
  assert.deepEqual(Scene.BAND_NAMES, ['surface', 'atmosphere', 'orbit', 'deep']);
  assert.deepEqual(Scene.BAND_BOUNDARIES_M, [1000, 100000, 1500000000]);
  assert.equal(Scene.altitudeBand(0), 'surface');
  assert.equal(Scene.altitudeBand(50000), 'atmosphere');
  assert.equal(Scene.altitudeBand(400000), 'orbit'); // ISS-like altitude
  assert.equal(Scene.altitudeBand(MOON_DISTANCE), 'orbit'); // Moon stays in orbit band
  assert.equal(Scene.altitudeBand(2e9), 'deep');
  assert.equal(Scene.altitudeBand(-100), 'surface');
});

test('band hysteresis: hovering on a boundary does not flap', () => {
  const bands = Scene.createAltitudeBands(0);
  assert.equal(bands.band(), 'surface');
  // Oscillate across the 1 km boundary inside the 5% hysteresis zone.
  for (const alt of [1010, 990, 1040, 960, 1000]) {
    const r = bands.update(alt);
    assert.equal(r.band, 'surface', `alt ${alt}`);
    assert.equal(r.changed, false);
    assert.equal(r.sceneSwitch, false);
  }
  assert.equal(bands.update(1051).band, 'atmosphere'); // past 1000 * 1.05
  for (const alt of [990, 1010, 960]) {
    assert.equal(bands.update(alt).band, 'atmosphere', `alt ${alt}`);
  }
  assert.equal(bands.update(949).band, 'surface'); // below 1000 * 0.95
  // A fast climb crosses several bands in one update, still no switch.
  const jump = bands.update(2e9);
  assert.equal(jump.band, 'deep');
  assert.equal(jump.previousBand, 'surface');
  assert.equal(jump.sceneSwitch, false);
  assert.equal(jump.continuous, true);
});

test('body-fixed pad carries inertial surface velocity omega x r', () => {
  const scene = earthMoonScene();
  scene.registerObject({
    id: 'pad', parent: { body: 'earth', frame: 'fixed' }, position: [R_EARTH, 0, 0]
  });
  vecNear(scene.worldPosition('pad'), [R_EARTH, 0, 0], 1e-9);
  // Equatorial surface speed: omega * R, tangential (+y for +z spin).
  vecNear(scene.worldVelocity('pad'), [0, OMEGA_EARTH * R_EARTH, 0], 1e-9);
  near(Core.vLength(scene.worldVelocity('pad')), 464.58, 0.01);
  // A point at latitude 60 in the fixed frame moves at omega*R*cos(60).
  const lat = Math.PI / 3;
  scene.registerObject({
    id: 'site60', parent: { body: 'earth', frame: 'fixed' },
    position: [R_EARTH * Math.cos(lat), 0, R_EARTH * Math.sin(lat)]
  });
  near(Core.vLength(scene.worldVelocity('site60')), OMEGA_EARTH * R_EARTH * 0.5, 1e-6);
  // After a quarter rotation the pad has moved with the Earth.
  scene.setTime((Math.PI / 2) / OMEGA_EARTH);
  vecNear(scene.worldPosition('pad'), [0, R_EARTH, 0], 1e-3);
  vecNear(scene.worldVelocity('pad'), [-OMEGA_EARTH * R_EARTH, 0, 0], 1e-6);
});

test('hierarchical frames compose position and velocity', () => {
  const scene = earthMoonScene();
  // Station in Earth-inertial, spinning slowly; craft docked offset.
  scene.registerObject({
    id: 'station', parent: { body: 'earth', frame: 'inertial' },
    position: [R_EARTH + 400000, 0, 0], velocity: [0, 7660, 0],
    angularVelocity: [0, 0, 0.01]
  });
  scene.registerObject({
    id: 'docked', parent: 'station', position: [100, 0, 0], velocity: [0, 0, 0]
  });
  vecNear(scene.worldPosition('docked'), [R_EARTH + 400100, 0, 0], 1e-9);
  // Station velocity plus omega_station x offset = 0.01 * 100 = 1 m/s in +y.
  vecNear(scene.worldVelocity('docked'), [0, 7661, 0], 1e-9);
  // Moon-fixed object: Moon orbital velocity plus lunar surface spin.
  scene.registerObject({
    id: 'lunar-base', parent: { body: 'moon', frame: 'fixed' },
    position: [1737400, 0, 0]
  });
  vecNear(scene.worldPosition('lunar-base'), [MOON_DISTANCE + 1737400, 0, 0], 1e-6);
  vecNear(scene.worldVelocity('lunar-base'), [0, 1022 + 2.6617e-6 * 1737400, 0], 1e-6);
  // Point transforms between frames roundtrip.
  const p = [10, -20, 30];
  const inMoon = scene.transformPoint('docked', 'moon:fixed', p);
  vecNear(scene.transformPoint('moon:fixed', 'docked', inMoon), p, 1e-6);
});

test('floating origin: render coordinates stay small at 1 AU, world exact', () => {
  const scene = Scene.createScene();
  scene.registerBody({ id: 'earth', radiusM: R_EARTH, position: [AU, 0, 0] });
  scene.registerObject({
    id: 'craft', parent: { body: 'earth', frame: 'inertial' },
    position: [R_EARTH + 400000, 1000, -500], velocity: [0, 7660, 0]
  });
  const worldBefore = scene.worldPosition('craft');
  const velBefore = scene.worldVelocity('craft');
  const result = scene.update({ cameraPosition: worldBefore });
  assert.equal(result.rebased, true);
  assert.deepEqual(result.cameraRenderPosition, [0, 0, 0]);
  const t = scene.renderTransform('craft');
  assert.ok(Core.vLength(t.position) < 1e4, 'render position is small');
  // Rebasing moved only the origin: world state is bit-identical.
  assert.deepEqual(scene.worldPosition('craft'), worldBefore);
  assert.deepEqual(scene.worldVelocity('craft'), velBefore);
  vecNear(scene.worldFromRender(t.position), worldBefore, 1e-3);
  // Within the threshold, no further rebase.
  const again = scene.update({ cameraPosition: Core.vAdd(worldBefore, [500, 0, 0]) });
  assert.equal(again.rebased, false);
  assert.deepEqual(again.originShift, [0, 0, 0]);
});

test('camera-relative transform and render matrix', () => {
  const scene = earthMoonScene();
  scene.registerObject({
    id: 'craft', parent: { body: 'earth', frame: 'inertial' },
    position: [R_EARTH + 400000, 0, 0],
    quaternion: Core.quatFromAxisAngle([0, 0, 1], Math.PI / 2)
  });
  // Camera 1000 m behind the craft along +x, looking down -x in world
  // (camera-local +z maps to world +x after a -90 degree z rotation
  // composed... use identity camera first for exact expectations).
  scene.setCameraState({ position: [R_EARTH + 401000, 0, 0] });
  scene.update();
  const t = scene.renderTransform('craft');
  vecNear(t.cameraRelativePosition, [-1000, 0, 0], 1e-9);
  vecNear(t.cameraSpacePosition, [-1000, 0, 0], 1e-9);
  // Rotate camera 90 degrees about z: world -x is camera-space -y... 
  // q maps camera-local to world; camera-space = q^-1 * relative.
  scene.setCameraState({ quaternion: Core.quatFromAxisAngle([0, 0, 1], Math.PI / 2) });
  vecNear(scene.renderTransform('craft').cameraSpacePosition, [0, 1000, 0], 1e-6);
  // Matrix: translation is the render position; rotation columns are
  // the craft axes (local +x points along world +y after the turn).
  const m = scene.renderMatrix('craft');
  assert.equal(m.length, 16);
  vecNear([m[12], m[13], m[14]], t.position, 0);
  vecNear([m[0], m[1], m[2]], [0, 1, 0], 1e-12);
  vecNear([m[4], m[5], m[6]], [-1, 0, 0], 1e-12);
  vecNear([m[8], m[9], m[10]], [0, 0, 1], 1e-12);
  assert.equal(m[15], 1);
});

test('reparenting Earth-fixed -> inertial -> Moon-fixed preserves world state', () => {
  const scene = earthMoonScene();
  scene.setTime(3600); // Earth and Moon frames rotated from epoch
  scene.registerObject({
    id: 'craft', parent: { body: 'earth', frame: 'fixed' },
    position: [R_EARTH, 0, 0], velocity: [100, 200, 0],
    quaternion: Core.quatFromAxisAngle([1, 0, 0], 0.3)
  });
  for (const target of [
    { body: 'earth', frame: 'inertial' },
    { body: 'moon', frame: 'inertial' },
    { body: 'moon', frame: 'fixed' },
    'inertial'
  ]) {
    const posBefore = scene.worldPosition('craft');
    const velBefore = scene.worldVelocity('craft');
    const quatBefore = scene.worldQuaternion('craft');
    scene.reparentObject('craft', target);
    vecNear(scene.worldPosition('craft'), posBefore, 1e-6, `position -> ${JSON.stringify(target)}`);
    vecNear(scene.worldVelocity('craft'), velBefore, 1e-6, `velocity -> ${JSON.stringify(target)}`);
    const quatAfter = scene.worldQuaternion('craft');
    const dot = Math.abs(quatBefore.reduce((s, v, i) => s + v * quatAfter[i], 0));
    near(dot, 1, 1e-12, 'orientation preserved up to sign');
  }
  assert.equal(scene.describe('craft').parentId, 'inertial');
  // Cycle and body reparenting are refused.
  scene.registerObject({ id: 'child', parent: 'craft' });
  assert.throws(() => scene.reparentObject('craft', 'child'), /cycle/);
  assert.throws(() => scene.reparentObject('earth:fixed', 'inertial'), /cannot be reparented/);
});

test('ground -> orbit -> Moon -> deep ascent is continuous across bands', () => {
  const scene = earthMoonScene();
  scene.registerObject({
    id: 'craft', parent: { body: 'earth', frame: 'inertial' },
    position: [R_EARTH, 0, 0], velocity: [0, OMEGA_EARTH * R_EARTH, 0],
    integrate: false
  });
  scene.setCameraState({ followId: 'craft' });
  const registrySize = scene.listIds().length;

  // Analytic ascent profile: radius grows exponentially from the
  // surface past the Moon to deep space while the angle sweeps.
  // p(t) = R(t) [cos wt, sin wt, 0], R = R_EARTH * exp(k t).
  const T = 10000;
  const steps = 4000;
  const dt = T / steps;
  const k = Math.log(2.1e9 / R_EARTH) / T;
  const w = 2e-4;
  const posAt = (t) => {
    const R = R_EARTH * Math.exp(k * t);
    return [R * Math.cos(w * t), R * Math.sin(w * t), 0];
  };
  const velAt = (t) => {
    const R = R_EARTH * Math.exp(k * t);
    const rDot = k * R;
    return [
      rDot * Math.cos(w * t) - R * w * Math.sin(w * t),
      rDot * Math.sin(w * t) + R * w * Math.cos(w * t),
      0
    ];
  };

  const bandsSeen = [];
  let transitions = 0;
  let rebases = 0;
  let prevPos = null;
  let prevVel = null;
  for (let i = 0; i <= steps; i += 1) {
    const t = i * dt;
    scene.setObjectState('craft', { position: posAt(t), velocity: velAt(t) });
    const velBeforeUpdate = scene.worldVelocity('craft');
    const result = scene.update();
    // update() itself never touches craft state, band change or not.
    assert.deepEqual(scene.worldVelocity('craft'), velBeforeUpdate);
    assert.equal(result.sceneSwitch, false);
    assert.equal(result.continuous, true);
    assert.equal(scene.listIds().length, registrySize);
    if (result.bandChanged) transitions += 1;
    if (result.rebased) rebases += 1;
    if (bandsSeen[bandsSeen.length - 1] !== result.band) bandsSeen.push(result.band);
    const pos = scene.worldPosition('craft');
    const vel = scene.worldVelocity('craft');
    if (prevPos) {
      const step = Core.vSub(pos, prevPos);
      const stepLen = Core.vLength(step);
      const expected = Core.vScale(velAt(t - dt / 2), dt);
      // No jump: the step matches the integrated velocity, and is
      // never larger than the speed allows.
      const err = Core.vLength(Core.vSub(step, expected));
      assert.ok(err <= 1e-5 * stepLen + 1e-6,
        `step ${i}: displacement error ${err} m over ${stepLen} m`);
      assert.ok(stepLen <= Core.vLength(prevVel) * dt * 1.05 + 1,
        `step ${i}: position jump ${stepLen} m`);
      // Velocity itself evolves smoothly (no reset at band edges).
      const dv = Core.vLength(Core.vSub(vel, prevVel));
      assert.ok(dv <= Core.vLength(vel) * 0.01 + 1, `step ${i}: velocity jump ${dv}`);
    }
    // Render position stays single-precision friendly throughout.
    assert.ok(Core.vLength(scene.renderTransform('craft').position) <=
      scene.rebaseThresholdM + 1);
    prevPos = pos;
    prevVel = vel;
  }
  assert.deepEqual(bandsSeen, ['surface', 'atmosphere', 'orbit', 'deep']);
  assert.equal(transitions, 3);
  assert.ok(rebases > 0, 'floating origin rebased during ascent');
  // Final altitude is past the Moon, in the deep band, same scene.
  assert.ok(scene.altitudeOf(scene.worldPosition('craft')) > MOON_DISTANCE);
  assert.equal(scene.band(), 'deep');
});

test('advance integrates free objects and body rotation, clock only otherwise', () => {
  const scene = earthMoonScene();
  scene.registerObject({
    id: 'pad', parent: { body: 'earth', frame: 'fixed' }, position: [R_EARTH, 0, 0]
  });
  scene.registerObject({
    id: 'probe', parent: 'inertial', position: [0, 0, 0], velocity: [10, -5, 2],
    angularVelocity: [0, 0, Math.PI / 2]
  });
  scene.registerObject({
    id: 'owned', parent: 'inertial', position: [1, 2, 3], velocity: [100, 0, 0],
    integrate: false
  });
  scene.advance(1);
  vecNear(scene.worldPosition('probe'), [10, -5, 2], 1e-12);
  // Spun 90 degrees about z in one second.
  const rotated = Core.quatRotate(scene.worldQuaternion('probe'), [1, 0, 0]);
  vecNear(rotated, [0, 1, 0], 1e-6);
  // Physics-owned object did not move; pad rotated with the Earth.
  vecNear(scene.worldPosition('owned'), [1, 2, 3], 0);
  const padAngle = Math.atan2(scene.worldPosition('pad')[1], scene.worldPosition('pad')[0]);
  near(padAngle, OMEGA_EARTH, 1e-12);
  assert.equal(scene.time, 1);
});

test('altitude follows the focus body; camera follow tracks a node', () => {
  const scene = earthMoonScene();
  scene.registerObject({
    id: 'lander', parent: { body: 'moon', frame: 'fixed' }, position: [1737400 + 100, 0, 0]
  });
  scene.setFocusBody('moon');
  near(scene.altitudeOf(scene.worldPosition('lander')), 100, 1e-6);
  scene.setCameraState({ followId: 'lander', followOffset: [0, 0, 50] });
  const result = scene.update();
  assert.equal(result.band, 'surface');
  near(result.altitudeM, Math.hypot(1737500, 50) - 1737400, 1e-6);
  vecNear(result.cameraRenderPosition, [0, 0, 0], 0);
  assert.throws(() => scene.setFocusBody('pluto'), /unknown body/);
});

test('registry validation and removal rules', () => {
  const scene = earthMoonScene();
  scene.registerObject({ id: 'a', parent: 'inertial' });
  scene.registerObject({ id: 'b', parent: 'a' });
  assert.throws(() => scene.registerObject({ id: 'a' }), /duplicate/);
  assert.throws(() => scene.registerObject({ id: 'c', parent: 'nope' }), /unknown parent/);
  assert.throws(() => scene.registerBody({ id: 'earth' }), /duplicate body/);
  assert.throws(() => scene.worldPosition('nope'), /unknown id/);
  assert.throws(() => scene.unregister('a'), /still has children/);
  assert.throws(() => scene.unregister('earth:fixed'), /removeBody/);
  assert.throws(() => scene.removeBody('earth'), /still has child/);
  scene.unregister('a', { cascade: true });
  assert.equal(scene.has('a'), false);
  assert.equal(scene.has('b'), false);
  scene.removeBody('moon', { cascade: true });
  assert.equal(scene.hasBody('moon'), false);
  assert.deepEqual(scene.listBodies(), ['earth']);
  assert.throws(() => scene.registerObject({ id: 'x', position: [0, 0] }), /three-element/);
});
