/* deep-local-162 — cutaway/inspection inside the live Simulation
 * flight (Simulation only). Same spacecraft, clock and camera: a
 * clipping plane + component isolation over the actual GLB parts
 * reveal tanks, feed lines, Merlin turbopump/chamber, Draco and
 * SuperDraco pods, trunk, heat-shield layers and the parachute
 * bay. Propellant levels fall with spine/solver consumption;
 * temperature/damage colour, char, deformation and severed lines
 * read ComponentState. Authored GLB parts are solid and labelled
 * known; every internal is translucent and labelled inferred —
 * never presented as real SpaceX internals.
 * Attribution: known-vs-inferred geometry, component isolation
 * and claim labelling adapt ideas from Visualize (MIT licence).
 * No Visualize code imported; geometry/physics are Universe's. */
(function(root){
'use strict';
const fin=(x,d=null)=>Number.isFinite(x)?x:d;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,fin(x,lo)));
const clamp01=x=>clamp(x,0,1);
const LABEL='Cutaway — translucent internals are inferred, not real SpaceX internals';
/* Temperature colour ramp (K): cold structure to white-hot.
 * Char darkens toward black; damage desaturates toward grey. */
const RAMP=[[250,.16,.34,.72],[400,.10,.62,.66],[650,.42,.78,.30],
 [900,.96,.78,.18],[1300,.98,.42,.10],[1900,1,.86,.62]];
function temperatureColour(k,char,damage){
 const t=clamp(fin(k,290),200,2400);let a=RAMP[0],b=RAMP[RAMP.length-1];
 for(let i=1;i<RAMP.length;i++)if(t<=RAMP[i][0]){a=RAMP[i-1];b=RAMP[i];break;}
 const f=b[0]>a[0]?clamp01((t-a[0])/(b[0]-a[0])):0;
 const grey=.45,d=clamp01(fin(damage,0))*.45,c=clamp01(fin(char,0));
 return [1,2,3].map(i=>{
  const v=a[i]+(b[i]-a[i])*f;
  return clamp01((v+(grey-v)*d)*(1-.82*c));});
}
/* Propellant levels from solver consumption only. Capacities are
 * the solver's (Falcon VEHICLE / spine onboard); unknown kg or
 * capacity = fraction null, labelled unknown, never invented. */
function level(kg,capacityKg){
 const k=fin(kg),cap=fin(capacityKg);
 if(k==null||!(cap>0))return{kg:k,capacityKg:cap,fraction:null,kind:'unknown'};
 return{kg:Math.max(0,k),capacityKg:cap,
  fraction:clamp01(k/cap),kind:'observed'};
}
function propellantLevels(input){
 const i=input||{},p=i.propellant||{};
 const cap=i.capacities||{};
 return{
  centre:level(p.centreKg??p.stage1Kg,cap.stage1Kg),
  side:level(p.sideKg,cap.stage1Kg),
  stage2:level(p.stage2Kg,cap.stage2Kg),
  capsule:level(i.capsuleFuelKg,cap.capsuleKg)};
}
/* Inferred internals catalogue. Vehicle-local metres, +Y along
 * the stack axis from each assembly anchor; dimensions are
 * simulator estimates from public vehicle size, labelled
 * inferred. componentId names the ComponentState that colours
 * and damages the part; liquid names the propellant level that
 * fills it. */
