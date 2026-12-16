/* Cached ephemeris vectors: SPICE bodies (primary), legacy Horizons moon
 * vectors, and the independent Voyager cache — 25.6 MiB of JSON in total.
 *
 * Batch 4 (plan 3.2): nothing is fetched at script-eval any more. Loading
 * starts only when start() is called — from the entry-picker choice in
 * app.js (either mode), from a QA/deep-link path that skips the picker, or
 * from pin() when a physical flight begins. Until then get() returns null
 * and every caller uses its calculated-ephemeris fallback, exactly as it
 * already did while the downloads were in flight. If the picker is never
 * chosen, none of these bytes are ever downloaded or parsed.
 *
 * Once started, caches load SEQUENTIALLY (polish23: SPICE, legacy
 * and Voyager used to fetch+parse in parallel, and SPICE fetched
 * every body in one Promise.all — 25.6 MiB of JSON parse stacked
 * on the entry/launch load the picker choice just started).
 * SPICE first because get() prefers it; every body parse yields
 * a turn, so no stretch monopolises the main thread. Same data,
 * same atomic SPICE landing, later completion.
 * Behaviour once loaded is unchanged, including SPICE landing atomically
 * (all bodies or none) and the per-cache error reporting below. */
(function(){'use strict';
const data=new Map(),base='assets/data/ephemeris/';
/* Polish31 residency: rows were retained as 231,215 nested JS arrays
 * (1,618,505 doubles, ~24.7 MiB heap measured in Node). The same
 * doubles in one flat Float64Array per body are ~12.4 MiB — identical
 * values, identical interpolation arithmetic, half the heap iOS must
 * hold beside the vehicle. Row i, column c is flat[i*7+c]. */
function flattenRows(rows){
 if(!Array.isArray(rows)||rows.length<2)return null;
 const flat=new Float64Array(rows.length*7);
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  if(!r||r.length<7)return null;
  for(let c=0;c<7;c++){if(!Number.isFinite(r[c]))return null;flat[i*7+c]=r[c];}
 }
 return flat;
}
/* Polish24 frame-loop audit: the same body at the same epoch is
 * solved several times per frame (observatory position, planet
 * centre correction over its moons, destination loop, telemetry).
 * interpMemo is a single-entry-per-key exact-epoch memo: a repeat
 * at the identical ms returns the identical state object (internal
 * callers never mutate it; hermite maps into fresh arrays), and an
 * advancing clock simply overwrites the entry. dataGen bumps on
 * every cache landing / pin / release so a memo can never serve a
 * pre-load or pre-pin source. Nulls are never memoised. */
let dataGen=0;
const interpMemo=new Map(),fullArcMemo=new Map();
const spiceData=new Map();let spiceSource=null;
let started=false,settled=false,startPromise=null;
// One macrotask turn, so a pending frame can render between body parses.
// MessageChannel rather than setTimeout: timers are throttled in a hidden
// tab, which would stall the sequential loops if the user switches away
// mid-load; a channel message is not.
const yieldTurn=()=>new Promise(resolve=>{
 if(typeof MessageChannel!=='undefined'){
  const channel=new MessageChannel();
  channel.port1.onmessage=()=>{channel.port1.close?.();channel.port2.close?.();resolve();};
  channel.port2.postMessage(0);
 }else setTimeout(resolve,0);
});

async function loadLegacy(){
 try{
  const r=await fetch(base+'manifest.json');
  if(!r.ok)throw Error('No cached vectors');
  const m=await r.json(),keys=Object.keys(m);
  for(let i=0;i<keys.length;i++){
   const key=keys[i];
   try{
    const res=await fetch(base+m[key].file);
    if(res.ok){const d=await res.json();const flat=flattenRows(d.rows);if(flat){data.set(key,flat);dataGen++;}}
   }catch(e){
    console.warn('Ephemeris unavailable:',key);
    window.UniverseLoadIssue&&window.UniverseLoadIssue('Ephemeris cache','calculated ephemeris in use');
   }
   if(i+1<keys.length)await yieldTurn();
  }
 }catch(e){
  window.UniverseLoadIssue&&window.UniverseLoadIssue('Ephemeris cache','calculated ephemeris in use');
 }
}

// Independent spacecraft cache, so a partial Voyager update never replaces lunar vectors.
async function loadVoyager(){
 try{
  const r=await fetch(base+'voyager-manifest.json');
  if(!r.ok)throw Error('Voyager cache absent');
  const m=await r.json();
  for(const key of ['voyager1','voyager2']){
   const meta=m[key];if(!meta)continue;
   const res=await fetch(base+meta.file);
   if(!res.ok)continue;
   const d=await res.json();
   const flat=d.center===10?flattenRows(d.rows):null;if(flat){data.set(key,flat);dataGen++;}
   if(key==='voyager1')await yieldTurn();
  }
 }catch(e){/* silent, as before: Voyager falls back to its calculated position */}
}

async function loadSpice(){
 try{
  const r=await fetch('assets/data/spice/manifest.json',{priority:'high'});
  if(!r.ok)throw Error('SPICE dataset unavailable');
  const m=await r.json();
  const pairs=[],entries=Object.entries(m.bodies);
  for(let i=0;i<entries.length;i++){const [key,meta]=entries[i];
   const res=await fetch('assets/data/spice/'+meta.file,{priority:'high'});
   if(!res.ok)throw Error(key);
   const d=await res.json();
   const flat=flattenRows(d.rows);if(!flat)throw Error(key);
   pairs.push([key,flat]);
   if(i+1<entries.length)await yieldTurn();
  }
  // Atomic: the SPICE map and its source appear only once every body is in.
  for(const [key,rows] of pairs)spiceData.set(key,rows);dataGen++;
  spiceSource=m;
 }catch(e){
  console.warn('SPICE cache not available; existing ephemeris retained',e&&e.message||e);
  window.UniverseLoadIssue&&window.UniverseLoadIssue('SPICE cache','existing ephemeris retained');
 }
}

/* Idempotent: the first call starts all three caches (SPICE first) and
 * every later call returns the same promise. The promise always resolves
 * — each cache reports its own failure and keeps its fallback — with the
 * final report() snapshot. */
function start(){
 if(startPromise)return startPromise;
 started=true;
 startPromise=(async()=>{
  await loadSpice();await loadLegacy();await loadVoyager();
  settled=true;
  return report();
 })();
 return startPromise;
}

// Once a physical flight starts, its coordinate source must not switch
// under the integrator while asynchronous cache downloads finish. The
// snapshot is taken before start() is kicked, so a flight that begins
// before (or without) an entry choice pins the calculated/available
// source for its whole duration, while the caches still load behind it
// for whatever flies next.
let pinned=null;
function pin(){if(!pinned){dataGen++;pinned={spice:new Map(spiceData),legacy:new Map(data),source:spiceSource};}start();return pinnedInfo();}
function release(){if(pinned)dataGen++;pinned=null;}
function pinnedInfo(){return pinned?{spiceBodies:pinned.spice.size,cachedBodies:pinned.legacy.size,source:pinned.source?'SPICE snapshot':'calculated / available cache snapshot'}:null;}

/* Polish17 — UTC clock -> TDB argument. Cache rows are JD TDB, the
 * caller passes UTC ms. This conversion was a fixed +69.184 s (the
 * 2017-2026 TT-UTC), exact only while TAI-UTC = 37 s: at J2000 it
 * overshot by 5 s (Mercury 235 km, the Moon 5 km along-track), in
 * 1980 by 18 s. Now the exact leap-second table (same _LEAP_D as
 * app.js polish16; d = UTC days since J2000 noon at which TAI-UTC
 * becomes 11..37), TT = UTC + 32.184 + (TAI-UTC). Before 1972 the
 * clock reading is taken as UT1 and TT-UT1 = DeltaT follows the
 * Espenak & Meeus polynomials, matching app.js deltaTSec. The
 * millisecond TDB-TT periodic term (±1.7 ms) is ignored. Exported
 * as ttMinusClockSec so tests can pin the two tables together. */
const LEAP_D=[-10045.5,-9861.5,-9496.5,-9131.5,-8766.5,-8400.5,-8035.5,-7670.5,-7305.5,-6758.5,-6393.5,-6028.5,-5297.5,-4383.5,-3652.5,-3287.5,-2740.5,-2375.5,-2010.5,-1461.5,-914.5,-365.5,2191.5,3287.5,4564.5,5659.5,6209.5];
const J2000_MS=Date.UTC(2000,0,1,12);
function ttMinusClockSec(d){
 if(d<-10227.5){const y=2000+(d+0.5)/365.25;let t;
  if(y<1900){const u=(y-1820)/100;return -20+32*u*u;}
  if(y<1920){t=y-1900;return -2.79+1.494119*t-0.0598939*t*t+0.0061966*t*t*t-0.000197*t*t*t*t;}
  if(y<1941){t=y-1920;return 21.20+0.84493*t-0.076100*t*t+0.0020936*t*t*t;}
  if(y<1961){t=y-1950;return 29.07+0.407*t-t*t/233+t*t*t/2547;}
  t=y-1975;return 45.45+1.067*t-t*t/260-t*t*t/718;}
 let v=10;for(let i=0;i<LEAP_D.length;i++){if(d<LEAP_D[i])break;v=11+i;}
 return 32.184+v;
}
/* Polish18 — interpolation and planet-centre correction.
 *
 * (1) Legacy moon rows are hourly Horizons states. Cubic Hermite
 * between nodes is NOT accurate for the fast inner moons: leave-one-
 * out on the cached rows (predict the middle row from its 2 h-apart
 * neighbours) gives 580 km for Amalthea, 188 km Phobos, 54 km Mimas,
 * 15 km Proteus — scaling to the production 1 h interval, ~36/12/3/
 * 1 km of interpolation error against Horizons truth. A two-body
 * Kepler arc from the left node (parent+moon GM, universal
 * variables) plus a constant-perturbation correction chosen so the
 * arc lands exactly on the right node — p(t) = arc(t) + t^2*(b -
 * arc(dt)), v(t) = arc'(t) + 2t*(b - arc(dt))/dt — cuts the same
 * leave-one-out error to 24/0.9/2.3/0.02 km, and is exact at nodes.
 * It is used only for legacy moons with a plausible bound state
 * (speed within [0.3,1.7]x circular, step <= 2 h); SPICE planets
 * (6 h, midpoint error < 0.08 km), spice-moon and Voyager keep
 * cubic Hermite. GM values are the universe-realism registry's.
 *
 * (2) The SPICE cache targets are system BARYCENTRES for Mars (4),
 * Jupiter (5), Saturn (6), Uranus (7), Neptune (8) and Pluto (9) —
 * DE440s carries no planet-centre states for them — while Mercury/
 * Venus/Earth are centres (199/299/399) and the legacy moon vectors
 * are planet-centre-relative (499/599/699/799/899/999). Drawing the
 * planet at its barycentre and adding centre-relative moons put
 * every such system off by the centre-barycentre offset: Pluto
 * 2,127 km and 24.2 m/s (Charon is 12% of Pluto's mass), Saturn up
 * to 305 km, Jupiter 216 km, Neptune 76 km, Uranus 44 km, Mars
 * < 0.001 km (sampled weekly over the legacy window). get/getState
 * for those six keys now subtract the GM-weighted moon offset,
 * p_centre = p_bary - sum(mu_m p_m)/(mu_p + sum mu_m), same for
 * velocity, so the drawn/physics body is the planet centre Horizons
 * target 499/599/... would give. Inside the legacy window the moon
 * states are the cached vectors; outside it each moon's edge state
 * is propagated on its two-body Kepler arc (polish19; circular
 * rotation before — extrapolation of the offset only, the moons
 * themselves use their own fallbacks in app.js), which
 * keeps the correction continuous across the window edge instead of
 * jumping by up to 2,127 km. Uncached small moons/rings are omitted
 * from the weighting (residual < ~1 km except Saturn's rings, whose
 * centre of mass sits on Saturn by symmetry). If the legacy cache
 * has not loaded, no correction is applied yet. */
const MOON_MU={phobos:[42828.4,0.000711],deimos:[42828.4,0.000098],
 io:[126686534,5959.9],europa:[126686534,3202.7],ganymede:[126686534,9887.8],
 callisto:[126686534,7179.3],amalthea:[126686534,0.139],
 mimas:[37931187,2.503],enceladus:[37931187,7.21037],tethys:[37931187,41.21],
 dione:[37931187,73.11],rhea:[37931187,153.94],titan:[37931187,8978.14],
 iapetus:[37931187,120.5],miranda:[5793939,4.4],ariel:[5793939,90.3],
 umbriel:[5793939,78.2],titania:[5793939,235.3],oberon:[5793939,205.3],
 proteus:[6836529,2.94],triton:[6836529,1427.6],nereid:[6836529,2.07],
 charon:[869.6,105.88]};
const CENTER_SYSTEMS={
 'spice-mars':{mu:42828.4,moons:[['phobos',0.000711],['deimos',0.000098]]},
 'spice-jupiter':{mu:126686534,moons:[['io',5959.9],['europa',3202.7],['ganymede',9887.8],['callisto',7179.3],['amalthea',0.139]]},
 'spice-saturn':{mu:37931187,moons:[['mimas',2.503],['enceladus',7.21037],['tethys',41.21],['dione',73.11],['rhea',153.94],['titan',8978.14],['iapetus',120.5]]},
 'spice-uranus':{mu:5793939,moons:[['miranda',4.4],['ariel',90.3],['umbriel',78.2],['titania',235.3],['oberon',205.3]]},
 'spice-neptune':{mu:6836529,moons:[['proteus',2.94],['triton',1427.6],['nereid',2.07]]},
 'spice-pluto':{mu:869.6,moons:[['charon',105.88]]}};
const rowsFor=key=>pinned?(pinned.spice.get(key)||pinned.legacy.get(key)):(spiceData.get(key)||data.get(key));
const isSpiceKey=key=>pinned?pinned.spice.has(key):spiceData.has(key);
const jdTdbOf=ms=>ms/86400000+ttMinusClockSec((ms-J2000_MS)/86400000)/86400+2440587.5;
/* Universal-variable Kepler arc (Stumpff functions), ecliptic km,
 * km/s. Exported for the leave-one-out interpolation test. */
const stumpffC=z=>z>1e-6?(1-Math.cos(Math.sqrt(z)))/z
  :z<-1e-6?(Math.cosh(Math.sqrt(-z))-1)/(-z):0.5-z/24+z*z/720;
const stumpffS=z=>z>1e-6?(Math.sqrt(z)-Math.sin(Math.sqrt(z)))/Math.pow(Math.sqrt(z),3)
  :z<-1e-6?(Math.sinh(Math.sqrt(-z))-Math.sqrt(-z))/Math.pow(Math.sqrt(-z),3)
  :1/6-z/120+z*z/5040;
function keplerArc(r0,v0,mu,dt){
 const r0n=Math.hypot(r0[0],r0[1],r0[2]);
 if(!(r0n>0)||!(mu>0))return null;
 const v02=v0[0]*v0[0]+v0[1]*v0[1]+v0[2]*v0[2];
 const rv=r0[0]*v0[0]+r0[1]*v0[1]+r0[2]*v0[2];
 const alpha=2/r0n-v02/mu,sq=Math.sqrt(mu);
 let chi=sq*Math.abs(alpha)*dt;
 for(let i=0;i<60;i++){
  const z=alpha*chi*chi,c=stumpffC(z),sf=stumpffS(z);
  const F=(rv/sq)*chi*chi*c+(1-alpha*r0n)*chi*chi*chi*sf+r0n*chi-sq*dt;
  const dF=(rv/sq)*chi*(1-z*sf)+(1-alpha*r0n)*chi*chi*c+r0n;
  if(!(Math.abs(dF)>0))return null;
  const dchi=-F/dF;chi+=dchi;
  if(Math.abs(dchi)<1e-10)break;
 }
 const z=alpha*chi*chi,c=stumpffC(z),sf=stumpffS(z);
 const f=1-chi*chi/r0n*c,g=dt-chi*chi*chi*sf/sq;
 const p=[f*r0[0]+g*v0[0],f*r0[1]+g*v0[1],f*r0[2]+g*v0[2]];
 const rn=Math.hypot(p[0],p[1],p[2]);
 if(!(rn>0)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!Number.isFinite(p[2]))return null;
 const fd=sq/(rn*r0n)*chi*(z*sf-1),gd=1-chi*chi/rn*c;
 const v=[fd*r0[0]+gd*v0[0],fd*r0[1]+gd*v0[1],fd*r0[2]+gd*v0[2]];
 return Number.isFinite(v[0])&&Number.isFinite(v[1])&&Number.isFinite(v[2])?{p,v}:null;
}
/* Interpolated state in ecliptic axes (rows' own frame), or null
 * outside the cache window. No centre correction here. */
function interpEcliptic(key,ms){
 const memo=interpMemo.get(key);
 if(memo&&memo.ms===ms&&memo.gen===dataGen)return memo.st;
 const st=interpEclipticUncached(key,ms);
 if(st)interpMemo.set(key,{ms,gen:dataGen,st});
 return st;
}
function interpEclipticUncached(key,ms){
 const rows=rowsFor(key);if(!rows)return null;
 const jd=jdTdbOf(ms),n=rows.length/7;
 if(jd<rows[0]||jd>rows[(n-1)*7])return null;
 let lo=0,hi=n-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m*7]<=jd)lo=m;else hi=m;}
 const a=rows.subarray(lo*7,lo*7+7),b=rows.subarray(hi*7,hi*7+7),dt=(b[0]-a[0])*86400,t=(jd-a[0])/(b[0]-a[0]);
 const mu=MOON_MU[key];
 if(mu&&!isSpiceKey(key)&&dt<=7200){
  const muTot=mu[0]+mu[1],r0=[a[1],a[2],a[3]],v0=[a[4],a[5],a[6]];
  const rn=Math.hypot(r0[0],r0[1],r0[2]),vn=Math.hypot(v0[0],v0[1],v0[2]);
  const vCirc=Math.sqrt(muTot/rn);
  if(vn>0.3*vCirc&&vn<1.7*vCirc){
   /* Polish24: the full-row arc depends only on the row pair, not
    * on t — at 1x a frame advances 16 ms inside a 1 h row, so the
    * identical arc was re-solved ~200k times per row. Cache it per
    * (key, lo, generation); the partial arc still solves per call.
    * Same inputs, same arc object, identical arithmetic. */
   let full=null;
   const fa=fullArcMemo.get(key);
   if(fa&&fa.lo===lo&&fa.gen===dataGen)full=fa.full;
   else{full=keplerArc(r0,v0,muTot,dt);fullArcMemo.set(key,{lo,gen:dataGen,full});}
   const part=keplerArc(r0,v0,muTot,t*dt);
   if(full&&part){
    const tt=t*t,td=2*t/dt;
    const c0=b[1]-full.p[0],c1=b[2]-full.p[1],c2=b[3]-full.p[2];
    return{p:[part.p[0]+tt*c0,part.p[1]+tt*c1,part.p[2]+tt*c2],
           v:[part.v[0]+td*c0,part.v[1]+td*c1,part.v[2]+td*c2]};
   }
  }
 }
 const h00=2*t*t*t-3*t*t+1,h10=t*t*t-2*t*t+t,h01=-2*t*t*t+3*t*t,h11=t*t*t-t*t;
 const d00=6*t*t-6*t,d10=3*t*t-4*t+1,d01=-6*t*t+6*t,d11=3*t*t-2*t;
 return{
  p:[h00*a[1]+h10*dt*a[4]+h01*b[1]+h11*dt*b[4],
     h00*a[2]+h10*dt*a[5]+h01*b[2]+h11*dt*b[5],
     h00*a[3]+h10*dt*a[6]+h01*b[3]+h11*dt*b[6]],
  v:[(d00*a[1]+d01*b[1])/dt+d10*a[4]+d11*b[4],
     (d00*a[2]+d01*b[2])/dt+d10*a[5]+d11*b[5],
     (d00*a[3]+d01*b[3])/dt+d10*a[6]+d11*b[6]]};
}
/* Moon state for the centre correction: cached vector inside the
 * legacy window; outside it, a two-body Kepler arc from the edge
 * state (polish19). Before, the edge state was rotated circularly
 * at the mean motion, which freezes the radius at its edge value:
 * extrapolating from the first cache row across the window as a
 * test, that put Nereid up to 14.4M km from its Horizons position
 * (4.4 km of Neptune centre-offset error after GM weighting),
 * Titan 111k km (26 km of Saturn offset), Iapetus 248k km. The
 * Kepler arc keeps the eccentric radius swing and variable speed:
 * same test, Nereid max 21.7k km (0.007 km weighted), Titan 9.1k
 * (2.2 km), Iapetus 14.7k. Phase still drifts over many orbits
 * (osculating mean motion, no perturbations) under either model,
 * and the arc stays bounded on the edge ellipse at any dt; the
 * circular rotation remains as the fallback if the arc fails. */
