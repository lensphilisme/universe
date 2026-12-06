/* Approximate ballistic Dragon return in SI ECI. Impulsive deorbit,
 exponential atmosphere, no lift/trunk aerodynamics. NASA nominal chute
 thresholds: 18,000 ft / 350 mph, 6,000 ft / 119 mph.
 CdA and mass are engineering estimates, not flight-qualified data. */
(function(root){'use strict';
const R=6371000,MU=3.986004418e14,W=7.292115e-5,MASS=9500;
const norm=v=>Math.hypot(...v),scale=(v,s)=>v.map(x=>x*s),add=(a,b)=>a.map((x,i)=>x+b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const density=h=>1.225*Math.exp(-Math.max(0,h)/8500);
function create(initial){
 let p=initial.position.slice(),v=initial.velocity.slice(),t=0,phase='deorbit',mainAt=null,drogueAt=null,done=false,events=[];
 const r=norm(p),up=scale(p,1/r),radial=dot(v,up),tangent=add(v,scale(up,-radial)),vt=norm(tangent);
 if(r<R+140000||vt<6500||!Number.isFinite(r+vt))throw Error('A stable Earth orbit is required');
 const per=R+25000,a=(r+per)/2,target=Math.sqrt(MU*(2/r-1/a));
 const dv=Math.max(0,vt-target);v=add(v,scale(tangent,-dv/vt));
 function relative(p,v){const air=[-W*p[1],W*p[0],0],vr=add(v,scale(air,-1));return {vr,speed:norm(vr)};}
 const emit=type=>events.push({type,t,altitude:norm(p)-R,speed:relative(p,v).speed});
 function area(at){if(mainAt!==null)return 135+(2300-135)*Math.min(1,Math.max(0,(at-mainAt)/8));if(drogueAt!==null)return 14+121*Math.min(1,Math.max(0,(at-drogueAt)/3));return 14;}
 function accel(p,v,at){const rr=norm(p),h=rr-R,{vr,speed}=relative(p,v);return add(scale(p,-MU/rr**3),scale(vr,-.5*density(h)*area(at)*speed/MASS));}
 function snapshot(){const h=norm(p)-R,{speed}=relative(p,v),q=.5*density(h)*speed*speed;return {t,phase,done,position:p.slice(),velocity:v.slice(),altitude:Math.max(0,h),speedRel:speed,downrangeM:(Math.atan2(p[1],p[0])-W*t)*R,deltaV:dv,q,g:q*area(t)/MASS/9.80665,heatWm2:1.83e-4*Math.sqrt(density(h)/1.8)*speed**3,mainFraction:mainAt===null?0:Math.min(1,(t-mainAt)/8),events:events.slice()};}
 emit('deorbit');
 function step(dt=.1){
  if(done)return snapshot();if(!(dt>0&&dt<=.5))throw Error('Return step must be 0–0.5 s');
  const h=norm(p)-R,{speed}=relative(p,v),descending=dot(p,v)<0;
  if(phase==='deorbit'&&h<=120000&&descending){phase='entry';emit('entry');}
  if(drogueAt===null&&descending&&h<=5486.4&&speed<=160){drogueAt=t;phase='drogue';emit('drogue');}
  if(drogueAt!==null&&mainAt===null&&descending&&h<=1828.8&&speed<=55){mainAt=t;phase='main';emit('main');}
  const k1p=v,k1v=accel(p,v,t),k2p=add(v,scale(k1v,dt/2)),k2v=accel(add(p,scale(k1p,dt/2)),k2p,t+dt/2),k3p=add(v,scale(k2v,dt/2)),k3v=accel(add(p,scale(k2p,dt/2)),k3p,t+dt/2),k4p=add(v,scale(k3v,dt)),k4v=accel(add(p,scale(k3p,dt)),k4p,t+dt);
  const sum=(a,b,c,d)=>a.map((x,i)=>(x+2*b[i]+2*c[i]+d[i])*dt/6);
  p=add(p,sum(k1p,k2p,k3p,k4p));v=add(v,sum(k1v,k2v,k3v,k4v));t+=dt;
  if(norm(p)<=R){p=scale(p,R/norm(p));done=true;phase=mainAt!==null&&relative(p,v).speed<15?'sea-level-contact':'impact';emit(phase);}
  if(t>12000){done=true;phase='timeout';emit(phase);}
  return snapshot();
 }
 return {step,snapshot,get done(){return done;}};
}
const api={create,R,MU};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseDragonReturn=api;
})(typeof window!=='undefined'?window:globalThis);
