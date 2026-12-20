import test from 'node:test';
import assert from 'node:assert';
import {createRequire} from 'node:module';
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const R=createRequire(import.meta.url)('../universe-realism.js');
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const root=path.dirname(fileURLToPath(new URL('../app.js',import.meta.url)));

/* FIX3 catalogue audit (2026-12-09): one real texture per body, used
   everywhere; no procedural or painted stand-in for any globe; bodies
   with no resolved surface data anywhere render in uniform colour. */

const NO_REAL_TEXTURE=['haumea','makemake','eris','amalthea','nereid'];

function texKeys(){
 const m=app.match(/var TEX=\{([\s\S]*?)\};/);
 assert.ok(m,'TEX table found');
 const rest=app.match(/Object\.assign\(TEX,\{([\s\S]*?)\}\);/); /* deep-local-82 TEX rest */
 return [...(m[1]+(rest?rest[1]:'')).matchAll(/([a-z0-9_]+):BASE\+/g)].map(x=>x[1]);
}
function texFile(key){
 const m=app.match(new RegExp(key+":BASE\\+'([^']+)'"));
 assert.ok(m,'TEX entry for '+key);
 return 'assets/tex/'+m[1];
}
function pngSize(b){
 assert.deepEqual([...b.subarray(0,4)],[0x89,0x50,0x4E,0x47],'png signature');
 return [b.readUInt32BE(16),b.readUInt32BE(20)];
}
function jpegSize(b){
 let i=2;
 while(i<b.length-1){
  if(b[i]!==0xFF){i++;continue}
  const marker=b[i+1];
  if(marker>=0xC0&&marker<=0xCF&&marker!==0xC4&&marker!==0xC8&&marker!==0xCC){
   return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)];
  }
  const len=b.readUInt16BE(i+2);
  i+=2+len;
 }
 throw new Error('no SOF marker');
}

test('every globe body has a real texture or is in the no-real-data list',()=>{
 const keys=new Set(texKeys());
 const globes=Object.values(R.BODIES).filter(b=>
   b.id==='sun'||b.group==='planets'||b.group==='moons'||
   ['ceres','pluto','haumea','makemake','eris'].includes(b.id));
 assert.equal(globes.length,38,'sun + 8 planets + 24 moons + 5 dwarfs');
 for(const b of globes){
  if(NO_REAL_TEXTURE.includes(b.id)){
   assert.ok(!keys.has(b.id),b.id+' must have NO texture entry (uniform colour)');
  } else {
   assert.ok(keys.has(b.id),b.id+' must have a real texture in TEX');
  }
 }
});

test('every TEX entry resolves to a real 2:1 image file',()=>{
 for(const key of texKeys()){
  const f=texFile(key);
  const p=path.join(root,f);
  assert.ok(existsSync(p),f+' exists');
  const b=readFileSync(p);
  const isPng=b[0]===0x89&&b[1]===0x50;
  const isJpg=b[0]===0xFF&&b[1]===0xD8;
  assert.ok(isPng||isJpg,f+' is a PNG or JPEG');
  const [w,h]=isPng?pngSize(b):jpegSize(b);
  assert.equal(w/h,2,f+' is 2:1 equirectangular ('+w+'x'+h+')');
  assert.ok(w>=720,f+' is at least 720 px wide ('+w+')');
 }
});

test('the 11 hires moons have a 1024x512 real downscale as their far tier',()=>{
 for(const id of ['io','europa','ganymede','callisto','mimas','enceladus','tethys','dione','rhea','iapetus','triton']){
  const p=path.join(root,'assets/tex',id+'_2k.jpg');
  assert.ok(existsSync(p),id+'_2k.jpg exists');
  const b=readFileSync(p);
  assert.deepEqual(jpegSize(b),[1024,512],id+' downscale is 1024x512');
  assert.ok(existsSync(path.join(root,'assets/tex/hires',id+'.jpg'))||existsSync(path.join(root,'assets/tex/hires',id+'.png')),id+' hires mosaic still exists');
 }
});

