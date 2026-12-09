import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='earth-distance-1080';mkdirSync(out,{recursive:true});const server=spawn('python3',['-m','http.server','18776','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const R=6371,alts=[30000,40000,80000,100000,150000,200000,300000],manifest=[];
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18776')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18776/?destinationqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseDestinationCapture&&window.UniverseStatus&&window.UniverseSimulation,{},{timeout:120000});
 await page.evaluate(()=>{UniverseSimulation.enterOrbit('earth',36371,0);UniverseSpeed.set(1);if(!UniverseStatus().clock.paused)document.getElementById('pauseBtn').click();});
 await page.waitForFunction(()=>UniverseStatus().orbit?.id==='earth',{},{timeout:30000});
 // Use the same real orbit renderer and its real materials, with the existing
 // high resolution texture forced resident during the whole controlled series.
 await page.evaluate(async()=>{const scene=UniverseSimDebug.scene();let earth;scene.traverse(o=>{if(o.isMesh&&o.userData.name==='Earth'&&o.geometry.type==='SphereGeometry')earth=o;});if(!earth)throw Error('Actual Earth mesh missing');const T=window.THREE;const t=await new Promise((res,rej)=>new T.TextureLoader().load('assets/tex/hires/earth.jpg',res,undefined,rej));t.colorSpace=T.SRGBColorSpace;earth.material.map=t;earth.material.needsUpdate=true;});
 await page.waitForFunction(()=>{const r=UniverseDestinationCapture(320,180);return r.cloudTexture>0&&r.texture.width>=2048;},{},{timeout:60000});
 const date=await page.evaluate(()=>UniverseStatus().simDate);
 for(const altitude of alts){
  const range=R+altitude;
  const cap=await page.evaluate(range=>{UniverseSimulation.updateOrbitDistance(range);return UniverseDestinationCapture(1920,1080);},range);
  const {png,...meta}=cap,data=Buffer.from(png.split(',')[1],'base64');
  assert.equal(data.readUInt32BE(16),1920);assert.equal(data.readUInt32BE(20),1080);assert.equal(meta.rangeKm,range);assert.equal(meta.fov,60);assert.ok(meta.simulation);assert.equal(await page.evaluate(()=>UniverseStatus().simDate),date,'Clock must remain frozen');
  assert.ok(meta.texture.width>=2048&&meta.cloudTexture>0,'Measured textures not ready '+JSON.stringify(meta.texture));
  const expected=1080*Math.tan(Math.asin(R/range))/Math.tan(Math.PI/6);
  const measured=await page.evaluate(async png=>{const im=new Image();im.src=png;await im.decode();const c=document.createElement('canvas');c.width=1920;c.height=1080;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);const p=ctx.getImageData(0,0,1920,1080).data;let minY=1080,maxY=-1,minX=1920,maxX=-1;for(let y=300;y<780;y++)for(let x=700;x<1220;x++){const i=(y*1920+x)*4;if(p[i]+p[i+1]+p[i+2]>85&&(p[i+2]>p[i]*1.08||p[i+1]>p[i]*1.08)){minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);}}return {width:maxX-minX+1,height:maxY-minY+1};},png);
  const file='earth-'+altitude+'km.png';writeFileSync(out+'/'+file,data);
  manifest.push({file,altitudeKm:altitude,expectedDiskPixels:expected,measured,...meta});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
  console.log(altitude,JSON.stringify({expected,measured,texture:meta.texture,range:meta.rangeKm,angular:meta.angularDeg}));
 }
 assert.deepEqual(errors,[]);
 assert.ok(manifest.every(m=>m.measured.height>m.expectedDiskPixels*.65&&m.measured.height<m.expectedDiskPixels*1.15),'Rendered disk scaling disagrees with analytic size');
}finally{if(browser)await browser.close();server.kill();}
