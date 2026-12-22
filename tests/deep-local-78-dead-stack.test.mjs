import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const DEAD=['universe-falcon-tex.js','universe-gfx.js','universe-human.js','universe-missions.js','universe-core.js','universe-scene.js','universe-stream.js','universe-cockpit.js','universe-cockpit3d.js','universe-cockpit.css'];
test('78 dead stack retired: files deleted, no shell/manifest reference',()=>{
 for(const f of DEAD)assert.ok(!fs.existsSync(new URL('../'+f,import.meta.url)),f+' deleted');
 const shell=r('tools/shell.html');
 for(const f of DEAD)assert.ok(!shell.includes('src="'+f)&&!shell.includes('href="'+f),f+' not in shell');
 assert.ok(!shell.includes('cockpitMount')&&!shell.includes('lcMissionWarn'));
 for(const mode of ['observation','simulation']){
  const man=JSON.parse(r(mode+'/manifest.json'));
  for(const f of DEAD)assert.ok(!man.excludeScripts.includes(f),mode+' manifest no longer excludes retired '+f);
  assert.ok(!man.excludeDomIds.includes('cockpitMount'));
 }
});
test('78 cinematic split: orbital reflection both worlds, site stack Simulation-only',()=>{
 const shell=r('tools/shell.html');
 assert.ok(shell.indexOf('universe-orbital-env.js')<shell.indexOf('universe-cinematic.js'),'orbital-env loads before cinematic (merge order)');
 const obs=JSON.parse(r('observation/manifest.json')),sim=JSON.parse(r('simulation/manifest.json'));
 assert.ok(obs.excludeScripts.includes('universe-cinematic.js'),'site cinematic out of Observation');
 assert.ok(!sim.excludeScripts.includes('universe-cinematic.js'),'site cinematic kept in Simulation');
 assert.ok(!obs.excludeScripts.includes('universe-orbital-env.js')&&!sim.excludeScripts.includes('universe-orbital-env.js'),'orbital reflection both worlds');
 const cin=r('universe-cinematic.js'),orb=r('universe-orbital-env.js');
 assert.ok(!cin.includes('function orbitalEnvironment(')&&orb.includes('function orbitalEnvironment('));
 assert.ok(cin.includes('function apply(')&&!orb.includes('RGBELoader'),'HDR site stack stays in cinematic');
 // Merged API = pre-split 14 keys + deep-local-98 walkStats98; orbital-only is the Observation surface.
 const load=files=>{const s={window:{},console,screen:{width:800,height:600},navigator:{},innerWidth:800,location:{search:''}};s.window.window=s.window;vm.createContext(s);for(const f of files)vm.runInContext(r(f),s);return s.window;};
 const both=load(['universe-orbital-env.js','universe-cinematic.js']);
 assert.deepEqual(Object.keys(both.UniverseCinematic).sort(),
  ['apply','detailNormalClone','disposeShadowMap','endLive','live','orbitalEnvironment','orbitalEnvironmentTarget','planetRadiance','reconcileTransmission','releaseLiveShadowMap','shadowCaster','tuneVehicleSampling','updateLiveShadows','walkStats98']); /* deep-local-98 walk census */
 const obsOnly=load(['universe-orbital-env.js']);
 assert.deepEqual(Object.keys(obsOnly.UniverseCinematic).sort(),['orbitalEnvironment','orbitalEnvironmentTarget','planetRadiance']);
 assert.deepEqual(Array.from(obsOnly.UniverseCinematic.planetRadiance([0,0,1],[0,0,-1],.5,[0,0,1],[.12,.1,.08],1)),[.12,.1,.08]);
});
test('78 dead callers removed: integration phase glue, cues cross-check, lcMissions',()=>{
 const integ=r('universe-integration.js');
 assert.ok(!/UniversePhase[23]\s*=/.test(integ)&&!/Universe(Gfx|Human|Missions|Core|Stream|Cockpit3D)\./.test(integ));
 const cues=r('universe-cues.js');
 assert.ok(!cues.includes('missionsAgrees')&&!cues.includes('UniverseMissions'));
 const app=r('app.js');
 assert.ok(!/lcMissions(Engine|Step|Surface)\(/.test(app)&&!app.includes('cockpitMount'));
 assert.ok(!r('universe-ui-ux.js').includes('cockpitMount'));
 assert.ok(!r('style.css').includes('cockpitMount'));
});
test('78 shell TOTAL denominator exact',()=>{
 const shell=r('tools/shell.html');
 const scripts=[...shell.matchAll(/<script[^>]*\ssrc="[^"]+"/g)].length;
 const links=[...shell.matchAll(/<link[^>]*>/g)].filter(m=>/rel="(stylesheet|preload)"/.test(m[0])&&!m[0].includes('http')).length;
 assert.equal(Number(/var TOTAL=(\d+)/.exec(shell)[1]),scripts+links+1);
 assert.equal(scripts,73); /*165 universe-sever-debris*/ /*164 universe-asset-conditioning*/ /*163 universe-evidence*/ /*162 universe-cutaway*/ /*161 universe-entry-aero*/ /*160 universe-plumes*/ /*159 universe-spine*/ /*153 universe-components*/ /* deep-local-99: -sim-observation; deep-local-98: -transit/-retarget (68 since deep-local-85 augments) */
 assert.ok(!shell.includes('src="universe-transit.js')&&!shell.includes('src="universe-retarget.js'),'dead transit/retarget stay deleted');
});
