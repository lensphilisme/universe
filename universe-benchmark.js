/* Perf30 batch6 benchmark harness: pad->eye-cycle->SECO route gate.
   Pure scoring (no rendering): feed recorder snapshots / live samples,
   get per-stage fps/p95/calls/tris/programs and a 30fps gate verdict.
   Honest: gate passes only on measured samples, never headless counts. */
(function(root){'use strict';
 function pct(a,q){if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(q*b.length))];}
 function score(samples,opts){opts=opts||{};const target=opts.targetFps||30;
  const by={};for(const s of samples||[]){(by[s.stage||'unknown']??=[]).push(s);}
  const stages={};let pass=true;
  for(const [stage,list] of Object.entries(by)){
   const fps=list.map(s=>s.fps).filter(Number.isFinite),frame=list.map(s=>s.frameMs).filter(Number.isFinite);
   const med=pct(fps,.5),p95=pct(frame,.95);
   const ok=fps.length>0&&med>=target&&(p95==null||p95<=1000/target*1.5);
   if(!ok)pass=false;
   stages[stage]={samples:list.length,medianFps:med,p95FrameMs:p95,
    maxCalls:Math.max(0,...list.map(s=>s.calls||0)),maxTriangles:Math.max(0,...list.map(s=>s.triangles||0)),
    maxPrograms:Math.max(0,...list.map(s=>s.programs||0)),pass:ok};}
  return {targetFps:target,stages,pass:pass&&Object.keys(stages).length>0,
   route:['pad','eye-cycle','ascent','separation','seco']};}
 root.UniverseBenchmark={score};
 if(typeof module!=='undefined')module.exports={score};
})(typeof window!=='undefined'?window:globalThis);
