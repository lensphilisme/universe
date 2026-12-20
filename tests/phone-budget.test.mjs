import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('phone budget: constrained Merlin internals hidden at pad, bottom view gated not exempt',()=>{
  const s=read('universe-scene-lod.js');
  // View-cycle budget (2026-12-14): bottom view lowers the bay gate
  // to 90/110 instead of exempting every internal (8.41M-tri spike).
  assert.match(s,/view === 'bottom' \? \(rec\.hidden \? 110 : 90\) : \(rec\.hidden \? 170 : 140\)/);
  assert.match(s,/detailScale = constrained \? 6 : 1/);
  assert.match(s,/constrained \? 0\.35 : 1/);
  assert.match(s,/constrained&&r\.kind==='detail'/);
});
test('phone budget: texture tiers capped constrained, LUNX colour exempt path intact',()=>{
  const s=read('lunx-assets.js');
  assert.match(s,/capSceneTextures\(part\.scene,512\)/);
  assert.match(s,/scale=512\/Math\.max\(data\.width,data\.height\)/);
  assert.match(s,/colorHashes\.has/);
});
test('phone budget: governor weak on mobile without deviceMemory, effect steps capped',()=>{
  const s=read('universe-runtime.js');
  assert.match(s,/mobile&&nav\.deviceMemory===undefined/);
  assert.match(s,/fireSteps:Math\.min\(effects\.fireSteps,8\)/);
  assert.match(s,/nozzleSteps:Math\.min\(effects\.nozzleSteps,5\)/);
  assert.match(s,/smokeSteps:Math\.min\(effects\.smokeSteps,12\)/);
});
test('phone budget: warmup dedups by program, no 24 cap, backside variant, complete flag',()=>{
  const s=read('universe-runtime-flight.js'); /* deep-local-82 sim augment */
  assert.match(s,/programKey/);
  assert.doesNotMatch(s,/queue\.length>=24/);
  assert.match(s,/clone\.material\.side=2/);
  assert.match(s,/metrics\.complete=!queue\.length/);
});
test('phone budget: churn freeze fires with demanded map, fluid pad-idle allocation',()=>{
  assert.match(read('lunx-model.js'),/const frozen=missionT!==null/);
  assert.match(read('lunx-model.js'),/if\(!frozen\)coldManager\.update/);
  assert.match(read('lunx-launch.js'),/if\(!st\|\|st\.t>=-15\)/);
  assert.match(read('lunx-launch.js'),/Math\.min\(Number\(ui\.extent\.value\),180\)/);
});
test('phone budget: recorder carries warmup, programs, governor, fluid',()=>{
  const s=read('app.js');
  assert.match(s,/warmup:L&&L\.effectWarmup/);
  assert.match(s,/programs:renderer\.info/);
  assert.match(s,/governor:window\.UniverseRuntime/);
  assert.match(s,/fluid:L&&L\.fx/);
});
