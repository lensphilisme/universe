/* Earth continuous launch renderer. Coordinates are metres in a launch-site
 * tangent frame (east, up, south), with spherical geodesic downrange.
 * Global imagery is NASA Blue Marble. Global relief is a coarse measured
 * Terrarium grid, not a replacement for local surveyed terrain. */
(function(root){'use strict';
/* deep-local-89 tranche C: bounded fetch (ephemeris 15 s pattern) —
 * race settles the caller even if fetch ignores the signal; the
 * armed abort covers a stalled body read. Failure lands in the
 * caller's existing catch: no fake fallback data. */
function fetchBounded89(url,init){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{timer=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}reject(Error('Fetch timed out: '+url));},15000);if(timer&&timer.unref)timer.unref();});
 const run=Promise.resolve().then(()=>fetch(url,ctl?{...init,signal:ctl.signal}:init));
 run.catch(()=>{});
 return Promise.race([run,timeout]); /* timer stays armed through the body read; abort after consumption is a no-op */
}
const R=6371000,LAT=28.6084*Math.PI/180,LON=-80.6043*Math.PI/180;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const east=[-Math.sin(LON),Math.cos(LON),0],up=[Math.cos(LAT)*Math.cos(LON),Math.cos(LAT)*Math.sin(LON),Math.sin(LAT)],south=[Math.sin(LAT)*Math.cos(LON),Math.sin(LAT)*Math.sin(LON),-Math.cos(LAT)];
/* deep-local-100: overflow is invalid input: origin. */
function local(lat,lon,h=0){if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(h))return [0,0,0];const p=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)],out=[(R+h)*dot(p,east),(R+h)*dot(p,up)-R,(R+h)*dot(p,south)];return out.every(Number.isFinite)?out:[0,0,0];}
function position(alt,range,dx,dz){if(![alt,range,dx,dz].every(Number.isFinite))return [0,0,0];const theta=range/R,r=R+alt,out=[r*Math.sin(theta)*dx,r*Math.cos(theta)-R,r*Math.sin(theta)*dz];return out.every(Number.isFinite)?out:[0,0,0];}
function altitude(p){if(!p||![p[0],p[1],p[2]].every(Number.isFinite))return NaN;return Math.hypot(p[0],p[1]+R,p[2])-R;} /* deep-local-98 */
/* Adaptive near plane by altitude, capped by focus distance. */
function depthNear(altitudeM,focusDistanceM){
 let near=Math.max(.3,Math.min(50,(altitudeM||0)*.002));
 if(Number.isFinite(focusDistanceM)&&focusDistanceM>0)near=Math.min(near,Math.max(.05,focusDistanceM*.08));
 return near;
}
// The simplified launch solver's co-rotating axes are pad up/east/north.
// Map them to the same east/up/south Cartesian frame as geographic tiles.
function returnFrame(p,seconds,datum=0){
 if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||!Number.isFinite(seconds)||!Number.isFinite(datum))return null;
 const r=Math.hypot(...p);if(!(r>0)||!Number.isFinite(r)||!Number.isFinite(r+datum))return null; /* deep-local-100: r/datum overflow gave NaN y (the ||0 rescued only x/z) */
 const spin=7.292115e-5*seconds,c=Math.cos(spin),s=Math.sin(spin);
 function vector(v){return [-s*v[0]+c*v[1],c*v[0]+s*v[1],-v[2]];}
 const u=vector(p).map(x=>x/r),lon=Math.atan2(u[0],u[1]),lat=Math.asin(Math.max(-1,Math.min(1,-u[2])));
 const e=[Math.cos(lon),-Math.sin(lon),0],n=[-Math.sin(lat)*Math.sin(lon),-Math.sin(lat)*Math.cos(lon),-Math.cos(lat)];
 return {position:[u[0]*(r+datum)||0,u[1]*(r+datum)-R,u[2]*(r+datum)||0],up:u,east:e,north:n,vector};
}
// Six outward half-spaces: their negative intersection is a bounded local
// prism, not an infinite hole extending through the far side of Earth.
function oceanCutoutPlanes(center,axes,extent=46,depth=100){
 if(!center||!axes||center.length!==3||axes.length!==3||!center.every(Number.isFinite)||!axes.every(a=>a&&a.length===3&&a.every(Number.isFinite))||!(extent>0&&depth>0)||!Number.isFinite(extent)||!Number.isFinite(depth))return [];
 const planes=axes.flatMap((axis,i)=>[-1,1].map(sign=>{const normal=axis.map(v=>v*sign);return {normal,constant:-dot(normal,center)-(i===2?depth:extent)};}));
 /* deep-local-100: centre/extent near 1e308 overflowed the plane
  * constant to -Infinity, a half-space that never cuts (the ocean
  * hole silently became infinite). No planes beats wrong planes. */
 return planes.every(pl=>Number.isFinite(pl.constant))?planes:[];
}
/* deep-local-80: one DEM sampler (UniverseRealism.sampleGlobalDem)
 * for tiles + relief; local formula is standalone fallback only. */
