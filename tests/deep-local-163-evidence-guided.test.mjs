/* deep-local-163 tiny-i evidence validator + guided
 * predict-fly-compare. Every scientific item has tiny-i meta
 * (child-simple, formula, assumptions, limits, claim kind;
 * sources audit-only); numeric literals in teaching copy are
 * checked against claim registry + live spine/plan values and
 * taught != spine fails; nearby-wrong-answer cases (194 km
 * height vs orbit velocity etc); guided steps bound to live
 * flight, never pause/teleport/reset, Done dismisses whole
 * flight, challenges read actual outcome. Headless only. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
globalThis.UniverseVehicles=require('../universe-vehicles.js');
const state={lcVehicle:'falcon-heavy',lcSpacecraft:'crew-dragon',
 lcFollowCore:'dragon',lcGuidance:'autopilot',lcThrottle:'100',lcPitch:'0',
 lcMissionDestination:'moon',lcDragonFuel:'24938',lcPayload:'12519',
 lcTargetAlt:'200',lcTargetInc:'28.6084',lcHeatShield:'lunar',
 lcLunarOrbit:'0',lcReserve:'30',lcLandDown:'',lcWind:'3'};
const destOptions=['earth','moon','mars','manual','jupiter']
 .map(v=>({value:v,textContent:v+' orbit'}));
globalThis.document={readyState:'loading',addEventListener(){},
 getElementById(id){return{value:state[id]??'',
  options:id==='lcMissionDestination'?destOptions:undefined};}};
const EV=require('../universe-evidence.js');
const Spine=require('../universe-spine.js');
const Components=require('../universe-components.js');
const WT=require('../universe-walkthrough.js');
const shell=r('tools/shell.html'),app=r('app.js'),wt=r('universe-walkthrough.js'),
 css=r('style.css'),evSrc=r('universe-evidence.js');
const MU=3.986004418e14,G0=9.80665;
function snap(){
 return Spine.snapshot({elapsed:600,phase:'departure',speedMps:7792,
  propulsion:{dryKg:10030,fuelKg:27500,ispS:300,massKg:37530,
   actualThrustN:1600},
  air:{h:194000,rho:1e-9,q:30,mach:25,heatWm2:500000},
  componentSummaries:{capsule:Components.summary(
   Components.createAssembly('capsule','capsule'))}});
}
const EXTRA={planeDeg:1.0,targetAltKm:200,altitudeKm:194,
 chute:{status:'main',altM:1700,speedMps:62}};

test('163 every scientific item has tiny-i evidence meta',()=>{
 for(const id of WT.infoIds){
  const it=EV.itemById(id);assert.ok(it,id+' item');
  assert.ok(it.assumptions.length>3&&it.limits.length>3,id);
  assert.ok(EV.CLAIM_KINDS.includes(it.claimKind),id+' kind');
  assert.match(it.sourceRef,/^audit:/,id+' source audit-only');
  assert.ok(WT.INFO[id][0].length>10,id+' child-simple');
  assert.ok(WT.evidenceMeta(id).includes(it.claimKind),id+' meta kind');
  assert.ok(!WT.evidenceMeta(id).includes('audit:'),id+' no source in UI');
 }
 for(const id of ['lcClock','lcAlt','lcVel','lcDown','lcFuel1','lcFuel2',
   'lcDvRem','lcDvBudget','trajectory-map','cutaway-internals','guided']){
  const it=EV.itemById(id);assert.ok(it,id);
  assert.ok(it.simple&&it.simple.length>10,id+' child-simple');
  assert.ok(shell.includes('id="'+id+'"')||id==='trajectory-map'||
   id==='cutaway-internals'||id==='guided',id+' in shell');
 }
 assert.match(wt,/attachHudInfo/,'HUD tiny i attached');
 assert.match(wt,/wt-hud-i/);
 assert.match(app,/lcLiveMapInfo/,'map tiny i');
 assert.match(app,/lcWindowInfo/,'window tiny i');
 assert.match(app,/universe-evidence/,'evidence event');
});

test('163 validator: all teaching copy literals match claims/live',()=>{
 let cards=0;
 for(const dest of ['earth','moon','mars','manual','jupiter'])
 for(const craft of ['crew-dragon','dragon-sm','orion-esm'])
 for(const veh of ['falcon9','falcon-heavy'])
 for(const shield of ['leo','lunar'])
 for(const fuel of ['0','24938','45500'])
 for(const res of ['15','28','29','30','32','33']){
  Object.assign(state,{lcMissionDestination:dest,lcSpacecraft:craft,
   lcVehicle:veh,lcHeatShield:shield,lcDragonFuel:fuel,lcReserve:res});
  const lv=WT.evidenceLiveValues();
  for(const id of WT.infoIds){cards++;
   const t=WT.INFO[id][0]+' '+WT.INFO[id][1]();
   const v=EV.validateCopy(t,{liveValues:lv});
   assert.ok(v.ok,id+' '+dest+'/'+craft+' unmatched '+
    v.unmatched.map(u=>u.raw+'['+u.unit+']').join(' '));
   assert.equal(WT.validatedScience(id),WT.INFO[id][1](),
    id+' validated science is the card, no fallback');
  }
  assert.ok(EV.validateCopy(WT.destinationFor(dest).note,
   {liveValues:lv}).ok,'note '+dest);
  assert.ok(EV.validateCopy(WT.summaryText(WT.fuelPlan()).line,
   {liveValues:lv}).ok,'summary '+dest+'/'+craft);
 }
 assert.ok(cards>30000,'matrix size '+cards);
});

test('163 taught != spine fails: tampered copy, record, unit',()=>{
 Object.assign(state,{lcMissionDestination:'moon',
  lcSpacecraft:'crew-dragon',lcVehicle:'falcon-heavy',
  lcHeatShield:'lunar',lcDragonFuel:'24938',lcReserve:'30'});
 const lv=WT.evidenceLiveValues();
 const good=WT.INFO.lcDragonFuel[1]();
 assert.ok(EV.validateCopy(good,{liveValues:lv}).ok);
 const bad=good.replace('27,500','27,900');
 assert.notEqual(bad,good);
 assert.equal(EV.validateCopy(bad,{liveValues:lv}).ok,false,
  'tampered declaration fails');
 assert.equal(EV.validateCopy('Orbit speed is 194 m/s.',
  {liveValues:[{value:194,unit:'km'}]}).ok,false,
  '194 km height taught as m/s fails on unit');
 assert.ok(EV.validateCopy('Height is 194 km.',
  {liveValues:[{value:194,unit:'km'}]}).ok);
 const rec=EV.teaching(snap(),'fuel-dv',EXTRA);
 assert.deepEqual(EV.validateRecord(rec,snap(),EXTRA),{ok:true});
 for(const tamper of [
   {...rec,values:{...rec.values,dvRemainMps:9999}},
   {...rec,text:rec.text.replace(/\d[\d,]*/,'9,999')},
   {...rec,claimKind:'sourced'},
   {...rec,assumptions:'none'}])
  assert.equal(EV.validateRecord(tamper,snap(),EXTRA).ok,false);
});

