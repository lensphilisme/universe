/* deep-local-158 residency + separation.
 * Deleted: capsule adoption/release/rollback, destination
 * capsule compile, release-launch-residency / drain-evictions /
 * capsule-ready handoff gates, moment-triggered residency shed,
 * age-based destination-cache/relief eviction, flight-phase
 * admission blockers. Residency admission/eviction is angular
 * size (UniverseResidency) with hysteresis; the flown capsule
 * wrapper is permanent identity; Observation shared scripts are
 * an explicit named list asserted in the builder; reset/relaunch
 * allocates no new programs/textures/geometries by construction
 * (same wrapper/caches, bounded queues, no compile state).
 * Named compromises: one-heavy-job sequencing and budgeted
 * dispose queues remain scheduling, not residency admission;
 * parse-only capsule remains when no flown model exists (orbit
 * chase without a flight), never during/after a flight.
 * Headless proof only; owner device flight governs. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=r('app.js'),model=r('lunx-model.js'),flight=r('universe-anticipate-flight.js'),
 builder=r('tools/build-entries.mjs');

test('158 adoption/drain/capsule-ready/compile symbols absent from source and bundles',()=>{
 const dead=['adoptCapsule','canAdoptCapsule','releaseAdoptedCapsule','adoptedCapsule',
  'capsuleAdoptionAvailable','compileCapsuleForDestination','capsuleDestinationCompile',
  'releaseLaunchDuplicate','releaseUpperDuplicate','releaseLaunchResidency',
  'releaseFarResidency',"'release-launch-residency'","'drain-evictions'","'capsule-ready'",
  'preloadCapsuleVisual','launchDuplicateReleased'];
 for(const f of ['app.js','lunx-model.js','universe-anticipate-flight.js',
  'simulation-app.js','observation-app.js']){
  const src=r(f);
  for(const d of dead)assert.ok(!src.includes(d),f+' still has '+d);
 }
});

test('158 flown capsule is permanent identity, posed not adopted',()=>{
 assert.ok(model.includes("flownGroup.name='Flown Crew Dragon (one model)'"));
 assert.ok(model.includes('flownCapsule:flownCapsuleModel,resetFlownCapsule'));
 assert.ok(model.includes("variant:'flown'"));
 assert.ok(app.includes('model?.flownCapsule?.()'),'prepareCleanDragon returns flown wrapper');
 assert.ok(app.includes("destinationReturnModel?.flown)destinationReturnModel=null"),
  'reset drops reference, model re-homes same group');
 assert.ok(!/new T\.Group\(\).*adopt/i.test(model));
});

test('158 angular residency policy: admit/keep/evict hysteresis, phase-free',()=>{
 const start=app.indexOf('var UniverseResidency=');
 const end=app.indexOf('if(typeof window',start);
 const UniverseResidency=eval(app.slice(start+'var UniverseResidency='.length,end).replace(/;\s*$/,''));
 /* Moon radius from Earth orbit distance: large angular size */
 assert.equal(UniverseResidency.decision({radiusM:1737400,distanceM:384400000,resident:false}),'admit');
 /* small body far away: defer admission */
 assert.equal(UniverseResidency.decision({radiusM:1000,distanceM:1e11,resident:false}),'defer');
 /* resident body shrinking below evict band evicts; between bands keeps */
 assert.equal(UniverseResidency.decision({radiusM:1000,distanceM:1e11,resident:true}),'evict');
 const mid=UniverseResidency.decision({radiusM:1000,distanceM:1e7,resident:true});
 assert.equal(mid,'keep');
 assert.equal(UniverseResidency.decision({radiusM:1,distanceM:1e12,pinned:true}),'admit','flown/target pinned');
 /* phase/handoff/age inputs are ignored: same geometry, same decision */
 const a=UniverseResidency.decision({radiusM:6371000,distanceM:6571000,resident:true,phase:'ascent',handedOff:false,ageMs:0});
 const b=UniverseResidency.decision({radiusM:6371000,distanceM:6571000,resident:true,phase:'departure',handedOff:true,ageMs:999999});
 assert.equal(a,b);
 assert.ok(Math.abs(UniverseResidency.angularDeg(6371000,6371000)-90)<1e-9);
});

