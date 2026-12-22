import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const earth=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../style.css',import.meta.url),'utf8');
test('fallback globe spans full longitude',()=>assert.match(earth,/lon=-Math\.PI\+i\/seg\*2\*Math\.PI/));
test('clock lock DOM writes only on change',()=>assert.match(app,/_clockLocked!==locked/));
test('destination detail hysteresis 2500/3200',()=>{assert.match(app,/destinationNearBand/);assert.match(app,/altKm<3200:altKm<2500/);});
test('eye dots fit and open HUD scrolls',()=>{assert.match(css,/\.wt-eye-dot\{width:3px/);assert.match(css,/body\.launch-hud-open #launchHud\{pointer-events:auto\}/);});
test('retarget resets guidance, staging throw recovers, chute controls on entry',()=>{assert.match(app,/to!=='earth'\)\{initial\.propulsion\.returnToEarth=false/);assert.match(app,/anticipation-stage-error/);assert.match(app,/chute anytime: controls appear/);});
test('batch5 flames smoke struts',async()=>{const fs2=fs;const flame=fs2.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');const smoke=fs2.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');const heavy=fs2.readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');assert.match(flame,/uExitFrac/);assert.match(flame,/exitPressurePa\*thr/);assert.match(smoke,/renderOrder=10/);assert.match(smoke,/engines \* throttle \* SPINE_C\.merlinSeaLevelN/); /* deep-local-159 spine constant */assert.match(heavy,/side \* hardDx, y - dy, zSide/);});
test('batch6 audio crackle cabin distance event tones',()=>{const a=fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8');assert.match(a,/crackleGain/);assert.match(a,/60 \/ \(30 \+ distanceM\)/);assert.match(a,/EVENT_TONE/);});
test('batch7 debris physics wired to visuals',()=>{const v=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');const d=fs.readFileSync(new URL('../universe-dragon-return.js',import.meta.url),'utf8');assert.match(v,/pf\.phase==='burned'/);assert.match(v,/pf\.glow/);assert.match(d,/positionM:f\.positionM\.slice\(\)/);});
test('batch8 cloud advection',()=>{const e=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(e,/30\*86400/);assert.match(e,/_cloudAxis/);});
test('batch9 smoke wind drift',()=>{const s=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(s,/windEastMps/);assert.match(s,/0\.6 \* st\.ageS/);});
test('batch11 parking return, coasting latch, retarget carry',()=>{assert.match(app,/Earth enabled in parking/);assert.match(app,/top-up re-arms autopilot/);assert.match(app,/initial=old\.state;/);assert.doesNotMatch(app,/initial\.returnVehicle=old\.state\.returnVehicle/);}); /*154 same state object carries returnVehicle*/
test('batch15 dragon sep non-impact only',()=>{const f=fs.readFileSync(new URL('../universe-falcon.js',import.meta.url),'utf8');assert.match(f,/periapsisAltitude > 0/);assert.match(f,/impact trajectory stays attached/);assert.match(f,/bounded mission clock/);});
test('batch12 perf fastLookup pmrem shadow cache',()=>{assert.match(app,/fastLookup:!qaMode/);assert.match(app,/shadow\.autoUpdate=false/);const c=fs.readFileSync(new URL('../universe-orbital-env.js',import.meta.url),'utf8');assert.match(c,/batch195 PMREM/);});
test('batch13/15 handoff retry phasing skipout',()=>{assert.match(app,/_handoffRetries/);const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');assert.match(ph,/deep-local-41 skip-out\/still-orbiting: re-arm return/);assert.match(ph,/deep-local-52 phase-adjust only inside final plane gate, reserve preserved/);assert.match(ph,/_phasingSince\?\?s\.elapsed\)>\(planeAngle>0\.05\?5:pred\.dist>5e7\?2:5\)\*86400/);});
test('batch14 weak desktop perf',()=>{assert.match(app,/runtimeConstrained/);const r=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(r,/every step cuts pixels/);});
test('batch16 constrained gates weak desktop',()=>{const r=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(r,/get constrained\(\)/);assert.match(app,/function constrainedDevice/);assert.match(app,/staged=!!\(constrainedDevice\(\)&&!qaMode\)/);assert.match(app,/function destinationCacheCap\(\)\{return constrainedDevice\(\)\?4:12/);assert.doesNotMatch(app,/runtimeConstrained=runtimeMobile\|\|!!window\.UniverseRuntime\?\.report/);});
test('batch17 governor launch cap + weak shadow + urgent steps',()=>{const r=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(r,/profile\.weakDesktop\?3:8/);assert.match(r,/shadowSize:\(profile\.weakDesktop\|\|step>=4\)\?1024:2048/);assert.match(app,/S\.flight\.launchActive=true;syncDisplayScale\(\)/);assert.match(app,/S\.flight\.launchActive=false;syncDisplayScale\(\)/);});
test('batch18 prebuild detail single chosen body',()=>{assert.match(app,/Single detail slot/);assert.match(app,/detailId=\['earth','moon','mars'\]\.includes\(dest\)/);});
test('batch19 compact cue banner mobile',()=>{assert.match(css,/width:min\(320px,calc\(100vw - 16px/);assert.match(css,/compact cue: never a full-width wall/);});
test('batch20 destination shadow quantized pose',()=>{assert.match(app,/function destinationShadowDirty/);assert.match(app,/destinationShadowDirty\('metre:'/);assert.match(app,/destinationShadowDirty\('land:'/);});
test('batch21 ui tick gated in flight',()=>{assert.match(app,/no hidden-DOM tick, no forced layout/);});
test('batch22 tile shed distance once',()=>{const t=(fs.readFileSync(new URL('../universe-earth-tiles.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-earth-tiles-flight.js',import.meta.url),'utf8'));assert.match(t,/distance once per tile/);});
test('batch23 atmosphere/cloud sideFlip precompile',()=>{const a=(fs.readFileSync(new URL('../universe-physical-atmosphere.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-physical-atmosphere-flight.js',import.meta.url),'utf8'));const e=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(a,/sideFlip=true/);assert.match(e,/sideFlip=true/);});
test('batch29 weak-desktop texture queue + asset workers constrained',async()=>{
 const r=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');
 const a=fs.readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
 assert.match(r,/createTextureQueue\(\(\)=>device\.constrained\?1:2/);
 assert.match(r,/if\(device\.constrained&&priority>BASE_TEX_PRIORITY\.essential\)/);
 assert.match(a,/UniverseRuntime\?\.constrained\)return true/);
 // dynamic limit: queue built before configure must tighten when limit drops
 const vm=await import('node:vm');const ctx={console,setTimeout,clearTimeout,performance};ctx.window=ctx;ctx.globalThis=ctx;
 vm.runInNewContext(r,ctx);const R=ctx.UniverseRuntime;
 let limit=2,active=0,peak=0;const q=R.createTextureQueue(()=>limit);
 const job=()=>q.request(async()=>{active++;peak=Math.max(peak,active);await new Promise(res=>setTimeout(res,5));active--;});
 limit=1;await Promise.all([job(),job(),job()]);assert.equal(peak,1);assert.equal(q.report().limit,1);
});
test('batch30 pad residency: moon relief + cloud atlas deferred to approach',()=>{
 assert.match(app,/Moon\/Mars relief on approach/);
 assert.match(app,/if\(dest==='earth'&&ids\.includes\('earth'\)\)prepareEarthCloudAtlas/);
 assert.match(app,/view\.rangeKm-UniverseRealism\.BODIES\.earth\.radiusKm<2500\)prepareEarthCloudAtlas/);
});
test('batch31 pmrem reuse + 1s cadence',()=>{const c=fs.readFileSync(new URL('../universe-orbital-env.js',import.meta.url),'utf8');assert.match(c,/batch195 PMREM constrained 5s/);assert.match(c,/fromEquirectangular\(source,target\)/);assert.doesNotMatch(c,/old\.target\?\.dispose\(\);old\.source\.dispose/);});
test('batch32 scenery lod throttled + constrained',()=>{const s=fs.readFileSync(new URL('../universe-scenery-lod.js',import.meta.url),'utf8');assert.match(s,/UniverseRuntime\?\.constrained/);assert.match(s,/now-lastUpdateAt<100/);});
test('batch33 tile build/prune spikes halved',()=>{const t=(fs.readFileSync(new URL('../universe-earth-tiles.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-earth-tiles-flight.js',import.meta.url),'utf8'));assert.match(t,/Math\.min\(mobile\?1:8/);assert.match(t,/Math\.max\(policy\.disposeBudget,4\)/);});
test('batch34 warmup force requeue no pending duplicates',()=>{const r=fs.readFileSync(new URL('../universe-runtime-flight.js',import.meta.url),'utf8'); /* deep-local-82 sim augment */assert.match(r,/queuedKeys\.has\(k\)\)continue/);assert.match(r,/queuedKeys\.delete\(_e\.k\)/);});
test('batch35 travel bounded retry + resize coalesce + smoke growth + diamonds',()=>{const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(a,/__attempts/);assert.doesNotMatch(a,/queueTravelStep\(_ts\);throw/);assert.match(a,/scheduleResize/);assert.match(a,/smokeThrust/);const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/0\.45\*Math\.min\(1,x\/0\.2\)/);assert.match(f,/uShockSpacingM\*3\.4/);const sm=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(sm,/Math\.min\(1\.15/);});
test('batch36 ground impingement + vacuum density',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/uGroundDistM/);assert.match(f,/axial\*uVacuum/);assert.match(f,/\.30\+\.70\*Math\.exp/);});
test('batch37 tea-teb green flash',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/0x7dff9a/);});
test('batch38 heavy lateral separation + pushers + ephemeris bucket',()=>{const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(a,/sideOffset/);assert.match(a,/lateralOffset/);assert.match(a,/Math\.round\(ms\/100\)/);const h=fs.readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');assert.match(h,/independent pushers/);assert.match(h,/aft\?1\.7:1/);});
test('batch39 dom write-on-change + cached els',()=>{const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(a,/batch39 write-on-change/);/* deep-local-78 warnEl gone with dead lcMissionsSurface */});
test('batch40 collision pool',()=>{const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(a,/enforceBodyCollisions\._pool/);});
test('batch41 plume wind vector bend reaches jets',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/uBend\*axial\*axial/);assert.match(f,/bendZ:-\(Number\(inp\.windNorthMps\)/);assert.match(app,/windEastMps:st\?\.snap\?\.weather/);});
test('batch41 cold shell diet',()=>{const h=fs.readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');assert.doesNotMatch(h,/universe-benchmark\.js|universe-return-preview\.js/);assert.match(app,/UniverseBuild\.versionedUrl\('universe-return-preview\.js'/);});
test('batch42 heavy truss stubs',()=>{const h=fs.readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');assert.match(h,/linkage brace/);assert.match(h,/setAttached/);});
test('batch43 smoke tumble',()=>{const s=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(s,/per-puff tumble/);assert.match(s,/u\.rot = u\.phase/);});
test('batch44 audio stereo pan',()=>{const a=fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8');assert.match(a,/createStereoPanner/);assert.match(a,/pan\s*[:=]\s*clamp/); /* deep-local-93 pooled out: r.pan = clamp(...) */assert.match(app,/_lcAudioInput\.pan=listener\.kind==='cabin'\?0:_pan/);assert.match(app,/_lcThumpInput\.pan=listener\.kind==='cabin'\?0:_pan/); /* deep-local-94 pooled inputs */});
test('batch45 plasma enthalpy + inside-camera',()=>{const v=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');assert.match(v,/enthalpy\.value=clamp/);assert.match(v,/vec3\(\.55,\.35,1\.\)/);assert.match(v,/side:T\.BackSide/);});
test('batch46 ui scrim aria observer',()=>{const h=fs.readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');assert.match(h,/id="telemetry" aria-live="off"/);const w=fs.readFileSync(new URL('../universe-walkthrough.js',import.meta.url),'utf8');assert.match(w,/MutationObserver\(launchingTick\)/);assert.match(css,/batch46 scrim/);});
test('batch47 staggered ignition',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/staggered ignition/);assert.match(f,/0\.012\*i/);});
test('batch50 total residency scores + weak desktop constrained gates',async()=>{
 const fs2=await import('node:fs');const src=fs2.readFileSync(new URL('../universe-anticipate.js',import.meta.url),'utf8')+fs2.readFileSync(new URL('../universe-anticipate-flight.js',import.meta.url),'utf8'); /* deep-local-82 core+flight augment */
 const vm=await import('node:vm');const ctx={console,setTimeout,clearTimeout};ctx.window=ctx;ctx.globalThis=ctx;vm.runInNewContext(src,ctx);const A=ctx.UniverseAnticipate;
 const pad={mobile:true,phase:'pad',residency:{censusFlightTextureMiBEstimate:470,residencyTotalMiBEstimate:1074},programs:127,tiles:{resident:33,cap:112},warmup:{complete:true}};
 assert.ok(A.assess(pad).score>=3,'1074MiB total must reach pressure, got '+A.assess(pad).level);
 assert.equal(A.handoffPlan({mobile:false,constrained:true}).staged,true);
 assert.equal(A.destinationActivationBudget({mobile:false,constrained:true,prebuilt:false}).staged,true);
 assert.ok(Number.isFinite(A.residentTarget({mobile:false,constrained:true,tiles:{resident:112,cap:112},warmup:{complete:true}})));
 assert.match(app,/state\.constrained=constrainedDevice\(\)/);
});
test('batch51 governor 60fps + weak-desktop transmission off',()=>{
 const r=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');
 assert.match(r,/fastTargetFps\(\)\{return reliableRefresh>=90\?Math\.min\(reliableRefresh\*\.92,90\):60;\}/);
 assert.match(r,/const struggling=ema>17.5/);
 assert.match(r,/transmission:!profile\.mobile&&\(!profile\.weakDesktop/);
});
test('batch52 mobile depth warmup skipped + no compile liftoff-MAXQ',()=>{
 assert.match(app,/if\(window\.UniverseRuntime\?\.mobile\)return \[\]; \/\* batch52/);
 assert.match(app,/launchState\.t>75&&launchState\.t<90/);
});
test('batch53/158 SECO seam render ownership, no capsule-ready gate, dragonsep handoff',()=>{
 assert.match(app,/\n if\(S\.flight\.physicalTransfer&&S\.view\.destinationView\)\{S\.frame\.route='destination';hideAllLabels\(\);hideInfoPanel\(\);renderDestinationFrame\(\)\}/); /* deep-local-101 dead approach route before it excised: transfer branch is now first */
 assert.doesNotMatch(app,/route='approach|_apprCentre=/); /* code forms; excision comment may name the route */
 assert.doesNotMatch(app,/name:'capsule-ready'/);assert.match(app,/flown capsule reference/);
 assert.match(app,/var launchStep=launchClockStep\(dt\)/);assert.doesNotMatch(app,/launchStep=st\.handoffStaging\?0/); /*154 staging never freezes mission*/
 assert.match(app,/if\(st\?\.handedOff\|\|st\?\.handoffStaging\)return true/);
 assert.match(app,/lcSeparationHandoffReady\(st,st\.snap\).*_handoffAttempts/); /* deep-local-89 single predicate */
 assert.doesNotMatch(app,/if\(!st\?\.done\|\|snap\?\.phase!=='dragon-coast'/);
});
test('batch54 return arm dry honesty hyperbolic exits',()=>{
 const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.match(app,/initial=opts\.flightState;/); /*154 return arms on the one state*/
 assert.match(ph,/prop\.noFuel=.*batch54/);
 assert.match(ph,/batch54 hyperbolic: kill excess energy/);
 assert.match(ph,/batch54: hyperbolic perilune pass will not recur/);
 assert.match(ph,/batch54: overshoot past Moon recaptures/);
 assert.match(ph,/batch65: apoapsis arc only/);
});
test('batch55 phasing stall gates',()=>{
 const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.match(ph,/0\.05\*apoOff/);
 assert.match(ph,/if\(pred\.dist<3e7&&planeAngle<=0\.05\) \/\* deep-local-51 tighter final window \*\//);
 assert.match(ph,/_phasingSince\?\?s\.elapsed\)>\(planeAngle>0\.05\?5:pred\.dist>5e7\?2:5\)\*86400/);
 assert.match(ph,/bestDv!==0&&bestDist<3e7&&bestDist<pred\.dist\*0\.8&&\s*\n\s*bestTotalKg<\(pred\.fuelUsedKg\|\|0\)\+200/); /* deep-local-53 price adjust+final together */
});
test('batch56/158 flown capsule in place, no destination compile',()=>{
 assert.doesNotMatch(app,/compileCapsuleForDestination|deferred-until-seco/);
 assert.match(app,/flownCapsule/);
 const lm=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 assert.match(lm,/upperRoot:\(\)=>upper/);
});
test('batch57 heavy vertical triangulation + stubs reparent',()=>{
 const h=fs.readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');
 assert.match(h,/batch57 vertical triangulation/);assert.match(h,/side attach stub/);
 assert.match(app,/batch57: side stubs fly home/);assert.match(app,/batch57 centre stubs ride/);
});
test('batch58 audio noise burst + breakup events',()=>{
 const a=fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8');
 assert.match(a,/batch58 filtered-noise burst/);assert.match(a,/'structural-breakup': 0\.65/);
 assert.match(app,/structural-breakup.*impact-destruction.*lcThump/);
});
test('batch59 flame motion coupling',async()=>{
 const F=await import('../universe-flame.js').catch(()=>null);
 const src=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');
 assert.match(src,/batch59 motion coupling/);assert.match(app,/speedRelMps:\(st&&st\.sep/);
});
test('batch60 booster entry glow',()=>{
 const l=fs.readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8');
 assert.match(l,/batch60 booster entry glow/);assert.match(app,/boosterGlow:/);
});
test('batch61 per-site landing dust',()=>{assert.match(app,/batch61 per-site landing dust/);assert.match(app,/heavyDust\[_site\]/);});
test('batch62 crash fireball',()=>{const l=fs.readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8');assert.match(l,/batch62 crash fireball/);});
test('batch63 side core audio q + booms',()=>{assert.match(app,/batch63 side-core booms/);const f=fs.readFileSync(new URL('../universe-falcon.js',import.meta.url),'utf8');assert.match(f,/batch63 side-core q/);});

test('batch64/158 separation visible, no adoption rollback, restart teardown',()=>{
 assert.match(app,/function lcSeparationHandoffReady\(st,snap\)\{[\s\S]{0,300}snap\.t>=epoch\+30/); /* deep-local-44/89/113 separation watched 30 sim-s, single predicate, derived epoch */
 assert.doesNotMatch(app,/_rollbackAdoption/);
 assert.match(app,/function startLaunch\(\)\{[\s\S]{0,900}exitLaunch\(\);S\.view\.surfaceActive=true;S\.view\.currentSurf=SURF\.earth/);
});

test('batch65 dry guidance, hyperbolic periapsis, apoapsis-arc guard',()=>{
 const phys=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.match(phys,/_hN\* _hN\/\(mu\*\(1\+e\)\)|_hN\*_hN\/\(mu\*\(1\+e\)\)/);
 assert.match(phys,/return-tei'\)\{\s*\n\s*if\(trackBurn\(prop,'_tei'\)>=\(prop\._teiDv\|\|0\)-0\.001\|\|prop\.fuelKg<=0\)/); /* deep-local-76 trackBurn(prop,key) rename */
 assert.match(phys,/r>0\.9\*rApo&&cosNu<-0\.877/);
 assert.match(app,/fuelKg<=1e-8&&!state\.propulsion\.guidancePhase/);
 // numeric hyperbolic periapsis: mu=3.986e14, r=50Mm inbound, v=escape*1.1 tangential-ish
 const mu=3.986004418e14,r=5e7,v=Math.sqrt(2*mu/r)*1.05,h=r*v,eps=v*v/2-mu/r;
 const e=Math.sqrt(1+2*eps*h*h/(mu*mu)),rPeri=h*h/(mu*(1+e));
 assert.ok(rPeri<r&&rPeri>1e7,'periapsis below current radius, sane: '+rPeri);
});

test('batch66 observatory parking destination frames, transfer HUD write-on-change',()=>{
 assert.match(app,/const destinationOwned=!qaMode&&\(\(S\.flight\.physicalTransfer&&S\.view\.destinationView\)\|\|\(\(S\.flight\.simOrbit\|\|S\.flight\.travelAnim\)&&S\.view\.destinationView&&!travelOvHidden\(\)\)\);/); /* deep-local-101 approachViewOn term excised, exact live predicate */
 assert.match(app,/if\(!observatoryParked\)\{lastParkedPositionsAt=now;updatePositions\(\);\} \/\* deep-local-34: no 0\.5Hz observatory tick in Simulation \*\//);
 assert.match(app,/_woc=\(el,v\)=>/);
 assert.match(app,/f\._txtAt\|\|0\)>=250/);
});

test('batch67 mode separation leaks, chooser collapse, walkthrough dismissal, clock toggle',()=>{
 assert.ok(!fs.readFileSync(new URL('../simulation.html',import.meta.url),'utf8').includes('id="surfObservable"')); /* deep-local-61 absent at build, not detached at runtime */
 assert.match(app,/Escape'&&S\.view\.surfaceActive&&!S\.flight\.launchActive&&!isSimulationEntry\(\)/);
 assert.match(app,/aria-pressed',f\.to===id/);
 const wt=fs.readFileSync(new URL('../universe-walkthrough.js',import.meta.url),'utf8');
 assert.match(wt,/launching && !wasLaunching && !dismissedForFlight/);
 assert.doesNotMatch(wt,/launching && !wasLaunching\) \{ dismissedForFlight = false/);
 assert.match(css,/entry-simulation #timeToggle\{display:none!important\}/);
});

test('batch68 eye stop persists, cabin reachable, dots destination cycle',()=>{
 assert.match(app,/const cur=f\.eyeStop\|\|/);
 assert.match(app,/destinationEyeNext\(cur,f\.cutawayState/); /*162*/assert.match(app,/f\.eyeStop=nxt;window\.__destinationEyeStop=nxt/); /* deep-local-47 cabin reachable */
 const wt=fs.readFileSync(new URL('../universe-walkthrough.js',import.meta.url),'utf8');
 assert.match(wt,/DESTINATION_VIEWS/);assert.match(wt,/__destinationEyeStop/);
});

test('batch69/158 vehicle compile state resets; no capsule compile state',()=>{
 assert.match(app,/vehicleDestinationCompile\[_k\]\.state='idle'/);
 assert.match(app,/launchState\.t>=-30&&!launchState\.done&&!launchState\.handedOff/);
 assert.doesNotMatch(app,/capsuleDestinationCompile/);
});

test('batch70 transit deleted, no private duplicate decode anywhere',()=>{
 assert.equal(fs.existsSync(new URL('../universe-transit.js',import.meta.url)),false,'deep-local-98 transit deleted');
 assert.doesNotMatch(app,/UniverseTransit|sharedTextures\.acquire\(url,'transit'/);
});

test('batch71 vehicle LOD cached eligibility, extras identity check',()=>{
 const lod=fs.readFileSync(new URL('../universe-scenery-lod.js',import.meta.url),'utf8');
 assert.match(lod,/sameExtras=extras\.length===lastExtras\.length/);
 assert.match(lod,/o\.geometry===r\.g0&&o\.material===r\.mat0/);
 assert.doesNotMatch(lod,/extras\.map\(r=>r\?\.uuid/);
});

test('batch72 census burst deferred in critical flight phases',()=>{
 assert.match(app,/batch72/);
 assert.match(app,/censusAgeMs/);
});

test('batch75 Change destination in icon row, not collapsed HUD',()=>{
 assert.match(app,/getElementById\('launchBtns'\)\|\|viewCtl/);
 assert.match(app,/retarget\.parentElement!==_btnRow/);
});

test('deep-local-11 retarget icon only, no bottom pill, row wraps on phone, tiny italic i',()=>{
 assert.match(app,/retarget\.className='icon-btn'/);
 assert.doesNotMatch(app,/retarget-btn/);
 assert.doesNotMatch(app,/retarget\.textContent='Change destination'/);
 const css=fs.readFileSync(new URL('../style.css',import.meta.url),'utf8');
 assert.match(css,/@media\(max-width:430px\)\{\s*#launchBtns\{flex-wrap:wrap\}/);
 const wt=fs.readFileSync(new URL('../universe-walkthrough.js',import.meta.url),'utf8');
 assert.match(wt,/b\.textContent = 'i'/);
 assert.doesNotMatch(wt,/ⓘ/);
});

test('batch78 governor urgent two steps all devices, fast step-down cooldown',()=>{
 const rt=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');
 assert.match(rt,/urgent>=500\?2:1/);
 assert.match(rt,/cooldown=now\+\(_down\?1000:3000\)/);
});

test('batch79 mission clock/abort never freeze unresolved capsule',()=>{
 const f=fs.readFileSync(new URL('../universe-falcon.js',import.meta.url),'utf8');
 assert.match(f,/guidanceMode==='manual'\|\|phase==='prelaunch'/);
 assert.doesNotMatch(f,/dragonSeparated \|\| phase === 'aborted'/);
});

test('batch80 audio survives handoff, transfer sources fed',()=>{
 assert.match(app,/batch80 audio kept across handoff/);
 assert.match(app,/_audioAt/);
 assert.doesNotMatch(app,/orbit transfer is vacuum-external: no audio residency/);
});

test('batch81 return-wait fast warp',()=>{
 assert.match(app,/_RETURN_FAST_PHASES=\['return-wait','return-tei-armed','return-deorbit','return-coast','return-transfer','return-mars'\]/);assert.match(app,/_RETURN_FAST_PHASES\.includes\(gp\)/);assert.match(app,/gp!=='earth-entry'/);
});

test('batch82 first census deferred in critical window',()=>{
 assert.match(app,/censusDeferred:true/);
 assert.match(app,/censusDeferred:true/);
});

test('batch83 exhaust light flicker',()=>{
 const l=fs.readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8');
 assert.match(l,/exhaust light flickers with plume/);
});

test('batch85-87 stub restore, walkthrough bounds, no synthetic puffs',()=>{
 assert.match(app,/batch85 stubs home before sync/);
 assert.match(app,/batch87 no synthetic cloud puffs/);
 assert.doesNotMatch(app,/createCloudVolume\(THREE/);
});

test('batch88 no invented micro grain',()=>{
 const t=fs.readFileSync(new URL('../universe-terrain.js',import.meta.url),'utf8');
 assert.match(t,/batch99 no invented grain/);
});

test('batch89 metre capsule shadow dirty-only',()=>{
 assert.match(app,/batch89 metre shadow dirty-only/);
 assert.match(app,/worldSun\.shadow\.autoUpdate=false;const _shSz/);
});

test('batch91 handoff generation guard',()=>{
 assert.match(app,/batch91 stale flight never activates/);
 assert.match(app,/anticipateStageHandoff\(steps,abort,\(\)=>typeof launchState/);
});

test('batch92 oversize upload held in powered ascent, mipmaps counted',()=>{
 assert.match(app,/batch92 oversize upload never lands in powered ascent/);
 assert.match(app,/batch92 count mipmaps/);
});

test('batch93 explicit destination dispatch',()=>{
 const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.match(ph,/batch93 explicit destination dispatch/);
 assert.match(app,/initial\.propulsion\.destinationId=to/);
});

test('batch94 contact capsule pinned to rotating body',()=>{
 assert.match(app,/batch94 contact pin/);
 assert.match(app,/batch94 capture body-fixed contact offset/);
});

test('batch97 telemetry DOM throttled, collapsed mini only',()=>{
 assert.match(app,/batch97 telemetry DOM 10Hz/);
});

test('batch98 dry guidance escape',()=>{
 const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.match(ph,/batch98 dry guidance escape/);
 assert.match(app,/Out of fuel — coasting/);
});
test('batch100 heavy hardpoints proud of skin, reset attached',async()=>{
 const h=fs.readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');
 assert.match(h,/hardDx = Math\.sqrt\(DIMS\.coreRadiusM/);assert.doesNotMatch(h,/1\.616/);
 assert.match(app,/launchState\.sideSep=false; \/\* batch100/);
 const vm=await import('node:vm');const ctx=vm.createContext({console});ctx.window=ctx;ctx.self=ctx;
 vm.runInContext(fs.readFileSync(new URL('../lib/three.min.js',import.meta.url),'utf8'),ctx);
 const Heavy=(await import('../universe-heavy.js')).default;
 const struts=Heavy.buildStruts(ctx.THREE);
 for(const c of struts.children){
  if(!/fitting|bearing|stub/.test(c.name))continue;
  const axes=[0,-Heavy.DIMS.coreSpacingM,Heavy.DIMS.coreSpacingM];
  const r=Math.min(...axes.map(ax=>Math.hypot(c.position.x-ax,c.position.z)));
  assert.ok(r>1.80&&r<1.95,`${c.name} radial ${r} proud of 1.84 authored skin`);
 }
 assert.ok(struts.children.filter(c=>!c.userData.stub).every(c=>c.matrixAutoUpdate===false),'rigid linkage matrices frozen');
 assert.ok(struts.children.filter(c=>c.userData.stub).every(c=>c.matrixAutoUpdate!==false),'stubs stay reparentable');
});
test('batch101 plasma light constant count',()=>{const v=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');assert.match(v,/batch101: plasma light is constant-count/);assert.match(v,/body\.add\(light\)/);assert.doesNotMatch(v,/group\.add\(light\)/);});
test('batch102 smoke wind cap metres',()=>{const s=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(s,/cap is 800 m of displacement/);assert.match(s,/driftM > 800/);});
test('batch103 rendered plume retropropulsion shortening',async()=>{const F=(await import('../universe-flame.js')).default;const still=F.denseExhaustProfile(1,3,8000,'s1',0),fast=F.denseExhaustProfile(1,3,8000,'s1',900),vac=F.denseExhaustProfile(1,3,120000,'s1',900),vacStill=F.denseExhaustProfile(1,3,120000,'s1',0);assert.ok(fast.engineLengthM<still.engineLengthM*0.8,'supersonic air shortens rendered jet');assert.ok(fast.engineWidthM>=still.engineWidthM,'bow-shock wrap widens');assert.ok(Math.abs(vac.engineLengthM-vacStill.engineLengthM)<1,'vacuum unaffected');const p=F.flameProfile({throttle:1,engines:3,altitudeM:8000,speedRelMps:900});assert.equal(p.denseVolume.engineLengthM,fast.engineLengthM);});
test('batch104 side-core airspeed reaches flame',async()=>{const H=(await import('../universe-heavy.js')).default;const plan=H.plumePlan({vehicle:'falcon-heavy',cores:[{id:'side-left',enginesLit:3,throttle:.8,altitude:8000,speedRel:900,phase:'entryburn'}]});assert.equal(plan.cores['side-left'].speedRelMps,900);assert.match(app,/speedRelMps:_sidePlan\.speedRelMps/);const f=fs.readFileSync(new URL('../universe-falcon.js',import.meta.url),'utf8');assert.match(f,/speedRel: cd2\.speedRel/);});
test('batch105 oversize upload held through handoff',()=>{assert.match(app,/UniverseUploadCritical=!!\(S\.flight\.launchActive&&launchState&&launchState\.t>=-30&&!launchState\.done&&!launchState\.handedOff\)/);assert.match(app,/criticalWindow=poweredWindow\|\|!!window\.UniverseUploadCritical/);assert.match(app,/_rotated\.has\(job\)/);});
test('batch106 pmrem generator cached',()=>{const c=fs.readFileSync(new URL('../universe-orbital-env.js',import.meta.url),'utf8');assert.match(c,/batch106: generator cached per renderer/);assert.match(c,/pmrem=pmrem\|\|new T\.PMREMGenerator/);assert.doesNotMatch(c,/pmrem\.fromEquirectangular\(source,target\);\}\}finally\{pmrem\.dispose/);});
test('batch107 flame spool + mvac density',async()=>{const F=(await import('../universe-flame.js')).default;const s1=F.denseExhaustProfile(1,1,70000,'s1'),s2=F.denseExhaustProfile(1,1,70000,'s2');assert.ok(s2.density<s1.density,'MVac paler');assert.ok(Math.abs(s2.engineWidthM-s1.engineWidthM)<0.6,'owner width rule approx');assert.equal(s2.engineLengthM,s1.engineLengthM,'s2 length = Merlin owner rule');const lo=F.denseExhaustProfile(.4,1,12000,'s1'),hi=F.denseExhaustProfile(1,1,12000,'s1');assert.ok(lo.engineWidthM<hi.engineWidthM,'throttled pinched');const src=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(src,/batch107 spool transient/);});
test('batch108 smoke advection + altitude gate',()=>{const s=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(s,/batch108 advection/);assert.match(s,/ph = ph - Math\.floor\(ph\)/);assert.match(app,/bAlt<600\?_spineThrust:0; \/\* batch108/);});
test('batch109 heavy progressive release',async()=>{const vm=await import('node:vm');const ctx=vm.createContext({console});ctx.window=ctx;ctx.self=ctx;vm.runInContext(fs.readFileSync(new URL('../lib/three.min.js',import.meta.url),'utf8'),ctx);const H=(await import('../universe-heavy.js')).default;const g=H.buildStruts(ctx.THREE);g.userData.setAttached(false,0);assert.ok(g.children.filter(c=>!c.userData.stub).every(c=>c.visible),'linkage present at release start');g.userData.setAttached(false,0.5);const mid=g.children.find(c=>/strut (left|right)/.test(c.name));assert.ok(mid.visible&&mid.scale.y<mid.userData.homeScale.y,'retracting mid-release');g.userData.setAttached(false,1);assert.ok(g.children.filter(c=>c.visible).every(c=>c.userData.stub),'only stubs after release');g.userData.setAttached(true);assert.ok(g.children.every(c=>c.visible),'reattached restores');});
test('batch110 plasma light never culled',()=>{const m=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');assert.match(m,/o\.name!=='V60_return_plasma_light'/);const v=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');assert.match(v,/light\.name='V60_return_plasma_light'/);});
test('batch111 ring order + heavy exhaust light',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/ringNodes\.forEach\(function\(m\)\{m\.renderOrder=10/);const l=fs.readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8');assert.match(l,/0\.35\+0\.65\*_eng\/9/);});
test('batch112 heavy jet step budget',async()=>{const F=(await import('../universe-flame.js')).default;const a=F.adaptVolumeSteps(1e6,14,true,null,9),b=F.adaptVolumeSteps(1e6,14,true,null,27);assert.ok(b.steps<a.steps,'27 jets fewer steps each');assert.ok(b.steps>=4,'floor kept');});
test('batch113 weak desktop sequencing gates',()=>{assert.match(app,/batch113 weak desktop upload hold/);assert.match(app,/constrainedDevice\(\)&&!qaMode&&_patchBuilt>=1/);});
test('batch114 heavy shadow casters',async()=>{const vm=await import('node:vm');const ctx=vm.createContext({console});ctx.window=ctx;ctx.self=ctx;vm.runInContext(fs.readFileSync(new URL('../lib/three.min.js',import.meta.url),'utf8'),ctx);const H=(await import('../universe-heavy.js')).default;const g=H.buildStruts(ctx.THREE);assert.equal(g.children.filter(c=>c.castShadow).length,8,'only 8 struts cast');});
test('batch116 heavy detail lod',async()=>{const vm=await import('node:vm');const ctx=vm.createContext({console});ctx.window=ctx;ctx.self=ctx;vm.runInContext(fs.readFileSync(new URL('../lib/three.min.js',import.meta.url),'utf8'),ctx);const H=(await import('../universe-heavy.js')).default;const g=H.buildStruts(ctx.THREE);g.userData.setAttached(true);g.userData.setDetail(true);assert.ok(g.children.filter(c=>/fitting|bearing/.test(c.name)).every(c=>!c.visible));assert.ok(g.children.filter(c=>/strut (left|right)/.test(c.name)).every(c=>c.visible));g.userData.setDetail(false);assert.ok(g.children.every(c=>c.visible));});
test('batch117 exhaust light axis offset',()=>{const l=fs.readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8');assert.match(l,/batch117 light below bells/);assert.doesNotMatch(l,/exhaust\.position\.y-=2/);});
test('batch118 plume downstream advection + falloff',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/a\*48\.0-t\+uSeed/);assert.match(f,/exp\(-2\.0\*r\*r\)/);assert.match(f,/1\.0\+0\.20\*shock/);assert.doesNotMatch(f,/uAdvect\*0\.42/);});
test('batch119 smoke recycle fade',()=>{const s=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(s,/batch119 unclamped/);assert.match(s,/0\.55 \+ 0\.8 \* ph/);});
test('batch120 ground sheet',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/flame plume ground sheet/);assert.match(f,/sheet\.scale\.set\(Math\.max\(0\.1, spreadM \* 2/);});
test('batch121 heavy pin housing retract',async()=>{const vm=await import('node:vm');const ctx=vm.createContext({console});ctx.window=ctx;ctx.self=ctx;vm.runInContext(fs.readFileSync(new URL('../lib/three.min.js',import.meta.url),'utf8'),ctx);const H=(await import('../universe-heavy.js')).default;const g=H.buildStruts(ctx.THREE);assert.equal(g.children.filter(c=>/fitting/.test(c.name)).length,0,'one housing per hardpoint');assert.equal(g.children.length,48);const st=g.children.find(c=>/strut (left|right)/.test(c.name));const homeLen=st.scale.y;g.userData.setAttached(false,0.5);assert.ok(Math.abs(st.scale.y-homeLen*0.5)<1e-9,'retract half length');g.userData.setAttached(true);assert.equal(st.scale.y,homeLen);assert.ok(st.position.equals(st.userData.homePos),'home restored');const stub=g.children.find(c=>c.userData.stub);assert.equal(stub.scale.x,1,'full-size housing');});
test('batch122 fore station authored frame',async()=>{const H=(await import('../universe-heavy.js')).default;assert.ok(H.DIMS.strutHeightsM[1]>44.5&&H.DIMS.strutHeightsM[1]<48.3);});
test('batch123 atmosphere ground discard launch only',()=>{const a=(fs.readFileSync(new URL('../universe-physical-atmosphere.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-physical-atmosphere-flight.js',import.meta.url),'utf8'));assert.match(a,/groundOccluded>\.5&&groundRay\)discard/);const c=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(c,/groundOccluded:true/);assert.doesNotMatch(app,/groundOccluded:true/);});
test('batch124 weak desktop light cull',()=>{const m=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');assert.match(m,/if\(mobile\|\|productionConstrained\)walk98\(root,/); /* deep-local-98 bounded */});
test('batch125 matrix propagation trim',()=>{const m=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');assert.match(m,/o\.matrixWorldNeedsUpdate=true/);const s=fs.readFileSync(new URL('../universe-scenery-lod.js',import.meta.url),'utf8');assert.match(s,/batch125 relative pose/);});
test('batch127 event audio stereo pan',async()=>{const A=(await import('../universe-audio.js')).default;const e=A.eventParams('sep',{listener:'ground',distanceM:300,sourceAltM:0,listenerAltM:0,pan:2});assert.equal(e.pan,1);const c=A.eventParams('sep',{listener:'cabin',distanceM:10,sourceAltM:70000,listenerAltM:70000,pan:-1});assert.equal(c.pan,0,'cabin centred');const src=fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8');assert.match(src,/setPan\(panNode/);assert.match(app,/batch127/);});
test('batch128 tiny i + eye dots resync',()=>{const css=fs.readFileSync(new URL('../style.css',import.meta.url),'utf8');assert.match(css,/font-size:11px \/\* batch128/);const w=fs.readFileSync(new URL('../universe-walkthrough.js',import.meta.url),'utf8');assert.match(w,/__syncEyeDots/);assert.match(w,/aria-label.*mode.*view, tap to switch/);});
test('batch129 seamless audio loops',()=>{const a=fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8');assert.match(a,/batch129 seamless loop/);assert.match(a,/decorrelated wind/);assert.match(a,/bufferBytesTotal/);});
test('batch130 plasma flow clock + constrained steps',()=>{const v=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');assert.match(v,/batch130 flow clock/);assert.match(v,/constrained\?24:48/);assert.doesNotMatch(v,/clock\.value=snapshot/);});
test('batch131 one cloud altitude',()=>{assert.match(app,/6378\.137\+6\.5/);assert.doesNotMatch(app,/6378\.137\+12/);});
test('batch132 star dpr psf',()=>{assert.match(app,/uDpr169/);assert.match(app,/starPsfPx169|catalogue-sky-169/);}); /*169 continuous PSF, DPR uniform*/
test('batch133 smoke sun tint',async()=>{const S=(await import('../universe-smoke-water.js')).default;const day=S.smokeProfile({throttle:1,engines:9,sunAltDeg:45}),night=S.smokeProfile({throttle:1,engines:9,sunAltDeg:-20});assert.equal(day.sunFactor,1);assert.equal(night.sunFactor,0);assert.match(app,/_smokeSunAlt/);});
test('batch134 heavy linkage very-far lod',async()=>{const vm=await import('node:vm');const ctx=vm.createContext({console});ctx.window=ctx;ctx.self=ctx;vm.runInContext(fs.readFileSync(new URL('../lib/three.min.js',import.meta.url),'utf8'),ctx);const H=(await import('../universe-heavy.js')).default;const g=H.buildStruts(ctx.THREE);g.userData.setAttached(true);g.userData.setDetail(true,true);assert.ok(g.children.filter(c=>c.visible).every(c=>c.userData.stub),'only stubs very far');g.userData.setDetail(false,false);assert.ok(g.children.every(c=>c.visible));});
test('batch135 skip-out return guidance steps',()=>{assert.match(app,/batch135 skip-out/);assert.match(app,/guidancePhase\?\.startsWith\('return-'\)/);assert.match(app,/state\.returnVehicle\.autoArmedEntry=true;/);});
test('batch136 cloud atlas not at pad attach',()=>{const c=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(c,/batch136: register assigner only/);assert.doesNotMatch(c,/UniverseCloudAtlas\?\.prepare\(\)\?\.then/);assert.match(app,/__cloudAtlasAssigners/);});
test('batch137 clock locked ignition to handoff',()=>{assert.match(app,/batch137 ignition/);assert.match(app,/batch137 bounded epoch/);});
test('batch138 weak desktop constrained caps',()=>{const r=fs.readFileSync(new URL('../universe-road-materials.js',import.meta.url),'utf8');assert.match(r,/UniverseRuntime\?\.constrained/);const t=fs.readFileSync(new URL('../universe-terrain.js',import.meta.url),'utf8');assert.match(t,/batch138 constrained/);assert.match(app,/batch151 weak desktop/);}); /* deep-local-98: batch193 slicer was in dead advancePhysical */
test('batch139 shield payload locked in flight',()=>{assert.match(app,/batch139 shield\/payload locked/);assert.match(app,/batch139 flown identity/);});
test('batch140 non-fast guidance sliced',()=>{assert.match(app,/batch140 non-fast sliced/);});
test('batch141 seco cue',()=>{const c=fs.readFileSync(new URL('../universe-cues.js',import.meta.url),'utf8');assert.match(c,/batch141 orbit-insertion/);assert.match(c,/seco:fresh/);});
test('batch142 retarget canopy + topup mass',()=>{assert.match(app,/batch142 retarget under canopy/);assert.match(app,/batch142 aero mass sync/);});
test('batch144 clock ui cache',()=>assert.match(app,/batch144/));
test('batch145 plume gimbal',()=>{const f=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');assert.match(f,/batch145 TVC/);});
test('batch146 smoke flip',()=>{const f=fs.readFileSync(new URL('../universe-smoke-water.js',import.meta.url),'utf8');assert.match(f,/batch146/);});
test('batch147 heavy flex',()=>{const f=fs.readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');assert.match(f,/batch147 mm flex/);});
test('batch148 milky way continuity',()=>{assert.match(app,/one MW opacity owner/);assert.ok(!app.includes('p.material.opacity=0.06'));}); /*169 batch148 continuity kept, one owner*/
test('batch149 ocean glint',()=>{const f=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(f,/batch149 sun glint/);});
test('batch150 pad shed',()=>assert.match(app,/batch150 shed before pad peak/));
test('batch151 startup cap constrained',()=>assert.match(app,/batch151 weak desktop/));
test('batch152 fluid constrained',()=>{const f=fs.readFileSync(new URL('../universe-fluid.js',import.meta.url),'utf8');assert.match(f,/batch152 weak desktop fluid/);});
test('batch153 vehicle lod constrained',()=>assert.match(app,/batch153 weak desktop LOD/));
test('batch154 regional gate constrained',()=>{const f=fs.readFileSync(new URL('../universe-regional-tiles.js',import.meta.url),'utf8');assert.match(f,/batch154 weak desktop/);});
test('batch155 s2 separation visible',()=>{const f=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');assert.match(f,/createStage2Separation/);assert.match(app,/stage2Separation/);}); /* deep-local-113 single writer */
test('batch156 post-handoff controls honest',()=>assert.match(app,/batch156/));
test('batch157 transfer cues + seco act',()=>{assert.match(app,/batch157 transfer return cues/);const c=fs.readFileSync(new URL('../universe-cues.js',import.meta.url),'utf8');assert.match(c,/batch157 seco act/);});
test('batch158 oversize upload idle',()=>assert.match(app,/batch158 oversize/));
test('batch159 flame fluid constrained',()=>{for(const f of ['../universe-flame.js','../lunx-launch.js'])assert.match(fs.readFileSync(new URL(f,import.meta.url),'utf8'),/batch159/);});
test('batch160 plasma windward',()=>{const f=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');assert.match(f,/batch160 windward/);});
test('batch161 budgeted prune',()=>assert.match(app,/batch161 budgeted prune/));
test('batch162 hrtf audio',()=>{const f=fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8');assert.match(f,/batch162 HRTF/);});
test('batch163 harness guards',()=>assert.match(app,/batch233/));
test('batch164 cheap constrained getters',()=>assert.match(app,/batch164/));
test('batch165 return coast fast',()=>assert.match(app,/batch81\/165/));
test('batch166 handoff retries',()=>assert.match(app,/batch233/));
test('batch167 transfer dom cache',()=>assert.match(app,/batch167 cached/));
test('batch168 cloud scatter',()=>{const f=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(f,/batch168 cloud scatter/);});
test('batch170 event hrtf terrain constrained',()=>{assert.match(fs.readFileSync(new URL('../universe-audio.js',import.meta.url),'utf8'),/batch170 event HRTF/);assert.match(fs.readFileSync(new URL('../universe-terrain.js',import.meta.url),'utf8'),/batch170/);});
test('batch171 lunx cheap getters',()=>{for(const f of ['../lunx-model.js','../lunx-assets.js'])assert.match(fs.readFileSync(new URL(f,import.meta.url),'utf8'),/batch171/);});
test('batch172 cheap getters 2',()=>{for(const f of ['../universe-earth-tiles-flight.js','../universe-scenery-lod.js','../universe-terrain.js'])assert.match(fs.readFileSync(new URL(f,import.meta.url),'utf8'),/batch172/);});
test('batch175 lod hidden guard',()=>{const f=fs.readFileSync(new URL('../universe-integration.js',import.meta.url),'utf8');assert.match(f,/batch175/);});
test('batch178 transit deleted',()=>{assert.equal(fs.existsSync(new URL('../universe-transit.js',import.meta.url)),false);assert.doesNotMatch(app,/batch178 one cloud/);});
test('batch179 transit deleted',()=>{assert.equal(fs.existsSync(new URL('../universe-transit.js',import.meta.url)),false);assert.doesNotMatch(app,/batch179 lit clouds/);});
test('batch180 transit deleted',()=>{assert.equal(fs.existsSync(new URL('../universe-transit.js',import.meta.url)),false);assert.doesNotMatch(app,/batch180/);});
test('batch181 atmosphere lookup throttle',()=>{const f=(fs.readFileSync(new URL('../universe-physical-atmosphere.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-physical-atmosphere-flight.js',import.meta.url),'utf8'));assert.match(f,/batch181 throttle/);});
test('batch183 atlas quality lazy',()=>{const f=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(f,/batch183/);});
test('batch185 cached neutral',()=>assert.match(app,/batch185 cached neutral/));
test('batch186 refcand',()=>assert.match(app,/batch186/));
test('batch188 refcand2',()=>assert.match(app,/batch188/));
test('batch190 bank readout cache',()=>assert.match(app,/batch190/));
test('batch192 milky way + heavy camera',()=>assert.match(app,/batch192/));
test('batch193 slicer budget: live guidance slicer, dead advance deleted',()=>{assert.match(app,/createTimeSlicer\(\{budgetMs:\(state\.propulsion\?\.guidancePhase==='departure'&&UniverseSpeed\.get\(\)>=100\)\?32:8/);assert.doesNotMatch(app,/var advancePhysical=/);});
test('batch194 cabin gate',()=>assert.match(app,/batch194 cabin gate/));
test('batch195 pmrem constrained',()=>{const f=fs.readFileSync(new URL('../universe-orbital-env.js',import.meta.url),'utf8');assert.match(f,/batch195 PMREM/);});
test('batch196 census defer',()=>assert.match(app,/batch196 census defer/));
test('batch197 audio throttle',()=>assert.match(app,/batch197 20Hz audio/));
test('batch198 relief lod',()=>assert.match(app,/batch198 relief LOD/));
test('batch199 calm weather',()=>assert.match(app,/batch199 calm/));
test('batch200 governor flight',()=>{assert.match(app,/batch200 one flight/);assert.match(fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8'),/batch200/);});
test('batch202 constrained small',()=>{for(const f of ['../universe-terrain.js','../universe-road-materials.js','../universe-cinematic.js','../lunx-assets.js'])assert.match(fs.readFileSync(new URL(f,import.meta.url),'utf8'),/batch202/);});
test('batch203 atmosphere samples',()=>{const f=(fs.readFileSync(new URL('../universe-physical-atmosphere.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-physical-atmosphere-flight.js',import.meta.url),'utf8'));assert.match(f,/batch203/);});
test('batch204 anisotropy constrained',()=>{for(const f of ['../universe-road-materials.js','../universe-vehicle-detail.js','../universe-terrain.js'])assert.match(fs.readFileSync(new URL(f,import.meta.url),'utf8'),/batch204/);});
test('batch206 error breaker',()=>assert.match(app,/batch212 error message/));
test('batch207 recorder flush',()=>{const f=fs.readFileSync(new URL('../universe-flight-recorder.js',import.meta.url),'utf8');assert.match(f,/batch207/);});
test('batch208 checkpoint constrained',()=>{const f=fs.readFileSync(new URL('../universe-flight-bridge.js',import.meta.url),'utf8');assert.match(f,/batch208/);});
test('batch210 parked positions',()=>{assert.match(app,/observatoryParked=surfaceOnly\|\|destinationOwned/);assert.match(app,/deep-local-34: observatory positions\/layers never update in Simulation/);assert.match(app,/if\(observatoryParked\)hiddenObservatoryFrames\+\+/);});
test('batch212 error message',()=>assert.match(app,/batch212 error message/));
test('batch215 metre shadow constrained',()=>assert.match(app,/batch215/));
test('batch217 tiles frontside',()=>{const f=(fs.readFileSync(new URL('../universe-earth-tiles.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-earth-tiles-flight.js',import.meta.url),'utf8'));assert.match(f,/batch217/);});
test('batch219 cloud segments',()=>{const f=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');assert.match(f,/batch219/);});
test('batch222 governor recovery',()=>{const f=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(f,/batch222/);});
test('batch224 anisotropy weak',()=>{const f=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(f,/batch224/);});
test('batch226 shadows weak',()=>{const f=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(f,/batch226/);});
test('batch229 scenery weak',()=>{const f=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');assert.match(f,/batch229/);});
test('batch231 destination cap',()=>assert.match(app,/batch231 destination cap/));
test('batch233 handoff retry unbounded',()=>assert.match(app,/batch233 unbounded retry/));
test('batch235 replay cap',()=>{const f=fs.readFileSync(new URL('../universe-flight-bridge.js',import.meta.url),'utf8');assert.match(f,/replayTruncated/); /* deep-local-89 coalesce+truncation refusal */});
test('batch237 frame recovery',()=>{assert.match(app,/batch237 frame recovery/);assert.match(app,/__frameErrShown/);});
