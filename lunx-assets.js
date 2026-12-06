(function(){'use strict';
const base='assets/models/';
const source="https://muse.ai/files/1235464609659893/1732322601823706/xoeppteb4j7f2mj6z4szxihg/launchpad.glb";
async function readParts(kind){
 const dir=base+kind+'/';const res=await fetch(dir+'manifest.json',{cache:'no-store'});if(!res.ok)throw Error(kind+' not published');
 const m=await res.json();if(m.version!==1||!Array.isArray(m.parts)||!Number.isSafeInteger(m.bytes)||m.bytes<20||m.bytes>800*1024*1024)throw Error('Invalid asset manifest');
 const parts=[];let size=0;
 for(const p of m.parts){if(!/^part-\d{3}\.bin$/.test(p.path))throw Error('Invalid part path');const r=await fetch(dir+p.path);if(!r.ok)throw Error('Missing '+p.path);const b=await r.arrayBuffer();if(b.byteLength!==p.size)throw Error('Truncated '+p.path);if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==p.sha256)throw Error('Hash mismatch '+p.path);}parts.push(b);size+=b.byteLength;}
 if(size!==m.bytes)throw Error('Asset length mismatch');return new Blob(parts,{type:'model/gltf-binary'});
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
async function auto(T,L,parent,onReady){if(L.assetLoading||L.assetsAttempted)return;L.assetsAttempted=true;L.assetLoading=true;const status=document.getElementById('lcAssetStatus'),button=document.getElementById('lcIgnite');button.disabled=true;
 try{try{status.textContent='Loading launchpad…';await pad(T,L,parent,await readParts('launchpad'));status.textContent='Launchpad loaded';}catch(e){status.textContent='Pad not published — original terrain retained';console.warn(e);}
 /* Master V60 is 349 MB / 10,211 nodes: phones and low-memory
    devices get the lighter runtime variant (same hierarchy, clips
    and rigging, compressed textures); desktops get the master.
    ?v60=master|runtime forces a variant. */
 const forced=new URLSearchParams(location.search).get('v60');
 const smallScreen=Math.min(screen.width,screen.height)<=820;
 const lowMem=navigator.deviceMemory&&navigator.deviceMemory<=4;
 const kind=forced==='master'?'falcon-v60':forced==='runtime'?'falcon-v60-runtime':forced==='mobile'||(!forced&&(smallScreen||lowMem))?'falcon-v60-mobile':forced==='compressed'?'falcon-v60-compressed':'falcon-v60';
 try{status.textContent+=' · Loading LUNX…';await window.loadLunxAsset(T,L,parent,await readParts(kind));L.assetVariant=kind;status.textContent='Original LUNX V60 loaded'+(kind!=='falcon-v60'?' (runtime variant)':'')+(L.importedPad?' · imported pad':'');}
 catch(e){try{const alt=kind==='falcon-v60-mobile'?'falcon-v60-compressed':kind==='falcon-v60-runtime'&&!smallScreen&&!lowMem?'falcon-v60':'falcon-v60-runtime';await window.loadLunxAsset(T,L,parent,await readParts(alt));L.assetVariant=alt;status.textContent='Original LUNX V60 loaded ('+alt+')';}catch(e2){status.textContent=(L.importedPad?'Pad loaded · ':'')+'V60 not published — local import available';console.warn(e2);}}}
 finally{L.assetLoading=false;button.disabled=false;if(onReady)onReady();}}
window.LunxAssets={readParts,load,pad,auto,source,setRenderer};
})();