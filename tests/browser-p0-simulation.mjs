import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='simulation-p0-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18770','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;const manifest=[];
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
function capture(name,cap){const {png,...meta}=cap,data=Buffer.from(png.split(',')[1],'base64');assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);assert.ok(data.length>15000);writeFileSync(out+'/'+name+'.png',data);manifest.push({file:name+'.png',...meta});save();}
async function pageFor(){
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce'});
 page.on('pageerror',e=>console.error('browser',e.message));await page.goto('http://127.0.0.1:18770/?surfaceqa=1&destinationqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseDestinationCapture&&window.UniverseSurfaceCapture,{},{timeout:120000});
 return page;
}
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18770')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const mode=process.env.P0_MODE||'arrivals';
 if(mode==='arrivals'){
  const page=await pageFor();
  try{
   // Real constant-speed travel route with explicit time acceleration,
   // rather than calling enterOrbit directly or fabricating an arrival.
   let from='earth';
   for(const [id,km] of [['iss',.15],['saturn',400000],['voyager1',.025],['voyager2',.025]]){
    try{
     await page.evaluate(({from,id,km})=>{UniverseSimulation.startRealTravel(from,id,{mode:'orbit',orbitKm:km});UniverseSpeed.set(1e9);},{from,id,km});
     await page.waitForFunction(id=>UniverseStatus().orbit?.id===id,id,{timeout:180000});
     await page.evaluate(()=>UniverseSpeed.set(1));
     const cap=await page.evaluate(()=>UniverseDestinationCapture());
     assert.equal(cap.id,id);assert.ok(Math.abs(cap.actualRangeKm-km)<Math.max(.0001,km*1e-6),'Arrival camera must be at requested range');
     if(id==='saturn'){assert.equal(cap.dataOnly,false);assert.ok(cap.meshCount>=1&&cap.triangles>100);assert.equal(cap.ring,true,'Actual Saturn ring geometry');}
     else{assert.equal(cap.dataOnly,true,'Retired spacecraft models remain position-only');assert.equal(cap.meshCount,0,'No fabricated satellite mesh');assert.equal(cap.triangles,0);}
     capture(id+'-arrival',cap);from=id;
    }catch(e){manifest.push({id,error:String(e)});save();console.error(id,e.message);break;}
   }
  }finally{await page.close();}
  assert.equal(manifest.filter(m=>m.file).length,4);
 }else if(mode==='mars'){
  const page=await pageFor();
  try{
   await page.evaluate(()=>{UniverseSimulation.startRealTravel('earth','mars',{mode:'land'});UniverseSpeed.set(1e9);});
   await page.waitForFunction(()=>UniverseStatus().surface==='mars'&&UniverseSurfSky.readiness().demApplied&&UniverseSurfSky.readiness().albedoReady,{},{timeout:240000});
   await page.evaluate(()=>UniverseSpeed.set(1));
   const cap=await page.evaluate(()=>UniverseSurfaceCapture('ground'));capture('mars-jezero-ground',cap);
   assert.match(cap.albedo.source,/HiRISE/,'Do not pass CTX as HiRISE');
  }finally{await page.close();}
 }else if(mode==='moon'){
  const page=await pageFor();
  try{
   await page.evaluate(()=>document.querySelector('[data-mode="flight"]').click());
   await page.waitForSelector('[data-flyto="moon"]',{state:'attached'});
   await page.evaluate(()=>{document.getElementById('flightMode').value='physics';const warp=document.getElementById('flightWarpCustom');warp.value='100000';warp.dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('flightThrust').value='29.41995';document.querySelector('[data-flyto="moon"]').click();});
   assert.equal(await page.evaluate(()=>UniverseStatus().clock.speed),100000,'Flight must honor selected time acceleration');
   await page.waitForFunction(()=>UniverseStatus().flightDiag?.physArrived||(!UniverseStatus().flight&&UniverseStatus().flightDiag),{},{timeout:600000});
   const arrival=await page.evaluate(()=>UniverseStatus());manifest.push({phase:'physical-flight',status:arrival.flightDiag,elapsed:arrival.flightElapsed});save();
   assert.ok(arrival.flightDiag?.physArrived,'Newtonian flight must arrive, not collide or use cinematic');
   await page.evaluate(()=>document.getElementById('flHudLand').click());
   await page.waitForFunction(()=>UniverseStatus().surface==='moon'&&UniverseSurfSky.readiness().demApplied,{},{timeout:120000});
   await page.waitForFunction(()=>UniverseSurfSky.readiness().albedoReady,{},{timeout:45000});
   const before=await page.evaluate(()=>UniverseStatus().surf);
   await page.keyboard.down('w');await page.waitForFunction(s=>UniverseStatus().surf?.simS>s+2,before.simS,{timeout:60000});await page.keyboard.up('w');
   const after=await page.evaluate(()=>UniverseStatus().surf);
   assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>1,'Walk on actual Moon surface');
   const cap=await page.evaluate(()=>UniverseSurfaceCapture('ground'));capture('moon-flight-land-walk',{...cap,walkM:Math.hypot(after.x-before.x,after.z-before.z),arrival:arrival.flightDiag});
  }catch(e){manifest.push({phase:'moon',error:String(e),last:await page.evaluate(()=>UniverseStatus()).catch(()=>null)});save();throw e;}
  finally{await page.close();}
 }
}finally{save();if(browser)await browser.close();server.kill();}
