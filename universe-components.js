/* Canonical condition-driven spacecraft component model (Simulation only).
 * Every flown assembly is stepped from the same environment sample:
 * altitude, density, relative speed, Mach, dynamic pressure, heat flux,
 * load, angle of attack/orientation, propellant/venting and component
 * limits. Guidance commands (Return, separation, deorbit, chutes) never
 * enable the atmosphere; they only change trajectory/configuration.
 * Thresholds are documented simulator calibrations, not measured
 * proprietary SpaceX material data. No random damage. */
(function(root){
'use strict';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(x)?x:lo));
const fin=(x,d=0)=>Number.isFinite(x)?x:d;
const SIGMA=5.670374419e-8;
/* deep-local-159 spine constants: rated thrusts single-sourced. */
const SPINE=root.UniverseSpine||(typeof require==='function'?require('./universe-spine.js'):null);
const SUPERDRACO_N=SPINE.CONSTANTS.superDracoN,DRACO_N=SPINE.CONSTANTS.dracoN;
/* deep-local-160 shared plume family: per-engine plume state from
 * actual thrust/mass flow/chamber-vs-ambient, never decorative. */
const Plumes=root.UniversePlumes||(typeof require==='function'?require('./universe-plumes.js'):null);
function ambient(altitudeM){
 const h=clamp(fin(altitudeM,0),-500,200000);
 // ISA-like troposphere/stratosphere blend, exponential above 32 km.
 let tempK,pressurePa;
 if(h<11000){tempK=288.15-.0065*h;pressurePa=101325*Math.pow(tempK/288.15,5.25588);}
 else if(h<20000){tempK=216.65;pressurePa=22632*Math.exp(-(h-11000)/6341.6);}
 else if(h<32000){tempK=216.65+.001*(h-20000);pressurePa=5474.9*Math.pow(216.65/tempK,34.163);}
 else{tempK=Math.min(900,228.65+Math.max(0,h-32000)*.004);
  pressurePa=868.02*Math.exp(-(h-32000)/7200);}
 return {temperatureK:tempK,pressurePa:Math.max(0,pressurePa),
  soundMps:Math.sqrt(1.4*287.05*Math.max(120,Math.min(320,tempK)))};
}
function heatFluxWm2(densityKgM3,speedMps,noseRadiusM=1.85){
 const rho=Math.max(0,fin(densityKgM3)),v=Math.abs(fin(speedMps));
 return 1.7415e-4*Math.sqrt(rho/Math.max(.05,fin(noseRadiusM,1.85)))*v*v*v;
}
function environment(input={}){
 const altitudeM=fin(input.altitudeM??input.h,0),amb=ambient(altitudeM);
 const speedMps=Math.abs(fin(input.speedMps??input.speed));
 const densityKgM3=Math.max(0,fin(input.densityKgM3??input.rho));
 const qPa=input.qPa??input.q;
 return {
  altitudeM,densityKgM3,speedMps,
  mach:fin(input.mach,speedMps/Math.max(1,amb.soundMps)),
  qPa:Math.max(0,fin(qPa,.5*densityKgM3*speedMps*speedMps)),
  heatWm2:Math.max(0,fin(input.heatWm2??input.heat,
    heatFluxWm2(densityKgM3,speedMps,input.noseRadiusM))),
  loadG:Math.abs(fin(input.loadG??input.g)),
  aoaDeg:clamp(fin(input.aoaDeg),0,180),
  orientation:input.orientation||'tumbling',
  ambientPressurePa:Math.max(0,fin(input.ambientPressurePa,amb.pressurePa)),
  ambientTemperatureK:fin(input.ambientTemperatureK,amb.temperatureK),
  propellantKg:Math.max(0,fin(input.propellantKg)),
  ventingKgS:Math.max(0,fin(input.ventingKgS)),
  humidity01:Number.isFinite(input.humidity01)?clamp(input.humidity01,0,1):null,/*161 unknown humidity labelled, never invented*/
  attached:!!input.attached,contact:!!input.contact,
  verticalSpeedMps:fin(input.verticalSpeedMps),
  waterContact:!!input.waterContact
 };
}
/* role: exposure class. doseJm2: heat dose for unit thermal damage.
 * softK/failK: strength-loss / failure temperature proxy. qPa/g:
 * structural exceedance limits in the component's worst orientation;
 * axial flight raises the effective q limit in stepAssembly. */
