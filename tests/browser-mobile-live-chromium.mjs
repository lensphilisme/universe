import {chromium,devices} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='mobile-live-chromium-proof';mkdirSync(out,{recursive:true});
const report={browser:'Chromium / mobile emulation / SwiftShader',passes:[],errors:[],requests:[],crashes:[],samples:[]};
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2));
const server=spawn('python3',['-m','http.server','18767','--bind','127.0.0.1'],{stdio:'ignore'});
let browser,page,context,cdp,timer,activeRun='initial';
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18767/assets/models/v60-streaming-approved.json')).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const {defaultBrowserType,...phone}=devices['iPhone 13'];
 context=await browser.newContext({...phone,deviceScaleFactor:3});
 await context.addInitScript(()=>{
  Object.defineProperty(navigator,'deviceMemory',{get:()=>4,configurable:true});
  window.addEventListener('webglcontextlost',()=>{window.__gpuLost=true;},true);
 });
 page=await context.newPage();page.on('crash',()=>{report.crashes.push(activeRun);save();});page.on('pageerror',e=>{report.errors.push({run:activeRun,error:e.message});save();});
 page.on('request',r=>{if(r.url().includes('/assets/models/'))report.requests.push({run:activeRun,path:r.url().split('/assets/models/')[1]});});
 cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
 let sampling=false;
 timer=setInterval(async()=>{if(sampling||page.isClosed())return;sampling=true;try{const m=await cdp.send('Performance.getMetrics');report.samples.push({run:activeRun,t:Date.now(),metrics:Object.fromEntries(m.metrics.filter(x=>['JSHeapUsedSize','JSHeapTotalSize','Nodes','TaskDuration'].includes(x.name)).map(x=>[x.name,x.value]))});save();}catch{}finally{sampling=false;}},2000);
 for(const run of ['cold','cached']){
  activeRun=run;const start=Date.now();
  if(run==='cold')await page.goto('http://127.0.0.1:18767/',{waitUntil:'domcontentloaded',timeout:120000});
  else await page.reload({waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>!!window.UniverseEntry&&!!window.UniverseStatus,{},{timeout:120000});
  await page.click('#entryPickSimulation',{timeout:120000});
  await page.waitForFunction(()=>!!document.getElementById('launchProgressBar'),{},{timeout:120000});
  await page.waitForFunction(()=>['ready','error'].includes(document.getElementById('launchAssetGate')?.dataset.state),{},{timeout:600000});
  const result=await page.evaluate(()=>({state:document.getElementById('launchAssetGate').dataset.state,message:document.getElementById('launchAssetGateText').textContent,status:UniverseStatus(),metrics:LunxAssets.assetMetrics,contextLost:!!window.__gpuLost,canvas:[document.querySelector('canvas')?.width,document.querySelector('canvas')?.height]}));
  report.passes.push({run,elapsedMs:Date.now()-start,...result});save();
  assert.equal(result.state,'ready',result.message);assert.equal(result.status.assetMode,'partitioned');assert.equal(result.status.originalAssembly.ownedNodes,7014);assert.equal(result.status.clips,41);assert.equal(result.contextLost,false);
  assert.ok(!report.requests.some(r=>r.run===run&&r.path.startsWith('falcon-v60/')),'production must not fetch master');
  if(run==='cached'){assert.ok(!report.requests.some(r=>r.run===run&&/part-\d+\.bin(?:\.gz)?(?:\?|$)/.test(r.path)),'warm start must not redownload binary chunks');for(const kind of ['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60']){assert.equal(result.metrics[kind].networkBytes,0,kind);assert.equal(result.metrics[kind].cachedBytes,result.metrics[kind].bytes,kind);}}
  const idle=await page.evaluate(()=>{const s=UniverseStatus();return s.resourceResidency;});report.passes.at(-1).idle=idle;save();assert.ok(!idle.fluid?.pad&&!idle.fluid?.land,'no fluid allocation at idle');assert.deepEqual(idle.idleEffects,{flame:false,flame2:false,smoke:false,landingSmoke:false,deluge:false,legacyOpacity:0},'all combustion effects cold before ignition');
  const frame=result.status.clock.renderedFrames;
  await page.waitForFunction(frame=>UniverseStatus().clock.renderedFrames>=frame+5,frame,{timeout:180000});
  const benchmark=await page.evaluate(()=>UniverseMeasureFPS(5));report.passes.at(-1).benchmark=benchmark;save();
  console.log('Live mobile-emulated performance',run,JSON.stringify({fps:benchmark.fps,p95FrameMs:benchmark.p95FrameMs,frames:benchmark.frames,resolution:benchmark.resolution,renderResolutionScale:benchmark.renderResolutionScale,renderer:benchmark.renderer,surfaceRender:benchmark.surfaceRender,workload:benchmark.workload,padBatchStats:benchmark.padBatchStats,vehicleBatch:benchmark.vehicleBatch,firstFrameLatencyMs:benchmark.firstFrameLatencyMs,elapsedMs:benchmark.elapsedMs}));
  assert.ok(benchmark.frames>=3);assert.equal(await page.evaluate(()=>!!window.__gpuLost),false);
 }
 assert.deepEqual(report.crashes,[]);assert.deepEqual(report.errors,[]);
}catch(e){report.error=e.stack;throw e;}finally{clearInterval(timer);save();if(browser)await browser.close();server.kill();}
