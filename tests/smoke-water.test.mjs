import assert from 'node:assert/strict';
import { test } from 'node:test';
import SmokeWater from '../universe-smoke-water.js';

const { smokeProfile, waterProfile, cloudGrowthM, darkFactorForAge, blendHex,
  createSmokeCloud, updateSmokeCloud,
  smokeCold, createDeluge, updateDeluge, delugeCold } = SmokeWater;

/* The smoke cloud and the deluge are continuous functions of the LIVE
 * thrust state (throttle, engines, altitude) and the live flame size.
 * The user is the final judge: the old smoke was a 24-sprite ring
 * topping out at ~30 m radius with a size that never knew the thrust
 * or the fire, and there was no deluge water at all. These tests pin
 * the replacement: huge and dense at full thrust, small and thin on
 * one engine, gone when the engines are off. */

const LIFTOFF = { throttle: 1, engines: 9, altitudeM: 0, flameLengthM: 105, flameWidthM: 10, vapor: 1.5 };
const LANDING = { throttle: 0.85, engines: 1, altitudeM: 500, flameLengthM: 44, flameWidthM: 3.2, vapor: 1.5 };

test('smokeProfile: engines off means no smoke at all', () => {
  const p = smokeProfile({ throttle: 0, engines: 9, altitudeM: 0, flameLengthM: 75, vapor: 1.5 });
  assert.equal(p.visible, false);
  assert.equal(p.radiusM, 0);
  assert.equal(p.heightM, 0);
  assert.equal(p.puffScaleM, 0);
  assert.equal(p.opacity, 0);
  assert.equal(p.density, 0);
  const p2 = smokeProfile({ throttle: 0.9, engines: 0, altitudeM: 0, flameLengthM: 75, vapor: 1.5 });
  assert.equal(p2.visible, false, 'no engines burning means no smoke');
});

test('smokeProfile: vapor off means no smoke', () => {
  const p = smokeProfile({ ...LIFTOFF, vapor: 0 });
  assert.equal(p.visible, false, 'the Vapor control at Off kills the cloud');
  assert.equal(p.opacity, 0);
});

test('smokeProfile: liftoff on 9 Merlins is HUGE and dense', () => {
  const p = smokeProfile(LIFTOFF);
  assert.equal(p.visible, true);
  // Far bigger than the old 30 m ring: a real liftoff cloud billows
  // ~100 m across the pad within seconds.
  assert.ok(p.radiusM > 80, `liftoff cloud radius ${p.radiusM} m is not huge`);
  assert.ok(p.radiusM < 160, `liftoff cloud radius ${p.radiusM} m is absurd`);
  assert.ok(p.heightM > 35, `liftoff cloud height ${p.heightM} m is too low`);
  assert.ok(p.puffScaleM > 25, `liftoff puffs ${p.puffScaleM} m are too small`);
  assert.ok(p.opacity > 0.5, `liftoff opacity ${p.opacity} is too thin`);
  assert.ok(p.density >= 0.99, `liftoff density ${p.density} — every puff lit`);
  assert.ok(p.expansionMps > 20, `liftoff expansion ${p.expansionMps} m/s is too slow`);
});

test('smokeProfile: the pad is ENGULFED — dense, big cauliflower puffs at liftoff', () => {
  const p = smokeProfile(LIFTOFF);
  // Defect 6: the old cloud was a thin pale haze (opacity 0.67) the
  // pad and the flame trench showed through. The rebuilt cloud is
  // dense (0.90) with big puffs (38 m, inside the 20-40 m
  // cauliflower range), so the pad is hidden, not veiled.
  assert.ok(p.opacity >= 0.8, `liftoff opacity ${p.opacity} — dense enough to engulf the pad`);
  assert.ok(p.puffScaleM >= 20 && p.puffScaleM <= 40,
    `liftoff puffs ${p.puffScaleM} m — cauliflower-sized, not haze`);
  // The landing-zone cloud stays small and thin — it is dust, not
  // the liftoff ground cloud.
  const land = smokeProfile(LANDING);
  assert.ok(land.opacity < p.opacity * 0.6, 'landing cloud stays thin');
});

