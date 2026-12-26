#!/usr/bin/env node
/* Flight telemetry summarizer: run.log (browser driver) and/or diag*.log (headless guidance).
   Extracts only what matters: stage transitions, wall vs sim time, Moon/Earth distance,
   fuel, dv used, margin (avail / predCapAvail / capture margin), fps, ctx loss, census.
   Usage:
     node tools/fast/telemetry.mjs moon214-return/run.log
     node tools/fast/telemetry.mjs moon218-tei/diag-m30-return-postfix2.log
     node tools/fast/telemetry.mjs --diff old/run.log new/run.log
     node tools/fast/telemetry.mjs --json run.log   |   --csv run.log   |   --every 50 run.log */
import fs from 'node:fs';
const args=process.argv.slice(2);let mode='text',every=0;const files=[];
for(let i=0;i<args.length;i++){const a=args[i];
 if(a==='--json')mode='json';else if(a==='--csv')mode='csv';else if(a==='--diff')mode='diff';
 else if(a==='--every')every=+args[++i];else files.push(a);}
const num=s=>s==null||s==='null'||s==='—'?null:+String(s).replace(/,/g,'');
function parse(file){const lines=fs.readFileSync(file,'utf8').split('\n');
 const rows=[],events=[],shots=[],census=[];let cfg=null,stamp=null;
 const push=r=>{if(r.phase||r.gp||r.moonKm!=null)rows.push(r);};
 for(const ln of lines){let m;
  if(m=ln.match(/^CFG (\{.*\})/)){try{cfg=JSON.parse(m[1]);}catch{}continue;}
  if(m=ln.match(/^(\d+)s GATE-READY stamp (\S+)/)){stamp=m[2];events.push({wall:+m[1],ev:'GATE-READY '+m[2]});continue;}
  if(m=ln.match(/^(\d+)s MOON-DIST (\d+) km gp (\S+) elapsedS (\d+) earthDist (\d+) fuel (\S+) dvUsed (\S+) fps (\S+)/)){
   push({wall:+m[1],gp:m[3],elapsedS:+m[4],moonKm:+m[2],earthKm:+m[5],fuelKg:num(m[6]),dvUsed:num(m[7]),fps:num(m[8])});continue;}
  if(m=ln.match(/^(\d+)s POLL (\S+) (.*?) mission (\{.*?\}) gp (\S*) md (\S+) fps (\S+) speed (\S+) ctx (\d+) heap (\S+)/)){
   let mis={};try{mis=JSON.parse(m[4]);}catch{}
   push({wall:+m[1],poll:m[2],phase:mis.phase,clock:mis.clock,alt:mis.alt,gp:m[5]||null,
    moonKm:num(m[6]),fps:num(m[7]),warp:num(m[8]),ctx:+m[9],heapMB:num(m[10])});continue;}
  if(m=ln.match(/^(\d+)s SIG ([^|]*)\| (\{.*?\}) \| g (null|\{.*\}) \| obs (null|\{.*?\}) \| fps (\S+) ctx (\d+)/)){
   let mis={},g=null,obs=null;try{mis=JSON.parse(m[3]);}catch{}try{g=JSON.parse(m[4]);}catch{}try{obs=JSON.parse(m[5]);}catch{}
   push({wall:+m[1],phase:mis.phase,clock:mis.clock,alt:mis.alt,gp:g?.phase||null,
    elapsedS:g?.elapsedS??null,moonKm:g?.moonDistKm??null,earthKm:g?.earthDistKm??null,
    fuelKg:g?.fuelKg??null,dvUsed:g?.usedDvMps??null,planeDeg:g?.planeDeg??null,
    obsAltKm:obs?.altKm??null,periKm:obs?.periKm??null,apoKm:obs?.apoKm??null,fps:num(m[6]),ctx:+m[7]});continue;}
  if(m=ln.match(/^CHECKPOINT-(\S+) (\{.*\})/)){try{const c=JSON.parse(m[2]);
   shots.push({tag:m[1],name:c.name,phase:c.phase,gp:c.guidance?.phase||null,moonKm:c.guidance?.moonDistKm??null,
    fuelKg:c.guidance?.fuelKg??null,fps:c.fps,ctx:c.ctx,census:c.census||null});}catch{}continue;}
  if(m=ln.match(/^CENSUS-(\S+) (\{.*\})/)){try{census.push({tag:m[1],...JSON.parse(m[2])});}catch{}continue;}
  if(m=ln.match(/^SHOT (\S+) (\d+)/)){events.push({ev:`SHOT ${m[1]} ${m[2]}B`});continue;}
  if(m=ln.match(/^(\d+)s (FAULT|IMPACT|EV-FAIL|SKIP|CLICK) ?(.*)/)){events.push({wall:+m[1],ev:m[2]+' '+m[3].slice(0,90)});continue;}
  /* headless diag: d81.53 -> final fuel=3568 dv=138 moonKm=377740 avail=862 phaseMissKm=.. predCapAvail=449 */
  if(m=ln.match(/^(?:\S+ )?d([\d.]+) -> (\S+) fuel[= ](\d+) dv[= ](\d+) moonKm[= ](\d+)(.*)/)){
   const kv={};for(const x of m[6].matchAll(/(\w+)=(-?[\d.]+)/g))kv[x[1]]=+x[2];
   push({simDay:+m[1],gp:m[2],fuelKg:+m[3],dvUsed:+m[4],moonKm:+m[5],avail:kv.avail??null,
    predCapAvail:kv.predCapAvail??null,phaseMissKm:kv.phaseMissKm??null,finalMissKm:kv.finalMissKm??null,
    margin:kv.avail!=null&&kv.predCapAvail!=null?kv.avail-kv.predCapAvail:null});continue;}
  if(m=ln.match(/^CAPTURE (\{.*\})/)){try{const c=JSON.parse(m[1]);
   events.push({ev:`CAPTURE day ${c.day?.toFixed(2)} fuel ${Math.round(c.fuel)} avail ${Math.round(c.avail)} `+
    `periKm ${Math.round(c.periKm)} apoKm ${Math.round(c.apoKm)} marginMps ${c.price?.marginMps?.toFixed(1)} `+
    `teiNeed ${c.price?.teiNeedMps?.toFixed(1)} feasible ${c.price?.feasible}`});}catch{}continue;}
  if(m=ln.match(/^(?:\S+ )?(SPLASH|IMPACT|END) d([\d.]+)(.*)/))events.push({ev:ln.slice(0,160)});
 }
 /* transitions: first row of each new gp/phase */
 const trans=[];let prev=null;
 for(const r of rows){const k=r.gp||r.phase;if(k&&k!==prev){trans.push(r);prev=k;}}
 const moonVals=rows.map(r=>r.moonKm).filter(v=>v!=null);
 const fpsVals=rows.map(r=>r.fps).filter(v=>v!=null).sort((a,b)=>a-b);
 const summary={file,stamp,cfg,rows:rows.length,transitions:trans.length,
  wallSpanS:rows.length&&rows[0].wall!=null?rows.at(-1).wall-rows[0].wall:null,
  minMoonKm:moonVals.length?Math.min(...moonVals):null,
  lastPhase:rows.at(-1)?.gp||rows.at(-1)?.phase||null,
  lastFuelKg:rows.filter(r=>r.fuelKg!=null).at(-1)?.fuelKg??null,
  minAvail:rows.map(r=>r.avail).filter(v=>v!=null).length?Math.min(...rows.map(r=>r.avail).filter(v=>v!=null)):null,
  minMargin:rows.map(r=>r.margin).filter(v=>v!=null).length?Math.min(...rows.map(r=>r.margin).filter(v=>v!=null)):null,
  maxCtx:Math.max(0,...rows.map(r=>r.ctx||0)),
  maxWiderMiB:census.length?Math.max(...census.map(c=>c.wider||0)):null,
  maxPrograms:census.length?Math.max(...census.map(c=>c.programs||0)):null,
  fpsMedian:fpsVals.length?fpsVals[Math.floor(fpsVals.length/2)]:null,
  fpsMin:fpsVals.length?fpsVals[0]:null};
 /* stuck: same gp + same moonKm across >=120 wall seconds */
 const stuck=[];let run=null;
 for(const r of rows){if(r.wall==null)continue;const k=(r.gp||r.phase)+'|'+r.moonKm;
  if(run&&run.k===k){run.to=r.wall;if(run.to-run.from>=120&&!run.reported){stuck.push({...run});run.reported=true;}}
  else run={k,from:r.wall,to:r.wall};}
 return{rows,trans,events,shots,census,summary,stuck};}
