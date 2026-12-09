/* Shared physical observer: SI position/velocity, body reference, real gravity.
 * A pressure-level reference is not solid terrain; collision policy is separate.
 * Newtonian gravity uses the same GM/radius catalogue in flight and on foot. */
(function(root){'use strict';
const gas=new Set(['jupiter','saturn','uranus','neptune']);
function body(id){const b=root.UniverseRealism?.BODIES[id];if(!b)return null;const a=(b.equatorialRadiusKm||b.radiusKm)*1000,c=(b.polarRadiusKm||b.radiusKm)*1000;return {id,meanRadiusM:b.radiusKm*1000,axesM:[a,c,a],mu:b.muKm3S2==null?null:b.muKm3S2*1e9,reference:gas.has(id)?'cloud-top reference ellipsoid':id==='phobos'?'measured shape':'reference ellipsoid',solid:!gas.has(id)&&b.kind!=='spacecraft'&&b.kind!=='star'};}
function radialRadius(id,direction){const b=body(id);if(!b)return null;const n=Math.hypot(...direction);if(!n)return null;return n/Math.sqrt(direction.reduce((s,x,i)=>s+x*x/(b.axesM[i]**2),0));}
function gravity(id,altitudeM){const b=body(id);return b?.mu?b.mu/(b.meanRadiusM+Math.max(0,altitudeM))**2:null;}
function relative(id,p,center){const offset=p.map((x,i)=>x-center[i]),range=Math.hypot(...offset),b=body(id);if(!b||!range)return null;return {id,offsetM:offset,rangeM:range,meanAltitudeM:range-b.meanRadiusM,gravityMps2:b.mu?b.mu/range**2:null,acceleration:b.mu?offset.map(x=>-b.mu*x/range**3):[0,0,0],reference:b.reference};}
function syncPhysics(){const P=root.UniversePhysics,R=root.UniverseRealism;if(!P||!R)return;for(const id of Object.keys(R.BODIES)){const b=body(id);if(!b?.mu)continue;const old=P.bodies[id]||[0,0,0,0];P.bodies[id]=[b.meanRadiusM,b.mu,old[2]||0,old[3]||0];}}
const api={body,radialRadius,gravity,relative,syncPhysics};root.UniverseObserver=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
