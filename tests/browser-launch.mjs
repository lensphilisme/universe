import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {existsSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18765')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const site=process.env.UNIVERSE_SITE_QA==='1';const deep=process.env.UNIVERSE_DEEP_QA==='1';const compressed=existsSync('assets/models/falcon-v60-compressed/manifest.json');const earth=process.env.UNIVERSE_EARTH_QA==='1';const master=process.env.UNIVERSE_4K_QA==='1';const mobile=process.env.UNIVERSE_MOBILE_QA==='1';if(mobile)assert.ok(existsSync('assets/models/falcon-v60-mobile/manifest.json'),'published mobile asset');const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('browser:',m.text().slice(0,400));});
 await page.goto('http://127.0.0.1:18765/'+(deep?'?launchqa=1&v60='+ (master?'master':mobile?'mobile':compressed?'compressed':'runtime')+'&v60batch=1'+(earth?'&realearth=1':''):''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('canvas')&&window.UniverseStatus,{},{timeout:120000});
 if(!deep) {
  await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseEntry);
  assert.equal(await page.evaluate(()=>UniverseStatus().clock.renderedFrames),0);
  await page.locator('#entryPickObservation').click();
  await page.waitForFunction(()=>UniverseEntry.chosen==='observation');
 }
 assert.equal(await page.locator('#lcGrid').count(),1);
 assert.equal(await page.locator('#lcCockpit').count(),1);
 if(process.env.UNIVERSE_DEEP_QA==='1'){
  await page.evaluate(()=>document.querySelector('[data-mode="launch"]').click());
  await page.waitForSelector('[data-launchpad]',{state:'attached'});
  await page.evaluate(()=>{const s=document.getElementById('dSpeedHud');if(s){s.value='4';s.dispatchEvent(new Event('change',{bubbles:true}));}});
  await page.evaluate(()=>document.querySelector('[data-launchpad]').click());
  await page.waitForFunction(()=>UniverseStatus().launch,{},{timeout:90000});
  await page.waitForFunction(()=>!UniverseStatus().assetLoading&&UniverseStatus().model,{},{timeout:180000,polling:250});
  if(existsSync('assets/models/launchpad/manifest.json'))assert.equal(await page.evaluate(()=>UniverseStatus().pad),true,'published GLB imported');
  if(existsSync('assets/terrain/earth.json')){await page.waitForFunction(()=>!!UniverseStatus().terrain,{},{timeout:45000,polling:250});}
  if(master)assert.equal(await page.evaluate(()=>UniverseStatus().assetVariant),'falcon-v60','original master, not fallback');else if(mobile)assert.equal(await page.evaluate(()=>UniverseStatus().assetVariant),'falcon-v60-mobile','mobile decoder path, not fallback');else if(compressed)assert.equal(await page.evaluate(()=>UniverseStatus().assetVariant),'falcon-v60-compressed','compressed decoder path, not fallback');
  if(existsSync('assets/terrain/earth-region.json'))await page.waitForFunction(()=>UniverseStatus().regionalBackdrop,{},{timeout:90000,polling:250});
  if(existsSync('assets/terrain-tiles/earth-lc39a/tileset.json'))await page.waitForFunction(()=>UniverseStatus().regionalTiles>0,{},{timeout:90000,polling:250});
  if(earth){await page.waitForFunction(()=>UniverseStatus().continuousEarth&&UniverseStatus().globalRelief,{},{timeout:120000,polling:250});await page.waitForFunction(()=>UniverseStatus().globalTiles?.loaded>0,{},{timeout:120000,polling:500});}
  if(site)await page.waitForFunction(()=>UniverseStatus().regionalTiles===21&&UniverseStatus().siteGrade?.meshes>=23,{},{timeout:120000,polling:250});
  if(site&&existsSync('assets/terrain/earth-site-hd.json'))await page.waitForFunction(()=>UniverseStatus().siteImagery?.pixels===4096&&UniverseStatus().terrainStitched&&UniverseStatus().roadMaterials>=2,{},{timeout:120000,polling:250});
  if(site&&existsSync('assets/terrain/earth-site-hd.json'))await page.waitForFunction(()=>UniverseStatus().siteGrade?.realism?.grassReady,{},{timeout:120000,polling:250});
  const status=await page.evaluate(()=>UniverseStatus());assert.equal(status.padAnchor,'pad_apron','concrete apron anchor');if(site){assert.ok(status.siteGrade.checked>0);assert.ok(status.siteGrade.maxExcess<.001);assert.ok(status.siteGrade.separation>110);const c=status.siteGrade.clutter;assert.ok(c.scatterHidden>=2);assert.ok(c.plantsHidden>0);assert.ok(c.panelsHidden>0&&c.panelsRetained>100);assert.ok(c.landingClearance>=11.9);assert.deepEqual(c.violations,{vegetation:0,fence:0});assert.equal(status.foundations.platform.factor,1.2);assert.equal(status.foundations.tower.factor,1.2);assert.ok(Math.hypot(status.landing.center[0]-78,status.landing.center[2]-(status.siteGrade.clutter.landing.maxZ-20))<.05);assert.ok(status.landing.bottom>status.siteGrade.gradeY);assert.equal(status.siteGrade.realismError,null);const v=status.siteGrade.realism;assert.equal(v.maskViolations,0);assert.ok(v.grassClumps>0);assert.equal(Object.keys(v.grassSpecies).length,4);assert.equal(Object.values(v.grassSpecies).reduce((a,b)=>a+b,0),v.grassClumps);}
  console.log('Launch snapshot',status);
 if(site&&status.siteImagery){const edge=await page.evaluate(()=>UniverseTerrainEdgeQA());console.log('Actual stitched terrain edges',JSON.stringify(edge));assert.ok(edge.localPairs>=512&&edge.outerPairs>=1024);assert.ok(edge.maxGapM<.0001);assert.ok(edge.maxNormalDelta<.0001);}
  for(const [view,night] of (site?[['site',false],['road',false],['landing',false],['plan',false],['pad',false]]:earth?[['wide',false],['orbit',false]]:master?[['wide',false],['pad',false],['dragon',false]]:mobile?[['wide',false],['dragon',false],['wide',true]]:[['wide',false],['engine',false],['dragon',false],['tower',false],['wide',true]])){
 const capture=await page.evaluate(([v,n,w,h])=>UniverseLaunchCapture(v,n,w,h),[view,night,master?3840:800,master?2160:600]);
 const png=Buffer.from(capture.png.split(',')[1],'base64');assert.ok(png.length>10000,'nontrivial PNG');assert.equal(png.readUInt32BE(16),master?3840:800);assert.equal(png.readUInt32BE(20),master?2160:600);assert.ok(capture.padHeight>0);assert.ok(Math.abs(capture.foundation-capture.padDeck-.24)<.05,'V60 foundation above imported pad');console.log('Pad geometry',capture.padBounds,capture.padHeight,capture.padDeck,capture.foundation);
 if(mobile&&view==='wide'&&!night){assert.ok(capture.info.calls<6500,'mobile draw calls below old baseline');assert.ok(capture.info.triangles<10000000,'mobile rendered triangles below old baseline');}writeFileSync('launch-regression-'+view+(night?'-night':'')+'.png',png);console.log('Capture',view,night,png.length,capture.info);
 }
  if(existsSync('assets/models/falcon-v60/manifest.json'))assert.equal(await page.evaluate(()=>UniverseStatus().clips),42,'all original clips loaded');
 }
 await page.waitForTimeout(2000);
 assert.deepEqual(errors,[]);
 const err=await page.locator('#err').evaluate(e=>getComputedStyle(e).display==='none'?'':e.textContent);
 assert.equal(err,'','render loop error');
 console.log('Observatory startup, launch controls and JS errors checked. GPU and original model still require real-device QA.');
}finally{if(browser)await browser.close();server.kill();}
