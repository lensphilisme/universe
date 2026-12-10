(function(){'use strict';
const base='assets/models/';
const source="https://muse.ai/files/1235464609659893/1732322601823706/xoeppteb4j7f2mj6z4szxihg/launchpad.glb";
async function retryAsset(fn,attempts=3){
 let last;
 for(let attempt=0;attempt<attempts;attempt++){
  try{return await fn(attempt);}catch(e){last=e;if(attempt+1<attempts)await new Promise(r=>setTimeout(r,250*2**attempt));}
 }
 throw last;
}
async function assetResponse(url,attempt,consume){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),60000);
 try{const r=await fetch(url,{cache:attempt?'reload':'no-store',signal:c.signal});if(!r.ok)throw Error(url+' HTTP '+r.status);return await consume(r);}
 finally{clearTimeout(timer);}
}
async function readParts(kind,onProgress){
 const dir=base+kind+'/';const m=await retryAsset(i=>assetResponse(dir+'manifest.json',i,r=>r.json()));if(m.version!==1||!Array.isArray(m.parts)||!Number.isSafeInteger(m.bytes)||m.bytes<20||m.bytes>800*1024*1024)throw Error('Invalid asset manifest');
 if(kind===DRAGON_SOURCE.isolated&&!validateDragonExtractManifest(m,false))throw Error('Standalone Dragon master provenance invalid');
 const parts=[];let size=0;if(onProgress)onProgress({kind,stage:'download',done:0,total:m.bytes,parts:m.parts.length,part:0});
 for(const p of m.parts){if(!/^part-\d{3}\.bin$/.test(p.path))throw Error('Invalid part path');const b=await retryAsset(i=>assetResponse(dir+p.path,i,async r=>{const b=await r.arrayBuffer();if(b.byteLength!==p.size)throw Error('Truncated '+p.path);if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==p.sha256)throw Error('Hash mismatch '+p.path);}return b;}));parts.push(b);size+=b.byteLength;if(onProgress)onProgress({kind,stage:'download',done:size,total:m.bytes,parts:m.parts.length,part:parts.length});}
 if(size!==m.bytes)throw Error('Asset length mismatch');return new Blob(parts,{type:'model/gltf-binary'});
}
// Production spacecraft identity: geometry-preserving master/runtime only.
// The old lossy derivative is available solely to explicit developer QA.
const DRAGON_SOURCE=Object.freeze({canonical:'falcon-v60-runtime',master:'falcon-v60',isolated:'lunx-dragon-v60',masterSHA256:'46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc',experimentalLandingKit:false});
function validateDragonExtractManifest(m,requireRuntime=true){
 return !!(m&&m.version===1&&m.sourceSHA256===DRAGON_SOURCE.masterSHA256&&m.geometryPolicy==='master-buffer-identical'&&Number.isSafeInteger(m.bytes)&&m.bytes>20&&m.bytes<348943524&&Number.isSafeInteger(m.exactBufferViews)&&m.exactBufferViews>0&&Array.isArray(m.parts)&&m.parts.length>0&&['V26_Dragon_hatch_open_close','V26_Dragon_nose_cone_open','V26_Parachute_compartment_and_deployment'].every(c=>m.animations?.includes(c))&&(!requireRuntime||m.runtimeValidated===true));
}
async function approvedDragonExtract(candidate=false){
 try{const m=await assetResponse(base+DRAGON_SOURCE.isolated+'/manifest.json',0,r=>r.json());return validateDragonExtractManifest(m,!candidate);}
 catch(e){return false;}
}
function vehicleAssetOrder(forced='',diagnostic=false){
 const canonical=DRAGON_SOURCE.canonical,master=DRAGON_SOURCE.master;
 const explicit=forced==='master'?master:forced==='runtime'?canonical:diagnostic&&forced==='mobile'?'falcon-v60-mobile':diagnostic&&forced==='compressed'?'falcon-v60-compressed':canonical;
 return [...new Set([explicit,canonical,master])];
}
let activeRenderer=null;
function setRenderer(r){activeRenderer=r;}
async function loader(){
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
 const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);
 if(activeRenderer){const {KTX2Loader}=await import('three/addons/loaders/KTX2Loader.js');
 const k=new KTX2Loader().setTranscoderPath('./lib/three-r180/examples/jsm/libs/basis/').setWorkerLimit(2);
 try{if(activeRenderer.isWebGPURenderer&&k.detectSupportAsync)await k.detectSupportAsync(activeRenderer);else k.detectSupport(activeRenderer);l.setKTX2Loader(k);}catch(e){k.dispose();console.warn('KTX2 unsupported',e);}
 }
 return l;
}
/* The GLTFLoader build (three r180) creates math objects (Matrix4,
   Sphere, ...) whose prototypes lack methods the newer renderer build
   calls (determinantAffine, intersectsFrustum) — the CI browser job
   died on exactly that. Re-home every imported node's math objects
   into the renderer's THREE classes, copying values. */
