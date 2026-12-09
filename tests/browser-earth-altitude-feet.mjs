import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='earth-altitude-feet-1080';mkdirSync(out,{recursive:true});const server=spawn('python3',['-m','http.server','18778','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const manifest=[];
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18778')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Page error:',e.message);});
 await page.goto('http://127.0.0.1:18778/?altitudeqa=1&realearth=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseEarthAltitudeCapture&&window.UniverseStatus&&window.UniverseSimulation,{},{timeout:120000});
 await page.evaluate(()=>{UniverseSimulation.enterOrbit('earth',7000,0);document.getElementById('orbitLand').click();});
 await page.waitForFunction(()=>UniverseStatus().surface==='earth'&&UniverseSurfSky.report().sun,{},{timeout:120000});
 const w=await page.evaluate(()=>UniverseSurfSky.solarWindow(35,65));assert.ok(w);
 await page.evaluate(ms=>{UniverseSpeed.set(1);if(!UniverseStatus().clock.paused)document.getElementById('pauseBtn').click();const d=document.getElementById('datePick');d.value=new Date(ms).toISOString().slice(0,16);document.getElementById('goDate').click();},w.ms);
 await page.waitForFunction(()=>UniverseSurfSky.report().sun.altDeg>30,{},{timeout:30000});
 for(const feet of [30000,70000,100000,150000,200000,250000,300000]){
  const {png,...m}=await page.evaluate(feet=>UniverseEarthAltitudeCapture(feet),feet);const data=Buffer.from(png.split(',')[1],'base64');
  const file='earth-'+feet+'ft.png';writeFileSync(out+'/'+file,data);
  manifest.push({file,...m});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
  assert.equal(data.readUInt32BE(16),1920);assert.equal(data.readUInt32BE(20),1080);assert.ok(Math.abs(m.altitudeM-feet*.3048)<.01);assert.ok(m.physicalAtmosphere&&m.terrain&&m.clouds);const rgb=await page.evaluate(async png=>{const im=new Image();im.src=png;await im.decode();const c=document.createElement('canvas');c.width=1920;c.height=1080;const x=c.getContext('2d');x.drawImage(im,0,0);const p=x.getImageData(900,120,120,80).data;let v=[0,0,0];for(let i=0;i<p.length;i+=4)for(let j=0;j<3;j++)v[j]+=p[i+j];return v.map(n=>n/(p.length/4));},png);m.skyRGB=rgb;manifest.at(-1).skyRGB=rgb;writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));console.log(JSON.stringify(m));
 }
 assert.deepEqual(errors,[]);const low=manifest[0].skyRGB,high=manifest.at(-1).skyRGB;assert.ok(low[2]>95&&low[2]>low[0]*1.25,'Aircraft daylight sky too dark or not blue: '+low);assert.ok(high[2]<low[2]*.45,'Sky does not darken toward space: '+high);
}finally{if(browser)await browser.close();server.kill();}
