import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const id=process.argv[2],out='solar-altitude-feet/'+id;mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18779','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const manifest=[],hires=JSON.parse(readFileSync('assets/tex/hires/manifest.json','utf8'));
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18779')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18779/?altitudeqa=1&destinationqa=1&realearth=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseBodyAltitudeCapture&&window.UniverseStatus&&window.UniverseSimulation,{},{timeout:120000});
 const b=await page.evaluate(id=>UniverseRealism.BODIES[id],id);
 if(id==='phobos')await page.waitForFunction(()=>UniverseBodyData().find(x=>x.id==='phobos')?.shape?.triangles===49152,{},{timeout:60000});
 await page.evaluate(({id,r})=>{UniverseSimulation.enterOrbit(id,r+30000,0);UniverseSpeed.set(1);if(!UniverseStatus().clock.paused)document.getElementById('pauseBtn').click();},{id,r:b.radiusKm});
 if(hires[id])await page.evaluate(async({name,file})=>{let mesh;UniverseSimDebug.scene().traverse(o=>{if(o.isMesh&&o.userData.name===name)mesh=o;});if(!mesh)throw Error('Target missing');const T=window.THREE,t=await new Promise((res,rej)=>new T.TextureLoader().load('assets/tex/hires/'+file,res,undefined,rej));t.colorSpace=T.SRGBColorSpace;mesh.material.map=t;mesh.material.needsUpdate=true;},{name:b.name,file:hires[id].file});
 await page.waitForFunction(id=>UniverseBodyData().find(x=>x.id===id)?.textureLoaded,id,{timeout:60000});
 const date=await page.evaluate(()=>UniverseStatus().simDate);
 for(const feet of [30000,70000,100000,150000,200000,250000,300000]){
  const {png,...m}=await page.evaluate(feet=>UniverseBodyAltitudeCapture(feet),feet),data=Buffer.from(png.split(',')[1],'base64'),file=id+'-'+feet+'ft.png';
  writeFileSync(out+'/'+file,data);manifest.push({file,...m});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
  assert.equal(data.readUInt32BE(16),1920);assert.equal(data.readUInt32BE(20),1080);assert.ok(Math.abs(m.altitudeM-feet*.3048)<.01);assert.equal(m.fov,60);assert.equal(await page.evaluate(()=>UniverseStatus().simDate),date);console.log(id,feet,JSON.stringify(m));
 }
 assert.deepEqual(errors,[]);
}finally{if(browser)await browser.close();server.kill();}
