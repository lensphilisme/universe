/* Runtime scenery index LOD. Original buffers, materials and nodes retained.
 * Meshoptimizer error is an estimate, not a rigorous maximum silhouette error.
 * Do not apply to flight hardware, moving objects, transparent materials or QA.
 */
(function(root){'use strict';
function useReduced(errorPx,spanPx,distance,quality,wasReduced=false){
 if(quality==='high'||!Number.isFinite(errorPx+spanPx+distance)||distance<70||spanPx>160)return false;
 return errorPx<=(wasReduced?.65:.4)&&spanPx<=(wasReduced?160:120);
}
function eligible(o){
 const g=o.geometry,p=g?.attributes?.position,ix=g?.index;
 if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences||o.children.length||g?.userData?.v60StreamSource||!ix||ix.count<1500||ix.count>600000||!p||p.count>150000||p.itemSize!==3||p.isInterleavedBufferAttribute||!(p.array instanceof Float32Array)||!o.material||Array.isArray(o.material)||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.isShaderMaterial||o.customDepthMaterial||o.customDistanceMaterial||g.groups?.length||g.drawRange?.start||g.drawRange?.count<ix.count)return false;
 return Object.entries(g.attributes).every(([k,a])=>['position','normal','uv','uv1','uv2','uv3','color','tangent'].includes(k)&&!a.isInterleavedBufferAttribute&&!a.normalized&&a.array instanceof Float32Array&&a.count===p.count);
}
function create(T,L){
 const records=[],byGeometry=new Map(),views=new Map();
 let worker=null,pending=null,disabled=false,last=0,serial=0,bytes=0,generated=0,failed=0,skipped=0,active=0,savedTriangles=0,rootKey=null;
 const maxBytes=(root.UniverseRuntime?.report().mobile?4:12)*1024*1024;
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
   const g=v.g,p=g.attributes.position,position=p.array.slice(),index=g.index.array instanceof Uint16Array?g.index.array.slice():new Uint32Array(g.index.array);
   const specs=Object.entries(g.attributes).filter(([k])=>k!=='position'),weights=specs.flatMap(([k,a])=>Array(a.itemSize).fill(k.startsWith('uv')?1:k==='normal'?.5:.25)),stride=weights.length;
   if(stride>32){v.state='skip';return;}
   const attributes=new Float32Array(p.count*stride);
   for(let i=0;i<p.count;i++){let offset=i*stride;for(const [,a] of specs){attributes.set(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize),offset);offset+=a.itemSize;}}
   v.state='pending';pending={id:++serial,v,at:performance.now()};
   worker.postMessage({id:serial,position,index,attributes,stride,weights},[position.buffer,index.buffer,attributes.buffer]);
  }catch(e){v.state='skip';pending=null;failed++;disabled=true;worker?.terminate();worker=null;}
 }
 function update(cam,h,quality,now=performance.now()){
  scan();if(!cam)return;
  if(pending&&now-pending.at>10000){pending.v.state='skip';pending=null;worker?.terminate();worker=null;failed++;disabled=true;}
  if(quality==='high'){restore();return;}
  const focal=h/(2*Math.tan((cam.fov||60)*Math.PI/360));let next=null,best=0;active=savedTriangles=0;
  for(const r of records){
   if(r.o.geometry!==r.g&&r.o.geometry!==r.view)continue;
   let visible=true,p=r.o;while(p){if(!p.visible){visible=false;break;}p=p.parent;}
   const q=visible?projected(r,cam,focal):null;
   const low=q&&r.v.state==='ready'&&useReduced(q.error,q.span,q.distance,quality,r.o.geometry===r.view);
   if(low){
    if(!r.view){
     let view=views.get(r.g);
     if(!view){view=new T.BufferGeometry();for(const [k,a] of Object.entries(r.g.attributes))view.setAttribute(k,a);view.setIndex(r.v.index);view.boundingSphere=r.g.boundingSphere;view.boundingBox=r.g.boundingBox;views.set(r.g,view);}
     r.view=view;
    }
    r.o.geometry=r.view;active++;savedTriangles+=(r.g.index.count-r.v.index.count)/3;
   }else if(r.view&&r.o.geometry===r.view)r.o.geometry=r.g;
   if(q&&r.v.state==='new'&&q.distance>=70&&q.span<=120&&r.g.index.count>best){next=r.v;best=r.g.index.count;}
  }
  if(next&&!pending&&!disabled&&typeof Worker==='function'&&bytes<maxBytes&&now-last>=400){last=now;enqueue(next);}
 }
 return {update,restore,dispose:clear,report:()=>({eligible:records.length,generated,failed,skipped,active,savedTriangles,bytes,maxBytes,pending:!!pending,disabled})};
}
root.UniverseSceneryLOD={create,useReduced,eligible};
if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseSceneryLOD;
})(typeof window==='undefined'?globalThis:window);
