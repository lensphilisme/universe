import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-59 one-scene step 4 built surf/dest slots under one
 * scene. deep-local-157 deleted the slots: one root, one
 * background/fog/environment, values driven by altitude. */
test('deep-local-59 slots deleted, one scene state (157)',()=>{
 const app=read('app.js');
 for(const dead of ['UniverseOneScene','surfRoot','destRoot',"activate('surf')","activate('dest')"])
  assert.ok(!app.includes(dead),'deleted '+dead);
 assert.ok(app.includes('worldScene.add(worldRoot)'),'one root scene-level');
 assert.ok(app.includes('function driveSceneState(o)'),'continuous drive');
 assert.ok(app.includes("selectWorldKind('surface')")&&app.includes("selectWorldKind('destination')"));
 assert.ok(!/worldRoot\.visible\s*=/.test(app),'root never toggled');
});
test('deep-local-59 one scene wiring + census + stamp',()=>{
 const app=read('app.js');
 assert.ok(app.includes('isSimulationEntry()?null:new THREE.Scene()'),
  'catalogue scene never constructed in Simulation');
 assert.ok(app.includes('oneScene:(window.UniverseWorldScene?'),'census one scene state');
 const adds=[...app.matchAll(/worldScene\.add\(([^)]*)\)/g)].map(x=>x[1]);
 assert.deepEqual([...new Set(adds)],['worldRoot'],'only the one root scene-level');
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-184'));
 for(const b of ['simulation-app.js','observation-app.js']){const src=read(b);
  assert.ok(!src.includes('UniverseOneScene'),b);new vm.Script(src);}
});
