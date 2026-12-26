


(function(root){'use strict';
const gas=new Set(['jupiter','saturn','uranus','neptune']);







const _bodyCache=new Map();
function body(id){




 const cat=root.UniverseRealism?.BODIES;
 const b=cat&&Object.prototype.hasOwnProperty.call(cat,id)?cat[id]:null;
 if(!b||!(b.radiusKm>0)||!Number.isFinite(b.radiusKm*1000))return null;
 const hit=_bodyCache.get(id);if(hit&&hit.src===b)return hit.value;






 const posKm=v=>Number.isFinite(v*1000)&&v>0?v:b.radiusKm;
 const a=posKm(b.equatorialRadiusKm)*1000,c=posKm(b.polarRadiusKm)*1000;
 const axesOk=Array.isArray(b.axesKm)&&b.axesKm.length>=3&&Number.isFinite(b.axesKm[0]*1000)&&b.axesKm[0]>0&&Number.isFinite(b.axesKm[1]*1000)&&b.axesKm[1]>0&&Number.isFinite(b.axesKm[2]*1000)&&b.axesKm[2]>0  ;





 const axesM=axesOk?[b.axesKm[0]*1000,b.axesKm[2]*1000,b.axesKm[1]*1000]:[a,c,a];
 const value=Object.freeze({id,meanRadiusM:b.radiusKm*1000,axesM:Object.freeze(axesM),mu:Number.isFinite(b.muKm3S2)&&b.muKm3S2>0?b.muKm3S2*1e9:null,reference:gas.has(id)?'cloud-top reference ellipsoid':id==='phobos'?'measured shape':axesOk?'measured triaxial ellipsoid':'reference ellipsoid',solid:!gas.has(id)&&b.kind!=='spacecraft'&&b.kind!=='star'});
 while(_bodyCache.size>=512&&!_bodyCache.has(id))_bodyCache.delete(_bodyCache.keys().next().value);
 _bodyCache.set(id,{src:b,value});return value;}




function radialRadius(id,direction){const b=body(id);if(!b||!direction)return null;let x=direction[0],y=direction[1],z=direction[2];const n=Math.hypot(x,y,z);if(!n||!Number.isFinite(n))return null;



 const ax=b.axesM;
 if(n<1e-150||n>1e150){x/=n;y/=n;z/=n;return 1/Math.sqrt(0+x*x/(ax[0]**2)+y*y/(ax[1]**2)+z*z/(ax[2]**2));}
 return n/Math.sqrt(0+x*x/(ax[0]**2)+y*y/(ax[1]**2)+z*z/(ax[2]**2));}
function gravity(id,altitudeM){const b=body(id);if(!b?.mu||typeof altitudeM!=='number'||Number.isNaN(altitudeM))return null;  return b.mu/(b.meanRadiusM+Math.max(0,altitudeM))**2;}
function relative(id,p,center){if(!p||!center)return null;const ox=p[0]-center[0],oy=p[1]-center[1],oz=p[2]-center[2],range=Math.hypot(ox,oy,oz),b=body(id);if(!b||!range||!Number.isFinite(range))return null;
 if(b.mu&&!Number.isFinite(b.mu/range**2))return null;
 return {id,offsetM:[ox,oy,oz],rangeM:range,meanAltitudeM:range-b.meanRadiusM,gravityMps2:b.mu?b.mu/range**2:null,acceleration:b.mu?[-b.mu*ox/range**3,-b.mu*oy/range**3,-b.mu*oz/range**3]:[0,0,0],reference:b.reference};}
function syncPhysics(){const P=root.UniversePhysics,R=root.UniverseRealism;if(!P||!R||!P.bodies||!R.BODIES)return;for(const id of Object.keys(R.BODIES)){





  if(id==='__proto__'||id==='constructor'||id==='prototype')continue;const b=body(id);if(!b?.mu)continue;const old=Object.prototype.hasOwnProperty.call(P.bodies,id)?P.bodies[id]:null;if(Array.isArray(old)){old[0]=b.meanRadiusM;old[1]=b.mu;old[2]=old[2]||0;old[3]=old[3]||0;}else P.bodies[id]=[b.meanRadiusM,b.mu,0,0];}}



const _cu=[0,0,0],_cv=[0,0,0];
function circularInto(mu,r,axis,normal,t,out){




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


function worldFrame(originM,unitsPerM=1){
 if(!Array.isArray(originM)||originM.length!==3||!originM.every(Number.isFinite)||!(unitsPerM>0)||!Number.isFinite(unitsPerM))throw Error('Invalid physical camera frame');
 const origin=originM.slice();
 return {originM:origin,unitsPerM,project:p=>[(p[0]-origin[0])*unitsPerM,(p[1]-origin[1])*unitsPerM,(p[2]-origin[2])*unitsPerM],unproject:p=>[p[0]/unitsPerM+origin[0],p[1]/unitsPerM+origin[1],p[2]/unitsPerM+origin[2]],length:m=>m*unitsPerM};
}
function geographic(direction){
 if(!direction)return null;
 const n=Math.hypot(direction[0],direction[1],direction[2]);if(!n||!Number.isFinite(n))return null;
 const x=direction[0]/n,y=direction[1]/n,z=direction[2]/n;
 return {lat:Math.asin(Math.max(-1,Math.min(1,y)))*180/Math.PI,lon:((Math.atan2(-z,x)*180/Math.PI+540)%360)-180};
}
function bodyFixedDirection(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return [0,0,0];
 const a=lat*Math.PI/180,b=lon*Math.PI/180,c=Math.cos(a);
 return [Math.cos(b)*c,Math.sin(a),-Math.sin(b)*c];
}










function flightReference(p,v,candidates){
 let best=null,bestAltitude=0,bx=0,by=0,bz=0,bRange=0,bMu=0,bSpeed=null;
 if(!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!Number.isFinite(p[2]))return null;


 if(candidates)for(let i=0;i<candidates.length&&i<4096;i++){
  const c=candidates[i],b=body(c.id);if(!b||!b.mu||!c.center)continue;
  const ox=p[0]-c.center[0],oy=p[1]-c.center[1],oz=p[2]-c.center[2],range=Math.hypot(ox,oy,oz);
  if(!range||!Number.isFinite(range))continue;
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
