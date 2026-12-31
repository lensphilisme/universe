/* root305 Lane B: root304-50km owed UI/recorder items.
 * Recorder whitelist passes lunarCirc* detail keys past the
 * 40-key cap; circ-50 UI text quotes the degraded ellipse
 * (peri ~296/apo ~17,752 km, splash ~d18.3, root304-50km
 * REPORT2) with 61,000 kg scoped to Dragon-alone; planner
 * panel label follows plan.moonModel (SPICE vs Kepler
 * fallback). Warnings only — nothing here gates launch. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.UniverseVehicles = require('../universe-vehicles.js');
const W = require('../universe-walkthrough.js');
const { sanitize } = require('../universe-flight-recorder.js');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const preset = { dest: 'moon', spacecraft: 'crew-dragon',
  shield: { id: 'lunar' }, fuel: 4245, onboard: 2562, kit: 1683,
  dv: 1000, req: 3132, reqKg: 1683, flown: 14732, dry: 10487,
  craft: { ispS: 300, thrustN: 1600, capacityKg: 2562 },
  vehicle: 'falcon-heavy', reserveT: 18, targetAltKm: 200,
  targetIncDeg: 28.6084, lunarOrbitKm: 50,
  lunarOrbitsChoice: '1', guidance: 'autopilot', payload: 12519 };

test('recorder: lunarCirc detail keys survive the 40-key cap', () => {
  const detail = {};
  for (let i = 0; i < 45; i++) detail['filler' + i] = i;
  Object.assign(detail, { lunarCircTargetKm: 50,
    lunarCircDegraded: true, lunarCircPeriAltKm: 296,
    lunarCircApoAltKm: 17752, lunarCircMarginMps: 110.8,
    lunarCircTeiNeedMps: 246.7 });
  const out = sanitize({ guidance: { detail291: detail } });
  const d = out.guidance.detail291;
  assert.equal(d.lunarCircTargetKm, 50);
  assert.equal(d.lunarCircDegraded, true);
  assert.equal(d.lunarCircPeriAltKm, 296);
  assert.equal(d.lunarCircApoAltKm, 17752);
  assert.equal(d.lunarCircMarginMps, 110.8);
  assert.equal(d.lunarCircTeiNeedMps, 246.7);
  assert.equal(d.filler44, undefined, 'cap still drops filler');
});

test('circ-50 UI: degraded ellipse quoted, warn-only, 61k scoped', () => {
  const warn = W.lunarAltitudeWarning(50, preset);
  assert.match(warn, /Low: terrain 10\.8 km \+ mascons/);
  assert.match(warn, /short 1,490 m\/s on this fuel/);
  assert.match(warn, /Best ellipse instead \(preset peri ≈296\/apo ≈17,752 km\), not a true circle/);
  assert.match(warn, /Warn only — Launch stays yours/);
  const info = W.INFO.lcLunarOrbit[1]();
  assert.match(info, /honestly infeasible/);
  assert.match(info, /peri ≈296 km \/ apo ≈17,752 km/);
  assert.match(info, /~61,000 kg declared figure is the Dragon-alone architecture/);
  const summary = W.summaryText(preset);
  assert.equal(summary.warn, true);
  assert.match(summary.line, /peri ≈296 km \/ apo ≈17,752 km, splash ≈day 18\.3/);
  assert.ok(!/61,000/.test(summary.line),
    'TLI preset summary must not quote Dragon-alone 61,000 kg');
  /* i-card science validator must accept the new numbers */
  const ev = W.evidenceLiveValues ? W.evidenceLiveValues() : [];
  for (const v of [1675, 2490, 296, 17752, 183, 61000])
    assert.ok(ev.some(x => x.value === v), 'evidence value ' + v);
  const designer = W.designerPlan(preset);
  assert.ok(designer.hard.some(h => /peri ≈296 km/.test(h)),
    'designer hard warning quotes degraded ellipse');
  assert.ok(!designer.hard.some(h => /61,000/.test(h)),
    'designer TLI warning must not quote 61,000 kg');
});

test('planner panel label follows plan.moonModel', () => {
  const app = read('app.js');
  const block = app.slice(app.indexOf('/* root292 planner:start'),
    app.indexOf('/* root292 planner:end */'));
  const sandbox = { console, setTimeout, clearTimeout, Map, JSON,
    Math, D2R: Math.PI / 180,
    LC_CAPE: { latDeg: 28.6084, lonDeg: -80.6043 },
    _lwNorm: v => { const l = Math.hypot(...v) || 1;
      return v.map(x => x / l); },
    _lwDot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    _lwCross: (a, b) => [a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
  vm.createContext(sandbox);
  vm.runInContext(block, sandbox);
  const base = { ok: true, feasible: true,
    parking: { orbits: 0.65 }, phases: [], warnings: [] };
  const spice = sandbox.lcPlanner292Lines({ ...base,
    moonModel: 'spice-ephemeris (same Moon as flight)' },
    { warnings: [] }).join('\n');
  assert.match(spice, /Moon SPICE ephemeris \(same Moon as flight/);
  assert.ok(!/not SPICE/.test(spice),
    'SPICE plan must not be labelled not-SPICE');
  const kepler = sandbox.lcPlanner292Lines({ ...base,
    moonModel: 'kepler-predictor (same as guidance search)' },
    { warnings: [] }).join('\n');
  assert.match(kepler, /Moon Kepler predictor \(not SPICE/);
  assert.match(read('simulation.html'), /deep-local-275/,
    'stamp stays 275, no push in this lane');
});
