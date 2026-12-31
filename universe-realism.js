/* Universe realism: one destination registry for observable + simulation.
   Observable = overview map (instant return allowed).
   Simulation = standing/travelling/orbiting: travel uses the current
   calculated separation when the app supplies positions, target apparent
   size is true angular diameter, and the gravity floor keeps the traveller
   on/above terrain, never under a body. Mean separations remain only as a
   labelled fallback. */
(function(root){'use strict';
const AU_KM=149597870.7;
function body(id,name,group,radiusKm,muKm3S2,opts){
 return Object.assign({id:id,name:name,group:group,radiusKm:radiusKm,muKm3S2:muKm3S2||null,
  gravity:(muKm3S2&&radiusKm)?muKm3S2/(radiusKm*radiusKm)*1000:null,landable:false},opts||{});
}
const BODIES={
 sun:body('sun','Sun','other',695700,132712440018,{parent:null,distParentKm:0,defaultOrbitKm:3478500,minOrbitKm:1043550,maxOrbitKm:6957000,kind:'star'}),
 mercury:body('mercury','Mercury','planets',2439.7,22031.9,{landable:true,parent:'sun',distParentKm:57909050}),
 venus:body('venus','Venus','planets',6051.8,324858.6,{landable:true,parent:'sun',distParentKm:108208000}),
 earth:body('earth','Earth','planets',6371,398600.4,{landable:true,parent:'sun',distParentKm:AU_KM,maxOrbitKm:500000}),
 mars:body('mars','Mars','planets',3389.5,42828.4,{landable:true,parent:'sun',distParentKm:227939366}),
 jupiter:body('jupiter','Jupiter','planets',69911,126686534,{parent:'sun',distParentKm:778479000}),
 saturn:body('saturn','Saturn','planets',58232,37931187,{parent:'sun',distParentKm:1432040000}),
 uranus:body('uranus','Uranus','planets',25362,5793939,{parent:'sun',distParentKm:2875043000}),
 neptune:body('neptune','Neptune','planets',24622,6836529,{parent:'sun',distParentKm:4501660000}),

 moon:body('moon','Moon','moons',1737.4,4902.8,{landable:true,parent:'earth',distParentKm:384400}),
 phobos:body('phobos','Phobos','moons',11.118816520787691,0.000711,{parent:'mars',distParentKm:9376}),
 deimos:body('deimos','Deimos','moons',6.27,0.000098,{parent:'mars',distParentKm:23463}),
 io:body('io','Io','moons',1821.6,5959.9,{parent:'jupiter',distParentKm:421700}),
 europa:body('europa','Europa','moons',1560.8,3202.7,{landable:true,parent:'jupiter',distParentKm:671034}),
 ganymede:body('ganymede','Ganymede','moons',2634.1,9887.8,{parent:'jupiter',distParentKm:1070412}),
 callisto:body('callisto','Callisto','moons',2410.3,7179.3,{parent:'jupiter',distParentKm:1882709}),
 amalthea:body('amalthea','Amalthea','moons',83.5,0.139,{parent:'jupiter',distParentKm:181400}),
 mimas:body('mimas','Mimas','moons',198.2,2.503,{landable:true,parent:'saturn',distParentKm:185539}),
 enceladus:body('enceladus','Enceladus','moons',252.1,7.21037,{landable:true,parent:'saturn',distParentKm:237948}),
 tethys:body('tethys','Tethys','moons',531.1,41.21,{landable:true,parent:'saturn',distParentKm:294619}),
 dione:body('dione','Dione','moons',561.4,73.11,{landable:true,parent:'saturn',distParentKm:377396}),
 rhea:body('rhea','Rhea','moons',763.8,153.94,{landable:true,parent:'saturn',distParentKm:527108}),
 titan:body('titan','Titan','moons',2574.7,8978.14,{landable:true,parent:'saturn',distParentKm:1221870}),
 iapetus:body('iapetus','Iapetus','moons',734.5,120.5,{parent:'saturn',distParentKm:3560820}),
 miranda:body('miranda','Miranda','moons',235.8,4.4,{parent:'uranus',distParentKm:129900}),
 ariel:body('ariel','Ariel','moons',578.9,90.3,{parent:'uranus',distParentKm:191020}),
 umbriel:body('umbriel','Umbriel','moons',584.7,78.2,{parent:'uranus',distParentKm:266300}),
 titania:body('titania','Titania','moons',788.4,235.3,{parent:'uranus',distParentKm:435910}),
 oberon:body('oberon','Oberon','moons',761.4,205.3,{parent:'uranus',distParentKm:583520}),
 proteus:body('proteus','Proteus','moons',210,2.94,{parent:'neptune',distParentKm:117647}),
 triton:body('triton','Triton','moons',1353.4,1427.6,{landable:true,parent:'neptune',distParentKm:354760}),
 nereid:body('nereid','Nereid','moons',170,2.07,{parent:'neptune',distParentKm:5513400}),
 charon:body('charon','Charon','moons',606,105.88,{parent:'pluto',distParentKm:19591}),

 ceres:body('ceres','Ceres','other',469.7,62.63,{landable:true,parent:'sun',distParentKm:2.76555260*AU_KM,kind:'asteroid'}),
 pluto:body('pluto','Pluto','other',1188.3,869.6,{landable:true,parent:'sun',distParentKm:39.482*AU_KM,kind:'dwarf planet'}),
 haumea:body('haumea','Haumea','other',797.5,267,{parent:'sun',distParentKm:43.06029024*AU_KM,kind:'dwarf planet'}),
 makemake:body('makemake','Makemake','other',715,207,{parent:'sun',distParentKm:45.57093317*AU_KM,kind:'dwarf planet'}),
 eris:body('eris','Eris','other',1163,1108,{parent:'sun',distParentKm:67.93394688*AU_KM,kind:'dwarf planet'}),
 halley:body('halley',"Halley's Comet",'other',5.5,null,{parent:'sun',distParentKm:17.834145*AU_KM,kind:'comet',defaultOrbitKm:25,minOrbitKm:8,maxOrbitKm:500,dynamicsParent:'sun'}),
 iss:body('iss','ISS','other',0.0545,null,{parent:'earth',distParentKm:6779,kind:'spacecraft',defaultOrbitKm:1,minOrbitKm:0.15,maxOrbitKm:50,dynamicsParent:'earth',dynamicsRadiusKm:6779}),
 hubble:body('hubble','Hubble','other',0.0065,null,{parent:'earth',distParentKm:6906,kind:'spacecraft',defaultOrbitKm:0.5,minOrbitKm:0.05,maxOrbitKm:50,dynamicsParent:'earth',dynamicsRadiusKm:6906}),
 jwst:body('jwst','James Webb','other',0.0105,null,{parent:'earth',distParentKm:1500000,kind:'spacecraft',defaultOrbitKm:1,minOrbitKm:0.1,maxOrbitKm:100,dynamicsParent:'sun',dynamicsRadiusKm:1.01*AU_KM}),
 parker:body('parker','Parker Solar Probe','other',0.0015,null,{parent:'sun',distParentKm:0.388*AU_KM,kind:'spacecraft',defaultOrbitKm:0.5,minOrbitKm:0.05,maxOrbitKm:50,dynamicsParent:'sun'}),
 juno:body('juno','Juno','other',0.01,null,{parent:'jupiter',distParentKm:75692,kind:'spacecraft',defaultOrbitKm:1,minOrbitKm:0.1,maxOrbitKm:100,dynamicsParent:'jupiter',dynamicsRadiusKm:75692}),
 mro:body('mro','Mars Reconnaissance Orbiter','other',0.007,null,{parent:'mars',distParentKm:3690,kind:'spacecraft',defaultOrbitKm:0.5,minOrbitKm:0.05,maxOrbitKm:50,dynamicsParent:'mars',dynamicsRadiusKm:3690}),
 maven:body('maven','MAVEN','other',0.006,null,{parent:'mars',distParentKm:6465,kind:'spacecraft',defaultOrbitKm:0.5,minOrbitKm:0.05,maxOrbitKm:50,dynamicsParent:'mars',dynamicsRadiusKm:6465}),
 odyssey:body('odyssey','Mars Odyssey','other',0.0035,null,{parent:'mars',distParentKm:3790,kind:'spacecraft',defaultOrbitKm:0.5,minOrbitKm:0.05,maxOrbitKm:50,dynamicsParent:'mars',dynamicsRadiusKm:3790}),
 clipper:body('clipper','Europa Clipper','other',0.015,null,{parent:'sun',distParentKm:3*AU_KM,kind:'spacecraft',defaultOrbitKm:1,minOrbitKm:0.1,maxOrbitKm:100,dynamicsParent:'sun'}),
 lucy:body('lucy','Lucy','other',0.007,null,{parent:'sun',distParentKm:3*AU_KM,kind:'spacecraft',defaultOrbitKm:0.5,minOrbitKm:0.05,maxOrbitKm:50,dynamicsParent:'sun'}),
 voyager1:body('voyager1','Voyager 1','other',0.00185,null,{parent:'sun',distParentKm:172.5801*AU_KM,kind:'spacecraft',defaultOrbitKm:0.05,minOrbitKm:0.02,maxOrbitKm:10,dynamicsParent:'sun'}),
 voyager2:body('voyager2','Voyager 2','other',0.00185,null,{parent:'sun',distParentKm:144.6765*AU_KM,kind:'spacecraft',defaultOrbitKm:0.05,minOrbitKm:0.02,maxOrbitKm:10,dynamicsParent:'sun'}),
 newhorizons:body('newhorizons','New Horizons','other',0.0015,null,{parent:'sun',distParentKm:66.25*AU_KM,kind:'spacecraft',defaultOrbitKm:0.05,minOrbitKm:0.02,maxOrbitKm:10,dynamicsParent:'sun'})
};
// Reference ellipsoid semiaxes (km); gas giants use the conventional 1-bar level.
// Mean radii remain the altitude reference and the gravity model's convention.
/* Makemake/Eris (polish11): Makemake equatorial 1434 km x polar
 * ~1420 km from the 2011 stellar occultation reanalysis (Brown et
 * al. 2013, ApJL 767, L7; projected elongation <=1.02-1.06, polar
 * diameter an upper-limit-flavoured fit, flattening ~0.01 — nearly
 * spherical, NOT the Ortiz et al. 2012 preferred 1430x1502 km
 * projected ellipse, which the reanalysis found unjustified).
 * Eris is measured close to spherical: diameter 2326+-12 km from
 * the 2010 occultation (Sicardy et al. 2011, Nature 478, 493-496),
 * so equatorial=polar=1163 km is the measured shape, not a
 * placeholder. Nereid gets NO axes entry: its shape is unknown
 * (Voyager 2 could not constrain it; light-curve/thermal work caps
 * a:c at 1.3:1, Kiss et al. 2016) — the sphere is a disclosed
 * placeholder, never an invented ellipsoid. */
const AXES={mercury:[2440.53,2438.26],venus:[6051.8,6051.8],earth:[6378.137,6356.752],mars:[3396.19,3376.2],jupiter:[71492,66854],saturn:[60268,54364],uranus:[25559,24973],neptune:[24764,24341],moon:[1738.1,1736.0],ceres:[482.1,445.9],makemake:[717,710],eris:[1163,1163]};
for(const [id,[equatorial,polar]] of Object.entries(AXES))Object.assign(BODIES[id],{equatorialRadiusKm:equatorial,polarRadiusKm:polar});
/* Triaxial bodies (polish10): Haumea's 3.915 h spin stretches it into
 * a triaxial ellipsoid, semi-axes a>b>c — it rendered as a sphere of
 * radius 816 km, so the rugby-ball fact panel described a shape the
 * scene never showed. Semi-axes a=1161, b=852, c=513 km and
 * volume-equivalent diameter 1595 km (radiusKm=797.5, the altitude /
 * gravity reference) from the 2017 multi-chord stellar occultation +
 * rotational light curves (Ortiz et al. 2017, Nature 550, 219-223).
 * The 1704x1138 km occultation limb is the projected ellipse, not
 * 2b x 2c — c is 513, not 569. equatorialRadiusKm=a (max radius, for
 * near/far culling), polarRadiusKm=c; axesKm=[a,b,c] drives the
 * geometry scale (x=a, y=c polar, z=b) and triaxial clearance. */
/* Polish11 irregular moons, semi-axes [a,b,c] km (a = long axis,
 * toward the parent for these synchronous rotators; c = polar):
 * Deimos 8.04x5.89x5.11, best-fit ellipsoid to the SPC shape model
 * (Ernst et al. 2023; mean radius 6.27 km from the model volume —
 * the ellipsoid's own volume-equivalent radius is 6.23 km, inside
 * the errors). Amalthea 125x73x64 (250x146x128 km best ellipsoidal
 * approximation, Galileo imaging). Proteus 220x208x202 (NASA
 * Neptunian satellite fact sheet radii; Karkoschka 2003
 * 440x416x404 km — Stooke's 1994 limb model 424x390x396 km with
 * the 396 km axis as rotation axis differs in detail, and Proteus
 * is really an irregular polyhedron, so any ellipsoid is an
 * approximation of a boxy body). All three rendered as spheres
 * before this batch while their panels called them irregular. */
const TRIAXIAL={haumea:[1161,852,513],deimos:[8.04,5.89,5.11],amalthea:[125,73,64],proteus:[220,208,202]};
for(const [id,axes] of Object.entries(TRIAXIAL))Object.assign(BODIES[id],{axesKm:axes.slice(),equatorialRadiusKm:axes[0],polarRadiusKm:axes[2]});
/* Published surface values where the spherical mu/R^2 value is not the
   conventional quoted gravity (gas-giant 1-bar level, irregular moons). */
Object.assign(BODIES.sun,{gravity:274});
Object.assign(BODIES.jupiter,{gravity:24.79});
Object.assign(BODIES.saturn,{gravity:10.44});
Object.assign(BODIES.uranus,{gravity:8.87});
Object.assign(BODIES.neptune,{gravity:11.15});
Object.assign(BODIES.phobos,{gravity:0.0057});
Object.assign(BODIES.deimos,{gravity:0.003});
Object.assign(BODIES.amalthea,{gravity:0.02});

function destinations(){
 const groups={planets:[],moons:[],other:[]};
 Object.keys(BODIES).forEach(function(id){const b=BODIES[id];if(groups[b.group])groups[b.group].push(b);});
 groups.planets.sort(function(a,b){return a.distParentKm-b.distParentKm});
 groups.moons.sort(function(a,b){
  const pa=BODIES[a.parent]?BODIES[a.parent].distParentKm:0,pb=BODIES[b.parent]?BODIES[b.parent].distParentKm:0;
  return pa-pb||a.distParentKm-b.distParentKm;});
 groups.other.sort(function(a,b){return a.name.localeCompare(b.name)});
 return groups;
}
const ownBody=id=>typeof id==='string'&&
 Object.prototype.hasOwnProperty.call(BODIES,id)?BODIES[id]:null; /* deep-local-98 inherited ids ('constructor') resolved to Object members and NaN'd every derived quantity */
function heliocentricKm(b,depth){
 if(!b||typeof b!=='object')return null;if(b.id==='sun')return 0;
 if(b.parent==='sun')return Number.isFinite(b.distParentKm)?b.distParentKm:null;
 if((depth||0)>16)return null; /* cyclic parent chain */
 const p=ownBody(b.parent);return p?heliocentricKm(p,(depth||0)+1):
  (Number.isFinite(b.distParentKm)?b.distParentKm:null);
}
/* Mean separation fallback. If positions (km, heliocentric scene axes) are
   supplied for both bodies, this is the current calculated separation. */
function separationKm(a,b,positions){
 if(a===b)return 0;
 const A=ownBody(a),B=ownBody(b);if(!A||!B)return null;
 if(positions&&positions[a]&&positions[b]){
  const p=positions[a],q=positions[b];
  if(![p[0],p[1],p[2],q[0],q[1],q[2]].every(Number.isFinite))return null;
  return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
 }
 if(A.parent===b)return A.distParentKm;
 if(B.parent===a)return B.distParentKm;
 if(A.parent&&A.parent===B.parent&&A.parent!=='sun')return Math.hypot(A.distParentKm,B.distParentKm);
 const da=heliocentricKm(A),db=heliocentricKm(B);
 if(a==='sun')return db;if(b==='sun')return da;
 return Math.hypot(da,db); /* RMS mean geometry, labelled mean by callers */
}
function angularDiameterDeg(radiusKm,distKm){
 if(!(radiusKm>0)||!(distKm>0))return 0;
 if(distKm<=radiusKm)return 180;
 return 2*Math.asin(Math.min(1,radiusKm/distKm))*180/Math.PI;
}
function apparentPx(angularDeg,viewportH,fovDeg){
 if(!(angularDeg>0)||!(viewportH>0)||!Number.isFinite(angularDeg)||
    !Number.isFinite(viewportH))return 0;
 const fovDegC=Number.isFinite(fovDeg)&&fovDeg>0?Math.min(179,fovDeg):60; /* deep-local-98 fov 360/negative gave huge/negative px */
 const fov=fovDegC*Math.PI/180;
 return Math.tan(Math.min(179,angularDeg)*Math.PI/360)/Math.tan(fov/2)*viewportH;
}
function illuminatedFraction(phaseDeg){
 if(phaseDeg==null||!isFinite(phaseDeg))return null;
 return (1+Math.cos(phaseDeg*Math.PI/180))/2;
}
/* deep-local-91: gravityAt deleted (dead export, no caller tree-wide). */
/* Largest semi-axis: the clearance every orbit/zoom floor must
   clear. Mean radius alone put the minimum orbit INSIDE Amalthea
   (86 km floor vs 125 km long axis) and Haumea (821 vs 1161 km). */
function maxRadiusKm(b){
 if(!b||typeof b!=='object')return 0;
 let m=0; /* deep-local-98: spread of a huge axesKm threw; NaN radius poisoned bounds */
 for(const v of [b.radiusKm,b.equatorialRadiusKm,b.polarRadiusKm])
  if(Number.isFinite(v)&&v>m)m=v;
 const axes=Array.isArray(b.axesKm)?b.axesKm.slice(0,16):[];
 for(const v of axes)if(Number.isFinite(v)&&v>m)m=v;
 return m;
}
function orbitBounds(id){
 const b=ownBody(id);if(!b)return null;
 const maxR=maxRadiusKm(b);
 const min=b.minOrbitKm||Math.max(maxR+Math.max(2,maxR*0.03),maxR*1.03);
 let max=b.maxOrbitKm||Math.max(min*2,b.radiusKm*20);
 let def=b.defaultOrbitKm||Math.min(max,Math.max(min,b.radiusKm*3));
 const parent=ownBody(b.parent);
 if(b.muKm3S2&&parent&&parent.muKm3S2&&b.distParentKm){
  /* A moon orbit must stay well inside its Hill sphere or the parent
     planet's gravity, not the moon's, runs the trajectory. */
  const hill=b.distParentKm*Math.cbrt(b.muKm3S2/(3*parent.muKm3S2));
  if(hill>min){max=Math.min(max,Math.max(min*1.2,hill*0.5));def=Math.min(def,Math.max(min,hill*0.35));}
 }
 return{minKm:min,maxKm:max,defaultKm:def};
}
function orbitState(id,distanceKm,opts){
 const b=ownBody(id);if(!b)return null;opts=opts||{};
 const bounds=orbitBounds(id);
 const dist=Math.max(bounds.minKm,Math.min(bounds.maxKm,
  isFinite(distanceKm)?distanceKm:bounds.defaultKm));
 let mu=b.muKm3S2,dynRadius=dist,dynamics=b.name+' gravity',rendezvous=false;
 if(!mu){
  const parent=ownBody(b.dynamicsParent||b.parent);
  mu=parent?parent.muKm3S2:null;
  dynRadius=(Number.isFinite(opts.dynamicsRadiusKm)&&opts.dynamicsRadiusKm>0?
   opts.dynamicsRadiusKm:0)||b.dynamicsRadiusKm||heliocentricKm(b)||dist;
  dynamics=parent?parent.name+' gravity · rendezvous offset':'rendezvous offset';
  rendezvous=true;
 }
 const velocityKmS=mu?Math.sqrt(mu/dynRadius):null;
 const periodSec=mu?2*Math.PI*Math.sqrt(Math.pow(dynRadius,3)/mu):null;
 const gravityMps2=mu?mu/(dynRadius*dynRadius)*1000:null;
 return{id:id,distanceKm:dist,altitudeKm:dist-b.radiusKm,
  angularDeg:angularDiameterDeg(b.radiusKm,dist),
  velocityKmS:velocityKmS,periodSec:periodSec,gravityMps2:gravityMps2,
  dynamics:dynamics,dynamicsRadiusKm:dynRadius,rendezvous:rendezvous,
  minKm:bounds.minKm,maxKm:bounds.maxKm};
}
/* Gravity floor: eye/body height can never go below terrain surface. */
function clampAltitude(terrainM,altitudeM,eyeM){
 const eye=eyeM==null?1.7:(Number.isFinite(eyeM)?eyeM:1.7);
 const floor=Number.isFinite(terrainM)?terrainM+eye:null;
 if(floor===null)return Number.isFinite(altitudeM)?altitudeM:eye; /* deep-local-98 NaN terrain NaN'd the eye height */
 return Number.isFinite(altitudeM)?Math.max(floor,altitudeM):floor;
}
function jumpStep(g,h,v,dt){
 const hh=Number.isFinite(h)?Math.max(0,h):0;
 if(!(g>0)||!Number.isFinite(g)||!Number.isFinite(v)||
    !Number.isFinite(dt)||dt<0)
  return{h:hh,v:0,grounded:hh<=0}; /* deep-local-98: NaN/Infinity dt returned NaN airborne forever */
 let nh=h+v*dt-0.5*g*dt*dt,nv=v-g*dt;
 if(!(nh>0)||!Number.isFinite(nh)||!Number.isFinite(nv))
  return{h:0,v:0,grounded:true};
 return{h:nh,v:nv,grounded:false};
}
function jumpApex(g,v0){return g>0&&Number.isFinite(g)&&Number.isFinite(v0)?v0*v0/(2*g):0;}
// A registered local survey contributes only inside its measured bounds.
// Blend to the global datum over the outer 15% of the survey extent.
function localSurveyCoverage(dem,lat,lon){
 const q=dem?.localSurvey;if(!q||!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(q.latitude)||!Number.isFinite(q.longitude)||!(q.span>0&&Number.isInteger(q.n)&&q.n>1&&q.n<=4096)||q.heights?.length!==q.n*q.n)return null;
 const rad=Math.PI/180,R=q.radiusM,a=q.latitude*rad,b=lat*rad,L=((lon-q.longitude+540)%360-180)*rad;
 if(!(R>0))return null;
 const cos=Math.max(-1,Math.min(1,Math.sin(a)*Math.sin(b)+Math.cos(a)*Math.cos(b)*Math.cos(L))),arc=Math.acos(cos);
 const bearing=Math.atan2(Math.sin(L)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(L));
 const x=R*arc*Math.sin(bearing),z=-R*arc*Math.cos(bearing),edge=Math.max(Math.abs(x),Math.abs(z))/(q.span*.5);
 if(edge>1)return null;
 const f=Math.max(0,Math.min(1,(1-edge)/.15)),weight=f*f*(3-2*f),u=(x/q.span+.5)*(q.n-1),v=(z/q.span+.5)*(q.n-1),i=Math.max(0,Math.min(q.n-2,Math.floor(u))),j=Math.max(0,Math.min(q.n-2,Math.floor(v))),dx=u-i,dz=v-j,H=q.heights;
 const h=H[j*q.n+i]*(1-dx)*(1-dz)+H[j*q.n+i+1]*dx*(1-dz)+H[(j+1)*q.n+i]*(1-dx)*dz+H[(j+1)*q.n+i+1]*dx*dz;
 if(!Number.isFinite(h))return null;
 const detail=q.detailSurvey,edgeHD=detail?Math.max(Math.abs(x),Math.abs(z))/(detail.span*.5):Infinity;
 if(detail&&edgeHD<1&&detail.heights?.length===detail.n*detail.n){
  const u=(x/detail.span+.5)*(detail.n-1),v=(z/detail.span+.5)*(detail.n-1);
  const i=Math.max(0,Math.min(detail.n-2,Math.floor(u))),j=Math.max(0,Math.min(detail.n-2,Math.floor(v))),a=u-i,b=v-j,H=detail.heights,N=detail.n;
  const dh=H[j*N+i]*(1-a)*(1-b)+H[j*N+i+1]*a*(1-b)+H[(j+1)*N+i]*(1-a)*b+H[(j+1)*N+i+1]*a*b;
  const f=Math.max(0,Math.min(1,(1-edgeHD)/.15)),w=f*f*(3-2*f);
  if(Number.isFinite(dh))return {heightM:h+(dh-h)*w,weight,source:w===1?detail.source:q.source,nativeSpacingM:w===1?detail.nativeSpacingM:q.nativeSpacingM??null,x,z,spanM:w===1?detail.span:q.span,detailWeight:w};
 }
 return {heightM:h,weight,source:q.source,nativeSpacingM:q.nativeSpacingM??null,x,z,spanM:q.span};
}
/* Polish30 registration: the shipped global grids are periodic in
   longitude (width x spacingDegrees = 360), so column i+1 wraps to
   column 0 across the antimeridian — the old (width-1) scaling
   stretched every feature eastward by up to a full cell (0.25 deg on
   Moon/Mars, 0.5 deg on Earth; seam jump sampled at 1,192 m on the
   Moon) and never interpolated across the seam. Moon/Mars rasters are
   cell-centred (720 rows x 0.25 deg = 180: row centres at
   89.875..-89.875, column centres offset half a cell from -180);
   Earth is node-registered (361 rows pole-to-pole, tools/
   import-global-earth.py writes lon=-180+i*0.5, lat=90-j*0.5).
   Within half a cell of a pole on a cell-centred grid the sample
   blends to the polar row mean — the pole is one point, and the
   row's longitude variation is the small circle around it. */
const _poleRowMean=new WeakMap();
function sampleGlobalDem(dem,lat,lon){
 /* deep-local-98: NaN lat/lon or a malformed grid returned NaN
    heights (not null), so callers' finite checks were the only
    defence and several wrote the NaN into geometry. */
 if(!dem||!dem.heights||!Number.isFinite(lat)||!Number.isFinite(lon))return null;
 const w=dem.width,h=dem.height,spacing=dem.spacingDegrees;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||
    dem.heights.length<w*h)return null;
 const cellCentred=spacing>0&&Math.abs(h*spacing-180)<1e-6;
 const clat=Math.max(-90,Math.min(90,lat));
 let u=((lon+180)%360+360)%360/360*w-(cellCentred?0.5:0);
 let v=cellCentred?(90-clat)/spacing-0.5:(90-clat)/180*(h-1);
 v=Math.max(0,Math.min(h-1,v));
 const i=Math.floor(u),j=Math.min(h-2,Math.floor(v)),a=u-i,b=Math.min(1,v-j);
 const at=(x,y)=>dem.heights[y*w+((x%w)+w)%w];
 let global=at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;
 if(cellCentred&&Math.abs(clat)>90-spacing/2){
  let means=_poleRowMean.get(dem);
  if(!means){means=[0,0];for(let x=0;x<w;x++){means[0]+=dem.heights[x]/w;means[1]+=dem.heights[(h-1)*w+x]/w;}_poleRowMean.set(dem,means);}
  const t=(Math.abs(clat)-(90-spacing/2))/(spacing/2);
  global=global*(1-t)+means[clat>0?0:1]*t;
 }
 if(!Number.isFinite(global))return null;
 const survey=localSurveyCoverage(dem,lat,lon);
 const out=survey?global+(survey.heightM-global)*survey.weight:global;
 return Number.isFinite(out)?out:null;
}
/* root277 water/land classification for surface contact.
 * The Earth DEM stores ocean as exactly 0 m (sea-level
 * surface, no bathymetry) and land >0, but bilinear
 * elevation near a coast mixes land nodes into ocean
 * points: 28.6,-80.2 (Atlantic off Kennedy) sampled
 * +9.0 m and classified land, so a coastal splashdown
 * reported water=false/floating=false. Classification is
 * therefore by the nearest DEM node (the cell the point
 * falls in), while clearance height keeps the bilinear
 * elevation. Coarse (0.5 deg Earth cells): kind is a
 * candidate, verified stays false. A dominant local
 * survey (weight>=0.5) classifies by its own height. */
function surfaceClass(dem,lat,lon){
 if(!dem||!dem.heights||!Number.isFinite(lat)||!Number.isFinite(lon))
  return {kind:'unknown',water:false,verified:false,
   elevationM:null,nodeElevationM:null,source:null};
 const w=dem.width,h=dem.height,spacing=dem.spacingDegrees;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||
    dem.heights.length<w*h)
  return {kind:'unknown',water:false,verified:false,
   elevationM:null,nodeElevationM:null,source:dem.source||null};
 const elevationM=sampleGlobalDem(dem,lat,lon);
 const survey=localSurveyCoverage(dem,lat,lon);
 if(survey&&survey.weight>=0.5&&Number.isFinite(survey.heightM)){
  const water=survey.heightM<=0;
  return {kind:water?'water':'land',water,verified:false,
   elevationM,nodeElevationM:survey.heightM,
   source:survey.source||dem.source||null,cellDegrees:spacing||null};}
 const cellCentred=spacing>0&&Math.abs(h*spacing-180)<1e-6;
 const clat=Math.max(-90,Math.min(90,lat));
 const u=((lon+180)%360+360)%360/360*w-(cellCentred?0.5:0);
 const v=cellCentred?(90-clat)/spacing-0.5:(90-clat)/180*(h-1);
 const ni=((Math.round(u)%w)+w)%w;
 const nj=Math.max(0,Math.min(h-1,Math.round(v)));
 const nodeElevationM=dem.heights[nj*w+ni];
 if(!Number.isFinite(nodeElevationM))
  return {kind:'unknown',water:false,verified:false,
   elevationM,nodeElevationM:null,source:dem.source||null};
 const water=nodeElevationM<=0;
 return {kind:water?'water':'land',water,verified:false,
  elevationM,nodeElevationM,source:dem.source||null,
  cellDegrees:spacing||null};
}
/* root278 CONTACT DATUM: the one local surface datum every
 * contact consumer (physics clearance, capsule visual, chase
 * camera, terrain patch, altitude report) must share.
 * Root fault (root277 product splash): contact lat 27.483,
 * lon -113.300 (Baja land) reported altitudeM -1021 and the
 * frame was terrain-patch interior with no capsule visible.
 * Mean radius is NOT the surface: at that point the local
 * datum (reference-ellipsoid radius along the geocentric
 * direction + DEM elevation, ocean clamped to 0) sits
 * ~+2.94 km above the mean sphere, at the equator/ocean
 * +7.14 km, at Kansas (39,-98) -0.94 km. Any consumer that
 * places capsule/camera/patch or reports altitude against
 * mean radius therefore buries or floats the capsule by
 * that offset and puts the eye inside the patch. Physics
 * clearance (app clearanceInto) and the descent patch
 * (UniverseDescentVisual.surface) already use
 * ellipsoid+DEM; this helper makes that datum explicit,
 * single-sourced and reportable so the remaining
 * mean-radius consumers can be wired to it in one line.
 * No teleport: datumRadiusM is a continuous function of
 * lat/lon (bilinear DEM, smooth ellipsoid), so altitude
 * above datum decreases continuously through descent and
 * reaches ~0 exactly at DEM contact. */
