/* audio206 — dynamic flight audio sweep: throttle 0/50/100,
 * vacuum vs cabin, q/heat reentry peak, per-source separation/body,
 * small-thruster cabin coupling, event gains, production wiring.
 * Numbers printed by the sweep are asserted, not just logged. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-audio.js';

const A = globalThis.UniverseAudio;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const near = (a, e, tol, msg) =>
  assert.ok(Math.abs(a - e) <= tol, `${msg}: got ${a}, expected ${e} +/- ${tol}`);
const F9 = 9 * 845000, MVAC = 981000, DRACO = 1600, SUPER = 568000;
const P = (listener, sources, extra = {}) => A.engineParams({
  body: 'earth', listener, warp: extra.warp ?? 1,
  listenerAltM: listener === 'ground' ? 0 : sources[0].altM, sources });
const dracoCabin = { cabinRefThrustN: DRACO, cabinGainAtRef: 0.16, cabinGainCap: 0.35 };

test('throttle sweep 0/50/100: sqrt(thrust), external and cabin', () => {
  const rows = [0, 0.5, 1].map(th => ({
    th,
    ext: P('external', [{ thrustN: F9 * th, altM: 0, distanceM: 300 }]).engineGain,
    cabin: P('cabin', [{ thrustN: F9 * th, altM: 0, distanceM: 30 }]).engineGain,
  }));
  console.log('throttle sweep', rows.map(r =>
    `${r.th * 100}% ext=${r.ext.toFixed(4)} cabin=${r.cabin.toFixed(4)}`).join(' | '));
  assert.equal(rows[0].ext, 0); assert.equal(rows[0].cabin, 0);
  near(rows[1].ext, 0.3024, 0.001, '50% external');
  near(rows[2].ext, 0.4276, 0.001, '100% external');
  near(rows[1].ext / rows[2].ext, Math.SQRT1_2, 0.01, 'half thrust -3dB');
  near(rows[2].cabin, 0.352, 0.001, '100% cabin');
  /* Max-Q throttle bucket dip is audible as a gain dip, then recovery. */
  const bucket = P('cabin', [{ thrustN: F9 * 0.65, altM: 12000, distanceM: 30, qPa: 30000 }]);
  assert.ok(bucket.engineGain < rows[2].cabin && bucket.windGain > 0.29,
    'throttle-down at Max-Q: engine dips, wind peaks');
});

test('vacuum vs cabin: MVac, Draco deorbit/TEI, SuperDraco abort, Moon body', () => {
  assert.equal(P('external', [{ thrustN: MVAC, altM: 200000, distanceM: 300 }]).engineGain, 0);
  near(P('cabin', [{ thrustN: MVAC, altM: 200000, distanceM: 30 }]).engineGain,
    0.1264, 0.001, 'cabin MVac structure-borne');
  /* Draco: F9-normalised cabin was 0.0051 (inaudible); capsule-wall
   * reference makes a full Draco burn 0.16 in cabin, still 0 outside. */
  near(P('cabin', [{ thrustN: DRACO, altM: 200000, distanceM: 30 }]).engineGain,
    0.0051, 0.0005, 'old Draco cabin (documented gap)');
  near(P('cabin', [{ thrustN: DRACO, altM: 200000, distanceM: 30, ...dracoCabin }]).engineGain,
    0.16, 1e-9, 'Draco cabin with capsule ref');
  near(P('cabin', [{ thrustN: DRACO / 2, altM: 200000, distanceM: 30, ...dracoCabin }]).engineGain,
    0.16 * Math.SQRT1_2, 1e-9, 'Draco half thrust sqrt');
  assert.equal(P('external',
    [{ thrustN: DRACO, altM: 200000, distanceM: 300, ...dracoCabin }]).engineGain, 0,
    'cabin ref never leaks to external vacuum');
  /* Service-module-class thrust through Draco ref is capped. */
  assert.equal(P('cabin',
    [{ thrustN: 26600, altM: 200000, distanceM: 30, ...dracoCabin }]).engineGain, 0.35);
  near(P('cabin', [{ thrustN: SUPER, altM: 0, distanceM: 30,
    cabinRefThrustN: SUPER, cabinGainAtRef: 0.5, cabinGainCap: 0.6 }]).engineGain,
    0.5, 1e-9, 'SuperDraco abort cabin');
  near(P('external', [{ thrustN: SUPER, altM: 0, distanceM: 300 }]).engineGain,
    0.1169, 0.001, 'SuperDraco external 300 m');
  /* Per-source body: Draco at the Moon is vacuum outside, cabin hears it.
   * Before, transfer sources inherited hardcoded Earth density. */
  assert.equal(A.engineParams({ listener: 'external', sources: [
    { body: 'moon', thrustN: DRACO, altM: 1000, distanceM: 300, listenerAltM: 1000 }] }).engineGain, 0);
  near(A.engineParams({ listener: 'cabin', sources: [
    { body: 'moon', thrustN: DRACO, altM: 1000, distanceM: 30, ...dracoCabin }] }).engineGain,
    0.16, 1e-9, 'Moon cabin Draco');
});

