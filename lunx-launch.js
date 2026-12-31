(function(){
'use strict';
/* deep-local-98: bounded mutation/render/warmup scene-graph walks.
 * Iterative *98 replicas; sane-tree results identical, cyclic/
 * shared/deep graphs bounded (full rationale in reports). */
var MAX_WALK98=250000;
var walkStats98={walks:0,walked:0,sharedSkipped:0,truncated:0,invalidSkipped:0};
function _walkCount98(stats,key,n){walkStats98[key]+=n;if(stats)stats[key]=(stats[key]||0)+n;}
function walk98(root,fn,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object'){if(root!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 var seen=new Set(),stack=[root],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  fn(o);
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
}
function walkVisible98(root,fn,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object'){if(root!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 var seen=new Set(),stack=[root],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(o.visible===false){seen.add(o);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  fn(o);
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
}
function findByProperty98(root,prop,value,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object')return undefined;
 var seen=new Set(),stack=[root],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  if(o[prop]===value)return o;
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
 return undefined;
}
function find98(root,name,stats){return findByProperty98(root,'name',name,stats);}
function findById98(root,id,stats){return findByProperty98(root,'id',id,stats);}
/* updateMatrixWorld node, verbatim + Camera/SkinnedMesh post-steps. */
function _matrixNode98(o,force){
 if(o.matrixAutoUpdate)o.updateMatrix();
 if(o.matrixWorldNeedsUpdate||force){
  if(o.matrixWorldAutoUpdate===true){
   if(o.parent===null||o.parent===undefined)o.matrixWorld.copy(o.matrix);
   else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);
  }
  o.matrixWorldNeedsUpdate=false;force=true;
 }
 if(o.isCamera&&o.matrixWorldInverse)o.matrixWorldInverse.copy(o.matrixWorld).invert();
 else if(o.isSkinnedMesh&&o.bindMatrixInverse){
  if(o.bindMode==='attached')o.bindMatrixInverse.copy(o.matrixWorld).invert();
  else if(o.bindMode==='detached')o.bindMatrixInverse.copy(o.bindMatrix).invert();
 }
 return force;
}
function updateMatrixWorld98(root,force,stats){
 walkStats98.walks++;
 if(!root||typeof root!=='object'){if(root!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 var seen=new Set(),stack=[{o:root,force:force}],walked=0;
 while(stack.length){
  var item=stack.pop(),o=item.o;
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  var childForce=_matrixNode98(o,item.force);
  var kids=Array.isArray(o.children)?o.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push({o:kids[i],force:childForce});
 }
}
/* updateWorldMatrix node, verbatim + Camera inverse post-step. */
function _worldMatrixNode98(o){
 if(o.matrixAutoUpdate)o.updateMatrix();
 if(o.matrixWorldAutoUpdate===true){
  if(o.parent===null||o.parent===undefined)o.matrixWorld.copy(o.matrix);
  else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);
 }
 if(o.isCamera&&o.matrixWorldInverse)o.matrixWorldInverse.copy(o.matrixWorld).invert();
}
function updateWorldMatrix98(o,updateParents,updateChildren,stats){
 walkStats98.walks++;
 if(!o||typeof o!=='object'){if(o!=null)_walkCount98(stats,'invalidSkipped',1);return;}
 if(updateParents===true&&o.parent){
  var chain=[],seenAnc=new Set([o]),p=o.parent;
  while(p&&typeof p==='object'){
   if(seenAnc.has(p)){_walkCount98(stats,'sharedSkipped',1);break;}
   if(chain.length>=MAX_WALK98){_walkCount98(stats,'truncated',1);break;}
   seenAnc.add(p);chain.push(p);p=p.parent;
  }
  for(var i=chain.length-1;i>=0;i--){_worldMatrixNode98(chain[i]);_walkCount98(stats,'walked',1);}
 }
 _worldMatrixNode98(o);_walkCount98(stats,'walked',1);
 if(updateChildren===true){
  var seen=new Set([o]),stack=[],walked=0;
  var kids0=Array.isArray(o.children)?o.children:[];
  for(var j=kids0.length-1;j>=0;j--)stack.push(kids0[j]);
  while(stack.length){
   var c=stack.pop();
   if(!c||typeof c!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
   if(seen.has(c)){_walkCount98(stats,'sharedSkipped',1);continue;}
   if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
   seen.add(c);walked++;_walkCount98(stats,'walked',1);
   _worldMatrixNode98(c);
   var kids=Array.isArray(c.children)?c.children:[];
   for(var k=kids.length-1;k>=0;k--)stack.push(kids[k]);
  }
 }
}
function getWorldPosition98(o,target){updateWorldMatrix98(o,true,false);return target.setFromMatrixPosition(o.matrixWorld);}
function getWorldQuaternion98(o,target){updateWorldMatrix98(o,true,false);o.matrixWorld.decompose(o.position.clone(),target,o.scale.clone());return target;}
function getWorldScale98(o,target){updateWorldMatrix98(o,true,false);o.matrixWorld.decompose(o.position.clone(),o.quaternion.clone(),target);return target;}
function getWorldDirection98(o,target){
 updateWorldMatrix98(o,true,false);
 var e=o.matrixWorld.elements;
 target.set(e[8],e[9],e[10]).normalize();
 if(o.isCamera)target.negate();
 return target;
}
function localToWorld98(o,vector){updateWorldMatrix98(o,true,false);return vector.applyMatrix4(o.matrixWorld);}
function worldToLocal98(o,vector){
 updateWorldMatrix98(o,true,false);
 var m=new o.matrixWorld.constructor();
 return vector.applyMatrix4(m.copy(o.matrixWorld).invert());
}
function lookAt98(o,x,y,z){
 var target=o.position.clone();
 if(x&&x.isVector3)target.copy(x);else target.set(x,y,z);
 var parent=o.parent;
 updateWorldMatrix98(o,true,false);
 var pos=o.position.clone().setFromMatrixPosition(o.matrixWorld);
 var m=new o.matrixWorld.constructor();
 if(o.isCamera||o.isLight)m.lookAt(pos,target,o.up);
 else m.lookAt(target,pos,o.up);
 o.quaternion.setFromRotationMatrix(m);
 if(parent){
  m.extractRotation(parent.matrixWorld);
  var q=o.quaternion.clone();q.setFromRotationMatrix(m);
  o.quaternion.premultiply(q.invert());
 }
}
function attach98(parent,object){
 updateWorldMatrix98(parent,true,false);
 var m=new parent.matrixWorld.constructor();
 m.copy(parent.matrixWorld).invert();
 if(object.parent!==null&&object.parent!==undefined){
  updateWorldMatrix98(object.parent,true,false);
  m.multiply(object.parent.matrixWorld);
 }
 object.applyMatrix4(m);
 object.removeFromParent();
 object.parent=parent;
 parent.children.push(object);
 updateWorldMatrix98(object,false,true);
 if(object.dispatchEvent)object.dispatchEvent({type:'added'});
 if(parent.dispatchEvent)parent.dispatchEvent({type:'childadded',child:object});
 return parent;
}
/* Box3 expandByObject replica, iterative preorder. */
function expandBox98(box,object,precise,stats){
 walkStats98.walks++;
 if(!object||typeof object!=='object'){if(object!=null)_walkCount98(stats,'invalidSkipped',1);return box;}
 var seen=new Set(),stack=[object],walked=0;
 var tmpBox=new box.constructor(),tmpVec=box.min.clone();
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  updateWorldMatrix98(o,false,false);
  var geometry=o.geometry;
  if(geometry!==undefined&&geometry!==null){
   var positionAttribute=geometry.getAttribute?geometry.getAttribute('position'):undefined;
   if(precise===true&&positionAttribute!==undefined&&o.isInstancedMesh!==true){
    for(var i=0,l=positionAttribute.count;i<l;i++){
     if(o.isMesh===true)o.getVertexPosition(i,tmpVec);
     else tmpVec.fromBufferAttribute(positionAttribute,i);
     tmpVec.applyMatrix4(o.matrixWorld);
     box.expandByPoint(tmpVec);
    }
   }else{
    if(o.boundingBox!==undefined){
     if(o.boundingBox===null)o.computeBoundingBox();
     tmpBox.copy(o.boundingBox);
    }else{
     if(geometry.boundingBox===null)geometry.computeBoundingBox();
     tmpBox.copy(geometry.boundingBox);
    }
    tmpBox.applyMatrix4(o.matrixWorld);
    box.union(tmpBox);
   }
  }
  var kids=Array.isArray(o.children)?o.children:[];
  for(var j=kids.length-1;j>=0;j--)stack.push(kids[j]);
 }
 return box;
}
function box98(box,object,precise,stats){box.makeEmpty();return expandBox98(box,object,precise,stats);}
/* Raycaster intersect replica, iterative preorder. */
function _intersectWalk98(ray,object,recursive,intersects,stats){
 var seen=new Set(),stack=[object],walked=0;
 while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(o)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(o);walked++;_walkCount98(stats,'walked',1);
  var propagate=true;
  if(o.layers&&ray.layers&&o.layers.test(ray.layers)&&typeof o.raycast==='function'){
   if(o.raycast(ray,intersects)===false)propagate=false;
  }
  if(propagate&&recursive){
   var kids=Array.isArray(o.children)?o.children:[];
   for(var i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
 }
}
function intersect98(ray,object,recursive,intersects,stats){
 walkStats98.walks++;
 intersects=intersects||[];
 _intersectWalk98(ray,object,recursive===undefined?true:recursive,intersects,stats);
 intersects.sort(function(a,b){return a.distance-b.distance;});
 return intersects;
}
function intersectObjects98(ray,objects,recursive,intersects,stats){
 walkStats98.walks++;
 intersects=intersects||[];
 var list=Array.isArray(objects)?objects:[];
 if(list.length>MAX_WALK98){_walkCount98(stats,'truncated',list.length-MAX_WALK98);list=list.slice(0,MAX_WALK98);}
 for(var i=0;i<list.length;i++)_intersectWalk98(ray,list[i],recursive===undefined?true:recursive,intersects,stats);
 intersects.sort(function(a,b){return a.distance-b.distance;});
 return intersects;
}
/* Object3D.clone(true) replica, iterative preorder. */
function clone98(root,stats,sourceNodes,cloneNodes){
 walkStats98.walks++;
 if(!root||typeof root!=='object'||typeof root.clone!=='function'){
  if(root!=null)_walkCount98(stats,'invalidSkipped',1);return null;
 }
 var seen=new Set(),stack=[{src:root,parentClone:null}],walked=0,rootClone=null;
 while(stack.length){
  var item=stack.pop(),src=item.src;
  if(!src||typeof src!=='object'||typeof src.clone!=='function'){_walkCount98(stats,'invalidSkipped',1);continue;}
  if(seen.has(src)){_walkCount98(stats,'sharedSkipped',1);continue;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1+stack.length);break;}
  seen.add(src);walked++;_walkCount98(stats,'walked',1);
  var c=src.clone(false);
  if(item.parentClone)item.parentClone.add(c);else rootClone=c;
  if(sourceNodes)sourceNodes.push(src);
  if(cloneNodes)cloneNodes.push(c);
  var kids=Array.isArray(src.children)?src.children:[];
  for(var i=kids.length-1;i>=0;i--)stack.push({src:kids[i],parentClone:c});
 }
 return rootClone;
}
/* Ancestor-chain walk, capped, each node once. */
function ancestors98(o,fn,stats){
 walkStats98.walks++;
 var seen=new Set(),n=o,walked=0;
 while(n&&typeof n==='object'){
  if(seen.has(n)){_walkCount98(stats,'sharedSkipped',1);break;}
  if(walked>=MAX_WALK98){_walkCount98(stats,'truncated',1);break;}
  seen.add(n);walked++;_walkCount98(stats,'walked',1);
  if(fn(n)===false)break;
  n=n.parent;
 }
}
// Browser GPU visual fluid: density, heat, velocity; not validated CFD.
const wgsl=`
struct Cell { v:vec4f, q:vec4f, }
@group(0) @binding(0) var<storage,read> src:array<Cell>;
@group(0) @binding(1) var<storage,read_write> dst:array<Cell>;
@group(0) @binding(2) var<uniform> p:array<vec4f,4>;
fn ix(c:vec3i,n:i32)->u32{let a=clamp(c,vec3i(0),vec3i(n-1));return u32(a.x+n*(a.y+n*a.z));}
fn sample(c:vec3f,n:i32)->Cell{let b=vec3i(floor(c));let f=fract(c);var v=vec4f(0.);var q=vec4f(0.);for(var z=0;z<2;z++){for(var y=0;y<2;y++){for(var x=0;x<2;x++){let o=vec3i(x,y,z);let w=mix(vec3f(1.)-f,f,vec3f(o));let a=src[ix(b+o,n)];v+=a.v*w.x*w.y*w.z;q+=a.q*w.x*w.y*w.z;}}}return Cell(v,q);}
@compute @workgroup_size(4,4,4)
fn step(@builtin(global_invocation_id) id:vec3u){
let n=i32(p[0].x);if(any(id>=vec3u(u32(n)))){return;}let c=vec3i(id);let i=ix(c,n);let dt=p[0].y;let dx=p[0].z;let t=p[0].w;
let s=sample(vec3f(id)-src[i].v.xyz*dt/dx,n);var v=s.v.xyz*exp(-dt*.25);var d=s.q.x*exp(-dt*.065);var heat=s.q.y*exp(-dt*.28);
let pos=(vec3f(id)+vec3f(.5))*dx;let lap=src[ix(c+vec3i(1,0,0),n)].q.x+src[ix(c-vec3i(1,0,0),n)].q.x+src[ix(c+vec3i(0,1,0),n)].q.x+src[ix(c-vec3i(0,1,0),n)].q.x+src[ix(c+vec3i(0,0,1),n)].q.x+src[ix(c-vec3i(0,0,1),n)].q.x-6.*src[i].q.x;
d=max(0.,d+.035*lap);v+=dt*vec3f((p[1].x-v.x)*.35,heat*1.6+d*.7,(p[1].y-v.z)*.35);
v+=dt*min(1.,d)*vec3f(sin(pos.y*.28+t)*2.,cos(pos.x*.2+t)*.7,cos(pos.y*.24-t)*2.);
let off=pos-p[2].xyz;let blast=exp(-dot(off,off)/max(160.,dx*dx*2.))*p[2].w;d+=dt*blast*18.;heat+=dt*blast*5.;v+=dt*blast*vec3f(off.x*2.4,5.,off.z*2.4);
for(var j=0;j<4;j++){let angle=f32(j)*1.5707963;let dir=vec3f(cos(angle),0.,sin(angle));let a=pos-(p[2].xyz+dir*18.+vec3f(0.,3.,0.));let steam=exp(-dot(a,a)/max(225.,dx*dx*2.))*p[3].x;d+=dt*steam*18.;heat+=dt*steam*1.4;v+=dt*steam*(dir*26.+vec3f(0.,5.,0.));}
if(c.y==0){v.y=max(0.,v.y);}if(c.x==0||c.z==0||c.x==n-1||c.z==n-1||c.y==n-1){d*=.72;heat*=.72;}dst[i]=Cell(vec4f(clamp(v,vec3f(-45.),vec3f(45.)),0.),vec4f(min(d,5.),min(heat,8.),0.,0.));}`;

// Compatible discrete divergence and pressure-gradient operators on outgoing
// face velocities. No-through-flow boundary; incompressible visual solver,
// not a compressible multi-phase rocket CFD solver.
const projectionWGSL=`
struct Cell {v:vec4f,q:vec4f,}
@group(0) @binding(0) var<storage,read_write> cells:array<Cell>;
@group(0) @binding(1) var<storage,read_write> pressureIn:array<f32>;
@group(0) @binding(2) var<storage,read_write> pressureOut:array<f32>;
@group(0) @binding(3) var<storage,read_write> divs:array<f32>;
@group(0) @binding(4) var<uniform> params:array<vec4f,4>;
fn index(c:vec3i,n:i32)->u32{return u32(c.x+n*(c.y+n*c.z));}
fn inside(c:vec3i,n:i32)->bool{return all(c>=vec3i(0))&&all(c<vec3i(n));}
fn axis(k:i32)->vec3i{if(k==0){return vec3i(1,0,0);}if(k==1){return vec3i(0,1,0);}return vec3i(0,0,1);}
@compute @workgroup_size(4,4,4)
fn divergence(@builtin(global_invocation_id) id:vec3u){
 let n=i32(params[0].x);let c=vec3i(id);if(!inside(c,n)){return;}let i=index(c,n);var d=0.;
 for(var k=0;k<3;k++){let e=axis(k);if(c[k]<n-1){d+=cells[i].v[k];}if(c[k]>0){d-=cells[index(c-e,n)].v[k];}}
 divs[i]=d;
}
@compute @workgroup_size(4,4,4)
fn jacobi(@builtin(global_invocation_id) id:vec3u){
 let n=i32(params[0].x);let c=vec3i(id);if(!inside(c,n)){return;}let i=index(c,n);var sum=0.;var count=0.;
 for(var k=0;k<3;k++){let e=axis(k);if(inside(c+e,n)){sum+=pressureIn[index(c+e,n)];count+=1.;}if(inside(c-e,n)){sum+=pressureIn[index(c-e,n)];count+=1.;}}
 pressureOut[i]=(sum-divs[i])/max(count,1.);
}
@compute @workgroup_size(4,4,4)
fn subtract(@builtin(global_invocation_id) id:vec3u){
 let n=i32(params[0].x);let c=vec3i(id);if(!inside(c,n)){return;}let i=index(c,n);var v=cells[i].v;
 for(var k=0;k<3;k++){let e=axis(k);if(c[k]<n-1){v[k]-=pressureIn[index(c+e,n)]-pressureIn[i];}else{v[k]=0.;}}
 cells[i].v=v;
}`;
// Share compiled pipelines per GPU device, never simulation buffers.
const projectionPipelines=new WeakMap(),stepPipelines=new WeakMap(),packingPipelines=new WeakMap();
function cachedPipeline(cache,d,build){
 if(!cache.has(d)){
  const p=Promise.resolve().then(build).catch(e=>{cache.delete(d);throw e;});cache.set(d,p);
 }
 return cache.get(d);
}
async function checkedModule(d,code){
 const mod=d.createShaderModule({code}),info=await mod.getCompilationInfo();
 if(info.messages.some(x=>x.type==='error'))throw Error(info.messages.map(x=>x.message).join('; '));
 return mod;
}
function stepPipeline(d){return cachedPipeline(stepPipelines,d,async()=>d.createComputePipelineAsync({layout:'auto',compute:{module:await checkedModule(d,wgsl),entryPoint:'step'}}));}
function projectionPipeline(d){return cachedPipeline(projectionPipelines,d,async()=>{
 const mod=await checkedModule(d,projectionWGSL);
 const layout=d.createBindGroupLayout({entries:[0,1,2,3].map(binding=>({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type:'storage'}})).concat([{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:'uniform'}}])});
 const pl=d.createPipelineLayout({bindGroupLayouts:[layout]});
 const pipes=await Promise.all(['divergence','jacobi','subtract'].map(entryPoint=>d.createComputePipelineAsync({layout:pl,compute:{module:mod,entryPoint}})));
 return {layout,pipes};
});}
async function createProjection(d,n,params,cells){
 const {layout,pipes}=await projectionPipeline(d);
 const U=GPUBufferUsage,sz=n**3*4;
 const pressure=[0,1].map(()=>d.createBuffer({size:sz,usage:U.STORAGE|U.COPY_DST}));
 const div=d.createBuffer({size:sz,usage:U.STORAGE|U.COPY_SRC});
 const groups=cells.map(cell=>[0,1].map(i=>d.createBindGroup({layout,entries:[cell,pressure[i],pressure[1-i],div,params].map((buffer,binding)=>({binding,resource:{buffer}}))})));
 return {pressure,div,pipes,groups,encode(e,cell,iterations=24){
  for(const b of pressure)e.clearBuffer(b);
  const pass=e.beginComputePass(),work=Math.ceil(n/4);
  function run(pipe,i){pass.setPipeline(pipes[pipe]);pass.setBindGroup(0,groups[cell][i]);pass.dispatchWorkgroups(work,work,work);}
  run(0,0);let i=0;for(let j=0;j<iterations;j++){run(1,i);i=1-i;}run(2,i);pass.end();
 },dispose(){pressure.forEach(b=>b.destroy());div.destroy();}};
}