test('163 claims derived from spine/formulas, gates = solver',()=>{
 const vc=Math.sqrt(MU/6571000);
 assert.ok(Math.abs(EV.claimById('parking-speed').value-vc)<1e-6);
 const moonReq=Math.sqrt(2*MU*(1/6571000-1/384400000))-vc;
 assert.ok(Math.abs(EV.claimById('moon-departure-dv').value-moonReq)<1e-6);
 assert.ok(Math.abs(EV.claimById('escape-dv').value-(Math.SQRT2-1)*vc)<1e-6);
 assert.ok(Math.abs(EV.claimById('superdraco-flow').value-
  8*71000/(235*G0))<1e-9);
 assert.equal(EV.claimById('kit-roundtrip-kg').value,27500-2562);
 require('../universe-physics.js');const Physics=globalThis.UniversePhysics;
 assert.equal(EV.GATE.drogueAltM,Physics.dragonVehicle.drogueDeployAltM);
 assert.equal(EV.GATE.drogueSpeedMps,Physics.dragonVehicle.drogueMaxSpeedMps);
 assert.equal(EV.GATE.mainAltM,Physics.dragonVehicle.mainDeployAltM);
 assert.equal(EV.GATE.mainSpeedMps,Physics.dragonVehicle.mainMaxSpeedMps);
 for(const c of EV.CLAIMS){
  assert.ok(EV.CLAIM_KINDS.includes(c.kind),c.id);
  assert.match(c.sourceRef,/^audit:/,c.id);
 }
});

test('163 teaching records: live spine numbers, assumptions, limits',()=>{
 const s=snap();
 for(const topic of EV.TEACHING_TOPICS){
  const rec=EV.teaching(s,topic,EXTRA);
  assert.ok(rec.simple.length>10,topic);
  assert.ok(rec.assumptions&&rec.limits,topic);
  assert.ok(EV.CLAIM_KINDS.includes(rec.claimKind),topic);
  assert.deepEqual(EV.validateRecord(rec,s,EXTRA),{ok:true},topic);
  const ui=EV.renderRecordText(rec);
  assert.ok(!ui.includes('audit:'),topic+' source not in UI');
  assert.ok(ui.includes(rec.claimKind),topic+' kind in UI');
 }
 assert.ok(EV.auditSources().every(x=>x.sourceRef.startsWith('audit:')));
 const empty=Spine.snapshot({});
 for(const topic of ['thrust-acceleration','rocket-equation','plane-window']){
  const rec=EV.teaching(empty,topic,{});
  assert.equal(rec.claimKind,'unknown',topic);
  assert.match(rec.text,/unknown/i,topic);
 }
 const bogus=EV.teaching(s,'not-a-topic',EXTRA);
 assert.equal(bogus.claimKind,'unknown');
});

