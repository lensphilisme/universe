/* deep-local-161 — entry/aero effect family (Simulation only).
 * Every effect is a pure function of spine/ComponentState conditions:
 * Sutton-Graves flux, density, velocity, Mach, q, AoA, shield/component
 * damage, canopy reefing/collapse, impact speed/mass. No phase, Return
 * command or premade timeline is an input: a failed orbit that falls
 * back and a commanded Return at the same conditions produce identical
 * plasma/wake/ablation/blackout. Glow dies as flux dies.
 * Attribution: volumetric emission/absorption, per-instance effect
 * parameters, instancing and claim labelling adapt ideas/shader
 * techniques from Visualize (MIT licence). No Visualize code imported;
 * GLSL/physics are Universe's own. Calibrations labelled estimated. */
(function(root){
'use strict';
const fin=(x,d=null)=>Number.isFinite(x)?x:d;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,fin(x,lo)));
const clamp01=x=>clamp(x,0,1);
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
/* Sutton-Graves stagnation flux q=k*sqrt(rho/Rn)*v^3 (NASA k Earth
 * 1.7415e-4, Mars 1.9027e-4; Rn capsule 1.85 m as components pin). */
function suttonGravesFluxWm2(rho,v,noseRadiusM,body){
 const k=body==='mars'?1.9027e-4:1.7415e-4;
 return k*Math.sqrt(Math.max(0,fin(rho,0))/Math.max(.05,fin(noseRadiusM,1.85)))*
  Math.pow(Math.abs(fin(v,0)),3);
}
/* Allocation-free shock glow for solver hot loops (same law as
 * entryState: log-flux x speed gate x exposure + component glow). */
function shockGlowFor(flux,speed,exposure,componentGlow){
 const fg=clamp01((Math.log10(Math.max(1,fin(flux,0)))-4)/2.3);
 return clamp01(fg*clamp01((Math.abs(fin(speed,0))-900)/3600)*
  (0.35+0.65*clamp01(fin(exposure,1)))+clamp01(fin(componentGlow,0))*fg*.35);
}
/* entry224: no rendered-glow slew. Plasma/enthalpy are the
 * Sutton-Graves condition target directly (return-visual set());
 * gradual because flux is gradual, and the entry223 per-painted-frame
 * solver sampling bound stops a stuck frame skipping the rise.
 * The old wall-clock glowSlew (tau .45/.9 s, dt clamped .1 s) was an
 * artificial timeline: at warp the fire lagged the physics, and a
 * long frame made it slower still. Removed, not retuned. */
/* Shield-forward blend for the pre-entry reorientation: 0 = nose
 * prograde (orbital attitude), 1 = nose anti-velocity / heat shield
 * facing the flow. A failed orbit (owner peri 60 km, apo 2,096 km,
 * SECO false) has no returnVehicle until armEntry at 130 km, so the
 * old pose stayed nose-forward until that instant and then flipped
 * 180 degrees in one frame with the fire on the shield side the
 * owner had been watching as the back. Blend by altitude on a
 * genuinely descending, hypersonic trajectory: complete by 200 km,
 * above the 130 km interface and above visible glow (~115 km), so
 * the shield is already forward before any fire. Circular parking
 * (radial speed ~0) never blends. */