function sample(d,lat,lon){if(!d||!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<2||d.height<2||!d.heights||d.heights.length<d.width*d.height)return 0; /* deep-local-98 NaN sample poisoned globe displacement */
 /* deep-local-100: clamp/wrap outside geographic range only. */
 if(lat>Math.PI/2)lat=Math.PI/2;else if(lat<-Math.PI/2)lat=-Math.PI/2;
 if(lon>Math.PI||lon<-Math.PI)lon=((lon+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
 const shared=root.UniverseRealism?.sampleGlobalDem;if(shared){const h=shared(d,lat*180/Math.PI,lon*180/Math.PI);if(Number.isFinite(h))return h;}let x=((lon*180/Math.PI+180)%360+360)%360/360*d.width,y=Math.max(0,Math.min(d.height-1,(90-lat*180/Math.PI)/180*(d.height-1)));const i=Math.floor(x)%d.width,j=Math.min(d.height-2,Math.floor(y)),u=x-Math.floor(x),v=y-j,f=(i,j)=>d.heights[j*d.width+(i%d.width)],out=(f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v;return Number.isFinite(out)?out:0;}
/* batch99 synthetic cloud volume deleted (batch87) */

/* deep-local-168 Earth photorealism (Simulation only): one shader
 * family (cache key earth-photo-168) on tile/globe/far-globe/cloud
 * materials. Terminator direct-beam reddening from Rayleigh+Mie
 * vertical optical depth (universe-env scatteringCoefficients,
 * turbidity 2: tau RGB 680/550/440 nm); ocean sun glint gated by
 * a mask generated at attach from the real Terrarium DEM already
 * in tree (ocean = sea-level 0 m, no bathymetry; below-sea-level
 * land reads ocean, disclosed); city lights from the real
 * earth_nightmap_2k (shared GPU copy, angular-size admission);
 * cloud forward-scatter silver lining (Henyey-Greenstein g=0.85,
 * droplet estimate). Sun/altitude enter only through setSun /
 * updateAltitude / pose uniforms: no program switch in flight,
 * strengths fade by projected disc size (distance LOD only).
 * Atmosphere scattering itself is universe-physical-atmosphere-
 * flight.js (integrated Rayleigh/Mie shell, unchanged).
 * deep-local-170 cloud shadows: surface direct beam (diffuse +
 * specular + glint) is darkened by the SAME archived cloud map
 * the cloud shell draws (one shared GPU copy, hires atlas swap
 * rebinds the sampler), sampled where the sun ray from the
 * surface point pierces the representative 6.5 km cloud shell,
 * in Earth-radius units so float32 stays exact. Coverage is
 * alpha, not optical thickness: transmittance
 * 1-0.88*cov^1.15 is a disclosed calibration; indirect
 * skylight and night lights are untouched, clouds do not
 * self-shadow. Cloud advection angle (30-day drift, update())
 * shifts the sampled longitude so shadows track the drawn
 * deck. No new texture, program family or residency.
 * deep-local-172 cloud self-shadowing: the deck's direct beam is
 * darkened where the SAME map up-sun is thicker than the fragment
 * itself (excess coverage only, so a uniform deck never shadows
 * its own top), sampled where the sun ray from the 6.5 km shell
 * pierces a representative +2.5 km cloud-top shell. Coverage is
 * alpha, not measured cloud-top height/thickness: excess-as-
 * height and 1-0.80*excess^1.15 are disclosed calibrations.
 * Offset is thickness*tan(zenith): 4.3 km at 60 deg (below the
 * 2K texel, correctly negligible at noon), 14 km at 80 deg,
 * 29 km at 85 deg, capped 1.60 deg grazing -- self-shadowing
 * appears at low sun, as in real cloud fields. Indirect
 * skylight and the 168 silver lining are untouched. No second
 * deck is invented: one archived snapshot has no measured
 * second layer, so multi-layer stays a named data limit. */
const TAU168=[0.077,0.161,0.294]; /*171 +ozone Chappuis (env OZONE171 tau), pinned = env tauTotal+ozone*/
const clamp168=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth168=(a,b,x)=>{const t=clamp168((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function nightFactor168(mu){return Number.isFinite(mu)?1-smooth168(-0.12,0.08,mu):0;}
/* root303 realistic night splash (owner 2026-12-29): moonlight
 * only when the Moon is above the local horizon. Shader mirror:
 * level = phaseIllum x max(sinMoonAlt,0) x nightFactor(mu);
 * Moon below horizon => exactly 0. Airglow/starlight stays a
 * separate very faint term. Daylight mu>=.08 => nightFactor 0,
 * root285 daylight ocean unchanged. */
function moonlight303(mu,sinMoonAlt,illum){
 if(![mu,sinMoonAlt,illum].every(Number.isFinite))return 0;
 if(sinMoonAlt<=0||illum<=0)return 0;
 return clamp168(illum,0,1)*Math.min(1,sinMoonAlt)*nightFactor168(mu);}
/* root304 sky-dome/atmosphere night law: the physical-atmosphere
 * shell is the one sky owner in the surface frame (184), but its
 * solar floor term ran at irradiance 1 all night over a day-blue
 * background, painting a blue-grey sky at Sun -63 deg. Effective
 * solar at the surface = local daylight01 + moonlit-sky term
 * (.30 x real moonlight level, exactly 0 Moon-down/new;
 * root304 flight pixels at .10 were 1/3/6 full-Moon-up, too
 * dark to read a silhouette against);
 * daylight01=1 gives exactly 1 (daylight sky unchanged). Above
 * ~120 km the shell is a limb/terminator object again, so the
 * factor blends back to full solar by altitude (20-120 km),
 * never by flight phase. Unknown daylight = 1 (no invented
 * darkness for callers that never supplied a Sun state). */
function skySolar304(daylight01,moonLevel,altKm){
 const day=Number.isFinite(daylight01)?clamp168(daylight01,0,1):1;
 const lvl=Number.isFinite(moonLevel)?clamp168(moonLevel,0,1):0;
 const low=clamp168(day+.30*lvl*(1-day),0,1);
 const alt=Number.isFinite(altKm)?altKm:0;
 return low+(1-low)*smooth168(20,120,alt);}
/* root299+300 night texel footprint fade (mirror of shader below):
 * earth_nightmap_2k texel is 19.6 km; at 72-97 km night ascent
 * (root297) one texel magnifies to ~100+ screen px and the full-
 * strength bilinear land/ocean texels read as tan/black checker
 * diamonds, the only visible surface signal (tile imagery is
 * unlit at night). root300 pixel proof (before2/): the first
 * curve (full <=8 px, 0.12 floor by 48 px) only dimmed the
 * checker -- tan 42% -> 9% at 72 km, still 25% at 95 km and
 * 29% at 151 km -- because the bright diamond band is mid-frame
 * ground 300-800 km away where a texel is only ~15-35 px, and
 * diamonds read at any texel above ~12 px. Two physical factors:
 * (1) screen magnification: fade from 6 px/texel to a 0.06 floor
 * by 20 px (far disc texel subpixel, observation unchanged;
 * limb/horizon band texel ~6-10 px keeps its city glow);
 * (2) viewer altitude vs data scale: below ~300 km the viewer
 * is inside texel-scale geometry and expects km-scale detail
 * the 19.6 km texel cannot supply, so effective magnification
 * scales by clamp(300 km/alt,1,8) -- ascent/entry/chute keep
 * only the faint floor glow, orbit >=300 km is footprint-only.
 * Honest limit of the 2k data: close night land is a soft faint
 * glow, not resolved city lights. No hash pattern (root242). */
function nightFade299(texPx,camAltM){
 if(!(Number.isFinite(texPx)&&texPx>0))return 1;
 const altScale=Number.isFinite(camAltM)
  ?clamp168(300000/Math.max(camAltM,1000),1,8):1;
 return 1-0.94*smooth168(6,20,texPx*altScale);}
/* root300 mirror of the shader Jacobian: jx/jy are d(texel)/d(screen
 * px) along screen x/y; returns long-axis px per texel, 1/s_min(J).
 * Grazing ascent texel 100x10 px: jx=[.01,0], jy=[0,.1] -> 100
 * (root299 length(fwidth) form read ~10 and never faded). */
function nightTexPx300(jx,jy){
 if(!jx||!jy||![jx[0],jx[1],jy[0],jy[1]].every(Number.isFinite))return 1;
 const tr=jx[0]*jx[0]+jx[1]*jx[1]+jy[0]*jy[0]+jy[1]*jy[1];
 const det=jx[0]*jy[1]-jx[1]*jy[0];
 const smin=Math.sqrt(Math.max(.5*(tr-Math.sqrt(Math.max(tr*tr-4*det*det,0))),1e-12));
 return 1/Math.max(smin,1e-6);}
function terminatorTint168(mu){
 if(!Number.isFinite(mu))return [1,1,1];
 const tw=1-smooth168(0.04,0.4,mu),am=Math.min(1/Math.max(mu,0.04),25)-1;
 return TAU168.map(t=>1-tw+tw*Math.exp(-t*am));}
function oceanGlint168(o){
 o=o||{};const mu=o.mu,ndh=o.ndh,ndv=o.ndv,vdh=o.vdh;
 if(![mu,ndh,ndv,vdh].every(Number.isFinite)||mu<=0)return 0;
 /*198earth two-lobe wind-roughened glint: narrow core +
  * broad glitter lobe (alpha .14), x6 radiance scale; mirror
  * of the shader term below. Noon looking away from the sun
  * stays dark blue (ISS benchmark); sun-facing ocean glitters. */
 const den=ndh*ndh*(0.0196-1)+1,D=0.0196/(Math.PI*den*den);
 const den2=ndh*ndh*(0.14-1)+1,D2=0.14/(Math.PI*den2*den2);
 const F=0.02+0.98*Math.pow(1-clamp168(vdh,0,1),5);
 return clamp168((o.mask??1)*(o.strength??1)*smooth168(0,0.08,mu)*
  6*(D*0.85+D2*2.6)*F*mu/(4*Math.max(ndv,0.001)),0,3);}
/* root287 analytic wind-wave normal perturbation (close ocean
 * only). NOT measured data: no wave-normal asset exists in tree
 * and root242 correctly removed the hash-cell checker as
 * procedural pattern. This is a disclosed analytic model: five
 * directional sine components (deep-water dispersion
 * omega=sqrt(g*k), slope RMS 0.20, Cox-Munk ~11 m/s sea) whose
 * phase coordinates are the local tangent-frame projection of
 * the geo direction, p=R*(dot(gd,east),dot(gd,south)) metres.
 * Flight root287a proved two fp32 traps: simMs is epoch ms, so
 * omega*t in fp32 (ulp ~256 rad) erases the phase entirely, and
 * p itself quantizes ~0.5 m far from the pad tangent point. So
 * the shader only evaluates the precise camera-relative tangent
 * offset q (fragment minus camera, metres, small when the gate
 * is open) and the CPU supplies per-component phase offsets
 * k*(dir.pCam)-omega*t wrapped mod 2pi in float64 (pCam =
 * camera subpoint projection, from tangentAltitude). Pattern
 * anchored to the Earth surface, never the camera: no swim. Projection distortion grows far from the pad
 * tangent point (disclosed); tilt direction uses the true local
 * east/south frame from gd. Gate: full below 1.5 km camera
 * altitude and 400 m fragment distance, zero at 8 km / 4 km
 * (smoothstep, no discontinuity), times the DEM ocean mask
 * m168 in the shader, so land and the orbit disc are untouched.
 * Per-component footprint fade exp(-(k*fp/2)^2) averages subpixel
 * components out instead of aliasing into checker/shimmer.
 * Perturbs only the close285 Fresnel term and the ocean glint
 * half-vector term; the lighting normal is never modified.
 * Mirror of the shader block below; keep constants in sync. */
const WAVE287=[
 {lambda:36,amp:.84,dir:[.939373,-.342898],phi:0},
 {lambda:19,amp:.42,dir:[.995004,-.099833],phi:1.7},
 {lambda:10.5,amp:.224,dir:[.975897,.218230],phi:3.9},
 {lambda:5.8,amp:.105,dir:[.852525,.522687],phi:.6},
 {lambda:3.4,amp:.049,dir:[.731689,-.681639],phi:2.8}];
function oceanWave287(o){
 o=o||{};const p=o.p||[0,0],t=Number.isFinite(o.timeS)?o.timeS:0;
 const mask=clamp168(Number.isFinite(o.mask)?o.mask:1,0,1);
 const gate=mask*(1-smooth168(1500,8000,
   Number.isFinite(o.camAltM)?o.camAltM:0))*
  (1-smooth168(400,4000,
   Number.isFinite(o.fragDistM)?o.fragDistM:0));
 const fp=Number.isFinite(o.footprintM)?Math.max(0,o.footprintM):0;
 let gx=0,gy=0;
 if(gate>0&&Number.isFinite(p[0])&&Number.isFinite(p[1]))
  for(const c of WAVE287){const k=2*Math.PI/c.lambda,
   slope=c.amp*k,omega=Math.sqrt(9.81*k),
   fade=Math.exp(-((k*fp/2)**2)),
   ph=k*(c.dir[0]*p[0]+c.dir[1]*p[1])-omega*t+c.phi,
   s=slope*fade*Math.cos(ph);
   gx+=s*c.dir[0];gy+=s*c.dir[1];}
 gx*=gate;gy*=gate;
 const tilt=Math.hypot(gx,gy);
 return {gate,slope:[gx,gy],tilt,
  normalTiltAngleRad:Math.atan(tilt),
  source:'analytic wind-wave model, not measured data'};}
/* root287 CPU float64 phase offsets: off_i = k_i*(dir_i.pCam)
 * - omega_i*t + phi_i (mod 2pi), pCam camera-subpoint tangent
 * projection metres, t epoch seconds. Shader adds k_i*(dir_i.q)
 * with q the precise camera-relative fragment offset. */
function wavePhaseOffsets287(pCam,timeS){
 const t=Number.isFinite(timeS)?timeS:0;
 return WAVE287.map(c=>{const k=2*Math.PI/c.lambda,
  ph=k*(c.dir[0]*(pCam?.[0]||0)+c.dir[1]*(pCam?.[1]||0))
   -Math.sqrt(9.81*k)*t+c.phi;
  return ((ph%(2*Math.PI))+2*Math.PI)%(2*Math.PI);});}
/* root257 dark horizon slab: the far Earth surface (root atlas
 * tiles beyond the 16 km regional ring, and the ring's own far
 * half at grazing angle) rendered with NO aerial perspective —
 * tiles/globe opt out of scene fog (fog:false, because scene fog
 * colour goes space-black in orbit and would darken the limb),
 * and the atmosphere pass discards ground rays. So terrain at
 * the 124 km horizon from 1.2 km stayed full-strength dark
 * atlas navy/green against pale horizon sky: a straight dark
 * slab that thickens with altitude. Real life: the ground ray
 * traverses the same Rayleigh+Mie air the sky pass integrates;
 * transmittance falls with path optical depth and path radiance
 * (horizon haze) replaces it. Mirror of the shader term below:
 * beta 2e-5/m sea-level extinction (clear-day visibility
 * ~195 km), density scale height 8 km, mean density along the
 * camera->fragment altitude ramp. In orbit the camera-altitude
 * density factor is ~0, so the disc/limb is untouched. */
function aerialPerspective257(distM,camAltM,fragAltM){
 if(![distM,camAltM,fragAltM].every(Number.isFinite)||distM<=0)
  return 1;
 const H=8000,ca=Math.max(0,camAltM),fa=Math.max(0,fragAltM);
 const mean=Math.abs(ca-fa)<1?Math.exp(-ca/H)
  :H/(ca-fa)*(Math.exp(-fa/H)-Math.exp(-ca/H));
 /* Above the atmosphere the orbitSky197 disc-skylight term
  * already owns path radiance; aerial ground-ray haze fades
  * out 25-60 km camera altitude so orbit/entry are untouched
  * and the two terms never double-count. */
 const strength=1-smooth168(25000,60000,ca);
 return Math.exp(-2e-5*distM*Math.max(0,mean)*strength);}
function cloudScatter168(cosPhase,mu){
 if(!Number.isFinite(cosPhase)||!Number.isFinite(mu)||mu<=0)return 0;
 const g=0.85,hg=(1-g*g)/Math.pow(1+g*g-2*g*clamp168(cosPhase,-1,1),1.5);
 return Math.min(hg*0.06*mu,1.2);}
const CLOUD_H170=6500;
function cloudShadow170(coverage,mu,strength){
 if(!Number.isFinite(coverage)||!Number.isFinite(mu))return 1;
 const c=clamp168(coverage,0,1);
 return 1-0.88*Math.pow(c,1.15)*smooth168(0,0.05,mu)*
  clamp168(strength??1,0,1);}
/* Geo-frame sun-ray/cloud-shell intersection: dir/sun are geo
 * unit vectors (geoUv168 frame), ang is cloud advection angle.
 * Returns cloud-map UV or null when the sun is below the local
 * horizon (no direct beam to shadow). Offset is toward the sun
 * azimuth, 0 overhead, max asin(sqrt(2h/R)) ~2.59 deg grazing. */
function cloudShadowUv170(dir,sun,ang){
 if(!dir||!sun||![dir[0],dir[1],dir[2],sun[0],sun[1],sun[2]]
  .every(Number.isFinite))return null;
 const dn=Math.hypot(dir[0],dir[1],dir[2]),
  sn=Math.hypot(sun[0],sun[1],sun[2]);
 if(!(dn>0)||!(sn>0))return null;
 const n=dir.map(x=>x/dn),sv=sun.map(x=>x/sn);
 const mu=n[0]*sv[0]+n[1]*sv[1]+n[2]*sv[2];
 if(!(mu>0))return null;
 const e=CLOUD_H170/R,t=-mu+Math.sqrt(mu*mu+2*e+e*e);
 const uv=geoUv168([n[0]+t*sv[0],n[1]+t*sv[1],n[2]+t*sv[2]]);
 if(!uv)return null;
 const a=Number.isFinite(ang)?ang:0;
 uv[0]=((uv[0]-a/(2*Math.PI))%1+1)%1;
 return uv;}
const CLOUD_THICK172=2500;
function cloudSelfShadow172(covUp,covOwn,mu,strength){
 if(!Number.isFinite(covUp)||!Number.isFinite(covOwn)||
  !Number.isFinite(mu))return 1;
 const excess=clamp168(clamp168(covUp,0,1)-clamp168(covOwn,0,1),0,1);
 return 1-0.80*Math.pow(excess,1.15)*smooth168(0,0.05,mu)*
  clamp168(strength??1,0,1);}
/* Sun ray from the cloud shell (R+6.5 km) to the representative
 * cloud-top shell (+2.5 km), in (R+6.5 km) units:
 * e=((R+9000)^2-(R+6500)^2)/(R+6500)^2=0.00078416. Same geo
 * frame/advection contract as cloudShadowUv170. */
function cloudSelfShadowUv172(dir,sun,ang){
 if(!dir||!sun||![dir[0],dir[1],dir[2],sun[0],sun[1],sun[2]]
  .every(Number.isFinite))return null;
 const dn=Math.hypot(dir[0],dir[1],dir[2]),
  sn=Math.hypot(sun[0],sun[1],sun[2]);
 if(!(dn>0)||!(sn>0))return null;
 const n=dir.map(x=>x/dn),sv=sun.map(x=>x/sn);
 const mu=n[0]*sv[0]+n[1]*sv[1]+n[2]*sv[2];
 if(!(mu>0))return null;
 const rr=R+CLOUD_H170,
  e=((rr+CLOUD_THICK172)**2-rr*rr)/(rr*rr),
  t=-mu+Math.sqrt(mu*mu+e);
 const uv=geoUv168([n[0]+t*sv[0],n[1]+t*sv[1],n[2]+t*sv[2]]);
 if(!uv)return null;
 const a=Number.isFinite(ang)?ang:0;
 uv[0]=((uv[0]-a/(2*Math.PI))%1+1)%1;
 return uv;}
function photoState168(altM){
 const h=Number.isFinite(altM)?Math.max(0,altM):0;
 /*197 ISS benchmark fix: projectedPx was 2R/(R+h) ~1.94 at
  * 196 km, so glint/night/cloud/shadow strengths sat at their
  * floors and atlas/night admission (neededWidth<=2048/512)
  * never fired in orbit — dark navy Earth, no clouds/city
  * lights. Real projected diameter: angular diameter
  * 2*asin(R/(R+h)) at fov60 over a 959 px reference frame
  * (~2430 px at 196 km, ~2877 at surface). */
 const px=2*Math.asin(Math.min(1,R/(R+h)))*180/Math.PI/60*959;
 return {altitudeM:h,projectedPx:px,
  glintStrength:clamp168(px/900,0.15,1),
  nightStrength:clamp168(px/700,0.3,1),
  cloudStrength:clamp168(px/500,0.4,1),
  shadowStrength:clamp168(px/600,0.3,1),
  orbitSky197:smooth168(30000,120000,h)};} /*170; 197earth Rayleigh disc skylight fades in with altitude only, pad terrain untouched*/
function geoUv168(dir){
 if(!dir||![dir[0],dir[1],dir[2]].every(Number.isFinite))return null;
 const n=Math.hypot(dir[0],dir[1],dir[2]);if(!(n>0))return null;
 return [Math.atan2(dir[1],dir[0])/(2*Math.PI)+0.5,
  Math.asin(clamp168(dir[2]/n,-1,1))/Math.PI+0.5];}
/* DEM rows run north->south; texture data is flipped so v=1 is
 * north, matching the night map. Ocean fraction is measured. */
function maskFromDem168(d){
 if(!d||!Number.isInteger(d.width)||!Number.isInteger(d.height)||
  d.width<2||d.height<2||!d.heights||d.heights.length<d.width*d.height)
  return null;
 const w=d.width,h=d.height,data=new Uint8Array(w*h*4);let ocean=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const sea=!(d.heights[j*w+i]>0);if(sea)ocean++;
  const k=((h-1-j)*w+i)*4;data[k]=sea?255:0;data[k+3]=255;}
 return {data,width:w,height:h,oceanFraction:ocean/(w*h),
  source:'Terrarium DEM sea-level mask (no bathymetry)'};}
let photoUniforms168=null;
function makePhotoUniforms168(T){
 const blank=T.DataTexture?new T.DataTexture(
  new Uint8Array([0,0,0,255]),1,1):null;
 if(blank)blank.needsUpdate=true; /* placeholder, gated by uNightOn/uMaskOn */
 const sun=new T.Vector3(-0.45,0.7,0.5);
 if(sun.normalize)sun.normalize();
 const moon=new T.Vector3(0,-1,0); /*root303 below horizon default*/
 return {uSunW168:{value:sun},
  uMoonW303:{value:moon},uMoonIllum303:{value:0}, /*root303 real Moon dir+phase, app ephemeris*/
  uCentre168:{value:new T.Vector3()},
  uGeo168:{value:T.Matrix3?new T.Matrix3().set(
   east[0],up[0],south[0],east[1],up[1],south[1],
   east[2],up[2],south[2]):{set(){return this;}}},
  uNight168:{value:blank},uMask168:{value:blank},
  uNightOn168:{value:0},uMaskOn168:{value:0},
  uGlint168:{value:1},uNightStr168:{value:1},
  uCloud168:{value:1},
  uCloudTex170:{value:blank},uCloudOn170:{value:0},
  uCloudAng170:{value:0},uShadow170:{value:1},
  uCloudOp172:{value:0.9},uOrbitSky197:{value:0},uCloudRamp202:{value:T.Vector2?new T.Vector2(.16,.46):{x:.16,y:.46}},
  /* root287 analytic wave phase offsets (CPU float64, wrapped
   * mod 2pi; see wavePhaseOffsets287). */
  uWaveOff287:{value:T.Vector4?new T.Vector4():{x:0,y:0,z:0,w:0}},
  uWaveOff5_287:{value:0}};}
/*202batchB cloud coverage ramp per atlas encoding*/ /*170+172+197earth*/
const PHOTO_FRAG168=[
 '{ float mu168=dot(normal,normalize(vSunV168));',
 ' float tw168=1.-smoothstep(.04,.4,mu168);',
 ' if(tw168>0.){ float am168=min(1./max(mu168,.04),25.)-1.;',
 '  vec3 tint168=mix(vec3(1.),exp(-vec3(.077,.161,.294)*am168),tw168);',
 '  reflectedLight.directDiffuse*=tint168;',
 '  reflectedLight.directSpecular*=tint168; }',
 ' if(uKind168>.5){ float cov198=clamp(diffuseColor.a/max(uCloudOp172,.01),0.,1.); float rel245=0.; float edge245=cov198;', /*245 cloud edge/thickness: relief+edge from SAME real map, no new texture*/
 '  if(uCloudOn170>.5){ vec3 gd198=normalize(uGeo168*normalize(vW168-uCentre168));', /*198earth thicker NASA cumulus: unsharp from the SAME real cloud map (cluster-scale puffs/shadow gaps), no new texture, no census*/
 '   vec2 guv198=vec2(fract(atan(gd198.y,gd198.x)/6.2831853+.5-uCloudAng170/6.2831853),asin(clamp(gd198.z,-1.,1.))/3.14159265+.5);',
 '   vec2 tx198=vec2(.0035,.007);',
 '   float avg198=.25*(texture2D(uCloudTex170,guv198+vec2(tx198.x,0.)).g+texture2D(uCloudTex170,guv198-vec2(tx198.x,0.)).g+texture2D(uCloudTex170,guv198+vec2(0.,tx198.y)).g+texture2D(uCloudTex170,guv198-vec2(0.,tx198.y)).g);',
 '   cov198=clamp(cov198+0.45*(1.-smoothstep(.004,.02,length(fwidth(guv198))))*(cov198-avg198),0.,1.) /*root286 unsharp halved: 0.9 against a +-14-texel average pushed edge texels to the ramp extremes, hard polygonal blob edges in orbit pixels; 210batchB defined edges kept at half strength; laneA241 fades out when cloud texels are subpixel (orbit checker aliasing)*/;',
 '   vec2 fx245=vec2(.00049,.00098); float fine245=.25*(texture2D(uCloudTex170,guv198+vec2(fx245.x,0.)).g+texture2D(uCloudTex170,guv198-vec2(fx245.x,0.)).g+texture2D(uCloudTex170,guv198+vec2(0.,fx245.y)).g+texture2D(uCloudTex170,guv198-vec2(0.,fx245.y)).g);', /*245 fine taps ~2 texels at 4K: local puff relief + edge spread, same map*/
 '   rel245=clamp(cov198-fine245,-.25,.25); edge245=mix(cov198,fine245,.35); }',
 '  diffuseColor.a=.98*smoothstep(uCloudRamp202.x,uCloudRamp202.y,edge245); /*245 alpha on edge-blended coverage: transition spreads over neighbouring texels instead of hard polygonal clip; ramp/mean unchanged*/ /*202batchB hires matteason atlas median .886 vs 2K .212: fixed .16-.46 ramp made deck opaque white over coast (owner pale flat Earth); ramp follows atlas encoding*/ /*202batchB narrower ramp: defined cloud edges, less translucent smear*/', /*198earth opaque cumulus cores, clear gaps (was translucent smear: cloudPct 1.8 vs ISS 8.3)*/
 '  float muOut242=dot(normalize(vW168-uCentre168),normalize(uSunW168));', /*fix242 laneG: three flips BackSide normals toward the viewer, so dot(normal,geometryViewDir) is always positive and mu168 (inward normal) reads night in daylight -> pitch-black horizon band (g8/g9 unchanged by scaling). Geometric outward normal from Earth centre is the true day/night term*/
 '  float ndvOut242=dot(normalize(vW168-uCentre168),normalize(cameraPosition-vW168));', /*fix242 laneH h5 debug-encode: band fragments read gl_FrontFacing=1, day=1, graze~1 (RGB 227,227,224) with material side=BackSide: three flips gl.frontFace for BackSide materials, so gl_FrontFacing is true for the rendered underside and laneG/H underFace never fired. Geometric test instead: camera inside the shell sees the underside where outward normal points away from camera (ndvOut<0); orbit tops ndvOut>0*/
 '  float underFace242=smoothstep(.02,-.02,ndvOut242);',
 '  float under197=mix(1.,.55,underFace242)*mix(.06,1.,smoothstep(-.05,.25,muOut242));', /*197earth underside grey; night deck dark, not hemi-lit white; fix242 underside .55 daylight bounce*/
 '  float thick245=mix(.84,1.05,smoothstep(uCloudRamp202.x,uCloudRamp202.y,cov198));', /*245 thickness shading: thin edges grey-translucent, thick cores bright; was uniform white above ramp (flat blob in orbit pixels)*/
 '  float relief245=clamp(1.+2.6*rel245,.76,1.14);', /*245 puff relief from real coverage gradient at 2-texel scale*/
 '  float boost198=mix(1.,(1.+.12*smoothstep(uCloudRamp202.x,uCloudRamp202.y,cov198))*mix(.92,1.02,smoothstep(uCloudRamp202.x,uCloudRamp202.y,cov198))*relief245,smoothstep(-.05,.25,muOut242)*(1.-underFace242));', /*root289 thickness term was smoothstep(.4,.75,cov198), 2K-encoding thresholds: on the hires deck (G median .886) 64% of texels saturate it and 99.9% in the root287 Angola frame box, so thickness shading was a constant 1.12 over the whole visible deck (flat white cores) -- the 202batchB encoding mismatch missed in this term. Ramp-normalised thickness (same normalised coverage as alpha/shadow) restores gradation on both encodings; ceiling unchanged 1.12*1.02*relief245 (root286 de-clip kept), alpha/mean coverage untouched*/
 '  reflectedLight.directDiffuse*=under197*boost198;',
 '  reflectedLight.indirectDiffuse*=under197*boost198;',
 /*fix242 laneH: laneG bounce+alpha .22 still read as a grey-brown lens
  * across the sky in g12 pad dragon/orbit pixels (parent verdict).
  * Scaling the lit result cannot fix it: the underside gets no direct
  * sun (flipped normal) and only the dark brown hemisphere ground
  * colour, so any residual alpha is a dark band against bright sky.
  * Real daylight cloud underside is sky/ground-bounce lit pale
  * white-grey, and at grazing view from the surface it aerial-
  * perspective fades into the horizon sky (near-invisible), while
  * overhead coverage still reads. So for the underside only:
  * replace the lighting outright with a pale sky-lit colour (warm
  * at low sun, dark at night, both from the true outward mu), and
  * fade alpha by grazing angle: -dot(outward,viewDir) is 1 overhead
  * and ->0 at the horizon. Tops (FrontSide) are untouched. */
 '  float day242=smoothstep(-.45,-.02,muOut242);', /*laneH h1: fragment mu 200 km toward the anti-sun horizon is already negative at a bright-sky sunrise; sky-lit underside must not read night there, only deep night (mu<<0) is dark*/
 '  float graze242=1.-clamp(-ndvOut242,0.,1.);', /*laneH: horizon grazing from the same geometric ndvOut (h1 mixed view-space geometryViewDir with world outward normal) */
 '  vec3 underCol242=mix(vec3(.003,.004,.007)+vec3(.020,.026,.040)*uMoonIllum303*max(dot(normalize(vW168-uCentre168),normalize(uMoonW303)),0.),mix(vec3(.44,.36,.30),vec3(.52,.58,.66),smoothstep(-.05,.35,muOut242)),day242);', /*root303 night cloud underside: faint airglow + moonlight only if Moon up, no blanket floor*/
 '  reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,underCol242,underFace242);',
 '  reflectedLight.indirectDiffuse*=1.-underFace242;',
 '  reflectedLight.directSpecular*=1.-underFace242;',
 '  reflectedLight.indirectSpecular*=1.-underFace242;',
 '  diffuseColor.a*=mix(1.,mix(.50,.02,smoothstep(.20,.70,graze242)),underFace242);',
 '  if(uCloudOn170>.5&&mu168>0.&&underFace242<.5){', /*fix242 laneH self-shadow is a tops term; on the underside it re-darkened the pale sky-lit colour into patches*/
 '   vec3 gd172=normalize(uGeo168*normalize(vW168-uCentre168));',
 '   vec3 gs172=normalize(uGeo168*uSunW168);',
 '   float gm172=dot(gd172,gs172);',
 '   if(gm172>0.){ float t172=-gm172+sqrt(gm172*gm172+.00078416);',
 '    vec3 q172=normalize(gd172+t172*gs172);',
 '    vec2 cuv172=vec2(fract(atan(q172.y,q172.x)/6.2831853+.5-',
 '     uCloudAng170/6.2831853),',
 '     asin(clamp(q172.z,-1.,1.))/3.14159265+.5);',
 '    float up172=texture2D(uCloudTex170,cuv172).g;',
 '    float own172=cov198;', /*198earth own coverage before alpha remap*/
 '    float ex172=clamp(clamp(up172,0.,1.)-own172,0.,1.);',
 '    float sh172=1.-.80*pow(ex172,1.15)*',
 '     smoothstep(0.,.05,mu168)*uShadow170;',
 '    reflectedLight.directDiffuse*=sh172;',
 '    reflectedLight.directSpecular*=sh172; } }',
 '  float cp168=dot(normalize(vSunV168),-geometryViewDir);',
 '  float hg168=.2775/pow(1.7225-1.7*cp168,1.5);',
 '  float edge168=diffuseColor.a*(1.-diffuseColor.a)*4.;',
 '  reflectedLight.directDiffuse+=min(vec3(1.,.92,.82)*hg168*.06*',
 '   edge168*max(mu168,0.)*uCloud168,vec3(1.2));',
 ' } else {', /*197 skylight unconditional on surface*/
 '  vec3 gd168=normalize(uGeo168*normalize(vW168-uCentre168));',
 '  vec2 guv168=vec2(atan(gd168.y,gd168.x)/6.2831853+.5,',
 '   asin(clamp(gd168.z,-1.,1.))/3.14159265+.5);',
 '  float sh170=1.;',
 '  if(uCloudOn170>.5&&mu168>0.){',
 '   vec3 gs170=normalize(uGeo168*uSunW168);',
 '   float gm170=dot(gd168,gs170);',
 '   if(gm170>0.){ float t170=-gm170+sqrt(gm170*gm170+.0020415);',
 '    vec3 q170=normalize(gd168+t170*gs170);',
 '    vec2 cuv170=vec2(fract(atan(q170.y,q170.x)/6.2831853+.5-',
 '     uCloudAng170/6.2831853),',
 '     asin(clamp(q170.z,-1.,1.))/3.14159265+.5);',
 '    float cov170=texture2D(uCloudTex170,cuv170).g;',
 '    sh170=1.-.88*pow(smoothstep(uCloudRamp202.x,uCloudRamp202.y,clamp(cov170,0.,1.)),1.15) /*202batchB shadow ramp matches deck*/*', /*198earth shadow patches match thicker opaque deck*/
 '     smoothstep(0.,.05,mu168)*uShadow170;',
 '    reflectedLight.directDiffuse*=sh170;',
 '    reflectedLight.directSpecular*=sh170; } }',
 '  float m168=uMaskOn168>.5?texture2D(uMask168,guv168).r:0.;',
 /* root287 analytic wind-wave normal (see oceanWave287): phase
  * from tangent-projection of the geo direction, world-stable,
  * no hash/checker cells; gate zero at 8 km camera altitude /
  * 4 km fragment distance so orbit/entry/disc are untouched;
  * footprint fade averages subpixel components. Only the glint
  * half-vector and close285 Fresnel terms read the perturbed
  * normal; lighting normal and land (m168=0) are untouched. */
 '  float camAlt287=max(length(cameraPosition-uCentre168)-6371000.,0.);',
 '  float waveGate287=(1.-smoothstep(1500.,8000.,camAlt287))*',
 '   (1.-smoothstep(400.,4000.,length(cameraPosition-vW168)));',
 '  vec3 upW287=normalize(vW168-uCentre168);',
 '  vec3 viewW287=normalize(cameraPosition-vW168);',
 '  float waveNdv287=dot(upW287,viewW287);',
 '  float waveNdh287=waveNdv287;float reflElev287=waveNdv287;',
 /* Camera-relative tangent offset q287 (precise: small when
  * the gate is open) + CPU float64 phase offsets; absolute
  * phase/time never enter fp32 (root287a epoch-time trap).
  * fwidth outside the gate branch: derivatives in non-uniform
  * control flow are undefined on some mobile GPUs. */
 '  vec3 eastG287=normalize(vec3(-gd168.y,gd168.x,0.)+vec3(1e-6,0.,0.));',
 '  vec3 northG287=cross(gd168,eastG287);',
 '  vec3 eastW287=vec3(dot(uGeo168[0],eastG287),dot(uGeo168[1],eastG287),dot(uGeo168[2],eastG287));',
 '  vec3 southW287=-vec3(dot(uGeo168[0],northG287),dot(uGeo168[1],northG287),dot(uGeo168[2],northG287));',
 '  vec2 q287=vec2(dot(vW168-cameraPosition,eastW287),dot(vW168-cameraPosition,southW287));',
 '  float fp287=length(fwidth(q287));',
 '  if(waveGate287>0.001){',
 '   vec2 grad287=vec2(0.);',
 '   grad287+=.146608*vec2(.939373,-.342898)*cos(.174533*dot(vec2(.939373,-.342898),q287)+uWaveOff287.x)*exp(-pow(.174533*fp287*.5,2.));',
 '   grad287+=.138891*vec2(.995004,-.099833)*cos(.330694*dot(vec2(.995004,-.099833),q287)+uWaveOff287.y)*exp(-pow(.330694*fp287*.5,2.));',
 '   grad287+=.134041*vec2(.975897,.218230)*cos(.598399*dot(vec2(.975897,.218230),q287)+uWaveOff287.z)*exp(-pow(.598399*fp287*.5,2.));',
 '   grad287+=.113747*vec2(.852525,.522687)*cos(1.083308*dot(vec2(.852525,.522687),q287)+uWaveOff287.w)*exp(-pow(1.083308*fp287*.5,2.));',
 '   grad287+=.090552*vec2(.731689,-.681639)*cos(1.847996*dot(vec2(.731689,-.681639),q287)+uWaveOff5_287)*exp(-pow(1.847996*fp287*.5,2.));',
 '   vec3 waveN287=normalize(upW287-(eastW287*grad287.x+southW287*grad287.y)*waveGate287);',
 '   waveNdv287=dot(waveN287,viewW287);',
 '   waveNdh287=dot(waveN287,normalize(normalize(uSunW168)+viewW287));',
 '   reflElev287=dot(reflect(-viewW287,waveN287),upW287); }',
 '  if(uMaskOn168>.5&&mu168>0.){',
 '   vec3 hv168=normalize(normalize(vSunV168)+geometryViewDir);',
 '   float ndh168=max(mix(dot(normal,hv168),waveNdh287,waveGate287*m168),0.);', /*root287 glint sparkle from analytic wave facets, close ocean only*/
 '   float ndv168=max(dot(normal,geometryViewDir),.001);',
 '   float den168=ndh168*ndh168*(-.9804)+1.;',
 '   float D168=.0196/(3.14159265*den168*den168);',
 '   float den198=ndh168*ndh168*(-.86)+1.;', /*198earth broad wind-glitter lobe alpha .14*/
 '   float D198=.14/(3.14159265*den198*den198);',
 /* root242: ocean glint is a continuous two-lobe BRDF only.
  * The former 1.5 km hash-cell modulation was procedural pattern,
  * not measured waves; at orbital/entry range its cells projected
  * as the checker/diamond ocean. No hash, no fade patch: the broad
  * lobe keeps the former mean energy (mix factor 0.9833). */
 '   float F168=.02+.98*pow(1.-max(dot(geometryViewDir,hv168),0.),5.);',
 '   reflectedLight.directSpecular+=vec3(1.,.97,.92)*min(m168*sh170*',
 '    uGlint168*smoothstep(0.,.08,mu168)*6.*(D168*.85+D198*2.6*.9833)*F168*mu168/(4.*ndv168),3.); }', /*198earth sunglint: sun-facing ocean glitters, away stays deep blue*/
 '  float ndvH168=max(dot(normal,geometryViewDir),0.);',
 '  float skyMu197=pow(clamp(mu168*2.2,0.,1.),.7);', /*197earth low-sun disc still day-bright (ISS), terminator still falls to night*/
 '  reflectedLight.indirectDiffuse+=(diffuseColor.rgb*vec3(.05,.08,.13)*max(mu168,0.)',
 '   +vec3(.006,.045,.15)*(.10+.90*m168)*uOrbitSky197*skyMu197)*mix(1.,sh170,.55)', /*202batchB pale-flat-blue wash cut: 197 term added +0.42 blue over ocean/+0.105 over land regardless of albedo, coast contrast drowned; ISS ocean is deep blue, land reads*/

 '   +vec3(.012,.028,.06)*pow(1.-ndvH168,3.)*max(mu168,0.)*uOrbitSky197;', /*197earth Rayleigh path radiance over disc (bright ISS ocean, land haze, cloud shadows still read) + thin pale limb, no census*/
 '  float nf168=1.-smoothstep(-.12,.08,mu168);',
 /* root303 per-fragment Moon altitude from true Moon direction:
  * moonAmt303=phase x sinAlt (0 exactly below horizon/new Moon),
  * moon303 additionally night-gated so daylight is untouched. */
 '  float moonMu303=dot(upW287,normalize(uMoonW303));',
 '  float moonAmt303=uMoonIllum303*max(moonMu303,0.);',
 '  float moon303=moonAmt303*nf168;',
 '  reflectedLight.indirectDiffuse+=vec3(.006,.020,.014)*pow(1.-ndvH168,3.)*nf168*uOrbitSky197', /*197earth night airglow limb; laneA241 slightly stronger so night limb reads*/
 '   +vec3(.0012,.0020,.0032)*nf168*uOrbitSky197', /*root303 very faint airglow/starlight only (was root302 blanket .004/.008/.016 moonlight floor)*/
 '   +(diffuseColor.rgb*vec3(.055,.065,.085)+vec3(.001,.0015,.0025))*moon303;', /*root303 diffuse moonlight on night surface, phase x sinAlt, zero Moon-down*/
 /* root299+300: derivatives outside the night branch (derivatives
  * in non-uniform control flow are undefined on some mobile GPUs,
  * root287 precedent). nTexPx299 = LONG-AXIS screen px per 2k
  * night texel = 1/s_min(J), J = Jacobian of texel coords wrt
  * screen px; fade mirrors nightFade299. root300 pixel proof:
  * root299 used 1/length(fwidth(...)), which the grazing-
  * foreshortened axis dominates -- at 82 km night ascent a texel
  * is ~100 px wide but only ~10 px tall in frame, so that form
  * read ~10 px/texel, fade ~1, and the tan/black diamonds stayed
  * at full strength (tan 42% of lower frame, same as pre-fix).
  * s_min is the derivative along the texel's long screen axis,
  * so grazing and nadir views fade by the same magnification.
  * Antimeridian guv wrap: s_min stays the true long-axis
  * derivative, so the seam column fades instead of smearing. */
 '  vec2 nJx300=dFdx(guv168*vec2(2048.,1024.));',
 '  vec2 nJy300=dFdy(guv168*vec2(2048.,1024.));',
 '  float nTr300=dot(nJx300,nJx300)+dot(nJy300,nJy300);',
 '  float nDet300=nJx300.x*nJy300.y-nJx300.y*nJy300.x;',
 '  float nSmin300=sqrt(max(.5*(nTr300-sqrt(max(nTr300*nTr300-4.*nDet300*nDet300,0.))),1e-12));',
 '  float nTexPx299=1./max(nSmin300,1e-6);',
 /* root300b: before2 pixels -- 8..48px/0.12 curve left tan
  * checker 9-29% at 72-151 km (mid-frame texel only 15-35px).
  * Fade 6..20px to 0.06 floor, effective magnification scaled
  * by clamp(300km/camAlt,1,8): below 300 km the viewer is
  * inside the 19.6 km texel's data scale. camAlt287 is the
  * surface-branch camera altitude above. Mirror nightFade299. */
 '  float nAlt300=clamp(300000./max(camAlt287,1000.),1.,8.);',
 '  float nFade299=1.-.94*smoothstep(6.,20.,nTexPx299*nAlt300);',
 '  if(uNightOn168>.5&&nf168>0.)reflectedLight.indirectDiffuse+=',
 '    texture2D(uNight168,guv168).rgb*vec3(1.8,1.3,.76)*nf168*uNightStr168*nFade299;', /*197earth city lights read at entry/chute night; root299 footprint fade kills 72-97 km checker diamonds*/
 /* root285 close-range ocean sky reflection: satellite ocean
  * albedo is near-black because orbit imagery already contains
  * its sky reflection; at splashdown range (metres) diffuse-only
  * shading of that albedo read uniform (0,0,18) in full daylight
  * while photo tiles 2.7 km below read daylight through aerial
  * haze. Real water reflects the sky by Fresnel (F0=0.02,
  * Schlick): steep view deep blue, grazing view bright sky.
  * Ocean mask + true sun mu + close-altitude gate only; orbit
  * disc keeps orbitSky197, no double count. */
 '  float camAlt285=max(length(cameraPosition-uCentre168)-6371000.,0.);',
 '  float close285=1.-smoothstep(8000.,25000.,camAlt285);',
 '  if(m168>0.&&close285>0.){float ndv285=mix(ndvH168,clamp(waveNdv287,0.,1.),waveGate287);', /*root287 Fresnel reads analytic wave normal, gate-blended to flat*/
 '   float F285=.02+.98*pow(1.-ndv285,5.);',
 '   float day285=smoothstep(-.05,.35,mu168);',
 /* root287 reflected-sky elevation: wave facets reflect bright
  * horizon sky or deep zenith by their true reflection ray;
  * blended by waveGate287 so 8-25 km keeps the root285 flat
  * sky exactly. Analytic sky gradient, not measured data. */
 '   vec3 skyNight303=vec3(.004,.006,.010)+vec3(.030,.042,.065)*moonAmt303;', /*root303 night sky: faint airglow + moonlit sky only if Moon up (was root302 blanket .018/.028/.045)*/
 '   vec3 skyFlat285=mix(skyNight303,vec3(.05,.13,.42),day285);',
 '   vec3 skyWave287=mix(skyNight303,mix(vec3(.13,.21,.37),vec3(.05,.13,.42),pow(clamp(reflElev287,0.,1.),.55)),day285);',
 '   vec3 sky285=mix(skyFlat285,skyWave287,waveGate287);',
 '   reflectedLight.indirectSpecular+=m168*close285*F285*sky285*sh170;',
 /* root303 moon glitter: specular half-vector geometry puts the
  * path toward the Moon azimuth only; broad wind lobe (alpha .14,
  * sun D198 form), scaled by moon303 so Moon-down/new/crescent
  * fade exactly with phase x sinAlt. Night-gated, daylight same. */
 '   if(moon303>0.){vec3 hvM303=normalize(normalize(uMoonW303)+viewW287);',
 '    float ndhM303=max(dot(upW287,hvM303),0.);',
 '    float denM303=ndhM303*ndhM303*(-.86)+1.;',
 '    float DM303=.14/(3.14159265*denM303*denM303);',
 '    float FM303=.02+.98*pow(1.-max(dot(viewW287,hvM303),0.),5.);',
 '    reflectedLight.indirectSpecular+=vec3(.85,.90,1.)*min(m168*close285*moon303*1.4*DM303*FM303*max(moonMu303,0.)/(4.*max(ndv285,.05)),.6);} }',
 /* root257 aerial perspective (see aerialPerspective257):
  * ground-ray transmittance + horizon path radiance, surface
  * only. Camera/fragment altitude from the same Earth centre
  * uniform; orbit density factor ~0 leaves the disc untouched,
  * pad terrain under ~2 km is within a few percent. Haze is
  * linear horizon-sky radiance, day/night from the true sun
  * mu, forward-scatter brightened toward the sun azimuth. */
 '  float camAlt257=max(length(cameraPosition-uCentre168)-6371000.,0.);',
 '  float fragAlt257=max(length(vW168-uCentre168)-6371000.,0.);',
 '  float mean257=abs(camAlt257-fragAlt257)<1.?exp(-camAlt257/8000.)',
 '   :8000./(camAlt257-fragAlt257)*(exp(-fragAlt257/8000.)-exp(-camAlt257/8000.));',
 '  float trans257=exp(-2e-5*length(cameraPosition-vW168)*max(mean257,0.)',
 '   *(1.-smoothstep(25000.,60000.,camAlt257)));', /*257 fade out above atmosphere: orbitSky197 owns disc skylight, no double count*/
 '  float day257=smoothstep(-.05,.35,mu168);',
 '  float fwd257=pow(max(dot(normalize(vW168-cameraPosition),normalize(uSunW168)),0.),4.);',
 '  float fwdMoon303=pow(max(dot(normalize(vW168-cameraPosition),normalize(uMoonW303)),0.),4.);',
 '  vec3 haze257=mix(vec3(.003,.004,.007)+vec3(.020,.028,.045)*moonAmt303*(.35+.65*fwdMoon303),vec3(.36,.47,.60)*(1.+.35*fwd257),day257); /*root303 night horizon: faint airglow + moonlight toward Moon azimuth only (was root302 blanket .016/.024/.038)*/',
 '  reflectedLight.directDiffuse*=trans257;',
 '  reflectedLight.directSpecular*=trans257;',
 '  reflectedLight.indirectSpecular*=trans257;',
 '  reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*trans257+haze257*(1.-trans257);',
 ' } }'].join('\n');
function patchEarthMaterial(mat,kind,uniforms){
 const u=uniforms||photoUniforms168;
 if(!mat||!u||mat.userData?.earthPhoto168!=null)return mat;
 (mat.userData??={}).earthPhoto168=kind?1:0;
 const mine={...u,uKind168:{value:kind?1:0}};
 mat.customProgramCacheKey=()=>'earth-photo-root289+303'; /*root303 moonlight uniforms/terms*/ /*289 ramp-normalised cloud thickness; 287 analytic close-ocean wave normal; 286 gamma-space coast contrast + cloud de-clip; 285 close ocean Fresnel*/ /*170+172+197+198+245+257 aerial; laneA241 ocean checker gates*/
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,mine);
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\n'+
    'uniform vec3 uSunW168;varying vec3 vW168;varying vec3 vSunV168;')
   .replace('#include <project_vertex>','#include <project_vertex>\n'+
    'vW168=(modelMatrix*vec4(transformed,1.)).xyz;\n'+
    'vSunV168=normalize((viewMatrix*vec4(uSunW168,0.)).xyz);');
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\n'+
    'uniform vec3 uCentre168;uniform mat3 uGeo168;uniform vec3 uMoonW303;uniform float uMoonIllum303;\n'+ /*root303*/
    'uniform sampler2D uNight168;uniform sampler2D uMask168;\n'+
    'uniform sampler2D uCloudTex170;uniform vec3 uSunW168;\n'+
    'uniform vec4 uWaveOff287;uniform float uWaveOff5_287;\n'+
    'uniform float uNightOn168,uMaskOn168,uGlint168,uNightStr168,'+
    'uCloud168,uKind168,uCloudOn170,uCloudAng170,uShadow170,'+
    'uCloudOp172,uOrbitSky197;uniform vec2 uCloudRamp202;\n'+
    'varying vec3 vW168;varying vec3 vSunV168;')
   .replace('#include <map_fragment>','#include <map_fragment>\n'+
    /*202batchB coast contrast on the real atlas albedo BEFORE
     * lighting (diffuseColor edits after lights_fragment_end are
     * dead); altitude-gated so pad terrain is untouched, surface
     * kind only, night albedo contrast is inert under no light. */
    /* laneA241 checker ocean: the 1.28 saturation + 1.18 contrast
     * boost amplified per-texel atlas variation over open ocean
     * into a regular diamond pattern at orbit/entry distance
     * (day240 254/129 km, atlas texels tens of px). Gate the boost
     * by the real DEM ocean mask: land/coast keep contrast, ocean
     * keeps its smooth authored albedo. Mask UV needs geo dir,
     * recomputed here from vW168 (same frame as PHOTO_FRAG168). */
    /* root286: diffuseColor is LINEAR here (sRGB texture decoded
     * by the sampler), but the 202 constants (pivot .42, slope
     * 1.18) are display-referred. Applied in linear they crushed
     * every land texel below linear .064 to black -- measured on
     * the real 4K atlas, 54.9% of tropical-Africa pixels fully
     * crushed, median albedo 0 (orbit pixels: blurry dark-green
     * land, coast detail destroyed, ocean gated out so it stayed
     * bright blue). Apply the same authored transform in gamma
     * space where its constants mean what they were tuned to
     * mean, then return to linear for lighting. */
    'if(uKind168<.5&&uOrbitSky197>0.){vec3 gam286=pow(max(diffuseColor.rgb,vec3(0.)),vec3(.4545));'+
    'float lum202=dot(gam286,vec3(.299,.587,.114));'+
    'vec3 sat202=clamp(mix(vec3(lum202),gam286,1.28),0.,1.);'+
    'float oc241=0.;if(uMaskOn168>.5){vec3 gd241=normalize(uGeo168*normalize(vW168-uCentre168));'+
    'vec2 guv241=vec2(atan(gd241.y,gd241.x)/6.2831853+.5,asin(clamp(gd241.z,-1.,1.))/3.14159265+.5);'+
    'oc241=texture2D(uMask168,guv241).r;}'+
    'diffuseColor.rgb=mix(diffuseColor.rgb,pow(clamp((sat202-.42)*1.18+.42,0.,1.),vec3(2.2)),uOrbitSky197*(1.-oc241) /*fix242 laneH checker: no contrast/saturation boost at all over open ocean, land/coast keep it; root286 back to linear*/);}')
   .replace('#include <lights_fragment_end>',
    '#include <lights_fragment_end>\n'+PHOTO_FRAG168);};
 return mat;}
/* deep-local-176 first-frame contract: state is COMPLETE before
 * publication. Owner 175 first frame ran while attach awaited
 * DEM/atlas/clouds: group/origin existed, tangentAltitude/pose/
 * applyLod did not, frame threw. Every field/method frame,
 * recorder, exit, camera or status callers can touch exists and
 * is safe from publication; attachInner fills layers in and
 * replaces pose/applyLod/updateAltitude/setSun/residency with
 * full versions of the same contract. No caller optional-chain
 * patch, no second Earth/scene, no quality cut: layers simply
 * appear in the one group as their real data arrives. */
function makeState176(T,L,group,scene){
 const origin=L.padPos.clone();
 origin.y=group.userData.groundMesh?origin.y-1.7:origin.y;
 const earthGroup=new T.Group();
 earthGroup.name='Earth (one group: tiles/globe/clouds/atmosphere)';
 earthGroup.position.set(origin.x,origin.y-R,origin.z);
 (scene||group).add(earthGroup);
 const photoU=makePhotoUniforms168(T);photoUniforms168=photoU;
 photoU.uCentre168.value.copy(earthGroup.position);
 const geoLocal=T.Matrix3?new T.Matrix3().set(
  east[0],up[0],south[0],east[1],up[1],south[1],
  east[2],up[2],south[2]):null;
 const m4=T.Matrix4?new T.Matrix4():null,
  m3=T.Matrix3?new T.Matrix3():null;
 const state={ready:false,group:earthGroup,origin,
  lodNear:true,altKm:0,tilesHeld:false,tiles:null,globe:null,
  clouds:null,surface:null,globeFar:null,atmosphere:null,
  atlas:null,relief:false,cloudShared:false,_photoU:photoU,
  photo:{uniforms:photoU,nightOn:false,nightPending:false,
   nightAttemptedAt:0,maskOn:false,shadowOn:false,
   oceanFraction:null,strengths:photoState168(0)}};
 const shed=()=>state.tiles?.setDrawnInDestination?.(
  state.lodNear&&state.tilesHeld);
 /* root287 wave phase anchor: camera subpoint tangent
  * projection pCam=[R*x/r,R*z/r] in pad east/south frame (x,z
  * camera offset from pad origin, r centre distance), float64;
  * offsets recomputed when camera or clock moves. */
 const waveAnchor287=()=>{
  if(!state._wavePCam287||!Number.isFinite(state._waveSimMs287))return;
  const off=wavePhaseOffsets287(state._wavePCam287,
   state._waveSimMs287/1000),v=photoU.uWaveOff287.value;
  if(v.set)v.set(off[0],off[1],off[2],off[3]);
  else{v.x=off[0];v.y=off[1];v.z=off[2];v.w=off[3];}
  photoU.uWaveOff5_287.value=off[4];};
 state._waveAnchor287=waveAnchor287; /*attach-scope updateAltitude reaches it via state*/
 state.tangentAltitude=(camera)=>{
  const c=camera?.position;if(!c)return NaN;
  const x=c.x-origin.x,y=c.y-origin.y,z=c.z-origin.z;
  const r=Math.hypot(x,y+R,z);
  if(r>0&&Number.isFinite(r)){state._wavePCam287=[R*x/r,R*z/r];
   waveAnchor287();}
  /*105 NaN/Infinity propagate, never hidden as 0*/
  return Math.max(0,r-R);};
 state.depthNear=depthNear;
 state.pose=(centreM,quaternion,rootOffsetM,altitudeM)=>{
  const o=rootOffsetM||{};
  const ox=o.x??o[0]??0,oy=o.y??o[1]??0,oz=o.z??o[2]??0;
  /*197a group local position is the centre itself; the parent
   * worldRoot applies rootOffset (-observer) once in world
   * space. Adding it here double-counted (Earth at
   * centre-2*observer, entry/chute black). uCentre168 is a
   * world-space uniform (vW168 is modelMatrix world), so it
   * alone takes centre+rootOffset. */
  earthGroup.position.set(centreM[0],centreM[1],centreM[2]);
  if(quaternion)earthGroup.quaternion.copy(quaternion);
  else earthGroup.quaternion.identity();
  photoU.uCentre168.value.set(centreM[0]+ox,centreM[1]+oy,
   centreM[2]+oz);
  if(m4&&m3&&geoLocal){
   m4.makeRotationFromQuaternion(earthGroup.quaternion);
   m3.setFromMatrix4(m4).transpose();
   photoU.uGeo168.value.copy(geoLocal).multiply(m3);}
  earthGroup.scale.setScalar(1);earthGroup.visible=true;
  state.atmosphere?.setGroundOccluded?.(!(altitudeM>120000));
  shed();return earthGroup;};
 state.applyLod=(altKm)=>{
  if(Number.isFinite(altKm)){
   state.altKm=altKm;
   state.lodNear=lodNearAltitude(altKm,state.lodNear);}
  if(state.surface)state.surface.visible=state.lodNear;
  if(state.globeFar)state.globeFar.visible=!state.lodNear;
  if(state.clouds)
   state.clouds.visible=!!state.clouds.material?.alphaMap;
  if(state.atmosphere?.mesh)state.atmosphere.mesh.visible=true;
  shed();return state.lodNear;};
 state.updateAltitude=(h,simMs)=>{
  if(!Number.isFinite(h))return h;
  state.applyLod(h/1000);
  const ps=photoState168(h);state.photo.strengths=ps;
  photoU.uGlint168.value=ps.glintStrength;
  photoU.uNightStr168.value=ps.nightStrength;
  photoU.uCloud168.value=ps.cloudStrength;
  photoU.uShadow170.value=ps.shadowStrength;
  photoU.uOrbitSky197.value=ps.orbitSky197; if(Number.isFinite(simMs)){state._waveSimMs287=simMs;state._waveAnchor287?.();} /*root287 wave clock, epoch simMs wrapped CPU-side*/ /*197earth*/
  return h;};
 /* root304: irradiance argument is now the LOCAL daylight01 at
  * the ship/site (app ephemeris), not a blanket 1. Stored with
  * the Sun direction (copied: callers pass reused temps) so
  * setMoon/updateAltitude can re-drive the shell solar factor
  * as Moon level / altitude change. Undefined irradiance keeps
  * the previous daylight (never NaN into the shell uniform). */
 state._day304=1;state._moonLevel304=0;state._sunDir304=null;
 const applySky304=()=>{
  if(state.atmosphere&&state._sunDir304)
   state.atmosphere.setSun(state._sunDir304,
    skySolar304(state._day304,state._moonLevel304,state.altKm));};
 state._applySky304=applySky304;
 state.setSun=(direction,irradiance)=>{
  if(direction){photoU.uSunW168.value.copy(direction);
   photoU.uSunW168.value.normalize?.();
   state._sunDir304={x:direction.x,y:direction.y,z:direction.z};}
  if(Number.isFinite(irradiance))
   state._day304=clamp168(irradiance,0,1);
  applySky304();};
 /* root303: true Moon direction (same world frame as setSun)
  * + phase illumination from app ephemeris. Illum 0 / Moon
  * below horizon => shader moonlight exactly 0. */
 state.setMoon=(direction,illum,level)=>{
  if(direction){photoU.uMoonW303.value.copy(direction);
   photoU.uMoonW303.value.normalize?.();}
  if(Number.isFinite(illum))
   photoU.uMoonIllum303.value=Math.max(0,Math.min(1,illum));
  if(Number.isFinite(level))
   state._moonLevel304=clamp168(level,0,1); /*root304 moonlit-sky term*/
  applySky304();};
 /* deep-local-177: one atmosphere drive for every frame route.
  * Eye is passed in mesh-world metres (surface root offset is
  * zero; destination callers keep their root-offset eye). Safe
  * before the shell attaches: no-op until the layer fills in. */
 state.updateAtmosphere=(camera,eyePositionM)=>{
  if(state.atmosphere?.update)
   state.atmosphere.update(camera,1000,eyePositionM||camera?.position);
  return state.atmosphere||null;};
 state.precompileObjects=()=>[state.globeFar,state.clouds,
  state.globe,state.atmosphere?.mesh].filter(Boolean);
 state.residency=()=>({tiled:!!state.tiles,
  globeFar:!!state.globeFar,lodNear:state.lodNear,
  altKm:state.altKm,
  tileResident:state.tiles?.stats?.resident??0,
  tileCap:state.tiles?.stats?.cap??null,
  reliefSampler:root.UniverseRealism?.sampleGlobalDem?'shared-global-dem':'local-fallback',
  atlas:state.atlas?(state.atlas.high?
   Math.round((state.atlas.width||8192)/1024)+'K':'2K'):null,
  atlasPending:!!state.atlas?.pending,
  atlasAdmission:state.atlas?.admission||null,
  atlasWidth:state.atlas?.texture?.image?.width||state.atlas?.width||null, /*root243-earth actual bound width*/
  cloudWidth:state.clouds?.material?.alphaMap?.image?.width||0,
  cloudAdmission:state.cloudAdmission243||null,
  promotion264:state.promotion264?{inFlight:state.promotion264.inFlight,reservedMiB:state.promotion264.reservedMiB,seq:[...state.promotion264.seq]}:null, /*root264 sequencer self-report*/
  atmosphere:state.atmosphere?.report?.()||null,
  photo:{nightOn:state.photo.nightOn,
   maskOn:state.photo.maskOn,shadowOn:state.photo.shadowOn,
   oceanFraction:state.photo.oceanFraction,
   projectedPx:Math.round(state.photo.strengths.projectedPx),
   glintStrength:state.photo.strengths.glintStrength,
   shadowStrength:state.photo.strengths.shadowStrength,
   selfShadow172:state.photo.shadowOn}});
 return state;
}
async function attach(T,L,group,scene){
 /* deep-local-82: key by group, not holder — QA altitude holder and
  * launch holder on the same Earth group double-mounted tiles. */
 group.userData??={};
 if(group.userData.continuous){L.continuous=group.userData.continuous;return L.continuous;}
 if(L.continuous)return L.continuous;
 const state=makeState176(T,L,group,scene);
 L.continuous=state;group.userData.continuous=state;
 try{return await attachInner(T,L,group,scene,state);}
 catch(e){ /* partial state must not block retry / leak atlas ref */
  try{state.tiles?.dispose?.();}catch(_){}
  try{state.group?.parent?.remove?.(state.group);}catch(_){}
  if(L.continuous===state)L.continuous=null;
  if(group.userData.continuous===state)delete group.userData.continuous;
  throw e;
 }
}
async function attachInner(T,L,group,scene,state){
 /* deep-local-176: origin/group/photo/methods were created
  * complete in makeState176 before publication; fill layers. */
 const origin=state.origin,earthGroup=state.group,
  photoU=state._photoU;
 /* Polish31: share the one earth-global fetch/parse/heights with the
    globe DEM shell and loadGlobalDem instead of a third copy. */
 let d=null;try{d=root.UniverseTerrain?.loadGlobal?await root.UniverseTerrain.loadGlobal('earth'):await (await fetchBounded89('assets/terrain/earth-global.json')).json();}catch{d=null;}
 const mask168=maskFromDem168(d);
 if(mask168&&T.DataTexture){const mt=new T.DataTexture(mask168.data,mask168.width,mask168.height);mt.wrapS=T.RepeatWrapping;mt.minFilter=T.LinearMipmapLinearFilter;mt.magFilter=T.LinearFilter;mt.generateMipmaps=true;mt.needsUpdate=true;photoU.uMask168.value=mt;photoU.uMaskOn168.value=1;state.photo.maskOn=true;state.photo.oceanFraction=mask168.oceanFraction;state.photo.maskTexture=mt;}
 const qa=typeof location!=='undefined'&&/launchqa|altitudeqa|cinematic=1/.test(location.search);
 /* Decode through the bounded texture queue: the initial atlas and
    cloud map are launch-scene essential; the altitude promotion is
    a hires job. Uploads already release under the frame budget. */
 /*192 KTX2-first for daymap/clouds; shared/queue keys stay the
  * JPG path. JPG fallback presets colorSpace + CPU release. */
 const loadAtlas=(path,prio,sharedKey)=>{const run=async()=>{const m=root.LunxAssets?.ktx2For192?.(path);if(m){try{const kt=await root.LunxAssets.loadKTX2Texture(m.ktx2);if(kt)return kt;}catch(e){}}const t=await new Promise((ok,bad)=>new T.TextureLoader().load(path,ok,undefined,bad));t.colorSpace=m?(m.srgb?T.SRGBColorSpace:T.NoColorSpace):T.SRGBColorSpace;root.LunxAssets?.releaseOrdinary192?.(t,path); /*196 hires JPG CPU release too*/return t;};return root.UniverseRuntime?root.UniverseRuntime.queueTexture(run,prio??root.UniverseRuntime.BASE_TEX_PRIORITY.essential,sharedKey?{key:sharedKey}:{disposeLate:t=>t.dispose?.()}):run();}; /* deep-local-87: key only on the registry-owned path; private QA/fallback loads dispose late, never join a shared job */
 /* Polish32: daymap/clouds acquired shared by URL (one GPU copy);
 * swaps release this consumer ref. QA keeps its private 8K atlas. */
 const shared=root.UniverseRuntime?.sharedTextures||null;
 const acquireShared=async(path,owner,prio)=>{
  if(!shared)return {tex:await loadAtlas(path,prio),shared:false};
  /* root243-earth: the registry returns the FIRST caller's load
   * promise; a catalogue-globe hires/approach job queued ahead of
   * this essential surface acquire stayed held all flight and the
   * essential priority never reached the texture queue (its
   * join-promotion was unreachable through the registry). On join,
   * re-request the same queue key at this priority: the queue
   * dedupes by key and promotes the queued job; the start closure
   * only ever runs if no queued job exists, and then it awaits the
   * shared promise itself — never a second decode. */
  const holder243={};
  const essential243=Number.isFinite(prio)&&prio<=(root.UniverseRuntime?.BASE_TEX_PRIORITY?.essential??0);
  try{holder243.promise=shared.acquire(path,owner,()=>loadAtlas(path,prio,'shared:'+(root.UniverseRuntime.sharedTextureKey?.(path)??path)),
   essential243?{onJoin:()=>{try{root.UniverseRuntime.queueTexture(()=>holder243.promise,prio,{key:'shared:'+(root.UniverseRuntime.sharedTextureKey?.(path)??path)}).catch(()=>{});}catch(_){}}}:undefined);
   return {tex:await holder243.promise,shared:true};}
  catch(e){return {tex:await loadAtlas(path,prio),shared:false};}
 };
 const releaseShared=(tex,owner,wasShared)=>{if(tex&&wasShared&&shared)shared.release(tex,owner);else if(tex)tex.dispose();};
 const daymap=qa?{tex:await loadAtlas('assets/tex/hires/earth.jpg'),shared:false}:await acquireShared('assets/tex/earth_daymap_2k.jpg','continuous-earth');
 const tex=daymap.tex;tex.colorSpace=T.SRGBColorSpace;if(!(tex.anisotropy>=16&&Number.isFinite(tex.anisotropy))){tex.anisotropy=16; /*197 grazing orbit texture, no census*/if(!tex.isCompressedTexture&&!tex.userData?.restore191)tex.needsUpdate=true;} /* deep-local-105: Infinity anisotropy stayed; a shared 16 is still never lowered; 192 bind-time anisotropy, no restore-triggering needsUpdate*/
 state.atlas={texture:tex,shared:daymap.shared,high:qa,width:qa?8192:2048,pending:false,attemptedAt:0};
 if(root.UniverseEarthTiles){try{state.tiles=root.UniverseEarthTiles.mount(T,api,earthGroup,origin,tex,d);state.tiles.parent.position.set(0,R,0);state.tiles.parent.updateMatrix();state.surface=state.tiles.parent; /*176 publish layer as created*/}catch(e){console.warn('Global tile fallback',e);}} /* deep-local-156 tiles parent permanent Earth-group local pose; mount origin stays the tangent camera origin for update math */
 // Do not allocate a second 260k-vertex globe behind complete tiled coverage.
 let globe=null;
 if(!state.tiles){
 const seg=720,rings=360,xyz=[],uv=[],idx=[];
 for(let j=0;j<=rings;j++)for(let i=0;i<=seg;i++){
  const lat=Math.PI/2-j/rings*Math.PI,lon=-Math.PI+i/seg*2*Math.PI;
  const p=local(lat,lon,0),ang=Math.acos(Math.max(-1,Math.min(1,dot([Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)],up)))),dist=ang*R;
  // Keep the coarse globe below the measured regional survey near the pad.
  const fade=Math.max(0,Math.min(1,(dist-12000)/80000));const h=sample(d,lat,lon)*fade-100*(1-fade);
  const v=local(lat,lon,h);xyz.push(...v);uv.push(i/seg,1-j/rings);
 }
 for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){let a=j*(seg+1)+i,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 globe=new T.Mesh(g,patchEarthMaterial(new T.MeshStandardMaterial({map:tex,roughness:.82,metalness:0,side:T.DoubleSide,fog:false}),0,photoU)); /*168 photo family; batch149 sun glint*/globe.position.set(0,R,0);globe.name='Continuous Earth globe — NASA imagery and coarse surveyed relief';earthGroup.add(globe);globe.updateMatrix();globe.matrixAutoUpdate=false;state.globe=globe;state.surface=globe; /*176 publish layer as created, not after cloud await*/ /* deep-local-156 permanent Earth-group local pose */
 }
 // Existing archived real cloud map, registered to the same geographic UVs as terrain.
 /* moon238 entry orange disc root: attachInner AWAITED this cloud
  * load before building globeFar/atmosphere/ready. The globe
  * consumer had queued the same shared URL at hires priority
  * (acquireSharedTexture default), which constrained heavy-
  * admission/gate holds for the whole flight (moon237: queue
  * running 0, completed frozen at 8, earth_clouds never fetched,
  * residency altKm 1.5157/lodNear/tileResident 18 frozen,
  * globeFar+atmosphere null from orbit to splash). driveEarthGroup
  * therefore never ran: Earth pose/altitude-LOD/tiles froze and
  * entry drew a resident-cap disc instead of Earth filling below.
  * Fix: cloud shell builds now with no alphaMap (hidden, no fake
  * clouds), the real map assigns when it lands, and the load is
  * essential priority (launch-scene imagery, gate-exempt). Ready,
  * far globe and atmosphere never wait on a texture queue. */
 const cloudPromise238=acquireShared('assets/tex/earth_clouds_2k.jpg','continuous-earth-clouds',root.UniverseRuntime?.BASE_TEX_PRIORITY?.essential??0).catch(()=>null);
 const cloudTex=null;state.cloudShared=false;state.cloudPending238=true;
 /* Same real cloud map, coarse/fine geometry by altitude; detail only. */
 const cloudGeometry=(cs,cr)=>{
  const cxyz=[],cuv=[],cidx=[];
  for(let j=0;j<=cr;j++)for(let i=0;i<=cs;i++){cxyz.push(...local(Math.PI/2-j/cr*Math.PI,-Math.PI+i/cs*2*Math.PI,6500));cuv.push(i/cs,1-j/cr);}
  for(let j=0;j<cr;j++)for(let i=0;i<cs;i++){const a=j*(cs+1)+i,b=a+cs+1;cidx.push(a,b,a+1,a+1,b,b+1); /*197orbit outward winding: visible orbit faces are FrontSide, shader normal stays outward (BackSide flipped it inward -> dark deck, shadows only)*/ }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(cxyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(cuv,2));g.setIndex(cidx);g.computeVertexNormals();return g; /*197orbit outward winding => outward normals, no negation*/
 };
 const _cseg=root.UniverseRuntime?.constrained?240:360;const cloudFine=cloudGeometry(_cseg,_cseg/2); /* batch219 */let cloudCoarse=null,cloudIsCoarse=false;
 /* Lit clouds: terminator applies as on terrain (168 Standard+photo). */
 const clouds=new T.Mesh(cloudFine,patchEarthMaterial(new T.MeshStandardMaterial({color:0xf7f8fa,roughness:1,metalness:0,alphaMap:cloudTex,transparent:true,opacity:.90,depthWrite:false,side:T.FrontSide,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),1,photoU)); /*168 lit clouds, no night veil; batch168 cloud scatter*/(clouds.material.userData??={}).sideFlip=true; /* shell side flip precompiled */clouds.position.set(0,R,0);clouds.visible=!!cloudTex;clouds.renderOrder=3;clouds.name='Archived Earth cloud coverage, representative 6.5 km layer';earthGroup.add(clouds); /* deep-local-156 shell centre at Earth-group origin */clouds.updateMatrix();clouds.matrixAutoUpdate=true; /* advected about polar axis in update() */
 const _cloudAxis=new T.Vector3(0,Math.sin(LAT),-Math.cos(LAT)),_cloudC=new T.Vector3(0,-R,0),_cloudQc=new T.Vector3(); /* deep-local-100 pooled update scratch */
 photoU.uCloudOp172.value=clouds.material.opacity; /*172 own-coverage recovery*/
 state.globe=globe;state.clouds=clouds;state.surface=state.tiles?.parent||globe;
 /* deep-local-156 far LOD globe: same atlas object, same tangent
  * geometry registration as the near surface, drawn only beyond
  * the LOD band. No destination catalogue mesh is adopted. */
 const _fseg=root.UniverseRuntime?.constrained?240:360;
 const globeFar=new T.Mesh(cloudGeometry(_fseg,_fseg/2),patchEarthMaterial(new T.MeshStandardMaterial({map:tex,roughness:.82,metalness:0,side:T.FrontSide,fog:false}),0,photoU)); /*197orbit outward winding*/
 /* cloudGeometry vertices sit at R+6500; scale to the surface. */
 globeFar.scale.setScalar(R/(R+6500));globeFar.position.set(0,R*R/(R+6500),0); /* scaled geometry centre lands on group origin */globeFar.visible=false;
 globeFar.name='Earth far globe — same NASA atlas, distance LOD';earthGroup.add(globeFar);
 state.globeFar=globeFar;state.ready=true;state.relief=!!d;
 /* root257: regional backdrop rings built before this attach
  * could not take the Earth photo/aerial shader (uniforms did
  * not exist yet); patch them now so ring and tiles share one
  * surface treatment. Rings built later patch in makeRing. */
 try{const back=group.userData?.earthBackdrop;
  for(const k of ['near','far','nearCoarse','farCoarse'])
   if(back?.[k]?.material)patchEarthMaterial(back[k].material,0,photoU);
 }catch(_){}
 /* batch136: register assigner only — atlas decode waits for approach/destination, never pad attach */
 const _assigners=(root.__cloudAtlasAssigners??=[]);
 /* deep-local-100: one assigner (retaining its clouds/material)
  * per attach, unbounded across groups/retries. Detail-only
  * registry: cap it, oldest shed first. */
 while(_assigners.length>=64)_assigners.shift();
 /* deep-local-105: hires cloud atlas is a cancellable upgrade;
 * onCancel settles, old map stays bound, release exactly once. */
 _assigners.push(tex=>{if(!tex)return;let settled=false;const assign=()=>{if(settled)return;settled=true;const old=clouds.material.alphaMap;clouds.material.alphaMap=tex;clouds.material.needsUpdate=true;clouds.visible=true; /*root247 hires deck landing before the 2K map left the shell hidden: assigner never set visible, and the 2K promise then returned on the no-downgrade guard without setting it either*/photoU.uCloudTex170.value=tex;photoU.uCloudOn170.value=1;state.photo.shadowOn=true; /*170 hires atlas shadows follow the drawn deck*/ if(photoU.uCloudRamp202?.value?.set)photoU.uCloudRamp202.value.set(tex.image?.width>2048?.86:.16,tex.image?.width>2048?.98:.46); /*210batchB ramp follows encoding, measured 2026-12-25: hires matteason G pct25/50/75=.51/.882/.933 vs 2K .075/.22/.439; .86-.98 with 0.9 unsharp gives mean alpha .369 matching 2K .16-.46 mean .383 (prior .68-.94/1.9 unsharp = white sheet over coast, owner pale flat Earth; isolated 397 km pixels verified)*/ state.cloudRamp202=tex.image?.width>2048?'hires .86-.98':'2k .16-.46';if(old&&old!==tex)releaseShared(old,'continuous-earth-clouds',state.cloudShared);state.cloudShared=false;};if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(tex,assign,{essential:true,tag:'continuous-earth-clouds',onCancel:()=>{settled=true;}}) /*root243-earth essential surface deck, was cancellable*/;else assign();});
 if(root.UniverseCloudAtlas?.report?.().width>2048)root.UniverseCloudAtlas.prepare().then(tex=>root.__cloudAtlasAssigners.forEach(fn=>fn(tex))).catch(()=>{}); /* deep-local-105: a throwing assigner must not surface as an unhandled rejection */
 cloudPromise238.then(cloudLoad=>{state.cloudPending238=false;const ct=cloudLoad?.tex||null;if(!ct)return;state.cloudShared=!!cloudLoad.shared;
  /* A hires atlas may have landed first: never downgrade it. */
  if(clouds.material.alphaMap&&clouds.material.alphaMap!==ct&&(clouds.material.alphaMap.image?.width||0)>=(ct.image?.width||0)){clouds.visible=true; /*root247 deck already assigned (hires first): keep it drawn*/releaseShared(ct,'continuous-earth-clouds',state.cloudShared);state.cloudShared=false;return;}
  ct.colorSpace=T.NoColorSpace;const wantAniso=Math.min(16,root.UniverseRuntime?.quality?.().anisotropy||16);if((ct.anisotropy||1)<wantAniso){ct.anisotropy=wantAniso;if(!ct.isCompressedTexture&&!ct.userData?.restore191)ct.needsUpdate=true;}
  clouds.material.alphaMap=ct;clouds.material.needsUpdate=true;clouds.visible=true;
  photoU.uCloudTex170.value=ct;photoU.uCloudOn170.value=1;state.photo.shadowOn=true; /*170 shadow sampler = same shared cloud map*/
 }).catch(()=>{state.cloudPending238=false;});
 try{state.atmosphere=root.UniversePhysicalAtmosphere?.attach(T,earthGroup,new T.Vector3(0,0,0),{fastLookup:!qa,groundOccluded:true,centered:true})||null;}catch(e){console.warn('Physical atmosphere fallback',e);} /* deep-local-156 atmosphere centred on Earth group */
 if(state.atmosphere){state.atmosphere.mesh.layers.set(2);state.atmosphere.mesh.renderOrder=-100;}
 /*176 pose/applyLod/setSun/residency/precompile: single
  * complete implementation in makeState176, layers fill in. */
 const updateClouds=(h,simMs)=>{
  /* Cloud advection from the one simulation clock, both frames. */
  if(Number.isFinite(simMs)){
   const ang=simMs/1000*2*Math.PI/(30*86400);state._cloudAng=ang;root.__UniverseCloudAng=ang;photoU.uCloudAng170.value=((ang%(2*Math.PI))+2*Math.PI)%(2*Math.PI); /*170 wrapped: shader fract keeps precision*/
   clouds.quaternion.setFromAxisAngle(_cloudAxis,ang);
   _cloudQc.copy(_cloudC).applyQuaternion(clouds.quaternion);
   clouds.position.copy(_cloudQc).multiplyScalar(-1); /* geometry centre C=(0,-R,0); position=-Q*C centres shell on group origin */
  }
  const wantCoarse=cloudIsCoarse?h<30000:h<25000;
  if(wantCoarse!==cloudIsCoarse){cloudIsCoarse=wantCoarse;if(wantCoarse&&!cloudCoarse)cloudCoarse=cloudGeometry(180,90);clouds.geometry=wantCoarse?cloudCoarse:cloudFine;}
  /*197orbit cloud winding outward: orbit FrontSide, pad inside BackSide. */
  const wantSide=h>6500?T.FrontSide:T.BackSide; /*197orbit outward winding: orbit FrontSide lit top, pad inside BackSide underside*/
  if(clouds.material.side!==wantSide){clouds.material.side=wantSide;clouds.material.needsUpdate=true;}
 };
 /* root264 promotion sequencer: atlas, clouds and night all
  * trigger at h>25 km — the MAX-Q band where the owner's iPhone
  * 262 died (T+97, 26 km, wider 421.8 MiB at liftoff). Each
  * checked the same stale census separately (census age 18-40 s
  * in that log) and night had no census guard at all, so three
  * essential decode+upload loads stacked in one frame band.
  * One promotion in flight at a time, priority atlas > clouds >
  * night (updateAltitude order), reserve counted against the
  * wider<500 gate until settle, next admission re-reads the
  * census after the previous upload landed. Same textures, same
  * distance gate — sequenced, not cut. A claim older than 180 s
  * is stealable so a wedged load cannot block the deck forever. */
 const promo264={inFlight:null,reservedMiB:0,claimedAt:0,seq:[]};
 state.promotion264=promo264;
 const gate264=(name,deltaMiB)=>{
  const now=Date.now();
  if(promo264.inFlight&&promo264.inFlight!==name&&now-promo264.claimedAt<=180000)return 'busy';
  /* root291 census scope honesty: __census191 is the last COMPLETE
   * census object, but a partial/deferred/stale/lower-bound object
   * (or none) must not admit a promotion on an undercounted wider,
   * and censusAgeMs inside it is frozen at completion (probe289
   * wider335.4 ageMs 8-14 s while anticipate censusValidity was
   * partial/deferred, censusUsable false). Track censusSeq194
   * first-seen: same seq for >120 s is stale for this gate.
   * Integrator: simulation-app should publish censusAtMs.
   * A stolen claim (>180 s) still counts the previous reserve. */
  const c291=root.__census191,wider=c291?.residencyWiderTotalMiBEstimate;
  if(!c291||!Number.isFinite(wider)||c291.censusPartial||c291.censusDeferred||c291.censusStale227||c291.censusPartialLowerBound||c291.censusTruncated){promo264.censusState291='incomplete';return 'census';}
  if(promo264.censusSeq291!==c291.censusSeq194){promo264.censusSeq291=c291.censusSeq194;promo264.censusSeenAt291=now;}
  else if(now-(promo264.censusSeenAt291||now)>120000){promo264.censusState291='stale-seq';return 'census';}
  promo264.censusState291='complete';
  const reserved291=(promo264.inFlight&&promo264.inFlight!==name)?promo264.reservedMiB:0;
  if(wider+reserved291+deltaMiB>=500)return 'wider';
  promo264.inFlight=name;promo264.reservedMiB=deltaMiB;promo264.claimedAt=now;
  promo264.seq.push(name+'@'+Math.round(now/1000));if(promo264.seq.length>12)promo264.seq.shift();
  return 'ok';};
 const settle264=name=>{if(promo264.inFlight===name){promo264.inFlight=null;promo264.reservedMiB=0;}};
 const promoteAtlas=(h)=>{ /* batch183 atlas quality lazy: promotion only above 25 km */
  const a=state.atlas;
  if(a.high||a.pending||!(h>25000)||Date.now()-a.attemptedAt<=30000)return; /*240 quality-low (auto fps tier) silently blocked atlas all flight on slow devices; census headroom + angular admission below are the memory guards, detail is distance-decided*/
  const tierFile=root.UniverseRuntime?root.UniverseRuntime.hiresTextureFile('earth',{limit:4096}):'earth-4k.jpg'; /*196 atlas 4K tier, 8K was 170.7 GPU + 128 CPU MiB*/
  /* deep-local-167 angular-size admission: close orbit admits the
 * same detailed Earth; far departure defers hires decode. */
  const admit=root.UniverseAssetConditioning?.textureAdmission?.(
   {projectedPx:2*R*1000/(R+h)});
  a.admission=admit||null;
  if(admit&&admit.neededWidth<=2048){a.attemptedAt=Date.now();return;}
  /*197 4K atlas +32 MiB and night +10.7 must not break the
   * close-zoom wider<500 gate (upper full adds ~96 over far):
   * admit only with published census headroom for all three. */
  const gateA264=gate264('atlas',44); /*202batchB reserve atlas+night delta; root264 sequencer owns the wider<500 check*/
  if(gateA264==='busy'||gateA264==='census')return; /* root291 retry when census complete */ /* retry next frame, attemptedAt untouched */
  if(gateA264==='wider'){a.attemptedAt=Date.now();a.admission={...(admit||{}),decision:'defer',reason:'264 wider headroom'};return;}
  a.pending=true;a.attemptedAt=Date.now();
  acquireShared('assets/tex/hires/'+tierFile,'continuous-earth',root.UniverseRuntime?.BASE_TEX_PRIORITY?.essential??0) /*240 atlas is the surface under the ship: hires priority was held by constrained admission all flight (moon237 cloud pattern), coast stayed 2K patterned ocean at 254 km; census headroom gate above still guards memory*/.then(({tex:hi,shared:hiShared})=>{
   hi.colorSpace=T.SRGBColorSpace;const wantAniso=Math.min(16,root.UniverseRuntime?.quality?.().anisotropy||16); /*root289 promoted 4K atlas was anisotropy-capped at 8 while the initial atlas/clouds/imagery tiles sample at up to 16 (root286 raised tiles, missed this cap); grazing orbit edges mip-blurred along view direction. Governor still decides (mobile 8), sampler state only, census unchanged*/if((hi.anisotropy||1)<wantAniso){hi.anisotropy=wantAniso;hi.needsUpdate=true;}
   /* deep-local-105 audit C cancellable promotion: settled guard,
    * onCancel releases hi exactly once, pending clears on settle. */
   let settled=false;
   const assign=()=>{if(settled)return;settled=true;try{state.tiles?.setAtlas(hi);if(globe){globe.material.map=hi;globe.material.needsUpdate=true;}if(state.globeFar){state.globeFar.material.map=hi;state.globeFar.material.needsUpdate=true;} /* deep-local-156 near surface and far globe share the one promoted atlas object */
   const old=a.texture,oldShared=a.shared;a.texture=hi;a.shared=hiShared;a.high=true;a.width=Number.isFinite(hi.image?.width)&&hi.image.width>0?hi.image.width:a.width;if(old&&old!==hi)releaseShared(old,'continuous-earth',oldShared);}finally{a.pending=false;settle264('atlas');}};
   const cancel=()=>{if(settled)return;settled=true;try{if(a.texture!==hi)releaseShared(hi,'continuous-earth',hiShared);}finally{a.pending=false;settle264('atlas');}};
   try{if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(hi,assign,{essential:true,tag:'continuous-earth-atlas',onCancel:cancel}) /*root243-earth essential surface atlas, was cancellable*/;else assign();}catch(e){cancel();console.warn('Earth atlas promotion deferred',e);}
  }).catch(e=>{a.pending=false;settle264('atlas');console.warn('Earth atlas promotion deferred',e);});
 };
 /* root243-earth: hires cloud deck was only prepared on the
  * destination/approach route; a flown ascent never triggered it,
  * so orbit kept the 2K deck however long it stayed up. Same
  * distance gate as atlas/night (detail by distance, never phase),
  * census-guarded: 4K deck delta over 2K is ~+32 MiB, and while
  * the atlas promotion is still outstanding its +44 MiB reserve
  * stays counted so both cannot breach wider<500 together. */
 let cloudAttemptedAt243=0;
 const promoteClouds=(h)=>{
  if(!(h>25000)||Date.now()-cloudAttemptedAt243<=60000)return;
  if((clouds.material.alphaMap?.image?.width||0)>2048)return;
  const reserve=state.atlas?.high?32:76;
  const gateC264=gate264('clouds',reserve);
  if(gateC264==='busy'||gateC264==='census')return;
  if(gateC264==='wider'){cloudAttemptedAt243=Date.now();state.cloudAdmission243={decision:'defer',reason:'264 wider headroom'};return;}
  cloudAttemptedAt243=Date.now();state.cloudAdmission243={decision:'admit',reserveMiB:reserve};
  try{const pr=root.UniverseCloudAtlas?.prepare?.();if(pr&&pr.then)pr.then(()=>settle264('clouds'),()=>settle264('clouds'));else settle264('clouds');}catch(_){settle264('clouds');}
 };
 /* deep-local-157 one altitude update: LOD/clouds/atlas/photo. */
 const admitNight=(h)=>{
  const ph=state.photo;
  if(ph.nightOn||ph.nightPending||!(h>25000)||Date.now()-ph.nightAttemptedAt<=30000)return;
  const admit=root.UniverseAssetConditioning?.textureAdmission?.({projectedPx:photoState168(h).projectedPx});
  ph.nightAdmission=admit||null;
  if(admit&&admit.neededWidth<=512){ph.nightAttemptedAt=Date.now();return;}
  const gateN264=gate264('night',11); /* root264: night was the unguarded third load at 25 km */
  if(gateN264==='busy'||gateN264==='census')return;
  if(gateN264==='wider'){ph.nightAttemptedAt=Date.now();ph.nightAdmission={...(admit||{}),decision:'defer',reason:'264 wider headroom'};return;}
  ph.nightPending=true;ph.nightAttemptedAt=Date.now();
  acquireShared('assets/tex/earth_nightmap_2k.jpg','continuous-earth-night',root.UniverseRuntime?.BASE_TEX_PRIORITY?.essential??0) /*240 night lights same held-queue fault: night entry stayed black*/.then(({tex:nt,shared:ns})=>{
   nt.colorSpace=T.SRGBColorSpace;if((nt.anisotropy||1)<4){nt.anisotropy=4;nt.needsUpdate=true;}
   /* Upload through the frame-budget queue (105 pattern): a shed
    * job releases this consumer ref, night stays off, retry later. */
   let settled=false;
   const assign=()=>{if(settled)return;settled=true;
    photoU.uNight168.value=nt;photoU.uNightOn168.value=1;
    ph.nightOn=true;ph.nightShared=ns;ph.nightPending=false;settle264('night');};
   const cancel=()=>{if(settled)return;settled=true;
    releaseShared(nt,'continuous-earth-night',ns);ph.nightPending=false;settle264('night');};
   try{if(root.UniverseQueueTextureUpload)root.UniverseQueueTextureUpload(nt,assign,{essential:true,tag:'continuous-earth-night',onCancel:cancel}) /*root243-earth*/;else assign();}
   catch(e){cancel();console.warn('Earth night lights deferred',e);}
  }).catch(e=>{ph.nightPending=false;settle264('night');console.warn('Earth night lights deferred',e);});};
 state.updateAltitude=(h,simMs,shipH)=>{
  if(!Number.isFinite(h))return h;
  state.applyLod(h/1000);updateClouds(h,simMs);
  /*240 atlas/night anticipate by ship altitude too: ground view
   * camera stays at pad while ship is in orbit, so camera-only h
   * started promotion only after switching to dragon view. LOD and
   * clouds stay camera-distance decided. */
  const admitH=Math.max(h,Number.isFinite(shipH)?shipH:0);
  promoteAtlas(admitH);promoteClouds(admitH);admitNight(admitH); /*root264 priority atlas>clouds>night, sequencer admits one*/
  const ps=photoState168(h);state.photo.strengths=ps;
  photoU.uGlint168.value=ps.glintStrength;
  photoU.uNightStr168.value=ps.nightStrength;
  photoU.uCloud168.value=ps.cloudStrength;
  photoU.uShadow170.value=ps.shadowStrength; /*170*/
  photoU.uOrbitSky197.value=ps.orbitSky197; if(Number.isFinite(simMs)){state._waveSimMs287=simMs;state._waveAnchor287?.();} /*root287 wave clock, epoch simMs wrapped CPU-side*/ /*197earth*/
  state._applySky304?.(); /*root304 altitude blends shell solar back to limb law*/
  return h;};
 return state;
}
function tangentBasis(){return {east:[-Math.sin(LON),0,-Math.cos(LON)],up:[Math.cos(LAT)*Math.cos(LON),Math.sin(LAT),-Math.cos(LAT)*Math.sin(LON)],south:[Math.sin(LAT)*Math.cos(LON),-Math.cos(LAT),-Math.sin(LAT)*Math.sin(LON)]};} /* deep-local-156 tangent frame -> globe-local basis for the one Earth group destination pose */
/* deep-local-156 distance LOD with hysteresis: near tile surface
 * below 2500 km altitude, far globe beyond 3200 km, previous
 * layer retained inside the band. Altitude only — never phase,
 * handoff or root. Non-finite altitude keeps the previous layer. */
function lodNearAltitude(altKm,wasNear){
 if(!Number.isFinite(altKm))return !!wasNear;
 return wasNear?altKm<3200:altKm<2500;
}
function earthLayers(cont){
 if(!cont)return [];
 const kids=[cont.surface||cont.tiles?.parent||cont.globe,cont.globeFar,cont.clouds,cont.atmosphere?.mesh].filter(Boolean);
 return kids.filter((o,i)=>kids.indexOf(o)===i);
}
/* Depth-partition modes: 0 distant, 1 atmosphere, 2 foreground,
 * 3 patches, 4 foreground-patches (155 strategy kept). Earth
 * surface/far-globe/clouds belong to the distant pass by LOD,
 * its atmosphere to the atmosphere pass; foreground/patch passes
 * hide the whole group. baseVisible is the group's pre-partition
 * visibility. Exactly one of surface/far-globe shows in mode 0. */
function selectEarthPartition(cont,mode,baseVisible){
 if(!cont||!cont.group)return false;
 const base=baseVisible===undefined?true:!!baseVisible;
 cont.group.visible=base&&(mode===0||mode===1);
 const surf=cont.surface||cont.tiles?.parent||cont.globe;
 if(surf)surf.visible=base&&mode===0&&!!cont.lodNear;
 if(cont.globeFar)cont.globeFar.visible=base&&mode===0&&!cont.lodNear;
 if(cont.clouds)cont.clouds.visible=base&&mode===0&&!!cont.clouds.material?.alphaMap;
 if(cont.atmosphere?.mesh)cont.atmosphere.mesh.visible=base&&mode===1;
 return true;
}
/* Nested visibility snapshot/restore around a partition pass.
 * Reuse arrays are caller-owned scratch (no per-frame allocation). */
function snapshotEarthVisibility(cont,objs,vis){
 objs=objs||[];vis=vis||[];objs.length=0;vis.length=0;
 if(cont)for(const o of earthLayers(cont)){objs.push(o);vis.push(o.visible);}
 return [objs,vis];
}
function restoreEarthVisibility(objs,vis){
 if(!objs||!vis)return;
 for(let i=0;i<objs.length;i++)objs[i].visible=vis[i];
}
const api={R,LAT,LON,local,position,altitude,depthNear,sample,attach,returnFrame,oceanCutoutPlanes,tangentBasis,lodNearAltitude,earthLayers,selectEarthPartition,snapshotEarthVisibility,restoreEarthVisibility,patchEarthMaterial,makePhotoUniforms168,nightFactor168,nightFade299,nightTexPx300,terminatorTint168,oceanGlint168,cloudScatter168,photoState168,geoUv168,maskFromDem168,TAU168,cloudShadow170,cloudShadowUv170,CLOUD_H170,cloudSelfShadow172,cloudSelfShadowUv172,CLOUD_THICK172,aerialPerspective257,oceanWave287,WAVE287,wavePhaseOffsets287,moonlight303,skySolar304} /*root303+304*/ /*170+172+257*/;if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UniverseContinuousEarth=api;
})(typeof window!=='undefined'?window:globalThis);
