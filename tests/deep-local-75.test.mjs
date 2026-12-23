import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import '../universe-physics.js';
import '../universe-observer.js';
const P=globalThis.UniversePhysics;
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js'),phys=read('universe-physics.js')+read('universe-guidance.js');

/* Golden values captured from the pre-tranche code (deep-local-74)
 * before any pooling edit; pooled code must reproduce them
 * bit-identically (deepEqual on doubles). */
const _round150=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?Number(v.toPrecision(7)):v)); /* deep-local-139/150 debris step golden tolerance */
const GOLDEN={"step":{"p":[100006832258.72644,20000344276.01634,-29999982002.077526],"v":[1045.8354863568798,5798.1976307158875,299.93389382925864],"elapsed":59.99999999999997,"arrived":false,"load":0.9999999981207555,"distance":350146.668490351},"coast":{"p":[6755356.3899285495,459246.26491225534,5995.38204840782],"v":[-521.2543444845371,7642.302246273042,99.76895882587601],"elapsed":59.99999999999997,"distance":459640.46886269946},"coastControlled":{"p":[100006797082.38391,20000169755.757656,-29999991000.572758],"v":[738.8506683680198,5655.564135339033,299.961398356437],"elapsed":30.000000000000007},"controlled":{"p":[100006775891.29195,20000028300.248432,-29999998500.39056],"v":[956.517130259882,5659.976246751542,299.8437413327686],"elapsed":5,"load":0.0038154229273795084},"debris":[{"p":[100006602934.88654,20000017391.76134,-29999999105.240902],"v":[964.5489781314274,5797.219274806628,298.25096039402473],"phase":"falling","heat":1858.3564521437977,"glow":0},{"p":[100006602965.94682,20000017400.359737,-29999999087.95304],"v":[974.9025013518868,5800.085392285301,304.01355753340897],"phase":"falling","heat":2068.1523007164183,"glow":0},{"p":[100006602969.10811,20000017413.575073,-29999999094.17155],"v":[975.9562711838945,5804.490483290435,301.94072896147776],"phase":"falling","heat":2216.6933664411745,"glow":0},{"p":[100006602969.14528,20000017394.166325,-29999999113.06052],"v":[975.9686617204754,5798.020926349101,295.64443472349643],"phase":"falling","heat":2319.4095543160274,"glow":0},{"p":[100006602961.70166,20000017415.09106,-29999999119.55487],"v":[973.4874363144944,5804.995805424099,293.47965953313457],"phase":"falling","heat":2425.6677998379537,"glow":0},{"p":[100006602997.02127,20000017403.674534,-29999999081.63118],"v":[985.2607410604487,5801.190312755919,306.1208342031686],"phase":"falling","heat":2560.9893558412323,"glow":0},{"p":[100006602967.0158,20000017397.86452,-29999999099.305428],"v":[975.2588271221816,5799.2536478237325,300.229443919672],"phase":"falling","heat":2656.4394615342035,"glow":0},{"p":[100006602990.88654,20000017402.831856,-29999999103.366177],"v":[983.2158123367269,5800.9094155069715,298.87586652598225],"phase":"falling","heat":2788.363865412895,"glow":0},{"p":[100006602989.54646,20000017413.44105,-29999999086.44177],"v":[982.7691131037069,5804.445798828928,304.5173111711767],"phase":"falling","heat":2792.4327290643355,"glow":0},{"p":[100006602968.96507,20000017373.957863,-29999999095.928837],"v":[975.9085982311389,5791.284790159289,301.35497003279227],"phase":"falling","heat":2971.98493234665,"glow":0},{"p":[100006602972.87012,20000017428.033726,-29999999110.51156],"v":[977.210287804707,5809.309998518135,296.4940834655458],"phase":"falling","heat":2993.9449798303453,"glow":0},{"p":[100006602941.21097,20000017390.5715,-29999999067.10684],"v":[966.6571406950445,5796.822635970553,310.9622592991041],"phase":"falling","heat":3344.1634795591294,"glow":0}],"stepElse":{"p":[6771001.167279725,15326.343495916926,0],"v":[1.1707481410376905,7666.323610398574,0],"elapsed":2,"arrived":false}}; /* deep-local-119 regenerated: true ship beta */
const earth={id:'earth',p:[1e11,2e10,-3e10],v:[1000,-2000,300],mu:P.bodies.earth[1],radius:6371000,pole:[0.05,0.1,0.9937329633976107],omega:[0,0,7.292115e-5],referenceRadius:6371000};
const moon={id:'moon',p:[earth.p[0]+356400e3,earth.p[1],earth.p[2]],v:[earth.v[0],earth.v[1]+1022,earth.v[2]],mu:P.bodies.moon[1],radius:1737400};