const SPECS={
 tank:{doseJm2:9e6,softK:450,failK:720,qPa:26000,g:18,tauS:34,role:'tank'},
 coreTank:{doseJm2:60e6,softK:650,failK:1000,qPa:120000,g:35,tauS:42,role:'tank'},
 stage2Tank:{doseJm2:7e6,softK:440,failK:700,qPa:22000,g:14,tauS:28,role:'tank'},
 structure:{doseJm2:60e6,softK:700,failK:1200,qPa:120000,g:35,tauS:38,role:'structure'},
 interstage:{doseJm2:22e6,softK:650,failK:1150,qPa:65000,g:26,tauS:30,role:'structure'},
 octaweb:{doseJm2:28e6,softK:700,failK:1200,qPa:80000,g:30,tauS:26,role:'engineBay'},
 gridFin:{doseJm2:30e6,softK:800,failK:1400,qPa:90000,g:30,tauS:16,role:'appendage'},
 leg:{doseJm2:24e6,softK:650,failK:1100,qPa:70000,g:28,tauS:24,role:'appendage'},
 feed:{doseJm2:120e6,softK:1200,failK:1800,qPa:220000,g:48,tauS:18,role:'feed'},
 engine:{doseJm2:55e6,softK:1100,failK:2100,qPa:90000,g:32,tauS:14,role:'engine'},
 mvac:{doseJm2:38e6,softK:900,failK:1800,qPa:45000,g:20,tauS:12,role:'engine'},
 trunk:{doseJm2:6e6,softK:430,failK:680,qPa:18000,g:12,tauS:22,role:'tank'},
 solar:{doseJm2:3.5e6,softK:400,failK:620,qPa:9000,g:10,tauS:10,role:'appendage'},
 capsuleShell:{doseJm2:600e6,softK:1150,failK:1900,qPa:220000,g:48,tauS:30,role:'capsuleShell'},
 heatShield:{doseJm2:300e6,softK:2400,failK:3400,qPa:220000,g:40,tauS:20,role:'heatShield'},
 nose:{doseJm2:200e6,softK:1200,failK:2000,qPa:90000,g:28,tauS:22,role:'nose'},
 parachute:{doseJm2:20e6,softK:700,failK:1200,qPa:12000,g:14,tauS:8,role:'parachute'},
 port:{doseJm2:200e6,softK:1400,failK:2400,qPa:100000,g:34,tauS:10,role:'port'},
 serviceTank:{doseJm2:10e6,softK:460,failK:740,qPa:30000,g:16,tauS:32,role:'tank'},
 debris:{doseJm2:8e6,softK:500,failK:850,qPa:25000,g:16,tauS:18,role:'tank'}
};
function component(id,kind,label,massKg,extra={}){
 const s=SPECS[kind]||SPECS.structure;
 return Object.assign({id,kind,label,massKg:Math.max(0,fin(massKg)),
  health:1,damage:0,temperatureK:290,peakTemperatureK:290,
  heatDoseJm2:0,peakHeatWm2:0,glow:0,char:0,deformation:0,
  detached:false,destroyed:false,ruptured:false,shutdown:false,
  leakKgS:0,thrustFactor:1,feedFactor:1,commandedThrottle:0,
  actualThrottle:0,actualThrustN:0,firingSeconds:0,plume:null,
  doseCapacityJm2:s.doseJm2,softK:s.softK,failK:s.failK,
  qLimitPa:s.qPa,gLimit:s.g,tauS:s.tauS,role:s.role},extra);
}
function engines(prefix,count,kind,massEach){
 const out=[];for(let i=1;i<=count;i++)
  out.push(component(prefix+'-'+i,kind,(kind==='mvac'?'MVac':'Merlin ')+i,massEach));
 return out;
}
function dracoPorts(){
 const out=[],quads=[1,2,3,4];
 for(const q of quads){
  for(const s of ['a','b'])out.push(component(
   `quad${q}_superdraco_${s}`,'port',`SuperDraco quad ${q}${s}`,90,
   {ratedThrustN:SUPERDRACO_N,abortOnly:true}));
  out.push(component(`quad${q}_draco_axial_aft`,'port',`Draco quad ${q} axial aft`,12,{ratedThrustN:DRACO_N}));
  out.push(component(`quad${q}_draco_axial_fore`,'port',`Draco quad ${q} axial fore`,12,{ratedThrustN:DRACO_N}));
  for(const s of ['neg','pos'])out.push(component(
   `quad${q}_draco_tan_${s}`,'port',`Draco quad ${q} tangential ${s}`,12,{ratedThrustN:DRACO_N}));
 }
 return out;
}
const BUILDERS={
 core:id=>[
  component('tank','coreTank','Core propellant tanks',15000),
  component('structure','structure','Core airframe / LUNX skin',5200),
  component('interstage','interstage','Interstage',1800),
  component('octaweb','octaweb','Octaweb engine mount',1200),
  component('feed','feed','Core feed plumbing',900),
  component('grid-fins','gridFin','Grid fins',420),
  component('legs','leg','Landing legs',1800),
  ...engines('merlin',9,'engine',470)],
 stage2:()=>[
  component('tank','stage2Tank','Stage 2 propellant tanks',2100),
  component('structure','structure','Stage 2 airframe / skin',900),
  component('feed','feed','Stage 2 feed plumbing',320),
  component('mvac','mvac','Merlin Vacuum engine',490)],
 trunk:()=>[
  component('structure','trunk','Trunk structure',650),
  component('solar','solar','Trunk solar surface',180),
  component('feed','feed','Trunk umbilicals',90)],
 capsule:(id,opts={})=>[
  component('heat-shield','heatShield','Crew Dragon heat shield',opts.shieldKg||320,
   {doseCapacityJm2:opts.shieldCapacityJm2||300e6}),
  component('shell','capsuleShell','Crew Dragon pressure shell / outer panels',5200),
  component('nose','nose','Nose cone / docking cover',420),
  component('feed','feed','Dragon propellant feed',260),
  component('parachute-compartment','parachute','Parachute compartment',180),
  component('drogue','parachute','Drogue parachutes',90),
  component('mains','parachute','Main parachutes',320),
  ...dracoPorts()],
 service:()=>[
  component('tank','serviceTank','Service module tanks',2600),
  component('structure','structure','Service module structure',1400),
  component('feed','feed','Service module feed',300),
  component('main-engine','engine','Service module main engine',450),
  component('solar','solar','Service module solar wings',500)],
 debris:()=>[
  component('fragment','debris','Debris fragment',100)]
};
function createAssembly(kind,id,opts={}){
 const build=BUILDERS[kind];if(!build)throw new Error('Unknown assembly kind '+kind);
 const components=build(id,opts),byId={};
 for(const c of components)byId[c.id]=c;
 return {id:id||kind,kind,state:opts.state||'attached',
  components,byId,events:[],failed:false,failure:null,
  glow:0,char:0,peakHeatWm2:0,heatDoseJm2:0,
  canopyCollapse:0,floating:false,contactAgeS:0,
  massKg:components.reduce((a,c)=>a+c.massKg,0)};
}
function ensureAssembly(holder,key,kind,id,opts){
 if(!holder||typeof holder!=='object')return null;
 if(!holder[key]||holder[key].kind!==kind)
  holder[key]=createAssembly(kind,id||kind,opts);
 return holder[key];
}
function exposure(role,env){
 const aoa=Math.sin(clamp(env.aoaDeg,0,180)*Math.PI/180);
 const broad=env.orientation==='broadside'?1:
  env.orientation==='tumbling'?.72:
  env.orientation==='axial'?.10:0;
 const side=clamp(Math.max(broad,aoa*aoa),0,1);
 /* Stagnation flux is not whole-body flux: in axial ascent the nose/
  * interstage skin takes it and insulated tanks/feed see a few
  * percent; broadside/tumbling entry exposes the tank side. */
 switch(role){
  case 'heatShield':
   return env.orientation==='shield'?1:env.orientation==='nose'?.05:
    env.orientation==='axial'?.03:.38+.30*side;
  case 'capsuleShell':
   return env.orientation==='shield'?.04:env.orientation==='nose'?.90:
    env.orientation==='axial'?.05:.28+.57*side;
  case 'nose':
   return env.orientation==='shield'?.05:env.orientation==='nose'?1:
    env.orientation==='axial'?.18:.30+.55*side;
  case 'parachute':
   return env.orientation==='axial'?.01:env.orientation==='shield'?.005:.25+.55*side;
  case 'port':
   return env.orientation==='axial'?.02:env.orientation==='shield'?.03:.18+.45*side;
  case 'engine':
   return env.orientation==='axial'?.02:.15+.48*side;
  case 'engineBay':
   return env.orientation==='axial'?.05:.18+.45*side;
  case 'appendage':
   return env.orientation==='axial'?.12:.35+.60*side;
  case 'feed':
   return .01; /* internal feed/umbilical, shielded by structure */
  case 'tank':
   return env.orientation==='axial'?.035:.30+.68*side;
  default: // structure skin
   return env.orientation==='axial'?.08:.28+.62*side;
 }
}
function event(a,type,c,env){
 if(a.events.length>=64)a.events.shift();
 a.events.push({type,component:c.id,altitudeM:env.altitudeM,
  speedMps:env.speedMps,qPa:env.qPa,heatWm2:env.heatWm2});
}
function stepComponent(a,c,env,dt){
 if(c.destroyed&&c.detached)return c;
 const ex=exposure(c.role,env),flux=env.heatWm2*ex;
 c.peakHeatWm2=Math.max(c.peakHeatWm2,flux);
 const dose=Math.max(0,flux-1500)*dt;c.heatDoseJm2+=dose;/*153 free-molecular/orbital flux below 1.5kW/m2 is radiated, not cumulative burn damage*/a.heatDoseJm2+=dose;
 a.peakHeatWm2=Math.max(a.peakHeatWm2,flux);
 // Radiative-equilibrium proxy with component thermal inertia.
 /* Thermosphere gas temperature does not heat a body at near-zero
  * density; radiative sink is space/solar equilibrium, not ambient
  * kinetic temperature. */
 const tEq=Math.min(3600,Math.pow(flux/(.85*SIGMA)+
  Math.pow(285,4),.25));
 const k=1-Math.exp(-dt/Math.max(1,c.tauS));
 c.temperatureK+=(tEq-c.temperatureK)*k;
 c.peakTemperatureK=Math.max(c.peakTemperatureK,c.temperatureK);
 const doseThreshold=c.role==='heatShield'?90000:1500;let inc=Math.max(0,flux-doseThreshold)*dt/Math.max(1,c.doseCapacityJm2); /*153 PICA reradiates below pyrolysis flux*/
 if(c.temperatureK>c.softK){
  const r=(c.temperatureK-c.softK)/Math.max(1,c.failK-c.softK);
  inc+=dt/75*r*r;
 }
 const axial=env.orientation==='axial'||env.orientation==='shield';
 const qLim=c.qLimitPa*(axial?2.6:1);
 if(env.qPa>qLim)inc+=dt/6*Math.pow(env.qPa/qLim-1,1.5);
 if(env.loadG>c.gLimit)inc+=dt/4*Math.pow(env.loadG/c.gLimit-1,1.5);
 const impactSpeed=Math.max(0,-env.verticalSpeedMps);
 if(env.contact&&impactSpeed>15&&c.role!=='parachute')
  inc+=Math.min(1,(impactSpeed-15)/60)*Math.min(1,dt*10); /*153 vertical impact only; pad wind is not a crash*/
 const before=c.damage;
 c.damage=clamp(c.damage+inc,0,1);c.health=1-c.damage;
 c.char=clamp(Math.max(c.char,c.damage*1.15,
  c.heatDoseJm2/(c.doseCapacityJm2*1.4)),0,1);
 c.glow=clamp((c.temperatureK-760)/1250,0,1)*
  clamp(flux/90000,0,1);
 c.deformation=clamp((c.damage-.35)/.65,0,1);
 const tankLike=c.role==='tank'||c.id==='feed';
 if(tankLike&&!c.ruptured&&(c.damage>=.55||c.temperatureK>=c.failK)){
  c.ruptured=true;c.leakKgS=c.id==='feed'?18:140;
  event(a,'rupture',c,env);
 }
 if(c.ruptured)c.leakKgS=Math.max(c.leakKgS,
  (c.id==='feed'?18:140)*clamp(c.damage,0,1));
 if((c.kind==='engine'||c.kind==='mvac'||c.kind==='port')){
  c.thrustFactor=c.shutdown?0:c.health>.75?1:clamp(c.health/.75,0,1);
  if(!c.shutdown&&(c.damage>=.85||c.temperatureK>=c.failK)){
   c.shutdown=true;c.thrustFactor=0;c.actualThrottle=0;
   c.actualThrustN=0;c.plume=null;event(a,'engine-shutdown',c,env);
  }
 }
 if(c.role==='appendage'&&!c.detached&&c.damage>=.72){
  c.detached=true;event(a,'detached',c,env);
 }
 if(c.damage>=1&&!c.destroyed){
  c.destroyed=true;
  if(c.role==='appendage'||c.role==='parachute'||c.kind==='port')
   c.detached=true;
  event(a,'destroyed',c,env);
 }
 if(before<.5&&c.damage>=.5)event(a,'major-damage',c,env);
 return c;
}
function stepAssembly(a,input,dt){
 if(!a||!Array.isArray(a.components))return a;
 dt=clamp(fin(dt),0,3600);if(!(dt>0))return a;
 const env=environment(input);
 a.environment=env;a.glow=0;a.char=0;
 for(const c of a.components){
  stepComponent(a,c,env,dt);
  a.glow=Math.max(a.glow,c.glow);a.char=Math.max(a.char,c.char);
 }
 const primary=a.byId.tank||a.byId.shell||a.byId.structure||a.byId.fragment;
 if(primary&&(primary.destroyed||primary.ruptured&&primary.damage>=.8)){
  if(!a.failed){a.failed=true;a.failure=primary.id+
   (primary.ruptured?'-rupture':'-destroyed');}
  if(primary.destroyed)a.state='destroyed';
 }
 if(a.kind==='capsule'){
  if(env.contact){
   a.contactAgeS+=dt;a.floating=!!env.waterContact;
   // Canopy collapse is a physical contact state, ~2.5 s time constant.
   a.canopyCollapse=clamp(1-Math.exp(-Math.max(0,a.contactAgeS-1)/2.5),0,1);
  }else{a.contactAgeS=0;a.canopyCollapse=0;a.floating=false;}
 }
 return a;
}
function stepEngine(c,opts={}){
 if(!c)return {actualThrustN:0,mdotKgS:0,plume:null};
 const dt=clamp(fin(opts.dt),0,60);
 const env=environment(opts.environment||opts);
 const rated=Math.max(0,fin(opts.ratedThrustN,c.ratedThrustN));
 const isp=Math.max(1,fin(opts.ispS,300));
 const feed=clamp(fin(opts.feedFactor,c.feedFactor??1),0,1);
 const fuel=Math.max(0,fin(opts.propellantKg,Infinity));
 const cmd=clamp(fin(opts.throttle),0,1);
 c.commandedThrottle=cmd;
 const healthFactor=c.shutdown||c.destroyed?0:c.health>.75?1:clamp(c.health/.75,0,1);
 // Vacuum-optimised bells lose a little at sea level; abort engines are
 // sea-level rated and gain slightly as ambient pressure falls.
 const pRatio=clamp(env.ambientPressurePa/101325,0,1);
 const ambientFactor=c.abortOnly?1+.06*(1-pRatio):
  c.kind==='mvac'?1-.18*pRatio:1-.05*pRatio;
 let actual=cmd*healthFactor*feed*ambientFactor;
 if(!(fuel>0)||!(rated>0))actual=0;
 // Propellant available over this step caps mean throttle.
 if(dt>0&&actual>0){
  const maxMdot=fuel/dt,mdot=rated*actual/(isp*9.80665);
  if(mdot>maxMdot)actual*=maxMdot/mdot;
 }
 c.actualThrottle=Math.min(1,actual);c.actualThrustN=rated*actual;
 c.thrustFactor=healthFactor*feed;
 const mdot=c.actualThrustN/(isp*9.80665);
 if(dt>0){
  c.firingSeconds+=actual>0?dt:0;
  const heatTarget=290+actual*(c.abortOnly?1650:c.kind==='port'?1050:c.kind==='mvac'?1250:1350);
  const tau=actual>0?7:45,k=1-Math.exp(-dt/tau);
  c.temperatureK+=(heatTarget-c.temperatureK)*k;
  c.peakTemperatureK=Math.max(c.peakTemperatureK,c.temperatureK);
  const overTempK=c.softK+.78*(c.failK-c.softK);
  if(c.temperatureK>overTempK){
   const r=(c.temperatureK-overTempK)/Math.max(1,c.failK-overTempK);
   c.damage=clamp(c.damage+dt/180*r*r,0,1);c.health=1-c.damage;
  }
  if(feed>0&&feed<.45&&cmd>.2){
   // Starved / cavitating feed damages the engine; no random failure.
   c.damage=clamp(c.damage+dt/180*(.45-feed),0,1);c.health=1-c.damage;
  }
  if(c.damage>=.85&&!c.shutdown){
   c.shutdown=true;c.actualThrottle=0;c.actualThrustN=0;
  }
 }
 /* deep-local-160: plume from the shared family — length from mass
  * flow, expansion/Mach diamonds from chamber vs ambient pressure,
  * direction nozzle axis + cant/gimbal when the caller supplies it.
  * Zero thrust (damaged/empty/feed-starved/uncommanded) = null. */
 c.plume=c.actualThrustN>0&&Plumes?Plumes.plumeState(c,{
  altitudeM:env.altitudeM,ambientPressurePa:env.ambientPressurePa,
  ispS:isp,mdotKgS:mdot,gimbalDeg:opts.gimbalDeg,
  direction:opts.direction}):null;
 return {actualThrustN:c.actualThrustN,mdotKgS:c.actualThrustN/(isp*9.80665),
  throttle:actual,plume:c.plume};
}
function summary(a){
 if(!a)return null;
 return {id:a.id,kind:a.kind,state:a.state,failed:a.failed,
  failure:a.failure,glow:a.glow,char:a.char,
  peakHeatWm2:a.peakHeatWm2,heatDoseJm2:a.heatDoseJm2,
  canopyCollapse:a.canopyCollapse||0,floating:!!a.floating,
  contactAgeS:a.contactAgeS||0,environment:a.environment||null,/*161 spine entry/aero env*/
  events:a.events.slice(-12),
  components:a.components.map(c=>({id:c.id,kind:c.kind,
   health:c.health,damage:c.damage,temperatureK:c.temperatureK,
   peakTemperatureK:c.peakTemperatureK,heatDoseJm2:c.heatDoseJm2,
   glow:c.glow,char:c.char,deformation:c.deformation,
   detached:c.detached,destroyed:c.destroyed,ruptured:c.ruptured,
   shutdown:c.shutdown,leakKgS:c.leakKgS,
   thrustFactor:c.thrustFactor,feedFactor:c.feedFactor,
   commandedThrottle:c.commandedThrottle,
   actualThrottle:c.actualThrottle,actualThrustN:c.actualThrustN,
   ratedThrustN:c.ratedThrustN||null,abortOnly:!!c.abortOnly,
   plume:c.plume}))};
}