// The full precision velocity, heat, and density stay on the GPU. Pack
// four UNORM8 density values per word for the existing R8 volume texture.
const densityPackWGSL=`
struct Cell {v:vec4f,q:vec4f,}
@group(0) @binding(0) var<storage,read> cells:array<Cell>;
@group(0) @binding(1) var<storage,read_write> packed:array<u32>;
@group(0) @binding(2) var<uniform> params:array<vec4f,4>;
@compute @workgroup_size(64)
fn pack(@builtin(global_invocation_id) id:vec3u){
 let n=u32(params[0].x);let count=n*n*n;let start=id.x*4u;
 if(start>=count){return;}
 var word=0u;
 for(var k=0u;k<4u;k++){
  if(start+k<count){let q=u32(floor(clamp(cells[start+k].q.x/3.,0.,1.)*255.+.5));word|=q<<(k*8u);}
 }
 packed[id.x]=word;
}`;
async function createDensityPacker(d,n,params,cells){
 const pipe=await cachedPipeline(packingPipelines,d,async()=>d.createComputePipelineAsync({layout:'auto',compute:{module:await checkedModule(d,densityPackWGSL),entryPoint:'pack'}}));
 const size=Math.ceil(n**3/4)*4,U=GPUBufferUsage;
 const buffer=d.createBuffer({size,usage:U.STORAGE|U.COPY_SRC});
 const groups=cells.map(cell=>d.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[cell,buffer,params].map((b,binding)=>({binding,resource:{buffer:b}}))}));
 return {size,buffer,pipe,encode(e,cell){const pass=e.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,groups[cell]);pass.dispatchWorkgroups(Math.ceil(n**3/256));pass.end();},dispose(){buffer.destroy();}};
}
const vertex='out vec3 p;void main(){p=position+vec3(.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// A conservative support box around every nonzero density byte. Expand
// by two voxels so trilinear filtering cannot clip faint cloud edges.
function densityBounds(data,n){
 if(!Number.isInteger(n)||n<1||data.length!==n**3)throw Error('Invalid density grid');
 const lo=[n,n,n],hi=[-1,-1,-1];let max=0,occupied=0;
 for(let i=0;i<data.length;i++){const q=data[i];if(!q)continue;max=Math.max(max,q);occupied++;
  const x=i%n,y=Math.floor(i/n)%n,z=Math.floor(i/(n*n));
  if(x<lo[0])lo[0]=x;if(y<lo[1])lo[1]=y;if(z<lo[2])lo[2]=z;
  if(x>hi[0])hi[0]=x;if(y>hi[1])hi[1]=y;if(z>hi[2])hi[2]=z;
 }
 if(!occupied)return {min:[0,0,0],max:[1,1,1],peak:0,occupied:0,fraction:0};
 const min=lo.map(v=>Math.max(0,(v-2)/n)),end=hi.map(v=>Math.min(1,(v+3)/n));
 return {min,max:end,peak:max,occupied,fraction:end.reduce((v,x,i)=>v*(x-min[i]),1)};
}
// Low tier drops the second 3D fetch (the offset self-shadow sample) and
// lights flat: a coherent branch on a uniform, so every fragment in the
// volume takes the same path. flatLighting is set only when the governor
// reports the low effects tier, never for balanced.
const fragment=`precision highp float;precision highp sampler3D;uniform sampler3D vol;uniform float flowTime;uniform vec3 eye;uniform vec3 glow;uniform float power;uniform float samples;uniform vec3 densityMin;uniform vec3 densityMax;uniform float adaptiveSteps;uniform float flatLighting;in vec3 p;out vec4 color;
void main(){vec3 r=normalize(p-eye);vec3 safeR=mix(r,mix(vec3(-.00001),vec3(.00001),greaterThanEqual(r,vec3(0.))),lessThan(abs(r),vec3(.00001)));vec3 inv=1./safeR;vec3 a=(densityMin-eye)*inv,b=(densityMax-eye)*inv,l=min(a,b),h=max(a,b);float t=max(0.,max(l.x,max(l.y,l.z))),end=min(h.x,min(h.y,h.z));if(end<=t)discard;float count=mix(samples,clamp(ceil(samples*(end-t)),min(8.,samples),samples),adaptiveSteps);float ds=(end-t)/max(1.,count);vec4 acc=vec4(0.);
for(int i=0;i<56;i++){if(float(i)>=count)break;vec3 x=eye+r*(t+(float(i)+.5)*ds);// Break up grid-aligned smoke edges with advected curl at subcell scale.
vec3 eddy=x*48.-vec3(0.,flowTime*2.5,0.);
// Displace samples in the existing fluid field. Empty cells stay empty.
vec3 offset=sin(eddy.yzx+sin(eddy.zxy*1.7))*(.004+.005*clamp(power,0.,1.));
float d=texture(vol,clamp(x+offset,0.,1.)).r;if(d<=0.)continue;float s=d;if(flatLighting<.5){s=texture(vol,clamp(x+vec3(.02,.045,.01),0.,1.)).r;}float lit=clamp(.87+(d-s)*2.25-.23*s,.30,1.);vec3 rgb=mix(vec3(.68,.73,.8)*lit,vec3(1.,.57,.22),clamp(power*exp(-dot(x-glow,x-glow)*170.-1.2*s),0.,.8));float edge=smoothstep(0.,.045,min(min(x.x,1.-x.x),min(x.z,1.-x.z)))*smoothstep(0.,.06,1.-x.y);float alpha=1.-exp(-d*edge*ds*40.);acc.rgb+=(1.-acc.a)*alpha*rgb;acc.a+=(1.-acc.a)*alpha;if(acc.a>.985)break;}if(acc.a<.005)discard;color=vec4(acc.rgb/max(acc.a,.00001),acc.a);}`;
// Governor grid cap with asymmetric hysteresis: a manual UI pick is
// respected up to the cap (cinematic's cap is the full 48), shrinking to
// a lower cap applies immediately, but growing back waits for pre-launch
// so a ladder oscillating around a step boundary cannot reallocate the
// fluid domains mid-flight.
function effectiveGrid(requested,cap,current,prelaunch){
 const want=Number.isFinite(requested)&&requested>0?requested:24;
 const limit=Number.isFinite(cap)&&cap>0?cap:48;
 const target=Math.min(want,limit);
 if(!Number.isFinite(current)||current<=0||target<=current)return target;
 return prelaunch?target:current;
}
/* Governor shrink deferral (deferred-crash item 11): a grid/
 * extent change mid-flight used to dispose BOTH fluid domains
 * and recreate them in that frame. Shrinks (and any key
 * change) now wait for the next phase boundary — separation,
 * boostback, entry burn, landing burn, touchdown, done — or
 * pre-launch. The current domains keep flying meanwhile;
 * quality is never cut mid-phase to save a frame. */
