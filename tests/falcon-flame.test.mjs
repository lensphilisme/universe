import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import Flame from '../universe-flame.js';

const { flameProfile, enginesForBoosterPhase, plumeGLBSpec, videoTextureParams,
  createPlume, updatePlume, plumeCold, setPlumeVideoTexture,
  loadPlumeGLB, attachPlumeGLB, loadPlumeVideo, attachPlumeVideo,
  vertexShader, fragmentShader } = Flame;

/* The plume is a continuous function of the LIVE thrust state. The user
 * is the final judge: the old flame was one flat sprite, 5 m wide and
 * ~21 m long, split into streaks by the engine bells. These tests pin
 * the replacement: huge at full thrust, narrow on one engine, gone
 * when the engines are off. */

test('flameProfile: engines off means no flame at all', () => {
  const p = flameProfile({ throttle: 0, engines: 9, altitudeM: 0 });
  assert.equal(p.visible, false);
  assert.equal(p.lengthM, 0);
  assert.equal(p.widthM, 0);
  assert.equal(p.opacity, 0);
  assert.equal(p.machDiamonds, 0);
  assert.equal(p.diamondSpacingM, 0);
  assert.equal(p.outerDiamonds, 0);
  const p2 = flameProfile({ throttle: 0.9, engines: 0, altitudeM: 0 });
  assert.equal(p2.visible, false, 'no engines burning means no flame');
});

test('flameProfile: liftoff on 9 Merlins is HUGE', () => {
  const p = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  assert.equal(p.visible, true);
  // Reference brief §2: bright core 40-70 m, total luminous trail
  // ~100 m or more, 10-15 m wide at the end of the bright core —
  // longer than the 70 m rocket itself, and wider than the 3.7 m stage.
  assert.ok(p.coreLengthM >= 40 && p.coreLengthM <= 70,
    `bright core ${p.coreLengthM} m — reference target 40-70 m`);
  assert.ok(p.lengthM > 100, `liftoff plume length ${p.lengthM} m — total luminous trail must reach ~100 m`);
  assert.ok(p.lengthM < 120, `liftoff plume length ${p.lengthM} m is absurd`);
  assert.ok(p.widthM >= 9.5 && p.widthM <= 15,
    `liftoff plume width ${p.widthM} m — reference target 10-15 m at the end of the bright core`);
  assert.ok(p.coreLengthM > 0 && p.coreLengthM < p.lengthM, 'core shorter than plume');
  assert.ok(p.coreWidthM > 0 && p.coreWidthM < p.widthM, 'core narrower than plume');
  assert.ok(p.opacity > 0.9, 'full thrust is near-opaque');
  assert.ok(p.machDiamonds >= 8 && p.machDiamonds <= 12,
    `Mach diamonds ${p.machDiamonds} — reference target 8-12`);
  assert.ok(p.diamondSpacingM >= 4 && p.diamondSpacingM <= 5.5,
    `diamond spacing ${p.diamondSpacingM} m — measured 4.7 m`);
  assert.ok(p.glowScaleM <= 3.8, 'base glow cannot cover the whole engine cluster');
});

test('flameProfile: length, width and brightness grow with throttle', () => {
  const lo = flameProfile({ throttle: 0.3, engines: 9, altitudeM: 0 });
  const mid = flameProfile({ throttle: 0.6, engines: 9, altitudeM: 0 });
  const hi = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  assert.ok(lo.lengthM < mid.lengthM && mid.lengthM < hi.lengthM, 'length grows with throttle');
  assert.ok(lo.opacity < mid.opacity && mid.opacity < hi.opacity, 'brightness grows with throttle');
  assert.ok(lo.flickerHz < hi.flickerHz, 'flicker quickens with throttle');
  assert.ok(lo.diamondSpacingM < hi.diamondSpacingM, 'throttled exit pressure tightens shock-cell spacing (pe scales with throttle)');
});

test('flameProfile: one engine (landing burn) is a single narrow column', () => {
  const nine = flameProfile({ throttle: 0.9, engines: 9, altitudeM: 0 });
  const one = flameProfile({ throttle: 0.9, engines: 1, altitudeM: 0 });
  const three = flameProfile({ throttle: 0.9, engines: 3, altitudeM: 0 });
  assert.ok(one.lengthM < three.lengthM && three.lengthM < nine.lengthM,
    `landing ${one.lengthM} / entry ${three.lengthM} / liftoff ${nine.lengthM} m`);
  // Reference brief §2: the whole visible landing plume is 30-46 m
  // (100-150 ft, NASA Spaceflight forum observer estimate), bright
  // core 30-46 m on 1 engine. The old 15-35 m range was the stale
  // too-short plume the user rejected — it is replaced by the
  // reference figure, not loosened.
  assert.ok(one.lengthM >= 30 && one.lengthM <= 46,
    `landing plume ${one.lengthM} m — reference target 30-46 m`);
  assert.ok(one.coreLengthM >= 30 && one.coreLengthM <= 46,
    `landing bright core ${one.coreLengthM} m — reference target 30-46 m`);
  assert.ok(one.widthM < three.widthM && three.widthM < nine.widthM, 'width grows with engines');
  assert.ok(one.widthM < 3.5, `landing plume width ${one.widthM} m is a single engine`);
  assert.ok(one.coreWidthM >= 2 && one.coreWidthM <= 4,
    `landing core width ${one.coreWidthM} m — reference target 2-4 m`);
});

