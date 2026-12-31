/* Universe 308, experimental in-orbit stage. SI, heliocentric scene axes.
   Piecewise two-body coasts with numerically targeted finite burns.
   Earth entry hands control back to UniversePhysics. */
(function(root){
'use strict';
const P=root.UniversePhysics;
const {norm,add,sub,mul,unit,cross,dot,bodies,keplerPropagate,lambertTransfer}=P;
const DAY=86400,SUN=bodies.sun[1],TAU=2*Math.PI;
const STAGE=Object.freeze({dryKg:34000,fuelKg:206000,ispS:900,reserveKg:3000,thrustN:5e6,accelLimitMps2:18});
// Concept vehicle geometry is expressed in actual metres. The stage
// shares the same +Y thrust axis as the capsule's nose.
const STAGE_VISUAL=Object.freeze({noseM:4,tailM:49.6,plumeMaxM:36,radiusM:6.5,engines:3});
function stageEmission(stage){
 const f=stage?.burning&&Number.isFinite(stage.actualThrustN)?Math.max(0,Math.min(1,stage.actualThrustN/STAGE.thrustN)):0;
 return {visible:f>0,throttle:f,lengthM:STAGE_VISUAL.plumeMaxM*Math.sqrt(f),opacity:.52*Math.pow(f,.65)};
}
function stageFrameDistance(fovDeg,aspect){
 // Fit a conservative sphere around capsule, stage and maximum exhaust.
 // User zoom is applied separately; the default framing is fixed through
 // ignition and cutoff, so thrust changes never pulse the camera.
 const centerY=(STAGE_VISUAL.noseM-STAGE_VISUAL.tailM-STAGE_VISUAL.plumeMaxM)/2;
 const halfLength=STAGE_VISUAL.noseM-centerY;
 const radius=Math.hypot(halfLength,STAGE_VISUAL.radiusM+6);
 const halfV=Math.max(8,Math.min(60,fovDeg/2))*Math.PI/180;
 const halfH=Math.atan(Math.tan(halfV)*Math.max(.15,aspect||1));
 return {centerY,distanceM:1.08*radius/Math.sin(Math.min(halfV,halfH))};
}
const SOI={earth:924e6,mars:577e6};
const axis=(a,b)=>unit(cross(a,b));
const project=(a,n)=>unit(sub(a,mul(n,dot(a,n))));
const circular=(r,mu)=>Math.sqrt(mu/r);
function check(ok,msg){if(!ok)throw Error(msg);}
function propagate(x,mu,t){
 if(t===0)return x;
 const r=norm(x.p),inv=dot(x.v,x.v)/mu-2/r;
 if(inv<0)return keplerPropagate(x.p,x.v,mu,t);
 // Solve the hyperbolic Kepler equation from periapsis, including t<0.
 const a=1/inv,h=cross(x.p,x.v),ev=sub(mul(cross(x.v,h),1/mu),unit(x.p));
 const e=norm(ev),u=unit(ev),v=axis(h,u),q=Math.sqrt(e*e-1);
 const H0=Math.asinh(dot(x.p,x.v)/Math.sqrt(mu*a)/e);
 const M=e*Math.sinh(H0)-H0+t*Math.sqrt(mu/a**3);
 let H=Math.asinh(M/e);
 for(let i=0;i<32;i++){
  const delta=(e*Math.sinh(H)-H-M)/(e*Math.cosh(H)-1);
  H-=delta;if(Math.abs(delta)<1e-14)break;
 }
 const c=Math.cosh(H),s=Math.sinh(H),speed=Math.sqrt(mu/a)/(e*c-1);
 return {p:add(mul(u,a*(e-c)),mul(v,a*q*s)),v:add(mul(u,-speed*s),mul(v,speed*q*c))};
}
function* windowSearch(from,to,t0,at){
 const returning=to==='earth',mu=bodies[from][1],r=bodies[from][0]+(returning?400000:200000);
 let best;
 const targets=new Map();
 for(let d=returning?35:0;d<=(returning?810:0);d+=5){
  if(d%10===0)yield;
  const t=t0+d*DAY,x=at(from,t);
  for(let days=135;days<=395;days+=5){
   const end=t+days*DAY;
   let y=targets.get(end);
   if(!y){y=at(to,end);targets.set(end,y);}
   const sol=lambertTransfer(x.p,y.p,days*DAY,SUN);
   if(!sol)continue;
   const out=sub(sol.v1,x.v),inc=sub(sol.v2,y.v);
   if(returning&&norm(inc)>4300)continue;
   const cost=Math.hypot(norm(out),Math.sqrt(2*mu/r))-circular(r,mu)
    +(returning?norm(inc)*.18:Math.hypot(norm(inc),Math.sqrt(2*bodies.mars[1]/3789500))-circular(3789500,bodies.mars[1]));
   if(Number.isFinite(cost)&&(!best||cost<best.cost))best={t,end,out,inc,cost};
  }
 }
 check(best,'No feasible '+to+' window in search horizon');
 return best;
}
function timeTo(rp,vinf,mu,r){
 const a=mu/(vinf*vinf),e=1+rp/a,H=Math.acosh((1+r/a)/e);
 return (e*Math.sinh(H)-H)*a/vinf;
}
function departure(initial,from,dt,out){
 const mu=bodies[from][1],a=1/(2/norm(initial.p)-dot(initial.v,initial.v)/mu);
 check(a>0,'Unbound parking orbit');
 const period=TAU*Math.sqrt(a**3/mu),vinf=norm(out);
 const n=axis(initial.p,initial.v);
 let best;
 for(let i=0;i<180;i++){
  const wait=dt+(dt<period?period:0)+period*i/180,x=propagate(initial,mu,wait%period),r=norm(x.p),u=unit(x.p);
  if(r<bodies[from][0]+130000)continue;
  const c=-1/(1+r*vinf**2/mu),s=Math.sqrt(1-c*c);
  for(const tan of [axis(n,u),project(out,u)]){
   const v=mul(tan,Math.hypot(vinf,Math.sqrt(2*mu/r)));
   const error=norm(sub(add(mul(u,c),mul(tan,s)),unit(out)))*vinf;
   const score=norm(sub(v,x.v))+error;
   if(!best||score<best.score)best={score,wait,x,v};
  }
 }
 check(best,'No safe departure');
 const escape={p:best.x.p,v:best.v};
 const duration=timeTo(norm(escape.p),vinf,mu,SOI[from]);
 return {...best,escape,duration,edge:propagate(escape,mu,duration)};
}
function approach(to,inc,next){
 const mu=bodies[to][1],vi=norm(inc),earth=to==='earth';
 const r=bodies[to][0]+(earth?120000:400000);
 const h=r*Math.hypot(vi,Math.sqrt(2*mu/r))*Math.cos(earth?6.1*Math.PI/180:0);
 const e=Math.sqrt(1+(vi*h/mu)**2),rp=h*h/(mu*(1+e));
 const n=next?axis(inc,next):project([0,.91748,-.39778],unit(inc));
 check(norm(n)>.99,'Degenerate encounter plane');
 const c=1/e,s=Math.sqrt(1-c*c);
 const u=unit(add(mul(unit(inc),c),mul(axis(n,inc),-s)));
 const peri={p:mul(u,rp),v:mul(axis(n,u),h/rp)};
 const duration=timeTo(rp,vi,mu,SOI[to]);
 const cutoff=earth?timeTo(rp,vi,mu,bodies.earth[0]+180000):0;
 return {duration:duration-cutoff,edge:propagate(peri,mu,-duration),end:propagate(peri,mu,-cutoff)};
}
// Finite-duration shooting across each planned impulse. The two conic arcs
// fix the boundary states. Solve for an affine inertial acceleration profile
// that joins them continuously under gravity, then price its integrated
// magnitude. The stage throttles to follow this profile as mass decreases.
const BURN_LIMIT={accelMps2:18,thrustN:5e6,stepS:2};
function solveLinear(A,b){
 const n=b.length,m=A.map((row,i)=>[...row,b[i]]);
 for(let i=0;i<n;i++){
  let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;
  if(Math.abs(m[k][i])<1e-10)return null;
  [m[i],m[k]]=[m[k],m[i]];
  const d=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=d;
  for(let j=0;j<n;j++)if(j!==i){const d=m[j][i];for(let l=i;l<=n;l++)m[j][l]-=d*m[i][l];}
 }
 return m.map(r=>r[n]);
}
// Solar cruise differential gravity in heliocentric coordinates. Sample the
// same planetary ephemerides as the simulator at RK4 midpoints. Solar recoil
// is subtracted, which matters for Jupiter and the other massive planets.
const GRAVITY_IDS=['mercury','venus','earth','moon','mars','phobos','deimos','jupiter','saturn','uranus','neptune'];
function* cruiseTrajectory(p0,v0,p1,t0,t1,at,stepS=7200){
 const duration=t1-t0,n=2*Math.ceil(duration/(2*stepS)),h=duration/n,N=GRAVITY_IDS.length;
 check(n>0&&n<30000,'Invalid cruise interval');
 const ep=new Float64Array((2*n+1)*3*N);
 const gm=GRAVITY_IDS.map(id=>bodies[id][1]);
 for(let i=0;i<=2*n;i++)for(let k=0;k<N;k++){
  if(k===0&&i%32===0)yield;
  const p=at(GRAVITY_IDS[k],t0+i*h/2)?.p;
  check(p&&p.length===3&&p.every(Number.isFinite),'Missing cruise ephemeris '+GRAVITY_IDS[k]);
  ep.set(p,(i*N+k)*3);
 }
 const recoil=new Float64Array((2*n+1)*3);
 for(let i=0;i<=2*n;i++)for(let k=0;k<N;k++){
  const j=(i*N+k)*3,x=ep[j],y=ep[j+1],z=ep[j+2],f=gm[k]/Math.hypot(x,y,z)**3;
  recoil[i*3]+=f*x;recoil[i*3+1]+=f*y;recoil[i*3+2]+=f*z;
 }
 function force(p,i){
  const [x,y,z]=p,g=-SUN/norm(p)**3,a=[g*x-recoil[i*3],g*y-recoil[i*3+1],g*z-recoil[i*3+2]];
  for(let k=0;k<N;k++){
   const j=(i*N+k)*3,dx=ep[j]-x,dy=ep[j+1]-y,dz=ep[j+2]-z;
   const r=Math.hypot(dx,dy,dz),f=gm[k]/r**3;
   a[0]+=f*dx;a[1]+=f*dy;a[2]+=f*dz;
  }
  return a;
 }
 function* integrate(v0,save=false,stride=1){
  const dt=h*stride;
  let p=p0,v=v0,minSeparationRatio=Infinity;
  const a=save?new Float64Array((n+1)*6):null;
  if(a)a.set([...p,...v]);
  for(let i=0;i<n;i+=stride){
   if(i%256===0)yield;
   const k1=force(p,2*i),v2=add(v,mul(k1,dt/2)),p2=add(p,mul(v,dt/2));
   const k2=force(p2,2*i+stride),v3=add(v,mul(k2,dt/2)),p3=add(p,mul(v2,dt/2));
   const k3=force(p3,2*i+stride),v4=add(v,mul(k3,dt)),p4=add(p,mul(v3,dt));
   const k4=force(p4,2*i+2*stride);
   p=add(p,mul(add(add(v,mul(add(v2,v3),2)),v4),dt/6));
   v=add(v,mul(add(add(k1,mul(add(k2,k3),2)),k4),dt/6));
   if(a){
    a.set([...p,...v],(i+1)*6);
    for(let k=0;k<N;k++){
     const j=((2*i+2*stride)*N+k)*3,r=Math.hypot(ep[j]-p[0],ep[j+1]-p[1],ep[j+2]-p[2]);
     minSeparationRatio=Math.min(minSeparationRatio,r/bodies[GRAVITY_IDS[k]][0]);
    }
   }
  }
  return {p,v,a,minSeparationRatio};
 }
 let v=v0;
 for(let i=0;i<8;i++){
  const q=yield* integrate(v),r=sub(q.p,p1);
  if(norm(r)<1){
   const full=yield* integrate(v,true),coarse=yield* integrate(v,false,2);
   const errorEstimateM=norm(sub(full.p,coarse.p))/15;
   if(errorEstimateM>250){
    check(stepS>1800,"Cruise integration convergence limit");
    return yield* cruiseTrajectory(p0,v,p1,t0,t1,at,stepS/2);
   }
   check(full.minSeparationRatio>20,'Unexpected close planetary encounter on cruise');
   return {t:t0,end:t1,n,h,samples:full.a,initial:{p:p0,v},final:{p:full.p,v:full.v},missM:norm(r),errorEstimateM,stepS:h,correctionMps:norm(sub(v,v0)),minSeparationRatio:full.minSeparationRatio,gravityIds:[...GRAVITY_IDS,'sun']};
  }
  const J=[[],[],[]];
  for(let j=0;j<3;j++){
   const perturb=v.slice();perturb[j]+=.1;
   const sample=yield* integrate(perturb),diff=sub(sample.p,q.p);
   for(let k=0;k<3;k++)J[k][j]=diff[k]/(.1*duration);
  }
  const dv=solveLinear(J,mul(r,-1/duration));
  check(dv&&dv.every(Number.isFinite),'Cruise navigation singularity');v=add(v,dv);
 }
 throw Error('N-body cruise targeting did not converge');
}
function sampleCruise(c,t){
 const z=Math.max(0,Math.min(c.n,(t-c.t)/c.h)),i=Math.min(c.n-1,Math.floor(z)),u=z-i,h=c.h,j=i*6,k=j+6,a=c.samples,p=[],v=[];
 for(let axis=0;axis<3;axis++){
  const x=a[j+axis],y=a[k+axis],vx=a[j+axis+3],vy=a[k+axis+3];
  p[axis]=x+(y-x)*u*u*(3-2*u)+h*(vx*u*(1-u)**2-vy*u*u*(1-u));
  v[axis]=(y-x)*6*u*(1-u)/h+vx*(1-u)*(1-3*u)+vy*u*(3*u-2);
 }
 return {p,v};
}
function arcValue(l,t){return l.cruise?sampleCruise(l.cruise,t):propagate(l.initial,bodies[l.body][1],t-l.t);}

function inFrame(l,t,body,at){
 const y=arcValue(l,t);
 if(l.body===body)return y;
 const a=l.body==='sun'?{p:[0,0,0],v:[0,0,0]}:at(l.body,t);
 const b=body==='sun'?{p:[0,0,0],v:[0,0,0]}:at(body,t);
 return {p:add(y.p,sub(a.p,b.p)),v:add(y.v,sub(a.v,b.v))};
}
function finiteBurn(prev,next,at,wet,ve,limits){
 const body=next.body==='sun'?prev.body:next.body,mu=bodies[body][1];
 const event=next.event,t=next.t;
 const before=inFrame(prev,t,body,at),after=inFrame(next,t,body,at);
 const impulse=sub(after.v,before.v),dv=norm(impulse);
 let duration=Math.max(4,dv/(Math.min(limits.accelMps2,limits.thrustN/wet)*.72));
 const limit=1.8*Math.min(t-prev.t,next.end-t);
 for(let attempt=0;attempt<5&&duration<=limit;attempt++,duration*=1.32){
  const start=t-duration/2,end=t+duration/2;
  // Use actual duration at the chosen epoch to avoid sub-microsecond drift.
  duration=end-start;
  const a=inFrame(prev,start,body,at),b=inFrame(next,end,body,at);
  const n=Math.max(12,Math.ceil(duration/BURN_LIMIT.stepS)),h=duration/n;
  const centers=Array.from({length:2*n+1},(_,i)=>body==='sun'?null:at(body,start+i*h/2).p);
  const g=(r,c)=>{
   const mag=norm(r);let v=mul(r,-mu/mag**3);
   if(c){const p=add(c,r);v=add(v,sub(mul(p,-SUN/norm(p)**3),mul(c,-SUN/norm(c)**3)));}
   return v;
  };
  const acc=(u,f)=>[0,1,2].map(j=>(u[j]+u[j+3]*(2*f-1))/duration);
  function integrate(u,save=false){
   let p=a.p,v=a.v,d=0,peakA=0,peakF=0,minAlt=Infinity;
   const samples=save?new Float64Array((n+1)*7):null;
   const record=i=>{if(samples)samples.set([...p,...v,d],i*7);};
   record(0);
   for(let i=0;i<n;i++){
    const aa=acc(u,i/n),ab=acc(u,(i+.5)/n),ac=acc(u,(i+1)/n);
    const k1=add(g(p,centers[2*i]),aa),p2=add(p,mul(v,h/2)),v2=add(v,mul(k1,h/2));
    const k2=add(g(p2,centers[2*i+1]),ab),p3=add(p,mul(v2,h/2)),v3=add(v,mul(k2,h/2));
    const k3=add(g(p3,centers[2*i+1]),ab),p4=add(p,mul(v3,h)),v4=add(v,mul(k3,h));
    const k4=add(g(p4,centers[2*i+2]),ac);
    p=add(p,mul(add(add(v,mul(add(v2,v3),2)),v4),h/6));
    v=add(v,mul(add(add(k1,mul(add(k2,k3),2)),k4),h/6));
    const a0=norm(aa),am=norm(ab),a1=norm(ac),ds=h*(a0+4*am+a1)/6;
    peakA=Math.max(peakA,a0,am,a1);
    // Use the larger step-start mass as a conservative thrust bound.
    peakF=Math.max(peakF,wet*Math.exp(-d/ve)*Math.max(a0,am,a1));
    d+=ds;minAlt=Math.min(minAlt,norm(p)-bodies[body][0]);
    record(i+1);
   }
   return {res:[...mul(sub(p,b.p),1/duration),...sub(v,b.v)],dv:d,samples,peakA,peakF,minAlt};
  }
  let u=[...impulse,0,0,0],ok=false;
  for(let iteration=0;iteration<9;iteration++){
   const r=integrate(u).res;
   if(norm(r.slice(0,3))*duration<.035&&norm(r.slice(3))<.00015){ok=true;break;}
   const J=Array.from({length:6},()=>Array(6));
   for(let j=0;j<6;j++){
    const x=u.slice();x[j]+=.25;const z=integrate(x).res;
    for(let k=0;k<6;k++)J[k][j]=(z[k]-r[k])/.25;
   }
   const dx=solveLinear(J,r.map(q=>-q));if(!dx||dx.some(x=>!Number.isFinite(x)))break;
   u=u.map((x,j)=>x+dx[j]);
  }
  if(!ok)continue;
  const r=integrate(u,true);
  if(r.peakA>limits.accelMps2||r.peakF>limits.thrustN||r.minAlt<130000)continue;
  return {body,phase:event==='TMI'?'mars-injection-burn':event==='MOI'?'mars-capture-burn':event==='TEI'?'return-mars-departure-burn':next.phase+'-trim',
   t:start,end,event,burn:{u,samples:r.samples,n,h,dv:r.dv,peakA:r.peakA,peakF:r.peakF,minAlt:r.minAlt,
   residualM:norm(r.res.slice(0,3))*duration,residualMps:norm(r.res.slice(3))}};
 }
 throw Error('Finite '+event+' burn cannot meet thrust, clearance and targeting limits');
}
function* compileBurns(original,at,dry,ve,stage){
 const legs=[],burns=[];let fuel=stage.fuelKg,total=0;
 const limits={accelMps2:stage.accelLimitMps2??BURN_LIMIT.accelMps2,thrustN:stage.thrustN??BURN_LIMIT.thrustN};
 check(limits.accelMps2>0&&limits.thrustN>0,'Invalid stage thrust limit');
 let cursor=original[0].t;
 function coast(l,t,end){
  if(end-t<=1e-6)return;
  legs.push({...l,t,end,event:null,initial:arcValue(l,t),fuel,total});
 }
 for(let i=1;i<original.length;i++){
  yield;
  const prev=original[i-1],next=original[i];
  const l=finiteBurn(prev,next,at,dry+fuel,ve,limits);
  check(l.t>=cursor,'Overlapping finite burns');
  coast(prev,cursor,l.t);
  const spent=(dry+fuel)*(-Math.expm1(-l.burn.dv/ve));
  l.fuelStart=fuel;l.totalStart=total;
  fuel-=spent;total+=l.burn.dv;l.fuel=fuel;l.total=total;
  check(fuel>=stage.reserveKg,'Insufficient stage fuel for finite round trip · need '+Math.round(total)+' m/s so far');
  burns.push({event:l.event,t:l.t,end:l.end,duration:l.end-l.t,dv:l.burn.dv,spent,remaining:fuel,
   peakThrustN:l.burn.peakF,peakAccelMps2:l.burn.peakA,residualM:l.burn.residualM,residualMps:l.burn.residualMps,minAltitudeM:l.burn.minAlt});
  legs.push(l);cursor=l.end;
 }
 coast(original.at(-1),cursor,original.at(-1).end);
 return {legs,burns,total,remaining:fuel};
}
function sampleBurn(l,t){
 const b=l.burn,duration=l.end-l.t,f=Math.max(0,Math.min(1,(t-l.t)/duration)),z=f*b.n;
 const i=Math.min(b.n-1,Math.floor(z)),u=z-i,h=b.h,j=i*7,k=j+7,a=b.samples;
 const p=[],v=[];
 for(let c=0;c<3;c++){
  const x=a[j+c],y=a[k+c],vx=a[j+c+3],vy=a[k+c+3];
  // Hermite position and its derivative, so rendering does not jump at samples.
  p[c]=x+(y-x)*u*u*(3-2*u)+h*(vx*u*(1-u)**2-vy*u*u*(1-u));
  v[c]=(y-x)*6*u*(1-u)/h+vx*(1-u)*(1-3*u)+vy*u*(3*u-2);
 }
 const q=accelAt(l,f);
 return {p,v,dv:a[j+6]+(a[k+6]-a[j+6])*u,acc:q};
}
function accelAt(l,f){return [0,1,2].map(j=>(l.burn.u[j]+l.burn.u[j+3]*(2*f-1))/(l.end-l.t));}

function* planSteps(state,at,stage=STAGE){
 const p=state.propulsion,t0=state.elapsed,x=at('earth',t0);
 check(p&&p.dryKg>0&&p.fuelKg>=0&&Number.isFinite(t0),'Invalid capsule');
 check(stage.dryKg>0&&stage.ispS>0&&stage.fuelKg>0&&stage.reserveKg>=0,'Invalid stage');
 const start={p:sub(state.p,x.p),v:sub(state.v,x.v)};
 const mu=bodies.earth[1],h=norm(cross(start.p,start.v)),energy=dot(start.v,start.v)/2-mu/norm(start.p);
 const peri=h*h/mu/(1+Math.sqrt(Math.max(0,1+2*energy*h*h/mu**2)));
 check(energy<0&&peri>bodies.earth[0]+120000&&norm(start.p)<1e7,'Stage requires a stable Earth parking orbit');
 const out=yield* windowSearch('earth','mars',t0,at);
 const back=yield* windowSearch('mars','earth',out.end,at);
 const legs=[],burns=[];
 const dry=stage.dryKg+p.dryKg+p.fuelKg,ve=stage.ispS*P.G0;
 let fuel=stage.fuelKg,total=0;
 function leg(body,phase,t,end,initial,before,event){
  const dv=norm(sub(initial.v,before)),spent=(dry+fuel)*(-Math.expm1(-dv/ve));
  check(end>t&&Number.isFinite(spent)&&spent>=0,'Invalid transfer arc');
  fuel-=spent;total+=dv;
  if(event)burns.push({event,t,dv,spent,remaining:fuel});
  legs.push({body,phase,t,end,initial,fuel,total,event});
 }
 function* flight(from,to,w,t,initial,next,arrivalV){
  const ret=to==='earth',dep=departure(initial,from,w.t-t,w.out),arr=approach(to,w.inc,next);
  const burn=t+dep.wait,leave=burn+dep.duration,enter=w.end-arr.duration;
  const a=at(from,leave),b=at(to,enter);
  const r1=add(a.p,dep.edge.p),r2=add(b.p,arr.edge.p);
  const cruise=lambertTransfer(r1,r2,enter-leave,SUN,1e-7);
  check(cruise,'Transfer arc unavailable');
  const numerical=yield* cruiseTrajectory(r1,cruise.v1,r2,leave,enter,at);
  const helio=numerical.initial,actual=numerical.final,miss=numerical.missM;
  check(miss<10,'Lambert position residual '+miss.toFixed(1)+' m');
  if(dep.wait>0)leg(from,ret?'mars-orbit':'mars-wait',t,burn,initial,arrivalV||initial.v,ret?'MOI':null);
  leg(from,ret?'return-mars-escape':'mars-injection',burn,leave,dep.escape,dep.x.v,ret?'TEI':'TMI');
  leg('sun',ret?'return-mars-cruise':'mars-cruise',leave,enter,helio,add(a.v,dep.edge.v),'escape trim');
  legs.at(-1).missM=miss;legs.at(-1).cruise=numerical;
  leg(to,ret?'return-mars-approach':'mars-arrival',enter,w.end,arr.edge,sub(actual.v,b.v),'approach trim');
  return arr;
 }
 const cap=yield* flight('earth','mars',out,t0,start,back.out);
 const orbit={p:cap.end.p,v:mul(unit(cap.end.v),circular(norm(cap.end.p),bodies.mars[1]))};
 const entry=yield* flight('mars','earth',back,out.end,orbit,null,cap.end.v);
 check(fuel>=stage.reserveKg,'Insufficient stage fuel for round trip · need '+Math.round(total)+' m/s including trims');
 const finite=yield* compileBurns(legs,at,dry,ve,stage);
 return {...finite,cruises:legs.filter(l=>l.cruise).map(l=>({phase:l.phase,missM:l.cruise.missM,errorEstimateM:l.cruise.errorEstimateM,stepS:l.cruise.stepS,gravityIds:l.cruise.gravityIds,correctionMps:l.cruise.correctionMps})),index:-1,dry,ve,stage:{...stage},entry:entry.end,arrival:out.end,end:back.end,active:true};
}
function plan(state,at,stage=STAGE){
 const work=planSteps(state,at,stage);let next;
 do{next=work.next();}while(!next.done);
 return next.value;
}
// Browser planner releases the main thread between ephemeris chunks and
// integration slices. A superseded flight cannot attach a late solution.
async function planAsync(state,at,stage=STAGE,live=()=>true){
 const work=planSteps(state,at,stage);
 let deadline=performance.now()+7;
 try{
  while(live()){
   const next=work.next();if(next.done)return next.value;
   if(performance.now()>=deadline){
    await new Promise(resolve=>setTimeout(resolve,0));
    deadline=performance.now()+7;
   }
  }
  throw Error('Mars plan superseded');
 }finally{work.return();}
}
// Stop at every burn and coast boundary. Evaluate arcs from their initial conditions to
// avoid accumulating large integration errors under time acceleration.
function advance(s,m,dt,at){
 if(!m.active||!(dt>0)||!Number.isFinite(dt))return 0;
 let i=Math.max(0,m.index);
 if(s.elapsed>=m.legs[i].end)i++;
 const l=m.legs[i],end=Math.min(l.end,s.elapsed+dt),used=end-s.elapsed;
 check(used>0&&s.elapsed>=l.t,'Invalid stage clock');
 const y=l.burn?sampleBurn(l,end):arcValue(l,end);
 const center=l.body==='sun'?null:at(l.body,end);
 const pos=center?add(center.p,y.p):y.p,vel=center?add(center.v,y.v):y.v;
 check(Number.isFinite(norm(pos)+norm(vel)),'Ephemeris unavailable');
 const p=s.propulsion;
 check(Math.abs(m.dry-m.stage.dryKg-p.dryKg-p.fuelKg)<.01,'Mass changed during transfer');
 m.index=i;
 const burning=!!l.burn&&end<l.end;
 const spent=l.burn?(m.dry+l.fuelStart)*(-Math.expm1(-y.dv/m.ve)):0;
 m.stage.fuelKg=l.burn?l.fuelStart-spent:l.fuel;
 m.usedDvMps=l.burn?l.totalStart+y.dv:l.total;
 m.stage.actualThrustN=burning?(m.dry+m.stage.fuelKg)*norm(y.acc):0;
 m.stage.thrustUnit=burning?unit(y.acc):null;
 m.stage.massFlowKgS=m.stage.actualThrustN/m.ve;
 m.stage.burning=burning;
 p.guidancePhase=l.phase;p.actualThrustN=0;p.massFlowKgS=0;
 s.distance+=norm(sub(pos,s.p));s.p=pos;s.v=vel;s.elapsed=end;s.proper+=used;
 s.load=burning?norm(y.acc)/P.G0:0;s.arrived=false;p.massKg=m.dry+m.stage.fuelKg;
 if(end===m.end){
  m.active=false;m.separated=true;p.massKg=p.dryKg+p.fuelKg;
  p.destinationId='earth';p.guidancePhase='earth-entry';p.returnToEarth=true;
  P.beginEarthReturn(s,1,p.heatShield||'leo');
  s.returnVehicle.fromMars=true;s.returnVehicle.massKg=p.massKg;s.returnVehicle.autoArmedEntry=true;
 }
 return used;
}
// Reuse the displaced terrain grid and material family. A stale decode can
// never attach itself after its target mesh was retired.
function createTiles(T,load,release){
 const live=new Map(),retry=new Map();
 let pending=null,base=null,wanted=[],generation=0;
 function drop(k){
  const m=live.get(k);
  m.removeFromParent();m.geometry.dispose();release(m.material.map);m.material.dispose();
  live.delete(k);
 }
 function clear(){
  if(base)generation++;
  base=null;wanted=[];
  for(const k of live.keys())drop(k);
 }
 function patch(mesh,k,tex){
  const g=mesh.geometry,n=g.parameters.widthSegments/8,cols=8*n+1;
  const x=k%8,y=Math.floor(k/8),count=(n+1)**2;
  const v=new Float32Array(count*3),normal=new Float32Array(count*3);
  const uv=new Float32Array(count*2),idx=new Uint16Array(n*n*6);
  let z=0;
  for(let j=0;j<=n;j++){
   const start=3*((y*n+j)*cols+x*n),end=start+3*(n+1);
   v.set(g.attributes.position.array.subarray(start,end),3*j*(n+1));
   normal.set(g.attributes.normal.array.subarray(start,end),3*j*(n+1));
   for(let i=0;i<=n;i++){
    const b=j*(n+1)+i,c=b+n+1;
    uv[2*b]=i/n;uv[2*b+1]=1-j/n;
    if(i<n&&j<n){
     idx[z++]=b+1;idx[z++]=b;idx[z++]=c+1;
     idx[z++]=b;idx[z++]=c;idx[z++]=c+1;
    }
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(v,3));
  geo.setAttribute('normal',new T.BufferAttribute(normal,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setIndex(new T.BufferAttribute(idx,1));
  const src=mesh.material,mat=src.clone();
  mat.onBeforeCompile=src.onBeforeCompile;mat.customProgramCacheKey=src.customProgramCacheKey;
  tex.colorSpace=T.SRGBColorSpace;tex.flipY=true;tex.needsUpdate=true;
  mat.map=tex;mat.color.set(0xffffff);mat.polygonOffset=true;
  mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2;
  const m=new T.Mesh(geo,mat);m.name='mars-orbit-'+k;mesh.add(m);live.set(k,m);
 }
 function update(mesh,dir,cap){
  if(base!==mesh.geometry){clear();base=mesh.geometry;}
  const x=(Math.atan2(dir.z,-dir.x)/TAU+1)%1*8,y=Math.acos(Math.min(1,Math.max(-1,dir.y)))/Math.PI*4;
  function dist(k){
   const dx=Math.abs(k%8+.5-x),dy=Math.floor(k/8)+.5-y;
   return Math.min(dx,8-dx)**2+dy*dy-(live.has(k) ? .08 : 0);
  }
  wanted=Array.from({length:32},(_,i)=>i).sort((a,b)=>dist(a)-dist(b)).slice(0,cap);
  for(const k of live.keys())if(!wanted.includes(k))drop(k);
  if(pending!==null)return;
  const k=wanted.find(i=>!live.has(i)&&!(retry.get(i)>Date.now()));
  if(k===undefined)return;
  pending=k;
  const token=generation;
  load('assets/terrain/mars-orbit/'+k+'.jpg').then(tex=>{
   if(token!==generation||!wanted.includes(k)||base!==mesh.geometry){release(tex);return;}
   try{patch(mesh,k,tex);}catch(e){release(tex);throw e;}
  }).catch(()=>retry.set(k,Date.now()+30000)).finally(()=>{pending=null;});
 }
 return {update,clear,report:()=>({resident:[...live.keys()],pending,wanted})};
}
// Concept hardware, axial metres relative to Dragon's capsule centre.
// One indexed mesh with vertex colours, no maps or per-engine programs.
function stageMesh(T){
 const pos=[],colors=[],indices=[];
 function lathe(x,z,rows,tint,sides=40){
  const start=pos.length/3,col=new T.Color(tint);
  for(let j=0;j<rows.length;j++){
   const [y,r]=rows[j];
   for(let i=0;i<sides;i++){
    const a=i*TAU/sides;
    pos.push(x+r*Math.cos(a),y,z+r*Math.sin(a));
    colors.push(col.r,col.g,col.b);
    if(j>0){
     const b=start+j*sides+i,c=start+j*sides+(i+1)%sides;
     indices.push(b-sides,c-sides,b,b,c-sides,c);
    }
   }
  }
 }
 const steel=0x797e83,dark=0x292d32,foil=0xb7a588,white=0xd6d4ce;
 lathe(0,0,[[-4.7,1.6],[-6.4,1.88],[-7,1.88],[-9,4.65],[-10,4.9]],steel);
 lathe(0,0,[[-7,1.93],[-7.25,2.36],[-8.8,4.5],[-9,4.8]],foil);
 lathe(0,0,[[-9,4.82],[-10,5],[-42,5],[-43,4.74],[-45,3],[-45.5,0]],white);
 for(const y of [-9.8,-10.3,-20,-30,-40.6,-41.2,-42]){
  lathe(0,0,[[y+.05,4.97],[y,5.07],[y-.13,5.07],[y-.18,4.97]],steel);
 }
 for(let i=0;i<8;i++){
  const a=i*TAU/8;
  lathe(4.98*Math.cos(a),4.98*Math.sin(a),[[-9.9,.09],[-42,.09]],steel,8);
 }
 lathe(0,0,[[-42,4.75],[-45,4.75],[-45,0]],dark);
 lathe(0,0,[[-43.9,4.78],[-44.5,4.78]],foil);
 for(let i=0;i<3;i++){
  const a=i*TAU/3,x=2.15*Math.cos(a),z=2.15*Math.sin(a);
  lathe(x,z,[[-44.9,.87],[-46.2,.87],[-46.6,.45]],steel,24);
  lathe(x,z,[[-46.6,.45],[-47.3,1],[-48.4,1.38],[-49.6,1.52],[-49.6,1.46],[-48.4,1.32],[-46.6,0]],dark,24);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.23}));
 m.name='Mars orbital stage';
 // Concept vacuum exhaust: two dilute nested expansion surfaces per
 // nozzle, one combined indexed mesh, no textures, no light, no bloom,
 // no additional raymarch pass. Color/alpha fade axially; exit radii
 // remain at the physical nozzle lips regardless of commanded thrust.
 const ep=[],ec=[],ei=[],local=[],rings=12,sectors=24;
 for(let engine=0;engine<STAGE_VISUAL.engines;engine++){
  const a=engine*TAU/STAGE_VISUAL.engines,x=2.15*Math.cos(a),z=2.15*Math.sin(a);
  for(let layer=0;layer<2;layer++){
   const start=ep.length/3;
   for(let j=0;j<=rings;j++){
    const t=j/rings,r0=(layer?1.44:.82),r1=layer?5.2:2.3;
    const radius=r0+(r1-r0)*Math.pow(t,.75);
    const alpha=(layer?.38:.66)*Math.exp(-3.2*t)*(1-t)**2;
    const tint=new T.Color(layer?0x9bb9dc:0xe7efff);
    for(let k=0;k<sectors;k++){
     const ang=k*TAU/sectors,dx=radius*Math.cos(ang),dz=radius*Math.sin(ang);
     ep.push(x+dx,-STAGE_VISUAL.tailM-t*STAGE_VISUAL.plumeMaxM,z+dz);
     ec.push(tint.r,tint.g,tint.b,alpha);
     local.push(t,x,z,dx,dz);
     if(j){const b=start+j*sectors+k,c=start+j*sectors+(k+1)%sectors;ei.push(b-sectors,c-sectors,b,b,c-sectors,c);}
    }
   }
  }
 }
 const eg=new T.BufferGeometry(),position=new T.Float32BufferAttribute(ep,3);
 position.setUsage(T.DynamicDrawUsage);
 eg.setAttribute('position',position);eg.setAttribute('color',new T.Float32BufferAttribute(ec,4));eg.setIndex(ei);eg.computeBoundingSphere();
 // Maximum bounds remain valid through all throttle changes.
 const em=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.NormalBlending});
 const exhaust=new T.Mesh(eg,em);exhaust.name='Mars stage commanded vacuum exhaust';exhaust.visible=false;
 m.add(exhaust);
 let lastThrottle=-1;
 m.userData.updateStageEmission=stage=>{
  const state=stageEmission(stage);exhaust.visible=state.visible;
  em.opacity=state.opacity;
  if(state.visible&&state.throttle!==lastThrottle){
   const p=position.array,spread=.68+.32*Math.sqrt(state.throttle);
   for(let i=0,j=0;i<p.length;i+=3,j+=5){
    const t=local[j],f=1+(spread-1)*t;
    p[i]=local[j+1]+local[j+3]*f;
    p[i+1]=-STAGE_VISUAL.tailM-t*state.lengthM;
    p[i+2]=local[j+2]+local[j+4]*f;
   }
   position.needsUpdate=true;
  }
  lastThrottle=state.throttle;
  return state;
 };
 m.userData.disposeStage=()=>{eg.dispose();em.dispose();g.dispose();m.material.dispose();};
 return m;
}
root.UniverseMars={STAGE,STAGE_VISUAL,plan,planAsync,advance,createTiles,stageMesh,stageEmission,stageFrameDistance};
})(typeof window==='undefined'?globalThis:window);
