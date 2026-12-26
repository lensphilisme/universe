/* deep-local-165 runtime sever/debris/contact (Simulation only).
 * Own runtime code: Sculta (GPL) external-only, not copied or
 * embedded; FlightGear (GPL) not copied. Sever along pre-authored
 * failure planes when 153 component integrity crosses physics
 * thresholds; fragments inherit velocity/angular velocity/mass/
 * inertia, then gravity/drag/heating/contact decide fall, burn,
 * impact or float. Never frozen in space, never sink under Earth.
 * Hulls/planes/clearance are the 164 conditioned set. One state/
 * frame/Earth/scene: plain metre bodies in the floating-origin
 * frame, no second solver world, no Observation leak, no premade
 * animation: every state below is stepped from conditions. */
(function(root){
'use strict';
const fin=(x,d=0)=>Number.isFinite(x)?x:d;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,fin(x,lo)));
const C=root.UniverseComponents||
 (typeof require==='function'?require('./universe-components.js'):null);
const AC=root.UniverseAssetConditioning||
 (typeof require==='function'?require('./universe-asset-conditioning.js'):null);
const MU=3.986004418e14,R_EARTH=6371000,G0=9.80665;
const vec=(v,d)=>Array.isArray(v)&&v.length===3?v.map(x=>fin(x)):d.slice();
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],
 a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(a[0],a[1],a[2]);
const unit=a=>{const n=norm(a);return n>0?scale(a,1/n):[0,1,0];};
const FAILURE_PLANES=[
 {id:'core-tank-rupture',assembly:'core',componentId:'tank',
  plane:'stage1-stage2',hullId:'core',severAt:0.45,needsRupture:true,
  pieces:3,interior:'tank wall / propellant-wetted interior (estimated)'},
 {id:'stage2-tank-rupture',assembly:'stage2',componentId:'tank',
  plane:'stage2-dragon',hullId:'stage2',severAt:0.45,needsRupture:true,
  pieces:3,interior:'tank wall / propellant-wetted interior (estimated)'},
 {id:'trunk-tank-rupture',assembly:'trunk',componentId:'structure',
  plane:'trunk-capsule',hullId:'trunk',severAt:0.28,pieces:2,
  interior:'trunk skin/stringer interior (estimated)'},
 {id:'service-tank-rupture',assembly:'service',componentId:'tank',
  plane:'capsule-service',hullId:'service',severAt:0.45,needsRupture:true,
  pieces:3,interior:'service tank interior (estimated)'},
 {id:'interstage',assembly:'core',componentId:'interstage',
  plane:'stage1-stage2',hullId:'interstage',severAt:0.28,pieces:2,
  interior:'interstage ring/stringer interior (estimated)'},
 {id:'stage-separation-failure',assembly:'stage2',componentId:'structure',
  plane:'stage1-stage2',hullId:'stage2',severAt:0.20,pieces:2,
  interior:'stage2 skin/stringer interior (estimated)'},
 {id:'trunk-capsule',assembly:'trunk',componentId:'structure',
  plane:'trunk-capsule',hullId:'trunk',severAt:0.28,whole:true,
  interior:'trunk/capsule interface ring (estimated)'},
 {id:'capsule-service',assembly:'service',componentId:'structure',
  plane:'capsule-service',hullId:'service',severAt:0.28,whole:true,
  interior:'capsule/service interface ring (estimated)'},
 {id:'grid-fin-loss',assembly:'core',componentId:'grid-fins',
  plane:null,hullId:'grid-fin',severAt:0.28,pieces:4,
  interior:'grid-fin root fitting (estimated)'},
 {id:'leg-loss',assembly:'core',componentId:'legs',
  plane:null,hullId:'leg',severAt:0.28,pieces:4,
  interior:'leg hinge/piston root (estimated)'},
 {id:'solar-loss',assembly:'trunk',componentId:'solar',
  plane:null,hullId:'trunk',severAt:0.28,pieces:2,
  interior:'solar panel root (estimated)'},
 {id:'service-solar-loss',assembly:'service',componentId:'solar',
  plane:null,hullId:'service',severAt:0.28,pieces:2,
  interior:'solar wing root (estimated)'},
 {id:'nose-loss',assembly:'capsule',componentId:'nose',
  plane:null,hullId:'nose',severAt:0.15,pieces:1,
  interior:'nose/docking tunnel interior (estimated)'},
 {id:'heat-shield-failure',assembly:'capsule',componentId:'heat-shield',
  plane:'trunk-capsule',hullId:'heat-shield',severAt:0.05,pieces:2,
  interior:'heat-shield bondline (estimated)'}];
