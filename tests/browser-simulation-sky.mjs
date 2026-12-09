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
  for(const [view,min,max] of [['day-sky',25,65],['twilight-sky',0,4]]){
   const w=await page.evaluate(([min,max])=>UniverseSurfSky.solarWindow(min,max),[min,max]);assert.ok(w,'No solar window: '+view);
   await page.evaluate(ms=>{const d=document.getElementById('datePick');d.value=new Date(ms).toISOString().slice(0,16);document.getElementById('goDate').click();},w.ms);
   await page.waitForFunction(({ms,min,max})=>{const q=UniverseSurfSky.report();return Math.abs(q.simMs-ms)<120000&&q.sun?.altDeg>=min-.5&&q.sun?.altDeg<=max+.5;},{ms:w.ms,min,max},{timeout:45000});
   const {png,...meta}=await page.evaluate(view=>UniverseSurfaceCapture(view),view);const data=Buffer.from(png.split(',')[1],'base64');assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);
   const rgb=await page.evaluate(async png=>{const im=new Image();im.src=png;await im.decode();const c=document.createElement('canvas');c.width=96;c.height=54;const ctx=c.getContext('2d');ctx.drawImage(im,0,0,96,54);const p=ctx.getImageData(16,3,64,9).data;const s=[0,0,0];for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)s[k]+=p[i+k];return s.map(n=>n/(p.length/4));},png);
   if(view==='day-sky'){const [r,g,b]=rgb;assert.ok(meta.sky.stars.opacity<.15);if(id==='earth')assert.ok(b>r*1.15,'Earth daytime color: '+rgb);if(id==='mars')assert.ok(r>b*1.15,'Mars daytime color: '+rgb);if(id==='moon')assert.ok(Math.max(r,g,b)<30,'Moon daytime color: '+rgb);}
   const file=id+'-'+view+'.png';writeFileSync(out+'/'+file,data);manifest.push({file,rgb,...meta});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
  }
  const window=await page.evaluate(()=>UniverseSurfSky.observingWindow(266.4051,-28.936175));assert.ok(window,'No physically valid Galactic centre observing window');
  await page.evaluate(ms=>{const d=document.getElementById('datePick');d.value=new Date(ms).toISOString().slice(0,16);document.getElementById('goDate').click();},window.ms);
  await page.waitForFunction(ms=>{const q=UniverseSurfSky.report();return Math.abs(q.simMs-ms)<120000&&q.stars.opacity>.8;},window.ms,{timeout:45000});
  const q=await page.evaluate(()=>UniverseSurfSky.star(266.4051,-28.936175));assert.ok(q.error<1e-6,'Equatorial to topocentric orientation mismatch');
  assert.ok(q.altDeg>15);
  const cap=await page.evaluate(()=>UniverseSurfaceCapture('sky'));const {png,...meta}=cap;
  console.log(id,JSON.stringify(meta.sky));assert.equal(meta.sky.stars.count,8920);assert.ok(Math.abs(meta.sky.sun.truePx-meta.sky.sun.renderPx)<.12||meta.sky.sun.clamped,'True angular diameter must agree with projection');assert.equal(meta.sky.stars.milkyWay,true,'NASA map not loaded');assert.ok(meta.sky.stars.opacity>.8);
  const data=Buffer.from(png.split(',')[1],'base64');assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);
  const file=id+'-simulation-sky.png';writeFileSync(out+'/'+file,data);manifest.push({file,...meta});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));assert.deepEqual(errors,[]);await page.close();
 }
}finally{if(browser)await browser.close();server.kill();}
