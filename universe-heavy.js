/* universe-heavy.js — Falcon Heavy visuals + integration helpers.
 *
 * Physics lives in universe-falcon.js (opts.vehicle='falcon-heavy',
 * snapshot.cores[] = [side-left, centre, side-right], per-core phase /
 * throttle / enginesLit / landingSite, cues.sideSep / centreMeco /
 * centreRecovery, command({vehicle}) pre-launch only and
 * command({controlBooster}) for manual return control). This module
 * owns only the Heavy-specific visual construction and the pure
 * decisions the app makes from a snapshot:
 *
 *  - Dimensions (real vehicle, metres): stack 70 m tall, 12.2 m across
 *    the three cores, core diameter 3.66 m, side booster 42.6 m
 *    including its nose cone. Centre-to-centre core spacing is
 *    therefore (12.2 - 3.66) / 2 = 4.27 m. Proportions were checked
 *    against the owner's reference models (Sketchfab Falcon Heavy GLB
 *    and the BlendSwap textured .blend) as reference only — no
 *    geometry or texture from either is shipped; the side cores are
 *    clones of the in-sim V60 booster sharing its geometry, materials
 *    and textures (one GPU copy per identical image, PR #11 pattern),
 *    with the owner's LUNX livery already painted on that booster.
 *    No SPACEX lettering is added anywhere.
 *  - Plume plan: which cores burn how many engines at what throttle,
 *    straight from snapshot.cores[]. 27 straight Merlin plumes at
 *    liftoff (9 per core, centre throttled visibly less), 9 on the
 *    centre after side separation, 1 straight MVac plume on the
 *    upper stage, centre-engine straight plume per recovering core
 *    on its landing burn (3 on boostback/entry, per physics).
 *  - Lift warning: vehicle-aware, so a Moon declaration that Heavy
 *    demonstrably lifts does not carry the Falcon 9 warning.
 *  - Follow/control selection and landing-site scene placement.
 *  - Functional LZ-1 / LZ-2 pads and the droneship deck: plain
 *    honest pads/deck at the physics landing sites, no fake scenery.
 *  - Residency accounting: unique geometry/texture counts and a MiB
 *    estimate, so Heavy vs Falcon 9 pad residency is measured, not
 *    asserted. Clones share, so Heavy adds only the nose cones,
 *    struts, pads, deck and two extra plume groups.
 *
 * UMD like universe-cues.js: window.UniverseHeavy in the browser,
 * module.exports in Node for the contract tests. THREE is passed in
 * by the caller; nothing here loads assets.
 */
