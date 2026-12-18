import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const sim=readFileSync(new URL('../simulation.html',import.meta.url),'utf8');
const obs=readFileSync(new URL('../observation.html',import.meta.url),'utf8');
test('one space: clock never pauses for handoff staging, no sep wait',()=>{
  assert.match(app,/deep-local-25: staging froze clock/);
  assert.doesNotMatch(app,/handoffStaging\)\?0:/);
  assert.match(app,/no 12s separation wait/);
  assert.match(app,/drain-evictions',maxWaitMs:1500/);
  assert.match(app,/capsule-ready',maxWaitMs:1500/);
});
test('Change destination panel is Observation only, absent in Simulation',()=>{
  assert.doesNotMatch(sim,/destPicker|orbitWhere|surfWhere|Where to go/);
  assert.match(obs,/destPicker/);
  assert.match(app,/Change destination is Observation chrome/);
});