test('163 nearby-wrong answers: 194 km height vs orbit velocity',()=>{
 const s=snap();
 const opts=EV.nearbyWrongAnswers('orbit-velocity',s,EXTRA);
 const correct=opts.find(o=>o.correct);
 const expected=Math.sqrt(MU/(6371000+194000));
 assert.ok(Math.abs(correct.value-expected)<1e-6);
 assert.equal(correct.unit,'m/s');
 assert.deepEqual(EV.validateOption(correct,
  EV.teaching(s,'orbit-velocity',EXTRA)),{ok:true});
 for(const wrong of opts.filter(o=>!o.correct))
  assert.equal(EV.validateOption(wrong,
   EV.teaching(s,'orbit-velocity',EXTRA)).ok,false,wrong.id);
 assert.ok(opts.some(o=>o.id==='height-as-speed'&&o.value===194));
 for(const topic of ['plane-window','fuel-dv','chute-gates']){
  const os=EV.nearbyWrongAnswers(topic,s,EXTRA);
  assert.equal(os.filter(o=>o.correct).length,1,topic);
  for(const o of os)
   assert.equal(EV.validateOption(o,EV.teaching(s,topic,EXTRA)).ok,
    o.correct,topic+'/'+o.id);
 }
});

test('163 guided predict-fly-compare reads actual outcome',()=>{
 const g=EV.createGuided();
 assert.equal(g.predict('plane-window','aligns'),true);
 assert.equal(g.predict('fuel-dv','short'),true);
 assert.equal(g.predict('heating','survives'),true);
 assert.equal(g.predict('chute-gates','opens-in-gate'),true);
 assert.equal(g.predict('plane-window','bogus'),false);
 const frozen=Object.freeze({phase:'departure',destination:'moon',
  planeDeg:1.0,intercept:true,dvMarginMps:120,propellantKg:9000,
  heatWm2:0,altitudeM:200000,speedMps:7788,
  chute:Object.freeze({status:'armed'})});
 g.observe(frozen); /* frozen: observe must not mutate live */
 let st=g.state();
 assert.equal(st.outcomes['plane-window'].actual,'aligns');
 assert.equal(st.outcomes['plane-window'].correct,true);
 assert.equal(st.outcomes['fuel-dv'].actual,'enough');
 assert.equal(st.outcomes['fuel-dv'].correct,false,'wrong prediction scored');
 assert.equal(g.predict('plane-window','misses'),false,
  'no predict after outcome');
 g.observe({phase:'earth-entry',destination:'moon',heatWm2:900000,
  altitudeM:60000,speedMps:10000,chute:{status:'armed'}});
 assert.equal(g.state().outcomes.heating,undefined,'not decided at peak');
 g.observe({phase:'descent',destination:'moon',heatWm2:1000,
  minIntegrity:0.8,shieldRemaining:0.4,altitudeM:1700,speedMps:62,
  chute:{status:'main',mainFraction:0.5}});
 st=g.state();
 assert.equal(st.outcomes.heating.actual,'survives');
 assert.equal(st.outcomes['chute-gates'].actual,'opens-in-gate');
 assert.match(st.outcomes['chute-gates'].compareText,/1700 m, 62 m\/s/);
 for(const o of Object.values(st.outcomes))
  assert.ok(EV.validateCopy(o.compareText,
   {liveValues:EV.liveValuesOf(o.values)}).ok,o.id+' compare validated');
 assert.deepEqual(st.score,{correct:3,wrong:1,compared:4,total:4});
 assert.equal(g.recorder().outcomes.heating.actual,'survives');
});

