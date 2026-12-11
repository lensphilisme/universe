import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const native=process.env.UNIVERSE_NATIVE_GPU==='1', backend=native?'webgpu':'webgl', out='planetary-runtime-'+backend;
mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18775','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const results=[];
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18775')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch(native?{headless:false,args:['--enable-unsafe-webgpu','--enable-dawn-features=allow_unsafe_apis','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader','--use-webgpu-adapter=swiftshader','--disable-vulkan-surface','--disable-dev-shm-usage']}:{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){console.log('Browser:',m.text());if(/Device Lost|device lost|GPUValidationError/.test(m.text()))errors.push(m.text());}});
 await page.goto('http://127.0.0.1:18775/?surfaceqa=1&renderer='+backend,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseSimDebug&&window.UniverseBodyData,{},{timeout:120000});
 assert.equal(await page.evaluate(()=>UniverseStatus().renderer),backend,'Renderer must not silently fall back');
 assert.equal(await page.locator('#entryPicker').count(),0,'Entry overlay must not cover the sky capture');
 await page.waitForFunction(()=>UniverseBodyData().find(x=>x.id==='phobos')?.shape?.triangles===49152,{},{timeout:45000});
 await page.waitForFunction(()=>{let names=[];UniverseSimDebug.scene().traverse(o=>{if(o.isMesh&&o.userData.type==='Asteroid · measured shape')names.push(o.userData.name)});return ['Kleopatra','Toutatis','Itokawa','Psyche'].every(n=>names.includes(n));},{},{timeout:45000});
 const shapes=await page.evaluate(()=>{let rows=[];UniverseSimDebug.scene().traverse(o=>{if(o.isMesh&&o.userData.type==='Asteroid · measured shape')rows.push({name:o.userData.name,triangles:o.geometry.index.count/3,position:o.position.toArray(),visible:o.visible});});return rows;});
 assert.equal(shapes.length,4);assert.ok(shapes.every(s=>s.triangles>100&&s.position.every(Number.isFinite)&&s.visible));results.push({shapes});
 for(const id of ['earth','moon','mars']){
  await page.evaluate(id=>{UniverseSimulation.enterOrbit(id,100,0);document.getElementById('orbitLand').click();},id);
  await page.waitForFunction(id=>UniverseStatus().surface===id&&UniverseSurfSky.readiness().demApplied&&UniverseSurfSky.report().sun,id,{timeout:120000});
  await page.evaluate(()=>UniverseSpeed.set(1));
  const solarWindow=await page.evaluate(()=>UniverseSurfSky.solarWindow(25,65));assert.ok(solarWindow);
  await page.evaluate(ms=>{const d=document.getElementById('datePick');d.value=new Date(ms).toISOString().slice(0,16);document.getElementById('goDate').click();},solarWindow.ms);
  await page.waitForFunction(ms=>Math.abs(UniverseSurfSky.report().simMs-ms)<120000&&UniverseSurfSky.report().sun.altDeg>24,solarWindow.ms,{timeout:45000});
  assert.ok(await page.evaluate(()=>UniverseSurfSky.aim('zenith').ok));
  await page.waitForFunction(()=>UniverseSurfSky.debugSky().camFwd[1]>.97,{},{timeout:30000});
  assert.equal(await page.evaluate(()=>UniverseStatus().renderer),backend,'Graphics device lost before capture');
  const nativeFrame=await page.evaluate(()=>UniverseSurfaceZenithQA());
  assert.equal(nativeFrame.renderer,backend);assert.equal(nativeFrame.surface,id);
  const png=Buffer.from(nativeFrame.png.split(',')[1],'base64');writeFileSync(out+'/'+id+'-zenith.png',png);
  const rgb=await page.evaluate(async png=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const c=document.createElement('canvas');c.width=64;c.height=36;const x=c.getContext('2d');x.drawImage(im,0,0,64,36);const p=x.getImageData(12,8,40,20).data;const s=[0,0,0];for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)s[k]+=p[i+k];return s.map(n=>n/(p.length/4));},png.toString('base64'));
  const skyReport=await page.evaluate(()=>({sky:UniverseSurfSky.report(),readiness:UniverseSurfSky.readiness(),camera:UniverseSurfSky.debugSky(),renderer:UniverseStatus().renderer}));
  results.push({id,rgb,...skyReport});writeFileSync(out+'/manifest.json',JSON.stringify(results,null,2));
  const [r,g,b]=rgb;if(id==='earth')assert.ok(b>r*1.15&&b>30,'Earth zenith '+rgb);if(id==='mars')assert.ok(r>b*1.15&&r>30,'Mars zenith '+rgb);if(id==='moon')assert.ok(Math.max(r,g,b)<30,'Moon zenith '+rgb);
  assert.equal(await page.evaluate(()=>UniverseStatus().renderer),backend);

 }
 assert.deepEqual(errors,[]);console.log(backend,JSON.stringify(results));
}finally{if(browser)await browser.close();server.kill();}