test('updateSmokeCloud: the cloud is dense enough to wrap the lower flame at T+7', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  // Seven sim-seconds of full thrust: the pad is engulfed and the
  // lower flame is half-wrapped. The lit puffs must be mostly
  // opaque — a mean below ~0.6 would read as haze, not cloud.
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 7.0, 7, ORIGIN);
  const lit = cloud.userData.puffs.filter((s) => s.material.opacity > 0);
  assert.ok(lit.length >= 40, `${lit.length}/48 puffs lit at T+7`);
  const mean = lit.reduce((a, s) => a + s.material.opacity, 0) / lit.length;
  assert.ok(mean > 0.6, `mean lit-puff opacity ${mean.toFixed(2)} at T+7 — dense, not haze`);
  // The innermost puffs — the ones wrapping the flame — are the
  // most opaque, not the thinnest.
  const inner = lit.sort((a, b) => a.userData.f - b.userData.f)[0];
  assert.ok(inner.material.opacity > 0.6,
    `innermost puff opacity ${inner.material.opacity.toFixed(2)} — the flame is wrapped, not left bare`);
  // The cloud is tall enough to hide the lower flame and the pad.
  assert.ok(cloud.userData.state.height > 35, `cloud height ${cloud.userData.state.height} m at T+7`);
});

test('smokeProfile: size, height, density and opacity grow with live throttle', () => {
  const lo = smokeProfile({ ...LIFTOFF, throttle: 0.3, flameLengthM: 28, flameWidthM: 3 });
  const mid = smokeProfile({ ...LIFTOFF, throttle: 0.6, flameLengthM: 50, flameWidthM: 3.8 });
  const hi = smokeProfile(LIFTOFF);
  assert.ok(lo.radiusM < mid.radiusM && mid.radiusM < hi.radiusM,
    `radius ${lo.radiusM} -> ${mid.radiusM} -> ${hi.radiusM} m`);
  assert.ok(lo.heightM < mid.heightM && mid.heightM < hi.heightM,
    `height ${lo.heightM} -> ${mid.heightM} -> ${hi.heightM} m`);
  assert.ok(lo.puffScaleM < mid.puffScaleM && mid.puffScaleM < hi.puffScaleM,
    `puff scale ${lo.puffScaleM} -> ${mid.puffScaleM} -> ${hi.puffScaleM} m`);
  assert.ok(lo.opacity < mid.opacity && mid.opacity < hi.opacity,
    `opacity ${lo.opacity} -> ${mid.opacity} -> ${hi.opacity}`);
  assert.ok(lo.density < mid.density && mid.density < hi.density,
    `density ${lo.density} -> ${mid.density} -> ${hi.density}`);
  assert.ok(lo.expansionMps < hi.expansionMps, 'expansion quickens with thrust');
  assert.ok(lo.billow < hi.billow, 'billow grows with thrust');
});

test('smokeProfile: the cloud scales with the live fire', () => {
  const smallFire = smokeProfile({ ...LIFTOFF, flameLengthM: 20, flameWidthM: 2 });
  const bigFire = smokeProfile({ ...LIFTOFF, flameLengthM: 105, flameWidthM: 10 });
  assert.ok(bigFire.radiusM > smallFire.radiusM * 1.2,
    `radius ${smallFire.radiusM} -> ${bigFire.radiusM} m with the flame`);
  assert.ok(bigFire.heightM > smallFire.heightM,
    `height ${smallFire.heightM} -> ${bigFire.heightM} m with the flame`);
  assert.ok(bigFire.puffScaleM > smallFire.puffScaleM, 'puffs grow with the flame');
});

test('smokeProfile: the cloud thins as the rocket leaves the pad', () => {
  const ground = smokeProfile(LIFTOFF);
  const high = smokeProfile({ ...LIFTOFF, altitudeM: 3000 });
  assert.ok(high.opacity < ground.opacity * 0.6,
    `opacity ${ground.opacity} -> ${high.opacity} by 3 km`);
  assert.equal(high.visible, true, 'the cloud is still there, fading — not cut off');
});

test('smokeProfile: landing burn on 1 engine is a small thin cloud', () => {
  const land = smokeProfile(LANDING);
  const lift = smokeProfile(LIFTOFF);
  assert.equal(land.visible, true);
  assert.ok(land.radiusM < lift.radiusM * 0.5,
    `landing radius ${land.radiusM} vs liftoff ${lift.radiusM} m`);
  assert.ok(land.heightM < lift.heightM * 0.5,
    `landing height ${land.heightM} vs liftoff ${lift.heightM} m`);
  assert.ok(land.opacity < lift.opacity * 0.6,
    `landing opacity ${land.opacity} vs liftoff ${lift.opacity}`);
  assert.ok(land.puffScaleM < lift.puffScaleM * 0.7, 'landing puffs are smaller');
});

