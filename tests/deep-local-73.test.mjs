import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
const A=createRequire(import.meta.url)('../universe-anticipate.js');
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js'),lunx=read('lunx-model.js');
const base={constrained:true,mobile:true,phase:'pad',warmComplete:true,queueRunning:0,tilesCap:112,tilesResident:10,evictionPending:0,fps:30};

test('73 census latch: stale census scores nothing, fresh tiers still score',()=>{
 const fresh=A.assess({...base,totalMiB:1424,textureMiB:500,programs:160});
 const stale=A.assess({...base,totalMiB:1424,textureMiB:500,programs:160,censusAgeMs:45000});
 assert.ok(fresh.reasons.some(r=>r.startsWith('total-residency')));
 assert.ok(!stale.reasons.some(r=>r.startsWith('census-stale')||r.startsWith('total-residency')||r.startsWith('texture-residency')));
 assert.ok(stale.reasons.some(r=>r.startsWith('programs'))); /* live signals still score */
 assert.ok(stale.score<fresh.score);
 assert.equal(A.residentTarget({...base,totalMiB:1200,censusAgeMs:45000}),112); /* stale tier does not shrink target */
 assert.equal(A.residentTarget({...base,totalMiB:1200}),50);
 /* pressure-idle-drained compile no longer blocked by stale census */
 const p={...base,totalMiB:942,programs:160,censusAgeMs:999999};
 assert.equal(A.heavyLoadDecision(p,'compile').allow,true);
});

test('73 census force refresh age>120s pressure fps>=15 / handoff settle, not critical/ascent',()=>{
 assert.match(app,/_censusAge>120000/);
 assert.match(app,/__anticipateLevel==='pressure'.*perfState\.fps>=15.*!\(typeof terminalOrAscent==='function'&&terminalOrAscent\(\)\)/);
 assert.match(app,/launchState\.handedOff&&window\.__anticipateLevel!=='critical'/);
 assert.match(app,/if\(_crit&&!_forceCensus\)/);
});