test('flameProfile: the bright core lengthens and the plume widens as the rocket climbs', () => {
  const sea = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  const climb = flameProfile({ throttle: 1, engines: 9, altitudeM: 1500 });
  const high = flameProfile({ throttle: 1, engines: 9, altitudeM: 40000 });
  // Brief §2: as the rocket climbs and air thins, the plume widens
  // and the bright core lengthens; the diamonds spread out.
  assert.ok(climb.coreLengthM > sea.coreLengthM,
    `core ${sea.coreLengthM} -> ${climb.coreLengthM} m by 1.5 km (T+25)`);
  assert.ok(high.coreLengthM > climb.coreLengthM, 'core keeps lengthening as the air thins');
  assert.ok(high.lengthM > sea.lengthM * 1.3, `total trail ${sea.lengthM} -> ${high.lengthM} m`);
  assert.ok(high.widthM > sea.widthM * 1.5, `width ${sea.widthM} -> ${high.widthM} m as the plume expands`);
  // Polish29: shock-cell spacing grows with sqrt(pe/pa) while
  // diamonds exist, then they fade out in thin air (no shock cells
  // in free expansion) — at 40 km there are none left to space.
  const mid = flameProfile({ throttle: 1, engines: 9, altitudeM: 12000 });
  assert.ok(mid.diamondSpacingM > sea.diamondSpacingM,
    `diamond spacing ${sea.diamondSpacingM} -> ${mid.diamondSpacingM} m by 12 km — cells spread as the plume underexpands`);
  assert.equal(high.machDiamonds, 0,
    'no Mach diamonds at 40 km — smooth vacuum expansion');
});

test('flameProfile: the plume expands with altitude (vacuum)', () => {
  const sea = flameProfile({ throttle: 1, engines: 1, altitudeM: 0 });
  const vac = flameProfile({ throttle: 1, engines: 1, altitudeM: 100000 });
  assert.ok(vac.widthM > sea.widthM * 1.5, `vacuum width ${vac.widthM} vs sea ${sea.widthM} m`);
  assert.ok(vac.lengthM > sea.lengthM, 'vacuum plume is longer');
});

test('enginesForBoosterPhase: landing burn is 1 engine, entry/boostback 3', () => {
  assert.equal(enginesForBoosterPhase('landingburn'), 1, 'single central plume on landing');
  assert.equal(enginesForBoosterPhase('entryburn'), 3);
  assert.equal(enginesForBoosterPhase('boostback'), 3);
  assert.equal(enginesForBoosterPhase('attached'), 9);
  assert.equal(enginesForBoosterPhase('descent'), 0, 'no burn while coasting down');
  assert.equal(enginesForBoosterPhase('coast'), 0);
  assert.equal(enginesForBoosterPhase('landed'), 0);
});

/* --- Plume structure, against a fake THREE (same pattern as
 * v60-integration.test.mjs). No WebGL needed. --- */

class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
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
  CylinderGeometry: class { constructor() { this.isCylinder = true; } },
  CircleGeometry: class { constructor() { this.isCircle = true; } },
  ShaderMaterial: FakeMaterial,
  SpriteMaterial: FakeMaterial,
  MeshBasicMaterial: FakeMaterial,
  Color: class { constructor(hex) { this.hex = hex; } },
  AdditiveBlending: 2,
  DoubleSide: 2,
  CanvasTexture: class { constructor() { this.isTexture = true; } }
};

test('flameProfile: the base spreads where the exhaust hits the deck, and dies with altitude', () => {
  const off = flameProfile({ throttle: 0, engines: 9, altitudeM: 0 });
  assert.equal(off.baseSpreadM, 0, 'no spread with engines off');
  assert.equal(off.baseSpreadFactor, 0);
  assert.equal(off.baseSpreadOpacity, 0);
  // Defect 7: at ignition the exhaust spreads outward along the deck
  // — a ~25 m radius sheet at full thrust on 9 engines, bright.
  const lift = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  assert.ok(lift.baseSpreadM >= 20 && lift.baseSpreadM <= 30,
    `base spread ${lift.baseSpreadM} m at liftoff`);
  assert.ok(lift.baseSpreadFactor > 0.9, `spread factor ${lift.baseSpreadFactor} at ignition`);
  assert.ok(lift.baseSpreadOpacity > 0.8, `spread opacity ${lift.baseSpreadOpacity} at ignition`);
  // It fades as the rocket climbs clear of the deck (~80 m cutoff).
  const t7 = flameProfile({ throttle: 1, engines: 9, altitudeM: 100 });
  assert.ok(t7.baseSpreadM > 0 && t7.baseSpreadM < lift.baseSpreadM,
    `spread ${lift.baseSpreadM} -> ${t7.baseSpreadM} m by 100 m`);
  const high = flameProfile({ throttle: 1, engines: 9, altitudeM: 500 });
  assert.ok(high.baseSpreadOpacity < 0.01, `spread gone by 500 m (${high.baseSpreadOpacity})`);
  // One engine spreads less than nine.
  const one = flameProfile({ throttle: 0.85, engines: 1, altitudeM: 0 });
  assert.ok(one.baseSpreadM < lift.baseSpreadM, `1 engine spreads ${one.baseSpreadM} m vs 9 engines ${lift.baseSpreadM} m`);
});

