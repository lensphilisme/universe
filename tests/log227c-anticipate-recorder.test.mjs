import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const R = require('../universe-flight-recorder.js');

/* log227c lane C. Owner logs replayed:
 * F9 context lost T+45, programs 273, fps 16-23, census stale/zero,
 * warmup 20/69, anticipation critical, wantedCold 858.
 * File log Earth entry peak 330.7 MiB, programs 290, fps 9.3->0.7,
 * program burst 7->213 at pad, contextLost 0. */

const padBurst = {
  mobile: true, constrained: true, phase: 'pad', launchT: -90,
  programs: 170, programsDelta: 60, fps: 18,
  warmup: { complete: false, compiled: 20, total: 69 },
  restore: { wantedCold: 858 },
  residency: { censusPartial: true, censusAgeMs: null, residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 },
};

test('pad program burst + warmup forecast fires critical BEFORE liftoff', () => {
  const a = A.assess(padBurst);
  assert.equal(a.level, 'critical', a.reasons.join(','));
  assert.ok(a.reasons.some(r => r.startsWith('program-burst-+60')), a.reasons.join(','));
  assert.ok(a.reasons.some(r => r.startsWith('program-forecast-219')), a.reasons.join(','));
  assert.equal(a.predictedPrograms, 219);
  assert.deepEqual(a.warnings, ['census-partial']);
  const adm = A.admission(padBurst);
  assert.equal(adm.tileAdmission, 1);
  assert.equal(adm.scanIntervalMs, 1000);
  assert.equal(adm.holdPlanetIdle, true);
  assert.equal(adm.deferReveals, true);
  assert.equal(adm.deferNewCompiles, true);
  assert.equal(adm.noNewPrograms, true);
  assert.equal(adm.censusValidity, 'partial');
  assert.equal(adm.censusUsable, false);
});

test('watchdog tracks program delta + fps drop from its own samples', () => {
  const events = [];
  const w = A.createWatchdog({ record: (k, d) => events.push(d) });
  const base = { mobile: true, constrained: true, phase: 'pad',
    warmup: { complete: false, compiled: 20, total: 69 },
    residency: { censusPartial: true, residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 } };
  w.sample({ ...base, programs: 7, fps: 23, launchT: -120 });
  const burst = w.sample({ ...base, programs: 120, fps: 18, launchT: -90 });
  assert.ok(burst.reasons.some(r => r === 'program-burst-+113'), burst.reasons.join(','));
  assert.equal(burst.admission.deferNewCompiles, true);
  assert.equal(burst.admission.tileAdmission, 1);
  const pad = w.sample({ ...base, programs: 213, fps: 9.3, launchT: -30 });
  assert.equal(pad.level, 'critical');
  // one better sample does not reopen deferral while level held
  const better = w.sample({ ...base, programs: 213, fps: 25, launchT: -20, warmup: { complete: true } });
  assert.equal(better.level, 'critical');
  assert.equal(better.admission.deferHeavy, true);
  assert.ok(events.at(-1).censusValidity === 'partial');
  // program drop (context restore) rebaselines, no negative burst
  const w2 = A.createWatchdog({});
  w2.sample({ mobile: true, phase: 'pad', programs: 290, fps: 20 });
  const restored = w2.sample({ mobile: true, phase: 'pad', programs: 40, fps: 20 });
  assert.ok(!restored.reasons.some(r => r.startsWith('program-burst')), restored.reasons.join(','));
});

test('fps collapse at watch score still defers via consumed admission fields', () => {
  const s = { mobile: true, constrained: true, phase: 'pad', programs: 80, fps: 0.7,
    warmup: { complete: true },
    residency: { residencyTotalMiBEstimate: 300, censusAgeMs: 1000 } };
  const adm = A.admission(s);
  assert.equal(adm.fpsCollapse, true);
  assert.equal(adm.tileAdmission, 1, 'severe collapse shrinks tile admission');
  assert.equal(adm.scanIntervalMs, 1000);
  assert.equal(adm.holdPlanetIdle, true);
  assert.equal(adm.deferReveals, true);
  const drop = A.assess({ mobile: true, phase: 'pad', programs: 80, fps: 9, fpsPrev: 23, warmup: { complete: true } });
  assert.ok(drop.reasons.some(r => r === 'fps-drop-23->9'), drop.reasons.join(','));
  // calm route unchanged
  const calm = A.admission({ mobile: true, phase: 'pad', programs: 80, fps: 30,
    warmup: { complete: true }, residency: { residencyTotalMiBEstimate: 300, censusAgeMs: 1000 } });
  assert.equal(calm.tileAdmission, 12);
  assert.equal(calm.scanIntervalMs, 60);
  assert.equal(calm.deferHeavy, false);
  assert.equal(calm.censusValidity, 'fresh');
});