function shieldForwardBlend(altitudeM,radialSpeedMps,speedMps){
 const alt=fin(altitudeM),vr=fin(radialSpeedMps,0),v=Math.abs(fin(speedMps,0));
 if(alt==null||v<2500)return 0;
 /* entry223 (owner 219, T+07:50 81.2 km apo 92 km): the old
  * alt<=160 km shortcut returned 1 even while still ascending to a
  * 92 km apoapsis, so the first destination pose after handoff was
  * already shield-forward against the launch scene's nose-prograde
  * stack — a 180-degree teleport, not a slew. Descent commitment
  * gates every altitude; below 160 km the blend then completes on
  * radial-speed growth (apoapsis vr~0 -> entry vr), which on a
  * low-apoapsis decay takes tens of sim-seconds before glow, and
  * the pose slew rate-limits whatever remains. */
 if(alt<=160000){
  if(vr>-60)return 0; /* still ascending/coasting to apoapsis */
  /* Descending inside the interface band: complete by 100 km,
   * above peak glow; the pose slew + presentation cap make the
   * pitch-over painted and gradual even when apoapsis itself was
   * below 100 km (owner apo 92 km). */
  return Math.max(smooth((160000-alt)/60000),smooth((-vr-60)/240));
 }
 if(vr>-150)return 0; /* not committed to entry */
 return smooth((450000-alt)/250000)*smooth((-vr-150)/350);
}
/* entry223 realistic transition rates (owner: not artificially
 * slow — duration from physics). Attitude: Draco RCS torque over
 * capsule pitch inertia. Crew Dragon ~9,500 kg, r=1.85 m, h~3.7 m
 * => I=m(3r^2+h^2)/12 ~19,000 kg m2. Draco 400 N at ~1.85 m lever,
 * a pitch couple of ~4 thrusters => ~3,000 N m, alpha ~0.16 rad/s2.
 * Control rate limit 0.15 rad/s (~8.6 deg/s, RCS-class): a 180 deg
 * shield-forward pitch-over takes ~25 sim-seconds, integrated in
 * SIM time — at warp it is proportionally faster on the wall clock,
 * never slowed. Separation drift is the solver bodies' own relative
 * velocity (trunk seed 0.5 m/s, stage-2 ~1.2 m/s); plasma is the
 * Sutton-Graves condition target directly, gradual because flux is. */
const ATTITUDE={inertiaKgM2:19000,torqueNm:3000,maxRateRadS:.15};
function attitudeStep(angleRad,angVelRadS,dtSimS){
 const ang=Math.max(0,fin(angleRad,0)),dt=Math.max(0,fin(dtSimS,0));
 let w=clamp(fin(angVelRadS,0),0,ATTITUDE.maxRateRadS);
 if(ang<=1e-9||dt<=0)return{stepRad:0,angVelRadS:ang<=1e-9?0:w};
 const alpha=ATTITUDE.torqueNm/ATTITUDE.inertiaKgM2;
 /* Brake so arrival rate -> 0 at target: w_allow=sqrt(2 alpha ang). */
 const wAllow=Math.min(ATTITUDE.maxRateRadS,Math.sqrt(2*alpha*ang));
 w=w<wAllow?Math.min(wAllow,w+alpha*dt):Math.max(wAllow,w-alpha*dt);
 const step=Math.min(ang,w*dt);
 return{stepRad:step,angVelRadS:step>=ang?0:w};
}
/* Trunk tip-off rate from the separation mechanism, not a fixed
 * visual tumble: pusher springs give the trunk dv~0.5 m/s (solver
 * seed) at an eccentricity e~0.25 m about its centre; angular
 * impulse m*dv*e over trunk pitch inertia I=m(3r^2+h^2)/12
 * (r=1.85 m, h~2.5 m) => omega=dv*e*12/(3r^2+h^2) ~0.09 rad/s,
 * integrated in SIM time by the renderer (angle=omega*ageS). */
const TRUNK_TIPOFF={dvMps:.5,eccentricityM:.25,radiusM:1.85,heightM:2.5};
function trunkTipOffRadS(){
 const t=TRUNK_TIPOFF;
 return t.dvMps*t.eccentricityM*12/(3*t.radiusM*t.radiusM+t.heightM*t.heightM);
}
/* Per-painted-frame SIM sampling bound during a young separation /
 * entry transition: not a rate cap and not slower physics — the
 * transition duration in sim time is unchanged. It only stops one
 * stuck/context-restore frame from advancing the solver tens of
 * sim-seconds past an event no frame painted (owner 219 unseen
 * separation). At normal frame rates the existing warp caps bind
 * first; this binds only when frames starve. */