test('flameProfile: the shaders tear the silhouette, mottle the volume and hold the core bright', () => {
  // Defects 1-2: the vertex shader must carry BIG LOW-FREQUENCY
  // LOBES (not only fine fbm) — a few large bulges around the
  // circumference and along the length — plus the base-spread flare,
  // and the radius must be clamped so the wall never inverts.
  assert.ok(vertexShader.includes('lobe'), 'vertex shader has billowing lobes');
  assert.ok(vertexShader.includes('lobe2'), 'vertex shader has a second lobe scale');
  assert.ok(vertexShader.includes('lobe3'), 'vertex shader has a third lobe scale (v7 — the silhouette was still a straight column)');
  assert.ok(vertexShader.includes('bulge'), 'vertex shader varies the width along the length');
  assert.ok(vertexShader.includes('uSpread'), 'vertex shader flares the base where the exhaust hits the deck');
  assert.ok(vertexShader.includes('clamp(r, 0.15, 3.4)'), 'vertex radius is clamped against inversion (v7: wider swing so the wall can tear)');
  // v7: the fragment shader tears the silhouette at the rim — geometry
  // alone cannot tear the outline because the rim falloff smooths it
  // back into a soft tube. Near the silhouette the alpha flickers
  // with a streaming noise field, so the edge reads as torn gas.
  assert.ok(fragmentShader.includes('tear'), 'fragment shader tears the silhouette at the rim');
  assert.ok(fragmentShader.includes('1.0-smoothstep(0.15, 0.55, rim)'), 'the tear applies near the silhouette, not the nozzle');
  // v7: the brightness floors are raised (0.62, was 0.45) so the
  // valleys between the Mach-diamond knots stay bright and a
  // partial-throttle landing burn reads as a continuous bright core,
  // not isolated bright beads. The peaks are unchanged (1.40/1.60).
  assert.ok(fragmentShader.includes('(0.62 + 0.78 * t)'), 'turbulence brightness floor is 0.62 (v7)');
  assert.ok(fragmentShader.includes('(0.62 + 0.98 * knot)'), 'knot brightness floor is 0.62 (v7)');
  // Defect 3: the fragment shader must carry a LARGE-SCALE mottle
  // (big bright tongues and dark smoke pockets across the width) so
  // the plume reads as a volumetric gas, not a flat glowing tube.
  assert.ok(fragmentShader.includes('tBig'), 'fragment shader has a large-scale volumetric mottle');
  // Defect 8: the fade must be a per-layer plateau (uFadeStart), not
  // pow(axial, 1.5) — the old fade dimmed the lower two-thirds of
  // the landing-burn core to near-invisible.
  assert.ok(fragmentShader.includes('uFadeStart'), 'fragment shader fades per layer from uFadeStart');
  assert.ok(!fragmentShader.includes('pow(max(axial, 0.0), 1.5)'), 'the old pow(axial, 1.5) fade is gone');
  // Defect 4: the colour gradient must run white-yellow -> yellow ->
  // orange -> deep orange-red, with a wider white-hot zone and a
  // mottle-modulated colour (bright tongues hotter, dark pockets
  // cooler), not a flat orange with a thin white cap.
  assert.ok(fragmentShader.includes('smoothstep(0.70, 0.92, axial)'), 'white-hot zone is wide (axial > 0.70)');
  assert.ok(fragmentShader.includes('vec3(1.0, 0.72, 0.12)'), 'a yellow band sits mid-plume');
});

test('flameProfile: real-fire shape parameters grow with live throttle', () => {
  const off = flameProfile({ throttle: 0, engines: 9, altitudeM: 0 });
  assert.equal(off.turbulenceAmp, 0, 'no turbulence with engines off');
  assert.equal(off.billow, 0, 'no billow with engines off');
  assert.equal(off.flowSpeed, 0, 'no flow with engines off');
  assert.equal(off.sheathOpacity, 0, 'no sheath with engines off');
  const lo = flameProfile({ throttle: 0.3, engines: 9, altitudeM: 0 });
  const hi = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  assert.ok(lo.turbulenceAmp > 0 && lo.turbulenceAmp < hi.turbulenceAmp,
    `turbulence ${lo.turbulenceAmp} -> ${hi.turbulenceAmp}`);
  assert.ok(hi.turbulenceAmp > 0.7, 'full thrust tears the silhouette apart (v5: 0.80, was 0.57)');
  assert.ok(lo.billow < hi.billow, 'billow grows with throttle');
  assert.ok(hi.billow > 0.3, `sway ${hi.billow} at full thrust`);
  assert.ok(lo.flowSpeed < hi.flowSpeed, 'flow quickens with throttle');
  assert.ok(lo.sheathOpacity < hi.sheathOpacity, 'sheath brightens with throttle');
  assert.ok(hi.sheathOpacity > 0.2, 'billowing envelope visible at full thrust');
});

test('flameProfile: Mach diamonds are sharp knots at the measured 4.7 m spacing', () => {
  const p = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  // machDiamonds counts knots: round(coreLength / 4.7) = 11 at full
  // thrust over the 50 m core — the real Merlin spacing (NASA
  // MSFC-2022-PLUME-07 via frameandfocal). The old count (12 over a
  // 25 m core) put knots ~2 m apart and the soft-band shader hid
  // them; the brief's target is 8-12 knots at 4.7 m.
  assert.ok(p.machDiamonds >= 8 && p.machDiamonds <= 12, `Mach diamond knots ${p.machDiamonds} at full thrust`);
  assert.ok(p.diamondSpacingM >= 4 && p.diamondSpacingM <= 5.5,
    `diamond spacing ${p.diamondSpacingM} m — measured 4.7 m`);
  assert.ok(p.outerDiamonds > p.machDiamonds,
    `outer plume gets its own count (${p.outerDiamonds}) at the same spacing, not the core count`);
  const outerSpacing = p.lengthM / p.outerDiamonds;
  assert.ok(outerSpacing >= 4 && outerSpacing <= 5.5,
    `outer diamond spacing ${outerSpacing} m — same 4.7 m`);
  const land = flameProfile({ throttle: 1, engines: 1, altitudeM: 0 });
  assert.ok(land.machDiamonds >= 8 && land.machDiamonds <= 12, `landing burn knots ${land.machDiamonds}`);
  assert.ok(land.diamondSpacingM >= 4 && land.diamondSpacingM <= 5.5,
    `landing diamond spacing ${land.diamondSpacingM} m`);
  const low = flameProfile({ throttle: 0.1, engines: 9, altitudeM: 0 });
  assert.equal(low.machDiamonds, 0, 'no diamonds at a whisper of throttle');
});

