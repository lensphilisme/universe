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
const norm=v=>Math.hypot(v[0],v[1],v[2]),scale=(v,s)=>[v[0]*s,v[1]*s,v[2]*s],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],dot=(a,b)=>0+a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth01=x=>{x=clamp(x);return x*x*(3-2*x);} /* deep-local-121 same reef curve as guidance */,unit=v=>scale(v,1/Math.max(1e-12,norm(v)));
/* deep-local-76: pooled-output variants for per-step/per-frame paths.
 * Into functions write into a caller-owned scratch object/array and
 * return it; the plain wrappers keep allocating a fresh result, so
 * snapshot/public ownership semantics are unchanged. Arithmetic and
 * key order match the allocating versions exactly. */
const WEATHER_KEYS=['eastMps','northMps','densityMultiplier','windMps','source','dataset','stationId','profileTimeMs','profileLatitudeDeg','profileLongitudeDeg','observed','localObservationVerified'];
function clearWeather(out){const wind=Array.isArray(out.windMps)&&out.windMps.length===3?out.windMps:[0,0,0];
 for(const k of WEATHER_KEYS)delete out[k];return wind;}
const layers=[[0,1.225],[10,.4135],[20,.08891],[30,.01841],[40,.003996],[50,.001027],[60,.0003097],[70,.0000828],[80,.00001846],[90,.000003416],[100,5.6e-7],[110,9.7e-8],[120,2.2e-8],[150,2.1e-9],[200,2.8e-10],[300,2.4e-11],[400,3.7e-12],[600,1.5e-13],[1000,3e-15]];
function density(h){if(!Number.isFinite(h))return 0; /* deep-local-101: NaN altitude NaN density/heat/drag */const km=Math.max(0,h/1000);for(let i=1;i<layers.length;i++){const b=layers[i][0],y=layers[i][1];if(km<=b){const a=layers[i-1][0],x=layers[i-1][1];return Math.exp(Math.log(x)+(km-a)/(b-a)*Math.log(y/x));}}return layers[layers.length-1][1]*Math.exp(-(km-1000)/150);}
function heatIndicator(rho,speed){if(!Number.isFinite(rho)||rho<=0||!Number.isFinite(speed)||speed<=0)return 0;return 1.7415e-4*Math.sqrt(rho/1.8)*speed**3;} /* deep-local-101: NaN rho/speed NaN heat */
const profiles={shallow:65000,nominal:25000,steep:-90000};
const DEBRIS_FRACTIONS=[.34,.18,.12,.09,.07,.05,.04,.03,.03,.02,.02,.01];
function debrisHash(i,x){const s=Math.sin((i+1)*127.1+x*311.7)*43758.5453;return s-Math.floor(s);}
const wrapDeg=d=>((d+180)%360+360)%360-180;
// Solver frame is true ECI: +Z north polar axis, +X the equator point
// on the frame longitude meridian at t=0, +Y east of it. Latitude is
// asin(z/r); longitude is the frame longitude plus the inertial
// longitude minus Earth rotation since t=0. A co-rotating pad at the
// frame latitude/longitude stays fixed.
function projectedGeographyInto(out,p,seconds,frame){
 if(!out||!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!Number.isFinite(p[2])||!Number.isFinite(seconds))return null; /* deep-local-101 */
 if(!frame||!Number.isFinite(frame.latitudeDeg)||Math.abs(frame.latitudeDeg)>90||!Number.isFinite(frame.longitudeDeg))return null;
 const r=norm(p);if(!(r>0))return null;
 const spin=(frame.rotationRateRadS??W)*seconds;
 out.latitudeDeg=Math.asin(clamp(p[2]/r,-1,1))*180/Math.PI;
 out.longitudeDeg=wrapDeg(frame.longitudeDeg+(Math.atan2(p[1],p[0])-spin)*180/Math.PI);
 return out;
}
function projectedGeography(p,seconds,frame){return projectedGeographyInto({},p,seconds,frame);}
function terrainAt(dem,geo){
 if(!geo||!dem||!(Array.isArray(dem.heights)||ArrayBuffer.isView(dem.heights))||!Number.isInteger(dem.width)||!Number.isInteger(dem.height)||dem.width<2||dem.height<2||dem.heights.length!==dem.width*dem.height)return null;
 if(Math.abs(geo.latitudeDeg)>(dem.missingPolarCoverageBeyondDegrees??90))return null;
 const w=dem.width,h=dem.height,periodic=Math.abs(w*dem.spacingDegrees-360)<1e-8,u=(wrapDeg(geo.longitudeDeg)+180)/360*(periodic?w:w-1),v=(90-geo.latitudeDeg)/180*(h-1);
 const i=Math.floor(u),j=Math.min(h-2,Math.floor(v)),a=u-i,b=v-j;
 const v0=dem.heights[j*w+i],v1=dem.heights[j*w+(i+1)%w],v2=dem.heights[(j+1)*w+i],v3=dem.heights[(j+1)*w+(i+1)%w];
 if(!(Number.isFinite(v0)&&Number.isFinite(v1)&&Number.isFinite(v2)&&Number.isFinite(v3)))return null;
 const top=v0+(v1-v0)*a,bottom=v2+(v3-v2)*a;
 const height=top+(bottom-top)*b;
 return Math.max(0,height); // dataset models the ocean surface, not its floor
}
// Derived from Natural Earth 1:110m country polygons (public domain).
// Source fixture SHA-256 08e341606e8391e458c3f08deb312de664b56bfae376064c5aa0aee6681a5f55.
// Each 3 degree cell has a 0.25 degree buffer. U = mixed/uncertain.
// Country outlines omit small islands and some inland waters, so even W/L
// are candidates, never verified shoreline or navigable water.
const surfaceRows=["W120","W120","W28U29W18U3W12U3W27","W22U18L12U4W7U7W4U4W12U6W24","W18U23L11U2W10U5W9U6W4U11W6U6W9","W17U19W4U2L9U3W23U4W1U8L6U15W9","U1W3U34W3U3L6U3W12U8W4U11L14U5L2U11","U7L6U2L5U20W1U3L3U9W7U6L1U16L30U2L1U1","U7L22U11W2U2L1U4W2U5W6U7L2U4L8U2L34U1","W3U4L1U6L14U2W1U8W3U5W14U2L2U5L41U9","W4U12L12U3W2U2L1U4W4U2W11U3W1U9L36U11W3","W4U6W5U2L12U6L4U3W14U5W1U7L35U4W3U4W5","W15U3L14U2L6U2W14U10L39U3W3U3W6","W17U3L13U1L2U7W14U5L44U3W3U1W7","W18U2L16U7W15U2L4U2L3U5L1U3L27U3W12","W18U1L17U4W16U11L2U5L1U4L24U6W11","W18U1L15U3W19U2L1U15L1U4L20U5W2U2W12","W18U2L14U2W20U17L3U3L20U5W1U3W12","W19U3L11U2W21U5L2U2W1U7L26U2W1U6W12","W20U3L5U6W22U2L5U9L3U2L23U1W2U2W15","W21U3L3U8W20U2L13U3L2U5L19U2W19","W21U4L2U1W4U3W19U2L15U2L3U7L16U2W19","W6U3W13U3L2U1W1U6W19U1L16U3L3U4W1U3L3U3L4U6W19","W7U2W15U8W1U6W15U1L17U3L3U2W3U2L2U5L3U3W2U1W19","W25U14W15U1L17U3L1U3W5U1L1U3W2U2L2U2W2U2W19","W28U5W2U2W17U1L18U5W6U3W5U3L1U1W2U3W18","W30U10W14U2L18U4W6U4W4U5W2U4W17","W31U6L2U4W12U2L3U2L14U1W8U3W4U4W2U5W17","W33U2L5U4W12U8L11U2W9U2W3U4W2U3W1U1W18","W33U2L7U2W18U2L10U2W16U3W1U2L1U4W17","W32U2L9U4W15U2L9U2W17U16W2U1W9","W32U2L11U4W14U2L7U2W19U19W8","W32U2L14U1W14U2L7U2W20U9W1U10W6","W33U2L12U2W15U1L8U1W2U1W21U13W2U2W5","W34U1L11U2W15U2L8U1W1U2W24U5W1U2W6U1W4","U1W33U3L9U2W15U2L7U5W23U4L1U4W6U2W2U1","W36U1L9U2W15U2L6U2W1U1L1U1W21U3L7U2W4U2W3U1","W36U1L7U3W17U1L6U1W2U3W20U2L10U2W3U2W4","W36U1L6U2W19U2L4U2W2U2W21U2L11U2W8","W36U1L6U1W20U2L4U2W25U2L11U2W8","W36U1L5U2W21U2L2U2W27U1L2U6L3U2W8","W35U2L3U3W22U5W28U4W2U3L2U2W6U2W1","W35U1L3U3W64U5W6U3","W35U1L2U3W66U3W7U3","W35U1L1U2W69U2W5U4W1","W34U2L1U2W76U3W2","W34U7W41U2W36","W34U4W1U2W79","W35U4W81","W120","W120","W37U5W35U3W9U1W3U3W1U2W5U2W14","W36U4W30U14W1U28W7","W25U3W6U6W15U19L8U5L23U8W2","W11U29W13U4L25U2L30U4W2","W5U1W1U8L8U4L7U5W4U3W2U7L59U2W4","W5U7L21U13W1U4L62U3W4","U4W3U4L25U14L63U6W1","U13L103U4","U1L118U1"];
const surfaceCells=surfaceRows.map(row=>{const cells=[];for(const m of row.matchAll(/([LWU])(\d+)/g))cells.push(m[1],Number(m[2]));return cells;});
function classifySurface(geo,elevationM){
 const source='Natural Earth 1:110m country outlines, buffered 3-degree cells';
 if(!geo||!Number.isFinite(geo.latitudeDeg)||!Number.isFinite(geo.longitudeDeg)||Math.abs(geo.latitudeDeg)>85||!Number.isFinite(elevationM))return {kind:'unknown',source,verified:false};
 /* root284 abort recovery float timing: the 3-degree cell at the
  * Cape is 'L', so every abort splashdown kilometres offshore in
  * the Atlantic classified land, never floated, and the canopy
  * stayed inflated at contact. Measured DEM elevation at/below
  * sea level is the water evidence (same law as the guidance
  * route's UniverseRealism.surfaceClass node<=0); the coarse
  * cell only arbitrates the 0..1 m shoreline band and conflicts. */
 if(elevationM<=0)return {kind:'open-water-candidate',source:'DEM elevation at/below sea level; '+source,verified:false};
 const j=Math.min(59,Math.floor((90-geo.latitudeDeg)/3)),i=Math.floor((wrapDeg(geo.longitudeDeg)+180)/3);
 let end=0,cell='U';const cells=surfaceCells[j];
 for(let k=0;k<cells.length;k+=2){end+=cells[k+1];if(i<end){cell=cells[k];break;}}
 return {kind:cell==='L'?'land-candidate':cell==='W'&&elevationM<=1?'open-water-candidate':'unknown',source,verified:false};
}
// Vertical base-first hydrodynamic diagnostic; not a validated hull,
// slamming, attitude, flotation, wave or crew-survival simulation.
// Hydrostatic properties of the same provisional tapered hull. Draft and
// metacentric height are upright small-angle estimates, not measured
// Dragon hydrostatics. A negative GM flags instability of that assumed hull.
function hullVolume(h,radius,k){return Math.PI*(radius*radius*h+radius*k*h*h+k*k*h*h*h/3);}
function flotationEquilibrium(massKg,model={}){
 if(!model||typeof model!=='object')model={}; /* deep-local-101 */
 if(!Number.isFinite(massKg)||massKg<=0)return null;
 const rho=1025,radius=1.85,height=3.7,topRadius=.75,k=(topRadius-radius)/height;
 const cg=Number.isFinite(model.comAboveBaseM)&&model.comAboveBaseM>=0&&model.comAboveBaseM<=height?model.comAboveBaseM:1.4;
 const volume=h=>hullVolume(h,radius,k);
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
 if(!config||typeof config!=='object')config={}; /* deep-local-101 */
 const current=[config.currentEastMps,config.currentNorthMps].map(x=>Number.isFinite(x)?clamp(x,-3,3):0);
 const waves=(Array.isArray(config.waves)?config.waves:[]).slice(0,4).filter(w=>w&&Number.isFinite(w.amplitudeM)&&Number.isFinite(w.periodS)&&w.periodS>=3&&w.periodS<=30&&w.amplitudeM>0).map(w=>{
  const omega=2*Math.PI/w.periodS,k=omega*omega/G,heading=Number.isFinite(w.headingRad)?w.headingRad:0;
  return {a:Math.min(w.amplitudeM,1,.12/k),omega,k,e:Math.cos(heading),n:Math.sin(heading),phase:Number.isFinite(w.phaseRad)?w.phaseRad:0};
 });
 const zero=waves.reduce((sum,w)=>sum+w.a*Math.cos(w.phase),0);
 function sampleInto(out,e,n,t){
  let height=-zero,rate=0,slopeE=0,slopeN=0,u=current[0],v=current[1];
  for(const w of waves){
   const q=w.k*(w.e*e+w.n*n)-w.omega*t+w.phase,cs=Math.cos(q),sn=Math.sin(q);
   height+=w.a*cs;rate+=w.a*w.omega*sn;
   slopeE-=w.a*w.k*w.e*sn;slopeN-=w.a*w.k*w.n*sn;
   u+=w.a*w.omega*w.e*cs;v+=w.a*w.omega*w.n*cs;
  }
  out.heightM=height||0;out.verticalVelocityMps=rate||0;out.slopeEast=slopeE||0;
  out.slopeNorth=slopeN||0;out.eastVelocityMps=u||0;out.northVelocityMps=v||0;
  return out;
 }
 function sample(e,n,t){return sampleInto({},e,n,t);}
 return {sample,sampleInto,description:{source:'synthetic local Airy waves and uniform current',waveCount:waves.length,currentEastMps:current[0],currentNorthMps:current[1],observed:false}};
}
// Write heights and analytic normals into an existing local XY mesh.
// The caller owns a fixed-size buffer; no new geometry or grid allocation
// occurs per update. Coordinates stay anchored to the first-contact datum.
// A bounded presentation-only outgoing ring from the original contact.
// Difference-of-Gaussians radial profile has zero integral on an infinite
// radial plane (before the local edge taper); it is not solved fluid flow.
// The source is live impact speed and time, never a scripted timeline.
function splashDisturbanceInto(out,east,north,seconds,verticalSpeedMps){
 if(!(seconds>0&&seconds<16&&verticalSpeedMps>0)){out.heightM=0;out.slopeEast=0;out.slopeNorth=0;return out;}
 const radius=Math.hypot(east,north),center=2+2.5*seconds,width=1.5+.12*seconds;
 const amplitude=Math.min(.55,.035*verticalSpeedMps)*(1-Math.exp(-seconds*5))*Math.exp(-seconds/4);
 const x=(radius-center)/width,profile=(1-x*x)*Math.exp(-.5*x*x);
 const height=amplitude*profile,dr=amplitude*Math.exp(-.5*x*x)*(x*x*x-3*x)/width;
 const inv=radius>1e-8?1/radius:0;
 out.heightM=height;out.slopeEast=dr*east*inv;out.slopeNorth=dr*north*inv;
 return out;
}
function splashDisturbance(east,north,seconds,verticalSpeedMps){
 return splashDisturbanceInto({},east,north,seconds,verticalSpeedMps);}
