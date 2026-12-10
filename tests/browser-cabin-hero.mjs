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
   const {png,overheadMask,windowMask,...meta}=await page.evaluate(v=>UniverseCabinCapture(v),view);
   const bytes=Buffer.from(png.split(',')[1],'base64'),file=view+'.png',p=PNG.sync.read(bytes);assert.equal(p.width,3840);assert.equal(p.height,2160);writeFileSync(output+'/'+file,bytes);
   let sum=0,sum2=0,dark=0,bright=0,n=0;for(let y=0;y<p.height;y+=8)for(let x=0;x<p.width;x+=8){const i=(y*p.width+x)*4,l=.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2];sum+=l;sum2+=l*l;dark+=l<9;bright+=l>249;n++;}
   const metrics={mean:sum/n,contrast:Math.sqrt(Math.max(0,sum2/n-(sum/n)**2)),darkFraction:dark/n,highlightFraction:bright/n};
   const issues=[];if(metrics.contrast<14)issues.push('Low image contrast');if(metrics.darkFraction>.55)issues.push('Excessive darkness');if(metrics.highlightFraction>.12)issues.push('Excessive clipped highlights');if(!meta.cutaway&&(!meta.clearCenterLine||meta.clearance<.14||meta.screenVisibility<.8))issues.push('Screen bank visibility below 80% or camera obstructed');if(view==='console'&&!meta.consoleFrame?.contained)issues.push('Console ends not fully contained in render');if(view==='console'&&(!meta.consoleOcclusion?.passed||meta.consoleOcclusion.centralSeatPixels!==0||meta.consoleOcclusion.seatOverlapPixels!==0||meta.consoleOcclusion.visibleFraction<.985))issues.push('Console foreground occlusion mask failed');
   if(view==='pilot'&&(!Number.isFinite(meta.pilotYaw)||meta.pilotYaw>5))issues.push('Pilot camera not aligned to cabin heading');
   if(meta.lightingSamples!==6)issues.push('Area-light sampling missing');
   const optics=meta.report?.glazing;if(!optics||optics.count!==2||optics.maxSpecular>.06||optics.maxClearcoat!==0||optics.framebufferBlendPanes!==2||optics.minOpticalThroughput<.90||optics.normalAdjustedPanes!==2||optics.normalAdjustedVertices<6)issues.push('Glazing optical configuration regression');
   const maps=meta.report?.surfaceMaps||{};
   for(const k of ['liner','floor','fabric','seal','windowFrame','fascia'])if(!(maps[k]>0))issues.push('Missing distinct textured surface: '+k);
   if(!meta.cutaway&&(!meta.reflectionProbe||meta.reflectionProbe.faces!==6||meta.reflectionProbe.panes!==2))issues.push('Local cabin reflection probe missing');
   const design=meta.report?.design;
   if(!design||design.panelFinishes<40||design.patternedInserts<4||Object.keys(design.seatTones||{}).length<2||design.accentStitch<1)issues.push('Cabin design material regression');
   if(windowMask){
    const wm=PNG.sync.read(Buffer.from(windowMask.split(',')[1],'base64'));let count=0,bright=0,hot=0,max=0;
    // Interior pixels only; disregard antialiased pane edges.
    for(let y=4;y<p.height-4;y+=2)for(let x=4;x<p.width-4;x+=2){const i=(y*p.width+x)*4;if(wm.data[i]<240||wm.data[i-8]<240||wm.data[i+8]<240||wm.data[i-8*p.width]<240||wm.data[i+8*p.width]<240)continue;const l=.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2];count++;bright+=l>165;hot+=l>210;max=Math.max(max,l);}
    metrics.glazing={sampledPixels:count,brightFraction:bright/Math.max(1,count),hotFraction:hot/Math.max(1,count),peak:max};
    if(count>1000&&(metrics.glazing.brightFraction>.001||metrics.glazing.hotFraction>.00005))issues.push('Excessive isolated window reflection glare');
   }else if(view==='pilot'||view==='rear-to-front')issues.push('Window glare mask missing');
   if(view==='overhead'){
    if(!overheadMask||meta.projection!=='orthographic')issues.push('Overhead subject mask or orthographic projection missing');
    else{
     const mask=PNG.sync.read(Buffer.from(overheadMask.split(',')[1],'base64'));let n=0,sum=0,sum2=0,dark=0,minX=p.width,minY=p.height,maxX=0,maxY=0;
     for(let y=0;y<p.height;y+=4)for(let x=0;x<p.width;x+=4){const i=(y*p.width+x)*4;if(mask.data[i]<200)continue;const l=.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2];n++;sum+=l;sum2+=l*l;dark+=l<30;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
     const mean=sum/Math.max(1,n),contrast=Math.sqrt(Math.max(0,sum2/Math.max(1,n)-mean*mean)),occupancy=n/((p.width/4)*(p.height/4)),spanX=(maxX-minX)/p.width,spanY=(maxY-minY)/p.height;
     metrics.subject={mean,contrast,darkFraction:dark/Math.max(1,n),occupancy,spanX,spanY};
     if(mean<70||contrast<14||metrics.subject.darkFraction>.30)issues.push('Overhead furniture insufficiently illuminated or low contrast');
     if(occupancy<.25||Math.max(spanX,spanY)<.80||minX<12||minY<12||maxX>p.width-12||maxY>p.height-12)issues.push('Overhead furniture framing too loose or clipped');
    }
   }
   if(!meta.report?.upholstery?.count||meta.report.upholstery.maxLuminance>.16||meta.report.upholstery.minLuminance<.025)issues.push('Upholstery base color regression');
   manifest.push({...meta,file,metrics,issues});console.log(view,JSON.stringify({metrics,issues,report:meta.report}));
  }catch(e){manifest.push({view,error:e.message});console.error(view,e.message);}
  finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));}
 }
 assert.equal(manifest.filter(v=>v.file).length,7);assert.ok(manifest.every(v=>!v.report?.layout?.error&&v.layoutAudit?.seatCount===4&&v.layoutAudit.clearances[0]>=.135&&v.layoutAudit.clearances[1]>=.215&&v.layoutAudit.aisle.every(x=>x>=.295)&&v.layoutAudit.consoleWallGap>=.05&&v.layoutAudit.seatWallGaps.every(x=>Number.isFinite(x)&&x>=.02)&&v.layoutAudit.seatDeckOffsets.every(x=>Number.isFinite(x)&&Math.abs(x-.008)<.01)&&v.layoutAudit.rayHits>0&&v.layoutAudit.rayWallGap>=.045),'Actual cabin-relative seat, aisle and curved liner clearance regression');assert.ok(manifest.every(v=>v.report?.classes?.fabric>0&&v.report?.classes?.metal>0&&v.report?.classes?.displayGlass>0&&v.report?.classes?.windowGlass>0));assert.deepEqual(errors,[]);assert.deepEqual(manifest.flatMap(v=>v.issues||[]),[],'Image-level QA requires another pass');
}finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));if(browser)await browser.close();server.kill();}
