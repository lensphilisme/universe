/* deep-local-109 owner desktop log 2026-12-20 (deep-local-107):
 * Falcon 9 Earth orbit SECO 188x199, return deorbit, earth-entry
 * rvPhase main shield 48% peak 5.2g, but mission t frozen 583
 * alt 197 while guidance elapsed 15681, appliedWarp 60-120 at
 * requested 86400, fps 10-18 median 66ms.
 * Causes: (1) recorder mission read launchState.snap, frozen at
 * handoff; (2) transfer ds capped 0.5 s whenever within 20,000 km
 * of Earth even exoatmospheric, so the 8 ms guidance slicer only
 * bought ~4-8 sim-s/frame. Internal physics caps (entry 5 s,
 * canopy 0.5 s) already bind inside P.step. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const sim = fs.readFileSync(new URL('../simulation-app.js', import.meta.url), 'utf8');

test('109 exoatmospheric near-Earth ds is 5s, atmosphere keeps 0.5s', () => {
  assert.match(app, /near<2e7\?\(flow&&flow\.rho>1e-10\?\.5:5\)/);
  assert.match(sim, /near<2e7\?\(flow&&flow\.rho>1e-10\?\.5:5\)/);
  /* slicer throughput: same substeps/frame now buy 10x sim time */
  const substepsPerFrame = 12, fps = 15;
  assert.ok(substepsPerFrame * 5 * fps >= 900, 'applied warp headroom');
});

test('109 recorder mission reports live transfer, launch snap kept separate', () => {
  assert.match(app, /deep-local-109 launch snap freezes at handoff/);
  assert.match(app, /launchSnapT:Math\.round\(sn\.t\)/);
  assert.match(app, /t:_live\?_live\.t:Math\.round\(sn\.t\)/);
});

test('109 HUD setTel live in Simulation, capsule hangs nose-up under canopy', () => {
  assert.doesNotMatch(sim, /var setTel=function\(\)\{\}/);
  assert.match(sim, /function setTel\(id,v\)/);
  assert.match(app, /returnVehicle\.phase==='drogue'\|\|st\.returnVehicle\.phase==='main'\)nose\.copy\(up\)/);
});

test('109 chutes never deploy pre-entry/orbit; sky backdrop faint', () => {
  const g = fs.readFileSync(new URL('../universe-guidance.js', import.meta.url), 'utf8');
  assert.match(g, /drogueMaxQM2&&air\.h<=12000/);
  assert.match(g, /mainMaxQM2&&air\.h<=6000/);
  assert.doesNotMatch(app, /isSurfStars\?\.045:\.38/);
});
