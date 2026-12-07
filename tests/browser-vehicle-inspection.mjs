import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const output='vehicle-4k';mkdirSync(output,{recursive:true});
const manifest=[];
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18765')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 page.on('pageerror',e=>console.error('Page error',e.message));
 await page.goto('http://127.0.0.1:18765/?launchqa=1&v60=master',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseStatus&&window.UniverseVehicleInspection,{},{timeout:120000});
 await page.evaluate(()=>document.querySelector('[data-mode="launch"]').click());
 await page.waitForFunction(()=>UniverseStatus().launch&&!UniverseStatus().assetLoading&&UniverseStatus().model,{},{timeout:240000});
 assert.equal(await page.evaluate(()=>UniverseStatus().assetVariant),'falcon-v60');
 const parts=process.env.VEHICLE_PART?process.env.VEHICLE_PART.split(','):['dragon','trunk','stage1','stage2','merlin','vacuum','heatshield','dragon-hardware','grid-fins','landing-legs','stage2-hardware','merlin-hardware','vacuum-hardware','capsule','stage1-lower','stage1-mid','stage1-upper','merlin-single','merlin-installed','vacuum-installed','stage1-surface','stage2-surface'];
 for(const part of parts){
  for(const view of ['dragon','trunk','stage1','stage2','merlin','vacuum'].includes(part)?['front','rear','left','right','top','bottom','quarter']:['front','bottom','quarter']){
   try{
    const {png,subjectMask,solarMask,...meta}=await page.evaluate(([p,v])=>UniverseVehicleInspection(p,v),[part,view]);
    if(!png){manifest.push(meta);console.warn(part,meta.unavailable);break;}
    const b=Buffer.from(png.split(',')[1],'base64');assert.equal(b.readUInt32BE(16),3840);assert.equal(b.readUInt32BE(20),2160);assert.ok(b.length>10000);
    const file=part+'-'+view+'.png';writeFileSync(output+'/'+file,b);
    const image=PNG.sync.read(b);let n=0,sum=0,sum2=0,bright=0;for(let y=0;y<image.height;y+=8)for(let x=0;x<image.width;x+=8){const i=(y*image.width+x)*4,l=.2126*image.data[i]+.7152*image.data[i+1]+.0722*image.data[i+2];n++;sum+=l;sum2+=l*l;bright+=l>249;}
    const contrast=Math.sqrt(Math.max(0,sum2/n-(sum/n)**2)),issues=[];
    if(!subjectMask)throw Error('Missing actual subject mask');const mask=PNG.sync.read(Buffer.from(subjectMask.split(',')[1],'base64'));let sn=0,ss=0,ss2=0,sh=0,minX=image.width,maxX=0,minY=image.height,maxY=0;
    for(let y=0;y<image.height;y+=4)for(let x=0;x<image.width;x+=4){const i=(y*image.width+x)*4;if(mask.data[i]<220)continue;const l=.2126*image.data[i]+.7152*image.data[i+1]+.0722*image.data[i+2];sn++;ss+=l;ss2+=l*l;sh+=l>249;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
    const subject={occupancy:sn/((image.width/4)*(image.height/4)),mean:ss/Math.max(1,sn),contrast:Math.sqrt(Math.max(0,ss2/Math.max(1,sn)-(ss/Math.max(1,sn))**2)),highlightFraction:sh/Math.max(1,sn),spanX:(maxX-minX)/image.width,spanY:(maxY-minY)/image.height};
    if(subject.occupancy<.012||Math.max(subject.spanX,subject.spanY)<.50)issues.push('Insufficient actual subject coverage');if(subject.contrast<8)issues.push('Low contrast on actual vehicle surface');if(subject.highlightFraction>.20)issues.push('Clipped actual vehicle highlights');if(bright/n>.35)issues.push('Excessive clipped highlights');if(meta.meshes<1)issues.push('Missing original geometry');if(!Object.values(meta.selectionFinish||{}).some(n=>n>0))issues.push('No refined surfaces in selected assembly');if(meta.lightingSamples!==3)issues.push('Soft-light sampling missing');if(part==='heatshield'&&(!(meta.selectionFinish?.ablator>=3)||meta.detailReport?.heatshield?.tiles!==114||meta.detailReport?.heatshield?.rings!==6))issues.push('Reference-inspired segmented underside missing');if(part==='trunk'){
     if(!(meta.detailReport?.trunkTiles?.created>=32&&meta.selectionFinish?.solar>0))issues.push('Insufficient source-conforming photovoltaic tiles');
     if(!solarMask)issues.push('Missing actual photovoltaic visibility mask');
     else{const sm=PNG.sync.read(Buffer.from(solarMask.split(',')[1],'base64'));let solar=0;for(let y=0;y<image.height;y+=4)for(let x=0;x<image.width;x+=4){const i=(y*image.width+x)*4;if(sm.data[i]>220)solar++;}subject.solarVisibleFraction=solar/Math.max(1,sn);
      if(view==='rear'&&subject.solarVisibleFraction<.15)issues.push('Rear photovoltaic coverage not visible');
      if(view==='front'&&subject.solarVisibleFraction>.03)issues.push('Photovoltaic tiles spill onto front radiator face');
      if(view==='quarter'&&subject.solarVisibleFraction<.07)issues.push('Rear quarter photovoltaic coverage not visible');
     }
    }
    if(process.env.LUNX_LIVERY_QA==='1'&&part==='stage1'&&!['top','bottom'].includes(view)){
     let gold=0,blue=0;
     for(let y=Math.max(0,minY);y<=maxY;y+=2)for(let x=Math.max(0,minX);x<=maxX;x+=2){
      const i=(y*image.width+x)*4;if(mask.data[i]<220)continue;
      const h=(maxY-y)/Math.max(1,maxY-minY),r=image.data[i],g=image.data[i+1],b=image.data[i+2];
      if(h>.40&&h<.70&&r>65&&g>55&&r>b*1.35&&g>b*1.25)gold++;
      if(h>.055&&h<.38&&b>r*1.25&&b>g*1.12&&b-r>22)blue++;
     }
     subject.liveryGoldPixels=gold;subject.oldBluePixels=blue;
     if(!(meta.detailReport?.stage1Livery?.applied>=4&&meta.detailReport.stage1Livery.cableTunnelPreserved))issues.push('LUNX paint did not attach to original shell');
    }
    manifest.push({...meta,file,metrics:{contrast,mean:sum/n,highlightFraction:bright/n,subject},issues});console.log(file,b.length,meta.meshes);
   }catch(e){manifest.push({part,view,error:e.message});console.error(part,view,e.message);}
   finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));}
  }
 }
 assert.equal(manifest.filter(x=>x.file).length,parts.reduce((n,p)=>n+(['dragon','trunk','stage1','stage2','merlin','vacuum'].includes(p)?7:3),0),'All requested original views must render');
 assert.ok(manifest.every(x=>x.detailReport?.paint>0&&x.detailReport?.metal>0&&x.detailReport?.preservedAlbedo>0&&x.detailReport?.materialMaps>0),'Exterior appearance refinement applied');
 if(process.env.LUNX_LIVERY_QA==='1'){
  const sides=manifest.filter(x=>x.part==='stage1'&&!['top','bottom'].includes(x.view));
  assert.ok(sides.filter(x=>x.metrics?.subject?.liveryGoldPixels>25).length>=2,'Golden X must be visible on opposing sides of the actual vehicle');
  assert.ok(sides.every(x=>(x.metrics?.subject?.oldBluePixels??Infinity)<40),'Old blue markings remain visible');
 }
 assert.deepEqual(manifest.flatMap(x=>x.issues||[]),[],'Image quality checks failed');
}finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));if(browser)await browser.close();server.kill();}
