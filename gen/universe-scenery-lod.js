



(function(root){'use strict';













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
function useReduced(errorPx,spanPx,distance,quality,wasReduced=false,mobile=false){






 const spanCap=mobile?(wasReduced?384:320):(wasReduced?160:120);
 if(quality==='high'||!Number.isFinite(errorPx+spanPx+distance)||distance<(mobile?50:70)||spanPx>spanCap)return false;
 return errorPx<=(wasReduced?.65:.4)&&spanPx<=spanCap;
}
function eligible(o){







 if(o.userData?.rigidBatched||(o.userData?.rigidBatch&&o.userData?.siteKind))return false;
 const g=o.geometry,p=g?.attributes?.position,ix=g?.index;
 if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences||o.children.length||g?.userData?.v60StreamSource||!ix||ix.count<1500||ix.count>600000||!p||p.count>150000||p.itemSize!==3||p.isInterleavedBufferAttribute||!(p.array instanceof Float32Array)||!o.material||Array.isArray(o.material)||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.isShaderMaterial||o.customDepthMaterial||o.customDistanceMaterial||g.groups?.length||g.drawRange?.start||g.drawRange?.count<ix.count)return false;
 return Object.entries(g.attributes).every(([k,a])=>['position','normal','uv','uv1','uv2','uv3','color','tangent'].includes(k)&&!a.isInterleavedBufferAttribute&&!a.normalized&&a.array instanceof Float32Array&&a.count===p.count);
}
function create(T,L){
 const records=[],byGeometry=new Map(),views=new Map();
 let worker=null,pending=null,disabled=false,last=0,lastUpdateAt=-Infinity,lastQuality=null,serial=0,bytes=0,generated=0,failed=0,skipped=0,active=0,savedTriangles=0,rootPadKey=null,rootLunxKey=null,rootKeySet=false;
 const mobileScenery=!!(root.UniverseRuntime?.constrained||root.UniverseRuntime?.mobile  );
 const maxBytes=(mobileScenery?4:12)*1024*1024;




 const maxPayloadBytes=(mobileScenery?4:12)*1024*1024;
 const excluded=/booster|upper_stack|dragon|secondstage|hatch|arm|elevator|hinge|water|exhaust|flame|crew|cutaway|section|road|apron|fence|vehicle|car|truck|tree|grass|scrub/i;








 let scanTruncated=0,scanSharedSkipped=0;
 const MAX_SCAN_NODES=250000;
 function walkBounded(root,fn){
  if(!root||typeof root!=='object')return;
  const seen=new Set(),stack=[root];let walked=0;
  while(stack.length){
   const o=stack.pop();
   if(!o||typeof o!=='object')continue;
   if(seen.has(o)){scanSharedSkipped++;continue;}
   if(walked>=MAX_SCAN_NODES){scanTruncated+=1+stack.length;break;}
   seen.add(o);walked++;
   if(fn(o)===false)continue;
   const kids=Array.isArray(o.children)?o.children:[];
   for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
 }





 const _chainSeen=new Set();let _chainDepth=0;
 function chainVisible(o){
  let p=o;const pooled=_chainDepth===0,seen=pooled?_chainSeen:new Set();
  if(pooled)seen.clear();
  _chainDepth++;
  try{
   while(p&&!seen.has(p)){seen.add(p);if(!p.visible)return false;p=p.parent;}
   return true;
  }finally{_chainDepth--;if(pooled)seen.clear();}
 }
 function restore(){for(const r of records)if(r.o.geometry===r.view)r.o.geometry=r.g;active=savedTriangles=0;}
 function clear(){restore();worker?.terminate();worker=null;pending=null;for(const v of views.values())v.dispose();views.clear();records.length=0;byGeometry.clear();bytes=0;rootKeySet=false;disabled=false;}
 function scan(){



  const padKey=L.importedPad?.uuid||'',lunxKey=L.lunxRoot?.uuid||'';
  if(rootKeySet&&rootPadKey===padKey&&rootLunxKey===lunxKey)return;clear();rootPadKey=padKey;rootLunxKey=lunxKey;rootKeySet=true;
  scanTruncated=0;scanSharedSkipped=0;


  if(L.importedPad)walkBounded(L.importedPad,o=>{
   if(o!==L.importedPad&&excluded.test(o.name||''))return false;
   if(eligible(o)){
    const g=o.geometry;let v=byGeometry.get(g);
    if(!v){v={g,state:'new',index:null,error:0};byGeometry.set(g,v);}
    const r={o,g,v,view:null};records.push(r);
   }
  });
  if(L.lunxRoot)walkBounded(L.lunxRoot,o=>{if(o.name==='V60 spatial rigid batch'&&eligible(o)){let p=o.parent,safe=true;const seen=new Set();while(p&&p!==L.lunxRoot&&!seen.has(p)){seen.add(p);if(excluded.test(p.name||'')){safe=false;break;}p=p.parent;}if(safe){const g=o.geometry;let v=byGeometry.get(g);if(!v){v={g,state:'new',index:null,error:0};byGeometry.set(g,v);}records.push({o,g,v,view:null});}}});
 }
 const center=new T.Vector3();



 const _proj={distance:0,span:0,error:0};
 function projected(r,cam,focal){
  const b=r.g.boundingSphere;if(!b||!Number.isFinite(b.radius)||b.radius<=0)return null;
  const e=r.o.matrixWorld.elements,scale=Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
  center.copy(b.center).applyMatrix4(r.o.matrixWorld);
  const d=Math.max(1,center.distanceTo(cam.position)-b.radius*scale);
  _proj.distance=d;_proj.span=b.radius*scale*2*focal/d;_proj.error=r.v.error*scale*focal/d;
  return _proj;
 }
 function enqueue(v){
  try{
   if(!worker){
    worker=new Worker(window.UniverseBuild.versionedUrl('universe-scenery-lod-worker.mjs',location.href),{type:'module'});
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

   if(stride>32||(p.array.byteLength+g.index.count*4+p.count*stride*4)>maxPayloadBytes){v.state='skip';return;}
   const position=p.array.slice(),index=g.index.array instanceof Uint16Array?g.index.array.slice():new Uint32Array(g.index.array);
   const attributes=new Float32Array(p.count*stride);
   for(let i=0;i<p.count;i++){let offset=i*stride;for(const [,a] of specs){attributes.set(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize),offset);offset+=a.itemSize;}}
   v.state='pending';pending={id:++serial,v,at:performance.now()};
   worker.postMessage({id:serial,position,index,attributes,stride,weights},[position.buffer,index.buffer,attributes.buffer]);
  }catch(e){v.state='skip';pending=null;failed++;disabled=true;worker?.terminate();worker=null;}
 }
 function update(cam,h,quality,now=performance.now()){

  if(mobileScenery&&quality===lastQuality&&now-lastUpdateAt<100)return;
  lastUpdateAt=now;lastQuality=quality;
  scan();if(!cam)return;
  if(pending&&now-pending.at>10000){pending.v.state='skip';pending=null;worker?.terminate();worker=null;failed++;disabled=true;}
  if(quality==='high'){restore();return;}
  const focal=h/(2*Math.tan((cam.fov||60)*Math.PI/360));let next=null,best=0;active=savedTriangles=0;
  for(const r of records){
   if(r.o.geometry!==r.g&&r.o.geometry!==r.view)continue;
   const visible=chainVisible(r.o);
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
 return {update,restore,dispose:clear,report:()=>({eligible:records.length,generated,failed,skipped,active,savedTriangles,bytes,maxBytes,pending:!!pending,disabled,scanTruncated,scanSharedSkipped})};
}




function vehicleEligible(o){
 const g=o.geometry,p=g?.attributes?.position,ix=g?.index;
 if(o.userData?.rigidBatched||!root.LunxModel?.batchEligible(o)||!ix?.array||!p?.array||ix.count<3000||ix.count>600000||p.count>150000||p.itemSize!==3||o.material.wireframe||o.material.displacementMap)return false;
 let n=o;const seenAnc=new Set();while(n&&!seenAnc.has(n)){seenAnc.add(n);if(/exhaust|flame|plume|smoke|water|deluge|cutaway|section|cabin|seat|console|window|hatch|parachute|helper|collision/i.test(n.name||''))return false;n=n.parent;}
 return Object.entries(g.attributes).every(([k,v])=>['position','normal','uv','uv1','uv2','uv3','color','tangent'].includes(k)&&!v.isInterleavedBufferAttribute&&!v.isInstancedBufferAttribute&&!v.isFloat16BufferAttribute&&!v.normalized&&v.array?.constructor?.name==='Float32Array'&&v.count===p.count);
}
function vehicleReduced(errorPx,spanPx,distance,quality,wasReduced=false){
 return (quality==='auto'||quality==='performance')&&Number.isFinite(errorPx+spanPx+distance)&&distance>=40&&errorPx>=0&&spanPx>0&&errorPx<=(wasReduced?.60:.45)&&spanPx<=(wasReduced?150:120);
}
function createVehicle(T,model,mobile=false,extraRoots=null){
 const records=[],entries=new Map(),swapped=[],center=new T.Vector3();
 const maxBytes=(mobile?4:12)*1024*1024;
 let worker=null,pending=null,serial=0,last=0,bytes=0,generated=0,failed=0,active=0,savedTriangles=0,queuedCandidates=0,disposed=false,unavailable=false;





 let workerFailures=0,respawnAt=0,admissionHeld=null;
 function workerDied(){workerFailures++;if(workerFailures>=3)unavailable=true;else respawnAt=performance.now()+5000;}
 function snapshot(g){return [g.index,...Object.values(g.attributes)].map(a=>({a,array:a?.array,version:a?.version}));}





 function valid(e){
  const rev=e.revision,g=e.g;
  if(!rev.length||rev[0].a!==g.index||rev[0].array!==g.index?.array||rev[0].version!==g.index?.version)return false;
  let i=1;
  for(const k in g.attributes){
   const a=g.attributes[k],r=rev[i++];
   if(!r||r.a!==a||r.array!==a?.array||r.version!==a?.version)return false;
  }
  return i===rev.length;
 }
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


 let scanTruncated=0,scanSharedSkipped=0;
 const MAX_SCAN_NODES=250000;
 function walkBounded(root,fn){
  if(!root||typeof root!=='object')return;
  const seen=new Set(),stack=[root];let walked=0;
  while(stack.length){
   const o=stack.pop();
   if(!o||typeof o!=='object')continue;
   if(seen.has(o)){scanSharedSkipped++;continue;}
   if(walked>=MAX_SCAN_NODES){scanTruncated+=1+stack.length;break;}
   seen.add(o);walked++;
   if(fn(o)===false)return;
   const kids=Array.isArray(o.children)?o.children:[];
   for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
 }

 const _chainSeen=new Set();let _chainDepth=0;
 function chainVisible(o){
  let p=o;const pooled=_chainDepth===0,seen=pooled?_chainSeen:new Set();
  if(pooled)seen.clear();
  _chainDepth++;
  try{
   while(p&&!seen.has(p)){seen.add(p);if(!p.visible)return false;p=p.parent;}
   return true;
  }finally{_chainDepth--;if(pooled)seen.clear();}
 }
 let booster=null;
 walkBounded(model,o=>{if(o.name==='V26_Booster_visual_ROOT'){booster=o;return false;}});
 const recorded=new Set();let lastExtras=[];
 function scanRecords(){





  let extras=[];
  try{extras=(typeof extraRoots==='function'?extraRoots():extraRoots)||[];}catch(e){extras=[];}

  let sameExtras=extras.length===lastExtras.length;
  if(sameExtras)for(let i=0;i<extras.length;i++)if(extras[i]!==lastExtras[i]){sameExtras=false;break;}
  lastExtras=extras;
  if(sameExtras&&recorded.size)return;
  const add=root=>walkBounded(root,o=>{if(!recorded.has(o)&&vehicleEligible(o)){recorded.add(o);records.push({o,wasReduced:false,g0:o.geometry,mat0:o.material});}});
  add(booster);
  if(extras.length>1024)scanTruncated+=extras.length-1024;
  for(const r of extras.slice(0,1024))add(r);
 }
 scanRecords();
 function enqueue(e){
  try{
   if(!worker){
    worker=new Worker(window.UniverseBuild.versionedUrl('universe-scenery-lod-worker.mjs',location.href),{type:'module'});
    worker.onerror=()=>{failed++;if(pending)pending.e.state='skip';pending=null;worker?.terminate();worker=null;workerDied();};
    worker.onmessage=({data:m})=>{
     if(!pending||m.id!==pending.id)return;
     const e=pending.e;pending=null;
     if(!valid(e)||typeof m.error==='string'||!ArrayBuffer.isView(m.indices)||!Number.isFinite(m.error)||m.error<0||m.indices.length>=e.g.index.count){e.state='skip';return;}
     let indices=m.indices;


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

   if(stride>32||(p.array.byteLength+g.index.count*4+p.count*stride*4)>(mobile?4:12)*1024*1024){e.state='skip';return;}
   const position=p.array.slice(),index=new Uint32Array(g.index.array);
   const attributes=new Float32Array(p.count*stride);
   for(let i=0;i<p.count;i++){let offset=i*stride;for(const [,a] of specs){attributes.set(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize),offset);offset+=a.itemSize;}}
   e.state='pending';pending={id:++serial,e,at:performance.now()};worker.postMessage({id:serial,position,index,attributes,stride,weights},[position.buffer,index.buffer,attributes.buffer]);
  }catch(err){failed++;e.state='skip';pending=null;worker?.terminate();worker=null;workerDied();}
 }









 let lastEval=null;const _frameEntries=new Map(),_candidates=new Map();
 function prepare(camera,h,quality,now=performance.now()){
  if(disposed||!camera?.isPerspectiveCamera||!['auto','performance'].includes(quality)){restore();active=savedTriangles=0;lastEval=null;return;}
  const be=booster?.matrixWorld?.elements;




  const poseX=camera.position.x-(be?be[12]:0),poseY=camera.position.y-(be?be[13]:0),poseZ=camera.position.z-(be?be[14]:0);
  const recordsBefore=records.length;scanRecords();
  if(lastEval&&records.length===recordsBefore&&lastEval.quality===quality&&lastEval.h===h&&lastEval.generated===generated&&now-lastEval.at<300&&
     Math.abs(poseX-lastEval.poseX)<1.5&&Math.abs(poseY-lastEval.poseY)<1.5&&Math.abs(poseZ-lastEval.poseZ)<1.5)return;
  lastEval={quality,h,generated,at:now,poseX,poseY,poseZ};
  restore();active=savedTriangles=0;
  if(pending&&now-pending.at>10000){pending.e.state='skip';pending=null;worker?.terminate();worker=null;failed++;workerDied();}
  if(!booster||!records.length){queuedCandidates=0;return;}
  if(!chainVisible(booster)){queuedCandidates=0;return;}


  updateWorldMatrix98(booster,true,true);for(const r of lastExtras)updateWorldMatrix98(r,true,true);updateMatrixWorld98(camera,true);
  const focal=h*Math.abs(camera.projectionMatrix.elements[5])/2;


  const frameEntries=_frameEntries;frameEntries.clear();
  const candidates=_candidates;candidates.clear();let next=null,best=0;
  for(const r of records){
   const o=r.o,g=o.geometry;
   const visible=chainVisible(o);



   const eligibleNow=(o.geometry===r.g0&&o.material===r.mat0&&!o.userData?.rigidBatched)||vehicleEligible(o);
   if(eligibleNow&&o.geometry!==r.g0){r.g0=o.geometry;r.mat0=o.material;}
   if(!visible||!o.layers.test(camera.layers)||!eligibleNow){r.wasReduced=false;continue;}
   if(!g.boundingSphere)g.computeBoundingSphere();
   const b=g.boundingSphere,m=o.matrixWorld.elements;
   if(!b||!Number.isFinite(b.radius)||b.radius<=0)continue;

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


  for(const [e,cost] of candidates)if(cost>best){next=e;best=cost;}
  frameEntries.clear();candidates.clear();





 admissionHeld=null;
 if(next&&mobile){const holder=(typeof window!=='undefined'?(typeof window.__heavyHolder==='function'?window.__heavyHolder():window.__heavyHolderKind):null)||null;let evict=0;try{evict=(typeof window!=='undefined'&&window.__evictionPending?.())||0;}catch(e){}const lvl=typeof window!=='undefined'?window.__anticipateLevel:null;if(holder)admissionHeld='heavy:'+holder;else if(evict>0)admissionHeld='eviction-drain';else if(lvl==='pressure'||lvl==='critical')admissionHeld='anticipate:'+lvl;}
 if(next&&!pending&&!unavailable&&now>=respawnAt&&!admissionHeld&&typeof Worker==='function'&&bytes<maxBytes&&now-last>=300){last=now;enqueue(next);}
 }
 return {prepare,restore,dispose(){disposed=true;restore();worker?.terminate();worker=null;pending=null;for(const e of [...entries.values()])drop(e);},report:()=>({experimental:true,eligible:records.length,generated,failed,active,savedTriangles,queuedCandidates,bytes,maxBytes,pending:!!pending,unavailable,workerFailures,respawnInMs:Math.max(0,Math.round(respawnAt-performance.now())),admissionHeld,scanTruncated,scanSharedSkipped})};
}
root.UniverseSceneryLOD={create,useReduced,eligible,createVehicle,vehicleEligible,vehicleReduced,walkStats98};
if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseSceneryLOD;
})(typeof window==='undefined'?globalThis:window);