const fmtR=r=>[r.wall!=null?r.wall+'s':(r.simDay!=null?'d'+r.simDay:'-'),
 (r.gp||r.phase||'-').padEnd(26),r.clock||'',
 r.moonKm!=null?'moon '+r.moonKm+'km':'',r.earthKm!=null?'earth '+r.earthKm+'km':'',
 r.fuelKg!=null?'fuel '+r.fuelKg+'kg':'',r.dvUsed!=null?'dv '+r.dvUsed:'',
 r.avail!=null?'avail '+r.avail:'',r.margin!=null?'avail-predCap '+r.margin:'',
 r.planeDeg!=null?'plane '+r.planeDeg+'°':'',r.fps!=null?'fps '+r.fps:'',
 r.ctx?'CTX '+r.ctx:''].filter(Boolean).join(' ');
if(mode==='diff'){const[a,b]=files.map(parse);
 const first=t=>{const m=new Map();for(const r of t.trans){const k=r.gp||r.phase;if(!m.has(k))m.set(k,r);}return m;};
 const A=first(a),B=first(b);console.log('phase | wallA wallB dWall | simDayA simDayB | fuelA fuelB | moonKmA moonKmB');
 for(const k of new Set([...A.keys(),...B.keys()])){const x=A.get(k),y=B.get(k);
  console.log([k,x?.wall??'-',y?.wall??'-',x?.wall!=null&&y?.wall!=null?y.wall-x.wall:'-',
   x?.simDay??'-',y?.simDay??'-',x?.fuelKg??'-',y?.fuelKg??'-',x?.moonKm??'-',y?.moonKm??'-'].join(' | '));}
 console.log('A',JSON.stringify(a.summary));console.log('B',JSON.stringify(b.summary));process.exit(0);}
