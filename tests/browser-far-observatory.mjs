import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='far-observatory-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18772','--bind','127.0.0.1'],{stdio:'ignore'});let browser;const manifest=[];
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18772')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18772/?farqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseFarCapture&&window.UniverseStatus,{},{timeout:120000});
 for(const mode of ['deep','milkyway','interstellar','cosmic']){
  await page.evaluate(mode=>document.querySelector('[data-mode="'+mode+'"]').click(),mode);
  let cap;
  for(let i=0;i<60;i++){try{cap=await page.evaluate(()=>UniverseFarCapture());break;}catch(e){await page.waitForTimeout(1000);}}
  assert.ok(cap,'Camera did not settle: '+mode);assert.equal(cap.mode,mode);assert.equal(cap.simulation,false);if(mode!=='interstellar')assert.ok(cap.heliosphereAlpha.every(a=>a===0));
  const {png,...meta}=cap,data=Buffer.from(png.split(',')[1],'base64');assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);assert.ok(data.length>15000);
  const file=mode+'.png';writeFileSync(out+'/'+file,data);manifest.push({file,...meta});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
 }
 assert.deepEqual(errors,[]);
}finally{if(browser)await browser.close();server.kill();}