function transitionFrameBudgetS(input){
 const i=input||{};
 /*root265 age-scaled separation sampling: flat 2 sim-s/frame for
  * 60 sim-s read as frozen/stuck at low fps + high warp, then time
  * jumped when the cap lifted. Disconnect itself is painted by the
  * event break; first 3 sim-s stay tight (gap <=~1 m/frame at real
  * 0.9 m/s drift), then the bound ramps smoothly with age so drift
  * accelerates visibly, never stall-then-jump. Gap increment stays
  * <=~9 m/painted frame at every age. */
 const youngCap=a=>!Number.isFinite(a)||a<0||a>=60?null:a<3?1:a<10?2:a<30?5:10;
 const _yc=[youngCap(i.stage2AgeS),youngCap(i.trunkAgeS)].filter(v=>v!==null);
 if(_yc.length)return Math.min(..._yc);
 if(Number.isFinite(i.attitudeErrorRad)&&i.attitudeErrorRad>0.02)
  return i.attitudeErrorRad>0.5?5:2; /*root261 painted slew; root265 large-error slew not frozen*/
 /* root243-entry: bind in the approach band, not only below the
  * 130 km jettison/entry interface. Binding only below it let one
  * starved/skip frame starting above 130 km straddle the trunk
  * jettison event: the separated body was seeded mid-frame and
  * integrated for the rest of that unpainted advance, so at the
  * first painted frame the trunk was already 1,656 m away
  * (e2 flight, T+00:30:57, 129.7 km) — separation never seen,
  * capsule alone in frame. Capping the last 30 km of approach
  * (160 km down, ~250 sim-s) to 2 sim-s per painted frame makes
  * the crossing itself painted: trunk starts adjacent and drifts
  * at its real 0.5 m/s seed. Normal warp frames request far less
  * than 2 sim-s, so this binds only starved/skip advances. */
 if(i.entryCommitted&&Number.isFinite(i.altitudeM)&&i.altitudeM<145000&&i.altitudeM>=125000)return 2; /*root260 approach band only; below, young-trunk + atmosphere caps govern, descent warp honoured to splash*/
 return null;
}
function soundMps(altM){const h=clamp(fin(altM,0),0,32000);
 const t=h<11000?288.15-.0065*h:h<20000?216.65:216.65+.001*(h-20000);
 return Math.sqrt(1.4*287.05*Math.max(180,t));}
/* Entry plasma/shock/wake/ablation/blackout per assembly. Flux
 * recomputed from rho/v when known, else supplied solver flux. */
function entryState(input){
 const i=input||{},rho=fin(i.densityKgM3),v=Math.abs(fin(i.speedMps,0));
 const flux=rho!=null&&v>0?suttonGravesFluxWm2(rho,v,i.noseRadiusM,i.body)
  :Math.max(0,fin(i.heatWm2,0));
 const mach=fin(i.mach,v/Math.max(1,soundMps(i.altitudeM)));
 const q=Math.max(0,fin(i.qPa,rho!=null?.5*rho*v*v:0));
 const aoa=clamp(fin(i.aoaDeg,12),0,180);
 /* Windward exposure: shield-first capsule full, broadside/tumbling
  * stage high, axial ascent low — same orientation law as components. */
 const orient=i.orientation||'shield';
 const exposure=orient==='shield'?1:orient==='broadside'?.92:
  orient==='tumbling'?.78:orient==='nose'?.85:.16+.5*Math.pow(Math.sin(aoa*Math.PI/180),2);
 const shieldDmg=clamp01(fin(i.shieldDamage,
  i.shieldRemaining!=null?1-clamp01(i.shieldRemaining):fin(i.componentDamage,0)));
 /* Shock glow: log-flux (visible ~10 kW/m2, saturated ~2 MW/m2) gated
  * by speed (no plasma subsonic however hot the skin) and exposure.
  * Component glow (skin temperature state) can only add, never invent
  * glow at zero flux: both terms die with flux. */
 const shockGlow=shockGlowFor(flux,v,exposure,i.componentGlow);
 const enthalpy=clamp01((v-7000)/4500); /* ionisation whitening */
 /* Wake: trailing ionised gas, length grows with flux/speed, dies
  * with flux; damaged/failed assemblies shed a longer turbulent wake. */
 const wakeStrength=clamp01(shockGlow*(0.55+0.45*clamp01(flux/8e5)));
 /* laneA241: luminous wake length trimmed (was 6+26*log term,
  * ~25 m at 0.8 MW/m2, swallowing chase framing as a solid
  * slab); ~20 m at peak intact flux, damaged/failed still longer. */
 const wakeLengthM=wakeStrength*(5+21*clamp01(Math.log10(Math.max(1,flux))/6.3))*
  (1+0.7*shieldDmg+(i.failed?.5:0));
 /* Ablation: PICA pyrolysis above ~90 kW/m2 (153/returnThermal pin);
  * rate = excess flux x shield area / effective heat of ablation.
  * A consumed/damaged shield ablates structure faster per unit flux. */
 const area=Math.PI*Math.pow(clamp(fin(i.noseRadiusM,1.85),.3,3),2);
 const ablationRateKgS=Math.max(0,flux-90000)*area/2.5e7*(1+2.2*shieldDmg)*exposure;
 const particleRate=ablationRateKgS>0?clamp(ablationRateKgS*900,0,4000):0;
 /* Blackout estimate: plasma sheath electron density proxy from flux
  * and velocity; RF attenuation labelled estimated, never a measured
  * link budget. Blackout only in the hypersonic high-flux window. */
 const plasmaDensity=clamp01(Math.pow(flux/1.2e6,.6)*clamp01((v-4500)/3500));
 const attenuationDb=plasmaDensity>0?Math.round(48*plasmaDensity*plasmaDensity*10)/10:0;
 return {heatWm2:flux,densityKgM3:rho,speedMps:v,mach,qPa:q,aoaDeg:aoa,
  orientation:orient,exposure,shieldDamage:shieldDmg,
  shockGlow,wakeStrength,wakeLengthM,enthalpy,ablationRateKgS,
  particleRate,visible:shockGlow>.01,
  blackout:{plasmaDensity,attenuationDb,active:attenuationDb>=12,
   kind:'estimated',label:'estimated plasma attenuation, not a link budget'},
  claimKind:'estimated'};
}
/* Per-assembly entry states from component summaries (spine input
 * shape). Stage-2/trunk/core breakup heating is visible here even when
 * the assembly has failed: failure raises wake/ablation, it never
 * switches the atmosphere off. env is the shared flight environment;
 * a summary's own stepped environment wins when present. */
