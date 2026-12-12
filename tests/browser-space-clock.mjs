import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn('python3',['-m','http.server','18767','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
const deadline=(p,ms,label)=>{let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(Error(label+' timed out')),ms)})]).finally(()=>clearTimeout(t));};
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18767')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const state=()=>page.evaluate(()=>UniverseStatus());
  await page.goto('http://127.0.0.1:18767',{waitUntil:'domcontentloaded'});
 {
  await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseEntry);
  assert.equal(await page.evaluate(()=>UniverseStatus().clock.renderedFrames),0);
  await page.locator('#entryPickObservation').click();
  await page.waitForFunction(()=>UniverseEntry.chosen==='observation');
 }
  await deadline(page.waitForFunction(()=>window.UniverseStatus&&UniverseStatus().clock.renderedFrames>=2,{},{timeout:90000}),95000,'Initial space frames');
  // Check actual rendered Moon's parent-relative position and real physical distance.
  const audit=await page.evaluate(()=>UniverseSimulation.coordinateAudit());
  const norm=v=>Math.hypot(...v),dist=(x,y)=>norm(x.map((n,i)=>n-y[i]));
  assert.ok(audit.moonLocal<3.6&&audit.moonLocal>2.3);
  assert.ok(norm(audit.moon)>norm(audit.mercury)&&norm(audit.moon)>norm(audit.venus));
  assert.ok(dist(audit.earthKm,audit.moonKm)>350000&&dist(audit.earthKm,audit.moonKm)<410000);
  // Sample a full lunar cycle without letting the overview's visual scale leak into navigation.
  await page.evaluate(()=>document.getElementById('pauseBtn').click());
  for(let i=0;i<30;i++){
   await page.evaluate(()=>document.querySelector('[data-jump="86400"]').click());
   const prev=await state();
   await page.waitForFunction(n=>UniverseStatus().clock.renderedFrames>n,prev.clock.renderedFrames,{timeout:20000});
   const q=await page.evaluate(()=>UniverseSimulation.coordinateAudit());
   assert.ok(norm(q.moon)>norm(q.venus),'Moon crossed Venus orbit scale');
   assert.ok(dist(q.earthKm,q.moonKm)>350000&&dist(q.earthKm,q.moonKm)<410000,'Physical moon range changed by display scaling');
  }
  await page.evaluate(()=>document.getElementById('pauseBtn').click());
  const a=await state();
  assert.equal(a.clock.speed,86400);assert.equal(a.clock.profile,'overview');assert.equal(a.clock.paused,false);
  await page.waitForFunction(date=>UniverseStatus().simDate>date+3600000,a.simDate,{timeout:20000});
  const b=await state();assert.notDeepEqual(b.clock.earth,a.clock.earth);assert.notEqual(b.clock.earthSpin,a.clock.earthSpin);
  await page.evaluate(()=>document.getElementById('pauseBtn').click());
  const paused=await state();assert.equal(paused.clock.paused,true);
  await page.waitForFunction(n=>UniverseStatus().clock.renderedFrames>n+2,paused.clock.renderedFrames,{timeout:20000});
  const frozen=await state();assert.equal(frozen.simDate,paused.simDate);assert.deepEqual(frozen.clock.earth,paused.clock.earth);
  // Pause stops the simulation clock, not the renderer or view controls.
  await page.evaluate(()=>document.getElementById('resetBtn').click());
  await page.waitForFunction(n=>UniverseStatus().clock.renderedFrames>n+2,frozen.clock.renderedFrames,{timeout:20000});
  assert.equal((await state()).simDate,paused.simDate);
  await page.evaluate(()=>document.getElementById('pauseBtn').click());
  await page.waitForFunction(date=>UniverseStatus().simDate>date+3600000,paused.simDate,{timeout:20000});
  await page.evaluate(()=>UniverseSpeed.set(1));
  const real=await state();await page.waitForFunction(date=>UniverseStatus().simDate>date+250,real.simDate,{timeout:20000});
  assert.ok((await state()).simDate-real.simDate<20000,'Real-time clock remains real time');
  await page.evaluate(()=>UniverseSpeed.set(86400));
  await page.evaluate(()=>document.querySelector('[data-mode="flight"]').click());
  const mission=await state();assert.equal(mission.clock.profile,'mission');assert.equal(mission.clock.speed,1);
  await page.evaluate(()=>document.querySelector('[data-mode="solar"]').click());
  assert.equal((await state()).clock.speed,86400);
  assert.deepEqual(errors,[]);
  assert.equal(await page.locator('#err').evaluate(e=>getComputedStyle(e).display==='none'?'':e.textContent),'');
  console.log('Verified visible orbital progress, pause, resume, 1x, isolated mission clock and rendered frames',viewport);
  await page.close();
 }
}finally{if(browser)await browser.close();server.kill();}
