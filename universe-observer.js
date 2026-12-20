/* Shared physical observer: SI position/velocity, body reference, real gravity.
 * A pressure-level reference is not solid terrain; collision policy is separate.
 * Newtonian gravity uses the same GM/radius catalogue in flight and on foot. */
(function(root){'use strict';
const gas=new Set(['jupiter','saturn','uranus','neptune']);
/* deep-local-85: body() is called per frame / per flightReference
 * candidate and allocated a fresh object + axesM array every time.
 * The catalogue entry is static, so cache the derived record per id,
 * keyed on the source entry's identity: if UniverseRealism.BODIES[id]
 * is ever replaced (tests stub it), the cache recomputes. The record
 * and its axesM are frozen because they are now shared — no caller
 * mutates them (worldState only re-exports axesM). */
const _bodyCache=new Map();
function body(id){
 /* deep-local-97: own-property + finite radius — body('constructor')
  * returned a solid NaN-radius record (inherited Object), and a
  * catalogue entry with radiusKm Infinity/NaN poisoned every
  * clearance/gravity derived from it. Unknown/invalid is null. */
 const cat=root.UniverseRealism?.BODIES;
 const b=cat&&Object.prototype.hasOwnProperty.call(cat,id)?cat[id]:null;
 if(!b||!(b.radiusKm>0)||!Number.isFinite(b.radiusKm*1000))return null; /* deep-local-100: radiusKm overflowed meanRadiusM to Infinity */
 const hit=_bodyCache.get(id);if(hit&&hit.src===b)return hit.value;
 /* deep-local-100: equatorial/polar/axes/mu were trusted raw — an
  * Infinity equatorial radius, NaN/negative axes or a negative mu
  * poisoned clearance, gravity and syncPhysics. Invalid optional
  * fields fall back to the validated mean radius / no mu; the
  * shipped catalogue is untouched (bit-identical). Cache is
  * capped: it keyed on caller ids against a stubbable catalogue. */
 const posKm=v=>Number.isFinite(v*1000)&&v>0?v:b.radiusKm;
 const a=posKm(b.equatorialRadiusKm)*1000,c=posKm(b.polarRadiusKm)*1000;
 const axesOk=Array.isArray(b.axesKm)&&b.axesKm.length>=3&&Number.isFinite(b.axesKm[0]*1000)&&b.axesKm[0]>0&&Number.isFinite(b.axesKm[1]*1000)&&b.axesKm[1]>0&&Number.isFinite(b.axesKm[2]*1000)&&b.axesKm[2]>0 /* scalar: no per-sample slice/closure */;
 /* Triaxial bodies (Haumea, Deimos, Amalthea, Proteus): axesM is
    [a,c,b] in the mesh/clearance frame (x=a long, y=c polar, z=b).
    The old [a,c,a] overstated the z radius by a/b — 36% on Haumea,
    71% on Amalthea — so radialRadius/clearance disagreed with the
    rendered ellipsoid along that axis. */
 const axesM=axesOk?[b.axesKm[0]*1000,b.axesKm[2]*1000,b.axesKm[1]*1000]:[a,c,a];
 const value=Object.freeze({id,meanRadiusM:b.radiusKm*1000,axesM:Object.freeze(axesM),mu:Number.isFinite(b.muKm3S2)&&b.muKm3S2>0?b.muKm3S2*1e9:null,reference:gas.has(id)?'cloud-top reference ellipsoid':id==='phobos'?'measured shape':axesOk?'measured triaxial ellipsoid':'reference ellipsoid',solid:!gas.has(id)&&b.kind!=='spacecraft'&&b.kind!=='star'});
 while(_bodyCache.size>=512&&!_bodyCache.has(id))_bodyCache.delete(_bodyCache.keys().next().value);
 _bodyCache.set(id,{src:b,value});return value;}
/* Scalar forms below preserve the exact arithmetic (operand order,
 * **, Math.hypot) of the map/reduce/spread forms they replace, so
 * results are bit-identical; only the intermediate arrays/closures
 * are gone. */
function radialRadius(id,direction){const b=body(id);if(!b||!direction)return null;let x=direction[0],y=direction[1],z=direction[2];const n=Math.hypot(x,y,z);if(!n||!Number.isFinite(n))return null; /* deep-local-97: Infinity direction gave NaN radius */
 /* deep-local-100: subnormal/huge finite directions under/overflowed
  * x*x to 0/Infinity (radius Infinity/0). Rescale only outside the
  * safe band; normal directions keep the exact old arithmetic. */
 const ax=b.axesM;
 if(n<1e-150||n>1e150){x/=n;y/=n;z/=n;return 1/Math.sqrt(0+x*x/(ax[0]**2)+y*y/(ax[1]**2)+z*z/(ax[2]**2));}
 return n/Math.sqrt(0+x*x/(ax[0]**2)+y*y/(ax[1]**2)+z*z/(ax[2]**2));}
function gravity(id,altitudeM){const b=body(id);if(!b?.mu||typeof altitudeM!=='number'||Number.isNaN(altitudeM))return null; /* deep-local-100: NaN altitude read as NaN gravity, not unknown */return b.mu/(b.meanRadiusM+Math.max(0,altitudeM))**2;}
function relative(id,p,center){if(!p||!center)return null;const ox=p[0]-center[0],oy=p[1]-center[1],oz=p[2]-center[2],range=Math.hypot(ox,oy,oz),b=body(id);if(!b||!range||!Number.isFinite(range))return null; /* deep-local-97: Infinity range gave NaN acceleration */
 if(b.mu&&!Number.isFinite(b.mu/range**2))return null; /* deep-local-100: range**3 underflow wrote Infinity acceleration */
 return {id,offsetM:[ox,oy,oz],rangeM:range,meanAltitudeM:range-b.meanRadiusM,gravityMps2:b.mu?b.mu/range**2:null,acceleration:b.mu?[-b.mu*ox/range**3,-b.mu*oy/range**3,-b.mu*oz/range**3]:[0,0,0],reference:b.reference};}
function syncPhysics(){const P=root.UniversePhysics,R=root.UniverseRealism;if(!P||!R||!P.bodies||!R.BODIES)return;for(const id of Object.keys(R.BODIES)){
  /* deep-local-97: a '__proto__' catalogue key would set the
   * prototype of P.bodies instead of adding a body.
   * deep-local-100: for..in also walked inherited enumerable keys,
   * and a 'toString' catalogue key found the INHERITED function as
   * `old` and wrote radius/mu onto it, never creating the body. */
  if(id==='__proto__'||id==='constructor'||id==='prototype')continue;const b=body(id);if(!b?.mu)continue;const old=Object.prototype.hasOwnProperty.call(P.bodies,id)?P.bodies[id]:null;if(Array.isArray(old)){old[0]=b.meanRadiusM;old[1]=b.mu;old[2]=old[2]||0;old[3]=old[3]||0;}else P.bodies[id]=[b.meanRadiusM,b.mu,0,0];}}
// Circular orbit position and velocity share the same plane and epoch.
/* deep-local-77: circularInto for per-substep transfer target
 * (up to 480/frame); exact division arithmetic of circular(). */
const _cu=[0,0,0],_cv=[0,0,0];
function circularInto(mu,r,axis,normal,t,out){
 /* deep-local-100: NaN mu/r/t, a zero axis or axis parallel to the
  * normal wrote NaN into the caller's live out state (per-substep
  * transfer target). Invalid input leaves `out` untouched — the
  * previous orbit stands instead of a poisoned one. */
 if(!out||!out.p||!out.v||!axis||!normal||!(mu>0)||!(r>0)||
    !Number.isFinite(mu)||!Number.isFinite(r)||!Number.isFinite(t)||
    !Number.isFinite(axis[0])||!Number.isFinite(axis[1])||!Number.isFinite(axis[2])||
    !Number.isFinite(normal[0])||!Number.isFinite(normal[1])||!Number.isFinite(normal[2]))return out;
 const na=Math.hypot(axis[0],axis[1],axis[2]);if(!(na>0)||!Number.isFinite(na))return out;
 _cu[0]=axis[0]/na;_cu[1]=axis[1]/na;_cu[2]=axis[2]/na;
 const cx=normal[1]*_cu[2]-normal[2]*_cu[1],cy=normal[2]*_cu[0]-normal[0]*_cu[2],cz=normal[0]*_cu[1]-normal[1]*_cu[0];
 const nc=Math.hypot(cx,cy,cz);if(!(nc>0)||!Number.isFinite(nc))return out;_cv[0]=cx/nc;_cv[1]=cy/nc;_cv[2]=cz/nc;
 const w=Math.sqrt(mu/r**3),c=Math.cos(w*t),s=Math.sin(w*t);
 if(!Number.isFinite(w)||!Number.isFinite(c)||!Number.isFinite(s))return out;
 for(let i=0;i<3;i++){out.p[i]=r*(_cu[i]*c+_cv[i]*s);out.v[i]=r*w*(-_cu[i]*s+_cv[i]*c);}
 return out;}
function circular(mu,r,axis,normal,t){return circularInto(mu,r,axis,normal,t,{p:[0,0,0],v:[0,0,0]});}
// The inertial coordinate system remains SI double precision. Only the
// camera-relative projection changes units, and it is invertible.
function worldFrame(originM,unitsPerM=1){
 if(!Array.isArray(originM)||originM.length!==3||!originM.every(Number.isFinite)||!(unitsPerM>0)||!Number.isFinite(unitsPerM))throw Error('Invalid physical camera frame');
 const origin=originM.slice();
 return {originM:origin,unitsPerM,project:p=>[(p[0]-origin[0])*unitsPerM,(p[1]-origin[1])*unitsPerM,(p[2]-origin[2])*unitsPerM],unproject:p=>[p[0]/unitsPerM+origin[0],p[1]/unitsPerM+origin[1],p[2]/unitsPerM+origin[2]],length:m=>m*unitsPerM};
}
function geographic(direction){
 if(!direction)return null;
 const n=Math.hypot(direction[0],direction[1],direction[2]);if(!n||!Number.isFinite(n))return null; /* deep-local-97 */
 const x=direction[0]/n,y=direction[1]/n,z=direction[2]/n;
 return {lat:Math.asin(Math.max(-1,Math.min(1,y)))*180/Math.PI,lon:((Math.atan2(-z,x)*180/Math.PI+540)%360)-180};
}
function bodyFixedDirection(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return [0,0,0]; /* deep-local-100: NaN direction spread into Vector3 callers */
 const a=lat*Math.PI/180,b=lon*Math.PI/180,c=Math.cos(a);
 return [Math.cos(b)*c,Math.sin(a),-Math.sin(b)*c];
}
/* Truthful flight reference (owner screenshots 2026-12-15): altitude,
 * speed and gravity must be stated against the body the ship is
 * actually near (Earth in parking/phasing), never the destination.
 * 'altitude ref 386.9k km' was distance-to-Moon while Earth filled
 * the view at ~200 km. Candidates: [{id,center,velocity}] SI.
 * deep-local-85: scalar candidate scan — the old form allocated an
 * offset array, a relV array and a full entry object (with up array)
 * for every candidate, then discarded all but the best. Only the
 * winning entry is materialised now, with identical arithmetic and
 * the same strict-< tie rule (first candidate wins a tie). */
function flightReference(p,v,candidates){
 let best=null,bestAltitude=0,bx=0,by=0,bz=0,bRange=0,bMu=0,bSpeed=null;
 if(!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!Number.isFinite(p[2]))return null; /* deep-local-100 */
 /* deep-local-100: candidate scan bounded (real lists are the
  * handful of nearby bodies); a NaN relative speed reads unknown. */
 if(candidates)for(let i=0;i<candidates.length&&i<4096;i++){
  const c=candidates[i],b=body(c.id);if(!b||!b.mu||!c.center)continue;
  const ox=p[0]-c.center[0],oy=p[1]-c.center[1],oz=p[2]-c.center[2],range=Math.hypot(ox,oy,oz);
  if(!range||!Number.isFinite(range))continue; /* deep-local-97: Infinity-range candidate won as reference */
  const altitudeM=range-b.meanRadiusM;
  if(best&&!(altitudeM<bestAltitude))continue;
  best=c;bestAltitude=altitudeM;bx=ox;by=oy;bz=oz;bRange=range;bMu=b.mu;
  bSpeed=v&&c.velocity?Math.hypot(v[0]-c.velocity[0],v[1]-c.velocity[1],v[2]-c.velocity[2]):null;
  if(bSpeed!==null&&!Number.isFinite(bSpeed))bSpeed=null;
 }
 if(!best)return null;
 return {id:best.id,offsetM:[bx,by,bz],rangeM:bRange,altitudeM:bestAltitude,
  up:[bx/bRange,by/bRange,bz/bRange],gravityMps2:bMu/bRange**2,
  speedRelativeMps:bSpeed,
  circularSpeedMps:Math.sqrt(bMu/bRange),escapeSpeedMps:Math.sqrt(2*bMu/bRange)};
}
const api={body,radialRadius,gravity,relative,flightReference,syncPhysics,circular,circularInto,worldFrame,geographic,bodyFixedDirection};root.UniverseObserver=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