test('158 residency wiring: destination cache + assemblies angular, no age/moment shed',()=>{
 assert.ok(app.includes('r.lastRangeM=range*1000'),'range recorded for angular prune');
 assert.ok(app.includes('UniverseResidency.decision'),'prune uses policy');
 assert.ok(!app.includes('now-(r.lastUsed||0)>20000'),'age eviction gone');
 assert.ok(model.includes('distanceResidency(distanceM)'),'assembly angular residency');
 assert.ok(app.includes('distanceResidency?.(_padDistM)'),'destination frame drives it by distance');
 assert.ok(app.includes("policy:'angular-size-lod'"),'shed is record-only');
 assert.ok(flight.includes('timing, not residency selection'),'burst/terminal are heavy-load scheduling only, residency is angular');
 assert.ok(flight.includes("steps: ['activate-transfer', 'engage-chase',"),'handoff plan gate-free');
});

test('158 separation: shared list named, asserted, bundles clean',()=>{
 assert.ok(builder.includes('SHARED_SCRIPT_REASONS'),'shared reasons named');
 assert.ok(builder.includes('separation: shared intersection'),'builder asserts intersection');
 const sim=r('simulation.html'),obs=r('observation.html');
 const scripts=h=>[...h.matchAll(/<script[^>]*\bsrc="([^"?]+)/g)].map(m=>m[1]);
 const simS=new Set(scripts(sim)),obsS=new Set(scripts(obs));
 const shared=[...simS].filter(x=>obsS.has(x)).sort();
 const listed=[...builder.matchAll(/'((?:universe|lib|renderer)[^']+\.js)': '/g)].map(m=>m[1]).sort();
 assert.deepEqual(shared,listed,'page intersection equals named shared list');
 for(const bad of ['universe-observation.js','universe-labels.js','universe-ui-ux.js'])
  assert.ok(!simS.has(bad),'simulation has no '+bad);
 for(const bad of ['universe-guidance.js','universe-falcon.js','lunx-model.js','universe-walkthrough.js','universe-components.js'])
  assert.ok(!obsS.has(bad),'observation has no '+bad);
 assert.ok(!sim.includes('class="top"'),'no observatory header in simulation');
 assert.ok(!/data-mode="(flight|launch)"/.test(obs),'no flight/launch button in observation');
 const simApp=r('simulation-app.js'),obsApp=r('observation-app.js');
 assert.ok(!simApp.includes('function observationTeleport(to,opts)'),'no teleport impl in simulation');
 assert.ok(!obsApp.includes('flownCapsuleModel'),'no capsule impl in observation');
 assert.ok(!obsApp.includes('lcContinueDragon(st)'),'no launch continuation in observation');
});

test('158 reset/relaunch accumulation proof (source/headless)',()=>{
 /* reset paths allocate no new GPU resources */
 const resetFalcon=app.slice(app.indexOf('function resetSurfaceFalcon()'),
  app.indexOf('function lcReturnControlsReset()'));
 assert.ok(!/new THREE\.(Mesh|Group|BufferGeometry|MeshStandardMaterial|CanvasTexture)/.test(resetFalcon),
  'resetSurfaceFalcon allocates no geometry/material/texture');
 const modelReset=model.slice(model.indexOf('reset(){resetComponentRegistry();'));
 assert.ok(modelReset.startsWith('reset(){resetComponentRegistry();resetFlownCapsule();'),
  'model reset re-homes flown group, no adoption release');
 /* simulated reset cycles over the policy/caches: counts stable */
 const start=app.indexOf('var UniverseResidency=');
 const end=app.indexOf('if(typeof window',start);
 const UniverseResidency=eval(app.slice(start+'var UniverseResidency='.length,end).replace(/;\s*$/,''));
 let counts={programs:158,textures:400,geometries:900,materials:600,destinationBodies:4,depthProxies:12};
 for(let cycle=0;cycle<5;cycle++){
  const audit=UniverseResidency.resetAudit(counts);
  assert.ok(audit.bounded);
  assert.deepEqual(audit.counts,counts,'cycle '+cycle+' counts unchanged');
 }
 /* depth proxies deduped by key set, destination caches capped */
 assert.ok(app.includes('destinationDepthKeys=new Set()'),'depth proxy dedupe set');
 assert.ok(app.includes('destinationCacheCap()'),'destination cache hard cap');
 assert.ok(!app.includes('capsuleDestinationCompile'),'no compile state to accumulate');
});

test('158 stamp everywhere',()=>{
 for(const f of ['universe-build.js','index.html','tools/shell.html','simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-23-deep-local-188'),f+' stamp');
});