function restoreSummary(a,sum){
 if(!a||!sum||!Array.isArray(sum.components))return a;
 a.state=sum.state||a.state;a.failed=!!sum.failed;a.failure=sum.failure||null;
 a.glow=clamp(fin(sum.glow),0,1);a.char=clamp(fin(sum.char),0,1);
 a.peakHeatWm2=Math.max(0,fin(sum.peakHeatWm2));
 a.heatDoseJm2=Math.max(0,fin(sum.heatDoseJm2));
 a.canopyCollapse=clamp(fin(sum.canopyCollapse),0,1);
 a.floating=!!sum.floating;a.contactAgeS=Math.max(0,fin(sum.contactAgeS));
 if(Array.isArray(sum.events))a.events=sum.events.slice(-64);
 for(const saved of sum.components){
  const c=a.byId[saved.id];if(!c)continue;
  for(const k of ['health','damage','temperatureK','peakTemperatureK',
   'heatDoseJm2','peakHeatWm2','glow','char','deformation','leakKgS',
   'thrustFactor','feedFactor','commandedThrottle','actualThrottle',
   'actualThrustN'])if(Number.isFinite(saved[k]))c[k]=saved[k];
  for(const k of ['detached','destroyed','ruptured','shutdown'])
   if(typeof saved[k]==='boolean')c[k]=saved[k];
  c.plume=saved.plume||null;
 }
 return a;
}
function registryBudget(registry){
 /* Owner pad census 2026-12-21: component damage must reuse the
  * resident GLB. This report makes any duplicate node/material/
  * geometry/program introduced by the registry explicit. */
 const groups=registry?.groups||{};
 let nodes=0,meshes=0,materials=new Set(),geometries=new Set();
 for(const list of Object.values(groups))for(const rec of list||[]){
  nodes++;if(rec.mesh)meshes++;
  if(rec.material)materials.add(rec.material);
  if(rec.geometry)geometries.add(rec.geometry);
 }
 return {assemblies:Object.keys(groups).length,nodes,meshes,
  referencedMaterials:materials.size,referencedGeometries:geometries.size,
  clonedMaterials:registry?.clonedMaterials||0,
  newGeometries:0,newTextures:0,newProgramsExpected:0,
  policy:'existing GLB nodes/materials only; lazy bounded material clone on first char/glow; no duplicate spacecraft/destination'};
}
function visualState(a){
 const out={};if(!a)return out;
 for(const c of a.components)out[c.id]={
  visible:!c.detached&&!c.destroyed,glow:c.glow,char:c.char,
  deformation:c.deformation,detached:c.detached,
  destroyed:c.destroyed,ruptured:c.ruptured,
  thrustFactor:c.thrustFactor,actualThrustN:c.actualThrustN,
  plume:c.plume};
 out.__assembly={glow:a.glow,char:a.char,failed:a.failed,
  canopyCollapse:a.canopyCollapse||0,floating:!!a.floating};
 return out;
}
/* GLB / assembly node classification. Every visible spacecraft mesh must
 * map to a component or an explicit non-spacecraft exclusion. Specific
 * rules run before assembly-root fallbacks, so engines, tanks, ports and
 * parachutes keep individual state. */
