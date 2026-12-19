/* Mobile walkthrough UI (owner order 2026-12-14): presentation/flow only; full notes in git history (trimmed for shell budget, route-audit). */
(function (root) {
  'use strict';
  var $ = function (id) { return typeof document === 'undefined' ? null : document.getElementById(id); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var num = function (id, d) { var v = parseFloat(($(id) || {}).value); return isFinite(v) ? v : d; };
  var val = function (id) { var e = $(id); return e ? e.value : ''; };

  function fuelPlan() {
    var id=val('lcSpacecraft')||'crew-dragon',craft=root.UniverseVehicles.get(id);
    var shield=root.UniversePhysics.heatShield(val('lcHeatShield')||'leo');
    var capsule=num('lcPayload',12519),dest=val('lcMissionDestination')||'earth';
    var plan=root.UniverseVehicles.plan(num('lcDragonFuel',0),capsule,dest,shield.id,id);
    return {craft:craft,shield:shield,capsule:capsule,flown:plan.flownMassKg,dry:plan.dryKg,
      fuel:plan.fuelKg,onboard:plan.onboardKg,kit:plan.declaredKg,dv:plan.dvMps,req:plan.requiredDvMps,
      reqKg:plan.requiredFuelKg,dest:dest,vehicle:val('lcVehicle'),reserveT:num('lcReserve',30),
      spacecraft:id,targetAltKm:num('lcTargetAlt',200)};
  }
  function orbitSpeed(altKm) { var mu = 3.986004418e14, r = 6371000 + altKm * 1000; return Math.sqrt(mu / r); }

  /* Teaching copy: first line child-simple, then the real science
   * with live numbers. Assumptions stated where the model assumes. */
  var INFO = {
    lcVehicle: ['Pick your rocket. One booster, or three strapped together for heavy trips.',
      function () { return val('lcVehicle') === 'falcon-heavy'
        ? 'Falcon Heavy = 3 Falcon 9 cores, 27 Merlin engines. The two side boosters land back at LZ-1/LZ-2, the centre core on a droneship. It can lift the heavy fuel load a Crew Dragon Moon trip needs at Reserve 30 t/core (proven for Crew Dragon: 27,000 kg declared one-way, 27,500 kg + lunar shield round trip, all cores land) — at 34–36 t/core the same ship misses parking orbit, physics decides. It is the only vehicle here that even approaches a Mars declaration.'
        : 'Falcon 9 = 1 core, 9 Merlin engines, booster lands back for reuse. Enough for Earth orbit; a Moon- or Mars-orbit ship with honest fuel is too heavy for it in this model (the 36,500 kg flown Crew Dragon Moon ship never reaches orbit on Falcon 9) — physics will show you.'; }],
    lcSpacecraft: ['Small jets push gently. A service module gives a stronger push but adds weight.',
      function(){var p=fuelPlan(),f=p.craft.thrustN;return p.craft.engine+' · '+fmt(f)+' N. Initial acceleration a = F/m = '+(f/p.flown).toFixed(3)+' m/s². Flow = F/(Isp × g₀) = '+(f/(p.craft.ispS*9.80665)).toFixed(3)+' kg/s.';}],
    lcFollowCore: ['Which booster you ride with and steer by hand.',
      function () { return 'Manual guidance flies the selected core; the other cores stay on guidance and land themselves. Each landing is its own physics body — never a copy-paste.'; }],
    lcGuidance: ['Autopilot flies the maths for you. Manual puts the stick in your hand.',
      function () { return 'Autopilot computes the gravity turn and burns live from the physics state. Manual: your throttle and pitch, real consequences — the sim warns, never refuses, and a crash is a possible honest outcome.'; }],
    lcThrottle: ['How hard the engines push, like a gas pedal.',
      function () { return 'Thrust = throttle × max thrust. Real Falcon throttles down near Max-Q (peak air pressure, q = ½ρv²) so the rocket is not crushed by its own speed. Now: ' + fmt(num('lcThrottle', 100)) + '%.'; }],
    lcPitch: ['How much the rocket leans over as it climbs.',
      function () { var a = num('lcTargetAlt', 200); return 'A rocket goes up first, then leans sideways — orbit is falling around Earth faster than the ground curves away. At your ' + fmt(a) + ' km target you need about ' + fmt(orbitSpeed(a)) + ' m/s sideways (v = √(μ/r); at the proven 200 km parking orbit, ' + fmt(orbitSpeed(200)) + ' m/s). Now: ' + fmt(num('lcPitch', 0)) + '° from vertical.'; }],
    lcMissionDestination: ['Choose where to go after you circle Earth.',
      function(){var p=fuelPlan();return p.dest==='manual'?'You decide when to leave. No automatic arrival burn.':p.dest==='earth'?'Stay around Earth. Circular speed v = √(μ/r) ≈ '+fmt(orbitSpeed(p.targetAltKm))+' m/s.':'From a 200 km orbit, departure alone needs at least '+fmt(p.req)+' m/s in this model. Braking on arrival needs more fuel.';}],
    lcDragonFuel: ['Extra fuel lets you change speed more. The rocket must lift every extra kilogram.',
      function(){var p=fuelPlan();return (p.onboard?fmt(p.onboard)+' kg aboard + '+fmt(p.kit)+' kg added. ':'')+'Δv = Isp × g₀ × ln(wet/dry) = '+p.craft.ispS+' × 9.81 × ln('+fmt(p.flown)+'/'+fmt(p.dry)+') ≈ '+fmt(p.dv)+' m/s.';}],
    lcPayload: ['The scale counts the capsule, its fuel and any extra gear.',
      function(){var p=fuelPlan();return 'Wet mass = dry mass + fuel = '+fmt(p.dry)+' + '+fmt(p.fuel)+' = '+fmt(p.flown)+' kg. '+(p.onboard?'Onboard fuel is inside the capsule mass. Extra kit fuel adds weight.':'Service module mass is included in the dry floor.');}],
    lcTargetAlt: ['How high your parking orbit circles above Earth.',
      function () { var a = num('lcTargetAlt', 200); return 'Circular orbit speed v = √(μ/r), μ = 3.986×10¹⁴ m³/s². At ' + fmt(a) + ' km: r = ' + fmt(6371 + a) + ' km, v = ' + fmt(orbitSpeed(a)) + ' m/s, one lap ≈ ' + (2 * Math.PI * (6371 + a) / (orbitSpeed(a) / 1000) / 60).toFixed(1) + ' minutes.'; }],
    lcTargetInc: ['How tilted your orbit ring is versus the equator.',
      function () { var i = num('lcTargetInc', 28.6084), v = orbitSpeed(num('lcTargetAlt', 200));
        return 'LC-39A sits at 28.6° latitude, so Earth rotation already gives ≈408 m/s east and a due-east launch (azimuth 90°) flies a 28.6° inclination — the minimum directly reachable. Launch azimuth sets inclination: cos(i) = cos(lat)·sin(azimuth); ISS 51.6° needs azimuth ≈45.0°. Below 28.6° needs an expensive plane change Δv = 2·v·sin(Δi/2) (≈' + fmt(2 * v * Math.sin(Math.max(0, 28.6084 - i) * Math.PI / 360)) + ' m/s for ' + i.toFixed(1) + '°). The parking-orbit plane is inclined to the Moon plane, so phasing/plane-alignment burns are part of the Moon budget.'; }],
    lcHeatShield: ['The shield loses material so heat stays out of the cabin.',
      function(){var p=fuelPlan();return 'Kinetic energy = ½mv². Twice the speed means four times the energy. This shield has '+p.shield.ablativeKg+' kg of material, about '+fmt(p.shield.capacityJm2/1e6)+' MJ/m² in the model.';}],
    lcLunarOrbit: ['An oval orbit is cheaper to enter. A circle keeps you at the same height.',
      function(){var h=num('lcLunarOrbit',0);return h?'Circular speed = √(μ/r) ≈ '+fmt(Math.sqrt(4.9049e12/(1737400+h*1000)))+' m/s at '+h+' km.':'On an ellipse you move fastest near the Moon. Orbital speed v = √[μ(2/r − 1/a)], where a is half the long axis.';}],
    lcReserve: ['The booster saves some fuel for landing. Saving more leaves less for the climb.',
      function(){var p=fuelPlan(),n=p.vehicle==='falcon-heavy'?3:1;return 'Reserve = '+n+' × '+p.reserveT+' tonnes = '+fmt(n*p.reserveT*1000)+' kg across the first stage.';}],
    lcFreeLanding: ['Let the booster come down wherever physics takes it.',
      function () { return 'Off: guidance targets the landing zone. On: untargeted descent — watch the real trajectory, drag and landing burn decide the spot.'; }],
    lcLandDown: ['How far downrange the booster aims to land.',
      function () { return 'Downrange distance trades against reserve fuel: flying back to the launch site costs a boostback burn; landing far downrange on a droneship is cheaper. Blank = the scene landing zone.'; }],
    lcContinueDragon: ['After the booster lets go, stay with the crew capsule.',
      function () { return 'The booster falls back and lands on its own; your camera and controls continue with Dragon and the second stage to orbit — and onward to your chosen destination if fuel was declared.'; }],
    lcStageBtn: ['Drop the empty booster now, by hand.',
      function () { return 'Staging sheds dead mass so the second stage pushes only what matters (rocket equation again). Too early and you throw away speed; too late and you carry empties. Physics decides.'; }],
    lcAbortBtn: ['In an emergency, Dragon fires its big side engines to get away from the rocket.',
      function(){return val('lcSpacecraft')==='crew-dragon'?'8 × 71 kN = 568 kN before cant. The angled jets push mostly upward. Flow ≈ 247 kg/s at the model’s 235 s Isp. The smaller jets share this fuel.':'This vehicle uses the ordinary thrust cutoff. The Dragon escape model is for Crew Dragon.';}],
    lcClip: ['Inspect a moving part on the pad.',function(){return 'Choose Mission mode to return to the live flight.';}],
    lcChuteRequest: ['Ask for the parachutes to slow you down.',function(){return 'Drag ≈ ½ρv²CdA. Doubling speed gives four times the drag at the same air density.';}],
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
    earth:{name:'Earth orbit',arrivalTitle:'Earth return',note:'Use the heat shield to come home.'},
    moon:{name:'Moon orbit',arrivalTitle:'Moon approach',note:'For Earth return, use the lunar shield.'},
    mars:{name:'Mars orbit',arrivalTitle:'Mars approach',note:'A Mars launch is still experimental.'},
    manual:{name:'Manual',arrivalTitle:'Manual flight',note:'You control the arrival burn.'}
  };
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
    {title:'Departure', ids:['lcVehicle','lcSpacecraft']},
    {title:'Arrival', ids:['lcMissionDestination']},
    {title:'Earth parking orbit',ids:['lcTargetAlt','lcTargetInc']},
    {title:'Return protection',ids:['lcHeatShield','lcLunarOrbit']},
    {title:'Mass and fuel',ids:['lcPayload','lcDragonFuel']},
    {title:'Booster recovery',ids:['lcReserve','lcLandDown']},
    {title:'Landing',ids:['lcFreeLanding','lcContinueDragon']},
    {title:'Ready to fly',ids:['lcGuidance','lcFollowCore']},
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
  var mainSteps=8,radioGroups=[];
  function stepTitle(i){return i===3?destination().arrivalTitle:STEPS[i].title;}
  function syncRadios(){
    document.querySelectorAll('.wt-step input[type=checkbox]').forEach(el=>el.closest('label')?.classList.toggle('wt-checked',el.checked));
    var cont=$('lcContinueDragon');if(cont){var on=root.__lcContinueArmed!==false;cont.setAttribute('aria-pressed',String(on));cont.classList.toggle('on',on);}
  }
  function enhanceSelect(ctl){
    if(ctl.tagName!=='SELECT')return;
    ctl.classList.add('wt-dropdown');
    var labels={lcSpacecraft:{'crew-dragon':'Crew Dragon','dragon-sm':'Dragon + module','orion-esm':'Orion + ESM'},
     lcLunarOrbit:{0:'Elliptical',100:'100 km circle',300:'300 km circle',1000:'1,000 km circle',2000:'2,000 km circle'},
     lcHeatShield:{leo:'Earth shield',lunar:'Lunar shield'},lcMissionDestination:{manual:'Manual'},
     lcFollowCore:{centre:'Centre',dragon:'Dragon','side-left':'Left','side-right':'Right'}};
    for(const o of ctl.options){if(labels[ctl.id]?.[o.value]){o.title=o.textContent;o.textContent=labels[ctl.id][o.value];}}
  }
  function summaryText(p){
    var warn=p.dv<p.req||p.dest==='mars'||p.flown>38030||(p.vehicle==='falcon9'&&p.flown>20000);
    var line=fmt(p.flown)+' kg · Δv '+fmt(p.dv)+' m/s';
    if(p.dest==='mars')line+=' · experimental';
    else if(p.dv<p.req)line+=' · short of departure';
    else if(warn)line+=' · check lift';
    else if(p.dest==='moon'&&p.shield.id!=='lunar')line+=' · one way';
    return {line:line,warn:warn};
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

    // Move original controls with their listeners, without duplicate IDs.
    ['lcFx','lcReturnLab'].forEach(function(id){var old=$(id);if(old)old.hidden=true;});
    $('wtTools').onclick=function(){show(cur<mainSteps?mainSteps:0);};
    $('lcAbortBtn')?.addEventListener('click',function(){close();});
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
      var tools=cur>=mainSteps,first=tools?mainSteps:0,last=tools?STEPS.length:mainSteps;
      $('wtTitle').textContent=stepTitle(cur);
      $('wtTools').textContent=tools?'Setup':'Tools';
      $('wtStepTitle').textContent=(tools?'Tools ':'Step ')+(cur-first+1)+' of '+(last-first);
      $('wtDots').innerHTML = STEPS.slice(first,last).map(function (_, j) {
        return '<span class="wt-dot' + (j+first === cur ? ' on' : '') + '"></span>';
      }).join('');
      $('wtBack').disabled = cur === first;
      $('wtNext').textContent = cur === mainSteps - 1 || cur === STEPS.length - 1 ? 'Done ✓' : 'Next ›';
      arrivalNote.textContent = destination().note;
      arrivalNote.hidden=cur!==3;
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
    $('wtNext').onclick = function () {
      if(cur===mainSteps-1||cur===STEPS.length-1){close();if(!document.body.classList.contains('launch-hud-open'))$('launchHudBubble')?.click();}
      else show(cur+1);
    };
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
        sheet.hidden ? open(dismissedForFlight ? mainSteps : 0) : close();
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
      if (!launching && wasLaunching) { close(); dismissedForFlight = false; } /* fresh setup next entry only */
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
    show(0);launchingTick();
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