function moonStateEcliptic(key,ms){
 const st=interpEcliptic(key,ms);if(st)return st;
 const rows=rowsFor(key),mu=MOON_MU[key];
 if(!rows||!mu)return null;
 const jd=jdTdbOf(ms),edge=jd<rows[0]?rows.subarray(0,7):rows.subarray(rows.length-7);
 const p=[edge[1],edge[2],edge[3]],v=[edge[4],edge[5],edge[6]],muTot=mu[0]+mu[1];
 const arc=keplerArc(p,v,muTot,(jd-edge[0])*86400);
 if(arc)return arc;
 const rn=Math.hypot(p[0],p[1],p[2]),v2=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];
 const energy=v2/2-muTot/rn;
 if(!(energy<0))return null;
 const aSemi=-muTot/(2*energy),n=Math.sqrt(muTot/(aSemi*aSemi*aSemi));
 let h=[p[1]*v[2]-p[2]*v[1],p[2]*v[0]-p[0]*v[2],p[0]*v[1]-p[1]*v[0]];
 const hn=Math.hypot(h[0],h[1],h[2]);if(!(hn>0))return null;
 h=h.map(x=>x/hn);
 const ang=n*(jd-edge[0])*86400,ca=Math.cos(ang),sa=Math.sin(ang);
 const rot=vec=>{
  const cross=[h[1]*vec[2]-h[2]*vec[1],h[2]*vec[0]-h[0]*vec[2],h[0]*vec[1]-h[1]*vec[0]];
  const dot=h[0]*vec[0]+h[1]*vec[1]+h[2]*vec[2];
  return vec.map((x,i)=>x*ca+cross[i]*sa+h[i]*dot*(1-ca));
 };
 return{p:rot(p),v:rot(v)};
}
let centerMemo={};
function centerOffsetEcliptic(key,ms){
 const sys=CENTER_SYSTEMS[key];if(!sys)return null;
 const memo=centerMemo[key];
 if(memo&&memo.ms===ms&&memo.pinned===!!pinned)return memo.off;
 let sum=0;const wp=[0,0,0],wv=[0,0,0];
 for(const [moon,muM] of sys.moons){
  const st=moonStateEcliptic(moon,ms);
  if(!st)return null; /* legacy cache not loaded: no partial correction */
  sum+=muM;
  for(let i=0;i<3;i++){wp[i]+=muM*st.p[i];wv[i]+=muM*st.v[i];}
 }
 const tot=sys.mu+sum;
 const off={p:[-wp[0]/tot,-wp[1]/tot,-wp[2]/tot],v:[-wv[0]/tot,-wv[1]/tot,-wv[2]/tot]};
 centerMemo[key]={ms,pinned:!!pinned,off};
 return off;
}
function hermite(key,ms,posOnly){
 let st=interpEcliptic(key,ms);if(!st)return null;
 if(CENTER_SYSTEMS[key]&&isSpiceKey(key)){
  const off=centerOffsetEcliptic(key,ms);
  if(off)st={p:[st.p[0]+off.p[0],st.p[1]+off.p[1],st.p[2]+off.p[2]],
             v:posOnly?null:[st.v[0]+off.v[0],st.v[1]+off.v[1],st.v[2]+off.v[2]]};
 }
 /* Polish24: get() callers need position only; building the
  * velocity array (and its axis remap) per call was pure churn. */
 return posOnly?{p:[st.p[0],st.p[2],-st.p[1]],v:null}
   :{p:[st.p[0],st.p[2],-st.p[1]],v:[st.v[0],st.v[2],-st.v[1]]};
}
/* Centre-barycentre offset actually applied for a SPICE key, scene
 * axes km, or null (not a barycentre system / legacy not loaded). */