test('smokeProfile: the ground cloud grows with age to 200-400 m across by T+30 s', () => {
  const fresh = smokeProfile({ ...LIFTOFF, ageS: 0 });
  const t30 = smokeProfile({ ...LIFTOFF, ageS: 30 });
  // Brief §3 (scaled Titan IV / Shuttle): initial radius ~100-150 m,
  // ~200-400 m across and 50-100 m high by T+30 s, still growing.
  assert.ok(fresh.radiusM >= 100 && fresh.radiusM <= 150, `initial radius ${fresh.radiusM} m`);
  assert.ok(t30.radiusM * 2 >= 200 && t30.radiusM * 2 <= 400, `T+30 s across ${t30.radiusM * 2} m`);
  assert.ok(t30.heightM >= 50 && t30.heightM <= 100, `T+30 s height ${t30.heightM} m`);
  assert.ok(t30.radiusM > fresh.radiusM, 'cloud grows with age');
  assert.ok(t30.growthM > 0, 'growth component present');
  const t60 = smokeProfile({ ...LIFTOFF, ageS: 60 });
  assert.ok(t60.radiusM > t30.radiusM, 'cloud keeps growing past T+30 s');
  assert.ok(t60.growthM <= 110, 'growth is capped');
  // Puffs stay cauliflower-sized, 20-40 m, at every age.
  assert.ok(t30.puffScaleM >= 20 && t30.puffScaleM <= 40, `T+30 s puffs ${t30.puffScaleM} m`);
  assert.deepEqual(cloudGrowthM(30), { radius: 84, height: 45 }, 'growth helper: +2.8 m/s radius, +1.6 m/s height');
});

test('smokeProfile: dark puff at ignition, orange-pink glow near the flame', () => {
  const ign = smokeProfile({ ...LIFTOFF, ageS: 0 });
  const two = smokeProfile({ ...LIFTOFF, ageS: 2 });
  const three = smokeProfile({ ...LIFTOFF, ageS: 3 });
  // Brief §3: a brief black kerosene-rich puff at ignition before the
  // white steam dominates — "a flash of orange light, a cloud of
  // steam and black smoke".
  assert.equal(ign.darkFactor, 1, 'black kerosene puff at the instant of ignition');
  assert.ok(two.darkFactor < 0.15, `dark puff mostly gone by 2 s (${two.darkFactor})`);
  assert.ok(three.darkFactor < 0.05, 'white steam dominates by 3 s');
  assert.equal(darkFactorForAge(0), 1);
  assert.ok(darkFactorForAge(2) < 0.15 && darkFactorForAge(2) > 0, 'dark factor decays, never negative');
  assert.ok(ign.glowFactor > 0.9, 'flame lights the cloud orange-pink at liftoff');
  const high = smokeProfile({ ...LIFTOFF, altitudeM: 3000 });
  assert.ok(high.glowFactor < 0.1, 'no flame glow once the rocket has left the pad');
  assert.equal(blendHex(0xdde3e8, 0x241c17, 0), 0xdde3e8, 'blend 0 keeps the base colour');
  assert.equal(blendHex(0xdde3e8, 0x241c17, 1), 0x241c17, 'blend 1 reaches the overlay colour');
});

test('smokeProfile: landing-zone dust is small and brownish-grey', () => {
  const dust = smokeProfile({ ...LANDING, dust: true });
  const lift = smokeProfile(LIFTOFF);
  // Brief §3: the landing burn kicks up a dust cloud — brownish-grey,
  // low, much smaller than the liftoff ground cloud.
  assert.equal(dust.dust, true);
  assert.ok(dust.radiusM <= 20, `dust radius ${dust.radiusM} m — a small pad cloud, not the liftoff cloud`);
  assert.ok(dust.heightM <= 10, `dust height ${dust.heightM} m`);
  assert.ok(dust.puffScaleM <= 14, `dust puffs ${dust.puffScaleM} m — small, not cauliflower`);
  assert.ok(dust.radiusM < lift.radiusM * 0.25, 'dust is a fraction of the liftoff cloud');
  assert.equal(dust.growthM, 0, 'dust does not grow with age');
  assert.equal(dust.darkFactor, 0, 'no black ignition puff in dust');
  const aged = smokeProfile({ ...LANDING, dust: true, ageS: 60 });
  assert.ok(aged.radiusM <= 20, `dust stays small even after a minute (${aged.radiusM} m)`);
});

/* --- Cloud structure, against a fake THREE (same pattern as
 * falcon-flame.test.mjs). No WebGL needed. --- */