function ellipsoidRadiusM(bodyId,lat,dir){
 const b=ownBody(bodyId);if(!b||!(b.radiusKm>0))return null;
 const eq=(Number.isFinite(b.equatorialRadiusKm)&&b.equatorialRadiusKm>0?
  b.equatorialRadiusKm:b.radiusKm)*1000;
 const pol=(Number.isFinite(b.polarRadiusKm)&&b.polarRadiusKm>0?
  b.polarRadiusKm:b.radiusKm)*1000;
 let ux,uy,uz;
 if(Array.isArray(dir)&&dir.length>=3&&dir.slice(0,3).every(Number.isFinite)){
  const n=Math.hypot(dir[0],dir[1],dir[2]);if(!(n>0))return null;
  ux=dir[0]/n;uy=dir[1]/n;uz=dir[2]/n;
 }else{
  if(!Number.isFinite(lat))return null;
  const a=Math.max(-90,Math.min(90,lat))*Math.PI/180;
  ux=Math.cos(a);uy=Math.sin(a);uz=0;
 }
 const axes=Array.isArray(b.axesKm)&&b.axesKm.length>=3&&
  b.axesKm.slice(0,3).every(v=>Number.isFinite(v)&&v>0)?b.axesKm:null;
 const r=axes?1/Math.sqrt((ux/(axes[0]*1000))**2+(uy/(axes[2]*1000))**2+
   (uz/(axes[1]*1000))**2)
  :1/Math.sqrt((ux*ux+uz*uz)/(eq*eq)+uy*uy/(pol*pol));
 return Number.isFinite(r)&&r>0?r:null;
}
function contactDatum(dem,lat,lon,bodyId,rangeM){
 bodyId=bodyId||'earth';
 const b=ownBody(bodyId);
 if(!b||!Number.isFinite(lat)||!Number.isFinite(lon))return null;
 const ellipsoidM=ellipsoidRadiusM(bodyId,lat);
 if(ellipsoidM==null)return null;
 const cls=bodyId==='earth'?surfaceClass(dem,lat,lon):null;
 const raw=sampleGlobalDem(dem,lat,lon);
 /* Earth ocean is stored 0 and never below sea level in
  * this DEM; clamp so a coastal bilinear dip cannot put
  * the datum under the water surface. Other bodies keep
  * signed relief (Moon/Mars basins are real). No DEM:
  * terrain unknown, datum is the bare ellipsoid and the
  * caller must say so (terrainM null, verified false). */
 const terrainM=Number.isFinite(raw)?(bodyId==='earth'?Math.max(0,raw):raw):null;
 const datumRadiusM=ellipsoidM+(terrainM??0);
 const meanRadiusM=b.radiusKm*1000;
 const out={bodyId,lat,lon,kind:cls?cls.kind:'unknown',
  water:cls?cls.water:false,verified:false,
  terrainM,nodeElevationM:cls?cls.nodeElevationM:null,
  ellipsoidRadiusM:ellipsoidM,datumRadiusM,
  surfaceRadiusKm:datumRadiusM/1000,meanRadiusM,
  meanOffsetM:datumRadiusM-meanRadiusM,
  source:cls?cls.source:(dem?.source||null)};
 if(Number.isFinite(rangeM)){
  out.rangeM=rangeM;
  out.altitudeM=rangeM-datumRadiusM; /* ~0 at contact */
  out.meanAltitudeM=rangeM-meanRadiusM; /* the faulty datum */
  out.buriedM=Math.max(0,-out.altitudeM);
 }
 return out;
}
// Shared geodesic registration for local relief AND global imagery.
// Keep longitude unwrapped near the site so a patch straddling the
// antimeridian does not interpolate across the entire planet.
function surfaceGeo(bodyId,lat,lon,x,z){
 const radiusM=ownBody(bodyId)?.radiusKm*1000;
 if(!(radiusM>0)||![lat,lon,x,z].every(Number.isFinite))return null;
 const a=lat*Math.PI/180,b=lon*Math.PI/180,sigma=Math.hypot(x,z)/radiusM,bearing=Math.atan2(x,-z);
 const qlat=Math.asin(Math.max(-1,Math.min(1,Math.sin(a)*Math.cos(sigma)+Math.cos(a)*Math.sin(sigma)*Math.cos(bearing))));
 const qlon=b+Math.atan2(Math.sin(bearing)*Math.sin(sigma)*Math.cos(a),Math.cos(sigma)-Math.sin(a)*Math.sin(qlat));
 return {lat:qlat*180/Math.PI,lon:qlon*180/Math.PI,u:qlon/(2*Math.PI)+.5,v:qlat/Math.PI+.5};
}
function localPatch(dem,lat,lon,spanM,n,bodyId='earth'){
 n=n||33;spanM=spanM||4000;
 /* deep-local-98: n was unbounded (n*n allocation before any
    budget, cf. earth-tiles patchGrid) and an inherited/unknown
    bodyId crashed on surfaceGeo's null. */
 if(!Number.isInteger(n)||n<2||n>512||!Number.isFinite(spanM)||
    spanM<=0||!ownBody(bodyId))return null;
 const base=sampleGlobalDem(dem,lat,lon);if(base==null)return null;
 const radiusM=ownBody(bodyId).radiusKm*1000;
 const heights=new Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const dx=(i/(n-1)-0.5)*spanM,dz=(j/(n-1)-0.5)*spanM;
  const q=surfaceGeo(bodyId,lat,lon,dx,dz);
  if(!q)return null;
  const sampled=sampleGlobalDem(dem,q.lat,q.lon);
  if(sampled==null)return null;
  heights[j*n+i]=sampled-base;
 }
 /* root278: heights are relative to base elevation, so the
  * patch centre sits ON the contact datum; a placer that
  * anchors the patch on the mean sphere buries/floats it
  * by datum.meanOffsetM. Carry the datum so placement is
  * datumRadiusM from body centre, never mean radius. */
 const datum=contactDatum(dem,lat,lon,bodyId);
 return{lat:lat,lon:lon,spanM:spanM,n:n,bodyId,radiusM,baseElevationM:base,
  datumRadiusM:datum?datum.datumRadiusM:null,
  ellipsoidRadiusM:datum?datum.ellipsoidRadiusM:null,
  meanOffsetM:datum?datum.meanOffsetM:null,heights:heights,
  sample:function(x,z){
   if(!Number.isFinite(x)||!Number.isFinite(z))return NaN;
   const u=Math.max(0,Math.min(n-1,(x/spanM+0.5)*(n-1))),v=Math.max(0,Math.min(n-1,(z/spanM+0.5)*(n-1)));
   const i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v)),a=u-i,b=v-j;
   const at=(xx,yy)=>heights[yy*n+xx];
   return at(i,j)*(1-a)*(1-b)+at(i+1,j)*a*(1-b)+at(i,j+1)*(1-a)*b+at(i+1,j+1)*a*b;
  }};
}

