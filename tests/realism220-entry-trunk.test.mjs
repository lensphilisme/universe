// realism220 faults 1-2: entry/descent side-quarter default camera
// (wake + Earth/ocean in frame, chosen drag/eye view persists) and
// trunk visible through TEI/coast with rendered jettison separation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../lib/three-r180/build/three.core.js';
import Cam from '../universe-launch-cam.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);

test('return chase base: side-quarter at entry, wake axis across frame', () => {
  const up = [0, 1, 0], side = [0, 0, 1], flow = [7800, -900, 0]; // entry, mostly horizontal
  const out = Cam.returnChaseOffsetInto(flow, up, side, 24, [0, 0, 0]);
  assert.ok(Math.abs(len(out) - 24) < 1e-9, 'distance exact');
  const f = flow.map(v => v / len(flow));
  // Camera offset mostly sideways to the flow: angle to flow axis
  // well off the old flow-axis framing (~19/24 along flow).
  assert.ok(Math.abs(dot(out, f)) / 24 < 0.45, `flow-axis component ${dot(out, f) / 24}`);
  assert.ok(dot(out, side) / 24 > 0.3, 'side-quarter retained (moon226: above-side-front so Moon/Earth disc enters frame)');
  assert.ok(dot(out, up) > 0, 'above capsule plane: Earth below in frame');
});

test('return chase base: never below capsule under canopy or at contact', () => {
  const up = [0, 1, 0], side = [1, 0, 0];
  for (const speed of [0, 5, 30, 90, 180, 400, 1000, 7800]) {
    const out = Cam.returnChaseOffsetInto([0, -speed, 0], up, side, 24, [0, 0, 0]);
    assert.ok(dot(out, up) > 0, `speed ${speed}: camera above, ocean in lower frame`);
    assert.ok(Math.abs(len(out) - 24) < 1e-9);
  }
  // Contact (flow zeroed) equals the low-speed limit: no pop.
  const contact = Cam.returnChaseOffsetInto([0, 0, 0], up, side, 24, [0, 0, 0]);
  const slow = Cam.returnChaseOffsetInto([0, -1, 0], up, side, 24, [0, 0, 0]);
  assert.ok(len(contact.map((v, i) => v - slow[i])) < 0.01, 'continuous into contact');
  // Continuous across the whole speed range (no phase switch).
  let prev = null;
  for (let s = 0; s <= 8000; s += 100) {
    const out = Cam.returnChaseOffsetInto([s * 0.8, -s * 0.6, 0], up, side, 24, [0, 0, 0]);
    if (prev) assert.ok(len(out.map((v, i) => v - prev[i])) < 2.5, `step at ${s}`);
    prev = out;
  }
});

test('chosen view persists: drag/eye orbit applies on top of new base', () => {
  const orbit = { yaw: 1.1, pitch: -0.4, zoom: 1.7 };
  const base = Cam.returnChaseOffsetInto([7800, 0, 0], [0, 1, 0], [0, 0, 1], 24, [0, 0, 0]);
  const pos = [0, 0, 0], upOut = [0, 0, 0];
  Cam.orbitPoseInto(orbit, base, [0, 1, 0], orbit.yaw, orbit.pitch, orbit.zoom, pos, upOut);
  assert.ok(Math.abs(len(pos) - 24 * orbit.zoom) < 1e-6, 'chosen zoom preserved on new base');
  assert.ok(len(pos.map((v, i) => v - base[i] * orbit.zoom)) > 5, 'chosen yaw/pitch still move the camera');
  assert.deepEqual(orbit, { yaw: 1.1, pitch: -0.4, zoom: 1.7 }, 'orbit object untouched');
  // Wiring: simulation-app base + destinationCabinCamera orbit layer.
  const app = read('simulation-app.js');
  assert.ok(app.includes('_returnChaseBase(flow,up,side,distance)'));
  assert.ok(!app.includes('addScaledVector(_camAxis,19)'), 'flow-axis camera gone');
  assert.ok(!app.includes('addScaledVector(nose,19)'), 'nose-axis coast camera gone');
  assert.ok(app.includes('LC.orbitPoseInto(cv,_baseArr114'), 'drag/eye layer still applied after base');
});

// --- trunk visual -------------------------------------------------
globalThis.UniverseVehicleDetail = {
  dragonSection: (TT, upper) => ({
    root: upper, inv: new TT.Matrix4(), center: { x: 0, z: 0 }, y: 0,
    bounds: { min: { x: -2, y: -4, z: -2 }, max: { x: 2, y: 3, z: 2 } },
    source: 'capsule mesh minimum',
  }),
};
await import('../universe-return-visual.js');
const V = globalThis.UniverseReturnVisual;

function fakeCapsule() {
  const body = new T.Group(); body.name = 'Falcon9Crew_DragonExterior';
  const mat = () => new T.MeshStandardMaterial({ color: 0xcccccc });
  const box = (name, w, h, d, y) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat());
    m.name = name; m.position.y = y; body.add(m); return m;
  };
  const capsule = box('dragon_capsule_surface', 3.7, 3, 3.7, 1.5);
  const shield = box('V60_visual_heatshield_surface', 3.7, 0.2, 3.7, 0.1);
  const trunk = box('trunk_shell', 3.7, 2.5, 3.7, -1.6);
  const solar = box('trunk_solar_fin', 0.1, 2.2, 1.8, -1.6);
  const merged = box('dragon_outer_surface_A_panel', 3.7, 5.5, 3.7, -0.2); // spans shield plane
  body.updateMatrixWorld(true);
  return { body, capsule, shield, trunk, solar, merged, mergedGeo: merged.geometry };
}
const snap = over => ({
  t: 100, phase: 'capsule', shieldRemaining: 1, stain: 0, glow: 0,
  speedRel: 0, altitude: 400000, densityKgM3: 0, qPa: 0, heatWm2: 0,
  trunkJettisoned: false, separatedTrunk: null, ...over,
});