test('createPlume: one single column — core, outer cone, sheath, tongue lobes, base glow and octaweb ring', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  assert.equal(plume.userData.isFlamePlume, true);
  assert.equal(plume.userData.drop, 4);
  assert.equal(plume.visible, false, 'cold on creation');
  assert.equal(plume.children.length, 9, 'outer + core + sheath + tongue A + tongue B + glow + octaweb ring + base spread disc, no extra plumes');
  const names = plume.children.map((c) => c.name);
  assert.ok(names.every((n) => /flame plume/.test(n)), `plume parts named for raycast exclusion: ${names}`);
  assert.ok(names.includes('flame plume sheath'), 'billowing sheath present');
  assert.ok(names.includes('flame plume tongue A'), 'tongue lobe A present (v7 — breaks the symmetric tube)');
  assert.ok(names.includes('flame plume tongue B'), 'tongue lobe B present');
  assert.ok(names.includes('flame plume octaweb ring'), 'octaweb ring present for the ignition flash');
  assert.ok(names.includes('flame plume base spread'), 'base spread disc present for the deck flare');
  assert.ok(plume.userData.outer && plume.userData.core && plume.userData.sheath && plume.userData.tongueA && plume.userData.tongueB && plume.userData.glow && plume.userData.spread, 'parts reachable');
  assert.equal(plume.userData.spread.visible, false, 'spread disc hidden until ignition');
  assert.equal(plume.userData.spread.rotation.x, -Math.PI / 2, 'spread disc lies flat on the deck');
  assert.equal(plume.userData.ringNodes.length, 8, '8 octaweb nodes (one per outer engine)');
  assert.equal(plume.userData.ring.visible, false, 'ring hidden until ignition');
  assert.ok(plume.userData.ringNodes.every((n) => n.material.opacity === 0), 'ring nodes dark until ignition');
  // The core carries the strongest Mach diamonds; the sheath none.
  assert.equal(plume.userData.core.material.uniforms.uDiamondStrength.value, 1.0, 'core diamonds strongest');
  assert.equal(plume.userData.sheath.material.uniforms.uDiamondStrength.value, 0, 'sheath has no diamonds');
  assert.ok(plume.userData.outer.material.uniforms.uDiamondStrength.value > 0, 'outer has diamonds');
  // Defect 8: the fade start is per layer — the core stays bright
  // through ~90% of its length, the outer plume fades earlier into
  // a thin trail, the sheath earliest of all.
  const coreFade = plume.userData.core.material.uniforms.uFadeStart.value;
  const outerFade = plume.userData.outer.material.uniforms.uFadeStart.value;
  const sheathFade = plume.userData.sheath.material.uniforms.uFadeStart.value;
  assert.ok(coreFade < outerFade && outerFade < sheathFade,
    `fade starts core ${coreFade} < outer ${outerFade} < sheath ${sheathFade}`);
  assert.ok(coreFade <= 0.15, `core fade start ${coreFade} — bright through most of the 40 m core`);
});

test('updatePlume: turbulence, flow and diamonds are driven by live thrust', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  // Both snapshots at t=0: the wobble phase is the same for both, so
  // the comparison measures thrust, not the flicker phase.
  const half = updatePlume(plume, flameProfile({ throttle: 0.5, engines: 9, altitudeM: 0 }), 0);
  const full = updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 0);
  const outer = plume.userData.outer;
  assert.ok(full.lengthM > half.lengthM * 1.3, `full ${full.lengthM} vs half ${half.lengthM} m`);
  assert.ok(full.widthM > half.widthM, 'wider at full thrust');
  assert.ok(full.opacity > half.opacity, 'brighter at full thrust');
  assert.ok(outer.material.uniforms.uTurb.value > 0.7, `silhouette turbulence ${outer.material.uniforms.uTurb.value} at full thrust`);
  assert.ok(outer.material.uniforms.uFlow.value > 5, `flow speed ${outer.material.uniforms.uFlow.value} at full thrust`);
  assert.ok(outer.material.uniforms.uDiamonds.value >= 20, 'outer diamond count uniform set (22 knots at 4.7 m over the ~105 m trail)');
  assert.equal(plume.userData.core.material.uniforms.uDiamonds.value, 11, 'core gets the full knot count over its own 50 m — 4.7 m spacing');
  assert.ok(outer.material.uniforms.uBillow.value > 0.3, 'column sways at full thrust');
  assert.ok(full.sheathWidthM > full.widthM * 1.4, 'sheath wraps wider than the plume');
  assert.ok(full.sheathLengthM > full.lengthM, 'sheath trails longer than the plume');
  assert.ok(outer.scale.y > 100, `outer cone scaled to ${outer.scale.y} m at full thrust`);
  assert.ok(outer.scale.x > 4, `outer cone tip diameter ~${outer.scale.x * 2} m at full thrust`);
  assert.ok(plume.userData.core.scale.x > 3, `core tip diameter ~${plume.userData.core.scale.x * 2} m at full thrust`);
  assert.ok(outer.position.y < 0, 'cone hangs below the nozzle');
  assert.ok(outer.position.y + outer.scale.y / 2 > 3.5, 'cone top reaches the nozzle plane');
});