function centerOffset(key,ms){
 if(!CENTER_SYSTEMS[key]||!isSpiceKey(key))return null;
 const off=centerOffsetEcliptic(key,ms);
 return off?[off.p[0],off.p[2],-off.p[1]]:null;
}
function get(key,ms){const st=hermite(key,ms,true);return st?st.p:null;}
/* Position (km) + velocity (km/s), scene axes, or null when the
 * cache has no row for the epoch (caller uses its calculated
 * fallback, whose rate is then finite-differenced). */
function getState(key,ms){return hermite(key,ms);}

const loaded=()=>[...data.keys()].filter(k=>!/^voyager[12]$/.test(k)).length;
const voyagerLoaded=()=>[...data.keys()].filter(k=>/^voyager[12]$/.test(k)).length;
function report(){
 return {started,settled,legacyBodies:loaded(),voyagerBodies:voyagerLoaded(),
  spiceBodies:spiceData.size,
  source:spiceSource?'SPICE':'calculated / available cache',
  pinned:!!pinned};
}
window.UniverseEphemeris={get,getState,pin,release,pinnedInfo,start,flattenRows,residentBytes:()=>{let n=0;for(const v of data.values())n+=v.byteLength;for(const v of spiceData.values())n+=v.byteLength;return n;},started:()=>started,report,ttMinusClockSec,centerOffset,keplerArc,
 loaded,voyagerLoaded,spiceLoaded:()=>spiceData.size,spiceSource:()=>spiceSource};
})();
