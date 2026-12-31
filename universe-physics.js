/* SI units: m, s, kg. Newtonian point-mass educational flight, not certified guidance. */
(function(root){'use strict';
const G0=9.80665,C=299792458,AU=149597870700;
const bodies={
 sun:[695700000,1.32712440018e20,0,0],mercury:[2439700,2.2032e13,0,0],venus:[6051800,3.24859e14,65,15900],earth:[6371000,3.986004418e14,1.225,8500],moon:[1737400,4.902800118e12,0,0],mars:[3389500,4.282837e13,.015,11000],phobos:[11118.8165,711000,0,0],deimos:[6270,98000,0,0],jupiter:[69911000,1.26686534e17,.16,27000],saturn:[58232000,3.7931187e16,.19,59500],uranus:[25362000,5.793939e15,.42,27700],neptune:[24622000,6.836529e15,.45,19700],io:[1821600,5.959916e12,0,0],europa:[1560800,3.202739e12,0,0],ganymede:[2634100,9.887834e12,0,0],callisto:[2410300,7.179289e12,0,0],titan:[2574730,8.978138e12,5.3,40000],enceladus:[252100,7.21037e9,0,0],triton:[1353400,1.4276e12,0,0],pluto:[1188300,8.696e11,0.00001,50000],charon:[606000,1.0588e11,0,0]};
/* Scalar vector helpers: identical arithmetic to the
 * map/reduce forms, without per-call array closures.
 * norm is sqrt(x^2+y^2+z^2): every state here is <=~1e12 m,
 * so squares stay far inside double range and the result
 * matches Math.hypot to ~1 ulp at a fraction of the cost. */
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
norm=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]),
unit=a=>mul(a,1/Math.max(1e-20,norm(a))),
dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/* deep-local-97: own-property body lookup — bodies['constructor']
 * was the inherited Object constructor, so gravity('constructor')
 * returned NaN instead of null (unknown body). */
const _ownBody=id=>Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:undefined;
function gravity(id,h){const b=_ownBody(id);if(!b||!Number.isFinite(h))return null; /* deep-local-101: NaN altitude priced NaN g into entry */return b[1]/Math.pow(b[0]+Math.max(0,h),2)}
// Representative US Standard Atmosphere density samples (kg/m³, geometric m).
// Log interpolation; above 120 km a nominal thermosphere, not real-time space weather.
const earthDensity=[[0,1.225],[10000,.4135],[20000,.08891],[30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],[70000,.00008283],[80000,.00001846],[90000,.000003416],[100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],[200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],[600000,1.137e-13],[1000000,3.019e-15]];
function density(id,h){const b=_ownBody(id);if(!b||!b[2]||!Number.isFinite(h))return 0; /* deep-local-101: NaN altitude returned NaN rho (tail exp) */h=Math.max(0,h);if(id==='earth'){for(let i=1;i<earthDensity.length;i++){const [a,r]=earthDensity[i-1],[z,s]=earthDensity[i];if(h<=z)return r*Math.exp(Math.log(s/r)*(h-a)/(z-a));}return earthDensity.at(-1)[1]*Math.exp(-(h-1000000)/120000);}return b[2]*Math.exp(-h/b[3]);}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/* Altitude above which density() is guaranteed <1e-18
 * (atmosphericFlow's existing skip threshold): exponential
 * bodies solve rho0*exp(-h/H)=1e-18; Earth's table tail
 * 3.019e-15*exp(-(h-1e6)/120000) crosses at h=1.97e6 m.
 * Skipping there is exact — the rho<1e-18 branch below
 * would discard the body anyway — and it keeps deep-space
 * steps from evaluating density/wind for every planet. */
const airCutoffM={};
for(const [id,b] of Object.entries(bodies))if(b[2])
 airCutoffM[id]=id==='earth'?1.97e6:b[3]*Math.log(b[2]/1e-18);
/* deep-local-75 allocation: atmosphericFlowInto writes the winning
 * body's flow into a caller-owned out ({wind,relative,up} arrays
 * reused); the exported atmosphericFlow keeps its fresh-object
 * contract. Arithmetic and best-rho selection are unchanged; a
 * pooled out is consumed before its next Into call. */
