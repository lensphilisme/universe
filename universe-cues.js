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
 *   drogue       — Dragon nears the 18,000 ft / 160 m/s drogue window
 *                  (thresholds in universe-dragon-return.js); "Deploy"
 *                  issues controls({deploy:true}) — but only while the
 *                  window is actually open. Deploying early fails the
 *                  chute in the solver, so the cue action is gated on
 *                  the window; the raw "Request chute" button in the
 *                  Return Lab stays the free path (physics decides).
 *   main         — same for the 6,000 ft / 55 m/s main window.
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
var DROGUE={altM:5486.4,maxSpeedMps:160};
var MAIN={altM:1828.8,maxSpeedMps:55};
var MISS_ALT_M=150; // below this without chutes the solver fails them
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
var RISK_PHASES={coast:1,descent:1,entryburn:1,landingburn:1};

function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
function finite(x){return typeof x==='number'&&Number.isFinite(x);}

/* Seconds until the capsule descends to the chute window altitude, from
 * the live vertical speed. null when not descending (or no state). */
function secondsToChuteWindow(snap,which){
 if(!snap||!finite(snap.altitude)||!finite(snap.radialSpeed))return null;
 if(snap.radialSpeed>=0)return null;
 var target=which==='main'?MAIN.altM:DROGUE.altM;
 return Math.max(0,(snap.altitude-target)/-snap.radialSpeed);
}
/* Is the window actually open right now — altitude AND speed inside
 * the solver thresholds, still descending, chute not yet out? */
function chuteWindowOpen(snap,which){
 if(!snap||!finite(snap.altitude)||!finite(snap.speedRel)||!finite(snap.radialSpeed))return false;
 if(snap.radialSpeed>=0)return false;
 var w=which==='main'?MAIN:DROGUE;
 if(snap.altitude>w.altM||snap.speedRel>w.maxSpeedMps)return false;
 if(which==='drogue')return snap.chuteStatus!=='drogue'&&snap.chuteStatus!=='main'&&snap.chuteStatus!=='failed';
 return snap.chuteStatus==='drogue';
}
/* Missions-module cross-check with the solver thresholds. Returns true
 * when the module is absent (nothing to check against) or agrees. */
