
(function(root){'use strict';
const G0=9.80665,C=299792458,AU=149597870700;
const bodies={
 sun:[695700000,1.32712440018e20,0,0],mercury:[2439700,2.2032e13,0,0],venus:[6051800,3.24859e14,65,15900],earth:[6371000,3.986004418e14,1.225,8500],moon:[1737400,4.902800118e12,0,0],mars:[3389500,4.282837e13,.015,11000],phobos:[11118.8165,711000,0,0],deimos:[6270,98000,0,0],jupiter:[69911000,1.26686534e17,.16,27000],saturn:[58232000,3.7931187e16,.19,59500],uranus:[25362000,5.793939e15,.42,27700],neptune:[24622000,6.836529e15,.45,19700],io:[1821600,5.959916e12,0,0],europa:[1560800,3.202739e12,0,0],ganymede:[2634100,9.887834e12,0,0],callisto:[2410300,7.179289e12,0,0],titan:[2574730,8.978138e12,5.3,40000],enceladus:[252100,7.21037e9,0,0],triton:[1353400,1.4276e12,0,0],pluto:[1188300,8.696e11,0.00001,50000],charon:[606000,1.0588e11,0,0]};





const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
norm=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]),
unit=a=>mul(a,1/Math.max(1e-20,norm(a))),
dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];



const _ownBody=id=>Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:undefined;
function gravity(id,h){const b=_ownBody(id);if(!b||!Number.isFinite(h))return null;  return b[1]/Math.pow(b[0]+Math.max(0,h),2)}


const earthDensity=[[0,1.225],[10000,.4135],[20000,.08891],[30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],[70000,.00008283],[80000,.00001846],[90000,.000003416],[100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],[200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],[600000,1.137e-13],[1000000,3.019e-15]];
function density(id,h){const b=_ownBody(id);if(!b||!b[2]||!Number.isFinite(h))return 0;  h=Math.max(0,h);if(id==='earth'){for(let i=1;i<earthDensity.length;i++){const [a,r]=earthDensity[i-1],[z,s]=earthDensity[i];if(h<=z)return r*Math.exp(Math.log(s/r)*(h-a)/(z-a));}return earthDensity.at(-1)[1]*Math.exp(-(h-1000000)/120000);}return b[2]*Math.exp(-h/b[3]);}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];







const airCutoffM={};
for(const [id,b] of Object.entries(bodies))if(b[2])
 airCutoffM[id]=id==='earth'?1.97e6:b[3]*Math.log(b[2]/1e-18);