test('trunk+solar visible through coast/TEI until jettison event', () => {
  const f = fakeCapsule();
  const visual = V.attach(T, f.body);
  assert.ok(visual);
  visual.set(snap());
  assert.equal(f.trunk.visible, true, 'attached trunk shown in coast');
  assert.equal(f.solar.visible, true, 'solar fin shown');
  assert.equal(f.merged.geometry, f.mergedGeo, 'merged shell unclipped while trunk attached');
  assert.equal(visual.detachedRoot.visible, false);
  assert.equal(visual.report().trunk.attached, true);
});

test('jettison hides attached trunk and poses separated trunk drifting away', () => {
  const f = fakeCapsule();
  const visual = V.attach(T, f.body);
  visual.set(snap());
  // Just separated: 0.5 m/s radial seed, a few metres behind/below.
  visual.set(snap({
    trunkJettisoned: true,
    separatedTrunk: { kind: 'trunk', phase: 'falling', ageS: 0, relativeM: [0, -3, 0] },
  }));
  assert.equal(f.trunk.visible, false, 'attached trunk gone after jettison');
  assert.notEqual(f.merged.geometry, f.mergedGeo, 'shell clipped at shield plane');
  assert.equal(visual.detachedRoot.visible, true, 'separated trunk rendered');
  assert.ok(Math.abs(visual.detachedRoot.position.y + 3) < 1e-6, 'posed at real relative offset');
  assert.equal(visual.report().trunk.separatedVisible, true);
  assert.equal(visual.report().trunk.separatedDistM, 3);
  // Drifts further, still rendered; tumble about its own centre.
  visual.set(snap({
    trunkJettisoned: true,
    separatedTrunk: { kind: 'trunk', phase: 'falling', ageS: 20, relativeM: [4, -40, 2] },
  }));
  assert.equal(visual.detachedRoot.visible, true);
  assert.ok(visual.detachedRoot.quaternion.angleTo(new T.Quaternion()) > 0.5, 'tumbling');
  // Burned / far: fades by physics/distance, not at jettison.
  visual.set(snap({
    trunkJettisoned: true,
    separatedTrunk: { kind: 'trunk', phase: 'burned', ageS: 60, relativeM: [0, -100, 0] },
  }));
  assert.equal(visual.detachedRoot.visible, false, 'burned trunk gone');
  visual.set(snap({
    trunkJettisoned: true,
    separatedTrunk: { kind: 'service', phase: 'falling', ageS: 600, relativeM: [0, -5000, 0] },
  }));
  assert.equal(visual.detachedRoot.visible, false, 'far trunk subpixel-hidden');
  // New flight / reset: trunk back on, shell restored.
  visual.set(snap());
  assert.equal(f.trunk.visible, true);
  assert.equal(f.merged.geometry, f.mergedGeo);
  assert.equal(visual.detachedRoot.visible, false);
});

// --- snapshot passthrough + cold cache ----------------------------
test('physicalReturnSnapshot carries trunk state; cold key cannot freeze jettison', () => {
  const src = read('lunx-model.js');
  const slice = src.slice(src.indexOf('function physicalReturnSnapshot'),
    src.indexOf('function clipFractions'));
  const fn = new Function('window', 'clamp01',
    slice + ';return {physicalReturnSnapshot, coldPoseKey220};');
  const { physicalReturnSnapshot, coldPoseKey220 } = fn({}, x => Math.max(0, Math.min(1, x)));
  const state = {
    elapsed: 5000, p: [1000, 2000, 3000], v: [0, 0, 0], air: null, load: 0,
    returnVehicle: {
      type: 'dragon-earth', phase: 'capsule', phaseTime: 0, bankRad: 0,
      shieldRemaining: 1, trunkJettisoned: true, canopy: {},
    },
    componentAssemblies: {
      separated: [{ kind: 'trunk', phase: 'falling', ageS: 12, positionM: [1000, 1960, 3005] }],
    },
  };
  const s = physicalReturnSnapshot(state);
  assert.equal(s.trunkJettisoned, true);
  assert.deepEqual(s.separatedTrunk.relativeM, [0, -40, 5]);
  assert.equal(coldPoseKey220(s), null, 'no cold cache while separated trunk near');
  assert.equal(coldPoseKey220({ trunkJettisoned: false }), 'cold-attached');
  assert.equal(coldPoseKey220({ trunkJettisoned: true }), 'cold-jettisoned');
  assert.equal(coldPoseKey220({
    trunkJettisoned: true,
    separatedTrunk: { phase: 'falling', relativeM: [0, -5000, 0] },
  }), 'cold-jettisoned');
  // Launch-route solver snapshot also reports the event.
  assert.ok(read('universe-dragon-return.js').includes('trunkJettisoned,separatedTrunk:null'));
});
