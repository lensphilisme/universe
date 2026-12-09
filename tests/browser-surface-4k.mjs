import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='simulation-surface-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18769','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
const manifest=[];
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18769')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 for(const id of ['europa','titan','triton']){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce'});
  try{
   page.on('pageerror',e=>console.error(id,e.message));page.on('console',m=>{if(m.type()==='error')console.log(id,m.text().slice(0,800));});
   await page.goto('http://127.0.0.1:18769/?surfaceqa=1',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseSurfaceCapture,{},{timeout:120000});
   // Actual Simulation orbit -> land control, not Observatory zoom/dive.
   await page.evaluate(id=>{UniverseSimulation.enterOrbit(id,100,0);document.getElementById('orbitLand').click();},id);
   await page.waitForFunction(id=>UniverseStatus().surface===id&&window.UniverseSurfGroup?.userData.demApplied,id,{timeout:120000});
   await page.evaluate(()=>{UniverseSpeed.set(1);if(document.getElementById('pauseBtn').getAttribute('aria-label')==='Pause')document.getElementById('pauseBtn').click();});
   if(id==='titan')await page.waitForFunction(()=>!!UniverseSurfGroup.userData.referenceImagery,{},{timeout:45000});
   await page.waitForFunction(()=>!!UniverseSurfSky.report().sun,{},{timeout:20000});
   // Titan at the default date was genuinely nighttime. Advance the normal
   // clock by one day at a time until this same landing site sees daylight.
   // Never replace the Sun direction or move Huygens to fake the frame.
   if(id==='titan'||id==='triton'){
    for(let i=0;i<20;i++){
     const sky=await page.evaluate(()=>UniverseSurfSky.report());if(sky.sun.altDeg>12)break;
     await page.evaluate(()=>{const d=document.getElementById('datePick');d.value=new Date(UniverseStatus().simDate+86400000).toISOString().slice(0,16);document.getElementById('goDate').click();});
     await page.waitForFunction(old=>Math.abs(UniverseSurfSky.report().simMs-old)>80000000,sky.simMs,{timeout:15000});
     await page.waitForTimeout(400);
    }
    assert.ok((await page.evaluate(()=>UniverseSurfSky.report().sun.altDeg))>12,id+' daylight not reached');
   }
   const views=id==='europa'?['ground','jupiter']:id==='triton'?['ground','sun']:['ground','huygens'];
   for(const view of views){
    try{
     const cap=await page.evaluate(view=>UniverseSurfaceCapture(view),view),{png,...meta}=cap;
     const file=id+'-'+view+'.png',data=Buffer.from(png.split(',')[1],'base64');
     assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);assert.ok(data.length>15000);
     writeFileSync(out+'/'+file,data);
     manifest.push({file,entry:'Simulation orbit -> land',...meta});save();console.log(file,JSON.stringify(meta));
    }catch(e){manifest.push({id,view,error:String(e)});save();console.error(id,view,e.message);}
   }
  }catch(e){manifest.push({id,error:String(e)});save();console.error(id,e.message);}
  finally{await page.close();}
 }
 assert.ok(manifest.some(m=>m.file==='europa-jupiter.png'),'Europa Jupiter screenshot missing');
 assert.ok(manifest.some(m=>m.file==='titan-huygens.png'),'Titan Huygens screenshot missing');
 const triton=manifest.find(m=>m.file==='triton-sun.png');
 assert.ok(triton?.sky?.sun?.visible,'Triton Sun screenshot missing or below horizon');
 const ts=triton.sky.sun;
 // At Neptune's distance the solar disc is genuinely subpixel at 4K
 // with this camera FOV. Test physical angular sizing, not enlargement.
 assert.ok(ts.truePx>0&&ts.truePx<2,'Triton true solar angular size unexpected');
 assert.ok(Math.abs(ts.renderPx-ts.truePx)<.05&&!ts.clamped,'Triton Sun was artificially enlarged');
 assert.ok(Math.abs(triton.sky.camera.pitch-ts.pitch)<.02,'Triton camera not aimed at Sun');
}finally{save();if(browser)await browser.close();server.kill();}
