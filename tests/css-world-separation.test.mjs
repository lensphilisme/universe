import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* CSS world separation (post deep-local-84, local only): filterCss
 * evidence used to be any token-boundary word occurrence in the
 * world corpus, so common-word observatory classes (.top/.side/
 * .info/.controls/.modes/.hint/.legend/.motion/.item) shipped in
 * simulation.css (~16 KB) although those elements are removed from
 * the Simulation DOM, and launch gate/cue CSS + keyframes shipped
 * in observation.css. Evidence is now structural (page DOM +
 * dynamic creation/application + concat prefixes + mkBtn/hideable
 * creation-helper arguments), :not(...) contents never strip, and
 * the world-locked entry class strips from the other world. */
const simCss=read('simulation.css'),obsCss=read('observation.css'),style=read('style.css');
const hasClass=(css,c)=>new RegExp('(^|[,\\s}])\\.'+c+'(?![\\w-])').test(css);

test('simulation.css carries no observatory chrome CSS',()=>{
 for(const c of ['top','topstack','side','info','controls','modes','mode-btn','hint','legend','motion','pill','sc','label','searchbar','dest-item','entry-observation'])
  assert.ok(!hasClass(simCss,c),'simulation.css must not ship .'+c);
 for(const id of ['#destPicker','#transitHud','#travelOv','#sidePanel','#infoPanel','#telemetry','#controlsBar','#labels'])
  assert.ok(!simCss.includes(id),'simulation.css must not ship '+id);
 assert.ok(!simCss.includes('@keyframes pulseDot'),'observatory pulse keyframes stripped from Simulation');
});

test('observation.css carries no launch CSS',()=>{
 for(const kf of ['lcCuePulse','lcIgniteFly','gateHalo','gateSpin','gatePulse'])
  assert.ok(!obsCss.includes('@keyframes '+kf),'launch keyframes '+kf+' stripped from Observation');
 for(const sel of ['#launchAssetGate','#launchHud','#launchBtns','#lcCockpit','#trajectoryMapBubble'])
  assert.ok(!obsCss.includes(sel),'observation.css must not ship '+sel);
 assert.ok(!hasClass(obsCss,'entry-simulation'),'entry-simulation rules stripped from Observation');
 assert.ok(!hasClass(obsCss,'sc'),'dead .sc stripped from Observation');
 /* launching/launch-hud-open are only removed/checked in shared
  * Observation code, never added there: they may remain only
  * inside :not(...), where the rule applies in their absence. */
 for(const sel of obsCss.matchAll(/([^{}]+)\{/g)){
  const clean=sel[1].replace(/:not\([^)]*\)/g,'');
  assert.ok(!/\.launching(?![\w-])|\.launch-hud-open(?![\w-])/.test(clean),
   'launch body class outside :not in Observation: '+sel[1].trim().slice(0,120));
 }
});

test('live rules survive in both worlds (structural evidence)',()=>{
 /* Simulation: optional-call classList.add?.('mission-orbit'),
  * concat 'launch-cam-'+view, world-locked entry class, gate
  * keyframes referenced by kept rules, walkthrough classes. */
 for(const sel of ['body.wt-open #launchHud','body.launch-cam-screens #lcCockpit', /* deep-local-112 mission-orbit force-hide removed */
  'body.entry-simulation #trajectoryMapBubble','#launchHud','.wt-open','@keyframes gateSpin','@keyframes lcCuePulse'])
  assert.ok(simCss.includes(sel),'simulation.css keeps '+sel);
 /* Observation: observatory chrome, ui-ux dynamic creation
  * (mkBtn/hideable/cls: arguments), pulse keyframes, :not rule
  * that applies precisely because launch-hud-open never opens. */
 for(const sel of ['.controls','.side','.info','.label','.panel-hide-btn','.panel-show-tab',
  '.orbit-hidden','.physical-hidden','#bubbleRail','#orbitShow','#physicalShow','#chromeHide',
  '@keyframes pulseDot','body.entry-observation #physicalViewCtl',
  'body.sim-clock-context:not(.launch-hud-open) .controls','.search-open','.dist-open'])
  assert.ok(obsCss.includes(sel),'observation.css keeps '+sel);
});

test('world CSS is a strict, materially smaller subset of style.css',()=>{
 assert.ok(simCss.length<style.length*0.45,'simulation.css '+simCss.length+' vs style.css '+style.length);
 assert.ok(obsCss.length<style.length*0.55,'observation.css '+obsCss.length+' vs style.css '+style.length);
 const build=read('tools/build-entries.mjs');
 assert.ok(build.includes('mkBtn|hideable'),'creation-helper evidence in build');
 assert.ok(build.includes('classList\\.(?:add|toggle|replace)'),'remove/contains are not creation evidence');
});
