import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder} from 'meshoptimizer';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(process.argv[2]);
const original=process.argv[4];
const profile=process.argv[5]||'full';
const preserve=new Set((process.argv[6]||'').split(',').filter(Boolean).map(Number));
assert.ok([...preserve].every(i=>Number.isInteger(i)&&i>=0),'invalid texture preserve list');
assert.ok(['full','hybrid'].includes(profile),'unknown compression profile');
// Preserve incompatible (e.g. non-multiple-of-four) source images instead
// of accepting the automatic resize made by the texture encoder.
function imageSize(t){if(t.getMimeType()==='image/ktx2'){const b=Buffer.from(t.getImage());return [b.readUInt32LE(20),b.readUInt32LE(24)];}return t.getSize();}
if(original){
 const src=(await io.read(original)).getRoot().listTextures(),dst=doc.getRoot().listTextures();
 assert.equal(src.length,dst.length,'texture inventory');
 for(let i=0;i<src.length;i++){
  assert.equal(src[i].getName(),dst[i].getName(),'texture identity '+i);
  const a=imageSize(src[i]),b=imageSize(dst[i]);assert.ok(a&&b);
  const before=src[i].getImage().byteLength,after=dst[i].getImage().byteLength;
  const resized=a[0]!==b[0]||a[1]!==b[1];
  // Favor unchanged network size for the hybrid build. Allow up to 15%
  // expansion per texture, but at most 512 KiB extra for any one image.
  const inflated=profile==='hybrid'&&(after>before*1.15||after-before>512*1024);
  if(resized||inflated||preserve.has(i)){dst[i].setImage(src[i].getImage()).setMimeType(src[i].getMimeType());console.log('Preserved original image',i,resized?'dimensions':preserve.has(i)?'visual fidelity':'transport budget',before,after,a,b);}
 }
}
// Do not call the meshopt() transform: its quantization creates child nodes
// and changes animation attachment points in this specific hero asset.
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(process.argv[3],doc);

// GLTF-Transform may decompose authored matrices into rounded TRS values.
// Copy ONLY the exact source node transforms back into the final container.
// All geometry, animation, hierarchy and material verification still runs.
if(original){
 function readGLB(path){const b=readFileSync(path);assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);const len=b.readUInt32LE(12);assert.equal(b.readUInt32LE(16),0x4e4f534a);return {json:JSON.parse(b.subarray(20,20+len).toString()),rest:b.subarray(20+len)};}
 const source=readGLB(original).json,out=readGLB(process.argv[3]),a=source.nodes,b=out.json.nodes;
 assert.equal(a.length,b.length,'node inventory');
 const keys=['matrix','translation','rotation','scale'];
 for(let i=0;i<a.length;i++){
  assert.equal(a[i].name||'',b[i].name||'','node identity '+i);
  assert.deepEqual(a[i].children||[],b[i].children||[],'node children '+i);
  for(const k of keys){delete b[i][k];if(a[i][k]!==undefined)b[i][k]=a[i][k];}
 }
 const json=Buffer.from(JSON.stringify(out.json)),len=(json.length+3)&~3,head=Buffer.alloc(20);
 head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+len+out.rest.length,8);head.writeUInt32LE(len,12);head.writeUInt32LE(0x4e4f534a,16);
 writeFileSync(process.argv[3],Buffer.concat([head,json,Buffer.alloc(len-json.length,32),out.rest]));
}