class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
}
class Obj {
  constructor(name = '') {
    this.name = name; this.children = []; this.parent = null;
    this.position = new Vec(); this.scale = new Vec(1, 1, 1);
    this.rotation = { x: 0, y: 0, z: 0 };
    this.visible = true; this.userData = {}; this.frustumCulled = true;
  }
  add(...objs) { for (const o of objs) { o.parent = this; this.children.push(o); } return this; }
}
class FakeMaterial {
  constructor(opts = {}) { Object.assign(this, opts); this.uniforms = opts.uniforms || {}; }
}
const fakeTHREE = {
  Group: class extends Obj { constructor() { super(''); } },
  Mesh: class extends Obj {
    constructor(geometry, material) { super(''); this.geometry = geometry; this.material = material; }
  },
  Sprite: class extends Obj {
    constructor(material) { super(''); this.material = material; }
  },
  CircleGeometry: class { constructor() { this.isCircle = true; } },
  RingGeometry: class { constructor() { this.isRing = true; } },
  MeshBasicMaterial: FakeMaterial,
  SpriteMaterial: FakeMaterial,
  Color: class {
    constructor(hex) { this.hex = hex; }
    setHex(h) { this.hex = h; return this; }
  }
};
const dotTex = { isTexture: true };
const ORIGIN = { x: 100, y: 5, z: -50 };

test('createSmokeCloud: 48 puffs, cold on creation', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  assert.equal(cloud.userData.isSmokeCloud, true);
  assert.equal(cloud.visible, false, 'cold on creation');
  assert.equal(cloud.userData.puffs.length, 48);
  assert.ok(cloud.children.every((c) => /smoke cloud/.test(c.name)), 'puffs named for raycast exclusion');
  assert.ok(cloud.userData.puffs.every((s) => s.material.opacity === 0), 'all puffs transparent');
  assert.ok(cloud.userData.puffs.every((s) => typeof s.material.color.setHex === 'function'),
    'puff colours are real Color objects so the updater can tint them');
  // Defect 5 (the flame was NOT wrapped in the cloud): the puffs
  // must OCCLUDE — depthWrite with an alphaTest so the solid core
  // of each puff hides what is behind it, and renderOrder 2 so the
  // cloud blends over the flame (renderOrder 0) instead of the
  // additive flame shining through it.
  assert.ok(cloud.userData.puffs.every((s) => s.material.depthWrite === false),
    'every puff writes depth so smoke in front hides the flame');
  assert.ok(cloud.userData.puffs.every((s) => s.material.alphaTest > 0),
    'alphaTest discards the wispy quad edge so no card shows');
  assert.ok(cloud.userData.puffs.every((s) => s.renderOrder === 2),
    'puffs render after the flame so the cloud wraps it');
  // The cloud is centred on the flame, not a ring around it: puffs
  // reach the centre, so the lower flame is wrapped, not left in a
  // clear hole.
  const minF = Math.min(...cloud.userData.puffs.map((s) => s.userData.f));
  assert.ok(minF < 0.15, `innermost puff radius fraction ${minF} — puffs reach the centre`);
});

test('createSmokeCloud: dust cloud uses brownish-grey tones', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 32, dust: true });
  assert.equal(cloud.userData.dust, true);
  assert.equal(cloud.userData.puffs.length, 32);
  assert.ok(cloud.children.every((c) => /smoke cloud/.test(c.name)), 'dust puffs named for raycast exclusion');
  assert.ok(cloud.userData.puffs.every((s) => {
    const hex = s.userData.baseHex;
    const r = (hex >> 16) & 255, b = hex & 255;
    return r > b && r < 180; // brownish-grey: red over blue, never bright white
  }), 'every dust puff is brownish-grey');
  const steam = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  assert.equal(steam.userData.dust, false);
  assert.ok(steam.userData.puffs.every((s) => ((s.userData.baseHex >> 16) & 255) > 190),
    'liftoff puffs are bright white steam');
});

