import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');

/* deep-local-75 audit (local only): return arming, chute button, cabin race.
 * The arming snippets are extracted from app.js and executed, not replicated. */

import '../universe-physics.js';
function armReturn(phase){
 /* deep-local-89: arming extracted from app.js, executed with
  * the real guidance returnPhaseFor. */
 const m=app.match(/const _gp=pf\.state\.propulsion\.guidancePhase;pf\.state\.propulsion\.guidancePhase=window\.UniversePhysics\?\.returnPhaseFor\?UniversePhysics\.returnPhaseFor\(_gp,pf\.state\.propulsion\.destinationId\|\|pf\.requestedDestination\):[^;]+;/);
 assert.ok(m,'return-button arming snippet present');
 const pf={state:{propulsion:{guidancePhase:phase}}};
 new Function('pf','window','UniversePhysics',m[0])(
  pf,{UniversePhysics:globalThis.UniversePhysics},
  globalThis.UniversePhysics);
 return pf.state.propulsion.guidancePhase;
}
test('return button: lunar orbit arms TEI wait, Earth phases deorbit, returning phases preserved',()=>{
 assert.equal(armReturn('lunar-orbit'),'return-wait');
 assert.equal(armReturn('arrival'),'return-wait');
 assert.equal(armReturn('lunar-circularise'),'return-wait');
 assert.equal(armReturn('departure'),'return-deorbit');
 assert.equal(armReturn('phasing'),'return-deorbit');
 assert.equal(armReturn(null),'return-deorbit');
 for(const p of ['return-wait','return-tei-armed','return-tei','return-deorbit','return-coast','return-correction','earth-entry'])
  assert.equal(armReturn(p),p,`re-press must not reset ${p}`);
});

function retargetKeep(phase,to='earth'){
 const m=app.match(/const _keepRet=to==='earth'&&initial\.propulsion\.guidancePhase&&\(initial\.propulsion\.guidancePhase\.startsWith\('return-'\)\|\|initial\.propulsion\.guidancePhase==='earth-entry'\);for\(const _k of Object\.keys\(initial\.propulsion\)\)if\(_k\.startsWith\('_'\)&&!\(_keepRet&&\/\^_\(tei\|ret\)\/\.test\(_k\)\)\)delete initial\.propulsion\[_k\];/);
 assert.ok(m,'retarget keep snippet present');
 const initial={propulsion:{guidancePhase:phase,_teiDv:800,_teiAngle:0.1,_teiBurned:300,_teiBaseDv:1000,_retCorrDv:5,_retMaintBurned:10,_retShapeBurned:3,_retWaitSince:12345,_retMarsPricedDvMps:999,_alignDir:[1,0,0],_marsPlan:{},fuelKg:500}};
 const keep=new Function('initial','to',m[0]+'return _keepRet;')(initial,to);
 return {keep,prop:initial.propulsion};
}
test('retarget to Earth preserves return phase burn state, strips stale guidance keys otherwise',()=>{
 const r=retargetKeep('return-tei');
 assert.equal(r.keep,true);
 assert.equal(r.prop._teiDv,800);assert.equal(r.prop._teiBurned,300);
 assert.equal(r.prop._retCorrDv,5);assert.equal(r.prop._retMaintBurned,10);
 assert.equal(r.prop._retWaitSince,12345);assert.equal(r.prop._retMarsPricedDvMps,999); /*154 all _ret* absolute timers/latches kept*/
 assert.equal(r.prop._alignDir,undefined);assert.equal(r.prop._marsPlan,undefined);
 assert.match(app,/if\(!_keepRet\)initial\.propulsion\.guidancePhase=old\.to==='moon'\?'return-wait':old\.to==='mars'\?'return-mars':'return-deorbit'/); /* deep-local-89 */
 const d=retargetKeep('departure');
 assert.equal(d.keep,false);assert.equal(d.prop._teiDv,undefined);
 const m=retargetKeep('return-coast','moon');
 assert.equal(m.keep,false);assert.equal(m.prop._teiDv,undefined);
});

test('Request chute routes physical return, falls back to return lab',()=>{
 const m=app.match(/lcBind\('lcChuteRequest','onclick',function\(\)\{[\s\S]*?\}\);(?= \/\* deep-local-75 audit: Request chute)/);
 assert.ok(m,'chute handler present');
 let handler=null;const msgs=[];let commanded=null;let labDeployed=false;
 const run=(S)=>{new Function('lcBind','S','UniversePhysics','lcSetMsg','launchState',m[0])(
  (id,evt,fn)=>{handler=fn;},S,
  {commandDragonReturn:(state,action)=>{commanded=action;return true;}},
  (t)=>msgs.push(t),{returnMission:{controls:(o)=>{labDeployed=!!o.deploy;}}});handler();};
 run({flight:{physicalTransfer:{state:{returnVehicle:{phase:'capsule'}},stop:null}}});
 assert.equal(commanded,'drogue');assert.match(msgs[0],/Chute deploy queued/);assert.equal(labDeployed,false);
 commanded=null;run({flight:{physicalTransfer:null}});
 assert.equal(commanded,null);assert.equal(labDeployed,true);
 /* enabled during physical return, off at mains/failure/stop */
 assert.match(app,/_chuteOff=!!f\.stop\|\|rv\.phase==='main'\|\|!!rv\.failure/);
});

test('cabin select race: eye moving on invalidates pending cabin load',()=>{
 assert.match(app,/const _seq=\(f\._cabinSelectSeq=\(f\._cabinSelectSeq\|\|0\)\+1\)/);
 assert.match(app,/const M=await prepareCleanDragon\(\);if\(flightState\(\)!==f\|\|f\._cabinSelectSeq!==_seq\|\|!f\._cabinDesiredMode\)return;/); /* deep-local-89 coalesced desired stop */
 assert.match(app,/if\(nxt==='observer'\|\|LC\?\.isDestinationExternal\(nxt\)\)\{f\._cabinSelectSeq=\(f\._cabinSelectSeq\|\|0\)\+1;f\._cabinDesiredMode=null;\}/); /* deep-local-114 any external stop invalidates pending cabin */
});
