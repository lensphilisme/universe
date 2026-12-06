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
async function loader(){if(window.UniverseGPU)return new window.UniverseGPU.GLTFLoader();try{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');return new GLTFLoader();}catch(e){const {GLTFLoader}=await import('https://esm.sh/three@0.180.0/examples/jsm/loaders/GLTFLoader.js');return new GLTFLoader();}}
async function load(blob){const l=await loader(),url=URL.createObjectURL(blob);try{return await l.loadAsync(url);}finally{URL.revokeObjectURL(url);}}
async function pad(T,L,parent,blob){const gltf=await load(blob);const obj=gltf.scene;obj.updateMatrixWorld(true);const box=new T.Box3().setFromObject(obj),sz=box.getSize(new T.Vector3());if(!Number.isFinite(sz.x+sz.y+sz.z)||Math.max(sz.x,sz.z)<=0)throw Error('Invalid pad bounds');
 const root=new T.Group();root.add(obj);const scale=75/Math.max(sz.x,sz.z);root.scale.setScalar(scale);const center=box.getCenter(new T.Vector3());obj.position.sub(new T.Vector3(center.x,box.max.y,center.z));root.position.copy(L.padPos).add(new T.Vector3(0,-1.4,0));parent.add(root);const ui=document.getElementById('lcPadScale');if(ui)ui.value='75';const y=document.getElementById('lcPadOffset');if(y)y.value='0';root.userData.baseScale=scale;root.userData.baseY=root.position.y;
 if(L.importedPad)L.importedPad.removeFromParent();L.importedPad=root;L.legacyPad[0].visible=false;L.padDeckY=root.position.y;
 return {scale,animations:gltf.animations.length};}
async function auto(T,L,parent,onReady){if(L.assetLoading||L.assetsAttempted)return;L.assetsAttempted=true;L.assetLoading=true;const status=document.getElementById('lcAssetStatus'),button=document.getElementById('lcIgnite');button.disabled=true;
 try{try{status.textContent='Loading launchpad…';await pad(T,L,parent,await readParts('launchpad'));status.textContent='Launchpad loaded';}catch(e){status.textContent='Pad not published — original terrain retained';console.warn(e);}
 try{status.textContent+=' · Loading LUNX…';await window.loadLunxAsset(T,L,parent,await readParts('falcon-v60'));status.textContent='Original LUNX V60 loaded'+(L.importedPad?' · imported pad':'');}catch(e){status.textContent=(L.importedPad?'Pad loaded · ':'')+'V60 not published — local import available';console.warn(e);}}
 finally{L.assetLoading=false;button.disabled=false;if(onReady)onReady();}}
window.LunxAssets={readParts,load,pad,auto,source};
})();