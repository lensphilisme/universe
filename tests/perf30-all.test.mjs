import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('benchmark gate passes only measured >=30fps stages',()=>{
 const ctx=vm.createContext({console});vm.runInContext(read('universe-benchmark.js'),ctx);
 const good=ctx.UniverseBenchmark.score([{stage:'pad',fps:32,frameMs:30,calls:400,triangles:1e6,programs:120},{stage:'seco',fps:31,frameMs:32}]);
 assert.equal(good.pass,true);assert.equal(good.stages.pad.maxPrograms,120);
 const bad=ctx.UniverseBenchmark.score([{stage:'pad',fps:15,frameMs:66}]);
 assert.equal(bad.pass,false);assert.equal(ctx.UniverseBenchmark.score([]).pass,false);});
test('site/detail tri caps + scan throttle pinned',()=>{
 const s=read('universe-scene-lod.js');
 assert.match(s,/siteTriCap.*700000/);assert.match(s,/detailTriCap.*500000/);
 assert.match(s,/scansSkipped/);assert.match(s,/siteVisibleTris/);});
test('single exhaust light constrained, summed intensity',()=>{
 assert.match(read('app.js'),/singleExhaust/);
 assert.match(read('lunx-launch.js'),/singleExhaust\?100\*thrust2/);});
test('one stamp everywhere',()=>{
 assert.match(read('universe-build.js'),/2026-12-15-perf30-all-1/);
 assert.ok(!read('index.html').includes('perf30-batch1'));});