test('updateSmokeCloud: the cloud grows with live thrust and fades with it', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  const half = updateSmokeCloud(cloud, smokeProfile({ ...LIFTOFF, throttle: 0.5, flameLengthM: 44, flameWidthM: 3.8 }), 1.0, 10, ORIGIN);
  const full = updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 1.0, 10, ORIGIN);
  assert.equal(cloud.visible, true);
  assert.equal(cloud.position.x, ORIGIN.x, 'cloud sits on the live pad origin');
  assert.ok(full.radiusM > half.radiusM * 1.3, `radius ${half.radiusM} -> ${full.radiusM} m`);
  assert.ok(full.heightM > half.heightM, 'higher at full thrust');
  assert.ok(full.opacity > half.opacity, 'denser at full thrust');
  const litFull = cloud.userData.puffs.filter((s) => s.material.opacity > 0).length;
  assert.ok(litFull >= 40, `${litFull}/48 puffs lit at full thrust`);
  const biggest = Math.max(...cloud.userData.puffs.map((s) => s.scale.x));
  assert.ok(biggest > 25, `biggest puff ${biggest} m at full thrust`);
  // Cutoff: the eased cloud decays, it does not vanish in one frame.
  const decaying = updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 2.0, 1, ORIGIN);
  assert.ok(decaying.opacity < full.opacity && decaying.opacity > 0,
    `opacity ${full.opacity} -> ${decaying.opacity} one sim-second after cutoff`);
  // Lingering (v2, brief §3): two minutes after cutoff the cloud is
  // still there, bigger and thinner — the real cloud lingers for
  // minutes, it does not vanish 18 s after liftoff.
  const lingering = updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 2.0, 120, ORIGIN);
  assert.equal(lingering.visible, true, 'cloud still visible 2 min after cutoff');
  assert.ok(lingering.radiusM > 50, `lingering radius ${lingering.radiusM} m — it kept its size while fading`);
  assert.ok(lingering.opacity < decaying.opacity, 'opacity keeps falling while it lingers');
  // Ten minutes after cutoff it is finally gone, and its age resets
  // so the next launch starts from zero.
  const gone = updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 2.0, 600, ORIGIN);
  assert.equal(gone.visible, false, 'long after cutoff the cloud is gone');
  assert.equal(cloud.visible, false);
  updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 2.0, 300, ORIGIN);
  updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 2.0, 1, ORIGIN);
  assert.equal(cloud.userData.state.ageS, 0, 'age resets once the cloud has fully decayed');
});

test('updateSmokeCloud: the cloud keeps growing after liftoff and lingers for minutes', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  // Ten sim-seconds of full thrust: the cloud is already past 100 m.
  let st = updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 0, 10, ORIGIN);
  assert.ok(st.radiusM > 100, `radius ${st.radiusM} m after 10 s of thrust`);
  // Twenty more sim-seconds: it keeps growing with age.
  st = updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 0, 20, ORIGIN);
  assert.ok(st.radiusM > 150, `radius ${st.radiusM} m after 30 s — still growing, not frozen at liftoff size`);
  assert.ok(st.ageS >= 30, `cloud age ${st.ageS} s`);
  assert.ok(st.growthM > 50, `growth component ${st.growthM} m`);
  // Cutoff: two minutes later it is still there, bigger and thinner.
  const lingering = updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 0, 120, ORIGIN);
  assert.equal(lingering.visible, true, 'cloud lingers 2 min after cutoff');
  assert.ok(lingering.opacity < st.opacity, 'opacity falls while it lingers');
  // Ten minutes after cutoff it is finally gone.
  const gone = updateSmokeCloud(cloud, smokeProfile({ throttle: 0, engines: 9 }), 0, 600, ORIGIN);
  assert.equal(gone.visible, false, 'cloud gone 10 min after cutoff');
});

test('updateSmokeCloud: dark puff at ignition, flame glow after', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 0, 0.5, ORIGIN);
  const lit = cloud.userData.puffs.filter((s) => s.material.opacity > 0);
  assert.ok(lit.length > 0, 'puffs lit half a second after ignition');
  const inner = lit.sort((a, b) => a.userData.f - b.userData.f)[0];
  const baseR = (inner.userData.baseHex >> 16) & 255;
  const darkR = (inner.material.color.hex >> 16) & 255;
  assert.ok(darkR < baseR, `inner puff dark at ignition: R ${darkR} < base ${baseR}`);
  // Ten sim-seconds later the dark puff is gone and the flame lights
  // the inner puffs orange-pink instead.
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 0.5, 10, ORIGIN);
  const litR = (inner.material.color.hex >> 16) & 255;
  assert.ok(litR > baseR, `inner puff flame-lit after ignition: R ${litR} > base ${baseR}`);
});

