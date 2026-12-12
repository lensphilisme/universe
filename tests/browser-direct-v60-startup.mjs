import {chromium,devices} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='direct-v60-startup-proof';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18766','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;const report={errors:[],requests:[]};
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18766')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const mobileLOD=process.env.V60_LOD_MOBILE==='1';
 const {defaultBrowserType,...phone}=devices['iPhone 13'];
 const context=await browser.newContext(mobileLOD?{...phone,viewport:{width:844,height:390},screen:{width:844,height:390},reducedMotion:'reduce'}:{viewport:{width:1386,height:780},deviceScaleFactor:1,reducedMotion:'reduce'});
 if(mobileLOD)await context.addInitScript(()=>{Object.defineProperty(navigator,'deviceMemory',{get:()=>4,configurable:true});});
 report.deviceProfile=mobileLOD?'iPhone 13 landscape emulation / Chromium SwiftShader':'desktop Chromium SwiftShader';
 context.on('request',r=>{if(r.url().includes('/assets/models/'))report.requests.push(r.url().split('/assets/models/')[1]);});
 async function newPage(){const p=await context.newPage();p.on('pageerror',e=>report.errors.push(e.message));return p;}
 let page=await newPage();
 const streaming=process.env.V60_PARTITION_QA==='1';
 const gpu=process.env.V60_GPU_QA==='1';assert.ok(!gpu||streaming,'GPU candidate QA requires partitions');
 const gpuParity=gpu&&process.env.V60_GPU_PARITY==='1';


 await page.goto('http://127.0.0.1:18766/'+(streaming?'?v60stream=1&startupqa=1':'?v60stream=0&startupqa=1')+(gpu?'&v60gpu=1&vehiclelod=0&vehiclebatch=0':'')+(gpuParity?'&assetparity=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseEntry&&window.UniverseStatus&&window.UniverseFreezeStartupQA,{},{timeout:120000,polling:250});
 if(gpuParity)await page.evaluate(()=>UniverseFreezeStartupQA());
 await page.route('**/assets/models/'+(gpu?'launchpad-gpu-candidate':'launchpad')+'/manifest.json',r=>r.fulfill({status:503,body:'test original pad failure'}));
 await page.click('#entryPickSimulation');
 await page.waitForFunction(()=>document.getElementById('launchAssetGate')?.dataset.state==='error',{},{timeout:180000});
 report.failed=await page.evaluate(()=>{
  const L=UniverseSurfGroup.userData.launch;let substituteMeshes=0;
  for(const g of [L.falcon,L.legacyTower,...L.legacyPad,...L.legacyLanding])g.traverse(o=>{if(o.isMesh){let p=o,exhaust=false;while(p){if(p===L.flame||p===L.flame2){exhaust=true;break;}p=p.parent;}if(!exhaust)substituteMeshes++;}});
  return {status:UniverseStatus(),entry:UniverseEntry.chosen,atmo:document.getElementById('atmoEntry').classList.contains('show'),ignitionDisabled:document.getElementById('lcIgnite').disabled,substituteMeshes};
 });
 assert.equal(report.failed.entry,'simulation');assert.equal(report.failed.atmo,false);
 assert.equal(report.failed.ignitionDisabled,true);assert.equal(report.failed.status.model,false);assert.equal(report.failed.substituteMeshes,0);
 await page.evaluate(()=>UniverseFreezeStartupQA());
 // The failure overlay is supplementary evidence; the state assertions above
 // remain mandatory. Avoid failing the actual asset gate on compositor stalls.
 try{await page.screenshot({path:out+'/original-load-failure.png',timeout:15000});}catch(e){report.failureOverlayScreenshotError=e.message;}
 await page.unroute('**/assets/models/'+(gpu?'launchpad-gpu-candidate':'launchpad')+'/manifest.json');
 await page.click('#launchAssetRetry');
 await page.waitForFunction(()=>{const s=UniverseStatus();return s.launch&&s.model&&s.pad&&!s.assetLoading&&!s.assetError&&document.getElementById('launchAssetGate')?.dataset.state==='loading';},{},{timeout:600000});
 report.ready=await page.evaluate(()=>{const L=UniverseSurfGroup.userData.launch;return {status:UniverseStatus(),gate:document.getElementById('launchAssetGate').dataset.state,atmo:document.getElementById('atmoEntry').classList.contains('show'),visible:L.lunxRoot.visible,ignitionDisabled:document.getElementById('lcIgnite').disabled,animations:L.model.clips};});
 assert.equal(report.ready.status.assetVariant,'falcon-v60');
 assert.equal(report.ready.status.surface,'earth');
 assert.equal(report.ready.visible,true);assert.equal(report.ready.atmo,false);assert.equal(report.ready.ignitionDisabled,false);
 assert.ok(report.ready.status.originalAssembly.towerMeshes>0);
 if(streaming){
  assert.equal(report.ready.status.assetMode,gpu?'partitioned-gpu-candidate':'partitioned');
  assert.equal(report.ready.status.originalAssembly.ownedNodes,7014);
  assert.equal(report.ready.animations.length,41);
  for(const id of ['site','booster','upper'])assert.ok(report.requests.includes('lunx-'+id+'-v60'+(gpu?'-gpu-candidate':'')+'/manifest.json'));
  assert.ok(!report.requests.some(p=>p.startsWith('falcon-v60/')));
 }else{
  assert.equal(report.ready.status.assetMode,'master');
  assert.ok(report.ready.animations.length>=42);
  assert.ok(report.requests.includes('falcon-v60/manifest.json'));
 }
 assert.ok(!report.requests.some(p=>/^falcon-v60-(runtime|mobile|compressed)\//.test(p)));
 if(gpu){
  report.gpuCandidates=await page.evaluate(()=>{
   const L=UniverseSurfGroup.userData.launch,compressed=new Set(),textures=new Set();
   for(const root of [L.lunxRoot,L.importedPad])root.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)for(const t of Object.values(m))if(t?.isTexture){textures.add(t.uuid);if(t.isCompressedTexture)compressed.add(t.uuid);}});
   return {compressedTextures:compressed.size,totalTextures:textures.size,assemblies:L.assetAssemblies,metrics:LunxAssets.assetMetrics};
  });
  assert.ok(report.gpuCandidates.compressedTextures>0,'No compressed textures in assembled scene');
  for(const part of report.gpuCandidates.assemblies){assert.ok(part.kind.endsWith('-gpu-candidate'));assert.notEqual(part.loadedSHA256,part.sha256);}
  for(const kind of ['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60'])assert.ok(report.gpuCandidates.metrics[kind+'-gpu-candidate']?.bytes>0);
  console.log('Assembled GPU candidate runtime',JSON.stringify(report.gpuCandidates));
 }
 // Render once through the real app camera instead of racing continuous
 // software-rendered frames during Playwright's compositor screenshot.
 const frame=await page.evaluate(()=>UniverseStartupFrameQA());
 assert.ok(frame.png.startsWith('data:image/png;base64,'));
 assert.ok(frame.width>0&&frame.height>0);
 const png=Buffer.from(frame.png.split(',')[1],'base64');assert.ok(png.length>10000,'Native frame is not blank');
 writeFileSync(out+'/direct-original-v60-780p.png',png);
 report.nativeFrame={width:frame.width,height:frame.height,renderPerformance:frame.status.renderPerformance,bytes:png.length};
 await page.waitForFunction(()=>document.getElementById('launchAssetGate')?.dataset.state==='ready',{},{timeout:120000});
 if(streaming){report.streamedClips=report.ready.animations;for(const name of ['V26_Crew_access_arm_retract','V26_First_stage_separation','V26_Landing_leg_deployment','V26_Dragon_hatch_open_close','V26_Parachute_compartment_and_deployment'])assert.ok(report.streamedClips.includes(name),name);}
 if(streaming&&process.env.V60_CACHE_QA==='1'){
  const restoreStart=report.requests.length;
  report.liveAssemblyReload=await page.evaluate(()=>UniverseSurfGroup.userData.launch.model.qaStreamCycle());
  assert.ok(report.liveAssemblyReload.evicted.coldGeometries>0);
  assert.equal(report.liveAssemblyReload.restored.coldGeometries,0);
  assert.equal(report.liveAssemblyReload.restored.coldImages,0);
  assert.ok(report.liveAssemblyReload.verifiedGeometrySamples>0);
  assert.ok(report.liveAssemblyReload.restored.cacheBytesRead>0);
  report.upperStageReload=await page.evaluate(()=>UniverseSurfGroup.userData.launch.model.qaStreamCycle('upper'));
  assert.ok(report.upperStageReload.evicted.evicted>report.upperStageReload.before.evicted);
  assert.equal(report.upperStageReload.restored.coldGeometries,0);
  assert.equal(report.upperStageReload.restored.coldImages,0);
  assert.ok(report.upperStageReload.protectedGeometryCount>0);
  assert.ok(report.upperStageReload.verifiedGeometrySamples>0);
  assert.ok(report.upperStageReload.restored.cacheBytesRead>report.upperStageReload.before.cacheBytesRead);
  if(gpu){
   for(const proof of [report.liveAssemblyReload,report.upperStageReload]){
    assert.ok(proof.restored.fullAssemblyRestores>proof.before.fullAssemblyRestores,'Must restore the verified derivative representation');
    assert.equal(proof.restored.rangeRestores,proof.before.rangeRestores,'Original byte offsets cannot address compressed resources');
    assert.equal(proof.restored.failures,proof.before.failures,'Compressed restoration must not fall back or retry');
   }
   assert.ok(!report.requests.slice(restoreStart).some(p=>/part-\d+\.bin(?:\.gz)?(?:\?|$)/.test(p)),'Compressed in-flight restoration must reuse cached bytes');
   const mipProofs=[report.liveAssemblyReload,report.upperStageReload];
   assert.ok(mipProofs.some(p=>p.verifiedCompressedTextures>0),'No actual compressed mip payload was evicted and verified');
   const finalMip=mipProofs.at(-1).restored;
   assert.ok(finalMip.compressedBytesReleased>0);
   assert.equal(finalMip.compressedEvicted,finalMip.compressedRestored,'All cold compressed mip sources must be restored');
   console.log('Compressed assembly restoration',JSON.stringify({booster:report.liveAssemblyReload,upper:report.upperStageReload}));
  }
 }
 if(process.env.V60_CACHE_QA==='1'){
  const kinds=['launchpad',...(streaming?['lunx-site-v60','lunx-booster-v60','lunx-upper-v60']:['falcon-v60'])].map(k=>gpu?k+'-gpu-candidate':k);
  const start=report.requests.length,relaunchStarted=performance.now();
  // A cache-only read is insufficient: exercise the real entry, parser,
  // assembly and first-frame readiness after a fresh page navigation.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.UniverseEntry&&window.UniverseStatus&&window.UniverseFreezeStartupQA,{},{timeout:180000,polling:250});
  await page.evaluate(()=>UniverseFreezeStartupQA());
  await page.click('#entryPickSimulation');
  await page.waitForFunction(()=>{const s=UniverseStatus();return !!s.assetError||(s.launch&&s.model&&s.pad&&!s.assetLoading);},{},{timeout:600000});
  report.relaunch=await page.evaluate(kinds=>({status:UniverseStatus(),cache:Object.fromEntries(kinds.map(k=>[k,LunxAssets.assetMetrics[k]]))}),kinds);
  assert.equal(report.relaunch.status.assetError,null);
  assert.equal(report.relaunch.status.assetMode,report.ready.status.assetMode);
  assert.equal(report.relaunch.status.clips,report.ready.animations.length);
  for(const kind of kinds){const m=report.relaunch.cache[kind];assert.ok(m&&m.bytes>0,kind+' loaded on relaunch');assert.equal(m.cachedBytes,m.bytes,kind+' retained across refresh');assert.equal(m.networkBytes,0,kind+' no binary redownload');}
  assert.ok(!report.requests.slice(start).some(p=>/part-\d+\.bin(?:\.gz)?(?:\?|$)/.test(p)),'no binary requests after refresh');
  const secondFrame=await page.evaluate(()=>UniverseStartupFrameQA());
  const secondPNG=Buffer.from(secondFrame.png.split(',')[1],'base64');
  assert.ok(secondPNG.length>10000,'Cached launch frame is not blank');
  writeFileSync(out+'/cached-relaunch-780p.png',secondPNG);
  await page.waitForFunction(()=>document.getElementById('launchAssetGate')?.dataset.state==='ready',{},{timeout:120000});
  report.relaunch.elapsedMs=performance.now()-relaunchStarted;
  report.relaunch.frame={width:secondFrame.width,height:secondFrame.height,bytes:secondPNG.length,renderPerformance:secondFrame.status.renderPerformance};
 }
 if(gpuParity){
  // Freeze identical physical time and camera poses across independent
  // original/derivative scene loads. A second original load is a control.
  const views=['wide','engine','dragon'],captures={};
  async function captureSet(label){
   // The first frame starts loading the globe. A cached relaunch and a
   // fresh control can otherwise capture different skies over the pad.
   await page.waitForFunction(()=>{
    const earth=window.UniverseSurfGroup?.userData?.launch?.continuous;
    return earth?.ready&&!!earth.atmosphere&&!!earth.clouds?.material?.alphaMap;
   },null,{timeout:120000,polling:200});
   await page.evaluate(async()=>{await window.UniverseEphemeris.start();});
   const frames={};
   for(const view of views){
    const f=await page.evaluate(v=>UniverseAssetParityFrameQA(v),view);
    assert.ok(f.render?.passes?.some(p=>p.name==='atmosphere'&&p.calls>0),label+' '+view+' missing atmosphere pass');
    const {png,...metadata}=f;
    writeFileSync(out+'/'+label+'-'+view+'.png',Buffer.from(png.split(',')[1],'base64'));
    frames[view]={...metadata,png};
   }
   captures[label]=frames;
  }
  await captureSet('gpu');
  for(const label of ['original','original-repeat']){
   await page.close();page=await newPage();
   await page.goto('http://127.0.0.1:18766/?v60stream=1&startupqa=1&vehiclelod=0&vehiclebatch=0&assetparity=1&control='+label,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.UniverseEntry&&window.UniverseStatus&&window.UniverseFreezeStartupQA,{},{timeout:180000,polling:250});
   await page.evaluate(()=>UniverseFreezeStartupQA());
   await page.click('#entryPickSimulation');
   await page.waitForFunction(()=>{const s=UniverseStatus();return !!s.assetError||(s.launch&&s.model&&s.pad&&!s.assetLoading);},{},{timeout:600000});
   const s=await page.evaluate(()=>UniverseStatus());assert.equal(s.assetError,null);assert.equal(s.assetMode,'partitioned');
   await page.evaluate(()=>UniverseStartupFrameQA());
   await page.waitForFunction(()=>document.getElementById('launchAssetGate')?.dataset.state==='ready',{},{timeout:120000});
   await captureSet(label);
  }
  report.gpuVisualParity={views:{},method:'Original / compressed production WebGL, fixed time and camera; repeat original load control'};
  for(const view of views){
   const a=captures.original[view],b=captures.gpu[view],c=captures['original-repeat'][view];
   for(const f of [b,c]){assert.equal(f.width,a.width);assert.equal(f.height,a.height);assert.equal(f.date,a.date);assert.deepEqual(f.camera,a.camera);assert.deepEqual(f.orientation,a.orientation);}
   const parity=await page.evaluate(async images=>{
    async function decode(src){const im=await createImageBitmap(await (await fetch(src)).blob());const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);im.close();return ctx.getImageData(0,0,canvas.width,canvas.height).data;}
    const [a,b,c]=await Promise.all(images.map(decode));
    function diff(x,y){let squared=0,large=0;for(let i=0;i<x.length;i++){if(i%4===3)continue;const d=Math.abs(x[i]-y[i]);squared+=d*d;if(d>16)large++;}const n=x.length*3/4,rmse=Math.sqrt(squared/n);return {rmse,psnr:rmse?20*Math.log10(255/rmse):99,largeErrorFraction:large/n};}
    return {compressed:diff(a,b),baselineRepeat:diff(a,c)};
   },[a.png,b.png,c.png]);
   report.gpuVisualParity.views[view]={parity,dimensions:[a.width,a.height],date:a.date,camera:a.camera};
  }
  writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2));
  console.log('Assembled GPU native visual parity',JSON.stringify(report.gpuVisualParity));
  for(const [view,{parity}] of Object.entries(report.gpuVisualParity.views)){
   assert.ok(parity.baselineRepeat.rmse<=2&&parity.baselineRepeat.largeErrorFraction<=.005,view+' original control unstable');
   assert.ok(parity.compressed.rmse<=Math.max(2,parity.baselineRepeat.rmse+.5)&&parity.compressed.largeErrorFraction<=Math.max(.005,parity.baselineRepeat.largeErrorFraction+.002),view+' compressed visual parity failed');
  }
 }
 if(process.env.V60_BATCH_QA==='1'){
  // Same camera, frozen simulation, production draw path; repeat the
  // baseline to detect environmental/shadow changes unrelated to batching.
  const captures=await page.evaluate(()=>UniverseVehicleBatchComparisonQA());
  for(const [i,name] of ['baseline','batched','baseline-repeat'].entries())writeFileSync(out+'/'+name+'-780p.png',Buffer.from(captures[i].png.split(',')[1],'base64'));
  const [a,b,c]=captures;
  assert.equal(a.width,b.width);assert.equal(a.height,b.height);assert.equal(a.width,c.width);assert.equal(a.height,c.height);
  const parity=await page.evaluate(async images=>{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
   async function decode(src){const im=await createImageBitmap(await (await fetch(src)).blob());canvas.width=im.width;canvas.height=im.height;ctx.drawImage(im,0,0);im.close();return ctx.getImageData(0,0,canvas.width,canvas.height).data;}
   const [a,b,c]=await Promise.all(images.map(decode));
   function diff(x,y){let squared=0,large=0;for(let i=0;i<x.length;i++){if(i%4===3)continue;const d=Math.abs(x[i]-y[i]);squared+=d*d;if(d>16)large++;}const n=x.length*3/4;return {rmse:Math.sqrt(squared/n),largeErrorFraction:large/n};}
   return {batched:diff(a,b),baselineRepeat:diff(a,c)};
  },captures.map(x=>x.png));
  const stats=captures.map((f,i)=>({mode:['baseline','batched','baseline-repeat'][i],surface:f.status.surfaceRender,batch:f.batch,width:f.width,height:f.height}));
  report.batchComparison={stats,parity,note:'Frozen native WebGL frame comparison; CPU submission timing, not a GPU FPS benchmark.'};
  writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2));
  console.log('Frozen native vehicle batch comparison',JSON.stringify(report.batchComparison));
  assert.ok(b.batch?.active>0,'No active spacecraft draw batches in measured frame');
  const repeat=parity.baselineRepeat,batched=parity.batched;
  assert.ok(repeat.rmse<=2&&repeat.largeErrorFraction<=.005,'Baseline frame is not stable enough for visual comparison');
  assert.ok(batched.rmse<=Math.max(2,repeat.rmse+.5)&&batched.largeErrorFraction<=Math.max(.005,repeat.largeErrorFraction+.002),'Instanced visual parity failed');
 }
 if(process.env.V60_LOD_QA==='1'){
  const proof=await page.evaluate(()=>UniverseVehicleLODComparisonQA());
  const captures=proof.captures;
  for(const [i,name] of ['lod-original','lod-optimized','lod-original-repeat'].entries())writeFileSync(out+'/'+name+'-780p.png',Buffer.from(captures[i].png.split(',')[1],'base64'));
  const [a,b,c]=captures;
  const parity=await page.evaluate(async images=>{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
   async function decode(src){const im=await createImageBitmap(await (await fetch(src)).blob());canvas.width=im.width;canvas.height=im.height;ctx.drawImage(im,0,0);im.close();return ctx.getImageData(0,0,canvas.width,canvas.height).data;}
   const [a,b,c]=await Promise.all(images.map(decode));
   function diff(x,y){let squared=0,large=0;for(let i=0;i<x.length;i++){if(i%4===3)continue;const d=Math.abs(x[i]-y[i]);squared+=d*d;if(d>16)large++;}const n=x.length*3/4;return {rmse:Math.sqrt(squared/n),largeErrorFraction:large/n};}
   return {optimized:diff(a,b),baselineRepeat:diff(a,c)};
  },captures.map(x=>x.png));
  const stats=captures.map((f,i)=>({mode:['original','optimized','original-repeat'][i],surface:f.status.surfaceRender,lod:f.lod,width:f.width,height:f.height}));
  const baseline=a.status.surfaceRender?.triangles,optimized=b.status.surfaceRender?.triangles;
  report.vehicleLODComparison={stats,parity,warmup:proof.warmup,originalsRestored:proof.originalsRestored,savedRenderedTriangles:baseline-optimized,note:'Native production WebGL A/B/A; renderer triangle counts, not GPU FPS.'};
  writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2));
  console.log('Native vehicle LOD comparison',JSON.stringify(report.vehicleLODComparison));
  assert.equal(a.width,b.width);assert.equal(a.height,b.height);assert.equal(a.width,c.width);assert.equal(a.height,c.height);
  assert.equal(proof.originalsRestored,true,'Every original mesh geometry must be restored');
  assert.ok(b.lod?.active>0&&b.lod.savedTriangles>0,'No active reduced vehicle geometry');
  assert.ok(b.lod.bytes<=b.lod.maxBytes,'Derived index budget exceeded');
  if(mobileLOD)assert.equal(b.lod.maxBytes,4*1024*1024,'Constrained device must use mobile index budget');
  assert.ok(Number.isFinite(baseline)&&Number.isFinite(optimized)&&optimized<baseline,'Renderer must submit fewer triangles');
  assert.ok(parity.baselineRepeat.rmse<=2&&parity.baselineRepeat.largeErrorFraction<=.005,'Original baseline unstable');
  assert.ok(parity.optimized.rmse<=Math.max(2,parity.baselineRepeat.rmse+.5)&&parity.optimized.largeErrorFraction<=Math.max(.005,parity.baselineRepeat.largeErrorFraction+.002),'Reduced geometry visual parity failed');
 }
 assert.deepEqual(report.errors,[]);
}catch(e){report.error=e.stack;throw e;}finally{writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2));if(browser)await browser.close();server.kill();}
