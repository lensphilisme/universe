import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='clean-dragon-lunar-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18773','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18773')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 page.on('pageerror',e=>console.error(e.message));
 const isolated=process.env.UNIVERSE_DRAGON_EXTRACT_QA==='1';
 await page.goto('http://127.0.0.1:18773/?destinationqa=1'+(isolated?'&dragonqa=extract':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseCleanDragonOrbitCapture&&window.UniverseSimulation&&window.UniverseStatus,{},{timeout:120000});
 await page.evaluate(()=>{UniverseSpeed.set(1);UniverseSimulation.enterOrbit('moon',UniverseRealism.BODIES.moon.radiusKm+100,0);});
 await page.locator('#orbitCleanDragonChase').click();
 await page.waitForFunction(()=>document.getElementById('orbitCleanDragonChase')?.textContent==='Return to observer',{},{timeout:180000});
 const {png,...meta}=await page.evaluate(async()=>await UniverseCleanDragonOrbitCapture());
 assert.equal(meta.id,'moon');if(isolated)assert.equal(meta.assetVariant,'lunx-dragon-v60','Extraction QA must use the dedicated asset, not a fallback');else assert.ok(['falcon-v60-runtime','lunx-dragon-v60'].includes(meta.assetVariant),'Do not accept lossy geometry');assert.ok(meta.geometryPolicy?.includes('source-identical'));assert.equal(meta.landingKit,false);assert.ok(meta.exteriorFinish?.meshes>0,'Shared V60 exterior finish missing');assert.ok(meta.preservedAlbedo>0,'Original paint textures not preserved');assert.ok(Math.abs(meta.altitudeKm-100)<.001);assert.ok(meta.texture.width>0);
 const bytes=Buffer.from(png.split(',')[1],'base64');assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);
 writeFileSync(out+'/LUNX-Crew-Dragon-Moon-100km-4K.png',bytes);writeFileSync(out+'/manifest.json',JSON.stringify(meta,null,2));
}finally{if(browser)await browser.close();server.kill();}
