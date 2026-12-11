import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='live-cockpit-proof';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18774','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18774')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1386,height:780},deviceScaleFactor:1});
 page.on('pageerror',e=>console.error(e.message));
 await page.goto('http://127.0.0.1:18774/?destinationqa=1&dragonqa=extract&renderer=webgl',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseDestinationCapture&&window.UniverseSimulation?.cockpitDisplays,{},{timeout:120000});
 await page.evaluate(()=>{UniverseSpeed.set(1);UniverseSimulation.enterOrbit('earth',UniverseRealism.BODIES.earth.radiusKm+400,0);});
 await page.locator('#orbitDragonCabin').waitFor({state:'visible',timeout:120000});
 await page.locator('#orbitDragonCabin').click({force:true,timeout:120000});
 await page.waitForFunction(()=>document.getElementById('orbitDragonCabin')?.textContent==='Outside Crew Dragon',{},{timeout:180000});
 const cloudAtlas=await page.evaluate(async()=>{await UniverseCloudAtlas.prepare();return UniverseCloudAtlas.report();});
 // Fail honestly if the installed archive is not the actual bound cloud map.
 assert.equal(cloudAtlas.actualWidth,8192,'Desktop proof requires archived 8K clouds');
 assert.equal(cloudAtlas.destinationWidth,8192,'Destination scene must share the actual 8K cloud texture');
 assert.equal(cloudAtlas.destinationVisible,true,'Original cloud layer must be visible');
 const proof=[];
 const full4k=process.env.UNIVERSE_CABIN_4K==='1';
 for(const altitude of [400,650]){
  await page.evaluate(h=>UniverseSimulation.updateOrbitDistance(UniverseRealism.BODIES.earth.radiusKm+h),altitude);
  // A native frame must actually consume the observation, not just inspect the data adapter.
  await page.waitForFunction(h=>{const r=UniverseSimulation.cockpitDisplays(),s=UniverseSimulation.observerState();return r?.bound===3&&r.updates>0&&r.lastData?.altitudeM!=null&&Math.abs(r.lastData.altitudeM-s.referenceAltitudeM)<100&&Math.abs(s.referenceAltitudeM-h*1000)<30000;},altitude,{timeout:120000});
  const detail=await page.evaluate(()=>UniverseDestinationDetailReadyQA());
  assert.equal(detail.id,'earth');assert.ok(detail.width>=8192,'Desktop cockpit proof requires the original 8K Earth atlas');
  const {png,...meta}=await page.evaluate(()=>UniverseDestinationCapture(1386,780));
  assert.ok(meta.texture.width>=8192,'Capture must use the loaded 8K map');
  assert.equal(meta.cloudAtlas.destinationWidth,8192,'Capture must use actual 8K cloud layer');
  const r=await page.evaluate(()=>({display:UniverseSimulation.cockpitDisplays(),observer:UniverseSimulation.observerState()}));
  assert.deepEqual(r.display.ids,[1,2,3]);assert.ok(r.display.meshes.length>=3);assert.ok(r.display.updates>0);
  assert.equal(r.display.lastData.source,'ANALYTICAL ORBIT');assert.ok(Math.abs(r.display.lastData.speedMps-r.observer.relativeSpeedMps)<1);
  assert.equal(r.observer.camera,'cabin');assert.equal(r.display.pages[0].rows[4][1],'—','Unmodeled fuel must not be invented');
  const b=Buffer.from(png.split(',')[1],'base64');assert.equal(b.readUInt32BE(16),1386);assert.equal(b.readUInt32BE(20),780);assert.ok(b.length>10000);
  writeFileSync(out+'/original-dragon-cockpit-'+altitude+'km.png',b);
  // Quantify the exact upper-wall regions that were washed out in the
  // previous accepted 780p capture. Use unedited native framebuffer pixels.
  const lighting=await page.evaluate(async png=>{
   const image=new Image();image.src=png;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
   const g=canvas.getContext('2d');g.drawImage(image,0,0);
   const regions=[[0,0,410,190],[980,0,1386,190],[530,0,850,70]];
   return regions.map(([x,y,X,Y])=>{
    const data=g.getImageData(x,y,X-x,Y-y).data,values=[];
    for(let i=0;i<data.length;i+=4)values.push(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]);
    values.sort((a,b)=>a-b);
    return {mean:values.reduce((a,b)=>a+b,0)/values.length,p90:values[Math.floor(.9*values.length)],brightFraction:values.filter(v=>v>235).length/values.length};
   });
  },png);
  const surfaces=await page.evaluate(()=>UniverseCabinSurfaceAudit());
  proof.push({altitude,...r,render:meta,lighting,detail,surfaces});
  writeFileSync(out+'/manifest.json',JSON.stringify(proof,null,2));
  if(altitude===400){
   // Keep capturing the remaining native views even when lighting fails; fail the run at the end.
   proof[proof.length-1].lightingPassed=lighting.every(r=>r.brightFraction<.5&&r.mean>95);
   if(full4k){const cap=await page.evaluate(()=>UniverseDestinationCapture(3840,2160));const bytes=Buffer.from(cap.png.split(',')[1],'base64');assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);writeFileSync(out+'/original-dragon-cockpit-400km-4k.png',bytes);}
  }
  writeFileSync(out+'/manifest.json',JSON.stringify(proof,null,2));
 }
 // Switch the real camera, not the spacecraft or its simulated orbit.
 for(const mode of ['screens','window-fwd','window-side']){
  await page.locator('#orbitDragonCabinView').selectOption(mode);
  await page.waitForFunction(m=>{const o=UniverseSimulation.observerState();return o?.cabinMode===m&&o.cabinDirectReport?.mode===m;},mode,{timeout:120000});
  const {png,...meta}=await page.evaluate(()=>UniverseDestinationCapture(1386,780));
  const obs=await page.evaluate(()=>UniverseSimulation.observerState());
  const camera=obs.cabinDirectReport;
  assert.equal(camera.mode,mode);
  assert.equal(camera.visible,camera.total,'Original geometry obstructs camera '+mode);
  assert.ok(mode==='screens'?camera.meshes.length>=3:camera.meshes.length===1);
  const direction=camera.localTarget.map((v,i)=>v-camera.localEye[i]);
  const norm=Math.hypot(...direction);
  const dot=direction.reduce((v,n,i)=>v+n*camera.normal[i],0)/norm;
  assert.ok(dot<-.9999,'Camera is not straight-on to the original geometry');
  const b=Buffer.from(png.split(',')[1],'base64');
  assert.equal(b.readUInt32BE(16),1386);assert.equal(b.readUInt32BE(20),780);
  writeFileSync(out+'/original-dragon-'+mode+'.png',b);
  if(full4k){const cap=await page.evaluate(()=>UniverseDestinationCapture(3840,2160));const bytes=Buffer.from(cap.png.split(',')[1],'base64');assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);writeFileSync(out+'/original-dragon-'+mode+'-4k.png',bytes);}
  writeFileSync(out+'/'+mode+'.json',JSON.stringify({observer:obs,render:meta},null,2));
 }
 assert.ok(proof[0].lightingPassed,'Upper cabin overexposure/underexposure: '+JSON.stringify(proof[0].lighting));
 assert.ok(proof[1].display.updates>proof[0].display.updates);
 assert.notEqual(proof[1].display.pages[1].rows[0][1],proof[0].display.pages[1].rows[0][1]);
 assert.notEqual(proof[1].display.pages[1].rows[1][1],proof[0].display.pages[1].rows[1][1]);
}finally{if(browser)await browser.close();server.kill();}