test('updatePlume: the base spreads on the deck at ignition and dies as the rocket climbs', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  const lift = updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 0);
  // Defect 7: at ignition the flame spreads outward along the deck.
  assert.ok(lift.baseSpreadM >= 20 && lift.baseSpreadM <= 30,
    `spread radius ${lift.baseSpreadM} m at liftoff`);
  assert.ok(lift.baseSpreadOpacity > 0.8, `spread opacity ${lift.baseSpreadOpacity} at liftoff`);
  const spread = plume.userData.spread;
  assert.equal(spread.visible, true, 'spread disc shows at ignition');
  assert.ok(Math.abs(spread.scale.x - lift.baseSpreadM) < 0.01,
    `spread disc scaled to ${spread.scale.x} m`);
  assert.equal(spread.position.y, 3.8, 'spread disc sits just above the deck (local y = drop - altitudeM - 0.2)');
  assert.ok(spread.material.opacity > 0.7, `spread disc bright at ignition (${spread.material.opacity})`);
  assert.equal(plume.userData.outer.material.uniforms.uSpread.value, 1,
    'outer cone flares at the base at full thrust on the deck');
  assert.ok(plume.userData.core.material.uniforms.uSpread.value < 0.5,
    'the core flares less than the outer plume');
  // By 500 m the exhaust no longer hits the deck: no spread.
  const high = updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 500 }), 1.0);
  assert.equal(spread.visible, false, 'spread disc gone once the rocket has climbed clear');
  assert.ok(high.baseSpreadOpacity < 0.01, `spread opacity ${high.baseSpreadOpacity} at 500 m`);
  assert.ok(plume.userData.outer.material.uniforms.uSpread.value < 0.01, 'no base flare at 500 m');
  // Cutoff kills the spread with the flame.
  updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 2.0);
  updatePlume(plume, flameProfile({ throttle: 0, engines: 9, altitudeM: 0 }), 3.0);
  assert.equal(spread.visible, false, 'spread disc hidden on cutoff');
});

test('updatePlume: the octaweb ring flashes at ignition of a 9-engine burn, then fades', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  const full = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  const ign = updatePlume(plume, full, 0);
  assert.equal(ign.ringVisible, true, '8-node ring shows at ignition');
  assert.equal(plume.userData.ring.visible, true);
  assert.equal(plume.userData.ring.position.y, 4, 'ring sits at the nozzle plane (drop)');
  assert.ok(plume.userData.ringNodes.every((n) => n.material.opacity > 0), 'all 8 nodes lit at ignition');
  const mid = updatePlume(plume, full, 1.0);
  assert.equal(mid.ringVisible, true, 'ring still showing 1 s after ignition');
  assert.ok(plume.userData.ringNodes[0].material.opacity < 1, 'ring fading as the exhausts merge');
  const late = updatePlume(plume, full, 2.0);
  assert.equal(late.ringVisible, false, 'ring gone 2 s after ignition — exhausts merged into one column');
  assert.equal(plume.userData.ring.visible, false);
  // A fresh ignition (after cutoff) flashes again.
  updatePlume(plume, flameProfile({ throttle: 0, engines: 9, altitudeM: 0 }), 3.0);
  const reign = updatePlume(plume, full, 10.0);
  assert.equal(reign.ringVisible, true, 'ring flashes again on re-ignition');
});

test('updatePlume: the flame flickers in time at fixed thrust (not a canned loop)', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  const p = flameProfile({ throttle: 1, engines: 9, altitudeM: 0 });
  const a = updatePlume(plume, p, 0);
  const b = updatePlume(plume, p, 0.006);
  assert.notEqual(a.lengthM, b.lengthM, 'length surges between frames at full thrust');
  assert.ok(Math.abs(a.lengthM - b.lengthM) > 2, `flicker swing ${Math.abs(a.lengthM - b.lengthM).toFixed(1)} m at full thrust`);
  // Same thrust, different instant: the shader time uniform moves too.
  assert.notEqual(plume.userData.outer.material.uniforms.uTime.value, 0, 'shader time advances');
});

test('updatePlume: landing burn is one narrow plume; cutoff kills it', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  const land = updatePlume(plume,
    flameProfile({ throttle: 0.85, engines: 1, altitudeM: 500 }), 2.0);
  assert.equal(plume.visible, true);
  // Reference brief §2: the whole visible landing plume is 30-46 m.
  assert.ok(land.lengthM >= 30 && land.lengthM <= 46, `landing plume ${land.lengthM} m — reference target 30-46 m`);
  assert.ok(land.coreLengthM >= 30 && land.coreLengthM <= 46, `landing bright core ${land.coreLengthM} m`);
  assert.ok(land.widthM < 3.5, `landing plume ${land.widthM} m wide — one engine`);
  assert.equal(plume.children.length, 9, 'still one column, no extra plumes');
  assert.equal(plume.userData.ring.visible, false, 'no octaweb ring on a 1-engine burn');
  updatePlume(plume, flameProfile({ throttle: 0, engines: 1, altitudeM: 0 }), 3.0);
  assert.equal(plume.visible, false, 'engines off means no flame');
});

test('plumeCold: hides a plume, zeroes a legacy sprite', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 0);
  plumeCold(plume, 9);
  assert.equal(plume.visible, false);
  const sprite = new Obj('flame');
  sprite.material = { opacity: 0.8 };
  plumeCold(sprite, 9);
  assert.equal(sprite.material.opacity, 0);
});

/* --- Merged fire (2026-12-09): BlendSwap-equivalent GLB plume geometry
 * + real-video texture slot. The GLB is built by
 * tools/build-flame-plume-glb.mjs to the BlendSwap spec (conical meshes
 * with a displace modifier and alpha flame texturing) because the
 * BlendSwap .blend itself is login-gated. The video texture is the
 * SKIN; thrust still decides the plume's length, width and brightness.
 * The vinish.dev thrust loop is NOT used here — the user rejected it as
 * not real (stylised game flame). --- */