test('separated booster: cabin isolation, external entry burn not vacuum-gated', () => {
  /* Landing burn 100 km from capsule: cabin gain 0.0029, not 0.117. */
  const far = P('cabin', [{ thrustN: 845000, altM: 1000, distanceM: 100030,
    separationM: 100000, local: false, qPa: 30000 }]);
  near(far.engineGain, 0.0029, 0.0005, 'booster landing in distant cabin');
  assert.equal(far.windGain, 0, 'booster q does not roar in capsule');
  near(P('cabin', [{ thrustN: 845000, altM: 1000, distanceM: 30 }]).engineGain,
    0.1173, 0.001, 'attached single Merlin cabin (contrast)');
  /* S2 in orbit + booster entry burn at 60 km, camera following booster:
   * per-source listenerAltM keeps it audible (was exactly 0). */
  const following = P('external', [
    { thrustN: 0, altM: 200000, distanceM: 300, listenerAltM: 200000 },
    { thrustN: 3 * 845000, altM: 60000, distanceM: 300, qPa: 5000,
      listenerAltM: 60000, local: true }]);
  assert.ok(following.engineGain > 0.003,
    `entry burn following gain ${following.engineGain}`);
  assert.ok(following.windGain > 0.01, 'entry wind following');
  const distant = P('external', [
    { thrustN: 0, altM: 200000, distanceM: 300, listenerAltM: 200000 },
    { thrustN: 3 * 845000, altM: 60000, distanceM: Math.hypot(300, 140000),
      qPa: 5000, listenerAltM: 60000, separationM: 140000, local: false }]);
  assert.ok(distant.engineGain < following.engineGain / 50,
    'same burn 140 km away is far quieter');
  assert.equal(distant.windGain, 0, 'non-local source wind excluded');
});

test('reentry q + heat sweep: wind sqrt(q), heat sqrt(flux), thrust-independent', () => {
  for (const [q, want] of [[0, 0], [7500, 0.15], [30000, 0.30], [60000, 0.4243]]) {
    near(P('cabin', [{ thrustN: 0, altM: 50000, distanceM: 30, qPa: q }]).windGain,
      want, 0.001, `cabin wind q=${q}`);
  }
  for (const [h, want] of [[0, 0], [125000, 0.11], [500000, 0.22], [2000000, 0.35]]) {
    near(P('cabin', [{ thrustN: 0, altM: 60000, distanceM: 30, qPa: 10000, heatWm2: h }]).heatGain,
      want, 0.001, `cabin heat ${h}`);
  }
  const ext = P('external',
    [{ thrustN: 0, altM: 60000, distanceM: 300, qPa: 10000, heatWm2: 500000 }]);
  console.log(`reentry ext 60km wind=${ext.windGain.toFixed(4)} heat=${ext.heatGain.toFixed(4)}`);
  assert.ok(ext.windGain > 0.015 && ext.heatGain > 0.02,
    'chase entry roar/plasma audible in thin air (q carries rho)');
  const ground = P('ground',
    [{ thrustN: 0, altM: 60000, distanceM: 60000, qPa: 10000, heatWm2: 500000 }]);
  assert.equal(ground.windGain, 0); assert.equal(ground.heatGain, 0);
  assert.equal(P('cabin', [{ thrustN: 0, altM: 200000, distanceM: 30, qPa: 0, heatWm2: 0 }]).heatGain, 0,
    'no heat in orbit');
});

