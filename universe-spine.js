/* deep-local-159 — single-source spine contract (Simulation only). (deep-local-159; full notes in report) */
(function (root) {
  'use strict';
  const fin = (x, d = null) => (Number.isFinite(x) ? x : d);
  const clamp01 = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

  /* Claim kinds (Visualize evidence convention, plan 159/163): */
  const CLAIM_KINDS = Object.freeze(['sourced', 'observed', 'derived',
    'simulated', 'estimated', 'illustrative', 'unknown']);

  /* Single-source constants. Before 159 the same rated thrusts, */
  const CONSTANTS = Object.freeze({
    g0Mps2: 9.80665,
    earthMuM3S2: 3.986004418e14,
    earthRadiusM: 6371000,
    merlinSeaLevelN: 845000,
    merlinVacuumN: 914000,
    mvacVacuumN: 981000,
    dracoN: 400,
    superDracoN: 71000,
    superDracoCount: 8,
    superDracoIspS: 235,
    dragonOnboardPropellantKg: 2562,
    dragonPresetMassKg: 12519,
    dragonDryFloorKg: 9500
  });
  const CONSTANT_KINDS = Object.freeze({
    g0Mps2: 'sourced', earthMuM3S2: 'sourced', earthRadiusM: 'sourced',
    merlinSeaLevelN: 'sourced', merlinVacuumN: 'sourced',
    mvacVacuumN: 'sourced', dracoN: 'sourced', superDracoN: 'sourced',
    superDracoCount: 'sourced', superDracoIspS: 'estimated',
    dragonOnboardPropellantKg: 'estimated',
    dragonPresetMassKg: 'estimated', dragonDryFloorKg: 'estimated'
  });

  function labelled(value, kind, unit) {
    const v = fin(value);
    if (v === null) return { value: null, kind: 'unknown', unit: unit || null,
      label: 'unknown — not modelled' };
    const k = CLAIM_KINDS.includes(kind) ? kind : 'unknown';
    return { value: v, kind: k, unit: unit || null,
      label: k === 'unknown' ? 'unknown — not modelled' : k };
  }

  /* One component, spine shape. `c` is a 153 component or its */
  function componentState(assemblyId, c, assembly) {
    if (!c || typeof c !== 'object') return null;
    const damage = clamp01(fin(c.damage, 0));
    const health = fin(c.health);
    return {
      assemblyId: assemblyId || null,
      id: c.id || null, kind: c.kind || null, label: c.label || c.id || null,
      massKg: fin(c.massKg),
      /* Not modelled per component anywhere in 153–158: honest null. */
      comM: Array.isArray(c.comM) ? c.comM.slice(0, 3) : null,
      inertiaKgM2: Array.isArray(c.inertiaKgM2) ? c.inertiaKgM2.slice(0, 3)
        : fin(c.inertiaKgM2),
      thrustN: fin(c.actualThrustN, 0),
      commandedThrottle: fin(c.commandedThrottle),
      actualThrottle: fin(c.actualThrottle),
      torqueNm: fin(c.torqueNm),
      propellantKg: fin(c.propellantKg),
      temperatureK: fin(c.temperatureK),
      peakTemperatureK: fin(c.peakTemperatureK),
      heatDoseJm2: fin(c.heatDoseJm2),
      peakHeatWm2: fin(c.peakHeatWm2),
      damage, integrity: health !== null ? clamp01(health) : 1 - damage,
      glow: clamp01(fin(c.glow, 0)), char: clamp01(fin(c.char, 0)),
      deformation: clamp01(fin(c.deformation, 0)),
      detached: !!c.detached, destroyed: !!c.destroyed,
      ruptured: !!c.ruptured, shutdown: !!c.shutdown,
      leakKgS: fin(c.leakKgS, 0),
      contact: !!(assembly && (assembly.contact || assembly.floating)),
      floating: !!(assembly && assembly.floating),
      canopyCollapse: fin(assembly && assembly.canopyCollapse, 0),
      plume: c.plume || null,
      claims: {
        massKg: c.massKg != null ? 'estimated' : 'unknown',
        comM: Array.isArray(c.comM) ? 'simulated' : 'unknown',
        inertiaKgM2: c.inertiaKgM2 != null ? 'simulated' : 'unknown',
        thrustN: 'observed', torqueNm: c.torqueNm != null ? 'derived' : 'unknown',
        propellantKg: c.propellantKg != null ? 'observed' : 'unknown',
        temperatureK: 'simulated', heatDoseJm2: 'simulated',
        damage: 'simulated', integrity: 'derived', contact: 'observed'
      }
    };
  }

  function assemblyStates(summaries) {
    const out = [], components = [];
    if (!summaries || typeof summaries !== 'object') return { assemblies: out, components };
    for (const [key, sum] of Object.entries(summaries)) {
      /* Falcon snapshot carries centre + center alias of the same
       * assembly — count it once or thrust/damage double. */
      if (key === 'center' && summaries.centre) continue;
      if (key === 'separated' && Array.isArray(sum)) {
        for (const b of sum.slice(0, 24)) {
          const inner = assemblyStates({ [b.id || 'debris']: b.components });
          out.push(...inner.assemblies); components.push(...inner.components);
        }
        continue;
      }
      if (!sum || !Array.isArray(sum.components)) continue;
      const comps = sum.components
        .map(c => componentState(key, c, sum)).filter(Boolean);
      components.push(...comps);
      out.push({
        id: key, kind: sum.kind || key, state: sum.state || null,
        failed: !!sum.failed, failure: sum.failure || null,
        massKg: comps.reduce((a, c) => a + (c.massKg || 0), 0) || null,
        thrustN: comps.reduce((a, c) => a + (c.thrustN || 0), 0),
        glow: fin(sum.glow, 0), char: fin(sum.char, 0),
        peakHeatWm2: fin(sum.peakHeatWm2), heatDoseJm2: fin(sum.heatDoseJm2),
        canopyCollapse: fin(sum.canopyCollapse, 0),
        floating: !!sum.floating, contactAgeS: fin(sum.contactAgeS, 0),
        environment: sum.environment || null,
        worstDamage: comps.reduce((a, c) => Math.max(a, c.damage), 0),
        hottestK: comps.reduce((a, c) => Math.max(a, c.temperatureK || 0), 0) || null,
        componentCount: comps.length
      });
    }
    return { assemblies: out, components };
  }

  /* Snapshot from any live solver shape: */
  function snapshot(input) {
    const s = (input && typeof input === 'object') ? input : {};
    const prop = s.propulsion || {};
    const summaries = s.componentSummaries || prop.componentSummaries ||
      s.components || s.summaries ||
      (s.returnVehicle && s.returnVehicle.componentSummaries) || null;
    const { assemblies, components } = assemblyStates(summaries);
    const p = Array.isArray(s.p) ? s.p : null;
    const v = Array.isArray(s.v) ? s.v : null;
    const speedMps = v ? Math.hypot(v[0] || 0, v[1] || 0, v[2] || 0)
      : fin(s.speedRel != null ? s.speedRel : s.speedMps);
    const air = s.air || {};
    const dryKg = fin(prop.dryKg);
    const propellantKg = fin(prop.fuelKg != null ? prop.fuelKg
      : s.propellantKg);
    const massKg = fin(prop.massKg) != null ? fin(prop.massKg)
      : (dryKg !== null && propellantKg !== null ? dryKg + propellantKg
        : fin(s.massKg));
    const ispS = fin(prop.ispS);
    const componentThrustN = components.reduce((a, c) => a + (c.thrustN || 0), 0);
    const thrustN = fin(s.actualThrustN) != null ? fin(s.actualThrustN)
      : (components.length ? componentThrustN : fin(prop.actualThrustN));
    return {
      version: 1,
      elapsedS: fin(s.elapsed != null ? s.elapsed : s.t),
      epochMs: fin(s.epochMs != null ? s.epochMs
        : (s.epoch != null && s.elapsed != null ? s.epoch + s.elapsed * 1000 : null)),
      phase: s.phase || prop.guidancePhase || null,
      positionM: p ? p.slice(0, 3) : null,
      velocityMps: v ? v.slice(0, 3) : null,
      speedMps,
      altitudeM: fin(air.h != null ? air.h : s.altitude),
      environment: {
        densityKgM3: fin(air.rho != null ? air.rho : s.densityKgM3),
        qPa: fin(air.q != null ? air.q : s.q),
        mach: fin(air.mach != null ? air.mach : s.mach),
        heatWm2: fin(air.heatWm2 != null ? air.heatWm2 : (air.heat != null ? air.heat : s.heatWm2)),
        loadG: fin(s.loadG != null ? s.loadG : s.g),
        ambientPressurePa: fin(s.ambientPressurePa),
        aoaDeg: fin(air.aoaDeg != null ? air.aoaDeg : s.aoaDeg),
        humidity01: fin(air.humidity01 != null ? air.humidity01 : s.humidity01),
        humidityKind: (air.humidity01 != null || s.humidity01 != null) ? 'observed' : 'unknown',
        ambientTemperatureK: fin(air.ambientTemperatureK != null ? air.ambientTemperatureK : s.ambientTemperatureK),
        orientation: air.orientation || s.orientation || null
      },
      vehicle: {
        massKg, dryKg, propellantKg, ispS, thrustN,
        torqueNm: fin(prop.torqueNm),
        comM: Array.isArray(prop.comM) ? prop.comM.slice(0, 3) : null,
        inertiaKgM2: fin(prop.inertiaKgM2),
        /* Rocket equation from spine mass/propellant/Isp only. */
        dvRemainMps: (dryKg > 0 && propellantKg >= 0 && ispS > 0)
          ? ispS * CONSTANTS.g0Mps2 * Math.log((dryKg + propellantKg) / dryKg)
          : null,
        accelerationMps2: (thrustN != null && massKg > 0)
          ? thrustN / massKg : null
      },
      ventRateKgS: fin(s.ventRateKgS, 0),
      /* deep-local-162 cutaway tank levels: solver stage kg +
       * capacities passthrough, never re-derived here. */
      stagePropellant: s.propellant || null,
      propellantCapacities: s.propellantCapacities || null,
      impingement: s.impingement || null,
      assemblies, components,
      totals: {
        componentCount: components.length,
        thrustN: components.length ? componentThrustN : thrustN,
        worstDamage: components.reduce((a, c) => Math.max(a, c.damage), 0),
        minIntegrity: components.length
          ? components.reduce((a, c) => Math.min(a, c.integrity), 1) : null,
        hottestK: components.reduce((a, c) => Math.max(a, c.temperatureK || 0), 0) || null,
        maxHeatDoseJm2: components.reduce((a, c) => Math.max(a, c.heatDoseJm2 || 0), 0),
        firingCount: components.filter(c => c.thrustN > 0 && c.plume).length,
        detachedCount: components.filter(c => c.detached || c.destroyed).length
      },
      claims: {
        elapsedS: 'observed', speedMps: 'observed', altitudeM: 'observed',
        massKg: massKg != null ? 'derived' : 'unknown',
        propellantKg: propellantKg != null ? 'observed' : 'unknown',
        thrustN: thrustN != null ? 'observed' : 'unknown',
        torqueNm: prop.torqueNm != null ? 'derived' : 'unknown',
        comM: Array.isArray(prop.comM) ? 'simulated' : 'unknown',
        inertiaKgM2: prop.inertiaKgM2 != null ? 'simulated' : 'unknown',
        dvRemainMps: 'derived', environment: 'simulated'
      }
    };
  }

  /* ---- Consumers: each reads the snapshot and nothing else. ---- */

  function hud(snap) {
    if (!snap) return null;
    return {
      elapsedS: snap.elapsedS, phase: snap.phase,
      altitudeM: snap.altitudeM, speedMps: snap.speedMps,
      massKg: snap.vehicle.massKg, propellantKg: snap.vehicle.propellantKg,
      thrustN: snap.vehicle.thrustN,
      dvRemainMps: snap.vehicle.dvRemainMps,
      qPa: snap.environment.qPa, mach: snap.environment.mach,
      heatWm2: snap.environment.heatWm2,
      minIntegrity: snap.totals.minIntegrity,
      hottestK: snap.totals.hottestK,
      claims: snap.claims
    };
  }

  function guidanceInput(snap) {
    if (!snap) return null;
    return {
      massKg: snap.vehicle.massKg, dryKg: snap.vehicle.dryKg,
      propellantKg: snap.vehicle.propellantKg,
      thrustN: snap.vehicle.thrustN, ispS: snap.vehicle.ispS,
      dvRemainMps: snap.vehicle.dvRemainMps,
      minIntegrity: snap.totals.minIntegrity,
      firingCount: snap.totals.firingCount
    };
  }

  /* Shader/geometry/audio inputs. A port with no thrust or no plume */
  function effects(snap) {
    if (!snap) return null;
    return {
      /* deep-local-160 plume family: only actually-firing components,
       * with chamber-vs-ambient regime, Mach diamonds and mass flow
       * from the component plume state. Zero command = no entry. */
      plumes: snap.components
        .filter(c => c.thrustN > 0 && c.plume && !c.destroyed && !c.shutdown)
        .map(c => ({ assemblyId: c.assemblyId, id: c.id, kind: c.kind,
          class: c.plume.class || null,
          thrustN: c.thrustN, throttle: c.actualThrottle,
          mdotKgS: fin(c.plume.mdotKgS),
          lengthM: fin(c.plume.lengthM), widthM: fin(c.plume.widthM),
          brightness: fin(c.plume.brightness),
          expansion: fin(c.plume.expansion),
          turbulence: fin(c.plume.turbulence), hot: !!c.plume.hot,
          regime: c.plume.regime || null,
          pressureRatio: fin(c.plume.pressureRatio),
          shockStrength: fin(c.plume.shockStrength, 0),
          machDiamonds: fin(c.plume.machDiamonds, 0),
          diamondSpacingM: fin(c.plume.diamondSpacingM, 0),
          vacuumFactor: fin(c.plume.vacuumFactor, 0),
          gimbalDeg: fin(c.plume.gimbalDeg, 0),
          direction: c.plume.direction || null })),
      /* Vent/leak jets at their actual component, rate from the
       * model; thrust reaction labelled thrustless-unknown (160). */
      vents: snap.components
        .filter(c => c.leakKgS > 0 && !c.destroyed)
        .map(c => ({ assemblyId: c.assemblyId, id: c.id,
          rateKgS: c.leakKgS, thrustReaction: 'thrustless-unknown' }))
        .concat(snap.ventRateKgS > 0
          ? [{ assemblyId: 'capsule', id: 'propellant-vent',
              rateKgS: snap.ventRateKgS,
              thrustReaction: 'thrustless-unknown' }] : []),
      impingement: snap.impingement || null,
      /* deep-local-162 cutaway/inspection: known GLB parts solid,
       * inferred internals translucent+labelled, levels from
       * solver consumption, colour/char/severed from ComponentState. */
      cutaway: (function () {
        const CA = root.UniverseCutaway ||
          (typeof require === 'function' ? require('./universe-cutaway.js') : null);
        if (!CA) return null;
        const caps = snap.propellantCapacities || {};
        const fuel = snap.vehicle.propellantKg;
        return CA.cutawayState({ components: snap.components,
          propellant: snap.stagePropellant,
          capsuleFuelKg: fuel,
          capacities: { stage1Kg: caps.stage1Kg, stage2Kg: caps.stage2Kg,
            capsuleKg: caps.capsuleKg != null ? caps.capsuleKg
              : (fuel != null && fuel <= CONSTANTS.dragonOnboardPropellantKg
                ? CONSTANTS.dragonOnboardPropellantKg : null) } });
      })(),
      /* deep-local-161 entry/aero family: plasma/wake/ablation/blackout
       * per assembly, vapour cone, fin vortices, canopy, splash/dust —
       * pure functions of spine conditions, no Return/phase input. */
      entryAero: (function () {
        const EA = root.UniverseEntryAero ||
          (typeof require === 'function' ? require('./universe-entry-aero.js') : null);
        if (!EA) return null;
        const env = { densityKgM3: snap.environment.densityKgM3,
          speedMps: snap.speedMps, mach: snap.environment.mach,
          qPa: snap.environment.qPa, heatWm2: snap.environment.heatWm2,
          aoaDeg: snap.environment.aoaDeg, altitudeM: snap.altitudeM,
          orientation: snap.environment.orientation };
        const byAssembly = {};
        for (const a of snap.assemblies) {
          const e = a.environment || env;
          byAssembly[a.id] = EA.entryState({ ...e,
            densityKgM3: e.densityKgM3 != null ? e.densityKgM3 : env.densityKgM3,
            speedMps: e.speedMps != null ? e.speedMps : env.speedMps,
            componentGlow: a.glow, componentDamage: a.worstDamage,
            failed: a.failed });
        }
        return { byAssembly,
          vapourCone: EA.vapourConeState({ mach: snap.environment.mach,
            qPa: snap.environment.qPa, aoaDeg: snap.environment.aoaDeg,
            humidity01: snap.environment.humidity01,
            ambientTemperatureK: snap.environment.ambientTemperatureK }),
          humidityKind: snap.environment.humidityKind };
      })(),
      geometry: snap.components.map(c => ({
        assemblyId: c.assemblyId, id: c.id,
        visible: !c.detached && !c.destroyed,
        glow: c.glow, char: c.char, deformation: c.deformation,
        canopyCollapse: c.canopyCollapse, floating: c.floating })),
      audio: {
        thrustN: snap.totals.thrustN, qPa: snap.environment.qPa,
        mach: snap.environment.mach, altitudeM: snap.altitudeM,
        speedMps: snap.speedMps
      },
      glow: snap.assemblies.reduce((a, x) => Math.max(a, x.glow || 0), 0),
      char: snap.assemblies.reduce((a, x) => Math.max(a, x.char || 0), 0)
    };
  }

  /* Geometry consumer lookup without building a full snapshot per
   * frame: one component's spine state from its summary. */
  function geometryState(summary, componentId) {
    if (!summary || !Array.isArray(summary.components)) return null;
    const c = summary.components.find(x => x.id === componentId);
    if (!c) return null;
    const s = componentState(summary.id || summary.kind || null, c, summary);
    return { visible: !s.detached && !s.destroyed, glow: s.glow,
      char: s.char, deformation: s.deformation, damage: s.damage,
      integrity: s.integrity, temperatureK: s.temperatureK,
      canopyCollapse: s.canopyCollapse, floating: s.floating };
  }

  /* Assembly thrust from spine component states (audio sources for */
  function assemblyThrustN(summary) {
    if (!summary || !Array.isArray(summary.components)) return null;
    return summary.components.reduce(
      (a, c) => a + (Number.isFinite(c.actualThrustN) ? c.actualThrustN : 0), 0);
  }

  const r3 = x => (x == null ? null : Math.round(x * 1000) / 1000);
  /* Recorder field: bounded — totals, per-assembly rollup and the
   * worst components, never the whole registry every snapshot. */
  function recorder(snap) {
    if (!snap) return null;
    const worst = snap.components.slice()
      .sort((a, b) => b.damage - a.damage || (b.temperatureK || 0) - (a.temperatureK || 0))
      .slice(0, 8)
      .map(c => ({ assembly: c.assemblyId, id: c.id,
        damage: r3(c.damage), integrity: r3(c.integrity),
        temperatureK: c.temperatureK == null ? null : Math.round(c.temperatureK),
        heatDoseMJm2: c.heatDoseJm2 == null ? null : r3(c.heatDoseJm2 / 1e6),
        thrustN: Math.round(c.thrustN || 0),
        detached: c.detached, destroyed: c.destroyed,
        ruptured: c.ruptured, shutdown: c.shutdown, contact: c.contact }));
    return {
      version: snap.version, elapsedS: r3(snap.elapsedS), phase: snap.phase,
      altitudeM: snap.altitudeM == null ? null : Math.round(snap.altitudeM),
      speedMps: r3(snap.speedMps),
      massKg: snap.vehicle.massKg == null ? null : Math.round(snap.vehicle.massKg),
      propellantKg: snap.vehicle.propellantKg == null ? null
        : Math.round(snap.vehicle.propellantKg),
      thrustN: snap.vehicle.thrustN == null ? null : Math.round(snap.vehicle.thrustN),
      dvRemainMps: r3(snap.vehicle.dvRemainMps),
      qPa: r3(snap.environment.qPa), mach: r3(snap.environment.mach),
      heatWm2: snap.environment.heatWm2 == null ? null
        : Math.round(snap.environment.heatWm2),
      componentCount: snap.totals.componentCount,
      firingCount: snap.totals.firingCount,
      detachedCount: snap.totals.detachedCount,
      minIntegrity: r3(snap.totals.minIntegrity),
      hottestK: snap.totals.hottestK == null ? null : Math.round(snap.totals.hottestK),
      assemblies: snap.assemblies.map(a => ({ id: a.id, state: a.state,
        failed: a.failed, failure: a.failure,
        thrustN: Math.round(a.thrustN || 0), worstDamage: r3(a.worstDamage),
        canopyCollapse: r3(a.canopyCollapse), floating: a.floating })),
      cutaway: (function () { const c = effects(snap).cutaway;
        if (!c) return null;
        const fr = l => (l && l.fraction != null ? r3(l.fraction) : null);
        return { known: c.counts.known, inferred: c.counts.inferred,
          severed: c.counts.severed, ruptured: c.counts.ruptured,
          centreFraction: fr(c.levels.centre),
          stage2Fraction: fr(c.levels.stage2),
          capsuleFraction: fr(c.levels.capsule),
          label: 'inferred internals translucent, not real SpaceX internals' };
      })(), /*162*/
      entryAero: (function () { const e = effects(snap).entryAero;
        if (!e) return null;
        const rows = Object.values(e.byAssembly);
        return { maxShockGlow: r3(rows.reduce((a, x) => Math.max(a, x.shockGlow || 0), 0)),
          blackout: rows.some(x => x.blackout && x.blackout.active),
          vapourCone: e.vapourCone.active, humidityKind: e.humidityKind }; })(), /*161*/
      worst,
      unknownFields: Object.keys(snap.claims)
        .filter(k => snap.claims[k] === 'unknown')
    };
  }

  const fmt = n => (!Number.isFinite(n) ? 'unknown'
    : Math.abs(n) >= 10000 ? Math.round(n).toLocaleString('en-US')
    : String(Math.round(n * 1000) / 1000));
  /* Tiny-i evidence records. Every number in `text` is formatted */
  function teaching(snap, topic) {
    if (!snap) return null;
    const v = snap.vehicle, e = snap.environment;
    const rec = (id, simple, formula, values, kind, text) =>
      ({ id, simple, formula, values, claimKind: kind, text });
    switch (topic) {
      case 'thrust-acceleration': {
        const known = v.thrustN != null && v.massKg > 0;
        return rec(topic, 'Engines push; heavier ships accelerate slower.',
          'a = F / m',
          { thrustN: v.thrustN, massKg: v.massKg,
            accelerationMps2: v.accelerationMps2 },
          known ? 'derived' : 'unknown',
          known ? `Thrust ${fmt(v.thrustN)} N on ${fmt(v.massKg)} kg gives a = F/m = ${fmt(v.accelerationMps2)} m/s².`
            : 'Live thrust or mass is unknown — not modelled yet, so no acceleration number is shown.');
      }
      case 'dynamic-pressure': {
        const known = e.qPa != null && e.densityKgM3 != null && snap.speedMps != null;
        return rec(topic, 'Fast air pushes hard on the ship.',
          'q = ½ρv²',
          { qPa: e.qPa, densityKgM3: e.densityKgM3, speedMps: snap.speedMps },
          known ? 'derived' : 'unknown',
          known ? `q = ½ρv² = ½ × ${fmt(e.densityKgM3)} × ${fmt(snap.speedMps)}² = ${fmt(e.qPa)} Pa.`
            : 'Live air density or speed is unknown — not modelled yet, so no q number is shown.');
      }
      case 'heat-dose': {
        const known = e.heatWm2 != null;
        return rec(topic, 'Hot fast air heats the shield; dose adds up over time.',
          'heat dose = ∫ max(0, flux − threshold) dt',
          { heatWm2: e.heatWm2, maxHeatDoseJm2: snap.totals.maxHeatDoseJm2,
            hottestK: snap.totals.hottestK },
          known ? 'simulated' : 'unknown',
          known ? `Heat flux now ${fmt(e.heatWm2)} W/m²; worst component dose ${fmt(snap.totals.maxHeatDoseJm2)} J/m², hottest part ${fmt(snap.totals.hottestK)} K. Thresholds are simulator calibrations, not measured SpaceX data.`
            : 'Live heat flux is unknown — not modelled yet, so no heating number is shown.');
      }
      case 'rocket-equation': {
        const known = v.dvRemainMps != null;
        return rec(topic, 'Fuel aboard decides how much speed is left.',
          'Δv = Isp·g₀·ln(m₀/m_f)',
          { ispS: v.ispS, dryKg: v.dryKg, propellantKg: v.propellantKg,
            dvRemainMps: v.dvRemainMps },
          known ? 'derived' : 'unknown',
          known ? `Δv = ${fmt(v.ispS)} × ${CONSTANTS.g0Mps2} × ln((${fmt(v.dryKg)} + ${fmt(v.propellantKg)}) / ${fmt(v.dryKg)}) = ${fmt(v.dvRemainMps)} m/s left.`
            : 'Live dry mass, propellant or Isp is unknown — not modelled yet, so no Δv number is shown.');
      }
      case 'integrity': {
        const known = snap.totals.minIntegrity != null;
        return rec(topic, 'Damage is what heat, pressure and impact did to each part.',
          'integrity = 1 − damage',
          { minIntegrity: snap.totals.minIntegrity,
            worstDamage: snap.totals.worstDamage,
            componentCount: snap.totals.componentCount },
          known ? 'simulated' : 'unknown',
          known ? `Worst part integrity ${fmt(snap.totals.minIntegrity)} of 1 across ${fmt(snap.totals.componentCount)} tracked components. Damage thresholds are simulator calibrations.`
            : 'No component state yet — integrity is unknown, not assumed perfect.');
      }
      default:
        return rec(String(topic || 'unknown'), 'No evidence record for this item.',
          null, {}, 'unknown',
          'Unknown — no spine evidence record exists for this item, so no number is shown.');
    }
  }
  const TEACHING_TOPICS = Object.freeze(['thrust-acceleration',
    'dynamic-pressure', 'heat-dose', 'rocket-equation', 'integrity']);
  /* Validator: re-derive the record from the snapshot; taught */
  function validateTeaching(record, snap) {
    if (!record || !snap) return { ok: false, reason: 'missing record or snapshot' };
    const fresh = teaching(snap, record.id);
    if (!fresh) return { ok: false, reason: 'topic not derivable from spine' };
    for (const k of Object.keys(fresh.values)) {
      const a = record.values ? record.values[k] : undefined, b = fresh.values[k];
      if (a !== b && !(a == null && b == null))
        return { ok: false, reason: `taught ${k}=${a} != spine ${b}` };
    }
    if (record.text !== fresh.text)
      return { ok: false, reason: 'taught text does not match spine-derived text' };
    if (record.claimKind !== fresh.claimKind)
      return { ok: false, reason: 'claim kind mismatch' };
    return { ok: true };
  }

  /* ---- Program-family registry (precompile audit) ---- (deep-local-159; full notes in report) */
  const PROGRAM_FAMILIES = Object.freeze([
    { id: 'vehicle-pbr-finish', source: 'lunx-model.js + universe-vehicle-detail.js', firstNeeded: 'pad', route: 'pad-render', variants: 'v60-finish kinds, map slots, instancing' },
    { id: 'vehicle-shadow-depth', source: 'universe-runtime-flight.js shadowDepthProxies', firstNeeded: 'pad', route: 'pad-settle', variants: 'depth material per caster state, RT compile' },
    { id: 'site-pad-pbr-shadow', source: 'lunx-model.js site/pad assemblies', firstNeeded: 'pad', route: 'pad-render', variants: 'site materials, shadow receive/cast' },
    { id: 'plume-family-shared', source: 'universe-plumes.js shared instanced family (Draco/SuperDraco/vent jets)', firstNeeded: 'ignition', route: 'pad-settle', variants: 'one program, aPlume/aShock instanced attributes, cache key plume-family-shared-160' },
    { id: 'merlin-plume-volume', source: 'universe-flame.js VOLUME (Merlin/MVac raymarch, plume state from universe-plumes.js)', firstNeeded: 'ignition', route: 'pad-settle', variants: 'side-flip both sides, instanced jets' },
    { id: 'merlin-jet-smoke-deluge', source: 'universe-flame.js JET + smoke/deluge', firstNeeded: 'ignition', route: 'pad-settle', variants: 'points/mesh, blending' },
    { id: 'fluid-volume', source: 'lunx-launch.js fluid ShaderMaterial', firstNeeded: 'ignition', route: 'pad-settle', variants: 'GLSL3 volume, fx pad/land meshes' },
    { id: 'heavy-side-flames-depth', source: 'app.js Heavy switch enqueue', firstNeeded: 'ignition', route: 'pad-settle', variants: 'side-core flames + depth, needed-only on Heavy select' },
    { id: 'draco-plume-instanced', source: 'universe-draco.js via universe-plumes.js shared family', firstNeeded: 'abort-or-departure', route: 'pad-settle', variants: 'shared plume-family program, 24 ports + vent instances, aPlume/aShock' },
    { id: 'draco-nozzle-pod-pbr', source: 'universe-draco.js attach', firstNeeded: 'pad', route: 'pad-settle', variants: 'instanced standard material, vertex colours' },
    { id: 'return-shell-shield-weathering', source: 'universe-return-visual.js attach clones', firstNeeded: 'entry', route: 'pad-settle', variants: 'dragon-return-1 shield/shell/tile cache keys' },
    { id: 'entry-plasma-volume', source: 'universe-return-visual.js volumeMaterial', firstNeeded: 'entry', route: 'pad-settle', variants: 'ray-integrated ShaderMaterial, BackSide' },
    { id: 'entry-plasma-shell-fallback', source: 'universe-return-visual.js plasmaMat', firstNeeded: 'entry', route: 'pad-settle', variants: 'MeshBasicMaterial fallback (WebGPU path)' },
    { id: 'fragment-wake-instanced', source: 'universe-return-visual.js wakes', firstNeeded: 'breakup', route: 'pad-settle', variants: 'instanced basic material, alpha map' },
    { id: 'fine-debris-points', source: 'universe-return-visual.js buildFine', firstNeeded: 'breakup', route: 'pad-settle', variants: 'points ShaderMaterial, eject/seedData attributes' },
    { id: 'fragment-material-clones', source: 'universe-return-visual.js build', firstNeeded: 'breakup', route: 'same-program', variants: 'clones preserve onBeforeCompile/cache key/maps of compiled source' },
    { id: 'component-char-glow-clone', source: 'lunx-model.js applyComponentSummaries', firstNeeded: 'ascent', route: 'same-program', variants: 'clone preserves onBeforeCompile/cache key; colour/emissive uniforms only' },
    { id: 'entry-aero-family-shared', source: 'universe-entry-aero.js shared instanced family (plasma wake/ablation/vapour/vortex/spray/dust)', firstNeeded: 'ascent', route: 'pad-settle', variants: 'one program, aAero instanced attributes, cache key entry-aero-family-shared-161' },
    { id: 'cutaway-family-shared', source: 'universe-cutaway.js inferred internals + lunx-model shell ghost/clip clones', firstNeeded: 'pad-inspection', route: 'pad-settle', variants: 'one translucent program, cache key cutaway-family-shared-162; clipping-plane variant of shell materials prepared at pad settle' },
    { id: 'sever-cap-family-shared', source: 'universe-sever-debris.js cap rig + lunx-model updateSeverCaps', firstNeeded: 'breakup', route: 'pad-settle', variants: 'one instanced disc program, cache key sever-cap-family-shared-166; caps only where sever/damage opened a plane' },
    { id: 'splash-ring', source: 'lunx-model.js showSplash', firstNeeded: 'splashdown', route: 'pad-settle', variants: 'transparent double-side basic material, created at model setup' },
    { id: 'parachute-canopy-glb', source: 'V60 GLB parachute clip meshes', firstNeeded: 'chutes', route: 'pad-settle', variants: 'canopy/drogue meshes name-queued in warmup' },
    { id: 'earth-tiles-globe-clouds', source: 'universe-continuous-earth.js one Earth group', firstNeeded: 'pad', route: 'pad-settle', variants: 'earth-photo-172 one family: tile/globe/far-globe/cloud, terminator tint, DEM-mask ocean glint, shared night lights, cloud forward scatter, cloud shadows from the same shared cloud map at the sun-ray/6.5km-shell intersection (170), cloud self-shadowing from excess up-sun coverage at the +2.5km cloud-top shell (172); far globe + clouds in pad warmup' },
    { id: 'physical-atmosphere', source: 'universe-physical-atmosphere-flight.js', firstNeeded: 'pad', route: 'pad-settle', variants: '171/174 one family: Rayleigh/Mie + ozone Chappuis (env OZONE171) + labelled second-order multiple scattering (aerosol re-scatter 174), optical-depth table B channel ozone, angular MS LOD; side-flip both sides in pad warmup via continuous precompileObjects' },
    { id: 'sky-stars-sun', source: 'app.js makeSimulationSky + sun limb', firstNeeded: 'pad', route: 'pad-settle', variants: 'catalogue-sky-169 one family: HYG stars + OpenNGC deep-sky points, NASA MW extinction patch, sun limb; sky instances in pad warmup' },
    { id: 'destination-body-atmosphere-stars', source: 'app.js destination prebuild (SECO coast)', firstNeeded: 'departure', route: 'staged-before-need', variants: 'catalogue body/atmosphere/star families already pad-compiled; body-regolith-173 one family (disc/shadow/opposition/Hapke regolith/earthshine, clone preserves patch); staged compile verifies before activation' },
    { id: 'destination-relief-detail', source: 'app.js relief/detail compile chunk', firstNeeded: 'approach', route: 'staged-before-need', variants: 'relief/detail materials compiled in destination chunk before activation' },
    { id: 'dragon-x-lander', source: 'app.js compileVehicleForDestination', firstNeeded: 'descent', route: 'staged-before-need', variants: 'main + shadow-depth, staged on load/command' },
    { id: 'cabin-screens', source: 'universe-cabin-hero.js', firstNeeded: 'cabin-view', route: 'pad-render', variants: 'canvas textures on GLB cabin materials' },
    { id: 'asset-decode-blit', source: 'lunx-model.js decodeMaterial', firstNeeded: 'asset-load', route: 'pad-render', variants: 'fullscreen blit ShaderMaterial during pad asset load' },
    { id: 'inspection-clip', source: 'app.js clipRange clones', firstNeeded: 'pad-inspection', route: 'staged-before-need', variants: 'clipping-plane variant, pad inspection only, before flight' }
  ].map(Object.freeze));

  const PRECOMPILE_SOURCES = Object.freeze(['warmup', 'destination-compile',
    'destination-relief-compile', 'dragon-x-compile', 'lander-compile',
    'dragon-x-depth-compile', 'lander-depth-compile']);
  function isPrecompileSource(source) {
    const s = String(source || '');
    return PRECOMPILE_SOURCES.includes(s) || /-compile$/.test(s) ||
      s === 'warmup';
  }
  /* Tracker fed by programSample(source) ledger diffs. Pad settle = */
  function createProgramAuditTracker() {
    let padSettle = null, firstUse = 0, staged = 0;
    const byPhase = {}, bySource = {};
    return {
      markPadSettle(info) {
        if (padSettle) return padSettle;
        padSettle = { programs: fin(info && info.programs),
          warmupCompiled: fin(info && info.warmupCompiled),
          warmupTotal: fin(info && info.warmupTotal),
          scene: 'one-scene-one-camera-one-rig' };
        return padSettle;
      },
      sample(source, added, phase) {
        const n = Math.max(0, fin(added, 0));
        if (!padSettle || !n) return;
        if (isPrecompileSource(source)) { staged += n; return; }
        firstUse += n;
        const p = String(phase || 'unknown').slice(0, 48);
        const s = String(source || 'render').slice(0, 48);
        byPhase[p] = (byPhase[p] || 0) + n;
        bySource[s] = (bySource[s] || 0) + n;
      },
      report(currentPrograms) {
        return {
          families: PROGRAM_FAMILIES.length,
          familyRoutes: PROGRAM_FAMILIES.reduce((a, f) => {
            a[f.route] = (a[f.route] || 0) + 1; return a;
          }, {}),
          padSettle,
          currentPrograms: fin(currentPrograms),
          stagedBeforeNeed: staged,
          firstUseAfterPadSettle: padSettle ? firstUse : null,
          firstUseByPhase: { ...byPhase },
          firstUseBySource: { ...bySource },
          ok: padSettle ? firstUse === 0 : null,
          note: padSettle
            ? 'first-use compiles after pad settle counted from program ledger samples'
            : 'pad settle not reached (warmup incomplete at ignition or no flight) — first-use unknown, not zero'
        };
      }
    };
  }

  const api = { CLAIM_KINDS, CONSTANTS, CONSTANT_KINDS, labelled,
    componentState, assemblyStates, snapshot, hud, guidanceInput,
    effects, geometryState, assemblyThrustN, recorder, teaching,
    TEACHING_TOPICS, validateTeaching, PROGRAM_FAMILIES,
    PRECOMPILE_SOURCES, isPrecompileSource, createProgramAuditTracker };
  root.UniverseSpine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
