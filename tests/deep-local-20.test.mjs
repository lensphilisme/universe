import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
const require2 = createRequire(import.meta.url);
const A = require2('../universe-anticipate.js');

// Owner deep-local-17 departure log: plane 1.0, apo 268/140000,
// dv 29, warp 10000->86400, residency 942 MiB, programs 175->206,
// fps 9.3 critical, warmup incomplete, ended unclean.
const ownerState = {
  constrained: true, mobile: true, totalMiB: 942, programs: 206,
  fps: 9.3, warp: 86400, phase: 'departure', airborne: true,
  handedOff: true, warmup: { compiled: 10, total: 15 },
  tilesResident: 70, tilesCap: 112,
};

test('owner departure state scores critical before the kill', () => {
  const a = A.assess(ownerState);
  assert.equal(a.level, 'critical', a.reasons.join(','));
  assert.ok(a.actions.includes('no-new-programs'));
  assert.ok(a.reasons.some(r => r.startsWith('total-residency-942')));
  assert.ok(a.reasons.some(r => r.startsWith('program-growth-206')));
});

test('day-per-second warp admission is minimum, no quality cut', () => {
  const adm = A.admission(ownerState);
  assert.equal(adm.tileAdmission, 1);
  assert.equal(adm.scanIntervalMs, 1000);
  assert.equal(adm.noNewPrograms, true);
  assert.equal(adm.holdPlanetIdle, true);
  // calm low warp unchanged
  const calm = A.admission({ constrained: true, warp: 1, programs: 80, totalMiB: 400, fps: 60, warmup: { compiled: 15, total: 15 } });
  assert.equal(calm.tileAdmission, 12);
  assert.equal(calm.noNewPrograms, false);
});

test('critical reveal cap is one, warmup pumps in calm departure', () => {
  const lod = readFileSync('universe-scene-lod.js', 'utf8');
  assert.match(lod, /__anticipateLevel === 'critical'\) \{\n(?:.*\n)*?\s*revealCap = Math\.min\(revealCap, 1\);/);
  const app = readFileSync('app.js', 'utf8');
  assert.match(app, /launchState\.handedOff&&S\.clock\.speed<=10000/);
});
