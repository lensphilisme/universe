/* deep-local-81/85: Observation-only PLACES + camera collision +
   phaseAngleDeg/travelPlan, verbatim from core. Sole app caller of the
   latter two is startRealTravel (@world:observation-marked); Simulation
   never loads this file (simulation manifest excludes it). */
(function(root){'use strict';
root.UniverseRealism._registerObservation(function(core){
const BODIES=core.BODIES,separationKm=core.separationKm,orbitBounds=core.orbitBounds,angularDiameterDeg=core.angularDiameterDeg;
/* Swept segment/sphere collision: returns the earliest point on prev->next
   that is outside every sphere, so a fast camera cannot tunnel through a
   moon between frames. bodies: [{center:[x,y,z],radius}] in scene units. */
function resolveSegmentCollision(prev,next,bodies){
 let p=prev.slice(),hit=null;
 for(let iter=0;iter<3;iter++){
  let moved=false;
  for(const b of bodies||[]){
   const c=b.center,r=b.radius;
   const d=[next[0]-p[0],next[1]-p[1],next[2]-p[2]];
   const f=[p[0]-c[0],p[1]-c[1],p[2]-c[2]];
   const A=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];
   const C=f[0]*f[0]+f[1]*f[1]+f[2]*f[2]-r*r;
   if(C<=0){
    const dist=Math.sqrt(Math.max(1e-12,f[0]*f[0]+f[1]*f[1]+f[2]*f[2]));
    const dir=dist>1e-9?f.map(function(x){return x/dist}):[0,1,0];
    p=c.map(function(x,i){return x+dir[i]*r});hit=b;moved=true;continue;
   }
   if(A<1e-12)continue;
   const B=2*(f[0]*d[0]+f[1]*d[1]+f[2]*d[2]);
   const disc=B*B-4*A*C;if(disc<0)continue;
   const t=(-B-Math.sqrt(disc))/(2*A);
   if(t>=0&&t<=1){
    p=p.map(function(x,i){return x+d[i]*Math.max(0,t-1e-6)});hit=b;moved=true;
   }
  }
  if(!moved)break;
 }
 // No sphere touched: the whole segment is clear, so the camera reaches
 // `next`. Returning `prev` here pinned the camera to its previous frame
 // position and undid every flight/follow motion (fixed 2026-12-08).
 return{position:hit?p:next.slice(),hit:hit};
}
/* Earth landing places: real coordinates. Terrain from bundled global DEM. */
const PLACES=[
 {id:'ksc',name:'Kennedy Space Center',lat:28.5729,lon:-80.6490},
 {id:'sydney',name:'Sydney, Australia',lat:-33.8688,lon:151.2093},
 {id:'jacksonville',name:'Jacksonville, Florida',lat:30.3322,lon:-81.6557},
 {id:'zagreb',name:'Zagreb, Croatia',lat:45.8150,lon:15.9819},
 {id:'uluru',name:'Uluru, Australia',lat:-25.3444,lon:131.0369},
 {id:'grandcanyon',name:'Grand Canyon',lat:36.1069,lon:-112.1129},
 {id:'reykjavik',name:'Reykjavík',lat:64.1466,lon:-21.9426},
 {id:'sahara',name:'Sahara',lat:23.4162,lon:12.0}
];
function phaseAngleDeg(observerKm,targetKm,sunKm){
 if(!observerKm||!targetKm)return null;
 const sun=sunKm||[0,0,0];
 const a=[sun[0]-targetKm[0],sun[1]-targetKm[1],sun[2]-targetKm[2]];
 const b=[observerKm[0]-targetKm[0],observerKm[1]-targetKm[1],observerKm[2]-targetKm[2]];
 const na=Math.hypot(a[0],a[1],a[2]),nb=Math.hypot(b[0],b[1],b[2]);
 if(!na||!nb)return null;
 const c=Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/(na*nb)));
 return Math.acos(c)*180/Math.PI;
}
/* Continuous travel. distanceKm is centre-to-centre at departure;
   arrivalDistanceKm is the centre distance where approach ends (orbit
   radius, or surface/transit handoff for landing). Remaining never jumps. */
function travelPlan(from,to,pace,opts){
 opts=opts||{};
 const dist=isFinite(opts.distanceKm)?opts.distanceKm:separationKm(from,to,opts.positions);
 if(dist==null||!(dist>=0))return null;
 const target=BODIES[to],bounds=target?orbitBounds(to):null;
 const arrival=Math.max(0,Math.min(dist,
  isFinite(opts.arrivalDistanceKm)?opts.arrivalDistanceKm:(bounds?bounds.defaultKm:0)));
 const cruiseKmS=isFinite(opts.cruiseKmS)&&opts.cruiseKmS>0?opts.cruiseKmS:30;
 const durationSec=Math.max(0,(dist-arrival))/cruiseKmS;
 return{from:from,to:to,distanceKm:dist,arrivalDistanceKm:arrival,durationSec:durationSec,cruiseKmS:cruiseKmS,
  teleport:false,landable:!!(target&&target.landable),source:opts.source||(opts.positions?'current calculated positions':'mean separation'),
  sample:function(t01){
   const t=Math.max(0,Math.min(1,t01));
   const remaining=Math.max(this.arrivalDistanceKm,dist-(dist-this.arrivalDistanceKm)*t);
   const apparent=target?angularDiameterDeg(target.radiusKm,Math.max(remaining,target.radiusKm*1.001)):0;
   return{t:t,remainingKm:remaining,surfaceRemainingKm:target?Math.max(0,remaining-target.radiusKm):remaining,
    travelledKm:Math.max(0,dist-remaining),apparentDeg:apparent,
    phase:t<0.08?'depart':t<0.75?'cruise':t<1?'approach':'arrive'};
  },
  sampleElapsed:function(sec){return this.sample(this.durationSec>0?sec/this.durationSec:1)}};
}
return {PLACES:PLACES,resolveSegmentCollision:resolveSegmentCollision,phaseAngleDeg:phaseAngleDeg,travelPlan:travelPlan};
});
})(typeof window!=='undefined'?window:globalThis);