const INFERRED=[
 /* laneC240: translucent shell outlines per assembly — the
    ghosted GLB shell alone (opacity .16, clipped) read as
    "rocket missing" with floating spheres (proof240). These
    keep the vehicle silhouette in place around its internals. */
 {assembly:'centre',id:'centre-shell-outline',label:'Core shell outline (inferred)',
  shape:'shell',componentId:'structure',y0:0,y1:41,r:1.86},
 {assembly:'stage2',id:'stage2-shell-outline',label:'Stage 2 shell outline (inferred)',
  shape:'shell',componentId:'structure',y0:-6,y1:12,r:1.86},
 {assembly:'capsule',id:'capsule-shell-outline',label:'Dragon shell outline (inferred)',
  shape:'shell',componentId:'structure',y0:-4.2,y1:4.4,r:1.92},
 {assembly:'centre',id:'core-lox-tank',label:'Core LOX tank (inferred)',
  shape:'tank',componentId:'tank',liquid:'centre',fluid:'lox',
  y0:14,y1:36,r:1.62},
 {assembly:'centre',id:'core-rp1-tank',label:'Core RP-1 tank (inferred)',
  shape:'tank',componentId:'tank',liquid:'centre',fluid:'rp1',
  y0:3,y1:13,r:1.62},
 {assembly:'centre',id:'core-feed-line',label:'Core feed line (inferred)',
  shape:'line',componentId:'feed',y0:.6,y1:14,r:.22},
 {assembly:'centre',id:'merlin-internals',
  label:'Merlin turbopump + chamber x9 (inferred)',shape:'pods',
  componentId:'merlin-1',count:9,ringR:1.08,y:.9,r:.34},
 {assembly:'stage2',id:'stage2-lox-tank',label:'Stage 2 LOX tank (inferred)',
  shape:'tank',componentId:'tank',liquid:'stage2',fluid:'lox',
  y0:2,y1:8.4,r:1.62},
 {assembly:'stage2',id:'stage2-rp1-tank',label:'Stage 2 RP-1 tank (inferred)',
  shape:'tank',componentId:'tank',liquid:'stage2',fluid:'rp1',
  y0:-3.4,y1:1.4,r:1.62},
 {assembly:'stage2',id:'stage2-feed-line',label:'Stage 2 feed line (inferred)',
  shape:'line',componentId:'feed',y0:-5.6,y1:2,r:.18},
 {assembly:'stage2',id:'mvac-internals',
  label:'MVac turbopump + chamber (inferred)',shape:'pod',
  componentId:'mvac',y:-5.2,r:.5},
 {assembly:'trunk',id:'trunk-interior',label:'Trunk interior (inferred)',
  shape:'tank',componentId:'structure',y0:-6.4,y1:-3.2,r:1.55},
 {assembly:'capsule',id:'shield-layer-pica',
  label:'Heat shield PICA layer (inferred)',shape:'disc',
  componentId:'heat-shield',y:-2.72,r:1.85,layer:0},
 {assembly:'capsule',id:'shield-layer-tile',
  label:'Heat shield tile layer (inferred)',shape:'disc',
  componentId:'heat-shield',y:-2.56,r:1.8,layer:1},
 {assembly:'capsule',id:'shield-layer-structure',
  label:'Heat shield structure layer (inferred)',shape:'disc',
  componentId:'heat-shield',y:-2.4,r:1.72,layer:2},
 {assembly:'capsule',id:'capsule-propellant-tanks',
  label:'Dragon propellant tanks x4 (inferred)',shape:'spheres',
  componentId:'feed',liquid:'capsule',fluid:'hypergolic',
  count:4,ringR:1.05,y:-.9,r:.56},
 {assembly:'capsule',id:'capsule-feed-lines',
  label:'Dragon feed lines (inferred)',shape:'line',
  componentId:'feed',y0:-.9,y1:1.1,r:.12},
 {assembly:'capsule',id:'draco-pods',
  label:'Draco pods x4 quads (inferred)',shape:'pods',
  componentId:'quad1_draco_axial_aft',count:4,ringR:1.72,y:.7,r:.3},
 {assembly:'capsule',id:'superdraco-pods',
  label:'SuperDraco pods x4 quads (inferred)',shape:'pods',
  componentId:'quad1_superdraco_a',count:4,ringR:1.78,y:-.4,r:.42},
 {assembly:'capsule',id:'chute-bay',
  label:'Parachute bay + mortars (inferred)',shape:'box',
  componentId:'parachute-compartment',y:2.15,r:.95},
 {assembly:'capsule',id:'packed-canopies',
  label:'Packed drogue + main canopies (inferred)',shape:'spheres',
  componentId:'mains',count:3,ringR:.55,y:2.15,r:.42}];
const FLUID_COLOUR={lox:[.55,.78,1],rp1:[.98,.62,.16],
 hypergolic:[.72,.5,.98]};
