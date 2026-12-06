import test from 'node:test';
import assert from 'node:assert/strict';
import Core from '../universe-core.js';

const AU = Core.AU_M;
const EARTH_RADIUS = 6371000;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);
const vecNear = (actual, expected, tol, msg) => {
  assert.equal(actual.length, 3);
  for (let i = 0; i < 3; i += 1) near(actual[i], expected[i], tol, `${msg || ''} component ${i}`);
};

test('AU and light-year conversions use exact named constants', () => {
  assert.equal(Core.auToMeters(1), 149597870700);
  assert.equal(Core.metersToAU(AU), 1);
  assert.equal(Core.lightYearsToMeters(1), Core.LIGHT_YEAR_M);
  near(Core.metersToLightYears(Core.LIGHT_YEAR_M), 1, 1e-15);
  // One light-year is about 63241 AU.
  near(Core.lightYearsToAU(1), 63241.077, 0.01);
  near(Core.auToLightYears(Core.lightYearsToAU(1)), 1, 1e-12);
});

test('precision guard: double spacing at 1 AU and 1 light-year', () => {
  // AU lies between successive powers of two giving spacing 2^-15 m.
  assert.equal(Core.ulpOf(AU), Math.pow(2, -15));
  // A light-year lies in the binade where double spacing is 2 m.
  assert.equal(Core.ulpOf(Core.LIGHT_YEAR_M), 2);
  const atAu = Core.precisionAt(AU);
  assert.equal(atAu.doubleRelativeError, Number.EPSILON / 2);
  near(atAu.doubleAbsoluteError, Math.pow(2, -16), 0);
  // Single precision at 1 AU cannot resolve better than about 16 km,
  // which is why rendering needs a floating origin.
  assert.equal(atAu.singleUlp, 16384);
  assert.equal(Core.precisionGuard(AU, 0.001).ok, true);
  assert.equal(Core.precisionGuard(Core.LIGHT_YEAR_M, 0.001).ok, false);
  assert.ok(Core.precisionGuard(AU, 0.001).margin > 1);
});