// Redistribute the same vertices toward the center; edges and indices stay
// fixed. The inner spacing is finer without increasing triangle count.
function concentrateOceanMesh(positions,halfExtent){
 if(!Number.isFinite(halfExtent)||halfExtent<=0||positions.length%3!==0)return false;
 for(let i=0;i<positions.length;i+=3)for(let j=0;j<2;j++){
  const x=clamp(positions[i+j]/halfExtent,-1,1);positions[i+j]=halfExtent*Math.sign(x)*Math.abs(x)**1.7||0;
 }
 return true;
}
const _oceanQ={heightM:0,verticalVelocityMps:0,slopeEast:0,slopeNorth:0,eastVelocityMps:0,northVelocityMps:0};
const _oceanRing={heightM:0,slopeEast:0,slopeNorth:0};
function writeOceanSurface(field,positions,normals,centerEast,centerNorth,seconds,disturbance=null){
 if(!field||typeof field.sample!=='function'||positions.length!==normals.length||positions.length%3!==0||positions.length>3*33*33)return false;
 if(!(Number.isFinite(centerEast)&&Number.isFinite(centerNorth)&&Number.isFinite(seconds)))return false;
 const sampleInto=typeof field.sampleInto==='function'?field.sampleInto:null;
 for(let i=0;i<positions.length;i+=3){
  const q=sampleInto?sampleInto(_oceanQ,centerEast+positions[i],centerNorth+positions[i+1],seconds)
   :field.sample(centerEast+positions[i],centerNorth+positions[i+1],seconds);
  let h=q.heightM,e=q.slopeEast,n=q.slopeNorth;
  if(disturbance){
   const ring=splashDisturbanceInto(_oceanRing,centerEast+positions[i],centerNorth+positions[i+1],seconds,disturbance.verticalSpeedMps);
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
 const seaOut={heightM:0,verticalVelocityMps:0,slopeEast:0,slopeNorth:0,eastVelocityMps:0,northVelocityMps:0};
 const nextSeaOut={heightM:0,verticalVelocityMps:0,slopeEast:0,slopeNorth:0,eastVelocityMps:0,northVelocityMps:0};
 function volume(h){const z=clamp(h,0,height),s=(topRadius-radius)/height;return Math.PI*(radius*radius*z+radius*s*z*z+s*s*z*z*z/3);}
 function advance(seconds){
  if(!(seconds>0)||status!=='integrating-water-entry')return;
  acc+=seconds;
  while(acc+1e-10>=dt&&status==='integrating-water-entry'){
   acc=Math.max(0,acc-dt);
   const sea=ocean.sampleInto(seaOut,east,north,steps*dt),immersion=depth+sea.heightM;
   const relativeDown=v+sea.verticalVelocityMps,relE=u-sea.eastVelocityMps,relN=n-sea.northVelocityMps,relSpeed=Math.hypot(relE,relN);
   const wet=clamp(immersion/.1),buoy=rho*G*volume(immersion),drag=.5*rho*cd*area*wet*relativeDown*Math.abs(relativeDown),force=buoy+drag;
   const sideArea=2*radius*clamp(immersion,0,height),factor=.5*rho*cd*sideArea*relSpeed,dragE=factor*relE,dragN=factor*relN;
   const total=Math.hypot(force,dragE,dragN);
   currentG=total/massKg/G;peakForce=Math.max(peakForce,total);peakG=Math.max(peakG,currentG);
   v+=(G-force/massKg)*dt;depth+=v*dt;
   u-=dragE/massKg*dt;n-=dragN/massKg*dt;east+=u*dt;north+=n*dt;steps++;
   const nextSea=ocean.sampleInto(nextSeaOut,east,north,steps*dt),nextImmersion=depth+nextSea.heightM;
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
 function report(){const sea=ocean.sampleInto(seaOut,east,north,steps*dt),desc=ocean.description;return {status,elapsedS:steps*dt,initialVerticalSpeedMps:speedDown,initialHorizontalSpeedMps:Math.hypot(initialEast,initialNorth),
  peakImmersionM:peakDepth,peakWaterForceN:peakForce,peakSpecificForceG:peakG,currentSpecificForceG:currentG,finalImmersionM:depth+sea.heightM,finalDepthBelowContactM:depth,finalVerticalSpeedMps:v,
  horizontalDisplacementM:Math.hypot(east,north),eastDisplacementM:east,northDisplacementM:north,finalHorizontalSpeedMps:Math.hypot(u,n),finalEastSpeedMps:u,finalNorthSpeedMps:n,ocean:{source:desc.source,waveCount:desc.waveCount,currentEastMps:desc.currentEastMps,currentNorthMps:desc.currentNorthMps,observed:desc.observed,heightM:sea.heightM,verticalVelocityMps:sea.verticalVelocityMps,slopeEast:sea.slopeEast,slopeNorth:sea.slopeNorth,eastVelocityMps:sea.eastVelocityMps,northVelocityMps:sea.northVelocityMps},assumedDensityKgM3:rho,assumedBaseRadiusM:radius,assumedHeightM:height,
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
 const lon0=frame.longitudeDeg*Math.PI/180;
 const geoOut={latitudeDeg:0,longitudeDeg:0};
 function sampleInto(out,pos,seconds,h){
  const geo=projectedGeographyInto(geoOut,pos,seconds,frame);if(!geo)return null;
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
  const ge0=-Math.sin(lon),ge1=Math.cos(lon);
  const gn0=-Math.sin(lat)*Math.cos(lon),gn1=-Math.sin(lat)*Math.sin(lon),gn2=Math.cos(lat);
  const ew0=ge0*u+gn0*v,ew1=ge1*u+gn1*v,ew2=0*u+gn2*v;
  // Geographic ECI -> solver ECI: rotate about the polar axis by
  // minus the frame longitude (solver +X is that meridian at t=0).
  const cl=Math.cos(lon0),sl=Math.sin(lon0);
  const windMps=clearWeather(out);
  windMps[0]=cl*ew0+sl*ew1;windMps[1]=-sl*ew0+cl*ew1;windMps[2]=ew2;
  out.eastMps=u;out.northMps=v;out.densityMultiplier=1;out.windMps=windMps;
  out.source=radiosonde?'archived radiosonde profile':'archived forecast profile';
  out.dataset=pack.source;out.stationId=radiosonde?best.stationId??null:null;
  out.profileTimeMs=best.timeMs;out.profileLatitudeDeg=best.latitudeDeg;
  out.profileLongitudeDeg=best.longitudeDeg;out.observed=radiosonde;
  out.localObservationVerified=false;
  return out;
 }
 function sample(pos,seconds,h){return sampleInto({windMps:[0,0,0]},pos,seconds,h);}
 return {sample,sampleInto};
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
 function calmInto(out,source){
  const windMps=clearWeather(out);windMps[0]=0;windMps[1]=0;windMps[2]=0;
  out.eastMps=0;out.northMps=0;out.densityMultiplier=1;out.windMps=windMps;
  out.source=source;out.observed=false;return out;
 }
 function sampleInto(out,pos,seconds,altitudeM=norm(pos)-R){
  const h=Math.max(0,altitudeM);
  if(enabled&&archive){const archived=archive.sampleInto(out,pos,seconds,h);if(archived)return archived;}
  if(!enabled||h>=80000)return calmInto(out,enabled?'synthetic weather':'rotating standard atmosphere');
  // up=unit(pos), e=unit([0,0,1] x up), n=unit(up x e), scalarised.
  const upS=1/Math.max(1e-12,norm(pos));
  const up0=pos[0]*upS,up1=pos[1]*upS,up2=pos[2]*upS;
  const cx0=0*up2-1*up1,cx1=1*up0-0*up2,cx2=0*up1-0*up0;
  const eS=1/Math.max(1e-12,Math.hypot(cx0,cx1,cx2));
  const e0=cx0*eS,e1=cx1*eS,e2=cx2*eS;
  // Avoid a singular east/north basis at the solver poles.
  if(Math.hypot(e0,e1,e2)<.5)return calmInto(out,'synthetic weather; polar fallback');
  const nx0=up1*e2-up2*e1,nx1=up2*e0-up0*e2,nx2=up0*e1-up1*e0;
  const nS=1/Math.max(1e-12,Math.hypot(nx0,nx1,nx2));
  const n0=nx0*nS,n1=nx1*nS,n2=nx2*nS;
  const lon=Math.atan2(pos[1],pos[0])-spin*seconds,lat=Math.asin(clamp(up2,-1,1));
  const fade=1-clamp((h-50000)/30000),boundary=Math.exp(-h/6500),jet=Math.exp(-(((h-11000)/5500)**2));
  const wave=Math.sin(4*lon+3*lat+seconds/900+phase),pulse=Math.sin(11*lon-5*lat+seconds/28+phase);
  const u=fade*(east*boundary+jetEast*jet+gust*boundary*pulse);
  const v=fade*(north*boundary+jetNorth*jet+gust*.6*boundary*Math.cos(9*lon+4*lat-seconds/37+phase));
  const windMps=clearWeather(out);
  windMps[0]=e0*u+n0*v;windMps[1]=e1*u+n1*v;windMps[2]=e2*u+n2*v;
  out.eastMps=u;out.northMps=v;out.densityMultiplier=1+densityAmplitude*fade*wave;
  out.windMps=windMps;out.source='synthetic weather';out.observed=false;
  return out;
 }
 function sample(pos,seconds,altitudeM){return sampleInto({windMps:[0,0,0]},pos,seconds,altitudeM);}
 return {sample,sampleInto,enabled};
}
const Components=root.UniverseComponents||
 (typeof require==='function'?require('./universe-components.js'):null);
const Draco=root.UniverseDraco||
 (typeof require==='function'?require('./universe-draco.js'):null);
const EntryAero=root.UniverseEntryAero|| /*161*/
 (typeof require==='function'?require('./universe-entry-aero.js'):null);
function create(initial,opts={}){
 if(!opts||typeof opts!=='object')opts={}; /* deep-local-101: null opts threw on .profile */
 if(!initial||!Array.isArray(initial.position)||!Array.isArray(initial.velocity)||initial.position.length!==3||initial.velocity.length!==3||![...initial.position,...initial.velocity].every(Number.isFinite))throw Error('Invalid orbital state'); /* deep-local-101 */
 let p=initial.position.slice(),v=initial.velocity.slice(),t=0,phase='deorbit',mainAt=null,drogueAt=null,mainStartArea=null,done=false,events=[],entryAt=null,failure=null,failedAt=null;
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
 let bank=0,bankCommand=0,chuteMode='auto',commandChute=false,chuteFailed=false; /* commandChute = queued full drogue->main sequence (owner deep-local-42): any Deploy press queues, deployment fires only inside the speed/q envelope, mirroring universe-guidance.js. A press never destroys a canopy; destruction physics applies to a canopy actually deployed over-envelope (e.g. departure burn under canopy), and a sequence that never reaches the envelope still ends in parachute-failure at the ground. */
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
 const onboardCap=root.UniverseDraco?.CAPACITY??2562;
 const onboardKg0=Number.isFinite(prop.onboardKg)?Math.max(0,Math.min(onboardCap,prop.onboardKg)):nominal; /* deep-local-101: NaN/over-cap onboard in snapshot */
 let remainingDv=dv,burnedDv=0,burnEnabled=true,actualThrustN=0,massFlowKgS=0,contact=null,waterSession=null,waterStartT=null,waterDirection=null,waterNorth=null,waterTerminalPhase=null,contactSession284=false;
 let trunkJettisoned=false;
 const componentHolder={...prop,spacecraft:prop.spacecraft||'crew-dragon',
  dryKg,fuelKg,thrustN,ispS};
 const capsuleAssembly=Components?Components.createAssembly('capsule','capsule'):null;
 const trunkAssembly=Components?Components.createAssembly('trunk','trunk'):null;
 if(capsuleAssembly){
  const summaries=initial.componentSummaries||prop.componentSummaries;
  if(summaries?.capsule)Components.restoreSummary(capsuleAssembly,summaries.capsule);
  if(summaries?.trunk&&trunkAssembly)Components.restoreSummary(trunkAssembly,summaries.trunk);
  componentHolder.capsuleAssembly=capsuleAssembly;
  Draco?.ensureState(componentHolder);
 }
 let dracoAllocation=null,availableThrustN=thrustN;
 const mass=()=>trunkJettisoned?Math.min(dryKg,9500)+fuelKg:dryKg+fuelKg; /* deep-local-83: jettison never adds mass to a lighter-than-capsule ship */ /* deep-local-45 trunk jettison like physics solver */
 /* deep-local-93 heavy-entry venting, same law as
  * universe-guidance.js: entry mass above 85% of the mass
  * whose capsule terminal q equals the drogue q cap
  * (14,561 kg) never decays to the drogue gate before the
  * ground (sweep failure threshold 15.0-15.25 t), so excess
  * propellant vents to capsule + 1,500 kg reserve before
  * entry. opts.ventHold / controls({ventHold:true}) holds
  * it and physics decides; controls({vent:true}) vents on
  * command pre-entry. Vented kg recorded, never burned dv. */
 const VENT_TRIGGER_KG=Math.floor(.85*VEHICLE.drogueMaxQM2*VEHICLE.capsuleCdA/G);
 let ventedKg=0,entryMassWarning=null,ventHold=opts.ventHold===true;
 /* deep-local-160 vent jet rate: the debit is instant in the
  * solver; the gas jet is shown over a modelled 10 s vent window
  * at ventKg/10 kg/s, thrust reaction labelled thrustless-unknown
  * (vent balancing unknown, never a silent force). */
 let ventRateKgS=0,ventUntilT=-1;
 const entryMassKg=()=>Math.min(dryKg,9500)+fuelKg;
 /* deep-local-102 skip-out vent: entryAt is a first-entry
  * latch (entryElapsed and the single 'entry' event keep
  * that meaning), NOT a vent lock. Venting is gated on
  * where the vehicle is now, at the same 130 km atmosphere
  * gate as guidance vent-propellant: blocked while actually
  * in the atmosphere, after failure, or once done — and
  * allowed again when a skip-out climbs back above it, so
  * the second entry can still shed to the chute envelope. */
 function ventBlockedReason(){
  if(failure)return 'Too late to vent — vehicle has failed ('+failure+'); entry mass and parachute envelope decide.';
  if(done)return 'Too late to vent — return already complete; entry mass and parachute envelope decided.';
  if(norm(p)-R<=130000)return 'Too late to vent — already in the atmosphere; entry mass and parachute envelope decide.';
  return null;}
 function ventExcess(shedResidual=false){
  if(ventBlockedReason())return 0; /* controls() explains a late vent */
  const entryMass=entryMassKg();
  /* root277 mirror of guidance: committed-entry shed to the
   * 1,500 kg reserve (nominal residual aboard made mains
   * descent ~7.5 m/s analytic vs real ~6.7 at 9.5 t), but
   * only once the deorbit burn is done (shedResidual) or on
   * manual command — pre-deorbit only the envelope-survival
   * vent above VENT_TRIGGER_KG fires, so a held burn keeps
   * its declared inventory. */
  if(!shedResidual&&entryMass<=VENT_TRIGGER_KG)return 0;
  const targetFuel=Math.min(1500,Math.max(0,VENT_TRIGGER_KG-Math.min(dryKg,9500)));
  const ventKg=Math.max(0,fuelKg-targetFuel);
  if(!(ventKg>0))return 0;
  fuelKg-=ventKg;ventedKg+=ventKg;ventRateKgS=ventKg/10;ventUntilT=t+10;
  entryMassWarning='Entry mass '+Math.round(entryMass)+
   (entryMass>VENT_TRIGGER_KG?
   ' kg exceeds the parachute envelope (drogue gate 180 m/s, '+
   '12 kPa) — vented ':
   ' kg carries excess residual propellant for splashdown — vented ')+
   Math.round(ventKg)+
   ' kg of propellant to '+Math.round(entryMassKg())+
   ' kg entry mass. Hold venting to fly it heavy: physics decides.';
  emit('propellant-vent');
  return ventKg;}
 let dose=0,peak=0,temp=290,peakTemp=290,hotSeconds=0,damage=0,stain=0,glow=0,peakG=0,shieldRemaining=condition,lastAngle=Math.atan2(p[1],p[0]),angle=lastAngle,debris=null,destroyed=false;
 const weather=createAtmosphericWeather({...opts.weather,frame:opts.surface?.frame?{...opts.surface.frame,referenceElevationM:opts.surface.referenceElevationM}:null});
 const rhoAt=(h,w)=>density(h)*densityScale*(w?.densityMultiplier??1);
 const surface=opts.surface||null;
 const datum=Number.isFinite(surface?.referenceElevationM)?surface.referenceElevationM:0;
 /* deep-local-76 pooled scratch: weather/geo/metrics/relative results
  * are consumed immediately by the caller (snapshot copies weather
  * and vr before returning), so one scratch set per solver instance
  * replaces the per-substage object/array allocations. */
 const weatherOut={windMps:[0,0,0]},geoOut={latitudeDeg:0,longitudeDeg:0};
 const relOut={vr:[0,0,0],speed:0,weather:weatherOut};
 const metricsOut0={h:0,speed:0,vr:[0,0,0],weather:weatherOut,groundSpeed:0,rho:0,q:0,heat:0,g:0};
 const metricsOut1={h:0,speed:0,vr:[0,0,0],weather:weatherOut,groundSpeed:0,rho:0,q:0,heat:0,g:0};
 const rkP=[0,0,0],rkV=[0,0,0],rkA=[0,0,0],bisectP=[0,0,0];
 const k1p=[0,0,0],k1v=[0,0,0],k2p=[0,0,0],k2v=[0,0,0];
 const k3p=[0,0,0],k3v=[0,0,0],k4p=[0,0,0],k4v=[0,0,0];
 function rkStage(kp,kv,pos,vel,at,ba0,ba1,ba2){
  accelInto(rkA,pos,vel,at);
  kp[0]=vel[0];kp[1]=vel[1];kp[2]=vel[2];
  kv[0]=rkA[0]+ba0;kv[1]=rkA[1]+ba1;kv[2]=rkA[2]+ba2;
 }
 function ground(pos,at){
  const geo=projectedGeography(pos,epoch+at,surface?.frame);
  const elevationM=terrainAt(surface?.dem,geo);
  const heightM=elevationM===null?0:elevationM-datum;
  return {geo,elevationM,heightM,clearanceM:norm(pos)-R-heightM,source:elevationM===null?null:(surface.dem.source||'provided elevation grid')};
 }
 function groundClearance(pos,at){
  const geo=projectedGeographyInto(geoOut,pos,epoch+at,surface?.frame);
  const elevationM=terrainAt(surface?.dem,geo);
  const heightM=elevationM===null?0:elevationM-datum;
  return norm(pos)-R-heightM;
 }
 function groundSpeed(p,v){return Math.hypot(v[0]+W*p[1],v[1]-W*p[0],v[2]);}
 function relativeInto(out,p,v,at){
  const w=weather.sampleInto(weatherOut,p,epoch+at);
  out.vr[0]=(v[0]+W*p[1])+w.windMps[0]*-1;
  out.vr[1]=(v[1]-W*p[0])+w.windMps[1]*-1;
  out.vr[2]=v[2]+w.windMps[2]*-1;
  out.speed=norm(out.vr);out.weather=w;return out;
 }
 function emit(type){events.push({type,t,altitude:norm(p)-R,clearanceM:Math.max(0,groundClearance(p,t)),speed:contact?groundSpeed(p,v):relativeInto(relOut,p,v,t).speed});}
 function area(at){if(failure==='thermal-breakup'||failure==='structural-breakup')return debris?mass()/debris.largestBeta:VEHICLE.capsuleCdA;if(chuteFailed)return VEHICLE.capsuleCdA;if(mainAt!==null){const st=mainStartArea>0?mainStartArea:VEHICLE.drogueCdA;return st+(VEHICLE.mainCdA-st)*smooth01((at-mainAt)/VEHICLE.mainReefS);}if(drogueAt!==null)return VEHICLE.capsuleCdA+(VEHICLE.drogueCdA-VEHICLE.capsuleCdA)*smooth01((at-drogueAt)/VEHICLE.drogueReefS);return VEHICLE.capsuleCdA;} /* deep-local-121 smooth reef + continuous main start, matching guidance */
 function accelInto(out,p,v,at){
  const rr=norm(p),h=rr-R,w=weather.sampleInto(weatherOut,p,epoch+at,h);
  const vr0=(v[0]+W*p[1])+w.windMps[0]*-1,vr1=(v[1]-W*p[0])+w.windMps[1]*-1,vr2=v[2]+w.windMps[2]*-1;
  const speed=Math.hypot(vr0,vr1,vr2);
  const d=.5*rhoAt(h,w)*area(at)*speed*speed/mass();
  const fS=1/Math.max(1e-12,speed),fl0=vr0*fS,fl1=vr1*fS,fl2=vr2*fS;
  const upS=1/Math.max(1e-12,rr),up0=p[0]*upS,up1=p[1]*upS,up2=p[2]*upS;
  const dotUF=0+up0*fl0+up1*fl1+up2*fl2;
  const lr0=up0+fl0*-dotUF,lr1=up1+fl1*-dotUF,lr2=up2+fl2*-dotUF;
  const lS=1/Math.max(1e-12,Math.hypot(lr0,lr1,lr2));
  const ld0=lr0*lS,ld1=lr1*lS,ld2=lr2*lS;
  const bankRad=bank*Math.PI/180,cosB=Math.cos(bankRad),sinB=Math.sin(bankRad);
  const bk0=ld0*cosB+(fl1*ld2-fl2*ld1)*sinB;
  const bk1=ld1*cosB+(fl2*ld0-fl0*ld2)*sinB;
  const bk2=ld2*cosB+(fl0*ld1-fl1*ld0)*sinB;
  const liftS=drogueAt===null&&h<130000&&speed>900&&!failure?.includes('breakup')?d*VEHICLE.liftToDrag:null;
  const gS=-MU/rr**3;
  out[0]=(p[0]*gS+fl0*-d)+(liftS===null?0:bk0*liftS);
  out[1]=(p[1]*gS+fl1*-d)+(liftS===null?0:bk1*liftS);
  out[2]=(p[2]*gS+fl2*-d)+(liftS===null?0:bk2*liftS);
  return out;
 }
 function metricsInto(out){
  const h=norm(p)-R,w=weather.sampleInto(weatherOut,p,epoch+t,h);
  const g0=v[0]+W*p[1],g1=v[1]-W*p[0],g2=v[2];
  const vr0=g0+w.windMps[0]*-1,vr1=g1+w.windMps[1]*-1,vr2=g2+w.windMps[2]*-1;
  const speed=Math.hypot(vr0,vr1,vr2),gSpeed=Math.hypot(g0,g1,g2);
  const rho=rhoAt(h,w),q=.5*rho*speed*speed;
  out.h=h;out.weather=w;out.groundSpeed=gSpeed;out.rho=rho;
  if(waterSession){out.speed=gSpeed;out.vr[0]=g0;out.vr[1]=g1;out.vr[2]=g2;
   out.q=0;out.heat=0;out.g=waterSession.report().currentSpecificForceG;return out;}
  out.speed=speed;out.vr[0]=vr0;out.vr[1]=vr1;out.vr[2]=vr2;
  out.q=q;out.heat=heatIndicator(rho,speed);out.g=q*area(t)/mass()/G;return out;
 }
 function stepComponents(dt,contact=false,water=false){
  if(!Components||!(dt>0))return;
  const m=metricsInto(metricsOut1);
  const descending=dot(p,v)<0;
  const _ori=contact?'axial':m.speed>500&&descending?'shield':'axial';
  const env={altitudeM:m.h,densityKgM3:m.rho,speedMps:m.speed,
   qPa:m.q,heatWm2:m.heat,loadG:m.g,aoaDeg:contact?0:_ori==='shield'?12:8,
   orientation:_ori,
   propellantKg:fuelKg,contact,waterContact:water};
  if(capsuleAssembly)Components.stepAssembly(capsuleAssembly,env,dt);
  if(trunkAssembly&&!trunkJettisoned)
   Components.stepAssembly(trunkAssembly,{...env,aoaDeg:62,
    orientation:m.speed>2500&&descending?'tumbling':'axial'},dt);
  componentHolder.fuelKg=fuelKg;
  if(Draco?.capability)availableThrustN=
   Draco.capability(componentHolder,'aft',
    Components.ambient(m.h).pressurePa).actualThrustN;
 }
 function snapshot(){const m=metricsInto(metricsOut0),surfaceState=ground(p,t);
  const upS=1/Math.max(1e-12,norm(p));
  const radialSpeed=0+m.vr[0]*(p[0]*upS)+m.vr[1]*(p[1]*upS)+m.vr[2]*(p[2]*upS);
  let debrisSnap=null;
  if(debris){const sum=debris.summary(),fragments=[];
   for(const f of debris.fragments)fragments.push({positionM:f.positionM.slice(),velocityMps:f.velocityMps.slice(),massKg:f.massKg,beta:f.beta,phase:f.phase,altitudeM:Math.max(0,norm(f.positionM)-R),speedMps:groundSpeed(f.positionM,f.velocityMps),heatLoadJm2:f.heatLoadJm2,peakHeatWm2:f.peakHeatWm2,glow:f.glow,impactSpeedMps:f.impactSpeedMps});
   debrisSnap={falling:sum.falling,burned:sum.burned,impacted:sum.impacted,total:sum.total,spawnedAt:debris.spawnedAt,fragments};}
  const eventsSnap=[];for(const e of events)eventsSnap.push({...e});
  return {t,phase,done,suborbital,position:p.slice(),velocity:v.slice(),altitude:Math.max(0,m.h),clearanceM:Math.max(0,surfaceState.clearanceM),surfaceElevationM:surfaceState.elevationM,referenceElevationM:datum,waterMotion:waterSession?{...waterSession.report(),active:!waterSession.done,provisional:true}:null,speedRel:m.speed,groundSpeedMps:m.groundSpeed,relativeVelocityMps:m.vr.slice(),weather:{...m.weather,windMps:m.weather.windMps.slice()},speedInertial:norm(v),radialSpeed,flightPathAngleDeg:Math.asin(clamp(radialSpeed/Math.max(1,m.speed),-1,1))*180/Math.PI,downrangeM:(angle-W*(t+epoch))*R,deltaV:dv,remainingDeorbitDv:remainingDv,burnedDeltaV:burnedDv,propulsion:{spacecraft:prop.spacecraft||'crew-dragon',jetMode:'aft',dryKg,fuelKg,onboardKg:Math.min(onboardKg0,fuelKg),kitKg:Math.max(0,fuelKg-Math.min(onboardKg0,fuelKg)),ispS,thrustN,availableThrustN,actualThrustN,massFlowKgS,fuelSource,dracoAllocation,ports:dracoAllocation?.ports||Draco?.portSummary(componentHolder)||[]} /* deep-local-101 */,massKg:mass(),contact:contact?{...contact,projectedGeography:contact.projectedGeography?{...contact.projectedGeography}:null,surfaceClass:contact.surfaceClass?{...contact.surfaceClass}:null,waterEntry:contact.waterEntry?{...contact.waterEntry,flotation:contact.waterEntry.flotation?{...contact.waterEntry.flotation}:null,rotation:contact.waterEntry.rotation?{...contact.waterEntry.rotation}:null,ocean:contact.waterEntry.ocean?{...contact.waterEntry.ocean}:null}:null,positionM:contact.positionM.slice(),velocityMps:contact.velocityMps.slice()}:null,q:m.q,g:m.g,peakG,heatWm2:m.heat,densityKgM3:m.rho,aoaDeg:contact?0:(m.speed>500&&dot(p,v)<0&&mainAt===null&&drogueAt===null?12:8),orientation:contact?'axial':(m.speed>500&&dot(p,v)<0&&mainAt===null&&drogueAt===null?'shield':'axial'),entryAero:EntryAero?EntryAero.entryState({densityKgM3:m.rho,speedMps:m.speed,heatWm2:m.heat,qPa:m.q,altitudeM:m.h,aoaDeg:contact?0:(m.speed>500&&dot(p,v)<0&&mainAt===null&&drogueAt===null?12:8),orientation:contact?'axial':(m.speed>500&&dot(p,v)<0&&mainAt===null&&drogueAt===null?'shield':'axial'),shieldRemaining}):null,canopy:EntryAero?EntryAero.canopyState({phase:mainAt!==null?'main':drogueAt!==null?'drogue':'capsule',phaseTimeS:mainAt!==null?t-mainAt:drogueAt!==null?t-drogueAt:0,qPa:m.q,speedMps:m.speed, /* entry224 */canopyCollapse:capsuleAssembly?.canopyCollapse||0,floating:!!capsuleAssembly?.floating,contact:!!contact,elapsedS:t,destroyed:chuteFailed}):null, /*161*/peakHeatWm2:peak,heatLoadJm2:dose,entryElapsed:entryAt===null?0:t-entryAt,hotSeconds,temperatureK:temp,peakTemperatureK:peakTemp,stain,glow,shieldRemaining,damage,bank,bankCommand,burnEnabled,profile,densityScale,condition,mainFraction:mainAt===null||chuteFailed||failure?.includes('breakup')?0:smooth01((t-mainAt)/VEHICLE.mainReefS)*(1-(capsuleAssembly?.canopyCollapse||0)),drogueFraction:drogueAt===null||chuteFailed||mainAt!==null?0:smooth01((t-drogueAt)/VEHICLE.drogueReefS)*(1-(capsuleAssembly?.canopyCollapse||0)),canopyCollapse:capsuleAssembly?.canopyCollapse||0,floating:!!capsuleAssembly?.floating,contactAgeS:capsuleAssembly?.contactAgeS||0,surfaceContact:!!contact,waterContact:!!waterSession&&!!capsuleAssembly?.floating,contactSpeedMps:contact?contact.speedMps:null,components:Components?{capsule:Components.summary(capsuleAssembly),trunk:Components.summary(trunkAssembly)}:null /* visual canopy = reefed CdA fraction */,chuteStatus:chuteFailed?'failed':mainAt!==null?'main':drogueAt!==null?'drogue':chuteMode==='hold'?'held':'armed',deployQueued:commandChute&&mainAt===null&&!chuteFailed&&!done&&!failure, /* deep-local-101 */ventedKg,ventRateKgS:t<=ventUntilT?ventRateKgS:0,ventThrustReaction:'thrustless-unknown',entryMassKg:entryMassKg(),entryMassWarning,trunkJettisoned,separatedTrunk:null /* realism220: renderer shows trunk until this flips; this solver has no separated-body position (guidance route does), so no detached mesh here */,failure,failedAt,destroyed,debris:debrisSnap,events:eventsSnap};}
 function failChute(){if(chuteFailed)return;chuteFailed=true;failure=failure||'parachute-failure';phase='chute-failure';emit('parachute-failure');}
 /* Breakup debris, same model as UniversePhysics.breakupDebris
  * (this solver also runs standalone in the flight worker, so it
  * carries its own copy): fragments inherit the vehicle velocity
  * plus a momentum-conserving dispersion, then integrate gravity,
  * drag and Sutton-Graves heating with their own beta/nose radius
  * until each burns up or impacts. Never frozen at breakup. */
 function spawnDebris(){
  if(debris)return;
  const total=mass(),fragments=[];
  for(let i=0;i<DEBRIS_FRACTIONS.length;i++){
   const m=total*DEBRIS_FRACTIONS[i],radius=Math.cbrt(3*m/(4*Math.PI*250)),cdA=1.15*Math.PI*radius*radius;
   const d0=debrisHash(i,1)-.5,d1=debrisHash(i,2)-.5,d2=debrisHash(i,3)-.5;
   const dirS=1/Math.max(1e-12,Math.hypot(d0,d1,d2)),spd=3+12*debrisHash(i,4);
   fragments.push({massKg:m,radiusM:radius,cdA,beta:m/cdA,positionM:p.slice(),
    velocityMps:[v[0]+d0*dirS*spd,v[1]+d1*dirS*spd,v[2]+d2*dirS*spd],phase:'falling',
    heatLoadJm2:0,peakHeatWm2:0,glow:0,heatCapacityJm2:5e7*Math.pow(m/100,.25),
    impactSpeedMps:null,ageS:0});}
  const mean=[0,0,0];for(const f of fragments)for(let k=0;k<3;k++)mean[k]+=f.massKg*(f.velocityMps[k]-v[k])/total;
  for(const f of fragments){f.velocityMps[0]+=mean[0]*-1;f.velocityMps[1]+=mean[1]*-1;f.velocityMps[2]+=mean[2]*-1;}
  debris={spawnedAt:t,fragments,largestBeta:fragments[0].beta,
   get resolved(){for(const f of fragments)if(f.phase==='falling')return false;return true;},
   summary(){let falling=0,burned=0,impacted=0;
    for(const f of fragments){if(f.phase==='falling')falling++;else if(f.phase==='burned')burned++;else impacted++;}
    return {falling,burned,impacted,total:fragments.length};}};
 }
 const dragV=[0,0,0];let dragHeat=0,dragSpeed=0;
 function debrisDrag(pos,vv0,vv1,vv2,h,beta,radiusM){
  const w=weather.sampleInto(weatherOut,pos,epoch+t);
  const vr0=(vv0+W*pos[1])+w.windMps[0]*-1,vr1=(vv1-W*pos[0])+w.windMps[1]*-1,vr2=vv2+w.windMps[2]*-1;
  const speed=Math.hypot(vr0,vr1,vr2),rho=rhoAt(norm(pos)-R,w);
  dragHeat=heatIndicator(rho,speed)*Math.sqrt(1.8/Math.max(.05,radiusM));
  dragSpeed=speed;
  const factor=1/(1+rho*speed*h/(4*beta));
  dragV[0]=(vv0+vr0*-1)+vr0*factor;
  dragV[1]=(vv1+vr1*-1)+vr1*factor;
  dragV[2]=(vv2+vr2*-1)+vr2*factor;
 }
 function advanceDebris(dt){
  /* deep-local-97: same latent hang guidance fixed in
   * deep-local-91 — dt=Infinity passed !(dt>0) and the 1 s
   * substep loop never terminated; a resolved set still
   * iterated. step() bounds dt today, the solver must not
   * depend on that. */
  if(!debris||!Number.isFinite(dt)||dt<=0)return;
  if(!debris.fragments.some(f=>f.phase==='falling'))return;
  let remaining=Math.min(dt,86400);
  while(remaining>1e-9){
   const h=Math.min(remaining,1);
   for(const f of debris.fragments){
    if(f.phase!=='falling')continue;
    f.ageS+=h;
    const pos=f.positionM,vel=f.velocityMps;
    let gS=-MU/norm(pos)**3;
    let fv0=vel[0]+pos[0]*gS*(h/2),fv1=vel[1]+pos[1]*gS*(h/2),fv2=vel[2]+pos[2]*gS*(h/2);
    debrisDrag(pos,fv0,fv1,fv2,h,f.beta,f.radiusM);
    const heat1=dragHeat;fv0=dragV[0];fv1=dragV[1];fv2=dragV[2];
    pos[0]=pos[0]+fv0*h;pos[1]=pos[1]+fv1*h;pos[2]=pos[2]+fv2*h;
    debrisDrag(pos,fv0,fv1,fv2,h,f.beta,f.radiusM);
    const heat2=dragHeat,speed2=dragSpeed;fv0=dragV[0];fv1=dragV[1];fv2=dragV[2];
    gS=-MU/norm(pos)**3;
    vel[0]=fv0+pos[0]*gS*(h/2);vel[1]=fv1+pos[1]*gS*(h/2);vel[2]=fv2+pos[2]*gS*(h/2);
    const heat=(heat1+heat2)/2;
    f.heatLoadJm2+=heat*h;f.peakHeatWm2=Math.max(f.peakHeatWm2,heat);
    const target=EntryAero?EntryAero.shockGlowFor(heat,speed2,.78,0):clamp((Math.log10(Math.max(1,heat))-4)/1.9)*clamp((speed2-800)/4500); /*161*/
    f.glow+=(target-f.glow)*(1-Math.exp(-h/1.8));
    if(f.heatLoadJm2>=f.heatCapacityJm2){f.phase='burned';continue;}
    if(groundClearance(pos,t)<=0){f.phase='impact';
     f.impactSpeedMps=groundSpeed(pos,vel);}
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
  const targetGlow=EntryAero?EntryAero.shockGlowFor(h,m1.speed,1,0):clamp((Math.log10(Math.max(1,h))-4.0)/1.9)*clamp((m1.speed-800)/4500); /*161 scalar hot loop*/
  glow+=(targetGlow-glow)*(1-Math.exp(-dt/1.8));
  if(shieldRemaining<=0&&failure!=='thermal-breakup'&&failure!=='structural-breakup'){failure='thermal-breakup';failedAt=t;phase='breakup';emit('thermal-breakup');spawnDebris();}
  /* Structural limit ~28 g felt load, same as physics solver:
   * a steep dive breaks up even with shield remaining. */
  if(m1.g>28&&failure!=='thermal-breakup'&&failure!=='structural-breakup'){failure='structural-breakup';failedAt=t;phase='breakup';emit('structural-breakup');spawnDebris();}
 }
 emit('deorbit');
 if(suborbital)emit('suborbital');
 if(!ventHold){const blocked=ventBlockedReason();if(blocked&&entryMassKg()>VENT_TRIGGER_KG)entryMassWarning=blocked;else ventExcess();} /* deep-local-93 auto-vent pre-entry, like guidance; deep-local-102 a heavy start already in the atmosphere says why it did not vent */
 function controls(next={}){
  if(!next||typeof next!=='object')next={}; /* deep-local-101: null controls threw */
  /* deep-local-102 bank range, audited: this lab solver is
   * ±180 because its UI (lcEntryBank select) promises
   * 'Lift down' 180; live flight is a separate route whose
   * slider and guidance commandReturnBank are both ±120.
   * Each UI promise matches its own clamp; neither is
   * silently reduced to the other. */
  if(Number.isFinite(next.bank))bankCommand=clamp(next.bank,-180,180);
  if(next.chuteMode==='hold'||next.chuteMode==='auto')chuteMode=next.chuteMode;
  /* deep-local-101: Deploy after done/failure queued a
   * sequence that could never fire and snapshot reported
   * deployQueued — fake success. Queue only while flying. */
  if(next.deploy===true&&!done&&!failure&&!chuteFailed&&mainAt===null)commandChute=true;
  if(typeof next.burnEnabled==='boolean')burnEnabled=next.burnEnabled;
  /* deep-local-96 vent-auto undo actually vents;
   * deep-local-101 late vent explained; deep-local-102
   * the block is current atmosphere/failure/done, not the
   * entryAt latch — after a skip-out both manual vent and
   * vent-auto work again above 130 km, and vent-auto
   * released inside the atmosphere re-arms for climb-out
   * (step() fires it, no second press needed). */
  if(typeof next.ventHold==='boolean'){ventHold=next.ventHold;if(!ventHold){const blocked=ventBlockedReason();if(blocked)entryMassWarning=blocked;else ventExcess(true);}}
  if(next.vent===true){
   const blocked=ventBlockedReason();
   if(blocked)entryMassWarning=blocked;
   else if(!(ventExcess(true)>0))entryMassWarning='Residual propellant at or below the 1,500 kg entry reserve — nothing to vent.';
  }
  return snapshot();
 }
 function finishContact(){
  const site=ground(p,t);
  const pS=(R+site.heightM)/norm(p);p=[p[0]*pS,p[1]*pS,p[2]*pS];done=true;
  const speed=groundSpeed(p,v);
  phase=mainAt!==null&&!failure&&speed<15?(site.elevationM>0?'terrain-contact':'sea-level-contact'):'impact';
  // Positive modulo is required for negative angles after multiple Earth rotations.
  const degrees=(Math.atan2(p[1],p[0])-W*(t+epoch))*180/Math.PI;
  const longitude=(((degrees+180)%360)+360)%360-180;
  const surfaceClass=classifySurface(site.geo,site.elevationM);
  /* root277: water/land is classified (coarse Natural Earth
   * cells + DEM elevation) unless the class is unknown —
   * the old constant true labelled every splash unverified. */
  contact={positionM:p.slice(),velocityMps:v.slice(),downrangeM:(angle-W*(t+epoch))*R,referenceLatitudeDeg:Math.asin(clamp(p[2]/norm(p),-1,1))*180/Math.PI,referenceLongitudeDeg:longitude,projectedGeography:site.geo,terrainElevationM:site.elevationM,referenceElevationM:datum,contactAltitudeM:site.heightM,terrainSource:site.source,terrainCollisionMode:site.elevationM===null?'reference-sphere':'coarse-geographic-elevation',groundFrame:'launch-relative rotating spherical Earth; not geographic coordinates',speedMps:speed,waterOrLandUnverified:surfaceClass.kind==='unknown',target:null};
  contact.surfaceClass=surfaceClass;
  const upS=1/Math.max(1e-12,norm(p));
  const radial=0+(v[0]+W*p[1])*(p[0]*upS)+(v[1]-W*p[0])*(p[1]*upS)+v[2]*(p[2]*upS);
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
   const up=[p[0]*upS,p[1]*upS,p[2]*upS];
   const cx=[0*up[2]-1*up[1],1*up[0]-0*up[2],0*up[1]-0*up[0]];
   const eS=1/Math.max(1e-12,norm(cx)),east=[cx[0]*eS,cx[1]*eS,cx[2]*eS];
   const nx=cross(up,east),nS=1/Math.max(1e-12,norm(nx));
   const north=[nx[0]*nS,nx[1]*nS,nx[2]*nS];
   const rel=relativeInto(relOut,p,v,t);
   const ax=[rel.vr[0]*-1,rel.vr[1]*-1,rel.vr[2]*-1];
   const aS=1/Math.max(1e-12,norm(ax)),axis=[ax[0]*aS,ax[1]*aS,ax[2]*aS];
   const forward=Math.max(1e-9,dot(axis,up));
   // Same base-first orientation proxy used by the descent renderer.
   const vr=[v[0]+W*p[1],v[1]-W*p[0],v[2]];
   waterSession=createWaterEntry(-radial,mass(),{initialEastMps:dot(vr,east),initialNorthMps:dot(vr,north),ocean:opts.ocean,durationS:30,initialTiltEastRad:Math.atan2(dot(axis,east),forward),initialTiltNorthRad:Math.atan2(dot(axis,north),forward)});
   waterStartT=t;waterDirection=east;waterNorth=north;waterTerminalPhase=phase;
   contact.waterEntry=waterSession.report();done=false;phase='water-entry';
  }else if(mainAt!==null&&!failure&&!destroyed&&speed<=15&&radial<=0){
   /* root284: intact land/unknown contact also lives through
    * canopy collapse (components contactAge drives it); before
    * this done=true at the contact instant froze mainFraction=1
    * and canopyCollapse=0 forever — mains stayed inflated up on
    * the ground. Floating stays water-only: this session steps
    * contact with water=false, so floating never latches here. */
   contactSession284=true;done=false;
  }
  stepComponents(.1,true,!!waterSession);
  actualThrustN=0;massFlowKgS=0;dracoAllocation=Draco?.allocate({prop:componentHolder,mode:'off',power:0,dt:.1,ambientPressurePa:101325,debit:false})||null;emit(phase);
  /* Debris keeps falling/burning after the tracked fragment
   * contacts; the mission is not done (and fragments are not
   * frozen) until every fragment has burned or impacted. */
  if(debris&&!debris.resolved&&!waterSession)done=false;
 }
 function advanceWater(dt){
  const prior=waterSession.report().elapsedS;waterSession.advance(dt);const w=waterSession.report();
  t+=w.elapsedS-prior;
  const spin=W*(t-waterStartT),c=Math.cos(spin),s=Math.sin(spin);
  const cp=contact.positionM;
  const rc0=c*cp[0]-s*cp[1],rc1=s*cp[0]+c*cp[1],rc2=cp[2];
  const rS=1/Math.max(1e-12,Math.hypot(rc0,rc1,rc2));
  const rd0=rc0*rS,rd1=rc1*rS,rd2=rc2*rS;
  const e0=c*waterDirection[0]-s*waterDirection[1],e1=s*waterDirection[0]+c*waterDirection[1],e2=waterDirection[2];
  const n0=c*waterNorth[0]-s*waterNorth[1],n1=s*waterNorth[0]+c*waterNorth[1],n2=waterNorth[2];
  const altC=R+contact.contactAltitudeM-w.finalDepthBelowContactM;
  p=[(rd0*altC+e0*w.eastDisplacementM)+n0*w.northDisplacementM,
     (rd1*altC+e1*w.eastDisplacementM)+n1*w.northDisplacementM,
     (rd2*altC+e2*w.eastDisplacementM)+n2*w.northDisplacementM];
  v=[((rd0*-w.finalVerticalSpeedMps+e0*w.finalEastSpeedMps)+n0*w.finalNorthSpeedMps)+-W*p[1],
     ((rd1*-w.finalVerticalSpeedMps+e1*w.finalEastSpeedMps)+n1*w.finalNorthSpeedMps)+W*p[0],
     ((rd2*-w.finalVerticalSpeedMps+e2*w.finalEastSpeedMps)+n2*w.finalNorthSpeedMps)+0];
  const aNow=Math.atan2(p[1],p[0]);angle+=Math.atan2(Math.sin(aNow-lastAngle),Math.cos(aNow-lastAngle));lastAngle=aNow;
  contact.waterEntry=w;stepComponents(w.elapsedS-prior,true,true);
  glow*=Math.exp(-(w.elapsedS-prior)/1.8);
  if(waterSession.done){done=true;phase=waterTerminalPhase;emit('water-entry-model-complete');emit(phase);}
  return snapshot();
 }
 function step(dt=.1){
  if(done)return snapshot();
  /* deep-local-123 shared entry step law: caller dt up to 5 s
   * is substepped at the same 0.5 s in-atmosphere cadence
   * flown guidance and the preview use — one law, three
   * callers, no solver sampling gates coarser than another.
   * root277: under canopy (drogue/main deployed) the cadence
   * is 0.1 s in both solvers — mains beta ~2.8-3.5 kg/m2
   * makes drag stiff (timescale ~0.33 s) and dt=0.5 inflated
   * terminal descent ~6.5% over analytic. */
  if(!(dt>0&&dt<=5))throw Error('Return step must be 0–5 s');
  const _cap277=(drogueAt!==null||mainAt!==null)&&!failure?.includes('breakup')?.1:.5;
  if(dt>_cap277){let rem=dt,snap=snapshot();while(rem>1e-12&&!done){const h=Math.min(_cap277,rem);snap=step(h);rem-=h;}return snap;}
  if(waterSession)return advanceWater(dt);
  if(contactSession284){/* root284 post-contact collapse, capsule at rest on the rotating surface; float is water-only */
   t+=dt;const _spin284=W*dt,_c284=Math.cos(_spin284),_s284=Math.sin(_spin284);
   p=[_c284*p[0]-_s284*p[1],_s284*p[0]+_c284*p[1],p[2]];v=[-W*p[1],W*p[0],0];angle+=_spin284;lastAngle=Math.atan2(p[1],p[0]);
   stepComponents(dt,true,false);glow*=Math.exp(-dt/1.8);
   if((capsuleAssembly?.contactAgeS||0)>=12||t>18000){done=true;contactSession284=false;}
   return snapshot();}
  if(contact&&debris&&!debris.resolved){advanceDebris(dt);stepComponents(dt,true,!!waterSession);t+=dt;glow*=Math.exp(-dt/1.8);
   if(debris.resolved||t>18000){done=true;emit('debris-resolved');}return snapshot();}
  // An initial surface state is contact now, not after a synthetic free-fall step.
  const clearance=groundClearance(p,t);
  if(clearance<=0){finishContact();return snapshot();}
  const m0=metricsInto(metricsOut0),descending=dot(p,v)<0;
  /* deep-local-102 auto-vent after skip-out: vent-auto
   * released inside the atmosphere (or an auto-armed heavy
   * start inside it) vents on climb back above 130 km
   * without another press. No-op at/inside the envelope,
   * while held, in atmosphere, failed or done — ventExcess
   * re-checks every gate. Pre-entry create() already
   * vented, so this only ever fires on a later exit. */
  if(!ventHold&&m0.h>130000)ventExcess(phase!=='deorbit'); /* root277 residual shed post-deorbit */
  // Finite roll response; signed bank changes crossrange, not just vertical lift.
  if(drogueAt===null&&!failure&&Number.isFinite(bank)&&Number.isFinite(bankCommand))bank+=clamp(bankCommand-bank,-15*dt,15*dt); /* deep-local-101 */
  // Finite mass-limited retrograde acceleration, sampled from live motion.
  const luS=1/Math.max(1e-12,norm(p));
  const lu0=p[0]*luS,lu1=p[1]*luS,lu2=p[2]*luS;
  const dotVUp=0+v[0]*lu0+v[1]*lu1+v[2]*lu2;
  const lt0=v[0]+lu0*-dotVUp,lt1=v[1]+lu1*-dotVUp,lt2=v[2]+lu2*-dotVUp;
  const mStart=mass();
  componentHolder.fuelKg=fuelKg;
  if(Draco?.capability&&Components)availableThrustN=
   Draco.capability(componentHolder,'aft',Components.ambient(m0.h).pressurePa).actualThrustN;
  const burnKg=phase==='deorbit'&&m0.h>120000&&burnEnabled&&remainingDv>1e-8?Math.min(fuelKg,Math.min(thrustN,availableThrustN)*dt/ve,mStart*(-Math.expm1(-remainingDv/ve))):0;
  const delivered=burnKg>0?ve*Math.log(mStart/(mStart-burnKg)):0;
  const ltS=1/Math.max(1e-12,Math.hypot(lt0,lt1,lt2)),baS=-delivered/dt;
  const ba0=lt0*ltS*baS,ba1=lt1*ltS*baS,ba2=lt2*ltS*baS;
  actualThrustN=burnKg*ve/dt;massFlowKgS=burnKg/dt;
  if(!trunkJettisoned&&m0.h<130000&&descending)trunkJettisoned=true; if(entryAt===null&&m0.h<=120000&&descending){phase='entry';entryAt=t;emit('entry');}
  if(!failure?.includes('breakup')&&!chuteFailed&&descending){
   /* Queued Deploy (deep-local-42 full sequence): drogue fires when
    * descending altitude/speed/q enter this solver's envelope
    * (<=5,486 m, <=180 m/s, q cap — the taught cue windows), mains
    * follow in theirs (<=1,829 m, <=80 m/s) without a second press,
    * even in Hold. Early/over-envelope presses stay queued — they
    * no longer failChute on the press. */
   if(commandChute){
    if(drogueAt===null&&clearance<=VEHICLE.drogueDeployAltM&&m0.speed<=VEHICLE.drogueMaxSpeedMps&&m0.q<=VEHICLE.drogueMaxQM2){drogueAt=t;phase='drogue';emit('drogue');}
    if(drogueAt!==null&&mainAt===null&&t-drogueAt>=VEHICLE.drogueReefS&&clearance<=VEHICLE.mainDeployAltM&&m0.speed<=VEHICLE.mainMaxSpeedMps&&m0.q<=VEHICLE.mainMaxQM2){mainStartArea=area(t);mainAt=t;phase='main';emit('main');commandChute=false;} /* deep-local-121 drogue dwell: no same-step drogue+mains */
   }
   if(chuteMode==='auto'){
    /* deep-local-93: auto gates match guidance exactly,
     * q caps included — the lab deployed drogues above
     * the 12 kPa canopy cap at heavy entry mass, so the
     * preview predicted survival guidance would not fly. */
    if(drogueAt===null&&clearance<=VEHICLE.drogueDeployAltM&&m0.speed<=VEHICLE.drogueMaxSpeedMps&&m0.q<=VEHICLE.drogueMaxQM2){drogueAt=t;phase='drogue';emit('drogue');}
    if(drogueAt!==null&&mainAt===null&&t-drogueAt>=VEHICLE.drogueReefS&&clearance<=VEHICLE.mainDeployAltM&&m0.speed<=VEHICLE.mainMaxSpeedMps&&m0.q<=VEHICLE.mainMaxQM2 /* deep-local-121 dwell; deep-local-45 main gate matches physics; drogue terminal at full mass ~62 m/s never reached old 55 gate */ ){mainStartArea=area(t);mainAt=t;phase='main';emit('main');}
   }
   /* deep-local-101: the 150 m parachute-failure latch fired
    * even with drogues out decelerating through the main
    * gate — guidance would still deploy mains in envelope,
    * so the preview predicted a failure the flown solver
    * does not fly. Latch only with no drogue out: under the
    * capsule alone terminal speed stays above the main
    * gate, so the envelope can never be reached. */
   if(mainAt===null&&drogueAt===null&&clearance<150)failChute();
  }else if(failure?.includes('breakup')||chuteFailed)commandChute=false; /* deep-local-83: ascending Deploy queues until descending (skip-out apex), not silently dropped */
  rkStage(k1p,k1v,p,v,t,ba0,ba1,ba2);
  rkP[0]=p[0]+k1p[0]*(dt/2);rkP[1]=p[1]+k1p[1]*(dt/2);rkP[2]=p[2]+k1p[2]*(dt/2);
  rkV[0]=v[0]+k1v[0]*(dt/2);rkV[1]=v[1]+k1v[1]*(dt/2);rkV[2]=v[2]+k1v[2]*(dt/2);
  rkStage(k2p,k2v,rkP,rkV,t+dt/2,ba0,ba1,ba2);
  rkP[0]=p[0]+k2p[0]*(dt/2);rkP[1]=p[1]+k2p[1]*(dt/2);rkP[2]=p[2]+k2p[2]*(dt/2);
  rkV[0]=v[0]+k2v[0]*(dt/2);rkV[1]=v[1]+k2v[1]*(dt/2);rkV[2]=v[2]+k2v[2]*(dt/2);
  rkStage(k3p,k3v,rkP,rkV,t+dt/2,ba0,ba1,ba2);
  rkP[0]=p[0]+k3p[0]*dt;rkP[1]=p[1]+k3p[1]*dt;rkP[2]=p[2]+k3p[2]*dt;
  rkV[0]=v[0]+k3v[0]*dt;rkV[1]=v[1]+k3v[1]*dt;rkV[2]=v[2]+k3v[2]*dt;
  rkStage(k4p,k4v,rkP,rkV,t+dt,ba0,ba1,ba2);
  const p00=p[0],p01=p[1],p02=p[2],v00=v[0],v01=v[1],v02=v[2],t0=t,stepDt=dt;
  p=[p00+(k1p[0]+2*k2p[0]+2*k3p[0]+k4p[0])*dt/6,
     p01+(k1p[1]+2*k2p[1]+2*k3p[1]+k4p[1])*dt/6,
     p02+(k1p[2]+2*k2p[2]+2*k3p[2]+k4p[2])*dt/6];
  v=[v00+(k1v[0]+2*k2v[0]+2*k3v[0]+k4v[0])*dt/6,
     v01+(k1v[1]+2*k2v[1]+2*k3v[1]+k4v[1])*dt/6,
     v02+(k1v[2]+2*k2v[2]+2*k3v[2]+k4v[2])*dt/6];
  t+=dt;
  let crossed=false;
  const clearanceAfter=groundClearance(p,t);
  if(clearanceAfter<=0&&clearance>0){let lo=0,hi=1;
   const dp0=p[0]+p00*-1,dp1=p[1]+p01*-1,dp2=p[2]+p02*-1;
   const dV0=v[0]+v00*-1,dV1=v[1]+v01*-1,dV2=v[2]+v02*-1;
   for(let k=0;k<24;k++){const m=(lo+hi)/2;
    bisectP[0]=p00+dp0*m;bisectP[1]=p01+dp1*m;bisectP[2]=p02+dp2*m;
    if(groundClearance(bisectP,t0+m*dt)>0)lo=m;else hi=m;}
   p=[p00+dp0*hi,p01+dp1*hi,p02+dp2*hi];
   v=[v00+dV0*hi,v01+dV1*hi,v02+dV2*hi];
   dt*=hi;t=t0+dt;crossed=true;}
  const fraction=dt/stepDt;fuelKg=Math.max(0,fuelKg-burnKg*fraction);burnedDv+=delivered*fraction;remainingDv=Math.max(0,remainingDv-delivered*fraction);
  if(phase==='deorbit'&&remainingDv<=1e-8){phase='coast';if(burnedDv>0)emit('deorbit-burn-complete');}
  if(phase==='deorbit'&&remainingDv>1e-8&&fuelKg<=1e-9){phase='coast';emit('deorbit-fuel-exhausted');}
  const aNow=Math.atan2(p[1],p[0]);angle+=Math.atan2(Math.sin(aNow-lastAngle),Math.cos(aNow-lastAngle));lastAngle=aNow;
  thermal(m0,metricsInto(metricsOut1),dt);advanceDebris(dt);
  stepComponents(dt,false,false);
  componentHolder.fuelKg=fuelKg;
  dracoAllocation=Draco?.allocate({prop:componentHolder,
   mode:actualThrustN>0?'aft':'off',
   power:actualThrustN>0?Math.min(1,actualThrustN/1600):0,dt,
   altitudeM:m0.h,ambientPressurePa:Components?Components.ambient(m0.h).pressurePa:0,
   debit:false})||null;
  /* route-audit standing rule: breakup debris inherits velocity and keeps integrating gravity+drag+heating to contact — never frozen at failedAt+8 */
  if(!done&&(crossed||clearanceAfter<=0))finishContact();
  if(!done&&t>18000){done=true;phase='timeout';emit(phase);}
  if(done){actualThrustN=0;massFlowKgS=0;}
  return snapshot();
 }
 return {step,snapshot,controls,get done(){return done;}};
}
const api={create,R,MU,VEHICLE,SHIELD_CAPACITY_JM2,density,heatIndicator,projectedGeography,projectedGeographyInto,terrainAt,classifySurface,waterEntry,createWaterEntry,flotationEquilibrium,createOceanField,writeOceanSurface,splashDisturbance,splashDisturbanceInto,concentrateOceanMesh,createAtmosphericWeather,createArchivedWeather};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseDragonReturn=api;
})(typeof window!=='undefined'?window:globalThis);