function marsWeather(epochMs,h,up,sun,pole){
 const north=unit(pole),u=unit(up),light=unit(sun);
 const east=cross(north,u),sinLat=dot(north,u);
 const season=Math.max(-1,Math.min(1,dot(north,light)/.426));
 const cosZenith=dot(u,light),afternoon=-dot(east,light);
 const sol=(epochMs-946728000000)/88775244;
 const wave=Math.sin(sol*.071)+.53*Math.sin(sol*.213+1.7)+.28*Math.sin(sol*.436);
 const dust=Math.max(0,Math.min(1,(wave-.55-.43*season)*1.16));
 const height=Math.max(-8000,h),boundary=Math.exp(-Math.max(0,height)/12000);
 const temp0=211-26*sinLat*sinLat+16*season*sinLat-5*season+
  (40*cosZenith+12*afternoon)*(1-.61*dust)+6*dust;
 const temperatureK=Math.max(130,Math.min(290,157+(temp0-157)*Math.exp(-Math.max(0,height)/38000)));
 const pressurePa=636*(1-.12*season+.035*Math.sin(2*sol*Math.PI))*
   Math.exp(-3.71*height/(188.92*(temp0+temperatureK)*.5));
 const densityKgM3=pressurePa/(188.92*temperatureK);
 const zonal=10+9*season*sinLat+boundary*(5*afternoon+26*dust);
 const meridional=6*season+boundary*(8*cosZenith+13*dust*Math.sin(.9*sol));
 const wind=add(mul(east,zonal),mul(cross(u,east),meridional));
 return {temperatureK,pressurePa,densityKgM3,wind,storm:dust,opacity:.32+.1*(1-season)+1.9*dust,season};
}
function atmosphericFlowInto(p,v,points,beta,out){


 if(!(beta>0)||!Number.isFinite(beta))beta=350;
 let found=false,bestRho=0;
 if(!Array.isArray(points)||!p||!v||!out||!out.wind||!out.relative||!out.up)return null;
 for(const b of points){
  if(!b||!b.id||!_ownBody(b.id)?.[2]||!b.v||!b.p)continue;
  const rx=p[0]-b.p[0],ry=p[1]-b.p[1],rz=p[2]-b.p[2];
  const h=Math.sqrt(rx*rx+ry*ry+rz*rz)-(b.referenceRadius||b.radius);
  if(h>airCutoffM[b.id])continue;
  const weather=b.id==='mars'&&Number.isFinite(b.epochMs)&&b.omega&&norm(b.omega)>0?
   marsWeather(b.epochMs,h,[rx,ry,rz],mul(b.p,-1),b.omega):null;
  const rho=weather?weather.densityKgM3:density(b.id,h);


  if(!(rho>=1e-18)||found&&rho<=bestRho)continue;
  const om=b.omega,ox=om?om[0]:0,oy=om?om[1]:0,oz=om?om[2]:0;
  const wind=out.wind,relative=out.relative,up=out.up;
  wind[0]=b.v[0]+oy*rz-oz*ry;wind[1]=b.v[1]+oz*rx-ox*rz;
  wind[2]=b.v[2]+ox*ry-oy*rx;
  if(weather){
   out.weather=weather;
   for(let j=0;j<3;j++)wind[j]+=weather.wind[j];
  }else if(out.weather)delete out.weather;
  relative[0]=v[0]-wind[0];relative[1]=v[1]-wind[1];relative[2]=v[2]-wind[2];
  const speed=norm(relative);
  const uk=1/Math.max(1e-20,Math.sqrt(rx*rx+ry*ry+rz*rz));
  up[0]=rx*uk;up[1]=ry*uk;up[2]=rz*uk;
  out.id=b.id;out.h=h;out.rho=rho;out.speed=speed;
  out.q=.5*rho*speed*speed;out.drag=.5*rho*speed*speed/beta;
  out.heat=(b.id==='mars'?1.9027e-4:1.7415e-4)*Math.sqrt(rho/1.8)*speed**3;
  found=true;bestRho=rho;
 }
 if(!found)return null;
 if('beta' in out)delete out.beta;
 if('phase' in out)delete out.phase;
 return out;}
function atmosphericFlow(p,v,points,beta=350){
 return atmosphericFlowInto(p,v,points,beta,
  {wind:[0,0,0],relative:[0,0,0],up:[0,0,0]});}
function _makeFlowScratch(){return {wind:[0,0,0],relative:[0,0,0],up:[0,0,0]};}
const _ZERO_THRUST=[0,0,0];




const _hooks={finiteCmd:null,advanceAux:null,armEntry:null,aeroBeta:null,bankStep:null,applyLift:null,controlledPost:null,stepCapExtra:null,burnRemain:null,propulsionSync:null};
const _ctlV=[0,0,0],_ctlField=[0,0,0],_ctlRel=[0,0,0],_ctlDir=[0,0,0],
 _ctlImpulse=[0,0,0],_ctlFlow=_makeFlowScratch(),_ctlAero={beta:0,phase:null};