test('plumeGLBSpec: the GLB matches the sim plume cones (outer/core/sheath)', () => {
  const spec = plumeGLBSpec();
  assert.equal(spec.url, 'assets/flame-plume.glb');
  assert.equal(spec.meshes.length, 3, 'outer, core, sheath');
  const names = spec.meshes.map(m => m.name);
  assert.deepEqual(names, ['flame plume outer', 'flame plume core', 'flame plume sheath']);
  // The radii match createPlume's CylinderGeometry exactly, so the GLB
  // geometry drops in without changing the plume's shape or scale.
  assert.deepEqual([spec.meshes[0].radiusTop, spec.meshes[0].radiusBottom], [0.45, 1.0]);
  assert.deepEqual([spec.meshes[1].radiusTop, spec.meshes[1].radiusBottom], [0.42, 1.0]);
  assert.deepEqual([spec.meshes[2].radiusTop, spec.meshes[2].radiusBottom], [0.50, 1.15]);
  assert.equal(spec.meshes[0].radialSegments, 32);
  assert.equal(spec.texture.alpha, true, 'the GLB carries an alpha flame texture');
  assert.equal(spec.texture.diamondSpacingM, 4.7, 'Mach-diamond bands baked at the measured spacing');
  assert.equal(spec.texture.knots, 11, '11 knots over the bright core');
  assert.equal(spec.unitHeight, 1, 'unit height, centred at the origin');
  assert.equal(spec.uvNozzle, 1, 'uv.y = 1 at the nozzle, 0 at the tip');
});

test('plumeGLBSpec: assets/flame-plume.glb is a valid glTF 2.0 binary', () => {
  const glbPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'flame-plume.glb');
  const b = readFileSync(glbPath);
  assert.equal(b.slice(0, 4).toString(), 'glTF', 'GLB magic');
  assert.equal(b.readUInt32LE(4), 2, 'glTF version 2');
  assert.equal(b.readUInt32LE(8), b.length, 'GLB total length matches the file');
  const jsonLen = b.readUInt32LE(12);
  const doc = JSON.parse(b.slice(20, 20 + jsonLen).toString());
  assert.deepEqual(doc.meshes.map(m => m.name),
    ['flame plume outer', 'flame plume core', 'flame plume sheath']);
  assert.equal(doc.images.length, 1, 'one embedded flame texture');
  assert.equal(doc.images[0].mimeType, 'image/png');
  assert.ok(doc.materials.every(m => m.alphaMode === 'BLEND' && m.doubleSided === true),
    'all plume materials are transparent + double-sided');
  // Every mesh primitive references a real geometry (POSITION/NORMAL/UV
  // + indices) and a material — the file is loadable, not a stub.
  for (const m of doc.meshes) {
    const p = m.primitives[0];
    assert.ok(p.attributes.POSITION !== undefined && p.attributes.NORMAL !== undefined &&
      p.attributes.TEXCOORD_0 !== undefined && p.indices !== undefined, `${m.name} has full geometry`);
    const posAcc = doc.accessors[p.attributes.POSITION];
    assert.ok(posAcc.count > 100, `${m.name} has ${posAcc.count} vertices`);
    assert.ok(Array.isArray(posAcc.min) && Array.isArray(posAcc.max), 'POSITION has min/max');
  }
});

test('videoTextureParams: playback rate and brightness follow live throttle', () => {
  const off = videoTextureParams({ throttle: 0 });
  assert.ok(off.playbackRate < 1, 'throttled video plays slow');
  assert.ok(off.brightness <= 0.6, 'throttled video is dim (v7 floor 0.6, was 0.4)');
  const half = videoTextureParams({ throttle: 0.5 });
  const full = videoTextureParams({ throttle: 1 });
  assert.ok(half.playbackRate > off.playbackRate && full.playbackRate > half.playbackRate,
    'video plays faster with thrust');
  assert.ok(half.brightness > off.brightness && full.brightness > half.brightness,
    'video brightens with thrust');
  assert.ok(full.playbackRate > 1, 'full thrust plays the video fast');
  assert.ok(full.brightness > 0.9, 'full thrust is bright');
  assert.equal(full.mix, 0.85, 'the video surface shows strongly over the shader');
  // The video never decides the plume size — only the surface.
  assert.equal(videoTextureParams({ throttle: 1 }).lengthM, undefined,
    'video params carry no geometry of their own');
});

test('fragment shader: the video texture slot is present and guarded', () => {
  assert.ok(fragmentShader.includes('uVideoTex'), 'fragment shader samples a video texture');
  assert.ok(fragmentShader.includes('uVideoMix'), 'fragment shader has a video mix');
  assert.ok(fragmentShader.includes('uVideoScroll'), 'fragment shader scrolls the video texture');
  assert.ok(fragmentShader.includes('uVideoMix > 0.001'), 'the video blend is guarded — mix 0 leaves the shader untouched');
  assert.ok(fragmentShader.includes('texture2D(uVideoTex'), 'the video is sampled from the texture slot');
  // Black/transparent pixels contribute nothing, so a fire-on-black
  // clip blends cleanly and the slot never paints a background box.
  assert.ok(fragmentShader.includes('vidLum'), 'the blend is luminance-weighted');
});