function assemblyEntryStates(summaries,env){
 const out={};if(!summaries||typeof summaries!=='object')return out;
 for(const[key,sum]of Object.entries(summaries)){
  if(key==='center'&&summaries.centre)continue;
  if(!sum||!Array.isArray(sum.components))continue;
  const e=sum.environment||env||{};
  const shield=sum.components.find(c=>c.id==='heat-shield');
  const worst=sum.components.reduce((a,c)=>Math.max(a,fin(c.damage,0)),0);
  out[key]={assemblyId:key,kind:sum.kind||key,failed:!!sum.failed,
   ...entryState({densityKgM3:e.densityKgM3,speedMps:e.speedMps,
    mach:e.mach,qPa:e.qPa,heatWm2:e.heatWm2,aoaDeg:e.aoaDeg,
    orientation:e.orientation,altitudeM:e.altitudeM,
    noseRadiusM:sum.kind==='capsule'?1.85:1.83,
    shieldDamage:shield?shield.damage:worst,
    componentGlow:sum.glow,componentDamage:worst,failed:!!sum.failed})};
 }
 return out;
}
/* Transonic vapour cone: condensation only when the Prandtl-Glauert
 * pressure drop over the body cools humid air to its dew point.
 * Unknown humidity = no cone, labelled unknown (never invented). */
function vapourConeState(input){
 const i=input||{},mach=fin(i.mach),hum=fin(i.humidity01);
 if(mach==null)return{active:false,strength:0,kind:'unknown',
  label:'Mach unknown — vapour cone not shown'};
 if(hum==null)return{active:false,strength:0,mach,kind:'unknown',
  label:'humidity unknown — vapour cone not shown'};
 const tempK=fin(i.ambientTemperatureK,288.15);
 /* Dew-point depression (Magnus): dry air needs a huge drop. */
 const rh=clamp(hum,.01,1),a=17.625,b=243.04,tC=tempK-273.15;
 const gamma=Math.log(rh)+a*tC/(b+tC),dewC=b*gamma/(a-gamma);
 const depressionK=Math.max(0,tC-dewC);
 /* Local Mach/pressure-drop peak near Mach 1, gone by 1.25 and below
  * .78; expansion cooling proxy from q and the transonic Cp peak. */
 const window=smooth((mach-.78)/.17)*(1-smooth((mach-1.08)/.17));
 const q=Math.max(0,fin(i.qPa,0));
 const coolingK=window*clamp(q/9000,0,1.6)*14*(0.6+0.4*clamp01(fin(i.aoaDeg,0)/12));
 const margin=coolingK-depressionK;
 const strength=margin>0?clamp01(margin/6)*window:0;
 return{active:strength>.02,strength,mach,humidity01:rh,
  dewPointDepressionK:depressionK,expansionCoolingK:coolingK,
  kind:'estimated',label:'condensation from humidity + pressure drop'};
}
/* Grid-fin / fin tip vortices: circulation from AoA (or fin deflection)
 * and dynamic pressure; stowed/destroyed fins shed nothing. */
