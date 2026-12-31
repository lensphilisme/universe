import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';
import '../universe-draco.js';

/* root296: Heavy Earth reserve >=48 t/core lost at least one
 * core at 12 of 13 integer settings 48-60 in the headless
 * product-path sweep (12,519 kg flown, targeted droneship
 * radius 8 m, dt 0.1; centre miss 10.4-100.8 m at
 * 48/50/52/54-60, side crash at 48/51/53/56), while 40-47
 * landed all cores — and no warning told the user. The
 * designer said "proven Earth-orbit design", the summary only
 * carried a stale blanket ">32 outside every proven setting"
 * line that also falsely flagged the proven Reserve 40
 * preset, and the reserve card judged light Heavy Earth
 * ships clean. Warning only: realisable stays true, launch
 * is never blocked, physics decides. */

const require = createRequire(import.meta.url);
globalThis.UniverseVehicles = require('../universe-vehicles.js');
const state = {
  lcVehicle: 'falcon-heavy', lcSpacecraft: 'crew-dragon',
  lcGuidance: 'autopilot', lcThrottle: '100', lcPitch: '0',
  lcMissionDestination: 'earth', lcDragonFuel: '0',
  lcPayload: '12519', lcTargetAlt: '200', lcTargetInc: '28.6084',
  lcHeatShield: 'leo', lcLunarOrbit: '0', lcReserve: '40',
  lcWind: '5',
};
const destOptions = ['earth', 'moon', 'mars', 'manual', 'jupiter']
  .map((v) => ({ value: v, textContent: v === 'earth'
    ? 'Earth orbit' : v === 'manual' ? 'Manual'
    : v[0].toUpperCase() + v.slice(1) + ' orbit' }));
globalThis.document = {
  readyState: 'loading',
  addEventListener() {},
  getElementById(id) {
    return { value: state[id] ?? '',
      options: id === 'lcMissionDestination' ? destOptions : undefined };
  },
};
const WT = require('../universe-walkthrough.js');
const set = (patch) => Object.assign(state, patch);
const card = (id) => WT.INFO[id][1]();

const earth = { dest: 'earth', spacecraft: 'crew-dragon',
  vehicle: 'falcon-heavy', shield: { id: 'leo' }, fuel: 2562,
  onboard: 2562, kit: 0, dv: 900, req: 0, reqKg: 0,
  flown: 12519, targetAltKm: 200, targetIncDeg: 28.6084 };

test('Heavy Earth reserve >=48 warns on every surface, never blocks', () => {
  for (const reserveT of [48, 50, 55, 60]) {
    const s = WT.summaryText({ ...earth, reserveT });
    assert.equal(s.warn, true, `summary r${reserveT}`);
    assert.match(s.line, /core recovery likely fails/);
    assert.match(s.line, /centre booster usually misses the droneship/);
    assert.match(s.line, /proven Heavy Earth reserve is 40/);
    assert.ok(!/outside every proven setting/.test(s.line),
      'specific warning replaces the stale blanket line: ' + s.line);
    const q = WT.designerPlan({ ...earth, reserveT });
    assert.equal(q.reserveRecoveryWarn, true, `designer r${reserveT}`);
    assert.equal(q.realisable, true,
      'warn-and-allow: realisable never blocked by the warning');
    assert.ok(q.soft.some((w) => /core recovery likely fails/.test(w)),
      'designer soft warning r' + reserveT);
    assert.match(q.reason, /core recovery likely fails/,
      'designer panel shows only the reason row');
    assert.match(WT.designerRows(q)[0], /core recovery likely fails/);
  }
  set({ lcMissionDestination: 'earth', lcVehicle: 'falcon-heavy',
    lcDragonFuel: '0', lcHeatShield: 'leo', lcReserve: '48' });
  assert.match(card('lcReserve'),
    /⚠ At Reserve 48 t\/core core recovery likely fails/);
  assert.match(card('lcReserve'), /launch is never blocked/);
});

test('proven and measured-clean reserves stay clean', () => {
  for (const reserveT of [32, 40, 45, 47]) {
    const s = WT.summaryText({ ...earth, reserveT });
    assert.equal(s.warn, false, `summary r${reserveT}: ${s.line}`);
    const q = WT.designerPlan({ ...earth, reserveT });
    assert.equal(q.reserveRecoveryWarn, false, `designer r${reserveT}`);
    assert.ok(!q.soft.some((w) => /likely fails/.test(w)));
    assert.equal(q.reason, 'proven Earth-orbit design');
  }
  set({ lcReserve: '40' });
  assert.match(card('lcReserve'),
    /✓ This is the proven Heavy Earth recovery reserve/);
  set({ lcReserve: '47' });
  assert.ok(!/core recovery likely fails/.test(card('lcReserve')),
    'reserve card clean at 47');
});

