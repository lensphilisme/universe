// A candidate must retain decoded geometry and motion, not merely clip names.
// Original PNG/JPEG pixels remain authoritative; UASTC is a lossy GPU representation.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';
await MeshoptDecoder.ready;
const [input,output,report,profile='full']=process.argv.slice(2);
assert.ok(['full','hybrid'].includes(profile));
assert.ok(input&&output&&report);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const a=(await io.read(input)).getRoot(),b=(await io.read(output)).getRoot();
let checkedAccessors=0,cyclicTriangleAccessors=0;
const hash=x=>createHash('sha256').update(x).digest('hex');
function accessor(x,y,label,triangles=false){
 if(!x||!y){assert.equal(!!x,!!y,label);return;}
 assert.deepEqual([x.getType(),x.getComponentType(),x.getCount(),x.getNormalized()],[y.getType(),y.getComponentType(),y.getCount(),y.getNormalized()],label+' layout');
 const bytes=z=>{const v=z.getArray();return Buffer.from(v.buffer,v.byteOffset,v.byteLength);};
 if(hash(bytes(x))!==hash(bytes(y))&&triangles){
  // Meshopt's triangle codec may rotate a triangle's three indices cyclically.
  // Preserve triangle order, vertex membership and winding; reject all other changes.
  const p=x.getArray(),q=y.getArray();assert.equal(p.length%3,0,label);
  for(let i=0;i<p.length;i+=3){
   const same=(p[i]===q[i]&&p[i+1]===q[i+1]&&p[i+2]===q[i+2])||(p[i]===q[i+1]&&p[i+1]===q[i+2]&&p[i+2]===q[i])||(p[i]===q[i+2]&&p[i+1]===q[i]&&p[i+2]===q[i+1]);
   assert.ok(same,label+' triangle '+i/3+' changed winding or membership');
  }
  cyclicTriangleAccessors++;
 }else assert.equal(hash(bytes(x)),hash(bytes(y)),label+' decoded bytes');
 checkedAccessors++;
}
function pair(x,y,fn,label){assert.equal(x.length,y.length,label+' count');x.forEach((v,i)=>fn(v,y[i],label+' '+i));}
const nodesA=a.listNodes(),nodesB=b.listNodes(),meshesA=a.listMeshes(),meshesB=b.listMeshes(),skinsA=a.listSkins(),skinsB=b.listSkins(),materialsA=a.listMaterials(),materialsB=b.listMaterials(),texturesA=a.listTextures(),texturesB=b.listTextures();
const idx=(list,v)=>v==null?-1:list.indexOf(v);
const indices=(list,values)=>values.map(v=>idx(list,v));
pair(nodesA,nodesB,(x,y,l)=>{
 assert.equal(x.getName(),y.getName(),l+' name');
 for(const key of ['getTranslation','getRotation','getScale','getWeights'])assert.deepEqual(x[key](),y[key](),l+' '+key);
 assert.deepEqual(indices(nodesA,x.listChildren()),indices(nodesB,y.listChildren()),l+' children');
 assert.equal(idx(meshesA,x.getMesh()),idx(meshesB,y.getMesh()),l+' mesh');
 assert.equal(idx(skinsA,x.getSkin()),idx(skinsB,y.getSkin()),l+' skin');
},'node');
pair(a.listScenes(),b.listScenes(),(x,y,l)=>assert.deepEqual(indices(nodesA,x.listChildren()),indices(nodesB,y.listChildren()),l),'scene roots');
pair(meshesA,meshesB,(x,y,l)=>{
 assert.equal(x.getName(),y.getName(),l+' name');assert.deepEqual(x.getWeights(),y.getWeights(),l+' weights');
 pair(x.listPrimitives(),y.listPrimitives(),(p,q,k)=>{
  assert.equal(p.getMode(),q.getMode(),k+' draw mode');
  assert.equal(idx(materialsA,p.getMaterial()),idx(materialsB,q.getMaterial()),k+' material');
  assert.deepEqual(p.listSemantics().sort(),q.listSemantics().sort(),k+' attributes');
  for(const s of p.listSemantics())accessor(p.getAttribute(s),q.getAttribute(s),k+' '+s);
  accessor(p.getIndices(),q.getIndices(),k+' indices',p.getMode()===4);
  pair(p.listTargets(),q.listTargets(),(u,v,t)=>{assert.deepEqual(u.listSemantics().sort(),v.listSemantics().sort(),t);for(const s of u.listSemantics())accessor(u.getAttribute(s),v.getAttribute(s),t+' '+s);},k+' morph');
 },l+' primitive');
},'mesh');
pair(skinsA,skinsB,(x,y,l)=>{assert.deepEqual(indices(nodesA,x.listJoints()),indices(nodesB,y.listJoints()),l+' joints');assert.equal(idx(nodesA,x.getSkeleton()),idx(nodesB,y.getSkeleton()),l+' skeleton');accessor(x.getInverseBindMatrices(),y.getInverseBindMatrices(),l+' bind matrices');},'skin');
pair(a.listAnimations(),b.listAnimations(),(x,y,l)=>{
 assert.equal(x.getName(),y.getName(),l+' name');
 pair(x.listChannels(),y.listChannels(),(u,v,k)=>{assert.equal(u.getTargetPath(),v.getTargetPath(),k+' path');assert.equal(idx(nodesA,u.getTargetNode()),idx(nodesB,v.getTargetNode()),k+' node');const s=u.getSampler(),t=v.getSampler();assert.equal(s.getInterpolation(),t.getInterpolation(),k+' interpolation');accessor(s.getInput(),t.getInput(),k+' time');accessor(s.getOutput(),t.getOutput(),k+' motion');},l+' channel');
},'animation');
const slots=['BaseColor','MetallicRoughness','Normal','Occlusion','Emissive'];
pair(materialsA,materialsB,(x,y,l)=>{
 assert.equal(x.getName(),y.getName(),l+' name');
 for(const k of ['getBaseColorFactor','getMetallicFactor','getRoughnessFactor','getEmissiveFactor','getAlphaMode','getAlphaCutoff','getDoubleSided','getNormalScale','getOcclusionStrength'])assert.deepEqual(x[k](),y[k](),l+' '+k);
 for(const slot of slots){
  assert.equal(idx(texturesA,x['get'+slot+'Texture']()),idx(texturesB,y['get'+slot+'Texture']()),l+' '+slot);
  const p=x['get'+slot+'TextureInfo'](),q=y['get'+slot+'TextureInfo']();
  if(p&&q)for(const k of ['getTexCoord','getWrapS','getWrapT','getMinFilter','getMagFilter'])assert.equal(p[k](),q[k](),l+' '+slot+' '+k);
 }
},'material');
function size(t){const v=t.getImage();if(t.getMimeType()==='image/ktx2'){const bytes=Buffer.from(v);assert.equal(bytes.subarray(0,12).toString('hex'),'ab4b5458203230bb0d0a1a0a');return [bytes.readUInt32LE(20),bytes.readUInt32LE(24)];}return t.getSize();}
let ktx=0,sourcePixels=0,originalTextureBytes=0,candidateTextureBytes=0,compressedPixels=0,estimatedRGBA8BaseBytes=0,estimatedHybridBaseBytes=0;
pair(texturesA,texturesB,(x,y,l)=>{const s=size(x),t=size(y);assert.ok(s&&t,l+' dimensions unavailable');assert.deepEqual(s,t,l+' full resolution');const pixels=s[0]*s[1],before=x.getImage().byteLength,after=y.getImage().byteLength;sourcePixels+=pixels;originalTextureBytes+=before;candidateTextureBytes+=after;estimatedRGBA8BaseBytes+=pixels*4;if(y.getMimeType()==='image/ktx2'){ktx++;compressedPixels+=pixels;estimatedHybridBaseBytes+=Math.ceil(s[0]/4)*Math.ceil(s[1]/4)*16;if(profile==='hybrid'){assert.ok(after<=before*1.15,l+' texture ratio');assert.ok(after-before<=512*1024,l+' texture overhead');}}else{assert.equal(hash(x.getImage()),hash(y.getImage()),l+' untouched pixels');estimatedHybridBaseBytes+=pixels*4;}},'texture');
const extensions=b.listExtensionsUsed().map(e=>e.extensionName);
assert.ok(extensions.includes('EXT_meshopt_compression'),'Missing meshopt');
assert.ok(checkedAccessors>0,'No decoded accessors tested');
if(texturesA.length&&profile==='full')assert.ok(ktx>0,'Missing KTX2 textures');if(ktx)assert.ok(extensions.includes('KHR_texture_basisu'),'Missing KTX2 extension');
const before=statSync(input).size,after=statSync(output).size;
const result={originalSHA256:hash(readFileSync(input)),candidateSHA256:hash(readFileSync(output)),originalBytes:before,candidateBytes:after,checkedAccessors,nodes:nodesA.length,meshes:meshesA.length,animations:a.listAnimations().length,textures:texturesA.length,ktx2Textures:ktx,sourcePixels,extensions,geometryAndMotionByteIdentical:cyclicTriangleAccessors===0,cyclicTriangleAccessors,triangleTopologyAndWindingIdentical:true,textureDimensionsIdentical:true,texturePixelsLossless:ktx===0,profile,originalTextureBytes,candidateTextureBytes,compressedPixels,estimatedRGBA8BaseBytes,estimatedHybridBaseBytes,estimateAssumption:'RGBA8 vs 8-bit-per-pixel block compressed base level; excludes mipmaps and driver overhead, actual GPU format must be measured',transportEligible:after<=before,approvedForRuntime:false};
writeFileSync(report,JSON.stringify(result,null,2)+'\n');console.log(result);
