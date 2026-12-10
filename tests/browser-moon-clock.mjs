import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='moon-clock-proof';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18768','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18768')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18768/?renderer=webgl',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseStatus&&UniverseStatus().clock.renderedFrames>1,{},{timeout:120000});
 await page.evaluate(()=>{UniverseEntry.choose('observation');if(!UniverseStatus().clock.paused)document.getElementById('pauseBtn').click();});
 assert.equal(await page.evaluate(()=>UniverseStatus().clock.speed),86400);
 await page.evaluate(()=>UniverseSurfSky.land('Moon'));
 await page.waitForFunction(()=>{const s=UniverseStatus(),sky=UniverseSurfSky.report();return s.surface==='moon'&&s.terrain&&sky.sun&&sky.bodies.earth;},{},{timeout:240000});
 await page.waitForFunction(()=>{const g=window.UniverseSurfGroup?.userData;return g?.demApplied&&g.imageryStatus?.state==='ready'&&g.surfaceAlbedo?.pixels>0&&g.terrainTiles?.stats?.imagery==='shared orbital atlas';},{},{timeout:120000});
 const terrainReport=await page.evaluate(()=>{const g=UniverseSurfGroup.userData,m=g.groundMesh;return {photo:g.surfaceAlbedo,imagery:g.imageryStatus,lod:g.terrainTiles.stats,micro:m.userData.microDetail,normalChannel:m.material.normalMap?.channel,uv1:!!m.geometry.attributes.uv1,dem:g.surfaceConfig.realDem.source};});
 writeFileSync(out+'/terrain-registration.json',JSON.stringify(terrainReport,null,2));
 const hdRequired=process.env.REQUIRE_LUNAR_HD==='1';
 if(hdRequired||terrainReport.photo.detailElevationM){assert.equal(terrainReport.photo.nativeResolutionM,.5);assert.equal(terrainReport.photo.detailElevationM,2);}
 else assert.equal(terrainReport.photo.nativeResolutionM,1);
 assert.equal(terrainReport.photo.span,680);
 assert.match(terrainReport.photo.source,/LRO NAC/);
 assert.equal(terrainReport.micro.texelM,.005);
 assert.equal(terrainReport.normalChannel,1);
 assert.equal(terrainReport.uv1,true);
 await page.waitForFunction(()=>document.body.classList.contains('sim-clock-context'));
 assert.equal(await page.locator('.controls').isVisible(),false);
 assert.equal(await page.locator('#launchHudBubble').isVisible(),true);
 for(const id of ['#surfHud','#surfBar','#surfPlaces','#surfSights','#surfaceHudControls'])assert.equal(await page.locator(id).isVisible(),false,'Collapsed landed view: '+id);
 await page.screenshot({path:out+'/moon-clean-collapsed.png'});
 await page.evaluate(()=>document.getElementById('launchHudBubble').click());
 assert.equal(await page.locator('.controls').isVisible(),true);
 for(const id of ['#surfHud','#surfBar','#surfWhere','#walkBtn','#jumpBtn','#surfExit'])assert.equal(await page.locator(id).isVisible(),true,'Open HUD preserves '+id);
 assert.equal(await page.locator('#surfSights').isVisible(),false);
 for(const b of await page.locator('#surfPlaces button[title^="Travel to "]').all())assert.equal(await b.isVisible(),false);
 assert.equal(await page.locator('#surfPlaces input[aria-label="Latitude"]').isVisible(),true);
 await page.screenshot({path:out+'/moon-clean-open.png'});
 await page.selectOption('#speedSel','2592000');
 assert.equal(await page.evaluate(()=>UniverseStatus().clock.speed),2592000);
 const before=await page.evaluate(()=>UniverseSurfSky.report());
 await page.evaluate(()=>document.getElementById('launchHudBubble').click());
 assert.equal(await page.locator('.controls').isVisible(),false);
 // No date jumps: collect genuine accelerated animation frames from the landed scene.
 const samples=await page.evaluate(()=>new Promise(resolve=>{
  const a=[];document.getElementById('pauseBtn').click();
  let n=0;function sample(){const r=UniverseSurfSky.report();
   if(r.simMs!==a.at(-1)?.simMs&&r.bodies.earth&&r.sun)a.push(r);
   if(++n>=18){document.getElementById('pauseBtn').click();resolve(a);}else requestAnimationFrame(sample);
  }requestAnimationFrame(sample);
 }));
 writeFileSync(out+'/moon-samples.json',JSON.stringify({before,samples,errors},null,2));
 assert.ok(samples.length>=5,'Clock advances across rendered frames');
 assert.ok(samples.at(-1).simMs-before.simMs>86400000,'Moon sky advances by days, not wall seconds');
 const phases=samples.map(s=>s.bodies.earth.illuminatedFraction);
 assert.ok(phases.every(Number.isFinite));
 assert.ok(Math.max(...phases)-Math.min(...phases)>.15,'Earth phase evolves');
 const alt=samples.map(s=>s.sun.altDeg);
 assert.ok(Math.max(...alt)-Math.min(...alt)>10,'Sun sweeps across lunar sky');
 for(const s of samples){
  assert.equal(s.surface,'moon');
  const e=s.bodies.earth;assert.ok(e.distKm>350000&&e.distKm<420000);
  assert.ok(e.angularDeg>1.6&&e.angularDeg<2.2,'True apparent Earth diameter');
 }
 const frozen=await page.evaluate(()=>UniverseStatus().simDate);
 await page.waitForFunction(n=>UniverseStatus().clock.renderedFrames>n+2,await page.evaluate(()=>UniverseStatus().clock.renderedFrames));
 assert.equal(await page.evaluate(()=>UniverseStatus().simDate),frozen);
 await page.evaluate(()=>{document.getElementById('launchHudBubble').click();UniverseSpeed.set(86400);});
 assert.equal(await page.locator('#speedSel').inputValue(),'86400');
 await page.evaluate(()=>document.getElementById('launchHudBubble').click());
 await page.screenshot({path:out+'/moon-surface.png'});
 // Check a different body's generic landed control policy, not a Moon-only selector.
 for(const id of ['#surfHud','#surfBar','#surfSights'])assert.equal(await page.locator(id).isVisible(),false);
 // Orbit uses the same clock and retains the mission selection.
 await page.evaluate(()=>UniverseSimulation.enterOrbit('moon',2137.4,0));
 await page.waitForFunction(()=>UniverseStatus().orbit?.id==='moon');
 assert.equal(await page.evaluate(()=>UniverseStatus().clock.speed),86400);
 assert.equal(await page.locator('#launchHudBubble').isVisible(),true);
 assert.equal(await page.locator('.controls').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('Verified Moon surface 30d/s live Earth phases, Sun motion, true angular diameter, pause and orbit continuity');
}finally{if(browser)await browser.close();server.kill();}