const planeById=id=>FAILURE_PLANES.find(p=>p.id===id)||null;
const integrity=c=>c?clamp(1-fin(c.damage),0,1):null;
function evaluateSever(assembly,env){
 if(!assembly||!assembly.byId)return [];
 const done=new Set(assembly.severedPlanes||[]),out=[];
 for(const p of FAILURE_PLANES){
  if(p.assembly!==assembly.kind||done.has(p.id))continue;
  const c=assembly.byId[p.componentId];if(!c)continue;
  const integ=integrity(c);
  const hot=c.temperatureK>=c.failK;
  const qOver=env&&fin(env.qPa)>c.qLimitPa*2.6&&integ<=p.severAt+0.15;
  if(integ<=p.severAt&&(!p.needsRupture||c.ruptured||hot||integ<=0.1))
   out.push({planeId:p.id,componentId:c.id,integrity:integ,
    severAt:p.severAt,reason:c.ruptured?'rupture+integrity':
     hot?'temperature+integrity':qOver?'q+integrity':'integrity',
    commanded:false});
 }
 return out;
}
function manifestInertia(assemblyKind,componentId,massKg,radiusM,lenM){
 if(AC){const m=AC.componentManifest().find(x=>
   x.assembly===assemblyKind&&x.componentId===componentId);
  if(m)return {inertiaKgM2:m.inertiaKgM2*
   Math.pow(Math.max(0.01,massKg/Math.max(1,m.massKg)),5/3),
   inertiaKind:'estimated'};}
 return {inertiaKgM2:massKg*(3*radiusM*radiusM+lenM*lenM)/12,
  inertiaKind:'estimated'};
}
let seq=0;
function makeBody(opts){
 const hull=opts.hullId&&AC?AC.hullById(opts.hullId):null;
 const radiusM=Math.max(0.05,fin(opts.radiusM,
  hull?(hull.r||Math.hypot(hull.half[0],hull.half[2])):0.5));
 const lenM=Math.max(0.1,fin(opts.lengthM,
  hull&&hull.b?hull.b[1]-hull.a[1]:radiusM*2));
 const massKg=Math.max(0,fin(opts.massKg));
 const inertia=manifestInertia(opts.sourceAssembly,opts.sourceComponent,
  massKg,radiusM,lenM);
 const capArea=Math.PI*radiusM*radiusM;
 return {id:opts.id||('frag-'+(++seq)),kind:opts.kind||'fragment',
  sourceAssembly:opts.sourceAssembly||null,
  sourceComponent:opts.sourceComponent||null,planeId:opts.planeId||null,
  hullId:opts.hullId||null,massKg,initialMassKg:massKg,
  inertiaKgM2:Math.max(1e-6,inertia.inertiaKgM2),
  inertiaKind:inertia.inertiaKind,radiusM,lengthM:lenM,
  areaM2:fin(opts.areaM2,capArea),cd:fin(opts.cd,1.05),
  position:vec(opts.position,[0,0,0]),velocity:vec(opts.velocity,[0,0,0]),
  angularVelocity:vec(opts.angularVelocity,[0,0,0]),
  axis:unit(vec(opts.axis,[0,1,0])),
  state:'flying',surface:null,contactAgeS:0,crushM:0,deformation:0,
  heatDoseJm2:0,temperatureK:290,char:0,glow:0,ablatedMassKg:0,
  canopyCollapse:0,lineSlack:0,floating:false,
  assembly:opts.assembly||null,events:[],
  cap:{capped:true,watertight:true,
   interiorMaterial:opts.interior||'structure interior (estimated)',
   areaM2:capArea,char:0,glow:0}};
}
function sever(assembly,planeId,body,opts={}){
 const p=planeById(planeId);
 if(!assembly||!p||p.assembly!==assembly.kind)
  throw new Error('sever: plane '+planeId+' does not apply to '+
   (assembly&&assembly.kind));
 const c=assembly.byId[p.componentId];
 const ev=evaluateSever(assembly,opts.env)
  .find(e=>e.planeId===planeId);
 if(!ev&&!opts.commanded)
  return {severed:false,planeId,reason:'integrity above threshold',
   integrity:integrity(c),severAt:p.severAt,fragments:[],
   remainder:null,ventedMassKg:0,totalMassKg:0};
 assembly.severedPlanes=[...(assembly.severedPlanes||[]),planeId];
 if(c){c.detached=true;if(p.needsRupture)c.ruptured=true;}
 const pos=vec(body?.position,[0,0,0]),vel=vec(body?.velocity,[0,0,0]),
  omega=vec(body?.angularVelocity,[0,0,0]),
  axis=unit(vec(body?.axis,[0,1,0]));
 const propellantKg=Math.max(0,fin(body?.propellantKg));
 const totalMassKg=assembly.massKg+propellantKg;
 const priorSevered=fin(assembly._severedComponentKg)+
  fin(assembly._ventedKg);
 const fragMass=p.whole?Math.max(0,assembly.massKg-priorSevered)
  :c.massKg;
 const ventedMassKg=p.needsRupture?
  Math.max(0,propellantKg*0.85-fin(assembly._ventedKg)):0;
 assembly._severedComponentKg=fin(assembly._severedComponentKg)+fragMass;
 assembly._ventedKg=fin(assembly._ventedKg)+ventedMassKg;
 const remainderMassKg=Math.max(0,totalMassKg-
  assembly._severedComponentKg-assembly._ventedKg);
 const impulse=fin(opts.separationMps,p.needsRupture?6:
  opts.commanded?2.5:1.2);
 const pieces=p.whole?1:Math.max(1,p.pieces||1);
 const fragments=[];
 for(let i=0;i<pieces;i++){
  const frac=pieces===1?1:(i===0?0.5:0.5/(pieces-1));
  const ang=i*2.399963; 
  const side=unit(cross(axis,[Math.cos(ang),0,Math.sin(ang)]));
  const r=scale(add(scale(axis,(i-(pieces-1)/2)*0.8),
   scale(side,0.4)),1);
  const dir=unit(add(scale(axis,p.whole?1:0.35),
   scale(side,pieces===1?0:0.65)));
  const fragAssembly=p.whole?assembly:
   C.createAssembly('debris',assembly.id+'-'+p.id+'-'+i);
  if(!p.whole&&fragAssembly.byId.fragment)
   fragAssembly.byId.fragment.massKg=fragMass*frac;
  fragments.push(makeBody({id:assembly.id+'-'+p.id+'-'+i,
   kind:p.whole?assembly.kind:'fragment',
   sourceAssembly:assembly.kind,sourceComponent:p.componentId,
   planeId,hullId:p.hullId,massKg:fragMass*frac,
   position:add(pos,r),
   velocity:add(add(vel,cross(omega,r)),scale(dir,impulse)),
   /* sep229b tip-off: delta-omega = (r x J)/I, J=mass*impulse.
    * Was impulse/mass*40: a 10 kg fragment at 6 m/s spun at
    * 24 rad/s in one frame (sudden direction). Now bounded by
    * geometry/inertia and capped at 0.5 rad/s. */
   angularVelocity:add(omega,(()=>{const I=Math.max(1e-6,
     manifestInertia(assembly.kind,p.componentId,
      fragMass*frac,1.83,3).inertiaKgM2);
     const dw=scale(cross(r,scale(dir,impulse*fragMass*frac)),1/I);
     const m=norm(dw);return m>0.5?scale(dw,0.5/m):dw;})()),
   axis,interior:p.interior,assembly:fragAssembly}));
 }
 const remainder=remainderMassKg>0?makeBody({
  id:assembly.id+'-remainder',kind:assembly.kind,
  sourceAssembly:assembly.kind,sourceComponent:null,planeId,
  hullId:{core:'core',stage2:'stage2',trunk:'trunk',
   capsule:'capsule',service:'service'}[assembly.kind]||p.hullId,
  massKg:remainderMassKg,position:pos,
  velocity:add(vel,scale(axis,-impulse*fragMass/
   Math.max(1,remainderMassKg))),
  angularVelocity:omega,axis,interior:p.interior,
  assembly:p.whole?null:assembly}):null;
 return {severed:true,planeId,commanded:!!opts.commanded,
  reason:ev?ev.reason:'commanded',integrity:integrity(c),
  fragments,remainder,ventedMassKg,totalMassKg,
  priorSeveredMassKg:priorSevered,
  accountedMassKg:priorSevered+
   fragments.reduce((a,f)=>a+f.massKg,0)+
   remainderMassKg+ventedMassKg};
}
function severPair(a,b,planeId,body,opts={}){
 const pos=vec(body?.position,[0,0,0]),vel=vec(body?.velocity,[0,0,0]),
  omega=vec(body?.angularVelocity,[0,0,0]),
  axis=unit(vec(body?.axis,[0,1,0]));
 const sep=fin(opts.separationMps,2.5);
 const mA=a.massKg+Math.max(0,fin(opts.propellantAKg)),
  mB=b.massKg+Math.max(0,fin(opts.propellantBKg));
 const hullA=opts.hullA||a.kind,hullB=opts.hullB||b.kind;
 const mk=(asm,mass,sign,hullId)=>makeBody({
  id:asm.id+'-body',kind:asm.kind,sourceAssembly:asm.kind,
  planeId,hullId,massKg:mass,
  position:add(pos,scale(axis,sign*1.2)),
  /* sep229b: relative speed is sep exactly (was 2*sep: stated
   * 2.5 m/s delivered 5.0 m/s instantly). Momentum still zero
   * about the inherited velocity. Visual pose must come from
   * pose229b/separationPoseAt(age), which starts at the
   * inherited velocity and delivers this impulse over the
   * pusher stroke; fragment.velocity is the post-stroke state
   * for stepBody physics. */
  velocity:add(vel,scale(axis,sign*sep*(sign>0?mB:mA)/(mA+mB))),
  angularVelocity:omega,axis,assembly:asm,
  interior:(planeById(planeId)||{}).interior});
 const fa=mk(a,mA,1,hullA),fb=mk(b,mB,-1,hullB);
 for(const asm of [a,b])
  asm.severedPlanes=[...(asm.severedPlanes||[]),planeId];
 const pose229b=createSeparationPose({kind:planeId,
  separationMps:sep,strokeS:opts.strokeS,
  position:pos,velocity:vel,angularVelocity:omega,axis,
  bodies:[{id:fa.id,massKg:mA,offsetM:scale(axis,1.2),
    inertiaKgM2:fa.inertiaKgM2,pusherOffsetM:scale(axis,-1.2)},
   {id:fb.id,massKg:mB,offsetM:scale(axis,-1.2),
    inertiaKgM2:fb.inertiaKgM2,pusherOffsetM:scale(axis,1.2)}]});
 fa.pose229b=pose229b;fb.pose229b=pose229b;
 return {severed:true,planeId,commanded:true,
  reason:opts.reason||'commanded-separation',pose229b,
  fragments:[fa,fb],remainder:null,ventedMassKg:0,
  totalMassKg:mA+mB,accountedMassKg:fa.massKg+fb.massKg,
  clearance:clearanceForSeparation(
   planeId==='trunk-capsule'?'trunk-capsule':
   planeId==='capsule-service'?'capsule-service':'stage-separation',
   {separationM:2.4})};
}
function clearanceForSeparation(pairId,opts={}){
 if(!AC)return null;
 const c=AC.separationClearance(pairId,opts);
 if(!c)return null;
 const closing=Math.max(0,fin(opts.closingMps));
 return {...c,closingMps:closing,
  timeToContactS:closing>0&&c.clearanceM>0?c.clearanceM/closing:null,
  safe:c.clear&&!(closing>0&&c.clearanceM/closing<1)};
}
function solveContact(a,b,opts={}){
 const pairId=opts.pairId;
 const sep=opts.separationM!=null?opts.separationM:
  Math.max(0,norm([b.position[0]-a.position[0],
   b.position[1]-a.position[1],b.position[2]-a.position[2]])-
   (a.radiusM+b.radiusM));
 const clear=pairId?clearanceForSeparation(pairId,
  {separationM:sep,lateralM:opts.lateralM,tiltDeg:opts.tiltDeg}):
  {clearanceM:sep,clear:sep>0,recontact:sep<=0};
 const rel=[b.velocity[0]-a.velocity[0],b.velocity[1]-a.velocity[1],
  b.velocity[2]-a.velocity[2]];
 const axis=unit(vec(opts.axis,[0,1,0]));
 const closing=-(rel[0]*axis[0]+rel[1]*axis[1]+rel[2]*axis[2]);
 const contact=clear.clearanceM<=0;
 let impulseNs=0;
 if(contact&&closing>0){
  const e=clamp(fin(opts.restitution,0.12),0,0.9);
  const mu=a.massKg*b.massKg/Math.max(1,a.massKg+b.massKg);
  impulseNs=mu*closing*(1+e);
  const dvA=scale(axis,-impulseNs/Math.max(1,a.massKg)),
   dvB=scale(axis,impulseNs/Math.max(1,b.massKg));
  a.velocity=add(a.velocity,dvA);b.velocity=add(b.velocity,dvB);
  const spin=impulseNs*0.05;
  a.angularVelocity=add(a.angularVelocity,
   scale(cross(axis,[1,0,0]),spin/Math.max(1,a.inertiaKgM2)));
  b.angularVelocity=add(b.angularVelocity,
   scale(cross(axis,[1,0,0]),-spin/Math.max(1,b.inertiaKgM2)));
  for(const f of [a,b]){f.deformation=clamp(f.deformation+
   closing/220,0,1);f.events.push({type:'recontact',closingMps:closing});}
 }
 return {contact,recontact:contact,clearanceM:clear.clearanceM,
  closingMps:closing,impulseNs,pair:pairId||null};
}
function legContact(body,opts={}){
 const leg=AC?AC.hullById('leg'):null;
 const deployed=opts.deployed!==false;
 const halfY=leg?(deployed?leg.deployedHalf[1]:leg.half[1]):3.2;
 const footAltM=body.position[1]-halfY-fin(opts.coreBaseOffsetM,0);
 const sink=Math.max(0,-body.velocity[1]);
 const contact=footAltM<=0;
 const strokeM=contact?clamp(sink*sink/(2*6*G0),0,0.9):0;
 return {contact,footAltM,strokeM,deployed,
  loadPerLegN:contact?body.massKg*G0/4*
   (1+strokeM*4):0,
  tipOver:contact&&Math.abs(body.velocity[0])>4};
}
function createField(opts={}){
 return {fragments:[],maxFragments:Math.max(4,fin(opts.maxFragments,48)),
  budgetBytes:Math.max(16384,fin(opts.budgetBytes,262144)),
  bytesPerFragment:4096,mergedMassKg:0,mergedCount:0,
  ventedMassKg:0,initialMassKg:0,events:[]};
}
function fieldBytes(f){return f.fragments.filter(x=>
 x.state!=='merged').length*f.bytesPerFragment;}
