import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {readFileSync,statSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const size=p=>statSync(new URL('../'+p,import.meta.url)).size;

/* Owner iPhone fault 2026-12-13 19:10 EST: launchpad gate died with
   "Importing a module script failed" at tiny residency; in-page Retry
   failed identically in 650 ms (failed dynamic imports are cached in
   the page module map). Root exposure: the GLTFLoader import graph
   pulled the UNMINIFIED three.webgpu.js + three.core.js (3.28 MB of
   source) on a memory-constrained phone. */
test('importmap uses minified three builds and the loader graph stays small',()=>{
 const html=read('tools/shell.html');
 const m=html.match(/<script type="importmap">(\{.*?\})<\/script>/);
 assert.ok(m,'importmap present');
 const imports=JSON.parse(m[1]).imports;
 assert.equal(imports.three,'./lib/three-r180/build/three.webgpu.min.js');
 assert.equal(imports['three/webgpu'],'./lib/three-r180/build/three.webgpu.min.js');
 assert.equal(imports['three/tsl'],'./lib/three-r180/build/three.tsl.min.js');
 for(const target of Object.values(imports)){
  const p=target.replace(/^\.\//,'');
  assert.ok(existsSync(new URL('../'+p,import.meta.url)),'importmap target exists: '+p);
 }
 const graph=['lib/three-r180/build/three.webgpu.min.js','lib/three-r180/build/three.core.min.js',
  'lib/three-r180/examples/jsm/loaders/GLTFLoader.js','lib/three-r180/examples/jsm/utils/BufferGeometryUtils.js',
  'lib/three-r180/examples/jsm/libs/meshopt_decoder.module.js','lib/three-r180/examples/jsm/loaders/KTX2Loader.js',
  'lib/three-r180/examples/jsm/utils/WorkerPool.js','lib/three-r180/examples/jsm/libs/ktx-parse.module.js',
  'lib/three-r180/examples/jsm/libs/zstddec.module.js'];
 const bytes=graph.reduce((n,p)=>n+size(p),0);
 assert.ok(bytes<1_400_000,'loader module graph '+bytes+' bytes (was ~3.55 MB unminified)');
});

test('minified webgpu build exports the same names as the unminified build',async()=>{
 const full=await import('../lib/three-r180/build/three.webgpu.js');
 const min=await import('../lib/three-r180/build/three.webgpu.min.js');
 assert.deepEqual(Object.keys(min).sort(),Object.keys(full).sort());
 assert.equal(min.REVISION,full.REVISION);
});

function assetsApi(){
 const sandbox={window:{},console:{warn(){}},performance,URL,location:{href:'https://example.test/'},
  sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
  AbortController,Blob,Uint8Array,ArrayBuffer,Number,Promise,setTimeout,clearTimeout,
  fetch:async()=>{throw Error('no network in test')}};
 vm.createContext(sandbox);
 vm.runInContext(read('lunx-assets.js'),sandbox);
 return sandbox.window.LunxAssets;
}
test('module import errors are classified across WebKit and Chromium wording',()=>{
 const api=assetsApi();
 assert.ok(api.isModuleImportError(new Error('Importing a module script failed.')));
 assert.ok(api.isModuleImportError(new Error('Failed to fetch dynamically imported module: https://x/GLTFLoader.js')));
 assert.ok(api.isModuleImportError(new Error('error loading dynamically imported module')));
 assert.ok(!api.isModuleImportError(new Error('Hash mismatch part-000.bin')));
 assert.ok(!api.isModuleImportError(null));
});
test('recovery URL bypasses cache and resumes into Simulation',()=>{
 const api=assetsApi();
 const u=new URL(api.moduleRecoveryUrl('https://universe-tau-one.vercel.app/?renderer=webgl',12345));
 assert.equal(u.searchParams.get('fresh'),'12345');
 assert.equal(u.searchParams.get('resume'),'simulation');
 assert.equal(u.searchParams.get('renderer'),'webgl');
});
test('loader imports are named, recorder-logged, and recovery is wired',()=>{
 const src=read('lunx-assets.js');
 for(const spec of ['three/addons/loaders/GLTFLoader.js','three/addons/libs/meshopt_decoder.module.js','three/addons/loaders/KTX2Loader.js'])
  assert.ok(src.includes("importModule('"+spec+"')"),'named import: '+spec);
 assert.ok(src.includes("event('module'"),'recorder module event');
 assert.ok(src.includes('fresh-reload-recovery'),'one automatic fresh reload');
 assert.ok(src.includes('moduleImportFailed'),'gate retry can detect module failure');
 const app=read('app.js');
 assert.ok(app.includes('freshReloadForModule'),'Retry performs fresh reload after module failure');
 assert.ok(app.includes("get('resume')==='simulation'"),'recovery reload resumes into Simulation');
});