test('setPlumeVideoTexture: sets the video slot on the plume materials', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  // The slot starts empty (mix 0) — the procedural shader is the surface.
  assert.equal(plume.userData.outer.material.uniforms.uVideoMix.value, 0, 'video slot off by default');
  assert.equal(plume.userData.core.material.uniforms.uVideoMix.value, 0);
  const fakeTex = { isTexture: true, name: 'real exhaust video' };
  assert.equal(setPlumeVideoTexture(plume, fakeTex, 0.7), true);
  assert.equal(plume.userData.outer.material.uniforms.uVideoTex.value, fakeTex, 'outer takes the video');
  assert.equal(plume.userData.core.material.uniforms.uVideoTex.value, fakeTex, 'core takes the video');
  assert.equal(plume.userData.sheath.material.uniforms.uVideoTex.value, fakeTex, 'sheath takes the video');
  assert.equal(plume.userData.tongueA.material.uniforms.uVideoTex.value, fakeTex, 'tongue A takes the video (v7)');
  assert.equal(plume.userData.tongueB.material.uniforms.uVideoTex.value, fakeTex, 'tongue B takes the video (v7)');
  assert.equal(plume.userData.outer.material.uniforms.uVideoMix.value, 0.7, 'mix is set');
  assert.equal(plume.userData.videoMix, 0.7, 'mix is recorded on the plume');
  // A non-plume is refused, and a null texture clears the mix to 0.
  assert.equal(setPlumeVideoTexture(new Obj('not a plume'), fakeTex, 0.7), false);
  assert.equal(setPlumeVideoTexture(plume, null, 0), true);
  assert.equal(plume.userData.outer.material.uniforms.uVideoMix.value, 0, 'mix 0 turns the slot off');
});

test('loadPlumeGLB / attachPlumeGLB: no fake plume when the GLB fails (2026-12-10)', async () => {
  assert.equal(await loadPlumeGLB('assets/flame-plume.glb'), null,
    'no window in Node, so the GLB loader returns null instead of throwing');
  const plume = createPlume(fakeTHREE, { drop: 4 });
  assert.equal(await attachPlumeGLB(plume, 'assets/flame-plume.glb'), false,
    'attach resolves false in Node — and there is no substitute geometry');
  assert.equal(plume.userData.glbLoaded, false, 'flagged as failed');
  assert.equal(plume.userData.glbFailed, true, 'failure is recorded');
  assert.equal(plume.userData.glbSource, 'none', 'no source at all, never a fallback');
  assert.equal(plume.visible, false, 'the plume stays hidden, not a cylinder substitute');
  assert.equal(plume.userData.outer.geometry.isCylinder, true, 'the cone geometry is untouched — only hidden');
  assert.equal(updatePlume(plume, flameProfile({throttle:1, engines:9, altitudeM:0}), 1).visible,false,'ignition cannot expose substitute geometry');
  assert.equal(await attachPlumeGLB(new Obj('not a plume')), false, 'a non-plume is refused');
});

test('videoTextureParams: exact playback and brightness at the throttle ends', () => {
  assert.equal(videoTextureParams({ throttle: 0 }).playbackRate, 0.5, 'idle video plays at half speed');
  assert.equal(videoTextureParams({ throttle: 1 }).playbackRate, 1.5, 'full thrust plays the video fast');
  // v7: the brightness floor is 0.6 (was 0.4) — the videotex landing
  // burn at ~0.55 throttle dimmed the real-fire surface to 0.73 and
  // the bright core read as a ~10 m stub. The video is only the
  // surface; it must never dim the plume into a stub at partial
  // throttle.
  assert.equal(videoTextureParams({ throttle: 0 }).brightness, 0.6, 'idle video is dim, not black');
  assert.equal(videoTextureParams({ throttle: 1 }).brightness, 1.0, 'full thrust is full bright');
  assert.equal(videoTextureParams({ throttle: 0.5 }).playbackRate, 1.0, 'half throttle plays at normal speed');
  assert.equal(videoTextureParams({ throttle: 0.5 }).brightness, 0.8, 'half throttle is 0.8 bright (was 0.7)');
});

test('fragment shader: the video surface is brightness-scaled and repeated around the plume', () => {
  assert.ok(fragmentShader.includes('uVideoBright'), 'fragment shader has a video brightness uniform');
  assert.ok(fragmentShader.includes('uVideoRepeat'), 'fragment shader has a video repeat uniform');
  assert.ok(fragmentShader.includes('vid.rgb * uVideoBright'), 'the video colour is scaled by live-throttle brightness');
  assert.ok(fragmentShader.includes('fract(vUv.x * uVideoRepeat)'), 'the video repeats around the circumference so the flame faces the camera from any view');
});

test('createPlume: video uniforms start at full brightness, repeated twice', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  for (const part of ['outer', 'core', 'sheath']) {
    const u = plume.userData[part].material.uniforms;
    assert.equal(u.uVideoBright.value, 1.0, `${part} video brightness defaults to 1`);
    assert.equal(u.uVideoRepeat.value, 2.0, `${part} video repeats twice around the plume`);
  }
});

test('loadPlumeVideo / attachPlumeVideo: resolve to no-video in Node (no browser)', async () => {
  assert.equal(await loadPlumeVideo(null, ['assets/fire-video.mp4', 'assets/fire-video.webm']), null,
    'no window/document in Node, so the video loader returns null instead of throwing');
  const plume = createPlume(fakeTHREE, { drop: 4 });
  assert.equal(await attachPlumeVideo(plume, null, ['assets/fire-video.mp4']), false,
    'attach resolves false in Node and leaves the procedural surface in place');
  assert.equal(plume.userData.videoEl, undefined, 'no video element is stored in Node');
  assert.equal(await attachPlumeVideo(new Obj('not a plume'), null, ['assets/fire-video.mp4']), false,
    'a non-plume is refused');
});