function addToField(field,bodies,opts={}){
 for(const b of bodies||[]){
  if(!b)continue;
  field.fragments.push(b);field.initialMassKg+=b.initialMassKg;
 }
 field.ventedMassKg+=Math.max(0,fin(opts.ventedMassKg));
 field.initialMassKg+=Math.max(0,fin(opts.ventedMassKg));
 const mergeable=()=>field.fragments
  .filter(x=>x.state==='flying'&&x.kind==='fragment')
  .sort((x,y)=>x.massKg-y.massKg);
 while(field.fragments.filter(x=>x.state!=='merged').length>
    field.maxFragments||fieldBytes(field)>field.budgetBytes){
  const cand=mergeable()[0];if(!cand)break;
  cand.state='merged';field.mergedMassKg+=cand.massKg;
  field.mergedCount++;cand.massKg=0;
  field.events.push({type:'merged-particle',id:cand.id});
 }
 return field;
}
function massAccount(field){
 let active=0,resting=0,floating=0,burned=0,ablated=0;
 for(const f of field.fragments){
  ablated+=f.ablatedMassKg;
  if(f.state==='resting')resting+=f.massKg;
  else if(f.state==='floating')floating+=f.massKg;
  else if(f.state==='burned')burned+=f.massKg;
  else if(f.state==='flying')active+=f.massKg;
 }
 const accounted=active+resting+floating+burned+ablated+
  field.mergedMassKg+field.ventedMassKg;
 return {initialMassKg:field.initialMassKg,accountedMassKg:accounted,
  activeMassKg:active,restingMassKg:resting,floatingMassKg:floating,
  burnedMassKg:burned,ablatedMassKg:ablated,
  mergedMassKg:field.mergedMassKg,mergedCount:field.mergedCount,
  ventedMassKg:field.ventedMassKg,
  errorKg:accounted-field.initialMassKg,
  fragments:field.fragments.filter(f=>f.state!=='merged').length,
  bytes:fieldBytes(field),budgetBytes:field.budgetBytes};
}
function densityAt(altM){return 1.225*Math.exp(-Math.max(0,altM)/8500);}
function gravityAt(altM){const r=R_EARTH+Math.max(-1000,altM);
 return MU/(r*r);}
