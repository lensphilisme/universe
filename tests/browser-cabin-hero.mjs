import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
const output='cabin-hero-4k';mkdirSync(output,{recursive:true});
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1'],{stdio:'ignore'});
const views=['pilot','aisle','beauty','rear-to-front','overhead','seats','console'],manifest=[];let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18765')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18765/?launchqa=1&v60=master',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseCabinCapture&&window.UniverseStatus,{},{timeout:120000});
 await page.evaluate(()=>document.querySelector('[data-mode="launch"]').click());
 await page.waitForFunction(()=>UniverseStatus().launch&&!UniverseStatus().assetLoading&&UniverseStatus().model,{},{timeout:240000});
 for(const view of views){
  try{
   const {png,...meta}=await page.evaluate(v=>UniverseCabinCapture(v),view);
   const bytes=Buffer.from(png.split(',')[1],'base64'),file=view+'.png',p=PNG.sync.read(bytes);assert.equal(p.width,3840);assert.equal(p.height,2160);writeFileSync(output+'/'+file,bytes);
   let sum=0,sum2=0,dark=0,bright=0,n=0;for(let y=0;y<p.height;y+=8)for(let x=0;x<p.width;x+=8){const i=(y*p.width+x)*4,l=.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2];sum+=l;sum2+=l*l;dark+=l<9;bright+=l>249;n++;}
   const metrics={mean:sum/n,contrast:Math.sqrt(Math.max(0,sum2/n-(sum/n)**2)),darkFraction:dark/n,highlightFraction:bright/n};
   const issues=[];if(metrics.contrast<14)issues.push('Low image contrast');if(metrics.darkFraction>.55)issues.push('Excessive darkness');if(metrics.highlightFraction>.12)issues.push('Excessive clipped highlights');if(!meta.cutaway&&(!meta.clearCenterLine||meta.clearance<.14||meta.screenVisibility<.8))issues.push('Screen bank visibility below 80% or camera obstructed');if(view==='console'&&!meta.consoleFrame?.contained)issues.push('Console ends not fully contained in render');if(view==='console'&&(!meta.consoleOcclusion?.passed||meta.consoleOcclusion.centralSeatPixels!==0||meta.consoleOcclusion.seatOverlapPixels!==0||meta.consoleOcclusion.visibleFraction<.985))issues.push('Console foreground occlusion mask failed');
   if(view==='pilot'&&(!Number.isFinite(meta.pilotYaw)||meta.pilotYaw>5))issues.push('Pilot camera not aligned to cabin heading');
   if(meta.lightingSamples!==6)issues.push('Area-light sampling missing');
   if(!meta.report?.upholstery?.count||meta.report.upholstery.maxLuminance>.16||meta.report.upholstery.minLuminance<.025)issues.push('Upholstery base color regression');
   manifest.push({...meta,file,metrics,issues});console.log(view,JSON.stringify({metrics,issues,report:meta.report}));
  }catch(e){manifest.push({view,error:e.message});console.error(view,e.message);}
  finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));}
 }
 assert.equal(manifest.filter(v=>v.file).length,7);assert.ok(manifest.every(v=>!v.report?.layout?.error&&v.layoutAudit?.seatCount===4&&v.layoutAudit.clearances[0]>=.135&&v.layoutAudit.clearances[1]>=.215&&v.layoutAudit.aisle.every(x=>x>=.295)&&v.layoutAudit.consoleWallGap>=.05&&v.layoutAudit.seatWallGaps.every(x=>Number.isFinite(x)&&x>=.02)&&v.layoutAudit.seatDeckOffsets.every(x=>Number.isFinite(x)&&Math.abs(x-.008)<.01)&&v.layoutAudit.rayHits>0&&v.layoutAudit.rayWallGap>=.045),'Actual cabin-relative seat, aisle and curved liner clearance regression');assert.ok(manifest.every(v=>v.report?.classes?.fabric>0&&v.report?.classes?.metal>0&&v.report?.classes?.displayGlass>0&&v.report?.classes?.windowGlass>0));assert.deepEqual(errors,[]);assert.deepEqual(manifest.flatMap(v=>v.issues||[]),[],'Image-level QA requires another pass');
}finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));if(browser)await browser.close();server.kill();}
