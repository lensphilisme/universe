










(function(root){
'use strict';
const fin=(x,d=null)=>Number.isFinite(x)?x:d;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,fin(x,lo)));
const clamp01=x=>clamp(x,0,1);
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};


function suttonGravesFluxWm2(rho,v,noseRadiusM,body){
 const k=body==='mars'?1.9027e-4:1.7415e-4;
 return k*Math.sqrt(Math.max(0,fin(rho,0))/Math.max(.05,fin(noseRadiusM,1.85)))*
  Math.pow(Math.abs(fin(v,0)),3);
}


function shockGlowFor(flux,speed,exposure,componentGlow){
 const fg=clamp01((Math.log10(Math.max(1,fin(flux,0)))-4)/2.3);
 return clamp01(fg*clamp01((Math.abs(fin(speed,0))-900)/3600)*
  (0.35+0.65*clamp01(fin(exposure,1)))+clamp01(fin(componentGlow,0))*fg*.35);
}


















function shieldForwardBlend(altitudeM,radialSpeedMps,speedMps){
 const alt=fin(altitudeM),vr=fin(radialSpeedMps,0),v=Math.abs(fin(speedMps,0));
 if(alt==null||v<2500)return 0;









 if(alt<=160000){
  if(vr>-60)return 0;




  return Math.max(smooth((160000-alt)/60000),smooth((-vr-60)/240));
 }
 if(vr>-150)return 0;
 return smooth((450000-alt)/250000)*smooth((-vr-150)/350);
}











const ATTITUDE={inertiaKgM2:19000,torqueNm:3000,maxRateRadS:.15};
function attitudeStep(angleRad,angVelRadS,dtSimS){
 const ang=Math.max(0,fin(angleRad,0)),dt=Math.max(0,fin(dtSimS,0));
 let w=clamp(fin(angVelRadS,0),0,ATTITUDE.maxRateRadS);
 if(ang<=1e-9||dt<=0)return{stepRad:0,angVelRadS:ang<=1e-9?0:w};
 const alpha=ATTITUDE.torqueNm/ATTITUDE.inertiaKgM2;

 const wAllow=Math.min(ATTITUDE.maxRateRadS,Math.sqrt(2*alpha*ang));
 w=w<wAllow?Math.min(wAllow,w+alpha*dt):Math.max(wAllow,w-alpha*dt);
 const step=Math.min(ang,w*dt);
 return{stepRad:step,angVelRadS:step>=ang?0:w};
}






const TRUNK_TIPOFF={dvMps:.5,eccentricityM:.25,radiusM:1.85,heightM:2.5};
function trunkTipOffRadS(){
 const t=TRUNK_TIPOFF;
 return t.dvMps*t.eccentricityM*12/(3*t.radiusM*t.radiusM+t.heightM*t.heightM);
}







function transitionFrameBudgetS(input){
 const i=input||{};







 const youngCap=a=>!Number.isFinite(a)||a<0||a>=60?null:a<3?1:a<10?2:a<30?5:10;
 const _yc=[youngCap(i.stage2AgeS),youngCap(i.trunkAgeS)].filter(v=>v!==null);
 if(_yc.length)return Math.min(..._yc);
 if(Number.isFinite(i.attitudeErrorRad)&&i.attitudeErrorRad>0.02)
  return i.attitudeErrorRad>0.5?5:2;












 if(i.entryCommitted&&Number.isFinite(i.altitudeM)&&i.altitudeM<145000&&i.altitudeM>=125000)return 2;
 return null;
}
function soundMps(altM){const h=clamp(fin(altM,0),0,32000);
 const t=h<11000?288.15-.0065*h:h<20000?216.65:216.65+.001*(h-20000);
 return Math.sqrt(1.4*287.05*Math.max(180,t));}


function entryState(input){
 const i=input||{},rho=fin(i.densityKgM3),v=Math.abs(fin(i.speedMps,0));
 const flux=rho!=null&&v>0?suttonGravesFluxWm2(rho,v,i.noseRadiusM,i.body)
  :Math.max(0,fin(i.heatWm2,0));
 const mach=fin(i.mach,v/Math.max(1,soundMps(i.altitudeM)));
 const q=Math.max(0,fin(i.qPa,rho!=null?.5*rho*v*v:0));
 const aoa=clamp(fin(i.aoaDeg,12),0,180);


 const orient=i.orientation||'shield';
 const exposure=orient==='shield'?1:orient==='broadside'?.92:
  orient==='tumbling'?.78:orient==='nose'?.85:.16+.5*Math.pow(Math.sin(aoa*Math.PI/180),2);
 const shieldDmg=clamp01(fin(i.shieldDamage,
  i.shieldRemaining!=null?1-clamp01(i.shieldRemaining):fin(i.componentDamage,0)));




 const shockGlow=shockGlowFor(flux,v,exposure,i.componentGlow);
 const enthalpy=clamp01((v-7000)/4500);


 const wakeStrength=clamp01(shockGlow*(0.55+0.45*clamp01(flux/8e5)));



 const wakeLengthM=wakeStrength*(5+21*clamp01(Math.log10(Math.max(1,flux))/6.3))*
  (1+0.7*shieldDmg+(i.failed?.5:0));



 const area=Math.PI*Math.pow(clamp(fin(i.noseRadiusM,1.85),.3,3),2);
 const ablationRateKgS=Math.max(0,flux-90000)*area/2.5e7*(1+2.2*shieldDmg)*exposure;
 const particleRate=ablationRateKgS>0?clamp(ablationRateKgS*900,0,4000):0;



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



function vapourConeState(input){
 const i=input||{},mach=fin(i.mach),hum=fin(i.humidity01);
 if(mach==null)return{active:false,strength:0,kind:'unknown',
  label:'Mach unknown — vapour cone not shown'};
 if(hum==null)return{active:false,strength:0,mach,kind:'unknown',
  label:'humidity unknown — vapour cone not shown'};
 const tempK=fin(i.ambientTemperatureK,288.15);

 const rh=clamp(hum,.01,1),a=17.625,b=243.04,tC=tempK-273.15;
 const gamma=Math.log(rh)+a*tC/(b+tC),dewC=b*gamma/(a-gamma);
 const depressionK=Math.max(0,tC-dewC);


 const window=smooth((mach-.78)/.17)*(1-smooth((mach-1.08)/.17));
 const q=Math.max(0,fin(i.qPa,0));
 const coolingK=window*clamp(q/9000,0,1.6)*14*(0.6+0.4*clamp01(fin(i.aoaDeg,0)/12));
 const margin=coolingK-depressionK;
 const strength=margin>0?clamp01(margin/6)*window:0;
 return{active:strength>.02,strength,mach,humidity01:rh,
  dewPointDepressionK:depressionK,expansionCoolingK:coolingK,
  kind:'estimated',label:'condensation from humidity + pressure drop'};
}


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


 const qSustain=phase==='main'?12:phase==='drogue'?600:1e9;
 const pressureFactor=inflation>0?(i.contact?1:q>=qSustain?1:clamp(.35+.65*q/qSustain,0,1)):0;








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
' float tail=pow(1.-z,kind<1.5?1.5:kind>3.5&&kind<4.5?1.35:2.1);',
' float a=tail*(.35+.85*n)*glow*sqrt(max(strength,0.))',
'  *(1.-smoothstep(.8,1.,q));',
' gl_FragColor=vec4(tint,a*(kind<1.5?.5:kind>3.5?.48:.30));}'].join('\n');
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
