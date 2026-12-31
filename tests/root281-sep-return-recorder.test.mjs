/* root281 — owner build-275 iPhone log 2026-12-29: F9 Earth dragon
 * view, stage separation T+150, capsuleDistance 37->100->37 m
 * (disappear/reappear), session ended unexpectedly T+158, no return.
 * Fixes: separation camera chosen-view exact (sep229 test), contact
 * check before slicer/painted breaks + start-below projection
 * (root279 buried 161 m), recorder whole-flight self-debug. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import Recorder from '../universe-flight-recorder.js';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root281 contact check runs before slicer/painted-event breaks', () => {
  const contact = app.indexOf('const previousElapsed=state.elapsed-ds');
  const slicer = app.indexOf('slicer.shouldYield(n)');
  const painted = app.indexOf("state.capsuleAttitude261?.errorRad>0.05))break");
  assert.ok(contact > 0 && slicer > contact,
    `contact@${contact} must precede slicer break@${slicer} (yield skipped contact, capsule sank below datum)`);
  assert.ok(painted > contact, 'painted-event break after contact');
  assert.match(app, /root281 start-below-datum recovery/);
  assert.match(app, /c\.radiusM\/_r281/);
});

test('root281 recorder summarizes separation camera + capsule frame + stage gap', () => {
  const out = Recorder.summarizeState({
    phase: 'launch:STAGE SEPARATION', warp: 1,
    camera: { mode: 'dragon', capsuleDistanceM: 100, padDistanceM: 104202, viewDistM: 17,
      sep281: { blendKind: 'stage', mult: 5.88, effDistM: 100, chosenDistM: 17, lagM: 0, residM: 0, otherRadius: 34 },
      capsuleNDC281: [0.1, -0.2, 0.9], stageGapM281: 46 },
    mission: { t: 152, phase: 'ses-coast', altKm: 77, speedMps: 2100, sep281: true,
      escape282: { aborted: true, phase: 'dragon-escape', mode: 'burn', power: 1, fuelKg: 2000, elapsedS: 3.2, thrustN: 568000 },
      events281: [{ type: 'meco', t: 146 }, { type: 'stagesep', t: 150 }] },
    programsBySource: { programsBySource: { render: 180, warmup: 62, 'snapshot-unattributed': 73 },
      lastJump: { source: 'snapshot-unattributed', added: 74, removed: 0, total: 315 } },
    residency: {}, programs: 211, fps: 19.3 });
  assert.equal(out.camera.sep281.effDistM, 100);
  assert.equal(out.camera.sep281.chosenDistM, 17);
  assert.deepEqual(out.camera.capsuleNDC281, [0.1, -0.2, 0.9]);
  assert.equal(out.camera.stageGapM281, 46);
  assert.equal(out.mission.speedMps, 2100);
  assert.equal(out.mission.events281[1].type, 'stagesep');
  assert.equal(out.mission.escape282.phase, 'dragon-escape');
  assert.equal(out.programsTop282[0][0], 'render');
  assert.equal(out.programsLastJump282.total, 315);
});

test('root281 recorder self-debug names pulse, buried contact, ended mid-flight', () => {
  const session = { mode: 'simulation', cleanExit: false, startedWall: 0, events: [], peaks: {},
    lastState: { elapsedMs: 345000, phase: 'launch:STAGE SEPARATION',
      mission: { t: 158, phase: 'ascent-s2', altKm: 83, speedMps: 2200 } },
    selfDebug: null };
  // Drive update path through formatLog derivation: build selfDebug via
  // two snapshot states is internal; instead assert lines from a
  // hand-seeded selfDebug matching updateSelfDebug output shape.
  session.selfDebug = {
    phases: {}, phaseOrder: {}, separations: [{ name: 'state:launch:STAGE SEPARATION', atMs: 337300, missionT: 150 }],
    sepSeen: {}, contact: { atMs: 600000, missionT: 6199, altKm: 0, altM: 0, rvPhase: 'main',
      guidancePhase: 'splashdown', statePhase: 'launch:splashdown', contactSpeedMps: 2.8,
      surfaceContact: true, waterContact: true, floating: true, contactAgeS: 0, failure: null,
      peakG: 3.5, shieldPct: 66, trunk: true, drogueReq: true, mainReq: true, chuteFailure: null,
      buriedM: 160.9, datumAltitudeM: -160.9, contactLat: 26.952, contactLon: -89.522, surfaceClass: 'water' },
    preContact: null, lastRet: { rvPhase: 'main', floating: true },
    missionSeen: true,
    stall: { frames: 0, count250: 0, count1000: 0, total250Ms: 0, maxMs: null, maxAtMs: null, maxPhase: null, byPhase: {}, clockGapCount: 0, clockGapMaxMs: null },
    resume: { hiddenCount: 0, hiddenAtMs: null, lastHiddenMs: null, maxHiddenMs: null, totalHiddenMs: 0,
      contextLostAtMs: null, contextRestores: 0, lastContextRestoreMs: null, maxContextRestoreMs: null,
      lastResumeAtMs: null, lastResumeReason: null, pendingFirstFrameAtMs: null,
      firstFrameAfterResumeMs: null, firstFrameGapMs: null, maxFirstFrameAfterResumeMs: null },
    warp: { samples: 0, mismatchSamples: 0, maxRatio: null, lastRequested: 1, lastEffective: null, lastAppliedWarp: null, firstMismatchAtMs: null },
    jumps: { fuelUpCount: 0, fuelUpMaxKg: null, fuelDropCount: 0, fuelDropMaxKg: null, dvJumpCount: 0,
      dvJumpMaxMps: null, dvResetCount: 0, periJumpCount: 0, periJumpMaxKm: null, missionBackCount: 0, lastJump: null },
    stuck: { worstMs: null, worstPhase: null, worstMissionDeltaS: null },
    flight281: { lastMissionT: 158, lastPhase: 'ascent-s2', lastSpeedMps: 2200, lastAltKm: 83,
      camPulseMaxRatio: 5.88, camPulseAtMs: 339350, camPulseMissionT: 152, camPulseKind: 'stage',
      capsuleOffFrame: 0, capsuleMaxNdc: 0.4, stageGapMaxM: 46 },
    prevSample: null, curPhase: null, curPhaseSinceMs: null, curPhaseMissionT: null, paused: false };
  const lines = Recorder.selfDebugLines(session).join('\n');
  assert.match(lines, /FLIGHT281: lastT=158s phase=ascent-s2/);
  assert.match(lines, /camPulseMaxRatio=5\.88@T\+152s/);
  assert.match(lines, /separation-camera-pulse eff\/chosen=5\.88x/);
  assert.match(lines, /contact-buried buriedM=160\.9/);
});

test('root281 descent geo round-trips (patch anchor guard)', async () => {
  globalThis.UniverseRealism = { BODIES: { earth: { radiusKm: 6371 } }, sampleGlobalDem: () => 0 };
  await import('../universe-descent-visual.js');
  const V = globalThis.UniverseDescentVisual;
  for (const [la, lo] of [[26.952, -89.522], [0, 0], [-10, 20], [51.5, 0.12]]) {
    const g = V.geo(V.dir(la, lo));
    assert.ok(Math.abs(g.lat - la) < 1e-9 && Math.abs(g.lon - lo) < 1e-9,
      `${la},${lo} -> ${g.lat},${g.lon}`);
  }
});
