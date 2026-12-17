/* Runtime scenery index LOD. Original buffers, materials and nodes retained.
 * Meshoptimizer error is an estimate, not a rigorous maximum silhouette error.
 * Do not apply to flight hardware, moving objects, transparent materials or QA.
 */
(function(root){'use strict';
function useReduced(errorPx,spanPx,distance,quality,wasReduced=false,mobile=false){
 /* Mobile span relaxation (owner pad benchmark 2026-12-14): the
  * imported-pad rigid batches are 240k pad triangles whose bounding
  * spans exceed 120 px, so they never reduced despite a bounded
  * silhouette error. The error term is the real guard (<=0.4 px to
  * engage); on mobile the span cap rises so large-but-far batches
  * reduce too. Desktop thresholds unchanged. */
 const spanCap=mobile?(wasReduced?384:320):(wasReduced?160:120);
 if(quality==='high'||!Number.isFinite(errorPx+spanPx+distance)||distance<(mobile?50:70)||spanPx>spanCap)return false;
 return errorPx<=(wasReduced?.65:.4)&&spanPx<=spanCap;
}
function eligible(o){
 /* Rigid-batched originals are hidden permanently; recording them only
  * bloats the scan (their geometry is drawn by the batch). A merged
  * batch tagged with a site kind (fence/tree) keeps the exclusion its
  * source dressing always had — its generic batch name must not smuggle
  * fence/plant geometry into index simplification. Untagged merged
  * batches stay eligible, as before. InstancedMesh is already excluded
  * below, so instanced batches never reach the worker. */
 if(o.userData?.rigidBatched||(o.userData?.rigidBatch&&o.userData?.siteKind))return false;
 const g=o.geometry,p=g?.attributes?.position,ix=g?.index;
 if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences||o.children.length||g?.userData?.v60StreamSource||!ix||ix.count<1500||ix.count>600000||!p||p.count>150000||p.itemSize!==3||p.isInterleavedBufferAttribute||!(p.array instanceof Float32Array)||!o.material||Array.isArray(o.material)||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.isShaderMaterial||o.customDepthMaterial||o.customDistanceMaterial||g.groups?.length||g.drawRange?.start||g.drawRange?.count<ix.count)return false;
 return Object.entries(g.attributes).every(([k,a])=>['position','normal','uv','uv1','uv2','uv3','color','tangent'].includes(k)&&!a.isInterleavedBufferAttribute&&!a.normalized&&a.array instanceof Float32Array&&a.count===p.count);
}
function create(T,L){
 const records=[],byGeometry=new Map(),views=new Map();
 let worker=null,pending=null,disabled=false,last=0,lastUpdateAt=-Infinity,lastQuality=null,serial=0,bytes=0,generated=0,failed=0,skipped=0,active=0,savedTriangles=0,rootKey=null;
 const mobileScenery=!!(root.UniverseRuntime?.constrained||root.UniverseRuntime?.mobile /* batch172 */);
 const maxBytes=(mobileScenery?4:12)*1024*1024;
 /* Approach transient cap: the worker payload copies position+index+
    attributes before transfer; on mobile that copy is capped at the
    same 4 MiB as the retained index budget, not 12 MiB, so a drag
    toward scenery cannot stack a large transient on pad residency. */
 const maxPayloadBytes=(mobileScenery?4:12)*1024*1024;
 const excluded=/booster|upper_stack|dragon|secondstage|hatch|arm|elevator|hinge|water|exhaust|flame|crew|cutaway|section|road|apron|fence|vehicle|car|truck|tree|grass|scrub/i;
 function restore(){for(const r of records)if(r.o.geometry===r.view)r.o.geometry=r.g;active=savedTriangles=0;}
 function clear(){restore();worker?.terminate();worker=null;pending=null;for(const v of views.values())v.dispose();views.clear();records.length=0;byGeometry.clear();bytes=0;rootKey=null;disabled=false;}
 function scan(){
  const key=(L.importedPad?.uuid||'')+'|'+(L.lunxRoot?.uuid||'');
  if(rootKey===key)return;clear();rootKey=key;
  function walk(o,base){
   if(o!==base&&excluded.test(o.name||''))return;
   if(eligible(o)){
    const g=o.geometry;let v=byGeometry.get(g);
    if(!v){v={g,state:'new',index:null,error:0};byGeometry.set(g,v);}
    const r={o,g,v,view:null};records.push(r);
   }
   for(const c of o.children)walk(c,base);
  }
  // Only the static imported pad is eligible. A V60 generated rigid
  // batch is also safe, but original source-addressable geometry is not.
  if(L.importedPad)walk(L.importedPad,L.importedPad);
  if(L.lunxRoot)L.lunxRoot.traverse(o=>{if(o.name==='V60 spatial rigid batch'&&eligible(o)){let p=o.parent,safe=true;while(p&&p!==L.lunxRoot){if(excluded.test(p.name||'')){safe=false;break;}p=p.parent;}if(safe){const g=o.geometry;let v=byGeometry.get(g);if(!v){v={g,state:'new',index:null,error:0};byGeometry.set(g,v);}records.push({o,g,v,view:null});}}});
 }
 const center=new T.Vector3();
 function projected(r,cam,focal){
  const b=r.g.boundingSphere;if(!b||!Number.isFinite(b.radius)||b.radius<=0)return null;
  const e=r.o.matrixWorld.elements,scale=Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
  center.copy(b.center).applyMatrix4(r.o.matrixWorld);
  const d=Math.max(1,center.distanceTo(cam.position)-b.radius*scale);
  return {distance:d,span:b.radius*scale*2*focal/d,error:r.v.error*scale*focal/d};
 }
 function enqueue(v){
  try{
   if(!worker){
    worker=new Worker(new URL('universe-scenery-lod-worker.mjs',location.href),{type:'module'});
    worker.onerror=()=>{failed++;disabled=true;worker?.terminate();worker=null;pending=null;};
    worker.onmessage=({data:m})=>{
     if(!pending||m.id!==pending.id)return;
     const v=pending.v;pending=null;
     if(typeof m.error==='string'||!(m.indices instanceof Uint16Array||m.indices instanceof Uint32Array)||!Number.isFinite(m.error)||m.error<0){v.state='skip';skipped++;return;}
     if(bytes+m.indices.byteLength>maxBytes){v.state='skip';skipped++;return;}
     v.index=new T.BufferAttribute(m.indices,1);v.error=m.error;v.state='ready';bytes+=m.indices.byteLength;generated++;
    };
   }
   const g=v.g,p=g.attributes.position;
   const specs=Object.entries(g.attributes).filter(([k])=>k!=='position'),weights=specs.flatMap(([k,a])=>Array(a.itemSize).fill(k.startsWith('uv')?1:k==='normal'?.5:.25)),stride=weights.length;
   /* anticipate-4 audit: payload cap BEFORE copying position/index. */
   if(stride>32||(p.array.byteLength+g.index.count*4+p.count*stride*4)>maxPayloadBytes){v.state='skip';return;}
   const position=p.array.slice(),index=g.index.array instanceof Uint16Array?g.index.array.slice():new Uint32Array(g.index.array);
   const attributes=new Float32Array(p.count*stride);
   for(let i=0;i<p.count;i++){let offset=i*stride;for(const [,a] of specs){attributes.set(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize),offset);offset+=a.itemSize;}}
   v.state='pending';pending={id:++serial,v,at:performance.now()};
   worker.postMessage({id:serial,position,index,attributes,stride,weights},[position.buffer,index.buffer,attributes.buffer]);
  }catch(e){v.state='skip';pending=null;failed++;disabled=true;worker?.terminate();worker=null;}
 }
 function update(cam,h,quality,now=performance.now()){
  /* Batch32: 10Hz scenery re-decision constrained. */
  if(mobileScenery&&quality===lastQuality&&now-lastUpdateAt<100)return;
  lastUpdateAt=now;lastQuality=quality;
  scan();if(!cam)return;
  if(pending&&now-pending.at>10000){pending.v.state='skip';pending=null;worker?.terminate();worker=null;failed++;disabled=true;}
  if(quality==='high'){restore();return;}
  const focal=h/(2*Math.tan((cam.fov||60)*Math.PI/360));let next=null,best=0;active=savedTriangles=0;
  for(const r of records){
   if(r.o.geometry!==r.g&&r.o.geometry!==r.view)continue;
   let visible=true,p=r.o;while(p){if(!p.visible){visible=false;break;}p=p.parent;}
   const q=visible?projected(r,cam,focal):null;
   const low=q&&r.v.state==='ready'&&useReduced(q.error,q.span,q.distance,quality,r.o.geometry===r.view,mobileScenery);
   if(low){
    if(!r.view){
     let view=views.get(r.g);
     if(!view){view=new T.BufferGeometry();for(const [k,a] of Object.entries(r.g.attributes))view.setAttribute(k,a);view.setIndex(r.v.index);view.boundingSphere=r.g.boundingSphere;view.boundingBox=r.g.boundingBox;views.set(r.g,view);}
     r.view=view;
    }
    r.o.geometry=r.view;active++;savedTriangles+=(r.g.index.count-r.v.index.count)/3;
   }else if(r.view&&r.o.geometry===r.view)r.o.geometry=r.g;
   if(q&&r.v.state==='new'&&q.distance>=(mobileScenery?50:70)&&q.span<=(mobileScenery?320:120)&&r.g.index.count>best){next=r.v;best=r.g.index.count;}
  }
  if(next&&!pending&&!disabled&&typeof Worker==='function'&&bytes<maxBytes&&now-last>=400){last=now;enqueue(next);}
 }
 return {update,restore,dispose:clear,report:()=>({eligible:records.length,generated,failed,skipped,active,savedTriangles,bytes,maxBytes,pending:!!pending,disabled})};
}