test('Moon/Mars/other and Falcon 9 never get the Earth warning', () => {
  const cases = [
    { dest: 'moon', kit: 1683, shield: { id: 'lunar' } },
    { dest: 'moon', kit: 24938, flown: 37987, fuel: 27500,
      shield: { id: 'lunar' }, req: 3132 },
    { dest: 'mars', req: 3226 },
    { dest: 'jupiter', req: 3132 },
  ];
  for (const extra of cases) {
    const s = WT.summaryText({ ...earth, ...extra, reserveT: 48 });
    assert.ok(!/misses the droneship/.test(s.line),
      extra.dest + ' summary: ' + s.line);
    const q = WT.designerPlan({ ...earth, ...extra, reserveT: 48 });
    assert.equal(q.reserveRecoveryWarn, false, extra.dest);
    assert.ok(!/likely fails/.test(q.reason + q.soft.join(' ')),
      extra.dest + ' designer');
  }
  const f9 = WT.summaryText({ ...earth, vehicle: 'falcon9',
    reserveT: 48 });
  assert.ok(!/misses the droneship/.test(f9.line), f9.line);
  assert.match(f9.line, /outside every proven setting/,
    'Falcon 9 keeps the blanket reserve bound');
  set({ lcMissionDestination: 'moon', lcDragonFuel: '1683',
    lcHeatShield: 'lunar', lcReserve: '48' });
  assert.ok(!/core recovery likely fails/.test(card('lcReserve')),
    'Moon reserve card keeps its TLI-preset warning only');
  assert.match(card('lcReserve'), /Upper-stage TLI preset is Reserve 18/);
});

test('manual (Earth-orbit) Heavy reserve >=48 warns like Earth', () => {
  const s = WT.summaryText({ ...earth, dest: 'manual', reserveT: 48 });
  assert.equal(s.warn, true, s.line);
  assert.match(s.line, /core recovery likely fails/);
  const q = WT.designerPlan({ ...earth, dest: 'manual', reserveT: 48 });
  assert.equal(q.reserveRecoveryWarn, true);
  assert.equal(q.realisable, true);
});

test('physics threshold pinned: 47/49 land all, 48/51/60 lose a core', () => {
  const base = { vehicle: 'falcon-heavy', dragonMassKg: 12519,
    targetAltitudeM: 200000, targetInclinationDeg: 28.6084,
    guidance: 'autopilot', landingSiteDownrangeM: 0,
    landingSiteRadiusM: 8 };
  const fly = (r) => {
    const m = Falcon.createMission({ ...base, stage1ReserveKg: r * 1000 });
    let s = m.snapshot();
    while (!m.done && s.t < 1600) { s = m.step(0.1);
      if (s.cores.length === 3 && s.t > 400 && s.cores.every((c) =>
        ['landed', 'crashed', 'expendable'].includes(c.phase))) break; }
    return s;
  };
  assert.deepEqual(fly(47).cores.map((c) => c.phase),
    ['landed', 'landed', 'landed'], 'r47 all cores land');
  const r48 = fly(48);
  assert.equal(r48.cores[1].phase, 'crashed', 'r48 centre crashed');
  assert.ok(r48.cores[1].missDistanceM > 8,
    `r48 centre miss ${r48.cores[1].missDistanceM.toFixed(1)} m`);
  assert.ok(r48.cores[1].propellantKg > 0,
    'r48 centre crashed with propellant aboard, not dry');
  /* Non-monotonic: r49 alone lands all three cores (r51/r53
   * centre lands, side crashes) — why the warning says
   * "likely / 12 of 13 settings", never "always misses". */
  assert.deepEqual(fly(49).cores.map((c) => c.phase),
    ['landed', 'landed', 'landed'], 'r49 exception: all cores land');
  const r51 = fly(51);
  assert.equal(r51.cores[1].phase, 'landed', 'r51 centre lands');
  assert.ok(r51.cores.some((c) => c.phase === 'crashed'),
    'r51 still loses a side core');
  const r60 = fly(60);
  assert.equal(r60.cores[1].phase, 'crashed', 'r60 centre crashed');
  assert.ok(r60.cores[1].missDistanceM > 8,
    `r60 centre miss ${r60.cores[1].missDistanceM.toFixed(1)} m`);
});
