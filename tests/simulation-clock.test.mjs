import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../style.css',import.meta.url),'utf8');
const api=app.match(/^window\.UniverseSpeed=\{.*\};$/m)?.[0];
const profile=app.match(/^function currentClockProfile\(\)\{.*\}$/m)?.[0];
const launch=app.match(/^function launchClockStep\(dt\)\{.*\}$/m)?.[0];
function context(){
 const c=vm.createContext({window:{},qaMode:true,speed:86400,paused:false,dirSign:1,setSpeed(v){c.speed=v;},speedLabel(){return ''},surfaceActive:false,launchActive:false,mode:'solar',simOrbit:null,physicalTransfer:null,travelAnim:null,flight:{active:false},voyage:{active:false}});
 vm.runInContext(api+'\n'+profile+'\nvar UniverseSpeed=window.UniverseSpeed;\n'+launch,c);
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
 c.surfaceActive=true;assert.equal(c.currentClockProfile(),'mission');assert.equal(api.simDt(.5),15*86400);
 c.surfaceActive=false;c.simOrbit={id:'moon'};assert.equal(c.currentClockProfile(),'mission');assert.equal(api.simDt(.25),7.5*86400);
 c.simOrbit=null;c.physicalTransfer={to:'moon'};assert.equal(c.currentClockProfile(),'mission');assert.equal(api.simDt(1),30*86400);
 c.paused=true;assert.equal(api.simDt(1),0);c.paused=false;c.dirSign=-1;assert.equal(api.simDt(1),-30*86400);
});
test('powered launch uses bounded forward time without changing the fixed integrator step',()=>{
 const c=context();c.speed=2592000;assert.equal(c.launchClockStep(.1),60);
 c.speed=1;assert.equal(c.launchClockStep(.1),.1);
 c.paused=true;assert.equal(c.launchClockStep(.1),0);
 c.paused=false;c.dirSign=-1;assert.equal(c.launchClockStep(.1),0);
 assert.match(app,/snap=st\.mission\.step\(0\.1\)/);
 assert.match(app,/surfSkyCompute\(cfg,ms\)/);
 assert.match(app,/var sky=g\.userData\.sky,ms=simMs/);
});

test('every landed body uses the existing HUD bubble; sky sight labels never render',()=>{
 assert.match(html,/<div class="controls">[\s\S]*?<section id="surfaceHudControls"[^>]*>[\s\S]*?<div id="surfHud">[\s\S]*?<div id="surfBar">/);
 assert.match(html,/<div id="surfSights" hidden inert aria-hidden="true"><\/div>/);
 assert.match(css,/#surfSights,#surfSights\[hidden\],#surfPlaces button\[title\^="Travel to "\]\{display:none!important\}/);
 assert.match(css,/body\.surfacing:not\(\.launching\)\.launch-hud-open #surfaceHudControls\{display:flex/);
 assert.match(css,/body\.surfacing:not\(\.launching\):not\(\.launch-hud-open\) #surfBar\{display:none!important\}/);
 for(const id of ['surfWhere','walkBtn','jumpBtn','surfExit','surfToggle','surfPlaces'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
});
