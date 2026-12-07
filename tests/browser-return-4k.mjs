import {chromium} from 'playwright';import {spawn,execFileSync} from 'node:child_process';import {mkdirSync,writeFileSync} from 'node:fs';import assert from 'node:assert/strict';import {PNG} from 'pngjs';
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;const output='return-4k';mkdirSync(output,{recursive:true});const manifest=[],images={};
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18765')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:1920,height:1080}});page.setDefaultTimeout(240000);
 const shaderErrors=[];page.on('pageerror',e=>console.error('Page error',e.message));page.on('console',m=>{if(/THREE.WebGLProgram|Shader Error|VALIDATE_STATUS/.test(m.text()))shaderErrors.push(m.text());});
 await page.goto('http://127.0.0.1:18765/?launchqa=1&v60=master&renderer=webgl',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseReturnProof);await page.evaluate(()=>document.querySelector('[data-mode="launch"]').click());
 await page.waitForFunction(()=>UniverseStatus().launch&&!UniverseStatus().assetLoading&&UniverseStatus().model,{},{timeout:240000});assert.equal(await page.evaluate(()=>UniverseStatus().assetVariant),'falcon-v60');
 for(const view of ['clean','early','peak','late','cooled','underside','failure-onset','breakup']){
  try{const {png,subjectMask,solarMask,...meta}=await page.evaluate(v=>UniverseReturnProof(v),view);const b=Buffer.from(png.split(',')[1],'base64');assert.equal(b.readUInt32BE(16),3840);assert.equal(b.readUInt32BE(20),2160);
   const file=view+'.png';writeFileSync(output+'/'+file,b);const image=PNG.sync.read(b),mask=PNG.sync.read(Buffer.from(subjectMask.split(',')[1],'base64'));images[view]={image,mask};const vr=meta.visualReport,th=meta.thermal;
   const issues=[];if(!(vr.surfaceMeshes>0))issues.push('No original capsule surfaces adapted');if(!(vr.clippedMeshes>0||vr.hiddenTrunkMeshes>0))issues.push('Trunk separation visual missing');
   if(['early','peak'].includes(view)&&!vr.plasmaVisible)issues.push('No plasma during heating');if(['clean','cooled'].includes(view)&&vr.plasmaVisible)issues.push('Plasma active in cold state');if(['failure-onset','breakup'].includes(view)){if(vr.plasmaVisible)issues.push('Ghost intact-capsule plasma after failure');if(vr.fragmentCount<20||!vr.fragmentKinds?.shell||!vr.fragmentKinds?.interior||!vr.fragmentKinds?.shield)issues.push('Missing original structural, cabin or shield fragments');if(vr.sourceTriangles<100||vr.originalHidden<1)issues.push('Source fragment geometry missing');if(vr.detachedFragments<1||vr.maxTravel<=0)issues.push('No actual fragment separation');if(view==='failure-onset'&&vr.wakeCount<1)issues.push('No individual fragment wakes');}
   let warm=0,n=0;for(let i=0;i<image.data.length;i+=64){const [r,g,b]=image.data.subarray(i,i+3);if(r>110&&r>g*1.35&&g>b*1.15)warm++;n++;}
   manifest.push({...meta,file,issues,warmFraction:warm/n});console.log(view,th.t,th.heatWm2,th.stain,vr); 
  }catch(e){manifest.push({view,error:e.message});console.error(view,e.message);}
  finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));}
 }
 assert.equal(manifest.filter(x=>x.file).length,8);assert.deepEqual(manifest.flatMap(x=>x.issues||[]),[]);assert.deepEqual(shaderErrors,[],'Shader compilation errors');
 const a=images.clean,b=images.cooled;let sum=0,n=0;for(let i=0;i<a.image.data.length;i+=64){if(a.mask.data[i]<220||b.mask.data[i]<220)continue;for(let c=0;c<3;c++)sum+=Math.abs(a.image.data[i+c]-b.image.data[i+c]);n+=3;}
 const surfacePixelDifference=sum/Math.max(1,n);assert.ok(n>1000&&surfacePixelDifference>4,'Persistent visible capsule discoloration');const peak=manifest.find(x=>x.proofView==='peak'),clean=manifest.find(x=>x.proofView==='clean');assert.ok(peak.warmFraction>clean.warmFraction+.0002,'Visible hot plasma color response');
 const motionDir=output+'/motion-frames';mkdirSync(motionDir,{recursive:true});const motion=[];
 for(let i=0;i<80;i++){const {png,done,...meta}=await page.evaluate(i=>UniverseReturnMotionProof(i),i);if(done)break;writeFileSync(motionDir+'/'+String(i).padStart(3,'0')+'.png',Buffer.from(png.split(',')[1],'base64'));motion.push(meta);}
 assert.ok(motion.length>=64);const broken=motion.filter(m=>m.failedAt!==null);assert.ok(broken.length>20&&broken.every(m=>!m.visualReport.plasmaVisible));assert.ok(broken.at(-1).visualReport.maxTravel>broken[1].visualReport.maxTravel);assert.ok(broken.some(m=>m.visualReport.wakeCount>0));
 execFileSync('ffmpeg',['-y','-framerate','8','-i',motionDir+'/%03d.png','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',output+'/breakup-motion.mp4'],{stdio:'inherit'});
 writeFileSync(output+'/motion-manifest.json',JSON.stringify(motion,null,2));
 writeFileSync(output+'/verification.json',JSON.stringify({surfacePixelDifference,shaderErrors,motionFrames:motion.length,nominal:manifest.find(x=>x.proofView==='cooled').thermal,views:manifest.map(x=>({view:x.proofView,issues:x.issues,thermal:{t:x.thermal?.t,heatWm2:x.thermal?.heatWm2,stain:x.thermal?.stain,glow:x.thermal?.glow},visualReport:x.visualReport}))},null,2));
}finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));if(browser)await browser.close();server.kill();}
