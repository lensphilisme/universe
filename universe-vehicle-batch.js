/* Exact draw batching: original live objects remain authoritative.
 * Only the opaque, identical-geometry/material draw path is substituted,
 * and only during a surface render. Never changes source geometry or poses.
 */
(function(root){'use strict';
function key(o){
 return [o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join('|');
}
// A GLB may export the same vertex/index data into separate BufferGeometry
// objects. Use a cheap sampled bucket, then prove byte equality before sharing.
// Interleaved/custom layouts retain the identity-only path.
function streams(g){
 const entries=Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b));
 if(g.index)entries.push(['@index',g.index]);
 if(entries.some(([,a])=>!a.array||!ArrayBuffer.isView(a.array)||a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||a.isGLBufferAttribute||a.isFloat16BufferAttribute))return null;
 return entries;
}
function signature(g){
 const a=streams(g);if(!a)return 'identity:'+g.uuid;
 return a.map(([name,v])=>{const data=v.array,n=data.length;return [name,v.itemSize,v.normalized,v.gpuType,data.constructor.name,n,data[0],data[Math.floor(n/3)],data[Math.floor(n*2/3)],data[n-1]].join(':');}).join('|');
}
function exactGeometry(a,b){
 if(a===b)return true;
 const x=streams(a),y=streams(b);if(!x||!y||x.length!==y.length)return false;
 for(let i=0;i<x.length;i++){
  const [k,p]=x[i],[l,q]=y[i];
  if(k!==l||p.itemSize!==q.itemSize||p.normalized!==q.normalized||p.gpuType!==q.gpuType||p.array.constructor!==q.array.constructor||p.array.byteLength!==q.array.byteLength)return false;
  const u=new Uint8Array(p.array.buffer,p.array.byteOffset,p.array.byteLength),v=new Uint8Array(q.array.buffer,q.array.byteOffset,q.array.byteLength);
  for(let j=0;j<u.length;j++)if(u[j]!==v[j])return false;
 }
 return true;
}
function candidate(o){
 if(!root.LunxModel?.batchEligible(o)||o.isInstancedMesh||o.material.wireframe||o.material.vertexColors&&o.geometry.attributes.color?.itemSize===4)return false;
 // Any special visual ownership stays on the original draw path.
 let p=o;while(p){if(/exhaust|flame|plume|smoke|water|deluge|cutaway|section|cabin|seat|console|window|hatch/i.test(p.name||''))return false;p=p.parent;}
 return true;
}
function create(T,scene,model){
 const groups=[],hidden=[],matrix=new T.Matrix4(),inverse=new T.Matrix4();
 let stats={groups:0,eligible:0,active:0,instances:0,savedDraws:0,candidates:0,exactDuplicateGeometries:0,assemblyRoots:0},prepared=false;
 const ids=new WeakMap();let serial=0;
 function token(a){if(!ids.has(a))ids.set(a,++serial);return ids.get(a);}
 function revision(g){const a=streams(g);return a?a.map(([k,v])=>[k,token(v),token(v.array),v.version,v.itemSize,v.normalized,v.gpuType].join(':')).join('|'):null;}
 function visible(o){for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;}
 function scan(){
  const map=new Map();
  for(const name of ['V26_Booster_visual_ROOT','V26_Upper_stack_visual_ROOT']){
   const part=model.getObjectByName(name);
   if(part)stats.assemblyRoots++;
   part?.traverse(o=>{
    if(!candidate(o))return;stats.candidates++;
    const k=[signature(o.geometry),o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join('|');
    if(!map.has(k))map.set(k,[]);
    const sets=map.get(k);let group=sets.find(s=>exactGeometry(s[0].geometry,o.geometry));
    if(!group){group=[];sets.push(group);}
    else if(group[0].geometry!==o.geometry)stats.exactDuplicateGeometries++;
    group.push(o);
   });
  }
  let capacity=0;
  for(const items of [...map.values()].flat().sort((a,b)=>b.length-a.length)){
   if(items.length<3||capacity+items.length>10000)continue;
   const o=items[0];
   const mesh=new T.InstancedMesh(o.geometry,o.material,items.length);
   mesh.name='Live identical vehicle draw batch';mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;mesh.renderOrder=o.renderOrder;mesh.layers.mask=o.layers.mask;
   // Off-screen shadow casters must be preserved; the active set is
   // intentionally not frustum-filtered when shadows are enabled.
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.matrix.identity();
   mesh.instanceMatrix.setUsage?.(T.DynamicDrawUsage);
   groups.push({items,mesh,sourceRevision:revision(o.geometry),pairs:new Map()});capacity+=items.length;
  }
  stats.groups=groups.length;stats.eligible=capacity;
 }
 function restore(){
  for(const o of hidden)o.visible=true;hidden.length=0;
  for(const {mesh} of groups)if(mesh.parent)mesh.removeFromParent();
  prepared=false;
 }
 function prepare(camera,shadows){
  restore();stats.active=stats.instances=stats.savedDraws=0;stats.rejected={hidden:0,layer:0,material:0,unavailable:0,changed:0,ineligible:0,flags:0,frustum:0,transform:0,shear:0,smallGroup:0};
  if(!camera)return;
  prepared=true;
  try{
   // The application already updates live vehicle poses. Propagate
   // matrices once before gathering the current instance transforms.
   model.updateWorldMatrix(true,true);scene.updateWorldMatrix(true,false);
   camera.updateMatrixWorld();
   inverse.copy(scene.matrixWorld).invert();
   const frustum=!shadows?new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem):null;
   for(const group of groups){
    const {items,mesh,pairs}=group;
    const sourceRevision=revision(mesh.geometry);
    if(group.sourceRevision!==sourceRevision){group.sourceRevision=sourceRevision;pairs.clear();}
    const reject=stats.rejected;
    let count=0;const used=[];
    for(const o of items){
     if(!visible(o)){reject.hidden++;continue;}
     if(!o.layers.test(camera.layers)){reject.layer++;continue;}
     if(o.material!==mesh.material){reject.material++;continue;}
     if(!o.geometry.attributes.position?.array||o.geometry.index&&!o.geometry.index.array||!mesh.geometry.attributes.position?.array||mesh.geometry.index&&!mesh.geometry.index.array){reject.unavailable++;continue;}
     if(!candidate(o)){reject.ineligible++;continue;}
     if(o.geometry!==mesh.geometry){
      const current=revision(o.geometry);
      if(!sourceRevision||!current){reject.changed++;continue;}
      // Recheck actual bytes once per changed buffer revision. Restored
      // cache arrays have new identities even when their content is exact.
      let proof=pairs.get(o);
      if(!proof||proof.revision!==current){proof={revision:current,equal:exactGeometry(mesh.geometry,o.geometry)};pairs.set(o,proof);}
      if(!proof.equal){reject.changed++;continue;}
     }
     if(o.castShadow!==mesh.castShadow||o.receiveShadow!==mesh.receiveShadow||o.renderOrder!==mesh.renderOrder||o.layers.mask!==mesh.layers.mask){reject.flags++;continue;}
     if(frustum&&o.frustumCulled&&!frustum.intersectsObject(o)){reject.frustum++;continue;}
     matrix.copy(inverse).multiply(o.matrixWorld);
     if(!(matrix.determinant()>0)||!matrix.elements.every(Number.isFinite)){reject.transform++;continue;}
     // Three's instanced normal transform assumes orthogonal basis vectors.
     // Nested nonuniform scales and rotations can introduce shear, which
     // requires the original mesh's inverse-transpose normal matrix.
     const e=matrix.elements,x=Math.hypot(e[0],e[1],e[2]),y=Math.hypot(e[4],e[5],e[6]),z=Math.hypot(e[8],e[9],e[10]);
     if(!(x>0&&y>0&&z>0)||Math.abs(e[0]*e[4]+e[1]*e[5]+e[2]*e[6])>1e-6*x*y||Math.abs(e[0]*e[8]+e[1]*e[9]+e[2]*e[10])>1e-6*x*z||Math.abs(e[4]*e[8]+e[5]*e[9]+e[6]*e[10])>1e-6*y*z){reject.shear++;continue;}
     mesh.setMatrixAt(count++,matrix);used.push(o);
    }
    if(count<3){reject.smallGroup+=count;continue;}
    mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
    scene.add(mesh);mesh.updateWorldMatrix(true,false);
    for(const o of used){o.visible=false;hidden.push(o);}
    stats.active++;stats.instances+=count;stats.savedDraws+=count-1;
   }
  }catch(e){restore();stats.error=String(e.message||e);stats.active=stats.instances=stats.savedDraws=0;}
 }
 scan();
 return {prepare,restore,dispose(){restore();for(const {mesh} of groups)mesh.dispose?.();groups.length=0;},report:()=>({...stats,prepared})};
}
root.UniverseVehicleBatch={create,key,exactGeometry};
if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseVehicleBatch;
})(typeof window==='undefined'?globalThis:window);