test('73 progress drain: extend while decreasing, no-progress escape, poll pumps queues',()=>{
 assert.match(app,/step\._lastPending==null\|\|pending<step\._lastPending/);
 assert.match(app,/noProgressMs<\(step\.maxWaitMs\|\|60000\)/);
 assert.match(app,/escape:'no-progress'/);
 assert.match(app,/appDisposeQueue\?\.pump\(\).*lcSurf\(\)\?\.model\?\.pumpDisposeQueues/s);
 assert.match(app,/_stageDeadline=Math\.max\(_stageDeadline/);
});

test('73 lunx pumps maxMs bounded beside item budget',()=>{
 assert.match(lunx,/disposeMaxMs=opts\.disposeMaxMs>0\?opts\.disposeMaxMs:Infinity/);
 assert.match(lunx,/evictMaxMs=opts\.evictMaxMs>0\?opts\.evictMaxMs:Infinity/);
 assert.match(lunx,/disposeMaxMs:productionConstrained\?4:Infinity/);
 assert.match(lunx,/evictMaxMs:productionConstrained\?4:Infinity/);
 assert.match(lunx,/_started>=disposeMaxMs/);assert.match(lunx,/_started>=evictMaxMs/);
});

test('73 shared terminalOrAscent: prebuild continuation/retry, warmup, relief chunks',()=>{
 assert.match(app,/function terminalOrAscent\(\)\{/);
 assert.match(app,/launchState\.t>=-30&&\s*!\[.orbit.,.dragon-coast.\]\.includes/);
 assert.match(app,/reason:'defer-terminal-ascent'/); /* prebuild entry/retry */
 assert.match(app,/anticipateStaged\('destination-prebuild',steps,\(\)=>S\.flight\.launchActive&&!terminalOrAscent\(\)/);
 assert.match(app,/anticipateStaged\('destination-precompile',compileSteps,\(\)=>S\.flight\.launchActive&&!terminalOrAscent\(\)/);
 assert.match(app,/!terminalOrAscent\(\)\|\|launchState\.t>75&&launchState\.t<90/); /* warmup */
 assert.match(app,/destination-relief-terminal-escape/); /* relief chunks pause */
 assert.ok(!app.includes("launchState.t>=0&&!['orbit','dragon-coast'].includes(launchState.snap?.phase)))prebuildDestinationAtPadIdle"));
});

test('73 heavy decision inside parse/DragonX/compile, adoption keying, escape record',()=>{
 assert.match(app,/await waitHeavyDecision\('capsule','capsule-parse'\)/);
 assert.match(app,/await waitHeavyDecision\('heavy','dragon-x-parse'\)/);
 assert.match(app,/heavyLoadDecision\(anticipateState\(\),'compile'\)/);
 assert.match(app,/action:'heavy-decision-escape'/);
 assert.match(app,/function capsuleAdoptionAvailable\(\)/);
 assert.match(app,/canAdoptCapsule\(\)/);
 assert.match(lunx,/canAdoptCapsule\(\)\{return !!adoptedCapsule\|\|!!\(returnVisual&&upper\.parent\);\}/);
 assert.ok(!app.includes("lcSurf()?.model?.adoptCapsule))")); /* existence keying gone */
 /* settle window serves compile/heavy airborne; parse calm/watch, compile pressure-drained */
 const settle={...base,airborne:true,handedOff:true,phase:'departure',warp:1000,fps:30,totalMiB:942,programs:160};
 assert.equal(A.heavyLoadDecision(settle,'compile').allow,true);
 assert.equal(A.heavyLoadDecision(settle,'heavy').allow,false); /* pressure parse still waits */
 assert.equal(A.heavyLoadDecision({...settle,totalMiB:100,programs:10},'heavy').allow,true);
 assert.equal(A.heavyLoadDecision({...settle,evictionPending:5},'compile').allow,false);
});

test('73 pooling Into/out, fresh contracts preserved, tranche1 transient callers',()=>{
 assert.match(app,/function physicalBodyInto\(id,ms,out\)/);
 assert.match(app,/function physicalBody\(id,ms\)\{return physicalBodyInto\(id,ms,\[0,0,0\]\);\}/);
 assert.match(app,/function canonicalBodyOrientation\(id,ms=S\.clock\.simMs,out\)/);
 assert.match(app,/function canonicalBodyOmegaInto\(id,ms,out\)/);
 assert.match(app,/function canonicalBodyOmega\(id,ms\)\{return canonicalBodyOmegaInto\(id,ms,\[0,0,0\]\);\}/);
 assert.match(app,/function bodyVelocityMpsInto\(id,ms,out\)/);
 assert.match(app,/function bodyVelocityMps\(id,ms\)\{return bodyVelocityMpsInto\(id,ms,\[0,0,0\]\);\}/);
 /* retained: worldState positionM fresh, gravity point.p distinct fresh */
 assert.match(app,/worldState:function\(id,ms=S\.clock\.simMs\)\{const b=UniverseObserver\.body\(id\),p=physicalBody\(id,ms\);/);
 assert.match(app,/const p=physicalBodyInto\(id,ms,slot\.p\)/); /* deep-local-75 pooled gravity slot */
 /* transient scratches */
 assert.match(app,/physicalBodyInto\(id,S\.clock\.simMs,_pbScratch\)/);
 assert.match(app,/canonicalBodyOrientation\(id,S\.clock\.simMs,_qScratch\(\)\)/);
 assert.match(app,/bodyVelocityMpsInto\('earth',S\.clock\.simMs,_velScratch\)/);
 /* Into is shared (gravity points both worlds), wrapper simulation-only */
 assert.ok(obs.includes('function bodyVelocityMpsInto'));
 assert.ok(!obs.includes('function bodyVelocityMps('));
});

test('73 dead six retired outright (deep-local-78), stamp 78',()=>{
 for(const f of ['universe-gfx.js','universe-human.js','universe-missions.js','universe-core.js','universe-scene.js','universe-stream.js','universe-cockpit.js','universe-cockpit3d.js','universe-cockpit.css','universe-falcon-tex.js'])
  assert.ok(!fs.existsSync(new URL('../'+f,import.meta.url)),f+' deleted');
 const man=JSON.parse(read('observation/manifest.json'));
 assert.ok(man.excludeScripts.includes('universe-cinematic.js'),'site cinematic out of Observation');
 const page=read('observation.html');
 for(const f of ['universe-gfx.js','universe-human.js','universe-missions.js','universe-core.js','universe-scene.js','universe-stream.js','universe-cinematic.js'])
  assert.ok(!page.includes('src="'+f),f);
 assert.ok(page.includes('src="universe-orbital-env.js'),'orbital reflection kept in Observation');
 assert.match(page,/var TOTAL=35,/); /* shell 70 - 35 obs excludes; sim-observation retired */
 assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-125'));
 assert.ok(read('index.html').includes('2026-12-20-deep-local-125'));
 assert.ok(read('simulation.html').includes('2026-12-20-deep-local-125'));
 assert.ok(page.includes('2026-12-20-deep-local-125'));
});
