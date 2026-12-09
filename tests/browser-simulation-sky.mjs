import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='simulation-sky-4k';mkdirSync(out,{recursive:true});const server=spawn('python3',['-m','http.server','18773','--bind','127.0.0.1'],{stdio:'ignore'});let browser;const manifest=[];
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18773')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 for(const id of ['earth','moon','mars']){
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:18773/?surfaceqa=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.UniverseSurfaceCapture&&window.UniverseStatus,{},{timeout:120000});
  await page.evaluate(id=>{UniverseSimulation.enterOrbit(id,100,0);document.getElementById('orbitLand').click();},id);
  await page.waitForFunction(id=>UniverseStatus().surface===id&&UniverseSurfGroup?.userData.demApplied&&UniverseSurfSky.report().stars.loaded,id,{timeout:120000});
  await page.evaluate(()=>UniverseSpeed.set(1));
  await page.waitForFunction(()=>UniverseSurfSky.report().stars.milkyWay,{},{timeout:60000});
  for(let i=0;i<120;i++){
   const q=await page.evaluate(()=>({star:UniverseSurfSky.star(266.4051,-28.936175),sky:UniverseSurfSky.report()}));
   assert.ok(q.star.error<1e-6,'Equatorial to topocentric orientation mismatch');
   if(q.star.altDeg>15&&q.sky.stars.opacity>.8)break;
   await page.evaluate(()=>{const d=document.getElementById('datePick');d.value=new Date(UniverseStatus().simDate+3*3600000).toISOString().slice(0,16);document.getElementById('goDate').click();});
   await page.waitForTimeout(300);
  }
  const cap=await page.evaluate(()=>UniverseSurfaceCapture('sky'));const {png,...meta}=cap;
  assert.equal(meta.sky.stars.count,8920);assert.equal(meta.sky.stars.milkyWay,true,'NASA map not loaded');assert.ok(meta.sky.stars.opacity>.8);
  const data=Buffer.from(png.split(',')[1],'base64');assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);
  const file=id+'-simulation-sky.png';writeFileSync(out+'/'+file,data);manifest.push({file,...meta});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));assert.deepEqual(errors,[]);await page.close();
 }
}finally{if(browser)await browser.close();server.kill();}