test('census validity explicit: missing-zero / stale / partial / unaged / fresh', () => {
  const v = (residency, extra = {}) => A.signals({ mobile: true, residency, ...extra }).censusValidity;
  assert.equal(v({ residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 }), 'missing-zero');
  assert.equal(v({ residencyTotalMiBEstimate: 0, textureMiBEstimate: 0, censusAgeMs: null }), 'missing-zero');
  assert.equal(v({ residencyTotalMiBEstimate: 330.7, censusAgeMs: 60000 }), 'stale');
  assert.equal(v({ censusPartial: true, residencyTotalMiBEstimate: 330.7, censusAgeMs: 1000 }), 'partial');
  assert.equal(v({ censusDeferred: true, residencyTotalMiBEstimate: 330.7 }), 'deferred');
  assert.equal(v({ textureMiBEstimate: 458.3 }), 'unaged');
  assert.equal(v({ residencyTotalMiBEstimate: 330.7, censusAgeMs: 5000, censusSeq194: 9 }), 'fresh');
  // missing-zero scores nothing (anti-latch) but warns, never calm-residency
  const a = A.assess({ mobile: true, phase: 'pad', programs: 7, fps: 30,
    warmup: { complete: true }, residency: { residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 } });
  assert.equal(a.level, 'calm');
  assert.deepEqual(a.warnings, ['census-missing-zero']);
  assert.equal(a.censusUsable, false);
  // unaged flat texture still scores (partial call-site states)
  const flat = A.assess({ mobile: true, phase: 'pad', fps: 30, textureMiB: 458.3, warmup: { complete: true } });
  assert.ok(flat.reasons.some(r => r.startsWith('texture-residency-458')), flat.reasons.join(','));
});

test('heavy compile no longer starts at fps 16-19 / programs >=240 under pressure', () => {
  const s = { mobile: true, constrained: true, phase: 'pad', launchT: -90, fps: 18,
    programs: 200, warmup: { complete: true }, queue: { running: 0 },
    restore: { wantedCold: 200 } };
  assert.equal(A.assess(s).level, 'pressure', A.assess(s).reasons.join(','));
  assert.equal(A.heavyLoadDecision(s, 'compile').allow, false);
  assert.equal(A.idleWindow({ ...s, programsDelta: 60 }).idle, false);
  assert.ok(A.idleWindow({ ...s, programsDelta: 60 }).blockers.includes('program-burst'));
});

test('preflight names program/fps/census checks before ignition', () => {
  const pf = A.preflight({ mobile: true, phase: 'pad', programs: 273, fps: 18,
    warmup: { complete: false, compiled: 20, total: 69 },
    residency: { censusPartial: true } }, 'ignition');
  assert.equal(pf.ready, false);
  assert.equal(pf.censusValidity, 'partial');
  assert.equal(pf.predictedPrograms, 322);
  const byName = Object.fromEntries(pf.checks.map(c => [c.name, c]));
  assert.equal(byName['programs-below-severe'].ok, false);
  assert.equal(byName['census-usable'].action, 'census-partial-residency-unknown');
});

test('texture admission + destination budget honor published deferral', () => {
  assert.equal(A.heavyAdmissionDecision({ mobile: true, priority: 10 }).admit, true);
  globalThis.__anticipateAdmission = { deferHeavy: true, fpsCollapse: true };
  globalThis.__anticipateLevel = 'critical';
  try {
    assert.equal(A.heavyAdmissionDecision({ mobile: true, priority: 10 }).reason, 'fps-collapse-defer');
    assert.equal(A.heavyAdmissionDecision({ mobile: true, priority: 1 }).admit, false);
    assert.equal(A.heavyAdmissionDecision({ mobile: true, priority: 0 }).admit, true, 'essential exempt');
    const b = A.destinationActivationBudget({ mobile: true, prebuilt: true });
    assert.equal(b.maxNewProgramsPerFrame, 1);
    assert.equal(b.detailFrame, 3);
  } finally {
    delete globalThis.__anticipateAdmission;
    delete globalThis.__anticipateLevel;
  }
  assert.equal(A.destinationActivationBudget({ mobile: true, prebuilt: true }).maxNewProgramsPerFrame, 2);
});