function stepBody(f,dt,env={}){
 if(!f||f.state==='merged'||f.state==='burned')return f;
 dt=clamp(fin(dt),0,60);if(!(dt>0))return f;
 const surface=env.surface||'ground';
 const surfAlt=fin(env.surfaceAltM,0);
 const restAlt=surfAlt+f.radiusM;
 const speed=norm(f.velocity);
 const steps=Math.max(1,Math.min(200,
  Math.ceil(dt/Math.max(0.002,Math.min(0.05,
   f.radiusM/Math.max(1,speed))))));
 const h=dt/steps;
 for(let s=0;s<steps;s++){
  const alt=f.position[1]-surfAlt;
  const rho=env.densityKgM3!=null?Math.max(0,fin(env.densityKgM3)):
   densityAt(alt);
  const wind=vec(env.windMps,[0,0,0]);
  const rel=[f.velocity[0]-wind[0],f.velocity[1]-wind[1],
   f.velocity[2]-wind[2]];
  const relSpeed=norm(rel);
  const dragK=0.5*rho*relSpeed*f.cd*f.areaM2/Math.max(1,f.massKg);
  let ax=-dragK*rel[0],ay=-gravityAt(alt)-dragK*rel[1],
   az=-dragK*rel[2];
  const inWater=surface==='water'&&alt<f.radiusM;
  if(inWater){
   const draft=f.kind==='capsule'?0.35:0.8;
   const submerged=clamp((f.radiusM-alt)/(2*f.radiusM),0,1);
   ay+=Math.min(3*gravityAt(alt),gravityAt(alt)*submerged/draft)
    -f.velocity[1]*1.4;
   ax+=-f.velocity[0]*0.8;az+=-f.velocity[2]*0.8;
  }
  if(f.state==='resting'&&surface==='ground'){
   f.velocity=[f.velocity[0]*Math.exp(-h*4),0,
    f.velocity[2]*Math.exp(-h*4)];
   f.angularVelocity=scale(f.angularVelocity,Math.exp(-h*3));
   f.position[1]=restAlt-f.crushM;
  }else{
   f.velocity=[f.velocity[0]+ax*h,f.velocity[1]+ay*h,
    f.velocity[2]+az*h];
   f.position=add(f.position,scale(f.velocity,h));
   const spin=norm(f.angularVelocity);
   if(spin>0){
    f.axis=unit(add(f.axis,scale(cross(f.angularVelocity,f.axis),h)));
    if(rho>1e-4)f.angularVelocity=scale(f.angularVelocity,
     Math.exp(-h*rho*2));
   }
  }
  const heat=C?C.heatFluxWm2(rho,relSpeed,f.radiusM):0;
  f.heatDoseJm2+=Math.max(0,heat-1500)*h;
  if(f.assembly&&C)C.stepAssembly(f.assembly,{
   altitudeM:alt,densityKgM3:rho,speedMps:relSpeed,
   orientation:f.kind==='capsule'?'shield':'tumbling',
   contact:f.contactAgeS>0,waterContact:inWater,
   verticalSpeedMps:f.velocity[1]},h);
  const comp=f.assembly?(f.assembly.byId.fragment||
   f.assembly.byId.shell||f.assembly.byId.tank||
   f.assembly.byId.structure):null;
  if(comp){f.temperatureK=comp.temperatureK;f.char=comp.char;
   f.glow=comp.glow;}
  f.cap.char=clamp(Math.max(f.char,
   f.heatDoseJm2/8e6),0,1);
  f.cap.glow=clamp((f.temperatureK-760)/1250,0,1)*
   clamp(heat/90000,0,1);
  if(heat>2e5&&f.massKg>0){
   const dm=Math.min(f.massKg*0.5,
    heat*f.areaM2*h/2.5e7); 
   f.massKg-=dm;f.ablatedMassKg+=dm;
  }
  if((f.massKg<=0.05*f.initialMassKg&&heat>5e4)||
     (f.kind==='fragment'&&comp&&comp.destroyed&&
      f.temperatureK>=comp.failK&&heat>2e4)){
   f.ablatedMassKg+=f.massKg;f.massKg=0;f.state='burned';
   f.events.push({type:'burned',altitudeM:alt});
   break;
  }
  if(surface==='ground'&&f.position[1]<=restAlt-f.crushM&&
     f.velocity[1]<=0.5){
   const impact=Math.max(0,-f.velocity[1]);
   if(f.state!=='resting'){
    const energy=0.5*f.massKg*impact*impact;
    f.crushM=clamp(impact*impact/(2*40*G0),0,f.radiusM*0.6);
    f.deformation=clamp(Math.max(f.deformation,
     impact/160),0,1);
    f.events.push({type:'ground-impact',impactMps:impact,
     energyJ:energy,crushM:f.crushM});
    if(f.assembly&&C)C.stepAssembly(f.assembly,{
     altitudeM:0,densityKgM3:rho,speedMps:impact,
     orientation:'tumbling',contact:true,
     verticalSpeedMps:-impact},Math.min(0.5,h*10));
   }
   f.position[1]=restAlt-f.crushM; 
   if(impact>9){f.velocity[1]=impact*0.08; 
    f.velocity[0]*=0.6;f.velocity[2]*=0.6;f.state='flying';}
   else{f.velocity[1]=0;f.state='resting';f.surface='ground';
    f.contactAgeS+=h;}
  }else if(surface==='water'&&alt<f.radiusM){
   if(f.contactAgeS===0)f.events.push({type:'splash',
    impactMps:Math.max(0,-f.velocity[1])});
   f.contactAgeS+=h;f.surface='water';
   if(f.position[1]<surfAlt-f.radiusM)
    f.position[1]=surfAlt-f.radiusM; 
   const settled=Math.abs(f.velocity[1])<0.6&&f.contactAgeS>1;
   if(settled){
    f.state=f.kind==='capsule'?'floating':'resting';
    f.floating=f.kind==='capsule';
   }
   if(f.kind==='capsule'){
    f.canopyCollapse=clamp(1-Math.exp(
     -Math.max(0,f.contactAgeS-1)/2.5),0,1);
    f.lineSlack=f.canopyCollapse;
    if(f.assembly){f.assembly.canopyCollapse=f.canopyCollapse;
     f.assembly.floating=f.floating;}
   }
  }else if(f.state!=='resting'){f.contactAgeS=0;}
 }
 return f;
}
function stepField(field,dt,envFn){
 for(const f of field.fragments){
  if(f.state==='merged'||f.state==='burned')continue;
  stepBody(f,dt,typeof envFn==='function'?envFn(f):envFn||{});
 }
 return massAccount(field);
}
/* sep229b separation posing (owner: stall teleport, module
 * separation unseen, all stages smooth continuous, no sudden
 * direction). One analytic solver for every separation:
 * Heavy side cores, centre core/stage-2, Dragon/stage-2,
 * trunk/capsule, capsule/service.
 *
 * Faults this replaces (audit):
 *  - severPair delivered relative speed 2x the stated value as
 *    an instant velocity jump at +-1.2 m (fixed above).
 *  - sever() fragment spin impulse/mass*40 (24 rad/s for a
 *    10 kg fragment) in one frame (fixed above).
 *  - app.js lcCorePose lateral scale (4.27+0.35*min(age,60))/
 *    4.27*clamp(alt/3000): drift stalls at 60 s, then REVERSES
 *    inward as altitude falls below 3 km. universe-heavy.js
 *    sideCoreLateralOffsetM() is the monotonic replacement.
 *  - lunx-model stage2SeparationDist is smooth in distance but
 *    has no tip-off/angular state and retires (visible=false)
 *    in one frame at 240 s/240 m.
 *
 * Model: bodies start EXACTLY at their attached CG offsets
 * with inherited velocity v + omega x offset and inherited
 * omega (no teleport, no velocity jump). A pusher delivers
 * impulse J = mu * separationMps (mu = reduced mass, so
 * momentum is conserved and relative speed ends at exactly
 * separationMps) over a finite stroke with raised-cosine
 * force F(t) = J*(pi/2T)*sin(pi t/T): F(0)=F(T)=0, so
 * acceleration is C0 and velocity/position are C1/C2 — drift
 * visibly grows from 0, never snaps, never reverses.
 * Tip-off is physics, not decoration: delta-omega_i =
 * (pusherOffset_i x (+-J*d)) / I_i, delivered with the same
 * force profile. Pose at any age is a closed form (no frame
 * stepping, no frame-rate dependence, no stall accumulation):
 *   f(u) = (1-cos(pi u))/2          impulse fraction, u=t/T
 *   g(t) = t/2 - T sin(pi t/T)/(2pi)  (t<T);  t - T/2 (t>=T)
 *   pos_i = pos0_i + v0_i t + dv_i g(t) + 0.5 a_common t^2
 *   vel_i = v0_i + dv_i f(t/T) + a_common t
 *   omega_i = omega0 + domega_i f(t/T)
 * Orientation quaternion is exp of the integrated rotation
 * vector phi = omega0 t + domega_i g(t); exact when omega0 is
 * parallel to domega_i or either is zero (the normal case:
 * stack omega ~0 at separation), otherwise a small-angle
 * approximation whose error is O(|omega0 x domega| t^2) and
 * is stated, not hidden. Profiles are estimated model values,
 * not manufacturer specifications. */
