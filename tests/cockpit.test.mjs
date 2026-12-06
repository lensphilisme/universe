import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/* Importing the classic browser script in Node must not touch the DOM;
 * it registers the same global the page uses. */
import '../universe-cockpit.js';

const C = globalThis.UniverseCockpit;
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('module loads in Node without a document and exposes mount', () => {
  assert.equal(typeof C, 'object');
  assert.equal(typeof C.mount, 'function');
  assert.equal(typeof document, 'undefined');
  assert.throws(() => C.mount(null, {}), /browser document|host element/);
});

test('jump calculator: Moon gravity at a 3 m/s takeoff', () => {
  const result = C.jumpCalc(3, 1.62);
  assert.ok(result);
  assert.equal(C.formatNumber(result.heightM, 2), '2.78');
  assert.equal(C.formatNumber(result.airtimeS, 2), '3.70');
  assert.ok(Math.abs(result.heightM - 9 / (2 * 1.62)) < 1e-12);
  assert.ok(Math.abs(result.airtimeS - 6 / 1.62) < 1e-12);
});

test('jump calculator: exact arithmetic and invalid input', () => {
  assert.deepEqual(C.jumpCalc(10, 10), { heightM: 5, airtimeS: 2 });
  assert.deepEqual(C.jumpCalc(0, 10), { heightM: 0, airtimeS: 0 });
  assert.equal(C.jumpCalc(-1, 10), null);
  assert.equal(C.jumpCalc(3, 0), null);
  assert.equal(C.jumpCalc(3, -1.62), null);
  assert.equal(C.jumpCalc(null, 1.62), null);
  assert.equal(C.jumpCalc(3, undefined), null);
  assert.equal(C.jumpCalc(Number.NaN, 1.62), null);
  assert.equal(C.jumpCalc(3, Number.POSITIVE_INFINITY), null);
  assert.equal(C.jumpCalc('', ''), null);
});

test('G warning thresholds at and around each marker', () => {
  assert.equal(C.G_THRESHOLDS.greyout, 3.5);
  assert.equal(C.G_THRESHOLDS.blackout, 5);
  assert.equal(C.gWarningLevel(null), 'unknown');
  assert.equal(C.gWarningLevel(undefined), 'unknown');
  assert.equal(C.gWarningLevel(Number.NaN), 'unknown');
  assert.equal(C.gWarningLevel(0), 'normal');
  assert.equal(C.gWarningLevel(3.49), 'normal');
  assert.equal(C.gWarningLevel(3.5), 'greyout');
  assert.equal(C.gWarningLevel(4.99), 'greyout');
  assert.equal(C.gWarningLevel(5), 'blackout');
  assert.equal(C.gWarningLevel(9), 'blackout');
  /* Negative load is not labelled greyout or blackout. */
  assert.equal(C.gWarningLevel(-4), 'normal');
});

test('G warning thresholds can be overridden, invalid ones fall back', () => {
  const custom = { greyout: 2, blackout: 3 };
  assert.equal(C.gWarningLevel(1.99, custom), 'normal');
  assert.equal(C.gWarningLevel(2, custom), 'greyout');
  assert.equal(C.gWarningLevel(3, custom), 'blackout');
  assert.deepEqual(C.normalizeGThresholds({ greyout: 6, blackout: 5 }), {
    greyout: 3.5,
    blackout: 5,
  });
  assert.deepEqual(C.normalizeGThresholds(null), { greyout: 3.5, blackout: 5 });
  assert.deepEqual(C.normalizeGThresholds({ greyout: 2 }), {
    greyout: 3.5,
    blackout: 5,
  });
});

