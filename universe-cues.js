/* universe-cues.js — brief 2–3 s prompts driven by the physics state
 * (Package 2, Rule 2). DOM-free: the engine watches Falcon and Dragon
 * snapshots and reports which cue is live; app.js renders the banner
 * and wires the "do it" inputs to the real commands.
 *
 * Cues:
 *   staging      — stage-1 propellant nears the reserve (snapshot.cues
 *                  from universe-falcon.js); "Stage now" forces MECO.
 *   landing-burn — booster nears the computed suicide-burn ignition
 *                  altitude; "Watch booster" follows the booster.
 *   drogue       — Dragon nears the 18,000 ft / 180 m/s drogue window
 *                  (thresholds in universe-dragon-return.js); "Deploy"
 *                  issues controls({deploy:true}) / the guidance
 *                  command, which queues the full drogue->main
 *                  sequence until the envelope (owner deep-local-42).
 *                  The cue action is therefore live before the window
 *                  opens: pressing early queues, it is never refused
 *                  and never destroys a canopy. (The old window gate
 *                  existed because the return solver destroyed the
 *                  chute on an early press; both solvers now queue,
 *                  so the gate only contradicted the queue promise.)
 *   main         — same for the 6,000 ft / 80 m/s main window.
 *   booster-heat — booster thermal protection crossed 60% remaining
 *                  (snapshot.cues.boosterHeat from universe-falcon.js);
 *                  "Watch booster" follows the booster. There is no
 *                  single-tap fix for a hot reentry — the entry burn
 *                  is the cooling, and by the time the cue fires its
 *                  window has passed — so this cue warns and watches;
 *                  ignoring it ends in thermal breakup.
 *   booster-attitude — booster spin / loss of control, from the live
 *                  attitude state (not the raw hook window: that
 *                  window opens on every nominal flight, because the
 *                  flip slews alpha through 90 deg and the
 *                  landing-burn ignition transient peaks near the
 *                  tumble rate). "Autopilot: recover" re-engages the
 *                  autopilot; in the tested roll/yaw/pitch
 *                  miscommands that saves the booster, missing it
 *                  ends in a tumble or a crash.
 *
 * A missed cue is reported, never scripted: the consequence comes from
 * the physics (a held drogue ends in impact with parachute-failure;
 * an un-staged flight is staged by the autopilot at MECO). The engine
 * never blocks anything — it only prompts.
 *
 * Readiness uses the same thresholds as the solver. When the missions
 * module is present, parachuteConditions() is consulted with those
 * solver thresholds as an independent cross-check; a disagreement
 * keeps the button disabled (the solver is the truth).
 */