const SEPARATION_PROFILES229b={
 'side-core':{separationMps:1.6,strokeS:0.8,
  note:'Heavy side core lateral pushers (estimated)'},
 'centre-stage':{separationMps:2.5,strokeS:1.0,
  note:'centre core / stage-2 axial pushers (estimated)'},
 'stage1-stage2':{separationMps:2.5,strokeS:1.0,
  note:'stage separation pushers (estimated)'},
 'dragon-stage2':{separationMps:1.2,strokeS:1.0,
  note:'Dragon disconnect drift, matches prior 1.2 m/s model'},
 'trunk-capsule':{separationMps:0.9,strokeS:0.6,
  note:'trunk jettison pushers (estimated)'},
 'capsule-service':{separationMps:0.9,strokeS:0.6,
  note:'capsule/service separation (estimated)'},
 'escape':{separationMps:12,strokeS:3.0,
  note:'SuperDraco escape pull-away (visual rate only)'}};
function _impulseFraction229b(ageS,strokeS){
 if(!(ageS>0))return 0;
 if(ageS>=strokeS)return 1;
 return (1-Math.cos(Math.PI*ageS/strokeS))/2;}
function _impulseIntegral229b(ageS,strokeS){
 if(!(ageS>0))return 0;
 if(ageS>=strokeS)return ageS-strokeS/2;
 return ageS/2-strokeS*Math.sin(Math.PI*ageS/strokeS)/(2*Math.PI);}
