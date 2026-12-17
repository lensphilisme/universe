import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const app = readFileSync('app.js', 'utf8');

// Owner crash 2026-12-17: TypeError null surfTitle textContent=cfg.name.
// surfaceHudControls (containing surfTitle/surfSub/surfFacts/surfDists/
// surfSights/...) is REMOVED from the DOM in Simulation (batch67), while
// Simulation launch still enters the surface — every write to a node
// inside a removed Observation container must be null-safe.
const REMOVED_DESCENDANTS = [
  'surfTitle','surfSub','surfFacts','surfDists','surfSights','surfGrav',
  'surfToggle','surfDataSource','surfPlaces','surfBar','surfHud',
  'destFrom','destList','destSelected','destOrbitWrap','destOrbitReadout',
  'destGo','destLandMode','destOrbitMode','destFlyMode','destTeleportMode',
  'destLat','destLon','destOrbitRange','destOrbitNum','destClose',
  'surfWhere','orbitWhere','orbitObservable','surfObservable','surfExit',
  'walkBtn','jumpBtn','dSpeedHud','destPicker','surfaceHudControls',
];

test('no unguarded getElementById deref of removed Observation nodes', () => {
  for (const id of REMOVED_DESCENDANTS) {
    const re = new RegExp(`getElementById\\('${id}'\\)(?!\\?)\\.`);
    assert.doesNotMatch(app, re, `${id} dereferenced without null guard`);
  }
});

test('surface chrome, sights and destination footer guard removed HUD', () => {
  assert.match(app, /var _st=document\.getElementById\('surfTitle'\); if\(_st\)_st\.textContent=cfg\.name;/);
  assert.match(app, /var sg=document\.getElementById\('surfSights'\); if\(!sg\)return;/);
  assert.match(app, /if\(!sel\|\|!landBtn\|\|!orbitBtn\|\|!wrap\|\|!go\|\|!read\)return;/);
  assert.match(app, /function syncOrbitInputs\(range,num,state\)\{\s*\n if\(!range\|\|!num\)return;/);
});
