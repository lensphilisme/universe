/* root292 Moon mission planner worker (Simulation only, registered
 * in tools/build-entries.mjs DYNAMIC_SCRIPTS; Observation never
 * loads it). planMoonMission291 flies the cloned state through the
 * same guidance the flight flies — a full-mission integration
 * (root293 adaptive post-capture polling: ~5 s headless wall
 * at the root291 SPICE fixture, ~3-17 s synthetic direct/
 * bad-plane, geometry-dependent), so it must never
 * run on the UI thread. root294: planner is anytime — exact
 * search sampling first, cadences coarsened (warned in plan)
 * only past 10/25/45% of the wall budget, so a starved TEI
 * window closes instead of returning incomplete at budget.
 * One plan per message; the caller cancels
 * by terminating this worker (a busy worker cannot read a cancel
 * message) and respawning. Warnings only: a plan result never
 * blocks Launch/Hold/Go.
 * root303: the planner Moon is now the same SPICE ephemeris the
 * flight integrates (assets/data/spice/spice-moon.json, DE440s,
 * Earth-relative ECLIPJ2000 hourly rows, cubic Hermite exactly
 * as universe-ephemeris.js), fetched once per worker life.
 * Before root303 the planner propagated a two-body Kepler Moon
 * from the epoch state: measured against SPICE on the root302
 * epoch that Moon is 63 km off at day 1, 2,504 km at capture
 * (day 6, the size of the 3,000 km B-plane aim itself) and
 * 59,974 km by day 18, while flown guidance searches re-anchor
 * their Kepler predictor to the SPICE Moon at every search.
 * Planner guidance searches still Kepler-predict from the
 * current state, exactly as flown. Fetch/coverage failure
 * falls back to the labelled Kepler predictor, never an error.
 * App frame is [ecliptic x, ecliptic z, -ecliptic y]. */
const revision=self.location?.search||'';
importScripts(...['universe-spine.js','universe-plumes.js','universe-entry-aero.js','universe-components.js','universe-physics.js','universe-guidance.js'].map(path=>path+revision)); /* same load order as shell/flight worker; guidance registers planMoonMission291 into UniversePhysics */
let _spiceRows303=null,_spicePromise303=null;
function _loadSpice303(){
 if(_spiceRows303)return Promise.resolve(_spiceRows303);
 if(!_spicePromise303){
  _spicePromise303=fetch(new URL(
   'assets/data/spice/spice-moon.json'+revision,
   self.location.href))
   .then(r=>{if(!r.ok)throw Error('spice-moon '+r.status);
    return r.json();})
   .then(j=>{_spiceRows303=j.rows;return _spiceRows303;})
   .catch(()=>null); /* labelled Kepler fallback in guidance */
 }
 return _spicePromise303;}
/* SPICE Moon state (app frame, m, m/s) at epochMs+(t-elapsed0),
 * or null outside row coverage. TT-UTC 69.184 s (2026 leap
 * table, universe-ephemeris.js ttMinusClockSec). */
function _spiceMoonAt303(rows,epochMs,elapsed0){
 const jdOf=t=>(epochMs+(t-elapsed0)*1000)/86400000+
  2440587.5+69.184/86400;
 return t=>{
  const jd=jdOf(t);
  if(!(jd>=rows[0][0]&&jd<=rows[rows.length-1][0]))return null;
  let lo=0,hi=rows.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;
   if(rows[m][0]<=jd)lo=m;else hi=m;}
  const a=rows[lo],b=rows[lo+1],dt=(b[0]-a[0])*86400,
   f=(jd-a[0])/(b[0]-a[0]),f2=f*f,f3=f2*f;
  const h00=2*f3-3*f2+1,h10=(f3-2*f2+f)*dt,
   h01=-2*f3+3*f2,h11=(f3-f2)*dt;
  const d00=(6*f2-6*f)/dt,d10=3*f2-4*f+1,
   d01=(-6*f2+6*f)/dt,d11=3*f2-2*f;
  const p=[],v=[];
  for(let i=0;i<3;i++){
   p.push((h00*a[1+i]+h10*a[4+i]+h01*b[1+i]+h11*b[4+i])*1000);
   v.push((d00*a[1+i]+d10*a[4+i]+d01*b[1+i]+d11*b[4+i])*1000);}
  return{id:'moon',p:[p[0],p[2],-p[1]],v:[v[0],v[2],-v[1]]};};}
function _run303(m,rows){
 const input=m.input,opts={maxWallMs:100000,...(m.opts||{})};
 /* root293: honest wall budget inside the planner so a slow
  * device/geometry returns an incomplete-plan warning line
  * instead of hanging to the UI timeout (120 s in app.js) */
 if(rows&&input&&Number.isFinite(input.epochMs)&&
    input.state&&input.earth){
  const elapsed0=Number.isFinite(input.state.elapsed)?
   input.state.elapsed:0;
  const moonAt=_spiceMoonAt303(rows,input.epochMs,elapsed0);
  const horizonS=(opts.horizonDays||90)*86400;
  const m0=moonAt(elapsed0),mEnd=moonAt(elapsed0+horizonS);
  if(m0&&mEnd){
   /* Anchor the input Moon on the same ephemeris state the
    * flight starts from; Earth-centred planner frame, so the
    * Earth-relative SPICE vector is the planner Moon state. */
   input.moon={id:'moon',
    p:[m0.p[0]+input.earth.p[0],m0.p[1]+input.earth.p[1],
     m0.p[2]+input.earth.p[2]],
    v:[m0.v[0]+(input.earth.v||[0,0,0])[0],
     m0.v[1]+(input.earth.v||[0,0,0])[1],
     m0.v[2]+(input.earth.v||[0,0,0])[2]]};
   input.moonAt=t=>{const mm=moonAt(t);return mm?{id:'moon',
    p:[mm.p[0]+input.earth.p[0],mm.p[1]+input.earth.p[1],
     mm.p[2]+input.earth.p[2]],
    v:[mm.v[0]+(input.earth.v||[0,0,0])[0],
     mm.v[1]+(input.earth.v||[0,0,0])[1],
     mm.v[2]+(input.earth.v||[0,0,0])[2]]}:null;};
   input.moonModelLabel='spice-ephemeris (same Moon as flight)';
  }
 }
 const plan=self.UniversePhysics.planMoonMission291(input,opts);
 self.postMessage({type:'plan-result',id:m.id,plan});}
self.onmessage=({data:m})=>{try{
 if(!m||typeof m!=='object'||m.type!=='plan')
  throw Error('Planner worker bad message');
 if(typeof fetch==='function'&&self.location&&
    /^https?:$/.test(self.location.protocol||'')){
  _loadSpice303().then(rows=>{try{_run303(m,rows);}
   catch(e){self.postMessage({type:'plan-error',id:m&&m.id,
    error:String(e&&e.message||e)});}});
 }else _run303(m,null); /* headless/no-fetch: labelled Kepler */
}catch(e){
 self.postMessage({type:'plan-error',id:m&&m.id,
  error:String(e&&e.message||e)});
}};
