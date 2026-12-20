/* polish34 teaching-card truth audit: execute the production card
 * builders per destination and spacecraft, pinning every numeric
 * claim against independent computation in this file. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../tools/shell.html', import.meta.url), 'utf8');

globalThis.UniverseVehicles = require('../universe-vehicles.js');
const state = {
  lcVehicle: 'falcon-heavy', lcSpacecraft: 'crew-dragon', lcFollowCore: 'dragon',
  lcGuidance: 'autopilot', lcThrottle: '100', lcPitch: '0',
  lcMissionDestination: 'moon', lcDragonFuel: '27500', lcPayload: '12519',
  lcTargetAlt: '200', lcTargetInc: '28.6084', lcHeatShield: 'lunar',
  lcLunarOrbit: '0', lcReserve: '30', lcLandDown: '', lcWind: '5',
};
const destOptions = ['earth', 'moon', 'mars', 'manual', 'jupiter', 'venus']
  .map((v) => ({ value: v, textContent: v === 'earth' ? 'Earth orbit'
    : v === 'manual' ? 'Manual' : v[0].toUpperCase() + v.slice(1) + ' orbit' }));
globalThis.document = {
  readyState: 'loading',
  addEventListener() {},
  getElementById(id) {
    return { value: state[id] ?? '', options: id === 'lcMissionDestination' ? destOptions : undefined };
  },
};
const WT = require('../universe-walkthrough.js');
const R = require('../universe-realism.js');
const Heavy = require('../universe-heavy.js');
const Preview = require('../universe-return-preview.js');
const Cues = require('../universe-cues.js');

const MU = 3.986004418e14, G0 = 9.80665;
const vc200 = Math.sqrt(MU / 6571000);
const moonReq = Math.sqrt(2 * MU * (1 / 6571000 - 1 / 384400000)) - vc200;
const escapeReq = (Math.sqrt(2) - 1) * vc200;
const fmt = (n) => Math.round(n).toLocaleString('en-US');
function set(patch) { Object.assign(state, patch); }
function card(id) { return WT.INFO[id][1](); }

test('inventory: 35 italic-i cards, every builder executes for every destination class and spacecraft', () => {
  // 32 + lcClip/lcChuteRequest/lcBenchmark (deep-local-44..53).
  assert.equal(WT.infoIds.length, 35);
  for (const dest of ['earth', 'moon', 'mars', 'manual', 'jupiter']) {
    for (const craft of ['crew-dragon', 'dragon-sm', 'orion-esm']) {
      set({ lcMissionDestination: dest, lcSpacecraft: craft });
      for (const id of WT.infoIds) {
        assert.ok(WT.INFO[id][0].length > 10, id + ' child-simple line');
        const text = card(id);
        assert.equal(typeof text, 'string', id);
        assert.ok(text.length > 20, id + ' science line for ' + dest + '/' + craft);
        assert.ok(!/NaN|undefined/.test(text), id + ' no NaN/undefined for ' + dest + '/' + craft + ': ' + text);
      }
    }
  }
});

test('departure pricing matches independent vis-viva / escape computation per destination', () => {
  set({ lcSpacecraft: 'crew-dragon', lcHeatShield: 'lunar', lcDragonFuel: '27500', lcTargetAlt: '200' });
  set({ lcMissionDestination: 'moon' });
  let p = WT.fuelPlan();
  assert.ok(Math.abs(p.req - moonReq) < 0.5, 'Moon req ' + p.req + ' vs ' + moonReq);
  assert.equal(fmt(p.req), '3,132');
  assert.ok(card('lcDragonFuel').includes('≥ 3,132 m/s from the proven 200 km parking orbit'));
  for (const dest of ['mars', 'jupiter', 'venus']) {
    set({ lcMissionDestination: dest });
    p = WT.fuelPlan();
    assert.ok(Math.abs(p.req - escapeReq) < 0.5, dest + ' escape req');
    assert.equal(fmt(p.req), '3,226');
  }
  for (const dest of ['earth', 'manual']) {
    set({ lcMissionDestination: dest });
    assert.equal(WT.fuelPlan().req, 0, dest + ' no departure price');
  }
  // Rocket equation, independent: 27,500 kg on 10,030 kg dry, Isp 300.
  set({ lcMissionDestination: 'moon' });
  p = WT.fuelPlan();
  const dv = 300 * G0 * Math.log((10030 + 27500) / 10030);
  assert.ok(Math.abs(p.dv - dv) < 0.5);
  assert.equal(p.flown, 37530);
  assert.ok(card('lcDragonFuel').includes('Δv ' + fmt(dv) + ' m/s'));
});

test('extra destinations never fall back to Earth orbit and state their limits', () => {
  set({ lcSpacecraft: 'crew-dragon', lcMissionDestination: 'jupiter', lcDragonFuel: '27500' });
  const d = WT.destinationFor('jupiter');
  assert.equal(d.name, 'Jupiter orbit');
  assert.match(d.arrivalTitle, /Jupiter/);
  assert.match(d.note, /not a proven flight/);
  assert.match(d.note, /no capture guidance, return guidance, life support, radiation or power/);
  const sum = WT.summaryText(WT.fuelPlan());
  assert.ok(sum.line.startsWith('Jupiter orbit'));
  assert.ok(!sum.line.includes('no departure burn needed'));
  assert.match(sum.line, /capture at Jupiter is not proven or priced/);
  assert.equal(sum.warn, true);
  assert.match(card('lcMissionDestination'), /not a proven flight/);
  assert.match(card('lcHeatShield'), /No return guidance from Jupiter is modelled/);
});

test('spacecraft cards carry that spacecraft\u2019s engine, Isp and exact burn time', () => {
  set({ lcMissionDestination: 'moon', lcHeatShield: 'leo', lcDragonFuel: '8600' });
  set({ lcSpacecraft: 'orion-esm' });
  let text = card('lcSpacecraft');
  assert.match(text, /Orion \+ ESM/);
  assert.match(text, /AJ10 main 26\.6 kN/);
  assert.match(text, /Isp 310 s/);
  assert.ok(!/Draco/.test(card('lcDragonFuel')), 'Orion fuel card must not claim Draco');
  assert.match(card('lcDragonFuel'), /AJ10 main 26\.6 kN \(26\.6 kN\)/);
  // Exact burn time t = fuel / (F/(Isp g0)), independent.
  const mdot = 26600 / (310 * G0);
  assert.ok(text.includes('burn time t = (m\u2080\u2212m_f)/\u1e41 = ' + fmt(8600 / mdot) + ' s'), text);
  assert.match(text, /do not transfer to this spacecraft/);
  set({ lcSpacecraft: 'crew-dragon', lcDragonFuel: '27500', lcHeatShield: 'lunar' });
  text = card('lcSpacecraft');
  assert.match(text, /4x400 N Draco/);
  assert.match(card('lcDragonFuel'), /\(1\.6 kN\)/);
  const mdotCrew = 1600 / (300 * G0);
  assert.ok(text.includes(fmt(27500 / mdotCrew) + ' s'), text);
  // Summary never claims proven settings for other spacecraft.
  set({ lcSpacecraft: 'dragon-sm', lcMissionDestination: 'moon' });
  const sum = WT.summaryText(WT.fuelPlan());
  assert.match(sum.line, /not proven for this spacecraft/);
  assert.ok(!sum.line.includes('round trip proven: Falcon Heavy + 27,500'));
  set({ lcMissionDestination: 'mars' });
  assert.match(WT.summaryText(WT.fuelPlan()).line, /does not transfer to this spacecraft/);
});

test('target altitude is live in pitch card and departure pricing states its 200 km basis', () => {
  set({ lcSpacecraft: 'crew-dragon', lcMissionDestination: 'moon', lcTargetAlt: '1000', lcDragonFuel: '27500' });
  const v1000 = Math.sqrt(MU / (6371000 + 1000000));
  assert.ok(card('lcPitch').includes(fmt(v1000) + ' m/s sideways'), card('lcPitch'));
  assert.match(card('lcDragonFuel'), /priced at 200 km, not your 1,000 km target/);
  assert.match(WT.summaryText(WT.fuelPlan()).line, /departure priced at the proven 200 km parking orbit, not your 1,000 km target/);
  // Circular speed/period at 200 km, independent Kepler.
  assert.ok(Math.abs(WT.orbitSpeed(200) - vc200) < 0.5);
  const periodMin = 2 * Math.PI * Math.sqrt(6571000 ** 3 / MU) / 60;
  set({ lcTargetAlt: '200' });
  assert.ok(card('lcTargetAlt').includes(periodMin.toFixed(1) + ' minutes'));
  // Inclination card prints the chosen inclination, not a rounded 29.
  assert.ok(card('lcTargetInc').includes('for 28.6\u00b0'), card('lcTargetInc'));
});

test('reserve judge matches re-probed 37,987 kg flown cells', () => {
  set({ lcSpacecraft: 'crew-dragon', lcMissionDestination: 'moon', lcDragonFuel: '27500', lcHeatShield: 'lunar', lcVehicle: 'falcon-heavy' });
  set({ lcReserve: '30' }); assert.match(card('lcReserve'), /proven recovery reserve/);
  set({ lcReserve: '31' }); assert.match(card('lcReserve'), /31 t\/core still orbits and lands/);
  set({ lcReserve: '32' }); assert.match(card('lcReserve'), /175\u00d7202 km and all cores land, but misses the cutoff target/);
  set({ lcReserve: '33' }); assert.match(card('lcReserve'), /37,987 kg flown.*33 t\/core \u2192 periapsis 88 km/);
  set({ lcReserve: '29' }); assert.match(card('lcReserve'), /29 t\/core orbits \(178\u00d7204 km\) and all cores land/);
  set({ lcReserve: '28' }); assert.match(card('lcReserve'), /side cores separate too hot and crash/);
});

test('Heavy lift warning stops assuring lift at the proven flown mass', () => {
  const ok = Heavy.liftWarning({ vehicle: 'falcon-heavy', flownMassKg: 37530, kitKg: 25011 });
  assert.equal(ok.warn, false);
  assert.match(ok.text, /Heavy lifts this mass/);
  const heavy = Heavy.liftWarning({ vehicle: 'falcon-heavy', flownMassKg: 42030, kitKg: 29511 });
  assert.equal(heavy.warn, true);
  assert.match(heavy.text, /42,030 kg flown cannot reach parking orbit/);
  assert.equal(Heavy.HEAVY_PROVEN_FLOWN_KG, 38030);
});

test('orbit state maths vs independent Kepler; readout labels rendezvous quantities', () => {
  const earth = R.orbitState('earth', 6571);
  assert.ok(Math.abs(earth.velocityKmS - vc200 / 1000) < 1e-6);
  assert.ok(Math.abs(earth.periodSec - 2 * Math.PI * Math.sqrt(6571 ** 3 / 398600.4)) < 1);
  assert.ok(Math.abs(earth.gravityMps2 - 398600.4 / 6571 ** 2 * 1000) < 1e-9);
  const iss = R.orbitState('iss', 1);
  assert.equal(iss.rendezvous, true);
  assert.ok(Math.abs(iss.velocityKmS - Math.sqrt(398600.4 / 6779)) < 1e-9);
  assert.match(app, /above target/);
  assert.match(app, /parent-orbit speed/);
  assert.match(app, /circular speed/);
});

test('registry constants: Sun radius, Miranda Kepler consistency, dwarf gravity from mu/r^2', () => {
  assert.equal(R.BODIES.sun.radiusKm, 695700);
  assert.equal(R.BODIES.sun.defaultOrbitKm, 3478500);
  assert.ok(app.includes("['Diameter','1.3914M km']"));
  assert.equal(R.BODIES.miranda.distParentKm, 129900);
  const keplerDays = 2 * Math.PI * Math.sqrt(129900 ** 3 / R.BODIES.uranus.muKm3S2) / 86400;
  assert.ok(Math.abs(keplerDays - 1.4135) / 1.4135 < 0.002, 'Miranda Kepler period ' + keplerDays);
  assert.ok(app.includes('dist:129900'));
  const erisG = R.BODIES.eris.muKm3S2 / R.BODIES.eris.radiusKm ** 2 * 1000;
  const ceresG = R.BODIES.ceres.muKm3S2 / R.BODIES.ceres.radiusKm ** 2 * 1000;
  assert.equal(erisG.toFixed(2), '0.82');
  assert.equal(ceresG.toFixed(2), '0.28');
  assert.ok(app.includes("grav:'0.82 m/s\u00b2'"));
  assert.ok(!app.includes("grav:'0.67 m/s\u00b2'"));
  assert.ok(!app.includes("'0.27 m/s\u00b2'"));
});

test('catalogue counts and stale facts corrected; counts wired live where dynamic', () => {
  assert.ok(app.includes('moons:115') && app.includes('hosts 115 known moons'));
  assert.ok(app.includes('moons:293') && app.includes('Saturn has 293 known moons'));
  assert.ok(app.includes('moons:29,'));
  assert.ok(!/27 major moons/.test(app + index));
  assert.ok(app.includes("MOONS.length+' major moons"));
  const moonsBlock = app.slice(app.indexOf('var MOONS=['), app.indexOf('var CRAFT=['));
  assert.equal((moonsBlock.match(/\{n:'/g) || []).length, 24);
  assert.ok(app.includes("['Semi-major axis'"));
  assert.ok(!app.includes("['Distance from Sun',el.a"));
  assert.match(app, /conservative habitable zone/);
  assert.match(app, /optimistic zone only/);
  assert.ok(!app.includes("rad:'1.07 R\u2295'"));
  assert.ok(!app.includes("rad:'0.69 R\u2295'"));
  assert.match(app, /not transiting; model estimate ~1\.07 R/);
  assert.ok(app.includes("['Mass',x.mass]"), 'catalogue exo grid shows mass');
  assert.match(app, /6\.1 million km above the Sun/);
  assert.match(app, /14 microbar \(1\.4 Pa/);
  assert.ok(!app.includes('~0.0014 bar'));
  assert.ok(!app.includes('as well as a full Moon lights Earth'));
  assert.match(app, /Spanning 280,000 km across/);
  assert.ok(!app.includes('280,000 km wide'));
  assert.match(app, /53\.5 million light-years away/);
});

test('telemetry and mission-control readouts label nominal/fallback values honestly', () => {
  assert.match(app, /nominal \u2014 no TLE loaded/);
  assert.match(app, /model orbit, not live/);
  assert.match(app, /catalogue object \u2014 distance in its panel/);
  assert.ok(!app.includes('1 AU region'));
  assert.match(app, /Phase angle computed for the simulation date/);
  assert.match(app, /15\u201316 orbits and sunrises per day/);
  assert.match(app, /light-seconds/);
  assert.ok(!app.includes("' ls'"));
});

test('return preview duration never prints 60 seconds; cue windows round honestly', () => {
  const text = Preview.formatPreview({
    outcome: 'sea-level-contact', failure: null, durationS: 119.6,
    peakHeatKwM2: 100, heatLoadMJm2: 200, shieldRemaining: 0.5, suborbital: false,
  });
  assert.match(text, /2m 00s/);
  assert.ok(!/60s/.test(text));
  assert.equal(Cues.DROGUE.altM, 5486.4);
  assert.equal(Cues.MAIN.altM, 1828.8);
  const engine = Cues.createCueEngine({});
  const out = engine.update(null, {
    t: 0, altitude: 6000, radialSpeed: -200, speedRel: 200, chuteStatus: 'armed',
  });
  const drogue = out.active.find((c) => c.id === 'drogue');
  assert.ok(drogue, 'drogue cue fires inside lead');
  assert.match(drogue.detail, /Window at 5486 m/);
  assert.ok(!/5486\.4/.test(drogue.detail));
});
