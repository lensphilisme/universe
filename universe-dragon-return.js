/* Educational Earth-return model, SI units. No flight-qualified guidance.
 * Layered standard-atmosphere approximation; rotating air; numerical orbit,
 * drag and illustrative lift; Sutton-Graves-style heating indicator.
 * Thermal capacity, damage limits, chute failure and surface response are
 * fictional simulator calibration, not Dragon material data or predictions.
 * References: NASA Demo-2 return overview; US Standard Atmosphere 1976.
 */
(function(root){'use strict';
const R=6371000,MU=3.986004418e14,W=7.292115e-5,G=9.80665;
/* ONE capsule vehicle parameter block (M12): identical to
 * UniversePhysics.dragonVehicle (loaded first in the app, so
 * read from there when present; the literal below is the
 * standalone copy, pinned equal by test). Sourced Crew Dragon
 * values: 3.7 m diameter, CdA 14.0 m2 (beta 679 kg/m2),
 * L/D 0.24, drogue CdA 62 m2 (terminal ~53 m/s at main
 * deployment, NASA Crew-2), main CdA 3400 m2 (four Mk3 mains,
 * splashdown ~6.7 m/s at 9,500 kg), NASA deployment gates
 * drogues 18,000 ft / mains 6,000 ft. */
const VEHICLE=root.UniversePhysics?.dragonVehicle||Object.freeze({
 massKg:9500,diameterM:3.7,referenceAreaM2:Math.PI*1.85*1.85,
 capsuleCd:1.3,capsuleCdA:14.0,liftToDrag:.24,
 drogueCdA:62,mainCdA:3400,
 drogueDeployAltM:5486,drogueMaxSpeedMps:180,drogueMaxQM2:12000,
 mainDeployAltM:1829,mainMaxSpeedMps:80,mainMaxQM2:3500,
 drogueReefS:5,mainReefS:12,maxBankRateRadS:Math.PI/12,
 betaKgM2:9500/14.0,splashSpeedMps:Math.sqrt(2*9500*9.80665/(1.225*3400))});
const MASS=VEHICLE.massKg;
/* Shield energy capacity (M12): LEO shield 320 kg ablative x
 * 10 MJ/kg effective heat of ablation / 10.75 m2 shield area,
 * the same energy balance as UniversePhysics.heatShields.leo. */
const SHIELD_CAPACITY_JM2=320*1.0e7/(Math.PI*1.85*1.85);
const norm=v=>Math.hypot(...v),scale=(v,s)=>v.map(x=>x*s),add=(a,b)=>a.map((x,i)=>x+b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),unit=v=>scale(v,1/Math.max(1e-12,norm(v)));
const layers=[[0,1.225],[10,.4135],[20,.08891],[30,.01841],[40,.003996],[50,.001027],[60,.0003097],[70,.0000828],[80,.00001846],[90,.000003416],[100,5.6e-7],[110,9.7e-8],[120,2.2e-8],[150,2.1e-9],[200,2.8e-10],[300,2.4e-11],[400,3.7e-12],[600,1.5e-13],[1000,3e-15]];
function density(h){const km=Math.max(0,h/1000);for(let i=1;i<layers.length;i++){const [b,y]=layers[i];if(km<=b){const [a,x]=layers[i-1];return Math.exp(Math.log(x)+(km-a)/(b-a)*Math.log(y/x));}}return layers.at(-1)[1]*Math.exp(-(km-1000)/150);}
function heatIndicator(rho,speed){return 1.7415e-4*Math.sqrt(Math.max(0,rho)/1.8)*Math.max(0,speed)**3;}
const profiles={shallow:65000,nominal:25000,steep:-90000};
const wrapDeg=d=>((d+180)%360+360)%360-180;
// Solver frame is true ECI: +Z north polar axis, +X the equator point
// on the frame longitude meridian at t=0, +Y east of it. Latitude is
// asin(z/r); longitude is the frame longitude plus the inertial
// longitude minus Earth rotation since t=0. A co-rotating pad at the
// frame latitude/longitude stays fixed.
function projectedGeography(p,seconds,frame){
 if(!frame||!Number.isFinite(frame.latitudeDeg)||Math.abs(frame.latitudeDeg)>90||!Number.isFinite(frame.longitudeDeg))return null;
 const r=norm(p);if(!(r>0))return null;
 const spin=(frame.rotationRateRadS??W)*seconds;
 return {latitudeDeg:Math.asin(clamp(p[2]/r,-1,1))*180/Math.PI,
  longitudeDeg:wrapDeg(frame.longitudeDeg+(Math.atan2(p[1],p[0])-spin)*180/Math.PI)};
}
function terrainAt(dem,geo){
 if(!geo||!dem||!(Array.isArray(dem.heights)||ArrayBuffer.isView(dem.heights))||!Number.isInteger(dem.width)||!Number.isInteger(dem.height)||dem.width<2||dem.height<2||dem.heights.length!==dem.width*dem.height)return null;
 if(Math.abs(geo.latitudeDeg)>(dem.missingPolarCoverageBeyondDegrees??90))return null;
 const w=dem.width,h=dem.height,periodic=Math.abs(w*dem.spacingDegrees-360)<1e-8,u=(wrapDeg(geo.longitudeDeg)+180)/360*(periodic?w:w-1),v=(90-geo.latitudeDeg)/180*(h-1);
 const i=Math.floor(u),j=Math.min(h-2,Math.floor(v)),a=u-i,b=v-j;
 const values=[dem.heights[j*w+i],dem.heights[j*w+(i+1)%w],dem.heights[(j+1)*w+i],dem.heights[(j+1)*w+(i+1)%w]];
 if(!values.every(Number.isFinite))return null;
 const top=values[0]+(values[1]-values[0])*a,bottom=values[2]+(values[3]-values[2])*a;
 const height=top+(bottom-top)*b;
 return Math.max(0,height); // dataset models the ocean surface, not its floor
}
// Derived from Natural Earth 1:110m country polygons (public domain).
// Source fixture SHA-256 08e341606e8391e458c3f08deb312de664b56bfae376064c5aa0aee6681a5f55.
// Each 3 degree cell has a 0.25 degree buffer. U = mixed/uncertain.
// Country outlines omit small islands and some inland waters, so even W/L
// are candidates, never verified shoreline or navigable water.
const surfaceRows=["W120","W120","W28U29W18U3W12U3W27","W22U18L12U4W7U7W4U4W12U6W24","W18U23L11U2W10U5W9U6W4U11W6U6W9","W17U19W4U2L9U3W23U4W1U8L6U15W9","U1W3U34W3U3L6U3W12U8W4U11L14U5L2U11","U7L6U2L5U20W1U3L3U9W7U6L1U16L30U2L1U1","U7L22U11W2U2L1U4W2U5W6U7L2U4L8U2L34U1","W3U4L1U6L14U2W1U8W3U5W14U2L2U5L41U9","W4U12L12U3W2U2L1U4W4U2W11U3W1U9L36U11W3","W4U6W5U2L12U6L4U3W14U5W1U7L35U4W3U4W5","W15U3L14U2L6U2W14U10L39U3W3U3W6","W17U3L13U1L2U7W14U5L44U3W3U1W7","W18U2L16U7W15U2L4U2L3U5L1U3L27U3W12","W18U1L17U4W16U11L2U5L1U4L24U6W11","W18U1L15U3W19U2L1U15L1U4L20U5W2U2W12","W18U2L14U2W20U17L3U3L20U5W1U3W12","W19U3L11U2W21U5L2U2W1U7L26U2W1U6W12","W20U3L5U6W22U2L5U9L3U2L23U1W2U2W15","W21U3L3U8W20U2L13U3L2U5L19U2W19","W21U4L2U1W4U3W19U2L15U2L3U7L16U2W19","W6U3W13U3L2U1W1U6W19U1L16U3L3U4W1U3L3U3L4U6W19","W7U2W15U8W1U6W15U1L17U3L3U2W3U2L2U5L3U3W2U1W19","W25U14W15U1L17U3L1U3W5U1L1U3W2U2L2U2W2U2W19","W28U5W2U2W17U1L18U5W6U3W5U3L1U1W2U3W18","W30U10W14U2L18U4W6U4W4U5W2U4W17","W31U6L2U4W12U2L3U2L14U1W8U3W4U4W2U5W17","W33U2L5U4W12U8L11U2W9U2W3U4W2U3W1U1W18","W33U2L7U2W18U2L10U2W16U3W1U2L1U4W17","W32U2L9U4W15U2L9U2W17U16W2U1W9","W32U2L11U4W14U2L7U2W19U19W8","W32U2L14U1W14U2L7U2W20U9W1U10W6","W33U2L12U2W15U1L8U1W2U1W21U13W2U2W5","W34U1L11U2W15U2L8U1W1U2W24U5W1U2W6U1W4","U1W33U3L9U2W15U2L7U5W23U4L1U4W6U2W2U1","W36U1L9U2W15U2L6U2W1U1L1U1W21U3L7U2W4U2W3U1","W36U1L7U3W17U1L6U1W2U3W20U2L10U2W3U2W4","W36U1L6U2W19U2L4U2W2U2W21U2L11U2W8","W36U1L6U1W20U2L4U2W25U2L11U2W8","W36U1L5U2W21U2L2U2W27U1L2U6L3U2W8","W35U2L3U3W22U5W28U4W2U3L2U2W6U2W1","W35U1L3U3W64U5W6U3","W35U1L2U3W66U3W7U3","W35U1L1U2W69U2W5U4W1","W34U2L1U2W76U3W2","W34U7W41U2W36","W34U4W1U2W79","W35U4W81","W120","W120","W37U5W35U3W9U1W3U3W1U2W5U2W14","W36U4W30U14W1U28W7","W25U3W6U6W15U19L8U5L23U8W2","W11U29W13U4L25U2L30U4W2","W5U1W1U8L8U4L7U5W4U3W2U7L59U2W4","W5U7L21U13W1U4L62U3W4","U4W3U4L25U14L63U6W1","U13L103U4","U1L118U1"];
function classifySurface(geo,elevationM){
 const source='Natural Earth 1:110m country outlines, buffered 3-degree cells';
 if(!geo||!Number.isFinite(geo.latitudeDeg)||!Number.isFinite(geo.longitudeDeg)||Math.abs(geo.latitudeDeg)>85||!Number.isFinite(elevationM))return {kind:'unknown',source,verified:false};
 const j=Math.min(59,Math.floor((90-geo.latitudeDeg)/3)),i=Math.floor((wrapDeg(geo.longitudeDeg)+180)/3);
 let end=0,cell='U';for(const m of surfaceRows[j].matchAll(/([LWU])(\d+)/g)){end+=Number(m[2]);if(i<end){cell=m[1];break;}}
 return {kind:cell==='L'?'land-candidate':cell==='W'&&elevationM<=1?'open-water-candidate':'unknown',source,verified:false};
}
// Vertical base-first hydrodynamic diagnostic; not a validated hull,
// slamming, attitude, flotation, wave or crew-survival simulation.
// Hydrostatic properties of the same provisional tapered hull. Draft and
// metacentric height are upright small-angle estimates, not measured
// Dragon hydrostatics. A negative GM flags instability of that assumed hull.
function flotationEquilibrium(massKg,model={}){
 if(!Number.isFinite(massKg)||massKg<=0)return null;
 const rho=1025,radius=1.85,height=3.7,topRadius=.75,k=(topRadius-radius)/height;
 const cg=Number.isFinite(model.comAboveBaseM)&&model.comAboveBaseM>=0&&model.comAboveBaseM<=height?model.comAboveBaseM:1.4;
 const volume=h=>Math.PI*(radius*radius*h+radius*k*h*h+k*k*h*h*h/3);
 const capacity=rho*volume(height),required=massKg/rho;
 if(massKg>=capacity)return {status:'no-positive-freeboard-equilibrium',equilibriumDraftM:null,freeboardM:null,metacentricHeightM:null,maximumDisplacedMassKg:capacity,assumedComAboveBaseM:cg,geometryVerified:false,stabilityVerified:false};
 let lo=0,hi=height;
 for(let i=0;i<52;i++){const z=(lo+hi)/2;if(volume(z)<required)lo=z;else hi=z;}
 const h=(lo+hi)/2,r=radius+k*h,displaced=volume(h);
 const moment=Math.PI*(radius*radius*h*h/2+2*radius*k*h*h*h/3+k*k*h*h*h*h/4);
 const cb=moment/displaced,bm=Math.PI*r**4/(4*displaced),gm=cb+bm-cg;
 return {status:gm>0?'positive-modeled-initial-stability':'nonpositive-modeled-initial-stability',
  equilibriumDraftM:h,freeboardM:height-h,displacedVolumeM3:displaced,maximumDisplacedMassKg:capacity,
  buoyancyCenterAboveBaseM:cb,metacentricRadiusM:bm,metacentricHeightM:gm,assumedComAboveBaseM:cg,geometryVerified:false,stabilityVerified:false};
}
// Bounded local deep-water Airy wave field. Coordinates are east/north
// metres from first contact; the height datum is the wave at that contact.
// These parameters are synthetic unless an explicitly sourced data adapter
// supplies them. No ocean grid or GPU dependency enters the flight solver.
function createOceanField(config={}){
 const current=[config.currentEastMps,config.currentNorthMps].map(x=>Number.isFinite(x)?clamp(x,-3,3):0);
 const waves=(Array.isArray(config.waves)?config.waves:[]).slice(0,4).filter(w=>w&&Number.isFinite(w.amplitudeM)&&Number.isFinite(w.periodS)&&w.periodS>=3&&w.periodS<=30&&w.amplitudeM>0).map(w=>{
  const omega=2*Math.PI/w.periodS,k=omega*omega/G,heading=Number.isFinite(w.headingRad)?w.headingRad:0;
  return {a:Math.min(w.amplitudeM,1,.12/k),omega,k,e:Math.cos(heading),n:Math.sin(heading),phase:Number.isFinite(w.phaseRad)?w.phaseRad:0};
 });
 const zero=waves.reduce((sum,w)=>sum+w.a*Math.cos(w.phase),0);
 function sample(e,n,t){
  let height=-zero,rate=0,slopeE=0,slopeN=0,u=current[0],v=current[1];
  for(const w of waves){
   const q=w.k*(w.e*e+w.n*n)-w.omega*t+w.phase,cs=Math.cos(q),sn=Math.sin(q);
   height+=w.a*cs;rate+=w.a*w.omega*sn;
   slopeE-=w.a*w.k*w.e*sn;slopeN-=w.a*w.k*w.n*sn;
   u+=w.a*w.omega*w.e*cs;v+=w.a*w.omega*w.n*cs;
  }
  return {heightM:height||0,verticalVelocityMps:rate||0,slopeEast:slopeE||0,slopeNorth:slopeN||0,eastVelocityMps:u||0,northVelocityMps:v||0};
 }
 return {sample,description:{source:'synthetic local Airy waves and uniform current',waveCount:waves.length,currentEastMps:current[0],currentNorthMps:current[1],observed:false}};
}
// Write heights and analytic normals into an existing local XY mesh.
// The caller owns a fixed-size buffer; no new geometry or grid allocation
// occurs per update. Coordinates stay anchored to the first-contact datum.
// A bounded presentation-only outgoing ring from the original contact.
// Difference-of-Gaussians radial profile has zero integral on an infinite
// radial plane (before the local edge taper); it is not solved fluid flow.
// The source is live impact speed and time, never a scripted timeline.
function splashDisturbance(east,north,seconds,verticalSpeedMps){
 if(!(seconds>0&&seconds<16&&verticalSpeedMps>0))return {heightM:0,slopeEast:0,slopeNorth:0};
 const radius=Math.hypot(east,north),center=2+2.5*seconds,width=1.5+.12*seconds;
 const amplitude=Math.min(.55,.035*verticalSpeedMps)*(1-Math.exp(-seconds*5))*Math.exp(-seconds/4);
 const x=(radius-center)/width,profile=(1-x*x)*Math.exp(-.5*x*x);
 const height=amplitude*profile,dr=amplitude*Math.exp(-.5*x*x)*(x*x*x-3*x)/width;
 const inv=radius>1e-8?1/radius:0;
 return {heightM:height,slopeEast:dr*east*inv,slopeNorth:dr*north*inv};
}
// Redistribute the same vertices toward the center; edges and indices stay
// fixed. The inner spacing is finer without increasing triangle count.
function concentrateOceanMesh(positions,halfExtent){
 if(!Number.isFinite(halfExtent)||halfExtent<=0||positions.length%3!==0)return false;
 for(let i=0;i<positions.length;i+=3)for(let j=0;j<2;j++){
  const x=clamp(positions[i+j]/halfExtent,-1,1);positions[i+j]=halfExtent*Math.sign(x)*Math.abs(x)**1.7||0;
 }
 return true;
}
function writeOceanSurface(field,positions,normals,centerEast,centerNorth,seconds,disturbance=null){
 if(!field||typeof field.sample!=='function'||positions.length!==normals.length||positions.length%3!==0||positions.length>3*33*33)return false;
 if(![centerEast,centerNorth,seconds].every(Number.isFinite))return false;
 for(let i=0;i<positions.length;i+=3){
  const q=field.sample(centerEast+positions[i],centerNorth+positions[i+1],seconds);
  let h=q.heightM,e=q.slopeEast,n=q.slopeNorth;
  if(disturbance){
   const ring=splashDisturbance(centerEast+positions[i],centerNorth+positions[i+1],seconds,disturbance.verticalSpeedMps);
   // Fade at the local mesh edge, including its derivative for normals.
   const x=positions[i],y=positions[i+1],half=48;
   const wx=clamp((half-Math.abs(x))/12),wy=clamp((half-Math.abs(y))/12);
   const sx=wx*wx*(3-2*wx),sy=wy*wy*(3-2*wy);
   const dx=wx>0&&wx<1?-Math.sign(x)*6*wx*(1-wx)/12:0,dy=wy>0&&wy<1?-Math.sign(y)*6*wy*(1-wy)/12:0;
   h+=ring.heightM*sx*sy;e+=ring.slopeEast*sx*sy+ring.heightM*dx*sy;n+=ring.slopeNorth*sx*sy+ring.heightM*sx*dy;
  }
  positions[i+2]=h||0;
  const inv=1/Math.hypot(e,n,1);
  normals[i]=-e*inv||0;normals[i+1]=-n*inv||0;normals[i+2]=inv;
 }
 return true;
}
function createWaterEntry(speedDown,massKg,model={}){
 if(!Number.isFinite(speedDown)||speedDown<0||speedDown>15||!Number.isFinite(massKg)||massKg<=0)return null;
 const rho=1025,radius=1.85,area=Math.PI*radius**2,height=3.7,topRadius=.75,cd=1.1,dt=.002;
 const horizontal=Number.isFinite(model.horizontalSpeedMps)?clamp(model.horizontalSpeedMps,0,15):0;
 const initialEast=Number.isFinite(model.initialEastMps)?clamp(model.initialEastMps,-15,15):horizontal,initialNorth=Number.isFinite(model.initialNorthMps)?clamp(model.initialNorthMps,-15,15):0;
 const ocean=createOceanField(model.ocean||{});
 const equilibrium=flotationEquilibrium(massKg,model);
 // Two small-angle rotational degrees of freedom about the local tangent
 // axes. Constant-cost hydrostatic restoring torque and viscous damping;
 // this is not a 6DOF slamming or large-angle capsize model.
 const tilt=[Number.isFinite(model.initialTiltEastRad)?model.initialTiltEastRad:0,Number.isFinite(model.initialTiltNorthRad)?model.initialTiltNorthRad:0];
 const omega=[Number.isFinite(model.initialTiltEastRateRadS)?model.initialTiltEastRateRadS:0,Number.isFinite(model.initialTiltNorthRateRadS)?model.initialTiltNorthRateRadS:0];
 const inertia=massKg*(3*radius*radius+height*height)/12;
 const gm=equilibrium.metacentricHeightM,stiffness=gm===null?0:massKg*G*gm;
 const damping=.7*2*Math.sqrt(Math.abs(stiffness)*inertia);
 let rotationStatus=gm===null?'no-equilibrium-model':Math.hypot(...tilt)>.35?'outside-small-angle-envelope':'integrating-small-angle';
 let maxTilt=Math.hypot(...tilt);
 const live=Number.isFinite(model.durationS)&&model.durationS>5;
 const maxSteps=Math.round(clamp(live?model.durationS:5,5,60)/dt);
 let depth=0,v=speedDown,east=0,north=0,u=initialEast,n=initialNorth,peakDepth=0,peakForce=0,peakG=0,currentG=0,steps=0,acc=0,settledSteps=0,status='integrating-water-entry';
 function volume(h){const z=clamp(h,0,height),s=(topRadius-radius)/height;return Math.PI*(radius*radius*z+radius*s*z*z+s*s*z*z*z/3);}
 function advance(seconds){
  if(!(seconds>0)||status!=='integrating-water-entry')return;
  acc+=seconds;
  while(acc+1e-10>=dt&&status==='integrating-water-entry'){
   acc=Math.max(0,acc-dt);
   const sea=ocean.sample(east,north,steps*dt),immersion=depth+sea.heightM;
   const relativeDown=v+sea.verticalVelocityMps,relE=u-sea.eastVelocityMps,relN=n-sea.northVelocityMps,relSpeed=Math.hypot(relE,relN);
   const wet=clamp(immersion/.1),buoy=rho*G*volume(immersion),drag=.5*rho*cd*area*wet*relativeDown*Math.abs(relativeDown),force=buoy+drag;
   const sideArea=2*radius*clamp(immersion,0,height),factor=.5*rho*cd*sideArea*relSpeed,dragE=factor*relE,dragN=factor*relN;
   const total=Math.hypot(force,dragE,dragN);
   currentG=total/massKg/G;peakForce=Math.max(peakForce,total);peakG=Math.max(peakG,currentG);
   v+=(G-force/massKg)*dt;depth+=v*dt;
   u-=dragE/massKg*dt;n-=dragN/massKg*dt;east+=u*dt;north+=n*dt;steps++;
   const nextSea=ocean.sample(east,north,steps*dt),nextImmersion=depth+nextSea.heightM;
   peakDepth=Math.max(peakDepth,nextImmersion);
   if(rotationStatus==='integrating-small-angle'&&nextImmersion>0){
    for(let k=0;k<2;k++){
     const waveNormalTilt=k===0?-nextSea.slopeEast:-nextSea.slopeNorth;
     omega[k]+=(-stiffness*(tilt[k]-waveNormalTilt)-damping*omega[k])*clamp(nextImmersion/.15)/inertia*dt;
     tilt[k]+=omega[k]*dt;
    }
    maxTilt=Math.max(maxTilt,Math.hypot(...tilt));
    if(Math.hypot(...tilt)>.35)rotationStatus='outside-small-angle-envelope';
   }
   if(nextImmersion>=height)status='full-immersion-model-limit';
   else {
    const draft=equilibrium.equilibriumDraftM;
    // Only vertical settling is modeled; horizontal drift and attitude
    // are not evidence of actual flotation survival.
    const near=live&&ocean.description.waveCount===0&&draft!==null&&Math.abs(nextImmersion-draft)<.025&&Math.abs(v)<.03;
    settledSteps=near?settledSteps+1:0;
    if(settledSteps>=1000)status='vertical-equilibrium-model';
    else if(steps>=maxSteps)status='bounded-window';
   }
  }
 }
 function report(){const sea=ocean.sample(east,north,steps*dt);return {status,elapsedS:steps*dt,initialVerticalSpeedMps:speedDown,initialHorizontalSpeedMps:Math.hypot(initialEast,initialNorth),
  peakImmersionM:peakDepth,peakWaterForceN:peakForce,peakSpecificForceG:peakG,currentSpecificForceG:currentG,finalImmersionM:depth+sea.heightM,finalDepthBelowContactM:depth,finalVerticalSpeedMps:v,
  horizontalDisplacementM:Math.hypot(east,north),eastDisplacementM:east,northDisplacementM:north,finalHorizontalSpeedMps:Math.hypot(u,n),finalEastSpeedMps:u,finalNorthSpeedMps:n,ocean:{...ocean.description,...sea},assumedDensityKgM3:rho,assumedBaseRadiusM:radius,assumedHeightM:height,
  assumedDragCoefficient:cd,flotation:{...equilibrium},rotation:{status:rotationStatus,tiltEastRad:tilt[0],tiltNorthRad:tilt[1],tiltEastRateRadS:omega[0],tiltNorthRateRadS:omega[1],peakTiltRad:maxTilt,assumedInertiaKgM2:inertia,restoringStiffnessNmPerRad:stiffness,validated:false},verticalSettlingSeconds:steps*dt,diagnosticOnly:true,hydrodynamicsValidated:false,survivalVerified:false};}
 return {advance,report,get done(){return status!=='integrating-water-entry';}};
}
function waterEntry(speedDown,massKg,model={}){
 const m=createWaterEntry(speedDown,massKg,{...model,durationS:5});if(!m)return null;m.advance(5);return m.report();
}
// Bounded synthetic atmospheric weather in the rotating launch frame.
// Smooth spatial and temporal variation plus altitude-dependent shear.
// No network I/O, grid allocation, or random sampling in the integrator.
// This is not an observed meteorological dataset.
// Archived model profiles are bounded regional snapshots, not direct
// measurements. No I/O or asynchronous mutation occurs inside RK4.
function createArchivedWeather(pack,frame,epochMs){
 if(pack?.version!==1||typeof pack.source!=='string'||!pack.source||!Number.isFinite(epochMs)||!frame||!Array.isArray(pack.profiles)||pack.profiles.length>32)return null;
 const profiles=pack.profiles.filter(p=>p&&Number.isFinite(p.latitudeDeg)&&Math.abs(p.latitudeDeg)<=90&&Number.isFinite(p.longitudeDeg)&&Math.abs(p.longitudeDeg)<=180&&Number.isFinite(p.timeMs)&&Array.isArray(p.levels)&&p.levels.length>=2&&p.levels.length<=16&&p.levels.every((l,i)=>l&&Number.isFinite(l.altitudeM)&&l.altitudeM>=-500&&l.altitudeM<=50000&&(!i||l.altitudeM>p.levels[i-1].altitudeM)&&Number.isFinite(l.eastMps)&&Math.abs(l.eastMps)<=150&&Number.isFinite(l.northMps)&&Math.abs(l.northMps)<=150));
 if(!profiles.length)return null;
 const radiosonde=pack.sourceKind==='igra-radiosonde';
 const lat0=frame.latitudeDeg*Math.PI/180,lon0=frame.longitudeDeg*Math.PI/180;
 const padUp=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],padEast=[-Math.sin(lon0),Math.cos(lon0),0],padNorth=cross(padUp,padEast);
 function sample(pos,seconds,h){
  const geo=projectedGeography(pos,seconds,frame);if(!geo)return null;
  const lat=geo.latitudeDeg*Math.PI/180,lon=geo.longitudeDeg*Math.PI/180,time=epochMs+seconds*1000;
  const height=h+(Number.isFinite(frame.referenceElevationM)?frame.referenceElevationM:0);
  let best=null,score=Infinity;
  for(const p of profiles){
   const levels=p.levels;
   if(height<levels[0].altitudeM-250||height>levels[levels.length-1].altitudeM)continue;
   const dt=Math.abs(p.timeMs-time);if(dt>3600000)continue;
   const la=p.latitudeDeg*Math.PI/180,dl=wrapDeg(p.longitudeDeg-geo.longitudeDeg)*Math.PI/180;
   const a=Math.sin((la-lat)/2)**2+Math.cos(la)*Math.cos(lat)*Math.sin(dl/2)**2;
   const d=2*R*Math.asin(Math.sqrt(clamp(a)));if(d>250000)continue;
   const cost=d/250000+dt/3600000;if(cost<score){best=p;score=cost;}
  }
  if(!best)return null;
  const levels=best.levels;
  let i=1;while(i<levels.length-1&&levels[i].altitudeM<height)i++;
  const a=levels[i-1],b=levels[i],q=clamp((height-a.altitudeM)/(b.altitudeM-a.altitudeM));
  const u=a.eastMps+(b.eastMps-a.eastMps)*q,v=a.northMps+(b.northMps-a.northMps)*q;
  const ge=[-Math.sin(lon),Math.cos(lon),0],gn=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
  const earthWind=add(scale(ge,u),scale(gn,v));
  // Geographic ECI -> solver ECI: rotate about the polar axis by
  // minus the frame longitude (solver +X is that meridian at t=0).
  const cl=Math.cos(lon0),sl=Math.sin(lon0);
  const windMps=[cl*earthWind[0]+sl*earthWind[1],
   -sl*earthWind[0]+cl*earthWind[1],earthWind[2]];
  return {eastMps:u,northMps:v,densityMultiplier:1,windMps,source:radiosonde?'archived radiosonde profile':'archived forecast profile',dataset:pack.source,stationId:radiosonde?best.stationId??null:null,profileTimeMs:best.timeMs,profileLatitudeDeg:best.latitudeDeg,profileLongitudeDeg:best.longitudeDeg,observed:radiosonde,localObservationVerified:false};
 }
 return {sample};
}
function createAtmosphericWeather(config={}){
 const enabled=!!config.enabled;
 const bounded=(v,limit)=>Number.isFinite(v)?clamp(v,-limit,limit):0;
 const east=bounded(config.eastMps,40),north=bounded(config.northMps,40);
 const jetEast=bounded(config.jetEastMps,70),jetNorth=bounded(config.jetNorthMps,70);
 const gust=clamp(bounded(config.gustMps,12),0,12),densityAmplitude=clamp(bounded(config.densityVariation,.15),0,.15);
 const phase=bounded(config.phaseRad,Math.PI*2);
 const spin=Number.isFinite(config.rotationRateRadS)?config.rotationRateRadS:W;
 const archive=createArchivedWeather(config.archive,config.frame,config.epochMs);
 function sample(pos,seconds,altitudeM=norm(pos)-R){
  const h=Math.max(0,altitudeM);
  const archived=enabled&&archive?archive.sample(pos,seconds,h):null;if(archived)return archived;
  if(!enabled||h>=80000)return {eastMps:0,northMps:0,densityMultiplier:1,windMps:[0,0,0],source:enabled?'synthetic weather':'rotating standard atmosphere',observed:false};
  const up=unit(pos),e=unit(cross([0,0,1],up)),n=unit(cross(up,e));
  // Avoid a singular east/north basis at the solver poles.
  if(norm(e)<.5)return {eastMps:0,northMps:0,densityMultiplier:1,windMps:[0,0,0],source:'synthetic weather; polar fallback',observed:false};
  const lon=Math.atan2(pos[1],pos[0])-spin*seconds,lat=Math.asin(clamp(up[2],-1,1));
  const fade=1-clamp((h-50000)/30000),boundary=Math.exp(-h/6500),jet=Math.exp(-(((h-11000)/5500)**2));
  const wave=Math.sin(4*lon+3*lat+seconds/900+phase),pulse=Math.sin(11*lon-5*lat+seconds/28+phase);
  const u=fade*(east*boundary+jetEast*jet+gust*boundary*pulse);
  const v=fade*(north*boundary+jetNorth*jet+gust*.6*boundary*Math.cos(9*lon+4*lat-seconds/37+phase));
  return {eastMps:u,northMps:v,densityMultiplier:1+densityAmplitude*fade*wave,
   windMps:add(scale(e,u),scale(n,v)),source:'synthetic weather',observed:false};
 }
 return {sample,enabled};
}
function create(initial,opts={}){
 if(!initial?.position||!initial?.velocity||initial.position.length!==3||initial.velocity.length!==3||![...initial.position,...initial.velocity].every(Number.isFinite))throw Error('Invalid orbital state');
 let p=initial.position.slice(),v=initial.velocity.slice(),t=0,phase='deorbit',mainAt=null,drogueAt=null,done=false,events=[],entryAt=null,failure=null,failedAt=null;
 const r=norm(p),epoch=initial.t??0;
 if(!Number.isFinite(r)||r<R-1e-6||!Number.isFinite(epoch))throw Error('Invalid orbital state: below reference surface or invalid epoch');
 const up=scale(p,1/r),radial=dot(v,up),tangent=add(v,scale(up,-radial)),vt=norm(tangent);
 if(!Number.isFinite(r+vt))throw Error('Invalid orbital state');
 // Warn-and-allow (Rule 1): a sub-orbital state is not refused. The
 // deorbit burn is sized from whatever orbit the state describes (or
 // skipped when the state is already below the target perigee) and the
 // flight plays out — uncontrolled entry, skip-out, or impact — instead
 // of throwing. `suborbital` is exposed on the snapshot so the UI can
 // warn before the return starts; only a malformed state still throws.
 const profile=Object.hasOwn(profiles,opts.profile)?opts.profile:'nominal',densityScale=clamp(Number.isFinite(opts.densityScale)?opts.densityScale:1,.65,1.45),condition=opts.condition==='worn'?.55:opts.condition==='fragile'?.20:1;
 const suborbital=r<R+140000||vt<6500;
 let bank=0,bankCommand=0,chuteMode='auto',commandChute=false,chuteFailed=false;
 const per=R+profiles[profile],a=(r+per)/2,target=Math.sqrt(MU*(2/r-1/a)),dv=Math.max(0,vt-target);
 // Provisional Draco-class propulsion, not certified vehicle data.
 // Use the actual declared vehicle budget when available; independent
 // educational orbit fixtures use the same onboard wet mass.
 const prop=initial.propulsion||{},declaredMass=Number.isFinite(initial.dragonMassKg)?initial.dragonMassKg:12519;
 const nominal=Math.min(root.UniverseDraco?.CAPACITY??2562,Math.max(0,declaredMass-MASS));
 const dryKg=Number.isFinite(prop.dryKg)&&prop.dryKg>0?prop.dryKg:Math.max(MASS,declaredMass-nominal);
 let fuelKg=Math.max(0,Number.isFinite(prop.fuelKg)?prop.fuelKg:declaredMass-dryKg);
 const fuelSource=Number.isFinite(prop.fuelKg)?'declared propulsion':'onboard Draco supply';
 const ispS=Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300,thrustN=Number.isFinite(prop.thrustN)&&prop.thrustN>=0?prop.thrustN:1600,ve=ispS*G;
 let remainingDv=dv,burnedDv=0,burnEnabled=true,actualThrustN=0,massFlowKgS=0,contact=null,waterSession=null,waterStartT=null,waterDirection=null,waterNorth=null,waterTerminalPhase=null;
 let trunkJettisoned=false;const mass=()=>trunkJettisoned?9500+fuelKg:dryKg+fuelKg; /* deep-local-45 trunk jettison like physics solver */
 let dose=0,peak=0,temp=290,peakTemp=290,hotSeconds=0,damage=0,stain=0,glow=0,peakG=0,shieldRemaining=condition,lastAngle=Math.atan2(p[1],p[0]),angle=lastAngle,debris=null,destroyed=false;
 const weather=createAtmosphericWeather({...opts.weather,frame:opts.surface?.frame?{...opts.surface.frame,referenceElevationM:opts.surface.referenceElevationM}:null});
 const rhoAt=(h,w)=>density(h)*densityScale*(w?.densityMultiplier??1);
 const surface=opts.surface||null;
 const datum=Number.isFinite(surface?.referenceElevationM)?surface.referenceElevationM:0;
 function ground(pos,at){
  const geo=projectedGeography(pos,epoch+at,surface?.frame);
  const elevationM=terrainAt(surface?.dem,geo);
  const heightM=elevationM===null?0:elevationM-datum;
  return {geo,elevationM,heightM,clearanceM:norm(pos)-R-heightM,source:elevationM===null?null:(surface.dem.source||'provided elevation grid')};
 }
 function groundRelative(p,v){const vr=[v[0]+W*p[1],v[1]-W*p[0],v[2]];return {vr,speed:norm(vr)};}
 function relative(p,v,at=t){const ground=groundRelative(p,v),w=weather.sample(p,epoch+at);const vr=add(ground.vr,scale(w.windMps,-1));return {vr,speed:norm(vr),weather:w};}
 function emit(type){events.push({type,t,altitude:norm(p)-R,clearanceM:Math.max(0,ground(p,t).clearanceM),speed:contact?groundRelative(p,v).speed:relative(p,v).speed});}
 function area(at){if(failure==='thermal-breakup'||failure==='structural-breakup')return debris?mass()/debris.largestBeta:VEHICLE.capsuleCdA;if(chuteFailed)return VEHICLE.capsuleCdA;if(mainAt!==null)return VEHICLE.drogueCdA+(VEHICLE.mainCdA-VEHICLE.drogueCdA)*clamp((at-mainAt)/VEHICLE.mainReefS);if(drogueAt!==null)return VEHICLE.capsuleCdA+(VEHICLE.drogueCdA-VEHICLE.capsuleCdA)*clamp((at-drogueAt)/VEHICLE.drogueReefS);return VEHICLE.capsuleCdA;}
 function accel(p,v,at){const rr=norm(p),h=rr-R,{vr,speed,weather:w}=relative(p,v,at),d=.5*rhoAt(h,w)*area(at)*speed*speed/mass(),flow=unit(vr),gravity=scale(p,-MU/rr**3),drag=scale(flow,-d);
  const liftDir=unit(add(unit(p),scale(flow,-dot(unit(p),flow))));
  const bankRad=bank*Math.PI/180,banked=add(scale(liftDir,Math.cos(bankRad)),scale(cross(flow,liftDir),Math.sin(bankRad)));
  const lift=drogueAt===null&&h<130000&&speed>900&&!failure?.includes('breakup')?scale(banked,d*VEHICLE.liftToDrag):[0,0,0];
  return add(add(gravity,drag),lift);}
 function metrics(){const h=norm(p)-R,a=relative(p,v),ground=groundRelative(p,v),rho=rhoAt(h,a.weather),q=.5*rho*a.speed*a.speed;if(waterSession)return {h,speed:ground.speed,vr:ground.vr,weather:a.weather,groundSpeed:ground.speed,rho,q:0,heat:0,g:waterSession.report().currentSpecificForceG};return {h,speed:a.speed,vr:a.vr,weather:a.weather,groundSpeed:ground.speed,rho,q,heat:heatIndicator(rho,a.speed),g:q*area(t)/mass()/G};}
 function snapshot(){const m=metrics(),surfaceState=ground(p,t);return {t,phase,done,suborbital,position:p.slice(),velocity:v.slice(),altitude:Math.max(0,m.h),clearanceM:Math.max(0,surfaceState.clearanceM),surfaceElevationM:surfaceState.elevationM,referenceElevationM:datum,waterMotion:waterSession?{...waterSession.report(),active:!waterSession.done,provisional:true}:null,speedRel:m.speed,groundSpeedMps:m.groundSpeed,relativeVelocityMps:m.vr.slice(),weather:{...m.weather,windMps:m.weather.windMps.slice()},speedInertial:norm(v),radialSpeed:dot(m.vr,unit(p)),flightPathAngleDeg:Math.asin(clamp(dot(m.vr,unit(p))/Math.max(1,m.speed),-1,1))*180/Math.PI,downrangeM:(angle-W*(t+epoch))*R,deltaV:dv,remainingDeorbitDv:remainingDv,burnedDeltaV:burnedDv,propulsion:{spacecraft:prop.spacecraft||'crew-dragon',jetMode:'aft',dryKg,fuelKg,onboardKg:Math.min(prop.onboardKg??nominal,fuelKg),kitKg:Math.max(0,fuelKg-(prop.onboardKg??nominal)),ispS,thrustN,actualThrustN,massFlowKgS,fuelSource},massKg:mass(),contact:contact?{...contact,projectedGeography:contact.projectedGeography?{...contact.projectedGeography}:null,surfaceClass:contact.surfaceClass?{...contact.surfaceClass}:null,waterEntry:contact.waterEntry?{...contact.waterEntry,flotation:contact.waterEntry.flotation?{...contact.waterEntry.flotation}:null,rotation:contact.waterEntry.rotation?{...contact.waterEntry.rotation}:null,ocean:contact.waterEntry.ocean?{...contact.waterEntry.ocean}:null}:null,positionM:contact.positionM.slice(),velocityMps:contact.velocityMps.slice()}:null,q:m.q,g:m.g,peakG,heatWm2:m.heat,peakHeatWm2:peak,heatLoadJm2:dose,entryElapsed:entryAt===null?0:t-entryAt,hotSeconds,temperatureK:temp,peakTemperatureK:peakTemp,stain,glow,shieldRemaining,damage,bank,bankCommand,burnEnabled,profile,densityScale,condition,mainFraction:mainAt===null||chuteFailed||failure?.includes('breakup')?0:clamp((t-mainAt)/VEHICLE.mainReefS),drogueFraction:drogueAt===null||chuteFailed||mainAt!==null?0:clamp((t-drogueAt)/VEHICLE.drogueReefS) /* visual canopy = reefed CdA fraction */,chuteStatus:chuteFailed?'failed':mainAt!==null?'main':drogueAt!==null?'drogue':chuteMode==='hold'?'held':'armed',failure,failedAt,destroyed,debris:debris?{...debris.summary(),spawnedAt:debris.spawnedAt,fragments:debris.fragments.map(f=>({positionM:f.positionM.slice(),velocityMps:f.velocityMps.slice(),massKg:f.massKg,beta:f.beta,phase:f.phase,altitudeM:Math.max(0,norm(f.positionM)-R),speedMps:groundRelative(f.positionM,f.velocityMps).speed,heatLoadJm2:f.heatLoadJm2,peakHeatWm2:f.peakHeatWm2,glow:f.glow,impactSpeedMps:f.impactSpeedMps}))}:null,events:events.map(e=>({...e}))};}
 function failChute(){if(chuteFailed)return;chuteFailed=true;failure=failure||'parachute-failure';phase='chute-failure';emit('parachute-failure');}
 /* Breakup debris, same model as UniversePhysics.breakupDebris
  * (this solver also runs standalone in the flight worker, so it
  * carries its own copy): fragments inherit the vehicle velocity
  * plus a momentum-conserving dispersion, then integrate gravity,
  * drag and Sutton-Graves heating with their own beta/nose radius
  * until each burns up or impacts. Never frozen at breakup. */
 function spawnDebris(){
  if(debris)return;
  const fractions=[.34,.18,.12,.09,.07,.05,.04,.03,.03,.02,.02,.01],total=mass();
  const fragments=fractions.map((frac,i)=>{
   const m=total*frac,radius=Math.cbrt(3*m/(4*Math.PI*250)),cdA=1.15*Math.PI*radius*radius;
   const hash=x=>{const s=Math.sin((i+1)*127.1+x*311.7)*43758.5453;return s-Math.floor(s);};
   const dir=unit([hash(1)-.5,hash(2)-.5,hash(3)-.5]);
   return {massKg:m,radiusM:radius,cdA,beta:m/cdA,positionM:p.slice(),
    velocityMps:add(v,scale(dir,3+12*hash(4))),phase:'falling',
    heatLoadJm2:0,peakHeatWm2:0,glow:0,heatCapacityJm2:5e7*Math.pow(m/100,.25),
    impactSpeedMps:null,ageS:0};});
  const mean=[0,0,0];for(const f of fragments)for(let k=0;k<3;k++)mean[k]+=f.massKg*(f.velocityMps[k]-v[k])/total;
  for(const f of fragments)f.velocityMps=add(f.velocityMps,scale(mean,-1));
  debris={spawnedAt:t,fragments,largestBeta:fragments[0].beta,
   get resolved(){return fragments.every(f=>f.phase!=='falling');},
   summary(){const c={falling:0,burned:0,impacted:0};
    for(const f of fragments)c[f.phase==='falling'?'falling':f.phase==='burned'?'burned':'impacted']++;
    return {...c,total:fragments.length};}};
 }
 function advanceDebris(dt){
  if(!debris||!(dt>0))return;
  let remaining=dt;
  while(remaining>1e-9){
   const h=Math.min(remaining,1);
   for(const f of debris.fragments){
    if(f.phase!=='falling')continue;
    f.ageS+=h;
    const grav=pos=>scale(pos,-MU/norm(pos)**3);
    let fv=add(f.velocityMps,scale(grav(f.positionM),h/2));
    const drag=(pos,vv)=>{const rel=relative(pos,vv,t),rho=rhoAt(norm(pos)-R,rel.weather);
     const heat=heatIndicator(rho,rel.speed)*Math.sqrt(1.8/Math.max(.05,f.radiusM));
     const wind=add(vv,scale(rel.vr,-1));
     return {v:add(wind,scale(rel.vr,1/(1+rho*rel.speed*h/(4*f.beta)))),heat,speed:rel.speed};};
    const d1=drag(f.positionM,fv);fv=d1.v;
    f.positionM=add(f.positionM,scale(fv,h));
    const d2=drag(f.positionM,fv);fv=d2.v;
    f.velocityMps=add(fv,scale(grav(f.positionM),h/2));
    const heat=(d1.heat+d2.heat)/2;
    f.heatLoadJm2+=heat*h;f.peakHeatWm2=Math.max(f.peakHeatWm2,heat);
    const target=clamp((Math.log10(Math.max(1,heat))-4)/1.9)*clamp((d2.speed-800)/4500);
    f.glow+=(target-f.glow)*(1-Math.exp(-h/1.8));
    if(f.heatLoadJm2>=f.heatCapacityJm2){f.phase='burned';continue;}
    if(ground(f.positionM,t).clearanceM<=0){f.phase='impact';
     f.impactSpeedMps=groundRelative(f.positionM,f.velocityMps).speed;}
   }
   remaining-=h;
  }
 }
 function thermal(m0,m1,dt){
  const h=(m0.heat+m1.heat)*.5;
  /* Heating integrates whenever the atmosphere is actually
   * heating the vehicle, not only after the entry-interface
   * flag: a decaying orbit grazing 120-130 km for many passes
   * must accumulate heat, glow and (above the ablation
   * threshold) shield consumption. */
  if(h>1000||entryAt!==null){dose+=h*dt;peak=Math.max(peak,m1.heat);peakG=Math.max(peakG,m1.g);if(h>15000)hotSeconds+=dt;}
  // One-node surface temperature proxy. Persistent scorch and consumption
  // integrate exposure, independently from visible plasma and cooling.
  const absorbed=h*.72,radiated=.82*5.670374419e-8*(temp**4-290**4),conducted=14*(temp-290);
  temp=clamp(temp+(absorbed-radiated-conducted)*dt/26000,180,3500);peakTemp=Math.max(peakTemp,temp);
  stain=clamp(stain+(1-stain)*(1-Math.exp(-(h/1.35e8)*dt*(.3+.7*clamp((temp-350)/650)))));
  /* Energy-balance ablation (M12): consumed fraction =
   * integrated stagnation flux / shield capacity, excess flux
   * above the 12 MW/m2 PICA-class rating at 4x rate — the
   * same law as UniversePhysics.returnThermal. */
  /* Ablation threshold, same law as UniversePhysics.returnThermal:
   * below ~90 kW/m2 the shield reradiates the flux at ~1,150 K
   * and does not consume; a long decaying graze must not burn
   * the whole shield before the real entry pulse. */
  damage+=dt*(Math.max(0,h-9e4)+3*Math.max(0,h-1.2e7))/SHIELD_CAPACITY_JM2;shieldRemaining=clamp(condition-damage);
  const targetGlow=clamp((Math.log10(Math.max(1,h))-4.0)/1.9)*clamp((m1.speed-800)/4500);
  glow+=(targetGlow-glow)*(1-Math.exp(-dt/1.8));
  if(shieldRemaining<=0&&failure!=='thermal-breakup'&&failure!=='structural-breakup'){failure='thermal-breakup';failedAt=t;phase='breakup';emit('thermal-breakup');spawnDebris();}
  /* Structural limit ~28 g felt load, same as physics solver:
   * a steep dive breaks up even with shield remaining. */
  if(m1.g>28&&failure!=='thermal-breakup'&&failure!=='structural-breakup'){failure='structural-breakup';failedAt=t;phase='breakup';emit('structural-breakup');spawnDebris();}
 }
 emit('deorbit');
 if(suborbital)emit('suborbital');
 function controls(next={}){
  if(Number.isFinite(next.bank))bankCommand=clamp(next.bank,-180,180);
  if(next.chuteMode==='hold'||next.chuteMode==='auto')chuteMode=next.chuteMode;
  if(next.deploy===true)commandChute=true;
  if(typeof next.burnEnabled==='boolean')burnEnabled=next.burnEnabled;
  return snapshot();
 }
 function finishContact(){
  const site=ground(p,t);
  p=scale(p,(R+site.heightM)/norm(p));done=true;
  const speed=groundRelative(p,v).speed;
  phase=mainAt!==null&&!failure&&speed<15?(site.elevationM>0?'terrain-contact':'sea-level-contact'):'impact';
  // Positive modulo is required for negative angles after multiple Earth rotations.
  const degrees=(Math.atan2(p[1],p[0])-W*(t+epoch))*180/Math.PI;
  const longitude=(((degrees+180)%360)+360)%360-180;
  contact={positionM:p.slice(),velocityMps:v.slice(),downrangeM:(angle-W*(t+epoch))*R,referenceLatitudeDeg:Math.asin(clamp(p[2]/norm(p),-1,1))*180/Math.PI,referenceLongitudeDeg:longitude,projectedGeography:site.geo,terrainElevationM:site.elevationM,referenceElevationM:datum,contactAltitudeM:site.heightM,terrainSource:site.source,terrainCollisionMode:site.elevationM===null?'reference-sphere':'coarse-geographic-elevation',groundFrame:'launch-relative rotating spherical Earth; not geographic coordinates',speedMps:speed,waterOrLandUnverified:true,target:null};
  const surfaceClass=classifySurface(site.geo,site.elevationM);
  contact.surfaceClass=surfaceClass;
  const radial=dot(groundRelative(p,v).vr,unit(p));
  contact.verticalSpeedMps=radial;contact.horizontalSpeedMps=Math.sqrt(Math.max(0,speed*speed-radial*radial));
  contact.kineticEnergyJ=.5*mass()*speed*speed;
  /* Impact destruction: contact above survivable speed (splashdown
   * ~6.7 m/s under mains; 15 m/s is already a lethal, structure-
   * crushing arrival, impactG over a 1 m crush distance) destroys
   * the capsule. It must never sit intact at the surface after a
   * 400+ m/s arrival (owner report 2026-12-16). */
  contact.destroyed=speed>15;destroyed=contact.destroyed;
  contact.impactG=speed*speed/(2*G);
  if(destroyed&&!failure){failure='impact-destruction';failedAt=t;}
  const horizontal=contact.horizontalSpeedMps;
  const candidate=surfaceClass.kind==='open-water-candidate'&&speed<=15;
  contact.waterEntry=candidate?waterEntry(Math.max(0,-radial),mass(),{horizontalSpeedMps:horizontal}):null;
  // Only intact parachute-assisted contacts enter the live water phase.
  // Impact diagnostics do not imply an intact, floating pressure vessel.
  if(candidate&&mainAt!==null&&!failure&&radial<=0){
   const up=unit(p),east=unit(cross([0,0,1],up)),north=unit(cross(up,east)),axis=unit(scale(relative(p,v).vr,-1));
   const forward=Math.max(1e-9,dot(axis,up));
   // Same base-first orientation proxy used by the descent renderer.
   const vr=groundRelative(p,v).vr;
   waterSession=createWaterEntry(-radial,mass(),{initialEastMps:dot(vr,east),initialNorthMps:dot(vr,north),ocean:opts.ocean,durationS:30,initialTiltEastRad:Math.atan2(dot(axis,east),forward),initialTiltNorthRad:Math.atan2(dot(axis,north),forward)});
   waterStartT=t;waterDirection=east;waterNorth=north;waterTerminalPhase=phase;
   contact.waterEntry=waterSession.report();done=false;phase='water-entry';
  }
  actualThrustN=0;massFlowKgS=0;emit(phase);
  /* Debris keeps falling/burning after the tracked fragment
   * contacts; the mission is not done (and fragments are not
   * frozen) until every fragment has burned or impacted. */
  if(debris&&!debris.resolved&&!waterSession)done=false;
 }
 function advanceWater(dt){
  const prior=waterSession.report().elapsedS;waterSession.advance(dt);const w=waterSession.report();
  t+=w.elapsedS-prior;
  const spin=W*(t-waterStartT),c=Math.cos(spin),s=Math.sin(spin),rotate=x=>[c*x[0]-s*x[1],s*x[0]+c*x[1],x[2]];
  const radial=unit(rotate(contact.positionM)),east=rotate(waterDirection),north=rotate(waterNorth);
  p=add(add(scale(radial,R+contact.contactAltitudeM-w.finalDepthBelowContactM),scale(east,w.eastDisplacementM)),scale(north,w.northDisplacementM));
  v=add(add(add(scale(radial,-w.finalVerticalSpeedMps),scale(east,w.finalEastSpeedMps)),scale(north,w.finalNorthSpeedMps)),[-W*p[1],W*p[0],0]);
  const aNow=Math.atan2(p[1],p[0]);angle+=Math.atan2(Math.sin(aNow-lastAngle),Math.cos(aNow-lastAngle));lastAngle=aNow;
  contact.waterEntry=w;
  glow*=Math.exp(-(w.elapsedS-prior)/1.8);
  if(waterSession.done){done=true;phase=waterTerminalPhase;emit('water-entry-model-complete');emit(phase);}
  return snapshot();
 }
 function step(dt=.1){
  if(done)return snapshot();if(!(dt>0&&dt<=.5))throw Error('Return step must be 0–0.5 s');
  if(waterSession)return advanceWater(dt);
  if(contact&&debris&&!debris.resolved){advanceDebris(dt);t+=dt;glow*=Math.exp(-dt/1.8);
   if(debris.resolved||t>18000){done=true;emit('debris-resolved');}return snapshot();}
  // An initial surface state is contact now, not after a synthetic free-fall step.
  if(ground(p,t).clearanceM<=0){finishContact();return snapshot();}
  const m0=metrics(),descending=dot(p,v)<0,clearance=ground(p,t).clearanceM;
  // Finite roll response; signed bank changes crossrange, not just vertical lift.
  if(drogueAt===null&&!failure)bank+=clamp(bankCommand-bank,-15*dt,15*dt);
  // Finite mass-limited retrograde acceleration, sampled from live motion.
  const localUp=unit(p),localTangent=add(v,scale(localUp,-dot(v,localUp))),mStart=mass();
  const burnKg=phase==='deorbit'&&m0.h>120000&&burnEnabled&&remainingDv>1e-8?Math.min(fuelKg,thrustN*dt/ve,mStart*(-Math.expm1(-remainingDv/ve))):0;
  const delivered=burnKg>0?ve*Math.log(mStart/(mStart-burnKg)):0;
  const burnAccel=scale(unit(localTangent),-delivered/dt);
  actualThrustN=burnKg*ve/dt;massFlowKgS=burnKg/dt;
  const acceleration=(p,v,at)=>add(accel(p,v,at),burnAccel);
  if(!trunkJettisoned&&m0.h<130000&&descending)trunkJettisoned=true; if(entryAt===null&&m0.h<=120000&&descending){phase='entry';entryAt=t;emit('entry');}
  if(!failure?.includes('breakup')&&!chuteFailed&&descending){
   if(commandChute){commandChute=false;if(drogueAt===null){if(clearance<=VEHICLE.drogueDeployAltM&&m0.speed<=180){drogueAt=t;phase='drogue';emit('drogue');}else failChute();}else if(mainAt===null){if(clearance<=VEHICLE.mainDeployAltM&&m0.speed<=80 /* deep-local-45 main gate matches physics; drogue terminal at full mass ~62 m/s never reached old 55 gate */){mainAt=t;phase='main';emit('main');}else failChute();}}
   if(chuteMode==='auto'){
    if(drogueAt===null&&clearance<=VEHICLE.drogueDeployAltM&&m0.speed<=180){drogueAt=t;phase='drogue';emit('drogue');}
    if(drogueAt!==null&&mainAt===null&&clearance<=VEHICLE.mainDeployAltM&&m0.speed<=80 /* deep-local-45 main gate matches physics; drogue terminal at full mass ~62 m/s never reached old 55 gate */){mainAt=t;phase='main';emit('main');}
   }
   if(mainAt===null&&clearance<150)failChute();
  }else commandChute=false;
  const k1p=v,k1v=acceleration(p,v,t),k2p=add(v,scale(k1v,dt/2)),k2v=acceleration(add(p,scale(k1p,dt/2)),k2p,t+dt/2),k3p=add(v,scale(k2v,dt/2)),k3v=acceleration(add(p,scale(k2p,dt/2)),k3p,t+dt/2),k4p=add(v,scale(k3v,dt)),k4v=acceleration(add(p,scale(k3p,dt)),k4p,t+dt);
  const sum=(a,b,c,d)=>a.map((x,i)=>(x+2*b[i]+2*c[i]+d[i])*dt/6);
  const p0=p.slice(),v0=v.slice(),t0=t,stepDt=dt;
  p=add(p,sum(k1p,k2p,k3p,k4p));v=add(v,sum(k1v,k2v,k3v,k4v));t+=dt;
  let crossed=false;
  if(ground(p,t).clearanceM<=0&&ground(p0,t0).clearanceM>0){let lo=0,hi=1;const dp=add(p,scale(p0,-1)),dV=add(v,scale(v0,-1));for(let k=0;k<24;k++){const m=(lo+hi)/2;if(ground(add(p0,scale(dp,m)),t0+m*dt).clearanceM>0)lo=m;else hi=m;}p=add(p0,scale(dp,hi));v=add(v0,scale(dV,hi));dt*=hi;t=t0+dt;crossed=true;}
  const fraction=dt/stepDt;fuelKg=Math.max(0,fuelKg-burnKg*fraction);burnedDv+=delivered*fraction;remainingDv=Math.max(0,remainingDv-delivered*fraction);
  if(phase==='deorbit'&&remainingDv<=1e-8){phase='coast';if(burnedDv>0)emit('deorbit-burn-complete');}
  if(phase==='deorbit'&&remainingDv>1e-8&&fuelKg<=1e-9){phase='coast';emit('deorbit-fuel-exhausted');}
  const aNow=Math.atan2(p[1],p[0]);angle+=Math.atan2(Math.sin(aNow-lastAngle),Math.cos(aNow-lastAngle));lastAngle=aNow;
  thermal(m0,metrics(),dt);advanceDebris(dt);
  /* route-audit standing rule: breakup debris inherits velocity and keeps integrating gravity+drag+heating to contact — never frozen at failedAt+8 */
  if(!done&&(crossed||ground(p,t).clearanceM<=0))finishContact();
  if(!done&&t>18000){done=true;phase='timeout';emit(phase);}
  if(done){actualThrustN=0;massFlowKgS=0;}
  return snapshot();
 }
 return {step,snapshot,controls,get done(){return done;}};
}
const api={create,R,MU,VEHICLE,SHIELD_CAPACITY_JM2,density,heatIndicator,projectedGeography,terrainAt,classifySurface,waterEntry,createWaterEntry,flotationEquilibrium,createOceanField,writeOceanSurface,splashDisturbance,concentrateOceanMesh,createAtmosphericWeather,createArchivedWeather};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseDragonReturn=api;
})(typeof window!=='undefined'?window:globalThis);