for(const f of files){const t=parse(f);
 if(mode==='json'){console.log(JSON.stringify({summary:t.summary,transitions:t.trans,events:t.events,shots:t.shots,stuck:t.stuck},null,1));continue;}
 if(mode==='csv'){const cols=['wall','simDay','gp','phase','clock','moonKm','earthKm','fuelKg','dvUsed','avail','margin','fps','ctx','heapMB'];
  console.log(cols.join(','));for(const r of t.rows)console.log(cols.map(c=>r[c]??'').join(','));continue;}
 console.log('==',f);console.log(JSON.stringify(t.summary));
 console.log('-- stage transitions');for(const r of t.trans)console.log(fmtR(r));
 if(every){console.log(`-- every ${every} rows`);t.rows.forEach((r,i)=>{if(i%every===0)console.log(fmtR(r));});}
 if(t.shots.length){console.log('-- checkpoints');for(const s of t.shots)
  console.log(s.tag,s.name,'gp',s.gp,'moonKm',s.moonKm,'fuel',s.fuelKg,'fps',s.fps,
   'ctx',JSON.stringify(s.ctx),'wider',s.census?.wider??'-','programs',s.census?.programs??'-');}
 if(t.stuck.length)console.log('-- STUCK (same phase+moonKm >=120s wall)',JSON.stringify(t.stuck));
 const ev=t.events.filter(e=>/FAULT|IMPACT|EV-FAIL|CAPTURE|SPLASH|END|GATE/.test(e.ev));
 if(ev.length){console.log('-- events');for(const e of ev)console.log((e.wall!=null?e.wall+'s ':'')+e.ev);}}