function controlled(s,dt,points,thrust=_ZERO_THRUST,beta=350){



 if(!Number.isFinite(dt)||dt<0||!s||!Array.isArray(points))return s;




 if(!(beta>0)||!Number.isFinite(beta))beta=350;
 if(!thrust||!Number.isFinite(thrust[0])||!Number.isFinite(thrust[1])||!Number.isFinite(thrust[2]))thrust=_ZERO_THRUST;











 if(_hooks.armEntry)_hooks.armEntry(s,points,_ctlFlow);
 if(_hooks.advanceAux)_hooks.advanceAux(s,dt,points);
 {const _ab=_hooks.aeroBeta?_hooks.aeroBeta(s,atmosphericFlowInto(s.p,s.v,points,beta,_ctlFlow),dt,_ctlAero):null;if(_ab!=null)beta=_ab;}
 const old=s.p,advanced=_advancePoolInto(_controlledAdvPool,points,dt,true);_ctlImpulse[0]=0;_ctlImpulse[1]=0;_ctlImpulse[2]=0;  const rv=s.returnVehicle;
 if(s.propulsion?.attitudeJet)delete s.propulsion.attitudeJet;
 if(_hooks.bankStep)_hooks.bankStep(s,dt,rv);



 function damp(p,pts){
  const air=atmosphericFlowInto(p,_ctlV,pts,beta,_ctlFlow);
  if(!air)return;
  const scale=1/(1+air.rho*air.speed*dt/(4*beta));
  _ctlRel[0]=air.relative[0]*scale;_ctlRel[1]=air.relative[1]*scale;
  _ctlRel[2]=air.relative[2]*scale;



  if(_hooks.applyLift)_hooks.applyLift(rv,air,scale,_ctlRel,_ctlDir);
  const vx=_ctlV[0],vy=_ctlV[1],vz=_ctlV[2];
  _ctlV[0]=air.wind[0]+_ctlRel[0];_ctlV[1]=air.wind[1]+_ctlRel[1];
  _ctlV[2]=air.wind[2]+_ctlRel[2];
  _ctlImpulse[0]+=_ctlV[0]-vx;_ctlImpulse[1]+=_ctlV[1]-vy;
  _ctlImpulse[2]+=_ctlV[2]-vz;}
 fieldInto(s.p,points,_ctlField);
 _ctlV[0]=s.v[0]+(_ctlField[0]+thrust[0])*(dt/2);
 _ctlV[1]=s.v[1]+(_ctlField[1]+thrust[1])*(dt/2);
 _ctlV[2]=s.v[2]+(_ctlField[2]+thrust[2])*(dt/2);
 damp(s.p,points);
 s.p=[s.p[0]+_ctlV[0]*dt,s.p[1]+_ctlV[1]*dt,s.p[2]+_ctlV[2]*dt];
 damp(s.p,advanced);
 fieldInto(s.p,advanced,_ctlField);
 s.v=[_ctlV[0]+(_ctlField[0]+thrust[0])*(dt/2),
  _ctlV[1]+(_ctlField[1]+thrust[1])*(dt/2),
  _ctlV[2]+(_ctlField[2]+thrust[2])*(dt/2)];
 s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));
 {const dx=s.p[0]-old[0],dy=s.p[1]-old[1],dz=s.p[2]-old[2];
  s.distance+=Math.sqrt(dx*dx+dy*dy+dz*dz);}
 {const k=1/Math.max(dt,1e-12);
  const lx=thrust[0]+_ctlImpulse[0]*k,ly=thrust[1]+_ctlImpulse[1]*k,
   lz=thrust[2]+_ctlImpulse[2]*k;
  s.load=Math.sqrt(lx*lx+ly*ly+lz*lz)/G0;}
 s.air=atmosphericFlow(s.p,s.v,advanced,beta);if(s.air){s.air.beta=beta;s.air.phase=rv?.phase||'generic';}if(_hooks.controlledPost)_hooks.controlledPost(s,dt,rv,advanced);
 s.arrived=false;return s;
}

function atmosphere(id,h,v,beta=350){if(!(beta>0)||!Number.isFinite(beta))beta=350;const sp=Number.isFinite(v)?Math.abs(v):0,rho=density(id,h),drag=rho*sp*sp/(2*beta);return {rho,drag,q:.5*rho*sp*sp,g:gravity(id,h),load:drag/G0,heat:rho>0?(id==='mars'?1.9027e-4:1.7415e-4)*Math.sqrt(rho/1.8)*sp*sp*sp:0};}
