test('events: cabin clunk, ground delayed, vacuum external silent, new peaks', () => {
  const evs = ['liftoff', 'meco', 'sep', 'boostback', 'entryburn', 'landingburn',
    'touchdown', 'dragonsep', 'dragon-escape', 'trunk-sep', 'drogue', 'main',
    'splashdown', 'boom', 'stage2-breakup', 'capsule-breakup'];
  for (const ev of evs) {
    assert.ok(A.EVENT_PEAK[ev] > 0, `${ev} has a peak`);
    const cabin = A.eventParams(ev,
      { listener: 'cabin', sourceAltM: 70000, listenerAltM: 70000, distanceM: 30 });
    const vac = A.eventParams(ev,
      { listener: 'external', sourceAltM: 200000, listenerAltM: 200000, distanceM: 300 });
    assert.ok(cabin.gain > 0.15, `${ev} cabin ${cabin.gain}`);
    assert.equal(vac.gain, 0, `${ev} vacuum external silent`);
    assert.equal(vac.audible, false);
  }
  near(A.eventParams('dragon-escape',
    { listener: 'cabin', sourceAltM: 0, listenerAltM: 0, distanceM: 30 }).gain,
    0.585, 1e-9, 'escape cabin');
  near(A.eventParams('trunk-sep',
    { listener: 'cabin', sourceAltM: 130000, listenerAltM: 130000, distanceM: 30 }).gain,
    0.36, 1e-9, 'trunk sep cabin');
  /* Distant cabin event (booster touchdown 100 km away) is faint. */
  const farTd = A.eventParams('touchdown',
    { listener: 'cabin', sourceAltM: 0, listenerAltM: 200000, distanceM: 100030 });
  assert.ok(farTd.gain < 0.02, `distant touchdown cabin ${farTd.gain}`);
});

test('production wiring: escape/heat/body/separation/events reach audio', () => {
  const app = read('simulation-app.js');
  for (const needle of [
    "snap.phase==='dragon-escape'?(snap.escape?.thrustN||0)",
    'separationM:Math.hypot(snap.altitude-b.altitude',
    'heatWm2:b.thermal?.heatWm2||0',
    'heatWm2:rs.heatWm2||0,cabinRefThrustN:1600',
    "lcThump('trunk-sep',rs.altitude,rs.downrangeM||0)",
    "'deorbit','entry','deorbit-burn-complete'",
    "_ta.body=air?.id||ref?.id||f.to||'earth'",
    '_ta.thrustN=(state.propulsion?.actualThrustN||0)+(lander?.thrustN||0)',
    '_ta.heatWm2=air?.heat||0',
    "lcThump('trunk-sep',_ta.altM,0,0,_ta.body)",
    "if(_ph==='drogue'||_ph==='main')lcThump(_ph,_ta.altM,0,0,_ta.body)",
    "ev.type!=='centre-meco'&&ev.type!=='centre-separation'",
    'slot.listenerAltM=listener.kind',
    'return 30+_sep',
  ]) assert.ok(app.includes(needle), `wiring missing: ${needle}`);
  const audio = read('universe-audio.js');
  assert.ok(audio.includes('heatGain'), 'heat channel in engine');
  assert.ok(!app.includes('deep-local-201'), 'no stamp bump in audio wiring');
});
