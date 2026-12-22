import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* deep-local-91 shared-core / separation tranche (local only).
 * Independent audit: transitive reachability over app.js top-level
 * units + declarators (roots: shared boot code, per-world marked
 * blocks, per-world/shared script corpora, pages) found whole-unit
 * marking near-exhausted — 9 tiny one-world declarators left. The
 * remaining separable code was branch-level: blocks gated on the
 * lock-constant isSimulationEntry()/isObservation() or on
 * choose()'s kind===_lock proof, dead in the other bundle.
 * Filtered bundles are computed here from app.js with the builder's
 * exact filterApp algorithm, so this passes before and after the
 * coordinator regenerates simulation-app.js/observation-app.js. */
function filterApp(src,mode){
 const openRe=/\/\*@world:(simulation|observation) stub="([^"]*)"[^*]*\*\//g;
 let out='',last=0,m,count=0;
 while((m=openRe.exec(src))){
  const world=m[1],stub=m[2],bodyStart=openRe.lastIndex;
  const close=src.indexOf('/*@/world*/',bodyStart);
  assert.ok(close>=0,'unbalanced @world:'+world);
  const body=src.slice(bodyStart,close);
  assert.ok(!body.includes('@world:'),'nested @world in '+world);
  assert.ok(stub,'missing stub '+world);
  out+=src.slice(last,m.index);
  out+=world===mode?body:('/* deep-local-54: '+world+'-only block stripped from '+mode+' bundle; stub keeps names inert */\n'+stub+'\n');
  last=close+'/*@/world*/'.length;openRe.lastIndex=last;count++;
 }
 out+=src.slice(last);
 assert.ok(!out.includes('@world:')&&!out.includes('@/world'),'leftover marker '+mode);
 return {out,count};
}
const app=read('app.js');
const simF=filterApp(app,'simulation'),obsF=filterApp(app,'observation');
const sim=simF.out,obs=obsF.out;

test('91 markers balanced, exact count, both filtered bundles parse',()=>{
 assert.equal(simF.count,149 /* deep-local-159 +1 spine marker */,'marker count '+simF.count); /* deep-local-98: -11 transit/flight markers */
 assert.equal(simF.count,obsF.count);
 new vm.Script(sim);new vm.Script(obs); /* parse only, never execute */
});

test('91 choose() branches split by lock proof',()=>{
 /* Observation bundle: pad/gate branch and its unguarded
  * UniverseLaunchProgress call are gone; the exact else body
  * (ephemeris + boot-queue release) survives as the stub. */
 assert.ok(!obs.includes('UniverseLaunchProgress'),'obs ships no launch progress');
 assert.ok(!obs.includes('Starting simulator'),'obs ships no simulator gate text');
 assert.ok(obs.includes("window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.(kind);"),
  'obs keeps exact else body via stub');
 assert.ok(obs.includes("if(kind==='observation')"),'obs keeps its choose branch');
 assert.ok(!obs.includes("if(kind==='simulation')"),'obs drops simulation choose branches');
 /* Simulation bundle keeps the real if/else and gate branch. */
 assert.ok(sim.includes("else{window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.(kind);}"),
  'sim keeps real else');
 assert.ok(sim.includes('UniverseLaunchProgress'),'sim keeps launch progress');
 assert.ok(!sim.includes("if(kind==='observation')"),'sim drops observation choose branch');
});

test('91 destinationObject Simulation adoption/material never ships in Observation',()=>{
 for(const s of ['adopted catalogue mesh','Simulation-owned material'])
  assert.ok(!obs.includes(s),'obs stripped '+s);
 for(const s of ['getEarthWrapper','destination Earth adoption deleted'])
  assert.ok(!sim.includes(s)||s.includes('deleted'),'156 Earth adoption gone: '+s);
 assert.ok(sim.includes('adopted catalogue mesh'),'sim keeps adoption');
 assert.ok(sim.includes('Simulation-owned material'),'sim keeps owned material');
 /* Shared destination path survives in both. */
 for(const b of [sim,obs])assert.ok(b.includes('function destinationObject(id){'),'destinationObject both');
});