function vortexState(input){
 const i=input||{},q=Math.max(0,fin(i.qPa,0)),mach=fin(i.mach,0);
 const aoa=Math.abs(fin(i.aoaDeg,0)),defl=Math.abs(fin(i.deflectionDeg,0));
 const deployed=i.deployed!==false&&!i.destroyed&&!i.detached;
 const lift=clamp01((aoa+defl)/18);
 const strength=deployed?clamp01(lift*clamp01(q/26000)*
  (mach>1.4?Math.max(.25,1.4/mach):1)*(1-clamp01(fin(i.damage,0)))):0;
 return{active:strength>.02,strength,qPa:q,aoaDeg:aoa,
  circulationM2S:strength*38,lengthM:strength*(10+30*clamp01(q/40000)),
  kind:'estimated'};
}
/* Parachute inflation from reefing + dynamic pressure, collapse/slack/
 * float from contact state. Actual CdA fraction (solver drag truth)
 * wins over the reef clock when supplied; q drives breathing and
 * low-q partial deflation, never contradicts the drag area. */
/* entry226: per-canopy diameters from solver CdA (see canopyState). */
const CANOPY_DIAMETER_M={main:27.8,drogue:6.3};
function canopyState(input){
 const i=input||{},phase=i.phase||'capsule';
 const reefS=phase==='main'?12:phase==='drogue'?5:0;
 const reef=reefS?smooth(fin(i.phaseTimeS,0)/reefS):0;
 const q=Math.max(0,fin(i.qPa,0));
 const collapse=clamp01(fin(i.canopyCollapse,
  i.contact?1-Math.exp(-Math.max(0,fin(i.contactAgeS,0)-1)/2.5):0));
 const destroyed=!!i.destroyed;
 let inflation=fin(i.cdAFraction)!=null?clamp01(i.cdAFraction):reef;
 if(phase!=='drogue'&&phase!=='main')inflation=0;
 if(destroyed)inflation=0;
 /* Sustaining q: mains stay open at terminal q~30 Pa, drogues ~1.5 kPa;
  * well below that (or in vacuum) the canopy breathes/deflates. */
 const qSustain=phase==='main'?12:phase==='drogue'?600:1e9;
 const pressureFactor=inflation>0?(i.contact?1:q>=qSustain?1:clamp(.35+.65*q/qSustain,0,1)):0; /*197a contact: collapse law owns deflation, q=0 must not snap canopy to 35%*/
 /* entry224 breathing frequency from flow, not a fixed 2.1 rad/s
  * clock: Strouhal shedding f=St*v/D (St~0.2), omega capped
  * 4 rad/s (visual cap: uncapped drogue at 55 m/s is ~11 rad/s).
  * entry226 fault 9: D from the solver CdA the drag truth uses,
  * not 17/20 m (drogue larger than main): main CdA 3400/4=850 m2
  * at Cd 1.4 => A=607 m2, D=sqrt(4A/pi)=27.8 m; drogue CdA
  * 62/2=31 m2 at Cd ~1.0 => D=6.3 m. Speed from caller, else q
  * at sea-level density as a labelled proxy. No flow => none. */
 const flowMps=fin(i.speedMps)!=null?Math.abs(i.speedMps):Math.sqrt(2*q/1.225);
 const canopyDiameterM=CANOPY_DIAMETER_M[phase]||CANOPY_DIAMETER_M.main;
 const breathOmega=Math.min(4,2*Math.PI*.2*flowMps/canopyDiameterM);
 const breathing=inflation>0&&collapse<1&&flowMps>0?
  clamp01(1-q/(q+qSustain*3))*.12*Math.sin(fin(i.elapsedS,0)*breathOmega):0;
 const scale=clamp01(inflation*pressureFactor*(1-collapse)+breathing*(1-collapse));
 return{phase,inflation,reefFraction:reef,qPa:q,pressureFactor,
  breathing,breathOmegaRadS:breathOmega,canopyDiameterM,canopyScale:scale,collapse,lineSlack:collapse,
  floating:!!i.floating&&collapse>0,contact:!!i.contact,
  destroyed,kind:'simulated'};
}
/* Splash spray from impact velocity + mass (kinetic energy flux into
 * water); decays as contact age dissipates the crown. */
