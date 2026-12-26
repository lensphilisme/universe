
















































(function(root){'use strict';
var LEAD_S=3;
var DROGUE=Object.freeze({altM:5486.4,maxSpeedMps:180});
var MAIN=Object.freeze({altM:1828.8,maxSpeedMps:80});












var TUMBLE_OMEGA_DEG_S=0.5*180/Math.PI;
var ATT_PERSIST_S=0.5;
var ATT_ALPHA_DEG=60;
var RISK_PHASES=Object.create(null);RISK_PHASES.coast=RISK_PHASES.descent=RISK_PHASES.entryburn=RISK_PHASES.landingburn=1;

function finite(x){return typeof x==='number'&&Number.isFinite(x);}



function secondsToChuteWindow(snap,which){
 if(which!=='drogue'&&which!=='main')return null;
 if(!snap||!finite(snap.altitude)||!finite(snap.radialSpeed))return null;
 if(snap.radialSpeed>=0)return null;
 var target=which==='main'?MAIN.altM:DROGUE.altM;
 var eta=Math.max(0,(snap.altitude-target)/-snap.radialSpeed);


 return Number.isFinite(eta)?eta:null;
}


function chuteWindowOpen(snap,which){
 if(which!=='drogue'&&which!=='main')return false;
 if(!snap||!finite(snap.altitude)||!finite(snap.speedRel)||!finite(snap.radialSpeed))return false;
 if(snap.altitude<0||snap.speedRel<0)return false;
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





  'side-sep':fresh('side-sep','Side boosters separate soon','Separate now','stage'),
  'centre-meco':fresh('centre-meco','Centre cutoff approaches','Cut off now','stage'),
  recovery:fresh('recovery','Centre booster recovery','Watch booster','watch'),
  'landing-burn':fresh('landing-burn','Booster landing burn approaches','Watch booster','watch'),
  seco:fresh('seco','Orbit insertion approaches','Cut off now','stage'),
  drogue:fresh('drogue','Drogue window approaches','Deploy drogue','deploy'),
  main:fresh('main','Main window approaches','Deploy main','deploy'),
  'booster-heat':fresh('booster-heat','Booster heating — thermal protection degrading','Watch booster','watch'),
  'booster-attitude':fresh('booster-attitude','Booster attitude — spin / loss of control','Autopilot: recover','recover')
 };








 var _cueList=Object.keys(cues).map(function(k){return cues[k];});
 var _events=[],_active=[],_result={active:_active,events:_events};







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



  if(f&&f.vehicle==='falcon-heavy'&&f.cues){
   var sidesAttached=false;if(Array.isArray(f.cores))for(var ci2=0;ci2<Math.min(f.cores.length,64);ci2++){var cc=f.cores[ci2];if(cc&&cc.id!=='centre'&&cc.phase==='attached'){sidesAttached=true;break;}}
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

  var secoCue=cues.seco;
  if(f&&f.cues&&f.cues.seco){
   if(secoCue.state==='idle'&&f.phase==='ascent-s2'&&f.cues.seco.windowOpen){
    events.push(fire(secoCue,'Orbit insertion window open — cut off now to accept this orbit, or let guidance finish insertion. Dragon separates after cutoff.',null,true,true,nowS));
   }else if(secoCue.state==='active'&&f.phase!=='ascent-s2'){
    events.push(close(secoCue,'expired',nowS));
   }
  }

  var lb=cues['landing-burn'];
  if(f&&f.cues&&f.cues.landingBurn&&f.booster){
   var lc=f.cues.landingBurn;
   if(lb.state==='idle'&&f.booster.phase!=='landed'&&f.booster.phase!=='crashed'&&f.booster.phase!=='landingburn'&&finite(lc.secondsToWindow)&&lc.secondsToWindow>=0&&lc.secondsToWindow<=LEAD_S){
    events.push(fire(lb,'Landing burn in ~'+lc.secondsToWindow.toFixed(1)+' s — the autopilot fires at the computed ignition altitude.',lc.secondsToWindow,!!lc.windowOpen,true,nowS));
   }else if(lb.state==='active'){
    lb.secondsToWindow=finite(lc.secondsToWindow)?lc.secondsToWindow:null;
    lb.windowOpen=!!lc.windowOpen;
    if(f.booster.phase==='landingburn'||f.booster.phase==='landed'||f.booster.phase==='crashed')events.push(close(lb,'expired',nowS));
   }
  }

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
     events.push(fire(cue,detail,eta,open,true,nowS));
    }
   }else if(cue.state==='active'){
    cue.secondsToWindow=eta;cue.windowOpen=open;
    cue.actionEnabled=true;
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








  var bh=cues['booster-heat'];
  if(f&&f.cues&&f.cues.boosterHeat){
   var hh=f.cues.boosterHeat;
   var bth=f.booster&&f.booster.thermal?f.booster.thermal:null;
   var remain=bth&&finite(bth.thermalRemaining)?Math.max(0,Math.min(1,bth.thermalRemaining)):null;
   var heta=finite(hh.secondsToWindow)&&hh.secondsToWindow>=0?hh.secondsToWindow:null;
   var hstw=(heta!==null&&heta<=600)?heta:null;
   var hkey=Math.round((remain!==null?remain:0)*100)*100000+(hstw!==null?Math.round(hstw*10)+1:0);
   var hdetail=null;
   if((bh.state==='active'||(bh.state==='idle'&&hh.windowOpen))&&hkey!==_detailKey['booster-heat']){
    _detailKey['booster-heat']=hkey;
    hdetail=(remain!==null?'Thermal protection at '+Math.round(remain*100)+'%':'Thermal protection degrading')+(hstw!==null?' — exhausted in ~'+hstw.toFixed(1)+' s at the current damage rate.':' — slow the reentry or fly nose-first to cool it.');
   }
   if(bh.state==='idle'){
    if(hh.windowOpen&&!(f.booster&&['landed','crashed','aborted'].indexOf(f.booster.phase)>=0))events.push(fire(bh,hdetail!==null?hdetail:bh.detail,hstw,true,true,nowS));
   }else if(bh.state==='active'){
    if(hdetail!==null)bh.detail=hdetail;bh.secondsToWindow=hstw;
    if(bth&&bth.thermalRemaining<=0)events.push(close(bh,'missed',nowS));
    else if(!f.booster||['landed','crashed','uncontrolled','aborted'].indexOf(f.booster.phase)>=0)events.push(close(bh,'expired',nowS));
   }
  }







  var ba=cues['booster-attitude'];
  if(f&&f.booster){
   var att=f.booster.attitude,bph=f.booster.phase;
   var om=NaN,al=NaN;
   if(att&&Array.isArray(att.angularVelocityDegS)&&att.angularVelocityDegS.length>=3){
    var ox=finite(att.angularVelocityDegS[0])?att.angularVelocityDegS[0]:0,oy=finite(att.angularVelocityDegS[1])?att.angularVelocityDegS[1]:0,oz=finite(att.angularVelocityDegS[2])?att.angularVelocityDegS[2]:0;
    om=Math.hypot(ox,oy,oz);
   }
   if(att&&finite(att.alphaDeg))al=att.alphaDeg;
   var severe=false;
   if(RISK_PHASES[bph]&&finite(f.booster.q)&&f.booster.q>1000&&finite(f.booster.altitude)&&f.booster.altitude<100000){
    if(finite(om)&&om>TUMBLE_OMEGA_DEG_S)severe=true;
    else if((bph==='descent'||bph==='entryburn'||bph==='landingburn')&&finite(al)&&Math.abs(al)>ATT_ALPHA_DEG)severe=true;
   }
   if(ba.state==='idle'){
    if(severe){
     if(ba.pendingSinceS===null||(nowS!==null&&nowS<ba.pendingSinceS))ba.pendingSinceS=nowS;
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
  var cue=Object.prototype.hasOwnProperty.call(cues,id)?cues[id]:null;
  if(!cue)return {ok:false,reason:'unknown-cue'};
  if(cue.state!=='active')return {ok:false,reason:'not-active'};





  var handler=null;
  if(id==='drogue'||id==='main')handler=h.deploy;
  else if(id==='staging'||id==='side-sep'||id==='centre-meco'||id==='seco')handler=h.stage;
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
