import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import Preview from '../universe-return-preview.js';
import '../universe-dragon-return.js';

const D = globalThis.UniverseDragonReturn;
const r = D.R + 200000;
const circular = { position: [r, 0, 0], velocity: [0, Math.sqrt(D.MU / r), 0] };

test('nominal preview predicts a survivable sea-level contact', () => {
  const pred = Preview.predictReturn(D, circular, {});
  assert.equal(pred.outcome, 'sea-level-contact');
  assert.equal(pred.failure, null);
  assert.ok(pred.peakHeatKwM2 > 100, `peak heat ${pred.peakHeatKwM2}`);
  assert.ok(pred.heatLoadMJm2 > 50, `dose ${pred.heatLoadMJm2}`);
  // Nominal from 200 km circular ends with ~32% shield — the solver's
  // own answer, not a threshold we invented.
  assert.ok(pred.shieldRemaining > 0 && pred.shieldRemaining < 1, `shield ${pred.shieldRemaining}`);
  assert.ok(pred.durationS > 1000 && pred.durationS < 10000, `duration ${pred.durationS}`);
  assert.equal(pred.suborbital, false);
  const text = Preview.formatPreview(pred, 'from current orbit');
  assert.match(text, /sea-level contact/);
  assert.doesNotMatch(text, /⚠/);
});

test('fragile-shield preview predicts thermal breakup before the flight', () => {
  const pred = Preview.predictReturn(D, circular, { condition: 'fragile' });
  assert.equal(pred.failure, 'thermal-breakup');
  assert.equal(pred.outcome, 'breakup'); // solver phase at breakup
  assert.equal(pred.shieldRemaining, 0);
  const text = Preview.formatPreview(pred, 'from current orbit');
  assert.match(text, /⚠ Predicted thermal-breakup/);
  assert.match(text, /peak heat/);
});

test('sub-orbital preview plays out instead of throwing', () => {
  const low = { position: [D.R + 50000, 0, 0], velocity: [0, 3000, 0] };
  const pred = Preview.predictReturn(D, low, {});
  assert.equal(pred.suborbital, true);
  assert.ok(['sea-level-contact', 'impact'].includes(pred.outcome), pred.outcome);
  assert.match(Preview.formatPreview(pred, 'from current orbit'), /sub-orbital/);
});

test('preview matches the live solver run for the same inputs', () => {
  // Same inputs through the live API must give the same outcome: the
  // preview is the solver, not a second model.
  const pred = Preview.predictReturn(D, circular, { profile: 'steep' });
  const m = D.create(circular, { profile: 'steep' });
  let s = m.snapshot();
  for (let i = 0; i < 40000 && !m.done; i++) s = m.step(0.5);
  assert.equal(pred.outcome, s.phase);
  assert.equal(pred.failure, s.failure);
  assert.ok(Math.abs(pred.peakHeatKwM2 - s.peakHeatWm2 / 1000) < 1);
  assert.ok(Math.abs(pred.heatLoadMJm2 - s.heatLoadJm2 / 1e6) < 1);
});

test('return-start assessment warns and allows, never blocks a flyable state', () => {
  // Nominal end-of-mission snapshot from a real Falcon flight.
  const mission = Falcon.createMission();
  let snap = mission.snapshot();
  for (let n = 0; n < 20000 && !mission.done; n++) snap = mission.step(0.1);
  assert.ok(snap.orbit.periapsisAltitude > 140000, 'fixture orbit is stable');
  assert.deepEqual(Preview.assessReturnStart(snap, true, true),
    { canStart: true, warnings: [] });
  // Missing V60 model: warning only, still starts.
  const noModel = Preview.assessReturnStart(snap, false, true);
  assert.equal(noModel.canStart, true);
  assert.equal(noModel.warnings.length, 1);
  assert.match(noModel.warnings[0], /V60 model/);
  // Sub-orbital orbit: warning only, still starts (the solver decides).
  const sub = { ...snap, orbit: { ...snap.orbit, periapsisAltitude: 50000 } };
  const subGate = Preview.assessReturnStart(sub, true, true);
  assert.equal(subGate.canStart, true);
  assert.equal(subGate.warnings.length, 1);
  assert.match(subGate.warnings[0], /sub-orbital/);
  // No state at all: cannot start — there is nothing to fly from.
  assert.equal(Preview.assessReturnStart(null, true, true).canStart, false);
  assert.equal(Preview.assessReturnStart({}, true, true).canStart, false);
  // Falcon still flying: sequencing, not a refusal of the physics.
  assert.equal(Preview.assessReturnStart(snap, true, false).canStart, false);
});