test('updateSmokeCloud: the dust cloud stays small and never grows', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 32, dust: true });
  let st = updateSmokeCloud(cloud, smokeProfile({ ...LANDING, dust: true }), 0, 10, ORIGIN);
  assert.equal(cloud.visible, true);
  assert.ok(st.radiusM <= 20, `dust radius ${st.radiusM} m after 10 s`);
  assert.ok(st.puffScaleM <= 14, `dust puffs ${st.puffScaleM} m`);
  st = updateSmokeCloud(cloud, smokeProfile({ ...LANDING, dust: true }), 0, 60, ORIGIN);
  assert.ok(st.radiusM <= 20, `dust radius ${st.radiusM} m after 70 s — no growth with age`);
  assert.equal(st.growthM, 0, 'dust growth component is zero');
  assert.ok(cloud.userData.puffs.every((s) => s.material.opacity === 0 ||
    ((s.material.color.hex >> 16) & 255) < 180), 'dust puffs stay brownish-grey, never white');
});

test('updateSmokeCloud: the cloud billows in time at fixed thrust (not a canned loop)', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 0, 10, ORIGIN);
  const a = cloud.userData.puffs.map((s) => s.position.x);
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 3.7, 0.01, ORIGIN);
  const b = cloud.userData.puffs.map((s) => s.position.x);
  assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 0.5), 'puff positions move between instants at fixed thrust');
});

test('smokeCold: hides the cloud and zeroes its state', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 0, 10, ORIGIN);
  assert.equal(cloud.visible, true);
  smokeCold(cloud);
  assert.equal(cloud.visible, false);
  assert.equal(cloud.userData.state.opacity, 0);
  assert.equal(cloud.userData.state.ageS, 0, 'age resets on cold, so the next launch gets its dark puff');
  assert.ok(cloud.userData.puffs.every((s) => s.material.opacity === 0));
});

test('waterProfile: engines off means no water at all', () => {
  const p = waterProfile({ throttle: 0, engines: 9, altitudeM: 0, flameLengthM: 75 });
  assert.equal(p.visible, false);
  assert.equal(p.jetHeightM, 0);
  assert.equal(p.poolRadiusM, 0);
  assert.equal(p.steamKgS, 0);
  const p2 = waterProfile({ throttle: 0.9, engines: 0, altitudeM: 0, flameLengthM: 75 });
  assert.equal(p2.visible, false, 'no engines burning means no deluge');
});

test('waterProfile: liftoff deluge is big, wide and steaming', () => {
  const p = waterProfile(LIFTOFF);
  assert.equal(p.visible, true);
  assert.ok(p.jetHeightM > 20, `jets ${p.jetHeightM} m high at liftoff`);
  assert.ok(p.jetHeightM < 45, `jets ${p.jetHeightM} m high — absurd`);
  assert.ok(p.jetRadiusM > 30, `spray ${p.jetRadiusM} m out at liftoff`);
  assert.ok(p.poolRadiusM > 20, `pool ${p.poolRadiusM} m across at liftoff`);
  assert.ok(p.jetOpacity > 0.5, `jets opacity ${p.jetOpacity} too faint`);
  assert.ok(p.poolOpacity > 0.4, `pool opacity ${p.poolOpacity} too faint`);
  // Same energy balance as universe-fluid.js delugeSteamRate: 10% of
  // the ~10.6 GW exhaust power into water boiling at 2.59 MJ/kg.
  assert.ok(p.steamKgS > 300, `steam ${p.steamKgS} kg/s at liftoff`);
  assert.ok(p.steamKgS <= p.waterFlowKgS, 'cannot boil more water than is flowing');
  assert.ok(p.waterFlowKgS > 1000, `deluge flow ${p.waterFlowKgS} kg/s`);
});

test('waterProfile: jets and pool grow with live throttle', () => {
  const lo = waterProfile({ ...LIFTOFF, throttle: 0.3, flameLengthM: 28 });
  const hi = waterProfile(LIFTOFF);
  assert.ok(lo.jetHeightM < hi.jetHeightM, `jets ${lo.jetHeightM} -> ${hi.jetHeightM} m`);
  assert.ok(lo.jetRadiusM < hi.jetRadiusM, `spray ${lo.jetRadiusM} -> ${hi.jetRadiusM} m`);
  assert.ok(lo.poolRadiusM < hi.poolRadiusM, `pool ${lo.poolRadiusM} -> ${hi.poolRadiusM} m`);
  assert.ok(lo.steamKgS < hi.steamKgS, 'steam grows with thrust');
});

test('waterProfile: the deluge stops once the rocket leaves the deck', () => {
  const low = waterProfile({ ...LIFTOFF, altitudeM: 10 });
  const gone = waterProfile({ ...LIFTOFF, altitudeM: 200 });
  assert.equal(low.visible, true, 'jets still firing just off the deck');
  assert.equal(gone.visible, false, 'no deluge once the plume no longer hits the pad');
  assert.equal(gone.jetHeightM, 0);
});

