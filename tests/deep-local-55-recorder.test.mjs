/* deep-local-55: recorder derived gaps — dv-by-phase/periapsis
 * attribution from provider snapshots, TEI/capture feasibility only
 * when state carries it, residency/program/context peaks, and tight
 * key-parts extraction (no raw full snapshots). Recorder-only: the
 * provider shape mirrors app.js setProvider (guidance/mission/
 * residency/programs), no app/physics change needed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createFlightRecorder, tailLog, summarizeState, feasibilityFrom } =
  require('../universe-flight-recorder.js');

function harness() {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  let now = 0;
  const rec = createFlightRecorder({
    storage, now: () => now, wallNow: () => 1765570000000 + now,
    setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
  });
  return { rec, advance: (ms) => { now += ms; } };
}

test('dv deltas attributed to phase at interval start; periapsis min per phase', () => {
  const { rec, advance } = harness();
  rec.start('simulation', {});
  let st = { phase: 'launch:departure', guidance: { phase: 'departure', usedDvMps: 100, fuelKg: 2000 },
    mission: { phase: 'orbit', periKm: 172, apoKm: 260 } };
  rec.setProvider(() => st);
  rec.snapshot('manual'); // baseline 100, unattributed
  advance(2000);
  st = { phase: 'launch:departure', guidance: { phase: 'departure', usedDvMps: 900, fuelKg: 1500 },
    mission: { phase: 'orbit', periKm: 88.7, apoKm: 900 } };
  rec.snapshot('manual'); // +800 departure
  advance(2000);
  st = { phase: 'launch:coast', guidance: { phase: 'coast', usedDvMps: 950, fuelKg: 1480 },
    mission: { phase: 'transfer', periKm: 120, apoKm: 380000 } };
  rec.snapshot('manual'); // +50 final departure chunk, phase already flipped
  advance(2000);
  st = { phase: 'launch:capture', guidance: { phase: 'capture', usedDvMps: 1250, fuelKg: 1200 },
    mission: { phase: 'transfer', periKm: 110, apoKm: 5000 } };
  rec.snapshot('manual'); // +300 credited to coast (interval-start phase)
  const attr = rec.current().attribution;
  assert.equal(attr.dvByPhase.departure.dvMps, 850);
  assert.equal(attr.dvByPhase.coast.dvMps, 300);
  assert.equal(attr.dvByPhase.departure.periMinKm, 88.7);
  assert.equal(attr.periMinKm, 88.7);
  assert.equal(attr.periMinPhase, 'departure');
  const log = rec.currentLog();
  assert.match(log, /DV BY PHASE: departure=850m\/s periMin=88\.7km/);
  assert.match(log, /PERIAPSIS MIN: 88\.7 km @ departure/);
});

test('dv reset (relaunch) rebaselines, never negative attribution', () => {
  const { rec, advance } = harness();
  rec.start('simulation', {});
  let used = 3000;
  rec.setProvider(() => ({ phase: 'x', guidance: { phase: 'departure', usedDvMps: used } }));
  rec.snapshot('manual'); advance(2000); used = 3100; rec.snapshot('manual');
  advance(2000); used = 10; rec.snapshot('manual'); // new flight
  advance(2000); used = 60; rec.snapshot('manual');
  const attr = rec.current().attribution;
  assert.equal(attr.resets, 1);
  assert.equal(attr.dvByPhase.departure.dvMps, 150);
});

test('TEI/capture feasibility recorded only when state carries it', () => {
  assert.equal(feasibilityFrom({ guidance: { phase: 'coast', usedDvMps: 10 } }), null,
    'absent state stays absent, never estimated');
  const f = feasibilityFrom({ guidance: { _teiDv: 302, _retIncDeg: 31,
    _retDiag: { availDv: 280, bestPerigeeKm: 171000 }, _retBest: { gammaDeg: -6.5 } } });
  assert.equal(f.teiDvMps, 302);
  assert.equal(f.availDvMps, 280);
  assert.equal(f.marginMps, -22);
  assert.equal(f.feasible, false);
  assert.equal(f.captureIncDeg, 31);
  assert.equal(f.bestPerigeeKm, 171000);

  const { rec, advance } = harness();
  rec.start('simulation', {});
  let st = { phase: 'return', guidance: { phase: 'return-wait', usedDvMps: 3600, teiDvMps: 250, availDvMps: 340, captureDvMps: 640 } };
  rec.setProvider(() => st);
  rec.snapshot('manual');
  assert.equal(rec.current().feasibility.feasible, true);
  assert.equal(rec.current().feasibility.marginMps, 90);
  advance(2000);
  st = { phase: 'return', guidance: { phase: 'return-wait', usedDvMps: 3600, teiDvMps: 380, availDvMps: 340 } };
  rec.snapshot('manual');
  assert.equal(rec.current().feasibility.feasible, false);
  assert.equal(rec.current().feasibility.minMarginMps, -40);
  assert.ok(rec.current().events.some((e) => e.type === 'feasibility'), 'feasibility flip is an event');
  assert.match(rec.currentLog(), /TEI\/CAPTURE: \{.*"feasible":false/);
});

test('residency/program/context peaks with phase and top program source', () => {
  const { rec, advance } = harness();
  rec.start('simulation', {});
  let st = { phase: 'launch:ascent', programs: 180,
    programsBySource: { render: 120, capsule: 40 },
    residency: { residencyTotalMiBEstimate: 900, textureMiBEstimate: 600, textures: 800, geometries: 500, jsHeapMiB: 210 } };
  rec.setProvider(() => st);
  rec.snapshot('manual');
  advance(4000);
  st = { phase: 'launch:handoff', programs: 206,
    programsBySource: { render: 120, capsule: 66 },
    residency: { residencyTotalMiBEstimate: 1148, textureMiBEstimate: 700, textures: 900, geometries: 550, jsHeapMiB: 260 } };
  rec.snapshot('manual');
  advance(4000);
  st = { phase: 'launch:orbit', programs: 190, residency: { residencyTotalMiBEstimate: 1000, textures: 850 } };
  rec.snapshot('manual'); // below peak: peak retained
  rec.event('context', { state: 'lost' }, true);
  rec.event('context', { state: 'restored' }, true);
  const pk = rec.current().peaks;
  assert.equal(pk.totalMiB.v, 1148);
  assert.equal(pk.totalMiB.phase, 'launch:handoff');
  assert.equal(pk.programs.v, 206);
  assert.equal(pk.programs.topSource, 'render:120');
  assert.equal(pk.jsHeapMiB.v, 260);
  assert.equal(pk.contextLost, 1);
  assert.ok(rec.current().events.some((e) => e.type === 'residency-peak'), 'material new peak is an event');
  assert.match(rec.currentLog(), /RESIDENCY PEAK: total=1148MiB@4s launch:handoff .*programs=206.*contextLost=1/);
});

test('snapshot events carry key parts only; full state stays in lastState', () => {
  const { rec } = harness();
  rec.start('simulation', {});
  const big = { phase: 'launch:ascent', blob: 'x'.repeat(5000),
    camera: { mode: 'chase', capsuleDistanceM: 372229, position: [1, 2, 3] },
    guidance: { phase: 'departure', usedDvMps: 500, fuelKg: 1800 },
    mission: { periKm: 150, apoKm: 300 },
    residency: { residencyTotalMiBEstimate: 1000, textures: 10 }, programs: 200 };
  rec.setProvider(() => big);
  rec.snapshot('manual');
  const snap = rec.current().events.filter((e) => e.type === 'snapshot').pop();
  assert.ok(snap, 'snapshot event recorded');
  assert.equal(snap.data.blob, undefined, 'no full snapshot in event stream');
  assert.equal(snap.data.camera.capsuleDistanceM, 372229);
  assert.equal(snap.data.guidance.usedDvMps, 500);
  assert.equal(snap.data.residency.totalMiB, 1000);
  assert.ok(JSON.stringify(snap.data).length < 700, 'tight');
  assert.equal(rec.current().lastState.blob.length, 300, 'full final state retained (sanitize string cap)');
  assert.equal(summarizeState(big).mission.periKm, 150);
});

test('tailLog extraction is tight: summaries + extracted last state, no raw snapshot', () => {
  const log = [
    'UNIVERSE FLIGHT RECORDER — one rolling log, rewritten each session',
    'Mode: simulation', 'Build: deep-local-54', 'Started: 2026-12-19T00:00:00.000Z',
    'Ended cleanly: NO', 'Device: {"userAgent":"iPhone"}',
    'DV BY PHASE: departure=850m/s periMin=88.7km; capture=640m/s',
    'PERIAPSIS MIN: 88.7 km @ departure',
    'TEI/CAPTURE: {"teiDvMps":302,"availDvMps":280,"marginMps":-22,"feasible":false}',
    'RESIDENCY PEAK: total=1148MiB@120s launch:handoff programs=206 contextLost=1',
    '--- events (elapsed | wall | type | data) ---',
    '[1.00s | t] phase {"from":"pad","to":"ascent"}',
    '[2.00s | t] snapshot {"phase":"launch:ascent","camera":{"capsuleDistanceM":372229},"guidance":{"phase":"departure","usedDvMps":500,"fuelKg":1800},"mission":{"periKm":150,"apoKm":300},"residency":{"totalMiB":1000},"programs":200,"blob":"' + 'y'.repeat(3000) + '"}',
    'noise line that must not survive',
    '--- last known state ---', '{"blob":"' + 'z'.repeat(3000) + '"}',
  ].join('\n');
  const tail = tailLog(log);
  assert.match(tail, /DV BY PHASE: departure=850m\/s/);
  assert.match(tail, /TEI\/CAPTURE:/);
  assert.match(tail, /RESIDENCY PEAK: total=1148MiB/);
  assert.match(tail, /LAST STATE: phase=launch:ascent capsuleDistanceM=372229 guidance=departure usedDvMps=500 fuelKg=1800 periKm=150/);
  assert.ok(!tail.includes('yyy'), 'raw snapshot blob discarded');
  assert.ok(!tail.includes('zzz'), 'full last-state JSON discarded');
  assert.ok(!tail.includes('noise line'));
  assert.ok(tail.length < 1600, 'tight: ' + tail.length);
  // Old-format log (no summary lines): peak + fields still extracted.
  const old = tailLog('Build: x\n[2s] snapshot {"camera":{"capsuleDistanceM":372229},"x":"total-residency-1148MiB"}\nnoise');
  assert.match(old, /RESIDENCY PEAK ≈1148 MiB/);
  assert.ok(old.includes('372229') && !old.includes('noise'));
  // Truncated snapshot JSON: key fields regex-extracted, rest dropped.
  const trunc = tailLog('Build: x\n[2s] snapshot {"phase":"launch:coast","camera":{"capsuleDistanceM":12345},"guidance":{"usedDvMps":900');
  assert.match(trunc, /LAST STATE \(truncated snapshot\): phase=launch:coast capsuleDistanceM=12345 usedDvMps=900/);
});