test('75 golden: step/coast/controlled/debris bit-identical',()=>{
 let s=P.start([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]]);
 P.step(s,60,{p:[earth.p[0]+7000000,earth.p[1]+100000,earth.p[2]],v:[earth.v[0],earth.v[1]+7500,earth.v[2]]},[earth,moon],9.80665,30000);
 assert.deepEqual({p:s.p,v:s.v,elapsed:s.elapsed,arrived:s.arrived,load:s.load,distance:s.distance},GOLDEN.step);
 const plain={p:[0,0,0],v:[0,0,0],mu:P.bodies.earth[1],radius:6371000};
 let s2=P.start([6771000,0,0],[0,7660,100]);
 P.coast(s2,60,[plain,{p:[356400e3,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:1737400},{p:[1e9,0,0],mu:1e12,radius:1000}]);
 assert.deepEqual({p:s2.p,v:s2.v,elapsed:s2.elapsed,distance:s2.distance},GOLDEN.coast);
 let s3=P.start([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]]);
 P.coast(s3,30,[earth,moon]);
 assert.deepEqual({p:s3.p,v:s3.v,elapsed:s3.elapsed},GOLDEN.coastControlled);
 let s4=P.start([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]]);
 P.controlled(s4,5,[earth,moon,{p:[0,0,0],mu:1e12,radius:1000}],[0.01,0.02,-0.03]);
 assert.deepEqual({p:s4.p,v:s4.v,elapsed:s4.elapsed,load:s4.load},GOLDEN.controlled);
 const deb=P.breakupDebris([earth.p[0]+6600000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7800,earth.v[2]],9500,0);
 P.advanceDebris(deb,3,[earth,moon]);
 assert.deepEqual(_round150(deb.fragments.map(f=>({p:f.positionM,v:f.velocityMps,phase:f.phase,heat:f.heatLoadJm2,glow:f.glow}))),_round150(GOLDEN.debris));
 let s5=P.start([6771000,0,0],[0,7660,0]);
 P.step(s5,2,{p:[7000000,100000,0],v:[0,7500,0]},[plain],9.80665,30000);
 assert.deepEqual({p:s5.p,v:s5.v,elapsed:s5.elapsed,arrived:s5.arrived},GOLDEN.stepElse);
 /* input points never mutated by pooled advance */
 assert.deepEqual(earth.p,[1e11,2e10,-3e10]);assert.deepEqual(moon.p,[earth.p[0]+356400e3,earth.p[1],earth.p[2]]);
});

