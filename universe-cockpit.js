/* Universe cockpit panel — self-contained, state-driven, no scripted values.
 *
 * Integration (coordinator owns placement and the simulation):
 *   <link rel="stylesheet" href="universe-cockpit.css">
 *   <script src="universe-cockpit.js"></script>
 *   const cockpit = UniverseCockpit.mount(element, hooks, options);
 *   cockpit.update(partialState);   // merge a telemetry tick
 *   cockpit.setState(fullState);    // replace all telemetry
 *   cockpit.appendEvent({ time, label, level });
 *   cockpit.setCollapsed(true);
 *   cockpit.destroy();
 *
 * Hooks (all optional; a control is disabled while its hook is absent):
 *   onTimeScale(scale)      simulation time acceleration multiplier
 *   onVelocityScale(scale)  commanded-velocity multiplier, separate from time
 *   onAbort()               abort button
 *   onAutopilot(on)         autopilot toggle, next boolean
 *   onSound(on)             sound toggle, next boolean
 *   onCollapse(collapsed)   panel collapsed or expanded
 * A hook may return false (or a promise that rejects) to reject a requested
 * scale/toggle change; the control then keeps its previous position.
 *
 * Options: { state: initialState, collapsed: boolean, title: string }.
 * On a narrow viewport the panel starts collapsed unless collapsed is set.
 *
 * State shape (every field optional; absent values render as a dash):
 *   {
 *     title, phase, clock,                       // strings, shown as supplied
 *     attitude: { pitchDeg, rollDeg, headingDeg },
 *     velocityMps,                               // ship velocity, metres/second
 *     timeScale, velocityScale,                  // current multipliers
 *     deltaV: { remainingMps, budgetMps, usedMps },
 *     fuel: { fraction, percent, massKg, capacityKg },
 *     gForce,                                    // positive load, in g
 *     gGreyout, gBlackout,                       // optional warning markers, in g
 *     cabin: { o2Percent, o2Fraction, o2PartialPressureKpa,
 *              powerW, powerPercent, temperatureC, temperatureK, pressureKpa },
 *     events: [{ time, label, level }],          // level: info|ok|warn|alert
 *     autopilot, soundOn,                        // booleans
 *     bodyGravityMps2, jumpVelocityMps,          // prefills the jump calculator
 *     abortDisabled                              // boolean
 *   }
 * Flat aliases (pitchDeg, deltaVRemainingMps, fuelFraction, cabinO2Percent,
 * sound, gravityMps2, and similar) are also accepted; see normalizeState.
 * Nothing is invented: readouts come only from this state, from arithmetic
 * on it (unit conversions, gauge fractions, jump height/airtime), or from
 * the user's own control and calculator input.
 */
