/* deep-local-163 evidence validator + guided (Simulation only). Visualize (MIT licence) ideas adapted, no code imported. Notes in report. */
(function (root) {
  'use strict';
  const SPINE = root.UniverseSpine ||
    (typeof require === 'function' ? require('./universe-spine.js') : null);
  const C = SPINE.CONSTANTS;
  const fin = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const fmt = n => (!Number.isFinite(n) ? 'unknown'
    : Math.abs(n) >= 10000 ? Math.round(n).toLocaleString('en-US')
    : String(Math.round(n * 1000) / 1000));
  const orbitSpeedMps = altKm => Math.sqrt(C.earthMuM3S2 /
    (C.earthRadiusM + Math.max(0, fin(altKm) ?? 200) * 1000));
  const vc200 = orbitSpeedMps(200);
  const moonReqMps = Math.sqrt(2 * C.earthMuM3S2 *
    (1 / (C.earthRadiusM + 200000) - 1 / 384400000)) - vc200;
  const escapeReqMps = (Math.sqrt(2) - 1) * vc200;
  const lunarEntryKms = (vc200 + moonReqMps) / 1000; 
  const shieldCapMJ = kg => kg * 1e7 / (Math.PI * 1.85 * 1.85) / 1e6;
  
  const DV = (root.UniversePhysics && root.UniversePhysics.dragonVehicle) || {};
  const GATE = Object.freeze({
    drogueAltM: fin(DV.drogueDeployAltM) ?? 5486,
    drogueSpeedMps: fin(DV.drogueMaxSpeedMps) ?? 180,
    mainAltM: fin(DV.mainDeployAltM) ?? 1829,
    mainSpeedMps: fin(DV.mainMaxSpeedMps) ?? 80
  });
  const claim = (id, value, unit, kind, sourceRef, tol) =>
    Object.freeze({ id, value, unit, kind, sourceRef, tol: tol || 0 });
  const P = 'audit:proven-flight-records', E = 'audit:estimate',
    S = 'audit:spine-constants', F = 'audit:formula', V = 'audit:vehicles-catalog';
  const CLAIMS = Object.freeze([
    claim('half', 0.5, null, 'derived', F),
    claim('g0', C.g0Mps2, 'm/s2', 'sourced', S),
    claim('count-0', 0, null, 'derived', F),
    claim('count-1', 1, null, 'derived', F),
    claim('count-2', 2, null, 'derived', F),
    claim('merlin-per-core', 9, 'engines', 'sourced', S),
    claim('falcon-9-name', 9, 'cores', 'sourced', S),
    claim('heavy-cores', 3, 'cores', 'sourced', S),
    claim('heavy-engines', 27, 'engines', 'derived', F),
    claim('draco-count', 4, null, 'sourced', V),
    claim('draco-n', C.dracoN, 'N', 'sourced', S),
    claim('draco-total-kn', 4 * C.dracoN / 1000, 'kN', 'derived', F),
    claim('crew-isp', 300, 's', 'estimated', V),
    claim('esm-isp', 310, 's', 'sourced', V),
    claim('aj10-kn', 26.6, 'kN', 'sourced', V),
    claim('esm-capacity-kg', 8600, 'kg', 'sourced', V),
    claim('orion-dry-kg', 15483, 'kg', 'sourced', V),
    claim('dragon-dry-kg', C.dragonDryFloorKg, 'kg', 'estimated', S),
    claim('dragon-onboard-kg', C.dragonOnboardPropellantKg, 'kg', 'estimated', S),
    claim('dragon-preset-kg', C.dragonPresetMassKg, 'kg', 'estimated', S),
    claim('superdraco-count', C.superDracoCount, null, 'sourced', S),
    claim('superdraco-kn', C.superDracoN / 1000, 'kN', 'sourced', S),
    claim('superdraco-total-kn', C.superDracoCount * C.superDracoN / 1000, 'kN', 'derived', F),
    claim('superdraco-isp', C.superDracoIspS, 's', 'estimated', S),
    claim('superdraco-flow', C.superDracoCount * C.superDracoN /
      (C.superDracoIspS * C.g0Mps2), 'kg/s', 'derived', F, 1),
    claim('shield-leo-kg', 320, 'kg', 'estimated', 'audit:heat-shields'),
    claim('shield-lunar-kg', 850, 'kg', 'estimated', 'audit:heat-shields'),
    claim('shield-extra-kg', 530, 'kg', 'derived', F),
    claim('shield-leo-cap', shieldCapMJ(320), 'MJ/m2', 'estimated', F, 3),
    claim('shield-lunar-cap', shieldCapMJ(850), 'MJ/m2', 'estimated', F, 2),
    claim('chute-drogue-alt', GATE.drogueAltM, 'm', 'sourced', 'audit:dragon-vehicle'),
    claim('chute-drogue-speed', GATE.drogueSpeedMps, 'm/s', 'sourced', 'audit:dragon-vehicle'),
    claim('chute-main-alt', GATE.mainAltM, 'm', 'sourced', 'audit:dragon-vehicle'),
    claim('chute-main-speed', GATE.mainSpeedMps, 'm/s', 'sourced', 'audit:dragon-vehicle'),
    claim('earth-mu', C.earthMuM3S2, 'm3/s2', 'sourced', S),
    claim('parking-alt-km', 200, 'km', 'simulated', P),
    claim('parking-radius-km', (C.earthRadiusM + 200000) / 1000, 'km', 'derived', F),
    claim('parking-speed', vc200, 'm/s', 'derived', F, 1),
    claim('parking-period-min', 2 * Math.PI * (C.earthRadiusM + 200000) / vc200 / 60,
      'min', 'derived', F, 0.1),
    claim('moon-departure-dv', moonReqMps, 'm/s', 'derived', F, 1),
    claim('escape-dv', escapeReqMps, 'm/s', 'derived', F, 1),
    claim('moon-total-dv', 3600, 'm/s', 'estimated', E, 60),
    claim('moon-roundtrip-dv', 3870, 'm/s', 'simulated', P, 60),
    claim('mars-total-dv', 5350, 'm/s', 'estimated', E, 60),
    claim('mars-fuel-kg', 49100, 'kg', 'estimated', E, 200),
    claim('mars-flown-kg', 58600, 'kg', 'estimated', E, 200),
    claim('heavy-max-flown-kg', 50000, 'kg', 'simulated', P, 500),
    claim('heavy-max-dv', 5170, 'm/s', 'simulated', P, 60),
    claim('heavy-recovery-flown-kg', 37500, 'kg', 'simulated', P, 200),
    claim('heavy-recovery-dv', 4040, 'm/s', 'simulated', P, 60),
    claim('mars-attempt-kg', 45500, 'kg', 'simulated', P),
    claim('mars-miss-km', 103e6, 'km', 'simulated', P, 1e6),
    claim('low-thrust-loss-lo', 700, 'm/s', 'estimated', E, 100),
    claim('low-thrust-loss-hi', 1500, 'm/s', 'estimated', E, 100),
    claim('mars-cruise-months', 7, 'months', 'estimated', E, 1),
    claim('mars-window-year', 2026, null, 'sourced', 'audit:ephemeris-window'),
    claim('declare-capture-kg', 24000, 'kg', 'simulated', P),
    claim('declare-oneway-kg', 27000, 'kg', 'simulated', P),
    claim('declare-roundtrip-kg', 27500, 'kg', 'simulated', P),
    claim('declare-over-kg', 28000, 'kg', 'simulated', P),
    claim('declare-miss-kg', 29000, 'kg', 'simulated', P),
    claim('declare-tooheavy-kg', 32000, 'kg', 'simulated', P),
    claim('declare-dry-in-capture-kg', 20000, 'kg', 'simulated', P),
    claim('kit-oneway-kg', 27000 - C.dragonOnboardPropellantKg, 'kg', 'derived', F),
    claim('kit-roundtrip-kg', 27500 - C.dragonOnboardPropellantKg, 'kg', 'derived', F),
    claim('moon-ship-flown-kg', 36500, 'kg', 'simulated', P),
    claim('roundtrip-flown-kg', 37987, 'kg', 'simulated', P),
    claim('heaviest-recoverable-kg', 38030, 'kg', 'simulated', P),
    claim('no-orbit-flown-kg', 42030, 'kg', 'simulated', P),
    claim('circular-lunar-kg', 61000, 'kg', 'simulated', P, 1000),
    claim('lunar-orbit-100km', 100, 'km', 'estimated', E),
    claim('reserve-earth-t', 15, 't/core', 'simulated', P),
    claim('reserve-28-t', 28, 't/core', 'simulated', P),
    claim('reserve-29-t', 29, 't/core', 'simulated', P),
    claim('reserve-30-t', 30, 't/core', 'simulated', P),
    claim('reserve-31-t', 31, 't/core', 'simulated', P),
    claim('reserve-32-t', 32, 't/core', 'simulated', P),
    claim('reserve-33-t', 33, 't/core', 'simulated', P),
    claim('reserve-34-t', 34, 't/core', 'simulated', P),
    claim('reserve-36-t', 36, 't/core', 'simulated', P),
    claim('parking-175-km', 175, 'km', 'simulated', P),
    claim('parking-178-km', 178, 'km', 'simulated', P),
    claim('parking-180-km', 180, 'km', 'simulated', P),
    claim('parking-202-km', 202, 'km', 'simulated', P),
    claim('parking-203-km', 203, 'km', 'simulated', P),
    claim('parking-204-km', 204, 'km', 'simulated', P),
    claim('periapsis-88-km', 88, 'km', 'simulated', P),
    claim('target-350-km', 350, 'km', 'simulated', P),
    claim('target-150-km', 150, 'km', 'simulated', P),
    claim('periapsis-33-km', 33, 'km', 'simulated', P),
    claim('cape-lat-deg', 28.6084, 'deg', 'sourced', 'audit:lc39a'),
    claim('cape-rotation-mps', 2 * Math.PI * C.earthRadiusM *
      Math.cos(28.6084 * Math.PI / 180) / 86164, 'm/s', 'derived', F, 2),
    claim('due-east-az-deg', 90, 'deg', 'derived', F),
    claim('iss-inc-deg', 51.6, 'deg', 'sourced', 'audit:iss-orbit'),
    claim('iss-az-deg', 45.0, 'deg', 'derived', F, 0.6),
    claim('inc-35-deg', 35, 'deg', 'simulated', P),
    claim('entry-leo-kms', vc200 / 1000, 'km/s', 'derived', F, 0.06),
    claim('entry-lunar-kms', lunarEntryKms, 'km/s', 'derived', F, 0.12),
    claim('deorbit-dv', 100, 'm/s', 'estimated', E, 30),
    claim('plane-gate-deg', 5, 'deg', 'estimated', E),
    claim('benchmark-fps', 30, 'fps', 'estimated', E),
    claim('benchmark-frame-ms', 1000 / 30, 'ms', 'derived', F, 0.6),
    claim('throttle-full-pct', 100, '%', 'derived', F),
    /* integrate229: current Moon architecture (moon204/210 headless) */
    claim('tli-kit-kg', 1683, 'kg', 'simulated', P),
    claim('tli-fuel-kg', 4245, 'kg', 'derived', F),
    claim('tli-flown-kg', 14732, 'kg', 'simulated', P),
    claim('tli-reserve-t', 18, 't/core', 'simulated', P),
    claim('tli-dv-mps', 2943, 'm/s', 'simulated', P, 60),
    claim('moon-capture-bound-mps', 4100, 'm/s', 'simulated', P, 60),
    claim('moon-capture-short-mps', 313, 'm/s', 'simulated', P, 30),
    claim('tli-kit-max-kg', 5000, 'kg', 'simulated', P)
  ]);
  const claimById = id => CLAIMS.find(c => c.id === id) || null;
  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
    '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  const UNIT_RE = /^\s*(m³\/s²|km\/s|m\/s²|m\/s|kg\/s|MJ\/m²|W\/m²|kW\/m²|t\/core|km|kg|kN|ms|min|fps|FPS|°|%|N|m|s|K|Pa|g|months?|cores?|engines?)(?![A-Za-z])/;
  const UNIT_NORM = { '°': 'deg', 'm/s²': 'm/s2', 'm³/s²': 'm3/s2', 'MJ/m²': 'MJ/m2',
    'W/m²': 'W/m2', 'kW/m²': 'kW/m2', month: 'months', core: 'cores',
    engine: 'engines', FPS: 'fps' };
  function extractNumbers(text) {
    const s = String(text == null ? '' : text), out = [];
    const re = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
    let m;
    while ((m = re.exec(s))) {
      const i = m.index, before = s.slice(Math.max(0, i - 2), i);
      
      if (/[A-Za-z0-9_.]$/.test(before)) continue;
      if (/[A-Za-z]-$/.test(before)) continue;
      let raw = m[0], value = parseFloat(raw.replace(/,/g, ''));
      let decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
      let end = i + raw.length, scale = 1;
      const rest = s.slice(end);
      const sci = /^×10([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)/.exec(rest);
      if (sci) {
        const exp = parseInt([...sci[1]].map(ch => SUP[ch]).join(''), 10);
        scale = Math.pow(10, exp); value *= scale; end += sci[0].length;
        raw += sci[0];
      } else if (/^M(?![A-Za-z])/.test(rest)) {
        scale = 1e6; value *= scale; end += 1; raw += 'M';
      }
      re.lastIndex = Math.max(re.lastIndex, end);
      const um = UNIT_RE.exec(s.slice(end));
      const unit = um ? (UNIT_NORM[um[1]] || um[1]) : null;
      out.push({ raw, value, decimals, scale, unit,
        tol: 0.5 * Math.pow(10, -decimals) * scale,
        context: s.slice(Math.max(0, i - 24), end + 16) });
    }
    
    for (const m of s.matchAll(/½/g))
      out.push({ raw: '½', value: 0.5, decimals: 1, scale: 1, unit: null,
        tol: 0.05, context: s.slice(Math.max(0, m.index - 12), m.index + 12) });
    return out;
  }
  
  function validateCopy(text, opts) {
    const o = opts || {};
    const pool = (o.claims || CLAIMS).concat(o.liveValues || [])
      .filter(x => x && Number.isFinite(x.value));
    const unmatched = [];
    for (const lit of extractNumbers(text)) {
      const hit = pool.some(x =>
        (lit.unit == null || x.unit == null || x.unit === lit.unit) &&
        Math.abs(x.value - lit.value) <= lit.tol + (x.tol || 0) + 1e-9);
      if (!hit) unmatched.push(lit);
    }
    return { ok: unmatched.length === 0, unmatched };
  }
  const item = (id, formula, assumptions, limits, kind, sourceRef, simple) =>
    Object.freeze({ id, formula, assumptions, limits,
      claimKind: kind, sourceRef, simple: simple || null });
  const A_MODEL = 'Simulator model, not flight-qualified.';
  const ITEMS = Object.freeze([
    item('lcVehicle', 'thrust = engines × Merlin rating', 'Cores as modelled.', A_MODEL, 'simulated', P),
    item('lcSpacecraft', 'ṁ = F/(Isp·g₀), a = F/m', 'Full thrust, constant Isp.', A_MODEL, 'derived', V),
    item('lcFollowCore', null, 'Other cores stay guided.', A_MODEL, 'simulated', P),
    item('lcGuidance', null, 'Autopilot solves live state.', 'Manual can crash; warn-and-allow.', 'simulated', P),
    item('lcThrottle', 'thrust = throttle × max thrust', 'Max-Q throttle-down modelled.', A_MODEL, 'derived', F),
    item('lcPitch', 'v = √(μ/r)', 'Circular orbit at target altitude.', 'Ascent losses not in this formula.', 'derived', F),
    item('lcMissionDestination', 'Δv departure = vis-viva lower bound', 'From proven parking orbit.', 'Capture/return cost more; unproven bodies unpriced.', 'derived', F),
    item('lcDragonFuel', 'Δv = Isp·g₀·ln(m₀/m_f)', 'Declared fuel honoured exactly.', 'Kit architecture as modelled.', 'derived', F),
    item('lcPayload', 'Δv falls as dry mass rises (rocket equation)', 'Dry floor enforced.', A_MODEL, 'derived', F),
    item('lcTargetAlt', 'v = √(μ/r), period = 2πr/v', 'Circular orbit, spherical Earth.', 'Drag/oblateness ignored here.', 'derived', F),
    item('lcTargetInc', 'cos(i) = cos(lat)·sin(azimuth)', 'Direct ascent from LC-39A.', 'Plane change priced at orbit speed.', 'derived', F),
    item('lcHeatShield', 'kinetic energy ½mv² becomes heat', 'Ablative capacity as modelled.', 'Thresholds are simulator calibrations.', 'estimated', 'audit:heat-shields'),
    item('lcLunarOrbit', 'capture Δv grows as orbit circularises', 'Elliptical capture is proven path.', A_MODEL, 'simulated', P),
    item('lcReserve', 'reserve trades lift for landing fuel', 'Per-core reserve.', 'Proven settings are Crew Dragon settings.', 'simulated', P),
    item('lcFreeLanding', null, 'Untargeted descent.', A_MODEL, 'simulated', P),
    item('lcLandDown', 'downrange trades boostback Δv', 'Blank = scene landing zone.', A_MODEL, 'simulated', P),
    item('lcContinueDragon', null, 'Camera/controls stay with Dragon.', 'Booster lands on its own physics.', 'simulated', P),
    item('lcStageBtn', 'staging sheds dry mass (rocket equation)', 'Manual staging any time.', 'Too early/late costs speed.', 'derived', F),
    item('lcAbortBtn', 'total thrust = count × rating, ṁ = F/(Isp·g₀)', 'Before cant losses.', 'Isp estimated.', 'derived', S),
    item('lcClip', null, 'Pad inspection only.', 'Mission mode returns to live flight.', 'illustrative', E),
    item('lcChuteRequest', 'drag ≈ ½ρv²CdA', 'Queued sequence fires in envelope.', 'Gates are solver windows.', 'derived', F),
    item('lcBenchmark', 'FPS = frames ÷ seconds', 'Measured on this device.', 'Headless counts never claimed.', 'observed', 'audit:device-measure'),
    item('lcThrottleAuto', 'auto throttle manages q = ½ρv²', 'Slider overrides until handed back.', A_MODEL, 'simulated', P),
    item('lcVapor', null, 'Condensation visual only.', 'Flight physics unchanged.', 'illustrative', E),
    item('lcGrid', null, 'Smoke grid resolution.', 'Visual only; physics identical.', 'illustrative', E),
    item('lcDomain', null, 'Smoke volume size.', 'Visual only.', 'illustrative', E),
    item('lcWind', 'F = ½ρv²C_dA sideways', 'Pad wind as set.', A_MODEL, 'derived', F),
    item('lcPadScale', null, 'Scene dressing scale.', 'Physics uses real metres.', 'illustrative', E),
    item('lcPadOffset', null, 'Visual seating.', 'Physics altitude from real surface.', 'illustrative', E),
    item('lcEntryProfile', 'entry energy ½mv², heating ∝ √ρ·v³', 'Profile as set.', 'Life support/radiation/power not modelled.', 'estimated', E),
    item('lcEntryDensity', 'q = ½ρv² scales with ρ', 'Density factor as set.', A_MODEL, 'derived', F),
    item('lcEntryCondition', 'capacity consumed as shield ablates', 'Condition as set.', 'Simulator calibration.', 'estimated', E),
    item('lcEntryBank', 'bank points capsule lift', 'Small capsule lift modelled.', A_MODEL, 'simulated', P),
    item('lcReturnBurn', 'retrograde Δv lowers far side into air', 'Drag does the rest.', 'Estimate only.', 'estimated', E),
    item('lcChuteMode', 'gates: altitude, speed and q windows', 'Drogue dwell before mains.', 'Solver gates; q limits also apply.', 'sourced', 'audit:dragon-vehicle'),
    
    item('lcClock', 'elapsed = now − ignition', 'One clock from ignition.', 'Never resets at separation.', 'observed', S, 'Time since ignition. One clock, whole flight.'),
    item('lcAlt', 'altitude = radius − Earth radius', 'Height above surface.', 'Height is not orbit; speed keeps you up.', 'observed', S, 'How high you are. High alone is not orbit.'),
    item('lcVel', 'speed = |velocity|', 'Inertial speed.', 'Direction matters as much as speed.', 'observed', S, 'How fast you move. Sideways speed makes orbit.'),
    item('lcDown', 'downrange = surface arc from pad', 'Along-track distance.', A_MODEL, 'observed', S, 'How far along the ground track you have gone.'),
    item('lcFuel1', 'fraction = kg aboard ÷ capacity', 'Solver consumption only.', 'Unknown capacity reads unknown.', 'observed', S, 'Booster fuel left, from actual burn.'),
    item('lcFuel2', 'fraction = kg aboard ÷ capacity', 'Solver consumption only.', 'Unknown capacity reads unknown.', 'observed', S, 'Second-stage fuel left, from actual burn.'),
    item('lcDvRem', 'Δv = Isp·g₀·ln(m₀/m_f)', 'Live dry mass, fuel, Isp.', 'Unknown inputs show no number.', 'derived', F, 'Speed change your fuel can still buy.'),
    item('lcDvBudget', 'margin = Δv available − Δv required', 'Required is phase-aware estimate.', 'Capture/return allowances estimated.', 'estimated', E, 'Fuel margin against the trip still ahead.'),
    item('trajectory-map', 'plane Δv = 2·v·sin(angle/2)', 'Live plane angle, schematic distances.', 'Angles/costs real; distances compressed.', 'derived', F, 'Will your orbit plane line up with the Moon?'),
    item('cutaway-internals', 'levels = solver kg ÷ capacity', 'Translucent internals are inferred.', 'Not real SpaceX internals.', 'illustrative', E, 'Inside view: guessed parts are see-through.'),
    item('guided', 'predict → fly → compare actual outcome', 'Live flight decides.', 'Never pauses or resets the flight.', 'simulated', P, 'Guess first, then watch physics answer.')
  ]);
  const itemById = id => ITEMS.find(x => x.id === id) || null;
  const TOPIC_META = {
    'thrust-acceleration': ['Constant mass during the instant.', 'Gravity/drag separate.'],
    'dynamic-pressure': ['Air density from atmosphere model.', 'Peak q is where structure feels it most.'],
    'heat-dose': ['Thresholds are simulator calibrations.', 'Not measured SpaceX data.'],
    'rocket-equation': ['Constant Isp, no gravity/drag loss.', 'Real burns lose some Δv to gravity/drag.'],
    'integrity': ['Damage from heat, pressure, impact.', 'Thresholds are simulator calibrations.'],
    'orbit-velocity': ['Circular orbit, spherical Earth.', 'Height alone never makes an orbit.'],
    'plane-window': ['Plane gate is a simulator estimate.', 'Phasing burns also cost Δv.'],
    'chute-gates': ['Altitude, speed and q must all fit.', 'Early press only queues.'],
    'altitude': ['Height above the surface.', 'Orbit needs sideways speed, not just height.'],
    'lcClock': ['One clock from ignition.', 'Never resets at separation.'],
    'lcVel': ['Inertial speed from solver state.', 'Direction matters as much as speed.'],
    'lcDown': ['Surface arc from the pad.', 'Model value, not surveyed distance.'],
    'lcFuel1': ['Solver kg aboard over solver capacity.', 'Unknown capacity reads unknown.'],
    'lcFuel2': ['Solver kg aboard over solver capacity.', 'Unknown capacity reads unknown.'],
    'lcDvBudget': ['Required Δv is a phase-aware estimate.', 'Capture/return allowances estimated.']
  };
  const ALIAS = { 'fuel-dv': 'rocket-equation', heating: 'heat-dose',
    'max-q': 'dynamic-pressure' };
  const TEACHING_TOPICS = Object.freeze([...SPINE.TEACHING_TOPICS,
    'orbit-velocity', 'plane-window', 'chute-gates', 'altitude',
    'fuel-dv', 'heating', 'max-q', 'lcClock', 'lcVel', 'lcDown',
    'lcFuel1', 'lcFuel2', 'lcDvBudget']);
  function teaching(snap, topic, extra) {
    const x = extra || {}, id = String(topic || 'unknown');
    const base = ALIAS[id] || id;
    let rec = null;
    if (SPINE.TEACHING_TOPICS.includes(base)) {
      rec = { ...SPINE.teaching(snap, base), id };
    } else if (base === 'orbit-velocity' || base === 'altitude') {
      const altKm = fin(x.altitudeKm) ??
        (snap && fin(snap.altitudeM) != null ? snap.altitudeM / 1000 : null) ??
        fin(x.targetAltKm) ?? 200;
      const v = orbitSpeedMps(altKm), rKm = C.earthRadiusM / 1000 + altKm;
      rec = { id, simple: 'Orbit is falling sideways fast enough to miss Earth.',
        formula: 'v = √(μ/r)',
        values: { altitudeKm: altKm, radiusKm: rKm, orbitSpeedMps: v },
        claimKind: 'derived',
        text: `${fmt(altKm)} km is height, not speed. Circular speed there: v = √(μ/r) with r = ${fmt(rKm)} km gives ${fmt(v)} m/s sideways.` };
    } else if (base === 'plane-window') {
      const deg = fin(x.planeDeg), altKm = fin(x.targetAltKm) ?? 200;
      const v = orbitSpeedMps(altKm);
      const dv = deg == null ? null : 2 * v * Math.sin(deg * Math.PI / 360);
      rec = { id, simple: 'Your orbit ring must line up with the Moon ring.',
        formula: 'plane Δv = 2·v·sin(angle/2)',
        values: { planeDeg: deg, orbitSpeedMps: v, planeDvMps: dv },
        claimKind: deg == null ? 'unknown' : 'derived',
        text: deg == null
          ? 'Live plane angle unknown — no number shown.'
          : `Plane angle now ${fmt(deg)}°. Turning the plane at ${fmt(v)} m/s costs Δv = 2·v·sin(angle/2) = ${fmt(dv)} m/s. Aligned means at most ${fmt(5)}° in this model.` };
    } else if (base === 'chute-gates') {
      const ch = x.chute || {};
      const status = typeof ch.status === 'string' ? ch.status : null;
      rec = { id, simple: 'Parachutes open only when slow and low enough.',
        formula: 'drag ≈ ½ρv²CdA, gates on altitude + speed + q',
        values: { drogueAltM: GATE.drogueAltM, drogueSpeedMps: GATE.drogueSpeedMps,
          mainAltM: GATE.mainAltM, mainSpeedMps: GATE.mainSpeedMps,
          chuteAltM: fin(ch.altM), chuteSpeedMps: fin(ch.speedMps) },
        claimKind: 'sourced',
        text: `Drogues at or below ${fmt(GATE.drogueAltM)} m and ${fmt(GATE.drogueSpeedMps)} m/s; mains at or below ${fmt(GATE.mainAltM)} m and ${fmt(GATE.mainSpeedMps)} m/s.` +
          (status ? ` Actual canopy state now: ${status}` +
            (fin(ch.altM) != null ? ` at ${fmt(ch.altM)} m, ${fmt(ch.speedMps)} m/s.` : '.') : '') };
    } else if (base === 'lcClock' || base === 'lcVel' || base === 'lcDown' ||
        base === 'lcFuel1' || base === 'lcFuel2' || base === 'lcDvBudget') {
      const sp = (snap && snap.stagePropellant) || {};
      const caps = (snap && snap.propellantCapacities) || {};
      const frac = (kg, cap) => (fin(kg) != null && fin(cap) > 0 ? kg / cap : null);
      if (base === 'lcClock') {
        const t = snap ? fin(snap.elapsedS) : null;
        rec = { id, simple: 'Time since ignition. One clock, whole flight.',
          formula: 'elapsed = now − ignition', values: { elapsedS: t },
          claimKind: t == null ? 'unknown' : 'observed',
          text: t == null ? 'Live elapsed time is unknown — not modelled yet.'
            : `Elapsed ${fmt(t)} s since ignition; separation never resets it.` };
      } else if (base === 'lcVel') {
        const v = snap ? fin(snap.speedMps) : null;
        const altKm = fin(x.altitudeKm) ??
          (snap && fin(snap.altitudeM) != null ? snap.altitudeM / 1000 : 200);
        const vc = orbitSpeedMps(altKm);
        rec = { id, simple: 'How fast you move. Sideways speed makes orbit.',
          formula: 'speed = |velocity|, circular v = √(μ/r)',
          values: { speedMps: v, orbitSpeedMps: vc, altitudeKm: altKm },
          claimKind: v == null ? 'unknown' : 'observed',
          text: v == null ? 'Live speed is unknown — not modelled yet.'
            : `Speed now ${fmt(v)} m/s. Circular orbit at ${fmt(altKm)} km needs ${fmt(vc)} m/s sideways.` };
      } else if (base === 'lcDown') {
        const d = fin(x.downrangeKm);
        rec = { id, simple: 'How far along the ground track you have gone.',
          formula: 'downrange = surface arc from pad',
          values: { downrangeKm: d },
          claimKind: d == null ? 'unknown' : 'observed',
          text: d == null ? 'Live downrange unknown — no number shown.'
            : `Downrange now ${fmt(d)} km from the pad along the ground track.` };
      } else if (base === 'lcDvBudget') {
        const m = fin(x.dvMarginMps);
        rec = { id, simple: 'Fuel margin against the trip still ahead.',
          formula: 'margin = Δv available − Δv required',
          values: { dvMarginMps: m },
          claimKind: m == null ? 'unknown' : 'estimated',
          text: m == null ? 'Live Δv margin unknown — no number shown.'
            : `Δv margin now ${fmt(m)} m/s against the phase-aware requirement.` };
      } else {
        const stage2 = base === 'lcFuel2';
        const kg = stage2 ? fin(sp.stage2Kg) : fin(sp.centreKg ?? sp.stage1Kg);
        const cap = stage2 ? fin(caps.stage2Kg) : fin(caps.stage1Kg);
        const f = frac(kg, cap);
        rec = { id, simple: stage2 ? 'Second-stage fuel left, from actual burn.'
            : 'Booster fuel left, from actual burn.',
          formula: 'fraction = kg aboard ÷ capacity',
          values: { fuelKg: kg, capacityKg: cap, fraction: f },
          claimKind: f == null ? 'unknown' : 'observed',
          text: f == null ? 'Live stage fuel/capacity unknown — no fraction shown.'
            : `Fuel aboard ${fmt(kg)} kg of ${fmt(cap)} kg capacity, fraction ${fmt(f)}.` };
      }
    } else {
      rec = { id, simple: 'No evidence record for this item.', formula: null,
        values: {}, claimKind: 'unknown',
        text: 'Unknown — no evidence record, so no number is shown.' };
    }
    const meta = TOPIC_META[base] || ['Live spine values only.', 'Unknown stays unknown.'];
    rec.assumptions = meta[0]; rec.limits = meta[1];
    rec.sourceRef = 'audit:spine-teaching:' + base;
    return Object.freeze(rec);
  }
  function liveValuesOf(values) {
    const unitOf = k => /KwM2$/.test(k) ? 'kW/m2' : /Km$/.test(k) ? 'km' : /Mps$/.test(k) ? 'm/s'
      : /Deg$/.test(k) ? 'deg' : /Kg$/.test(k) ? 'kg' : /N$/.test(k) ? 'N'
      : /Pa$/.test(k) ? 'Pa' : /Wm2$/.test(k) ? 'W/m2' : /Jm2$/.test(k) ? 'J/m2'
      : /M$/.test(k) ? 'm' : /S$/.test(k) ? 's' : null;
    return Object.entries(values || {})
      .filter(([, v]) => Number.isFinite(v))
      .map(([k, v]) => ({ value: v, unit: unitOf(k), tol: Math.abs(v) * 0.001 + 0.6 }));
  }
  
  function validateRecord(record, snap, extra) {
    if (!record || !snap) return { ok: false, reason: 'missing record or snapshot' };
    const fresh = teaching(snap, record.id, extra);
    for (const k of Object.keys(fresh.values)) {
      const a = record.values ? record.values[k] : undefined, b = fresh.values[k];
      if (a !== b && !(a == null && b == null))
        return { ok: false, reason: `taught ${k}=${a} != spine ${b}` };
    }
    if (record.text !== fresh.text)
      return { ok: false, reason: 'taught text does not match spine-derived text' };
    if (record.claimKind !== fresh.claimKind)
      return { ok: false, reason: 'claim kind mismatch' };
    if (record.assumptions !== fresh.assumptions || record.limits !== fresh.limits)
      return { ok: false, reason: 'assumptions/limits mismatch' };
    const copy = validateCopy(record.simple + ' ' + record.text,
      { liveValues: liveValuesOf(fresh.values) });
    if (!copy.ok) return { ok: false, reason: 'unmatched literal ' +
      copy.unmatched.map(u => u.raw).join(',') };
    return { ok: true };
  }
  
  function renderRecordText(record) {
    if (!record) return '';
    return [record.simple, record.formula, record.text,
      'Assumes: ' + record.assumptions, 'Limits: ' + record.limits,
      'Claim: ' + record.claimKind].filter(Boolean).join('\n');
  }
  function auditSources() {
    return ITEMS.map(x => ({ id: x.id, kind: x.claimKind, sourceRef: x.sourceRef }))
      .concat(CLAIMS.map(c => ({ id: 'claim:' + c.id, kind: c.kind, sourceRef: c.sourceRef })));
  }
  function nearbyWrongAnswers(topic, snap, extra) {
    const rec = teaching(snap, topic, extra), v = rec.values;
    const opt = (id, label, value, unit, correct, reason) =>
      Object.freeze({ id, label, value, unit, correct: !!correct, reason });
    switch (ALIAS[topic] || topic) {
      case 'orbit-velocity': case 'altitude': {
        const speed = v.orbitSpeedMps, alt = v.altitudeKm;
        return [opt('correct', fmt(speed) + ' m/s sideways', speed, 'm/s', true, 'circular speed'),
          opt('height-as-speed', fmt(alt) + ' m/s', alt, 'm/s', false, 'height number taught as speed'),
          opt('escape', fmt(speed * Math.SQRT2) + ' m/s', speed * Math.SQRT2, 'm/s', false, 'escape speed, not orbit'),
          opt('rotation', '408 m/s', 408, 'm/s', false, 'Earth rotation at the pad')];
      }
      case 'plane-window':
        return [opt('correct', fmt(v.planeDvMps) + ' m/s to turn', v.planeDvMps, 'm/s', true, 'plane-change formula'),
          opt('angle-as-dv', fmt(v.planeDeg) + ' m/s', v.planeDeg, 'm/s', false, 'angle number taught as Δv'),
          opt('free', '0 m/s — planes turn free', 0, 'm/s', false, 'plane change is never free')];
      case 'rocket-equation':
        return [opt('correct', fmt(v.dvRemainMps) + ' m/s left', v.dvRemainMps, 'm/s', true, 'rocket equation'),
          opt('fuel-as-dv', fmt(v.propellantKg) + ' m/s', v.propellantKg, 'm/s', false, 'fuel kg taught as Δv'),
          opt('dry-as-dv', fmt(v.dryKg) + ' m/s', v.dryKg, 'm/s', false, 'dry kg taught as Δv')];
      case 'chute-gates':
        return [opt('correct', 'mains ≤ ' + fmt(GATE.mainAltM) + ' m, ≤ ' + fmt(GATE.mainSpeedMps) + ' m/s',
            GATE.mainAltM, 'm', true, 'main gate'),
          opt('drogue-as-main', 'mains ≤ ' + fmt(GATE.drogueAltM) + ' m, ≤ ' + fmt(GATE.drogueSpeedMps) + ' m/s',
            GATE.drogueAltM, 'm', false, 'drogue gate taught as main gate'),
          opt('any-height', 'mains at any height', null, null, false, 'gates always apply')];
      default:
        return [opt('correct', rec.text, null, null, true, 'spine record')];
    }
  }
  function validateOption(option, record) {
    if (!option || !record) return { ok: false, reason: 'missing option or record' };
    if (!option.correct) return { ok: false, reason: option.reason || 'wrong answer' };
    const vals = liveValuesOf(record.values).concat(CLAIMS);
    const hit = option.value == null || vals.some(x =>
      (option.unit == null || x.unit == null || x.unit === option.unit) &&
      Math.abs(x.value - option.value) <= (x.tol || 0) + 1);
    return hit ? { ok: true } : { ok: false, reason: 'correct option != spine value' };
  }
  const CHALLENGES = Object.freeze([
    Object.freeze({ id: 'plane-window', topic: 'plane-window',
      question: 'Moon plane: align, miss, or no departure?',
      options: Object.freeze([{ id: 'aligns', label: 'Aligns' },
        { id: 'misses', label: 'Misses' }, { id: 'no-departure', label: 'No departure' }]) }),
    Object.freeze({ id: 'fuel-dv', topic: 'fuel-dv',
      question: 'Fuel Δv for the trip ahead: enough or short?',
      options: Object.freeze([{ id: 'enough', label: 'Enough' },
        { id: 'short', label: 'Short' }]) }),
    Object.freeze({ id: 'heating', topic: 'heating',
      question: 'Entry heating: shield survives or breaks?',
      options: Object.freeze([{ id: 'survives', label: 'Survives' },
        { id: 'breaks', label: 'Breaks' }]) }),
    Object.freeze({ id: 'chute-gates', topic: 'chute-gates',
      question: 'Mains: open inside the gate, or fail?',
      options: Object.freeze([{ id: 'opens-in-gate', label: 'Open in gate' },
        { id: 'fails', label: 'Fail' }]) })
  ]);
  const DEPART_PHASES = ['departure', 'phasing', 'phase-adjust', 'final',
    'transfer', 'lunar-orbit', 'arrival', 'lunar-circularise', 'return-wait',
    'return-departure', 'earth-entry'];
  function createGuided() {
    let dismissed = false, predictions = {}, outcomes = {};
    let peakHeatWm2 = 0, sawHeat = false, mainAt = null;
    const challenge = id => CHALLENGES.find(c => c.id === id) || null;
    function decide(id, actual, compareText, values) {
      if (outcomes[id]) return outcomes[id];
      const pred = predictions[id] || null;
      outcomes[id] = Object.freeze({ id, actual,
        prediction: pred, correct: pred == null ? null : pred === actual,
        compareText, values: values || {} });
      return outcomes[id];
    }
    return {
      challenges: CHALLENGES,
      isDismissed: () => dismissed,
      open: () => !dismissed,
      dismiss() { dismissed = true; return true; },
      resetForNewFlight() {
        dismissed = false; predictions = {}; outcomes = {};
        peakHeatWm2 = 0; sawHeat = false; mainAt = null;
      },
      predict(id, optionId) {
        if (dismissed || outcomes[id]) return false;
        const ch = challenge(id);
        if (!ch || !ch.options.some(o => o.id === optionId)) return false;
        predictions[id] = optionId; return true;
      },
      observe(live) {
        if (dismissed || !live || typeof live !== 'object') return this.state();
        const phase = typeof live.phase === 'string' ? live.phase : '';
        const dest = typeof live.destination === 'string' ? live.destination : null;
        
        if (!outcomes['plane-window']) {
          if (DEPART_PHASES.includes(phase) && fin(live.planeDeg) != null) {
            const aligned = live.intercept === true || live.planeDeg <= 5;
            decide('plane-window', aligned ? 'aligns' : 'misses',
              `Actual plane ${fmt(live.planeDeg)}° at departure — ${aligned ? 'aligned' : 'misaligned'}.`,
              { planeDeg: live.planeDeg });
          } else if ((phase === 'parking' || phase === 'orbit') &&
              (dest === 'earth' || dest === 'manual')) {
            decide('plane-window', 'no-departure',
              'Actual: parking orbit reached, no Moon departure flown.',
              { planeDeg: fin(live.planeDeg) });
          }
        }
        
        if (!outcomes['fuel-dv'] && fin(live.dvMarginMps) != null &&
            (DEPART_PHASES.includes(phase) || live.contact === true ||
             (fin(live.propellantKg) != null && live.propellantKg <= 0) ||
             ((phase === 'parking' || phase === 'orbit') &&
              (dest === 'earth' || dest === 'manual')))) {
          const enough = live.dvMarginMps >= 0;
          decide('fuel-dv', enough ? 'enough' : 'short',
            `Actual Δv margin ${fmt(live.dvMarginMps)} m/s — ${enough ? 'enough' : 'short'}.`,
            { dvMarginMps: live.dvMarginMps });
        }
        
        const heat = fin(live.heatWm2);
        if (heat != null && heat > peakHeatWm2) { peakHeatWm2 = heat; sawHeat = heat > 1000; }
        if (!outcomes.heating && (live.destroyed === true ||
            (sawHeat && (live.contact === true ||
              (heat != null && heat < peakHeatWm2 * 0.1 && peakHeatWm2 > 1000))))) {
          const broke = live.destroyed === true ||
            (fin(live.minIntegrity) != null && live.minIntegrity <= 0.05) ||
            (fin(live.shieldRemaining) != null && live.shieldRemaining <= 0);
          decide('heating', broke ? 'breaks' : 'survives',
            `Actual peak heat ${fmt(peakHeatWm2 / 1000)} kW/m² — shield ${broke ? 'broke' : 'survived'}.`,
            { peakHeatKwM2: peakHeatWm2 / 1000 });
        }
        
        const chute = live.chute || {};
        if (!mainAt && (chute.status === 'main' || fin(chute.mainFraction) > 0))
          mainAt = { altM: fin(live.altitudeM), speedMps: fin(live.speedMps) };
        if (!outcomes['chute-gates']) {
          if (mainAt) {
            const inGate = mainAt.altM != null && mainAt.speedMps != null &&
              mainAt.altM <= GATE.mainAltM + 1 && mainAt.speedMps <= GATE.mainSpeedMps + 1;
            decide('chute-gates', inGate ? 'opens-in-gate' : 'fails',
              `Actual mains at ${fmt(mainAt.altM)} m, ${fmt(mainAt.speedMps)} m/s — ${inGate ? 'inside' : 'outside'} the gate.`,
              { mainAltM: mainAt.altM, mainSpeedMps: mainAt.speedMps });
          } else if (chute.status === 'failed' || live.contact === true &&
              (phase === 'entry' || phase === 'descent' || sawHeat)) {
            decide('chute-gates', 'fails',
              'Actual: no mains before contact — parachute failure.', {});
          }
        }
        return this.state();
      },
      state() {
        const done = Object.values(outcomes);
        return { dismissed, predictions: { ...predictions },
          outcomes: { ...outcomes },
          score: { correct: done.filter(o => o.correct === true).length,
            wrong: done.filter(o => o.correct === false).length,
            compared: done.length, total: CHALLENGES.length },
          peakHeatWm2 };
      },
      recorder() {
        const s = this.state();
        return { dismissed: s.dismissed, score: s.score,
          outcomes: Object.fromEntries(Object.entries(s.outcomes)
            .map(([k, o]) => [k, { actual: o.actual, correct: o.correct }])) };
      }
    };
  }
  const api = { CLAIM_KINDS: SPINE.CLAIM_KINDS, CLAIMS, claimById, GATE,
    ITEMS, itemById, extractNumbers, validateCopy, teaching,
    TEACHING_TOPICS, validateRecord, renderRecordText, auditSources,
    nearbyWrongAnswers, validateOption, CHALLENGES, createGuided,
    orbitSpeedMps, liveValuesOf };
  root.UniverseEvidence = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
