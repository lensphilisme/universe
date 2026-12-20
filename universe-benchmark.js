/* Perf30 batch6 benchmark harness: pad->eye-cycle->SECO route gate.
   Pure scoring (no rendering): feed recorder snapshots / live samples,
   get per-stage fps/p95/calls/tris/programs and a 30fps gate verdict.
   Honest: gate passes only on measured samples, never headless counts.
   deep-local-85 audit: the old score passed on ONE pad sample (route
   stages eye-cycle/ascent/separation/seco never measured), passed
   with frameMs missing/negative (p95 null/-5), accepted a negative
   target, and threw on a '__proto__' stage name. The route gate now
   requires every route stage present with >=minSamples measured
   samples, each stage carrying real frame times; missing stages are
   named in the result instead of silently passing. */
(function(root){'use strict';
 const ROUTE=['pad','eye-cycle','ascent','separation','seco'];
 function pct(a,q){if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);
  /* Proper percentile index (ceil), matching the governor p95. */
  return b[Math.min(b.length-1,Math.max(0,Math.ceil(q*b.length)-1))];}
 function median(a){if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;
  return b.length%2?b[m]:(b[m-1]+b[m])/2;}
 function count(v){const n=Number(v);return Number.isFinite(n)&&n>0?n:0;}
 function score(samples,opts){opts=opts||{};
  const target=Number.isFinite(opts.targetFps)&&opts.targetFps>0?opts.targetFps:60;
  const minSamples=Number.isFinite(opts.minSamples)?Math.min(10000,Math.max(1,Math.floor(opts.minSamples))):3;
  const route=(Array.isArray(opts.route)&&opts.route.length?opts.route.map(String):ROUTE).slice(0,64);
  const by=Object.create(null);
  /* deep-local-98: unbounded samples/stages; spread-max threw
     RangeError at ~300k samples; '__proto__' stage set the
     prototype of a plain stages object and vanished. */
  let seenSamples=0;
  for(const s of Array.isArray(samples)?samples:[]){
   if(++seenSamples>200000)break;
   if(!s||typeof s!=='object')continue;
   const key=String(s.stage||'unknown');
   if(!by[key]&&Object.keys(by).length>=64)continue;
   (by[key]??=[]).push(s);}
  const stages=Object.create(null);let pass=true;
  for(const [stage,list] of Object.entries(by)){
   const fps=list.map(s=>s.fps).filter(v=>Number.isFinite(v)&&v>0),
    frame=list.map(s=>s.frameMs).filter(v=>Number.isFinite(v)&&v>0);
   const med=median(fps),p95=pct(frame,.95);
   /* A stage passes only on enough measured samples WITH frame
      times: fps alone (or one sample) is not a route verdict. */
   const ok=list.length>=minSamples&&fps.length>=minSamples&&frame.length>=minSamples&&
    med>=target&&p95<=1000/target*1.5;
   if(!ok)pass=false;
   let maxCalls=0,maxTriangles=0,maxPrograms=0;
   for(const s of list){maxCalls=Math.max(maxCalls,count(s.calls));
    maxTriangles=Math.max(maxTriangles,count(s.triangles));
    maxPrograms=Math.max(maxPrograms,count(s.programs));}
   stages[stage]={samples:list.length,medianFps:med,p95FrameMs:p95,
    maxCalls,maxTriangles,maxPrograms,pass:ok};}
  const missingStages=route.filter(stage=>!stages[stage]);
  return {targetFps:target,minSamples,stages,missingStages,
   pass:pass&&missingStages.length===0&&Object.keys(stages).length>0,
   route:[...route]};}
 root.UniverseBenchmark={score};
 if(typeof module!=='undefined')module.exports={score};
})(typeof window!=='undefined'?window:globalThis);