test('163 guided miss/short/break/fail + no-departure outcomes',()=>{
 const g=EV.createGuided();
 g.predict('plane-window','misses');g.predict('fuel-dv','short');
 g.predict('heating','breaks');g.predict('chute-gates','fails');
 g.observe({phase:'phasing',destination:'moon',planeDeg:28.6,
  intercept:false,dvMarginMps:-400,propellantKg:100,heatWm2:0,
  chute:{status:'armed'}});
 g.observe({phase:'entry',destination:'moon',heatWm2:1200000,
  destroyed:true,contact:false,chute:{status:'failed'}});
 const st=g.state();
 assert.equal(st.outcomes['plane-window'].actual,'misses');
 assert.equal(st.outcomes['fuel-dv'].actual,'short');
 assert.equal(st.outcomes.heating.actual,'breaks');
 assert.equal(st.outcomes['chute-gates'].actual,'fails');
 assert.equal(st.score.correct,4);
 const earth=EV.createGuided();
 earth.predict('plane-window','no-departure');
 earth.observe({phase:'parking',destination:'earth',planeDeg:20,
  dvMarginMps:500,chute:{status:'armed'}});
 assert.equal(earth.state().outcomes['plane-window'].actual,'no-departure');
 assert.equal(earth.state().outcomes['fuel-dv'].actual,'enough');
});

test('163 Done dismisses whole flight; reset only on new flight',()=>{
 const g=EV.createGuided();
 g.predict('plane-window','aligns');
 g.dismiss();
 assert.equal(g.isDismissed(),true);
 assert.equal(g.open(),false);
 assert.equal(g.predict('fuel-dv','enough'),false);
 g.observe({phase:'departure',destination:'moon',planeDeg:1,
  intercept:true,dvMarginMps:10,chute:{status:'armed'}});
 assert.deepEqual(g.state().outcomes,{},'observe no-op after Done');
 g.resetForNewFlight();
 assert.equal(g.isDismissed(),false);
 assert.deepEqual(g.state().predictions,{});
 assert.equal(g.predict('fuel-dv','enough'),true);
 /* Guided never pauses/teleports/resets the flight. */
 assert.ok(!/\.pause\(|teleport\(|startLaunch|resetFlight|simMs\s*=/.test(
  evSrc.replace(/\/\*[\s\S]*?\*\//g,'')),
  'no flight control in evidence module');
 assert.match(wt,/wtGuideDone/);assert.match(wt,/Done ✓/);
 assert.match(wt,/guided\.dismiss\(\)/);
 assert.match(wt,/resetForNewFlight/);
 assert.match(wt,/__universeGuidedLive/,'bound to live flight');
 assert.match(app,/window\.__universeGuidedLive=function/);
 assert.match(app,/guidedRecorder/,'recorder carries guided');
});

test('163 guided UI: zero-scroll, selected clear, no text wall',()=>{
 assert.match(css,/#wtGuide\{[^}]*overflow:hidden/);
 assert.match(css,/#wtGuide\{[^}]*max-height:38dvh/);
 assert.match(css,/\.wt-radio\.on\{[^}]*background:var\(--accent/);
 assert.match(wt,/aria-checked/);
 assert.match(wt,/classList\.toggle\('on', on\)/);
 for(const ch of EV.CHALLENGES){
  assert.ok(ch.question.length<=64,ch.id+' question short');
  assert.ok(ch.options.length>=2&&ch.options.length<=3,ch.id);
  for(const o of ch.options)assert.ok(o.label.length<=16,o.label);
 }
 assert.match(css,/body:not\(\.launching\) #wtGuideBubble/);
 assert.match(css,/#wtInfoMeta\{[^}]*font-style:italic/);
 assert.match(css,/\.wt-hud-i\{[^}]*font:italic/);
});

test('163 separation, load order, stamp, bytes',()=>{
 const order=['universe-trajectory-map.js','universe-evidence.js',
  'universe-walkthrough.js'];
 const at=order.map(f=>shell.indexOf('src="'+f));
 assert.ok(at.every((v,i)=>v>0&&(i===0||v>at[i-1])),'load order '+at);
 assert.match(shell,/var TOTAL=78,/);
 assert.match(r('simulation.html'),/var TOTAL=69,/);
 assert.match(r('observation.html'),/var TOTAL=35,/);
 assert.ok(r('simulation.html').includes('universe-evidence.js'));
 assert.ok(!r('observation.html').includes('universe-evidence.js'));
 assert.ok(!r('observation-app.js').includes('__universeGuidedLive'),
  'no guided code in Observation bundle');
 assert.ok(!r('observation-app.js').includes('UniverseEvidence'));
 assert.match(r('universe-build.js'),/2026-12-23-deep-local-187/);
 assert.match(evSrc,/Visualize \(MIT licence\)/);
 const html=r('simulation.html');
 const refs=[...new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 let bytes=fs.statSync(new URL('../simulation.html',import.meta.url)).size;
 for(const ref of refs)
  bytes+=fs.statSync(new URL('../'+ref,import.meta.url)).size;
 assert.ok(bytes<4.70*1048576-150000,
  `simulation cold entry ${bytes} B, margin ${Math.floor(4.70*1048576)-bytes} B`);
});