function componentMap(summaries,spineComponents){
 const map={};
 /* Spine ComponentState[] shape (159): assemblyId on each row. */
 if(Array.isArray(spineComponents))
  for(const c of spineComponents)
   if(c&&c.assemblyId&&c.id)map[c.assemblyId+':'+c.id]=c;
 if(!summaries||typeof summaries!=='object')return map;
 for(const[key,sum]of Object.entries(summaries)){
  if(key==='center'&&summaries.centre)continue;
  if(!sum||!Array.isArray(sum.components))continue;
  for(const c of sum.components)map[key+':'+c.id]=c;
 }
 return map;
}
function partState(base,c,levels,selectedId){
 const damage=clamp01(fin(c?.damage,0)),char=clamp01(fin(c?.char,0));
 const severed=!!(c&&(c.ruptured||damage>=.85))&&
  (base.id.includes('feed')||base.componentId==='feed');
 const lvl=base.liquid?levels[base.liquid]:null;
 const selected=selectedId!=null&&
  (selectedId===base.id||selectedId===base.assembly+':'+base.componentId);
 return{...base,
  geometry:base.geometry||'inferred',
  claimKind:base.geometry==='known-glb'?'observed':'illustrative',
  labelKind:base.geometry==='known-glb'?'known':'inferred',
  temperatureK:fin(c?.temperatureK),
  damage,char,deformation:clamp01(fin(c?.deformation,0)),
  glow:clamp01(fin(c?.glow,0)),
  detached:!!c?.detached,destroyed:!!c?.destroyed,
  ruptured:!!c?.ruptured,shutdown:!!c?.shutdown,
  severed,severGap:severed?clamp01(.25+damage*.75):0,
  propellantFraction:lvl?lvl.fraction:null,
  propellantKind:lvl?lvl.kind:null,
  colour:temperatureColour(c?.temperatureK,char,damage),
  fluidColour:base.fluid?FLUID_COLOUR[base.fluid]:null,
  selected,
  opacity:selectedId==null?(base.geometry==='known-glb'?1:.55)
   :selected?1:base.geometry==='known-glb'?.18:.12,
  visible:!(c?.detached&&c?.destroyed)};
}
/* One cutaway state from spine/component summaries + solver
 * propellant. Known parts are the authored GLB components
 * (solid); inferred parts are the catalogue above (translucent).
 * Phase/Return command are not inputs. */
function cutawayState(input){
 const i=input||{},map=componentMap(i.summaries,i.components);
 const levels=propellantLevels(i);
 const parts=[];
 for(const[key,c]of Object.entries(map)){
  const assembly=key.split(':')[0];
  parts.push(partState({assembly,id:key,componentId:c.id,
   label:(c.label||c.id)+' (authored GLB)',geometry:'known-glb',
   shape:'glb'},c,levels,i.selectedId??null));
 }
 for(const spec of INFERRED){
  const key=spec.assembly+':'+spec.componentId;
  const alt=spec.assembly==='centre'?'center:'+spec.componentId:key;
  parts.push(partState(spec,map[key]||map[alt],levels,
   i.selectedId??null));
 }
 const inferred=parts.filter(p=>p.geometry==='inferred');
 return{active:i.active!==false,label:LABEL,levels,parts,
  counts:{known:parts.length-inferred.length,
   inferred:inferred.length,
   severed:parts.filter(p=>p.severed).length,
   ruptured:parts.filter(p=>p.ruptured).length,
   destroyed:parts.filter(p=>p.destroyed).length},
  hottestK:parts.reduce((a,p)=>Math.max(a,p.temperatureK||0),0)||null,
  worstDamage:parts.reduce((a,p)=>Math.max(a,p.damage),0),
  shieldRemaining:fin(i.shieldRemaining),
  claimKind:'illustrative'};
}
/* Clipping plane in vehicle-local space: normal toward the
 * camera side (plane yaw follows the chosen drag yaw), through
 * the stack axis, keeping the far half so the near shell is cut
 * away and internals show. Drag 360: the cut follows the eye. */
function clipPlaneState(planeYaw){
 const yaw=fin(planeYaw,.7);
 return{normal:[Math.sin(yaw),0,Math.cos(yaw)],constant:0,
  keeps:'far-half',planeYaw:yaw};
}
/* View state machine: enter remembers the exact prior view
 * (mode + its preserved yaw/pitch/dist/fov object identity is
 * the caller's; here the values), exit returns it untouched.
 * Drag wraps yaw 360, pitch clamps off the pole. */
