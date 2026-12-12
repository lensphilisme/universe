import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';
const server=spawn('python3',['-m','http.server','18786','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18786')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:800,height:600}});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
await page.goto('http://127.0.0.1:18786/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.UniverseSimulation&&window.UniverseObserver,{},{timeout:120000});
 {
  await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseEntry);
  assert.equal(await page.evaluate(()=>UniverseStatus().clock.renderedFrames),0);
  await page.locator('#entryPickObservation').click();
  await page.waitForFunction(()=>UniverseEntry.chosen==='observation');
 }
const initial=await page.evaluate(()=>{UniverseSimulation.enterOrbit('earth',6771,0);UniverseSpeed.set(1);if(UniverseStatus().clock.paused)document.getElementById('pauseBtn').click();if(!UniverseSimulation.startPhysicalTransfer('moon',{orbitKm:2137.4}))throw Error('Physical transfer unavailable');UniverseSpeed.set(100);return UniverseSimulation.physicalTransferReport();});
await page.waitForFunction(()=>UniverseSimulation.physicalTransferReport()?.elapsed>3,{},{timeout:60000});
const next=await page.evaluate(()=>({transfer:UniverseSimulation.physicalTransferReport(),error:document.getElementById('err')?.textContent}));assert.equal(next.transfer.target,'moon');assert.ok(next.transfer.positionM.every(Number.isFinite));assert.ok(next.transfer.velocityMps.every(Number.isFinite));assert.ok(Math.hypot(...next.transfer.positionM.map((x,i)=>x-initial.positionM[i]))>100);assert.equal(next.transfer.stop,null);assert.deepEqual(errors,[]);assert.ok(!next.error,'render loop error: '+next.error);await page.evaluate(()=>document.getElementById('travelCancel').click());assert.equal(await page.evaluate(()=>UniverseSimulation.physicalTransferReport()),null);console.log('Physical orbital transfer advanced SI state and cancelled cleanly.');
}finally{if(browser)await browser.close();server.kill();}