const J2=Object.freeze({earth:{j2:1.08263e-3,eqRadiusM:6378137}});
function j2AccelInto(rVec,mu,eqRadiusM,j2,pole,out){
 if(!rVec||!pole||!out||!Number.isFinite(mu)||!Number.isFinite(eqRadiusM)||!Number.isFinite(j2)){if(out){out[0]=0;out[1]=0;out[2]=0;}return out;}
 const r2=rVec[0]*rVec[0]+rVec[1]*rVec[1]+rVec[2]*rVec[2],
  r=Math.sqrt(r2),z=rVec[0]*pole[0]+rVec[1]*pole[1]+rVec[2]*pole[2];
 if(!(r2>0)||!Number.isFinite(z)){out[0]=0;out[1]=0;out[2]=0;return out;}
 const c=-1.5*j2*mu*eqRadiusM*eqRadiusM/(r2*r2*r),k=c*(1-5*z*z/r2);
 out[0]=rVec[0]*k+pole[0]*c*2*z;out[1]=rVec[1]*k+pole[1]*c*2*z;
 out[2]=rVec[2]*k+pole[2]*c*2*z;return out;
}
function j2Accel(rVec,mu,eqRadiusM,j2,pole){
 return j2AccelInto(rVec,mu,eqRadiusM,j2,pole,[0,0,0]);
}



const _fieldRel=[0,0,0],_fieldPole=[0,0,1],_fieldJa=[0,0,0];
function fieldInto(p,points,out){let ax=0,ay=0,az=0;
 if(!p||!Array.isArray(points)||!out){if(out){out[0]=0;out[1]=0;out[2]=0;}return out;}
 for(const b of points){
  if(!b||!b.p)continue;
  const dx=b.p[0]-p[0],dy=b.p[1]-p[1],dz=b.p[2]-p[2];





  if(!(b.mu>0)||!Number.isFinite(b.mu)||!Number.isFinite(dx)||
     !Number.isFinite(dy)||!Number.isFinite(dz))continue;
  const r=Math.max(Number.isFinite(b.radius)&&b.radius>0?b.radius:1,Math.sqrt(dx*dx+dy*dy+dz*dz));
  const k=b.mu/(r*r*r);ax+=dx*k;ay+=dy*k;az+=dz*k;
  const j=b.id&&Object.prototype.hasOwnProperty.call(J2,b.id)?J2[b.id]:null;
  if(j&&r>j.eqRadiusM){
   const poleSrc=b.pole&&norm(b.pole)>.5?b.pole:
    b.omega&&norm(b.omega)>1e-12?b.omega:null;
   if(poleSrc){const pk=1/Math.max(1e-20,norm(poleSrc));
    _fieldPole[0]=poleSrc[0]*pk;_fieldPole[1]=poleSrc[1]*pk;
    _fieldPole[2]=poleSrc[2]*pk;}
   else{_fieldPole[0]=0;_fieldPole[1]=0;_fieldPole[2]=1;}
   _fieldRel[0]=-dx;_fieldRel[1]=-dy;_fieldRel[2]=-dz;
   const ja=j2AccelInto(_fieldRel,b.mu,j.eqRadiusM,j.j2,_fieldPole,_fieldJa);
   ax+=ja[0];ay+=ja[1];az+=ja[2];}}
 out[0]=ax;out[1]=ay;out[2]=az;return out;}
function field(p,points){return fieldInto(p,points,[0,0,0]);}







function phaseErrorStepCapS(mu,r){



 if(!(mu>0&&r>0)||!Number.isFinite(mu)||!Number.isFinite(r))return Infinity;
 const n=Math.sqrt(mu/(r*r*r));
 return Math.sqrt(2400/(86400*r*n*n*n));
}
function stepCapS(s,points){
 let cap=Infinity;
 if(!s||!s.p||!Array.isArray(points))return cap;
 for(const b of points){if(!b||!b.p||!(b.mu>0)||!Number.isFinite(b.mu))continue;
  const dx=s.p[0]-b.p[0],dy=s.p[1]-b.p[1],dz=s.p[2]-b.p[2];




  const r=Math.max(Number.isFinite(b.radius)&&b.radius>0?b.radius:1,Math.sqrt(dx*dx+dy*dy+dz*dz));
  cap=Math.min(cap,phaseErrorStepCapS(b.mu,r));
  if(b.id==='earth'&&r-(b.radius||6371000)<130000)cap=Math.min(cap,.5);  }
 return cap;
}

























