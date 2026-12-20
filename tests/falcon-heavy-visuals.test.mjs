import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import Heavy from '../universe-heavy.js';
import Falcon from '../universe-falcon.js';
import Cues from '../universe-cues.js';

/* Falcon Heavy visuals + integration contract. Physics is pinned by
 * falcon-heavy-physics.test.mjs; here: real dimensions, shared
 * triple-core scene graph (one GPU copy per identical image),
 * plume counts by phase (27 / 9 / 1), nose cones, LZ-1/LZ-2 pads
 * and droneship, vehicle-aware fuel warning, follow/control
 * selection, Heavy cues, and the app/index wiring. */

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../tools/shell.html', import.meta.url), 'utf8');
const model = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');

/* Load THREE the way the fuel-declaration tests do, for real
 * scene-graph construction without a browser. */
const ctx = vm.createContext({ console });
ctx.window = ctx; ctx.self = ctx;
vm.runInContext(readFileSync(new URL('../lib/three.min.js', import.meta.url), 'utf8'), ctx);
const T = ctx.THREE;

test('dimensions are the real Heavy stack', () => {
  const d = Heavy.DIMS;
  assert.equal(d.stackHeightM, 70);
  assert.equal(d.widthAcrossCoresM, 12.2);
  assert.equal(d.coreDiameterM, 3.66);
  assert.equal(d.sideBoosterLengthM, 42.6);
  // Centre-to-centre spacing from width and diameter.
  assert.ok(Math.abs(d.coreSpacingM - (12.2 - 3.66) / 2) < 1e-9);
  assert.ok(Math.abs(2 * d.coreSpacingM + d.coreDiameterM - 12.2) < 1e-9);
  // Nose cone completes the side booster to 42.6 m.
  assert.ok(Math.abs(d.noseConeBaseM + d.noseConeHeightM - 42.6) < 1e-9);
  assert.equal(d.padSeparationM, 300);
});