function createViewState(){
 let active=false,prior=null,yaw=.7,pitch=.18,dist=110;
 return{
  enter(priorView,view){
   if(active)return{active,prior};
   prior=priorView?{...priorView}:null;
   if(view){yaw=fin(view.yaw,yaw);pitch=clamp(fin(view.pitch,pitch),-1.45,1.45);
    dist=clamp(fin(view.dist,dist),12,600);}
   active=true;return{active,prior};
  },
  exit(){const p=prior;active=false;prior=null;
   return{active,prior:p,view:{yaw,pitch,dist}};},
  drag(dx,dy){
   if(!active||!Number.isFinite(dx)||!Number.isFinite(dy))return false;
   yaw=Math.atan2(Math.sin(yaw-dx*.009),Math.cos(yaw-dx*.009));
   pitch=clamp(pitch+dy*.009,-1.45,1.45);return true;
  },
  zoom(factor){
   if(!active||!(factor>0))return false;
   dist=clamp(dist/factor,12,600);return true;
  },
  state:()=>({active,prior:prior?{...prior}:null,yaw,pitch,dist,
   clipPlane:clipPlaneState(yaw)})
 };
}
/* Distance/angular LOD only: detail scales, physics never. */
function lodForAngularSize(projectedPx){
 const px=fin(projectedPx);
 if(px==null||px<=0||px>=300)return{detail:'full',showInternals:true,
  showLiquids:true,showPods:true};
 if(px<=50)return{detail:'far',showInternals:false,
  showLiquids:false,showPods:false};
 return{detail:'mid',showInternals:true,showLiquids:px>=110,
  showPods:px>=80};
}
function budgetReport(){
 return{programs:1,family:'cutaway-family-shared',
  reveal:'log227b bounded: <=6 new rig draws per batch, >=80ms apart, tanks/liquids first; lod.deferReveal holds new draws (chosen view unchanged)',
  geometries:'shared unit cylinder/sphere/box/disc, scaled per part',
  materials:'one translucent material clone per inferred part, same program',
  inferredParts:INFERRED.length,
  precompile:'pad-settle warmup (model precompileObjects)',
  firstUseAfterPadSettle:'unproven until device programAudit',
  fpsClaim:null};
}
/* ---- THREE rig: inferred internals only. Known GLB parts stay
 * the authored meshes; the model ghosts/clips their shell
 * materials. One shared geometry set, one material family. ---- */
function createRig(T){
 if(!T||!T.Group||!T.Mesh||!T.MeshBasicMaterial)return null;
 const cyl=T.CylinderGeometry?new T.CylinderGeometry(1,1,1,28,1,false):null;
 const sph=T.SphereGeometry?new T.SphereGeometry(1,20,14):null;
 const box=T.BoxGeometry?new T.BoxGeometry(1,1,1):null;
 if(!cyl||!sph||!box)return null;
 const group=new T.Group();group.name='cutaway inferred internals';
 group.visible=false;
 const assemblies={};
 for(const name of['centre','stage2','trunk','capsule']){
  const g=new T.Group();g.name='cutaway '+name;
  group.add(g);assemblies[name]=g;
 }
 const meshes=[];
 const mk=(spec,geo)=>{
  const material=new T.MeshBasicMaterial({transparent:true,
   opacity:.55,depthWrite:false});
  material.customProgramCacheKey=()=>'cutaway-family-shared-162';
  const mesh=new T.Mesh(geo,material);
  mesh.name=spec.label;mesh.renderOrder=6;mesh.frustumCulled=false;
  mesh.visible=false; /* log227b: revealed in bounded batches by updateRig, never all ~40 draws in the entry frame */
  mesh.userData=mesh.userData||{};
  mesh.userData.cutawayId=spec.id;
  assemblies[spec.assembly==='trunk'?'capsule':spec.assembly].add(mesh);
  meshes.push(mesh);return mesh;
 };
 for(const spec of INFERRED){
  if(spec.shape==='tank'||spec.shape==='line'||spec.shape==='disc'||spec.shape==='shell'){
   const shell=mk(spec,cyl);shell.userData.role='shell';
   if(spec.liquid){const liquid=mk(spec,cyl);
    liquid.userData.role='liquid';}
   if(spec.shape==='line'){const severed=mk(spec,cyl);
    severed.userData.role='severed';severed.visible=false;}
  }else if(spec.shape==='spheres'||spec.shape==='pods'){
   const n=spec.count||1;
   for(let k=0;k<n;k++){const m=mk(spec,spec.shape==='pods'?box:sph);
    m.userData.role='pod';m.userData.index=k;}
   if(spec.liquid)for(let k=0;k<n;k++){
    const m=mk(spec,sph);m.userData.role='liquid';m.userData.index=k;}
  }else{const m=mk(spec,box);m.userData.role='pod';}
 }
 return{group,assemblies,meshes,revealed:new Set(),lastRevealAt:-Infinity,
  precompileObjects:meshes.slice(0,4)};
}
function place(mesh,x,y,z,sx,sy,sz){
 mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
}
/* Drive the rig from one cutawayState. anchors: per-assembly
 * {position,quaternion} in the rig parent's space (supplied by
 * the model from the tracked assemblies). Liquids fill from the
 * tank bottom by solver fraction; severed feed lines split with
 * a gap; deformation squashes; char/damage colour the part. */