function adopt(T,obj){const seen=new WeakSet();obj.traverse(o=>{
 const proto=(v,C)=>{if(v&&C&&C.prototype)Object.setPrototypeOf(v,C.prototype);};
 proto(o.position,T.Vector3);proto(o.scale,T.Vector3);
 proto(o.quaternion,T.Quaternion);proto(o.rotation,T.Euler);
 proto(o.matrix,T.Matrix4);proto(o.matrixWorld,T.Matrix4);
 proto(o.normalMatrix,T.Matrix3);
 if(o.boundingSphere){proto(o.boundingSphere,T.Sphere);proto(o.boundingSphere.center,T.Vector3);}
 if(o.boundingBox){proto(o.boundingBox,T.Box3);proto(o.boundingBox.min,T.Vector3);proto(o.boundingBox.max,T.Vector3);}
 if(o.isMesh){o.frustumCulled=!o.isSkinnedMesh&&!o.isInstancedMesh&&!o.morphTargetInfluences; /* bounds below use active renderer classes */
  // The legacy renderer calls a newer per-object method, absent from r180 GLTFLoader objects.
  if(typeof o.intersectsFrustum!=='function')o.intersectsFrustum=function(f){return f.intersectsObject(this);};
 }
 if(o.geometry){const g=o.geometry;if(seen.has(g))return;seen.add(g);
  /* precompute bounds with renderer classes: the loader geometry's own
     computeBoundingSphere would mint loader-build Sphere objects */
  const pos=g.attributes&&g.attributes.position;
  if(pos&&pos.count){const box=new T.Box3(),v=new T.Vector3();
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);box.expandByPoint(v);}
   g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());}
  else{if(g.boundingSphere){proto(g.boundingSphere,T.Sphere);proto(g.boundingSphere.center,T.Vector3);}
  if(g.boundingBox){proto(g.boundingBox,T.Box3);proto(g.boundingBox.min,T.Vector3);proto(g.boundingBox.max,T.Vector3);}}}
});return obj;}
async function load(blob,T){const l=await loader(),url=URL.createObjectURL(blob);try{const g=await l.loadAsync(url);if(T&&g.scene)adopt(T,g.scene);return g;}finally{URL.revokeObjectURL(url);l.ktx2Loader?.dispose();}}
async function pad(T,L,parent,blob){
 const gltf=await load(blob,T),obj=gltf.scene;obj.updateMatrixWorld(true);
 const apron=obj.getObjectByName('pad_apron'),anchor=apron||obj;
 const box=new T.Box3().setFromObject(anchor),sz=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 if(!Number.isFinite(sz.x+sz.y+sz.z)||Math.max(sz.x,sz.z)<=0)throw Error('Invalid pad apron bounds');
 const root=new T.Group();root.name='Original imported launch complex';root.add(obj);
 // The whole source includes terrain, roads, lagoon, trees and lightning masts.
 // The named concrete apron, not the entire landscape, is the scale and deck datum.
 const scale=75/Math.max(sz.x,sz.z);root.scale.setScalar(scale);
 obj.position.sub(new T.Vector3(center.x,box.max.y,center.z));
 const ground=L.importedPad?.userData.groundY??(L.padPos.y-1.7);
 root.position.set(L.padPos.x,ground+.18,L.padPos.z);
 // Replace only the source's generic landscape, retaining its authored structures.
 for(const name of ['env_terrain','env_lagoon']){const node=obj.getObjectByName(name);if(node)node.visible=false;}
 parent.add(root);root.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(root),a=new T.Box3().setFromObject(anchor);
 root.userData.baseScale=scale;root.userData.baseY=root.position.y;root.userData.groundY=ground;root.userData.height=sz.y*scale;root.userData.deckOffset=0;root.userData.originalBounds={min:box.min.toArray(),max:box.max.toArray()};root.userData.apronBounds={min:a.min.toArray(),max:a.max.toArray()};root.userData.siteBounds={min:b.min.toArray(),max:b.max.toArray()};root.userData.anchorName=anchor.name;
 const ui=document.getElementById('lcPadScale');if(ui)ui.value='75';const y=document.getElementById('lcPadOffset');if(y)y.value='0';
 if(L.importedPad)L.importedPad.removeFromParent();L.importedPad=root;L.legacyPad[0].visible=false;L.padDeckY=root.position.y;
 if(window.UniverseSiteGrade)UniverseSiteGrade.install(T,L,parent,obj,anchor);
 console.log('Imported original apron',JSON.stringify(root.userData));
 return {scale,animations:gltf.animations.length};
}