function splashState(input){
 const i=input||{},v=Math.abs(fin(i.impactSpeedMps,fin(i.speedMps,0)));
 const mass=Math.max(0,fin(i.massKg,9500)),age=Math.max(0,fin(i.contactAgeS,0));
 const water=i.water!==false;
 const energyJ=.5*mass*v*v;
 const decay=Math.exp(-age/2.8);
 const sprayHeightM=water?clamp(v*.85*Math.pow(mass/9500,.18),0,60)*decay:0;
 const radiusM=water?clamp(3+v*.5*Math.pow(mass/9500,.12),3,40):0;
 return{active:water&&v>0,water,impactSpeedMps:v,massKg:mass,energyJ,
  sprayHeightM,sprayRate:water?clamp(v*mass/900,0,3000)*decay:0,
  radiusM,crownStrength:water?clamp01(v/16)*decay:0,kind:'estimated'};
}
/* Ground impact dust/debris cue from impact energy; soil is unknown
 * unless supplied, labelled as such. */
function groundImpactState(input){
 const i=input||{},v=Math.abs(fin(i.impactSpeedMps,fin(i.speedMps,0)));
 const mass=Math.max(0,fin(i.massKg,9500)),age=Math.max(0,fin(i.contactAgeS,0));
 const energyJ=.5*mass*v*v,decay=Math.exp(-age/4.5);
 return{active:v>2,impactSpeedMps:v,massKg:mass,energyJ,
  dustRate:clamp(Math.sqrt(energyJ)/420,0,3000)*decay,
  dustRadiusM:clamp(2+Math.sqrt(energyJ)/9000,2,80),
  debrisCue:clamp01(energyJ/4e7)*decay,
  soilKind:i.soil?'observed':'unknown',kind:'estimated'};
}
/* Distance/angular LOD only (160 contract): instance/particle detail
 * scales with projected size; physics strengths never change. */
function lodForAngularSize(projectedPx){
 const px=fin(projectedPx);
 if(px==null||px<=0||px>=400)return{detail:'full',particleScale:1,instances:true};
 if(px<=60)return{detail:'far',particleScale:.25,instances:false};
 const t=(Math.log(px)-Math.log(60))/(Math.log(400)-Math.log(60));
 return{detail:'mid',particleScale:.25+.75*clamp01(t),instances:px>=80};
}
function budgetReport(){
 return{programs:1,family:'entry-aero-family-shared',
  capacities:{aeroInstances:48,ablationPoints:4096},
  geometry:'one unit cone, instanced; attributes aAero (strength,kind,turbulence,seed)',
  precompile:'pad-settle warmup (model precompileObjects + createEffectWarmup)',
  firstUseAfterPadSettle:'unproven until device programAudit',
  fpsClaim:null};
}
/* ---- Shared shader family (one program, instanced) ----
 * kind: 0 plasma wake, 1 ablation, 2 vapour, 3 vortex, 4 spray, 5 dust.
 * Colour/alpha from kind + strength only; clock advects turbulence,
 * it never creates an effect the physics did not switch on. */
