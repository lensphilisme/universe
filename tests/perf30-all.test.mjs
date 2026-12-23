import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('benchmark gate passes only measured >=60fps stages',()=>{
 const ctx=vm.createContext({console});vm.runInContext(read('universe-benchmark.js'),ctx);
 /* deep-local-85: route gate requires every route stage measured
  * with >=minSamples samples; pad+seco alone no longer passes. */
 const route=['pad','eye-cycle','ascent','separation','seco'];
 const good=ctx.UniverseBenchmark.score(route.flatMap(stage=>[0,1,2].map(()=>({stage,fps:62,frameMs:16,calls:400,triangles:1e6,programs:120}))));
 assert.equal(good.pass,true);assert.equal(good.stages.pad.maxPrograms,120);
 assert.equal(good.missingStages.length,0);
 const partial=ctx.UniverseBenchmark.score([{stage:'pad',fps:62,frameMs:16},{stage:'seco',fps:61,frameMs:16.4}]);
 assert.equal(partial.pass,false,'unmeasured route stages cannot pass');
 assert.equal(partial.missingStages.join(','),'eye-cycle,ascent,separation');
 const bad=ctx.UniverseBenchmark.score([{stage:'pad',fps:15,frameMs:66}]);
 assert.equal(bad.pass,false);assert.equal(ctx.UniverseBenchmark.score([]).pass,false);});
test('corrective: site/detail tri caps and scan throttle removed, recorder fields kept',()=>{
 const s=read('universe-scene-lod.js');
 assert.match(s,/siteTriCap = budgetOpt\(opts\.siteTriCap, Infinity\)/); /* deep-local-101 NaN/negative cap cannot wedge reveals */
 assert.match(s,/detailTriCap = budgetOpt\(opts\.detailTriCap, Infinity\)/);
 assert.match(s,/function budgetOpt\(v, dflt\) \{ return \(v === Infinity \|\| \(isFinite\(v\) && v > 0\)\) \? v : dflt; \}/);
 assert.match(s,/scanInterval/,'warp-aware scan throttle (next batch)');
 assert.match(s,/siteVisibleTris/);});
test('corrective: both exhaust lights restored, no single-light sum',()=>{
 assert.ok(!read('app.js').includes('singleExhaust'));
 assert.match(read('app.js'),/g\.add\(exhaust,exhaust2\)/);
 assert.match(read('lunx-launch.js'),/L\.exhaust2\.intensity=100\*thrust2/);});
test('one stamp everywhere',()=>{
 assert.match(read('universe-build.js'),/2026-12-22-deep-local-184/);
 assert.ok(!read('index.html').includes('perf30-all-1'));});