/* Experimental vehicle index LOD. Only the render pass sees the derived
 * geometry; the source remains authoritative for paging, physics and poses.
 * Original vertex buffers are shared, never transformed or quantized. */
function vehicleEligible(o){
 const g=o.geometry,p=g?.attributes?.position,ix=g?.index;
 if(o.userData?.rigidBatched||!root.LunxModel?.batchEligible(o)||!ix?.array||!p?.array||ix.count<3000||ix.count>600000||p.count>150000||p.itemSize!==3||o.material.wireframe||o.material.displacementMap)return false;
 let n=o;while(n){if(/exhaust|flame|plume|smoke|water|deluge|cutaway|section|cabin|seat|console|window|hatch|parachute|helper|collision/i.test(n.name||''))return false;n=n.parent;}
 return Object.entries(g.attributes).every(([k,v])=>['position','normal','uv','uv1','uv2','uv3','color','tangent'].includes(k)&&!v.isInterleavedBufferAttribute&&!v.isInstancedBufferAttribute&&!v.isFloat16BufferAttribute&&!v.normalized&&v.array?.constructor?.name==='Float32Array'&&v.count===p.count);
}
function vehicleReduced(errorPx,spanPx,distance,quality,wasReduced=false){
 return (quality==='auto'||quality==='performance')&&Number.isFinite(errorPx+spanPx+distance)&&distance>=40&&errorPx>=0&&spanPx>0&&errorPx<=(wasReduced?.60:.45)&&spanPx<=(wasReduced?150:120); // corrective perf: simplification error stays subpixel (<0.5px show), wider span band cuts vertex load invisibly
}
function createVehicle(T,model,mobile=false,extraRoots=null){
 const records=[],entries=new Map(),swapped=[],center=new T.Vector3();
 const maxBytes=(mobile?4:12)*1024*1024;
 let worker=null,pending=null,serial=0,last=0,bytes=0,generated=0,failed=0,active=0,savedTriangles=0,queuedCandidates=0,disposed=false,unavailable=false;
 function snapshot(g){return [g.index,...Object.values(g.attributes)].map(a=>({a,array:a?.array,version:a?.version}));}
 function valid(e){const a=snapshot(e.g);return a.length===e.revision.length&&a.every((v,i)=>v.a===e.revision[i].a&&v.array===e.revision[i].array&&v.version===e.revision[i].version);}
 function restore(){for(const r of swapped)if(r.o.geometry===r.e.view)r.o.geometry=r.e.g;swapped.length=0;}
 function drop(e){
  for(let i=swapped.length-1;i>=0;i--){const r=swapped[i];if(r.e===e){if(r.o.geometry===e.view)r.o.geometry=e.g;swapped.splice(i,1);}}
  if(pending?.e===e){worker?.terminate();worker=null;pending=null;}
  e.g.removeEventListener('dispose',e.onDispose);
  if(e.view)e.view.dispose();
  bytes-=e.bytes;entries.delete(e.g);e.view=null;e.revision=[];e.state='retired';
 }
 function entry(g){
  let e=entries.get(g);if(e&&!valid(e)){drop(e);e=null;}
  if(!e){e={g,revision:snapshot(g),state:'new',view:null,error:0,bytes:0};e.onDispose=()=>drop(e);g.addEventListener('dispose',e.onDispose);entries.set(g,e);}
  return e;
 }
 const booster=model.getObjectByName('V26_Booster_visual_ROOT');
 const recorded=new Set();let extraKey='',lastExtras=[];
 function scanRecords(){
  /* Heavy side cores are clones sharing the centre booster's
   * geometry objects: the same reduced index serves all three
   * cores, so their meshes join the record set when they appear
   * (batching, which covered them before, is off when LOD is on).
   * Rescan only when the extra-root set actually changes. */
  let extras=[];
  try{extras=(typeof extraRoots==='function'?extraRoots():extraRoots)||[];}catch(e){extras=[];}
  /* batch71: identity-check extras, no joined UUID string per frame */
  const sameExtras=extras.length===lastExtras.length&&extras.every((r,i)=>r===lastExtras[i]);
  lastExtras=extras;
  if(sameExtras&&recorded.size)return;
  const add=root=>root?.traverse(o=>{if(!recorded.has(o)&&vehicleEligible(o)){recorded.add(o);records.push({o,wasReduced:false,g0:o.geometry,mat0:o.material});}}); /* batch71 cache static eligibility */
  add(booster);for(const r of extras)add(r);
 }
 scanRecords();
 function enqueue(e){
  try{
   if(!worker){
    worker=new Worker(new URL('universe-scenery-lod-worker.mjs',location.href),{type:'module'});
    worker.onerror=()=>{failed++;if(pending)pending.e.state='skip';pending=null;worker?.terminate();worker=null;unavailable=true;};
    worker.onmessage=({data:m})=>{
     if(!pending||m.id!==pending.id)return;
     const e=pending.e;pending=null;
     if(!valid(e)||typeof m.error==='string'||!ArrayBuffer.isView(m.indices)||!Number.isFinite(m.error)||m.error<0||m.indices.length>=e.g.index.count){e.state='skip';return;}
     let indices=m.indices;
     // All returned indices refer to the original vertex buffers; use a
     // 16-bit GPU index buffer whenever the actual maximum fits.
     let maxIndex=0;for(const i of indices){if(!Number.isInteger(i)||i<0||i>=e.g.attributes.position.count){e.state='skip';return;}maxIndex=Math.max(maxIndex,i);}
     if(indices.length<3||indices.length%3){e.state='skip';return;}
     if(maxIndex<=65535&&indices.BYTES_PER_ELEMENT>2)indices=new Uint16Array(indices);
     if(bytes+indices.byteLength>maxBytes){e.state='skip';return;}
     const view=new T.BufferGeometry();
     for(const [name,a] of Object.entries(e.g.attributes))view.setAttribute(name,a);
     view.setIndex(new T.BufferAttribute(indices,1));view.boundingSphere=e.g.boundingSphere;view.boundingBox=e.g.boundingBox;
     e.view=view;e.error=m.error;e.bytes=indices.byteLength;bytes+=e.bytes;generated++;e.state='ready';
    };
   }
   const g=e.g,p=g.attributes.position;
   const specs=Object.entries(g.attributes).filter(([k])=>k!=='position');
   const weights=specs.flatMap(([k,a])=>Array(a.itemSize).fill(k.startsWith('uv')?1:k==='normal'?.5:.25)),stride=weights.length;
   /* anticipate-4 audit: payload cap BEFORE copying position/index. */
   if(stride>32||(p.array.byteLength+g.index.count*4+p.count*stride*4)>(mobile?4:12)*1024*1024){e.state='skip';return;}
   const position=p.array.slice(),index=new Uint32Array(g.index.array);
   const attributes=new Float32Array(p.count*stride);
   for(let i=0;i<p.count;i++){let offset=i*stride;for(const [,a] of specs){attributes.set(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize),offset);offset+=a.itemSize;}}
   e.state='pending';pending={id:++serial,e,at:performance.now()};worker.postMessage({id:serial,position,index,attributes,stride,weights},[position.buffer,index.buffer,attributes.buffer]);
  }catch(err){failed++;e.state='skip';pending=null;worker?.terminate();worker=null;unavailable=true;}
 }
 /* Pad-fps throttle (owner benchmark 2026-12-14: 16 fps, submitMs 30
  * of a 59 ms median frame): prepare() re-walked every eligible
  * booster mesh and forced a full booster matrix update on EVERY
  * surface frame, then restore() undid the swaps so the next frame
  * paid it all again. Swaps now persist between evaluations, and
  * re-evaluation runs only when the camera or booster actually
  * moved (>1.5 m), quality/height changed, a simplification just
  * landed, or 300 ms passed. Span/error bands are unchanged; a
  * static pad camera costs one pose comparison per frame. */
 let lastEval=null;
 function prepare(camera,h,quality,now=performance.now()){
  if(disposed||!camera?.isPerspectiveCamera||!['auto','performance'].includes(quality)){restore();active=savedTriangles=0;lastEval=null;return;}
  const be=booster?.matrixWorld?.elements;
  const pose=[camera.position.x-(be?be[12]:0),camera.position.y-(be?be[13]:0),camera.position.z-(be?be[14]:0)]; /* batch125 relative pose: co-translation is not motion */
  const recordsBefore=records.length;scanRecords();
  if(lastEval&&records.length===recordsBefore&&lastEval.quality===quality&&lastEval.h===h&&lastEval.generated===generated&&now-lastEval.at<300&&
     pose.every((v,i)=>Math.abs(v-lastEval.pose[i])<1.5))return;
  lastEval={quality,h,generated,at:now,pose};
  restore();active=savedTriangles=0;
  if(pending&&now-pending.at>10000){pending.e.state='skip';pending=null;worker?.terminate();worker=null;failed++;unavailable=true;}
  if(!booster||!records.length){queuedCandidates=0;return;}
  for(let p=booster;p;p=p.parent)if(!p.visible){queuedCandidates=0;return;}
  // Only the booster subtree participates in vehicle LOD. Do not update
  // the thousands of unrelated tower, second-stage and cabin nodes here.
  booster.updateWorldMatrix(true,true);for(const r of lastExtras)r?.updateWorldMatrix?.(true,true);camera.updateMatrixWorld(true); /* evaluation is throttled; records need current matrices */
  const focal=h*Math.abs(camera.projectionMatrix.elements[5])/2;
  const frameEntries=new Map();
  const candidates=new Map();let next=null,best=0;
  for(const r of records){
   const o=r.o,g=o.geometry;
   let visible=true;for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break;}
   /* batch71: static eligibility cached at scan; recheck only on
    * geometry/material identity change or rigid-batched flip.
    * Visibility/layer (mutable) still checked every evaluation. */
   const eligibleNow=(o.geometry===r.g0&&o.material===r.mat0&&!o.userData?.rigidBatched)||vehicleEligible(o);
   if(eligibleNow&&o.geometry!==r.g0){r.g0=o.geometry;r.mat0=o.material;}
   if(!visible||!o.layers.test(camera.layers)||!eligibleNow){r.wasReduced=false;continue;}
   if(!g.boundingSphere)g.computeBoundingSphere();
   const b=g.boundingSphere,m=o.matrixWorld.elements;
   if(!b||!Number.isFinite(b.radius)||b.radius<=0)continue;
   // Frobenius norm is an upper bound even for nonorthogonal transforms.
   const scale=Math.hypot(m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10]),radius=b.radius*scale;
   center.copy(b.center).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
   const distance=-center.z-radius;
   if(distance<=0||!vehicleReduced(0,2*radius*focal/distance,distance,quality,r.wasReduced)){r.wasReduced=false;continue;}
   let e=frameEntries.get(g);if(!e){e=entry(g);frameEntries.set(g,e);}
   const span=2*radius*focal/distance,error=e.error*scale*focal/distance;
   if(e.state==='ready'&&vehicleReduced(error,span,distance,quality,r.wasReduced)){
    r.e=e;r.wasReduced=true;swapped.push(r);o.geometry=e.view;active++;savedTriangles+=(g.index.count-e.view.index.count)/3;
   }else{r.wasReduced=false;if(e.state==='new')candidates.set(e,(candidates.get(e)||0)+g.index.count);}
  }
  queuedCandidates=candidates.size;
  // Prefer a shared geometry that removes more total triangles across
  // all visible copies rather than the largest single mesh.
  for(const [e,cost] of candidates)if(cost>best){next=e;best=cost;}
  if(next&&!pending&&!unavailable&&typeof Worker==='function'&&bytes<maxBytes&&now-last>=300){last=now;enqueue(next);}
 }
 return {prepare,restore,dispose(){disposed=true;restore();worker?.terminate();worker=null;pending=null;for(const e of [...entries.values()])drop(e);},report:()=>({experimental:true,eligible:records.length,generated,failed,active,savedTriangles,queuedCandidates,bytes,maxBytes,pending:!!pending,unavailable})};
}
root.UniverseSceneryLOD={create,useReduced,eligible,createVehicle,vehicleEligible,vehicleReduced};
if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseSceneryLOD;
})(typeof window==='undefined'?globalThis:window);