(function(root){'use strict';
var LEAD_S=3;
var DROGUE=Object.freeze({altM:5486.4,maxSpeedMps:180}); /* deep-local-54: match solver gates 180/80 (deep-local-45); old 160/55 cue window never opened, cue flight impacted; deep-local-101 frozen — exported thresholds were mutable */
var MAIN=Object.freeze({altM:1828.8,maxSpeedMps:80});
/* Booster attitude: the solver's own loss-of-control line
 * (universe-falcon.js TUMBLE_OMEGA_RAD_S = 0.5 rad/s) and the
 * descent-phase angle-of-attack line. A severe excursion must hold
 * for ATT_PERSIST_S of sim time before the cue fires: the solver
 * latches a tumble after 1 s sustained, and the nominal
 * landing-burn ignition transient peaks near the rate for ~0.35 s
 * (dt 0.1) — 0.5 s keeps the cue silent on a nominal flight while
 * still leaving ~0.5 s to recover a spin (verified: recovering at
 * +0.5 s still saves the booster). Calibrated to the app's fixed
 * 0.1 s mission step; at finer steps the transient can run longer.
 * Alpha is only read in the descent phases — during coast the flip
 * slews it through 90 deg on every nominal flight. */
var TUMBLE_OMEGA_DEG_S=0.5*180/Math.PI;
var ATT_PERSIST_S=0.5;
var ATT_ALPHA_DEG=60;
var RISK_PHASES=Object.create(null);RISK_PHASES.coast=RISK_PHASES.descent=RISK_PHASES.entryburn=RISK_PHASES.landingburn=1; /* deep-local-98: plain {} read phase 'constructor'/'__proto__' as a risk phase (inherited) and fired the attitude cue in an unknown phase */

function finite(x){return typeof x==='number'&&Number.isFinite(x);}

/* Seconds until the capsule descends to the chute window altitude, from
 * the live vertical speed. null when not descending (or no state). */
function secondsToChuteWindow(snap,which){
 if(which!=='drogue'&&which!=='main')return null; /* deep-local-101: unknown canopy priced as drogue */
 if(!snap||!finite(snap.altitude)||!finite(snap.radialSpeed))return null;
 if(snap.radialSpeed>=0)return null;
 var target=which==='main'?MAIN.altM:DROGUE.altM;
 var eta=Math.max(0,(snap.altitude-target)/-snap.radialSpeed);
 /* deep-local-93: a near-zero descent rate made eta Infinity,
  * which rendered as 'Infinity s' in the cue detail. */
 return Number.isFinite(eta)?eta:null;
}
/* Is the window actually open right now — altitude AND speed inside
 * the solver thresholds, still descending, chute not yet out? */
function chuteWindowOpen(snap,which){
 if(which!=='drogue'&&which!=='main')return false; /* deep-local-101 */
 if(!snap||!finite(snap.altitude)||!finite(snap.speedRel)||!finite(snap.radialSpeed))return false;
 if(snap.altitude<0||snap.speedRel<0)return false; /* deep-local-101: window read open underground */
 if(snap.radialSpeed>=0)return false;
 var w=which==='main'?MAIN:DROGUE;
 if(snap.altitude>w.altM||snap.speedRel>w.maxSpeedMps)return false;
 if(which==='drogue')return snap.chuteStatus!=='drogue'&&snap.chuteStatus!=='main'&&snap.chuteStatus!=='failed';
 return snap.chuteStatus==='drogue';
}
function createCueEngine(handlers){
 var h=handlers||{};
 function fresh(id,label,actionLabel,actionId){return {id:id,label:label,detail:'',secondsToWindow:null,windowOpen:false,actionLabel:actionLabel,actionId:actionId,actionEnabled:false,state:'idle',firedAtS:null,pendingSinceS:null};}
 var cues={
  staging:fresh('staging','Propellant nears reserve','Stage now','stage'),
  /* Falcon Heavy (snapshot.cues.sideSep / centreMeco /
   * centreRecovery from universe-falcon.js): side-booster
   * separation and centre MECO get their own advance cues, and
   * centre-core recovery warns when the reserve cannot fund it.
   * No stage names in any cue label. */
  'side-sep':fresh('side-sep','Side boosters separate soon','Separate now','stage'),
  'centre-meco':fresh('centre-meco','Centre cutoff approaches','Cut off now','stage'),
  recovery:fresh('recovery','Centre booster recovery','Watch booster','watch'),
  'landing-burn':fresh('landing-burn','Booster landing burn approaches','Watch booster','watch'),
  seco:fresh('seco','Orbit insertion approaches','Cut off now','stage'), /* batch141 */
  drogue:fresh('drogue','Drogue window approaches','Deploy drogue','deploy'),
  main:fresh('main','Main window approaches','Deploy main','deploy'),
  'booster-heat':fresh('booster-heat','Booster heating — thermal protection degrading','Watch booster','watch'),
  'booster-attitude':fresh('booster-attitude','Booster attitude — spin / loss of control','Autopilot: recover','recover')
 };
 /* deep-local-93: update() runs every flight frame and allocated
  * an events array, a [['drogue',..],['main',..]] pair array with
  * a forEach closure, Object.keys+map+filter for the active list,
  * and a result object -- per frame, even with no cue anywhere
  * near firing. All are pooled per engine now; the sole caller
  * (app lcCueTick) and the tests consume events/active
  * synchronously before the next update. Event objects still
  * allocate, but only on an actual fire/close transition. */
 var _cueList=Object.keys(cues).map(function(k){return cues[k];});
 var _events=[],_active=[],_result={active:_active,events:_events};
 /* deep-local-93: ETA/detail strings. Strings cannot be pooled,
  * but they need not be rebuilt: drogue/main detail was rebuilt
  * (concat + toFixed) every frame while active, and the
  * booster-heat detail every frame the hook existed, even idle.
  * Cache by a numeric key of exactly what the string displays
  * (branch + displayed tenth/percent); rebuild only on change.
  * Key -Infinity = nothing cached yet. */
 var _detailKey={drogue:-Infinity,main:-Infinity,'booster-heat':-Infinity};
 function fire(cue,detail,stw,windowOpen,actionEnabled,nowS){
  cue.state='active';cue.detail=detail;cue.secondsToWindow=stw;
  cue.windowOpen=!!windowOpen;cue.actionEnabled=!!actionEnabled;cue.firedAtS=nowS;cue.pendingSinceS=null;
  return {type:'cue-fired',id:cue.id,label:cue.label,t:nowS};
 }
 function close(cue,state,nowS){
  cue.state=state;cue.actionEnabled=false;cue.pendingSinceS=null;
  return {type:'cue-'+state,id:cue.id,label:cue.label,t:nowS};
 }
 function update(falconSnap,returnSnap){
  var events=_events;events.length=0;
  var f=falconSnap||null,r=returnSnap||null;
  var nowS=finite(f&&f.t)?f.t:(finite(r&&r.t)?r.t:null);
  /* Flight-route audit: an active cue whose snapshot stops
   * arriving never closed — after SECO handoff the destination
   * frame ticks update(null,null) (return snap only once air
   * exists), so a seco/staging/landing cue active at handoff
   * pinned its banner over the destination view forever, and a
   * drogue cue active before a skip-out apex (air gone) did the
   * same. Absent snapshot re-arms the cue to idle (not expired:
   * a chute cue must be able to fire again on re-entry). */
  if(!f)for(var fi=0;fi<_cueList.length;fi++){
   var fc=_cueList[fi];
   if(fc.id==='drogue'||fc.id==='main')continue;
   if(fc.state==='active'){events.push(close(fc,'expired',nowS));fc.state='idle';}
   fc.pendingSinceS=null;
  }
  if(!r)for(var ri=0;ri<2;ri++){
   var rc2=cues[ri?'main':'drogue'];
   if(rc2.state==='active'){events.push(close(rc2,'expired',nowS));rc2.state='idle';}
  }
  /* --- staging: snapshot.cues seconds-to-window crosses the lead.
   * Falcon Heavy has its own side-sep / centre-meco cues below, so
   * the generic staging cue stays silent there (no duplicate). --- */
  var st=cues.staging;
  if(f&&f.cues&&f.cues.staging&&f.vehicle!=='falcon-heavy'){
   var sc=f.cues.staging;
   if(st.state==='idle'&&f.phase==='ascent-s1'&&finite(sc.secondsToWindow)&&sc.secondsToWindow>=0&&sc.secondsToWindow<=LEAD_S){
    events.push(fire(st,'MECO in ~'+sc.secondsToWindow.toFixed(1)+' s — stage now to separate early, or let the autopilot stage at the reserve.',sc.secondsToWindow,false,true,nowS));
   }else if(st.state==='active'){
    st.secondsToWindow=finite(sc.secondsToWindow)?sc.secondsToWindow:null;
    if(f.phase!=='ascent-s1')events.push(close(st,'expired',nowS));
   }
  }
  /* --- Falcon Heavy: side-booster separation, centre MECO,
   * centre recovery. Windows and ETAs come from the physics cue
   * hooks; the engine only prompts, never blocks. --- */
  if(f&&f.vehicle==='falcon-heavy'&&f.cues){
   var sidesAttached=false;if(Array.isArray(f.cores))for(var ci2=0;ci2<Math.min(f.cores.length,64);ci2++){var cc=f.cores[ci2];if(cc&&cc.id!=='centre'&&cc.phase==='attached'){sidesAttached=true;break;}} /* deep-local-98: a null core threw every frame; deep-local-101: unbounded core scan per frame */
   var ss=cues['side-sep'],ssc=f.cues.sideSep;
   if(ssc){
    if(ss.state==='idle'&&f.phase==='ascent-s1'&&sidesAttached&&finite(ssc.secondsToWindow)&&ssc.secondsToWindow>=0&&ssc.secondsToWindow<=LEAD_S){
     events.push(fire(ss,'Side boosters separate in ~'+ssc.secondsToWindow.toFixed(1)+' s at their recovery reserve — separate now to release them early, or let guidance do it. They fly home to LZ-1 and LZ-2.',ssc.secondsToWindow,!!ssc.windowOpen,true,nowS));
    }else if(ss.state==='active'){
     ss.secondsToWindow=finite(ssc.secondsToWindow)?ssc.secondsToWindow:null;
     ss.windowOpen=!!ssc.windowOpen;
     if(!sidesAttached||f.phase!=='ascent-s1')events.push(close(ss,'expired',nowS));
    }
   }
   var cm=cues['centre-meco'],cmc=f.cues.centreMeco;
   if(cmc){
    if(cm.state==='idle'&&f.phase==='ascent-s1'&&!sidesAttached&&finite(cmc.secondsToWindow)&&cmc.secondsToWindow>=0&&cmc.secondsToWindow<=LEAD_S){
     events.push(fire(cm,'Centre cutoff in ~'+cmc.secondsToWindow.toFixed(1)+' s at the recovery reserve — cut off now to separate early, or let guidance do it.',cmc.secondsToWindow,!!cmc.windowOpen,true,nowS));
    }else if(cm.state==='active'){
     cm.secondsToWindow=finite(cmc.secondsToWindow)?cmc.secondsToWindow:null;
     cm.windowOpen=!!cmc.windowOpen;
     if(f.phase!=='ascent-s1')events.push(close(cm,'expired',nowS));
    }
   }
   var rc=cues.recovery,rcc=f.cues.centreRecovery;
   if(rcc){
    if(rc.state==='idle'&&rcc.windowOpen){
     events.push(fire(rc,'Centre booster cannot be recovered — its reserve cannot fund the entry and landing burns, so it will be expended. The side boosters still fly home.',null,true,true,nowS));
    }else if(rc.state==='active'){
     var centrePhase=f.booster&&f.booster.phase;
     if(centrePhase==='landed'||centrePhase==='crashed')events.push(close(rc,'expired',nowS));
    }
   }
  }
  /* --- seco: batch141 orbit-insertion window prompt --- */
  var secoCue=cues.seco;
  if(f&&f.cues&&f.cues.seco){
   if(secoCue.state==='idle'&&f.phase==='ascent-s2'&&f.cues.seco.windowOpen){
    events.push(fire(secoCue,'Orbit insertion window open — cut off now to accept this orbit, or let guidance finish insertion. Dragon separates after cutoff.',null,true,true,nowS));
   }else if(secoCue.state==='active'&&f.phase!=='ascent-s2'){
    events.push(close(secoCue,'expired',nowS));
   }
  }
  /* --- landing burn: booster nears the computed ignition altitude --- */
  var lb=cues['landing-burn'];
  if(f&&f.cues&&f.cues.landingBurn&&f.booster){
   var lc=f.cues.landingBurn;
   if(lb.state==='idle'&&f.booster.phase!=='landed'&&f.booster.phase!=='crashed'&&f.booster.phase!=='landingburn'&&finite(lc.secondsToWindow)&&lc.secondsToWindow>=0&&lc.secondsToWindow<=LEAD_S){ /* deep-local-101: fired for a landed booster */
    events.push(fire(lb,'Landing burn in ~'+lc.secondsToWindow.toFixed(1)+' s — the autopilot fires at the computed ignition altitude.',lc.secondsToWindow,!!lc.windowOpen,true,nowS));
   }else if(lb.state==='active'){
    lb.secondsToWindow=finite(lc.secondsToWindow)?lc.secondsToWindow:null;
    lb.windowOpen=!!lc.windowOpen;
    if(f.booster.phase==='landingburn'||f.booster.phase==='landed'||f.booster.phase==='crashed')events.push(close(lb,'expired',nowS));
   }
  }
  /* --- drogue / main: Dragon descent windows --- */
  for(var ci=0;ci<2;ci++){
   var which=ci?'main':'drogue',w=ci?MAIN:DROGUE,cue=cues[which];
   if(!r)break;
   var deployed=which==='drogue'
    ?(r.chuteStatus==='drogue'||r.chuteStatus==='main')
    :(r.chuteStatus==='main');
   var failed=r.failure==='parachute-failure'||r.failure==='thermal-breakup'||
    r.failure==='structural-breakup'||r.failure==='impact-destruction'||r.destroyed||
    r.chuteStatus==='failed'||r.phase==='impact'||r.phase==='chute-failure'||
    (r.done&&!deployed);
   var eta=secondsToChuteWindow(r,which);
   var open=chuteWindowOpen(r,which);
   if(cue.state==='idle'){
    var armed=which==='drogue'
     ?(r.chuteStatus==='armed'||r.chuteStatus==='held')
     :(r.chuteStatus==='drogue');
    if(armed&&eta!==null&&eta<=LEAD_S&&!deployed&&!failed){
     var detail=open
      ?(which==='drogue'?'Drogue window open — deploy now.':'Main window open — deploy now.')
      :(r.speedRel>w.maxSpeedMps
       ?'Window at '+Math.round(w.altM)+' m in ~'+eta.toFixed(1)+' s — press Deploy to queue; it fires at ≤ '+w.maxSpeedMps+' m/s in the envelope.'
       :'Window at '+Math.round(w.altM)+' m in ~'+eta.toFixed(1)+' s — press Deploy to queue the full sequence; it fires in the envelope.');
     events.push(fire(cue,detail,eta,open,true,nowS)); /* Deploy queues until envelope: button live before window opens */
    }
   }else if(cue.state==='active'){
    cue.secondsToWindow=eta;cue.windowOpen=open;
    cue.actionEnabled=true; /* queued Deploy, never window-refused */
    var dkey=open?-1:(r.speedRel>w.maxSpeedMps?-2:(eta===null?-3:Math.round(eta*10)));
    if(dkey!==_detailKey[which]){
     _detailKey[which]=dkey;
     cue.detail=open
      ?(which==='drogue'?'Drogue window open — deploy now.':'Main window open — deploy now.')
      :(r.speedRel>w.maxSpeedMps
       ?'Window at '+Math.round(w.altM)+' m — press Deploy to queue; it fires at ≤ '+w.maxSpeedMps+' m/s in the envelope.'
       :'Window at '+Math.round(w.altM)+' m in ~'+(eta===null?'?':eta.toFixed(1))+' s — press Deploy to queue.');
    }
    if(deployed)events.push(close(cue,'done',nowS));
    else if(failed)events.push(close(cue,'missed',nowS));
   }
  }
  /* --- booster heat: protection crossed 60% — warn once, with the
   * live remaining % and the time-to-exhaustion when the damage rate
   * gives a useful one. The hook's ETA alone is not a reliable 2–3 s
   * lead: in a hot reentry it never drops below ~40 s (the booster
   * cools as it slows), while the 60% crossing is a discrete event
   * that fires ~20–30 s before breakup and never in a nominal
   * flight (probe: nominal min remaining 0.895, hot reentry 0.56,
   * starved entry burn 0.0). */
  var bh=cues['booster-heat'];
  if(f&&f.cues&&f.cues.boosterHeat){
   var hh=f.cues.boosterHeat;
   var bth=f.booster&&f.booster.thermal?f.booster.thermal:null;
   var remain=bth&&finite(bth.thermalRemaining)?Math.max(0,Math.min(1,bth.thermalRemaining)):null; /* deep-local-98: remain 1e308 printed Infinity% */
   var heta=finite(hh.secondsToWindow)&&hh.secondsToWindow>=0?hh.secondsToWindow:null; /* deep-local-101: negative ETA printed 'exhausted in ~-5.0 s' */
   var hstw=(heta!==null&&heta<=600)?heta:null;
   var hkey=Math.round((remain!==null?remain:0)*100)*100000+(hstw!==null?Math.round(hstw*10)+1:0);
   var hdetail=null;
   if((bh.state==='active'||(bh.state==='idle'&&hh.windowOpen))&&hkey!==_detailKey['booster-heat']){
    _detailKey['booster-heat']=hkey;
    hdetail=(remain!==null?'Thermal protection at '+Math.round(remain*100)+'%':'Thermal protection degrading')+(hstw!==null?' — exhausted in ~'+hstw.toFixed(1)+' s at the current damage rate.':' — slow the reentry or fly nose-first to cool it.'); /* deep-local-101: unknown remaining printed as 0% */
   }
   if(bh.state==='idle'){
    if(hh.windowOpen&&!(f.booster&&['landed','crashed','aborted'].indexOf(f.booster.phase)>=0))events.push(fire(bh,hdetail!==null?hdetail:bh.detail,hstw,true,true,nowS)); /* deep-local-101 */
   }else if(bh.state==='active'){
    if(hdetail!==null)bh.detail=hdetail;bh.secondsToWindow=hstw;
    if(bth&&bth.thermalRemaining<=0)events.push(close(bh,'missed',nowS));
    else if(!f.booster||['landed','crashed','uncontrolled','aborted'].indexOf(f.booster.phase)>=0)events.push(close(bh,'expired',nowS));
   }
  }
  /* --- booster attitude: spin / loss of control. The hook's raw
   * window (alpha > 30 deg or rate > 15 deg/s) opens on every
   * nominal flight, so the cue uses the solver's own tumble line
   * instead (see the constants above): rate above the tumble rate
   * with air to tumble in, or alpha above 60 deg in the descent
   * phases, held for ATT_PERSIST_S. Acting re-engages the
   * autopilot; missing it ends in a tumble or a crash. */
  var ba=cues['booster-attitude'];
  if(f&&f.booster){
   var att=f.booster.attitude,bph=f.booster.phase;
   var om=NaN,al=NaN;
   if(att&&Array.isArray(att.angularVelocityDegS)&&att.angularVelocityDegS.length>=3){
    var ox=finite(att.angularVelocityDegS[0])?att.angularVelocityDegS[0]:0,oy=finite(att.angularVelocityDegS[1])?att.angularVelocityDegS[1]:0,oz=finite(att.angularVelocityDegS[2])?att.angularVelocityDegS[2]:0;
    om=Math.hypot(ox,oy,oz); /* deep-local-98: ox*ox overflowed to Infinity at |rate|>1e154, finite(om) then suppressed a real tumble cue */
   }
   if(att&&finite(att.alphaDeg))al=att.alphaDeg;
   var severe=false;
   if(RISK_PHASES[bph]&&finite(f.booster.q)&&f.booster.q>1000&&finite(f.booster.altitude)&&f.booster.altitude<100000){
    if(finite(om)&&om>TUMBLE_OMEGA_DEG_S)severe=true;
    else if((bph==='descent'||bph==='entryburn'||bph==='landingburn')&&finite(al)&&Math.abs(al)>ATT_ALPHA_DEG)severe=true;
   }
   if(ba.state==='idle'){
    if(severe){
     if(ba.pendingSinceS===null||(nowS!==null&&nowS<ba.pendingSinceS))ba.pendingSinceS=nowS; /* deep-local-101: clock rebase stalled the persist timer */
     else if(nowS!==null&&nowS-ba.pendingSinceS>=ATT_PERSIST_S){
      var adetail='Angular rate '+(finite(om)?om.toFixed(0):'?')+'°/s, angle of attack '+(finite(al)?al.toFixed(0):'?')+'° — the booster is losing attitude control. Autopilot can still recover it.';
      events.push(fire(ba,adetail,null,true,true,nowS));
     }
    }else ba.pendingSinceS=null;
   }else if(ba.state==='active'){
    if(f.booster.phase==='uncontrolled'||(att&&att.tumble))events.push(close(ba,'missed',nowS));
    else if(['landed','crashed','aborted'].indexOf(f.booster.phase)>=0)events.push(close(ba,'expired',nowS));
    else if(!severe)events.push(close(ba,'expired',nowS));
   }
  }
  _active.length=0;
  for(var ai=0;ai<_cueList.length;ai++)
   if(_cueList[ai].state==='active')_active.push(_cueList[ai]);
  return _result;
 }
 function act(id){
  var cue=Object.prototype.hasOwnProperty.call(cues,id)?cues[id]:null; /* deep-local-98: act('constructor') read the inherited Object */
  if(!cue)return {ok:false,reason:'unknown-cue'};
  if(cue.state!=='active')return {ok:false,reason:'not-active'};
  /* deep-local-101: act() returned ok:true and marked the cue
   * done even with no handler wired (nothing queued/staged —
   * fake success), and a throwing handler killed the caller's
   * frame tick. No handler / handler error keeps the cue
   * active and says so. */
  var handler=null;
  if(id==='drogue'||id==='main')handler=h.deploy; /* Deploy queues the full sequence (deep-local-42) */
  else if(id==='staging'||id==='side-sep'||id==='centre-meco'||id==='seco')handler=h.stage; /* batch157 seco act routes to stage */
  else if(id==='recovery'||id==='landing-burn'||id==='booster-heat')handler=h.watchBooster;
  else if(id==='booster-attitude')handler=h.recover;
  if(typeof handler!=='function')return {ok:false,reason:'no-handler'};
  try{handler(cue);}catch(e){return {ok:false,reason:'handler-error'};}
  cue.state='done';cue.actionEnabled=false;
  return {ok:true};
 }
 function dismiss(id){
  var cue=Object.prototype.hasOwnProperty.call(cues,id)?cues[id]:null;
  if(!cue||cue.state!=='active')return false;
  cue.state='expired';cue.actionEnabled=false;
  return true;
 }
 function reset(){for(var i=0;i<_cueList.length;i++){var c=_cueList[i];c.state='idle';c.detail='';c.secondsToWindow=null;c.windowOpen=false;c.actionEnabled=false;c.firedAtS=null;c.pendingSinceS=null;}_detailKey.drogue=_detailKey.main=_detailKey['booster-heat']=-Infinity;}
 return {
  LEAD_S:LEAD_S,DROGUE:DROGUE,MAIN:MAIN,TUMBLE_OMEGA_DEG_S:TUMBLE_OMEGA_DEG_S,ATT_PERSIST_S:ATT_PERSIST_S,ATT_ALPHA_DEG:ATT_ALPHA_DEG,
  cues:cues,update:update,act:act,dismiss:dismiss,reset:reset,
  active:function(){var out=[];for(var i=0;i<_cueList.length;i++)if(_cueList[i].state==='active')out.push(_cueList[i]);return out;}
 };
}

var api={createCueEngine:createCueEngine,LEAD_S:LEAD_S,DROGUE:DROGUE,MAIN:MAIN,
 TUMBLE_OMEGA_DEG_S:TUMBLE_OMEGA_DEG_S,ATT_PERSIST_S:ATT_PERSIST_S,ATT_ALPHA_DEG:ATT_ALPHA_DEG,
 secondsToChuteWindow:secondsToChuteWindow,chuteWindowOpen:chuteWindowOpen};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseCues=api;
})(typeof window!=='undefined'?window:globalThis);
