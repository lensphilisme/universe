import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const server=spawn('python3',['-m','http.server','18766','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18766')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18766',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('canvas')&&window.UniverseStatus&&window.UniverseSimulation,{},{timeout:120000});
 await page.evaluate(()=>{const s=document.getElementById('dSpeedHud');s.value='4';s.dispatchEvent(new Event('change',{bubbles:true}));});

 /* Moon gravity jump arithmetic in the live page. */
 const apex=await page.evaluate(()=>UniverseRealism.jumpApex(UniverseSimulation.surfaceGravity('moon'),3));
 assert.ok(apex>2.6&&apex<2.9,apex);
 const moonEarth=await page.evaluate(()=>UniverseSimulation.currentSeparation('moon','earth'));
 assert.ok(moonEarth.km>350000&&moonEarth.km<410000,moonEarth);

 /* Mobile first: destination picker from the Moon. */
 await page.evaluate(()=>UniverseSimulation.openDestinationPicker('moon'));
 await page.waitForFunction(()=>UniverseStatus().destinationPicker);
 const groups=await page.locator('#destList h4').allTextContents();
 assert.deepEqual(groups,['🌙 Moons','🪐 Planets','🛰 Other objects']);
 assert.ok(await page.locator('[data-dest="phobos"]').count());
 assert.ok(await page.locator('[data-dest="mars"]').count());
 assert.ok(await page.locator('[data-dest="voyager1"]').count());
 await page.screenshot({path:'../../universe-destination-phone.png',timeout:120000});

 /* Moon -> ISS: orbit-only destination, chosen distance, live update. */
 await page.evaluate(()=>document.querySelector('[data-dest="iss"]').click());
 await page.evaluate(()=>{const n=document.getElementById('destOrbitNum');n.value='2';n.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.match(await page.locator('#destOrbitReadout').textContent(),/7\.6\d km\/s/);
 await page.evaluate(()=>document.getElementById('destGo').click());
 await page.waitForFunction(()=>/Moon → ISS/.test(document.getElementById('travelTxt').textContent));
 await page.waitForFunction(()=>UniverseStatus().orbit&&UniverseStatus().orbit.id==='iss',{},{timeout:90000});
 assert.equal(await page.evaluate(()=>UniverseStatus().orbit.orbitKm),2);
 await page.evaluate(()=>{const n=document.getElementById('orbitDistNum');n.value='10';n.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal(await page.evaluate(()=>UniverseStatus().orbit.orbitKm),10);
 assert.match(await page.locator('#orbitReadout').textContent(),/period 92\./);
 await page.screenshot({path:'../../universe-orbit-phone.png',timeout:120000});

 /* Orbit -> Voyager 1 picker route (cancel during approach). */
 await page.evaluate(()=>document.getElementById('orbitWhere').click());
 await page.evaluate(()=>document.querySelector('[data-dest="voyager1"]').click());
 assert.match(await page.locator('#destSelected').textContent(),/Voyager 1/);
 await page.evaluate(()=>document.getElementById('destGo').click());
 await page.waitForFunction(()=>/ISS → Voyager 1/.test(document.getElementById('travelTxt').textContent));
 await page.evaluate(()=>document.getElementById('travelCancel').click());

 /* Laptop picker view. */
 await page.setViewportSize({width:1440,height:900});
 await page.evaluate(()=>UniverseSimulation.openDestinationPicker('earth'));
 await page.waitForFunction(()=>UniverseStatus().destinationPicker);
 await page.screenshot({path:'../../universe-destination-laptop.png',timeout:120000});

 assert.deepEqual(errors,[]);
 console.log('Simulation picker/orbit/gravity browser flow checked at phone and laptop sizes.');
}finally{
 if(browser)await browser.close();
 server.kill();
}
