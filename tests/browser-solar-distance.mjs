import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const id=process.argv[2],out=process.env.UNIVERSE_DISTANCE_OUTPUT||'solar-distance-1080/'+id;mkdirSync(out,{recursive:true});const server=spawn('python3',['-m','http.server','18777','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const alts=[30000,40000,80000,100000,150000,200000,300000],manifest=[],hires=JSON.parse(readFileSync('assets/tex/hires/manifest.json','utf8'));
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18777')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18777/?destinationqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseDistanceCapture&&window.UniverseStatus&&window.UniverseSimulation,{},{timeout:120000});
 const b=await page.evaluate(id=>UniverseRealism.BODIES[id],id);assert.ok(b);
 if(id==='phobos')await page.waitForFunction(()=>UniverseBodyData().find(x=>x.id==='phobos')?.shape?.triangles===49152,{},{timeout:60000});
 await page.evaluate(({id,r})=>{UniverseSimulation.enterOrbit(id,r+30000,0);UniverseSpeed.set(1);if(!UniverseStatus().clock.paused)document.getElementById('pauseBtn').click();},{id,r:b.radiusKm});
 if(hires[id])await page.evaluate(async({name,file})=>{const scene=UniverseSimDebug.scene();let mesh;scene.traverse(o=>{if(o.isMesh&&o.userData.name===name)mesh=o;});if(!mesh)throw Error('Target missing '+name);const T=window.THREE,t=await new Promise((res,rej)=>new T.TextureLoader().load('assets/tex/hires/'+file,res,undefined,rej));t.colorSpace=T.SRGBColorSpace;mesh.material.map=t;mesh.material.needsUpdate=true;},{name:b.name,file:hires[id].file});
 await page.waitForFunction(()=>{const r=UniverseDistanceCapture(30000,320,180);return r.texture.width>0&&(r.id!=='earth'||r.cloudTexture>0);},{},{timeout:60000});
 const date=await page.evaluate(()=>UniverseStatus().simDate);
 for(const altitude of alts){
  const {png,mask,...meta}=await page.evaluate(a=>UniverseDistanceCapture(a,1920,1080),altitude),data=Buffer.from(png.split(',')[1],'base64');
  assert.equal(data.readUInt32BE(16),1920);assert.equal(data.readUInt32BE(20),1080);assert.equal(meta.fov,60);assert.equal(meta.rangeKm,b.radiusKm+altitude);assert.ok(Math.abs(meta.centerRangeKm-meta.rangeKm)<1e-6);assert.equal(await page.evaluate(()=>UniverseStatus().simDate),date);
  const expected=1080*Math.tan(Math.asin(b.radiusKm/meta.rangeKm))/Math.tan(Math.PI/6);
  const measured=await page.evaluate(async mask=>{const im=new Image();im.src=mask;await im.decode();const c=document.createElement('canvas');c.width=1920;c.height=1080;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);const p=ctx.getImageData(0,0,1920,1080).data;let minY=1080,maxY=-1,minX=1920,maxX=-1,count=0;for(let y=0;y<1080;y++)for(let x=0;x<1920;x++){const i=(y*1920+x)*4;if(p[i]>127){minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);count++;}}return {width:count?maxX-minX+1:0,height:count?maxY-minY+1:0,count,clipped:count>0&&(minY===0||maxY===1079||minX===0||maxX===1919)};},mask);
  const file=id+'-'+altitude+'km.png';writeFileSync(out+'/'+file,data);manifest.push({file,expectedMeanSpherePixels:expected,measured,...meta});writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
  if(id!=='phobos'){const eq=b.equatorialRadiusKm||b.radiusKm,pol=b.polarRadiusKm||b.radiusKm;assert.ok(Math.abs(meta.physicalAxesKm[0]-2*eq)<2*eq*.003);assert.ok(Math.abs(meta.physicalAxesKm[1]-2*pol)<2*pol*.003);const lower=1080*Math.tan(Math.asin(pol/meta.rangeKm))/Math.tan(Math.PI/6),upper=1080*Math.tan(Math.asin(eq/meta.rangeKm))/Math.tan(Math.PI/6);assert.ok(measured.height>=Math.min(1080,lower)*.98-2&&measured.height<=Math.min(1080,upper)*1.02+2,'Mask mismatch '+JSON.stringify({id,altitude,measured,lower,upper}));}
  else {assert.ok(meta.physicalAxesKm.every(v=>v>15&&v<30),'Measured Phobos actual km axes');assert.ok(measured.width<=2&&measured.height<=2,'Do not inflate subpixel Phobos');}
  console.log(id,altitude,JSON.stringify({expected,measured,axes:meta.physicalAxesKm,texture:meta.texture,range:meta.rangeKm}));
 }
 assert.deepEqual(errors,[]);
}finally{if(browser)await browser.close();server.kill();}
