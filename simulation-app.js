/* simulation generated; do not edit. */
window.__UNIVERSE_ENTRY_LOCK='simulation';

window.addEventListener('error',function(e){ if(/importScripts|universe-(fluid|flight|terrain|scenery-lod)-worker/.test(String(e.message||'')+' '+(e.filename||'')))return;var d=document.getElementById('err');if(d){d.style.display='block';d.textContent='Something interrupted the 3D view: '+(e.message||'error')}});
(function(){
"use strict";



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

var MAX_RENDER_DEPTH98=1024;
var MAX_RENDER_NODES98=(typeof MAX_WALK98==='number'&&MAX_WALK98>0)?MAX_WALK98:250000;
var RENDER_GUARD_REVALIDATE_MS98=5000;
var renderGuardStats98={validations:0,cacheHits:0,nodesChecked:0,rendersGuarded:0,compilesGuarded:0,rendersSkipped:0,compilesSkipped:0,addRejected:0,attachRejected:0,cyclesPruned:0,sharedPruned:0,invalidPruned:0,deepPruned:0,truncatedPruned:0,parentFixed:0,unrepairable:0,invalidRoots:0,mutations:0};
var _renderGuardEpoch98=0;
var _renderGuardCache98=(typeof WeakMap==='function')?new WeakMap():null;




var _renderGuardStamp98=(typeof Symbol==='function')?Symbol('universeRenderGuard98'):null;
var _renderGuardVisitId98=0;
var _renderGuardLastEventMs98=0;
function _renderGuardRecord98(kind,data){
 var now=Date.now();
 if(_renderGuardLastEventMs98&&now-_renderGuardLastEventMs98<5000)return;
 _renderGuardLastEventMs98=now;
 try{if(typeof window!=='undefined'&&window.UniverseFlightRecorder&&window.UniverseFlightRecorder.event)window.UniverseFlightRecorder.event('render-graph-guard',Object.assign({kind:kind},data||{}),true);}catch(e){}
}
function _renderGraphMutated98(){_renderGuardEpoch98++;renderGuardStats98.mutations++;}
function _isRenderNode98(o){return !!o&&typeof o==='object'&&o.isObject3D===true;}
function _renderGuardName98(o){return (o&&(o.name||o.type))?String(o.name||o.type).slice(0,80):'';}
function validateRenderGraph98(root,opts){
 opts=opts||{};
 if(!_isRenderNode98(root)){renderGuardStats98.invalidRoots++;return{ok:false,nodes:0,pruned:0,cached:false};}
 var now=(typeof opts.now==='number')?opts.now:Date.now();
 var epoch=_renderGuardEpoch98;
 if(!opts.force&&_renderGuardCache98){
  var hit=_renderGuardCache98.get(root);
  if(hit&&hit.epoch===epoch&&(now-hit.at)<RENDER_GUARD_REVALIDATE_MS98){renderGuardStats98.cacheHits++;return{ok:true,nodes:hit.nodes,pruned:0,cached:true};}
 }
 var maxDepth=(typeof opts.maxDepth==='number')?opts.maxDepth:MAX_RENDER_DEPTH98;
 var maxNodes=(typeof opts.maxNodes==='number')?opts.maxNodes:MAX_RENDER_NODES98;
 if(_renderGuardVisitId98>1000000000)_renderGuardVisitId98=0;
 var visitId=++_renderGuardVisitId98;
 var visitedFallback=null;
 function seen98(o){
  if(_renderGuardStamp98&&o[_renderGuardStamp98]===visitId)return true;
  return !!(visitedFallback&&visitedFallback.has(o));
 }
 function mark98(o){
  if(_renderGuardStamp98){
   try{o[_renderGuardStamp98]=visitId;}catch(e){}
   if(o[_renderGuardStamp98]===visitId)return;
  }
  if(!visitedFallback)visitedFallback=new Set();
  visitedFallback.add(o);
 }
 mark98(root);
 var stack=[root],depths=[0],indexes=[0];
 var nodes=1,pruned=0,cycles=0,shared=0,invalid=0,deep=0,truncated=0,fixed=0;
 function fail(){
  renderGuardStats98.unrepairable++;
  _renderGuardRecord98('unrepairable',{root:_renderGuardName98(root),nodes:nodes,pruned:pruned});
  return{ok:false,nodes:nodes,pruned:pruned,cached:false};
 }
 while(stack.length){
  var node=stack[stack.length-1],depth=depths[depths.length-1];
  var kids=node.children;
  if(!Array.isArray(kids)){
   try{node.children=[];}catch(e){return fail();}
   if(!Array.isArray(node.children))return fail();
   invalid++;pruned++;kids=node.children;
  }
  var idx=indexes[indexes.length-1];
  if(idx>=kids.length){stack.pop();depths.pop();indexes.pop();continue;}
  indexes[indexes.length-1]=idx+1;
  var child=kids[idx],reason=null;
  if(!_isRenderNode98(child))reason='invalid';
  else if(seen98(child))reason=(stack.indexOf(child)>=0)?'cycle':'shared';
  else if(depth+1>maxDepth)reason='deep';
  else if(nodes>=maxNodes)reason='truncated';
  if(reason){
   try{kids.splice(idx,1);}catch(e){return fail();}
   indexes[indexes.length-1]=idx;
   pruned++;
   if(reason==='cycle')cycles++;
   else if(reason==='shared')shared++;
   else if(reason==='invalid')invalid++;
   else if(reason==='deep')deep++;
   else truncated++;
   if(child===node){try{node.parent=null;fixed++;}catch(e){}}
   continue;
  }
  mark98(child);nodes++;
  if(child.parent!==node){try{child.parent=node;fixed++;}catch(e){}}
  stack.push(child);depths.push(depth+1);indexes.push(0);
 }
 if(root.parent&&(root.parent===root||seen98(root.parent))){
  try{root.parent=null;fixed++;}catch(e){}
 }
 renderGuardStats98.validations++;
 renderGuardStats98.nodesChecked+=nodes;
 renderGuardStats98.cyclesPruned+=cycles;
 renderGuardStats98.sharedPruned+=shared;
 renderGuardStats98.invalidPruned+=invalid;
 renderGuardStats98.deepPruned+=deep;
 renderGuardStats98.truncatedPruned+=truncated;
 renderGuardStats98.parentFixed+=fixed;
 if(_renderGuardCache98)_renderGuardCache98.set(root,{epoch:epoch,at:now,nodes:nodes});
 if(pruned||fixed)_renderGuardRecord98('repair',{root:_renderGuardName98(root),nodes:nodes,pruned:pruned,cycles:cycles,shared:shared,invalid:invalid,deep:deep,truncated:truncated,parentFixed:fixed});
 return{ok:true,nodes:nodes,pruned:pruned,cached:false};
}
function _renderGuardWouldCycle98(parent,object){
 var n=parent,steps=0;
 while(n&&typeof n==='object'){
  if(n===object)return 'cycle';
  steps++;
  if(steps>MAX_RENDER_DEPTH98)return 'deep';
  n=n.parent;
 }
 return null;
}
function installRenderCycleGuard98(T){
 var proto=T&&T.Object3D&&T.Object3D.prototype;
 if(!proto||proto.__renderGuard98)return false;
 var origAdd=proto.add,origRemove=proto.remove,origRemoveFromParent=proto.removeFromParent,origClear=proto.clear,origAttach=proto.attach;
 if(typeof origAdd!=='function')return false;
 proto.add=function(){
  var kept=[];
  for(var i=0;i<arguments.length;i++){
   var object=arguments[i];
   if(_isRenderNode98(object)){
    var bad=_renderGuardWouldCycle98(this,object);
    if(bad){
     renderGuardStats98.addRejected++;
     _renderGuardRecord98('add-rejected',{reason:bad,parent:_renderGuardName98(this),child:_renderGuardName98(object)});
     continue;
    }
   }
   kept.push(object);
  }
  for(var j=0;j<kept.length;j++)origAdd.call(this,kept[j]);
  if(kept.length)_renderGraphMutated98();
  return this;
 };
 if(typeof origRemove==='function')proto.remove=function(){
  var before=Array.isArray(this.children)?this.children.length:0;
  var r=origRemove.apply(this,arguments);
  if(Array.isArray(this.children)&&this.children.length!==before)_renderGraphMutated98();
  return r;
 };
 if(typeof origRemoveFromParent==='function')proto.removeFromParent=function(){
  var had=!!this.parent;
  var r=origRemoveFromParent.apply(this,arguments);
  if(had&&!this.parent)_renderGraphMutated98();
  return r;
 };
 if(typeof origClear==='function')proto.clear=function(){
  var before=Array.isArray(this.children)?this.children.length:0;
  var r=origClear.apply(this,arguments);
  if(before)_renderGraphMutated98();
  return r;
 };
 if(typeof origAttach==='function')proto.attach=function(object){
  if(_isRenderNode98(object)){
   var bad=_renderGuardWouldCycle98(this,object);
   if(bad){
    renderGuardStats98.attachRejected++;
    _renderGuardRecord98('attach-rejected',{reason:bad,parent:_renderGuardName98(this),child:_renderGuardName98(object)});
    return this;
   }
  }
  var r=origAttach.apply(this,arguments);
  _renderGraphMutated98();
  return r;
 };
 try{Object.defineProperty(proto,'__renderGuard98',{value:true});}
 catch(e){try{proto.__renderGuard98=true;}catch(e2){}}
 return true;
}
if(typeof attach98==='function'){
 var _attach98Unguarded=attach98;
 attach98=function(parent,object){
  if(_isRenderNode98(parent)&&_isRenderNode98(object)){
   var bad=_renderGuardWouldCycle98(parent,object);
   if(bad){
    renderGuardStats98.attachRejected++;
    _renderGuardRecord98('attach-rejected',{reason:bad,parent:_renderGuardName98(parent),child:_renderGuardName98(object)});
    return parent;
   }
  }
  var r=_attach98Unguarded(parent,object);
  _renderGraphMutated98();
  return r;
 };
}
function wrapRenderer98(renderer){
 if(!renderer||(typeof renderer!=='object'&&typeof renderer!=='function')||renderer.__renderGuard98)return renderer;
 var origRender=renderer.render,origCompile=renderer.compile,origCompileAsync=renderer.compileAsync;
 if(typeof origRender!=='function'&&typeof origCompile!=='function')return renderer;
 function guardRoots(roots){
  for(var i=0;i<roots.length;i++){
   if(roots[i]==null)continue;
   if(!validateRenderGraph98(roots[i]).ok)return false;
  }
  return true;
 }
 if(typeof origRender==='function')renderer.render=function(scene,camera){
  renderGuardStats98.rendersGuarded++;
  if(!_isRenderNode98(scene)||!_isRenderNode98(camera)){
   renderGuardStats98.invalidRoots++;
   renderGuardStats98.rendersSkipped++;
   _renderGuardRecord98('render-skipped',{root:_renderGuardName98(scene)});
   return undefined;
  }
  if(!guardRoots([scene,camera])){
   renderGuardStats98.rendersSkipped++;
   _renderGuardRecord98('render-skipped',{root:_renderGuardName98(scene)});
   return undefined;
  }
  return origRender.apply(renderer,arguments);
 };
 if(typeof origCompile==='function')renderer.compile=function(scene,camera,targetScene){
  renderGuardStats98.compilesGuarded++;
  if(!_isRenderNode98(scene)||!_isRenderNode98(camera)||!guardRoots([scene,targetScene,camera])){
   renderGuardStats98.compilesSkipped++;
   _renderGuardRecord98('compile-skipped',{root:_renderGuardName98(scene)});
   return new Set();
  }
  return origCompile.apply(renderer,arguments);
 };
 if(typeof origCompileAsync==='function')renderer.compileAsync=function(scene,camera,targetScene){
  renderGuardStats98.compilesGuarded++;
  if(!_isRenderNode98(scene)||!_isRenderNode98(camera)||!guardRoots([scene,targetScene,camera])){
   renderGuardStats98.compilesSkipped++;
   _renderGuardRecord98('compile-skipped',{root:_renderGuardName98(scene)});
   return Promise.resolve(scene);
  }
  return origCompileAsync.apply(renderer,arguments);
 };
 try{Object.defineProperty(renderer,'__renderGuard98',{value:true});}
 catch(e){try{renderer.__renderGuard98=true;}catch(e2){}}
 return renderer;
}
var UniverseRenderGuard98={stats:renderGuardStats98,validate:validateRenderGraph98,install:installRenderCycleGuard98,wrapRenderer:wrapRenderer98,maxDepth:MAX_RENDER_DEPTH98,maxNodes:MAX_RENDER_NODES98};
try{if(typeof window!=='undefined')window.UniverseRenderGuard98=UniverseRenderGuard98;}catch(e){}
try{installRenderCycleGuard98(typeof THREE!=='undefined'?THREE:null);}catch(e){}


function fetchBounded89(url,init){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 if(ctl&&init&&init.signal){if(init.signal.aborted)ctl.abort();else init.signal.addEventListener?.('abort',()=>ctl.abort(),{once:true});}
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{timer=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}reject(Error('Fetch timed out: '+url));},15000);if(timer&&timer.unref)timer.unref();});
 const run=Promise.resolve().then(()=>fetch(url,ctl?{...init,signal:ctl.signal}:init));
 run.catch(()=>{});
 return Promise.race([run,timeout]);
}

var PLANETS=[
 {id:'earth',name:'Earth',a:1.00000261,e:0.01671123,I:-0.00001531,L:100.46457166,lp:102.93768193,om:0,period:365.256,rates:[0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0],t2:[1.00000018,0.01673163,-0.00054346,100.46691572,102.93005885,-5.11260389,-0.00000003,-0.00003661,-0.01337178,35999.37306329,0.31795260,-0.24123856],rotH:23.9345,tilt:23.44,diam:'12,742 km',mass:'5.97×10²⁴ kg',grav:'9.8 m/s²',temp:'15 °C mean',atmo:'78% N₂, 21% O₂',moons:1,color:0x3b82f6,vr:1.55,fact:'Our home — the only known planet with liquid-water oceans, breathable air and life. Its 23.44° axial tilt, shown in the scene, drives the seasons as it orbits. The axis itself slowly precesses — one full circle in about 25,800 years — with a small 18.6-year nutation nod from the Moon; both are in the drawn pole (IERS CIP), so the north pole has moved about 0.15° since J2000. The drawn rotation also follows UT1, Earth’s own clock, not just UTC: leap seconds keep the two within 0.9 s, and that difference is in the meridian. The pole itself wobbles against the crust — polar motion, about 0.36 arcsec (11 m) today from the annual plus 435-day Chandler wobble — and that wobble is in the drawn frame too.'},
 {id:'mars',name:'Mars',a:1.52371034,e:0.09339410,I:1.84969142,L:-4.55343205,lp:-23.94362959,om:49.55953891,period:686.980,rates:[0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343],t2:[1.52371243,0.09336511,1.85181869,-4.56813164,-23.91744784,49.71320984,0.00000097,0.00009149,-0.00724757,19140.29934243,0.45223625,-0.26852431],rotH:24.6229,tilt:25.19,diam:'6,779 km',mass:'6.42×10²³ kg',grav:'3.7 m/s²',temp:'−63 °C mean',atmo:'95% CO₂, thin',moons:2,color:0xea580c,vr:1.15,fact:'Home to Olympus Mons, the tallest volcano in the solar system — about two and a half times Everest’s height above sea level. Its two small moons, Phobos and Deimos, are captured in the scene with their real periods.'},
 {id:'jupiter',name:'Jupiter',a:5.20288700,e:0.04838624,I:1.30439695,L:34.39644051,lp:14.72847983,om:100.47390909,period:4332.589,rates:[-0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106],t2:[5.20248019,0.04853590,1.29861416,34.33479152,14.27495244,100.29282654,-0.00002864,0.00018026,-0.00322699,3034.90371757,0.18199196,0.13024619,-0.00012452,0.06064060,-0.35635438,38.35125000],rotH:9.925,tilt:3.13,diam:'139,820 km',mass:'1.90×10²⁷ kg',grav:'24.8 m/s²',temp:'−110 °C cloud tops',atmo:'90% H₂, 10% He',moons:115,color:0xd6b48a,vr:4.1,fact:'The giant. Its Great Red Spot is a storm wider than Earth that has raged for centuries. It rotates in under 10 hours — the fastest spin of any planet — and hosts 115 known moons.'},
];

void 0;


var SPIN_POLE={
 sun:{a0:286.13,d0:63.87},mercury:{a0:281.0103,d0:61.4155},venus:{a0:272.76,d0:67.16},
 earth:{a0:0,d0:90},mars:{a0:317.269202,d0:54.432516},jupiter:{a0:268.056595,d0:64.495303},
 saturn:{a0:40.589,d0:83.537},uranus:{a0:257.311,d0:-15.175},neptune:{a0:299.36,d0:43.46},
 ceres:{a0:291.42744,d0:66.76033},pluto:{a0:132.993,d0:-6.163},haumea:{a0:282.9,d0:-9.7},
 makemake:{a0:270,d0:66.560719},eris:{a0:36.17,d0:44.51}};
var HAUMEA_POLE=SPIN_POLE.haumea;

var MOON_POLE={
 moon:{a0:269.9949,d0:66.5392},phobos:{a0:317.67071657,d0:52.88627266},deimos:{a0:316.65705808,d0:53.50992033},
 io:{a0:268.05,d0:64.50},europa:{a0:268.08,d0:64.51},ganymede:{a0:268.20,d0:64.57},callisto:{a0:268.72,d0:64.83},amalthea:{a0:268.05,d0:64.49},
 mimas:{a0:40.66,d0:83.52},enceladus:{a0:40.66,d0:83.52},tethys:{a0:40.66,d0:83.52},dione:{a0:40.66,d0:83.52},
 rhea:{a0:40.38,d0:83.55},titan:{a0:39.4827,d0:83.4279},iapetus:{a0:318.16,d0:75.03},
 miranda:{a0:257.43,d0:-15.08},ariel:{a0:257.43,d0:-15.10},umbriel:{a0:257.43,d0:-15.10},titania:{a0:257.43,d0:-15.10},oberon:{a0:257.43,d0:-15.10},
 triton:{a0:299.36,d0:41.17},proteus:{a0:299.27,d0:42.91},charon:{a0:132.993,d0:-6.163}};

var _poleTmp=[0,0];
function _sinD(x){return Math.sin((x%360)*D2R)}
function _cosD(x){return Math.cos((x%360)*D2R)}

var _earthFrameCache=[0,0,0,0,0,0,0,0,0],_earthFrameCacheD=null,_earthFrameTmp=[0,0,0,0,0,0,0,0,0];

var _LEAP_D=[-10045.5,-9861.5,-9496.5,-9131.5,-8766.5,-8400.5,-8035.5,-7670.5,-7305.5,-6758.5,-6393.5,-6028.5,-5297.5,-4383.5,-3652.5,-3287.5,-2740.5,-2375.5,-2010.5,-1461.5,-914.5,-365.5,2191.5,3287.5,4564.5,5659.5,6209.5];
var _DT_D=[-10227.5,-9861.5,-9496.5,-9131.5,-8766.5,-8400.5,-8035.5,-7670.5,-7305.5,-6939.5,-6574.5,-6209.5,-5844.5,-5478.5,-5113.5,-4748.5,-4383.5,-4017.5,-3652.5,-3287.5,-2922.5,-2556.5,-2191.5,-1826.5,-1461.5,-1095.5,-730.5,-365.5,-0.5,365.5,730.5,1095.5,1460.5,1826.5,2191.5,2556.5,2921.5,3287.5,3652.5,4017.5,4382.5,4748.5,5113.5,5478.5,5843.5,6209.5,6574.5,6939.5,7304.5,7670.5,8035.5,8400.5,8765.5,9131.5,9496.5,9845.5,9861.5];
var _DT_V=[42.23,43.37,44.49,45.48,46.46,47.52,48.53,49.59,50.54,51.38,52.17,52.96,53.79,54.34,54.87,55.32,55.82,56.30,56.86,57.57,58.31,59.12,59.99,60.78,61.63,62.30,62.97,63.47,63.8285,64.0908,64.2998,64.4734,64.5736,64.6876,64.8452,65.1464,65.4573,65.7768,66.0699,66.3246,66.6030,66.9069,67.2810,67.6439,68.1024,68.5927,68.9676,69.2202,69.3612,69.3594,69.2945,69.2039,69.1752,69.1377,69.1099,69.2855,69.30];
function taiMinusUtcSec(d){var v=10;for(var i=0;i<_LEAP_D.length;i++){if(d<_LEAP_D[i])break;v=11+i;}return v;}
function deltaTSec(d){
 if(d<_DT_D[0]){var y=2000+(d+0.5)/365.25,t;
  if(y<1900){var u=(y-1820)/100;return -20+32*u*u;}
  if(y<1920){t=y-1900;return -2.79+1.494119*t-0.0598939*t*t+0.0061966*t*t*t-0.000197*t*t*t*t;}
  if(y<1941){t=y-1920;return 21.20+0.84493*t-0.076100*t*t+0.0020936*t*t*t;}
  if(y<1961){t=y-1950;return 29.07+0.407*t-t*t/233+t*t*t/2547;}
  t=y-1975;return 45.45+1.067*t-t*t/260-t*t*t/718;}
 if(d>=_DT_D[_DT_D.length-1]){var yr=(d-_DT_D[_DT_D.length-1])/365.25;
  return 69.30+0.25*yr+0.0031*yr*yr;}
 var lo=0,hi=_DT_D.length-1;while(hi-lo>1){var mid=(lo+hi)>>1;if(d>=_DT_D[mid])lo=mid;else hi=mid;}
 return _DT_V[lo]+(_DT_V[hi]-_DT_V[lo])*(d-_DT_D[lo])/(_DT_D[hi]-_DT_D[lo]);
}
var _ttCacheD=null,_ttCacheV=0,_ut1CacheD=null,_ut1CacheV=0;
function ttMinusClockSec(d){
 if(d===_ttCacheD)return _ttCacheV;
 _ttCacheV=d<_DT_D[0]?deltaTSec(d):32.184+taiMinusUtcSec(d);_ttCacheD=d;return _ttCacheV;}
function ut1MinusClockSec(d){
 if(d===_ut1CacheD)return _ut1CacheV;
 _ut1CacheV=d<_DT_D[0]?0:32.184+taiMinusUtcSec(d)-deltaTSec(d);_ut1CacheD=d;return _ut1CacheV;}

var _pmTmp=[0,0];
function polarMotionArcsec(d,out){
 out=out||_pmTmp;
 var dd=d-9811.5,yr=dd/365.25,A=2*Math.PI*yr,C=2*Math.PI*dd/435;
 out[0]=0.1607+0.001677*yr-0.0219*Math.cos(A)-0.1023*Math.sin(A)
   -0.0122*Math.cos(C)+0.0420*Math.sin(C);
 out[1]=0.3712+0.003460*yr-0.0881*Math.cos(A)+0.0171*Math.sin(A)
   +0.0420*Math.cos(C)+0.0122*Math.sin(C);
 return out;
}
function gmstDeg(d){var T=d/36525,g=(280.46061837+360.98564736629*d+0.000387933*T*T-T*T*T/38710000)%360;return g<0?g+360:g;}
function earthFrameEq(d,out){
 out=out||_earthFrameTmp;
 if(d!==_earthFrameCacheD){
  var T=(d+ttMinusClockSec(d)/86400)/36525,AS=D2R/3600,T2=T*T,T3=T2*T,T4=T3*T,T5=T4*T;
  var zeta=(2.650545+2306.083227*T+0.2988499*T2+0.01801828*T3-0.000005971*T4-0.0000003173*T5)*AS;
  var theta=(2004.191903*T-0.4294934*T2-0.04182264*T3-0.000007089*T4-0.0000001274*T5)*AS;
  var zA=(-2.650545+2306.077181*T+1.0927348*T2+0.01826837*T3-0.000028596*T4-0.0000002904*T5)*AS;
  var eps=(84381.406-46.836769*T-0.0001831*T2+0.00200340*T3-0.000000576*T4-0.0000000434*T5)*AS;
  var om=(125.04452-1934.136261*T)*D2R,ls2=(560.933+72001.5396*T)*D2R  ;
  var dpsi=(-17.20*Math.sin(om)-1.32*Math.sin(ls2))*AS;
  var deps=(9.20*Math.cos(om)+0.20*Math.cos(ls2))*AS,epst=eps+deps;
  var gast=(gmstDeg(d+ut1MinusClockSec(d)/86400)+dpsi*Math.cos(eps)/D2R)*D2R;
  var cz=Math.cos(zeta),sz=Math.sin(zeta),ct=Math.cos(theta),st=Math.sin(theta),
      czz=Math.cos(zA),szz=Math.sin(zA);

  var p00=czz*ct*cz-szz*sz,p01=-czz*ct*sz-szz*cz,p02=-czz*st,
      p10=szz*ct*cz+czz*sz,p11=-szz*ct*sz+czz*cz,p12=-szz*st,
      p20=st*cz,p21=-st*sz,p22=ct;

  var cp=Math.cos(dpsi),sp=Math.sin(dpsi),ce=Math.cos(eps),se=Math.sin(eps),
      cet=Math.cos(epst),set=Math.sin(epst);
  var n00=cp,n01=-sp*ce,n02=-sp*se,
      n10=sp*cet,n11=cp*ce*cet+se*set,n12=cp*se*cet-ce*set,
      n20=sp*set,n21=cp*ce*set-se*cet,n22=cp*se*set+ce*cet;





  var m00=n00*p00+n01*p10+n02*p20,m01=n00*p01+n01*p11+n02*p21,m02=n00*p02+n01*p12+n02*p22,
      m10=n10*p00+n11*p10+n12*p20,m11=n10*p01+n11*p11+n12*p21,m12=n10*p02+n11*p12+n12*p22,
      cg=Math.cos(gast),sg=Math.sin(gast),f=_earthFrameCache;
  var tx=cg*m00+sg*m10,ty=cg*m01+sg*m11,tz=cg*m02+sg*m12,
      cx=n20*p00+n21*p10+n22*p20,cy=n20*p01+n21*p11+n22*p21,cz2=n20*p02+n21*p12+n22*p22,
      ux=cy*tz-cz2*ty,uy=cz2*tx-cx*tz,uz=cx*ty-cy*tx;
  var pm=polarMotionArcsec(d),px=pm[0]*AS,py=pm[1]*AS,
      nz=1/Math.sqrt(1+px*px+py*py),nx=1/Math.sqrt(1+px*px);
  f[6]=(-px*tx+py*ux+cx)*nz;f[7]=(-px*ty+py*uy+cy)*nz;f[8]=(-px*tz+py*uz+cz2)*nz;
  f[0]=(tx+px*cx)*nx;f[1]=(ty+px*cy)*nx;f[2]=(tz+px*cz2)*nx;
  f[3]=f[7]*f[2]-f[8]*f[1];f[4]=f[8]*f[0]-f[6]*f[2];f[5]=f[6]*f[1]-f[7]*f[0];
  _earthFrameCacheD=d;
 }
 for(var i=0;i<9;i++)out[i]=_earthFrameCache[i];
 return out;
}
function poleAtDeg(id,d,out,ttSec){
 out=out||_poleTmp;
 if(id==='earth'){var ef=earthFrameEq(d);
  out[0]=((Math.atan2(ef[7],ef[6])/D2R)+360)%360;
  out[1]=Math.asin(Math.max(-1,Math.min(1,ef[8])))/D2R;return out;}
 if(id==='nereid')return poleAtDeg('neptune',d,out);
 var base=SPIN_POLE[id]||MOON_POLE[id];
 if(!base){out[0]=0;out[1]=90;return out;}
 var a=base.a0,dec=base.d0,T=(d+(ttSec===undefined?ttMinusClockSec(d):ttSec)/86400)/36525;
 switch(id){
  case 'mercury': a-=0.0328*T; dec-=0.0049*T; break;
  case 'mars':
   a+=-0.10927547*T+0.000068*_sinD(198.991226+19139.4819985*T)
     +0.000238*_sinD(226.292679+38280.8511281*T)
     +0.000052*_sinD(249.663391+57420.7251593*T)
     +0.000009*_sinD(266.183510+76560.6367950*T)
     +0.419057*_sinD(79.398797+0.5042615*T);
   dec+=-0.05827105*T+0.000051*_cosD(122.433576+19139.9407476*T)
     +0.000141*_cosD(43.058401+38280.8753272*T)
     +0.000031*_cosD(57.663379+57420.7517205*T)
     +0.000005*_cosD(79.476401+76560.6495004*T)
     +1.591274*_cosD(166.325722+0.5042615*T);
   break;
  case 'jupiter': {
   var Ja=99.360714+4850.4046*T,Jb=175.895369+1191.9605*T,
       Jc=300.323162+262.5475*T,Jd=114.012305+6070.2476*T,
       Je=49.511251+64.3000*T;
   a+=-0.006499*T+0.000117*_sinD(Ja)+0.000938*_sinD(Jb)
     +0.001432*_sinD(Jc)+0.000030*_sinD(Jd)+0.002150*_sinD(Je);
   dec+=0.002413*T+0.000050*_cosD(Ja)+0.000404*_cosD(Jb)
     +0.000617*_cosD(Jc)-0.000013*_cosD(Jd)+0.000926*_cosD(Je);
   break; }
  case 'saturn': a-=0.036*T; dec-=0.004*T; break;
  case 'neptune': { var N=357.85+52.316*T;
   a+=0.70*_sinD(N); dec-=0.51*_cosD(N); break; }
  case 'moon': {


   var E1=125.045-1935.5364525*T,E2=250.089-3871.072905*T,
       E3=260.008+475263.3328725*T,E4=176.625+487269.629985*T,
       E6=311.589+964468.49931*T,E7=134.963+477198.869325*T,
       E10=15.134-5806.6093575*T,E13=25.053+473327.79642*T;
   a+=0.0031*T-3.8787*_sinD(E1)-0.1204*_sinD(E2)+0.0700*_sinD(E3)
     -0.0172*_sinD(E4)+0.0072*_sinD(E6)-0.0052*_sinD(E10)
     +0.0043*_sinD(E13);
   dec+=0.0130*T+1.5419*_cosD(E1)+0.0239*_cosD(E2)-0.0278*_cosD(E3)
     +0.0068*_cosD(E4)-0.0029*_cosD(E6)+0.0009*_cosD(E7)
     +0.0008*_cosD(E10)-0.0009*_cosD(E13);
   break; }
  case 'phobos': {
   var M1=190.72646643+15917.10818695*T,M2=21.46892470+31834.27934054*T,
       M3=332.86082793+19139.89694742*T,M4=394.93256437+38280.79631835*T;
   a+=-0.10844326*T-1.78428399*_sinD(M1)+0.02212824*_sinD(M2)
     -0.01028251*_sinD(M3)-0.00475595*_sinD(M4);
   dec+=-0.06134706*T-1.07516537*_cosD(M1)+0.00668626*_cosD(M2)
     -0.00648740*_cosD(M3)+0.00281576*_cosD(M4);
   break; }
  case 'deimos': {
   var M6=121.46893664+660.22803474*T,M7=231.05028581+660.99123540*T,
       M8=251.37314025+1320.50145245*T,M9=217.98635955+38279.96125550*T,
       M10=196.19729402+19139.83628608*T;
   a+=-0.10518014*T+3.09217726*_sinD(M6)+0.22980637*_sinD(M7)
     +0.06418655*_sinD(M8)+0.02533537*_sinD(M9)+0.00778695*_sinD(M10);
   dec+=-0.05979094*T+1.83936004*_cosD(M6)+0.14325320*_cosD(M7)
     +0.01911409*_cosD(M8)-0.01482590*_cosD(M9)+0.00192430*_cosD(M10);
   break; }
  case 'amalthea': { var J1=73.32+91472.9*T;
   a+=-0.009*T-0.84*_sinD(J1)+0.01*_sinD(2*J1);
   dec+=0.003*T-0.36*_cosD(J1); break; }
  case 'io': { var J3=283.90+4850.7*T,J4=355.80+1191.3*T;
   a+=-0.009*T+0.094*_sinD(J3)+0.024*_sinD(J4);
   dec+=0.003*T+0.040*_cosD(J3)+0.011*_cosD(J4); break; }
  case 'europa': {
   var J4e=355.80+1191.3*T,J5=119.90+262.1*T,
       J6=229.80+64.3*T,J7=352.25+2382.6*T;
   a+=-0.009*T+1.086*_sinD(J4e)+0.060*_sinD(J5)+0.015*_sinD(J6)+0.009*_sinD(J7);
   dec+=0.003*T+0.468*_cosD(J4e)+0.026*_cosD(J5)+0.007*_cosD(J6)+0.002*_cosD(J7);
   break; }
  case 'ganymede': {
   var J4g=355.80+1191.3*T,J5g=119.90+262.1*T,J6g=229.80+64.3*T;
   a+=-0.009*T-0.037*_sinD(J4g)+0.431*_sinD(J5g)+0.091*_sinD(J6g);
   dec+=0.003*T-0.016*_cosD(J4g)+0.186*_cosD(J5g)+0.039*_cosD(J6g);
   break; }
  case 'callisto': {
   var J5c=119.90+262.1*T,J6c=229.80+64.3*T,J8=113.35+6070.0*T;
   a+=-0.009*T-0.068*_sinD(J5c)+0.590*_sinD(J6c)+0.010*_sinD(J8);
   dec+=0.003*T-0.029*_cosD(J5c)+0.254*_cosD(J6c)-0.004*_cosD(J8);
   break; }
  case 'mimas': { var S3=177.40-36505.5*T;
   a+=-0.036*T+13.56*_sinD(S3); dec+=-0.004*T-1.53*_cosD(S3); break; }
  case 'enceladus': case 'dione':
   a-=0.036*T; dec-=0.004*T; break;
  case 'tethys': { var S4=300.00-7225.9*T;
   a+=-0.036*T+9.66*_sinD(S4); dec+=-0.004*T-1.09*_cosD(S4); break; }
  case 'rhea': { var S6=345.20-1016.3*T;
   a+=-0.036*T+3.10*_sinD(S6); dec+=-0.004*T-0.35*_cosD(S6); break; }
  case 'iapetus': a-=3.949*T; dec-=1.143*T; break;
  case 'miranda': { var U11=102.23-2024.22*T;
   a+=4.41*_sinD(U11)-0.04*_sinD(2*U11);
   dec+=4.25*_cosD(U11)-0.02*_cosD(2*U11); break; }
  case 'ariel': { var U13=304.01-51.94*T;
   a+=0.29*_sinD(U13); dec+=0.28*_cosD(U13); break; }
  case 'umbriel': { var U14=308.71-93.17*T;
   a+=0.21*_sinD(U14); dec+=0.20*_cosD(U14); break; }
  case 'titania': { var U15=340.82-75.32*T;
   a+=0.29*_sinD(U15); dec+=0.28*_cosD(U15); break; }
  case 'oberon': { var U16=259.14-504.81*T;
   a+=0.16*_sinD(U16); dec+=0.16*_cosD(U16); break; }
  case 'proteus': { var Np=357.85+52.316*T,N6=142.61+2824.6*T;
   a+=0.70*_sinD(Np)-0.05*_sinD(N6);
   dec+=-0.51*_cosD(Np)-0.04*_cosD(N6); break; }
  case 'triton': { var N7=177.85+52.316*T;
   a+=-32.35*_sinD(N7)-6.28*_sinD(2*N7)-2.08*_sinD(3*N7)
     -0.74*_sinD(4*N7)-0.28*_sinD(5*N7)-0.11*_sinD(6*N7)
     -0.07*_sinD(7*N7)-0.02*_sinD(8*N7)-0.01*_sinD(9*N7);
   dec+=22.55*_cosD(N7)+2.10*_cosD(2*N7)+0.55*_cosD(3*N7)
     +0.16*_cosD(4*N7)+0.05*_cosD(5*N7)+0.02*_cosD(6*N7)
     +0.01*_cosD(7*N7);
   break; }
 }
 out[0]=a; out[1]=dec; return out;
}




function spinPoleAppVec(pole,out){
 var a=pole[0]*D2R,d=pole[1]*D2R;
 var ex=Math.cos(d)*Math.cos(a),ey=Math.cos(d)*Math.sin(a),ez=Math.sin(d);
 var ye=ey*CEPS+ez*SEPS,ze=-ey*SEPS+ez*CEPS;
 out=out||[0,0,0]; out[0]=ex; out[1]=ze; out[2]=-ye; return out;
}

var _basisQ=new THREE.Vector3(),_basisP=new THREE.Vector3(),
    _basisZ=new THREE.Vector3(),_basisM=new THREE.Matrix4(),
    _poleAppTmp=[0,0,0];
function spinBasisQuat(pole,out){
 var a=pole[0]*D2R;
 _basisQ.set(-Math.sin(a),-Math.cos(a)*SEPS,-Math.cos(a)*CEPS);
 spinPoleAppVec(pole,_poleAppTmp);
 _basisP.set(_poleAppTmp[0],_poleAppTmp[1],_poleAppTmp[2]);
 _basisZ.crossVectors(_basisQ,_basisP);
 out=out||new THREE.Quaternion();
 return out.setFromRotationMatrix(_basisM.makeBasis(_basisQ,_basisP,_basisZ));
}

var DWARFS=[];


var MOONS=[
 {n:'Moon',p:'earth',d:3474,per:27.3217,dist:384400,c:0xd1d5db,f:'Earth’s only natural satellite. It stabilises our axial tilt, drives the tides, and is drifting away at 3.8 cm per year. It rotates once per orbit, keeping the same face to Earth on average — but not exactly: libration rocks that face by up to ±7.9° in longitude and ±6.7° in latitude over each month (its spin is steady while its orbital speed and tilt vary), so over time we see 59% of its surface. Watch the limb features rock as you warp time.'}];

void 0;



var CRAFT=[];





function numDiamKm(el){

 if(el._diamKm===undefined)el._diamKm=parseFloat(String(el.diam||'').replace(/[^\d.]/g,''))||0;
 return el._diamKm;}

var DWARF_IDS={}; DWARFS.forEach(function(e){DWARF_IDS[e.id]=1;});

var CRAFT_SIZE_M={};var craftData=function(){return null};





var craftDataUd=function(){return{name:'',type:'Spacecraft · position data',fact:'',grid:[]}};


var CRAFT_CATALOG=[];var EVENTS=[];var EXO=[];var TRAPPIST=[];var DEEP=[];var DEEP_META={};var DEEPX=[];var NEARBY_STARS=[];var EXO_SYSTEMS=[];var COSMIC=[];var DESTS=[];



const assetParityEpoch=new URLSearchParams(location.search).get('startupqa')==='1'&&new URLSearchParams(location.search).get('assetparity')==='1'?Date.parse('2026-06-21T16:00:00Z'):null;
var S=window.UniverseState.create({simMs:assetParityEpoch??Date.now()});window.UniverseState.current=S;

var loadSimMs=0;







var clockProfile='overview',clockSpeeds={overview:86400,mission:1};
var J2000=Date.UTC(2000,0,1,12,0,0);

var SETTINGS={quality:'auto',pixelCap:2,stars:true,orbits:true,labels:true,fpsMeter:false,flight:1};
var perfState={fps:60,frames:0,acc:0};
const launchParams=new URLSearchParams(location.search);
var displayGovernor;
var reducedMotion=false; try{reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
var reducedMotionSaved=null;









var SETTINGS_WORLD=(window.__UNIVERSE_ENTRY_LOCK==='simulation'||window.__UNIVERSE_ENTRY_LOCK==='observation')?window.__UNIVERSE_ENTRY_LOCK:null;
var SETTINGS_KEY=SETTINGS_WORLD?'universe.settings.v1.'+SETTINGS_WORLD:null;
try{var _savedRaw=SETTINGS_KEY?localStorage.getItem(SETTINGS_KEY):null;
 if(_savedRaw==null&&SETTINGS_WORLD==='observation')_savedRaw=localStorage.getItem('universe.settings.v1');
 var savedSettings=JSON.parse(_savedRaw||'null');
 if(savedSettings&&typeof savedSettings==='object'){
  if(['auto','cinematic','balanced','performance'].indexOf(savedSettings.quality)>=0)SETTINGS.quality=savedSettings.quality;
  if([1,1.5,2].indexOf(savedSettings.pixelCap)>=0)SETTINGS.pixelCap=savedSettings.pixelCap;
  ['stars','orbits','labels','fpsMeter'].forEach(function(k){if(typeof savedSettings[k]==='boolean')SETTINGS[k]=savedSettings[k]});
  if([0,0.6,1,1.6].indexOf(savedSettings.flight)>=0)SETTINGS.flight=savedSettings.flight;
  if(typeof savedSettings.reducedMotion==='boolean'){reducedMotionSaved=savedSettings.reducedMotion;reducedMotion=reducedMotionSaved}
 }}catch(e){}
function syncReduceMotionClass(){try{document.body.classList.toggle('reduce-motion',!!reducedMotion)}catch(e){}}

var saveSettings=function(){};

function simDays(){return (S.clock.simMs-J2000)/86400000}

var fmtAU=function(){return ''};

function compactNum(n){var a=Math.abs(n);function trim(v){return (Math.round(v*10)/10).toString().replace(/\.0$/,'')}if(a>=999950000)return trim(n/1e9)+'B';if(a>=999950)return trim(n/1e6)+'M';if(a>=1e3)return trim(n/1e3)+'k';return trim(n)}
function fmtShortDate(ms){var d=new Date(ms);return String(d.getUTCFullYear()).slice(-2)+'/'+(d.getUTCMonth()+1)+'/'+d.getUTCDate()}
function fmtShortDateTime(ms){var d=new Date(ms);return fmtShortDate(ms)+' '+String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')}
var loadIssues={};
function reportLoadIssue(label,fallback){if(loadIssues[label])return;loadIssues[label]=true;if(window.__loadIssues)window.__loadIssues[label]=true;var e=document.getElementById('loadIssue');if(e){e.dataset.scope=/TLE/i.test(label)?'orbit':'general';e.style.display='block';e.textContent='⚠ '+label+(fallback?' — '+fallback:'')+' ✕';e.onclick=function(){e.style.display='none'}}if(window.console&&console.warn)console.warn(label+' failed',fallback||'')}
if(!window.UniverseLoadIssue)window.UniverseLoadIssue=reportLoadIssue;







function clearLoadIssue(label){delete loadIssues[label];if(window.__loadIssues)delete window.__loadIssues[label];var e=document.getElementById('loadIssue');if(e&&(e.textContent||'').indexOf(label)>=0){e.style.display='none';e.textContent=''}}
window.UniverseClearLoadIssue=clearLoadIssue;


var D2R=Math.PI/180;

var dispDist=function(){return 0};



var LOCAL_K=0;




var UScale=window.UniverseScale;

var localOrbitR=function(){return 0};


var orbitOffset=function(){return new THREE.Vector3()};



var uniLy=function(){return 0};var oortR=function(){return 0};var parseLy=function(){return 1000};var focusDist=function(){return 14};


var ASTRO_BODY={mercury:'Mercury',venus:'Venus',earth:'Earth',mars:'Mars',jupiter:'Jupiter',saturn:'Saturn',uranus:'Uranus',neptune:'Neptune'};
var EPS_A=23.439281*Math.PI/180, CEPS=Math.cos(EPS_A), SEPS=Math.sin(EPS_A);
function astroTimeTT(d){
 var dTT=d+ttMinusClockSec(d)/86400;
 if(typeof Astronomy!=='undefined'&&Astronomy.AstroTime&&Astronomy.AstroTime.FromTerrestrialTime)
  return Astronomy.AstroTime.FromTerrestrialTime(dTT);
 return new Date(J2000+d*86400000);
}
function astroAU(bodyName,d){
 if(typeof Astronomy==='undefined')return null;
 try{var v=Astronomy.HelioVector(bodyName,astroTimeTT(d));if(!v)return null;
  var ye=v.y*CEPS+v.z*SEPS, ze=-v.y*SEPS+v.z*CEPS;
  return new THREE.Vector3(v.x,ze,-ye);}catch(e){return null}
}












function elementsAU(el,d){
 var n=360/el.period,dTT=d+ttMinusClockSec(d)/86400;
 var T=dTT/36525,t2=(el.t2&&(T<-2||T>0.5))?el.t2:null;
 var a0=t2?t2[0]:el.a,e0=t2?t2[1]:el.e,I0=t2?t2[2]:el.I,
     L0=t2?t2[3]:el.L,lp0=t2?t2[4]:el.lp,om0=t2?t2[5]:el.om,
     rt=t2?t2.slice(6,12):el.rates;
 var a=a0+(rt?rt[0]*T:0),e=e0+(rt?rt[1]*T:0),
     lp=lp0+(rt?rt[4]*T:0),omv=om0+(rt?rt[5]*T:0);
 var Mdeg=(rt?L0+rt[3]*T:L0+n*dTT)-lp;
 if(t2&&t2.length>12)Mdeg+=t2[12]*T*T+t2[13]*Math.cos(t2[15]*T*D2R)+t2[14]*Math.sin(t2[15]*T*D2R);
 var M=Mdeg%360; if(M<0)M+=360; M*=D2R;
 var E=M; for(var i=0;i<50;i++){var dE=-(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));E+=dE;if(Math.abs(dE)<1e-13)break}
 var xp=a*(Math.cos(E)-e), yp=a*Math.sqrt(1-e*e)*Math.sin(E);
 var w=(lp-omv)*D2R, om=omv*D2R, I=(I0+(rt?rt[2]*T:0))*D2R;
 var cw=Math.cos(w),sw=Math.sin(w),co=Math.cos(om),so=Math.sin(om),ci=Math.cos(I),si=Math.sin(I);
 var x=(cw*co-sw*so*ci)*xp+(-sw*co-cw*so*ci)*yp;
 var y=(cw*so+sw*co*ci)*xp+(-sw*so+cw*co*ci)*yp;
 var z=(sw*si)*xp+(cw*si)*yp;
 return new THREE.Vector3(x,z,-y);
}
var _ephP=[0,0,0],_ephSt={p:[0,0,0],v:[0,0,0]},_ephStMoon={p:[0,0,0],v:[0,0,0]};

var keplerPos=function(){return new THREE.Vector3()};



var AU_KM=UScale.AU_KM;
function keplerAU(el,d){
 var sp=el&&window.UniverseEphemeris?.getInto?.('spice-'+el.id,J2000+d*86400000,_ephP);if(sp)return new THREE.Vector3(sp[0],sp[1],sp[2]).multiplyScalar(1/AU_KM);
 if(el&&ASTRO_BODY[el.id]){var av=astroAU(ASTRO_BODY[el.id],d);if(av)return av}
 return elementsAU(el,d);
}
function fmtKm(km){if(km>=1e9)return compactNum(km/1e9)+'B km';if(km>=1e6)return compactNum(km/1e6)+'M km';if(km<1)return Math.round(km*1000)+' m';if(km<10)return km.toFixed(1)+' km';return compactNum(Math.round(km))+' km'}

var fmtLight=function(){return ''};

var orbitLines=[];

var orbitPoints=function(){return null};



var container=document.getElementById('scene'), labelsEl=document.getElementById('labels');
var _simWorld=(typeof isSimulationEntry==='function'&&isSimulationEntry()&&window.UniverseSimulationWorld)?window.UniverseSimulationWorld:null;
var scene=isSimulationEntry()?null:new THREE.Scene(); if(scene){scene.background=new THREE.Color(0x02030a); scene.fog=new THREE.FogExp2(0x02030a,0.00004);}
function fitFov(){var a=innerWidth/innerHeight;return a<0.7?80:a<1.2?66:55}
function framePos(){var a=innerWidth/innerHeight;return a<0.7?[0,720,1980]:a<1.2?[0,560,1640]:[0,470,1420]}
var camera=_simWorld?_simWorld.createCamera(THREE,fitFov(),innerWidth/innerHeight):new THREE.PerspectiveCamera(fitFov(),innerWidth/innerHeight,0.05,24000);
var _fp=framePos(); camera.position.set(_fp[0],_fp[1],_fp[2]);
var renderer;try{renderer=window.UniverseGPU?UniverseGPU.renderer:new THREE.WebGLRenderer({antialias:true  ,alpha:false,stencil:false,powerPreference:'high-performance',logarithmicDepthBuffer:new URLSearchParams(location.search).get('realearth')==='1'});}catch(_glErr){window.UniverseEntryWatch?.fail('WebGL could not start on this device ('+(_glErr&&_glErr.message||_glErr)+'). Universe needs WebGL to render.');throw _glErr;} displayGovernor=window.UniverseRuntime?.configure(renderer,SETTINGS.quality); renderer.setPixelRatio(Math.min(devicePixelRatio,effectivePixelCap())); renderer.setSize(innerWidth,innerHeight); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=window.UniverseEnv?.skyRig?UniverseEnv.skyRig({}).exposure:1.06;   container.appendChild(renderer.domElement);window.LunxAssets?.setRenderer(renderer);
wrapRenderer98(renderer);

try{renderer.domElement.addEventListener('webglcontextrestored',function(){try{window.LunxAssets?.restoreReleased191?.();}catch(e){} try{window.LunxAssets?.restoreGeometryCpu195?.(null,{rearm:'upload'});}catch(e){}

 try{

  window.__contextRestoreUntil=performance.now()+4000;window.__contextRestoreStart227=window.__contextRestoreUntil-4000;
  interruptionEnd('context-lost');
  hideInterruptionOverlay();
  if(typeof lastT!=='undefined')lastT=performance.now();
  if(window.__resizeDeferred){window.__resizeDeferred=false;try{resizeViewport();}catch(e){}}
  var L=(typeof lcSurf==='function')?lcSurf():null;
  var rehidden=(L&&L.model&&L.model.contextRestored)?L.model.contextRestored():0;




  try{if(typeof worldSun!=='undefined'&&worldSun?.shadow)worldSun.shadow.needsUpdate=true;}catch(e){}
  try{var _sun189=surfCache?.earth?.userData?.sky?.sunLight;if(_sun189?.shadow)_sun189.shadow.needsUpdate=true;}catch(e){}
  try{if(_frCensus&&_frCensus.value)_frCensusStale227={at:_frCensus.at,value:_frCensus.value};_frCensus={at:0,value:null};_frCensusJob=null;_frCensusClearSets();}catch(e){}
  if(typeof destinationActivation!=='undefined')destinationActivation={id:null,frames:0};
  if(typeof destinationPrebuilt!=='undefined')destinationPrebuilt.clear();
  if(typeof vehicleDestinationCompile!=='undefined')for(const _k in vehicleDestinationCompile)vehicleDestinationCompile[_k].state='idle';
  var requeued=0;





  if(L&&L.effectWarmup&&L.effectWarmup.enqueue&&L.effectWarmupObjects)
   requeued=(typeof stageWarmupEnqueue189==='function')?stageWarmupEnqueue189(L,L.effectWarmupObjects.slice(),true):L.effectWarmup.enqueue(L.effectWarmupObjects.slice(),{force:true});
  try{window.UniverseFlightRecorder?.event('context-restore-staged',{rehidden:rehidden,warmupRequeued:requeued,windowMs:4000,staged227:true},true);}catch(e){}
 }catch(e){}
});}catch(e){}








var interruptionGuard=window.UniverseAnticipate?UniverseAnticipate.createInterruptionGuard({
 record:function(type,data){try{window.UniverseFlightRecorder?.event(type,Object.assign({phase:interruptionPhase()},data),true);}catch(e){}}
}):null;
window.__interruptionGuard=interruptionGuard;

var wakeLockGuard=window.UniverseAnticipate?UniverseAnticipate.createWakeLockGuard({
 navigator:typeof navigator!=='undefined'?navigator:null,document:document,
 record:function(type,data){try{window.UniverseFlightRecorder?.event(type,Object.assign({phase:interruptionPhase()},data),true);}catch(e){}}
}):null;
window.__wakeLockGuard=wakeLockGuard;
function interruptionPhase(){
 try{
  if(typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive)return (typeof launchState!=='undefined'&&launchState&&launchState.snap&&launchState.snap.phase)||'launch';
  if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer)return 'destination-transfer';
  if(typeof S.flight.simOrbit!=='undefined'&&S.flight.simOrbit)return 'orbit';
  if(typeof S.view.surfaceActive!=='undefined'&&S.view.surfaceActive)return 'surface';
  if(typeof observerTransit!=='undefined'&&observerTransit)return 'observation-transit';
  if(!window.UniverseEntry?.chosen)return 'entry';
  return window.UniverseEntry.chosen;
 }catch(e){return 'unknown';}
}

function clearStuckInputs(){
 try{downPos=null;}catch(e){}
 try{lookDrag=null;}catch(e){}
 try{pinchD=0;}catch(e){}
 try{walking=false;}catch(e){}
 try{dcPointers.clear();dcPinch=0;}catch(e){}
 try{window.UniverseLaunchCam?.clearPointers?.();}catch(e){}
}
var interruptionOverlayEl=null,interruptionOverlayTimer=null;
function showInterruptionOverlay(reason){
 try{
  if(!interruptionOverlayEl){
   var el=document.createElement('div');el.id='interruptionOverlay';
   el.setAttribute('role','alertdialog');el.setAttribute('aria-live','assertive');
   el.style.cssText='position:fixed;inset:0;z-index:390;display:flex;align-items:center;justify-content:center;background:rgba(2,4,10,.72);padding:20px;box-sizing:border-box';
   el.innerHTML='<div style="max-width:430px;background:rgba(8,12,22,.96);border:1px solid rgba(255,255,255,.3);border-radius:16px;padding:20px;color:#f4f5f7;font:15px/1.5 system-ui,sans-serif;text-align:center">'
    +'<div id="interruptionTitle" style="font-size:18px;font-weight:700;margin-bottom:8px">Graphics interrupted</div>'
    +'<div id="interruptionBody"></div>'
    +'<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px">'
    +'<button type="button" id="interruptionWait" style="min-height:48px;padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.08);color:#f4f5f7;font-size:15px">Keep waiting — flight held</button>'
    +'<button type="button" id="interruptionRestart" style="min-height:48px;padding:10px 18px;border-radius:999px;border:1px solid rgba(237,137,186,.7);background:rgba(237,137,186,.14);color:#f4f5f7;font-size:15px">Restart Universe (flight lost)</button>'
    +'</div></div>';
   document.body.appendChild(el);interruptionOverlayEl=el;
   el.querySelector('#interruptionWait').onclick=function(){
    el.style.display='none';

    if(interruptionOverlayTimer)clearTimeout(interruptionOverlayTimer);
    interruptionOverlayTimer=setTimeout(function(){
     if(interruptionGuard&&(interruptionGuard.has('context-lost')||interruptionGuard.has('webgpu-lost')))
      showInterruptionOverlay(interruptionGuard.has('webgpu-lost')?'webgpu-lost':'context-lost');
    },20000);
   };
   el.querySelector('#interruptionRestart').onclick=function(){
    try{window.UniverseFlightRecorder?.event('interruption',{state:'restart-chosen',reason:reason,phase:interruptionPhase()},true);}catch(e){}
    if(window.UniverseGPU?.deviceLost){var u=new URL(location.href);u.searchParams.set('renderer','webgl');location.assign(u.href);}
    else location.reload();
   };
  }
  var body=interruptionOverlayEl.querySelector('#interruptionBody');
  var title=interruptionOverlayEl.querySelector('#interruptionTitle');
  if(reason==='webgpu-lost'){
   title.textContent='Graphics device lost';
   body.textContent='The WebGPU device was lost and cannot render this session. Your flight is paused and held in memory, but it cannot continue here. Restarting switches to WebGL and starts fresh — the current flight will be lost.';
  }else{
   title.textContent='Graphics context lost';
   body.textContent='The browser took the graphics context (GPU reset or memory pressure). Your flight is paused exactly where it is — no time is passing and nothing is flying blind. Waiting usually restores it; the scene then re-uploads in stages. Restarting starts fresh and loses the current flight.';
  }
  interruptionOverlayEl.style.display='flex';
 }catch(e){}
}
function hideInterruptionOverlay(){
 if(interruptionOverlayTimer){clearTimeout(interruptionOverlayTimer);interruptionOverlayTimer=null;}
 if(interruptionOverlayEl)interruptionOverlayEl.style.display='none';
}
function interruptionBegin(reason){
 clearStuckInputs();
 try{lcAudioStop();}catch(e){}
 var changed=interruptionGuard?interruptionGuard.begin(reason):false;
 if(reason==='context-lost'||reason==='webgpu-lost')showInterruptionOverlay(reason);
 return changed;
}
function interruptionEnd(reason){
 var duration=interruptionGuard?interruptionGuard.end(reason):null;
 if(typeof lastT!=='undefined')lastT=performance.now();

 try{if(!document.hidden&&typeof lcSoundOn!=='undefined'&&lcSoundOn&&typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive&&typeof lcAudioEngine!=='undefined'&&lcAudioEngine)lcAudioEngine.resume();}catch(e){}
 return duration;
}

try{renderer.domElement.addEventListener('webglcontextlost',function(e){
 try{e.preventDefault();}catch(err){}
 interruptionBegin('context-lost');try{window.LunxAssets?.restoreReleased191?.();}catch(e){} try{window.LunxAssets?.restoreGeometryCpu195?.(null,{rearm:'upload'});}catch(e){}
});}catch(e){}
var controls=_simWorld?_simWorld.createControls(THREE):new THREE.OrbitControls(camera,renderer.domElement); if(!_simWorld){controls.enableDamping=true;controls.dampingFactor=0.06;controls.minDistance=2.5;controls.maxDistance=12000;}







if(scene)scene.add(new THREE.AmbientLight(0x334155,.25));
var sunLight=scene?new THREE.PointLight(0xfff2cc,3.2,0,0):null; if(scene)scene.add(sunLight);

function canvasTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}









function softDot(){return canvasTex(64,64,function(x){var g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.35,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)})}
var dotTex=softDot();





































var BASE='assets/tex/';
var TEX={sun:BASE+'sun_2k.jpg',earth:BASE+'earth_daymap_2k.jpg',mars:BASE+'mars_2k.jpg',jupiter:BASE+'jupiter_2k.jpg',moon:BASE+'moon_lroc_2k.jpg'};

void 0;

var TEX_CLOUDS=BASE+'earth_clouds_2k.jpg', TEX_NIGHT=BASE+'earth_nightmap_2k.jpg', TEX_RING=BASE+'saturn_ring_alpha_2k.png';
var loader=new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');

function loadTexHiAllowed(key){
 try{






  if(window.UniverseLaunchHold)return false;
  if(window.UniverseRuntime&&!UniverseRuntime.promotionAllowed())return false;
  var L=window.UniverseLOD,LS=window.UniverseLODSource;
  if(!L||typeof L.bandFor!=='function'||!S||typeof LS.bodies!=='function'||typeof LS.cameraPosition!=='function')return true;
  var bs=LS.bodies(),b=null;
  for(var i=0;i<bs.length;i++){if(bs[i].id===key){b=bs[i];break;}}
  if(!b||!(b.radius>0)||typeof b.position!=='function')return true;
  var p=b.position(),c=LS.cameraPosition();
  var d=Math.sqrt((p.x-c.x)*(p.x-c.x)+(p.y-c.y)*(p.y-c.y)+(p.z-c.z)*(p.z-c.z));
  return L.bandFor(d,b.radius)>=2;
 }catch(e){return true;}
}





var pendingTextureUploads=[];










var pendingTextureUploadBytes=0,textureUploadErrors=0,textureUploadCancelled=0;
function textureUploadBytes(texture){var b=(texture?.image?.width||0)*(texture?.image?.height||0)*4*(texture?.generateMipmaps===false?1:4/3);return Number.isFinite(b)&&b>0?b:0;}










































var TEXTURE_UPLOAD_MAX_QUEUED=64,TEXTURE_UPLOAD_MAX_ESSENTIAL_QUEUED=256;
var textureUploadShed=0,textureUploadShedIncoming=0,textureUploadShedQueued=0,textureUploadEssentialShed=0,textureUploadOverflow=0,textureUploadEssentialOverflow=0,textureUploadLastShed=null;
function shedTextureUpload(job,reason,incoming){
 if(job.shed)return false;
 var i=pendingTextureUploads.indexOf(job);
 if(i>=0){pendingTextureUploads.splice(i,1);pendingTextureUploadBytes=Math.max(0,pendingTextureUploadBytes-job.bytes);}
 job.shed=true;job.shedReason=reason;
 textureUploadShed++;if(incoming)textureUploadShedIncoming++;else textureUploadShedQueued++;
 if(job.essential)textureUploadEssentialShed++;
 textureUploadLastShed={reason:reason,tag:job.tag,bytes:Math.round(job.bytes),queued:pendingTextureUploads.length,essential:!!job.essential};



 if(textureUploadShed===1||textureUploadShed%256===0)try{window.UniverseFlightRecorder?.event('texture-upload-shed',{reason:reason,tag:job.tag,bytes:Math.round(job.bytes),queued:pendingTextureUploads.length,queuedBytes:Math.round(pendingTextureUploadBytes),maxQueued:TEXTURE_UPLOAD_MAX_QUEUED,maxEssentialQueued:TEXTURE_UPLOAD_MAX_ESSENTIAL_QUEUED,shed:textureUploadShed,essential:!!job.essential},true);}catch(e){}
 var err=Error('Texture upload queue shed ('+reason+')');err.name='QueueShedError';err.code='TEXTURE_QUEUE_SHED';err.reason=reason;
 try{if(job.onError)job.onError(err);else if(job.onCancel)job.onCancel(err);else if(job.onSettle)job.onSettle(false);else if(textureUploadShed===1||textureUploadShed%256===0)console.warn('Texture upload shed with no settle handler',reason,job.tag,'shed total',textureUploadShed);}catch(e){}
 return true;
}
function queueTextureUpload(texture,onLoad,opts){
 var essential=!!(opts?.essential===true||(Number.isFinite(opts?.priority)&&opts.priority<=0)||opts?.onSettle||opts?.onError);
 var job={texture:texture,onLoad:onLoad,bytes:textureUploadBytes(texture),tag:opts?.tag||null,onCancel:opts?.onCancel||null,onError:opts?.onError||null,onSettle:opts?.onSettle||null,essential:essential,cancellable:!essential&&!!opts?.onCancel,shed:false,shedReason:null};
 if(pendingTextureUploads.length>=TEXTURE_UPLOAD_MAX_QUEUED){
  if(job.cancellable){shedTextureUpload(job,'upload-queue-full',true);return job;}
  var victim=null;
  for(var vi=0;vi<pendingTextureUploads.length;vi++){if(pendingTextureUploads[vi].cancellable&&!pendingTextureUploads[vi].shed){victim=pendingTextureUploads[vi];break;}}
  if(!victim&&pendingTextureUploads.length>=TEXTURE_UPLOAD_MAX_ESSENTIAL_QUEUED){shedTextureUpload(job,essential?'upload-essential-cap':'upload-protected-cap',true);return job;}



  pendingTextureUploads.push(job);pendingTextureUploadBytes+=job.bytes;
  if(victim){if(!shedTextureUpload(victim,'upload-displaced',false)){textureUploadOverflow++;if(essential)textureUploadEssentialOverflow++;}}
  else{textureUploadOverflow++;if(essential)textureUploadEssentialOverflow++;}
  return job;
 }
 pendingTextureUploads.push(job);pendingTextureUploadBytes+=job.bytes;return job;
}
function cancelTextureUploads(match){
 var n=0;
 for(var i=pendingTextureUploads.length-1;i>=0;i--){
  var job=pendingTextureUploads[i];
  if(typeof match==='function'?match(job):job.tag===match){
   pendingTextureUploads.splice(i,1);pendingTextureUploadBytes=Math.max(0,pendingTextureUploadBytes-job.bytes);n++;textureUploadCancelled++;
   try{if(job.onCancel)job.onCancel();else if(job.onSettle)job.onSettle(false);}catch(e){}
  }
 }
 return n;
}
window.UniverseCancelTextureUpload=cancelTextureUploads;
window.__textureUploadQueue=function(){return {queued:pendingTextureUploads.length,queuedBytes:Math.round(pendingTextureUploadBytes),errors:textureUploadErrors,cancelled:textureUploadCancelled,maxQueued:TEXTURE_UPLOAD_MAX_QUEUED,maxEssentialQueued:TEXTURE_UPLOAD_MAX_ESSENTIAL_QUEUED,shed:textureUploadShed,shedIncoming:textureUploadShedIncoming,shedQueued:textureUploadShedQueued,essentialShed:textureUploadEssentialShed,overflow:textureUploadOverflow,essentialOverflow:textureUploadEssentialOverflow,lastShed:textureUploadLastShed?{...textureUploadLastShed}:null};};
function pumpTextureUploads(){
 if(!pendingTextureUploads.length)return;







 if(window.UniverseRuntime?.mobile||window.UniverseRuntime?.constrained){
  var _holder=window.__heavyHolder?window.__heavyHolder():null;
  var _evict=0;try{_evict=window.__evictionPending?window.__evictionPending():0;}catch(e){}
  if((_holder&&_holder!=='destination-building')||_evict>0){
   if(!window.__textureUploadHeldSince)window.__textureUploadHeldSince=performance.now();
   if(performance.now()-window.__textureUploadHeldSince<60000)return;
   try{window.UniverseFlightRecorder?.event('anticipation',{action:'texture-upload-escape',holder:_holder,evictionPending:_evict,heldMs:Math.round(performance.now()-window.__textureUploadHeldSince)},true);}catch(e){}
  }
  window.__textureUploadHeldSince=null;
 }
 var restoring=window.__contextRestoreUntil&&performance.now()<window.__contextRestoreUntil;
 var budget=((window.UniverseRuntime?.mobile||window.UniverseRuntime?.constrained)?16:32)*1048576/(restoring?4:1),spent=0;

 var sepWindow=window.UniverseLaunchPhase==='sep-coast'||window.UniverseLaunchPhase==='ses-coast';
 var poweredWindow=sepWindow||window.UniverseLaunchPhase==='ascent-s1'||window.UniverseLaunchPhase==='ascent-s2';

 var criticalWindow=poweredWindow||!!window.UniverseUploadCritical||(window.UniverseRuntime?.constrained&&typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive);
 var _rotated=new Set();
 while(pendingTextureUploads.length){
  var job=pendingTextureUploads[0],bytes=job.bytes??textureUploadBytes(job.texture);
  if(spent>0&&spent+bytes>budget)break;







  if((restoring||((criticalWindow||window.__anticipateLevel==='critical')&&!job.essential))&&bytes>budget){

   if(pendingTextureUploads.length>1&&!_rotated.has(job)){_rotated.add(job);pendingTextureUploads.push(pendingTextureUploads.shift());continue;}
   break;
  }
  pendingTextureUploads.shift();pendingTextureUploadBytes=Math.max(0,pendingTextureUploadBytes-bytes);spent+=bytes;
  try{job.onLoad(job.texture);if(job.onSettle)job.onSettle(true);}
  catch(e){textureUploadErrors++;console.warn('Texture upload assignment failed',e);try{if(job.onError)job.onError(e);else if(job.onSettle)job.onSettle(false);}catch(_){}}
 }
}
window.UniverseQueueTextureUpload=function(texture,onLoad,opts){return queueTextureUpload(texture,onLoad,opts);};
function queuePlanetTexture(url,onLoad,onError,priority){



 const run=async()=>{const m=window.LunxAssets?.ktx2For192?.(url);if(m){try{const kt=await window.LunxAssets.loadKTX2Texture(m.ktx2);if(kt)return kt;}catch(e){}}return new Promise((resolve,reject)=>loader.load(url,resolve,undefined,reject));};



 const task=window.UniverseRuntime?UniverseRuntime.queueTexture(run,priority,{disposeLate:t=>t.dispose?.()}):run();
 task.then(function(texture){var settled=false;var fail=function(e){if(settled)return;settled=true;try{texture.dispose?.();}catch(_){}(onError||(()=>reportLoadIssue('Hi-res texture','standard texture in use')))(e);};






  queueTextureUpload(texture,function(t){try{onLoad(t);settled=true;}catch(e){fail(e);throw e;}},{essential:!(Number.isFinite(priority)&&priority>=20),tag:'planet-texture',onCancel:fail});},
  onError||(()=>reportLoadIssue('Hi-res texture','standard texture in use')));
}












function acquireSharedTexture(url,owner,priority,alreadyQueued){




 const run=async()=>{const m=window.LunxAssets?.ktx2For192?.(url);if(m){try{const kt=await window.LunxAssets.loadKTX2Texture(m.ktx2);if(kt)return kt;}catch(e){}}const t=await new Promise((resolve,reject)=>loader.load(url,resolve,undefined,reject));if(m){t.colorSpace=m.srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;window.LunxAssets?.releaseOrdinary192?.(t,url);}return t;};







 const load=()=>(window.UniverseRuntime&&!alreadyQueued)?UniverseRuntime.queueTexture(run,priority,window.UniverseRuntime.sharedTextures?{key:'shared:'+(UniverseRuntime.sharedTextureKey?.(url)??url)}:{disposeLate:t=>t.dispose?.()}):run();
 if(window.UniverseRuntime?.sharedTextures)return UniverseRuntime.sharedTextures.acquire(url,owner,load);
 return load();
}
function releaseSharedTexture(tex,owner,budgeted){
 if(!tex)return;
 if(window.UniverseRuntime?.sharedTextures){UniverseRuntime.sharedTextures.release(tex,owner,budgeted?queueDispose:null);return;}
 if(budgeted)queueDispose(tex);else tex.dispose();
}
function holdSharedTexture(tex,owner){
 return !!(window.UniverseRuntime?.sharedTextures&&UniverseRuntime.sharedTextures.hold(tex,owner));
}
function raiseAnisotropy(tex,want){


 if(tex&&want&&(tex.anisotropy||1)<want){tex.anisotropy=want;if(!tex.isCompressedTexture&&!tex.userData?.restore191)tex.needsUpdate=true;}
}




function capStartupTexture(t,maxWidth){



 if(t?.isCompressedTexture||t?.userData?.restore191)return t;
 const img=t&&t.image;
 if(!window.UniverseRuntime?.constrained||!img||!(img.width>maxWidth))return t;
 const c=document.createElement('canvas');c.width=maxWidth;c.height=Math.max(1,Math.round(img.height*maxWidth/img.width));
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)img.close();
 t.image=c;t.needsUpdate=true;return t;
}





function governorAnisotropy(fallback){return Math.min(window.UniverseRuntime?.effects()?.anisotropy??fallback,renderer.capabilities?.getMaxAnisotropy?.()||8);}













var BASE_TEX_UPFRONT=['sun','earth','moon'];






var _defer193={sky:null,night:null,released:false};
function defer193(kind,load){
 if(!isSimulationEntry()||_defer193.released){load();return;}
 _defer193[kind]=load;
}
function releaseDeferred193(){
 if(_defer193.released)return;_defer193.released=true;
 try{const _up193=window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.upfront:-1;baseTexScheduler?.trigger('sun','193-first-need',_up193);baseTexScheduler?.trigger('moon','193-first-need',_up193);}catch(e){}
 for(const k of ['sky','night']){const f=_defer193[k];_defer193[k]=null;if(f)try{f();}catch(e){}}
 try{window.UniverseFlightRecorder?.event('defer193-release',{maps:'sky+sun+moon+night'},true);}catch(e){}
}
window.UniverseDefer193={report:function(){return{released:_defer193.released,pending:['sky','night'].filter(function(k){return !!_defer193[k];}),simulation:isSimulationEntry()};},release:releaseDeferred193};
var BASE_TEX_PLANETS=['mercury','venus','mars','jupiter','saturn','uranus','neptune'];
function baseTexTier(key){if(isSimulationEntry()&&(key==='sun'||key==='moon'))return 'deferred';   return BASE_TEX_UPFRONT.includes(key)?'upfront':BASE_TEX_PLANETS.includes(key)?'planet':'deferred';}
function baseTexParent(key){var mn=MOONS.find(function(m){return m.n.toLowerCase()===key});return mn?mn.p:null;}
function baseTexNeutral(key){
 var el=PLANETS.concat(DWARFS).find(function(b){return b.id===key});
 if(el)return el.color||0x9ca3af;
 var mn=MOONS.find(function(m){return m.n.toLowerCase()===key});
 return mn?mn.c:0x9ca3af;
}
var baseTexMats={};

var hiRecheckPending={};




var hiresManifestPromise=null;
function loadHiresManifest(){
 if(!hiresManifestPromise)hiresManifestPromise=fetchBounded89('assets/tex/hires/manifest.json').then(function(r){if(!r.ok)throw Error(r.status);return r.json()}).catch(function(e){hiresManifestPromise=null;throw e;});
 return hiresManifestPromise;
}
function promoteHiTex(key,mat){







 loadHiresManifest().then(function(m){if(!m[key])return;var tier=window.UniverseRuntime?UniverseRuntime.selectTextureTier(m[key],{renderer:renderer,limit:4096}):m[key];  if(!tier||tier.exceedsHardware)return;if(mat.map&&mat.map.image&&mat.map.image.width>=tier.width)return;acquireSharedTexture('assets/tex/hires/'+tier.file,'globe:'+key).then(function(hi){queueTextureUpload(hi,function(){hi.colorSpace=THREE.SRGBColorSpace;raiseAnisotropy(hi,governorAnisotropy(1));var old=mat.map;if(old&&old!==hi&&old.image&&hi.image&&old.image.width>=hi.image.width){releaseSharedTexture(hi,'globe:'+key);return;}mat.map=hi;mat.color.set(0xffffff);mat.needsUpdate=true;if(old&&old!==hi)releaseSharedTexture(old,'globe:'+key);},{tag:'globe:'+key,onCancel:function(){releaseSharedTexture(hi,'globe:'+key);}});});}).catch(function(){reportLoadIssue('Hi-res texture','standard texture in use')});
}
function scheduleHiRecheck(key,mat){
 if(hiRecheckPending[key])return;hiRecheckPending[key]=true;
 var tries=0;
 (function attempt(){
  if(!mat.map){hiRecheckPending[key]=false;return;}
  if(loadTexHiAllowed(key)){hiRecheckPending[key]=false;promoteHiTex(key,mat);return;}
  if(++tries<900)setTimeout(attempt,2000);else hiRecheckPending[key]=false;
 })();
}
function loadBaseTex(key,mat){







 return acquireSharedTexture(TEX[key],'globe:'+key,undefined,true).then(function(t){
   t.colorSpace=THREE.SRGBColorSpace;raiseAnisotropy(t,governorAnisotropy(1));





   if(mat.map&&mat.map!==t){releaseSharedTexture(t,'globe:'+key);mat.color.set(0xffffff);mat.needsUpdate=true;return;}




   return new Promise(function(resolve,reject){
   queueTextureUpload(t,function(){
   if(mat.map&&mat.map!==t){releaseSharedTexture(t,'globe:'+key);mat.color.set(0xffffff);mat.needsUpdate=true;resolve();return;}
   t.userData=Object.assign({},t.userData,{baseTexKey:key});
   mat.map=t;mat.color.set(0xffffff);mat.needsUpdate=true;resolve();
   if(loadTexHiAllowed(key))promoteHiTex(key,mat);else scheduleHiRecheck(key,mat);
   },{tag:'globe:'+key,




     onCancel:function(){releaseSharedTexture(t,'globe:'+key);var e=Error('Texture upload cancelled');e.name='AbortError';reject(e);},
     onError:function(e){releaseSharedTexture(t,'globe:'+key);reject(e);}});
   });
 });
}
function baseTexFinalFailure(key){
 var mat=baseTexMats[key];
 if(mat&&mat.map)return;
 reportLoadIssue('Texture','measured imagery unavailable for '+key+'; neutral reference surface');
 if(mat){mat.map=null;mat.color.set(0x858585);mat.needsUpdate=true;}
}
var baseTexScheduler=(window.UniverseRuntime&&UniverseRuntime.createBaseTextureScheduler)?UniverseRuntime.createBaseTextureScheduler({
 load:function(key){return loadBaseTex(key,baseTexMats[key]);},
 queue:function(start,priority,opts){return UniverseRuntime.queueTexture(start,priority,opts);},
 cancelQueue:function(key){return UniverseRuntime.cancelTexture(key);},
 onFinalFailure:baseTexFinalFailure
}):null;
function loadTex(key,mat){
 baseTexMats[key]=mat;
 var tier=baseTexTier(key);
 if(tier!=='upfront')mat.color.set(key==='sun'?0xffffff:baseTexNeutral(key));
 if(baseTexScheduler){baseTexScheduler.register(key,{tier:tier,parent:baseTexParent(key)});return;}



 loadBaseTex(key,mat).catch(function(){baseTexFinalFailure(key);});
}







function baseTexTick(){
 if(!baseTexScheduler)return;
 var bands={};
 try{
  var L=window.UniverseLOD,LS=window.UniverseLODSource;
  if(L&&typeof L.bandFor==='function'&&S&&typeof LS.bodies==='function'&&typeof LS.cameraPosition==='function'){
   var c=LS.cameraPosition();
   LS.bodies().forEach(function(b){
    if(!b||!(b.radius>0)||typeof b.position!=='function')return;
    var d=null;
    if(typeof LS.distanceOverride==='function'){try{d=LS.distanceOverride(b);}catch(e){d=null;}}
    if(d==null){var p=b.position();d=Math.sqrt((p.x-c.x)*(p.x-c.x)+(p.y-c.y)*(p.y-c.y)+(p.z-c.z)*(p.z-c.z));}
    bands[b.id]=L.bandFor(d,b.radius);
   });
  }
 }catch(e){bands={};}
 var entered=!!(window.UniverseEntry&&UniverseEntry.chosen);

 if(isSimulationEntry()&&!_defer193.released&&((typeof launchState!=='undefined'&&launchState&&launchState.t>=0)||S.flight.simOrbit||S.flight.physicalTransfer||S.view.surfaceActive||S.view.destinationView))releaseDeferred193();




 if(isSimulationEntry()&&_defer193.released&&baseTexScheduler&&((typeof launchState!=='undefined'&&launchState&&launchState.t>=0)||S.flight.simOrbit||S.flight.physicalTransfer)){const _up237=window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.upfront:-1;baseTexScheduler.trigger('sun','237-flight-retry',_up237);baseTexScheduler.trigger('moon','237-flight-retry',_up237);}






 var hold=(typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive)||(typeof S.view.surfaceActive!=='undefined'&&S.view.surfaceActive)||(typeof S.flight.simOrbit!=='undefined'&&!!S.flight.simOrbit)||(typeof S.flight.travelAnim!=='undefined'&&!!S.flight.travelAnim)||(typeof S.flight.physicalTransfer!=='undefined'&&!!S.flight.physicalTransfer);
 window.UniverseTextureHold=!!hold;
 var waiting=0;
 try{waiting=UniverseRuntime.report().texturePromotions.queued||0;}catch(e){}
 baseTexScheduler.tick({entered:entered,bands:bands,queueWaiting:waiting,idleAllowed:entered&&!hold&&!isSimulationEntry()  });
 if(entered&&!hold&&observatoryHiresPending.length)restoreObservatoryHires();
 var r=baseTexScheduler.report();
 if(r.waiting+(r.evicted||0)+r.queued+r.loading+r.retry===0&&baseTexTimer){clearInterval(baseTexTimer);baseTexTimer=null;}
}
var baseTexTimer=baseTexScheduler?setInterval(baseTexTick,500):null;






var observatoryHiresPending=[];

function evictObservatoryBaseTextures(){
 if(!baseTexScheduler)return 0;
 var n=0;
 Object.keys(baseTexMats).forEach(function(key){
  if(BASE_TEX_UPFRONT.includes(key))return;
  var mat=baseTexMats[key];



  if(baseTexScheduler.cancelQueued&&baseTexScheduler.cancelQueued(key)){n++;return;}



  if(cancelTextureUploads('globe:'+key)){n++;if(!mat||!mat.map)return;}
  if(!mat||!mat.map)return;
  if(mat.map.image&&mat.map.image.width>2048){








   var hiresTex=mat.map;
   if(!observatoryHiresPending.some(function(e){return e.tex===hiresTex;}))
    observatoryHiresPending.push({key:key,mat:mat,tex:hiresTex});
   mat.map=null;mat.color.set(baseTexNeutral(key));mat.needsUpdate=true;
   releaseSharedTexture(hiresTex,'globe:'+key,true);n++;return;
  }
  if(!baseTexScheduler.evict(key))return;
  var old=mat.map;mat.map=null;mat.color.set(baseTexNeutral(key));mat.needsUpdate=true;releaseSharedTexture(old,'globe:'+key,true);n++;
 });
 if(n&&!baseTexTimer)baseTexTimer=setInterval(baseTexTick,500);
 if(n)try{window.UniverseFlightRecorder?.event('observatory-eviction',{evicted:n,hiresPending:observatoryHiresPending.length},true);}catch(e){}
 return n;
}






var restoreObservatoryHires=function(){return 0};

window.UniverseBaseTextures={
 state:function(key){return baseTexScheduler?baseTexScheduler.state(key):null;},
 report:function(){return baseTexScheduler?baseTexScheduler.report():null;},
 trigger:function(key,reason,priority){return baseTexScheduler?baseTexScheduler.trigger(key,reason,priority):false;},
 evictObservatory:evictObservatoryBaseTextures,restoreHires:restoreObservatoryHires,hiresPending:function(){return observatoryHiresPending.length;},
 tick:baseTexTick
};












var realStars=null,simulationSky=null,skyCatalogue=null,skyMap=null;
var skyInstances=new Set();
function bvColor(bv,out){




 var rgb=(bv==null||!window.UniverseEnv)?[1,1,1]:UniverseEnv.bvToRgb(bv);
 out.setRGB(rgb[0],rgb[1],rgb[2]);return out;
}


function catalogueDirection(ra,dec){ra*=Math.PI/180;dec*=Math.PI/180;return [Math.cos(dec)*Math.cos(ra),Math.cos(dec)*Math.sin(ra),Math.sin(dec)];}















var skyStarGeometry=null,skyDeepGeometry=null,skyBandGeometry=null;
var skyCounts169={stars:0,deep:0,deepSkipped:0,distKnown:0,distUnknown:0,nearestLy:null,farthestLy:null};
function skyGeometry169(rows){
 const g=new THREE.BufferGeometry();
 if(rows.d)g.setAttribute('aDistLy',new THREE.Float32BufferAttribute(rows.d,1));
 g.setAttribute('position',new THREE.Float32BufferAttribute(rows.p,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(rows.c,3));
 g.setAttribute('aSky',new THREE.Float32BufferAttribute(rows.a,3));
 g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),12000);
 return g;
}
function makeCatalogueGeometry169(arr){
 const rows={p:[],c:[],a:[],d:[]},c=new THREE.Color();let known=0,near=Infinity,far=0;
 for(const row of arr){
  if(!row||!row.slice(0,3).every(Number.isFinite))continue;
  const [ra,dec,mag,bv,,distPc]=row,d=catalogueDirection(ra,dec);
  const ly=(Number.isFinite(distPc)&&distPc>0)?distPc*3.26156:0;rows.d.push(ly);
  if(ly>0){known++;near=Math.min(near,ly);far=Math.max(far,ly);}
  rows.p.push(d[0]*11000,d[1]*11000,d[2]*11000);bvColor(bv,c);
  const b=window.UniverseEnv?UniverseEnv.starDisplayBrightness(mag):1;
  rows.c.push(c.r*b,c.g*b,c.b*b);rows.a.push(mag,0,1);
 }
 skyCounts169.stars=rows.a.length/3;skyCounts169.distKnown=known;skyCounts169.distUnknown=skyCounts169.stars-known;skyCounts169.nearestLy=known?+near.toFixed(2):null;skyCounts169.farthestLy=known?Math.round(far):null;
 return skyGeometry169(rows);
}
function makeDeepSkyGeometry169(objs){
 const rows={p:[],c:[],a:[]};let skipped=0;
 for(const o of objs||[]){
  const disp=window.UniverseEnv?UniverseEnv.deepSkyDisplay169(o&&o.mag,o&&o.size_arcmin,1000):null;
  if(!disp||![o.ra_deg,o.dec_deg].every(Number.isFinite)){skipped++;continue;}
  const d=catalogueDirection(o.ra_deg,o.dec_deg);
  rows.p.push(d[0]*10900,d[1]*10900,d[2]*10900);
  rows.c.push(1,1,1);
  rows.a.push(disp.visMag,o.size_arcmin,disp.alpha);
 }
 skyCounts169.deep=rows.a.length/3;skyCounts169.deepSkipped=skipped;
 return rows.a.length?skyGeometry169(rows):null;
}
function skyUniforms169(root){
 if(!root.userData.skyU169)root.userData.skyU169={
  uOpacity169:{value:root.userData.opacity},uLimitMag169:{value:8},
  uFocalPx169:{value:1000},uDpr169:{value:1},
  uZenith169:{value:new THREE.Vector3(0,0,1)},
  uTau169:{value:new THREE.Vector3(0,0,0)},uColumn169:{value:0}};
 return root.userData.skyU169;
}
var SKY_VERT169=[
 'attribute vec3 aSky;varying vec3 vCol169;varying vec2 vKind169;',
 'uniform float uOpacity169,uLimitMag169,uFocalPx169,uDpr169,uColumn169;',
 'uniform vec3 uZenith169,uTau169;',
 'void main(){vec3 dir=normalize(position);',
 'float vis=smoothstep(-0.75,0.75,uLimitMag169-aSky.x);',
 'float am=min(1.0/max(dot(dir,uZenith169),0.04),25.0);',
 'vec3 ext=exp(-uTau169*(am*uColumn169));',
 'vCol169=color*ext*(uOpacity169*vis*aSky.z);',
 'float psf=clamp(5.2-0.55*(aSky.x+1.44),1.6,5.2)*uDpr169;',
 'float diam=aSky.y>0.0?aSky.y/60.0*0.0174532925*uFocalPx169:0.0;',
 'vKind169=vec2(aSky.y>0.0?1.0:0.0,vis);',
 'gl_PointSize=clamp(max(psf,diam),1.0,512.0);',
 'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}'].join('\n');
var SKY_FRAG169=[
 'varying vec3 vCol169;varying vec2 vKind169;',
 'void main(){vec2 q=gl_PointCoord-0.5;float r=length(q)*2.0;',
 'float a=vKind169.x>0.5?smoothstep(1.0,0.35,r):exp(-3.0*r*r);',
 'gl_FragColor=vec4(vCol169*a,1.0);}'].join('\n');
function skyPointsMaterial169(root){
 const m=new THREE.ShaderMaterial({uniforms:skyUniforms169(root),
  vertexShader:SKY_VERT169,fragmentShader:SKY_FRAG169,
  vertexColors:true,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending});
 m.customProgramCacheKey=function(){return 'catalogue-sky-169';};
 return m;
}
function fillSimulationSky(root){
 const addPoints=function(geo,name,order){
  const p=new THREE.Points(geo,skyPointsMaterial169(root));
  p.name=name;p.renderOrder=order;p.frustumCulled=false;
  p.layers.mask=root.layers.mask;root.add(p);freezeObsNode(p);};
 if(skyStarGeometry&&!root.userData.catalogueReady){
  addPoints(skyStarGeometry,'HYG catalogue stars 169',-70);
  root.userData.catalogueReady=true;
 }
 if(skyDeepGeometry&&!root.userData.deepReady){
  addPoints(skyDeepGeometry,'OpenNGC deep-sky 169',-72);
  root.userData.deepReady=true;
 }
 if(skyMap&&!root.userData.mapReady){


  const g=skyBandGeometry||(skyBandGeometry=(()=>{const _g=new THREE.SphereGeometry(11200,64,32);_g.rotateX(Math.PI/2);return _g;})());
  const mat=new THREE.MeshBasicMaterial({map:skyMap,color:0xffffff,side:THREE.BackSide,transparent:true,opacity:root.userData.opacity*(root.userData.isSurfStars?.045:.10),depthWrite:false,fog:false,blending:THREE.AdditiveBlending,toneMapped:false});

  const u=skyUniforms169(root);
  mat.onBeforeCompile=function(shader){
   shader.uniforms.uZenith169=u.uZenith169;
   shader.uniforms.uTau169=u.uTau169;
   shader.uniforms.uColumn169=u.uColumn169;
   shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\nvarying vec3 vDir169;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvDir169=normalize(position);');
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>','#include <common>\nvarying vec3 vDir169;\nuniform vec3 uZenith169;\nuniform vec3 uTau169;\nuniform float uColumn169;')
    .replace('#include <color_fragment>','#include <color_fragment>\n{float am169=min(1.0/max(dot(normalize(vDir169),uZenith169),0.04),25.0);diffuseColor.rgb*=exp(-uTau169*(am169*uColumn169));}');
  };
  mat.customProgramCacheKey=function(){return 'catalogue-sky-169-mw';};
  const p=new THREE.Mesh(g,mat);
  p.name='NASA SVS 4851 Milky Way background';p.renderOrder=-80;p.frustumCulled=false;p.layers.mask=root.layers.mask;root.add(p);freezeObsNode(p);root.userData.mapReady=true;
 }
}
function makeSimulationSky(){
 const root=new THREE.Group();root.name='J2000 measured celestial sky';root.userData.opacity=1;skyInstances.add(root);fillSimulationSky(root);return root;
}
var _skyZenithQ169=null,_skyZenithV169=null;
function setSkyOpacity(root,op,opts){
 if(!root)return;root.userData.opacity=op;






 const u=skyUniforms169(root);u.uOpacity169.value=op;
 var mLim=null;
 if(opts&&window.UniverseEnv)mLim=(opts.limitingMag!=null)?opts.limitingMag:UniverseEnv.limitingMagnitude(opts.sunAltDeg,opts.kind);
 u.uLimitMag169.value=(mLim==null||mLim>=6.5)?8:mLim;
 const col=opts&&Number.isFinite(opts.airColumn)?Math.max(0,Math.min(1,opts.airColumn)):0;
 u.uColumn169.value=col;
 if(col>0&&window.UniverseEnv){const t=UniverseEnv.skyTau169(opts.kind||'earth');u.uTau169.value.set(t[0],t[1],t[2]);}
 if(col>0&&opts.zenithWorld){
  _skyZenithQ169=_skyZenithQ169||new THREE.Quaternion();
  _skyZenithV169=_skyZenithV169||new THREE.Vector3();
  _skyZenithV169.set(opts.zenithWorld[0],opts.zenithWorld[1],opts.zenithWorld[2])
   .applyQuaternion(_skyZenithQ169.copy(root.quaternion).invert()).normalize();
  u.uZenith169.value.copy(_skyZenithV169);
 }
 if(typeof renderer!=='undefined'&&renderer.domElement){
  const h=renderer.domElement.height||1000;
  const fov=((typeof worldCamera!=='undefined'&&worldCamera&&worldCamera.fov)||(typeof camera!=='undefined'&&camera&&camera.fov)||60)*Math.PI/180;
  u.uFocalPx169.value=h/(2*Math.tan(fov/2));
  u.uDpr169.value=Math.max(.75,Math.min(2,renderer.getPixelRatio?renderer.getPixelRatio():1));
 }
 for(const p of root.children){if(!p.material)continue;
  if(p.isMesh){const f=mLim!=null&&window.UniverseEnv?UniverseEnv.starVisibility(5.5,mLim>=6.5?8:mLim):1;
   const o=op*f*(root.userData.isSurfStars?.045:.10);
   if(Math.abs((p.material.opacity||0)-o)>1e-4)p.material.opacity=o;
   p.visible=o>0.0015;}
  else p.visible=op>0.0015;  }
 root.visible=op>0;
}
function orientAppSky(root,eye){if(!root)return;root.position.copy(eye);



 root.rotation.set(-Math.PI/2-23.4392911*Math.PI/180,0,0);}




var bootLoadChain=Promise.resolve();
function bootLoad(fn){bootLoadChain=bootLoadChain.then(fn,fn);return bootLoadChain;}










var entryBootQueue=[],entryBootReleased=false;

var observatoryBootQueue=null,observatoryBootReleased=false;


var observatoryBootLoad=function(){};var entryBootLoad=function(){};

function releaseBootQueues(kind){

void 0;

 entryBootReleased=true;entryBootQueue.splice(0).forEach(function(fn){bootLoad(fn);});
}
window.__releaseBootQueues=releaseBootQueues;
bootLoad(function(){return fetchBounded89('assets/data/stars.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(data=>{
 if(!Array.isArray(data.stars)||!data.stars.length)throw Error('Empty HYG catalogue');
 skyCatalogue=data.stars;skyStarGeometry=makeCatalogueGeometry169(skyCatalogue);
 simulationSky=makeSimulationSky();if(!isSimulationEntry())scene.add(simulationSky);  realStars=simulationSky;
 skyInstances.forEach(fillSimulationSky);
}).catch(()=>reportLoadIssue('Star catalogue','measured sky unavailable'));});








var _deepskyPromise230=null;function loadDeepsky230(){if(!_deepskyPromise230)_deepskyPromise230=fetchBounded89('assets/data/deepsky.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()});return _deepskyPromise230;}
bootLoad(function(){return loadDeepsky230().then(data=>{
 if(!Array.isArray(data.objects)||!data.objects.length)throw Error('Empty OpenNGC catalogue');
 if(!skyDeepGeometry){skyDeepGeometry=makeDeepSkyGeometry169(data.objects);skyInstances.forEach(fillSimulationSky);}
}).catch(()=>reportLoadIssue('Deep-sky catalogue','nebulae/galaxies unavailable'));});
defer193('sky',function(){queuePlanetTexture('assets/tex/sky/nasa-milkyway-2020.jpg',t=>{  capStartupTexture(t,2048);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.repeat.x=-1;t.offset.x=1;skyMap=t;skyInstances.forEach(fillSimulationSky);window.LunxAssets?.releaseOrdinary192?.(t,'assets/tex/sky/nasa-milkyway-2020.jpg');  },()=>console.warn('NASA faint-star sky asset unavailable; catalogue only'));});





var REG={};
var labelsOn=true;

var pickables=null,labelItems=null;


var register=function(){};var infoHTML=function(ud){return ud};var SRC_SS='';



var solarGroup=isSimulationEntry()?null:new THREE.Group(); if(solarGroup)scene.add(solarGroup);


var measuredAsteroidRecs=[];

var sunMat=new THREE.MeshBasicMaterial({color:0xffffff}); loadTex('sun',sunMat);







sunMat.onBeforeCompile=function(shader){
 shader.vertexShader=shader.vertexShader
  .replace('#include <common>','#include <common>\nvarying vec3 vLimbN;varying vec3 vLimbV;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\nvLimbN=normalize(mat3(modelMatrix)*normal);vLimbV=normalize(cameraPosition-(modelMatrix*vec4(position,1.0)).xyz);');
 shader.fragmentShader=shader.fragmentShader
  .replace('#include <common>','#include <common>\nvarying vec3 vLimbN;varying vec3 vLimbV;')
  .replace('#include <color_fragment>','#include <color_fragment>\n{float mu=clamp(dot(normalize(vLimbN),normalize(vLimbV)),0.0,1.0);float x=1.0-mu;diffuseColor.rgb*=vec3(1.0-0.25*x-0.30*x*x,1.0-0.28*x-0.35*x*x,1.0-0.34*x-0.41*x*x);}');
};
sunMat.customProgramCacheKey=function(){return 'polish28-limb-v1';};
var sun=new THREE.Mesh(new THREE.SphereGeometry(6,48,48),sunMat);







var sunG=new THREE.Group();spinBasisQuat(poleAtDeg('sun',simDays()),sunG.quaternion);sunG.add(sun);if(!isSimulationEntry())solarGroup.add(sunG);else{sun.userData.simulationOwned=true;sunG.userData.simulationOwned=true;}
register('Sun',sun,{name:'Sun',type:'Star · G2V',fact:'The Sun holds 99.86% of all mass in the solar system. Its light takes 8 minutes 20 seconds to reach Earth — the scene’s point light sits at its centre, so every planet’s day/night terminator is geometrically real for the simulation date.',grid:[['Diameter','1.3914M km'],['Mass','1.989×10³⁰ kg'],['Surface temp','5,505 °C'],['Core temp','15M °C'],['Rotation','25.38 days sidereal (Carrington; ~27 days synodic at equator)'],['Axial tilt','7.25° to ecliptic'],['Age','4.6 billion years'],['Planets','8 + 5 dwarf planets'],['Light to Earth','8 min 20 s']],src:'Source: <a href="https://science.nasa.gov/sun/" target="_blank" rel="noopener">NASA Sun facts</a>.'});
var sunGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfbbf24,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending})); sunGlow.scale.setScalar(15); if(!isSimulationEntry())solarGroup.add(sunGlow);else sunGlow.userData.simulationOwned=true;

var planetRecs={};






var _sphereTopologyCache=new Map(),_sharedSphereAttrs=new WeakSet();
function shareSphereTopology(geo,w,h){
 var key=w+'x'+h,hit=_sphereTopologyCache.get(key);
 if(!hit){hit={uv:geo.attributes.uv,index:geo.index};_sphereTopologyCache.set(key,hit);_sharedSphereAttrs.add(hit.uv);if(hit.index)_sharedSphereAttrs.add(hit.index);return geo;}
 if(geo.attributes.uv!==hit.uv)geo.setAttribute('uv',hit.uv);
 if(geo.index!==hit.index)geo.setIndex(hit.index);
 return geo;
}
function detachSharedSphereTopology(geo){
 if(!geo)return geo;
 if(geo.index&&_sharedSphereAttrs.has(geo.index))geo.setIndex(null);
 if(geo.attributes&&geo.attributes.uv&&_sharedSphereAttrs.has(geo.attributes.uv))delete geo.attributes.uv;
 return geo;
}
function buildBody(el,isDwarf){
 var mat=new THREE.MeshStandardMaterial({roughness:0.85,metalness:0.05,color:0xffffff});


 var shadowUniforms=window.UniverseEnv?UniverseEnv.patchBodyMaterial(mat,{THREE:THREE}):null;
 if(shadowUniforms){var _br=window.UniverseRealism?.BODIES[el.id]?.radiusKm||numDiamKm(el)/2;
  shadowUniforms.uKmPerLocalUnit.value=_br/el.vr;
  var _ringKm={saturn:[66900,140000,.95],uranus:[37850,51149,.35],haumea:[2252,2322,.5]}[el.id];
  if(_ringKm){shadowUniforms.uRingInnerKm.value=_ringKm[0];shadowUniforms.uRingOuterKm.value=_ringKm[1];shadowUniforms.uRingOpacity.value=_ringKm[2];}


  if(el.id==='earth')shadowUniforms.uNightEmissive.value=1;
  if(el.id==='mercury'){shadowUniforms.uOpposition.value=0.9;shadowUniforms.uRegolith173.value.set(0.25,0.85);mat.roughness=0.95;mat.metalness=0;}  if(el.id==='mars'){shadowUniforms.uOpposition.value=0.35;shadowUniforms.uRegolith173.value.set(0.45,0.55);mat.roughness=0.95;mat.metalness=0;}  }
 if(TEX[el.id])loadTex(el.id,mat); else {mat.color.set(el.color||0x9ca3af);



}
 var tiltG=new THREE.Group(); var _simBody=isSimulationEntry()&&window.UniverseSimulationWorld; var mesh=_simBody?window.UniverseSimulationWorld.createBody(THREE,{radius:el.vr,widthSeg:128,heightSeg:96,material:mat,id:el.id}):new THREE.Mesh(new THREE.SphereGeometry(el.vr,128,96),mat); shareSphereTopology(mesh.geometry,128,96);if(_simBody){tiltG.userData.simulationOwned=true;}
 var physical=window.UniverseRealism?.BODIES[el.id];if(physical?.axesKm)mesh.geometry.scale(physical.axesKm[0]/physical.radiusKm,physical.axesKm[2]/physical.radiusKm,physical.axesKm[1]/physical.radiusKm);  else if(physical?.equatorialRadiusKm)mesh.geometry.scale(physical.equatorialRadiusKm/physical.radiusKm,physical.polarRadiusKm/physical.radiusKm,physical.equatorialRadiusKm/physical.radiusKm);
 mesh.userData.visRadiusFactor=physical?.axesKm?Math.max(...physical.axesKm)/physical.radiusKm:physical?.equatorialRadiusKm?physical.equatorialRadiusKm/physical.radiusKm:1;
 mesh.rotation.order='ZYX';















 var spinG=new THREE.Group();
 spinBasisQuat(poleAtDeg(el.id,simDays()),spinG.quaternion);
 mesh.rotation.z=0;
 spinG.add(mesh); tiltG.add(spinG);
void 0;





 var atmoHex={venus:0xf5c15c,earth:0x4aa3ff,mars:0xe07a4a,jupiter:0xd6b48a,saturn:0xe7d8a8,uranus:0x67e8f9,neptune:0x3b82f6,pluto:0x93c5fd}[el.id];
 if(atmoHex&&el.atmo&&el.atmo.indexOf('None')!==0)addAtmoShell(mesh,el.vr,atmoHex,(el.id==='mars'||el.id==='pluto')?0.34:0.8);
 var ud={name:el.name,type:isDwarf?'Dwarf planet':'Planet',fact:el.fact,grid:[['Diameter',el.diam],['Mass',el.mass],['Gravity',el.grav],['Avg. temperature',el.temp],['Semi-major axis',el.a.toFixed(3)+' AU (mean orbit size, not today’s distance)'],['Orbital period',(el.period<1000?el.period.toFixed(1)+' days':(el.period/365.25).toFixed(2)+' years')],['Rotation period',el.rotLabel||(Math.abs(el.rotH)>48?(Math.abs(el.rotH)/24).toFixed(1)+' days '+(el.rotH<0?'(retrograde)':'') : el.rotH.toFixed(2)+' h'+(el.rotH<0?' (retrograde)':''))],['Axial tilt',el.tiltLabel||el.tilt+'°'],['Eccentricity',el.e.toFixed(3)],['Inclination',el.I.toFixed(2)+'°'],['Known moons',String(el.moons)],['Atmosphere',el.atmo]],src:SRC_SS};
 register(el.name,mesh,ud);
 var rec={el:el,mesh:mesh,tiltG:tiltG,spinG:spinG,moons:[],shadowUniforms:shadowUniforms}; planetRecs[el.id]=rec;
 if(el.id==='earth'){




  var cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,depthWrite:false,roughness:1,metalness:0});
  if(window.UniverseEnv&&rec.shadowUniforms)UniverseEnv.patchBodyMaterial(cloudMat,{THREE:THREE,uniforms:rec.shadowUniforms});
  acquireSharedTexture(TEX_CLOUDS,'globe:earth-clouds',window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.essential:0)  .then(function(t){var settled=false;queueTextureUpload(t,function(){settled=true;t.colorSpace=THREE.NoColorSpace;raiseAnisotropy(t,governorAnisotropy(16));if(!cloudMat.alphaMap||cloudMat.alphaMap===t||cloudMat.alphaMap.image?.width<=t.image.width){cloudMat.alphaMap=t;cloudMat.needsUpdate=true;if(clouds)clouds.visible=true;}else releaseSharedTexture(t,'globe:earth-clouds');},{essential:true,tag:'globe:earth-clouds',onCancel:function(){if(settled)return;settled=true;if(cloudMat.alphaMap!==t)releaseSharedTexture(t,'globe:earth-clouds');console.warn('Real Earth clouds upload shed — clouds hidden');if(clouds&&!cloudMat.alphaMap)clouds.visible=false;}});},function(){ console.warn('Real Earth clouds unavailable — clouds hidden');if(clouds&&!cloudMat.alphaMap)clouds.visible=false;});
  var cloudGeo=shareSphereTopology(new THREE.SphereGeometry(el.vr,128,96),128,96);cloudGeo.scale((6378.137+6.5)/6371,(6356.752+6.5)/6371,(6378.137+6.5)/6371)  ;var clouds=new THREE.Mesh(cloudGeo,cloudMat);mesh.add(clouds);rec.clouds=clouds;
  defer193('night',function(){acquireSharedTexture(TEX_NIGHT,'globe:earth-night').then(function(t){  var settled=false;queueTextureUpload(t,function(){settled=true;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=governorAnisotropy(1);mat.emissiveMap=t;mat.emissive=new THREE.Color(0xcf9a4a);mat.emissiveIntensity=0.85;mat.needsUpdate=true;},{essential:true,tag:'globe:earth-night',onCancel:function(){if(settled)return;settled=true;if(mat.emissiveMap!==t)releaseSharedTexture(t,'globe:earth-night');}});},function(){});});    }
 if(el.rings){


















  var rInF=el.id==='saturn'?1.149:el.id==='haumea'?(2287-35)/797.5:1.481,rOutF=el.id==='saturn'?2.404:el.id==='haumea'?(2287+35)/797.5:2.001;
  rec.ringOuter=el.vr*rOutF;








  var ringMat=new THREE.MeshStandardMaterial({color:el.id==='saturn'?0xd8c49a:el.id==='haumea'?0xe7e5e4:0x9fb4bc,roughness:1,metalness:0,side:THREE.DoubleSide,transparent:true,opacity:el.id==='haumea'?0.5:el.thin?0.35:0.95});
  var ringUniforms=window.UniverseEnv?UniverseEnv.patchBodyMaterial(ringMat,{THREE:THREE}):null;
  if(ringUniforms)ringUniforms.uKmPerLocalUnit.value=(window.UniverseRealism?.BODIES[el.id]?.radiusKm||numDiamKm(el)/2)/el.vr;
  rec.ringUniforms=ringUniforms;
  var ring=new THREE.Mesh(new THREE.RingGeometry(el.vr*rInF,el.vr*rOutF,96),ringMat);
  ring.rotation.x=Math.PI/2; mesh.add(ring); ring.position.set(0,0,0);
  ring.geometry.translate(0,0,0);



  if(el.id==='saturn'){var rg=ring.geometry,rp=rg.attributes.position,ruv=rg.attributes.uv,rv3=new THREE.Vector3(),rIn=el.vr*rInF,rOut=el.vr*rOutF;
   for(var ri=0;ri<rp.count;ri++){rv3.fromBufferAttribute(rp,ri);ruv.setXY(ri,Math.max(0,Math.min(1,(rv3.length()-rIn)/(rOut-rIn))),0.5)}
   queuePlanetTexture(TEX_RING,function(t){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=governorAnisotropy(1);ring.material.map=t;ring.material.needsUpdate=true;


   if(rec.shadowUniforms){rec.shadowUniforms.uRingAlphaMap.value=t;rec.shadowUniforms.uRingAlphaTex.value=1;}},function(){},window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.planet:10)}}
 return rec;
}

PLANETS.forEach(function(p){if(isSimulationEntry()&&!['earth','mars','jupiter'].includes(p.id))return;buildBody(p,false)});
if(!isSimulationEntry())DWARFS.forEach(function(p){buildBody(p,true)});


var moonRecs=[];

var measuredShapes=new Map();var attachMeasuredMoonShape=function(){};

MOONS.forEach(function(mn,idx){if(isSimulationEntry()&&mn.n!=='Moon')return;
 var parent=planetRecs[mn.p]; if(!parent)return;
 var r=Math.max(0.11,Math.min(0.85,(mn.d/12742)*3.4));



 var _pd=numDiamKm(parent.el); var trueR=_pd?(mn.d/_pd)*parent.el.vr:r;
 var mat=new THREE.MeshStandardMaterial({roughness:0.95,metalness:0});
 var moonShadowUniforms=window.UniverseEnv?UniverseEnv.patchBodyMaterial(mat,{THREE:THREE}):null;
 if(moonShadowUniforms){moonShadowUniforms.uKmPerLocalUnit.value=(window.UniverseRealism?.BODIES[mn.n.toLowerCase()]?.radiusKm||mn.d/2)/r;



  if(mn.n==='Moon'){moonShadowUniforms.uUmbraGlow.value.set(0.30,0.07,0.02);moonShadowUniforms.uOpposition.value=0.55;moonShadowUniforms.uRegolith173.value.set(0.30,0.6);moonShadowUniforms.uEarthshine173.value=0.045;  }
  else if(mn.n!=='Titan'){moonShadowUniforms.uOpposition.value=0.6;moonShadowUniforms.uRegolith173.value.set(0.35,0.7);}  }





 var _mid=mn.n.toLowerCase();
 if(TEX[_mid])loadTex(_mid,mat); else mat.color.set(mn.c);
 var mesh=(isSimulationEntry()&&window.UniverseSimulationWorld)?window.UniverseSimulationWorld.createBody(THREE,{radius:r,widthSeg:_mid==='moon'?128:48,heightSeg:_mid==='moon'?96:32,material:mat,id:_mid}):new THREE.Mesh(new THREE.SphereGeometry(r,_mid==='moon'?128:48,_mid==='moon'?96:32),mat);   shareSphereTopology(mesh.geometry,_mid==='moon'?128:48,_mid==='moon'?96:32);
 var bodyAxes=UniverseRealism.BODIES[_mid];if(bodyAxes?.axesKm)mesh.geometry.scale(bodyAxes.axesKm[0]/bodyAxes.radiusKm,bodyAxes.axesKm[2]/bodyAxes.radiusKm,bodyAxes.axesKm[1]/bodyAxes.radiusKm);else if(bodyAxes?.equatorialRadiusKm)mesh.geometry.scale(bodyAxes.equatorialRadiusKm/bodyAxes.radiusKm,bodyAxes.polarRadiusKm/bodyAxes.radiusKm,bodyAxes.equatorialRadiusKm/bodyAxes.radiusKm);
 mesh.userData.visRadiusFactor=bodyAxes?.axesKm?Math.max(...bodyAxes.axesKm)/bodyAxes.radiusKm:bodyAxes?.equatorialRadiusKm?bodyAxes.equatorialRadiusKm/bodyAxes.radiusKm:1;
 attachMeasuredMoonShape(_mid,mesh,r);
 var holder=new THREE.Group(); if(!isSimulationEntry())parent.tiltG.add(holder);else holder.userData.simulationOwned=true; holder.add(mesh);
 var nominal=localOrbitR(parent.el.vr,mn.dist),dVis=nominal;



 var minD=Math.max(parent.el.vr+1.1,(parent.ringOuter||0)+r+0.85);
 dVis=UScale.overviewRadius(mn.dist,minD);
 mesh.position.set(dVis,0,0);
 if(mn.n!=='Moon'){(function(k,material){

  var tries=0;
  (function attempt(){
   if(!window.UniverseLODSource){if(++tries<12){setTimeout(attempt,500);return;}}
   if(!loadTexHiAllowed(k)){if(++tries<900){setTimeout(attempt,2000);}return;}
   loadHiresManifest().then(m=>{if(!m[k])return;var tier=window.UniverseRuntime?UniverseRuntime.selectTextureTier(m[k],{renderer:renderer}):m[k];if(!tier||tier.exceedsHardware)return;acquireSharedTexture('assets/tex/hires/'+tier.file,'globe:'+k).then(t=>{queueTextureUpload(t,function(){t.colorSpace=THREE.SRGBColorSpace;var old=material.map;if(old&&old!==t&&old.image&&t.image&&old.image.width===t.image.width&&(!old.userData||old.userData.baseTexKey!==k)){releaseSharedTexture(t,'globe:'+k);return;}material.map=t;material.color.set(0xffffff);material.needsUpdate=true;if(old&&old!==t&&old.userData&&old.userData.baseTexKey===k)releaseSharedTexture(old,'globe:'+k);},{tag:'globe:'+k,onCancel:function(){releaseSharedTexture(t,'globe:'+k);}});})}).catch(()=>reportLoadIssue('Hi-res moon texture','standard texture in use'));
  })();
 })(mn.n.toLowerCase(),mat);}
 if(mn.n==='Titan')addAtmoShell(mesh,r,0xf59e0b,0.85);
 if(mn.n==='Triton')addAtmoShell(mesh,r,0xf9a8d4,0.3);
 var ud={name:mn.n,type:'Moon of '+parent.el.name,fact:mn.f,grid:[['Parent planet',parent.el.name],['Diameter',mn.dims||mn.d.toLocaleString('en-US')+' km'],['Orbital period',Math.abs(mn.per).toFixed(mn.per<10?3:2)+' days'+(mn.per<0?' (retrograde)':'')],['Distance from parent',mn.dist.toLocaleString('en-US')+' km'],['Rotation',mn.n==='Nereid'?'11.594 h — NOT synchronous; pole unknown (Neptune’s shown as placeholder)':mn.n==='Moon'?'27.32 days synchronous — libration ±7.9° lon / ±6.7° lat (59% of the surface seen over a month)':'Synchronous — same face to '+parent.el.name+' on average; libration rocks it (steady spin vs varying orbital speed/tilt)'],['Position status',mn.n==='Moon'?'Real — Astronomy Engine GeoVector, LROC texture (NASA)':'Calculated — eccentric Kepler orbit']],src:'Source: <a href="https://science.nasa.gov/solar-system/moons/" target="_blank" rel="noopener">NASA planetary satellite data</a>. Moon positions use cached JPL Horizons vectors in their window and their real eccentric Kepler orbits outside it, periapsis–apoapsis swings included for every moon (Nereid 1.4M–9.6M km, Titan 1.19M–1.26M km, Iapetus 3.46M–3.67M km, Callisto 1.869M–1.896M km, Europa 665k–677k km), each orbit plane and periapsis precessing at its measured secular rate (Amalthea’s plane turns full circle in ~144 days under Jupiter’s oblateness, Triton’s in ~688 years); faces spin on the tabulated IAU W series so libration is real — local orbit radii and body sizes are illustrative in the Observatory. Simulation distances use physical kilometre coordinates, independent of the drawing.'};
 register(mn.n,mesh,ud);
 var rec={mn:mn,id:_mid,mesh:mesh,holder:holder,dVis:dVis,r:r,trueR:trueR,shadowUniforms:moonShadowUniforms,nominalRadius:UScale.overviewRadius(mn.dist,minD),minD:minD,phase:(idx*2.399)%(Math.PI*2),poleApp:spinPoleAppVec(poleAtDeg(_mid,simDays())),spinQuat:spinBasisQuat(poleAtDeg(_mid,simDays()))};   moonRecs.push(rec); parent.moons.push(rec);
});

Object.keys(planetRecs).forEach(function(pid){var ms=planetRecs[pid].moons.slice().sort(function(a,b){return a.mn.dist-b.mn.dist});
 for(var i=1;i<ms.length;i++){var need=ms[i-1].dVis+0.62;if(ms[i].dVis<need)ms[i].dVis=need}});


var beltPts=[];var HALLEY={a:17.834145,e:0.96714291,I:162.26269,L:236.200968,lp:169.75257,om:58.42008,period:27509.13};var halleyMesh=null,halleyTail=null;var shadowCone=function(){return new THREE.Object3D()};var _eclipseDummy=function(){var o=new THREE.Object3D();o.visible=false;return o};var earthShadow=null,moonShadow=null,earthPenumbra=null,moonPenumbra=null,alignGeo=null,alignLine=null;var YAXIS=new THREE.Vector3(0,1,0);var astroEclCache={key:'',list:[]};var astroEclipses=function(){return[]};var eclipseState=function(){return{active:null,next:null}};var updateEclipseGeometry=function(){};


var craftGroup=isSimulationEntry()?null:new THREE.Group(); if(craftGroup)solarGroup.add(craftGroup);
var craftRecs={};

function isDataOnlyCraft(id){return window.UniverseRealism?.BODIES?.[id]?.kind==='spacecraft';}


var ringTexC=null;

function stdM(c,m,r){return new THREE.MeshStandardMaterial({color:c,metalness:m==null?0.65:m,roughness:r==null?0.42:r})}
var panelTexC=canvasTex(128,64,function(x,w,h){x.fillStyle='#16295e';x.fillRect(0,0,w,h);x.strokeStyle='rgba(147,197,253,.55)';x.lineWidth=1;for(var i=0;i<=8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(var j=0;j<=4;j++){x.beginPath();x.moveTo(0,j*h/4);x.lineTo(w,j*h/4);x.stroke()}});
var MAT_WHITE=stdM(0xf1f5f9,0.25,0.5), MAT_SILVER=stdM(0xb8c2cc,0.85,0.32), MAT_DARK=stdM(0x1f2937,0.6,0.5), MAT_GOLD=stdM(0xd4a017,0.9,0.3), MAT_GOLDFOIL=stdM(0xb45309,0.75,0.45), MAT_PANEL=new THREE.MeshStandardMaterial({map:panelTexC,metalness:0.55,roughness:0.35}), MAT_BLACK=stdM(0x0b0f16,0.4,0.6);
function part(parent,geo,mat,x,y,z,rx,ry,rz){var ms=new THREE.Mesh(geo,mat);ms.position.set(x||0,y||0,z||0);if(rx)ms.rotation.x=rx;if(ry)ms.rotation.y=ry;if(rz)ms.rotation.z=rz;parent.add(ms);return ms}
function panel(parent,w,h,mat,x,y,z,rz){return part(parent,new THREE.BoxGeometry(w,h,0.035),(mat||MAT_PANEL),x,y,z,0,0,rz||0)}

var MODEL_NOTES={};






var buildCraftModel=function(){return null};var craftMarker=function(){return null};




var SGP={recs:{},live:false,issAlt:null,issVel:null};function parseTLEs(){return {}}function loadTLEs(){}function sgpOffset(){return null}




var exoGroup=null,deepGroup=null,milkyGroup=null,starsGroup=null,cosmicGroup=null,mvGroup=null,GALC=null,GALN=null,exoSysGroups={},exoSysHosts={},exoSysPlanets={},currentExoSys='trappist',exoRecs=[],helioShells=[],edgeShellMat=null,layerCur={stars:1,deep:1,milky:1,cosmic:0},layerTagged=false,layerFadeTargets={stars:0,deep:0,milky:0,cosmic:0},ismPts=null,ismBase=null,ismPhase=null,ISM_N=420,oortPts=null,oortMk=null,proximaMk=null,proximaLine=null,ISM_DIR=null,_ismDrift=null;function radecVec(){return new THREE.Vector3()}function bubbleShell(){return null}function tagLayerMats(){}function setGroupFade(){}function sstep(a,b,x){var t=(x-a)/(b-a);return t<0?0:t>1?1:t*t*(3-2*t)}function updateLayerFades(){}function updateInterstellar(){}function showExoSystem(){}




var tmpV=null,tmpV2=null;







var escapePosAU=function(){return new THREE.Vector3()};var craftAU=function(){return 0};


function simTrueScaleActive(){return S.view.mode==='flight'||S.view.mode==='surface'||!!S.flight.simOrbit||!!S.flight.travelAnim||S.view.surfaceActive;}

var simPixelAngle=function(){return 0};var simCraftTheta=function(){return null};

var _atmoShellKey=null;

var applyTrueScaleSim=function(){};window.UniverseTrueScaleDiag=function(){return{}};


var _identityQ=new THREE.Quaternion();

var _YAXIS=null,_spinX=null,_spinY=null,_spinZ=null,_spinV=null,_spinM=null,_spinQ=null,_spinQ2=null;








var shadowEntries=null,shadowEntryById=null;

var _shQ=null,_shM4=null,_shRx=null;

function buildShadowEntries(){
 shadowEntries=[];shadowEntryById={};
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id];
  var e={id:id,kind:'planet',rec:rec,centreKm:[0,0,0],radiusKm:window.UniverseRealism?.BODIES[id]?.radiusKm||numDiamKm(rec.el)/2,uniforms:rec.shadowUniforms,candidates:[]};
  shadowEntries.push(e);shadowEntryById[id]=e;
  if(rec.ringUniforms){var re={id:id+'-ring',kind:'ring',rec:rec,centreKm:e.centreKm,radiusKm:e.radiusKm,uniforms:rec.ringUniforms,candidates:[]};
   shadowEntries.push(re);e.ringEntry=re;}});
 moonRecs.forEach(function(mr){
  var e={id:mr.id,kind:'moon',mr:mr,parentId:mr.mn.p,centreKm:[0,0,0],radiusKm:window.UniverseRealism?.BODIES[mr.id]?.radiusKm||mr.mn.d/2,uniforms:mr.shadowUniforms,candidates:[]};
  shadowEntries.push(e);shadowEntryById[mr.id]=e;});
 shadowEntries.forEach(function(e){
  if(e.kind==='planet'){moonRecs.forEach(function(mr){if(mr.mn.p===e.id)e.candidates.push(shadowEntryById[mr.id]);});}
  else if(e.kind==='moon'){var parent=shadowEntryById[e.parentId];if(parent)e.candidates.push(parent);
   moonRecs.forEach(function(mr){if(mr.mn.p===e.parentId&&mr.id!==e.id)e.candidates.push(shadowEntryById[mr.id]);});}
  else if(e.kind==='ring'){var host=shadowEntryById[e.rec.el.id];e.candidates.push(host);
   moonRecs.forEach(function(mr){if(mr.mn.p===e.rec.el.id)e.candidates.push(shadowEntryById[mr.id]);});}});
}

var shadowPlanetFrameM4=function(){return new THREE.Matrix4()};


var updateShadowUniforms=function(){};




function shadowFamilyIds(id){
 if(!shadowEntries)buildShadowEntries();
 var e=shadowEntryById[id];if(!e)return [id];
 var ids=[id];e.candidates.forEach(function(c){ids.push(c.id);});
 return ids;
}


function shadowFactorAtKm(pointKm,focusId){
 if(!window.UniverseEnv||!pointKm)return 1;
 var bodies=[];
 shadowFamilyIds(focusId).forEach(function(id){
  var c=bodyPositionKm(id);if(!c)return;
  var r=window.UniverseRealism?.BODIES[id]?.radiusKm;if(!(r>0))return;
  bodies.push({id:id,centreKm:c,radiusKm:r});});
 return UniverseEnv.pointShadowFactor(pointKm,bodies,null);
}

var updatePositions=function(){};


var telElCache={};
function setTel(id,v){var e=telElCache[id];if(!e||!e.isConnected){e=document.getElementById(id);if(e)telElCache[id]=e;}if(e&&e.textContent!==v)e.textContent=v}

var voyagerVector=function(){return null};var dirvOf=function(){return new THREE.Vector3()};


var moonDistKm=function(){return 384400};


var updateTelemetry=function(){};var moonPhaseName=function(age){return age<1.85?'New Moon':age<5.54?'Waxing Crescent':age<9.23?'First Quarter':age<12.92?'Waxing Gibbous':age<16.61?'Full Moon':age<20.30?'Waning Gibbous':age<23.99?'Last Quarter':'Waning Crescent'};var moonPhase=function(){return{age:0,illum:0,name:moonPhaseName(0)}};var sunGeometry=function(){return{lam:0,dec:0,season:'',nextEv:null}};var seasonCache={};var nextSeasonEvent=function(){return null};var conjCache={day:-1e9,res:null};var closestPairing=function(){return null};



var following=null, selected=null;

var infoPanel=null,sidePanel=null;var sheetMinState={};


var hintEl=null,legendEl=null;


var showInfo=function(){};


var camAnim=null;


var veilEl=null;var easeInOut=function(t){return t};







function dampK(rate,dt){return dt>0?1-Math.exp(-rate*dt):0}

var startCamFlight=function(){};var flyToObject=function(){};var focusObject=function(){};var inspectObject=function(){};


var followHud=null,followHudTxt=null,followDist=12,lastFollowPos=null;


var syncFollowHud=function(){};


var CATALOG={};var focusByName=function(){return false};var armSheet=function(){};var sideHTML=function(){};var itemBtn=function(){return ''};var renderSide=function(){};var VERCEL_JSON='';var renderDeploy=function(){};var renderMission=function(){};


var fpsBadgeEl=document.getElementById('fpsBadge');



function effectivePixelCap(){
 const quality=displayGovernor?.get();
 if(!quality||qaMode||SETTINGS.quality==='cinematic')return SETTINGS.pixelCap;
 return Math.min(SETTINGS.pixelCap,(S.flight.launchActive||S.flight.physicalTransfer)?quality.launchCap:quality.pixelCap);
}
var _rtFactor195=1,_rtSamples195=0;
function syncDisplayScale(){
 let ratio=Math.min(window.devicePixelRatio||1,effectivePixelCap());





 try{
  const _powered=typeof launchState!=='undefined'&&launchState&&!launchState.done;
  window.__geometryStageHold195=!!_powered;
  const _UR=window.UniverseRuntime;
  if(_UR?.rtBudget195&&!qaMode&&SETTINGS.quality!=='cinematic'){
   if(!_rtSamples195){const _gl=renderer.getContext?.();_rtSamples195=_gl?_gl.getParameter(0x80A9)||4:4;}
   const _budget=_UR.rtBudget195({cssW:innerWidth,cssH:innerHeight,requestedRatio:ratio,samples:_rtSamples195,
    constrained:!!_UR.constrained,weakDesktop:!!_UR.weakDesktop,
    widerMiB:window.__census191?.residencyWiderTotalMiBEstimate||0});
   if(!_powered)_rtFactor195=_budget.factor;
   ratio=Math.max(Math.min(ratio,.65),Math.min(ratio,_budget.ratio/Math.max(_budget.factor,.01)*_rtFactor195));
   window.__rtBudget195={..._budget,ratio,appliedFactor:_rtFactor195};
  }
 }catch(e){}
 if(Math.abs(renderer.getPixelRatio()-ratio)>.001)renderer.setPixelRatio(ratio);



 try{const _c=renderer.domElement;
  if(_c&&(_c.clientWidth!==innerWidth||_c.clientHeight!==innerHeight))
   renderer.setSize(innerWidth,innerHeight);}catch(e){}
}
function applySettings(){
 syncReduceMotionClass();
 var q=SETTINGS.quality;
 displayGovernor?.setPreset(qaMode?'cinematic':q,performance.now());
 syncDisplayScale();
 var starsOn=SETTINGS.stars&&q!=='performance';
 if(realStars)setSkyOpacity(realStars,starsOn?1:0);
 orbitLines.forEach(function(l){l.visible=SETTINGS.orbits});
 labelsOn=SETTINGS.labels; if(labelsEl)labelsEl.style.display=labelsOn?'':'none';
 var lb=document.getElementById('labelsBtn'); if(lb){lb.textContent=labelsOn?'🏷':'🚫🏷';lb.setAttribute('aria-label','Labels '+(labelsOn?'on':'off'));lb.setAttribute('aria-pressed',labelsOn?'true':'false')}
 fpsBadgeEl.classList.toggle('show',SETTINGS.fpsMeter);
}

var tglRow=function(){return ''};var renderSettings=function(){};var syncSpeedPair=function(){};




var inSolarMode=function(){return false};


var setMode=function(m){if(m!=='launch')return;if(m===S.view.mode)return;try{window.UniverseFlightRecorder?.event('mode',{from:S.view.mode,to:m},true)}catch(e){}S.view.mode=m;camera.far=24000;controls.maxDistance=12000;camera.updateProjectionMatrix();syncClockProfile();following=null;enterLaunchPad()};


















var anticipateWatchdog=window.UniverseAnticipate?UniverseAnticipate.createWatchdog({
 record:function(type,data){try{window.UniverseFlightRecorder?.event(type,data,true);}catch(e){}}
}):null;
var anticipateResumeAt=null;
document.addEventListener('visibilitychange',function(){if(!document.hidden)anticipateResumeAt=performance.now();});
function anticipateState(extra){
 var last=null;try{last=window.UniverseFlightRecorder?.report?.().lastState||null;}catch(e){}
 var state=Object.assign({},last||{});
 state.mobile=!!window.UniverseRuntime?.mobile;state.constrained=constrainedDevice();
 state.hidden=!!document.hidden;
 state.airborne=!!((typeof launchState!=='undefined'&&launchState&&launchState.t>=0)||(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer&&S.flight.physicalTransfer.fromLaunch));
 state.capsuleReady=(typeof destinationReturnModel!=='undefined'&&!!destinationReturnModel)||!!(typeof lcSurf==='function'&&lcSurf()?.model?.flownCapsule);
 state.capsuleLoading=typeof destinationReturnLoad!=='undefined'&&!!destinationReturnLoad;
 state.handedOff=!!(typeof launchState!=='undefined'&&launchState&&launchState.handedOff);
 state.separated=!!(typeof launchState!=='undefined'&&launchState&&(launchState.sep||launchState.handedOff));
 state.sinceResumeMs=anticipateResumeAt==null?null:Math.round(performance.now()-anticipateResumeAt);

 state.viewSwitchesRecent=(window.__anticipateViewSwitches||[]).filter(function(t){return performance.now()-t<10000;}).length;
 var _gate=document.getElementById('launchAssetGate');
 state.gateStalledMs=(_gate&&(_gate.dataset.state==='loading'||_gate.dataset.state==='streaming')&&window.__anticipateGateSince)?Math.round(performance.now()-window.__anticipateGateSince):0;
 state.warp=typeof S.clock.speed!=='undefined'?S.clock.speed:state.warp;
 state.launchT=(typeof launchState!=='undefined'&&launchState&&typeof launchState.t==='number')?launchState.t:null;
 if(state.launchT!=null&&state.launchT<0)state.phase='terminal count';
 else if(state.launchT!=null&&!state.handedOff)state.phase='liftoff-ascent';
 else if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer)state.phase=launchTelemetry.phase||'departure';
 return Object.assign(state,extra||{});
}
function anticipateSample(state){
 if(!anticipateWatchdog)return null;
 var r=anticipateWatchdog.sample(state);
 window.__anticipateLevel=r.level;
 window.__anticipateAdmission=r.admission;
 return {level:r.level,sampledLevel:r.sampledLevel,score:r.score,reasons:r.reasons,actions:r.actions};
}
function anticipateShed(moment){





 var out={moment:moment,tiles:null,farResidency:null,policy:'angular-size-lod'};
 try{var L=(typeof lcSurf==='function')?lcSurf():null;
  out.tiles={resident:L?.continuous?.tiles?.stats?.resident??null,cap:L?.continuous?.tiles?.stats?.cap??null};
 }catch(e){out.error=String(e&&e.message||e);}
 try{window.UniverseFlightRecorder?.event('anticipation-shed',out,true);}catch(e){}
 return out;
}
function anticipatePreflight(moment){
 if(!window.UniverseAnticipate)return null;
 var shed=anticipateShed(moment);
 var pf=UniverseAnticipate.preflight(anticipateState(),moment);
 if(shed)pf.shed=shed;
 try{window.UniverseFlightRecorder?.event('anticipation-preflight',pf,true);}catch(e){}
 return pf;
}



function anticipateTransition(moment){
 try{
  var pf=anticipatePreflight(moment);

  anticipateSample(anticipateState());
  return pf;
 }catch(e){return null;}
}
window.__anticipateTransition=anticipateTransition;










function anticipateNextFrame(fn){
 var f=(typeof renderedFrames!=='undefined')?renderedFrames:0,t0=performance.now();
 (function poll(){if(((typeof renderedFrames!=='undefined')&&renderedFrames>f)||performance.now()-t0>3000)fn();else setTimeout(poll,16);})();
}




var programLedger=(window.UniverseAnticipate&&UniverseAnticipate.createProgramLedger)?UniverseAnticipate.createProgramLedger():null;

var programAuditTracker=globalThis.UniverseSpine?UniverseSpine.createProgramAuditTracker():null;
function spineRecorderFields(){
 var spine=null;
 try{var _f=typeof S.flight.physicalTransfer!=='undefined'?S.flight.physicalTransfer:null;
  var _st=typeof launchState!=='undefined'?launchState:null;
  var _in=(_f&&_f.state)?Object.assign({},_f.state,{epoch:_f.epoch}):(_st&&_st.snap)?_st.snap:null;
  spine=(_in&&globalThis.UniverseSpine)?UniverseSpine.recorder(UniverseSpine.snapshot(_in)):null;}catch(e){}
 var programAudit=null;
 try{programAudit=programAuditTracker?programAuditTracker.report(renderer.info?.programs?.length??null):null;}catch(e){}
 var guided=null;
 try{guided=window.UniverseWalkthrough&&UniverseWalkthrough.guidedRecorder?UniverseWalkthrough.guidedRecorder():null;}catch(e){}
 return {spine:spine,programAudit:programAudit,guided:guided};
}

var heavyWindow=(window.UniverseAnticipate&&UniverseAnticipate.createHeavyWindow)?UniverseAnticipate.createHeavyWindow():null;




window.__heavyHolder=function(){try{return heavyWindow?heavyWindow.holder():null;}catch(e){return null;}};

function programSample(source){
 if(!programLedger||!renderer.info?.programs)return null;
 var keys=renderer.info.programs.map(function(pr){return pr.cacheKey||String(pr.id);});
 var r=programLedger.sample(source||(heavyWindow&&heavyWindow.holder())||'render',keys);
 try{window.__program263=Object.assign({},window.__program263,{programs:keys.length,lastAdded:r.added,lastSource:r.source});}catch(e){}

 try{programAuditTracker?.sample(r.source,r.added,(typeof launchState!=='undefined'&&launchState&&launchState.snap&&launchState.snap.phase)||(typeof S!=='undefined'&&S.frame&&S.frame.route)||null);}catch(e){}
 if(r.added>=8||r.removed>=8){try{window.UniverseFlightRecorder?.event('programs',r,true);}catch(e){}}
 return r;
}







function terminalOrAscent(){
 return typeof launchState!=='undefined'&&!!launchState&&!launchState.done&&!launchState.handedOff&&
  typeof launchState.t==='number'&&launchState.t>=-30&&
  !['orbit','dragon-coast'].includes(launchState.snap?.phase);
}
function prebuildCoastPhase(){return typeof launchState!=='undefined'&&!!launchState&&['orbit','dragon-coast'].includes(launchState.snap?.phase);}


function anticipateStageHandoff(steps,onAbort,shouldContinue,onStale){
 var _stageDeadline=performance.now()+25000;
 var plan=window.UniverseAnticipate?UniverseAnticipate.handoffPlan(anticipateState()):{staged:false};
 var i=0;
 function run(){
  if(performance.now()>_stageDeadline){try{window.UniverseFlightRecorder?.event('anticipation-stage-error',{step:'handoff-deadline',error:'staging exceeded 25s, clock released for retry'},true);}catch(e){}if(typeof onAbort==='function')onAbort(new Error('handoff staging deadline'));return;}
  if(shouldContinue&&!shouldContinue()){if(typeof onStale==='function')onStale();return;}
  if(i>=steps.length)return;
  var step=steps[i];



  i++;
  try{window.UniverseFlightRecorder?.event('anticipation-stage',{step:step.name,index:i,total:steps.length,staged:plan.staged},true);}catch(e){}
  try{if(step.run()===false){if(typeof onAbort==='function')onAbort(new Error('stage step '+step.name+' returned false'));return;}}catch(e){try{window.UniverseFlightRecorder?.event('anticipation-stage-error',{step:step.name,error:String(e&&e.message||e)},true);}catch(_e){}if(typeof onAbort==='function')onAbort(e);return;}
  try{programSample('handoff:'+step.name);}catch(e){}
  try{anticipateSample(anticipateState());}catch(e){}
  if(i<steps.length){if(plan.staged)anticipateNextFrame(run);  else run();}
 }
 run();
 return plan.staged;
}






function constrainedDevice(){return !!(window.UniverseRuntime?.constrained||window.UniverseRuntime?.mobile);}
function anticipateStaged(label,steps,shouldContinue,onAbort){
 var staged=!!(constrainedDevice()&&!qaMode);
 if(window.UniverseAnticipate&&UniverseAnticipate.runStaged)
  return UniverseAnticipate.runStaged(steps,{staged:staged,label:label,shouldContinue:shouldContinue,onAbort:onAbort,
   schedule:function(fn){anticipateNextFrame(fn);},
   record:function(type,data){try{window.UniverseFlightRecorder?.event(type,data,true);}catch(e){}}});
 for(var i=0;i<steps.length;i++){if(shouldContinue&&!shouldContinue()){if(onAbort)onAbort();break;}if(steps[i].run()===false){if(onAbort)onAbort();break;}}
 return {staged:false,done:true};
}
var appDisposeQueue=(window.UniverseAnticipate&&UniverseAnticipate.createBudgetQueue)?UniverseAnticipate.createBudgetQueue({
 label:'app-eviction',maxItems:48,maxMs:4,
 schedule:function(fn){setTimeout(fn,16);},
 record:function(type,data){try{window.UniverseFlightRecorder?.event(type,data,true);}catch(e){}}
}):null;
function queueDispose(resource){
 if(!resource||!resource.dispose)return false;
 if(!appDisposeQueue||!constrainedDevice()){resource.dispose();return true;}
 return appDisposeQueue.enqueue(resource,function(){resource.dispose();});
}
function queueDisposeBatch(resources){
 var n=0;for(var i=0;i<resources.length;i++)if(queueDispose(resources[i]))n++;
 return n;
}








window.__evictionPending=function(){
 var n=0;
 try{if(appDisposeQueue)n+=appDisposeQueue.size();}catch(e){}
 try{var L=(typeof lcSurf==='function')?lcSurf():null;var m=L&&L.model;
  if(m&&m.evictionPending)n+=m.evictionPending()||0;
  else if(m&&m.renderBudget){var rb=m.renderBudget();n+=(rb.gpuRelease?rb.gpuRelease.disposeQueued||0:0)+(rb.geometryStreaming?rb.geometryStreaming.evictQueued||0:0);}}catch(e){}
 window.__evictionPendingCount=n;
 return n;
};
var _frCensus={at:0,value:null};
var _frCensusSeq194=0,_frCensusForce194=false;
var _frCensusJob=null;
var _frCensusStale227=null;



















var _frCensusScratch=null,_frCensusDepth=0;
function _frCensusSets(){
 if(!_frCensusScratch)_frCensusScratch={textures:new Set(),geometries:new Set(),materials:new Set(),visited:new Set(),seenImages:new Set(),seenAttrArrays:new Set(),seenShadowMaps:new Set(),seenCpuImages:new Set(),queued:new Set(),seenRT:new Set(),seenBacking193:new Set(),shaderStrings193:new Set(),uniformViews193:new Set(),stack:[]};
 return _frCensusScratch;
}
function _frCensusClearSets(){
 var s=_frCensusScratch;if(!s)return;
 s.textures.clear();s.geometries.clear();s.materials.clear();s.visited.clear();
 s.seenImages.clear();s.seenAttrArrays.clear();s.seenShadowMaps.clear();s.seenCpuImages.clear();
 s.queued.clear();s.seenRT.clear();s.stack.length=0;
 if(s.seenBacking193)s.seenBacking193.clear();if(s.shaderStrings193)s.shaderStrings193.clear();if(s.uniformViews193)s.uniformViews193.clear();
}


















function censusInvalidate194(reason){
 if(_frCensus&&_frCensus.value)_frCensusStale227={at:_frCensus.at,value:_frCensus.value};
 _frCensus={at:0,value:null};_frCensusJob=null;_frCensusClearSets();
 try{window.__census191=null;}catch(e){}
 return reason||true;
}
function censusForce194(opts){
 var sync=!opts||opts.sync!==false,maxMs=(opts&&opts.maxMs)||30000;
 censusInvalidate194('force194');_frCensusForce194=true;
 var t0=performance.now(),c=null,calls=0;
 try{
  do{c=flightRecorderCensus();calls++;}
  while(sync&&c&&c.censusPartial&&!c.censusReentrant&&calls<1000&&performance.now()-t0<maxMs);
 }catch(e){_frCensusForce194=false;throw e;}
 if(c&&!c.censusPartial)_frCensusForce194=false;
 return c?Object.assign({},c,{censusForce194:{calls:calls,ms:Math.round(performance.now()-t0),complete:!!(!c.censusPartial&&!c.censusDeferred),sync:sync}}):c;
}
try{window.__censusForce194=censusForce194;window.__censusInvalidate194=censusInvalidate194;}catch(e){}
function flightRecorderCensus(){
 if(_frCensusDepth>0)return Object.assign({},_frCensus.value||(_frCensusStale227&&_frCensusStale227.value)||{referencedTextures:0,textureMiBEstimate:0,geometryMiBEstimate:0,cpuImageMiBEstimate:0,residencyTotalMiBEstimate:0,censusNodes:0},{censusDeferred:true,censusPartial:false,censusJobDropped:false,censusReentrant:true,censusAgeMs:_frCensus.value?Math.round(performance.now()-_frCensus.at):null});
 _frCensusDepth++;
 try{return flightRecorderCensusWalk();}finally{_frCensusDepth--;}
}
function flightRecorderCensusWalk(){
 var now=performance.now();





 if(_frCensus.value&&now-_frCensus.at<30000)return Object.assign({},_frCensus.value,{censusAgeMs:Math.round(now-_frCensus.at),censusPartial:false,censusDeferred:false});

 var _powered194=(typeof launchState!=='undefined'&&launchState&&!launchState.done&&launchState.t>=-30);
 var _level194=(typeof window!=='undefined'&&window.__anticipateLevel)||null;






 var _padHold194=(typeof S!=='undefined'&&S.flight&&S.flight.launchActive&&!(typeof launchState!=='undefined'&&launchState));
 var _padIdle198=(typeof S!=='undefined'&&S.flight&&S.flight.launchActive&&(!(typeof launchState!=='undefined'&&launchState)||launchState.t<-30));
 var _crit=_powered194||_level194==='critical'||(_level194==='pressure'&&!_padHold194&&!_padIdle198);






 var _censusAge=_frCensus.value?now-_frCensus.at:Infinity;
 var _forceCensus=(_censusAge>45000&&(_frCensus.value||_frCensusStale227))||(_censusAge>120000&&typeof window!=='undefined')  &&typeof window!=='undefined'&&((window.__anticipateLevel==='pressure'&&(_padIdle198||typeof perfState==='undefined'||perfState.fps>=15)&&!(typeof terminalOrAscent==='function'&&terminalOrAscent()))||(typeof launchState!=='undefined'&&launchState&&launchState.handedOff&&window.__anticipateLevel!=='critical'));
 if(_crit&&!_forceCensus&&!_frCensusForce194){











  var _jb=_frCensusJob,_mib198=function(b){return Math.round((b||0)/104857.6)/10;};
  var _lb198=_jb?_mib198((_jb.texBytes||0)+(_jb.geoBytes||0)+(_jb.shadowBytes||0)+(_jb.cpuBytes||0)):0;
  var _base198=_frCensus.value||(_frCensusStale227&&_frCensusStale227.value)||{referencedTextures:_jb?_jb.textures.size:0,textureMiBEstimate:_jb?_mib198(_jb.texBytes):0,geometryMiBEstimate:_jb?_mib198(_jb.geoBytes):0,cpuImageMiBEstimate:_jb?_mib198(_jb.cpuBytes):0,residencyTotalMiBEstimate:_lb198,residencyWiderTotalMiBEstimate:_jb?_mib198((_jb.texBytes||0)+(_jb.geoBytes||0)+(_jb.shadowBytes||0)+(_jb.cpuBytes||0)+(_jb.cpuExtra193||0)):_lb198,censusNodes:_jb?_jb.nodes||0:0,censusPartialLowerBound:true};
  return Object.assign({},_base198,{censusDeferred:true,censusPartial:!!_jb,censusJobDropped:false,censusJobRetained:!!_jb,censusJobNodes:_jb?_jb.nodes||0:null,censusJobAgeMs:_jb?Math.round(now-_jb.startedAt):null,censusPartialLowerBoundMiB:_jb?_lb198:null,censusStale227:!!(!_frCensus.value&&_frCensusStale227),censusAgeMs:_frCensus.value?Math.round(now-_frCensus.at):(_frCensusStale227?Math.round(now-_frCensusStale227.at):null)});} if(false)return {censusDeferred:true,referencedTextures:0,textureMiBEstimate:0,geometryMiBEstimate:0,cpuImageMiBEstimate:0,residencyTotalMiBEstimate:0,censusNodes:0};










 var _job=(_frCensusJob&&now-(_frCensusJob.lastChunkAt198||_frCensusJob.startedAt)<120000)?_frCensusJob:null;
 if(_frCensusJob&&!_job){_frCensusJob=null;_frCensusClearSets();}
 var _sets=_frCensusSets();
 var textures=_job?_job.textures:_sets.textures,geometries=_job?_job.geometries:_sets.geometries,materials=_job?_job.materials:_sets.materials,visited=_job?_job.visited:_sets.visited;
 var texBytes=0,geoBytes=0,nodes=0,seenImages=_job?_job.seenImages:_sets.seenImages,dupTexBytes=0,_frTrunc=false,_frTruncByScope={flight:false,observatory:false,surface:false},seenAttrArrays=_job?_job.seenAttrArrays:_sets.seenAttrArrays,dupGeoBytes=0;













 var _frDupSkipped=0,_frInvalidSkipped=0,_frCollectionTruncated=0;







 var shadowBytes=0,shadowMaps=0,seenShadowMaps=_job?_job.seenShadowMaps:_sets.seenShadowMaps,cpuBytes=0,seenCpuImages=_job?_job.seenCpuImages:_sets.seenCpuImages;





 var seenBacking193=_job?_job.seenBacking193:_sets.seenBacking193,shaderStrings193=_job?_job.shaderStrings193:_sets.shaderStrings193,uniformViews193=_job?_job.uniformViews193:_sets.uniformViews193,cpuExtra193=0,releasedGeo195Bytes=0;
 if(_job){texBytes=_job.texBytes;geoBytes=_job.geoBytes;nodes=_job.nodes;dupTexBytes=_job.dupTexBytes;_frTrunc=_job.trunc;_frTruncByScope=_job.truncByScope;dupGeoBytes=_job.dupGeoBytes;shadowBytes=_job.shadowBytes;shadowMaps=_job.shadowMaps;cpuBytes=_job.cpuBytes;cpuExtra193=_job.cpuExtra193||0;releasedGeo195Bytes=_job.releasedGeo195Bytes||0;_frDupSkipped=_job.dupSkipped||0;_frInvalidSkipped=_job.invalidSkipped||0;_frCollectionTruncated=_job.collectionTruncated||0;}
 var _UR=(typeof window!=='undefined'&&window.UniverseRuntime)||null;
 var _rtBytes=(_UR&&_UR.renderTargetBytes)||function(){return 0;};
 var _shadowBytes=(_UR&&_UR.shadowMapBytes)||function(){return 0;};
 var _cpuBytes=(_UR&&_UR.cpuImageBytes)||function(){return 0;};
 var _cpuExtra193=(_UR&&_UR.cpuRetainedExtraBytes)||function(){return 0;};



 var texBuckets=_job?_job.texBuckets:{le512:0,le1024:0,le2048:0,gt2048:0};var texFormats191=_job?_job.texFormats191:{};var dupGroups191=_job?_job.dupGroups191:{};var seenUploads191=_job?_job.seenUploads191:new Set();var seenSourceKeys191=_job?_job.seenSourceKeys191:new Map();var rgbaIdentity192=_job?_job.rgbaIdentity192:[];
 var _texKeys=['map','matcap','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','alphaMap','bumpMap','displacementMap','envMap','lightMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','iridescenceMap','iridescenceThicknessMap','sheenColorMap','sheenRoughnessMap','specularMap','specularColorMap','specularIntensityMap','transmissionMap','thicknessMap','gradientMap'];
 function censusTexture(v,slot192){
  if(!v||!v.isTexture||textures.has(v))return;
  textures.add(v);








  var _img=v.image||(v.source&&v.source.data),_bytes=0,_dim=0;
  var imgKey=(_img&&_img.src)||v.source||v.image;
  if(v.userData&&(v.userData.evicted197||v.userData.coldDisposed234)){_bytes=0;_dim=Math.max(_img?.width||0,_img?.height||0);}else if(v.userData&&v.userData.gpuBytes191){_bytes=v.userData.gpuBytes191;_dim=Math.max(_img?.width||0,_img?.height||0);}
  else if(Array.isArray(v.mipmaps)&&v.mipmaps.length){var _mipN=Math.min(v.mipmaps.length,64);_frCollectionTruncated+=v.mipmaps.length-_mipN;for(var mp=0;mp<_mipN;mp++){var d=v.mipmaps[mp]&&v.mipmaps[mp].data;if(d){_bytes+=d.byteLength||d.length||0;_dim=Math.max(_dim,v.mipmaps[mp].width||0);}}}
  else if(Array.isArray(v.images)&&v.images.length){var _imgN=Math.min(v.images.length,64);_frCollectionTruncated+=v.images.length-_imgN;for(var im=0;im<_imgN;im++){var ci=v.images[im];if(ci&&ci.width&&ci.height){_bytes+=ci.width*ci.height*4*(v.generateMipmaps===false?1:4/3);_dim=Math.max(_dim,ci.width,ci.height);}}}
  else if(_img&&_img.width&&_img.height){_bytes=_img.width*_img.height*4*(v.generateMipmaps===false?1:4/3);_dim=Math.max(_img.width,_img.height);}





  var _cache191=[v.wrapS,v.wrapT,v.magFilter,v.minFilter,v.anisotropy,v.format,v.type,v.generateMipmaps,v.premultiplyAlpha,v.flipY,v.unpackAlignment,v.colorSpace||''].join(':');
  var _srcId191=typeof imgKey==='string'?imgKey:(imgKey&&(imgKey.uuid||imgKey.id))||null;
  var _upload191=_srcId191?_srcId191+'|'+_cache191:null;
  var _shared191=!!(_upload191&&seenUploads191.has(_upload191));
  var _eff191=_shared191?0:_bytes;
  if(_upload191)seenUploads191.add(_upload191);
  texBytes+=_eff191;
  var _fmt191=(v.isCompressedTexture?'ktx2':'rgba')+':f'+v.format+':t'+v.type+':'+(v.colorSpace||'linear')+':'+_dim;
  var _fb=texFormats191[_fmt191]||(texFormats191[_fmt191]={count:0,bytes:0,dupBytes:0});_fb.count++;_fb.bytes+=_eff191;




  if(!v.isCompressedTexture&&_eff191>0&&rgbaIdentity192.length<512){var _url192=(v.userData&&(v.userData.url192||v.userData.restore191?.url))||(_img&&typeof _img.src==='string'?_img.src.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+\//i,''):'');rgbaIdentity192.push({name:String(v.name||'').slice(0,64),url:String(_url192||'').slice(0,96),slot:slot192||'',dim:(_img?.width||_dim)+'x'+(_img?.height||0),format:_fmt191,bytes:_eff191});}
  if(imgKey){if(seenImages.has(imgKey)){if(!_shared191){dupTexBytes+=_bytes;_fb.dupBytes+=_bytes;var _dk=String(_srcId191||'source');var _dg=dupGroups191[_dk]||(dupGroups191[_dk]={count:1,bytes:0,dim:_dim,format:_fmt191});_dg.count++;_dg.bytes+=_bytes;}}else seenImages.add(imgKey);}


  var cpuKey=(_img&&_img.src)||_img;
  if(cpuKey&&!seenCpuImages.has(cpuKey)){seenCpuImages.add(cpuKey);cpuBytes+=_cpuBytes(v);cpuExtra193+=_cpuExtra193(v);}

  if(Array.isArray(v.mipmaps))for(var _bm=0;_bm<Math.min(v.mipmaps.length,64);_bm++){var _bd=v.mipmaps[_bm]&&v.mipmaps[_bm].data;if(_bd&&ArrayBuffer.isView(_bd))seenBacking193.add(_bd);}
  if(_img&&_img.data&&ArrayBuffer.isView(_img.data))seenBacking193.add(_img.data);
  texBuckets[_dim<=512?'le512':_dim<=1024?'le1024':_dim<=2048?'le2048':'gt2048']+=_eff191;
 }


















 var flightRoots=_job?_job.flightRoots:[],observatoryRoots=_job?_job.observatoryRoots:[],surfaceRoots=_job?_job.surfaceRoots:[];
 if(!_job){
 try{var L=typeof lcSurf==='function'?lcSurf():null;if(L){if(L.lunxRoot)flightRoots.push(L.lunxRoot);if(L.importedPad)flightRoots.push(L.importedPad); for(const c of Object.values(L.model?.heavy?.cores?.()||{}))if(c?.root)flightRoots.push(c.root);for(const r of Object.values(L.heavyCones||{}))if(r)flightRoots.push(r);if(L.heavyStruts)flightRoots.push(L.heavyStruts);for(const r of Object.values(L.heavyFlames||{}))if(r)flightRoots.push(r);}}catch(e){}
 try{if(typeof worldRoot!=='undefined'&&worldRoot)for(const _wc of worldRoot.children){const _wk=_wc.userData?.worldKind;if(_wk==='destination'||_wk==='earth'||_wk==='rig')flightRoots.push(_wc);}}catch(e){}
 try{if(typeof destinationReturnModel!=='undefined'&&destinationReturnModel&&destinationReturnModel.group)flightRoots.push(destinationReturnModel.group);}catch(e){}
 try{if(typeof destinationDragonX!=='undefined'&&destinationDragonX&&destinationDragonX.group)flightRoots.push(destinationDragonX.group);}catch(e){}
 try{if(typeof destinationLanderModel!=='undefined'&&destinationLanderModel&&destinationLanderModel.group)flightRoots.push(destinationLanderModel.group);}catch(e){}
 try{if(typeof scene!=='undefined'&&scene)observatoryRoots.push(scene);}catch(e){}
 try{if(typeof worldRoot!=='undefined'&&worldRoot)for(const _wc of worldRoot.children)if(_wc.userData?.worldKind==='surface')surfaceRoots.push(_wc);}catch(e){}
 try{if(typeof surfCache!=='undefined'&&surfCache)for(var _sk in surfCache){if(!surfCache[_sk])continue;if(surfaceRoots.length>=1024){_frCollectionTruncated++;_frTrunc=true;_frTruncByScope.surface=true;continue;}surfaceRoots.push(surfCache[_sk]);}}catch(e){}
 }
 var roots=flightRoots.concat(observatoryRoots,surfaceRoots);
 try{window.__censusRoots197={flight:flightRoots,observatory:observatoryRoots,surface:surfaceRoots};}catch(e){}
 var phaseMarks=_job?_job.phaseMarks:[];








 var countAttr=function(a){if(!a||!a.array)return;var bytes=a.array.byteLength||0;if(seenAttrArrays.has(a.array)){dupGeoBytes+=bytes;return;}seenAttrArrays.add(a.array);geoBytes+=bytes;};










 var _chunkStart=performance.now(),_chunkNodes=0;







 var _jobAgeMs=_job?now-_job.startedAt:0;
 var _chunkBudgetMs=_frCensusForce194?5000:_jobAgeMs>60000?24:_jobAgeMs>30000?12:(typeof _censusAge!=='undefined'&&_censusAge>60000)?12:6;
 function censusPhase(phaseRoots,envScene,scope){
  if(!_job.envDone){try{if(envScene&&envScene.environment)censusTexture(envScene.environment,'environment');}catch(e){}_job.envDone=true;}





  var stack=_job.stack,phaseNodes=_job.phaseNodes||0;
  if(!stack){
   stack=_job.stack=_sets.stack;stack.length=0;_job.queued=_sets.queued;_job.queued.clear();
   for(var _ri=0;_ri<phaseRoots.length;_ri++){
    var _root=phaseRoots[_ri];
    if(!_root||typeof _root!=='object'){_frInvalidSkipped++;continue;}
    if(visited.has(_root)||_job.queued.has(_root)){_frDupSkipped++;continue;}
    _job.queued.add(_root);stack.push(_root);
   }
  }
  var queued=_job.queued;if(!queued){queued=_job.queued=_sets.queued;queued.clear();for(var _qi=0;_qi<stack.length;_qi++)queued.add(stack[_qi]);}
  while(stack.length){
  var o=stack.pop();
  if(!o||typeof o!=='object'){_frInvalidSkipped++;continue;}
  if(visited.has(o)){_frDupSkipped++;continue;}
  if(phaseNodes>=60000){_frTrunc=true;if(scope)_frTruncByScope[scope]=true;break;}




  if(_chunkNodes>0&&(_chunkNodes&127)===0&&performance.now()-_chunkStart>_chunkBudgetMs)  {stack.push(o);_job.phaseNodes=phaseNodes;return false;}
  visited.add(o);phaseNodes++;nodes++;_chunkNodes++;
  if(o.isLight&&o.shadow&&o.shadow.map&&!seenShadowMaps.has(o.shadow.map)){seenShadowMaps.add(o.shadow.map);shadowMaps++;shadowBytes+=_shadowBytes(o.shadow);}
  if(Array.isArray(o.children))for(var ci2=o.children.length-1;ci2>=0;ci2--){
   var _child=o.children[ci2];
   if(!_child||typeof _child!=='object'){_frInvalidSkipped++;continue;}
   if(visited.has(_child)||queued.has(_child)){_frDupSkipped++;continue;}
   queued.add(_child);stack.push(_child);
  }
  if(o.geometry&&!geometries.has(o.geometry)){
   geometries.add(o.geometry);
   if(o.geometry.userData?.cpuRelease195?.state==='released')releasedGeo195Bytes+=o.geometry.userData.cpuRelease195.bytes||0;
   var attrs=o.geometry.attributes||{},_attrN=0;
   for(var k in attrs){if(++_attrN>4096){_frCollectionTruncated++;break;}countAttr(attrs[k]);}
   countAttr(o.geometry.index);
   var morph=o.geometry.morphAttributes||{},_morphN=0;
   for(var mk in morph){var _morphList=Array.isArray(morph[mk])?morph[mk]:[];for(var mi2=0;mi2<_morphList.length;mi2++){if(++_morphN>4096){_frCollectionTruncated++;break;}countAttr(_morphList[mi2]);}if(_morphN>4096)break;}
  }
  if(o.isInstancedMesh){countAttr(o.instanceMatrix);countAttr(o.instanceColor);}
  var mats=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
  if(mats.length>4096){_frCollectionTruncated+=mats.length-4096;mats=mats.slice(0,4096);}
  for(var mi=0;mi<mats.length;mi++){
   var m=mats[mi];if(!m||materials.has(m))continue;materials.add(m);



   for(var _ki=0;_ki<_texKeys.length;_ki++)censusTexture(m[_texKeys[_ki]],_texKeys[_ki]);


   if(shaderStrings193.size<8192){if(typeof m.vertexShader==='string')shaderStrings193.add(m.vertexShader);if(typeof m.fragmentShader==='string')shaderStrings193.add(m.fragmentShader);try{if(typeof m.onBeforeCompile==='function')shaderStrings193.add(m.onBeforeCompile.toString());}catch(e){}try{var _ck193=typeof m.customProgramCacheKey==='function'?m.customProgramCacheKey():null;if(typeof _ck193==='string')shaderStrings193.add(_ck193);}catch(e){}}
   if(m.uniforms&&typeof m.uniforms==='object'){var _uN=0;for(var _uk in m.uniforms){if(++_uN>4096){_frCollectionTruncated++;break;}var _uv=m.uniforms[_uk]&&m.uniforms[_uk].value;if(ArrayBuffer.isView(_uv))uniformViews193.add(_uv);   if(Array.isArray(_uv)){var _uvN=Math.min(_uv.length,4096);_frCollectionTruncated+=_uv.length-_uvN;for(var _uvi=0;_uvi<_uvN;_uvi++){if(ArrayBuffer.isView(_uv[_uvi]))uniformViews193.add(_uv[_uvi]);censusTexture(_uv[_uvi],'uniform:'+_uk);}}else censusTexture(_uv,'uniform:'+_uk);}}
  }
  }
  if(_job.queued)_job.queued.clear();_job.stack=null;_job.queued=null;_job.phaseNodes=0;_job.envDone=false;
  phaseMarks.push({texBytes:texBytes,geoBytes:geoBytes,releasedGeo195Bytes:releasedGeo195Bytes,nodes:nodes});
  return true;
 }
 if(!_job){_frCensusClearSets();_job=_frCensusJob={startedAt:now,chunks:0,phaseIdx:0,stack:null,phaseNodes:0,envDone:false,textures:textures,geometries:geometries,materials:materials,visited:visited,seenImages:seenImages,seenAttrArrays:seenAttrArrays,seenShadowMaps:seenShadowMaps,seenCpuImages:seenCpuImages,texBuckets:texBuckets,texFormats191:texFormats191,dupGroups191:dupGroups191,seenUploads191:seenUploads191,seenSourceKeys191:seenSourceKeys191,rgbaIdentity192:rgbaIdentity192,seenBacking193:seenBacking193,shaderStrings193:shaderStrings193,uniformViews193:uniformViews193,cpuExtra193:0,releasedGeo195Bytes:0,flightRoots:flightRoots,observatoryRoots:observatoryRoots,surfaceRoots:surfaceRoots,phaseMarks:phaseMarks};}
 _job.chunks++;
 var _phases=[[flightRoots,(typeof worldScene!=='undefined')?worldScene:null,'flight'],[observatoryRoots,(typeof scene!=='undefined')?scene:null,'observatory'],[surfaceRoots,null,'surface']];
 while(_job.phaseIdx<_phases.length){
  var _ph=_phases[_job.phaseIdx];
  if(!censusPhase(_ph[0],_ph[1],_ph[2])){

   _job.texBytes=texBytes;_job.geoBytes=geoBytes;_job.nodes=nodes;_job.dupTexBytes=dupTexBytes;_job.trunc=_frTrunc;_job.truncByScope=_frTruncByScope;_job.dupGeoBytes=dupGeoBytes;_job.shadowBytes=shadowBytes;_job.shadowMaps=shadowMaps;_job.cpuBytes=cpuBytes;_job.cpuExtra193=cpuExtra193;_job.releasedGeo195Bytes=releasedGeo195Bytes;  _job.texFormats191=texFormats191;_job.dupGroups191=dupGroups191;_job.seenUploads191=seenUploads191;_job.seenSourceKeys191=seenSourceKeys191;_job.dupSkipped=_frDupSkipped;_job.invalidSkipped=_frInvalidSkipped;_job.collectionTruncated=_frCollectionTruncated;
   _job.lastChunkAt198=now;




   var _mibP=function(b){return Math.round((b||0)/104857.6)/10;};
   var _lbP=_mibP(texBytes+geoBytes+shadowBytes+cpuBytes);
   var _baseP=_frCensus.value||(_frCensusStale227&&_frCensusStale227.value)||{referencedTextures:textures.size,referencedGeometries:geometries.size,referencedMaterials:materials.size,textureMiBEstimate:_mibP(texBytes),geometryMiBEstimate:_mibP(geoBytes),cpuImageMiBEstimate:_mibP(cpuBytes),residencyTotalMiBEstimate:_lbP,residencyWiderTotalMiBEstimate:_mibP(texBytes+geoBytes+shadowBytes+cpuBytes+cpuExtra193),censusNodes:nodes,censusPartialLowerBound:true};
   return Object.assign({},_baseP,{censusPartial:true,censusDeferred:false,censusChunkNodes:nodes,censusJobNodes:nodes,censusChunkPhase:_ph[2],censusChunks:_job.chunks,censusJobAgeMs:Math.round(now-_job.startedAt),censusChunkBudgetMs:_chunkBudgetMs,censusPartialLowerBoundMiB:_lbP,censusStale227:!!(!_frCensus.value&&_frCensusStale227),censusAgeMs:_frCensus.value?Math.round(now-_frCensus.at):(_frCensusStale227?Math.round(now-_frCensusStale227.at):null)});
  }
  _job.phaseIdx++;
 }
 _frCensusJob=null;
 var _mib=function(b){return Math.round(b/104857.6)/10;};






 var drawingBufferBytes=0,renderTargetBytes=0;
 try{var _db=renderer.domElement;if(_db&&_db.width>0&&_db.height>0)drawingBufferBytes=_db.width*_db.height*8;}catch(e){}
 renderTargetBytes+=drawingBufferBytes;
 try{
  var _envHolders=[];
  var _L=typeof lcSurf==='function'?lcSurf():null;
  if(_L){if(_L.cinematicEnv)_envHolders.push(_L.cinematicEnv);if(_L.liveSiteEnv)_envHolders.push(_L.liveSiteEnv);}
  var _curRT=renderer.getRenderTarget?renderer.getRenderTarget():null;
  if(_curRT)_envHolders.push(_curRT);

  try{var _orb=window.UniverseCinematic?.orbitalEnvironmentTarget?.(renderer);if(_orb)_envHolders.push(_orb);}catch(e){}
  var _seenRT=_sets.seenRT;_seenRT.clear();
  _envHolders.forEach(function(rt){
   if(!rt||_seenRT.has(rt))return;_seenRT.add(rt);
   if(rt.texture&&textures.has(rt.texture))return;
   renderTargetBytes+=_rtBytes(rt);
  });
 }catch(e){}







 var transmissionBytes=0,msaaExtraBytes=0,drawingSamples=0;
 try{
  var _db2=renderer.domElement,_gate=(typeof lcSurf==='function'&&lcSurf())?lcSurf().transmissionGate:null;
  var _tEst=(typeof lcSurf==='function'&&lcSurf())?lcSurf().transmissionTargetEstimate:null;
  if(_UR&&_UR.transmissionTargetBytes){if(_db2&&_gate&&_gate.allowed)transmissionBytes=_UR.transmissionTargetBytes(_db2.width,_db2.height,_gate.scale);else if(_tEst)transmissionBytes=_UR.transmissionTargetBytes(_tEst.width,_tEst.height,_tEst.scale);}
  var _gl=renderer.getContext?renderer.getContext():null;
  if(_gl&&_db2&&_UR&&_UR.drawingBufferBytes){drawingSamples=_gl.getParameter(0x80A9)||0;msaaExtraBytes=Math.max(0,_UR.drawingBufferBytes(_db2.width,_db2.height,drawingSamples)-drawingBufferBytes);}
 }catch(e){}










 var _programs193=0;
 try{var _progs193=renderer.info&&renderer.info.programs;if(Array.isArray(_progs193)){_programs193=_progs193.length;for(var _pi193=0;_pi193<Math.min(_progs193.length,4096);_pi193++){var _pk193=_progs193[_pi193]&&_progs193[_pi193].cacheKey;if(typeof _pk193==='string'&&shaderStrings193.size<8192)shaderStrings193.add(_pk193);}}}catch(e){}
 var _backing193=_UR&&_UR.backingExtraBytes?_UR.backingExtraBytes(new Set([...seenAttrArrays,...seenBacking193])):0;
 var _shader193=_UR&&_UR.shaderSourceBytes?_UR.shaderSourceBytes(shaderStrings193):0;
 var _uniform193=0;uniformViews193.forEach(function(v){_uniform193+=v.byteLength||0;});
 var _widerExtra193=_backing193+_shader193+_uniform193+cpuExtra193+geoBytes;
 var _geoGpu195Bytes=geoBytes+releasedGeo195Bytes;
 var _censusSpanMs=Math.max(0,Math.round(now-_job.startedAt));
 _frCensusForce194=false;_frCensusStale227=null;
 _frCensus={at:_job.startedAt+_censusSpanMs/2,value:{censusSeq194:++_frCensusSeq194,censusAgeMs:0,residencyTotalMiBEstimate:_mib(texBytes+_geoGpu195Bytes+shadowBytes+renderTargetBytes+cpuBytes+transmissionBytes+msaaExtraBytes),residencyWiderTotalMiBEstimate:_mib(texBytes+_geoGpu195Bytes+shadowBytes+renderTargetBytes+cpuBytes+transmissionBytes+msaaExtraBytes+_widerExtra193),censusWider193:{backingExtraMiB:_mib(_backing193),shaderSourceMiB:_mib(_shader193),shaderStrings:shaderStrings193.size,programs:_programs193,cpuRetainedExtraMiB:_mib(cpuExtra193),uniformViewMiB:_mib(_uniform193),geometryCpuCopyMiB:_mib(geoBytes),geometryCpuReleased195MiB:_mib(releasedGeo195Bytes),rtBudget195:(typeof window!=='undefined'&&window.__rtBudget195)?{ratio:window.__rtBudget195.ratio,factor:window.__rtBudget195.appliedFactor,samples:window.__rtBudget195.samples,width:window.__rtBudget195.width,height:window.__rtBudget195.height,totalRtMiB:_mib(window.__rtBudget195.totalRtBytes)}:null,defer193:(function(){try{return window.UniverseDefer193?UniverseDefer193.report():null;}catch(e){return null;}})()},referencedTextures:textures.size,uniqueTextureImages:seenImages.size,duplicateTextureMiBEstimate:Math.round(dupTexBytes/104857.6)/10,duplicateGeometryMiBEstimate:Math.round(dupGeoBytes/104857.6)/10,referencedGeometries:geometries.size,referencedMaterials:materials.size,
  textureMiBEstimate:Math.round(texBytes/104857.6)/10,geometryMiBEstimate:Math.round(_geoGpu195Bytes/104857.6)/10,censusNodes:nodes,censusTruncated:_frTrunc,censusTruncatedByScope:_frTruncByScope,censusRoots:roots.length,censusDuplicateNodesSkipped:_frDupSkipped,censusInvalidNodesSkipped:_frInvalidSkipped,censusCollectionTruncated:_frCollectionTruncated,
  censusFlightTextureMiBEstimate:_mib(phaseMarks[0].texBytes),
  censusObservatoryTextureMiBEstimate:_mib(phaseMarks[1].texBytes-phaseMarks[0].texBytes),
  censusSurfaceTextureMiBEstimate:_mib(phaseMarks[2].texBytes-phaseMarks[1].texBytes),
  censusFlightGeometryMiBEstimate:_mib(phaseMarks[0].geoBytes+(phaseMarks[0].releasedGeo195Bytes||0)),
  censusObservatoryGeometryMiBEstimate:_mib((phaseMarks[1].geoBytes+(phaseMarks[1].releasedGeo195Bytes||0))-(phaseMarks[0].geoBytes+(phaseMarks[0].releasedGeo195Bytes||0))),
  censusSurfaceGeometryMiBEstimate:_mib((phaseMarks[2].geoBytes+(phaseMarks[2].releasedGeo195Bytes||0))-(phaseMarks[1].geoBytes+(phaseMarks[1].releasedGeo195Bytes||0))),
  censusNodesByScope:{flight:phaseMarks[0].nodes,observatory:phaseMarks[1].nodes-phaseMarks[0].nodes,surface:phaseMarks[2].nodes-phaseMarks[1].nodes},
  shadowMaps:shadowMaps,shadowMapMiBEstimate:_mib(shadowBytes),
  renderTargetMiBEstimate:_mib(renderTargetBytes),drawingBufferMiBEstimate:_mib(drawingBufferBytes),
  transmissionTargetMiBEstimate:_mib(transmissionBytes),msaaExtraMiBEstimate:_mib(msaaExtraBytes),drawingBufferSamples:drawingSamples,
  cpuImageMiBEstimate:_mib(cpuBytes),
  censusChunks:_job.chunks,censusSpanMs:_censusSpanMs,censusPartial:false,censusDeferred:false,



  censusQueuedEvictionBytes:(function(){try{var _L=typeof lcSurf==='function'?lcSurf():null,_rb=_L&&_L.model&&_L.model.renderBudget?_L.model.renderBudget():null;return Math.round((_rb?.gpuRelease?.disposeQueuedBytes||0)+(_rb?.geometryStreaming?.evictQueuedBytes||0));}catch(e){return 0;}})(),
  censusQueuedTextureUploadBytes:(function(){try{return window.__textureUploadQueue?window.__textureUploadQueue().queuedBytes:0;}catch(e){return 0;}})(),




  censusScope:'vehicle+pad+destination+capsule+observatory+surface+cached-surfaces+shadow-maps+render-targets+drawing-buffer+cpu-images+transmission-target+msaa-renderbuffers (shared counted once, flight first; cpu images are a decoded-retention upper bound; msaa/transmission are allocation estimates, tile GPUs may hold less; wider193 total adds V8 backing-store extra, shader-source strings at UTF-16 upper bound, uniform typed-array views, CPU retained copies cpuImageBytes cannot see, and the geometry CPU copy retained beside GPU buffers)',
  textureMiBBySize:{le512:Math.round(texBuckets.le512/104857.6)/10,le1024:Math.round(texBuckets.le1024/104857.6)/10,le2048:Math.round(texBuckets.le2048/104857.6)/10,gt2048:Math.round(texBuckets.gt2048/104857.6)/10},
  textureFormats191:Object.fromEntries(Object.entries(texFormats191).map(([k,v])=>[k,{count:v.count,miB:Math.round(v.bytes/104857.6)/10,dupMiB:Math.round(v.dupBytes/104857.6)/10}])),
  duplicateGroups191:Object.entries(dupGroups191).sort((a,b)=>b[1].bytes-a[1].bytes).slice(0,12).map(([k,v])=>({key:String(k).slice(0,80),count:v.count,dupMiB:Math.round(v.bytes/104857.6)/10,dim:v.dim,format:v.format})),
  rgbaIdentity192:rgbaIdentity192.slice().sort((a,b)=>b.bytes-a.bytes).slice(0,24).map(v=>({name:v.name,url:v.url,slot:v.slot,dim:v.dim,format:v.format,miB:Math.round(v.bytes/104857.6)/10})),
  cpuReleased191:(function(){try{return window.LunxAssets?.releasedReport191?.()||null;}catch(e){return null;}})(),procedural192:(function(){try{return window.LunxAssets?.proceduralReport192?.()||null;}catch(e){return null;}})()}};
 var _censusResult=Object.assign({},_frCensus.value,{censusAgeMs:Math.round(now-_frCensus.at),censusAtMs:_frCensus.at});  try{window.__census191=_censusResult;}catch(e){}
 _frCensusClearSets();
 try{if(typeof syncDisplayScale==='function')syncDisplayScale();}catch(e){}





 try{const _now196=Date.now();
  if(window.LunxAssets?.bindProcedural192&&_now196-(window.__procRebind196||0)>10000){
   window.__procRebind196=_now196;
   const _L196=typeof lcSurf==='function'?lcSurf():null;
   for(const _r196 of [_L196?.lunxRoot,_L196?.importedPad,
     typeof destinationDragonX!=='undefined'?destinationDragonX?.group:null,
     typeof destinationReturnModel!=='undefined'?destinationReturnModel?.group:null,
     typeof worldRoot!=='undefined'?worldRoot:null])
    if(_r196)window.LunxAssets.bindProcedural192(_r196);
  }}catch(e){}
 return _censusResult;
}
if(window.UniverseFlightRecorder){
 UniverseFlightRecorder.attachCanvas(renderer.domElement);
 UniverseFlightRecorder.setProvider(function(){
  var L=null;try{L=typeof lcSurf==='function'?lcSurf():null;}catch(e){}
  var gate=document.getElementById('launchAssetGate');
  var rb=L&&L.model&&L.model.renderBudget?L.model.renderBudget():null;
  var census=((typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive)||(typeof S.view.surfaceActive!=='undefined'&&S.view.surfaceActive))?flightRecorderCensus():null;
  var camMode=window.UniverseLaunchCam&&UniverseLaunchCam.mode?UniverseLaunchCam.mode():null;





  var dist=null,capsuleDist=null,capsuleCentre298=null;










  try{if(L&&L.s2){var _cq=new THREE.Quaternion();
   getWorldPosition98(L.s2,capsuleCentre298=new THREE.Vector3());
   getWorldQuaternion98(L.s2,_cq);
   var _ret298=typeof launchState!=='undefined'&&launchState&&launchState.returnSnap;
   if(!_ret298)capsuleCentre298.add(new THREE.Vector3(0,20.3,0).applyQuaternion(_cq));
   var _body298=L.model&&L.model.returnVisual&&L.model.returnVisual.body;
   if(!_ret298&&_body298&&L.model.returnVisual.capsuleCenter&&
      typeof launchState!=='undefined'&&launchState&&
      Number.isFinite(launchState.dragonSepT)&&
      Number.isFinite(launchState.t)&&launchState.t>=launchState.dragonSepT){
    var _cc298=L.model.returnVisual.capsuleCenter.clone();
    if(typeof localToWorld98==='function')localToWorld98(_body298,_cc298);
    else if(_body298.localToWorld)_body298.localToWorld(_cc298);
    if(_cc298.distanceTo(capsuleCentre298)<=60)capsuleCentre298=_cc298;}
  }}catch(e){capsuleCentre298=null;}
  var _frame=(typeof S!=='undefined'&&S.frame&&S.frame.route==='destination')?'destination':'surface';
  if(_frame==='surface'){try{if(L&&L.padPos&&worldCamera)dist=Math.round(worldCamera.position.distanceTo(L.padPos));}catch(e){}
  try{if(capsuleCentre298&&worldCamera)capsuleDist=Math.round(worldCamera.position.distanceTo(capsuleCentre298));}catch(e){}}
  var _destCam=_frame==='destination';












  if(_destCam){capsuleCentre298=null;
   try{if(typeof destinationReturnModel!=='undefined'&&destinationReturnModel&&destinationReturnModel.group.visible){var _gw=new THREE.Vector3();getWorldPosition98(destinationReturnModel.group,_gw);capsuleCentre298=_gw.sub(worldRoot.position);if(worldCamera)capsuleDist=Math.round(worldCamera.position.distanceTo(capsuleCentre298));}}catch(e){capsuleCentre298=null;}}
  var snapshotState={
   phase:(gate&&gate.dataset.state&&gate.dataset.state!=='ready')?'gate:'+gate.dataset.state:
     (typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive)?('launch:'+((typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer&&S.flight.physicalTransfer.fromLaunch)?physicalGuidanceLabel(S.flight.physicalTransfer):((typeof launchTelemetry!=='undefined'&&launchTelemetry&&launchTelemetry.phase)||'pad'))):
     S.view.surfaceActive?('surface:'+(S.view.currentSurf&&S.view.currentSurf.id)):('mode:'+S.view.mode),
   mode:S.view.mode,surface:S.view.currentSurf&&S.view.currentSurf.id||null,
   launchActive:typeof S.flight.launchActive!=='undefined'?!!S.flight.launchActive:false,paused:!!S.clock.paused,warp:S.clock.speed,warpEffective228:(typeof launchClockEffective!=='undefined'&&launchClockEffective)?launchClockEffective.rate:null,
   camera:{mode:camMode,target:camMode,distanceM:dist,padDistanceM:dist,capsuleDistanceM:capsuleDist,chosenDistM:dist,framingDistM:(typeof craftView!=='undefined'&&craftView?._canopyFrame275)?craftView._canopyFrame275.distM:null,canopyFrame302:(typeof craftView!=='undefined'&&craftView?._canopyFrame275)||null,  viewDistM:(window.UniverseLaunchCam&&UniverseLaunchCam.debug)?UniverseLaunchCam.debug().dist:null,sep281:(window.UniverseLaunchCam&&UniverseLaunchCam.sepDebug229)?UniverseLaunchCam.sepDebug229():null,capsuleNDC281:(()=>{try{if(!capsuleCentre298||!worldCamera)return null;updateMatrixWorld98(worldCamera,true);const v=capsuleCentre298.clone();v.project(worldCamera);       return[+v.x.toFixed(3),+v.y.toFixed(3),+v.z.toFixed(3)];}catch(e){return null}})(),stageGapM281:(()=>{try{if(!L?.s1||!L?.s2)return null;const a=new THREE.Vector3(),b=new THREE.Vector3();getWorldPosition98(L.s1,a);getWorldPosition98(L.s2,b);return Math.round(a.distanceTo(b));}catch(e){return null}})(),  fov:worldCamera?Math.round(worldCamera.fov):null,yaw:typeof surfYaw!=='undefined'?+surfYaw.toFixed(3):null,pitch:typeof surfPitch!=='undefined'?+surfPitch.toFixed(3):null,padNDC:(()=>{try{updateMatrixWorld98(worldCamera,true);const v=L.padPos.clone();v.y+=30;v.project(worldCamera);return[+v.x.toFixed(2),+v.y.toFixed(2)]}catch(e){return null}})(),vis179:[L?.lunxRoot?.visible,L?.continuous?.clouds?.visible],pad180:{userLook:typeof lcPadUserLook!=='undefined'?!!lcPadUserLook:null,launchT:typeof launchState!=='undefined'&&launchState?launchState.t:null,passErrors:window.__passErrors||0,passErrorLast:window.__passErrorLast||null,frameErrors:window.__frameErrors||0,fogNear:worldScene.fog?Math.round(worldScene.fog.near):null,fogFar:worldScene.fog?Math.round(worldScene.fog.far):null,passes:typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats?lastSurfaceRenderStats.passes.map(p=>[p.name,p.calls,p.triangles]):null,sceneLod:(()=>{try{const r=rb?.sceneLod;return r?{managed:r.managed,hidden:r.hidden,pendingShow:r.pendingShow}:null}catch(e){return null}})(),gVisible:surfCache.earth?.visible??null,padVisible:L?.importedPad?.visible??null,groundVisible:surfCache.earth?.userData?.groundMesh?.visible??null},pad181:(()=>{try{const cen=r=>{let m=0,v=0,e=0,g=0;const st=r?[[r,1]]:[];let n=0;while(st.length&&n<25000){const[o,p]=st.pop();n++;const ev=p&&o.visible!==false;if(o.isMesh){m++;if(ev)v++;if(!(o.geometry?.attributes?.position?.count>0))e++;if(o.userData?.rigidBatched)g++}for(const c of o.children||[])st.push([c,ev])}return{m,v,e,g}};return{cam:worldCamera.position.toArray(),atmo:L?.continuous?.atmosphere?.mesh?.layers?.mask??null,lunx:cen(L?.lunxRoot),pad:cen(L?.importedPad)}}catch(e){return{error:String(e.message||e)}}})(),pad182:(()=>{try{const fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(worldCamera.projectionMatrix,worldCamera.matrixWorldInverse));let f=0,i=0;const st=L?.lunxRoot?[[L.lunxRoot,1]]:[];while(st.length){const[o,p]=st.pop(),ev=p&&o.visible!==false;if(o.isMesh&&ev){if(o.frustumCulled)f++;if(o.geometry?.attributes?.position?.count>0)try{if(fr.intersectsObject(o))i++}catch(_){}}for(const c of o.children||[])st.push([c,ev])}return{f,i}}catch(e){return null}})(),pad183:window.__pad183||null,pad184:window.__pad184||null,
     position:_destCam?worldCamera.position.toArray().map(function(v){return Math.round(v*1000)/1000}):(worldCamera?worldCamera.position.toArray().map(function(v){return Math.round(v)}):null),positionM:_destCam?worldCamera.position.clone().add(worldRoot.position).toArray().map(function(v){return Math.round(v*10)/10}):(worldCamera?worldCamera.position.toArray().map(function(v){return Math.round(v)}):null),worldCamera:_destCam,frame:_frame,units:'m',rootScale:worldRoot.scale.x,frameAudit:{activeFrame:_frame,ok:worldRoot.scale.x===1&&worldRoot.visible,rangeKm:(S.view.destinationView?S.view.destinationView.rangeKm:null),rootScale:worldRoot.scale.x,starScale:(typeof destinationStars!=='undefined'&&destinationStars)?destinationStars.scale.x:null}},
   residency:Object.assign({
     textures:renderer.info&&renderer.info.memory?renderer.info.memory.textures:null,
     geometries:renderer.info&&renderer.info.memory?renderer.info.memory.geometries:null,
     drawCalls:typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats?lastSurfaceRenderStats.calls:null,
     triangles:typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats?lastSurfaceRenderStats.triangles:null,
     jsHeapMiB:performance.memory?Math.round(performance.memory.usedJSHeapSize/104857.6)/10:null,
     glRenderer:(()=>{try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}catch(e){return null}})()
   },census||{}),
   queue:window.UniverseRuntime?UniverseRuntime.report().texturePromotions:null,
   lod:rb&&rb.sceneLod?{transitions:rb.sceneLod.visibilityTransitions,hidden:rb.sceneLod.hidden,pendingShow:rb.sceneLod.pendingShow||0,
     cabinPending:rb.sceneLod.cabinPending||0,cabinRevealedTotal:rb.sceneLod.cabinRevealedTotal||0,viewCycle:rb.sceneLod.viewCycle||null,
     managed:rb.sceneLod.managed,engineBayPx:rb.sceneLod.engineBayPx}:null,
   viewSwitch:window.__lcViewSwitch||null,




   flight290:(function(){try{var st=typeof launchState!=='undefined'?launchState:null,sn=st&&st.snap,b=sn&&sn.booster,f=typeof S.flight.physicalTransfer!=='undefined'?S.flight.physicalTransfer:null,lc=window.UniverseLaunchCam,r2=function(v){return Number.isFinite(v)?Math.round(v*100)/100:null},pl=function(o){return o?{vis:!!o.visible,scale:o.scale?r2(Math.max(Math.abs(o.scale.x||0),Math.abs(o.scale.y||0),Math.abs(o.scale.z||0))):null}:null},p1=pl(L&&L.flame),p2=pl(L&&L.flame2),rel=null;try{if(sn&&b&&Array.isArray(sn.velocity)&&Array.isArray(b.velocity))rel=r2(Math.hypot(sn.velocity[0]-b.velocity[0],sn.velocity[1]-b.velocity[1],sn.velocity[2]-b.velocity[2]));}catch(e){}return{viewChosen:camMode,eyeStop:window.__destinationEyeStop||(f&&f.eyeStop)||null,cabin:!!((lc&&lc.CABIN_VIEWS&&lc.CABIN_VIEWS.includes(camMode))||(f&&f.cabinView)||(S.flight.simOrbit&&S.flight.simOrbit.cabinView)),cabinMode:(f&&f.cabinMode)||(S.flight.simOrbit&&S.flight.simOrbit.cabinMode)||null,cutaway:!!window.__cutawayActive||camMode==='cutaway',sep:st?!!st.sep:null,s1Thr:sn?r2(st.sep?(b&&b.throttle)||0:sn.throttle||0):null,s2Thr:sn?r2(st.sep?sn.throttle||0:0):null,boosterPhase:b?b.phase||null:null,boosterThr:b?r2(b.throttle||0):null,activeJets:window.__UniverseActiveJets!=null?window.__UniverseActiveJets:null,plume1Vis:p1?p1.vis:null,plume1Scale:p1?p1.scale:null,plume2Vis:p2?p2.vis:null,plume2Scale:p2?p2.scale:null,relVelMps:st&&st.sep?rel:null,warpApplied:(typeof launchClockEffective!=='undefined'&&launchClockEffective)?launchClockEffective.rate:S.clock.speed};}catch(e){return null;}})(),
   capsuleVisual:{modelReady:(typeof destinationReturnModel!=='undefined'&&!!destinationReturnModel)||!!L?.model?.upperRoot?.(),destinationModelReady:typeof destinationReturnModel!=='undefined'&&!!destinationReturnModel,flownCapsuleReady:!!L?.model?.upperRoot?.(),compileReady:true,compileState:'flown-in-place',loading:typeof destinationReturnLoad!=='undefined'&&!!destinationReturnLoad,chase:typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer?!!S.flight.physicalTransfer.chase:null,groupVisible:typeof destinationReturnModel!=='undefined'&&destinationReturnModel?!!destinationReturnModel.group.visible:null,componentRegistry:L?.model?.componentRegistryReport?.()||null},
   guidance:(function(){try{var f=typeof S.flight.physicalTransfer!=='undefined'?S.flight.physicalTransfer:null;if(!f||!f.state||!f.state.propulsion)return null;var p=f.state.propulsion,dp=p._departureProgress||{},ms=f.marsStage;return{phase:p.guidancePhase||null,marsStage:ms?{active:ms.active,stageFuelKg:ms.stage.fuelKg,usedDvMps:ms.usedDvMps||0,totalDvMps:ms.total,thrustN:ms.stage.actualThrustN||0,massFlowKgS:ms.stage.massFlowKgS||0,burning:!!ms.stage.burning,visual:marsStageVisual?{visible:!!marsStageVisual.visible,plumeVisible:!!marsStageVisual.children[0]?.visible,nearPass:_destForeground.has(marsStageVisual)}:null}:null,elapsedS:Math.round(f.state.elapsed),apoAltKm:(p._flight291&&p._flight291.earthApoAltKm!=null)?Math.round(p._flight291.earthApoAltKm):(dp.apoAltKm!=null?Math.round(dp.apoAltKm):null),planeDeg:(p._flight291&&p._flight291.planeDeg!=null)?Math.round(p._flight291.planeDeg*10)/10:(dp.planeDeg!=null?Math.round(dp.planeDeg*10)/10:null),  usedDvMps:Math.round(p.usedDeltaVMps||0),teiDvMps:p._teiDv!=null?Math.round(p._teiDv):null,availDvMps:(p._flight291&&p._flight291.availDvMps!=null)?Math.round(p._flight291.availDvMps):(p._retDiag&&p._retDiag.availDv!=null?Math.round(p._retDiag.availDv):Math.round((p.ispS||300)*9.80665*Math.log(((p.dryKg||0)+(p.fuelKg||0))/Math.max(1,p.dryKg||1)))),  captureDvMps:(p._flight291&&p._flight291.captureDvMps!=null)?Math.round(p._flight291.captureDvMps):null,detail291:p._flight291||null,  captureIncDeg:p._retIncDeg!=null?Math.round(p._retIncDeg*10)/10:(p._captureTeiPrice?Math.round(p._captureTeiPrice.incDeg*10)/10:null),bestPerigeeKm:p._retDiag&&p._retDiag.bestPerigeeKm!=null?Math.round(p._retDiag.bestPerigeeKm):null,captureTeiFeasible:p._captureTeiPrice?p._captureTeiPrice.feasible:null,captureTeiMarginMps:p._captureTeiPrice?Math.round(p._captureTeiPrice.marginMps):null,fuelKg:Math.round(p.fuelKg||0),lastBurnAgoS:(p._flight291&&p._flight291.lastBurnAgoS!=null)?Math.round(p._flight291.lastBurnAgoS):(p._depLastBurnAt!=null?Math.round(f.state.elapsed-p._depLastBurnAt):null),appliedWarp:f.appliedWarp!=null?Math.round(f.appliedWarp):null,sliced:f.guidanceSliced||0,route:f._route||null,globe:((typeof lcSurf==='function'?lcSurf():null)?.continuous?.group)?'simulation-one-earth-group':((typeof destinationMeshes!=='undefined'&&destinationMeshes.get('earth'))?'destination-copy':null),earthIdentity:(()=>{const c=(typeof lcSurf==='function'?lcSurf():null)?.continuous;return c?.group?{oneGroup:true,lodNear:!!c.lodNear,altKm:c.altKm??null,tilesHeld:!!c.tilesHeld,surfaceVisible:!!c.surface?.visible,globeFarVisible:!!c.globeFar?.visible,cloudsVisible:!!c.clouds?.visible,atmosphereVisible:!!c.atmosphere?.mesh?.visible,atlasHigh:!!c.atlas?.high}:null;})(),  adoptedBodies:(typeof window!=='undefined'&&window.UniverseSimulationWorld?.getBodyWrapper)?{moon:window.UniverseSimulationWorld.getBodyWrapper('moon').identity(),mars:window.UniverseSimulationWorld.getBodyWrapper('mars').identity(),jupiter:window.UniverseSimulationWorld.getBodyWrapper('jupiter').identity()}:null,  moonDistKm:(function(){try{var m=physicalBodyInto('moon',f.epoch+f.state.elapsed*1000,_pbScratch);  return Math.round(Math.hypot(m[0]-f.state.p[0],m[1]-f.state.p[1],m[2]-f.state.p[2])/1000);}catch(e){return null;}})(),moonAngularDeg:(function(){try{var m=physicalBodyInto('moon',f.epoch+f.state.elapsed*1000,_pbScratch),d=Math.hypot(m[0]-f.state.p[0],m[1]-f.state.p[1],m[2]-f.state.p[2])/1000;return Math.round(2*Math.atan(1737.4/d)*180/Math.PI*100)/100;}catch(e){return null;}})()};}catch(e){return null;}})(),
   mission:(function(){try{var st=typeof launchState!=='undefined'?launchState:null,sn=st&&st.snap;if(!sn)return null;var _f=typeof S.flight.physicalTransfer!=='undefined'?S.flight.physicalTransfer:null,_live=_f&&_f.fromLaunch&&_f.state?{t:Math.round(_f.state.elapsed),phase:(_f.state.propulsion&&_f.state.propulsion.guidancePhase)||sn.phase,altKm:(function(){try{if(_f.state.air&&_f.state.air.id===_f.to&&Number.isFinite(_f.state.air.h))return Math.round(_f.state.air.h/1000);  var c=physicalBodyInto(_f.to,_f.epoch+_f.state.elapsed*1000,[0,0,0]);return c?Math.round((Math.hypot(_f.state.p[0]-c[0],_f.state.p[1]-c[1],_f.state.p[2]-c[2])-(UniverseRealism.BODIES[_f.to].radiusKm*1000))/1000):Math.round(sn.altitude/1000);}catch(e){return Math.round(sn.altitude/1000);}})(),periKm:(function(){try{var c=physicalBodyInto(_f.to,_f.epoch+_f.state.elapsed*1000,[0,0,0]),bv=bodyVelocity(_f.to,_f.epoch+_f.state.elapsed*1000),el=window.UniverseSim.orbitalElements([_f.state.p[0]-c[0],_f.state.p[1]-c[1],_f.state.p[2]-c[2]],[_f.state.v[0]-bv[0],_f.state.v[1]-bv[1],_f.state.v[2]-bv[2]],UniversePhysics.bodies[_f.to][1],UniverseRealism.BODIES[_f.to].radiusKm*1000);return Math.round(el.periapsisAltitude/1000);}catch(e){return null;}})(),apoKm:(function(){try{var c=physicalBodyInto(_f.to,_f.epoch+_f.state.elapsed*1000,[0,0,0]),bv=bodyVelocity(_f.to,_f.epoch+_f.state.elapsed*1000),el=window.UniverseSim.orbitalElements([_f.state.p[0]-c[0],_f.state.p[1]-c[1],_f.state.p[2]-c[2]],[_f.state.v[0]-bv[0],_f.state.v[1]-bv[1],_f.state.v[2]-bv[2]],UniversePhysics.bodies[_f.to][1],UniverseRealism.BODIES[_f.to].radiusKm*1000);return Math.round(el.apoapsisAltitude/1000);}catch(e){return null;}})()}:null;  var _rs284=(!_live&&st.returnSnap)?st.returnSnap:null;  return{t:_live?_live.t:_rs284?Math.round((st._returnEpoch284||0)+_rs284.t):Math.round(sn.t),phase:_live?_live.phase:_rs284?_rs284.phase:sn.phase,altKm:_live?_live.altKm:_rs284?Math.round(_rs284.altitude/1000):Math.round(sn.altitude/1000),altM284:_rs284?Math.round(_rs284.altitude):null,returnT284:_rs284?Math.round(_rs284.t):null,launchSnapT:Math.round(sn.t),periKm:_live&&_live.periKm!=null?_live.periKm:(sn.orbit?Math.round(sn.orbit.periapsisAltitude/1000):null),apoKm:_live&&_live.apoKm!=null?_live.apoKm:(sn.orbit?Math.round(sn.orbit.apoapsisAltitude/1000):null)  ,seco:sn.seco?sn.seco.success:null,speedMps:Number.isFinite(sn.speed)?Math.round(sn.speed):null,sep281:!!st.sep,sideSep281:!!st.sideSep,events281:Array.isArray(sn.events)?sn.events.slice(-6).map(e=>({type:e.type,t:Number.isFinite(e.t)?Math.round(e.t):null})):null,escape282:(sn.aborted||sn.escape)?{aborted:!!sn.aborted,phase:sn.phase,mode:sn.escape?.mode||null,power:sn.escape?.power??null,fuelKg:sn.escape?Math.round(sn.escape.fuelKg||0):null,elapsedS:sn.escape?Math.round((sn.escape.elapsed||0)*10)/10:null,thrustN:sn.escape?Math.round(sn.escape.thrustN||0):null}:null,  plan:st._plan||null,  ret:(function(){try{var f=typeof S.flight.physicalTransfer!=='undefined'?S.flight.physicalTransfer:null,rv=f&&f.state&&f.state.returnVehicle;if(!rv){var _r284=st.returnSnap;return _r284?{gp:null,rvPhase:_r284.phase,failure:_r284.failure,altM:Math.round(_r284.altitude),speedMps:Math.round(_r284.speedRel),qPa:Math.round(_r284.q||0),drogueFraction:+(_r284.drogueFraction||0).toFixed(2),mainFraction:+(_r284.mainFraction||0).toFixed(2),canopyCollapse:_r284.canopyCollapse||0,floating:!!_r284.floating,contactAgeS:Math.round(_r284.contactAgeS||0),surfaceContact:!!_r284.surfaceContact,waterContact:!!_r284.waterContact,contactSpeedMps:_r284.contactSpeedMps??null,surfaceClass284:_r284.contact?.surfaceClass?.kind||null,downrangeM:Math.round(_r284.downrangeM||0),collapse304:(function(){try{var r=window.__recovery304;return r?{count:r.count,collapse:Math.round((r.collapse||0)*1000)/1000,slack:Math.round((r.slack||0)*1000)/1000,slackM:Math.round((r.slackM||0)*10)/10,contactAgeS:Math.round(r.contactAgeS||0),water:!!r.water,floating:!!r.floating,draftM:r.draftM==null?null:Math.round(r.draftM*100)/100,freeboardM:r.freeboardM==null?null:Math.round(r.freeboardM*100)/100,heaveM:Math.round((r.heaveM||0)*1000)/1000,tiltX:Math.round((r.tiltX||0)*1000)/1000,tiltZ:Math.round((r.tiltZ||0)*1000)/1000,clothCentreM:Math.round((r.centreWidthM||0)*10)/10,clothExtentM:Math.round((r.clothExtentRadiusM||0)*10)/10,hemM:Math.round((r.hemM||0)*100)/100,topM:Math.round((r.topM||0)*100)/100,spray:r.spray||0,sprayPeakM:Math.round((r.sprayPeakM||0)*100)/100,spread:Math.round((r.spread304||1)*1000)/1000}:null;}catch(e){return null;}})(),light303:(function(){try{var m=window.__splashLight303;return m?{sunAltDeg:m.sunAltDeg==null?null:Math.round(m.sunAltDeg*10)/10,moonAltDeg:m.moonAltDeg==null?null:Math.round(m.moonAltDeg*10)/10,moonPhaseIllum:Math.round(m.moonIllum*1000)/1000,moonlightLevel:Math.round(m.moonlightLevel*1000)/1000,daylight01:m.daylight01==null?null:Math.round(m.daylight01*1000)/1000,qa303:!!m.qa303}:null;}catch(e){return null;}})()}:null;  }  return{gp:f.state.propulsion?f.state.propulsion.guidancePhase:null,rvPhase:rv.phase,failure:rv.failure,shieldPct:Math.round(rv.shieldRemaining*100),peakG:Math.round(rv.peakG*10)/10,heatMJ:Math.round(rv.heatLoadJm2/1e6),trunk:!!rv.trunkJettisoned,trunkJettisoned:!!rv.trunkJettisoned,altM:rv.surfaceContact?0:(f.state.air&&Number.isFinite(f.state.air.h)?Math.round(f.state.air.h):null),auto:rv.autoChutes!==false,drogueReq:!!rv.drogueRequested,mainReq:!!rv.mainRequested,chuteFailure:rv.chuteFailure||null,canopyCollapse:rv.canopyCollapse||0,floating:!!rv.floating,contactAgeS:Math.round(rv.contactAgeS||0),surfaceContact:!!rv.surfaceContact,waterContact:!!rv.waterContact,contactSpeedMps:rv.contactSpeedMps??null,canopyCollapse281:rv.canopyCollapse??null,lineSlack281:rv.lineSlack??null,sunDotUp281:rv.sunDotUp??null,daylight01281:rv.daylight01??null,contact281:f.contact?{lat:f.contact.lat??null,lon:f.contact.lon??null,heightM:f.contact.height??null,terrainM:f.contact.terrainM??null,surfaceClass:f.contact.surfaceClass?f.contact.surfaceClass.kind||null:null,datum:f.contact.datum||null}:null,splash302:{surfaceClass:rv.surfaceClass?.kind||null,waterUnverified:!!rv.waterUnverified,contactElapsedS:rv.contactElapsedS??null,impactHorizontalMps:rv.impactHorizontalMps??null,draftM:rv.flotation302?.equilibriumDraftM??null,mainDestroyed:!!rv.mainDestroyed,drogueDestroyed:!!rv.drogueDestroyed,chuteStatus:rv.chuteStatus||null,chuteEvent:rv.chuteEvent302||null,entryGammaDeg:rv.entryGammaDeg302??null,entryBankDeg:rv.entryBankDeg??null,peakBankDeg:rv.peakBankDeg302??null,peakLoadAltM:rv.peakLoadAltM302??null},collapse304:(function(){try{var r=window.__recovery304;return r?{count:r.count,collapse:Math.round((r.collapse||0)*1000)/1000,slack:Math.round((r.slack||0)*1000)/1000,slackM:Math.round((r.slackM||0)*10)/10,contactAgeS:Math.round(r.contactAgeS||0),water:!!r.water,floating:!!r.floating,draftM:r.draftM==null?null:Math.round(r.draftM*100)/100,freeboardM:r.freeboardM==null?null:Math.round(r.freeboardM*100)/100,heaveM:Math.round((r.heaveM||0)*1000)/1000,tiltX:Math.round((r.tiltX||0)*1000)/1000,tiltZ:Math.round((r.tiltZ||0)*1000)/1000,clothCentreM:Math.round((r.centreWidthM||0)*10)/10,clothExtentM:Math.round((r.clothExtentRadiusM||0)*10)/10,hemM:Math.round((r.hemM||0)*100)/100,topM:Math.round((r.topM||0)*100)/100,spray:r.spray||0,sprayPeakM:Math.round((r.sprayPeakM||0)*100)/100,spread:Math.round((r.spread304||1)*1000)/1000}:null;}catch(e){return null;}})(),light303:(function(){try{var m=window.__splashLight303;return m?{sunAltDeg:m.sunAltDeg==null?null:Math.round(m.sunAltDeg*10)/10,moonAltDeg:m.moonAltDeg==null?null:Math.round(m.moonAltDeg*10)/10,moonPhaseIllum:Math.round(m.moonIllum*1000)/1000,moonlightLevel:Math.round(m.moonlightLevel*1000)/1000,daylight01:m.daylight01==null?null:Math.round(m.daylight01*1000)/1000,qa303:!!m.qa303}:null;}catch(e){return null;}})(),stop:f.stop||null}      ;}catch(e){return null;}})()}  ;}catch(e){return null;}})(),
   restore:rb?rb.geometryStreaming:null,
   gate:rb?rb.streamGate||null:null,
   gpuRelease:rb?rb.gpuRelease:null,
   quality:window.UniverseRuntime?UniverseRuntime.quality().name:null,
   warmup:L&&L.effectWarmup?L.effectWarmup.report():null,


   ...spineRecorderFields(),
   renderGraph:Object.assign({},renderGuardStats98),
   renderGraph100:window.UniverseRenderGuard100?.stats?Object.assign({},window.UniverseRenderGuard100.stats):null,
   programs:renderer.info&&renderer.info.programs?renderer.info.programs.length:null,
   programsBySource:(function(){try{programSample('snapshot-unattributed');return programLedger?programLedger.report():null;}catch(e){return null;}})(),
   destinationPrecompile:(typeof window!=='undefined'&&window.__destinationPrecompile)||null,








   drawAudit:{passes:(typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats)?lastSurfaceRenderStats.passes:null,
    batchStats:L&&L.model?L.model.batchStats||null:null,
    padBatchStats:L?L.padBatchStats||null:null,
    vehicleBatch:L&&L.vehicleBatch?L.vehicleBatch.report():null,
    vehicleLOD:L&&L.vehicleLOD?L.vehicleLOD.report():null,



    passAudit:{transmissionAllowed:L&&L.transmissionGate?L.transmissionGate.allowed:null,
     transmissionMaterials:L&&L.transmissionGate?L.transmissionGate.materials:null,
     shadowMapEnabled:!!renderer.shadowMap?.enabled,
     shadowType:renderer.shadowMap?renderer.shadowMap.type:null,
     submitMs:(typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats)?Math.round(lastSurfaceRenderStats.submitMs*10)/10:null}},
   governor:window.UniverseRuntime?(()=>{var q=UniverseRuntime.quality();return {step:q.step,preset:q.preset,launchCap:q.launchCap,fireSteps:q.fireSteps,nozzleSteps:q.nozzleSteps,smokeSteps:q.smokeSteps,gridCap:q.gridCap};})():null,
   fluid:L&&L.fx?{pad:!!L.fx.pad,prewarmed:!!L.fxPrewarmed,allocations:L.fx.allocations,releases:L.fx.releases}:null,
   earthTiles:L&&L.continuous&&L.continuous.tiles?{...L.continuous.tiles.stats,atlas:L.continuous.atlas?(L.continuous.atlas.high?'hi':'2K'):null}:null,earthGroup:L?.continuous?.group?{lodNear:!!L.continuous.lodNear,altKm:L.continuous.altKm??null,tilesHeld:!!L.continuous.tilesHeld,resident:L?.continuous?.tiles?.stats?.resident??null,surfaceVisible:!!L.continuous.surface?.visible,globeFarVisible:!!L.continuous.globeFar?.visible}:null,
   evictionPending:(window.__evictionPending?window.__evictionPending():0),
   heavyWindow:(typeof heavyWindow!=='undefined'&&heavyWindow&&heavyWindow.report)?heavyWindow.report():null,
   resolution:{width:renderer.domElement.width,height:renderer.domElement.height,pixelRatio:renderer.getPixelRatio()},
   fps:typeof perfState!=='undefined'?Math.round(perfState.fps*10)/10:null
  };




  snapshotState.anticipation=anticipateSample(Object.assign({},snapshotState,{
   mobile:!!window.UniverseRuntime?.constrained  ,hidden:!!document.hidden,
   airborne:!!((typeof launchState!=='undefined'&&launchState&&launchState.t>=0)||(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer&&S.flight.physicalTransfer.fromLaunch)),
   capsuleReady:snapshotState.capsuleVisual.modelReady,capsuleLoading:snapshotState.capsuleVisual.loading,
   handedOff:!!(typeof launchState!=='undefined'&&launchState&&launchState.handedOff),separated:!!(typeof launchState!=='undefined'&&launchState&&(launchState.sep||launchState.handedOff)),launchT:(typeof launchState!=='undefined'&&launchState)?launchState.t:null,medianMs:(typeof perfState!=='undefined'&&perfState.medianMs!=null)?perfState.medianMs:null,censusAgeMs:snapshotState.residency&&snapshotState.residency.censusAgeMs!=null?snapshotState.residency.censusAgeMs:null,
   sinceResumeMs:anticipateResumeAt==null?null:Math.round(performance.now()-anticipateResumeAt)
  }));
  return snapshotState;
 });
}



















var UniverseEntry={chosen:null,choose:function(kind){}};
(function(){











 var _lock=window.__UNIVERSE_ENTRY_LOCK;
 if(_lock!=='simulation'&&_lock!=='observation'){
  var _lockMsg='Universe entry lock missing or unknown ('+String(_lock)+') — refusing to boot a world. Open Universe from its entry page.';
  console.error(_lockMsg);try{window.UniverseEntryWatch?.fail(_lockMsg);}catch(e){}
  return;
 }
 var params=new URLSearchParams(location.search);







 var _qaEntry=(_lock==='simulation'
   ?['launchqa','surfaceqa','destinationqa','altitudeqa']
   :['surfaceqa','farqa']).some(function(k){return params.has(k)});
 function choose(kind,qa){
  if(kind!==_lock)return;
  if(UniverseEntry.chosen||!['observation','simulation'].includes(kind))return;
  UniverseEntry.chosen=kind;


  try{window.UniverseFlightRecorder?.startSession(kind);}catch(e){}
  document.body.classList.add('entry-'+kind);
  if(typeof syncClockProfile==='function')syncClockProfile();

void 0;






  if(qa){



   window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.('qa');return;}

  if(kind==='simulation'){ window.__entryLoadsPending=true;try{controls.enabled=false;selected=null;following=null;camAnim=null;}catch(e){}  }
  else{window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.(kind);}


  if(kind==='simulation'){

   var _padClockNote='';try{for(var _h=0;_h<48;_h+=0.25){var _d=surfBodyDir('earth','sun',S.clock.simMs+_h*3600000),_aa=_d&&surfAltAz('earth',S.clock.simMs+_h*3600000,_d);if(_aa&&_aa.altDeg>20){if(_h>0){S.clock.simMs+=_h*3600000;window.__padClockAdvanceH=_h;_padClockNote=' Clock advanced +'+_h+' h to pad daylight — simulation date '+(typeof fmtClock==='function'?fmtClock():new Date(S.clock.simMs).toISOString())+'.';try{window.UniverseFlightRecorder?.event('pad-clock',{advanceH:_h,simMs:S.clock.simMs},true);}catch(e){}}break;}}if(typeof syncClockUI==='function')syncClockUI();}catch(e){}
   lcAutoLaunch=false;launchDirectEntry=true;
   setLaunchAssetGate('loading','Checking this device and preparing your simulation.'+_padClockNote);
   window.UniverseLaunchProgress({label:'Starting simulator',detail:'Checking saved assets and launch requirements.'+_padClockNote});

   var _gen=window.__launchEntryGen||0;
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if((window.__launchEntryGen||0)!==_gen)return;
    try{window.LunxAssets?.requestPersistence?.();setMode('launch');}
    catch(e){lcPending=false;setLaunchAssetGate('error',e.message||String(e));}
   }));
  }

 }
 UniverseEntry.choose=choose;



 if(_qaEntry){window.UniverseEntryWatch?.ready();choose(_lock,true);return;}


 window.UniverseEntryWatch?.ready();
 if(window.__entryPendingChoice&&!UniverseEntry.chosen){var _pending=window.__entryPendingChoice;window.__entryPendingChoice=null;setTimeout(function(){choose(_pending)},0);}



 try{if(new URLSearchParams(location.search).get('resume')==='simulation')setTimeout(function(){choose('simulation')},0);}catch(e){}
})();
window.UniverseEntry=UniverseEntry;


var searchInput=null,searchRes=null,searchBar=null,searchItems=[],searchActive=-1;var closeSearch=function(){searchItems=[];searchActive=-1};



var pauseBtn=null,simClockEl=null,clockBadge=null,motionEl=null,elapsedEl=null,eclipseBanner=null;



function speedLabelOf(v){if(v>=86400)return compactNum(Math.round(v/86400*100)/100)+'d/s';if(v>=3600&&v%3600===0)return compactNum(v/3600)+'h/s';if(v>=1000)return compactNum(v)+'×';if(v>=60)return compactNum(v/60)+'m/s';return compactNum(v)+'×'}
function speedLabel(){return speedLabelOf(S.clock.speed)}




function clockClampRate(requested,step,dt){if(!(dt>0)||!(requested>0)||!(step>=0))return null;var applied=step/dt;return applied<requested*0.999?applied:null}


function syncMotionUI(){}var speedSel=null;




function currentClockProfile(){var e=window.__UNIVERSE_ENTRY_LOCK||(window.UniverseEntry&&window.UniverseEntry.chosen);if(e==='observation')return 'overview';if(e==='simulation')return 'mission';return (S.view.surfaceActive||S.flight.launchActive||S.view.mode==='surface'||S.view.mode==='launch'||S.view.mode==='flight'||S.flight.simOrbit||S.flight.physicalTransfer||S.flight.travelAnim)?'mission':'overview'}
var _clockLocked=null,_clockPhysical=null,_travelOvEl;function travelOvHidden(){if(_travelOvEl===undefined)_travelOvEl=document.getElementById('travelOv')||false;return !!(_travelOvEl&&_travelOvEl.hidden)}
function syncClockProfile(){var profile=currentClockProfile();if(profile!==clockProfile){clockProfile=profile;setSpeed(clockSpeeds[profile],true);}
 var physical=profile==='mission';


 var changed=_clockPhysical!==physical;
 if(changed){_clockPhysical=physical;document.body.classList.toggle('sim-clock-context',physical);}
 if(changed){lcHudBubbleSync();}

 var locked=!!(S.flight.physicalTransfer||(S.flight.launchActive&&launchState&&((launchState.t>=0&&!launchState.handedOff)||(launchState.returnMission&&!launchState.returnMission.done))));
 if(locked&&S.clock.dirSign<0){S.clock.dirSign=1;syncMotionUI();syncClockUI();}
 if(_clockLocked!==locked){_clockLocked=locked;(document.getElementById('revBtn')||{}).disabled=locked;for(const e of document.querySelectorAll('.controls [data-jump],#datePick,#goDate,#nowBtn'))e.disabled=locked;}
}
function setSpeed(v,automatic){if(!Number.isFinite(v)||!(v>0)||v>1e9)return false;if(document.body.classList.contains('entry-simulation'))v=Math.min(v,86400);  if(!automatic){clockProfile=currentClockProfile();clockSpeeds[clockProfile]=v;}  S.clock.speed=v;
 var match=null;for(var i=0;speedSel&&i<speedSel.options.length;i++){if(parseFloat(speedSel.options[i].value)===v){match=speedSel.options[i];break}}
 if(!match){match=document.getElementById('speedCustomOpt');if(!match){match=document.createElement('option');match.id='speedCustomOpt';speedSel?.appendChild(match)}match.value=String(v);match.textContent=speedLabel()+'*'}
 else if(match.id!=='speedCustomOpt'){var stale=document.getElementById('speedCustomOpt');if(stale)stale.remove()}
 if(speedSel)speedSel.value=match.value;
 syncMotionUI();syncClockUI();
 document.dispatchEvent(new CustomEvent('universe-speed',{detail:{speed:S.clock.speed,label:speedLabel()}}));try{if(typeof anticipateSample==='function')anticipateSample(anticipateState({warp:v}));if(v>10000&&typeof anticipateShed==='function')anticipateShed('warp-jump');}catch(e){}return true}
window.UniverseSpeed={get:function(){return S.clock.speed},set:setSpeed,label:speedLabel,simDt:function(dt){return S.clock.paused?0:dt*S.clock.speed*S.clock.dirSign}};



var _speedSelBindStripped=true;





var lcWarpSel=document.getElementById('lcWarp');
if(lcWarpSel){lcWarpSel.onchange=function(){setSpeed(parseFloat(lcWarpSel.value))};
 document.addEventListener('universe-speed',function(e){var v=String(e.detail.speed);if([...lcWarpSel.options].some(o=>o.value===v))lcWarpSel.value=v;});}

document.addEventListener('keydown',function(e){var tag=(document.activeElement&&document.activeElement.tagName)||'';if(e.code==='Space'&&!e.repeat&&!/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(tag)  ){e.preventDefault();S.clock.paused=!S.clock.paused;syncMotionUI();syncClockUI()}});

var _clockBindStripped=true;


var resetView=function(){};

(document.getElementById('resetBtn')||{}).onclick=resetView;
function fmtClock(){return fmtShortDateTime(S.clock.simMs)+':'+String(new Date(S.clock.simMs).getUTCSeconds()).padStart(2,'0')+' UTC'}

function syncClockUI(){}



var ray=null,ptr=null,downPos=null;




var labelTopClear=250,topstackEl=null,controlsEl=null,chromeCtlH=220,chromeSheetH=0,labelUiRects=[],measureLabelClearKey='';var measureLabelClear=function(){};


var chainVisible=function(){return false};var groupVisibleFor=function(){return false};


function hideLabel(){}function simViewActive(){return true}var labelsHidden=true;var labelPlacedPool=[];function hideAllLabels(){}function hideInfoPanel(){if(infoPanel&&infoPanel.classList.contains('show'))infoPanel.classList.remove('show')}function updateLabels(){hideAllLabels();hideInfoPanel()}



var updateSiteTags=function(){var g=S.view.currentSurf&&surfCache[S.view.currentSurf.id];var t=g&&g.userData.siteTags;if(t)t.forEach(function(s){s.visible=false})};





var lastT=performance.now(), visT=0, uiTick=0, renderedFrames=0, simHoldFrames=0;
var hiddenObservatoryFrames=0,observatoryLayersParked=false,lastParkedPositionsAt=-Infinity;



document.addEventListener('visibilitychange',function(){
 lastT=performance.now();displayGovernor?.reset(lastT);
 if(document.hidden)interruptionBegin('hidden');
 else interruptionEnd('hidden');
});
document.addEventListener('freeze',function(){interruptionBegin('frozen');});
document.addEventListener('resume',function(){lastT=performance.now();displayGovernor?.reset(lastT);interruptionEnd('frozen');});
window.addEventListener('blur',function(){clearStuckInputs();});
window.addEventListener('pointercancel',function(){clearStuckInputs();});
window.addEventListener('touchcancel',function(){clearStuckInputs();},{passive:true});
window.addEventListener('lostpointercapture',function(){clearStuckInputs();});
var qaMode=new URLSearchParams(location.search).has('launchqa'),qaFrozen=false;



var frameRequest=0,pageSuspended=false;
var animatePrevCamPos=new THREE.Vector3();
var launchFrameGate=window.UniverseRuntime?.createGPUFrameGate();
window.addEventListener('pagehide',()=>{pageSuspended=true;cancelAnimationFrame(frameRequest);frameRequest=0;launchFrameGate?.reset();wakeLockGuard?.release('pagehide');interruptionBegin('pagehide');});
window.addEventListener('pageshow',(e)=>{interruptionEnd('pagehide');if(pageSuspended){pageSuspended=false;lastT=performance.now();displayGovernor?.reset(lastT);frameRequest=requestAnimationFrame(animate);try{window.UniverseFlightRecorder?.event('interruption',{state:'pageshow',persisted:!!(e&&e.persisted),phase:interruptionPhase()},true);}catch(err){}}});

var animateObservatoryCamera=function(){};


var animateObservatoryRender=function(){};







function freezeCensus282(L,roots){
 if(!L||!window.UniverseRuntime?.freezeLightCensus282)return null;
 try{
  const r=UniverseRuntime.freezeLightCensus282(roots,worldRoot,
   {livePositionNames:['exhaustLight282','exhaustLight2_282','V60_return_plasma_light'],
    liveIntensityNames:['exhaustLight282','exhaustLight2_282','V60_return_plasma_light']});


  const _seen307=new Set((L._census282Entries||[]).map(e=>e.light));
  L._census282Entries=(L._census282Entries||[]).concat(
   r.entries.filter(e=>!_seen307.has(e.light)));
  for(const e of r.entries)if(e.light)e.light.userData.worldKind='rig';
  window.__census282={kept:(window.__census282?.kept||0)+r.kept,
   culled:(window.__census282?.culled||0)+r.culled,entries:L._census282Entries.length};
  UniverseRuntime.syncLightCensus282(L._census282Entries,worldRoot);
  return r;
 }catch(e){return null;}
}
function animateLaunchHousekeeping(){
 try{var _Lc282=lcSurf();if(_Lc282?._census282Entries?.length)window.UniverseRuntime?.syncLightCensus282?.(_Lc282._census282Entries,worldRoot);}catch(e){}

 try{var _L188=lcSurf();if(_L188&&(!_L188.deferredWarmupReleased188||!_L188.cutawayWarmupReleased189)&&(_L188.deferredWarmup188?.length||!_L188.cutawayWarmupReleased189)){var _ls188=typeof launchState!=='undefined'?launchState:null; if((!_ls188||_ls188.t<-30)&&!_L188._detailReleased263&&_L188.effectWarmup?.report?.().complete){_L188._detailReleased263=true;var _det263=(_L188.deferredWarmup188||[]).filter(function(o){return o?.userData?.warmupFamily219==='detail';});_L188.deferredWarmup188=(_L188.deferredWarmup188||[]).filter(function(o){return o?.userData?.warmupFamily219!=='detail';});if(_det263.length)stageWarmupEnqueue189(_L188,warmupRegistry263(_L188,_det263));} if((!_ls188||_ls188.t<-30)&&!_L188._padIdleReleased286&&_L188.effectWarmup?.report?.().complete){_L188._padIdleReleased286=true;var _fam286=window.UniverseRuntime?.warmupReleaseFamilies219?.('pad-idle',true)||['detail','depth'];var _objs286=(_L188.deferredWarmup188||[]).filter(function(o){return _fam286.includes(o?.userData?.warmupFamily219)&&(o.userData.warmupFamily219!=='depth'||_L188.liveSiteLighting?.shadowCadence);});_L188.deferredWarmup188=(_L188.deferredWarmup188||[]).filter(function(o){return !_objs286.includes(o);});if(_objs286.length)stageWarmupEnqueue189(_L188,warmupRegistry263(_L188,_objs286));releaseDeferredWarmup188(_L188,'cutaway');}var _why188=_ls188?.sep?'sep':_ls188?.handedOff?'handoff':_ls188?.returnSnap?'return':_ls188?.snap?.escape?'abort':((!_ls188||_ls188.t<-30)&&window.UniverseLaunchCam?.mode?.()==='cutaway'?'cutaway':null);  if(_why188)releaseDeferredWarmup188(_L188,_why188);}}catch(e){}
 if(!qaMode){if(S.flight.launchActive&&(!terminalOrAscent()  ||performance.now()<(window.__contextRestoreUntil||0)||(launchState.handedOff&&S.clock.speed<=10000)||lcSurf()?.deferredWarmupReleased188&&launchState.t>90&&S.clock.speed<=10000||lcSurf()?.deferredWarmupPartial219&&launchState.t>90&&S.clock.speed<=10000  )  &&((window.__anticipateLevel!=='pressure'&&window.__anticipateLevel!=='critical')||!launchState||launchState.t<-30  )  &&!(typeof heavyWindow!=='undefined'&&heavyWindow&&heavyWindow.holder())&&(renderedFrames%2===0||!launchState||launchState.t<-30||performance.now()<(window.__contextRestoreUntil||0)))  (function(){var _now198=performance.now();var _padIdle227=!launchState||launchState.t<-30,_restore227=_now198<(window.__contextRestoreUntil||0);if(typeof constrainedDevice==='function'&&constrainedDevice()&&_now198-(window.__warmupPumpAt198||0)<(_restore227?0:_padIdle227?50:250))return;  if(launchState&&launchState.t>=-10&&typeof perfState!=='undefined'&&perfState.fps<12  &&performance.now()>=(window.__contextRestoreUntil||0))return;  window.__warmupPumpAt198=_now198;   var _w=lcSurf()?.effectWarmup;if(_restore227&&_w&&_w.report().queued>0&&_now198-(window.__contextRestoreStart227||_now198)<30000)window.__contextRestoreUntil=_now198+2000;      if(!_w)return;var _c=_w.report().compiled;_w.pump();if(_w.report().compiled!==_c)programSample('warmup');



 try{var _wr=_w.report();if(_wr.complete&&(!launchState||launchState.t<0))programAuditTracker?.markPadSettle({programs:renderer.info?.programs?.length??null,warmupCompiled:_wr.compiled,warmupTotal:_wr.total});}catch(e){}})();
 try{if(typeof lcReturnTargetTick==='function')lcReturnTargetTick();}catch(e){}
 var _evTick=(animateLaunchHousekeeping._tick=(animateLaunchHousekeeping._tick||0)+1);if(_evTick%2===0){try{appDisposeQueue?.pump();}catch(e){}try{var _dp228=window.__anticipateAdmission?.disposePump;if(_dp228?.mode==='ascent-trickle'){if(_evTick%24===0)lcSurf()?.model?.pumpDisposeQueues?.(); }else if(_dp228?.mode==='pad-drain-boost'){lcSurf()?.model?.pumpDisposeQueues?.();lcSurf()?.model?.pumpDisposeQueues?.(); }else lcSurf()?.model?.pumpDisposeQueues?.();}catch(e){}}  }
}

function animate(now){if(pageSuspended)return;frameRequest=requestAnimationFrame(animate);if(qaFrozen||document.hidden)return;

 if(window.UniverseGPU?.deviceLost&&interruptionGuard&&!interruptionGuard.has('webgpu-lost'))interruptionBegin('webgpu-lost');

 if(interruptionGuard&&interruptionGuard.active()){lastT=now??performance.now();displayGovernor?.reset(lastT);return;}


 if(!window.UniverseEntry?.chosen){  lastT=now??performance.now();displayGovernor?.reset(lastT);return;}
 maybeStartGlobeDem();


 window.UniverseLaunchPhase=(S.flight.launchActive&&launchState&&launchState.snap)?launchState.snap.phase:null;
 window.UniverseUploadCritical=!!(S.flight.launchActive&&launchState&&launchState.t>=-30&&!launchState.done&&!launchState.handedOff);
 window.UniverseTextureHold=!!(S.flight.launchActive||S.view.surfaceActive||S.flight.simOrbit||S.flight.travelAnim||S.flight.physicalTransfer);
 window.UniverseLaunchHold=!!S.flight.launchActive;
 if(wakeLockGuard){var wakeWant=!!window.UniverseEntry?.chosen&&!S.clock.paused&&!document.hidden&&((S.flight.launchActive&&launchState&&(!launchState.done||(launchState.returnMission&&!launchState.returnMission.done)))||S.flight.physicalTransfer||observerTransit||S.flight.travelAnim);wakeLockGuard.sync(wakeWant,wakeWant?'hands-off-motion':'idle');}
 pumpTextureUploads();
 displayGovernor?.raf(now);
 const paced=!qaMode&&S.flight.launchActive&&(SETTINGS.quality==='auto'||SETTINGS.quality==='performance')&&!renderer.isWebGPURenderer;
 if(!paced)launchFrameGate?.reset();








 const fenceReady250=!paced||!launchFrameGate||launchFrameGate.ready(renderer.getContext?.());


 if(S.flight.launchActive&&lcSurf()?.assetLoading){lastT=now??performance.now();displayGovernor?.reset(lastT);return;}
 try{
 var prevCamPos=animatePrevCamPos.copy(camera.position);
 if(now===undefined)now=performance.now();


 var gapMs=now-lastT; lastT=now;
 var credit=window.UniverseAnticipate?UniverseAnticipate.frameCredit(gapMs):{gapMs:Math.max(0,gapMs),creditMs:Math.min(Math.max(0,gapMs),100),discardedMs:Math.max(0,gapMs-100),notableGap:gapMs>1000};
 var dt=credit.creditMs/1000; clockRawDt=credit.gapMs/1000; try{window.UniverseFlightRecorder?.frame(credit.gapMs);}catch(e){}
 if(credit.notableGap){try{window.UniverseFlightRecorder?.event('clock-gap',{gapMs:Math.round(credit.gapMs),creditedMs:credit.creditMs,discardedMs:Math.round(credit.discardedMs),phase:interruptionPhase()},true);}catch(e){}}
 var rawDt=document.hidden?0:credit.gapMs/1000;






 var launchDt232=(S.flight.launchActive&&typeof launchState!=='undefined'&&launchState&&!launchState.done&&!document.hidden)?Math.min(credit.gapMs,1000)/1000:dt;
 syncClockProfile();

 if(!S.clock.paused){if(assetParityEpoch===null&&!S.flight.physicalTransfer){
  var poweredLaunch=S.flight.launchActive&&launchState&&((!launchState.done&&!launchState.handedOff)||launchState.handoffStaging||(launchState.returnMission&&!launchState.returnMission.done));
  S.clock.simMs+=(poweredLaunch?launchClockStep(launchDt232):dt*S.clock.speed*S.clock.dirSign)*1000;
 } visT+=dt;
   }
 const surfaceOnly=!qaMode&&S.view.surfaceActive&&S.flight.launchActive;

 const destinationOwned=!qaMode&&((S.flight.physicalTransfer&&S.view.destinationView)||((S.flight.simOrbit||S.flight.travelAnim)&&S.view.destinationView&&!travelOvHidden()));
 const observatoryParked=surfaceOnly||destinationOwned||(typeof isSimulationEntry==='function'&&isSimulationEntry());

 if(!observatoryParked){lastParkedPositionsAt=now;updatePositions();}
 if(!observatoryParked||!observatoryLayersParked)updateLayerFades(dt);
 observatoryLayersParked=observatoryParked;S.frame.observatoryParked=observatoryParked;
 if(observatoryParked)hiddenObservatoryFrames++;
 else if(halleyMesh){var hd=halleyMesh.position.length();halleyTail.material.opacity=hd<40?0.55:0.08;}
 animateObservatoryCamera(dt);
 if(dt>0){
  if(!qaMode&&displayGovernor){
   const view=(S.flight.launchActive||S.flight.physicalTransfer)?'flight':S.view.surfaceActive?S.view.currentSurf?.id:S.view.destinationView?.id||'observatory';
   const before=displayGovernor.get();
   const after=displayGovernor.frame(rawDt*1000,now,view);
   if(before!==after){syncDisplayScale();if(S.view.mode==='settings')renderSettings();}
  }
  perfState.frames++;perfState.acc+=rawDt;
  if(perfState.acc>=.5){
   perfState.fps=perfState.frames/perfState.acc;perfState.frames=0;perfState.acc=0;
   const label=Math.round(perfState.fps)+' FPS';
   if(SETTINGS.fpsMeter)fpsBadgeEl.textContent=label+' · DPR '+renderer.getPixelRatio().toFixed(2)+'×';
   if(S.view.mode==='settings'){const el=document.getElementById('setFps');if(el)el.textContent=label;}
  }
 }
 if(S.flight.travelStep){var _ts=S.flight.travelStep;S.flight.travelStep=null;try{_ts(now);_ts.__attempts=0}catch(_tse){ _ts.__attempts=(_ts.__attempts||0)+1;if(_ts.__attempts===1||_ts.__attempts%300===0){try{window.UniverseFlightRecorder?.event('error',{where:'travel-step',attempts:_ts.__attempts,message:String(_tse&&_tse.message||_tse)},true);}catch(e){}}if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer&&!S.flight.travelStep)queueTravelStep(_ts);}}

 if(S.flight.physicalTransfer&&S.view.destinationView){S.frame.route='destination';hideAllLabels();hideInfoPanel();if(fenceReady250)renderDestinationFrame()}   else if((S.flight.simOrbit||S.flight.travelAnim)&&S.view.destinationView&&!travelOvHidden()){S.frame.route='destination';hideAllLabels();hideInfoPanel();if(fenceReady250)renderDestinationFrame()} else if(S.view.surfaceActive){S.frame.route='surface';updateSurface(dt); if(S.flight.launchActive)updateLaunch(launchDt232); updateSiteTags();   hideAllLabels(); hideInfoPanel(); if(!qaMode){const L=S.flight.launchActive?lcSurf():null;if(!L?.assetLoading&&fenceReady250){renderSurfaceFrame();if(L?.firstFramePending)finishLaunchFirstFrame(L);}}}
 else if(S.flight.launchActive){S.frame.route='launch';updateLaunch(launchDt232);  hideAllLabels();hideInfoPanel();if(typeof isSimulationEntry==='function'&&isSimulationEntry()){if(S.view.destinationView&&fenceReady250)renderDestinationFrame(); }else if(fenceReady250)renderer.render(scene,camera)}
 else if(typeof isSimulationEntry==='function'&&isSimulationEntry()){




  S.frame.route='sim-hold';hideAllLabels();hideInfoPanel();
  if(S.view.destinationView){if(fenceReady250)renderDestinationFrame();simHoldFrames=0;}
  else if(++simHoldFrames>=120){simHoldFrames=0;
   var _gateEl=document.getElementById('launchAssetGate'),_gateBusy=_gateEl&&(_gateEl.dataset.state==='loading'||_gateEl.dataset.state==='streaming');
   if(window.UniverseEntry?.chosen==='simulation'&&!lcPending&&!launchDirectEntry&&!_gateBusy){try{window.UniverseFlightRecorder?.event('sim-hold-recovery',{frames:120,mode:S.view.mode},true);}catch(e){}try{if(typeof enterLaunchPad==='function')enterLaunchPad();}catch(e){try{window.UniverseFlightRecorder?.event('error',{where:'sim-hold-recovery',message:String(e&&e.message||e)},true);}catch(_e){}}}}
 }
 else{S.frame.route='observatory';if(fenceReady250)animateObservatoryRender(dt,prevCamPos);}
 if(paced&&fenceReady250)launchFrameGate?.submitted(renderer.getContext?.());
 if(S.frame.route!=='sim-hold')simHoldFrames=0;S.frame.simHoldFrames=simHoldFrames;var _didRender=fenceReady250&&!(S.frame.route==='sim-hold'&&!S.view.destinationView);if(_didRender){renderedFrames++;if(!qaMode)sampleDeviceBenchmark(performance.now());}S.frame.renderedFrames=renderedFrames;animateLaunchHousekeeping();  uiTick+=rawDt; if(uiTick>0.25){uiTick=0;terrainCacheSweep();if(S.flight.launchActive){if(document.body.classList.contains('launch-hud-open')){syncClockUI();measureLabelClear();}  }else{syncClockUI();measureLabelClear();updateTelemetry()}}
 if(window.__frameErrors){window.__frameErrors=0;if(window.__frameErrShown){window.__frameErrShown=false;var _ed=document.getElementById('err');if(_ed)_ed.style.display='none';}}
 }catch(err){window.__frameErrors=(window.__frameErrors||0)+1;var _em=String(err&&err.message||err);if(window.__frameErrors===1){try{window.UniverseFlightRecorder?.event('error',{where:'frame',message:_em},true);}catch(e){}}if(window.__frameErrors===1||window.__frameErrors%60===0){var d=document.getElementById('err');if(d){d.style.display='block';d.textContent=_em;window.__frameErrShown=true;}}  if(S.flight.launchActive&&lcSurf()?.firstFramePending){lcSurf().firstFramePending=false;setLaunchAssetGate('error','First frame failed: '+_em);}}}




function addAtmoShell(parentMesh,r,hex,alpha){




 var sunDirU=parentMesh.material?.userData?.shadowUniforms?.uSunDirWorld||{value:new THREE.Vector3(1,0,0)};
 var mat=new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(hex)},a:{value:alpha},uSunDirWorld:sunDirU},
  vertexShader:'varying vec3 vN;varying vec3 vWN;void main(){vN=normalize(normalMatrix*normal);vWN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vN;varying vec3 vWN;uniform vec3 c;uniform float a;uniform vec3 uSunDirWorld;void main(){float i=pow(0.62-dot(vN,vec3(0.0,0.0,1.0)),3.0);float sunlit=smoothstep(-0.28,0.28,dot(normalize(vWN),uSunDirWorld));gl_FragColor=vec4(c,1.0)*i*a*sunlit;}',
  transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false});
 var sh=new THREE.Mesh(new THREE.SphereGeometry(r*1.28,36,36),mat); sh.raycast=function(){}; sh.userData.atmoShell=true; sh.userData.baseA=alpha; parentMesh.add(sh); return sh;
}

var visRadius=function(){return 3};



function vhash(x,z){var s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)}
function vnoise(x,z){var xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;var u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);return vhash(xi,zi)*(1-u)*(1-v)+vhash(xi+1,zi)*u*(1-v)+vhash(xi,zi+1)*(1-u)*v+vhash(xi+1,zi+1)*u*v}
function mix3(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function dirYP(yaw,pitch){return new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
var _dirYPTmp=null;
function dirYPTemp(yaw,pitch){

 if(!_dirYPTmp)_dirYPTmp=new THREE.Vector3();
 return _dirYPTmp.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));}
function surfBaseHeight(cfg,x,z){if(cfg.realDem&&window.UniverseTerrain)return UniverseTerrain.rawHeight(cfg,x,z);


 return 0}
function surfHeight(cfg,x,z){






 if(cfg.customTerrain){var _p=cfg.customTerrain.patch;return _p.sample(x,z);}
 var h=surfBaseHeight(cfg,x,z);var fs=cfg.flatSpots;
 if(fs){for(var i=0;i<fs.length;i++){var f=fs[i],dx=x-f.x,dz=z-f.z,d=Math.sqrt(dx*dx+dz*dz);
  if(d<f.r){var hc=surfBaseHeight(cfg,f.x,f.z);var t=Math.max(0,Math.min(1,(d-f.r*0.5)/(f.r*0.5)));var w=1-(t*t*(3-2*t));h=h*(1-w)+hc*w}}}
 if(cfg.id==='earth'&&cfg.siteGrade?.ready)h=UniverseSiteGrade.height(cfg.siteGrade.zones,x,z,h);
 return h}
function discTex(kind){






 return canvasTex(256,256,function(x,w,h){x.clearRect(0,0,w,h);
  if(kind==='sunHalo'){var g3=x.createRadialGradient(128,128,0,128,128,128);g3.addColorStop(0,'rgba(255,238,196,0.55)');g3.addColorStop(0.25,'rgba(255,222,150,0.28)');g3.addColorStop(0.6,'rgba(255,200,110,0.08)');g3.addColorStop(1,'rgba(255,200,110,0)');x.fillStyle=g3;x.fillRect(0,0,w,h)}})}


var skyBorrowed=[];

var SKY_MESH_D=5000;






var lastSurfaceRenderStats=null;








var _surfacePassCtx={scene:null,group:null,sky:null,atmosphereMesh:null,borrowed:[],lastStats:null};
var _pruneScratch={hidden:0,restore:null};
function surfacePassCtx(){
 var group=S.view.currentSurf?surfCache[S.view.currentSurf.id]:null;
 var ctx=_surfacePassCtx;
 ctx.scene=worldScene;ctx.group=group;ctx.sky=group?.userData.sky||null;
 ctx.atmosphereMesh=(S.flight.launchActive?lcSurf()?.continuous?.atmosphere?.mesh:null)||null;
 ctx.borrowed.length=skyBorrowed.length;
 for(var i=0;i<skyBorrowed.length;i++)ctx.borrowed[i]=skyBorrowed[i].obj;
 ctx.lastStats=lastSurfaceRenderStats;
 return ctx;
}

function launchCabinPass(name){return !!(name==='surface'&&S.flight.launchActive&&window.UniverseLaunchCam?.CABIN_VIEWS.includes(UniverseLaunchCam.mode()));}

function renderSurfaceFrame(frozenComparison=false,allowExperimentalLOD=false){
 try{var _Lc282=lcSurf();if(_Lc282?._census282Entries?.length)window.UniverseRuntime?.syncLightCensus282?.(_Lc282._census282Entries,worldRoot);}catch(e){}
 selectWorldKind('surface');worldRoot.position.set(0,0,0);

 if(S.flight.launchActive&&lcCamGround()&&!lcPadUserLook){const L9=lcSurf(),g9=surfCache.earth;if(L9?.padPos){ const _tp=(typeof launchState!=='undefined'&&launchState&&launchState.trackPos)?launchState.trackPos:null;const _tx=_tp?_tp.x:L9.padPos.x,_ty=_tp?_tp.y:L9.padPos.y+30,_tz=_tp?_tp.z:L9.padPos.z;surfYawT=Math.atan2(surfPos.x-_tx,surfPos.z-_tz);surfPitchT=Math.max(-0.2,Math.min(1.52,Math.atan2(_ty-worldCamera.position.y,Math.max(1,Math.hypot(_tx-surfPos.x,_tz-surfPos.z)))));worldCamera.position.x=surfPos.x;worldCamera.position.z=surfPos.z; worldCamera.rotation.set(surfPitch,surfYaw,0,'YXZ');for(const o of[g9,g9?.userData?.groundMesh,L9.lunxRoot,L9.importedPad,L9.falcon])if(o)o.visible=true; const _gm182=g9?.userData?.groundMesh;if(_gm182){_gm182.frustumCulled=false;if(_gm182.layers)_gm182.layers.mask=1;}if(L9.continuous?.atmosphere?.mesh)L9.continuous.atmosphere.mesh.layers.set(2); if(!window.__pad187Chain){window.__pad187Chain=1;let _n187=0;const _st187=[L9.lunxRoot,L9.importedPad,L9.falcon].filter(Boolean);while(_st187.length&&_n187<25000){const _o187=_st187.pop();_n187++;if(!_o187.isMesh)_o187.visible=true;for(const _c187 of _o187.children||[])_st187.push(_c187);}window.__pad184={nodes:_n187,forcedOpaque:0,chain187:true,sky:L9.lunxSky?.visible??null,dome:surfCache.earth?.userData?.sky?.dome?.visible??null,clouds:L9.continuous?.clouds?.visible??null};}}}



 const _ec157=(typeof lcSurf==='function'?lcSurf():null)?.continuous;
 const _cfg157=S.view.currentSurf;
 if(_ec157?.group&&_cfg157?.id==='earth'){
  const _alt157=_ec157.tangentAltitude(worldCamera);
  _ec157.tilesHeld=false;
  _ec157.pose([_ec157.origin.x,_ec157.origin.y-UniverseContinuousEarth.R,_ec157.origin.z],null,_worldZeroV,_alt157);
  _ec157.applyLod(_alt157/1000);
















  const _ml304=typeof lcMoonLight303==='function'?lcMoonLight303(S.clock.simMs):null;
  const _sunAlt304=_ml304?_ml304.sunAltDeg:(surfCache.earth?.userData.sky?.last?.sun?.altDeg??90);
  const _nf304=Math.max(0,Math.min(1,(-_sunAlt304+1)/19));
  const _lvl304=_ml304?_ml304.moonlightLevel:0;
  const _day304=_ml304?_ml304.daylight01:Math.max(0,Math.min(1,(Math.sin(_sunAlt304*Math.PI/180)+.12)/.35));
  {const _sky177=surfCache.earth?.userData.sky;
   if(_sky177?.last?.sun)_ec157.setSun(dirYPTemp(_sky177.last.sun.yaw,_sky177.last.sun.pitch),_day304);
   if(_ml304)_ec157.setMoon?.(dirYPTemp(-_ml304.moonAzDeg*D2R,_ml304.moonAltCapeDeg*D2R),_ml304.moonIllum,_lvl304);
   _ec157.updateAtmosphere?.(worldCamera);}
  _sky304Night.setRGB(.004+.030*_lvl304,.006+.042*_lvl304,.010+.065*_lvl304);
  driveSceneState({altitudeM:S.flight.launchActive?_alt157:0,clearanceM:S.flight.launchActive?_alt157+2000:0,
   backgroundDay:_sky304Bg.copy(_cfgBgColor.set(_cfg157.sky)).lerp(_sky304Night,_nf304),
   fogColor:_cfgFogColor.set(_cfg157.fog),fogFarBase:S.flight.launchActive?60000:_cfg157.fogFar,
   dayMix:(1-_nf304)+_nf304*(.02+.30*_lvl304),environmentIntensity:.42+.58*(1-Math.exp(-_alt157/14500))});
 }else{
  if(_ec157?.group)_ec157.group.visible=false;
  if(_cfg157)driveSceneState({altitudeM:0,clearanceM:0,backgroundDay:_cfgBgColor.set(_cfg157.sky),
   fogColor:_cfgFogColor.set(_cfg157.fog),fogFarBase:_cfg157.fogFar,dayMix:1,environmentIntensity:.42});
 }







 const L=S.flight.launchActive?lcSurf():null;
 const clipValue=S.flight.launchActive?lcEl('lcClip')?.value:null;
 const flags=frozenComparison?new URLSearchParams(location.search):launchParams;
 const vehicleLODAllowed=flags.get('vehiclelod')!=='0',vehicleLODForced=flags.get('vehiclelod')==='1',batchAllowed=flags.get('vehiclebatch')!=='0';
 const runtimeMobile=!!window.UniverseRuntime?.mobile;const runtimeConstrained=runtimeMobile||!!window.UniverseRuntime?.constrained;
 if(S.flight.launchActive&&!qaMode&&!frozenComparison){window.UniverseCinematic?.updateLiveShadows?.(renderer,L,performance.now(),SETTINGS.quality==='auto'||SETTINGS.quality==='performance'||SETTINGS.quality==='balanced',!!(launchState&&!launchState.done||launchState?.returnMission&&!launchState.returnMission.done||clipValue));}
 var sky=S.view.currentSurf&&surfCache[S.view.currentSurf.id]?.userData.sky;
 const launchAtmosphere=S.flight.launchActive&&L?.continuous?.atmosphere;










 const _shell183=L?.continuous?.atmosphere?.mesh||_ec157?.atmosphere?.mesh||null;
 const _destShells183=[];try{if(typeof destinationAtmospheres!=='undefined')for(const _a183 of destinationAtmospheres.values())if(_a183?.mesh&&_a183.mesh!==_shell183)_destShells183.push(_a183.mesh);}catch(_e183){}
 const _shellSaved183=[_shell183,..._destShells183].filter(Boolean).map(o=>[o,o.visible,o.layers?.mask,o.renderOrder]);
 if(_shell183){_shell183.layers?.set(2);_shell183.renderOrder=-100; if(L?.lunxSky)L.lunxSky.visible=false;const _dome184=surfCache.earth?.userData?.sky?.dome;if(_dome184)_dome184.visible=false;}
 for(const _o183 of _destShells183)_o183.visible=false;
 const _restoreShells183=()=>{for(const[_o183,_v183,_m183,_r183]of _shellSaved183){_o183.visible=_v183;if(_o183.layers&&_m183!=null)_o183.layers.mask=_m183;_o183.renderOrder=_r183;}};
 try{window.__pad183={mask:_shell183?.layers?.mask??null,renderOrder:_shell183?.renderOrder??null,depthTest:_shell183?.material?.depthTest??null,transparent:!!_shell183?.material?.transparent,visible:!!_shell183?.visible,dest:_destShells183.length};}catch(_e183){}
 const info=renderer.info,measure=S.flight.launchActive&&!qaMode&&!renderer.isWebGPURenderer&&info?.render;
 const passes=[],start=performance.now();







 let passCtx=null;


 function draw(name){
  const stamp=performance.now();
  let pruned=null;try{pruned=passCtx?UniverseSurfacePasses.prune(name,passCtx,_pruneScratch):null;}catch(e){pruned=null;}
  const liveVehicle=name==='surface'&&L?.lunxRoot&&!qaMode&&!clipValue;










  const _padWindow184=false;
  const vehicleLOD=liveVehicle&&!_padWindow184&&vehicleLODAllowed&&
   (vehicleLODForced||(!allowExperimentalLOD&&!frozenComparison&&runtimeConstrained));











  const batching=liveVehicle&&!_padWindow184&&batchAllowed&&
   (!vehicleLOD||(runtimeConstrained&&!vehicleLODForced));
  if(batching&&window.UniverseVehicleBatch){



















   let heavyCoreCount=0;
   if(L.heavyVehicle==='falcon-heavy'){const cores=L.model?.heavy?.cores?.()||{};for(const id in cores)if(cores[id]?.root)heavyCoreCount++;}
   const batchKey=heavyCoreCount===2?'heavy':'falcon9';
   if(L.vehicleBatchRoot&&L.vehicleBatchRoot!==L.lunxRoot){
    for(const cached of Object.values(L.vehicleBatches||{}))cached?.dispose();
    L.vehicleBatches={};L.vehicleBatch=null;L.vehicleBatchKey=null;
   }
   L.vehicleBatchRoot=L.lunxRoot;L.vehicleBatches=L.vehicleBatches||{};
   if(L.vehicleBatch&&L.vehicleBatchKey!==batchKey){
    L.vehicleBatches[L.vehicleBatchKey]=L.vehicleBatch;
    L.vehicleBatch=null;L.vehicleBatchKey=null;
   }
   if(!L.vehicleBatch&&L.vehicleBatches[batchKey]){
    L.vehicleBatch=L.vehicleBatches[batchKey];L.vehicleBatchKey=batchKey;
   }
   if(!L.vehicleBatch)try{const heavyCores=heavyCoreCount?Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean):[];L.vehicleBatch=UniverseVehicleBatch.create(THREE,worldRoot,L.lunxRoot,heavyCores)  ;L.vehicleBatchKey=batchKey;L.vehicleBatches[batchKey]=L.vehicleBatch;try{if(L.effectWarmup?.enqueue)L.effectWarmup.enqueue(warmupRegistry263(L,L.vehicleBatch.precompileObjects?.()||[]));}catch(e){}  }catch(e){console.warn('Vehicle draw batching unavailable',e.message);}
  }
  if(vehicleLOD&&!L.vehicleLOD&&!L.vehicleLODFailed&&window.UniverseSceneryLOD?.createVehicle)try{L.vehicleLOD=UniverseSceneryLOD.createVehicle(THREE,L.lunxRoot,runtimeConstrained,  ()=>Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean));}catch(e){console.warn('Experimental vehicle LOD unavailable',e.message);}
  try{
   if(vehicleLOD&&L.vehicleLOD)try{L.vehicleLOD.prepare(worldCamera,renderer.domElement.height,SETTINGS.quality);}catch(e){L.vehicleLOD.restore();L.vehicleLOD.dispose();L.vehicleLOD=null;L.vehicleLODFailed=true;console.warn('Vehicle LOD fell back to original geometry',e.message);}







   if(batching)L.vehicleBatch?.prepare(worldCamera,!!(renderer.shadowMap?.enabled&&typeof worldSun!=='undefined'&&worldSun?.castShadow&&(worldSun.shadow?.intensity??1)>0));


   const cabinPass=launchCabinPass(name);
   const exposure=renderer.toneMappingExposure,oldClipping=renderer.localClippingEnabled;
   const localWaterCutout=(name==='surface'&&launchState?.waterVisual?.cutoutActive||window.__cutawayActive)&&!renderer.isWebGPURenderer;
   try{if(localWaterCutout)renderer.localClippingEnabled=true;if(cabinPass)renderer.toneMappingExposure=window.UniverseEnv?.skyRig?UniverseEnv.skyRig({cabin:true}).exposure:exposure*.78;  renderer.render(worldScene,worldCamera);}
   finally{if(localWaterCutout)renderer.localClippingEnabled=oldClipping;renderer.toneMappingExposure=exposure;}
  }finally{


   if(!vehicleLOD)L?.vehicleLOD?.restore();L?.vehicleBatch?.restore();pruned?.restore();}
  if(measure){const r=info.render;passes.push({name,calls:r.calls,triangles:r.triangles,lines:r.lines,points:r.points,prunedRoots:pruned?pruned.hidden:0,submitMs:performance.now()-stamp});}
 }
 function report(){if(!measure)return;let calls=0,triangles=0;for(let i=0;i<passes.length;i++){calls+=passes[i].calls;triangles+=passes[i].triangles;}lastSurfaceRenderStats={passes,calls,triangles,submitMs:performance.now()-start,geometries:info.memory?.geometries??null,textures:info.memory?.textures??null};}
 if((!sky||!skyBorrowed.length)&&!launchAtmosphere){ const _m181=worldCamera.layers.mask;try{if(_shell183)_shell183.visible=false;worldCamera.layers.set(0);draw('surface');}finally{worldCamera.layers.mask=_m181;_restoreShells183();}report();return;}
 var mask=worldCamera.layers.mask,bg=worldScene.background,auto=renderer.autoClear;
 if(window.UniverseSurfacePasses)passCtx=surfacePassCtx();









 var autoM=worldScene.matrixWorldAutoUpdate;
 try{
  updateMatrixWorld98(worldScene);worldScene.matrixWorldAutoUpdate=false;




  renderer.autoClear=true;worldCamera.layers.set(2);try{draw('atmosphere');}catch(_pe){window.__passErrors=(window.__passErrors||0)+1;window.__passErrorLast='atmosphere:'+String(_pe&&_pe.message||_pe);}

  renderer.clearDepth?.();
  if(_shell183)_shell183.visible=false;
  renderer.autoClear=false;worldScene.background=null;
  let borrowedVisible=false;for(let i=0;i<skyBorrowed.length;i++)if(skyBorrowed[i].obj.visible){borrowedVisible=true;break;}
  if(borrowedVisible){worldCamera.layers.set(1);try{draw('celestial');}catch(_pe){window.__passErrors=(window.__passErrors||0)+1;window.__passErrorLast='celestial:'+String(_pe&&_pe.message||_pe);}}







  renderer.clearDepth?.();
  worldCamera.layers.set(0);draw('surface');
 }finally{worldScene.matrixWorldAutoUpdate=autoM;worldCamera.layers.mask=mask;worldScene.background=bg;renderer.autoClear=auto;_restoreShells183();report();}
}
function skyTopocentric(aa,dist,observerRadius){


 var horizontal=dist*Math.cos(aa.alt),vertical=dist*Math.sin(aa.alt)-observerRadius;
 var alt=Math.atan2(vertical,horizontal);
 return {...aa,alt:alt,altDeg:alt*180/Math.PI,dist:Math.hypot(horizontal,vertical)};
}
function skyIlluminatedFraction(observer,target,ms){
 var v=surfBodyVec(target,observer,ms),s=surfBodyVec(target,'sun',ms);
 if(!v||!s)return null;
 var d=Math.hypot(...v)*Math.hypot(...s);return d>0?(1+Math.max(-1,Math.min(1,s3dot(v,s)/d)))/2:null;
}
function skyBorrowedHas(obj){if(!skyBorrowed||!obj)return false;for(var i=0;i<skyBorrowed.length;i++)if(skyBorrowed[i].obj===obj)return true;return false;}
function skyBorrowObj(obj){
 if(!obj||skyBorrowedHas(obj))return null;
 var rec={obj:obj,parent:obj.parent,kind:obj.userData?.worldKind,pos:obj.position.clone(),scale:obj.scale.clone(),rot:obj.rotation.clone(),mats:[],layers:[]};






 walk98(obj,function(o){if(o.material){var ms=Array.isArray(o.material)?o.material:[o.material];for(var i=0;i<ms.length;i++){var m=ms[i];if(m&&m.fog){rec.mats.push({m:m,fog:m.fog});m.fog=false;}}}rec.layers.push({o:o,mask:o.layers.mask});o.layers.set(1);});
 worldAdd(obj,'surface');
 skyBorrowed.push(rec);
 return rec;
}
function skyReturnObj(obj){
 if(!obj)return;
 for(var i=0;i<skyBorrowed.length;i++){if(skyBorrowed[i].obj!==obj)continue;
  var rec=skyBorrowed[i];skyBorrowed.splice(i,1);
  for(var j=0;j<rec.mats.length;j++)rec.mats[j].m.fog=rec.mats[j].fog;
  for(var k=0;k<rec.layers.length;k++)rec.layers[k].o.layers.mask=rec.layers[k].mask;
  obj.position.copy(rec.pos);obj.scale.copy(rec.scale);obj.rotation.copy(rec.rot);
  if(rec.parent)rec.parent.add(obj);
  obj.userData.worldKind=rec.kind||(obj.userData.adoptedBody?'destination':undefined);
  return;}
}
function skyReturnAll(){sunMat.color.setRGB(1,1,1);  if(!skyBorrowed||!skyBorrowed.length)return;while(skyBorrowed.length)skyReturnObj(skyBorrowed[0].obj);}


function skyRealObj(target){
 if(!target)return null;
 if(target==='sun')return (typeof sun!=='undefined')?sun:null;
 if(target==='halley')return (typeof halleyMesh!=='undefined')?halleyMesh:null;
 var pr=(typeof planetRecs!=='undefined')?planetRecs[target]:null;if(pr)return pr.mesh;
 if(typeof moonRecs!=='undefined')for(var i=0;i<moonRecs.length;i++)if(moonRecs[i].mn.n.toLowerCase()===target)return moonRecs[i].mesh;
 return null;
}

function skyMeshGeoR(obj,target){
 if(target==='sun')return 6;
 if(target==='halley')return 0.42;
 var pr=(typeof planetRecs!=='undefined')?planetRecs[target]:null;if(pr)return pr.el.vr;
 if(typeof moonRecs!=='undefined')for(var i=0;i<moonRecs.length;i++)if(moonRecs[i].mn.n.toLowerCase()===target)return moonRecs[i].r;
 return 1;
}






function skySubPoint(observerId,target,ms,extraSpin){
 var basis=(typeof surfBasis==='function')?surfBasis(target,ms):null;
 var v=surfBodyVec(target,observerId,ms);
 if(!basis||!v)return null;
 var l=Math.hypot(v[0],v[1],v[2]);if(!(l>0))return null;
 var dir=surfAppToEq([v[0]/l,v[1]/l,v[2]/l]);
 var lat=Math.asin(Math.max(-1,Math.min(1,s3dot(dir,basis.Z))))*180/Math.PI;
 var lon=Math.atan2(s3dot(dir,basis.Y),s3dot(dir,basis.X))*180/Math.PI;
 if(extraSpin)lon-=extraSpin*180/Math.PI;
 return {lon:((lon+540)%360)-180,lat:lat};
}





var EARTH_PAD={x:16,z:-34}, EARTH_LZ={x:78,z:128};
var SURF={
 earth:{name:'Earth',sky:0x87b5e5,fog:0xa9cbee,fogFar:330,hemiSky:0xd4e1ef,hemiGnd:0x706c56,hemiI:0.67,sunCol:0xfff1df,sunI:2.35,ambI:0.07,sunYaw:0.55,sunPitch:0.40,sunSize:7,startYaw:1.5,seed:3,ground:{low:[0.20,0.24,0.14],mid:[0.30,0.32,0.19],high:[0.46,0.40,0.29],amp:7,freq:0.016},scatter:'trees',clouds:true,flatSpots:[{x:EARTH_PAD.x,z:EARTH_PAD.z,r:24},{x:EARTH_LZ.x,z:EARTH_LZ.z,r:17}],
  sub:'You are standing on the surface — the view no telescope gives you: ground under your feet, weather overhead, and everything else suddenly very far away.',
  facts:[['Gravity','9.8 m/s² — what your body is built for'],['Temperature','15 °C mean'],['Atmosphere','78% N₂ · 21% O₂ · 1.013 bar'],['Sky','Blue — air scatters blue sunlight']],
  dists:['The Sun: 149.6 million km away. Its disc spans just 0.53° — hold your thumb at arm’s length (≈2°) and the Sun is a quarter of that. It looks small because it is far.','The Moon: 384,400 km away on average, spanning 0.52° — almost exactly the Sun’s apparent size, the coincidence that makes total eclipses possible.','The horizon at eye height is only ~4.7 km away. Everything past it is sky — and distance.'],
  layers:['Exosphere — 600–10,000 km: the air fades into space','Thermosphere — 85–600 km: the ISS orbits inside this layer','Mesosphere — 50–85 km: meteors burn up here','Stratosphere — 12–50 km: the ozone layer lives here','Troposphere — 0–12 km: all weather, all clouds, all life','Touchdown — standing on Earth'],
  skyBodies:[{tex:'moon',size:7,yaw:2.35,pitch:0.46,label:'🌙 The Moon'}]},
 moon:{name:'Moon',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x8a93a5,hemiGnd:0x1a1c20,hemiI:0.5,sunCol:0xffffff,sunI:3.0,sunYaw:0.4,sunPitch:0.5,sunSize:18,startYaw:1.6,seed:8,ground:{low:[0.30,0.31,0.33],mid:[0.45,0.46,0.48],high:[0.62,0.63,0.65],amp:3.4,freq:0.02},scatter:'rocks',rockCol:0x9aa0a8,stars:true,
  sub:'No atmosphere at all: the sky stays black at local noon, shadows are pitch dark, and Earth hangs in the black nearly four times wider than the Moon looks from home.',
  facts:[['Gravity','1.62 m/s² — you would weigh 1/6 of Earth-you'],['Temperature','+127 °C in sun · −173 °C in shadow'],['Atmosphere','None — a near-perfect vacuum'],['Sky','Black, day and night']],
  dists:['Earth: 384,400 km away — close enough to see continents and weather turning, far enough that light and radio take 1.28 seconds each way. Apollo crews felt that delay in every conversation.','The Sun: 149.6 million km — the same 0.53° disc you know from Earth, but glaring out of a black sky.'],
  layers:['No atmosphere to cross — descending straight to the surface','1,000 km up: still vacuum — there is no exosphere worth the name','~100 km: the height of the Apollo command modules in lunar orbit','Touchdown — standing on the Moon'],
  skyBodies:[{tex:'earth',size:25,yaw:2.4,pitch:0.62,label:'🌍 Earth — home'}]},
 mars:{name:'Mars',sky:0xc98a5e,fog:0xcf9464,fogFar:300,hemiSky:0xe8b98a,hemiGnd:0x5a2c14,hemiI:0.8,sunCol:0xffe8c8,sunI:2.2,sunYaw:0.7,sunPitch:0.45,sunSize:12,startYaw:1.7,seed:5,ground:{low:[0.45,0.18,0.07],mid:[0.62,0.28,0.11],high:[0.78,0.45,0.24],amp:5.5,freq:0.018},scatter:'rocks',rockCol:0x9a4a26,
  sub:'A butterscotch sky — fine dust hangs in air too thin to breathe. The Sun is smaller and paler here: Mars receives only 43% of Earth’s sunlight.',
  facts:[['Gravity','3.7 m/s²'],['Temperature','−63 °C mean · to −140 °C at the poles'],['Atmosphere','95% CO₂ · 0.006 bar — 0.6% of Earth’s pressure'],['Sky','Butterscotch, from suspended dust']],
  dists:['The Sun: 227.9 million km (1.52 AU) — its disc spans 0.35°, two-thirds of its size from Earth.','Earth from here: between 54M and 401M km away as the planets move — a bright blue-green evening or morning star, never more than a point of light.','Phobos crosses this sky in about 4 hours — it orbits Mars closer than TV satellites orbit Earth.'],
  layers:['Exosphere — above ~200 km: the air gives out slowly','Upper atmosphere — CO₂ too thin to slow a parachute enough on its own','Dust haze — the layer that paints the sky butterscotch','Touchdown — standing on Mars'],
  skyBodies:[{tex:'moon',size:3,yaw:1.2,pitch:0.7,label:'Phobos'}]}};
Object.keys(SURF).forEach(function(k){SURF[k].id=k});

var _surfRestStripped=true;


var _generatedMoonSurfStripped=true;


var REAL_TERRAIN={mercury:true,venus:true,earth:true,mars:true,moon:true,europa:true,mimas:true,enceladus:true,tethys:true,dione:true,rhea:true,titan:true,ceres:true,triton:true,pluto:true};

var REAL_TERRAIN_ORDER=[];

var GLOBAL_DEM_FILE={earth:'earth-global',moon:'moon-global',mars:'mars-global'};
function hasRealTerrain(id){return !!REAL_TERRAIN[String(id||'').toLowerCase()];}
function hasGlobalDem(id){return !!GLOBAL_DEM_FILE[String(id||'').toLowerCase()];}
function canLandOn(id){var _id=String(id||'').toLowerCase();var b=window.UniverseRealism&&UniverseRealism.BODIES[_id];return !!(b&&b.landable&&SURF[_id]&&hasRealTerrain(_id));}




var FREE_LAND_SPOTS={};

var pendingCustomSite=null;
window.UniverseFreeLanding={hasRealTerrain:hasRealTerrain,canLandOn:canLandOn,hasGlobalDem:hasGlobalDem,realTerrain:Object.keys(REAL_TERRAIN).sort(),globalDem:Object.keys(GLOBAL_DEM_FILE).sort()};
var _simF=(typeof isSimulationEntry==='function'&&isSimulationEntry()&&window.UniverseSimulationWorld)?window.UniverseSimulationWorld:null; var worldScene=_simF?_simF.createScene(THREE,{background:0x000000,fog:null}):new THREE.Scene();
worldScene.name='worldScene (one universe)';






















if(!worldScene.background||!worldScene.background.isColor)worldScene.background=new THREE.Color(0x01020a);
if(!worldScene.fog)worldScene.fog=new THREE.Fog(0xd6e9f8,20,60000);
worldScene.environmentIntensity=1;
var worldRoot=new THREE.Group();worldRoot.name='worldRoot (one universe, floating-origin metres)';worldRoot.userData.worldKind='root';worldScene.add(worldRoot);
var worldSun=new THREE.DirectionalLight(0xfff3d6,2.4);worldSun.name='worldSun (one sun)';worldSun.position.set(60,100,40);worldRoot.add(worldSun,worldSun.target);




worldSun.castShadow=true;worldSun.shadow.autoUpdate=false;worldSun.shadow.intensity=0;worldSun.shadow.mapSize.set(1024,1024);worldSun.shadow.needsUpdate=true;
if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;}
var worldHemi=new THREE.HemisphereLight(0xbfd9ff,0x2a2f3a,0.85);worldHemi.name='worldHemi (sky/planet bounce)';worldRoot.add(worldHemi);
var worldAmbient=new THREE.AmbientLight(0xffffff,0.12);worldAmbient.name='worldAmbient';worldRoot.add(worldAmbient);
for(const _rig of [worldSun,worldSun.target,worldHemi,worldAmbient])_rig.userData.worldKind='rig';
var _worldKindSaved=new Map(),_worldFrameKind=null,_worldZeroV=new THREE.Vector3(),_cfgBgColor=new THREE.Color(),_cfgFogColor=new THREE.Color();
function worldAdd(obj,kind){if(!obj)return obj;obj.userData.worldKind=kind;if(obj.parent!==worldRoot)worldRoot.add(obj);return obj;}
function selectWorldKind(kind){
 if(_worldFrameKind===kind)return;_worldFrameKind=kind;
 for(const o of worldRoot.children){
  const k=o.userData?.worldKind;
  if(k==='rig'||k==='earth'||!k)continue;
  if(k===kind){if(_worldKindSaved.has(o)){o.visible=_worldKindSaved.get(o);_worldKindSaved.delete(o);}}
  else{if(!_worldKindSaved.has(o))_worldKindSaved.set(o,o.visible);o.visible=false;}
 }
}









var _sceneBgDay=new THREE.Color(0x6ba8e0),_sceneBgSpace=new THREE.Color(0x01020a),_sceneFogDay=new THREE.Color(0xd6e9f8),_sceneFogScratch=new THREE.Color(),_sky304Night=new THREE.Color(),_sky304Bg=new THREE.Color();
function driveSceneState(o){
 o=o||{};
 const alt=Number.isFinite(o.altitudeM)?Math.max(0,o.altitudeM):0;
 const clear=Number.isFinite(o.clearanceM)?Math.max(0,o.clearanceM):alt;
 const mix=1-Math.exp(-alt/14500);
 if(o.backgroundDay)_sceneBgDay.copy(o.backgroundDay);
 worldScene.background.copy(_sceneBgDay).lerp(_sceneBgSpace,mix);
 if(o.fogColor)_sceneFogDay.copy(o.fogColor);
 const day=Number.isFinite(o.dayMix)?Math.max(0,Math.min(1,o.dayMix)):1;
 worldScene.fog.color.copy(_sceneFogDay).multiplyScalar(day*(1-mix)).add(_sceneFogScratch.copy(_sceneBgSpace).multiplyScalar(mix));
 const horizon=1.2*Math.sqrt(2*6371000*Math.max(0,alt));
 worldScene.fog.near=Math.max(20,Math.min(1000+alt*.5,clear*.5||20));
 worldScene.fog.far=Math.max((Number.isFinite(o.fogFarBase)?o.fogFarBase:60000)+alt*20,horizon,clear*20,worldScene.fog.near+1);
 if(Number.isFinite(o.environmentIntensity))worldScene.environmentIntensity=o.environmentIntensity;
 return worldScene;
}
function worldVariantAudit(){
 const lights=[];
 for(const o of worldRoot.children)if(o.isLight)lights.push(o.type+':'+o.layers.mask+':'+(o.castShadow?'shadow':'noshadow'));
 return {root:worldRoot.name,rootScale:worldRoot.scale.x,rootVisible:worldRoot.visible,
  background:worldScene.background?.isColor?'color':typeof worldScene.background,
  fog:worldScene.fog?worldScene.fog.type||'Fog':null,
  environment:!!worldScene.environment,environmentIntensity:worldScene.environmentIntensity,
  lights:lights.sort(),cameraFov:typeof worldCamera!=='undefined'&&worldCamera?worldCamera.fov:null,
  children:worldRoot.children.map(o=>(o.userData?.worldKind||'untagged')+':'+(o.name||o.type))};
}
window.UniverseWorldScene={scene:worldScene,root:worldRoot,describe:function(){return {shared:true,root:worldRoot.name,children:worldRoot.children.map(function(o){return o.name||o.type;}),fog:!!worldScene.fog,environment:!!worldScene.environment,camera:{shared:typeof worldCamera!=='undefined'&&!!worldCamera,fov:typeof worldCamera!=='undefined'&&worldCamera?worldCamera.fov:null}};},variantAudit:worldVariantAudit,drive:driveSceneState};
var worldCamera=_simF?_simF.createCamera(THREE,74,innerWidth/innerHeight,0.3,12000):new THREE.PerspectiveCamera(74,innerWidth/innerHeight,0.3,12000);
worldCamera.layers.enable(1);worldCamera.layers.enable(2);
var lastSurfKey='earth', surfCache={},jumpHeight=0,jumpVelocity=0,surfGrounded=true;






var DEST_STAR_RADIUS_M=5e11,DEST_STAR_SCALE=DEST_STAR_RADIUS_M/11200,DEST_FAR_FLOOR_M=5.5e11;
window.UniverseMetreFrame={units:'m',rootScale:1,starRadiusM:DEST_STAR_RADIUS_M,farFloorM:DEST_FAR_FLOOR_M,
 describe:function(){return{units:'m',rootScale:worldRoot.scale.x,starRadiusM:DEST_STAR_RADIUS_M,farFloorM:DEST_FAR_FLOOR_M,
  root:'worldRoot',rootOffsetM:worldRoot.position.toArray(),origin:'floating-observer',cameraRelative:'root-offset',
  starScale:(typeof destinationStars!=='undefined'&&destinationStars)?destinationStars.scale.x:null,
  cameraFov:worldCamera?worldCamera.fov:null};}};
var surfYaw=0,surfPitch=0,surfYawT=0,surfPitchT=0,surfPos=new THREE.Vector3(0,0,0), walking=false, walkBob=0, walkBobT=0, surfSimS=0;

var SURF_SKY={
 earth:{zen:0x1e5fc0,hor:0xd6e9f8,halo:0.30,haloCol:0xfff3d0},
 mars:{zen:0x986d50,hor:0xd4a77f,halo:0.55,haloCol:0xffd9a0},
 venus:{zen:0x6b4413,hor:0xe9bd6e,halo:0.50,haloCol:0xffe0a0,diffuseSun:true},
 titan:{zen:0x5f3610,hor:0xdfa45e,halo:0.50,haloCol:0xffcf90},
 jupiter:{zen:0x7a5c30,hor:0xecd6a4,halo:0.25,haloCol:0xfff0d0},
 saturn:{zen:0x96742f,hor:0xf2e6bd,halo:0.25,haloCol:0xfff3d6},
 uranus:{zen:0x2f8aa8,hor:0xc8ecf4,halo:0.25,haloCol:0xeaf6ff},
 neptune:{zen:0x0f2f7d,hor:0x6ea7ef,halo:0.25,haloCol:0xdfeaff}
};
function surfSkyParams(cfg){
 var p=SURF_SKY[cfg.id];
 if(p)return p;
 if(cfg.sky===0x01020a)return{zen:0x000000,hor:0x000000,halo:0,haloCol:0xffffff};
 return{zen:cfg.sky,hor:cfg.sky,halo:0.30,haloCol:0xfff3d0};
}
function buildSurfSkyDome(cfg,g){
 var p=surfSkyParams(cfg);




 if(cfg.sky!==0x01020a)cfg.fog=p.hor;
 var mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uZen:{value:new THREE.Color(p.zen)},uHor:{value:new THREE.Color(p.hor)},
   uSunDir:{value:new THREE.Vector3(0,1,0)},uHaloCol:{value:new THREE.Color(p.haloCol)},
   uNightCol:{value:new THREE.Color(0x000000)},uTwilight:{value:0},uMars:{value:cfg.id==='mars'?1:0},uAirless:{value:cfg.sky===0x01020a?1:0},uEarth:{value:cfg.id==='earth'?1:0},
   uHalo:{value:0},uNight:{value:0},uDarken:{value:0},uMoon304:{value:0}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:[
  'varying vec3 vDir;uniform vec3 uZen,uHor,uSunDir,uHaloCol,uNightCol;uniform float uHalo,uNight,uDarken,uTwilight,uMars,uAirless,uEarth,uMoon304;',
  'void main(){vec3 d=normalize(vDir);float el=asin(clamp(d.y,-1.,1.));',
  ' vec3 col=mix(uHor,uZen,pow(clamp(el/1.5708,0.,1.),0.55));',
  ' col=mix(col,uHor*0.82,(1.-smoothstep(-0.12,0.,el)));',






  ' float mu=max(dot(d,uSunDir),0.);float mu2=mu*mu,mu6=mu2*mu2*mu2,mu32=mu6*mu6*mu6*mu6*mu6*mu2;',
  ' col+=uHaloCol*(mu6*0.28+mu32*0.30)*uHalo;',
  ' vec3 night304=uNightCol+uEarth*((vec3(.0012,.0020,.0032)+vec3(.030,.042,.065)*uMoon304)*(.45+.55*(1.-smoothstep(0.,.9,el))));',
  ' col=mix(col,night304,uNight);',' vec3 tc=mix(vec3(0.85,0.16,0.018),vec3(0.025,0.22,0.72),uMars);',' float glow=(uMars>.5?mu6*mu6*mu6:mu6)*uTwilight*max(uMars,uEarth);',' col=mix(col,tc,clamp(glow*0.96,0.,1.));',
  ' col*=1.-uDarken;',
  ' vec2 hp=fract(gl_FragCoord.xy*vec2(0.1031,0.1030));hp+=dot(hp,hp.yx+33.33);float n=fract((hp.x+hp.y)*hp.x);',
  ' col=max(vec3(0.),col+(n-0.5)*0.001*(1.-uNight));',
  ' gl_FragColor=vec4(col*(1.-uAirless),1.);','#include <colorspace_fragment>','}'].join('\n')});
 mat.userData.baseZen=new THREE.Color(p.zen);mat.userData.baseHor=new THREE.Color(p.hor);
 var dome=new THREE.Mesh(new THREE.SphereGeometry(9000,48,32),mat);
 dome.name='Surface sky dome (gradient + haze)';dome.userData.isSky=true;
 dome.renderOrder=-100;dome.frustumCulled=false;g.add(dome);
 return dome;
}
function buildSurfaceGroup(cfg){
 var g=new THREE.Group();g.userData.surfaceConfig=cfg;



 var sd=dirYP(cfg.sunYaw,cfg.sunPitch);
 worldHemi.color.set(cfg.hemiSky==null?0xbfd9ff:cfg.hemiSky);worldHemi.groundColor.set(cfg.hemiGnd==null?0x2a2f3a:cfg.hemiGnd);worldHemi.intensity=cfg.hemiI==null?0.85:cfg.hemiI;
 worldSun.color.set(cfg.sunCol||0xfff3d6);worldSun.intensity=cfg.sunI==null?2.4:cfg.sunI;worldSun.position.copy(sd.clone().multiplyScalar(120));
 worldAmbient.intensity=cfg.ambI==null?0.12:cfg.ambI;
 var seg=150,size=680,geo=new THREE.PlaneGeometry(size,size,seg,seg); geo.rotateX(-Math.PI/2);
 var pa=geo.attributes.position, cols=new Float32Array(pa.count*3), G=cfg.ground;
 for(var i=0;i<pa.count;i++){var x=pa.getX(i),z=pa.getZ(i),h=surfHeight(cfg,x,z); pa.setY(i,h);
  var t=Math.max(0,Math.min(1,h/(G.amp*2)+0.5)), c;
  if(t<0.5)c=mix3(G.low,G.mid,t*2); else c=mix3(G.mid,G.high,(t-0.5)*2);
  var v=0.82+0.36*vnoise(x*0.33+4.7,z*0.33+9.2);
  if(G.crack){var st=vnoise(x*0.05+11.3,z*0.6); if(st>0.465&&st<0.5)c=mix3(c,G.crack,0.75)}
  cols[i*3]=c[0]*v; cols[i*3+1]=c[1]*v; cols[i*3+2]=c[2]*v}
 geo.setAttribute('color',new THREE.BufferAttribute(cols,3)); geo.computeVertexNormals();
 var groundMesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}));g.add(groundMesh);g.userData.groundMesh=groundMesh;var syntheticStart=g.children.length;

 var R1=function(n){return vhash(n*3.7+(cfg.seed||0),n*9.1)};
 if(cfg.scatter==='trees'){for(var ti=0;ti<30;ti++){var ta=R1(ti)*6.283,tb=24+R1(ti+50)*190,tx=Math.cos(ta)*tb,tz=Math.sin(ta)*tb;
   if(cfg.flatSpots){var tskip=false;for(var fi=0;fi<cfg.flatSpots.length;fi++){var fdx=tx-cfg.flatSpots[fi].x,fdz=tz-cfg.flatSpots[fi].z;if(Math.sqrt(fdx*fdx+fdz*fdz)<cfg.flatSpots[fi].r+5)tskip=true}if(tskip)continue}
   var tr=new THREE.Group();
   var trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.2,1.6,6),new THREE.MeshStandardMaterial({color:0x6b4a2a,roughness:1})); trunk.position.y=0.8; tr.add(trunk);
   var cone=new THREE.Mesh(new THREE.ConeGeometry(1.15,3.4,8),new THREE.MeshStandardMaterial({color:0x2c5a27,roughness:1})); cone.position.y=3.1; tr.add(cone);
   tr.scale.setScalar(0.8+R1(ti+90)*0.9); tr.position.set(tx,surfHeight(cfg,tx,tz)-0.1,tz); g.add(tr)}}
 else if(cfg.scatter){var rockMat=new THREE.MeshStandardMaterial({color:cfg.scatter==='ice'?0xdfe9f2:(cfg.rockCol||0x8a8d94),roughness:0.95});
  for(var ri=0;ri<44;ri++){var ra2=R1(ri+200)*6.283,rb=10+R1(ri+260)*210,rx=Math.cos(ra2)*rb,rz=Math.sin(ra2)*rb;
   var rk=new THREE.Mesh(cfg.scatter==='ice'?new THREE.OctahedronGeometry(1):new THREE.DodecahedronGeometry(1),rockMat);
   var rs=0.3+R1(ri+300)*1.9; rk.scale.set(rs,rs*(0.6+R1(ri+320)*0.7),rs); rk.position.set(rx,surfHeight(cfg,rx,rz)+rs*0.2,rz); rk.rotation.set(R1(ri)*3,R1(ri+7)*3,0); g.add(rk)}}
 g.userData.syntheticProps=g.children.slice(syntheticStart);






 var _srfStars=surfRealStars(cfg);_srfStars.userData.isSky=true;g.add(_srfStars);


 var _skyDome=buildSurfSkyDome(cfg,g), _skyP=surfSkyParams(cfg);
 _skyDome.layers.set(2);_srfStars.layers.set(2);
 var globeSun=new THREE.DirectionalLight(0xffffff,3.0);globeSun.name='Independent celestial sunlight (exposure normalized)';globeSun.layers.set(1);g.add(globeSun);









 var sunHalo=null;
 if(_skyP.halo>0){sunHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:discTex('sunHalo'),transparent:true,depthWrite:false,opacity:0,fog:false}));sunHalo.name='Surface sun forward-scatter halo';sunHalo.userData.isSky=true;sunHalo.position.copy(sd.clone().multiplyScalar(9600));sunHalo.scale.set(10,10,1);g.add(sunHalo);}



 var _skyTexTarget={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',charon:'charon',pluto:'pluto'};
 var _skyBodies=[];




 (cfg.skyBodies||[]).forEach(function(b){
  var tgt=_skyTexTarget[b.tex]||null;
  if(b.tex==='moon')tgt=(cfg.id==='mars')?'phobos':(cfg.id==='earth'?'moon':null);
  _skyBodies.push({mesh:null,target:tgt,tex:b.tex,cfgBody:b,geoR:0,extF:1});});
 if(sunHalo)sunHalo.layers.set(2);
 g.userData.sky={sun:null,sunHalo:sunHalo,dome:_skyDome,haloBase:_skyP.halo,sunLight:worldSun,hemiLight:worldHemi,ambientLight:worldAmbient,hemiBase:cfg.hemiI==null?0.85:cfg.hemiI,ambBase:cfg.ambI==null?0.12:cfg.ambI,globeSun:globeSun,bodies:_skyBodies,stars:null,sunAlt:null,last:null,extraBuilt:false,extraMs:null};
 if(cfg.id==='earth')g.userData.sky.isEarth=true;
 walk98(g,function(o){if(o.userData&&o.userData.isSurfStars)g.userData.sky.stars=o;});
 var drift=[];

 if(cfg.plumes){for(var pi2=0;pi2<6;pi2++){var ps=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xeaf6ff,transparent:true,opacity:0.30,depthWrite:false})); var pa2=R1(pi2+500)*6.283,pd=90+R1(pi2+520)*70,px=Math.cos(pa2)*pd,pz=Math.sin(pa2)*pd; ps.position.set(px,surfHeight(cfg,px,pz)+16,pz); ps.scale.set(16,42,1); g.add(ps); drift.push(ps)}}



 function tagSprite(text,col){var t=canvasTex(512,96,function(x,w,h){x.clearRect(0,0,w,h);x.fillStyle='rgba(2,6,23,0.78)';x.beginPath();if(x.roundRect)x.roundRect(6,14,w-12,68,16);else x.rect(6,14,w-12,68);x.fill();x.fillStyle=col||'#fff';x.textAlign='center';






  var fs=30;x.font='700 '+fs+'px Inter,sans-serif';
  var tw=x.measureText(text).width;
  if(tw>472){fs=Math.max(15,Math.floor(30*472/tw));x.font='700 '+fs+'px Inter,sans-serif'}
  x.fillText(text,w/2,48+fs*0.36)});var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));s.scale.set(13,2.4,1);





  s.userData.isSiteTag=true;(g.userData.siteTags=g.userData.siteTags||[]).push(s);return s}
 function rover(scale){var rv=new THREE.Group();var bm=stdM(0xd8d3c8,0.35,0.55);
  var body=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.9,1.5),bm);body.position.y=1.15;rv.add(body);
  var deck=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.18,1.3),MAT_GOLD);deck.position.y=1.68;rv.add(deck);
  var mast=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.5,6),MAT_DARK);mast.position.set(0.7,2.4,0);rv.add(mast);
  var head=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.28,0.3),MAT_WHITE);head.position.set(0.7,3.2,0);rv.add(head);
  var arm=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,1.6,6),MAT_SILVER);arm.position.set(1.35,0.8,0.3);arm.rotation.z=0.9;rv.add(arm);
  var dishM=new THREE.Mesh(new THREE.ConeGeometry(0.5,0.25,16,1,true),MAT_WHITE);dishM.position.set(-0.6,1.95,0);rv.add(dishM);
  var wheelM=stdM(0x2a2d33,0.3,0.8);
  [[-0.85,0.85],[0,0.92],[0.85,0.85],[-0.85,-0.85],[0,-0.92],[0.85,-0.85]].forEach(function(wp){var wh=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.22,14),wheelM);wh.rotation.x=Math.PI/2;wh.position.set(wp[0],0.42,wp[1]);rv.add(wh);
   var leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.9,5),MAT_SILVER);leg.position.set(wp[0]*0.8,0.85,wp[1]*0.8);leg.rotation.x=wp[1]>0?0.5:-0.5;rv.add(leg)});
  rv.scale.setScalar(scale||1);return rv}
 if(cfg.id==='mars'){

  var pv=rover(1.15);pv.position.set(15,surfHeight(cfg,15,-11),-11);pv.rotation.y=-0.7;g.add(pv);
  var pvT=tagSprite('PERSEVERANCE · Jezero Crater','#fdba74');pvT.position.set(15,surfHeight(cfg,15,-11)+5.6,-11);g.add(pvT);
  var cu=rover(0.95);cu.position.set(-24,surfHeight(cfg,-24,18),18);cu.rotation.y=1.9;g.add(cu);
  var cuT=tagSprite('CURIOSITY · at Gale Crater, shown here for scale','#fdba74');cuT.position.set(-24,surfHeight(cfg,-24,18)+5,18);g.add(cuT);
   }
 if(cfg.id==='moon'){








  var lm=new THREE.Group();var lmb=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.7,2.6),MAT_GOLDFOIL);lmb.position.y=1.9;lm.add(lmb);
  var lmt=new THREE.Mesh(new THREE.CylinderGeometry(0.85,1.15,1.3,8),MAT_SILVER);lmt.position.y=3.4;lm.add(lmt);
  [[1.6,1.6],[1.6,-1.6],[-1.6,1.6],[-1.6,-1.6]].forEach(function(lp){var lg=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.6,5),MAT_SILVER);lg.position.set(lp[0]*0.8,0.9,lp[1]*0.8);lg.rotation.z=lp[0]>0?-0.5:0.5;lm.add(lg);
   var ft=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.55,0.1,10),MAT_DARK);ft.position.set(lp[0],0.06,lp[1]);lm.add(ft)});
  lm.position.set(13,surfHeight(cfg,13,9),9);g.add(lm);
  var lmT=tagSprite('APOLLO-STYLE LANDER · Mare Tranquillitatis','#e5e7eb');lmT.position.set(13,surfHeight(cfg,13,9)+6.4,9);g.add(lmT);
  var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,2.4,5),MAT_SILVER);pole.position.set(17.5,surfHeight(cfg,17.5,12)+1.2,12);g.add(pole);
  var flag=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.9),new THREE.MeshStandardMaterial({color:0xb91c1c,side:THREE.DoubleSide,roughness:0.9}));flag.position.set(18.3,surfHeight(cfg,17.5,12)+1.95,12);g.add(flag)}
 if(cfg.id==='venus'){





  var vn=new THREE.Group();var vnb=new THREE.Mesh(new THREE.SphereGeometry(1.05,16,12),MAT_SILVER);vnb.position.y=1.3;vn.add(vnb);
  var vnr=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.16,8,20),MAT_DARK);vnr.rotation.x=Math.PI/2;vnr.position.y=0.35;vn.add(vnr);
  vn.position.set(-14,surfHeight(cfg,-14,-8),-8);g.add(vn);
  var vnT=tagSprite('VENERA-STYLE LANDER · built like a bathysphere','#fcd34d');vnT.position.set(-14,surfHeight(cfg,-14,-8)+4.6,-8);g.add(vnT)}
 if(cfg.id==='titan'){

  var hy=new THREE.Group();hy.name='Huygens probe (illustrative geometry)';var hyb=new THREE.Mesh(new THREE.ConeGeometry(1.3,1.1,14),MAT_SILVER);hyb.position.y=0.8;hy.add(hyb);
  var hym=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1.4,5),MAT_DARK);hym.position.y=1.9;hy.add(hym);



  hy.position.set(-72,surfHeight(cfg,-72,38),38);g.add(hy);
  var hyT=tagSprite('HUYGENS PROBE · landed 10.2°S 167.6°E, shown for scale','#fcd34d');hyT.position.set(-72,surfHeight(cfg,-72,38)+4.2,38);g.add(hyT)}
 if(cfg.id==='europa'){





 }
 if(cfg.id==='enceladus'){






 }
 if(cfg.id==='pluto'){





 }
 if(cfg.id==='triton'){






 }

 if(cfg.id==='earth'&&typeof isSimulationEntry==='function'&&isSimulationEntry()){






  var padY=surfHeight(cfg,EARTH_PAD.x,EARTH_PAD.z), lzY=surfHeight(cfg,EARTH_LZ.x,EARTH_LZ.z);


  var padDisc=new THREE.Group(),mount2=new THREE.Group(),tw2=new THREE.Group(),lzDisc=new THREE.Group(),lzRing=new THREE.Group();
  var falcon=buildFalcon();
  var padPos=new THREE.Vector3(EARTH_PAD.x,padY+1.7,EARTH_PAD.z);
  falcon.position.copy(padPos); falcon.rotation.y=0.6; g.add(falcon);
  var fS1=falcon.userData.s1, fS2=falcon.userData.s2;


  function makeExhaust(drop,stage,parent){
   if(!window.UniverseFlame){console.warn('UniverseFlame unavailable — no plume shown (no substitute)');const empty=new THREE.Group();empty.visible=false;parent.add(empty);return empty;}
   const flame=UniverseFlame.createPlume(THREE,{drop,stage});
   flame.position.y=-drop;
   parent.add(flame);
   return flame;
  }
  var flame1=makeExhaust(4,'s1',fS1),flame2=makeExhaust(3.4,'s2',fS2);





  var heavyAnchors={'side-left':falcon.userData.s1Left,'side-right':falcon.userData.s1Right};
  var heavyFlames={},heavyCones={},heavyStruts=null,heavyPads={},heavyDroneship=null;
  if(window.UniverseHeavy){
   for(var _hid of ['side-left','side-right']){
    heavyFlames[_hid]=makeExhaust(4,'s1',heavyAnchors[_hid]);
    heavyCones[_hid]=UniverseHeavy.buildNoseCone(THREE,null,_hid);
    heavyCones[_hid].visible=false;heavyAnchors[_hid].add(heavyCones[_hid]);
   }
   heavyStruts=UniverseHeavy.buildStruts(THREE);heavyStruts.visible=false;falcon.add(heavyStruts);
   var _dhx2=EARTH_LZ.x-EARTH_PAD.x,_dhz2=EARTH_LZ.z-EARTH_PAD.z,_dhl2=Math.sqrt(_dhx2*_dhx2+_dhz2*_dhz2);
   var _sites=UniverseHeavy.padSitePositions({x:EARTH_PAD.x,y:padY,z:EARTH_PAD.z},{x:_dhx2/_dhl2,z:_dhz2/_dhl2});
   for(var _padName of ['LZ-1','LZ-2']){
    var _pad=UniverseHeavy.buildLandingPad(THREE,_padName,12);
    _pad.position.set(_sites[_padName].x,surfHeight(cfg,_sites[_padName].x,_sites[_padName].z),_sites[_padName].z);
    _pad.visible=false;g.add(_pad);heavyPads[_padName]=_pad;
   }
   heavyDroneship=UniverseHeavy.buildDroneship(THREE);
   heavyDroneship.visible=false;g.add(heavyDroneship);
  }
  var smokeArr=[];
  var lunxSky=window.Lunx?Lunx.buildSky(THREE,g,sd):null;

  var exhaust=new THREE.PointLight(0xffa24d,0,110,2),exhaust2=new THREE.PointLight(0xffcf8a,0,80,2);exhaust.name='exhaustLight282';exhaust2.name='exhaustLight2_282';g.add(exhaust,exhaust2);
  if(!window.UniverseSmokeWater)for(var sm2=0;sm2<24;sm2++){var ssp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xe8edf2,transparent:true,opacity:0,depthWrite:false}));
   ssp.visible=false;ssp.userData={a:sm2/24*Math.PI*2,r:4,sp:0.6+((sm2*37)%10)/14}; ssp.position.set(EARTH_PAD.x+Math.cos(ssp.userData.a)*4,padY+1.2,EARTH_PAD.z+Math.sin(ssp.userData.a)*4); ssp.scale.setScalar(6); g.add(ssp); smokeArr.push(ssp)}






  var smokeCloud=window.UniverseSmokeWater?UniverseSmokeWater.createSmokeCloud(THREE,dotTex,{count:64,camera:worldCamera}):null;
  if(smokeCloud){smokeCloud.position.set(EARTH_PAD.x,padY+1,EARTH_PAD.z);g.add(smokeCloud);}
  var smokeCloudLZ=window.UniverseSmokeWater?UniverseSmokeWater.createSmokeCloud(THREE,dotTex,{count:32,dust:true,camera:worldCamera}):null;
  if(smokeCloudLZ){smokeCloudLZ.position.set(EARTH_LZ.x,lzY+1,EARTH_LZ.z);g.add(smokeCloudLZ);}


  var heavyDust={};
  if(window.UniverseSmokeWater)for(var _dn of ['LZ-1','LZ-2','droneship']){var _dc=UniverseSmokeWater.createSmokeCloud(THREE,dotTex,{count:24,dust:true,camera:worldCamera});if(_dc){g.add(_dc);heavyDust[_dn]=_dc;}}
  var deluge=window.UniverseSmokeWater?UniverseSmokeWater.createDeluge(THREE,dotTex,{jets:20}):null;
  if(deluge){deluge.position.set(EARTH_PAD.x,padY,EARTH_PAD.z);g.add(deluge);}
  var padTag=tagSprite('LC-39A · FALCON 9 — walk up and look','#7dd3fc'); padTag.scale.set(26,4.8,1); padTag.position.set(EARTH_PAD.x,padY+86,EARTH_PAD.z); g.add(padTag);
  var lzTag=tagSprite('LANDING ZONE — the booster comes home here','#fcd34d'); lzTag.scale.set(24,4.5,1); lzTag.position.set(EARTH_LZ.x,lzY+16,EARTH_LZ.z); g.add(lzTag);
  var dhx=EARTH_LZ.x-EARTH_PAD.x, dhz=EARTH_LZ.z-EARTH_PAD.z, dhl=Math.sqrt(dhx*dhx+dhz*dhz);
  g.userData.launch={falcon:falcon,s1:fS1,s2:fS2,flame:flame1,flame2:flame2,heavyAnchors:heavyAnchors,heavyFlames:heavyFlames,heavyCones:heavyCones,heavyStruts:heavyStruts,heavyPads:heavyPads,heavyDroneship:heavyDroneship,heavyVehicle:'falcon9',smoke:smokeArr,smokeCloud:smokeCloud,smokeCloudLZ:smokeCloudLZ,heavyDust:heavyDust,boosterGlow:(()=>{var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xff5a18,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));sp.scale.setScalar(9);sp.position.y=2;fS1.add(sp);return sp;})(),deluge:deluge,exhaust:exhaust,exhaust2:exhaust2,legacyTower:tw2,legacyPad:[padDisc,mount2],legacyLanding:[lzDisc,lzRing],lunxSky:lunxSky,legacyClouds:drift.slice(),siteTags:[padTag,lzTag],
   groundDatum:padY,padPos:padPos,lzPos:new THREE.Vector3(EARTH_LZ.x,lzY+0.35,EARTH_LZ.z),
   dirH:new THREE.Vector3(dhx/dhl,0,dhz/dhl),faceYaw:0.6,
   axis:new THREE.Vector3(dhz/dhl,0,-dhx/dhl)};
 }








 g.userData.groundSeated=g.children.slice(syntheticStart).filter(function(o){return !o.userData.isSky;});
 g.userData.drift=drift;
 return g;
}





























var SURF_SITE={
 earth:{lat:28.6084,lon:-80.6043,note:'LC-39A, Kennedy Space Center'},
 moon:{lat:0.6741,lon:23.4731,note:'Apollo 11 landing site, Mare Tranquillitatis'},
 mars:{lat:18.4447,lon:77.4508,note:'Jezero Crater (Perseverance; MOLA DEM / HiRISE crop centre)'},
};

void 0;


var SURF_CUSTOM_SITE={};
function surfSite(id){var c=SURF_CUSTOM_SITE[id];if(c)return c;return SURF_SITE[id]||{lat:0,lon:0,note:'equator / prime meridian (no defined site)'};}













































Object.keys(SURF_SITE).forEach(function(k){Object.freeze(SURF_SITE[k]);});
Object.freeze(SURF_SITE);


























var SURF_SPIN={




























 sun:{w0:84.176,rate:14.1844},
 jupiter:{w0:284.95,rate:870.536},
 mars:{w0:176.049863,rate:350.891982443297},
 moon:{w0:38.3213,rate:13.17635815},
};

void 0;









var SURF_NIGHT_BG={earth:0x0a1626,mars:0x140d08,venus:0x241a08,titan:0x1d1204};
function s01(x){return Math.max(0,Math.min(1,x));}
function s3dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function s3cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function s3sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}



function surfAppToEq(v){
 return [v[0],(-v[2])*CEPS-v[1]*SEPS,(-v[2])*SEPS+v[1]*CEPS];
}
function surfPoleVec(p){var a=p[0]*D2R,d=p[1]*D2R;return [Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)];}




























function primeMeridianDeg(id,d,ttSec){
 if(id==='earth'){var ef=earthFrameEq(d),al=Math.atan2(ef[7],ef[6]),
   qx=-Math.sin(al),qy=Math.cos(al),
   px=ef[7]*0-ef[8]*qy,py=ef[8]*qx-ef[6]*0,pz=ef[6]*qy-ef[7]*qx;
  var wE=Math.atan2(ef[0]*px+ef[1]*py+ef[2]*pz,ef[0]*qx+ef[1]*qy)/D2R;
  return ((wE%360)+360)%360;}
 var sp=(typeof SURF_SPIN!=='undefined')?SURF_SPIN[id]:null;
 if(!sp)return 0;
 var dTT=d+(ttSec===undefined?ttMinusClockSec(d):ttSec)/86400;
 var w=sp.w0+sp.rate*dTT,T=dTT/36525;
 if(id==='mercury'){
  w+=0.01067257*Math.sin((174.7910857+4.092335*dTT)*D2R)
    -0.00112309*Math.sin((349.5821714+8.184670*dTT)*D2R)
    -0.00011040*Math.sin((164.3732571+12.277005*dTT)*D2R)
    -0.00002539*Math.sin((339.1643429+16.369340*dTT)*D2R)
    -0.00000571*Math.sin((153.9554286+20.461675*dTT)*D2R);
 }else if(id==='mars'){
  w+=0.584542*Math.sin((95.391654+0.5042615*T)*D2R);
 }else if(id==='neptune'){
  w-=0.48*Math.sin((357.85+52.316*T)*D2R);
 }else if(id==='moon'){



  w+=3.5610*_sinD(125.045-1935.5364525*T)+0.1208*_sinD(250.089-3871.072905*T)
    -0.0642*_sinD(260.008+475263.3328725*T)+0.0158*_sinD(176.625+487269.629985*T)
    +0.0252*_sinD(357.529+35999.0509575*T)-0.0066*_sinD(311.589+964468.49931*T)
    -0.0047*_sinD(134.963+477198.869325*T)-0.0046*_sinD(276.617+12006.300765*T)
    +0.0028*_sinD(34.226+63863.5132425*T)+0.0052*_sinD(15.134-5806.6093575*T)
    +0.0040*_sinD(119.743+131.84064*T)+0.0019*_sinD(239.961+6003.1503825*T)
    -0.0044*_sinD(25.053+473327.79642*T);
 }else if(id==='phobos'){


  w+=12.72192797*T*T+1.42421769*_sinD(190.72646643+15917.10818695*T)
    -0.02273783*_sinD(21.46892470+31834.27934054*T)
    +0.00410711*_sinD(332.86082793+19139.89694742*T)
    +0.00631964*_sinD(394.93256437+38280.79631835*T)
    +1.143*_sinD(189.63271560+41215158.18420050*T+12.71192322*T*T);
 }else if(id==='deimos'){
  w+=-2.73954829*_sinD(121.46893664+660.22803474*T)
    -0.39968606*_sinD(231.05028581+660.99123540*T)
    -0.06563259*_sinD(251.37314025+1320.50145245*T)
    -0.02912940*_sinD(217.98635955+38279.96125550*T)
    +0.01699160*_sinD(196.19729402+19139.83628608*T);
 }else if(id==='amalthea'){var J1=73.32+91472.9*T;
  w+=0.76*_sinD(J1)-0.01*_sinD(2*J1);
 }else if(id==='io'){
  w+=-0.085*_sinD(283.90+4850.7*T)-0.022*_sinD(355.80+1191.3*T);
 }else if(id==='europa'){
  w+=-0.980*_sinD(355.80+1191.3*T)-0.054*_sinD(119.90+262.1*T)
    -0.014*_sinD(229.80+64.3*T)-0.008*_sinD(352.25+2382.6*T);
 }else if(id==='ganymede'){
  w+=0.033*_sinD(355.80+1191.3*T)-0.389*_sinD(119.90+262.1*T)
    -0.082*_sinD(229.80+64.3*T);
 }else if(id==='callisto'){
  w+=0.061*_sinD(119.90+262.1*T)-0.533*_sinD(229.80+64.3*T)
    -0.009*_sinD(113.35+6070.0*T);
 }else if(id==='mimas'){
  w+=-13.48*_sinD(177.40-36505.5*T)-44.85*_sinD(316.45+506.2*T);
 }else if(id==='tethys'){
  w+=-9.60*_sinD(300.00-7225.9*T)+2.23*_sinD(316.45+506.2*T);
 }else if(id==='rhea'){
  w+=-3.08*_sinD(345.20-1016.3*T);
 }else if(id==='miranda'){var U11=102.23-2024.22*T,U12=316.41+2863.96*T;
  w+=-1.27*_sinD(U12)+0.15*_sinD(2*U12)+1.15*_sinD(U11)-0.09*_sinD(2*U11);
 }else if(id==='ariel'){
  w+=0.05*_sinD(316.41+2863.96*T)+0.08*_sinD(304.01-51.94*T);
 }else if(id==='umbriel'){
  w+=-0.09*_sinD(316.41+2863.96*T)+0.06*_sinD(308.71-93.17*T);
 }else if(id==='titania'){
  w+=0.08*_sinD(340.82-75.32*T);
 }else if(id==='oberon'){
  w+=0.04*_sinD(259.14-504.81*T);
 }else if(id==='proteus'){
  w+=-0.48*_sinD(357.85+52.316*T)+0.04*_sinD(142.61+2824.6*T);
 }else if(id==='triton'){var N7=177.85+52.316*T;
  w+=22.25*_sinD(N7)+6.73*_sinD(2*N7)+2.05*_sinD(3*N7)+0.74*_sinD(4*N7)
    +0.28*_sinD(5*N7)+0.11*_sinD(6*N7)+0.05*_sinD(7*N7)+0.02*_sinD(8*N7)
    +0.01*_sinD(9*N7);
 }
 return ((w%360)+360)%360;
}
function surfBodyVec(fromId,toId,ms){
 var pf=bodyPositionKm(fromId,ms),pt=bodyPositionKm(toId,ms);
 if(!pf||!pt)return null;
 return s3sub(pt,pf);
}
function surfBodyDir(fromId,toId,ms){
 var v=surfBodyVec(fromId,toId,ms);if(!v)return null;
 var l=Math.hypot(v[0],v[1],v[2]);if(!(l>0))return null;
 return surfAppToEq([v[0]/l,v[1]/l,v[2]/l]);
}
function surfBodyDist(fromId,toId,ms){
 var v=surfBodyVec(fromId,toId,ms);if(!v)return null;
 return Math.hypot(v[0],v[1],v[2]);
}
function surfRaDec(raDeg,decDeg){var ra=raDeg*D2R,dc=decDeg*D2R;return [Math.cos(dc)*Math.cos(ra),Math.cos(dc)*Math.sin(ra),Math.sin(dc)];  }


function surfBasis(id,ms){
 if(!Number.isFinite(ms)||(id!=='earth'&&!SURF_SPIN[id]))return null;
 var d=(ms-J2000)/86400000,sp=SURF_SPIN[id];
 if(id==='earth'){
  var ef=earthFrameEq(d);
  return {X:[ef[0],ef[1],ef[2]],Y:[ef[3],ef[4],ef[5]],Z:[ef[6],ef[7],ef[8]]};
 }




 var pp2=poleAtDeg(id,d),P2=surfPoleVec(pp2);
 var a0=pp2[0]*D2R,Q=[-Math.sin(a0),Math.cos(a0),0],W=primeMeridianDeg(id,d)*D2R;
 var PxQ=s3cross(P2,Q),cw=Math.cos(W),sw=Math.sin(W);
 var X2=[Q[0]*cw+PxQ[0]*sw,Q[1]*cw+PxQ[1]*sw,Q[2]*cw+PxQ[2]*sw];
 return {X:X2,Y:s3cross(P2,X2),Z:P2};
}
function surfAltAz(id,ms,eqVec){
 var b=surfBasis(id,ms);if(!b)return null;
 var site=surfSite(id),lat=site.lat*D2R,lon=site.lon*D2R;
 var _el=Math.hypot(eqVec[0],eqVec[1],eqVec[2]);if(!(_el>0))return null;eqVec=[eqVec[0]/_el,eqVec[1]/_el,eqVec[2]/_el];
 var vbf=[s3dot(eqVec,b.X),s3dot(eqVec,b.Y),s3dot(eqVec,b.Z)];
 var E=[-Math.sin(lon),Math.cos(lon),0];
 var N=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
 var U=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
 var e=s3dot(vbf,E),n=s3dot(vbf,N),u=s3dot(vbf,U);
 var alt=Math.asin(Math.max(-1,Math.min(1,u))),az=Math.atan2(e,n);
 return {alt:alt,az:az,altDeg:alt*180/Math.PI,azDeg:(az*180/Math.PI+360)%360,basis:b};
}
function surfStarQuat(id,ms){
 var b=surfBasis(id,ms);if(!b)return null;
 var site=surfSite(id),lat=site.lat*D2R,lon=site.lon*D2R;
 var E=[-Math.sin(lon),Math.cos(lon),0];
 var N=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
 var U=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
 function toEq(v){return new THREE.Vector3(v[0]*b.X[0]+v[1]*b.Y[0]+v[2]*b.Z[0],v[0]*b.X[1]+v[1]*b.Y[1]+v[2]*b.Z[1],v[0]*b.X[2]+v[1]*b.Y[2]+v[2]*b.Z[2]);}
 var m=new THREE.Matrix4().makeBasis(toEq(E),toEq(U),toEq(N).multiplyScalar(-1));
 var q=new THREE.Quaternion().setFromRotationMatrix(m);q.invert();return q;
}

function surfSkyOrient(mesh,observerId,targetId,ms){
 if(!mesh)return null;
 var basis=surfBasis(targetId,ms),qScene=surfStarQuat(observerId,ms);
 if(!basis||!qScene)return null;
 var qEq=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(...basis.X),new THREE.Vector3(...basis.Z),new THREE.Vector3(...basis.Y).negate()));
 mesh.quaternion.copy(qScene).multiply(qEq);
 return mesh.quaternion;
}



function surfSkyPoleReport(observerId,targetId,ms,dirEq){
 var basis=surfBasis(targetId,ms),qScene=surfStarQuat(observerId,ms);
 if(!basis||!qScene||!dirEq)return null;
 var toObserver=[-dirEq[0],-dirEq[1],-dirEq[2]];
 var lat=Math.asin(Math.max(-1,Math.min(1,s3dot(toObserver,basis.Z))));
 var lon=Math.atan2(s3dot(toObserver,basis.Y),s3dot(toObserver,basis.X));
 var poleScene=new THREE.Vector3(...basis.Z).applyQuaternion(qScene);
 return {physSubLatDeg:+(lat/D2R).toFixed(2),physSubLonDeg:+(lon/D2R).toFixed(2),
  poleAltDeg:+(Math.asin(Math.max(-1,Math.min(1,poleScene.y)))/D2R).toFixed(2),
  poleAzDeg:+(((Math.atan2(poleScene.x,-poleScene.z)/D2R)+360)%360).toFixed(2),
  poleScene:poleScene.toArray().map(function(v){return +v.toFixed(4)})};
}






function surfRealStars(cfg){var pts=makeSimulationSky();pts.userData.isSurfStars=true;pts.layers.set(2);walk98(pts,o=>o.layers.set(2));setSkyOpacity(pts,0);return pts;}

















function surfSkyRefreshExtras(cfg,ms){
 var g=surfCache[cfg.id];if(!g||!g.userData.sky)return;
 var sky=g.userData.sky,R=window.UniverseRealism;
 sky.extraBuilt=true;sky.extraMs=ms;
 function addMoon(target,fixed){
  if(!R||!R.BODIES[target])return null;
  if(sky.bodies.some(function(b){return b.target===target}))return null;

  var o=skyRealObj(target);
  if(o)skyBorrowObj(o);
  var entry={mesh:o||null,target:target,tex:'moon',cfgBody:null,geoR:o?skyMeshGeoR(o,target):0,extF:1,extra:true,extraFixed:!!fixed};
  sky.bodies.push(entry);return entry;
 }
 if(cfg.id==='mars'){addMoon('deimos',true);return;}
 var parent=R&&R.BODIES[cfg.id]&&R.BODIES[cfg.id].parent;
 if(!parent||parent==='sun')return;



 var selfRec=(typeof moonRecs!=='undefined')?moonRecs.find(function(x){return x.mn.n.toLowerCase()===cfg.id}):null;
 var selfOff=selfRec?moonOffsetKm(selfRec,ms):null;
 var cands=[];
 (typeof MOONS!=='undefined'?MOONS:[]).forEach(function(mn){
  var key=mn.n.toLowerCase();
  if(mn.p!==parent||key===cfg.id)return;
  if(!R.BODIES[key])return;
  var dist=null,rec=(typeof moonRecs!=='undefined')?moonRecs.find(function(x){return x.mn.n.toLowerCase()===key}):null;
  if(rec&&selfOff){var off=moonOffsetKm(rec,ms);dist=Math.hypot(off[0]-selfOff[0],off[1]-selfOff[1],off[2]-selfOff[2]);}
  else dist=surfBodyDist(cfg.id,key,ms);
  if(!dist)return;
  var ang=2*Math.asin(Math.min(1,R.BODIES[key].radiusKm/dist))*180/Math.PI;
  if(ang>0.05)cands.push({key:key,ang:ang});
 });
 cands.sort(function(a,b){return b.ang-a.ang;});
 var desired=cands.slice(0,2),desiredKeys={};
 desired.forEach(function(c){desiredKeys[c.key]=c;});
 var incumbents=sky.bodies.filter(function(b){return b.extra&&!b.extraFixed;});



 incumbents.forEach(function(b){
  if(desiredKeys[b.target])return;
  var mine=cands.find(function(c){return c.key===b.target});
  if(!mine||!desired.length)return;
  var weakest=desired[desired.length-1];
  if(mine.ang>=0.8*weakest.ang&&!incumbents.some(function(x){return x.target===weakest.key})){
   desired[desired.length-1]=mine;desiredKeys={};desired.forEach(function(c){desiredKeys[c.key]=c;});
  }
 });


 sky.bodies=sky.bodies.filter(function(b){
  if(!b.extra||b.extraFixed||desiredKeys[b.target])return true;
  if(b.mesh)skyReturnObj(b.mesh);
  return false;
 });
 desired.forEach(function(c){
  var entry=sky.bodies.find(function(b){return b.target===c.key});
  if(!entry)addMoon(c.key,false);
  else if(!entry.mesh){var o=skyRealObj(c.key);if(o){skyBorrowObj(o);entry.mesh=o;entry.geoR=skyMeshGeoR(o,c.key);}}
  else skyBorrowObj(entry.mesh);
 });
}
function surfSkyCompute(cfg,ms){
 var g=surfCache[cfg.id];if(!g||!g.userData.sky)return;
 var sky=g.userData.sky,R=window.UniverseRealism,rep={sun:null,bodies:{}};
 if(!sky.extraBuilt||sky.extraMs==null||Math.abs(ms-sky.extraMs)>=3600000)surfSkyRefreshExtras(cfg,ms);
 var airless=(cfg.sky===0x01020a);

 var _fov=(worldCamera&&worldCamera.fov?worldCamera.fov:74)*Math.PI/180,
  _vh=Math.max(1,renderer.getDrawingBufferSize(new THREE.Vector2()).y),
  sunMinScale=0;

 var sunDir=surfBodyDir(cfg.id,'sun',ms),sunDist=surfBodyDist(cfg.id,'sun',ms);
 if(sunDir&&sunDist){
  var aa=surfAltAz(cfg.id,ms,sunDir);
  if(aa){
   aa=skyTopocentric(aa,sunDist,R?.BODIES[cfg.id]?.radiusKm||0);sunDist=aa.dist;
   var sd=dirYP(-aa.az,aa.alt);
   var angD=2*Math.asin(Math.min(1,695700/Math.max(1,sunDist)));
   var scTrue=2*9600*Math.tan(angD/2);
   var sc=Math.max(scTrue,sunMinScale);



   var sunVis=false;
   if(sky.sun){
    var angUse=Math.max(angD,2*Math.atan((sunMinScale/2)/9600));


    sky.sun.position.copy(sd.clone().multiplyScalar(SKY_MESH_D)).add(worldCamera.position);
    sky.sun.scale.setScalar(SKY_MESH_D*Math.sin(angUse/2)/6);
    sky.sun.visible=aa.alt+angD/2>0&&cfg.id!=='venus';
    surfSkyOrient(sky.sun,cfg.id,'sun',ms);
    sunVis=sky.sun.visible;
   }
   cfg.sunYaw=-aa.az;cfg.sunPitch=aa.alt;cfg.sunSize=sc/12.64;
   sky.sunAlt=aa.altDeg;
   rep.sun={altDeg:+aa.altDeg.toFixed(2),azDeg:+aa.azDeg.toFixed(2),angularDeg:+(angD*180/Math.PI).toFixed(3),distKm:Math.round(sunDist),visible:sunVis,yaw:-aa.az,pitch:aa.alt,clamped:sc>scTrue,truePx:+(R?R.apparentPx(angD*180/Math.PI,_vh,_fov*180/Math.PI):0).toFixed(2),renderPx:+(sc*_vh/(2*9600*Math.tan(_fov/2))).toFixed(2)};


   if(sky.globeSun){sky.globeSun.position.copy(sd).multiplyScalar(120);sky.globeSun.intensity=3.0;}
   var dayF=s01((aa.altDeg+6)/12);






   var eclipseF=1;
   try{var _centre=bodyPositionKm(cfg.id,ms),_site=surfSite(cfg.id),_rad=R?.BODIES[cfg.id]?.radiusKm,_q=canonicalBodyOrientation(cfg.id,ms);
    if(_centre&&_rad&&_q){var _la=_site.lat*D2R,_lo=_site.lon*D2R;
     var _up=new THREE.Vector3(Math.cos(_la)*Math.cos(_lo),Math.sin(_la),-Math.cos(_la)*Math.sin(_lo)).applyQuaternion(_q);
     eclipseF=shadowFactorAtKm(_centre.map((v,i)=>v+_up.getComponent(i)*_rad),cfg.id);}}catch(e){}
   sky.eclipseFactor=eclipseF;rep.sun.eclipseFactor=+eclipseF.toFixed(4);









   var eclipseGate=1-(1-eclipseF)*s01((aa.altDeg+2)/4);
   sky.eclipseGate=eclipseGate;rep.sun.eclipseGate=+eclipseGate.toFixed(4);
   if(sky.sunLight)sky.sunLight.color.set(cfg.sunCol||0xfff3d6);
   if(sky.sunLight&&!S.flight.launchActive){
    sky.sunLight.position.copy(sd.clone().multiplyScalar(120));
    sky.sunLight.intensity=(cfg.sunI==null?2.4:cfg.sunI)*s01(aa.altDeg/3)*eclipseF;


    const bounce=(airless?(aa.altDeg>0?.035:.0006):(.002+.998*s01((aa.altDeg+16)/24)))*(.05+.95*eclipseGate);
    sky.hemiLight.intensity=sky.hemiBase*bounce;sky.ambientLight.intensity=sky.ambBase*bounce;
   }else if(sky.sunLight){














    const _ml305=(cfg.id==='earth'&&aa.altDeg<-2&&typeof lcMoonLight303==='function')?lcMoonLight303(ms):null;
    if(_ml305&&_ml305.moonlightLevel>0){
     sky.sunLight.position.copy(dirYP(-_ml305.moonAzDeg*D2R,_ml305.moonAltCapeDeg*D2R).multiplyScalar(120));
     sky.sunLight.color.set(0xa9c6ff);
     sky.sunLight.intensity=.35*_ml305.moonlightLevel;
    }else{
     sky.sunLight.position.copy(sd.clone().multiplyScalar(120));
     sky.sunLight.intensity=(cfg.sunI==null?2.4:cfg.sunI)*s01(aa.altDeg/3)*eclipseF;
    }
    const _floor305=_ml305?Math.min(1,(_ml305.daylight01||0)+_ml305.moonlightLevel):1;
    const bounce=(.16*_floor305+.84*s01((aa.altDeg+12)/20))  *(.05+.95*eclipseGate);
    sky.hemiLight.intensity=sky.hemiBase*bounce;sky.ambientLight.intensity=sky.ambBase*bounce;
    rep.sun.moon305=_ml305?{level:+_ml305.moonlightLevel.toFixed(4),daylight01:+(_ml305.daylight01||0).toFixed(4),moonAltDeg:+_ml305.moonAltCapeDeg.toFixed(2),moonAzDeg:+_ml305.moonAzDeg.toFixed(2),dirIntensity:+sky.sunLight.intensity.toFixed(4),bounce:+bounce.toFixed(4),hemi:+sky.hemiLight.intensity.toFixed(4),ambient:+sky.ambientLight.intensity.toFixed(4)}:null;
   }
   if(g.userData.launch&&g.userData.launch.lunxSky)g.userData.launch.lunxSky.material.uniforms.sun.value.copy(sd);





   if(sky.dome){sky.dome.material.uniforms.uSunDir.value.copy(sd);sky.dome.material.uniforms.uHalo.value=(sky.haloBase||0)*dayF*eclipseGate;if(!S.flight.launchActive)sky.dome.material.uniforms.uDarken.value=(1-eclipseGate)*0.92;





    if(window.UniverseEnv&&!airless){
     var tint=UniverseEnv.skyTintFactors(aa.altDeg,cfg.id),dm=sky.dome.material;
     if(dm.userData.baseZen){dm.uniforms.uZen.value.copy(dm.userData.baseZen).multiply(new THREE.Color(tint.zen[0],tint.zen[1],tint.zen[2]));dm.uniforms.uHor.value.copy(dm.userData.baseHor).multiply(new THREE.Color(tint.hor[0],tint.hor[1],tint.hor[2]));}
     var sunBright=Math.max(0.35,Math.sqrt(tint.sunBrightness));
     sunMat.color.setRGB(tint.sun[0]*sunBright,tint.sun[1]*sunBright,tint.sun[2]*sunBright);
     if(sky.sunHalo)sky.sunHalo.material.color.setRGB(tint.sun[0],tint.sun[1],tint.sun[2]);
    }else sunMat.color.setRGB(1,1,1);
   }
   if(sky.sunHalo){sky.sunHalo.position.copy(sd.clone().multiplyScalar(9600)).add(worldCamera.position);var _hs=sc*2.5;sky.sunHalo.scale.set(_hs,_hs,1);sky.sunHalo.visible=sunVis;sky.sunHalo.material.opacity=(sky.haloBase||0)*0.4*dayF*eclipseGate*(cfg.id==='mars'?1-0.95*s01((12-aa.altDeg)/12):1);}



   if(!airless&&!S.flight.launchActive){
    if(!sky.dayBgC){sky.dayBgC=new THREE.Color(cfg.sky);sky.nightBgC=new THREE.Color(SURF_NIGHT_BG[cfg.id]||0x05070d);}
    var nf=s01((-aa.altDeg+1)/19);  if(sky.dome)sky.dome.material.uniforms.uTwilight.value=s01(1-Math.abs(aa.altDeg)/12);
    (worldScene.background??=new THREE.Color(cfg.sky)).lerpColors(sky.dayBgC,sky.nightBgC,nf);
    if(worldScene.fog&&sky.dome)worldScene.fog.color.copy(sky.dome.material.uniforms.uHor.value).multiplyScalar(1-nf);
    if(sky.dome){sky.dome.material.uniforms.uNight.value=nf;sky.dome.material.uniforms.uMoon304.value=cfg.id==='earth'&&typeof lcMoonLight303==='function'?(lcMoonLight303(ms)?.moonlightLevel||0):0;}
   }
  }
 }

 sky.bodies.forEach(function(b){
  if(!b.target||!b.mesh){if(b.mesh)b.mesh.visible=false;return;}
  var dir=surfBodyDir(cfg.id,b.target,ms),dist=surfBodyDist(cfg.id,b.target,ms);
  var rad=R&&R.BODIES[b.target]?R.BODIES[b.target].radiusKm:null;
  if(!dir||!dist||!rad){b.mesh.visible=false;return;}
  var ab=surfAltAz(cfg.id,ms,dir);
  if(!ab){b.mesh.visible=false;return;}
  ab=skyTopocentric(ab,dist,R?.BODIES[cfg.id]?.radiusKm||0);dist=ab.dist;

  if(b.target==='saturn')rad=140000;
  var ang=2*Math.asin(Math.min(1,rad/dist));




  b.mesh.position.copy(dirYP(-ab.az,ab.alt).multiplyScalar(SKY_MESH_D)).add(worldCamera.position);
  b.mesh.scale.setScalar(SKY_MESH_D*Math.sin(ang/2)/(b.geoR*b.extF));
  b.mesh.visible=ab.alt+ang/2>0;
  surfSkyOrient(b.mesh,cfg.id,b.target,ms);
  if(b.cfgBody){b.cfgBody.yaw=-ab.az;b.cfgBody.pitch=ab.alt;}
  var sub=skySubPoint(cfg.id,b.target,ms,0);
  rep.bodies[b.target]={altDeg:+ab.altDeg.toFixed(2),azDeg:+ab.azDeg.toFixed(2),angularDeg:+(ang*180/Math.PI).toFixed(3),distKm:Math.round(dist),visible:b.mesh.visible,yaw:-ab.az,pitch:ab.alt,

   tex:'mesh:'+b.target,positionSource:(typeof positionSource==='function')?positionSource(b.target):null,illuminatedFraction:skyIlluminatedFraction(cfg.id,b.target,ms),globeSunIntensity:sky.globeSun?.intensity||0,
   subLonDeg:sub?+sub.lon.toFixed(2):null,subLatDeg:sub?+sub.lat.toFixed(2):null,
   ...(surfSkyPoleReport(cfg.id,b.target,ms,dir)||{}),
   ringOpenDeg:b.target==='saturn'&&sub?+Math.abs(sub.lat).toFixed(2):null};
 });

 if(sky.stars){
  var q=surfStarQuat(cfg.id,ms);
  if(q)sky.stars.quaternion.copy(q);
 }
 sky.last=rep;
}
var surfSkyLastMs=0,surfSkyLastId=null;
function updateSurfSky(cfg){
 if(!cfg)return;
 var g=surfCache[cfg.id];if(!g||!g.userData.sky)return;
 var sky=g.userData.sky,ms=S.clock.simMs;
 var need=surfSkyLastId!==cfg.id||Math.abs(ms-surfSkyLastMs)>5000;
 if(need){surfSkyLastId=cfg.id;surfSkyLastMs=ms;surfSkyCompute(cfg,ms);}


 if(sky.last){if(sky.sun&&sky.last.sun)sky.sun.position.copy(dirYPTemp(sky.last.sun.yaw,sky.last.sun.pitch).multiplyScalar(SKY_MESH_D)).add(worldCamera.position);
  for(const body of sky.bodies){const p=sky.last.bodies[body.target];if(body.mesh&&p)body.mesh.position.copy(dirYPTemp(p.yaw,p.pitch).multiplyScalar(SKY_MESH_D)).add(worldCamera.position);}}
 if(sky.stars){
  sky.stars.position.copy(worldCamera.position);
  if(!S.flight.launchActive){





   var op=1,kind=cfg.sky===0x01020a?'airless':(cfg.id==='mars'?'mars':'earth');
   if(cfg.id==='venus'||cfg.id==='titan'||sky.sunAlt==null)op=0;
   else if(cfg.id==='mars')op=.9;
   setSkyOpacity(sky.stars,SETTINGS.stars?op:0,{sunAltDeg:sky.sunAlt==null?-90:sky.sunAlt,kind:kind,airColumn:kind==='airless'?0:1,zenithWorld:[0,1,0]});
  }

 }
}


function launchTrueAltM(st){
 if(st&&st.returnSnap&&st.returnSnap.altitude!=null)return Math.max(0,st.returnSnap.altitude);
 if(st&&st.snap&&st.snap.altitude!=null)return Math.max(0,st.snap.altitude);
 return 0;
}

function updateLaunchAltSky(L,st){
 var h=launchTrueAltM(st);
 var grp=surfCache.earth,sky=grp&&grp.userData.sky;
 if(sky&&sky.stars){







  var mLim=window.UniverseEnv?.skyRig?UniverseEnv.skyRig({sunElevationDeg:sky.sunAlt==null?90:sky.sunAlt,altitudeM:h,kind:'earth'}).limitingMag:6.5;
  setSkyOpacity(sky.stars,SETTINGS.stars?1:0,{limitingMag:mLim,kind:'earth',airColumn:window.UniverseEnv?UniverseEnv.skyAirColumn169(h,'earth'):0,zenithWorld:[0,1,0]});sky.stars.position.copy(worldCamera.position);}
 if(L.continuous&&L.continuous.ready){
  if(sky?.last?.sun){const q=sky.last.sun;const _ml303=lcMoonLight303(S.clock.simMs);
   L.continuous.setSun?.(dirYPTemp(q.yaw,q.pitch),_ml303?_ml303.daylight01:undefined);
   if(_ml303){L.continuous.setMoon?.(dirYPTemp(-_ml303.moonAzDeg*D2R,_ml303.moonAltCapeDeg*D2R),_ml303.moonIllum,_ml303.moonlightLevel);window.__splashLight303=_ml303;
    if(sky.dome){sky.dome.material.uniforms.uNight.value=s01((-_ml303.sunAltDeg+1)/19);sky.dome.material.uniforms.uMoon304.value=_ml303.moonlightLevel;}  }}
   const _skyOwn179=!!L.continuous.clouds?.visible||h>2000;
  if(_skyOwn179){
   if(L.lunxSky)L.lunxSky.visible=false;
   if(sky&&sky.dome)sky.dome.visible=false;
  }
  return;
 }
 if(L.lunxSky)L.lunxSky.material.uniforms.alt.value=1500*Math.min(1,h/100000);
 var bg=worldScene.background;
 if(bg){var m=1-Math.exp(-h/25000);bg.setRGB(0.53*(1-m)+0.002*m,0.71*(1-m)+0.003*m,0.90*(1-m)+0.008*m);


  if(sky&&sky.dome)sky.dome.material.uniforms.uDarken.value=1-(1-m)*(sky.eclipseGate==null?(sky.eclipseFactor==null?1:sky.eclipseFactor):sky.eclipseGate);  }
 if(worldScene.fog)worldScene.fog.color.copy(worldScene.background);
}


window.UniverseBodyData=function(){return Object.keys(UniverseRealism.BODIES).map(id=>{const m=planetRecs[id]?.mesh||moonRecs.find(x=>x.mn.n.toLowerCase()===id)?.mesh;const cfg=SURF[id];return {id,texture:TEX[id]||null,textureLoaded:!!m?.material?.map,shape:measuredShapes.get(id)||null,terrainAvailable:canLandOn(id),terrainLoaded:!!cfg?.realDem,terrainSource:cfg?.realDem?.source||null,terrainResolution:cfg?.realDem?.resolution||null,localImagery:surfCache[id]?.userData?.customImagery||surfCache[id]?.userData?.surfaceAlbedo||surfCache[id]?.userData?.presetAtlasReport||null,imageryStatus:surfCache[id]?.userData?.imageryStatus||null,terrainLOD:surfCache[id]?.userData?.terrainTiles?.stats||null,materialDetail:surfCache[id]?.userData?.groundMesh?.userData?.microDetail||null,gravity:surfaceGravity(id),position:positionSource(id)};});};
window.UniverseSurfSky={
 readiness:function(){const cfg=S.view.currentSurf,g=cfg&&surfCache[cfg.id],u=g?.userData;return {surface:cfg?.id||null,demApplied:!!u?.demApplied,albedoReady:!!u?.groundMesh?.material?.map?.image};},
 SITE:(function(){var c={};Object.keys(SURF_SITE).forEach(function(k){c[k]=Object.freeze({lat:SURF_SITE[k].lat,lon:SURF_SITE[k].lon,note:SURF_SITE[k].note})});return Object.freeze(c)})(),
 land:function(n){
  enterAtmosphere(n);return canLandOn(String(n).toLowerCase());},
 site:function(id){return surfSite(id);},
 star:function(ra,dec,ms=S.clock.simMs){if(!S.view.currentSurf)return null;var d=catalogueDirection(ra,dec),aa=surfAltAz(S.view.currentSurf.id,ms,d),q=surfStarQuat(S.view.currentSurf.id,ms),v=new THREE.Vector3(...d).applyQuaternion(q),expected=dirYP(-aa.az,aa.alt);return {altDeg:aa.altDeg,azDeg:aa.azDeg,error:v.distanceTo(expected)};},

 solarWindow:function(minAlt,maxAlt){if(!S.view.currentSurf)return null;for(let h=0;h<365*24;h+=.5){const ms=S.clock.simMs+h*3600000,d=surfBodyDir(S.view.currentSurf.id,'sun',ms),aa=d&&surfAltAz(S.view.currentSurf.id,ms,d);if(aa&&aa.altDeg>=minAlt&&aa.altDeg<=maxAlt)return {ms,altDeg:aa.altDeg};}return null;},
 observingWindow:function(ra,dec){if(!S.view.currentSurf)return null;const id=S.view.currentSurf.id,d=catalogueDirection(ra,dec),airless=S.view.currentSurf.sky===0x01020a;for(let h=0;h<365*24;h+=2){const ms=S.clock.simMs+h*3600000,s=surfBodyDir(id,'sun',ms),sun=s&&surfAltAz(id,ms,s),star=surfAltAz(id,ms,d);if(star&&star.altDeg>20&&(sun&&sun.altDeg<-20))return {ms,altDeg:star.altDeg,sunAltDeg:sun?.altDeg??null};}return null;},
 report:function(){
  var cfg=S.view.currentSurf;
  if(!cfg)return {surface:null,simMs:S.clock.simMs,simISO:new Date(S.clock.simMs).toISOString()};
  var sky=surfCache[cfg.id]&&surfCache[cfg.id].userData.sky;
  return {surface:cfg.id,simISO:new Date(S.clock.simMs).toISOString(),simMs:S.clock.simMs,site:surfSite(cfg.id),
   sun:sky&&sky.last?sky.last.sun:null,bodies:sky&&sky.last?sky.last.bodies:{},
   stars:{loaded:!!skyCatalogue, count:skyCatalogue?.length||0,opacity:sky&&sky.stars?+sky.stars.userData.opacity.toFixed(2):null,milkyWay:!!sky?.stars?.userData.mapReady,source:'HYG v4.1 J2000 / OpenNGC J2000 / NASA SVS 4851',catalogue169:{...skyCounts169,family:'catalogue-sky-169'}},
   launch:{active:!!S.flight.launchActive,trueAltM:launchTrueAltM(launchState),
    continuous:!!(lcSurf()&&lcSurf().continuous&&lcSurf().continuous.ready),
    atmosphere:!!(lcSurf()&&lcSurf().continuous&&lcSurf().continuous.atmosphere)},
   background:worldScene.background?('#'+worldScene.background.getHexString()):null,
   dome:sky&&sky.dome?{zenith:'#'+sky.dome.material.uniforms.uZen.value.getHexString(),horizon:'#'+sky.dome.material.uniforms.uHor.value.getHexString(),haloBase:sky.haloBase||0,night:+sky.dome.material.uniforms.uNight.value.toFixed(2),darken:+sky.dome.material.uniforms.uDarken.value.toFixed(2)}:null,
   camera:{yaw:+surfYaw.toFixed(3),pitch:+surfPitch.toFixed(3)}};
 },



 debugSky:function(){
  var cfg=S.view.currentSurf;if(!cfg)return {ok:false,reason:'no surface'};
  var sky=surfCache[cfg.id]&&surfCache[cfg.id].userData.sky;
  if(!sky)return {ok:false,reason:'no sky'};
  function st(o){
   if(!o)return null;
   var wp=new THREE.Vector3();getWorldPosition98(o,wp);
   var bs=null;try{var b3=box98(new THREE.Box3(),o);bs={min:b3.min.toArray().map(function(v){return +v.toFixed(2)}),max:b3.max.toArray().map(function(v){return +v.toFixed(2)})};}catch(e){bs='box-err';}
   return {parent:o.parent?(o.parent.type+(o.parent.name?':'+o.parent.name:'')):'none',pos:o.position.toArray().map(function(v){return +v.toFixed(3)}),scale:o.scale.toArray().map(function(v){return +v.toFixed(4)}),visible:o.visible,worldPos:wp.toArray().map(function(v){return +v.toFixed(3)}),children:o.children.length,box:bs,frustumCulled:o.frustumCulled};
  }
  var out={surface:cfg.id,borrowed:(typeof skyBorrowed!=='undefined'?skyBorrowed.length:null),camPos:worldCamera.position.toArray().map(function(v){return +v.toFixed(2)}),camNear:worldCamera.near,camFar:worldCamera.far};
  var fwd=new THREE.Vector3();getWorldDirection98(worldCamera,fwd);out.camFwd=fwd.toArray().map(function(v){return +v.toFixed(3)});
  out.sun=st(sky.sun);
  out.bodies={};
  (sky.bodies||[]).forEach(function(b){out.bodies[b.target||b.tex]={mesh:st(b.mesh),geoR:b.geoR,extF:b.extF};});
  return out;
 },
 aim:function(what){
  var cfg=S.view.currentSurf;if(!cfg)return {ok:false,reason:'no surface'};
  var sky=surfCache[cfg.id]&&surfCache[cfg.id].userData.sky;
  if(!sky||!sky.last)return {ok:false,reason:'sky not computed yet'};
  var t=null;
  if(what==='sun'&&sky.last.sun)t={yaw:sky.last.sun.yaw,pitch:sky.last.sun.pitch};
  else if(sky.last.bodies[what])t=sky.last.bodies[what];
  else if(what==='zenith')t={yaw:surfYawT,pitch:1.5};
  else if(what==='horizon')t={yaw:surfYawT,pitch:0.02};
  else if(what==='sirius'){var aa=surfAltAz(cfg.id,S.clock.simMs,surfRaDec(101.28722,-16.71612));if(aa)t={yaw:-aa.az,pitch:aa.alt};}
  if(!t)return {ok:false,reason:'unknown target '+what};
  surfYawT=t.yaw;surfPitchT=t.pitch;
  return {ok:true,aimed:what,yaw:+t.yaw.toFixed(3),pitch:+t.pitch.toFixed(3),altDeg:+(t.pitch*180/Math.PI).toFixed(1)};
 },
 crossCheckSun:function(){

  if(typeof Astronomy==='undefined')return {ok:false,reason:'no Astronomy Engine'};
  try{
   var date=new Date(S.clock.simMs),obs=new Astronomy.Observer(surfSite('earth').lat,surfSite('earth').lon,0);
   var eq=Astronomy.Equator('Sun',date,obs,true,true);
   var hor=Astronomy.Horizon(date,obs,eq.ra,eq.dec,'normal');
   var dir=surfBodyDir('earth','sun',S.clock.simMs),mine=null;
   if(dir){var aa=surfAltAz('earth',S.clock.simMs,dir);if(aa)mine={altDeg:+aa.altDeg.toFixed(2),azDeg:+aa.azDeg.toFixed(2)};}
   return {ok:true,astronomy:{altDeg:+hor.altitude.toFixed(2),azDeg:+hor.azimuth.toFixed(2)},mine:mine,
    dAltDeg:mine?+(mine.altDeg-hor.altitude).toFixed(2):null,
    dAzDeg:mine?+(((mine.azDeg-hor.azimuth+540)%360)-180).toFixed(2):null};
  }catch(e){return {ok:false,reason:String(e)};}
 },
 moonEarthCheck:function(){





  var dir=surfBodyDir('moon','earth',S.clock.simMs),b=surfBasis('moon',S.clock.simMs);
  if(!dir||!b)return {ok:false,reason:'no vector/basis'};
  var vbf=[s3dot(dir,b.X),s3dot(dir,b.Y),s3dot(dir,b.Z)];
  return {ok:true,lonDeg:+(Math.atan2(vbf[1],vbf[0])*180/Math.PI).toFixed(2),
   latDeg:+(Math.asin(Math.max(-1,Math.min(1,vbf[2])))*180/Math.PI).toFixed(2)};
 }
};





if(new URLSearchParams(location.search).has('surfaceqa'))window.UniverseSurfaceZenithQA=async function(){
 const cfg=S.view.currentSurf;if(!S.view.surfaceActive||!cfg||S.flight.launchActive||!UniverseSurfSky.readiness().demApplied)throw Error('Measured surface not ready');
 const oldFrozen=qaFrozen,oldYaw=surfYaw,oldPitch=surfPitch,oldYawT=surfYawT,oldPitchT=surfPitchT;
 qaFrozen=true;
 try{
  if(!UniverseSurfSky.aim('zenith').ok)throw Error('Zenith camera unavailable');
  surfYaw=surfYawT;surfPitch=surfPitchT;
  updateSurface(0);surfSkyCompute(cfg,S.clock.simMs);updateSurfSky(cfg);
  renderSurfaceFrame(true);
  if(renderer.isWebGPURenderer&&renderer.backend?.device?.queue)await renderer.backend.device.queue.onSubmittedWorkDone();
  const backend=UniverseStatus().renderer;
  if(backend==='webgpu-lost')throw Error('Native WebGPU device lost');
  return {png:renderer.domElement.toDataURL('image/png'),renderer:backend,surface:cfg.id,sky:UniverseSurfSky.report(),dimensions:[renderer.domElement.width,renderer.domElement.height]};
 }finally{surfYaw=oldYaw;surfPitch=oldPitch;surfYawT=oldYawT;surfPitchT=oldPitchT;updateSurface(0);qaFrozen=oldFrozen;}
};
if(new URLSearchParams(location.search).has('surfaceqa'))window.UniverseSurfaceCapture=function(view='ground'){
 if(!S.view.surfaceActive||!S.view.currentSurf||S.flight.launchActive)throw Error('Land through Simulation before capturing');
 var cfg=S.view.currentSurf,g=surfCache[cfg.id],ground=g.userData.groundMesh,sky=g.userData.sky;
 if(!g.userData.demApplied||!cfg.realDem)throw Error('Measured terrain not ready');
 var old={yaw:surfYaw,pitch:surfPitch,yawT:surfYawT,pitchT:surfPitchT,dpr:renderer.getPixelRatio(),size:renderer.getSize(new THREE.Vector2()),aspect:worldCamera.aspect,fov:worldCamera.fov};
 if(!g.userData.demApplied)throw Error('Measured terrain and imagery initialization not complete');
 if(g.userData.imageryStatus?.state==='loading')throw Error('Surface imagery still loading');
 var hidden=(g.userData.siteTags||[]).map(o=>[o,o.visible]);
 try{
  for(const [o] of hidden)o.visible=false;
  if(view==='jupiter'){
   var q=sky.last?.bodies?.jupiter;if(!q||!q.visible)throw Error('Jupiter genuinely below horizon at this site/date');
   surfYaw=surfYawT=q.yaw;surfPitch=surfPitchT=Math.max(.025,q.pitch*.65);
  }else if(view==='huygens'){
   var probe=find98(g,'Huygens probe (illustrative geometry)');if(!probe)throw Error('Huygens mesh missing');
   var v=probe.position.clone().sub(worldCamera.position);surfYaw=surfYawT=Math.atan2(-v.x,-v.z);surfPitch=surfPitchT=Math.atan2(v.y+1,Math.hypot(v.x,v.z));
  }else if(view==='sky'){
   var aa=surfAltAz(cfg.id,S.clock.simMs,catalogueDirection(266.4051,-28.936175));if(!aa||aa.altDeg<10)throw Error('Galactic centre below usable horizon');
   surfYaw=surfYawT=-aa.az;surfPitch=surfPitchT=aa.alt;
  }else if(view==='day-sky'||view==='twilight-sky'){
   if(!sky.last?.sun)throw Error('Solar ephemeris not ready');surfYaw=surfYawT=sky.last.sun.yaw+(view==='day-sky'?Math.PI/2:0);surfPitch=surfPitchT=view==='day-sky'?.27:.12;
  }else if(view==='sun'){
   if(!sky.last?.sun?.visible)throw Error('Sun below horizon');
   surfYaw=surfYawT=sky.last.sun.yaw;surfPitch=surfPitchT=sky.last.sun.pitch;
  }else{surfPitch=surfPitchT=-.08;}
  renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);worldCamera.aspect=3840/2160;worldCamera.fov=58;worldCamera.updateProjectionMatrix();
  updateSurface(0);surfSkyCompute(cfg,S.clock.simMs);updateSurfSky(cfg);renderSurfaceFrame();
  return {png:renderer.domElement.toDataURL('image/png'),surface:cfg.id,terrain:cfg.customTerrain?.source||cfg.realDem.source,terrainSite:cfg.customTerrain?.name||cfg.realDem.site,imageryCoverage:g.userData.customImagery||g.userData.surfaceAlbedo||null,referenceImagery:g.userData.referenceImagery||null,terrainCoordinates:cfg.customTerrain?[cfg.customTerrain.lat,cfg.customTerrain.lon]:[cfg.realDem.latitude,cfg.realDem.longitude],customSite:cfg.customTerrain?{spanM:cfg.customTerrain.patch.spanM,radiusM:cfg.customTerrain.patch.radiusM,baseElevationM:cfg.customTerrain.baseElevationM,spacingDegrees:cfg.customTerrain.spacingDegrees,nominalMPerPixel:cfg.customTerrain.patch.nominalMPerPixel||null,tileCount:cfg.customTerrain.patch.tileCount||null}:null,date:new Date(S.clock.simMs).toISOString(),albedo:ground.material.map?.image?{width:ground.material.map.image.width,height:ground.material.map.image.height,source:g.userData.customImagery?.source||g.userData.surfaceAlbedo?.source||cfg.realDem.albedoSource||cfg.realDem.albedo||null}:null,sky:UniverseSurfSky.report(),camera:worldCamera.position.toArray(),grounded:surfGrounded,labels:hidden.length,probe:!!find98(g,'Huygens probe (illustrative geometry)')};
 }finally{
  for(const [o,v] of hidden)o.visible=v;
  surfYaw=old.yaw;surfPitch=old.pitch;surfYawT=old.yawT;surfPitchT=old.pitchT;
  renderer.setPixelRatio(old.dpr);renderer.setSize(old.size.x,old.size.y,false);worldCamera.aspect=old.aspect;worldCamera.fov=old.fov;worldCamera.updateProjectionMatrix();
  updateSurface(0);
 }
};







var descSpeed=1;
function tripMul(){return (SETTINGS.flight>0?SETTINGS.flight:1)/descSpeed}
function showAtmoEntry(cfg,done){ done();}
var surfReturnMode='solar',terrainEntryPending=false;
function enterAtmosphere(name,opts){






 var _id=String(name).toLowerCase();
 if(!canLandOn(_id)){openDestinationPicker(simLocationId||'earth');destState.to=_id;destState.mode='orbit';updateDestinationFooter();return}




 var key=_id, cfg=SURF[key]; if(!cfg||terrainEntryPending)return;
 function unavailable(){terrainEntryPending=false;var _lc=lcPending;lcPending=false;lcAutoLaunch=false;pendingCustomSite=null;reportLoadIssue('Terrain data','surface unavailable — real terrain failed to load for '+cfg.name);if(_lc&&!qaMode)setLaunchAssetGate('error','Measured launch-site terrain unavailable.');openDestinationPicker(simLocationId||'earth');destState.to=_id;destState.mode='orbit';updateDestinationFooter();}
 if(!window.UniverseTerrain||!UniverseTerrain.load){unavailable();return;}
 terrainEntryPending=true;
 Promise.resolve().then(function(){return UniverseTerrain.load(cfg.id)}).then(function(dem){terrainEntryPending=false;if(!dem){unavailable();return;}beginAtmosphereEntry(cfg,opts);}).catch(unavailable);
}
function beginAtmosphereEntry(cfg,opts){
 var key=cfg.id;
 pendingCustomSite=(opts&&opts.lat!=null&&opts.lon!=null&&isFinite(opts.lat)&&isFinite(opts.lon)&&hasGlobalDem(key))?{lat:Math.max(-90,Math.min(90,opts.lat)),lon:((opts.lon+540)%360)-180,name:opts.name||(opts.lat.toFixed(2)+'°, '+opts.lon.toFixed(2)+'°')}:null;
 lastSurfKey=key; surfReturnMode=isSimulationEntry()?'launch':(S.view.mode==='surface'||S.view.mode==='launch')?'solar':S.view.mode; document.body.classList.add('entering');
 infoPanel?.classList.remove('show'); sidePanel?.classList.remove('show');
 var reg=REG[key];
 if(reg&&reg.obj&&!S.view.surfaceActive){following=null; syncFollowHud(); var r=visRadius(reg.obj); flyToObject(reg.obj,Math.max(r*1.18,r+0.35),false,tripMul(),true)}
 showAtmoEntry(cfg,function(){activateSurface(cfg)});
}

var buildSurfaceSights=function(){};
















var surfCacheOrder=[],SURF_CACHE_KEEP=3,SURF_CACHE_TTL_MS=15*60*1000,surfCacheAccess={};
function disposeSurfGroup(id,grp){
 grp.removeFromParent();
 var geos=new Set(),mats=new Set(),texs=new Set();
 var _photoReleased=new Set();
 var ownTex=function(t){
  if(t&&t.userData?.sharedPhoto){if(!_photoReleased.has(t)){_photoReleased.add(t);releaseSharedTexture(t,'surface-photo:'+t.userData.sharedPhoto,true);}return;}
  if(t&&t!==dotTex&&t!==skyMap&&!t.userData?.sharedGlobeAtlas)texs.add(t);
 };
 ownTex(grp.userData.presetGround&&grp.userData.presetGround.map);
 ownTex(grp.userData.customImageryTexture);
 ownTex(grp.userData.presetAtlasTexture);




 if(grp.userData.presetAtlasTexture?.userData?.sharedGlobeAtlas)releaseSharedTexture(grp.userData.presetAtlasTexture,'surface-preset:'+id,true);
 if(grp.userData.customImageryTexture?.userData?.sharedGlobeAtlas)releaseSharedTexture(grp.userData.customImageryTexture,'surface-custom:'+id,true);
 grp.userData.terrainTiles?.releaseAtlas?.();
 walk98(grp,function(o){
  if(o.userData&&o.userData.isSurfStars)skyInstances.delete(o);
  var inStars=false;ancestors98(o,function(q){if(q.userData&&q.userData.isSurfStars){inStars=true;return false;}});
  if(o.geometry&&!inStars)geos.add(o.geometry);
  var ms=Array.isArray(o.material)?o.material:(o.material?[o.material]:[]);
  for(var i=0;i<ms.length;i++){var m=ms[i];if(!m||mats.has(m))continue;mats.add(m);
   ['map','alphaMap','emissiveMap','roughnessMap','metalnessMap','aoMap','bumpMap','displacementMap','lightMap'].forEach(function(k){ownTex(m[k]);});}
 });


 if(typeof queueDisposeBatch==='function'){queueDisposeBatch([...geos]);queueDisposeBatch([...texs]);queueDisposeBatch([...mats]);}else{[...geos,...texs,...mats].forEach(r=>r?.dispose?.());}
}
function evictSurfGroup(id){
 var grp=surfCache[id];if(!grp)return false;
 disposeSurfGroup(id,grp);
 delete surfCache[id];delete surfCacheAccess[id];
 surfCacheOrder=surfCacheOrder.filter(function(x){return x!==id;});
 var cfg=grp.userData.surfaceConfig||(typeof SURF!=='undefined'?SURF[id]:null);
 if(cfg&&cfg.id===id){cfg.realDem=null;cfg.regionDem=null;}
 return true;
}
function pruneSurfCache(keep,nowMs){
 var _keep=keep==null?SURF_CACHE_KEEP:keep;
 var now=Number.isFinite(nowMs)?nowMs:Date.now();
 var evicted=0;



 if(S.view.surfaceActive&&S.view.currentSurf)surfCacheAccess[S.view.currentSurf.id]=now;
 for(var _id in surfCache){
  if(_id==='earth')continue;
  var _grp=surfCache[_id],_at=surfCacheAccess[_id];
  if(!_grp||_grp.userData.terrainPending||!Number.isFinite(_at))continue;
  if(S.view.surfaceActive&&S.view.currentSurf&&S.view.currentSurf.id===_id)continue;
  if(now-_at>SURF_CACHE_TTL_MS&&evictSurfGroup(_id))evicted++;
 }
 var ids=Object.keys(surfCache).filter(function(id){return id!=='earth';});
 if(ids.length<=_keep)return evicted;
 ids.sort(function(a,b){return surfCacheOrder.indexOf(a)-surfCacheOrder.indexOf(b);});
 for(var i=0;i<ids.length&&Object.keys(surfCache).filter(function(id){return id!=='earth';}).length>_keep;i++){
  var id=ids[i],grp=surfCache[id];
  if(!grp||(S.view.currentSurf&&S.view.currentSurf.id===id)||grp.userData.terrainPending)continue;
  if(evictSurfGroup(id))evicted++;
 }
 return evicted;
}







var _terrainSweepAt=0;
function terrainCacheSweep(nowMs){
 var now=Number.isFinite(nowMs)?nowMs:Date.now();
 if(now-_terrainSweepAt<30000)return 0;
 if(S.flight.launchActive&&!(typeof launchState!=='undefined'&&launchState&&launchState.handedOff))return 0;
 _terrainSweepAt=now;
 var evicted=pruneSurfCache(null,now);
 try{globalThis.UniverseTerrain&&UniverseTerrain.pruneTerrainCache&&UniverseTerrain.pruneTerrainCache(now);}catch(e){}
 try{evicted+=pruneDestinationRelief(now);}catch(e){}
 return evicted;
}
function activateSurface(cfg){






 var _surfStarted=false;
 var _surfSteps=[
 {name:'surface-attach',run(){
 _surfStarted=true;
 S.view.currentSurf=cfg; S.view.surfaceActive=true; camAnim=null; controls.enabled=false;surfSkyLastId=null;



 window.UniverseBaseTextures?.trigger(cfg.id);
 surfCacheOrder=surfCacheOrder.filter(function(x){return x!==cfg.id;});surfCacheOrder.push(cfg.id);surfCacheAccess[cfg.id]=Date.now();



 skyReturnAll();
 if(!surfCache[cfg.id])surfCache[cfg.id]=buildSurfaceGroup(cfg);
 {let _clearN=0;for(const _wc of [...worldRoot.children]){if(_wc.userData?.worldKind!=='surface')continue;if(++_clearN>MAX_WALK98){walkStats98.truncated++;continue;}worldRoot.remove(_wc);_worldKindSaved.delete(_wc);}}
 worldAdd(surfCache[cfg.id],'surface');



 var _sky=surfCache[cfg.id].userData.sky;
 if(_sky){



  if(worldCamera&&worldCamera.layers)worldCamera.layers.enable(1);
  if(_sky.sunLight&&_sky.sunLight.layers)_sky.sunLight.layers.set(0);
  var _sunObj=skyRealObj('sun');
  if(_sunObj){skyBorrowObj(_sunObj);_sky.sun=_sunObj;}
  (_sky.bodies||[]).forEach(function(b){
   var o=b.target?skyRealObj(b.target):null;
   if(o){skyBorrowObj(o);b.mesh=o;b.geoR=skyMeshGeoR(o,b.target);b.extF=(b.target==='saturn')?2.404:1;}
   else b.mesh=null;
  });
 }
 {const _jb=document.getElementById('jumpBtn');if(_jb)_jb.disabled=cfg.kind==='deck'||!surfaceGravity(cfg.id);}var sourceEl=document.getElementById('surfDataSource');if(sourceEl)sourceEl.textContent='';
 }},
 {name:'surface-terrain',run(){
 var _tgrp=surfCache[cfg.id];var _fail=function(e){_tgrp.userData.terrainPending=false;if(e)console.warn('Measured terrain apply failed',e);if(!(S.view.surfaceActive&&S.view.currentSurf===cfg))return;pendingCustomSite=null;var _lc=lcPending;lcPending=false;lcAutoLaunch=false;reportLoadIssue('Terrain data','surface unavailable — real terrain failed to load for '+cfg.name);if(_lc&&!qaMode)setLaunchAssetGate('error','Measured launch-site terrain unavailable.');exitSurface();};
 if(!window.UniverseTerrain||!UniverseTerrain.apply){_fail();return;}_tgrp.userData.terrainPending=true;Promise.resolve().then(function(){return UniverseTerrain.apply(THREE,cfg,_tgrp)}).then(function(ok){_tgrp.userData.terrainPending=false;



  if(ok===false){_fail();return;}




  if(pendingCustomSite&&S.view.surfaceActive&&S.view.currentSurf===cfg){var _pc=pendingCustomSite;pendingCustomSite=null;landAtPlace({id:'custom',name:_pc.name,lat:_pc.lat,lon:_pc.lon},cfg.id);}
  else if(cfg.customTerrain&&!surfCache[cfg.id].userData.customTerrainApplied)reapplyCustomLanding(cfg);
  if(S.view.surfaceActive&&S.view.currentSurf===cfg&&lcPending&&cfg.id==='earth'){lcPending=false;beginLaunchAtPad();}
 }).catch(_fail);
 }},
 {name:'surface-chrome',run(){
 driveSceneState({altitudeM:0,clearanceM:0,backgroundDay:_cfgBgColor.set(cfg.sky),fogColor:_cfgFogColor.set(cfg.fog),fogFarBase:cfg.fogFar,dayMix:1,environmentIntensity:.42});
 worldHemi.color.set(cfg.hemiSky==null?0xbfd9ff:cfg.hemiSky);worldHemi.groundColor.set(cfg.hemiGnd==null?0x2a2f3a:cfg.hemiGnd);worldSun.color.set(cfg.sunCol||0xfff3d6);
 document.body.classList.remove('entering'); document.body.classList.add('surfacing');
 surfPos.set(cfg.startX||0,0,cfg.startZ||0);  surfSimS=0;jumpHeight=0;jumpVelocity=0;surfGrounded=true;   if(!(S.flight?.launchActive||(typeof launchState!=='undefined'&&launchState)||(typeof lcPending!=='undefined'&&lcPending))){surfYaw=surfYawT=(cfg.startYaw==null?cfg.sunYaw+2.4:cfg.startYaw); surfPitch=surfPitchT=0.04;}


 var _st=document.getElementById('surfTitle'); if(_st)_st.textContent=cfg.name;
 document.body.classList.remove('surf-open'); var stg=document.getElementById('surfToggle'); if(stg){stg.textContent='Details ▾';stg.setAttribute('aria-expanded','false')}
 var gv=document.getElementById('surfGrav'); if(gv&&cfg.facts&&cfg.facts[0])gv.textContent='g = '+String(cfg.facts[0][1]).split(' —')[0];
 var _ss=document.getElementById('surfSub'); if(_ss)_ss.textContent='';
 var f=document.getElementById('surfFacts'); if(f)f.innerHTML='';
 var dl2=document.getElementById('surfDists'); if(dl2)dl2.innerHTML='';
 buildSurfaceSights(cfg);
 if(window.UniverseRealism)buildRealismBar(cfg);
 }},
 {name:'surface-finish',run(){
 surfFov=74; worldCamera.fov=74; worldCamera.updateProjectionMatrix();
 updateSurface(0);
 pruneSurfCache();
 }}];
 anticipateStaged('surface-teleport',_surfSteps,function(){return !_surfStarted||(S.view.surfaceActive&&S.view.currentSurf===cfg);});
}

var exitingSurface=false;


function prepExitFlight(){}

function restoreSurfMode(){if(S.view.mode==='surface'||S.view.mode==='launch'){S.view.mode=isSimulationEntry()?'launch':(surfReturnMode||'solar');document.querySelectorAll('.mode-btn').forEach(function(b){var _on=b.dataset.mode===S.view.mode;b.classList.toggle('active',_on);b.setAttribute('aria-pressed',_on?'true':'false')});if(typeof syncModesLabel==='function')syncModesLabel();}}
function exitSurface(opts){
 if(!S.view.surfaceActive||exitingSurface)return;





var _obsExitStripped=true;

 exitingSurface=true;
 if(S.flight.launchActive)exitLaunch();
 var cfg=S.view.currentSurf, reg=REG[lastSurfKey];
 skyReturnAll();


 S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open','entering');
 document.getElementById('atmoEntry')?.classList.remove('show');
 controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;restoreSurfMode();
 if(reg&&reg.ud){prepExitFlight(reg);inspectObject(reg.ud,focusDist(reg.ud));}
}


var diveTmp=null,solidBodies=null;function buildSolidBodies(){}function enforceBodyCollisions(){}

function updateSurface(dt){
 if(!S.view.currentSurf)return;
 surfCache[S.view.currentSurf.id]?.userData.regionalTiles?.update?.(worldCamera);
 const terrainLOD=surfCache[S.view.currentSurf.id]?.userData.terrainTiles;
 syncRegisteredSurfaceAtlas(S.view.currentSurf);




 const _regEntry=registeredSurfaceAtlasManifest?.bodies?.[S.view.currentSurf.id];
 const _regTex=surfCache[S.view.currentSurf.id]?.userData.registeredAtlasTexture;
 if(_regTex||!_regEntry?.groundAtlasFile)terrainLOD?.setAtlas?.(_regTex||skyRealObj(S.view.currentSurf.id)?.material?.map);
 surfCache[S.view.currentSurf.id]?.userData.terrainTiles?.update?.(worldCamera);
 surfSimS+=dt;
 var k=dampK(4.2,dt); surfYaw+=Math.atan2(Math.sin(surfYawT-surfYaw),Math.cos(surfYawT-surfYaw))*k;   surfPitch+=(surfPitchT-surfPitch)*k;
 var gNum=surfaceGravity(S.view.currentSurf.id)||9.80665;
 var prevTerrY=surfHeight(S.view.currentSurf,surfPos.x,surfPos.z),prevSurfX=surfPos.x,prevSurfZ=surfPos.z;
 if(walking&&!exitingSurface){
  var gR=Math.sqrt(Math.max(0.003,gNum)/9.80665);
  var sp=3.4*dt*gR; surfPos.x+=-Math.sin(surfYaw)*sp; surfPos.z+=-Math.cos(surfYaw)*sp; var L=surfPos.length(); if(L>230)surfPos.multiplyScalar(230/L);
  walkBobT=(walkBobT||0)+dt*(4+6*gR); walkBob=Math.sin(walkBobT)*0.09*Math.pow(9.80665/Math.max(0.003,gNum),0.25)}
 else walkBob=(walkBob||0)*Math.exp(-6.32*dt);
 if(!exitingSurface){

  var terrY=(surfPos.x===prevSurfX&&surfPos.z===prevSurfZ)?prevTerrY:surfHeight(S.view.currentSurf,surfPos.x,surfPos.z);
  if(S.view.currentSurf.kind!=='deck'&&surfGrounded&&prevTerrY-terrY>0.4){


   surfGrounded=false;jumpHeight=prevTerrY-terrY;jumpVelocity=0;
  }
  if(S.view.currentSurf.kind!=='deck'&&(!surfGrounded||jumpVelocity>0)){
   var step=window.UniverseRealism?UniverseRealism.jumpStep(gNum,jumpHeight,jumpVelocity,dt)
    :{h:Math.max(0,jumpHeight+jumpVelocity*dt-.5*gNum*dt*dt),v:jumpVelocity-gNum*dt,grounded:false};
   jumpHeight=step.h;jumpVelocity=step.v;surfGrounded=!!step.grounded;
   if(surfGrounded){jumpHeight=0;jumpVelocity=0}
  }
  var eyeY=terrY+1.7+(walkBob||0)+jumpHeight;
  if(window.UniverseRealism)eyeY=UniverseRealism.clampAltitude(terrY,eyeY);
  if(S.view.currentSurf.kind!=='deck'&&surfGrounded)eyeY=terrY+1.7+(walkBob||0);
  worldCamera.position.set(surfPos.x,eyeY,surfPos.z);
 }
 worldCamera.rotation.order='YXZ'; worldCamera.rotation.y=surfYaw; worldCamera.rotation.x=surfPitch; worldCamera.rotation.z=0;
 var grp=surfCache[S.view.currentSurf.id];
 if(grp&&grp.userData.drift)grp.userData.drift.forEach(function(s,i){s.position.x+=dt*(0.6+(i%3)*0.3); if(s.position.x>380)s.position.x=-380});




 if(grp&&grp.userData.sky&&grp.userData.sky.dome){grp.userData.sky.dome.position.copy(worldCamera.position);if(!S.flight.launchActive)grp.userData.sky.dome.visible=true;}

 if(S.view.currentSurf)updateSurfSky(S.view.currentSurf);
}
var lookDrag=null;



function lcCamGround(){return !(window.UniverseLaunchCam&&window.UniverseLaunchCam.mode&&window.UniverseLaunchCam.mode()!=='ground');}
renderer.domElement.addEventListener('pointerdown',function(e){if(S.view.surfaceActive&&lcCamGround()&&!lookDrag){lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY};try{renderer.domElement.setPointerCapture(e.pointerId)}catch(_){}}});
window.addEventListener('pointermove',function(e){if(lookDrag&&e.pointerId===lookDrag.id&&S.view.surfaceActive&&lcCamGround()){const dx=e.clientX-lookDrag.x,dy=e.clientY-lookDrag.y;if(Math.hypot(e.clientX-lookDrag.ox,e.clientY-lookDrag.oy)>2&&S.flight.launchActive){lcUserLookT=performance.now();lcPadUserLook=true;}surfYawT=surfYaw=Math.atan2(Math.sin(surfYaw-dx*.0075),Math.cos(surfYaw-dx*.0075));surfPitchT=surfPitch=Math.max(-1.25,Math.min(1.35,surfPitch-dy*.0075))  ;lookDrag.x=e.clientX;lookDrag.y=e.clientY;}});



var surfFov=74;
renderer.domElement.addEventListener('wheel',function(e){if(S.view.surfaceActive&&lcCamGround()){surfFov=Math.max(24,Math.min(90,surfFov+e.deltaY*0.03)); worldCamera.fov=surfFov; worldCamera.updateProjectionMatrix()}},{passive:true});













function destinationCraftCameraKind(f){
 if(f.eyeStop)return f.eyeStop==='observer'?'observer':(window.UniverseLaunchCam?.isDestinationExternal(f.eyeStop)||f.eyeStop==='dragon')?'chase':'cabin';
 if(f.cabinView)return 'cabin';
 if(f.chase||f.cleanDragonChase)return 'chase';
 return null;
}
function syncDestinationStopAliases(f){
 if(!f)return;
 const ext=window.UniverseLaunchCam?.isDestinationExternal(f.eyeStop)?f.eyeStop:'dragon';
 if(f.eyeOrbits?.[ext])f.cameraOrbit=f.eyeOrbits[ext];
 const cab=(f.cabinMode&&f.cabinOrbits?.[f.cabinMode])?f.cabinMode:(f.cabinOrbits?.[f.eyeStop]?f.eyeStop:'cabin');
 if(f.cabinOrbits?.[cab])f.cabinOrbit=f.cabinOrbits[cab];
}
function syncDestinationEyeStop(f){if(!f)return; f.eyeStop=f.cabinView?(f.cabinMode||'cabin'):(f.chase||f.cleanDragonChase)?(window.UniverseLaunchCam?.isDestinationExternal(f.eyeStop)?f.eyeStop:'dragon'):'observer';syncDestinationStopAliases(f);window.__destinationEyeStop=f.eyeStop;}
function destinationCraftCameraControl(f,kind){
 if(kind==='cabin'){
  const mode=f.cabinMode||(f.cabinOrbits?.[f.eyeStop]?f.eyeStop:'cabin');
  if(f.cabinOrbits?.[mode]){f.cabinOrbit=f.cabinOrbits[mode];return f.cabinOrbit;}
  return f.cabinOrbit||(f.cabinOrbit={yaw:0,pitch:0,zoom:1});
 }
 if(kind==='chase'){
  const stop=window.UniverseLaunchCam?.isDestinationExternal(f.eyeStop)?f.eyeStop:'dragon';
  if(f.eyeOrbits?.[stop]){f.cameraOrbit=f.eyeOrbits[stop];return f.cameraOrbit;}
  return f.cameraOrbit||(f.cameraOrbit={yaw:0,pitch:0,zoom:1});
 }
 return null;
}

function worldCameraKind(){
 const f=S.flight.physicalTransfer||S.flight.simOrbit;
 if(isObservation()&&(S.flight.simOrbit||observerTransit)&&!S.view.surfaceActive)return 'observer';
 if(S.view.surfaceActive||!f)return null;


 return destinationCraftCameraKind(f)||'observer';
}
function worldCameraControl(){
 const kind=worldCameraKind();if(!kind)return null;
 const f=S.flight.physicalTransfer||S.flight.simOrbit;
 if(isObservation()&&(S.flight.simOrbit||observerTransit))return observerCam;
 const craft=destinationCraftCameraControl(f,kind);if(craft)return craft;
 return f.lookOrbit||(f.lookOrbit={yaw:0,pitch:0,zoom:1});
}
function changeDestinationCameraZoom(factor){if(!(Number.isFinite(factor)&&factor>0))return;const c=worldCameraControl();if(!c)return;const lim=window.UniverseLaunchCam?UniverseLaunchCam.destinationZoomLimits(worldCameraKind()):[.65,20];if(!(Number.isFinite(c.zoom)&&c.zoom>0))c.zoom=1;c.zoom=Math.max(lim[0],Math.min(lim[1],c.zoom*factor));}
const dcPointers=new Map();let dcPinch=0;
window.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('button,input,select,a,summary,label'))return;if(!worldCameraControl())return;dcPointers.set(e.pointerId,[e.clientX,e.clientY]);try{renderer.domElement.setPointerCapture(e.pointerId);}catch{}if(dcPointers.size===2){const [a,b]=dcPointers.values();dcPinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
window.addEventListener('pointermove',e=>{const _kind=worldCameraKind(),c=worldCameraControl(),old=dcPointers.get(e.pointerId);if(!c||!old||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;dcPointers.set(e.pointerId,[e.clientX,e.clientY]);if(dcPointers.size===2){const [a,b]=dcPointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d>0&&dcPinch>0)changeDestinationCameraZoom(dcPinch/d);dcPinch=d;}else if(dcPointers.size===1){if(!Number.isFinite(c.yaw))c.yaw=0;if(!Number.isFinite(c.pitch))c.pitch=0;c.yaw=Math.atan2(Math.sin(c.yaw-(e.clientX-old[0])*.0075),Math.cos(c.yaw-(e.clientX-old[0])*.0075));   const _ps=_kind==='chase'?1:-1;const _pl=Math.PI;c.pitch=Math.max(-1.52,Math.min(1.52,c.pitch+_ps*(e.clientY-old[1])*.0075))  ;}});
for(const name of ['pointerup','pointercancel','lostpointercapture']){renderer.domElement.addEventListener(name,e=>{dcPointers.delete(e.pointerId);if(dcPointers.size<2)dcPinch=0;});window.addEventListener(name,e=>{dcPointers.delete(e.pointerId);if(dcPointers.size<2)dcPinch=0;});}
window.addEventListener('blur',()=>{dcPointers.clear();dcPinch=0;});
document.addEventListener('visibilitychange',()=>{if(document.hidden){dcPointers.clear();dcPinch=0;}});
renderer.domElement.addEventListener('wheel',e=>{if(worldCameraControl()){e.preventDefault();changeDestinationCameraZoom(Math.exp(e.deltaY*.001));}},{passive:false});
var pinchD=0;
renderer.domElement.addEventListener('touchmove',function(e){if(S.view.surfaceActive&&lcCamGround()&&e.touches.length===2){var dx=e.touches[0].clientX-e.touches[1].clientX,dy=e.touches[0].clientY-e.touches[1].clientY,d=Math.sqrt(dx*dx+dy*dy);
 if(pinchD>0){surfFov=Math.max(24,Math.min(90,surfFov+(pinchD-d)*0.05)); worldCamera.fov=surfFov; worldCamera.updateProjectionMatrix()}
 pinchD=d}},{passive:true});
renderer.domElement.addEventListener('touchend',function(){pinchD=0},{passive:true});
window.addEventListener('pointerup',function(e){if(!lookDrag||e.pointerId===lookDrag.id)lookDrag=null});
['pointercancel','lostpointercapture'].forEach(function(ev){window.addEventListener(ev,function(){lookDrag=null;pinchD=0;});});
renderer.domElement.addEventListener('touchcancel',function(){pinchD=0;lookDrag=null;},{passive:true});
var _se=document.getElementById('surfExit'); if(_se)_se.onclick=function(){exitSurface({continuous:true});};








function queueTravelStep(cb){S.flight.travelStep=cb;S.flight.travelAnim=1}
function clearTravelStep(){S.flight.travelStep=null;S.flight.travelAnim=null}
var simLocationId='earth', destState={from:'earth',to:null,mode:'orbit',orbitKm:null,travel:'fly'};


var observerTransit=null, observerCam={yaw:0,pitch:0,zoom:1};
function isObservation(){return window.__UNIVERSE_ENTRY_LOCK==='observation'||(window.UniverseEntry&&UniverseEntry.chosen==='observation')}
function isSimulationEntry(){return window.__UNIVERSE_ENTRY_LOCK==='simulation'||(window.UniverseEntry&&UniverseEntry.chosen==='simulation')}

var observerExactKm=function(){return null};

function surfaceGravity(id){
 var p=window.UniverseObserver?UniverseObserver.gravity(id,0):window.UniversePhysics?UniversePhysics.gravity(id,0):null;
 if(p)return p;
 var b=window.UniverseRealism&&UniverseRealism.BODIES[id];
 return b?b.gravity:null;
}























































var ECC_FALLBACK={};

var flightMarsElements={
 phobos:[9379.2292,0.01482891,25.857437,84.345414,321.985706,242.578691,1128.84475928,-0.4390243,0.8734489,0.445868,-0.055786,0.893359],
 deimos:[23458.2873,0.00037934,24.086943,81.707938,40.269581,0.605859,285.16188899,-0.01954447,0.03992997,0.413199,-0.037287,0.909877],
};
function moonOffsetKm(mr,ms){
 var id=mr.id||mr.mn.n.toLowerCase(),measured=window.UniverseEphemeris?.getInto?.(id==='moon'?'spice-moon':id,ms,_ephP);
 if(measured&&measured.length===3&&Number.isFinite(measured[0])&&Number.isFinite(measured[1])&&Number.isFinite(measured[2]))return [measured[0],measured[1],measured[2]];
 if(id==='moon')try{
  var gv=Astronomy.GeoVector('Moon',astroTimeTT((ms-J2000)/86400000),false);
  var y=gv.y*CEPS+gv.z*SEPS,z=-gv.y*SEPS+gv.z*CEPS;
  return [gv.x*AU_KM,z*AU_KM,-y*AU_KM];
 }catch(e){}





 var ef=ECC_FALLBACK[id]||flightMarsElements[id];
 if(ef){
  var ea=ef[0],ee=ef[1];
  var nd=(ms-J2000)/86400000,ndTT=nd+ttMinusClockSec(nd)/86400;
  var ndt=ndTT-9880.5;
  var nw=ef[4]*D2R,nom=ef[3]*D2R,nI=ef[2]*D2R;
  var ncw=Math.cos(nw),nsw=Math.sin(nw),nco=Math.cos(nom),nso=Math.sin(nom),
      nci=Math.cos(nI),nsi=Math.sin(nI);


  var nh=[nsi*nso,-nsi*nco,nci];
  var nsgn=(ef[9]*nh[0]+ef[10]*nh[1]+ef[11]*nh[2])<0?-1:1;


  var nM=(ef[5]+(ef[6]-nsgn*ef[7]-ef[8])*ndt)%360;
  if(nM<0)nM+=360; nM*=D2R;
  var nE=nM; for(var ni=0;ni<50;ni++){var ndE=-(nE-ee*Math.sin(nE)-nM)/(1-ee*Math.cos(nE));nE+=ndE;if(Math.abs(ndE)<1e-13)break}
  var nxp=ea*(Math.cos(nE)-ee),nyp=ea*Math.sqrt(1-ee*ee)*Math.sin(nE);
  var np=[(ncw*nco-nsw*nso*nci)*nxp+(-nsw*nco-ncw*nso*nci)*nyp,
          (ncw*nso+nsw*nco*nci)*nxp+(-nsw*nso+ncw*nco*nci)*nyp,
          (nsw*nsi)*nxp+(ncw*nsi)*nyp];



  var nrot=function(p,ax,ang){
   var c=Math.cos(ang),s=Math.sin(ang),d=ax[0]*p[0]+ax[1]*p[1]+ax[2]*p[2];
   return [p[0]*c+(ax[1]*p[2]-ax[2]*p[1])*s+ax[0]*d*(1-c),
           p[1]*c+(ax[2]*p[0]-ax[0]*p[2])*s+ax[1]*d*(1-c),
           p[2]*c+(ax[0]*p[1]-ax[1]*p[0])*s+ax[2]*d*(1-c)];};
  np=nrot(np,nh,ef[8]*ndt*D2R);
  np=nrot(np,[ef[9],ef[10],ef[11]],ef[7]*ndt*D2R);
  return [np[0],np[2],-np[1]];
 }
 var sp16=SURF_SPIN[id];
 if(sp16&&sp16.sync){
  var b16=surfBasis(id,ms);
  if(b16){var X16=b16.X;
   return [-mr.mn.dist*X16[0],
     -mr.mn.dist*(-X16[1]*SEPS+X16[2]*CEPS),
     -mr.mn.dist*(-X16[1]*CEPS-X16[2]*SEPS)];}
 }
 var angle=mr.phase+(ms-J2000)/86400000/mr.mn.per*Math.PI*2;
 return UScale.circularOffset(mr.mn.dist,angle,Math.asin(.18));
}
function addKm(a,b){return a&&b?a.map((n,i)=>n+b[i]):null;}
var _moonRecById=null,_moonRecByIdN=-1;
function moonRecById(id){

 if(_moonRecByIdN!==moonRecs.length){_moonRecById={};for(var i=0;i<moonRecs.length;i++)_moonRecById[moonRecs[i].id]=moonRecs[i];_moonRecByIdN=moonRecs.length;}
 return _moonRecById[id];}
function bodyPositionKm(id,ms){
 ms=ms==null?S.clock.simMs:ms;
 if(id==='sun')return[0,0,0];
 var rec=planetRecs[id];
 if(rec){var v=keplerAU(rec.el,(ms-J2000)/86400000);return[v.x*AU_KM,v.y*AU_KM,v.z*AU_KM]}
 var mr=moonRecById(id);
 if(mr)return addKm(bodyPositionKm(mr.mn.p,ms),moonOffsetKm(mr,ms));


 if(Object.prototype.hasOwnProperty.call(ASTRO_BODY,id)){
  var sp=window.UniverseEphemeris?.getInto?.('spice-'+id,ms,_ephP);
  if(sp)return [sp[0],sp[1],sp[2]];
  var hv=astroAU(ASTRO_BODY[id],(ms-J2000)/86400000);
  if(hv)return [hv.x*AU_KM,hv.y*AU_KM,hv.z*AU_KM];
 }
 if(id==='phobos'||id==='deimos')
  return addKm(bodyPositionKm('mars',ms),moonOffsetKm({id:id},ms));
 var cr=craftData(id);
 if(cr){
  var d=(ms-J2000)/86400000;
  if(cr.kind==='earth'){
   var sgpRec=SGP.recs[id];
   if(sgpRec&&typeof satellite!=='undefined'){
    try{var pv=satellite.propagate(sgpRec,new Date(ms));
     if(pv&&pv.position){var ep=bodyPositionKm('earth',ms);
      return[ep[0]+pv.position.x,ep[1]-pv.position.y*0.397777+pv.position.z*0.917482,ep[2]-pv.position.y*0.917482-pv.position.z*0.397777];  }}catch(e){}
   }
   var ep2=bodyPositionKm('earth',ms),a=(d/(cr.perMin/1440))*Math.PI*2+(id==='hubble'?2.1:0);
   return addKm(ep2,UScale.circularOffset(cr.orbKm,a,Math.asin(.42)));
  }
  if(cr.kind==='l2'){var e3=bodyPositionKm('earth',ms),len=Math.hypot(e3[0],e3[1],e3[2])||1;
   return[e3[0]+e3[0]/len*1500000,e3[1]+e3[1]/len*1500000,e3[2]+e3[2]/len*1500000]}
  if(cr.kind==='sunorbit'){var pv2=keplerAU({a:cr.a,e:cr.e,I:8,L:40,lp:280,om:100,period:cr.period},d);
   return[pv2.x*AU_KM,pv2.y*AU_KM,pv2.z*AU_KM]}
  if(cr.kind==='jupiter'){var jp=bodyPositionKm('jupiter',ms),ja=(d/cr.per)*Math.PI*2;
   return addKm(jp,UScale.circularOffset(75692,ja,Math.asin(.33)))}
  if(cr.kind==='mars'||cr.kind==='marsorbit'){var mp=bodyPositionKm('mars',ms);
   if(cr.kind==='mars')return mp;
   var ma=((id==='maven'?1.9:id==='odyssey'?4.0:0)+(d/(cr.perH/24))*Math.PI*2);
   return addKm(mp,UScale.circularOffset(cr.orbKm,ma,Math.asin(.85)))}
  if(cr.kind==='cruise'){
   var p0=keplerAU(planetRecs.earth.el,(Date.parse(cr.launchDate)-J2000)/86400000);
   var targetEl=planetRecs[cr.target==='jupiterL4'?'jupiter':cr.target].el;
   var p1=keplerAU(targetEl,(Date.parse(cr.arrivalDate)-J2000)/86400000);
   var f=Math.max(0,Math.min(1,(ms-Date.parse(cr.launchDate))/(Date.parse(cr.arrivalDate)-Date.parse(cr.launchDate))));
   return[(p0.x+(p1.x-p0.x)*f)*AU_KM,(p0.y+(p1.y-p0.y)*f)*AU_KM,(p0.z+(p1.z-p0.z)*f)*AU_KM];
  }
  if(cr.kind==='escape'){var measured=voyagerVector(id,ms);if(measured)return measured;var au=craftAU(cr,d),dir=dirvOf(cr,ms);
   return[dir.x*au*AU_KM,dir.y*au*AU_KM,dir.z*au*AU_KM]}
 }
 if(id==='halley'){var hv=keplerAU(HALLEY,(ms-J2000)/86400000);return[hv.x*AU_KM,hv.y*AU_KM,hv.z*AU_KM]}
 return null;
}



function bodyPositionKmInto(id,ms,out){
 ms=ms==null?S.clock.simMs:ms;
 if(id==='sun'){out[0]=0;out[1]=0;out[2]=0;return out;}
 var rec=planetRecs[id];
 if(rec){var v=keplerAU(rec.el,(ms-J2000)/86400000);
  out[0]=v.x*AU_KM;out[1]=v.y*AU_KM;out[2]=v.z*AU_KM;return out;}
 var fresh=bodyPositionKm(id,ms);if(!fresh)return null;
 out[0]=fresh[0];out[1]=fresh[1];out[2]=fresh[2];return out;
}
function positionSource(id){
 if(id==='sun')return'origin';
 if(planetRecs[id]||Object.prototype.hasOwnProperty.call(ASTRO_BODY,id))return'ephemeris';
 if(id==='phobos'||id==='deimos')return window.UniverseEphemeris?.get(id,S.clock.simMs)?'cached ephemeris':'eccentric Kepler orbit';
 if(id==='moon')return'lunar vector';
 if(moonRecs.some(function(x){return x.mn.n.toLowerCase()===id}))
  return window.UniverseEphemeris&&UniverseEphemeris.get(id,S.clock.simMs)?'cached ephemeris':'eccentric Kepler orbit';
 if(id==='iss'||id==='hubble')return SGP.recs[id]?'SGP4 TLE':'mean orbit';
 if(voyagerVector(id,S.clock.simMs))return'NASA/JPL Horizons cached vector';
 if(craftData(id))return'calculated position (reference data — no 3D model)';
 return'mean separation';
}
function currentSeparation(from,to){
 var R=window.UniverseRealism,pf=bodyPositionKm(from),pt=bodyPositionKm(to);
 if(pf&&pt)return{km:R.separationKm(from,to,(function(){var o={};o[from]=pf;o[to]=pt;return o})()),
  source:positionSource(from)+' / '+positionSource(to),fromPos:pf,toPos:pt};
 return{km:R.separationKm(from,to),source:'mean separation',fromPos:pf,toPos:pt};
}

var buildRealismBar=function(){};


function fmtOrbitPeriod(sec){
 if(sec==null)return'—';
 if(sec<7200)return(sec/60).toFixed(1)+' min';
 if(sec<172800)return(sec/3600).toFixed(1)+' h';
 if(sec<31557600)return(sec/86400).toFixed(1)+' d';
 return(sec/31557600).toFixed(1)+' yr';
}
function orbitReadoutText(id,state){



 var alt=fmtKm(Math.max(0,state.altitudeKm))+(state.rendezvous?' above target':' altitude');
 var vel=(state.velocityKmS==null?'—':state.velocityKmS.toFixed(state.velocityKmS<1?3:2)+' km/s');
 var per=fmtOrbitPeriod(state.periodSec);
 var g='g '+(state.gravityMps2==null?'—':state.gravityMps2.toPrecision(3)+' m/s²');
 return state.rendezvous
  ? alt+' · parent-orbit speed '+vel+' · period '+per+' · '+g+' ('+(state.dynamics||'parent gravity')+')'
  : alt+' · circular speed '+vel+' · period '+per+' · '+g;
}
function syncOrbitInputs(range,num,state){
 if(!range||!num)return;
 range.min=Math.log10(state.minKm);range.max=Math.log10(state.maxKm);
 range.value=Math.log10(state.distanceKm);
 num.min=state.minKm;num.max=state.maxKm;
 num.value=state.distanceKm<10?state.distanceKm.toFixed(3):Math.round(state.distanceKm);
}
function dynamicsRadiusFor(id){
 var p=bodyPositionKm(id);if(!p)return null;
 var b=window.UniverseRealism.BODIES[id];
 if(b.dynamicsParent==='earth'||b.dynamicsParent==='mars'||b.dynamicsParent==='jupiter'){
  var parent=bodyPositionKm(b.dynamicsParent);
  if(parent)return Math.hypot(p[0]-parent[0],p[1]-parent[1],p[2]-parent[2]);
 }
 return Math.hypot(p[0],p[1],p[2]);
}
function makeOrbitState(id,km){
 return window.UniverseRealism.orbitState(id,km,{dynamicsRadiusKm:dynamicsRadiusFor(id)});
}







var UniverseResidency=(function(){
 function angularDeg(radiusM,distanceM){var r=Math.max(0,Number(radiusM)||0),d=Math.max(1,Number(distanceM)||Infinity);return 2*Math.atan(r/d)*180/Math.PI;}
 function decision(o){o=o||{};if(o.pinned)return'admit';var deg=angularDeg(o.radiusM,o.distanceM);
  var admitDeg=Number.isFinite(o.admitDeg)?o.admitDeg:0.02,evictDeg=Number.isFinite(o.evictDeg)?o.evictDeg:0.005;
  if(o.resident)return deg<evictDeg?'evict':'keep';
  return deg>=admitDeg?'admit':'defer';}
 function resetAudit(counts){counts=counts||{};var keys=['programs','textures','geometries','materials','destinationBodies','depthProxies'];
  return {bounded:keys.every(function(k){return !Number.isFinite(counts[k])||counts[k]>=0;}),counts:counts};}
 return {angularDeg:angularDeg,decision:decision,resetAudit:resetAudit};
})();
if(typeof window!=='undefined')window.UniverseResidency=UniverseResidency;





var destinationStars=null;
var destinationReturnModel=null,destinationReturnLoad=null,destinationLanderModel=null,destinationDragonX=null,destinationDragonXLoad=null;

let lastCockpitObservation=-Infinity,lastCockpitFlight=null;











async function waitHeavyWindow(kind){
 if(typeof heavyWindow==='undefined'||!heavyWindow)return;
 var recorded=false,waitStarted=Date.now();
 while(!heavyWindow.acquire(kind)){
  if(!recorded){recorded=true;try{window.UniverseFlightRecorder?.event('anticipation',{action:'defer-heavy-load',kind:kind,holder:heavyWindow.holder()},true);}catch(e){}}






  if(Date.now()-waitStarted>660000){
   try{window.UniverseFlightRecorder?.event('anticipation',{action:'heavy-gate-escape',kind:kind,holder:heavyWindow.holder(),waitedMs:Date.now()-waitStarted},true);}catch(e){}
   return;
  }
  await new Promise(function(r){setTimeout(r,2500);});
 }
}
function heavyHeartbeat(kind){
 if(typeof heavyWindow==='undefined'||!heavyWindow||!heavyWindow.touch)return null;
 return setInterval(function(){heavyWindow.touch(kind);},30000);
}
function releaseHeavyWindow(kind){
 try{if(typeof programSample==='function')programSample(kind);}catch(e){}


 if(typeof heavyWindow!=='undefined'&&heavyWindow)heavyWindow.release(kind);

 try{window.UniverseRuntime?.pumpTextures?.();}catch(e){}
}






async function waitHeavyDecision(kind,label){
 if(!window.UniverseAnticipate||typeof anticipateState!=='function'||!constrainedDevice())return true;
 var started=Date.now(),recorded=false;
 for(;;){
  var d=UniverseAnticipate.heavyLoadDecision(anticipateState(),kind);
  if(d.allow)return true;
  if(!recorded){recorded=true;try{window.UniverseFlightRecorder?.event('anticipation',{action:'defer-heavy-decision',kind:kind,label:label||kind,reason:d.reason,level:d.level},true);}catch(e){}}
  if(Date.now()-started>120000){
   try{window.UniverseFlightRecorder?.event('anticipation',{action:'heavy-decision-escape',kind:kind,label:label||kind,reason:d.reason,level:d.level,waitedMs:Date.now()-started},true);}catch(e){}
   return false;
  }
  await new Promise(function(r){setTimeout(r,d.retryMs||2500);});
 }
}
async function prepareCleanDragon(progress){
 if(destinationReturnModel)return destinationReturnModel;







 try{const _flown=(typeof lcSurf==='function'?lcSurf():null)?.model?.flownCapsule?.();
  if(_flown){destinationReturnModel=_flown;try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'ready',flown:true,loadMs:0},true);}catch(e){}return _flown;}}catch(e){console.warn('Flown capsule unavailable',e.message);}
 if(!destinationReturnLoad){
  const started=performance.now();
  try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'loading'},true);}catch(e){}
  destinationReturnLoad=(async()=>{
  await waitHeavyDecision('capsule','capsule-parse');
  await waitHeavyWindow('capsule-preload');
  var heartbeat=heavyHeartbeat('capsule-preload');
  try{
   const params=new URLSearchParams(location.search),candidate=params.has('destinationqa')&&params.get('dragonqa')==='extract';
   if(!await LunxAssets.approvedDragonExtract(candidate))throw Error('Verified original Dragon assembly unavailable');
   return await LunxModel.loadPhysicalReturn(THREE,LunxAssets.DRAGON_SOURCE.isolated,progress);
  }finally{if(heartbeat)clearInterval(heartbeat);releaseHeavyWindow('capsule-preload');}
 })().then(m=>{window.UniverseCinematic?.tuneVehicleSampling(renderer,m.group);destinationReturnModel=m;try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'ready',loadMs:Math.round(performance.now()-started)},true);}catch(e){}return m;}).catch(e=>{try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'failed',loadMs:Math.round(performance.now()-started),error:String(e?.message||e)},true);}catch(_){}throw e;}).finally(()=>destinationReturnLoad=null);
 }
 return destinationReturnLoad;
}




var vehicleDestinationCompile={'dragon-x':{state:'idle',objects:0},lander:{state:'idle',objects:0}};




var destinationDepthProxies=[],destinationDepthKeys=new Set();
var _compileDecisionSince={};
function compileVehicleForDestination(kind,getModel,shouldContinue){
 var state=vehicleDestinationCompile[kind];
 if(!state||state.state==='building'||state.state==='ready')return false;
 var model=getModel&&getModel();if(!model||!model.group)return false;
 if(shouldContinue&&!shouldContinue())return false;




 if(window.UniverseAnticipate&&typeof anticipateState==='function'&&constrainedDevice()){
  var _cd=UniverseAnticipate.heavyLoadDecision(anticipateState(),'compile');
  if(!_cd.allow){
   var _since=_compileDecisionSince[kind]||(_compileDecisionSince[kind]=Date.now());
   if(Date.now()-_since<=120000){
    if(!_compileDecisionSince[kind+'-recorded']){_compileDecisionSince[kind+'-recorded']=true;
     try{window.UniverseFlightRecorder?.event('anticipation',{action:'defer-heavy-decision',kind:'compile',label:kind+'-compile',reason:_cd.reason,level:_cd.level},true);}catch(e){}}
    setTimeout(function(){compileVehicleForDestination(kind,getModel,shouldContinue);},_cd.retryMs||2500);return false;
   }
   try{window.UniverseFlightRecorder?.event('anticipation',{action:'heavy-decision-escape',kind:'compile',label:kind+'-compile',reason:_cd.reason,level:_cd.level,waitedMs:Date.now()-_since},true);}catch(e){}
  }
  delete _compileDecisionSince[kind];delete _compileDecisionSince[kind+'-recorded'];
 }
 if(heavyWindow&&!heavyWindow.acquire(kind+'-compile')){
  setTimeout(function(){compileVehicleForDestination(kind,getModel,shouldContinue);},2500);return false;
 }
 ensureWorldScene();
 var group=model.group;
 if(!model.inPlace&&group.parent!==worldRoot)worldAdd(group,'destination');
 var seenKeys=new Set(),objects=[];
 walk98(group,function(o){
  if(!(o.isMesh||o.isPoints||o.isSprite)||!o.material||!o.geometry)return;
  var mats=Array.isArray(o.material)?o.material:[o.material];
  var key=mats.map(function(m){return window.UniverseRuntime?.shaderProgramKey?UniverseRuntime.shaderProgramKey(o,m):m.type;}).join('+');
  if(!seenKeys.has(key)){seenKeys.add(key);objects.push(o);}
 });




 var depthProxies=window.UniverseRuntime?.shadowDepthProxies
  ?UniverseRuntime.shadowDepthProxies(THREE,group,renderer.shadowMap?.type,destinationDepthKeys)
  :[];
 destinationDepthProxies.push(...depthProxies);
 var programsBefore=renderer.info?.programs?.length??null,startedAt=performance.now(),compiled=0,depthCompiled=0,settled=false;
 vehicleDestinationCompile[kind]={state:'building',objects:objects.length,depthObjects:depthProxies.length};
 try{window.UniverseFlightRecorder?.event(kind+'-compile',{state:'building',objects:objects.length,depthObjects:depthProxies.length,programsBefore:programsBefore},true);}catch(e){}
 function finish(stateName){
  if(settled)return;settled=true;
  vehicleDestinationCompile[kind]={state:stateName,objects:objects.length,compiled:compiled,depthObjects:depthProxies.length,depthCompiled:depthCompiled};
  releaseHeavyWindow(kind+'-compile');
  try{window.UniverseFlightRecorder?.event(kind+'-compile',{state:stateName,objects:objects.length,compiled:compiled,depthObjects:depthProxies.length,depthCompiled:depthCompiled,programsBefore:programsBefore,programsAfter:renderer.info?.programs?.length??null,buildMs:Math.round(performance.now()-startedAt)},true);}catch(e){}
 }
 var steps=[];
 for(var i=0;i<objects.length;i+=2){
  (function(chunk,idx){steps.push({name:kind+'-compile-chunk-'+idx,run(){
   if(heavyWindow&&heavyWindow.touch)heavyWindow.touch(kind+'-compile');
   ensureWorldScene();var _mask157=worldCamera.layers.mask;worldCamera.layers.mask=1;
    try{
    for(const obj of chunk){try{
     var _async98=renderer.compileAsync&&renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile');
     walk98(obj,function(_n){if(!_n.material||!_n.geometry)return;
      if(_async98)renderer.compileAsync(_n,worldCamera,worldScene).catch(()=>{});
      else if(renderer.compile)renderer.compile(_n,worldCamera,worldScene);});
     compiled++;
    }catch(e){}}
   }finally{worldCamera.layers.mask=_mask157;}
   programSample(kind+'-compile');
  }});})(objects.slice(i,i+2),i/2);
 }






 for(var di2=0;di2<depthProxies.length;di2+=2){
  (function(chunk,idx){steps.push({name:kind+'-depth-compile-chunk-'+idx,run(){
   if(heavyWindow&&heavyWindow.touch)heavyWindow.touch(kind+'-compile');
   ensureWorldScene();var _mask157=worldCamera.layers.mask;worldCamera.layers.mask=1;
   var oldRT=renderer.getRenderTarget?renderer.getRenderTarget():null,rt=null;
   try{
    if(renderer.setRenderTarget&&THREE.WebGLRenderTarget){rt=new THREE.WebGLRenderTarget(4,4);renderer.setRenderTarget(rt);}
    for(const obj of chunk){try{
     if(renderer.compile)walk98(obj,function(_n){if(_n.material&&_n.geometry)renderer.compile(_n,worldCamera,worldScene);});
     depthCompiled++;
    }catch(e){}}
   }finally{
    if(rt){try{renderer.setRenderTarget(oldRT);}catch(e){}rt.dispose();}
    worldCamera.layers.mask=_mask157;
   }
   programSample(kind+'-depth-compile');
  }});})(depthProxies.slice(di2,di2+2),di2/2);
 }
 steps.push({name:kind+'-compile-done',run(){finish('ready');}});
 anticipateStaged(kind+'-compile',steps,shouldContinue||function(){return true;},
  function(){finish('aborted');});
 return true;
}










function compileDragonXForDestination(){
 return compileVehicleForDestination('dragon-x',function(){return destinationDragonX;},
  function(){return !!destinationDragonX;});
}
function ensureDestinationLander(){
 if(!destinationLanderModel){
  var terrainApi=window.UniverseDescentVisual;if(!terrainApi)return null;
  destinationLanderModel=terrainApi.makeLander(THREE);
  ensureWorldScene();worldAdd(destinationLanderModel.group,'destination');
  destinationLanderModel.group.visible=false;
 }
 compileVehicleForDestination('lander',function(){return destinationLanderModel;},
  function(){return !!destinationLanderModel;});
 return destinationLanderModel;
}
function ensureCapsuleChase(f,btn,attempt=0){
 if(!f)return;
 f.capsuleChaseWanted=true;
 if(destinationReturnModel){f.chase=true;if(!f._cabinDesiredMode&&typeof syncDestinationEyeStop==="function")syncDestinationEyeStop(f);  if(btn)btn.textContent='Return to observer';return;}




 if(window.UniverseAnticipate&&typeof anticipateState==='function'&&window.UniverseRuntime?.constrained  &&!destinationReturnLoad&&!(typeof lcSurf==='function'&&lcSurf()?.model?.flownCapsule)){
  const d=UniverseAnticipate.heavyLoadDecision(anticipateState({phase:'departure'}),'capsule');
  if(!d.allow&&attempt<24){
   try{window.UniverseFlightRecorder?.event('anticipation',{action:'defer-capsule-chase-load',reason:d.reason,level:d.level,attempt},true);}catch(e){}
   if(btn)btn.textContent='Dragon when safe…';
   setTimeout(()=>{if(S.flight.physicalTransfer===f&&f.capsuleChaseWanted)ensureCapsuleChase(f,btn,attempt+1);},d.retryMs||2500);
   return;
  }
 }
 if(btn){btn.disabled=true;btn.textContent='Loading V60…';}
 prepareCleanDragon(p=>{if(btn&&S.flight.physicalTransfer===f&&p.total)btn.textContent='V60 '+Math.round(100*p.done/p.total)+'%';})
  .then(()=>{if(S.flight.physicalTransfer===f&&f.capsuleChaseWanted){f.chase=true;if(!f._cabinDesiredMode&&typeof syncDestinationEyeStop==="function")syncDestinationEyeStop(f);  if(btn)btn.textContent='Return to observer';}})
  .catch(e=>{console.warn('Original orbital return model unavailable:',e.message);
   if(S.flight.physicalTransfer===f&&f.capsuleChaseWanted&&attempt<3){if(btn)btn.textContent='Retrying Dragon…';setTimeout(()=>ensureCapsuleChase(f,btn,attempt+1),2000);}
   else if(btn&&S.flight.physicalTransfer===f)btn.textContent='Retry original Dragon';})
  .finally(()=>{if(btn&&S.flight.physicalTransfer===f)btn.disabled=false;});
}
async function prepareDragonX(progress){if(destinationDragonX){compileDragonXForDestination();return destinationDragonX;}if(!destinationDragonXLoad)destinationDragonXLoad=(async()=>{await waitHeavyDecision('heavy','dragon-x-parse');await waitHeavyWindow('dragon-x-load');  var heartbeat=heavyHeartbeat('dragon-x-load');try{if(!await LunxAssets.approvedDragonExtract())throw Error('Verified original Dragon assembly unavailable');return await LunxModel.loadDragonX(THREE,LunxAssets.DRAGON_SOURCE.isolated,progress);}finally{if(heartbeat)clearInterval(heartbeat);releaseHeavyWindow('dragon-x-load');}})().then(m=>{destinationDragonX=m;compileDragonXForDestination();return m;}).finally(()=>destinationDragonXLoad=null);return destinationDragonXLoad;}

var destinationCloseTerrain=new Map(),destinationPhotoLoads=new Map();
var destinationMeshes=new Map(),destinationAtmospheres=new Map(),destinationRelief=new Map();
var destinationReliefAccess=new Map();var DEST_RELIEF_TTL_MS=15*60*1000;
function touchDestinationRelief(id){var now=Date.now();if(now-(destinationReliefAccess.get(id)||0)>30000)destinationReliefAccess.set(id,now);}
var destinationPruneAt=0;function destinationCacheCap(){return constrainedDevice()?4:12;}

async function prepareDestinationRelief(id){
 if(!['earth','moon','mars'].includes(id))return null;
 if(destinationRelief.has(id)){touchDestinationRelief(id);return destinationRelief.get(id);}






 const promise=(async()=>{





  if(window.UniverseRuntime?.mobile){
   var _reliefWait=Date.now();
   for(;;){
    var _rh=window.__heavyHolder?window.__heavyHolder():null;
    var _re=0;try{_re=window.__evictionPending?window.__evictionPending():0;}catch(e){}
    if(!((_rh&&_rh!=='destination-building')||_re>0))break;
    if(Date.now()-_reliefWait>120000){try{window.UniverseFlightRecorder?.event('anticipation',{action:'destination-relief-escape',id:id,holder:_rh,evictionPending:_re},true);}catch(e){}break;}
    await new Promise(r=>setTimeout(r,500));
   }
  }
  return loadGlobalDem(id);
 })().then(async d=>{
  if(!d)throw Error('Measured global terrain unavailable: '+id);
  const src=skyRealObj(id),b=UniverseRealism.BODIES[id],base=skyMeshGeoR(src,id);
  const _rseg=constrainedDevice()?360:720;const g=new THREE.SphereGeometry(base,_rseg,_rseg/2),p=g.attributes.position;








  if(!window.__reliefTopology||window.__reliefTopology.seg!==_rseg)window.__reliefTopology={seg:_rseg,uv:g.attributes.uv,index:g.index};
  else{g.setAttribute('uv',window.__reliefTopology.uv);g.setIndex(window.__reliefTopology.index);}
  const uv=g.attributes.uv;




  const yieldFrame=async()=>{var _yw=Date.now();while(typeof terminalOrAscent==='function'&&terminalOrAscent()){if(Date.now()-_yw>180000){try{window.UniverseFlightRecorder?.event('anticipation',{action:'destination-relief-terminal-escape',id:id,waitedMs:Date.now()-_yw},true);}catch(e){}break;}await new Promise(r=>setTimeout(r,250));}await new Promise(r=>setTimeout(r,0));};
  const chunked=window.UniverseAnticipate?.runChunked;
  const runChunks=async(total,fn)=>{if(chunked)await chunked(total,16384,fn,yieldFrame);else fn(0,total);};
  await runChunks(p.count,(start,end)=>{
   for(let i=start;i<end;i++){
    const lat=(uv.getY(i)-.5)*180,lon=uv.getX(i)*360-180,h=UniverseRealism.sampleGlobalDem(d,lat,lon);
    if(!Number.isFinite(h))throw Error('Invalid surveyed height');
    const v=new THREE.Vector3().fromBufferAttribute(p,i).normalize();
    const eq=b.equatorialRadiusKm||b.radiusKm,pol=b.polarRadiusKm||b.radiusKm;
    const r=1/Math.sqrt((v.x*v.x+v.z*v.z)/(eq*eq)+v.y*v.y/(pol*pol));
    v.multiplyScalar((r+(id==='earth'?Math.max(0,h):h)/1000)*base/b.radiusKm);
    p.setXYZ(i,v.x,v.y,v.z);
   }
  });
  p.needsUpdate=true;


  const index=g.index,normal=g.attributes.normal;
  for(let i=0;i<normal.count;i++)normal.setXYZ(i,0,0,0);
  const faceCount=index?index.count/3:0;
  if(faceCount){
   const a=new THREE.Vector3(),bb=new THREE.Vector3(),c=new THREE.Vector3(),cb=new THREE.Vector3(),ab=new THREE.Vector3();
   await runChunks(faceCount,(start,end)=>{
    for(let f=start;f<end;f++){
     const ia=index.getX(f*3),ib=index.getX(f*3+1),ic=index.getX(f*3+2);
     a.fromBufferAttribute(p,ia);bb.fromBufferAttribute(p,ib);c.fromBufferAttribute(p,ic);
     cb.subVectors(c,bb);ab.subVectors(a,bb);cb.cross(ab);
     for(const ix of [ia,ib,ic])normal.setXYZ(ix,normal.getX(ix)+cb.x,normal.getY(ix)+cb.y,normal.getZ(ix)+cb.z);
    }
   });
   await runChunks(normal.count,(start,end)=>{
    const v=new THREE.Vector3();
    for(let i=start;i<end;i++){v.fromBufferAttribute(normal,i).normalize();normal.setXYZ(i,v.x,v.y,v.z);}
   });
  }else g.computeVertexNormals();
  normal.needsUpdate=true;
  let maxR=0;
  await runChunks(p.count,(start,end)=>{
   for(let i=start;i<end;i++){const r=Math.hypot(p.getX(i),p.getY(i),p.getZ(i));if(r>maxR)maxR=r;}
  });
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,0),maxR);
  try{window.UniverseFlightRecorder?.event('destination-relief',{id,chunked:true,vertices:p.count},true);}catch(e){}
  return {geometry:g,source:d.source||id+' global surveyed DEM',width:d.width,height:d.height};
 }).catch(e=>{destinationRelief.delete(id);console.warn(e.message);return null});
 destinationRelief.set(id,promise);touchDestinationRelief(id);promise.then(t=>{if(t)destinationReliefAccess.set(id,Date.now());});return promise;
}
var destinationTerrainReady=new Map();





let cloudAtlasPromise=null,cloudAtlasRetryAt=0,cloudAtlasState={status:'base 2K',width:2048,source:'archived Solar System Scope cloud map'};
function prepareEarthCloudAtlas(){
 if(cloudAtlasPromise)return cloudAtlasPromise;
 if(performance.now()<cloudAtlasRetryAt)return Promise.resolve(null);
 cloudAtlasPromise=(async()=>{
  try{
   const response=await fetchBounded89('assets/tex/hires/earth-clouds.json');if(!response.ok)throw Error('Archived cloud atlas not yet installed');
   const meta=await response.json();
   const limit=Math.min(4096,window.UniverseRuntime?UniverseRuntime.effectiveTextureLimit({renderer}):Math.min(renderer.capabilities?.maxTextureSize||8192,/iPhone|iPad|Android/i.test(navigator.userAgent)?4096:8192)),item=meta.images?.[limit>=8192?'8192':'4096'];  if(!item||item.width>limit)throw Error('Device cloud texture limit');
   const tex=await UniverseRuntime.queueTexture(()=>new Promise((ok,bad)=>loader.load('assets/tex/hires/'+item.file,ok,undefined,bad)),UniverseRuntime.BASE_TEX_PRIORITY.essential,{key:'cloud-atlas:'+item.file,disposeLate:t=>t.dispose?.()}  );
   if(tex.image.width!==item.width||tex.image.height!==item.height){tex.dispose();throw Error('Incorrect cloud dimensions');}
   tex.colorSpace=THREE.NoColorSpace;tex.anisotropy=governorAnisotropy(16);tex.needsUpdate=true;window.LunxAssets?.releaseOrdinary192?.(tex,'assets/tex/hires/'+item.file);
   const cloud=planetRecs.earth?.clouds,mat=cloud?.material;if(mat){await new Promise(function(done){window.UniverseQueueTextureUpload(tex,function(){var old=mat.alphaMap;mat.alphaMap=tex;mat.needsUpdate=true;cloud.visible=true;if(old&&old!==tex)releaseSharedTexture(old,'globe:earth-clouds');done();},{onSettle:function(){done();}});  });}



   try{window.__cloudAtlasAssigners?.forEach(fn=>fn(tex));}catch(e){}
   cloudAtlasState={status:'archived satellite-derived',width:item.width,height:item.height,source:meta.attribution,retrievedAt:meta.retrievedAt,httpLastModified:meta.httpLastModified,weatherPolicy:meta.weatherPolicy};
   return tex;
  }catch(e){cloudAtlasRetryAt=performance.now()+60000;cloudAtlasPromise=null;cloudAtlasState={...cloudAtlasState,status:'base 2K; high-resolution archive unavailable'};return null;}
 })();return cloudAtlasPromise;
}
window.UniverseCloudAtlas={prepare:prepareEarthCloudAtlas,report:()=>{const mat=planetRecs.earth?.clouds?.material,cont=(typeof lcSurf==='function'?lcSurf():null)?.continuous;return {...cloudAtlasState,actualWidth:mat?.alphaMap?.image?.width||0,earthGroupWidth:cont?.clouds?.material?.alphaMap?.image?.width||0,earthGroupVisible:!!cont?.clouds?.visible};}};
let marsTiles=null,marsStageVisual=null;
let destinationDetail=null,destinationDetailManifest=null;const destinationNearBand=new Map();function destinationNear(id,altKm){const was=destinationNearBand.get(id)===true;const near=was?altKm<3200:altKm<2500;destinationNearBand.set(id,near);return near;}











var _earthKm=[0,0,0],_earthCentreM=[0,0,0],_earthCentreV=null,_earthCanonicalQ=null,_earthBasisQ=null,_earthProxy=null,_earthQ=new THREE.Quaternion(),_earthV=new THREE.Vector3(),_earthNestedObj=[],_earthNestedVis=[];
function earthCont(){return (typeof lcSurf==='function'?lcSurf():null)?.continuous||null;}
function earthGroupReady(){const c=earthCont();return !!(c?.ready&&c.group&&typeof isSimulationEntry==='function'&&isSimulationEntry());}
function driveEarthGroup(view){
 const cont=earthCont();
 if(!cont?.ready||!cont.group||!(typeof isSimulationEntry==='function'&&isSimulationEntry()))return false;
 if(destinationMeshes?.get?.('earth'))evictDestination('earth');
 const da=destinationAtmospheres?.get?.('earth');
 if(da){da.mesh.removeFromParent();queueDispose(da.mesh.geometry);queueDispose(da.mesh.material?.uniforms?.opticalDepth?.value);queueDispose(da.mesh.material);destinationAtmospheres.delete('earth');if(typeof destinationPrebuilt!=='undefined')destinationPrebuilt.delete('earth');}
 const pm=physicalBodyInto('earth',S.clock.simMs,_pbScratch);if(!pm)return false;
 const proj=[pm[0]-_destOriginM[0],pm[1]-_destOriginM[1],pm[2]-_destOriginM[2]];
 const rangeKm=Math.hypot(proj[0],proj[1],proj[2])/1000,altKm=rangeKm-(UniverseRealism.BODIES.earth.equatorialRadiusKm||UniverseRealism.BODIES.earth.radiusKm);
 cont.tilesHeld=true;cont.updateAltitude(Math.max(0,altKm*1000),S.clock.simMs);
 if(!_earthBasisQ){const b=UniverseContinuousEarth.tangentBasis();_earthBasisQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...b.east),new THREE.Vector3(...b.up),new THREE.Vector3(...b.south)));}
 const q=(view.id==='earth'&&view.bodyQuaternion)?_earthQ.copy(view.bodyQuaternion):canonicalBodyOrientation('earth',S.clock.simMs,_earthQ);
 if(!q)return false;
 _earthCentreM[0]=pm[0];_earthCentreM[1]=pm[1];_earthCentreM[2]=pm[2];
 (_earthCanonicalQ||(_earthCanonicalQ=new THREE.Quaternion())).copy(q);
 if(cont.group.parent!==worldRoot)worldAdd(cont.group,'earth');cont.pose(pm,q.multiply(_earthBasisQ),worldRoot.position,Math.max(0,altKm*1000));


 cont.group.visible=view.id==='earth'||(2*(UniverseRealism.BODIES.earth.radiusKm)/rangeKm)>=0.00013;
 return true;
}
function updateEarthGroupTiles(view){
 const cont=earthCont();if(!cont?.ready||!cont.group)return;
 if(cont.lodNear&&cont.tiles){
  if(!_earthProxy)_earthProxy={position:new THREE.Vector3(),projectionMatrix:null,matrix:new THREE.Matrix4(),matrixWorld:new THREE.Matrix4(),matrixWorldInverse:new THREE.Matrix4(),matrixAutoUpdate:false,parent:null,coordinateSystem:undefined,userData:{renderViewportHeight:undefined}};
  const proxy=_earthProxy;
  updateWorldMatrix98(worldCamera,true,false);


  const camRel=_earthV.copy(worldCamera.position).sub(cont.group.position);
  camRel.applyQuaternion(_earthQ.copy(cont.group.quaternion).invert());
  proxy.position.copy(cont.origin).add(camRel);proxy.position.y-=UniverseContinuousEarth.R;
  proxy.projectionMatrix=worldCamera.projectionMatrix;



  proxy.matrixWorld.copy(worldCamera.matrixWorld);proxy.matrixWorld.elements[12]+=worldRoot.position.x;proxy.matrixWorld.elements[13]+=worldRoot.position.y;proxy.matrixWorld.elements[14]+=worldRoot.position.z;
  proxy.matrix.copy(proxy.matrixWorld);proxy.matrixWorldInverse.copy(proxy.matrixWorld).invert();
  proxy.coordinateSystem=worldCamera.coordinateSystem;proxy.userData.renderViewportHeight=worldCamera.userData?.renderViewportHeight;
  try{cont.tiles.update(proxy);}catch(e){}
 }



 if(cont.atmosphere?.mesh){const ek=bodyPositionKmInto('earth',null,_earthKm);const sd=_destSdir.set(ek[0],ek[1],ek[2]).negate().normalize();if(window.__qa285FlipSun)sd.multiplyScalar(-1);
  const _up306=(view&&view.id==='earth'&&view.offset)?view.offset:(view&&view.observerKm?[view.observerKm[0]-ek[0],view.observerKm[1]-ek[1],view.observerKm[2]-ek[2]].map((v,i,a)=>v/(Math.hypot(a[0],a[1],a[2])||1)):null);
  const _ml303=typeof lcMoonLight303==='function'?lcMoonLight303(S.clock.simMs,_up306||undefined):null;
  const _day304=window.__qa285FlipSun?1-(_ml303?_ml303.daylight01:0):(_ml303?_ml303.daylight01:1);
  cont.setSun?cont.setSun(sd,_day304):cont.atmosphere.setSun(sd,_day304);
  if(_ml303){cont.setMoon?.({x:_ml303.moonDir[0],y:_ml303.moonDir[1],z:_ml303.moonDir[2]},_ml303.moonIllum,_ml303.moonlightLevel);window.__splashLight303=_ml303;}  cont.atmosphere.update(worldCamera,1000,(_destEyeRelV||(_destEyeRelV=new THREE.Vector3())).copy(worldCamera.position).add(worldRoot.position));  }
}
function releaseMarsStage(){
 if(!marsStageVisual)return;
 marsStageVisual.removeFromParent();marsStageVisual.userData.disposeStage();
 marsStageVisual=null;
}
function releaseDestinationDetail(){marsTiles?.clear();const d=destinationDetail;if(!d)return;destinationDetail=null;cancelTextureUploads('destination:'+d.id);  if(d.rec.mesh.material===d.material)d.rec.mesh.material=d.rec.baseMaterial||d.rec.src.material;  d.material?.dispose();if(d.texture)releaseSharedTexture(d.texture,'destination:'+d.id);  }
function prepareDestinationDetail(id,rangeKm){
 const b=UniverseRealism.BODIES[id],rec=destinationMeshes.get(id);if(!b||!rec?.mesh.isMesh||Array.isArray(rec.src.material)||Array.isArray(rec.baseMaterial)||rangeKm-b.radiusKm>2500)return Promise.resolve(false);






 window.UniverseBaseTextures?.trigger(id);
 if(id==='mars'&&window.UniverseMars&&constrainedDevice())return false;
 if(destinationDetail?.id===id){if(!destinationDetail.retryAt||performance.now()<destinationDetail.retryAt)return destinationDetail.promise;releaseDestinationDetail();}
 releaseDestinationDetail();const d={id,rec,texture:null,material:null,promise:null};destinationDetail=d;
 d.promise=(async()=>{
  try{if(!destinationDetailManifest)destinationDetailManifest=loadHiresManifest().catch(e=>{destinationDetailManifest=null;throw e;});
   const manifest=await destinationDetailManifest,item=manifest[id];if(!item){d.retryAt=performance.now()+30000;return false;}
   const tier=window.UniverseRuntime?UniverseRuntime.selectTextureTier(item,{renderer,limit:4096}):{...item,limit:4096},limit=tier.limit;
   if(rec.mesh.material?.map?.image?.width>=Math.min(limit,tier.width))return true;




   let tex=await acquireSharedTexture('assets/tex/hires/'+tier.file,'destination:'+id,UniverseRuntime.BASE_TEX_PRIORITY.approach);
   if(destinationDetail!==d){releaseSharedTexture(tex,'destination:'+id);return false;}
   if(tex.image.width>limit){const c=document.createElement('canvas');c.width=limit;c.height=Math.round(tex.image.height*limit/tex.image.width);c.getContext('2d').drawImage(tex.image,0,0,c.width,c.height);releaseSharedTexture(tex,'destination:'+id);tex=new THREE.CanvasTexture(c);d.sharedTexture=false;}else d.sharedTexture=true;
   const baseMap=rec.src.material.map;tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=tex.isCompressedTexture?false:true;  if(baseMap){tex.offset.copy(baseMap.offset);tex.repeat.copy(baseMap.repeat);tex.center.copy(baseMap.center);tex.rotation=baseMap.rotation;tex.wrapS=baseMap.wrapS;tex.wrapT=baseMap.wrapT;}raiseAnisotropy(tex,governorAnisotropy(16));tex.needsUpdate=true;
   d.texture=tex;const _srcMat173=rec.baseMaterial||rec.src.material;d.material=_srcMat173.clone();  d.material.onBeforeCompile=_srcMat173.onBeforeCompile;d.material.customProgramCacheKey=_srcMat173.customProgramCacheKey;  d.material.map=tex;d.material.color.set(0xffffff);d.material.needsUpdate=true;await new Promise(function(done){window.UniverseQueueTextureUpload(tex,function(){if(destinationDetail===d)rec.mesh.material=d.material;done();},{tag:'destination:'+id,onSettle:function(){done();}});});return true;
  }catch(e){d.retryAt=performance.now()+15000;console.warn('Orbital high resolution texture unavailable',e.message);return false;}
 })();return d.promise;
}
function destinationObject(id){
 ensureWorldScene();





 if(id==='earth'&&earthGroupReady())return null;
 var cached=destinationMeshes.get(id);






 if(cached&&['moon','mars','jupiter'].includes(id)&&!cached.adoptedBody&&typeof isSimulationEntry==='function'&&isSimulationEntry()&&window.UniverseSimulationWorld?.getBodyWrapper&&skyRealObj(id)?.isMesh&&!skyBorrowedHas(skyRealObj(id))){evictDestination(id);cached=null;}

 if(cached){cached.lastUsed=performance.now();if(cached.adoptedBody&&cached.bodyWrapper&&!skyBorrowedHas(cached.mesh)){worldAdd(cached.mesh,'destination');  cached.baseGeometry=cached.bodyWrapper.baseGeometry||cached.baseGeometry;cached.baseMaterial=cached.bodyWrapper.baseMaterial||cached.baseMaterial;}maybePruneDestinationCaches(cached.lastUsed);return cached;}











 if(['moon','mars','jupiter'].includes(id)&&typeof isSimulationEntry==='function'&&isSimulationEntry()&&window.UniverseSimulationWorld?.getBodyWrapper&&skyRealObj(id)?.isMesh&&!skyBorrowedHas(skyRealObj(id))){
  var _bw=window.UniverseSimulationWorld.getBodyWrapper(id),_bmesh=_bw.adopt(skyRealObj(id));
  for(var _bi=_bmesh.children.length-1;_bi>=0;_bi--){var _bch=_bmesh.children[_bi];if(_bch.userData?.atmoShell){_bmesh.remove(_bch);_bch.visible=false;_bw.layers.atmoShell=_bch;}}
  _bmesh.name='Simulation '+id+' globe — adopted catalogue mesh';
  var _BB=window.UniverseRealism.BODIES[id];
  var _brec={mesh:_bmesh,src:_bmesh,ratio:_BB.radiusKm/skyMeshGeoR(_bmesh,id),id:id,craft:false,bodyWrapper:_bw,adoptedBody:true,baseGeometry:_bw.baseGeometry||_bmesh.geometry,baseMaterial:_bw.baseMaterial||_bmesh.material,simulationOwned:true,lastUsed:performance.now()};
  _bw.bind('destination',_brec);worldAdd(_bmesh,'destination');destinationMeshes.set(id,_brec);return _brec;
 }

 if(isDataOnlyCraft(id)||(id==='halley'&&!skyRealObj(id)))return null;var cr=craftRecs[id];var src=cr?cr.grp:skyRealObj(id);
 if(!src)return null;





 function copy(srcRoot,root){
  var seenCopy=new Set(),stackCopy=[{o:srcRoot,root:root,parentCopy:null}],walkedCopy=0,rootCopy=null;
  while(stackCopy.length){
   var itemCopy=stackCopy.pop(),o=itemCopy.o;
   if(!o||typeof o!=='object')continue;
   if(seenCopy.has(o)){walkStats98.sharedSkipped++;continue;}
   if(walkedCopy>=MAX_WALK98){walkStats98.truncated+=1+stackCopy.length;break;}
   seenCopy.add(o);walkedCopy++;


   if(o.isSprite||o.userData?.isSiteTag||o.userData?.isGlobeDemShell||o.userData?.atmoShell||/cloud coverage|atmosphere shell/i.test(o.name||'')||  /^Surveyed DEM tile shell|^DEM tile /i.test(o.name)||o.material?.colorWrite===false)continue;
   var m=o.isMesh?(window.UniverseSimulationWorld&&typeof isSimulationEntry==='function'&&isSimulationEntry()?window.UniverseSimulationWorld.createBodyMesh(THREE,o.geometry,o.material):new THREE.Mesh(o.geometry,o.material)):o.isGroup?new THREE.Group():new THREE.Object3D();
   if(!itemCopy.root){m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);m.visible=o.visible;}
   m.name=o.name;m.renderOrder=o.renderOrder;m.frustumCulled=o.frustumCulled;
   if(itemCopy.parentCopy)itemCopy.parentCopy.add(m);else rootCopy=m;
   var kidsCopy=Array.isArray(o.children)?o.children:[];
   for(var i=kidsCopy.length-1;i>=0;i--)stackCopy.push({o:kidsCopy[i],root:false,parentCopy:m});
  }
  return rootCopy;
 }
 var mesh=copy(src,true),B=window.UniverseRealism.BODIES[id];
 if(!mesh||!B)return null;






 var _simGlobe=false;

 if(typeof isSimulationEntry==='function'&&isSimulationEntry()){




  var _cont=(typeof lcSurf==='function'?lcSurf():null)?.continuous;
  var _atlas=id==='earth'?_cont?.atlas?.texture:null;
  var _simMat=function(_old){var _cloud=!!_old.alphaMap;var _map=_cloud?_old.map:(_atlas||_old.map||null);return new THREE.MeshStandardMaterial({map:_map,alphaMap:_old.alphaMap||null,transparent:!!_old.transparent,opacity:_old.opacity==null?1:_old.opacity,depthWrite:_old.depthWrite!==false,color:_old.color?_old.color.clone():0xffffff,roughness:.82,metalness:0,side:THREE.DoubleSide,fog:false});};walk98(mesh,function(o){if(o.isMesh){if(o.geometry&&o.geometry.clone)o.geometry=o.geometry.clone();if(o.material)o.material=Array.isArray(o.material)?o.material.map(_simMat):_simMat(o.material);}});
  if(id==='earth'){mesh.name='Simulation Earth globe — continuous NASA atlas';_simGlobe=!!_atlas;}
 }

 var ratio=cr?(CRAFT_SIZE_M[id]||2*B.radiusKm*1000)/1000/(cr.grp.userData.baseWidth||4):B.radiusKm/skyMeshGeoR(src,id);

 var rec={mesh,src,ratio,id,craft:!!cr,simulationGlobe:_simGlobe,baseGeometry:mesh.isMesh?mesh.geometry:null,baseMaterial:mesh.isMesh?mesh.material:null,simulationOwned:typeof isSimulationEntry==='function'&&isSimulationEntry(),lastUsed:performance.now()};
 worldAdd(mesh,'destination');destinationMeshes.set(id,rec);maybePruneDestinationCaches(rec.lastUsed);return rec;
}










function evictDestination(id){
 var qd=typeof queueDispose==='function'?queueDispose:function(r){r?.dispose?.();};
 var rec=destinationMeshes.get(id);if(!rec)return false;
 if(destinationDetail&&destinationDetail.id===id)releaseDestinationDetail();
 if(rec.adoptedBody&&rec.bodyWrapper){var _brelief=rec.mesh.geometry!==rec.baseGeometry?rec.mesh.geometry:null;rec.bodyWrapper.restoreBase();if(_brelief&&_brelief!==rec.baseGeometry)qd(_brelief);rec.mesh.geometry=rec.baseGeometry;rec.mesh.material=rec.baseMaterial;}
 rec.mesh.removeFromParent();destinationMeshes.delete(id);
 if(rec.simulationOwned&&!rec.adoptedBody)walk98(rec.mesh,function(o){if(o.isMesh){detachSharedSphereTopology(o.geometry);qd(o.geometry);if(o.material)for(var _m of (Array.isArray(o.material)?o.material:[o.material]))if(_m)qd(_m);}});
 var atmo=destinationAtmospheres.get(id);
 if(atmo){atmo.mesh.removeFromParent();qd(atmo.mesh.geometry);qd(atmo.mesh.material.uniforms?.opticalDepth?.value);qd(atmo.mesh.material);destinationAtmospheres.delete(id);if(typeof destinationPrebuilt!=='undefined')destinationPrebuilt.delete(id);}
 var terrain=destinationTerrainReady.get(id);
 if(terrain){qd(terrain.geometry);destinationTerrainReady.delete(id);}
 destinationRelief.delete(id);destinationReliefAccess.delete(id);
 for(var entry of [...destinationCloseTerrain])if(entry[1].id===id){entry[1].dispose?.();destinationCloseTerrain.delete(entry[0]);}
 return true;
}
function pruneDestinationCaches(now){






 var current=S.view.destinationView?S.view.destinationView.id:null,evicted=0;
 var observerKm=S.view.destinationView?.observerKm||null;
 var scored=[...destinationMeshes.values()].map(r=>{
  var B=window.UniverseRealism?.BODIES?.[r.id];var distM=Number.isFinite(r.lastRangeM)?r.lastRangeM:Infinity;
  return {r:r,deg:UniverseResidency.angularDeg((B?.radiusKm||0)*1000,distM)};});
 var stale=scored.filter(x=>x.r.id!==current&&!x.r.adoptedBody
   &&!(destinationRelief.has(x.r.id)&&!destinationTerrainReady.has(x.r.id))
   &&!destinationPhotoLoads.has('photo-'+x.r.id)
   &&UniverseResidency.decision({radiusM:(window.UniverseRealism?.BODIES?.[x.r.id]?.radiusKm||0)*1000,distanceM:x.r.lastRangeM,resident:true})==='evict')
  .sort((a,b)=>a.deg-b.deg);
 for(var x of stale){if(x.deg>=0.005)break;  if(typeof constrainedDevice==='function'&&constrainedDevice()&&evicted>=2)break;  if(evictDestination(x.r.id))evicted++;}
 return evicted;
}
function maybePruneDestinationCaches(now){
 if(now-destinationPruneAt<5000)return;
 destinationPruneAt=now;pruneDestinationCaches(now);
}






function pruneDestinationRelief(nowMs){
 var now=Number.isFinite(nowMs)?nowMs:Date.now(),expired=0;
 var qd=typeof queueDispose==='function'?queueDispose:function(r){r?.dispose?.();};
 for(var entry of [...destinationTerrainReady]){
  var id=entry[0],terrain=entry[1];
  if(id==='earth')continue;
  var _rec0=destinationMeshes.get(id);if(_rec0&&UniverseResidency.decision({radiusM:(window.UniverseRealism?.BODIES?.[id]?.radiusKm||0)*1000,distanceM:_rec0.lastRangeM,resident:true})!=='evict')continue;
  var rec=destinationMeshes.get(id);
  if(rec&&rec.mesh&&terrain&&rec.mesh.geometry===terrain.geometry){destinationReliefAccess.set(id,now);continue;}
  if(destinationTerrainReady.get(id)!==terrain)continue;
  if(rec&&rec.mesh&&rec.baseGeometry)rec.mesh.geometry=rec.baseGeometry;
  if(terrain)qd(terrain.geometry);
  destinationTerrainReady.delete(id);destinationRelief.delete(id);destinationReliefAccess.delete(id);expired++;
 }
 if(!destinationTerrainReady.size&&!destinationRelief.size&&typeof window!=='undefined')window.__reliefTopology=null;
 return expired;
}









var _oriBasisX=null,_oriBasisY=null,_oriBasisZ=null,_oriMatrix=null,_oriEuler=null,_omegaQ0=null,_omegaQ1=null;
function canonicalBodyOrientation(id,ms=S.clock.simMs,out){
 const d=(ms-J2000)/86400000,rec=planetRecs[id],mr=moonRecById(id);
 if(id!=='sun'&&!rec&&!mr)return null;


 const basis=(id==='earth'||SURF_SPIN[id])?surfBasis(id,ms):null;
 const q=out||new THREE.Quaternion();
 if(basis){
  if(!_oriBasisX){_oriBasisX=new THREE.Vector3();_oriBasisY=new THREE.Vector3();_oriBasisZ=new THREE.Vector3();_oriMatrix=new THREE.Matrix4();}
  const app=(v,t)=>t.set(v[0],-v[1]*SEPS+v[2]*CEPS,-v[1]*CEPS-v[2]*SEPS);
  return q.setFromRotationMatrix(_oriMatrix.makeBasis(app(basis.X,_oriBasisX),app(basis.Z,_oriBasisZ),app(basis.Y,_oriBasisY).negate()));
 }
 const theta=rec?d*24/rec.el.rotH*Math.PI*2:d*(id==='moon'?Math.PI*2/27.3217:.5);
 if(!_oriEuler)_oriEuler=new THREE.Euler();
 return q.setFromEuler(_oriEuler.set(0,theta,(rec?.el.tilt||0)*D2R));
}
function canonicalBodyOmegaInto(id,ms,out){
 if(!_omegaQ0){_omegaQ0=new THREE.Quaternion();_omegaQ1=new THREE.Quaternion();}
 const q0=canonicalBodyOrientation(id,ms-500,_omegaQ0),q1=canonicalBodyOrientation(id,ms+500,_omegaQ1);
 if(!q0||!q1){out[0]=0;out[1]=0;out[2]=0;return out;}
 const delta=q1.multiply(q0.invert());if(delta.w<0){delta.x*=-1;delta.y*=-1;delta.z*=-1;delta.w*=-1;}
 const len=Math.hypot(delta.x,delta.y,delta.z);
 if(len<1e-15){out[0]=0;out[1]=0;out[2]=0;return out;}
 const k=2*Math.atan2(len,delta.w)/len;out[0]=delta.x*k;out[1]=delta.y*k;out[2]=delta.z*k;return out;
}

function canonicalBodyOmega(id,ms){return canonicalBodyOmegaInto(id,ms,[0,0,0]);}

function setDestinationView(id,rangeKm,offset,observerKm){
 var b=window.UniverseRealism.BODIES[id];
 if(!b)return;
 var range=observerKm?Math.max(rangeKm,1e-7):Math.max(rangeKm,window.UniverseRealism.maxRadiusKm(b)*1.001,1e-7);
 var target=physicalBodyInto(id,S.clock.simMs,_destTargetScratch);if(target)for(var _ti=0;_ti<target.length;_ti++)target[_ti]/=1000;
 if(!target)return;
 if(!_destViewDir)_destViewDir=new THREE.Vector3();
 var dir=offset?_destViewDir.set(offset[0],offset[1],offset[2]).normalize():_destViewDir.set(target[0],target[1],target[2]).negate().normalize();
 if(dir.lengthSq()<.1)dir.set(1,.35,.3).normalize();
 var _off=[dir.x,dir.y,dir.z];S.view.destinationView={id,rangeKm:range,offset:_off,observerKm:observerKm||[target[0]+_off[0]*range,target[1]+_off[1]*range,target[2]+_off[2]*range]};
}
var _orbitDirAxis=null,_orbitDirNormal=null,_orbitDirOut=[0,0,0];
function orbitDestinationDirection(st){
 if(!_orbitDirAxis){_orbitDirAxis=new THREE.Vector3();_orbitDirNormal=new THREE.Vector3();}
 var axis=_orbitDirAxis.set(st.initialOffset[0],st.initialOffset[1],st.initialOffset[2]);
 if(!st.rendezvous){var _n=st.orbitNormal||[0,1,0];axis.applyAxisAngle(_orbitDirNormal.set(_n[0],_n[1],_n[2]),st.angle);}
 _orbitDirOut[0]=axis.x;_orbitDirOut[1]=axis.y;_orbitDirOut[2]=axis.z;return _orbitDirOut;
}






var _orbitalEnvTexture=null;
function ensureWorldScene(){
 if(!worldScene.environment){
  const reflected=window.UniverseCinematic?.orbitalEnvironment?.(THREE,renderer,'earth',[0,1,0],[1,0,0],0.9,1);
  if(reflected){worldScene.environment=reflected;_orbitalEnvTexture=reflected;}
 }
 return worldScene;
}







var destinationPrebuilt=new Set(),destinationPrebuildAttempts=0;
function destinationPrecompileReport(state,extra){
 var rep=Object.assign({state:state,prebuilt:[...destinationPrebuilt],
  programs:(typeof renderer!=='undefined'&&renderer.info?.programs)?renderer.info.programs.length:null,
  attempts:destinationPrebuildAttempts},extra||{});
 try{window.__destinationPrecompile=rep;}catch(e){}
 try{window.UniverseFlightRecorder?.event('destination-precompile',rep,true);}catch(e){}
 return rep;
}
function prebuildDestinationAtPadIdle(){
 if(qaMode||!S.flight.launchActive)return false;



 if(S.flight.launchActive&&!(typeof launchState!=='undefined'&&launchState&&(launchState.sep||launchState.handedOff))){
  destinationPrecompileReport('deferred',{reason:'pad-no-destination-prebuild',budget:'programs/residency'});
  return false;
 }
 var dest=document.getElementById('lcMissionDestination')?.value;



 var ids=(window.UniverseAnticipate&&UniverseAnticipate.destinationPrebuildIds)
  ?UniverseAnticipate.destinationPrebuildIds(dest,[...destinationPrebuilt],Object.keys(window.UniverseRealism?.BODIES||{}))
   :[...new Set(['earth','sun',dest].filter(id=>id&&id!=='manual'&&window.UniverseRealism?.BODIES[id]))].filter(id=>!destinationPrebuilt.has(id));
 if(!ids.length){destinationPrecompileReport('ready');return true;}





 if(terminalOrAscent()){
  destinationPrebuildAttempts++;
  destinationPrecompileReport('deferred',{reason:'defer-terminal-ascent',ids:ids});
  setTimeout(function(){if(S.flight.launchActive)prebuildDestinationAtPadIdle();},2500);
  return false;
 }
 if(window.UniverseAnticipate&&typeof anticipateState==='function'&&constrainedDevice()){




  var warm=(typeof lcSurf==='function'&&lcSurf()?.effectWarmup?.report?.())||{complete:false};
  var q=window.UniverseRuntime?.report?.().texturePromotions;
  try{anticipateSample(anticipateState({phase:'pad',queue:q,warmup:warm}));}catch(e){}
  var d=UniverseAnticipate.heavyLoadDecision(anticipateState({phase:'pad',queue:q,warmup:warm}),'compile');
  if(!d.allow){
   destinationPrebuildAttempts++;
   destinationPrecompileReport('deferred',{reason:d.reason,ids:ids});
   setTimeout(function(){if(S.flight.launchActive)prebuildDestinationAtPadIdle();  },d.retryMs||2500);
   return false;
  }
 }






 if(destinationReturnLoad||(heavyWindow&&heavyWindow.holder())){
  destinationPrebuildAttempts++;
  destinationPrecompileReport('deferred',{reason:'defer-'+((heavyWindow&&heavyWindow.holder())||'capsule-preload')+'-building',ids:ids});
  setTimeout(function(){if(S.flight.launchActive)prebuildDestinationAtPadIdle();  },2500);
  return false;
 }
 if(heavyWindow&&!heavyWindow.acquire('destination-building'))return false;
 var buildSettled=false;
 function abortBuild(){
  if(buildSettled)return;buildSettled=true;



  releaseHeavyWindow('destination-building');
  destinationPrecompileReport('aborted',{ids:ids,buildMs:Math.round(performance.now()-buildStartedAt)});
 }
 var programsBefore=renderer.info?.programs?.length??null;
 var buildStartedAt=performance.now();
 destinationPrecompileReport('building',{ids:ids,programsBefore:programsBefore});
 var steps=[{name:'destination-scene',run(){
   ensureWorldScene();
   if(!destinationStars&&typeof realStars!=='undefined'&&realStars){destinationStars=makeSimulationSky();destinationStars.scale.setScalar(DEST_STAR_SCALE);  orientAppSky(destinationStars,(_destZeroV||(_destZeroV=new THREE.Vector3())).set(0,0,0));worldAdd(destinationStars,'destination');}
 }}];
 for(const id of ids){
  steps.push({name:'destination-object-'+id,run(){
   var rec=destinationObject(id);if(rec)rec.mesh.visible=false;
  }});
  steps.push({name:'destination-relief-'+id,run(){

   if(id==='earth'&&!earthGroupReady())prepareDestinationRelief(id).then(t=>{if(t)destinationTerrainReady.set(id,t);});
  }});
  steps.push({name:'destination-atmosphere-'+id,run(){
   var b=UniverseRealism.BODIES[id];
   if(window.UniversePhysicalAtmosphere?.profiles[id]&&!destinationAtmospheres.has(id)&&!(id==='earth'&&earthGroupReady())){
    var atmo=UniversePhysicalAtmosphere.attach(THREE,worldRoot,new THREE.Vector3(),{id:id,radiusKm:b.radiusKm,unitsPerKm:1000,centered:true,fastLookup:!qaMode})  ;
    if(atmo){atmo.key=id;atmo.mesh.visible=false;atmo.mesh.userData.worldKind='destination';destinationAtmospheres.set(id,atmo);}
   }
  }});
 }


 steps.push({name:'destination-detail',run(){




  var detailId=['earth','moon','mars'].includes(dest)?dest:(ids.includes('earth')?'earth':null);
  if(detailId){var b=UniverseRealism.BODIES[detailId];prepareDestinationDetail(detailId,b.radiusKm+400);}

  if(dest==='earth'&&ids.includes('earth'))prepareEarthCloudAtlas();
 }});





 steps.push({name:'destination-compile',run(){

  var compiledKeys=new Set(),objectsCompiled=0,reliefWaitStarted=performance.now(),lastProgressAt=0;
  function neededObjects(){
   var objects=[];
   var add=function(o){if(o&&o.material&&o.geometry&&!objects.includes(o))objects.push(o);};
   if(destinationStars)walk98(destinationStars,add);
   for(const id of ids){
    var rec=destinationMeshes.get(id);if(rec)walk98(rec.mesh,add);
    var atmo=destinationAtmospheres.get(id);if(atmo)add(atmo.mesh);
    var t=destinationTerrainReady.get(id);if(t&&t.mesh)add(t.mesh);
   }
   if(ids.includes('earth')&&earthCont()?.group)walk98(earthCont().group,add);
   return objects;
  }
  function compileChunk(objects,label,done){
   var fresh=[];
   for(const obj of objects){
    var mats=Array.isArray(obj.material)?obj.material:[obj.material];
    var key=mats.map(function(m){return window.UniverseRuntime?.shaderProgramKey?UniverseRuntime.shaderProgramKey(obj,m):m.type;}).join('+');
    if(compiledKeys.has(key))continue;
    compiledKeys.add(key);fresh.push(obj);
   }
   var compileSteps=[];
   var _chunkN=(typeof constrainedDevice==='function'&&constrainedDevice())?1:4;  for(var i=0;i<fresh.length;i+=_chunkN){
    (function(chunk,idx){compileSteps.push({name:label+'-chunk-'+idx,run(){
     ensureWorldScene();if(heavyWindow&&heavyWindow.touch)heavyWindow.touch('destination-building');var _mask157=worldCamera.layers.mask;worldCamera.layers.mask=1;for(const obj of chunk){try{
      var _async98=renderer.compileAsync&&renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile');
      walk98(obj,function(_n){if(!_n.material||!_n.geometry)return;
       if(_async98)renderer.compileAsync(_n,worldCamera,worldScene).catch(()=>{});
       else if(renderer.compile)renderer.compile(_n,worldCamera,worldScene);});
      objectsCompiled++;
     }catch(e){}}worldCamera.layers.mask=_mask157;
     programSample('destination-compile');
    }});})(fresh.slice(i,i+_chunkN),i/_chunkN);
   }
   compileSteps.push({name:label+'-done',run(){if(done)done();}});
   anticipateStaged('destination-precompile',compileSteps,()=>S.flight.launchActive&&!terminalOrAscent(),abortBuild);
  }
  function finish(reliefLate){
   if(buildSettled)return;buildSettled=true;
   for(const id of ids)destinationPrebuilt.add(id);
   destinationPrebuildAttempts=0;
   releaseHeavyWindow('destination-building');
   destinationPrecompileReport('ready',{ids:ids,objectsCompiled:objectsCompiled,programsBefore:programsBefore,
    programsAfter:renderer.info?.programs?.length??null,buildMs:Math.round(performance.now()-buildStartedAt),
    reliefLate:!!reliefLate,programsBySource:programLedger?programLedger.report().programsBySource:null});
  }
  compileChunk(neededObjects(),'destination-compile',function(){
   (function waitRelief(){
    var pending=ids.filter(id=>['earth','moon','mars'].includes(id)&&destinationRelief.has(id)&&!destinationTerrainReady.has(id));
    if(!pending.length){compileChunk(neededObjects(),'destination-relief-compile',function(){finish(false);});return;}
    var waitedMs=Math.round(performance.now()-reliefWaitStarted);
    if(waitedMs-lastProgressAt>=5000){lastProgressAt=waitedMs;
     destinationPrecompileReport('building',{ids:ids,phase:'relief',reliefPending:pending,waitedMs:waitedMs,objectsCompiled:objectsCompiled});}
    if(heavyWindow&&heavyWindow.touch)heavyWindow.touch('destination-building');if(terminalOrAscent()){abortBuild();return;}  if(waitedMs>30000){finish(true);return;}if(!S.flight.launchActive){abortBuild();return;}
    setTimeout(waitRelief,500);
   })();
  });
 }});
 anticipateStaged('destination-prebuild',steps,()=>S.flight.launchActive&&!terminalOrAscent(),abortBuild);
 return true;
}

var destinationActivation={id:null,frames:0};
var _destTargetScratch=[0,0,0],_pbScratch=[0,0,0],_pbScratchB=[0,0,0],_velScratch=[0,0,0],_omegaScratch=[0,0,0];

var _obsLocalV=null,_obsLocalArr=[0,0,0];


var _oriScratchQ=null;function _qScratch(){return _oriScratchQ||(_oriScratchQ=new THREE.Quaternion());}
var _destBodyIdsCache={},_destSizeV=null,_destLookV=null,_destSavedObj=[],_destSavedVis=[],_destForeground=new Set(),_destAtmoSet=new Set(),_destClosePatches=[],_destOriginM=[0,0,0],_destProjected=[0,0,0],_destOffset=[0,0,0];






var _poseUp=null,_poseThrust=null,_poseNose=null,_poseSide=null,_poseNormal=null,
 _poseCamNose=null,_poseCamSide=null,_poseBx=null,_poseBy=null,_poseBz=null,
 _poseMatrix=null,_poseQuat=null,_poseInvQ=null,_poseContact=null,_poseLook=null,
 _destTargetPoint=null,_destSdir=null,_destAnchor=null,_destLocalDir=null,
 _destBaseDir=null,_destUp0=null,_destLookDir=null,_destUpV=null,
 _destCamPos=null,_destSunPos=null,_destSunTarget=null,_destZeroV=null,_destOriginV=null,_destEyeRelV=null,
 _cabinOffset=null,_cabinUp=null,_cabinRight=null,_destViewDir=null;
var _destTargetKm=[0,0,0],_destCraftKm=[0,0,0],_destDirArr=[0,0,0],
 _destSunArr=[0,0,0],_destBaseArr=[0,0,0],_destUpArr=[0,0,0],
 _destLookArr=[0,0,0],_destCamUpArr=[0,1,0],_poseFlow=[0,0,0],_poseShipP=[0,0,0],
 _poseContactArr=[0,0,0];

var _poseFeet=[],_poseFeetArr=[];
var _frame114={side:[0,0,0],up:[0,1,0],nose:[0,1,0]},_noseArr114=[0,1,0],_upArr114=[0,1,0],_baseArr114=[0,0,0],_posArr114=[0,0,0],_camUpArr114=[0,1,0];


var _refCand=[],_refCandSlots=[{id:null,center:[0,0,0],velocity:[0,0,0]},
 {id:null,center:[0,0,0],velocity:[0,0,0]},
 {id:null,center:[0,0,0],velocity:[0,0,0]}];

var _destBudgetArg={mobile:false,constrained:false,prebuilt:false},
 _destBudgetFallback={newBodiesPerFrame:1,detailFrame:1,atmosphereFrame:1},
 _destSkyOpts={limitingMag:0},
 _destShadowBounds={left:0,right:0,top:0,bottom:0,near:0,far:0},
 _destPatchSet=new Set();
var _DEST_PATCH_SPECS=[{key:'regional',span:120000,threshold:8000,n:65,shift:12000},
 {key:'local',span:6000,threshold:1600,n:65,shift:650},
 {key:'footprint',span:180,threshold:90,n:33,shift:30}];
function _ensureDestScratch(){
 if(_poseUp)return;
 _destSizeV=new THREE.Vector2();_destLookV=new THREE.Vector3();
 _poseUp=new THREE.Vector3();_poseThrust=new THREE.Vector3();
 _poseNose=new THREE.Vector3();_poseSide=new THREE.Vector3();
 _poseNormal=new THREE.Vector3();_poseCamNose=new THREE.Vector3();
 _poseCamSide=new THREE.Vector3();_poseBx=new THREE.Vector3();
 _poseBy=new THREE.Vector3();_poseBz=new THREE.Vector3();
 _poseMatrix=new THREE.Matrix4();_poseQuat=new THREE.Quaternion();
 _poseInvQ=new THREE.Quaternion();_poseContact=new THREE.Vector3();
 _poseLook=new THREE.Vector3();_destTargetPoint=new THREE.Vector3();
 _destSdir=new THREE.Vector3();_destAnchor=new THREE.Vector3();
 _destLocalDir=new THREE.Vector3();_destBaseDir=new THREE.Vector3();
 _destUp0=new THREE.Vector3();_destLookDir=new THREE.Vector3();
 _destUpV=new THREE.Vector3();_destCamPos=new THREE.Vector3();
 _destSunPos=new THREE.Vector3();_destSunTarget=new THREE.Vector3();
 _destZeroV=new THREE.Vector3();_destOriginV=new THREE.Vector3();_destEyeRelV=new THREE.Vector3();_cabinOffset=new THREE.Vector3();
 _cabinUp=new THREE.Vector3();_cabinRight=new THREE.Vector3();
}
function _hideDestMesh(r){r.mesh.visible=false;}


function _destSelect(mode){
 for(var i=0;i<_destSavedObj.length;i++){
  var o=_destSavedObj[i];
  var show=o.isLight||o===worldSun.target||
   (mode===0?!_destForeground.has(o)&&!_destAtmoSet.has(o):
    mode===1?_destAtmoSet.has(o):
    mode===2?_destForeground.has(o):
    mode===3?_destPatchSet.has(o):
    _destForeground.has(o)&&!_destPatchSet.has(o));
  o.visible=_destSavedVis[i]&&show;
 }




 if(earthGroupReady()){
  var _ec=earthCont(),gi=_destSavedObj.indexOf(_ec.group);
  window.UniverseContinuousEarth?.selectEarthPartition(_ec,mode,gi>=0?_destSavedVis[gi]:_ec.group.visible);

  if(window.__qa285Hide){const _h=window.__qa285Hide;if(_h.surface&&_ec.surface)_ec.surface.visible=false;if(_h.clouds&&_ec.clouds)_ec.clouds.visible=false;if(_h.atmo&&_ec.atmosphere?.mesh)_ec.atmosphere.mesh.visible=false;if(_h.globeFar&&_ec.globeFar)_ec.globeFar.visible=false;}
 }
 if(window.__qa285Hide?.stars&&destinationStars)destinationStars.visible=false;
}
function _destBodyIds(targetId){

 var hit=_destBodyIdsCache[targetId];if(hit)return hit;
 var keys=Object.keys(UniverseRealism.BODIES),out=[targetId];
 for(var i=0;i<keys.length;i++)if(keys[i]!==targetId)out.push(keys[i]);
 out.sort(function(a,b){var r=function(id){return id===targetId?0:id==='earth'?1:id==='moon'?2:3;};return r(a)-r(b);});
 _destBodyIdsCache[targetId]=out;return out;}
function destinationShadowDirty(key){const u=worldSun.userData;if(u._shadowKey===key)return false;u._shadowKey=key;return true;}









function _chaseFrame114(f,nose,up,sideOut,upOut){
 const LC=window.UniverseLaunchCam;
 if(LC?.chaseFrameInto&&f){
  _noseArr114[0]=nose.x;_noseArr114[1]=nose.y;_noseArr114[2]=nose.z;
  _upArr114[0]=up.x;_upArr114[1]=up.y;_upArr114[2]=up.z;
  LC.chaseFrameInto(f._camFrameKey||f.eyeOrbits||f,_noseArr114,_upArr114,_frame114,'vehicle');
  sideOut.set(_frame114.side[0],_frame114.side[1],_frame114.side[2]);
  upOut.set(_frame114.up[0],_frame114.up[1],_frame114.up[2]);
  return true;
 }
 sideOut.crossVectors(nose,up);
 if(sideOut.lengthSq()<1e-8)sideOut.crossVectors(nose,_destZeroV.set(1,0,0));
 if(sideOut.lengthSq()<1e-8)sideOut.crossVectors(nose,_destZeroV.set(0,0,1));
 sideOut.normalize();upOut.copy(up);
 return false;
}














function _poseSlewBasis(group,owner,matrix,bankRad,simElapsedS){
 const ud=group.userData;
 if(!ud._slewTarget)ud._slewTarget=new THREE.Quaternion();
 ud._slewTarget.setFromRotationMatrix(matrix);
 if(bankRad)ud._slewTarget.multiply(_poseQuat.setFromAxisAngle(_destZeroV.set(0,1,0),bankRad));
 if(!ud._slewAt&&!Number.isFinite(ud._slewSimAt)){group.quaternion.copy(ud._slewTarget);ud._slewAngVel=0;}
 else{



  const now=performance.now();
  const dtSim=Number.isFinite(simElapsedS)&&Number.isFinite(ud._slewSimAt)?
   Math.max(0,simElapsedS-ud._slewSimAt):
   Math.min(.1,Math.max(0,(now-(ud._slewAt||now))/1000));
  const ang=group.quaternion.angleTo(ud._slewTarget);
  if(ang>1e-6&&dtSim>0){
   const st=window.UniverseEntryAero?.attitudeStep?
    UniverseEntryAero.attitudeStep(ang,ud._slewAngVel||0,dtSim):
    {stepRad:ang,angVelRadS:0};
   ud._slewAngVel=st.angVelRadS;
   group.quaternion.slerp(ud._slewTarget,Math.min(1,st.stepRad/ang));
  }else if(ang<=1e-6)ud._slewAngVel=0;
  ud._slewAt=now;
 }
 if(Number.isFinite(simElapsedS))ud._slewSimAt=simElapsedS;
 ud._slewOwner=owner;
}






var _chaseBaseArr=[0,0,0],_chaseFlowArr=[0,0,0],_chaseUpArr=[0,0,0],_chaseSideArr=[0,0,0];
function _returnChaseBase(flow,up,side,distance){
 const LC=window.UniverseLaunchCam;
 if(LC?.returnChaseOffsetInto){
  _chaseFlowArr[0]=flow[0];_chaseFlowArr[1]=flow[1];_chaseFlowArr[2]=flow[2];
  _chaseUpArr[0]=up.x;_chaseUpArr[1]=up.y;_chaseUpArr[2]=up.z;
  _chaseSideArr[0]=side.x;_chaseSideArr[1]=side.y;_chaseSideArr[2]=side.z;
  LC.returnChaseOffsetInto(_chaseFlowArr,_chaseUpArr,_chaseSideArr,distance,_chaseBaseArr);
  return _poseCamNose.set(_chaseBaseArr[0],_chaseBaseArr[1],_chaseBaseArr[2]);
 }
 return _poseCamNose.copy(side).multiplyScalar(9).addScaledVector(up,7).setLength(distance);
}
function poseDestinationVehicle(view,terrainApi,targetBody,sdir){
 const transfer=S.flight.physicalTransfer;

 const _chaseCam=!!(transfer?.chase||transfer?.capsuleChaseWanted||transfer?.cabinView||S.flight.simOrbit?.cleanDragonChase||S.flight.simOrbit?.cabinView);
 if(transfer?.state.lander&&terrainApi){
  const st=transfer.state,l=st.lander,up=_poseUp.set(view.offset[0],view.offset[1],view.offset[2]);
  if(l.vehicle!=='dragon-x'&&!destinationLanderModel)ensureDestinationLander();
  const M=l.vehicle==='dragon-x'?destinationDragonX:destinationLanderModel;
  if(!M)throw Error('Selected descent vehicle has not loaded');
  const group=M.group;if(group.parent!==worldRoot)worldAdd(group,'destination');
  const thrust=_poseThrust.set(l.thrustVector?l.thrustVector[0]:0,l.thrustVector?l.thrustVector[1]:0,l.thrustVector?l.thrustVector[2]:0);
  const protectedEntry=l.vehicle==='dragon-x'&&!transfer.stop&&l.tps?.entryLock&&st.air?.relative&&st.air.speed>1;
  const nose=_poseNose;if(protectedEntry)nose.set(st.air.relative[0],st.air.relative[1],st.air.relative[2]).negate().normalize();else if(!transfer.stop&&thrust.lengthSq()>.0001)nose.copy(thrust).normalize();else nose.copy(up);const side=_poseSide,frameUp=_poseCamSide;_chaseFrame114(transfer,nose,up,side,frameUp);
  group.visible=_chaseCam;group.position.copy(_destOriginV);group.scale.setScalar(1)  ;{const _bx=_poseBx.copy(side).normalize(),_by=_poseBy.copy(nose).normalize(),_bz=_poseBz.crossVectors(_bx,_by).normalize();group.quaternion.setFromRotationMatrix(_poseMatrix.makeBasis(_bx,_by,_bz));}
  if(l.vehicle==='dragon-x'&&transfer.contact?.lowSpeed&&transfer.contactDem&&view.bodyQuaternion){
   const inverse=_poseInvQ.copy(view.bodyQuaternion).invert(),contact=_poseContact.set(view.offset[0],view.offset[1],view.offset[2]).multiplyScalar(view.rangeKm*1000).applyQuaternion(inverse);
   const _footPts=M.module.footOffsets();_poseFeetArr.length=_footPts.length;
   for(var _fi=0;_fi<_footPts.length;_fi++){
    var _fp=_footPts[_fi].applyQuaternion(group.quaternion).applyQuaternion(inverse);
    var _fa=_poseFeet[_fi]||(_poseFeet[_fi]=[0,0,0]);
    _fa[0]=_fp.x;_fa[1]=_fp.y;_fa[2]=_fp.z;_poseFeetArr[_fi]=_fa;}
   _poseContactArr[0]=contact.x;_poseContactArr[1]=contact.y;_poseContactArr[2]=contact.z;
   l.suspension=terrainApi.footTerrain(view.id,transfer.contactDem,_poseContactArr,_poseFeetArr);
   if(l.suspension)l.suspension.footprintResolved=!!transfer.contact.hazards?.footprintResolved;
  }
  transfer.visualReport=M.pose(l,UniversePhysics.landingProfile(l.id,l.vehicle),!!transfer.stop);transfer.visualReport.shieldFirstEntry=!!protectedEntry;
  const h=(view.rangeKm-(view.surfaceRadiusKm||targetBody.radiusKm))*1000,close=h<100;
  const dx=l.vehicle==='dragon-x';const _ld=Math.hypot(dx?(close?15:20):(close?11:16),dx?(close?7:9):(close?5.5:8));if(_chaseCam){worldCamera.fov=transfer.cameraOrbit?.fov||60;  worldCamera.position.copy(side).multiplyScalar(20.6/24*_ld).addScaledVector(up,8/24*_ld).addScaledVector(nose,10/24*_ld)  .setLength(_ld).add(_destOriginV);  }


  const shadow=close&&h>-2&&sdir.dot(up)>.035&&!!renderer.shadowMap;
  transfer.visualReport.sunShadowEnabled=shadow;transfer.visualReport.registeredPhoto=null;
  for(const _rp of destinationCloseTerrain.values())if(_rp.mesh.visible&&_rp.photo){transfer.visualReport.registeredPhoto=_rp.photo;break;}
  if(shadow){
   const sc=worldSun.shadow.camera;worldSun.position.copy(_destOriginV).addScaledVector(sdir,90);  worldSun.target.position.copy(_destOriginV);
   sc.left=-45;sc.right=45;sc.top=45;sc.bottom=-45;sc.near=.1;sc.far=200;sc.updateProjectionMatrix();
   worldSun.shadow.autoUpdate=false;worldSun.shadow.mapSize.set(1024,1024);worldSun.shadow.normalBias=.025;worldSun.shadow.bias=-.0001;worldSun.shadow.radius=2;if(destinationShadowDirty('land:'+sdir.x.toFixed(2)+','+sdir.y.toFixed(2)+','+sdir.z.toFixed(2)+','+up.x.toFixed(2)+','+up.y.toFixed(2)+','+up.z.toFixed(2)+','+nose.x.toFixed(2)+','+nose.y.toFixed(2)+','+nose.z.toFixed(2)+':'+Math.round(h)))worldSun.shadow.needsUpdate=true;
  }
  worldSun.shadow.intensity=shadow?1:0;
  if(_chaseCam){worldCamera.up.copy(up);lookAt98(worldCamera,_poseLook.copy(_destOriginV).addScaledVector(nose,(l.vehicle==='dragon-x'?3.6:2)));worldCamera.near=.15;}
 }
 if(transfer?.state.returnVehicle&&(destinationReturnModel||destinationDragonX)){
  const P=UniversePhysics,st=transfer.state,M=st.returnVehicle.kitDryKg?destinationDragonX:destinationReturnModel;if(!M)return false;const group=M.group,up=_poseUp.set(view.offset[0],view.offset[1],view.offset[2]);














  if(view.id==='earth'&&transfer.state.p){
   const _mc237=physicalBodyInto('moon',S.clock.simMs,_pbScratchB);
   if(_mc237){
    const _mx237=st.p[0]-_mc237[0],_my237=st.p[1]-_mc237[1],_mz237=st.p[2]-_mc237[2];
    const _mr237=Math.hypot(_mx237,_my237,_mz237),_mAlt237=_mr237/1000-(UniverseRealism.BODIES.moon.radiusKm||1737.4);
    if(_mr237>0&&_mAlt237<200000){
     const _w237=Math.max(0,Math.min(1,(Math.log10(Math.max(1,_mAlt237))-4.7)/0.6));
     const _ws237=_w237*_w237*(3-2*_w237);
     const _mu237=[_mx237/_mr237,_my237/_mr237,_mz237/_mr237];

     let _px237=_mu237[1]*up.z-_mu237[2]*up.y,_py237=_mu237[2]*up.x-_mu237[0]*up.z,_pz237=_mu237[0]*up.y-_mu237[1]*up.x;
     const _pl237=Math.hypot(_px237,_py237,_pz237);
     if(_pl237>1e-9){_px237/=_pl237;_py237/=_pl237;_pz237/=_pl237;}else{_px237=0;_py237=0;_pz237=0;}
     const _det237=Math.sin(Math.PI*_ws237)*0.75;
     up.set(_mu237[0]*(1-_ws237)+up.x*_ws237+_px237*_det237,
            _mu237[1]*(1-_ws237)+up.y*_ws237+_py237*_det237,
            _mu237[2]*(1-_ws237)+up.z*_ws237+_pz237*_det237).normalize();
     transfer._upBlend237={moonAltKm:Math.round(_mAlt237),wEarth:+_ws237.toFixed(3),up:[+up.x.toFixed(4),+up.y.toFixed(4),+up.z.toFixed(4)]};
    }else transfer._upBlend237={moonAltKm:Math.round(_mAlt237),wEarth:1,up:null};
   }
  }
  let flow=st.air?.relative;
  if(!flow){bodyVelocityMpsInto('earth',S.clock.simMs,_velScratch);
   _poseFlow[0]=st.v[0]-_velScratch[0];_poseFlow[1]=st.v[1]-_velScratch[1];
   _poseFlow[2]=st.v[2]-_velScratch[2];flow=_poseFlow;}
  const nose=_poseNose.set(flow[0],flow[1],flow[2]).negate();
  if(st.returnVehicle.phase==='drogue'||st.returnVehicle.phase==='main')nose.copy(up);



  if(Array.isArray(st.capsuleAttitude261?.noseAxisM))
   nose.fromArray(st.capsuleAttitude261.noseAxisM);
  if(nose.lengthSq()<1e-6)nose.copy(up);nose.normalize();
  const side=_poseSide,frameUp=_poseCamSide;_chaseFrame114(transfer,nose,up,side,frameUp);
  group.position.copy(_destOriginV);group.scale.setScalar(1)  ;{const _bx=_poseBx.copy(side).normalize(),_by=_poseBy.copy(nose).normalize(),_bz=_poseBz.crossVectors(_bx,_by).normalize();_poseSlewBasis(group,transfer,_poseMatrix.makeBasis(_bx,_by,_bz),st.returnVehicle.bankRad,st.elapsed);}
  if(group.parent!==worldRoot)worldAdd(group,'destination');group.visible=_chaseCam;transfer.visualReport=st.returnVehicle.kitDryKg?M.returnPose(st):M.pose(st); (M.stage2Separation?M:destinationReturnModel)?.stage2Separation?.(lcStage2AgeS(transfer));
  const motion=transfer.visualReport?.recovery;
  if(motion?.water){group.position.addScaledVector(up,motion.heave);group.rotateX(motion.tiltX);group.rotateZ(motion.tiltZ);}
  const distance=24;
  if(_chaseCam)worldCamera.fov=transfer.cameraOrbit?.fov||60;
  if(_chaseCam)worldCamera.position.copy(_returnChaseBase(flow,up,side,distance)).add(_destOriginV);
  if(_chaseCam){worldCamera.up.copy(up);lookAt98(worldCamera,_poseLook.copy(group.position).addScaledVector(up,-2.4));worldCamera.near=.15;}
 }

 if(destinationReturnModel&&((S.flight.simOrbit&&!S.flight.physicalTransfer)||(transfer&&!transfer.state.lander&&!transfer.state.returnVehicle))){
  const group=destinationReturnModel.group;



  const refCand=_refCand;refCand.length=0;
  for(const id of ['earth','moon',view.id]){
   let _dup=false;for(const r of refCand)if(r.id===id){_dup=true;break;}
   if(_dup)continue;
   const _slot=_refCandSlots[refCand.length];
   const c=physicalBodyInto(id,S.clock.simMs,_slot.center);
   if(c){_slot.id=id;bodyVelocityMpsInto(id,S.clock.simMs,_slot.velocity);refCand.push(_slot);}}
  let shipP;
  if(transfer)shipP=transfer.state.p;
  else{_poseShipP[0]=view.observerKm[0]*1000;_poseShipP[1]=view.observerKm[1]*1000;_poseShipP[2]=view.observerKm[2]*1000;shipP=_poseShipP;}
  const shipV=transfer?transfer.state.v:_poseFlow;if(!transfer){_poseFlow[0]=0;_poseFlow[1]=0;_poseFlow[2]=0;}
  const refF=UniverseObserver.flightReference(shipP,shipV,refCand);
  const up=refF?_poseUp.set(refF.up[0],refF.up[1],refF.up[2]):_poseUp.set(view.offset[0],view.offset[1],view.offset[2]);
  const _normalSrc=S.flight.simOrbit?.orbitNormal||transfer?.targetNormal;const normal=_normalSrc?_poseNormal.set(_normalSrc[0],_normalSrc[1],_normalSrc[2]):_poseNormal.set(0,1,0);
  const nose=_poseNose;
  if(S.flight.simOrbit)nose.copy(normal).cross(up);
  else{bodyVelocityMpsInto(refF?refF.id:view.id,S.clock.simMs,_velScratch);
   nose.set(transfer.state.v[0]-_velScratch[0],transfer.state.v[1]-_velScratch[1],transfer.state.v[2]-_velScratch[2]);}
  if(nose.lengthSq()<1e-10)nose.copy(normal.cross(up));if(nose.lengthSq()<1e-10)nose.set(1,0,0);nose.normalize();







  if(transfer&&refF?.id==='earth'&&window.UniverseEntryAero?.shieldForwardBlend){
   const _spd=refF.speedRelativeMps||0;
   const _blend=UniverseEntryAero.shieldForwardBlend(refF.altitudeM,nose.dot(up)*_spd,_spd);
   if(_blend>0){const _a=Math.PI*_blend;nose.multiplyScalar(Math.cos(_a)).addScaledVector(up,Math.sin(_a)).normalize();}
  }
  const jet=transfer?.state?.propulsion;
  if(transfer?.marsStage?.stage.burning&&transfer.marsStage.stage.thrustUnit)nose.fromArray(transfer.marsStage.stage.thrustUnit);
  else if(Array.isArray(transfer?.state?.capsuleAttitude261?.noseAxisM))
   nose.fromArray(transfer.state.capsuleAttitude261.noseAxisM);
  else if(jet?.spacecraft==='crew-dragon'&&jet.actualThrustN>0&&jet.thrustUnit)
   nose.fromArray(jet.thrustUnit).multiplyScalar(jet.jetMode==='fore'?-1:1);
  const side=_poseSide,frameUp=_poseCamSide;_chaseFrame114(transfer||S.flight.simOrbit,nose,up,side,frameUp);
  const neutral=renderDestinationFrame._neutral||(renderDestinationFrame._neutral=(()=>{const n=UniversePhysics.start([0,0,0],[0,0,0]);UniversePhysics.beginEarthReturn(n);return n;})());
  const stageAttached=!!transfer?.marsStage?.active;
  destinationReturnModel.pose(neutral);group.visible=_chaseCam;for(const c of group.children)c.visible=true;


  destinationReturnModel.stage2Separation?.(stageAttached?3600:lcStage2AgeS(transfer));
  group.position.copy(_destOriginV);group.scale.setScalar(1);
  {const _bx=_poseBx.copy(side).normalize(),_by=_poseBy.copy(nose).normalize(),_bz=_poseBz.crossVectors(_bx,_by).normalize();
   _poseMatrix.makeBasis(_bx,_by,_bz);



   if(stageAttached&&transfer.marsStage.stage.burning)group.quaternion.setFromRotationMatrix(_poseMatrix);
   else _poseSlewBasis(group,transfer||S.flight.simOrbit,_poseMatrix,0,transfer?.state?.elapsed);
  }
  if(group.parent!==worldRoot)worldAdd(group,'destination');
  if(_chaseCam&&stageAttached){
   if(!marsStageVisual) marsStageVisual=UniverseMars.stageMesh(THREE);
   if(marsStageVisual.parent!==worldRoot)worldAdd(marsStageVisual,'destination');
   marsStageVisual.position.copy(group.position);marsStageVisual.quaternion.copy(group.quaternion);
   marsStageVisual.visible=true;
   marsStageVisual.userData.updateStageEmission(transfer.marsStage.stage);
  }
  if(_chaseCam){worldCamera.fov=(S.flight.simOrbit?.cameraOrbit?.fov||transfer?.cameraOrbit?.fov||60);
  _chaseFlowArr[0]=nose.x*7000;_chaseFlowArr[1]=nose.y*7000;_chaseFlowArr[2]=nose.z*7000;
  if(stageAttached){
   const fit=UniverseMars.stageFrameDistance(worldCamera.fov,worldCamera.aspect);
   worldCamera.position.copy(_poseCamNose.copy(side).addScaledVector(up,.35).addScaledVector(nose,.12).setLength(fit.distanceM)).add(_destOriginV);
  }else worldCamera.position.copy(_returnChaseBase(_chaseFlowArr,up,side,24)).add(_destOriginV);
  worldCamera.up.copy(up);lookAt98(worldCamera,_poseLook.copy(group.position).addScaledVector(up,-3));worldCamera.near=.15;}
 }
 return true;
}


function destinationCabinCamera(){
 const cockpitFlight=S.flight.physicalTransfer||S.flight.simOrbit,stamp=performance.now();
 if(destinationReturnModel?.group.visible){
  const p=S.flight.physicalTransfer?.state?.propulsion;
  destinationReturnModel.draco?.update(window.UniverseDraco?.command(p),S.flight.physicalTransfer?.state?.elapsed||0);





  if(window.UniverseFlame&&p?.upperStage?.attached){
   const _m=destinationReturnModel;
   if(!_m._mvacPlume242){
    let _s2=null;_m.group.traverse(o=>{if(!_s2&&o.name&&o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'))_s2=o;});
    if(_s2){const _bb=new THREE.Box3().setFromObject(_s2),_c=_bb.getCenter(new THREE.Vector3());
     _s2.worldToLocal(_c);const _min=_s2.worldToLocal(_bb.min.clone());
     const _pl=UniverseFlame.createPlume(THREE,{drop:3.4,stage:'s2'});_pl.name='MVac TLI plume (flown stage2)';
     _pl.position.set(_c.x,_min.y-3.4,_c.z);const _ws=_s2.getWorldScale(new THREE.Vector3());
     if(_ws.y>0&&Math.abs(_ws.y-1)>.01)_pl.scale.setScalar(1/_ws.y);
     _s2.add(_pl);_m._mvacPlume242=_pl;_m._mvacNode242=_s2;}
   }
   if(_m._mvacPlume242){const _burn=!!(p._tliBurning&&p.upperStage.fuelKg>0.5);
    UniverseFlame.updatePlume(_m._mvacPlume242,UniverseFlame.flameProfile({throttle:_burn?1:0,engines:1,altitudeM:250000,stage:'s2'}),performance.now()/1000);
    if(S.flight.physicalTransfer)S.flight.physicalTransfer._mvacPlume242={attached:true,burning:_burn,visible:!!_m._mvacPlume242.visible};}
  }else if(destinationReturnModel._mvacPlume242&&window.UniverseFlame){
   UniverseFlame.updatePlume(destinationReturnModel._mvacPlume242,UniverseFlame.flameProfile({throttle:0,engines:1,altitudeM:250000,stage:'s2'}),performance.now()/1000);
  }
 }
 if(destinationReturnModel?.group.visible&&window.UniverseCabinHero&&(lastCockpitFlight!==cockpitFlight||stamp-lastCockpitObservation>=((S.flight.physicalTransfer?.cabinView||S.flight.simOrbit?.cabinView)?200:2000))){
  lastCockpitFlight=cockpitFlight;lastCockpitObservation=stamp;
  const observation=physicalObserverState();
  destinationReturnModel.updateCockpit(UniverseCabinHero.orbitalData(observation,S.flight.physicalTransfer,S.flight.simOrbit));
 }
 const cabinView=!!(destinationReturnModel?.group.visible&&destinationReturnModel.cabinCamera&&(S.flight.physicalTransfer?.cabinView||(!S.flight.physicalTransfer&&S.flight.simOrbit?.cabinView)));
 const craftView=S.flight.physicalTransfer||S.flight.simOrbit;


 if(craftView&&typeof syncDestinationStopAliases==="function")syncDestinationStopAliases(craftView);
 if(!cabinView&&craftView?.cameraOrbit&&(destinationReturnModel?.group.visible||destinationDragonX?.group.visible||destinationLanderModel?.group.visible)){
  const cv=craftView.cameraOrbit,offset=_cabinOffset.copy(worldCamera.position).sub(_destOriginV),up=_cabinUp.copy(worldCamera.up).normalize();
  const LC=window.UniverseLaunchCam;
  if(LC?.orbitPoseInto){




   _baseArr114[0]=offset.x;_baseArr114[1]=offset.y;_baseArr114[2]=offset.z;
   _upArr114[0]=up.x;_upArr114[1]=up.y;_upArr114[2]=up.z;
   LC.orbitPoseInto(cv,_baseArr114,_upArr114,cv.yaw,cv.pitch,cv.zoom,_posArr114,_camUpArr114);
   worldCamera.position.set(_posArr114[0]+_destOriginV.x,_posArr114[1]+_destOriginV.y,_posArr114[2]+_destOriginV.z);
   worldCamera.up.set(_camUpArr114[0],_camUpArr114[1],_camUpArr114[2]);
  }else{
   offset.applyAxisAngle(up,cv.yaw);
   const right=_cabinRight.crossVectors(offset,up);
   if(right.lengthSq()<1e-12)right.crossVectors(offset,Math.abs(up.x)<.9?_destZeroV.set(1,0,0):_destZeroV.set(0,0,1));
   right.normalize();offset.applyAxisAngle(right,cv.pitch);
   worldCamera.position.copy(offset.multiplyScalar(cv.zoom)).add(_destOriginV);
  }
  worldCamera.fov=cv.fov||60;

  const recovery=craftView.visualReport?.recovery,rv=craftView.state?.returnVehicle;
  if(recovery?.count&&rv&&!craftView.cabinView){













   const extentR=recovery.extentRadiusM>0?recovery.extentRadiusM:
    (recovery.count===4?36:9);
   const topM=recovery.topM>0?recovery.topM:(recovery.count===4?50:16);
   const target=_poseLook.copy(_destOriginV)
    .addScaledVector(_poseUp,Math.max(0,topM*.42));
   const _off=offset.copy(worldCamera.position).sub(_destOriginV);
   const _cur=_off.length()||24;
   const _tanV=Math.tan((worldCamera.fov||60)*Math.PI/360);
   const _aspect=worldCamera.aspect>0?worldCamera.aspect:1.78;












   const _collapse=Math.max(0,Math.min(1,recovery.collapse||0));
   const _frameR=extentR;
   const _rel=_poseNormal.copy(_off)
    .addScaledVector(_poseUp,-topM*.42);
   const _curT=_rel.length()||_cur,_u=_rel.multiplyScalar(1/_curT);
   const _upU=_poseUp.dot(_u);
   const _need=window.UniverseRecovery?.frameNeedM?
    UniverseRecovery.frameNeedM(recovery,{fovDeg:worldCamera.fov||60,aspect:_aspect,upDotU:_upU}):
    Math.max(extentR,topM)*2.4;
   const _dist=Math.max(_curT,_need);
   worldCamera.position.copy(target).addScaledVector(_u,_dist);
   if(craftView)craftView._canopyFrame275={extentRadiusM:+extentR.toFixed(1),
    frameRadiusM:+_frameR.toFixed(1),collapse:+_collapse.toFixed(2),
    topM:+topM.toFixed(1),needM:Math.round(_need),distM:Math.round(_dist)};
   lookAt98(worldCamera,target);
  }else lookAt98(worldCamera,_destOriginV);
 }
 if(!cabinView&&marsStageVisual?.visible){
  const fit=UniverseMars.stageFrameDistance(worldCamera.fov,worldCamera.aspect);
  const center=_poseLook.set(0,fit.centerY,0).applyQuaternion(marsStageVisual.quaternion).add(_destOriginV);
  worldCamera.position.add(_cabinOffset.copy(center).sub(_destOriginV));


  lookAt98(worldCamera,center);
 }
 if(cabinView){
  const eye=destinationReturnModel.cabinCamera,mode=craftView?.cabinMode||'cabin';
  const direct=mode==='cabin'?null:window.UniverseCabinHero?.applyDirectCamera(THREE,destinationReturnModel.group,worldCamera,mode);


  if(direct){var _dr=craftView.cabinDirectReport||(craftView.cabinDirectReport={target:[0,0,0]});
   _dr.mode=direct.mode;_dr.baseFov=direct.baseFov;_dr.visible=direct.visible;_dr.total=direct.total;
   _dr.meshes=direct.meshes;_dr.localEye=direct.localEye;_dr.localTarget=direct.localTarget;_dr.normal=direct.normal;
   direct.target.toArray(_dr.target);}
  else craftView.cabinDirectReport=null;
  if(direct)worldCamera.position.add(_destOriginV);
  if(!direct){updateWorldMatrix98(eye,true,false);getWorldPosition98(eye,worldCamera.position);worldCamera.position.add(_destOriginV);  getWorldQuaternion98(eye,worldCamera.quaternion);}
  if(craftView?.cabinOrbit){worldCamera.rotateY(craftView.cabinOrbit.yaw);worldCamera.rotateX(craftView.cabinOrbit.pitch);}
  worldCamera.fov=Math.max(24,Math.min(100,(direct?.baseFov||eye.fov)*(craftView?.cabinOrbit?.zoom||1)));worldCamera.near=.025;
 }
 return cabinView;
}

function renderDestinationFrame(){
 try{var _Lc282=lcSurf();if(_Lc282?._census282Entries?.length)window.UniverseRuntime?.syncLightCensus282?.(_Lc282._census282Entries,worldRoot);}catch(e){}
 if(!S.view.destinationView)return false;
 selectWorldKind('destination');
 if(typeof lcCueTick==='function'&&(S.flight.physicalTransfer||S.flight.simOrbit))lcCueTick(null,null);
 _ensureDestScratch();
 ensureWorldScene();






 if(destinationActivation.id!==S.view.destinationView.id){
  destinationActivation={id:S.view.destinationView.id,frames:0,programsAtPrevFrameStart:null};
  try{window.UniverseFlightRecorder?.event('destination-activation',{id:S.view.destinationView.id,prebuilt:destinationPrebuilt.has(S.view.destinationView.id),staged:!!(window.UniverseRuntime?.mobile&&!qaMode)},true);}catch(e){}
 }
 destinationActivation.frames++;
 var destStageFrames=destinationActivation.frames;



 var destMobile=constrainedDevice();
 var destStaged=!!(destMobile&&!qaMode&&!destinationPrebuilt.has(S.view.destinationView.id));
 _destBudgetArg.mobile=!!(destMobile&&!qaMode);_destBudgetArg.constrained=destMobile;_destBudgetArg.prebuilt=destinationPrebuilt.has(S.view.destinationView.id);
 var destBudget;
 if(window.UniverseAnticipate&&UniverseAnticipate.destinationActivationBudget)destBudget=UniverseAnticipate.destinationActivationBudget(_destBudgetArg);
 else{_destBudgetFallback.newBodiesPerFrame=destStaged?1:Infinity;_destBudgetFallback.detailFrame=destStaged?2:1;_destBudgetFallback.atmosphereFrame=destStaged?3:1;destBudget=_destBudgetFallback;}
 var destNewBodyBudget=destBudget.newBodiesPerFrame,destNewBodies=0;




 if(constrainedDevice()&&!qaMode){var _dh=window.__heavyHolder?window.__heavyHolder():null;if(_dh&&_dh!=='destination-building')destNewBodyBudget=0;}


 var _progNow=renderer.info?.programs?.length??null;
 if(destStageFrames<=8){try{window.UniverseFlightRecorder?.event('destination-activation-frame',{id:S.view.destinationView.id,frame:destStageFrames,prebuilt:destinationPrebuilt.has(S.view.destinationView.id),programs:_progNow,programsDeltaSincePrevFrame:(destinationActivation.programsAtPrevFrameStart==null||_progNow==null)?null:_progNow-destinationActivation.programsAtPrevFrameStart,newBodiesPerFrame:destNewBodyBudget===Infinity?null:destNewBodyBudget,maxNewProgramsPerFrame:destBudget.maxNewProgramsPerFrame===Infinity?null:destBudget.maxNewProgramsPerFrame},false)  ;}catch(e){}}
 destinationActivation.programsAtPrevFrameStart=_progNow;
 var view=S.view.destinationView,origin=view.observerKm;
 {const _tb=UniverseRealism.BODIES[view.id],_clear=Math.max(0,(view.rangeKm-(view.surfaceRadiusKm||_tb?.radiusKm||0))*1000);









  const _ek277=bodyPositionKmInto('earth',null,_earthKm);
  let _sunDot277=0;
  if(_ek277){const _el277=Math.hypot(_ek277[0],_ek277[1],_ek277[2])||1;
   _sunDot277=-(_ek277[0]*view.offset[0]+_ek277[1]*view.offset[1]+_ek277[2]*view.offset[2])/_el277;}
  const _day277=Math.max(0,Math.min(1,(_sunDot277+.12)/.35)),_sky277=SURF_SKY[view.id];
  driveSceneState({altitudeM:_clear,clearanceM:_clear,
   backgroundDay:_sky277?_cfgBgColor.set(_sky277.zen).multiplyScalar(_day277).add(_sky304Night.setRGB(.004+.030*(window.__splashLight303?.moonlightLevel||0),.006+.042*(window.__splashLight303?.moonlightLevel||0),.010+.065*(window.__splashLight303?.moonlightLevel||0)).multiplyScalar(1-_day277)):_sceneBgSpace,
   fogColor:_sky277?_cfgFogColor.set(_sky277.hor):_sceneBgSpace,
   fogFarBase:60000,dayMix:_day277,environmentIntensity:1});


  if(view.id==='earth'&&_clear<50000)window.__splash285={sunDot277:_sunDot277,day277:_day277,clearM:_clear,viewId:view.id,rangeKm:view.rangeKm,surfaceRadiusKm:view.surfaceRadiusKm??null,offset:view.offset.slice(),bg:worldScene.background?.toArray?.().map(v=>+v.toFixed(4)),fog:worldScene.fog?.color?.toArray?.().map(v=>+v.toFixed(4)),fogNear:worldScene.fog?.near,fogFar:worldScene.fog?.far,simMs:S.clock.simMs};}
 if(!destinationStars&&realStars&&destStageFrames>=(destBudget.detailFrame||1)){



  destinationStars=makeSimulationSky();destinationStars.scale.setScalar(DEST_STAR_SCALE);  orientAppSky(destinationStars,(_destZeroV||(_destZeroV=new THREE.Vector3())).set(0,0,0));worldAdd(destinationStars,'destination');
 }
 if(destinationStars)setSkyOpacity(destinationStars,SETTINGS.stars?1:0);
 destinationMeshes.forEach(_hideDestMesh);destinationAtmospheres.forEach(_hideDestMesh);
 if(marsStageVisual){
  marsStageVisual.visible=false;
  if(!S.flight.physicalTransfer?.marsStage?.active)releaseMarsStage();
 }
 if(destinationReturnModel)destinationReturnModel.group.visible=false;
 if(destinationLanderModel)destinationLanderModel.group.visible=false;
 if(destinationDragonX)destinationDragonX.group.visible=false;
 destinationCloseTerrain.forEach(_hideDestMesh);



 _destOriginM[0]=origin[0]*1000;_destOriginM[1]=origin[1]*1000;_destOriginM[2]=origin[2]*1000;
 _destOriginV.set(_destOriginM[0],_destOriginM[1],_destOriginM[2]);
 worldRoot.position.set(-_destOriginM[0],-_destOriginM[1],-_destOriginM[2]);
 if(destinationStars)destinationStars.position.copy(_destOriginV);
 driveEarthGroup(view);




 if(destStageFrames%120===1){try{var _padDistM=Math.max(1,(view.rangeKm-(UniverseRealism.BODIES.earth.radiusKm||6371))*1000);(typeof lcSurf==='function'?lcSurf():null)?.model?.distanceResidency?.(_padDistM);}catch(e){}}
 var targetPoint=null,far=DEST_FAR_FLOOR_M,near=Infinity;
 const unique=_destBodyIds(view.id);
 for(const id of unique){
  var b=UniverseRealism.BODIES[id],pm=physicalBodyInto(id,S.clock.simMs,_pbScratch);if(!pm||!b)continue;
  const projected=_destProjected;projected[0]=(pm[0]-_destOriginM[0])*1;projected[1]=(pm[1]-_destOriginM[1])*1;projected[2]=(pm[2]-_destOriginM[2])*1;
  const offset=_destOffset;offset[0]=projected[0]/1000;offset[1]=projected[1]/1000;offset[2]=projected[2]/1000;var range=Math.hypot(offset[0],offset[1],offset[2]);
  if(id!==view.id&&range<=b.radiusKm)continue;

  const diameter=b.radiusKm*2,angle=diameter/range;
  if(id!==view.id&&angle<.00013)continue;
  if(id==='earth'&&earthGroupReady()){



   far=Math.max(far,(range+(b.equatorialRadiusKm||b.radiusKm)*3)*1100);
   near=Math.min(near,Math.max(.001,(range-(b.equatorialRadiusKm||b.radiusKm)*1.02)*400));
   if(id===view.id)targetPoint=_destTargetPoint.set(pm[0],pm[1],pm[2]);
   if(range-b.radiusKm<2500)prepareEarthCloudAtlas();
   continue;
  }
  if(id!==view.id&&!destinationMeshes.has(id)&&destNewBodies>=destNewBodyBudget)continue;
  var _destWasCached=destinationMeshes.has(id);
  var r=destinationObject(id);if(r)r.lastRangeM=range*1000;
  if(r&&!_destWasCached)destNewBodies++;
  if(!r){


   if(id===view.id&&(isDataOnlyCraft(id)||id==='halley')){targetPoint=_destTargetPoint.set(pm[0],pm[1],pm[2]);  near=Math.min(near,Math.max(.001,range*.01));far=Math.max(far,range*2000);}
   continue;
  }
  if(r.src.isMesh){const near=destinationNear(id,range-(b.equatorialRadiusKm||b.radiusKm));if(near&&(id==='earth'||id==='moon'||id==='mars')&&!destinationTerrainReady.has(id)&&!destinationRelief.has(id))prepareDestinationRelief(id).then(t=>{if(t)destinationTerrainReady.set(id,t);});const terrain=destinationTerrainReady.get(id);if(near&&terrain)touchDestinationRelief(id);r.mesh.geometry=near&&terrain?terrain.geometry:(r.baseGeometry||r.src.geometry);  }
  far=Math.max(far,(range+(b.equatorialRadiusKm||b.radiusKm)*3)*1100); near=Math.min(near,Math.max(.001,(range-(b.equatorialRadiusKm||b.radiusKm)*1.02)*400));
  r.mesh.position.set(pm[0],pm[1],pm[2]);  r.mesh.quaternion.copy(id===view.id&&view.bodyQuaternion?view.bodyQuaternion:canonicalBodyOrientation(id,S.clock.simMs,_qScratch())||r.src.quaternion);
  r.mesh.scale.setScalar(r.ratio*1000);  r.mesh.visible=true;







  if(id===view.id||angle>0.002)window.UniverseBaseTextures?.trigger(id,'approach',(id==='moon'||id==='sun')&&window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.upfront:undefined);







  if(r.src?.material?.map&&r.mesh?.material&&!Array.isArray(r.mesh.material)&&r.mesh.material!==r.src.material&&r.mesh.material.map!==r.src.material.map&&!(typeof destinationDetail!=='undefined'&&destinationDetail&&destinationDetail.id===id&&r.mesh.material===destinationDetail.material)){r.mesh.material.map=r.src.material.map;if(r.mesh.material.color)r.mesh.material.color.set(0xffffff);r.mesh.material.needsUpdate=true;if(r.baseMaterial&&r.baseMaterial!==r.mesh.material&&r.baseMaterial.map!==r.src.material.map){r.baseMaterial.map=r.src.material.map;if(r.baseMaterial.color)r.baseMaterial.color.set(0xffffff);r.baseMaterial.needsUpdate=true;}} if(id==='earth'&&range-b.radiusKm<2500)prepareDestinationDetail('earth',range);
  if(id===view.id)targetPoint=_destTargetPoint.copy(r.mesh.position);
 }
 if(!targetPoint)return false;
 if(destinationDetail&& (destinationDetail.id!==view.id||view.rangeKm-UniverseRealism.BODIES[view.id].radiusKm>3200))releaseDestinationDetail();
 if(destStageFrames>=(destBudget.detailFrame||1)){
  if(view.id==='moon'||view.id==='mars'||view.id==='earth')prepareDestinationDetail(view.id,view.rangeKm);
  if(view.id==='earth'&&view.rangeKm-UniverseRealism.BODIES.earth.radiusKm<2500)prepareEarthCloudAtlas();
 }


 const tf=S.flight.physicalTransfer,terrainApi=window.UniverseDescentVisual;


 const targetMesh=destinationMeshes.get(view.id)||(view.id==='earth'&&earthGroupReady()&&_earthCanonicalQ?{mesh:{quaternion:_earthCanonicalQ,position:(_earthCentreV||(_earthCentreV=new THREE.Vector3())).set(_earthCentreM[0],_earthCentreM[1],_earthCentreM[2]),material:earthCont().globeFar.material},src:{material:earthCont().globeFar.material}}:null);
 const marsAlt=view.rangeKm-3389.5;
 if(window.UniverseMars&&view.id==='mars'&&targetMesh&&marsAlt>8&&marsAlt<1500&&
     targetMesh.mesh.geometry===destinationTerrainReady.get('mars')?.geometry){
  marsTiles??=UniverseMars.createTiles(THREE,
    url=>acquireSharedTexture(url,'mars-orbit',UniverseRuntime.BASE_TEX_PRIORITY.essential),
    tex=>releaseSharedTexture(tex,'mars-orbit',true));
  const dir=_destLocalDir.fromArray(view.offset).applyQuaternion(_poseInvQ.copy(targetMesh.mesh.quaternion).invert()).normalize();
  marsTiles.update(targetMesh.mesh,dir,constrainedDevice()?2:4);
 }else marsTiles?.clear();
 const contactDem=(tf&&tf.to===view.id?tf.contactDem:null);
 if(contactDem&&terrainApi&&targetMesh?.src.material&&!Array.isArray(targetMesh.src.material)){
  const R=UniverseRealism.BODIES[view.id],alt=(view.rangeKm-(view.surfaceRadiusKm||R.radiusKm))*1000;
  if(alt<8000){
   const q=targetMesh.mesh.quaternion,localDir=_destLocalDir.set(view.offset[0],view.offset[1],view.offset[2]).applyQuaternion(_poseInvQ.copy(q).invert()).normalize();
   _destDirArr[0]=localDir.x;_destDirArr[1]=localDir.y;_destDirArr[2]=localDir.z;
   const geo=terrainApi.geo(_destDirArr);
   var _patchBuilt=0;
   for(const spec of _DEST_PATCH_SPECS){
    if(alt>=spec.threshold)continue;
    if(constrainedDevice()&&!qaMode&&_patchBuilt>=1&&!destinationCloseTerrain.has(spec.key))continue;
    let patch=destinationCloseTerrain.get(spec.key);const center=terrainApi.surface(view.id,contactDem,geo.lat,geo.lon);if(!center)continue;
    if((!patch||patch.id!==view.id||patch.dem!==contactDem||Math.hypot(center[0]-patch.data.center[0],center[1]-patch.data.center[1],center[2]-patch.data.center[2])>spec.shift)&&!(constrainedDevice()&&!qaMode&&_patchBuilt>=1)){
     patch?.dispose();const data=terrainApi.patchData(view.id,contactDem,geo.lat,geo.lon,spec.span,spec.n);
     if(!data){destinationCloseTerrain.delete(spec.key);continue;}
     patch=terrainApi.makeTerrain(THREE,data,targetMesh.mesh.material,view.id);patch.id=view.id;  patch.dem=contactDem;destinationCloseTerrain.set(spec.key,patch);worldAdd(patch.mesh,'destination');_patchBuilt++;
    }
    if(!patch)continue;
    const anchor=_destAnchor.set(patch.data.center[0],patch.data.center[1],patch.data.center[2]).applyQuaternion(q).add(targetMesh.mesh.position);
    patch.syncMaterial(view.id,targetMesh.mesh.material);


    if(view.id==='earth'&&earthGroupReady())window.UniverseContinuousEarth?.patchEarthMaterial(patch.mesh.material,0,earthCont()._photoU);
    patch.mesh.position.copy(anchor);patch.mesh.quaternion.copy(q);patch.mesh.scale.setScalar(1);  patch.mesh.visible=!window.__qa285Hide?.patches;patch.mesh.renderOrder=spec.key==='footprint'?3:spec.key==='local'?2:1;  patch.mesh.material.polygonOffsetFactor=-patch.mesh.renderOrder;patch.mesh.material.polygonOffsetUnits=-patch.mesh.renderOrder;
   }

   const coverage=UniverseRealism.localSurveyCoverage(contactDem,geo.lat,geo.lon),photoKey='photo-'+view.id;
   if(coverage&&Math.max(Math.abs(coverage.x),Math.abs(coverage.z))<1800&&alt<2200&&(view.id==='moon'||view.id==='mars')){
    if(!destinationCloseTerrain.has(photoKey)&&!destinationPhotoLoads.has(photoKey)&&!(constrainedDevice()&&!qaMode&&_patchBuilt>=1)){
     const id=view.id,dem=contactDem;
     const promise=terrainApi.makeRegisteredPhoto(THREE,id,dem,targetMesh.src.material).then(p=>{if(p){p.id=id;p.dem=dem;destinationCloseTerrain.set(photoKey,p);worldAdd(p.mesh,'destination');}}).catch(e=>console.warn('Registered descent photograph unavailable',e.message)).finally(()=>destinationPhotoLoads.delete(photoKey));
     destinationPhotoLoads.set(photoKey,promise);
    }
    const p=destinationCloseTerrain.get(photoKey);
    if(p&&p.dem===contactDem){
     const anchor=_destAnchor.set(p.data.center[0],p.data.center[1],p.data.center[2]).applyQuaternion(q).add(targetMesh.mesh.position);
     p.mesh.position.copy(anchor);p.mesh.quaternion.copy(q);p.mesh.scale.setScalar(1);  p.mesh.visible=true;
    }
   }
  }
 }
 var targetKm=bodyPositionKmInto(view.id,null,_destTargetKm),sdir=_destSdir.set(targetKm[0],targetKm[1],targetKm[2]).negate().normalize();
 if(sdir.lengthSq()<.1)sdir.set(1,0,0);
 worldSun.position.copy(_destOriginV).addScaledVector(sdir,200);worldSun.target.position.copy(_destOriginV);worldSun.color.set(0xffffff);worldSun.intensity=3.2;worldSun.shadow.intensity=0;worldHemi.color.set(0xdfeaff);worldHemi.groundColor.set(0x2a2f3a);
 const targetBody=UniverseRealism.BODIES[view.id],targetRec=destinationMeshes.get(view.id),profile=UniversePhysicalAtmosphere.profiles[view.id];
 if(profile&&targetRec&&!(view.id==='earth'&&earthGroupReady())){  const localR=view.surfaceRadiusKm||targetBody.radiusKm,key=view.id;let atmosphere=destinationAtmospheres.get(view.id);if(atmosphere&&atmosphere.key!==key){atmosphere.mesh.removeFromParent();queueDispose(atmosphere.mesh.geometry);queueDispose(atmosphere.mesh.material);destinationAtmospheres.delete(view.id);atmosphere=null;}if(!atmosphere&&destStageFrames>=(destBudget.atmosphereFrame||1)){atmosphere=UniversePhysicalAtmosphere.attach(THREE,worldRoot,targetPoint,{id:view.id,radiusKm:localR,unitsPerKm:1000,centered:true,fastLookup:!qaMode})  ;if(atmosphere){atmosphere.key=key;atmosphere.mesh.userData.worldKind='destination';destinationAtmospheres.set(view.id,atmosphere);}}if(atmosphere){atmosphere.mesh.position.copy(targetPoint);  atmosphere.mesh.visible=true;atmosphere.setRadius(localR);
 if(view.id==='mars'&&window.UniversePhysics?.marsWeather){
  const weather=UniversePhysics.marsWeather(S.clock.simMs,0,view.offset,[sdir.x,sdir.y,sdir.z],canonicalBodyOmega('mars',S.clock.simMs));
  atmosphere.setMarsDust?.(weather.opacity);atmosphere.mesh.userData.marsWeather=weather;
 }
 atmosphere.setSun(sdir,Math.max(0.02,Math.min(6.7,1/Math.pow(Math.max(.1,Math.hypot(...targetKm)/149597870.7),2))));atmosphere.update(worldCamera,1000,_destEyeRelV.copy(worldCamera.position).add(worldRoot.position));  }}

 if(destinationStars){const altitude=Math.max(0,view.rangeKm-(view.surfaceRadiusKm||targetBody.radiusKm)),sunAltitude=sdir.x*view.offset[0]+sdir.y*view.offset[1]+sdir.z*view.offset[2];



  if(profile&&window.UniverseEnv){const sunAltDeg=Math.asin(Math.max(-1,Math.min(1,sunAltitude)))*180/Math.PI;const mLim=UniverseEnv.skyRig({sunElevationDeg:sunAltDeg,altitudeM:altitude,kind:view.id==='mars'?'mars':'earth'}).limitingMag;  _destSkyOpts.limitingMag=mLim;_destSkyOpts.kind=view.id==='mars'?'mars':'earth';_destSkyOpts.airColumn=UniverseEnv.skyAirColumn169(altitude,_destSkyOpts.kind);_destSkyOpts.zenithWorld=view.offset;setSkyOpacity(destinationStars,SETTINGS.stars?1:0,_destSkyOpts);}
  else setSkyOpacity(destinationStars,SETTINGS.stars?1:0);
   }
 var size=renderer.getSize(_destSizeV);
 worldCamera.aspect=size.x/Math.max(1,size.y);if(!(S.flight.physicalTransfer||S.flight.simOrbit))worldCamera.fov=60;  worldCamera.near=Math.max(.001,Math.min(near,view.rangeKm*50,DEST_STAR_RADIUS_M/2));worldCamera.far=far;  worldCamera.position.copy(_destOriginV);
 worldCamera.up.set(0,1,0);{const _ty=targetPoint.y-_destOriginV.y,_tl=Math.hypot(targetPoint.x-_destOriginV.x,_ty,targetPoint.z-_destOriginV.z)||1;if(Math.abs(_ty/_tl)>.98)worldCamera.up.set(0,0,1);}
 if(view.horizonDirection){worldCamera.up.set(...view.offset);lookAt98(worldCamera,_destLookV.set(...view.horizonDirection).multiplyScalar(view.rangeKm*1000).add(_destOriginV));worldCamera.near=10;}else lookAt98(worldCamera,targetPoint);






 const _obsFlight=S.flight.physicalTransfer||S.flight.simOrbit;
 const _obsState=isObservation()?observerCam:(_obsFlight&&!_obsFlight.chase&&!_obsFlight.cleanDragonChase&&!_obsFlight.cabinView?_obsFlight.lookOrbit:null);
 if(_obsState){
  var _baseDir=view.horizonDirection?_destBaseDir.set(view.horizonDirection[0],view.horizonDirection[1],view.horizonDirection[2]).normalize():_destBaseDir.copy(targetPoint).sub(_destOriginV).normalize();
  var up0=_destUp0.copy(worldCamera.up).normalize();










  var lookDir;
  _destBaseArr[0]=_baseDir.x;_destBaseArr[1]=_baseDir.y;_destBaseArr[2]=_baseDir.z;
  _destUpArr[0]=up0.x;_destUpArr[1]=up0.y;_destUpArr[2]=up0.z;
  if(window.UniverseLaunchCam?.observerTransportLookInto){
   UniverseLaunchCam.observerTransportLookInto(_obsState,_destBaseArr,_destUpArr,_obsState.yaw,_obsState.pitch,_destLookArr,_destCamUpArr,view.id+':'+(view.horizonDirection?'h':'c'));
   worldCamera.up.set(_destCamUpArr[0],_destCamUpArr[1],_destCamUpArr[2]);
   lookDir=_destLookDir.set(_destLookArr[0],_destLookArr[1],_destLookArr[2]);
  }else if(window.UniverseLaunchCam?.observerLookDirInto){
   UniverseLaunchCam.observerLookDirInto(_destBaseArr,_destUpArr,_obsState.yaw,_obsState.pitch,_destLookArr);
   lookDir=_destLookDir.set(_destLookArr[0],_destLookArr[1],_destLookArr[2]);
  }else if(window.UniverseLaunchCam?.observerLookDir){
   var _ld=UniverseLaunchCam.observerLookDir(_destBaseArr,_destUpArr,_obsState.yaw,_obsState.pitch);
   lookDir=_destLookDir.set(_ld[0],_ld[1],_ld[2]);
  }else lookDir=_baseDir;
  lookAt98(worldCamera,lookDir.multiplyScalar(view.rangeKm*1000).add(_destOriginV));
  worldCamera.fov=window.UniverseLaunchCam?UniverseLaunchCam.observerFov(_obsState.zoom):Math.max(18,Math.min(90,60*_obsState.zoom));
 }



 if(worldCameraKind())controls.enabled=false;

 if(!poseDestinationVehicle(view,terrainApi,targetBody,sdir))return false;



 const cabinView=destinationCabinCamera();
 if(tf?.contact&&!tf.chase&&tf.contact.lowSpeed){worldCamera.position.addScaledVector(_destUpV.set(view.offset[0],view.offset[1],view.offset[2]),1.7);worldCamera.near=.1;}




 if(!cabinView&&(destinationReturnModel?.group.visible||destinationDragonX?.group.visible||destinationLanderModel?.group.visible)){
  const _up=_destUpV.set(view.offset[0],view.offset[1],view.offset[2]),_altM=(view.rangeKm-(view.surfaceRadiusKm||targetBody.radiusKm))*1000;
  const _camAltM=_altM+_destEyeRelV.copy(worldCamera.position).sub(_destOriginV).dot(_up);
  if(_camAltM<2)worldCamera.position.addScaledVector(_up,(2-_camAltM));
 }

 const activeAtmosphere=destinationAtmospheres.get(view.id);if(activeAtmosphere?.mesh.visible)activeAtmosphere.update(worldCamera,1000,_destEyeRelV.copy(worldCamera.position).add(worldRoot.position));updateEarthGroupTiles(view);

 if(window.__splash285&&view.id==='earth'&&window.__splash285.simMs===S.clock.simMs){try{const _c285=earthCont(),_u285=_c285?.atmosphere?.mesh?.material?.uniforms,_cap285=destinationReturnModel?.group,_rel285=_cap285?worldCamera.position.clone().sub(_destOriginV):null,_fwd285=new THREE.Vector3();worldCamera.getWorldDirection(_fwd285);
  Object.assign(window.__splash285,{camRelM:_rel285?.toArray().map(v=>+v.toFixed(2)),camUp:worldCamera.up.toArray().map(v=>+v.toFixed(4)),camFwd:_fwd285.toArray().map(v=>+v.toFixed(4)),camFwdDotUp:+(_fwd285.x*view.offset[0]+_fwd285.y*view.offset[1]+_fwd285.z*view.offset[2]).toFixed(4),camRelDotUp:_rel285?+(_rel285.x*view.offset[0]+_rel285.y*view.offset[1]+_rel285.z*view.offset[2]).toFixed(2):null,camNear:worldCamera.near,camFar:worldCamera.far,earthSun:_c285?._photoU?.uSunW168?.value?.toArray?.().map(v=>+v.toFixed(4))??null,earthSunDotUp:_c285?._photoU?.uSunW168?.value?+(_c285._photoU.uSunW168.value.x*view.offset[0]+_c285._photoU.uSunW168.value.y*view.offset[1]+_c285._photoU.uSunW168.value.z*view.offset[2]).toFixed(4):null,atmoSun:_u285?.sunDir?.value?.toArray?.().map(v=>+v.toFixed(4))??null,atmoEyeKm:_u285?.eyeKm?.value?.toArray?.().map(v=>+v.toFixed(3))??null,atmoEyeLenKm:_u285?.eyeKm?.value?+_u285.eyeKm.value.length().toFixed(3):null,atmoRadiusKm:_u285?.radius?.value??null,atmoGroundOccluded:_u285?.groundOccluded?.value??null,atmoSolar:_u285?.solar?.value??null,lodNear:_c285?.lodNear??null,earthGroupVisible:_c285?.group?.visible??null,surfaceVisible:_c285?.surface?.visible??null,globeFarVisible:_c285?.globeFar?.visible??null,cloudsVisible:_c285?.clouds?.visible??null,atmoVisible:_c285?.atmosphere?.mesh?.visible??null,tileResident:_c285?.tiles?.stats?.resident??null,capVisible:_cap285?.visible??null,capQuat:_cap285?.quaternion?.toArray?.().map(v=>+v.toFixed(4))??null,starsVisible:destinationStars?.visible??null,camDistM:_rel285?+_rel285.length().toFixed(2):null,sunIntensity:worldSun.intensity,ambientIntensity:worldAmbient.intensity,hemiIntensity:worldHemi.intensity,renderPasses:(view.renderPasses||[]).slice()});}catch(e){window.__splash285.err=String(e).slice(0,200);}}
 worldCamera.updateProjectionMatrix();
 const closePatches=_destClosePatches;closePatches.length=0;for(const p of destinationCloseTerrain.values())if(p.mesh.visible)closePatches.push(p);const foreground=_destForeground;foreground.clear();for(const p of closePatches)foreground.add(p.mesh);
 if(destinationLanderModel?.group.visible)foreground.add(destinationLanderModel.group);
 if(destinationDragonX?.group.visible)foreground.add(destinationDragonX.group);
 if(destinationReturnModel?.group.visible)foreground.add(destinationReturnModel.group);
 if(marsStageVisual?.visible)foreground.add(marsStageVisual);










 const capsuleVisible=!!destinationReturnModel?.group.visible;









 const _renderDest197=()=>{worldCamera.position.add(worldRoot.position);
  try{renderer.render(worldScene,worldCamera);}
  finally{worldCamera.position.sub(worldRoot.position);





   updateWorldMatrix98(worldCamera,true,false);}};
 const trace=S.view.destinationView.renderPasses||(S.view.destinationView.renderPasses=[]);trace.length=0;
 const partition=!!(typeof renderer.clearDepth==='function'&&(closePatches.length||capsuleVisible||destinationDragonX?.group.visible||destinationLanderModel?.group.visible)&&foreground.size);
 if(tf?.visualReport)tf.visualReport.depthPartition=partition?'near-ground depth pass':'single scene pass';
 try{
  if(!partition){worldAmbient.intensity=.30+.45*Math.max(0,Math.min(1,(targetBody.radiusKm/view.rangeKm)**2))*(view.id==='earth'?1:.5);worldHemi.intensity=worldAmbient.intensity*.75;  _renderDest197();trace.push('single-scene');}
  else{
   const savedObj=_destSavedObj,savedVis=_destSavedVis;savedObj.length=0;savedVis.length=0;for(const o of worldRoot.children){if(o.userData?.worldKind!=='destination'&&o.userData?.worldKind!=='rig')continue;savedObj.push(o);savedVis.push(o.visible);}  const background=worldScene.background,autoClear=renderer.autoClear,farPlane=worldCamera.far,nearPlane=worldCamera.near;




   if(earthGroupReady()){const _eg=earthCont().group;savedObj.push(_eg);savedVis.push(_eg.visible);}
   window.UniverseContinuousEarth?.snapshotEarthVisibility(earthGroupReady()?earthCont():null,_earthNestedObj,_earthNestedVis);
   const atmosphereObjects=_destAtmoSet;atmosphereObjects.clear();for(const [aid,a] of destinationAtmospheres){if(aid==='earth'&&earthGroupReady())continue;atmosphereObjects.add(a.mesh);}
   const earthAtmoVisible=!!(earthGroupReady()&&earthCont().group.visible&&earthCont().atmosphere?.mesh?.visible);
   const atmosphereWasVisible=earthAtmoVisible||!!(activeAtmosphere?.mesh.visible&&!(earthGroupReady()&&view.id==='earth'));
   try{
    worldAmbient.intensity=window.__qa285Ambient??.14;worldHemi.intensity=window.__qa285Ambient?window.__qa285Ambient*.64:.09;
    _destSelect(0);
    worldCamera.near=Math.max(nearPlane,Math.min(near,view.rangeKm*50,DEST_STAR_RADIUS_M/2));worldCamera.updateProjectionMatrix();
    renderer.autoClear=true;_renderDest197();trace.push('distant-world');



    renderer.autoClear=false;worldScene.background=null;
    if(atmosphereWasVisible&&!closePatches.length){
     _destSelect(1);_renderDest197();trace.push('distant-atmosphere');
    }

    renderer.clearDepth();trace.push('clear-depth');
    _destSelect(2);
    worldCamera.far=Math.min(farPlane,closePatches.length?200000:marsStageVisual?.visible?Math.max(300,worldCamera.position.distanceTo(_destOriginV)+160):Math.max(300,((S.flight.physicalTransfer||S.flight.simOrbit)?.['camera'+'Orbit']?.zoom||1)*24*1.2  ));  worldCamera.near=cabinView?.025:Math.max(.15,Math.min(nearPlane,.5));worldCamera.updateProjectionMatrix();


    const camPos=_destCamPos.copy(worldCamera.position),sunPos=_destSunPos.copy(worldSun.position),sunIntensity=worldSun.intensity,shadowCam=worldSun.shadow?.camera;
    let shadowBounds=null;
    if(shadowCam){shadowBounds=_destShadowBounds;shadowBounds.left=shadowCam.left;shadowBounds.right=shadowCam.right;shadowBounds.top=shadowCam.top;shadowBounds.bottom=shadowCam.bottom;shadowBounds.near=shadowCam.near;shadowBounds.far=shadowCam.far;}
    const normalBias=worldSun.shadow?.normalBias;
    const oldEnvironmentIntensity=worldScene.environmentIntensity;
    const oldShadowIntensity=worldSun.shadow?.intensity,oldShadowBias=worldSun.shadow?.bias,oldSunTarget=_destSunTarget.copy(worldSun.target.position);
    let metreShadow=false;
    try{
     if(closePatches.length)worldSun.intensity=1.35;
     if(capsuleVisible){
      const sunDistanceAU=Math.hypot(targetKm[0],targetKm[1],targetKm[2])/149597870.7;
      const solar=Math.min(8,1/Math.max(.01,sunDistanceAU*sunDistanceAU));
      {const _tdx=targetPoint.x-_destOriginV.x,_tdy=targetPoint.y-_destOriginV.y,_tdz=targetPoint.z-_destOriginV.z,_tpLen=Math.hypot(_tdx,_tdy,_tdz)||1;
       _destDirArr[0]=_tdx/_tpLen;_destDirArr[1]=_tdy/_tpLen;_destDirArr[2]=_tdz/_tpLen;}
      _destSunArr[0]=sdir.x;_destSunArr[1]=sdir.y;_destSunArr[2]=sdir.z;



      if(!worldScene.environment||worldScene.environment===_orbitalEnvTexture){const reflected=window.UniverseCinematic?.orbitalEnvironment(THREE,renderer,view.id,_destDirArr,_destSunArr,targetBody.radiusKm/view.rangeKm,solar);if(reflected&&!worldScene.environment){worldScene.environment=reflected;_orbitalEnvTexture=reflected;}}
      worldScene.environmentIntensity=1;





      const craftKm=_destCraftKm;
      craftKm[0]=targetKm[0]+view.offset[0]*view.rangeKm;
      craftKm[1]=targetKm[1]+view.offset[1]*view.rangeKm;
      craftKm[2]=targetKm[2]+view.offset[2]*view.rangeKm;
      const eclipseFactor=shadowFactorAtKm(craftKm,view.id);
      const eclipse=eclipseFactor<=0.02;
      worldSun.intensity=2.65*solar*eclipseFactor;
      {const _phase=.5+.5*(sdir.x*view.offset[0]+sdir.y*view.offset[1]+sdir.z*view.offset[2]),_solid=Math.max(0,Math.min(1,(targetBody.radiusKm/view.rangeKm)**2)),_alb=view.id==='earth'?1:view.id==='moon'?.35:view.id==='mars'?.5:.5;worldAmbient.intensity=window.__qa285FgAmbient??.30+.45*_phase*_solid*_alb;if(cabinView&&!window.__qa285FgAmbient)worldAmbient.intensity*=.45;worldHemi.intensity=worldAmbient.intensity*.75;     if(tf?.visualReport)tf.visualReport.bounceIntensity=worldAmbient.intensity;}



      if(cabinView){worldSun.intensity*=.30;worldScene.environmentIntensity=.36;}


      if(!eclipse&&!closePatches.length&&shadowCam&&renderer.shadowMap){
       metreShadow=true;worldSun.shadow.intensity=1;
       worldSun.position.copy(_destOriginV).addScaledVector(sdir,30);worldSun.target.position.copy(_destOriginV);
       shadowCam.left=-6;shadowCam.right=6;shadowCam.top=6;shadowCam.bottom=-6;shadowCam.near=.1;shadowCam.far=65;shadowCam.updateProjectionMatrix();
       worldSun.shadow.autoUpdate=false;const _shSz=constrainedDevice()?512:1024;if(worldSun.shadow.mapSize.x!==_shSz)worldSun.shadow.mapSize.set(_shSz,_shSz);  worldSun.shadow.normalBias=.004;worldSun.shadow.bias=-.000025;if(destinationShadowDirty('metre:'  +sdir.x.toFixed(3)+','+sdir.y.toFixed(3)+','+sdir.z.toFixed(3)+':'+(destinationReturnModel?destinationReturnModel.group.quaternion.x.toFixed(2)+','+destinationReturnModel.group.quaternion.y.toFixed(2)+','+destinationReturnModel.group.quaternion.z.toFixed(2)+','+destinationReturnModel.group.quaternion.w.toFixed(2):'')))worldSun.shadow.needsUpdate=true;
      }
     }
     if(closePatches.length&&atmosphereWasVisible){


      const patchSet=_destPatchSet;patchSet.clear();for(const p of closePatches)patchSet.add(p.mesh);
      const fgNear=worldCamera.near,fgFar=worldCamera.far;
      _destSelect(3);_renderDest197();trace.push('near-terrain');
      try{
       worldCamera.near=Math.max(nearPlane,Math.min(near,view.rangeKm*50,DEST_STAR_RADIUS_M/2));worldCamera.far=farPlane;worldCamera.updateProjectionMatrix();
       _destSelect(1);if(earthGroupReady())updateEarthGroupTiles(view);  if(activeAtmosphere&&!(earthGroupReady()&&view.id==='earth'))activeAtmosphere.update(worldCamera,1000,_destEyeRelV.copy(worldCamera.position).add(worldRoot.position));_renderDest197();trace.push('distant-atmosphere-after-terrain');
      }finally{worldCamera.near=fgNear;worldCamera.far=fgFar;worldCamera.updateProjectionMatrix();}
      _destSelect(4);
     }



     const nearExposure=renderer.toneMappingExposure;
     try{if(cabinView)renderer.toneMappingExposure=nearExposure*.78;_renderDest197();}
     finally{renderer.toneMappingExposure=nearExposure;}
     trace.push('near-vehicle');
    }finally{
     worldSun.position.copy(sunPos);worldSun.intensity=sunIntensity;
     worldScene.environmentIntensity=oldEnvironmentIntensity;
     if(metreShadow&&shadowCam){shadowCam.left=shadowBounds.left;shadowCam.right=shadowBounds.right;shadowCam.top=shadowBounds.top;shadowCam.bottom=shadowBounds.bottom;shadowCam.near=shadowBounds.near;shadowCam.far=shadowBounds.far;shadowCam.updateProjectionMatrix();worldSun.shadow.normalBias=normalBias;worldSun.shadow.bias=oldShadowBias;}
     if(worldSun.shadow)worldSun.shadow.intensity=oldShadowIntensity;worldSun.target.position.copy(oldSunTarget);
    }


   }finally{for(let i=0;i<savedObj.length;i++)savedObj[i].visible=savedVis[i];window.UniverseContinuousEarth?.restoreEarthVisibility(_earthNestedObj,_earthNestedVis);worldScene.background=background;  renderer.autoClear=autoClear;worldCamera.far=farPlane;worldCamera.near=nearPlane;worldCamera.updateProjectionMatrix();}
  }
 }finally{   }
 return true;
}

if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseCleanDragonOrbitCapture=async function(id='moon',altitudeKm=100,width=3840,height=2160){
 if(!['earth','moon','mars'].includes(id)||!Number.isFinite(altitudeKm)||altitudeKm<50)throw Error('Invalid Dragon proof orbit');
 const radius=UniverseRealism.BODIES[id].radiusKm;
 if(!S.flight.simOrbit||S.flight.simOrbit.id!==id||Math.abs(S.flight.simOrbit.orbitKm-radius-altitudeKm)>.001)enterOrbit(id,radius+altitudeKm,0);
 const orbit=S.flight.simOrbit;
 await prepareCleanDragon();
 if(S.flight.simOrbit!==orbit)throw Error('Orbit changed during capsule load');
 orbit.cleanDragonChase=true;
 renderDestinationFrame();
 await prepareDestinationDetail(id,radius+altitudeKm);
 const terrain=await prepareDestinationRelief(id);if(terrain)destinationTerrainReady.set(id,terrain);
 if(S.flight.simOrbit!==orbit)throw Error('Orbit changed during terrain load');
 const capture=UniverseDestinationCapture(width,height);
 if(!destinationReturnModel.group.visible||destinationDragonX?.group.visible)throw Error('Wrong spacecraft configuration');
 return {...capture,vehicle:'Original LUNX Crew Dragon V60',assetVariant:destinationReturnModel.variant,geometryPolicy:'source-identical non-image buffers; no lossy mobile simplification',reflectionPolicy:'planet radiance approximation; direct solar illumination and eclipse',atmosphereComposition:'distant atmosphere before near spacecraft',renderPasses:[...(S.view.destinationView.renderPasses||[])],rendererBackend:renderer.isWebGPURenderer?'webgpu':'webgl',exteriorFinish:destinationReturnModel.finishReport?.assemblies?.dragon||null,preservedAlbedo:destinationReturnModel.finishReport?.preservedAlbedo||0,authoredPaintPanels:destinationReturnModel.finishReport?.authoredDragonPaint||0,linerDepthBias:destinationReturnModel.finishReport?.linerDepthBias||0,cabinGlazing:destinationReturnModel.cabinHeroReport?.glazing||null,landingKit:false,altitudeKm:capture.rangeKm-radius};
};
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDestinationDetailReadyQA=async function(){
 if(!S.view.destinationView)throw Error('No live destination');
 const view=S.view.destinationView;
 renderDestinationFrame();
 const ready=view.id==='earth'&&earthGroupReady()?!!earthCont().atlas?.high:await prepareDestinationDetail(view.id,view.rangeKm);
 if(S.view.destinationView.id!==view.id)throw Error('Target changed');
 if(!ready)throw Error('Native high-resolution destination imagery unavailable');
 const map=view.id==='earth'&&earthGroupReady()?earthCont().atlas?.texture:destinationMeshes.get(view.id)?.mesh.material?.map;
 return {id:view.id,width:map?.image?.width||0,height:map?.image?.height||0};
};
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDestinationCapture=function(width=3840,height=2160){
 if((!S.flight.simOrbit&&!S.flight.physicalTransfer)||!S.view.destinationView||!simTrueScaleActive())throw Error('No live Simulation rendezvous or physical transfer');
 var size=renderer.getSize(new THREE.Vector2()),dpr=renderer.getPixelRatio();
 try{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<320||height<180||width>3840||height>2160)throw Error('Invalid capture dimensions');
  renderer.setPixelRatio(1);renderer.setSize(width,height,false);if(!renderDestinationFrame())throw Error('Missing actual target mesh');
  var captureId=S.view.destinationView.id,r=destinationMeshes.get(captureId),earthGroup=captureId==='earth'&&earthGroupReady()?earthCont().group:null,dataOnly=isDataOnlyCraft(captureId)||(captureId==='halley'&&!r),meshes=0,triangles=0,ring=false,meshWalkTruncated=0,meshWalkSharedSkipped=0;
  if(!r&&!earthGroup&&!dataOnly)throw Error('Missing actual target mesh');
  if(r?.mesh||earthGroup){ const seen=new Set(),stack=[earthGroup||r.mesh];let walked=0;while(stack.length){const o=stack.pop();if(!o||typeof o!=='object')continue;if(seen.has(o)){meshWalkSharedSkipped++;continue;}if(walked>=250000){meshWalkTruncated+=1+stack.length;break;}seen.add(o);walked++;if(o.isMesh&&o.visible){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;if(o.geometry.type==='RingGeometry')ring=true;}const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);}}
  return {png:renderer.domElement.toDataURL('image/png'),id:captureId,dataOnly,rangeKm:S.view.destinationView.rangeKm,actualRangeKm:Math.hypot(...physicalBody(captureId,S.clock.simMs).map((v,i)=>v/1000-S.view.destinationView.observerKm[i])),meshCount:meshes,triangles,ring,meshWalkTruncated,meshWalkSharedSkipped,renderPasses:[...(S.view.destinationView.renderPasses||[])],localTerrainPatches:[...destinationCloseTerrain.values()].filter(p=>p.mesh.visible).length,fov:worldCamera.fov,texture:{width:(earthGroup?earthCont().atlas?.texture:r?.mesh.material?.map)?.image?.width||0,height:(earthGroup?earthCont().atlas?.texture:r?.mesh.material?.map)?.image?.height||0,source:(earthGroup?earthCont().atlas?.texture:r?.mesh.material?.map)?.image?.src||null},cloudTexture:(earthGroup?earthCont().clouds?.material?.alphaMap:planetRecs.earth.clouds.material.alphaMap)?.image?.width||0,  cloudAtlas:window.UniverseCloudAtlas.report(),observerKm:S.view.destinationView.observerKm,offset:S.view.destinationView.offset,angularDeg:UniverseRealism.angularDiameterDeg(UniverseRealism.BODIES[captureId].radiusKm,S.view.destinationView.rangeKm),simulation:true,source:positionSource(captureId),date:new Date(S.clock.simMs).toISOString()};
 }finally{renderer.setPixelRatio(dpr);renderer.setSize(size.x,size.y,false);}
};


if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseCabinSurfaceAudit=function(){
 if(!destinationReturnModel||!(S.flight.simOrbit?.cabinView||S.flight.physicalTransfer?.cabinView))throw Error('Cabin view required');
 const model=destinationReturnModel.group;



 {const seen=new Set(),stack=[{o:model,d:0}];let walked=0,bad=false;while(stack.length){const it=stack.pop(),o=it.o;if(!o||typeof o!=='object')continue;if(seen.has(o)||it.d>2000||walked>=250000){bad=true;break;}seen.add(o);walked++;const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push({o:kids[i],d:it.d+1});}if(bad)throw Error('Cabin scene graph cyclic/shared/too deep for audit');}
 updateMatrixWorld98(model,true);updateMatrixWorld98(worldCamera,true);
 const ray=new THREE.Raycaster(),samples=[[-.72,.88],[-.5,.72],[0,.94],[0,.88],[.5,.72],[.72,.88],[-.8,.2],[.8,.2]];
 const visible=o=>{const seen=new Set();for(let n=o;n&&!seen.has(n);n=n.parent){seen.add(n);if(!n.visible)return false;}return true;};
 return samples.map(([x,y])=>{
  ray.setFromCamera(new THREE.Vector2(x,y),worldCamera);ray.ray.origin.add(worldRoot.position);
  const hit=intersect98(ray,model,true).find(h=>visible(h.object)&&h.object.material&&!h.object.userData.spacecraftGlazing);
  if(!hit)return {x,y,hit:null};
  const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex||0]:o.material;
  const path=[];let pathTruncated=0;{const seen=new Set();for(let n=o;n&&n!==model&&!seen.has(n);n=n.parent){seen.add(n);if(path.length>=2000){pathTruncated++;continue;}path.unshift(n.name);}}
  return {x,y,hit:o.name,path:path.join('/'),pathTruncated,material:m?.name,type:m?.type,color:m?.color?.toArray(),emissive:m?.emissive?.toArray(),emissiveIntensity:m?.emissiveIntensity,environmentIntensity:m?.envMapIntensity,roughness:m?.roughness,toneMapped:m?.toneMapped};
 });
};


if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDragonWindowProof=function(width=1386,height=780){
 if(!destinationReturnModel||!(S.flight.simOrbit?.cabinView||S.flight.physicalTransfer?.cabinView))throw Error('Cabin view required');
 const panes=[];let paneWalkTruncated=0,paneWalkSharedSkipped=0;
 {const seen=new Set(),stack=[destinationReturnModel.group];let walked=0;while(stack.length){const o=stack.pop();if(!o||typeof o!=='object')continue;if(seen.has(o)){paneWalkSharedSkipped++;continue;}if(walked>=250000){paneWalkTruncated+=1+stack.length;break;}seen.add(o);walked++;if(o.isMesh&&o.userData?.spacecraftGlazing)panes.push(o);const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);}}
 if(panes.length!==2)throw Error('Expected two original optical panes (walk truncated '+paneWalkTruncated+', shared skipped '+paneWalkSharedSkipped+')');
 const visible=UniverseDestinationCapture(width,height),points=[];
 updateMatrixWorld98(worldCamera,true);
 for(const o of panes){o.geometry.computeBoundingBox();updateWorldMatrix98(o,true,false);
  const world=localToWorld98(o,o.geometry.boundingBox.getCenter(new THREE.Vector3())),p=world.clone().sub(worldRoot.position).project(worldCamera);
  const _camRel=worldCamera.position.clone().add(worldRoot.position);const ray=new THREE.Raycaster(_camRel,world.clone().sub(_camRel).normalize(),0,20*getWorldScale98(destinationReturnModel.group,new THREE.Vector3()).x);
  const obstacles=intersect98(ray,destinationReturnModel.group,true).filter(h=>{
   let n=h.object;const seen=new Set();while(n&&!seen.has(n)){seen.add(n);if(!n.visible)return false;n=n.parent;}
   const m=h.object.material;return !h.object.userData.spacecraftGlazing&&!Array.isArray(m)&&m&&!m.transparent&&m.opacity!==0;
  }).map(h=>h.object.name);
  points.push({name:o.name,x:(p.x*.5+.5)*width,y:(.5-p.y*.5)*height,obstacles});
 }
 const saved=panes.map(o=>o.visible);let open;
 try{for(const o of panes)o.visible=false;open=UniverseDestinationCapture(width,height);}
 finally{panes.forEach((o,i)=>o.visible=saved[i]);renderDestinationFrame();}
 return {visible:visible.png,open:open.png,points,width,height,paneWalkTruncated,paneWalkSharedSkipped};
};


if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDistanceCapture=function(altitudeKm,width=1920,height=1080){
 if(!S.flight.simOrbit||!S.view.destinationView||!(altitudeKm>0))throw Error('Enter a simulation target first');
 const id=S.flight.simOrbit.id,b=UniverseRealism.BODIES[id],range=b.radiusKm+altitudeKm,old=S.view.destinationView,size=renderer.getSize(new THREE.Vector2()),dpr=renderer.getPixelRatio();
 try{setDestinationView(id,range,old.offset);const cap=UniverseDestinationCapture(width,height);const r=destinationMeshes.get(id);
  const g=r.mesh.geometry;g.computeBoundingBox();const box=g.boundingBox;const physicalAxes=[box.max.x-box.min.x,box.max.y-box.min.y,box.max.z-box.min.z].map(v=>v*getWorldScale98(r.mesh,new THREE.Vector3()).x/1000);


  const maskScene=new THREE.Scene();maskScene.background=new THREE.Color(0x000000);const maskMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});const maskMesh=new THREE.Mesh(g,maskMat);getWorldPosition98(r.mesh,maskMesh.position);maskMesh.position.sub(worldRoot.position);  getWorldQuaternion98(r.mesh,maskMesh.quaternion);getWorldScale98(r.mesh,maskMesh.scale);maskScene.add(maskMesh);renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.render(maskScene,worldCamera);const mask=renderer.domElement.toDataURL('image/png');maskMat.dispose();
  return {...cap,mask,altitudeKm,physicalAxesKm:physicalAxes,referenceRadiusKm:b.radiusKm,renderUnits:'m',centerRangeKm:getWorldPosition98(r.mesh,new THREE.Vector3()).length()/1000,observationOnly:true,  geometryType:g.type,shapeSource:measuredShapes.get(id)?.source||null};
 }finally{S.view.destinationView=old;renderer.setPixelRatio(dpr);renderer.setSize(size.x,size.y,false);}
};

if(new URLSearchParams(location.search).has('altitudeqa'))window.UniverseBodyAltitudeCapture=async function(feet){
 if(!S.flight.simOrbit||!S.view.destinationView||!(feet>0))throw Error('Enter a simulation target first');
 const id=S.flight.simOrbit.id,b=UniverseRealism.BODIES[id],src=skyRealObj(id),old=S.view.destinationView;
 if(!src?.geometry)throw Error('Physical target geometry unavailable');
 const q=src.quaternion.clone(),dir=new THREE.Vector3(...old.offset).normalize(),localDir=dir.clone().applyQuaternion(q.clone().invert());

 const terrain=await prepareDestinationRelief(id);if(terrain)destinationTerrainReady.set(id,terrain);const geo=terrain?.geometry||src.geometry;geo.computeBoundingSphere();
 const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),probe=new THREE.Mesh(geo,mat);updateMatrixWorld98(probe,true);
 const outer=geo.boundingSphere.radius*3;
 const hits=intersect98(new THREE.Raycaster(localDir.clone().multiplyScalar(outer),localDir.clone().negate()),probe,false);
 mat.dispose();if(!hits.length)throw Error('Surface intersection missing');
 const ratio=b.radiusKm/skyMeshGeoR(src,id),surfaceKm=hits[0].point.length()*ratio,h=feet*.0003048,range=surfaceKm+h,center=bodyPositionKm(id);
 const up=dir.clone(),tangent=new THREE.Vector3(0,1,0).projectOnPlane(up);if(tangent.lengthSq()<.01)tangent.set(1,0,0).projectOnPlane(up);tangent.normalize();
 const pitch=-6*Math.PI/180,forward=tangent.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));
 try{
  S.view.destinationView={id,rangeKm:range,offset:dir.toArray(),observerKm:center.map((v,i)=>v+dir.toArray()[i]*range),horizonDirection:forward.toArray(),surfaceRadiusKm:surfaceKm};
  const cap=UniverseDestinationCapture(1920,1080);
  return {...cap,feet,altitudeM:(range-surfaceKm)*1000,surfaceRadiusKm:surfaceKm,expectedAltitudeM:feet*.3048,pitchDeg:-6,reference: ['jupiter','saturn','uranus','neptune'].includes(id)?'reference cloud-top ellipsoid, not solid ground':'physical reference mesh',atmosphere:UniversePhysicalAtmosphere.profiles[id]?.source||'airless',terrainSource:terrain?.source||(id==='phobos'?measuredShapes.get(id)?.source:null),terrainCoverage:terrain?'global measured relief':id==='phobos'?'measured shape':'global image on reference ellipsoid; local elevations unavailable'};
 }finally{S.view.destinationView=old;}
};


if(new URLSearchParams(location.search).has('altitudeqa'))window.UniverseEarthAltitudeCapture=async function(feet,headingDeg){
 if(!S.view.surfaceActive||S.view.currentSurf?.id!=='earth'||!(feet>0))throw Error('Enter Earth surface first');selectWorldKind('surface');worldRoot.position.set(0,0,0);
 const g=surfCache.earth,sky=g.userData.sky;
 const old={size:renderer.getSize(new THREE.Vector2()),dpr:renderer.getPixelRatio(),pos:worldCamera.position.clone(),quat:worldCamera.quaternion.clone(),near:worldCamera.near,far:worldCamera.far,fov:worldCamera.fov,aspect:worldCamera.aspect,mask:worldCamera.layers.mask,bg:worldScene.background.clone(),frozen:qaFrozen};
 const holder=g.userData.altitudeObserver||(g.userData.altitudeObserver={padPos:new THREE.Vector3(0,1.7,0)});
 const before=g.children.slice();
 const state=await UniverseContinuousEarth.attach(THREE,holder,g,worldRoot);if(state?.group)worldAdd(state.group,'earth');
 if(!state.ready||!state.atmosphere)throw Error('Actual Earth and physical atmosphere required');
 if(!holder.flightObjects)holder.flightObjects=g.children.filter(o=>!before.includes(o));
 const visible=g.children.map(o=>[o,o.visible]);const _groupVis=state.group?state.group.visible:null;if(state.group)state.group.visible=true;qaFrozen=true;
 try{
  for(const o of g.children)if(!o.isLight&&!holder.flightObjects.includes(o))o.visible=false;
  if(state.tiles?.parent)state.tiles.parent.visible=true;else state.globe.visible=true;
  state.atmosphere.mesh.visible=true;state.clouds.visible=!!state.clouds.material.alphaMap;

  if(sky?.last?.sun){const q=sky.last.sun;state.setSun(dirYP(q.yaw,q.pitch),Math.max(0,Math.min(1,(Math.sin(q.altDeg*Math.PI/180)+.12)/.35)));  if(sky.sunLight){sky.sunLight.position.copy(dirYP(q.yaw,q.pitch)).multiplyScalar(120);sky.sunLight.intensity=2.4;}}
  const h=feet*.3048,origin=state.origin,heading=(Number.isFinite(headingDeg)?headingDeg:0)*Math.PI/180,pitch=-6*Math.PI/180;
  renderer.setPixelRatio(1);renderer.setSize(1920,1080,false);
  worldCamera.layers.set(0);worldCamera.near=10;worldCamera.far=40000000;worldCamera.fov=60;worldCamera.aspect=1920/1080;worldCamera.updateProjectionMatrix();
  worldCamera.position.copy(origin).add(new THREE.Vector3(0,h,0));
  lookAt98(worldCamera,worldCamera.position.clone().add(new THREE.Vector3(Math.sin(heading)*Math.cos(pitch),Math.sin(pitch),-Math.cos(heading)*Math.cos(pitch))));
  state.pose([state.origin.x,state.origin.y-UniverseContinuousEarth.R,state.origin.z],_identityQ,[0,0,0],h);state.updateAltitude(h,S.clock.simMs);state.tiles?.update?.(worldCamera);const measured=state.tangentAltitude(worldCamera);
  if(state.tiles?.settle)await state.tiles.settle(worldCamera,feet===30000?14000:3500);



  const background=worldScene.background,autoClear=renderer.autoClear;
  try{
   renderer.autoClear=true;if(h>80000)worldScene.background=new THREE.Color(0x000000);  worldCamera.layers.set(0);renderer.render(worldScene,worldCamera);
   state.atmosphere.update(worldCamera);
   renderer.autoClear=false;worldScene.background=null;worldCamera.layers.set(2);
   renderer.render(worldScene,worldCamera);
  }finally{worldScene.background=background;renderer.autoClear=autoClear;worldCamera.layers.set(0);}
  return {png:renderer.domElement.toDataURL('image/png'),feet,altitudeM:measured,expectedAltitudeM:h,horizonDipDeg:Math.acos(UniverseContinuousEarth.R/(UniverseContinuousEarth.R+h))*180/Math.PI,horizonDistanceKm:Math.sqrt(h*(2*UniverseContinuousEarth.R+h))/1000,fov:60,pitchDeg:-6,latitude:28.6084,longitude:-80.6043,date:new Date(S.clock.simMs).toISOString(),physicalAtmosphere:true,atmospherePass:'integrated radiance over terrain',terrain:state.relief,tiles:state.tiles?.stats?{...state.tiles.stats}:null,texture:'NASA Blue Marble 8192 x 4096',clouds:state.clouds.visible};
 }finally{for(const [o,v] of visible)o.visible=v;for(const o of holder.flightObjects)o.visible=false;if(state.group&&_groupVis!==null)state.group.visible=_groupVis;worldCamera.position.copy(old.pos);worldCamera.quaternion.copy(old.quat);worldCamera.near=old.near;worldCamera.far=old.far;worldCamera.fov=old.fov;worldCamera.aspect=old.aspect;worldCamera.layers.mask=old.mask;worldCamera.updateProjectionMatrix();renderer.setPixelRatio(old.dpr);renderer.setSize(old.size.x,old.size.y,false);worldScene.background.copy(old.bg);qaFrozen=old.frozen;}
};


var _destOpener=null;var closeDestinationPicker=function(){};var updateDestinationFooter=function(){};





var openDestinationPicker=function(from){if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer?.state.propulsion&&!S.flight.physicalTransfer.stop)return openSimDestinationChooser();return false};


function bindCabinView(container,id,flightState){
 let button=document.getElementById(id);if(!button){button=document.createElement('button');button.id=id;button.type='button';container.append(button);}



 const _f0=flightState();
 button.textContent=_f0?.cabinView?'Outside Crew Dragon':'Inside Crew Dragon';button.disabled=false;
 let selector=document.getElementById(id+'View');
 if(!selector){selector=document.createElement('select');selector.id=id+'View';selector.setAttribute('aria-label','Crew Dragon camera position');for(const [value,label] of [['cabin','Cabin overview'],['screens','Cockpit screens — straight on'],['window-fwd','Window 1 — straight out'],['window-side','Window 2 — straight out']]){const o=document.createElement('option');o.value=value;o.textContent=label;selector.append(o);}container.append(selector);}
 selector.value=_f0?.cabinMode||'cabin';













 let cabinLoading=false;
 async function select(mode){
  const f=flightState();if(!f||f.state?.lander||f.state?.returnVehicle?.kitAttached)return;
  f._cabinDesiredMode=mode;selector.value=mode;


  if(f.cabinView&&typeof destinationReturnModel!=='undefined'&&destinationReturnModel?.cabinCamera){
   f.cabinMode=mode;f._cabinDesiredMode=null;button.textContent='Outside Crew Dragon';typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(f);return;
  }
  if(cabinLoading)return;
  const _seq=(f._cabinSelectSeq=(f._cabinSelectSeq||0)+1);
  cabinLoading=true;button.disabled=true;button.textContent='Loading original cabin…';
  let failed=false;
  try{const M=await prepareCleanDragon();if(flightState()!==f||f._cabinSelectSeq!==_seq||!f._cabinDesiredMode)return;if(!M.cabinCamera)throw Error('Authored cabin camera unavailable');
   const want=f._cabinDesiredMode;
   f.cabinView=true;f.cabinMode=want;f._cabinDesiredMode=null;if(!f.cabinOrbit)f.cabinOrbit={yaw:0,pitch:0,zoom:1};selector.value=want;
   if(f===S.flight.simOrbit)f.cleanDragonChase=true;else f.chase=true;
   const chase=document.getElementById(f===S.flight.simOrbit?'orbitCleanDragonChase':'physicalChase');if(chase)chase.textContent='Return to observer';
   button.textContent='Outside Crew Dragon';typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(f);
  }catch(e){failed=true;if(flightState()===f&&f._cabinSelectSeq===_seq){button.textContent='Retry cabin';console.warn(e);}}
  finally{cabinLoading=false;if(flightState()===f)button.disabled=false;}
  if(failed&&flightState()===f&&f._cabinSelectSeq===_seq&&f._cabinDesiredMode&&f._cabinDesiredMode!==mode)select(f._cabinDesiredMode);
 }
 button._selectCabin=select;
 selector.onchange=()=>select(selector.value);
 button.onclick=()=>{const f=flightState();if(!f)return;if(f.cabinView){f._cabinSelectSeq=(f._cabinSelectSeq||0)+1;f._cabinDesiredMode=null;f.cabinView=false;button.textContent='Inside Crew Dragon';typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(f);return;}select(selector.value);};
 return button;
}

function enterOrbit(id,orbitKm,phaseDeg){




 observerCam={yaw:0,pitch:0,zoom:1};
 releaseMarsStage();marsTiles?.clear();document.getElementById('physicalViewCtl')&&(document.getElementById('physicalViewCtl').hidden=true);S.flight.physicalTransfer=null;window.UniverseEphemeris?.release();var R=window.UniverseRealism,state=makeOrbitState(id,orbitKm);
 var prior=S.view.destinationView,pk=bodyPositionKm(id),axis=prior&&prior.observerKm&&pk?new THREE.Vector3(prior.observerKm[0]-pk[0],prior.observerKm[1]-pk[1],prior.observerKm[2]-pk[2]).normalize():prior&&prior.id===id?new THREE.Vector3(...prior.offset):new THREE.Vector3(...pk).negate().normalize();
 if(axis.lengthSq()<.1)axis.set(1,.4,.2).normalize();
 if(!prior||(!prior.observerKm&&prior.id!==id)){var side=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(0,1,0)).normalize();axis.addScaledVector(side,.55).add(new THREE.Vector3(0,.45,0)).normalize();}
 const orbitTangent=new THREE.Vector3(0,1,0).cross(axis);if(orbitTangent.lengthSq()<.001)orbitTangent.set(1,0,0).cross(axis);const orbitNormal=axis.clone().cross(orbitTangent).normalize();
 simLocationId=id;lastPickedOrbitKm[id]=state.distanceKm;S.flight.simOrbit={_orbitState:state,id:id,orbitKm:state.distanceKm,phaseDeg:phaseDeg,angle:0,last:performance.now(),lastEpoch:S.clock.simMs,initialOffset:axis.toArray(),orbitNormal:orbitNormal.toArray(),rendezvous:state.rendezvous};


 if(typeof skyReturnAll==='function')skyReturnAll();
 S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open','entering');
 var ov=document.getElementById('travelOv');ov&&(ov.hidden=false);
 document.getElementById('orbitCtl')&&(document.getElementById('orbitCtl').hidden=false);
 const _odl=document.getElementById('orbitDistLabel');if(_odl)_odl.textContent='↔';
 const _oland=document.getElementById('orbitLand');if(_oland)_oland.hidden=isSimulationEntry()||!canLandOn(id);const powered=['moon','mars'].includes(id),deorbitButton=document.getElementById('physicalDeorbit');if(deorbitButton)deorbitButton.textContent=powered?'Powered descent':'Physical deorbit';
 const _obsOrbit=isObservation();
 let fields=document.getElementById('physicalSiteFields');
 if(_obsOrbit){


  if(fields)fields.style.display='none';
  if(deorbitButton)deorbitButton.hidden=true;
  ['orbitCleanDragonChase','orbitDragonCabin','orbitDragonCabinView'].forEach(function(_id){var _e=document.getElementById(_id);if(_e)_e.hidden=true;});
 }else if(deorbitButton&&deorbitButton.parentElement){
 if(!fields){fields=document.createElement('div');fields.id='physicalSiteFields';fields.style.cssText='display:flex;gap:.3rem;flex-wrap:wrap;align-items:center';const label=document.createElement('span');label.textContent='Descent vehicle · optional coordinates';fields.append(label);const sel=document.createElement('select');sel.id='physicalVehicle';sel.setAttribute('aria-label','Powered descent vehicle');for(const [value,name] of [['dragon','Original LUNX Crew Dragon'],['generic','Separate generic test lander'],['dragon-x','Dragon X landing kit (inactive)']]){const o=document.createElement('option');o.value=value;o.textContent=name;o.disabled=value==='dragon-x';sel.append(o);}sel.value='dragon';fields.append(sel);for(const [key,min,max] of [['Lat',-90,90],['Lon',-180,180]]){const el=document.createElement('input');el.type='number';el.min=min;el.max=max;el.step='any';el.placeholder=key+'°';el.id='physicalSite'+key;el.setAttribute('aria-label','Landing target '+key);el.style.width='76px';fields.append(el);}const plane=document.createElement('input');plane.type='number';plane.min=-30;plane.max=30;plane.step='any';plane.placeholder='Plane ±°';plane.id='physicalPlaneDeg';plane.setAttribute('aria-label','Optional signed orbital plane correction in degrees before untargeted descent');plane.style.width='90px';fields.append(plane);const exp=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.id='physicalExperimental';exp.append(check,document.createTextNode('Experimental descent (allow failed fuel preview)'));fields.append(exp);deorbitButton.parentElement.insertBefore(fields,deorbitButton);}
 let orbitChase=document.getElementById('orbitCleanDragonChase');if(!orbitChase){orbitChase=document.createElement('button');orbitChase.id='orbitCleanDragonChase';orbitChase.type='button';deorbitButton.parentElement.insertBefore(orbitChase,deorbitButton);}orbitChase.textContent='Show original Dragon';orbitChase.hidden=true;  orbitChase.disabled=false;orbitChase.onclick=async()=>{const orbit=S.flight.simOrbit;if(!orbit)return;if(orbit.cleanDragonChase){orbit.cleanDragonChase=false;orbit.cabinView=false;typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(orbit);const cabin=document.getElementById('orbitDragonCabin');if(cabin)cabin.textContent='Inside Crew Dragon';orbitChase.textContent='Show original Dragon';return;}orbitChase.disabled=true;orbitChase.textContent='Loading Dragon…';try{await prepareCleanDragon(p=>{if(S.flight.simOrbit===orbit&&p.total)orbitChase.textContent='Loading '+Math.round(100*p.done/p.total)+'%';});if(S.flight.simOrbit===orbit){orbit.cleanDragonChase=true;typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(orbit);orbitChase.textContent='Return to observer';}}catch(e){if(S.flight.simOrbit===orbit)orbitChase.textContent='Retry Dragon';console.warn(e);}finally{if(S.flight.simOrbit===orbit)orbitChase.disabled=false;}};
 bindCabinView(deorbitButton.parentElement,'orbitDragonCabin',()=>S.flight.simOrbit);
 fields.style.display=(powered||id==='earth'?'flex':'none');const vehicleSel=document.getElementById('physicalVehicle');if(vehicleSel){const generic=vehicleSel.querySelector('option[value="generic"]');if(generic)generic.textContent=id==='earth'?'Original clean Dragon':'Generic test lander';}deorbitButton.hidden=state.rendezvous||!UniverseObserver.body(id)?.solid||state.distanceKm<=R.BODIES[id].radiusKm+20;
 }
 syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),state);
 setDestinationView(id,state.distanceKm,orbitDestinationDirection(S.flight.simOrbit));
 const _tt=document.getElementById('travelTxt');if(_tt)_tt.textContent='🛰 '+R.BODIES[id].name;
 (document.getElementById('orbitReadout')||{}).textContent=orbitReadoutText(id,state);
 clearTravelStep();
 var tick=function(now){
  if(!S.flight.simOrbit||S.flight.simOrbit.id!==id)return;
  S.flight.simOrbit.last=now;var _o=S.flight.simOrbit,st=_o._orbitState;if(!st||st.distanceKm!==_o.orbitKm||st.rendezvous){st=makeOrbitState(id,_o.orbitKm);_o._orbitState=st;}
  var elapsed=(S.clock.simMs-(S.flight.simOrbit.lastEpoch??S.clock.simMs))/1000;S.flight.simOrbit.lastEpoch=S.clock.simMs;
  S.flight.simOrbit.angle=(S.flight.simOrbit.angle+elapsed*(st.periodSec?2*Math.PI/st.periodSec:0))%(2*Math.PI);
  setDestinationView(id,st.distanceKm,orbitDestinationDirection(S.flight.simOrbit));
  queueTravelStep(tick);
 };
 queueTravelStep(tick);


 if(typeof syncClockProfile==='function')syncClockProfile();
}
function updateOrbitDistance(km){
 if(!S.flight.simOrbit)return;
 var state=makeOrbitState(S.flight.simOrbit.id,km);S.flight.simOrbit._orbitState=state;S.flight.simOrbit.orbitKm=state.distanceKm;lastPickedOrbitKm[S.flight.simOrbit.id]=state.distanceKm;
 syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),state);
 (document.getElementById('orbitReadout')||{}).textContent=orbitReadoutText(S.flight.simOrbit.id,state);
 setDestinationView(S.flight.simOrbit.id,state.distanceKm,orbitDestinationDirection(S.flight.simOrbit));
 const _tt2=document.getElementById('travelTxt');if(_tt2)_tt2.textContent='🛰 '+window.UniverseRealism.BODIES[S.flight.simOrbit.id].name;
}



















const PT_FAST={budgetCap:86400,substeps:480,dsNearEarth:20,dsNearMoon:10,dsFar:60,pointsRefreshS:300};





function physicalGuidanceLabel(f){
 if(f?.marsStagePending)return "Computing Mars navigation · planetary ephemerides and finite burns";
 if(f?.marsStage?.active){
  const m=f.marsStage,l=m.legs[Math.max(0,m.index)];
  const names={'mars-wait':'Earth orbit · awaiting TMI','mars-injection':'Trans-Mars injection','mars-cruise':'Cruise to Mars','mars-arrival':'Mars approach','mars-orbit':'Mars orbit · MOI complete','return-mars-escape':'Trans-Earth injection','return-mars-cruise':'Cruise to Earth','return-mars-approach':'Earth approach'};
  return (l.burn?l.event+' burn':names[l.phase])+' · stage '+Math.round(m.stage.fuelKg)+' kg · Δv used '+Math.round(m.usedDvMps||0)+' m/s · '+(l.burn?Math.round(m.stage.actualThrustN||0).toLocaleString()+' N · burn left '+Math.max(0,l.end-f.state.elapsed).toFixed(1)+' s':'next event in '+Math.max(0,(l.end-f.state.elapsed)/86400).toFixed(2)+' d');
 }
 const phase=f?.state?.propulsion?.guidancePhase,to=f?.to;
 const name=to?to[0].toUpperCase()+to.slice(1):'destination';
 if(f?.parking)return 'Earth parking orbit'+(f.requestedDestination&&f.requestedDestination!=='earth'?' — '+f.requestedDestination+' departure not armed (no declared fuel)':'');
 switch(phase){
  case 'upper-stage-tli-wait':{const _us=f.state.propulsion.upperStage;const _w=f.state.propulsion._tliWaitWarning||_us?.waitWarning;return 'Upper stage retained — waiting for Moon plane/node window · plane '+(_us&&Number.isFinite(_us.planeDeg)?_us.planeDeg.toFixed(1):'?')+'° · stage 2 fuel '+Math.round(_us?.fuelKg||0).toLocaleString()+' kg for TLI'+(_w?' · ⚠ '+_w:'');}
  case 'upper-stage-tli':{const _us=f.state.propulsion.upperStage;return 'Trans-lunar injection — MVac burning · stage 2 fuel '+Math.round(_us?.fuelKg||0).toLocaleString()+' kg · Δv '+Math.round(_us?.usedDvMps||0).toLocaleString()+' m/s';}
  case 'departure':{const _dp=f.state.propulsion._departureProgress;return 'Departure burns — apoapsis '+Math.round(_dp?.apoAltKm||0).toLocaleString()+' / '+(_dp?.targetApoKm??100000).toLocaleString()+' km · plane '+(_dp?_dp.planeDeg.toFixed(1):'?')+'° · Δv used '+Math.round(_dp?.usedDvMps||0)+' m/s · real Draco thrust — warp ×86400 to watch days pass';}
  case 'phasing':{const _dp=f.state.propulsion._departureProgress;return 'Phasing orbit — aligning plane and timing for '+name+' window · plane '+(_dp?_dp.planeDeg.toFixed(1):'?')+'° · Δv used '+Math.round(_dp?.usedDvMps||0)+' m/s'+(_dp?.warning?' · ⚠ '+_dp.warning:'');}
  case 'final':return 'Final departure burn to '+name;
  case 'transfer':return 'Transfer coast to '+name;
  case 'arrival':return 'Arrival / capture burn at '+name;
  case 'lunar-orbit':
  case 'return-wait':{
   const label=phase==='lunar-orbit'?'Lunar orbit captured':'RETURNING — in lunar orbit, waiting for TEI window';
   const price=f.state.propulsion._captureTeiPrice;
   if(!price||!Number.isFinite(price.availDvMps)||!Number.isFinite(price.teiNeedMps))return label;
   return label+' · At capture '+Math.floor(price.availDvMps)+' m/s left · estimated return burn '+Math.ceil(price.teiNeedMps)+' m/s before corrections';
  }
  case 'lunar-circularise':return 'Circularising lunar orbit';
  case 'rephase':return 'Re-phasing for '+name+' window';
  case 'return-tei-armed':return 'Return burn armed — next perilune';
  case 'return-tei':return 'Trans-Earth injection burn';
  case 'return-deorbit':{const _rw=f.state.propulsion._returnWarning;const _dw=f.state.propulsion._daylightWait275;return (_dw?.waiting?(_dw?.oceanTargeted?'Return to Earth — waiting for daylight ocean splash window':'Return to Earth — waiting for daylight splash window'):'Return to Earth — deorbit burn')+(_rw?' · ⚠ '+_rw:'');}
  case 'return-transfer':{const _rw=f.state.propulsion._returnWarning;return 'RETURNING — transfer coast toward Earth'+(_rw?' · ⚠ '+_rw:'');}
  case 'return-mars':return 'Return to Earth — Mars departure window / heliocentric cruise';
  case 'return-coast':{const _rw=f.state.propulsion._returnWarning;return 'Return coast to Earth'+(_rw?' · ⚠ '+_rw:'');}
  case 'return-correction':return 'Return correction burn';
  case 'earth-entry':return 'Earth entry';
  case 'splashdown':return 'Splashdown — floating, recovery';
  case 'surface-contact':return 'Surface contact — mission complete';
  case 'coast-dry':return 'Out of fuel — coasting, physics decides';
  default:return 'Physical transfer to '+name;
 }
}








function openSimDestinationChooser(viewCtl){
 const f=S.flight.physicalTransfer;
 if(!f?.state.propulsion||f.stop){document.getElementById('simDestChooser')?.remove();return false;}
 closeDestinationPicker();
 let box=document.getElementById('simDestChooser');

 if(box&&!box.hidden){box.remove();return false;}
 if(box)box.remove();
 box=document.createElement('div');box.id='simDestChooser';box.setAttribute('role','group');box.setAttribute('aria-label','Simulation destination');
 box.style.cssText='display:flex;flex-wrap:wrap;gap:.3rem;flex-basis:100%';
 for(const [id,label] of [['earth','Earth orbit / return'],['moon','Moon orbit'],['mars','Mars orbit']]){
  const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.dataset.simDest=id;
  btn.disabled=(f.to===id&&!f.parking); btn.setAttribute('aria-pressed',f.to===id?'true':'false');if(f.to===id)btn.classList.add('selected');
  btn.onclick=()=>{const cur=S.flight.physicalTransfer;if(!cur?.state.propulsion||cur.stop)return;box.hidden=true;if(typeof lcHudBubbleSync==='function')lcHudBubbleSync();
   if(!startPhysicalTransfer(id,{})){const st=document.getElementById('physicalLaunchPropulsion');if(st)st.textContent+=' · destination change unavailable in current flight state — trajectory preserved';}};
  box.append(btn);}
 const _host=document.getElementById('lcMissionCtl')||viewCtl;if(!_host){box.remove();return false;}   _host.append(box);
 if(document.body.classList.contains('wt-open'))window.UniverseWalkthrough?.close?.();
 document.body.classList.add('launch-hud-open');if(typeof lcHudBubbleSync==='function')lcHudBubbleSync();
 return true;
}





var _transferAudioSource={key:'capsule',thrustN:0,altM:0,downrangeM:0,qPa:0};
var _transferAudioSources=[_transferAudioSource];
function startPhysicalTransfer(to,opts={}){
 if(!opts.flightState){try{anticipateTransition(to==='earth'?'return':'destination-change');}catch(e){}}
 if(isObservation())return false;
 if(!S.flight.simOrbit&&!S.flight.physicalTransfer&&!opts.flightState)return false;
 const P=UniversePhysics,R=UniverseRealism,b=R.BODIES[to],source=opts.flightState?'earth':S.flight.simOrbit?.id||S.flight.physicalTransfer?.to;
 if(!b?.muKm3S2||!bodyPositionKm(to)||(source===to&&!opts.deorbit&&!opts.flightState&&!(to==='earth'&&S.flight.physicalTransfer?.parking)))return false;






 if(S.flight.physicalTransfer?.stop&&!opts.flightState)return false;
 if(S.flight.physicalTransfer?.state.propulsion&&(opts.deorbit||(S.flight.physicalTransfer.state.propulsion.fuelKg<=1e-8&&to!=='earth')))return false;




 if(opts.deorbit&&(!S.flight.simOrbit||!UniverseObserver.body(to)?.solid||S.flight.simOrbit.rendezvous))return false;
 if(opts.deorbit&&opts.vehicle==='dragon'&&to!=='earth')return false;
 if(opts.vehicle==='dragon-x'&&(!opts.deorbit||(!P.landerProfiles[to]&&to!=='earth')||!destinationDragonX))return false;
 const old=S.flight.physicalTransfer;
 if((old?.marsStage?.active||old?.marsStagePending)&&!opts.flightState){lcSetMsg('Mars transfer stage active · automatic Earth return scheduled');return false;}



 const stateEpoch=opts.flightState&&Number.isFinite(opts.flightState.epochMs)?opts.flightState.epochMs:old?(Number.isFinite(old.state.epochMs)?old.state.epochMs:old.epoch):S.clock.simMs;
 const epoch=opts.flightState?stateEpoch+opts.flightState.elapsed*1000:old?stateEpoch+old.state.elapsed*1000:S.clock.simMs;
 if(opts.flightState&&S.clock.simMs!==epoch){try{window.UniverseFlightRecorder?.event('flight-state-epoch',{clockMs:S.clock.simMs,epochMs:stateEpoch,elapsed:opts.flightState.elapsed},true);}catch(e){}S.clock.simMs=epoch;}
 const ephemeris=window.UniverseEphemeris?.pin(),fromCenter=physicalBody(source,epoch),destination=physicalBody(to,epoch);




 const _priorView=old||S.flight.simOrbit;



 const _carriedView=_priorView?{chase:!!(_priorView.chase||_priorView.cleanDragonChase),cabinView:!!_priorView.cabinView,cabinMode:_priorView.cabinMode||null,capsuleChaseWanted:!!_priorView.capsuleChaseWanted,eyeStop:_priorView.eyeStop||null,cameraOrbit:_priorView.cameraOrbit||null,cabinOrbit:_priorView.cabinOrbit||null,lookOrbit:_priorView.lookOrbit||null,eyeOrbits:_priorView.eyeOrbits||null,cabinOrbits:_priorView.cabinOrbits||null,_camFrameKey:_priorView._camFrameKey||_priorView.eyeOrbits||_priorView}:null;








 const _bvA=[0,0,0],_bvB=[0,0,0];
 const bodyVelocityInto=(id,ms,out)=>{
  const st=window.UniverseEphemeris?.getStateInto?.(id==='moon'?'spice-moon':'spice-'+id,ms,id==='moon'?_ephStMoon:_ephSt);
  if(st){if(id==='moon')bodyVelocityInto('earth',ms,out);else{out[0]=0;out[1]=0;out[2]=0;}
   out[0]+=st.v[0]*1000;out[1]+=st.v[1]*1000;out[2]+=st.v[2]*1000;return out;}
  const a=physicalBodyInto(id,ms+500,_bvA),b=physicalBodyInto(id,ms-500,_bvB);
  if(!a||!b){out[0]=0;out[1]=0;out[2]=0;return out;}
  out[0]=a[0]-b[0];out[1]=a[1]-b[1];out[2]=a[2]-b[2];return out;};
 const bodyVelocity=(id,ms)=>bodyVelocityInto(id,ms,[0,0,0]);
 let initial;
 if(opts.flightState){initial=opts.flightState;P.ensureComponentAssemblies?.(initial);}
 else if(old){initial=old.state;
  if(!Number.isFinite(initial.epochMs))initial.epochMs=stateEpoch;
  if(to!=='earth'&&initial.returnVehicle&&(initial.returnVehicle.phase==='drogue'||initial.returnVehicle.phase==='main')){initial.returnVehicle.canopyWarning='Retarget under deployed '+initial.returnVehicle.phase+' canopy — warn-and-allow: the canopy stays out and drag applies; it is destroyed only if flown over its speed/q envelope, and the other canopy is not touched by the command.';}
  if(initial.propulsion){const _keepRet=to==='earth'&&initial.propulsion.guidancePhase&&(initial.propulsion.guidancePhase.startsWith('return-')||initial.propulsion.guidancePhase==='earth-entry');for(const _k of Object.keys(initial.propulsion))if(_k.startsWith('_')&&!(_keepRet&&/^_(tei|ret)/.test(_k)))delete initial.propulsion[_k];
   if(to!=='earth'){initial.propulsion.returnToEarth=false;initial.propulsion.guidancePhase=null;initial.propulsion._marsPlan=null;initial.propulsion._apsisDir=null;initial.propulsion._planeNormal=null;}else if(to==='earth'&&old.parking&&!_keepRet){initial.propulsion.returnToEarth=true;initial.propulsion.guidancePhase='return-deorbit';}else if(to==='earth'&&initial.propulsion.guidancePhase&&!initial.propulsion.guidancePhase.startsWith('return-')&&initial.propulsion.guidancePhase!=='earth-entry'){initial.propulsion.returnToEarth=true;initial.propulsion.guidancePhase=window.UniversePhysics?.returnPhaseFor?UniversePhysics.returnPhaseFor(initial.propulsion.guidancePhase,initial.propulsion.destinationId||old.to):['lunar-orbit','arrival','lunar-circularise'].includes(initial.propulsion.guidancePhase)?'return-wait':'return-deorbit';initial.propulsion._marsPlan=null;}else if(to==='earth'){initial.propulsion.returnToEarth=true;if(!_keepRet)initial.propulsion.guidancePhase=old.to==='moon'?'return-wait':old.to==='mars'?'return-mars':'return-deorbit';initial.propulsion._marsPlan=null;}}}
 else{const rel=P.mul(orbitDestinationDirection(S.flight.simOrbit),S.flight.simOrbit.orbitKm*1000),eye=P.add(fromCenter,rel),mu=P.bodies[source]?.[1];if(!mu){window.UniverseEphemeris?.release();return false;}
  const tangent=UniverseObserver.circular(mu,P.norm(rel),rel,S.flight.simOrbit.orbitNormal||[0,1,0],0).v;initial=P.start(eye,P.add(bodyVelocity(source,epoch),tangent));initial.epochMs=stateEpoch;}


 let landingPlan=null,targetSite=null,planeNormal=null,fuelPreview=null;
 if(opts.deorbit&&opts.vehicle==='dragon-x'&&P.landerProfiles[to]){
  const rel=P.sub(initial.p,fromCenter),v=P.sub(initial.v,bodyVelocity(to,epoch)),rotH=planetRecs[to]?.el.rotH||(to==='moon'?655.72:24.6229);
  fuelPreview=P.previewDragonXLanding(to,rel,v,canonicalBodyOmega(to,epoch),Number(document.getElementById('flightThrust')?.value??P.G0));
  if(!fuelPreview?.ok&&!opts.allowUnviable){window.UniverseEphemeris?.release();(document.getElementById('orbitReadout')||{}).textContent='Dragon X fuel preview predicts an unsuccessful landing with the heavier kit. Choose a different vehicle or explicitly enable experimental descent.';return false;}
 }
 if(opts.deorbit&&P.landerProfiles[to]&&Number.isFinite(opts.planeDeg)&&Math.abs(opts.planeDeg)>.001){
  const rel=P.sub(initial.p,fromCenter),v=P.sub(initial.v,bodyVelocity(to,epoch)),normal=new THREE.Vector3(...rel).cross(new THREE.Vector3(...v)).normalize().toArray();
  if(Math.abs(opts.planeDeg)>30||Number.isFinite(opts.lat)||Number.isFinite(opts.lon)||P.norm(rel)-P.bodies[to][0]<180000){window.UniverseEphemeris?.release();(document.getElementById('orbitReadout')||{}).textContent='Plane correction requires a parking orbit above 180 km, ±30° maximum, and no geographic target.';return false;}
  planeNormal=P.rotateAxis(normal,rel,opts.planeDeg*D2R);
  const preview=P.start(initial.p,initial.v);P.beginPoweredLanding(preview,to,opts.vehicle==='dragon-x'?'dragon-x':'generic');
  if(!P.beginPlaneChange(preview,{p:fromCenter,v:bodyVelocity(to,epoch)},planeNormal)){window.UniverseEphemeris?.release();(document.getElementById('orbitReadout')||{}).textContent='Plane correction exceeds maneuver limits';return false;}
 }
 if(opts.deorbit&&P.landerProfiles[to]&&Number.isFinite(opts.lat)&&Number.isFinite(opts.lon)){
  targetSite={lat:Math.max(-90,Math.min(90,opts.lat)),lon:((opts.lon+540)%360)-180};
  const dir=new THREE.Vector3(...UniverseObserver.bodyFixedDirection(targetSite.lat,targetSite.lon)).applyQuaternion(bodyOrientation(to,epoch)).toArray();
  const omega=canonicalBodyOmega(to,epoch);
  const lim=Number(document.getElementById('flightThrust')?.value??P.G0);
  landingPlan=P.planLandingWindow(to,P.sub(initial.p,fromCenter),P.sub(initial.v,bodyVelocity(to,epoch)),omega,dir,lim,opts.vehicle==='dragon-x'?'dragon-x':'generic');
  if(landingPlan.status!=='candidate window'){
   window.UniverseEphemeris?.release();
   const miss=Number.isFinite(landingPlan.estimatedMissM)?' · estimated miss '+fmtKm(landingPlan.estimatedMissM/1000):'';
   (document.getElementById('orbitReadout')||{}).textContent='Target not reachable from current orbit · '+landingPlan.status+miss+' · adjust orbit plane or choose another site';
   return false;
  }
 }
 clearTravelStep();
 const departureRange=S.flight.simOrbit?.orbitKm*1000||0;S.flight.simOrbit=null;const desiredRange=makeOrbitState(to,opts.orbitKm||b.radiusKm+400).distanceKm*1000;
 const deorbit=opts.deorbit?{remaining:P.retrogradeDeltaV(b.muKm3S2*1e9,departureRange,b.radiusKm*1000-10000),burned:0}:null;
 if(deorbit&&to==='earth'){if(opts.vehicle==='dragon-x')P.beginDragonXReturn(initial,opts.kitFuelKg??0,opts.shieldCondition??1);else P.beginEarthReturn(initial,opts.shieldCondition??1);if(!initial.propulsion){initial.propulsion=opts.vehicle==='dragon-x'||!window.UniverseVehicles?
 {dryKg:P.dragonReturn.massKg,fuelKg:500,ispS:300,thrustN:1600,fuelSource:'standalone reference reserve (provisional)',actualThrustN:0,massFlowKgS:0}:
 {...UniverseVehicles.plan(0,12519,'earth','leo','crew-dragon'),massKg:12519,actualThrustN:0,massFlowKgS:0};}initial.returnVehicle.massKg=initial.propulsion.dryKg+initial.propulsion.fuelKg;}
 if(deorbit&&P.landerProfiles[to]){P.beginPoweredLanding(initial,to,opts.vehicle==='dragon-x'?'dragon-x':'generic');initial.lander.legFraction=0;if(initial.lander.vehicle==='dragon-x')initial.lander.tps=P.dragonXThermalState(opts.shieldCondition??1);deorbit.remaining=0;if(landingPlan){initial.lander.departureWaitS=initial.elapsed+landingPlan.waitS;  if(landingPlan.waitS>0)initial.lander.phase='await-window';}else if(planeNormal){P.beginPlaneChange(initial,{p:fromCenter,v:bodyVelocity(to,epoch)},planeNormal);}}
 const direction=P.unit(P.sub(initial.p,destination)),targetAxis=new THREE.Vector3(...direction),targetTangent=new THREE.Vector3(0,1,0).cross(targetAxis);if(targetTangent.lengthSq()<.001)targetTangent.set(1,0,0).cross(targetAxis);const targetNormal=targetAxis.clone().cross(targetTangent).normalize().toArray();if(initial.propulsion)initial.propulsion.destinationId=to;   S.flight.physicalTransfer={to,from:source,fromLaunch:!!(opts.fromLaunch||old?.fromLaunch),requestedDestination:opts.requestedDestination||old?.requestedDestination||to,epoch:stateEpoch,state:initial,desiredRange,direction,targetNormal,ephemeris,landingPlan,targetSite,fuelPreview,departureAltitudeM:P.norm(P.sub(initial.p,fromCenter))-(P.bodies[source]?.[0]||0),coasting:!!opts.parking,parking:!!opts.parking,arrived:false,appliedWarp:0,stop:null,deorbit,look:opts.deorbit||opts.parking?'horizon':'target'};
 if(initial.propulsion&&to!=='earth'&&!deorbit){const p=initial.propulsion,available=p.ispS*P.G0*Math.log((p.dryKg+p.fuelKg)/p.dryKg),minimum=lcMinimumDepartureDv(initial.p,initial.v,to,epoch);if(available<minimum)S.flight.physicalTransfer.departureWarning='Available Δv '+Math.round(available)+' m/s is below the ideal departure lower bound '+Math.round(minimum)+' m/s — departure attempted with declared fuel; physics decides.';}
 if(to!=='earth'&&!deorbit&&initial.returnVehicle?.canopyWarning&&(initial.returnVehicle.phase==='drogue'||initial.returnVehicle.phase==='main'))S.flight.physicalTransfer.departureWarning=(S.flight.physicalTransfer.departureWarning?S.flight.physicalTransfer.departureWarning+' ':'')+initial.returnVehicle.canopyWarning;
 const ov=document.getElementById('travelOv'),txt=document.getElementById('travelTxt');
 const _woc=(el,v)=>{if(el&&el._woc!==v){el._woc=v;el.textContent=v;}};  ov&&(ov.hidden=false);document.getElementById('orbitCtl')&&(document.getElementById('orbitCtl').hidden=true);document.getElementById('physicalViewCtl')&&(document.getElementById('physicalViewCtl').hidden=true);(document.getElementById('physicalLook')||{}).textContent=opts.deorbit?'Look at target':'Look at horizon';window.__travelPlan=null;
 const viewCtl=document.getElementById('lcMissionCtl')||document.getElementById('physicalViewCtl');
 let retarget=document.getElementById('physicalRetargetLaunch');if(!retarget){retarget=document.createElement('button');retarget.id='physicalRetargetLaunch';retarget.type='button';}

 retarget.className='icon-btn';retarget.style.cssText='';retarget.textContent='🧭';retarget.title='Change destination';retarget.setAttribute('aria-label','Change destination');
 const _btnRow=document.getElementById('launchBtns')||viewCtl;
 if(retarget.parentElement!==_btnRow)_btnRow.append(retarget);retarget.hidden=!initial.propulsion;  retarget.onclick=()=>{if(S.flight.physicalTransfer?.state.propulsion&&!S.flight.physicalTransfer.stop)openSimDestinationChooser(viewCtl);};
 let propStatus=document.getElementById('physicalLaunchPropulsion');if(!propStatus){propStatus=document.createElement('span');propStatus.id='physicalLaunchPropulsion';viewCtl.append(propStatus);}
 propStatus.hidden=!initial.propulsion;



 let fuelCtl=document.getElementById('physicalFuelDeclare');
 if(!fuelCtl){fuelCtl=document.createElement('label');fuelCtl.id='physicalFuelDeclare';fuelCtl.style.cssText='display:flex;align-items:center;gap:.35rem;flex-wrap:wrap';
  const title=document.createElement('span');title.textContent='Declare maneuver fuel (kg)';
  const input=document.createElement('input');input.type='number';input.min='0';input.max='40000';input.step='10';input.value='0';input.id='physicalFuelKg';input.setAttribute('aria-label','Additional declared maneuver fuel in kilograms');input.style.maxWidth='min(32vw,120px)';
  const btn=document.createElement('button');btn.type='button';btn.textContent='Declare fuel';
  btn.onclick=()=>{const f=S.flight.physicalTransfer;if(!f?.state.propulsion||f.stop||f.marsStage?.active||f.marsStagePending)return;const added=lcDeclareTopUp(f.state.propulsion,parseFloat(input.value));if(added>0&&f.state.returnVehicle&&!f.state.returnVehicle.kitAttached)f.state.returnVehicle.massKg=f.state.propulsion.massKg;  if(added>0){input.value='0';if(f.parking&&f.requestedDestination&&f.requestedDestination!=='earth'&&f.state.propulsion.fuelKg>0){ startPhysicalTransfer(f.requestedDestination,{});}else{f.departureWarning=null;if(f.parking)f.coasting=true;else f.coasting=false;}}};
  fuelCtl.append(title,input,btn);viewCtl.append(fuelCtl);}
 fuelCtl.style.display=initial.propulsion?'flex':'none';
 let kitCtl=document.getElementById('dragonKitControls');if(!kitCtl){kitCtl=document.createElement('div');kitCtl.id='dragonKitControls';kitCtl.style.cssText='display:flex;flex-wrap:wrap;gap:.3rem;max-width:min(85vw,620px)';viewCtl.append(kitCtl);}
 kitCtl.replaceChildren();kitCtl.dataset.builtFor=initial.returnVehicle?'return':initial.lander?'lander':'none';const isKit=initial.lander?.vehicle==='dragon-x'||!!initial.returnVehicle;kitCtl.style.display=isKit?'flex':'none';
 if(isKit){const status=document.createElement('span');status.id='dragonKitCommandStatus';status.style.flexBasis='100%';status.textContent='';kitCtl.append(status);const actions=initial.lander?[['legs-deploy','Deploy legs'],['legs-retract','Retract legs'],['legs-auto','Auto legs'],['ports-open','Open TPS ports'],['ports-close','Close TPS ports'],['ports-auto','Auto ports'],['engines-arm','Arm engines'],['engines-disarm','Disarm engines']]:[['chutes-auto','AUTO ✓'],['chutes-manual','MANUAL'],['drogue','Deploy chutes'],['vent-propellant','Vent excess propellant'],['vent-hold','Hold venting'],['vent-auto','Auto venting'],...(initial.returnVehicle.kitAttached?[['jettison-kit','Jettison landing kit']]:[])];
 for(const [action,label] of actions){const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.dataset.action=action;btn.onclick=()=>{const f=S.flight.physicalTransfer;if(!f||f.stop)return;const ok=f.state.lander?P.commandDragonX(f.state,action):P.commandDragonReturn(f.state,action);status.textContent=ok?label+' · accepted'+((action==='drogue'||action==='main')?' — deploys when speed/pressure enter the envelope':action.startsWith('vent')&&f.state.returnVehicle?.entryMassWarning?' — '+f.state.returnVehicle.entryMassWarning:''):label+(action.startsWith('vent')?' · not accepted — too late to vent or return vehicle failed':' · not yet — descending flight required');status.style.fontWeight='700';if(action==='jettison-kit'&&ok)btn.disabled=true;};kitCtl.append(btn);}}

 let bankCtl=document.getElementById('physicalBankCtl');
 if(!bankCtl){bankCtl=document.createElement('label');bankCtl.id='physicalBankCtl';bankCtl.style.cssText='display:flex;align-items:center;gap:.35rem;flex-wrap:wrap';const title=document.createElement('span');title.textContent='Entry bank';const input=document.createElement('input');input.type='range';input.min='-120';input.max='120';input.step='5';input.value='0';input.id='physicalBank';input.setAttribute('aria-label','Entry bank angle in degrees');input.style.maxWidth='min(36vw,140px)';const readout=document.createElement('span');readout.id='physicalBankReadout';readout.textContent='0°';const reset=document.createElement('button');reset.type='button';reset.textContent='Lift up';input.oninput=()=>{const f=S.flight.physicalTransfer;if(f&&!f.stop)UniversePhysics.commandReturnBank(f.state,Number(input.value));};reset.onclick=()=>{input.value='0';const f=S.flight.physicalTransfer;if(f&&!f.stop)UniversePhysics.commandReturnBank(f.state,null);};  bankCtl.append(title,input,readout,reset);viewCtl.append(bankCtl);}
 bankCtl.style.display=initial.returnVehicle?'flex':'none';document.getElementById('physicalBank').value='0';




 document.getElementById('physicalCameraZoom')?.remove();
 let chaseBtn=document.getElementById('physicalChase');
 if(!chaseBtn){chaseBtn=document.createElement('button');chaseBtn.id='physicalChase';chaseBtn.type='button';viewCtl.append(chaseBtn);}
 chaseBtn.hidden=!!(opts.flightState||S.flight.physicalTransfer.fromLaunch);chaseBtn.disabled=false;





 if(_carriedView&&!opts.flightState){
  S.flight.physicalTransfer.cameraOrbit=_carriedView.cameraOrbit;S.flight.physicalTransfer.cabinOrbit=_carriedView.cabinOrbit;S.flight.physicalTransfer.lookOrbit=_carriedView.lookOrbit;S.flight.physicalTransfer.eyeOrbits=_carriedView.eyeOrbits;S.flight.physicalTransfer.cabinOrbits=_carriedView.cabinOrbits;S.flight.physicalTransfer._camFrameKey=_carriedView._camFrameKey;
  S.flight.physicalTransfer.cabinMode=_carriedView.cabinMode;S.flight.physicalTransfer.eyeStop=_carriedView.eyeStop;  S.flight.physicalTransfer.capsuleChaseWanted=_carriedView.capsuleChaseWanted;
  if(initial.lander||initial.returnVehicle?.kitAttached){S.flight.physicalTransfer.chase=_carriedView.chase||_carriedView.cabinView;S.flight.physicalTransfer.cabinView=false;typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(S.flight.physicalTransfer);}
  else{S.flight.physicalTransfer.chase=_carriedView.chase||_carriedView.cabinView;S.flight.physicalTransfer.cabinView=_carriedView.cabinView;}
 }else S.flight.physicalTransfer.chase=!!initial.lander||!!initial.returnVehicle?.kitAttached;
 chaseBtn.textContent=S.flight.physicalTransfer.chase?'Return to observer':initial.lander?(initial.lander.vehicle==='dragon-x'?'Show Dragon X':'Show generic lander'):'Show original Dragon';
 chaseBtn.onclick=async()=>{
  const f=S.flight.physicalTransfer;if(f?.state.lander){f.chase=!f.chase;typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(f);chaseBtn.textContent=f.chase?'Return to observer':f.state.lander.vehicle==='dragon-x'?'Show Dragon X':'Show generic lander';return;}if(!f)return;
  if(f.chase){f.chase=false;f.capsuleChaseWanted=false;f.cabinView=false;typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(f);const cabin=document.getElementById('physicalDragonCabin');if(cabin)cabin.textContent='Inside Crew Dragon';chaseBtn.textContent='Show original Dragon';return;}
  if(f.state.returnVehicle?.kitDryKg){if(destinationDragonX){f.chase=true;typeof syncDestinationEyeStop==="function"&&syncDestinationEyeStop(f);chaseBtn.textContent='Return to observer';}return;}
  ensureCapsuleChase(f,chaseBtn);
 };
 const cabinButton=bindCabinView(viewCtl,'physicalDragonCabin',()=>S.flight.physicalTransfer);cabinButton.hidden=!!initial.lander||!!initial.returnVehicle?.kitAttached||!!S.flight.physicalTransfer.fromLaunch;const _cabinSel=document.getElementById('physicalDragonCabinView');if(_cabinSel)_cabinSel.hidden=cabinButton.hidden;  if(S.flight.physicalTransfer.fromLaunch)chaseBtn.hidden=true;


 if(S.flight.physicalTransfer.chase&&!initial.lander&&!initial.returnVehicle?.kitDryKg&&typeof destinationReturnModel!=='undefined'&&!destinationReturnModel)ensureCapsuleChase(S.flight.physicalTransfer,chaseBtn);


 const descent=S.flight.physicalTransfer;
 const stageState=(id,t)=>{
  const ms=stateEpoch+t*1000;
  const b=['moon','phobos','deimos'].includes(id)?null:window.UniverseEphemeris?.getState('spice-'+id,ms);
  if(b)return {p:P.mul(b.p,1000),v:P.mul(b.v,1000)};
  return {p:physicalBody(id,ms),v:bodyVelocity(id,ms)};
 };
 if(opts.marsStage&&to==='mars'&&initial.propulsion){
  descent.marsStagePending=true;
  initial.propulsion.guidancePhase='mars-planning';
  const live=()=>S.flight.physicalTransfer===descent;
  descent.marsPlanPromise=UniverseMars.planAsync(initial,stageState,undefined,live).then(m=>{
   if(!live())return;
   descent.marsStage=m;descent.departureWarning=null;
   initial.propulsion.guidancePhase='mars-wait';
   initial.propulsion.massKg=m.dry+m.stage.fuelKg;
   window.UniverseFlightRecorder?.event('mars-plan',{cost:m.total,burns:m.burns,cruises:m.cruises,remaining:m.remaining},true);
  },err=>{
   if(!live())return;
   descent.departureWarning='Mars transfer unavailable · '+err.message;
   descent.to='earth';descent.parking=true;descent.coasting=true;
   initial.propulsion.destinationId='earth';initial.propulsion.guidancePhase='parking';
   lcSetMsg(descent.departureWarning);
  }).finally(()=>{descent.marsStagePending=false;});
 }
 if(initial.lander&&initial.lander.vehicle!=='dragon-x')ensureDestinationLander();
 if(initial.lander&&initial.lander.vehicle==='dragon-x')compileDragonXForDestination();

 if(deorbit&&(to==='earth'||initial.lander))loadGlobalDem(to).then(d=>{if(S.flight.physicalTransfer===descent)descent.contactDem=d;});
 if(window.UniversePhysics?.setSplashSurfaceClassifier278&&!window.__splashClassifier278){window.__splashClassifier278=true;UniversePhysics.setSplashSurfaceClassifier278(ctx=>{const f=S.flight.physicalTransfer;if(!f?.contactDem||f.to!=='earth'||(f.contactDem.bodyId&&f.contactDem.bodyId!=='earth'))return null;  const ms=f.epoch+ctx.splashElapsedS*1000,q=canonicalBodyOrientation('earth',ms,_qScratch());if(!q)return null;const local=new THREE.Vector3(ctx.direction[0],ctx.direction[1],ctx.direction[2]).applyQuaternion(q.invert());const geo=UniverseObserver.geographic([local.x,local.y,local.z]);const cls=UniverseRealism.surfaceClass(f.contactDem,geo.lat,geo.lon);return cls?{...cls,lat:geo.lat,lon:geo.lon}:null;});}
 function bodyOrientation(id,ms,out){const q=canonicalBodyOrientation(id,ms,out);if(q)return q;return out?out.identity():new THREE.Quaternion();}




 const _clearRel=[0,0,0],_clearDir=[0,0,0];let _clearLocal=null;
 const _clearEnd={},_clearStart={},_clearContact={},_clearScratch={};
 const _stepCenter=[0,0,0],_stepVel=[0,0,0],_stepEndCenter=[0,0,0],
  _stepMidCenter=[0,0,0],_stepMidPoint=[0,0,0],_stepContactCenter=[0,0,0],
  _stepPrev=[0,0,0],_stepPrevV=[0,0,0],_stepDelta=[0,0,0],_stepDv=[0,0,0],
  _a0A=[0,0,0],_a0B=[0,0,0];
 const _impEnd=[0,0,0],_impRel0=[0,0,0],_impRel1=[0,0,0],
  _impDelta=[0,0,0],_impClosest=[0,0,0];


 const _stepFlow={wind:[0,0,0],relative:[0,0,0],up:[0,0,0]},
  _stepGround={up:[0,0,0],relative:[0,0,0],vertical:0,horizontal:[0,0,0],
   horizontalSpeed:0,height:0,radius:0,surfaceV:[0,0,0]},
  _stepLandFrame={up:[0,0,0],relative:[0,0,0],vertical:0,horizontal:[0,0,0],
   horizontalSpeed:0,height:0,radius:0,surfaceV:[0,0,0]},
  _stepTarget={p:[0,0,0],v:[0,0,0]},_stepOrbit={p:[0,0,0],v:[0,0,0]},
  _ptsMapped=[],_ptsMappedSlots=[];
 const _RETURN_FAST_PHASES=['return-wait','return-tei-armed','return-deorbit','return-coast','return-correction','return-transfer','return-mars'],
  _FAST_DS_PHASES=['phasing','final','rephase'];
 const _distTo=(pts,id,st)=>{let pt=null;for(const x of pts)if(x.id===id){pt=x;break;}if(!pt)return 0;
  const dx=st.p[0]-pt.p[0],dy=st.p[1]-pt.p[1],dz=st.p[2]-pt.p[2];
  return Math.sqrt(dx*dx+dy*dy+dz*dz);};
 function clearanceInto(f,p,center,ms,out){
  _clearRel[0]=p[0]-center[0];_clearRel[1]=p[1]-center[1];_clearRel[2]=p[2]-center[2];
  if(!_clearLocal)_clearLocal=new THREE.Vector3();
  const local=_clearLocal.set(_clearRel[0],_clearRel[1],_clearRel[2]).applyQuaternion(bodyOrientation(f.to,ms,_qScratch()).invert());





  const _cb=R.BODIES[f.to]||b;
  const dir=local.normalize(),eq=(_cb.equatorialRadiusKm||_cb.radiusKm)*1000,pol=(_cb.polarRadiusKm||_cb.radiusKm)*1000;
  const radius=_cb.axesKm?1/Math.sqrt((dir.x/(_cb.axesKm[0]*1000))**2+(dir.y/(_cb.axesKm[2]*1000))**2+(dir.z/(_cb.axesKm[1]*1000))**2)
   :1/Math.sqrt((dir.x*dir.x+dir.z*dir.z)/(eq*eq)+dir.y*dir.y/(pol*pol));
  _clearDir[0]=dir.x;_clearDir[1]=dir.y;_clearDir[2]=dir.z;
  const geo=UniverseObserver.geographic(_clearDir);
  const lat=geo?geo.lat:0,lon=geo?geo.lon:0;
  const _dem302=f.contactDem&&(!f.contactDem.bodyId||f.contactDem.bodyId===f.to)?f.contactDem:null;
  const h=_dem302?UniverseRealism.sampleGlobalDem(_dem302,lat,lon):NaN;
  const terrainM=Number.isFinite(h)?(f.to==='earth'?Math.max(0,h):h):null;
  const survey=UniverseRealism.localSurveyCoverage(_dem302,lat,lon);
  out.height=P.norm(_clearRel)-radius-(terrainM??0);out.lat=lat;out.lon=lon;
  out.terrainM=terrainM;out.radiusM=radius+(terrainM??0);
  out.terrainSource=survey?.weight===1?survey.source:_dem302?.source||null;
  out.localSurveyWeight=survey?.weight||0;return out;
 }
 function clearance(f,p,center,ms=S.clock.simMs){return clearanceInto(f,p,center,ms,{});}
 function landingBody(f,pts,ms,p,center){
  const point=pts.find(x=>x.id===f.to);if(!point)return null;
  point.v=bodyVelocityInto(f.to,ms,point.v||[0,0,0]);
  const el=planetRecs[f.to]?.el,rotH=el?.rotH||(f.to==='moon'?655.72:24.6229);

  point.omega=canonicalBodyOmegaInto(f.to,ms,point.omega||[0,0,0]);
  point.surfaceRadius=clearanceInto(f,p,center,ms,_clearScratch).radiusM;
  if(f.targetSite){point.targetDirection=new THREE.Vector3(...UniverseObserver.bodyFixedDirection(f.targetSite.lat,f.targetSite.lon)).applyQuaternion(bodyOrientation(f.to,ms,_qScratch())).toArray();  }
  return point;
 }
 let last=performance.now();
 function step(now,qaBudget){
  const f=S.flight.physicalTransfer;if(!f||f!==descent)return;
  const _rawDt=Math.max(0,(now-last)/1000),dt=Math.min(UniverseSpeed.get()>=10?5:.25,_rawDt);  last=now;
  const state=f.state,requested=Math.max(0,UniverseSpeed.simDt(dt)),limitRaw=(step._ft||(step._ft=document.getElementById('flightThrust')))?.value,cruise=Number((step._fc||(step._fc=document.getElementById('flightCruise')))?.value||30000);
  if(f.marsStagePending){
   f.appliedWarp=0;_woc(propStatus,physicalGuidanceLabel(f));
   if(qaBudget===undefined)queueTravelStep(step);
   return;
  }
  let limit=limitRaw==null||limitRaw==='' ?P.G0:Number(limitRaw);
  if(f.coasting&&!f.parking&&!f.arrived&&(state.propulsion?.fuelKg>1e-8||state.propulsion?.guidancePhase))f.coasting=false;







  const _depGuidance=state.propulsion&&(state.propulsion.fuelKg>0||state.propulsion.upperStage?.attached)&&
   ['departure','phasing','transfer','final','rephase','upper-stage-tli-wait','upper-stage-tli'].includes(state.propulsion.guidancePhase||'');
  if(_depGuidance){f.coasting=false;f.parking=false;f.arrived=false;
   if(f.deorbit&&!(f.deorbit.remaining>0))f.deorbit=null;
   if(!(limit>0))limit=P.G0;







   if(f.stop){f.stop=null;f._stopLocal=null;}}
  const _route=f._route||(f._route={});
  _route.coasting=!!f.coasting;_route.parking=!!f.parking;
  _route.arrived=!!f.arrived;_route.deorbit=!!f.deorbit;
  _route.limit=limit;_route.lander=!!state.lander;
  _route.to=f.to;_route.stop=!!f.stop;
  const gp=state.propulsion?.guidancePhase||'';
  const fast=!!(state.propulsion&&!f.deorbit&&!state.lander&&gp!=='earth-entry'&&(!state.returnVehicle||_RETURN_FAST_PHASES.includes(gp))&&(gp.indexOf('return-')!==0||_RETURN_FAST_PHASES.includes(gp)));
  let budget=Math.min(qaBudget===undefined?requested:qaBudget,fast?PT_FAST.budgetCap:3600);if(gp==='earth-entry'||gp.indexOf('return-')===0)budget=Math.min(budget,(state.air&&state.air.h<160000)?300:7200);    if(f._nextEventSkip199&&qaBudget===undefined){const _rem199=f._nextEventSkip199.untilElapsed-state.elapsed;if(_rem199<=0||f.stop)f._nextEventSkip199=null;else budget=Math.max(budget,Math.min(_rem199,PT_FAST.budgetCap));}  if(qaBudget===undefined&&(f.stop&&state.returnVehicle||state.air&&state.air.id==='earth'&&state.air.h<130000))budget=Math.min(budget,Math.max(0.5,dt*60));






 if(qaBudget===undefined&&state.returnVehicle?.surfaceContact)
  budget=Math.min(budget,Math.max(0.25,dt*((state.returnVehicle.contactAgeS||0)<30?10:60)));



  if(qaBudget===undefined&&window.UniverseEntryAero?.transitionFrameBudgetS){
   const _rv=state.returnVehicle;
   if(_rv?.trunkJettisoned&&f._trunkJettisonElapsed===undefined)f._trunkJettisonElapsed=state.elapsed;
   if(_rv&&!_rv.trunkJettisoned)f._trunkJettisonElapsed=undefined;
   const _sepTrunk=(state.componentAssemblies?.separated||[]).find(b=>b.kind==='trunk'||b.kind==='service');
   const _cap223=UniverseEntryAero.transitionFrameBudgetS({










    stage2AgeS:(!f.fromLaunch||f.parking)?null:(state.propulsion?.upperStage?(state.propulsion.upperStage.attached?null:lcStage2AgeS(f)):(f._dragonSepElapsed!==undefined?lcStage2AgeS(f):null)),
    trunkAgeS:_sepTrunk&&Number.isFinite(_sepTrunk.ageS)?_sepTrunk.ageS:
     (f._trunkJettisonElapsed!==undefined?state.elapsed-f._trunkJettisonElapsed:null),
    entryCommitted:gp==='earth-entry'||!!_rv,
    attitudeErrorRad:state.capsuleAttitude261?.errorRad,
    altitudeM:state.air?.h});
   const _cap223s=warpFrameCap301(_cap223,_rawDt,UniverseSpeed.get(),!!f._nextEventSkip199,gp,Number.isFinite(_sepTrunk?.ageS)&&_sepTrunk.ageS<60);
   if(_cap223s)budget=Math.min(budget,_cap223s);
   f._transitionCap223=_cap223;
  }





  if(qaBudget===undefined&&typeof sep229FrameCapS==='function'){
   const _rv229=state.returnVehicle,_us229=state.propulsion?.upperStage;
   const _sepTrunk229=(state.componentAssemblies?.separated||[]).find(b=>b.kind==='trunk'||b.kind==='service');
   const _cap229=sep229FrameCapS({
    stage2AgeS:f.parking?null:_us229?(_us229.attached?null:lcStage2AgeS(f)):
     (f._dragonSepElapsed!==undefined?lcStage2AgeS(f):null),
    trunkAgeS:_sepTrunk229&&Number.isFinite(_sepTrunk229.ageS)?_sepTrunk229.ageS:
     (f._trunkJettisonElapsed!==undefined?state.elapsed-f._trunkJettisonElapsed:null),
    trunkAttached:!!(_rv229&&!_rv229.trunkJettisoned),
    upperStageAttached:!!_us229?.attached,
    entryCommitted:gp==='earth-entry'||!!_rv229,
    altitudeM:state.air?.h,guidancePhase:gp});
   const _cap229s=warpFrameCap301(_cap229,_rawDt,UniverseSpeed.get(),!!f._nextEventSkip199,gp,Number.isFinite(_sepTrunk229?.ageS)&&_sepTrunk229.ageS<60);
   if(_cap229s)budget=Math.min(budget,_cap229s);
   f._sepCap229=_cap229;
  }let used=0,n=0;
  if(f.marsStage?.active&&!f.stop){
   const m=f.marsStage,prior=m.index;
   try{
    const nextLeg=m.legs[m.index<0?0:(state.elapsed>=m.legs[m.index].end?m.index+1:m.index)];
    const stageBudget=qaBudget??(nextLeg?.burn?Math.min(requested,Math.min(dt,.1)*20):requested);
    used=UniverseMars.advance(state,m,Math.max(0,stageBudget),stageState);
    if(prior!==m.index&&m.index>=0){
     const l=m.legs[m.index];
     f._nextEventSkip199=null;
     window.UniverseFlightRecorder?.event('mars-leg',{phase:l.phase,event:l.event,elapsed:state.elapsed,stageFuelKg:m.stage.fuelKg,usedDvMps:m.usedDvMps,patchResidualM:l.missM,burnDurationS:l.burn?l.end-l.t:null,peakThrustN:l.burn?.peakF,burnResidualM:l.burn?.residualM,cruiseGravity:l.cruise?.gravityIds,cruiseErrorEstimateM:l.cruise?.errorEstimateM},true);
     const terrainId=l.phase.startsWith('return-')?'earth':'mars';
     if(l.phase==='return-mars-escape')f.contactDem=null;
     if(l.phase==='mars-arrival'||l.phase==='return-mars-cruise')
      loadGlobalDem(terrainId).then(d=>{if(S.flight.physicalTransfer===f&&f.to===terrainId)f.contactDem=d;});
    }
    if(!m.active){
     f.to='earth';f.deorbit={remaining:0,burned:0};f.coasting=false;f._ptsCache=null;
     window.UniverseFlightRecorder?.event('mars-stage-separated',{elapsed:state.elapsed,remaining:m.remaining},true);
    }
   }catch(err){S.clock.paused=true;f.departureWarning=err.message;lcSetMsg('Mars navigation paused · '+err.message);}
   budget=0;
  }

  if(f.stop&&qaBudget===undefined){used=Math.min(requested,budget);state.elapsed+=used;budget=0;


   if(f._stopLocal){const _ms=f.epoch+state.elapsed*1000,_c=physicalBodyInto(f.to,_ms,_stepCenter),_rel=new THREE.Vector3(...f._stopLocal).applyQuaternion(bodyOrientation(f.to,_ms)).toArray();if(_c){state.p=P.add(_c,_rel);state.v=P.add(bodyVelocity(f.to,_ms),P.cross(canonicalBodyOmega(f.to,_ms),_rel));}}




   if(state.returnVehicle?.surfaceContact&&used>0&&P.stepComponentAssemblies)
    P.stepComponentAssemblies(state,used);}







  const _pol291=window.UniverseRuntime?.phasingWarpPolicy291?.(state.propulsion?.guidancePhase,UniverseSpeed.get(),{});if(f._guidanceSlicer&&((state.propulsion?.guidancePhase==='departure'&&!f._slicer32)||(_pol291&&f._slicerMs291!==_pol291.slicerMs))){if(state.propulsion?.guidancePhase==='departure')f._slicer32=true;f._guidanceSlicer=null;}     const slicer=(qaBudget===undefined&&window.UniverseAnticipate)  ?(f._nextEventSkip199?(f._skipSlicer199||(f._skipSlicer199=UniverseAnticipate.createTimeSlicer({budgetMs:250,now:()=>performance.now()})))  :(f._guidanceSlicer||(f._guidanceSlicer=UniverseAnticipate.createTimeSlicer({budgetMs:(f._slicerMs291=_pol291?.slicerMs??(((state.propulsion?.guidancePhase==='departure')||String(state.propulsion?.guidancePhase||'').indexOf('return-')===0)&&UniverseSpeed.get()>=100)?32:8)  ,now:()=>performance.now()})))):null;
  if(slicer){const _baseMs301=f._nextEventSkip199?250:(f._slicerMs291??8);
   slicer.setBudgetMs?.(slicerBudget301(_baseMs301,_rawDt,UniverseSpeed.get(),!!f._nextEventSkip199));
   f._slicerBudgetMs301=slicer.report?.().budgetMs??_baseMs301;
   slicer.begin();}
  while(!f.stop&&budget>1e-8&&n++<(fast?PT_FAST.substeps:slicer?2400:120)){
   const ms=f.epoch+state.elapsed*1000,center=physicalBodyInto(f.to,ms,_stepCenter),vel=bodyVelocityInto(f.to,ms,_stepVel);
   if(!center)break;
   let pts;








   if(fast&&f._ptsCache&&ms-f._ptsCache.ms<=PT_FAST.pointsRefreshS*1000&&f._ptsCache.pts.every(x=>!x.v||(x.p0&&x.v0&&x.a0))){
    const tau=(ms-f._ptsCache.ms)/1000;
    pts=_ptsMapped;pts.length=0;
    for(let _pi=0;_pi<f._ptsCache.pts.length;_pi++){
     const x=f._ptsCache.pts[_pi];
     if(!x.v){pts.push(x);continue;}
     let _slot=_ptsMappedSlots[_pi];
     if(!_slot){_slot={point:{},p:[0,0,0],v:[0,0,0]};
      _ptsMappedSlots[_pi]=_slot;}
     const _mp=_slot.point;
     for(const _k in _mp)if(!(_k in x))delete _mp[_k];
     for(const _k in x)_mp[_k]=x[_k];
     _slot.p[0]=x.p0[0]+(x.v0[0]*tau+x.a0[0]*(.5*tau*tau));
     _slot.p[1]=x.p0[1]+(x.v0[1]*tau+x.a0[1]*(.5*tau*tau));
     _slot.p[2]=x.p0[2]+(x.v0[2]*tau+x.a0[2]*(.5*tau*tau));
     _slot.v[0]=x.v0[0]+x.a0[0]*tau;
     _slot.v[1]=x.v0[1]+x.a0[1]*tau;
     _slot.v[2]=x.v0[2]+x.a0[2]*tau;
     _mp.p=_slot.p;_mp.v=_slot.v;
     pts.push(_mp);}
   }else{
    pts=physicalGravityPoints(ms,state.p);







    if(state.propulsion)for(const pt of pts)
     if(pt.id==='earth'||pt.id==='moon'||pt.id==='mars')
      pt.v=bodyVelocity(pt.id,ms);
    if(fast){for(const x of pts){x.p0=x.p;if(!x.v&&(x.id==='earth'||x.id==='moon'||x.id===f.to))x.v=bodyVelocity(x.id,ms);
      if(x.v){x.v0=x.v;
       const _va=bodyVelocityInto(x.id,ms+60000,_a0A),_vb=bodyVelocityInto(x.id,ms-60000,_a0B);x.a0=[(_va[0]-_vb[0])*(1/120),(_va[1]-_vb[1])*(1/120),(_va[2]-_vb[2])*(1/120)];}}
     f._ptsCache={ms,pts};}else f._ptsCache=null;
   }
   let near=Infinity;for(const x of pts){const _ndx=x.p[0]-state.p[0],_ndy=x.p[1]-state.p[1],_ndz=x.p[2]-state.p[2];near=Math.min(near,Math.max(0,Math.sqrt(_ndx*_ndx+_ndy*_ndy+_ndz*_ndz)-x.radius));}
   const landingPoint=state.lander?landingBody(f,pts,ms,state.p,center):null;
   const ground=landingPoint?P.landingFrameInto(state,landingPoint,_stepGround):null;
   const flow=P.atmosphericFlowInto(state.p,state.v,pts,350,_stepFlow),waiting=state.lander?.phase==='await-window'&&state.elapsed<state.lander.departureWaitS,ds=Math.min(budget,waiting?2:fast?(_distTo(pts,'moon',state)<8e7?PT_FAST.dsNearMoon:_distTo(pts,'earth',state)<3e7?PT_FAST.dsNearEarth:PT_FAST.dsFar):near<2e7?(flow&&flow.rho>1e-10?.5:5):near<1e9?5:60  ,fast&&_FAST_DS_PHASES.includes(state.propulsion?.guidancePhase)?(window.UniverseRuntime?.phasingWarpPolicy291?.(state.propulsion?.guidancePhase,UniverseSpeed.get(),{})?.dsCapS??10):fast&&state.propulsion?.guidancePhase==='departure'?20:Infinity  ,flow&&flow.rho>1e-8?.5:Infinity  ,ground?(waiting?Math.max(1e-8,state.lander.departureWaitS-state.elapsed):ground.height<1000?.05:.25):Infinity);_stepPrev[0]=state.p[0];_stepPrev[1]=state.p[1];_stepPrev[2]=state.p[2];_stepPrevV[0]=state.v[0];_stepPrevV[1]=state.v[1];_stepPrevV[2]=state.v[2];const previous=_stepPrev,previousV=_stepPrevV,previousProper=state.proper,previousDistance=state.distance;
   const _phase261=state.propulsion?.guidancePhase||'',_trunk261=!!state.returnVehicle?.trunkJettisoned;
   const _ob302=R.BODIES[f.to]||b;
   const orbit=UniverseObserver.circularInto(_ob302.muKm3S2*1e9,f.desiredRange,f.direction,f.targetNormal,state.elapsed,_stepOrbit);
   const target=_stepTarget;
   target.p[0]=center[0]+orbit.p[0];target.p[1]=center[1]+orbit.p[1];
   target.p[2]=center[2]+orbit.p[2];
   target.v[0]=vel[0]+orbit.v[0];target.v[1]=vel[1]+orbit.v[1];
   target.v[2]=vel[2]+orbit.v[2];


   if(state.returnVehicle?.fromMars&&f.to==='earth'&&flow?.id==='earth'&&flow.h<20000)
    state.returnVehicle.terrainElevationM=clearanceInto(f,state.p,center,ms,_clearEnd).terrainM||0;
   if(_depGuidance){P.step(state,ds,target,pts,limit,cruise);}else if(state.lander&&landingPoint){f.coasting=waiting||state.lander.phase==='coast';P.poweredLandingStep(state,ds,pts,limit);}else if(f.deorbit){const d=f.deorbit;if(d.remaining>0&&limit>0&&state.propulsion?.fuelKg>0){const prop=state.propulsion,relative=P.sub(state.v,vel),mass=prop.dryKg+prop.fuelKg,ve=prop.ispS*P.G0;const burnKg=Math.min(prop.fuelKg,Math.min(prop.thrustN,Number.isFinite(prop.availableThrustN)?prop.availableThrustN:prop.thrustN)*ds/ve,mass*(-Math.expm1(-Math.min(d.remaining,limit*ds)/ve)));const dv=ve*Math.log(mass/(mass-burnKg));f.coasting=dv<=0;P.controlled(state,ds,pts,P.mul(P.unit(relative),-dv/ds));prop.fuelKg=Math.max(0,prop.fuelKg-burnKg);prop.massKg=prop.dryKg+prop.fuelKg;prop.actualThrustN=burnKg*ve/ds;prop.jetMode='aft';prop.thrustUnit=P.mul(P.unit(relative),-1);window.UniverseDraco?.sync(prop);prop.dracoAllocation=window.UniverseDraco?.allocate?.({prop,mode:prop.actualThrustN>0?'aft':'off',power:prop.actualThrustN>0?Math.min(1,prop.actualThrustN/1600):0,dt:ds,altitudeM:state.air?.h??1e9,ambientPressurePa:window.UniverseComponents?.ambient(state.air?.h??1e9).pressurePa||0,debit:false});prop.massFlowKgS=burnKg/ds;if(state.returnVehicle&&!state.returnVehicle.kitAttached)state.returnVehicle.massKg=state.returnVehicle.trunkJettisoned?9500+prop.fuelKg:prop.massKg;  d.remaining=Math.max(0,d.remaining-dv);d.burned+=dv;}else if(state.propulsion?.guidancePhase==='earth-entry'||state.propulsion?.guidancePhase?.startsWith('return-')){f.coasting=true;P.step(state,ds,target,pts,limit,cruise);}  else{f.coasting=true;P.coast(state,ds,pts);}}else if(f.parking&&state.propulsion?.fuelKg>0&&!state.returnVehicle){P.step(state,ds,target,pts,limit,cruise);}  else if(f.coasting||limit===0)P.coast(state,ds,pts);else P.step(state,ds,target,pts,limit,cruise);
   used+=ds;budget-=ds;



   if(!_trunk261&&state.returnVehicle?.trunkJettisoned&&
      window.__pauseOnTrunk261){window.__pauseOnTrunk261=false;
    window.__trunkPaused261=true;S.clock.paused=true;}








   if(!f.deorbit&&state.propulsion?.guidancePhase==='earth-entry'){
    if(!state.returnVehicle)P.beginEarthReturn(state,1,state.propulsion.heatShield||'leo');
    state.returnVehicle.autoArmedEntry=true;
   }
   if(!f.deorbit&&state.returnVehicle?.autoArmedEntry&&state.propulsion?.guidancePhase!=='return-deorbit'){
    f.deorbit={remaining:0,burned:0};f.parking=false; if(state.propulsion&&!state.propulsion.guidancePhase?.startsWith('return-'))state.propulsion.guidancePhase='earth-entry';  if(f.to!=='earth'){f.requestedDestination=f.requestedDestination||f.to;f.to='earth';if(f.contactDem?.bodyId&&f.contactDem.bodyId!=='earth')f.contactDem=null;}loadGlobalDem('earth').then(d=>{if(S.flight.physicalTransfer===f)f.contactDem=d;});}
   const wreckWaiting=!!(f._wreckRel&&state.returnVehicle?.debris&&!state.returnVehicle.debris.resolved);
   if(wreckWaiting){const wMs=f.epoch+state.elapsed*1000;const _wc=physicalBodyInto(f.to,wMs,_stepEndCenter);if(_wc)state.p=P.add(_wc,f._wreckRel);state.v=bodyVelocity(f.to,wMs);}
   if(!wreckWaiting&&(f.deorbit||state.returnVehicle||state.propulsion?.guidancePhase==='earth-entry'||state.propulsion?.guidancePhase?.startsWith('return-'))&&(f.to==='earth'||state.lander)){
    const previousElapsed=state.elapsed-ds,endMs=f.epoch+state.elapsed*1000,endCenter=physicalBodyInto(f.to,endMs,_stepEndCenter),end=endCenter?clearanceInto(f,state.p,endCenter,endMs,_clearEnd):null,start=clearanceInto(f,previous,center,ms,_clearStart);
    if(end&&(end.height<=0||(state.returnVehicle?.surfaceContact&&end.height<=5))){
     let lo=0,hi=1;const delta=_stepDelta,dv=_stepDv;
     delta[0]=state.p[0]-previous[0];delta[1]=state.p[1]-previous[1];delta[2]=state.p[2]-previous[2];
     dv[0]=state.v[0]-previousV[0];dv[1]=state.v[1]-previousV[1];dv[2]=state.v[2]-previousV[2];
     if(start.height>0)for(let k=0;k<16;k++){const mid=(lo+hi)/2,midMs=f.epoch+(previousElapsed+ds*mid)*1000;
     _stepMidPoint[0]=previous[0]+delta[0]*mid;_stepMidPoint[1]=previous[1]+delta[1]*mid;_stepMidPoint[2]=previous[2]+delta[2]*mid;
     const _midCenter=physicalBodyInto(f.to,midMs,_stepMidCenter);
     if(_midCenter&&clearanceInto(f,_stepMidPoint,_midCenter,midMs,_clearScratch).height>0)lo=mid;else hi=mid;}
     else hi=0;
     const frac=hi;state.p=P.add(previous,P.mul(delta,frac));state.v=P.add(previousV,P.mul(dv,frac));state.elapsed=previousElapsed+ds*frac;state.proper=previousProper+(state.proper-previousProper)*frac;state.distance=previousDistance+(state.distance-previousDistance)*frac;used-=ds*(1-frac);
     const contactMs=f.epoch+state.elapsed*1000,contactCenter=physicalBodyInto(f.to,contactMs,_stepContactCenter)||_stepContactCenter;let c=clearanceInto(f,state.p,contactCenter,contactMs,_clearContact);if(c.height<0||(state.returnVehicle?.surfaceContact&&c.height<=5)){const _rel281=P.sub(state.p,contactCenter),_r281=P.norm(_rel281);if(_r281>0){state.p=P.add(contactCenter,P.mul(_rel281,c.radiusM/_r281));c=clearanceInto(f,state.p,contactCenter,contactMs,_clearContact);}}  const ep=physicalGravityPoints(contactMs,state.p,1),air=P.atmosphericFlowInto(state.p,state.v,ep,state.air?.beta||350,_stepFlow);
     const landFrame=state.lander?P.landingFrameInto(state,landingBody(f,ep,contactMs,state.p,contactCenter),_stepLandFrame):null;
     const contactSpeed=landFrame?P.norm(landFrame.relative):air?.speed??P.norm(P.sub(state.v,vel)),vertical=landFrame?landFrame.vertical:air?P.dot(air.relative,air.up):null;



     const _preRv285=state.returnVehicle?.surfaceContact&&Number.isFinite(state.returnVehicle.contactSpeedMps)?state.returnVehicle:null;
     const effContactSpeed285=_preRv285?_preRv285.contactSpeedMps:contactSpeed;
     const effVertical285=_preRv285&&Number.isFinite(_preRv285.impactVerticalMps)?-_preRv285.impactVerticalMps:vertical;
     const low=state.lander?contactSpeed<=2&&Math.abs(vertical)<=2&&landFrame.horizontalSpeed<=1&&(state.lander.vehicle!=='dragon-x'||(state.lander.legFraction>=.999&&!state.lander.tps?.failure)):state.returnVehicle?.phase==='main'&&effContactSpeed285<=12;



     const _surfClass=f.to==='earth'&&UniverseRealism.surfaceClass?UniverseRealism.surfaceClass(f.contactDem,c.lat,c.lon):null;
     f.contact={...c,speedMps:effContactSpeed285,verticalMps:effVertical285,phase:state.lander?.phase||state.returnVehicle?.phase,lowSpeed:low,surfaceClass:_surfClass,waterOrLandUnverified:f.to==='earth'&&(!_surfClass||_surfClass.kind==='unknown'),localTerrainUnverified:true,hazards:UniverseRealism.landingHazards(f.contactDem,c.lat,c.lon,f.to),target:f.targetSite||null,targetErrorM:landFrame&&f.targetSite?P.landingTarget(landFrame,landingBody(f,ep,contactMs,state.p,contactCenter).targetDirection).distanceM:null};
     f.contact.datum=UniverseRealism.contactDatum?UniverseRealism.contactDatum(f.contactDem,c.lat,c.lon,f.to,P.norm(P.sub(state.p,contactCenter))):null;
     f.contact.targetReached=f.targetSite?low&&Number.isFinite(f.contact.targetErrorM)&&f.contact.targetErrorM<=10:null;











     if(state.returnVehicle){const _rv=state.returnVehicle;





      const _preLatch285=_rv.surfaceContact&&Number.isFinite(_rv.contactSpeedMps);
      _rv.surfaceContact=true;if(!_preLatch285)_rv.contactSpeedMps=contactSpeed;if(!(_preLatch285&&Number.isFinite(_rv.impactVerticalMps)))_rv.impactVerticalMps=Math.abs(vertical);
      _rv.contactLowSpeed=low;
      _rv.waterContact=!!(low&&_surfClass&&_surfClass.water);
      _rv.surfaceClass=_surfClass;



      if(state.propulsion)state.propulsion.guidancePhase=_rv.waterContact?'splashdown':'surface-contact';
      if(state.air)state.air={...state.air,h:0,speed:0,q:0,heat:0,
       rho:state.air.rho>0?state.air.rho:1.225,
       relative:[0,0,0]};}
     const rvFail=state.returnVehicle?.failure;
     if((rvFail==='thermal-breakup'||rvFail==='structural-breakup')&&state.returnVehicle.debris&&!state.returnVehicle.debris.resolved){
      f._wreckRel=P.sub(state.p,contactCenter);state.elapsed=previousElapsed+ds;used+=ds*(1-frac);state.v=bodyVelocity(f.to,contactMs);}
     else{f.stop=((rvFail==='thermal-breakup'?'Thermal breakup · spacecraft lost · debris resolved · ':rvFail==='structural-breakup'?'Structural breakup · spacecraft lost · debris resolved · ':rvFail==='impact-destruction'?'Impact destruction · spacecraft lost · ':'')+(low?'Low-speed surface contact':'Surface impact'))+' · '+effContactSpeed285.toFixed(1)+' m/s · '+(c.terrainM===null?'reference ellipsoid; terrain unavailable':c.localSurveyWeight===1?'registered local survey':'global / blended DEM approximation')+(f.to==='earth'?(_surfClass&&_surfClass.kind==='water'?' · ocean splashdown (DEM water cell)':_surfClass&&_surfClass.kind==='land'?' · land contact (DEM land cell)':' · water/land unverified'):' · '+f.contact.hazards.status+' · obstacles unknown')+(f.contact.targetErrorM!=null?' · '+(f.contact.targetReached?'within 10 m of target':'target not reached')+' · miss '+Math.round(f.contact.targetErrorM)+' m':'');break;}
    }
   }


   if(state.returnVehicle?.surfaceContact&&state.propulsion?.guidancePhase==='earth-entry')
    state.propulsion.guidancePhase=state.returnVehicle.waterContact?'splashdown':'surface-contact';
   if(qaBudget===undefined&&budget>1e-8&&
      ((!_trunk261&&state.returnVehicle?.trunkJettisoned)||
       (_phase261==='return-deorbit'&&state.propulsion?.guidancePhase==='return-coast')||
       state.capsuleAttitude261?.errorRad>0.05))break;
   if(slicer&&budget>1e-8&&slicer.shouldYield(n)){f.guidanceSliced=(f.guidanceSliced||0)+1;break;}










   let impact=null;
   for(const x of pts){
    if(f.deorbit&&(f.to==='earth'||state.lander)&&x.id===f.to)continue;
    let endC=_impEnd;
    if(x.v){endC[0]=x.p[0]+x.v[0]*ds;endC[1]=x.p[1]+x.v[1]*ds;endC[2]=x.p[2]+x.v[2]*ds;}
    else if(!physicalBodyInto(x.id,ms+ds*1000,endC))continue;
    const rel0=_impRel0,rel1=_impRel1,delta=_impDelta;
    rel0[0]=previous[0]-x.p[0];rel0[1]=previous[1]-x.p[1];rel0[2]=previous[2]-x.p[2];
    rel1[0]=state.p[0]-endC[0];rel1[1]=state.p[1]-endC[1];rel1[2]=state.p[2]-endC[2];
    delta[0]=rel1[0]-rel0[0];delta[1]=rel1[1]-rel0[1];delta[2]=rel1[2]-rel0[2];
    if(P.norm(delta)>Math.max(1e6,ds*30000))continue;
    const t=Math.max(0,Math.min(1,-P.dot(rel0,delta)/Math.max(1e-20,P.dot(delta,delta))));
    _impClosest[0]=rel0[0]+delta[0]*t;_impClosest[1]=rel0[1]+delta[1]*t;_impClosest[2]=rel0[2]+delta[2]*t;
    if(P.norm(_impClosest)<x.radius){impact=x;break;}}
   if(impact){f.stop=UniverseObserver.body(impact.id)?.solid?'Surface impact':'Pressure boundary: deeper model unavailable';break;}
   if(state.lander?.tps?.failure){f.stop='Dragon X thermal protection failed · spacecraft lost';break;}
   const rvBreak=state.returnVehicle?.failure;
   if((rvBreak==='thermal-breakup'||rvBreak==='structural-breakup')&&state.returnVehicle.debris?.resolved){const ds2=state.returnVehicle.debris.summary();f.stop=(rvBreak==='thermal-breakup'?'Thermal breakup':'Structural breakup')+' · spacecraft lost · debris resolved ('+ds2.burned+' burned, '+ds2.impacted+' impacted)';break;}
   if(state.arrived){f.arrived=true;f.coasting=true;}
   if(state.propulsion&&state.propulsion.fuelKg<=1e-8&&!state.propulsion.guidancePhase)f.coasting=true;
   if(f._nextEventSkip199){const _gpNow199=state.propulsion?.guidancePhase||(f.parking?'parking':null);if(_gpNow199!==f._nextEventSkip199.fromPhase||state.elapsed>=f._nextEventSkip199.untilElapsed||f.stop){f._nextEventSkip199=null;break;}}
  }
  if(f.marsStage?.active){_woc(propStatus,physicalGuidanceLabel(f));}
  else if(state.propulsion){const p=state.propulsion;_woc(propStatus,(f.parking?'Earth parking coast · ':'')+(p.fuelSource?'Provisional reference fuel ':'Declared maneuver fuel ')+p.fuelKg.toFixed(1)+' kg · remaining Δv '+(p.ispS*P.G0*Math.log((p.dryKg+p.fuelKg)/p.dryKg)).toFixed(0)+' m/s'+(p.fuelKg<=1e-8?' · no powered maneuver available':' · '+((window.UniverseVehicles&&p.spacecraft)?UniverseVehicles.get(p.spacecraft).engine:'provisional Draco configuration'))+(f.departureWarning?' · '+f.departureWarning:''));}
  if(f.stop&&!f._stopLocal){const _ms=f.epoch+state.elapsed*1000;const _sc=physicalBodyInto(f.to,_ms,_stepCenter);if(_sc)f._stopLocal=new THREE.Vector3(state.p[0]-_sc[0],state.p[1]-_sc[1],state.p[2]-_sc[2]).applyQuaternion(bodyOrientation(f.to,_ms).invert()).toArray();}
  S.clock.simMs=f.epoch+state.elapsed*1000;f.appliedWarp=_rawDt>0?used/_rawDt:0;


  const phaseNow=state.propulsion?.guidancePhase||(f.parking?'parking':null);
  if(phaseNow!==f._guidancePhaseSeen){f._guidancePhaseSeen=phaseNow;if(phaseNow==='earth-entry'||phaseNow==='departure'||phaseNow.startsWith('return-')){if(f.to!=='earth'&&(phaseNow.startsWith('return-')||phaseNow==='earth-entry'))f.to='earth';   if(typeof lcHudBubbleSync==='function')lcHudBubbleSync();}  try{document.dispatchEvent(new CustomEvent('universe-flight-phase',{detail:{phase:phaseNow,label:physicalGuidanceLabel(f),to:f.to,requestedDestination:f.requestedDestination||f.to,parking:!!f.parking,fromLaunch:!!f.fromLaunch,departureWarning:f.departureWarning||null,appliedWarp:f.appliedWarp}}));}catch(e){}}const center=physicalBody(f.to,S.clock.simMs);if(!center){if(qaBudget===undefined)queueTravelStep(step);return;}const rel=P.sub(state.p,center),range=P.norm(rel);
  setDestinationView(f.to,range/1000,rel,state.p.map(x=>x/1000));if(f.to==='earth'||state.lander){S.view.destinationView.surfaceRadiusKm=  clearanceInto(f,state.p,center,S.clock.simMs,_clearScratch).radiusM/1000;S.view.destinationView.bodyQuaternion=bodyOrientation(f.to,S.clock.simMs);}


  const refCand2=[];for(const id of ['earth','moon',f.to])if(!refCand2.some(r=>r.id===id))refCand2.push({id,center:physicalBodyInto(id,S.clock.simMs,[0,0,0]),velocity:bodyVelocityInto(id,S.clock.simMs,[0,0,0])});
  const ref=UniverseObserver.flightReference(state.p,state.v,refCand2);
  const refName=ref?R.BODIES[ref.id].name:'';
  const truth=ref?(' · altitude above '+refName+' '+fmtKm(Math.max(0,ref.altitudeM/1000))+' · speed rel '+refName+' '+(ref.speedRelativeMps/1000).toFixed(2)+' km/s (circular here '+(ref.circularSpeedMps/1000).toFixed(2)+' km/s)'+(ref.id!==f.to?' · distance to '+R.BODIES[f.to].name+' '+fmtKm(range/1000):'')+' · '+ref.gravityMps2.toPrecision(3)+' m/s² gravity'):'';
  if(ref&&typeof launchTelemetry!=='undefined'){const _airHud=state.air&&state.air.id==='earth'&&state.air.h<130000;launchTelemetry.alt=((_airHud?Math.max(0,state.air.h):Math.max(0,ref.altitudeM))/1000).toFixed(1)+' km';launchTelemetry.vel=Math.round((_airHud?state.air.speed:ref.speedRelativeMps)*3.6).toLocaleString('en-US')+' km/h';  for(const[id,key]of[['lcAlt','alt'],['lcAltM','alt'],['lcVel','vel'],['lcVelM','vel']])setTel(id,launchTelemetry[key]);}


  if(f.fromLaunch&&typeof launchTelemetry!=='undefined'){const met=Math.max(0,state.elapsed)  ,d=Math.floor(met/86400),h=Math.floor(met%86400/3600),m=Math.floor(met%3600/60),sec=Math.floor(met%60);launchTelemetry.clock='T+'+(d?d+'d ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');launchTelemetry.phase=f.stop||physicalGuidanceLabel(f);for(const[id,key]of[['lcClock','clock'],['lcClockM','clock']])setTel(id,launchTelemetry[key]);const _pp=state.propulsion;if(_pp&&_pp.dryKg>0){ var _dv=window.UniverseSpine?UniverseSpine.hud(UniverseSpine.snapshot(state)).dvRemainMps:null;if(_dv!=null){launchTelemetry.dvRem=(_dv/1000).toFixed(2)+' km/s';setTel('lcDvRem',launchTelemetry.dvRem);}} launchTelemetry.down='—';launchTelemetry.fuel1='—';launchTelemetry.fuel2='—';launchTelemetry.dvBudget=launchTelemetry.dvRem||'—';for(const[id,key]of[['lcDown','down'],['lcFuel1','fuel1'],['lcFuel2','fuel2'],['lcDvBudget','dvBudget']])setTel(id,launchTelemetry[key]);const _bar=document.getElementById('launchBar');if(_bar)_bar.style.width='0%';   if(f._phaseShown!==launchTelemetry.phase){f._phaseShown=launchTelemetry.phase;if(typeof lcSetPhase==='function')lcSetPhase(launchTelemetry.phase);}}
  if(f.look==='horizon'){const up=new THREE.Vector3(...P.unit(rel)),_hv=bodyVelocityInto(f.to,S.clock.simMs,_stepVel),v=new THREE.Vector3(state.v[0]-_hv[0],state.v[1]-_hv[1],state.v[2]-_hv[2]).projectOnPlane(up);if(v.lengthSq()<1e-6)v.set(0,1,0).projectOnPlane(up);if(v.lengthSq()<1e-6)v.set(1,0,0).projectOnPlane(up);const pitch=-6*Math.PI/180;S.view.destinationView.horizonDirection=v.normalize().multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch)).toArray();}
  const air=state.air,rv=state.returnVehicle,lander=state.lander;
  const _bankDisp=rv?.phase==='capsule'&&!f.stop?'flex':'none';if(bankCtl.style.display!==_bankDisp)bankCtl.style.display=_bankDisp;   const _chuteBtn=lcEl('lcChuteRequest');if(_chuteBtn&&rv){const _chuteOff=!!f.stop||rv.phase==='main'||!!rv.failure;if(_chuteBtn.disabled!==_chuteOff)_chuteBtn.disabled=_chuteOff;}
  if(rv&&kitCtl.dataset.builtFor!=='return'&&!f.stop){kitCtl.dataset.builtFor='return';kitCtl.replaceChildren();kitCtl.style.display='flex';const status=document.createElement('span');status.id='dragonKitCommandStatus';status.style.flexBasis='100%';status.textContent='';kitCtl.append(status);for(const [action,label] of [['chutes-auto','AUTO ✓'],['chutes-manual','MANUAL'],['drogue','Deploy chutes'],['vent-propellant','Vent excess propellant'],['vent-hold','Hold venting'],['vent-auto','Auto venting']]){const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.dataset.action=action;btn.onclick=()=>{const ff=S.flight.physicalTransfer;if(!ff||ff.stop)return;const ok=P.commandDragonReturn(ff.state,action);status.textContent=ok?label+' · accepted'+((action==='drogue'||action==='main')?' — deploys when speed/pressure enter the envelope':action.startsWith('vent')&&ff.state.returnVehicle?.entryMassWarning?' — '+ff.state.returnVehicle.entryMassWarning:''):label+(action.startsWith('vent')?' · not accepted — too late to vent or return vehicle failed':' · not yet — descending flight required');status.style.fontWeight='700';};kitCtl.append(btn);}}
  if(rv)_woc(step._bankReadout||(step._bankReadout=document.getElementById('physicalBankReadout')),  (rv.bankRad*180/Math.PI).toFixed(0)+'° actual');
  if(f.stop||performance.now()-(f._txtAt||0)>=250){f._txtAt=performance.now();_woc(txt,f.stop||((state.propulsion&&!f.deorbit?physicalGuidanceLabel(f):f.deorbit?(f.deorbit.remaining>0&&!f.coasting?'Retrograde burn above ':'Physical descent near ')+R.BODIES[f.to].name:f.coasting?'Coasting near '+R.BODIES[f.to].name:limit===0?'Free fall toward '+R.BODIES[f.to].name:'Physical transfer to '+R.BODIES[f.to].name)+truth+' · '+state.load.toFixed(2)+' g felt'+(air&&air.rho>1e-12?' · aero '+(air.speed/1000).toFixed(2)+' km/s · '+(air.q/1000).toFixed(3)+' kPa':'')+(rv?' · '+(rv.kitAttached?'kit attached · ':'')+Math.round(rv.massKg||P.dragonReturn.massKg)+' kg · '+rv.phase+' · peak '+rv.peakG.toFixed(2)+' g'+(air?.id==='earth'?' · heat '+(air.heat/1000).toFixed(1)+' kW/m² · shield '+Math.round(rv.shieldRemaining*100)+'% · '+Math.round(rv.temperatureK)+' K proxy':''):'')+(lander?' · '+(lander.vehicle==='dragon-x'?'Dragon X V61 · legs '+Math.round((lander.legFraction||0)*100)+'% · '+(lander.tps?.phase||'protected')+' · TPS '+Math.round((lander.tps?.shieldRemaining??1)*100)+'%':'generic lander')+' '+lander.phase+' · fuel '+Math.round(lander.fuelKg)+' kg · thrust '+(lander.thrustN/1000).toFixed(1)+' kN'+(lander.windowAborted?' · '+lander.windowAborted:'')+(lander.phase==='plane-change'?' · remaining plane error '+((lander.planeErrorRad||0)/D2R).toFixed(2)+'°':lander.phase==='await-window'?' · departure in '+Math.ceil(Math.max(0,lander.departureWaitS-state.elapsed))+' s · preview miss '+fmtKm(f.landingPlan.estimatedMissM/1000):lander.targetErrorM!=null?' · target '+fmtKm(lander.targetErrorM/1000)+' · '+lander.targetStatus:''):'')+' · time ×'+f.appliedWarp.toFixed(0)));}
  if(qaBudget===undefined&&lcSoundOn&&lcAudioEngine){
   var _ta=_transferAudioSource,_ph=rv?.phase;
   _ta.body=air?.id||ref?.id||f.to||'earth';
   _ta.thrustN=(state.propulsion?.actualThrustN||0)+(lander?.thrustN||0);
   _ta.altM=air?.h??ref?.altitudeM??0;_ta.qPa=air?.q||0;_ta.heatWm2=air?.heat||0;
   _ta.cabinRefThrustN=state.propulsion?.spacecraft==='crew-dragon'&&!lander?1600:0;
   _ta.water=rv?.waterContact ? .65+.24*Math.sin((rv.contactAgeS||0)*1.9) : 0;
   lcCapsuleEvents(f,state.propulsion,_ta,rv?.failure||lander?.tps?.failure);
   if(rv){
    if(rv.trunkJettisoned&&!f._heardTrunk){f._heardTrunk=true;lcThump('trunk-sep',_ta.altM,0,0,_ta.body);}
    if(f._audioKit&&!rv.kitAttached)lcThump('kit-sep',_ta.altM,0,0,_ta.body);
    f._audioKit=rv.kitAttached;
    if(_ph!==f._audioPhase){
     if(_ph==='drogue'||_ph==='main')lcThump(_ph,_ta.altM,0,0,_ta.body);
     f._audioPhase=_ph;
    }
    if(rv.surfaceContact&&!f._splashHeard){
     f._splashHeard=true;lcThump(rv.waterContact?'splashdown':'touchdown',0,0,0,_ta.body,(rv.impactVerticalMps??8)/8);
    }
   }
   lcAudioFrame(launchState,_transferAudioSources,state.elapsed);
  }
  if(qaBudget===undefined)queueTravelStep(step);
 }
 if(new URLSearchParams(location.search).has('destinationqa'))window.UniversePhysicalAdvance=function(seconds){
  if(S.flight.physicalTransfer!==descent)throw Error('No matching physical transfer');
  if(!Number.isFinite(seconds)||seconds<0||seconds>(descent.marsStage?.active?2592000:3600))throw Error('Invalid QA simulation budget');
  S.flight.travelStep=null;S.flight.travelAnim=-1;
  step(performance.now(),seconds);
  queueTravelStep(step);
  return UniverseSimulation.physicalTransferReport();
 };
 queueTravelStep(step);return true;
}
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseSplash285Probe=function(){
 const cont=earthCont(),gl=renderer.getContext(),W=renderer.domElement.width,H=renderer.domElement.height;
 const sample=()=>{renderDestinationFrame();const pts=[[0.08,0.92],[0.5,0.92],[0.92,0.92],[0.08,0.5],[0.92,0.5],[0.08,0.08],[0.5,0.08],[0.92,0.08]],out=[];
  for(const [fx,fy] of pts){const px=new Uint8Array(4);gl.readPixels(Math.floor(fx*(W-1)),Math.floor(fy*(H-1)),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);out.push([px[0],px[1],px[2]]);}return out;};
 const variants={};variants.baseline=sample();
 for(const k of ['surface','clouds','atmo','stars','patches']){window.__qa285Hide={[k]:true};variants['hide-'+k]=sample();}
 window.__qa285Hide={patches:true,surface:true,clouds:true,atmo:true,stars:true};variants['hide-all-earth']=sample();window.__qa285Hide=null;
 window.__qa285Ambient=3;variants.ambient3=sample();window.__qa285Ambient=null;
 window.__qa285FgAmbient=3;variants.fgAmbient3=sample();window.__qa285FgAmbient=null;
 window.__qa285FlipSun=true;variants.flipSun=sample();window.__qa285FlipSun=false;
 const exp0=renderer.toneMappingExposure;renderer.toneMappingExposure=exp0*8;variants.exposure8=sample();renderer.toneMappingExposure=exp0;
 let visTiles=0,totTiles=0,normalInfo=null,matInfo=null;
 cont?.surface?.traverse?.(o=>{if(o.isMesh){totTiles++;if(o.visible){visTiles++;
  if(!normalInfo&&o.geometry?.attributes?.normal){const na=o.geometry.attributes.normal,mid=Math.floor(na.count/2);
   const n=new THREE.Vector3().fromBufferAttribute(na,mid).transformDirection(o.matrixWorld);
   const pa=o.geometry.attributes.position,pp=new THREE.Vector3().fromBufferAttribute(pa,mid).applyMatrix4(o.matrixWorld);
   normalInfo={mesh:o.name,normalWorld:n.toArray().map(v=>+v.toFixed(4)),posWorld:pp.toArray().map(v=>Math.round(v)),normalDotSun:cont._photoU?+(n.dot(cont._photoU.uSunW168.value)).toFixed(4):null,normalDotOffset:S.view.destinationView?+(n.x*S.view.destinationView.offset[0]+n.y*S.view.destinationView.offset[1]+n.z*S.view.destinationView.offset[2]).toFixed(4):null};
   const m=o.material;matInfo={mapW:m.map?.image?.width||0,mapH:m.map?.image?.height||0,mapSrc:String(m.map?.image?.src||'').slice(0,120),color:m.color?.getHexString?.(),roughness:m.roughness,envMapIntensity:m.envMapIntensity,side:m.side,fog:m.fog};}}}});
 const patchInfo=[...destinationCloseTerrain.entries()].map(([k,pt])=>{const m=pt.mesh,na=m.geometry.attributes.normal,mid=Math.floor(na.count/2);
  const n=new THREE.Vector3().fromBufferAttribute(na,mid).transformDirection(m.matrixWorld);
  const uv=m.geometry.attributes.uv;let atlasPx=null;
  try{const img=m.material.map?.image;if(img){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);
   const u=uv.getX(mid),v=uv.getY(mid);atlasPx=[...g.getImageData(Math.min(img.width-1,Math.floor(u*img.width)),Math.min(img.height-1,Math.floor((1-v)*img.height)),1,1).data];}}catch(e){atlasPx='err:'+e.message;}
  return {key:k,span:pt.data.span,visible:m.visible,normalWorld:n.toArray().map(v=>+v.toFixed(4)),
   normalDotSun:cont?._photoU?+(n.dot(cont._photoU.uSunW168.value)).toFixed(4):null,
   normalDotOffset:S.view.destinationView?+(n.x*S.view.destinationView.offset[0]+n.y*S.view.destinationView.offset[1]+n.z*S.view.destinationView.offset[2]).toFixed(4):null,
   matType:m.material.type,mapW:m.material.map?.image?.width||0,color:m.material.color?.getHexString?.(),uvMid:[+uv.getX(mid).toFixed(4),+uv.getY(mid).toFixed(4)],atlasPx};});
 const destChildren=worldRoot.children.filter(o=>o.visible).map(o=>o.name||o.type).slice(0,40);
 const pu=cont?._photoU;
 return {variants,visTiles,totTiles,normalInfo,matInfo,patchInfo,destChildren,
  photoU:pu?{sun:pu.uSunW168.value.toArray(),centre:pu.uCentre168.value.toArray().map(v=>Math.round(v)),orbitSky:pu.uOrbitSky197.value,cloudOn:pu.uCloudOn170.value,maskOn:pu.uMaskOn168.value,glint:pu.uGlint168.value,shadow:pu.uShadow170.value,nightOn:pu.uNightOn168.value}:null,
  sunPosRel:worldSun.position.clone().sub(_destOriginV).toArray().map(v=>+v.toFixed(1)),sunTargetRel:worldSun.target.position.clone().sub(_destOriginV).toArray().map(v=>+v.toFixed(1)),
  sunIntensity:worldSun.intensity,shadowIntensity:worldSun.shadow?.intensity,exposure:renderer.toneMappingExposure,
  envIntensity:worldScene.environmentIntensity,splash285:window.__splash285||null};
};



function observationTeleportSurface(){return false}function observationTeleport(){return false}function observationLand(){return false}



var startObserverTransit=function(){return false};



var startRealTravel=function(){return false};


var _destBindingsStripped=true;


var lastPickedOrbitKm={};function observationSite(id){var s=surfSite(id);return{lat:s.lat,lon:s.lon,note:s.note||''}};


var leaveSimulationToObservable=function(){};


UniverseObserver.syncPhysics();




function physicalObserverState(){
 const P=UniversePhysics,id=S.flight.physicalTransfer?.to||S.flight.simOrbit?.id;if(!id)return null;
 const b=UniverseObserver.body(id),center=physicalBodyInto(id,S.clock.simMs,_pbScratch);if(!b||!center)return null;
 const centerV=bodyVelocityMpsInto(id,S.clock.simMs,_velScratch);
 let p,v,load,kind;
 if(S.flight.physicalTransfer){const st=S.flight.physicalTransfer.state;p=st.p;v=st.v;load=Number.isFinite(st.load)?st.load:null;kind='integrated';}
 else if(S.flight.simOrbit&&!S.flight.simOrbit.rendezvous&&b.mu){const rel=P.mul(orbitDestinationDirection(S.flight.simOrbit),S.flight.simOrbit.orbitKm*1000),orbit=UniverseObserver.circular(b.mu,P.norm(rel),rel,S.flight.simOrbit.orbitNormal,0);p=P.add(center,rel);v=P.add(centerV,orbit.v);load=0;kind='analytical circular orbit';}
 else return null;
 const rel=P.sub(p,center),relativeV=P.sub(v,centerV),range=P.norm(rel),orientation=canonicalBodyOrientation(id,S.clock.simMs,_qScratch());
 if(!_obsLocalV)_obsLocalV=new THREE.Vector3();
 const local=_obsLocalV.set(rel[0],rel[1],rel[2]);if(orientation)local.applyQuaternion(orientation.invert());
 _obsLocalArr[0]=local.x;_obsLocalArr[1]=local.y;_obsLocalArr[2]=local.z;
 const refRadius=UniverseObserver.radialRadius(id,_obsLocalArr),geo=UniverseObserver.geographic(_obsLocalArr),air=S.flight.physicalTransfer?.state.air;
 const elements=b.mu&&window.UniverseSim?UniverseSim.orbitalElements(rel,relativeV,b.mu,b.meanRadiusM):null;
 return {id,kind,epochMs:S.clock.simMs,positionM:p.slice(),velocityMps:v.slice(),bodyRelativeVelocityMps:relativeV,relativeSpeedMps:P.norm(relativeV),verticalSpeedMps:P.dot(relativeV,P.unit(rel)),referenceAltitudeM:range-refRadius,apoapsisM:Number.isFinite(elements?.apoapsisAltitude)?elements.apoapsisAltitude:null,periapsisM:Number.isFinite(elements?.periapsisAltitude)?elements.periapsisAltitude:null,gravityMps2:b.mu?b.mu/(range*range):null,feltG:load,geo,airDensity:air?.rho??null,dynamicPressurePa:air?.q??null,camera:S.flight.physicalTransfer?.cabinView||S.flight.simOrbit?.cabinView?'cabin':'external',cabinMode:(S.flight.physicalTransfer||S.flight.simOrbit)?.cabinMode||null,cabinDirectReport:(S.flight.physicalTransfer||S.flight.simOrbit)?.cabinDirectReport||null,heatShieldFraction:S.flight.physicalTransfer?.state.returnVehicle?.shieldRemaining??null};
}

window.UniverseSimulation={openDestinationPicker:openDestinationPicker,startRealTravel:startRealTravel,observerState:physicalObserverState,cockpitDisplays:()=>S.view.surfaceActive&&S.flight.launchActive?lcSurf()?.model?.cockpitReport?.()||null:destinationReturnModel?.cockpitReport?.()||null,
 worldState:function(id,ms=S.clock.simMs){const b=UniverseObserver.body(id),p=physicalBody(id,ms);if(!b||!p)return null;return {id,epochMs:ms,positionM:p,velocityMps:bodyVelocityMpsInto(id,ms,[0,0,0]),radiusM:b.meanRadiusM,axesM:b.axesM,mu:b.mu,orientation:canonicalBodyOrientation(id,ms,_qScratch())?.toArray()||null,  positionSource:positionSource(id),terrain:GLOBAL_DEM_FILE[id]?'assets/terrain/'+GLOBAL_DEM_FILE[id]+'.json':null};},

 coordinateAudit:function(){var ep=planetRecs.earth.tiltG.position.clone(),mp=moonRecs[0].mesh.position.clone().add(ep),mer=planetRecs.mercury.tiltG.position,venus=planetRecs.venus.tiltG.position;return {date:S.clock.simMs,moonTelemetryKm:moonDistKm(),mode:currentClockProfile(),earthKm:bodyPositionKm('earth'),moonKm:bodyPositionKm('moon'),mercuryKm:bodyPositionKm('mercury'),venusKm:bodyPositionKm('venus'),earth:ep.toArray(),moon:mp.toArray(),mercury:mer.toArray(),venus:venus.toArray(),moonLocal:moonRecs[0].mesh.position.length(),webbLocal:craftRecs.jwst?craftRecs.jwst.grp.position.distanceTo(ep):null};},
 enterOrbit:enterOrbit,startObserverTransit:startObserverTransit,observationLand:observationLand,updateOrbitDistance:updateOrbitDistance,observationTeleport:observationTeleport,observationTeleportSurface:observationTeleportSurface,currentSeparation:currentSeparation,startPhysicalTransfer:startPhysicalTransfer,prepareDragonX:prepareDragonX,physicalTransferReport:()=>S.flight.physicalTransfer?{target:S.flight.physicalTransfer.to,requestedDestination:S.flight.physicalTransfer.requestedDestination||S.flight.physicalTransfer.to,parking:!!S.flight.physicalTransfer.parking,fromLaunch:!!S.flight.physicalTransfer.fromLaunch,guidancePhase:S.flight.physicalTransfer.state.propulsion?.guidancePhase||(S.flight.physicalTransfer.parking?'parking':null),daylightWait275:S.flight.physicalTransfer.state.propulsion?._daylightWait275||null,returnWarning:S.flight.physicalTransfer.state.propulsion?._returnWarning||null,canopyFrame275:S.flight.physicalTransfer._canopyFrame275||null,guidanceLabel:physicalGuidanceLabel(S.flight.physicalTransfer),departureWarning:S.flight.physicalTransfer.departureWarning||null,appliedWarp:S.flight.physicalTransfer.appliedWarp||0,guidanceSliced:S.flight.physicalTransfer.guidanceSliced||0,warp301:{slicerBudgetMs:S.flight.physicalTransfer._slicerBudgetMs301??null,transitionCapS:S.flight.physicalTransfer._transitionCap223??null,sepCapS:S.flight.physicalTransfer._sepCap229??null,skipArmed:!!S.flight.physicalTransfer._nextEventSkip199},guidanceSlicer:S.flight.physicalTransfer._guidanceSlicer?S.flight.physicalTransfer._guidanceSlicer.report():null,ephemerisCache:typeof physicalBodyCache!=='undefined'&&physicalBodyCache?physicalBodyCache.report():null,fuelKg:S.flight.physicalTransfer.state.propulsion?.fuelKg??null,usedDeltaVMps:S.flight.physicalTransfer.state.propulsion?.usedDeltaVMps??null,positionM:S.flight.physicalTransfer.state.p.slice(),velocityMps:S.flight.physicalTransfer.state.v.slice(),elapsed:S.flight.physicalTransfer.state.elapsed,coasting:S.flight.physicalTransfer.coasting,stop:S.flight.physicalTransfer.stop,deorbit:S.flight.physicalTransfer.deorbit,air:S.flight.physicalTransfer.state.air||null,capsuleAttitude261:S.flight.physicalTransfer.state.capsuleAttitude261||null,actualThrustN:S.flight.physicalTransfer.state.propulsion?.actualThrustN||0,jetMode:S.flight.physicalTransfer.state.propulsion?.jetMode||null,returnVehicle:S.flight.physicalTransfer.state.returnVehicle||null,ephemeris:S.flight.physicalTransfer.ephemeris||null,landingPlan:S.flight.physicalTransfer.landingPlan||null,fuelPreview:S.flight.physicalTransfer.fuelPreview||null,departureAltitudeM:S.flight.physicalTransfer.departureAltitudeM,contact:S.flight.physicalTransfer.contact||null,lander:S.flight.physicalTransfer.state.lander||null,vehicle:S.flight.physicalTransfer.state.lander?(S.flight.physicalTransfer.state.lander.vehicle==='dragon-x'?'LUNX Dragon X V61 (original V60 capsule with fictional landing module)':'generic powered lander (fictional; separate from Crew Dragon)'):S.flight.physicalTransfer.state.returnVehicle?(S.flight.physicalTransfer.state.returnVehicle.kitAttached?'Dragon X attached parachute return':'original LUNX Crew Dragon V60 return'):'physical observer',altitudeM:S.view.destinationView?(S.view.destinationView.rangeKm-(S.view.destinationView.surfaceRadiusKm||UniverseRealism.BODIES[S.flight.physicalTransfer.to].radiusKm))*1000:null,demReady:!!S.flight.physicalTransfer.contactDem,visual:S.flight.physicalTransfer.visualReport||null,terrain:[...destinationCloseTerrain.values()].filter(x=>x.mesh.visible).map(x=>({spanM:x.data.span,vertices:x.data.n**2,lat:x.data.lat,lon:x.data.lon})),chase:!!S.flight.physicalTransfer.chase}:null,
 marsDetail:()=>({tiles:marsTiles?.report(),weather:destinationAtmospheres.get('mars')?.mesh.userData.marsWeather}),
 bodyPositionKm:bodyPositionKm,surfaceGravity:surfaceGravity,
 landAtCoordinates:function(id,lat,lon){return landAtPlace({id:'custom',lat,lon},id);}};












function loadGlobalDem(id){
 var file=GLOBAL_DEM_FILE[id];if(!file)return Promise.resolve(null);



 return (window.UniverseTerrain&&UniverseTerrain.loadGlobal?UniverseTerrain.loadGlobal(id):fetchBounded89('assets/terrain/'+file+'.json').then(function(r){if(!r.ok)throw Error(r.status);return r.json()})).then(async function(d){if(d&&!d.bodyId)d.bodyId=id;



  if(d&&!d.localSurvey&&['earth','moon','mars'].includes(id))try{
   const q=await UniverseTerrain.load(id,'Local '+id+' survey','global terrain retained');
   if(q&&Number.isFinite(q.latitude)&&Number.isFinite(q.longitude)&&q.span>0){
    const spacing=q.span/(q.n-1),native=id==='moon'?Math.max(spacing,1900):id==='mars'?Math.max(spacing,463):null;
    d.localSurvey={...q,radiusM:UniverseRealism.BODIES[id].radiusKm*1000,nativeSpacingM:native};
   }
  }catch(e){console.warn('Registered local survey unavailable',id,e.message);}
  return d;
 }).catch(function(){window.UniverseLoadIssue&&UniverseLoadIssue('Global '+id+' DEM','preset-site terrain in use');return null});
}
function _hideForCustom(o){if(!o||o.userData._visBeforeCustom!==undefined)return;o.userData._visBeforeCustom=o.visible;o.visible=false;}
function _showAfterCustom(o){if(!o)return;if(o.userData._visBeforeCustom!==undefined)o.visible=o.userData._visBeforeCustom;delete o.userData._visBeforeCustom;}















var registeredSurfaceAtlasManifest=null,registeredSurfaceAtlasPending=false,registeredSurfaceAtlasRetry=0;









function shareGlobeAtlas(atlas,aniso,owner){
 if(!atlas)return atlas;
 atlas.wrapS=THREE.RepeatWrapping;atlas.wrapT=THREE.ClampToEdgeWrapping;
 if(aniso&&(atlas.anisotropy||1)<aniso){atlas.anisotropy=aniso;atlas.needsUpdate=true;}
 atlas.userData=Object.assign({},atlas.userData,{sharedGlobeAtlas:true});




 if(owner&&typeof holdSharedTexture==='function')holdSharedTexture(atlas,owner);
 return atlas;
}
function disposeOwnedSurfaceTex(t,owner){
 if(!t)return;
 if(t.userData?.sharedGlobeAtlas){if(owner&&typeof releaseSharedTexture==='function')releaseSharedTexture(t,owner);return;}
 t.dispose();
}
function syncRegisteredSurfaceAtlas(cfg){
 const group=surfCache[cfg.id],u=group?.userData,mesh=u?.groundMesh;






 if(!u?.demApplied||cfg.customTerrain||u.customTerrainApplied||u.surfaceAlbedo||!mesh)return;
 if(!registeredSurfaceAtlasManifest){
  if(!registeredSurfaceAtlasPending&&performance.now()>registeredSurfaceAtlasRetry){registeredSurfaceAtlasPending=true;fetchBounded89('assets/tex/registered-atlas.json').then(r=>{if(!r.ok)throw Error('Registered atlas metadata unavailable');return r.json()}).then(m=>registeredSurfaceAtlasManifest=m).catch(()=>registeredSurfaceAtlasRetry=performance.now()+30000).finally(()=>registeredSurfaceAtlasPending=false);}
  return;
 }
 const entry=registeredSurfaceAtlasManifest.bodies?.[cfg.id];
 if(!entry?.registeredMeasured||!entry.source||registeredSurfaceAtlasManifest.registration!=='IAU east-positive planetocentric equirectangular -180..180, north first')return;





 let atlas;
 if(entry.groundAtlasFile){
  atlas=u.groundAtlasTexture||null;
  if(!atlas?.image?.width){
   if(!u.groundAtlasPending){u.groundAtlasPending=true;queuePlanetTexture(entry.groundAtlasFile,function(t){u.groundAtlasPending=false;if(surfCache[cfg.id]?.userData!==u){t.dispose();return;}t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;t.anisotropy=governorAnisotropy(8);t.userData=Object.assign({},t.userData,{ownedGroundAtlas:true});u.groundAtlasTexture=t;},function(){u.groundAtlasPending=false;reportLoadIssue('Surface imagery','registered surface atlas unavailable for '+cfg.id);});}
   return;
  }
 }else{
  atlas=skyRealObj(cfg.id)?.material?.map;
  if(!atlas?.image?.width){window.UniverseBaseTextures?.trigger(cfg.id);return;}
 }



 if(u.presetAtlasSource===atlas&&mesh.material.map===u.presetAtlasTexture)return;
 const pos=mesh.geometry.attributes.position,uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
 for(let i=0;i<pos.count;i++){const q=UniverseRealism.surfaceGeo(cfg.id,cfg.realDem.latitude,cfg.realDem.longitude,pos.getX(i),pos.getZ(i));if(!q)return;uv.setXY(i,q.u,q.v);}

 const tex=entry.groundAtlasFile||u.presetAtlasTexture===atlas?atlas:shareGlobeAtlas(atlas,governorAnisotropy(8),'surface-preset:'+cfg.id);
 if(u.presetAtlasTexture&&u.presetAtlasTexture!==tex)disposeOwnedSurfaceTex(u.presetAtlasTexture,'surface-preset:'+cfg.id);
 u.presetAtlasTexture=tex;u.presetAtlasSource=atlas;u.registeredAtlasTexture=tex;
 mesh.geometry.setAttribute('uv',uv);mesh.material.map=tex;mesh.material.vertexColors=false;mesh.material.color.set(0xffffff);mesh.material.needsUpdate=true;
 u.imageryStatus={state:'ready',registered:true,source:entry.source,pixels:atlas.image.width};
 u.presetAtlasReport={source:entry.source,nativeGridM:entry.nativeGridM,width:atlas.image.width,height:atlas.image.height,coverage:entry.coverage||'registered global image; local detail limited by source'};
}
function applySharedGroundAtlas(cfg,p,grp,gm){
 const atlas=skyRealObj(cfg.id)?.material?.map;
 if(!atlas?.image?.width)return false;
 const pos=gm.geometry.attributes.position,uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
 for(let i=0;i<pos.count;i++){
  const q=UniverseRealism.surfaceGeo(cfg.id,p.lat,p.lon,pos.getX(i),pos.getZ(i));
  if(!q)return false;uv.setXY(i,q.u,q.v);
 }

 if(grp.userData.customImageryTexture&&grp.userData.customImageryTexture!==atlas)disposeOwnedSurfaceTex(grp.userData.customImageryTexture,'surface-custom:'+cfg.id);
 const tex=grp.userData.customImageryTexture===atlas?atlas:shareGlobeAtlas(atlas,governorAnisotropy(8),'surface-custom:'+cfg.id);
 gm.geometry.setAttribute('uv',uv);gm.material.map=tex;gm.material.color.set(0xffffff);gm.material.vertexColors=false;gm.material.needsUpdate=true;
 grp.userData.customImageryTexture=tex;
 grp.userData.customImagery={source:'Registered global planetary atlas (same source as orbit)',sourceUrl:atlas.image.src||null,width:atlas.image.width,height:atlas.image.height,nativeResolutionM:2*Math.PI*UniverseRealism.BODIES[cfg.id].radiusKm*1000/atlas.image.width,coverage:'global atlas; fine local detail unresolved'};
 return true;
}
function applyCustomLanding(cfg,p,dem){
 var R=window.UniverseRealism;
 var patch=(dem&&dem.__patch)?dem.__patch:R.localPatch(dem,p.lat,p.lon,680,65,cfg.id);if(!patch)return false;
 var grp=surfCache[cfg.id];if(!grp||!grp.userData.groundMesh)return false;
 var gm=grp.userData.groundMesh,pos=gm.geometry.attributes.position,cols=gm.geometry.attributes.color;
 if(!grp.userData.presetGround){




  var _ys=new Float32Array(pos.count);
  for(var _yi=0;_yi<pos.count;_yi++)_ys[_yi]=pos.getY(_yi);
  grp.userData.presetGround={y:_ys,color:cols?Float32Array.from(cols.array):null,map:gm.material.map||null,materialColor:gm.material.color.clone(),uv:gm.geometry.attributes.uv?.clone()||null};
 }
 var G=cfg.ground;
 for(var i=0;i<pos.count;i++){var x=pos.getX(i),z=pos.getZ(i);
  var h=patch.sample(x,z);
  pos.setY(i,h);
  if(cols){var t=Math.max(0,Math.min(1,h/60+0.35));
   if(cfg.id==='earth')cols.setXYZ(i,0.16+0.5*t,0.34+0.25*t,0.14+0.2*t);
   else{var c=t<0.5?mix3(G.low,G.mid,t*2):mix3(G.mid,G.high,(t-0.5)*2);
    var v=0.86+0.28*(Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1);
    cols.setXYZ(i,c[0]*v,c[1]*v,c[2]*v)}}}
 pos.needsUpdate=true;if(cols)cols.needsUpdate=true;
 gm.geometry.computeVertexNormals();gm.geometry.computeBoundingSphere();
 if(grp.userData.customImageryTexture){disposeOwnedSurfaceTex(grp.userData.customImageryTexture,'surface-custom:'+cfg.id);delete grp.userData.customImageryTexture;}
 delete grp.userData.customImagery;
 gm.material.map=null;gm.material.vertexColors=false;gm.material.color.set(0x858585);gm.material.needsUpdate=true;
 applySharedGroundAtlas(cfg,p,grp,gm);
 gm.visible=true;
 grp.userData.customTerrainApplied=true;
 cfg.customTerrain={patch:patch,lat:p.lat,lon:p.lon,name:p.name,source:dem.source,spacingDegrees:dem.spacingDegrees,baseElevationM:patch.baseElevationM};
 SURF_CUSTOM_SITE[cfg.id]={lat:p.lat,lon:p.lon,note:p.name+' — chosen landing spot'};



 (grp.userData.groundSeated||[]).forEach(_hideForCustom);
 (grp.userData.siteTags||[]).forEach(function(o){_hideForCustom(o);o.userData._tagOff=true});
 var L=grp.userData.launch;
 if(L){[L.falcon,L.legacyTower].forEach(_hideForCustom);
  (L.legacyPad||[]).forEach(_hideForCustom);(L.legacyLanding||[]).forEach(_hideForCustom);
  (L.siteTags||[]).forEach(function(o){_hideForCustom(o);o.userData._tagOff=true});
  if(L.continuous){if(L.continuous.globe)_hideForCustom(L.continuous.globe);if(L.continuous.tiles&&L.continuous.tiles.parent)_hideForCustom(L.continuous.tiles.parent);}}




 if(grp.userData.terrainTiles&&grp.userData.terrainTiles.parent)_hideForCustom(grp.userData.terrainTiles.parent);
 walk98(grp,function(o){if(o.name==='HD measured near-site terrain'||o.name==='Measured Cape Canaveral region')_hideForCustom(o)});
 surfPos.set(0,0,0);jumpHeight=0;jumpVelocity=0;surfGrounded=true;
 var _ct=document.getElementById('surfTitle'); if(_ct)_ct.textContent=p.name;
 var src=document.getElementById('surfDataSource');
 if(src)src.textContent=dem.source+' · '+p.name+' ('+p.lat.toFixed(2)+'°, '+p.lon.toFixed(2)+'°) · base elevation '+Math.round(patch.baseElevationM)+' m'




  +(cfg.id==='earth'&&dem.ocean?' · ocean at sea level, no bathymetry; polar caps beyond 85° at datum':'');
 buildSurfaceSights(cfg);
 updateSurface(0);
 if(cfg.id==='earth'&&window.UniverseEarthTiles?.localImagery){
  const selected=cfg.customTerrain;
  UniverseEarthTiles.localImagery(p.lat,p.lon,680).then(im=>{
   if(cfg.customTerrain!==selected||!S.view.surfaceActive||S.view.currentSurf!==cfg)return;
   const tex=new THREE.CanvasTexture(im.canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=governorAnisotropy(8);tex.generateMipmaps=true;
   disposeOwnedSurfaceTex(grp.userData.customImageryTexture,'surface-custom:'+cfg.id);UniverseTerrain.setMap(THREE,gm,tex,im.spanM);grp.userData.customImageryTexture=tex;
   grp.userData.customImagery={source:im.source,sourceUrl:im.sourceUrl,span:im.spanM,nativeResolutionM:im.nativeResolutionM,width:im.n,height:im.n,tileCount:im.tileCount};
   if(src){src.append(' · ');const link=document.createElement('a');link.href=im.sourceUrl;link.target='_blank';link.rel='noopener';link.textContent=im.source;src.append(link);}
  }).catch(err=>{if(cfg.customTerrain===selected)console.warn('Real Earth imagery unavailable at selected location:',err.message);});
 }
 return true;
}
function reapplyCustomLanding(cfg){



 var ct=cfg.customTerrain;if(!ct)return false;
 var grp=surfCache[cfg.id];if(!grp||!grp.userData.groundMesh)return false;
 grp.userData.customTerrainApplied=false;
 return applyCustomLanding(cfg,{id:'custom',name:ct.name,lat:ct.lat,lon:ct.lon},{source:ct.source,spacingDegrees:ct.spacingDegrees,heights:null,width:0,height:0,__patch:ct.patch});
}
function restorePresetSite(id){
 var cfg=SURF[id];if(!cfg)return false;
 var grp=surfCache[id];if(!grp||!grp.userData.groundMesh)return false;
 var pg=grp.userData.presetGround;
 if(pg){var pos=grp.userData.groundMesh.geometry.attributes.position,cols=grp.userData.groundMesh.geometry.attributes.color;
  for(var i=0;i<pos.count;i++)pos.setY(i,pg.y[i]);
  if(cols&&pg.color)for(var j=0;j<cols.count;j++){cols.setXYZ(j,pg.color[j*3],pg.color[j*3+1],pg.color[j*3+2]);}
  pos.needsUpdate=true;if(cols)cols.needsUpdate=true;
  grp.userData.groundMesh.geometry.computeVertexNormals();grp.userData.groundMesh.geometry.computeBoundingSphere();
  if(grp.userData.customImageryTexture){disposeOwnedSurfaceTex(grp.userData.customImageryTexture,'surface-custom:'+cfg.id);delete grp.userData.customImageryTexture;}delete grp.userData.customImagery;
  if(pg.uv)grp.userData.groundMesh.geometry.setAttribute('uv',pg.uv.clone());
  grp.userData.groundMesh.material.map=pg.map;if(pg.materialColor)grp.userData.groundMesh.material.color.copy(pg.materialColor);grp.userData.groundMesh.material.vertexColors=!pg.map;grp.userData.groundMesh.material.needsUpdate=true;}
 delete cfg.customTerrain;delete SURF_CUSTOM_SITE[id];grp.userData.customTerrainApplied=false;
 (grp.userData.groundSeated||[]).forEach(_showAfterCustom);
 (grp.userData.siteTags||[]).forEach(function(o){_showAfterCustom(o);o.userData._tagOff=false});
 var L=grp.userData.launch;
 if(L){[L.falcon,L.legacyTower].forEach(_showAfterCustom);
  (L.legacyPad||[]).forEach(_showAfterCustom);(L.legacyLanding||[]).forEach(_showAfterCustom);
  (L.siteTags||[]).forEach(function(o){_showAfterCustom(o);o.userData._tagOff=false});
  if(L.continuous){if(L.continuous.globe)_showAfterCustom(L.continuous.globe);if(L.continuous.tiles&&L.continuous.tiles.parent)_showAfterCustom(L.continuous.tiles.parent);}}
 if(grp.userData.terrainTiles&&grp.userData.terrainTiles.parent)_showAfterCustom(grp.userData.terrainTiles.parent);
 walk98(grp,function(o){if(o.name==='HD measured near-site terrain'||o.name==='Measured Cape Canaveral region')_showAfterCustom(o)});
 surfPos.set(0,0,0);jumpHeight=0;jumpVelocity=0;surfGrounded=true;
 var _rt=document.getElementById('surfTitle'); if(_rt)_rt.textContent=cfg.name;
 var src=document.getElementById('surfDataSource');
 if(src)src.textContent=cfg.realDem?cfg.realDem.source+' · '+cfg.realDem.resolution+' · '+cfg.realDem.site:'';
 buildSurfaceSights(cfg);
 updateSurface(0);
 return true;
}
function landAtPlace(p,bodyId){
 var id=String(bodyId||(S.view.currentSurf&&S.view.currentSurf.id)||'earth').toLowerCase();
 var cfg=SURF[id];if(!cfg||!S.view.surfaceActive||S.view.currentSurf!==cfg)return false;
 if(p&&p.preset){cfg.customLandingTicket=null;return restorePresetSite(id);}
 if(!hasGlobalDem(id))return false;
 var la=parseFloat(p.lat),lo=parseFloat(p.lon);
 if(!isFinite(la)||!isFinite(lo))return false;
 var spot={id:'custom',name:p.name||(la.toFixed(2)+'°, '+lo.toFixed(2)+'°'),lat:Math.max(-90,Math.min(90,la)),lon:((lo+540)%360)-180};
 var ticket=Symbol('landing');cfg.customLandingTicket=ticket;
 loadGlobalDem(id).then(async function(dem){
  const valid=()=>cfg.customLandingTicket===ticket&&S.view.surfaceActive&&S.view.currentSurf===cfg;
  if(!valid())return;


  if(id==='earth'&&window.UniverseEarthTiles?.localPatch){
   try{const patch=await UniverseEarthTiles.localPatch(spot.lat,spot.lon,680,65);
    if(!valid())return;
    dem={source:'Mapzen Terrarium elevation tiles · measured local patch (z'+patch.zoom+', nominal '+patch.nominalMPerPixel.toFixed(1)+' m/px)',spacingDegrees:patch.nominalMPerPixel/111195,__patch:patch};
   }catch(e){console.warn('Near-site Earth terrain unavailable; using bundled global elevation',e.message);}
  }
  if(!valid())return;
  if(dem){applyCustomLanding(cfg,spot,dem);surfSkyLastId=null;updateSurface(0);}
  else{var e=document.getElementById('surfDataSource');if(e)e.textContent='Chosen landing terrain unavailable — still at previous site';}
 });
 return true;
}

var dSpeedHudEl=null,surfToggleEl=null,walkBtnEl=null;var jumpSurface=function(){};











var freezeObsNode=function(){return 0};var freezeObsTree=function(){return 0};




window.UniverseSimPresence={
 version:1,
 positionOf:function(id,ms){
   try{return physicalBodyInto(id,ms==null?S.clock.simMs:ms,[0,0,0]);}catch(e){return null}
 },
 targets:function(){return []},
 table:function(){
  var rows=[];
  function row(id,name,kind,note){
   var p=null;try{p=physicalBody(id,S.clock.simMs)}catch(e){p=null}
   rows.push({id:id,name:name,kind:kind,inSimulation:!!p,
    flightTarget:false,
    positionKind:p?(craftData(id)?'spacecraft':'body'):(note||'none'),
    note:note||''});
  }
  Object.keys(planetRecs).forEach(function(id){row(id,planetRecs[id].el.name,'planet')});
  MOONS.forEach(function(m){row(m.n.toLowerCase(),m.n,'moon')});
  CRAFT.forEach(function(cr){row(cr.id,cr.name,'spacecraft',
   cr.kind==='cruise'?'illustrative cruise interpolation — not an ephemeris':null)});
  row('halley',"Halley's Comet",'comet');
  if(!isSimulationEntry())CRAFT_CATALOG.forEach(function(c){rows.push({id:c.name.toLowerCase().replace(/[^a-z0-9]/g,''),name:c.name,kind:'spacecraft (catalogue)',inSimulation:false,flightTarget:false,positionKind:'none',note:'Catalogue-only: listed without an invented position'})});
  DEEP.forEach(function(o){rows.push({id:'deep:'+o.n,name:o.n,kind:'deep-sky marker',inSimulation:false,flightTarget:false,positionKind:'none',note:'Log-scale direction marker at '+o.dist+' — no SI position at sim scale; reached by interstellar voyage, not Newtonian flight'})});
  NEARBY_STARS.forEach(function(s){rows.push({id:'star:'+s.n,name:s.n,kind:'nearby star marker',inSimulation:false,flightTarget:false,positionKind:'none',note:'Log-scale marker at real RA/Dec, '+s.d+' ly — no SI position at sim scale'})});
  EXO.forEach(function(x){rows.push({id:'exo:'+x.n,name:x.n,kind:'exoplanet (catalogue)',inSimulation:false,flightTarget:false,positionKind:'none',note:'Catalogue entry in its host system at '+x.dist+' — visited via the exoplanet-system view, not Newtonian flight'})});

  rows.push({id:'exo-host:trappist-1',name:'TRAPPIST-1',kind:'exoplanet host star (3D)',inSimulation:false,flightTarget:false,positionKind:'log-scale',note:'Real 3D system at real RA 23h06m / Dec −05°02′, 40.7 ly — planets log-spaced illustrative'});
  EXO_SYSTEMS.forEach(function(s){rows.push({id:'exo-host:'+s.id,name:s.host,kind:'exoplanet host star (3D)',inSimulation:false,flightTarget:false,positionKind:'log-scale',note:'Real 3D system at real RA/Dec, '+s.dist+' — planets log-spaced illustrative'})});
  return rows;
 }
};









function baseTexLowUrl(id){
 if(typeof TEX==='undefined'||!TEX[id])return null;
 if(baseTexScheduler&&baseTexScheduler.state(id)!=='loaded')return null;
 return TEX[id];
}
window.UniverseLODSource={
 version:1,
 cameraPosition:function(){
  return {x:camera.position.x,y:camera.position.y,z:camera.position.z};
 },
 distanceOverride:function(body){
  if(typeof S.view.surfaceActive!=='undefined'&&S.view.surfaceActive&&S.view.currentSurf&&body.id===S.view.currentSurf.id)return body.radius*1.001;
  return null;
 },
 bodies:function(){
  var out=[],tmp=new THREE.Vector3();
  function posOf(obj){return function(){getWorldPosition98(obj,tmp);return{x:tmp.x,y:tmp.y,z:tmp.z}}}
  out.push({id:'sun',name:'Sun',kind:'star',radius:6,hero:false,object:sun,material:sun.material,position:posOf(sun)});
  Object.keys(planetRecs).forEach(function(id){
   var rec=planetRecs[id];
   out.push({id:id,name:rec.el.name,kind:'planet',radius:rec.el.vr,hero:false,
    object:rec.mesh,material:rec.mesh.material,position:posOf(rec.mesh),
    lowUrl:baseTexLowUrl(id)});
  });
  moonRecs.forEach(function(mr){
   var id=mr.mn.n.toLowerCase(),mat=mr.mesh.material;
   var entry={id:id,name:mr.mn.n,kind:'moon',
    radius:(mr.mesh.geometry&&mr.mesh.geometry.parameters&&mr.mesh.geometry.parameters.radius)||0.3,
    hero:false,object:mr.mesh,material:mat,position:posOf(mr.mesh)};




   entry.lowUrl=baseTexLowUrl(id);
   out.push(entry);
  });
  Object.keys(craftRecs).forEach(function(id){
   if(isDataOnlyCraft(id))return;var R=craftRecs[id];
   out.push({id:id,name:R.cr.name,kind:'spacecraft',radius:2,hero:false,
    object:R.grp,material:null,position:posOf(R.grp)});
  });
  return out;
 }
};







window.UniverseSimDebug={camera:function(){return null},scene:function(){return null},mode:function(){return S.view.mode},saturnRing:function(){return null}};


var globeDemShells=[];var maybeStartGlobeDem=function(){};var updateGlobeDem=function(){};window.UniverseGlobeDem={shells:function(){return[]}};







var _velIntoA=[0,0,0],_velIntoB=[0,0,0];
function bodyVelocityMpsInto(id,ms,out){
 const a=physicalBodyInto(id,ms+500,_velIntoA),b=physicalBodyInto(id,ms-500,_velIntoB);
 if(!a||!b){out[0]=0;out[1]=0;out[2]=0;return out;}
 out[0]=a[0]-b[0];out[1]=a[1]-b[1];out[2]=a[2]-b[2];return out;
}

function bodyVelocityMps(id,ms){return bodyVelocityMpsInto(id,ms,[0,0,0]);}

var physicalBodyCache=(window.UniverseAnticipate&&UniverseAnticipate.createExactCache)?UniverseAnticipate.createExactCache({cap:1024}):null;
var _pbCacheId=null,_pbCacheBucket=0;
var _pbCacheCompute=function(){return physicalBodyUncached(_pbCacheId,_pbCacheBucket);};
function physicalBodyInto(id,ms,out){





 if(physicalBodyCache&&Number.isFinite(ms)){
  var _bucket=Math.round(ms/100)*100;_pbCacheId=id;_pbCacheBucket=_bucket;var cached=physicalBodyCache.get(id+'|'+_bucket,_pbCacheCompute);
  if(!cached)return null;
  out[0]=cached[0];out[1]=cached[1];out[2]=cached[2];return out;
 }
 var fresh=physicalBodyUncached(id,ms);if(!fresh)return null;
 out[0]=fresh[0];out[1]=fresh[1];out[2]=fresh[2];return out;
}
function physicalBody(id,ms){return physicalBodyInto(id,ms,[0,0,0]);}
function physicalBodyUncached(id,ms){


 var canonicalKm=bodyPositionKm(id,ms);if(!canonicalKm)return null;
 if(!craftRecs[id])return canonicalKm.map(v=>v*1000);






 var cr=craftRecs[id]&&craftRecs[id].cr;
 if(cr){
  var km=canonicalKm;
  if(cr.kind==='mars'){





   var dir=new THREE.Vector3(...UniverseObserver.bodyFixedDirection(cr.lat,cr.lon))
     .applyQuaternion(canonicalBodyOrientation('mars',ms));
   var rr=UniversePhysics.bodies.mars[0]+2000;
   return [km[0]*1000+dir.x*rr,km[1]*1000+dir.y*rr,km[2]*1000+dir.z*rr];
  }
  return [km[0]*1000,km[1]*1000,km[2]*1000];
 }

 if(id==='halley'){var hv=bodyPositionKm('halley',ms);return hv?[hv[0]*1000,hv[1]*1000,hv[2]*1000]:null;}
 return null;
}



let _earthPoleCache=null;
var _gravDir=null;









var _gravPools=[null,null,null],_gravBodyIds=null,_gravDirArr=[0,0,0];
function physicalGravityPoints(ms,eye,layer){
 const P=UniversePhysics;
 let _bodyCount=0;for(const _k in P.bodies)_bodyCount++;
 if(!_gravBodyIds||_gravBodyIds.length!==_bodyCount)
  _gravBodyIds=Object.keys(P.bodies);
 const li=layer||0;
 let pool=_gravPools[li];
 if(!pool){pool={arr:[],slots:[]};_gravPools[li]=pool;}
 const out=pool.arr;out.length=0;
 for(let i=0;i<_gravBodyIds.length;i++){
  const id=_gravBodyIds[i],b=P.bodies[id];
  let slot=pool.slots[i];
  if(!slot){slot={point:{id:id,p:[0,0,0],mu:b[1],radius:b[0]},
    p:[0,0,0],v:[0,0,0],omega:[0,0,0]};pool.slots[i]=slot;}
  const point=slot.point;
  if('v' in point)delete point.v;
  if('omega' in point)delete point.omega;
  if('pole' in point)delete point.pole;
  if(id==='mars')point.epochMs=ms;
  if('referenceRadius' in point)delete point.referenceRadius;
  if('surfaceRadius' in point)delete point.surfaceRadius;
  if('targetDirection' in point)delete point.targetDirection;
  if('p0' in point)delete point.p0;
  if('v0' in point)delete point.v0;
  if('a0' in point)delete point.a0;
  point.id=id;point.p=slot.p;point.mu=b[1];point.radius=b[0];
  const p=physicalBodyInto(id,ms,slot.p);
  if(!p)continue;



  if(id==='earth'){
   if(!_earthPoleCache){
    const om=canonicalBodyOmegaInto(id,ms,_omegaScratch);
    if(P.norm(om)>1e-12)_earthPoleCache=P.unit(om);}
   if(_earthPoleCache)point.pole=_earthPoleCache;}
  if(b[2]){
   const dx=eye[0]-p[0],dy=eye[1]-p[1],dz=eye[2]-p[2];
   if(Math.sqrt(dx*dx+dy*dy+dz*dz)<b[0]+Math.max(1200000,b[3]*25)){
    point.v=bodyVelocityMpsInto(id,ms,slot.v);
    if(SURF_SPIN[id]||id==='earth')
     point.omega=canonicalBodyOmegaInto(id,ms,slot.omega);
    const body=UniverseObserver.body(id),
     dir=(_gravDir||(_gravDir=new THREE.Vector3())).set(eye[0]-p[0],eye[1]-p[1],eye[2]-p[2]),
     orientation=canonicalBodyOrientation(id,ms,_qScratch());
    if(orientation)dir.applyQuaternion(orientation.invert());
    _gravDirArr[0]=dir.x;_gravDirArr[1]=dir.y;_gravDirArr[2]=dir.z;
    point.referenceRadius=UniverseObserver.radialRadius(id,_gravDirArr)||body.meanRadiusM;
   }}
  out.push(point);
 }
 return out;
}









var launchState=null, lcSoundOn=true;



var lcReserveExplicit=false,lcReserveExplicitAt=0,lcLastIgnitionAt=0;
function lcReserveExplicitCurrent(){
 var st=launchState;
 if(st&&!st.done&&st.reserveExplicitThisSetup!==undefined)return !!st.reserveExplicitThisSetup;
 return window.UniverseHeavy?UniverseHeavy.reserveExplicitCurrent(lcReserveExplicitAt,lcLastIgnitionAt):(lcReserveExplicit&&lcReserveExplicitAt>lcLastIgnitionAt);
}
var lcPending=false, lcAutoLaunch=false, lcUserLookT=0, lcTrackS2=false,launchDirectEntry=false,lcPadUserLook=false;
var launchGateStart=0,launchGateTimer=null,launchGateData=null;
function launchDuration(seconds){if(!Number.isFinite(seconds))return '—';seconds=Math.max(0,Math.ceil(seconds));return seconds>=60?Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s':seconds+'s';}


function paintLaunchProgress(){
 const el=document.getElementById('launchAssetGate');if(!el)return;
 const p=launchGateData||{},get=id=>document.getElementById(id),bar=get('launchProgressBar'),valid=Number.isFinite(p.total)&&p.total>0&&Number.isFinite(p.done),pct=valid?Math.min(99,Math.floor(p.done/p.total*100)):null;
 get('launchProgressPhase').textContent=p.label||'Checking launch requirements';
 get('launchProgressCount').textContent=valid?pct+'%':p.completed!==undefined?p.completed+' / '+p.steps+' assemblies':'In progress';
 if(valid){bar.max=p.total;bar.value=Math.max(0,Math.min(p.done,p.total));}else if(p.steps&&p.completed!==undefined){bar.max=p.steps;bar.value=p.completed;}else bar.removeAttribute('value');
 const mib=n=>(n/1048576).toFixed(1)+' MiB';
 get('launchProgressBytes').textContent=valid?mib(p.done)+' / '+mib(p.total)+' verified':p.detail||'Waiting for measured progress';
 get('launchProgressCache').textContent=valid?mib(p.cachedBytes||0)+' local cache · '+mib(p.networkBytes||0)+' fetched':'';
 const rate=p.networkBytes>0&&p.elapsedMs>0?p.networkBytes/(p.elapsedMs/1000):0;
 get('launchProgressETA').textContent=valid&&p.done<p.total&&rate>0?'Transfer estimate: '+launchDuration((p.total-p.done)/rate)+' if remaining bytes need fetching · '+(rate/1048576).toFixed(1)+' MiB/s':valid&&p.done>=p.total?'Transfer complete — preparing model next':valid?'Transfer estimate: measuring or reading cache':'Time remaining: not yet measurable';
 get('launchProgressElapsed').textContent='Elapsed '+launchDuration((performance.now()-launchGateStart)/1000);
 paintGateRing(p,valid,pct);
}





var GATE_STAGE_RULES=[[/terrain/i,1],[/launchpad/i,2],[/tower/i,3],[/first stage/i,4],[/upper stage|dragon/i,5],[/first frame/i,7],[/assembling|flight systems|final readiness/i,6]];
function gateStageIndex(label){var t=String(label||'');for(var i=0;i<GATE_STAGE_RULES.length;i++)if(GATE_STAGE_RULES[i][0].test(t))return GATE_STAGE_RULES[i][1];return 0;}
var _gateStagePainted=-1,_gateRingPainted='',_gateFracPeak=0;
function paintGateRing(p,valid,pct){
 const wrap=document.getElementById('launchRingWrap'),arc=document.getElementById('launchRingArc'),pctEl=document.getElementById('launchRingPct');
 if(!wrap||!arc)return;
 const C=339.292;
 let frac=null;
 if(valid)frac=Math.max(0,Math.min(1,p.done/p.total));
 else if(p.steps&&p.completed!==undefined)frac=Math.max(0,Math.min(1,p.completed/p.steps));

 if(frac!==null){frac=Math.min(0.99,frac);if(frac<_gateFracPeak)frac=_gateFracPeak;else _gateFracPeak=frac;}
 const key=frac===null?'ind':frac.toFixed(3);
 if(key!==_gateRingPainted){_gateRingPainted=key;





  wrap.style.setProperty('--gate-frac',String(frac===null?0.25:frac));
  if(frac===null){wrap.classList.add('indeterminate');arc.style.strokeDasharray='70 '+(C-70);arc.style.strokeDashoffset='0';if(pctEl)pctEl.textContent='';}
  else{wrap.classList.remove('indeterminate');arc.style.strokeDasharray=String(C);arc.style.strokeDashoffset=String(C*(1-frac));if(pctEl)pctEl.textContent=Math.floor(frac*100)+'%';}
 }
 const stage=Math.max(_gateStagePainted,gateStageIndex(p.label));
 if(stage!==_gateStagePainted){_gateStagePainted=stage;
  document.querySelectorAll('#launchStages li').forEach(function(li,i){li.classList.toggle('done',i<stage);li.classList.toggle('active',i===stage);});
 }
}
var _frGateLabel='';
window.UniverseLaunchProgress=function(data){launchGateData=data;paintLaunchProgress();
 try{var lbl=(data&&data.label)||'';if(lbl&&lbl!==_frGateLabel){_frGateLabel=lbl;window.UniverseFlightRecorder?.event('gate',{label:lbl,detail:data.detail||null,done:data.done??null,total:data.total??null},true);}}catch(e){}};



function returnToEntryPicker(){if(window.__UNIVERSE_ENTRY_LOCK==='simulation'){location.href='index.html';return;}
 window.__launchEntryGen=(window.__launchEntryGen||0)+1;
 window.__entryLoadsPending=false;
 lcPending=false;lcAutoLaunch=false;launchDirectEntry=false;
 var L=(typeof lcSurf==='function')?lcSurf():null;if(L)L.firstFramePending=false;
 if(S.flight.launchActive)exitLaunch();
 if(S.view.surfaceActive)exitSurface();
 setLaunchAssetGate('ready');
 if(window.UniverseEntry)UniverseEntry.chosen=null;
 document.body.classList.remove('entry-simulation','entry-observation');
 document.querySelectorAll('.mode-btn[data-mode="flight"],.mode-btn[data-mode="launch"]').forEach(function(b){b.hidden=false});
 location.href='index.html';return;
 try{window.UniverseFlightRecorder?.event('gate',{state:'cancel-to-entry'},true);}catch(e){}
}
function setLaunchAssetGate(state,message){
 var el=document.getElementById('launchAssetGate');
 if(!el){
  el=document.createElement('section');el.id='launchAssetGate';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Preparing for launch');
  el.innerHTML='<div class="gate-shell"><div class="gate-kicker">UNIVERSE · FLIGHT SYSTEM</div><h2>Preparing for launch</h2><p id="launchAssetGateText"></p><div class="gate-ringwrap indeterminate" id="launchRingWrap" aria-hidden="true"><div class="gate-halo"></div><div class="gate-earth"></div><svg viewBox="0 0 120 120"><defs><linearGradient id="gateGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.45" stop-color="#6366f1"/><stop offset="0.75" stop-color="#a855f7"/><stop offset="1" stop-color="#ff5a3c"/></linearGradient></defs><circle class="gate-ring-track" cx="60" cy="60" r="54"></circle><circle id="launchRingArc" cx="60" cy="60" r="54"></circle></svg><div class="gate-ring-pct" id="launchRingPct"></div></div><div id="launchProgressPanel"><div class="gate-phase-row"><span id="launchProgressPhase"></span><strong id="launchProgressCount"></strong></div><progress id="launchProgressBar" aria-label="Verified asset preparation progress"></progress><div id="launchProgressBytes"></div><div id="launchProgressCache"></div><ol id="launchStages" aria-label="Preparation stages"><li>Device &amp; saved assets</li><li>Measured terrain</li><li>Launchpad</li><li>Tower &amp; launch complex</li><li>First stage</li><li>Upper stage &amp; Crew Dragon</li><li>Flight systems</li><li>First frame</li></ol><div id="launchProgressETA"></div><div id="launchProgressElapsed"></div></div><p class="gate-note">Original Falcon and tower. No substitute models.</p><div class="gate-actions"><button id="launchAssetRetry" type="button" hidden>Retry</button><button id="launchAssetBack" type="button" hidden>Return to observatory</button></div><div id="launchStreamActions" class="gate-actions"><button id="launchAssetReturnFlight" type="button">Return to flight</button><button id="launchAssetRestoreRetry" type="button">Retry restore</button></div></div>';
  document.body.appendChild(el);
  (document.getElementById('launchAssetRetry')||{}).onclick=function(){ if(window.LunxAssets?.moduleImportFailed?.()){setLaunchAssetGate('loading','Reloading fresh to clear the failed launch module…');window.LunxAssets.freshReloadForModule();return;}launchGateStart=0;launchGateData=null;if(S.flight.launchActive){setLaunchAssetGate('loading','Retrying original assets.');beginLaunchAtPad();}else{launchDirectEntry=true;enterLaunchPad();}};
  (document.getElementById('launchAssetBack')||{}).onclick=function(){returnToEntryPicker();};
 }
 if(state==='loading'&&!launchGateStart){launchGateStart=performance.now();launchGateData=null;_gateFracPeak=0;_gateStagePainted=-1;_gateRingPainted='';}
 var _prevGate194=el.dataset.state;
 el.style.display=state==='ready'?'none':'flex';el.dataset.state=state;





 if(state==='ready'&&(_prevGate194==='loading'||_prevGate194==='streaming')&&typeof S!=='undefined'&&S.flight&&S.flight.launchActive&&!(typeof launchState!=='undefined'&&launchState)){try{window.__censusInvalidate194&&window.__censusInvalidate194('gate-ready-pad');}catch(e){}}
 document.getElementById('launchAssetGateText').textContent=message||'';
 document.getElementById('launchProgressPanel').hidden=state==='error';
 document.getElementById('launchAssetRetry').hidden=state!=='error';
 var _back=document.getElementById('launchAssetBack');
 _back.hidden=!(state==='error'||state==='loading');
 _back.textContent=state==='loading'?'Cancel — back to entry':'Back to entry';
 var streamActions=document.getElementById('launchStreamActions');if(streamActions)streamActions.style.display=state==='streaming'?'flex':'none';
 try{window.UniverseFlightRecorder?.event('gate',{state:state,message:message||null,elapsedMs:launchGateStart?Math.round(performance.now()-launchGateStart):null},true);}catch(e){}
 if(state==='ready'||state==='error'){if(launchGateTimer)clearInterval(launchGateTimer);launchGateTimer=null;if(state==='ready'){launchGateStart=0;launchGateData=null;
  if(window.__entryLoadsPending&&window.UniverseEntry&&UniverseEntry.chosen==='simulation'){window.__entryLoadsPending=false;window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.('simulation');}}}
 else{paintLaunchProgress();if(!launchGateTimer)launchGateTimer=setInterval(paintLaunchProgress,1000);}
}
window.UniverseLaunchGate=setLaunchAssetGate;



var LC_M_PER_KM=6;
function buildFalcon(){

 var g=new THREE.Group(),s1=new THREE.Group(),s2=new THREE.Group();
 g.name='V60 flight transform anchors';s1.name='Booster transform';s2.name='Upper stack transform';s2.position.y=44.5;
 s1.userData.legs=[];g.add(s1,s2);g.userData.s1=s1;g.userData.s2=s2;



 var spacing=window.UniverseHeavy?UniverseHeavy.DIMS.coreSpacingM:4.27;
 var s1Left=new THREE.Group(),s1Right=new THREE.Group();
 s1Left.name='Left booster transform';s1Right.name='Right booster transform';
 s1Left.position.x=-spacing;s1Right.position.x=spacing;
 s1Left.userData.legs=[];s1Right.userData.legs=[];
 g.add(s1Left,s1Right);g.userData.s1Left=s1Left;g.userData.s1Right=s1Right;
 return g;
}

function lcSurf(){var g=surfCache.earth; return (g&&g.userData.launch)?g.userData.launch:null}





function lcVehicle(){var v=lcVal('lcVehicle');return v==='falcon-heavy'?'falcon-heavy':'falcon9'}
function lcIsHeavy(){var st=launchState;return (st&&st.vehicle?st.vehicle:lcVehicle())==='falcon-heavy'}





function heavyWarmupObjects228(L){var objs=[];if(!L)return objs;var roots=[...Object.values(L.heavyFlames||{}),...Object.values(L.heavyCones||{}),L.heavyStruts,...Object.values(L.heavyPads||{}),L.heavyDroneship];try{for(var _c228 of Object.values(L.model?.heavy?.cores?.()||{}))if(_c228?.root)roots.push(_c228.root);}catch(e){}for(var _r228 of roots)if(_r228)walk98(_r228,function(o){if((o.isMesh||o.isPoints||o.isSprite)&&o.material&&o.geometry)objs.push(o);});return objs;}
function enqueueHeavyWarmup228(L,why){if(!L||!L.effectWarmup?.enqueue||L._heavyWarmup228)return 0;try{freezeCensus282(L,Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean));}catch(e){}  var objs=heavyWarmupObjects228(L);if(!objs.length)return 0;L._heavyWarmup228=true;var _fresh228=warmupRegistry263(L,objs);var n=(typeof stageWarmupEnqueue189==='function')?stageWarmupEnqueue189(L,_fresh228):L.effectWarmup.enqueue(_fresh228);try{window.UniverseFlightRecorder?.event('heavy-warmup228',{why:why||null,objects:objs.length,enqueued:n},true);}catch(e){}return n;}
function lcHeavySync(L){
 if(!L)return;
 var heavy=lcIsHeavy();
 L.heavyVehicle=heavy?'falcon-heavy':'falcon9';
 var attached=!(launchState&&launchState.sideSep);
 for(var id of ['side-left','side-right']){
  if(L.heavyCones&&L.heavyCones[id])L.heavyCones[id].visible=heavy;
  if(!heavy&&L.heavyFlames&&L.heavyFlames[id])L.heavyFlames[id].visible=false;
 }
 if(L.heavyStruts){L.heavyStruts.visible=heavy;var _rel=attached?0:Math.min(1,Math.max(0,((launchState?.snap?.t??launchState?.t??0)-(launchState?.sideSepT??-9))/0.6));L.heavyStruts.userData.setAttached?.(attached,_rel);}
 for(var name of ['LZ-1','LZ-2'])if(L.heavyPads&&L.heavyPads[name])L.heavyPads[name].visible=heavy;
 if(L.heavyDroneship)L.heavyDroneship.visible=heavy;
 if(L.model&&L.model.heavy)L.model.heavy.setVehicle(L.heavyVehicle);
 if(heavy)lcDroneshipStation(L,launchState&&launchState.snap);
 if(heavy)enqueueHeavyWarmup228(L,'heavy-sync');
}







function lcDroneshipStation(L,snap){
 var ship=L&&L.heavyDroneship;if(!ship)return null;
 var centre=snap&&Array.isArray(snap.cores)?snap.cores.find(function(c){return c.id==='centre'}):null;
 var down=centre&&centre.landingSite&&Number.isFinite(centre.landingSite.downrangeM)?centre.landingSite.downrangeM:600000;
 var pos=lcScenePos(L,0,down,new THREE.Vector3());
 ship.position.copy(pos);ship.position.y-=2.4;
 var yaw=Math.atan2(-L.dirH.z,L.dirH.x);
 ship.quaternion.setFromAxisAngle(YAXIS,yaw);
 if(L.continuous&&L.continuous.ready&&window.UniverseContinuousEarth){
  var tilt=new THREE.Quaternion().setFromAxisAngle(L.axis,down/UniverseContinuousEarth.R);
  ship.quaternion.premultiply(tilt);
 }
 ship.userData.stationDownrangeM=down;
 return pos;
}

function resetSurfaceFalcon(){
 launchState?.mission?.dispose?.();launchState?.returnMission?.dispose?.();lcDisposeWaterSurface(launchState);
 var L=lcSurf(); if(!L)return;



 if(L.effectWarmup&&L.effectWarmupObjects&&window.__padProgramsReleased){window.__padProgramsReleased=false;L.effectWarmup.enqueue(L.effectWarmupObjects,{force:true});}

 L.continuous?.localWeatherClouds?.hide();
 if(L.s1.parent!==L.falcon)L.falcon.add(L.s1);
 if(L.s2.parent!==L.falcon)L.falcon.add(L.s2);
 L.s1.position.set(0,0,0); L.s1.quaternion.identity();
 L.s2.position.set(0,44.5,0); L.s2.quaternion.identity(); L.s2.visible=true;

 var _spacing=window.UniverseHeavy?UniverseHeavy.DIMS.coreSpacingM:4.27;
 for(var _hid of ['side-left','side-right']){
  var _anchor=L.heavyAnchors&&L.heavyAnchors[_hid];if(!_anchor)continue;
  if(_anchor.parent!==L.falcon)L.falcon.add(_anchor);
  _anchor.position.set(_hid==='side-left'?-_spacing:_spacing,0,0);
  _anchor.quaternion.identity();_anchor.visible=true;
 }
 L.falcon.position.copy(L.padPos); L.falcon.quaternion.setFromAxisAngle(YAXIS,L.faceYaw);
 L.s1.userData.legs.forEach(function(lg){lg.visible=false});
 if(window.UniverseFlame){UniverseFlame.plumeCold(L.flame,9);UniverseFlame.plumeCold(L.flame2,1);for(var _fid of ['side-left','side-right'])if(L.heavyFlames&&L.heavyFlames[_fid])UniverseFlame.plumeCold(L.heavyFlames[_fid],9);}else{if(L.flame)L.flame.visible=false;if(L.flame2)L.flame2.visible=false;}
 L.heavyStruts?.userData.restoreStubs?.();
 if(launchState)launchState.sideSep=false;
 lcHeavySync(L);
 if(window.UniverseSmokeWater){UniverseSmokeWater.smokeCold(L.smokeCloud);UniverseSmokeWater.smokeCold(L.smokeCloudLZ);UniverseSmokeWater.delugeCold(L.deluge);}
 L.smoke.forEach(function(s){s.visible=false;s.material.opacity=0; s.userData.r=4});
 if(typeof destinationReturnModel!=='undefined'&&destinationReturnModel?.flown)destinationReturnModel=null;
 if(window.Lunx)Lunx.reset(L);
 lcReturnControlsReset();
}
function lcReturnControlsReset(){const burn=document.getElementById('lcReturnBurn');if(burn)burn.checked=true;for(const id of ['lcEntryProfile','lcEntryDensity','lcEntryCondition']){const e=document.getElementById(id);if(e)e.disabled=false;}const status=document.getElementById('lcReturnStatus');if(status)status.textContent='Plan a return after orbital insertion.';const b=document.getElementById('lcChuteRequest');if(b)b.disabled=true;}






var lcElCache={};
function lcEl(id){var cache=lcElCache||(lcElCache={}),e=cache[id];if(e&&e.isConnected)return e;e=document.getElementById(id);if(e)cache[id]=e;return e;}
function lcSetMsg(t){var e=lcEl('launchMsg'); if(e&&e.textContent!==t)e.textContent=t}







var lcPhaseTimer=null;
function lcSetPhase(t){var e=document.getElementById('lcPhase'); if(!e)return; if(lcPhaseTimer){clearTimeout(lcPhaseTimer);lcPhaseTimer=null;} try{launchTelemetry.lastAction=t;launchTelemetry.lastActionAt=Date.now();}catch(err){} e.hidden=false; e.textContent=t; lcPhaseTimer=setTimeout(function(){e.textContent=''; e.hidden=true; lcPhaseTimer=null;},2000);}
function lcVal(id){var e=lcEl(id);return e?e.value:null}
function lcNumInput(id,fb){var v=parseFloat(lcVal(id));return isFinite(v)?v:fb}
function lcBind(id,evt,fn){var e=document.getElementById(id);if(e)e[evt]=fn;return e}




function lcMissionAdvance(st,seconds){




 if(!st?.mission||st.mission.done||!(seconds>0))return st?.snap;
 const n=Math.min(6,Math.floor(seconds/.1));
 if(st.mission.advance){
  st.mission.drain(next=>{st.snap=next;});
  if(!st.mission.busy&&n>0)st.mission.advance(n);
  st.mission.drain(next=>{st.snap=next;});
 }else if(typeof st.mission.step==='function'){
  for(let i=0;i<n&&!st.mission.done;i++)st.snap=st.mission.step(.1);
 }
 return st.snap;
}
function lcFlightCmd(cmd){var st=launchState;if(st&&st.mission&&typeof st.mission.command==='function'){try{st.mission.command(cmd)}catch(err){lcSetMsg('Command not applied: '+err.message)}}}













function lcRecoveryCueExpired(cue,falconSnap){
 if(!cue||cue.id!=='recovery')return false;
 if(!falconSnap)return true;
 var ph=falconSnap.phase;
 if(ph==='orbit'||ph==='dragon-coast')return true;
 var bp=falconSnap.booster&&falconSnap.booster.phase;
 if(bp==='landed'||bp==='crashed')return true;
 return Number.isFinite(cue.firedAtS)&&Number.isFinite(falconSnap.t)&&
  falconSnap.t>=cue.firedAtS+600;
}
function lcCueTick(falconSnap,returnSnap){
 var st=launchState;if(!st||!st.cues)return;
 if(!returnSnap&&typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer?.state?.returnVehicle&&S.flight.physicalTransfer.state.air){
  var _rv=S.flight.physicalTransfer.state.returnVehicle,_air=S.flight.physicalTransfer.state.air;
  returnSnap={altitude:_air.h,speedRel:_air.speed,radialSpeed:_air.relative[0]*_air.up[0]+_air.relative[1]*_air.up[1]+_air.relative[2]*_air.up[2],chuteStatus:_rv.phase==='drogue'?'drogue':_rv.phase==='main'?'main':_rv.chuteStatus==='failed'?'failed':'armed',phase:_rv.phase,failure:_rv.failure,destroyed:_rv.destroyed,done:!!S.flight.physicalTransfer.stop};
 }
 var res=st.cues.update(falconSnap||null,returnSnap||null);
 res.events.forEach(function(ev){
  if(ev.type==='cue-missed')lcSetMsg('Cue missed — '+ev.label+'. The physics decides the outcome.');
 });


 for(var _ri=0;_ri<res.active.length;_ri++){
  var _rc=res.active[_ri];
  if(_rc&&_rc.state==='active'&&lcRecoveryCueExpired(_rc,falconSnap||null))
   st.cues.dismiss(_rc.id);
 }
 var banner=lcEl('lcCueBanner');if(!banner)return;
 var cue=null;
 for(var _ci=0;_ci<res.active.length;_ci++)
  if(res.active[_ci]&&res.active[_ci].state==='active'){cue=res.active[_ci];break;}
 if(!cue){banner.hidden=true;var _ann=lcEl('lcCueAnnounce');if(_ann)_ann._cueId=null;return;}
 banner.hidden=false;
 var txt=lcEl('lcCueText');
 if(txt){var full=cue.label+(cue.secondsToWindow!=null?' — '+cue.secondsToWindow.toFixed(1)+' s':'')+(cue.detail?' · '+cue.detail:'');var _ct=cue.label+(cue.secondsToWindow!=null?' — '+cue.secondsToWindow.toFixed(1)+' s':'');if(txt._txt!==_ct){txt._txt=_ct;txt.textContent=_ct}if(txt.title!==full)txt.title=full;}




 var det=lcEl('lcCueDetail');
 if(det&&det._txt!==(cue.detail||'')){det._txt=cue.detail||'';det.textContent=det._txt}
 var btn=lcEl('lcCueAction');
 if(btn){var _bt=cue.actionLabel+(cue.windowOpen?'':(cue.id==='drogue'||cue.id==='main')?' (queues)':' (not yet)');  if(btn._txt!==_bt){btn._txt=_bt;btn.textContent=_bt}if(btn.disabled===!!cue.actionEnabled)btn.disabled=!cue.actionEnabled;
  if(btn._cueId!==cue.id){btn._cueId=cue.id;btn.onclick=function(){var r=st.cues.act(cue.id);if(!r.ok)lcSetMsg('Cue action not ready: '+r.reason);else banner.hidden=true;};}}
 var ann=lcEl('lcCueAnnounce');if(ann&&ann._cueId!==cue.id){ann._cueId=cue.id;ann.textContent=cue.label+(cue.detail?'. '+cue.detail:'')}
 var dis=lcEl('lcCueDismiss');
 if(dis&&dis._cueId!==cue.id){dis._cueId=cue.id;dis.onclick=function(){st.cues.dismiss(cue.id);banner.hidden=true;};}
}











var lcReturnPreviewRun=null,lcReturnTargetState={key:null,lastRunMs:0,hasPreview:false,target:null};



function lcLiveReturnTarget(){
 var r=window.UniverseDragonReturn?UniverseDragonReturn.R+200000:6571000;
 var reference={position:[r,0,0],velocity:[0,Math.sqrt((window.UniverseDragonReturn?UniverseDragonReturn.MU:3.986004418e14)/r),0]};
 if(!window.UniverseReturnPreview||!UniverseReturnPreview.liveReturnTarget)
  return {initial:(launchState&&launchState.snap&&launchState.snap.position)?{position:launchState.snap.position.slice(),velocity:launchState.snap.velocity.slice()}:reference,source:'from current orbit',live:false};
 var f=S.flight.physicalTransfer,ms=f?f.epoch+f.state.elapsed*1000:S.clock.simMs;
 return UniverseReturnPreview.liveReturnTarget({
  transferState:f?f.state:null,snap:launchState?launchState.snap:null,
  earthPosition:physicalBody('earth',ms),earthVelocity:bodyVelocityMps('earth',ms),
  reference:reference});
}




function lcReturnTargetTick(){
 if(!S.flight.launchActive&&!S.flight.physicalTransfer)return;
 var lab=document.getElementById('lcReturnLab');
 var panelOpen=!!(lab&&lab.open&&!lab.hidden);
 var target=lcLiveReturnTarget();if(!target)return;
 lcReturnTargetState.target=target;window.__lcReturnTarget=target;
 var settings=[document.getElementById('lcEntryProfile')?.value,document.getElementById('lcEntryDensity')?.value,document.getElementById('lcEntryCondition')?.value].join('/');
 var key=window.UniverseReturnPreview?UniverseReturnPreview.returnTargetKey(target,settings):null;
 if(window.UniverseReturnPreview&&UniverseReturnPreview.previewDue(lcReturnTargetState.key,key,performance.now(),lcReturnTargetState.lastRunMs,panelOpen,lcReturnTargetState.hasPreview)&&!lcReturnPreviewRun){
  lcReturnTargetState.key=key;lcReturnTargetState.lastRunMs=performance.now();
  lcReturnPreview();
 }
}
function lcReturnPreview(){
 var el=document.getElementById('lcReturnPreview');if(!el)return;
 if(!window.UniverseDragonReturn||!window.UniverseReturnPreview){
  if(lcReturnPreviewRun){lcReturnPreviewRun.cancel();lcReturnPreviewRun=null;}
  el.textContent='';return;
 }
 var st=launchState,target=lcLiveReturnTarget();
 if(!target){el.textContent='';return;}
 var initial=target.initial,source=target.source;
 lcReturnTargetState.target=target;window.__lcReturnTarget=target;
 var opts={profile:document.getElementById('lcEntryProfile').value,densityScale:Number(document.getElementById('lcEntryDensity').value),condition:document.getElementById('lcEntryCondition').value};
 if(!UniverseReturnPreview.startPreview){


  try{
   var predSync=UniverseReturnPreview.predictReturn(UniverseDragonReturn,initial,opts);
   el.textContent=UniverseReturnPreview.formatPreview(predSync,source);lcReturnTargetState.hasPreview=true;
   el.style.color=predSync.failure?'#fca5a5':'';
  }catch(e){el.textContent='Preview unavailable: '+e.message;}
  return;
 }
 var run=UniverseReturnPreview.startPreview(UniverseDragonReturn,initial,opts,{
  isCurrent:function(){return launchState===st;}
 });
 lcReturnPreviewRun=run;
 run.promise.then(function(pred){
  if(!pred||lcReturnPreviewRun!==run)return;
  lcReturnPreviewRun=null;
  el.textContent=UniverseReturnPreview.formatPreview(pred,source);lcReturnTargetState.hasPreview=true;
  el.style.color=pred.failure?'#fca5a5':'';
 },function(e){
  if(lcReturnPreviewRun!==run)return;
  lcReturnPreviewRun=null;
  el.textContent='Preview unavailable: '+e.message;
 });
}






var lcAudioEngine=null,lcAudioLoading=false;
function lcAudioStart(){
 if(!lcSoundOn)return;





 if(!window.UniverseAudio){
  if(!lcAudioLoading){

   const C=window.AudioContext||window.webkitAudioContext;
   try{if(C&&!lcAudioStart.context)lcAudioStart.context=new C();}catch(e){}lcAudioLoading=true;
   var sc=document.createElement('script');
   try{sc.src=UniverseBuild.versionedUrl('universe-audio.js',location.href).href;}catch(e){lcAudioLoading=false;return;}
   sc.onload=function(){lcAudioLoading=false;if(lcSoundOn&&(S.flight.launchActive||S.flight.physicalTransfer))lcAudioStart();else lcAudioRelease();};
   sc.onerror=function(){lcAudioLoading=false;lcAudioRelease();};
   document.head.appendChild(sc);}
  return;
 }
 try{
  if(!lcAudioEngine){
   const pending=lcAudioStart.context;lcAudioStart.context=null;
   lcAudioEngine=UniverseAudio.createEngine(pending?{audioContextFactory:()=>pending}:undefined);
  }
  if(!lcAudioEngine.start())lcAudioEngine=null;
 }catch(e){lcAudioEngine=null}
}
function lcAudioStop(){if(lcAudioEngine){lcAudioEngine.silence();lcAudioEngine.suspend()}}
function lcAudioRelease(){
 if(lcAudioStart.context){lcAudioStart.context.close().catch(()=>{});lcAudioStart.context=null;}
 if(lcAudioEngine){lcAudioEngine.release();lcAudioEngine=null}}
function lcAudioWarp(){
 if(S.clock.paused)return 0;
 var eff=launchClockEffective&&launchClockEffective.rate;
 return eff>0?eff:(window.UniverseSpeed?UniverseSpeed.get():1);
}






var _lcAudioListener={kind:'ground',key:'ground'};
function lcAudioListener(st){
 var f=S.flight.physicalTransfer;
 if(f){
  _lcAudioListener.kind=f.cabinView?'cabin':'external';
  _lcAudioListener.key=f.cabinView?'cabin':'external:transfer';
  return _lcAudioListener;
 }
 var mode=window.UniverseLaunchCam&&UniverseLaunchCam.mode?UniverseLaunchCam.mode():'ground';
 if(window.UniverseLaunchCam&&UniverseLaunchCam.CABIN_VIEWS.includes(mode)){_lcAudioListener.kind='cabin';_lcAudioListener.key='cabin';}
 else if(mode==='ground'){_lcAudioListener.kind='ground';_lcAudioListener.key='ground';}
 else{_lcAudioListener.kind='external';_lcAudioListener.key='external:'+mode;}
 return _lcAudioListener;
}
function lcAudioDistance(st,listener,altM,downrangeM,separationM,point){
 var _sep=Math.max(0,separationM||0);
 if(listener.kind==='cabin')return 30+_sep;
 if(point&&typeof worldCamera!=='undefined')return Math.max(1,worldCamera.position.distanceTo(point));
 if(listener.kind==='external'){
  var target=S.flight.physicalTransfer?_destOriginV:st?.trackPos;
  var d=target&&typeof worldCamera!=='undefined'?worldCamera.position.distanceTo(target):300;
  return Math.max(1,Math.hypot(d,_sep));
 }
 var L=lcSurf(),scenePad=L&&L.padPos&&typeof worldCamera!=='undefined'?worldCamera.position.distanceTo(L.padPos):55;
 return Math.hypot(altM||0,downrangeM||0,scenePad);
}
function lcAudioNode(L,key){
 if(!L||S.flight.physicalTransfer)return null;
 if(key==='booster'||(key==='main'&&!launchState?.sep))return L.s1;
 if(key==='side-left')return L.heavyAnchors?.[key]||L.s1Left;
 if(key==='side-right')return L.heavyAnchors?.[key]||L.s1Right;
 return L.s2;
}
function lcAudioRangeRate(st,key,rangeM,simT){
 if(!st)return 0;
 st._audioRange=st._audioRange||{};
 var prev=st._audioRange[key],rate=0;
 if(prev&&simT>prev.t)rate=(rangeM-prev.range)/(simT-prev.t);


 if(prev){prev.range=rangeM;prev.t=simT;}
 else st._audioRange[key]={range:rangeM,t:simT};
 return Math.max(-2000,Math.min(2000,rate));
}








var _lcAudioMapped=[];
var _lcAudioInput={body:'earth',listener:'ground',warp:1,pan:0,listenerAltM:0,sources:_lcAudioMapped};
var _lcAudioParams={};
function lcAudioFrame(st,sources,simT){
 if(!lcAudioEngine||!lcSoundOn||!window.UniverseAudio||document.hidden)return;
 var _now=performance.now();if(_now-(lcAudioFrame._at||0)<50)return;lcAudioFrame._at=_now;
 var listener=lcAudioListener(st);
 lcAudioEngine.setListenerKey(listener.key);
 var _srcs=sources||[],_n=_srcs.length;
 _lcAudioMapped.length=_n;
 var L=lcSurf(),focus=listener.key.slice(9),follow=focus==='booster'?'booster':focus;
 var tracked=_srcs.find(s=>s.key===follow)||_srcs[0];
 var bearing=listener.kind==='cabin'?null:(lcAudioFrame._point??=new THREE.Vector3());
 var axis=lcAudioFrame._axis??=new THREE.Vector3(),maxPower=0,sourcePan=null;
 for(var _i=0;_i<_n;_i++){var src=_srcs[_i];
  var node=lcAudioNode(L,src.key),point=null,shadow=0;
  if(bearing&&node){

   point=getWorldPosition98(node,bearing);
   axis.set(0,1,0).transformDirection(node.matrixWorld);
   if(src.key!=='capsule')point.addScaledVector(axis,-2);
  }else if(bearing&&S.flight.physicalTransfer)point=bearing.copy(_destOriginV);
  var dist=lcAudioDistance(st,listener,src.altM,src.downrangeM,src.separationM,point);
  if(point){
   point.sub(worldCamera.position).normalize();
   if(node)shadow=Math.min(1,Math.max(0,(-axis.dot(point)-.68)/.32));
   var power=(src.thrustN||src.heatWm2||src.qPa||1)/(dist*dist);
   if(power>maxPower){
    maxPower=power;sourcePan=point.dot(axis.set(1,0,0).applyQuaternion(worldCamera.quaternion));
   }
  }
  var slot=_lcAudioMapped[_i]||(_lcAudioMapped[_i]={thrustN:0,altM:0,distanceM:0,qPa:0,rangeRateMs:0});
  slot.thrustN=src.thrustN;slot.altM=src.altM;slot.distanceM=dist;slot.qPa=src.qPa||0;
  slot.body=src.body||'earth';slot.heatWm2=src.heatWm2||0;slot.water=src.water||0;
  slot.cabinRefThrustN=src.cabinRefThrustN;slot.cabinGainAtRef=src.cabinGainAtRef;
  slot.separationM=src.separationM||0;slot.occlusion=shadow;slot.local=src===tracked;slot.detached=src!==tracked;
  slot.listenerAltM=listener.kind==='ground'?Math.max(0,worldCamera.position.y||0):Math.max(0,tracked.altM||0);
  slot.rangeRateMs=listener.kind!=='cabin'?lcAudioRangeRate(st,listener.key+src.key,dist,simT):0;
 }
 var _pan=0;try{var _tgt=st&&st.trackPos?st.trackPos:lcSurf()?.padPos;if(_tgt&&typeof worldCamera!=='undefined'){var _d=(lcAudioFrame._d??=new THREE.Vector3()).copy(_tgt).sub(worldCamera.position).normalize();var _r=(lcAudioFrame._r??=new THREE.Vector3()).set(1,0,0).applyQuaternion(worldCamera.quaternion);_pan=Math.max(-1,Math.min(1,_d.dot(_r)));}}catch(e){}
 _lcAudioInput.listener=listener.kind;_lcAudioInput.warp=lcAudioWarp();
 _lcAudioInput.pan=listener.kind==='cabin'?0:(sourcePan??_pan);
 _lcAudioInput.listenerAltM=listener.kind==='ground'?0:(_n?_lcAudioMapped[0].altM:0);
 lcAudioEngine.update(UniverseAudio.engineParams(_lcAudioInput,_lcAudioParams));
}



var _lcThumpInput={body:'earth',listener:'ground',warp:1,pan:0,sourceAltM:0,listenerAltM:0,distanceM:0};
function lcThump(type,altM,downrangeM,separationM=0,body='earth',strength=1,fault=false){
 if(!lcAudioEngine||!lcSoundOn||!window.UniverseAudio||document.hidden)return;
 var st=launchState,listener=lcAudioListener(st);
 var _pan=0;try{var _tgt=st&&st.trackPos?st.trackPos:lcSurf()?.padPos;if(_tgt&&typeof worldCamera!=='undefined'){var _d=(lcThump._d??=new THREE.Vector3()).copy(_tgt).sub(worldCamera.position).normalize();var _r=(lcThump._r??=new THREE.Vector3()).set(1,0,0).applyQuaternion(worldCamera.quaternion);_pan=Math.max(-1,Math.min(1,_d.dot(_r)));}}catch(e){}





 _lcThumpInput.listener=listener.kind;_lcThumpInput.warp=lcAudioWarp();
 _lcThumpInput.pan=listener.kind==='cabin'?0:_pan;
 _lcThumpInput.sourceAltM=Math.max(0,altM||0);
 _lcThumpInput.listenerAltM=listener.kind==='ground'?0:Math.max(0,altM||0);
 _lcThumpInput.distanceM=lcAudioDistance(st,listener,altM,downrangeM,separationM);
 _lcThumpInput.body=body;_lcThumpInput.strength=strength;_lcThumpInput.fault=fault;
 _lcThumpInput.detached=separationM>0;_lcThumpInput.received=type==='boom';
 lcAudioEngine.playEvent(type||'sep',_lcThumpInput);
}

function lcBoomCheck(st,key,speedRelMs,altM,downrangeM,simT){
 if(!st||!window.UniverseAudio||!lcSoundOn)return;
 var c=UniverseAudio.speedOfSoundMs('earth',Math.max(0,altM||0));
 var pad=lcSurf()?.padPos;
 if(!(c>0)||!pad)return;
 var history=(st._boom??={})[key]??={};
 var crossRange=Math.hypot(pad.x-worldCamera.position.x,pad.z-worldCamera.position.z);
 if(UniverseAudio.coneCrossing(history,downrangeM||0,altM+pad.y-worldCamera.position.y,
    Math.abs(speedRelMs||0)/c,crossRange,simT)&&lcAudioListener(st).kind==='ground')
  lcThump('boom',altM,downrangeM);
}
function lcCapsuleEvents(memory,prop,source,fault){
 var mask=0,force=0,ports=prop?.dracoAllocation?.ports||prop?.attitudeJet?.ports;
 if(ports)for(var p of ports)if(p.actualThrustN>0&&!p.abort&&!p.detached&&!p.destroyed){
  mask|=1<<p.index;force+=p.actualThrustN;
 }
 if(mask&~memory.audioMask)lcThump('draco-puff',source.altM,0,0,source.body,Math.sqrt(force/1600));
 memory.audioMask=mask;
 if(!source.thrustN&&force)source.thrustN=force;
 if(fault&&!memory.audioFault)lcThump('alarm',source.altM,0,0,source.body,1,true);
 memory.audioFault=!!fault;
}
document.addEventListener('visibilitychange',function(){
 if(!lcAudioEngine)return;
 if(document.hidden)lcAudioEngine.suspend();
 else if(lcSoundOn&&(S.flight.launchActive||S.flight.physicalTransfer))lcAudioEngine.resume();
});








function lcMinimumDepartureDv(p,v,target,epoch){
 if(target==='earth'||target==='manual')return 0;
 const P=UniversePhysics,center=physicalBody('earth',epoch),bodyV=P.sub(physicalBody('earth',epoch+500),physicalBody('earth',epoch-500)),r=P.norm(P.sub(p,center)),orbSpeed=P.norm(P.sub(v,bodyV)),mu=P.bodies.earth[1];
 if(!(r>0))return Infinity;


 const destination=target==='moon'?physicalBody('moon',epoch):null,apo=destination?P.norm(P.sub(destination,center)):Infinity;
 if(r>=apo||r>1e9)return 0;
 const required=Math.sqrt(Math.max(0,2*mu*(1/r-1/apo)));
 return Math.max(0,required-orbSpeed);
}

function lcSpacecraft(){var v=(typeof lcVal==='function'?lcVal('lcSpacecraft'):'crew-dragon');return window.UniverseVehicles?UniverseVehicles.get(v):{id:'crew-dragon',dryFloorKg:9500,ispS:300,thrustN:1600,thrusterCount:4,thrustPerThrusterN:400}}
function lcFuelPlan(declaredFuelKg,capsuleMassKg,destination,shieldId,spacecraftId){





 try{const p=window.UniverseVehicles?.plan(declaredFuelKg,capsuleMassKg,destination,shieldId,spacecraftId||lcSpacecraft().id);if(p)return p;}catch(e){ }
 const craft=lcSpacecraft(),shieldExtra=shieldId==='lunar'?530:0,dryFloor=craft.dryFloorKg+shieldExtra,ispS=craft.ispS||300;
 const declaredKg=Math.max(0,Number.isFinite(declaredFuelKg)?declaredFuelKg:0);
 const capsuleKg=Number.isFinite(capsuleMassKg)&&capsuleMassKg>0?capsuleMassKg:12519;
 const fuelKg=declaredKg,flownMassKg=Math.max(capsuleKg,dryFloor+fuelKg),dryKg=flownMassKg-fuelKg;
 const dvMps=ispS*9.80665*Math.log((dryKg+fuelKg)/dryKg);
 let requiredDvMps=0;
 if(destination&&destination!=='earth'&&destination!=='manual'){const mu=3.986004418e14,r=6571000,vc=Math.sqrt(mu/r);
  requiredDvMps=destination==='moon'?Math.sqrt(Math.max(0,2*mu*(1/r-1/384400000)))-vc:(Math.sqrt(2)-1)*vc;}
 let requiredFuelKg=0;
 if(requiredDvMps>0){const ratio=Math.exp(requiredDvMps/(ispS*9.80665));
  requiredFuelKg=Math.ceil(ratio<=capsuleKg/dryFloor?capsuleKg*(1-1/ratio):dryFloor*(ratio-1));}
 return{spacecraft:craft.id||'crew-dragon',declaredKg,onboardKg:0,thrustN:craft.thrustN,ispS,fuelKg,dryKg,dryFloorKg:dryFloor,shield:shieldId==='lunar'?'lunar':'leo',shieldAblativeKg:shieldId==='lunar'?850:320,shieldExtraDryKg:shieldExtra,flownMassKg,kitKg:Math.max(0,flownMassKg-capsuleKg),dvMps,requiredDvMps,requiredFuelKg,sufficient:dvMps>=requiredDvMps,fallback:true};
}



function lcDeclareTopUp(propulsion,kg){
 if(!propulsion)return 0;
 const add=Math.max(0,Number.isFinite(kg)?kg:0);
 propulsion.fuelKg=Math.max(0,propulsion.fuelKg||0)+add;
 window.UniverseDraco?.sync(propulsion);
 if(propulsion.massKg!=null)propulsion.massKg=propulsion.dryKg+propulsion.fuelKg;
 return add;
}












function lcSyncFlightState(st,snap){
 if(!st||!snap||st.handedOff||!Array.isArray(snap.position)||!Array.isArray(snap.velocity)||!Number.isFinite(snap.t))return st?.flightState||null;
 const ignition=Number.isFinite(st.launchEpoch)?st.launchEpoch:S.clock.simMs-Math.max(0,snap.t)*1000;
 if(!Number.isFinite(st.launchEpoch))st.launchEpoch=ignition;
 let fs=st.flightState;
 if(!fs||fs.epochMs!==ignition){
  const id=st.identity||st,plan=lcFuelPlan(id.declaredDragonFuel||0,id.payloadKg||12519,id.missionDestination||'earth',id.heatShield||'leo',id.spacecraftId);
  const craft=window.UniverseVehicles?UniverseVehicles.get(id.spacecraftId||'crew-dragon'):lcSpacecraft();
  fs=st.flightState={p:[0,0,0],v:[0,0,0],elapsed:0,proper:0,load:0,distance:0,arrived:false,epochMs:ignition,
   propulsion:{dryKg:plan.dryKg,fuelKg:plan.fuelKg,massKg:plan.dryKg+plan.fuelKg,onboardKg:Math.min(plan.fuelKg,plan.onboardKg),kitKg:Math.max(0,plan.fuelKg-plan.onboardKg),ispS:plan.ispS,thrustN:plan.thrustN,thrusterCount:craft.thrusterCount,thrustPerThrusterN:craft.thrustPerThrusterN,spacecraft:plan.spacecraft,usedDeltaVMps:0,heatShield:plan.shield,lunarOrbitAltKm:id.lunarOrbitAltKm||undefined,componentSummaries:null},
   componentSummaries:null,_planFuelKg:plan.fuelKg,_syncT:null};
 }
 if(!st._flightBasis||st._flightBasisEpoch!==ignition){
  const q=canonicalBodyOrientation('earth',ignition);if(!q)return null;
  const lat=28.6084*D2R,lon=-80.6043*D2R;
  const up=new THREE.Vector3(Math.cos(lat)*Math.cos(lon),Math.sin(lat),-Math.cos(lat)*Math.sin(lon)).applyQuaternion(q);
  const east=new THREE.Vector3(-Math.sin(lon),0,-Math.cos(lon)).applyQuaternion(q);
  const north=up.clone().cross(east).normalize();
  st._flightBasis={up:up.toArray(),east:east.toArray(),north:north.toArray(),cosLat:Math.cos(lat),sinLat:Math.sin(lat)};
  st._flightBasisEpoch=ignition;
 }
 const epoch=ignition+snap.t*1000,center=physicalBody('earth',epoch);
 if(!center)return null;
 const ahead=physicalBody('earth',epoch+500),behind=physicalBody('earth',epoch-500);
 if(!ahead||!behind)return null;
 const b=st._flightBasis,mapInto=(out,v,base)=>{
  const a=b.cosLat*v[0]+b.sinLat*v[2],c=-b.sinLat*v[0]+b.cosLat*v[2];
  out[0]=base[0]+b.up[0]*a+b.east[0]*v[1]+b.north[0]*c;
  out[1]=base[1]+b.up[1]*a+b.east[1]*v[1]+b.north[1]*c;
  out[2]=base[2]+b.up[2]*a+b.east[2]*v[1]+b.north[2]*c;};
 mapInto(fs.p,snap.position,center);
 mapInto(fs.v,snap.velocity,[ahead[0]-behind[0],ahead[1]-behind[1],ahead[2]-behind[2]]);
 const dt=fs._syncT==null?0:Math.max(0,snap.t-fs._syncT);
 if(dt>0){fs.distance+=Math.hypot(snap.velocity[0],snap.velocity[1],snap.velocity[2])*dt;fs.proper+=dt;}
 fs.elapsed=snap.t;fs._syncT=snap.t;fs.load=Number.isFinite(snap.feltG)?snap.feltG:0;fs.arrived=false;
 const prop=fs.propulsion;
 prop.fuelKg=snap.escape?Math.max(0,snap.escape.fuelRemainingKg??snap.escape.fuelKg??0):Math.max(0,fs._planFuelKg||0);
 prop.massKg=prop.dryKg+prop.fuelKg;
 prop.onboardKg=Math.min(prop.fuelKg,prop.onboardKg||0);
 prop.kitKg=snap.escape?0:Math.max(0,prop.fuelKg-prop.onboardKg);
 if(snap.components){fs.componentSummaries=snap.components;prop.componentSummaries=snap.components;}
 return fs;
}
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseMarsHandoffQA=async function(snap,epoch){
 const st={launchEpoch:epoch,missionDestination:'mars',declaredDragonFuel:1683,payloadKg:12519,heatShield:'lunar',spacecraftId:'crew-dragon'};
 const s=lcSyncFlightState(st,snap);
 const ids=physicalGravityPoints(epoch+snap.t*1000,s.p,2).map(pt=>pt.id);
 const ok=startPhysicalTransfer('mars',{flightState:s,fromLaunch:true,marsStage:true,requestedDestination:'mars'});
 const f=S.flight.physicalTransfer;
 await f?.marsPlanPromise;
 return {ok,target:f?.to,warning:f?.departureWarning,dv:f?.marsStage?.total,ids,fuel:s.propulsion.fuelKg};
};
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseMarsStageCaptureQA=async function(){
 const f=S.flight.physicalTransfer;
 if(!f?.marsStage?.stage.burning)throw Error('No live Mars burn');
 await prepareCleanDragon();
 f._dragonSepElapsed=f._dragonSepElapsed??f.marsStage.legs[0].t;
 f.chase=true;f.capsuleChaseWanted=true;f.cabinView=false;
 f.cameraOrbit={yaw:0,pitch:0,zoom:1,fov:60};
 renderDestinationFrame();
 if(!marsStageVisual?.visible)throw Error('Stage missing from live destination scene');
 const ud=marsStageVisual.userData;
 ud.qaDraws=0;ud.qaPlumeDraws=0;
 marsStageVisual.onBeforeRender=()=>{ud.qaDraws++;};
 marsStageVisual.children[0].onBeforeRender=()=>{ud.qaPlumeDraws++;};
};
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseMarsVisualAuditQA=function(){
 const m=marsStageVisual,f=S.flight.physicalTransfer;
 return {visible:!!m?.visible,nearPass:_destForeground.has(m),stageDraws:m?.userData.qaDraws||0,
  plumeDraws:m?.userData.qaPlumeDraws||0,plumeVisible:!!m?.children[0]?.visible,
  thrustN:f?.marsStage?.stage.actualThrustN??0,passes:S.view.destinationView?.renderPasses?.slice()||[],
  cameraDistanceM:m?worldCamera.position.distanceTo(m.position):null};
};
function lcContinueDragon(st){
 let snap=st?.snap;const P=window.UniversePhysics;
 if(st?.handedOff||st?.handoffStaging)return true;
 const _tliHandoff=snap?.phase==='orbit'&&snap.upperStageRetained&&snap.seco?.success&&(st.missionDestination||'earth')==='moon';
 if((snap?.phase!=='dragon-coast'&&!_tliHandoff)||!P)  {lcSetMsg('Dragon separation is required before handoff.');return false;}

 const _sepEv=((st.mission&&st.mission.events)||snap.events||[]).find(e=>e&&e.type==='dragonsep');






   if(false){return false;}
 const flightState=lcSyncFlightState(st,snap);if(!flightState)return false;
 const fuel=Math.max(0,flightState.propulsion.fuelKg||0);
 const requested=snap.aborted?'earth':(st.missionDestination||'earth');







 let availableDv=flightState.propulsion.ispS*P.G0*Math.log((flightState.propulsion.dryKg+fuel)/flightState.propulsion.dryKg);
 let minimumDv=lcMinimumDepartureDv(flightState.p,flightState.v,requested,flightState.epochMs+flightState.elapsed*1000);
 const target=requested==='manual'||fuel<=0?'earth':requested;
 if(st.handoffStaging)return true;
 st.handoffStaging=true;












 const _stage=(steps)=>{const abort=()=>{st.handoffStaging=false;st._handoffRetries=(st._handoffRetries||0)+1;if(typeof launchState!=='undefined'&&launchState===st){lcSetMsg('Handoff interrupted; launch state retained — retrying ('+st._handoffRetries+').');setTimeout(()=>{if(typeof launchState!=='undefined'&&launchState===st&&S.flight.launchActive&&!st.handedOff)lcContinueDragon(st);},Math.min(30000,2000*st._handoffRetries));  }else lcSetMsg('Handoff interrupted; launch state retained.');};if(typeof anticipateStageHandoff==='function')return anticipateStageHandoff(steps,abort,()=>typeof launchState==='undefined'||(launchState===st&&S.flight.launchActive),()=>{st.handoffStaging=false;});try{for(const stp of steps){if(typeof launchState!=='undefined'&&(launchState!==st||!S.flight.launchActive)){st.handoffStaging=false;break;}if(stp.run()===false)break;}}catch(e){abort();}};
 _stage([
  {name:'activate-transfer',run(){
   if(typeof destinationReturnModel!=='undefined'&&!destinationReturnModel&&typeof prepareCleanDragon==='function')prepareCleanDragon().catch(()=>{});
   snap=st.snap||snap;const liveState=lcSyncFlightState(st,snap);if(!liveState||liveState!==flightState){st.handoffStaging=false;lcSetMsg('Orbital navigation unavailable; launch state retained.');return false;}availableDv=liveState.propulsion.ispS*P.G0*Math.log((liveState.propulsion.dryKg+liveState.propulsion.fuelKg)/liveState.propulsion.dryKg);minimumDv=lcMinimumDepartureDv(liveState.p,liveState.v,requested,liveState.epochMs+liveState.elapsed*1000);
   if(!startPhysicalTransfer(target,{flightState:liveState,marsStage:target==='mars'&&st.marsStage===true,fromLaunch:true,requestedDestination:requested,parking:target==='earth',orbitKm:target==='earth'?UniverseRealism.BODIES.earth.radiusKm+snap.altitude/1000:undefined})){st.handoffStaging=false;lcSetMsg('Orbital navigation unavailable; launch state retained.');return false;}


   if(_tliHandoff&&S.flight.physicalTransfer?.state?.propulsion){const _p=S.flight.physicalTransfer.state.propulsion;_p.upperStage={attached:true,dryKg:3900,fuelKg:Math.max(0,snap.propellant?.stage2Kg||0),thrustN:981000,ispS:348,usedDvMps:0,burnedKg:0};_p.guidancePhase='upper-stage-tli-wait';_p.destinationId='moon';_p.massKg=_p.dryKg+_p.fuelKg+3900+_p.upperStage.fuelKg;lcSetMsg('Parking orbit · stage 2 retained with '+Math.round(_p.upperStage.fuelKg).toLocaleString()+' kg — waiting for Moon plane/node window, then MVac TLI burn. Dragon separates after cutoff.');}
   st.handedOff=true;st.orbitTarget=target; try{const _g=document.getElementById('launchAssetGate');if(_g&&_g.dataset.state==='streaming'){_g.dataset.state='ready';_g.style.display='none';}}catch(e){}







   if(S.flight.physicalTransfer){
    if(snap.aborted&&S.flight.physicalTransfer.state?.propulsion){
     const f=S.flight.physicalTransfer,p=f.state.propulsion;
     f.parking=false;f.coasting=false;p.returnToEarth=true;
     p.guidancePhase=snap.escape?'earth-entry':'return-deorbit';
     P.beginEarthReturn(f.state,1,p.heatShield);f.state.returnVehicle.massKg=p.dryKg+p.fuelKg;
     f.state.returnVehicle.autoArmedEntry=!!snap.escape;
    }
    const _lc=window.UniverseLaunchCam;






    const _hv=_lc?.handoffStops?_lc.handoffStops(_lc.mode(),_lc.viewsSnapshot(),{yaw:(typeof surfYaw!=='undefined'?surfYaw:0),pitch:(typeof surfPitch!=='undefined'?surfPitch:0),fov:(typeof surfFov!=='undefined'?surfFov:74)}):{kind:'dragon',eyeStop:'dragon',chase:true,cabinView:false,cabinMode:null};
    const _tf=S.flight.physicalTransfer;
    _tf.chase=_hv.chase;_tf.cabinView=_hv.cabinView;
    _tf.cabinMode=_hv.cabinMode;_tf.capsuleChaseWanted=_hv.chase;
    _tf.eyeStop=_hv.eyeStop;window.__destinationEyeStop=_hv.eyeStop;
    _tf.eyeOrbits=_hv.eyeOrbits||null;_tf.cabinOrbits=_hv.cabinOrbits||null;
    _tf.cameraOrbit=_hv.cameraOrbit||null;_tf.cabinOrbit=_hv.cabinOrbit||null;_tf.lookOrbit=_hv.lookOrbit||null;
    _tf._camFrameKey=_hv.eyeOrbits||_tf;
    if(_lc?.isDestinationExternal(_hv.eyeStop)&&_hv.cameraOrbit&&typeof worldCamera!=='undefined'&&_tf.state){try{






     const _L=lcSurf(),_ship=_L?.s2;
     if(_ship){
      const _upL=_L.continuous?.origin?_ship.position.clone().sub(new THREE.Vector3(_L.continuous.origin.x,_L.continuous.origin.y-UniverseContinuousEarth.R,_L.continuous.origin.z)).normalize():new THREE.Vector3(0,1,0);
      const _noseL=new THREE.Vector3(0,1,0).applyQuaternion(_ship.quaternion).normalize();
      const _d=worldCamera.position.clone().sub(st.trackPos||_ship.position);
      let _sideL=new THREE.Vector3().crossVectors(_noseL,_upL);
      if(_sideL.lengthSq()<1e-8){_sideL.copy(_d).addScaledVector(_noseL,-_d.dot(_noseL));}
      if(_sideL.lengthSq()<1e-8)_sideL.set(1,0,0).addScaledVector(_noseL,-_noseL.x);
      _sideL.normalize();
      const _st=_tf.state,_ec=physicalBody('earth',S.clock.simMs);
      const _upR=new THREE.Vector3(_st.p[0]-_ec[0],_st.p[1]-_ec[1],_st.p[2]-_ec[2]).normalize();
      const _ev=physicalBody('earth',S.clock.simMs+500),_ev0=physicalBody('earth',S.clock.simMs-500);
      const _axis=new THREE.Vector3(_st.v[0]-(_ev[0]-_ev0[0]),_st.v[1]-(_ev[1]-_ev0[1]),_st.v[2]-(_ev[2]-_ev0[2]));
      if(_axis.lengthSq()<1e-8)_axis.copy(_noseL);_axis.normalize();
      const _fr={side:[0,0,0],up:[0,1,0],nose:[0,1,0]};
      _lc.chaseFrameInto(_tf._camFrameKey,_axis.toArray(),_upR.toArray(),_fr,'vehicle');
      const _sideD=new THREE.Vector3(_fr.side[0],_fr.side[1],_fr.side[2]);
      const _base=new THREE.Vector3(_fr.side[0],_fr.side[1],_fr.side[2]).multiplyScalar(9).addScaledVector(_upR,7).addScaledVector(_axis,19);








      const _untouchedDragon=_hv.eyeStop==='dragon'&&_hv.cameraOrbit.yaw===0.7&&_hv.cameraOrbit.pitch===0.18;
      const _desired=_untouchedDragon?_base.clone().normalize():_sideD.multiplyScalar(_d.dot(_sideL)).addScaledVector(_upR,_d.dot(_upL)).addScaledVector(_axis,_d.dot(_noseL)).normalize();
      const _sol={yaw:_hv.cameraOrbit.yaw,pitch:_hv.cameraOrbit.pitch};
      _lc.orbitSolveInto(_hv.cameraOrbit,_desired.toArray(),_base.toArray(),_upR.toArray(),_hv.cameraOrbit.yaw,_sol);
      _hv.cameraOrbit.yaw=_sol.yaw;_hv.cameraOrbit.pitch=_sol.pitch;
      for(const _m in _hv.eyeOrbits){if(_hv.eyeOrbits[_m]===_hv.cameraOrbit)continue;const _o=_hv.eyeOrbits[_m],_cp=Math.cos(_o.pitch),_des=new THREE.Vector3(_fr.side[0],_fr.side[1],_fr.side[2]).multiplyScalar(Math.sin(_o.yaw)*_cp).addScaledVector(_upR,Math.sin(_o.pitch)).addScaledVector(_axis,Math.cos(_o.yaw)*_cp).normalize();const _s2={yaw:_o.yaw,pitch:_o.pitch};_lc.orbitSolveInto(_o,_des.toArray(),_base.toArray(),_upR.toArray(),_o.yaw,_s2);_o.yaw=_s2.yaw;_o.pitch=_s2.pitch;}
     }
    }catch(e){try{window.UniverseFlightRecorder?.event('camera',{mode:_hv.eyeStop,handoffSightlineFallback:String(e.message||e)},true);}catch(_){}}}
    if(_hv.kind==='observer'&&_lc?.lookFromDirection&&_tf.state){try{
     const _st=_tf.state,_ec=physicalBody('earth',S.clock.simMs);
     const _upR=new THREE.Vector3(_st.p[0]-_ec[0],_st.p[1]-_ec[1],_st.p[2]-_ec[2]).normalize();
     const _ev=physicalBody('earth',S.clock.simMs+500),_ev0=physicalBody('earth',S.clock.simMs-500);
     const _nose=new THREE.Vector3(_st.v[0]-(_ev[0]-_ev0[0]),_st.v[1]-(_ev[1]-_ev0[1]),_st.v[2]-(_ev[2]-_ev0[2])).normalize();
     const _fr={side:[0,0,0],up:[0,1,0],nose:[0,1,0]};
     if(_lc.chaseFrameInto)_lc.chaseFrameInto(_tf._camFrameKey,_nose.toArray(),_upR.toArray(),_fr,'vehicle');
     const _side=new THREE.Vector3(_fr.side[0],_fr.side[1],_fr.side[2]);
     if(_side.lengthSq()<1e-8)_side.crossVectors(_nose,_upR).normalize();
     const _d=dirYP(typeof surfYaw!=='undefined'?surfYaw:0,typeof surfPitch!=='undefined'?surfPitch:0);
     const _desired=_nose.multiplyScalar(_d.x).addScaledVector(_upR,_d.y).addScaledVector(_side,_d.z).normalize();
     const _base=_upR.clone().negate(),_up0=Math.abs(_base.y)>.98?[0,0,1]:[0,1,0];



     const _sol=_lc.transportLookFromDirection?_lc.transportLookFromDirection(_hv.lookOrbit,_desired.toArray(),_base.toArray(),_up0,'earth:c'):_lc.lookFromDirection(_desired.toArray(),_base.toArray(),_up0);
     _hv.lookOrbit.yaw=_sol.yaw;_hv.lookOrbit.pitch=_sol.pitch;
    }catch(e){try{window.UniverseFlightRecorder?.event('camera',{mode:'observer',handoffSightlineFallback:String(e.message||e)},true);}catch(_){}}}
    const _chaseBtn=document.getElementById('physicalChase');if(_chaseBtn)_chaseBtn.textContent=_hv.chase?'Return to observer':'Show original Dragon';
    const _cabinBtn=document.getElementById('physicalDragonCabin');if(_cabinBtn)_cabinBtn.textContent=_hv.cabinView?'Outside Crew Dragon':'Inside Crew Dragon';
    const _cabinSel=document.getElementById('physicalDragonCabinView');if(_cabinSel&&_hv.cabinMode)_cabinSel.value=_hv.cabinMode;
    if(_hv.chase&&typeof destinationReturnModel!=='undefined'&&destinationReturnModel){
     if(destinationReturnModel.group.parent!==worldRoot)worldAdd(destinationReturnModel.group,'destination');
     destinationReturnModel.group.visible=true;
    }
    try{window.UniverseFlightRecorder?.event('camera',{mode:_hv.eyeStop,cabinMode:_hv.cabinMode,handoff:true},true);}catch(e){}
   }
   try{if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer){var _epoch=lcDragonSepEpoch(st,snap);S.flight.physicalTransfer._dragonSepElapsed=_epoch;}  }catch(e){}  if(typeof lcHudBubbleSync==='function')lcHudBubbleSync();
   skyReturnAll();S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open','entering');document.body.classList.add?.('mission-orbit');simLocationId='earth';



   try{window.UniverseCinematic?.releaseLiveShadowMap?.(lcSurf());window.UniverseCinematic?.releaseFarEnv192?.(lcSurf(),worldScene);}catch(e){}
     if(typeof lcAudioStart==='function')lcAudioStart();
   if(typeof lcSetPhase==='function')lcSetPhase(snap.escape?'Dragon escape · recovery':snap.aborted?'Dragon return — deorbit burn':target==='earth'?'Earth parking orbit':'Departure — '+target);
   try{window.UniverseFlightRecorder?.event('mode',{orbitHandoff:true,target:target,requestedDestination:requested,parking:target==='earth',launchActive:true},true);}catch(e){}
  }},
  {name:'engage-chase',run(){


   const chase=document.getElementById('physicalChase');if(S.flight.physicalTransfer&&S.flight.physicalTransfer.capsuleChaseWanted&&!S.flight.physicalTransfer.chase){if(typeof ensureCapsuleChase==='function')ensureCapsuleChase(S.flight.physicalTransfer,chase);else if(chase)chase.click();}
   else if(S.flight.physicalTransfer&&S.flight.physicalTransfer.chase&&typeof destinationReturnModel!=='undefined'&&!destinationReturnModel&&typeof ensureCapsuleChase==='function')ensureCapsuleChase(S.flight.physicalTransfer,chase);
  }},







  {name:'departure-ui-hud',run(){
   document.getElementById('travelOv')&&(document.getElementById('travelOv').hidden=false);
  }},
  {name:'departure-ui-panel',run(){
   document.getElementById('physicalViewCtl')&&(document.getElementById('physicalViewCtl').hidden=true);
   if(!S.flight.physicalTransfer)return;
   if(target!==requested&&requested!=='manual')S.flight.physicalTransfer.departureWarning='Requested '+requested+'; no declared maneuver fuel — Earth parking orbit retained. Declare maneuver fuel to depart.';
   else if(!st.marsStage&&target===requested&&requested!=='earth'&&availableDv<minimumDv)S.flight.physicalTransfer.departureWarning='Requested '+requested+'; available Δv '+Math.round(availableDv)+' m/s is below the ideal departure lower bound '+Math.round(minimumDv)+' m/s — departure attempted with declared fuel; physics decides.';
  }},
  {name:'departure-ui-controls',run(){
   st.handoffStaging=false;
   if(typeof syncClockProfile==='function')syncClockProfile();
  }}
 ]);
 return true;
}




async function lcLoadWeatherPack(ms){
 if(!Number.isFinite(ms))return null;
 const day=new Date(ms).toISOString().slice(0,10),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1800);
 try{
  const r=await fetch('assets/data/weather/'+day+'.json',{signal:controller.signal});if(!r.ok)return null;
  if(Number(r.headers.get('content-length'))>131072)return null;
  const reader=r.body?.getReader();if(!reader)return null;
  let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>131072){await reader.cancel();return null;}parts.push(value);}
  const bytes=new Uint8Array(size);let off=0;for(const a of parts){bytes.set(a,off);off+=a.byteLength;}
  const p=JSON.parse(new TextDecoder().decode(bytes));return p?.version===1&&Array.isArray(p.profiles)&&p.profiles.length<=32?p:null;
 }catch{return null;}finally{clearTimeout(timer);}
}






























const _mapEp=[0,0,0],_mapMp=[0,0,0],_mapEv=[0,0,0],_mapMv=[0,0,0];
const _mapMoonNow=[0,0,0],_mapMoonArrival=[0,0,0],_mapShipRel=[0,0,0];














const _mapLiveInput={planeDeg:0,moonNowRel:null,moonArrivalRel:null,shipRel:null,phase:'pad',dvAvailableMps:null,parkingAltKm:200,targetLunarOrbitKm:0,orbitSpeedMps:0,upperStageTli:false};





function lcUpperStageTli(){
 try{
  const f=(typeof S.flight.physicalTransfer!=='undefined')?S.flight.physicalTransfer:null;
  if(f&&f.state&&f.state.propulsion&&f.state.propulsion.upperStage)
   return !!f.state.propulsion.upperStage.attached;
  const arch=window.UniverseVehicles&&window.UniverseVehicles.moonFlightArchitecture&&
   window.UniverseVehicles.moonFlightArchitecture({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',
    destination:lcVal('lcMissionDestination')||'earth',
    spacecraft:lcVal('lcSpacecraft')||'crew-dragon',
    kitKg:lcNumInput('lcDragonFuel',0)});
  return !!(arch&&arch.id==='upper-stage-tli');
 }catch(e){return false;}
}
const _mapLiveGeom={};
const _mapWindowInput={planeDeg:0,moonNowRel:null,moonArrivalRel:null,shipRel:null,phase:'pad',dvAvailableMps:null,parkingAltKm:200,targetLunarOrbitKm:0,orbitSpeedMps:0,upperStageTli:false};
const _mapWindowGeom={};
let _mapUp=null,_mapEast=null,_mapNorth=null,_mapVdir=null,_mapShipN=null,
 _mapR=null,_mapV=null,_mapMr=null,_mapMv2=null;
function _mapVecs(){if(!_mapUp){_mapUp=new THREE.Vector3();_mapEast=new THREE.Vector3();
 _mapNorth=new THREE.Vector3();_mapVdir=new THREE.Vector3();_mapShipN=new THREE.Vector3();
 _mapR=new THREE.Vector3();_mapV=new THREE.Vector3();_mapMr=new THREE.Vector3();_mapMv2=new THREE.Vector3();}}
function lcMoonPlaneDegAt(ms,incDeg){
 try{
  const q=canonicalBodyOrientation('earth',ms,_qScratch());if(!q)return null;
  _mapVecs();
  const lat=28.6084*D2R,lon=-80.6043*D2R;
  const up=_mapUp.set(Math.cos(lat)*Math.cos(lon),Math.sin(lat),-Math.cos(lat)*Math.sin(lon)).applyQuaternion(q);
  const east=_mapEast.set(-Math.sin(lon),0,-Math.cos(lon)).applyQuaternion(q);
  const north=_mapNorth.copy(up).cross(east).normalize();
  const sinAz=Math.max(-1,Math.min(1,Math.cos(incDeg*D2R)/Math.cos(lat)));
  const az=Math.asin(sinAz);
  const vdir=_mapVdir.copy(north).multiplyScalar(Math.cos(az)).addScaledVector(east,Math.sin(az)).normalize();
  const shipNormal=_mapShipN.copy(up).cross(vdir).normalize();
  const mp=physicalBodyInto('moon',ms,_mapMp),ep=physicalBodyInto('earth',ms,_mapEp);
  if(!mp||!ep)return null;
  const mv=bodyVelocityMpsInto('moon',ms,_mapMv),ev=bodyVelocityMpsInto('earth',ms,_mapEv);
  const r=_mapR.set(mp[0]-ep[0],mp[1]-ep[1],mp[2]-ep[2]);
  const v=_mapV.set(mv[0]-ev[0],mv[1]-ev[1],mv[2]-ev[2]);
  const moonNormal=r.cross(v).normalize();
  const d=Math.max(-1,Math.min(1,shipNormal.dot(moonNormal)));
  return Math.acos(d)/D2R;
 }catch(e){return null;}
}




























const LC_CAPE={latDeg:28.6084,lonDeg:-80.6043};
const LC_WINDOW={thresholdDeg:5,horizonH:72,stepMin:5,lunarOrbitDays:2,muEarthKm3S2:398600.4418,earthRadiusKm:6371,moonRadiusKm:1737.4};
function _lwNorm(v){const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];}
function _lwDot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function _lwCross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function _lwRot(q,v){
 const x=q.x,y=q.y,z=q.z,w=q.w;
 const ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];
 return[ix*w+iw*-x+iy*-z-iz*-y,iy*w+iw*-y+iz*-x-ix*-z,iz*w+iw*-z+ix*-y-iy*-x];
}
function _lwClamp(v,a,b){return Math.max(a,Math.min(b,v));}
function _lwDeps(deps){
 return deps||{
  bodyInto:(id,ms,out)=>physicalBodyInto(id,ms,out),
  bodyVelInto:(id,ms,out)=>bodyVelocityMpsInto(id,ms,out),
  orientation:(id,ms)=>canonicalBodyOrientation(id,ms,_qScratch())
 };
}
function _lwSiteFrame(ms,latDeg,lonDeg,deps){
 const q=deps.orientation('earth',ms);if(!q)return null;
 const lat=latDeg*D2R,lon=lonDeg*D2R;
 const up=_lwNorm(_lwRot(q,[Math.cos(lat)*Math.cos(lon),Math.sin(lat),-Math.cos(lat)*Math.sin(lon)]));
 const east=_lwNorm(_lwRot(q,[-Math.sin(lon),0,-Math.cos(lon)]));
 const north=_lwNorm(_lwCross(up,east));
 return{up,east,north,lat};
}
function _lwSunDir(ms,deps){
 const sp=deps.bodyInto('sun',ms,[0,0,0]),ep=deps.bodyInto('earth',ms,[0,0,0]);
 if(!sp||!ep)return null;
 return _lwNorm([sp[0]-ep[0],sp[1]-ep[1],sp[2]-ep[2]]);
}
function lcSunAtSite(ms,latDeg,lonDeg,deps){
 deps=_lwDeps(deps);
 const f=_lwSiteFrame(ms,latDeg,lonDeg,deps),sun=_lwSunDir(ms,deps);
 if(!f||!sun)return null;
 const elevDeg=Math.asin(_lwClamp(_lwDot(f.up,sun),-1,1))/D2R;



 const q=[0,1,2].map(i=>Math.cos(f.lat)*f.up[i]-Math.sin(f.lat)*f.north[i]);
 const hourAngleDeg=Math.atan2(-_lwDot(sun,f.east),_lwDot(sun,q))/D2R;
 const solarTimeH=((12+hourAngleDeg/15)%24+24)%24;
 const label=elevDeg>0?'daylight':elevDeg>-6?'twilight':elevDeg>-12?'nautical twilight':'NIGHT';
 return{elevDeg,solarTimeH,label,daylight:elevDeg>0};
}








let _lcMoonCache303=null;
function lcMoonLight303(ms,up,deps){
 try{
  const bucket=Math.floor(ms/30000);
  if(!_lcMoonCache303||_lcMoonCache303.bucket!==bucket||deps){
   deps=_lwDeps(deps);
   const moon=_lwMoonRel(ms,deps),sp=deps.bodyInto('sun',ms,[0,0,0]);
   const f=_lwSiteFrame(ms,LC_CAPE.latDeg,LC_CAPE.lonDeg,deps);
   if(!moon||!sp||!f)return null;
   const moonDir=_lwNorm(moon.r);
   const toSun=_lwNorm([sp[0]-moon.moonPos[0],sp[1]-moon.moonPos[1],sp[2]-moon.moonPos[2]]);
   const toEarth=_lwNorm([moon.earthPos[0]-moon.moonPos[0],moon.earthPos[1]-moon.moonPos[1],moon.earthPos[2]-moon.moonPos[2]]);
   _lcMoonCache303={bucket,moonDir,
    moonIllum:_lwClamp((1+_lwDot(toSun,toEarth))/2,0,1),
    sunDir:_lwSunDir(ms,deps),capeUp:f.up,
    moonAzDeg:Math.atan2(_lwDot(moonDir,f.east),_lwDot(moonDir,f.north))/D2R,
    moonAltCapeDeg:Math.asin(_lwClamp(_lwDot(f.up,moonDir),-1,1))/D2R};}
  const c=_lcMoonCache303,upv=up||c.capeUp;
  let moonDir=c.moonDir,illum=c.moonIllum,qa303=false;
  let moonDotUp=_lwDot(upv,moonDir);
  const qa=(typeof window!=='undefined')?window.__qa303Moon:null;
  if(qa){qa303=true;if(Number.isFinite(qa.illum))illum=_lwClamp(qa.illum,0,1);
   if(Number.isFinite(qa.sinAlt)){const sa=_lwClamp(qa.sinAlt,-1,1);
    const horiz=[moonDir[0]-moonDotUp*upv[0],moonDir[1]-moonDotUp*upv[1],moonDir[2]-moonDotUp*upv[2]];
    const hl=Math.hypot(horiz[0],horiz[1],horiz[2])||1,hs=Math.sqrt(Math.max(0,1-sa*sa))/hl;
    moonDir=[horiz[0]*hs+sa*upv[0],horiz[1]*hs+sa*upv[1],horiz[2]*hs+sa*upv[2]];
    moonDotUp=sa;}}
  const sunDotUp=c.sunDir?_lwDot(upv,c.sunDir):null;
  const daylight01=sunDotUp==null?null:_lwClamp((sunDotUp+.12)/.35,0,1);
  const moonlightLevel=(moonDotUp>0&&illum>0&&daylight01!=null)?
   illum*Math.min(1,moonDotUp)*(1-daylight01):0;
  return {moonDir,moonIllum:illum,moonDotUp,sunDotUp,daylight01,
   sunAltDeg:sunDotUp==null?null:Math.asin(_lwClamp(sunDotUp,-1,1))/D2R,
   moonAltDeg:Math.asin(_lwClamp(moonDotUp,-1,1))/D2R,
   moonAzDeg:c.moonAzDeg,moonAltCapeDeg:qa303?
    Math.asin(_lwClamp(moonDotUp,-1,1))/D2R:c.moonAltCapeDeg,
   moonlightLevel,qa303,simMs:ms};
 }catch(e){return null;}}
function _lwMoonRel(ms,deps){
 const mp=deps.bodyInto('moon',ms,[0,0,0]),ep=deps.bodyInto('earth',ms,[0,0,0]);
 if(!mp||!ep)return null;
 const mv=deps.bodyVelInto('moon',ms,[0,0,0]),ev=deps.bodyVelInto('earth',ms,[0,0,0]);
 const r=[mp[0]-ep[0],mp[1]-ep[1],mp[2]-ep[2]];
 const v=[mv[0]-ev[0],mv[1]-ev[1],mv[2]-ev[2]];
 return{r,v,normal:_lwNorm(_lwCross(r,v)),distKm:Math.hypot(r[0],r[1],r[2])/1000,moonPos:mp,earthPos:ep};
}
function lcParkingPlaneDeg(ms,incDeg,deps){



 deps=_lwDeps(deps);
 const f=_lwSiteFrame(ms,LC_CAPE.latDeg,LC_CAPE.lonDeg,deps),moon=_lwMoonRel(ms,deps);
 if(!f||!moon)return null;
 const sinAz=_lwClamp(Math.cos(incDeg*D2R)/Math.cos(f.lat),-1,1),az=Math.asin(sinAz);
 const vdir=_lwNorm([0,1,2].map(i=>f.north[i]*Math.cos(az)+f.east[i]*Math.sin(az)));
 const shipNormal=_lwNorm(_lwCross(f.up,vdir));
 return Math.acos(_lwClamp(_lwDot(shipNormal,moon.normal),-1,1))/D2R;
}
function _lwHohmannDays(r1Km,r2Km){
 const a=(r1Km+r2Km)/2;
 return Math.PI*Math.sqrt(a*a*a/LC_WINDOW.muEarthKm3S2)/86400;
}
function lcMoonLighting(ms,lunarOrbitAltKm,deps){
 deps=_lwDeps(deps);
 const moon=_lwMoonRel(ms,deps),sp=deps.bodyInto('sun',ms,[0,0,0]);
 if(!moon||!sp)return null;
 const toSun=_lwNorm([sp[0]-moon.moonPos[0],sp[1]-moon.moonPos[1],sp[2]-moon.moonPos[2]]);
 const toEarth=_lwNorm([moon.earthPos[0]-moon.moonPos[0],moon.earthPos[1]-moon.moonPos[1],moon.earthPos[2]-moon.moonPos[2]]);
 const cosPhase=_lwClamp(_lwDot(toSun,toEarth),-1,1);
 const illum=(1+cosPhase)/2,phaseDeg=Math.acos(cosPhase)/D2R;
 const betaDeg=Math.asin(_lwClamp(_lwDot(toSun,moon.normal),-1,1))/D2R;
 const altKm=lunarOrbitAltKm>0?lunarOrbitAltKm:100;
 const rOrb=LC_WINDOW.moonRadiusKm+altKm,R=LC_WINDOW.moonRadiusKm;
 let eclipseFraction=0;
 if(Math.abs(betaDeg)*D2R<Math.asin(R/rOrb)){
  const arg=_lwClamp(Math.sqrt(rOrb*rOrb-R*R)/(rOrb*Math.cos(betaDeg*D2R)),-1,1);
  eclipseFraction=Math.acos(arg)/Math.PI;
 }
 return{illum,phaseDeg,betaDeg,eclipseFraction,lightingAltKm:altKm,moonDistKm:moon.distKm};
}
function _lwAssess(ms,ctx,deps){
 const planeDeg=lcParkingPlaneDeg(ms,ctx.incDeg,deps);
 const sun=lcSunAtSite(ms,LC_CAPE.latDeg,LC_CAPE.lonDeg,deps);
 const moon=_lwMoonRel(ms,deps);
 if(planeDeg==null||!sun||!moon)return null;
 const parkingSpeedMps=Math.sqrt(LC_WINDOW.muEarthKm3S2*1e9/((LC_WINDOW.earthRadiusKm+ctx.parkingAltKm)*1000));
 const planeDvMps=2*parkingSpeedMps*Math.sin(planeDeg*D2R/2);
 const outboundDays=_lwHohmannDays(LC_WINDOW.earthRadiusKm+ctx.parkingAltKm,moon.distKm);
 const arrivalMs=ms+outboundDays*86400000;
 const lighting=lcMoonLighting(arrivalMs,ctx.lunarOrbitAltKm,deps);
 const returnDays=_lwHohmannDays(LC_WINDOW.earthRadiusKm+ctx.parkingAltKm,lighting?lighting.moonDistKm:moon.distKm);
 const splashMs=arrivalMs+(LC_WINDOW.lunarOrbitDays+returnDays)*86400000;










 const flownSplashDays238=planeDeg<=LC_WINDOW.thresholdDeg?52.8:55.5;
 const flownSplashMs=ms+flownSplashDays238*86400000;
 const recovery=lcSunAtSite(flownSplashMs,LC_CAPE.latDeg,LC_CAPE.lonDeg,deps);





 const recoverySamples240=[-12,-6,0,6,12].map(h=>
  lcSunAtSite(flownSplashMs+h*3600000,LC_CAPE.latDeg,
   LC_CAPE.lonDeg,deps)).filter(Boolean);
 const recoveryDaylightFrac240=recoverySamples240.length?
  recoverySamples240.filter(s=>s.elevDeg>0).length/
  recoverySamples240.length:null;
 const recoveryElevRange240=recoverySamples240.length?
  [Math.min(...recoverySamples240.map(s=>s.elevDeg)),
   Math.max(...recoverySamples240.map(s=>s.elevDeg))]:null;
 const waitH=Math.max(0,(ms-ctx.nowMs)/3600000);
 const feasible=planeDeg<=LC_WINDOW.thresholdDeg;
 const planeExcessDeg=Math.max(0,planeDeg-LC_WINDOW.thresholdDeg);



 const phasingAlignDvMps=feasible?0:2*530*Math.sin(Math.min(planeDeg,35)*D2R/2);
 const tliWaitDaysEst=planeDeg>35?(planeDeg-35)/1.8:0;
 const daylight01=_lwClamp((sun.elevDeg+2)/17,0,1);
 const recovery01=recoveryDaylightFrac240??(recovery?_lwClamp((recovery.elevDeg+2)/17,0,1):0);
























 const parts={
  plane:35*Math.exp(-Math.pow(planeDeg/4,2)),
  daylight:40*daylight01,
  moonIllum:10*(lighting?lighting.illum:0),
  lunarOrbit:5*(1-_lwClamp((lighting?lighting.eclipseFraction:0)/0.45,0,1)),
  recovery:3*recovery01,
  waitPenalty:-Math.min(20,waitH*0.5),
  phasingPenalty:feasible?0:-(30+1.5*planeExcessDeg+2*tliWaitDaysEst)
 };
 const rawScore=parts.plane+parts.daylight+parts.moonIllum+parts.lunarOrbit+parts.recovery+parts.waitPenalty+parts.phasingPenalty;
 const score=_lwClamp(rawScore,0,100);
 const reasons=[],warnings=[];
 if(planeDeg<=LC_WINDOW.thresholdDeg)reasons.push('plane '+planeDeg.toFixed(1)+'° (Δv '+Math.round(planeDvMps)+' m/s)');
 if(sun.daylight)reasons.push('daylight pad, Sun +'+sun.elevDeg.toFixed(0)+'°');
 else warnings.push((sun.label==='NIGHT'?'NIGHT launch':'twilight launch')+', Sun '+sun.elevDeg.toFixed(0)+'°');
 if(lighting)reasons.push('Moon '+Math.round(lighting.illum*100)+'% lit at arrival');
 if(lighting&&lighting.eclipseFraction>0.02)warnings.push('lunar-orbit eclipse '+Math.round(lighting.eclipseFraction*100)+'% of each orbit');
 if(recovery&&recoveryDaylightFrac240>0.5)reasons.push('splashdown daylight likely, Sun '+recovery.elevDeg.toFixed(0)+'° (flown-duration est ±12 h range '+(recoveryElevRange240?recoveryElevRange240[0].toFixed(0)+'..'+recoveryElevRange240[1].toFixed(0)+'°':'?')+', not promised)');
 else if(recovery)warnings.push('splashdown '+recovery.label+', Sun '+recovery.elevDeg.toFixed(0)+'° (flown-duration est ±12 h range '+(recoveryElevRange240?recoveryElevRange240[0].toFixed(0)+'..'+recoveryElevRange240[1].toFixed(0)+'°':'?')+'; duration varies by epoch, daylight not promised)');
 if(!feasible)warnings.push('plane '+planeDeg.toFixed(1)+'° > '+LC_WINDOW.thresholdDeg+'° feasible threshold — NO proven capture: TLI/departure waits for plane ≤35°'+(tliWaitDaysEst>0?' (~'+tliWaitDaysEst.toFixed(0)+' d parking, est)':'')+', phasing apoapsis alignment (~'+Math.round(phasingAlignDvMps)+' m/s) stalls at the apoapsis off-plane floor and the 2.9° final gate never opens (moon220: 53.5° daylight launch, phasing stuck 9.8–10.3° T+21–53 d, no burns, Moon min 278,358 km). Daylight does not make this feasible; direct plane-change Δv '+Math.round(planeDvMps)+' m/s priced above');
 return{ms,waitH,planeDeg,planeDvMps,parkingSpeedMps,sun,solarTimeH:sun.solarTimeH,
  moonDistKm:moon.distKm,outboundDays,arrivalMs,returnDays,splashMs,
  missionDays:outboundDays+LC_WINDOW.lunarOrbitDays+returnDays,




  hohmannMissionDays:outboundDays+LC_WINDOW.lunarOrbitDays+returnDays,
  flownCaptureDaysRange:(globalThis.UniverseTrajectoryMap&&globalThis.UniverseTrajectoryMap.GUIDANCE_ESTIMATE_RANGE_DAYS)||[18,67],
  flownSplashDaysRange:(globalThis.UniverseTrajectoryMap&&globalThis.UniverseTrajectoryMap.MISSION_ESTIMATE_RANGE_DAYS)||[29,82],
  flownSplashDays:flownSplashDays238,flownSplashMs,
  recoveryDaylightFrac:recoveryDaylightFrac240,recoveryElevRangeDeg:recoveryElevRange240,
  recoverySite:'Cape reference; ballistic splash site varies',
  lighting,recovery,score,rawScore,scoreParts:parts,reasons,warnings,
  feasible,captureFeasible:feasible,planeExcessDeg,
  phasingAlignDvMps,tliWaitDaysEst};
}
function lcMoonWindowSolve(opts){
 opts=opts||{};
 const deps=_lwDeps(opts.deps);
 const ctx={
  nowMs:Number.isFinite(opts.nowMs)?opts.nowMs:S.clock.simMs,
  incDeg:Number.isFinite(opts.incDeg)?opts.incDeg:lcNumInput('lcTargetInc',28.6084),
  parkingAltKm:Number.isFinite(opts.parkingAltKm)?opts.parkingAltKm:lcNumInput('lcTargetAlt',200),
  lunarOrbitAltKm:Number.isFinite(opts.lunarOrbitAltKm)?opts.lunarOrbitAltKm:(parseFloat(lcVal('lcLunarOrbit'))||0)
 };
 const horizonH=Number.isFinite(opts.horizonH)?opts.horizonH:LC_WINDOW.horizonH;
 const stepMs=(Number.isFinite(opts.stepMin)?opts.stepMin:LC_WINDOW.stepMin)*60000;
 const now=_lwAssess(ctx.nowMs,ctx,deps);
 if(!now)return null;
 const samples=[];
 for(let t=0;t<=horizonH*3600000;t+=stepMs){
  const ms=ctx.nowMs+t,deg=lcParkingPlaneDeg(ms,ctx.incDeg,deps);
  const sun=lcSunAtSite(ms,LC_CAPE.latDeg,LC_CAPE.lonDeg,deps);
  if(deg!=null)samples.push({ms,deg,sunElev:sun?sun.elevDeg:null});
 }
 if(!samples.length)return null;
 const refineEdge=(a,b)=>{
  let lo=a,hi=b;
  for(let i=0;i<24;i++){const mid=(lo+hi)/2,d=lcParkingPlaneDeg(mid,ctx.incDeg,deps);
   if(d==null)break;
   const loIn=lcParkingPlaneDeg(lo,ctx.incDeg,deps)<=LC_WINDOW.thresholdDeg;
   if((d<=LC_WINDOW.thresholdDeg)===loIn)lo=mid;else hi=mid;}
  return Math.round((lo+hi)/2);
 };
 const candidates=[];
 let i=0;
 while(i<samples.length){
  if(samples[i].deg>LC_WINDOW.thresholdDeg){i++;continue;}
  let j=i;while(j+1<samples.length&&samples[j+1].deg<=LC_WINDOW.thresholdDeg)j++;
  const openMs=i===0?ctx.nowMs:refineEdge(samples[i-1].ms,samples[i].ms);
  const closeMs=j===samples.length-1?samples[j].ms:refineEdge(samples[j].ms,samples[j+1].ms);
  let best=null;
  for(let k=i;k<=j;k++){const a=_lwAssess(samples[k].ms,ctx,deps);if(a&&(!best||a.rawScore>best.rawScore))best=a;}
  if(best)candidates.push(Object.assign(best,{kind:'plane',openMs,closeMs,durationMin:Math.max(0,(closeMs-openMs)/60000),
   alreadyOpen:i===0,truncated:closeMs>=ctx.nowMs+horizonH*3600000-stepMs}));
  i=j+1;
 }
 {
  let a=0;
  while(a<samples.length){
   if(!(samples[a].sunElev>0)){a++;continue;}
   let b=a;while(b+1<samples.length&&samples[b+1].sunElev>0)b++;
   let best=null;
   for(let k=a;k<=b;k+=6){const x=_lwAssess(samples[k].ms,ctx,deps);if(x&&(!best||x.rawScore>best.rawScore))best=x;}
   const x=_lwAssess(samples[b].ms,ctx,deps);if(x&&(!best||x.rawScore>best.rawScore))best=x;
   if(best&&best.sun.daylight&&candidates.every(c=>Math.abs(c.ms-best.ms)>1800000))
    candidates.push(Object.assign(best,{kind:'daylight',openMs:samples[a].ms,closeMs:samples[b].ms,
     durationMin:Math.max(0,(samples[b].ms-samples[a].ms)/60000),alreadyOpen:a===0,
     truncated:b===samples.length-1}));
   a=b+1;
  }
 }
 if(!candidates.length){
  const minima=[];
  for(let k=1;k<samples.length-1;k++)
   if(samples[k].deg<=samples[k-1].deg&&samples[k].deg<=samples[k+1].deg)minima.push(samples[k]);
  minima.sort((a,b)=>a.deg-b.deg);
  const picked=[];
  for(const m of minima){if(picked.every(p=>Math.abs(p.ms-m.ms)>6*3600000))picked.push(m);if(picked.length>=4)break;}
  for(const m of picked){const a=_lwAssess(m.ms,ctx,deps);
   if(a)candidates.push(Object.assign(a,{openMs:m.ms,closeMs:m.ms,durationMin:0,alreadyOpen:false,truncated:false}));}
 }
 if(!candidates.length)candidates.push(Object.assign({},now,{openMs:ctx.nowMs,closeMs:ctx.nowMs,durationMin:0,alreadyOpen:false,truncated:false}));



 candidates.sort((a,b)=>((b.feasible?1:0)-(a.feasible?1:0))||(b.rawScore-a.rawScore));
 candidates.forEach((c,idx)=>{c.rank=idx+1;});
 const best=candidates[0]||now;
 const anyFeasible=candidates.some(c=>c.feasible);
 return{ms:Math.max(ctx.nowMs,best.ms),nowDeg:now.planeDeg,bestDeg:best.planeDeg,
  waitH:Math.max(0,(best.ms-ctx.nowMs)/3600000),inc:ctx.incDeg,
  feasible:best.feasible,anyFeasible,planeDvMps:best.planeDvMps,
  now,best,windows:candidates,thresholdDeg:LC_WINDOW.thresholdDeg,horizonH,
  estimate:{outboundDays:best.outboundDays,lunarOrbitDays:LC_WINDOW.lunarOrbitDays,
   returnDays:best.returnDays,missionDays:best.missionDays,
   hohmannMissionDays:best.hohmannMissionDays,
   flownCaptureDaysRange:best.flownCaptureDaysRange,
   flownSplashDaysRange:best.flownSplashDaysRange,
   model:'Hohmann half-ellipse out/back from actual Moon distance + 2 d lunar orbit is a lower bound only; flown phasing capture/splash ranges from moon210/217/222 logs; splashdown Sun is an estimate'}};
}
function lcMoonWindowData(opts){return lcMoonWindowSolve(opts);}
function lcMoonLaunchWindow(){
 const win=lcMoonWindowData();
 if(!win)return null;
 if(win.best.feasible&&!win.now.feasible)return win;
 if(win.best.score<win.now.score+8&&win.bestDeg>win.nowDeg-10)return null;
 return win;
}
function lcFmtCape(ms){
 return new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(ms);
}
function lcFmtUtc(ms){
 return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(ms)+' UTC';
}
function lcFmtSolar(h){
 const hh=Math.floor(h),mm=Math.floor((h-hh)*60);
 return String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
}
function lcWindowAssessLine(a){
 return lcFmtCape(a.ms)+' Cape · '+lcFmtUtc(a.ms)+' · Sun '+(a.sun.elevDeg>=0?'+':'')+a.sun.elevDeg.toFixed(0)+'° '+a.sun.label+
  ' (solar '+lcFmtSolar(a.solarTimeH)+') · plane '+a.planeDeg.toFixed(1)+'° Δv '+Math.round(a.planeDvMps)+' m/s'+
  (a.lighting?' · Moon '+Math.round(a.lighting.illum*100)+'% lit at arrival':'')+
  (a.recovery?' · splash Sun '+(a.recovery.elevDeg>=0?'+':'')+a.recovery.elevDeg.toFixed(0)+'° '+a.recovery.label+' (est)':'');
}

function lcMoonRelAt(ms,out){



 const mp=physicalBodyInto('moon',ms,_mapMp),ep=physicalBodyInto('earth',ms,_mapEp);
 if(!mp||!ep)return null;
 const o=out||[0,0,0];
 o[0]=mp[0]-ep[0];o[1]=mp[1]-ep[1];o[2]=mp[2]-ep[2];return o;
}








function lcShipPlaneDeg(ms){
 try{
  const f=(typeof S.flight.physicalTransfer!=='undefined')?S.flight.physicalTransfer:null;
  if(!f||!f.state||!f.state.p||!f.state.v)return null;
  const _ms=ms??S.clock.simMs;
  _mapVecs();
  const ep=physicalBodyInto('earth',_ms,_mapEp),mp=physicalBodyInto('moon',_ms,_mapMp);
  if(!ep||!mp)return null;
  const ev=bodyVelocityMpsInto('earth',_ms,_mapEv),mv=bodyVelocityMpsInto('moon',_ms,_mapMv);
  const r=_mapR.set(f.state.p[0]-ep[0],f.state.p[1]-ep[1],f.state.p[2]-ep[2]);
  const v=_mapV.set(f.state.v[0]-ev[0],f.state.v[1]-ev[1],f.state.v[2]-ev[2]);
  if(r.length()<1||v.length()<1)return null;
  const shipNormal=r.cross(v).normalize();
  const mr=_mapMr.set(mp[0]-ep[0],mp[1]-ep[1],mp[2]-ep[2]);
  const mv2=_mapMv2.set(mv[0]-ev[0],mv[1]-ev[1],mv[2]-ev[2]);
  const moonNormal=mr.cross(mv2).normalize();
  return Math.acos(Math.max(-1,Math.min(1,shipNormal.dot(moonNormal))))/D2R;
 }catch(e){return null;}
}









function lcMapLabelPlace(text,x,y,w,h,tw){
 var cx=w*0.50,cy=h*0.40;
 var isVerdict=/turnaround|FUEL SHORT|MISS|INTERCEPT|INSUFFICIENT|RETURNING|LUNAR ORBIT/.test(String(text||''));
 if(!isVerdict||!(tw>0))return{x:x,y:y,shifted:false};
 var zoneL=cx-22,zoneR=cx+22,zoneT=cy-22,zoneB=cy+36;
 if(x+tw/2<=zoneL||x-tw/2>=zoneR||y+3<=zoneT||y-11>=zoneB)
  return{x:x,y:y,shifted:false};
 var need=22+tw/2+6;
 var nx=x<cx?cx-need:cx+need;
 var lo=tw/2+4,hi=w-tw/2-4;
 if(nx<lo||nx>hi)nx=x<cx?cx+need:cx-need;
 if(nx<lo||nx>hi){
  return{x:Math.max(lo,Math.min(hi,x)),y:Math.min(h-8,cy+54),shifted:true};
 }
 return{x:nx,y:y,shifted:true};
}
function lcDrawLiveMap(ctx,w,h,g){
 var M=window.UniverseTrajectoryMap;if(!M||!ctx)return null;
 var orig=ctx.fillText;
 ctx.fillText=function(text,x,y){
  try{
   var tw=ctx.measureText?ctx.measureText(String(text)).width:0;
   var p=lcMapLabelPlace(text,x,y,w,h,tw);
   if(p.shifted){
    var keep=ctx.fillStyle;
    ctx.fillStyle='rgba(6,11,24,.88)';
    ctx.fillRect(p.x-tw/2-4,p.y-12,tw+8,16);
    ctx.fillStyle=keep;
    return orig.call(ctx,text,p.x,p.y);
   }
  }catch(e){ }
  return orig.call(ctx,text,x,y);
 };
 try{return M.drawLive(ctx,w,h,g);}
 finally{ctx.fillText=orig;}
}
function lcLiveMapState(epochMs){
 const M=window.UniverseTrajectoryMap;if(!M)return null;
 const f=(typeof S.flight.physicalTransfer!=='undefined')?S.flight.physicalTransfer:null;
 const flying=!!(f&&f.state&&f.state.p);







 const _dest306=(flying?(f.requestedDestination||f.to||(typeof launchState!=='undefined'&&launchState&&launchState.missionDestination)||lcVal('lcMissionDestination')):lcVal('lcMissionDestination'))||'earth';
 if(_dest306!=='moon'){
  const _q306=window.UniverseWalkthrough&&window.UniverseWalkthrough.designerPlan?window.UniverseWalkthrough.designerPlan():null;
  if(!_q306||!M.missionGeometry)return {kind306:'unavailable',destination:_dest306,verdict:'MAP UNAVAILABLE — designer plan not ready',reachable:false,intercept:false,planeDeg:null,dvMps:null,dvAvailableMps:null,dvNeededMps:null,dvMarginMps:null,phase306:flying?'flight':'pad'};
  const _g306=M.missionGeometry({destination:_dest306,targetName:((window.UniverseWalkthrough.destination&&window.UniverseWalkthrough.destination())||_dest306).replace(/ orbit$/,''),dvAvailableMps:_q306.dvAvailMps,dvStageMps:_q306.dvStageMps,dvNeededMps:_q306.dvNeededMps,dvDepartureMps:_q306.dvDepartureMps,parkingAltKm:_q306.targetAltKm,liftOk:_q306.liftOk});
  _g306.kind306='mission';_g306.planeDeg=null;_g306.dvMps=null;
  _g306.dvNeededScope306=_q306.dvNeededScope||'mission';
  _g306.phase306=flying?(f.state.propulsion?.guidancePhase||'flight'):'pad';
  return _g306;
 }
 const inc=lcNumInput('lcTargetInc',28.6084);
 const planeDeg=flying?(lcShipPlaneDeg(epochMs)??lcMoonPlaneDegAt(epochMs,inc)):lcMoonPlaneDegAt(epochMs,inc);
 if(planeDeg==null)return null;
 const moonNowRel=lcMoonRelAt(epochMs,_mapMoonNow);
 const moonArrivalRel=lcMoonRelAt(epochMs+M.GUIDANCE_ESTIMATE_DAYS*86400000,_mapMoonArrival);
 if(!moonNowRel||!moonArrivalRel)return null;
 let shipRel=null,phase='pad';
 if(flying){
  const ep=physicalBodyInto('earth',S.clock.simMs,_mapEp);
  if(ep){_mapShipRel[0]=f.state.p[0]-ep[0];_mapShipRel[1]=f.state.p[1]-ep[1];_mapShipRel[2]=f.state.p[2]-ep[2];shipRel=_mapShipRel;}
  phase=f.state.propulsion?.guidancePhase||(f.parking?'parking':'flight');
 }else if(typeof launchState!=='undefined'&&launchState&&launchState.t>-10)phase='ascent';
 const targetLunarOrbitKm=(flying&&f.state.propulsion&&f.state.propulsion.lunarOrbitAltKm!=null)
  ?f.state.propulsion.lunarOrbitAltKm:(parseFloat(lcVal('lcLunarOrbit'))||0);
 let dvAvailableMps=null;
 if(flying&&f.state.propulsion){const pr=f.state.propulsion;dvAvailableMps=(pr.ispS||300)*9.80665*Math.log((pr.dryKg+pr.fuelKg)/Math.max(1,pr.dryKg));}
 else{dvAvailableMps=lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield')).dvMps;}



 _mapLiveInput.planeDeg=planeDeg;_mapLiveInput.moonNowRel=moonNowRel;
 _mapLiveInput.moonArrivalRel=moonArrivalRel;_mapLiveInput.shipRel=shipRel;
 _mapLiveInput.phase=phase;_mapLiveInput.dvAvailableMps=dvAvailableMps;
 _mapLiveInput.dvRequiredMps=(lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield')).requiredDvMps||3132)+950;
 _mapLiveInput.upperStageTli=lcUpperStageTli();
 _mapLiveInput.parkingAltKm=lcNumInput('lcTargetAlt',200);
 _mapLiveInput.targetLunarOrbitKm=targetLunarOrbitKm;
 _mapLiveInput.orbitSpeedMps=(flying&&f.state.v)?(function(){const _ev=bodyVelocityMpsInto('earth',epochMs,_mapEv);return Math.hypot(f.state.v[0]-_ev[0],f.state.v[1]-_ev[1],f.state.v[2]-_ev[2]);})():M.parkingSpeedMps(lcNumInput('lcTargetAlt',200));
 return M.liveGeometry(_mapLiveInput,_mapLiveGeom);
}
let lcMapTimer=null;
function lcTrajectoryBubbleInit(){
 if(document.getElementById('trajectoryMapBubble'))return;
 if(window.__UNIVERSE_ENTRY_LOCK&&window.__UNIVERSE_ENTRY_LOCK!=='simulation')return;
 if(!window.UniverseTrajectoryMap)return;
 const b=document.createElement('button');b.id='trajectoryMapBubble';b.type='button';
 b.textContent='🗺️';b.title='Live 2D trajectory map';b.setAttribute('aria-label','Live 2D trajectory map — show');
 b.setAttribute('aria-expanded','false');
 const panel=document.createElement('div');panel.id='trajectoryMapPanel';panel.hidden=true;
 panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b id="lcLiveMapTitle">Live trajectory</b><span><button id="lcLiveMapInfo" type="button" aria-label="What does this mean? — plane window" style="min-width:36px;font-style:italic">i</button><button id="lcLiveMapClose" type="button" aria-label="Close map" style="min-width:44px">✕</button></span></div>'
  +'<canvas id="lcLiveMapCanvas" style="width:100%;height:min(300px,42dvh);display:block;border-radius:10px;margin-top:6px"></canvas>'
  +'<div id="lcLiveMapText" style="margin-top:6px;font-size:13px"></div>';
 document.body.append(b,panel);
 const canvas=panel.querySelector('#lcLiveMapCanvas'),txt=panel.querySelector('#lcLiveMapText'),title=panel.querySelector('#lcLiveMapTitle');
 const renderLive=()=>{
  const g=lcLiveMapState(S.clock.simMs);if(!g)return;
  const dpr=Math.min(2,window.devicePixelRatio||1),w=canvas.clientWidth||380,h=canvas.clientHeight||300;
  if(canvas.width!==Math.round(w*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  if(g.kind306){
   const M306=window.UniverseTrajectoryMap;
   if(g.kind306==='mission'&&M306&&M306.drawMission)M306.drawMission(ctx,w,h,g);
   else{ctx.clearRect(0,0,w,h);ctx.fillStyle='#060b18';ctx.fillRect(0,0,w,h);ctx.fillStyle='#fb923c';ctx.font='bold 13px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(g.verdict,w/2,h/2);}
   title.textContent='LIVE — '+g.verdict;
   title.style.color=g.reachable?'#34d399':'#fb923c';
   txt.textContent=(g.phase306&&g.phase306!=='pad'?g.phase306+' · ':'')
    +'designer schematic (setup Δv, not live remaining)'
    +(g.dvAvailableMps!=null?' · Δv available '+Math.round(g.dvAvailableMps).toLocaleString()+' m/s':'')
    +(g.dvNeededMps!=null?' · needed '+Math.round(g.dvNeededMps).toLocaleString()+' m/s':'')
    +(g.dvMarginMps!=null?' · margin '+(g.dvMarginMps>=0?'+':'')+Math.round(g.dvMarginMps).toLocaleString()+' m/s':'')
    +(g.dvNeededScope306&&g.dvNeededScope306!=='mission'?' ('+g.dvNeededScope306+')':'');
   return;
  }
  lcDrawLiveMap(ctx,w,h,g);
  title.textContent='LIVE — plane '+g.planeDeg.toFixed(1)+'° · '+g.verdict;
  title.style.color=g.intercept?'#34d399':'#fb923c';


  txt.textContent='Δv to turn '+Math.round(g.dvMps).toLocaleString()+' m/s'
   +(g.dvAvailableMps!=null?' · Δv available '+Math.round(g.dvAvailableMps).toLocaleString()+' m/s':'')+(g.dvMarginMps!=null?' · round-trip margin '+(g.dvMarginMps>=0?'+':'')+Math.round(g.dvMarginMps).toLocaleString()+' m/s (est.)':'');
 };
 const setOpen=(open,refocus)=>{
  panel.hidden=!open;b.textContent=open?'✕':'🗺️';
  if(!open&&refocus&&b.focus)b.focus();
  b.setAttribute('aria-expanded',String(open));
  b.setAttribute('aria-label',open?'Live 2D trajectory map — hide':'Live 2D trajectory map — show');
  if(lcMapTimer){clearInterval(lcMapTimer);lcMapTimer=null;}
  if(open){renderLive();lcMapTimer=setInterval(()=>{if(panel.hidden){clearInterval(lcMapTimer);lcMapTimer=null;return;}renderLive();},250);}
 };
 b.onclick=()=>setOpen(panel.hidden);
 panel.querySelector('#lcLiveMapClose').onclick=()=>setOpen(false,true);

 document.addEventListener('keydown',(e)=>{
  if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();setOpen(false,true);}
 });
 panel.querySelector('#lcLiveMapInfo').onclick=()=>{try{document.dispatchEvent(new CustomEvent('universe-evidence',{detail:{topic:'plane-window'}}));}catch(e){}};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',lcTrajectoryBubbleInit);
else lcTrajectoryBubbleInit();



window.__universeGuidedLive=function(){
 try{
  const f=(typeof S.flight.physicalTransfer!=='undefined')?S.flight.physicalTransfer:null;
  const st=(typeof launchState!=='undefined')?launchState:null;
  const snapIn=(f&&f.state)?Object.assign({},f.state,{epoch:f.epoch}):(st&&st.snap)?st.snap:null;
  const snap=(snapIn&&window.UniverseSpine)?UniverseSpine.snapshot(snapIn):null;
  const rv=(f&&f.state&&f.state.returnVehicle)?f.state.returnVehicle:null;
  const g=lcLiveMapState(S.clock.simMs);
  const phase=(f&&f.parking)?'parking':(f&&f.state&&f.state.propulsion&&f.state.propulsion.guidancePhase)||(rv&&rv.phase)||(st&&st.snap&&st.snap.phase)||'pad';
  const chuteStatus=rv?(rv.chuteStatus||(rv.phase==='drogue'?'drogue':rv.phase==='main'?'main':'armed')):null;
  const altM=rv&&Number.isFinite(rv.altitude)?rv.altitude:(snap?snap.altitudeM:null);
  const speedMps=rv&&Number.isFinite(rv.speedRel)?rv.speedRel:(snap?snap.speedMps:null);
  return {phase:phase,destination:lcVal('lcMissionDestination')||'earth',
   planeDeg:g?g.planeDeg:null,intercept:g?g.intercept:null,
   dvMarginMps:g?g.dvMarginMps:null,dvAvailableMps:g?g.dvAvailableMps:null,
   propellantKg:snap?snap.vehicle.propellantKg:null,
   heatWm2:rv&&Number.isFinite(rv.heatWm2)?rv.heatWm2:(snap?snap.environment.heatWm2:null),
   minIntegrity:snap?snap.totals.minIntegrity:null,
   shieldRemaining:rv&&Number.isFinite(rv.shieldRemaining)?rv.shieldRemaining:null,
   destroyed:!!(rv&&(rv.destroyed||(rv.failure&&String(rv.failure).includes('breakup')))),
   contact:!!(rv&&(rv.contact||rv.done)),
   altitudeM:altM,speedMps:speedMps,
   chute:{status:chuteStatus,mainFraction:rv?rv.mainFraction:null,altM:altM,speedMps:speedMps},
   snap:snap,extra:{planeDeg:g?g.planeDeg:null,dvMarginMps:g?g.dvMarginMps:null,
    targetAltKm:lcNumInput('lcTargetAlt',200),
    altitudeKm:altM!=null?altM/1000:null,
    chute:{status:chuteStatus,altM:altM,speedMps:speedMps}}};
 }catch(e){return null;}
};











let lcWindowBypass=false,lcWindowHolding=false;
function lcFmtHold(ms){const t=Math.max(0,Math.round(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),x=t%60;return h+'h '+String(m).padStart(2,'0')+'m '+String(x).padStart(2,'0')+'s';}













function lcPlanner292Deps(){
 return{
  frame:(ms)=>_lwSiteFrame(ms,LC_CAPE.latDeg,LC_CAPE.lonDeg,_lwDeps()),
  earthP:(ms)=>physicalBodyInto('earth',ms,[0,0,0]),
  earthV:(ms)=>bodyVelocityMpsInto('earth',ms,[0,0,0]),
  moonP:(ms)=>physicalBodyInto('moon',ms,[0,0,0]),
  moonV:(ms)=>bodyVelocityMpsInto('moon',ms,[0,0,0]),
  omega:(ms)=>canonicalBodyOmegaInto('earth',ms,[0,0,0]),
  num:(id,dflt)=>lcNumInput(id,dflt),val:(id)=>lcVal(id),
  fuelPlan:(declared,payload,dest,shield,craft)=>
   lcFuelPlan(declared,payload,dest,shield,craft),
  spacecraft:()=>lcSpacecraft(),vehicle:()=>lcVehicle(),
  upperStageTli:()=>lcUpperStageTli(),
  architecture:(o)=>window.UniverseVehicles&&
   window.UniverseVehicles.moonFlightArchitecture?
   window.UniverseVehicles.moonFlightArchitecture(o):null,
  earthRadiusM:UniversePhysics.bodies.earth[0],
  earthMu:UniversePhysics.bodies.earth[1]};
}






















function lcPlanner292Input(epochMs,assess,deps){
 deps=deps||lcPlanner292Deps();
 const frame=deps.frame(epochMs);
 const earthP=deps.earthP(epochMs),earthV=deps.earthV(epochMs);
 const moonP=deps.moonP(epochMs),moonV=deps.moonV(epochMs);
 const omega=deps.omega(epochMs);
 if(!frame||!earthP||!earthV||!moonP||!moonV||!omega)return null;
 const incDeg=deps.num('lcTargetInc',28.6084);
 const altKm=deps.num('lcTargetAlt',200);
 const declaredKg=deps.num('lcDragonFuel',0);
 const payloadKg=deps.num('lcPayload',12519);
 const shield=deps.val('lcHeatShield');
 const craftId=deps.val('lcSpacecraft')||'crew-dragon';
 const vehicle=deps.vehicle();
 const reserveT=deps.num('lcReserve',18);
 const lunarOrbitAltKm=parseFloat(deps.val('lcLunarOrbit'))||0;
 const orbitsChoice=deps.val('lcLunarOrbits')||'1';
 const orbitsCustom=deps.num('lcLunarOrbitsCustom',3);
 const plan=deps.fuelPlan(declaredKg,payloadKg,'moon',shield,craftId);
 const craft=deps.spacecraft();
 const arch=deps.architecture({vehicle,destination:'moon',
  spacecraft:plan.spacecraft,kitKg:declaredKg});
 const preset=arch&&arch.id==='upper-stage-tli'?arch.preset:null;
 const upper=!!(deps.upperStageTli()&&preset);
 const warnings=[];
 if(deps.upperStageTli()&&!preset)
  warnings.push('upper-stage TLI selected but no measured preset '+
   'for this setup — planner flies Dragon-alone');
 if(upper&&reserveT!==preset.reserveTPerCore)
  warnings.push('Reserve '+reserveT+' t/core is off the measured '+
   'preset '+preset.reserveTPerCore+' t/core — planner stage-2 '+
   'residual is the preset value, flown residual may differ');
 const sinAz=Math.max(-1,Math.min(1,
  Math.cos(incDeg*D2R)/Math.cos(frame.lat)));
 const az=Math.asin(sinAz);
 const vdir=_lwNorm([0,1,2].map(i=>
  frame.north[i]*Math.cos(az)+frame.east[i]*Math.sin(az)));
 const shipNormal=_lwNorm(_lwCross(frame.up,vdir));
 const moonRelP=[moonP[0]-earthP[0],moonP[1]-earthP[1],
  moonP[2]-earthP[2]];
 const moonRelV=[moonV[0]-earthV[0],moonV[1]-earthV[1],
  moonV[2]-earthV[2]];
 const moonNormal=_lwNorm(_lwCross(moonRelP,moonRelV));
 const planeDeg=Math.acos(Math.max(-1,Math.min(1,
  _lwDot(shipNormal,moonNormal))))/D2R;
 const rM=deps.earthRadiusM+altKm*1000;
 const vcMps=Math.sqrt(deps.earthMu/rM);
 const omLen=Math.hypot(omega[0],omega[1],omega[2])||1;
 const onboardKg=Math.min(plan.fuelKg,plan.onboardKg||0);
 const propulsion={dryKg:plan.dryKg,fuelKg:plan.fuelKg,
  massKg:plan.dryKg+plan.fuelKg+
   (upper?preset.s2DryKg+preset.s2ResidualKg:0),
  onboardKg,kitKg:Math.max(0,plan.fuelKg-onboardKg),
  ispS:plan.ispS,thrustN:plan.thrustN,
  thrusterCount:craft.thrusterCount,
  thrustPerThrusterN:craft.thrustPerThrusterN,
  spacecraft:plan.spacecraft,usedDeltaVMps:0,
  heatShield:plan.shield,shieldId:plan.shield,
  lunarOrbitAltKm:lunarOrbitAltKm||undefined,
  lunarOrbitsBeforeReturn:orbitsChoice,
  lunarOrbitsCustom:orbitsCustom,
  destinationId:'moon',
  guidancePhase:upper?'upper-stage-tli-wait':undefined,
  upperStage:upper?{attached:true,dryKg:preset.s2DryKg,
   fuelKg:preset.s2ResidualKg,thrustN:preset.s2ThrustN,
   ispS:preset.s2IspS,usedDvMps:0,burnedKg:0}:undefined};
 const input={
  state:{p:frame.up.map(u=>u*rM),v:vdir.map(u=>u*vcMps),
   elapsed:0,propulsion},
  earth:{id:'earth',p:[0,0,0],v:[0,0,0],
   pole:omega.map(o=>o/omLen),omega:omega.slice()},
  moon:{id:'moon',p:moonRelP,v:moonRelV},
  epochMs};
 const key=JSON.stringify([epochMs,altKm,incDeg,vehicle,craftId,
  declaredKg,payloadKg,shield,lunarOrbitAltKm,orbitsChoice,
  orbitsCustom,reserveT]);
 const meta={epochMs,planeDeg,
  assessPlaneDeg:assess&&Number.isFinite(assess.planeDeg)?
   assess.planeDeg:null,
  parkingAltKm:altKm,incDeg,vehicle,spacecraft:plan.spacecraft,
  architecture:upper?'upper-stage-tli':'dragon-alone',
  s2ResidualKg:upper?preset.s2ResidualKg:null,
  presetReserveT:upper?preset.reserveTPerCore:null,reserveT,
  warnings};
 return{key,input,meta};
}






function lcPlanner292Runner(createWorker,timeoutMs){
 let worker=null,busyKey=null,seq=0,timer=null,pending=null;
 const cache=new Map();
 function stopWorker(){
  if(timer){clearTimeout(timer);timer=null;}
  if(worker){try{worker.terminate();}catch(e){}worker=null;}
  busyKey=null;pending=null;}
 function request(key,payload,onState){
  if(cache.has(key)){
   if(busyKey&&busyKey!==key)stopWorker();
   onState({state:'result',key,plan:cache.get(key),cached:true});
   return;}
  if(busyKey===key&&pending){pending.onState=onState;return;}
  stopWorker();
  const id=++seq;busyKey=key;pending={id,key,onState};
  let w;
  try{w=createWorker();}
  catch(e){busyKey=null;pending=null;
   onState({state:'unavailable',key,
    error:String(e&&e.message||e)});return;}
  worker=w;
  w.onmessage=(ev)=>{
   const m=ev&&ev.data;
   if(!pending||pending.id!==id||!m||m.id!==id)return;
   const cb=pending.onState;stopWorker();
   if(m.type==='plan-result'&&m.plan){
    cache.set(key,m.plan);
    cb({state:'result',key,plan:m.plan,cached:false});
   }else cb({state:'unavailable',key,
    error:(m&&m.error)||'planner error'});};
  w.onerror=(e)=>{
   if(!pending||pending.id!==id)return;
   const cb=pending.onState;stopWorker();
   cb({state:'unavailable',key,
    error:String(e&&e.message||'planner worker error')});};
  timer=setTimeout(()=>{
   if(!pending||pending.id!==id)return;
   const cb=pending.onState;stopWorker();
   cb({state:'unavailable',key,error:'planner timed out after '+
    Math.round(timeoutMs/1000)+' s'});},timeoutMs);
  onState({state:'running',key});
  try{w.postMessage({type:'plan',id,input:payload.input,
   opts:payload.opts});}
  catch(e){const cb=pending?pending.onState:onState;stopWorker();
   cb({state:'unavailable',key,
    error:String(e&&e.message||e)});}}
 function cancel(){seq++;stopWorker();}
 return{request,cancel,cacheSize:()=>cache.size,
  busyKey:()=>busyKey};
}


function lcPlanner292Lines(plan,meta){
 const f=(n,d)=>Number.isFinite(n)?n.toFixed(d==null?1:d):'—';
 const km=n=>Number.isFinite(n)?Math.round(n).toLocaleString():'—';
 if(!plan||plan.ok===false)
  return['Planner unavailable'+(plan&&plan.warnings&&
   plan.warnings.length?' ('+plan.warnings.join('; ')+')':'')+
   ' — warnings only, Launch/Hold stays your choice.'];
 const lines=[];
 const phasing=(plan.phases||[]).some(p=>p.phase==='phasing');
 const direct=!!(plan.tli&&plan.tli.directTli);
 lines.push('Planner — full trajectory flown by the same '+
  'guidance ('+(plan.moonModel||'Kepler Moon')+'): '+
  (plan.feasible?'capture + TEI + splash close in plan.':
   plan.verdict==='incomplete-budget'||plan.wallBudgetHit?
   'plan INCOMPLETE (planner wall budget) — closure unproven, '+
   'not proven no-close; warnings only, Launch/Hold stays yours.':
   'plan does NOT close — warnings only, Launch/Hold stays '+
   'your choice.'));
 lines.push('• '+(direct?'Direct departure':
   phasing?'Phasing departure':'Departure')+': parking wait '+
  (plan.parking&&plan.parking.orbits!=null?
   f(plan.parking.orbits,2)+' orbits':'—')+
  (plan.tli?', TLI day '+f((plan.tli.atS||0)/86400,2)+
   ' plane '+f(plan.tli.planeDeg,1)+'° lead '+
   f(plan.tli.leadDeg,0)+'° (target '+
   f(plan.tli.leadTargetDeg,0)+'°)':' — no TLI in horizon'));
 if(plan.capture)
  lines.push('• Capture day '+f(plan.capture.day,1)+': peri '+
   km(plan.capture.periAltKm)+' km / apo '+
   km(plan.capture.apoAltKm)+' km, inc '+
   f(plan.capture.captureIncDeg,1)+'°, TEI margin '+
   (Number.isFinite(plan.capture.teiMarginMps)?
    (plan.capture.teiMarginMps>=0?'+':'')+
    Math.round(plan.capture.teiMarginMps)+' m/s':'—'));
 else lines.push('• No lunar capture in planner horizon.');
 lines.push('• '+(plan.tei?'TEI day '+f(plan.tei.day,1)+' · ':
   plan.wallBudgetHit?'TEI not reached before planner budget · ':
   'No TEI in horizon · ')+
  (plan.splash?'splash day '+f(plan.splash.day,1)+', fuel '+
   km(plan.splash.fuelKg)+' kg':plan.wallBudgetHit?
   'splash not reached before planner budget':
   'no splash in horizon'));
 for(const w of plan.warnings||[])lines.push('⚠ '+w);
 for(const w of (meta&&meta.warnings)||[])lines.push('⚠ '+w);
 const moonLabel=/spice/i.test(plan.moonModel||'')
  ?'Moon SPICE ephemeris (same Moon as flight; guidance '+
   'searches still Kepler-predict from the current state, '+
   'exactly as flown)'
  :'Moon Kepler predictor (not SPICE) — ephemeris fetch/'+
   'coverage fallback';
 lines.push('• Model: parking state synthesised over the Cape '+
  'at the chosen epoch (ascent not flown), Earth centre fixed, '+
  moonLabel+
  (meta&&meta.s2ResidualKg?', stage-2 residual '+
   meta.s2ResidualKg.toLocaleString()+' kg = measured preset '+
   'at Reserve '+meta.presetReserveT+' t/core (flown residual '+
   'may differ)':'')+'. Warnings only — physics decides.');
 return lines;
}








function lcPlanner298Label(st){
 if(!st||st.state==='idle')
  return{short:' · planner not checked yet',bad:false,pending:true,
   long:'\nPlanner: not checked yet — window label above is '+
    'plane-only until the full-trajectory plan lands.'};
 if(st.state==='running')
  return{short:' · planner checking…',bad:false,pending:true,
   long:'\nPlanner: flying the full trajectory… — window label '+
    'above is plane-only until it lands (warnings only).'};
 if(st.state==='unavailable')
  return{short:' · ⚠ planner unavailable',bad:true,pending:false,
   long:'\n⚠ Planner unavailable — window label above is '+
    'plane-only; the full capture/TEI/splash plan is unproven '+
    'for this epoch (warnings only, Launch/Hold stays yours).'};
 if(st.verdict==='incomplete-budget'||st.wallBudgetHit)
  return{short:' · ⚠ planner: incomplete (budget)',bad:true,
   pending:false,
   long:'\n⚠ Planner: INCOMPLETE — wall budget reached before '+
    'TEI/splash, so closure is unproven (not proven no-close)'+
    (Number.isFinite(st.captureDay)?'; capture day '+
     st.captureDay.toFixed(1)+' in plan':'')+
    ' — window above is plane-feasible only, NOT a proven '+
    'round trip (warnings only, Launch/Hold stays yours).'};
 if(st.feasible)
  return{short:' · planner: plan closes ✓',bad:false,pending:false,
   long:'\nPlanner: full plan closes — capture'+
    (Number.isFinite(st.captureDay)?' day '+st.captureDay.toFixed(1):'')+
    ', splash'+(Number.isFinite(st.splashDay)?
     ' day '+st.splashDay.toFixed(1):'')+' in plan.'};
 return{short:' · ⚠ planner: plan does NOT close',bad:true,
  pending:false,
  long:'\n⚠ Planner: plan does NOT close for this epoch'+
   (Number.isFinite(st.teiDay)?' (TEI day '+st.teiDay.toFixed(1)+')':'')+
   (Number.isFinite(st.splashDay)?'':
    ', no splash in horizon')+
   ' — window above is plane-feasible only, NOT a proven '+
   'round trip (warnings only, Launch/Hold stays yours).'};
}

function lcShowWindowChoice(win){
 if(document.getElementById('lcWindowChoice'))return;
 const cape=lcFmtCape(win.ms);
 const d=document.createElement('div');d.id='lcWindowChoice';



 d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(88px + env(safe-area-inset-bottom));z-index:9998;width:min(94vw,430px);max-height:calc(100dvh - 112px);overflow:auto;background:rgba(8,12,24,.96);color:#fff;border:1px solid #3b82f6;border-radius:14px;padding:10px 12px;font:14px system-ui;text-align:center';
 d.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b id="lcWindowTitle">Moon trajectory</b><span><button id="lcWindowInfo" type="button" aria-label="What does this mean? — plane window" style="min-width:36px;font-style:italic">i</button><button id="lcWindowCollapse" type="button" aria-label="Collapse map" style="min-width:36px">▾</button> <button id="lcWindowClose" type="button" aria-label="Close" style="min-width:36px">✕</button></span></div>'
  +'<canvas id="lcTrajectoryMap" style="width:100%;height:150px;display:block;border-radius:10px;margin-top:6px"></canvas>'
  +'<div id="lcWindowText" style="margin-top:6px;white-space:pre-line;text-align:left;font-size:13px;line-height:1.45"></div>'
  +'<details id="lcWindowDetails" style="margin-top:6px;text-align:left;font-size:12px;line-height:1.45;color:#cbd5e1"><summary style="cursor:pointer;color:#93c5fd">Details — ranked windows &amp; mission estimate</summary><div id="lcWindowDetailText" style="white-space:pre-line;margin-top:4px"></div><div id="lcWindowPlannerText" style="white-space:pre-line;margin-top:6px;color:#fde68a">Planner: flying full trajectory…</div></details>'
  +'<div style="display:flex;gap:8px;justify-content:center;margin-top:10px"><button id="lcWindowNow" type="button" style="flex:1;padding:10px">Launch now</button><button id="lcWindowHold" type="button" style="flex:1;padding:10px">Hold for window</button></div>'
  +'<button id="lcWindowGo" type="button" style="width:100%;margin-top:8px;padding:11px;font-weight:700"></button>';
 document.body.append(d);
 const txt=d.querySelector('#lcWindowText'),title=d.querySelector('#lcWindowTitle');
 const canvas=d.querySelector('#lcTrajectoryMap');
 const btnNow=d.querySelector('#lcWindowNow'),btnHold=d.querySelector('#lcWindowHold'),btnGo=d.querySelector('#lcWindowGo');
 let mode=(win.best&&win.now&&win.waitH>0.05&&((win.best.feasible&&!win.now.feasible)||win.best.score>win.now.score+5))?'hold':'now';
 let timer=null;
 const stopTimer=()=>{if(timer){clearInterval(timer);timer=null;}};





 let plannerRunner=null,plannerKey=null,plannerPendingKey=null,
  plannerDebounce=null,plannerRecordedKey=null;



 let planner298={state:'idle'};
 const plannerEl=d.querySelector('#lcWindowPlannerText');
 const detailsEl=d.querySelector('#lcWindowDetails');






 if(detailsEl)detailsEl.addEventListener('toggle',()=>{
  if(detailsEl.open)try{detailsEl.scrollIntoView(
   {block:'nearest'});}catch(e){}});
 const cancelPlanner292=()=>{
  if(plannerDebounce){clearTimeout(plannerDebounce);
   plannerDebounce=null;}
  plannerPendingKey=null;
  if(plannerRunner)plannerRunner.cancel();};
 const syncPlanner292=()=>{
  try{
   const assess=mode==='hold'?win.best:win.now;
   const built=lcPlanner292Input(assess.ms,assess);
   if(!built){
    planner298={state:'unavailable'};
    if(plannerEl)plannerEl.textContent='Planner unavailable '+
     '(ephemeris/frame missing) — warnings only, Launch/Hold '+
     'stays your choice.';
    return;}
   if(built.key===plannerKey){
    if(plannerDebounce){clearTimeout(plannerDebounce);
     plannerDebounce=null;plannerPendingKey=null;}
    return;}
   if(built.key===plannerPendingKey)return;
   planner298={state:'running'};
   plannerPendingKey=built.key;
   if(plannerDebounce)clearTimeout(plannerDebounce);
   plannerDebounce=setTimeout(()=>{
    plannerDebounce=null;plannerPendingKey=null;
    plannerKey=built.key;
    if(!plannerRunner)plannerRunner=lcPlanner292Runner(
     ()=>new Worker(window.UniverseBuild.versionedUrl(
      'universe-planner-worker.js',location.href)),120000);
    plannerRunner.request(built.key,
     {input:built.input,opts:{horizonDays:90}},(st)=>{
     if(!document.body.contains(d)||st.key!==plannerKey)return;
     if(st.state==='running'){
      planner298={state:'running'};
      if(plannerEl)plannerEl.textContent=
       'Planner: flying full trajectory… (same guidance, '+
       'Kepler Moon; Launch/Hold stays your choice)';
      return;}
     if(st.state==='result'){
      planner298={state:'result',feasible:!!st.plan.feasible,
       verdict:st.plan.verdict||null,
       wallBudgetHit:!!st.plan.wallBudgetHit,
       searchStretch:st.plan.searchStretch||1,
       captureDay:st.plan.capture?st.plan.capture.day:null,
       splashDay:st.plan.splash?st.plan.splash.day:null,
       teiDay:st.plan.tei?st.plan.tei.day:null};
      if(plannerEl)plannerEl.textContent=
       lcPlanner292Lines(st.plan,built.meta).join('\n');



      if(detailsEl&&detailsEl.open&&plannerEl)
       try{plannerEl.scrollIntoView({block:'nearest'});}catch(e){}
      render();
      if(plannerRecordedKey!==st.key){
       plannerRecordedKey=st.key;
       try{window.UniverseFlightRecorder?.event(
        'launch-window-planner',
        {feasible:!!st.plan.feasible,
         verdict:st.plan.verdict||null,
         wallBudgetHit:!!st.plan.wallBudgetHit,
         searchStretch:st.plan.searchStretch||1,
         captureDay:st.plan.capture?st.plan.capture.day:null,
         splashDay:st.plan.splash?st.plan.splash.day:null,
         warnings:(st.plan.warnings||[]).length,
         directTli:!!(st.plan.tli&&st.plan.tli.directTli),
         parkingOrbits:st.plan.parking?
          st.plan.parking.orbits:null,
         mode,epochMs:built.meta.epochMs,
         moonModel:st.plan.moonModel||null},true);}catch(e){}}
     }else{
      planner298={state:'unavailable'};
      if(plannerEl)plannerEl.textContent='Planner unavailable ('+
       (st.error||'error')+') — warnings only, Launch/Hold '+
       'stays your choice.';
      if(plannerRecordedKey!==st.key){
       plannerRecordedKey=st.key;
       try{window.UniverseFlightRecorder?.event(
        'launch-window-planner',
        {feasible:null,captureDay:null,splashDay:null,warnings:1,
         error:String(st.error||'error'),mode,
         epochMs:built.meta.epochMs},true);}catch(e){}}
      render();
     }});
   },500);
  }catch(e){
   planner298={state:'unavailable'};
   if(plannerEl)plannerEl.textContent='Planner unavailable — '+
    'warnings only, Launch/Hold stays your choice.';}};
 const render=()=>{
  const epoch=mode==='hold'?win.ms:S.clock.simMs;
  const planeDeg=lcMoonPlaneDegAt(epoch,win.inc);
  const M=window.UniverseTrajectoryMap;
  let g=null;
  if(M&&planeDeg!=null){
   const moonNowRel=lcMoonRelAt(epoch,_mapMoonNow);
   const moonArrivalRel=lcMoonRelAt(epoch+M.GUIDANCE_ESTIMATE_DAYS*86400000,_mapMoonArrival);
   if(moonNowRel&&moonArrivalRel){




    _mapWindowInput.planeDeg=planeDeg;_mapWindowInput.moonNowRel=moonNowRel;
    _mapWindowInput.moonArrivalRel=moonArrivalRel;_mapWindowInput.shipRel=null;
    _mapWindowInput.phase=mode==='hold'?'hold-preview':'pad';
    const _wp=lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield'));
    _mapWindowInput.dvAvailableMps=_wp.dvMps;_mapWindowInput.dvRequiredMps=(_wp.requiredDvMps||3132)+950;
    _mapWindowInput.upperStageTli=lcUpperStageTli();
    _mapWindowInput.parkingAltKm=lcNumInput('lcTargetAlt',200);
    _mapWindowInput.targetLunarOrbitKm=parseFloat(lcVal('lcLunarOrbit'))||0;
    _mapWindowInput.orbitSpeedMps=M.parkingSpeedMps(lcNumInput('lcTargetAlt',200));
    g=M.liveGeometry(_mapWindowInput,_mapWindowGeom);
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const w=canvas.clientWidth||380,h=150;
    if(canvas.width!==Math.round(w*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
    lcDrawLiveMap(ctx,w,h,g);
   }
  }
  const a=mode==='hold'?win.best:win.now;
  const deg=a.planeDeg;




  const _pl298=lcPlanner298Label(planner298);
  title.textContent=(mode==='hold'?'HOLD FOR WINDOW':'LAUNCH NOW')+' — score '+Math.round(a.score)+'/100 · plane '+deg.toFixed(1)+'° · Sun '+(a.sun.elevDeg>=0?'+':'')+a.sun.elevDeg.toFixed(0)+'° '+a.sun.label+_pl298.short;
  title.style.color=a.feasible&&a.sun.daylight&&!_pl298.bad?'#34d399':'#fb923c';
  const ranked=(win.windows||[]).slice(0,3).map(w=>'#'+w.rank+' '+lcFmtCape(w.ms)+' Cape · score '+Math.round(w.score)+' · plane '+w.planeDeg.toFixed(1)+'° · Sun '+(w.sun.elevDeg>=0?'+':'')+w.sun.elevDeg.toFixed(0)+'° '+w.sun.label+' · '+(w.feasible?'feasible':'INFEASIBLE — no proven capture')+(w.durationMin>0?' · '+(w.kind==='daylight'?'daylight ':'window ')+Math.round(w.durationMin)+' min':' · no ≤'+win.thresholdDeg+'° window')).join('\n');
  const _verdict=(mode==='hold'
   ?(win.best.kind==='daylight'?(win.best.feasible?'Daylight feasible window ':'Daylight epoch, INFEASIBLE plane — no proven capture (see warning) ')+lcFmtCape(win.best.openMs)+'–'+lcFmtCape(win.best.closeMs)+' Cape ('+Math.round(win.best.durationMin)+' min Sun above horizon; plane '+win.best.planeDeg.toFixed(1)+'°)':'Window '+(win.best.durationMin>0?lcFmtCape(win.best.openMs)+'–'+lcFmtCape(win.best.closeMs)+' Cape ('+Math.round(win.best.durationMin)+' min, plane ≤'+win.thresholdDeg+'°, feasible)':'none ≤'+win.thresholdDeg+'° in '+win.horizonH+' h — best epoch shown, infeasible plane, no proven capture'))+'\nLiftoff '+lcWindowAssessLine(win.best)
   :'Now '+lcWindowAssessLine(win.now)+'\nBest window in '+lcFmtHold(win.ms-S.clock.simMs)+' ('+cape+' Cape) at plane '+win.bestDeg.toFixed(1)+'°, score '+Math.round(win.best.score)+' vs now '+Math.round(win.now.score)+'.')
   +(a.warnings.length?'\n⚠ '+a.warnings.join(' · '):'')
   +_pl298.long;
  txt.textContent=_verdict;
  const _det=d.querySelector('#lcWindowDetailText');
  if(_det)_det.textContent=(mode==='hold'?'In '+lcFmtHold(win.ms-S.clock.simMs)+' · Hohmann lower bound '+win.best.missionDays.toFixed(1)+' d (arrival '+lcFmtCape(win.best.arrivalMs)+' Cape, splash '+lcFmtCape(win.best.splashMs)+' Cape at that bound) · flown phasing est: capture '+(win.best.flownCaptureDaysRange||[18,67]).join('–')+' d, splash '+(win.best.flownSplashDaysRange||[29,82]).join('–')+' d. Hold advances the clock visibly to liftoff.\n':'')
   +(a.reasons.length?'✓ '+a.reasons.join(' · ')+'\n':'')
   +'Ranked windows:\n'+ranked
   +(g?'\nMoon distance '+Math.round(g.moonDistKm).toLocaleString()+' km · schematic distances, real angles.':'');
  const sel='background:#2563eb;color:#fff;border:2px solid #93c5fd;font-weight:700';
  const unsel='background:#111827;color:#d1d5db;border:1px solid #374151';
  btnNow.style.cssText='flex:1;padding:10px;border-radius:10px;'+(mode==='now'?sel:unsel);
  btnHold.style.cssText='flex:1;padding:10px;border-radius:10px;'+(mode==='hold'?sel:unsel);
  btnNow.setAttribute('aria-pressed',mode==='now');btnHold.setAttribute('aria-pressed',mode==='hold');
  btnGo.textContent=mode==='hold'?'▶ Hold, then launch '+cape+' Cape ('+win.best.sun.label+')':'▶ Launch now ('+win.now.sun.label+')';
  btnGo.style.cssText='width:100%;margin-top:8px;padding:11px;font-weight:700;border-radius:10px;border:0;color:#fff;background:'+(mode==='hold'?'#059669':'#ea580c');
  if(!lcWindowHolding)syncPlanner292();
 };
 btnNow.onclick=()=>{mode='now';render();};
 btnHold.onclick=()=>{mode='hold';render();};
 d.querySelector('#lcWindowInfo').onclick=()=>{try{document.dispatchEvent(new CustomEvent('universe-evidence',{detail:{topic:'plane-window'}}));}catch(e){}};
 d.querySelector('#lcWindowCollapse').onclick=(e)=>{
  const hidden=canvas.style.display==='none';
  canvas.style.display=hidden?'block':'none';
  e.currentTarget.textContent=hidden?'▾':'▸';
  if(hidden)render();
 };
 d.querySelector('#lcWindowClose').onclick=()=>{stopTimer();cancelPlanner292();d.remove();};
 btnGo.onclick=()=>{
  stopTimer();cancelPlanner292();
  if(mode==='now'){d.remove();lcWindowBypass='now';startLaunch();return;}
  if(lcWindowHolding)return;lcWindowHolding=true;
  const startMs=S.clock.simMs,span=Math.max(0,win.ms-startMs),  t0=performance.now(),dur=8000;
  btnHold.disabled=true;btnNow.disabled=true;btnGo.disabled=true;
  const tick=()=>{const f=Math.min(1,(performance.now()-t0)/dur);S.clock.simMs=startMs+span*f;
   mode='now';render();mode='hold';
   txt.textContent='Holding for Moon window — T−'+lcFmtHold(win.ms-S.clock.simMs)+' · liftoff '+lcWindowAssessLine(win.best)+' — watch the plane angle shrink live.';
   if(typeof syncClockUI==='function')syncClockUI();
   if(f<1){setTimeout(tick,100);return;}
   lcWindowHolding=false;d.remove();lcWindowBypass='held';startLaunch();};
  tick();
 };
 render();
 timer=setInterval(()=>{if(!document.body.contains(d)){stopTimer();return;}render();},1000);
 try{window.UniverseFlightRecorder?.event('launch-window-choice',{waitH:win.waitH,nowDeg:win.nowDeg,bestDeg:win.bestDeg,feasible:win.feasible,nowScore:win.now.score,bestScore:win.best.score,nowSunElevDeg:win.now.sun.elevDeg,bestSunElevDeg:win.best.sun.elevDeg,bestMs:win.ms,windowDurationMin:win.best.durationMin},true);}catch(e){}
}


function startLaunch(){
 const padEscape=arguments[0]===true;

 if(!padEscape&&!lcWindowBypass&&(lcVal('lcMissionDestination')||'earth')==='moon'){
  const win=lcMoonWindowData();
  if(win){lcShowWindowChoice(win);return;}
 }
 const windowChoice=lcWindowBypass;lcWindowBypass=false;

 if((typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer)||document.body.classList.contains('mission-orbit')){exitLaunch();S.view.surfaceActive=true;S.view.currentSurf=SURF.earth;document.body.classList.add('surfacing');beginLaunchAtPad();}
 var assetL=lcSurf();if(assetL&&assetL.assetLoading){lcAutoLaunch=true;return;}
 if(!S.flight.launchActive){enterLaunchPad(); if(!S.flight.launchActive){lcAutoLaunch=true; return}}
 assetL=lcSurf();if(assetL&&assetL.assetLoading){lcAutoLaunch=true;return;}
 if(!assetL?.model||!assetL?.importedPad||assetL.assetError){lcSetMsg('Ignition blocked: original Falcon V60 and launchpad are required.');return;}
 if(new URLSearchParams(location.search).get('realearth')==='1'&&!assetL?.continuous?.ready){lcSetMsg('Global Earth terrain still initializing; ignition is held.');return;}
 resetSurfaceFalcon();
 lcAudioStart();



 var _reserveExplicitThisSetup=window.UniverseHeavy?UniverseHeavy.reserveExplicitCurrent(lcReserveExplicitAt,lcLastIgnitionAt):(lcReserveExplicit&&lcReserveExplicitAt>lcLastIgnitionAt);
 lcLastIgnitionAt=Date.now();
 launchState={escapeRequested:padEscape===true,t:padEscape===true?0:-10,evIdx:0,done:false,sep:false,sepPitch:0,sepAltKm:0,sepDown:0,sepH:1,sepS1:new THREE.Vector3(),sepS2:new THREE.Vector3(),trackPos:new THREE.Vector3(),s2dir:new THREE.Vector3(0,1,0),s2pitch:0,s2speed:0,reserveExplicitThisSetup:_reserveExplicitThisSetup};

 launchState.trackPos.copy(assetL.falcon?.position||assetL.padPos);launchState.trackPos.y+=30;



 lcPadUserLook=false;lcUserLookT=0;


 const preparingLaunch=launchState;preparingLaunch.surfacePreparing=true;preparingLaunch.surfaceDeadlineMs=performance.now()+8000;preparingLaunch.weatherEpochMs=S.clock.simMs;
 Promise.all([loadGlobalDem('earth'),qaMode?Promise.resolve(null):lcLoadWeatherPack(S.clock.simMs)]).then(([d,weatherPack])=>{preparingLaunch.weatherPack=weatherPack;return d;}).then(d=>{preparingLaunch.returnSurface={frame:{latitudeDeg:28.6084,longitudeDeg:-80.6043},dem:d?{width:d.width,height:d.height,heights:d.heights,source:d.source,spacingDegrees:d.spacingDegrees,missingPolarCoverageBeyondDegrees:d.missingPolarCoverageBeyondDegrees}:null};}).finally(()=>{preparingLaunch.surfacePreparing=false;});
 launchState.missionDestination=lcVal('lcMissionDestination')||'earth';
 launchState.marsStage=launchState.missionDestination==='mars'&&lcVal('lcMarsStage')==='stage';
 if(typeof anticipatePreflight==='function')anticipatePreflight('ignition');try{var _wi227=assetL?.effectWarmup?.report?.();if(_wi227&&!_wi227.complete)window.UniverseFlightRecorder?.event('warmup-ignition227',{compiled:_wi227.compiled,total:_wi227.total,queued:_wi227.queued},true);}catch(e){}
 launchState.vehicle=lcVehicle();launchState.sideSep=false;
 launchState.followCore=lcVal('lcFollowCore')||'centre';
 lcTrackS2=launchState.followCore==='dragon';
 lcEnsureFollowCamera(launchState,false);
 lcHeavySync(assetL);
 launchState.declaredDragonFuel=Math.max(0,lcNumInput('lcDragonFuel',0));
 launchState.heatShield=lcVal('lcHeatShield')||'leo';launchState.payloadKg=lcNumInput('lcPayload',12519);  launchState.spacecraftId=lcVal('lcSpacecraft')||'crew-dragon';
 launchState.lunarOrbitAltKm=parseFloat(lcVal('lcLunarOrbit'))||0;








 launchState.identity=Object.freeze({vehicle:launchState.vehicle,
  spacecraftId:launchState.spacecraftId,
  missionDestination:launchState.missionDestination,
  declaredDragonFuel:launchState.declaredDragonFuel,
  payloadKg:launchState.payloadKg,heatShield:launchState.heatShield,
  lunarOrbitAltKm:launchState.lunarOrbitAltKm});
 launchState.launchEpoch=null;
 launchState.cues=window.UniverseCues?UniverseCues.createCueEngine({
  stage:function(){if(launchState!==preparingLaunch)return;  lcFlightCmd({stage:true});lcSetMsg(preparingLaunch.vehicle==='falcon-heavy'&&!preparingLaunch.sideSep?'Manual staging commanded — side boosters separate now.':'Manual staging commanded — MECO now.');},
  watchBooster:function(){lcSelectCamera('booster');},





  recover:function(){if(launchState!==preparingLaunch)return;lcFlightCmd({guidance:'autopilot'});var g=document.getElementById('lcGuidance');if(g)g.value='autopilot';lcSetMsg('Autopilot re-engaged — recovering; physics decides.');},
  deploy:function(cue){if(launchState!==preparingLaunch)return;var st=preparingLaunch;if(st.returnMission)st.returnMission.controls({deploy:true});else if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer?.state?.returnVehicle)UniversePhysics.commandDragonReturn(S.flight.physicalTransfer.state,cue?.id==='main'?'main':'drogue');}
 }):null;
 launchState.windowNote=windowChoice==='held'?'Launch window reached after hold. ':windowChoice==='now'?'Launched now by choice — parking plane may be misaligned with the Moon plane; departure will cost more. ':'';
 lcSetPhase('T−10 s — terminal count'); lcSetMsg(launchState.windowNote+'Terminal count started. Sound on for the full effect.');
}


function enterLaunchPad(){
 if(S.flight.launchActive)return;
 if(constrainedDevice())pruneSurfCache(1);
 following=null; syncFollowHud(); camAnim=null;
 if(launchDirectEntry){launchDirectEntry=false;lcPending=true;const cfg=SURF.earth,_gen=window.__launchEntryGen||0;setLaunchAssetGate('loading','Loading measured terrain for the launch site.');Promise.resolve().then(function(){return UniverseTerrain.load('earth')}).then(d=>{if((window.__launchEntryGen||0)!==_gen)return;if(!d)throw Error('Measured Earth terrain unavailable');lastSurfKey='earth';surfReturnMode='solar';activateSurface(cfg);}).catch(e=>{if((window.__launchEntryGen||0)!==_gen)return;lcPending=false;lcAutoLaunch=false;setLaunchAssetGate('error',e.message);});return;}
 if(S.view.surfaceActive&&S.view.currentSurf&&S.view.currentSurf.id==='earth'){if(surfCache.earth?.userData.demApplied)beginLaunchAtPad();else lcPending=true;return}
 if(S.view.surfaceActive){lcPending=true;enterAtmosphere('Earth');return}
 lcPending=true; enterAtmosphere('Earth');
}
function finishLaunchFirstFrame(L){
 if(!L?.firstFramePending||L.firstFrameCompleting)return;
 L.firstFrameCompleting=true;
 Promise.resolve().then(async()=>{
  if(renderer.isWebGPURenderer&&renderer.backend?.device?.queue)await renderer.backend.device.queue.onSubmittedWorkDone();
  else if(renderer.getContext?.()?.isContextLost?.())throw Error('Graphics context lost while preparing the first frame');
  if(!S.flight.launchActive||lcSurf()!==L)return;












  try{ensureWorldScene();}catch(e){}





  {const _envT252=performance.now();
   while(!worldScene.environment&&performance.now()-_envT252<5000&&S.flight.launchActive&&lcSurf()===L&&!document.hidden){
    try{ensureWorldScene();}catch(e){}
    if(worldScene.environment)break;
    await new Promise(function(r){var _d=false;var _f=function(){if(!_d){_d=true;r();}};requestAnimationFrame(_f);setTimeout(_f,250);});
   }
   try{window.UniverseFlightRecorder?.event('env-claim252',{claimed:!!worldScene.environment,ms:Math.round(performance.now()-_envT252)},true);}catch(e){}}
  try{createEffectWarmup(L);}catch(e){}










  var _wg227=L.effectWarmup,_wgT0=performance.now(),_wgSkip250=(qaMode||(typeof launchState!=='undefined'&&launchState));
  var _wgCap227=_wgSkip250?0:((typeof constrainedDevice==='function'&&constrainedDevice())?90000:45000);
  var _wgStall250=(typeof constrainedDevice==='function'&&constrainedDevice())?15000:8000;
  var _wgLast250=-1,_wgProgress250=_wgT0;
  while(_wg227&&!_wg227.report().complete&&performance.now()-_wgT0<_wgCap227&&performance.now()-_wgProgress250<_wgStall250&&S.flight.launchActive&&lcSurf()===L&&!document.hidden){
   var _wr227=_wg227.report();
   if(_wr227.compiled!==_wgLast250){_wgLast250=_wr227.compiled;_wgProgress250=performance.now();}
   try{window.UniverseLaunchProgress?.({label:'Preparing flight systems · shader warmup '+_wr227.compiled+'/'+_wr227.total,detail:'Compiling ignition and pad programs before the pad is revealed.'});}catch(e){}
   var _wgBefore267=_wr227.compiled;for(var _gp228=0;_gp228<24;_gp228++)_wg227.pump({behindGate:true});
   await new Promise(function(r){var _done240=false;var _fin240=function(){if(!_done240){_done240=true;r();}};requestAnimationFrame(_fin240);setTimeout(_fin240,250);});   if(_wg227.report().compiled!==_wgBefore267)_wgProgress250=performance.now();
  }
  try{var _wf227=_wg227?_wg227.report():null;window.__warmupGate267={compiled:_wf227?_wf227.compiled:null,total:_wf227?_wf227.total:null,complete:!!(_wf227&&_wf227.complete),ms:Math.round(performance.now()-_wgT0),skip:!!_wgSkip250,launchState:!!(typeof launchState!=='undefined'&&launchState)};window.UniverseFlightRecorder?.event('warmup-gate227',{compiled:_wf227?_wf227.compiled:null,total:_wf227?_wf227.total:null,complete:!!(_wf227&&_wf227.complete),ms:Math.round(performance.now()-_wgT0),capped:!!(_wf227&&!_wf227.complete&&_wgCap227>0)},true);}catch(e){}
  if(!S.flight.launchActive||lcSurf()!==L)return;







  if(!qaMode&&!(typeof launchState!=='undefined'&&launchState)&&!renderer.isWebGPURenderer){
   try{var _gl233=renderer.getContext?.(),_fence233=_gl233?.fenceSync?.(_gl233.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(_fence233){_gl233.flush?.();var _ft233=performance.now(),_sig233=false;
     while(performance.now()-_ft233<15000&&S.flight.launchActive&&lcSurf()===L&&!document.hidden){
      var _ws233=_gl233.clientWaitSync(_fence233,0,0);
      if(_ws233===_gl233.ALREADY_SIGNALED||_ws233===_gl233.CONDITION_SATISFIED){_sig233=true;break;}
      await new Promise(function(r){var _d240=false;var _f240=function(){if(!_d240){_d240=true;r();}};requestAnimationFrame(_f240);setTimeout(_f240,250);});}
     try{_gl233.deleteSync?.(_fence233);}catch(e){}
     try{window.UniverseFlightRecorder?.event('first-frame-present233',{waitMs:Math.round(performance.now()-_ft233),signaled:_sig233},true);}catch(e){}}
   }catch(e){}
   if(!S.flight.launchActive||lcSurf()!==L)return;
  }
  L.firstFramePending=false;window.LunxAssets?.finishStartup?.();setLaunchAssetGate('ready');if(lcAutoLaunch){lcAutoLaunch=false;startLaunch();}








  anticipateStaged('gate-to-pad',[
   {name:'effect-warmup',run(){createEffectWarmup(L);}},


   {name:'geometry-cpu-release',run(){const roots196={lunx:L.lunxRoot,pad:L.importedPad};try{for(const c of Object.values(L.model?.heavy?.cores?.()||{}))if(c?.root)roots196['heavy-'+(c.name||Object.keys(roots196).length)]=c.root;if(L.heavyCones)for(const [k,v] of Object.entries(L.heavyCones))if(v)roots196['cone-'+k]=v;if(L.heavyStruts)roots196.struts=L.heavyStruts;}catch(e){}window.__geometryRoots196=roots196;window.LunxAssets?.stageGeometryCpu195?.(THREE,Object.values(roots196).filter(Boolean))?.catch?.(e=>console.warn('196 geometry staging',e.message));}},

   {name:'capsule-preload',run(){
   }}
  ],function(){return S.flight.launchActive&&lcSurf()===L;});
  return;
 }).catch(e=>{L.firstFramePending=false;setLaunchAssetGate('error',e.message||'First frame failed');}).finally(()=>L.firstFrameCompleting=false);
}















function launchDepthRoots(L,heavy){
 const roots=[L.lunxRoot];
 if(heavy){
  for(const c of Object.values(L.model?.heavy?.cores?.()||{}))if(c?.root)roots.push(c.root);
  for(const r of Object.values(L.heavyCones||{}))roots.push(r);
  if(L.heavyStruts)roots.push(L.heavyStruts);
 }
 return roots.filter(Boolean);
}
function collectLaunchDepth(L,heavy){
 if(window.UniverseRuntime?.mobile)return [];
 if(!window.UniverseRuntime?.shadowDepthProxies)return [];
 if(!L._vehicleDepthKeys)L._vehicleDepthKeys=new Set();
 return UniverseRuntime.shadowDepthProxies(THREE,launchDepthRoots(L,heavy),
  renderer.shadowMap?.type,L._vehicleDepthKeys,{castersOnly:false});
}
function enqueueLaunchDepth(L){
 if(!L||!L.effectWarmup?.enqueue)return 0;
 const proxies=collectLaunchDepth(L,true);
 if(!proxies.length)return 0;
 return L.effectWarmup.enqueue(warmupRegistry263(L,proxies));
}






function warmupKey263(o){
 try{const k=window.UniverseRuntime?.shaderProgramKey?.(o,o.material);if(k)return (o.userData?.shadowDepthProxy?'depth|':'')+k;}catch(e){}
 return 'mat|'+(o.material?.type||'')+'|'+(o.material?.uuid||o.uuid||'');
}
function warmupRegistry263(L,objs){
 if(!L||!objs?.length)return [];
 if(!L._warmupKeys263)L._warmupKeys263=new Set();
 if(!L.effectWarmupObjects)L.effectWarmupObjects=[];
 const fresh=[];
 for(const o of objs){
  if(!o||!o.material||Array.isArray(o.material)||!o.geometry)continue;
  const k=warmupKey263(o);
  if(L._warmupKeys263.has(k))continue;
  L._warmupKeys263.add(k);L.effectWarmupObjects.push(o);fresh.push(o);
 }
 try{window.__program263={registry:L.effectWarmupObjects.length,
  padReps:L._padReps263||0,detailReps:L._detailReps263||0};}catch(e){}
 return fresh;
}









function padSceneReps263(L){
 const visible=[],hidden=[];
 const walk=(root)=>{
  if(!root)return;
  const stack=[[root,true]];
  let guard=0;
  while(stack.length&&guard++<60000){
   const [o,parentVis]=stack.pop();
   if(!o||typeof o!=='object')continue;
   const vis=parentVis&&o.visible!==false;
   if((o.isMesh||o.isPoints||o.isSprite)&&o.material&&!Array.isArray(o.material)&&o.geometry)
    (vis?visible:hidden).push(o);
   const kids=o.children||[];
   for(let i=kids.length-1;i>=0;i--)stack.push([kids[i],vis]);
  }
 };
 walk(L.lunxRoot);walk(L.importedPad);
 try{for(const o of (L.continuous?.precompileObjects?.()||[]))if(o&&o.material&&o.geometry)visible.push(o);}catch(e){}
 try{for(const r of skyInstances)walk(r);}catch(e){}
 const dedupe=(list,seen)=>{const out=[];for(const o of list){const k=warmupKey263(o);if(seen.has(k))continue;seen.add(k);out.push(o);}return out;};
 const seen=new Set();
 const vis=dedupe(visible,seen),hid=dedupe(hidden,seen);
 return {visible:vis,hidden:hid};
}
function createEffectWarmup(L){


  if(!L.effectWarmup&&window.UniverseRuntime?.createShaderWarmup){




   freezeCensus282(L,[L.lunxRoot,L.importedPad,L.exhaust,L.exhaust2].filter(Boolean));
   const effects=[];



   try{effects.push(...(L.vehicleBatch?.precompileObjects?.()||[]));}catch(e){}



   const heavyChosen=(typeof lcVehicle==='function'&&lcVehicle()==='falcon-heavy');










   const deferred188=[];const tag219=(o,f)=>{try{o.userData=o.userData||{};if(!o.userData.warmupFamily219)o.userData.warmupFamily219=f;}catch(e){}return o;};
   for(const root of [L.flame,L.flame2,L.smokeCloud,L.smokeCloudLZ,L.deluge,...(L.smoke||[]),...(heavyChosen?Object.values(L.heavyFlames||{}):[]),L.fxPadMesh])walk98(root,o=>{if((o.isMesh||o.isPoints||o.isSprite)&&o.material&&o.geometry)effects.push(o);});
   if(L.fxLandMesh)deferred188.push(tag219(L.fxLandMesh,'land'));

   walk98(L.lunxRoot,o=>{if(o.isMesh&&o.material&&/leg|fin|interstage|mvac|vacuum|nozzle|trunk|parachute|drogue|grid/i.test(o.name||''))effects.push(o);});





   for(const o of (L.model?.precompileObjects?.()||[]))if(o&&o.material&&o.geometry){ if(/draco|superdraco|plume|nozzle/i.test(o.name||''))effects.push(o);else deferred188.push(tag219(o,'return'));}




   if(L.model?.aeroRig?.mesh)deferred188.push(tag219(L.model.aeroRig.mesh,'return'));
   for(const o of (L.continuous?.precompileObjects?.()||[]))if(o&&o.material&&o.geometry)deferred188.push(tag219(o,'earth'));
   for(const _skyRoot of skyInstances)walk98(_skyRoot,o=>{if((o.isPoints||o.isMesh)&&o.material&&o.geometry)deferred188.push(tag219(o,'sky'));});



   for(const _fr of [L.flame,L.flame2,...Object.values(L.heavyFlames||{})])
    if(_fr?.userData?.ventRig?.mesh)effects.push(tag219(_fr.userData.ventRig.mesh,'vent'));
   effects.sort((a,b)=>Number(/exhaust gas|nozzle flame/.test(b.name))-Number(/exhaust gas|nozzle flame/.test(a.name)));




   if(heavyChosen){try{L.model?.heavy?.setVehicle?.('falcon-heavy');}catch(e){}try{freezeCensus282(L,Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean));}catch(e){}  effects.push(...heavyWarmupObjects228(L));L._heavyWarmup228=true;}


   const depthProxies=collectLaunchDepth(L,heavyChosen);
   deferred188.push(...depthProxies.map(o=>tag219(o,'depth')));


   const _pad263=padSceneReps263(L);
   L._padReps263=_pad263.visible.length;L._detailReps263=_pad263.hidden.length;
   effects.push(..._pad263.visible);
   for(const o of _pad263.hidden)deferred188.push(tag219(o,'detail'));
   L.deferredWarmup188=deferred188;L.deferredWarmupReleased188=false;L.deferredWarmupPartial219=false;
   try{window.__warmup188={padNow:effects.length,deferred:deferred188.length,released:false};}catch(e){}
   L.effectWarmupObjects=[];L._warmupKeys263=new Set();
   warmupRegistry263(L,effects);
   L.effectWarmup=UniverseRuntime.createShaderWarmup(renderer,worldScene,worldCamera,L.effectWarmupObjects,()=>S.flight.launchActive&&lcSurf()===L&&(!launchState||launchState.t<90||L.deferredWarmupReleased188||L.deferredWarmupPartial219||performance.now()<(window.__contextRestoreUntil||0))&&!document.hidden&&!deviceBenchmark,{THREE});
  }
}




function stageWarmupEnqueue189(L,objs,force227){
 if(!L?.effectWarmup?.enqueue||!objs?.length)return 0;
 let i=0;const slice=()=>{const part=objs.slice(i,i+8);i+=part.length;try{L.effectWarmup.enqueue(part,force227?{force:true}:undefined);}catch(e){}if(i<objs.length)requestAnimationFrame(slice);};
 slice();return objs.length;
}
function releaseDeferredWarmup188(L,why){
 if(!L||!L.effectWarmup?.enqueue)return 0;





 if(why==='cutaway'){
  if(L.cutawayWarmupReleased189)return 0;L.cutawayWarmupReleased189=true;
  const cobjs=[];try{for(const o of (L.model?.prepareCutaway?.()||[]))if(o&&o.material&&o.geometry)cobjs.push(o);}catch(e){}
  const cn=stageWarmupEnqueue189(L,warmupRegistry263(L,cobjs));
  try{window.__warmup188={padNow:window.__warmup188?.padNow??null,deferred:(L.deferredWarmup188||[]).length,released:false,why:'cutaway-only',enqueued:cn};window.UniverseFlightRecorder?.event('warmup188-release',{why:'cutaway-only',enqueued:cn},true);}catch(e){}
  return cn;
 }
 if(L.deferredWarmupReleased188)return 0;







 const _fam219=(typeof constrainedDevice==='function'&&constrainedDevice()&&window.UniverseRuntime?.warmupReleaseFamilies219)?UniverseRuntime.warmupReleaseFamilies219(why,true):null;
 if(_fam219){
  if(L.deferredWarmupPartial219)return 0;
  L.deferredWarmupPartial219=true;
  const all=[...(L.deferredWarmup188||[])];
  const objs=all.filter(o=>!o?.userData?.warmupFamily219||_fam219.includes(o.userData.warmupFamily219));
  L.deferredWarmup188=all.filter(o=>o?.userData?.warmupFamily219&&!_fam219.includes(o.userData.warmupFamily219));
  const pn=stageWarmupEnqueue189(L,warmupRegistry263(L,objs));
  try{window.__warmup188={padNow:window.__warmup188?.padNow??null,deferred:L.deferredWarmup188.length,released:false,partial:true,why:why||null,enqueued:pn};window.UniverseFlightRecorder?.event('warmup188-release',{why:why||null,partial:true,enqueued:pn,held:L.deferredWarmup188.length},true);}catch(e){}
  return pn;
 }
 L.deferredWarmupReleased188=true;
 const objs=[...(L.deferredWarmup188||[])];
 if(!L.cutawayWarmupReleased189&&(why==='return'||why==='abort')){L.cutawayWarmupReleased189=true;try{for(const o of (L.model?.prepareCutaway?.()||[]))if(o&&o.material&&o.geometry)objs.push(o);}catch(e){}}
 L.deferredWarmup188=[];
 const n=stageWarmupEnqueue189(L,warmupRegistry263(L,objs));
 try{window.__warmup188={padNow:window.__warmup188?.padNow??null,deferred:objs.length,released:true,why:why||null,enqueued:n};window.UniverseFlightRecorder?.event('warmup188-release',{why:why||null,enqueued:n},true);}catch(e){}
 return n;
}
function beginLaunchAtPad(){
 var L=lcSurf(); if(!L)return;
 ensureWorldScene();
 const destinationSelect=document.getElementById('lcMissionDestination');
 if(destinationSelect&&window.UniverseRealism){for(const [id,body] of Object.entries(UniverseRealism.BODIES)){if(!body.muKm3S2||!bodyPositionKm(id)||destinationSelect.querySelector('option[value="'+id+'"]'))continue;const option=document.createElement('option');option.value=id;option.textContent=body.name+' orbit';destinationSelect.append(option);}}
 lastSurfKey='earth';
 window.UniverseTextureHold=true;window.UniverseLaunchHold=true;evictObservatoryBaseTextures();
 S.flight.launchActive=true;syncDisplayScale();   document.body.classList.add('launching');   lcHudBubbleSync(); controls.enabled=false;
 if(window.UniverseLaunchCam)window.UniverseLaunchCam.attach(renderer.domElement);
 if(!qaMode)applySettings();
 if(!qaMode&&!L.model)setLaunchAssetGate('loading','Checking saved launch assets.');
 if(!window.LunxAssets){setLaunchAssetGate('error','Original V60 asset loader unavailable.');return;}
 if(window.LunxAssets)LunxAssets.auto(THREE,L,surfCache.earth,function(){if(S.flight.launchActive&&!qaMode){L.firstFramePending=true;setLaunchAssetGate('loading','Preparing the first live simulator frame.');window.UniverseLaunchProgress({label:'First frame',detail:'Uploading original visible geometry and materials to the renderer.'});}if(S.flight.launchActive&&!qaMode)window.UniverseCinematic?.live(THREE,renderer,worldScene,surfCache.earth,L).catch(e=>console.warn('Live site lighting',e.message));if(S.flight.launchActive&&lcAutoLaunch&&qaMode){lcAutoLaunch=false;startLaunch();}  });
 if(!qaMode&&L.assetsAttempted&&!L.assetLoading)window.UniverseCinematic?.live(THREE,renderer,worldScene,surfCache.earth,L).catch(e=>console.warn('Live site lighting',e.message));
 try{loadGlobalDem('earth');}catch(e){}
 worldScene.fog.far=6000;
 resetSurfaceFalcon();






 surfPos.set(L.padPos.x-0.42*55,0,L.padPos.z+0.91*55);
 surfYawT=Math.atan2(-(L.padPos.x-surfPos.x),-(L.padPos.z-surfPos.z)); surfPitchT=Math.atan2(30,55);

 surfYaw=surfYawT; surfPitch=surfPitchT;
 lcUserLookT=0;lcPadUserLook=false;
 if(!launchState&&L.model)lcSetMsg('Standing fuelled on the pad — on Earth land, under the blue sky, inside the atmosphere. Drag to look around, scroll or pinch to zoom in close. Hit IGNITION when ready.');
 if(lcAutoLaunch&&!L.assetLoading&&!L.firstFramePending){lcAutoLaunch=false; startLaunch()}
}
function exitLaunch(){releaseMarsStage();marsTiles?.clear();const _ec=earthCont();if(_ec?.group){_ec.tilesHeld=false;_ec.pose([_ec.origin.x,_ec.origin.y-UniverseContinuousEarth.R,_ec.origin.z],_identityQ,[0,0,0],0);_ec.applyLod(0);}
 try{anticipateTransition('exit-launch');}catch(e){}
 try{window.UniverseFlightRecorder?.event('mode',{exitLaunch:true},true);}catch(e){}


 if(document.body.classList.contains('mission-orbit')){document.body.classList.remove('mission-orbit');S.flight.physicalTransfer=null;if(typeof clearTravelStep==='function')clearTravelStep();const _ov=document.getElementById('travelOv');if(_ov)_ov.hidden=true;const _pv=document.getElementById('physicalViewCtl');if(_pv)_pv.hidden=true;}

 if(document.getElementById('launchAssetGate')?.dataset.state==='streaming')setLaunchAssetGate('ready');
 lcAutoLaunch=false;lcSurf()?.vehicleLOD?.dispose();if(lcSurf()){lcSurf().vehicleLOD=null;lcSurf().vehicleLODFailed=false;}{const _L=lcSurf();if(_L){for(const _b of new Set([...Object.values(_L.vehicleBatches||{}),_L.vehicleBatch]))_b?.dispose();_L.vehicleBatches={};_L.vehicleBatch=null;_L.vehicleBatchKey=null;_L.vehicleBatchRoot=null;}}lcSurf()?.model?.disposeSceneryLOD?.();resetSurfaceFalcon();
 var cb=document.getElementById('lcCueBanner');if(cb)cb.hidden=true;
 window.UniverseCinematic?.endLive(renderer,worldScene,lcSurf());



 try{if(worldSun){worldSun.shadow.intensity=0;window.UniverseCinematic?.disposeShadowMap?.(worldSun.shadow);}}catch(e){}
 S.flight.launchActive=false;syncDisplayScale(); launchState=null;if(typeof isSimulationEntry==='function'&&isSimulationEntry()){S.view.destinationView=null;S.flight.simOrbit=null;selected=null;following=null;camAnim=null;window.__destinationEyeStop=null;}  if(!qaMode)applySettings(); document.body.classList.remove('launching'); document.body.classList.remove('launch-open'); document.body.classList.remove('launch-hud-open'); lcHudBubbleSync();
 lcAudioRelease();


 lcSetPhase('On the pad');
 var ig=document.getElementById('lcIgnite'); if(ig){ig.textContent='🔥';ig.classList.remove('flying');ig.setAttribute('aria-label','Ignition');ig.title='Ignition';}
 if(S.view.currentSurf)worldScene.fog.far=S.view.currentSurf.fogFar;
 controls.enabled=!S.view.surfaceActive&&!(typeof isSimulationEntry==='function'&&isSimulationEntry()); camera.up.set(0,1,0);


 if(window.UniverseLaunchCam)window.UniverseLaunchCam.reset();
 cutawayLabelSync('ground');window.__cutawayActive=false;window.__destinationEyeStop=null;
 selectWorldKind('surface');worldRoot.position.set(0,0,0);worldCamera.fov=surfFov;   worldCamera.near=0.3; worldCamera.updateProjectionMatrix();
}











var LC_TIME_SCALE=1;
var LC_EVENT_TEXT={
 liftoff:['LIFTOFF','LIFTOFF! Thrust exceeds vehicle weight — cleared the tower.'],
 maxq:['MAX-Q','Max-Q — peak aerodynamic pressure, computed from air density and velocity.'],
 meco:['MECO — main engine cutoff','MECO. Propellant reserve reached; separation follows.'],
 'side-booster-separation':['SIDE BOOSTERS SEPARATED','Side boosters separated at their recovery reserve — they flip, boost back and fly home to LZ-1 and LZ-2. The centre booster burns on.'],
 'centre-meco':['CENTRE MECO','Centre cutoff at the recovery reserve; separation follows, then the centre booster heads for the droneship.'],
 'centre-separation':['CENTRE SEPARATION','Centre booster separated. The vacuum Merlin lights; the centre booster returns to the droneship.'],
 sep:['STAGE SEPARATION','Separation confirmed. The vacuum Merlin lights; the return begins.'],
 boostback:['Boostback burn','Three Merlins relight — the boostback burn aims it home.'],
 entryburn:['Booster entry burn','Entry burn: engines cushion the descent through the upper atmosphere.'],
 seco:['SECO — orbit insertion','SECO. Guidance target orbit reached; the engine shuts down.'],
 'seco-failed':['SECO FAILED — propellant exhausted','Second stage ran dry short of the target orbit. This is a failed insertion, not a successful SECO; physics decides what happens next.'],
 landingburn:['Booster landing burn','Engines light for the landing burn, sized by altitude, velocity, thrust and mass.'],
 touchdown:['TOUCHDOWN — landed','TOUCHDOWN. Terrain contact at computed touchdown velocity.'],
 dragonsep:['Capsule separation','Separates in a stable orbit — periapsis above the atmosphere.'],
 impact:['Spacecraft crashed — orbit insertion missed','The upper stage ran dry below a stable orbit, Dragon never separated, and the spacecraft fell back and impacted. Lower Reserve or declare less mass to reach parking orbit.']};
function lcScenePos(L,altM,downM,out){
 if(L.continuous?.ready){const v=UniverseContinuousEarth.position(Math.max(0,altM),downM,L.dirH.x,L.dirH.z);return out.copy(L.padPos).add(new THREE.Vector3(...v));}


 out.copy(L.padPos).addScaledVector(L.dirH,900*Math.tanh(downM/300000));
 out.y=L.padPos.y+Math.max(0,altM)/1000*LC_M_PER_KM;
 return out;
}




function lcRestoreWaterCutout(w){
 if(!w)return;
 if(w.gpuClipGroup){w.gpuClipGroup.enabled=false;w.cutoutActive=false;}
 if(!w.clipped)return;
 for(const [m,old] of w.clipped){m.clippingPlanes=old.planes;m.clipIntersection=old.intersection;}
 w.clipped.clear();w.cutoutActive=false;
}
function lcDisposeWaterSurface(st){
 const w=st?.waterVisual;if(!w)return;lcRestoreWaterCutout(w);
 if(w.gpuClipGroup){const group=w.gpuClipGroup;for(const child of [...group.children])group.parent?.add(child);group.removeFromParent();w.gpuClipGroup=null;}
 w.mesh.removeFromParent();w.mesh.geometry.dispose();w.mesh.material.dispose();st.waterVisual=null;
}


function lcApplyWaterCutout(L,w,center,east,north,up){
 if(!L.continuous?.ready){lcRestoreWaterCutout(w);return;}
 const defs=UniverseContinuousEarth.oceanCutoutPlanes(center.toArray(),[east.toArray(),north.toArray(),up.toArray()]);
 if(defs.length!==6)return;
 if(!w.planes)w.planes=defs.map(d=>new THREE.Plane(new THREE.Vector3(...d.normal),d.constant));
 else defs.forEach((d,i)=>{w.planes[i].normal.set(...d.normal);w.planes[i].constant=d.constant;});
 if(renderer.isWebGPURenderer){



  if(!THREE.ClippingGroup){lcRestoreWaterCutout(w);return;}
  const terrain=L.continuous.tiles?.parent||L.continuous.globe;
  if(!terrain){lcRestoreWaterCutout(w);return;}
  if(!w.gpuClipGroup){
   const parent=terrain.parent;if(!parent)return;
   const group=new THREE.ClippingGroup();group.name='Local ocean terrain clipping';
   group.clipIntersection=true;group.clipShadows=false;group.clippingPlanes=w.planes;
   parent.add(group);group.add(terrain);w.gpuClipGroup=group;
  }
  w.gpuClipGroup.enabled=true;w.cutoutActive=true;return;
 }
 w.clipped??=new Map();
 const materials=new Set();
 const add=m=>{if(m?.isMaterial&&!Array.isArray(m))materials.add(m);};
 if(L.continuous.globe?.visible)add(L.continuous.globe.material);
 for(const mesh of L.continuous.tiles?.parent?.children||[])if(mesh.visible)add(mesh.material);
 for(const [m,old] of w.clipped)if(!materials.has(m)){m.clippingPlanes=old.planes;m.clipIntersection=old.intersection;w.clipped.delete(m);}
 for(const m of materials)if(!w.clipped.has(m)){

  if(m.clippingPlanes?.length)continue;
  w.clipped.set(m,{planes:m.clippingPlanes,intersection:m.clipIntersection});
  m.clippingPlanes=w.planes;m.clipIntersection=true;
 }
 w.cutoutActive=w.clipped.size>0;
}
function lcUpdateWaterSurface(L,st,rs,visualE,visualN,visualSeconds,depth){
 const down=rs.contact.downrangeM,angle=L.continuous?.ready?down/UniverseContinuousEarth.R:0;
 const f=st.waterContactFrame;
 const east=f?new THREE.Vector3(...f.east):L.dirH.clone().applyAxisAngle(L.axis,angle),north=f?new THREE.Vector3(...f.north):L.axis.clone(),up=f?new THREE.Vector3(...f.up):YAXIS.clone().applyAxisAngle(L.axis,angle);
 const anchor=f?L.continuous.origin.clone().add(new THREE.Vector3(...f.position)):lcScenePos(L,rs.contact.contactAltitudeM,down,new THREE.Vector3());
 if(!f){if(rs.contact.contactAltitudeM<0)anchor.addScaledVector(up,rs.contact.contactAltitudeM);const cross=rs.contact.positionM[2];anchor.addScaledVector(north,900*Math.tanh(cross/300000));}
 const center=anchor.addScaledVector(east,visualE).addScaledVector(north,visualN);
 L.s2.position.copy(center).addScaledVector(up,-depth);











 const cameraMode=window.UniverseLaunchCam?.mode?.(),
  _framed307=window.UniverseLaunchCam?.sepDebug229?.(),
  _framedDist307=_framed307?.effDistM||_framed307?.chosenDistM,
  near=!window.UniverseLaunchCam?.CABIN_VIEWS?.includes(cameraMode)&&
   (worldCamera.position.distanceTo(center)<1500||
    (cameraMode&&cameraMode!=='ground'&&Number.isFinite(_framedDist307)&&_framedDist307<1500));
 if(!near){if(st.waterVisual){st.waterVisual.mesh.visible=false;lcRestoreWaterCutout(st.waterVisual);}return;}
 if(!st.waterVisual){
  const mobile=!!window.UniverseRuntime?.constrained  ,segments=mobile?16:32;
  const geometry=new THREE.PlaneGeometry(96,96,segments,segments);
  UniverseDragonReturn.concentrateOceanMesh(geometry.attributes.position.array,48);
  const material=new THREE.MeshStandardMaterial({color:0x19526a,roughness:.26,metalness:.12,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Dragon local analytical wave surface';mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  L.s2.parent.add(mesh);st.waterVisual={mesh,field:UniverseDragonReturn.createOceanField(st.returnOcean||{}),lastTime:null,lastE:null,lastN:null};
 }
 const w=st.waterVisual;w.mesh.visible=true;w.mesh.position.copy(center);






 lcApplyWaterCutout(L,w,center,east,north,up);
 w.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east,north,up));
 const tier=qaMode?'high':window.UniverseRuntime?.quality().name||'balanced',interval=tier==='low'?1/12:tier==='balanced'?1/18:1/30;
 const due=w.lastTime===null||visualSeconds<w.lastTime||visualSeconds-w.lastTime>=interval||Math.hypot(visualE-w.lastE,visualN-w.lastN)>.25;
 if(due){
  const a=w.mesh.geometry.attributes;
  if(UniverseDragonReturn.writeOceanSurface(w.field,a.position.array,a.normal.array,visualE,visualN,visualSeconds,{verticalSpeedMps:Math.max(0,-rs.contact.verticalSpeedMps)})){a.position.needsUpdate=true;a.normal.needsUpdate=true;w.lastTime=visualSeconds;w.lastE=visualE;w.lastN=visualN;}
 }
}
function lcBoosterPosition(L,b,out,separationGapM=Infinity,sitePos=null,siteDownrangeM=null){
 const target=siteDownrangeM!==null&&Number.isFinite(siteDownrangeM)?siteDownrangeM:Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z),alt=Math.max(0,b.altitude),d=b.downrangeM-target;
 lcScenePos(L,alt,b.downrangeM,out);

 if(b.landingSiteDownrangeM===null&&sitePos===null)return out;




 const q=Math.max(0,Math.min(1,Math.max(alt/2000,Math.abs(d)/2500))),w=q*q*(3-2*q);
 const local=(sitePos||L.lzPos).clone().addScaledVector(L.dirH,d);local.y+=alt;



 const g=Math.max(0,Math.min(1,(separationGapM-20)/100)),release=g*g*(3-2*g);
 return out.lerp(local,(1-w)*release);
}




function lcCorePose(L,core,anchor,sitePos,siteDownrangeM,separationGapM=Infinity,lateralOffset=null,sepAgeS=0){
 if(!core||!anchor)return;
 lcBoosterPosition(L,core,anchor.position,separationGapM,sitePos,siteDownrangeM);

 if(lateralOffset){var _latM=window.UniverseHeavy?.sideCoreLateralOffsetM?UniverseHeavy.sideCoreLateralOffsetM(sepAgeS):4.27+1.6*Math.max(0,sepAgeS);anchor.position.addScaledVector(lateralOffset,_latM/4.27); }
 var pitchRad=(Number.isFinite(core.pitchDeg)?core.pitchDeg:90)*Math.PI/180;
 var bp=window.LunxModel&&LunxModel.boosterPitchAngle?LunxModel.boosterPitchAngle(core.phase,pitchRad):Math.PI/2-pitchRad;
 if(core.phase==='landed')bp=0;
 anchor.quaternion.setFromAxisAngle(L.axis,bp+(L.continuous?.ready&&core.phase!=='landed'?core.downrangeM/UniverseContinuousEarth.R:0));
}
function lcSeparatedStagePose(L,st,snap,b){
 lcScenePos(L,snap.altitude,snap.downrangeM,L.s2.position);
 L.s2.quaternion.setFromAxisAngle(L.axis,Math.PI/2-snap.pitchRad+(L.continuous?.ready?snap.downrangeM/UniverseContinuousEarth.R:0));
 const separationGapM=Math.hypot(...snap.position.map((v,i)=>v-b.position[i]));


 var _centreSite=null,_centreDown=null;
 if(st.vehicle==='falcon-heavy'&&snap.centreRecoveryMode!=='expendable'){
  _centreSite=lcDroneshipStation(L,snap);
  var _cc=Array.isArray(snap.cores)?snap.cores.find(function(c){return c.id==='centre'}):null;
  _centreDown=_cc&&_cc.landingSite&&Number.isFinite(_cc.landingSite.downrangeM)?_cc.landingSite.downrangeM:null;
  if(_centreDown===null)_centreSite=null;
 }
 lcBoosterPosition(L,b,L.s1.position,separationGapM,_centreSite,_centreDown);



 L.s2.position.add((st.upperAnchor||new THREE.Vector3(0,44.5,0)).clone().applyQuaternion(L.s2.quaternion));
 if(!L.continuous?.ready){



  const physicalDelta=L.dirH.clone().multiplyScalar(snap.downrangeM-b.downrangeM);
  physicalDelta.y=snap.altitude-b.altitude;
  const gap=physicalDelta.length();
  if(gap>1e-6){
   const mappedUpper=lcScenePos(L,snap.altitude,snap.downrangeM,new THREE.Vector3());
   const mappedBooster=lcScenePos(L,b.altitude,b.downrangeM,new THREE.Vector3());
   const mappedGap=mappedUpper.distanceTo(mappedBooster);
   const correction=Math.max(0,80*Math.tanh(gap/80)-mappedGap)*Math.exp(-mappedGap/80);
   L.s2.position.addScaledVector(physicalDelta,correction/gap);
  }
 }





 L.s2.visible=true;
 var _sepEpoch=snap.escape?undefined:lcDragonSepEpoch(st,snap);if(_sepEpoch!==undefined&&L.model?.stage2SeparationLaunch)L.model.stage2SeparationLaunch(Math.max(0,Math.max(snap.t,st.t||0)-_sepEpoch))  ;



 var bp=window.LunxModel&&LunxModel.boosterPitchAngle?LunxModel.boosterPitchAngle(b.phase,b.pitchRad):Math.PI/2-(Number.isFinite(b.pitchRad)?b.pitchRad:Math.PI/2);
 if(b.phase==='landed')bp=0;
 L.s1.quaternion.setFromAxisAngle(L.axis,bp+(L.continuous?.ready&&b.phase!=='landed'?b.downrangeM/UniverseContinuousEarth.R:0));


 const contact=b.contactMotion;
 if(contact&&contact.baseOffsetENU&&contact.axisENU){
  const angle=L.continuous?.ready?b.downrangeM/UniverseContinuousEarth.R:0;
  const east=L.dirH.clone().applyAxisAngle(L.axis,angle),up=YAXIS.clone().applyAxisAngle(L.axis,angle);
  const map=v=>east.clone().multiplyScalar(v[0]).addScaledVector(L.axis,v[1]).addScaledVector(up,v[2]);
  const physical=b.physicalState;
  if(physical){
   const ref=physical.referencePositionM,spin=Math.atan2(ref[1],ref[0]),rr=Math.hypot(...ref),xy=Math.hypot(ref[0],ref[1]);
   const radial=new THREE.Vector3(...ref).multiplyScalar(1/rr),eastI=new THREE.Vector3(-Math.sin(spin),Math.cos(spin),0),northI=radial.clone().cross(eastI).normalize();
   const delta=new THREE.Vector3(...physical.offsetM);
   L.s1.position.add(map([delta.dot(eastI),delta.dot(northI),delta.dot(radial)]));
  }else L.s1.position.add(map(contact.baseOffsetENU));


  const axis=map(contact.axisENU),side=map(contact.bodyYENU),third=map(contact.bodyZENU);
  if(axis.lengthSq()>1e-8&&side.lengthSq()>1e-8&&third.lengthSq()>1e-8){
   L.s1.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.clone().negate().normalize(),axis.normalize(),third.normalize()));
  }
 }
}


var launchTelemetry={clock:'T−00:10',phase:'On the pad',alt:'0.0 km',vel:'0 km/h',down:'0 km',fuel1:'100%',fuel2:'100%',dvRem:'—',dvBudget:'—'};
window.UniverseLaunchTelemetry=launchTelemetry;
var LAUNCH_TELEMETRY_KEYS={lcClock:'clock',lcAlt:'alt',lcVel:'vel',lcDown:'down',lcFuel1:'fuel1',lcFuel2:'fuel2',lcDvRem:'dvRem',lcDvBudget:'dvBudget'};
var LAUNCH_TELEMETRY_ELS=[['lcClock','clock'],['lcClockM','clock'],['lcAlt','alt'],['lcAltM','alt'],['lcVel','vel'],['lcVelM','vel'],['lcDown','down'],['lcFuel1','fuel1'],['lcFuel2','fuel2'],['lcDvRem','dvRem'],['lcDvBudget','dvBudget']];
var _launchTelAt=0;
function renderLaunchTelemetry(){
 var now=performance.now();if(now-_launchTelAt<100)return;_launchTelAt=now;
 var hudOpen=document.body.classList.contains('launch-hud-open');
 for(var i=0;i<LAUNCH_TELEMETRY_ELS.length;i++){var pair=LAUNCH_TELEMETRY_ELS[i],id=pair[0];if(!hudOpen&&!/M$/.test(id))continue;   var e=lcEl(id),v=launchTelemetry[pair[1]];if(e&&e.textContent!==v)e.textContent=v}
}








var launchClockEffective=null,clockRawDt=0;









function sep229LaunchCapS(phase,ageS){
 if(!(phase==='sep-coast'||phase==='ses-coast'||phase==='orbit'||phase==='dragon-coast'))return 0.5;




 if(!Number.isFinite(ageS)||ageS<3)return 0.25;
 return ageS<10?0.5:ageS<30?1:2;
}









function coastWarpCap248(st){
 const snap=st?.snap;if(!snap||st.returnMission&&!st.returnMission.done)return null;
 if(!(snap.altitude>130000)||!Number.isFinite(snap.t))return null;
 const evs=Array.isArray(snap.events)?snap.events:[];
 const ageOf=type=>{let age=null;for(const e of evs)if(e&&e.type===type&&Number.isFinite(e.t))age=snap.t-e.t;return age;};
 if(snap.phase==='dragon-coast'){const age=ageOf('dragonsep')??(Number.isFinite(st.dragonSepT)?snap.t-st.dragonSepT:null);return age!==null&&age>=60?12:null;}
 if(snap.phase==='orbit'){const age=ageOf('seco');return age!==null&&age>=60?2:null;}
 return null;
}

















function warpFrameCap301(capS,frameWallS,warp,skipArmed,phase,trunkYoung){
 if(!Number.isFinite(capS)||capS<=0)return capS;
 if(trunkYoung)return capS;
 const gp=String(phase||'');
 if(gp==='earth-entry'||gp==='return-deorbit')return capS;
 if(!(warp>=100||skipArmed))return capS;
 const scale=Math.max(1,Math.min(30,(Number.isFinite(frameWallS)?frameWallS:0)*60));
 return capS*scale;
}
function slicerBudget301(baseMs,frameWallS,warp,skipArmed){
 const base=Number.isFinite(baseMs)&&baseMs>0?baseMs:8;
 if(!(warp>=100||skipArmed))return base;
 const frameMs=(Number.isFinite(frameWallS)?frameWallS:0)*1000;


 return Math.max(base,Math.min(750,frameMs*0.5));
}
function sep229FrameCapS(i){
 const o=i||{};


 const youngCap=a=>!Number.isFinite(a)||a<0||a>=60?null:a<3?0.5:a<10?2:a<30?5:10;
 const _yc=[youngCap(o.stage2AgeS),youngCap(o.trunkAgeS)].filter(v=>v!==null);
 if(_yc.length)return Math.min(..._yc);
 if(o.upperStageAttached&&o.guidancePhase==='upper-stage-tli')return 0.5;













 if(o.trunkAttached&&Number.isFinite(o.altitudeM)&&o.altitudeM<145000&&o.altitudeM>=125000&&
   (o.guidancePhase==='earth-entry'||String(o.guidancePhase||'').indexOf('return-')===0))return 2;
 if(o.entryCommitted&&Number.isFinite(o.altitudeM)&&o.altitudeM<145000&&o.altitudeM>=125000)return 2;
 return null;
}
function launchClockStep(dt){let requested=Math.max(0,Math.min(60,UniverseSpeed.simDt(dt)));







 const _ph=launchState?.snap?.phase;
 let _coastCap248=null;
 if(!qaMode&&launchState&&!launchState.handedOff){
  _coastCap248=coastWarpCap248(launchState);














  const _alt228=Number.isFinite(launchState.snap?.altitude)?launchState.snap.altitude:null;
  const _cap=_ph==='dragon-coast'?5:_ph==='orbit'?20:(typeof launchState.t==='number'&&launchState.t<0)?1:((_ph==='ascent-s1'||(_alt228!==null&&_alt228<30000))?4:((_ph==='ascent-s2'||(_alt228!==null&&_alt228<100000))?10:20));


  if(_coastCap248)requested=Math.min(requested,_coastCap248);
  else requested=Math.min(requested,dt*_cap);






  var _fb232=((typeof launchState.t==='number'&&launchState.t<0)||_ph==='ascent-s1'||_ph==='ascent-s2'||!_ph)?Math.max(0.25,Math.min(1,dt)):0.25;
  if(!_coastCap248){
   if(_cap<=4)requested=Math.min(requested,_fb232);
   requested=Math.min(requested,Math.max(sep229LaunchCapS(_ph,(function(){var _evs=launchState.snap?.events||[],_age=null;for(var _i=0;_i<_evs.length;_i++){var _e=_evs[_i];if(_e&&(_e.type==='meco'||_e.type==='stagesep'||_e.type==='seco'||_e.type==='dragonsep')&&Number.isFinite(_e.t)&&Number.isFinite(launchState.snap?.t))_age=launchState.snap.t-_e.t;}return _age;})()),_cap<=4?_fb232:0));
  }





  const _back229=Math.max(launchState.mission&&!launchState.mission.done?(launchState.acc||0):0,launchState.returnMission&&!launchState.returnMission.done?(launchState.returnAcc||0):0,launchState.mission&&!launchState.mission.done?(launchState._escAcc||0):0);
  if(_back229>(_coastCap248||0.6))requested=0;
 }const m=launchState?.returnMission||launchState?.mission;const skipping=!qaMode&&!!(m?.busy||m?.skipping);const step=qaMode?requested:skipping?0:window.UniverseRuntime?UniverseRuntime.boundedStep(requested,Math.max(UniverseRuntime.quality().physicsSteps,(_coastCap248||0)*10)):requested;  launchClockEffective={rate:skipping||requested<=0?null:clockClampRate(UniverseSpeed.get(),step,Math.max(dt,typeof clockRawDt==='number'?clockRawDt:dt)),at:Date.now()};return step;}






function _lcSetT(id,v){var k=LAUNCH_TELEMETRY_KEYS[id];if(k)launchTelemetry[k]=v;}









function lcDragonSepEpoch(st,snap){
 if(!st||!snap)return undefined;
 if(st.dragonSepT!==undefined)return st.dragonSepT;
 var evs=(st.mission&&st.mission.events)||snap.events||[];
 for(var i=0;i<evs.length;i++)if(evs[i]&&evs[i].type==='dragonsep'&&Number.isFinite(evs[i].t)){st.dragonSepT=evs[i].t;return st.dragonSepT;}
 if(snap.phase==='dragon-coast'&&Number.isFinite(snap.t)){st.dragonSepT=snap.t;st._dragonSepEpochDerived=true;return st.dragonSepT;}
 return undefined;
}

function lcStage2AgeS(transfer){








 var _us=transfer?.state?.propulsion?.upperStage;
 if(_us){
  if(_us.attached)return 0;
  if(Number.isFinite(_us.separatedAtS)&&Number.isFinite(transfer.state?.elapsed))
   return Math.max(0,transfer.state.elapsed-_us.separatedAtS);
  return 3600;
 }
 if(transfer&&transfer._dragonSepElapsed!==undefined&&Number.isFinite(transfer.state?.elapsed))
  return Math.max(0,transfer.state.elapsed-transfer._dragonSepElapsed);
 return 0;
}
function lcSeparationHandoffReady(st,snap){


 if(st&&snap?.phase==='orbit'&&snap.upperStageRetained&&snap.seco?.success&&
    st.missionDestination==='moon'&&!qaMode&&!snap.escape&&
    window.__lcContinueArmed!==false&&
    Number.isFinite(snap.t)&&snap.t>=(snap.seco.timeS||0)+10)return true;
 var epoch=lcDragonSepEpoch(st,snap);

 var returnSolverDone=!!(snap?.aborted&&!snap.escape&&(st?.done||st?.mission?.done));
 return !!st&&snap?.phase==='dragon-coast'&&!qaMode&&!snap.escape&&
  window.__lcContinueArmed!==false&&epoch!==undefined&&
  (returnSolverDone||snap.t>=epoch+30||(st.t||0)>=epoch+30);
}
function _lcValue(id){var e=lcEl(id);return e?e.value:undefined;}
var _lcDomDue=false;
function _lcSetDom(id,v){if(!_lcDomDue)return;var e=lcEl(id);if(e&&e.textContent!==v)e.textContent=v;}
var _EMPTY_SOURCES=[],_capsuleAudio=[null];
function _audioSource(st,i,key,thrustN,altM,downrangeM,qPa,data){
 var slots=st._audioSourceSlots||(st._audioSourceSlots=[]);
 var o=slots[i]||(slots[i]={});
 o.key=key;o.thrustN=thrustN;o.altM=altM;o.downrangeM=downrangeM;o.qPa=qPa;
 o.heatWm2=data?.heatWm2;o.cabinRefThrustN=data?.cabinRefThrustN;o.cabinGainAtRef=data?.cabinGainAtRef;
 o.separationM=data?.separationM;o.water=data?.water;
 return o;}
var _lcNose=null,_lcEast=null,_lcQuat=null,_lcSitePos=null;

function lcGroundAutoTrack(st){
 if(!st||!st.trackPos||performance.now()-lcUserLookT<=2600)return;
 var cp=worldCamera.position;
 var dvx=st.trackPos.x-cp.x,dvy=st.trackPos.y-cp.y,dvz=st.trackPos.z-cp.z;
 var dh=Math.sqrt(dvx*dvx+dvz*dvz);
 if(dh>0.01||Math.abs(dvy)>0.01){
  var yw=Math.atan2(-dvx,-dvz);
  while(yw-surfYawT>Math.PI)yw-=Math.PI*2;
  while(yw-surfYawT<-Math.PI)yw+=Math.PI*2;
  surfYawT=yw;surfPitchT=Math.max(-0.2,Math.min(1.52,Math.atan2(dvy,Math.max(0.01,dh))));
 }
}














function _poseSmooth240(obj,simT){
 if(!obj||!obj.position||!obj.quaternion)return;
 var now=performance.now();
 var ud=obj.userData||(obj.userData={});
 var s=ud._ps253;
 var desP=obj.position,desQ=obj.quaternion;
 var tOk=Number.isFinite(simT);
 var last=s&&s.buf.length?s.buf[s.buf.length-1]:null;
 if(!s||!tOk||(last&&(desP.distanceTo(last.pos)>500||simT<last.t-0.5))){
  ud._ps253={buf:tOk?[{t:simT,pos:desP.clone(),quat:desQ.clone()}]:[],
   renderT:tOk?simT:null,rate:1,interval:0.1,now:now,
   refT:tOk?simT:null,refNow:now,velDes:new THREE.Vector3()};
  return;}
 var dtWall=Math.max(0,(now-s.now)/1000);s.now=now;
 if(simT>last.t){
  var simDt=simT-last.t;s.interval=simDt;
  s.velDes.copy(desP).sub(last.pos).divideScalar(simDt);


  if(s.refT===null||simT<s.refT){s.refT=simT;s.refNow=now;}
  else if(now-s.refNow>=1000){
   var r=(simT-s.refT)/((now-s.refNow)/1000);
   if(r>=0)s.rate=s.rate+(Math.min(20000,r)-s.rate)*0.5;
   s.refT=simT;s.refNow=now;}
  s.buf.push({t:simT,pos:desP.clone(),quat:desQ.clone()});
  if(s.buf.length>240)s.buf.splice(0,s.buf.length-240);
  last=s.buf[s.buf.length-1];
 }
 if(s.renderT===null)s.renderT=last.t;
 var lag=Math.max(0.15,Math.min(1.0,s.interval||0.1));
 var goal=last.t-lag;
 var adv=dtWall*Math.max(0,s.rate);
 if(s.renderT<goal)adv+=(goal-s.renderT)*Math.min(1,dtWall);
 var cap=Math.max(goal,Math.min(last.t,s.renderT));
 s.renderT=Math.min(cap,s.renderT+adv);
 while(s.buf.length>2&&s.buf[1].t<=s.renderT)s.buf.shift();
 var a=s.buf[0],b=s.buf[1]||a;
 var span=b.t-a.t;
 var alpha=span>0?Math.min(1,Math.max(0,(s.renderT-a.t)/span)):0;
 obj.position.copy(a.pos).lerp(b.pos,alpha);
 obj.quaternion.copy(a.quat).slerp(b.quat,alpha);
}
if(typeof window!=='undefined')window.__poseSmooth240=_poseSmooth240;
function updateLaunch(dt){

 var L=lcSurf(); if(!L||!L.model||!L.importedPad||L.assetError)return;
 if(launchParams.get('cinematic')==='1'&&L.model&&!L.cinematicStarted){L.cinematicStarted=true;window.UniverseCinematic?.apply(THREE,renderer,worldScene,surfCache.earth,L).catch(e=>console.warn('Cinematic lighting unavailable',e));}





 if(L.model&&!L.continuous)UniverseContinuousEarth.attach(THREE,L,surfCache.earth,worldRoot).then(st=>{if(st?.group)worldAdd(st.group,'earth');}).catch(e=>console.warn('Continuous Earth unavailable',e));
 var st=launchState;
 var thrust=0, thrust2=0, smokeAmt=0;
 if(st&&!st.done){






  if(!st.mission&&window.UniverseFalcon&&(!st.surfacePreparing||st.t>=-2.2||performance.now()>(st.surfaceDeadlineMs||Infinity))){
   if(st.surfacePreparing&&!st._surfaceFallback232){st._surfaceFallback232=true;try{window.UniverseFlightRecorder?.event('surface-prepare-fallback232',{t:st.t,deadlineMs:st.surfaceDeadlineMs||null},true);}catch(e){}lcSetMsg('Surface data still preparing — launching on reference terrain and calm weather; measured surface joins for return.');}



   var sceneDown=Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z);
   var manualGuidance=lcVal('lcGuidance')==='manual';




   var _landDownRaw=lcVal('lcLandDown');
   var _heavy=st.vehicle==='falcon-heavy';
   lcReserveDefaultCorrection(null);




   var _id=st.identity||st;
   var _fuelPlan=lcFuelPlan(_id.declaredDragonFuel,_id.payloadKg,_id.missionDestination,_id.heatShield,_id.spacecraftId);
   var options={
     vehicle:_id.vehicle||'falcon9',
     landingSiteDownrangeM:document.getElementById('lcFreeLanding')?.checked?null:(_heavy&&!(_landDownRaw!==null&&String(_landDownRaw).trim()!==''))?0:lcNumInput('lcLandDown',sceneDown/1000)*1000,
     landingSiteRadiusM:8,
     surface:st.returnSurface,
     weather:qaMode?null:st.weatherPack?{enabled:true,eastMps:5,northMps:-2,jetEastMps:18,jetNorthMps:4,gustMps:1.5,densityVariation:.03,phaseRad:.7,archive:st.weatherPack,epochMs:S.clock.simMs}:{enabled:true,eastMps:0,northMps:0,jetEastMps:0,jetNorthMps:0,gustMps:0,densityVariation:0,phaseRad:0,archive:null,epochMs:S.clock.simMs},
     targetAltitudeM:lcNumInput('lcTargetAlt',200)*1000,
     targetInclinationDeg:lcNumInput('lcTargetInc',28.6084),
     spacecraftId:_id.spacecraftId,
     dragonFuelKg:_fuelPlan.fuelKg,dragonOnboardKg:_fuelPlan.onboardKg,dragonKitKg:_fuelPlan.kitKg,
     dragonMassKg:_fuelPlan.flownMassKg,
     retainUpperStage:!!(window.UniverseVehicles?.moonFlightArchitecture?.({vehicle:_id.vehicle||'falcon9',destination:_id.missionDestination,spacecraft:_id.spacecraftId,kitKg:_id.declaredDragonFuel||0})?.retainUpperStage),
     stage1ReserveKg:lcNumInput('lcReserve',30)*1000,
     guidance:manualGuidance?'manual':'autopilot',
     manualPitchDeg:manualGuidance?lcNumInput('lcPitch',0):null,
     manualThrottle:manualGuidance?lcNumInput('lcThrottle',100)/100:null
   };
   try{window.UniverseFlightRecorder?.event('launch-plan',{vehicle:options.vehicle,dragonMassKg:options.dragonMassKg,stage1ReserveKg:options.stage1ReserveKg,reserveExplicitThisSetup:!!st.reserveExplicitThisSetup,destination:_id.missionDestination},true);}catch(e){}
   st.moonArchitecture=options.retainUpperStage?'upper-stage-tli':(_id.missionDestination==='moon'?'dragon-alone':null);st._plan={vehicle:options.vehicle,dragonMassKg:options.dragonMassKg,reserveKg:options.stage1ReserveKg,targetAltM:options.targetAltitudeM,targetIncDeg:options.targetInclinationDeg,guidance:options.guidance,moonArchitecture:st.moonArchitecture,retainUpperStage:options.retainUpperStage};st.mission=!qaMode&&window.UniverseFlightWorker&&typeof Worker!=='undefined'?UniverseFlightWorker.create(options):UniverseFalcon.createMission(options);
   if(st.followCore&&st.followCore!=='centre'&&st.followCore!=='dragon')lcFlightCmd({controlBooster:st.followCore});
   if(st.escapeRequested){
    lcFlightCmd({abort:true,dragonEscape:true});
   }
   st.evSeen=0;st.acc=0}
  var launchStep=launchClockStep(dt),previousClock=st.t;
  st.t+=launchStep;
  var t=st.t;
  var setT=_lcSetT;
  var clk=t<0?('T−00:'+String(Math.ceil(-t)).padStart(2,'0')):(t>=3600?('T+'+Math.floor(t/3600)+':'+String(Math.floor(t%3600/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')):('T+'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')));
  setT('lcClock',clk);
  if(t<0){var _cc='T−'+Math.ceil(-t)+' s — terminal count'; if(st.countShown!==_cc){st.countShown=_cc; lcSetPhase(_cc);}}
  else if(st.mission){
   if(st.launchEpoch===null)st.launchEpoch=S.clock.simMs-Math.max(0,st.t)*1000;
   st.acc=Math.min(600,st.acc+Math.max(0,st.t-Math.max(0,previousClock)));
   var snap=st.snap||st.mission.snapshot();
   if(st.mission.advance){
    const wasSkipping=st.mission.skipping||st.workerSkip;st.mission.drain(next=>{snap=next;});
    if(wasSkipping){const jump=Math.max(0,snap.t-st.t);st.t+=jump;S.clock.simMs+=jump*1000;st.workerSkip=st.mission.skipping;}
    if(!st.mission.busy&&!st.mission.done){const n=st.mission.skipping?120:Math.min(coastWarpCap248(st)?120:12,Math.floor((st.acc+1e-9)/.1))  ;if(n>0){const sent=st.mission.advance(n);if(!st.mission.skipping&&!wasSkipping)st.acc=Math.max(0,st.acc-sent*.1);}}

    st.mission.drain(next=>{snap=next;});
   }else{let _sync229=coastWarpCap248(st)?120:12;while(st.acc>=0.1&&!st.mission.done&&_sync229-->0){snap=st.mission.step(0.1);st.acc-=0.1;}}
   st.snap=snap;lcSyncFlightState(st,snap);
   lcCueTick(snap,st.returnSnap||null);
   var evs=st.mission.events;
   while(st.evSeen<evs.length){var ev=evs[st.evSeen++];var tx=LC_EVENT_TEXT[ev.type];
    if(tx){lcSetPhase(tx[0]);lcSetMsg(tx[1]+' (T+'+Math.round(ev.t)+' s, '+(ev.altitude/1000).toFixed(1)+' km)')}
    if(ev.type==='seco-failed'||(ev.type==='seco'&&ev.orbitGood===false)){st.secoMissed=true;lcSetPhase('SECO failed — orbit insertion missed');lcSetMsg((ev.reason||'Second stage propellant exhausted short of the target orbit')+' Periapsis '+Math.round((ev.periapsisAltitude||0)/1000)+' km, apoapsis '+Math.round((ev.apoapsisAltitude||0)/1000)+' km. Physics decides what happens next.');}
    if(ev.type==='dragon-escape'){
     st.followCore='dragon';lcTrackS2=true;
     lcSetPhase('Dragon escape');
    }
    if(ev.type==='dragonsep')st.dragonSepT=ev.t;   if((ev.type==='seco'&&ev.orbitGood!==false)||ev.type==='dragonsep'){lcTrackS2=true;  if(ev.type==='seco'){if(typeof prebuildDestinationAtPadIdle==='function')prebuildDestinationAtPadIdle(); }}
    if(ev.type==='side-booster-separation'&&!st.sideSep){st.sideSep=true;lcThump(ev.type,ev.altitude,snap.downrangeM);


     var _grp=surfCache.earth;st.sideSepT=snap.t;st.sideOffset={};
     for(var _sid of ['side-left','side-right'])if(L.heavyAnchors&&L.heavyAnchors[_sid]){st.sideOffset[_sid]=L.heavyAnchors[_sid].position.clone().applyQuaternion(L.falcon.quaternion);attach98(_grp,L.heavyAnchors[_sid]);  }

     if(L.heavyStruts){[...L.heavyStruts.children].forEach(function(c){if(c.userData.stub&&c.userData.stub!=='centre'&&L.heavyAnchors[c.userData.stub])attach98(L.heavyAnchors[c.userData.stub],c);  });L.heavyStruts.userData.setAttached?.(false,0);}}
    if((ev.type==='sep'||ev.type==='dragon-escape')&&!st.sep){st.sep=true;lcThump(ev.type,ev.altitude,snap.downrangeM);




     if(typeof anticipatePreflight==='function')anticipatePreflight('separation');


     st.upperAnchor=L.s2.position.clone();
     var grp=surfCache.earth;attach98(grp,L.s1);attach98(grp,L.s2);

     if(L.heavyStruts)[...L.heavyStruts.children].forEach(function(c){if(c.userData.stub==='centre')attach98(L.s1,c);  });



     lcEnsureFollowCamera(st,true);}
    if(window.UniverseAudio&&UniverseAudio.EVENT_PEAK[ev.type]!==undefined&&ev.type!=='sep'&&ev.type!=='side-booster-separation'&&ev.type!=='centre-meco'&&ev.type!=='centre-separation'&&ev.type!=='dragon-escape'){
     const recovery=['touchdown','boostback','entryburn','landingburn'].includes(ev.type);
     const source=recovery?(snap.cores?.find(c=>c.id===ev.core)||snap.booster):snap;
     const separation=recovery?Math.hypot(snap.altitude-source.altitude,snap.downrangeM-source.downrangeM):0;
     lcThump(ev.type,ev.altitude,source.downrangeM,separation);
    }
    if(ev.type==='touchdown'){var _coreName=window.UniverseHeavy&&ev.core?UniverseHeavy.coreLabel(ev.core):'Booster';var _siteName=ev.core==='side-left'?'LZ-1':ev.core==='side-right'?'LZ-2':(st.vehicle==='falcon-heavy'?'the droneship':'the landing zone');if(!ev.core||ev.core==='centre')L.s1.userData.legs.forEach(function(lg){lg.visible=true});lcSetPhase(ev.success?(ev.contact?.targeted===false?_coreName+' low-speed contact — safety unverified':_coreName+' on '+_siteName+' — safety unverified'):_coreName+' touchdown — outside limits');lcSetMsg(_coreName+' · '+(ev.contact?.targeted===false?'Untargeted contact':'Landing error '+Math.abs(ev.downrangeErrorM).toFixed(2)+' m')+' · touchdown '+ev.touchdownSpeed.toFixed(2)+' m/s · '+(ev.contact?.terrainElevationM!=null?'coarse elevation '+Math.round(ev.contact.terrainElevationM)+' m':'reference sphere')+' · surface type and safety unverified'+(ev.contact?.stability?' · tilt '+ev.contact.stability.tiltDeg.toFixed(1)+'° · lateral '+ev.contact.stability.lateralSpeedMps.toFixed(1)+' m/s · '+ev.contact.stability.status:'')+(ev.contact?.footLoads?.legs?' · modeled peak leg load '+Math.round(Math.max(...ev.contact.footLoads.legs.map(x=>x.peakNormalLoadN))/1000)+' kN · '+ev.contact.footLoads.status:''));}
   }
   var b=snap.booster;
   if(b.contactMotion&&b.contact?.footLoads?.legs&&(b.contactMotion.active||!st.contactMotionReported)){
    const load=b.contact.footLoads,peak=Math.max(...load.legs.map(x=>x.peakNormalLoadN));
    lcSetMsg('Post-contact model '+load.elapsedS.toFixed(2)+' s · peak leg load '+Math.round(peak/1000)+' kN · '+load.status+' · survival unverified');
    if(!b.contactMotion.active)st.contactMotionReported=true;
   }
   thrust=st.sep?Math.max(0,Math.min(1,b.throttle||0)):Math.max(0,Math.min(1,snap.throttle||0));
   thrust2=st.sep?Math.max(0,Math.min(1,snap.throttle||0)):0;
   if(S.flight.physicalTransfer?.state?.propulsion?._tliBurning&&S.flight.physicalTransfer.state.propulsion.upperStage?.attached)thrust2=1;
   smokeAmt=Math.max(thrust,thrust2)*Math.max(0,0.8-snap.altitude/60000);




   var _as=st._audioSources||(st._audioSources=[]);_as.length=0;
   _as.push(_audioSource(st,0,'main',snap.actualThrustN||0,snap.altitude,snap.downrangeM,snap.q||0));
   _as[0].thrustN=snap.phase==='dragon-escape'?(snap.escape?.thrustN||0):_as[0].thrustN;
   if(snap.phase==='dragon-escape'){_as[0].cabinRefThrustN=568000;_as[0].cabinGainAtRef=.52;}
   _as[0].heatWm2=snap.thermal?.heatWm2||0;
   if(snap.failure&&!st.audioFault){lcThump('alarm',snap.altitude,snap.downrangeM,0,'earth',1,true);st.audioFault=true;}
   if(st.sideSep&&Array.isArray(snap.cores))for(var _ac of snap.cores)if(_ac.id!=='centre'){ var _at=window.UniverseSpine?UniverseSpine.assemblyThrustN(snap.components&&(_ac.id==='side-left'?snap.components.sideLeft:snap.components.sideRight)):null;_as.push(_audioSource(st,_as.length,_ac.id,_at!=null?_at:(_ac.throttle||0)*(_ac.enginesLit||0)*(window.UniverseSpine?UniverseSpine.CONSTANTS.merlinSeaLevelN:0),_ac.altitude,_ac.downrangeM,_ac.q||0,
    {separationM:Math.hypot(snap.altitude-_ac.altitude,snap.downrangeM-_ac.downrangeM),heatWm2:_ac.thermal?.heatWm2||0}));}
   if(st.sep){var _centreEngines=0;
    if(snap.cores)for(var _cc2 of snap.cores)if(_cc2.id==='centre'){_centreEngines=_cc2.enginesLit||0;break;}
    var _bt=window.UniverseSpine?UniverseSpine.assemblyThrustN(snap.components&&snap.components.centre):null;_as.push(_audioSource(st,_as.length,'booster',_bt!=null?_bt:(b.throttle||0)*_centreEngines*(window.UniverseSpine?UniverseSpine.CONSTANTS.merlinSeaLevelN:0),b.altitude,b.downrangeM,b.q||0,
     {separationM:Math.hypot(snap.altitude-b.altitude,snap.downrangeM-b.downrangeM),heatWm2:b.thermal?.heatWm2||0}));}
   if(st.sep)lcBoomCheck(st,'booster',b.speedRel,b.altitude,b.downrangeM,snap.t);
   if(st.sideSep&&Array.isArray(snap.cores))for(var _bc of snap.cores)if(_bc.id!=='centre')lcBoomCheck(st,_bc.id,_bc.speed,_bc.altitude,_bc.downrangeM,snap.t);
   if(!st.sep){
    lcScenePos(L,snap.altitude,snap.downrangeM,L.falcon.position);
    L.falcon.quaternion.setFromAxisAngle(L.axis,Math.PI/2-snap.pitchRad+(L.continuous?.ready?snap.downrangeM/UniverseContinuousEarth.R:0));
    _poseSmooth240(L.falcon,snap.t);
    st.trackPos.copy(L.falcon.position);st.trackPos.y+=30;
   }else{

    var _camMode=window.UniverseLaunchCam?.mode?.();
    if(_camMode==='booster')lcTrackS2=false;
    else if(_camMode&&_camMode!=='ground')lcTrackS2=true;
    lcSeparatedStagePose(L,st,snap,b);_poseSmooth240(L.s1,snap.t);_poseSmooth240(L.s2,snap.t);
    if(!snap.escape&&b.altitude<3000)for(var _lg of L.s1.userData.legs)_lg.visible=true;
    st.trackPos.copy(lcTrackS2?L.s2.position:L.s1.position);st.trackPos.y+=lcTrackS2?12:20;
   }




   var _heavy=st.vehicle==='falcon-heavy'&&Array.isArray(snap.cores);
   if(_heavy){
    var _hsd=worldCamera.position.distanceTo(L.falcon.position);  L.heavyStruts?.userData.setDetail?.(_hsd>800,_hsd>2500);L.heavyStruts?.userData.setFlex?.(snap.throttle||0,snap.t);
    lcDroneshipStation(L,snap);
    if(st.sideSep){
     L.heavyStruts?.userData.setAttached?.(false,Math.min(1,Math.max(0,(snap.t-(st.sideSepT||snap.t))/0.6)));
     for(var _core of snap.cores){
      if(_core.id==='centre')continue;
      var _anchor=L.heavyAnchors&&L.heavyAnchors[_core.id];if(!_anchor)continue;
      var _pad=L.heavyPads&&L.heavyPads[_core.landingSite.name];
      var _sitePos=_pad?(_lcSitePos||(_lcSitePos=new THREE.Vector3())).copy(_pad.position):null;if(_sitePos)_sitePos.y+=0.35;
      var _centre=null;for(var _cc3 of snap.cores)if(_cc3.id==='centre'){_centre=_cc3;break;}var _gap=_centre&&_core.position&&_centre.position?Math.hypot(_core.position[0]-_centre.position[0],_core.position[1]-_centre.position[1],_core.position[2]-_centre.position[2]):Infinity;lcCorePose(L,_core,_anchor,_sitePos,_core.landingSite.downrangeM,_gap,st.sideOffset&&st.sideOffset[_core.id],snap.t-(st.sideSepT||snap.t));
     }
    }



    if(st.sep&&lcTrackS2){
     st.trackPos.copy(L.s2.position);st.trackPos.y+=12;
    }else if(st.followCore==='side-left'||st.followCore==='side-right'){
     var _fa=L.heavyAnchors&&L.heavyAnchors[st.followCore];
     if(_fa){st.trackPos.copy(_fa.position);st.trackPos.y+=20;}
    }else if(st.followCore==='centre'&&st.sep){
     st.trackPos.copy(L.s1.position);st.trackPos.y+=20;
    }
   }
   var _focusCore=_heavy&&(st.followCore==='side-left'||st.followCore==='side-right')?snap.cores.find(function(c){return c.id===st.followCore}):null;
   var focus=_focusCore?{altitude:_focusCore.altitude,speedRel:_focusCore.speed,downrangeM:_focusCore.downrangeM}:(st.sep&&!lcTrackS2)?b:snap;
   setT('lcAlt',(Math.max(0,focus.physicalState?.altitudeM??focus.altitude)/1000).toFixed(1)+' km');
   setT('lcVel',compactNum(Math.round((focus.physicalState?.speedRelativeMps??focus.speedRel)*3.6))+' km/h');
   setT('lcDown',compactNum(Math.round(focus.downrangeM/1000))+' km');
   setT('lcFuel1',Math.round((b.propellantFraction!=null?b.propellantFraction:snap.propellant.stage1Fraction)*100)+'%');
   setT('lcFuel2',Math.round(snap.propellant.stage2Fraction*100)+'%');



   if(snap.deltaV){
    setT('lcDvRem',(snap.deltaV.remainingMps/1000).toFixed(2)+' km/s');
    setT('lcDvBudget',(snap.deltaV.budgetMps/1000).toFixed(2)+' km/s');
    var dvWarn=lcEl('lcDvWarn');
    if(dvWarn){var _warn=snap.warnings.join(' ');if(dvWarn.textContent!==_warn)dvWarn.textContent=_warn;}
   }
   var bar=lcEl('launchBar');
   if(bar){var _bw='scaleX('+(Math.max(0,Math.min(1,(t+10)/610))).toFixed(3)+')';if(bar.style.transform!==_bw)bar.style.transform=_bw;}
   if(st.mission.done){st.done=true;





    var _coreName=st.vehicle==='falcon-heavy'?'Centre booster':'Booster';
    var _coreOutcome=b.phase==='landed'?_coreName+' down — low-speed contact, safety unverified':b.phase==='crashed'?_coreName+' crashed':'Mission ended — '+b.phase;
    lcSetPhase(snap.aborted&&snap.phase==='dragon-coast'&&!snap.escape?'Dragon return — deorbit armed':snap.aborted?'Mission aborted':snap.phase==='crashed'?(st.secoMissed||snap.seco?.success===false?'Spacecraft crashed — orbit insertion missed':'Spacecraft crashed'):snap.phase==='dragon-coast'?_coreOutcome+' · Dragon continues':b.phase==='landed'?'Mission complete — low-speed contact, safety unverified':'Mission ended — '+b.phase);
    setT('lcAlt',(Math.max(0,snap.altitude)/1000).toFixed(1)+' km');


    if(!st.previewShown){st.previewShown=true;setTimeout(()=>{if(launchState===st)lcReturnPreview();},300);}
    if(lcSeparationHandoffReady(st,snap)){


     queueMicrotask(()=>{if(launchState===st&&S.flight.launchActive)lcContinueDragon(st);});
    }}
  }
  if(!st.handedOff&&!st.handoffStaging&&lcSeparationHandoffReady(st,st.snap)&&performance.now()-(st._handoffQueuedAt||0)>2000){st._handoffQueuedAt=performance.now();st._handoffAttempts=(st._handoffAttempts||0)+1;queueMicrotask(()=>{if(launchState===st&&S.flight.launchActive)lcContinueDragon(st);});}
  if(st.snap?.escape&&st.snap.phase==='dragon-coast'&&!st.returnMission&&!st.returnPreparing&&!st._escapeReturnStarted){st._escapeReturnStarted=true;lcSetPhase('Dragon escape · recovery');lcSetMsg('Abort recovery — capsule ballistic, drogues and mains deploy automatically by altitude/speed. Booster and upper stage fall separately.');queueMicrotask(()=>{if(launchState===st&&S.flight.launchActive)lcEl('lcDragonReturn')?.click();});}
  if(!S.flight.physicalTransfer)lcAudioFrame(st,st._audioSources||_EMPTY_SOURCES,t);
  if(t>-2)lcGroundAutoTrack(st);
  } else if(st&&st.done){thrust=0;



 if(st.snap?.phase==='dragon-coast'&&!st.handedOff&&!st.returnMission){



  if(st._doneT0==null)st._doneT0=st.t;
  st.t=Math.min(st.t+launchClockStep(dt),Math.max(st._doneT0+10,(lcDragonSepEpoch(st,st.snap)??-Infinity)+30));
  launchTelemetry.clock='T+'+String(Math.floor(st.t/60)).padStart(2,'0')+':'+String(Math.floor(st.t%60)).padStart(2,'0');
  if(!st.handoffStaging&&lcSeparationHandoffReady(st,st.snap)&&performance.now()-(st._handoffQueuedAt||0)>2000){st._handoffQueuedAt=performance.now();st._handoffAttempts=(st._handoffAttempts||0)+1;queueMicrotask(()=>{if(launchState===st&&S.flight.launchActive)lcContinueDragon(st);});}
 }
 if(!st.returnMission&&!S.flight.physicalTransfer)lcAudioFrame(st,_EMPTY_SOURCES,st.t);
 if(st.returnMission){
  if(st.snap?.escape&&st.mission&&!st.mission.done){st._escAcc=(st._escAcc||0)+launchClockStep(dt);const _escSteps=Math.min(26,Math.floor(st._escAcc/.1))    ;if(_escSteps>0){lcMissionAdvance(st,_escSteps*.1);st._escAcc-=_escSteps*.1;}if(st.sep&&st.snap?.booster)lcSeparatedStagePose(L,st,st.snap,st.snap.booster);}
  const value=_lcValue;
  const rate=UniverseSpeed.get();
  st.returnMission.controls({bank:Number(value('lcEntryBank')),chuteMode:value('lcChuteMode'),burnEnabled:lcEl('lcReturnBurn')?.checked!==false});
  st.returnAcc=(st.returnAcc||0)+launchClockStep(dt);let budget=st.snap?.escape?13:3;
  if(st.returnMission.advance){
   const m=st.returnMission,skipping=st.returnWorkerSkip||m.skipping,previous=st.returnSnap.t;
   m.drain(next=>{st.returnSnap=next;});
   if(skipping){S.clock.simMs+=Math.max(0,st.returnSnap.t-previous)*1000;st.returnWorkerSkip=m.skipping;}
   if(!m.busy&&!m.done){const n=m.skipping?120:Math.min(st.snap?.escape?13:3,Math.floor((st.returnAcc+1e-9)/.2))     ;if(n>0){const sent=m.advance(n);if(!skipping&&!m.skipping)st.returnAcc=Math.max(0,st.returnAcc-sent*.2);}}
   m.drain(next=>{const last=st.returnSnap.t;st.returnSnap=next;if(skipping)S.clock.simMs+=Math.max(0,next.t-last)*1000;});
  }else while(st.returnAcc>=.2&&!st.returnMission.done&&budget-->0){st.returnSnap=st.returnMission.step(.2);st.returnAcc-=.2;}
  const rs=st.returnSnap;L.s2.visible=true;




  try{const _sun=lcSunAtSite(S.clock.simMs,LC_CAPE.latDeg,LC_CAPE.lonDeg);
   if(_sun){rs.sunDotUp=Math.sin(_sun.elevDeg*D2R);
    rs.daylight01=Math.max(0,Math.min(1,(_sun.elevDeg+2)/17));}
   const _ml303=lcMoonLight303(S.clock.simMs);
   if(_ml303){rs.moonDotUp=_ml303.moonDotUp;rs.moonIllum=_ml303.moonIllum;
    window.__splashLight303=_ml303;}}catch(e){}
  let visualDown=rs.downrangeM,visualCross=rs.position?.[2]||0,visualAlt=rs.altitude,visualImmersion=rs.waterMotion?.finalDepthBelowContactM??rs.waterMotion?.finalImmersionM??0,visualTiltE=rs.waterMotion?.rotation?.tiltEastRad||0,visualTiltN=rs.waterMotion?.rotation?.tiltNorthRad||0,visualWaterE=rs.waterMotion?.eastDisplacementM||0,visualWaterN=rs.waterMotion?.northDisplacementM||0,visualWaterT=rs.waterMotion?.elapsedS||0;
  if(rs.waterMotion&&!qaMode&&window.UniverseRuntime?.createPoseSmoother){
   st.waterPoseSmoother??=UniverseRuntime.createPoseSmoother();
   const _sampleIn=st._waterSampleIn||(st._waterSampleIn=[0,0,0,0,0,0,0,0,0]);
   _sampleIn[0]=visualDown;_sampleIn[1]=visualCross;_sampleIn[2]=visualAlt;
   _sampleIn[3]=visualImmersion;_sampleIn[4]=visualTiltE;_sampleIn[5]=visualTiltN;
   _sampleIn[6]=visualWaterE;_sampleIn[7]=visualWaterN;_sampleIn[8]=visualWaterT;
   const values=st.waterPoseSmoother.sample(_sampleIn,rs.t,S.clock.paused?0:dt,rate,!!st.returnWorkerSkip);
   if(values)[visualDown,visualCross,visualAlt,visualImmersion,visualTiltE,visualTiltN,visualWaterE,visualWaterN,visualWaterT]=values;
  }







  if(!Number.isFinite(st._returnEpoch284))st._returnEpoch284=Math.max(0,(Number.isFinite(st.snap?.t)?st.snap.t:0)-rs.t);
  const returnEpoch=st._returnEpoch284;st.t=returnEpoch+rs.t;
  const frame=!st.snap?.escape&&L.continuous?.ready?UniverseContinuousEarth.returnFrame(rs.position,returnEpoch+rs.t,rs.referenceElevationM??0):null;
  if(frame)L.s2.position.set(L.continuous.origin.x+frame.position[0],L.continuous.origin.y+frame.position[1],L.continuous.origin.z+frame.position[2]);else lcScenePos(L,visualAlt,visualDown,L.s2.position);
  if(rs.waterMotion&&Number.isFinite(rs.contact?.downrangeM)){
   if(frame&&!st.waterContactFrame)st.waterContactFrame=UniverseContinuousEarth.returnFrame(rs.contact.positionM,returnEpoch+rs.t-rs.waterMotion.elapsedS,rs.referenceElevationM??0);
   lcUpdateWaterSurface(L,st,rs,visualWaterE,visualWaterN,visualWaterT,visualImmersion);
  }


  const crossrange=visualCross;if(!frame&&!rs.waterMotion&&L.axis)L.s2.position.addScaledVector(L.axis,900*Math.tanh(crossrange/300000));


  const lateral=rs.velocity?.[2]||0,horizontal=Math.sqrt(Math.max(0,rs.speedRel**2-rs.radialSpeed**2-lateral**2)),nose=(_lcNose||(_lcNose=new THREE.Vector3())).copy(L.dirH).multiplyScalar(-horizontal).addScaledVector(YAXIS,-rs.radialSpeed);if(L.axis)nose.addScaledVector(L.axis,-lateral);
  if(frame){
   if(rs.waterMotion&&st.waterContactFrame){
    const f=st.waterContactFrame;if(!_lcEast)_lcEast=new THREE.Vector3();nose.set(f.up[0],f.up[1],f.up[2]).addScaledVector(_lcEast.set(f.east[0],f.east[1],f.east[2]),Math.tan(Math.max(-.35,Math.min(.35,visualTiltE)))).addScaledVector(_lcEast.set(f.north[0],f.north[1],f.north[2]),Math.tan(Math.max(-.35,Math.min(.35,visualTiltN))));
   }else{
    const p=rs.position,v=rs.velocity,W=7.292115e-5;const relative=rs.relativeVelocityMps||[v[0]+W*p[1],v[1]-W*p[0],v[2]];
    nose.set(...frame.vector(relative)).negate();if(nose.lengthSq()<1)nose.set(...frame.up);
   }
  }else if(rs.waterMotion){nose.copy(YAXIS).addScaledVector(L.dirH,Math.tan(Math.max(-.35,Math.min(.35,visualTiltE)))).addScaledVector(L.axis,Math.tan(Math.max(-.35,Math.min(.35,visualTiltN))));}else if(nose.lengthSq()<1)nose.copy(YAXIS);
  nose.normalize();
  L.s2.quaternion.setFromUnitVectors(YAXIS,nose);L.s2.quaternion.multiply((_lcQuat||(_lcQuat=new THREE.Quaternion())).setFromAxisAngle(YAXIS,(rs.waterMotion?0:rs.bank)*Math.PI/180));st.trackPos.copy(L.s2.position);
   lcGroundAutoTrack(st);
  const _domNow=performance.now(),_domDue=_domNow-(st._returnDomAt||0)>=250||st.returnPhaseShown!==rs.phase;if(_domDue)st._returnDomAt=_domNow;
  _lcDomDue=_domDue;const set=_lcSetDom;





  _lcSetT('lcAlt',(rs.altitude/1000).toFixed(2)+' km');_lcSetT('lcVel',Math.round(rs.speedRel*3.6).toLocaleString('en-US')+' km/h');_lcSetT('lcDown',Math.round(rs.downrangeM/1000)+' km');




  _lcSetT('lcClock',st.t>=3600?('T+'+Math.floor(st.t/3600)+':'+String(Math.floor(st.t%3600/60)).padStart(2,'0')+':'+String(Math.floor(st.t%60)).padStart(2,'0')):('T+'+String(Math.floor(st.t/60)).padStart(2,'0')+':'+String(Math.floor(st.t%60)).padStart(2,'0')));
  try{window.__abort286={rsT:+rs.t.toFixed(1),missionT:+st.t.toFixed(1),phase:rs.phase,altM:Math.round(rs.altitude),downM:Math.round(rs.downrangeM),crossM:Math.round(rs.position?.[2]||0),s2:L.s2.position.toArray().map(v=>Math.round(v)),track:st.trackPos.toArray().map(v=>Math.round(v)),mainFrac:+(rs.mainFraction||0).toFixed(2),drogueFrac:+(rs.drogueFraction||0).toFixed(2),collapse:+(rs.canopyCollapse||0).toFixed(2),contactAgeS:+(rs.contactAgeS||0).toFixed(1)};}catch(e){}
  if(st.returnPhaseShown!==rs.phase){st.returnPhaseShown=rs.phase;lcSetPhase(st.snap?.escape?('Dragon escape · '+rs.phase):('Dragon return · '+rs.phase));}
  const status=!_domDue?'':(rs.propulsion?'Fuel '+rs.propulsion.fuelKg.toFixed(1)+' kg · ':'')+(Number.isFinite(rs.clearanceM)?'Surface clearance '+(rs.clearanceM/1000).toFixed(2)+' km · ':'')+(rs.speedRel/1000).toFixed(2)+(rs.waterMotion?' km/s ground-relative · ':' km/s air-relative · ')+Math.round(rs.heatWm2/1000)+' kW/m² · '+(rs.heatLoadJm2/1e6).toFixed(1)+' MJ/m² · '+Math.round(rs.temperatureK-273.15)+' °C proxy · '+rs.g.toFixed(2)+' g · stain '+Math.round(rs.stain*100)+'% · sim shield '+Math.round(rs.shieldRemaining*100)+'% · chutes '+rs.chuteStatus;
  const geo=_domDue?rs.contact?.projectedGeography:null;const surfaceLabel=!_domDue?'':rs.contact?' · '+(geo?'Projected '+geo.latitudeDeg.toFixed(3)+'°, '+geo.longitudeDeg.toFixed(3)+'° · ':'')+(rs.contact.terrainElevationM===null?'reference sphere; no terrain sample':'coarse elevation '+Math.round(rs.contact.terrainElevationM)+' m')+' · '+(rs.contact.surfaceClass?.kind||'unknown surface')+' · safety unverified'+(rs.contact.waterEntry?' · modeled peak water force '+Math.round(rs.contact.waterEntry.peakWaterForceN/1000)+' kN':'' ):'';
  set('lcReturnStatus',status+surfaceLabel+((rs.weather?.source==='synthetic weather'||rs.weather?.source==='archived forecast profile'||rs.weather?.source==='archived radiosonde profile')?' · '+rs.weather.source+' wind '+Math.hypot(rs.weather.eastMps,rs.weather.northMps).toFixed(1)+' m/s · density ×'+rs.weather.densityMultiplier.toFixed(3):'')+(rs.waterMotion?' · immersion '+rs.waterMotion.finalImmersionM.toFixed(2)+' m · water drift '+rs.waterMotion.horizontalDisplacementM.toFixed(2)+' m · '+rs.waterMotion.status+(rs.waterMotion.ocean?' · synthetic sea Δh '+rs.waterMotion.ocean.heightM.toFixed(2)+' m · current '+Math.hypot(rs.waterMotion.ocean.currentEastMps,rs.waterMotion.ocean.currentNorthMps).toFixed(2)+' m/s':'')+(rs.waterMotion.flotation?.equilibriumDraftM!=null?' · modeled draft '+rs.waterMotion.flotation.equilibriumDraftM.toFixed(2)+' m · modeled GM '+rs.waterMotion.flotation.metacentricHeightM.toFixed(2)+' m':' · no modeled positive freeboard equilibrium'):'')); if(st.returnPhaseShown!==rs.phase){st.returnPhaseShown=rs.phase; lcSetPhase('Return — '+rs.phase);} if(_domDue)lcSetMsg(status+(rs.failure?' · '+rs.failure:'')+' · '+rate+'× playback');
  const request=_domDue?lcEl('lcChuteRequest'):null;if(request)request.disabled=rs.done||!!rs.failure||rs.mainFraction>0;
  _capsuleAudio[0]=_audioSource(st,0,'capsule',rs.propulsion?rs.propulsion.actualThrustN||0:0,rs.altitude,rs.downrangeM||0,rs.q||0,
   {heatWm2:rs.heatWm2||0,cabinRefThrustN:1600,water:rs.contact?.waterEntry ? .65+.25*Math.sin(rs.t*1.9) : 0});
  lcCapsuleEvents(st,rs.propulsion,_capsuleAudio[0],rs.failure);
  if(rs.trunkJettisoned&&!st._heardTrunk){st._heardTrunk=true;lcThump('trunk-sep',rs.altitude,rs.downrangeM||0);}
  lcAudioFrame(st,rs.done&&!rs.contact?.waterEntry?_EMPTY_SOURCES:_capsuleAudio,rs.t);
  lcBoomCheck(st,'capsule',rs.speedRel,rs.altitude,rs.downrangeM||0,rs.t);
  st._returnEvSeen=st._returnEvSeen||0;
  if(Array.isArray(rs.events))while(st._returnEvSeen<rs.events.length){var _rev=rs.events[st._returnEvSeen++];if(['deorbit','entry','deorbit-burn-complete'].includes(_rev.type)||_rev.type==='drogue'||_rev.type==='main'||_rev.type==='parachute-failure'||_rev.type==='thermal-breakup'||_rev.type==='structural-breakup'||_rev.type==='impact-destruction')lcThump(_rev.type,_rev.altitude,0);}
  if(rs.contact&&!st._splashHeard){st._splashHeard=true;lcThump(rs.contact.waterEntry?'splashdown':'touchdown',0,0,0,'earth',Math.abs(rs.contact.verticalMps??rs.contact.speedMps??8)/8);}
  lcCueTick(null,rs);
 }
 }
 var ph=lcEl('lcPhase');if(ph&&ph.textContent)launchTelemetry.phase=ph.textContent;
 renderLaunchTelemetry();
 var ft=st?st.t:0;





 var snapLive=st?st.snap:null;
 var bPhase=(st&&st.sep&&snapLive&&snapLive.booster)?snapLive.booster.phase:null;
 var bAlt=(st&&st.sep&&snapLive&&snapLive.booster)?snapLive.booster.altitude:(snapLive?snapLive.altitude:0);
 var s2Alt=snapLive?snapLive.altitude:0;
 var bEng=window.UniverseFlame?UniverseFlame.enginesForBoosterPhase(bPhase):9;






 var heavyPlan=(st&&st.vehicle==='falcon-heavy'&&snapLive&&window.UniverseHeavy)?UniverseHeavy.plumePlan(snapLive):null;








 var _lcPlumeDrive=function(summary,altM){
  if(!summary||!window.UniversePlumes)return null;
  var set=UniversePlumes.firingSet(summary,{altitudeM:altM});
  var ids=[],enginePlumes=[];
  for(var _f of set.firing){
   var _idx=_f.id==='mvac'?0:(parseInt(String(_f.id).replace('merlin-',''),10)-1);
   if(_idx>=0&&_idx<9){ids.push(_idx);enginePlumes[_idx]=_f.plume;}
  }
  var ventJets=[];
  for(var _c of (summary.components||[])){
   if(!(_c.leakKgS>0)||_c.destroyed)continue;
   var _vs=UniversePlumes.ventState(_c,{altitudeM:altM});
   if(!_vs)continue;
   var _y=_c.id==='tank'?22:_c.id==='feed'?6:_c.id==='octaweb'?1:10;
   ventJets.push({x:1.85,y:_y,z:0,dir:[1,.15,0],state:_vs});
  }
  return {throttle:set.throttle,engines:set.engines,thrustN:set.thrustN,
   mdotKgS:set.mdotKgS,activeNozzleIds:ids,enginePlumes:enginePlumes,
   ventJets:ventJets};
 };
 var _driveCentre=_lcPlumeDrive(snapLive?.components?.centre,bAlt);
 var _driveStage2=_lcPlumeDrive(snapLive?.components?.stage2,s2Alt);
 var _driveSideLeft=_lcPlumeDrive(snapLive?.components?.sideLeft,heavyPlan?.cores?.['side-left']?.altitudeM??bAlt);
 var _driveSideRight=_lcPlumeDrive(snapLive?.components?.sideRight,heavyPlan?.cores?.['side-right']?.altitudeM??bAlt);
 var flameProf1=window.UniverseFlame?UniverseFlame.flameProfile(_driveCentre?{throttle:_driveCentre.throttle,engines:_driveCentre.engines,activeNozzleIds:_driveCentre.activeNozzleIds,enginePlumes:_driveCentre.enginePlumes,ventJets:_driveCentre.ventJets,altitudeM:bAlt,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0,gimbalDeg:snapLive?.boosterAttitude?.gimbalDeg||0,speedRelMps:(st&&st.sep?snapLive?.booster?.speedRel:snapLive?.speedRel)||0,seed:1}:heavyPlan&&heavyPlan.cores.centre?{throttle:heavyPlan.cores.centre.throttle,engines:heavyPlan.cores.centre.engines,altitudeM:heavyPlan.cores.centre.altitudeM,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0,gimbalDeg:snapLive?.boosterAttitude?.gimbalDeg||0,speedRelMps:(st&&st.sep?snapLive?.booster?.speedRel:snapLive?.speedRel)||0,seed:1}:{throttle:thrust,engines:st&&st.sep?bEng:9,altitudeM:bAlt,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0,gimbalDeg:snapLive?.boosterAttitude?.gimbalDeg||0,speedRelMps:(st&&st.sep?snapLive?.booster?.speedRel:snapLive?.speedRel)||0,seed:1}):{visible:false,lengthM:0,widthM:0};
 var flameProf2=window.UniverseFlame?UniverseFlame.flameProfile(_driveStage2?{throttle:_driveStage2.throttle,engines:_driveStage2.engines,activeNozzleIds:_driveStage2.activeNozzleIds,enginePlumes:_driveStage2.enginePlumes,ventJets:_driveStage2.ventJets,altitudeM:s2Alt,stage:'s2'}:heavyPlan?{throttle:heavyPlan.upper.throttle,engines:heavyPlan.upper.engines,altitudeM:s2Alt,stage:'s2'}:{throttle:thrust2,engines:1,altitudeM:s2Alt,stage:'s2'}):{visible:false,lengthM:0,widthM:0};
 if(window.UniverseFlame&&S.flight.physicalTransfer?.state?.propulsion?._tliBurning&&S.flight.physicalTransfer.state.propulsion.upperStage?.attached)flameProf2=UniverseFlame.flameProfile({throttle:1,engines:1,altitudeM:Math.max(s2Alt,200000),stage:'s2'});
 window.__UniverseActiveJets=(_driveCentre?_driveCentre.engines:0)+(_driveSideLeft?_driveSideLeft.engines:0)+(_driveSideRight?_driveSideRight.engines:0)||(heavyPlan?heavyPlan.totalMerlinPlumes:(flameProf1.visible?flameProf1.engines:0));
 if(L.flame){
  if(L.flame.userData.isFlamePlume&&window.UniverseFlame)UniverseFlame.updatePlume(L.flame,flameProf1,ft);
  else L.flame.visible=false;
 }
 if(L.flame2){
  if(L.flame2.userData.isFlamePlume&&window.UniverseFlame)UniverseFlame.updatePlume(L.flame2,flameProf2,ft);
  else L.flame2.visible=false;
 }
 if(heavyPlan&&window.UniverseFlame){
  for(var _sid2 of ['side-left','side-right']){
   var _sideFlame=L.heavyFlames&&L.heavyFlames[_sid2],_sidePlan=heavyPlan.cores[_sid2];
   if(_sideFlame&&_sidePlan){
    var _sideDrive=_sid2==='side-left'?_driveSideLeft:_driveSideRight;if(_sideFlame.userData.isFlamePlume)UniverseFlame.updatePlume(_sideFlame,UniverseFlame.flameProfile(_sideDrive?{throttle:_sideDrive.throttle,engines:_sideDrive.engines,activeNozzleIds:_sideDrive.activeNozzleIds,enginePlumes:_sideDrive.enginePlumes,ventJets:_sideDrive.ventJets,altitudeM:_sidePlan.altitudeM,speedRelMps:_sidePlan.speedRelMps||0,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0,seed:_sid2==='side-left'?2:3}:{throttle:_sidePlan.throttle,engines:_sidePlan.engines,altitudeM:_sidePlan.altitudeM,speedRelMps:_sidePlan.speedRelMps||0,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0,seed:_sid2==='side-left'?2:3}),ft);
    else _sideFlame.visible=false;
   }
  }
 }

 if(window.UniverseSmokeWater){








  var simStep=L._smokeT266==null||ft<L._smokeT266?0:Math.min(30,ft-L._smokeT266);
  L._smokeT266=ft;
  var vapor=Number(lcEl('lcVapor').value);
  var _spineThrust=_driveCentre?_driveCentre.throttle:thrust;
  var _spineThrustN=(_driveCentre?_driveCentre.thrustN:0)+(_driveSideLeft?_driveSideLeft.thrustN:0)+(_driveSideRight?_driveSideRight.thrustN:0);
  var padThrust=st&&st.t>=0&&!st.sep&&!st.done&&flameProf1.visible&&bAlt<80?_spineThrust:0;
  var smokeThrust=st&&st.t>=0&&!st.sep&&!st.done&&flameProf1.visible&&bAlt<600?_spineThrust:0;
  var _padEngines=_driveCentre?(_driveCentre.engines+(_driveSideLeft?_driveSideLeft.engines:0)+(_driveSideRight?_driveSideRight.engines:0)):(heavyPlan?heavyPlan.totalMerlinPlumes:9);   var _smokeSunAlt=surfCache.earth?.userData.sky?.sunAlt??45;
  if(L.smokeCloud)UniverseSmokeWater.updateSmokeCloud(L.smokeCloud,UniverseSmokeWater.smokeProfile({throttle:smokeThrust,engines:st&&st.sep?0:_padEngines,thrustN:_spineThrustN,altitudeM:bAlt,flameLengthM:flameProf1.lengthM,flameWidthM:flameProf1.widthM,vapor:vapor,sunAltDeg:_smokeSunAlt,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0}),ft,simStep,L.padPos);
  if(L.smokeCloudLZ)UniverseSmokeWater.updateSmokeCloud(L.smokeCloudLZ,UniverseSmokeWater.smokeProfile({throttle:(st&&st.sep&&bPhase==='landingburn'&&bAlt<80&&flameProf1.visible)?thrust:0,engines:(st&&st.sep)?bEng:0,altitudeM:bAlt,flameLengthM:flameProf1.lengthM,flameWidthM:flameProf1.widthM,vapor:vapor,sunAltDeg:_smokeSunAlt,windEastMps:snapLive?.weather?.eastMps||0,windNorthMps:snapLive?.weather?.northMps||0,dust:true}),ft,simStep,L.lzPos);
  if(L.heavyDust&&snapLive?.cores)for(var _core of snapLive.cores){var _site=_core.landingSite?.name;var _cloud=_site&&L.heavyDust[_site];if(!_cloud)continue;var _origin=_site==='droneship'?L.heavyDroneship?.position:L.heavyPads?.[_site]?.position;if(!_origin)continue;UniverseSmokeWater.updateSmokeCloud(_cloud,UniverseSmokeWater.smokeProfile({throttle:(_core.phase==='landingburn'&&_core.altitude<80)?_core.throttle:0,engines:_core.enginesLit||0,altitudeM:_core.altitude,flameLengthM:flameProf1.lengthM,flameWidthM:flameProf1.widthM,vapor:vapor,sunAltDeg:_smokeSunAlt,windEastMps:snapLive?.weather?.eastMps||0,windNorthMps:snapLive?.weather?.northMps||0,dust:true}),ft,simStep,_origin);}
  if(L.deluge)UniverseSmokeWater.updateDeluge(L.deluge,UniverseSmokeWater.waterProfile({throttle:padThrust,engines:st&&st.sep?0:_padEngines,thrustN:_spineThrustN,altitudeM:bAlt,flameLengthM:flameProf1.lengthM,windEastMps:st?.snap?.weather?.eastMps||0,windNorthMps:st?.snap?.weather?.northMps||0}),ft,simStep,{x:L.padPos.x,y:L.groundDatum!=null?L.groundDatum:L.padPos.y,z:L.padPos.z});
 }

 if(window.Lunx){worldCamera.userData.renderViewportHeight=renderer.domElement.height;worldCamera.userData.fullSceneryQuality=SETTINGS.quality!=='auto'&&SETTINGS.quality!=='performance';var fluidReady=Lunx.update(THREE,L,surfCache.earth,dt,st,thrust,thrust2,worldCamera);








  try{const _rs286=st?.returnSnap,_mode286=window.UniverseLaunchCam?.mode?.();
   if(_rs286&&_mode286==='dragon'&&L.s2&&((_rs286.drogueFraction||0)>0||(_rs286.mainFraction||0)>0||(_rs286.canopyCollapse||0)>0)){
    const _main286=(_rs286.mainFraction||0)>0||(_rs286.canopyCollapse||0)>0;
    const _collapse286=Math.max(0,Math.min(1,_rs286.canopyCollapse||0));





    const _geo304=window.UniverseRecovery?.extentOf?UniverseRecovery.extentOf(_rs286,4):null;
    const _top286=_geo304?.topM>0?_geo304.topM:(_main286?50:16)*(1-_collapse286*.8);
    const _extent286=_geo304?.extentRadiusM>0?_geo304.extentRadiusM:(_main286?36:9);
    const _up286=new THREE.Vector3(0,1,0).applyQuaternion(L.s2.quaternion).normalize();
    const _target286=L.s2.position.clone().addScaledVector(_up286,_top286*.42);
    const _off286=worldCamera.position.clone().sub(_target286);
    const _cur286=_off286.length()||17;_off286.normalize();
    const _need286=window.UniverseRecovery?.frameNeedM?UniverseRecovery.frameNeedM(_geo304?.count?_geo304:{count:_main286?4:2,extentRadiusM:_extent286,topM:_top286,collapse:_collapse286},{fovDeg:worldCamera.fov||60,aspect:worldCamera.aspect>0?worldCamera.aspect:1.78,upDotU:_up286.dot(_off286)}):Math.max(_extent286,_top286)*2.4;
    const _dist286=Math.max(_cur286,_need286);
    worldCamera.position.copy(_target286).addScaledVector(_off286,_dist286);
    lookAt98(worldCamera,_target286);
    window.__abort286Canopy={phase:_rs286.phase,main:_main286,topM:+_top286.toFixed(1),extentM:+_extent286.toFixed(1),collapse:+_collapse286.toFixed(2),needM:Math.round(_need286),distM:Math.round(_dist286),curM:Math.round(_cur286)};
   }}catch(e){}



 if(L.fxLandMesh&&L._fxLandWarmupMesh!==L.fxLandMesh){L._fxLandWarmupMesh=L.fxLandMesh;if(L.effectWarmup?.enqueue)L.effectWarmup.enqueue(warmupRegistry263(L,[L.fxLandMesh]));}if(L.continuous?.ready){
  const camModeNow=window.UniverseLaunchCam?.mode?.(),cabinView=window.UniverseLaunchCam?.CABIN_VIEWS?.includes(camModeNow);
  {const _h=L.continuous.tangentAltitude(worldCamera);L.continuous.updateAltitude(_h,S.clock.simMs,st?.snap?.altitude);L.continuous.tiles?.update?.(worldCamera);
   worldCamera.near=L.continuous.depthNear(_h,cabinView?.5:(()=>{ const _td=st?.trackPos?worldCamera.position.distanceTo(st.trackPos):undefined;if(camModeNow&&camModeNow!=='ground'){const _sd=window.UniverseLaunchCam?.sepDebug229?.();const _fd=_sd?.effDistM||_sd?.chosenDistM;if(Number.isFinite(_fd)&&_fd>0)return _td===undefined?_fd:Math.min(_td,_fd);}return _td;})());worldCamera.far=40000000;worldCamera.updateProjectionMatrix();
   if(L.lunxSky&&(L.continuous.clouds?.visible||_h>2000))L.lunxSky.visible=false;}


  L.continuous.localWeatherClouds?.hide();
 }else if((L.cinematicSky||L.cinematicSkyReleased192)&&L.lunxSky){L.lunxSky.visible=false;}  updateLaunchAltSky(L,st);if(fluidReady)return;
}
 var vapor=Number(lcEl('lcVapor').value);smokeAmt=st&&st.t>=0&&!st.done&&flameProf1.visible&&!L.smokeCloud?Math.min(1,smokeAmt*vapor):0;
 for(var _sm of L.smoke){_sm.visible=smokeAmt>0.03;if(_sm.visible){_sm.material.opacity=Math.min(0.55,smokeAmt*0.6);var u=_sm.userData;u.r+=dt*9;if(u.r>30)u.r=4;var bx=(st&&st.sep)?L.lzPos.x:L.padPos.x,bz=(st&&st.sep)?L.lzPos.z:L.padPos.z,by=(st&&st.sep)?L.lzPos.y:L.padPos.y;_sm.position.x=bx+Math.cos(u.a)*u.r;_sm.position.z=bz+Math.sin(u.a)*u.r;_sm.position.y=by+0.6+(u.r-4)*.65+Math.sin(u.a*3)*0.5;_sm.scale.setScalar(5+u.r*1.1)}else _sm.material.opacity=0;}
}


function syncImportedFoundation(L){L.siteLodRevision=(L.siteLodRevision||0)+1;const old=L.padDeckY??L.importedPad.position.y;const p=L.importedPad;const next=p.position.y+(p.userData.deckOffset||0)*p.scale.x/p.userData.baseScale;const delta=next-old;L.padDeckY=next;if(L.lunxRoot){L.lunxRoot.position.y+=delta;L.padPos.y+=delta;L.falcon.position.y+=delta;updateMatrixWorld98(L.lunxRoot,true);L.model?.update(null);}}
lcBind('lcPadScale','oninput',function(){var L=lcSurf();if(L&&L.importedPad&&!launchState){L.importedPad.scale.setScalar(L.importedPad.userData.baseScale*Number(this.value)/75);syncImportedFoundation(L);}});
lcBind('lcPadOffset','oninput',function(){var L=lcSurf();if(L&&L.importedPad&&!launchState){L.importedPad.position.y=L.importedPad.userData.baseY+Number(this.value);syncImportedFoundation(L);}});
lcBind('lcClip','onchange',function(){var L=lcSurf();if(L&&L.model&&!launchState)L.model.preview(this.value);});
lcBind('lcPadAsset','onchange',async function(){if(!qaMode){this.value='';return;}var L=lcSurf(),file=this.files[0],s=document.getElementById('lcAssetStatus');if(!L||!file||launchState||L.assetLoading)return;try{await LunxAssets.pad(THREE,L,surfCache.earth,file);s.textContent='Local launchpad loaded';}catch(e){s.textContent='Pad import failed: '+e.message;}finally{this.value='';}});
lcBind('lcAsset','onchange',async function(){if(!qaMode){this.value='';return;}var L=lcSurf(),file=this.files[0],status=document.getElementById('lcAssetStatus');if(!L||!file||launchState){status.textContent='Load before ignition';return;}status.textContent='Loading…';var ignite=document.getElementById('lcIgnite');ignite.disabled=true;try{await window.loadLunxAsset(THREE,L,surfCache.earth,file);status.textContent='LUNX asset loaded';}catch(e){status.textContent='Model load failed: '+e.message;}finally{this.value='';ignite.disabled=false;}});







lcBind('lcDragonReturn','onclick',async function(){
 if(S.flight.physicalTransfer?.marsStage?.active||S.flight.physicalTransfer?.marsStagePending){lcSetMsg(physicalGuidanceLabel(S.flight.physicalTransfer));return;}const st=launchState;if(S.flight.physicalTransfer&&S.flight.physicalTransfer.state.propulsion){  if(S.flight.physicalTransfer.to==='earth'&&S.flight.physicalTransfer.state.propulsion.returnToEarth&&S.flight.physicalTransfer.state.propulsion.guidancePhase==='earth-entry'){lcSetMsg('Entry in progress — shield and parachutes follow physics.');return;}




  const pf=S.flight.physicalTransfer;pf.stop=null;pf._stopLocal=null;pf.parking=false;pf.coasting=false;pf.to='earth';   if(!(pf.state.propulsion.fuelKg>0))lcSetMsg('Dragon return commanded — no propellant left, physics decides: entry only if orbit decays into atmosphere.'); pf.state.propulsion.returnToEarth=true;const _gp=pf.state.propulsion.guidancePhase;pf.state.propulsion.guidancePhase=window.UniversePhysics?.returnPhaseFor?UniversePhysics.returnPhaseFor(_gp,pf.state.propulsion.destinationId||pf.requestedDestination):(!(_gp&&(_gp.startsWith('return-')||_gp==='earth-entry'))?(['lunar-orbit','arrival','lunar-circularise'].includes(_gp)?'return-wait':'return-deorbit'):_gp);  if(!pf.state.returnVehicle&&window.UniversePhysics?.beginEarthReturn){UniversePhysics.beginEarthReturn(pf.state,1,pf.state.propulsion.heatShield||'leo');pf.state.returnVehicle.massKg=pf.state.propulsion.dryKg+pf.state.propulsion.fuelKg;pf.state.returnVehicle.autoArmedEntry=false;}
  if(!pf.contactDem)loadGlobalDem('earth').then(d=>{if(S.flight.physicalTransfer===pf)pf.contactDem=d;});
  const bankCtl=document.getElementById('physicalBankCtl');if(bankCtl)bankCtl.style.display='flex';
  lcSetMsg(pf.state.propulsion.guidancePhase==='return-wait'?'Dragon return commanded — waiting for the Earth return window; trans-Earth injection at perilune. Entry, shield and parachutes follow physics.':pf.state.propulsion.guidancePhase==='return-transfer'?'Dragon return commanded — transfer abort armed: coast to apoapsis, return burn there, entry and parachutes follow physics.':pf.state.propulsion.guidancePhase==='return-mars'?'Dragon return commanded — Mars return armed: escape/window/cruise guidance to Earth entry. Physics decides.':'Dragon return commanded — deorbit burn armed in this space. Entry, shield and parachutes follow physics.');const _ch=lcEl('lcChuteRequest');if(_ch)_ch.disabled=false;return;}if(!st){lcSetMsg('No flight state to return from.');return;}if(!st.done&&!(st.snap?.escape&&st.snap?.phase==='dragon-coast')){ if(st.snap&&st.t>0&&['ascent-s2','ses-coast','orbit'].includes(st.snap.phase)){lcFlightCmd({abort:true,dragonReturn:true});window.__lcContinueArmed=true;lcSetMsg('Dragon return commanded — separating from stage 2. Entry, shield and parachutes follow physics.');}else if(st.snap&&st.t>0&&['ascent-s1','sep-coast'].includes(st.snap.phase)){lcFlightCmd({abort:true,dragonEscape:true});window.__lcContinueArmed=true;lcSetMsg('Dragon return commanded — abort escape from the stack. Entry, shield and parachutes follow physics.');  }else lcSetMsg('Still flying — Dragon return arms after stage separation.');return;}if(!window.UniverseReturnPreview){try{await new Promise((ok,bad)=>{var sc=document.createElement('script');sc.src=UniverseBuild.versionedUrl('universe-return-preview.js',location.href).href;sc.onload=ok;sc.onerror=bad;document.head.appendChild(sc);});}catch(e){}}var gate=window.UniverseReturnPreview?UniverseReturnPreview.assessReturnStart(st.snap,!!lcSurf()?.model,true):{canStart:!!(st.snap&&st.snap.position),warnings:[]};if(!gate.canStart){lcSetMsg(gate.warnings[0]||'No flight state to return from.');return;}if(st.returnMission||st.returnPreparing)return;st.returnPreparing=true;lcAudioStart();try{const options={profile:document.getElementById('lcEntryProfile').value,densityScale:Number(document.getElementById('lcEntryDensity').value),condition:document.getElementById('lcEntryCondition').value,weather:{enabled:true,eastMps:5,northMps:-2,jetEastMps:18,jetNorthMps:4,gustMps:1.5,densityVariation:.03,phaseRad:.7},ocean:{currentEastMps:.25,currentNorthMps:-.1,waves:[{amplitudeM:.35,periodS:8,headingRad:.5,phaseRad:1},{amplitudeM:.12,periodS:4.5,headingRad:1.6,phaseRad:2}]}};lcSetMsg('Loading measured Earth surface for return…');const [dem,weatherPack]=await Promise.all([loadGlobalDem('earth'),qaMode?Promise.resolve(null):lcLoadWeatherPack(S.clock.simMs)]);if(launchState!==st||!S.flight.launchActive)return;options.weather.archive=weatherPack;options.weather.epochMs=S.clock.simMs-(st.snap?.t||0)*1000;options.surface={frame:{latitudeDeg:28.6084,longitudeDeg:-80.6043},dem:dem?{width:dem.width,height:dem.height,heights:dem.heights,source:dem.source,spacingDegrees:dem.spacingDegrees,missingPolarCoverageBeyondDegrees:dem.missingPolarCoverageBeyondDegrees}:null};options.surface.referenceElevationM=UniverseDragonReturn.terrainAt(options.surface.dem,options.surface.frame)??0;st.returnOcean=options.ocean;
 const returnPlan=lcFuelPlan(st.declaredDragonFuel||0,st.payloadKg||12519,'earth',st.heatShield||'leo',st.spacecraftId);
 const initialReturn={...st.snap,propulsion:{...returnPlan,fuelKg:st.snap.escape?Math.max(0,st.snap.escape.fuelRemainingKg??st.snap.escape.fuelKg??0):returnPlan.fuelKg,onboardKg:st.snap.escape?Math.max(0,st.snap.escape.fuelRemainingKg??0):returnPlan.onboardKg,kitKg:st.snap.escape?0:returnPlan.kitKg,dryKg:st.snap.escape?Math.max(0,returnPlan.dryKg-(returnPlan.kitTankDryKg||0)):returnPlan.dryKg}};
 st.returnMission=!qaMode&&window.UniverseFlightWorker&&typeof Worker!=='undefined'?UniverseFlightWorker.create(options,{kind:'dragon',initial:initialReturn,solver:UniverseDragonReturn}):UniverseDragonReturn.create(initialReturn,options);for(const id of ['lcEntryProfile','lcEntryDensity','lcEntryCondition'])document.getElementById(id).disabled=true;document.getElementById('lcChuteRequest').disabled=false;st.returnSnap=st.returnMission.snapshot();st.returnAcc=0;lcTrackS2=true;if(st.snap?.escape)st.done=true;   lcSetMsg((gate.warnings.length?'Warning: '+gate.warnings.join('; ')+'. Proceeding anyway — physics decides. ':'')+'Return started — orbital state, dynamic heat and persistent surface damage. '+(dem?'Coarse elevation grid; projected geographic frame.':'Reference sphere only: terrain unavailable.')+' Simulation only.');}catch(e){lcSetMsg(e.message);}finally{st.returnPreparing=false;}});
lcBind('lcChuteRequest','onclick',function(){const pf=S.flight.physicalTransfer;if(pf?.state?.returnVehicle&&!pf.stop){const ok=UniversePhysics.commandDragonReturn(pf.state,'drogue');lcSetMsg(ok?'Chute deploy queued — drogues then mains fire when speed/pressure enter the envelope. Physics decides.':'Chute deploy not yet — descending flight required.');return;}launchState?.returnMission?.controls({deploy:true});});
lcBind('lcIgnite','onclick',function(){startLaunch();if(!launchState)return; this.textContent='🔥'; this.classList.add('flying'); this.setAttribute('aria-label','Flying — tap to restart'); this.title='Flying — tap to restart'});




lcBind('lcGuidance','onchange',function(){
 var manual=this.value==='manual';
 lcFlightCmd({guidance:this.value});


 var st=launchState;
 if(st&&st.snap&&st.snap.manual){
  var p=document.getElementById('lcPitch');
  if(p&&st.snap.manual.pitchDeg!=null)p.value=Math.round(st.snap.manual.pitchDeg);
  var th=document.getElementById('lcThrottle');
  if(th&&st.snap.manual.throttle!=null)th.value=Math.round(st.snap.manual.throttle*100);
 }
 lcSetMsg(manual?'Manual guidance — pitch and throttle are yours. The physics decides the outcome.':'Autopilot guidance — pitch programme, Max-Q bucket and velocity targeting.');
});
lcBind('lcThrottle','oninput',function(){
 if(lcVal('lcGuidance')==='manual')lcFlightCmd({throttle:Number(this.value)/100});
 else lcFlightCmd({throttleOverride:Number(this.value)/100});
});
lcBind('lcPitch','oninput',function(){lcFlightCmd({pitchDeg:Number(this.value)})});
lcBind('lcStageBtn','onclick',function(){if(document.body.classList.contains('mission-orbit')){lcSetMsg('Staging is complete — Dragon is in orbit. Use Change destination or Dragon return.');return;}  const _st=launchState,_ph=_st?.snap?.phase;if(!_st||!_st.mission||_ph==='prelaunch'){lcSetMsg('Staging arms after liftoff — nothing to separate on the pad.');return;}if(_ph==='dragon-coast'){lcSetMsg('Dragon already separated — use Change destination or Dragon return.');return;}lcFlightCmd({stage:true});lcSetMsg(_ph==='sep-coast'?'Manual staging commanded — stage separation now.':_ph==='ses-coast'?'Manual staging commanded — stage 2 ignition now.':_ph==='ascent-s2'?'Manual staging commanded — SECO now, Dragon separation follows.':_ph==='orbit'?'Manual staging commanded — Dragon separation now.':_st.vehicle==='falcon-heavy'&&!_st.sideSep?'Manual staging commanded — side boosters separate now.':'Manual staging commanded — MECO now.');});





lcBind('lcVehicle','onchange',function(){
 var vehicle=this.value==='falcon-heavy'?'falcon-heavy':'falcon9';
 var st=launchState;
 if(st&&st.mission&&st.t>=0&&!st.done){
  this.value=st.vehicle||'falcon9';
  lcSetMsg('Vehicle is locked in flight — '+(st.vehicle==='falcon-heavy'?'Falcon Heavy':'Falcon 9')+' is flying. Land or restart to switch on the pad.');
  return;
 }
 if(st){st.vehicle=vehicle;st.sideSep=false;if(st.identity)st.identity=Object.freeze({...st.identity,vehicle});  if(st.mission)lcFlightCmd({vehicle:vehicle});}





 if(vehicle==='falcon-heavy'){var resEl=document.getElementById('lcReserve');if(resEl&&Number(resEl.value)>30&&!lcReserveExplicitCurrent()){resEl.value='30';lcFlightCmd({stage1ReserveKg:30000});}}
 lcHeavySync(lcSurf());lcFuelPlanSync();
 if(vehicle==='falcon-heavy'){var _L=lcSurf();if(_L){_L._heavyWarmup228=false;enqueueHeavyWarmup228(_L,'vehicle-switch');enqueueLaunchDepth(_L);}}
 lcSetMsg(vehicle==='falcon-heavy'?'Falcon Heavy on the pad — three cores, 27 Merlins. Side boosters return to LZ-1 and LZ-2, centre booster to the droneship.':'Falcon 9 on the pad — single core, booster returns to the landing zone.');
});





lcBind('lcFollowCore','onchange',function(){
 var sel=window.UniverseHeavy?UniverseHeavy.followSelection(this.value,lcIsHeavy()?'falcon-heavy':'falcon9'):{follow:this.value,controlBooster:this.value};
 if(sel.note){this.value=sel.follow;lcSetMsg(sel.note+' — following the centre booster.');}
 var st=launchState;
 if(st)st.followCore=sel.follow;
 lcTrackS2=sel.follow==='dragon';
 if(sel.controlBooster)lcFlightCmd({controlBooster:sel.controlBooster});
 if(window.UniverseLaunchCam)lcSelectCamera(sel.follow==='dragon'?'dragon':'booster');
 lcSetMsg(sel.follow==='dragon'?'Following Crew Dragon.':'Following the '+(window.UniverseHeavy?UniverseHeavy.coreLabel(sel.follow).toLowerCase():'booster')+' — manual guidance flies it; the other boosters stay guided.');
});


lcBind('lcAbortBtn','onclick',function(){
 if(document.body.classList.contains('mission-orbit')){lcSetMsg('Abort applies to ascent. In orbit, use Dragon return for entry.');return;}
 var st=launchState;
 const dragon=(st?.spacecraftId||lcVal('lcSpacecraft'))==='crew-dragon';
 if(dragon&&(!st||st.t<0||!st.mission)){
  if(!st)startLaunch(true);
  else if(!st.mission){st.escapeRequested=true;st.t=0;}
  else{st.t=0;lcFlightCmd({abort:true,dragonEscape:true});}
  lcSetMsg('Pad escape commanded');return;
 }
 if(st?.snap?.escape||st?.handedOff||st?.done)return;
 if(st?.snap?.phase==='dragon-coast'){lcSetMsg('Dragon already separated — use Dragon return for entry.');return;}
 lcFlightCmd({abort:true,dragonEscape:dragon});
 lcSetMsg(st?.snap?.phase==='orbit'?'Abort commanded — Dragon separating from stage 2 for return. Entry, shield and parachutes follow physics.':dragon?'Dragon escape commanded':'Abort commanded · thrust cut');
});
lcBind('lcThrottleAuto','onclick',function(){lcFlightCmd({throttleOverride:null});var th=document.getElementById('lcThrottle');if(th)th.value=100;lcSetMsg('Throttle override cleared — autopilot throttle restored.');});






window.__lcContinueArmed=true;
function lcSyncContinueBtn(){var b=document.getElementById('lcContinueDragon');if(b){b.setAttribute('aria-pressed',window.__lcContinueArmed?'true':'false');b.classList.toggle('on',!!window.__lcContinueArmed);}}
lcBind('lcContinueDragon','onclick',function(){var st=launchState;if(st&&st.done&&st.snap&&st.snap.phase==='dragon-coast'){lcContinueDragon(st);return;}window.__lcContinueArmed=!window.__lcContinueArmed;lcSyncContinueBtn();lcSetMsg(window.__lcContinueArmed?'Continue with Crew Dragon after separation — selected.':'Continue with Crew Dragon after separation — off. You will stay in launch view.');});
lcSyncContinueBtn();




function lcReserveDefaultCorrection(plan){
 if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer)return false;
 if(!window.UniverseVehicles)return;








 var resEl=document.getElementById('lcReserve');if(!resEl)return false;




 if(!lcIsHeavy()&&Number(resEl.value)>20&&!lcReserveExplicitCurrent()){var fromF9=Number(resEl.value);resEl.value='15';lcFlightCmd({stage1ReserveKg:15000});lcSetMsg('Reserve set to 15 t for Falcon 9 — '+fromF9+' t is the Heavy setting and starves ascent margin. Change Reserve during this setup to override; physics decides.');return true;}
 var flown=plan?plan.flownMassKg:lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield')).flownMassKg;
 var decision=window.UniverseHeavy?UniverseHeavy.reserveCorrectionDecision({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',flownMassKg:flown,reserveT:Number(resEl.value),explicitCurrent:lcReserveExplicitCurrent()}):{correct:lcIsHeavy()&&flown>27000&&Number(resEl.value)>30&&!lcReserveExplicitCurrent(),fromT:Number(resEl.value)};
 if(!decision.correct)return false;
 resEl.value='30';lcFlightCmd({stage1ReserveKg:30000});
 lcSetMsg('Reserve set to the proven 30 t/core for this Heavy mass — '+decision.fromT+' t/core misses parking orbit and the spacecraft falls back. Change Reserve during this setup to override; physics decides.');
 return true;
}
function lcFuelPlanSync(){
 if(!window.UniverseVehicles)return;
 var el=document.getElementById('lcFuelWarn');if(!el)return;
 var dest=lcVal('lcMissionDestination')||'earth';
 var plan=lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),dest,lcVal('lcHeatShield'));
 var parts=[plan.onboardKg?'Onboard '+plan.onboardKg+' kg + kit '+plan.declaredKg+' kg':'Fuel '+plan.fuelKg+' kg',
  'Launch mass '+Math.round(plan.flownMassKg)+' kg','Δv '+Math.round(plan.dvMps)+' m/s'];
 const lift=window.UniverseHeavy?.liftWarning({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',flownMassKg:plan.flownMassKg,kitKg:plan.kitKg})||{};
 const reserveWarn=lcIsHeavy()&&plan.flownMassKg>27000&&lcNumInput('lcReserve',30)>30;
 const orbitalStage=dest==='mars'&&lcVal('lcMarsStage')==='stage';
 if(orbitalStage)parts.push('Experimental stage assembled in orbit · 206 t propellant · round trip checked at insertion');
 else if(!plan.sufficient)parts.push('Below the ideal departure speed. Capture costs extra.');
 if(lift.warn&&lift.text)parts.push(lift.text);
 if(reserveWarn)parts.push('A larger landing reserve leaves less fuel for ascent.');
 if(lcVal('lcHeatShield')==='lunar')parts.push('Lunar-return (850 kg ablative, +530 kg dry mass)');
 if(dest==='moon'&&plan.spacecraft==='crew-dragon'){var _arch=window.UniverseVehicles?.moonFlightArchitecture?.({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',destination:dest,spacecraft:plan.spacecraft,kitKg:plan.declaredKg});parts.push(_arch?.id==='upper-stage-tli'?'Moon upper-stage TLI · kit 1,683 kg + 2,562 kg onboard · Reserve 18 t/core · cores expended · stage 2 retained for MVac TLI burn':'Moon Dragon-alone · kit '+plan.declaredKg.toLocaleString()+' kg · stage 2 discarded, capture warned >=313 m/s short at 24,938 kg kit / Reserve 30');}
 if(plan.kitKg>=32000)parts.push('32,000 kg declared is too heavy to reach parking orbit with recovery reserve');
 if(dest==='moon')parts.push((parseFloat(lcVal('lcLunarOrbit'))||0)>0?'Circular lunar orbit + return needs ~61,000 kg declared — beyond Heavy lift':'Elliptical capture uses less fuel. The return depends on the orbit and remaining fuel');
 el.textContent=parts.join('. ')+'.';
 el.style.color=(!orbitalStage&&plan.requiredDvMps>0&&plan.dvMps<plan.requiredDvMps*1.05)||lift.warn||reserveWarn?'#fca5a5':'';
}
function lcFuelDeclarationChanged(){
 var _flown=launchState&&launchState.t>=0&&!launchState.handedOff;
 var _payload=_flown&&launchState.payloadKg?launchState.payloadKg:lcNumInput('lcPayload',12519);
 var _shield=_flown&&launchState.heatShield?launchState.heatShield:lcVal('lcHeatShield');
 if(_flown){var _pe=document.getElementById('lcPayload'),_se=document.getElementById('lcHeatShield');if(_pe)_pe.value=String(_payload);if(_se)_se.value=_shield;}
 var plan=lcFuelPlan(lcNumInput('lcDragonFuel',0),_payload,lcVal('lcMissionDestination'),_shield);
 if(launchState?.snap?.escape)return;
 if(launchState){launchState.declaredDragonFuel=plan.declaredKg;launchState.missionDestination=lcVal('lcMissionDestination')||'earth';
 launchState.marsStage=launchState.missionDestination==='mars'&&lcVal('lcMarsStage')==='stage';launchState.heatShield=plan.shield;launchState.lunarOrbitAltKm=parseFloat(lcVal('lcLunarOrbit'))||0;if(!_flown)launchState.payloadKg=_payload;if(launchState.identity)launchState.identity=Object.freeze({...launchState.identity,declaredDragonFuel:plan.declaredKg,missionDestination:launchState.missionDestination,heatShield:plan.shield,lunarOrbitAltKm:launchState.lunarOrbitAltKm,payloadKg:launchState.payloadKg});}
 lcFlightCmd({dragonMassKg:plan.flownMassKg,dragonFuelKg:plan.fuelKg,dragonOnboardKg:plan.onboardKg,dragonKitKg:plan.kitKg,retainUpperStage:!!(window.UniverseVehicles?.moonFlightArchitecture?.({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',destination:lcVal('lcMissionDestination'),spacecraft:plan.spacecraft,kitKg:plan.declaredKg})?.retainUpperStage)});
 lcReserveDefaultCorrection(plan);
 lcFuelPlanSync();
}
lcBind('lcSpacecraft','onchange',function(){if(launchState&&launchState.t>=-10&&!launchState.done){var el=document.getElementById('lcSpacecraft');if(el&&launchState.spacecraftId)el.value=launchState.spacecraftId;lcSetMsg('Spacecraft is the one flown — selection locked in flight.');lcFuelPlanSync();return;}lcFuelDeclarationChanged();});
lcBind('lcDragonFuel','onchange',function(){lcKitExplicit=true;lcFuelDeclarationChanged();});
lcBind('lcDragonFuel','oninput',lcFuelPlanSync);













var lcKitExplicit=false;
function lcMoonPresetIfUntouched(){
 if(lcVal('lcMissionDestination')!=='moon')return false;
 if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer)return false;
 if(launchState&&launchState.t>=0&&!launchState.done)return false;
 if(lcKitExplicit)return false;
 if(![0,25000,24938].includes(lcNumInput('lcDragonFuel',0)))return false;
 if(lcVal('lcSpacecraft')&&lcVal('lcSpacecraft')!=='crew-dragon')return false;
 var set=function(id,value){var e=document.getElementById(id);if(e&&e.value!==value){e.value=value;e.dispatchEvent(new Event('change',{bubbles:true}));}};
 set('lcVehicle','falcon-heavy');
 set('lcHeatShield','lunar');
 set('lcDragonFuel','1683');
 lcKitExplicit=false;
 if(!lcReserveExplicitCurrent())set('lcReserve','18');
 lcSetMsg('Moon setup · upper-stage TLI · kit 1,683 kg + 2,562 kg onboard · Reserve 18 t/core — cores expended, stage 2 retained for the MVac TLI burn. Declare kit 24,938 kg + Reserve 30 for Dragon-alone (warned short of capture).');
 return true;
}
lcBind('lcMarsStage','onchange',function(){
 if(launchState&&!launchState.handedOff)launchState.marsStage=lcVal('lcMissionDestination')==='mars'&&this.value==='stage';
 lcFuelPlanSync();
});
lcBind('lcMissionDestination','onchange',function(){
 const profile=document.getElementById('lcMarsProfile');if(profile)profile.hidden=this.value!=='mars';










 var _tf=(typeof S.flight.physicalTransfer!=='undefined')?S.flight.physicalTransfer:null;
 if(_tf&&_tf.fromLaunch&&this.value!=='manual'){
  var _prevDest=(_tf.requestedDestination||_tf.to||(launchState&&launchState.missionDestination)||'earth');
  if(_tf.stop||!_tf.state.propulsion){
   this.value=_prevDest;
   lcSetMsg(_tf.stop?('Destination change unavailable — flight stopped ('+_tf.stop+'). Trajectory preserved; Dragon return or a new launch are the ways onward.'):'Destination change unavailable — no powered maneuver state. Trajectory preserved.');
   lcFuelPlanSync();return;
  }
  if(_tf.state.propulsion.guidancePhase==='coast-dry')_tf.state.propulsion.guidancePhase=null;
  if(!startPhysicalTransfer(this.value,{})){
   this.value=_prevDest;
   lcSetMsg('Destination change unavailable in current flight state — trajectory preserved.');
   lcFuelPlanSync();return;
  }
  if(launchState)launchState.missionDestination=this.value;
  lcSetMsg('Destination armed: '+this.value+' — guidance '+(S.flight.physicalTransfer.state.propulsion?.guidancePhase||'departure')+', fuel '+Math.round(S.flight.physicalTransfer.state.propulsion?.fuelKg||0)+' kg.');
  lcFuelPlanSync();return;
 }
 if(launchState){launchState.missionDestination=this.value;launchState.marsStage=this.value==='mars'&&lcVal('lcMarsStage')==='stage';lcSetMsg('Mission destination updated: '+this.options[this.selectedIndex].textContent);}
 lcMoonPresetIfUntouched();lcReserveDefaultCorrection(null);lcFuelPlanSync();




  });
lcFuelPlanSync();
lcBind('lcTargetAlt','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({targetAltitudeM:v*1000});});


lcBind('lcEntryProfile','onchange',function(){lcReturnPreview();});
lcBind('lcEntryDensity','onchange',function(){lcReturnPreview();});
lcBind('lcEntryCondition','onchange',function(){lcReturnPreview();});
lcBind('lcTargetInc','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({targetInclinationDeg:v});});
lcBind('lcPayload','onchange',lcFuelDeclarationChanged);
lcBind('lcHeatShield','onchange',lcFuelDeclarationChanged);
lcBind('lcLunarOrbit','onchange',lcFuelDeclarationChanged);
lcBind('lcPayload','oninput',lcFuelPlanSync);
lcBind('lcReserve','onchange',function(){lcReserveExplicit=true;lcReserveExplicitAt=Date.now();if(launchState&&!launchState.done)launchState.reserveExplicitThisSetup=true;var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({stage1ReserveKg:v*1000});});
lcBind('lcLandDown','onchange',function(){var v=parseFloat(this.value);if(isFinite(v)&&!document.getElementById('lcFreeLanding')?.checked)lcFlightCmd({landingSiteDownrangeM:v*1000});});
lcBind('lcFreeLanding','onchange',function(){const input=document.getElementById('lcLandDown'),L=lcSurf();if(input)input.disabled=this.checked;const fallback=L?Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z):0;lcFlightCmd({landingSiteDownrangeM:this.checked?null:lcNumInput('lcLandDown',fallback/1000)*1000});});
lcBind('lcExit','onclick',function(){exitLaunch(); if(isSimulationEntry()){  if(S.view.surfaceActive&&S.view.currentSurf&&S.view.currentSurf.id==='earth')beginLaunchAtPad();else{if(S.view.surfaceActive)exitSurface();if(S.view.mode==='launch')enterLaunchPad();else setMode('launch');}}else{if(S.view.surfaceActive)exitSurface();setMode('solar');} if(typeof syncModesLabel==='function')syncModesLabel();});
window.__lcSoundToggle=function(){document.getElementById('lcSound').click();return lcSoundOn};
lcBind('lcSound','onclick',function(){lcSoundOn=!lcSoundOn; this.textContent=lcSoundOn?'🔊':'🔇'; this.setAttribute('aria-label',lcSoundOn?'Sound on':'Sound off'); this.setAttribute('aria-pressed',lcSoundOn?'true':'false'); this.title=lcSoundOn?'Sound on':'Sound off'; if(!lcSoundOn)lcAudioStop(); else if(launchState)lcAudioStart()});










lcBind('lcSkip','onclick',function(){
 var st=launchState,f=S.flight.physicalTransfer;
 var prop=f?.state?.propulsion||null,gp=prop?.guidancePhase||null;
 var explicitReturn=!!(prop&&(prop.returnToEarth||gp==='earth-entry'||(gp&&gp.indexOf('return-')===0)));
 var dest=f?(f.requestedDestination||f.to):(st?.missionDestination||null);
 var moonGuidance=!!(f&&prop&&!f.stop&&!explicitReturn&&(dest==='moon'||f.to==='moon'||prop.destinationId==='moon'));
 if(moonGuidance||(f&&!f.stop&&explicitReturn&&!(st?.returnMission&&!st.returnMission.done))){
  var fromPhase=gp||(f.parking?'parking':null);
  var capS=(fromPhase==='parking'||fromPhase==='lunar-orbit'||fromPhase==='coast-dry')?2*86400:fromPhase==='earth-entry'?3600:10*86400;
  f._nextEventSkip199={fromPhase:fromPhase,untilElapsed:f.state.elapsed+capS};
  lcSetMsg(explicitReturn?'Next event — advancing return guidance to its next phase.':'Next event — advancing Moon guidance ('+(fromPhase||'departure')+') to its next phase; return not armed.');
  return;
 }
 if(!f&&dest==='moon'&&st&&st.mission&&!st.done&&!st.snap?.aborted){if(st.mission.skipToEvent){st.workerSkip=true;st.acc=0;st.mission.skipToEvent();return;}var n0=st.mission.events.length,g0=0;while(st.mission.events.length===n0&&!st.mission.done&&g0++<20000&&typeof st.mission.step==='function')st.snap=st.mission.step(0.1);st.t=Math.max(st.t,st.mission.t||st.t);return;}
 if(st?.returnMission&&!st.returnMission.done){if(st.returnMission.skipToEvent){st.returnWorkerSkip=true;st.returnAcc=0;st.returnMission.skipToEvent();return;}const n=st.returnSnap.events.length;let g=0;while(st.returnSnap.events.length===n&&!st.returnMission.done&&g++<12000)st.returnSnap=st.returnMission.step(.5);st.returnAcc=0;return;}
 if(st&&st.mission&&!st.done){if(st.mission.skipToEvent){st.workerSkip=true;st.acc=0;st.mission.skipToEvent();return;}var n=st.mission.events.length,g=0;while(st.mission.events.length===n&&!st.mission.done&&g++<20000&&typeof st.mission.step==='function')st.snap=st.mission.step(0.1);st.t=Math.max(st.t,st.mission.t||st.t)}
});
lcBind('lcDetails','onclick',function(){var open=document.body.classList.toggle('launch-open'); this.textContent=open?'📊 ▴':'📊 ▾'; this.setAttribute('aria-expanded',open?'true':'false')});









function lcEnsureFollowCamera(st,atSeparation){if(atSeparation)return;
 if(!window.UniverseLaunchCam||!st)return;
 var mode=UniverseLaunchCam.mode();
 if(st.followCore==='dragon'){
  if(mode==='booster'||(!atSeparation&&mode==='ground'))lcSelectCamera('dragon');
 }else if((st.followCore==='side-left'||st.followCore==='side-right')&&!atSeparation&&mode==='ground'){
  lcSelectCamera('booster');
 }else if(atSeparation&&mode==='ground'&&st.missionDestination){

  lcSelectCamera('chase');
 }
}




function cutawayLabelSync(view){
 let el=document.getElementById('cutawayLabel');
 if(view!=='cutaway'){if(el)el.hidden=true;return;}
 if(!el){el=document.createElement('div');el.id='cutawayLabel';
  el.className='cutaway-label';document.body.append(el);}
 el.textContent=window.UniverseCutaway?.LABEL||
  'Cutaway — translucent internals are inferred, not real SpaceX internals';
 el.hidden=false;
}











function lcVehicleTier197(){
 try{





  const _L198=typeof lcSurf==='function'?lcSurf():null;
  if(_L198?.assetLoading)return;
  if(typeof S!=='undefined'&&!S.flight?.launchActive&&!(typeof launchState!=='undefined'&&launchState))return;
  const dbg=window.UniverseLaunchCam?.debug?.();
  const mode=dbg?.mode,dist=dbg?.dist;
  const returning=(typeof launchState!=='undefined'&&launchState&&
      ((launchState.returnMission&&!launchState.returnMission.done)||
       launchState.snap?.phase==='dragon-coast'))||
     (typeof S!=='undefined'&&S.flight?.physicalTransfer?.state?.returnVehicle);





  const snapAlt197=(typeof launchState!=='undefined'&&launchState?.snap?.altitude!=null)?launchState.snap.altitude:null;
  if((returning||(snapAlt197!=null&&snapAlt197>30000))&&!window.__lcPadEvicted197){
   window.__lcPadEvicted197=true;
   try{const L=typeof lcSurf==='function'?lcSurf():null;
    if(L?.importedPad)window.__lcPadEvict197=window.LunxAssets?.evictRootTextures197?.(L.importedPad);



    if(L?.lunxRoot)window.__lcSiteEvict197=window.LunxAssets?.evictRootTextures197?.(L.lunxRoot,/lunx-site/);}catch(e){}
  }
  const retAlt197=(typeof launchState!=='undefined'&&launchState?.returnSnap?.altitude!=null)?launchState.returnSnap.altitude:null;
  if(window.__lcPadEvicted197&&!window.__lcPadRestored197&&
     ((retAlt197!=null&&retAlt197<20000)||(typeof launchState==='undefined'||!launchState))){


   window.__lcPadRestored197=true;
   window.LunxAssets?.restoreReleased191?.(true)?.catch?.(()=>{});
  }
  if(typeof launchState==='undefined'||!launchState){window.__lcPadEvicted197=false;window.__lcPadRestored197=false;}
  let upperDist,boosterDist;
  if(mode==='dragon'||mode==='cabin'||mode==='screens'||mode==='window-fwd'||mode==='window-side'){
   upperDist=dist;boosterDist=Number.isFinite(dist)?dist+55:dist;
  }else if(mode==='booster'){
   boosterDist=dist;upperDist=Number.isFinite(dist)?dist+55:dist;
  }else{upperDist=dist;boosterDist=dist;}
  if(Number.isFinite(upperDist)&&upperDist<16)window.LunxAssets?.setVehicleTextureTier196?.(0,'upper')?.catch?.(()=>{});
  else if(!Number.isFinite(upperDist)||upperDist>=24)window.LunxAssets?.setVehicleTextureTier196?.(1,'upper')?.catch?.(()=>{});



  const _bTier=window.LunxAssets?.vehicleTextureTierReport196?.()?.desired?.booster;
  if(Number.isFinite(boosterDist)&&boosterDist<40)window.LunxAssets?.setVehicleTextureTier196?.(0,'booster')?.catch?.(()=>{});
  else if(!Number.isFinite(boosterDist)||boosterDist>=66)window.LunxAssets?.setVehicleTextureTier196?.(2,'booster')?.catch?.(()=>{});
  else if(boosterDist>=54){if(_bTier===0)window.LunxAssets?.setVehicleTextureTier196?.(1,'booster')?.catch?.(()=>{});}
  else if(boosterDist>=44||_bTier===2)window.LunxAssets?.setVehicleTextureTier196?.(1,'booster')?.catch?.(()=>{});

 }catch(e){}
}
if(!window.__lcVehicleTier197Timer)window.__lcVehicleTier197Timer=setInterval(lcVehicleTier197,1000);
function lcSelectCamera(mode){
 if(!window.UniverseLaunchCam)return;
 const from=UniverseLaunchCam.mode();
 const view=mode?UniverseLaunchCam.set(mode):UniverseLaunchCam.cycle();
 window.__lcViewSwitch={from:from,to:view,at:Date.now(),sep:!!(launchState&&launchState.sep),trackS2:lcTrackS2};(window.__anticipateViewSwitches=window.__anticipateViewSwitches||[]).push(performance.now());try{anticipateSample(anticipateState());}catch(e){}
 try{window.UniverseFlightRecorder?.event('camera',{mode:view,from:from,selected:true,sep:!!(launchState&&launchState.sep)},true);}catch(e){}
 if(view==='booster')lcTrackS2=false;
 if(view==='dragon'||UniverseLaunchCam.CABIN_VIEWS.includes(view))lcTrackS2=true;


 lcVehicleTier197();


 if(launchState&&launchState.sep&&['chase','orbit','top','bottom'].includes(view))lcTrackS2=true;
 for(const [id,name] of [['lcCamBooster','booster'],['lcCamDragon','dragon'],['lcCamScreens','screens']])document.getElementById(id)?.setAttribute('aria-pressed',String(view===name));
 document.getElementById('lcCamWindow')?.setAttribute('aria-pressed',String(view.startsWith('window-')));
 lcUserLookT=performance.now();lookDrag=null;




 cutawayLabelSync(view);
 if(view==='cutaway')lcTrackS2=true;
}
lcBind('lcCamEye','onclick',()=>{try{dcPointers.clear();dcPinch=0;}catch(e){}  const f=(typeof S.flight.physicalTransfer!=='undefined')?S.flight.physicalTransfer:null;if(document.body.classList.contains('mission-orbit')&&f&&f.fromLaunch){ const LC=window.UniverseLaunchCam,chaseBtn=document.getElementById('physicalChase'),cabinBtn=document.getElementById('physicalDragonCabin'),cabinSel=document.getElementById('physicalDragonCabinView');const cur=f.eyeStop||(f.cabinView?(f.cabinMode||'cabin'):f.chase?'dragon':'observer');let nxt=LC?LC.destinationEyeNext(cur,f.cutawayState||(f.cutawayState={})): 'observer'; if(f.state?.returnVehicle?.kitAttached){let _guard=0;while(LC?.CABIN_VIEWS.includes(nxt)&&_guard++<12)nxt=LC.destinationEyeNext(nxt);}   const _fromOrbit=f.cabinView?f.cabinOrbit:(f.chase?f.cameraOrbit:f.lookOrbit);



 let _toOrbit=null,_fresh=false;
 if(nxt==='observer'){if(!f.lookOrbit){f.lookOrbit={yaw:0,pitch:0,zoom:1};_fresh=true;}_toOrbit=f.lookOrbit;}
 else if(LC?.isDestinationExternal(nxt)){if(!f.eyeOrbits)f.eyeOrbits={};if(!f.eyeOrbits[nxt]){f.eyeOrbits[nxt]={yaw:0,pitch:0,zoom:1,fov:60};_fresh=true;}_toOrbit=f.eyeOrbits[nxt];}
 else{if(!f.cabinOrbits)f.cabinOrbits={};if(!f.cabinOrbits[nxt]){f.cabinOrbits[nxt]={yaw:0,pitch:0,zoom:1};_fresh=true;}_toOrbit=f.cabinOrbits[nxt];}
 if(_fresh)LC?.carryOrbit?.(_fromOrbit,_toOrbit);
f.eyeStop=nxt;window.__destinationEyeStop=nxt;cutawayLabelSync(nxt);  if(typeof syncDestinationStopAliases==="function")syncDestinationStopAliases(f);
if(nxt==='observer'||LC?.isDestinationExternal(nxt)){f._cabinSelectSeq=(f._cabinSelectSeq||0)+1;f._cabinDesiredMode=null;}
if(nxt==='observer'){f.cabinView=false;f.chase=false;f.capsuleChaseWanted=false;if(cabinBtn)cabinBtn.textContent='Inside Crew Dragon';if(chaseBtn)chaseBtn.textContent='Show original Dragon';}
else if(LC?.isDestinationExternal(nxt)){f.cabinView=false;if(cabinBtn)cabinBtn.textContent='Inside Crew Dragon';


f.capsuleChaseWanted=true;if(!f.chase&&chaseBtn&&!chaseBtn.disabled)chaseBtn.click();else f.chase=true;}
else{if(cabinSel)cabinSel.value=nxt;if(cabinBtn&&cabinBtn._selectCabin)cabinBtn._selectCabin(nxt);else if(cabinBtn)cabinBtn.click();}
try{window.UniverseFlightRecorder?.event('camera',{mode:nxt,from:cur,missionOrbit:true},true);}catch(e){}return;}lcSelectCamera();});
document.getElementById('lcCamBooster')?.addEventListener('click',()=>lcSelectCamera('booster'));
document.getElementById('lcCamDragon')?.addEventListener('click',()=>lcSelectCamera('dragon'));
document.getElementById('lcCamScreens')?.addEventListener('click',()=>lcSelectCamera('screens'));
document.getElementById('lcCamWindow')?.addEventListener('click',()=>lcSelectCamera(UniverseLaunchCam.mode()==='window-fwd'?'window-side':'window-fwd'));









function lcHudBubbleSync(){var b=document.getElementById('launchHudBubble'); if(!b)return; var open=document.body.classList.contains('launch-hud-open'); b.textContent=open?'✕':'🎛️'; b.setAttribute('aria-expanded',open?'true':'false'); b.setAttribute('aria-label',open?'Flight data — hide HUD':'Flight data — show HUD'); b.title=open?'Hide telemetry and time controls':'Telemetry and time controls';}
lcBind('launchHudBubble','onclick',function(){document.body.classList.toggle('launch-hud-open'); lcHudBubbleSync();


 measureLabelClearKey='';measureLabelClear();});



 if(qaMode)window.UniverseTerrainEdgeQA=()=>UniverseTerrain.auditEdges(THREE,surfCache.earth);

 if(qaMode)window.UniverseLaunchCapture=async function(view='wide',night=false,width=800,height=600){
  const L=lcSurf();if(!L?.model||!L.importedPad||!S.view.surfaceActive)throw Error('Launch assets not ready');
  selectWorldKind('surface');worldRoot.position.set(0,0,0);  qaFrozen=true;for(const o of L.siteTags||[])o.visible=false;for(const o of L.smoke||[])o.visible=false;worldCamera.near=.5;worldCamera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(width,height);worldCamera.aspect=width/height;worldCamera.fov=52;worldCamera.updateProjectionMatrix();
  const target=L.padPos.clone(),offset=new THREE.Vector3(95,45,100);target.y+=32;
  if(view==='orbit'&&L.continuous?.ready){const origin=L.continuous.origin;target.copy(origin).add(new THREE.Vector3(0,-UniverseContinuousEarth.R,0));offset.set(0,UniverseContinuousEarth.R+400000,140000);worldCamera.fov=65;worldCamera.updateProjectionMatrix();}
  if(view==='site'){target.copy(L.padPos).lerp(L.lzPos,.46);target.y=L.padDeckY+22;offset.set(185,155,195);}
  if(view==='landing'){target.copy(L.lzPos);target.y+=2;offset.set(38,62,46);}
  if(view==='road'){target.copy(L.padPos).lerp(L.lzPos,.65);target.y=L.padDeckY;offset.set(22,28,28);}
  if(view==='plan'){target.copy(L.padPos).lerp(L.lzPos,.48);target.y=L.padDeckY;offset.set(1,330,1);worldCamera.fov=55;worldCamera.updateProjectionMatrix();}
  if(view==='pad'){target.y=L.padDeckY+12;offset.set(90,75,95);}
  if(view==='engine'){target.y=L.padPos.y+3;offset.set(14,6,18);}
  if(view==='dragon'){target.y=L.padPos.y+63;offset.set(16,7,22);}
  if(view==='tower'){target.x-=14;target.y+=35;offset.set(45,20,48);}
  worldCamera.position.copy(target).add(offset);if(view==='orbit'&&L.continuous?.ready){worldCamera.position.copy(L.continuous.origin).add(new THREE.Vector3(0,400000,140000));target.copy(L.continuous.origin).add(new THREE.Vector3(100000,-50000,-100000));}lookAt98(worldCamera,target);L.model.updateLighting?.(worldCamera,true);if(L.continuous?.ready){const _h=L.continuous.tangentAltitude(worldCamera);L.continuous.pose([L.continuous.origin.x,L.continuous.origin.y-UniverseContinuousEarth.R,L.continuous.origin.z],_identityQ,[0,0,0],_h);L.continuous.updateAltitude(_h,S.clock.simMs);L.continuous.tiles?.update?.(worldCamera);}
  const _qaExposure=renderer.toneMappingExposure;if(!night&&width>=1920){renderer.toneMappingExposure=1;}
  if(width>=1920&&window.UniverseCinematic)await UniverseCinematic.apply(THREE,renderer,worldScene,surfCache.earth,L);
  if(night){selectWorldKind('surface');worldRoot.position.set(0,0,0);worldScene.background.set(0x071020);worldScene.fog.color.set(0x071020);worldSun.intensity*=.08;worldHemi.intensity*=.25;worldAmbient.intensity*=.25;  if(L.lunxSky)L.lunxSky.visible=false; var _qd=surfCache.earth&&surfCache.earth.userData.sky?surfCache.earth.userData.sky.dome:null;if(_qd){_qd.material.uniforms.uNight.value=1;_qd.material.uniforms.uHalo.value=0;}}
  else if(L.lunxSky){L.lunxSky.position.copy(worldCamera.position);if(L.cinematicSky||L.cinematicSkyReleased192)L.lunxSky.visible=false;}
  renderSurfaceFrame();const _png=renderer.domElement.toDataURL('image/png');renderer.toneMappingExposure=_qaExposure;return {png:_png,info:renderer.info?.render,terrain:S.view.currentSurf?.realDem?.source||null,padBounds:box98(new THREE.Box3(),L.importedPad).min.toArray(),padHeight:L.importedPad.userData.height,padDeck:L.padDeckY,foundation:L.lunxRoot?.position.y,siteGrade:UniverseSiteGrade.report(L.siteGrade),foundations:L.foundationReport,landing:L.landingReport};
 };


if(qaMode)window.UniverseVehicleInspection=async function(part,view,returnState=null,options={}){
 const L=lcSurf(),T=THREE;if(!L?.lunxRoot||L.assetVariant!=='falcon-v60')throw Error('Original V60 master required');
 qaFrozen=true;





 let booster=null,upper=null;
 {const seen=new Set(),stack=[{o:L.lunxRoot,d:0}];let walked=0,bad=false;while(stack.length){const it=stack.pop(),o=it.o;if(!o||typeof o!=='object')continue;if(seen.has(o)||it.d>2000||walked>=250000){bad=true;break;}seen.add(o);walked++;if(!booster&&o.name==='V26_Booster_visual_ROOT')booster=o;if(!upper&&o.name==='V26_Upper_stack_visual_ROOT')upper=o;const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push({o:kids[i],d:it.d+1});}if(bad)throw Error('Vehicle scene graph cyclic/shared/too deep for inspection');}
 updateMatrixWorld98(L.lunxRoot,true);
 const stage2=upper?.children.find(o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'));
 if(!booster||!upper||!stage2)throw Error('Missing original stage assembly');
 const scene=new T.Scene();scene.background=new T.Color(part==='return'?0x111923:0x30383f);
 const camera=new T.PerspectiveCamera(38,3840/2160,.02,500);
 const meshData=[],box=new T.Box3();let sectionInfo=null,clipRange=null,collectTruncated=0,collectSharedSkipped=0;const temporaryMaterials=[];
 function collect(root,exclude){





  const seen=new Set(),stack=[{o:root,path:null}];let walked=0;
  while(stack.length){
   const item=stack.pop(),o=item.o;
   if(!o||typeof o!=='object'||o.visible===false||o===exclude)continue;
   if(seen.has(o)){collectSharedSkipped++;continue;}
   if(walked>=250000){collectTruncated+=1+stack.length;break;}
   seen.add(o);walked++;
   const path={name:o.name,parent:item.path};
   if((o.isMesh||(part==='return'&&o.isPoints))&&o.geometry?.attributes?.position&&!o.isSkinnedMesh&&!(o.isInstancedMesh&&part!=='return')){
    const names=[];ancestors98(path,function(q){names.push(q.name);});
    const name=names.join(' / ');
    if(!/exhaust|flame|plume|smoke|deluge|water|particle|helper|collision|shadow plane|parachute|educational_display|illustrative_volume|avionics_exhibit|display_ring/i.test(name)){
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     if(o.isInstancedMesh)o.computeBoundingBox();
     const b=(o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld);
     if(!b.isEmpty()&&Number.isFinite(b.min.x+b.max.y+b.max.z))meshData.push({o,b,name});
    }
   }
   const kids=Array.isArray(o.children)?o.children:[];
   for(let i=kids.length-1;i>=0;i--)stack.push({o:kids[i],path});
  }
 }
 const isDragon=['dragon','interior','trunk','heatshield','dragon-hardware','capsule','return'].includes(part),isEngine=['merlin','vacuum','merlin-hardware','vacuum-hardware','merlin-single','merlin-installed','vacuum-installed'].includes(part);
 const stageTwo=['stage2','vacuum','vacuum-hardware','stage2-hardware','vacuum-installed','stage2-surface'].includes(part);
 collect(isDragon?upper:stageTwo?stage2:booster,isDragon?stage2:null);
 if(!meshData.length)throw Error('No original mesh geometry: '+part);
 for(const a of meshData)box.union(a.b);
 const whole=box.clone(),size=whole.getSize(new T.Vector3());
 let selected=meshData;
 if(isEngine){


  const engineRE=stageTwo?/Falcon_m1d-vac_nozzle|Falcon_stage_two_clamps|V20_Second_Stage_Engine_Compartment/i:/Existing_engine_geometry|V20_Engine_Compartment|V20_Merlin_\d+_GIMBAL/i;
  selected=meshData.filter(a=>engineRE.test(a.name));
  if(!selected.length)throw Error('Original engine compartment missing');
  if(part==='merlin-single'){const names=selected.map(a=>a.name.match(/V20_Merlin_\d+_GIMBAL/i)?.[0]).filter(Boolean).sort();if(!names.length)throw Error('Original individual gimbal missing');selected=selected.filter(a=>a.name.includes(names[0])&&!/Ignition_Core|ENERGY_CUBE|core_cube/i.test(a.name));}
  if(part==='merlin'||part==='merlin-hardware')selected=selected.filter(a=>/V20_Merlin_\d+_GIMBAL/i.test(a.name)&&!/Ignition_Core|ENERGY_CUBE|core_cube/i.test(a.name));
  if(part==='vacuum'||part==='vacuum-hardware')selected=selected.filter(a=>/Falcon_m1d-vac_nozzle/i.test(a.name));
  if(part.endsWith('-installed')){selected=meshData;clipRange=[whole.min.y-.02,whole.min.y+size.y*(stageTwo?.48:.12)];sectionInfo={source:'original installed lower vehicle section',visualSection:true};}
 }
 if(isDragon&&part!=='interior')selected=selected.filter(a=>! /Astronaut/i.test(a.name)&&(!/DragonCabin_Interior/i.test(a.name)||(part==='return'&&/V60_return_fragment_/i.test(a.name))));
 if(part==='return')selected=selected.filter(a=>/Falcon9Crew_DragonExterior/i.test(a.name));
 const detailFilters={'dragon-hardware':/Side_hatch|Nose_cone|Dragon_capsule_surface|Crew_adapter_join/i,'grid-fins':/grid.?fin/i,'landing-legs':/landing.?leg|leg_\d+_hinge/i,'stage2-hardware':/V20_Second_Stage_Internal_System|V20_Second_Stage_Engine_Compartment|Existing_hardware/i,'merlin-hardware':/V20_Merlin_\d+_GIMBAL/i,'vacuum-hardware':/Falcon_m1d-vac_nozzle/i};
 if(detailFilters[part]){selected=selected.filter(a=>detailFilters[part].test(a.name));if(!selected.length)throw Error('No original named detail meshes: '+part);}
 if(['trunk','capsule','heatshield'].includes(part)){
  const section=UniverseVehicleDetail.dragonSection(T,upper);
  if(!section)throw Error('No original Dragon exterior section geometry');
  const globalY=new T.Vector3(0,section.y,0).applyMatrix4(section.frame).y;


  const axis=new T.Vector3(0,1,0).transformDirection(section.frame);
  if(Math.abs(axis.y)<.98)throw Error('Dragon inspection requires upright pose');
  const outer=selected.filter(a=>/Falcon9Crew_DragonExterior|V13_visual_junction_trim/i.test(a.name));
  const ob=new T.Box3();for(const a of outer)ob.union(a.b);
  if(ob.isEmpty()||globalY<=ob.min.y||globalY>=ob.max.y)throw Error('Invalid Dragon section boundary');
  selected=outer;
  clipRange=part==='trunk'?[ob.min.y-.02,globalY]:[globalY,ob.max.y+.02];
  const shields=outer.filter(a=>/heat.?shield|ablator|pica/i.test(a.name));
  if(part==='heatshield'&&!shields.length)throw Error('No original or successfully fitted cosmetic underside mesh');
  if(part==='heatshield'){selected=shields;clipRange=null;}
  sectionInfo={source:section.source,worldY:globalY,visualSection:true,heatshieldVerified:false,cosmeticHeatshield:shields.some(a=>a.o.userData.v60Finish?.cosmetic),description:part==='heatshield'?'Capsule underside with source-fitted visual ablator, not engineering-verified hardware':part==='trunk'?'Lower merged Dragon exterior':'Upper merged Dragon exterior'};
 }
 if(['stage1-lower','stage1-mid','stage1-upper','stage1-surface','stage2-surface'].includes(part)){
  const h=whole.max.y-whole.min.y,range=part==='stage1-surface'?[.42,.53]:part==='stage2-surface'?[.55,.83]:part==='stage1-lower'?[0,.28]:part==='stage1-mid'?[.26,.70]:[.68,1];
  clipRange=[whole.min.y+h*range[0]-.01,whole.min.y+h*range[1]+.01];
  sectionInfo={source:'original vehicle geometry',visualSection:true,range};
 }
 if(part==='interior'){
  selected=meshData.filter(a=>/DragonCabin_Interior/i.test(a.name));


  if(['top','bottom','quarter'].includes(view))selected=selected.filter(a=>! /Segmented_curved_cabin_liner|Cabin_deck|pressure.shell|cabin.shell|cabin.wall|V34_liner_/i.test(a.name));
  if(!selected.length)return {unavailable:'No identifiable interior meshes in the original V60 Dragon hierarchy',inventory:meshData.map(a=>a.name).slice(0,500)};
 }
 box.makeEmpty();
 if(clipRange)selected=selected.filter(a=>a.b.max.y>=clipRange[0]&&a.b.min.y<=clipRange[1]);
 for(const a of selected){
  const bounds=a.b.clone();if(clipRange){bounds.min.y=Math.max(bounds.min.y,clipRange[0]);bounds.max.y=Math.min(bounds.max.y,clipRange[1]);}if(!a.o.isPoints)box.union(bounds);

  let material=a.o.material;
  if(clipRange){const cloneMaterial=original=>{const m=original.clone();m.onBeforeCompile=original.onBeforeCompile;m.customProgramCacheKey=original.customProgramCacheKey;m.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-clipRange[0]),new T.Plane(new T.Vector3(0,-1,0),clipRange[1])];m.clipShadows=true;m.needsUpdate=true;temporaryMaterials.push(m);return m;};material=Array.isArray(material)?material.map(cloneMaterial):cloneMaterial(material);}
  const m=a.o.isPoints?new T.Points(a.o.geometry,material):a.o.isInstancedMesh?new T.InstancedMesh(a.o.geometry,material,a.o.count):new T.Mesh(a.o.geometry,material);if(a.o.isInstancedMesh){m.instanceMatrix.copy(a.o.instanceMatrix);m.instanceMatrix.needsUpdate=true;if(a.o.instanceColor){m.instanceColor=a.o.instanceColor.clone();m.instanceColor.needsUpdate=true;}}m.name=a.o.name;m.renderOrder=a.o.renderOrder;m.matrixAutoUpdate=false;m.matrix.copy(a.o.matrixWorld);m.frustumCulled=false;m.castShadow=a.o.castShadow!==false&&!a.o.material.transparent;m.receiveShadow=true;scene.add(m);
 }
 if(box.isEmpty())throw Error('Empty inspection bounds: '+part);
 if(options.fixedBounds){box.min.fromArray(options.fixedBounds[0]);box.max.fromArray(options.fixedBounds[1]);}
 const captureBounds=[box.min.toArray(),box.max.toArray()];
 const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3());
 const axes={front:[0,0,1],rear:[0,0,-1],left:[-1,0,0],right:[1,0,0],top:[0,1,0],bottom:[0,-1,0],quarter:[1,.42,1]};
 const d=new T.Vector3(...(part==='return'&&view==='quarter'?[1,-.18,1]:part==='trunk'&&view==='quarter'?[1,.22,-1]:part==='heatshield'?(view==='bottom'?[0,-1,0]:view==='front'?[0,-1,.45]:[.45,-1,.45]):(axes[view]||axes.quarter))).normalize();
 camera.up.set(0,1,0);if(Math.abs(d.y)>.95)camera.up.set(0,0,view==='top'?-1:1);

 const vertical=Math.tan(camera.fov*Math.PI/360),horizontal=vertical*camera.aspect;


 const up=camera.up.clone(),right=new T.Vector3().crossVectors(up,d).normalize(),vup=new T.Vector3().crossVectors(d,right).normalize();
 let dist=.1;
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  const v=new T.Vector3(x,y,z).sub(c);
  dist=Math.max(dist,v.dot(d)+Math.max(Math.abs(v.dot(right))/horizontal,Math.abs(v.dot(vup))/vertical)*1.12);
 }
 camera.position.copy(c).addScaledVector(d,dist);
 if(part==='dragon'&&view==='top')camera.position.copy(c).addScaledVector(d,dist*.90);
 if(part==='grid-fins'&&view==='quarter'){camera.position.copy(c).addScaledVector(new T.Vector3(1,.70,1).normalize(),dist*1.08);}
 if(part==='interior'){


  camera.fov=70;camera.near=.015;
  if(!['top','bottom','quarter'].includes(view)){


   const boundsFor=re=>{const b=new T.Box3();for(const a of meshData)if(re.test(a.name))b.union(a.b);return b;};
   const cabin=boundsFor(/DragonCabin_Interior/i),consoleBox=boundsFor(/Flight_display_console/i),seatBox=boundsFor(/Four_independent_seat_assemblies/i);
   const cc=cabin.getCenter(new T.Vector3()),cs=cabin.getSize(new T.Vector3()),fc=consoleBox.isEmpty()?cc.clone():consoleBox.getCenter(new T.Vector3()),sc=seatBox.isEmpty()?cc.clone():seatBox.getCenter(new T.Vector3());
   const forward=fc.clone().sub(sc);forward.y=0;if(forward.length()<.05)forward.set(0,0,1);forward.normalize();
   const lateral=new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0)).normalize();
   const middle=sc.clone().lerp(fc,.48);middle.y=Math.max(cabin.min.y+.65,Math.min(cabin.max.y-.65,middle.y+.48));
   const v= view==='front'?forward.clone().negate():view==='rear'?forward.clone():view==='left'?lateral.clone().negate():lateral.clone();
   camera.position.copy(middle).addScaledVector(v,Math.min(.8,cs.x*.25,cs.z*.25));
   c.copy(view==='front'?fc:view==='rear'?sc:middle.clone().addScaledVector(v,-.8));
   if(view==='left'||view==='right')c.y-=.16;
   scene.add(new T.PointLight(0xe7efff,18,7,2));scene.children[scene.children.length-1].position.copy(middle).add(new T.Vector3(0,.6,0));
  }else{
   camera.fov=38;
  }
  camera.updateProjectionMatrix();
 }
 lookAt98(camera,c);camera.updateProjectionMatrix();
 if(window.UniverseCinematic)await UniverseCinematic.apply(T,renderer,worldScene,surfCache.earth,L);
 scene.environment=worldScene.environment;  scene.environmentIntensity=part==='return'?.34:part==='capsule'||part==='dragon'?.58:.32;
 if(part==='return'&&returnState?.glow>.01&&returnState.failure!=='thermal-breakup'){const l=new T.PointLight(0xff6420,returnState.glow**2*22,Math.max(5,s.length()),2);l.position.copy(c).add(new T.Vector3(0,-s.y*.28,0));scene.add(l);}
 scene.add(new T.HemisphereLight(0xe4edf8,0x7c7165,part==='capsule'||part==='dragon'?.52:.38));
 const oldShadow=renderer.shadowMap?.enabled,oldType=renderer.shadowMap?.type,oldExposure=renderer.toneMappingExposure,oldClipping=renderer.localClippingEnabled;
 if(clipRange)renderer.localClippingEnabled=true;
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;}
 const radius=Math.max(.4,s.length()*.58),lights=[];
 const lighting=[[1,2,2,1.9,true],[-2,.7,-1,.85,true],[0,-2,1,part==='heatshield'?2.1:.60,false]];


 if(['capsule','dragon','return'].includes(part)){lighting.push([-.7,1.3,-2,1.25,false],[.4,.6,2,.42,false]);}
 for(const [x,y,z,i,shadow] of lighting){
  const light=new T.DirectionalLight(x<0?0xe3edff:0xfff6e9,i);light.position.copy(c).add(new T.Vector3(x,y,z).normalize().multiplyScalar(radius*3));light.target.position.copy(c);scene.add(light,light.target);
  if(shadow&&renderer.shadowMap){light.castShadow=true;light.shadow.mapSize.set(options.motion?1024:2048,options.motion?1024:2048);Object.assign(light.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.01,far:radius*6});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=radius*.0007;light.shadow.bias=-.00003;light.shadow.radius=4;}
  lights.push(light);
 }
 const width=options.motion?1280:3840,height=options.motion?720:2160;
 renderer.setPixelRatio(1);renderer.setSize(width,height);renderer.toneMappingExposure=.96;
 let png,subjectMask=null,solarMask=null;
 try{


  const samples=options.motion?[[0,0]]:[[-.14,.10],[.14,.10],[0,-.14]],originals=lights.map(l=>l.position.clone()),acc=document.createElement('canvas');acc.width=width;acc.height=height;const ctx=acc.getContext('2d',{alpha:false});
  for(let j=0;j<samples.length;j++){
   for(let k=0;k<lights.length;k++){const [a,b]=samples[j];lights[k].position.copy(originals[k]).addScaledVector(right,radius*a*(k===1?-1:1)).addScaledVector(vup,radius*b);if(lights[k].shadow)lights[k].shadow.needsUpdate=true;}
   renderer.render(scene,camera);ctx.globalAlpha=1/(j+1);ctx.drawImage(renderer.domElement,0,0,width,height);
  }
  ctx.globalAlpha=1;png=acc.toDataURL('image/png');for(let k=0;k<lights.length;k++)lights[k].position.copy(originals[k]);


  if(options.motion)return {png,captureBounds};
  if(part==='trunk'){
   const saved=[],prior=scene.background,white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide}),black=new T.MeshBasicMaterial({color:0x000000,toneMapped:false,side:T.DoubleSide});
   if(clipRange){for(const m of [white,black])m.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-clipRange[0]),new T.Plane(new T.Vector3(0,-1,0),clipRange[1])];}
   try{scene.background=new T.Color(0);walk98(scene,o=>{if(o.isMesh){saved.push([o,o.material]);o.material=/V60_visual_trunk_photovoltaic_tiles/.test(o.name)?white:black;}});renderer.render(scene,camera);solarMask=renderer.domElement.toDataURL('image/png');}
   finally{for(const [o,m] of saved)o.material=m;scene.background=prior;white.dispose();black.dispose();}
  }


  const saved=[],oldBg=scene.background,mask=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide});
  if(clipRange){mask.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-clipRange[0]),new T.Plane(new T.Vector3(0,-1,0),clipRange[1])];mask.needsUpdate=true;}
  try{scene.background=new T.Color(0);walk98(scene,o=>{if(o.isMesh){saved.push([o,o.material]);o.material=mask;}});renderer.render(scene,camera);subjectMask=renderer.domElement.toDataURL('image/png');}
  finally{for(const [o,m] of saved)o.material=m;scene.background=oldBg;mask.dispose();}
 }
 finally{for(const m of temporaryMaterials)m.dispose();renderer.localClippingEnabled=oldClipping;renderer.toneMappingExposure=oldExposure;if(renderer.shadowMap){renderer.shadowMap.enabled=oldShadow;renderer.shadowMap.type=oldType;}for(const light of lights)light.shadow?.dispose?.();}
 const report=L.model.detailReport||{},detailReport={...report,inventory:undefined};
 const selectionFinish={};for(const a of selected){const k=a.o.userData.v60Finish?.kind;if(k)selectionFinish[k]=(selectionFinish[k]||0)+1;}
 return {png,subjectMask,solarMask,sectionInfo,captureBounds,lightingSamples:3,part,view,meshes:selected.length,bounds:s.toArray(),source:L.assetVariant,detailReport,selectionFinish,collectTruncated,collectSharedSkipped,inventory:selected.map(a=>a.name).slice(0,1000)};
};

if(qaMode){
 let returnProofStates=null,returnMotionStates=null,motionBounds=null;
 window.UniverseReturnProof=async function(view){
  const L=lcSurf(),D=UniverseDragonReturn,vis=L?.model?.returnVisual;if(!vis)throw Error('Original capsule return visual adapter missing');
  if(!returnProofStates){
   const r=D.R+200000,initial={position:[r,0,0],velocity:[0,Math.sqrt(D.MU/r),0]},m=D.create(initial);
   let s=m.snapshot(),clean=s,early=null,peak=s,late=null;
   for(let i=0;i<40000&&!m.done;i++){s=m.step(.5);if(!early&&s.stain>.12&&s.glow>.2)early=s;if(s.heatWm2>peak.heatWm2)peak=s;if(!late&&s.stain>.65&&s.glow<.12)late=s;}
   if(!early||!late||s.phase!=='sea-level-contact')throw Error('Nominal solver proof milestones missing');
   const f=D.create(initial,{condition:'fragile'});let fail=f.snapshot(),onset=null,history=[];for(let i=0;i<180000&&!f.done;i++){fail=f.step(.125);history.push(fail);if(history.length>80)history.shift();if(!onset&&fail.failure==='thermal-breakup'&&fail.t-fail.failedAt>=1)onset=fail;}returnMotionStates=history.slice();
   if(!onset||fail.failure!=='thermal-breakup')throw Error('Failure solver proof milestones missing');
   returnProofStates={clean,early,peak,late,cooled:s,underside:s,'failure-onset':onset,breakup:fail};
  }
  const thermal=returnProofStates[view];if(!thermal)throw Error('Unknown return proof view');
  qaFrozen=true;vis.reset();const visualReport=vis.set(thermal);updateMatrixWorld98(L.lunxRoot,true);
  try{const result=await window.UniverseVehicleInspection('return',view==='underside'?'bottom':'quarter',thermal);return {...result,thermal,visualReport,proofView:view};}
  finally{vis.reset();updateMatrixWorld98(L.lunxRoot,true);}
 };
 window.UniverseReturnMotionProof=async function(index){
  if(!returnMotionStates)await window.UniverseReturnProof('breakup');
  const L=lcSurf(),vis=L.model.returnVisual;
  if(!motionBounds){const bounds=new THREE.Box3();for(const state of [returnMotionStates[0],returnMotionStates.at(-1)]){vis.reset();vis.set(state);updateMatrixWorld98(L.lunxRoot,true);try{const b=(await window.UniverseVehicleInspection('return','quarter',state,{motion:true})).captureBounds;bounds.union(new THREE.Box3(new THREE.Vector3().fromArray(b[0]),new THREE.Vector3().fromArray(b[1])));}finally{vis.reset();}}motionBounds=[bounds.min.toArray(),bounds.max.toArray()];}
  if(index>=returnMotionStates.length)return {done:true,frames:returnMotionStates.length};
  const thermal=returnMotionStates[index];vis.reset();const visualReport=vis.set(thermal);updateMatrixWorld98(L.lunxRoot,true);
  try{const result=await window.UniverseVehicleInspection('return','quarter',thermal,{motion:true,fixedBounds:motionBounds});return {png:result.png,visualReport,t:thermal.t,failedAt:thermal.failedAt,frames:returnMotionStates.length};}finally{vis.reset();updateMatrixWorld98(L.lunxRoot,true);}
 };
}
if(qaMode)window.UniverseCabinCapture=async function(view){const L=lcSurf();if(!L?.model||L.assetVariant!=='falcon-v60')throw Error('Original V60 master required');qaFrozen=true;if(window.UniverseCinematic)await UniverseCinematic.apply(THREE,renderer,worldScene,surfCache.earth,L);L.model.restoreInspectionDetail?.();return UniverseCabinHero.capture(THREE,renderer,worldScene,L,view);};





 var deviceBenchmark=null,lastDeviceBenchmark=null;
 function benchmarkContext(){const s=launchState?.snap,L=lcSurf();return {surface:S.view.currentSurf?.id||null,launch:S.flight.launchActive,phase:s?.phase|| (launchState?'countdown':S.flight.launchActive?'pad':'other'),clock:launchState?.t??null,physicsTime:s?.t??null,camera:window.UniverseLaunchCam?.mode?.()||null,asset:L?.assetVariant||null,assetMode:L?.assetMode||null,gpuFallback:L?.gpuFallback||null,frameGate:launchFrameGate?.report()||null,quality:window.UniverseRuntime?.quality()?.name||null};}



 function surfaceWorkloadInventory(){
  const L=lcSurf();if(!L||!worldCamera)return null;
  updateMatrixWorld98(worldCamera);const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(worldCamera.projectionMatrix,worldCamera.matrixWorldInverse),worldCamera.coordinateSystem);
  const roots=new Map([[L.importedPad,'imported pad'],[L.lunxRoot,'original V60'],[L.siteGrade?.realism?.layer,'site detail']].filter(([o])=>o));
  const categories={},largest=[];






  let truncated=0,sharedSkipped=0,nodesVisited=0;
  const seen=new Set(),stack=[{o:worldScene,label:'other surface'}];
  while(stack.length){
   const item=stack.pop(),o=item.o;
   if(!o||typeof o!=='object'||!o.visible)continue;
   if(seen.has(o)){sharedSkipped++;continue;}
   if(nodesVisited>=250000){truncated+=1+stack.length;break;}
   seen.add(o);nodesVisited++;
   let label=roots.get(o)||item.label;
   if(o.name==='V26_Booster_visual_ROOT')label='booster';
   else if(o.name==='V26_Upper_stack_visual_ROOT')label='upper and Dragon';
   if(o.isMesh&&o.geometry&&o.layers.test(worldCamera.layers)&&(!o.frustumCulled||frustum.intersectsObject(o))){
    const g=o.geometry,available=g.index?.count??g.attributes.position?.count??0,range=g.drawRange||{start:0,count:Infinity},instances=o.isInstancedMesh?o.count:1;
    const count=Math.max(0,Math.min(available-range.start,range.count));
    const tris=Math.floor(count/3)*instances;
    if(tris>0){const rec=categories[label]||(categories[label]={meshes:0,triangles:0});rec.meshes++;rec.triangles+=tris;largest.push({name:o.name||'(unnamed)',category:label,triangles:tris,instances});}
   }
   const kids=Array.isArray(o.children)?o.children:[];
   for(let i=kids.length-1;i>=0;i--)stack.push({o:kids[i],label});
  }
  return {categories,largest:largest.sort((a,b)=>b.triangles-a.triangles).slice(0,15),estimated:true,truncated,sharedSkipped,nodesVisited};
 }
 function sampleDeviceBenchmark(now){
  const b=deviceBenchmark;if(!b)return;
  if(document.hidden||lcSurf()?.assetLoading){b.cancel('Keep the simulator visible and finish loading first.');return;}
  if(b.last!==null){const dt=now-b.last;if(dt>0){b.intervals.push(dt);const phase=launchState?.snap?.phase||(launchState?'countdown':'pad');const p=b.phases[phase]||(b.phases[phase]={frames:0,elapsedMs:0,maxFrameMs:0,triangles:0,calls:0});p.frames++;p.elapsedMs+=dt;p.maxFrameMs=Math.max(p.maxFrameMs,dt);p.triangles+=lastSurfaceRenderStats?.triangles||0;p.calls+=lastSurfaceRenderStats?.calls||0;}}else b.firstFrameLatencyMs=now-b.start;
  b.last=now;
  if(now-b.start>=b.duration&&b.intervals.length>=3)b.finish(now);
 }
 window.UniverseMeasureFPS=function(seconds=15){
  if(qaMode||document.hidden||!S.flight.launchActive||!lcSurf()?.model||lcSurf()?.assetLoading)return Promise.reject(Error('Open the original V60 simulation before benchmarking.'));
  if(deviceBenchmark)return Promise.reject(Error('Benchmark already running'));



  const duration=Math.max(5,Math.min(300,Number(seconds)||15))*1000;
  return new Promise((resolve,reject)=>{
   const b={start:performance.now(),last:null,firstFrameLatencyMs:null,intervals:[],phases:Object.create(null),duration,initial:benchmarkContext(),cancel(message){clearTimeout(b.watchdog);deviceBenchmark=null;reject(Error(message));},finish(now){
    clearTimeout(b.watchdog);
    deviceBenchmark=null;const t=b.intervals.slice().sort((a,c)=>a-c),total=t.reduce((a,c)=>a+c,0);
    if(!t.length||!total){reject(Error('No rendered frames'));return;}
    const end=benchmarkContext(),percentile=p=>t[Math.min(t.length-1,Math.ceil(t.length*p)-1)];
    lastDeviceBenchmark={fps:t.length*1000/total,medianFrameMs:percentile(.5),p95FrameMs:percentile(.95),p99FrameMs:percentile(.99),frames:t.length,firstFrameLatencyMs:b.firstFrameLatencyMs,elapsedMs:now-b.start,initial:b.initial,end,phaseSamples:Object.fromEntries(Object.entries(b.phases).map(([phase,p])=>[phase,{frames:p.frames,fps:p.frames*1000/p.elapsedMs,maxFrameMs:p.maxFrameMs,meanTriangles:p.triangles/p.frames,meanDrawCalls:p.calls/p.frames}])),gpuQueueSkippedFrames:(end.frameGate?.skipped||0)-(b.initial.frameGate?.skipped||0),device:{userAgent:navigator.userAgent,platform:navigator.platform,screen:[screen.width,screen.height],devicePixelRatio:devicePixelRatio},renderer:renderer.isWebGPURenderer?'webgpu':'webgl',resolution:[renderer.domElement.width,renderer.domElement.height],asset:lcSurf()?.assetVariant||null,renderBudget:lcSurf()?.model?.renderBudget?.()||null,renderResolutionScale:displayGovernor?.get().scale||1,rendererMemory:renderer.info?.memory?{...renderer.info.memory}:null,surfaceRender:lastSurfaceRenderStats,workload:surfaceWorkloadInventory(),padBatchStats:lcSurf()?.padBatchStats||null,vehicleBatch:lcSurf()?.vehicleBatch?.report()||null,vehicleLOD:lcSurf()?.vehicleLOD?.report()||null,note:'Measured foreground render-loop completion rate; not GPU-only frame time.'};
    resolve(lastDeviceBenchmark);
   }};
   deviceBenchmark=b;
   b.watchdog=setTimeout(()=>{if(deviceBenchmark===b)b.cancel('No completed rendering interval before benchmark timeout');},duration+120000);
  });
 };
 function installDeviceBenchmarkUI(){
  const btn=document.getElementById('lcBenchmark'),status=document.getElementById('lcBenchmarkStatus'),copy=document.getElementById('lcBenchmarkCopy');if(!btn||!status||!copy)return;
  btn.onclick=async()=>{btn.disabled=true;copy.hidden=true;status.textContent='Measuring 15 seconds of actual rendering…';try{const m=await window.UniverseMeasureFPS(15);status.textContent=m.fps.toFixed(1)+' FPS · p95 '+m.p95FrameMs.toFixed(1)+' ms · '+m.renderer+' · '+m.resolution.join('×');copy.hidden=false;}catch(e){status.textContent=e.message;}finally{btn.disabled=false;}};
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(lastDeviceBenchmark,null,2));status.textContent+=' · report copied';}catch(e){status.textContent+=' · clipboard unavailable';}};
 }
 installDeviceBenchmarkUI();




 if(new URLSearchParams(location.search).get('startupqa')==='1'){
  window.UniverseFreezeStartupQA=function(){qaFrozen=true;if(assetParityEpoch!==null){S.clock.simMs=assetParityEpoch;updatePositions();syncClockUI();}};


  window.UniverseVehicleBatchComparisonQA=function(){
   const L=lcSurf();if(!S.flight.launchActive||!L?.model||L.assetLoading||renderer.isWebGPURenderer)throw Error('Original WebGL launch scene required');
   qaFrozen=true;updateSurface(0);updateLaunch(0);updateSiteTags();
   const url=new URL(location.href),originalURL=url.href;
   const pos=worldCamera.position.clone(),rot=worldCamera.quaternion.clone(),fov=worldCamera.fov;
   const target=L.padPos.clone().add(new THREE.Vector3(0,32,0));
   try{
    selectWorldKind('surface');worldRoot.position.set(0,0,0);  worldCamera.position.copy(target).add(new THREE.Vector3(95,45,100));lookAt98(worldCamera,target);worldCamera.fov=52;worldCamera.updateProjectionMatrix();updateMatrixWorld98(worldCamera,true);
    L.model.updateLighting?.(worldCamera,true);
    url.searchParams.set('vehiclebatch','0');history.replaceState(history.state,'',url);renderSurfaceFrame(true);
    const captures=[];
    for(const enabled of [false,true,false]){
     url.searchParams.set('vehiclebatch',enabled?'1':'0');history.replaceState(history.state,'',url);
     renderSurfaceFrame(true);
     captures.push({png:renderer.domElement.toDataURL('image/png'),status:UniverseStatus(),width:renderer.domElement.width,height:renderer.domElement.height,batch:enabled?L.vehicleBatch?.report()||null:null});
    }
    return captures;
   }finally{
    history.replaceState(history.state,'',originalURL);worldCamera.position.copy(pos);worldCamera.quaternion.copy(rot);worldCamera.fov=fov;worldCamera.updateProjectionMatrix();updateMatrixWorld98(worldCamera,true);
   }
  };


  window.UniverseVehicleLODComparisonQA=async function(){
   const L=lcSurf();if(!S.flight.launchActive||!L?.model||L.assetLoading||renderer.isWebGPURenderer)throw Error('Original WebGL launch scene required');
   qaFrozen=true;updateSurface(0);updateLaunch(0);updateSiteTags();
   const url=new URL(location.href),originalURL=url.href;
   const pos=worldCamera.position.clone(),rot=worldCamera.quaternion.clone(),fov=worldCamera.fov,mask=worldCamera.layers.mask;
   const quality=SETTINGS.quality;
   const target=L.padPos.clone().add(new THREE.Vector3(0,32,0));
   const originals=new Map();walk98(L.lunxRoot,o=>{if(o.isMesh)originals.set(o,o.geometry);});
   try{
    selectWorldKind('surface');worldRoot.position.set(0,0,0);  SETTINGS.quality='auto';worldCamera.position.copy(target).add(new THREE.Vector3(95,45,100));lookAt98(worldCamera,target);worldCamera.fov=52;worldCamera.layers.set(0);worldCamera.updateProjectionMatrix();updateMatrixWorld98(worldCamera,true);
    L.model.updateLighting?.(worldCamera,true);
    url.searchParams.set('vehiclebatch','0');url.searchParams.set('vehiclelod','0');history.replaceState(history.state,'',url);
    L.vehicleLOD?.dispose();L.vehicleLOD=window.UniverseSceneryLOD?UniverseSceneryLOD.createVehicle(THREE,L.lunxRoot,!!window.UniverseRuntime?.constrained  ,()=>Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean)):null;L.vehicleLODFailed=false;
    const started=performance.now();let prep;
    do{
     try{L.vehicleLOD.prepare(worldCamera,renderer.domElement.height,'auto');prep=L.vehicleLOD.report();}finally{L.vehicleLOD.restore();}
     if(prep.unavailable||(!prep.pending&&(prep.queuedCandidates===0||prep.bytes>=prep.maxBytes)))break;
     await new Promise(resolve=>setTimeout(resolve,150));
    }while(performance.now()-started<30000);
    const warmup={...prep,elapsedMs:performance.now()-started};
    renderSurfaceFrame(true,true);
    const captures=[];
    for(const enabled of [false,true,false]){
     url.searchParams.set('vehiclelod',enabled?'1':'0');history.replaceState(history.state,'',url);
     renderSurfaceFrame(true,true);
     captures.push({png:renderer.domElement.toDataURL('image/png'),status:UniverseStatus(),width:renderer.domElement.width,height:renderer.domElement.height,lod:enabled?L.vehicleLOD?.report()||null:null});
    }
    return {captures,warmup,originalsRestored:[...originals].every(([o,g])=>o.geometry===g)};
   }finally{
    L.vehicleLOD?.restore();L.vehicleLOD?.dispose();L.vehicleLOD=null;L.vehicleLODFailed=false;SETTINGS.quality=quality;
    history.replaceState(history.state,'',originalURL);worldCamera.position.copy(pos);worldCamera.quaternion.copy(rot);worldCamera.fov=fov;worldCamera.layers.mask=mask;worldCamera.updateProjectionMatrix();updateMatrixWorld98(worldCamera,true);
   }
  };


  window.UniverseAssetParityFrameQA=function(view='wide'){
   const L=lcSurf();if(!S.flight.launchActive||!L?.model||L.assetLoading||renderer.isWebGPURenderer)throw Error('Assembled WebGL launch scene required');
   qaFrozen=true;if(assetParityEpoch===null)throw Error('Fixed parity epoch required');S.clock.simMs=assetParityEpoch;updatePositions();updateSurface(0);updateLaunch(0);updateSiteTags();
   const pos=worldCamera.position.clone(),rot=worldCamera.quaternion.clone(),fov=worldCamera.fov;
   const views={wide:[32,95,45,100],engine:[3,14,6,18],dragon:[63,16,7,22]};
   if(!Object.hasOwn(views,view))throw Error('Invalid parity view');
   const [height,x,y,z]=views[view],target=L.padPos.clone().add(new THREE.Vector3(0,height,0));
   try{
    selectWorldKind('surface');worldRoot.position.set(0,0,0);  worldCamera.position.copy(target).add(new THREE.Vector3(x,y,z));lookAt98(worldCamera,target);worldCamera.fov=52;worldCamera.updateProjectionMatrix();updateMatrixWorld98(worldCamera,true);
    L.model.updateLighting?.(worldCamera,true);
    renderSurfaceFrame(true);renderSurfaceFrame(true);
    return {png:renderer.domElement.toDataURL('image/png'),width:renderer.domElement.width,height:renderer.domElement.height,view,date:new Date(S.clock.simMs).toISOString(),camera:worldCamera.position.toArray(),orientation:worldCamera.quaternion.toArray(),mode:L.assetMode,render:lastSurfaceRenderStats};
   }finally{worldCamera.position.copy(pos);worldCamera.quaternion.copy(rot);worldCamera.fov=fov;worldCamera.updateProjectionMatrix();updateMatrixWorld98(worldCamera,true);}
  };
  window.UniverseStartupFrameQA=async function(){
   if(!S.flight.launchActive||!lcSurf()?.model||lcSurf().assetLoading)throw Error('Original launch scene not ready');
   qaFrozen=true;updateSurface(0);updateLaunch(0);updateSiteTags();
   renderSurfaceFrame();
   if(renderer.isWebGPURenderer&&renderer.backend?.device?.queue)await renderer.backend.device.queue.onSubmittedWorkDone();
   const png=renderer.domElement.toDataURL('image/png');finishLaunchFirstFrame(lcSurf());return {png,status:UniverseStatus(),width:renderer.domElement.width,height:renderer.domElement.height};
  };
 }

 window.UniverseStatus=function(){var L=lcSurf();return {  runtimeBudget:window.UniverseRuntime?.report()||null,ephemeris:window.UniverseEphemeris?.report?.()||null,flightWorker:launchState?.mission?.report?.()||null,returnWorker:launchState?.returnMission?.report?.()||null,renderResolution:{scale:displayGovernor?.get().scale||1,pixelRatio:renderer.getPixelRatio(),width:renderer.domElement.width,height:renderer.domElement.height},shaderWarmup:L?.effectWarmup?.report()||null,renderGraph:Object.assign({},renderGuardStats98),renderGraph100:window.UniverseRenderGuard100?.stats?Object.assign({},window.UniverseRenderGuard100.stats):null,shadowRefresh:L?.liveSiteLighting?.shadowCadence?.report()||null,hiddenObservatoryFrames,surfaceRender:S.flight.launchActive?lastSurfaceRenderStats:null,vehicleLOD:L?.vehicleLOD?.report()||null,resourceResidency:{terrainCache:window.UniverseTerrain?.terrainCacheStats?.()||null,earth:L?.continuous?.residency?.()||null,fluid:L?.fx?{pad:!!L.fx.pad,land:!!L.fx.land,allocations:L.fx.allocations,releases:L.fx.releases,domains:[L.fx.pad,L.fx.land].filter(Boolean).map(v=>({grid:v.n,backend:v.cpuWorker?'cpu-worker':v.cpu?'cpu-main':'gpu',readbackBytes:v.readbackBytes||0,readbackSteps:v.readbackSteps||0,densitySupport:v.densitySupport||null,fluidStateLoss:v.fluidStateLoss||null,workerFailures:v.cpuWorkerFailures||0,checkpointAgeSteps:v.fluidCheckpointAgeSteps||0}))}:null,idleEffects:L?{flame:!!L.flame?.visible,flame2:!!L.flame2?.visible,smoke:!!L.smokeCloud?.visible,smokeState266:L.smokeCloud?.userData?.state?{radius:+L.smokeCloud.userData.state.radius.toFixed(1),opacity:+L.smokeCloud.userData.state.opacity.toFixed(3),ageS:+L.smokeCloud.userData.state.ageS.toFixed(1)}:null,activeJets266:window.__UniverseActiveJets??null,landingSmoke:!!L.smokeCloudLZ?.visible,deluge:!!L.deluge?.visible,legacyOpacity:Math.max(0,...(L.smoke||[]).map(s=>s.material.opacity))}:null},clock:{paused:S.clock.paused,speed:S.clock.speed,profile:clockProfile,direction:S.clock.dirSign,renderedFrames,earth:planetRecs.earth.tiltG.position.toArray(),earthSpin:planetRecs.earth.mesh.rotation.y,camera:camera.position.toArray()},renderer:window.UniverseGPU?(UniverseGPU.deviceLost?'webgpu-lost':'webgpu'):'webgl',surface:S.view.currentSurf?.id||null,terrain:S.view.currentSurf?.customTerrain?S.view.currentSurf.customTerrain.source:(S.view.currentSurf?.realDem?.source||null),customSite:S.view.currentSurf?.customTerrain?{name:S.view.currentSurf.customTerrain.name,lat:S.view.currentSurf.customTerrain.lat,lon:S.view.currentSurf.customTerrain.lon,baseElevationM:S.view.currentSurf.customTerrain.baseElevationM}:null,launch:S.flight.launchActive,pad:!!L?.importedPad,padHeight:L?.importedPad?.userData.height||0,padDeck:L?.padDeckY??null,padFoundation:L?.importedPad?.position.y??null,padAnchor:L?.importedPad?.userData.anchorName||null,siteGrade:window.UniverseSiteGrade?.report(L?.siteGrade)||null,foundations:L?.foundationReport||null,landing:L?.landingReport||null,model:!!L?.model,clips:L?.model?.clips?.length||0,assetVariant:L?.assetVariant||null,batchStats:L?.model?.batchStats||null,padBatchStats:L?.padBatchStats||null,transmissionGate:L?.transmissionGate||null,vehicleBatch:L?.vehicleBatch?.report()||null,regionalTiles:surfCache.earth?.userData.regionalTiles?.ready||0,terrainStitched:!!surfCache.earth?.userData.regionalTiles?.stitched,siteImagery:surfCache.earth?.userData.siteImagery?{pixels:surfCache.earth.userData.siteImagery.pixels,span:surfCache.earth.userData.siteImagery.span}:null,roadMaterials:L?.siteGrade?.roadMaterials||0,regionalBackdrop:!!surfCache.earth?.userData.earthBackdrop?.ready,continuousEarth:!!L?.continuous?.ready,globalRelief:!!L?.continuous?.relief,globalTiles:L?.continuous?.tiles?.stats||null,fluidBackend:L?.fx?.pad?.cpu?'cpu':L?.fx?.pad?.ready?'webgpu':'fallback',assetLoading:!!L?.assetLoading,assetError:L?.assetError||null,originalAssembly:L?.originalAssembly||null,assetDownload:L?.assetDownloadMetrics||null,assetStorage:L?.assetStorage||null,assetMode:L?.assetMode||null,gpuFallback:L?.gpuFallback||null,gpuAdmission:window.LunxAssets?.gpuAdmissionReport235?.()||null,assetAssemblies:L?.assetAssemblies||null,  renderBudget:L?.model?.renderBudget?.()||null,frameGate236:(typeof launchFrameGate!=='undefined'&&launchFrameGate)?launchFrameGate.report():null,frameRoute236:S.frame?.route??null,renderPerformance:{fps:perfState.fps??null, drawCalls:lastSurfaceRenderStats?.calls??renderer.info?.render?.calls??null,triangles:lastSurfaceRenderStats?.triangles??renderer.info?.render?.triangles??null,scope:lastSurfaceRenderStats?'all-surface-passes':'last-pass',geometries:renderer.info?.memory?.geometries??null,textures:renderer.info?.memory?.textures??null},landingExhaust:L?.model?.landingExhaustReport?.()||null,heavy:L?.model?.heavy?.report?.()||null,heavyVehicle:L?.heavyVehicle||null,followCore:launchState?.followCore||null,cores:launchState?.snap?.cores?.map(c=>({id:c.id,phase:c.phase,throttle:c.throttle,enginesLit:c.enginesLit,altitude:c.altitude,downrangeM:c.downrangeM,landingSite:c.landingSite?.name}))||null,launch:S.flight.launchActive,launchActive:S.flight.launchActive,launchPhase:launchTelemetry.phase,launchClock:launchTelemetry.clock, simDate:S.clock.simMs,jumpHeight:jumpHeight, surf:S.view.surfaceActive?{x:+surfPos.x.toFixed(2),z:+surfPos.z.toFixed(2),eyeY:+worldCamera.position.y.toFixed(2),simS:+surfSimS.toFixed(3),walking:walking,bob:+((walkBob||0)).toFixed(3),g:+((surfaceGravity(S.view.currentSurf.id)||0)).toFixed(3)}:null,simLocation:simLocationId,orbit:S.flight.simOrbit?{id:S.flight.simOrbit.id,orbitKm:S.flight.simOrbit.orbitKm}:null,destinationPicker:!!document.getElementById('destPicker')?.hidden===false,interruption:interruptionGuard?interruptionGuard.report():null};};










window.UniverseSurfacePassReport=function(){
 return window.UniverseSurfacePasses?UniverseSurfacePasses.report(surfacePassCtx()):{error:'module unavailable'};
};
window.UniverseSceneCensus=function(){
  function trisOf(g){if(!g||!g.attributes||!g.attributes.position)return 0;var idx=g.index;return idx?Math.round(idx.count/3):Math.round(g.attributes.position.count/3);}
  function censusScene(sc,refCam){
    if(!sc)return {buckets:{},total:{meshes:0,tris:0,visibleMeshes:0,visibleTris:0,instancedMeshes:0},detail:{bySub:{},byKind:{},byRegion:{},inCabin:{meshes:0,tris:0,visibleTris:0},byAssembly:{}},cam:null,nodesVisited:0,truncated:0,sharedSkipped:0,invalidSkipped:0};
    var buckets={},total={meshes:0,tris:0,visibleMeshes:0,visibleTris:0,instancedMeshes:0};



    var detail={bySub:{},byKind:{},byRegion:{},inCabin:{meshes:0,tris:0,visibleTris:0},byAssembly:{}};
    function addTo(map,key,t,vis,mult){var e=map[key];if(!e)e=map[key]={meshes:0,tris:0,visibleMeshes:0,visibleTris:0};e.meshes++;e.tris+=t*mult;if(vis){e.visibleMeshes++;e.visibleTris+=t*mult;}}










    var nodesVisited=0,truncated=0,sharedSkipped=0,invalidSkipped=0;
    var seen=new Set(),stack=[{o:sc,depth:0,top:sc,sub:sc,ancVis:true,ancCabin:false,assembly:'other'}];
    while(stack.length){
      var item=stack.pop(),o=item.o;
      if(!o||typeof o!=='object'){invalidSkipped++;continue;}
      if(seen.has(o)){sharedSkipped++;continue;}
      if(nodesVisited>=250000){truncated+=1+stack.length;break;}
      seen.add(o);nodesVisited++;
      var top=item.depth===1?o:item.top;
      var sub=item.depth===1||item.depth===2?o:item.sub;
      var selfAssembly=o===sc?'other':(/V26_Booster_visual_ROOT/.test(o.name||'')?'booster':/V26_Upper_stack_visual_ROOT/.test(o.name||'')?'upper':item.assembly);
      if(o.isMesh||o.isInstancedMesh){
        var key=(top===sc)?'(scene-root)':(top.name||top.type||'unnamed');
        var b=buckets[key];if(!b)b=buckets[key]={meshes:0,tris:0,visibleMeshes:0,visibleTris:0,instancedMeshes:0,prefixes:{}};
        var t=trisOf(o.geometry),mult=(o.isInstancedMesh&&o.count)?o.count:1,tt=t*mult;
        var vis=!!(o.visible&&item.ancVis);
        b.meshes++;b.tris+=tt;if(vis){b.visibleMeshes++;b.visibleTris+=tt;}
        if(o.isInstancedMesh)b.instancedMeshes++;
        total.meshes++;total.tris+=tt;if(vis){total.visibleMeshes++;total.visibleTris+=tt;}
        if(o.isInstancedMesh)total.instancedMeshes++;
        var pre=String(o.name||'unnamed').split('_').slice(0,2).join('_')||'unnamed';
        var pr=b.prefixes[pre];if(!pr)pr=b.prefixes[pre]={meshes:0,tris:0,visibleTris:0};
        pr.meshes++;pr.tris+=tt;if(vis)pr.visibleTris+=tt;
        addTo(detail.bySub,String((top===sc?'(root)':(top.name||'?'))+' / '+(sub.name||sub.type||'?')),t,vis,mult);
        var fin=o.userData&&o.userData.v60Finish;
        if(fin){if(fin.kind)addTo(detail.byKind,String(fin.kind),t,vis,mult);if(fin.region)addTo(detail.byRegion,String(fin.region),t,vis,mult);}
        addTo(detail.byAssembly,selfAssembly,t,vis,mult);
        if(item.ancCabin){detail.inCabin.meshes++;detail.inCabin.tris+=tt;if(vis)detail.inCabin.visibleTris+=tt;}
      }
      var childCtx={depth:item.depth+1,top:top,sub:sub,
        ancVis:item.ancVis&&(o===sc||!!o.visible),
        ancCabin:item.ancCabin||(o!==sc&&/DragonCabin_Interior/.test(o.name||'')),
        assembly:selfAssembly};
      var kids=Array.isArray(o.children)?o.children:[];
      for(var ci=kids.length-1;ci>=0;ci--)stack.push({o:kids[ci],depth:childCtx.depth,top:childCtx.top,sub:childCtx.sub,ancVis:childCtx.ancVis,ancCabin:childCtx.ancCabin,assembly:childCtx.assembly});
    }
    return {buckets:buckets,total:total,detail:detail,cam:refCam?refCam.position.toArray().map(function(v){return +v.toFixed(2);}):null,nodesVisited:nodesVisited,truncated:truncated,sharedSkipped:sharedSkipped,invalidSkipped:invalidSkipped};
  }
  var info=renderer.info||{};


  var rootsTruncated=0;
  function namesOf(list){var a=Array.isArray(list)?list:[];if(a.length>1024)rootsTruncated+=a.length-1024;return a.slice(0,1024).map(o=>o?.name||o?.type);}
  function externalOf(list){var a=Array.isArray(list)?list:[];if(a.length>1024)rootsTruncated+=a.length-1024;return a.slice(0,1024).filter(o=>o!==worldRoot).map(o=>o?.name||o?.type);}
  function censusKind(kind){var kids=(worldRoot?.children||[]).filter(o=>o.userData?.worldKind===kind);
   return censusScene({name:'worldRoot:'+kind,children:kids,visible:true},worldCamera);}
  var surfaceCensus=censusKind('surface'),destinationCensus=censusKind('destination'),observatoryCensus=censusScene(scene,camera);
  var rootsList={worldScene:namesOf(worldScene?.children),worldRoot:namesOf(worldRoot?.children),surface:namesOf((worldRoot?.children||[]).filter(o=>o.userData?.worldKind==='surface')),destination:namesOf((worldRoot?.children||[]).filter(o=>o.userData?.worldKind==='destination'))};
  var externalAdds={worldScene:externalOf(worldScene?.children)};
  return {surface:surfaceCensus,destination:destinationCensus,oneScene:(window.UniverseWorldScene?window.UniverseWorldScene.describe():null),  observatory:observatoryCensus,roots:rootsList,rootsTruncated:rootsTruncated,frame:(window.UniverseMetreFrame?window.UniverseMetreFrame.describe():null),externalAdds:externalAdds,
    fps:perfState.fps!=null?+perfState.fps.toFixed(4):null,
    calls:info.render?info.render.calls:null,rtTris:info.render?info.render.triangles:null,
    geometries:info.memory?info.memory.geometries:null,textures:info.memory?info.memory.textures:null};
};
 if(!isSimulationEntry())updatePositions();   setSpeed(S.clock.speed,true); syncMotionUI(); syncClockUI(); applySettings(); syncFollowHud(); measureLabelClear(); updateTelemetry(); var _ls=document.getElementById('appLoading');if(_ls)_ls.remove(); frameRequest=requestAnimationFrame(animate);










var _resizeKey='',_resizeQueued=false,_resizeTrailing=false,_resizeRepainting=false;
function scheduleResize(){
 if(_resizeQueued){_resizeTrailing=true;return;}
 _resizeQueued=true;
 try{resizeViewport();}catch(e){ }
 requestAnimationFrame(()=>{_resizeQueued=false;
  if(_resizeTrailing){_resizeTrailing=false;scheduleResize();}});
}
function resizeRepaint213(){
 if(_resizeRepainting||qaFrozen||document.hidden)return 'skip';
 if(!window.UniverseEntry?.chosen||!(renderedFrames>0))return 'skip';
 _resizeRepainting=true;
 try{
  var sim=typeof isSimulationEntry==='function'&&isSimulationEntry();
  var route;
  if(S.view.destinationView&&(S.flight.physicalTransfer||S.flight.simOrbit||S.flight.travelAnim||sim)){
   renderDestinationFrame();route='destination';
  }else if(S.view.surfaceActive){
   renderSurfaceFrame();route='surface';
  }else if(sim||S.flight.launchActive){
   route='sim-hold';
  }else{
   renderer.render(scene,camera);route='observatory';
  }
  window.__resizeRepaint213={route:route,w:innerWidth,h:innerHeight,at:performance.now()};
  return route;
 }catch(e){
  window.__resizeRepaint213={route:'error',message:String(e&&e.message||e).slice(0,200)};
  return 'error';
 }finally{_resizeRepainting=false;}
}
function resizeViewport(){if(qaFrozen)return;var _rk=innerWidth+'x'+innerHeight+'@'+(window.devicePixelRatio||1);if(_rk===_resizeKey)return;


 if(interruptionGuard&&(interruptionGuard.has('context-lost')||interruptionGuard.has('webgpu-lost'))){window.__resizeDeferred=true;return;}
 _resizeKey=_rk;
 syncDisplayScale();camera.aspect=innerWidth/innerHeight;camera.fov=fitFov();camera.updateProjectionMatrix();worldCamera.aspect=innerWidth/innerHeight;worldCamera.updateProjectionMatrix();  renderer.setSize(innerWidth,innerHeight);measureLabelClear();resizeRepaint213()}
addEventListener('resize',scheduleResize);
addEventListener('orientationchange',scheduleResize);
window.visualViewport?.addEventListener('resize',scheduleResize);

(function armDprWatch(){try{var mq=matchMedia('(resolution: '+window.devicePixelRatio+'dppx)');var onChange=function(){resizeViewport();armDprWatch();};if(mq.addEventListener)mq.addEventListener('change',onChange,{once:true});else if(mq.addListener)mq.addListener(onChange);}catch(e){}})();
})();


var _mobileChromeStripped=true;