test('Vec3 helpers and spherical coordinates roundtrip', () => {
  assert.deepEqual(Core.vCross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
  assert.equal(Core.vDot([1, 2, 3], [4, 5, 6]), 32);
  vecNear(Core.vNormalize([3, 4, 0]), [0.6, 0.8, 0], 1e-15);
  assert.equal(Core.Vec3.length([3, 4, 0]), 5);
  const p = [AU, AU / 2, -AU / 4];
  const s = Core.cartesianToSpherical(p);
  vecNear(Core.sphericalToCartesian(s.radius, s.latitude, s.longitude), p, 1e-3);
});

test('floating origin keeps render coordinates small at 1 AU', () => {
  const origin = Core.createFloatingOrigin();
  const camera = [AU, 0, 0];
  const shift = origin.rebaseIfNeeded(camera, 1000);
  assert.deepEqual(shift, [AU, 0, 0]);
  assert.deepEqual(origin.toRender(camera), [0, 0, 0]);
  const nearby = [AU + 500, -250, 125];
  const render = origin.toRender(nearby);
  assert.deepEqual(render, [500, -250, 125]);
  assert.ok(Core.vLength(render) < 1e4);
  assert.deepEqual(origin.fromRender(render), nearby);
  // Within the threshold no further rebase happens.
  assert.deepEqual(origin.rebaseIfNeeded([AU + 500, 0, 0], 1000), [0, 0, 0]);
  assert.deepEqual(origin.origin, [AU, 0, 0]);
});

test('rebase preserves world positions exactly', () => {
  const origin = Core.createFloatingOrigin();
  const positions = [
    [AU, 0, 0],
    [AU + 500, -250, 125],
    [AU - 999, 1, 2],
    [AU + 384400000, 100000, 0]
  ];
  const before = positions.map((p) => origin.fromRender(origin.toRender(p)));
  origin.rebaseIfNeeded([AU, 0, 0], 1000);
  const after = positions.map((p) => origin.fromRender(origin.toRender(p)));
  assert.deepEqual(after, positions);
  assert.deepEqual(after, before);
});

test('frame composition Sun > Earth > Moon > spacecraft', () => {
  const sun = Core.createFrame({ name: 'Sun' });
  const earth = sun.addChild({
    name: 'Earth', position: [AU, 0, 0], velocity: [0, 29780, 0]
  });
  const moon = earth.addChild({
    name: 'Moon', position: [384400000, 0, 0], velocity: [0, 1022, 0]
  });
  const craft = moon.addChild({
    name: 'spacecraft', position: [0, 100000, 0], velocity: [100, 0, 0]
  });
  vecNear(craft.worldPosition(), [AU + 384400000, 100000, 0], 1e-3);
  vecNear(craft.worldVelocity(), [100, 30802, 0], 1e-9);
  assert.equal(Core.commonAncestor(craft, moon), moon);
  assert.equal(Core.commonAncestor(craft, earth), earth);
  // Spacecraft origin expressed in the Moon frame is its offset, and
  // the Moon origin expressed in the spacecraft frame is the negation.
  vecNear(craft.transformPointTo(moon, [0, 0, 0]), [0, 100000, 0], 1e-9);
  vecNear(moon.transformPointTo(craft, [0, 0, 0]), [0, -100000, 0], 1e-9);
});

test('rotated frames compose and point transforms roundtrip', () => {
  const sun = Core.createFrame({ name: 'Sun' });
  const earth = sun.addChild({
    name: 'Earth',
    position: [AU, 0, 0],
    quaternion: Core.quatFromAxisAngle([0, 0, 1], Math.PI / 2)
  });
  const moon = earth.addChild({ name: 'Moon', position: [384400000, 0, 0] });
  const craft = moon.addChild({ name: 'spacecraft', position: [0, 100000, 0] });
  // Earth-local +x points along world +y after the quarter turn, and
  // the spacecraft offset along Moon-local +y points along world -x.
  vecNear(moon.worldPosition(), [AU, 384400000, 0], 1e-3);
  vecNear(craft.worldPosition(), [AU - 100000, 384400000, 0], 1e-3);
  const point = [10, -20, 30];
  const inSun = craft.transformPointTo(sun, point);
  vecNear(sun.transformPointTo(craft, inSun), point, 1e-3);
  const inEarth = craft.transformPointTo(earth, point);
  vecNear(earth.transformPointTo(craft, inEarth), point, 1e-9);
  // Directions rotate without translation.
  vecNear(craft.transformDirectionTo(sun, [1, 0, 0]), [0, 1, 0], 1e-12);
  vecNear(sun.transformDirectionTo(craft, [0, 1, 0]), [1, 0, 0], 1e-12);
});

test('quadtree refines deeper near the camera than far away', () => {
  const options = { maxDepth: 12, errorThreshold: 0.001, maxTiles: 4096 };
  const nearTiles = Core.selectTerrainTiles([EARTH_RADIUS + 100000, 0, 0], EARTH_RADIUS, options);
  const farTiles = Core.selectTerrainTiles([10 * EARTH_RADIUS, 0, 0], EARTH_RADIUS, options);
  const maxLevel = (tiles) => Math.max(...tiles.map((t) => t.level));
  assert.ok(maxLevel(nearTiles) > maxLevel(farTiles),
    `near level ${maxLevel(nearTiles)} should exceed far level ${maxLevel(farTiles)}`);
  assert.ok(maxLevel(nearTiles) >= 7);
  // The deepest near tiles sit near the sub-camera point.
  const deepest = nearTiles.filter((t) => t.level === maxLevel(nearTiles));
  assert.ok(deepest.some((t) => Core.vDot(t.centerDirection, [1, 0, 0]) > 0.99));
  for (const tile of nearTiles.concat(farTiles)) {
    assert.ok(tile.face >= 0 && tile.face < 6);
    assert.ok(tile.x >= 0 && tile.x < Math.pow(2, tile.level));
    assert.ok(tile.y >= 0 && tile.y < Math.pow(2, tile.level));
    assert.ok(tile.angularSize > 0 && tile.geometricError > 0);
    near(Core.vLength(tile.center), EARTH_RADIUS, 1e-6);
  }
});

test('quadtree tile count is bounded and selection is deterministic', () => {
  const camera = [EARTH_RADIUS + 100000, 0, 0];
  const options = { maxDepth: 20, errorThreshold: 1e-9, maxTiles: 512 };
  const tiles = Core.selectTerrainTiles(camera, EARTH_RADIUS, options);
  assert.ok(tiles.length <= 512, `count ${tiles.length} exceeds cap`);
  assert.ok(tiles.length > 400, `count ${tiles.length} should approach the cap`);
  const key = (list) => list.map((t) => [t.face, t.level, t.x, t.y]);
  assert.deepEqual(key(Core.selectTerrainTiles(camera, EARTH_RADIUS, options)), key(tiles));
});

test('quadtree culls the far side beyond the horizon', () => {
  const camera = [10 * EARTH_RADIUS, 0, 0];
  const tiles = Core.selectTerrainTiles(camera, EARTH_RADIUS,
    { maxDepth: 12, errorThreshold: 0.001, maxTiles: 4096 });
  const horizon = Core.horizonAngle(10 * EARTH_RADIUS, EARTH_RADIUS);
  near(horizon, Math.acos(0.1), 1e-15);
  for (const tile of tiles) {
    const centreAngle = Core.angleBetween(tile.centerDirection, [1, 0, 0]);
    assert.ok(centreAngle <= horizon + tile.angularSize / 2 + 1e-12,
      `tile beyond horizon: ${centreAngle} > ${horizon} + ${tile.angularSize / 2}`);
  }
  assert.ok(!tiles.some((t) => t.faceName === '-x'));
});

test('scene scale mapping is monotonic and continuous to interplanetary altitude', () => {
  const altitudes = [0, 10, 100, 1000, 12000, 100000, 420000, 384400000, AU];
  let previousScale = Infinity;
  let previousDistance = -Infinity;
  for (const altitude of altitudes) {
    const scale = Core.sceneScaleForAltitude(altitude);
    const distance = Core.altitudeToSceneDistance(altitude);
    assert.ok(scale < previousScale, `scale not decreasing at ${altitude}`);
    assert.ok(distance > previousDistance, `distance not increasing at ${altitude}`);
    previousScale = scale;
    previousDistance = distance;
    // Smooth inverse recovers the altitude.
    const recovered = Core.sceneDistanceToAltitude(distance);
    near(recovered, altitude, Math.max(1e-9, altitude * 1e-12));
    // A small altitude step changes the scale by a small fraction:
    // no jumps anywhere along the climb.
    const step = Math.max(1, altitude * 0.001);
    const stepped = Core.sceneScaleForAltitude(altitude + step);
    assert.ok(Math.abs(stepped - scale) / scale < 0.01,
      `scale jump at ${altitude}: ${scale} -> ${stepped}`);
  }
  assert.equal(Core.sceneScaleForAltitude(0), 1);
});

test('log-depth parameters stay ordered and continuous with altitude', () => {
  const altitudes = [0, 100, 12000, 100000, 420000, 384400000, AU];
  let previousNear = -Infinity;
  for (const altitude of altitudes) {
    const params = Core.logDepthParameters(altitude, EARTH_RADIUS);
    assert.ok(params.near > 0 && params.far > params.near);
    assert.ok(params.ratio > 1 && params.coefficient > 0);
    assert.ok(params.near >= previousNear);
    previousNear = params.near;
    const step = Math.max(1, altitude * 0.001);
    const stepped = Core.logDepthParameters(altitude + step, EARTH_RADIUS);
    assert.ok(Math.abs(stepped.near - params.near) / params.near < 0.01);
    assert.ok(Math.abs(stepped.far - params.far) / params.far < 0.01);
  }
});

test('curvature drop and horizon distance match known values', () => {
  // Surface drops about 7.85 cm below the tangent plane at 1 km.
  near(Core.curvatureDrop(1000, EARTH_RADIUS), 0.07848, 0.0001);
  // Eye height of 2 m puts the horizon about 5.05 km away.
  near(Core.horizonDistance(2, EARTH_RADIUS), 5048, 2);
  assert.equal(Core.curvatureDrop(0, EARTH_RADIUS), 0);
  assert.ok(Core.horizonDipAngle(100000, EARTH_RADIUS) > 0);
});

test('altitude bands label the climb from surface to interplanetary', () => {
  assert.equal(Core.altitudeBand(0), 'surface');
  assert.equal(Core.altitudeBand(5000), 'troposphere');
  assert.equal(Core.altitudeBand(30000), 'stratosphere');
  assert.equal(Core.altitudeBand(150000), 'space');
  assert.equal(Core.altitudeBand(420000), 'orbit');
  assert.equal(Core.altitudeBand(AU), 'interplanetary');
  assert.deepEqual(Core.BAND_NAMES,
    ['surface', 'troposphere', 'stratosphere', 'space', 'orbit', 'interplanetary']);
});

test('band hysteresis prevents oscillation and never switches scene', () => {
  const machine = Core.createAltitudeBandMachine(11000);
  assert.equal(machine.band(), 'troposphere');
  const results = [];
  // Crossing the boundary by less than the hysteresis margin holds.
  results.push(machine.update(12100));
  assert.equal(machine.band(), 'troposphere');
  results.push(machine.update(12700));
  assert.equal(machine.band(), 'stratosphere');
  // Hovering either side of the boundary cannot oscillate the band.
  for (const altitude of [11500, 12500, 11500, 12500, 11900, 12100]) {
    results.push(machine.update(altitude));
    assert.equal(machine.band(), 'stratosphere');
  }
  results.push(machine.update(11000));
  assert.equal(machine.band(), 'troposphere');
  for (const result of results) {
    assert.equal(result.sceneSwitch, false);
    assert.equal(result.continuous, true);
  }
  // A single large climb crosses every band without a scene switch.
  const jumper = Core.createAltitudeBandMachine(0);
  const jumped = jumper.update(AU);
  assert.equal(jumped.band, 'interplanetary');
  assert.equal(jumped.previousBand, 'surface');
  assert.equal(jumped.changed, true);
  assert.equal(jumped.sceneSwitch, false);
  assert.equal(jumper.update(0).band, 'surface');
});