const VERT=['varying vec3 vPos;varying vec4 vAero;varying float vEdge;',
'uniform float clock;attribute vec4 aAero;',
'void main(){vec3 dir=normalize(mat3(modelViewMatrix)*instanceMatrix[2].xyz);',
' vec3 view=normalize(-(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz);',
' vec3 radial=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(position.xy,0.));',
' vEdge=dot(radial,normalize(cross(dir,view)+vec3(.000001)));',
' vPos=position;vAero=aAero;float z=clamp(position.z,0.,1.);',
' float a=atan(position.y,position.x);',
' float flutter=sin(a*6.+z*17.-clock*(9.+aAero.z*17.)+aAero.w*19.)*.14',
'  +sin(a*11.-z*29.+clock*23.)*.07;',
' vec3 d=position;d.xy*=1.+z*(.45+aAero.z*flutter);',
' gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(d,1.);}'].join('\n');
const FRAG=['varying vec3 vPos;varying vec4 vAero;varying float vEdge;',
'uniform float clock;',
'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}',
'void main(){float z=clamp(vPos.z,0.,1.);float q=abs(vEdge);',
' float kind=vAero.y,strength=vAero.x;',
' float arc=atan(vPos.y,vPos.x),t=clock*(7.+vAero.z*11.);',
' float n=noise(vec2(arc*3.+vAero.w*23.,z*9.-t))*.62',
'  +noise(vec2(arc*8.+vAero.w*41.,z*24.-t*1.7))*.38;',
' vec3 tint=kind<.5?mix(vec3(1.,.24,.03),vec3(1.,.72,.22),pow(1.-z,2.))',
'  :kind<1.5?vec3(1.,.55,.16):kind<2.5?vec3(.94,.96,.98)',
'  :kind<3.5?vec3(.88,.92,.96):kind<4.5?vec3(.82,.90,.95):vec3(.62,.52,.40);',
' float sigma=mix(.85,.5,clamp(kind/5.,0.,1.))-.18*z+(n-.5)*.4;',
' float glow=exp(-q*q/max(.05,sigma*sigma));',
' float tail=pow(1.-z,kind<1.5?1.5:kind>3.5&&kind<4.5?1.35:2.1);', /* visual229c spray column decays slower */
' float a=tail*(.35+.85*n)*glow*sqrt(max(strength,0.))',
'  *(1.-smoothstep(.8,1.,q));',
' gl_FragColor=vec4(tint,a*(kind<1.5?.5:kind>3.5?.48:.30));}'].join('\n'); /* visual229c entry225 fault7: spray/dust .22 was invisible vs day ocean; vapour/vortex .30, plasma unchanged */
function createInstancedRig(T,capacity,name){
 if(!T||!T.InstancedMesh||!T.CylinderGeometry||!T.ShaderMaterial)return null;
 const cap=Math.max(1,Math.min(64,Math.floor(fin(capacity,48))));
 const g=new T.CylinderGeometry(1,3.4,1,24,12,true);
 g.translate(0,-.5,0).rotateX(-Math.PI/2);
 const clock={value:0};
 const aeroAttr=new(T.InstancedBufferAttribute||T.Float32BufferAttribute)(
  new Float32Array(cap*4),4);
 if(g.setAttribute)g.setAttribute('aAero',aeroAttr);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
  blending:T.AdditiveBlending,uniforms:{clock},
  vertexShader:VERT,fragmentShader:FRAG});
 material.customProgramCacheKey=()=>'entry-aero-family-shared-229c';
 const mesh=new T.InstancedMesh(g,material,cap);
 mesh.name=name||'entry/aero family (instanced)';
 mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=5;mesh.count=0;
 return{mesh,clock,aeroAttr,capacity:cap};
}
const KIND={plasma:0,ablation:1,vapour:2,vortex:3,spray:4,dust:5};
function packInstance(rig,index,state){
 if(!rig||!state||index<0||index>=rig.capacity)return false;
 const a=rig.aeroAttr.array;
 a[index*4]=clamp01(fin(state.strength,0));
 a[index*4+1]=fin(state.kindCode,KIND[state.kind]??0);
 a[index*4+2]=clamp01(fin(state.turbulence,.4));
 a[index*4+3]=fin(state.seed,index*.37);
 return true;
}
function finishRig(rig,count,time){
 if(!rig)return;
 const n=Math.max(0,Math.min(rig.capacity,Math.floor(fin(count,0))));
 rig.mesh.count=n;rig.mesh.visible=n>0;
 if(Number.isFinite(time))rig.clock.value=time%300;
 if(rig.mesh.instanceMatrix)rig.mesh.instanceMatrix.needsUpdate=true;
 rig.aeroAttr.needsUpdate=true;
}
const api={suttonGravesFluxWm2,shockGlowFor,shieldForwardBlend,attitudeStep,transitionFrameBudgetS,ATTITUDE,trunkTipOffRadS,TRUNK_TIPOFF,entryState,assemblyEntryStates,
 vapourConeState,vortexState,canopyState,CANOPY_DIAMETER_M,splashState,groundImpactState,
 lodForAngularSize,budgetReport,KIND,VERT,FRAG,createInstancedRig,
 packInstance,finishRig};
root.UniverseEntryAero=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