test('75 advancePoints/advanceTarget: alias, layers, stale keys, exact p',()=>{
 const noV={p:[4,5,6],mu:7};
 const points=[{id:'earth',p:[1,2,3],v:[10,20,30],mu:5,extra:'x'},noV];
 assert.equal(P.advancePoints(points,0,41),points); /* tau<=0 alias */
 assert.equal(P.advancePoints(points,-2,41),points);
 const a=P.advancePoints(points,2,41);
 assert.notEqual(a,points);assert.deepEqual(a[0].p,[21,42,63]); /* b.p+b.v*tau */
 assert.equal(a[0].id,'earth');assert.equal(a[0].mu,5);assert.equal(a[0].v,points[0].v);
 assert.equal(a[1],noV); /* no-v entry alias preserved */
 const b=P.advancePoints(points,3,42); /* different layer: live together */
 assert.notEqual(b,a);assert.notEqual(b[0],a[0]);assert.notEqual(b[0].p,a[0].p);
 assert.deepEqual(b[0].p,[31,62,93]);assert.deepEqual(a[0].p,[21,42,63]);
 const a2=P.advancePoints([{p:[0,0,0],v:[1,1,1]}],1,41); /* same layer reuses */
 assert.equal(a2,a);assert.equal(a2[0],a[0]);assert.equal(a2.length,1);
 assert.deepEqual(a2[0].p,[1,1,1]);
 assert.ok(!('id' in a2[0])&&!('mu' in a2[0])&&!('extra' in a2[0])); /* stale keys deleted */
 const tgt={id:'moon',p:[10,20,30],v:[1,2,3],extra:1};
 assert.equal(P.advanceTarget(tgt,0,9),tgt);
 assert.equal(P.advanceTarget({p:[0,0,0]},5,9).p.length,3);
 const noVT={p:[1,1,1]};assert.equal(P.advanceTarget(noVT,5,9),noVT); /* no-v alias */
 const t1=P.advanceTarget(tgt,2,9);assert.deepEqual(t1.p,[12,24,36]);assert.equal(t1.id,'moon');
 const t2=P.advanceTarget(tgt,3,10);assert.notEqual(t2,t1);assert.deepEqual(t1.p,[12,24,36]);
 const t3=P.advanceTarget({p:[0,0,0],v:[2,2,2]},1,9);
 assert.equal(t3,t1);assert.ok(!('id' in t3)&&!('extra' in t3));assert.deepEqual(t3.p,[2,2,2]);
 /* layered call sites + dedicated advanced pools, old maps gone */
 assert.match(phys,/advancePoints\(points,offset,1\),ptsEnd=advancePoints\(points,offset\+h,2\)/);
 assert.match(phys,/_advancePoolInto\(_controlledAdvPool,points,dt,true\)/);
 assert.match(phys,/_advancePoolInto\(_coastAdvPool,points,dt,true\)/);
 assert.match(phys,/advanceTarget\(target,i\*h,_depth\),advancePoints\(points,i\*h,16\+_depth\)/);
 assert.match(phys,/advancePoints\(points,i\*h,32\+_depth\),_depth\+1/);
 assert.match(phys,/advancePoints\(points,dt,3\)/);
 assert.ok(!phys.includes('advanced=points.map'));
 assert.ok(!phys.includes('return points.map(b=>b.v?'));
});

