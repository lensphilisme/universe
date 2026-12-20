import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../style.css',import.meta.url),'utf8');
const observationHtml=readFileSync(new URL('../observation.html',import.meta.url),'utf8');
const simulationHtml=readFileSync(new URL('../simulation.html',import.meta.url),'utf8');
const api=app.match(/^window\.UniverseSpeed=\{.*\};$/m)?.[0];
const profile=app.match(/^function currentClockProfile\(\)\{.*\}/m)?.[0]; /* trailing excision comment allowed */
const launch=app.match(/^function launchClockStep\(dt\)\{[\s\S]*?return step;\}$/m)?.[0]; /* multiline since deep-local-6/8/44 cap comments */
const clampRate=app.match(/^function clockClampRate\(requested,step,dt\)\{.*\}$/m)?.[0];
const labelOf=app.match(/^function speedLabelOf\(v\)\{.*\}$/m)?.[0];
function context(){
 const c=vm.createContext({window:{},qaMode:true,S:{clock:{simMs:0,speed:86400,paused:false,dirSign:1},view:{mode:'solar',surfaceActive:false},flight:{launchActive:false,simOrbit:null,physicalTransfer:null,travelAnim:null}},setSpeed(v){c.S.clock.speed=v;},speedLabel(){return ''}}); /* deep-local-65 store; deep-local-101 no bare flight/voyage globals needed */
 vm.runInContext(api+'\n'+profile+'\nvar UniverseSpeed=window.UniverseSpeed;\nvar launchState=null,clockRawDt=0;\n'+clampRate+'\n'+launch,c);
 return c;
}
test('one actual clock control includes 1d/s and 30d/s in both contexts',()=>{
 assert.equal((html.match(/id="speedSel"/g)||[]).length,1);
 assert.equal((html.match(/id="simClock"/g)||[]).length,1);
 assert.match(html,/<option value="86400" selected>1d\/s<\/option>/);
 assert.match(html,/<option value="2592000">30d\/s<\/option>/);
 assert.match(css,/body\.sim-clock-context:not\(\.launch-hud-open\) \.controls\{display:none!important\}/);
 assert.match(css,/body\.sim-clock-context\.launch-hud-open \.controls\{\s*display:block!important/);
 assert.match(css,/body\.sim-clock-context #launchHudBubble\{display:flex/);
});
test('same time multiplier applies on Moon ground, in orbit and on physical transfer',()=>{
 const c=context();const api=c.window.UniverseSpeed;
 assert.equal(api.simDt(1),86400);
 api.set(2592000);assert.equal(api.simDt(1),30*86400);
 assert.equal(c.currentClockProfile(),'overview');
 c.S.view.surfaceActive=true;assert.equal(c.currentClockProfile(),'mission');assert.equal(api.simDt(.5),15*86400);
 c.S.view.surfaceActive=false;c.S.flight.simOrbit={id:'moon'};assert.equal(c.currentClockProfile(),'mission');assert.equal(api.simDt(.25),7.5*86400);
 c.S.flight.simOrbit=null;c.S.flight.physicalTransfer={to:'moon'};assert.equal(c.currentClockProfile(),'mission');assert.equal(api.simDt(1),30*86400);
 c.S.clock.paused=true;assert.equal(api.simDt(1),0);c.S.clock.paused=false;c.S.clock.dirSign=-1;assert.equal(api.simDt(1),-30*86400);
});
test('powered launch uses bounded forward time without changing the fixed integrator step',()=>{
 const c=context();c.S.clock.speed=2592000;assert.equal(c.launchClockStep(.1),60);
 c.S.clock.speed=1;assert.equal(c.launchClockStep(.1),.1);
 c.S.clock.paused=true;assert.equal(c.launchClockStep(.1),0);
 c.S.clock.paused=false;c.S.clock.dirSign=-1;assert.equal(c.launchClockStep(.1),0);
 assert.match(app,/snap=st\.mission\.step\(0\.1\)/);
 assert.match(app,/surfSkyCompute\(cfg,ms\)/);
 assert.match(app,/var sky=g\.userData\.sky,ms=S\.clock\.simMs/);
});

test('every landed body uses the existing HUD bubble; sky sight labels never render',()=>{
 /* Landed-body HUD is Observation-only since the split (deep-local-50):
    present in observation.html, absent from simulation.html. */
 assert.match(observationHtml,/<div class="controls" id="controlsBar">[\s\S]*?<section id="surfaceHudControls"[^>]*>[\s\S]*?<div id="surfHud">[\s\S]*?<div id="surfBar">/);
 assert.doesNotMatch(simulationHtml,/id="surfaceHudControls"/);
 assert.match(observationHtml,/<div id="surfSights" hidden inert aria-hidden="true"><\/div>/);
 assert.match(css,/#surfSights,#surfSights\[hidden\],#surfPlaces button\[title\^="Travel to "\]\{display:none!important\}/);
 assert.match(css,/body\.surfacing:not\(\.launching\)\.launch-hud-open #surfaceHudControls\{display:flex/);
 assert.match(css,/body\.surfacing:not\(\.launching\):not\(\.launch-hud-open\) #surfBar\{display:none!important\}/);
 for(const id of ['surfWhere','walkBtn','jumpBtn','surfExit','surfToggle','surfPlaces'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
});

test('powered-flight clamp reports the effective rate, full rate reports none',()=>{
 const c=context();
 // 30d/s requested, solver bound applies 12 s of mission time in a 1/60 s frame.
 assert.equal(c.clockClampRate(2592000,12,1/60),720);
 // Full requested rate applied: no clamp to report.
 assert.equal(c.clockClampRate(2592000,2592000/60,1/60),null);
 assert.equal(c.clockClampRate(1,1/60,1/60),null);
 assert.equal(c.clockClampRate(0,0,1/60),null);
 assert.equal(c.clockClampRate(2592000,12,0),null);
 // launchClockStep records the clamp for the shared control to display.
 c.S.clock.speed=2592000;c.launchClockStep(.1);
 assert.equal(c.launchClockEffective.rate,600);
 c.S.clock.speed=1;c.launchClockStep(.1);
 assert.equal(c.launchClockEffective.rate,null);
 // Paused is not a clamp.
 c.S.clock.speed=2592000;c.S.clock.paused=true;c.launchClockStep(.1);
 assert.equal(c.launchClockEffective.rate,null);
});
test('effective-rate readout lives in the one shared time control',()=>{
 assert.equal((html.match(/id="speedEffective"/g)||[]).length,1);
 assert.match(html,/id="speedCustom"[^>]*\/>\s*<span class="simclock" id="speedEffective" hidden><\/span>/);
 assert.match(app,/max in powered flight/);
 assert.ok(labelOf,'speedLabelOf extracted');
});

test('custom-rate input exists in both modes on phones, not only Simulation',()=>{
 assert.doesNotMatch(css,/\.controls #speedCustom\{display:none\}/);
 assert.match(css,/body\.sim-clock-context \.controls #speedCustom\{display:block;width:68px\}/);
 assert.match(css,/\.controls #speedCustom\{display:block;width:68px\}/);
});

test('one speed control: no duplicate flight/return rate selects',()=>{
 // The Fly-a-Spacecraft panel and the Return lab used to carry their own
 // two-way-synced rate selects (flightWarp/flightWarpCustom, lcReturnRate)
 // alongside the shared .controls bar — the two-apps feel. Both are gone;
 // the shared control (bottom bar in Observation, 🎛️ bubble in Simulation)
 // is the only rate control, and the flight panel shows a read-only readout
 // fed by the shared clock's universe-speed event.
 assert.doesNotMatch(app,/id=\\?"flightWarp\\?"/);
 assert.doesNotMatch(app,/flightWarpCustom/);
 assert.doesNotMatch(app,/lcReturnRate/);
 assert.doesNotMatch(html,/lcReturnRate/);
 assert.equal((html.match(/id="speedSel"/g)||[]).length,1);
 /* deep-local-98: flightHud + flightWarpReadout element and its
  * universe-speed listener deleted; lcWarp syncs live. */
 assert.doesNotMatch(html,/flightWarpReadout|id="flightHud"/);
 assert.doesNotMatch(app,/flightWarpReadout/);
 assert.match(app,/lcWarpSel\.value=v/);
 // Honesty readout survives: powered-flight effective rate in the
 // shared control via clockClampRate + speedEffective.
 assert.match(html,/id="speedEffective"/);
 assert.match(app,/function clockClampRate\(requested,step,dt\)/);
 assert.match(app,/getElementById\('speedEffective'\)/);
});