test('format functions show a dash for absent values', () => {
  for (const absent of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY, '']) {
    assert.equal(C.formatNumber(absent), '—');
    assert.equal(C.formatVelocity(absent), '—');
    assert.equal(C.formatPercentFraction(absent), '—');
    assert.equal(C.formatPercentValue(absent), '—');
    assert.equal(C.formatScale(absent), '—');
    assert.equal(C.formatDegrees(absent), '—');
    assert.equal(C.formatHeading(absent), '—');
    assert.equal(C.formatG(absent), '—');
    assert.equal(C.formatPower(absent), '—');
    assert.equal(C.formatTemperatureC(absent), '—');
  }
  assert.equal(C.formatScale(0), '—');
  assert.equal(C.formatScale(-2), '—');
});

test('format functions render supplied values with units', () => {
  assert.equal(C.formatNumber(1234.5, 1), '1,234.5');
  assert.equal(C.formatNumber(-0.001, 2), '0.00');
  assert.equal(C.formatTrimmed(2.500, 2), '2.5');
  assert.equal(C.formatVelocity(0), '0.00 m/s');
  assert.equal(C.formatVelocity(250), '250 m/s');
  assert.equal(C.formatVelocity(7800), '7.80 km/s');
  assert.equal(C.formatVelocity(-1500), '-1.50 km/s');
  assert.equal(C.formatPercentFraction(0.5), '50%');
  assert.equal(C.formatPercentFraction(0.1234, 1), '12.3%');
  assert.equal(C.formatPercentValue(21), '21%');
  assert.equal(C.formatScale(0.5), '0.5×');
  assert.equal(C.formatScale(1), '1×');
  assert.equal(C.formatScale(1000), '1,000×');
  assert.equal(C.formatScale(86400), '86,400×');
  assert.equal(C.formatDegrees(-5), '-5.0°');
  assert.equal(C.formatG(1), '1.00 g');
  assert.equal(C.formatPower(850), '850 W');
  assert.equal(C.formatPower(2500), '2.5 kW');
  assert.equal(C.formatTemperatureC(21.26), '21.3 °C');
});

test('heading wraps into a full circle', () => {
  assert.equal(C.normalizeHeading(370), 10);
  assert.equal(C.normalizeHeading(-10), 350);
  assert.equal(C.normalizeHeading(null), null);
  assert.equal(C.formatHeading(370), '10.0°');
  assert.equal(C.formatHeading(-10), '350.0°');
  assert.equal(C.formatHeading(359.96), '0.0°');
});

test('gauge and fuel fractions clamp to the track', () => {
  assert.equal(C.gaugeFraction(1, 4), 0.25);
  assert.equal(C.gaugeFraction(5, 4), 1);
  assert.equal(C.gaugeFraction(-1, 4), 0);
  assert.equal(C.gaugeFraction(1, 0), null);
  assert.equal(C.gaugeFraction(null, 4), null);
  assert.equal(C.fuelFractionOf({ fraction: 0.4 }), 0.4);
  assert.equal(C.fuelFractionOf({ percent: 40 }), 0.4);
  assert.equal(C.fuelFractionOf({ massKg: 2, capacityKg: 8 }), 0.25);
  assert.equal(C.fuelFractionOf({}), null);
  assert.equal(C.clamp01(2), 1);
  assert.equal(C.clamp01(null), null);
});

test('navball transform needs both pitch and roll', () => {
  assert.equal(C.attitudeTransform(null, 0), null);
  assert.equal(C.attitudeTransform(0, null), null);
  assert.equal(C.attitudeTransform(0, 0), 'rotate(0deg) translateY(0%)');
  assert.equal(C.attitudeTransform(45, 30), 'rotate(-30deg) translateY(25%)');
  /* Pitch beyond vertical is clamped for display only. */
  assert.equal(C.attitudeTransform(180, 0), 'rotate(0deg) translateY(50%)');
});