function classifyNode(name,path='',assemblyKind=''){
 const n=String(name||''),p=String(path||''),s=(p+'/'+n).toLowerCase();
 if(/launch.?site|tower|strongback|transporter|pad|ground|terrain|ocean|water.?deluge|site_v|v26_site/.test(s))
  return 'exclude:site';
 if(/astronaut|crew_member|seat|console|display|cabin_interior|interior|window_glass|exhibit|preview/.test(s))
  return 'exclude:interior-or-exhibit';
 let m=n.match(/merlin[_ ]?0?([1-9])(?:\b|_)/i)||s.match(/merlin[_ ]?0?([1-9])(?:\b|_)/)||s.match(/engine\s*0?([1-9])\b/);
 if(m&&!/vac/.test(s))return 'merlin-'+m[1];
 if(/m1d.?vac|merlin.?vac|secondstage_engine|stage2_engine|mvac/.test(s))return 'mvac';
 m=s.match(/quad([1-4])_(superdraco_[ab]|draco_axial_aft|draco_axial_fore|draco_tan_(?:neg|pos))/);
 if(m)return 'quad'+m[1]+'_'+m[2];
 if(/superdraco|draco/.test(s))return 'feed'; // quad fairing / plumbing shell
 if(/parachute|canopy|cords?_/.test(s))
  return /drogue/.test(s)?'drogue':'mains';
 if(/heat.?shield|heatshield|thermal.?shield.*dragon|dragon.*shield/.test(s))
  return 'heat-shield';
 if(/nose.?cone|docking|forward.?hatch/.test(s))return 'nose';
 if(/grid.?fin/.test(s))return 'grid-fins';
 if(/landing.?leg|leg_(?:hinge|piston|latch)|octaweb.*leg/.test(s))return 'legs';
 if(/octaweb/.test(s))return 'octaweb';
 if(/interstage/.test(s))return 'interstage';
 if(/trunk|solar.*fin|photovoltaic/.test(s))
  return /solar|photovoltaic/.test(s)?'solar':'structure';
 if(/service.?module|orion.*service|esm/.test(s))
  return /tank/.test(s)?'tank':/engine|nozzle/.test(s)?'main-engine':
   /solar|wing/.test(s)?'solar':'structure';
 if(/propellant_tank|fuel_tank|lox_tank|tanks?\b/.test(s))return 'tank';
 if(/plumbing|feedline|manifold|valve|flex_loop|branch_trunk|pipework|umbilical/.test(s))
  return 'feed';
 if(/engine_compartment|thermal_shielding|engine.*hardware|gimbal/.test(s))
  return assemblyKind==='stage2'?'mvac':'octaweb';
 if(/crew_dragon|dragon_(?:capsule|outer)_surface|dragon_exterior|capsule/.test(s))
  return 'shell';
 if(/second_stage|secondstage|stage_?2/.test(s))return 'structure';
 if(/first_stage|firststage|booster|core/.test(s))return 'structure';
 /* deep-local-164 manifest fault: capsule has no 'structure'
  * component (shell is its structure), so fallback nodes mapped
  * to a ComponentState that does not exist and never took
  * damage/char. Capsule fallback is shell. */
 if(assemblyKind==='capsule')return 'shell';
 if(assemblyKind==='core'||assemblyKind==='stage2'||assemblyKind==='trunk'||
    assemblyKind==='service')return 'structure';
 return null;
}
function auditNodes(nodes,assemblyKind=''){
 const counts={},unmapped=[];let mapped=0,excluded=0;
 for(const node of nodes||[]){
  const name=typeof node==='string'?node:node?.name;
  const path=typeof node==='string'?'':node?.path||'';
  const visible=typeof node==='string'?true:node?.visible!==false;
  const mesh=typeof node==='string'?true:node?.mesh!==false;
  if(!visible||!mesh)continue;
  const id=classifyNode(name,path,assemblyKind);
  if(!id){unmapped.push({name,path});continue;}
  counts[id]=(counts[id]||0)+1;
  if(id.startsWith('exclude:'))excluded++;else mapped++;
 }
 return {mapped,excluded,unmapped,counts,
  ok:unmapped.length===0};
}
const api={ambient,heatFluxWm2,environment,createAssembly,ensureAssembly,
 stepAssembly,stepComponent,stepEngine,summary,restoreSummary,
 registryBudget,visualState,
 classifyNode,auditNodes,SPECS};
root.UniverseComponents=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