test('recorder extracts peak/fpsMin/burst/context/census truthfully', () => {
  let t = 0;
  const rec = R.createFlightRecorder({ now: () => t, wallNow: () => 1700000000000 + t,
    setTimeout: null, setInterval: null });
  rec.start('simulation', {});
  const states = [
    { phase: 'pad', launchT: -90, programs: 7, fps: 23,
      warmup: { complete: false, compiled: 20, total: 69 }, restore: { wantedCold: 858 },
      anticipation: { level: 'watch', score: 1, reasons: ['warmup-incomplete'], warnings: ['census-partial'], censusValidity: 'partial', predictedPrograms: 56 },
      residency: { censusPartial: true, censusAgeMs: null, residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 } },
    { phase: 'liftoff-ascent', launchT: 45, programs: 273, fps: 18,
      warmup: { complete: false, compiled: 20, total: 69 }, restore: { wantedCold: 858 },
      anticipation: { level: 'critical', score: 8, reasons: ['programs-273', 'wantedCold-858'], warnings: ['census-partial'] },
      residency: { censusPartial: true, censusAgeMs: null, residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 } },
    { phase: 'Earth entry', programs: 290, fps: 0.7,
      residency: { residencyTotalMiBEstimate: 330.7, residencyWiderTotalMiBEstimate: 410.2,
        textureMiBEstimate: 200, censusAgeMs: 5000, censusSeq194: 9 } },
  ];
  let i = 0;
  rec.setProvider(() => states[Math.min(i++, states.length - 1)]);
  t = 1000; rec.snapshot('manual');
  t = 46000; rec.snapshot('manual');
  rec.event('context', { state: 'lost' }, true);
  t = 90000; rec.snapshot('manual');
  const log = rec.currentLog();
  assert.match(log, /RESIDENCY PEAK: total=330\.7MiB@90s Earth entry wider=410\.2MiB/);
  assert.match(log, /programs=290@90s/);
  assert.match(log, /programBurst=7->273\(\+266\)@46s liftoff-ascent/);
  assert.match(log, /fpsMin=0\.7@90s Earth entry/);
  assert.match(log, /contextLost=1/);
  assert.match(log, /CENSUS: validity=fresh ageMs=5000 seq=9 .* partial=2 .* missingZero=0/);
  assert.ok(!/total=0MiB/.test(log), 'zero placeholder never printed as measured peak');
  const tail = R.tailLog(log);
  assert.match(tail, /RESIDENCY PEAK:/);
  assert.match(tail, /CENSUS: validity=fresh/);
  assert.match(tail, /LAST STATE: phase=Earth entry programs=290 fps=0\.7/);
  // snapshot summary carries warmup/wantedCold/anticipation reasons
  const sm = R.summarizeState(states[1]);
  assert.deepEqual(sm.warmup, { complete: false, compiled: 20, total: 69 });
  assert.equal(sm.wantedCold, 858);
  assert.equal(sm.anticipation.level, 'critical');
  assert.deepEqual(sm.anticipation.reasons, ['programs-273', 'wantedCold-858']);
  assert.equal(sm.residency.censusValidity, 'partial');
  assert.equal(R.censusValidityFrom({ residencyTotalMiBEstimate: 0, textureMiBEstimate: 0 }), 'missing-zero');
});

test('sanitize keeps anticipation/warmup/programs beyond the 40-key cap', () => {
  const state = {};
  for (let k = 0; k < 45; k++) state['filler' + k] = k;
  state.anticipation = { level: 'critical', reasons: ['programs-273'] };
  state.warmup = { complete: false, compiled: 20, total: 69 };
  state.programs = 273;
  state.fps = 18;
  const out = R.sanitize(state);
  assert.equal(out.anticipation.level, 'critical');
  assert.equal(out.warmup.compiled, 20);
  assert.equal(out.programs, 273);
  assert.equal(out.fps, 18);
});