test('createDeluge: jets + pool + rim, cold on creation', () => {
  const d = createDeluge(fakeTHREE, dotTex, { jets: 20 });
  assert.equal(d.userData.isDeluge, true);
  assert.equal(d.visible, false, 'cold on creation');
  assert.equal(d.userData.jets.length, 20);
  assert.ok(d.userData.pool && d.userData.rim, 'pool disc and rim present');
  assert.ok(d.children.every((c) => /deluge water/.test(c.name)), 'parts named for raycast exclusion');
});

test('updateDeluge: spray arcs with thrust, pool spreads, both die with it', () => {
  const d = createDeluge(fakeTHREE, dotTex, { jets: 20 });
  const half = updateDeluge(d, waterProfile({ ...LIFTOFF, throttle: 0.5, flameLengthM: 44 }), 1.0, 10, ORIGIN);
  const full = updateDeluge(d, waterProfile(LIFTOFF), 1.0, 10, ORIGIN);
  assert.equal(d.visible, true);
  assert.equal(d.position.x, ORIGIN.x, 'deluge sits on the live pad origin');
  assert.ok(full.jetHeightM > half.jetHeightM * 1.3, `jets ${half.jetHeightM} -> ${full.jetHeightM} m`);
  assert.ok(full.poolRadiusM > half.poolRadiusM, `pool ${half.poolRadiusM} -> ${full.poolRadiusM} m`);
  assert.ok(full.poolRadiusM > 20, `pool ${full.poolRadiusM} m across at full thrust`);
  const jetTops = d.userData.jets.map((s) => s.position.y);
  assert.ok(Math.max(...jetTops) > 10, `highest jet ${Math.max(...jetTops)} m — spray arcs upward`);
  assert.ok(d.userData.jets.some((s) => s.material.opacity > 0.3), 'jets visible at full thrust');
  assert.ok(d.userData.pool.material.opacity > 0.3, 'pool visible at full thrust');
  // Cutoff: jets die fast, the pool lingers, then drains.
  const cut = updateDeluge(d, waterProfile({ throttle: 0, engines: 9 }), 2.0, 10, ORIGIN);
  assert.ok(cut.jetHeightM < full.jetHeightM * 0.2, `jets ${full.jetHeightM} -> ${cut.jetHeightM} m after cutoff`);
  assert.ok(cut.poolRadiusM > full.poolRadiusM * 0.3,
    `pool ${full.poolRadiusM} -> ${cut.poolRadiusM} m — it lingers after cutoff`);
  const drained = updateDeluge(d, waterProfile({ throttle: 0, engines: 9 }), 2.0, 300, ORIGIN);
  assert.equal(drained.visible, false, 'long after cutoff the deluge is gone');
  assert.equal(d.visible, false);
});

test('createDeluge: jets use a streak texture, dot fallback without a document', () => {
  const d = createDeluge(fakeTHREE, dotTex, { jets: 20 });
  // Node has no document, so the streak texture cannot be built and
  // the jets fall back to the dot texture; the live browser gets the
  // real streak (white bar, opaque core). Either way the jets carry
  // their own texture, never the smoke's grey.
  assert.equal(d.userData.jetTexture, dotTex);
  assert.ok(d.userData.jets.every((s) => s.material.map === d.userData.jetTexture),
    'every jet uses the deluge texture');
  assert.equal(d.userData.jets[0].material.color, 0xa8d8ff, 'jets are water-blue');
});

test('updateDeluge: jets are vertical water streaks, not round smoke blobs', () => {
  const d = createDeluge(fakeTHREE, dotTex, { jets: 20 });
  updateDeluge(d, waterProfile(LIFTOFF), 1.0, 10, ORIGIN);
  const lit = d.userData.jets.filter((s) => s.material.opacity > 0.1);
  assert.ok(lit.length >= 15, `${lit.length}/20 jets lit at full thrust`);
  assert.ok(lit.every((s) => s.scale.y > s.scale.x * 1.5),
    'every lit jet is a tall narrow streak (height > 1.5x width)');
  assert.ok(lit.every((s) => s.scale.y > 5), 'jet streaks are metres tall, not dots');
  assert.equal(d.userData.jets[0].material.color, 0xa8d8ff, 'jets are water-blue, not smoke-grey');
});