function _quatFromRotVec229b(phi){
 const th=norm(phi);
 if(!(th>1e-12))return [0,0,0,1];
 const s=Math.sin(th/2)/th;
 return [phi[0]*s,phi[1]*s,phi[2]*s,Math.cos(th/2)];}
function _quatMul229b(a,b){return [
 a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
 a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
 a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
 a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];}
function createSeparationPose(opts={}){
 const prof=SEPARATION_PROFILES229b[opts.kind]||{};
 const sep=Math.max(0,fin(opts.separationMps,
  prof.separationMps!=null?prof.separationMps:1.2));
 const strokeS=Math.max(0.05,fin(opts.strokeS,
  prof.strokeS!=null?prof.strokeS:0.8));
 const pos=vec(opts.position,[0,0,0]),
  vel=vec(opts.velocity,[0,0,0]),
  omega=vec(opts.angularVelocity,[0,0,0]),
  dir=unit(vec(opts.direction||opts.axis,[0,1,0])),
  accel=vec(opts.commonAccelMps2,[0,0,0]);
 const input=(opts.bodies||[]).slice(0,2);
 if(input.length!==2)throw new Error(
  'createSeparationPose: exactly two bodies required');
 const masses=input.map(b=>Math.max(1,fin(b.massKg,1)));
 const mu=masses[0]*masses[1]/(masses[0]+masses[1]);
 const J=mu*sep; /* N s; peak force J*pi/(2*strokeS) */
 const bodies=input.map((b,i)=>{
  const sign=i===0?1:-1;
  const offset=vec(b.offsetM,[0,0,0]);
  const dv=scale(dir,sign*J/masses[i]);
  const pusher=vec(b.pusherOffsetM,[0,0,0]);
  const inertia=Math.max(1e-6,fin(b.inertiaKgM2,
   masses[i]*10));
  let domega=scale(cross(pusher,scale(dir,sign*J)),1/inertia);
  const dm=norm(domega);
  if(dm>0.5)domega=scale(domega,0.5/dm); /* hard tip-off cap */
  return {id:b.id||('body-'+i),massKg:masses[i],sign,
   offsetM:offset,position0:add(pos,offset),
   velocity0:add(vel,cross(omega,offset)),
   deltaVMps:dv,deltaOmegaRadS:domega,inertiaKgM2:inertia,
   quaternion0:Array.isArray(b.quaternion)&&
    b.quaternion.length===4?b.quaternion.map(x=>fin(x)):[0,0,0,1]};});
 return {kind:opts.kind||'separation',separationMps:sep,
  strokeS,impulseNs:J,peakForceN:J*Math.PI/(2*strokeS),
  direction:dir,commonAccelMps2:accel,angularVelocity0:omega,
  bodies,initialGapM:norm([bodies[0].position0[0]-
   bodies[1].position0[0],bodies[0].position0[1]-
   bodies[1].position0[1],bodies[0].position0[2]-
   bodies[1].position0[2]]),
  profileNote:prof.note||'caller-supplied separation rate'};
}
function separationPoseAt(state,ageS){
 const t=Math.max(0,fin(ageS));
 const f=_impulseFraction229b(t,state.strokeS),
  g=_impulseIntegral229b(t,state.strokeS);
 const forceN=t>0&&t<state.strokeS?
  state.impulseNs*(Math.PI/(2*state.strokeS))*
   Math.sin(Math.PI*t/state.strokeS):0;
 const bodies=state.bodies.map(b=>{
  const position=add(add(b.position0,scale(b.velocity0,t)),
   add(scale(b.deltaVMps,g),
    scale(state.commonAccelMps2,0.5*t*t)));
  const velocity=add(add(b.velocity0,scale(b.deltaVMps,f)),
   scale(state.commonAccelMps2,t));
  const angularVelocity=add(state.angularVelocity0,
   scale(b.deltaOmegaRadS,f));
  const phi=add(scale(state.angularVelocity0,t),
   scale(b.deltaOmegaRadS,g));
  return {id:b.id,massKg:b.massKg,position,velocity,
   angularVelocity,
   quaternion:_quatMul229b(
    _quatFromRotVec229b(phi),b.quaternion0),
   tipOffRad:norm(scale(b.deltaOmegaRadS,g))};});
 const rel=[bodies[0].position[0]-bodies[1].position[0],
  bodies[0].position[1]-bodies[1].position[1],
  bodies[0].position[2]-bodies[1].position[2]];
 const relVel=[bodies[0].velocity[0]-bodies[1].velocity[0],
  bodies[0].velocity[1]-bodies[1].velocity[1],
  bodies[0].velocity[2]-bodies[1].velocity[2]];
 return {ageS:t,phase:t<=0?'attached':
   t<state.strokeS?'pushing':'coast-drift',
  pusherForceN:forceN,impulseFraction:f,bodies,
  gapM:norm(rel),driftM:norm(rel)-state.initialGapM,
  relativeSpeedMps:norm(relVel),
  separationRateMps:relVel[0]*state.direction[0]+
   relVel[1]*state.direction[1]+relVel[2]*state.direction[2]};
}
/* Continuity audit over sampled poses [{t,position,velocity}]:
 * the owner faults as numbers — teleport = position jump not
 * explained by velocity*dt; sudden direction = velocity
 * direction cosine < 0 between samples; stall = zero motion
 * while speed is nonzero. Pure, for tests and log evidence. */