const api={BODIES:BODIES,AU_KM:AU_KM,destinations:destinations,
 separationKm:separationKm,angularDiameterDeg:angularDiameterDeg,apparentPx:apparentPx,
 illuminatedFraction:illuminatedFraction,
 maxRadiusKm:maxRadiusKm,orbitBounds:orbitBounds,orbitState:orbitState,
 clampAltitude:clampAltitude,jumpStep:jumpStep,jumpApex:jumpApex,
 sampleGlobalDem:sampleGlobalDem,surfaceClass:surfaceClass,ellipsoidRadiusM:ellipsoidRadiusM,contactDatum:contactDatum,localSurveyCoverage:localSurveyCoverage,localPatch:localPatch,surfaceGeo:surfaceGeo,
 /* deep-local-81/85: PLACES/collision/phaseAngleDeg/travelPlan in
    universe-realism-observation.js (Observation only; sole app caller
    startRealTravel is @world:observation-marked). */
 _registerObservation(factory){Object.assign(api,factory(api));return api;},
 /* deep-local-84: landingHazards in universe-realism-flight.js (Simulation only). */
 _registerFlight(factory){Object.assign(api,factory(api));return api;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseRealism=api;
/* Node: auto-load sibling augment for full API (guidance pattern). */
if(typeof require==='function'&&typeof module!=='undefined'&&module.exports!==undefined){try{require('./universe-realism-observation.js');require('./universe-realism-flight.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}
})(typeof window!=='undefined'?window:globalThis);
