// From project root with the development server running and Playwright installed.
// CHROME selects a system Chromium. RENDER optionally writes the WebGL framebuffer.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const Falcon=require('../universe-falcon.js');
const snap=Falcon.runMission({vehicle:'falcon-heavy',dragonMassKg:14732,stage1ReserveKg:18000}).finalState;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:750,height:520}});let errors=0;page.setDefaultTimeout(120000);
  page.on('pageerror',err=>{if(errors++<4)console.log(err.stack.slice(0,550))});
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error')){errors++;console.log(m.text().slice(0,450))}});
  await page.goto((process.env.URL||'http://127.0.0.1:8539')+'/simulation.html?destinationqa=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.UniverseSimulation?.enterOrbit);
  const positions=await page.evaluate(()=>Object.fromEntries(['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune','phobos','deimos'].map(id=>[id,UniverseSimulation.bodyPositionKm(id,Date.UTC(2026,11,30))])));
  for(const p of Object.values(positions))assert.ok(p&&p.every(Number.isFinite));
  for(const [id,a] of [['phobos',9376],['deimos',23460]]){
   const r=Math.hypot(...positions[id].map((v,i)=>v-positions.mars[i]));
   console.log(id,r);assert.ok(Math.abs(r-a)<a*.035);
  }
  if(!process.env.FLIGHT_ONLY){
  await page.evaluate(()=>{UniverseSimulation.enterOrbit('mars',3790,0)});
  await page.waitForFunction(()=>UniverseSimulation.marsDetail()?.tiles?.resident.length>=2,null,{timeout:60000});
  console.log(await page.evaluate(()=>UniverseSimulation.marsDetail()));
  if(process.env.RENDER){
   const r=await page.evaluate(()=>UniverseDestinationCapture(1280,720));
   fs.writeFileSync(process.env.RENDER,Buffer.from(r.png.split(',')[1],'base64'));
  }
  }
  const epoch=Date.parse(process.env.DATE||'2026-12-30');
  const start=await page.evaluate(async({snap,epoch})=>{
   await UniverseEphemeris.start();
   return UniverseMarsHandoffQA(snap,epoch);
  },{snap:{position:snap.position,velocity:snap.velocity,t:snap.t},epoch});
  console.log(start);assert.ok(start.ok&&start.dv>0&&start.fuel===4245);
  for(const id of Object.keys(positions))assert.ok(start.ids.includes(id),id);
  const burn=await page.evaluate(()=>{
   const f=UniverseState.current.flight.physicalTransfer,m=f.marsStage,b=m.legs.find(l=>l.event==='TMI'),before=m.stage.fuelKg;
   for(let i=0;f.state.elapsed<b.t&&i<24;i++)UniversePhysicalAdvance(Math.min(b.t-f.state.elapsed,2592000));
   UniversePhysicalAdvance((b.end-b.t)/2);
   return {phase:f.state.propulsion.guidancePhase,thrustN:m.stage.actualThrustN,fuel:m.stage.fuelKg,before,
    flow:m.stage.massFlowKgS,deltaV:m.usedDvMps,load:f.state.load,t:f.state.elapsed,cruises:m.cruises};
  });
  console.log('Finite injection',burn);
  assert.ok(burn.phase==='mars-injection-burn'&&burn.thrustN>0&&burn.thrustN<=5e6&&burn.fuel<burn.before&&burn.flow>0&&burn.load<1.84);
  assert.ok(burn.cruises.every(c=>c.missM<1&&c.errorEstimateM<=250&&c.gravityIds.length===12));
  if(process.env.STAGE_RENDER){
   const r=await page.evaluate(async()=>{await UniverseMarsStageCaptureQA();const capture=UniverseDestinationCapture(1600,900);return {png:capture.png,audit:UniverseMarsVisualAuditQA()};});
   console.log('Stage render audit',r.audit);
   assert.ok(r.audit.visible&&r.audit.nearPass&&r.audit.stageDraws>0&&r.audit.plumeVisible&&r.audit.plumeDraws>0&&r.audit.thrustN>0&&r.audit.passes.includes('near-vehicle'));
   fs.writeFileSync(process.env.STAGE_RENDER,Buffer.from(r.png.split(',')[1],'base64'));
   if(process.env.STAGE_PORTRAIT){
    const p=await page.evaluate(()=>{const c=UniverseDestinationCapture(750,1280);return {png:c.png,audit:UniverseMarsVisualAuditQA()}});
    assert.ok(p.audit.stageDraws>r.audit.stageDraws&&p.audit.plumeDraws>r.audit.plumeDraws);
    fs.writeFileSync(process.env.STAGE_PORTRAIT,Buffer.from(p.png.split(',')[1],'base64'));
   }
   const cutoff=await page.evaluate(()=>{
    const f=UniverseState.current.flight.physicalTransfer,b=f.marsStage.legs.find(l=>l.event==='TMI');
    if(f.state.elapsed<b.end)UniversePhysicalAdvance(b.end-f.state.elapsed);
    UniverseDestinationCapture(640,360);
    return UniverseMarsVisualAuditQA();
   });
   console.log('Stage cutoff audit',cutoff);
   assert.ok(cutoff.visible&&!cutoff.plumeVisible&&cutoff.thrustN===0);
  }
  console.log(await page.evaluate(()=>{
   const f=UniverseState.current.flight.physicalTransfer,phases=new Set();
   for(let i=0;i<100&&f.marsStage.active;i++){
    UniversePhysicalAdvance(2592000);phases.add(f.state.propulsion.guidancePhase);
   }
   return [[...phases],f.to,f.stop,f.state.elapsed,f.departureWarning,f.marsStage.remaining];
  }));
  await page.waitForFunction(()=>UniverseState.current.flight.physicalTransfer.contactDem?.bodyId==='earth',{},{timeout:30000}).catch(()=>console.log('DEM identifier unavailable'));
  const end=await page.evaluate(()=>{
   const f=UniverseState.current.flight.physicalTransfer,s=f.state;
   for(let i=0;i<1300&&!f.stop&&!s.returnVehicle?.surfaceContact;i++)UniversePhysicalAdvance(10);
   const rv=s.returnVehicle;
   return {terrain:f.contactDem?.bodyId,phase:rv?.phase,stop:f.stop,failure:rv?.failure,peakG:rv?.peakG,shield:rv?.shieldRemaining,speed:rv?.contactSpeedMps,contact:rv?.surfaceContact,h:s.air?.h,elapsed:s.elapsed};
  });
  console.log(end);assert.ok(end.terrain==="earth"&&end.phase==="main"&&end.contact&&!end.failure&&end.speed<12&&end.shield>0);assert.equal(errors,0);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
