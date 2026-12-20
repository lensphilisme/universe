/* deep-local-85: Simulation-only global Earth quadtree mount, verbatim
   from core. Sole caller is universe-continuous-earth.js, which
   Observation never loads (observation manifest excludes both files).
   Core keeps the shared tile helpers + localPatch/localImagery used by
   the both-worlds surface path. */
(function (root) {
  'use strict';
/* deep-local-98: bounded mutation/render/warmup scene-graph walks.
 * THREE traverse/traverseVisible/getObjectByName/Box3.setFromObject/
 * Raycaster.intersectObject/Object3D.clone/updateMatrixWorld/
 * updateWorldMatrix/getWorldX/localToWorld/worldToLocal/attach/lookAt
 * all recurse (subtree or parent chain): a cyclic graph hangs them, a
 * shared graph re-walks exponentially and a deep chain overflows the
 * stack. The *98 helpers are iterative replicas: same preorder, same
 * arithmetic (the same Matrix4/Box3 methods on the same values), same
 * results on a sane tree. Each node is visited once, walks cap at
 * MAX_WALK98 nodes, and shared/truncated/invalid skips are counted in
 * walkStats98 (and in a caller stats object when one is passed). No
 * quality cut: on a sane tree nothing is skipped or reordered.
 * Children are read after the callback, as THREE traverse does. */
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
/* One node of Object3D.updateMatrixWorld, verbatim logic, plus the
 * Camera/SkinnedMesh post-steps their overrides perform. Returns the
 * force flag children inherit. */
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
/* One node of Object3D.updateWorldMatrix (always recomputes, never
 * clears matrixWorldNeedsUpdate), plus Camera's inverse post-step.
 * SkinnedMesh does not override updateWorldMatrix, so no bind step. */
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
/* Box3.setFromObject/expandByObject replica: same per-node
 * updateWorldMatrix(false,false), same geometry/object boundingBox
 * handling, same precise vertex path, iterative preorder. */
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
/* Raycaster.intersectObject(s) replica: same layers test, same
 * raycast() leaf call, propagate=false prunes children, same
 * distance-ascending sort, iterative preorder. */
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
/* Object3D.clone(true) replica: clone(false) per node (same
 * polymorphic copy, shared geometry/material), children attached in
 * preorder. Optional source/clone arrays fill in traversal order. */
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
/* Ancestor-chain walk (parent loops): fn(node) leaf-to-root, each
 * node once, capped; fn returning false stops early. */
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
  root.UniverseEarthTiles._registerFlight(function (core) {
  var PI = core.PI, MAX_LAT = core.MAX_LAT, R = core.R,
      terrainFetch = core.terrainFetch, decodePixels = core.decodePixels,
      latAt = core.latAt, bounds = core.bounds,
      tileIndex = core.tileIndex, tileImageryUv = core.tileImageryUv,
      detachSharedTileAttrs = core.detachSharedTileAttrs,
      refinePolicy = core.refinePolicy, tilePressure = core.tilePressure,
      warpBudget = core.warpBudget, longitudeGap = core.longitudeGap,
      releaseTileImage = core.releaseTileImage,
      loadTilePair = core.loadTilePair;

function mount(T,E,group,origin,texture,globalDEM){
 const mobile=(root.UniverseRuntime?.constrained??root.UniverseRuntime?.mobile??root.UniverseRuntime?.report?.().device?.constrained)?? /* batch172/176 */(typeof navigator!=='undefined'&&/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)),maxZoom=mobile?11:13,maxResident=mobile?112:224,N=32;
 const mat=new T.MeshStandardMaterial({map:texture,roughness:1,metalness:0,side:T.FrontSide /* batch217 */,fog:false});
 const roots=[],nodes=new Map(),parent=new T.Group();parent.name='Earth spherical elevation quadtree';parent.position.copy(origin);group.add(parent);
 /* Static local matrices: parent sits at the origin offset and each tile
  * mesh at its centre, both set once; refinement/eviction write
  * visibility and disposal only. Freeze at mount/build. */
 const freezeTile=o=>{if(o.matrixAutoUpdate===true&&typeof o.updateMatrix==='function'){o.updateMatrix();o.matrixAutoUpdate=false;}};
 freezeTile(parent);
 const stats={resident:0,loaded:0,loading:0,visible:0,level:2,failures:0,imageryLoaded:0,imageryFailures:0,evicted:0,abandoned:0,requestsQueued:0,buildQueued:0,evictedIncomplete:0,requestsShed:0,imageryDecodeZombies:0,warp:1,shedEvicted:0,residentTarget:null,cap:maxResident,committed:0,evictionPending:0,admissionHeld:null,sharedIndexBytes:0,sharedImageryUvBytes:0,nodes:0}; /* deep-local-88: node census (roots+children retained, resident or not) */let last=0,tick=0,policy=refinePolicy(mobile,0);const requests=new Set();const buildQueue=[]; /* deep-local-101: request ground/ready live on the node (_reqGround/_reqReady) — a {ground,ready} object per request per tick was up to ~1,343 allocations in the owner wantedCold logs; Set membership/order and last-write-wins match the Map exactly */
 const lat0=28.6084*PI/180,lon0=-80.6043*PI/180;
 /* deep-local-101: tangent-frame basis precomputed once (was
  * three arrays + a map closure + a position clone per update
  * tick); scalar update math below is operand-identical. */
 const _e0=-Math.sin(lon0),_e1=Math.cos(lon0),_u0=Math.cos(lat0)*Math.cos(lon0),_u1=Math.cos(lat0)*Math.sin(lon0),_u2=Math.sin(lat0),_s0=Math.sin(lat0)*Math.cos(lon0),_s1=Math.sin(lat0)*Math.sin(lon0),_s2=-Math.cos(lat0);
 let _frustumPool=null,_matrixPool=null,_frustumPoolT=null;
 function nearPad(lat,lon){return R*Math.acos(Math.max(-1,Math.min(1,Math.sin(lat)*Math.sin(lat0)+Math.cos(lat)*Math.cos(lat0)*Math.cos(lon-lon0))));}
 function make(z,x,y,b){const id=z+':'+x+':'+y,n={id,z,x,y,b:b||bounds(z,x,y),mesh:null,loading:false,failedAt:0,children:null,last:0,lastRefine:0};nodes.set(id,n);stats.nodes=nodes.size;return n;}
 function geom(n,dem,image){
  const b=n.b,center=E.local((b.north+b.south)/2,(b.west+b.east)/2,0),pos=[],uv=image?null:[];
  function vertex(i,j,hOffset=0){
   const fx=i/N,fy=j/N,lon=b.west+(b.east-b.west)*fx,lat=n.z<0?b.north+(b.south-b.north)*fy:latAt(n.y+fy,2**n.z);
   const fine=dem?dem(Math.min(255,fx*255),Math.min(255,fy*255)):E.sample(globalDEM,lat,lon);
   const d=nearPad(lat,lon),fade=Math.max(0,Math.min(1,(d-12000)/80000)),height=Math.max(0,fine)*fade-100*(1-fade)+hOffset;
   const p=E.local(lat,lon,height);pos.push(p[0]-center[0],p[1]-center[1],p[2]-center[2]);if(uv)uv.push((lon+PI)/(2*PI),(lat+PI/2)/PI);return pos.length/3-1;
  }
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)vertex(i,j);
  // Downward skirts hide cracks while adjacent tiles refine independently.
  const edge=[];for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const skirt=Math.max(20,R*(b.east-b.west)/N*.04);
  edge.forEach(([i,j])=>vertex(i,j,-skirt));
  /* deep-local-81: shared index for every tile; shared unit-square
   * UV for imagery tiles (identical by construction), per-tile
   * lon/lat UV only for atlas tiles. */
  const index=tileIndex(T,N,'grid-skirt');stats.sharedIndexBytes=index.array.byteLength;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(image){const iuv=tileImageryUv(T,N);stats.sharedImageryUvBytes=iuv.array.byteLength;g.setAttribute('uv',iuv);}
  else g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,image?new T.MeshStandardMaterial({map:image,roughness:1,metalness:0,side:T.FrontSide /* batch217 */,fog:false}):mat);m.position.set(...center);m.name='Earth DEM '+n.id;m.visible=false;parent.add(m);freezeTile(m);n.mesh=m;stats.resident++;return m;
 }
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){const n=make(2,x,y);geom(n,null);roots.push(n);}
 for(const [y,north,south] of [[-1,PI/2,MAX_LAT],[-2,-MAX_LAT,-PI/2]]){const n=make(-1,0,y,{west:-PI,east:PI,north,south});geom(n,null);roots.push(n);}
 async function fetchDEM(n,signal){
  const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+n.z+'/'+n.x+'/'+n.y+'.png',r=await terrainFetch(url,{mode:'cors',signal});if(!r.ok)throw Error('DEM '+r.status);const a=await decodePixels(await r.blob(),signal); /* deep-local-86: abort cancels a queued decode, abandons an in-flight one */
  return (x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,at=(i,j)=>{const k=(Math.min(255,j)*256+Math.min(255,i))*4;return a[k]*256+a[k+1]+a[k+2]/256-32768;};return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;};
 }
 async function fetchImagery(n,signal){
  if(n.z<3||n.z>13)return null;
  /* deep-local-87 hung-bitmap bound: createImageBitmap takes no
   * AbortSignal, so the 15 s load abort could not settle a wedged
   * imagery decode — loadTilePair held the DEM result, the loading
   * slot leaked, and tileConcurrency hung decodes ended quadtree
   * loading for the session. Race the decode against the load
   * signal with an ownership token: abort wins => caller rejects
   * promptly, late bitmap closed, never a Texture. Zombies (timed
   * out, still decoding) cap admission so retries cannot stack
   * background decodes; throwing (not null) keeps the 60 s retry
   * of the same real EOX tile, parent visible meanwhile. */
  const conc=root.UniverseRuntime?.quality?.().tileConcurrency||4;
  if(stats.imageryDecodeZombies>=conc)throw Error('EOX decode busy');
  const url='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/'+n.z+'/'+n.y+'/'+n.x+'.jpg';
  const r=await terrainFetch(url,{mode:'cors',signal});if(!r.ok)throw Error('EOX '+r.status);
  const blob=await r.blob();
  if(blob&&Number.isFinite(blob.size)&&blob.size>2*1024*1024)throw Error('EOX tile too large');
  if(signal?.aborted)throw Object.assign(Error('Aborted'),{name:'AbortError'});
  const bitmap=await new Promise((resolve,reject)=>{
   let decided=false;
   const onAbort=()=>{if(decided)return;decided=true;stats.imageryDecodeZombies++;reject(Object.assign(Error('Aborted'),{name:'AbortError'}));};
   if(signal?.aborted){decided=true;reject(Object.assign(Error('Aborted'),{name:'AbortError'}));return;} /* never start a decode nobody wants */
   if(signal)signal.addEventListener?.('abort',onAbort,{once:true});
   let raw;try{raw=createImageBitmap(blob,{imageOrientation:'flipY'});}catch(e){raw=Promise.reject(e);}
   Promise.resolve(raw).then(bmp=>{
    signal?.removeEventListener?.('abort',onAbort);
    if(decided){stats.imageryDecodeZombies=Math.max(0,stats.imageryDecodeZombies-1);bmp.close?.();return;}
    decided=true;resolve(bmp);
   },e=>{
    signal?.removeEventListener?.('abort',onAbort);
    if(decided){stats.imageryDecodeZombies=Math.max(0,stats.imageryDecodeZombies-1);return;}
    decided=true;reject(e);
   });
  });
  if(bitmap.width>512||bitmap.height>512){bitmap.close?.();throw Error('EOX tile dimensions too large');}
  const t=new T.Texture(bitmap);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=Math.min(4,root.UniverseRuntime?.quality?.().anisotropy||4);t.needsUpdate=true;return t;
 }
 function load(n){
  if(disposed||n.mesh||n.loading||n.buildQueued||Date.now()-n.failedAt<60000||stats.loading>=(root.UniverseRuntime?.quality().tileConcurrency||4)||stats.resident+stats.loading+buildQueue.length>=maxResident)return false; /* committed cap: build-queued tiles are residency already */
  n.loading=true;stats.loading++;const abort=new AbortController();n.abort=abort;
  const timeout=setTimeout(()=>abort.abort(),15000);
  loadTilePair(()=>fetchDEM(n,abort.signal),()=>fetchImagery(n,abort.signal).catch(e=>{if(!abort.signal.aborted)stats.imageryFailures++;return null;})).then(([d,image])=>{
   if(abort.signal.aborted||nodes.get(n.id)!==n){releaseTileImage(image);stats.abandoned++;return;}
   /* Build stagger: geometry construction (33x33 vertices +
      computeVertexNormals) + imagery upload landing in the load
      completion callback put multi-ms blocks inside ascent frames
      (p95 255 ms at MAX-Q). Queue builds; update() drains a bounded
      number per tick. Parent stays visible meanwhile: no hole. */
   n.buildQueued=true;buildQueue.push({n,d,image});stats.buildQueued=buildQueue.length; /* marked: visit/load must not re-request a tile whose build is queued (duplicate fetch + double residency) */
  }).catch(()=>{if(!abort.signal.aborted){n.failedAt=Date.now();stats.failures++;}}).finally(()=>{clearTimeout(timeout);if(n.abort===abort)n.abort=null;n.loading=false;stats.loading=Math.max(0,stats.loading-1);}); /* deep-local-86: dispose() zeroes stats.loading while loads are in flight; their finally used to drive it negative */
  return true;
 }
 function children(n){return n.children||(n.children=[0,1,2,3].map(i=>make(n.z+1,n.x*2+i%2,n.y*2+(i>>1))));}
 function hide(n){walk98(n,function(c){if(c.mesh)c.mesh.visible=false;});} /* deep-local-98 iterative */
 function disposeOne(n){n.abort?.abort();
  /* Polish8: a build-queued tile disposed by shed/prune left its
   * queue entry (and decoded imagery) behind — committed
   * accounting kept counting dead residency, admission stayed
   * held behind it, and the image freed only when the drain
   * reached it ticks later. Purge + release now. */
  if(n.buildQueued){const qi=buildQueue.findIndex(j=>j.n===n);if(qi>=0){releaseTileImage(buildQueue[qi].image);buildQueue.splice(qi,1);stats.buildQueued=buildQueue.length;}n.buildQueued=false;}
  if(n.mesh){detachSharedTileAttrs(n.mesh.geometry);n.mesh.geometry.dispose();if(n.mesh.material!==mat){const tex=n.mesh.material.map;releaseTileImage(tex);n.mesh.material.dispose();if(tex)stats.imageryLoaded--;}n.mesh.removeFromParent();n.mesh=null;stats.resident--;stats.evicted++;}nodes.delete(n.id);stats.nodes=nodes.size;}
 function prune(n,budget,pressure,_d98,_seen105){/* deep-local-105: shared-child DAG re-walk — prune recursed per child with no seen set, so a node shared under k parents re-pruned its whole subtree k times per level (exponential in depth, depth cap 64). Seen Map node->shallowest depth pruned this tick: a repeat at same/deeper depth is skipped, a shallower repeat still runs (it may recurse where the deep one could not), so walks are O(65*nodes). Sane quadtree: each node once, order/budget/results bit-identical. */
  const _seenP=_seen105||new Map(),_depthP=_d98||0;
  if(!n||typeof n!=='object'||(_seenP.has(n)&&_seenP.get(n)<=_depthP))return;_seenP.set(n,_depthP);/* Residency pressure (owner log 2026-12-14 21:10Z: resident
   112/112, requestsQueued 42, loading 0 — the queue starved behind
   retained children for the 14 s prune grace while ascent demanded
   new tiles): when requests wait and residency is full, retained
   non-refining subtrees prune after a short grace, still sequenced
   by the dispose budget and only under a visible parent. */
  const grace=pressure&&!n.refining?4:policy.pruneTicks;
  /* Incomplete-set pressure eviction: a partially resident sibling
     set (1-3 of 4) can never display (parent stays visible) yet
     holds resident slots the queue starves behind (112/112,
     queue 38, loading 0 at MAX-Q). Under pressure, dispose partial
     sets farthest-first via the same sequenced budget; complete
     sets and the visible parent are untouched. */
  if(pressure&&n.children&&n.mesh&&n.mesh.visible&&tick-n.lastRefine>2){
   /* deep-local-104: these three prune walks had no seen set —
    * a cyclic/shared children graph (the corrupt-graph class
    * walk98 bounds everywhere else) hung prune forever or
    * disposed shared tiles repeatedly. Each node once; sane
    * quadtree order/results bit-identical. */
   /* deep-local-105: subtreeBusy was re-walked fresh for every
    * direct child (and again for anyLeft), so shared descendants
    * were re-scanned per sibling. Memoised postorder computes
    * each node's busy flag once per prune call; the memo is
    * cleared after disposal before anyLeft re-checks. A cycle
    * (postorder cannot resolve it) falls back to the plain
    * seen-walk result for that child and drops the memo. */
   const busyMemo=new Map();
   const subtreeBusy=c=>{
    if(busyMemo.has(c))return busyMemo.get(c);
    const st=[[c,false]],seenBusy=new Set();let cyclic=false;
    while(st.length){const [x,expanded]=st.pop();if(!x||typeof x!=='object'||busyMemo.has(x))continue;
     if(!expanded){if(seenBusy.has(x)){cyclic=true;continue;}seenBusy.add(x);st.push([x,true]);for(const k of x.children||[])if(k&&typeof k==='object'&&!busyMemo.has(k))st.push([k,false]);}
     else{let busy=!!(x.mesh||x.loading||x.buildQueued);if(!busy)for(const k of x.children||[])if(k&&typeof k==='object'&&busyMemo.get(k)){busy=true;break;}busyMemo.set(x,busy);}}
    if(cyclic){busyMemo.clear();const st2=[c],seen2=new Set();while(st2.length){const x=st2.pop();if(!x||typeof x!=='object'||seen2.has(x))continue;seen2.add(x);if(x.mesh||x.loading||x.buildQueued)return true;for(const k of x.children||[])st2.push(k);}return false;}
    return busyMemo.get(c)||false;};
   /* Incomplete direct set with anything resident beneath it —
    * including the continuation state where a previous budget
    * disposed the direct children and only grandchildren remain. */
   const partial=n.children.filter(subtreeBusy);
   if(partial.length&&n.children.some(c=>!c.mesh)){
    /* Perf audit: dispose the partial subtrees WHOLE, deepest
     * first. The old code disposed only the direct children: a
     * resident child that had itself refined (complete set shown,
     * then a sibling evicted) left its grandchildren resident,
     * loading or build-queued but unreachable once children was
     * nulled — residency the census still counted, admission
     * still paid for, and nothing could ever prune, plus a
     * loading grandchild could still build into an orphan mesh.
     * Budget bounds every disposal/cancellation (as in
     * shedResident); whatever the budget cannot reach stays
     * reachable under n.children for the next prune tick, hidden
     * under the visible parent so the surface never doubles. */
    for(const c of partial)hide(c);
    const stack=[];for(const c of partial)stack.push(c);
    const order=[],seenOrder=new Set();while(stack.length){const c=stack.pop();if(!c||typeof c!=='object'||seenOrder.has(c))continue;seenOrder.add(c);order.push(c);for(const k of c.children||[])stack.push(k);}
    order.sort((a,b)=>b.z-a.z);
    for(const c of order){
     if(!c.mesh&&!c.loading&&!c.buildQueued)continue;
     if(budget.left<=0)break;
     budget.left--;const wasResident=!!c.mesh;disposeOne(c);
     if(wasResident)stats.evictedIncomplete++;
    }
    busyMemo.clear(); /* disposal changed busy flags */
    const anyLeft=n.children.some(subtreeBusy);
    if(!anyLeft)n.children=null;
    return;
   }
  }
  if(n.children&&tick-n.lastRefine>grace&&n.mesh&&n.mesh.visible){
   /* Sequenced eviction: disposing a whole subtree at once (geometry +
    * imagery textures) is the same burst pattern as the screens/cabin
    * restore storm. Mobile disposes a few meshes per update, and the
    * parent is already visible, so the surface never holes. */
   const stack=[...n.children],seenPrune=new Set();let done=true;
   while(stack.length){const c=stack.pop();if(!c||typeof c!=='object'||seenPrune.has(c))continue;seenPrune.add(c);if(c.children)stack.push(...c.children);
    /* Perf audit: aborting/purging a loading or build-queued tile
     * is work too (abort + queue splice + image release); it used
     * to run unbounded beside the mesh budget in one tick. */
    if(c.mesh||c.loading||c.buildQueued){if(budget.left<=0){done=false;break;}budget.left--;}
    disposeOne(c);}
   if(done)n.children=null;
  }else if((_d98||0)<=64)for(const c of n.children||[])prune(c,budget,pressure,(_d98||0)+1,_seenP);} /* deep-local-98 depth guard, quadtree <=13 sane */
 function groundDistance(n,lat,lon){const b=n.b;const dx=longitudeGap(lon,b.west,b.east);const dy=Math.max(b.south-lat,0,lat-b.north);return Math.hypot(R*dy,R*dx*Math.max(.05,Math.cos(lat)));}
 function visit(n,lat,lon,h,screenH,frustum,_d98,_seen105){if(!n.mesh||(_d98||0)>64)return; /* deep-local-105: same shared-child DAG bound as prune — visit recursed per child with no seen set (exponential re-walk + stats.visible double-counted shared tiles). Seen Map node->shallowest depth this tick; mesh/depth refusal above does not mark seen, so a shallower path can still visit. Sane tree bit-identical. */
  const _seenV=_seen105||new Map(),_depthV=_d98||0;
  if(_seenV.has(n)&&_seenV.get(n)<=_depthV)return;_seenV.set(n,_depthV); /* deep-local-98: refine depth is maxZoom-capped (<=13); guard only stops a corrupt cycle */const b=n.b,ground=groundDistance(n,lat,lon),distance=Math.max(50,Math.hypot(h,ground));
  const error=R*Math.max(b.north-b.south,(b.east-b.west)*Math.cos(lat))/N,inView=!frustum||frustum.intersectsObject(n.mesh);
  const groundCap=Math.max(45000,1.3*Math.sqrt(h*(2*R+h))),errorPx=error*screenH/distance;
  /* Hysteresis: a tile that is refining keeps refining until the error
   * falls well below the enter threshold or it leaves the ground cap
   * by a margin, so dragging across the frustum/threshold edge does
   * not toggle parent<->children (and prune/reload) every sweep. */
  const refine=inView&&n.z>=0&&n.z<maxZoom&&ground<groundCap*(n.refining?1.15:1)&&errorPx>policy.errorThreshold*(n.refining?.6:1);
  n.refining=refine;n.last=tick;
  if(refine){n.lastRefine=tick;const cs=children(n);const sorted=cs.slice().sort((a,b)=>groundDistance(a,lat,lon)-groundDistance(b,lat,lon));
   /* Completion-first: sibling sets that are nearly resident load
    * before fresh fronts, so resident slots produce visible swaps
    * instead of hidden 1-3-of-4 sets that can never show. */
   const ready=cs.filter(c=>c.mesh||c.buildQueued).length;
   /* deep-local-88: a child inside its 60 s failure cooldown is
    * not a request. It used to enter requests, win an admission
    * slot on distance, be refused by load(), and the slot was
    * never refilled — nearest-failed tiles starved loadable
    * neighbours for the whole cooldown and inflated pressure.
    * Parent stays visible; the tile re-requests after cooldown. */
   for(const c of sorted)if(!c.mesh&&!c.loading&&!c.buildQueued&&(!c.failedAt||requestNow-c.failedAt>=60000)){c._reqGround=groundDistance(c,lat,lon);c._reqReady=ready;requests.add(c);}
   if(cs.every(c=>c.mesh)){n.mesh.visible=false;for(const c of sorted)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV);return;}}
  /* Display retention: resident children stay on screen through a
   * frustum excursion within the prune grace, so dragging away and
   * back does not swap parent<->children each sweep. Loading new
   * refinement still requires inView above. */
  if(n.children&&n.children.every(c=>c.mesh)&&tick-n.lastRefine<=policy.pruneTicks){
   n.mesh.visible=false;for(const c of n.children)visit(c,lat,lon,h,screenH,frustum,(_d98||0)+1,_seenV);return;}
  for(const c of n.children||[])hide(c);n.mesh.visible=true;stats.visible++;stats.level=Math.max(stats.level,n.z);
 }
 let lastLat=lat0,lastLon=lon0,requestNow=0; /* deep-local-88: one failure-cooldown clock per update tick */
 /* anticipate-2 proactive resident reduction (owner log
  * 2026-12-16 03:43Z): admission shedding never reduced the
  * resident set — 110/112 tiles rode through handoff and the
  * tab died. Evict farthest resident subtrees (parent mesh
  * stays/becomes visible, so no hole; nearest detail kept,
  * same textures/terrain, detail by distance only) until
  * resident <= target. Sequenced budget per call so disposal
  * itself is not a burst. */
 /* deep-local-112: while the Earth tile holder borrows these tiles
  * into the destination scene they ARE the drawn Earth — every
  * shed path (anticipateShed, handoff drain, release-duplicate and
  * this module's own anticipate-target shed in update) must hold.
  * The gate lives here, at the single shed entry, so no caller can
  * bypass it; app borrow/return flips it via setHolderActive. */
 let holderActive=false;
 function setHolderActive(v){holderActive=!!v;stats.holderActive=holderActive;return holderActive;}
 function shedResident(target,budget){
  if(holderActive)return {before:stats.resident,after:stats.resident,evicted:0,cancelled:0,gated:'earth-holder'}; /* deep-local-112 */
  if(!mobile||!Number.isFinite(target)||stats.resident<=target)return {before:stats.resident,after:stats.resident,evicted:0,cancelled:0};
  const before=stats.resident;let left=budget==null?24:budget,evicted=0,cancelled=0;
  /* takeover-seq: the first candidate subtree used to dispose
   * whole even when it exceeded the budget (disposal burst in
   * the handoff frame). Now at most `budget` resident tiles
   * dispose per call, deepest/farthest first; a partially shed
   * subtree keeps its remaining children hidden under the
   * visible parent and the next call continues the drain. */
  while(stats.resident>target&&left>0){
   let best=null,bestKey=null;
   /* deep-local-98: shed candidate scan + descendant collect were
    * hand recursion; iterative preorder/postorder, same order. */
   for(const r of roots)walk98(r,function(n){if(n.children&&n.mesh&&n.children.some(c=>c.mesh||c.loading||c.buildQueued)){
      const hidden=n.mesh.visible?0:1,key=[hidden,groundDistance(n,lastLat,lastLon),n.z];
      if(!bestKey||key[0]>bestKey[0]||(key[0]===bestKey[0]&&(key[1]>bestKey[1]||(key[1]===bestKey[1]&&key[2]>bestKey[2])))){best=n;bestKey=key;}}});
   if(!best)break;
   const descendants=[];
   {const _seenC=new Set(),_stackC=[{n:best,stage:0}];
    while(_stackC.length){const _f=_stackC[_stackC.length-1];
     if(_f.stage===0){_f.stage=1;
      if(!_f.n||typeof _f.n!=='object'||_seenC.has(_f.n)){_stackC.pop();continue;}
      _seenC.add(_f.n);
      const _kids=Array.isArray(_f.n.children)?_f.n.children:[];
      for(let i=_kids.length-1;i>=0;i--)_stackC.push({n:_kids[i],stage:0});
      continue;}
     _stackC.pop();
     if(_f.n!==best&&(_f.n.mesh||_f.n.loading||_f.n.buildQueued))descendants.push(_f.n);}}
   const _gd=new Map(descendants.map(c=>[c,groundDistance(c,lastLat,lastLon)]));descendants.sort((a,b)=>b.z-a.z||_gd.get(b)-_gd.get(a)); /* distance once per tile, not per comparison */
   let disposedHere=0;
   for(const c of descendants){
    if(left<=0||stats.resident<=target)break;
    const wasResident=!!c.mesh;
    disposeOne(c);disposedHere++;left--; /* budget bounds cancellations too: aborting a whole loading/build-queued subtree in one call was an unbounded burst */
    if(wasResident)evicted++;else cancelled++;
   }
   if(!disposedHere)break; /* no progress possible: never spin */
   if(!best.children.some(c=>c.mesh||c.loading||c.buildQueued))best.children=null;
   best.refining=false;best.mesh.visible=true;
  }
  stats.shedEvicted+=evicted;stats.residentTarget=target;
  return {before,after:stats.resident,evicted,cancelled};
 }
 let disposed=false;
 function update(camera){if(disposed)return;const now=performance.now();if(now-last<350)return;last=now;tick++;
  /* Polish23: read the central gate once per tick. Tile geometry
   * builds (build-queue drain) are admission too — on mobile they
   * wait while a heavy holder runs or evictions are undrained;
   * the parent tile stays visible, so no hole. */
  let evictionPending=0,heavyHolder=null;
  try{evictionPending=root.__evictionPending?.()||0;}catch(e){}
  try{heavyHolder=(typeof root.__heavyHolder==='function'?root.__heavyHolder():root.__heavyHolderKind)||null;}catch(e){}
  const buildHeld=mobile&&(heavyHolder||evictionPending>0); /* batch33 1 build/tick */
  for(let bi=0;!buildHeld&&bi<Math.min(mobile?1:8,warpBudget(root.UniverseSpeed?.get?.()).buildPerTick)&&buildQueue.length;bi++){const job=buildQueue.shift();job.n.buildQueued=false;
   if(nodes.get(job.n.id)!==job.n||job.n.mesh){releaseTileImage(job.image);stats.abandoned++;}
   else{try{geom(job.n,job.d,job.image);stats.loaded++;if(job.image)stats.imageryLoaded++;}catch(e){releaseTileImage(job.image);stats.failures++;}}}
  stats.buildQueued=buildQueue.length;stats.visible=0;stats.level=2;
  let vx=camera.position.x-origin.x,vy=camera.position.y-origin.y+R,vz=camera.position.z-origin.z;
  if(!Number.isFinite(vx)||!Number.isFinite(vy)||!Number.isFinite(vz)){const p=camera.position.clone?.().sub?.(origin);if(p){vx=p.x;vy=p.y+R;vz=p.z;}} /* duck-typed camera without x/y/z keeps the old clone path */
  const r=Math.hypot(vx,vy,vz),h=Math.max(0,r-R);
  // Rotate tangent frame back to geocentric coordinates.
  const q0=_e0*vx+_u0*vy+_s0*vz,q1=_e1*vx+_u1*vy+_s1*vz,q2=0*vx+_u2*vy+_s2*vz,lat=Math.asin(q2/r),lon=Math.atan2(q1,q0);
  // Refine visible tiles only, but retain their coarse parent when not in
  // view so a fast camera turn never exposes a missing part of Earth.
  let frustum=null;
  if(T.Frustum&&T.Matrix4&&camera.projectionMatrix&&camera.matrixWorldInverse){
   updateMatrixWorld98(camera);updateWorldMatrix98(parent,true,true);
   if(!_frustumPool||_frustumPoolT!==T){_frustumPool=new T.Frustum();_matrixPool=new T.Matrix4();_frustumPoolT=T;} /* deep-local-101 pooled, rebuilt per tick */
   frustum=_frustumPool.setFromProjectionMatrix(_matrixPool.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  }
  requests.clear();requestNow=Date.now();
  policy=refinePolicy(mobile,h,mobile?camera.userData?.renderViewportHeight:(typeof innerHeight!=='undefined'?innerHeight:800) /* batch176 */);
  const wb=warpBudget(root.UniverseSpeed?.get?.());stats.warp=wb.warp;
  if(mobile)policy={...policy,errorThreshold:policy.errorThreshold*wb.errorScale};
  const _visitSeen105=new Map();for(const n of roots.slice().sort((a,b)=>groundDistance(a,lat,lon)-groundDistance(b,lat,lon)))visit(n,lat,lon,h,policy.screenH,frustum,0,_visitSeen105);
  lastLat=lat;lastLon=lon;
  /* Proactive shed BEFORE admission: watchdog resident target
   * (pressure 75% / critical 57% of cap) shrinks the resident
   * set itself, farthest first, ahead of burst/handoff. */
  const anticipateTarget=root.__anticipateAdmission?.residentTarget;
  if(Number.isFinite(anticipateTarget))shedResident(anticipateTarget);
  const pressure=tilePressure(requests.size,stats.resident,stats.loading,maxResident);
  const budget={left:pressure?Math.max(policy.disposeBudget,4):policy.disposeBudget};const _pruneSeen105=new Map();for(const n of roots)prune(n,budget,pressure,0,_pruneSeen105);
  /* Queue shedding: admit only the nearest/most-complete requests
     up to the warp admission cap; the rest are dropped this tick
     (re-requested next tick if still wanted) instead of queueing
     unbounded demand behind a full residency. */
  const sorted=[...requests].sort((a,b)=>b._reqReady-a._reqReady||a._reqGround-b._reqGround);
  /* Normal-ascent admission cap too (real-time log 2026-12-15
     09:05Z, no warp/drag: queue 34, loading 0, resident 112/112,
     median frame 66->138 ms, killed 224 s): unbounded queued
     demand behind full residency is churn with no visible gain. */
  /* Anticipation shed: under watchdog pressure/critical, farthest
   * tile requests are shed first (detail by distance; nearest
   * detail and residency ceiling unchanged, no texture cut). */
  const anticipateAdmission=root.__anticipateAdmission?.tileAdmission;
  /* Eviction drain before tile admission (takeover-seq): the
   * app publishes queued budgeted evictions (app dispose queue
   * + cold/geometry queues, drained a chunk first); the pure
   * policy holds admission while they drain at high committed
   * residency and never admits past the committed ceiling
   * (resident+loading+buildQueued). Shed/prune above already
   * ran this tick; this gates NEW loads on the drain. */
  stats.evictionPending=evictionPending;stats.heavyHolder=heavyHolder;
  const admissionCap=Math.min(wb.admission,mobile?12:Infinity,Number.isFinite(anticipateAdmission)?anticipateAdmission:Infinity);
  const decision=root.UniverseAnticipate?.tileAdmissionDecision
   ?root.UniverseAnticipate.tileAdmissionDecision({resident:stats.resident,loading:stats.loading,buildQueued:buildQueue.length,cap:maxResident,residentTarget:Number.isFinite(anticipateTarget)?anticipateTarget:null,evictionPending,admissionCap,constrained:mobile,heavyHolder})
   :{admit:admissionCap,reason:'admit'};
  stats.admissionHeld=decision.admit>0?null:decision.reason;
  stats.committed=stats.resident+stats.loading+buildQueue.length;
  stats.requestsShed+=Math.max(0,sorted.length-decision.admit);
  const concurrency=Math.min(root.UniverseRuntime?.quality().tileConcurrency||4,wb.concurrency);
  let started=0;
  /* deep-local-88 refill: walk past refused requests (failure
   * cooldown raced in, node pruned) until the admission slots are
   * actually started or requests run out — a refused slot is
   * refilled by the next-nearest loadable tile, not lost. The
   * concurrency/residency ceilings still break the walk. */
  for(const n of sorted){if(started>=decision.admit)break;if(stats.loading>=concurrency||stats.resident+stats.loading+buildQueue.length>=Math.min(maxResident,Number.isFinite(anticipateTarget)?anticipateTarget:maxResident))break;if(nodes.get(n.id)===n&&load(n))started++;}
  stats.requestsQueued=started; /* polish8: was admitted.length — requests concurrency/cap never started read as queued load in the log */
  stats.committed=stats.resident+stats.loading+buildQueue.length;
 }
 roots.forEach(n=>n.mesh.visible=true);
 /* deep-local-82 unmount: no dispose path existed — roots, queue
  * imagery, atlas material and closures were session-pinned behind
  * the Earth surf pin. Idempotent; atlas texture itself is the
  * caller's shared registry ref and is NOT disposed here. */
 function dispose(){
  if(disposed)return false;disposed=true;
  for(const job of buildQueue)releaseTileImage(job.image);
  buildQueue.length=0;requests.clear();
  for(const n of [...nodes.values()])disposeOne(n);
  nodes.clear();roots.length=0;
  mat.dispose();parent.removeFromParent();
  stats.resident=0;stats.loading=0;stats.buildQueued=0;stats.visible=0;stats.committed=0;stats.nodes=0;
  return true;
 }
 return {update,stats,parent,shedResident,setHolderActive,dispose,setAtlas(texture){mat.map=texture;mat.needsUpdate=true;},async settle(camera,ms=10000){/* deep-local-104: ms=Infinity/huge looped settle forever; live callers pass 3500/14000. */const wait=Number.isFinite(ms)?Math.max(0,Math.min(60000,ms)):10000;const end=performance.now()+wait;do{update(camera);await new Promise(r=>setTimeout(r,400));}while(performance.now()<end);update(camera);}};
}

  return { mount: mount };
  });
})(typeof window !== 'undefined' ? window : globalThis);