// Synthetic seasonal/diurnal CO2 atmosphere. Pole and sunlight in scene axes.
// Time is UTC milliseconds. Wind is relative to the rotating ground, in m/s.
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
 /* deep-local-97: beta 0/NaN/Infinity made drag Infinity/NaN/0;
  * the documented default is the only honest fallback. */
 if(!(beta>0)||!Number.isFinite(beta))beta=350;
 let found=false,bestRho=0;
 if(!Array.isArray(points)||!p||!v||!out||!out.wind||!out.relative||!out.up)return null; /* deep-local-101 */
 for(const b of points){
  if(!b||!b.id||!_ownBody(b.id)?.[2]||!b.v||!b.p)continue; /* deep-local-101: null point threw every step */
  const rx=p[0]-b.p[0],ry=p[1]-b.p[1],rz=p[2]-b.p[2];
  const h=Math.sqrt(rx*rx+ry*ry+rz*rz)-(b.referenceRadius||b.radius);
  if(h>airCutoffM[b.id])continue;
  const weather=b.id==='mars'&&Number.isFinite(b.epochMs)&&b.omega&&norm(b.omega)>0?
   marsWeather(b.epochMs,h,[rx,ry,rz],mul(b.p,-1),b.omega):null;
  const rho=weather?weather.densityKgM3:density(b.id,h);
  /* deep-local-97: rho NaN (poisoned point/ship) passed rho<1e-18
   * as false and won the flow with NaN drag/heat. */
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
  out.heat=(b.id==='mars'?1.9027e-4:1.7415e-4)*Math.sqrt(rho/1.8)*speed**3; /* Sutton-Graves, NASA k_Earth=1.7415e-4, k_Mars=1.9027e-4, R_n=1.8 m everywhere */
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
const _ZERO_THRUST=[0,0,0]; /* read-only default thrust, never mutated */
/* deep-local-77 physics split: core integrator + hooks. Guidance
 * (return/landing/Moon/Mars, universe-guidance.js, Simulation-only)
 * registers hooks; absent guidance = Observation behaviour exactly
 * (generic pursuit + drag, no propulsion/returnVehicle). */
const _hooks={finiteCmd:null,advanceAux:null,armEntry:null,aeroBeta:null,bankStep:null,applyLift:null,controlledPost:null,stepCapExtra:null,burnRemain:null,propulsionSync:null};
const _ctlV=[0,0,0],_ctlField=[0,0,0],_ctlRel=[0,0,0],_ctlDir=[0,0,0],
 _ctlImpulse=[0,0,0],_ctlFlow=_makeFlowScratch(),_ctlAero={beta:0,phase:null};
function controlled(s,dt,points,thrust=_ZERO_THRUST,beta=350){
 /* deep-local-97: a non-finite/negative dt integrated NaN into
  * the live state in one call; it is a no-op instead (dt=0 keeps
  * its existing behaviour). */
 if(!Number.isFinite(dt)||dt<0||!s||!Array.isArray(points))return s;
 /* deep-local-101: beta was sanitised inside atmosphericFlowInto
  * but damp() divided by the raw beta — beta NaN/negative NaN'd
  * or anti-damped the live velocity in one step. Same default
  * as the flow. A non-finite thrust component is no thrust. */
 if(!(beta>0)||!Number.isFinite(beta))beta=350;
 if(!thrust||!Number.isFinite(thrust[0])||!Number.isFinite(thrust[1])||!Number.isFinite(thrust[2]))thrust=_ZERO_THRUST;
 /* root243-entry: armEntry BEFORE advanceAux. armEntry jettisons
  * the trunk at the <130 km interface, seeding the separated body
  * at the capsule position; advanceAux then integrates it for
  * this same dt while the capsule integrates dt below, so the
  * trunk starts adjacent and drifts at its real seed rate.
  * Previous order (advanceAux, then armEntry) seeded the trunk
  * after its advance slot: capsule moved v*dt that step, trunk
  * did not, leaving a permanent ~1.7 km along-track offset at
  * first painted separation frame (e2/e3 flights) — trunk never
  * seen separating. Node repro: controlled DT=0.25 first dist
  * 1848 m ageS 0 before, ~1 m after. */
 if(_hooks.armEntry)_hooks.armEntry(s,points,_ctlFlow);
 if(_hooks.advanceAux)_hooks.advanceAux(s,dt,points);
 {const _ab=_hooks.aeroBeta?_hooks.aeroBeta(s,atmosphericFlowInto(s.p,s.v,points,beta,_ctlFlow),dt,_ctlAero):null;if(_ab!=null)beta=_ab;}
 const old=s.p,advanced=_advancePoolInto(_controlledAdvPool,points,dt,true);_ctlImpulse[0]=0;_ctlImpulse[1]=0;_ctlImpulse[2]=0; /* deep-local-75 pooled advanced (copy-no-v, p alias) + impulse scratch */const rv=s.returnVehicle;
 if(s.propulsion?.attitudeJet)delete s.propulsion.attitudeJet;
 if(_hooks.bankStep)_hooks.bankStep(s,dt,rv);
 /* deep-local-75 scalar damp/integration: _ctlV carries the
  * half-step velocity in place; s.p/s.v stay fresh retained
  * arrays, s.air stays a fresh flow object. */
 function damp(p,pts){
  const air=atmosphericFlowInto(p,_ctlV,pts,beta,_ctlFlow);
  if(!air)return;
  const scale=1/(1+air.rho*air.speed*dt/(4*beta));
  _ctlRel[0]=air.relative[0]*scale;_ctlRel[1]=air.relative[1]*scale;
  _ctlRel[2]=air.relative[2]*scale;
  // Integrate lift as a rotation of the drag-retarded air-relative velocity:
  // lift itself does no work. Fade the illustrative hypersonic L/D to zero
  // below 500 m/s; parachutes never generate this capsule lift.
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
 s.air=atmosphericFlow(s.p,s.v,advanced,beta);if(s.air){s.air.beta=beta;s.air.phase=rv?.phase||'generic';}if(_hooks.controlledPost)_hooks.controlledPost(s,dt,rv,advanced); /* moon210: advanced body points so guidance surface contact can project onto the actual Earth centre */
 s.arrived=false;return s;
}

function atmosphere(id,h,v,beta=350){if(!(beta>0)||!Number.isFinite(beta))beta=350;const sp=Number.isFinite(v)?Math.abs(v):0,rho=density(id,h),drag=rho*sp*sp/(2*beta);return {rho,drag,q:.5*rho*sp*sp,g:gravity(id,h),load:drag/G0,heat:rho>0?(id==='mars'?1.9027e-4:1.7415e-4)*Math.sqrt(rho/1.8)*sp*sp*sp:0};} /* deep-local-101: beta 0 drag Infinity, signed v negative heat, NaN v NaN q */
/* J2 oblateness (M10): Earth J2 = 1.08263e-3 (EGM2008 zonal
 * harmonic; equatorial radius 6,378,137 m). Acceleration of a
 * ship at r_vec from the body centre, z = component along the
 * spin pole:
 *   a = -mu/r^3 * r_vec
 *       - (3/2) J2 mu Re^2 / r^5 *
 *         [ (1 - 5 z^2/r^2) r_vec + 2 z * pole ]
 * This regresses a 200 km / 28.6 deg parking-orbit node by
 * dOmega/dt = -(3/2) J2 (Re/p)^2 n cos i = ~7.9 deg/day
 * (verified in tests/deferred-orbital-math.test.mjs) and
 * precesses perigee; guidance prediction (predictMoonApproach)
 * stays two-body + Moon, which is honest at phasing radii
 * where J2 is <1e-6 of central gravity, and the closed-loop
 * phasing/plane guidance absorbs the parking-orbit regression.
 * Pole: point.pole, else unit(point.omega), else +z (the
 * physics-frame convention; app.js supplies the true pole). */
const J2=Object.freeze({earth:{j2:1.08263e-3,eqRadiusM:6378137}});
function j2AccelInto(rVec,mu,eqRadiusM,j2,pole,out){
 if(!rVec||!pole||!out||!Number.isFinite(mu)||!Number.isFinite(eqRadiusM)||!Number.isFinite(j2)){if(out){out[0]=0;out[1]=0;out[2]=0;}return out;} /* deep-local-101 */
 const r2=rVec[0]*rVec[0]+rVec[1]*rVec[1]+rVec[2]*rVec[2],
  r=Math.sqrt(r2),z=rVec[0]*pole[0]+rVec[1]*pole[1]+rVec[2]*pole[2];
 if(!(r2>0)||!Number.isFinite(z)){out[0]=0;out[1]=0;out[2]=0;return out;} /* deep-local-101: centre/NaN pole gave NaN accel */
 const c=-1.5*j2*mu*eqRadiusM*eqRadiusM/(r2*r2*r),k=c*(1-5*z*z/r2);
 out[0]=rVec[0]*k+pole[0]*c*2*z;out[1]=rVec[1]*k+pole[1]*c*2*z;
 out[2]=rVec[2]*k+pole[2]*c*2*z;return out;
}
function j2Accel(rVec,mu,eqRadiusM,j2,pole){
 return j2AccelInto(rVec,mu,eqRadiusM,j2,pole,[0,0,0]); /* fresh array contract preserved */
}
/* deep-local-74 field() private scratches: field never re-enters
 * itself, so one rel/pole/ja triple serves every point. Pole unit
 * components use unit()'s exact arithmetic (mul by 1/max(1e-20,norm)). */
const _fieldRel=[0,0,0],_fieldPole=[0,0,1],_fieldJa=[0,0,0];
function fieldInto(p,points,out){let ax=0,ay=0,az=0;
 if(!p||!Array.isArray(points)||!out){if(out){out[0]=0;out[1]=0;out[2]=0;}return out;} /* deep-local-101 */
 for(const b of points){
  if(!b||!b.p)continue; /* deep-local-101: null point threw */
  const dx=b.p[0]-p[0],dy=b.p[1]-p[1],dz=b.p[2]-p[2];
  /* deep-local-97: one poisoned catalogue point (mu/position
   * Infinity or NaN) NaN'd the whole field via Inf*0; skip it,
   * the remaining real bodies still gravitate.
   * deep-local-101: a negative mu is the same poison class —
   * it made gravity repulsive instead of being skipped. */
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
/* Integrator phase-error step cap (M10): velocity Verlet has
 * fractional mean-motion error ~(n h)^2/24, so along-track
 * phase drift per day is r * n * 86400 * (n h)^2/24. Capping
 * that drift at 100 m/day gives h <= sqrt(2400/(86400 r n^3))
 * with n = sqrt(mu/r^3) the local mean motion: ~1.65 s in
 * 200 km LEO, ~4.6 s in 100 km LLO, minutes at phasing radii.
 * (Uncapped ds=60 s in LEO drifts ~130 km/day of phase.) */
function phaseErrorStepCapS(mu,r){
 /* deep-local-97: mu=Infinity gave cap 0, and coast/step then
  * asked for ceil(dt/0)=Infinity substeps — a hang. A
  * non-finite mu/r means no phase cap can be derived. */
 if(!(mu>0&&r>0)||!Number.isFinite(mu)||!Number.isFinite(r))return Infinity;
 const n=Math.sqrt(mu/(r*r*r));
 return Math.sqrt(2400/(86400*r*n*n*n));
}
function stepCapS(s,points){
 let cap=Infinity;
 if(!s||!s.p||!Array.isArray(points))return cap; /* deep-local-101 */
 for(const b of points){if(!b||!b.p||!(b.mu>0)||!Number.isFinite(b.mu))continue;
  const dx=s.p[0]-b.p[0],dy=s.p[1]-b.p[1],dz=s.p[2]-b.p[2];
  /* Clamp at the body radius, as field() does: inside the
   * body the point-mass phase cap is meaningless and
   * r->0 drove it to zero, hanging an impact trajectory
   * in unbounded substeps (Mars cruise proof). */
  const r=Math.max(Number.isFinite(b.radius)&&b.radius>0?b.radius:1,Math.sqrt(dx*dx+dy*dy+dz*dz));
  cap=Math.min(cap,phaseErrorStepCapS(b.mu,r));
  if(b.id==='earth'&&r-(b.radius||6371000)<130000)cap=Math.min(cap,.5); /* deep-local-140 any descent entry cadence */}
 return cap;
}
/* Substep body advance: points/target are the state at the
 * START of the caller step. Splitting dt without advancing
 * them froze every body for the whole caller step (the Moon
 * sat still through a 10-60 s step, then jumped ~10-60 km),
 * so the flown TEI beside the Moon diverged ~2 m/s of
 * effective delta-v from prediction and the circular return
 * skipped out at 232 km perigee at test/app cadence while
 * entering cleanly at dt=2 s (proof). Each substep therefore
 * receives points/target advanced by its offset, the same
 * linear extrapolation controlled() already applies for its
 * second half-step. */
/* deep-local-75 points-advance pooling: layered pools so results
 * that are live together never share storage — debris pts (1) vs
 * ptsEnd (2), step else-branch (3), step recursion (16+depth),
 * coast recursion (32+depth), dedicated controlled/coast advanced
 * pools, advanceTarget by step depth. A pooled result is consumed
 * before its layer is reused; callers must not retain it across a
 * same-layer call. tau<=0 returns the input array/target itself and
 * a no-v entry in advancePoints is the entry itself (aliases
 * preserved); controlled/coast advanced copies no-v entries with
 * p aliased, as their maps did. p is exactly b.p[i]+b.v[i]*tau
 * (add(b.p,mul(b.v,tau)) arithmetic). Stale keys from a previous
 * shape are deleted before copying the new shape (for-in: points
 * are plain objects; symbol/inherited-enumerable keys are not
 * copied, unlike spread — no point carries any). */
function _makeAdvancePool(){return {arr:[],objs:[],ps:[]};}
/* deep-local-97: pools keyed by layer in Maps — as arrays,
 * layer='__proto__' resolved to Object.prototype and crashed
 * on pool.arr, and a huge layer sparsified the array. */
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
  if(!b||typeof b!=='object'){pool.arr[i]=b;continue;} /* deep-local-101 */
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
 if(!(tau>0)||!Number.isFinite(tau)||!Array.isArray(points))return points; /* deep-local-101: tau Infinity advanced bodies to NaN */
 let pool=_advancePools.get(layer);
 if(!pool){pool=_makeAdvancePool();_advancePools.set(layer,pool);}
 return _advancePoolInto(pool,points,tau,false);
}
function advanceTarget(target,tau,layer=0){
 if(!(tau>0)||!Number.isFinite(tau)||!target||!target.v||!target.p)return target; /* deep-local-101 */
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
/* Circular-orbit velocity at radius vector rVec around a body of mu,
   prograde with refVel (the target's velocity relative to that body):
   refVel projected onto the plane perpendicular to rVec, scaled to the
   circular speed sqrt(mu/|rVec|). Used for the flight console's
   parking-orbit departure: a ship leaving Earth orbit starts with this
   velocity instead of at rest, so the 1 g autopilot only has to close
   the gap and match velocities instead of building 7.66 km/s from a
   dead stop while gravity pulls it down. If refVel is almost radial
   (no orbital sense to follow) any perpendicular direction is used. */
function orbitVelocity(mu,rVec,refVel){
 if(!(mu>0)||!Number.isFinite(mu)||!rVec||!refVel||!(norm(rVec)>0)||!Number.isFinite(norm(refVel)))return [0,0,0]; /* deep-local-101: NaN velocity vector */
 const r=norm(rVec),vCirc=Math.sqrt(mu/r),tang=sub(refVel,mul(rVec,dot(refVel,rVec)/(r*r))),tn=norm(tang);
 if(tn>=1)return mul(tang,vCirc/tn);
 var alt=sub([0,0,1],mul(rVec,rVec[2]/(r*r)));if(norm(alt)<.5)alt=sub([1,0,0],mul(rVec,rVec[0]/(r*r)));
 return mul(unit(alt),vCirc);
}
// Unpowered free flight uses velocity Verlet. In free fall the accelerometer reads zero even as gravity changes trajectory.
const _coastA=[0,0,0],_coastA1=[0,0,0];
function coast(s,dt,points,_depth=0){
 /* deep-local-97: dt=Infinity hung forever (n=Infinity substeps
  * of h=NaN); dt=1e12 near Earth asked for ~6e11 substeps.
  * Non-finite/negative dt is a no-op. A finite dt beyond the
  * substep budget advances only the budgeted span (state.elapsed
  * reports exactly what was flown) instead of freezing the tab:
  * capping n alone would leave h>_cap and every child would
  * split again — exponential. Legit calls are ds<=60 s
  * (app slicer), far below the budget. Depth is also bounded
  * so a shrinking cap can never recurse without limit. */
 if(!Number.isFinite(dt)||dt<0||!s||!Array.isArray(points))return s;
 let _cap=stepCapS(s,points); /* deep-local-75 _depth layers the advance pool */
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
  a1=fieldInto(s.p,advanced,_coastA1); /* deep-local-75 pooled advanced */
 s.v=[s.v[0]+(a[0]+a1[0])*(.5*dt),s.v[1]+(a[1]+a1[1])*(.5*dt),
  s.v[2]+(a[2]+a1[2])*(.5*dt)];
 s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));
 {const dx=s.p[0]-old[0],dy=s.p[1]-old[1],dz=s.p[2]-old[2];
  s.distance+=Math.sqrt(dx*dx+dy*dy+dz*dz);}
 s.load=0;s.arrived=false;return s;}

/* Finite-propulsion Moon guidance (launch-linked Dragon).
 * The generic pursuit autopilot steers at the target and cancels
 * differential gravity; at Draco thrust (1,600 N on ~29.5 t =
 * 0.054 m/s^2) that spends the burn fighting gravity instead of
 * raising the orbit, and the ship falls into Earth (film-render
 * finding 2026-12-12: impact 4,080 s after handoff, 17,781 kg
 * still aboard). Real low-thrust departure burns PROGRADE near
 * perigee (Oberth), coast to apoapsis, repeat — a continuous
 * tangential spiral would need ~7.7 km/s to escape, perigee
 * burns need the panel's ~3.14 km/s.
 * The departure takes weeks and the Moon moves ~13 deg/day, so
 * phasing is closed-loop, never a fixed offset: (1) perigee
 * burns (gated to Moon-plane node crossings while the ellipse
 * forms, so the apsidal line lies in the Moon plane) raise
 * apoapsis to a ~140,000 km phasing ellipse; (2) in that
 * ellipse guidance aligns the orbit plane with the Moon's
 * (normal-thrust burns at node crossings near apoapsis, where
 * speed is ~0.27 km/s) and actively adjusts the phasing
 * period with a predictive perigee burn so the next orbit's
 * final burn meets the moving Moon — passive waiting sampled
 * Moon phase in ~32-degree steps and took months in the
 * owner's 2026-12-15 flight; (3) then the final perigee burn
 * raises apoapsis to the Moon;
 * (4) transfer correction burns fix residual timing error;
 * (5) perilune raise + retrograde capture into lunar orbit.
 * Periapsis guard throughout: burns after perigee passage when
 * perigee has decayed, prograde guard on a perturbed return.
 * Returns a thrust direction (scaled by the caller's cap), a
 * zero vector to coast, or null to keep the generic autopilot. */
const _stepRel=[0,0,0],_stepG=[0,0,0],_stepGT=[0,0,0],_stepCmd=[0,0,0],
 _stepThrust=[0,0,0],_stepTmp=[0,0,0],_stepAcc=[0,0,0],_stepAcc1=[0,0,0];
function step(s,dt,target,points,limit,cruise,_depth=0){ /* deep-local-75 _depth layers advance pools */
 if(!Number.isFinite(dt)||dt<0||!s||!target||!target.p||!target.v||!Array.isArray(points))return s; /* deep-local-97: see coast */
 /* deep-local-101: dt=0 with propulsion divided by dt three
  * times (cap, massFlow, actualThrust) and NaN'd p/v/fuel in
  * one call — a paused warp frame destroyed the ship. Zero
  * dt is a no-op. An invalid limit/cruise is no autopilot
  * thrust (coast), never a NaN command. */
 if(dt===0)return s;
 if(!(limit>0)||!Number.isFinite(limit))return coast(s,dt,points);
 if(!(cruise>=0)||!Number.isFinite(cruise))cruise=0;
 /* Return guidance is prediction-driven; at coarse caller steps
  * (60 s coast) the flown trajectory diverged ~1.4 degrees of
  * entry flight-path angle from prediction and skipped out.
  * Substep return phases to <=5 s so flown matches predicted
  * at any warp. Physics fidelity, not a guidance fudge. */
 let _cap=Math.min(stepCapS(s,points),_hooks.stepCapExtra?_hooks.stepCapExtra(s):Infinity);
 if(!(_cap>0))_cap=Infinity; /* deep-local-97: a 0/NaN hook cap split forever */
 if(_depth===0&&dt>50000*_cap)dt=50000*_cap; /* deep-local-97 budget, see coast */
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
 // Bounded autopilot thrust. It cancels only the DIFFERENTIAL gravity
 // (ship minus target): the target falls on the same field, so the
 // autopilot only corrects the relative motion and the ship keeps its
 // orbit. Cancelling the full gravity made an orbiting ship spend its
 // 1 g budget hovering instead of matching velocities, and the ship
 // stalled ~1 km from the ISS instead of arriving. Far from the target
 // (Moon, planets) gT is small, so this behaves like the old full
 // cancellation there.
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
 // Launch-linked spacecraft have an explicit finite propulsion budget.
 // Legacy free-flight laboratory states deliberately remain unchanged.
 const prop=s.propulsion;let cap=limit;
 /* deep-local-101: invalid propulsion (isp 0/NaN, negative
  * fuel/thrust/dry) burned NaN fuel or reported negative
  * mass flow / -2.9 MN actual thrust. It cannot thrust. */
 const propValid=!!prop&&Number.isFinite(prop.dryKg)&&prop.dryKg>0&&
  Number.isFinite(prop.fuelKg)&&prop.fuelKg>=0&&
  Number.isFinite(prop.ispS)&&prop.ispS>0&&
  Number.isFinite(prop.thrustN)&&prop.thrustN>=0;
 if(prop&&!propValid)cap=0;
 /* moon204 upper-stage TLI: while guidance burns the retained
  * S2, the engine is MVac — its thrust/Isp, S2 fuel, and stack
  * mass (Dragon wet + S2 dry + S2 fuel). Dragon fuel and its
  * used-dv ledger are not touched. */
 const _us=propValid&&prop.upperStage?.attached&&prop._tliBurning&&
  Number.isFinite(prop.upperStage.fuelKg)&&prop.upperStage.fuelKg>0&&
  Number.isFinite(prop.upperStage.thrustN)&&prop.upperStage.thrustN>0&&
  Number.isFinite(prop.upperStage.ispS)&&prop.upperStage.ispS>0?
  prop.upperStage:null;
 if(propValid){
  const mass=_us?prop.dryKg+prop.fuelKg+(_us.dryKg||3900)+_us.fuelKg:
   prop.dryKg+prop.fuelKg;
  const ve=(_us?_us.ispS:prop.ispS)*G0;
  // Constant force during a substep gives mdot=F/ve. Integrate
  // the exact rocket-equation impulse with changing mass rather
  // than treating starting mass as constant or granting free thrust.
  const availableThrustN=_us?_us.thrustN:
   Number.isFinite(prop.availableThrustN)?Math.max(0,Math.min(prop.thrustN,prop.availableThrustN)):prop.thrustN; /*153 damaged ports/engine honestly cap trajectory thrust*/
  const maxBurn=Math.min(_us?_us.fuelKg:prop.fuelKg,availableThrustN*dt/ve);
  const maxDv=ve*Math.log1p(maxBurn/(mass-maxBurn));
  cap=Math.max(0,Math.min(cap,maxDv/dt));
  if(_us)cap=maxDv/dt; /* moon204: MVac accel 22-52 m/s2 is the real engine; the 1 g autopilot limit is a Dragon-era cap */
  /* Exact-dv burns shut down mid-substep: guidance only
   * re-checks burned dv at the next call, so a 5 s return
   * substep overshot an 8 m/s correction by 0.8 m/s —
   * material against a ~2 m/s entry corridor, and exactly
   * the partial-final-step the predictor already models.
   * Cap this substep's dv at the burn's remainder. */
  const remain=_hooks.burnRemain?_hooks.burnRemain(prop):Infinity;
  if(Number.isFinite(remain))cap=Math.min(cap,Math.max(0,remain)/dt);
 }
 const thrust=_stepThrust;
 {const cn=norm(cmd),tk=Number.isFinite(cn)&&cn>0?Math.min(1,cap/cn):0; /* deep-local-101: NaN cmd (cruise/target) NaN'd thrust */
  thrust[0]=Number.isFinite(cmd[0])?cmd[0]*tk:0;thrust[1]=Number.isFinite(cmd[1])?cmd[1]*tk:0;thrust[2]=Number.isFinite(cmd[2])?cmd[2]*tk:0;}
 if(propValid){
  const dv=norm(thrust)*dt;
  if(_us){ /* moon204 MVac debit: S2 fuel only, stack mass */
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
   prop.dracoAllocation=null; /* MVac burning, Draco idle */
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
 }else if(prop){prop.actualThrustN=0;prop.massFlowKgS=0;} /* deep-local-101 */
 if(useControlled)controlled(s,dt,points,thrust);else{
  if(_hooks.advanceAux)_hooks.advanceAux(s,dt,points);
  const acc=_stepAcc,old=s.p;
  acc[0]=g[0]+thrust[0];acc[1]=g[1]+thrust[1];acc[2]=g[2]+thrust[2];
  s.p=[s.p[0]+(s.v[0]*dt+acc[0]*(.5*dt*dt)),
   s.p[1]+(s.v[1]*dt+acc[1]*(.5*dt*dt)),
   s.p[2]+(s.v[2]*dt+acc[2]*(.5*dt*dt))];
  const acc1=_stepAcc1;
  fieldInto(s.p,advancePoints(points,dt,3),acc1); /* deep-local-75 layer 3: input may be a step-recursion layer */
  acc1[0]+=thrust[0];acc1[1]+=thrust[1];acc1[2]+=thrust[2];
  s.v=[s.v[0]+(acc[0]+acc1[0])*(.5*dt),
   s.v[1]+(acc[1]+acc1[1])*(.5*dt),
   s.v[2]+(acc[2]+acc1[2])*(.5*dt)]; /* deep-local-40 velocity Verlet, no secular energy growth */
  s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));
  s.load=norm(thrust)/G0;
  const dx=s.p[0]-old[0],dy=s.p[1]-old[1],dz=s.p[2]-old[2];
  s.distance+=Math.sqrt(dx*dx+dy*dy+dz*dz);}
 // Arrival is judged on the true relative state: propagate the target by
 // its velocity over dt. The target is frozen during the substep, so
 // comparing the ship's new position against the frozen target mixed
 // ~|v|*dt of common-mode heliocentric motion into the range — a ship
 // parked ~900 m from the ISS at ~1 m/s relative speed never "arrived"
 // (the check saw ~3 km). Thresholds unchanged: 1500 m, 30 m/s.
 const edx=target.p[0]+target.v[0]*dt-s.p[0],
  edy=target.p[1]+target.v[1]*dt-s.p[1],
  edz=target.p[2]+target.v[2]*dt-s.p[2];
 s.arrived=Math.sqrt(edx*edx+edy*edy+edz*edz)<Math.max(1500,limit*dt*dt*2)&&norm(rel)<Math.max(30,limit*dt*2);return s;
}
function entry(id,s,dt,beta=350){
 /* deep-local-97: dt=Infinity/NaN wrote NaN into s.v/s.h/elapsed.
  * deep-local-101: NaN h/v/angle did the same through metrics. */
 if(!Number.isFinite(dt)||dt<0||!s)return s;
 if(!Number.isFinite(s.h))s.h=0;if(!Number.isFinite(s.v)||s.v<0)s.v=0;
 if(!Number.isFinite(s.elapsed))s.elapsed=0;
 const a=atmosphere(id,s.h,s.v,beta),g=a.g||0;const vertical=Math.max(.1,Math.min(1,Number.isFinite(s.angle)&&s.angle!==0?s.angle:.17));s.v=Math.max(0,s.v+(g*vertical-a.drag)*dt);s.h=Math.max(0,s.h-s.v*vertical*dt);s.elapsed+=dt;s.metrics=a;return s;}
const _api={marsWeather,G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,fieldInto,start,step,coast,controlled,atmosphericFlow,atmosphericFlowInto,J2,j2Accel,j2AccelInto,phaseErrorStepCapS,stepCapS,entry,orbitVelocity,advancePoints,advanceTarget,
 _registerGuidance(factory){const g=factory({G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,fieldInto,atmosphericFlowInto,_makeFlowScratch,J2,j2AccelInto,phaseErrorStepCapS,stepCapS,advancePoints,advanceTarget,start,controlled,orbitVelocity,_ZERO_THRUST});
  Object.assign(_hooks,g.hooks);Object.assign(_api,g.exports);return _api;}};
root.UniversePhysics=_api;
/* Node tests import core alone: load sibling guidance synchronously
 * so the full API is present. Browsers have no require; shell.html
 * loads universe-guidance.js after core in Simulation only. */
if(typeof require==='function'&&typeof module!=='undefined'&&module.exports!==undefined){try{require('./universe-guidance.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}
})(typeof window==='undefined'?globalThis:window);