/* log227b bounded rig reveal: entering cutaway used to flip every
 * rig mesh visible in one frame on top of the shell-ghost material
 * swap and the scene-LOD pending storm (owner ascent log: draws
 * 342, context lost). New draws now arrive <=revealBudget per batch
 * (default 6), batches >=revealIntervalMs apart (default 80 ms),
 * tanks/discs first, then liquids, lines, pods — the inspection
 * read builds in ~0.5 s and ends identical. lod.deferReveal (low
 * fps / ascent / context restore, caller's call) holds NEW draws
 * only; already-shown internals and the chosen view stay put.
 * Leaving cutaway resets the stagger for the next entry. */
const REVEAL_RANK={shell:0,liquid:1,pod:3,severed:4};
function updateRig(rig,state,anchors,lod,nowMs){
 if(!rig)return{visible:false,meshes:0};
 const on=!!(state&&state.active&&(!lod||lod.showInternals));
 rig.group.visible=on;
 if(!on){if(rig.revealed)rig.revealed.clear();rig.lastRevealAt=-Infinity;
  return{visible:false,meshes:0,pending:0};}
 if(!rig.revealed)rig.revealed=new Set();
 const now=Number.isFinite(nowMs)?nowMs:
  (typeof performance!=='undefined'?performance.now():Date.now());
 const revealBudget=lod&&Number.isFinite(lod.revealBudget)?
  Math.max(0,Math.floor(lod.revealBudget)):14; /* laneC240: 6/80ms at low fps left cutaway half-built */
 const revealIntervalMs=lod&&Number.isFinite(lod.revealIntervalMs)?
  Math.max(0,lod.revealIntervalMs):50;
 let revealLeft=(lod&&lod.deferReveal)||now-(rig.lastRevealAt??-Infinity)<revealIntervalMs
  ?0:revealBudget;
 /* Eligibility first: meshes that cannot show this frame (empty
  * liquid, unsevered line, LOD-hidden role) must not consume reveal
  * slots or count as pending forever. */
 const partById={};
 for(const part of state.parts)if(part.geometry==='inferred')partById[part.id]=part;
 const eligible=mesh=>{
  const part=partById[mesh.userData.cutawayId];
  if(!part||!part.visible)return false;
  const role=mesh.userData.role;
  if(role==='liquid'&&((lod&&!lod.showLiquids)||
   part.propellantFraction==null||part.propellantFraction<=0))return false;
  if(role==='severed'&&!part.severed)return false;
  if(role==='pod'&&lod&&!lod.showPods&&part.shape==='pods')return false;
  return true;};
 const revealOrder=rig.meshes.filter(eligible).sort((a,b)=>
  ((REVEAL_RANK[a.userData.role]??2)-(REVEAL_RANK[b.userData.role]??2)));
 const mayReveal=new Set();
 for(const mesh of revealOrder){
  if(rig.revealed.has(mesh))continue;
  if(revealLeft<=0)break;
  mayReveal.add(mesh);revealLeft--;}
 let newlyRevealed=0,pending=0;
 for(const[name,g]of Object.entries(rig.assemblies)){
  const a=anchors&&(anchors[name]||(name==='trunk'?anchors.capsule:null));
  if(a?.position&&g.position?.copy)g.position.copy(a.position);
  if(a?.quaternion&&g.quaternion?.copy)g.quaternion.copy(a.quaternion);
  g.visible=!!a;
 }
 const byId={};
 for(const p of state.parts)if(p.geometry==='inferred')byId[p.id]=p;
 let shown=0;
 for(const mesh of rig.meshes){
  const p=byId[mesh.userData.cutawayId];
  if(!p||!p.visible){mesh.visible=false;continue;}
  if(!rig.revealed.has(mesh)&&!mayReveal.has(mesh)){
   mesh.visible=false;if(eligible(mesh))pending++;continue;}
  const role=mesh.userData.role;
  if(role==='liquid'&&lod&&!lod.showLiquids){mesh.visible=false;continue;}
  if(role==='pod'&&lod&&!lod.showPods&&p.shape==='pods'){
   mesh.visible=false;continue;}
  const squash=1-.3*p.deformation;
  /* laneC240: internals must read at phone size — fluid-tinted
     tank shells, strong liquids, faint white shell outline;
     temperature colour still drives non-fluid parts. */
  let col=role==='liquid'&&p.fluidColour?p.fluidColour:p.colour;
  if(p.shape==='shell')col=[.92,.96,1];
  else if(role!=='liquid'&&p.fluidColour)
   col=p.fluidColour.map((v,i)=>v*.65+p.colour[i]*.35);
  if(mesh.material.color?.setRGB)
   mesh.material.color.setRGB(col[0],col[1],col[2]);
  mesh.material.opacity=p.shape==='shell'?.38 /* fix242 laneG: .16 shell outline read as missing rocket/floating spheres against sky+terrain */
   :role==='liquid'?Math.min(.92,p.opacity+.37)
   :Math.min(.85,p.opacity+.25);
  const idx=mesh.userData.index||0,n=p.count||1;
  const ang=n>1?(idx/n)*Math.PI*2+(p.assembly==='capsule'?.78:0):0;
  const rx=(p.ringR||0)*Math.sin(ang),rz=(p.ringR||0)*Math.cos(ang);
  if(p.shape==='tank'||p.shape==='disc'||p.shape==='shell'){
   const h=(p.y1??p.y+.16)-(p.y0??p.y-.16),y0=p.y0??p.y-.16;
   if(role==='liquid'){
    const f=p.propellantFraction;
    if(f==null||f<=0){mesh.visible=false;continue;}
    place(mesh,0,y0+h*f/2,0,p.r*.92,h*f,p.r*.92);
   }else place(mesh,0,y0+h/2,0,p.r,h*squash,p.r);
  }else if(p.shape==='line'){
   const h=p.y1-p.y0,gap=p.severed?p.severGap*h*.4:0;
   if(role==='severed'){
    if(!p.severed){mesh.visible=false;continue;}
    const seg=(h-gap)/2;
    place(mesh,.3,p.y0+gap+seg+seg/2,.12,p.r,seg,p.r);
    mesh.rotation.z=.35;
   }else{
    const seg=p.severed?(h-gap)/2:h;
    place(mesh,0,p.y0+seg/2,0,p.r,seg*squash,p.r);
    mesh.rotation.z=0;
   }
  }else if(p.shape==='spheres'||p.shape==='pods'){
   const f=role==='liquid'?p.propellantFraction:null;
   if(role==='liquid'&&(f==null||f<=0)){mesh.visible=false;continue;}
   const s=p.r*(role==='liquid'?.8:1);
   place(mesh,rx,p.y-(role==='liquid'?(1-f)*p.r*.7:0),rz,
    s,s*squash,s);
  }else place(mesh,0,p.y,0,p.r*1.5,p.r*squash,p.r*1.5);
  if(!rig.revealed.has(mesh)){rig.revealed.add(mesh);newlyRevealed++;}
  mesh.visible=true;shown++;
 }
 if(newlyRevealed>0)rig.lastRevealAt=now;
 return{visible:true,meshes:shown,pending,newlyRevealed,
  revealBudget,label:state.label,counts:state.counts};
}
const api={LABEL,INFERRED,temperatureColour,propellantLevels,
 cutawayState,clipPlaneState,createViewState,lodForAngularSize,
 budgetReport,createRig,updateRig};
root.UniverseCutaway=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