test('scale sliders are logarithmic and round-trip cleanly', () => {
  assert.equal(C.scaleToSlider(1, C.TIME_SCALE_SLIDER), 0);
  assert.equal(C.scaleToSlider(1000, C.TIME_SCALE_SLIDER), 3);
  assert.equal(C.scaleToSlider(null, C.TIME_SCALE_SLIDER), null);
  assert.equal(C.sliderToScale(0), 1);
  assert.equal(C.sliderToScale(1), 10);
  assert.equal(C.sliderToScale(-1), 0.1);
  assert.equal(C.sliderToScale(3), 1000);
  assert.equal(C.sliderToScale(null), null);
  for (const scale of [0.5, 1, 2, 4, 10, 100, 1000]) {
    const range = scale > 4 ? C.TIME_SCALE_SLIDER : C.VELOCITY_SCALE_SLIDER;
    assert.equal(C.sliderToScale(C.scaleToSlider(scale, range)), scale);
  }
});

test('normalizeState reads nested and flat state, keeps absent as null', () => {
  const empty = C.normalizeState({});
  assert.equal(empty.pitchDeg, null);
  assert.equal(empty.velocityMps, null);
  assert.equal(empty.gForce, null);
  assert.equal(empty.autopilot, null);
  assert.deepEqual(empty.events, []);
  assert.equal(empty.gGreyout, 3.5);
  assert.equal(empty.gBlackout, 5);

  const nested = C.normalizeState({
    attitude: { pitchDeg: 5, rollDeg: -10, headingDeg: 370 },
    velocityMps: 7800,
    deltaV: { remainingMps: 400, budgetMps: 1000 },
    fuel: { percent: 40 },
    cabin: { o2Percent: 21, powerW: 900, temperatureK: 294.15 },
    events: ['Lift-off', { time: 'T+', label: 'Stage separated', level: 'ok' }, { label: '' }],
    autopilot: true,
    sound: false,
  });
  assert.equal(nested.pitchDeg, 5);
  assert.equal(nested.rollDeg, -10);
  assert.equal(nested.headingDeg, 370);
  assert.equal(nested.deltaVRemainingMps, 400);
  assert.equal(nested.fuelPercent, 40);
  assert.equal(nested.cabinO2Percent, 21);
  assert.ok(Math.abs(nested.cabinTemperatureC - 21) < 1e-9);
  assert.equal(nested.events.length, 2);
  assert.equal(nested.events[1].level, 'ok');
  assert.equal(nested.autopilot, true);
  assert.equal(nested.soundOn, false);

  const flat = C.normalizeState({
    pitchDeg: 1,
    deltaVRemainingMps: 10,
    fuelFraction: 0.5,
    cabinO2Percent: 20,
    gravityMps2: 1.62,
  });
  assert.equal(flat.pitchDeg, 1);
  assert.equal(flat.deltaVRemainingMps, 10);
  assert.equal(flat.fuelFraction, 0.5);
  assert.equal(flat.cabinO2Percent, 20);
  assert.equal(flat.bodyGravityMps2, 1.62);
});

test('panel source wires every hook and never injects state as HTML', () => {
  const js = read('universe-cockpit.js');
  for (const hook of [
    'onTimeScale',
    'onVelocityScale',
    'onAbort',
    'onAutopilot',
    'onSound',
  ]) {
    assert.ok(js.includes(hook), hook);
  }
  assert.ok(!js.includes('innerHTML'), 'state text must go through textContent');
  assert.ok(js.includes("typeof document === 'undefined'"), 'Node import guard');
});

test('panel styles are prefixed, phone-sized and touch-sized', () => {
  const css = read('universe-cockpit.css');
  assert.match(css, /@media \(max-width: 700px\)/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /min-width: 44px/);
  const selectors = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('}')
    .map((chunk) => chunk.split('{')[0].trim())
    .filter((chunk) => chunk && !chunk.startsWith('@'));
  assert.ok(selectors.length > 20);
  for (const selector of selectors) {
    for (const part of selector.split(',')) {
      assert.ok(part.trim().startsWith('.ucp'), 'unprefixed selector: ' + part.trim());
    }
  }
});