test('vehicle selector: Heavy proven-Moon default, Falcon 9 selectable, locked in flight', () => {
  assert.match(index, /<option value="falcon-heavy" selected>Falcon Heavy<\/option>/); /* route-audit proven default */
  assert.match(index, /<select id="lcFollowCore">/);
  assert.match(index, /universe-heavy\.js/);
  // Mission options carry the vehicle; Heavy centre defaults to
  // the auto droneship, not the scene LZ.
  assert.match(app, /launchState\.identity=Object\.freeze\(\{vehicle:launchState\.vehicle,/); /* deep-local-89 terminal-count identity */
  assert.match(app, /_heavy&&!\(/);
  // In-flight switch is refused in the UI and reverts the select.
  assert.match(app, /Vehicle is locked in flight/);
  // Physics agrees: pre-launch switch works, in-flight refused.
  const m = Falcon.createMission({});
  assert.equal(m.command({ vehicle: 'falcon-heavy' }).applied.vehicle, 'falcon-heavy');
  for (let i = 0; i < 300; i++) m.step(0.1);
  assert.equal(m.command({ vehicle: 'falcon9' }).applied.vehicle, undefined);
});

test('triple-core scene graph shares geometry, materials and textures', () => {
  // A stand-in V60 booster with textured, LUNX-painted meshes.
  const booster = new T.Group(); booster.name = 'V26_Booster_visual_ROOT';
  const tex = new T.Texture(); tex.image = { width: 1024, height: 1024 };
  const mat = new T.MeshStandardMaterial({ map: tex });
  const bodyGeo = new T.CylinderGeometry(1.83, 1.83, 42.6, 24);
  const body = new T.Mesh(bodyGeo, mat); body.name = 'booster body LUNX';
  const leg = new T.Group(); leg.name = 'leg hinge';
  leg.add(new T.Mesh(new T.BoxGeometry(0.4, 6, 0.4), mat));
  booster.add(body, leg);

  const left = Heavy.cloneBoosterCore(booster, 'side-left');
  const right = Heavy.cloneBoosterCore(booster, 'side-right');
  assert.ok(left && right);
  // Same geometry/material/texture objects — one GPU copy.
  const leftBody = left.cloneNodes.find((o) => o.name === 'booster body LUNX');
  assert.equal(leftBody.geometry, bodyGeo);
  assert.equal(leftBody.material, mat);
  assert.equal(leftBody.material.map, tex);

  // Residency: three cores cost (almost) one core.
  const one = Heavy.residencyEstimate([booster]);
  const three = Heavy.residencyEstimate([booster, left.root, right.root]);
  assert.equal(three.geometries, one.geometries);
  assert.equal(three.textures, one.textures);
  assert.equal(three.materials, one.materials);
  assert.ok(Math.abs(three.totalMiB - one.totalMiB) < 1e-9,
    `shared residency ${three.totalMiB} vs single ${one.totalMiB} MiB`);
  assert.equal(three.meshes, one.meshes * 3);

  // Mirror: clip-posed transforms copy from the original.
  leg.rotation.z = 0.7; leg.position.y = 3;
  const legIndex = left.sourceNodes.indexOf(leg);
  assert.equal(Heavy.mirrorTransforms(left, [legIndex]), 1);
  assert.ok(Math.abs(left.cloneNodes[legIndex].rotation.z - 0.7) < 1e-9);
  assert.equal(left.cloneNodes[legIndex].position.y, 3);
  // The other clone is independent until mirrored.
  assert.equal(right.cloneNodes[legIndex].position.y, 0);

  // lunx-model wires clones lazily, shared, outside the V60 root,
  // registered for culling/demand-restore, removed on Falcon 9.
  assert.match(model, /cloneBoosterCore\(booster,id\)/);
  assert.match(model, /registerAssembly\(core\.root,'booster',/);
  assert.match(model, /core\.root\.removeFromParent\(\)/);
  assert.match(model, /mirrorTransforms\(core,heavyState\.clipIndices\)/);
  // Clones re-home loader-build math + the intersectsFrustum shim the
  // renderer calls on culled meshes (drive-found: blank scene).
  assert.match(model, /o\.intersectsFrustum=function\(f\)\{return f\.intersectsObject\(this\);\}/
    , 'clone meshes carry the renderer frustum shim');
  // Nose cones cap the measured V60 visual top (textbook 39.9 m base
  // is buried in the taller interstage; drive-found flat side tops).
  assert.match(model, /heavyState\.coneBaseM=topM-0\.3/);
  // Per-core legs/fins: side cores pose from their own phase and
  // altitude, not the centre core's clip (folded-legs finding).
  assert.match(model, /poseTracks=\{legs:\[\],fins:\[\]\}/);
  // Leg/fin pose tracks must never pose the clone root: the clips
  // carry a root position track (authored [35,30,0]) that overwrote
  // anchor placement every frame (drive-measured displaced cores).
  assert.match(model, /node===booster\)continue;/);
  assert.match(model, /if\(q\.i===0\)continue; \/\* clone root is anchor-owned/);
  assert.match(model, /core\.legFraction=legFrac/);
  assert.match(model, /coreState\.phase==='landingburn'\?clamp01\(\(3000-\(coreState\.altitude\|\|0\)\)\/1500\)/);
});

test('nose cones and struts: shared geometry, real placement, no lettering', () => {
  const coneL = Heavy.buildNoseCone(T, null, 'side-left');
  const coneR = Heavy.buildNoseCone(T, null, 'side-right');
  assert.equal(coneL.geometry, coneR.geometry, 'one shared cone geometry');
  assert.equal(coneL.position.y, Heavy.DIMS.noseConeBaseM);
  assert.equal(coneL.userData.heavyNoseCone.tipM, 42.6);
  coneL.geometry.computeBoundingBox();
  const bb = coneL.geometry.boundingBox;
  assert.ok(Math.abs(bb.max.y - Heavy.DIMS.noseConeHeightM) < 0.05);
  assert.ok(Math.abs((bb.max.x - bb.min.x) - 3.66) < 0.1,
    `cone base diameter ${bb.max.x - bb.min.x}`);
  const struts = Heavy.buildStruts(T);
  assert.equal(struts.children.filter((c)=>/strut (left|right)/.test(c.name)).length, 8, 'paired struts, two heights, two sides');
  const geos = new Set(struts.children.map((s) => s.geometry));
  assert.equal(geos.size, 3, 'shared strut + fitting + bearing geometry');
  assert.equal(struts.children.filter((c)=>/linkage brace/.test(c.name)).length, 8, 'crossed truss braces');
  struts.userData.setAttached(false);
  assert.ok(struts.children.filter((c)=>c.visible).every((c)=>c.userData.stub), 'only centre stubs remain after sep');
  assert.ok(struts.children.some((c)=>c.visible), 'stubs remain');
  for (const s of struts.children.filter((c)=>/strut (left|right)/.test(c.name))) {
    assert.ok(Math.abs(s.userData.homePos.x) > Heavy.DIMS.coreRadiusM && Math.abs(s.userData.homePos.x) < Heavy.DIMS.coreSpacingM);
    assert.ok(Heavy.DIMS.strutHeightsM.includes(s.userData.homePos.y));
    assert.ok(s.scale.y < 1.6, 'slender linkage, not a full-width bar');
  }
  // batch85: stubs reparented to cores at separation return home on reset, twice
  const homes = struts.userData.stubs.map((s) => s.position.clone());
  for (let flight = 0; flight < 2; flight++) {
    const core = new T.Group(); core.position.set(50, -20, 9); core.rotation.z = 0.7;
    [...struts.userData.stubs].forEach((s) => core.attach(s));
    assert.ok(struts.userData.stubs.every((s) => s.parent === core));
    struts.userData.restoreStubs();
    struts.userData.stubs.forEach((s, i) => {
      assert.equal(s.parent, struts);
      assert.ok(s.position.distanceTo(homes[i]) < 1e-9, 'stub home restored');
      assert.equal(s.visible, true);
    });
  }
  assert.match(app, /batch85 stubs home before sync/);
  // No SPACEX lettering is introduced by the Heavy module or wiring.
  const heavySrc = readFileSync(new URL('../universe-heavy.js', import.meta.url), 'utf8');
  assert.ok(!/SPACEX/.test(heavySrc.replace(/No SPACEX lettering[^.]*\./, '')));
});

test('plume counts by phase: 27 at liftoff, 9 after side sep, 1 MVac, 1 per landing', () => {
  const m = Falcon.createMission({ vehicle: 'falcon-heavy', dragonMassKg: 27550 });
  let liftoff = null, afterSideSep = null, upper = null;
  const landingEngines = {};
  let snap;
  for (let i = 0; i < 12000 && !m.done; i++) {
    snap = m.step(0.1);
    const plan = Heavy.plumePlan(snap);
    if (!liftoff && snap.phase === 'ascent-s1' && snap.t > 5) liftoff = plan;
    if (!afterSideSep && snap.cores[0].phase !== 'attached' &&
        snap.cores[1].phase === 'attached' && snap.phase === 'ascent-s1') {
      afterSideSep = plan;
    }
    if (!upper && snap.phase === 'ascent-s2' && snap.throttle > 0.5) upper = plan;
    for (const core of snap.cores) {
      if (core.phase === 'landingburn') {
        landingEngines[core.id] = plan.cores[core.id].engines;
      }
    }
  }
  assert.equal(liftoff.totalMerlinPlumes, 27, '27 straight Merlin plumes');
  assert.equal(liftoff.cores['side-left'].engines, 9);
  assert.equal(liftoff.cores.centre.engines, 9);
  assert.equal(liftoff.cores['side-right'].engines, 9);
  assert.ok(liftoff.cores.centre.throttle < liftoff.cores['side-left'].throttle - 0.2,
    `centre throttled visibly less (${liftoff.cores.centre.throttle} vs ${liftoff.cores['side-left'].throttle})`);
  assert.equal(afterSideSep.cores.centre.engines, 9);
  assert.ok(afterSideSep.totalMerlinPlumes >= 9);
  assert.equal(upper.upper.engines, 1, 'single straight MVac plume');
  assert.equal(upper.cores.centre.engines, 0);
  assert.deepEqual(landingEngines,
    { 'side-left': 1, centre: 1, 'side-right': 1 },
    'centre-engine straight plume per recovering core');
  // Falcon 9 plan: 9 then 1, unchanged shape.
  const f9 = Falcon.createMission({});
  let f9Snap;
  for (let i = 0; i < 200; i++) f9Snap = f9.step(0.1);
  const f9Plan = Heavy.plumePlan(f9Snap);
  assert.equal(f9Plan.totalMerlinPlumes, 9);
  assert.equal(f9Plan.upper.engines, 0);
});

test('LZ-1/LZ-2 pads 300 m apart and a functional droneship deck', () => {
  const len = Math.hypot(62, 162);
  const sites = Heavy.padSitePositions({ x: 16, y: 2, z: -34 }, { x: 62 / len, z: 162 / len });
  const gap = Math.hypot(sites['LZ-2'].x - sites['LZ-1'].x,
    sites['LZ-2'].z - sites['LZ-1'].z);
  assert.ok(Math.abs(gap - 300) < 1e-6, `pad gap ${gap}`);
  assert.equal(sites['LZ-1'].downrangeM, -150);
  assert.equal(sites['LZ-2'].downrangeM, 150);
  const pad = Heavy.buildLandingPad(T, 'LZ-1', 12);
  assert.equal(pad.userData.heavyPad.name, 'LZ-1');
  assert.ok(pad.children.some((c) => /landing ring/.test(c.name)));
  const ship = Heavy.buildDroneship(T);
  assert.equal(ship.userData.heavyDroneship.deckLengthM, 70);
  assert.equal(ship.userData.heavyDroneship.deckWidthM, 46);
  assert.ok(ship.children.some((c) => c.name === 'droneship deck'));
  assert.ok(ship.children.some((c) => /landing ring/.test(c.name)));
  // App stations the ship at the modelled centre site and poses
  // side cores onto their pads.
  assert.match(app, /lcDroneshipStation\(L,snap\)/);
  assert.match(app, /lcCorePose\(L,_core,_anchor,_sitePos,_core\.landingSite\.downrangeM,_gap/);
});

test('fuel warning is vehicle-aware: Moon declaration on Heavy does not warn falsely', () => {
  // 18,043 kg declared, capsule 12,519 kg -> flown 27,543 kg.
  const flown = 9500 + 18043;
  const heavy = Heavy.liftWarning({ vehicle: 'falcon-heavy', flownMassKg: flown, kitKg: flown - 12519 });
  assert.equal(heavy.warn, false);
  assert.ok(!/may not reach orbit/.test(heavy.text || ''));
  assert.match(heavy.text, /Heavy lifts this mass/);
  const f9 = Heavy.liftWarning({ vehicle: 'falcon9', flownMassKg: flown, kitKg: flown - 12519 });
  assert.equal(f9.warn, true);
  assert.match(f9.text, /Falcon may not reach orbit/);
  // Genuinely too heavy still warns on Heavy (60 t fails physics).
  const sixty = Heavy.liftWarning({ vehicle: 'falcon-heavy', flownMassKg: 60000, kitKg: 47500 });
  assert.equal(sixty.warn, true);
  // No kit, no warning, either vehicle.
  assert.equal(Heavy.liftWarning({ vehicle: 'falcon-heavy', flownMassKg: 12519, kitKg: 0 }).text, null);
  assert.equal(Heavy.liftWarning({ vehicle: 'falcon9', flownMassKg: 12519, kitKg: 0 }).text, null);
  // Panel wiring uses it.
  assert.match(app, /window\.UniverseHeavy\?\.liftWarning\(\{vehicle:lcIsHeavy\(\)\?'falcon-heavy':'falcon9',flownMassKg:plan\.flownMassKg,kitKg:plan\.kitKg\}\)/);
  // Margin honesty: exact-minimum is never plainly "sufficient"
  // (18,043 kg gave 3,130.2 vs actual 3,141.9 m/s and failed).
  // Panel now flags <5% over required in red + capture-cost copy;
  // walkthrough summary judges total with thin-margin wording.
  assert.match(app, /plan\.dvMps<plan\.requiredDvMps\*1\.05/);
  assert.match(app, /Below the ideal departure speed\. Capture costs extra\./);
  const walk = readFileSync(new URL('../universe-walkthrough.js', import.meta.url), 'utf8');
  assert.match(walk, /enough for the total, thin margin/);
  assert.match(walk, /that minimum does NOT capture/);
  // Reserve guidance matches the proven setting (d3187e4):
  // 27,000 kg Moon declaration at 30 t/core, not the stale 55.9.
  assert.match(app, /resEl\.value='30';lcFlightCmd\(\{stage1ReserveKg:30000\}\)/);
  assert.match(app, /lcNumInput\('lcReserve',30\)>30/);
  assert.match(walk, /178×204 km parking orbit, all cores land/);
  assert.ok(!/set Reserve to ~55\.9/.test(app), 'no stale 55.9 guidance');
});

test('follow/control selection: manual flies one booster, others guided', () => {
  assert.deepEqual(Heavy.followSelection('side-left', 'falcon-heavy'),
    { follow: 'side-left', controlBooster: 'side-left' });
  assert.deepEqual(Heavy.followSelection('dragon', 'falcon-heavy'),
    { follow: 'dragon', controlBooster: null });
  const f9 = Heavy.followSelection('side-right', 'falcon9');
  assert.equal(f9.follow, 'centre');
  assert.ok(f9.note);
  assert.match(app, /controlBooster:sel\.controlBooster/);
  // Camera anchors on the followed core; overlay escape untouched.
  const cam = readFileSync(new URL('../universe-launch-cam.js', import.meta.url), 'utf8');
  assert.match(cam, /L\.heavyAnchors\[st\.followCore\]/);
  assert.match(model, /Return to flight/);
});

test('Heavy cues fire from physics hooks; no stage names in cue labels', () => {
  const engine = Cues.createCueEngine({});
  const base = {
    vehicle: 'falcon-heavy', phase: 'ascent-s1', t: 140,
    cores: [{ id: 'side-left', phase: 'attached' },
      { id: 'centre', phase: 'attached' },
      { id: 'side-right', phase: 'attached' }],
    booster: { phase: 'attached' },
    cues: {
      staging: { secondsToWindow: 2 },
      sideSep: { secondsToWindow: 2, windowOpen: true },
      centreMeco: { secondsToWindow: 60 },
      centreRecovery: { windowOpen: false, mode: 'droneship' },
      landingBurn: { secondsToWindow: null },
      boosterHeat: { windowOpen: false },
      boosterAttitude: { windowOpen: false }
    }
  };
  let res = engine.update(base, null);
  assert.ok(res.active.some((c) => c.id === 'side-sep'), 'side-sep cue');
  assert.ok(!res.active.some((c) => c.id === 'staging'),
    'generic staging cue silent on Heavy');
  // After side separation, centre MECO cue arms.
  const after = structuredClone(base);
  after.t = 190;
  after.cores[0].phase = 'boostback'; after.cores[2].phase = 'boostback';
  after.cues.sideSep.secondsToWindow = null;
  after.cues.centreMeco.secondsToWindow = 2;
  res = engine.update(after, null);
  assert.ok(res.active.some((c) => c.id === 'centre-meco'), 'centre-meco cue');
  assert.ok(!res.active.some((c) => c.id === 'side-sep'), 'side-sep expired');
  // Expendable centre recovery warns.
  const expended = structuredClone(after);
  expended.phase = 'ascent-s2';
  expended.cues.centreRecovery = { windowOpen: true, mode: 'expendable' };
  res = engine.update(expended, null);
  assert.ok(res.active.some((c) => c.id === 'recovery'), 'recovery cue');
  for (const cue of Object.values(engine.cues)) {
    assert.ok(!/stage/i.test(cue.label), `no stage name: ${cue.label}`);
  }
  // Event popups (2 s HUD) exist for the Heavy sequence.
  for (const type of ['side-booster-separation', 'centre-meco', 'centre-separation']) {
    assert.ok(app.includes(`'${type}':`), `event text ${type}`);
  }
});

test('side plumes share centre GLB geometry, video texture and nozzle anchors', () => {
  const mkPlume = () => {
    const g = new T.Group();
    g.userData = { isFlamePlume: true, drop: 4 };
    for (const k of ['outer', 'core', 'sheath']) {
      const mesh = new T.Mesh(new T.CylinderGeometry(0.4, 1, 1, 8),
        new T.MeshBasicMaterial());
      g.userData[k] = mesh; g.add(mesh);
    }
    return g;
  };
  const centre = mkPlume(), side = mkPlume();
  centre.userData.glbLoaded = true;
  centre.userData.videoTexture = new T.Texture();
  centre.userData.nozzleAnchors = [{ x: 0, y: 0, z: 0 }, { x: 1.35, y: 0, z: 0 }];
  let videoSet = null;
  const flameApi = { setPlumeVideoTexture: (p, tex) => { videoSet = tex; p.userData.videoTexture = tex; return true; } };
  assert.equal(Heavy.sharePlumeAssets(centre, side, flameApi), true);
  assert.equal(side.userData.outer.geometry, centre.userData.outer.geometry);
  assert.equal(videoSet, centre.userData.videoTexture);
  assert.equal(side.userData.glbSource, 'glb-shared');
  assert.deepEqual(side.userData.nozzleAnchors, centre.userData.nozzleAnchors);
  // Not yet loaded: sharing waits, plume stays hidden, no substitute.
  const centre2 = mkPlume(), side2 = mkPlume();
  assert.equal(Heavy.sharePlumeAssets(centre2, side2, flameApi), false);
  // Centre GLB failure fails the side plume honestly.
  centre2.userData.glbFailed = true;
  assert.equal(Heavy.sharePlumeAssets(centre2, side2, flameApi), true);
  assert.equal(side2.userData.glbFailed, true);
  assert.equal(side2.visible, false);
});

test('side-core LOD mirrors centre rules: merlin/detail gated, bell/effects never, close = full', () => {
  const C = Heavy.classifyBoosterMesh;
  // Merlin internals by finish kind/region (pipe/fastener in the
  // merlin region included, exterior pipe stays detail).
  assert.equal(C({ name: 'turbopump', fin: { kind: 'engine', region: 'merlin' } }), 'merlin');
  assert.equal(C({ name: 'feedline clamp', fin: { kind: 'pipe', region: 'merlin' } }), 'merlin');
  assert.equal(C({ name: 'raceway pipe', fin: { kind: 'pipe', region: 'tank' } }), 'detail');
  assert.equal(C({ name: 'engine part', fin: { kind: 'engine' } }), 'merlin');
  // Name fallback only for unclassified meshes under merlin/octaweb.
  assert.equal(C({ name: 'Merlin injector', path: ['Octaweb'], fin: null }), 'merlin');
  assert.equal(C({ name: 'tank skin', path: ['Octaweb'], fin: null }), 'detail');
  assert.equal(C({ name: 'LUNX body panel', fin: { kind: 'skin', region: 'tank' } }), 'detail');
  // Bell/nozzle exteriors and effects are never gated.
  assert.equal(C({ name: 'Merlin bell', fin: { kind: 'engine', region: 'merlin' } }), null);
  assert.equal(C({ name: 'nozzle extension', fin: { kind: 'bell' } }), null);
  assert.equal(C({ name: 'exhaust plume mesh', fin: null }), null);
  // Bands with hysteresis, identical to the scene LOD.
  const H = Heavy.lodShouldHide;
  assert.equal(H('detail', { px: 0.4, hidden: false }), true);
  assert.equal(H('detail', { px: 0.6, hidden: false }), false);
  assert.equal(H('detail', { px: 1.0, hidden: true }), true);
  assert.equal(H('detail', { px: 1.3, hidden: true }), false);
  assert.equal(H('merlin', { bayPx: 10, bayDistM: 400, hidden: false, view: 'chase' }), true);
  // Side-core Merlin band is stricter than the centre's 14/18 px:
  // internals are 3.26M tris/core occluded by the bells, so they
  // stay hidden until the bay is inspection-large on screen.
  assert.equal(H('merlin', { bayPx: 71, bayDistM: 55, hidden: false, view: 'ground' }), true);
  assert.equal(H('merlin', { bayPx: 100, bayDistM: 55, hidden: true, view: 'ground' }), true);
  assert.equal(H('merlin', { bayPx: 120, bayDistM: 55, hidden: true, view: 'ground' }), false);
  // Close up and bottom view: full quality, LUNX range untouched.
  assert.equal(H('merlin', { bayPx: 2, bayDistM: 30, hidden: false, view: 'chase' }), false);
  assert.equal(H('merlin', { bayPx: 2, bayDistM: 900, hidden: false, view: 'bottom' }), false);
  assert.equal(H('detail', { px: 400, hidden: true }), false);
  // Invalid measurements fail open (shown).
  assert.equal(H('detail', { px: NaN, hidden: false }), false);
  assert.equal(Heavy.lodPixels(1, 0, 700), Infinity);
  assert.ok(Math.abs(Heavy.lodPixels(1, 101, 700) - 14) < 1e-9);
});

test('clone instanced layers share instance buffers; LOD/placement/batch wiring', () => {
  // InstancedMesh.clone copies instanceMatrix — cloneBoosterCore
  // re-shares it so three cores keep one buffer.
  const booster = new T.Group(); booster.name = 'V26_Booster_visual_ROOT';
  const inst = new T.InstancedMesh(new T.BoxGeometry(0.1, 0.1, 0.1),
    new T.MeshStandardMaterial(), 7);
  inst.setMatrixAt(0, new T.Matrix4().makeTranslation(1, 2, 3));
  booster.add(inst);
  const core = Heavy.cloneBoosterCore(booster, 'side-left');
  const cloneInst = core.cloneNodes.find((o) => o.isInstancedMesh);
  assert.equal(cloneInst.instanceMatrix, inst.instanceMatrix);
  assert.equal(cloneInst.geometry, inst.geometry);
  assert.equal(cloneInst.material, inst.material);
  // lunx-model: authored capture, accessor ownership, initial
  // hidden mirror, anchor placement before visible, assembly
  // sphere reuse, per-frame LOD from applyRenderBudget.
  assert.match(model, /sceneLod\?\.classify\(L\)/);
  assert.match(model, /authoredVisible\(src\)/);
  assert.match(model, /hidden:authored!==false&&src\.visible===false/);
  assert.match(model, /Object\.defineProperty\(dst,'visible'/);
  assert.match(model, /core\.root\.matrixAutoUpdate=true;\s+const anchor=L\.heavyAnchors\?\.\[id\];\s+if\(anchor\)follow\(core\.root,anchor,b\);\s+core\.root\.updateMatrix\(\);updateMatrixWorld98\(core\.root,true\);/);
  assert.match(model, /registerAssembly\(core\.root,'booster',\s+boosterAssembly\?\{local:boosterAssembly\.local,radius:boosterAssembly\.radius\}:null\)/);
  assert.match(model, /sceneLodUpdate\(cam\);heavyLodUpdate\(cam\);/);
  assert.match(model, /lodHiddenTris/);
  // Placement before first render on every selection, not only at
  // creation: follow precedes visible=true in setHeavyVehicle.
  const setVehicle = model.slice(model.indexOf('function setHeavyVehicle'),
    model.indexOf('function heavyLodUpdate'));
  assert.ok(setVehicle.indexOf('follow(core.root,anchor,b)') <
    setVehicle.indexOf('core.root.visible=true'),
    'anchor placement precedes visibility');
  // app.js: vehicle batches cached per vehicle; a switch never
  // disposes (dispose frees shared attributes + hardware programs
  // and forced the re-upload/recompile OOM spike).
  assert.match(app, /L\.vehicleBatches\[L\.vehicleBatchKey\]=L\.vehicleBatch/);
  assert.match(app, /if\(!L\.vehicleBatch&&L\.vehicleBatches\[batchKey\]\)/);
  assert.ok(!/vehicleBatchKey!==batchKey\)\{L\.vehicleBatch\.dispose/.test(app),
    'no dispose-on-switch');
  assert.match(app, /vehicleBatchRoot!==L\.lunxRoot/);
});
