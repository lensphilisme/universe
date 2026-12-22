import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-54 marker tranche: other-world code stripped to stubs',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js'),build=read('tools/build-entries.mjs');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */) /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE markers */ /* deep-local-65 tranches */ /* deep-local-61 tranches */;
 assert.equal((app.match(/@\/world/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */) /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE markers */ /* deep-local-73 */ /* deep-local-65 tranches */ /* deep-local-61 tranches */;
 assert.ok(build.includes('function filterApp')&&build.includes('unbalanced @world'));
 for(const b of [sim,obs]){assert.ok(!b.includes('@world:')&&!b.includes('@/world'));new vm.Script(b);} // bundles parse
 // Simulation bundle: no observatory catalogue/builders, stubs keep names
 for(const s of ['EXOPLANET VIEW','Andromeda Galaxy (M31)\',ra','var EXO_SYSTEMS=[{','var NEARBY_STARS=[{','var COSMIC=[{'])assert.ok(!sim.includes(s),s);
 for(const s of ['var CRAFT_CATALOG=[]','var exoGroup=null','function showExoSystem(){}','function updateLayerFades(){}'])assert.ok(sim.includes(s),s);
 assert.ok(sim.includes('function lcContinueDragon(st){')); // own code kept
 // Observation bundle: no launch handoff/window/map bodies, stubs keep names
 for(const s of ['function lcContinueDragon(st){','batch53 idempotent latch','function lcShowWindowChoice(win){'])assert.ok(!obs.includes(s),s);
 for(const s of ['function lcContinueDragon(){return false}','function lcMoonWindowData(){return null}'])assert.ok(obs.includes(s),s);
 assert.ok(obs.includes('function showExoSystem(id,fly){')&&obs.includes('var DESTS=[')); // own code kept (162: bundle comments stripped, anchor on code)
 // Next tranches: SGP4/TLE + observation teleport/land out of Simulation
 for(const s of ['celestrak.org','twoline2satrec','observation bypass (owner','function observationTeleport(to,opts){'])assert.ok(!sim.includes(s),s);
 for(const s of ['var SGP={recs:{},live:false,issAlt:null,issVel:null}','function sgpOffset(){return null}','function observationTeleport(){return false}','function observationLand(){return false}'])assert.ok(sim.includes(s),s);
 assert.ok(obs.includes('celestrak.org')&&obs.includes('function observationTeleport(to,opts){')); // own code kept
 // Next tranche: launch return-preview + audio out of Observation
 for(const s of ['UniverseAudio.createEngine','function lcAudioFrame(st,sources,simT){','function lcReturnPreview(){\n var el'])assert.ok(!obs.includes(s),s);
 for(const s of ['function lcReturnPreview(){}','var lcAudioEngine=null,lcAudioLoading=false','function lcAudioFrame(){}','function lcThump(){}','function lcBoomCheck(){}'])assert.ok(obs.includes(s),s);
 assert.ok(sim.includes('function lcAudioFrame(st,sources,simT){')&&sim.includes('UniverseAudio.createEngine')); // own code kept
 // Tranches 7-12: belts/eclipse, telemetry, info/fly, catalogue/renderSide, resetView, observer transit out of Simulation
 for(const s of ['belt(2200','function updateTelemetry(){if','infoType','Astronomical Events','function startObserverTransit(from','function resetView(){if','function flyToObject(obj'])assert.ok(!sim.includes(s),s);
 for(const s of ['var beltPts=[]','var eclipseState=function(){return{active:null,next:null}}','var showInfo=function(){}','var renderSide=function(){}','var startObserverTransit=function(){return false}','var resetView=function(){}'])assert.ok(sim.includes(s),s);
 assert.ok(obs.includes('function renderSide(){')&&obs.includes('function startObserverTransit(from')); // own code kept
 // Tranches 13-15: physical transfer + launch entry/update/lc bindings out of Observation
 for(const s of ['function startPhysicalTransfer(to','function updateLaunch(dt){',"lcBind('lcIgnite'"])assert.ok(!obs.includes(s),s);
 for(const s of ['var startPhysicalTransfer=function(){return false}','var updateLaunch=function(){}','var startLaunch=function(){}','var enterLaunchPad=function(){}','var lcFuelPlanSync=function(){}'])assert.ok(obs.includes(s),s);
 assert.ok(sim.includes('function startPhysicalTransfer(to')&&sim.includes('function updateLaunch(dt){')); // own code kept
 assert.ok(obs.includes('var launchClockStep=function')&&obs.includes('var launchTelemetry=')) /* deep-local-64 stub */; // shared clock/telemetry kept
 assert.ok(sim.length<app.length-140000,'sim bundle shrinks: '+sim.length+' vs '+app.length);
 assert.ok(obs.length<app.length-180000,'obs bundle shrinks: '+obs.length+' vs '+app.length);
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-177'));
});
test('deep-local-54 lcFuelPlan never undefined/throws without Vehicles',()=>{
 const app=read('app.js');
 const start=app.indexOf('function lcSpacecraft()'),end=app.indexOf('function lcDeclareTopUp',start);
 assert.ok(start>=0&&end>start);
 const ctx=vm.createContext({console});ctx.window=ctx;
 vm.runInContext(app.slice(start,end),ctx); // no UniverseVehicles/Draco loaded
 const plan=ctx.lcFuelPlan(10000,1000,'mars');
 assert.equal(plan.fuelKg,10000);assert.equal(plan.dryKg,9500);assert.equal(plan.flownMassKg,19500);
 assert.ok(Math.abs(plan.dvMps-2116)<5,'dv '+plan.dvMps);assert.equal(plan.sufficient,false);
 const moon=ctx.lcFuelPlan(0,12519,'moon');
 assert.ok(Math.abs(moon.requiredDvMps-3132)<2,'moon dv '+moon.requiredDvMps);
 assert.ok(moon.requiredFuelKg>=18042&&moon.requiredFuelKg<=18044,'moon required '+moon.requiredFuelKg);
 assert.equal(ctx.lcFuelPlan(moon.requiredFuelKg,12519,'moon').sufficient,true);
 const nominal=ctx.lcFuelPlan(1000,12519,'earth');
 assert.equal(nominal.flownMassKg,12519);assert.equal(nominal.dryKg,11519);assert.equal(nominal.kitKg,0);
 // Vehicles present but inventory throws on small capsule: fallback, no crash
 ctx.UniverseVehicles={get:()=>({id:'crew-dragon',dryFloorKg:9500,ispS:300,thrustN:1600,thrusterCount:4,thrustPerThrusterN:400}),
  plan:()=>{throw new RangeError('Invalid Dragon wet mass')}};
 assert.equal(ctx.lcFuelPlan(10000,1000,'mars').fuelKg,10000);
});
test('deep-local-54 walkthrough cards survive missing physics module',()=>{
 const wt=read('universe-walkthrough.js');
 assert.ok(wt.includes('root.UniversePhysics?.heatShield'));
});
test('deep-local-54 absent-DOM guards + picker lock order',()=>{
 const app=read('app.js');
 assert.ok(app.indexOf('return openSimDestinationChooser()')<app.indexOf("if(window.__UNIVERSE_ENTRY_LOCK==='simulation')return false; /* deep-local-26 */"));
 assert.ok(!app.includes("document.getElementById('revBtn').disabled"));
 assert.ok(!app.includes("document.getElementById('flHudTxt').textContent"));
 assert.ok(!/[^&]ov\.hidden=false/.test(app.replace(/ov&&\(ov\.hidden=false\)/g,'')));
});
test('deep-local-54 audit P0/P1 captured-var absent DOM: syncMotionUI/syncClockUI/closeSearch',()=>{
 // Simulation removes controlsBar (pauseBtn/motionStatus/elapsedCtr/simClock)
 // and topstack (searchBar/searchInput/searchRes), so the captured vars are
 // null there. syncMotionUI/syncClockUI run at boot + on clock ticks and
 // closeSearch runs on every pointerdown tap: none may deref a null capture.
 const simHtml=read('simulation.html');
 for(const id of ['pauseBtn','motionStatus','elapsedCtr','searchInput','searchRes','searchBar'])
  assert.ok(!simHtml.includes(`id="${id}"`),id+' absent in Simulation');
 const fakeEl=()=>{const el={textContent:'',title:'',innerHTML:'',attrs:{},removed:[],toggled:{},
  classList:{remove:c=>el.removed.push(c),toggle:(c,on)=>{el.toggled[c]=on}},
  setAttribute:(k,v)=>{el.attrs[k]=v},getAttribute:k=>el.attrs[k]??null,
  removeAttribute:k=>{delete el.attrs[k]}};return el};
 const extract=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);
  assert.ok(a>=0&&b>a,start);return src.slice(a,b)};
 for(const file of ['app.js','simulation-app.js','observation-app.js']){
  const src=read(file);
  const code=(file==='simulation-app.js'
   ? 'var closeSearch=function(){searchItems=[];searchActive=-1};/* deep-local-61 search stripped from Simulation, inert stub */'
   : extract(src,'function closeSearch()','\nfunction gotoSearchResult'))
   +(file==='simulation-app.js'
   ? 'var syncMotionUI=function(){};var syncClockUI=function(){};/* deep-local-75 clock UI Observation-only, inert stubs in Simulation */'
   : extract(src,'function syncMotionUI()','\nif(pauseBtn)pauseBtn.onclick')
   +extract(src,'function syncClockUI()',file==='app.js'?'\n/*@world:observation':'\nvar ray=new THREE.Raycaster()' /*162 code anchor: bundle comments stripped*/));
  const ctx=vm.createContext({console,
   document:{getElementById:()=>null,activeElement:null},
   fmtClock:()=>'2026-12-19 12:00:00 UTC',fmtShortDate:()=>'Dec 19',
   speedLabel:()=>'1×',speedLabelOf:v=>v+'×',eclipseState:()=>({active:null}),
   solarGroup:{visible:false},
   S:{clock:{simMs:Date.UTC(2026,11,19,12),speed:86400,paused:false,dirSign:1},view:{mode:'solar'}}, /* deep-local-65 UniverseState */
   loadSimMs:Date.UTC(2026,11,18),
   hintEl:null,simClockEl:null,clockBadge:null,eclipseBanner:null,
   pauseBtn:null,motionEl:null,elapsedEl:null,searchRes:null,searchInput:null,
   searchItems:[{btn:null}],searchActive:2});
  vm.runInContext(code,ctx);
  // All captured vars absent (Simulation): no throw, search state still resets
  assert.doesNotThrow(()=>{ctx.syncMotionUI();ctx.syncClockUI();ctx.closeSearch()});
  assert.equal(ctx.searchItems.length,0);assert.equal(ctx.searchActive,-1);
  // Partially absent: each capture guarded independently (Observation
  // body; Simulation stubs are inert no-ops since deep-local-75)
  if(file==='simulation-app.js'){assert.doesNotThrow(()=>{ctx.syncMotionUI();ctx.syncClockUI()});continue;}
  ctx.pauseBtn=fakeEl();ctx.motionEl=null;
  assert.doesNotThrow(()=>ctx.syncMotionUI());assert.equal(ctx.pauseBtn.textContent,'⏸');
  ctx.pauseBtn=null;ctx.motionEl=fakeEl();
  assert.doesNotThrow(()=>ctx.syncMotionUI());
  assert.equal(ctx.motionEl.attrs['aria-label'],'Running at 1×');
  ctx.searchRes=fakeEl();ctx.searchInput=null;ctx.searchItems=[1];ctx.searchActive=0;
  assert.doesNotThrow(()=>ctx.closeSearch());
  assert.equal(ctx.searchItems.length,0);if(file!=='simulation-app.js')assert.deepEqual(ctx.searchRes.removed,['show']); /* deep-local-61 sim stub has no search DOM */
  ctx.searchRes=null;ctx.searchInput=fakeEl();
  assert.doesNotThrow(()=>ctx.closeSearch());
  if(file!=='simulation-app.js')assert.equal(ctx.searchInput.attrs['aria-expanded'],'false');
  // Present DOM (Observation) behavior unchanged
  ctx.pauseBtn=fakeEl();ctx.motionEl=fakeEl();ctx.elapsedEl=fakeEl();
  ctx.S.clock.paused=true;ctx.syncMotionUI();ctx.syncClockUI();
  assert.equal(ctx.pauseBtn.textContent,'▶');
  assert.equal(ctx.pauseBtn.attrs['aria-label'],'Play');
  assert.equal(ctx.motionEl.toggled.paused,true);
  assert.equal(ctx.elapsedEl.textContent,'+1.50d');
 }
});