function fluidGridDecision({requestedKey,currentKey,airborne,phase,lastPhase,done}={}){
 if(!currentKey||requestedKey===currentKey)return {apply:true,reason:'same-key'};
 if(!airborne||done)return {apply:true,reason:done?'done':'prelaunch'};
 if(phase&&lastPhase&&phase!==lastPhase)return {apply:true,reason:'phase-boundary-'+phase};
 return {apply:false,reason:'defer-to-phase-boundary',pendingKey:requestedKey};
}
/* Landing-domain prewarm (item 11): allocate/spawn/compile
 * the landing fluid domain during descent — boostback,
 * entry burn, or below 30 km after separation — instead of
 * in the landing-burn frame itself. */
function landingPrewarmDecision(st){
 if(!st||st.t<0||st.done||!st.sep)return false;
 const phase=st.snap?.booster?.phase||'';
 if(['boostback','entryburn','descent','landingburn'].includes(phase))return true;
 const alt=st.snap?.booster?.altitude;
 return Number.isFinite(alt)&&alt<30000&&phase!=='landed'&&phase!=='crashed';
}
let devicePromise;
function device(){return devicePromise||(devicePromise=(async()=>{if(!navigator.gpu)throw Error('WebGPU unavailable');const a=await navigator.gpu.requestAdapter();if(!a)throw Error('No GPU adapter');return a.requestDevice();})());}
class Volume{
 constructor(T,parent,pos,n,extent){this.T=T;this.n=n;this.extent=extent;this.origin=pos.clone().add(new T.Vector3(-extent/2,-2,-extent/2));this.data=new Uint8Array(n**3);this.epoch=0;this.acc=0;this.time=0;this.ready=false;this.busy=false;this.dead=false;this.failed=false;
 const tex=this.tex=new T.Data3DTexture(this.data,n,n,n);tex.format=T.RedFormat;tex.minFilter=tex.magFilter=T.LinearFilter;tex.unpackAlignment=1;tex.needsUpdate=true;
 this.mat=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.FrontSide,uniforms:{flowTime:{value:0},vol:{value:tex},eye:{value:new T.Vector3()},glow:{value:new T.Vector3()},power:{value:0},samples:{value:56},densityMin:{value:new T.Vector3(0,0,0)},densityMax:{value:new T.Vector3(1,1,1)},adaptiveSteps:{value:0},flatLighting:{value:0}}});
 this.mat.userData.sideFlip=true; /* update() flips Front<->Back inside the domain box */
 this.mesh=new T.Mesh(new T.BoxGeometry(1,1,1),this.mat);this.mesh.scale.setScalar(extent);this.mesh.position.copy(this.origin).addScalar(extent/2);this.mesh.visible=false;this.mesh.renderOrder=5;parent.add(this.mesh);this.init().catch(e=>{console.warn('LUNX WebGPU unavailable; trying CPU volume',e);this.release();this.initCPU();});}
 async init(){
  const d=this.d=await device();if(this.dead)return;
  this.pipe=await stepPipeline(d);if(this.dead)return;
  const U=GPUBufferUsage,size=this.n**3*32;this.buf=[0,1].map(()=>d.createBuffer({size,usage:U.STORAGE|U.COPY_SRC|U.COPY_DST}));
  this.params=d.createBuffer({size:64,usage:U.UNIFORM|U.COPY_DST});
  this.groups=[0,1].map(i=>d.createBindGroup({layout:this.pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.buf[i]}},{binding:1,resource:{buffer:this.buf[1-i]}},{binding:2,resource:{buffer:this.params}}]}));this.i=0;
  this.projection=await createProjection(d,this.n,this.params,this.buf);if(this.dead){this.release();return;}
  this.packer=await createDensityPacker(d,this.n,this.params,this.buf);if(this.dead){this.release();return;}
  this.read=d.createBuffer({size:this.packer.size,usage:U.COPY_DST|U.MAP_READ});
  this.readbackBytes=0;this.readbackSteps=0;this.ready=true;
  d.lost.then(()=>{if(this.dead)return;this.ready=false;this.mesh.visible=false;
   /* deep-local-89 tranche C: device loss killed the volume for
    * the session; fall back to the CPU solver (worker first)
    * exactly like a WebGPU init failure. Same density field. */
   this.release();this.initCPU();});
 }
 /* deep-local-90 fluid state carry: checkpoint (full solver
  * state, from the worker every 8 steps or snapshotted from a
  * local solver at handover) survives respawn; where state
  * genuinely cannot be restored (GPU velocity/heat never leave
  * the GPU, grid shrink, no checkpoint yet) the loss is
  * recorded on this.fluidStateLoss + a recorder event, and
  * density is seeded from the packed field instead of zero. */
 recordFluidLoss(loss){
  this.fluidStateLoss=loss;
  try{window.UniverseFlightRecorder?.event('fluid-state',loss,true);}catch(e){}
 }
 seedSolver(solver,source){
  if(this.fluidCheckpoint){
   const r=solver.restoreState(this.fluidCheckpoint);
   if(r.restored){this.recordFluidLoss({kind:source,restored:['velocity','density','temperature','pressure'],lost:[],checkpointAgeSteps:this.fluidCheckpointAgeSteps||0,sanitized:r.sanitized});return true;}
  }
  let peak=0;for(let i=0;i<this.data.length;i++)if(this.data[i]>peak)peak=this.data[i];
  if(peak>0&&solver.density.length===this.data.length){
   for(let i=0;i<this.data.length;i++)solver.density[i]=this.data[i]/255*3;
   this.recordFluidLoss({kind:source,restored:['density-packed'],lost:['velocity','temperature','pressure']});
   return true;
  }
  if(this.fluidCheckpoint||peak>0)this.recordFluidLoss({kind:source,restored:[],lost:['velocity','density','temperature','pressure'],reason:this.fluidCheckpoint?'grid-mismatch':'density-grid-mismatch'});
  return false;
 }
 initCPU(forceLocal=false){
  if(this.dead)return false;
  if(!window.UniverseFluid?.createFluidSolver){this.failed=true;return false;}
  const prevN=this.n,prevData=this.data;
  this.n=Math.min(16,this.n);if(!this.data||this.data.length!==this.n**3)this.data=new Uint8Array(this.n**3); /* deep-local-89 respawn keeps the live density field */this.tex.image={data:this.data,width:this.n,height:this.n,depth:this.n};this.tex.needsUpdate=true;
  if(prevN!==this.n&&prevData&&prevData.some(v=>v>0)&&!this.fluidCheckpoint)this.recordFluidLoss({kind:'grid-shrink',restored:[],lost:['velocity','density','temperature','pressure'],from:prevN,to:this.n});
  this.cpuOptions={nx:this.n,ny:this.n,nz:this.n,cellSize:this.extent/this.n,boundary:'open',jacobiIterations:this.pressureIterations??window.UniverseRuntime?.effects()?.pressureIterations??16,buoyancy:1.3,smokeWeight:.1,confinement:.4,densityDissipation:.12,temperatureDissipation:.22};
  if(!forceLocal&&typeof Worker==='function'){
   try{
    /* Local carry hands its exact state to the respawned worker. */
    if(this.cpu){this.fluidCheckpoint=this.cpu.snapshotState();this.fluidCheckpointAgeSteps=0;}
    const worker=this.cpuWorker=new Worker(window.UniverseBuild.versionedUrl('universe-fluid-worker.js',location.href));
    this.ready=false;this.failed=false;this.cpuJob=0;this.cpuWorkerSuccesses=0;
    const fail=()=>{if(this.dead||this.cpuWorker!==worker)return;clearTimeout(this.cpuTimer);worker.terminate();this.cpuWorker=null;this.busy=false;
     /* deep-local-89: one worker failure used to pin the solver
      * to the synchronous main-thread path for the session.
      * Local solver carries the volume meanwhile; the worker
      * respawns bounded (3 attempts, 5/10/15 s backoff), then
      * local is final — a broken worker script cannot loop.
      * deep-local-90: failures reset only after 100 successful
      * steps (below) — one success then death used to reset the
      * counter and respawn-storm for the whole session. */
     this.cpuWorkerFailures=(this.cpuWorkerFailures||0)+1;
     this.initCPU(true);
     if(this.cpuWorkerFailures<=3&&!this.dead){clearTimeout(this.cpuRespawnTimer);this.cpuRespawnTimer=setTimeout(()=>{this.cpuRespawnTimer=null;if(!this.dead&&!this.cpuWorker)this.initCPU();},5000*this.cpuWorkerFailures);}};
    this.failCPUWorker=fail;
    worker.onerror=fail;
    worker.onmessage=({data:m})=>{
     if(this.dead||this.cpuWorker!==worker)return;
     if(m.error){fail();return;}
     if(m.type==='ready'){clearTimeout(this.cpuTimer);this.ready=true;
      /* State now lives in the worker; drop the local solver
       * instead of retaining its fields unused (checkpoint is
       * the carry if this worker dies). */
      this.cpu=null;
      if(this.fluidCheckpoint)this.recordFluidLoss(m.restored?{kind:'worker-respawn',restored:['velocity','density','temperature','pressure'],lost:[],checkpointAgeSteps:this.fluidCheckpointAgeSteps||0,sanitized:m.sanitized||0}:{kind:'worker-respawn',restored:[],lost:['velocity','density','temperature','pressure'],reason:m.restoreReason||'not-restored'});
      return;}
     if(m.epoch!==this.epoch||m.id!==this.cpuJob)return;
     clearTimeout(this.cpuTimer);this.busy=false;
     if(!(m.density instanceof ArrayBuffer)||m.density.byteLength!==this.data.length){fail();return;}
     if(++this.cpuWorkerSuccesses>=100)this.cpuWorkerFailures=0;
     if(m.checkpoint){this.fluidCheckpoint=m.checkpoint;this.fluidCheckpointAgeSteps=0;}
     else this.fluidCheckpointAgeSteps=(this.fluidCheckpointAgeSteps||0)+1;
     this.data.set(new Uint8Array(m.density));this.publishDensity();
    };
    this.cpuTimer=setTimeout(fail,10000);worker.postMessage({type:'init',options:this.cpuOptions,epoch:this.epoch,checkpoint:this.fluidCheckpoint||null});return true;
   }catch(e){this.cpuWorker?.terminate();this.cpuWorker=null;clearTimeout(this.cpuTimer);}
  }
  try{this.cpu=UniverseFluid.createFluidSolver(this.cpuOptions);this.seedSolver(this.cpu,forceLocal?'worker-death-local-carry':'cpu-fallback');this.failed=false;this.ready=true;return true;}catch(e){this.failed=true;this.ready=false;console.warn('CPU volume unavailable',e);return false;}
 }
 runCPU(dt,pos,thrust,vent,amount,wind){
  const c=pos.clone().sub(this.origin),sources=[],h=this.extent/this.n;
  if(thrust>0)sources.push({center:[c.x,c.y+1,c.z],radius:Math.max(10,h*1.8),densityRate:18*thrust*amount,temperatureRate:5*thrust*amount,velocity:[wind,4,-(this.windNorth||0)],strength:4});
  if(vent>0)for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]])sources.push({center:[c.x+x*18,c.y+3,c.z+z*18],radius:Math.max(15,h*1.5),densityRate:18*vent*amount,temperatureRate:1.4*vent*amount,velocity:[wind+x*26,5,z*26-(this.windNorth||0)],strength:4});
  if(this.cpuWorker){
   this.busy=true;this.cpuTimer=setTimeout(this.failCPUWorker,10000);
   try{this.cpuWorker.postMessage({type:'step',id:++this.cpuJob,epoch:this.epoch,dt,sources,jacobiIterations:this.pressureIterations??16});}catch(e){this.failCPUWorker();}
   return;
  }
  // Last-resort synchronous path is capped to one visual step.
  this.cpu.step(Math.min(dt,.1),{sources,jacobiIterations:this.pressureIterations??16});let max=0;
  for(let i=0;i<this.data.length;i++){const q=Math.round(255*Math.min(1,Math.max(0,this.cpu.density[i]/3)));this.data[i]=q;max=Math.max(max,q);}
  this.publishDensity();
 }
 publishDensity(){const b=densityBounds(this.data,this.n);this.densitySupport=b;this.mat.uniforms.densityMin.value.set(...b.min);this.mat.uniforms.densityMax.value.set(...b.max);this.tex.needsUpdate=true;this.mesh.visible=b.peak>2;}
 release(){clearTimeout(this.cpuTimer);clearTimeout(this.cpuRespawnTimer);this.cpuRespawnTimer=null;this.cpuWorker?.terminate();this.cpuWorker=null;if(this.packer){this.packer.dispose();this.packer=null;}if(this.projection){this.projection.dispose();this.projection=null;}for(const b of [...(this.buf||[]),this.read,this.params])if(b)b.destroy();this.buf=null;this.read=null;this.params=null;this.groups=null;this.cpu=null;}
 reset(){this.epoch++;this.acc=0;this.time=0;this.data.fill(0);this.fluidCheckpoint=null;this.fluidCheckpointAgeSteps=0;this.fluidStateLoss=null;this.publishDensity();if(this.cpuWorker){clearTimeout(this.cpuTimer);this.busy=false;this.cpuWorker.postMessage({type:'reset',epoch:this.epoch});if(!this.ready)this.cpuTimer=setTimeout(this.failCPUWorker,10000);return;}if(this.cpu){this.cpu.reset();return;}if(this.ready){const e=this.d.createCommandEncoder();for(const b of this.buf)e.clearBuffer(b);this.d.queue.submit([e.finish()]);}}
 dispose(){this.dead=true;this.epoch++;this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mat.dispose();this.tex.dispose();if(this.cpuWorker||!this.busy)this.release();}
 async run(p){this.busy=true;const epoch=this.epoch,d=this.d;try{d.queue.writeBuffer(this.params,0,p);const e=d.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(this.pipe);pass.setBindGroup(0,this.groups[this.i]);pass.dispatchWorkgroups(Math.ceil(this.n/4),Math.ceil(this.n/4),Math.ceil(this.n/4));pass.end();this.i=1-this.i;this.projection.encode(e,this.i,this.pressureIterations??(this.n<=24?16:24));this.packer.encode(e,this.i);e.copyBufferToBuffer(this.packer.buffer,0,this.read,0,this.packer.size);d.queue.submit([e.finish()]);await this.read.mapAsync(GPUMapMode.READ);const x=new Uint8Array(this.read.getMappedRange(),0,this.data.length);if(!this.dead&&epoch===this.epoch){this.readbackBytes+=this.packer.size;this.readbackSteps++;this.data.set(x);this.publishDensity();}this.read.unmap();}catch(e){console.warn('LUNX fluid step failed',e);
  /* deep-local-90: a GPU step failure (mapAsync/device) used to
   * kill the volume for the session, unlike init failure and
   * device loss which fall back. Same fallback here: density
   * seeds the CPU solver from the last readback; GPU velocity/
   * heat were never read back and are recorded lost. */
  if(!this.dead){this.release();this.initCPU();}
 }finally{this.busy=false;if(this.dead)this.release();}}
 update(dt,pos,thrust,vent,amount,wind,cam){if(!this.ready)return false;this.acc=Math.min(.2,this.acc+dt);const eye=this.mat.uniforms.eye.value;getWorldPosition98(cam,eye);updateMatrixWorld98(this.mesh,true);worldToLocal98(this.mesh,eye);eye.addScalar(.5);const side=(eye.x>0&&eye.x<1&&eye.y>0&&eye.y<1&&eye.z>0&&eye.z<1)?this.T.BackSide:this.T.FrontSide;if(!window.UniverseGPU&&side!==this.mat.side){this.mat.side=side;this.mat.needsUpdate=true;}this.mat.uniforms.glow.value.copy(pos).sub(this.origin).multiplyScalar(1/this.extent);this.mat.uniforms.power.value=thrust;this.mat.uniforms.flowTime.value=this.time||0;
 const quality=window.UniverseRuntime?.effects();this.mat.uniforms.samples.value=quality?.smokeSteps||56;this.mat.uniforms.adaptiveSteps.value=quality&&quality.name!=='high'?1:0;this.mat.uniforms.flatLighting.value=quality?.name==='low'?1:0;this.pressureIterations=quality?.pressureIterations;
 if(!this.busy&&this.acc>=Math.max((this.cpu||this.cpuWorker) ? .12 : .08,quality?.fluidInterval||0)&&(this.mesh.visible||thrust>0||vent>0)){const step=this.acc;this.acc=0;this.time+=step;if(this.cpu||this.cpuWorker){try{this.runCPU(step,pos,thrust,vent,amount,wind);return true;}catch(e){this.failed=true;this.ready=false;this.mesh.visible=false;console.warn('CPU volume failed',e);return false;}}const v=pos.clone().sub(this.origin);this.run(new Float32Array([this.n,step,this.extent/this.n,this.time,wind,1,0,0,v.x,v.y,v.z,thrust*amount,vent*amount,0,0,0]));}return true;}
}
/* Approximate analytic Rayleigh/Mie sky with advected multiscale procedural clouds. */
function buildSky(T,parent,sun){
const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:sun.clone().normalize()},clock:{value:0},alt:{value:0}},vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
varying vec3 w;uniform vec3 sun;uniform float clock;uniform float alt;
float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float f=0.,a=.5;for(int i=0;i<5;i++){f+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return f;}
void main(){vec3 d=normalize(w);float y=max(0.,d.y),mu=dot(d,sun),g=.76;float ray=.75*(1.+mu*mu);float mie=(1.-g*g)/pow(max(.05,1.+g*g-2.*g*mu),1.5);
vec3 col=mix(vec3(.73,.84,.95),vec3(.12,.32,.67),pow(y,.45))*ray*.8+vec3(1.,.81,.52)*mie*.025;
vec2 p=d.xz/max(.22,d.y)*1.8+vec2(clock*.009,0.);float f=fbm(p);float cloud=smoothstep(.49,.71,f)*smoothstep(.12,.34,d.y);float shade=clamp(.65+(f-fbm(p+sun.xz*.07))*3.,.45,1.);col=mix(col,vec3(.90,.94,.99)*shade,cloud*.95*(1.-smoothstep(85.,220.,alt)));
col=mix(col,vec3(.006,.012,.025),smoothstep(100.,1500.,alt));gl_FragColor=vec4(col,1.);}`});
const obj=new T.Mesh(new T.SphereGeometry(8500,32,20),m);obj.renderOrder=-100;obj.visible=false;obj.frustumCulled=false;parent.add(obj);return obj;
}
/* Per-frame: elements cached after first lookup (re-queried only if
   detached), text written only when it changed. Previously this did
   9 getElementById + 8 unconditional textContent writes + a classList
   toggle every frame while the panel was up, and a lookup + toggle
   every frame while it was hidden. */
let cockpitEls=null,cockpitCabin=null;
function cockpit(st){
 if(!cockpitEls||!cockpitEls.hud?.isConnected){const g=id=>document.getElementById(id);cockpitEls={hud:g('lcCockpit'),clock:g('lcCockpitClock'),phase:g('lcCockpitPhase'),alt:g('lcCockpitAlt'),vel:g('lcCockpitVel'),fuelLabel:g('lcCockpitFuelLabel'),fuel:g('lcCockpitFuel'),dvRem:g('lcCockpitDvRem'),dvBudget:g('lcCockpitDvBudget')};}
 const hud=cockpitEls.hud;if(!hud)return;
 const mode=window.UniverseLaunchCam?window.UniverseLaunchCam.mode():'ground';
 const on=window.UniverseLaunchCam?window.UniverseLaunchCam.cockpitPanelOn():mode==='cockpit';
 const cabin=mode==='cabin';if(cabin!==cockpitCabin){cockpitCabin=cabin;document.body.classList.toggle('launch-cockpit-cam',cabin);}
 if(hud.hidden===on)hud.hidden=!on;
 if(!on)return;
 const t=window.UniverseLaunchTelemetry||{};
 const set=(el,v)=>{if(el&&v!=null&&el.textContent!==v)el.textContent=v;};
 /* Package C — the in-cabin screens show Δv too, from the same live
    telemetry object the HUD renders, so screen and HUD always agree. */
 set(cockpitEls.clock,t.clock);set(cockpitEls.phase,t.phase);set(cockpitEls.alt,t.alt);set(cockpitEls.vel,t.vel);
 set(cockpitEls.fuelLabel,st?.returnSnap?'SIM SHIELD':'STAGE 2 FUEL');
 set(cockpitEls.fuel,st?.returnSnap?Math.round(st.returnSnap.shieldRemaining*100)+'%':t.fuel2);
 set(cockpitEls.dvRem,t.dvRem);set(cockpitEls.dvBudget,t.dvBudget);
}
function camera(T,L,cam,st){/* Package C — the multi-camera module owns every flight view; ground returns false and the surface scene keeps its own drag-look camera. Without the module (script failed) the camera stays where the surface left it instead of crashing on a missing select. */if(window.UniverseLaunchCam){window.UniverseLaunchCam.apply(T,L,cam,st);return;}}
// Ground emissions only exist when an actual powered exhaust intersects
// the ground region. Steam comes from the same deluge energy estimate.
function groundEmission(st,thrust,altitude,landing=false){
 if(!st||st.t<0||st.done||!(thrust>.02)||!!st.sep!==landing||landing&&st.snap?.booster?.phase!=='landingburn')return {exhaust:0,steam:0};
 const h=Math.max(0,Number(altitude)||0),coupling=Math.max(0,1-h/80);
 const exhaust=thrust*coupling,water=!landing&&window.UniverseSmokeWater?.waterProfile({throttle:thrust,engines:9,altitudeM:h});
 return {exhaust,steam:water?water.steamKgS/410:0};
}
/* sep229b separated-body pose continuity (owner: stall
 * teleport, module separation unseen, all stages smooth
 * continuous, no sudden direction). Anchors (Heavy side
 * cores, centre L.s1, upper L.s2) are posed by app.js from
 * physics snapshots; a stalled snapshot stream followed by a
 * catch-up snapshot teleports the anchor, a phase change
 * snaps its pitch, and a quaternion sign flip spins it the
 * short way backwards. This filter runs in Lunx.update
 * BEFORE model.update() follow()s the visuals to the anchors:
 *  - while attached it only tracks the anchor (position +
 *    finite-difference velocity), writing nothing;
 *  - from the separation frame it poses the anchor with a
 *    critically damped spring (exact analytic step, target
 *    velocity feedforward) initialised at the last attached
 *    pose with the inherited velocity — no overshoot, no
 *    direction reversal, drift apart stays visible as the
 *    physics targets diverge;
 *  - orientation slerps with hemisphere continuity (target
 *    quaternion negated when dot<0) at the same rate, so pitch
 *    changes and sign flips cannot snap or reverse spin;
 *  - a target jump unexplained by velocity is treated as a
 *    teleport to absorb over ~1/wn sim-seconds, never as
 *    velocity; sim-time stall (dt<=0) holds the pose;
 *  - rebase (accept target instantly) only when lag exceeds
 *    2 km after the 120 sim-s separation watch, i.e. a frame
 *    change far from the event, and it is counted/reported.
 * wn=2.2 rad/s settles a step to <2% in ~2.7 sim-s with zero
 * overshoot; landed/crashed wn=8 settles in ~0.75 sim-s so
 * touchdown contact is not visibly delayed. Filter dt is
 * capped at 0.5 sim-s/frame so warp cannot re-teleport the
 * separation watch; lag is reported on L.sep229b /
 * window.__sep229b. Trunk/capsule internal posing stays in
 * lunx-model (outside this lane): see sep229b/REPORT.md. */
function createPoseFilter229b(wn){
 return {wn:wn||2.2,pos:null,vel:[0,0,0],quat:null,
  prevTarget:null,prevTargetVel:[0,0,0],activeAgeS:0,
  rebases:0,teleportsAbsorbed:0,maxTeleportM:0};}
function _slerp229b(a,b,f){
 let dot=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
 const bb=dot<0?b.map(x=>-x):b;dot=Math.abs(dot);
 if(dot>0.9995){const r=a.map((x,i)=>x+(bb[i]-x)*f);
  const n=Math.hypot(...r)||1;return r.map(x=>x/n);}
 const th=Math.acos(Math.min(1,dot)),s=Math.sin(th);
 const wa=Math.sin((1-f)*th)/s,wb=Math.sin(f*th)/s;
 return a.map((x,i)=>wa*x+wb*bb[i]);}
function stepPoseFilter229b(st,targetPos,targetQuat,dtSim,active,wn){
 if(wn)st.wn=wn;
 const raw=targetPos.slice(),tq=targetQuat.slice();
 if(!st.pos){st.pos=raw.slice();st.renderPos=raw.slice();
  st.quat=tq.slice();st.prevTarget=raw.slice();
  st.effTarget=raw.slice();
  return {pos:st.renderPos,quat:st.quat,lagM:0,teleportM:0,
   angleLagDeg:0,rebased:false,stalled:false};}
 const dtRaw=Number.isFinite(dtSim)?dtSim:0;
 /* Target velocity from finite difference, teleport-guarded.
  * A frozen target while the body was moving is a data stall,
  * not physics: dead-reckon the effective target at the last
  * velocity (max 2 sim-s) instead of springing the body to a
  * halt and reversing it back — the stall-teleport fault. */
 let targetVel=st.prevTargetVel.slice(),teleportM=0,
  stalled=false,tp=raw.slice();
 if(dtRaw>0&&st.prevTarget){
  const jump=[raw[0]-st.prevTarget[0],raw[1]-st.prevTarget[1],
   raw[2]-st.prevTarget[2]];
  const jumpM=Math.hypot(...jump);
  const speedPrev=Math.hypot(...st.prevTargetVel);
  if(active&&jumpM<0.01&&speedPrev>1&&(st.stallAgeS||0)<2){
   stalled=true;st.stallAgeS=(st.stallAgeS||0)+dtRaw;
   st.stallFrames=(st.stallFrames||0)+1;
   tp=st.effTarget.map((x,i)=>x+targetVel[i]*dtRaw);
  }else{
   st.stallAgeS=0;
   const explained=speedPrev*dtRaw+50;
   if(jumpM>explained){teleportM=jumpM-explained;
    if(active){st.teleportsAbsorbed++;
     st.maxTeleportM=Math.max(st.maxTeleportM,teleportM);}}
   else targetVel=jump.map(x=>x/dtRaw);
  }
 }
 st.prevTarget=raw.slice();st.effTarget=tp.slice();
 if(!active){ /* attached: track only, inherit at separation */
  st.pos=tp.slice();st.renderPos=tp.slice();st.quat=tq.slice();
  st.vel=targetVel.slice();st.prevTargetVel=targetVel.slice();
  st.activeAgeS=0;
  return {pos:st.renderPos,quat:st.quat,lagM:0,teleportM,
   angleLagDeg:0,rebased:false,stalled};}
 st.activeAgeS+=Math.max(0,dtRaw);
 const lag0=Math.hypot(tp[0]-st.renderPos[0],
  tp[1]-st.renderPos[1],tp[2]-st.renderPos[2]);
 if(lag0>2000&&st.activeAgeS>120){ /* frame change, far away */
  st.pos=tp.slice();st.renderPos=tp.slice();st.quat=tq.slice();
  st.vel=targetVel.slice();st.prevTargetVel=targetVel.slice();
  st.rebases++;
  return {pos:st.renderPos,quat:st.quat,lagM:0,teleportM,
   angleLagDeg:0,rebased:true,stalled};}
 const dt=Math.min(Math.max(dtRaw,0),0.5);
 if(dt>0){
  const w=st.wn;
  /* Internal state advances to the next sample instant
   * (target + targetVel*dt + spring error); the rendered
   * pose is that state pulled back by targetVel*dt, i.e.
   * this frame's target plus the same spring error — no
   * one-frame lead into the pad, no lag accumulation. */
  const e=[st.pos[0]-tp[0],st.pos[1]-tp[1],st.pos[2]-tp[2]];
  const ev=[st.vel[0]-targetVel[0],st.vel[1]-targetVel[1],
   st.vel[2]-targetVel[2]];
  const decay=Math.exp(-w*dt);
  for(let i=0;i<3;i++){
   const c=ev[i]+w*e[i];
   const eNext=(e[i]+c*dt)*decay;
   st.vel[i]=targetVel[i]+(ev[i]-w*c*dt)*decay;
   st.pos[i]=tp[i]+targetVel[i]*dt+eNext;
   st.renderPos[i]=tp[i]+eNext;}
  /* Angular rate cap 0.75 rad/s sim-time: a 90 deg pitch snap
   * eases over ~2 sim-s instead of 18 deg in the first frame;
   * continuous physics rotation (boostback flip ~0.3 rad/s)
   * stays under the cap and is tracked, not delayed. */
  const _dot=Math.min(1,Math.abs(st.quat[0]*tq[0]+
   st.quat[1]*tq[1]+st.quat[2]*tq[2]+st.quat[3]*tq[3]));
  const _ang=2*Math.acos(_dot);
  const _f=_ang>1e-9?Math.min(1-Math.exp(-w*dt),
   0.75*dt/_ang):1;
  st.quat=_slerp229b(st.quat,tq,_f);
 }
 st.prevTargetVel=targetVel.slice();
 const dot=Math.min(1,Math.abs(st.quat[0]*tq[0]+
  st.quat[1]*tq[1]+st.quat[2]*tq[2]+st.quat[3]*tq[3]));
 return {pos:st.renderPos,quat:st.quat,
  lagM:Math.hypot(tp[0]-st.renderPos[0],
   tp[1]-st.renderPos[1],tp[2]-st.renderPos[2]),teleportM,
  angleLagDeg:2*Math.acos(dot)*180/Math.PI,rebased:false,
  stalled};}
function applySeparationContinuity229b(L,st){
 if(!L||!st||!(st.t>=0)){if(L)L._sep229b=null;return null;}
 /*root286 abort float/disappear: during standalone return the
  * capsule is posed by the return solver and st.t follows it
  * (root284), but this filter read the Falcon ghost snap.t —
  * frozen once the booster mission resolved — so dtSim=0 held
  * the s2 anchor at a stale pose while solver/HUD descended to
  * contact (capsule floated, then left the chosen frame).
  * Return pose filter runs on the return mission clock. */
 const simT=st.returnSnap&&Number.isFinite(st.t)?st.t:(Number.isFinite(st.snap?.t)?st.snap.t:st.t);
 const store=L._sep229b??={filters:{},lastSimT:null};
 const dtSim=store.lastSimT===null?0:simT-store.lastSimT;
 store.lastSimT=simT;
 const boosterPhase=st.snap?.booster?.phase;
 const landedWn=(boosterPhase==='landed'||
  boosterPhase==='crashed')?8:2.2;
 const bodies=[
  {id:'side-left',obj:L.heavyAnchors?.['side-left'],
   active:!!st.sideSep,wn:2.2},
  {id:'side-right',obj:L.heavyAnchors?.['side-right'],
   active:!!st.sideSep,wn:2.2},
  {id:'centre',obj:L.s1,active:!!st.sep,wn:landedWn},
  {id:'upper',obj:L.s2,active:!!st.sep,wn:st.returnSnap?.surfaceContact?8:2.2}]; /*root286 contact pose settles like landed booster, not 2.7 sim-s float*/
 const report={simT,dtSim,bodies:{}};
 for(const b of bodies){
  if(!b.obj?.position||!b.obj?.quaternion)continue;
  const f=store.filters[b.id]??=createPoseFilter229b(b.wn);
  const out=stepPoseFilter229b(f,
   [b.obj.position.x,b.obj.position.y,b.obj.position.z],
   [b.obj.quaternion.x,b.obj.quaternion.y,
    b.obj.quaternion.z,b.obj.quaternion.w],
   dtSim,b.active,b.wn);
  if(b.active){
   b.obj.position.set(out.pos[0],out.pos[1],out.pos[2]);
   b.obj.quaternion.set(out.quat[0],out.quat[1],
    out.quat[2],out.quat[3]);
   b.obj.updateMatrix?.();
  }
  report.bodies[b.id]={active:b.active,
   lagM:+out.lagM.toFixed(3),teleportM:+out.teleportM.toFixed(3),
   angleLagDeg:+out.angleLagDeg.toFixed(3),
   rebased:out.rebased,rebases:f.rebases,
   teleportsAbsorbed:f.teleportsAbsorbed,stallFrames:f.stallFrames||0,
   maxTeleportM:+f.maxTeleportM.toFixed(3),
   activeAgeS:+f.activeAgeS.toFixed(2)};
 }
 L.sep229b=report;
 try{if(typeof window!=='undefined')window.__sep229b=report;}
 catch(e){}
 return report;}
function update(T,L,parent,dt,st,thrust,thrust2,cam){
 const ui=L.effectControls??={grid:document.getElementById('lcGrid'),extent:document.getElementById('lcDomain'),amount:document.getElementById('lcVapor'),wind:document.getElementById('lcWind'),status:document.getElementById('lcGpu')};
 const mobileCap=!!window.UniverseRuntime?.constrained; /* batch159 */let extent=mobileCap?Math.min(Number(ui.extent.value),180):Number(ui.extent.value);const amount=mobileCap?Math.min(Number(ui.amount.value),1):Number(ui.amount.value),wind=st?.snap?.weather?.eastMps??Number(ui.wind.value);
 let n=effectiveGrid(Number(ui.grid.value),window.UniverseRuntime?.effects()?.gridCap,L.fx?.grid,!st||st.t<0),key=n+':'+extent;
 const fxPhase=st?.snap?.booster?.phase||(st?.sep?'separated':st&&st.t>=0?'ascent':'pad');
 if(L.fx&&key!==L.fx.key){
  const decision=fluidGridDecision({requestedKey:key,currentKey:L.fx.key,airborne:!!(st&&st.t>=0),phase:fxPhase,lastPhase:L.fxPhaseSeen,done:!!st?.done});
  if(!decision.apply){
   if(L.fxPendingKey!==key){L.fxPendingKey=key;try{window.UniverseFlightRecorder?.event('fluid-grid-deferred',{from:L.fx.key,to:key,phase:fxPhase},true);}catch(e){}}
   n=L.fx.grid;extent=Number(L.fx.key.split(':')[1])||extent;key=L.fx.key;
  }else if(L.fxPendingKey){L.fxPendingKey=null;try{window.UniverseFlightRecorder?.event('fluid-grid-applied',{key,reason:decision.reason,phase:fxPhase},true);}catch(e){}}
 }
 L.fxPhaseSeen=fxPhase;
applySeparationContinuity229b(L,st); /* sep229b before follow() */ if(L.model)L.model.update(st);/* Package C: follow() must refresh the V60 capsule transforms BEFORE the camera reads them — the cabin/window cameras anchor on the capsule's world boxes, and at 60x sim speed the vehicle moves ~35 scene-metres per frame, so reading before follow() puts the camera in empty sky where the capsule was. */camera(T,L,cam,st);if(L.model){L.model.updateLighting?.(cam);L.model.applyRenderBudget?.(cam,st);}cockpit(st);if(L.lunxSky){L.lunxSky.visible=true;L.lunxSky.position.copy(cam.position);L.lunxSky.material.uniforms.clock.value+=dt;L.lunxSky.material.uniforms.alt.value=cam.position.y;L.legacyClouds.forEach(o=>o.visible=false);}
 /* Exhaust lights are never visibility-toggled: three bakes the
    point-light count into every lit program's cache key, so a toggle
    recompiles the whole surface scene. Both-on first happens at MVac
    ignition overlapping boostback, seconds after separation — the
    compile storm behind the separation tab kill (2026-12-12).
    Intensity alone carries thrust; 0 lights nothing. */
 getWorldPosition98(L.s1,L.exhaust.position);L.exhaust.position.add((L._exTmp??=new T.Vector3()).set(0,-2,0).applyQuaternion(getWorldQuaternion98(L.s1,L._exQ??=new T.Quaternion()))); /* batch117 light below bells along vehicle axis, tilted entry too */
 // Irradiance on the pad and hull follows the same firing nozzles.
 if(L.boosterGlow)L.boosterGlow.visible=false;
 const lightFrom=plume=>{
  const profile=plume?.userData.lastProfile;
  if(!plume?.visible||!profile?.visible)return 0;
  const air=Math.exp(-Math.max(0,profile.altitudeM||0)/10500);
  return profile.lightFactor*(.06+.94*air)*Math.min(1,plume.userData.spool??1);
 };
 const flutter=.95+.045*Math.sin((st?.t||0)*47.3)+.025*Math.sin((st?.t||0)*113.7);
 const sides=st?.sideSep?0:lightFrom(L.heavyFlames?.['side-left'])+lightFrom(L.heavyFlames?.['side-right']);
 L.exhaust.intensity=300*(lightFrom(L.flame)+sides)*flutter;
 getWorldPosition98(L.s2,L.exhaust2.position);
 L.exhaust2.position.add((L._exTmp??=new T.Vector3()).set(0,-2,0).applyQuaternion(getWorldQuaternion98(L.s2,L._exQ??=new T.Quaternion())));
 L.exhaust2.intensity=150*lightFrom(L.flame2)*flutter;
 if(!st||st.t<0){
  /* Countdown pre-warm (owner liftoff kill, 2026-12-13): allocate the
     pad fluid domain, spawn its worker and compile its volume shader
     during terminal count, not in the first ignition frame. The mesh
     stays invisible until real density exists; no smoke is faked. */
  if(!st||st.t>=-15){
   /* Pad-idle allocation (phone budget): previously allocation only
      inside terminal count (startLaunch sets t=-10), so worker spawn
      + shader compile landed at liftoff. Allocate while pad idle. */
   if(!L.fx||L.fx.key!==key){if(L.fx){L.fx.pad?.dispose();L.fx.land?.dispose();}L.fx={key,grid:n,pad:null,land:null,idle:{pad:0,land:0},allocations:0,releases:0};}
   if(amount>0&&!L.fx.pad){L.fx.pad=new Volume(T,parent,L.padPos,n,extent);L.fx.allocations++;L.fxPrewarmed=true;L.fxPadMesh=L.fx.pad.mesh;}
  }else if(L.fx){for(const id of ['pad','land'])if(L.fx[id]){L.fx[id].dispose();L.fx[id]=null;L.fx.releases++;}/* Pre-launch is the one moment the grid may grow back (see effectiveGrid): latch the new key now, domains are already disposed. */if(L.fx.key!==key)L.fx={key,grid:n,pad:null,land:null,idle:{pad:0,land:0},allocations:0,releases:0};}
  L.smoke.forEach(s=>{s.visible=false;s.material.opacity=0;});if(ui.status.textContent!=='Fluid idle — no combustion')ui.status.textContent='Fluid idle — no combustion';return true;}
 if(!L.fx||L.fx.key!==key){if(L.fx){L.fx.pad?.dispose();L.fx.land?.dispose();}L.fx={key,grid:n,pad:null,land:null,idle:{pad:0,land:0},allocations:0,releases:0};}
 const f=L.fx,pad=groundEmission(st,thrust,st?.snap?.altitude??0),land=groundEmission(st,thrust,st?.snap?.booster?.altitude??0,true);
 if(amount>0&&!f.land&&landingPrewarmDecision(st)){
  f.land=new Volume(T,parent,L.lzPos,n,Math.min(extent,120));
  f.allocations++;L.fxLandPrewarmed=true;L.fxLandMesh=f.land.mesh;
  try{window.UniverseFlightRecorder?.event('fluid-prewarm',{domain:'land',phase:fxPhase,grid:n},true);}catch(e){}
 }
 function pageDomain(id,pos,thrust,vent){
  const active=amount>0&&(thrust>0||vent>0),world=localToWorld98(parent,pos.clone()),distance=getWorldPosition98(cam,new T.Vector3()).distanceTo(world);
  f.idle[id]=active?0:f.idle[id]+Math.max(0,dt);
  let action=window.UniverseRuntime?.volumeResidency({active,visible:!!f[id]?.mesh.visible,distance,extent,idle:f.idle[id]})||'retain';
  /* A prewarmed landing domain is retained through descent
   * until touchdown/done — releasing it for idleness would
   * recreate it in the landing-burn frame it was prewarmed
   * to protect. */
  if(id==='land'&&L.fxLandPrewarmed&&!st.done&&st.snap?.booster?.phase!=='landed')action='retain';
  if(action==='release'&&f[id]){f[id].dispose();f[id]=null;f.releases++;}
  if(active&&!f[id]){f[id]=new Volume(T,parent,pos,n,id==='pad'?extent:Math.min(extent,120));f.allocations++;}
  // Analytical smoke stays available if a retired domain is revisited.
  if(f[id])f[id].windNorth=st?.snap?.weather?.northMps||0;
  return f[id]?f[id].update(dt,pos,thrust,vent,amount,wind,cam):!active;
 }
 const r1=pageDomain('pad',L.padPos,pad.exhaust,pad.steam),r2=pageDomain('land',L.lzPos,land.exhaust,0),domains=[f.pad,f.land].filter(Boolean);
 // Only one representation of the same smoke may cover the pad.
 // Keep the billboards for initial fill, retired domains and failed solvers.
 const focal=(cam.userData.renderViewportHeight||innerHeight)/(2*Math.tan(cam.fov*Math.PI/360));
 const eye=L.effectEye??=new T.Vector3();
 worldToLocal98(parent,getWorldPosition98(cam,eye));
 for(const id of ['pad','land']){
  const cloud=id==='pad'?L.smokeCloud:L.smokeCloudLZ;
  const domain=f[id],distance=eye.distanceTo(id==='pad'?L.padPos:L.lzPos);
  if(cloud?.visible&&((domain?.mesh.visible&&(domain.densitySupport?.peak||0)>48)||cloud.userData.state.radius*2*focal<distance*2))cloud.visible=false; /* root266: fluid mesh visible at peak>2/255 is near-empty; billboards carry smoke until volume density is actually visible */
  if(id==='pad'&&L.deluge?.visible&&80*focal<distance*2)L.deluge.visible=false;
 }
 const status=!domains.length?'Fluid domains paged out':domains.some(v=>v.failed)?'WebGL sprite fallback':r1&&r2?(domains.some(v=>v.cpuWorker)?'Worker CPU projected volume':domains.some(v=>v.cpu)?'CPU projected volume':'WebGPU projected fluid')+' · '+domains.map(v=>v.n+'³').join(' + '):'Initializing fluid';
 if(ui.status.textContent!==status)ui.status.textContent=status;
 if(r1&&r2)L.smoke.forEach(s=>{s.visible=false;s.material.opacity=0;});return r1&&r2;}
function reset(L){L._sep229b=null;L.sep229b=null; /* sep229b re-arm *//* Owner 2026-12-15: chosen camera (walkthrough Follow / eye cycle) must persist through countdown and liftoff. resetSurfaceFalcon() calls this at ignition, so it must NOT reset the launch camera to ground; explicit exitLaunch() owns that reset. */if(L.lunxSky)L.lunxSky.visible=false;if(L.legacyClouds)L.legacyClouds.forEach(o=>o.visible=true);const hud=document.getElementById('lcCockpit');if(hud)hud.hidden=true;if(L.fx){L.fx.pad?.reset();L.fx.land?.reset();}for(const light of [L.exhaust,L.exhaust2])if(light){light.intensity=0;light.visible=true;/* never visibility-toggle: point-light count is baked into program keys (see update) */}if(L.model)L.model.reset();}
window.Lunx={update,reset,createPoseFilter229b,stepPoseFilter229b,applySeparationContinuity229b,buildSky,projectionWGSL,createProjection,createDensityPacker,groundEmission,densityBounds,effectiveGrid,fluidGridDecision,landingPrewarmDecision,walkStats98};
})();