test('91 one-world declarators stubbed inert in the other bundle',()=>{
 /* Observation-only: no Simulation reference existed (audit 91). */
 for(const s of ['var loadSimMs=S.clock.simMs','var LOCAL_K=3.0e-5',
  'pickables.push','labelItems.push','labelItems.forEach','advancePhysical(dt)',
  'observatoryBootQueue.splice','solarGroup.add(tiltG)'])
  assert.ok(!sim.includes(s),'sim stripped '+s);
 for(const stub of ['var loadSimMs=0;','var LOCAL_K=0;','var pickables=null,labelItems=null;',
  'var observatoryBootQueue=null,observatoryBootReleased=false;'])
  assert.ok(sim.includes(stub),'sim stub '+stub);
 assert.ok(obs.includes('var loadSimMs=S.clock.simMs'),'obs keeps loadSimMs');
 assert.ok(obs.includes('pickables.push'),'obs keeps pickables');
 /* Simulation-only. */
 for(const s of ['const PT_FAST={','lastCockpitObservation=-Infinity'])
  assert.ok(!obs.includes(s),'obs stripped '+s);
 assert.ok(obs.includes('var PT_FAST=null;'),'obs PT_FAST stub');
 assert.ok(sim.includes('const PT_FAST={'),'sim keeps PT_FAST');
 /* deep-local-98: _advFlow/advancePhysical retired with dead flight
  * stack in BOTH worlds — no body, no stub, inert advance stub. */
 for(const b of [sim,obs]){
  assert.ok(!b.includes('var _advFlow'),'no _advFlow declarator either world');
  assert.ok(b.includes('_advFlow scratch retired with advancePhysical'),'retirement pinned');
  assert.ok(!b.includes('var advancePhysical='),'advancePhysical name deleted');
 }
 /* labelsOn and entry boot queue are genuinely shared. */
 for(const b of [sim,obs]){
  assert.ok(b.includes('var labelsOn=true;'),'labelsOn shared');
  assert.ok(b.includes('entryBootQueue'),'entryBootQueue shared');
 }
});

test('91 build reload guard is per page/world, not one shared key',async()=>{
 const build=require('../universe-build.js');
 assert.equal(build.guardKeyFor('/simulation.html'),'universe.buildReloadFor.simulation.html');
 assert.equal(build.guardKeyFor('/observation.html'),'universe.buildReloadFor.observation.html');
 assert.equal(build.guardKeyFor('/'),'universe.buildReloadFor.index.html');
 assert.notEqual(build.guardKeyFor('/simulation.html'),build.guardKeyFor('/observation.html'));
 assert.ok(!read('universe-build.js').includes("var guardKey = 'universe.buildReloadFor';"),
  'shared guard key gone');
 /* Behavioural: same tab/sessionStorage. Simulation already
  * reloaded for NEWSTAMP; a stale Observation page must still
  * reload for NEWSTAMP instead of reading Simulation's guard. */
 const store=new Map([['universe.buildReloadFor.simulation.html','NEWSTAMP']]);
 const sessionStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v)};
 async function loadPage(pathname){
  const replaced=[];
  const window={document:{querySelector:()=>null},sessionStorage,
   location:{pathname,href:'https://example.test'+pathname,replace:u=>replaced.push(u)},
   fetch:async()=>({ok:true,text:async()=>'<meta name="universe-build" content="NEWSTAMP"/>'})};
  const ctx={window,console,URL,AbortSignal,setTimeout,clearTimeout};
  ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(read('universe-build.js'),ctx);
  await new Promise(r=>setTimeout(r,20));
  return replaced;
 }
 const obsReload=await loadPage('/observation.html');
 assert.equal(obsReload.length,1,'stale Observation reloads despite Simulation guard');
 assert.ok(obsReload[0].includes('build=NEWSTAMP'));
 assert.equal(store.get('universe.buildReloadFor.observation.html'),'NEWSTAMP');
 const simReload=await loadPage('/simulation.html');
 assert.equal(simReload.length,0,'Simulation guard still prevents its own loop');
});

test('91 realism dead exports deleted, live API unchanged',()=>{
 const R=require('../universe-realism.js');
 for(const k of ['gravityAt','jumpAirtime','MODES'])
  assert.equal(R[k],undefined,k+' deleted (no caller tree-wide)');
 for(const k of ['BODIES','destinations','clampAltitude','jumpStep','jumpApex',
  'sampleGlobalDem','localPatch','surfaceGeo','orbitBounds','maxRadiusKm'])
  assert.notEqual(R[k],undefined,'keeps '+k);
 assert.ok(Math.abs(R.jumpApex(1.62,3)-2.7777777777777777)<1e-12,'jumpApex golden');
 const src=read('universe-realism.js');
 assert.ok(!src.includes('function gravityAt(')&&!src.includes('function jumpAirtime('));
});

test('91 storage keys stay per-world; CSS carries no excluded-DOM selectors',()=>{
 assert.ok(app.includes("'universe.settings.v1.'+SETTINGS_WORLD"),'settings per world');
 assert.ok(read('universe-flight-recorder.js').includes("STORAGE_KEY + '.' + world"),
  'recorder per world');
 assert.ok(read('universe-runtime.js').includes("'universe-quality-v1-'"),'governor key');
 assert.ok(read('universe-runtime.js').includes("'.'+w"),'governor per world');
 for(const mode of ['simulation','observation']){
  const man=JSON.parse(read(mode+'/manifest.json')),css=read(mode+'.css');
  for(const id of man.excludeDomIds)
   assert.ok(!new RegExp('#'+id+'(?![\\w-])').test(css),mode+'.css no #'+id);
  const other=mode==='simulation'?'observation':'simulation';
  assert.ok(!css.includes('entry-'+other),mode+'.css no entry-'+other);
 }
});
