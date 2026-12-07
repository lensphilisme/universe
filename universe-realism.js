/* Universe realism: one body registry for observable + simulation.
   Observable = overview map (instant return allowed).
   Simulation = standing/travelling: travel is continuous real-distance
   flight, target apparent size grows by true angular diameter, gravity
   floor keeps the traveller on/above terrain, never under a body. */
(function(root){'use strict';
const BODIES={
 sun:{id:'sun',name:'Sun',radiusKm:696000,gravity:274,landable:false},
 earth:{id:'earth',name:'Earth',radiusKm:6371,gravity:9.81,landable:true,parent:'sun',distParentKm:149597870},
 moon:{id:'moon',name:'Moon',radiusKm:1737.4,gravity:1.62,landable:true,parent:'earth',distParentKm:384400},
 mars:{id:'mars',name:'Mars',radiusKm:3389.5,gravity:3.71,landable:true,parent:'sun',distParentKm:227939366},
 mercury:{id:'mercury',name:'Mercury',radiusKm:2439.7,gravity:3.70,landable:true,parent:'sun',distParentKm:57909050},
 venus:{id:'venus',name:'Venus',radiusKm:6051.8,gravity:8.87,landable:true,parent:'sun',distParentKm:108208000},
 jupiter:{id:'jupiter',name:'Jupiter',radiusKm:69911,gravity:24.79,landable:false,parent:'sun',distParentKm:778479000},
 saturn:{id:'saturn',name:'Saturn',radiusKm:58232,gravity:10.44,landable:false,parent:'sun',distParentKm:1432040000},
 titan:{id:'titan',name:'Titan',radiusKm:2574.7,gravity:1.35,landable:true,parent:'saturn',distParentKm:1221870},
 europa:{id:'europa',name:'Europa',radiusKm:1560.8,gravity:1.31,landable:true,parent:'jupiter',distParentKm:671034},
 enceladus:{id:'enceladus',name:'Enceladus',radiusKm:252.1,gravity:0.113,landable:true,parent:'saturn',distParentKm:237948},
 triton:{id:'triton',name:'Triton',radiusKm:1353.4,gravity:0.78,landable:true,parent:'neptune',distParentKm:354760},
 pluto:{id:'pluto',name:'Pluto',radiusKm:1188.3,gravity:0.62,landable:true,parent:'sun',distParentKm:5906380000}
};
/* Mean separation used for travel readout; labelled mean in UI. */
function separationKm(a,b){
 if(a===b)return 0;
 const A=BODIES[a],B=BODIES[b];if(!A||!B)return null;
 if(A.parent===b)return A.distParentKm;
 if(B.parent===a)return B.distParentKm;
 if(A.parent&&A.parent===B.parent)return Math.abs(A.distParentKm-B.distParentKm)+Math.min(A.distParentKm,B.distParentKm)*0.5;
 const da=A.parent==='sun'?A.distParentKm:(BODIES[A.parent]&&BODIES[A.parent].distParentKm)||A.distParentKm;
 const db=B.parent==='sun'?B.distParentKm:(BODIES[B.parent]&&BODIES[B.parent].distParentKm)||B.distParentKm;
 if(a==='sun')return db; if(b==='sun')return da;
 return Math.abs(da-db)+0.35*Math.min(da,db); /* mean geometry, not ephemeris */
}
function angularDiameterDeg(radiusKm,distKm){
 if(!(distKm>0))return 180;
 return 2*Math.atan(radiusKm/Math.max(distKm,radiusKm*0.5))*180/Math.PI;
}
/* Continuous travel: remaining distance falls smoothly (log-eased so the
   target visibly grows late, like real approach), never jumps. Duration
   scales with log distance so Moon hop and Mars cruise both read. */
function travelPlan(from,to,pace){
 const dist=separationKm(from,to);if(dist==null)return null;
 const target=BODIES[to];
 const durationSec=Math.max(6,Math.min(45,4+3.2*Math.log10(Math.max(10,dist))))/(pace||1);
 return{from,to,distanceKm:dist,durationSec,teleport:false,landable:!!(target&&target.landable),
  sample:function(t01){
   const t=Math.max(0,Math.min(1,t01));
   const e=1-Math.pow(1-t,2.2); /* ease-out approach */
   const remaining=Math.max(0,dist*(1-e));
   const apparent=target?angularDiameterDeg(target.radiusKm,Math.max(remaining,target.radiusKm*1.02)):0;
   return{t,remainingKm:remaining,travelledKm:dist-remaining,apparentDeg:apparent,
    phase:t<0.08?'depart':t<0.75?'cruise':t<1?'approach':'arrive'};
  }};
}
/* Gravity floor: eye/body height can never go below terrain surface. */
function clampAltitude(terrainM,altitudeM,eyeM){
 const floor=terrainM+(eyeM==null?1.7:eyeM);
 return Math.max(floor,altitudeM);
}
function jumpStep(g,h,v,dt){
 if(!(g>0))return{h:Math.max(0,h),v:0,grounded:true};
 let nh=h+v*dt-0.5*g*dt*dt,nv=v-g*dt;
 if(nh<=0)return{h:0,v:0,grounded:true};
 return{h:nh,v:nv,grounded:false};
}
function jumpApex(g,v0){return g>0?v0*v0/(2*g):0;}
/* Earth landing places: real coordinates. Terrain from bundled global DEM. */
const PLACES=[
 {id:'ksc',name:'Kennedy Space Center',lat:28.5729,lon:-80.6490},
 {id:'sydney',name:'Sydney, Australia',lat:-33.8688,lon:151.2093},
 {id:'uluru',name:'Uluru, Australia',lat:-25.3444,lon:131.0369},
 {id:'grandcanyon',name:'Grand Canyon',lat:36.1069,lon:-112.1129},
 {id:'reykjavik',name:'Reykjavík',lat:64.1466,lon:-21.9426},
 {id:'sahara',name:'Sahara',lat:23.4162,lon:12.0}
];
/* Global DEM: width x height equirect grid, heights metres, lon -180..180,
   lat 90..-90. Bilinear, wraps longitude. */
function sampleGlobalDem(dem,lat,lon){
 if(!dem||!dem.heights)return null;
 const w=dem.width,h=dem.height;
 let u=((lon+180)%360+360)%360/360*(w-1);
 let v=(90-Math.max(-90,Math.min(90,lat)))/180*(h-1);
 const i=Math.floor(u),j=Math.min(h-2,Math.floor(v)),a=u-i,b=v-j;
 const at=(x,y)=>dem.heights[y*w+((x%w)+w)%w];
 return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;
}
/* Local terrain patch around a landing point from the global DEM.
   spanM metres across, n x n grid, heights relative to landing point. */
function localPatch(dem,lat,lon,spanM,n){
 n=n||33;spanM=spanM||4000;
 const base=sampleGlobalDem(dem,lat,lon);if(base==null)return null;
 const mPerDegLat=111320,mPerDegLon=111320*Math.max(0.05,Math.cos(lat*Math.PI/180));
 const heights=new Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const dx=(i/(n-1)-0.5)*spanM,dz=(j/(n-1)-0.5)*spanM;
  heights[j*n+i]=sampleGlobalDem(dem,lat-dz/mPerDegLat,lon+dx/mPerDegLon)-base;
 }
 return{lat,lon,spanM,n,baseElevationM:base,heights,
  sample:function(x,z){
   const u=Math.max(0,Math.min(n-1,(x/spanM+0.5)*(n-1))),v=Math.max(0,Math.min(n-1,(z/spanM+0.5)*(n-1)));
   const i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v)),a=u-i,b=v-j;
   const at=(xx,yy)=>heights[yy*n+xx];
   return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;
  }};
}
const api={BODIES,PLACES,separationKm,angularDiameterDeg,travelPlan,clampAltitude,jumpStep,jumpApex,sampleGlobalDem,localPatch,
 MODES:{OBSERVABLE:'observable',SIMULATION:'simulation'}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseRealism=api;
})(typeof window!=='undefined'?window:globalThis);
