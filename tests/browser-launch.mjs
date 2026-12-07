import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18765')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18765'+(process.env.UNIVERSE_DEEP_QA==='1'?'?launchqa=1':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('canvas')&&window.UniverseStatus,{},{timeout:120000});
 assert.equal(await page.locator('#lcGrid').count(),1);
 assert.equal(await page.locator('#lcCockpit').count(),1);
 if(process.env.UNIVERSE_DEEP_QA==='1'){
  await page.evaluate(()=>document.querySelector('[data-mode="launch"]').click());
  await page.waitForSelector('[data-launchpad]',{state:'attached'});
  await page.evaluate(()=>{const s=document.getElementById('dSpeedHud');if(s){s.value='4';s.dispatchEvent(new Event('change',{bubbles:true}));}});
  await page.evaluate(()=>document.querySelector('[data-launchpad]').click());
  await page.waitForFunction(()=>UniverseStatus().launch,{},{timeout:90000});
  await page.waitForFunction(()=>!UniverseStatus().assetLoading,{},{timeout:120000});
  if(existsSync('assets/models/launchpad/manifest.json'))assert.equal(await page.evaluate(()=>UniverseStatus().pad),true,'published GLB imported');
  if(existsSync('assets/terrain/earth.json'))await page.waitForFunction(()=>!!UniverseStatus().terrain,{},{timeout:15000});
  console.log('Launch snapshot',await page.evaluate(()=>UniverseStatus()));
  /* No screenshot here: SwiftShader capture of the V60 surface can hang
     for minutes; status/clip assertions are the regression gate. */
  if(existsSync('assets/models/falcon-v60/manifest.json'))assert.equal(await page.evaluate(()=>UniverseStatus().clips),42,'all original clips loaded');
 }
 await page.waitForTimeout(2000);
 assert.deepEqual(errors,[]);
 const err=await page.locator('#err').evaluate(e=>getComputedStyle(e).display==='none'?'':e.textContent);
 assert.equal(err,'','render loop error');
 console.log('Observatory startup, launch controls and JS errors checked. GPU and original model still require real-device QA.');
}finally{if(browser)await browser.close();server.kill();}
