import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync,copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
const out='vehicle-4k';mkdirSync(out,{recursive:true});
copyFileSync('qa-stage1-source.json',out+'/source.json');
const server=spawn('python3',['-m','http.server','18765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const result={views:[]};
const save=()=>writeFileSync(out+'/manifest.json',JSON.stringify(result,null,2));
const deadline=(promise,ms,label)=>{let t;return Promise.race([promise,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error(label+' exceeded deadline')),ms);})]).finally(()=>clearTimeout(t));};
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18765/stage1-isolated.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 page.on('console',m=>console.log('browser',m.type(),m.text().slice(0,2000)));page.on('pageerror',e=>console.error(e));
 await page.goto('http://127.0.0.1:18765/stage1-isolated.html',{waitUntil:'domcontentloaded'});
 await deadline(page.waitForFunction(()=>['ready','error'].includes(window.Stage1Inspection?.phase),{},{timeout:180000}),195000,'GLB load and finish');
 const state=await page.evaluate(()=>{const {capture,...s}=Stage1Inspection;return s;});Object.assign(result,state);save();
 assert.equal(state.phase,'ready',state.error);assert.ok(state.report.applied>=4&&state.report.cableTunnelPreserved);
 for(const view of ['livery-front','livery-rear','front','rear','left','right','quarter','top','bottom']){
  console.log('Capture',view);
  const png=await deadline(page.evaluate(v=>Stage1Inspection.capture(v),view),90000,'4K '+view);
  const data=Buffer.from(png.split(',')[1],'base64');const file='stage1-'+view+'.png';
  assert.equal(data.readUInt32BE(16),3840);assert.equal(data.readUInt32BE(20),2160);
  writeFileSync(out+'/'+file,data);
  const img=PNG.sync.read(data);let gold=0,blue=0;
  for(let y=0;y<img.height;y+=3)for(let x=0;x<img.width;x+=3){
   const k=(y*img.width+x)*4,r=img.data[k],g=img.data[k+1],b=img.data[k+2];
   if(r>70&&g>55&&r>b*1.45&&g>b*1.35)gold++;
   if(b>r*1.4&&b>g*1.15&&b-r>30)blue++;
  }
  result.views.push({file,view,width:3840,height:2160,goldSamples:gold,blueSamples:blue});save();console.log(file,data.length,'gold',gold,'blue',blue);
 }
 assert.ok(result.views.filter(v=>v.view.startsWith('livery')).every(v=>v.goldSamples>100),'Golden X not visible from both intended faces');
}catch(e){result.error=String(e.stack||e);save();throw e;}
finally{save();if(browser)await deadline(browser.close(),10000,'Browser close').catch(()=>{});server.kill();}
