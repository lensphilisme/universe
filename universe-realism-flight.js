/* deep-local-84: Simulation-only landing-hazard screening, verbatim from core.
   Sole caller is the physical-contact path in app.js; Observation never
   loads this file (observation manifest excludes it). */
(function(root){'use strict';
root.UniverseRealism._registerFlight(function(core){
const BODIES=core.BODIES,localSurveyCoverage=core.localSurveyCoverage,localPatch=core.localPatch;
/* DEM-scale screening, not lidar. A coarse grid must never certify that
   the landing footprint is obstacle-free. Native horizontal spacing is
   reported separately from interpolation spacing. */
function landingHazards(dem,lat,lon,id,footprintM=25){
 if(!dem?.heights||!(dem.width>1&&dem.height>1))return {status:'unavailable',obstacles:'unknown'};
 const radius=(BODIES[id]?.radiusKm||6371)*1000,cell=dem.spacingDegrees>0?dem.spacingDegrees*Math.PI/180*radius:null,dy=cell||Math.PI*radius/(dem.height-1),dx=cell?cell*Math.max(.001,Math.cos(lat*Math.PI/180)):2*Math.PI*radius*Math.max(.001,Math.cos(lat*Math.PI/180))/(dem.width-1);
 const survey=localSurveyCoverage(dem,lat,lon),native=survey?.weight===1&&Number.isFinite(survey.nativeSpacingM)?survey.nativeSpacingM:Math.max(dx,dy);
 const span=Math.max(footprintM*2,native*2),patch=localPatch(dem,lat,lon,span,9,id);
 if(!patch||!patch.heights.every(Number.isFinite))return {status:'unavailable',obstacles:'unknown'};
 const d=span/8,h=patch.heights;let maxSlope=0;
 for(let j=1;j<8;j++)for(let i=1;i<8;i++){const sx=(h[j*9+i+1]-h[j*9+i-1])/(2*d),sz=(h[(j+1)*9+i]-h[(j-1)*9+i])/(2*d);maxSlope=Math.max(maxSlope,Math.atan(Math.hypot(sx,sz))*180/Math.PI);}
 const centerSlope=Math.atan(Math.hypot((h[41]-h[39])/(2*d),(h[49]-h[31])/(2*d)))*180/Math.PI;
 const resolved=native<=footprintM/4;
 return {status:maxSlope>12?'steep terrain':resolved?'footprint sampled; obstacles unverified':'coarse terrain only',obstacles:'unknown',nativeSpacingM:native,screeningSpanM:span,centerSlopeDeg:centerSlope,maxSlopeDeg:maxSlope,reliefM:Math.max(...h)-Math.min(...h),footprintResolved:resolved,source:survey?.weight===1?survey.source:dem.source||'global DEM',localSurveyWeight:survey?.weight||0};
}
return {landingHazards:landingHazards};
});
})(typeof window!=='undefined'?window:globalThis);