function progressUI(){
 let bar=document.getElementById('lcV60Progress');
 if(!bar){const status=document.getElementById('lcAssetStatus');
  bar=document.createElement('div');bar.id='lcV60Progress';
  bar.style.cssText='margin:6px 0;font-size:12px;color:#e2e8f0';
  bar.innerHTML='<div id="lcV60ProgressLabel">Loading LUNX V60…</div><div style="height:10px;background:#1e293b;border-radius:5px;overflow:hidden"><div id="lcV60ProgressFill" style="height:100%;width:0%;background:#38bdf8;transition:width .2s"></div></div>';
  if(status&&status.parentNode)status.parentNode.insertBefore(bar,status.nextSibling);else document.body.appendChild(bar);}
 return bar;
}
function showProgress(info){
 const bar=progressUI(),fill=document.getElementById('lcV60ProgressFill'),label=document.getElementById('lcV60ProgressLabel');
 bar.style.display='block';
 if(info.stage==='download'){const pct=info.total?Math.floor(info.done/info.total*100):0;
  fill.style.width=pct+'%';
  label.textContent='Loading LUNX V60 ('+info.kind+') — '+(info.done/1048576).toFixed(1)+' / '+(info.total/1048576).toFixed(1)+' MB · part '+info.part+'/'+info.parts+' · '+pct+'% — legacy hidden, V60 will replace it';}
 else if(info.stage==='parse'){fill.style.width='100%';label.textContent='LUNX V60 downloaded ('+info.kind+') — parsing model…';}
 else if(info.stage==='done'){fill.style.width='100%';label.textContent='LUNX V60 loaded ('+info.kind+') — legacy replaced';setTimeout(()=>{bar.style.display='none';},4000);}
 else if(info.stage==='error'){label.textContent='LUNX V60 load failed ('+info.kind+'): '+info.message;}
}
function hideLegacyNow(L){
 const roots=[...(L.s1?L.s1.children.filter(o=>o!==L.flame):[]),...(L.s2?L.s2.children.filter(o=>o!==L.flame2):[]),L.legacyTower,...(L.legacyLanding||[])];
 for(const r of roots)if(r)r.visible=false;
 L.legacyHiddenEarly=true;
}
async function auto(T,L,parent,onReady){if(L.assetLoading||L.assetsAttempted)return;L.assetsAttempted=true;L.assetLoading=true;const status=document.getElementById('lcAssetStatus'),button=document.getElementById('lcIgnite');button.disabled=true;
 try{try{status.textContent='Loading launchpad…';await pad(T,L,parent,await readParts('launchpad'));status.textContent='Launchpad loaded';}catch(e){status.textContent='Pad not published — original terrain retained';console.warn(e);}
 const params=new URLSearchParams(location.search);
 const order=vehicleAssetOrder(params.get('v60'),params.get('launchqa')==='1');
 /* Legacy must never be co-visible with (or mistaken for) the V60:
    hide it the moment V60 loading starts; progress bar shows the
    real download instead. */
 hideLegacyNow(L);

 let lastErr=null,loaded=false;
 for(const variant of order){
  try{status.textContent='Loading LUNX V60 ('+variant+')…';
   const blob=await readParts(variant,showProgress);
   showProgress({kind:variant,stage:'parse'});
   await window.loadLunxAsset(T,L,parent,blob);
   L.assetVariant=variant;loaded=true;
   showProgress({kind:variant,stage:'done'});
   status.textContent='Original LUNX V60 loaded ('+variant+')'+(L.importedPad?' · imported pad':'');
   break;
  }catch(e){lastErr=e;console.warn('V60 variant failed',variant,e);
   showProgress({kind:variant,stage:'error',message:e.message||String(e)});}
 }
 if(!loaded){L.assetsAttempted=false;status.textContent='V60 load failed: '+(lastErr?lastErr.message:lastErr)+' — legacy hidden; re-enter launch to retry';window.UniverseLoadIssue?.('V60 model','asset retry available');}else window.UniverseClearLoadIssue?.('V60 model');
 }finally{L.assetLoading=false;button.disabled=!L.model;if(L.model&&onReady)onReady();}}
window.LunxAssets={readParts,load,pad,auto,source,setRenderer,DRAGON_SOURCE,vehicleAssetOrder,validateDragonExtractManifest,approvedDragonExtract};
})();