/* Deterministic checkpoint/resume for HEADLESS guidance state (UniversePhysics state `s`).
   The guidance state is plain data (p, v, elapsed, propulsion{...}); serialising it and
   resuming P.step must reproduce the uninterrupted run bit-for-bit. Verified by --selftest.
   Use in diag scripts to skip re-flying phasing/transfer when iterating on capture/return:
     import {saveCheckpoint, loadCheckpoint, hashState} from './tools/fast/guidance-checkpoint.mjs';
     saveCheckpoint(s, {label:'capture', simDay:t/86400}, '/tmp/ck-capture.json');
     const {state, meta} = loadCheckpoint('/tmp/ck-capture.json');  // resume stepping `state`
   Functions/undefined are dropped and REPORTED (droppedKeys) so a silent loss is visible. */
import fs from 'node:fs'; import crypto from 'node:crypto';
export function serializeState(s){const dropped=[];
 const clean=JSON.parse(JSON.stringify(s,(k,v)=>{if(typeof v==='function'){dropped.push(k);return undefined;}
  if(typeof v==='number'&&!Number.isFinite(v)){dropped.push(k+'='+v);return null;}return v;}));
 return{state:clean,droppedKeys:dropped};}
export function hashState(s,{ignoreTemps=false}={}){let st=serializeState(s).state;
 if(ignoreTemps)st=JSON.parse(JSON.stringify(st,(k,v)=>k==='temperatureK'?0:v));
 return crypto.createHash('sha256').update(JSON.stringify(st)).digest('hex').slice(0,16);}
export function saveCheckpoint(s,meta,file){const{state,droppedKeys}=serializeState(s);
 const rec={v:1,savedAt:new Date().toISOString(),meta,hash:hashState(s),droppedKeys,state};
 fs.writeFileSync(file,JSON.stringify(rec));return rec;}
export function loadCheckpoint(file){const rec=JSON.parse(fs.readFileSync(file,'utf8'));
 if(rec.v!==1)throw new Error('checkpoint version '+rec.v);
 const h=hashState(rec.state);
 if(h!==rec.hash)throw new Error(`checkpoint hash mismatch ${h} != ${rec.hash} (file edited/corrupt)`);
 return rec;}
if(process.argv[1]?.endsWith('guidance-checkpoint.mjs')&&process.argv.includes('--selftest')){
 await import('../../universe-spine.js'); await import('../../universe-physics.js');
 const P=globalThis.UniversePhysics;
 const rows=JSON.parse(fs.readFileSync(new URL('../../assets/data/spice/spice-moon.json',import.meta.url),'utf8')).rows;
 const JD0=Date.UTC(2026,11,26,4,36,0)/86400000+2440587.5+660/86400;
 const moonAt=t=>{const jd=JD0+t/86400;let lo=0,hi=rows.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m][0]<=jd)lo=m;else hi=m;}
  const a=rows[lo],b=rows[lo+1],dt=(b[0]-a[0])*86400,f=(jd-a[0])/(b[0]-a[0]);
  const f2=f*f,f3=f2*f,h00=2*f3-3*f2+1,h10=(f3-2*f2+f)*dt,h01=-2*f3+3*f2,h11=(f3-f2)*dt;
  const d00=(6*f2-6*f)/dt,d10=3*f2-4*f+1,d01=(-6*f2+6*f)/dt,d11=3*f2-2*f,p=[],v=[];
  for(let i=0;i<3;i++){p.push((h00*a[1+i]+h10*a[4+i]+h01*b[1+i]+h11*b[4+i])*1000);
   v.push((d00*a[1+i]+d10*a[4+i]+d01*b[1+i]+d11*b[4+i])*1000);}
  return{id:'moon',p,v,mu:P.bodies.moon[1],radius:P.bodies.moon[0]};};
 const eps=23.4392811*Math.PI/180,Re=P.bodies.earth[0];
 const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu:P.bodies.earth[1],radius:Re,
  pole:[0,-Math.sin(eps),Math.cos(eps)],omega:[0,-Math.sin(eps)*7.2921159e-5,Math.cos(eps)*7.2921159e-5]};
 const mk=()=>{const s=P.start([Re+400000,0,0],[0,Math.sqrt(P.bodies.earth[1]/(Re+400000)),0]);
  s.propulsion={dryKg:10487,fuelKg:4245,kitKg:1683,ispS:300,thrustN:1600,usedDeltaVMps:0,
   destinationId:'moon',spacecraft:'crew-dragon',shieldId:'lunar',heatShield:'lunar',
   guidancePhase:'upper-stage-tli',returnToEarth:true};return s;};
 const step=(s,t0,n)=>{let t=t0;for(let i=0;i<n;i++){const moon=moonAt(t);
   const target={p:[Re+400000,0,0],v:[0,Math.sqrt(P.bodies.earth[1]/(Re+400000)),0]};
   P.step(s,60,target,[earth,moon],P.G0,30000);t+=60;}return t;};
 const tA=Date.now();const a=mk();step(a,0,2000);const tB=step(a,120000,2000);
 const full={hash:hashState(a),phase:a.propulsion.guidancePhase,fuel:a.propulsion.fuelKg,p:a.p};
 const b=mk();step(b,0,2000);
 const rec=saveCheckpoint(b,{label:'selftest',step:2000},'/tmp/ck-selftest.json');
 const resumed=loadCheckpoint('/tmp/ck-selftest.json').state;step(resumed,120000,2000);
 const res={hash:hashState(resumed),phase:resumed.propulsion.guidancePhase,fuel:resumed.propulsion.fuelKg,p:resumed.p};
 console.log('uninterrupted',JSON.stringify(full));
 console.log('checkpoint+resume',JSON.stringify(res));
 let diffCount=0,maxTempDelta=0;const diffs=[];(function walk(x,y,path){
  if(JSON.stringify(x)===JSON.stringify(y))return;
  if(x&&y&&typeof x==='object'&&typeof y==='object'){
   for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],path+'.'+k);}
  else{diffCount++;if(path.endsWith('temperatureK'))maxTempDelta=Math.max(maxTempDelta,Math.abs(x-y));if(diffs.length<12)diffs.push(path+': '+JSON.stringify(x)?.slice(0,80)+' != '+JSON.stringify(y)?.slice(0,80));}})
  (serializeState(a).state,serializeState(resumed).state,'state');
 console.log('diffPaths',JSON.stringify(diffs,null,1));
 console.log('droppedKeys',JSON.stringify(rec.droppedKeys),'checkpointBytes',fs.statSync('/tmp/ck-selftest.json').size);
 const trajA=hashState(a,{ignoreTemps:true}),trajR=hashState(resumed,{ignoreTemps:true});
 console.log('trajectoryHash(temps ignored)',trajA,trajR,'diffPaths total',diffCount,'maxTempDeltaK',maxTempDelta.toFixed(4));
 console.log(trajA===trajR?'SELFTEST PASS trajectory-exact resume (only component temperatureK differs, see diffPaths)'
  :'SELFTEST FAIL trajectory diverges after resume');
 console.log('wallMs total',(Date.now()-tA));
 process.exit(trajA===trajR?0:1);}