function auditPoseContinuity229b(samples){
 const list=(samples||[]).filter(s=>s&&
  Array.isArray(s.position)&&Number.isFinite(s.t));
 let maxTeleportM=0,maxJumpM=0,minDirCos=1,stallSamples=0,
  maxAccelMps2=0;
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i],dt=b.t-a.t;
  if(!(dt>0))continue;
  const d=[b.position[0]-a.position[0],
   b.position[1]-a.position[1],b.position[2]-a.position[2]];
  const jump=norm(d);maxJumpM=Math.max(maxJumpM,jump);
  const v=Array.isArray(a.velocity)?a.velocity:[0,0,0];
  const pred=scale(v,dt);
  maxTeleportM=Math.max(maxTeleportM,norm(
   [d[0]-pred[0],d[1]-pred[1],d[2]-pred[2]]));
  if(norm(v)>0.01&&jump<1e-9)stallSamples++;
  const vb=Array.isArray(b.velocity)?b.velocity:null;
  if(vb&&norm(v)>0.01&&norm(vb)>0.01){
   const cos=(v[0]*vb[0]+v[1]*vb[1]+v[2]*vb[2])/
    (norm(v)*norm(vb));
   minDirCos=Math.min(minDirCos,cos);
   maxAccelMps2=Math.max(maxAccelMps2,norm(
    [vb[0]-v[0],vb[1]-v[1],vb[2]-v[2]])/dt);}
 }
 return {samples:list.length,maxJumpM,maxTeleportM,
  minDirectionCos:minDirCos,stallSamples,maxAccelMps2,
  continuous:maxTeleportM<0.05&&minDirCos>0&&stallSamples===0};
}
/* deep-local-166 cap-mesh render wiring. Cut faces only exist
 * where sever/damage state says a plane opened: healthy or merely
 * commanded-separated hardware shows no cap (no decorative
 * geometry). One instanced disc geometry + one basic material =
 * one program, created at model setup and queued in pad-settle
 * warmup, so first sever compiles nothing. Colour is interior
 * material (estimated) darkened by cap char, lifted by cap glow.
 * Fragment GLB nodes are still not reparented: summary caps sit
 * on the resident remainder at the 164 plane station; body caps
 * sit on the sever body position the caller supplies. */
function capColour(interior,char,glow){
 const s=String(interior||'');
 const base=/tank|propellant/.test(s)?[.62,.66,.70]:
  /shield|bondline/.test(s)?[.30,.24,.20]:
  /solar|photovoltaic/.test(s)?[.16,.24,.52]:
  /nose|docking/.test(s)?[.55,.55,.58]:[.48,.50,.54];
 const c=clamp(fin(char),0,1),g=clamp(fin(glow),0,1);
 return base.map((v,i)=>clamp(v*(1-.85*c)+
  g*(i===0?1:i===1?.36:.08),0,1));
}
function capRenderState(bodies){
 const out=[];
 for(const f of bodies||[]){
  if(!f||!f.cap||!f.cap.capped)continue;
  if(f.state==='burned'||f.state==='merged')continue;
  out.push({id:f.id,planeId:f.planeId||null,kind:f.kind,
   radiusM:Math.sqrt(Math.max(.01,fin(f.cap.areaM2,1))/Math.PI),
   char:clamp(fin(f.cap.char),0,1),glow:clamp(fin(f.cap.glow),0,1),
   interiorMaterial:f.cap.interiorMaterial,
   colour:capColour(f.cap.interiorMaterial,f.cap.char,f.cap.glow),
   position:vec(f.position,[0,0,0]),axis:unit(vec(f.axis,[0,1,0])),
   anchor:null,offsetY:0,kindLabel:'estimated interior'});
 }
 return out;
}
/* Remainder caps from live component summaries (the render path
 * input). A plane caps only when its component is destroyed,
 * ruptured, or detached at sever-class damage (>=0.72, the 153
 * detach threshold): normal stage/trunk separation stays clean.
 * offsetY is metres along the stack axis from the lunx anchor
 * (centre L.s1+1, stage2 L.s2, capsule L.s2+20.3; 164 stations). */
