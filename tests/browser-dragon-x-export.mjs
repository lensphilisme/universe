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
 page.on('pageerror',e=>console.error(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'||m.text().startsWith('V61'))console.log(m.text().slice(0,500));});
 await page.goto('http://127.0.0.1:18772/?destinationqa=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.UniverseSimulation?.prepareDragonX,{},{timeout:120000});
 // Keep the primary exporter exception visible instead of letting a
 // rejected pending download mask the error during browser shutdown.
 const file=out+'/LUNX-Dragon-X-V61-mobile.glb';
 const result=await page.evaluate(async()=>{try{const m=await UniverseSimulation.prepareDragonX();console.log('V61 capsule loaded');
 const petals=[];m.module.group.traverse(o=>{if(o.name==='V61 tapered ceramic landing petal')petals.push(o);});
 if(petals.length!==4)throw Error('Expected four landing petals');
 for(const o of petals){
  const g=o.geometry,p=g.attributes.position,idx=g.index?.array;
  if(!idx||p.count!==2*17*25)throw Error('Incorrect refined petal topology');
  const edges=new Map();for(let i=0;i<idx.length;i+=3){for(let j=0;j<3;j++){const a=idx[i+j],b=idx[i+(j+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),rec=edges.get(key)||[0,0];rec[0]++;rec[1]+=a<b?1:-1;edges.set(key,rec);}}
  if([...edges.values()].some(([n,orientation])=>n!==2||orientation!==0))throw Error('Petal shell is not closed and consistently wound');
  if(!p.array.every(Number.isFinite))throw Error('Nonfinite petal geometry');
 }
 const glb=await m.exportGLB();window.__dragonXExport=new Uint8Array(glb);return {bytes:glb.byteLength};}catch(e){return {error:e.stack||String(e)};}});
 if(result.error){writeFileSync(out+'/export-error.json',JSON.stringify(result,null,2));throw Error(result.error);}
 console.log('V61 exporter produced bytes',result.bytes);
 const {appendFileSync}=await import('node:fs');writeFileSync(file,Buffer.alloc(0));
 for(let offset=0;offset<result.bytes;offset+=1024*1024){
  const chunk=await page.evaluate(({offset})=>{const a=window.__dragonXExport.subarray(offset,offset+1024*1024);let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);},{offset});
  appendFileSync(file,Buffer.from(chunk,'base64'));
 }
 await page.evaluate(()=>delete window.__dragonXExport);
 const b=readFileSync(file);assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))),animations=(json.animations||[]).map(a=>({name:a.name,channels:a.channels.length}));
 const names=json.nodes.map(n=>n.name||'');assert.ok(names.some(n=>n.includes('V61_Articulated_Leg_')));assert.ok(names.some(n=>n.includes('DragonCabin_Interior')));assert.ok(names.some(n=>n.includes('Falcon9Crew_DragonExterior')));
 assert.ok(animations.some(a=>a.name==='V61_Dragon_X_Landing_Leg_Deployment'&&a.channels>=84));
 assert.ok(animations.some(a=>a.name==='V61_Heat_Shield_Engine_Port_Opening'&&a.channels===8));assert.ok(names.some(n=>n.includes('V61 external propulsion-module thermal shield')));assert.ok(names.some(n=>n.includes('V60_visual_heatshield_surface')));
 for(const name of ['V26_Dragon_hatch_open_close','V26_Dragon_nose_cone_open','V26_Parachute_compartment_and_deployment'])assert.ok(animations.some(a=>a.name===name&&a.channels>0),name+' missing');
 assert.ok(!names.includes('V26_Booster_visual_ROOT'));assert.ok(json.meshes.length>100);
 writeFileSync(out+'/manifest.json',JSON.stringify({bytes:b.length,nodes:json.nodes.length,meshes:json.meshes.length,materials:json.materials?.length||0,images:json.images?.length||0,animations,source:'falcon-v60-mobile plus new V61 landing hardware; runtime shaders and physics not serialized'},null,2));
 console.log('V61 exported',b.length,animations);
}finally{if(browser)await browser.close();server.kill();}
