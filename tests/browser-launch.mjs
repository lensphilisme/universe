import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:8765')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('canvas')&&window.Lunx&&window.loadLunxAsset);
 assert.equal(await page.locator('#lcGrid').count(),1);
 assert.equal(await page.locator('#lcCockpit').count(),1);
 await page.waitForTimeout(2000);
 assert.deepEqual(errors,[]);
 console.log('Observatory startup, launch controls and JS errors checked. GPU shader and V60 visual rendering require a separate real-device run.');
}finally{if(browser)await browser.close();server.kill();}
