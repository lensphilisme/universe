/* universe-return-preview.js — pre-flight return planning (Package 2,
 * item 9) and the warn-and-allow start assessment (item 4a). DOM-free.
 *
 * predictReturn() runs the SAME deterministic return solver headlessly
 * — the UniverseReturnProof pattern — with the user's chosen profile /
 * atmosphere / shield, from the live orbital state (or a 200 km
 * circular reference orbit when there is no flight state yet). No
 * second solver: the prediction is whatever the solver itself does.
 *
 * assessReturnStart() is the Dragon-return gate as a pure function:
 * it never refuses a return that has a state to fly from — a
 * sub-orbital orbit or a missing V60 model only adds a warning.
 * The only thing that cannot start is a return with no state at all,
 * or one asked for while the Falcon is still flying (sequencing, not
 * a physics refusal: the return loop only runs after mission end).
 */
(function(root){'use strict';
var MAX_STEPS=40000,STEP_S=0.5;
var OUTCOME_LABELS={
 'sea-level-contact':'sea-level contact',
 'impact':'impact',
 'breakup':'thermal breakup',
 'thermal-breakup':'thermal breakup',
 'timeout':'no contact (timeout)'
};
function fmtDuration(s){
 if(!Number.isFinite(s))return '?';
 var total=Math.round(s),m=Math.floor(total/60),ss=total%60;
 return m>0?m+'m '+String(ss).padStart(2,'0')+'s':ss+'s';
}
function predictReturn(solver,initial,opts){
 var m=solver.create(initial,opts||{});
 var s=m.snapshot(),steps=0;
 while(!m.done&&steps++<MAX_STEPS)s=m.step(STEP_S);
 return {
  outcome:s.failure==='thermal-breakup'?'breakup':s.phase,failure:s.failure||null, /* debris falls to impact; preview outcome stays breakup */done:m.done,
  durationS:s.t,peakHeatKwM2:s.peakHeatWm2/1000,
  heatLoadMJm2:s.heatLoadJm2/1e6,shieldRemaining:s.shieldRemaining,
  stain:s.stain,suborbital:!!s.suborbital,
  touchdownSpeedMps:s.speedRel,events:s.events
 };
}
function assessReturnStart(snap,modelLoaded,missionDone){
 if(missionDone===false)
  return {canStart:false,warnings:['Falcon still flying — the return starts when the mission ends.']};
 if(!snap||!Array.isArray(snap.position)||!Array.isArray(snap.velocity)||
    snap.position.length!==3||snap.velocity.length!==3||
    !snap.position.concat(snap.velocity).every(Number.isFinite))
  return {canStart:false,warnings:['No flight state yet — fly the Falcon first. There is nothing to return from.']};
 var warnings=[];
 if(!snap.orbit||!(snap.orbit.periapsisAltitude>=140000))
  warnings.push('returning from a sub-orbital / unstable orbit — this will likely fail');
 if(!modelLoaded)
  warnings.push('V60 model not loaded — the capsule visual will be missing, the physics still flies');
 return {canStart:true,warnings:warnings};
}
function formatPreview(pred,sourceNote){
 var label=OUTCOME_LABELS[pred.outcome]||pred.outcome;
 var text='Preview ('+(sourceNote||'chosen settings')+', auto chutes): expected '+label+
  ' in '+fmtDuration(pred.durationS)+
  ' · peak heat '+Math.round(pred.peakHeatKwM2)+' kW/m²'+
  ' · dose '+pred.heatLoadMJm2.toFixed(0)+' MJ/m²'+
  ' · shield '+Math.round(pred.shieldRemaining*100)+'% left';
 if(pred.suborbital)text+=' · from a sub-orbital state';
 if(pred.failure)text='⚠ Predicted '+pred.failure+' — '+text;
 return text;
}
var api={predictReturn:predictReturn,assessReturnStart:assessReturnStart,
 formatPreview:formatPreview,MAX_STEPS:MAX_STEPS,STEP_S:STEP_S};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseReturnPreview=api;
})(typeof window!=='undefined'?window:globalThis);
