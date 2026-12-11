import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='dragon-live-reentry-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18787','--bind','127.0.0.1'],{stdio:'ignore'});
const manifest=[],errors=[];let browser;
function save(){writeFileSync(out+'/manifest.json',JSON.stringify({captures:manifest,errors},null,2));}
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18787')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/THREE.WebGLProgram|Shader Error|VALIDATE_STATUS/.test(m.text()))errors.push(m.text());});
 await page.goto('http://127.0.0.1:18787/?destinationqa=1&renderer=webgl',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseSimulation&&window.UniverseDestinationCapture&&window.UniverseStatus,{},{timeout:120000,polling:250});
 await page.evaluate(()=>{
  UniverseSpeed.set(1);UniverseSimulation.enterOrbit('earth',UniverseRealism.BODIES.earth.radiusKm+200,0);
  if(!UniverseSimulation.startPhysicalTransfer('earth',{deorbit:true,vehicle:'dragon'}))throw Error('Actual Dragon Earth deorbit rejected');
  UniversePhysicalAdvance(0);
 });
 await page.evaluate(async()=>{await document.getElementById('physicalChase').onclick();});
 await page.waitForFunction(()=>UniverseSimulation.physicalTransferReport()?.chase,{},{timeout:120000});
 async function capture(label){
  const {png,...meta}=await page.evaluate(async()=>{
   await UniverseDestinationDetailReadyQA();
   const frame=UniverseDestinationCapture(3840,2160);
   return {...frame,report:UniverseSimulation.physicalTransferReport()};
  });
  const bytes=Buffer.from(png.split(',')[1],'base64');
  assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);
  assert.ok(bytes.length>15000);
  assert.equal(meta.id,'earth');assert.ok(meta.report.vehicle.includes('original LUNX Crew Dragon'));
  assert.ok(meta.report.visual.surfaceMeshes>0,'Original capsule surfaces required');
  assert.equal(meta.texture.width,8192,'Desktop original Earth atlas must be resident');
  if(meta.report.altitudeM>=8000)assert.equal(meta.localTerrainPatches,0,'No isolated low-altitude patch in the orbital view');
  assert.ok(meta.renderPasses.includes('distant-atmosphere')||meta.renderPasses.includes('distant-atmosphere-after-terrain'),'Actual atmosphere pass required');
  if(meta.localTerrainPatches>0){assert.ok(meta.renderPasses.indexOf('near-terrain')<meta.renderPasses.indexOf('distant-atmosphere-after-terrain'));assert.ok(meta.renderPasses.indexOf('distant-atmosphere-after-terrain')<meta.renderPasses.indexOf('near-vehicle'));}
  const file=label+'.png';writeFileSync(out+'/'+file,bytes);
  manifest.push({file,...meta});save();
  return meta.report;
 }
 const cold=await capture('01-orbital');
 assert.equal(cold.visual.plasmaVisible,false);
 let report=cold;
 async function reach(predicate){
  for(let i=0;i<1200&&!report.stop;i++){
   report=await page.evaluate(which=>{
    let r;
    for(let j=0;j<8;j++){
     r=UniversePhysicalAdvance(3600);
     const q=r.returnVehicle;
     if(r.stop||(which==='hot'?q?.glow>=.7:q?.stain>.1&&q.glow<.01))break;
    }
    return r;
   },predicate);
   if(predicate==='hot'?report.returnVehicle?.glow>=.7:report.returnVehicle?.stain>.1&&report.returnVehicle.glow<.01)return;
  }
  throw Error('Required thermal milestone not reached: '+predicate+' '+JSON.stringify({stop:report.stop,altitudeM:report.altitudeM,returnVehicle:report.returnVehicle}));
 }
 await reach('hot');const hot=await capture('02-hot-entry');
 assert.ok(hot.elapsed>cold.elapsed&&hot.altitudeM<cold.altitudeM);
 assert.ok(hot.visual.plasmaVisible&&hot.visual.glow>=.7);
 assert.ok(hot.visual.heatWm2>0&&hot.visual.speedRel>1000);
 assert.equal(hot.visual.plasmaModel,'ray-integrated turbulent plasma volume');
 assert.ok(hot.visual.plasmaSamples>=20);
 assert.equal(hot.returnVehicle.failure,null);
 await reach('cooled');const cooled=await capture('03-cooled-descent');
 assert.ok(cooled.elapsed>hot.elapsed&&cooled.visual.stain>0);
 assert.equal(cooled.visual.plasmaVisible,false);
 assert.equal(cooled.returnVehicle.failure,null);
 assert.deepEqual(errors,[]);
 console.log('Actual Dragon orbital and entry thermal captures',JSON.stringify(manifest.map(x=>({file:x.file,altitudeM:x.report.altitudeM,elapsed:x.report.elapsed,visual:x.report.visual}))));
}finally{save();if(browser)await browser.close();server.kill();}