(function (root) {
  'use strict';

  var MISSING = '—';

  /* Sustained positive-load warning markers, in g. These are conservative
   * cockpit warning markers only: real tolerance depends on duration, load
   * direction, suit and crew, so a mission can override them through
   * state.gGreyout / state.gBlackout. They are not medical limits. */
  var G_THRESHOLDS = Object.freeze({ greyout: 3.5, blackout: 5 });

  var TIME_SCALE_PRESETS = Object.freeze([1, 10, 100, 1000]);
  var VELOCITY_SCALE_PRESETS = Object.freeze([0.5, 1, 2, 4]);
  /* Slider positions are log10(scale), so one slider covers slow motion
   * through fast-forward without crowding the low end. */
  var TIME_SCALE_SLIDER = Object.freeze({ minExp: -1, maxExp: 7 });
  var VELOCITY_SCALE_SLIDER = Object.freeze({ minExp: -1, maxExp: 1 });
  var MAX_LOG_ENTRIES = 200;

  /* ---------- pure helpers (exported for Node tests) ---------- */

  function toFiniteNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'string' && value.trim() !== '') {
      var n = Number(value);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function clamp01(value) {
    var n = toFiniteNumber(value);
    return n === null ? null : clamp(n, 0, 1);
  }

  function formatNumber(value, digits) {
    var n = toFiniteNumber(value);
    if (n === null) return MISSING;
    var d = digits === undefined ? 2 : clamp(Math.round(digits), 0, 6);
    var s = n.toLocaleString('en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
    /* A rounded negative zero reads as a fault; show plain zero. */
    if (parseFloat(s.replace(/,/g, '')) === 0) s = s.replace('-', '');
    return s;
  }

  function formatTrimmed(value, maxDigits) {
    var s = formatNumber(value, maxDigits === undefined ? 2 : maxDigits);
    if (s === MISSING || s.indexOf('.') === -1) return s;
    return s.replace(/0+$/, '').replace(/\.$/, '');
  }

  function formatVelocity(mps) {
    var n = toFiniteNumber(mps);
    if (n === null) return MISSING;
    var abs = Math.abs(n);
    if (abs >= 1000) {
      var kms = n / 1000;
      var digits = Math.abs(kms) >= 1000 ? 0 : Math.abs(kms) >= 100 ? 1 : 2;
      return formatNumber(kms, digits) + ' km/s';
    }
    return formatNumber(n, abs >= 100 ? 0 : abs >= 10 ? 1 : 2) + ' m/s';
  }

  function formatPercentFraction(fraction, digits) {
    var n = toFiniteNumber(fraction);
    if (n === null) return MISSING;
    return formatNumber(n * 100, digits === undefined ? 0 : digits) + '%';
  }

  function formatPercentValue(percent, digits) {
    var n = toFiniteNumber(percent);
    if (n === null) return MISSING;
    return formatNumber(n, digits === undefined ? 0 : digits) + '%';
  }

  function formatScale(scale) {
    var n = toFiniteNumber(scale);
    if (n === null || n <= 0) return MISSING;
    if (n >= 1000000) return formatTrimmed(n / 1000000, 1) + 'M×';
    if (n >= 1000) return formatTrimmed(n / 1000, 1) + 'k×';
    return formatTrimmed(n, n < 10 ? 2 : n < 100 ? 1 : 0) + '×';
  }
  function formatMassKg(kg) {
    var n = toFiniteNumber(kg);
    if (n === null) return MISSING;
    if (Math.abs(n) >= 1000) return formatTrimmed(n / 1000, 1) + 'k kg';
    return formatTrimmed(n, 1) + ' kg';
  }

  function formatDegrees(degrees, digits) {
    var n = toFiniteNumber(degrees);
    if (n === null) return MISSING;
    return formatNumber(n, digits === undefined ? 1 : digits) + '°';
  }

  function normalizeHeading(degrees) {
    var n = toFiniteNumber(degrees);
    if (n === null) return null;
    return ((n % 360) + 360) % 360;
  }

  function formatHeading(degrees, digits) {
    var n = normalizeHeading(degrees);
    if (n === null) return MISSING;
    var d = digits === undefined ? 1 : digits;
    /* Rounding can push a heading just under a full turn up to the turn
     * itself; that heading is north again, not a full circle. */
    if (Number(n.toFixed(d)) >= 360) n = 0;
    return formatNumber(n, d) + '°';
  }

  function formatG(gForce, digits) {
    var n = toFiniteNumber(gForce);
    if (n === null) return MISSING;
    return formatNumber(n, digits === undefined ? 2 : digits) + ' g';
  }

  function formatPower(watts) {
    var n = toFiniteNumber(watts);
    if (n === null) return MISSING;
    if (Math.abs(n) >= 1000) return formatTrimmed(n / 1000, 2) + ' kW';
    return formatNumber(n, Math.abs(n) < 10 ? 1 : 0) + ' W';
  }

  function formatTemperatureC(celsius) {
    var n = toFiniteNumber(celsius);
    if (n === null) return MISSING;
    return formatNumber(n, 1) + ' °C';
  }

  /* Vertical jump under constant gravity, no air resistance:
   * height = v² / (2g), airtime = 2v / g. Returns null for input that
   * cannot describe a jump (negative velocity, non-positive gravity,
   * or a missing value) so the UI shows a dash instead of a guess. */
  function jumpCalc(velocityMps, gravityMps2) {
    var v = toFiniteNumber(velocityMps);
    var g = toFiniteNumber(gravityMps2);
    if (v === null || g === null || v < 0 || g <= 0) return null;
    return { heightM: (v * v) / (2 * g), airtimeS: (2 * v) / g };
  }

  function normalizeGThresholds(input) {
    var src = input && typeof input === 'object' ? input : {};
    var greyout = toFiniteNumber(
      src.greyout !== undefined ? src.greyout : src.gGreyout
    );
    var blackout = toFiniteNumber(
      src.blackout !== undefined ? src.blackout : src.gBlackout
    );
    if (
      greyout === null || blackout === null ||
      greyout <= 0 || blackout <= greyout
    ) {
      return { greyout: G_THRESHOLDS.greyout, blackout: G_THRESHOLDS.blackout };
    }
    return { greyout: greyout, blackout: blackout };
  }

  /* Warning level for a sustained positive load. Negative load is a
   * different physiological case (redout) and is not labelled greyout or
   * blackout here; its signed value still shows in the readout. */
  function gWarningLevel(gForce, thresholds) {
    var n = toFiniteNumber(gForce);
    if (n === null) return 'unknown';
    var t = normalizeGThresholds(thresholds);
    if (n >= t.blackout) return 'blackout';
    if (n >= t.greyout) return 'greyout';
    return 'normal';
  }

  function gaugeFraction(value, total) {
    var v = toFiniteNumber(value);
    var t = toFiniteNumber(total);
    if (v === null || t === null || t <= 0) return null;
    return clamp(v / t, 0, 1);
  }

  function fuelFractionOf(fuel) {
    if (!fuel || typeof fuel !== 'object') return null;
    var fraction = toFiniteNumber(fuel.fraction);
    if (fraction !== null) return clamp(fraction, 0, 1);
    var percent = toFiniteNumber(fuel.percent);
    if (percent !== null) return clamp(percent / 100, 0, 1);
    return gaugeFraction(fuel.massKg, fuel.capacityKg);
  }

  /* CSS transform for the navball horizon, or null when attitude is not
   * supplied (the ball then shows a dash, never a fake level horizon).
   * Roll rotates the horizon opposite the craft; pitch shifts it down as
   * the nose rises. The horizon layer is twice the ball's height, so a
   * translateY percent is half the offset as a share of the diameter. */
  function attitudeTransform(pitchDeg, rollDeg) {
    var pitch = toFiniteNumber(pitchDeg);
    var roll = toFiniteNumber(rollDeg);
    if (pitch === null || roll === null) return null;
    var offsetPercent = (clamp(pitch, -90, 90) * 50) / 90;
    return (
      'rotate(' + formatTrimmed(-roll, 3) + 'deg) ' +
      'translateY(' + formatTrimmed(offsetPercent, 3) + '%)'
    );
  }

  function scaleToSlider(scale, range) {
    var n = toFiniteNumber(scale);
    if (n === null || n <= 0) return null;
    return clamp(Math.log10(n), range.minExp, range.maxExp);
  }

  function sliderToScale(exponent) {
    var n = toFiniteNumber(exponent);
    if (n === null) return null;
    var scale = Math.pow(10, n);
    /* Round away binary noise so hooks receive clean multipliers. */
    if (scale >= 100) return Math.round(scale);
    if (scale >= 10) return Math.round(scale * 10) / 10;
    return Math.round(scale * 100) / 100;
  }

  /* ---------- state normalization ---------- */

  function asObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : {};
  }

  function pickNumber(sources, keys) {
    for (var i = 0; i < sources.length; i++) {
      for (var j = 0; j < keys.length; j++) {
        var n = toFiniteNumber(sources[i][keys[j]]);
        if (n !== null) return n;
      }
    }
    return null;
  }

  function pickString(value) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    return null;
  }

  function pickBoolean(value) {
    return value === true || value === false ? value : null;
  }

  function normalizeEvent(entry) {
    if (typeof entry === 'string') {
      return entry.trim() === ''
        ? null
        : { time: null, label: entry.trim(), level: 'info' };
    }
    if (!entry || typeof entry !== 'object') return null;
    var label = pickString(
      entry.label !== undefined ? entry.label
        : entry.message !== undefined ? entry.message
        : entry.text !== undefined ? entry.text
        : entry.name
    );
    if (label === null) return null;
    var level = pickString(entry.level);
    if (level !== 'ok' && level !== 'warn' && level !== 'alert') level = 'info';
    return {
      time: pickString(
        entry.time !== undefined ? entry.time
          : entry.clock !== undefined ? entry.clock
          : entry.timestamp
      ),
      label: label,
      level: level
    };
  }

  function normalizeState(raw) {
    var s = asObject(raw);
    var attitude = asObject(s.attitude);
    var cabin = asObject(s.cabin);
    var deltaVObject = asObject(s.deltaV);
    var fuelObject = asObject(s.fuel);
    var thresholds = normalizeGThresholds({
      greyout: pickNumber([s, asObject(s.gThresholds)], ['gGreyout', 'greyout']),
      blackout: pickNumber([s, asObject(s.gThresholds)], ['gBlackout', 'blackout'])
    });
    var temperatureC = pickNumber([cabin, s], ['temperatureC', 'tempC', 'cabinTemperatureC']);
    if (temperatureC === null) {
      var temperatureK = pickNumber([cabin, s], ['temperatureK', 'tempK']);
      if (temperatureK !== null) temperatureC = temperatureK - 273.15;
    }
    var events = [];
    if (Array.isArray(s.events)) {
      s.events.forEach(function (entry) {
        var event = normalizeEvent(entry);
        if (event) events.push(event);
      });
    }
    return {
      title: pickString(s.title),
      phase: pickString(s.phase),
      clock: pickString(s.clock),
      pitchDeg: pickNumber([attitude, s], ['pitchDeg', 'pitch']),
      rollDeg: pickNumber([attitude, s], ['rollDeg', 'roll']),
      headingDeg: pickNumber([attitude, s], ['headingDeg', 'heading']),
      velocityMps: pickNumber([s], ['velocityMps', 'velocity']),
      timeScale: pickNumber([s], ['timeScale']),
      velocityScale: pickNumber([s], ['velocityScale']),
      deltaVRemainingMps:
        typeof s.deltaV === 'number' || typeof s.deltaV === 'string'
          ? toFiniteNumber(s.deltaV)
          : pickNumber([deltaVObject, s], [
              'remainingMps', 'remaining', 'deltaVRemainingMps', 'deltaVRemaining'
            ]),
      deltaVBudgetMps: pickNumber([deltaVObject, s], [
        'budgetMps', 'budget', 'deltaVBudgetMps', 'deltaVBudget'
      ]),
      deltaVUsedMps: pickNumber([deltaVObject, s], [
        'usedMps', 'used', 'deltaVUsedMps', 'deltaVUsed'
      ]),
      fuelFraction:
        typeof s.fuel === 'number' || typeof s.fuel === 'string'
          ? toFiniteNumber(s.fuel)
          : pickNumber([fuelObject, s], ['fraction', 'fuelFraction']),
      fuelPercent: pickNumber([fuelObject, s], ['percent', 'fuelPercent']),
      fuelMassKg: pickNumber([fuelObject, s], ['massKg', 'fuelMassKg']),
      fuelCapacityKg: pickNumber([fuelObject, s], ['capacityKg', 'fuelCapacityKg']),
      gForce: pickNumber([s], ['gForce', 'g']),
      gGreyout: thresholds.greyout,
      gBlackout: thresholds.blackout,
      cabinO2Percent: pickNumber([cabin, s], ['o2Percent', 'cabinO2Percent']),
      cabinO2Fraction: pickNumber([cabin, s], ['o2Fraction', 'cabinO2Fraction']),
      cabinO2PartialPressureKpa: pickNumber([cabin, s], [
        'o2PartialPressureKpa', 'cabinO2PartialPressureKpa'
      ]),
      cabinPowerW: pickNumber([cabin, s], ['powerW', 'cabinPowerW']),
      cabinPowerPercent: pickNumber([cabin, s], ['powerPercent', 'cabinPowerPercent']),
      cabinTemperatureC: temperatureC,
      cabinPressureKpa: pickNumber([cabin, s], ['pressureKpa', 'cabinPressureKpa']),
      events: events,
      autopilot: pickBoolean(s.autopilot),
      soundOn: pickBoolean(s.soundOn !== undefined ? s.soundOn : s.sound),
      bodyGravityMps2: pickNumber([s], [
        'bodyGravityMps2', 'gravityMps2', 'jumpGravityMps2', 'surfaceGravityMps2'
      ]),
      jumpVelocityMps: pickNumber([s], ['jumpVelocityMps']),
      abortDisabled: s.abortDisabled === true || s.canAbort === false
    };
  }

  /* ---------- DOM panel (browser only; never touched on Node import) ---------- */

  var instanceSeq = 0;

  function makeEl(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function mount(element, hooks, options) {
    if (typeof document === 'undefined') {
      throw new Error('UniverseCockpit.mount requires a browser document');
    }
    if (!element || typeof element.appendChild !== 'function') {
      throw new Error('UniverseCockpit.mount requires a host element');
    }
    hooks = hooks && typeof hooks === 'object' ? hooks : {};
    options = options && typeof options === 'object' ? options : {};

    instanceSeq += 1;
    var uid = 'ucp-' + instanceSeq;
    var destroyed = false;
    var rawState = {};
    var requested = {
      timeScale: null,
      velocityScale: null,
      autopilot: null,
      soundOn: null
    };
    var jumpDirty = { velocity: false, gravity: false };
    var lastWarningLevel = null;
    var renderedEventKeys = [];
    var logHasEmptyNote = false;
    var logRendered = false;

    var initialState = asObject(options.state || hooks.state);
    var collapsed =
      typeof options.collapsed === 'boolean' ? options.collapsed
        : typeof hooks.collapsed === 'boolean' ? hooks.collapsed
        : typeof initialState.collapsed === 'boolean' ? initialState.collapsed
        : typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(max-width: 700px)').matches;

    /* ----- build the panel ----- */
    var rootEl = makeEl('section', 'ucp');
    var titleId = uid + '-title';
    var bodyId = uid + '-body';
    rootEl.setAttribute('aria-labelledby', titleId);

    var header = makeEl('div', 'ucp-header');
    var headingWrap = makeEl('div', 'ucp-heading-wrap');
    var titleEl = makeEl('h2', 'ucp-title', 'Cockpit');
    titleEl.id = titleId;
    var phaseEl = makeEl('p', 'ucp-phase', MISSING);
    headingWrap.appendChild(titleEl);
    headingWrap.appendChild(phaseEl);
    var collapseBtn = makeEl('button', 'ucp-collapse', '▴');
    collapseBtn.setAttribute('aria-label', 'Collapse cockpit');
    collapseBtn.title = 'Collapse';
    collapseBtn.type = 'button';
    collapseBtn.setAttribute('aria-controls', bodyId);
    collapseBtn.setAttribute('aria-expanded', 'true');
    header.appendChild(headingWrap);
    header.appendChild(collapseBtn);
    rootEl.appendChild(header);

    var summary = makeEl('div', 'ucp-summary');
    var summaryVelocity = makeEl('span', 'ucp-chip', 'Velocity ' + MISSING);
    var summaryG = makeEl('span', 'ucp-chip', 'Load ' + MISSING);
    var summaryWarning = makeEl('span', 'ucp-chip ucp-chip-warning', '');
    summaryWarning.hidden = true;
    summary.appendChild(summaryVelocity);
    summary.appendChild(summaryG);
    summary.appendChild(summaryWarning);
    rootEl.appendChild(summary);

    /* Abort, autopilot and sound stay reachable while collapsed. */
    var actions = makeEl('div', 'ucp-actions');
    var abortBtn = makeEl('button', 'ucp-abort', '■');
    abortBtn.type = 'button';
    abortBtn.setAttribute('aria-label', 'Abort mission');
    var autopilotBtn = makeEl('button', 'ucp-toggle', '🤖 ' + MISSING);
    autopilotBtn.setAttribute('aria-label', 'Autopilot');
    autopilotBtn.title = 'Autopilot';
    autopilotBtn.type = 'button';
    var soundBtn = makeEl('button', 'ucp-toggle', '🔊 ' + MISSING);
    soundBtn.setAttribute('aria-label', 'Sound');
    soundBtn.title = 'Sound';
    soundBtn.type = 'button';
    actions.appendChild(abortBtn);
    actions.appendChild(autopilotBtn);
    actions.appendChild(soundBtn);
    rootEl.appendChild(actions);

    var body = makeEl('div', 'ucp-body');
    body.id = bodyId;
    var sections = makeEl('div', 'ucp-sections');
    body.appendChild(sections);
    rootEl.appendChild(body);

    function addSection(name, headingText) {
      var section = makeEl('section', 'ucp-section ucp-section-' + name);
      var heading = makeEl('h3', 'ucp-section-title', headingText);
      heading.id = uid + '-' + name + '-title';
      section.setAttribute('aria-labelledby', heading.id);
      section.appendChild(heading);
      sections.appendChild(section);
      return section;
    }

    function addReadout(parent, labelText) {
      var wrap = makeEl('div', 'ucp-readout');
      var label = makeEl('dt', 'ucp-readout-label', labelText);
      var value = makeEl('dd', 'ucp-readout-value', MISSING);
      var sub = makeEl('dd', 'ucp-readout-sub', '');
      sub.hidden = true;
      wrap.appendChild(label);
      wrap.appendChild(value);
      wrap.appendChild(sub);
      parent.appendChild(wrap);
      return { value: value, sub: sub };
    }

    function setReadout(readout, valueText, subText) {
      setText(readout.value, valueText);
      var sub = subText || '';
      setText(readout.sub, sub);
      readout.sub.hidden = sub === '';
    }

    function addGauge(parent, labelText) {
      var wrap = makeEl('div', 'ucp-gauge is-unknown');
      var head = makeEl('div', 'ucp-gauge-head');
      var label = makeEl('span', 'ucp-gauge-label', labelText);
      var value = makeEl('span', 'ucp-gauge-value', MISSING);
      head.appendChild(label);
      head.appendChild(value);
      var track = makeEl('div', 'ucp-gauge-track');
      track.setAttribute('role', 'meter');
      track.setAttribute('aria-label', labelText);
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', '100');
      track.setAttribute('aria-valuetext', 'Not available');
      var fill = makeEl('div', 'ucp-gauge-fill');
      track.appendChild(fill);
      wrap.appendChild(head);
      wrap.appendChild(track);
      parent.appendChild(wrap);
      return { wrap: wrap, track: track, fill: fill, value: value };
    }

    /* fraction drives the fill; valueText and ariaText carry the real
     * supplied value, so a clamped fill never hides the number. */
    function setGauge(gauge, fraction, valueText, ariaNow, ariaMax, ariaText) {
      var known = fraction !== null && fraction !== undefined;
      gauge.wrap.classList.toggle('is-unknown', !known);
      gauge.fill.style.transform = 'scaleX(' + (known ? formatTrimmed(clamp01(fraction), 4) : '0') + ')';
      setText(gauge.value, valueText);
      gauge.track.setAttribute('aria-valuemax', String(ariaMax));
      if (ariaNow === null || ariaNow === undefined) {
        gauge.track.removeAttribute('aria-valuenow');
      } else {
        gauge.track.setAttribute('aria-valuenow', String(ariaNow));
      }
      gauge.track.setAttribute('aria-valuetext', ariaText);
    }

    /* Attitude */
    var attitudeSection = addSection('attitude', 'Attitude');
    var attitudeLayout = makeEl('div', 'ucp-attitude-layout');
    var navball = makeEl('div', 'ucp-navball');
    navball.setAttribute('role', 'img');
    navball.setAttribute('aria-label', 'Attitude indicator: not available');
    var horizon = makeEl('div', 'ucp-navball-horizon');
    horizon.hidden = true;
    var headingRing = makeEl('div', 'ucp-navball-ring');
    var headingTick = makeEl('span', 'ucp-navball-tick');
    headingRing.appendChild(headingTick);
    headingRing.hidden = true;
    var navballMarker = makeEl('div', 'ucp-navball-marker');
    navballMarker.hidden = true;
    var navballMissing = makeEl('div', 'ucp-navball-missing', MISSING);
    navball.appendChild(horizon);
    navball.appendChild(headingRing);
    navball.appendChild(navballMarker);
    navball.appendChild(navballMissing);
    var attitudeReadouts = makeEl('dl', 'ucp-readouts ucp-readouts-attitude');
    var pitchReadout = addReadout(attitudeReadouts, 'Pitch');
    var rollReadout = addReadout(attitudeReadouts, 'Roll');
    var headingReadout = addReadout(attitudeReadouts, 'Heading');
    attitudeLayout.appendChild(navball);
    attitudeLayout.appendChild(attitudeReadouts);
    attitudeSection.appendChild(attitudeLayout);

    /* Velocity and the two separate scale controls */
    var velocitySection = addSection('velocity', 'Velocity and time');
    var velocityReadouts = makeEl('dl', 'ucp-readouts ucp-readouts-single');
    var velocityReadout = addReadout(velocityReadouts, 'Velocity');
    velocitySection.appendChild(velocityReadouts);

    function addScaleControl(parent, config) {
      var wrap = makeEl('div', 'ucp-control');
      var head = makeEl('div', 'ucp-control-head');
      var label = makeEl('span', 'ucp-control-label', config.label);
      label.id = uid + '-' + config.key + '-label';
      var output = makeEl('output', 'ucp-control-value', MISSING);
      output.setAttribute('aria-labelledby', label.id);
      head.appendChild(label);
      head.appendChild(output);
      wrap.appendChild(head);

      var presets = makeEl('div', 'ucp-presets');
      presets.setAttribute('role', 'group');
      presets.setAttribute('aria-label', config.label + ' presets');
      var presetButtons = config.presets.map(function (preset) {
        var btn = makeEl('button', 'ucp-preset', formatScale(preset));
        btn.type = 'button';
        btn.setAttribute(
          'aria-label',
          'Set ' + config.label.toLowerCase() + ' to ' + formatScale(preset)
        );
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', function () {
          requestScale(config, preset);
        });
        presets.appendChild(btn);
        return { value: preset, button: btn };
      });
      wrap.appendChild(presets);

      var slider = makeEl('input', 'ucp-slider');
      slider.type = 'range';
      slider.min = String(config.range.minExp);
      slider.max = String(config.range.maxExp);
      slider.step = '0.01';
      slider.value = '0';
      slider.setAttribute('aria-label', config.label);
      slider.setAttribute('aria-valuetext', 'Not available');
      slider.addEventListener('input', function () {
        var scale = sliderToScale(parseFloat(slider.value));
        if (scale !== null) requestScale(config, scale);
      });
      wrap.appendChild(slider);
      wrap.appendChild(makeEl('p', 'ucp-control-note', config.note));
      parent.appendChild(wrap);
      return {
        config: config,
        output: output,
        presetButtons: presetButtons,
        slider: slider
      };
    }

    var timeScaleControl = addScaleControl(velocitySection, {
      key: 'time-scale',
      stateKey: 'timeScale',
      hook: 'onTimeScale',
      label: 'Simulation time',
      presets: TIME_SCALE_PRESETS,
      range: TIME_SCALE_SLIDER,
      note: 'How fast simulation time passes. It does not change ship velocity.'
    });
    var velocityScaleControl = addScaleControl(velocitySection, {
      key: 'velocity-scale',
      stateKey: 'velocityScale',
      hook: 'onVelocityScale',
      label: 'Velocity scale',
      presets: VELOCITY_SCALE_PRESETS,
      range: VELOCITY_SCALE_SLIDER,
      note: 'Scales commanded velocity. It does not change simulation time.'
    });

    /* Propulsion */
    var propulsionSection = addSection('propulsion', 'Delta-v and fuel');
    var deltaVGauge = addGauge(propulsionSection, 'Delta-v remaining');
    var propulsionReadouts = makeEl('dl', 'ucp-readouts');
    var deltaVRemaining = addReadout(propulsionReadouts, 'Remaining');
    var deltaVBudget = addReadout(propulsionReadouts, 'Budget');
    var deltaVUsed = addReadout(propulsionReadouts, 'Used');
    propulsionSection.appendChild(propulsionReadouts);
    var fuelGauge = addGauge(propulsionSection, 'Fuel');

    /* Crew load */
    var loadSection = addSection('load', 'Crew load');
    var gGauge = addGauge(loadSection, 'G-force');
    var gTicks = makeEl('div', 'ucp-g-ticks');
    var greyoutTick = makeEl('span', 'ucp-g-tick ucp-g-tick-greyout', 'Greyout');
    var blackoutTick = makeEl('span', 'ucp-g-tick ucp-g-tick-blackout', 'Blackout');
    gTicks.appendChild(greyoutTick);
    gTicks.appendChild(blackoutTick);
    loadSection.appendChild(gTicks);
    var gWarning = makeEl('p', 'ucp-g-warning', '');
    gWarning.setAttribute('aria-live', 'assertive');
    gWarning.hidden = true;
    loadSection.appendChild(gWarning);
    loadSection.appendChild(makeEl(
      'p', 'ucp-note',
      'Warning markers for sustained positive load. Tolerance also depends on duration and load direction.'
    ));

    /* Cabin */
    var cabinSection = addSection('cabin', 'Cabin');
    var cabinReadouts = makeEl('dl', 'ucp-readouts ucp-readouts-cabin');
    var o2Readout = addReadout(cabinReadouts, 'Oxygen');
    var powerReadout = addReadout(cabinReadouts, 'Power');
    var thermalReadout = addReadout(cabinReadouts, 'Thermal');
    var pressureReadout = addReadout(cabinReadouts, 'Pressure');
    cabinSection.appendChild(cabinReadouts);
    var cabinNote = makeEl('p', 'ucp-note', '');
    cabinNote.hidden = true;
    cabinSection.appendChild(cabinNote);

    /* Mission log */
    var logSection = addSection('log', 'Mission log');
    var logRegion = makeEl('div', 'ucp-log-region');
    logRegion.setAttribute('role', 'log');
    logRegion.setAttribute('aria-label', 'Mission event log');
    logRegion.setAttribute('aria-live', 'polite');
    logRegion.setAttribute('aria-relevant', 'additions');
    var logList = makeEl('ul', 'ucp-log');
    logRegion.appendChild(logList);
    logSection.appendChild(logRegion);

    /* Jump calculator */
    var jumpSection = addSection('jump', 'Jump calculator');
    jumpSection.appendChild(makeEl(
      'p', 'ucp-note',
      'Vertical jump under constant gravity, with no air resistance: height = v²/(2g), airtime = 2v/g.'
    ));
    var jumpGrid = makeEl('div', 'ucp-jump-grid');
    function addJumpInput(key, labelText, unitText) {
      var wrap = makeEl('div', 'ucp-field');
      var inputId = uid + '-jump-' + key;
      var label = makeEl('label', 'ucp-field-label', labelText + ' (' + unitText + ')');
      label.htmlFor = inputId;
      var input = makeEl('input', 'ucp-input');
      input.id = inputId;
      input.type = 'number';
      input.min = '0';
      input.step = 'any';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.setAttribute('aria-describedby', uid + '-jump-message');
      input.addEventListener('input', function () {
        jumpDirty[key] = true;
        computeJump();
      });
      wrap.appendChild(label);
      wrap.appendChild(input);
      jumpGrid.appendChild(wrap);
      return input;
    }
    var jumpVelocityInput = addJumpInput('velocity', 'Takeoff velocity', 'm/s');
    var jumpGravityInput = addJumpInput('gravity', 'Body gravity', 'm/s²');
    jumpSection.appendChild(jumpGrid);
    var jumpReadouts = makeEl('dl', 'ucp-readouts ucp-readouts-jump');
    var jumpHeight = addReadout(jumpReadouts, 'Jump height');
    var jumpAirtime = addReadout(jumpReadouts, 'Airtime');
    jumpSection.appendChild(jumpReadouts);
    var jumpMessage = makeEl('p', 'ucp-note ucp-jump-message', '');
    jumpMessage.id = uid + '-jump-message';
    jumpMessage.setAttribute('aria-live', 'polite');
    jumpSection.appendChild(jumpMessage);

    body.appendChild(makeEl(
      'p', 'ucp-note ucp-footnote',
      'A dash means the simulation has not supplied that value.'
    ));

    element.appendChild(rootEl);

    /* ----- behaviour ----- */

    function hookFn(name) {
      return typeof hooks[name] === 'function' ? hooks[name] : null;
    }

    function effectiveScale(state, control) {
      var fromState = state[control.config.stateKey];
      if (fromState !== null && fromState > 0) return fromState;
      return requested[control.config.stateKey];
    }

    function effectiveToggle(state, key) {
      return state[key] !== null ? state[key] : requested[key];
    }

    /* Call the hook first; only a hook that accepts (does not return
     * false or reject) moves the control, so the panel never claims a
     * change the simulation refused. */
    function requestChange(apply, revert, hookName, argument) {
      var fn = hookFn(hookName);
      if (!fn || destroyed) return;
      var result = fn(argument);
      if (result === false) return;
      apply();
      render();
      if (result && typeof result.then === 'function') {
        result.then(null, function () {
          revert();
          render();
        });
      }
    }

    function requestScale(config, scale) {
      var key = config.stateKey;
      var previous = requested[key];
      requestChange(
        function () { requested[key] = scale; },
        function () { requested[key] = previous; },
        config.hook,
        scale
      );
    }

    function requestToggle(key, hookName, current) {
      var next = !(current === true);
      var previous = requested[key];
      requestChange(
        function () { requested[key] = next; },
        function () { requested[key] = previous; },
        hookName,
        next
      );
    }

    abortBtn.addEventListener('click', function () {
      var fn = hookFn('onAbort');
      if (fn && !destroyed) fn();
    });
    autopilotBtn.addEventListener('click', function () {
      requestToggle(
        'autopilot', 'onAutopilot',
        effectiveToggle(normalizeState(rawState), 'autopilot')
      );
    });
    soundBtn.addEventListener('click', function () {
      requestToggle(
        'soundOn', 'onSound',
        effectiveToggle(normalizeState(rawState), 'soundOn')
      );
    });
    collapseBtn.addEventListener('click', function () {
      setCollapsed(!collapsed, true);
    });

    function setCollapsed(next, notify) {
      collapsed = next === true;
      body.hidden = collapsed;
      rootEl.classList.toggle('ucp-is-collapsed', collapsed);
      collapseBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      setText(collapseBtn, collapsed ? '▾' : '▴');
      collapseBtn.setAttribute('aria-label', collapsed ? 'Expand cockpit' : 'Collapse cockpit');
      collapseBtn.title = collapsed ? 'Expand' : 'Collapse';
      if (notify) {
        var fn = hookFn('onCollapse');
        if (fn) fn(collapsed);
      }
      return collapsed;
    }

    function computeJump() {
      var velocityText = jumpVelocityInput.value.trim();
      var gravityText = jumpGravityInput.value.trim();
      var result = jumpCalc(velocityText, gravityText);
      if (result) {
        setReadout(jumpHeight, formatNumber(result.heightM, 2) + ' m');
        setReadout(jumpAirtime, formatNumber(result.airtimeS, 2) + ' s');
        setText(jumpMessage, '');
        return;
      }
      setReadout(jumpHeight, MISSING);
      setReadout(jumpAirtime, MISSING);
      if (velocityText === '' || gravityText === '') {
        setText(jumpMessage, 'Enter a takeoff velocity and a body gravity.');
      } else {
        setText(
          jumpMessage,
          'Velocity cannot be negative, and gravity must be above zero.'
        );
      }
    }

    function syncJumpInput(input, value, dirty) {
      if (dirty) return;
      var text = value === null ? '' : String(value);
      if (input.value !== text) input.value = text;
    }

    function renderScaleControl(state, control) {
      var scale = effectiveScale(state, control);
      var hasHook = hookFn(control.config.hook) !== null;
      setText(control.output, formatScale(scale));
      control.presetButtons.forEach(function (preset) {
        var active =
          scale !== null &&
          Math.abs(scale - preset.value) <= Math.max(1e-9, preset.value * 1e-9);
        preset.button.setAttribute('aria-pressed', active ? 'true' : 'false');
        preset.button.classList.toggle('is-active', active);
        preset.button.disabled = !hasHook;
      });
      control.slider.disabled = !hasHook;
      control.slider.classList.toggle('is-unknown', scale === null);
      control.slider.setAttribute(
        'aria-valuetext',
        scale === null ? 'Not available' : formatScale(scale)
      );
      /* Never fight the user's thumb: while the slider is being used,
       * state updates leave its position alone. */
      var sliderActive =
        typeof document !== 'undefined' && document.activeElement === control.slider;
      if (!sliderActive) {
        var position = scaleToSlider(scale, control.config.range);
        control.slider.value = String(position === null ? 0 : position);
      }
    }

    function renderToggle(button, label, value, hookName) {
      setText(
        button,
        label + ': ' + (value === null ? MISSING : value ? 'On' : 'Off')
      );
      if (value === null) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed', value ? 'true' : 'false');
      button.classList.toggle('is-on', value === true);
      button.classList.toggle('is-unknown', value === null);
      button.disabled = hookFn(hookName) === null;
    }

    function eventNode(event) {
      var item = makeEl('li', 'ucp-log-entry ucp-log-' + event.level);
      if (event.time !== null) {
        item.appendChild(makeEl('span', 'ucp-log-time', event.time));
      }
      item.appendChild(makeEl('span', 'ucp-log-label', event.label));
      return item;
    }

    function renderLog(events) {
      var shown = events.slice(-MAX_LOG_ENTRIES);
      var keys = shown.map(function (event) { return JSON.stringify(event); });
      var isAppend =
        logRendered &&
        !logHasEmptyNote &&
        keys.length >= renderedEventKeys.length &&
        renderedEventKeys.every(function (key, index) { return keys[index] === key; });
      if (isAppend && keys.length === renderedEventKeys.length) return;
      var nearBottom =
        logRegion.scrollTop + logRegion.clientHeight >=
        logRegion.scrollHeight - 24;
      if (!isAppend) {
        while (logList.firstChild) logList.removeChild(logList.firstChild);
        if (events.length > shown.length) {
          logList.appendChild(makeEl(
            'li', 'ucp-log-entry ucp-log-note', 'Earlier events are not shown.'
          ));
        }
        renderedEventKeys = [];
        logHasEmptyNote = false;
      }
      if (shown.length === 0) {
        logList.appendChild(makeEl(
          'li', 'ucp-log-entry ucp-log-empty', 'No mission events yet.'
        ));
        logHasEmptyNote = true;
      } else {
        shown.slice(renderedEventKeys.length).forEach(function (event) {
          logList.appendChild(eventNode(event));
        });
        logHasEmptyNote = false;
      }
      renderedEventKeys = keys;
      logRendered = true;
      if (nearBottom) logRegion.scrollTop = logRegion.scrollHeight;
    }

    function render() {
      if (destroyed) return;
      var state = normalizeState(rawState);

      setText(titleEl, state.title || options.title || hooks.title || 'Cockpit');
      var phaseParts = [];
      if (state.phase !== null) phaseParts.push(state.phase);
      if (state.clock !== null) phaseParts.push(state.clock);
      setText(phaseEl, phaseParts.length ? phaseParts.join(' · ') : MISSING);

      setText(summaryVelocity, 'Velocity ' + formatVelocity(state.velocityMps));
      setText(summaryG, 'Load ' + formatG(state.gForce));

      /* Attitude */
      var transform = attitudeTransform(state.pitchDeg, state.rollDeg);
      horizon.hidden = transform === null;
      navballMarker.hidden = transform === null;
      navballMissing.hidden = transform !== null;
      if (transform !== null) horizon.style.transform = transform;
      var heading = normalizeHeading(state.headingDeg);
      headingRing.hidden = heading === null;
      if (heading !== null) {
        headingRing.style.transform =
          'rotate(' + formatTrimmed(-heading, 3) + 'deg)';
      }
      navball.setAttribute(
        'aria-label',
        transform === null && heading === null
          ? 'Attitude indicator: not available'
          : 'Attitude indicator: pitch ' + formatDegrees(state.pitchDeg) +
            ', roll ' + formatDegrees(state.rollDeg) +
            ', heading ' + formatHeading(state.headingDeg)
      );
      setReadout(pitchReadout, formatDegrees(state.pitchDeg));
      setReadout(rollReadout, formatDegrees(state.rollDeg));
      setReadout(headingReadout, formatHeading(state.headingDeg));

      /* Velocity and scales */
      setReadout(
        velocityReadout,
        formatVelocity(state.velocityMps),
        state.velocityMps !== null && Math.abs(state.velocityMps) >= 1000
          ? formatNumber(state.velocityMps, 0) + ' m/s'
          : ''
      );
      renderScaleControl(state, timeScaleControl);
      renderScaleControl(state, velocityScaleControl);

      /* Delta-v: used is derived only when budget and remaining are both
       * supplied and used itself is absent. */
      var deltaVFraction = gaugeFraction(
        state.deltaVRemainingMps, state.deltaVBudgetMps
      );
      var deltaVUsedMps = state.deltaVUsedMps;
      if (
        deltaVUsedMps === null &&
        state.deltaVBudgetMps !== null &&
        state.deltaVRemainingMps !== null
      ) {
        deltaVUsedMps = state.deltaVBudgetMps - state.deltaVRemainingMps;
      }
      setGauge(
        deltaVGauge,
        deltaVFraction,
        formatPercentFraction(deltaVFraction),
        deltaVFraction === null ? null : Math.round(deltaVFraction * 100),
        100,
        state.deltaVRemainingMps === null
          ? 'Not available'
          : formatVelocity(state.deltaVRemainingMps) + ' remaining' +
            (state.deltaVBudgetMps === null
              ? ''
              : ' of ' + formatVelocity(state.deltaVBudgetMps) + ' budget')
      );
      setReadout(deltaVRemaining, formatVelocity(state.deltaVRemainingMps));
      setReadout(deltaVBudget, formatVelocity(state.deltaVBudgetMps));
      setReadout(deltaVUsed, formatVelocity(deltaVUsedMps));

      /* Fuel */
      var fuelFraction = fuelFractionOf({
        fraction: state.fuelFraction,
        percent: state.fuelPercent,
        massKg: state.fuelMassKg,
        capacityKg: state.fuelCapacityKg
      });
      var fuelSub = '';
      if (state.fuelMassKg !== null && state.fuelCapacityKg !== null) {
        fuelSub =
          formatMassKg(state.fuelMassKg) + ' / ' + formatMassKg(state.fuelCapacityKg);
      } else if (state.fuelMassKg !== null) {
        fuelSub = formatMassKg(state.fuelMassKg);
      }
      setGauge(
        fuelGauge,
        fuelFraction,
        formatPercentFraction(fuelFraction) +
          (fuelSub === '' ? '' : ' · ' + fuelSub),
        fuelFraction === null ? null : Math.round(fuelFraction * 100),
        100,
        fuelFraction === null
          ? 'Not available'
          : formatPercentFraction(fuelFraction) + ' fuel' +
            (fuelSub === '' ? '' : ', ' + fuelSub)
      );

      /* Crew load */
      var level = gWarningLevel(state.gForce, {
        greyout: state.gGreyout,
        blackout: state.gBlackout
      });
      /* The meter saturates past twice the blackout marker so the
       * threshold ticks stay readable at high load; the numeric readout
       * and aria-valuetext always carry the actual supplied value. */
      var gScaleMax = Math.max(
        state.gBlackout * 1.25,
        Math.min(state.gForce === null ? 0 : state.gForce, state.gBlackout * 2)
      );
      var gFraction = state.gForce === null
        ? null
        : clamp(state.gForce / gScaleMax, 0, 1);
      setGauge(
        gGauge,
        gFraction,
        formatG(state.gForce),
        state.gForce === null ? null : clamp(state.gForce, 0, gScaleMax),
        formatTrimmed(gScaleMax, 2),
        state.gForce === null ? 'Not available' : formatG(state.gForce)
      );
      gGauge.wrap.classList.toggle('is-greyout', level === 'greyout');
      gGauge.wrap.classList.toggle('is-blackout', level === 'blackout');
      greyoutTick.style.left =
        formatTrimmed((state.gGreyout / gScaleMax) * 100, 2) + '%';
      blackoutTick.style.left =
        formatTrimmed((state.gBlackout / gScaleMax) * 100, 2) + '%';
      setText(greyoutTick, 'Greyout ' + formatG(state.gGreyout, 1));
      setText(blackoutTick, 'Blackout ' + formatG(state.gBlackout, 1));
      gTicks.classList.toggle(
        'is-staggered',
        ((state.gBlackout - state.gGreyout) / gScaleMax) * 100 < 22
      );
      rootEl.dataset.gLevel = level;
      if (level !== lastWarningLevel) {
        lastWarningLevel = level;
        if (level === 'greyout') {
          gWarning.hidden = false;
          setText(gWarning, 'Greyout warning: sustained load is at or above the greyout marker.');
          summaryWarning.hidden = false;
          setText(summaryWarning, 'Greyout warning');
        } else if (level === 'blackout') {
          gWarning.hidden = false;
          setText(gWarning, 'Blackout warning: sustained load is at or above the blackout marker.');
          summaryWarning.hidden = false;
          setText(summaryWarning, 'Blackout warning');
        } else {
          setText(gWarning, '');
          gWarning.hidden = true;
          setText(summaryWarning, '');
          summaryWarning.hidden = true;
        }
        gWarning.classList.toggle('is-blackout', level === 'blackout');
        summaryWarning.classList.toggle('is-blackout', level === 'blackout');
      }

      /* Cabin: no invented safe ranges, so no status colours here. */
      var o2Percent = state.cabinO2Percent;
      if (o2Percent === null && state.cabinO2Fraction !== null) {
        o2Percent = state.cabinO2Fraction * 100;
      }
      setReadout(
        o2Readout,
        o2Percent !== null
          ? formatPercentValue(o2Percent, 1)
          : state.cabinO2PartialPressureKpa !== null
            ? formatNumber(state.cabinO2PartialPressureKpa, 1) + ' kPa'
            : MISSING,
        o2Percent !== null && state.cabinO2PartialPressureKpa !== null
          ? formatNumber(state.cabinO2PartialPressureKpa, 1) + ' kPa partial pressure'
          : ''
      );
      setReadout(
        powerReadout,
        state.cabinPowerW !== null
          ? formatPower(state.cabinPowerW)
          : formatPercentValue(state.cabinPowerPercent, 0),
        state.cabinPowerW !== null && state.cabinPowerPercent !== null
          ? formatPercentValue(state.cabinPowerPercent, 0)
          : ''
      );
      setReadout(thermalReadout, formatTemperatureC(state.cabinTemperatureC));
      setReadout(
        pressureReadout,
        state.cabinPressureKpa === null
          ? MISSING
          : formatNumber(state.cabinPressureKpa, 1) + ' kPa'
      );
      var cabinMissing = o2Percent === null &&
        state.cabinO2PartialPressureKpa === null &&
        state.cabinPowerW === null && state.cabinPowerPercent === null &&
        state.cabinTemperatureC === null && state.cabinPressureKpa === null;
      cabinNote.hidden = !cabinMissing;
      if (cabinMissing) setText(cabinNote, 'No live cabin source — dashes, not invented values.');

      renderLog(state.events);

      syncJumpInput(jumpVelocityInput, state.jumpVelocityMps, jumpDirty.velocity);
      syncJumpInput(jumpGravityInput, state.bodyGravityMps2, jumpDirty.gravity);
      computeJump();

      renderToggle(
        autopilotBtn, 'Autopilot',
        effectiveToggle(state, 'autopilot'), 'onAutopilot'
      );
      renderToggle(
        soundBtn, 'Sound',
        effectiveToggle(state, 'soundOn'), 'onSound'
      );
      abortBtn.disabled = hookFn('onAbort') === null || state.abortDisabled;
    }

    /* ----- state intake ----- */

    var GROUP_KEYS = ['attitude', 'deltaV', 'fuel', 'cabin', 'gThresholds'];

    function copyState(source) {
      var copy = {};
      Object.keys(source).forEach(function (key) {
        var value = source[key];
        if (Array.isArray(value)) copy[key] = value.slice();
        else if (value && typeof value === 'object') copy[key] = Object.assign({}, value);
        else copy[key] = value;
      });
      return copy;
    }

    function update(partial) {
      if (destroyed || !partial || typeof partial !== 'object') return false;
      Object.keys(partial).forEach(function (key) {
        var value = partial[key];
        if (
          GROUP_KEYS.indexOf(key) !== -1 &&
          value && typeof value === 'object' && !Array.isArray(value) &&
          rawState[key] && typeof rawState[key] === 'object' &&
          !Array.isArray(rawState[key])
        ) {
          rawState[key] = Object.assign({}, rawState[key], value);
        } else if (Array.isArray(value)) {
          rawState[key] = value.slice();
        } else if (value && typeof value === 'object') {
          rawState[key] = Object.assign({}, value);
        } else {
          rawState[key] = value;
        }
      });
      render();
      return true;
    }

    function setState(full) {
      if (destroyed) return false;
      rawState = copyState(asObject(full));
      requested = {
        timeScale: null,
        velocityScale: null,
        autopilot: null,
        soundOn: null
      };
      jumpDirty = { velocity: false, gravity: false };
      render();
      return true;
    }

    function appendEvent(entry) {
      if (destroyed) return false;
      var event = normalizeEvent(entry);
      if (!event) return false;
      var events = Array.isArray(rawState.events) ? rawState.events.slice() : [];
      events.push(event);
      rawState.events = events.slice(-MAX_LOG_ENTRIES);
      render();
      return true;
    }

    function clearEvents() {
      if (destroyed) return false;
      rawState.events = [];
      render();
      return true;
    }

    setCollapsed(collapsed, false);
    rawState = copyState(initialState);
    render();

    return {
      root: rootEl,
      update: update,
      setState: setState,
      getState: function () { return copyState(rawState); },
      appendEvent: appendEvent,
      clearEvents: clearEvents,
      setCollapsed: function (next) {
        return destroyed ? collapsed : setCollapsed(next, true);
      },
      toggleCollapsed: function () {
        return destroyed ? collapsed : setCollapsed(!collapsed, true);
      },
      isCollapsed: function () { return collapsed; },
      destroy: function () {
        if (destroyed) return false;
        destroyed = true;
        if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
        return true;
      }
    };
  }

  var api = {
    mount: mount,
    normalizeState: normalizeState,
    normalizeEvent: normalizeEvent,
    jumpCalc: jumpCalc,
    gWarningLevel: gWarningLevel,
    normalizeGThresholds: normalizeGThresholds,
    gaugeFraction: gaugeFraction,
    fuelFractionOf: fuelFractionOf,
    attitudeTransform: attitudeTransform,
    scaleToSlider: scaleToSlider,
    sliderToScale: sliderToScale,
    toFiniteNumber: toFiniteNumber,
    clamp01: clamp01,
    formatNumber: formatNumber,
    formatTrimmed: formatTrimmed,
    formatVelocity: formatVelocity,
    formatDeltaV: formatVelocity,
    formatPercentFraction: formatPercentFraction,
    formatPercentValue: formatPercentValue,
    formatScale: formatScale,
    formatDegrees: formatDegrees,
    formatHeading: formatHeading,
    normalizeHeading: normalizeHeading,
    formatG: formatG,
    formatPower: formatPower,
    formatTemperatureC: formatTemperatureC,
    G_THRESHOLDS: G_THRESHOLDS,
    TIME_SCALE_PRESETS: TIME_SCALE_PRESETS,
    VELOCITY_SCALE_PRESETS: VELOCITY_SCALE_PRESETS,
    TIME_SCALE_SLIDER: TIME_SCALE_SLIDER,
    VELOCITY_SCALE_SLIDER: VELOCITY_SCALE_SLIDER,
    MISSING: MISSING
  };
  api.helpers = api;

  root.UniverseCockpit = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window === 'undefined' ? globalThis : window);
