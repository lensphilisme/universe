/* Mobile walkthrough UI (owner order 2026-12-14): presentation/flow only; full notes in git history (trimmed for shell budget, route-audit). */
(function (root) {
  'use strict';
  var $ = function (id) { return typeof document === 'undefined' ? null : document.getElementById(id); };
  /* deep-local-159 spine: constants + tiny-i evidence single-sourced. */
  var SPINE = root.UniverseSpine || (typeof require === 'function' ? require('./universe-spine.js') : null);
  var C = SPINE.CONSTANTS;
  /* deep-local-163 evidence validator + guided predict-fly-compare. */
  var EV = root.UniverseEvidence || (typeof require === 'function' ? require('./universe-evidence.js') : null);
  /* deep-local-88: finite-but-absurd field values (1e308 kg)
   * must never throw or print a 309-digit wall / NaN. */
  var fmt = function (n) { return !isFinite(n) ? '—'
    : Math.abs(n) >= 1e15 ? n.toExponential(2)
    : Math.round(n).toLocaleString('en-US'); };
  var num = function (id, d) { var v = parseFloat(($(id) || {}).value); return isFinite(v) ? v : d; };
  var val = function (id) { var e = $(id); return e ? e.value : ''; };

  function fuelPlan() {
    var id=val('lcSpacecraft')||'crew-dragon';
    /* deep-local-93: a stale/tampered select value ('constructor'
     * reads an inherited member in the catalog lookup) priced a
     * NaN ship. Unknown spacecraft falls back to Crew Dragon,
     * named as such everywhere the plan is shown. */
    /* Tranche C: vehicles module absent/not yet loaded (or plan()
     * returning nothing) threw inside summary(), killing sheet
     * navigation. Degrade to an unpriceable plan: summary warns,
     * cards print dashes, nothing throws. */
    var veh=root.UniverseVehicles||{};
    var ids=veh.ids||[];
    if(ids.indexOf(id)<0)id='crew-dragon';
    var craft=Object.assign({name:'Crew Dragon',engine:'—',note:''},
      (veh.get&&veh.get(id))||{});
    if(!isFinite(craft.ispS))craft.ispS='—'; /* cards print Isp raw */
    /* deep-local-54: physics module may be absent in card-only contexts */
    var shield=root.UniversePhysics?.heatShield(val('lcHeatShield')||'leo');
    if(!shield||typeof shield!=='object'||!shield.id)shield=(val('lcHeatShield')==='lunar'?{id:'lunar',ablativeKg:850,extraDryKg:530,capacityJm2:850*1e7/(Math.PI*1.85*1.85)}:{id:'leo',ablativeKg:320,extraDryKg:0,capacityJm2:320*1e7/(Math.PI*1.85*1.85)});
    var capsule=num('lcPayload',C.dragonPresetMassKg),dest=val('lcMissionDestination')||'earth';
    var plan=(root.UniverseVehicles&&root.UniverseVehicles.plan?
      root.UniverseVehicles.plan(num('lcDragonFuel',0),capsule,dest,shield.id,id):null)||{};
    return {marsStage:dest==='mars'&&val('lcMarsStage')==='stage',craft:craft,shield:shield,capsule:plan.capsuleKg!=null?plan.capsuleKg:capsule,
      capsuleInput:plan.capsuleInputKg!=null?plan.capsuleInputKg:capsule,
      belowDryFloor:!!plan.belowDryFloor,capsuleWarning:plan.capsuleWarning||null,
      dryFloorKg:plan.dryFloorKg,capsuleFloorKg:plan.capsuleFloorKg,
      flown:plan.flownMassKg,dry:plan.dryKg,
      fuel:plan.fuelKg,onboard:plan.onboardKg,kit:plan.declaredKg,dv:plan.dvMps,req:plan.requiredDvMps,
      capacityKg:plan.capacityKg,capacityExceededKg:plan.capacityExceededKg,
      kitTankDryKg:plan.kitTankDryKg,architecture:plan.architecture,
      capacityWarning:plan.capacityWarning||null,
      reqKg:plan.requiredFuelKg,dest:dest,vehicle:val('lcVehicle'),reserveT:num('lcReserve',30),
      spacecraft:id,targetAltKm:num('lcTargetAlt',200),
      /* flight-route audit: summary must judge these too —
       * circular lunar orbit, parking inclination and manual
       * guidance all read clean at the owner preset before. */
      lunarOrbitKm:num('lcLunarOrbit',0),
      /*242 laneE: autopilot lunar orbits before TEI/return */
      lunarOrbitsChoice:val('lcLunarOrbits')||'1',
      lunarOrbitsCustom:num('lcLunarOrbitsCustom',3),
      targetIncDeg:num('lcTargetInc',28.6084),
      guidance:val('lcGuidance')||'autopilot'};
  }
  function orbitSpeed(altKm) { var a = isFinite(altKm) ? Math.max(0, Math.min(1e7, altKm)) : 200;
    var mu = C.earthMuM3S2, r = C.earthRadiusM + a * 1000; return Math.sqrt(mu / r); } /* deep-local-88: alt<=-6371 km gave NaN cards */

  /*242 laneE owner add: lunar-orbit count choice (1/3/6/
   * custom 1-30) with a live label per choice — period,
   * distance, peri/apo altitude, speed km/h, fuel needed vs
   * available, realisable yes/no + reason. Numbers come from
   * the current plan (fuel/dry/Isp/architecture/shield/
   * reserve/guidance) or, in the stay orbit, the guidance
   * live state it publishes (__universeLunarOrbitLive);
   * never static. Warn-and-allow: a "No" still flies. */
  var MOON_RADIUS_M = 1737400, MOON_MU = 4.902800118e12;
  var LUNAR_ORBITS_MIN = 1, LUNAR_ORBITS_MAX = 30;
  var LUNAR_ORBIT_MAINT_MPS = 15;
  function parseLunarOrbits(choice, custom) {
    var P = root.UniversePhysics;
    if (P && P.parseLunarOrbitsBeforeReturn)
      return P.parseLunarOrbitsBeforeReturn(choice, custom);
    var requested = choice === 'custom' ? Number(custom)
      : choice != null && choice !== '' ? Number(choice) : NaN;
    var valid = isFinite(requested) && requested > 0;
    var rounded = valid ? Math.round(requested) : 1;
    var count = Math.max(LUNAR_ORBITS_MIN,
      Math.min(LUNAR_ORBITS_MAX, rounded));
    return { count: count,
      choice: choice === 'custom' ||
        (valid && [1, 3, 6].indexOf(count) < 0) ? 'custom'
        : String(count),
      requested: valid ? requested : null, valid: valid,
      clamped: valid && count !== rounded,
      min: LUNAR_ORBITS_MIN, max: LUNAR_ORBITS_MAX };
  }
  function lunarOrbitChoicePlan(p, count, live) {
    p = p || {};
    count = parseLunarOrbits(count == null ? p.lunarOrbitsChoice
      : count, p.lunarOrbitsCustom).count;
    if (live === undefined) live = root.__universeLunarOrbitLive;
    var liveOk = !!(live && isFinite(live.periodS) &&
      live.periodS > 0 && isFinite(live.periAltKm) &&
      isFinite(live.apoAltKm) &&
      (live.phase === 'lunar-orbit' ||
       live.phase === 'return-wait'));
    var circularKm = isFinite(p.lunarOrbitKm) &&
      p.lunarOrbitKm > 0 ? Math.max(50,
        Math.min(2000, p.lunarOrbitKm)) : 0;
    var periAltKm, apoAltKm, source;
    if (liveOk) { periAltKm = live.periAltKm;
      apoAltKm = live.apoAltKm; source = 'live guidance orbit'; }
    else if (circularKm) { periAltKm = apoAltKm = circularKm;
      source = 'planned circular orbit'; }
    else { periAltKm = 1263; apoAltKm = 26263;
      source = 'planned elliptical capture orbit'; }
    var rp = MOON_RADIUS_M + periAltKm * 1000;
    var ra = MOON_RADIUS_M + apoAltKm * 1000;
    var a = (rp + ra) / 2, e = (ra - rp) / (ra + rp);
    var periodS = liveOk ? live.periodS
      : 2 * Math.PI * Math.sqrt(a * a * a / MOON_MU);
    var b = a * Math.sqrt(Math.max(0, 1 - e * e));
    var distKm = Math.PI * (3 * (a + b) -
      Math.sqrt((3 * a + b) * (a + 3 * b))) / 1000;
    var periSpeedKmh = Math.sqrt(Math.max(0,
      MOON_MU * (2 / rp - 1 / a))) * 3.6;
    var apoSpeedKmh = Math.sqrt(Math.max(0,
      MOON_MU * (2 / ra - 1 / a))) * 3.6;
    var crew = !p.spacecraft || p.spacecraft === 'crew-dragon';
    var tli = p.dest === 'moon' && crew &&
      p.vehicle === 'falcon-heavy' && isFinite(p.kit) &&
      p.kit <= 5000;
    var circular = circularKm > 0 ||
      (liveOk && apoAltKm - periAltKm < 500 && apoAltKm < 3000);
    /* Base Δv the Dragon must still fly, measured model:
     * TLI elliptical 887 = capture 552 + TEI 327 + correction
     * 8 (moon204/210); TLI circular ~2,490 capture+circularise
     * +TEI; Dragon-alone elliptical 4,435 = capture bound
     * 4,100 + TEI/correction 335; Dragon-alone circular
     * +~2,000 circularisation. In the stay orbit only TEI/
     * correction + remaining maintenance is still owed. */
    var completed = liveOk && isFinite(live.completed)
      ? live.completed : 0;
    var baseDv = liveOk ? (circular ? 1156 : 335)
      : tli ? (circular ? 2490 : 887)
      : (circular ? 6435 : 4435);
    var maintDv = LUNAR_ORBIT_MAINT_MPS * (liveOk
      ? Math.max(0, count - completed - (completed ? 0 : 1))
      : count - 1);
    var needDv = baseDv + maintDv;
    var isp = p.craft && isFinite(p.craft.ispS)
      ? p.craft.ispS : 300;
    var dry = isFinite(p.dry) && p.dry > 0 ? p.dry : NaN;
    var fuelNeedKg = isFinite(dry)
      ? dry * (Math.exp(needDv / (isp * C.g0Mps2)) - 1) : NaN;
    var fuelAvailKg = liveOk && isFinite(live.fuelKg)
      ? live.fuelKg : p.fuel;
    var dvAvail = liveOk && isFinite(live.availDvMps)
      ? live.availDvMps : p.dv;
    var shieldId = p.shield && typeof p.shield === 'object'
      ? p.shield.id : p.shield;
    var realisable = true, reason;
    if (p.dest && p.dest !== 'moon') { realisable = false;
      reason = 'Moon destination only'; }
    else if (p.guidance === 'manual') { realisable = false;
      reason = 'Manual guidance — autopilot will not count ' +
        'or return; you fly it / press Return'; }
    else if (shieldId && shieldId !== 'lunar') {
      realisable = false;
      reason = 'LEO shield cannot survive lunar-return entry'; }
    else if (!crew) { realisable = false;
      reason = 'not proven for this spacecraft — its tank ' +
        'cannot do TLI alone'; }
    else if (p.vehicle && p.vehicle !== 'falcon-heavy') {
      realisable = false;
      reason = 'Falcon 9 cannot lift this Moon ship / fly ' +
        'upper-stage TLI'; }
    else if (tli && isFinite(p.reserveT) && p.reserveT !== 18) {
      realisable = false;
      reason = 'off the proven Reserve 18 t/core TLI preset — ' +
        'stage-2 residual changes'; }
    else if (!isFinite(fuelNeedKg) || !isFinite(fuelAvailKg) ||
        !isFinite(dvAvail)) { realisable = false;
      reason = 'fuel/Δv could not be priced from current ' +
        'entries'; }
    else if (needDv > dvAvail || fuelNeedKg > fuelAvailKg) {
      realisable = false;
      reason = 'short ' + fmt(Math.max(0, needDv - dvAvail)) +
        ' m/s for capture + stay + TEI on current fuel/' +
        'architecture'; }
    else if (isFinite(p.flown) && p.flown > 38030 && !liveOk) {
      realisable = false;
      reason = 'flown mass beyond the heaviest proven ' +
        'recoverable ship'; }
    else reason = liveOk
      ? 'live fuel covers remaining stay + TEI'
      : tli ? 'upper-stage TLI budget covers capture + stay + TEI'
      : 'declared Δv covers capture bound + stay + TEI';
    return { count: count, periodS: periodS,
      periodH: periodS / 3600, stayH: periodS * count / 3600,
      distKm: distKm, totalDistKm: distKm * count,
      periAltKm: periAltKm, apoAltKm: apoAltKm,
      periSpeedKmh: periSpeedKmh, apoSpeedKmh: apoSpeedKmh,
      needDvMps: needDv, maintDvMps: maintDv,
      fuelNeedKg: fuelNeedKg, fuelAvailKg: fuelAvailKg,
      dvAvailMps: dvAvail, realisable: realisable,
      reason: reason, source: source, tli: tli,
      circular: circular, completed: completed };
  }
  function fmtH(h) { return !isFinite(h) ? '—'
    : h < 10 ? h.toFixed(1) : fmt(h); }
  function lunarOrbitChoiceLabel(p, count, live) {
    var q = lunarOrbitChoicePlan(p, count, live);
    var custom = parseLunarOrbits(p && p.lunarOrbitsChoice,
      p && p.lunarOrbitsCustom).choice === 'custom' &&
      q.count === parseLunarOrbits(p.lunarOrbitsChoice,
        p.lunarOrbitsCustom).count;
    /* Compact lines: full reason stays in summary/tiny-i;
     * the card carries a short reason so the step fits a
     * phone with no scroll. */
    var shortReason = q.realisable
      ? (q.source === 'live guidance orbit'
          ? 'live fuel covers it'
          : q.tli ? 'TLI covers capture+stay+TEI'
          : 'Δv covers capture+stay+TEI')
      : /^short /.test(q.reason)
        ? q.reason.replace(/ for capture.*$/, '')
        : /^Manual/.test(q.reason) ? 'Manual — you fly/Return'
        : /^LEO shield/.test(q.reason)
          ? 'LEO shield fails lunar entry'
        : /^Falcon 9/.test(q.reason) ? 'Falcon 9 cannot lift/TLI'
        : /^off the proven Reserve/.test(q.reason)
          ? 'off Reserve 18 preset'
        : /^not proven/.test(q.reason) ? 'spacecraft not proven'
        : /^Moon destination/.test(q.reason) ? 'Moon only'
        : /^flown mass/.test(q.reason) ? 'beyond proven lift'
        : 'cannot price fuel';
    return (custom ? 'Custom ' : '') + q.count +
      (q.count === 1 ? ' orbit' : ' orbits') +
      ' · ' + fmtH(q.periodH) + ' h/orbit\n' +
      'Stay ' + fmtH(q.stayH) + ' h · ' +
      fmt(q.totalDistKm) + ' km\n' +
      'Peri ' + fmt(q.periAltKm) + '/apo ' +
      fmt(q.apoAltKm) + ' km\n' +
      fmt(q.apoSpeedKmh) + '–' + fmt(q.periSpeedKmh) +
      ' km/h\n' +
      'Fuel ≈' + fmt(q.fuelNeedKg) + '/' +
      fmt(q.fuelAvailKg) + ' kg\n' +
      'Δv ' + fmt(q.needDvMps) + '/' + fmt(q.dvAvailMps) +
      ' m/s\n' +
      'Realisable ' + (q.realisable ? '✓ Yes' : '✕ No') +
      ' — ' + shortReason;
  }
  function publishLunarOrbits() {
    var parsed = parseLunarOrbits(val('lcLunarOrbits') || '1',
      num('lcLunarOrbitsCustom', 3));
    root.__universeLunarOrbitsBeforeReturn = parsed.count;
    root.__universeLunarOrbitsCustom =
      num('lcLunarOrbitsCustom', 3);
    root.__universeLunarOrbitsChoice = parsed;
    root.__universeGuidanceMode =
      val('lcGuidance') || 'autopilot';
    return parsed;
  }

  /*242 laneF owner add: design/build your spacecraft in the
   * walkthrough. Auto-prefill per destination (proven design,
   * then every field editable), every edit recomputes live
   * physics, plain warn-and-allow reasons (never blocked),
   * tiny-i per readout row, and the 2D map prices ANY
   * mission with the designed craft. Stack masses are the
   * falcon model values (universe-falcon.js VEHICLE: core
   * dry 25,600 + propellant 395,700 kg; stage 2 dry 3,900 +
   * propellant 92,670 kg; Merlin sea-level thrust from the
   * spine). Entry heat is guidance pricing
   * (UniversePhysics.entryHeatPrice) with the same numbers
   * as fallback when guidance is not loaded. */
  var DESIGNER_DEFAULTS = {
    earth: { vehicle: 'falcon9', spacecraft: 'crew-dragon',
      capsuleKg: 12519, kitKg: 0, reserveT: 15, shield: 'leo',
      targetAltKm: 200, targetIncDeg: 28.6084,
      label: 'Proven Earth design: Falcon 9, onboard fuel only, LEO shield, Reserve 15 t' },
    moon: { vehicle: 'falcon-heavy', spacecraft: 'crew-dragon',
      capsuleKg: 12519, kitKg: 1683, reserveT: 18, shield: 'lunar',
      targetAltKm: 200, targetIncDeg: 28.6084,
      label: 'Proven Moon design: Falcon Heavy upper-stage TLI, kit 1,683 kg, Reserve 18 t/core, lunar shield (cores expended)' },
    mars: { vehicle: 'falcon-heavy', spacecraft: 'crew-dragon',
      capsuleKg: 12519, kitKg: 1683, reserveT: 18, shield: 'lunar',
      targetAltKm: 200, targetIncDeg: 28.6084,
      label: 'Mars round trip · Falcon Heavy, 1,683 kg kit, lunar shield. Requires a separate experimental 240 t stage in Earth orbit. The computer checks fuel and dates at insertion.' },
    manual: { vehicle: 'falcon9', spacecraft: 'crew-dragon',
      capsuleKg: 12519, kitKg: 0, reserveT: 15, shield: 'leo',
      targetAltKm: 200, targetIncDeg: 28.6084,
      label: 'Manual design: Falcon 9 Earth-orbit ship, you fly arrival by hand' }
  };
  function designerDefaults(dest, vehicle) {
    var base;
    if (Object.prototype.hasOwnProperty.call(DESIGNER_DEFAULTS, dest))
      base = Object.assign({ destination: dest },
        DESIGNER_DEFAULTS[dest]);
    else
      base = { destination: dest || 'earth', vehicle: 'falcon-heavy',
        spacecraft: 'crew-dragon', capsuleKg: 12519, kitKg: 24938,
        reserveT: 30, shield: 'lunar', targetAltKm: 200,
        targetIncDeg: 28.6084,
        label: 'Unproven destination: Heavy + heavy kit prefilled, Earth escape priced only — capture there is not proven' };
    /* root293 ordering bug: vehicle/spacecraft are Step 1, destination
     * is Step 2, but the destination prefill overwrote the Step-1
     * vehicle — pick Falcon Heavy, then Earth, and the rocket silently
     * became Falcon 9 at Reserve 15 (root287/289 "Heavy Earth" parking
     * flights were Falcon 9s; the first true Heavy Earth flight,
     * root292, then missed insertion). A destination prefill must
     * adapt to the vehicle already chosen, never replace it: the
     * reserve default is keyed by destination AND vehicle. Heavy
     * Earth proven design is Reserve 40 t/core (headless: SECO
     * 178 x 201 km, all three cores land; at 15 t/core the centre is
     * expended and both side boosters crash). The explicit
     * "Prefill proven design" button still resets the vehicle. */
    if ((vehicle === 'falcon9' || vehicle === 'falcon-heavy') &&
        vehicle !== base.vehicle) {
      var heavy = vehicle === 'falcon-heavy';
      base.vehicle = vehicle;
      base.reserveT = heavy
        ? (dest === 'earth' || dest === 'manual' ? 40
          : dest === 'moon' ? 18 : dest === 'mars' ? 0 : 30)
        : 15;
      base.label = (dest === 'earth' || dest === 'manual') && heavy
        ? 'Proven Heavy Earth design: Falcon Heavy, onboard fuel only, LEO shield, Reserve 40 t/core — all three cores recover'
        : 'Your Step-1 vehicle kept: ' +
          (heavy ? 'Falcon Heavy' : 'Falcon 9') + ' to ' +
          destinationFor(dest).name + ', Reserve ' + base.reserveT +
          (heavy ? ' t/core' : ' t') +
          ' prefilled — warnings price whether this design is proven';
    }
    return base;
  }
  var STACK = { coreDryKg: 25600, corePropKg: 395700,
    stage2DryKg: 3900, stage2PropKg: 92670 };
  /* root298 Mars price: date-aware, capture-only, return extra.
   * The static ~5,350 m/s was the closing Dec 2026 window; the
   * root297 probe (production planMarsTransfer) priced
   * 2026-12-29 at 9,450 m/s ideal capture-only and the next
   * window (escape ~2028-11-24) at 4,529. When Astronomy +
   * UniversePhysics are loaded (browser), price the actual
   * epoch with planMarsTransfer, cached per UTC day + mass
   * bucket (one ~0.1-0.3 s Lambert search, not per render).
   * Headless/no-ephemeris: nearest dated anchor, labelled dated.
   * Return delta-v is NEVER in this price: headless return
   * fixtures owed 2,335-3,691 m/s flown after capture, extra. */
  var MARS_PRICE_ANCHORS298 = [
    { epochMs: Date.UTC(2026, 10, 1), dvMps: 5543 },
    { epochMs: Date.UTC(2026, 11, 29), dvMps: 9450 },
    { epochMs: Date.UTC(2028, 5, 1), dvMps: 4529 },
    { epochMs: Date.UTC(2035, 3, 1), dvMps: 4411 }];
  var _marsPriceCache298 = null;
  /* '29 Dec 2026' — ISO dates split into stray numbers in the
   * tiny-i evidence validator; month-name dates validate. */
  function marsDate298(ms) {
    var d = new Date(ms), mon = ['Jan','Feb','Mar','Apr','May',
      'Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()];
    return d.getUTCDate() + ' ' + mon + ' ' + d.getUTCFullYear();
  }
  function marsPrice298(epochMs, dryKg, fuelKg) {
    var epoch = isFinite(epochMs) ? epochMs : Date.now();
    var dry = isFinite(dryKg) && dryKg > 0 ? dryKg : 10487;
    var fuel = isFinite(fuelKg) && fuelKg > 0 ? fuelKg : 54144;
    var key = Math.floor(epoch / 86400000) + '|' +
      Math.round(dry / 500) + '|' + Math.round(fuel / 5000);
    if (_marsPriceCache298 && _marsPriceCache298.key === key)
      return _marsPriceCache298.price;
    var price = null;
    try {
      var A = root.Astronomy, P = root.UniversePhysics;
      if (A && A.HelioVector && P && P.planMarsTransfer && P.start) {
        var AU = 149597870700, EPS = 23.439281 * Math.PI / 180;
        var CE = Math.cos(EPS), SE = Math.sin(EPS);
        var conv = function (v) {
          var ye = v.y * CE + v.z * SE, ze = -v.y * SE + v.z * CE;
          return [v.x * AU, ze * AU, -ye * AU]; };
        var pos = function (n, ms) {
          return conv(A.HelioVector(n, new Date(ms))); };
        var vel = function (n, ms) {
          var a = pos(n, ms + 500), b = pos(n, ms - 500);
          return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
        var earth = { id: 'earth', p: pos('Earth', epoch),
          v: vel('Earth', epoch) };
        var mars = { id: 'mars', p: pos('Mars', epoch),
          v: vel('Mars', epoch) };
        var dummy = P.start(earth.p, earth.v);
        dummy.propulsion = { dryKg: dry, fuelKg: fuel, ispS: 300,
          thrustN: 1600, usedDeltaVMps: 0 };
        var plan = P.planMarsTransfer(dummy, earth, mars);
        if (plan && isFinite(plan.totalDvMps)) price = {
          dvNeededMps: Math.round(plan.totalDvMps),
          departureDvMps: Math.round(plan.departureDvMps),
          captureDvMps: Math.round(plan.captureDvMps),
          escapeMs: epoch + plan.escapeAt * 1000,
          tofDays: plan.tofDays, source: 'live-planMarsTransfer' };
      }
    } catch (e) { price = null; }
    if (!price) {
      var best = MARS_PRICE_ANCHORS298[0];
      for (var i = 0; i < MARS_PRICE_ANCHORS298.length; i++)
        if (Math.abs(MARS_PRICE_ANCHORS298[i].epochMs - epoch) <
            Math.abs(best.epochMs - epoch))
          best = MARS_PRICE_ANCHORS298[i];
      price = { dvNeededMps: best.dvMps, departureDvMps: null,
        captureDvMps: null, escapeMs: null, tofDays: null,
        source: 'dated-anchor', anchorEpochMs: best.epochMs };
    }
    price.epochMs = epoch;
    price.captureOnly = true;
    price.returnDvIncluded = false;
    price.returnDvRangeMps = [2335, 3691];
    price.label = 'Mars capture-only price ~' +
      fmt(price.dvNeededMps) + ' m/s ideal' +
      (price.source === 'live-planMarsTransfer'
        ? ' for a ' + marsDate298(epoch) +
          ' epoch (departure ' + fmt(price.departureDvMps) +
          ' + capture ' + fmt(price.captureDvMps) +
          ', escape ~' + marsDate298(price.escapeMs) +
          ', ' + fmt(price.tofDays) + ' d cruise)'
        : ' (dated anchor ' + marsDate298(price.anchorEpochMs) +
          '; the old static ~5,350 m/s was the closing Dec 2026 ' +
          'window — probe 29 Dec 2026 priced ~9,450 m/s, next ' +
          'window escape ~24 Nov 2028 ~4,529 m/s)') +
      ' — return Δv is NOT in this price (extra ~2,335–3,691 ' +
      'm/s flown in headless return fixtures)';
    _marsPriceCache298 = { key: key, price: price };
    return price;
  }
  function designerPlan(p) {
    p = p || {};
    var dest = p.dest || 'earth';
    var crew = !p.spacecraft || p.spacecraft === 'crew-dragon';
    var heavy = p.vehicle === 'falcon-heavy';
    var cores = heavy ? 3 : 1;
    var tli = dest === 'moon' && crew && heavy &&
      isFinite(p.kit) && p.kit <= 5000;
    var flown = isFinite(p.flown) ? p.flown : NaN;
    var liftoffKg = cores * (STACK.coreDryKg + STACK.corePropKg) +
      STACK.stage2DryKg + STACK.stage2PropKg + flown;
    var thrustN = cores * 9 * C.merlinSeaLevelN;
    var tw = isFinite(liftoffKg) && liftoffKg > 0
      ? thrustN / (liftoffKg * C.g0Mps2) : NaN;
    /* Ship delta-v needed for the whole mission (not departure
     * alone): Earth deorbit ~100; Moon TLI post-TLI capture
     * 552 + TEI 327 + correction 8 = 887 (+15 per extra lunar
     * orbit, laneE allowance); Moon Dragon-alone capture
     * bound 4,100 + return 335; Mars capture-only total is
     * date-aware (marsPrice298, return delta-v NOT included);
     * other bodies Earth-escape lower bound only. */
    var orbits = dest === 'moon'
      ? parseLunarOrbits(p.lunarOrbitsChoice || '1',
          p.lunarOrbitsCustom).count : 1;
    var marsPrice = p.marsStage ? {label:'Orbital stage priced at insertion',dvNeededMps:null} : dest === 'mars'
      ? marsPrice298(p.epochMs, p.dry, p.fuel) : null;
    var dvNeeded = dest === 'earth' ? 100
      : dest === 'manual' ? 0
      : dest === 'moon' ? (tli ? 887 + 15 * (orbits - 1) : 4435)
      : dest === 'mars' ? marsPrice.dvNeededMps
      : (isFinite(p.req) && p.req > 0 ? p.req : null);
    var dvStage = tli ? 2943 : 0;
    var dvAvail = isFinite(p.dv) ? p.dv : NaN;
    var dvMargin = dvNeeded == null || !isFinite(dvAvail)
      ? null : dvAvail - dvNeeded;
    var isp = p.craft && isFinite(p.craft.ispS) ? p.craft.ispS : 300;
    var fuelNeededKg = dvNeeded == null || !isFinite(p.dry)
      ? null : p.dry * (Math.exp(dvNeeded / (isp * C.g0Mps2)) - 1);
    var fuelMarginKg = fuelNeededKg == null || !isFinite(p.fuel)
      ? null : p.fuel - fuelNeededKg;
    var shieldId = p.shield && typeof p.shield === 'object'
      ? p.shield.id : p.shield;
    var heat = null;
    if (root.UniversePhysics && root.UniversePhysics.entryHeatPrice)
      heat = root.UniversePhysics.entryHeatPrice(dest, shieldId);
    if (!heat) {
      var capMJ = p.shield && isFinite(p.shield.capacityJm2)
        ? p.shield.capacityJm2 / 1e6
        : (shieldId === 'lunar' ? 790 : 300);
      var loadMJ = dest === 'moon' ? 420
        : dest === 'earth' || dest === 'manual' ? 200 : null;
      heat = { loadMJm2: loadMJ, capacityMJm2: capMJ,
        usedFrac: loadMJ == null ? null : loadMJ / capMJ,
        marginMJm2: loadMJ == null ? null : capMJ - loadMJ,
        survives: loadMJ == null ? null : loadMJ <= capMJ,
        entrySpeedKms: dest === 'moon' ? 11.0
          : dest === 'earth' || dest === 'manual' ? 7.8 : null };
    }
    var hard = [], soft = [];
    if (!isFinite(flown) || !isFinite(dvAvail) || !isFinite(tw))
      hard.push('mass/Δv could not be priced — check the entries');
    if (isFinite(tw) && tw <= 1)
      hard.push('thrust/weight ' + tw.toFixed(2) +
        ' — the rocket cannot lift its own weight off the pad');
    else if (isFinite(tw) && tw < 1.15)
      soft.push('thrust/weight only ' + tw.toFixed(2) +
        ' — slow climb, gravity losses eat the budget');
    if (!heavy && isFinite(flown) && flown > 20000)
      hard.push('Falcon 9 cannot lift ' + fmt(flown) +
        ' kg to orbit — pick Falcon Heavy or declare less');
    if (heavy && isFinite(flown) && flown > 42030)
      hard.push(fmt(flown) + ' kg flown is beyond Falcon Heavy ' +
        'parking-orbit lift in this model (42,030 kg cannot reach it)');
    else if (heavy && isFinite(flown) && flown > 38030)
      hard.push(fmt(flown) + ' kg flown is beyond the heaviest ' +
        'proven recoverable ship (38,030 kg)');
    if ((dest === 'moon' || dest === 'mars') && !heavy)
      hard.push('Falcon 9 cannot fly this ' +
        destinationFor(dest).name + ' ship — Falcon Heavy is the ' +
        'only vehicle that approaches it');
    if (dvMargin != null && dvMargin < 0)
      hard.push('Δv short ' + fmt(-dvMargin) + ' m/s: ship ' +
        fmt(dvAvail) + ' / needed ' + fmt(dvNeeded) + ' m/s' +
        (tli ? ' after stage-2 TLI' : '') +
        (dest === 'mars'
          ? ' capture-only (' + marsPrice.label + ')'
          : '') +
        ' — add kit fuel or lighten the capsule');
    else if (dvMargin != null && dvNeeded > 0 &&
        dvMargin < Math.max(50, dvNeeded * 0.05))
      soft.push(dest === 'mars'
        ? 'Δv margin thin: +' + fmt(dvMargin) +
          ' m/s against the capture-only price — return Δv ' +
          'is not in that price and no liftable Mars design ' +
          'is proven (' + marsPrice.label + ')'
        : 'Δv margin thin: +' + fmt(dvMargin) +
          ' m/s — fly the proven setting exactly');
    if (heat.survives === false)
      hard.push('heat shield too thin: entry ~' + fmt(heat.loadMJm2) +
        ' MJ/m² vs shield ' + fmt(heat.capacityMJm2) +
        ' MJ/m² — fit the lunar shield or it breaks up');
    else if (heat.survives == null && dest !== 'manual')
      soft.push('Earth-return entry heat is not priced for ' +
        destinationFor(dest).name + ' — shield survival unproven');
    if (p.belowDryFloor)
      hard.push('capsule below its dry floor — priced at the floor, ' +
        'the design as typed cannot exist');
    if (tli && isFinite(p.reserveT) && p.reserveT !== 18)
      hard.push('Reserve ' + fmt(p.reserveT) + ' t/core is off the ' +
        'proven TLI preset (18) — stage-2 residual changes');
    if (heavy && isFinite(flown) && flown > 27000 && !tli &&
        isFinite(p.reserveT) && p.reserveT > 32)
      hard.push('Reserve ' + fmt(p.reserveT) + ' t/core misses ' +
        'stable parking orbit at this mass — proven 30');
    else if (heavy && isFinite(flown) && flown > 27000 && !tli &&
        p.reserveT === 32)
      soft.push('Reserve 32 t/core is borderline at this mass — proven 30');
    if (dest === 'moon' && p.lunarOrbitKm > 0)
      hard.push(tli
        ? 'circular lunar orbit is infeasible on this fuel — ' +
          'guidance captures the best ellipse instead (preset ' +
          'circ-50 measured peri ≈296 km / apo ≈17,752 km, ' +
          'splash ≈day 18.3, TEI margin kept), not a true circle; ' +
          'elliptical capture is the proven trip'
        : 'circular lunar orbit needs ~61,000 kg declared on the ' +
          'Dragon-alone architecture — beyond Heavy lift; ' +
          'elliptical capture is the proven trip');
    if (p.marsStage && p.shield?.id !== 'lunar') hard.push('Use the lunar shield for high-speed Earth entry');
    if (p.marsStage) soft.push('Experimental orbital stage · round trip depends on the departure date and flown parking orbit');
    else if (dest === 'mars')
      hard.push('Mars capture/return is not proven at a liftable ' +
        'design in this model — Δv is priced capture-only ' +
        '(return Δv not included), the flight is not');
    if (dest !== 'earth' && dest !== 'manual' && dest !== 'moon' &&
        dest !== 'mars')
      hard.push('capture at ' +
        destinationFor(dest).name.replace(/ orbit$/, '') +
        ' is not proven or priced — Earth escape only');
    if (!crew && (dest === 'moon' || dest === 'mars'))
      hard.push('proven ' + destinationFor(dest).name +
        ' settings are Crew Dragon settings — this spacecraft ' +
        'has no proven flight here');
    if (p.guidance === 'manual' &&
        (dest === 'moon' || dest === 'mars'))
      soft.push('manual guidance — every proven flight is autopilot; ' +
        'you fly departure, capture and return by hand');
    if (p.capacityWarning && p.kitTankDryKg > 0)
      soft.push(p.capacityWarning);
    /* root296: high reserve is the mirror trap of low reserve.
     * Headless product-path sweep (Heavy Earth, 12,519 kg flown,
     * targeted droneship radius 8 m, dt 0.1): sampled reserves
     * 40/42/44/45/46/47 landed all cores, but 12 of the 13 integer reserves 48-60
     * lost at least one core (49 alone landed all three) —
     * centre missed the droneship at 48/50/52/
     * 54-60 (10.4-100.8 m, soft touchdown, propellant aboard)
     * and a side core crashed at 48/51/53/56. Warn-and-allow:
     * soft warning only, launch never blocked, physics decides.
     * Earth/manual only — Moon/Mars/other keep their own
     * reserve warnings, never this one. */
    var reserveRecoveryWarn = (dest === 'earth' ||
      dest === 'manual') && heavy && isFinite(p.reserveT) &&
      p.reserveT >= 48;
    if (reserveRecoveryWarn)
      soft.push('Reserve ' + fmt(p.reserveT) + ' t/core: core ' +
        'recovery likely fails — measured Heavy Earth sweep at ' +
        '12,519 kg flown lost at least one core at 12 of 13 ' +
        'reserves 48-60 t/core (centre booster usually misses the ' +
        'droneship, soft touchdown with propellant aboard; a ' +
        'side core crashes at some settings); proven Heavy ' +
        'Earth reserve is 40 t/core (all cores land)');
    else if (dest === 'earth' && heavy && isFinite(p.reserveT) &&
        p.reserveT < 32)
      soft.push('Reserve ' + fmt(p.reserveT) + ' t/core: orbit ' +
        'inserts, but the cores cannot all recover — below ~32 ' +
        't/core side boosters crash and the centre is expended ' +
        'below its recovery minimum; proven Heavy Earth reserve ' +
        'is 40 t/core (all cores land)');
    else if (dest === 'earth' && heavy)
      soft.push('Falcon Heavy for Earth orbit is more rocket than ' +
        'the trip needs — at Reserve 40 t/core all three cores ' +
        'recover from a 178 x 201 km parking orbit');
    var realisable = hard.length === 0;
    return { destination: dest, vehicle: p.vehicle,
      spacecraft: p.spacecraft, tli: tli, cores: cores,
      flownKg: flown, dryKg: p.dry, fuelKg: p.fuel,
      kitKg: p.kit, onboardKg: p.onboard, capsuleKg: p.capsule,
      liftoffKg: liftoffKg, thrustN: thrustN, tw: tw,
      dvAvailMps: dvAvail, dvNeededMps: dvNeeded,
      dvNeededScope: p.marsStage ? 'orbital stage priced at insertion' : dest === 'mars'
        ? 'capture-only (return Δv not included)' : 'mission',
      marsPrice: marsPrice,
      dvStageMps: dvStage, dvMarginMps: dvMargin,
      dvDepartureMps: isFinite(p.req) && p.req > 0 ? p.req
        : dest === 'moon' ? 3132 : dest === 'mars' ? 3226 : null,
      fuelNeededKg: fuelNeededKg, fuelMarginKg: fuelMarginKg,
      heat: heat, shieldId: shieldId, reserveT: p.reserveT,
      targetAltKm: p.targetAltKm, orbits: orbits,
      liftOk: !(hard.some(function (s) {
        return /cannot lift|beyond Falcon Heavy|own weight/.test(s); })),
      realisable: realisable, hard: hard, soft: soft,
      warnings: hard.concat(soft),
      reserveRecoveryWarn: reserveRecoveryWarn,
      /* root296: designer panel shows only this reason row, so
       * the high-reserve recovery warning must ride in it, not
       * sit unseen in soft[] (the <32 warning's old trap). */
      reason: realisable
        ? (tli ? 'upper-stage TLI budget covers capture + stay + return'
          : reserveRecoveryWarn
            ? 'Earth-orbit design, but ⚠ core recovery likely ' +
              'fails at Reserve ' + fmt(p.reserveT) + ' t/core ' +
              '(measured 48-60 t/core lost at least one core at ' +
              '12 of 13 settings) — proven Heavy Earth reserve is ' +
              '40; warn-and-allow, physics decides'
          : dest === 'earth' ? 'proven Earth-orbit design'
          : dest === 'manual' ? 'Earth-orbit ship, arrival by hand'
          : 'Δv, lift and shield all price clean')
        : hard[0] };
  }
  function designerRows(q) {
    var heatTxt = q.heat.loadMJm2 == null
      ? 'Entry heat unpriced for this return · shield ' +
        fmt(q.heat.capacityMJm2) + ' MJ/m²'
      : 'Entry heat ~' + fmt(q.heat.loadMJm2) + ' / shield ' +
        fmt(q.heat.capacityMJm2) + ' MJ/m² (' +
        Math.round(q.heat.usedFrac * 100) + '% used) ' +
        (q.heat.survives ? '✓' : '✕ too thin');
    return [
      'Realisable ' + (q.realisable ? '✓ Yes' : '✕ No') + ' — ' +
        q.reason + (q.realisable ? '' :
        ' · warn-and-allow: launch is never blocked, physics decides'),
      'Mass: flown ' + fmt(q.flownKg) + ' kg (dry ' + fmt(q.dryKg) +
        ' + fuel ' + fmt(q.fuelKg) + ') · liftoff ' +
        fmt(q.liftoffKg) + ' kg · thrust/weight ' +
        (isFinite(q.tw) ? q.tw.toFixed(2) : '—'),
      'Δv: ship ' + fmt(q.dvAvailMps) +
        (q.dvStageMps ? ' + stage 2 ' + fmt(q.dvStageMps) : '') +
        ' / needed ' + fmt(q.dvNeededMps) + ' m/s · margin ' +
        (q.dvMarginMps == null ? '—'
          : (q.dvMarginMps >= 0 ? '+' : '') + fmt(q.dvMarginMps)) +
        (q.dvNeededScope && q.dvNeededScope !== 'mission'
          ? ' (' + q.dvNeededScope + ')' : '') +
        ' · fuel margin ' +
        (q.fuelMarginKg == null ? '—'
          : (q.fuelMarginKg >= 0 ? '+' : '') +
            fmt(q.fuelMarginKg) + ' kg'),
      heatTxt + ' · Reserve ' + fmt(q.reserveT) + ' t/core'
    ];
  }

  /*163*/
  function evidenceLiveValues() {
    var p = fuelPlan(), vals = [];
    var add = function (v, u) { if (isFinite(v)) vals.push({ value: v, unit: u || null, tol: Math.abs(v) * 0.001 + 0.6 }); };
    add(p.fuel, 'kg'); add(p.onboard, 'kg'); add(p.kit, 'kg');
    add(p.dry, 'kg'); add(p.flown, 'kg'); add(p.capsule, 'kg');
    add(p.capsuleInput, 'kg'); add(p.dv, 'm/s'); add(p.req, 'm/s');
    add(p.reqKg, 'kg'); add(p.reserveT, 't/core');
    add(p.targetAltKm, 'km'); add(p.lunarOrbitKm, 'km');
    add(p.targetIncDeg, 'deg'); add(p.craft.thrustN, 'N');
    add(p.craft.thrustN / 1000, 'kN'); add(p.craft.ispS, 's');
    add(p.craft.dryFloorKg, 'kg'); add(p.dryFloorKg, 'kg');
    add(p.capsuleFloorKg, 'kg'); add(p.capacityKg, 'kg');
    add(p.capacityExceededKg, 'kg'); add(p.kitTankDryKg, 'kg');
    add(orbitSpeed(p.targetAltKm), 'm/s'); add(orbitSpeed(200), 'm/s');
    add(6371 + p.targetAltKm, 'km');
    add(2 * Math.PI * (6371 + p.targetAltKm) / (orbitSpeed(p.targetAltKm) / 1000) / 60, 'min');
    var mdot = p.craft.thrustN / (p.craft.ispS * C.g0Mps2);
    add(mdot, 'kg/s');
    if (p.fuel > 0 && isFinite(mdot) && mdot > 0) {
      add(p.fuel / mdot, 's'); add(p.craft.thrustN / p.flown, 'm/s2');
    }
    add(num('lcThrottle', 100), '%'); add(num('lcPitch', 0), 'deg');
    add(parseFloat(val('lcWind')), 'm/s');
    if (p.shield) { add(p.shield.ablativeKg, 'kg'); add(p.shield.extraDryKg, 'kg'); }
    add(2 * orbitSpeed(p.targetAltKm) *
      Math.sin(Math.max(0, 28.6084 - p.targetIncDeg) * Math.PI / 360), 'm/s');
    /*242 laneE tiny-i live numbers for the orbit-count card */
    var _lo = lunarOrbitChoicePlan(p);
    add(_lo.count); add(1); add(3); add(6); add(30);
    add(LUNAR_ORBIT_MAINT_MPS, 'm/s'); add(_lo.maintDvMps, 'm/s');
    add(_lo.periodH); add(_lo.stayH); add(_lo.distKm, 'km');
    add(_lo.totalDistKm, 'km'); add(_lo.periAltKm, 'km');
    add(_lo.apoAltKm, 'km'); add(_lo.periSpeedKmh);
    add(_lo.apoSpeedKmh); add(_lo.fuelNeedKg, 'kg');
    add(_lo.fuelAvailKg, 'kg'); add(_lo.needDvMps, 'm/s');
    add(_lo.dvAvailMps, 'm/s'); add(MOON_RADIUS_M / 1000, 'km');
    /*242 laneF designer tiny-i live numbers*/
    var _dq = designerPlan(p);
    add(_dq.liftoffKg, 'kg'); add(_dq.thrustN, 'N');
    add(_dq.thrustN / 1000, 'kN'); add(_dq.tw);
    add(_dq.dvNeededMps, 'm/s'); add(_dq.dvStageMps, 'm/s');
    add(_dq.dvMarginMps, 'm/s'); add(_dq.fuelNeededKg, 'kg');
    add(_dq.fuelMarginKg, 'kg'); add(_dq.heat.loadMJm2);
    add(_dq.heat.capacityMJm2); add(_dq.heat.marginMJm2);
    add(_dq.heat.entrySpeedKms);
    if (_dq.heat.usedFrac != null) add(_dq.heat.usedFrac * 100, '%');
    add(887, 'm/s'); add(4435, 'm/s'); add(5350, 'm/s');
    add(9450, 'm/s'); add(4529, 'm/s'); add(5543, 'm/s');
    add(2335, 'm/s'); add(3691, 'm/s');
    var _mp298 = marsPrice298(p.epochMs, p.dry, p.fuel);
    add(_mp298.dvNeededMps, 'm/s');
    add(_mp298.departureDvMps, 'm/s');
    add(_mp298.captureDvMps, 'm/s'); add(_mp298.tofDays, 'd');
    /* date parts in the Mars price label (29 Dec 2026 probe,
     * 24 Nov 2028 next window, live epoch/escape dates) */
    add(2026); add(2028); add(29); add(24);
    [_mp298.epochMs, _mp298.escapeMs, _mp298.anchorEpochMs]
      .forEach(function (ms) { if (isFinite(ms)) {
        var d = new Date(ms);
        add(d.getUTCDate()); add(d.getUTCFullYear()); } });
    add(2943, 'm/s'); add(3132, 'm/s'); add(3226, 'm/s');
    add(100, 'm/s'); add(200); add(420); add(300); add(790);
    add(1683, 'kg'); add(51582, 'kg'); add(12519, 'kg');
    /* root305 circ-50 degraded-capture card numbers
     * (root304-50km REPORT/REPORT2 preset measurement) */
    add(1675, 'm/s'); add(2490, 'm/s'); add(1000, 'm/s');
    add(296, 'km'); add(17752, 'km'); add(183, 'km');
    add(10.8, 'km'); add(18.3); add(61000, 'kg'); add(50, 'km');
    return vals;
  }
  /* Validated science text: taught != spine/claims never shows. */
  function validatedScience(id) {
    var text = INFO[id][1]();
    if (!EV) return text;
    var r = EV.validateCopy(INFO[id][0] + ' ' + text,
      { liveValues: evidenceLiveValues() });
    return r.ok ? text
      : 'Unknown — failed validation, no number shown.';
  }
  function evidenceMeta(id) {
    var it = EV && EV.itemById(id);
    if (!it) return '';
    return (it.formula ? it.formula + ' · ' : '') +
      'Assumes: ' + it.assumptions + ' Limits: ' + it.limits +
      ' · ' + it.claimKind;
  }

  /* Teaching copy: first line child-simple, then the real science
   * with live numbers. Assumptions stated where the model assumes. */
  var INFO = {
    lcVehicle: ['Pick your rocket. One booster, or three strapped together for heavy trips.',
      function () { return val('lcVehicle') === 'falcon-heavy'
        ? 'Falcon Heavy = 3 Falcon 9 cores, 27 Merlin engines. The two side boosters land back at LZ-1/LZ-2, the centre core on a droneship. Current Moon preset: upper-stage TLI — kit 1,683 kg (4,245 kg total fuel, 14,732 kg flown) at Reserve 18 t/core, stage 2 retained through parking and burns ~2,943 m/s for the Moon, cores expended at that reserve (headless capture/return; browser/device unproven). A heavy kit instead selects Dragon-alone (27,500 kg total + lunar shield at Reserve 30 t/core, all cores land) — warned short of capture. It is the only vehicle here that even approaches a Mars declaration.'
        : 'Falcon 9 = 1 core, 9 Merlin engines, booster lands back for reuse. Enough for Earth orbit; a Moon- or Mars-orbit ship with honest fuel is too heavy for it in this model (the 36,500 kg flown Crew Dragon Moon ship never reaches orbit on Falcon 9) — physics will show you.'; }],
    lcSpacecraft: ['Pick your spacecraft from the dropdown.',
      function () { var p = fuelPlan(); var mdot = p.craft.thrustN / (p.craft.ispS * C.g0Mps2);
        /* Tranche C: mdot/flown NaN or 0 printed NaN/Infinity via
         * raw toFixed (fmt guards elsewhere, toFixed does not). */
        var burn = p.fuel > 0 && isFinite(mdot) && mdot > 0 && isFinite(p.flown) && p.flown > 0 ? ' Burning all ' + fmt(p.fuel) + ' kg of fuel aboard at full thrust: mass flow ṁ = F/(Isp·g₀) = ' + mdot.toFixed(3) + ' kg/s, so burn time t = (m₀−m_f)/ṁ = ' + fmt(p.fuel / mdot) + ' s (the ship gets lighter as it burns, so Δv/a with the starting acceleration would overstate it). Starting acceleration a = F/m = ' + (p.craft.thrustN / p.flown).toFixed(3) + ' m/s².' : p.fuel > 0 ? ' No priced burn time to compute yet (thrust or flown mass missing).' : ' No fuel aboard yet, so no burn time to compute.';
        return p.craft.name + ': ' + p.craft.engine + ', thrust ' + fmt(p.craft.thrustN) + ' N, Isp ' + p.craft.ispS + ' s, dry floor ' + fmt(p.craft.dryFloorKg) + ' kg.' + burn + ' ' + (p.craft.note || '') + ' Fuel aboard gives ' + fmt(p.dv) + ' m/s by the rocket equation.' + (p.spacecraft !== 'crew-dragon' ? ' The proven Moon declarations in these cards are Crew Dragon settings — they do not transfer to this spacecraft, and no flight with it is proven yet.' : ''); }],
    lcFollowCore: ['Which booster you ride with and steer by hand.',
      function () { return 'Manual guidance flies the selected core; the other cores stay on guidance and land themselves. Each landing is its own physics body — never a copy-paste.'; }],
    lcGuidance: ['Autopilot flies the maths for you. Manual puts the stick in your hand.',
      function () { return 'Autopilot computes the gravity turn and burns live from the physics state. Manual: your throttle and pitch, real consequences — the sim warns, never refuses, and a crash is a possible honest outcome.'; }],
    lcThrottle: ['How hard the engines push, like a gas pedal.',
      function () { return 'Thrust = throttle × max thrust. Real Falcon throttles down near Max-Q (peak air pressure, q = ½ρv²) so the rocket is not crushed by its own speed. Now: ' + fmt(num('lcThrottle', 100)) + '%.'; }],
    lcPitch: ['How much the rocket leans over as it climbs.',
      function () { var a = num('lcTargetAlt', 200); return 'A rocket goes up first, then leans sideways — orbit is falling around Earth faster than the ground curves away. At your ' + fmt(a) + ' km target you need about ' + fmt(orbitSpeed(a)) + ' m/s sideways (v = √(μ/r); at the proven 200 km parking orbit, ' + fmt(orbitSpeed(200)) + ' m/s). Now: ' + fmt(num('lcPitch', 0)) + '° from vertical.'; }],
    lcMissionDestination: ['Where are we going after Earth orbit?',
      function () { var p = fuelPlan(); return 'Earth orbit: parking orbit is the destination, no departure burn. Manual: you fly arrival yourself, guidance will not capture. Every other trip starts in Earth parking orbit. Leaving needs extra speed (Δv): Moon departure ≥ ' + fmt(3132) + ' m/s, Mars escape ≥ ' + fmt(3226) + ' m/s from 200 km — lower bounds, capture costs more. Moon ORBIT (not just departure) needs ≥4,100 m/s flown-effective in the current headless model just to complete elliptical capture (return extra): the owner preset (27,500 kg total fuel, lunar shield) ran dry ≥313 m/s short of capture, so capture is unaffordable at that setting — no fake capture, physics decides. Closing options are upper-stage TLI or a plane-window wait plus a lighter capsule. Your fuel aboard gives ' + fmt(p.dv) + ' m/s. Mars ORBIT (not just departure) is date-priced capture-only: ' + marsPrice298(p.epochMs, p.dry, p.fuel).label + '. Flown low-thrust losses add ~700-1,500 m/s on top of the ideal price, beyond Falcon Heavy lift in this model even expendable (~50,000 kg flown maximum; all cores crash). Headless attempt at 45,500 kg declared exhausted its fuel in the departure campaign and missed Mars by ~103M km — warn-and-allow, physics decides. Dragon life support, radiation and power for a ~7-month cruise are not modelled. Those Moon/Mars declarations are Crew Dragon numbers. ' + (p.dest && p.dest !== 'earth' && p.dest !== 'manual' && p.dest !== 'moon' && p.dest !== 'mars' ? destinationFor(p.dest).note : ''); }],
    lcDragonFuel: ['This is how much fuel you promise the ship before launch.',
      function () { var p = fuelPlan(); var tli = p.dest === 'moon' && p.spacecraft === 'crew-dragon' && p.vehicle === 'falcon-heavy' && p.kit <= 5000; return 'Rocket equation: Δv = Isp·g₀·ln(m₀/m_f). Your spacecraft: ' + p.craft.name + ', Isp ' + p.craft.ispS + ' s, ' + p.craft.engine + ' (' + (isFinite(p.craft.thrustN) ? p.craft.thrustN / 1000 : '—') + ' kN). ' + (p.onboard ? fmt(p.onboard) + ' kg onboard + ' + fmt(p.kit) + ' kg kit = ' + fmt(p.fuel) + ' kg total fuel' : fmt(p.fuel) + ' kg fuel') + ' on a ' + fmt(p.dry) + ' kg dry ship → Δv ' + fmt(p.dv) + ' m/s, flown mass ' + fmt(p.flown) + ' kg the Falcon must lift.' + (tli ? ' Upper-stage TLI: stage 2 provides the ~2,943 m/s departure burn; this Dragon Δv is the post-TLI capture/return budget only (preset kit 1,683 kg, Reserve 18 t/core).' : p.req > 0 ? ' ' + destinationFor(p.dest).name + ' departure alone needs ≥ ' + fmt(p.req) + ' m/s from the proven 200 km parking orbit' + (p.targetAltKm !== 200 ? ' (priced at 200 km, not your ' + fmt(p.targetAltKm) + ' km target)' : '') + ' (declare ≥ ' + fmt(p.reqKg) + ' kg just to leave — that minimum does NOT capture' + (p.dest === 'moon' && p.spacecraft === 'crew-dragon' ? ': 20,000 kg reaches the Moon and runs dry in capture' : '') + ').' : '') + (p.dest === 'moon' && p.spacecraft === 'crew-dragon' && !tli ? ' Moon capture needs ≥4,100 m/s flown-effective (return extra): the 27,500 kg total + lunar shield Dragon-alone preset ran dry ≥313 m/s short of capture headless, so it warns unaffordable — physics decides, capture is never faked. More is not always better: 32,000 kg declared is too heavy to reach parking orbit at all.' : '') + (p.dest === 'mars' && p.spacecraft === 'crew-dragon' ? ' Mars orbit total is date-priced capture-only: ' + marsPrice298(p.epochMs, p.dry, p.fuel).label + ' — beyond Falcon Heavy lift in this model even expendable; capture is proven headless from transfer state, a full flight at a liftable declaration is not.' : '') + (p.dest === 'moon' && p.spacecraft !== 'crew-dragon' ? ' The real tank on this spacecraft cannot do TLI alone; the upper stage must, as on Artemis.' : '') + ' Declared fuel is honoured exactly, never silently capped.'; }],
    lcPayload: ['How heavy the capsule is when it leaves the ground.',
      function () { var p = fuelPlan(); return 'Heavier ship, same fuel = less Δv (rocket equation). Capsule ' + fmt(p.capsule) + ' kg; with fuel aboard the flown mass is ' + fmt(p.flown) + ' kg (dry ' + fmt(p.dry) + ' + fuel ' + fmt(p.fuel) + ').' + (p.belowDryFloor ? ' ⚠ Capsule entry ' + fmt(p.capsuleInput) + ' kg is below this spacecraft’s floor (' + fmt(p.capsuleFloorKg) + ' kg capsule, dry floor ' + fmt(p.dryFloorKg) + ' kg) — priced at the floor, never below it.' : '') + ' If the Falcon cannot lift it to orbit, physics says so — nothing is faked.'; }],
    lcTargetAlt: ['How high your parking orbit circles above Earth.',
      function () { var a = Math.max(0, Math.min(1e7, num('lcTargetAlt', 200))); return 'Circular orbit speed v = √(μ/r), μ = 3.986×10¹⁴ m³/s². At ' + fmt(a) + ' km: r = ' + fmt(6371 + a) + ' km, v = ' + fmt(orbitSpeed(a)) + ' m/s, one lap ≈ ' + (2 * Math.PI * (6371 + a) / (orbitSpeed(a) / 1000) / 60).toFixed(1) + ' minutes.'; }],
    lcTargetInc: ['How tilted your orbit ring is versus the equator.',
      function () { var i = Math.max(-180, Math.min(180, num('lcTargetInc', 28.6084))), v = orbitSpeed(num('lcTargetAlt', 200)); /* deep-local-93: 1e308 printed a 309-digit wall and NaN plane-change */
        return 'LC-39A sits at 28.6° latitude, so Earth rotation already gives ≈408 m/s east and a due-east launch (azimuth 90°) flies a 28.6° inclination — the minimum directly reachable. Launch azimuth sets inclination: cos(i) = cos(lat)·sin(azimuth); ISS 51.6° needs azimuth ≈45.0°. Below 28.6° needs an expensive plane change Δv = 2·v·sin(Δi/2) (≈' + fmt(2 * v * Math.sin(Math.max(0, 28.6084 - i) * Math.PI / 360)) + ' m/s for ' + i.toFixed(1) + '°). The parking-orbit plane is inclined to the Moon plane, so phasing/plane-alignment burns are part of the Moon budget.'; }],
    lcHeatShield: ['The shield that burns away so the crew does not.',
      function () { var p = fuelPlan(); var where = p.dest === 'moon' ? 'Coming home from the Moon you hit air at ~11.0 km/s'
        : p.marsStage ? 'Select the lunar shield for direct Earth entry. The interplanetary stage separates at 180 km. Shield damage and the parachute limits still apply.'
        : p.dest === 'mars' ? 'The shield matters for coming back to Earth; Mars return guidance is modelled (window wait, escape, corrections, entry, venting, chutes) but no liftable flown trajectory arrives with the fuel to use it, entry heat for a Mars return is not priced yet, and arrival can be faster than a lunar return'
        : p.dest === 'earth' || p.dest === 'manual' ? 'Coming home from Earth orbit you hit air at ~7.8 km/s'
        : 'No return guidance from ' + destinationFor(p.dest).name.replace(/ orbit$/, '') + ' is modelled, so no entry speed is claimed for it; for reference, Earth-orbit entry is ~7.8 km/s and lunar return ~11.0 km/s';
        return where + '; kinetic energy ½mv² becomes heat. ' + ((p.shield && typeof p.shield === 'object' ? p.shield.id : p.shield) === 'lunar' /* deep-local-101 */
        ? 'Lunar-return shield: 850 kg ablative, ~790 MJ/m² capacity, +530 kg dry mass — proven to survive lunar entry in this model. The shield alone is not the round trip: with it fitted on Crew Dragon, declare kit 24,938 kg (27,500 kg total fuel incl. 2,562 kg onboard) at Reserve 30 t/core (37,987 kg flown) so the return burn is funded too; 27,000 kg captures but cannot come home. Those declarations do not transfer to the other spacecraft. On an Earth-orbit or Mars flight it is mass you may not need.'
        : 'LEO shield: 320 kg ablative, ~300 MJ/m² capacity — enough from Earth orbit, NOT enough from the Moon; it breaks up, physics decides. With this shield a Crew Dragon Moon flight is one-way: fit the lunar shield and declare ~27,500 kg total to come home.'); }],
    lcLunarOrbit: ['The shape of your loop around the Moon.',
      function () { return 'Elliptical capture is the fuel-optimal proven round trip. A low circular orbit costs far more: on the upper-stage TLI preset a circular-50 round trip needs ~1,675 m/s ideal (~2,490 m/s flown spiral) vs ~1,000 m/s aboard, so it is honestly infeasible — guidance still targets the Moon, captures the best ellipse it can afford (preset measured peri ≈296 km / apo ≈17,752 km, lowest passage ≈183 km over 10.8 km terrain, splash ≈day 18.3) and preserves the return margin; it never fakes a true 50 km circle. The ~61,000 kg declared figure is the Dragon-alone architecture, beyond Heavy lift — not this preset. Warn-and-allow: pick it and physics decides.'; }],
    lcLunarOrbits: ['How many loops around the Moon before autopilot brings you home.',
      function () { var p = fuelPlan(); var q = lunarOrbitChoicePlan(p);
        return 'Autopilot counts completed lunar orbits by periapsis passages (closest point to the Moon, radial speed changing from falling-in to moving-away), holds TEI until your chosen count, then starts TEI/return and waits for a safe window — the window can add orbits. Return pressed any time, or Manual guidance, overrides the count. Custom bounds are 1 to 30 orbits. One orbit period T = 2π√(a³/μ) with a from periapsis/apoapsis; speed from vis-viva v = √(μ(2/r − 1/a)). Live from your current plan (' + q.source + '): ' + q.count + ' orbit(s), period ' + fmtH(q.periodH) + ' h, stay ' + fmtH(q.stayH) + ' h, distance ' + fmt(q.totalDistKm) + ' km, peri ' + fmt(q.periAltKm) + ' km / apo ' + fmt(q.apoAltKm) + ' km, speed ' + fmt(q.apoSpeedKmh) + '–' + fmt(q.periSpeedKmh) + ' km/h. Fuel needed ≈' + fmt(q.fuelNeedKg) + ' kg of ' + fmt(q.fuelAvailKg) + ' kg available (Δv ' + fmt(q.needDvMps) + ' / ' + fmt(q.dvAvailMps) + ' m/s, including a ' + fmt(LUNAR_ORBIT_MAINT_MPS) + ' m/s per extra orbit perilune-maintenance allowance; fuel from the rocket equation m_fuel = m_dry(e^(Δv/(Isp·g₀)) − 1)). Realisable: ' + (q.realisable ? 'Yes' : 'No') + ' — ' + q.reason + '. Warn-and-allow: a No still flies and physics decides.'; }],
    lcLunarOrbitsCustom: ['Type your own number of Moon loops, from 1 to 30.',
      function () { return INFO.lcLunarOrbits[1](); }],
    /*242 laneF designer tiny-i: child-simple, then formula +
     * live numbers from the designed craft. */
    lcDesigner: ['Design your own spacecraft. Picking a destination fills in a proven design — then change anything.',
      function () { var p = fuelPlan(), q = designerPlan(p);
        return designerDefaults(p.dest, p.vehicle).label + '. Edit capsule mass, kit fuel, heat shield and reserve on this step; vehicle, spacecraft and destination are Steps 1–2. Every edit reprices mass, thrust/weight, Δv, fuel margin, entry heat and the map below. Warnings never block launch — warn-and-allow, physics decides. Now: realisable ' + (q.realisable ? 'Yes' : 'No') + ' — ' + q.reason + '.'; }],
    lcDesignerVerdict: ['Can this design really fly the mission?',
      function () { var q = designerPlan(fuelPlan());
        return 'Realisable means lift, Δv, shield and proven guidance all price clean at once. Now: ' + (q.realisable ? 'Yes' : 'No') + ' — ' + q.reason + (q.warnings.length > 1 ? '. Also: ' + q.warnings.slice(1).join('; ') + '.' : '.') + ' A No still launches if you insist; the sim flies the physics honestly, including falling back or breaking up.'; }],
    lcDesignerMass: ['How heavy everything is, and whether the engines can lift it.',
      function () { var q = designerPlan(fuelPlan());
        return 'Liftoff mass = cores (dry 25,600 kg + propellant 395,700 kg each) + stage 2 (3,900 + 92,670 kg) + flown ship ' + fmt(q.flownKg) + ' kg = ' + fmt(q.liftoffKg) + ' kg. Thrust/weight = thrust ÷ (mass × g₀) = ' + fmt(q.thrustN) + ' N ÷ (' + fmt(q.liftoffKg) + ' kg × 9.80665) = ' + (isFinite(q.tw) ? q.tw.toFixed(2) : '—') + '. Below 1.00 it cannot leave the pad; near 1.15 the slow climb wastes fuel fighting gravity.'; }],
    lcDesignerDv: ['Speed-change money: how much you have versus how much the trip costs.',
      function () { var q = designerPlan(fuelPlan());
        return 'Rocket equation Δv = Isp·g₀·ln(m₀/m_f): your fuel gives ' + fmt(q.dvAvailMps) + ' m/s' + (q.dvStageMps ? ', stage 2 adds ~' + fmt(q.dvStageMps) + ' m/s for the Moon burn (upper-stage TLI), so the ship itself only owes capture + stay + return' : '') + '. Needed ' + fmt(q.dvNeededMps) + ' m/s, margin ' + (q.dvMarginMps == null ? '—' : (q.dvMarginMps >= 0 ? '+' : '') + fmt(q.dvMarginMps)) + ' m/s. Fuel needed for that Δv is ' + fmt(q.fuelNeededKg) + ' kg, so fuel margin is ' + (q.fuelMarginKg == null ? '—' : (q.fuelMarginKg >= 0 ? '+' : '') + fmt(q.fuelMarginKg) + ' kg') + '. More kit fuel raises Δv but also flown mass the Falcon must lift — both sides are priced.'; }],
    lcDesignerHeat: ['Coming home fast turns speed into heat. The shield must soak it up.',
      function () { var q = designerPlan(fuelPlan());
        return 'Kinetic energy ½mv² becomes heat in the air. ' + (q.heat.loadMJm2 == null ? 'Earth-return heat for this destination is not priced in the model, so shield survival is unproven — no number is invented.' : 'Entry at ~' + q.heat.entrySpeedKms + ' km/s loads the shield with ~' + fmt(q.heat.loadMJm2) + ' MJ/m²; your shield capacity is ' + fmt(q.heat.capacityMJm2) + ' MJ/m², so ' + Math.round(q.heat.usedFrac * 100) + '% is used and margin is ' + fmt(q.heat.marginMJm2) + ' MJ/m².') + ' The lunar shield (850 kg ablative) holds about 790 MJ/m²; the LEO shield (320 kg) about 300 MJ/m² — enough from Earth orbit (~200 MJ/m²), not from the Moon (~420 MJ/m²).'; }],
    lcDesignerMap: ['The map of your designed trip: where you reach, and where you fall back if fuel runs short.',
      function () { var p = fuelPlan(), q = designerPlan(p);
        var M = root.UniverseTrajectoryMap;
        var g = M && M.missionGeometry ? M.missionGeometry({
          destination: p.dest, targetName: destinationFor(p.dest).name.replace(/ orbit$/, ''),
          dvAvailableMps: q.dvAvailMps, dvStageMps: q.dvStageMps,
          dvNeededMps: q.dvNeededMps, dvDepartureMps: q.dvDepartureMps,
          parkingAltKm: q.targetAltKm, liftOk: q.liftOk }) : null;
        return 'Distances are drawn schematic to fit the phone; Δv, reach and the verdict are priced from your design. ' + (g ? 'Now: ' + g.verdict + '. Fallback: ' + g.fallback + '.' : '') + ' A fuel-short ship climbs to its real turnaround apoapsis (vis-viva v² = μ(2/r − 1/a)) and falls back — the map never fakes an arrival.'; }],
    lcReserve: ['Fuel the booster keeps in its pocket to fly home and land.',
      function () { var p = fuelPlan(); var tli = p.dest === 'moon' && p.spacecraft === 'crew-dragon' && p.vehicle === 'falcon-heavy' && p.kit <= 5000;
        var judge = tli
        ? (p.reserveT === 18 ? ' ✓ Preset reserve for upper-stage TLI: stage 2 keeps enough propellant for the ~2,943 m/s MVac burn; cores are expended at 18 t/core — that is the known trade, not a fault.'
          : ' ⚠ Upper-stage TLI preset is Reserve 18 t/core (kit 1,683 kg); at ' + fmt(p.reserveT) + ' t/core the stage-2 residual and core recovery change — physics decides.')
        : p.vehicle !== 'falcon-heavy' && p.flown > 20000
        ? ' ⚠ Falcon 9 cannot lift ' + fmt(p.flown) + ' kg to orbit at any reserve — select Falcon Heavy or declare less fuel.'
        /* root296: same measured 48-60 core-loss sweep as the
         * designer/summary warnings; before the flown>27000
         * branch so light Heavy Earth ships (the preset mass)
         * are judged too — they previously read clean here. */
        : p.vehicle === 'falcon-heavy' &&
          (p.dest === 'earth' || p.dest === 'manual') &&
          p.reserveT >= 48
        ? ' ⚠ At Reserve ' + fmt(p.reserveT) + ' t/core core recovery likely fails: measured Heavy Earth sweep at 12,519 kg flown lost at least one core at 12 of 13 reserves 48-60 t/core — the centre booster usually misses the droneship and touches down soft with propellant aboard, and a side core crashes at some settings. Proven Heavy Earth reserve is 40 t/core (all cores land). Warn-and-allow: launch is never blocked, physics decides.'
        : p.vehicle === 'falcon-heavy' &&
          (p.dest === 'earth' || p.dest === 'manual') &&
          p.reserveT === 40
        ? ' ✓ This is the proven Heavy Earth recovery reserve: all three cores land from a 178 x 201 km parking orbit.'
        : p.vehicle === 'falcon-heavy' && p.flown > 27000
        ? (p.reserveT > 32 ? ' ⚠ At ' + fmt(p.flown) + ' kg flown this reserve is beyond the proven setting: at 37,987 kg flown (round-trip mass), 33 t/core → periapsis 88 km and 34–36 t/core reaches no parking orbit — the ship falls back. Proven is 30.'
          : p.reserveT === 29 ? ' At 37,987 kg flown, 29 t/core orbits (178×204 km) and all cores land in the model; 30 is still the proven setting.'
          : p.reserveT < 30 ? ' ⚠ At ' + fmt(p.flown) + ' kg flown this reserve is below the proven setting: at 37,987 kg flown, 28 t/core reaches orbit but the side cores separate too hot and crash in the model — proven recovery is 30.'
          : p.reserveT === 30 ? ' ✓ This is the proven recovery reserve for the Crew Dragon Moon ship.'
          : p.reserveT === 32 ? ' ⚠ At 37,987 kg flown, 32 t/core reaches 175×202 km and all cores land, but misses the cutoff target — borderline; 30 is the proven setting.'
          : ' 31 t/core still orbits and lands at Crew Dragon round-trip mass in the model; 30 is the proven setting.')
        : '';
        return 'Reserve is per core. More reserve = safer landing, less lift and less stage-2 propellant left for TLI. Current Moon preset (upper-stage TLI): Reserve 18 t/core with kit 1,683 kg — cores expended, stage 2 retained for the Moon burn. Dragon-alone alternative: 30 t/core with 27,500 kg total fuel + lunar shield (37,987 kg flown), all three cores land, but warned short of capture; at that mass 33 t/core reaches only an 88 km periapsis and 34 t/core no parking orbit. Now: ' + fmt(p.reserveT) + ' t/core.' + judge; }],
    lcFreeLanding: ['Let the booster come down wherever physics takes it.',
      function () { return 'Off: guidance targets the landing zone. On: untargeted descent — watch the real trajectory, drag and landing burn decide the spot.'; }],
    lcLandDown: ['How far downrange the booster aims to land.',
      function () { return 'Downrange distance trades against reserve fuel: flying back to the launch site costs a boostback burn; landing far downrange on a droneship is cheaper. Blank = the scene landing zone.'; }],
    lcContinueDragon: ['After the booster lets go, stay with the crew capsule.',
      function () { return 'The booster falls back and lands on its own; your camera and controls continue with Dragon and the second stage to orbit — and onward to your chosen destination if fuel was declared.'; }],
    lcStageBtn: ['Drop the empty booster now, by hand.',
      function () { return 'Staging sheds dead mass so the second stage pushes only what matters (rocket equation again). Too early and you throw away speed; too late and you carry empties. Physics decides.'; }],
    lcAbortBtn: ['In an emergency, Dragon fires its big side engines to get away from the rocket.',
      function(){if(val('lcSpacecraft')!=='crew-dragon')return 'This vehicle uses the ordinary thrust cutoff. The Dragon escape model is for Crew Dragon.';var totalN=C.superDracoCount*C.superDracoN;var flow=totalN/(C.superDracoIspS*C.g0Mps2);return C.superDracoCount+' × '+(C.superDracoN/1000)+' kN = '+(totalN/1000)+' kN before cant. The angled jets push mostly upward. Flow ≈ '+Math.round(flow)+' kg/s at the model’s '+C.superDracoIspS+' s Isp (estimated). The smaller jets share this fuel.';}], /* deep-local-159 taught numbers derived from spine constants */
    lcClip: ['Inspect a moving part on the pad.',function(){return 'Choose Mission mode to return to the live flight.';}],
    lcChuteRequest: ['Ask for the parachutes to slow you down.',function(){return 'One press queues the full sequence — drogues then mains fire when speed/pressure enter the envelope, even if you press early. Drag ≈ ½ρv²CdA. Doubling speed gives four times the drag at the same air density.';}],
    lcBenchmark: ['Measure how smoothly your device draws the flight.',function(){return 'FPS = frames ÷ seconds. At 30 FPS each frame has about 33 milliseconds.';}],
    lcThrottleAuto: ['Give the gas pedal back to the autopilot.',
      function () { return 'Auto throttle manages Max-Q and engine limits; your slider overrides it until you hand it back.'; }],
    lcVapor: ['The white cloud boiling off the cold rocket.',
      function () { return 'Cryogenic propellant chills the air; water vapour condenses into the visible cloud. Visual density only — flight physics unchanged.'; }],
    lcGrid: ['How fine the smoke/fluid simulation grid is.',
      function () { return 'More cells = finer smoke, more GPU cost. On a phone, smaller is smoother; the flight physics is identical either way.'; }],
    lcDomain: ['How big the simulated smoke volume around the pad is.',
      function () { return 'A bigger box holds more of the launch cloud before it leaves the simulation; it costs memory. Visual only.'; }],
    lcWind: ['Wind at the pad, pushing smoke and the rocket.',
      function () { var w = parseFloat(val('lcWind')); return 'Wind adds drag force F = ½ρv²C_dA sideways; guidance leans into it. Now: ' + (isFinite(w) ? w : '—') + ' m/s.'; }], /* Tranche C: raw value printed 'Infinity'/a wall */
    lcPadScale: ['Width of the launch pad in the scene.',
      function () { return 'Scene scale for the pad dressing; vehicle physics uses real metres regardless.'; }],
    lcPadOffset: ['Pad height offset in the scene.',
      function () { return 'Visual seating of the pad on the terrain; physics altitude is measured from the real surface.'; }],
    lcEntryProfile: ['How steep the capsule dives back into the air.',
      function () { return 'Shallow: longer, gentler heating, risk of skipping back out. Steep: shorter, hotter, more g. Entry speed from the Moon ~11.0 km/s vs ~7.8 km/s from Earth orbit; Mars return entry is modelled the same way (guidance return + venting + chutes); life support, radiation and power for the cruise are not.'; }],
    lcEntryDensity: ['How thick the air is on entry day.',
      function () { return 'Drag and heating scale with air density ρ (q = ½ρv²). Thin air = deeper penetration before slowing; dense air = earlier, harder deceleration.'; }],
    lcEntryCondition: ['How worn the heat shield is.',
      function () { return 'A worn shield has less ablative material left — same heat, less margin. Capacity is consumed as it ablates.'; }],
    lcEntryBank: ['Rolling the capsule to steer with lift.',
      function () { return 'The capsule makes a little lift; banking points that lift sideways or down to control range and g-load — how Apollo flew a gentle entry instead of a ballistic dive.'; }],
    lcReturnBurn: ['A small burn to drop out of orbit toward home.',
      function () { return 'Deorbit needs only ~100 m/s backwards: lower the far side of the orbit into the atmosphere and drag does the rest.'; }],
    lcChuteMode: ['When the parachutes are allowed to open.',
      function () { return 'Drogues first to stabilise, then mains. A Deploy press queues the full drogue→main sequence and each canopy fires only inside its speed/pressure envelope (q = ½ρv²) — pressing early never tears a canopy; only a canopy actually deployed over-envelope can be destroyed. Automatic respects the limits; Hold makes you call it, and one queued press still flies the whole sequence. Model windows: drogues at ≤5,486 m and ≤180 m/s, mains at ≤1,829 m and ≤80 m/s (the solver gates; dynamic-pressure limits also apply).'; }]
  };

  /* Destination-aware arrival step (owner correction 2026-12-14:
   * "Shield & Moon orbit" implied the Moon is the only place we can
   * go). Step 4's name, note and controls follow the destination
   * chosen in Step 2, with each destination's proven/honest status. */
  var DESTINATIONS = {
    earth: { name: 'Earth orbit', arrivalTitle: 'Shield & Earth orbit',
      note: 'Earth orbit is the destination — no departure or capture burn. Target altitude and inclination were set in the Destination step. The LEO shield is enough for coming home; the lunar shield only adds 530 kg here.' },
    moon: { name: 'Moon orbit', arrivalTitle: 'Shield & lunar orbit',
      note: 'Current preset: upper-stage TLI on Falcon Heavy — kit 1,683 kg + 2,562 kg onboard, Reserve 18 t/core, cores expended, stage 2 retained through parking for the MVac Moon burn, elliptical capture (headless; browser/device unproven). Heavy kit instead flies Dragon-alone and is warned short of capture. A low circular orbit is warn-and-allow: on this preset circular-50 is infeasible and guidance captures the best ellipse instead (peri ≈296 km / apo ≈17,752 km measured, splash ≈day 18.3); Dragon-alone capture + return needs ~61,000 kg declared, beyond Heavy lift in this model.' },
    mars: { name: 'Mars orbit', arrivalTitle: 'Shield & Mars capture',
      note: 'For a round trip select the experimental orbital stage and lunar shield. The stage is a separate 240 t vehicle assembled in Earth orbit. Insertion checks the actual trajectory and round-trip fuel. Spacecraft alone uses a capture-only price. The return Δv is not in it. Life support, storage losses and radiation are outside this model.' },
    manual: { name: 'Manual', arrivalTitle: 'Arrival & shield',
      note: 'Manual: guidance will not capture for you — arrival is flown by hand and physics decides. The shield choice still decides whether an Earth entry survives.' }
  };
  function destinationFor(id) {
    /* deep-local-93: 'constructor'/'__proto__' returned inherited
     * members — name/arrivalTitle/note undefined in every card. */
    if (Object.prototype.hasOwnProperty.call(DESTINATIONS, id)) return DESTINATIONS[id];
    var opt = null, sel = $('lcMissionDestination');
    if (sel && sel.options) for (var i = 0; i < Math.min(sel.options.length,4096); i++) /* deep-local-101: unbounded option scan */
      if (sel.options[i].value === id) opt = sel.options[i].textContent;
    var sid = id ? String(id).slice(0, 64) : ''; /* deep-local-98: unbounded destination id built unbounded cards */
    var name = opt || (sid ? sid.charAt(0).toUpperCase() + sid.slice(1) + ' orbit' : 'Earth orbit');
    var body = name.replace(/ orbit$/, '');
    return { name: name, arrivalTitle: 'Shield & ' + body + ' arrival',
      note: body + ' is not a proven flight in this model: no capture guidance, return guidance, life support, radiation or power is modelled for it. The fuel card prices Earth escape only (a lower bound from the proven 200 km parking orbit) — capture at ' + body + ' costs more and is not proven. Warn-and-allow: declare fuel and physics decides.' };
  }
  function destination() { return destinationFor(val('lcMissionDestination') || 'earth'); }

  /* root304: one decision per main step, mobile portrait
   * zero-scroll. Index 3 stays the destination-aware arrival
   * step. Lunar steps (3-4) are skipped by Next/Back when the
   * destination is not the Moon. Tools follow the main flow. */
  var STEPS = [
    {title:'Spacecraft', ids:['lcSpacecraft']},
    {title:'Rocket', ids:['lcVehicle']},
    {title:'Destination', ids:['lcMissionDestination','lcMarsStage']},
    {title:'Return protection',ids:['lcLunarOrbit']},
    {title:'Moon loops',ids:['lcLunarOrbits','lcLunarOrbitsCustom']},
    {title:'Parking orbit height',ids:['lcTargetAlt']},
    {title:'Orbit tilt',ids:['lcTargetInc']},
    {title:'Ship mass & fuel',ids:['lcPayload','lcDragonFuel']},
    {title:'Heat shield',ids:['lcHeatShield']},
    {title:'Booster reserve',ids:['lcReserve']},
    {title:'Landing',ids:['lcLandDown','lcFreeLanding','lcContinueDragon']},
    {title:'Guidance',ids:['lcGuidance','lcFollowCore']},
    {title:'Review & fly',ids:[]},
    {title:'Flight controls',ids:['lcStageBtn','lcAbortBtn']},
    {title:'Steering',ids:['lcThrottle','lcPitch']},
    {title:'Propulsion',ids:['lcThrottleAuto','lcClip']},
    {title:'Vapor and smoke',ids:['lcVapor','lcGrid']},
    {title:'Airflow',ids:['lcDomain','lcWind']},
    {title:'Launchpad',ids:['lcPadScale','lcPadOffset']},
    {title:'Entry',ids:['lcEntryProfile','lcEntryDensity']},
    {title:'Heat and lift',ids:['lcEntryCondition','lcEntryBank']},
    {title:'Descent',ids:['lcReturnBurn','lcChuteMode']},
    {title:'Recovery',ids:['lcChuteRequest','lcReturnPreview']},
    {title:'Device performance',ids:['lcBenchmark','lcBenchmarkCopy','lcBenchmarkStatus']}
  ];
  var mainSteps=13; /* root304 */
  function stepTitle(i){return i===3?destination().arrivalTitle:STEPS[i].title;}
  /* Radio option groups (owner bug 2026-12-15, restored deep-local-54):
   * native dropdowns gave no persistent visible selected state on the
   * phone. Short fixed lists render as radios: filled dot + accent
   * fill + bold, aria-checked, roving tabindex, arrows skip disabled.
   * The native select stays (hidden) as source of truth app.js reads;
   * a tap sets it and fires input+change. Justified dropdowns keep
   * native a11y (labelled, selected value visible when closed):
   * lcSpacecraft (owner: pick from dropdown, not listed radios),
   * lcMissionDestination (app.js appends every registry body at pad
   * entry — a radio grid built earlier would hide those bodies),
   * lcClip (single mission-mode option). */
  var RADIO_SHORT = {
    lcVehicle: { falcon9: 'Falcon 9', 'falcon-heavy': 'Falcon Heavy' },
    lcFollowCore: { centre: 'Centre', 'side-left': 'Left', 'side-right': 'Right', dragon: 'Crew Dragon' },
    lcGuidance: { autopilot: 'Autopilot', manual: 'Manual' },
    lcMarsStage: { stage: 'Round trip · orbital stage', solo: 'Spacecraft alone' },
    lcHeatShield: { leo: 'LEO shield', lunar: 'Lunar shield' },
    /* fix242 laneG: short forms fit the compact pills without
       mid-word breaks ('Circula r' / 'Elliptica l' in laneE shot);
       full text stays in aria-label/title from the option. */
    lcLunarOrbit: { 0: 'Ellipse', 50: 'Circ. 50 km', 100: 'Circ. 100 km', 300: 'Circ. 300 km', 1000: 'Circ. 1,000 km', 2000: 'Circ. 2,000 km' },
    lcLunarOrbits: { 1: '1 orbit', 3: '3 orbits', 6: '6 orbits', custom: 'Custom' }
  };
  var DROPDOWN_LABEL = { lcSpacecraft: 'Spacecraft', lcMissionDestination: 'Destination', lcClip: 'Clip' };
  var radioGroups = []; /* {ctl, buttons:[{btn,value,opt}]} */
  function syncRadios() {
    /*242 laneE: each lunar-orbit choice card carries its live
     * period/distance/altitude/speed/fuel/realisable label. */
    var orbitPlan = null;
    radioGroups.forEach(function (g) {
      if (g.ctl.id === 'lcLunarOrbits') {
        if (!orbitPlan) orbitPlan = fuelPlan();
        if (g.group) g.group.style.gridTemplateColumns = '1fr 1fr';
        g.buttons.forEach(function (o) {
          var count = o.value === 'custom'
            ? parseLunarOrbits('custom',
                orbitPlan.lunarOrbitsCustom).count
            : Number(o.value);
          var label = lunarOrbitShortLabel(orbitPlan, count); /* root304 short card; full label in i/aria */
          if (o.value === 'custom' &&
              label.indexOf('Custom ') !== 0)
            label = 'Custom ' + label;
          if (o.btn.dataset.wtOrbitLabel !== label) {
            o.btn.dataset.wtOrbitLabel = label;
            o.btn.setAttribute('aria-label',
              'Autopilot lunar orbits before return: ' +
              lunarOrbitChoiceLabel(orbitPlan, count));
            o.btn.title = label;
            var span = o.btn.lastChild;
            if (span) { span.textContent = label;
              span.style.whiteSpace = 'pre-line';
              span.style.fontSize = '13px';
              span.style.lineHeight = '1.3'; }
            o.btn.style.alignItems = 'flex-start';
            o.btn.style.padding = '10px 12px';
            o.btn.style.gap = '5px';
            o.btn.style.minHeight = '76px';
          }
        });
      }
      g.buttons.forEach(function (o) {
        if (o.opt) {
          o.btn.disabled = !!o.opt.disabled;
          if (o.opt.disabled) o.btn.setAttribute('aria-disabled', 'true');
          else o.btn.removeAttribute('aria-disabled');
        }
        var on = g.ctl.value === o.value;
        o.btn.classList.toggle('on', on);
        o.btn.setAttribute('aria-checked', on ? 'true' : 'false');
        o.btn.tabIndex = on ? 0 : -1;
      });
    });
    document.querySelectorAll('.wt-step input[type=checkbox]').forEach(function (el) {
      var lab = el.closest('label'); if (lab) lab.classList.toggle('wt-checked', el.checked);
    });
    var cont = $('lcContinueDragon');
    if (cont) {
      var on = root.__lcContinueArmed !== false;
      cont.setAttribute('aria-pressed', on ? 'true' : 'false');
      cont.classList.toggle('on', on);
    }
  }
  /* Tranche C: pills snapshot the option list; app.js mutates
   * selects after build (destination bodies appended at pad entry,
   * options disabled/renamed), so a signature check rebuilds the
   * pills whenever value/label/disabled set changes. */
  function radioSig(ctl) {
    return Array.prototype.map.call(ctl.options || [], function (o) {
      return o.value + '|' + o.textContent + '|' + (o.disabled ? 1 : 0);
    }).join('\n');
  }
  function refreshRadios() {
    radioGroups.forEach(function (entry) {
      if (entry.sig !== radioSig(entry.ctl)) fillRadios(entry);
    });
  }
  function fillRadios(entry) {
    var ctl = entry.ctl, group = entry.group;
    entry.sig = radioSig(ctl);
    entry.buttons = [];
    group.innerHTML = '';
    Array.prototype.forEach.call(ctl.options || [], function (opt) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wt-radio';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.dataset.value = opt.value;
      b.title = opt.textContent;
      b.setAttribute('aria-label', opt.textContent);
      if (opt.disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      var shortMap = Object.prototype.hasOwnProperty.call(RADIO_SHORT, ctl.id) ? RADIO_SHORT[ctl.id] : null;
      var short = shortMap && Object.prototype.hasOwnProperty.call(shortMap, opt.value) ? shortMap[opt.value] : null; /* deep-local-98: inherited radio labels */
      b.innerHTML = '<span class="wt-radio-dot" aria-hidden="true"></span><span></span>';
      b.lastChild.textContent = short || opt.textContent;
      b.addEventListener('click', function () {
        if (opt.disabled) return;
        if (ctl.value !== opt.value) {
          ctl.value = opt.value;
          ctl.dispatchEvent(new Event('input', { bubbles: true }));
          ctl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        syncRadios();
        /* app.js handlers may revert the value during change;
         * re-sync after they settle so the pill shows truth. */
        setTimeout(syncRadios, 0);
      });
      b.addEventListener('keydown', function (e) {
        var idx = entry.buttons.findIndex(function (o) { return o.btn === b; });
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % entry.buttons.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + entry.buttons.length) % entry.buttons.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = entry.buttons.length - 1;
        if (next === null) return;
        e.preventDefault();
        var dir = (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 1;
        if (e.key === 'Home') dir = 1;
        if (e.key === 'End') dir = -1;
        var target = null;
        for (var k = 0; k < entry.buttons.length; k++) {
          var cand = entry.buttons[(next + dir * k + entry.buttons.length) % entry.buttons.length];
          if (!cand.btn.disabled) { target = cand; break; }
        }
        if (target) { target.btn.focus(); target.btn.click(); }
      });
      group.appendChild(b);
      entry.buttons.push({ btn: b, value: opt.value, opt: opt });
    });
  }
  function enhanceSelect(ctl) {
    if (!ctl || ctl.tagName !== 'SELECT') return;
    /* root304: lunar altitude is free entry + preset pills in
     * the sheet; the native select stays hidden as the value
     * flight code reads (km, 0 = ellipse). */
    if (ctl.id === 'lcLunarOrbit') {
      ctl.classList.add('wt-native-hidden');
      ctl.setAttribute('aria-hidden', 'true'); ctl.tabIndex = -1;
      return;
    }
    if (Object.prototype.hasOwnProperty.call(DROPDOWN_LABEL, ctl.id)) { /* deep-local-98: id 'constructor' read inherited label and skipped radios */
      ctl.classList.add('wt-dropdown');
      ctl.setAttribute('aria-label', DROPDOWN_LABEL[ctl.id]);
      return;
    }
    var existing = radioGroups.filter(function (g) { return g.ctl === ctl; })[0];
    if (existing) { refreshRadios(); return; }
    var host = ctl.closest('label') || ctl.parentElement;
    if (!host) return;
    ctl.dataset.wtRadio = '1';
    var stale = host.querySelector && host.querySelector('.wt-radios');
    if (stale) stale.remove();
    var group = document.createElement('div');
    group.className = 'wt-radios';
    group.setAttribute('role', 'radiogroup');
    var labelText = '';
    host.childNodes.forEach(function (n) {
      if (n.nodeType === 3) labelText += n.textContent;
    });
    group.setAttribute('aria-label', labelText.trim() || ctl.id);
    group.dataset.for = ctl.id;
    var entry = { ctl: ctl, group: group, buttons: [], sig: null };
    host.appendChild(group);
    ctl.classList.add('wt-native-hidden');
    ctl.setAttribute('aria-hidden', 'true');
    ctl.tabIndex = -1;
    radioGroups.push(entry);
    fillRadios(entry);
  }
  /* Pure summary judgement: totals are mission totals, never
   * departure alone (capture-but-cannot-return must not read
   * acceptable); proven settings are Crew Dragon settings, claimed
   * only for Crew Dragon; unproven destinations never read enough. */
  function summaryText(p) {
      p = p || {};
      var destName = destinationFor(p.dest || 'earth').name;
      var crew = p.spacecraft === 'crew-dragon';
      var line = destName + ' · fuel ' + fmt(p.fuel) + ' kg' +
        (p.onboard ? ' total (' + fmt(p.kit) + ' kit + ' + fmt(p.onboard) + ' onboard)' : '') +
        ' → Δv ' + fmt(p.dv) + ' m/s';
      var shieldId = p.shield && typeof p.shield === 'object' ? p.shield.id : p.shield; /* deep-local-101: summary mutated its input (frozen plan threw); a bare 'lunar' string also priced as LEO */
      /* moon203: headless owner-preset run ran dry >=313 m/s
       * short of capture (tank dv 3,787), so the honest Moon
       * total is >=4,100 m/s to complete capture, return extra.
       * The old 3,780 'proven round trip' judgement is retired:
       * default warns unaffordable, physics decides, no fake
       * capture. Architecture options priced in
       * UniverseVehicles.moonArchitecture(). */
      var totalReq = p.dest === 'moon' ? 4100 /* deep-local-83: tank Δv of proven round trip (kit 24,938 + 2,562 onboard = 27,500 total, dry 10,487) is 3,787 m/s; 3,870 flown-effective includes trunk jettison, so judging tank Δv against 3,870 flagged the proven setting short. 27,000 total + lunar = 3,748, still short. */
        : p.dest === 'mars' && !p.marsStage
          ? marsPrice298(p.epochMs, p.dry, p.fuel).dvNeededMps
          : 0; /* root298 date-aware capture-only, return extra */
      var warn = false;
      var _tliPlan = p.dest === 'moon' && crew &&
        p.vehicle === 'falcon-heavy' && p.kit <= 5000;
      if (_tliPlan) line += ' · Dragon Δv is post-TLI budget only (stage 2 provides departure)';
      else if (totalReq > 0) line += p.dv >= totalReq * 1.02 ? ' · enough for the total, with margin ✓'
        : p.dv >= totalReq ? ' · enough for the total, thin margin — fly the proven setting exactly'
        : p.dv >= p.req ? ' · departure only — capture total short ⚠'
        : ' · short: declare ≥ ' + fmt(p.reqKg) + ' kg just to depart ⚠';
      if (totalReq > 0 && p.dv < totalReq && !_tliPlan) warn = true;
      if (p.marsStage) line += ' · Separate 240 t orbital stage · round trip priced at insertion';
      if (!p.marsStage && !totalReq && p.req > 0) {
        line += p.dv >= p.req
          ? ' · Earth escape priced (≥ ' + fmt(p.req) + ' m/s from 200 km) — capture at ' + destName.replace(/ orbit$/, '') + ' is not proven or priced ⚠'
          : ' · short of Earth escape: declare ≥ ' + fmt(p.reqKg) + ' kg just to leave ⚠';
        warn = true;
      }
      /* deep-local-101: an unproven destination with a missing/
       * zero departure price read clean (Jupiter, req 0, no
       * warning at all). Capture there is never proven here. */
      if (!totalReq && !(p.req > 0) && p.dest && p.dest !== 'earth' &&
          p.dest !== 'manual' && p.dest !== 'moon' && p.dest !== 'mars') {
        line += ' · capture at ' + destName.replace(/ orbit$/, '') +
          ' is not proven or priced ⚠';
        warn = true;
      }
      line += ' · flown ' + fmt(p.flown) + ' kg';
      if (p.dest === 'mars' && !p.marsStage) { line += ' · ' +
        marsPrice298(p.epochMs, p.dry, p.fuel).label +
        ' — beyond Heavy lift at a liftable declaration ⚠';
        warn = true; }
      var _tli = p.dest === 'moon' && crew &&
        p.vehicle === 'falcon-heavy' && p.kit <= 5000;
      if (_tli) {
        /* integrate229: cores expended is the known trade of the
         * correct preset, not a fault — warn only off-preset
         * reserve, else the owner preset reads dirty forever. */
        line += ' · upper-stage TLI: stage 2 retained through parking, MVac burns ~2,943 m/s, Dragon guidance captures elliptical · Reserve ' + fmt(p.reserveT) + ' t/core, cores expended' +
          (p.reserveT === 18 ? ' (preset trade, known)' : ' ⚠ preset is 18 t/core');
        if (p.reserveT !== 18) warn = true;
      } else if (p.dest === 'moon') {
        line += !crew
          ? ' · this spacecraft\'s real tank cannot do TLI alone — upper stage must, as on Artemis; capture not affordable on tank fuel ⚠'
          : p.dv >= 4100
          ? ' · dv clears the >=4,100 m/s capture bound (return extra); lift of this flown mass is not proven ⚠'
          : ' · ⚠ capture unaffordable: headless owner preset ran dry >=313 m/s short of capture — no fake capture, physics decides; closing options: upper-stage TLI, or plane-window wait + lighter capsule (return still extra)';
        if (crew && p.dv < 4100) warn = true;
        if (!crew) warn = true;
        if (crew && p.fuel > 28000) {
          line += ' · ⚠ over-declared: beyond the heaviest proven recoverable declaration (28,000 kg); 29,000 kg+ misses stable parking orbit in the model'; warn = true;
        }
      }
      /* Flight-route audit (owner preset exact stays clean):
       * the summary judged fuel/reserve only, so three settings
       * that break the proven flight read clean — circular
       * lunar orbit (capture+return ~61,000 kg declared, beyond
       * Heavy lift, per the arrival note), a parking target or
       * inclination away from the proven 200 km / 28.6 deg at
       * heavy flown mass (headless at 37,987 kg, Reserve 30:
       * target 350 km misses parking orbit, 150 km leaves a
       * 33 km periapsis, inclination 51.6 deg misses orbit and
       * 35 deg crashes the centre core), and manual guidance
       * on a Moon/Mars flight (every proven flight is
       * autopilot). Warn-and-allow: nothing is refused. */
      if (p.dest === 'moon' && p.lunarOrbitKm > 0) {
        line += ' · ⚠ circular lunar orbit ' + fmt(p.lunarOrbitKm) +
          ' km is not the proven round trip — elliptical capture is; ' +
          (_tli ? 'on this fuel guidance captures the best ellipse ' +
            'instead (preset circ-50 peri ≈296 km / apo ≈17,752 km, ' +
            'splash ≈day 18.3), not a true circle'
            : 'Dragon-alone low circular capture + return needs ' +
            '~61,000 kg declared, beyond Heavy lift');
        warn = true;
      }
      if (p.vehicle === 'falcon-heavy' && p.flown > 27000 &&
          isFinite(p.targetAltKm) && p.targetAltKm !== 200) {
        line += ' · ⚠ parking target ' + fmt(p.targetAltKm) +
          ' km is not the proven 200 km setting at this flown mass (at 37,987 kg: 350 km misses parking orbit, 150 km leaves a 33 km periapsis)';
        warn = true;
      }
      if (p.vehicle === 'falcon-heavy' && p.flown > 27000 &&
          isFinite(p.targetIncDeg) &&
          Math.abs(p.targetIncDeg - 28.6084) > 0.5) {
        line += ' · ⚠ inclination ' + fmt(p.targetIncDeg) +
          '° is not the proven 28.6° setting at this flown mass (at 37,987 kg: 51.6° misses parking orbit, 35° crashes the centre core)';
        warn = true;
      }
      if (p.guidance === 'manual' &&
          (p.dest === 'moon' || p.dest === 'mars')) {
        line += ' · ⚠ manual guidance — every proven ' +
          destName + ' flight is autopilot; you fly departure, capture and return by hand';
        warn = true;
      }
      /*242 laneE: chosen lunar-orbit count priced live in the
       * summary (full per-choice labels on the cards). */
      if (p.dest === 'moon') {
        var _parsedOrbits = parseLunarOrbits(
          p.lunarOrbitsChoice || '1', p.lunarOrbitsCustom);
        var _orbitPlan = lunarOrbitChoicePlan(p,
          _parsedOrbits.count, null);
        line += p.guidance === 'manual'
          ? ' · manual: ' + _orbitPlan.count +
            '-orbit autopilot return off — you fly it / press Return'
          : ' · autopilot ' + _orbitPlan.count +
            ' lunar orbit(s)→TEI · ~' +
            fmtH(_orbitPlan.stayH) + ' h · fuel ≈' +
            fmt(_orbitPlan.fuelNeedKg) + '/' +
            fmt(_orbitPlan.fuelAvailKg) + ' kg · ' +
            (_orbitPlan.realisable ? 'realisable ✓ Yes'
              : 'realisable ✕ No — ' + _orbitPlan.reason);
        if (!_orbitPlan.realisable) warn = true;
        if (_parsedOrbits.clamped) {
          line += ' · ⚠ custom orbits clamped to ' +
            _parsedOrbits.count + ' (bounds 1–30)';
          warn = true;
        } else if (!_parsedOrbits.valid &&
            p.lunarOrbitsChoice === 'custom') {
          line += ' · ⚠ custom orbits invalid — flying 1 ' +
            '(bounds 1–30)';
          warn = true;
        }
      }
      /* deep-local-88 lift/reserve judged for every destination:
       * Earth/manual/Mars/other previously read clean at masses
       * the vehicle cannot lift (Falcon 9, 37,987 kg flown,
       * Reserve 30, Earth orbit: no warning at all), and Heavy
       * Reserve 32 (borderline: 175x202 km, cutoff missed at
       * 37,987 kg) warned nowhere in the summary. Owner preset
       * (Heavy, 37,987 kg, Reserve 30) stays clean; 29/31 also
       * orbit and land at that mass, so they stay clean too. */
      if (p.belowDryFloor || p.capsuleWarning) {
        line += ' · ⚠ ' + (p.capsuleWarning || 'capsule below the dry floor — priced at the floor'); warn = true;
      }
      if (p.capacityWarning && p.kitTankDryKg > 0) { /* deep-local-118: SM/Orion kit tank priced = warn; Crew Dragon kit is the proven architecture, already labelled kit+onboard in the fuel line — warning there made the owner preset read dirty */
        line += ' · ⚠ ' + p.capacityWarning; warn = true;
      }
      if (p.vehicle !== 'falcon-heavy' && p.flown > 20000) {
        line += ' · ⚠ Falcon 9 cannot lift ' + fmt(p.flown) + ' kg to orbit — select Falcon Heavy'; warn = true;
      } else if (p.vehicle === 'falcon-heavy' && p.flown > 27000 && p.reserveT > 32) {
        line += ' · ⚠ Reserve ' + fmt(p.reserveT) + ' t/core misses stable parking orbit at this mass — proven 30'; warn = true;
      } else if (p.vehicle === 'falcon-heavy' && p.flown > 27000 && p.reserveT === 32) {
        line += ' · ⚠ Reserve 32 t/core is borderline at this mass (175×202 km, cutoff target missed at 37,987 kg flown) — proven 30'; warn = true;
      } else if (p.vehicle === 'falcon-heavy' && p.flown > 27000 && p.reserveT < 30 && !(p.reserveT === 29 && p.flown <= 37987)) { /* re-probe at 37,987 kg: 29 orbits+lands, 28 side-cores crash */
        line += ' · ⚠ Reserve ' + fmt(p.reserveT) + ' t/core orbits but side cores crash in the model — proven 30'; warn = true;
      }
      /* root296: Heavy Earth/manual reserve >=48 — measured
       * product-path sweep at 12,519 kg flown lost at least one
       * core at 12 of 13 integer reserves 48-60 (centre droneship
       * miss 10.4-100.8 m at 48/50/52/54-60, side crash at
       * 48/51/53/56; 49 alone landed all three). Independent of
       * the flown>27000 chain above so a heavy ship still gets
       * both warnings. Moon/Mars/other never get this line. */
      if ((p.dest === 'earth' || p.dest === 'manual') &&
          p.vehicle === 'falcon-heavy' && isFinite(p.reserveT) &&
          p.reserveT >= 48) {
        line += ' · ⚠ Reserve ' + fmt(p.reserveT) + ' t/core: ' +
          'core recovery likely fails — measured Heavy Earth ' +
          '48-60 t/core lost at least one core at 12 of 13 settings ' +
          '(centre booster usually misses the droneship) — ' +
          'proven Heavy Earth reserve is 40'; warn = true;
      }
      if (p.vehicle === 'falcon-heavy' && p.flown > 38030 && p.dest !== 'moon') {
        line += ' · ⚠ flown mass beyond the heaviest proven recoverable ship (38,030 kg flown); 42,030 kg flown cannot reach parking orbit in the model'; warn = true;
      }
      /* deep-local-101: negative fuel/Δv/flown, an absurd
       * reserve/target/inclination/lunar-orbit, or an unknown
       * vehicle/spacecraft/guidance all read clean on Earth
       * (Reserve 100 t/core on Falcon 9, target -100 km).
       * Absent fields stay silent (older callers); present-
       * but-invalid fields warn. Owner Earth gate (Falcon 9,
       * 12,519 kg, Reserve 15, target 200, autopilot) and the
       * Moon preset stay clean. Warn-and-allow throughout. */
      var invalid = [];
      if (isFinite(p.fuel) && p.fuel < 0) invalid.push('fuel below zero');
      if (isFinite(p.dv) && p.dv < 0) invalid.push('Δv below zero');
      if (isFinite(p.flown) && p.flown <= 0) invalid.push('flown mass not positive');
      if (p.onboard != null && (!isFinite(p.onboard) || p.onboard < 0)) invalid.push('onboard fuel invalid');
      if (p.kit != null && (!isFinite(p.kit) || p.kit < 0)) invalid.push('kit fuel invalid');
      /* root296: Heavy Earth/manual reserve is proven at 40
       * (root293/295, all cores land) and measured clean to 47,
       * with the specific >=48 recovery warning above — the old
       * blanket >32 line falsely flagged the proven 40 preset
       * and said nothing about the centre miss. Other vehicles/
       * destinations keep the blanket bound. */
      if (p.reserveT != null && (!isFinite(p.reserveT) || p.reserveT < 0 ||
          (p.reserveT > 32 && !(p.vehicle === 'falcon-heavy' &&
            (p.dest === 'earth' || p.dest === 'manual')))))
        invalid.push('Reserve ' + fmt(p.reserveT) + ' t/core is outside every proven setting (Falcon 9 Earth 15, Heavy Earth 40, Heavy Moon 30)');
      if (p.targetAltKm != null && (!isFinite(p.targetAltKm) || p.targetAltKm <= 0 || p.targetAltKm > 1e7))
        invalid.push('parking target ' + fmt(p.targetAltKm) + ' km is not a flyable orbit altitude');
      if (p.targetIncDeg != null && (!isFinite(p.targetIncDeg) || Math.abs(p.targetIncDeg) > 180))
        invalid.push('inclination ' + fmt(p.targetIncDeg) + '° is outside -180..180°');
      if (p.dest === 'moon' && p.lunarOrbitKm != null &&
          (!isFinite(p.lunarOrbitKm) || p.lunarOrbitKm < 0))
        invalid.push('lunar orbit ' + fmt(p.lunarOrbitKm) + ' km is invalid — elliptical capture is the proven round trip');
      if (p.vehicle != null && p.vehicle !== '' &&
          p.vehicle !== 'falcon9' && p.vehicle !== 'falcon-heavy')
        invalid.push('unknown vehicle — priced as Falcon 9');
      if (p.spacecraft != null && p.spacecraft !== '' &&
          ['crew-dragon','dragon-sm','orion-esm'].indexOf(p.spacecraft) < 0)
        invalid.push('unknown spacecraft — proven settings are Crew Dragon settings');
      if (p.guidance != null && p.guidance !== '' &&
          p.guidance !== 'autopilot' && p.guidance !== 'manual')
        invalid.push('unknown guidance mode');
      if (invalid.length) { line += ' · ⚠ ' + invalid.join('; '); warn = true; }
      /* deep-local-93: NaN fuel/Δv/flown on Earth read clean
       * (warn=false, 'no departure burn needed') — every NaN
       * comparison is false, so no warning branch fired. A plan
       * that cannot be priced always warns. Owner preset finite. */
      if (!isFinite(p.fuel) || !isFinite(p.dv) || !isFinite(p.flown) ||
          /* Tranche C: NaN departure requirement on a priced
           * destination read 'enough, thin margin' clean — every
           * NaN comparison is false, so no short branch fired. */
          (p.dest !== 'earth' && p.dest !== 'manual' && !isFinite(p.req))) {
        line += ' · ⚠ fuel/Δv/flown mass could not be priced — check the entries'; warn = true;
      }
      if (p.marsStage) line += ' · 240 t stage in orbit · automatic return';
    if (p.dest === 'earth') line += ' · no departure burn needed';
      if (p.dest === 'manual') line += ' · manual arrival — guidance will not capture';
      if (p.req > 0 && p.targetAltKm && p.targetAltKm !== 200)
        line += ' · departure priced at the proven 200 km parking orbit, not your ' + fmt(p.targetAltKm) + ' km target';
      return { line: line, warn: warn };
  }

  /* root304: presentation-only short lines. summaryText() above is
   * the full judgement (tests/recorder/i-card); the sheet shows
   * these two-line versions so no step is a text wall. Warnings
   * stay amber and short; nothing here blocks Launch/Hold/Go. */
  function shortSummaryText(p, r) {
    p = p || {}; r = r || summaryText(p);
    var line = destinationFor(p.dest || 'earth').name +
      ' · fuel ' + fmt(p.fuel) + ' kg' +
      (p.onboard ? ' total (' + fmt(p.kit) + ' kit + ' +
        fmt(p.onboard) + ' onboard)' : '') +
      ' → Δv ' + fmt(p.dv) + ' m/s · flown ' + fmt(p.flown) + ' kg';
    if (p.marsStage) line += ' · 240 t stage in orbit · automatic return';
    if (p.dest === 'earth') line += ' · no departure burn needed';
    if (p.dest === 'manual') line += ' · you fly arrival';
    if (r.warn) line += ' · ⚠ warning — tap i (never blocked)';
    else if (p.dest === 'moon') line += ' · preset clean ✓';
    return line;
  }
  function lunarOrbitShortLabel(p, count) {
    var q = lunarOrbitChoicePlan(p, count);
    return q.count + (q.count === 1 ? ' orbit' : ' orbits') +
      ' · ' + fmtH(q.periodH) + ' h each\nStay ' + fmtH(q.stayH) +
      ' h · fuel ≈' + fmt(q.fuelNeedKg) + '/' + fmt(q.fuelAvailKg) +
      ' kg\n' + (q.realisable ? '✓ fits this fuel'
        : '⚠ short — ' + (/^short /.test(q.reason)
          ? q.reason.replace(/ for capture.*$/, '') : 'see i'));
  }
  /* Lunar altitude: 0 = elliptical capture; >0 circular km.
   * Guidance clamps circular to 50..2,000 km (mascon/terrain
   * floor); highest lunar terrain ~10.8 km. Warn only. */
  function lunarAltitudeWarning(km, p) {
    if (!isFinite(km) || km <= 0) return '';
    if (km < 50) return '⚠ Below the 50 km floor — guidance ' +
      'flies 50 km. Terrain rises 10.8 km and mascons tug low ' +
      'orbits. Warn only — you can still fly.';
    var low = km < 150 ? '⚠ Low: terrain 10.8 km + mascons. '
      : '⚠ Circular costs far more fuel than ellipse. ';
    var q = p ? lunarOrbitChoicePlan(p, 1) : null;
    /* root305: short circular target degrades honestly — guidance
     * captures the best affordable ellipse and keeps TEI margin
     * (root304-50km REPORT2 preset measurement), never a fake
     * circle. Warn only; Launch is never gated on this. */
    var degraded = q && !q.realisable && /^short /.test(q.reason)
      ? (km <= 50
        ? ' Best ellipse instead (preset peri ≈296/apo ' +
          '≈17,752 km), not a true circle.'
        : ' Best ellipse it can afford instead, not a ' +
          'true circle.')
      : '';
    return low + (q && !q.realisable
      ? q.reason.replace(/ for capture.*$/, '') +
        ' on this fuel.' + degraded +
        ' Warn only — Launch stays yours.'
      : 'Check Review for the fuel verdict.');
  }
  function lunarOrbitReadout(km) {
    if (!isFinite(km) || km <= 0)
      return 'Ellipse: peri ≈1,200 km / apo ≈26,000 km · ' +
        '≈1.9 h per loop after capture. Fuel-cheapest proven ' +
        'round trip.';
    var flown = Math.max(50, Math.min(2000, km));
    var r = MOON_RADIUS_M + flown * 1000;
    var periodH = 2 * Math.PI * Math.sqrt(r * r * r / MOON_MU) / 3600;
    var speedKmh = Math.sqrt(MOON_MU / r) * 3.6;
    return fmt(flown) + ' km · ' + fmtH(periodH) +
      ' h/loop · ' + fmt(speedKmh) + ' km/h · ' +
      fmt(2 * Math.PI * r / 1000) + ' km around.' +
      (flown !== km ? ' (typed ' + fmt(km) + ' km, flown clamped)' : '');
  }
  /* Planner verdict, plain. Reads the planner state the window
   * panel publishes (root.__universePlannerVerdict) or its DOM
   * text; never gates anything. */
  function plannerVerdictLine(st) {
    st = st || root.__universePlannerVerdict || null;
    if (!st && typeof document !== 'undefined') {
      var el = $('lcWindowPlannerText');
      var txt = el ? (el.textContent || '') : '';
      if (txt) {
        var cap = /capture day ([\d.]+)/i.exec(txt);
        var spl = /splash day ([\d.]+)/i.exec(txt);
        st = { state: 'result',
          verdict: /INCOMPLETE/i.test(txt) ? 'incomplete-budget'
            : /does NOT close/i.test(txt) ? 'does-not-close'
            : /closes/i.test(txt) ? 'closes' : 'unknown',
          captureDay: cap ? parseFloat(cap[1]) : null,
          splashDay: spl ? parseFloat(spl[1]) : null };
      }
    }
    if (!st || st.state === 'idle')
      return 'Planner: not checked — tap 🔥. Warnings only.';
    if (st.state === 'running') return 'Planner: checking…';
    if (st.state === 'unavailable')
      return '⚠ Planner unavailable — round trip unproven. ' +
        'Warnings only.';
    var days = (isFinite(st.captureDay)
        ? ' · capture day ' + (+st.captureDay).toFixed(1) : '') +
      (isFinite(st.splashDay)
        ? ' · splash day ' + (+st.splashDay).toFixed(1) : '');
    if (st.verdict === 'incomplete-budget' || st.wallBudgetHit)
      return '⚠ Planner: incomplete — closure unproven' + days +
        '. Launch/Hold stays yours.';
    if (st.verdict === 'closes' || st.feasible)
      return 'Planner: closes ✓' + days + '.';
    if (st.verdict === 'does-not-close' || st.state === 'result')
      return '⚠ Planner: does not close' + days +
        '. Launch/Hold stays yours.';
    return 'Planner: not checked yet — tap 🔥 for the window check.';
  }
  function parkingReadout(altKm) {
    var a = isFinite(altKm) ? Math.max(0, Math.min(1e7, altKm)) : 200;
    var v = orbitSpeed(a);
    var periodMin = 2 * Math.PI * (6371 + a) / (v / 1000) / 60;
    return fmt(a) + ' km up · ' + fmt(v) + ' m/s sideways · ' +
      periodMin.toFixed(0) + ' min per lap · ' +
      fmt(2 * Math.PI * (6371 + a)) + ' km around.' +
      (a < 150 ? ' ⚠ Very low — air drag pulls you down fast.' : '');
  }

  function build() {
    var grid = document.querySelector('.lcFlightGrid');
    if ($('wtSheet')) { /* already built: refresh, never duplicate */
      if (root.UniverseWalkthrough && root.UniverseWalkthrough.refresh)
        root.UniverseWalkthrough.refresh();
      return true;
    }
    if (!grid) return false; /* caller watches for the grid, retries */
    /* Paragraph walls out: every <small> explanation in Flight control
     * is replaced by the per-control info cards. Warning elements stay
     * in the DOM (app.js writes them) but are summarised, not shown raw. */
    grid.querySelectorAll('small').forEach(function (s) { s.style.display = 'none'; });

    var sheet = document.createElement('section');
    sheet.id = 'wtSheet'; sheet.hidden = true;
    sheet.setAttribute('aria-label', 'Flight setup walkthrough');
    sheet.innerHTML =
      '<div class="wt-head"><b id="wtTitle">Flight setup</b><button type="button" id="wtTools">Tools</button>' +
      '<span id="wtDots" aria-hidden="true"></span>' +
      '<button id="wtClose" type="button" aria-label="Close flight setup">✕</button></div>' +
      '<div id="wtStepTitle"></div><div id="wtBody"></div>' +
      '<div id="wtSummary" role="status"></div>' +
      '<div class="wt-nav"><button id="wtBack" type="button">‹ Back</button>' +
      '<button id="wtNext" type="button">Next ›</button></div>';
    document.body.appendChild(sheet);

    var card = document.createElement('div');
    card.id = 'wtInfo'; card.hidden = true; card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Explanation');
    card.innerHTML = '<button id="wtInfoClose" type="button" aria-label="Close explanation">✕</button>' +
      '<p id="wtInfoSimple"></p><p id="wtInfoScience"></p><p id="wtInfoMeta"></p>';
    document.body.appendChild(card);

    var stepEls = STEPS.map(function (step, i) {
      var el = document.createElement('div');
      el.className = 'wt-step'; el.dataset.step = i; el.hidden = i !== 0;
      $('wtBody').appendChild(el);
      return el;
    });
    stepEls.forEach(function (el, i) {
      if (i < mainSteps) el.dataset.main = '1';
    });
    /* root304 readouts: one entered value auto-prefills the
     * rest as live numbers (all inputs stay editable). */
    var readoutEls = {};
    [0,1,2,3,5,6,7,8,9,11].forEach(function (i) {
      var d = document.createElement('div');
      d.className = 'wt-readout'; d.id = 'wtRead' + i;
      d.setAttribute('role', 'status');
      stepEls[i].appendChild(d); readoutEls[i] = d;
    });
    var plannerLine = document.createElement('div');
    plannerLine.className = 'wt-readout wt-planner';
    plannerLine.id = 'wtPlannerVerdict';
    plannerLine.setAttribute('role', 'status');
    stepEls[12].appendChild(plannerLine);
    /* root304 lunar altitude free entry + presets. The native
     * lcLunarOrbit select remains the stored value (km, 0 =
     * ellipse); typing or a preset writes it and fires the
     * same input/change flight code already listens to. */
    var lunarFree = document.createElement('div');
    lunarFree.className = 'wt-lunar-free';
    lunarFree.innerHTML =
      '<label class="wt-lunar-label">Altitude (km) — 0 = ellipse' +
      '<input id="wtLunarOrbitKm" type="number" min="0" max="2000" ' +
      'step="10" inputmode="numeric" value="0"></label>' +
      '<div class="wt-presets" role="radiogroup" ' +
      'aria-label="Lunar orbit presets"></div>' +
      '<div class="wt-warnline" id="wtLunarWarn" role="status"></div>';
    stepEls[3].appendChild(lunarFree);
    var lunarPresetBtns = [0,50,100,300,1000,2000].map(function (km) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wt-radio wt-preset';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.dataset.km = String(km);
      b.innerHTML = '<span class="wt-radio-dot" aria-hidden="true"></span><span></span>';
      b.lastChild.textContent = km === 0 ? 'Ellipse' : fmt(km) + ' km';
      b.addEventListener('click', function () { setLunarOrbitKm(km); });
      lunarFree.querySelector('.wt-presets').appendChild(b);
      return b;
    });
    function setLunarOrbitKm(km) {
      var ctl = $('lcLunarOrbit'); if (!ctl) return;
      var v = isFinite(km) ? String(Math.max(0, km)) : '0';
      if (ctl.tagName === 'SELECT' && ctl.options) {
        var found = false;
        for (var i = 0; i < ctl.options.length; i++)
          if (ctl.options[i].value === v) found = true;
        if (!found) {
          var opt = document.createElement('option');
          opt.value = v; opt.textContent = 'Circular ' + v + ' km';
          ctl.appendChild(opt);
          if (ctl.options && ctl.options.push) { /* fake DOM */
            var dup = false;
            for (var j = 0; j < ctl.options.length; j++)
              if (ctl.options[j].value === v) dup = true;
            if (!dup) ctl.options.push(
              { value: v, textContent: opt.textContent, disabled: false });
          }
        }
      }
      if (ctl.value !== v) {
        ctl.value = v;
        ctl.dispatchEvent(new Event('input', { bubbles: true }));
        ctl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      syncLunarFree(); summary(); syncRadios();
    }
    function syncLunarFree() {
      var km = num('lcLunarOrbit', 0);
      var inp = $('wtLunarOrbitKm');
      if (inp && document.activeElement !== inp)
        inp.value = String(km);
      lunarPresetBtns.forEach(function (b) {
        var on = Number(b.dataset.km) === km;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
    }
    var lunarKmInput = $('wtLunarOrbitKm');
    if (lunarKmInput) lunarKmInput.addEventListener('input', function () {
      var v = parseFloat(lunarKmInput.value);
      setLunarOrbitKm(isFinite(v) ? v : 0);
    });
    /* Summary i: full judgement behind the short line. */
    var summaryWrap = $('wtSummary');
    if (summaryWrap && summaryWrap.parentElement) {
      var sumInfo = document.createElement('button');
      sumInfo.type = 'button'; sumInfo.className = 'wt-i wt-summary-i';
      sumInfo.textContent = 'i';
      sumInfo.setAttribute('aria-label',
        'What does this mean? — full mission judgement');
      sumInfo.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        openInfo('lcDesignerVerdict', sumInfo);
      });
      summaryWrap.parentElement.insertBefore(sumInfo,
        summaryWrap.nextSibling || null);
    }
    /* Arrival note: honest per-destination status inside Step 4. */
    var arrivalNote = document.createElement('p');
    arrivalNote.id = 'wtArrivalNote'; arrivalNote.className = 'wt-note';
    stepEls[3].appendChild(arrivalNote);
    /*242 laneF designer panel (step 5): live physics rows with
     * tiny-i each, any-mission map, prefill button. Inline
     * styles only — no stylesheet edit, concurrent lanes own
     * style.css. Selected vehicle/spacecraft/destination are
     * named here and chosen with unmistakable radios/dropdowns
     * in Steps 1-2. */
    var designerPanel = document.createElement('div');
    designerPanel.id = 'wtDesigner';
    designerPanel.style.cssText = 'grid-column:1/-1;position:relative;' +
      'border:1px solid rgba(125,211,252,.45);border-radius:12px;' +
      'padding:4px 10px;background:rgba(10,18,36,.85)'; /* root306-map: reclaim for taller map */
    designerPanel.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px">' +
      '<b style="flex:1;font-size:15px">Your design</b>' +
      '<button type="button" id="wtDesignerPrefill" ' +
      'style="min-height:44px;border-radius:10px;border:1px solid ' +
      'rgba(125,211,252,.6);background:#0f2a44;color:#bae6fd;' +
      'font-weight:700;font-size:12px;padding:6px 10px;cursor:pointer">' +
      '↺ Prefill</button></div>' +
      '<div id="wtDesignerHead" style="font-size:12px;color:#cbd5e1;' +
      'line-height:1.35;margin:0"></div>' + /* root306-map */
      '<div id="wtDesignerRows"></div>' +
      /* root306-map: 56px crushed drawMission (verdict/Δv lines
       * printed over Earth/target/parking labels, root305 step13
       * pixels). 100px is the smallest height whose label boxes
       * clear each other for Moon/Earth/Mars/manual; space is
       * reclaimed from panel/row padding in this panel only, so
       * Review stays zero-scroll at 375x640. */
      '<canvas id="wtDesignerMap" aria-label="2D flight map of your designed mission" ' +
      'style="width:100%;height:100px;display:block;border-radius:10px;' +
      'margin-top:2px"></canvas>' +
      /* root306-map: verdict is drawn in the canvas and row 1;
       * this stays as screen-reader status only (no layout
       * height) so Mars Review (longest rows) stays zero-scroll
       * with the 100px map. */
      '<div id="wtDesignerMapLabel" role="status" style="position:absolute;' +
      'width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);' +
      'white-space:nowrap"></div>';
    stepEls[12].appendChild(designerPanel); /* root304 Review */
    var designerRowEls = ['lcDesignerVerdict', 'lcDesignerMass',
      'lcDesignerDv', 'lcDesignerHeat'].map(function (infoId) {
      var row = document.createElement('div');
      row.style.cssText = 'position:relative;font-size:13px;' + /* root306-map */
        'line-height:1.25;padding:1px 40px 1px 0;color:#e2e8f0'; /* root306-map */
      var span = document.createElement('span');
      row.appendChild(span);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wt-i'; b.textContent = 'i';
      b.setAttribute('aria-label', 'What does this mean? — ' + infoId);
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); openInfo(infoId, b);
      });
      row.appendChild(b);
      $('wtDesignerRows').appendChild(row);
      return span;
    });
    var designerMapInfo = document.createElement('button');
    designerMapInfo.type = 'button'; designerMapInfo.className = 'wt-i';
    designerMapInfo.textContent = 'i';
    designerMapInfo.style.cssText = 'position:absolute;top:auto;right:6px;bottom:6px'; /* root306-map */
    designerMapInfo.setAttribute('aria-label',
      'What does this mean? — flight map');
    designerMapInfo.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      openInfo('lcDesignerMap', designerMapInfo);
    });
    designerPanel.appendChild(designerMapInfo);
    var designerHeadInfo = document.createElement('button');
    designerHeadInfo.type = 'button'; designerHeadInfo.className = 'wt-i';
    designerHeadInfo.textContent = 'i';
    designerHeadInfo.style.cssText = 'position:relative;flex:0 0 auto';
    designerHeadInfo.setAttribute('aria-label',
      'What does this mean? — design your spacecraft');
    designerHeadInfo.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      openInfo('lcDesigner', designerHeadInfo);
    });
    var designerHeadRow = designerPanel.children &&
      designerPanel.children[0];
    if (designerHeadRow && designerHeadRow.insertBefore)
      designerHeadRow.insertBefore(designerHeadInfo,
        $('wtDesignerPrefill'));
    var applyingDesigner = false;
    function designerFlying() {
      if (document.body.classList.contains('mission-orbit')) return true;
      var live = null;
      try { live = root.__universeGuidedLive &&
        root.__universeGuidedLive(); } catch (e) {}
      return !!(live && live.phase && live.phase !== 'pad');
    }
    function applyDesignerDefaults(dest, forceVehicle) {
      var d = designerDefaults(dest || val('lcMissionDestination') ||
        'earth', forceVehicle ? null : val('lcVehicle'));
      var set = function (id, value) {
        var e = $(id);
        if (e && String(e.value) !== String(value)) {
          e.value = value;
          e.dispatchEvent(new Event('input', { bubbles: true }));
          e.dispatchEvent(new Event('change', { bubbles: true }));
        }
      };
      applyingDesigner = true;
      try {
        /* root293: Step-1 choices survive a Step-2 destination
         * prefill; only the explicit Prefill button forces them. */
        if (forceVehicle || !val('lcVehicle'))
          set('lcVehicle', d.vehicle);
        if (forceVehicle || !val('lcSpacecraft'))
          set('lcSpacecraft', d.spacecraft);
        set('lcPayload', d.capsuleKg);
        set('lcDragonFuel', d.kitKg);
        set('lcHeatShield', d.shield);
        set('lcReserve', d.reserveT);
        set('lcTargetAlt', d.targetAltKm);
        set('lcTargetInc', d.targetIncDeg);
      } finally { applyingDesigner = false; }
      return d;
    }
    function renderDesigner(p) {
      if (!designerPanel) return;
      p = p || fuelPlan();
      var q = designerPlan(p);
      var vehName = p.vehicle === 'falcon-heavy'
        ? 'Heavy' : 'Falcon 9';
      $('wtDesignerHead').textContent = vehName + ' · ' +
        (p.craft && p.craft.name
          ? p.craft.name.replace(/ \(real\)$/, '') : p.spacecraft) +
        ' · ' + destinationFor(p.dest).name +
        '. Warnings never block launch.';
      var rows = [ /* root304 short; full rows in tiny-i */
        'Realisable ' + (q.realisable ? '✓ Yes' : '⚠ No') +
          ' — ' + q.reason.split(' — ')[0].split(';')[0],
        'Flown ' + fmt(q.flownKg) + ' kg · liftoff ' +
          fmt(q.liftoffKg) + ' kg · thrust/weight ' +
          (isFinite(q.tw) ? q.tw.toFixed(2) : '—'),
        'Δv ' + fmt(q.dvAvailMps) +
          (q.dvStageMps ? ' + stage 2 ' + fmt(q.dvStageMps) : '') +
          ' / needed ' + fmt(q.dvNeededMps) + ' m/s · margin ' +
          (q.dvMarginMps == null ? '—'
            : (q.dvMarginMps >= 0 ? '+' : '') + fmt(q.dvMarginMps)),
        (q.heat.loadMJm2 == null
          ? 'Entry heat unpriced · shield ' +
            fmt(q.heat.capacityMJm2) + ' MJ/m²'
          : 'Entry heat ~' + fmt(q.heat.loadMJm2) + ' / shield ' +
            fmt(q.heat.capacityMJm2) + ' MJ/m² ' +
            (q.heat.survives ? '✓' : '⚠ too thin')) +
          ' · Reserve ' + fmt(q.reserveT) + ' t/core'];
      designerRowEls.forEach(function (span, i) {
        span.textContent = rows[i];
        span.style.color = i === 0
          ? (!q.realisable ? '#fca5a5'
            : q.reserveRecoveryWarn ? '#fdba74' : '#6ee7b7') : '';
        span.style.fontWeight = i === 0 ? '700' : '';
      });
      var M = root.UniverseTrajectoryMap;
      var g = M && M.missionGeometry ? M.missionGeometry({
        destination: p.dest,
        targetName: destinationFor(p.dest).name.replace(/ orbit$/, ''),
        dvAvailableMps: q.dvAvailMps, dvStageMps: q.dvStageMps,
        dvNeededMps: q.dvNeededMps,
        dvDepartureMps: q.dvDepartureMps,
        parkingAltKm: q.targetAltKm, liftOk: q.liftOk }) : null;
      var canvas = $('wtDesignerMap');
      if (g && canvas && M.drawMission) {
        var dpr = Math.min(2, root.devicePixelRatio || 1);
        var w = canvas.clientWidth || 340, h = 100; /* root306-map: matches canvas style height */
        if (canvas.width !== Math.round(w * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        var ctx = canvas.getContext('2d');
        if (ctx) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          M.drawMission(ctx, w, h, g); }
        $('wtDesignerMapLabel').textContent = g.verdict + '.';
        $('wtDesignerMapLabel').style.color =
          g.reachable ? '#6ee7b7' : '#fdba74';
      }
      root.__universeDesignerPlan = q;
      return q;
    }
    $('wtDesignerPrefill').addEventListener('click', function () {
      applyDesignerDefaults(null, true);
      refresh();
    });
    /* Tranche C: adopt every step control not yet in its step.
     * Build was one-shot: a control absent at load (or moved back
     * out by app wiring) was missing from the sheet forever, with
     * no tiny i. Refresh re-adopts; originals move with their
     * listeners, without duplicate IDs. */
    /*242 laneE: create the orbit-count controls if the shell
     * does not carry them yet (parent integration may add them
     * to the shell; existing controls are used as-is, never
     * duplicated). The select is the source of truth, radios
     * are the visible selected state, guidance reads the
     * published count. */
    function ensureLunarOrbitControls() {
      var host = document.querySelector('.lcFlightGrid') ||
        stepEls[3];
      if (!$('lcLunarOrbits')) {
        var lab = document.createElement('label');
        lab.textContent =
          'Moon loops before return';
        var sel = document.createElement('select');
        sel.id = 'lcLunarOrbits';
        if (!sel.options) sel.options = []; /* fake-DOM/plain select */
        [['1', '1 orbit'], ['3', '3 orbits'],
         ['6', '6 orbits'], ['custom', 'Custom']].forEach(
          function (o) {
            var opt = document.createElement('option');
            opt.value = o[0]; opt.textContent = o[1];
            if (o[0] === '1') opt.selected = true;
            sel.appendChild(opt);
            if (sel.options && sel.options.push &&
                !sel.options.some(function (x) {
                  return x.value === o[0]; }))
              sel.options.push({ value: o[0], textContent: o[1],
                disabled: false });
          });
        lab.appendChild(sel); host.appendChild(lab);
      }
      if (!$('lcLunarOrbitsCustom')) {
        var lab2 = document.createElement('label');
        lab2.textContent = 'Custom lunar orbits (1–30)';
        lab2.style.gridColumn = '1 / -1';
        lab2.style.alignItems = 'center'; lab2.style.gap = '8px';
        lab2.style.flexDirection = 'row';
        var inp = document.createElement('input');
        inp.id = 'lcLunarOrbitsCustom'; inp.type = 'number';
        inp.min = '1'; inp.max = '30'; inp.step = '1';
        inp.value = '3'; inp.setAttribute('inputmode', 'numeric');
        inp.style.minHeight = '36px'; inp.style.padding = '4px 8px';
        inp.style.flex = '1'; inp.style.width = 'auto';
        lab2.appendChild(inp); host.appendChild(lab2);
      }
    }
    function adoptControls() {
      var g = document.querySelector('.lcFlightGrid');
      if (g) g.querySelectorAll('small').forEach(function (s) { s.style.display = 'none'; });
      ensureLunarOrbitControls();
      STEPS.forEach(function (step, i) {
        step.ids.forEach(function (id) {
          var ctl = $(id); if (!ctl) return;
          if (!stepEls[i].contains(ctl)) {
            var host = ctl.closest('label') || ctl;
            stepEls[i].appendChild(host);
            addInfo(host, id);
          }
          enhanceSelect(ctl);
          if (id === 'lcAbortBtn' && !ctl.dataset.wtAbort) {
            ctl.dataset.wtAbort = '1';
            ctl.addEventListener('click', function () { close(); });
          }
        });
      });
      /* root304 order: control, then free-entry/readout. */
      var lunarCtl = $('lcLunarOrbit');
      if (lunarCtl && lunarCtl.closest('label'))
        lunarCtl.closest('label').classList.add('wt-lunar-host');
      Object.keys(readoutEls).forEach(function (k) {
        if (k !== '3') stepEls[k].appendChild(readoutEls[k]);
      });
      stepEls[3].appendChild(lunarFree);
      stepEls[3].appendChild(readoutEls[3]);
      stepEls[12].appendChild(plannerLine);
      if (!stepEls[3].contains(arrivalNote)) stepEls[3].appendChild(arrivalNote);
      /*242 laneF designer panel stays after the editable fields*/
      if (designerPanel && stepEls[4].lastChild !== designerPanel)
        stepEls[12].appendChild(designerPanel); /* root304 Review */
      syncLabVisibility();
    }
    /* deep-local-115 panel reachable: lab bubbles are hidden ONLY
     * while the sheet is open (their controls live in the steps
     * then). adoptControls() runs on every refresh — including
     * external-change/API refreshes after Done — and unconditionally
     * re-hid lcFx/lcReturnLab, stranding the Return panel hidden
     * for the rest of the flight with no way back. Sheet state is
     * the single owner now: closed sheet => bubbles reachable. */
    function syncLabVisibility() {
      ['lcFx','lcReturnLab'].forEach(function(id){
        var el=$(id); if(el) el.hidden = !sheet.hidden;
      });
    }
    adoptControls();
    $('wtTools').onclick=function(){show(cur<mainSteps?mainSteps:0);};
    function addInfo(host, id) {
      if (!Object.prototype.hasOwnProperty.call(INFO, id) || host.querySelector('.wt-i')) return; /* deep-local-98: INFO['constructor'] inherited */
      /* A button host (Stage / Abort / Auto throttle / Continue) must
         not contain the i button: nested interactive elements are
         invalid and screen readers drop one of them. Wrap it. */
      var wrap = host;
      if (host.tagName === 'BUTTON' && host.parentElement) {
        wrap = document.createElement('div');
        wrap.className = 'wt-btnwrap';
        host.parentElement.insertBefore(wrap, host);
        wrap.appendChild(host);
      }
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wt-i'; b.textContent = 'i';
      var name = '';
      wrap.childNodes.forEach(function (n) {
        if (n.nodeType === 3) name += n.textContent;
      });
      if (!name.trim() && host.tagName === 'BUTTON')
        name = host.getAttribute('aria-label') || host.textContent;
      b.setAttribute('aria-label',
        'What does this do?' + (name.trim() ? ' — ' + name.trim() : ''));
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); openInfo(id, b);
      });
      wrap.appendChild(b);
    }
    var infoReturnFocus = null, infoId = null;
    /*163*/
    function topicRecord(id) {
      if (!EV) return null;
      var live = null;
      try { live = root.__universeGuidedLive && root.__universeGuidedLive(); } catch (e) {}
      var snap = live && live.snap ? live.snap : SPINE.snapshot({});
      var extra = (live && live.extra) || { targetAltKm: num('lcTargetAlt', 200) };
      var topic = id === 'lcDvRem' ? 'fuel-dv' : id === 'lcAlt' ? 'altitude'
        : id === 'trajectory-map' ? 'plane-window' : id;
      var rec = EV.teaching(snap, topic, extra);
      var item = EV.itemById(id);
      return { simple: (item && item.simple) || rec.simple,
        science: EV.validateRecord(rec, snap, extra).ok ? rec.text
          : 'Unknown — failed validation, no number shown.',
        meta: (rec.formula ? rec.formula + ' · ' : '') +
          'Assumes: ' + rec.assumptions + ' Limits: ' + rec.limits +
          ' · ' + rec.claimKind };
    }
    function renderInfo(id) {
      if (Object.prototype.hasOwnProperty.call(INFO, id)) {
        $('wtInfoSimple').textContent = INFO[id][0];
        $('wtInfoScience').textContent = validatedScience(id);
        $('wtInfoMeta').textContent = evidenceMeta(id);
        return true;
      }
      var rec = topicRecord(id); if (!rec) return false;
      $('wtInfoSimple').textContent = rec.simple;
      $('wtInfoScience').textContent = rec.science;
      $('wtInfoMeta').textContent = rec.meta;
      return true;
    }
    function openInfo(id, fromBtn) {
      if (!renderInfo(id)) return;
      infoId = id;
      card.hidden = false; document.body.classList.add('wt-info-open');
      infoReturnFocus = fromBtn || null;
      var closeBtn = $('wtInfoClose');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
    /* Tranche C: science was computed once at tap time; a
     * destination/vehicle/settings change under the open card
     * (preset, chooser, restore) left stale numbers on screen. */
    function refreshInfo() {
      if (card.hidden || !infoId) return;
      renderInfo(infoId);
    }
    function closeInfo() {
      if (card.hidden) return;
      infoId = null;
      card.hidden = true; document.body.classList.remove('wt-info-open');
      if (infoReturnFocus && document.contains(infoReturnFocus))
        infoReturnFocus.focus({ preventScroll: true });
      infoReturnFocus = null;
    }
    $('wtInfoClose').onclick = closeInfo;
    document.addEventListener('pointerdown', function (e) {
      if (!card.hidden && !card.contains(e.target) && !(e.target.classList && e.target.classList.contains('wt-i'))) closeInfo();
    }, true);

    var cur = 0;
    function renderReadouts(p, q) {
      var set = function (i, txt) {
        if (readoutEls[i]) readoutEls[i].textContent = txt;
      };
      set(0, p.craft.name + ' · ' + p.craft.engine + ' · thrust ' +
        fmt(p.craft.thrustN) + ' N · Isp ' + p.craft.ispS +
        ' s · tank ' + fmt(p.capacityKg) + ' kg. Mass/fuel ' +
        'prefilled — edit later steps freely.');
      set(1, p.vehicle === 'falcon-heavy'
        ? '3 cores · 27 engines · Reserve prefilled ' +
          fmt(p.reserveT) + ' t/core for ' +
          destinationFor(p.dest).name + '.'
        : '1 core · 9 engines · Reserve prefilled ' +
          fmt(p.reserveT) + ' t. Earth orbit ship; Moon/Mars ' +
          'warns — physics decides.');
      set(2, destinationFor(p.dest).name +
        ' — proven design prefilled (mass, fuel, shield, ' +
        'reserve, parking). Every value stays editable.');
      set(3, lunarOrbitReadout(p.lunarOrbitKm));
      var lw = $('wtLunarWarn');
      if (lw) lw.textContent = p.dest === 'moon'
        ? lunarAltitudeWarning(p.lunarOrbitKm, p) : '';
      set(5, parkingReadout(p.targetAltKm));
      var planeDv = 2 * orbitSpeed(p.targetAltKm) *
        Math.sin(Math.max(0, 28.6084 - p.targetIncDeg) *
          Math.PI / 360);
      set(6, fmt(p.targetIncDeg) + '° tilt · pad latitude ' +
        '28.6° is free' + (planeDv > 1
          ? ' · plane change ≈' + fmt(planeDv) + ' m/s extra ⚠'
          : ' · no plane-change cost ✓') + '.');
      set(7, 'Flown ' + fmt(p.flown) + ' kg (dry ' + fmt(p.dry) +
        ' + fuel ' + fmt(p.fuel) + ') · Δv ' + fmt(p.dv) +
        ' m/s · thrust/weight ' +
        (isFinite(q.tw) ? q.tw.toFixed(2) : '—') +
        (q.dvMarginMps != null && q.dvMarginMps < 0
          ? ' · ⚠ short ' + fmt(-q.dvMarginMps) + ' m/s'
          : ' · margin ' + (q.dvMarginMps == null ? '—'
            : '+' + fmt(q.dvMarginMps) + ' m/s ✓')));
      set(8, q.heat.loadMJm2 == null
        ? 'Shield ' + fmt(q.heat.capacityMJm2) +
          ' MJ/m² · entry heat unpriced for this return ⚠'
        : 'Entry ~' + fmt(q.heat.loadMJm2) + ' / shield ' +
          fmt(q.heat.capacityMJm2) + ' MJ/m² ' +
          (q.heat.survives ? '✓ survives' : '⚠ too thin'));
      set(9, 'Reserve ' + fmt(p.reserveT) + ' t/core kept to ' +
        'land the booster(s). More reserve = safer landing, ' +
        'less lift.');
      set(11, p.guidance === 'manual'
        ? 'Manual: your throttle/pitch, physics decides ⚠'
        : 'Autopilot flies the maths; you can take over ' +
          'any time.');
      if (plannerLine) plannerLine.textContent =
        plannerVerdictLine();
      syncLunarFree();
    }
    function summary() {
      publishLunarOrbits(); /*242 laneE guidance reads this */
      var p = fuelPlan();
      var r = summaryText(p);
      /* root304: short line on the sheet, full judgement in
       * title + summary i. Warn amber, never blocks. */
      $('wtSummary').textContent = shortSummaryText(p, r);
      $('wtSummary').title = r.line;
      $('wtSummary').classList.toggle('wt-warn', r.warn);
      var q = renderDesigner(p); /*242 laneF every edit reprices*/
      renderReadouts(p, q || designerPlan(p));
    }
    function visibleSteps() {
      var moon = val('lcMissionDestination') === 'moon';
      var out = [];
      for (var i = 0; i < mainSteps; i++)
        if (moon || (i !== 3 && i !== 4)) out.push(i);
      return out;
    }
    function stepBy(dir) {
      if (cur >= mainSteps) { show(cur + dir); return; }
      var vis = visibleSteps(), at = vis.indexOf(cur);
      if (at < 0) at = dir > 0 ? 2 : 5;
      var next = vis[at + dir];
      if (next == null) { if (dir > 0) close(); return; }
      show(next);
    }
    function show(i) {
      /* deep-local-93: show(NaN) set cur=NaN, hid every step and
       * threw on STEPS[NaN].title — sheet dead until reload. */
      if (!isFinite(i)) i = cur;
      cur = Math.max(0, Math.min(STEPS.length - 1, Math.floor(i)));
      stepEls.forEach(function (el, j) { el.hidden = j !== cur; });
      var tools=cur>=mainSteps,first=tools?mainSteps:0,last=tools?STEPS.length:mainSteps;
      $('wtTitle').textContent=stepTitle(cur);
      $('wtTools').textContent=tools?'Setup':'Tools';
      var vis = visibleSteps();
      $('wtStepTitle').textContent = tools
        ? 'Tools ' + (cur-first+1) + ' of ' + (last-first)
        : 'Step ' + (vis.indexOf(cur)+1) + ' of ' + vis.length;
      $('wtDots').innerHTML = STEPS.slice(first,last).map(function (_, j) {
        return '<span class="wt-dot' + (j+first === cur ? ' on' : '') + '"></span>';
      }).join('');
      $('wtBack').disabled = tools ? cur === first
        : vis.indexOf(cur) <= 0;
      $('wtNext').textContent = cur === mainSteps - 1 || cur === STEPS.length - 1 ? 'Done ✓' : 'Next ›';
      arrivalNote.textContent = destination().note +
        ' Heat shield, capsule, kit fuel and reserve are edited ' +
        'together in the next step, Design your spacecraft.';
      arrivalNote.hidden = true; /* root304 short readout replaces note wall; full note in i */
      var hideSum = cur === 3 || cur === 4 || cur === 12;
      $('wtSummary').style.display = hideSum ? 'none' : '';
      var sumI = document.querySelector('.wt-summary-i');
      if (sumI) sumI.style.display = hideSum ? 'none' : '';
      refreshRadios();
      syncRadios();
      /* Lunar orbit choice only matters for the Moon; other
       * destinations get their own arrival title/note above. */
      var marsProfile=$('lcMarsProfile');
      if(marsProfile) marsProfile.style.display=val('lcMissionDestination')==='mars'?'':'none';
      var lunar = $('lcLunarOrbit'), isMoon = val('lcMissionDestination') === 'moon';
      if (lunar && lunar.closest('label')) lunar.closest('label').style.display = isMoon ? '' : 'none';
      /*242 laneE orbit-count choice: Moon only; custom numeric
       * row only when Custom is selected (zero-scroll fit). */
      var orbits = $('lcLunarOrbits');
      if (orbits && orbits.closest('label'))
        orbits.closest('label').style.display = isMoon ? '' : 'none';
      var orbitsCustom = $('lcLunarOrbitsCustom');
      if (orbitsCustom && orbitsCustom.closest('label')) {
        orbitsCustom.closest('label').style.flexDirection = 'row';
        orbitsCustom.closest('label').style.display =
          isMoon && val('lcLunarOrbits') === 'custom' ? 'flex' : 'none';
      }
      var shieldCtl = $('lcHeatShield');
      if (shieldCtl && shieldCtl.closest('label')) shieldCtl.closest('label').style.gridColumn = isMoon ? '' : '1 / -1';
      summary();
    }
    /* Owner bug 2026-12-15: after tapping Done, the sheet redisplayed
     * mid-flight several times (separation opened the Fuel step over
     * the ascent, then arrival and return opened theirs). Done — and
     * ✕, and toggling the ✈ icon shut — dismisses the walkthrough for
     * the whole flight. It reopens only on the user's own tap, or as
     * fresh prelaunch setup when Simulation is entered again. No
     * flight phase ever redisplays it. */
    var dismissedForFlight = false;
    /* Tranche C refresh: structural sync (late controls adopted,
     * radio pills rebuilt on option change, ✈/eye attached if
     * they arrived late) + live re-price (title, arrival note,
     * lunar visibility, summary, open info card all recomputed
     * from current inputs). Runs on open, sheet change, external
     * change, Simulation re-entry (via open) and API call — so
     * programmatic destination/vehicle/settings rewrites (Moon
     * preset, settings restore, chooser) never show stale. */
    /* deep-local-163: tiny italic i beside every HUD item. */
    function attachHudInfo() {
      document.querySelectorAll('#launchTel > div').forEach(function (row) {
        var dd = row.querySelector('dd'), dt = row.querySelector('dt');
        if (!dd || !dt || dt.querySelector('.wt-i')) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'wt-i wt-hud-i'; b.textContent = 'i';
        b.setAttribute('aria-label', 'What does this mean? — ' + dt.textContent.trim());
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation(); openInfo(dd.id, b);
        });
        dt.appendChild(b);
      });
    }
    function refresh(step) {
      adoptControls();
      attachHudInfo();
      attachLab();
      attachEye();
      show(typeof step === 'number' ? step : cur);
      refreshInfo();
    }
    function open(step) {
      sheet.hidden = false;
      document.body.classList.add('wt-open');
      syncLabVisibility(); /* deep-local-115 */
      refresh(typeof step === 'number' ? step : cur);
    }
    function close() {
      dismissedForFlight = true;
      infoId = null;
      sheet.hidden = true; card.hidden = true; document.body.classList.remove('wt-info-open');
      syncLabVisibility(); /* deep-local-111/115 return bubble live after Done, refresh-proof */
      document.body.classList.remove('wt-open');
    }
    $('wtBack').onclick = function () { stepBy(-1); };
    $('wtNext').onclick = function () {
      if(cur===mainSteps-1||cur===STEPS.length-1){close();} /* deep-local-111 Done preserves HUD state */
      else stepBy(1);
    };
    $('wtClose').onclick = close;
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!card.hidden) { e.preventDefault(); e.stopPropagation(); closeInfo(); }
      else if (!sheet.hidden) { e.preventDefault(); close(); }
    }, true);
    sheet.addEventListener('input', function () { summary(); syncRadios(); refreshInfo(); });
    sheet.addEventListener('change', function (e) {
      /*242 laneF auto-prefill: picking a destination prelaunch
       * fills the proven design for it (editable after). In
       * flight a destination change is a retarget — never
       * clobber the flown ship's design. */
      if (!applyingDesigner && e.target &&
          e.target.id === 'lcMissionDestination' &&
          !designerFlying())
        applyDesignerDefaults(e.target.value);
      /* root304 mission builder: one pick prefills the rest,
       * all editable after. Spacecraft pick sets its real
       * capsule mass + tank fuel; rocket pick re-prefills the
       * reserve for the chosen destination. Prelaunch only —
       * in flight these are the flown ship, never clobbered. */
      if (!applyingDesigner && e.target && !designerFlying() &&
          (e.target.id === 'lcSpacecraft' ||
           e.target.id === 'lcVehicle')) {
        var setF = function (id, value) {
          var el = $(id);
          if (el && String(el.value) !== String(value)) {
            el.value = value;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        };
        applyingDesigner = true;
        try {
          if (e.target.id === 'lcVehicle') {
            setF('lcReserve', designerDefaults(
              val('lcMissionDestination') || 'earth',
              e.target.value).reserveT);
          } else if (e.target.value === 'crew-dragon') {
            setF('lcPayload', 12519);
            setF('lcDragonFuel', designerDefaults(
              val('lcMissionDestination') || 'earth',
              val('lcVehicle')).kitKg);
          } else {
            var craft = (root.UniverseVehicles &&
              root.UniverseVehicles.get &&
              root.UniverseVehicles.get(e.target.value)) || {};
            if (isFinite(craft.dryFloorKg))
              setF('lcPayload', craft.dryFloorKg);
            if (isFinite(craft.propellantCapacityKg))
              setF('lcDragonFuel', craft.propellantCapacityKg);
          }
        } finally { applyingDesigner = false; }
      }
      refresh(); setTimeout(syncRadios, 0);
    });

    /* The ✈️ flight-control icon opens the walkthrough instead of the
     * old scrolling panel. The details element stays for app wiring;
     * its grid is now empty and never shown. Tranche C: attach is
     * retryable from refresh() if the lab/eye arrive after build. */
    var labAttached = false, eyeAttached = false;
    function attachLab() {
      var lab = $('lcFlightLab');
      if (!lab || labAttached) return;
      labAttached = true;
      lab.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        sheet.hidden ? open(dismissedForFlight ? mainSteps : 0) : close();
      }, true);
    }
    attachLab();

    /* Eye-cycle position dots: icon only, no view name. */
    function attachEye() {
    var eye = $('lcCamEye');
    if (eye && root.UniverseLaunchCam && !eyeAttached) {
      eyeAttached = true;
      var dots = document.createElement('span');
      dots.className = 'wt-eye-dots'; dots.setAttribute('aria-hidden', 'true');
      eye.appendChild(dots);
      var dotsKey = '';
      var syncDots = function () {
        var inOrbit = document.body.classList.contains('mission-orbit');
        var views = inOrbit ? (root.UniverseLaunchCam.DESTINATION_VIEWS || root.UniverseLaunchCam.VIEWS) : root.UniverseLaunchCam.VIEWS;
        if (!views || !views.length) return; /* Tranche C: no view list, no throw in launchingTick */
        var mode = inOrbit ? (root.__destinationEyeStop || 'observer') : root.UniverseLaunchCam.mode(); /* batch68 dots follow destination cycle after handoff */
        /* deep-local-91: launchingTick runs on every body-class
         * mutation; rebuilding the dots' innerHTML + aria-label
         * each time churned DOM through flight for an unchanged
         * view. Same dots, written only when view/mode changes. */
        var key = (inOrbit ? 'o:' : 'l:') + mode + ':' + views.length;
        if (key === dotsKey) return;
        dotsKey = key;
        dots.innerHTML = views.map(function (v) {
          return '<span class="wt-eye-dot' + (v === mode ? ' on' : '') + '"></span>';
        }).join('');
        eye.setAttribute('aria-label', 'Camera — ' + mode + ' view, tap to switch'); /* batch128 */
      };
      eye.addEventListener('click', function () { setTimeout(syncDots, 0); });
      root.__syncEyeDots = syncDots; /* batch128 programmatic resync */
      syncDots();
    }
    }
    attachEye();

    /* Prelaunch setup only: entering Simulation opens step 1 once.
     * Flight phases (separation, parking/departure, capture, entry)
     * never reopen or step-jump the sheet mid-flight — the owner
     * reaches departure/arrival setup with the ✈ icon when he wants
     * it. Leaving and re-entering Simulation is a fresh setup, so
     * the dismissal resets there and only there. */
    var wasLaunching = false;
    /* batch46: event-driven, no 1s poll forever */
    function launchingTick(){
      var launching = document.body.classList.contains('launching');
      if (launching && !wasLaunching && !dismissedForFlight) { syncRadios(); open(0); } /* batch67 Done survives launching edges */
      if (!launching && wasLaunching) { close(); dismissedForFlight = false;
        if (guided) { guided.resetForNewFlight(); guideIdx = 0; guideStrip.hidden = true; } } /* fresh setup next entry only */
      if (typeof renderGuide === 'function') renderGuide();
      wasLaunching = launching;
      if (root.__syncEyeDots) root.__syncEyeDots(); /* batch128 SECO/return resync */
    }
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(launchingTick).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } else setInterval(launchingTick, 1000);
    /* Tranche C: a change fired outside the sheet (destination
     * chooser, Moon preset, settings restore dispatching change)
     * refreshes the open sheet/info card; sheet-internal changes
     * already refresh via the sheet listener above. */
    document.addEventListener('change', function (e) {
      if ((!sheet.hidden || !card.hidden) && !(e.target && sheet.contains(e.target))) refresh();
    });
    document.addEventListener('input', function (e) {
      if ((!sheet.hidden || !card.hidden) && !(e.target && sheet.contains(e.target))) {
        summary(); syncRadios(); refreshInfo();
      }
    });

    /*163*/
    var guided = EV ? EV.createGuided() : null;
    var guideIdx = 0;
    var guideBubble = document.createElement('button');
    guideBubble.id = 'wtGuideBubble'; guideBubble.type = 'button';
    guideBubble.textContent = '🎓';
    guideBubble.setAttribute('aria-label', 'Guided predict-fly-compare');
    guideBubble.setAttribute('aria-expanded', 'false');
    var guideStrip = document.createElement('section');
    guideStrip.id = 'wtGuide'; guideStrip.hidden = true;
    guideStrip.setAttribute('aria-label', 'Guided predict-fly-compare');
    guideStrip.innerHTML =
      '<div class="wt-guide-head"><b id="wtGuideQ"></b>' +
      '<button type="button" class="wt-i wt-guide-i" id="wtGuideInfo" aria-label="What does this mean?">i</button></div>' +
      '<div id="wtGuideOpts" role="radiogroup" aria-label="Your prediction"></div>' +
      '<div id="wtGuideCompare" role="status"></div>' +
      '<div class="wt-guide-nav"><button type="button" id="wtGuideNext">Next ›</button>' +
      '<button type="button" id="wtGuideDone">Done ✓</button></div>';
    document.body.appendChild(guideBubble);
    document.body.appendChild(guideStrip);
    var guideSig = null;
    function renderGuide() {
      if (!guided) { guideBubble.hidden = true; guideStrip.hidden = true; return; }
      /* laneD229: aria-expanded follows every hide path (Done,
       * dismiss, launching edge), not only the bubble tap. */
      guideBubble.setAttribute('aria-expanded', String(!guideStrip.hidden));
      var st = guided.state();
      guideBubble.hidden = st.dismissed ||
        !document.body.classList.contains('launching');
      if (st.dismissed) guideStrip.hidden = true;
      var ch = EV.CHALLENGES[guideIdx % EV.CHALLENGES.length];
      $('wtGuideQ').textContent = 'Predict: ' + ch.question;
      /* laneD229: the 1 s live poll and every body-class mutation
       * rebuilt the option buttons (focus loss / click race while
       * open). Rebuild only when challenge/prediction/outcome
       * actually changes; text below still refreshes. */
      var sig = ch.id + '|' + (st.predictions[ch.id] || '') + '|' +
        (st.outcomes[ch.id] ? 'done' : 'open');
      var opts = $('wtGuideOpts');
      if (sig !== guideSig) { guideSig = sig; opts.innerHTML = '';
      ch.options.forEach(function (o) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'wt-radio wt-guide-opt';
        b.setAttribute('role', 'radio');
        var on = st.predictions[ch.id] === o.id;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.disabled = !!st.outcomes[ch.id];
        b.innerHTML = '<span class="wt-radio-dot" aria-hidden="true"></span><span></span>';
        b.lastChild.textContent = o.label;
        b.addEventListener('click', function () {
          guided.predict(ch.id, o.id); renderGuide();
        });
        opts.appendChild(b);
      });
      }
      var out = st.outcomes[ch.id];
      $('wtGuideCompare').textContent = out
        ? (out.correct === true ? '✓ ' : out.correct === false ? '✕ ' : '') +
          out.compareText
        : st.predictions[ch.id] ? 'Flying… watch physics answer.'
        : 'Pick one, then fly. Nothing pauses.';
      $('wtGuideNext').textContent = guideIdx >= EV.CHALLENGES.length - 1
        ? 'Score ' + st.score.correct + '/' + st.score.total + ' ↺' : 'Next ›';
    }
    guideBubble.addEventListener('click', function () {
      if (!guided || guided.isDismissed()) return;
      guideStrip.hidden = !guideStrip.hidden;
      guideBubble.setAttribute('aria-expanded', String(!guideStrip.hidden));
      renderGuide();
    });
    $('wtGuideNext').addEventListener('click', function () {
      guideIdx = (guideIdx + 1) % EV.CHALLENGES.length; renderGuide();
    });
    $('wtGuideDone').addEventListener('click', function () {
      if (guided) guided.dismiss();
      guideStrip.hidden = true; renderGuide();
    });
    $('wtGuideInfo').addEventListener('click', function (e) {
      openInfo(EV.CHALLENGES[guideIdx % EV.CHALLENGES.length].topic, e.currentTarget);
    });
    document.addEventListener('universe-evidence', function (e) {
      if (e.detail && e.detail.topic) openInfo(e.detail.topic, null);
    });
    /* Live binding: poll the app provider, observe only. */
    var guideTimer = setInterval(function () {
      if (!guided || guided.isDismissed() ||
          !document.body.classList.contains('launching')) return;
      var live = null;
      try { live = root.__universeGuidedLive && root.__universeGuidedLive(); } catch (e) {}
      if (live) { guided.observe(live); if (!guideStrip.hidden) renderGuide(); }
    }, 1000);
    if (guideTimer && guideTimer.unref) guideTimer.unref();
    renderGuide();

    root.UniverseWalkthrough = {
      open: open, close: close, show: show, summary: summary, refresh: refresh, build: build,
      step: function () { return cur; }, steps: STEPS.length,
      infoIds: Object.keys(INFO), fuelPlan: fuelPlan, stepTitle: stepTitle,
      destination: function () { return destination().name; },
      dismissedForFlight: function () { return dismissedForFlight; },
      guidedState: function () { return guided ? guided.state() : null; },
      guidedRecorder: function () { return guided ? guided.recorder() : null; },
      guidedPredict: function (id, opt) { var r = guided ? guided.predict(id, opt) : false; renderGuide(); return r; },
      guidedObserve: function (live) { var r = guided ? guided.observe(live) : null; renderGuide(); return r; },
      guidedDismiss: function () { if (guided) guided.dismiss(); guideStrip.hidden = true; renderGuide(); },
      openInfo: openInfo,
      isOpen: function () { return !sheet.hidden; },
      syncRadios: syncRadios,
      lunarOrbits: publishLunarOrbits,
      /*242 laneF designer surface*/
      designerDefaults: designerDefaults,
      designerPlan: function () { return designerPlan(fuelPlan()); },
      designerRows: designerRows,
      applyDesignerDefaults: applyDesignerDefaults,
      renderDesigner: renderDesigner,
      radioGroups: function () {
        return radioGroups.map(function (g) {
          return { id: g.ctl.id, value: g.ctl.value,
            options: g.buttons.map(function (o) {
              return { value: o.value, checked: o.btn.getAttribute('aria-checked') === 'true',
                on: o.btn.classList.contains('on') };
            }) };
        });
      }
    };
    show(0);launchingTick();
    return true;
  }

  /* Pure teaching core, exported so tests execute the production
   * card builders per destination/spacecraft (polish34). */
  /* deep-local-101: exported INFO/DESTINATIONS were mutable —
   * one poisoned entry repriced every card/summary. */
  Object.keys(INFO).forEach(function (k) { Object.freeze(INFO[k]); });
  Object.freeze(INFO);
  Object.keys(DESTINATIONS).forEach(function (k) { Object.freeze(DESTINATIONS[k]); });
  Object.freeze(DESTINATIONS);
  var core = { INFO: INFO, DESTINATIONS: DESTINATIONS, destinationFor: destinationFor,
    fuelPlan: fuelPlan, summaryText: summaryText, orbitSpeed: orbitSpeed,
    /*242 laneE orbit-count choice surface for tests/audit */
    parseLunarOrbits: parseLunarOrbits,
    /*242 laneF designer surface for tests/audit*/
    designerDefaults: designerDefaults,
    designerPlan: designerPlan,
    marsPrice298: marsPrice298,
    designerRows: designerRows,
    lunarOrbitChoicePlan: lunarOrbitChoicePlan,
    /* root304 presentation surface for tests/audit */
    shortSummaryText: shortSummaryText,
    lunarOrbitShortLabel: lunarOrbitShortLabel,
    lunarAltitudeWarning: lunarAltitudeWarning,
    lunarOrbitReadout: lunarOrbitReadout,
    plannerVerdictLine: plannerVerdictLine,
    parkingReadout: parkingReadout,
    steps304: STEPS.map(function (st) {
      return { title: st.title, ids: st.ids.slice() }; }),
    mainSteps304: mainSteps,
    lunarOrbitChoiceLabel: lunarOrbitChoiceLabel,
    publishLunarOrbits: publishLunarOrbits,
    /* deep-local-159 tiny-i evidence: records derived from a spine
     * snapshot; validateTeaching proves taught == spine. */
    spineEvidence: function (snap, topic) { return SPINE.teaching(snap, topic); },
    spineEvidenceTopics: SPINE.TEACHING_TOPICS,
    /* deep-local-163 evidence validator surface for tests/audit. */
    evidenceLiveValues: evidenceLiveValues,
    validatedScience: validatedScience,
    evidenceMeta: evidenceMeta,
    infoIds: Object.keys(INFO) };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.UniverseWalkthroughCore = core;

  if (typeof document !== 'undefined') {
    /* Tranche C: build was one-shot — a grid absent at script
     * time (dynamic load order) meant no walkthrough ever. Watch
     * for the grid and build when it appears; disconnect after.
     * Observation has no flight grid by design: the observer
     * simply never fires a build there. */
    var buildWhenReady = function () {
      if (build()) return;
      if (typeof MutationObserver === 'undefined' || !document.body) return;
      var mo = new MutationObserver(function () { if (build()) mo.disconnect(); });
      mo.observe(document.body, { childList: true, subtree: true });
      var cap = setTimeout(function () { mo.disconnect(); }, 60000);
      if (cap && cap.unref) cap.unref();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildWhenReady);
    else buildWhenReady();
  }
})(typeof window !== 'undefined' ? window : globalThis);
