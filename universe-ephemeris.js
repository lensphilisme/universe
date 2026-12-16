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
 * Once started, all three caches load together as before, with SPICE
 * initiated first (and marked high fetch priority) because get() prefers
 * it; the sequential legacy/Voyager loops yield a turn between bodies so
 * parsing 23 moon files cannot monopolise the main thread in one stretch.
 * Behaviour once loaded is unchanged, including SPICE landing atomically
 * (all bodies or none) and the per-cache error reporting below. */
(function(){'use strict';
const data=new Map(),base='assets/data/ephemeris/';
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
    if(res.ok){const d=await res.json();if(d.rows?.length>1)data.set(key,d.rows);}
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
   if(d.center===10&&d.rows?.length>1)data.set(key,d.rows);
   if(key==='voyager1')await yieldTurn();
  }
 }catch(e){/* silent, as before: Voyager falls back to its calculated position */}
}

async function loadSpice(){
 try{
  const r=await fetch('assets/data/spice/manifest.json',{priority:'high'});
  if(!r.ok)throw Error('SPICE dataset unavailable');
  const m=await r.json();
  const pairs=await Promise.all(Object.entries(m.bodies).map(async ([key,meta])=>{
   const res=await fetch('assets/data/spice/'+meta.file,{priority:'high'});
   if(!res.ok)throw Error(key);
   const d=await res.json();
   if(!Array.isArray(d.rows)||d.rows.length<2)throw Error(key);
   return [key,d.rows];
  }));
  // Atomic: the SPICE map and its source appear only once every body is in.
  for(const [key,rows] of pairs)spiceData.set(key,rows);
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
  await Promise.all([loadSpice(),loadLegacy(),loadVoyager()]);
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
function pin(){if(!pinned)pinned={spice:new Map(spiceData),legacy:new Map(data),source:spiceSource};start();return pinnedInfo();}
function release(){pinned=null;}
function pinnedInfo(){return pinned?{spiceBodies:pinned.spice.size,cachedBodies:pinned.legacy.size,source:pinned.source?'SPICE snapshot':'calculated / available cache snapshot'}:null;}

function hermite(key,ms){const rows=pinned?(pinned.spice.get(key)||pinned.legacy.get(key)):(spiceData.get(key)||data.get(key));if(!rows)return null;
 // UTC to TDB approximation (leap seconds plus TT offset; millisecond periodic TDB term ignored).
 const day=ms/86400000+69.184/86400,offset=row=>day-(row[0]-2440587.5);if(offset(rows[0])<0||offset(rows[rows.length-1])>0)return null;
 let lo=0,hi=rows.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(offset(rows[m])>=0)lo=m;else hi=m;}
 const a=rows[lo],b=rows[hi],t=offset(a)/(b[0]-a[0]),dt=(b[0]-a[0])*86400,h00=2*t*t*t-3*t*t+1,h10=t*t*t-2*t*t+t,h01=-2*t*t*t+3*t*t,h11=t*t*t-t*t;
 const p=[1,2,3].map(i=>h00*a[i]+h10*dt*a[i+3]+h01*b[i]+h11*dt*b[i+3]);
 /* Rate (M15): analytic derivative of the same Hermite cubic,
  * km/s — the ephemeris fallback previously carried position
  * only, so velocities came from finite differences of a
  * position-only source. dh/dt with t = tau/dt. */
 const d00=6*t*t-6*t,d10=3*t*t-4*t+1,d01=-6*t*t+6*t,d11=3*t*t-2*t;
 const v=[1,2,3].map(i=>(d00*a[i]+d01*b[i])/dt+d10*a[i+3]+d11*b[i+3]);
 return {p:[p[0],p[2],-p[1]],v:[v[0],v[2],-v[1]]};
}
function get(key,ms){const st=hermite(key,ms);return st?st.p:null;}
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
window.UniverseEphemeris={get,getState,pin,release,pinnedInfo,start,started:()=>started,report,
 loaded,voyagerLoaded,spiceLoaded:()=>spiceData.size,spiceSource:()=>spiceSource};
})();