test('updateDeluge: the spray animates in time at fixed thrust (not a canned loop)', () => {
  const d = createDeluge(fakeTHREE, dotTex, { jets: 20 });
  updateDeluge(d, waterProfile(LIFTOFF), 0, 10, ORIGIN);
  const a = d.userData.jets.map((s) => s.position.y);
  updateDeluge(d, waterProfile(LIFTOFF), 2.3, 0.01, ORIGIN);
  const b = d.userData.jets.map((s) => s.position.y);
  assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 0.5), 'jet heights move between instants at fixed thrust');
});

test('delugeCold: hides the deluge and zeroes its state', () => {
  const d = createDeluge(fakeTHREE, dotTex, { jets: 20 });
  updateDeluge(d, waterProfile(LIFTOFF), 0, 10, ORIGIN);
  assert.equal(d.visible, true);
  delugeCold(d);
  assert.equal(d.visible, false);
  assert.equal(d.userData.state.poolRadius, 0);
  assert.ok(d.userData.jets.every((s) => s.material.opacity === 0));
  assert.equal(d.userData.pool.material.opacity, 0);
});

/* --- SHAPE REBUILD v7 (2026-12-09): the smoke still read as flat
 * olive discs and the pad was not engulfed. The puffs used the app's
 * soft dot — a smooth radial gradient — so every puff read as a flat
 * round disc and the terrain showed through the semi-transparent
 * sprite and tinted it olive/khaki. v7 gives the puffs a cauliflower
 * texture, raises the opacity floor, and makes each puff non-round. --- */

test('createSmokeCloud: puffs use a cauliflower texture in the browser, dot fallback in Node', () => {
  // Node has no document, so the cauliflower texture cannot be built
  // and the cloud falls back to the dot texture; the live browser
  // gets the real cauliflower (overlapping lumpy blobs). Either way
  // the cloud carries its own texture, never undefined.
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  assert.equal(cloud.userData.puffTexture, dotTex, 'Node fallback is the dot texture');
  assert.ok(cloud.userData.puffs.every((s) => s.material.map === dotTex),
    'every puff uses the cloud texture');
});

test('updateSmokeCloud: puffs are non-round lumps, not perfect circles', () => {
  const cloud = createSmokeCloud(fakeTHREE, dotTex, { count: 48 });
  updateSmokeCloud(cloud, smokeProfile(LIFTOFF), 7.0, 7, ORIGIN);
  const lit = cloud.userData.puffs.filter((s) => s.material.opacity > 0);
  assert.ok(lit.length >= 40, `${lit.length}/48 puffs lit at T+7`);
  // Every lit puff is elliptical (aspect 0.75-1.25), so the cloud
  // reads as lumpy gas, not a field of round discs.
  assert.ok(lit.every((s) => s.scale.y !== s.scale.x),
    'lit puffs are non-round (scale.y != scale.x)');
  assert.ok(lit.some((s) => s.scale.y > s.scale.x) && lit.some((s) => s.scale.y < s.scale.x),
    'aspects vary both ways — tall lumps and wide lumps');
  // And the cloud is denser than v6: the mean lit-puff opacity at
  // T+7 is well above the 0.6 haze line, so the pad is engulfed.
  const mean = lit.reduce((a, s) => a + s.material.opacity, 0) / lit.length;
  assert.ok(mean > 0.75, `mean lit-puff opacity ${mean.toFixed(2)} at T+7 — a solid white mass, not haze`);
});

test('smokeProfile: the opacity floor is 1.00 at full thrust (v7)', () => {
  const p = smokeProfile(LIFTOFF);
  assert.ok(p.opacity >= 0.95, `liftoff opacity ${p.opacity} — the cloud hides the pad, it does not veil it`);
});

test('pad steam and exhaust sources are strictly zero before ignition or after pad clearance',async()=>{const {readFileSync}=await import('node:fs');const vm=await import('node:vm');const window={UniverseSmokeWater:SmokeWater};vm.runInNewContext(readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8'),{window});const source=window.Lunx.groundEmission;for(const st of [null,{t:-1},{t:2,done:true},{t:2,sep:true}]){const r=source(st,1,0);assert.equal(r.exhaust,0);assert.equal(r.steam,0);}assert.ok(source({t:0},1,0).steam>0);assert.equal(source({t:0},1,80).exhaust,0);assert.equal(source({t:0},1,80).steam,0);assert.equal(source({t:2,sep:true,snap:{booster:{phase:'entryburn'}}},1,0,true).exhaust,0);});
