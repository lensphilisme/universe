/* deep-local-160 — volumetric plume family (Simulation only).
 *
 * One shared shader family for every exhaust/gas jet in Simulation:
 * Merlin 9/27, MVac, Draco, SuperDraco and vent/leak jets. Every
 * instance is a function of the 159 spine / ComponentState only —
 * actual thrust, actual throttle, mass flow, chamber vs ambient
 * pressure, gimbal/cant direction, health/feed/shutdown state.
 * Zero command, damaged, empty or feed-starved = no plume and (by
 * the component model) no thrust. No premade animation, no
 * decorative fire.
 *
 * Attribution: volumetric emission/absorption, per-instance plume
 * parameters, instancing and evidence/claim labelling adapt ideas
 * and shader techniques from Visualize (MIT licence). No Visualize
 * code, React player or clay look is imported; the GLSL and physics
 * below are Universe's own. Owner straight-plume rule preserved:
 * the rendered Merlin/MVac half-angle stays bounded (true
 * Prandtl–Meyer angle still computed and exported, never hidden).
 */
(function (root) {
  'use strict';
  const fin = (x, d = null) => (Number.isFinite(x) ? x : d);
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, fin(x, lo)));
  const clamp01 = x => clamp(x, 0, 1);
  const SPINE = root.UniverseSpine ||
    (typeof require === 'function' ? require('./universe-spine.js') : null);
  const G0 = SPINE ? SPINE.CONSTANTS.g0Mps2 : 9.80665;

  /* Nozzle catalogue. Merlin/MVac: published/isentropic (gamma 1.22
   * kerolox, chamber 9.7 MPa — same data universe-flame.js pins).
   * Draco/SuperDraco chamber/exit values are simulator estimates
   * (labelled estimated, never presented as measured SpaceX data);
   * rated thrusts come from the spine constants. */
  const NOZZLES = Object.freeze({
    merlin: Object.freeze({ exitDiameterM: 0.92, exitPressurePa: 61700,
      chamberPressurePa: 9.7e6, exitMach: 3.68, gamma: 1.22, ispS: 282,
      ratedN: SPINE ? SPINE.CONSTANTS.merlinSeaLevelN : 845000,
      hot: 1, turbulence: 0.55, kind: 'sourced' }),
    mvac: Object.freeze({ exitDiameterM: 2.7, exitPressurePa: 3100,
      chamberPressurePa: 9.7e6, exitMach: 5.46, gamma: 1.22, ispS: 348,
      ratedN: SPINE ? SPINE.CONSTANTS.mvacVacuumN : 981000,
      hot: 1, turbulence: 0.45, kind: 'sourced' }),
    draco: Object.freeze({ exitDiameterM: 0.08, exitPressurePa: 9000,
      chamberPressurePa: 0.9e6, exitMach: 3.2, gamma: 1.25, ispS: 300,
      ratedN: SPINE ? SPINE.CONSTANTS.dracoN : 400,
      hot: 0, turbulence: 0.22, kind: 'estimated' }),
    superdraco: Object.freeze({ exitDiameterM: 0.25, exitPressurePa: 62000,
      chamberPressurePa: 6.9e6, exitMach: 3.4, gamma: 1.25, ispS: 235,
      ratedN: SPINE ? SPINE.CONSTANTS.superDracoN : 71000,
      hot: 1, turbulence: 0.9, kind: 'estimated' }),
    vent: Object.freeze({ exitDiameterM: 0.05, exitPressurePa: 30000,
      chamberPressurePa: 0.4e6, exitMach: 2.4, gamma: 1.3, ispS: 120,
      ratedN: 0, hot: 0, turbulence: 0.35, kind: 'estimated' })
  });
  /* Owner bound on rendered Merlin/MVac half-angle (polish29). */
  const OWNER_BOUND_HALF_ANGLE_DEG = 1.5;

  function ambientPressurePa(altitudeM) {
    const h = clamp(fin(altitudeM, 0), -500, 400000);
    if (h <= 11000)
      return 101325 * Math.pow((288.15 - 0.0065 * Math.max(0, h)) / 288.15, 5.25588);
    const p11 = 101325 * Math.pow(216.65 / 288.15, 5.25588);
    return p11 * Math.exp(-9.80665 * (h - 11000) / (287.05 * 216.65));
  }
  function prandtlMeyerDeg(mach, gamma) {
    const m = Math.max(1, fin(mach, 1)), g = gamma || 1.22;
    return (Math.sqrt((g + 1) / (g - 1)) *
      Math.atan(Math.sqrt((g - 1) / (g + 1) * (m * m - 1))) -
      Math.atan(Math.sqrt(m * m - 1))) * 180 / Math.PI;
  }
  function machFromChamberRatio(pcOverP, gamma) {
    const r = Math.max(1, fin(pcOverP, 1)), g = gamma || 1.22;
    return Math.sqrt(2 / (g - 1) * (Math.pow(r, (g - 1) / g) - 1));
  }

  /* Chamber vs ambient expansion state for one nozzle. Throttle
   * scales chamber (hence exit) pressure for a fixed-geometry bell:
   * a throttled burn is more overexpanded at the same altitude. */
  function expansionState(input) {
    const inp = input || {};
    const nz = NOZZLES[inp.nozzle] || NOZZLES.merlin;
    const throttle = clamp(fin(inp.throttle, 1), 0.02, 1);
    const pa = inp.ambientPressurePa != null
      ? Math.max(0, fin(inp.ambientPressurePa, 0))
      : ambientPressurePa(inp.altitudeM);
    const pc = nz.chamberPressurePa * throttle;
    const pe = nz.exitPressurePa * throttle;
    const ratio = pe / Math.max(pa, 1e-9);
    const mAmb = machFromChamberRatio(pc / Math.max(pa, 1e-9), nz.gamma);
    const pm = prandtlMeyerDeg(Math.min(mAmb, 12), nz.gamma) -
      prandtlMeyerDeg(nz.exitMach, nz.gamma);
    const x = Math.log10(Math.max(ratio, 1e-9));
    /* Shock cells: strong overexpanded (sea-level Merlin), weaker
     * underexpanded, none at perfect expansion or in free vacuum
     * expansion. Same correlation universe-flame.js pins. */
    const shockStrength = x < 0 ? Math.min(1, -x / 0.15)
      : 0.45 * Math.min(1, x / 0.2) * Math.max(0, 1 - Math.max(0, x - 0.8) / 0.9);
    const spacing = clamp(4.7 * (nz.exitDiameterM / 0.92) *
      Math.sqrt(Math.max(ratio, 1e-6) / 0.61), 0.15, 14);
    const vacuumFactor = 1 - Math.pow(Math.min(1, pa / 101325), 0.25);
    return {
      nozzle: inp.nozzle || 'merlin',
      chamberPressurePa: pc, exitPressurePa: pe, ambientPressurePa: pa,
      pressureRatio: ratio,
      regime: pa < 10 ? 'vacuum-expanded' : ratio > 1.15 ? 'underexpanded'
        : ratio < 0.87 ? 'overexpanded' : 'optimally-expanded',
      pmAngleDeg: pm, shockStrength, diamondSpacingM: spacing,
      vacuumFactor, exitDiameterM: nz.exitDiameterM, claimKind: nz.kind
    };
  }

  function nozzleClass(component) {
    if (!component) return 'merlin';
    if (component.abortOnly || /superdraco/.test(component.id || ''))
      return 'superdraco';
    if (component.kind === 'mvac' || component.id === 'mvac') return 'mvac';
    if (component.kind === 'port' || /draco/.test(component.id || ''))
      return 'draco';
    return 'merlin';
  }

  /* Per-component plume state from spine/ComponentState fields.
   * Returns null — no plume — for zero/uncommanded thrust, shutdown,
   * destroyed, detached, empty or feed-starved ports. Length comes
   * from mass flow (mdot = F/(Isp·g0) when not supplied), expansion
   * from chamber vs ambient; direction is nozzle axis + cant/gimbal
   * supplied by the caller (unit vector, exhaust direction). */
  function plumeState(component, env) {
    if (!component || component.shutdown || component.destroyed ||
        component.detached) return null;
    const thrustN = fin(component.actualThrustN != null
      ? component.actualThrustN : component.thrustN, 0);
    if (!(thrustN > 0)) return null;
    const cls = nozzleClass(component), nz = NOZZLES[cls];
    const rated = Math.max(1, fin(component.ratedThrustN, nz.ratedN));
    const throttle = clamp01(fin(component.actualThrottle,
      thrustN / rated));
    if (throttle <= 0.001) return null;
    const e = env || {};
    const ispS = Math.max(1, fin(e.ispS, nz.ispS));
    const mdotKgS = fin(e.mdotKgS, thrustN / (ispS * G0));
    const ex = expansionState({ nozzle: cls, throttle,
      altitudeM: e.altitudeM, ambientPressurePa: e.ambientPressurePa });
    /* Luminous length calibration (simulator calibration, labelled
     * estimated): Merlin full sea-level ~50 m bright core growing
     * ~1.6x into vacuum (owner-approved flame envelope); MVac the
     * same straight length; SuperDraco ~9.5 m abort jet; Draco a
     * pale ~1.2 m diffuse jet. All scale with sqrt(mdot/mdotRated)
     * so health/feed/throttle shorten the jet honestly. */
    const mdotRated = rated / (ispS * G0);
    const flowFrac = Math.sqrt(clamp(mdotKgS / Math.max(mdotRated, 1e-9), 0, 1.44));
    const baseLen = cls === 'superdraco' ? 9.5 : cls === 'draco' ? 1.6 : 50; /*242 Draco jet readable at chase distance when firing*/
    const lengthM = baseLen * flowFrac *
      (cls === 'draco' ? 1 + 0.8 * ex.vacuumFactor
        : cls === 'superdraco' ? 1 + 0.35 * ex.vacuumFactor
        : 1 + 0.6 * ex.vacuumFactor);
    const baseWid = cls === 'superdraco' ? 1.25 : cls === 'draco' ? 0.16
      : cls === 'mvac' ? 2.2 : 2.2;
    let widthM = baseWid * Math.sqrt(throttle) *
      (1 + (cls === 'draco' ? 1.6 : 1.15) * ex.vacuumFactor);
    if (cls === 'merlin' || cls === 'mvac') {
      const bound = nz.exitDiameterM +
        2 * lengthM * Math.tan(OWNER_BOUND_HALF_ANGLE_DEG * Math.PI / 180);
      widthM = Math.min(widthM, bound);
    }
    const diamonds = throttle >= 0.15 && ex.shockStrength > 0.05
      ? Math.max(0, Math.min(26, Math.round(lengthM / ex.diamondSpacingM)))
      : 0;
    const dir = Array.isArray(e.direction) && e.direction.length === 3 &&
      e.direction.every(Number.isFinite) ? e.direction.slice() : null;
    return {
      class: cls, thrustN, throttle, mdotKgS, ispS,
      lengthM, widthM,
      brightness: clamp01(Math.sqrt(throttle) *
        (cls === 'draco' ? 0.8 : 1)), /*242 pale gas still visible against black when firing*/
      expansion: clamp(0.25 + ex.vacuumFactor, 0, 1.25),
      turbulence: nz.turbulence, hot: nz.hot === 1,
      regime: ex.regime, pressureRatio: ex.pressureRatio,
      chamberPressurePa: ex.chamberPressurePa,
      ambientPressurePa: ex.ambientPressurePa,
      pmAngleDeg: ex.pmAngleDeg, vacuumFactor: ex.vacuumFactor,
      shockStrength: ex.shockStrength,
      diamondSpacingM: diamonds > 0 ? ex.diamondSpacingM : 0,
      machDiamonds: diamonds,
      gimbalDeg: fin(e.gimbalDeg, 0), direction: dir,
      claimKind: 'estimated'
    };
  }

  /* Vent/leak gas jet at its actual component. Rate is the modelled
   * leak/vent mass flow; length from that rate. Thrust reaction is
   * NOT modelled for leaks/vents (rupture direction and vent
   * balancing are unknown) — labelled thrustless-unknown, never
   * silently upgraded to a force. */
  function ventState(component, env) {
    if (!component || component.destroyed) return null;
    const e = env || {};
    const rate = Math.max(0, fin(e.rateKgS,
      fin(component.leakKgS, 0)));
    if (!(rate > 0)) return null;
    const ex = expansionState({ nozzle: 'vent', throttle: 1,
      altitudeM: e.altitudeM, ambientPressurePa: e.ambientPressurePa });
    const lengthM = clamp(1.2 * Math.sqrt(rate) *
      (1 + 0.9 * ex.vacuumFactor), 0.15, 18);
    return {
      class: 'vent', componentId: component.id || null,
      rateKgS: rate, lengthM,
      widthM: clamp(0.12 * Math.sqrt(rate) *
        (1 + 1.4 * ex.vacuumFactor), 0.05, 3),
      brightness: clamp01(0.25 + 0.12 * Math.sqrt(rate)),
      expansion: clamp(0.3 + ex.vacuumFactor, 0, 1.3),
      turbulence: NOZZLES.vent.turbulence, hot: false,
      regime: ex.regime, vacuumFactor: ex.vacuumFactor,
      shockStrength: 0, diamondSpacingM: 0, machDiamonds: 0,
      thrustReaction: 'thrustless-unknown',
      claimKind: 'estimated'
    };
  }

  /* Plume impingement heating cue: exhaust jet striking a nearby
   * surface (MVac on the interstage/booster at separation,
   * SuperDraco on trunk/stage, Merlin recirculation on the octaweb
   * at the pad). Heat-flux proxy from jet kinetic power spread over
   * the impingement disc; simulator calibration, labelled estimated.
   * Zero thrust or a target beyond the plume = no cue. */
  function impingementState(input) {
    const inp = input || {};
    const thrustN = Math.max(0, fin(inp.thrustN, 0));
    const mdot = Math.max(0, fin(inp.mdotKgS, 0));
    const dist = Math.max(0, fin(inp.distanceM, Infinity));
    const plumeLen = Math.max(0, fin(inp.plumeLengthM, 0));
    if (!(thrustN > 0) || !(mdot > 0) || !(dist < plumeLen * 1.6))
      return { active: false, heatWm2: 0, glow: 0, claimKind: 'estimated' };
    const ve = thrustN / mdot;
    const powerW = 0.5 * mdot * ve * ve;
    const radius = Math.max(0.4, 0.35 + 0.16 * dist);
    const fall = Math.exp(-dist / Math.max(4, plumeLen * 0.55));
    const heatWm2 = 0.02 * powerW / (Math.PI * radius * radius) * fall;
    return { active: heatWm2 > 500, heatWm2,
      glow: clamp01(heatWm2 / 400000), distanceM: dist,
      claimKind: 'estimated' };
  }

  /* Pad recirculation / trench smoke / dust drive from thrust and
   * conditions. Recirculation is strongest while the exhaust still
   * impinges on the deck/trench (low altitude), feeds base heating
   * and the ground cloud; wind advects trench smoke/dust downwind.
   * Humidity (when supplied) scales steam density; unknown humidity
   * is labelled, not invented. */
  function padRecirculation(input) {
    const inp = input || {};
    const thrustN = Math.max(0, fin(inp.thrustN, 0));
    const altitudeM = Math.max(0, fin(inp.altitudeM, 0));
    const windMps = Math.hypot(fin(inp.windEastMps, 0),
      fin(inp.windNorthMps, 0));
    const humidity = fin(inp.humidity01);
    const deck = Math.exp(-altitudeM / 80);
    const drive = clamp01(thrustN / (9 * NOZZLES.merlin.ratedN)) * deck;
    return {
      active: drive > 0.01, drive,
      recirculation: drive,
      trenchSmoke: drive * (humidity == null ? 0.8 : 0.45 + 0.55 * clamp01(humidity)),
      dust: drive * clamp01(0.35 + windMps / 18),
      baseHeatWm2: drive * 260000,
      windMps, humidity01: humidity,
      humidityKind: humidity == null ? 'unknown' : 'observed',
      claimKind: 'estimated'
    };
  }

  /* Firing set from one assembly summary (spine input shape):
   * exactly the engines/ports actually producing thrust, with the
   * aggregate the flame/smoke/audio envelopes must use. A damaged
   * or feed-starved engine drops out of the count and the mean
   * throttle — the visual can no longer show 9/27 lit by habit. */
  function firingSet(summary, env) {
    const comps = summary && Array.isArray(summary.components)
      ? summary.components : [];
    const firing = [];
    for (const c of comps) {
      if (c.kind !== 'engine' && c.kind !== 'mvac' && c.kind !== 'port')
        continue;
      const p = plumeState(c, env);
      if (p) firing.push({ id: c.id, kind: c.kind, plume: p,
        thrustN: p.thrustN, throttle: p.throttle, mdotKgS: p.mdotKgS });
    }
    const thrustN = firing.reduce((a, f) => a + f.thrustN, 0);
    return {
      firing, engines: firing.length, thrustN,
      mdotKgS: firing.reduce((a, f) => a + f.mdotKgS, 0),
      throttle: firing.length
        ? firing.reduce((a, f) => a + f.throttle, 0) / firing.length : 0,
      ids: firing.map(f => f.id)
    };
  }

  /* Distance/angular-size LOD only: detail (raymarch steps, nozzle
   * jets, instance count drawn) scales with projected size; plume
   * physics, length and count of firing engines never change. */
  function lodForAngularSize(projectedPx, tierSteps) {
    const tier = Math.max(4, Math.round(fin(tierSteps, 16)));
    const px = fin(projectedPx);
    if (px == null || px <= 0)
      return { steps: tier, nozzleJets: true, detail: 'full' };
    if (px >= 400) return { steps: tier, nozzleJets: true, detail: 'full' };
    if (px <= 60)
      return { steps: Math.max(4, Math.round(tier / 3)),
        nozzleJets: false, detail: 'far' };
    const t = (Math.log(px) - Math.log(60)) / (Math.log(400) - Math.log(60));
    return { steps: Math.round(Math.max(4, tier / 3) +
      (tier - Math.max(4, tier / 3)) * clamp01(t)),
      nozzleJets: px >= 80, detail: 'mid' };
  }

  /* Frame/residency budget accounting (headless/source measured,
   * no fps claim): one program for the instanced family, bounded
   * instances, bounded geometry. Merlin raymarch volumes remain
   * the existing pad-compiled VOLUME family; this family adds no
   * per-engine program. */
  function budgetReport() {
    return {
      programs: 1, family: 'plume-family-shared',
      capacities: { dracoPorts: 24, ventJetsPerFlame: 8, capsuleVents: 8 },
      maxInstances: 27 + 1 + 24 + 16,
      geometry: 'one unit cone, instanced; attributes aPlume/aShock',
      precompile: 'pad-settle warmup (createEffectWarmup + model precompileObjects)',
      firstUseAfterPadSettle: 'zero by construction; recorder programAudit proves on device',
      fpsClaim: null
    };
  }

  /* ---- Shared shader family (one program, instanced) ---- */
  const VERT = [
    '#include <common>',
    'varying vec3 vPos;varying float vSeed,vEdge;',
    'varying vec4 vPlume;varying vec2 vShock;',
    'uniform float clock;',
    '#include <logdepthbuf_pars_vertex>',
    'attribute vec4 aPlume;',   /* power, hot, expansion, turbulence */
    'attribute vec2 aShock;',   /* shockStrength, diamonds along length */
    'void main(){',
    ' vec3 dir=normalize(mat3(modelViewMatrix)*instanceMatrix[2].xyz);',
    ' vec3 view=normalize(-(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz);',
    ' vec3 radial=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(position.xy,0.));',
    ' vEdge=dot(radial,normalize(cross(dir,view)+vec3(.000001)));',
    ' vPos=position;vPlume=aPlume;vShock=aShock;',
    ' vSeed=instanceMatrix[3].x*7.7+instanceMatrix[3].z*12.87;',
    ' float z=clamp(position.z,0.,1.);float a=atan(position.y,position.x);',
    ' float turb=aPlume.w;',
    ' float flutter=sin(a*5.+z*19.-clock*23.+vSeed)*.16',
    '  +sin(a*9.-z*27.+clock*31.)*.09+sin(a*17.+z*41.-clock*47.+vSeed*2.)*.05;',
    ' vec3 displaced=position;',
    ' displaced.xy*=1.+z*(aPlume.z*.55+turb*flutter);',
    ' gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(displaced,1.);',
    '#include <logdepthbuf_vertex>',
    '}'
  ].join('\n');
  const FRAG = [
    '#include <common>',
    'varying vec3 vPos;varying float vSeed,vEdge;',
    'varying vec4 vPlume;varying vec2 vShock;',
    'uniform float clock;',
    '#include <logdepthbuf_pars_fragment>',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),',
    '  mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}',
    'void main(){',
    '#include <logdepthbuf_fragment>',
    ' float z=clamp(vPos.z,0.,1.),q=abs(vEdge);',
    ' float hot=max(vPlume.y,0.),power=vPlume.x;',
    ' float plumeTime=mod(clock,256.)*(11.+hot*6.);',
    ' vec2 st=vec2(vEdge*2.3+vSeed,z*11.-plumeTime);',
    ' float n=noise(st)*.61+noise(st*vec2(3.8,2.7))*.39;',
    ' float tail=pow(1.-z,mix(1.55,1.18,hot));',
    ' float shock=vShock.x*pow(.5+.5*cos(z*vShock.y*6.2831853+q*3.6-n),4.)*exp(-z*3.1);',
    ' float sigma=.47-.11*z+(n-.5)*(.42+.24*hot)+.12*z*sin(st.y*.65+vSeed);',
    ' float gas=exp(-q*q/(sigma*sigma))*(1.-smoothstep(.69,1.,q));',
    ' float core=exp(-q*q*9.-z*6.);',
    ' float streak=noise(st*vec2(7.,4.4)+vec2(n*1.3,0.));',
    ' float rare=clamp(vPlume.z-.25,0.,1.);',
    ' float tau=tail*power*(gas*(.08+n+streak*.74+shock)*(.83+.34*streak)+1.9*core);',
    ' tau*=mix(.49,2.85,hot)/(1.+rare*z*2.6);',
    ' vec3 tint=mix(vec3(.58,.74,.97),vec3(.94,.978,1.),clamp(core+hot*tail*.89,0.,1.));',
    ' if(vPlume.y<0.)tint=vec3(.61,.63,.67);',
    ' gl_FragColor=vec4(tint,1.-exp(-max(0.,tau)));',
    '}'
  ].join('\n');

  /* One instanced rig of the shared family. Created at attach/pad
   * settle (never first-use in flight), capacity bounded, count set
   * per frame to the actually-firing/venting instances. */
  function createInstancedRig(T, capacity, name) {
    if (!T || !T.InstancedMesh || !T.CylinderGeometry ||
        !T.ShaderMaterial) return null;
    const cap = Math.max(1, Math.min(64, Math.floor(fin(capacity, 24))));
    const g = new T.CylinderGeometry(1, 3.7, 1, 28, 16, true);
    g.translate(0, -0.5, 0).rotateX(-Math.PI / 2);
    const clock = { value: 0 };
    const plumeAttr = new (T.InstancedBufferAttribute ||
      T.Float32BufferAttribute)(new Float32Array(cap * 4), 4);
    const shockAttr = new (T.InstancedBufferAttribute ||
      T.Float32BufferAttribute)(new Float32Array(cap * 2), 2);
    if (g.setAttribute) {
      g.setAttribute('aPlume', plumeAttr);
      g.setAttribute('aShock', shockAttr);
    }
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock }, vertexShader: VERT, fragmentShader: FRAG });
    material.customProgramCacheKey = () => 'plume-family-shared-160';
    const mesh = new T.InstancedMesh(g, material, cap);
    mesh.name = name || 'shared plume family (instanced)';
    mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 4;
    mesh.count = 0;
    return { mesh, clock, plumeAttr, shockAttr, capacity: cap };
  }

  /* Write per-instance plume parameters from plumeState/ventState
   * objects. Matrices are the caller's (nozzle axis + cant/gimbal
   * already composed); this only packs the physics attributes. */
  function packInstance(rig, index, state) {
    if (!rig || !state || index < 0 || index >= rig.capacity) return false;
    const p = rig.plumeAttr.array, s = rig.shockAttr.array;
    p[index * 4] = clamp01(fin(state.brightness, state.throttle));
    p[index * 4 + 1] = state.class==='vent' ? -1 : state.hot ? 1 : 0;
    p[index * 4 + 2] = clamp(fin(state.expansion, 0.25), 0, 1.3);
    p[index * 4 + 3] = clamp01(fin(state.turbulence, 0.3));
    s[index * 2] = clamp01(fin(state.shockStrength, 0));
    s[index * 2 + 1] = Math.max(0, fin(state.machDiamonds, 0));
    return true;
  }
  function finishRig(rig, count, time) {
    if (!rig) return;
    const n = Math.max(0, Math.min(rig.capacity, Math.floor(fin(count, 0))));
    rig.mesh.count = n;
    rig.mesh.visible = n > 0;
    if (Number.isFinite(time)) rig.clock.value = time % 300;
    if (rig.mesh.instanceMatrix) rig.mesh.instanceMatrix.needsUpdate = true;
    rig.plumeAttr.needsUpdate = true;
    rig.shockAttr.needsUpdate = true;
  }

  const api = { NOZZLES, OWNER_BOUND_HALF_ANGLE_DEG, ambientPressurePa,
    prandtlMeyerDeg, machFromChamberRatio, expansionState, nozzleClass,
    plumeState, ventState, impingementState, padRecirculation,
    firingSet, lodForAngularSize, budgetReport,
    VERT, FRAG, createInstancedRig, packInstance, finishRig };
  root.UniversePlumes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