function _makeAdvancePool(){return {arr:[],objs:[],ps:[]};}



const _advancePools=new Map(),_advanceTargetPools=new Map();
const _controlledAdvPool=_makeAdvancePool(),_coastAdvPool=_makeAdvancePool();
function _syncAdvanceObj(o,b){
 for(const k in o)if(!Object.prototype.hasOwnProperty.call(b,k))delete o[k];
 for(const k in b)o[k]=b[k];
}
function _advancePoolInto(pool,points,tau,copyNoV){
 pool.arr.length=points.length;
 for(let i=0;i<points.length;i++){
  const b=points[i];
  if(!b||typeof b!=='object'){pool.arr[i]=b;continue;}
  if(!b.v&&!copyNoV){pool.arr[i]=b;continue;}
  const o=pool.objs[i]||(pool.objs[i]={});
  _syncAdvanceObj(o,b);
  if(b.id==="mars"&&Number.isFinite(b.epochMs))o.epochMs=b.epochMs+tau*1000;
  if(b.v){
   const pp=pool.ps[i]||(pool.ps[i]=[0,0,0]);
   pp[0]=b.p[0]+b.v[0]*tau;pp[1]=b.p[1]+b.v[1]*tau;pp[2]=b.p[2]+b.v[2]*tau;
   o.p=pp;
  }else o.p=b.p;
  pool.arr[i]=o;
 }
 return pool.arr;
}
function advancePoints(points,tau,layer=0){
 if(!(tau>0)||!Number.isFinite(tau)||!Array.isArray(points))return points;
 let pool=_advancePools.get(layer);
 if(!pool){pool=_makeAdvancePool();_advancePools.set(layer,pool);}
 return _advancePoolInto(pool,points,tau,false);
}
function advanceTarget(target,tau,layer=0){
 if(!(tau>0)||!Number.isFinite(tau)||!target||!target.v||!target.p)return target;
 let pool=_advanceTargetPools.get(layer);
 if(!pool){pool={obj:{},p:[0,0,0]};_advanceTargetPools.set(layer,pool);}
 _syncAdvanceObj(pool.obj,target);
 pool.p[0]=target.p[0]+target.v[0]*tau;
 pool.p[1]=target.p[1]+target.v[1]*tau;
 pool.p[2]=target.p[2]+target.v[2]*tau;
 pool.obj.p=pool.p;
 return pool.obj;
}
function start(p,v){return {p:p.slice(),v:v.slice(),elapsed:0,proper:0,load:0,distance:0,arrived:false};}









function orbitVelocity(mu,rVec,refVel){
 if(!(mu>0)||!Number.isFinite(mu)||!rVec||!refVel||!(norm(rVec)>0)||!Number.isFinite(norm(refVel)))return [0,0,0];
 const r=norm(rVec),vCirc=Math.sqrt(mu/r),tang=sub(refVel,mul(rVec,dot(refVel,rVec)/(r*r))),tn=norm(tang);
 if(tn>=1)return mul(tang,vCirc/tn);
 var alt=sub([0,0,1],mul(rVec,rVec[2]/(r*r)));if(norm(alt)<.5)alt=sub([1,0,0],mul(rVec,rVec[0]/(r*r)));
 return mul(unit(alt),vCirc);
}

