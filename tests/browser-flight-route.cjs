// Run from the repo root with Playwright. This is a route test, not device FPS evidence.
const {chromium,devices}=require('playwright'),{spawn}=require('node:child_process');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const dir=process.env.OUT||fs.mkdtempSync(require('node:os').tmpdir()+'/universe-');
const port=Number(process.env.PORT||18775),url='http://127.0.0.1:'+port+'/';
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});
let browser,page,errors=[];
const shot=name=>page.screenshot({path:path.join(dir,name+'.png'),scale:'css',timeout:65000});
const tap=id=>page.locator('#'+id).tap({timeout:35000});
const record=async tag=>{const log=await page.evaluate(()=>window.UniverseFlightRecorder?.currentLog?.()||'');fs.writeFileSync(path.join(dir,tag+'.log'),log);return log;};
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 page=await browser.newPage({...devices['iPhone 13'],viewport:{width:375,height:640},deviceScaleFactor:3});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,185))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load'))console.error(m.text().slice(-210));});
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});await tap('entryPickSimulation');
 console.log('entry',page.url(),dir);
 for(let i=0;i<100;i++){
  await page.waitForTimeout(3000);
  const g=await page.evaluate(()=>[document.querySelector('#launchAssetGate')?.dataset.state,document.body.className,document.querySelector('#launchAssetGateText')?.textContent?.slice(0,70),document.querySelector('#err')?.innerText?.slice(0,100)]);
  if(i%4===0||g[0]==='ready')console.log(g.join(' '));
  if(g[0]==='error'||i===99)throw Error(g.join(' ')); if(g[0]==='ready')break;
 }
 await shot('setup');
 for(const value of ['earth','moon','mars','manual'])assert.equal(await page.locator('#lcMissionDestination option[value='+value+']').count(),1);
 if(process.env.PAD_ABORT){
  await tap('wtTools');await tap('lcAbortBtn');await page.selectOption('#lcWarp','10');
  for(let i=0;i<35;i++){
   await page.waitForTimeout(1600);
   const log=await record('escape');
   const data=await page.evaluate(()=>[document.body.className,document.querySelector('#lcPhase').textContent,document.querySelector('#lcClockM').textContent]);
   console.log(i,data.join(' '));
   if(i===1||i===4)await shot('abort'+i);
   if(data[0].includes('mission-orbit'))break;
  }
  await shot('escape-end');assert.match(await record('arrival'),/dragon-escape/);assert.equal(await page.evaluate(()=>document.body.classList.contains('mission-orbit')),true);assert.deepEqual(errors,[]);console.log('PASS');return;
 }
 await page.selectOption('#lcVehicle',process.env.MOON?'falcon-heavy':'falcon9');
 for(let i=0;i<8;i++){
  console.log('step',i,await page.locator('#wtTitle').textContent());
  if(i===1)await page.selectOption('#lcMissionDestination',process.env.MOON?'moon':'earth');
  if(i===3)await page.selectOption('#lcHeatShield',process.env.MOON?'lunar':'leo');
  if(i===4){
   await page.fill('#lcDragonFuel',process.env.MOON?'25000':'0');await page.locator('#lcDragonFuel').blur();
   await shot('fuel');await page.locator('#wtBody .wt-step:not([hidden]) .wt-i').last().tap();await shot('learn');await tap('wtInfoClose');
  }
  if(i===5){await page.fill('#lcReserve',process.env.MOON?'30':'15');await page.locator('#lcReserve').blur();}
  await tap('wtNext');
 }
 await record('pad');await shot('pad');assert.equal(await page.locator('#wtSheet').isVisible(),false);
 await tap('lcIgnite');
 if(process.env.MOON){await page.waitForTimeout(1800);const now=page.locator('[data-choice=now],[data-mode=now],button:has-text("Launch now")').first();if(await now.isVisible())await now.tap();}
 await page.selectOption('#lcWarp','10000');
 const before=await page.evaluate(()=>UniverseLaunchCam.mode());await tap('lcCamEye');
 const after=await page.evaluate(()=>UniverseLaunchCam.mode());console.log('eye',before,after);assert.notEqual(before,after);
 for(let i=0;i<95;i++){
  await page.waitForTimeout(1900);
  const log=await record('flight');
  const state=await page.evaluate(()=>[document.body.className,document.querySelector('#lcPhase').textContent,document.querySelector('#lcClockM').textContent,UniverseWalkthrough.isOpen(),UniverseSpeed.get()]);
  console.log(i,state.join(' '));assert.equal(state[3],false);
  if(state[0].includes('mission-orbit')&&log.includes('activate-transfer'))break;
  if(i===2)await shot('flight');
  if(!process.env.MOON&&i===3){
   for(const expected of ['bottom','chase','orbit','booster','dragon']){
    await tap('lcCamEye');assert.equal(await page.evaluate(()=>UniverseLaunchCam.mode()),expected);
   }
   console.log('eye cycle from booster to Dragon passed');
  }
  if(i>1&&!state[0].includes('mission-orbit'))await page.locator('#lcSkip').evaluate(b=>b.click());
 }
 await page.waitForFunction(()=>document.body.classList.contains('mission-orbit'),null,{timeout:45000});
 await page.waitForTimeout(8500);const log=await record('handoff');await shot('handoff');
 assert.match(log,/activate-transfer/);assert.match(log,/departure-ui-controls/);
 assert.ok(await page.locator('#lcClockM').textContent());await tap('lcDragonReturn');
 await page.waitForTimeout(5500);await record('return');await shot('return');
 const state=JSON.parse((await record('return')).split('--- last known state ---').at(-1));
 console.log('return',state.guidance?.phase,state.guidance?.fuelKg);
 if(!process.env.MOON){
  assert.ok(state.guidance?.fuelKg<2562);
  assert.match(state.guidance.phase,/return-|earth-entry/);
 }
 await tap('lcExit');await page.waitForTimeout(2500);await record('exit');
 assert.equal(await page.evaluate(()=>document.body.classList.contains('mission-orbit')),false);
 assert.deepEqual(errors,[]);console.log('PASS');
})().catch(async e=>{console.error(e.stack);process.exitCode=1;try{await record('error');await shot('error')}catch{}}).finally(async()=>{await browser?.close();server.kill()});
