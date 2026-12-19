// Rebuild the companion GLB with "node tools/build-draco.cjs".
// Runtime and interchange consume exactly the same SI geometry and mounts.
const fs=require('node:fs'),path=require('node:path');
const D=require('../universe-draco.js'),T=require('../lib/three-r180/build/three.cjs');
function glb(){
 const doc={asset:{version:'2.0',generator:'Universe • Crew Dragon quad overlay'},
  scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]};
 let length=0;const binary=[];
 function accessor(data,type,bounds){
  const array=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
  const view=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:array.length})-1;
  binary.push(array);length+=array.length;
  const pad=(4-length%4)%4;binary.push(Buffer.alloc(pad));length+=pad;
  return doc.accessors.push({bufferView:view,componentType:data instanceof Float32Array?5126:data instanceof Uint16Array?5123:5125,
   count:data.length/(type==='VEC3'?3:1),type,...bounds})-1;
 }
 const {bell,housing,saddle}=D.geometry(T);
 function mesh(g,name,metallicFactor,roughnessFactor){
  g.computeBoundingBox();
  const b=g.boundingBox,a=g.attributes;
  const attributes={POSITION:accessor(a.position.array,'VEC3',{min:b.min.toArray(),max:b.max.toArray()}),
    NORMAL:accessor(a.normal.array,'VEC3'),COLOR_0:accessor(a.color.array,'VEC3')};
  const indices=accessor(g.index.array,'SCALAR');
  const material=doc.materials.push({name,doubleSided:true,pbrMetallicRoughness:{metallicFactor,roughnessFactor}})-1;
  return doc.meshes.push({name,primitives:[{attributes,indices,material}]})-1;
 }
 const nozzle=mesh(bell,'Nozzle',.64,.29),pod=mesh(housing,'Liner',.1,.53),skirt=mesh(D.saddles(T,saddle),'Shroud',.1,.53);
 const frame=new T.Matrix4().makeRotationX(-Math.PI/2); // V60 -> +Z aft
 const matrices=D.matrices(T);
 for(let i=0;i<4;i++){
  const children=[];
  doc.scenes[0].nodes.push(doc.nodes.push({name:'quad'+(i+1),children})-1);
  children.push(doc.nodes.push({name:'liner'+(i+1),mesh:pod,matrix:D.mount(T,i).premultiply(frame).toArray()})-1);
  D.ports.forEach((p,j)=>{
   if(p.quad===i+1)children.push(doc.nodes.push({name:p.name,mesh:nozzle,
    matrix:matrices[j].premultiply(frame).toArray(),extras:{...p,frame:'CG, metres, +Z aft. Universe approximation'}})-1);
  });
 }
 doc.scenes[0].nodes.push(doc.nodes.push({name:'Shrouds',mesh:skirt,matrix:frame.toArray()})-1);
 doc.buffers.push({byteLength:length});
 const json=Buffer.from(JSON.stringify(doc)),padding=Buffer.alloc((4-json.length%4)%4,32);
 function words(...values){const b=Buffer.alloc(values.length*4);values.forEach((x,i)=>b.writeUInt32LE(x,4*i));return b;}
 const size=json.length+padding.length;
 return Buffer.concat([words(0x46546c67,2,28+size+length,size,0x4e4f534a),json,padding,words(length,0x004e4942),...binary]);
}
if(require.main===module)fs.writeFileSync(path.join(__dirname,'../assets/models/dragon-propulsion.glb'),glb());
module.exports=glb;
