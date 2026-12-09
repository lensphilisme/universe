import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='earth-imagery-qa';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18774','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
const sites=[['cape',28.6084,-80.6043],['andes',-13.16,-72.55],['sahara',24.55,9.5],['tokyo',35.68,139.76],['dateline',-16.5,179.999],['arctic',75.0,15.0]];
const results=[];
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18774/universe-earth-tiles.js')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--disable-dev-shm-usage']});
 const page=await browser.newPage();await page.goto('http://127.0.0.1:18774/stage1-isolated.html',{waitUntil:'domcontentloaded'});await page.addScriptTag({url:'http://127.0.0.1:18774/universe-earth-tiles.js'});
 for(const [id,lat,lon] of sites){
  try{
   const data=await page.evaluate(async ({lat,lon})=>{const t=await UniverseEarthTiles.localImagery(lat,lon,680,128),dem=await UniverseEarthTiles.localPatch(lat,lon,680,33);const c=t.canvas,px=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;const colors=new Set();for(let i=0;i<px.length;i+=4){if(px[i]+px[i+1]+px[i+2]>10)count++;colors.add((px[i]<<16)|(px[i+1]<<8)|px[i+2]);}return {image:c.toDataURL('image/png'),coverage:count/(px.length/4),colors:colors.size,source:t.source,tiles:t.tileCount,lat:t.lat,lon:t.lon,dem:{base:dem.baseElevationM,min:Math.min(...dem.heights),max:Math.max(...dem.heights),tiles:dem.tileCount}};},{lat,lon});
   const {image,...meta}=data;writeFileSync(out+'/'+id+'.png',Buffer.from(image.split(',')[1],'base64'));assert.equal(meta.lat,lat);assert.equal(meta.lon,lon);assert.ok(meta.coverage>=.95&&meta.colors>20);assert.ok(Number.isFinite(meta.dem.base));results.push({id,...meta,passed:true});
  }catch(e){results.push({id,lat,lon,passed:false,error:String(e)});}
  writeFileSync(out+'/manifest.json',JSON.stringify(results,null,2));
 }
 assert.ok(results.every(r=>r.passed),JSON.stringify(results));
}finally{if(browser)await browser.close();server.kill();}
