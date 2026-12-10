import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='dragon-x-export';mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18772','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18772')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
 page.on('pageerror',e=>console.error(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,500));});
 await page.goto('http://127.0.0.1:18772/?destinationqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseSimulation?.prepareDragonX,{},{timeout:120000});
 const pending=page.waitForEvent('download',{timeout:600000});
 await page.evaluate(async()=>{const m=await UniverseSimulation.prepareDragonX(),glb=await m.exportGLB(),url=URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download='LUNX-Dragon-X-V61-mobile.glb';document.body.append(a);a.click();a.remove();});
 const download=await pending,file=out+'/LUNX-Dragon-X-V61-mobile.glb';await download.saveAs(file);
 const b=readFileSync(file);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))),animations=(json.animations||[]).map(a=>({name:a.name,channels:a.channels.length}));
 const names=json.nodes.map(n=>n.name||'');assert.ok(names.some(n=>n.includes('V61_Articulated_Leg_')));assert.ok(names.some(n=>n.includes('DragonCabin_Interior')));assert.ok(names.some(n=>n.includes('Falcon9Crew_DragonExterior')));
 assert.ok(animations.some(a=>a.name==='V61_Dragon_X_Landing_Leg_Deployment'&&a.channels>=84));
 for(const name of ['V26_Dragon_hatch_open_close','V26_Dragon_nose_cone_open'])assert.ok(animations.some(a=>a.name===name&&a.channels>0),name+' missing');
 assert.ok(!names.includes('V26_Booster_visual_ROOT'));assert.ok(json.meshes.length>100);
 writeFileSync(out+'/manifest.json',JSON.stringify({bytes:b.length,nodes:json.nodes.length,meshes:json.meshes.length,materials:json.materials?.length||0,images:json.images?.length||0,animations,source:'falcon-v60-mobile plus new V61 landing hardware; runtime shaders and physics not serialized'},null,2));
 console.log('V61 exported',b.length,animations);
}finally{if(browser)await browser.close();server.kill();}
