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
 const parts=process.env.VEHICLE_PART?process.env.VEHICLE_PART.split(','):['dragon','trunk','stage1','stage2','merlin','vacuum','heatshield','dragon-hardware','grid-fins','landing-legs','stage2-hardware','merlin-hardware','vacuum-hardware'];
 for(const part of parts){
  for(const view of ['dragon','trunk','stage1','stage2','merlin','vacuum'].includes(part)?['front','rear','left','right','top','bottom','quarter']:['front','bottom','quarter']){
   try{
    const {png,...meta}=await page.evaluate(([p,v])=>UniverseVehicleInspection(p,v),[part,view]);
    if(!png){manifest.push(meta);console.warn(part,meta.unavailable);break;}
    const b=Buffer.from(png.split(',')[1],'base64');assert.equal(b.readUInt32BE(16),3840);assert.equal(b.readUInt32BE(20),2160);assert.ok(b.length>10000);
    const file=part+'-'+view+'.png';writeFileSync(output+'/'+file,b);
    const image=PNG.sync.read(b);let n=0,sum=0,sum2=0,bright=0;for(let y=0;y<image.height;y+=8)for(let x=0;x<image.width;x+=8){const i=(y*image.width+x)*4,l=.2126*image.data[i]+.7152*image.data[i+1]+.0722*image.data[i+2];n++;sum+=l;sum2+=l*l;bright+=l>249;}
    const contrast=Math.sqrt(Math.max(0,sum2/n-(sum/n)**2)),issues=[];if(contrast<8)issues.push('Low contrast / potentially blank inspection');if(bright/n>.35)issues.push('Excessive clipped highlights');if(meta.meshes<1)issues.push('Missing original geometry');if(!Object.values(meta.selectionFinish||{}).some(n=>n>0))issues.push('No refined surfaces in selected assembly');
    manifest.push({...meta,file,metrics:{contrast,mean:sum/n,highlightFraction:bright/n},issues});console.log(file,b.length,meta.meshes);
   }catch(e){manifest.push({part,view,error:e.message});console.error(part,view,e.message);}
   finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));}
  }
 }
 assert.equal(manifest.filter(x=>x.file).length,parts.reduce((n,p)=>n+(['dragon','trunk','stage1','stage2','merlin','vacuum'].includes(p)?7:3),0),'All requested original views must render');
 assert.ok(manifest.every(x=>x.detailReport?.paint>0&&x.detailReport?.metal>0&&x.detailReport?.preservedAlbedo>0&&x.detailReport?.materialMaps>0),'Exterior appearance refinement applied');
 assert.deepEqual(manifest.flatMap(x=>x.issues||[]),[],'Image quality checks failed');
}finally{writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));if(browser)await browser.close();server.kill();}
