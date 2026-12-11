import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';
const context={window:{},console,performance,URL,location:{href:'https://example.test/'},setTimeout,clearTimeout};
vm.createContext(context);
for(const path of ['lunx-assets.js','lunx-model.js'])vm.runInContext(readFileSync(new URL('../'+path,import.meta.url),'utf8'),context);
const {LunxAssets:A,LunxModel:M}=context.window;
function texture(data=new Uint8Array(16).fill(42)){
 const t=new T.CompressedTexture([{data,width:4,height:4}],4,4,T.RGBA_S3TC_DXT5_Format);
 const layout=A.compressedTextureLayout(t);assert.ok(layout);
 t.source.v60StreamSource={assembly:'booster',key:t.uuid,kind:'lunx-booster-v60-gpu-candidate',compressed:true,layout};return t;
}
function mesh(t){return new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({map:t}));}
test('exclusive compressed mip chains release and restore all live texture clones',async()=>{
 const scope=new T.Group(),cold=new T.Group();scope.add(cold);
 const t=texture(),copy=t.clone();cold.add(mesh(t),mesh(copy));
 const source=t.source,layout=A.compressedTextureLayout(t),key=source.v60StreamSource.key;
 let calls=0;
 const controller=M.createGeometryResidency(scope,new Set(),async(id,geometries,images,compressed)=>{
  calls++;assert.equal(id,'booster');assert.equal(geometries.size,0);assert.equal(images.size,0);assert.equal(compressed.size,1);
  const entry=compressed.get(key);assert.equal(entry.source,source);assert.equal(entry.textures.size,2);
  const restored=texture();source.data=restored.source.data;for(const tex of entry.textures)tex.mipmaps=restored.mipmaps;
  return {cachedBytes:16};
 },undefined,new Set([source]));
 controller.scan([cold]);assert.equal(controller.report().compressedEvicted,1);assert.equal(controller.report().compressedBytesReleased,16);assert.equal(source.data,null);assert.equal(t.mipmaps.length,0);assert.equal(copy.mipmaps.length,0);assert.equal(controller.isCold(cold),true);
 assert.equal(await controller.restoreAll(),true);assert.equal(calls,1);assert.equal(controller.report().compressedRestored,1);assert.equal(controller.report().coldImages,0);
 assert.equal(A.compressedTextureLayout(t),layout);assert.deepEqual(t.mipmaps[0].data,new Uint8Array(16).fill(42));assert.equal(copy.mipmaps[0].data,t.mipmaps[0].data);
});
test('shared active sources and distinct sources sharing mip buffers stay resident',()=>{
 const scope=new T.Group(),cold=new T.Group(),active=new T.Group();scope.add(cold,active);
 const t=texture(),copy=t.clone(),other=texture(t.mipmaps[0].data);
 cold.add(mesh(t));active.add(mesh(copy));
 const controller=M.createGeometryResidency(scope,new Set(),()=>{throw Error('Unexpected reload');},undefined,new Set([t.source,other.source]));
 controller.scan([cold]);assert.equal(controller.report().compressedEvicted,0);assert.equal(t.mipmaps.length,1);
 active.clear();active.add(mesh(other));
 controller.scan([cold]);assert.equal(controller.report().compressedEvicted,0);assert.equal(t.mipmaps.length,1);assert.equal(other.mipmaps.length,1);
});

test('failed assembly disposal releases shared resources once across partially reparented roots',()=>{
 const root=new T.Group(),part=new T.Group(),parent=new T.Group();
 parent.add(root,part);
 const t=texture(),g=new T.BoxGeometry(),m=new T.MeshBasicMaterial({map:t});
 root.add(new T.Mesh(g,m));part.add(new T.Mesh(g,m));
 const counts={g:0,m:0,t:0};
 g.addEventListener('dispose',()=>counts.g++);
 m.addEventListener('dispose',()=>counts.m++);
 t.addEventListener('dispose',()=>counts.t++);
 const result=A.disposeAssetScenes([root,part,root]);
 assert.equal(result.geometries,1);assert.equal(result.materials,1);assert.equal(result.textures,1);
 assert.deepEqual(counts,{g:1,m:1,t:1});
 assert.equal(parent.children.length,0);
 assert.equal(root.children.length,0);assert.equal(part.children.length,0);
});