function missionsAgrees(snap,which){
 var M=root.UniverseMissions;
 if(!M||typeof M.parachuteConditions!=='function')return true;
 try{
  var c=M.parachuteConditions({
   altitude:snap.altitude,verticalSpeedMps:snap.radialSpeed,speed:snap.speedRel,
   drogueDeployed:snap.chuteStatus==='drogue'||snap.chuteStatus==='main',
   mainDeployed:snap.chuteStatus==='main'
  },{drogueAltitudeM:DROGUE.altM,drogueMaxSpeedMps:DROGUE.maxSpeedMps,
      mainAltitudeM:MAIN.altM,mainMaxSpeedMps:MAIN.maxSpeedMps});
  return !!c[which].ready;
 }catch(e){return true;}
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
  var events=[],f=falconSnap||null,r=returnSnap||null;
  var nowS=finite(f&&f.t)?f.t:(finite(r&&r.t)?r.t:null);
  /* --- staging: snapshot.cues seconds-to-window crosses the lead.
   * Falcon Heavy has its own side-sep / centre-meco cues below, so
   * the generic staging cue stays silent there (no duplicate). --- */
  var st=cues.staging;
  if(f&&f.cues&&f.cues.staging&&f.vehicle!=='falcon-heavy'){
   var sc=f.cues.staging;
   if(st.state==='idle'&&f.phase==='ascent-s1'&&finite(sc.secondsToWindow)&&sc.secondsToWindow<=LEAD_S){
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
   var sidesAttached=Array.isArray(f.cores)&&f.cores.some(function(c){return c.id!=='centre'&&c.phase==='attached';});
   var ss=cues['side-sep'],ssc=f.cues.sideSep;
   if(ssc){
    if(ss.state==='idle'&&f.phase==='ascent-s1'&&sidesAttached&&finite(ssc.secondsToWindow)&&ssc.secondsToWindow<=LEAD_S){
     events.push(fire(ss,'Side boosters separate in ~'+ssc.secondsToWindow.toFixed(1)+' s at their recovery reserve — separate now to release them early, or let guidance do it. They fly home to LZ-1 and LZ-2.',ssc.secondsToWindow,!!ssc.windowOpen,true,nowS));
    }else if(ss.state==='active'){
     ss.secondsToWindow=finite(ssc.secondsToWindow)?ssc.secondsToWindow:null;
     ss.windowOpen=!!ssc.windowOpen;
     if(!sidesAttached||f.phase!=='ascent-s1')events.push(close(ss,'expired',nowS));
    }
   }
   var cm=cues['centre-meco'],cmc=f.cues.centreMeco;
   if(cmc){
    if(cm.state==='idle'&&f.phase==='ascent-s1'&&!sidesAttached&&finite(cmc.secondsToWindow)&&cmc.secondsToWindow<=LEAD_S){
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
   if(lb.state==='idle'&&finite(lc.secondsToWindow)&&lc.secondsToWindow<=LEAD_S){
    events.push(fire(lb,'Landing burn in ~'+lc.secondsToWindow.toFixed(1)+' s — the autopilot fires at the computed ignition altitude.',lc.secondsToWindow,!!lc.windowOpen,true,nowS));
   }else if(lb.state==='active'){
    lb.secondsToWindow=finite(lc.secondsToWindow)?lc.secondsToWindow:null;
    lb.windowOpen=!!lc.windowOpen;
    if(f.booster.phase==='landingburn'||f.booster.phase==='landed'||f.booster.phase==='crashed')events.push(close(lb,'expired',nowS));
   }
  }
  /* --- drogue / main: Dragon descent windows --- */
  [['drogue',DROGUE],['main',MAIN]].forEach(function(pair){
   var which=pair[0],w=pair[1],cue=cues[which];
   if(!r)return;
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
       ?'Window at '+Math.round(w.altM)+' m in ~'+eta.toFixed(1)+' s — slow to ≤ '+w.maxSpeedMps+' m/s first.'
       :'Window at '+Math.round(w.altM)+' m in ~'+eta.toFixed(1)+' s — deploy at ≤ '+Math.round(w.altM)+' m and ≤ '+w.maxSpeedMps+' m/s.');
     events.push(fire(cue,detail,eta,open,open&&missionsAgrees(r,which),nowS));
    }
   }else if(cue.state==='active'){
    cue.secondsToWindow=eta;cue.windowOpen=open;
    cue.actionEnabled=open&&missionsAgrees(r,which);
    cue.detail=open
     ?(which==='drogue'?'Drogue window open — deploy now.':'Main window open — deploy now.')
     :(r.speedRel>w.maxSpeedMps
      ?'Window at '+Math.round(w.altM)+' m — slow to ≤ '+w.maxSpeedMps+' m/s first.'
      :'Window at '+Math.round(w.altM)+' m in ~'+(eta===null?'?':eta.toFixed(1))+' s.');
    if(deployed)events.push(close(cue,'done',nowS));
    else if(failed)events.push(close(cue,'missed',nowS));
   }
  });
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
   var remain=bth&&finite(bth.thermalRemaining)?bth.thermalRemaining:null;
   var heta=finite(hh.secondsToWindow)?hh.secondsToWindow:null;
   var hstw=(heta!==null&&heta<=600)?heta:null;
   var hdetail='Thermal protection at '+Math.round((remain!==null?remain:0)*100)+'%'+(hstw!==null?' — exhausted in ~'+hstw.toFixed(1)+' s at the current damage rate.':' — slow the reentry or fly nose-first to cool it.');
   if(bh.state==='idle'){
    if(hh.windowOpen)events.push(fire(bh,hdetail,hstw,true,true,nowS));
   }else if(bh.state==='active'){
    bh.detail=hdetail;bh.secondsToWindow=hstw;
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
    var ox=att.angularVelocityDegS[0]||0,oy=att.angularVelocityDegS[1]||0,oz=att.angularVelocityDegS[2]||0;
    om=Math.sqrt(ox*ox+oy*oy+oz*oz);
   }
   if(att&&finite(att.alphaDeg))al=att.alphaDeg;
   var severe=false;
   if(RISK_PHASES[bph]&&finite(f.booster.q)&&f.booster.q>1000&&finite(f.booster.altitude)&&f.booster.altitude<100000){
    if(finite(om)&&om>TUMBLE_OMEGA_DEG_S)severe=true;
    else if((bph==='descent'||bph==='entryburn'||bph==='landingburn')&&finite(al)&&Math.abs(al)>ATT_ALPHA_DEG)severe=true;
   }
   if(ba.state==='idle'){
    if(severe){
     if(ba.pendingSinceS===null)ba.pendingSinceS=nowS;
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
  var active=Object.keys(cues).map(function(k){return cues[k];}).filter(function(c){return c.state==='active';});
  return {active:active,events:events};
 }
 function act(id){
  var cue=cues[id];
  if(!cue)return {ok:false,reason:'unknown-cue'};
  if(cue.state!=='active')return {ok:false,reason:'not-active'};
  if((id==='drogue'||id==='main')){
   if(!cue.windowOpen||!cue.actionEnabled)return {ok:false,reason:'window-closed'};
   if(typeof h.deploy==='function')h.deploy(cue);
  }else if(id==='staging'||id==='side-sep'||id==='centre-meco'||id==='seco'){ /* batch157 seco act routes to stage */
   if(typeof h.stage==='function')h.stage(cue);
  }else if(id==='recovery'){
   if(typeof h.watchBooster==='function')h.watchBooster(cue);
  }else if(id==='landing-burn'){
   if(typeof h.watchBooster==='function')h.watchBooster(cue);
  }else if(id==='booster-heat'){
   if(typeof h.watchBooster==='function')h.watchBooster(cue);
  }else if(id==='booster-attitude'){
   if(typeof h.recover==='function')h.recover(cue);
  }
  cue.state='done';cue.actionEnabled=false;
  return {ok:true};
 }
 function dismiss(id){
  var cue=cues[id];
  if(!cue||cue.state!=='active')return false;
  cue.state='expired';cue.actionEnabled=false;
  return true;
 }
 function reset(){Object.keys(cues).forEach(function(k){var c=cues[k];c.state='idle';c.detail='';c.secondsToWindow=null;c.windowOpen=false;c.actionEnabled=false;c.firedAtS=null;c.pendingSinceS=null;});}
 return {
  LEAD_S:LEAD_S,DROGUE:DROGUE,MAIN:MAIN,TUMBLE_OMEGA_DEG_S:TUMBLE_OMEGA_DEG_S,ATT_PERSIST_S:ATT_PERSIST_S,ATT_ALPHA_DEG:ATT_ALPHA_DEG,
  cues:cues,update:update,act:act,dismiss:dismiss,reset:reset,
  active:function(){return Object.keys(cues).map(function(k){return cues[k];}).filter(function(c){return c.state==='active';});}
 };
}

var api={createCueEngine:createCueEngine,LEAD_S:LEAD_S,DROGUE:DROGUE,MAIN:MAIN,
 TUMBLE_OMEGA_DEG_S:TUMBLE_OMEGA_DEG_S,ATT_PERSIST_S:ATT_PERSIST_S,ATT_ALPHA_DEG:ATT_ALPHA_DEG,
 secondsToChuteWindow:secondsToChuteWindow,chuteWindowOpen:chuteWindowOpen};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseCues=api;
})(typeof window!=='undefined'?window:globalThis);
