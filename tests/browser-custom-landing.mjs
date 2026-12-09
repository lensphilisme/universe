import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='simulation-next-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18771','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;const manifest=[];const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18771')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18771/?surfaceqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseSurfaceCapture,{},{timeout:120000});
 // One real Simulation transfer followed by arbitrary coordinate landings
 // through the actual surface place inputs. Include both hemispheres,
 // all longitude quadrants, an antimeridian site and a polar fallback.
 const sites=[['sydney',-33.8688,151.2093],['andes',-13.1631,-72.5450],['alps',46.8523,9.5309],['kenya',-1.2921,36.8219],['japan',35.3606,138.7274],['alaska',64.8378,-147.7164],['antimeridian',-16.80,179.95],['antarctica',-89.8,37.7]];
 for(const [name,lat,lon] of sites){
  if(name==='sydney'){
   await page.evaluate(()=>UniverseSimulation.openDestinationPicker('moon'));
   await page.evaluate(({lat,lon})=>{document.querySelector('[data-dest="earth"]').click();document.getElementById('destLandMode').click();
    for(const [id,v] of [['destLat',lat],['destLon',lon]]){const e=document.getElementById(id);e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));}
    document.getElementById('destGo').click();UniverseSpeed.set(100000);},{lat,lon});
  }else await page.evaluate(({lat,lon})=>{if(!UniverseSimulation.landAtCoordinates('earth',lat,lon))throw Error('Landing rejected');},{lat,lon});
  await page.waitForFunction(({lat,lon})=>{const s=UniverseStatus();return s.surface==='earth'&&s.customSite&&Math.abs(s.customSite.lat-lat)<1e-5&&Math.abs(s.customSite.lon-lon)<1e-5;},{lat,lon},{timeout:240000});
  await page.evaluate(()=>UniverseSpeed.set(1));
  if(name!=='antarctica')try{await page.waitForFunction(()=>!!UniverseSurfGroup.userData.customImagery,{},{timeout:16000});}catch(e){console.warn(name,'satellite imagery unavailable');}
  const before=await page.evaluate(()=>UniverseStatus().surf);
  await page.keyboard.down('w');await page.waitForFunction(t=>UniverseStatus().surf?.simS>t+2,before.simS,{timeout:60000});await page.keyboard.up('w');
  const after=await page.evaluate(()=>UniverseStatus().surf),walk=Math.hypot(after.x-before.x,after.z-before.z);assert.ok(walk>1);
  const cap=await page.evaluate(()=>UniverseSurfaceCapture('ground'));
  const {png,...meta}=cap;assert.equal(meta.customSite.spanM,680);assert.equal(meta.surface,'earth');assert.equal(meta.grounded,true);assert.match(meta.terrain,/Terrarium|DEM|elevation/i);
  const data=Buffer.from(png.split(',')[1],'base64');assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);const file=name+'-simulation-ground.png';writeFileSync(out+'/'+file,data);
  manifest.push({file,walkM:walk,...meta});save();
 }
 assert.ok(manifest.some(m=>m.imageryCoverage?.source?.includes('Sentinel-2')),'No actual satellite imagery loaded at any test site');
 await page.close();
 const mobile=await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:1});
 await mobile.goto('http://127.0.0.1:18771/',{waitUntil:'domcontentloaded'});
 // UI-only stress fixture, explicitly not an actual mission cue proof.
 await mobile.evaluate(()=>{document.body.classList.add('launching');const e=document.getElementById('lcCueBanner');e.hidden=false;document.getElementById('lcCueText').textContent='LANDING BURN — 12.8 seconds';document.getElementById('lcCueDetail').textContent='Confirm the central engine ignition and monitor the vehicle attitude and descent speed. The cue must remain completely readable even in a narrow phone viewport.';document.getElementById('lcCueAction').textContent='Confirm landing burn ignition (not yet)';});
 for(const size of [{width:320,height:568},{width:390,height:844},{width:568,height:320}]){
  await mobile.setViewportSize(size);const box=await mobile.evaluate(()=>{const e=document.getElementById('lcCueBanner'),r=e.getBoundingClientRect(),a=document.getElementById('lcCueAction');return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,actionScroll:a.scrollWidth,actionWidth:a.clientWidth};});
  assert.ok(box.left>=0&&box.right<=size.width&&box.top>=0&&box.bottom<=size.height);
  assert.ok(box.scrollWidth<=box.clientWidth+1&&box.actionScroll<=box.actionWidth+1);
  await mobile.screenshot({path:out+'/cue-fixture-'+size.width+'x'+size.height+'.png'});manifest.push({fixture:'cue layout only',size,box});save();
 }
 assert.deepEqual(errors,[]);
 await mobile.close();
}finally{save();if(browser)await browser.close();server.kill();}