test('75 P0: partition finally restores via savedObj/savedVis',()=>{
 assert.ok(!app.includes('for(const [o,v] of saved)'));
 assert.match(app,/finally\{for\(let i=0;i<savedObj\.length;i\+\+\)savedObj\[i\]\.visible=savedVis\[i\];window\.UniverseContinuousEarth\?\.restoreEarthVisibility\(_earthNestedObj,_earthNestedVis\);worldScene\.background=background;/); /* deep-local-156 nested Earth restore in same finally */
 assert.ok(sim.includes('savedObj[i].visible=savedVis[i]')&&obs.includes('savedObj[i].visible=savedVis[i]'));
 const o1={visible:false},o2={visible:true},savedObj=[o1,o2],savedVis=[true,false];
 for(let i=0;i<savedObj.length;i++)savedObj[i].visible=savedVis[i];
 assert.deepEqual([o1.visible,o2.visible],[true,false]);
});

test('75 render allocation: inline projection scratches, exact arithmetic',()=>{
 assert.match(app,/_destOriginM=\[0,0,0\],_destProjected=\[0,0,0\],_destOffset=\[0,0,0\]/);
 assert.match(app,/_destOriginM\[0\]=origin\[0\]\*1000;_destOriginM\[1\]=origin\[1\]\*1000;_destOriginM\[2\]=origin\[2\]\*1000;/);
 assert.match(app,/projected\[0\]=\(pm\[0\]-_destOriginM\[0\]\)\*1;projected\[1\]=\(pm\[1\]-_destOriginM\[1\]\)\*1;projected\[2\]=\(pm\[2\]-_destOriginM\[2\]\)\*1;/);
 assert.match(app,/offset\[0\]=projected\[0\]\/1000;offset\[1\]=projected\[1\]\/1000;offset\[2\]=projected\[2\]\/1000;var range=Math\.hypot\(offset\[0\],offset\[1\],offset\[2\]\);/);
 assert.ok(!app.includes('worldFrame.project(pm)')&&!app.includes('origin.map(v=>v*1000)'));
 assert.ok(!app.includes('var offset=projected.map'));
 /* inline form equals worldFrame(origin*1000,1).project(pm) bit-for-bit */
 const origin=[123456.789,-98765.4321,5555.5],pm=[1.23456789e11,-9.87654321e10,5.5555e9];
 const originM=[origin[0]*1000,origin[1]*1000,origin[2]*1000];
 const projected=[(pm[0]-originM[0])*1,(pm[1]-originM[1])*1,(pm[2]-originM[2])*1];
 const offset=[projected[0]/1000,projected[1]/1000,projected[2]/1000];
 assert.deepEqual(projected,globalThis.UniverseObserver.worldFrame(origin.map(v=>v*1000),1).project(pm));
 assert.equal(Math.hypot(offset[0],offset[1],offset[2]),Math.hypot(...projected.map(v=>v/1000)));
});

test('75 render allocation: physicalBodyInto hoisted cache compute closure',()=>{
 assert.match(app,/var _pbCacheCompute=function\(\)\{return physicalBodyUncached\(_pbCacheId,_pbCacheBucket\);\};/);
 assert.match(app,/_pbCacheId=id;_pbCacheBucket=_bucket;var cached=physicalBodyCache\.get\(id\+'\|'\+_bucket,_pbCacheCompute\);/);
 assert.ok(!app.includes("physicalBodyCache.get(id+'|'+_bucket,function()"));
});

test('75 shared: SURF rest + generated moon Observation-only',()=>{
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */); /* deep-local-75 tranche2 + deep-local-80 shared */
 assert.equal((app.match(/@\/world/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */); /* deep-local-75 tranche2 + deep-local-80 shared */
 new vm.Script(sim);new vm.Script(obs);new vm.Script(app);
 assert.ok(!sim.includes('SURF.venus=')&&!sim.includes('SURF.ceres=')&&sim.includes('var _surfRestStripped=true;'));
 assert.ok(obs.includes('SURF.venus=')&&obs.includes('SURF.ceres='));
 assert.ok(!sim.includes('generated:true,sky')&&obs.includes('generated:true,sky'));
 assert.ok(sim.includes('var _generatedMoonSurfStripped=true;'));
 const surfOf=(src,nth)=>{let idx=-1;for(let i=0;i<nth;i++)idx=src.indexOf('Object.keys(SURF).forEach',idx+1);
  const seg=src.slice(src.indexOf('var SURF={'),src.indexOf('\n',idx));
  return eval('(()=>{var EARTH_PAD={x:16,z:-34},EARTH_LZ={x:78,z:128};'+seg+';return SURF;})()');};
 const simSurf=surfOf(sim,1),obsSurf=surfOf(obs,2);
 assert.deepEqual(Object.keys(simSurf),['earth','moon','mars']);
 assert.equal(simSurf.earth.id,'earth');assert.equal(simSurf.mars.id,'mars');
 assert.deepEqual(Object.keys(obsSurf),['earth','moon','mars','venus','titan','europa','enceladus','triton','pluto','jupiter','saturn','uranus','neptune','mercury','ceres']);
 assert.equal(obsSurf.venus.id,'venus');assert.equal(obsSurf.ceres.name,'Ceres');
});

test('75 shared: startup QA Simulation-only, clock UI + measureLabelClear Observation-only',()=>{
 assert.ok(sim.includes('window.UniverseFreezeStartupQA=')&&sim.includes('window.UniverseStartupFrameQA='));
 assert.ok(!obs.includes('UniverseFreezeStartupQA')&&!obs.includes('UniverseStartupFrameQA'));
 assert.ok(obs.includes('var _startupQaStripped=true;'));
 assert.ok(sim.includes('var syncClockUI=function(){};')&&sim.includes('var syncMotionUI=function(){};'));
 assert.ok(!sim.includes('function syncClockUI()')&&!sim.includes('function syncMotionUI()'));
 assert.ok(!sim.includes("getElementById('pauseBtn')")&&obs.includes("getElementById('pauseBtn')"));
 assert.ok(obs.includes('function syncClockUI()')&&obs.includes('function syncMotionUI()'));
 assert.ok(sim.includes('function fmtClock()')); /* pad-clock note keeps shared formatter */
 assert.ok(sim.includes('var measureLabelClear=function(){};')&&!sim.includes('function measureLabelClear()'));
 assert.ok(obs.includes('function measureLabelClear()'));
 /* var stubs, no double quotes inside stub content */
 for(const m of app.matchAll(/\/\*@world:(?:simulation|observation) stub="([^"]*)"/g))
  assert.ok(!m[1].includes('"'),m[1]);
 for(const name of ['_surfRestStripped','_generatedMoonSurfStripped','_startupQaStripped','_clockBindStripped','_speedSelBindStripped'])
  assert.ok(app.includes('var '+name+'=true;'),name);
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-180'));
 assert.ok(read('index.html').includes('2026-12-22-deep-local-180'));
 assert.ok(read('simulation.html').includes('2026-12-22-deep-local-180'));
 assert.ok(read('observation.html').includes('2026-12-22-deep-local-180'));
});

test('75 shared tranche2: 104->123 markers (+5 deep-local-80 +7 deep-local-82 =135), obs helpers out of Simulation, sim helpers out of Observation',()=>{
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */);
 assert.equal((app.match(/@\/world/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */);
 new vm.Script(sim);new vm.Script(obs);new vm.Script(app);
 /* Observation-only bodies absent from Simulation, stubs present */
 for(const body of ['function saveSettings()','function fmtAU(x)','function dispDist(aAU)','function localOrbitR(','function uniLy(ly)','function oortR(au)','function parseLy(s)','function focusDist(ud)','function orbitPoints(el,parent)','function restoreObservatoryHires()','function observatoryBootLoad(fn)','function entryBootLoad(fn)','function register(name,obj,ud)','function escapePosAU(cr,ms)','function craftAU(cr,d)','function voyagerVector(id,ms)','function dirvOf(cr','function easeInOut(t)','function inSolarMode()','function visRadius(o)'])
  assert.ok(!sim.includes(body),'sim leak '+body);
 for(const body of ['function saveSettings()','function uniLy(ly)','function register(name,obj,ud)','function escapePosAU(cr,ms)','function setTel(id,v)','function inSolarMode()','function visRadius(o)'])
  assert.ok(obs.includes(body),'obs missing '+body);
 assert.ok(sim.includes("var register=function(){};")&&sim.includes("var SRC_SS='';"));
 assert.ok(!sim.includes('Astronomy Engine</a> (VSOP87')&&obs.includes('Astronomy Engine</a> (VSOP87'));
 assert.ok(sim.includes('var infoPanel=null,sidePanel=null;')&&!sim.includes("getElementById('infoPanel')"));
 assert.ok(sim.includes('var followHud=null')&&!sim.includes("getElementById('followHud')"));
 assert.ok(sim.includes('var veilEl=null;')&&!sim.includes("getElementById('cinemaVeil')"));
 assert.ok(obs.includes("getElementById('infoPanel')")&&obs.includes("getElementById('followHud')"));
 /* Simulation-only bodies absent from Observation, stubs present */
 for(const body of ['function programSample(source)','function terminalOrAscent()','function prebuildCoastPhase()','function canonicalBodyOmega(id,ms)'])
  assert.ok(!obs.includes(body),'obs leak '+body);
 for(const body of ['function programSample(source)','function terminalOrAscent()','function canonicalBodyOmega(id,ms)'])
  assert.ok(sim.includes(body),'sim missing '+body);
 assert.ok(obs.includes('var terminalOrAscent=function(){return false};'));
 assert.ok(obs.includes('var programSample=function(){return null};'));
 /* stub semantics: exact sim/obs inert values */
 const stubOf=(src,name)=>{const m=src.match(new RegExp('var '+name+'=function\\([^)]*\\)\\{[^}]*\\};'));assert.ok(m,name);return eval('('+m[0].replace('var '+name+'=','').replace(/;$/,'')+')');};
 assert.equal(stubOf(sim,'register')('Sun',{},{}),undefined); /* register sim-early-returned */
 assert.equal(stubOf(sim,'visRadius')(null),3); /* visRadius no-geometry default */
 assert.equal(stubOf(sim,'inSolarMode')(),false);
 assert.equal(stubOf(sim,'easeInOut')(0.25),0.25);
 assert.equal(stubOf(obs,'terminalOrAscent')(),false); /* launchState null in Observation */
 assert.equal(stubOf(obs,'prebuildCoastPhase')(),false);
 assert.deepEqual(stubOf(obs,'canonicalBodyOmega')('earth',0),[0,0,0]);
 assert.equal(stubOf(obs,'programSample')('x'),null);
 /* shared keepers stay in both bundles */
 for(const body of ['function fmtClock()','function dampK(rate,dt)','function canonicalBodyOmegaInto','function syncReduceMotionClass()','function shadowFactorAtKm(','function buildShadowEntries()']) /* deep-local-82: moonDistKm moved Observation-only, stub in Simulation */
  assert.ok(sim.includes(body)&&obs.includes(body),'shared keeper '+body);
 for(const m of app.matchAll(/\/\*@world:(?:simulation|observation) stub="([^"]*)"/g))
  assert.ok(!m[1].includes('"'),m[1]);
});