(function (root) {
  'use strict';

  var DIMS = {
    stackHeightM: 70,
    widthAcrossCoresM: 12.2,
    coreDiameterM: 3.66,
    coreRadiusM: 1.83,
    coreSpacingM: 4.27, // (12.2 - 3.66) / 2, centre to centre
    sideBoosterLengthM: 42.6, // including nose cone
    noseConeHeightM: 2.7,
    noseConeBaseM: 39.9, // 42.6 - 2.7, above the booster base
    padSeparationM: 300, // LZ-1 / LZ-2, as modelled in physics
    // Attachment struts bridge the 0.61 m gap between core skins.
    strutGapM: 0.61,
    strutHeightsM: [4.2, 46.7] /* batch122 fore station at authored cone base (~48.3) minus 1.6, centre end on interstage skin; was textbook 38.4 on plain tank */
  };

  var CORE_IDS = ['side-left', 'centre', 'side-right'];
  var VEHICLES = ['falcon9', 'falcon-heavy'];

  function isHeavyVehicle(v) { return v === 'falcon-heavy'; }
  function clamp01(x) {
    x = Number(x);
    return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  }

  /* Per-core plume plan from a physics snapshot. Pure: the same
   * snapshot always yields the same plan. `upper` is the single
   * straight MVac plume, lit only after centre separation while the
   * upper stage burns (snapshot phase ascent-s2 with throttle).
   * totalMerlinPlumes counts lit Merlin engines across all cores:
   * 27 at liftoff, 9 after side separation, 1 per landing burn. */
  function plumePlan(snap) {
    var cores = (snap && Array.isArray(snap.cores)) ? snap.cores : [];
    var plan = { cores: {}, upper: { engines: 0, throttle: 0 },
      totalMerlinPlumes: 0, vehicle: (snap && snap.vehicle) || 'falcon9' };
    cores.forEach(function (core) {
      if (!core || CORE_IDS.indexOf(core.id) < 0) return;
      var engines = Math.max(0, Math.min(9,
        Math.floor(Number(core.enginesLit) || 0)));
      var throttle = engines > 0 ? clamp01(core.throttle) : 0;
      if (throttle <= 0.02) engines = 0;
      plan.cores[core.id] = {
        engines: engines, throttle: throttle,
        phase: core.phase || null,
        altitudeM: Number.isFinite(core.altitude) ? core.altitude : 0,
        speedRelMps: Number.isFinite(core.speedRel) ? core.speedRel : 0 /* batch104 */
      };
      plan.totalMerlinPlumes += engines;
    });
    if (snap && snap.phase === 'ascent-s2' && clamp01(snap.throttle) > 0.02) {
      plan.upper = { engines: 1, throttle: clamp01(snap.throttle) };
    }
    return plan;
  }

  /* Vehicle-aware lift warning for the fuel panel. Returns
   * {warn:boolean, text:string|null}. Polish27 ascent matrix:
   * the heaviest proven recoverable Crew Dragon ship is 38,030 kg
   * flown (28,000 kg declared); 42,030 kg flown (32,000 kg
   * declared) cannot reach parking orbit at all, and 60,000 kg
   * demonstrably fails. The old 45 t assurance therefore claimed
   * lift for masses physics refuses — assurance now stops at the
   * proven flown mass, and only at the proven Reserve 30. */
  var HEAVY_PROVEN_FLOWN_KG = 38030;
  function liftWarning(input) {
    var inp = input || {};
    var flown = Number(inp.flownMassKg) || 0;
    var kit = Number(inp.kitKg) || 0;
    if (isHeavyVehicle(inp.vehicle)) {
      if (flown > HEAVY_PROVEN_FLOWN_KG) {
        return { warn: true, text: 'capsule mass flown ' +
          Math.round(flown).toLocaleString('en-US') +
          ' kg including declared kit; beyond the heaviest proven ' +
          'recoverable ship (38,030 kg flown) — 42,030 kg flown ' +
          'cannot reach parking orbit in the model, physics decides' };
      }
      if (kit > 0) {
        return { warn: false, text: 'capsule mass flown ' +
          Math.round(flown).toLocaleString('en-US') +
          ' kg including declared kit; Heavy lifts this mass to ' +
          'parking orbit in the model at Reserve 30 t/core (the ' +
          '37,530 kg flown round-trip Moon ship reaches orbit)' };
      }
      return { warn: false, text: null };
    }
    if (kit > 0) {
      return { warn: true, text: 'capsule mass flown ' +
        Math.round(flown).toLocaleString('en-US') +
        ' kg including declared kit; Falcon may not reach orbit — ' +
        'physics decides (lower Reserve helps lift, or select ' +
        'Falcon Heavy)' };
    }
    return { warn: false, text: null };
  }

  /* Reserve correction decision (owner retest 2026-12-15T19:50Z:
   * spacecraft crashed again on mission-crash-1). The first fix
   * only corrected the exact untouched default (60) and treated a
   * reserve touched in ANY earlier flight of the page session as
   * explicit forever — a stale touch or a leftover 45/50 t value
   * silently re-created the lethal plan. Explicit now means
   * chosen during the CURRENT setup (after the previous
   * ignition); anything above the proven 30 t/core at Moon mass
   * is corrected unless so chosen. Warn-and-allow preserved for
   * a truly current choice. */
  function reserveExplicitCurrent(explicitAtMs, lastIgnitionAtMs) {
    return Number.isFinite(explicitAtMs) && explicitAtMs > 0 &&
      explicitAtMs > (Number(lastIgnitionAtMs) || 0);
  }
  function reserveCorrectionDecision(input) {
    var inp = input || {};
    var reserveT = Number(inp.reserveT);
    if (!isHeavyVehicle(inp.vehicle)) return { correct: false, reason: 'not-heavy' };
    if (!(Number(inp.flownMassKg) > 27000)) return { correct: false, reason: 'light' };
    if (!Number.isFinite(reserveT) || reserveT <= 30) return { correct: false, reason: 'proven' };
    if (inp.explicitCurrent) return { correct: false, reason: 'explicit-current' };
    return { correct: true, reserveT: 30, fromT: reserveT, reason: 'stale-or-default' };
  }

  /* Follow/control selection. The user flies one booster manually;
   * the others stay guided (physics command({controlBooster})).
   * Following a core never traps the camera: the selection is just
   * an id, and 'dragon' / 'centre' are always available escapes. */
  function followSelection(id, vehicle) {
    if (id === 'dragon') return { follow: 'dragon', controlBooster: null };
    if (CORE_IDS.indexOf(id) >= 0) {
      if (!isHeavyVehicle(vehicle) && id !== 'centre') {
        return { follow: 'centre', controlBooster: 'centre',
          note: 'Falcon 9 has one booster' };
      }
      return { follow: id, controlBooster: id };
    }
    return { follow: 'centre', controlBooster: 'centre' };
  }

  /* Which core a snapshot event / cue belongs to, for the 2 s HUD
   * popups. No stage names: cores are named by position only. */
  function coreLabel(id) {
    return id === 'side-left' ? 'Left booster'
      : id === 'side-right' ? 'Right booster'
      : id === 'centre' ? 'Centre booster' : 'Booster';
  }

  /* Landing-site scene placement (pure arithmetic on plain vectors
   * so Node can test it): the physics model is planar, so LZ-1 and
   * LZ-2 sit at their modelled downrange offsets (-150 m / +150 m,
   * 300 m apart) from the pad along the downrange direction. The
   * droneship stations at the centre core's modelled downrange
   * site, which the caller maps through the scene compression. */
  function padSitePositions(padPos, dirH) {
    function at(downrangeM) {
      return {
        x: padPos.x + dirH.x * downrangeM,
        y: padPos.y,
        z: padPos.z + dirH.z * downrangeM,
        downrangeM: downrangeM
      };
    }
    return { 'LZ-1': at(-DIMS.padSeparationM / 2),
      'LZ-2': at(DIMS.padSeparationM / 2) };
  }

  /* ---------------- THREE construction (browser) ---------------- */

  function collectResources(obj, into) {
    into = into || { geometries: new Set(), materials: new Set(),
      textures: new Set(), meshes: 0, nodes: 0 };
    if (!obj || typeof obj.traverse !== 'function') return into;
    obj.traverse(function (o) {
      into.nodes++;
      if (o.isMesh) into.meshes++;
      if (o.geometry) into.geometries.add(o.geometry);
      var materials = Array.isArray(o.material) ? o.material
        : o.material ? [o.material] : [];
      materials.forEach(function (m) {
        into.materials.add(m);
        Object.keys(m).forEach(function (k) {
          var v = m[k];
          if (v && v.isTexture) into.textures.add(v);
        });
        if (m.uniforms) Object.keys(m.uniforms).forEach(function (k) {
          var v = m.uniforms[k] && m.uniforms[k].value;
          if (v && v.isTexture) into.textures.add(v);
        });
      });
    });
    return into;
  }

  /* MiB estimate with the same accounting the residency tests use:
   * geometry attribute + index bytes, texture image bytes at
   * width*height*4 with a 4/3 mip factor (compressed textures count
   * their actual mip payload). Unique resources only — a shared
   * geometry/texture is counted once no matter how many cores draw
   * it, which is exactly the Heavy sharing claim. */
  function residencyEstimate(roots) {
    var res = { geometries: new Set(), materials: new Set(),
      textures: new Set(), meshes: 0, nodes: 0 };
    (roots || []).forEach(function (r) { collectResources(r, res); });
    var geometryBytes = 0;
    res.geometries.forEach(function (g) {
      var attrs = g.attributes || {};
      Object.keys(attrs).forEach(function (k) {
        var a = attrs[k];
        if (a && a.array && a.array.byteLength) {
          geometryBytes += a.array.byteLength;
        }
      });
      if (g.index && g.index.array) geometryBytes += g.index.array.byteLength;
    });
    var textureBytes = 0;
    res.textures.forEach(function (t) {
      if (Array.isArray(t.mipmaps) && t.mipmaps.length &&
          t.mipmaps[0] && t.mipmaps[0].data) {
        t.mipmaps.forEach(function (m) {
          if (m.data && m.data.byteLength) textureBytes += m.data.byteLength;
        });
        return;
      }
      var img = t.image || (t.source && t.source.data);
      var w = img && img.width, h = img && img.height;
      if (w > 0 && h > 0) textureBytes += w * h * 4 * 4 / 3;
    });
    return {
      nodes: res.nodes, meshes: res.meshes,
      geometries: res.geometries.size, materials: res.materials.size,
      textures: res.textures.size,
      geometryMiB: geometryBytes / 1048576,
      textureMiB: textureBytes / 1048576,
      totalMiB: (geometryBytes + textureBytes) / 1048576
    };
  }

  /* Clone the V60 booster for a side core. Object3D.clone shares
   * geometry and material references, so the clone draws the exact
   * same GPU buffers and the exact same LUNX livery textures — no
   * second (or third) residency copy. Returns the clone plus the
   * traversal-order node list so the caller can mirror clip-posed
   * transforms (legs, grid fins, gimbals) from the original. */
  function cloneBoosterCore(boosterRoot, id) {
    if (!boosterRoot || typeof boosterRoot.clone !== 'function') return null;
    var clone = boosterRoot.clone(true);
    clone.name = 'Falcon Heavy ' + id + ' core (shared V60 booster)';
    clone.userData.heavyCoreId = id;
    var sourceNodes = [], cloneNodes = [];
    boosterRoot.traverse(function (o) { sourceNodes.push(o); });
    clone.traverse(function (o) { cloneNodes.push(o); });
    /* InstancedMesh.clone() is the one place Object3D.clone does NOT
     * share: it copies the instanceMatrix (and instanceColor) arrays,
     * minting a second CPU array and a second GPU buffer per side
     * core for transforms that are identical in booster-local space.
     * Re-share the source attributes so an instanced detail layer
     * costs one buffer for three cores, exactly like geometry and
     * materials. The clones are never disposed individually, so the
     * shared attribute is never double-freed. */
    for (var i = 0; i < cloneNodes.length; i++) {
      var s = sourceNodes[i], c = cloneNodes[i];
      if (s && c && s.isInstancedMesh && c.isInstancedMesh) {
        c.instanceMatrix = s.instanceMatrix;
        if (s.instanceColor) c.instanceColor = s.instanceColor;
        c.count = s.count;
      }
    }
    return { root: clone, sourceNodes: sourceNodes,
      cloneNodes: cloneNodes, id: id };
  }

  /* Mirror the original booster's clip-posed node transforms onto a
   * clone. Only the listed source indices are copied (the caller
   * passes clip-target indices); everything else in the clone is
   * rigid. Visibility is NOT mirrored here — scene LOD and exhaust
   * gating are per-core decisions the caller makes. */
  function mirrorTransforms(core, indices) {
    if (!core) return 0;
    var copied = 0;
    (indices || []).forEach(function (i) {
      var s = core.sourceNodes[i], c = core.cloneNodes[i];
      if (!s || !c || s === core.sourceNodes[0]) return;
      c.position.copy(s.position);
      c.quaternion.copy(s.quaternion);
      c.scale.copy(s.scale);
      if (c.matrixAutoUpdate === false && c.updateMatrix) c.updateMatrix();
      copied++;
    });
    return copied;
  }

  /* ---- Side-core distance/detail LOD (detail only) ----
   * The scene LOD (universe-scene-lod.js) classifies only the centre
   * booster inside the V60 root; the side clones live outside that
   * root, so without this they drew EVERY detail and Merlin-internal
   * mesh at every distance — on-screen triangles roughly tripled
   * (4.9M -> 12.7M at the pad) and the shadow/transmission passes
   * paid the same triple. These helpers mirror the centre booster's
   * rules, with a stricter Merlin band for the side cores: their
   * internals are 3.26M of each clone's 3.39M managed triangles
   * (drive-measured), occluded by the bells/octaweb from every
   * exterior view, so they hide while the engine bay spans
   * <90 px (show again >110 px, never in the bottom view, never
   * within 45 m — a close inspection of that core's bay is full
   * quality). Everything else hides below 0.5 px (show >1.25 px),
   * identical to the centre. Bell/nozzle exteriors and
   * flame/exhaust effects are never
   * gated — the flown exterior and the 27 straight plumes stay at
   * full quality, and close up (the LUNX livery range) nothing is
   * hidden at all. LOD changes rendered detail only: no geometry,
   * texture, position or physics is touched, and it adds no
   * residency (records reference the shared geometry). */
  var _constrainedLOD = typeof navigator !== 'undefined' &&
    (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') ||
     (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4));
  var LOD = _constrainedLOD ? {
    merlinHidePx: 140, merlinShowPx: 170, merlinMinDistM: 0,
    detailHidePx: 3, detailShowPx: 7.5
  } : {
    merlinHidePx: 90, merlinShowPx: 110, merlinMinDistM: 45,
    detailHidePx: 0.5, detailShowPx: 1.25
  };
  var EFFECT_RE = /flame|exhaust|plume|smoke|water|deluge/i;
  var ENGINE_NAME_RE = /turbopump|injector|engine|merlin|octaweb|gimbal/i;
  /* Classify one booster mesh exactly as the scene LOD's
   * visitVehicle does for the centre booster. Input is plain data
   * so Node can test it: {name, path:[ancestor names], fin:
   * userData.v60Finish|null, materialName}. Returns 'merlin',
   * 'detail', or null (never gated). */
  function classifyBoosterMesh(info) {
    var o = info || {};
    var name = o.name || '';
    if (EFFECT_RE.test(name)) return null;
    var fin = o.fin || null;
    if ((fin && (fin.bellExterior || fin.kind === 'bell' ||
        fin.region === 'vacuum')) || /nozzle|bell/i.test(name)) return null;
    var isMerlin = false;
    if (fin && fin.region === 'merlin' &&
        (fin.kind === 'engine' || fin.kind === 'pipe' ||
         fin.kind === 'fastener')) isMerlin = true;
    else if (fin && !fin.region && fin.kind === 'engine') isMerlin = true;
    else if ((!fin || !fin.kind) && !/nozzle|bell/i.test(name)) {
      var path = (o.path || []).join('/');
      if (/merlin|octaweb/i.test(path) &&
          ENGINE_NAME_RE.test(name + ' ' + (o.materialName || ''))) {
        isMerlin = true;
      }
    }
    return isMerlin ? 'merlin' : 'detail';
  }
  /* Screen pixels spanned by a sphere, same formula as the scene
   * LOD. Invalid inputs fail open (Infinity = always shown). */
  function lodPixels(radius, dist, focal) {
    if (!(radius > 0) || !(dist > 0) || !(focal > 0)) return Infinity;
    return 2 * radius * focal / Math.max(1, dist - radius);
  }
  /* One LOD band decision with the centre booster's hysteresis.
   * kind 'merlin' uses bayPx/bayDistM/view; kind 'detail' uses the
   * mesh's own px. Returns true when the mesh should hide. */
  function lodShouldHide(kind, opts) {
    var o = opts || {};
    if (kind === 'merlin') {
      /* View-cycle budget (owner log 2026-12-14): bottom view no
         longer exempts every internal on constrained devices — it
         lowers the bay gate to 90/110 px, mirroring the centre
         booster, so cycling views cannot spike triangles or
         accumulate residency. Desktop keeps the bottom exemption. */
      if (o.view === 'bottom' && !_constrainedLOD) return false;
      if (!(o.bayDistM > LOD.merlinMinDistM)) return false;
      var bayPx = Number.isFinite(o.bayPx) ? o.bayPx : Infinity;
      var hidePx = _constrainedLOD && o.view === 'bottom' ? 90 : LOD.merlinHidePx;
      var showPx = _constrainedLOD && o.view === 'bottom' ? 110 : LOD.merlinShowPx;
      return bayPx < (o.hidden ? showPx : hidePx);
    }
    if (kind === 'detail') {
      var px = Number.isFinite(o.px) ? o.px : Infinity;
      return px < (o.hidden ? LOD.detailShowPx : LOD.detailHidePx);
    }
    return false;
  }

  /* Side-booster nose cone: a lathed ogive from the core diameter
   * at noseConeBaseM to a rounded tip at sideBoosterLengthM, in
   * booster-anchor space (y up from the booster base). One shared
   * geometry + one shared material for both sides. The material is
   * the caller's booster-white material when supplied (so the cone
   * matches the core paint and adds no texture), else a plain
   * painted-metal material. No lettering. */
  var sharedConeGeometry = null;
  function noseConeGeometry(T) {
    if (sharedConeGeometry) return sharedConeGeometry;
    var pts = [];
    var r = DIMS.coreRadiusM + 0.03; // covers the interstage skin
    var h = DIMS.noseConeHeightM;
    // Ogive profile: tangent at the base, rounded at the tip.
    for (var i = 0; i <= 16; i++) {
      var f = i / 16;
      var radius = r * Math.cos(Math.pow(f, 1.35) * Math.PI / 2);
      pts.push(new T.Vector2(Math.max(0.02, radius), f * h));
    }
    sharedConeGeometry = new T.LatheGeometry(pts, 40);
    sharedConeGeometry.name = 'Falcon Heavy nose cone (shared)';
    return sharedConeGeometry;
  }
  function buildNoseCone(T, material, id) {
    var mat = material || new T.MeshStandardMaterial({
      color: 0xf2f3f5, roughness: 0.42, metalness: 0.08 });
    var cone = new T.Mesh(noseConeGeometry(T), mat);
    cone.name = 'Falcon Heavy nose cone ' + id;
    cone.position.y = DIMS.noseConeBaseM;
    cone.castShadow = true; cone.receiveShadow = true;
    cone.userData.heavyNoseCone = {
      baseM: DIMS.noseConeBaseM, tipM: DIMS.sideBoosterLengthM,
      heightM: DIMS.noseConeHeightM, diameterM: DIMS.coreDiameterM
    };
    return cone;
  }

  /* Attachment struts between a side core and the centre core, in
   * stack-anchor space (x lateral, y up). Two struts per side at
   * the documented heights, bridging the 0.61 m skin gap. Visible
   * only while the side boosters are attached. */
  var sharedStrutGeometry = null, sharedFittingGeometry = null, sharedBearingGeometry = null;
  function buildStruts(T, material) {
    /* Real linkage, not a bar: at each attach height a pair of
     * slender tapered struts runs from two hardpoints on the side
     * core skin to a common centre-core hardpoint, with small end
     * fittings. Only the 0.61 m skin gap is bridged. */
    if (!sharedStrutGeometry) {
      sharedStrutGeometry = new T.CylinderGeometry(0.07, 0.10, 1, 10);
      sharedStrutGeometry.name = 'Falcon Heavy attachment strut (shared)';
      sharedFittingGeometry = new T.BoxGeometry(0.22, 0.30, 0.34);
      sharedFittingGeometry.name = 'Falcon Heavy strut fitting (shared)';
      sharedBearingGeometry = new T.CylinderGeometry(0.055, 0.055, 0.42, 10); /* batch121 pin, not sphere */
      sharedBearingGeometry.name = 'Falcon Heavy strut bearing (shared)';
    }
    var mat = material || new T.MeshStandardMaterial({
      color: 0x2b2f36, roughness: 0.45, metalness: 0.55 });
    var group = new T.Group();
    group.name = 'Falcon Heavy attachment struts';
    /* batch100 */
    var hardDx = Math.sqrt(DIMS.coreRadiusM * DIMS.coreRadiusM - 0.459 * 0.459);
    var up = new T.Vector3(0, 1, 0);
    [-1, 1].forEach(function (side) {
      DIMS.strutHeightsM.forEach(function (y) {
        [-0.459, 0.459].forEach(function (zSide) {
          /* batch57 vertical triangulation: hardpoints offset in y so */
          var dy = (zSide > 0 ? 0.45 : -0.45);
          var a = new T.Vector3(side * (DIMS.coreSpacingM - hardDx), y + dy, zSide);
          var b = new T.Vector3(side * hardDx, y - dy, zSide); /* batch38/100: two independent pushers per end, housings proud of skin, no coincident fittings */
          var dir = b.clone().sub(a), len = dir.length();
          var strut = new T.Mesh(sharedStrutGeometry, mat);
          strut.name = 'Falcon Heavy strut ' + (side < 0 ? 'left' : 'right') + ' y=' + y + ' z=' + zSide;
          strut.position.copy(a).add(b).multiplyScalar(0.5);
          strut.quaternion.setFromUnitVectors(up, dir.normalize());
          var aft=y<10;strut.scale.set(aft?1.7:1, len, aft?1.7:1); /* batch38 aft thrust path beefier than forward latch */
          strut.castShadow = true; strut.receiveShadow = true;
          strut.userData.homePos = strut.position.clone(); strut.userData.retractTo = b.clone();
          group.add(strut);
          [a, b].forEach(function (pt) {
            /* batch121 one housing per hardpoint (the stub, full
               size) + tangent pin through it. rotY sign: local +x
               maps to (cos,0,-sin), so radial needs atan2(-z,dx). */
            var brg = new T.Mesh(sharedBearingGeometry, mat);
            brg.name = 'Falcon Heavy strut bearing';
            brg.position.copy(pt);
            brg.rotation.set(Math.PI / 2, Math.atan2(-pt.z, pt.x - (pt === a ? side * DIMS.coreSpacingM : 0)), 0, 'YXZ');
            group.add(brg);
          });
          /* batch42: centre housing stub stays on centre core after
             separation (hardware does not vanish); setAttached hides
             only the linkage itself. */
          var stub = new T.Mesh(sharedFittingGeometry, mat);
          stub.name = 'Falcon Heavy centre attach stub';
          stub.position.copy(b);
          stub.rotation.y = Math.atan2(-b.z, b.x); stub.receiveShadow = true;
          stub.userData.stub = 'centre'; group.add(stub);
          /* batch57 side stub: hardware stays on side core too */
          var sstub = new T.Mesh(sharedFittingGeometry, mat);
          sstub.name = 'Falcon Heavy side attach stub';
          sstub.position.copy(a);
          sstub.rotation.y = Math.atan2(-a.z, a.x - side * DIMS.coreSpacingM); sstub.receiveShadow = true;
          sstub.userData.stub = side < 0 ? 'side-left' : 'side-right';
          group.add(sstub);
        });
      });
    });
    /* batch42 truss: crossed diagonal braces between the paired
       pushers at each height — a triangulated linkage holding side
       core to centre, not two parallel bars. */
    [-1, 1].forEach(function (side) {
      DIMS.strutHeightsM.forEach(function (y) {
        [[-0.459, 0.459], [0.459, -0.459]].forEach(function (zz) {
          var a = new T.Vector3(side * (DIMS.coreSpacingM - hardDx), y + (zz[0] > 0 ? 0.45 : -0.45), zz[0]);
          var b = new T.Vector3(side * hardDx, y - (zz[1] > 0 ? 0.45 : -0.45), zz[1]);
          var dir = b.clone().sub(a), len = dir.length();
          var brace = new T.Mesh(sharedStrutGeometry, mat);
          brace.name = 'Falcon Heavy linkage brace';
          brace.position.copy(a).add(b).multiplyScalar(0.5);
          brace.quaternion.setFromUnitVectors(up, dir.normalize());
          brace.scale.set(0.55, len, 0.55);
          brace.userData.homePos = brace.position.clone(); brace.userData.retractTo = b.clone();
          group.add(brace);
        });
      });
    });
    /* batch100 */
    group.children.forEach(function (c) {
      if (!c.userData.stub) { c.userData.homeScale = c.scale.clone(); c.updateMatrix(); c.matrixAutoUpdate = false; }
    });
    group.userData.heavyStruts = true;
    /* batch85: stubs are reparented onto their cores at separation
       (batch57); register each stub with its home transform so pad
       reset can return every stub to the linkage exactly, flight
       after flight — no missing/misplaced hardware on reflight. */
    var stubs = group.children.filter(function (c) { return !!c.userData.stub; });
    stubs.forEach(function (c) {
      c.userData.stubHome = { position: c.position.clone(),
        quaternion: c.quaternion.clone(), scale: c.scale.clone() };
    });
    group.userData.stubs = stubs;
    /* batch116 distance LOD: fittings/bearings subpixel beyond ~3 km */
    group.userData.setDetail = function (far, veryFar) { /* batch134 */
      group.userData._far = !!far; group.userData._veryFar = !!veryFar;
      if (group.userData._attached === false) return;
      group.children.forEach(function (c) {
        if (c.userData.stub) { c.visible = true; return; }
        c.visible = !veryFar && !(/bearing/.test(c.name) && far);
      });
    };
    group.userData.setFlex = function (thrust01, t) { /* batch147 mm flex */
      var f = 1 + 0.004 * Math.max(0, Math.min(1, thrust01 || 0)) * (1 + 0.3 * Math.sin((t || 0) * 31));
      group.children.forEach(function (c) { if (/brace/.test(c.name)) c.scale.y = f; });
    };
    group.userData.restoreStubs = function () {
      stubs.forEach(function (c) {
        if (c.parent !== group) group.add(c);
        var h = c.userData.stubHome;
        c.position.copy(h.position); c.quaternion.copy(h.quaternion);
        c.scale.copy(h.scale); c.visible = true;
      });
    };
    /* batch109 progressive release */
    group.userData.setAttached = function (attached, release) {
      group.userData._attached = attached;
      var rel = attached ? 0 : Math.max(0, Math.min(1, Number(release == null ? 1 : release) || 0));
      group.children.forEach(function (c) {
        if (c.userData.stub) { c.visible = true; return; }
        c.visible = rel < 1 && !group.userData._veryFar && !(group.userData._far && /bearing/.test(c.name)); /* batch134 */
        if (c.userData.homeScale) {
          var k = Math.max(0.001, 1 - rel);
          /* batch121 struts/braces retract into centre cradle:
             length shrinks, centre endpoint stays home. */
          if (c.userData.retractTo) {
            c.scale.set(c.userData.homeScale.x, c.userData.homeScale.y * k, c.userData.homeScale.z);
            c.position.copy(c.userData.homePos).lerp(c.userData.retractTo, rel);
          } else {
            c.scale.set(c.userData.homeScale.x * k, c.userData.homeScale.y * k, c.userData.homeScale.z * k);
          }
          c.updateMatrix();
        }
      }); /* batch57 stubs tagged centre/side-left/side-right for reparenting at separation */
    };
    return group;
  }

  /* Functional landing pad: concrete disc, painted ring and centre
   * mark, at the physics site. Plain materials, no scenery. The
   * usable landing disc in physics is landingSiteRadiusM (12 m
   * default; the app flies 8 m), so the pad disc is drawn at that
   * honest scale with a modest apron around it. */
  function buildLandingPad(T, name, radiusM) {
    var radius = Number(radiusM) > 0 ? Number(radiusM) : 12;
    var group = new T.Group();
    group.name = 'Falcon Heavy ' + name + ' pad';
    var concrete = new T.MeshStandardMaterial({
      color: 0x8a8d90, roughness: 0.95, metalness: 0 });
    var paint = new T.MeshStandardMaterial({
      color: 0xf5f6f7, roughness: 0.8, metalness: 0 });
    var disc = new T.Mesh(
      new T.CylinderGeometry(radius + 6, radius + 6, 0.35, 48), concrete);
    disc.name = name + ' concrete apron';
    disc.position.y = 0.175;
    disc.receiveShadow = true;
    group.add(disc);
    var ring = new T.Mesh(
      new T.RingGeometry(radius - 0.45, radius, 48), paint);
    ring.name = name + ' landing ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.36;
    ring.receiveShadow = true;
    group.add(ring);
    var mark = new T.Mesh(new T.CircleGeometry(1.6, 32), paint);
    mark.name = name + ' centre mark';
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 0.365;
    group.add(mark);
    group.userData.heavyPad = { name: name, radiusM: radius };
    return group;
  }

  /* Droneship: functional deck on a hull, sized like the real
   * autonomous spaceport droneships (~70 m x 46 m deck). The caller
   * stations it at the centre core's modelled landing site and
   * orients it to the local up; it carries no fake scenery. */
  function buildDroneship(T) {
    var group = new T.Group();
    group.name = 'Falcon Heavy droneship';
    var hullMat = new T.MeshStandardMaterial({
      color: 0x23272e, roughness: 0.75, metalness: 0.25 });
    var deckMat = new T.MeshStandardMaterial({
      color: 0x3a3f47, roughness: 0.9, metalness: 0.1 });
    var paint = new T.MeshStandardMaterial({
      color: 0xf5f6f7, roughness: 0.8, metalness: 0 });
    var hull = new T.Mesh(new T.BoxGeometry(70, 4, 46), hullMat);
    hull.name = 'droneship hull';
    hull.position.y = 0; // deck top at y=+2.2, waterline near y=-2
    hull.castShadow = true; hull.receiveShadow = true;
    group.add(hull);
    var deck = new T.Mesh(new T.BoxGeometry(68, 0.4, 44), deckMat);
    deck.name = 'droneship deck';
    deck.position.y = 2.2;
    deck.receiveShadow = true;
    group.add(deck);
    var ring = new T.Mesh(new T.RingGeometry(11.55, 12, 48), paint);
    ring.name = 'droneship landing ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 2.42;
    group.add(ring);
    var mark = new T.Mesh(new T.CircleGeometry(1.6, 32), paint);
    mark.name = 'droneship centre mark';
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 2.425;
    group.add(mark);
    group.userData.heavyDroneship = { deckLengthM: 70, deckWidthM: 46,
      deckTopY: 2.4 };
    return group;
  }

  /* Share the centre plume's loaded GLB geometry, video texture and
   * validated nozzle anchors with a side plume, so three cores burn
   * with one plume-geometry copy and one video texture/element.
   * Returns true once sharing is complete. The side plume keeps its
   * own materials/uniforms (per-core throttle) and its own nozzle
   * jet meshes (per-engine straight plumes); only the loaded assets
   * are shared. If the centre GLB failed, the side plume fails the
   * same honest way — no substitute plume. */
  function sharePlumeAssets(centre, side, flameApi) {
    if (!centre || !side || !centre.userData || !side.userData) return false;
    if (side.userData.heavyPlumeShared) return true;
    if (centre.userData.glbFailed) {
      side.userData.glbFailed = true;
      side.userData.glbLoaded = false;
      side.userData.glbSource = 'none';
      side.visible = false;
      side.userData.heavyPlumeShared = true;
      return true;
    }
    if (!centre.userData.glbLoaded) return false;
    ['outer', 'core', 'sheath'].forEach(function (k) {
      var c = centre.userData[k], s = side.userData[k];
      if (c && s && c.geometry) {
        if (s.geometry && s.geometry !== c.geometry &&
            s.geometry.dispose) {
          try { s.geometry.dispose(); } catch (e) { /* already gone */ }
        }
        s.geometry = c.geometry;
      }
    });
    var tex = centre.userData.videoTexture || centre.userData.videoTex;
    if (tex && flameApi && flameApi.setPlumeVideoTexture) {
      flameApi.setPlumeVideoTexture(side, tex,
        centre.userData.videoMix != null ? centre.userData.videoMix : 0.45);
    }
    if (Array.isArray(centre.userData.nozzleAnchors)) {
      side.userData.nozzleAnchors =
        centre.userData.nozzleAnchors.map(function (p) {
          return { x: p.x, y: p.y, z: p.z };
        });
      var cGas = centre.userData.nozzleGas, sGas = side.userData.nozzleGas;
      if (cGas && sGas && cGas.geometry && sGas.geometry) {
        var cp = cGas.geometry.getAttribute('position');
        var sp = sGas.geometry.getAttribute('position');
        if (cp && sp && cp.count === sp.count) {
          for (var i = 0; i < cp.count; i++) {
            sp.setXYZ(i, cp.getX(i), cp.getY(i), cp.getZ(i));
          }
          sp.needsUpdate = true;
          sGas.userData.nozzleSource = cGas.userData.nozzleSource;
        }
      }
    }
    side.userData.glbLoaded = true;
    side.userData.glbFailed = false;
    side.userData.glbSource = 'glb-shared';
    side.userData.heavyPlumeShared = true;
    return true;
  }

  var api = {
    DIMS: DIMS, CORE_IDS: CORE_IDS, VEHICLES: VEHICLES,
    HEAVY_PROVEN_FLOWN_KG: HEAVY_PROVEN_FLOWN_KG,
    isHeavyVehicle: isHeavyVehicle,
    plumePlan: plumePlan,
    liftWarning: liftWarning,
    reserveExplicitCurrent: reserveExplicitCurrent,
    reserveCorrectionDecision: reserveCorrectionDecision,
    followSelection: followSelection,
    coreLabel: coreLabel,
    padSitePositions: padSitePositions,
    collectResources: collectResources,
    residencyEstimate: residencyEstimate,
    cloneBoosterCore: cloneBoosterCore,
    mirrorTransforms: mirrorTransforms,
    LOD: LOD,
    classifyBoosterMesh: classifyBoosterMesh,
    lodPixels: lodPixels,
    lodShouldHide: lodShouldHide,
    noseConeGeometry: noseConeGeometry,
    buildNoseCone: buildNoseCone,
    buildStruts: buildStruts,
    buildLandingPad: buildLandingPad,
    buildDroneship: buildDroneship,
    sharePlumeAssets: sharePlumeAssets
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.UniverseHeavy = api;
})(typeof window !== 'undefined' ? window : globalThis);