test('moon globes and LOD low tier never use a procedural moonTex',()=>{
 assert.ok(!app.includes('mat.map=moonTex'),'moon build does not paint moonTex');
 assert.ok(!app.includes('lowFactory=function(){return moonTex'),'LOD low tier does not regenerate moonTex');
 /* Batch 7: lowUrl is the same real TEX map, exposed to the LOD loop
    only once the deferred base map has loaded (baseTexLowUrl), so the
    controller cannot fetch every moon base at entry. */
 assert.match(app,/entry\.lowUrl=baseTexLowUrl\(id\);/,'LOD low tier is the same real TEX map for every moon');
 assert.match(app,/function baseTexLowUrl\(id\)\{[\s\S]*?return TEX\[id\];/,'baseTexLowUrl returns the real TEX map');
 assert.match(app,/if\(TEX\[_mid\]\)loadTex\(_mid,mat\); else mat\.color\.set\(mn\.c\);/,'moon build loads the real map or falls back to uniform colour');
});

test('bodies without real data render in uniform catalogue colour, not procedural',()=>{
 assert.match(app,/mat\.color\.set\(el\.color\|\|0x9ca3af\)/,'buildBody else-branch uses uniform colour');
 assert.ok(!app.includes("mat.map=procedural(el.id)"),'buildBody never paints a procedural dwarf');
 /* No fabricated globe texture is allowed when measured imagery is unavailable. */
 assert.equal((app.match(/procedural\(/g)||[]).length,0,'procedural generator is deleted (2026-12-10)');
 assert.match(app,/measured imagery unavailable for/);
});

test('sim renders planets and moons at their true LOCAL_K radius',()=>{
 assert.match(app,/\(\(UniverseRealism\.BODIES\[id\]\?\.radiusKm\|\|_dk\/2\)\*LOCAL_K\)\/rec\.el\.vr/,'planets scale to LOCAL_K radius in the sim');
 assert.match(app,/UniverseRealism\.BODIES\[mr\.id\]\?\.radiusKm\|\|mr\.mn\.d\/2/,'moons scale to LOCAL_K radius in the sim');
 assert.ok(!app.includes('?mr.trueR/mr.r:1'),'old proportional moon scale is gone');
 assert.ok(!app.includes('(dk/12742)*1.55'),'old proportional dwarf scale is gone');
 assert.ok(!app.includes("it is the sim's navigation scale"),'navigation-scale justification is gone');
});

test('the travel/orbit disc shows the real texture for every textured body',()=>{
 /* deep-local-83: destinationTexture deleted (dead); live TEX path is baseTexLowUrl. */
 assert.match(app,/function baseTexLowUrl\(id\)\{\n if\(typeof TEX==='undefined'\|\|!TEX\[id\]\)return null;/,'baseTexLowUrl gates on the real TEX map');
 assert.match(app,/return TEX\[id\];\n\}\nwindow\.UniverseLODSource=/,'baseTexLowUrl returns the real TEX map');
 assert.ok(!app.includes("if(id==='sun')return'assets/tex/sun_2k.jpg'"),'sun is no longer a special case — it comes from TEX like every body');
});

test('no illustrative relief sits on surveyed terrain',()=>{
 for(const frag of [
  'new THREE.TorusGeometry(cr2',          // Moon generic crater rims
  'new THREE.BoxGeometry(2+R1(vi+940)',  // Venus basalt slabs
  'new THREE.BoxGeometry(2.5+R1(ei+1040)',// Europa ice rafts
  'new THREE.BoxGeometry(46,0.12,1.1)',  // Enceladus stripe boxes
  'new THREE.CircleGeometry(34,36)',     // Pluto heart inlay
  'new THREE.SphereGeometry(1.6+R1(ti2+1240)', // Triton dimples
 ]){
  assert.ok(!app.includes(frag),frag+' is gone');
 }
 assert.ok(!app.includes('lake:{'),'no lake config entries remain');
 assert.ok(!app.includes('if(cfg.lake)'),'no lake disc or lake flattening remains');
 assert.match(app,/hy\.position\.set\(-72,surfHeight\(cfg,-72,38\),38\)/,'Huygens probe stands at fixed coordinates');
});
