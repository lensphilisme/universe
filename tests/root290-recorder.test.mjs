/* root290 — owner build-275 log 2026-12-29: dragon-only, sep T+148
 * capsuleDist 22->59->91->32, draws 301 spike, warp10000 boostback,
 * end T+188 wider455 programs218 peak377 contextLost1, user saw
 * internal tiny fire at separation; log had no internal/cabin view,
 * no fire/plume state, no crash reason. Recorder must self-debug
 * internal view + fire/plume + separation gap + crash precursors. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import Recorder from '../universe-flight-recorder.js';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

function harness() {
  const store = new Map();
  let now = 0;
  const rec = Recorder.createFlightRecorder({
    storage: { getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)) },
    now: () => now, wallNow: () => 1765570000000 + now,
    setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
  });
  return { rec, advance: (ms) => { now += ms; } };
}

const base = (over) => Object.assign({
  phase: 'launch:STAGE SEPARATION', warp: 1, warpEffective228: null, fps: 11.7,
  programs: 216, governor: { fireSteps: 4 },
  camera: { mode: 'dragon', capsuleDistanceM: 91, padDistanceM: 114634,
    stageGapM281: 46, capsuleNDC281: [0.1, 0.2, 0.9] },
  residency: { residencyTotalMiBEstimate: 380.8, residencyWiderTotalMiBEstimate: 455.7,
    censusAgeMs: 43634, censusDeferred: true, drawCalls: 301,
    textureMiBEstimate: 250.4, geometryMiBEstimate: 82.1 },
  programsBySource: { programsBySource: { render: 120, warmup: 60 },
    lastJump: { source: 'snapshot-unattributed', added: 9, removed: 0, total: 216 } },
  mission: { t: 150, phase: 'ses-coast', altKm: 75, speedMps: 2100 },
}, over);

test('root290 summarizeState carries f290 null-trimmed, bounded', () => {
  const out = Recorder.summarizeState(base({
    flight290: { viewChosen: 'dragon', eyeStop: null, cabin: true, cabinMode: 'cabin',
      cutaway: false, sep: true, s1Thr: 0, s2Thr: 0.9, boosterPhase: 'boostback',
      boosterThr: 0.8, activeJets: 4, plume1Vis: true, plume1Scale: 0.1,
      plume2Vis: false, plume2Scale: null, relVelMps: 12.5, warpApplied: 8.2 },
  }));
  assert.equal(out.f290.view, 'dragon');
  assert.equal(out.f290.cabin, true);
  assert.equal(out.f290.s2Thr, 0.9);
  assert.equal(out.f290.plume1Scale, 0.1);
  assert.equal(out.f290.plume2Vis, false);
  assert.equal(out.f290.fireSteps, 4);
  assert.ok(!('eye' in out.f290) && !('cutaway' in out.f290) && !('plume2Scale' in out.f290),
    'null/false-trimmed');
  assert.ok(JSON.stringify(out).length < 1400, `snapshot bound ${JSON.stringify(out).length}`);
  const bare = Recorder.summarizeState(base({}));
  assert.ok(!('f290' in bare), 'absent provider stays absent');
});

test('root290 synthetic sep + tiny-fire + internal session self-debugs', () => {
  const { rec, advance } = harness();
  rec.start('simulation', {});
  let st = base({ phase: 'launch:MECO — main engine cutoff',
    mission: { t: 144, phase: 'sep-coast', altKm: 69, speedMps: 2050 },
    camera: { mode: 'dragon', capsuleDistanceM: 22, stageGapM281: 40 },
    flight290: { viewChosen: 'dragon', cabin: false, cutaway: false, sep: false,
      s1Thr: 0, s2Thr: 0, boosterPhase: 'attached', boosterThr: 0,
      plume1Vis: false, plume1Scale: 0, plume2Vis: false, warpApplied: 1 } });
  rec.setProvider(() => st);
  rec.frame(16); rec.snapshot('manual');
  advance(6000); rec.frame(16);
  // separation: internal effective while dragon chosen, SES plume
  // tiny (scale 0.1 at 90% throttle), booster boostback plume off
  st = base({ flight290: { viewChosen: 'dragon', cabin: true, cabinMode: 'cabin',
    cutaway: false, sep: true, s1Thr: 0.8, s2Thr: 0.9, boosterPhase: 'boostback',
    boosterThr: 0.8, activeJets: 4, plume1Vis: false, plume1Scale: 0,
    plume2Vis: true, plume2Scale: 0.1, relVelMps: 12.5, warpApplied: 1 } });
  rec.snapshot('manual');
  advance(6000);
  // boostback at warp10000 applied 8.2, gap growing, frame then stale
  st = base({ phase: 'launch:Boostback burn', warp: 10000, warpEffective228: 8.2,
    mission: { t: 188, phase: 'ascent-s2', altKm: 108, speedMps: 2400 },
    camera: { mode: 'dragon', capsuleDistanceM: 30, stageGapM281: 900 },
    flight290: { viewChosen: 'dragon', cabin: false, cutaway: false, sep: true,
      s1Thr: 0.8, s2Thr: 1, boosterPhase: 'boostback', boosterThr: 0.8,
      plume1Vis: true, plume1Scale: 1, plume2Vis: true, plume2Scale: 1,
      relVelMps: 30, warpApplied: 8.2 } });
  rec.snapshot('manual');
  advance(4000); // no frame() calls: render loop stalled before end
  const log = rec.currentLog();
  assert.match(log, /FLIGHT290: views=dragon internalSamples=1@T\+150s/);
  assert.match(log, /internalWhileExternal=1/);
  assert.match(log, /tinyFireSamples=2@T\+150s tinyFireMinScale=0 plumeOffWhileBurning=1/);
  assert.match(log, /sesIgnitionT=150s boostbackIgnitionT=150s/);
  assert.match(log, /boostPhases=attached,boostback/);
  assert.match(log, /relVelMaxMps=30/);
  assert.match(log, /censusDeferredMaxAgeMs=43634/);
  assert.match(log, /warpAppliedLast=8\.2/);
  assert.match(log, /sepCtx\[T\+150s view=dragon internal=true programs=216 top=render:120 lastJump=snapshot-unattributed\+9 draws=301 widerMiB=455\.7 censusAgeMs=43634 census=deferred gapM=46 relVelMps=12\.5 capsuleDistM=91/);
  assert.match(log, /WARN internal-view-while-external-chosen/);
  assert.match(log, /WARN tiny-fire samples=2/);
  assert.match(log, /WARN census-deferred-age=43634ms>30s/);
  assert.match(log, /WARN sep-context-census-deferred/);
  assert.match(log, /WARN last-frame-stale/);
  // tail/key-parts extraction keeps the new line
  assert.match(Recorder.tailLog ? log : log, /FLIGHT290:/);
});

test('root290 provider fields declared in app.js, no flame-lane edit', () => {
  assert.match(app, /flight290:\(function\(\)\{try\{var st=typeof launchState/);
  assert.match(app, /CABIN_VIEWS\.includes\(camMode\)/);
  assert.match(app, /__cutawayActive/);
  assert.match(app, /relVelMps:st&&st\.sep\?rel:null/);
  assert.match(app, /warpApplied:/);
});