const _coastA=[0,0,0],_coastA1=[0,0,0];
function coast(s,dt,points,_depth=0){









 if(!Number.isFinite(dt)||dt<0||!s||!Array.isArray(points))return s;
 let _cap=stepCapS(s,points);
 if(!(_cap>0))_cap=Infinity;
 if(_depth===0&&dt>50000*_cap)dt=50000*_cap;
 if(dt>_cap&&_depth<64){const n=Math.ceil(dt/_cap),h=dt/n;
  for(let i=0;i<n;i++)coast(s,h,advancePoints(points,i*h,32+_depth),_depth+1);return s;}
 if(s.propulsion){s.propulsion.actualThrustN=0;s.propulsion.massFlowKgS=0;s.propulsion.massKg=s.propulsion.dryKg+s.propulsion.fuelKg;}
 let _hasAir=false;
 for(const b of points)if(b&&b.v&&b.id&&_ownBody(b.id)?.[2]){_hasAir=true;break;}
 if(_hasAir)return controlled(s,dt,points);
 if(_hooks.advanceAux)_hooks.advanceAux(s,dt,points);
 const old=s.p,a=fieldInto(s.p,points,_coastA);
 s.p=[s.p[0]+(s.v[0]*dt+a[0]*(.5*dt*dt)),
  s.p[1]+(s.v[1]*dt+a[1]*(.5*dt*dt)),
  s.p[2]+(s.v[2]*dt+a[2]*(.5*dt*dt))];
 const advanced=_advancePoolInto(_coastAdvPool,points,dt,true),
  a1=fieldInto(s.p,advanced,_coastA1);
 s.v=[s.v[0]+(a[0]+a1[0])*(.5*dt),s.v[1]+(a[1]+a1[1])*(.5*dt),
  s.v[2]+(a[2]+a1[2])*(.5*dt)];
 s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));
 {const dx=s.p[0]-old[0],dy=s.p[1]-old[1],dz=s.p[2]-old[2];
  s.distance+=Math.sqrt(dx*dx+dy*dy+dz*dz);}
 s.load=0;s.arrived=false;return s;}






























const _stepRel=[0,0,0],_stepG=[0,0,0],_stepGT=[0,0,0],_stepCmd=[0,0,0],
 _stepThrust=[0,0,0],_stepTmp=[0,0,0],_stepAcc=[0,0,0],_stepAcc1=[0,0,0];
