/* Shared physical observer: SI position/velocity, body reference, real gravity.
 * A pressure-level reference is not solid terrain; collision policy is separate.
 * Newtonian gravity uses the same GM/radius catalogue in flight and on foot. */
(function(root){'use strict';
const gas=new Set(['jupiter','saturn','uranus','neptune']);
function body(id){const b=root.UniverseRealism?.BODIES[id];if(!b)return null;const a=(b.equatorialRadiusKm||b.radiusKm)*1000,c=(b.polarRadiusKm||b.radiusKm)*1000;
/* Triaxial bodies (Haumea, Deimos, Amalthea, Proteus): axesM is
   [a,c,b] in the mesh/clearance frame (x=a long, y=c polar, z=b).
   The old [a,c,a] overstated the z radius by a/b — 36% on Haumea,
   71% on Amalthea — so radialRadius/clearance disagreed with the
   rendered ellipsoid along that axis. */
const axesM=b.axesKm?[b.axesKm[0]*1000,b.axesKm[2]*1000,b.axesKm[1]*1000]:[a,c,a];
return {id,meanRadiusM:b.radiusKm*1000,axesM,mu:b.muKm3S2==null?null:b.muKm3S2*1e9,reference:gas.has(id)?'cloud-top reference ellipsoid':id==='phobos'?'measured shape':b.axesKm?'measured triaxial ellipsoid':'reference ellipsoid',solid:!gas.has(id)&&b.kind!=='spacecraft'&&b.kind!=='star'};}
function radialRadius(id,direction){const b=body(id);if(!b)return null;const n=Math.hypot(...direction);if(!n)return null;return n/Math.sqrt(direction.reduce((s,x,i)=>s+x*x/(b.axesM[i]**2),0));}
function gravity(id,altitudeM){const b=body(id);return b?.mu?b.mu/(b.meanRadiusM+Math.max(0,altitudeM))**2:null;}
function relative(id,p,center){const offset=p.map((x,i)=>x-center[i]),range=Math.hypot(...offset),b=body(id);if(!b||!range)return null;return {id,offsetM:offset,rangeM:range,meanAltitudeM:range-b.meanRadiusM,gravityMps2:b.mu?b.mu/range**2:null,acceleration:b.mu?offset.map(x=>-b.mu*x/range**3):[0,0,0],reference:b.reference};}
function syncPhysics(){const P=root.UniversePhysics,R=root.UniverseRealism;if(!P||!R)return;for(const id of Object.keys(R.BODIES)){const b=body(id);if(!b?.mu)continue;const old=P.bodies[id]||[0,0,0,0];P.bodies[id]=[b.meanRadiusM,b.mu,old[2]||0,old[3]||0];}}
// Circular orbit position and velocity share the same plane and epoch.
function circular(mu,r,axis,normal,t){const norm=v=>Math.hypot(...v),unit=v=>v.map(x=>x/norm(v)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],u=unit(axis),v=unit(cross(normal,u)),w=Math.sqrt(mu/r**3),c=Math.cos(w*t),s=Math.sin(w*t);return {p:u.map((x,i)=>r*(x*c+v[i]*s)),v:u.map((x,i)=>r*w*(-x*s+v[i]*c))};}
// The inertial coordinate system remains SI double precision. Only the
// camera-relative projection changes units, and it is invertible.
function worldFrame(originM,unitsPerM=1){
 if(!Array.isArray(originM)||originM.length!==3||!originM.every(Number.isFinite)||!(unitsPerM>0)||!Number.isFinite(unitsPerM))throw Error('Invalid physical camera frame');
 const origin=originM.slice();
 return {originM:origin,unitsPerM,project:p=>p.map((v,i)=>(v-origin[i])*unitsPerM),unproject:p=>p.map((v,i)=>v/unitsPerM+origin[i]),length:m=>m*unitsPerM};
}
function geographic(direction){
 const n=Math.hypot(...direction);if(!n)return null;
 const [x,y,z]=direction.map(v=>v/n);
 return {lat:Math.asin(Math.max(-1,Math.min(1,y)))*180/Math.PI,lon:((Math.atan2(-z,x)*180/Math.PI+540)%360)-180};
}
function bodyFixedDirection(lat,lon){
 const a=lat*Math.PI/180,b=lon*Math.PI/180,c=Math.cos(a);
 return [Math.cos(b)*c,Math.sin(a),-Math.sin(b)*c];
}
/* Truthful flight reference (owner screenshots 2026-12-15): altitude,
 * speed and gravity must be stated against the body the ship is
 * actually near (Earth in parking/phasing), never the destination.
 * 'altitude ref 386.9k km' was distance-to-Moon while Earth filled
 * the view at ~200 km. Candidates: [{id,center,velocity}] SI. */
function flightReference(p,v,candidates){
 let best=null;
 for(const c of candidates||[]){
  const b=body(c.id);if(!b||!b.mu||!c.center)continue;
  const offset=p.map((x,i)=>x-c.center[i]),range=Math.hypot(...offset);
  if(!range)continue;
  const relV=v&&c.velocity?v.map((x,i)=>x-c.velocity[i]):null;
  const entry={id:c.id,offsetM:offset,rangeM:range,altitudeM:range-b.meanRadiusM,
   up:offset.map(x=>x/range),gravityMps2:b.mu/range**2,
   speedRelativeMps:relV?Math.hypot(...relV):null,
   circularSpeedMps:Math.sqrt(b.mu/range),escapeSpeedMps:Math.sqrt(2*b.mu/range)};
  if(!best||entry.altitudeM<best.altitudeM)best=entry;
 }
 return best;
}
const api={body,radialRadius,gravity,relative,flightReference,syncPhysics,circular,worldFrame,geographic,bodyFixedDirection};root.UniverseObserver=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
