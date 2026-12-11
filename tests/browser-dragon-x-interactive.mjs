import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='dragon-x-interactive-4k';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18773','--bind','127.0.0.1'],{stdio:'ignore'});let browser;const manifest=[];
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18773')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 page.on('pageerror',e=>console.error(e.message));
 await page.goto('http://127.0.0.1:18773/?destinationqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseSimulation?.prepareDragonX&&window.UniverseDestinationCapture,{},{timeout:120000});
 await page.evaluate(()=>UniverseSimulation.prepareDragonX().then(()=>true));
 const report=()=>page.evaluate(()=>UniverseSimulation.physicalTransferReport());
 const advance=s=>page.evaluate(s=>UniversePhysicalAdvance(s),s);
 const click=action=>page.locator('#dragonKitControls button[data-action="'+action+'"]').click();
 async function capture(name){
  const c=await page.evaluate(()=>({...UniverseDestinationCapture(3840,2160),report:UniverseSimulation.physicalTransferReport()}));
  const {png,...metadata}=c,bytes=Buffer.from(png.split(',')[1],'base64');
  assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);
  writeFileSync(out+'/'+name+'.png',bytes);manifest.push({name,...metadata});save();return c.report;
 }
 await page.evaluate(()=>{UniverseSpeed.set(1);UniverseSimulation.enterOrbit('moon',UniverseRealism.BODIES.moon.radiusKm+100,0);if(!UniverseSimulation.startPhysicalTransfer('moon',{deorbit:true,vehicle:'dragon-x',allowUnviable:true}))throw Error('start rejected');UniversePhysicalAdvance(0);});
 await click('engines-disarm');await advance(.25);const a=await capture('petals-stowed');assert.equal(a.lander.massKg,25700);assert.equal(a.lander.legFraction,0);assert.equal(a.lander.thrustN,0);
 await click('legs-deploy');await advance(4);const b=await capture('petals-partial');assert.ok(b.lander.legFraction>.45&&b.lander.legFraction<.55);
 await advance(4);const d=await capture('petals-deployed');assert.equal(d.lander.legFraction,1);assert.equal(d.lander.fuelKg,a.lander.fuelKg);
 await click('legs-retract');await advance(8);assert.equal((await report()).lander.legFraction,0);
 await click('ports-open');await advance(2.5);assert.equal((await report()).lander.tps.portFraction,1);assert.equal((await report()).lander.thrustN,0);
 await click('ports-close');await advance(2.5);assert.equal((await report()).lander.tps.portFraction,0);
 await page.evaluate(()=>{UniverseSimulation.enterOrbit('earth',UniverseRealism.BODIES.earth.radiusKm+400,0);if(!UniverseSimulation.startPhysicalTransfer('earth',{deorbit:true,vehicle:'dragon-x',kitFuelKg:500}))throw Error('Earth start rejected');UniversePhysicalAdvance(0);});
 const attached=await capture('earth-kit-attached');assert.equal(attached.returnVehicle.massKg,12200);assert.equal(attached.visual.kitAttached,true);
 await click('chutes-manual');await click('drogue');assert.equal((await report()).returnVehicle.phase,'capsule');
 const beforeSeparation=await report();
 await click('jettison-kit');const detached=await capture('earth-main-shield-exposed');assert.equal(detached.returnVehicle.massKg,9500);assert.equal(detached.returnVehicle.separatedKit.massKg,2700);assert.equal(detached.visual.kitAttached,false);assert.deepEqual(detached.positionM,beforeSeparation.positionM);
 const debris=detached.returnVehicle.separatedKit;
 assert.deepEqual(debris.positionM,beforeSeparation.positionM);
 // The production separation command applies an equal-and-opposite
 // impulse, not identical capsule velocity. Verify momentum conservation.
 const total=detached.returnVehicle.massKg+debris.massKg;
 assert.equal(total,beforeSeparation.returnVehicle.massKg);
 const com=detached.velocityMps.map((v,i)=>(v*detached.returnVehicle.massKg+debris.velocityMps[i]*debris.massKg)/total);
 const error=Math.hypot(...com.map((v,i)=>v-beforeSeparation.velocityMps[i]));
 const relative=Math.hypot(...detached.velocityMps.map((v,i)=>v-debris.velocityMps[i]));
 assert.ok(error<1e-7,'Separation center-of-mass velocity changed: '+error);
 assert.ok(Math.abs(relative-.5)<1e-7,'Configured separation relative speed not preserved: '+relative);
 manifest.push({separation:{centerOfMassVelocityErrorMps:error,relativeSpeedMps:relative,totalMassKg:total}});
 manifest.push({result:'live controls and separation passed'});save();
}finally{save();if(browser)await browser.close();server.kill();}