function step(s,dt,target,points,limit,cruise,_depth=0){
 if(!Number.isFinite(dt)||dt<0||!s||!target||!target.p||!target.v||!Array.isArray(points))return s;





 if(dt===0)return s;
 if(!(limit>0)||!Number.isFinite(limit))return coast(s,dt,points);
 if(!(cruise>=0)||!Number.isFinite(cruise))cruise=0;





 let _cap=Math.min(stepCapS(s,points),_hooks.stepCapExtra?_hooks.stepCapExtra(s):Infinity);
 if(!(_cap>0))_cap=Infinity;
 if(_depth===0&&dt>50000*_cap)dt=50000*_cap;
 if(dt>_cap&&_depth<64){
  const n=Math.ceil(dt/_cap),h=dt/n;
  for(let i=0;i<n;i++)
   step(s,h,advanceTarget(target,i*h,_depth),advancePoints(points,i*h,16+_depth),
    limit,cruise,_depth+1);
  return s;
 }
 const rel=_stepRel;
 rel[0]=s.v[0]-target.v[0];rel[1]=s.v[1]-target.v[1];
 rel[2]=s.v[2]-target.v[2];
 const finiteCmd=_hooks.finiteCmd?_hooks.finiteCmd(s,target,points):null;
 let useControlled=false;
 for(const b of points)
  if(b&&b.v&&b.id&&_ownBody(b.id)?.[2]){useControlled=true;break;}
 const g=finiteCmd&&useControlled?null:fieldInto(s.p,points,_stepG);








 let cmd=finiteCmd;
 if(!cmd){
  const d=_stepTmp;
  d[0]=target.p[0]-s.p[0];d[1]=target.p[1]-s.p[1];
  d[2]=target.p[2]-s.p[2];
  const r=norm(d),nk=1/Math.max(1e-20,r),
   gT=fieldInto(target.p,points,_stepGT);
  const speed=Math.min(cruise,
   Math.sqrt(2*limit*Math.max(0,r-1000))*.85);
  const ek=1/Math.max(2,dt*4);
  cmd=_stepCmd;
  cmd[0]=(target.v[0]+d[0]*nk*speed-s.v[0])*ek-(g[0]-gT[0]);
  cmd[1]=(target.v[1]+d[1]*nk*speed-s.v[1])*ek-(g[1]-gT[1]);
  cmd[2]=(target.v[2]+d[2]*nk*speed-s.v[2])*ek-(g[2]-gT[2]);
 }


 const prop=s.propulsion;let cap=limit;



 const propValid=!!prop&&Number.isFinite(prop.dryKg)&&prop.dryKg>0&&
  Number.isFinite(prop.fuelKg)&&prop.fuelKg>=0&&
  Number.isFinite(prop.ispS)&&prop.ispS>0&&
  Number.isFinite(prop.thrustN)&&prop.thrustN>=0;
 if(prop&&!propValid)cap=0;




 const _us=propValid&&prop.upperStage?.attached&&prop._tliBurning&&
  Number.isFinite(prop.upperStage.fuelKg)&&prop.upperStage.fuelKg>0&&
  Number.isFinite(prop.upperStage.thrustN)&&prop.upperStage.thrustN>0&&
  Number.isFinite(prop.upperStage.ispS)&&prop.upperStage.ispS>0?
  prop.upperStage:null;
 if(propValid){
  const mass=_us?prop.dryKg+prop.fuelKg+(_us.dryKg||3900)+_us.fuelKg:
   prop.dryKg+prop.fuelKg;
  const ve=(_us?_us.ispS:prop.ispS)*G0;



  const availableThrustN=_us?_us.thrustN:
   Number.isFinite(prop.availableThrustN)?Math.max(0,Math.min(prop.thrustN,prop.availableThrustN)):prop.thrustN;
  const maxBurn=Math.min(_us?_us.fuelKg:prop.fuelKg,availableThrustN*dt/ve);
  const maxDv=ve*Math.log1p(maxBurn/(mass-maxBurn));
  cap=Math.max(0,Math.min(cap,maxDv/dt));
  if(_us)cap=maxDv/dt;






  const remain=_hooks.burnRemain?_hooks.burnRemain(prop):Infinity;
  if(Number.isFinite(remain))cap=Math.min(cap,Math.max(0,remain)/dt);
 }
 const thrust=_stepThrust;
 {const cn=norm(cmd),tk=Number.isFinite(cn)&&cn>0?Math.min(1,cap/cn):0;
  thrust[0]=Number.isFinite(cmd[0])?cmd[0]*tk:0;thrust[1]=Number.isFinite(cmd[1])?cmd[1]*tk:0;thrust[2]=Number.isFinite(cmd[2])?cmd[2]*tk:0;}
 if(propValid){
  const dv=norm(thrust)*dt;
  if(_us){
   const mass=prop.dryKg+prop.fuelKg+(_us.dryKg||3900)+_us.fuelKg;
   const burned=Math.min(_us.fuelKg,
    mass*(-Math.expm1(-dv/(_us.ispS*G0))));
   _us.fuelKg=Math.max(0,_us.fuelKg-burned);
   _us.usedDvMps=(Number.isFinite(_us.usedDvMps)?_us.usedDvMps:0)+dv;
   _us.burnedKg=(Number.isFinite(_us.burnedKg)?_us.burnedKg:0)+burned;
   prop.massKg=mass-burned;
   prop.massFlowKgS=burned/dt;
   prop.actualThrustN=prop.massFlowKgS*_us.ispS*G0;
   prop.thrustUnit=dv>0?unit(thrust):null;prop.jetMode='aft';
   prop.dracoAllocation=null;
  }else{
   const mass=prop.dryKg+prop.fuelKg;
   const burned=Math.min(prop.fuelKg,mass*(-Math.expm1(-dv/(prop.ispS*G0))));
   prop.fuelKg=Math.max(0,prop.fuelKg-burned);
   prop.massKg=prop.dryKg+prop.fuelKg;
   prop.massFlowKgS=burned/dt;
   prop.actualThrustN=prop.massFlowKgS*prop.ispS*G0;
   if(_hooks.propulsionSync)_hooks.propulsionSync(s,prop,thrust,dv,points,dt);
   prop.usedDeltaVMps=(Number.isFinite(prop.usedDeltaVMps)?prop.usedDeltaVMps:0)+dv;
  }
 }else if(prop){prop.actualThrustN=0;prop.massFlowKgS=0;}
 if(useControlled)controlled(s,dt,points,thrust);else{
  if(_hooks.advanceAux)_hooks.advanceAux(s,dt,points);
  const acc=_stepAcc,old=s.p;
  acc[0]=g[0]+thrust[0];acc[1]=g[1]+thrust[1];acc[2]=g[2]+thrust[2];
  s.p=[s.p[0]+(s.v[0]*dt+acc[0]*(.5*dt*dt)),
   s.p[1]+(s.v[1]*dt+acc[1]*(.5*dt*dt)),
   s.p[2]+(s.v[2]*dt+acc[2]*(.5*dt*dt))];
  const acc1=_stepAcc1;
  fieldInto(s.p,advancePoints(points,dt,3),acc1);
  acc1[0]+=thrust[0];acc1[1]+=thrust[1];acc1[2]+=thrust[2];
  s.v=[s.v[0]+(acc[0]+acc1[0])*(.5*dt),
   s.v[1]+(acc[1]+acc1[1])*(.5*dt),
   s.v[2]+(acc[2]+acc1[2])*(.5*dt)];
  s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));
  s.load=norm(thrust)/G0;
  const dx=s.p[0]-old[0],dy=s.p[1]-old[1],dz=s.p[2]-old[2];
  s.distance+=Math.sqrt(dx*dx+dy*dy+dz*dz);}






 const edx=target.p[0]+target.v[0]*dt-s.p[0],
  edy=target.p[1]+target.v[1]*dt-s.p[1],
  edz=target.p[2]+target.v[2]*dt-s.p[2];
 s.arrived=Math.sqrt(edx*edx+edy*edy+edz*edz)<Math.max(1500,limit*dt*dt*2)&&norm(rel)<Math.max(30,limit*dt*2);return s;
}
function entry(id,s,dt,beta=350){


 if(!Number.isFinite(dt)||dt<0||!s)return s;
 if(!Number.isFinite(s.h))s.h=0;if(!Number.isFinite(s.v)||s.v<0)s.v=0;
 if(!Number.isFinite(s.elapsed))s.elapsed=0;
 const a=atmosphere(id,s.h,s.v,beta),g=a.g||0;const vertical=Math.max(.1,Math.min(1,Number.isFinite(s.angle)&&s.angle!==0?s.angle:.17));s.v=Math.max(0,s.v+(g*vertical-a.drag)*dt);s.h=Math.max(0,s.h-s.v*vertical*dt);s.elapsed+=dt;s.metrics=a;return s;}
const _api={marsWeather,G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,fieldInto,start,step,coast,controlled,atmosphericFlow,atmosphericFlowInto,J2,j2Accel,j2AccelInto,phaseErrorStepCapS,stepCapS,entry,orbitVelocity,advancePoints,advanceTarget,
 _registerGuidance(factory){const g=factory({G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,fieldInto,atmosphericFlowInto,_makeFlowScratch,J2,j2AccelInto,phaseErrorStepCapS,stepCapS,advancePoints,advanceTarget,start,controlled,orbitVelocity,_ZERO_THRUST});
  Object.assign(_hooks,g.hooks);Object.assign(_api,g.exports);return _api;}};
root.UniversePhysics=_api;



if(typeof require==='function'&&typeof module!=='undefined'&&module.exports!==undefined){try{require('./universe-guidance.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}
})(typeof window==='undefined'?globalThis:window);