test('updatePlume: the video skin follows LIVE throttle — playback rate and brightness', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  let paused = false;
  const fakeVideo = { playbackRate: 1, paused: false,
    play() { this.paused = false; return undefined; },
    pause() { paused = true; this.paused = true; } };
  plume.userData.videoEl = fakeVideo;
  // Full thrust: fast and bright.
  updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 1);
  assert.equal(fakeVideo.playbackRate, 1.5, 'full thrust plays the video at 1.5x');
  for (const part of ['outer', 'core', 'sheath', 'tongueA', 'tongueB']) {
    assert.equal(plume.userData[part].material.uniforms.uVideoBright.value, 1.0,
      `${part} video is full bright at full thrust`);
  }
  // Half throttle: normal speed, mid brightness.
  updatePlume(plume, flameProfile({ throttle: 0.5, engines: 9, altitudeM: 0 }), 2);
  assert.equal(fakeVideo.playbackRate, 1.0, 'half throttle plays the video at 1x');
  assert.equal(plume.userData.outer.material.uniforms.uVideoBright.value, 0.8,
    'half throttle dims the video to 0.8 (v7 floor, was 0.7)');
  // Engines off: the plume hides and the video pauses; ignition resumes it.
  assert.equal(paused, false, 'video still playing while burning');
  updatePlume(plume, flameProfile({ throttle: 0, engines: 9, altitudeM: 0 }), 3);
  assert.equal(paused, true, 'video pauses with the engines off');
  fakeVideo.paused = true;
  updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 4);
  assert.equal(fakeVideo.paused, false, 'ignition resumes the video');
});

test('attachPlumeGLB failure never clobbers an attached video texture', async () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  const fakeTex = { isTexture: true, name: 'Mixkit 52292 real fire' };
  assert.equal(setPlumeVideoTexture(plume, fakeTex, 0.85), true);
  // In Node the GLB load returns null, so attach resolves false —
  // the video surface must survive untouched.
  assert.equal(await attachPlumeGLB(plume, 'assets/flame-plume.glb'), false);
  assert.equal(plume.userData.outer.material.uniforms.uVideoTex.value, fakeTex,
    'failed GLB attach leaves the video texture alone');
  assert.equal(plume.userData.outer.material.uniforms.uVideoMix.value, 0.85,
    'failed GLB attach leaves the video mix alone');
  assert.equal(plume.userData.videoTexture, fakeTex, 'the recorded video texture survives');
  assert.equal(plume.userData.glbFailed, true, 'the failure is recorded');
  assert.equal(plume.visible, false, 'the plume hides instead of showing a substitute');
});

/* --- SHAPE REBUILD v7 (2026-12-09): the video-texture round proved
 * the SURFACE better but the SILHOUETTE still a straight column and
 * the landing-burn bright core back to ~10 m. A different skin on
 * the same cone cannot fix the shape — v7 works the geometry. --- */

test('updatePlume: tongue lobes break the symmetric tube — offset, shorter, narrower, same diamonds', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  const full = updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 0);
  const tA = plume.userData.tongueA;
  const tB = plume.userData.tongueB;
  // Both tongues are shorter and narrower than the outer cone, so
  // they read as side lobes, not a second column.
  assert.ok(tA.scale.y < full.lengthM, `tongue A ${tA.scale.y} m < outer ${full.lengthM} m`);
  assert.ok(tB.scale.y < full.lengthM, `tongue B ${tB.scale.y} m < outer ${full.lengthM} m`);
  assert.ok(tA.scale.x < full.widthM / 2, `tongue A radius ${tA.scale.x} m < outer radius ${full.widthM / 2} m`);
  assert.ok(tB.scale.x < full.widthM / 2, `tongue B radius ${tB.scale.x} m < outer radius ${full.widthM / 2} m`);
  // They sit off the axis, on opposite sides, so the composite
  // outline bulges on one side and cuts in on the other.
  assert.ok(Math.abs(tA.position.x) > full.widthM * 0.1, `tongue A offset ${tA.position.x} m off the axis`);
  assert.ok(Math.abs(tB.position.x) > full.widthM * 0.1, `tongue B offset ${tB.position.x} m off the axis`);
  assert.ok(Math.sign(tA.position.x) !== Math.sign(tB.position.x), 'tongues sit on opposite sides');
  // Same Mach-diamond count and phase as the outer plume, so the
  // banding reinforces instead of washing out.
  assert.equal(tA.material.uniforms.uDiamonds.value, plume.userData.outer.material.uniforms.uDiamonds.value,
    'tongue A carries the outer diamond count');
  assert.equal(tB.material.uniforms.uDiamonds.value, plume.userData.outer.material.uniforms.uDiamonds.value,
    'tongue B carries the outer diamond count');
  // They wander: same thrust, a different instant, different offsets.
  const aX = tA.position.x;
  updatePlume(plume, flameProfile({ throttle: 1, engines: 9, altitudeM: 0 }), 0.37);
  assert.notEqual(plume.userData.tongueA.position.x, aX, 'tongue A wanders laterally with the flicker');
});

test('updatePlume: the landing-burn bright core stays bright at partial throttle', () => {
  const plume = createPlume(fakeTHREE, { drop: 4 });
  // The videotex run caught the burn at ~0.55 throttle and the core
  // read as a ~10 m stub: the video surface dimmed to 0.73 and the
  // valleys between the knots went dark. At 0.55 throttle the video
  // surface must stay bright and the core's brightness floor must
  // hold, so the core reads as a continuous 30-46 m column.
  const land = updatePlume(plume, flameProfile({ throttle: 0.55, engines: 1, altitudeM: 1700 }), 510);
  assert.ok(land.coreLengthM >= 30 && land.coreLengthM <= 46,
    `landing bright core ${land.coreLengthM} m at 0.55 throttle — reference target 30-46 m`);
  assert.ok(plume.userData.core.material.uniforms.uVideoBright.value >= 0.8,
    `video surface ${plume.userData.core.material.uniforms.uVideoBright.value} at 0.55 throttle — v7 floor 0.6`);
  assert.ok(plume.userData.core.material.uniforms.uFadeStart.value <= 0.15,
    'core fade start keeps the core bright through most of its length');
  // The core is opaque enough to read as a bright column, not a wisp.
  assert.ok(plume.userData.core.material.uniforms.uOpacity.value > 0.7,
    `core opacity ${plume.userData.core.material.uniforms.uOpacity.value} at 0.55 throttle`);
});