const CAP_ANCHOR={core:['center',1],stage2:['stage2',41.9],
 trunk:['capsule',62.2],capsule:['capsule',62.2],
 service:['capsule',62.2]};
function capsFromSummaries(summaries){
 const out=[];if(!summaries)return out;
 const byKind={core:summaries.center||summaries.core,
  stage2:summaries.stage2,trunk:summaries.trunk,
  capsule:summaries.capsule,service:summaries.service};
 for(const p of FAILURE_PLANES){
  const sum=byKind[p.assembly];if(!sum||!Array.isArray(sum.components))
   continue;
  const c=sum.components.find(x=>x.id===p.componentId);
  if(!c)continue;
  const opened=c.destroyed||c.ruptured||
   (c.detached&&fin(c.damage)>=0.72);
  if(!opened)continue;
  const hull=AC?AC.hullById(p.hullId):null;
  const plane=AC&&p.plane?AC.PLANES.find(x=>x.id===p.plane):null;
  const stationY=plane&&plane.y!=null?plane.y:
   hull?(hull.center?hull.center[1]:hull.b[1]):0;
  const [anchor,baseY]=CAP_ANCHOR[p.assembly];
  out.push({id:'cap-'+p.id,planeId:p.id,kind:p.assembly,
   radiusM:hull?(hull.r||Math.hypot(hull.half[0],hull.half[2])):.5,
   char:clamp(fin(c.char),0,1),glow:clamp(fin(c.glow),0,1),
   interiorMaterial:p.interior,
   colour:capColour(p.interior,c.char,c.glow),
   position:null,axis:[0,1,0],anchor,offsetY:stationY-baseY,
   stationY,kindLabel:'estimated interior'});
 }
 return out;
}
function createCapRig(T,capacity){
 if(!T||!T.InstancedMesh||!T.CircleGeometry||!T.MeshBasicMaterial)
  return null;
 const cap=Math.max(1,Math.min(96,fin(capacity,48)));
 const geo=new T.CircleGeometry(1,24);
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,
  toneMapped:false});
 mat.customProgramCacheKey=()=>'sever-cap-family-shared-166';
 const mesh=new T.InstancedMesh(geo,mat,cap);
 mesh.name='sever cut caps (instanced, one program)';
 mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
 if(mesh.instanceMatrix)mesh.instanceMatrix.setUsage?.(
  T.DynamicDrawUsage);
 return {mesh,capacity:cap,precompileObjects:[mesh],
  budget:{programs:1,geometries:1,materials:1,capacity:cap,
   cacheKey:'sever-cap-family-shared-166',fpsClaim:null}};
}
function updateCapRig(rig,caps,anchors,T){
 if(!rig||!rig.mesh)return {instances:0,visible:false};
 const list=(caps||[]).slice(0,rig.capacity);
 let n=0;
 const dummy=T&&T.Object3D?new T.Object3D():null;
 for(const cap of list){
  let pos=cap.position,axis=cap.axis||[0,1,0],quat=null;
  if(cap.anchor){
   const a=anchors&&anchors[cap.anchor];
   if(!a||!a.position)continue;
   const ap=a.position;
   axis=[0,1,0];
   if(a.quaternion&&T&&T.Vector3){
    const v=new T.Vector3(0,1,0).applyQuaternion(a.quaternion);
    axis=[v.x,v.y,v.z];}
   pos=[ap.x+axis[0]*cap.offsetY,ap.y+axis[1]*cap.offsetY,
    ap.z+axis[2]*cap.offsetY];
   quat=a.quaternion||null;
  }
  if(!pos||!dummy)continue;
  dummy.position.set(pos[0],pos[1],pos[2]);
  if(T.Quaternion&&T.Vector3){
   dummy.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),
    new T.Vector3(axis[0],axis[1],axis[2]).normalize());
  }else if(quat&&dummy.quaternion.copy)dummy.quaternion.copy(quat);
  dummy.scale.set(cap.radiusM,cap.radiusM,1);
  dummy.updateMatrix();
  rig.mesh.setMatrixAt(n,dummy.matrix);
  if(rig.mesh.setColorAt&&T.Color)
   rig.mesh.setColorAt(n,new T.Color(cap.colour[0],
    cap.colour[1],cap.colour[2]));
  n++;
 }
 rig.mesh.count=n;rig.mesh.visible=n>0;
 if(rig.mesh.instanceMatrix)rig.mesh.instanceMatrix.needsUpdate=true;
 if(rig.mesh.instanceColor)rig.mesh.instanceColor.needsUpdate=true;
 return {instances:n,visible:n>0,budget:rig.budget};
}
function capBudgetReport(){
 return {programs:1,geometries:1,materials:1,capacity:48,
  cacheKey:'sever-cap-family-shared-166',route:'pad-settle',
  fpsClaim:null,
  policy:'one instanced disc family; caps only where sever/'+
   'damage state opened a plane; no new program after pad settle'};
}
function report(){
 return {planes:FAILURE_PLANES.length,
  planeIds:FAILURE_PLANES.map(p=>p.id),
  hulls:AC?AC.HULLS.length:0,pairs:AC?AC.PAIRS.length:0,
  capRig:capBudgetReport(),
  policy:'sever on integrity/rupture/temperature thresholds; '+
   'fragments inherit v/omega/mass/inertia; gravity/drag/heating/'+
   'contact decide fall/burn/impact/float; cut caps watertight '+
   'with interior material, rendered as one instanced cap family '+
   'precompiled at pad settle; debris residency-bounded with mass '+
   'accounted; own code, Sculta/FlightGear GPL not copied'};
}
const api={FAILURE_PLANES,planeById,integrity,evaluateSever,sever,
 severPair,clearanceForSeparation,solveContact,legContact,
 SEPARATION_PROFILES229b,createSeparationPose,separationPoseAt,
 auditPoseContinuity229b,
 createField,addToField,stepBody,stepField,massAccount,
 densityAt,gravityAt,report,capColour,capRenderState,
 capsFromSummaries,createCapRig,updateCapRig,capBudgetReport};
root.UniverseSeverDebris=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
