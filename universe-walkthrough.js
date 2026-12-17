/* Mobile walkthrough UI (owner order 2026-12-14): presentation/flow only; full notes in git history (trimmed for shell budget, route-audit). */
(function (root) {
  'use strict';
  var $ = function (id) { return typeof document === 'undefined' ? null : document.getElementById(id); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var num = function (id, d) { var v = parseFloat(($(id) || {}).value); return isFinite(v) ? v : d; };
  var val = function (id) { var e = $(id); return e ? e.value : ''; };

  /* Mirror of app.js lcFuelPlan (same constants: Isp 300 s, dry floor
   * 9,500 kg + shield extra, g0 9.80665) so the teaching numbers are
   * the numbers the physics actually flies. */
  function fuelPlan() {
    var shield = val('lcHeatShield') === 'lunar'
      ? { id: 'lunar', ablativeKg: 850, extraDryKg: 530, capacityMJm2: 790 }
      : { id: 'leo', ablativeKg: 320, extraDryKg: 0, capacityMJm2: 300 };
    var craft = root.UniverseVehicles ? root.UniverseVehicles.get(val('lcSpacecraft')) : {id:'crew-dragon',dryFloorKg:9500,ispS:300,thrustN:1600,engine:'4x400 N Draco (model axial)',name:'Crew Dragon (real)'};
    var dryFloor = craft.dryFloorKg + shield.extraDryKg, isp = craft.ispS, g0 = 9.80665;
    var fuel = Math.max(0, num('lcDragonFuel', 0));
    var capsule = num('lcPayload', 12519) > 0 ? num('lcPayload', 12519) : 12519;
    var flown = Math.max(capsule, dryFloor + fuel);
    var dry = Math.max(dryFloor, flown - fuel);
    var dv = isp * g0 * Math.log((dry + fuel) / dry);
    var dest = val('lcMissionDestination');
    var req = 0;
    if (dest && dest !== 'earth' && dest !== 'manual') {
      /* Mirror app.js lcFuelPlan exactly: Moon transfer priced by
       * vis-viva to lunar distance; every other destination priced
       * at Earth escape from the proven 200 km parking orbit — a
       * lower bound only, capture not included or proven. */
      var mu = 3.986004418e14, r = 6571000, vc = Math.sqrt(mu / r);
      req = dest === 'moon' ? Math.sqrt(Math.max(0, 2 * mu * (1 / r - 1 / 384400000))) - vc : (Math.sqrt(2) - 1) * vc;
    }
    var reqKg = 0;
    if (req > 0) {
      var ratio = Math.exp(req / (isp * g0));
      reqKg = Math.ceil(ratio <= capsule / dryFloor ? capsule * (1 - 1 / ratio) : dryFloor * (ratio - 1));
    }
    return { craft: craft, shield: shield, fuel: fuel, capsule: capsule, flown: flown, dry: dry, dv: dv, req: req, reqKg: reqKg, dest: dest,
      vehicle: val('lcVehicle'), reserveT: num('lcReserve', 30), spacecraft: val('lcSpacecraft') || craft.id, targetAltKm: num('lcTargetAlt', 200) };
  }
  function orbitSpeed(altKm) { var mu = 3.986004418e14, r = 6371000 + altKm * 1000; return Math.sqrt(mu / r); }

  /* Teaching copy: first line child-simple, then the real science
   * with live numbers. Assumptions stated where the model assumes. */
  var INFO = {
    lcVehicle: ['Pick your rocket. One booster, or three strapped together for heavy trips.',
      function () { return val('lcVehicle') === 'falcon-heavy'
        ? 'Falcon Heavy = 3 Falcon 9 cores, 27 Merlin engines. The two side boosters land back at LZ-1/LZ-2, the centre core on a droneship. It can lift the heavy fuel load a Crew Dragon Moon trip needs at Reserve 30 t/core (proven for Crew Dragon: 27,000 kg declared one-way, 27,500 kg + lunar shield round trip, all cores land) — at 34–36 t/core the same ship misses parking orbit, physics decides. It is the only vehicle here that even approaches a Mars declaration.'
        : 'Falcon 9 = 1 core, 9 Merlin engines, booster lands back for reuse. Enough for Earth orbit; a Moon- or Mars-orbit ship with honest fuel is too heavy for it in this model (the 36,500 kg flown Crew Dragon Moon ship never reaches orbit on Falcon 9) — physics will show you.'; }],
    lcSpacecraft: ['Pick your spacecraft from the dropdown.',
      function () { var p = fuelPlan(); var mdot = p.craft.thrustN / (p.craft.ispS * 9.80665);
        var burn = p.fuel > 0 ? ' Burning all ' + fmt(p.fuel) + ' kg declared at full thrust: mass flow ṁ = F/(Isp·g₀) = ' + mdot.toFixed(3) + ' kg/s, so burn time t = (m₀−m_f)/ṁ = ' + fmt(p.fuel / mdot) + ' s (the ship gets lighter as it burns, so Δv/a with the starting acceleration would overstate it). Starting acceleration a = F/m = ' + (p.craft.thrustN / p.flown).toFixed(3) + ' m/s².' : ' No fuel declared yet, so no burn time to compute.';
        return p.craft.name + ': ' + p.craft.engine + ', thrust ' + fmt(p.craft.thrustN) + ' N, Isp ' + p.craft.ispS + ' s, dry floor ' + fmt(p.craft.dryFloorKg) + ' kg.' + burn + ' ' + (p.craft.note || '') + ' Declared fuel gives ' + fmt(p.dv) + ' m/s by the rocket equation.' + (p.spacecraft !== 'crew-dragon' ? ' The proven Moon declarations in these cards are Crew Dragon settings — they do not transfer to this spacecraft, and no flight with it is proven yet.' : ''); }],
    lcFollowCore: ['Which booster you ride with and steer by hand.',
      function () { return 'Manual guidance flies the selected core; the other cores stay on guidance and land themselves. Each landing is its own physics body — never a copy-paste.'; }],
    lcGuidance: ['Autopilot flies the maths for you. Manual puts the stick in your hand.',
      function () { return 'Autopilot computes the gravity turn and burns live from the physics state. Manual: your throttle and pitch, real consequences — the sim warns, never refuses, and a crash is a possible honest outcome.'; }],
    lcThrottle: ['How hard the engines push, like a gas pedal.',
      function () { return 'Thrust = throttle × max thrust. Real Falcon throttles down near Max-Q (peak air pressure, q = ½ρv²) so the rocket is not crushed by its own speed. Now: ' + fmt(num('lcThrottle', 100)) + '%.'; }],
    lcPitch: ['How much the rocket leans over as it climbs.',
      function () { var a = num('lcTargetAlt', 200); return 'A rocket goes up first, then leans sideways — orbit is falling around Earth faster than the ground curves away. At your ' + fmt(a) + ' km target you need about ' + fmt(orbitSpeed(a)) + ' m/s sideways (v = √(μ/r); at the proven 200 km parking orbit, ' + fmt(orbitSpeed(200)) + ' m/s). Now: ' + fmt(num('lcPitch', 0)) + '° from vertical.'; }],
    lcMissionDestination: ['Where are we going after Earth orbit?',
      function () { var p = fuelPlan(); return 'Earth orbit: parking orbit is the destination, no departure burn. Manual: you fly arrival yourself, guidance will not capture. Every other trip starts in Earth parking orbit. Leaving needs extra speed (Δv): Moon departure ≥ ' + fmt(3132) + ' m/s, Mars escape ≥ ' + fmt(3226) + ' m/s from 200 km — lower bounds, capture costs more. Moon orbit total is ~3,600 m/s flown (declare ≥24,000 kg to capture, 27,000 kg proven one-way on Falcon Heavy at Reserve 30 t/core); the round trip home needs ~3,870 m/s flown (27,500 kg + lunar shield + Reserve 30, proven). Your declared fuel gives ' + fmt(p.dv) + ' m/s. Mars orbit total is ~5,350 m/s ideal in the closing Dec 2026 window (~49,100 kg declared, beyond Heavy lift even expendable; capture proven headless from transfer state, full flight at a liftable declaration is not). Dragon life support, radiation and power for a ~7-month cruise are not modelled. Those Moon/Mars declarations are Crew Dragon numbers. ' + (p.dest && p.dest !== 'earth' && p.dest !== 'manual' && p.dest !== 'moon' && p.dest !== 'mars' ? destinationFor(p.dest).note : ''); }],
    lcDragonFuel: ['This is how much fuel you promise the ship before launch.',
      function () { var p = fuelPlan(); return 'Rocket equation: Δv = Isp·g₀·ln(m₀/m_f). Your spacecraft: ' + p.craft.name + ', Isp ' + p.craft.ispS + ' s, ' + p.craft.engine + ' (' + (p.craft.thrustN / 1000) + ' kN). Declared ' + fmt(p.fuel) + ' kg on a ' + fmt(p.dry) + ' kg dry ship → Δv ' + fmt(p.dv) + ' m/s, flown mass ' + fmt(p.flown) + ' kg the Falcon must lift.' + (p.req > 0 ? ' ' + destinationFor(p.dest).name + ' departure alone needs ≥ ' + fmt(p.req) + ' m/s from the proven 200 km parking orbit' + (p.targetAltKm !== 200 ? ' (priced at 200 km, not your ' + fmt(p.targetAltKm) + ' km target)' : '') + ' (declare ≥ ' + fmt(p.reqKg) + ' kg just to leave — that minimum does NOT capture' + (p.dest === 'moon' && p.spacecraft === 'crew-dragon' ? ': 20,000 kg reaches the Moon and runs dry in capture' : '') + ').' : '') + (p.dest === 'moon' && p.spacecraft === 'crew-dragon' ? ' Moon orbit total ~3,600 m/s flown: declare ≥24,000 kg to capture, 27,000 kg proven one-way (Falcon Heavy, Reserve 30 t/core, 178×204 km parking orbit, all cores land). Round trip home ~3,870 m/s flown: 27,500 kg + lunar shield + Reserve 30 proven (180×203 km, splashdown home, thin fuel margin); 27,000 kg with the lunar shield captures but cannot fund the return burn. More is not always better: 32,000 kg declared is too heavy to reach parking orbit at all.' : '') + (p.dest === 'moon' && p.spacecraft !== 'crew-dragon' ? ' The proven Moon declarations (27,000 / 27,500 kg) are Crew Dragon settings and do not transfer to this spacecraft.' : '') + ' Declared fuel is honoured exactly, never silently capped.'; }],
    lcPayload: ['How heavy the capsule is when it leaves the ground.',
      function () { var p = fuelPlan(); return 'Heavier ship, same fuel = less Δv (rocket equation). Capsule ' + fmt(p.capsule) + ' kg; with declared fuel the flown mass is ' + fmt(p.flown) + ' kg. If the Falcon cannot lift it to orbit, physics says so — nothing is faked.'; }],
    lcTargetAlt: ['How high your parking orbit circles above Earth.',
      function () { var a = num('lcTargetAlt', 200); return 'Circular orbit speed v = √(μ/r), μ = 3.986×10¹⁴ m³/s². At ' + fmt(a) + ' km: r = ' + fmt(6371 + a) + ' km, v = ' + fmt(orbitSpeed(a)) + ' m/s, one lap ≈ ' + (2 * Math.PI * (6371 + a) / (orbitSpeed(a) / 1000) / 60).toFixed(1) + ' minutes.'; }],
    lcTargetInc: ['How tilted your orbit ring is versus the equator.',
      function () { var i = num('lcTargetInc', 28.6084), v = orbitSpeed(num('lcTargetAlt', 200));
        return 'LC-39A sits at 28.6° latitude, so Earth rotation already gives ≈408 m/s east and a due-east launch (azimuth 90°) flies a 28.6° inclination — the minimum directly reachable. Launch azimuth sets inclination: cos(i) = cos(lat)·sin(azimuth); ISS 51.6° needs azimuth ≈45.0°. Below 28.6° needs an expensive plane change Δv = 2·v·sin(Δi/2) (≈' + fmt(2 * v * Math.sin(Math.max(0, 28.6084 - i) * Math.PI / 360)) + ' m/s for ' + i.toFixed(1) + '°). The parking-orbit plane is inclined to the Moon plane, so phasing/plane-alignment burns are part of the Moon budget.'; }],
    lcHeatShield: ['The shield that burns away so the crew does not.',
      function () { var p = fuelPlan(); var where = p.dest === 'moon' ? 'Coming home from the Moon you hit air at ~11.0 km/s'
        : p.dest === 'mars' ? 'The shield matters for coming back to Earth; no Mars return guidance is modelled yet, and a Mars return could arrive faster than a lunar one'
        : p.dest === 'earth' || p.dest === 'manual' ? 'Coming home from Earth orbit you hit air at ~7.8 km/s'
        : 'No return guidance from ' + destinationFor(p.dest).name.replace(/ orbit$/, '') + ' is modelled, so no entry speed is claimed for it; for reference, Earth-orbit entry is ~7.8 km/s and lunar return ~11.0 km/s';
        return where + '; kinetic energy ½mv² becomes heat. ' + (p.shield.id === 'lunar'
        ? 'Lunar-return shield: 850 kg ablative, ~790 MJ/m² capacity, +530 kg dry mass — proven to survive lunar entry in this model. The shield alone is not the round trip: with it fitted on Crew Dragon, declare ~27,500 kg at Reserve 30 t/core (37,530 kg flown) so the return burn is funded too; 27,000 kg captures but cannot come home. Those declarations do not transfer to the other spacecraft. On an Earth-orbit or Mars flight it is mass you may not need.'
        : 'LEO shield: 320 kg ablative, ~300 MJ/m² capacity — enough from Earth orbit, NOT enough from the Moon; it breaks up, physics decides. With this shield a Crew Dragon Moon flight is one-way: fit the lunar shield and declare ~27,500 kg to come home.'); }],
    lcLunarOrbit: ['The shape of your loop around the Moon.',
      function () { return 'Elliptical capture is the fuel-optimal proven round trip. A low circular orbit (100 km, Apollo-style) costs far more: capture + circularise + return needs ~61,000 kg declared in this model — beyond Heavy lift. Warn-and-allow: pick it and physics decides.'; }],
    lcReserve: ['Fuel the booster keeps in its pocket to fly home and land.',
      function () { var p = fuelPlan(); var judge = p.vehicle === 'falcon-heavy' && p.flown > 27000
        ? (p.reserveT > 32 ? ' ⚠ At ' + fmt(p.flown) + ' kg flown this reserve is beyond the proven setting: at 37,530 kg flown, 34 t/core → periapsis 100 km, 35 → 4 km, 36 → −82 km (33 is untested) — the ship falls back. Proven is 30.'
          : p.reserveT < 30 ? ' ⚠ At ' + fmt(p.flown) + ' kg flown this reserve is below the proven setting: 28 t/core reaches orbit but the side cores separate too hot and crash in the model (29 is untested) — proven recovery is 30.'
          : p.reserveT === 30 ? ' ✓ This is the proven recovery reserve for the Crew Dragon Moon ship.'
          : ' 31–32 t/core still orbits and lands at Crew Dragon round-trip mass in the model; 30 is the proven setting.')
        : '';
        return 'Reserve is per core. More reserve = safer landing, less lift for the ship. Proven Heavy Crew Dragon Moon settings: 30 t/core with 27,000 kg declared (one-way) or 27,500 kg + lunar shield (round trip) — parking orbit ~180×203 km, all three cores land. 32 t/core still orbits and lands at round-trip mass; 34–36 t/core does not reach stable orbit; 28 t/core orbits but crashes the side cores. A Mars declaration heavy enough to matter leaves no recovery margin in this model. Now: ' + fmt(p.reserveT) + ' t/core.' + judge; }],
    lcFreeLanding: ['Let the booster come down wherever physics takes it.',
      function () { return 'Off: guidance targets the landing zone. On: untargeted descent — watch the real trajectory, drag and landing burn decide the spot.'; }],
    lcLandDown: ['How far downrange the booster aims to land.',
      function () { return 'Downrange distance trades against reserve fuel: flying back to the launch site costs a boostback burn; landing far downrange on a droneship is cheaper. Blank = the scene landing zone.'; }],
    lcContinueDragon: ['After the booster lets go, stay with the crew capsule.',
      function () { return 'The booster falls back and lands on its own; your camera and controls continue with Dragon and the second stage to orbit — and onward to your chosen destination if fuel was declared.'; }],
    lcStageBtn: ['Drop the empty booster now, by hand.',
      function () { return 'Staging sheds dead mass so the second stage pushes only what matters (rocket equation again). Too early and you throw away speed; too late and you carry empties. Physics decides.'; }],
    lcAbortBtn: ['Emergency: cut thrust and pull the capsule away.',
      function () { return 'Abort fires the escape system and ends the ascent. In this sim it is a real physics sequence, not a reset button.'; }],
    lcThrottleAuto: ['Give the gas pedal back to the autopilot.',
      function () { return 'Auto throttle manages Max-Q and engine limits; your slider overrides it until you hand it back.'; }],
    lcVapor: ['The white cloud boiling off the cold rocket.',
      function () { return 'Cryogenic propellant chills the air; water vapour condenses into the visible cloud. Visual density only — flight physics unchanged.'; }],
    lcGrid: ['How fine the smoke/fluid simulation grid is.',
      function () { return 'More cells = finer smoke, more GPU cost. On a phone, smaller is smoother; the flight physics is identical either way.'; }],
    lcDomain: ['How big the simulated smoke volume around the pad is.',
      function () { return 'A bigger box holds more of the launch cloud before it leaves the simulation; it costs memory. Visual only.'; }],
    lcWind: ['Wind at the pad, pushing smoke and the rocket.',
      function () { return 'Wind adds drag force F = ½ρv²C_dA sideways; guidance leans into it. Now: ' + (val('lcWind') || '—') + ' m/s.'; }],
    lcPadScale: ['Width of the launch pad in the scene.',
      function () { return 'Scene scale for the pad dressing; vehicle physics uses real metres regardless.'; }],
    lcPadOffset: ['Pad height offset in the scene.',
      function () { return 'Visual seating of the pad on the terrain; physics altitude is measured from the real surface.'; }],
    lcEntryProfile: ['How steep the capsule dives back into the air.',
      function () { return 'Shallow: longer, gentler heating, risk of skipping back out. Steep: shorter, hotter, more g. Entry speed from the Moon ~11.0 km/s vs ~7.8 km/s from Earth orbit; Mars return entry is not modelled yet.'; }],
    lcEntryDensity: ['How thick the air is on entry day.',
      function () { return 'Drag and heating scale with air density ρ (q = ½ρv²). Thin air = deeper penetration before slowing; dense air = earlier, harder deceleration.'; }],
    lcEntryCondition: ['How worn the heat shield is.',
      function () { return 'A worn shield has less ablative material left — same heat, less margin. Capacity is consumed as it ablates.'; }],
    lcEntryBank: ['Rolling the capsule to steer with lift.',
      function () { return 'The capsule makes a little lift; banking points that lift sideways or down to control range and g-load — how Apollo flew a gentle entry instead of a ballistic dive.'; }],
    lcReturnBurn: ['A small burn to drop out of orbit toward home.',
      function () { return 'Deorbit needs only ~100 m/s backwards: lower the far side of the orbit into the atmosphere and drag does the rest.'; }],
    lcChuteMode: ['When the parachutes are allowed to open.',
      function () { return 'Drogues first to stabilise, then mains — opening too fast tears canopies (dynamic pressure q = ½ρv² again). Automatic respects the limits; Hold makes you call it. Model windows: drogues at ≤5,486 m and ≤160 m/s, mains at ≤1,829 m and ≤55 m/s.'; }]
  };

  /* Destination-aware arrival step (owner correction 2026-12-14:
   * "Shield & Moon orbit" implied the Moon is the only place we can
   * go). Step 4's name, note and controls follow the destination
   * chosen in Step 2, with each destination's proven/honest status. */
  var DESTINATIONS = {
    earth: { name: 'Earth orbit', arrivalTitle: 'Shield & Earth orbit',
      note: 'Earth orbit is the destination — no departure or capture burn. Target altitude and inclination were set in the Destination step. The LEO shield is enough for coming home; the lunar shield only adds 530 kg here.' },
    moon: { name: 'Moon orbit', arrivalTitle: 'Shield & lunar orbit',
      note: 'Elliptical capture is the proven recoverable round trip at 27,500 kg declared + lunar shield + Reserve 30 t/core on Falcon Heavy (180×203 km parking orbit, all cores land, splashdown home). One-way proven: 27,000 kg + Reserve 30. A low circular orbit is warn-and-allow: capture + return needs ~61,000 kg declared, beyond Heavy lift in this model.' },
    mars: { name: 'Mars orbit', arrivalTitle: 'Shield & Mars capture',
      note: 'Elliptical Mars capture is proven headless from transfer state. Getting there in the closing Dec 2026 window needs ~49,100 kg declared — beyond Heavy lift; no Mars return guidance, life support, radiation or power is modelled yet.' },
    manual: { name: 'Manual', arrivalTitle: 'Arrival & shield',
      note: 'Manual: guidance will not capture for you — arrival is flown by hand and physics decides. The shield choice still decides whether an Earth entry survives.' }
  };
  /* Any body app.js offers as a destination (every registry body
   * with gravity) gets its own honest card — never the Earth-orbit
   * fallback. Only Moon/Mars have priced totals; every other body
   * is escape-priced with capture/guidance/life-support limits
   * stated, because none of that is proven for it. */
  function destinationFor(id) {
    if (DESTINATIONS[id]) return DESTINATIONS[id];
    var opt = null, sel = $('lcMissionDestination');
    if (sel && sel.options) for (var i = 0; i < sel.options.length; i++)
      if (sel.options[i].value === id) opt = sel.options[i].textContent;
    var name = opt || (id ? id.charAt(0).toUpperCase() + id.slice(1) + ' orbit' : 'Earth orbit');
    var body = name.replace(/ orbit$/, '');
    return { name: name, arrivalTitle: 'Shield & ' + body + ' arrival',
      note: body + ' is not a proven flight in this model: no capture guidance, return guidance, life support, radiation or power is modelled for it. The fuel card prices Earth escape only (a lower bound from the proven 200 km parking orbit) — capture at ' + body + ' costs more and is not proven. Warn-and-allow: declare fuel and physics decides.' };
  }
  function destination() { return destinationFor(val('lcMissionDestination') || 'earth'); }

  var STEPS = [
    { title: 'Rocket', ids: ['lcVehicle', 'lcSpacecraft', 'lcFollowCore', 'lcGuidance'] },
    { title: 'Destination', ids: ['lcMissionDestination', 'lcTargetAlt', 'lcTargetInc'] },
    { title: 'Fuel', ids: ['lcDragonFuel', 'lcPayload'] },
    { title: 'Arrival & shield', ids: ['lcHeatShield', 'lcLunarOrbit'] },
    { title: 'Landing', ids: ['lcReserve', 'lcLandDown', 'lcFreeLanding', 'lcContinueDragon'] },
    { title: 'Fly', ids: ['lcThrottle', 'lcPitch', 'lcStageBtn', 'lcThrottleAuto', 'lcAbortBtn'] },
    { title: 'Lab', ids: [] }
  ];

  function stepTitle(i) { return i === 3 ? destination().arrivalTitle : STEPS[i].title; }

  /* Radio option groups (owner bug 2026-12-15): the walkthrough
   * choices were native <select> dropdowns, so on the phone a tap
   * gave no persistent visible "this one is selected" state — the
   * owner could not see that e.g. Follow = Crew Dragon had taken.
   * Every select in the sheet now also renders as a radio group:
   * filled dot + accent border/background + bold on the chosen
   * option, aria-checked on every option, roving tabindex and
   * arrow-key movement. The native select stays in the DOM (hidden)
   * as the single source of truth app.js reads by id; a radio tap
   * sets its value and fires input+change so every existing
   * handler runs exactly as before. Sync runs on show, after any
   * change settles (app.js may revert a choice, e.g. vehicle locked
   * in flight or Falcon 9 side-booster follow), and on the 1 s
   * phase interval, so the visible state can never drift from the
   * value that will actually fly. */
  var RADIO_SHORT = {
    lcVehicle: { falcon9: 'Falcon 9', 'falcon-heavy': 'Falcon Heavy' },
    lcFollowCore: { centre: 'Centre', 'side-left': 'Left', 'side-right': 'Right', dragon: 'Crew Dragon' },
    lcGuidance: { autopilot: 'Autopilot', manual: 'Manual' },
    lcMissionDestination: { earth: 'Earth orbit', moon: 'Moon orbit', mars: 'Mars orbit', manual: 'Manual' },
    lcHeatShield: { leo: 'LEO shield', lunar: 'Lunar shield' },
    lcLunarOrbit: { 0: 'Elliptical', 100: 'Circular 100 km', 300: 'Circular 300 km', 1000: 'Circular 1,000 km', 2000: 'Circular 2,000 km' }
  };
  var radioGroups = []; /* {ctl, buttons:[{btn,value}]} */
  function syncRadios() {
    radioGroups.forEach(function (g) {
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
    var cont = $('lcContinueDragon');
    if (cont) {
      var armed = root.__lcContinueArmed !== false;
      cont.setAttribute('aria-pressed', armed ? 'true' : 'false');
      cont.classList.toggle('on', armed);
    }
    var free = $('lcFreeLanding');
    if (free && free.closest('label'))
      free.closest('label').classList.toggle('wt-checked', !!free.checked);
  }
  function enhanceSelect(ctl) {
    if (!ctl || ctl.tagName !== 'SELECT' || ctl.dataset.wtRadio) return;
    if (ctl.id === 'lcSpacecraft') { ctl.classList.add('wt-dropdown'); return; } /* owner: dropdown, not listed radios */
    var host = ctl.closest('label') || ctl.parentElement;
    if (!host) return;
    ctl.dataset.wtRadio = '1';
    var group = document.createElement('div');
    group.className = 'wt-radios';
    group.setAttribute('role', 'radiogroup');
    var labelText = '';
    host.childNodes.forEach(function (n) {
      if (n.nodeType === 3) labelText += n.textContent;
    });
    group.setAttribute('aria-label', labelText.trim() || ctl.id);
    group.dataset.for = ctl.id;
    var entry = { ctl: ctl, buttons: [] };
    Array.prototype.forEach.call(ctl.options, function (opt) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wt-radio';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.dataset.value = opt.value;
      b.title = opt.textContent;
      b.setAttribute('aria-label', opt.textContent);
      if (opt.disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      var short = (RADIO_SHORT[ctl.id] || {})[opt.value];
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
    host.appendChild(group);
    ctl.classList.add('wt-native-hidden');
    ctl.setAttribute('aria-hidden', 'true');
    ctl.tabIndex = -1;
    radioGroups.push(entry);
  }


  /* Pure summary judgement (executed by tests per destination and
   * spacecraft): totals are mission totals, never departure alone;
   * proven settings are Crew Dragon settings and are only claimed
   * for Crew Dragon; unproven destinations never read "enough". */
  function summaryText(p) {
      var destName = destinationFor(p.dest || 'earth').name;
      var crew = p.spacecraft === 'crew-dragon';
      var line = destName + ' · fuel ' + fmt(p.fuel) + ' kg → Δv ' + fmt(p.dv) + ' m/s';
      var totalReq = p.dest === 'moon' ? (p.shield.id === 'lunar' ? 3870 : 3600)
        : p.dest === 'mars' ? 5350 : 0;
      var warn = false;
      if (totalReq > 0) line += p.dv >= totalReq * 1.02 ? ' · enough for the total, with margin ✓'
        : p.dv >= totalReq ? ' · enough for the total, thin margin — fly the proven setting exactly'
        : p.dv >= p.req ? ' · departure only — capture total short ⚠'
        : ' · short: declare ≥ ' + fmt(p.reqKg) + ' kg just to depart ⚠';
      if (totalReq > 0 && p.dv < totalReq) warn = true;
      if (!totalReq && p.req > 0) {
        line += p.dv >= p.req
          ? ' · Earth escape priced (≥ ' + fmt(p.req) + ' m/s from 200 km) — capture at ' + destName.replace(/ orbit$/, '') + ' is not proven or priced ⚠'
          : ' · short of Earth escape: declare ≥ ' + fmt(p.reqKg) + ' kg just to leave ⚠';
        warn = true;
      }
      line += ' · flown ' + fmt(p.flown) + ' kg';
      if (p.dest === 'mars') line += crew
        ? ' · Mars capture needs ~5,350 m/s total (~49,100 kg declared on Crew Dragon) — beyond Heavy lift this decade ⚠'
        : ' · Mars capture needs ~5,350 m/s total; the ~49,100 kg figure is the Crew Dragon declaration and does not transfer to this spacecraft ⚠';
      if (p.dest === 'moon') {
        line += !crew
          ? ' · proven Moon settings are Crew Dragon settings — not proven for this spacecraft ⚠'
          : p.shield.id === 'lunar'
          ? ' · round trip proven: Falcon Heavy + 27,500 kg + lunar shield + Reserve 30 t/core (180×203 km, all cores land)'
          : ' · one-way proven: Falcon Heavy + 27,000 kg + Reserve 30 t/core; LEO shield cannot survive lunar return — round trip needs lunar shield + 27,500 kg';
        if (!crew) warn = true;
        if (p.vehicle !== 'falcon-heavy' && p.flown > 20000) {
          line += ' · ⚠ Falcon 9 cannot lift this Moon mass to orbit — select Falcon Heavy'; warn = true;
        } else if (p.flown > 27000 && p.reserveT > 32) {
          line += ' · ⚠ Reserve ' + fmt(p.reserveT) + ' t/core misses stable parking orbit at this mass — proven 30'; warn = true;
        } else if (p.flown > 27000 && p.reserveT < 30) {
          line += ' · ⚠ Reserve ' + fmt(p.reserveT) + ' t/core orbits but side cores crash in the model — proven 30'; warn = true;
        }
        if (crew && p.fuel > 28000) {
          line += ' · ⚠ over-declared: beyond the heaviest proven recoverable declaration (28,000 kg); 29,000 kg+ misses stable parking orbit in the model'; warn = true;
        }
      }
      if (p.flown > 38030 && p.dest !== 'earth' && p.dest !== 'manual' && p.dest !== 'moon') {
        line += ' · ⚠ flown mass beyond the heaviest proven recoverable ship (38,030 kg flown); 42,030 kg flown cannot reach parking orbit in the model'; warn = true;
      }
      if (p.dest === 'earth') line += ' · no departure burn needed';
      if (p.dest === 'manual') line += ' · manual arrival — guidance will not capture';
      if (p.req > 0 && p.targetAltKm && p.targetAltKm !== 200)
        line += ' · departure priced at the proven 200 km parking orbit, not your ' + fmt(p.targetAltKm) + ' km target';
      return { line: line, warn: warn };
  }

  function build() {
    var grid = document.querySelector('.lcFlightGrid');
    if (!grid || $('wtSheet')) return;
    /* Paragraph walls out: every <small> explanation in Flight control
     * is replaced by the per-control info cards. Warning elements stay
     * in the DOM (app.js writes them) but are summarised, not shown raw. */
    grid.querySelectorAll('small').forEach(function (s) { s.style.display = 'none'; });

    var sheet = document.createElement('section');
    sheet.id = 'wtSheet'; sheet.hidden = true;
    sheet.setAttribute('aria-label', 'Flight setup walkthrough');
    sheet.innerHTML =
      '<div class="wt-head"><b id="wtTitle">Flight setup</b>' +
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
      '<p id="wtInfoSimple"></p><p id="wtInfoScience"></p>';
    document.body.appendChild(card);

    var stepEls = STEPS.map(function (step, i) {
      var el = document.createElement('div');
      el.className = 'wt-step'; el.dataset.step = i; el.hidden = i !== 0;
      $('wtBody').appendChild(el);
      step.ids.forEach(function (id) {
        var ctl = $(id); if (!ctl) return;
        var host = ctl.closest('label') || ctl;
        el.appendChild(host);
        addInfo(host, id);
        enhanceSelect(ctl);
      });
      return el;
    });
    /* Arrival note: honest per-destination status inside Step 4. */
    var arrivalNote = document.createElement('p');
    arrivalNote.id = 'wtArrivalNote'; arrivalNote.className = 'wt-note';
    stepEls[3].appendChild(arrivalNote);

    /* Lab step: the two lab panels live here, off the bottom row. */
    ['lcFx', 'lcReturnLab'].forEach(function (id) {
      var d = $(id); if (!d) return;
      stepEls[STEPS.length - 1].appendChild(d);
      d.querySelectorAll('label').forEach(function (label) {
        var ctl = label.querySelector('select,input');
        if (ctl && INFO[ctl.id]) addInfo(label, ctl.id);
        if (ctl) enhanceSelect(ctl);
      });
    });

    function addInfo(host, id) {
      if (!INFO[id] || host.querySelector('.wt-i')) return;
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
    var infoReturnFocus = null;
    function openInfo(id, fromBtn) {
      var info = INFO[id]; if (!info) return;
      $('wtInfoSimple').textContent = info[0];
      $('wtInfoScience').textContent = info[1]();
      card.hidden = false; document.body.classList.add('wt-info-open');
      infoReturnFocus = fromBtn || null;
      var closeBtn = $('wtInfoClose');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
    function closeInfo() {
      if (card.hidden) return;
      card.hidden = true; document.body.classList.remove('wt-info-open');
      if (infoReturnFocus && document.contains(infoReturnFocus))
        infoReturnFocus.focus({ preventScroll: true });
      infoReturnFocus = null;
    }
    $('wtInfoClose').onclick = closeInfo;
    document.addEventListener('pointerdown', function (e) {
      if (!card.hidden && !card.contains(e.target) && !e.target.classList.contains('wt-i')) closeInfo();
    }, true);

    var cur = 0;
    function summary() {
      var r = summaryText(fuelPlan());
      $('wtSummary').textContent = r.line;
      $('wtSummary').classList.toggle('wt-warn', r.warn);
    }
    function show(i) {
      cur = Math.max(0, Math.min(STEPS.length - 1, i));
      stepEls.forEach(function (el, j) { el.hidden = j !== cur; });
      $('wtStepTitle').textContent = 'Step ' + (cur + 1) + ' of ' + STEPS.length + ' — ' + stepTitle(cur);
      $('wtDots').innerHTML = STEPS.map(function (_, j) {
        return '<span class="wt-dot' + (j === cur ? ' on' : '') + '"></span>';
      }).join('');
      $('wtBack').disabled = cur === 0;
      $('wtNext').textContent = cur === STEPS.length - 1 ? 'Done ✓' : 'Next ›';
      arrivalNote.textContent = destination().note;
      syncRadios();
      /* Lunar orbit choice only matters for the Moon; other
       * destinations get their own arrival title/note above. */
      var lunar = $('lcLunarOrbit'), isMoon = val('lcMissionDestination') === 'moon';
      if (lunar && lunar.closest('label')) lunar.closest('label').style.display = isMoon ? '' : 'none';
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
    function open(step) {
      sheet.hidden = false;
      document.body.classList.add('wt-open');
      show(typeof step === 'number' ? step : cur);
    }
    function close() {
      dismissedForFlight = true;
      sheet.hidden = true; card.hidden = true; document.body.classList.remove('wt-info-open');
      document.body.classList.remove('wt-open');
    }
    $('wtBack').onclick = function () { show(cur - 1); };
    $('wtNext').onclick = function () { cur === STEPS.length - 1 ? close() : show(cur + 1); };
    $('wtClose').onclick = close;
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!card.hidden) { e.preventDefault(); e.stopPropagation(); closeInfo(); }
      else if (!sheet.hidden) { e.preventDefault(); close(); }
    }, true);
    sheet.addEventListener('input', function () { summary(); syncRadios(); });
    sheet.addEventListener('change', function () { show(cur); setTimeout(syncRadios, 0); });

    /* The ✈️ flight-control icon opens the walkthrough instead of the
     * old scrolling panel. The details element stays for app wiring;
     * its grid is now empty and never shown. */
    var lab = $('lcFlightLab');
    if (lab) {
      lab.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        sheet.hidden ? open() : close();
      }, true);
    }

    /* Eye-cycle position dots: icon only, no view name. */
    var eye = $('lcCamEye');
    if (eye && root.UniverseLaunchCam) {
      var dots = document.createElement('span');
      dots.className = 'wt-eye-dots'; dots.setAttribute('aria-hidden', 'true');
      eye.appendChild(dots);
      var syncDots = function () {
        var inOrbit = document.body.classList.contains('mission-orbit');
        var views = inOrbit ? (root.UniverseLaunchCam.DESTINATION_VIEWS || root.UniverseLaunchCam.VIEWS) : root.UniverseLaunchCam.VIEWS;
        var mode = inOrbit ? (root.__destinationEyeStop || 'observer') : root.UniverseLaunchCam.mode(); /* batch68 dots follow destination cycle after handoff */
        dots.innerHTML = views.map(function (v) {
          return '<span class="wt-eye-dot' + (v === mode ? ' on' : '') + '"></span>';
        }).join('');
        eye.setAttribute('aria-label', 'Camera — ' + mode + ' view, tap to switch'); /* batch128 */
      };
      eye.addEventListener('click', function () { setTimeout(syncDots, 0); });
      root.__syncEyeDots = syncDots; /* batch128 programmatic resync */
      syncDots();
    }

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
      if (!launching && wasLaunching) dismissedForFlight = false; /* fresh setup next entry only */
      wasLaunching = launching;
      if (root.__syncEyeDots) root.__syncEyeDots(); /* batch128 SECO/return resync */
    }
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(launchingTick).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } else setInterval(launchingTick, 1000);
    document.addEventListener('change', function(){ if(!sheet.hidden) syncRadios(); });

    root.UniverseWalkthrough = {
      open: open, close: close, show: show, summary: summary,
      step: function () { return cur; }, steps: STEPS.length,
      infoIds: Object.keys(INFO), fuelPlan: fuelPlan, stepTitle: stepTitle,
      destination: function () { return destination().name; },
      dismissedForFlight: function () { return dismissedForFlight; },
      isOpen: function () { return !sheet.hidden; },
      syncRadios: syncRadios,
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
    show(0);
  }

  /* Pure teaching core, exported so tests execute the production
   * card builders per destination/spacecraft (polish34). */
  var core = { INFO: INFO, DESTINATIONS: DESTINATIONS, destinationFor: destinationFor,
    fuelPlan: fuelPlan, summaryText: summaryText, orbitSpeed: orbitSpeed,
    infoIds: Object.keys(INFO) };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.UniverseWalkthroughCore = core;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
    else build();
  }
})(typeof window !== 'undefined' ? window : globalThis);
