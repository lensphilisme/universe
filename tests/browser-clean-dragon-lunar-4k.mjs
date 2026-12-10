import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const full=process.env.UNIVERSE_DRAGON_CAPTURE_4K==='1'||process.env.UNIVERSE_DRAGON_EXTRACT_QA==='1',width=full?3840:1386,height=full?2160:780,resolution=full?'4K':'780p';
const out='clean-dragon-lunar-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18773','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18773')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 const gpu=process.env.UNIVERSE_DRAGON_WEBGPU_QA==='1',phone=process.env.UNIVERSE_DRAGON_PHONE_QA==='1';
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',...(gpu?['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader']:[])]});
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:720},screen:phone?{width:390,height:844}:{width:1920,height:1080},deviceScaleFactor:1,isMobile:phone,hasTouch:phone});
 page.on('pageerror',e=>console.error(e.message));
 const isolated=process.env.UNIVERSE_DRAGON_EXTRACT_QA==='1';
 await page.goto('http://127.0.0.1:18773/?destinationqa=1'+(isolated?'&dragonqa=extract':'')+(gpu?'&renderer=webgpu':'&renderer=webgl'),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseCleanDragonOrbitCapture&&window.UniverseSimulation&&window.UniverseStatus,{},{timeout:120000});
 const multi=process.env.UNIVERSE_DRAGON_MULTI_QA==='1',bodies=multi?[['moon',100],['earth',400],['mars',250]]:[['moon',100]];
 let source=null;const captures=[];
 for(const [id,altitude] of bodies){
  await page.evaluate(({id,altitude})=>{UniverseSpeed.set(1);UniverseSimulation.enterOrbit(id,UniverseRealism.BODIES[id].radiusKm+altitude,0);},{id,altitude});
  await page.locator('#orbitCleanDragonChase').waitFor({state:'visible',timeout:120000});
  await page.locator('#orbitCleanDragonChase').click({timeout:120000,force:true});
  await page.waitForFunction(()=>document.getElementById('orbitCleanDragonChase')?.textContent==='Return to observer',{},{timeout:180000});
  const {png,...meta}=await page.evaluate(({id,altitude,width,height})=>UniverseCleanDragonOrbitCapture(id,altitude,width,height),{id,altitude,width,height});
  assert.equal(meta.id,id);if(gpu)assert.equal(meta.rendererBackend,'webgpu','WebGPU QA must not silently fall back to WebGL');if(isolated)assert.equal(meta.assetVariant,'lunx-dragon-v60','Extraction QA must use the dedicated asset, not a fallback');else assert.ok(['falcon-v60-runtime','lunx-dragon-v60'].includes(meta.assetVariant),'Do not accept lossy geometry');
  if(source===null)source=meta.assetVariant;assert.equal(meta.assetVariant,source,'Vehicle asset changed across planetary orbits');
  assert.ok(meta.geometryPolicy?.includes('source-identical'));assert.equal(meta.landingKit,false);assert.ok(meta.exteriorFinish?.meshes>0);assert.ok(meta.preservedAlbedo>0);assert.ok(meta.authoredPaintPanels>0,'Original LUNX paint finish missing');assert.ok(meta.linerDepthBias>0,'Section liner depth separation missing');assert.equal(meta.cabinGlazing?.closedPaneFrontSide,2,'Original two optical panes must be rendered without duplicate backfaces');assert.equal(meta.cabinGlazing.framebufferBlendPanes,2);assert.ok(meta.cabinGlazing.minOpticalThroughput>=.90);assert.ok(Math.abs(meta.altitudeKm-altitude)<.001);assert.ok(meta.texture.width>0);
  assert.deepEqual(meta.renderPasses,id==='moon'?['distant-world','clear-depth','near-vehicle']:['distant-world','distant-atmosphere','clear-depth','near-vehicle'],'Atmosphere must never render over nearby spacecraft');
  assert.ok(meta.texture.width>=(phone?4096:8192),'Measured orbital imagery must be ready before proof');
  const bytes=Buffer.from(png.split(',')[1],'base64');assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),height);
  const name=id[0].toUpperCase()+id.slice(1);
  writeFileSync(out+'/LUNX-Crew-Dragon-'+name+'-'+altitude+'km-'+resolution+'.png',bytes);
  if(id==='moon')writeFileSync(out+'/manifest.json',JSON.stringify(meta,null,2));
  captures.push(meta);writeFileSync(out+'/flight-consistency.json',JSON.stringify(captures,null,2));
  if(process.env.UNIVERSE_DRAGON_CABIN_QA==='1'){
   const before=await page.evaluate(()=>UniverseSimulation.observerState());
   assert.equal(before.id,id);assert.equal(before.feltG,0);assert.ok(before.gravityMps2>0);
   await page.locator('#orbitDragonCabin').waitFor({state:'visible',timeout:120000});
   await page.locator('#orbitDragonCabin').click({timeout:120000,force:true});
   await page.waitForFunction(()=>document.getElementById('orbitDragonCabin')?.textContent==='Outside Crew Dragon',{},{timeout:180000});
   const {png:cabinPNG,...cabinMeta}=await page.evaluate(({width,height})=>UniverseDestinationCapture(width,height),{width,height});
   const after=await page.evaluate(()=>UniverseSimulation.observerState());
   assert.equal(after.camera,'cabin');assert.equal(after.id,id);assert.equal(after.kind,before.kind);
   assert.ok(Math.abs(after.referenceAltitudeM-before.referenceAltitudeM)<2000);
   assert.ok(Math.abs(after.relativeSpeedMps-before.relativeSpeedMps)<.001);
   assert.equal(after.feltG,0);
   const b=Buffer.from(cabinPNG.split(',')[1],'base64');assert.equal(b.readUInt32BE(16),width);assert.equal(b.readUInt32BE(20),height);
   writeFileSync(out+'/LUNX-Crew-Dragon-'+name+'-cabin-'+resolution+'.png',b);
   const optical=await page.evaluate(async ({width,height})=>{
    const proof=UniverseDragonWindowProof(width,height);
    async function pixels(src){const img=new Image();img.src=src;await img.decode();const c=document.createElement('canvas');c.width=width;c.height=height;const g=c.getContext('2d');g.drawImage(img,0,0);return g;}
    const [a,b]=await Promise.all([pixels(proof.visible),pixels(proof.open)]);
    return proof.points.map(p=>{
     if(p.x<5||p.y<5||p.x>width-5||p.y>height-5)return {...p,error:'pane not in view'};
     const x=Math.round(p.x)-3,y=Math.round(p.y)-3,A=a.getImageData(x,y,7,7).data,B=b.getImageData(x,y,7,7).data;
     let delta=0,peak=0,openMean=0;
     for(let i=0;i<A.length;i+=4){for(let k=0;k<3;k++){const d=Math.abs(A[i+k]-B[i+k]);delta+=d;peak=Math.max(peak,d);openMean+=B[i+k];}}
     return {...p,meanDifference:delta/(49*3),peakDifference:peak,openMean:openMean/(49*3)};
    });
   },{width,height});
   writeFileSync(out+'/cabin-'+id+'.json',JSON.stringify({before,after,render:cabinMeta,optical},null,2));
   for(const p of optical){assert.ok(!p.error,JSON.stringify(p));assert.deepEqual(p.obstacles,[],'Opaque geometry blocks the actual window: '+p.name);assert.ok(p.meanDifference<30,'Glazing obscures the actual world: '+JSON.stringify(p));}
  }
 }
}finally{if(browser)await browser.close();server.kill();}
