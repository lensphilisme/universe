import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dragon=process.env.UNIVERSE_DRAGON_X==='1';const out=dragon?'dragon-x-descent-4k':'physical-descent-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18771','--bind','127.0.0.1'],{stdio:'ignore'});
const manifest=[];let browser;
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18771')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 for(const id of ['moon','mars']){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce'});
  try{
   page.on('pageerror',e=>console.error(id,e.message));
   await page.goto('http://127.0.0.1:18771/?destinationqa=1',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.UniverseSimulation&&window.UniverseDestinationCapture&&window.UniverseStatus,{},{timeout:120000});
   await page.evaluate(async ({id,dragon})=>{UniverseSpeed.set(1);if(dragon)await UniverseSimulation.prepareDragonX();UniverseSimulation.enterOrbit(id,UniverseRealism.BODIES[id].radiusKm+100,0);if(!UniverseSimulation.startPhysicalTransfer(id,{deorbit:true,vehicle:dragon?'dragon-x':'generic',allowUnviable:dragon}))throw Error('Physical descent start rejected');UniversePhysicalAdvance(0);},{id,dragon});
   await page.waitForFunction(()=>UniverseSimulation.physicalTransferReport()?.demReady,{},{timeout:120000});
   const start=await page.evaluate(()=>UniverseSimulation.physicalTransferReport());
   const requested=await page.evaluate(id=>UniverseRealism.orbitState(id,UniverseRealism.BODIES[id].radiusKm+100).altitudeKm*1000,id);
   assert.ok(Math.abs(start.departureAltitudeM-requested)<2,'Departure altitude differs from selected orbit');
   assert.ok(Math.abs(start.altitudeM-requested)<15000,'Physical altitude jumped after ephemeris download');
   assert.ok(start.ephemeris,'No pinned ephemeris source');
   async function capture(label){
    const {png,...meta}=await page.evaluate(async()=>{const c=UniverseDestinationCapture(3840,2160),img=new Image();img.src=c.png;await img.decode();const cv=document.createElement('canvas');cv.width=384;cv.height=216;const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,384,216);const pixels=ctx.getImageData(12,155,82,40).data;let white=0,black=0,lum=0;for(let i=0;i<pixels.length;i+=4){const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(Math.min(r,g,b)>=250)white++;if(Math.max(r,g,b)<=5)black++;lum+=.2126*r+.7152*g+.0722*b;}const n=pixels.length/4;return {...c,report:UniverseSimulation.physicalTransferReport(),groundPixels:{whiteFraction:white/n,blackFraction:black/n,meanLuminance:lum/n}};});
    const bytes=Buffer.from(png.split(',')[1],'base64');assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);
    const file=id+'-'+label+'.png';writeFileSync(out+'/'+file,bytes);manifest.push({file,...meta});save();
    console.log(id,label,JSON.stringify({altitudeM:meta.report.altitudeM,lander:meta.report.lander,terrain:meta.report.terrain,contact:meta.report.contact,visual:meta.report.visual}));
    return {...meta.report,groundPixels:meta.groundPixels};
   }
   await page.evaluate(()=>UniversePhysicalAdvance(.25));const orbital=await capture('orbital-braking');if(dragon){assert.equal(orbital.visual.legFraction,0);assert.ok(orbital.visual.originalExteriorMeshes>0);assert.ok(orbital.visual.originalCabinMeshes>0);assert.equal(orbital.visual.legCount,4);assert.equal(orbital.visual.engineCount,4);assert.equal(orbital.visual.shieldPortCount,4);assert.ok(orbital.visual.shieldPortFraction<1);assert.equal(orbital.visual.engineInhibited,true);assert.ok(orbital.visual.retainedOriginalShieldMeshes>0,'Original capsule TPS missing');assert.ok(orbital.visual.originalClipNames.includes('V26_Dragon_hatch_open_close'));assert.ok(orbital.visual.originalClipNames.includes('V26_Dragon_nose_cone_open'));}
   for(const [label,threshold] of [['regional',30000],['local',1000],['contact',0]]){
    let report=await page.evaluate(()=>UniverseSimulation.physicalTransferReport());
    for(let i=0;i<1500&&!report.stop&&(label==='contact'||report.altitudeM>threshold);i++){
     report=await page.evaluate(({threshold,label})=>{let r;for(let j=0;j<5;j++){r=UniversePhysicalAdvance(3600);if(r.stop||(label!=='contact'&&r.altitudeM<=threshold))break;}return r;},{threshold,label});
    }
    report=await capture(label);
    if(label==='regional')assert.ok(report.terrain.some(t=>t.spanM===120000),'Regional terrain not active');
    if(label==='local')assert.ok(report.terrain.some(t=>t.spanM===6000),'Local terrain not active');
    if(label==='contact'){assert.ok(report.contact?.lowSpeed,'No low-speed physical contact');assert.ok(Math.abs(report.altitudeM)<.25,'Rendered touchdown altitude diverges from physical surface: '+report.altitudeM);assert.ok(Math.abs(report.contact.height)<.25,'Contact solver residual exceeds 25 cm');assert.equal(report.visual?.exhaustVisible,false);assert.ok(report.lander.fuelKg>1000,'Landing reserve below 1000 kg');assert.ok(report.terrain.some(t=>t.spanM===180),'Footprint terrain patch missing');assert.ok(report.visual.meshCount>100,'Refined lander hardware missing');assert.equal(report.visual.depthPartition,'near-ground depth pass');if(dragon){assert.ok(report.vehicle?.includes('LUNX Dragon X V61'));assert.equal(report.visual.legFraction,1);assert.equal(report.visual.shieldPortFraction,1);assert.ok(report.lander.tps.shieldRemaining>0);assert.equal(report.lander.tps.failure,null);if(id==='mars')assert.ok(report.lander.tps.heatLoadJm2>0);assert.ok(Math.abs(report.visual.footPlaneM)<.001);assert.ok(report.visual.refinishedMaterials>0,'Original capsule finish not corrected');assert.ok(report.groundPixels.whiteFraction<.85,'Ground clipped to white');if(report.visual.sunShadowEnabled)assert.ok(report.groundPixels.blackFraction<.85,'Daylit ground clipped to black');}else assert.ok(report.vehicle?.includes('separate from Crew Dragon'),'Powered lander identity missing');}
   }
  }catch(e){manifest.push({id,error:String(e)});save();console.error(id,e.stack||e.message);}
  finally{await page.close();}
 }
 assert.ok(['moon','mars'].every(id=>manifest.some(x=>x.file===id+'-contact.png'&&x.report?.contact?.lowSpeed)),'Both physical touchdowns required');
 assert.ok(!manifest.some(x=>x.error),'Render or descent validation failed');
}finally{save();if(browser)await browser.close();server.kill();}
