/* observation generated; do not edit. */
window.__UNIVERSE_ENTRY_LOCK='observation';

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

PLANETS=[
 {id:'mercury',name:'Mercury',a:0.38709927,e:0.20563593,I:7.00497902,L:252.25032350,lp:77.45779628,om:48.33076593,period:87.969,rates:[0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081],t2:[0.38709843,0.20563661,7.00559432,252.25166724,77.45771895,48.33961819,0.00000000,0.00002123,-0.00590158,149472.67486623,0.15940013,-0.12214182],rotH:1407.51,tilt:0.03,rotLabel:'58.65 days sidereal (solar day 176 days)',diam:'4,879 km',mass:'3.30×10²³ kg',grav:'3.7 m/s²',temp:'167 °C mean',atmo:'Trace exosphere (O₂, Na, H)',moons:0,color:0x9ca3af,vr:0.9,fact:'The fastest planet — it races around the Sun in 88 days, yet its surface swings from 430 °C by day to −180 °C at night. Its orbit is the most eccentric of any planet (e = 0.206). It spins once in 58.65 days — exactly 3 rotations per 2 orbits — so one solar day, sunrise to sunrise, lasts 176 Earth days.'},
 {id:'venus',name:'Venus',a:0.72333566,e:0.00677672,I:3.39467605,L:181.97909950,lp:131.60246718,om:76.67984255,period:224.701,rates:[0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418],t2:[0.72332102,0.00676399,3.39777545,181.97970850,131.76755713,76.67261496,-0.00000026,-0.00005107,0.00043494,58517.81560260,0.05679648,-0.27274174],rotH:-5832.6,tilt:177.36,diam:'12,104 km',mass:'4.87×10²⁴ kg',grav:'8.9 m/s²',temp:'465 °C',atmo:'96.5% CO₂, thick H₂SO₄ clouds',moons:0,color:0xf59e0b,vr:1.45,fact:'The hottest planet. A crushing CO₂ atmosphere traps heat at 465 °C, and Venus spins backwards (retrograde) so slowly that its sidereal day, 243 Earth days, is longer than its year.'},
].concat(PLANETS,[
 {id:'saturn',name:'Saturn',a:9.53667594,e:0.05386179,I:2.48599187,L:49.95424423,lp:92.59887831,om:113.66242448,period:10759.22,rates:[-0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794],t2:[9.54149883,0.05550825,2.49424102,50.07571329,92.86136063,113.63998702,-0.00003065,-0.00032044,0.00451969,1222.11494724,0.54179478,-0.25015002,0.00025899,-0.13434469,0.87320147,38.35125000],rotH:10.656,tilt:26.73,diam:'116,460 km',mass:'5.68×10²⁶ kg',grav:'10.4 m/s²',temp:'−140 °C cloud tops',atmo:'96% H₂, 3% He',moons:293,color:0xe7d8a8,vr:3.5,rings:true,fact:'Famous for rings of ice and rock spanning 280,000 km, yet in places only about 10 metres thick. Saturn has 293 known moons — more than any other planet.'},
 {id:'uranus',name:'Uranus',a:19.18916464,e:0.04725744,I:0.77263783,L:313.23810451,lp:170.95427630,om:74.01692503,period:30688.5,rates:[-0.00196176,-0.00004397,-0.00242939,428.48202785,0.40805281,0.04240589],t2:[19.18797948,0.04685740,0.77298127,314.20276625,172.43404441,73.96250215,-0.00020455,-0.00001550,-0.00180155,428.49512595,0.09266985,0.05739699,0.00058331,-0.97731848,0.17689245,7.67025000],rotH:-17.24,tilt:97.77,diam:'50,724 km',mass:'8.68×10²⁵ kg',grav:'8.9 m/s²',temp:'−195 °C',atmo:'83% H₂, 15% He, 2% CH₄',moons:29,color:0x67e8f9,vr:2.35,rings:true,thin:true,fact:'An ice giant tipped on its side — it rolls around the Sun at a 97.77° tilt with retrograde rotation, so its poles take turns facing the Sun for 21 years at a time.'},
 {id:'neptune',name:'Neptune',a:30.06992276,e:0.00859048,I:1.77004347,L:-55.12002969,lp:44.96476227,om:131.78422574,period:60182,rates:[0.00026291,0.00005105,0.00035372,218.45945325,-0.32241464,-0.00508664],t2:[30.06952752,0.00895439,1.77005520,304.22289287,46.68158724,131.78635853,0.00006447,0.00000818,0.00022400,218.46515314,0.01009938,-0.00606302,-0.00041348,0.68346318,-0.10162547,7.67025000],rotH:16.11,tilt:28.32,diam:'49,244 km',mass:'1.02×10²⁶ kg',grav:'11.2 m/s²',temp:'−200 °C',atmo:'80% H₂, 19% He, 1% CH₄',moons:16,color:0x2563eb,vr:2.25,fact:'The windiest planet, with storms up to 2,100 km/h. It was found by mathematics — predicted from wobbles in Uranus’s orbit before anyone saw it (1846).'}]);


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

var DWARFS=[
 {id:'ceres',name:'Ceres',a:2.76555260,e:0.07969230,I:10.58802780,L:158.745540,lp:153.542841,om:80.248626820432,period:1679.8531,rotH:9.07,tilt:4,diam:'940 km',mass:'9.38×10²⁰ kg',grav:'0.28 m/s²',temp:'−105 °C mean',atmo:'Trace water vapour',moons:0,color:0xa8a29e,vr:0.55,fact:'The largest object in the asteroid belt and the only dwarf planet in the inner solar system. NASA’s Dawn spacecraft orbited it in 2015 and found bright salt deposits in Occator Crater.'},
 {id:'pluto',name:'Pluto',a:39.482,e:0.2488,I:17.16,L:238.929,lp:224.069,om:110.299,period:90560,rotH:153.293,tilt:119.51,rotLabel:'6.387 days (retrograde to orbit; IAU positive-pole system)',diam:'2,377 km',mass:'1.30×10²² kg',grav:'0.62 m/s²',temp:'−229 °C mean',atmo:'Thin N₂, CH₄, CO',moons:5,color:0xd6c3a3,vr:0.7,fact:'A Kuiper Belt world with a heart-shaped nitrogen glacier, Sputnik Planitia. New Horizons flew past in 2015. Its large moon Charon is half its size — they orbit a point in space between them. Its IAU positive pole (RA 132.993°, Dec −6.163°) tips it 119.5° to its orbit, and its prime meridian is the mean sub-Charon meridian, so Sputnik Planitia sits near longitude 180° on the anti-Charon face.'},
 {id:'haumea',name:'Haumea',a:43.06029024,e:0.19444301,I:28.20847393,L:192.007688,lp:362.476603,om:121.78605613294,period:103208.1173,rotH:3.915,tilt:76.8,tiltLabel:'76.8° to ecliptic (87.1° to orbit)',diam:'2,322 × 1,704 × 1,026 km (triaxial)',mass:'4.0×10²¹ kg',grav:'≈0.4 m/s²',temp:'−241 °C',atmo:'None known',moons:2,color:0xe7e5e4,vr:0.5,rings:true,fact:'One of the fastest-spinning large bodies known — a 3.915-hour day has stretched it into a triaxial rugby ball, semi-axes 1,161 × 852 × 513 km measured by the 2017 stellar occultation (Ortiz et al., Nature). Its spin pole (RA 282.9°, Dec −9.7°, from the satellite orbits — Proudfoot et al. 2024) tips it 87° to its orbit, so the ring and rugby-ball equator stand nearly edge-on to the ecliptic. It has a narrow ring at 2,287 km and two moons, Hiʻiaka and Namaka. No resolved surface imagery exists, so the globe is uniform catalogue colour in its measured shape.'},
 {id:'makemake',name:'Makemake',a:45.57093317,e:0.15888900,I:29.02785604,L:155.390329,lp:376.387107,om:79.294833820941,period:112364.8069,rotH:22.8266,tilt:0,rotLabel:'22.83 h (double-peaked; 11.41 h single-peak alias)',tiltLabel:'Unknown — likely 63–87° to ecliptic if aligned with MK2’s orbit; placeholder axis shown',diam:'1,434 × ~1,420 km (equatorial × polar)',mass:'≈3×10²¹ kg',grav:'≈0.4 m/s²',temp:'−239 °C',atmo:'Possible thin N₂ (seasonal)',moons:1,color:0xd97706,vr:0.5,fact:'A red, methane-covered Kuiper Belt dwarf planet, discovered in 2005 — one of the discoveries that led to Pluto’s reclassification. The 2011 stellar occultation shows it nearly spherical: equatorial diameter 1,434 km, polar about 1,420 km (flattening ~1%). It has one known moon, MK2. Its day is 22.8266 h in the double-peaked light-curve solution (Hromakina et al. 2019; the 11.4133 h single-peak alias is not excluded). Its spin pole has never been measured — MK2’s near-edge-on orbit implies a high tilt, 63–87° to the ecliptic if the axis aligns with the moon’s orbit (Parker et al. 2016), with a mirror ambiguity — so the axis drawn here is a disclosed ecliptic-north placeholder, not a measurement. No resolved surface imagery exists, so the globe is uniform catalogue colour.'},
 {id:'eris',name:'Eris',a:67.93394688,e:0.43823853,I:43.92582795,L:21.578056,lp:186.799694,om:36.004770444172,period:204516.6629,rotH:378.861576,tilt:78.3,rotLabel:'15.786 days (synchronous with Dysnomia)',tiltLabel:'≈78.3° to orbit (assumed — Dysnomia orbit pole; 61.6° to ecliptic)',diam:'2,326 km',mass:'1.66×10²² kg',grav:'0.82 m/s²',temp:'−231 °C mean',atmo:'Possible thin N₂ (seasonal)',moons:1,color:0xd4d4d8,vr:0.55,fact:'The most massive dwarf planet — slightly heavier than Pluto. Its 2005 discovery triggered the IAU vote that reclassified Pluto. The 2010 stellar occultation measured it close to spherical, 2,326 ± 12 km across (Sicardy et al. 2011) — the sphere here is the measured shape. Its moon is Dysnomia, and Eris is tidally locked to it: one rotation takes 15.786 days, the same as Dysnomia’s orbit (Szakáts et al. 2023; Bernstein et al. 2023) — a double-synchronous pair like Pluto–Charon, not the ~26 h day once quoted. Eris passed aphelion in 1977 and is now about 95 AU from the Sun — the most distant dwarf planet in the scene, over twice the current distance of Pluto. Its pole is assumed aligned with Dysnomia’s orbit pole (RA 36.17°, Dec 44.51°; Holler et al. 2021), tipping it ≈78° to its orbit. No resolved surface imagery exists, so the globe is uniform catalogue colour.'}];


var MOONS=[
 {n:'Moon',p:'earth',d:3474,per:27.3217,dist:384400,c:0xd1d5db,f:'Earth’s only natural satellite. It stabilises our axial tilt, drives the tides, and is drifting away at 3.8 cm per year. It rotates once per orbit, keeping the same face to Earth on average — but not exactly: libration rocks that face by up to ±7.9° in longitude and ±6.7° in latitude over each month (its spin is steady while its orbital speed and tilt vary), so over time we see 59% of its surface. Watch the limb features rock as you warp time.'}];

MOONS.push(
 {n:'Phobos',p:'mars',d:22,per:0.3187,dist:9376,c:0xb45309,f:'A lumpy, cratered moon orbiting Mars faster than the planet rotates — it rises in the west. Tides are slowly dragging it inward; it will one day shatter into a ring.'},
 {n:'Deimos',p:'mars',d:12.5,dims:'16.1 × 11.8 × 10.2 km (triaxial)',per:1.2624,dist:23463,c:0xd6d3d1,f:'The smaller, smoother outer moon of Mars, coated in dust that fills its craters. A triaxial ellipsoid 16.1 × 11.8 × 10.2 km (spacecraft shape model), long axis pointing at Mars. Named for the Greek god of dread, brother of Phobos (fear).'},
 {n:'Io',p:'jupiter',d:3643,per:1.7691,dist:421700,c:0xfde047,f:'The most volcanically active body in the solar system — over 400 volcanoes driven by tidal squeezing from Jupiter, Europa and Ganymede.'},
 {n:'Europa',p:'jupiter',d:3122,per:3.5512,dist:671034,c:0xe0f2fe,f:'An ice shell hides a global saltwater ocean holding perhaps twice Earth’s water. NASA’s Europa Clipper, launched 14 Oct 2024, arrives in 2030 to investigate its habitability. Its eccentric orbit (e = 0.009) swings its distance from Jupiter between 665k and 677k km and rocks its locked face by ±1.1° — both in the drawn orbit outside the cached Horizons window too.'},
 {n:'Ganymede',p:'jupiter',d:5268,per:7.1546,dist:1070412,c:0xa8a29e,f:'The largest moon in the solar system — bigger than Mercury — and the only moon with its own internal magnetic field. It also hides a deep subsurface ocean.'},
 {n:'Callisto',p:'jupiter',d:4821,per:16.689,dist:1882709,c:0x78716c,f:'The most heavily cratered body known: an ancient, unchanged surface of dark ice and rock some 4 billion years old. Its orbit is eccentric (e = 0.007), so its distance from Jupiter swings from 1.869M to 1.896M km each 16.7-day orbit — that swing is in the drawn orbit outside the cached Horizons window too, not a circle at the mean distance.'},
 {n:'Amalthea',p:'jupiter',d:167,per:0.4982,dist:181400,c:0xdc2626,dims:'250 × 146 × 128 km (triaxial)',f:'A small, deep-red irregular moon inside Io’s orbit, dusted by material blasted off Io. A triaxial ellipsoid 250 × 146 × 128 km (Galileo imaging), long axis pointing at Jupiter. It gives Jupiter’s faint inner ring its dust. No complete map exists, so the globe is uniform catalogue colour in its measured shape.'},
 {n:'Mimas',p:'saturn',d:396,per:0.9424,dist:185539,c:0xd6d3d1,f:'Dominated by the Herschel crater, a third of its diameter — an impact that nearly shattered it. Nicknamed the “Death Star” moon. Its eccentric orbit (e = 0.018) swings its distance from Saturn between 183k and 189k km and rocks its locked face by ±2.4° each 22.6-hour orbit — in the drawn orbit outside the cached Horizons window too.'},
 {n:'Enceladus',p:'saturn',d:504,per:1.3702,dist:237948,c:0xf0f9ff,f:'A brilliant white ice moon spraying salty ocean water into space from south-pole geysers — the source of Saturn’s E ring, and a prime place to search for life.'},
 {n:'Tethys',p:'saturn',d:1062,per:1.8880,dist:294619,c:0xe7e5e4,f:'An almost pure water-ice moon scarred by the Odysseus crater and the enormous Ithaca Chasma canyon system.'},
 {n:'Dione',p:'saturn',d:1123,per:2.7369,dist:377396,c:0xd6d3d1,f:'An icy moon with wispy fractures on its trailing hemisphere and a possible thin oxygen exosphere, observed by Cassini.'},
 {n:'Rhea',p:'saturn',d:1527,per:4.5182,dist:527108,c:0xccc7c0,f:'Saturn’s second-largest moon — a dirty snowball of ice and rock with a heavily cratered surface.'},
 {n:'Titan',p:'saturn',d:5150,per:15.945,dist:1221870,c:0xf59e0b,f:'Larger than Mercury, with a thick nitrogen atmosphere, rain, rivers and lakes of liquid methane. NASA’s Dragonfly rotorcraft will fly there in the 2030s. It keeps the same face to Saturn on average, but libration rocks that face by ±3.3° in longitude each 16-day orbit — its spin is steady while its orbital speed varies on its eccentric (e = 0.029) orbit. Warp time and watch the limb features rock. The same eccentricity swings its distance from 1.19M to 1.26M km each orbit — in the drawn orbit outside the cached Horizons window too, not a circle at the mean distance.'},
 {n:'Iapetus',p:'saturn',d:1436,per:79.321,dist:3560820,c:0xa8a29e,f:'A two-tone moon: one hemisphere as dark as coal, the other bright as snow, split by an equatorial ridge 13 km high — a “walnut” world. Its orbit is eccentric (e = 0.030) and tilted far out of Saturn’s equatorial plane, so its distance swings from 3.46M to 3.67M km each 79-day orbit — that swing is in the drawn orbit outside the cached Horizons window too, not a circle at the mean distance.'},
 {n:'Miranda',p:'uranus',d:472,per:1.4135,dist:129900,c:0xbae6fd,f:'Has the tallest known cliff in the solar system, Verona Rupes (~20 km), and a patchwork surface suggesting it was once shattered and reassembled.'},
 {n:'Ariel',p:'uranus',d:1158,per:2.5204,dist:191020,c:0xe0f2fe,f:'The brightest Uranian moon, with young, smooth plains and huge fault canyons suggesting past internal activity.'},
 {n:'Umbriel',p:'uranus',d:1169,per:4.1442,dist:266300,c:0x78716c,f:'The darkest of Uranus’s major moons, with one puzzling bright ring on its surface — the Wunda crater.'},
 {n:'Titania',p:'uranus',d:1578,per:8.7059,dist:435910,c:0xd6c3a3,f:'The largest moon of Uranus, cut by the Messina Chasma, a canyon system longer than the Grand Canyon.'},
 {n:'Oberon',p:'uranus',d:1523,per:13.4632,dist:583520,c:0xb45309,f:'The outermost major Uranian moon — old, red and cratered, with a mountain rising ~6 km from one crater floor.'},
 {n:'Proteus',p:'neptune',d:420,dims:'440 × 416 × 404 km (triaxial)',per:1.1223,dist:117647,c:0xa8a29e,f:'A dark, irregular moon — the largest body known that gravity has not pulled into a sphere. Drawn as its measured triaxial ellipsoid 440 × 416 × 404 km; the real body is boxier still, with flat facets. Seen only by Voyager 2 in 1989.'},
 {n:'Triton',p:'neptune',d:2707,per:-5.8769,dist:354760,c:0xfbcfe8,f:'A captured Kuiper Belt world orbiting Neptune backwards (retrograde). It has nitrogen geysers and, at −235 °C, the coldest measured surface in the solar system. Its spin axis precesses around Neptune’s pole once every ~688 years, so its poles take turns facing the Sun for centuries at a time — watch its north pole swing as you warp time.'},
 {n:'Nereid',p:'neptune',d:340,per:360.14,dist:5513400,c:0xd4d4d8,f:'Has one of the most eccentric orbits of any moon (e ≈ 0.75) — likely a captured object, swinging from 1.4M to 9.6M km from Neptune — that swing is in the drawn orbit outside the cached Horizons window too, on a real eccentric Kepler ellipse (e = 0.746), not a circle at the mean distance. Its shape is unknown — Voyager 2 could not resolve it and light curves only cap the elongation at 1.3:1 — so the sphere is a disclosed placeholder at the measured mean size, not a measured shape.'},
 {n:'Charon',p:'pluto',d:1212,per:6.3872,dist:19591,c:0xd6d3d1,f:'Half Pluto’s size. The pair are tidally locked and orbit a point in space between them — a true double world, imaged by New Horizons in 2015.'});



var CRAFT=[
 {id:'iss',name:'International Space Station',kind:'earth',perMin:92.9,orbKm:6779,alt:'408 km altitude · 51.6° inclination',launch:'20 Nov 1998 (first module)',status:'Active — crewed',color:0xf8fafc,f:'The largest structure humans have put in space, continuously occupied since November 2000. It circles Earth every ~93 minutes. Position here is propagated by SGP4 (satellite.js) from real CelesTrak two-line elements — refreshed from CelesTrak when the network allows, seeded from a bundled TLE otherwise; if no TLE loads it falls back to period propagation.',src:'NASA ISS mission page · CelesTrak TLEs'},
 {id:'hubble',name:'Hubble Space Telescope',kind:'earth',perMin:95.4,orbKm:6906,alt:'535 km altitude',launch:'24 Apr 1990',status:'Active',color:0x93c5fd,f:'Three decades of landmark astronomy from low Earth orbit, serviced five times by astronauts. Propagated by SGP4 from its CelesTrak TLE (catalogue 20580) when that element set loads; otherwise from its real ~95-minute period.',src:'NASA Hubble mission page · CelesTrak TLEs'},
 {id:'jwst',name:'James Webb Space Telescope',kind:'l2',launch:'25 Dec 2021',status:'Active — Sun–Earth L2 halo orbit',color:0xfbbf24,f:'Webb orbits the Sun–Earth Lagrange point 2, about 1.5 million km beyond Earth, shielded by its tennis-court-sized sunshield. Shown at the L2 point relative to Earth’s calculated position.',src:'NASA Webb mission page'},
 {id:'parker',name:'Parker Solar Probe',kind:'sunorbit',a:0.388,e:0.88,period:88,launch:'12 Aug 2018',status:'Active — closest spacecraft to the Sun',color:0xfb923c,f:'In December 2024 Parker made the closest approach to the Sun ever — 6.1 million km above the Sun’s surface — at 692,000 km/h, the fastest human-made object. Shown on a Keplerian ellipse matching its real orbit (period 88 days).',src:'NASA Parker Solar Probe'},
 {id:'juno',name:'Juno',kind:'jupiter',per:53,launch:'5 Aug 2011',status:'Active — extended mission at Jupiter',color:0xe7d8a8,f:'Juno has orbited Jupiter since 2016 on a long polar orbit, probing its gravity, magnetic field and deep atmosphere, and flying by Ganymede, Europa and Io.',src:'NASA Juno mission page'},
 {id:'voyager1',name:'Voyager 1',kind:'escape',refAU:172.5801,refDate:'2026-12-08',auPerYr:3.56109,lon:256.7892,lat:35.1596,velAUyr:[-0.436487,-2.871321,2.073905],launch:'5 Sep 1977',status:'Active — interstellar space (since 2012)',color:0x4ade80,f:'The most distant human-made object. It crossed into interstellar space in August 2012 and still returns data on a signal weaker than a watch battery, taking ~24 hours one-way. Distance calculated from JPL’s reference distance and velocity — not live telemetry.',src:'NASA Voyager mission status'},
 {id:'voyager2',name:'Voyager 2',kind:'escape',refAU:144.6765,refDate:'2026-12-08',auPerYr:3.17429,lon:290.7308,lat:-38.5426,velAUyr:[0.886719,-1.970299,-2.387055],launch:'20 Aug 1977',status:'Active — interstellar space (since 2018)',color:0x4ade80,f:'The only spacecraft to visit Uranus and Neptune. It entered interstellar space in November 2018 and still studies the heliosphere boundary. Distance calculated from JPL reference values — not live telemetry.',src:'NASA Voyager mission status'},
 {id:'newhorizons',name:'New Horizons',kind:'escape',refAU:66.25,refDate:'2026-12-08',auPerYr:2.86,lon:288.55,lat:2.0,velAUyr:[0.910,-2.709,0.100],launch:'19 Jan 2006',status:'Active — Kuiper Belt extended mission',color:0xf0abfc,f:'Flew past Pluto in July 2015 and the Kuiper Belt object Arrokoth in 2019 — the most distant object ever explored up close. Distance calculated from mission reference values — not live telemetry.',src:'NASA New Horizons'},
 {id:'perseverance',name:'Perseverance rover',kind:'mars',lat:18.4447,lon:77.4508,launch:'30 Jul 2020 · landed 18 Feb 2021',status:'Active — Jezero Crater, Mars',color:0xfb923c,f:'NASA’s Mars 2020 rover is caching rock samples in Jezero Crater and carried the Ingenuity helicopter. Shown riding on Mars at Jezero Crater (18.44° N, 77.45° E), rotating with the surface.',src:'NASA Mars 2020'},
 {id:'curiosity',name:'Curiosity rover',kind:'mars',lat:-4.6,lon:137.4,launch:'26 Nov 2011 · landed 6 Aug 2012',status:'Active — Gale Crater, Mars',color:0xfacc15,f:'The car-sized rover that found ancient lakebeds and organic molecules in Gale Crater, still climbing Mount Sharp after more than a decade. Shown riding on Mars at Gale Crater (4.6° S, 137.4° E), rotating with the surface — Jezero and Gale are ~60° of longitude apart, so the two rovers are never on the same face.',src:'NASA Mars Science Laboratory'},
 {id:'mro',name:'Mars Reconnaissance Orbiter',kind:'marsorbit',perH:1.87,orbKm:3690,launch:'12 Aug 2005',status:'Active — Mars polar orbit',color:0x93c5fd,f:'NASA’s powerful Mars orbiter images the surface at ~30 cm/pixel with HiRISE and relays data for the rovers. Shown circling Mars at its real ~112-minute orbital period — propagated, not live tracking.',src:'NASA MRO mission page'},
 {id:'maven',name:'MAVEN',kind:'marsorbit',perH:4.5,orbKm:6465,launch:'18 Nov 2013',status:'Active — Mars elliptical orbit',color:0xa5b4fc,f:'MAVEN studies how Mars lost its atmosphere to space, dipping into the upper atmosphere on a real 4.5-hour elliptical orbit. Shown circling Mars at that period — propagated, not live tracking.',src:'NASA MAVEN mission page'},
 {id:'odyssey',name:'Mars Odyssey',kind:'marsorbit',perH:1.97,orbKm:3790,launch:'7 Apr 2001',status:'Active — longest-serving Mars orbiter',color:0x86efac,f:'The longest continuously active spacecraft around another planet, mapping Mars since 2001 on a ~2-hour polar orbit. Shown circling Mars at that period — propagated, not live tracking.',src:'NASA Mars Odyssey mission page'},
 {id:'clipper',name:'Europa Clipper',kind:'cruise',launchDate:'2024-10-14',arrivalDate:'2030-04-11',target:'jupiter',launch:'14 Oct 2024',status:'Active — cruising to Jupiter, arrival Apr 2030',color:0x7dd3fc,f:'NASA’s largest planetary spacecraft is flying to Jupiter to make ~50 close flybys of the ocean moon Europa. Its marker interpolates between Earth’s real position at launch and Jupiter’s real position at arrival — an illustrative cruise path, not an ephemeris.',src:'NASA Europa Clipper mission page'},
 {id:'lucy',name:'Lucy',kind:'cruise',launchDate:'2021-10-16',arrivalDate:'2027-08-12',target:'jupiterL4',launch:'16 Oct 2021',status:'Active — en route to the Jupiter Trojans',color:0xf0abfc,f:'Lucy is touring the Jupiter Trojan asteroids — fossils of planet formation sharing Jupiter’s orbit. Its marker interpolates between Earth’s real position at launch and Jupiter’s L4 Trojan cloud position at its first Trojan encounter (Eurybates, Aug 2027) — an illustrative cruise path, not an ephemeris.',src:'NASA Lucy mission page'}];





function numDiamKm(el){

 if(el._diamKm===undefined)el._diamKm=parseFloat(String(el.diam||'').replace(/[^\d.]/g,''))||0;
 return el._diamKm;}

var DWARF_IDS={}; DWARFS.forEach(function(e){DWARF_IDS[e.id]=1;});

var CRAFT_SIZE_M={iss:109,hubble:13.2,jwst:21.2,parker:4.5,juno:20,voyager1:13,voyager2:13,newhorizons:2.1,perseverance:3,curiosity:3,mro:13.6,maven:11.4,odyssey:6,clipper:30,lucy:14.5};



function craftData(id){for(var i=0;i<CRAFT.length;i++)if(CRAFT[i].id===id)return CRAFT[i];return null}





function craftDataUd(cr){
 var extra=[['3D model','No 3D model — removed 2026-12-10. Position data is kept for a future new 3D satellite.']];
 if(cr.kind==='escape'){extra=[['Distance from Sun','Calculated below'],['Reference',fmtAU(cr.refAU)+' AU on '+cr.refDate],['Velocity',(Math.hypot(...(cr.velAUyr||[cr.auPerYr,0,0]))*4.74047).toFixed(2)+' km/s total · radial '+cr.auPerYr+' AU/yr'],['Direction','Ecliptic lon '+cr.lon+'°, lat '+cr.lat+'° (approx.)']]}
 if(cr.kind==='earth'){extra=[['Orbit',cr.alt],['Orbital period',cr.perMin+' minutes']]}
 if(cr.kind==='marsorbit'){extra=[['Orbit','Mars · ~'+Math.round(cr.perH*60)+' min period'],['Position status','Propagated at real period — phase approximate']]}
 if(cr.kind==='cruise'){extra=[['Cruise window',cr.launchDate+' → '+cr.arrivalDate],['Target',cr.target==='jupiterL4'?'Jupiter L4 Trojan cloud':'Jupiter system'],['Position status','ILLUSTRATIVE interpolation between real endpoint positions — not an ephemeris']]}
 return {name:cr.name,type:'Spacecraft · position data',fact:cr.f,grid:[['Launched',cr.launch],['Status',cr.status]].concat(extra).concat([['Feed',(cr.id==='iss'||cr.id==='hubble')?'SGP4 — satellite.js propagation of CelesTrak TLEs':'CALCULATED — not live telemetry'],['Position status','Calculated from documented reference data for the simulation date — never labelled live telemetry']]),src:'Source: '+cr.src+'. '+(cr.id==='iss'||cr.id==='hubble'?'Position is SGP4-propagated from CelesTrak two-line elements for the simulation date (TLE epoch near the present day; accuracy fades as the clock travels far from it).':'Position is propagated from documented reference data for the simulation date. This page has no live telemetry feed and never labels a calculation as one.'),craft:cr};
}


var CRAFT_CATALOG=[
 {name:'Psyche',launch:'13 Oct 2023',status:'Active — cruising to asteroid 16 Psyche, arrival Aug 2029',f:'NASA’s Psyche mission is travelling to the metal-rich asteroid 16 Psyche (a 2.92 AU, 5-year orbit) to test whether it is the exposed core of an early planetesimal. Listed as a catalogue entry: this scene does not invent a cruise position for it.',src:'NASA Psyche mission page'},
 {name:'OSIRIS-APEX',launch:'8 Sep 2016 (as OSIRIS-REx)',status:'Active — en route to asteroid Apophis, arrival Apr 2029',f:'After delivering Bennu samples to Earth in Sep 2023, OSIRIS-REx was renamed OSIRIS-APEX and retargeted to asteroid Apophis, arriving just after Apophis’s close Earth flyby in April 2029. Listed as a catalogue entry: no position is invented for it here.',src:'NASA OSIRIS-APEX mission page'}];

var EVENTS=[
 {d:'2025-09-07',n:'Total lunar eclipse',t:'Eclipse',f:'The Moon passed through Earth’s shadow, visible across Europe, Africa, Asia and Australia. A historical event — set the clock to it and watch the geometry.'},
 {d:'2026-01-03',n:'Quadrantid meteor shower peak',t:'Meteor shower',f:'One of the year’s strongest showers (ZHR ~60–110), radiating from northern Boötes. Annual peak date from the IMO calendar.'},
 {d:'2026-02-17',n:'Annular solar eclipse',t:'Eclipse',f:'A “ring of fire” eclipse visible mainly from Antarctica and the southern oceans. Date from NASA’s eclipse catalogue.'},
 {d:'2026-03-03',n:'Total lunar eclipse',t:'Eclipse',f:'Totality visible across the Americas, East Asia and Australia. Date from NASA’s eclipse catalogue.'},
 {d:'2026-04-22',n:'Lyrid meteor shower peak',t:'Meteor shower',f:'The oldest recorded shower — noted in Chinese records in 687 BC. ZHR ~18. Annual peak from the IMO calendar.'},
 {d:'2026-05-06',n:'Eta Aquariid meteor shower peak',t:'Meteor shower',f:'Debris from Halley’s Comet burning up over the southern hemisphere (ZHR ~50). Annual peak from the IMO calendar.'},
 {d:'2026-08-12',n:'Total solar eclipse — Iceland & Spain',t:'Eclipse',f:'The first total solar eclipse over mainland Europe since 1999 — totality crosses Iceland and northern Spain at sunset. Date from NASA’s eclipse catalogue.'},
 {d:'2026-08-13',n:'Perseid meteor shower peak',t:'Meteor shower',f:'The year’s most popular shower (ZHR ~100), debris of comet Swift–Tuttle. Annual peak from the IMO calendar.'},
 {d:'2026-08-28',n:'Partial lunar eclipse',t:'Eclipse',f:'A deep partial eclipse visible across the Americas, Europe and Africa. Date from NASA’s eclipse catalogue.'},
 {d:'2026-10-21',n:'Orionid meteor shower peak',t:'Meteor shower',f:'Halley’s Comet debris again — Earth crosses its stream twice a year. ZHR ~20. Annual peak from the IMO calendar.'},
 {d:'2026-11-17',n:'Leonid meteor shower peak',t:'Meteor shower',f:'Famous for storms in 1833 and 1966; a normal year gives ZHR ~15. Annual peak from the IMO calendar.'},
 {d:'2026-12-14',n:'Geminid meteor shower peak',t:'Meteor shower',f:'Usually the strongest shower of the year (ZHR ~150), from asteroid 3200 Phaethon. Annual peak from the IMO calendar.'},
 {d:'2027-02-06',n:'Annular solar eclipse',t:'Eclipse',f:'Ring of fire across Chile, Argentina and the Atlantic. Date from NASA’s eclipse catalogue.'},
 {d:'2027-08-02',n:'Total solar eclipse — “Eclipse of the Century”',t:'Eclipse',f:'Totality up to 6m 23s — the longest until 2114 — crossing Egypt (Luxor) and the Red Sea. Date from NASA’s eclipse catalogue.'}];

var EXO=[
 {n:'Proxima Centauri b',host:'Proxima Centauri',dist:'4.25 ly',per:'11.19 days',rad:'— (not transiting; model estimate ~1.07 R⊕)',mass:'1.07 M⊕ (minimum)',yr:2016,method:'Radial velocity',hz:'Habitable zone',f:'The nearest exoplanet, around the nearest star. A rocky world in its star’s habitable zone, bathed in flares from its red dwarf sun.'},
 {n:'TRAPPIST-1 e',host:'TRAPPIST-1',dist:'40.7 ly',per:'6.10 days',rad:'0.92 R⊕',mass:'0.69 M⊕',yr:2017,method:'Transit',hz:'Habitable zone',f:'The most Earth-like of seven Earth-sized planets around an ultra-cool dwarf. The full system is modelled in 3D in this section — visit it below.'},
 {n:'Kepler-186 f',host:'Kepler-186',dist:'582 ly',per:'129.9 days',rad:'1.17 R⊕',mass:'≈1.4 M⊕ (model estimate)',yr:2014,method:'Transit',hz:'Habitable zone',f:'The first Earth-sized planet found in another star’s habitable zone.'},
 {n:'Kepler-452 b',host:'Kepler-452',dist:'1,400 ly',per:'384.8 days',rad:'1.63 R⊕',mass:'≈5 M⊕ (model estimate)',yr:2015,method:'Transit',hz:'Habitable zone',f:'A possible rocky “cousin” of Earth orbiting a Sun-like star on a near-Earth year.'},
 {n:'51 Pegasi b',host:'51 Pegasi',dist:'50.9 ly',per:'4.23 days',rad:'— (gas giant, not transiting)',mass:'0.46 M♃ (minimum)',yr:1995,method:'Radial velocity',hz:'—',f:'The first exoplanet found around a Sun-like star — a “hot Jupiter” that rewrote planet science and won the 2019 Nobel Prize in Physics.'},
 {n:'HD 209458 b',host:'HD 209458',dist:'159 ly',per:'3.52 days',rad:'1.38 R♃',mass:'0.69 M♃',yr:1999,method:'Transit',hz:'—',f:'The first planet seen transiting its star, and the first with an atmosphere detected — its evaporating hydrogen tail was measured by Hubble.'},
 {n:'Ross 128 b',host:'Ross 128',dist:'11.03 ly',per:'9.87 days',rad:'— (not transiting)',mass:'1.35 M⊕ (minimum)',yr:2017,method:'Radial velocity',hz:'Habitable zone',f:'A temperate, roughly Earth-mass world around one of the quietest, nearest red dwarfs — among the best nearby targets in the search for life.'},
 {n:'LHS 1140 b',host:'LHS 1140',dist:'48.8 ly',per:'24.74 days',rad:'1.73 R⊕',mass:'5.60 M⊕',yr:2017,method:'Transit',hz:'Habitable zone',f:'A dense super-Earth in its star’s habitable zone — one of the best rocky worlds for atmospheric study with JWST.'},
 {n:'Epsilon Eridani b',host:'Epsilon Eridani',dist:'10.47 ly',per:'6.85 years',rad:'— (not transiting)',mass:'0.78 M♃',yr:2000,method:'Radial velocity',hz:'—',f:'A Jupiter-like giant around one of the nearest Sun-like stars, seen in fiction for decades before its real detection — the star also hosts dusty debris discs imaged by Spitzer and Herschel.'}];



var TRAPPIST=[['b',1.511,1.12,'1.37 M⊕',0.01154,0.004],['c',2.421,1.10,'1.31 M⊕',0.01580,0.002],['d',4.050,0.79,'0.39 M⊕',0.02227,0.006],['e',6.101,0.92,'0.69 M⊕',0.02925,0.007],['f',9.207,1.05,'1.04 M⊕',0.03849,0.009],['g',12.352,1.13,'1.32 M⊕',0.04683,0.004],['h',18.773,0.76,'0.33 M⊕',0.06189,0.004]];

var DEEP=[
 {n:'Andromeda Galaxy (M31)',ra:0.712,dec:41.27,t:'Galaxy',dist:'2.54 million ly',c:'#bfdbfe',s:150,f:'Our nearest large galactic neighbour — over a trillion stars, on a slow collision course with the Milky Way in ~4.5 billion years.'},
 {n:'Triangulum Galaxy (M33)',ra:1.564,dec:30.66,t:'Galaxy',dist:'2.73 million ly',c:'#fbcfe8',s:100,f:'The third member of the Local Group, a spiral galaxy visible to the naked eye under truly dark skies.'},
 {n:'Large Magellanic Cloud',ra:5.392,dec:-69.76,t:'Dwarf galaxy',dist:'163,000 ly',c:'#a7f3d0',s:110,f:'A satellite galaxy of the Milky Way and the site of Supernova 1987A, the nearest observed supernova of the telescope age.'},
 {n:'Orion Nebula (M42)',ra:5.588,dec:-5.39,t:'Star-forming nebula',dist:'1,344 ly',c:'#7dd3fc',s:80,f:'A stellar nursery visible to the naked eye in Orion’s sword, imaged in detail by Hubble and Webb.'},
 {n:'Eagle Nebula (M16)',ra:18.313,dec:-13.81,t:'Star-forming nebula',dist:'≈5,700 ly',c:'#f0abfc',s:70,f:'Home of the “Pillars of Creation”, columns of gas and dust forming new stars.'},
 {n:'Crab Nebula (M1)',ra:5.575,dec:22.01,t:'Supernova remnant',dist:'6,500 ly',c:'#fde68a',s:64,f:'The wreckage of a supernova recorded by Chinese astronomers in 1054, with a pulsar spinning 30 times a second at its heart.'},
 {n:'Ring Nebula (M57)',ra:18.893,dec:33.03,t:'Planetary nebula',dist:'2,300 ly',c:'#4ade80',s:56,f:'The glowing shell cast off by a dying Sun-like star — a preview of our own Sun’s fate in ~5 billion years.'},
 {n:'Pleiades (M45)',ra:3.79,dec:24.12,t:'Open cluster',dist:'444 ly',c:'#93c5fd',s:60,f:'A young cluster of hot blue stars, the “Seven Sisters”, still wrapped in reflection nebulosity.'},
 {n:'Omega Centauri',ra:13.447,dec:-47.48,t:'Globular cluster',dist:'15,800 ly',c:'#fef3c7',s:66,f:'The Milky Way’s largest globular cluster — some 10 million stars, likely the stripped core of a dwarf galaxy.'},
 {n:'Sagittarius A*',ra:17.761,dec:-29.008,t:'Supermassive black hole',dist:'26,670 ly',c:'#fb923c',s:58,f:'The 4.3-million-solar-mass black hole at the Milky Way’s centre, imaged directly by the Event Horizon Telescope in 2022. Shown as a scientific visualisation.'}];






var DEEP_META={
 'Andromeda Galaxy (M31)':{cat:'Galaxies',con:'Andromeda',cat2:'Messier 31 · NGC 224',img:'assets/ds/andromeda-galaxy.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Andromeda Galaxy — NASA/JPL (PIA04921, public domain). The scene marker is a stylised navigation glow; this is the real galaxy.'},
 'Triangulum Galaxy (M33)':{cat:'Galaxies',con:'Triangulum',cat2:'Messier 33 · NGC 598'},
 'Large Magellanic Cloud':{cat:'Galaxies',con:'Dorado',cat2:'Satellite galaxy of the Milky Way'},
 'Orion Nebula (M42)':{cat:'Star-forming regions',con:'Orion',cat2:'Messier 42 · NGC 1976',img:'assets/ds/orion-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Orion Nebula and its bow shock — NASA/JPL (PIA04227, public domain).'},
 'Eagle Nebula (M16)':{cat:'Star-forming regions',con:'Serpens',cat2:'Messier 16 · NGC 6611',img:'assets/ds/pillars-of-creation.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Pillars of Creation inside the Eagle Nebula — Hubble’s high-definition revisit (NASA/GSFC, public domain).'},
 'Crab Nebula (M1)':{cat:'Nebulae & remnants',con:'Taurus',cat2:'Messier 1 · NGC 1952',img:'assets/ds/crab-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Crab Nebula — Hubble mosaic, the most detailed image of this supernova remnant.'},
 'Ring Nebula (M57)':{cat:'Nebulae & remnants',con:'Lyra',cat2:'Messier 57 · NGC 6720',img:'assets/ds/ring-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Ring Nebula — Hubble, revealing its true barrel-like shape (NASA/GSFC, public domain).'},
 'Pleiades (M45)':{cat:'Clusters',con:'Taurus',cat2:'Messier 45 · open cluster'},
 'Omega Centauri':{cat:'Clusters',con:'Centaurus',cat2:'NGC 5139 · globular cluster',img:'assets/ds/omega-centauri.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> Omega Centauri in infrared — NASA Spitzer/WISE (false-colour infrared).'},
 'Sagittarius A*':{cat:'Black holes',con:'Sagittarius',cat2:'4.3 million M☉ · Event Horizon Telescope, 2022',imgKind:'SCIENTIFIC VISUALISATION',imgCap:'<b>Scientific visualisation:</b> the glowing ring in this scene is an artist-style rendering. The real EHT image (2022) is a radio-interferometry reconstruction of the same kind as M87* — it is not a visible-light photograph.'}};
var DEEPX=[
 {n:'Tarantula Nebula (30 Doradus)',ra:5.644,dec:-69.1,t:'Star-forming nebula',dist:'160,000 ly',c:'#f0abfc',s:78,cat:'Star-forming regions',con:'Dorado (inside the LMC)',cat2:'NGC 2070',img:'assets/ds/tarantula-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Tarantula Nebula — NASA/JPL (PIA05062, public domain).',f:'The largest, most violent star-forming region in the Local Group — if it sat where Orion does, it would cast shadows at night. Its heart, cluster R136, holds some of the most massive stars known, and Supernova 1987A exploded on its outskirts.'},
 {n:'Carina Nebula — Cosmic Cliffs',ra:10.73,dec:-59.87,t:'Star-forming nebula',dist:'7,600 ly',c:'#fda4af',s:76,cat:'Star-forming regions',con:'Carina',cat2:'NGC 3372',img:'assets/ds/carina-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the “Cosmic Cliffs” of the Carina Nebula — JWST NIRCam, July 2022 (NASA/STScI, public domain).',f:'A 7-light-year-high cliff of gas at the edge of a star-forming cavity in NGC 3372, revealed in infrared by JWST in 2022 — newborn stars and jets invisible to Hubble pour out of the dust.'},
 {n:'Helix Nebula (NGC 7293)',ra:22.494,dec:-20.84,t:'Planetary nebula',dist:'655 ly',c:'#4ade80',s:60,cat:'Nebulae & remnants',con:'Aquarius',cat2:'NGC 7293 · Caldwell 63',img:'assets/ds/helix-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Helix Nebula, NGC 7293 — NASA/JPL (PIA15658, public domain).',f:'One of the nearest planetary nebulae — the discarded envelope of a dying Sun-like star, nicknamed the “Eye of God”. Its central white dwarf will cool for billions of years.'},
 {n:'Veil Nebula (NGC 6960)',ra:20.761,dec:30.72,t:'Supernova remnant',dist:'2,400 ly',c:'#7dd3fc',s:64,cat:'Nebulae & remnants',con:'Cygnus',cat2:'NGC 6960 · the Cygnus Loop',f:'The expanding wreckage of a star about 20 times the Sun’s mass that exploded 10,000–20,000 years ago. The whole Cygnus Loop spans some 110 light-years — six full Moons across in our sky.'},
 {n:'Horsehead Nebula (B33)',ra:5.683,dec:-2.46,t:'Dark nebula',dist:'1,375 ly',c:'#a8a29e',s:54,cat:'Nebulae & remnants',con:'Orion',cat2:'Barnard 33',f:'A cold cloud of dust silhouetted against the glowing hydrogen of IC 434 — one of the most recognisable shapes in astronomy, first photographed in 1888.'},
 {n:'47 Tucanae',ra:0.401,dec:-72.08,t:'Globular cluster',dist:'13,000 ly',c:'#fef3c7',s:62,cat:'Clusters',con:'Tucana',cat2:'NGC 104',f:'The second-brightest globular cluster in the sky — several million ancient stars packed into a ball 120 light-years wide, orbiting the Milky Way’s halo.'},
 {n:'Great Hercules Cluster (M13)',ra:16.695,dec:36.46,t:'Globular cluster',dist:'22,200 ly',c:'#fde68a',s:60,cat:'Clusters',con:'Hercules',cat2:'Messier 13 · NGC 6205',f:'Some 300,000 stars in a sphere 145 light-years across. In 1974 the Arecibo radio message — a pictogram from humanity — was beamed toward M13; it will arrive in about 22,000 years.'},
 {n:'Hyades',ra:4.45,dec:15.87,t:'Open cluster',dist:'153 ly',c:'#93c5fd',s:52,cat:'Clusters',con:'Taurus',cat2:'Caldwell 41 · nearest open cluster',f:'The nearest open cluster to Earth — the V-shaped face of Taurus the Bull, some 625 million years old and slowly dissolving into the galactic field.'},
 {n:'Whirlpool Galaxy (M51)',ra:13.498,dec:47.2,t:'Galaxy',dist:'23 million ly',c:'#bfdbfe',s:120,cat:'Galaxies',con:'Canes Venatici',cat2:'Messier 51 · NGC 5194',img:'assets/ds/whirlpool-galaxy.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Whirlpool Galaxy — NASA/JPL (PIA04230, public domain).',f:'The classic grand-design spiral, its arms lit by waves of star formation triggered by its small companion NGC 5195 swinging past. Its spiral structure was the first ever seen, sketched by Lord Rosse in 1845.'},
 {n:'Sombrero Galaxy (M104)',ra:12.667,dec:-11.62,t:'Galaxy',dist:'29 million ly',c:'#e7e5e4',s:105,cat:'Galaxies',con:'Virgo',cat2:'Messier 104 · NGC 4594',f:'A bright nucleus and a vast dust lane seen nearly edge-on. Its central black hole, about a billion solar masses, is among the largest in the nearby universe.'},
 {n:'Centaurus A (NGC 5128)',ra:13.425,dec:-43.02,t:'Active galaxy',dist:'12 million ly',c:'#fed7aa',s:100,cat:'Galaxies',con:'Centaurus',cat2:'NGC 5128 · nearest active galaxy',f:'The nearest active galaxy — a giant elliptical that swallowed a spiral, now firing relativistic jets from its central black hole and glowing across the whole spectrum, from radio to gamma rays.'},
 {n:'Small Magellanic Cloud',ra:0.878,dec:-72.83,t:'Dwarf galaxy',dist:'200,000 ly',c:'#a7f3d0',s:95,cat:'Galaxies',con:'Tucana',cat2:'NGC 292 · satellite galaxy',f:'A dwarf irregular galaxy orbiting the Milky Way alongside its larger sibling the LMC, being slowly torn apart by tides — its stripped gas forms the Magellanic Stream trailing across the southern sky.'},
 {n:'M87 — Virgo A',ra:12.514,dec:12.39,t:'Elliptical galaxy',dist:'53.5 million ly',c:'#fde68a',s:115,cat:'Galaxies',con:'Virgo',cat2:'Messier 87 · NGC 4486',img:'assets/ds/m87-galaxy.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> galaxy M87 in infrared — NASA Spitzer (false-colour infrared). Its central black hole, M87*, was imaged directly by the Event Horizon Telescope in 2019.',f:'A supergiant elliptical at the heart of the Virgo Cluster, famous for its 5,000-light-year plasma jet. Its black hole M87* (6.5 billion solar masses) was the first black hole ever imaged, in 2019.'},
 {n:'M87* — black hole',ra:12.514,dec:12.39,t:'Supermassive black hole',dist:'53.5 million ly',c:'#fb923c',s:56,cat:'Black holes',con:'Virgo (centre of M87)',cat2:'Event Horizon Telescope, 2019',imgKind:'ACTUAL IMAGERY — radio reconstruction',imgCap:'<b>Actual data image, honestly described:</b> the famous orange ring of M87* is a reconstruction from radio interferometry (Event Horizon Telescope, 2019) — real observations, but not a visible-light photograph. The marker in this scene is a stylised glow.',f:'The first black hole humanity ever imaged: 6.5 billion solar masses, 53.5 million light-years away, its shadow ringed by superheated gas glowing in radio light. The 2019 EHT image confirmed Einstein’s predictions about black-hole shadows.'},
 {n:'Cygnus X-1',ra:19.973,dec:35.2,t:'Stellar-mass black hole',dist:'6,070 ly',c:'#fb923c',s:48,cat:'Black holes',con:'Cygnus',cat2:'First widely accepted black hole (1971)',imgKind:'SCIENTIFIC VISUALISATION',imgCap:'<b>Scientific visualisation:</b> no telescope can photograph this system’s disk and jets directly at this scale — the scene marker and any artist views are visualisations built from X-ray and radio measurements.',f:'A ~21-solar-mass black hole stripping gas from a blue supergiant companion — the first object widely accepted as a black hole. Stephen Hawking famously bet against it, then conceded in 1990.'}];
DEEP=DEEP.concat(DEEPX);


var NEARBY_STARS=[
 {n:'Proxima Centauri',d:4.2465,sp:'M5.5V red dwarf',con:'Centaurus',ra:14.495,dec:-62.68,c:'#f87171',sz:0.85,pl:'b (habitable zone), c, d',f:'The closest star to the Sun. A flare star in the Alpha Centauri triple system — its planet Proxima b, in the habitable zone, is modelled in the Exoplanets section.'},
 {n:'Alpha Centauri A',d:4.37,sp:'G2V — Sun-like',con:'Centaurus',ra:14.660,dec:-60.83,c:'#fde68a',sz:1.35,pl:'No confirmed planets',f:'The larger of the bright pair — almost a twin of our Sun, slightly bigger and brighter. Together with B it is the third-brightest “star” in our sky.'},
 {n:'Alpha Centauri B',d:4.37,sp:'K1V orange dwarf',con:'Centaurus',ra:14.660,dec:-60.83,c:'#fdba74',sz:1.15,off:[2.4,0.7,0],pl:'No confirmed planets',f:'The orange companion of Alpha Centauri A — the pair orbit each other every 80 years. A claimed Earth-mass planet (2012) was later shown to be a data artefact; none is confirmed.'},
 {n:"Barnard's Star",d:5.96,sp:'M4V red dwarf',con:'Ophiuchus',ra:17.963,dec:4.69,c:'#fca5a5',sz:0.8,pl:'Barnard b (2024) + candidates',f:'The fastest-moving star in our sky — its proper motion of 10.3 arcseconds per year will bring it within 3.8 light-years in about 10,000 years. In 2024 a sub-Earth-mass planet, Barnard b (3.15-day orbit), was confirmed, with further candidates reported.'},
 {n:'Wolf 359',d:7.86,sp:'M6V red dwarf',con:'Leo',ra:10.933,dec:7.01,c:'#fca5a5',sz:0.75,pl:'Candidate planets reported — unconfirmed',f:'One of the faintest, lowest-mass stars known — about 9% of the Sun’s mass, barely above the hydrogen-burning limit. Fictionally famous as the site of Star Trek’s Battle of Wolf 359; its reported planets remain unconfirmed.'},
 {n:'Lalande 21185',d:8.29,sp:'M2V red dwarf',con:'Ursa Major',ra:11.055,dec:35.97,c:'#fca5a5',sz:0.85,pl:'Candidate planets b & c reported',f:'The brightest red dwarf in the northern sky. Radial-velocity studies report candidate planets (a ~12.9-day world and a longer-period outer candidate) — still awaiting confirmation.'},
 {n:'Sirius A',d:8.60,sp:'A1V — brightest star in our sky',con:'Canis Major',ra:6.752,dec:-16.72,c:'#dbeafe',sz:1.7,pl:'Binary — Sirius B',f:'The Dog Star: twice the Sun’s mass, 25 times its luminosity, and the brightest star in Earth’s night sky at magnitude −1.46.'},
 {n:'Sirius B',d:8.60,sp:'DA2 white dwarf',con:'Canis Major',ra:6.752,dec:-16.72,c:'#e0f2fe',sz:0.45,off:[-2.2,0.6,0],pl:'—',f:'The first white dwarf ever discovered — a stellar ember with the Sun’s mass packed into an Earth-sized sphere, orbiting Sirius A every 50 years. Its existence was predicted from Sirius A’s wobble in 1844, 18 years before it was seen.'},
 {n:'UV Ceti (Luyten 726-8 B)',d:8.72,sp:'M6V flare star',con:'Cetus',ra:1.652,dec:-17.98,c:'#fca5a5',sz:0.7,pl:'—',f:'The prototype flare star: in 1948 it brightened 75-fold in under a minute. Its binary partner BL Ceti is nearly as close to us — the pair sits just over 8.7 light-years away.'},
 {n:'Ross 154',d:9.68,sp:'M3.5V red dwarf',con:'Sagittarius',ra:18.830,dec:-23.83,c:'#fca5a5',sz:0.8,pl:'—',f:'A young, active flare star — one of the most X-ray-luminous red dwarfs nearby, still settling onto the main sequence at under a billion years old.'},
 {n:'Ross 248',d:10.30,sp:'M6V red dwarf',con:'Andromeda',ra:23.697,dec:44.18,c:'#fca5a5',sz:0.7,pl:'—',f:'A quiet red dwarf with a famous future: in about 40,000 years Voyager 2 will pass within ~1.7 light-years of it — closer than the probe is to the Sun today.'},
 {n:'Epsilon Eridani',d:10.47,sp:'K2V orange dwarf',con:'Eridanus',ra:3.550,dec:-9.46,c:'#fdba74',sz:1.1,pl:'Planet b — visit it in Exoplanets',f:'One of the nearest Sun-like stars, young (~800 million years) and ringed by dusty debris discs. Its giant planet Epsilon Eridani b is modelled in the Exoplanets section. Long a favourite of SETI — it was one of the two stars of Project Ozma (1960).'},
 {n:'Lacaille 9352',d:10.72,sp:'M1.5V red dwarf',con:'Piscis Austrinus',ra:23.086,dec:-35.85,c:'#fca5a5',sz:0.85,pl:'Candidate planets b & c reported',f:'A relatively bright, metal-poor red dwarf. Two candidate planets were reported in 2020 — including one near the habitable zone — still unconfirmed.'},
 {n:'Ross 128',d:11.03,sp:'M4V red dwarf',con:'Virgo',ra:11.793,dec:0.80,c:'#fca5a5',sz:0.8,pl:'Planet b — temperate, in Exoplanets',f:'One of the most inactive, quiet red dwarfs known — which is why its habitable-zone planet Ross 128 b (modelled in Exoplanets) is such a prized target. Ross 128 is currently approaching us and will be our nearest star in ~79,000 years… briefly, at 6.2 light-years.'},
 {n:'61 Cygni A',d:11.40,sp:'K5V orange dwarf',con:'Cygnus',ra:21.117,dec:38.75,c:'#fdba74',sz:1.05,pl:'Binary — 61 Cygni B',f:'“Piazzi’s Flying Star” — in 1838 Friedrich Bessel measured its parallax, the first distance ever measured to another star: the moment humanity learned how far away the stars really are.'},
 {n:'Procyon A',d:11.46,sp:'F5V subgiant',con:'Canis Minor',ra:7.655,dec:5.22,c:'#fef9c3',sz:1.6,pl:'White-dwarf companion (Procyon B)',f:'The eighth-brightest star in our sky, a Sun-like star beginning to swell off the main sequence, with a white-dwarf companion in a 41-year orbit.'},
 {n:'Tau Ceti',d:11.91,sp:'G8V — Sun-like',con:'Cetus',ra:1.734,dec:-15.94,c:'#fde68a',sz:1.25,pl:'Candidate planets e & f — see Exoplanets',f:'A calm, Sun-like star and one of the original Project Ozma SETI targets. Radial-velocity signals suggest up to four planets, two near the habitable zone — all still candidates, and modelled as such in Exoplanets.'}];



var EXO_SYSTEMS=[
 {id:'proxima',host:'Proxima Centauri',sp:'M5.5V red dwarf',dist:'4.2465 ly',ra:14.495,dec:-62.68,col:0xf87171,starR:1.5,hostMass:0.1221,lum:0.00155,planets:[
  {n:'Proxima Centauri d',per:5.122,radRe:0.69,rad:'— (not transiting; model estimate ~0.69 R⊕)',mass:'0.26 M⊕ (minimum)',hz:'No — too hot, inside the habitable zone',method:'Radial velocity',yr:2022},
  {n:'Proxima Centauri b',per:11.186,ecc:0.08,radRe:1.07,rad:'— (not transiting; model estimate ~1.07 R⊕)',mass:'1.07 M⊕ (minimum)',hz:'Yes',method:'Radial velocity',yr:2016},
  {n:'Proxima Centauri c',per:1928,radRe:2.4,rad:'— (not transiting)',mass:'7.0 M⊕ (minimum)',hz:'No — far beyond the habitable zone',method:'Radial velocity',yr:2020}]},
 {id:'kepler186',host:'Kepler-186',sp:'M1V red dwarf',dist:'582 ly',ra:19.910,dec:43.955,col:0xfb923c,starR:1.7,hostMass:0.478,lum:0.041,planets:[
  {n:'Kepler-186 b',per:3.884,radRe:1.08,rad:'1.08 R⊕',mass:'—',hz:'No — too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 c',per:7.267,radRe:1.25,rad:'1.25 R⊕',mass:'—',hz:'No — too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 d',per:13.343,radRe:1.40,rad:'1.40 R⊕',mass:'—',hz:'No — too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 e',per:22.407,radRe:1.27,rad:'1.27 R⊕',mass:'—',hz:'No — inner edge, likely too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 f',per:129.9,radRe:1.17,rad:'1.17 R⊕',mass:'≈1.4 M⊕ (model estimate)',hz:'Yes',method:'Transit',yr:2014}]},
 {id:'kepler452',host:'Kepler-452',sp:'G2V — Sun-like',dist:'1,400 ly',ra:19.734,dec:44.85,col:0xfde68a,starR:2.6,hostMass:1.037,lum:1.20,planets:[
  {n:'Kepler-452 b',per:384.8,radRe:1.63,rad:'1.63 R⊕',mass:'≈5 M⊕ (model estimate)',hz:'Yes',method:'Transit',yr:2015}]},
 {id:'hd209458',host:'HD 209458',sp:'G0V',dist:'159 ly',ra:22.053,dec:18.885,col:0xfef9c3,starR:2.6,hostMass:1.148,lum:1.76,planets:[
  {n:'HD 209458 b',per:3.524,radRe:4,rad:'1.38 R♃',mass:'0.69 M♃',hz:'No — hot Jupiter',method:'Transit',yr:1999}]},
 {id:'peg51',host:'51 Pegasi',sp:'G2V — Sun-like',dist:'50.9 ly',ra:22.958,dec:20.768,col:0xfde68a,starR:2.6,hostMass:1.11,lum:1.36,planets:[
  {n:'51 Pegasi b',per:4.23,ecc:0.013,radRe:3.4,rad:'— (not transiting)',mass:'0.46 M♃ (minimum)',hz:'No — hot Jupiter',method:'Radial velocity',yr:1995}]},
 {id:'epseri',host:'Epsilon Eridani',sp:'K2V orange dwarf',dist:'10.47 ly',ra:3.550,dec:-9.46,col:0xfdba74,starR:2.0,hostMass:0.82,lum:0.34,planets:[
  {n:'Epsilon Eridani b',per:2502,ecc:0.70,radRe:3.6,rad:'— (not transiting)',mass:'0.78 M♃',hz:'No — cold giant',method:'Radial velocity',yr:2000}]},
 {id:'ross128',host:'Ross 128',sp:'M4V red dwarf',dist:'11.03 ly',ra:11.793,dec:0.80,col:0xf87171,starR:1.5,hostMass:0.168,lum:0.00362,planets:[
  {n:'Ross 128 b',per:9.866,radRe:1.1,rad:'— (not transiting)',mass:'1.35 M⊕ (minimum)',hz:'Near inner edge — ≈1.4× Earth starlight',method:'Radial velocity',yr:2017}]},
 {id:'lhs1140',host:'LHS 1140',sp:'M4.5V red dwarf',dist:'48.8 ly',ra:11.798,dec:-15.337,col:0xf87171,starR:1.5,hostMass:0.184,lum:0.0038,planets:[
  {n:'LHS 1140 c',per:3.778,radRe:1.28,rad:'1.28 R⊕',mass:'≈2.0 M⊕',hz:'No — too hot',method:'Transit',yr:2018},
  {n:'LHS 1140 b',per:24.736,radRe:1.73,rad:'1.73 R⊕',mass:'5.60 M⊕',hz:'Yes',method:'Transit',yr:2017}]},
 {id:'tauceti',host:'Tau Ceti',sp:'G8V — Sun-like',dist:'11.91 ly',ra:1.734,dec:-15.94,col:0xfde68a,starR:2.4,candidate:true,hostMass:0.783,lum:0.488,planets:[
  {n:'Tau Ceti e (candidate)',per:163,radRe:1.6,rad:'— (not transiting)',mass:'4.3 M⊕ (minimum)',hz:'Inner edge — ≈1.7× Earth starlight, likely too hot',method:'Radial velocity',yr:2012,status:'CANDIDATE — unconfirmed'},
  {n:'Tau Ceti f (candidate)',per:636,radRe:1.8,rad:'— (not transiting)',mass:'6.7 M⊕ (minimum)',hz:'Outer region — ≈0.27× Earth starlight',method:'Radial velocity',yr:2012,status:'CANDIDATE — unconfirmed'}]}];


var COSMIC=[
 {n:'Virgo Cluster',t:'Galaxy cluster',dist:'53.8 million ly',dMly:53.8,c:'#bfdbfe',s:70,f:'Some 1,300 galaxies bound by gravity — the heart of our local supercluster. The Local Group is falling toward it at ~200 km/s. It hosts the giant elliptical M87.'},
 {n:'Perseus Cluster',t:'Galaxy cluster',dist:'240 million ly',dMly:240,c:'#93c5fd',s:74,f:'One of the most massive objects in the universe — thousands of galaxies in hot X-ray gas. In 2003 astronomers translated its pressure waves into the deepest note ever detected: B♭, 57 octaves below middle C.'},
 {n:'Great Attractor',t:'Gravitational anomaly',dist:'~250 million ly',dMly:250,c:'#f0abfc',s:66,f:'A gravitational anomaly pulling the Milky Way and ~100,000 neighbouring galaxies toward it at 600 km/s. Hidden behind our own galaxy’s dust (the “Zone of Avoidance”), its nature — likely a supercluster concentration — is still being mapped.'},
 {n:'Coma Cluster',t:'Galaxy cluster',dist:'321 million ly',dMly:321,c:'#a5b4fc',s:78,f:'Over 1,000 galaxies — and the place dark matter was first inferred: in 1933 Fritz Zwicky found its galaxies moving far too fast for its visible mass, and named the missing mass “dunkle Materie”.'},
 {n:'CfA2 Great Wall',t:'Galaxy filament / wall',dist:'~600 million ly away',dMly:600,c:'#7dd3fc',s:88,f:'One of the first great walls found (1989) — a sheet of galaxies some 750 million light-years long and 200 million wide, discovered by Geller & Huchra at Harvard’s Center for Astrophysics.'},
 {n:'Shapley Supercluster',t:'Supercluster',dist:'~650 million ly',dMly:650,c:'#fda4af',s:92,f:'The largest concentration of galaxies in the nearby universe — dozens of clusters totalling ~10¹⁶ solar masses, a major contributor to our Local Group’s motion through space.'},
 {n:'Laniakea Supercluster',t:'Supercluster — our home',dist:'centre ~250 million ly · ~520 million ly across',dMly:250,c:'#4ade80',s:96,f:'Our home supercluster, defined in 2014 (Tully et al.): ~100,000 galaxies flowing toward the Great Attractor like rivers in a watershed. “Laniakea” is Hawaiian for “immeasurable heaven”. The marker is placed at its rough centre of mass.'},
 {n:'Boötes Void',t:'Cosmic void',dist:'centre ~700 million ly',dMly:700,c:'#64748b',s:110,f:'One of the largest known voids — a near-empty bubble ~330 million light-years across containing only ~60 known galaxies where thousands would be expected. Nicknamed “the Great Nothing”.'}];
var DESTS=[
 {n:'The Moon',go:'Moon',f:'Earth’s companion — walk the geometry of phases and eclipses from the clock.'},
 {n:'Mars',go:'Mars',f:'Follow the planet Perseverance is exploring right now, with Phobos and Deimos overhead.'},
 {n:'Europa (Jupiter)',go:'Europa',f:'The ocean moon Europa Clipper is travelling to — arrival 2030.'},
 {n:'Titan (Saturn)',go:'Titan',f:'Methane lakes under an orange sky; Dragonfly arrives in the 2030s.'},
 {n:'Saturn’s rings',go:'Saturn',f:'280,000 km of ice, in places only 10 m thick.'},
 {n:'Asteroid belt',go:'Ceres',f:'Ceres, Vesta’s neighbourhood and millions of rocky leftovers between Mars and Jupiter.'},
 {n:'Halley’s Comet',go:'Halley',f:'The most famous comet — next perihelion 28 July 2061. Jump the clock to meet it.'},
 {n:'Voyager 1',go:'Voyager 1',f:'Ride along with the farthest human-made object, ~173 AU out and still talking.'},
 {n:'Interstellar space',go:'Voyager 1',f:'Zoom out to the heliosphere: the bubble wrapped around the real solar system, both Voyagers outside it, the Oort cloud beyond.'},
 {n:'TRAPPIST-1 system',go:'TRAPPIST-1 e',f:'Seven Earth-sized worlds around one small star, 40.7 light-years away (Gaia parallax).'},
 {n:'Andromeda Galaxy',go:'Andromeda Galaxy (M31)',f:'A trillion stars, 2.5 million light-years away — and coming closer.'}];



const assetParityEpoch=new URLSearchParams(location.search).get('startupqa')==='1'&&new URLSearchParams(location.search).get('assetparity')==='1'?Date.parse('2026-06-21T16:00:00Z'):null;
var S=window.UniverseState.create({simMs:assetParityEpoch??Date.now()});window.UniverseState.current=S;

var loadSimMs=S.clock.simMs;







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

function saveSettings(){if(!SETTINGS_KEY)return;try{localStorage.setItem(SETTINGS_KEY,JSON.stringify({quality:SETTINGS.quality,pixelCap:SETTINGS.pixelCap,stars:SETTINGS.stars,orbits:SETTINGS.orbits,labels:SETTINGS.labels,fpsMeter:SETTINGS.fpsMeter,flight:SETTINGS.flight,reducedMotion:reducedMotionSaved}))}catch(e){}}

function simDays(){return (S.clock.simMs-J2000)/86400000}

function fmtAU(x){return x<10?x.toFixed(2):x<100?x.toFixed(1):compactNum(Math.round(x))}

function compactNum(n){var a=Math.abs(n);function trim(v){return (Math.round(v*10)/10).toString().replace(/\.0$/,'')}if(a>=999950000)return trim(n/1e9)+'B';if(a>=999950)return trim(n/1e6)+'M';if(a>=1e3)return trim(n/1e3)+'k';return trim(n)}
function fmtShortDate(ms){var d=new Date(ms);return String(d.getUTCFullYear()).slice(-2)+'/'+(d.getUTCMonth()+1)+'/'+d.getUTCDate()}
function fmtShortDateTime(ms){var d=new Date(ms);return fmtShortDate(ms)+' '+String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')}
var loadIssues={};
function reportLoadIssue(label,fallback){if(loadIssues[label])return;loadIssues[label]=true;if(window.__loadIssues)window.__loadIssues[label]=true;var e=document.getElementById('loadIssue');if(e){e.dataset.scope=/TLE/i.test(label)?'orbit':'general';e.style.display='block';e.textContent='⚠ '+label+(fallback?' — '+fallback:'')+' ✕';e.onclick=function(){e.style.display='none'}}if(window.console&&console.warn)console.warn(label+' failed',fallback||'')}
if(!window.UniverseLoadIssue)window.UniverseLoadIssue=reportLoadIssue;







function clearLoadIssue(label){delete loadIssues[label];if(window.__loadIssues)delete window.__loadIssues[label];var e=document.getElementById('loadIssue');if(e&&(e.textContent||'').indexOf(label)>=0){e.style.display='none';e.textContent=''}}
window.UniverseClearLoadIssue=clearLoadIssue;


var D2R=Math.PI/180;

function dispDist(aAU){return aAU*20}



var LOCAL_K=3.0e-5;




var UScale=window.UniverseScale;

function localOrbitR(planetVr,orbitKm){return UScale.overviewRadius(orbitKm,planetVr+1.1)}


function orbitOffset(radius,angle,inclination){return new THREE.Vector3(...UScale.circularOffset(radius,angle,inclination))}



function uniLy(ly){return 3850+250*Math.log10(Math.max(ly,0.5))}
function oortR(au){return 3350+130*Math.log10(Math.max(au,170)/170)}
function parseLy(s){var m=String(s).replace(/≈|,/g,'').match(/([\d.]+)\s*(million|billion)?/);if(!m)return 1000;var v=parseFloat(m[1]);if(m[2]==='million')v*=1e6;else if(m[2]==='billion')v*=1e9;return v}
function focusDist(ud){var t=(ud&&ud.type)||'',n=(ud&&ud.name)||'';
 if(n.indexOf('Termination shock')===0)return 2300;
 if(n.indexOf('Heliopause')===0)return 2950;
 if(n.indexOf('Edge of the observable')===0)return 7600;
 if(n==='Oort cloud')return 130;
 if(t.indexOf('Asteroid')===0)return 3;if(t==='Spacecraft')return 7; if(t.indexOf('Moon')===0)return 5;
 if(t.indexOf('Deep space')===0)return 210; if(t.indexOf('Large-scale')===0)return 180;
 if(t.indexOf('Nearby star')===0)return 18; if(t.indexOf('Beyond the observable')===0)return 220;
 if(t.indexOf('Exoplanet')===0||t.indexOf('Star ·')===0)return 16;
 if(t.indexOf('Interstellar')===0)return 42;
 return 14}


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

function keplerPos(el,d){








 var sp=el&&el.id&&window.UniverseEphemeris?.getInto?.('spice-'+el.id,J2000+d*86400000,_ephP);
 if(sp)return new THREE.Vector3(sp[0]/AU_KM*20,sp[1]/AU_KM*20,sp[2]/AU_KM*20);
 if(el&&ASTRO_BODY[el.id]){var av=astroAU(ASTRO_BODY[el.id],d);if(av)return av.multiplyScalar(20)}
 return elementsAU(el,d).multiplyScalar(20);
}



var AU_KM=UScale.AU_KM;
function keplerAU(el,d){
 var sp=el&&window.UniverseEphemeris?.getInto?.('spice-'+el.id,J2000+d*86400000,_ephP);if(sp)return new THREE.Vector3(sp[0],sp[1],sp[2]).multiplyScalar(1/AU_KM);
 if(el&&ASTRO_BODY[el.id]){var av=astroAU(ASTRO_BODY[el.id],d);if(av)return av}
 return elementsAU(el,d);
}
function fmtKm(km){if(km>=1e9)return compactNum(km/1e9)+'B km';if(km>=1e6)return compactNum(km/1e6)+'M km';if(km<1)return Math.round(km*1000)+' m';if(km<10)return km.toFixed(1)+' km';return compactNum(Math.round(km))+' km'}

function fmtLight(km){var s=km/299792.458;if(s<120)return s.toFixed(1)+' light-seconds';if(s<7200)return (s/60).toFixed(1)+' light-minutes';if(s<172800)return (s/3600).toFixed(1)+' light-hours';return (s/86400).toFixed(2)+' light-days'}

var orbitLines=[];

function orbitPoints(el,parent){
 var pts=[],save={a:el.a,e:el.e,I:el.I,L:el.L,lp:el.lp,om:el.om,period:el.period,id:el.id,rates:el.rates};
 for(var k=0;k<=180;k++){var dd=k/180*el.period;var p=keplerPos(save,dd-el.period*((el.L-el.lp)/360));pts.push(p)}
 var l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x334155,transparent:true,opacity:0.5}));
 if(parent||scene)(parent||scene).add(l); orbitLines.push(l); return l;
}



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

Object.assign(TEX,{mercury:BASE+'mercury_2k.jpg',venus:BASE+'venus_atmosphere_2k.jpg',saturn:BASE+'saturn_2k.jpg',uranus:BASE+'uranus_2k.jpg',neptune:BASE+'neptune_2k.jpg',
ceres:BASE+'ceres_2k.jpg',pluto:BASE+'pluto_2k.jpg',
titan:BASE+'titan_2k.jpg',charon:BASE+'charon_2k.jpg',phobos:BASE+'phobos_2k.png',deimos:BASE+'deimos_2k.png',
miranda:BASE+'miranda_2k.jpg',ariel:BASE+'ariel_2k.jpg',umbriel:BASE+'umbriel_2k.jpg',titania:BASE+'titania_2k.jpg',oberon:BASE+'oberon_2k.jpg',proteus:BASE+'proteus_2k.jpg',
io:BASE+'io_2k.jpg',europa:BASE+'europa_2k.jpg',ganymede:BASE+'ganymede_2k.jpg',callisto:BASE+'callisto_2k.jpg',mimas:BASE+'mimas_2k.jpg',enceladus:BASE+'enceladus_2k.jpg',tethys:BASE+'tethys_2k.jpg',dione:BASE+'dione_2k.jpg',rhea:BASE+'rhea_2k.jpg',iapetus:BASE+'iapetus_2k.jpg',triton:BASE+'triton_2k.jpg'});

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

var evictObservatoryBaseTextures=function(){return 0};






function restoreObservatoryHires(){
 if(!observatoryHiresPending.length)return 0;
 var pending=observatoryHiresPending;observatoryHiresPending=[];
 pending.forEach(function(e){


  if(window.UniverseRuntime?.sharedTextures&&!UniverseRuntime.sharedTextures.hold(e.tex,'globe:'+e.key))UniverseRuntime.sharedTextures.adopt(e.tex,e.tex.image?.src,'globe:'+e.key);
  queueTextureUpload(e.tex,function(){
   if(e.mat.map&&e.mat.map!==e.tex){releaseSharedTexture(e.tex,'globe:'+e.key);return;}
   e.mat.map=e.tex;e.mat.color.set(0xffffff);e.mat.needsUpdate=true;
  },{tag:'globe:'+e.key,onCancel:function(){releaseSharedTexture(e.tex,'globe:'+e.key);}});
 });
 try{window.UniverseFlightRecorder?.event('observatory-hires-restore',{queued:pending.length,budgeted:true},true);}catch(e){}
 return pending.length;
}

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

var observatoryBootQueue=[],observatoryBootReleased=false;


function observatoryBootLoad(fn){if(observatoryBootReleased)return bootLoad(fn);observatoryBootQueue.push(fn);return bootLoadChain;}
function entryBootLoad(fn){if(entryBootReleased)return bootLoad(fn);entryBootQueue.push(fn);return bootLoadChain;}

function releaseBootQueues(kind){

 if(kind==='observation'||kind==='qa'){observatoryBootReleased=true;observatoryBootQueue.splice(0).forEach(function(fn){bootLoad(fn);});}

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

var pickables=[], labelItems=[];


function register(name,obj,ud){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;   obj.userData=ud;ud.obj=obj;REG[name.toLowerCase()]={obj:obj,ud:ud};pickables.push(obj);
 var el=document.createElement('div');el.className='label';el.textContent=name;labelsEl&&labelsEl.appendChild(el);labelItems.push({obj:obj,el:el,name:name,ud:ud});}
function infoHTML(ud){return ud}
var SRC_SS='<br>Source: position — <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener">Astronomy Engine</a> (VSOP87, MIT), computed for the simulation date · texture: <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, CC BY 4.0 · facts: <a href="https://science.nasa.gov/solar-system/" target="_blank" rel="noopener">NASA Solar System Exploration</a>. Dwarf planets use JPL Small-Body elements.';



var solarGroup=isSimulationEntry()?null:new THREE.Group(); if(solarGroup)scene.add(solarGroup);


var measuredAsteroidRecs=[];
if(!isSimulationEntry())observatoryBootLoad(function(){return fetchBounded89('assets/shape/asteroids.json')  .then(r=>r.ok?r.json():[]).then(rows=>{if(!Array.isArray(rows))return;for(const d of rows){const p=d.positions,ix=d.indices,e=d.orbit;if(!Array.isArray(p)||!Array.isArray(ix)||p.length%3||ix.length%3||!p.every(Number.isFinite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<p.length/3)||!e||!['a','e','I','L','lp','om','period'].every(k=>Number.isFinite(e[k]))||e.e<0||e.e>=1||e.period<=0)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x8f8982,roughness:.92,metalness:0}));mesh.scale.setScalar(.65);mesh.visible=!simTrueScaleActive();solarGroup.add(mesh);const ud={name:d.name,type:'Asteroid · measured shape',fact:'NASA JPL radar-derived shape, with unmeasured albedo represented by neutral gray. Position is propagated from dated JPL osculating elements (two-body approximation); display size exaggerated for inspection. Not a physical flight destination.',grid:[['Geometry',String(ix.length/3)+' measured-model triangles'],['Orbit epoch',String(e.epoch)+' JD TDB'],['Semimajor axis',e.a.toFixed(4)+' AU'],['Eccentricity',e.e.toFixed(5)],['Position','Approximate two-body orbit'],['Texture','No resolved albedo supplied']],src:'<a href="https://echo.jpl.nasa.gov/asteroids/shapes/shapes.html" target="_blank" rel="noopener">JPL radar shape models</a> · <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html" target="_blank" rel="noopener">JPL Small-Body Database</a>'};register(d.name,mesh,ud);measuredAsteroidRecs.push({mesh,el:e,name:d.name});}if(S.view.mode==='small')renderSide();}).catch(e=>console.warn('Measured asteroid catalog unavailable',e));});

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
 spinG.add(mesh); tiltG.add(spinG); if(!isSimulationEntry()){solarGroup.add(tiltG);orbitPoints(el,solarGroup);}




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

var measuredShapes=new Map();
function attachMeasuredMoonShape(id,mesh,r){
 if(id!=='phobos')return;
 entryBootLoad(function(){return fetchBounded89('assets/shape/phobos.json').then(res=>{if(!res.ok)throw Error('Measured shape not installed');return res.json();}).then(d=>{
  if(d.id!==id||d.positions.length%3||d.indices.length%3||!d.positions.every(Number.isFinite)||!d.indices.every(i=>Number.isInteger(i)&&i>=0&&i<d.positions.length/3))throw Error('Invalid measured shape');
  const g=new THREE.BufferGeometry(),p=d.positions.map(v=>v*r);g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(d.indices);g.computeVertexNormals();


  const uv=[];for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],n=Math.hypot(x,y,z);let u=Math.atan2(z,-x)/(2*Math.PI);if(u<0)u+=1;uv.push(u,Math.asin(Math.max(-1,Math.min(1,y/n)))/Math.PI+.5);}
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));

  const ng=g.toNonIndexed(),u=ng.attributes.uv;for(let i=0;i<u.count;i+=3){const us=[u.getX(i),u.getX(i+1),u.getX(i+2)];if(Math.max(...us)-Math.min(...us)>.5)for(let j=0;j<3;j++)if(us[j]<.5)u.setX(i+j,us[j]+1);}
  ng.computeBoundingSphere();const old=mesh.geometry;mesh.geometry=ng;g.dispose();detachSharedSphereTopology(old);old.dispose();
  if(mesh.material.map){mesh.material.map.wrapS=THREE.RepeatWrapping;mesh.material.map.needsUpdate=true;}
  mesh.userData.measuredShape={source:d.source,triangles:d.indices.length/3,sourceRadiusKm:d.volumeRadiusKm,textureRegistration:'approximate'};measuredShapes.set(id,mesh.userData.measuredShape);
 }).catch(err=>console.warn(id,err.message));});
}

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



var beltPts=[];
(function(){if(isSimulationEntry())return;  function belt(n,r0,r1,y,c,size,op){var g=new THREE.BufferGeometry(),pos=new Float32Array(n*3);for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,r=r0+Math.random()*(r1-r0);pos.set([Math.cos(a)*r,(Math.random()-0.5)*y,Math.sin(a)*r],i*3)}g.setAttribute('position',new THREE.BufferAttribute(pos,3));var p=new THREE.Points(g,new THREE.PointsMaterial({size:size,color:c,map:dotTex,transparent:true,opacity:op,depthWrite:false}));solarGroup.add(p);beltPts.push(p)}
 belt(2200,dispDist(2.2),dispDist(3.2),2.2,0xa8a29e,0.55,0.8);
 belt(1500,dispDist(35),dispDist(48),7,0x94a3b8,0.7,0.5);})();











var HALLEY={a:17.834145,e:0.96714291,I:162.26269,L:236.200968,lp:169.75257,om:58.42008,period:27509.13};
var halleyMesh=null; if(!isSimulationEntry()){orbitPoints(HALLEY,solarGroup);
halleyMesh=new THREE.Mesh(new THREE.SphereGeometry(0.42,16,16),new THREE.MeshBasicMaterial({color:0xe0f2fe}));
var halleyTail=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0x7dd3fc,transparent:true,opacity:0.5,depthWrite:false,blending:THREE.AdditiveBlending})); halleyTail.scale.set(7,2.2,1); halleyMesh.add(halleyTail); solarGroup.add(halleyMesh);
register('Halley',halleyMesh,{name:"Halley's Comet",type:'Comet · 1P/Halley',fact:'The most famous comet in history, recorded since 240 BC. Its orbit is retrograde and wildly eccentric (e = 0.967): it dives inside Venus’s orbit, then sails out beyond Neptune. Last perihelion 9 Feb 1986; next 28 Jul 2061 — jump the clock there to meet it near the Sun. Right now it is the opposite extreme: about 35 AU from the Sun, just past its December 2023 aphelion and farther out than Neptune, falling back in at under 1 km/s.',grid:[['Orbital period','75.3 years'],['Perihelion','0.586 AU'],['Aphelion','35.1 AU'],['Eccentricity','0.967'],['Nucleus','15 × 8 km'],['Last perihelion','9 Feb 1986'],['Next perihelion','28 Jul 2061']],src:'Source: <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html" target="_blank" rel="noopener">JPL Small-Body Database</a>. Position calculated from orbital elements for the simulation date.'});
}





function shadowCone(rTop,rBottom,opacity){
 var g=new THREE.CylinderGeometry(rTop,rBottom,1,24,1,true); g.translate(0,0.5,0);
 var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:opacity,side:THREE.DoubleSide,depthWrite:false}));
 m.visible=false; solarGroup.add(m); return m;
}











var _eclipseDummy=function(){var o=new THREE.Object3D();o.visible=false;return o;};
var earthShadow=isSimulationEntry()?_eclipseDummy():shadowCone(0.001,1,0.38), moonShadow=isSimulationEntry()?_eclipseDummy():shadowCone(0.001,1,0.34);
var earthPenumbra=isSimulationEntry()?_eclipseDummy():shadowCone(1.83,1,0.10), moonPenumbra=isSimulationEntry()?_eclipseDummy():shadowCone(2.28,1,0.08);
earthShadow.frustumCulled=false; moonShadow.frustumCulled=false;
earthPenumbra.frustumCulled=false; moonPenumbra.frustumCulled=false;
var alignGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]);
var alignLine=isSimulationEntry()?_eclipseDummy():new THREE.Line(alignGeo,new THREE.LineBasicMaterial({color:0xfbbf24,transparent:true,opacity:0.55}));
alignLine.frustumCulled=false;
alignLine.visible=false; if(!isSimulationEntry())solarGroup.add(alignLine);
var YAXIS=new THREE.Vector3(0,1,0);




var astroEclCache={key:'',list:[]};
function astroEclipses(){
 var key=String(Math.floor(S.clock.simMs/(30*86400000)));
 if(key===astroEclCache.key)return astroEclCache.list;
 astroEclCache.key=key; astroEclCache.list=[];
 if(typeof Astronomy!=='undefined'){
  try{var le=Astronomy.SearchLunarEclipse(new Date(S.clock.simMs));
   if(le&&le.peak)astroEclCache.list.push({d:le.peak.date.toISOString().slice(0,10),n:(le.kind==='t'?'Total':le.kind==='p'?'Partial':'Penumbral')+' lunar eclipse',t:'Eclipse',ms:le.peak.date.getTime(),f:'Found by Astronomy Engine’s eclipse search from the simulation date — the shadow geometry in the scene is the real Sun–Earth–Moon alignment.'});
   var se=Astronomy.SearchGlobalSolarEclipse(new Date(S.clock.simMs));
   if(se&&se.peak)astroEclCache.list.push({d:se.peak.date.toISOString().slice(0,10),n:(se.kind==='t'?'Total':se.kind==='a'?'Annular':se.kind==='h'?'Hybrid':'Partial')+' solar eclipse',t:'Eclipse',ms:se.peak.date.getTime(),f:'Found by Astronomy Engine’s eclipse search from the simulation date — the shadow geometry in the scene is the real Sun–Earth–Moon alignment.'});
  }catch(e){}
 }
 return astroEclCache.list;
}
function eclipseState(){
 var active=null,nextEv=null;
 for(var i=0;i<EVENTS.length;i++){var ev=EVENTS[i];if(ev.t!=='Eclipse')continue;var t=ev._ms??(ev._ms=Date.parse(ev.d+'T12:00:00Z'));
  if(Math.abs(S.clock.simMs-t)<=2*86400000)active=ev;
  if(t>=S.clock.simMs-86400000&&(!nextEv||t<(nextEv._ms??(nextEv._ms=Date.parse(nextEv.d+'T12:00:00Z')))))nextEv=ev;}



 astroEclipses().forEach(function(ev){
  if(Math.abs(S.clock.simMs-ev.ms)<=2*86400000&&!active)active=ev;
  if(ev.ms>=S.clock.simMs-86400000&&(!nextEv||ev.ms<(nextEv._ms??(nextEv._ms=Date.parse(nextEv.d+'T12:00:00Z')))))nextEv=ev;});
 return {active:active,next:nextEv};
}
function updateEclipseGeometry(){
 var st=eclipseState();
 var showCones=(!!st.active||S.view.mode==='events')&&!simTrueScaleActive();
 var ep=planetRecs.earth.tiltG.position;
 var mp=tmpV2.copy(ep).add(moonRecs[0].mesh.position);
 var antiSun=ep.clone().normalize();
 earthShadow.visible=showCones; moonShadow.visible=showCones; alignLine.visible=showCones;
 earthPenumbra.visible=showCones; moonPenumbra.visible=showCones;
 if(showCones){
  var eR=planetRecs.earth.el.vr, sunR=6, gap=ep.distanceTo(mp);

  var eApex=eR*ep.length()/Math.max(0.1,sunR-eR);
  earthShadow.position.copy(ep); earthShadow.quaternion.setFromUnitVectors(YAXIS,antiSun); earthShadow.scale.set(eR,eApex,eR);
  earthPenumbra.position.copy(ep); earthPenumbra.quaternion.copy(earthShadow.quaternion); earthPenumbra.scale.set(eR,gap,eR);
  var mDir=mp.clone().normalize(), mR=Math.max(0.11,(3474/12742)*3.4);
  var mApex=mR*mp.length()/Math.max(0.1,sunR-mR);
  moonShadow.position.copy(mp); moonShadow.quaternion.setFromUnitVectors(YAXIS,mDir); moonShadow.scale.set(mR,mApex,mR);
  moonPenumbra.position.copy(mp); moonPenumbra.quaternion.copy(moonShadow.quaternion); moonPenumbra.scale.set(mR,gap,mR);
  var pos=alignGeo.attributes.position; pos.setXYZ(0,0,0,0); pos.setXYZ(1,ep.x,ep.y,ep.z); pos.setXYZ(2,mp.x,mp.y,mp.z); pos.needsUpdate=true;
 }
 return st;
}



var craftGroup=isSimulationEntry()?null:new THREE.Group(); if(craftGroup)solarGroup.add(craftGroup);
var craftRecs={};

function isDataOnlyCraft(id){return window.UniverseRealism?.BODIES?.[id]?.kind==='spacecraft';}


var ringTexC=canvasTex(128,128,function(x){x.strokeStyle='rgba(255,255,255,1)';x.lineWidth=6;x.beginPath();x.arc(64,64,50,0,7);x.stroke();x.fillStyle='rgba(255,255,255,1)';x.beginPath();x.arc(64,64,5,0,7);x.fill()});

function stdM(c,m,r){return new THREE.MeshStandardMaterial({color:c,metalness:m==null?0.65:m,roughness:r==null?0.42:r})}
var panelTexC=canvasTex(128,64,function(x,w,h){x.fillStyle='#16295e';x.fillRect(0,0,w,h);x.strokeStyle='rgba(147,197,253,.55)';x.lineWidth=1;for(var i=0;i<=8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(var j=0;j<=4;j++){x.beginPath();x.moveTo(0,j*h/4);x.lineTo(w,j*h/4);x.stroke()}});
var MAT_WHITE=stdM(0xf1f5f9,0.25,0.5), MAT_SILVER=stdM(0xb8c2cc,0.85,0.32), MAT_DARK=stdM(0x1f2937,0.6,0.5), MAT_GOLD=stdM(0xd4a017,0.9,0.3), MAT_GOLDFOIL=stdM(0xb45309,0.75,0.45), MAT_PANEL=new THREE.MeshStandardMaterial({map:panelTexC,metalness:0.55,roughness:0.35}), MAT_BLACK=stdM(0x0b0f16,0.4,0.6);
function part(parent,geo,mat,x,y,z,rx,ry,rz){var ms=new THREE.Mesh(geo,mat);ms.position.set(x||0,y||0,z||0);if(rx)ms.rotation.x=rx;if(ry)ms.rotation.y=ry;if(rz)ms.rotation.z=rz;parent.add(ms);return ms}
function panel(parent,w,h,mat,x,y,z,rz){return part(parent,new THREE.BoxGeometry(w,h,0.035),(mat||MAT_PANEL),x,y,z,0,0,rz||0)}

var MODEL_NOTES={
 perseverance:'Model: the rover itself — body (“warm electronics box”), camera mast, 6 wheels and sample arm, riding on Mars. Enlarged enormously & stylised.',
 curiosity:'Model: the rover itself — car-sized body, camera mast, 6 rocker-bogie wheels and rear RTG fin, riding on Mars. Enlarged enormously & stylised.'};






function buildCraftModel(cr){
 var g=new THREE.Group(), id=cr.id;
 if(id==='perseverance'||id==='curiosity'){
  var bodyM=id==='perseverance'?MAT_WHITE:MAT_GOLDFOIL;
  part(g,new THREE.BoxGeometry(0.62,0.3,0.45),bodyM,0,0.22,0);
  part(g,new THREE.BoxGeometry(0.4,0.1,0.3),MAT_DARK,0,0.42,0);
  part(g,new THREE.CylinderGeometry(0.035,0.035,0.55,8),MAT_SILVER,-0.18,0.68,0.12);
  part(g,new THREE.BoxGeometry(0.2,0.13,0.13),MAT_WHITE,-0.18,0.98,0.12);
  [[-0.26,0.26],[0,0.28],[0.26,0.26],[-0.26,-0.26],[0,-0.28],[0.26,-0.26]].forEach(function(w2){part(g,new THREE.CylinderGeometry(0.12,0.12,0.07,14),MAT_BLACK,w2[0],0.12,w2[1],Math.PI/2)});
  part(g,new THREE.CylinderGeometry(0.03,0.03,0.55,6),MAT_SILVER,0.3,0.3,0.3,0.9,0,-0.5);
  if(id==='curiosity')part(g,new THREE.BoxGeometry(0.34,0.3,0.08),MAT_DARK,0,0.35,-0.3,0.35);
  else part(g,new THREE.CylinderGeometry(0.05,0.05,0.3,8),MAT_GOLD,0.2,0.5,-0.2,0,0,0.6);
 }




 var _bb=box98(new THREE.Box3(),g); var _bs=new THREE.Vector3(); _bb.getSize(_bs);
 g.userData.baseWidth=Math.max(_bs.x,_bs.y,_bs.z)||4;
 g.userData.baseScale=cr.kind==='mars'?0.55:0.42;
 var ring=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:cr.color,transparent:true,opacity:0.55,depthWrite:false}));
 ring.scale.setScalar(cr.kind==='escape'?3.6:2.9); g.add(ring); g.userData.ring=ring;

 var hit=new THREE.Mesh(new THREE.SphereGeometry(2.4,10,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
 g.add(hit); g.userData.hit=hit;
 return g;
}
function craftMarker(cr){return buildCraftModel(cr)}
CRAFT.forEach(function(cr){




 if(cr.kind!=='mars'||isSimulationEntry())return;
 var mk=craftMarker(cr); craftGroup.add(mk);


 mk.scale.setScalar(0.55);
 var hit=mk.userData.hit;
 var extra=[['3D model',MODEL_NOTES[cr.id]||'Stylised low-poly model — enlarged far beyond true scale so it can be seen at all.']];
 var ud={name:cr.name,type:'Spacecraft',fact:cr.f,grid:[['Launched',cr.launch],['Status',cr.status]].concat(extra).concat([['Feed','CALCULATED — not live telemetry']]),src:'Source: '+cr.src+'. Position is propagated from documented reference data for the simulation date. This page has no live telemetry feed and never labels a calculation as one.',craft:cr};
 hit.userData=ud; ud.obj=hit;
 REG[cr.name.toLowerCase()]={obj:hit,ud:ud}; pickables.push(hit);
 var el=document.createElement('div');el.className='label';el.textContent=cr.name;labelsEl&&labelsEl.appendChild(el);labelItems.push({obj:mk,el:el,name:cr.name,ud:ud,craft:true});
 craftRecs[cr.id]={cr:cr,grp:mk,core:hit,ud:ud};
});




var SGP={recs:{},live:false,issAlt:null,issVel:null};
function parseTLEs(txt){
 var lines=String(txt).split(/\r?\n/),found={};
 for(var i=0;i+2<lines.length;i++){var nm=(lines[i]||'').trim();
  if(nm&&lines[i+1]&&lines[i+1].indexOf('1 ')===0&&lines[i+2]&&lines[i+2].indexOf('2 ')===0){
   var key=nm.indexOf('ISS')===0||nm.indexOf('ZARYA')>=0?'iss':(nm.indexOf('HST')===0||nm.indexOf('HUBBLE')>=0)?'hubble':null;
   if(key&&!found[key]){try{found[key]=satellite.twoline2satrec(lines[i+1],lines[i+2])}catch(e){}}}}
 return found;
}
function loadTLEs(){
 if(typeof satellite==='undefined')return;
 var apply=function(txt,live){var f=parseTLEs(txt);Object.keys(f).forEach(function(k){SGP.recs[k]=f[k]});if(f.iss&&live)SGP.live=true};
 fetchBounded89('assets/data/stations.tle').then(function(r){if(!r.ok)throw Error(r.status);return r.text()}).then(function(t){apply(t,false)}).catch(function(){reportLoadIssue('Station TLE seed','live refresh may still arrive')});
 fetchBounded89('https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle').then(function(r){if(!r.ok)throw Error(r.status);return r.text()}).then(function(t){if(t&&t.indexOf('25544')>=0)apply(t,true)}).catch(function(){reportLoadIssue('Live ISS TLE','bundled seed in use')});
 fetchBounded89('https://celestrak.org/NORAD/elements/gp.php?CATNR=20580&FORMAT=tle').then(function(r){if(!r.ok)throw Error(r.status);return r.text()}).then(function(t){if(t&&t.indexOf('20580')>=0)apply(t,true)}).catch(function(){reportLoadIssue('Live Hubble TLE','bundled seed in use')});
}
if(!isSimulationEntry())loadTLEs();
function sgpOffset(id){
 var rec=SGP.recs[id]; if(!rec||typeof satellite==='undefined')return null;
 try{var pv=satellite.propagate(rec,new Date(S.clock.simMs));
  if(!pv||!pv.position||typeof pv.position.x!=='number')return null;
  var p=pv.position, off=new THREE.Vector3(p.x,-p.y*0.397777+p.z*0.917482,-p.y*0.917482-p.z*0.397777), km=off.length();
  var cr=craftRecs[id]?craftRecs[id].cr:null;
  var rr=cr&&cr._orbR?cr._orbR:localOrbitR(planetRecs.earth.el.vr,km);
  if(id==='iss'&&pv.velocity){SGP.issAlt=km-6371;SGP.issVel=Math.sqrt(pv.velocity.x*pv.velocity.x+pv.velocity.y*pv.velocity.y+pv.velocity.z*pv.velocity.z)}
  return off.normalize().multiplyScalar(rr);
 }catch(e){return null}
}





var exoGroup=new THREE.Group(); if(!isSimulationEntry())scene.add(exoGroup);
var exoSysGroups={}, exoSysHosts={}, exoSysPlanets={}, currentExoSys='trappist';
var exoRecs=[];
(function(){if(isSimulationEntry())return;
 var trapHome=new THREE.Group(); trapHome.position.copy(radecVec(23.108,-5.043,uniLy(40.66))); exoGroup.add(trapHome); exoSysGroups.trappist=trapHome;



 var trapLight=new THREE.PointLight(0xffc7a3,1200,0,1.55); trapHome.add(trapLight);
 var trapPlanets=new THREE.Group(); trapPlanets.visible=false; trapHome.add(trapPlanets); exoSysPlanets.trappist=trapPlanets;
 var star=new THREE.Mesh(new THREE.SphereGeometry(3,32,32),new THREE.MeshBasicMaterial({color:0xfb7185})); trapHome.add(star);
 var sg=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfb7185,transparent:true,opacity:0.7,depthWrite:false,blending:THREE.AdditiveBlending})); sg.scale.setScalar(16); trapHome.add(sg);
 register('TRAPPIST-1',star,{name:'TRAPPIST-1',sysId:'trappist',type:'Star · ultra-cool red dwarf',fact:'A red dwarf only slightly larger than Jupiter, 40.7 light-years away in Aquarius (Gaia parallax 12.467 pc; older 39.5 ly was pre-Gaia), hosting seven Earth-sized planets — more than any other known system of its kind. Planet distances here are illustrative (log-spaced); periods and radii are the real NASA Exoplanet Archive values.',grid:[['Distance','40.7 ly (12.467 pc, Gaia)'],['Luminosity','0.00055 L☉'],['Mass / radius','0.0898 M☉ · 0.119 R☉'],['Direction','RA 23h 06m · Dec −05° 02′ (J2000) — the system sits at its real place in the one scene'],['Planets','7 confirmed'],['Spectral type','M8V'],['Discovered','2016–2017 (transit)']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'});
 TRAPPIST.forEach(function(tp,i){
  var d=8+i*5.2, r=0.55+tp[2]*0.55;
  var m=new THREE.Mesh(new THREE.SphereGeometry(r,24,24),new THREE.MeshStandardMaterial({color:0x88817a,roughness:0.8}));
  var pts=[];for(var k=0;k<=90;k++){var a=k/90*Math.PI*2;pts.push(new THREE.Vector3((Math.cos(a)-tp[5])*d,0,Math.sin(a)*Math.sqrt(1-tp[5]*tp[5])*d))}
  trapPlanets.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x475569,transparent:true,opacity:0.6})));
  trapPlanets.add(m);
  var ex=EXO[1];
  var ud={name:'TRAPPIST-1 '+tp[0],type:'Exoplanet · TRAPPIST-1 system',sysId:'trappist',fact:tp[0]==='e'?ex.f:'One of seven Earth-sized worlds around TRAPPIST-1. Real period, radius and mass shown; its spacing in this view is illustrative so the whole system fits on screen.',grid:[['Host star','TRAPPIST-1'],['Distance from Earth','40.7 ly'],['Orbital period',tp[1]+' days'],['Semi-major axis',tp[4]+' AU'],['Eccentricity','≈'+tp[5]+' (TTV)'],['Starlight',(0.000552/(tp[4]*tp[4])).toFixed(2)+'× Earth'],['Radius',tp[2]+' R⊕'],['Mass',tp[3]],['Discovery','2017 · Transit'],['Habitable zone',(tp[0]==='e'||tp[0]==='f')?'Yes — conservative habitable zone':tp[0]==='g'?'Yes — outer habitable zone':tp[0]==='d'?'Inner edge — optimistic zone only, likely too hot':'No']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'};
  ud.grid.push(['Atmospheric evidence',tp[0]==='b'||tp[0]==='c'?'No thick atmosphere detected; bare rock compatible':tp[0]==='d'||tp[0]==='e'?'Thick hydrogen atmosphere ruled out; other scenarios unresolved':'Unconstrained']);ud.grid.push(['Rendered appearance','Neutral illustrative albedo; no measured surface map or claimed atmosphere']);ud.src+=' <a href="https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-is-webb-revealing-about-the-trappist-1-system/" target="_blank" rel="noopener">NASA Webb atmospheric constraints</a>.';register('TRAPPIST-1 '+tp[0],m,ud); exoRecs.push({mesh:m,d:d,per:tp[1],phase:i*1.7,ecc:tp[5]});
 });



})();


var deepGroup=new THREE.Group(); if(!isSimulationEntry())scene.add(deepGroup);
if(!isSimulationEntry())DEEP.forEach(function(dobj,i){
 var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:dobj.c,transparent:true,opacity:0.95,depthWrite:false,blending:THREE.AdditiveBlending}));





 var R=uniLy(parseLy(dobj.dist)), dpos;
 if(isFinite(dobj.ra)&&isFinite(dobj.dec)){dpos=radecVec(dobj.ra,dobj.dec,R)}
 else{var da=i*2.399, de2=Math.sin(i*1.7)*0.55; dpos=new THREE.Vector3(Math.cos(da)*Math.cos(de2)*R,Math.sin(de2)*R,Math.sin(da)*Math.cos(de2)*R)}
 sp.position.copy(dpos); sp.scale.setScalar(dobj.s); deepGroup.add(sp);
 var dm=DEEP_META[dobj.n]||dobj;





 if(dm.img){sp.scale.setScalar(dobj.s*1.8);queuePlanetTexture(dm.img,function(t){capStartupTexture(t,1024);t.colorSpace=THREE.SRGBColorSpace;sp.material.map=t;sp.material.color.set(0xffffff);sp.material.needsUpdate=true},function(){},window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.idle:20)}
 var rep=dm.img?'Actual telescope imagery — shown in this panel':(dm.imgKind&&dm.imgKind.indexOf('VISUALISATION')>=0)?'Scientific visualisation — no direct image exists; the marker is illustrative':(dm.imgKind?'Actual data image (radio reconstruction) — see caption':'Catalogue object — stylised navigation marker; no photo bundled for this object');
 var ud={name:dobj.n,type:'Deep space · '+dobj.t,fact:dobj.f,img:dm.img||null,imgCap:dm.imgCap||null,grid:[['Type',dobj.t],['Category',dm.cat||'—'],['Catalogue',dm.cat2||'—'],['Constellation',dm.con||'—'],['Distance',dobj.dist],['Direction',isFinite(dobj.ra)?('RA '+dobj.ra.toFixed(3)+'h · Dec '+(dobj.dec>=0?'+':'')+dobj.dec.toFixed(2)+'° (J2000) — real catalogue direction, log distance'):'schematic'],['Imagery',dm.imgKind||'—'],['Representation',rep]],src:'Sources: Messier/NGC catalogues & <a href="https://science.nasa.gov/image-detail/" target="_blank" rel="noopener">NASA/ESA object pages</a>; imagery via the <a href="https://images.nasa.gov/" target="_blank" rel="noopener">NASA Image Library</a>. In the one universe, this marker sits at the object’s <b>real catalogue distance</b> from the Sun on the unified logarithmic scale; its direction is its real catalogue RA/Dec (J2000); the marker disc is a navigation glow, not the object’s true angular size (the Ring Nebula is ~1.4 arcmin across in reality).'};
 sp.userData=ud; ud.obj=sp; REG[dobj.n.toLowerCase()]={obj:sp,ud:ud}; pickables.push(sp);
 var el=document.createElement('div');el.className='label';el.textContent=dobj.n;labelsEl&&labelsEl.appendChild(el);labelItems.push({obj:sp,el:el,name:dobj.n,ud:ud,deep:true});
});

bootLoad(function(){return loadDeepsky230().then(function(data){
 var objs=data.objects||[]; if(!objs.length)return;



 if(!skyDeepGeometry){skyDeepGeometry=makeDeepSkyGeometry169(objs);skyInstances.forEach(fillSimulationSky);}
 if(isSimulationEntry())return;
 var N=objs.length,pos=new Float32Array(N*3),col=new Float32Array(N*3),c=new THREE.Color(),R=5850;
 var typeCol={G:0xbfdbfe,Gx:0xbfdbfe,E:0xfde68a,R:0xfde68a,Nb:0x7dd3fc,PN:0x4ade80,OCl:0x93c5fd,GCl:0xfef3c7,Cl:0x93c5fd};
 for(var i=0;i<N;i++){var o=objs[i];
  var _dp=radecVec(o.ra_deg/15,o.dec_deg,R);
  pos.set([_dp.x,_dp.y,_dp.z],i*3);
  c.set(typeCol[o.type]||0xa5b4fc);
  var b=o.mag!=null?Math.max(0.25,Math.min(1.1,1.15-0.09*o.mag)):0.5;
  col.set([c.r*b,c.g*b,c.b*b],i*3)}
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 var dp=new THREE.Points(g,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.7}));deepGroup.add(dp);freezeObsNode(dp);
}).catch(function(){reportLoadIssue('Deep-sky catalogue','catalogue points unavailable')});});
var GALC=null,GALN=null;
var milkyGroup=new THREE.Group(); if(!isSimulationEntry())scene.add(milkyGroup);
(function(){if(isSimulationEntry())return;
 var N=42000,pos=new Float32Array(N*3),col=new Float32Array(N*3),c=new THREE.Color();
 var seed=918273;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}


 for(var i=0;i<N;i++){
  var arm=i%4,t=Math.pow(rnd(),.85),ang=arm*Math.PI/2+t*4.8+(rnd()-.5)*(.22+.30*t),r=14+t*236,  y=(rnd()-.5)*(12*(1-t)+2);
  if(i<N*.12){r=55*Math.pow(rnd(),1.8);ang=rnd()*Math.PI*2;y=(rnd()-.5)*22*(1-r/60);}
  var xx=Math.cos(ang)*r,zz=Math.sin(ang)*r;if(i<N*.12)zz*=.48;
  pos.set([xx,y,zz],i*3);c.set(r<65?0xffe1aa:t<.65?0xf0f4ff:0x9ebcff);
  c.multiplyScalar(.65+.35*rnd());col.set([c.r,c.g,c.b],i*3);
 }
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 var pts=new THREE.Points(g,new THREE.PointsMaterial({size:3.0,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.85}));
 milkyGroup.add(pts);
 var core=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfbbf24,transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending})); core.scale.setScalar(16); milkyGroup.add(core);






 var gcPos=radecVec(17.761,-29.008,uniLy(26670));
 var sunLocal=new THREE.Vector3(120,0,60), mwS=gcPos.length()/sunLocal.length();
 milkyGroup.scale.setScalar(mwS);



 var _gcDir=gcPos.clone().normalize();
 var _ngp=radecVec(12.857,27.128,1).normalize();
 _ngp.addScaledVector(_gcDir,-_ngp.dot(_gcDir)).normalize();
 var _e1=sunLocal.clone().normalize(),_e2=new THREE.Vector3(0,1,0),_e3=new THREE.Vector3().crossVectors(_e1,_e2).normalize();
 _e2=new THREE.Vector3().crossVectors(_e3,_e1).normalize();
 var _f1=_gcDir.clone().negate(),_f2=_ngp,_f3=new THREE.Vector3().crossVectors(_f1,_f2).normalize();
 var _mF=new THREE.Matrix4().makeBasis(_f1,_f2,_f3),_mE=new THREE.Matrix4().makeBasis(_e1,_e2,_e3);
 milkyGroup.quaternion.setFromRotationMatrix(_mF.multiply(_mE.transpose()));
 milkyGroup.position.copy(gcPos);
 GALC=gcPos.clone(); GALN=new THREE.Vector3(0,1,0).applyQuaternion(milkyGroup.quaternion);
 var sgrUd=(REG['sagittarius a*']||{}).ud; if(sgrUd){core.userData=sgrUd;pickables.push(core)}
 var el=document.createElement('div');el.className='label';el.textContent='Galactic centre · Sagittarius A*';labelsEl&&labelsEl.appendChild(el);labelItems.push({obj:core,el:el,name:'GalacticCentre',ud:{name:'Galactic centre',type:'Milky Way · centre'},milky:true});
})();


var starsGroup=new THREE.Group(); if(!isSimulationEntry())scene.add(starsGroup);
function radecVec(raH,decDeg,r){



 var ra=raH/24*Math.PI*2, dc=decDeg*D2R;
 var xe=Math.cos(dc)*Math.cos(ra), ye=Math.cos(dc)*Math.sin(ra), ze=Math.sin(dc);
 var yEcl=ye*CEPS+ze*SEPS, zEcl=-ye*SEPS+ze*CEPS;
 return new THREE.Vector3(r*xe,r*zEcl,-r*yEcl)}
(function(){




 if(isSimulationEntry())return;
 NEARBY_STARS.forEach(function(st){
  var r=uniLy(st.d);
  var pos=radecVec(st.ra,st.dec,r); if(st.off)pos.x+=st.off[0]*6,pos.y+=st.off[1]*6,pos.z+=st.off[2]*6;
  var col=new THREE.Color(st.c);
  var mesh=new THREE.Mesh(new THREE.SphereGeometry(st.sz*2.4,20,20),new THREE.MeshBasicMaterial({color:col}));
  mesh.position.copy(pos);
  var glow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:col,transparent:true,opacity:0.75,depthWrite:false,blending:THREE.AdditiveBlending})); glow.scale.setScalar(st.sz*17); mesh.add(glow);
  starsGroup.add(mesh);
  var ud={name:st.n,type:'Nearby star',fact:st.f,grid:[['Distance from Sun',st.d+' ly ('+(st.d*0.3066).toFixed(2)+' pc)'],['Spectral type',st.sp],['Constellation',st.con],['Position','RA '+(st.ra*15).toFixed(1)+'° · Dec '+(st.dec>=0?'+':'')+st.dec+'° (J2000)'],['Known planets',st.pl],['View scale','LOGARITHMIC distance — direction real (RA/Dec); disc is an enlarged marker, not true angular size'+(st.off?'; companion separation enlarged for visibility':'')]],src:'Sources: <a href="https://simbad.cds.unistra.fr/simbad/" target="_blank" rel="noopener">SIMBAD</a> / Gaia-class parallaxes; planets: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a> (candidates labelled as candidates).'};
  register(st.n,mesh,ud);

  labelItems[labelItems.length-1].stars=true;
 });
})();


var helioShells=[], edgeShellMat=null;
function bubbleShell(r,hex,alpha){
 var mat=new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(hex)},a:{value:alpha}},
  vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying vec3 vN;varying vec3 vV;uniform vec3 c;uniform float a;void main(){float i=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.6);gl_FragColor=vec4(c,1.0)*(i*0.9+0.035)*a;}',
  transparent:true,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false});
 mat.userData.__bA=alpha;
 var m=new THREE.Mesh(new THREE.SphereGeometry(r,48,32),mat); m.raycast=function(){}; return m;
}
var mvGroup=null;
function tagLayerMats(root){walk98(root,function(o){var m=o.material;if(!m)return;
 if(m.uniforms&&m.uniforms.a&&m.userData.__bA===undefined)m.userData.__bA=m.uniforms.a.value;
 if(typeof m.opacity==='number'&&m.userData.__bOp===undefined)m.userData.__bOp=m.opacity;
 if(!m.isShaderMaterial)m.transparent=true})}
function setGroupFade(root,f){if(!root)return;root.visible=f>0.03;if(!root.visible)return;




 var cache=root.userData.__fadeMats;
 if(!cache||cache.children!==root.children.length){
  cache={children:root.children.length,mats:[],last:null};
  walk98(root,function(o){if(o.material)cache.mats.push(o.material)});
  root.userData.__fadeMats=cache;
 }
 if(cache.last!==null&&Math.abs(cache.last-f)<0.001)return;
 cache.last=f;
 for(var i=0;i<cache.mats.length;i++){var m=cache.mats[i];
  if(m.uniforms&&m.uniforms.a)m.uniforms.a.value=(m.userData.__bA||0)*f;
  else if(typeof m.opacity==='number')m.opacity=(m.userData.__bOp!==undefined?m.userData.__bOp:1)*f}}
var layerCur={stars:1,deep:1,milky:1,cosmic:0}, layerTagged=false;
var layerFadeTargets={stars:0,deep:0,milky:0,cosmic:0};
function sstep(a,b,x){var t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t)}
function updateLayerFades(dt){
 if(!layerTagged){layerTagged=true;[starsGroup,deepGroup,milkyGroup,cosmicGroup].forEach(tagLayerMats)}
 var camR=camera.position.length();
 var webD=sstep(6000,7000,camR), mvD=sstep(6900,7700,camR);




 var T=layerFadeTargets;T.stars=0.7;T.deep=0.35;T.milky=0.4;T.cosmic=0.5;
 if(S.view.mode==='stars'){T.stars=1;T.deep=0.15;T.milky=0.15;T.cosmic=0.4}
 else if(S.view.mode==='exo'){T.stars=0.9;T.deep=0.2;T.milky=0.2;T.cosmic=0.35}
 else if(S.view.mode==='deep'){T.deep=1;T.milky=0;T.cosmic=0;T.stars=0.25}
 else if(S.view.mode==='milkyway'){T.milky=1;T.deep=0;T.cosmic=0;T.stars=0.12}
 else if(S.view.mode==='cosmic'){T.cosmic=1;T.deep=0.08;T.milky=0;T.stars=0.12}
 else if(S.view.mode==='interstellar'){T.stars=0.55;T.deep=0;T.milky=0;T.cosmic=0}






 var _simTS=simTrueScaleActive();
 if(_simTS){T.stars=0;T.deep=0;T.milky=0;T.cosmic=0;layerCur.stars=0;layerCur.deep=0;layerCur.milky=0;layerCur.cosmic=0;}
 T.cosmic*=webD;

 for(var hs=0;hs<helioShells.length;hs++){var hsh=helioShells[hs];hsh.mat.uniforms.a.value=(S.view.mode==='interstellar'&&!_simTS?hsh.base:0)*sstep(hsh.r*0.85,hsh.r*1.15,camR)}
 if(edgeShellMat)edgeShellMat.userData.__bA=0.10*sstep(6250,6950,camR);
 var k=dampK(2.45,dt);
 layerCur.stars+=(T.stars-layerCur.stars)*k; layerCur.deep+=(T.deep-layerCur.deep)*k;
 layerCur.milky+=(T.milky-layerCur.milky)*k; layerCur.cosmic+=(T.cosmic-layerCur.cosmic)*k;
 setGroupFade(starsGroup,layerCur.stars); setGroupFade(deepGroup,layerCur.deep);
 setGroupFade(milkyGroup,layerCur.milky); setGroupFade(cosmicGroup,layerCur.cosmic);
 if(mvGroup)setGroupFade(mvGroup,layerCur.cosmic*mvD);
}


var cosmicGroup=new THREE.Group(); if(!isSimulationEntry())scene.add(cosmicGroup);
(function(){if(isSimulationEntry())return;





 COSMIC.forEach(function(cx,i){
  var ang=i*2.399, r=uniLy(cx.dMly*1e6);
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:cx.c,transparent:true,opacity:cx.t.indexOf('void')>=0?0.4:0.95,depthWrite:false,blending:THREE.AdditiveBlending}));
  sp.position.set(Math.cos(ang)*r,Math.sin(i*1.7)*22,Math.sin(ang)*r); sp.scale.setScalar(cx.s); cosmicGroup.add(sp);
  var ud={name:cx.n,type:'Large-scale structure · '+cx.t,fact:cx.f,grid:[['Type',cx.t],['Distance',cx.dist],['View scale','LOGARITHMIC distance · SCHEMATIC direction'],['Representation','Illustrative map marker — real distance in this panel']],src:'Sources: published cluster/supercluster catalogues (NASA/IPAC Extragalactic Database class data). This view is a labelled schematic map — it never claims true scale or true direction.'};
  sp.userData=ud; ud.obj=sp; REG[cx.n.toLowerCase()]={obj:sp,ud:ud}; pickables.push(sp);
  var el=document.createElement('div');el.className='label';el.textContent=cx.n;labelsEl&&labelsEl.appendChild(el);labelItems.push({obj:sp,el:el,name:cx.n,ud:ud,cosmic:true});
 });

 (function(){
  var seed=987123; function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  var centres=[];
  COSMIC.forEach(function(cx,i){var ang=i*2.399,r=uniLy(cx.dMly*1e6);centres.push(new THREE.Vector3(Math.cos(ang)*r,Math.sin(i*1.7)*22,Math.sin(ang)*r))});
  for(var ci=0;ci<16;ci++){var th=rnd()*Math.PI*2,ph=Math.acos(2*rnd()-1),rr=5650+rnd()*450;  centres.push(new THREE.Vector3(rr*Math.sin(ph)*Math.cos(th),rr*Math.cos(ph)*0.7,rr*Math.sin(ph)*Math.sin(th)))}
  var voidPos=centres[7];
  var nodes=[];
  centres.forEach(function(c){var n=6+Math.floor(rnd()*5);for(var k=0;k<n;k++)nodes.push(new THREE.Vector3(c.x+(rnd()-0.5)*130,c.y+(rnd()-0.5)*70,c.z+(rnd()-0.5)*130))});
  var segs=[];
  nodes.forEach(function(nd,i){var ds=[];nodes.forEach(function(o,j){if(j!==i)ds.push([nd.distanceTo(o),j])});ds.sort(function(a,b){return a[0]-b[0]});
   for(var k=0;k<2&&k<ds.length;k++){var j=ds[k][1];if(j>i)segs.push([nd,nodes[j]])}});


  centres.forEach(function(c,i){if(c===voidPos)return;var near=centres.map((v,j)=>[v.distanceTo(c),j]).filter(x=>x[1]!==i&&centres[x[1]]!==voidPos).sort((a,b)=>a[0]-b[0]);for(const [,j] of near.slice(0,3)){if(j>i)segs.push([c,centres[j]]);}});
  var lp=[];segs.forEach(function(s){lp.push(s[0].x,s[0].y,s[0].z,s[1].x,s[1].y,s[1].z)});
  var lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(lp),3));
  cosmicGroup.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xa78bfa,transparent:true,opacity:0.24,blending:THREE.AdditiveBlending,depthWrite:false})));
  var pp=[],pc=[],cA=new THREE.Color(0xc4b5fd),cB=new THREE.Color(0xf5d0fe),cC=new THREE.Color(0xf0abfc),tc=new THREE.Color();
  segs.forEach(function(s){for(var k=0,steps=Math.max(22,Math.min(180,Math.ceil(s[0].distanceTo(s[1])/12)));k<steps;k++){var t=k/steps;
   var pv=new THREE.Vector3(s[0].x+(s[1].x-s[0].x)*t+(rnd()-0.5)*16,s[0].y+(s[1].y-s[0].y)*t+(rnd()-0.5)*16,s[0].z+(s[1].z-s[0].z)*t+(rnd()-0.5)*16);
   if(pv.distanceTo(voidPos)<110)continue; pp.push(pv.x,pv.y,pv.z); var u=rnd(); tc.copy(u<0.45?cA:u<0.75?cB:cC); pc.push(tc.r,tc.g,tc.b)}});
  for(var f=0;f<700;f++){var th2=rnd()*Math.PI*2,ph2=Math.acos(2*rnd()-1),rr2=5600+rnd()*500;
   var fv=new THREE.Vector3(rr2*Math.sin(ph2)*Math.cos(th2),rr2*Math.cos(ph2)*0.7,rr2*Math.sin(ph2)*Math.sin(th2));
   if(fv.distanceTo(voidPos)<110)continue; pp.push(fv.x,fv.y,fv.z); tc.copy(cA).multiplyScalar(0.55); pc.push(tc.r,tc.g,tc.b)}
  var pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pp),3)); pg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(pc),3));
  cosmicGroup.add(new THREE.Points(pg,new THREE.PointsMaterial({size:2.4,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending,depthWrite:false})));
 })();

 var edgeR=uniLy(4.65e10);
 var edge=bubbleShell(edgeR,0x7dd3fc,0.5);
 cosmicGroup.add(edge); edgeShellMat=edge.material;
 register('Edge of the observable universe',edge,{name:'Edge of the observable universe',view:'cosmic',type:'Large-scale structure · the observable limit',fact:'Everything humanity can ever see sits inside this shell: the observable universe, ~93 billion light-years across (46.5 billion in every direction). Its edge is not a wall in space — it is a horizon in time: light from farther away has not had the 13.8 billion years since the Big Bang to reach us, and cosmic expansion carries those regions away faster than their light can cross. Every object in this entire scene — the Sun, the stars, the galaxies, the cosmic web — lives inside this one shell, in this one universe.',grid:[['Diameter','≈93 billion ly'],['Radius','≈46.5 billion ly'],['Age of the universe','13.8 billion years'],['Galaxies inside','~200 billion – 2 trillion (estimates)'],['View scale','LOGARITHMIC — this shell is the outer rung of the one scale']],src:'Sources: Planck-collaboration cosmology; <a href="https://science.nasa.gov/universe/" target="_blank" rel="noopener">NASA — the universe</a>.'});
 labelItems[labelItems.length-1].cosmic=true;
 var epi=pickables.indexOf(edge); if(epi>=0)pickables.splice(epi,1);

 mvGroup=new THREE.Group(); cosmicGroup.add(mvGroup);
 var MV_COLS=[0xa78bfa,0x67e8f9,0xfda4af,0xfde68a,0x86efac,0x93c5fd];
 var mvFact='This bubble is one of six drawn beyond the edge of the observable universe, standing for the MULTIVERSE hypothesis — other universes possibly spawned by eternal inflation or suggested by some interpretations of quantum mechanics. Each bubble is drawn containing its own cosmic web of filaments, because that is the picture the hypothesis paints: not one universe with one web, but many universes, each with a web of its own. Be clear about what this is: there is NO observational evidence for any other universe, no data, no catalogue, no measurement, and no real texture exists to copy — these are schematic representations of an idea, drawn outside everything real and labelled speculation. They are not astronomy data and this app never presents them as any.';
 var mvGrid=[['Status','HYPOTHETICAL — unobserved, possibly unobservable'],['Evidence','None'],['Ideas behind it','Eternal inflation · string landscape · many-worlds'],['In this scene','Six bubble universes beyond the observable edge, each with its own web inside, deliberately faint']];
 var mvSrc='No source exists — that is the point. Contrast: <a href="https://science.nasa.gov/universe/" target="_blank" rel="noopener">NASA — the observable universe (what is actually known)</a>.';
 for(var mi=0;mi<6;mi++){
  var ma=mi*2.399+0.8, mr2=edgeR+330+mi*125, br=108+mi*13;
  var bg=new THREE.Group(); bg.position.set(Math.cos(ma)*mr2,Math.sin(mi*1.9)*190,Math.sin(ma)*mr2); mvGroup.add(bg);
  bg.add(bubbleShell(br,MV_COLS[mi],0.62));

  var bseed=987654+mi*7919; function brnd(){bseed=(bseed*1664525+1013904223)>>>0;return bseed/4294967296}
  var bcen=[]; for(var bc=0;bc<7;bc++){var bth=brnd()*Math.PI*2,bph=Math.acos(2*brnd()-1),brr=br*0.55*brnd();bcen.push(new THREE.Vector3(brr*Math.sin(bph)*Math.cos(bth),brr*Math.cos(bph)*0.7,brr*Math.sin(bph)*Math.sin(bth)))}
  var bp=[],bpc=[],bc1=new THREE.Color(MV_COLS[mi]),bc2=new THREE.Color(0xffffff),btc=new THREE.Color();
  bcen.forEach(function(c){for(var bk=0;bk<64;bk++){var bt=brnd(),o=bcen[Math.floor(brnd()*bcen.length)];
   bp.push(c.x+(o.x-c.x)*bt+(brnd()-0.5)*br*0.16, c.y+(o.y-c.y)*bt+(brnd()-0.5)*br*0.16, c.z+(o.z-c.z)*bt+(brnd()-0.5)*br*0.16);
   btc.copy(brnd()<0.7?bc1:bc2); bpc.push(btc.r,btc.g,btc.b)}});
  var bpg=new THREE.BufferGeometry(); bpg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bp),3)); bpg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(bpc),3));
  bg.add(new THREE.Points(bpg,new THREE.PointsMaterial({size:2.7,map:dotTex,vertexColors:true,transparent:true,opacity:0.92,blending:THREE.AdditiveBlending,depthWrite:false})));
  var bsp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:MV_COLS[mi],transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}));
  bsp.scale.setScalar(br*0.5); bg.add(bsp);
  var bud={name:mi===0?'Multiverse — hypothetical bubble universes':'Bubble universe '+(mi+1)+' — speculative',view:'cosmic',type:'Beyond the observable universe · SPECULATIVE',fact:mvFact,grid:mvGrid,src:mvSrc};
  register(bud.name,bsp,bud);
  labelItems[labelItems.length-1].cosmic=true}
})();


var ismPts=null, ismBase=null, ismPhase=null, ISM_N=420;
var oortPts=null, oortMk=null, proximaMk=null, proximaLine=null;





var ISM_DIR=(function(){var lo=75.59*D2R,la=-5.14*D2R;return new THREE.Vector3(Math.cos(la)*Math.cos(lo),Math.sin(la),-Math.cos(la)*Math.sin(lo))})();
(function(){if(isSimulationEntry())return;
 function shell(r,color,op,name,ud){var m=bubbleShell(r,color,op*2.8);solarGroup.add(m);helioShells.push({mat:m.material,base:op*2.8,r:r,mesh:m});register(name,m,ud);labelItems[labelItems.length-1].inter=true;
  var pi=pickables.indexOf(m);if(pi>=0)pickables.splice(pi,1);return m}
 shell(dispDist(94),0x38bdf8,0.15,'Termination shock (94 AU)',{name:'Termination shock (94 AU)',view:'interstellar',type:'Interstellar · heliosphere boundary',fact:'Where the solar wind, supersonic for its whole journey, abruptly slows to subsonic speeds as it begins to feel the interstellar medium. Voyager 1 crossed it in December 2004 at 94.0 AU; Voyager 2 crossed in 2007 at 83.7 AU — the boundary is not a perfect sphere, which is why the two crossings differ.',grid:[['Voyager 1 crossing','Dec 2004 · 94.0 AU'],['Voyager 2 crossing','2007 · 83.7 AU'],['Solar wind beyond it','Slows, heats, turns'],['View scale','Same one scene — the Solar System’s true proportional AU scale (1 AU = 20 units); the real planets orbit inside this shell']],src:'Source: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Voyager mission</a>.'});
 shell(dispDist(120),0x4ade80,0.22,'Heliopause (120 AU)',{name:'Heliopause (120 AU)',view:'interstellar',type:'Interstellar · the edge of the Sun’s bubble',fact:'The true border of interstellar space: beyond it, the solar wind stops and the plasma, particles and magnetic field are those of the local interstellar medium. Voyager 1 crossed on 25 Aug 2012 — the first human-made object in interstellar space. Its plasma instrument had failed, so the crossing was proven by a solar eruption’s ripples and galactic cosmic rays, not a direct wind reading. In this one universe the shell wraps the actual solar system — zoom in through it and the real planets are inside, and both Voyagers fly outside it.',grid:[['Voyager 1 crossing','25 Aug 2012 · ~121.6 AU'],['Voyager 2 crossing','5 Nov 2018 · ~119 AU'],['Beyond it','Interstellar medium — other stars’ winds'],['View scale','Same one scene — the Solar System’s true proportional AU scale (1 AU = 20 units); the real planets orbit inside this shell, both Voyagers outside it']],src:'Source: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Voyager mission</a>.'});

 var N=2600,opos=new Float32Array(N*3);
 for(var i=0;i<N;i++){var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),rr=oortR(2000)+Math.random()*(oortR(100000)-oortR(2000));opos.set([rr*Math.sin(ph)*Math.cos(th),rr*Math.cos(ph)  ,rr*Math.sin(ph)*Math.sin(th)],i*3)}
 var og=new THREE.BufferGeometry(); og.setAttribute('position',new THREE.BufferAttribute(opos,3));
 oortPts=new THREE.Points(og,new THREE.PointsMaterial({size:1.6,map:dotTex,color:0xbae6fd,transparent:true,opacity:0.65,depthWrite:false})); solarGroup.add(oortPts);
 var omk=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:0xbae6fd,transparent:true,opacity:0.8,depthWrite:false})); omk.scale.setScalar(7); omk.position.set(oortR(10000),26,0); solarGroup.add(omk); oortMk=omk;
 register('Oort cloud',omk,{name:'Oort cloud',view:'interstellar',type:'Interstellar · comet reservoir',fact:'A vast spherical shell of perhaps trillions of icy bodies left over from the planets’ formation, stretching from ~2,000 AU to ~100,000 AU — nearly a third of the way to Proxima Centauri. Passing stars and the galactic tide occasionally knock one inward: that is where long-period comets come from. No Oort object has ever been seen directly; its existence is inferred from comet orbits (Oort, 1950). The marker sits at 10,000 AU on the shell’s log scale — and the whole shell wraps the real solar system in this same scene.',grid:[['Inner edge','~2,000 AU'],['Outer edge','~100,000 AU (~1.6 ly)'],['Bodies','Trillions (estimated)'],['Directly observed','None — inferred from comets'],['View scale','LOGARITHMIC shell beyond the heliopause — labelled; inside Proxima’s distance, as in reality']],src:'Source: <a href="https://science.nasa.gov/solar-system/comets/" target="_blank" rel="noopener">NASA — comets & the Oort cloud</a>.'});
 labelItems[labelItems.length-1].inter=true;

 ismBase=new Float32Array(ISM_N*3); ismPhase=new Float32Array(ISM_N);
 for(var j=0;j<ISM_N;j++){var bx=(Math.random()-0.5)*5600,by=(Math.random()-0.5)*2400,bz=(Math.random()-0.5)*5600;ismBase.set([bx,by,bz],j*3);ismPhase[j]=Math.random()*1400}
 var ig=new THREE.BufferGeometry(); ig.setAttribute('position',new THREE.BufferAttribute(ismBase.slice(),3));
 ismPts=new THREE.Points(ig,new THREE.PointsMaterial({size:5,map:dotTex,color:0x93c5fd,transparent:true,opacity:0.5,depthWrite:false})); solarGroup.add(ismPts);



 var pp=radecVec(14.495,-62.68,uniLy(4.2465));
 var pm=new THREE.Mesh(new THREE.SphereGeometry(2.2,16,16),new THREE.MeshBasicMaterial({color:0xf87171})); pm.position.copy(pp); solarGroup.add(pm); proximaMk=pm;
 var pgl=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xf87171,transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending})); pgl.scale.setScalar(13); pm.add(pgl);
 proximaLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),pp.clone()]),new THREE.LineBasicMaterial({color:0xf87171,transparent:true,opacity:0.22})); solarGroup.add(proximaLine);
 register('Proxima Centauri — 4.24 ly this way',pm,{name:'Proxima Centauri — 4.24 ly this way',view:'interstellar',type:'Interstellar · nearest star',fact:'The nearest star to the Sun: 4.2465 light-years — 268,000 AU — in this real direction (RA 14h 29m, Dec −62° 41′). On the unified log scale it sits just beyond the Oort cloud’s shell — exactly where the Nearby Stars view and the Proxima exoplanet system place it, because it is the same point in the same universe. At Voyager 1’s speed, the trip would take ~73,000 years.',grid:[['Distance','4.2465 ly · 268,000 AU'],['Direction','Real RA / Dec (J2000)'],['At Voyager 1 speed','~73,000 years'],['View scale','Unified LOGARITHMIC ly scale — the one scene scale beyond the planets']],src:'Sources: <a href="https://simbad.cds.unistra.fr/simbad/" target="_blank" rel="noopener">SIMBAD</a> parallax; <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'});
 labelItems[labelItems.length-1].inter=true;
})();
var _ismDrift=null;
function updateInterstellar(){


 if(ismPts&&ismPts.visible){var drift=(visT*38)%1400;


  if(drift===_ismDrift)return;_ismDrift=drift;
  var pa=ismPts.geometry.attributes.position;
  for(var i=0;i<ISM_N;i++){var off=((ismPhase[i]+drift)%1400)-700;pa.setXYZ(i,ismBase[i*3]+ISM_DIR.x*off,ismBase[i*3+1]+ISM_DIR.y*off,ismBase[i*3+2]+ISM_DIR.z*off)}
  pa.needsUpdate=true}
}


function showExoSystem(id,fly){


 Object.keys(exoSysPlanets).forEach(function(k){exoSysPlanets[k].visible=(k===id)});
 currentExoSys=id;
 if(S.view.mode!=='exo')setMode('exo');
 if(fly!==false){resetView();var h=exoSysHosts[id];if(h)showInfo(h)}
}
if(!isSimulationEntry())EXO_SYSTEMS.forEach(function(sys){




 var grp=new THREE.Group(); grp.position.copy(radecVec(sys.ra,sys.dec,uniLy(parseLy(sys.dist)))); exoGroup.add(grp); exoSysGroups[sys.id]=grp;
 var sysLight=new THREE.PointLight(sys.sp.includes('red dwarf')?0xffc7a3:sys.sp.includes('orange dwarf')?0xffe0bb:0xfff4e4,1200,0,1.55); grp.add(sysLight);
 var planetsG=new THREE.Group(); planetsG.visible=false; grp.add(planetsG); exoSysPlanets[sys.id]=planetsG;
 var scol=new THREE.Color(sys.col);
 var star=new THREE.Mesh(new THREE.SphereGeometry(sys.starR,28,28),new THREE.MeshBasicMaterial({color:scol})); grp.add(star);
 var sg=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:scol,transparent:true,opacity:0.7,depthWrite:false,blending:THREE.AdditiveBlending})); sg.scale.setScalar(sys.starR*5.5); grp.add(sg);
 var hud={name:sys.host,type:'Star · '+sys.sp,sysId:sys.id,fact:'Host star of the '+sys.host+' system, '+sys.dist+' from Earth. '+(sys.candidate?'Its planets are radial-velocity CANDIDATES — reported signals, not yet confirmed; they are labelled as candidates everywhere in this app.':'All planets here are confirmed entries in the NASA Exoplanet Archive.')+' In the one universe it sits at its real distance (log scale) and real RA/Dec direction from the Sun, among the nearby stars; planet spacing inside the system is illustrative (log-spaced) so the whole system fits on screen — periods, radii and masses are the real archive values.',grid:[['Distance from Earth',sys.dist],['Direction','RA/Dec (J2000) — placed at its real direction from the Sun'],['Spectral type',sys.sp],['Mass / luminosity',sys.hostMass+' M☉ · ≈'+sys.lum+' L☉'],['Planets shown',sys.planets.length+(sys.candidate?' (candidates)':' confirmed')],['Catalogue','NASA Exoplanet Archive'],['View scale','Illustrative spacing inside the system · real periods & sizes (relative)']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'};
 register(sys.host,star,hud); exoSysHosts[sys.id]=hud;
 sys.planets.forEach(function(pl,i){
  var d=7.5+i*5.4+Math.log10(pl.per+1)*2.2, rVis=0.45+Math.min(pl.radRe||2,4)*0.42;
  var m=new THREE.Mesh(new THREE.SphereGeometry(rVis,24,24),new THREE.MeshStandardMaterial({color:pl.hz.includes('giant')||pl.hz.includes('Jupiter')?0xb8aa98:0x88817a,roughness:0.85}));




  var _ecc=pl.ecc||0,pts=[];for(var k=0;k<=90;k++){var a=k/90*Math.PI*2;pts.push(new THREE.Vector3((Math.cos(a)-_ecc)*d,0,Math.sin(a)*Math.sqrt(1-_ecc*_ecc)*d))}
  planetsG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x475569,transparent:true,opacity:0.6})));
  planetsG.add(m);
  var perStr=pl.per<1000?pl.per+' days':(pl.per/365.25).toFixed(2)+' years ('+pl.per.toLocaleString('en-US')+' days)';
  var pud={name:pl.n,type:'Exoplanet · '+sys.host+' system',sysId:sys.id,fact:(pl.status?pl.status+'. ':'')+'A '+(pl.hz.indexOf('Yes')===0?'habitable-zone':'catalogued')+' world around '+sys.host+', '+sys.dist+' away. Values below are the NASA Exoplanet Archive figures'+(pl.mass.indexOf('minimum')>=0?' — “minimum” masses come from radial velocity, which measures mass × sin(inclination)':'')+'.',grid:[['Host star',sys.host],['Distance from Earth',sys.dist],['Orbital period',perStr],['Semi-major axis','≈'+Math.pow(sys.hostMass*Math.pow(pl.per/365.25,2),1/3).toFixed(3)+' AU (Kepler III from period + host mass)'],['Starlight','≈'+(sys.lum/Math.pow(Math.pow(sys.hostMass*Math.pow(pl.per/365.25,2),1/3),2)).toFixed(2)+'× Earth'],['Eccentricity',pl.ecc!=null?('≈'+pl.ecc+' — drawn as a Kepler ellipse'):'not well constrained — drawn circular'],['Orbit plane','Illustrative (true inclination mostly unknown; transiting systems are edge-on to us)'],['Radius',pl.rad],['Mass',pl.mass],['Discovery',pl.yr+' · '+pl.method],['Habitable zone',pl.hz]].concat(pl.status?[['Status',pl.status]]:[]),src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>. Position in this system view is illustrative; orbital period is real and drives its motion here.'};
  var giant=pl.hz.includes('giant')||pl.hz.includes('Jupiter'); pud.grid.push(['Atmospheric evidence',pl.n==='HD 209458 b'?'Atmosphere detected; optical appearance not resolved':giant?'Gas giant atmosphere inferred; optical appearance not resolved':'Unconstrained; no atmosphere assumed in rendering']);pud.grid.push(['Rendering','Illustrative neutral albedo and host-star illumination; not measured surface imagery']);register(pl.n,m,pud); exoRecs.push({mesh:m,d:d,per:pl.per,phase:i*1.9+sys.id.length,ecc:pl.ecc||0});
 });
});
exoSysHosts.trappist=REG['trappist-1']?.ud;




var tmpV=new THREE.Vector3(), tmpV2=new THREE.Vector3();







function escapePosAU(cr,ms){var yrs=(ms-(cr._refMs??(cr._refMs=Date.parse(cr.refDate))))/(365.25*86400000);
 var lo=cr.lon*D2R,la=cr.lat*D2R,v=cr.velAUyr||[0,0,0];
 var x=cr.refAU*Math.cos(la)*Math.cos(lo)+v[0]*yrs,
     y=cr.refAU*Math.cos(la)*Math.sin(lo)+v[1]*yrs,
     z=cr.refAU*Math.sin(la)+v[2]*yrs;
 return new THREE.Vector3(x,z,-y)}
function craftAU(cr,d){var ms=d==null?S.clock.simMs:J2000+d*86400000;var measured=voyagerVector(cr.id,ms);if(measured)return Math.hypot(...measured)/AU_KM;return escapePosAU(cr,ms).length()}


function simTrueScaleActive(){return S.view.mode==='flight'||S.view.mode==='surface'||!!S.flight.simOrbit||!!S.flight.travelAnim||S.view.surfaceActive;}

function simPixelAngle(){return (camera.fov*Math.PI/180)/Math.max(1,innerHeight);}
function simCraftTheta(cr){



 return null;
}

var _atmoShellKey=null;

function applyTrueScaleSim(){
 var sim=simTrueScaleActive();
 if(exoGroup)exoGroup.visible=!sim;
 if(simulationSky){orientAppSky(simulationSky,camera.position);setSkyOpacity(simulationSky,SETTINGS.stars&&SETTINGS.quality!=='performance'?1:0);}
 for(var bi=0;bi<beltPts.length;bi++)beltPts[bi].visible=!sim;
 if(ismPts)ismPts.visible=!sim;
 if(oortPts)oortPts.visible=!sim;
 if(oortMk)oortMk.visible=!sim;
 if(proximaMk)proximaMk.visible=!sim;
 if(proximaLine)proximaLine.visible=!sim;
 for(var oi=0;oi<orbitLines.length;oi++)orbitLines[oi].visible=SETTINGS.orbits&&!sim;
 if(halleyMesh)halleyMesh.visible=!sim||halleyMesh.position.length()<60;






 var planetIds=Object.keys(planetRecs),childCount=0;
 for(var pi=0;pi<planetIds.length;pi++){var pm=planetRecs[planetIds[pi]].mesh;if(pm)childCount+=pm.children.length;}
 for(var mi=0;mi<moonRecs.length;mi++)if(moonRecs[mi].mesh)childCount+=moonRecs[mi].mesh.children.length;
 var shellKey=(sim?1:0)+'|'+planetIds.length+'|'+moonRecs.length+'|'+childCount;
 if(shellKey===_atmoShellKey)return;
 _atmoShellKey=shellKey;
 for(var pj=0;pj<planetIds.length;pj++){var m=planetRecs[planetIds[pj]].mesh; if(!m)continue;
  for(var ci=0;ci<m.children.length;ci++){var ch=m.children[ci];if(!ch.userData.atmoShell)continue;



   ch.visible=sim;
   if(sim){ch.scale.setScalar(1.04/1.28); ch.material.uniforms.a.value=(ch.userData.baseA||0.8)*0.4;}
   else{ch.scale.setScalar(1); ch.material.uniforms.a.value=ch.userData.baseA||0.8;}
  }}
 for(var mj=0;mj<moonRecs.length;mj++){var mm=moonRecs[mj].mesh; if(!mm)continue;
  for(var cj=0;cj<mm.children.length;cj++){var ch2=mm.children[cj];if(!ch2.userData.atmoShell)continue;
   ch2.visible=sim;
   if(sim){ch2.scale.setScalar(1.04/1.28); ch2.material.uniforms.a.value=(ch2.userData.baseA||0.8)*0.4;}
   else{ch2.scale.setScalar(1); ch2.material.uniforms.a.value=ch2.userData.baseA||0.8;}
  }}
}




window.UniverseTrueScaleDiag=function(){
 var out={sim:simTrueScaleActive(),mode:S.view.mode,sunScale:+sun.scale.x.toFixed(5),sunGlowVisible:sunGlow.visible,
  layerCur:layerCur,exoVisible:exoGroup?exoGroup.visible:null,milkyBandVisible:null,
  ismVisible:ismPts?ismPts.visible:null,oortVisible:oortPts?oortPts.visible:null,oortMkVisible:oortMk?oortMk.visible:null,
  proximaVisible:proximaMk?proximaMk.visible:null,beltVisible:beltPts.map(function(p){return p.visible;}),
  orbitLinesVisible:orbitLines.filter(function(l){return l.visible;}).length,
  nebulaVisible:[],  halleyVisible:!!halleyMesh&&halleyMesh.visible,
  labelsVisible:0,infoPanelShown:false,craft:{}};
 try{out.labelsVisible=[...document.querySelectorAll('#labels .label')].filter(function(e){return e.style.display!=='none';}).length;
 out.infoPanelShown=!!(document.getElementById('infoPanel')&&document.getElementById('infoPanel').classList.contains('show'));}catch(e){}
 Object.keys(craftRecs).forEach(function(id){var g=craftRecs[id].grp;
  var v=new THREE.Vector3(); getWorldPosition98(g,v);
  var cd=camera.position.distanceTo(v); v.project(camera);
  out.craft[id]={visible:g.visible,scale:+g.scale.x.toFixed(3),ringVisible:g.userData.ring?g.userData.ring.visible:null,
   camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};});


 out.bodies={};
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id];var v=new THREE.Vector3();getWorldPosition98(rec.mesh,v);var cd=camera.position.distanceTo(v);v.project(camera);out.bodies[id]={vr:rec.el.vr,localR:+((numDiamKm(rec.el)/2)*LOCAL_K).toFixed(4),scale:+rec.mesh.scale.x.toFixed(4),camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};});
 moonRecs.forEach(function(mr){var v=new THREE.Vector3();getWorldPosition98(mr.mesh,v);var cd=camera.position.distanceTo(v);v.project(camera);out.bodies[mr.mn.n.toLowerCase()]={vr:+mr.r.toFixed(4),trueR:+mr.trueR.toFixed(4),localR:+((mr.mn.d/2)*LOCAL_K).toFixed(4),scale:+mr.mesh.scale.x.toFixed(4),camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};});
 return out;
};


var _identityQ=new THREE.Quaternion();

var _YAXIS=new THREE.Vector3(0,1,0),_spinX=new THREE.Vector3(),_spinY=new THREE.Vector3(),_spinZ=new THREE.Vector3(),_spinV=new THREE.Vector3(),_spinM=new THREE.Matrix4(),_spinQ=new THREE.Quaternion(),_spinQ2=new THREE.Quaternion();








var shadowEntries=null,shadowEntryById=null;

var _shQ=new THREE.Quaternion(),_shM4=new THREE.Matrix4(),_shRx=new THREE.Matrix4().makeRotationX(Math.PI/2);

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

function shadowPlanetFrameM4(rec){
 _shQ.copy(rec.spinG.quaternion).multiply(_spinQ2.setFromAxisAngle(_YAXIS,(rec._shadowW||0)*D2R));
 return _shM4.makeRotationFromQuaternion(_shQ);
}


function updateShadowUniforms(){
 if(!window.UniverseEnv)return;
 if(!shadowEntries)buildShadowEntries();
 var kmPerUnit=AU_KM/20,i,e,u;
 for(i=0;i<shadowEntries.length;i++){e=shadowEntries[i];
  if(e.kind==='planet'){var pos=e.rec.tiltG.position;e.centreKm[0]=pos.x*kmPerUnit;e.centreKm[1]=pos.y*kmPerUnit;e.centreKm[2]=pos.z*kmPerUnit;}}
 for(i=0;i<shadowEntries.length;i++){e=shadowEntries[i];
  if(e.kind==='moon'){var pc=shadowEntryById[e.parentId].centreKm;
   e.centreKm[0]=pc[0]+(e.mr._ox||0);e.centreKm[1]=pc[1]+(e.mr._oy||0);e.centreKm[2]=pc[2]+(e.mr._oz||0);}}
 for(i=0;i<shadowEntries.length;i++){e=shadowEntries[i];u=e.uniforms;if(!u)continue;
  var cx=e.centreKm[0],cy=e.centreKm[1],cz=e.centreKm[2];
  var dist=Math.hypot(cx,cy,cz)||1;
  u.uBodyCentreKm.value.set(cx,cy,cz);
  u.uSunDirWorld.value.set(-cx/dist,-cy/dist,-cz/dist);
  u.uSunDiscSin.value=695700/dist;
  var active=e.candidates.length?UniverseEnv.shadowOccludersFor(e,e.candidates,UniverseEnv.SHADOW_MAX_OCCLUDERS):[];
  var vecs=u.uOccluders.value;
  for(var j=0;j<vecs.length;j++){
   if(j<active.length)vecs[j].set(active[j].centreKm[0],active[j].centreKm[1],active[j].centreKm[2],active[j].radiusKm);
   else vecs[j].set(0,0,0,0);}
  var ringOn=u.uRingOuterKm.value>0;
  u.uShadowActive.value=(active.length||ringOn)?1:0;
  if(active.length||ringOn||(u.uNightEmissive&&u.uNightEmissive.value>0)){
   if(e.kind==='moon'){_shQ.copy(e.mr.spinQuat).multiply(_spinQ2.setFromAxisAngle(_YAXIS,(e.mr._shadowW||0)*D2R));
    _shM4.makeRotationFromQuaternion(_shQ);u.uBodyFrame.value.setFromMatrix4(_shM4);}
   else{var m4=shadowPlanetFrameM4(e.rec);
    if(ringOn)u.uRingNormal.value.set(m4.elements[4],m4.elements[5],m4.elements[6]);
    if(e.kind==='ring')m4.multiply(_shRx);
    u.uBodyFrame.value.setFromMatrix4(m4);}}}
}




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

function updatePositions(){
 const surfaceOnly=!qaMode&&S.view.surfaceActive&&S.flight.launchActive;
 applyTrueScaleSim();
 var d=simDays();



 var sim=simTrueScaleActive(),ttSec=ttMinusClockSec(d);
 for(const a of measuredAsteroidRecs){a.mesh.visible=!sim;if(!surfaceOnly)a.mesh.position.copy(keplerPos(a.el,d));}
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id];var p=keplerPos(rec.el,d);rec.tiltG.position.copy(p);var borrowed=skyBorrowedHas(rec.mesh)||!!rec.mesh.userData.adoptedBody;

  var _dk=numDiamKm(rec.el);



  if(!borrowed)rec.mesh.scale.setScalar(sim?((UniverseRealism.BODIES[id]?.radiusKm||_dk/2)*LOCAL_K)/rec.el.vr:1);



















  spinBasisQuat(poleAtDeg(id,d,null,ttSec),rec.spinG.quaternion);
  if(!(id==='earth'&&S.flight.launchActive)&&!borrowed){rec.mesh.rotation.y=primeMeridianDeg(id,d,ttSec)*D2R;rec._shadowW=rec.mesh.rotation.y/D2R; if(rec.clouds)rec.clouds.rotation.y=id==='earth'?(window.__UniverseCloudAng||0):0;  }
  else rec._shadowW=primeMeridianDeg(id,d,ttSec);  });
 if(!skyBorrowedHas(sun))sun.rotation.y=primeMeridianDeg('sun',d,ttSec)*D2R;




 if(sim){
  getWorldPosition98(sun,tmpV);
  var dSun=camera.position.distanceTo(tmpV);
  var sunDistKm=Math.max(695701,dSun*(AU_KM/20));
  var sunTrueR=dSun*Math.tan(Math.asin(695700/sunDistKm));
  var sunMinR=0;

  if(!skyBorrowedHas(sun))sun.scale.setScalar(Math.max(sunTrueR,sunMinR)/6);
  sunGlow.visible=false;
 } else { if(!skyBorrowedHas(sun))sun.scale.setScalar(1); sunGlow.visible=!(S.view.mode==='deep'||S.view.mode==='milkyway'||S.view.mode==='cosmic'); }
 moonRecs.forEach(function(mr){



  var offset=moonOffsetKm(mr,S.clock.simMs),km=Math.hypot(offset[0],offset[1],offset[2]),borrowedM=skyBorrowedHas(mr.mesh)||!!mr.mesh.userData.adoptedBody;
  mr._ox=offset[0];mr._oy=offset[1];mr._oz=offset[2];
  if(!borrowedM){
   if(sim){

    mr.mesh.scale.setScalar(((UniverseRealism.BODIES[mr.id]?.radiusKm||mr.mn.d/2)*LOCAL_K)/mr.r);
    mr.mesh.position.set(offset[0],offset[1],offset[2]).multiplyScalar(LOCAL_K);
   }else{

    mr.mesh.scale.setScalar(1);
    var radius=Math.max(mr.minD,UScale.overviewRadius(km,mr.minD)+(mr.dVis-mr.nominalRadius));
    mr.mesh.position.set(offset[0],offset[1],offset[2]).normalize().multiplyScalar(radius);
   }
  }
  {


   var _mid2=mr.id;




















   spinBasisQuat(poleAtDeg(_mid2,d,null,ttSec),mr.spinQuat);
   if(!borrowedM){mr.mesh.quaternion.copy(mr.spinQuat).multiply(_spinQ2.setFromAxisAngle(_YAXIS,primeMeridianDeg(_mid2,d,ttSec)*D2R));mr._shadowW=2*Math.atan2(_spinQ2.y,_spinQ2.w)/D2R;}
   else mr._shadowW=primeMeridianDeg(_mid2,d,ttSec);
  }});
 updateShadowUniforms();
 if(halleyMesh){var hp=keplerPos(HALLEY,d); halleyMesh.position.copy(hp); if(halleyMesh.position.length()<8.2)halleyMesh.position.setLength(8.2);}

 var earthP=planetRecs.earth.tiltG.position, jupP=planetRecs.jupiter.tiltG.position, marsP=planetRecs.mars.tiltG.position;
 Object.keys(craftRecs).forEach(function(id){var R=craftRecs[id],cr=R.cr;
  if(cr.kind==='earth'){var sgp=sgpOffset(cr.id);
   if(sgp){R.grp.position.copy(earthP).add(sgp)}
   else{var per=cr.perMin/1440;var ang=(d/per)*Math.PI*2+(cr.id==='hubble'?2.1:0);var rr=cr._orbR;
   R.grp.position.copy(earthP).add(orbitOffset(rr,ang,Math.asin(.42)));}}
  else if(cr.kind==='l2'){var dirv=earthP.clone().normalize();R.grp.position.copy(earthP).add(dirv.multiplyScalar(localOrbitR(planetRecs.earth.el.vr,1500000)));}
  else if(cr.kind==='sunorbit'){var el2={a:cr.a,e:cr.e,I:8,L:40,lp:280,om:100,period:cr.period};R.grp.position.copy(keplerPos(el2,d));


   if(R.grp.position.length()<7.0)R.grp.position.setLength(7.0);}
  else if(cr.kind==='jupiter'){var ang2=(d/cr.per)*Math.PI*2;var jr=localOrbitR(planetRecs.jupiter.el.vr,75692);R.grp.position.copy(jupP).add(orbitOffset(jr,ang2,Math.asin(.33)));}
  else if(cr.kind==='mars'){
   var _la=cr.lat*D2R,_lo=cr.lon*D2R;
   _spinV.set(Math.cos(_lo)*Math.cos(_la),Math.sin(_la),-Math.sin(_lo)*Math.cos(_la));
   _spinQ.copy(planetRecs.mars.spinG.quaternion).multiply(_spinQ2.setFromAxisAngle(_YAXIS,primeMeridianDeg('mars',d,ttSec)*D2R));
   _spinV.applyQuaternion(_spinQ);
   R.grp.position.copy(marsP).addScaledVector(_spinV,planetRecs.mars.el.vr+0.02);
   R.grp.quaternion.setFromUnitVectors(YAXIS,_spinV);}
  else if(cr.kind==='marsorbit'){var perD=cr.perH/24;var ph=(cr.id==='maven'?1.9:cr.id==='odyssey'?4.0:0);var ang3=ph+(d/perD)*Math.PI*2;var rr3=cr._orbR;
   R.grp.position.copy(marsP).add(orbitOffset(rr3,ang3,Math.asin(.85)));}
  else if(cr.kind==='cruise'){var _lMs=cr._launchMs??(cr._launchMs=Date.parse(cr.launchDate)),_aMs=cr._arrivalMs??(cr._arrivalMs=Date.parse(cr.arrivalDate));var f=(S.clock.simMs-_lMs)/(_aMs-_lMs);f=Math.max(0,Math.min(1,f));
   R.grp.position.copy(cr._p0).lerp(cr._p1,f);R.grp.position.y+=Math.sin(f*Math.PI)*cr._p0.distanceTo(cr._p1)*0.14;}
  else if(cr.kind==='escape'){var au=craftAU(cr,d);var dirv=dirvOf(cr,S.clock.simMs);R.grp.position.copy(dirv.multiplyScalar(dispDist(Math.max(au,1))));}
  if(isDataOnlyCraft(id)){R.grp.visible=false;return;}




  if(sim){
   if(R.grp.userData.ring)R.grp.userData.ring.visible=false;
   var th=simCraftTheta(cr);
   if(th==null||th<simPixelAngle()){R.grp.visible=false; if(R.grp.userData.hit)R.grp.userData.hit.visible=false;}
   else{
    R.grp.visible=true; if(R.grp.userData.hit)R.grp.userData.hit.visible=true;
    var cd=camera.position.distanceTo(R.grp.position);
    var needW=2*cd*Math.tan(Math.min(th,2.0)/2);
    var sc=needW/(R.grp.userData.baseWidth||4);
    R.grp.scale.setScalar(sc);
    var hs=R.grp.userData.hit; if(hs)hs.scale.setScalar((R.grp.userData.baseScale||0.42)/sc);
   }
  } else {
   R.grp.visible=true; if(R.grp.userData.hit)R.grp.userData.hit.visible=true;
   R.grp.scale.setScalar(R.grp.userData.baseScale||0.42);
   var hs2=R.grp.userData.hit; if(hs2)hs2.scale.setScalar(1);
   if(R.grp.userData.ring){R.grp.userData.ring.visible=true;R.grp.userData.ring.material.opacity=camera.position.distanceTo(R.grp.position)<17?0:0.55;}

   if(cr.kind!=='mars')R.grp.rotation.y=(cr.id.length*1.37)+(d*0.3)%(Math.PI*2);
  }
 });
 if(!surfaceOnly)exoRecs.forEach(function(x){var M=x.phase+(d/x.per)*Math.PI*2,e=x.ecc||0,E=M;



  for(var _i=0;_i<4;_i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  x.mesh.position.set((Math.cos(E)-e)*x.d,0,Math.sin(E)*Math.sqrt(1-e*e)*x.d)});


 if(!surfaceOnly){updateEclipseGeometry();updateInterstellar();}
}






var telElCache={};
function setTel(id,v){var e=telElCache[id];if(!e||!e.isConnected){e=document.getElementById(id);if(e)telElCache[id]=e;}if(e&&e.textContent!==v)e.textContent=v}

function voyagerVector(id,ms){return /^voyager[12]$/.test(id)?window.UniverseEphemeris?.get(id,ms)||null:null;}
function dirvOf(cr,ms=S.clock.simMs){var v=voyagerVector(cr.id,ms);if(v)return new THREE.Vector3(...v).normalize();return escapePosAU(cr,ms).normalize()}


function moonDistKm(){


 var mr=moonRecById('moon');
 return mr?Math.hypot(...moonOffsetKm(mr,S.clock.simMs)):384400;
}


function updateTelemetry(){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;
 var d=simDays();
 var eAU=keplerAU(planetRecs.earth.el,d), mAU=keplerAU(planetRecs.mars.el,d);
 var esAU=eAU.length(), emAU=eAU.distanceTo(mAU), mdKm=moonDistKm();
 setTel('telES',esAU.toFixed(3)+' AU · '+fmtLight(esAU*AU_KM));
 setTel('telEM',emAU.toFixed(2)+' AU · '+fmtLight(emAU*AU_KM));
 setTel('telMoon','≈'+fmtKm(mdKm)+' · '+fmtLight(mdKm));
 setTel('telISS',SGP.issAlt!=null?(SGP.issAlt.toFixed(0)+' km · '+SGP.issVel.toFixed(2)+' km/s'):'≈408 km · ≈7.66 km/s (nominal — no TLE loaded)');
 var v1=craftData('voyager1'), v2=craftData('voyager2'), a1=craftAU(v1), a2=craftAU(v2);
 var v1e=dirvOf(v1).multiplyScalar(a1).distanceTo(eAU);
 setTel('telV1',fmtAU(a1)+' AU · '+fmtLight(a1*AU_KM));
 setTel('telV1E',fmtKm(v1e*AU_KM)+' · '+fmtLight(v1e*AU_KM)+' one-way');
 setTel('telV2',fmtAU(a2)+' AU · '+fmtLight(a2*AU_KM));
 var selTxt='tap a body', selK='Selected object → Earth';
 if(selected&&selected.name){selK=selected.name+' → Earth';
  if(selected.craft){var cr=selected.craft;
   if(cr.kind==='escape'){var au=craftAU(cr);var dd2=dirvOf(cr).multiplyScalar(au).distanceTo(eAU);selTxt=fmtKm(dd2*AU_KM)+' · '+fmtLight(dd2*AU_KM)}
   else if(cr.kind==='earth')selTxt=(cr.id==='iss'&&SGP.issAlt!=null)?('SGP4 · '+SGP.issAlt.toFixed(0)+' km altitude · CelesTrak TLE'):(cr.id==='hubble'?'≈535 km altitude (model orbit, not live)':'≈408 km altitude (nominal — no TLE loaded)');
   else if(cr.kind==='l2')selTxt='≈1.5M km (Sun–Earth L2)';
   else if(cr.kind==='mars'||cr.kind==='marsorbit')selTxt=fmtKm(emAU*AU_KM)+' (at Mars)';
   else if(cr.kind==='jupiter')selTxt=fmtKm(eAU.distanceTo(keplerAU(planetRecs.jupiter.el,d))*AU_KM)+' (at Jupiter)';
   else selTxt='at the Sun — see panel'}
  else{var found=false;
   Object.keys(planetRecs).forEach(function(pid){if(planetRecs[pid].el.name===selected.name){var pd=keplerAU(planetRecs[pid].el,d).distanceTo(eAU);selTxt=pid==='earth'?'you are here':fmtKm(pd*AU_KM)+' · '+pd.toFixed(2)+' AU';found=true}});
   if(!found){for(var mi=0;mi<MOONS.length;mi++){if(MOONS[mi].n===selected.name){var par=planetRecs[MOONS[mi].p];var pd2=keplerAU(par.el,d).distanceTo(eAU)*AU_KM;selTxt='≈'+fmtKm(pd2)+' via '+par.el.name;found=true;break}}}
   if(!found&&selected.name.indexOf('Sun')===0){selTxt=fmtKm(esAU*AU_KM)+' · '+esAU.toFixed(3)+' AU';found=true}
   if(!found){var _dr=(selected.grid||[]).find(function(r){return /^Distance/.test(r[0])});
     selTxt=_dr?(_dr[1]+' (catalogue) · light-travel time equals the distance in years'):'catalogue object — distance in its panel'}
  }}
 setTel('telSel',selTxt);
 setTel('telSelK',selK);
 var tp=telElCache.telemetry;if(!tp||!tp.isConnected){tp=document.getElementById('telemetry');if(tp)telElCache.telemetry=tp;}if(tp&&tp.classList.contains('frozen')!==S.clock.paused)tp.classList.toggle('frozen',S.clock.paused);
}



function moonPhaseName(age){return age<1.85?'New Moon':age<5.54?'Waxing Crescent':age<9.23?'First Quarter':age<12.92?'Waxing Gibbous':age<16.61?'Full Moon':age<20.30?'Waning Gibbous':age<23.99?'Last Quarter':'Waning Crescent'}
function moonPhase(){
 if(typeof Astronomy!=='undefined'){try{var ph=Astronomy.MoonPhase(new Date(S.clock.simMs));var ageA=ph/360*29.530588853;return {age:ageA,illum:skyIlluminatedFraction('earth','moon',S.clock.simMs)??(1-Math.cos(ph*D2R))/2,name:moonPhaseName(ageA)}}catch(e){}}
 var syn=29.530588853;var age=((S.clock.simMs-Date.UTC(2000,0,6,18,14))/86400000)%syn;if(age<0)age+=syn;var illum=(1-Math.cos(2*Math.PI*age/syn))/2;
 return {age:age,illum:illum,name:moonPhaseName(age)}}


function sunGeometry(){
 var ep=planetRecs.earth.tiltG.position;
 var lam=((Math.atan2(-ep.z,ep.x)+Math.PI)/D2R)%360; if(lam<0)lam+=360;
 var dec=Math.asin(Math.sin(23.44*D2R)*Math.sin(lam*D2R))/D2R;
 var season=lam<90?'Northern spring · Southern autumn':lam<180?'Northern summer · Southern winter':lam<270?'Northern autumn · Southern spring':'Northern winter · Southern summer';
 return {lam:lam,dec:dec,season:season,nextEv:nextSeasonEvent()};
}



var seasonCache={};
function nextSeasonEvent(){
 if(typeof Astronomy==='undefined')return null;
 try{var y=new Date(S.clock.simMs).getUTCFullYear(), evs=[];
  [y,y+1].forEach(function(yy){if(!seasonCache[yy]){var s=Astronomy.Seasons(yy);seasonCache[yy]=[['March equinox',s.mar_equinox.date.getTime()],['June solstice',s.jun_solstice.date.getTime()],['September equinox',s.sep_equinox.date.getTime()],['December solstice',s.dec_solstice.date.getTime()]]}
   seasonCache[yy].forEach(function(e){evs.push(e)})});
  evs.sort(function(a,b){return a[1]-b[1]});
  for(var i=0;i<evs.length;i++){if(evs[i][1]>=S.clock.simMs)return {name:evs[i][0],ms:evs[i][1]}}
 }catch(e){}
 return null;
}
var conjCache={day:-1e9,res:null};
function closestPairing(){
 var day0=Math.floor(simDays()); if(conjCache.day===day0)return conjCache.res;
 var ids=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'], best=null;
 for(var step=0;step<=73;step++){var d=day0+step*5;
  var ep=keplerPos(planetRecs.earth.el,d), vecs={};
  ids.forEach(function(id){vecs[id]=keplerPos(planetRecs[id].el,d).sub(ep)});
  for(var i=0;i<ids.length;i++)for(var j=i+1;j<ids.length;j++){
   if(ids[i]==='earth'||ids[j]==='earth')continue;
   var ang=vecs[ids[i]].angleTo(vecs[ids[j]])/D2R;
   if(!best||ang<best.ang)best={a:planetRecs[ids[i]].el.name,b:planetRecs[ids[j]].el.name,ang:ang,when:new Date(J2000+d*86400000)};}}
 conjCache={day:day0,res:best}; return best;
}



var following=null, selected=null;

var infoPanel=document.getElementById('infoPanel'), sidePanel=document.getElementById('sidePanel');
var sheetMinState={};


var hintEl=document.getElementById('hint'), legendEl=document.getElementById('legend');


function showInfo(ud){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;  selected=ud;document.getElementById('infoType').textContent=ud.type;document.getElementById('infoName').textContent=ud.name;document.getElementById('infoFact').textContent=ud.fact;
 var fig=document.getElementById('infoFig'), fim=document.getElementById('infoImg');
 if(ud.img){fig.style.display='';fim.style.display='';fim.src=ud.img;fim.alt='Telescope image of '+ud.name;document.getElementById('infoCap').innerHTML=ud.imgCap||''}
 else if(ud.imgCap){fig.style.display='';fim.style.display='none';fim.removeAttribute('src');document.getElementById('infoCap').innerHTML=ud.imgCap}
 else fig.style.display='none';
 var g=document.getElementById('infoGrid');g.innerHTML='';
 (ud.grid||[]).forEach(function(pair){var dv=document.createElement('div');var dt=document.createElement('dt');dt.textContent=pair[0];var dd=document.createElement('dd');dd.textContent=pair[1];dv.appendChild(dt);dv.appendChild(dd);g.appendChild(dv)});
 if(ud.craft&&ud.craft.kind==='escape'){var au=craftAU(ud.craft);var dd2=g.querySelectorAll('dd');for(var i=0;i<ud.grid.length;i++){if(ud.grid[i][0]==='Distance from Sun'&&dd2[i])dd2[i].textContent=fmtAU(au)+' AU ('+(au*149.6).toFixed(0)+'M km) — calculated'}}
 document.getElementById('infoSrc').innerHTML=ud.src||'';





 if(!simViewActive()){infoPanel?.classList.add('show');armSheet(infoPanel);if(window.innerWidth<=700)sidePanel?.classList.remove('show')}
 var flyB=document.getElementById('flyBtn'), folB=document.getElementById('followBtn'), hasObj=!!ud.obj;
 flyB.disabled=!hasObj; folB.disabled=!hasObj;
 flyB.textContent=hasObj?'🎬 Fly to':'Fly to — catalogue only';flyB.setAttribute('aria-label',hasObj?'Fly to '+ud.name:'Fly to — catalogue only');folB.setAttribute('aria-pressed',following===ud.obj?'true':'false');
 folB.textContent=hasObj?((following===ud.obj)?'● Following — stop':'Follow'):'Follow — catalogue only';
 flyB.title=hasObj?'':'Catalogue entry — there is no 3D object in the scene to fly to';
 folB.title=hasObj?'':'Catalogue entry — there is no 3D object in the scene to follow';
 var lb=document.getElementById('landBtn'); if(lb){var _lid=ud.name.toLowerCase(); lb.style.display=canLandOn(_lid)?'':'none'; if(canLandOn(_lid))lb.textContent='🌍 Land';}
 syncFollowHud();}






var camAnim=null;


var veilEl=document.getElementById('cinemaVeil');
function easeInOut(t){return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}







function dampK(rate,dt){return dt>0?1-Math.exp(-rate*dt):0}

function startCamFlight(toTarget,toPos,durMs,forceAnim){




 if(reducedMotion||(SETTINGS.flight===0&&!forceAnim))durMs=Math.min(durMs||0,120);
 controls.enabled=false;
 camAnim={t:0,dur:Math.max(60,durMs||900),fromT:controls.target.clone(),fromP:camera.position.clone(),toT:toTarget.clone(),toP:toPos.clone()};
 if(durMs>1400&&!reducedMotion){veilEl.classList.add('on');setTimeout(function(){veilEl.classList.remove('on')},Math.min(420,durMs*0.3))}
}
function flyToObject(obj,dist,lockFollow,durMul,forceAnim){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;
 if(!obj)return;
 getWorldPosition98(obj,tmpV); var target=tmpV.clone();
 var dir=camera.position.clone().sub(controls.target); if(dir.lengthSq()<0.01)dir.set(0.4,0.35,1); dir.normalize();
 var dest=target.clone().add(dir.multiplyScalar(dist||12));
 var distTravel=camera.position.distanceTo(dest);
 var dur=Math.min(2600,Math.max(650,distTravel*9))*(durMul!=null?durMul:SETTINGS.flight);
 startCamFlight(target,dest,dur,forceAnim);
 if(lockFollow)following=obj;
}
function focusObject(obj,dist,durMul,forceAnim){flyToObject(obj,dist,true,durMul,forceAnim)}


function inspectObject(ud,dist){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;   if(!ud||!ud.obj)return;if(following&&following!==ud.obj)following=null;showInfo(ud);flyToObject(ud.obj,dist||focusDist(ud),false);syncFollowHud()}


var followHud=document.getElementById('followHud'), followHudTxt=document.getElementById('followHudTxt'), followDist=12, lastFollowPos=null;


function syncFollowHud(){
 var on=!!following;
 followHud?.classList.toggle('show',on);
 if(on&&selected&&selected.obj===following)followHudTxt.textContent='● '+selected.name;
 else if(on)followHudTxt.textContent='● Following';
 if(!on)lastFollowPos=null;
 var fb=document.getElementById('followBtn'); if(fb&&selected&&selected.obj)fb.textContent=(following===selected.obj)?'● Following — stop':'Follow';
}
(document.getElementById('followStop')||{}).onclick=function(){following=null;syncFollowHud();if(selected)showInfo(selected)};
(document.getElementById('followCloser')||{}).onclick=function(){if(!following)return;followDist=Math.max(3.5,followDist*0.65);flyToObject(following,followDist,true)};
(document.getElementById('followWider')||{}).onclick=function(){if(!following)return;followDist=Math.min(60,followDist*1.5);flyToObject(following,followDist,true)};
(document.getElementById('followBtn')||{}).onclick=function(){if(!selected||!selected.obj)return;if(following===selected.obj){following=null}else{followDist=selected.type==='Spacecraft'?7:selected.type.indexOf('Moon')===0?5:14;flyToObject(selected.obj,followDist,true)}syncFollowHud();showInfo(selected)};
(document.getElementById('flyBtn')||{}).onclick=function(){if(!selected||!selected.obj)return;var d=selected.type==='Spacecraft'?7:selected.type.indexOf('Moon')===0?5:14;following=null;syncFollowHud();flyToObject(selected.obj,d,false);showInfo(selected)};


(document.getElementById('closeInfo')||{}).onclick=function(){infoPanel?.classList.remove('show')};
(document.getElementById('infoTgl')||{}).onclick=function(){var mn=infoPanel?.classList.toggle('min');sheetMinState[infoPanel.id]=mn;this.textContent=mn?'Show ▾':'Hide ▴';this.setAttribute('aria-expanded',mn?'false':'true')};


var CATALOG={};if(!isSimulationEntry())EXO.forEach  (function(x){if(!REG[x.n.toLowerCase()])CATALOG[x.n.toLowerCase()]={name:x.n,type:'Exoplanet · catalogue entry',fact:x.f+' (Catalogue entry — this system is not modelled in 3D in this view.)',grid:[['Host star',x.host],['Distance from Earth',x.dist],['Orbital period',x.per],['Radius',x.rad],['Mass',x.mass],['Discovered',x.yr+' · '+x.method],['Habitable zone',x.hz]],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'}});

if(!isSimulationEntry())CRAFT_CATALOG.forEach(function(x){CATALOG[x.name.toLowerCase()]={name:x.name,type:'Spacecraft · catalogue entry',fact:x.f,grid:[['Launched',x.launch],['Status',x.status],['Position status','Catalogue entry — no position invented']],src:'Source: '+x.src+' (NASA mission pages).'}});



 if(!isSimulationEntry())CRAFT.forEach(function(cr){if(REG[cr.name.toLowerCase()])return;CATALOG[cr.name.toLowerCase()]=craftDataUd(cr);});
if(!isSimulationEntry())CATALOG['local group — you are here']={name:'Local Group — you are here',type:'Large-scale structure · galaxy group',fact:'Our galactic neighbourhood: the Milky Way, Andromeda, Triangulum and ~80 known dwarf galaxies across ~10 million light-years. There is no marker ball for it in the scene, because the scene is INSIDE it — the Sun at the centre of everything here is a Local Group member, and Andromeda and Triangulum float in this same universe at their real log distances (see Deep Space).',grid:[['Members','Milky Way · Andromeda · Triangulum · ~80 dwarfs'],['Span','~10 million ly'],['Parent structure','Virgo Supercluster → Laniakea'],['Position','You are inside it — no outside view exists']],src:'Source: <a href="https://science.nasa.gov/galaxy/" target="_blank" rel="noopener">NASA — galaxies & large-scale structure</a>.'};
function focusByName(name){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return false;  var r=REG[name.toLowerCase()];if(r){if(r.ud.view&&S.view.mode!==r.ud.view)setMode(r.ud.view);if(r.ud.sysId)showExoSystem(r.ud.sysId,false);inspectObject(r.ud,focusDist(r.ud));return true}
 var c=CATALOG[name.toLowerCase()];if(c){showInfo(c);return true}return false}







function armSheet(p){var remembered=sheetMinState[p.id];var mn=(remembered!=null)?remembered:window.innerWidth<=700;p.classList.toggle('min',mn);var tgl=p.querySelector('.sheetTgl');if(tgl){tgl.textContent=mn?'Show ▾':'Hide ▴';tgl.setAttribute('aria-expanded',mn?'false':'true')}}
function sideHTML(h,sub,body){sidePanel.innerHTML='<div class="sheet-head"><h3>'+h+'</h3><button type="button" class="sheetTgl" aria-expanded="false">Show ▾</button></div><div class="sheet-body"><p class="sub">'+sub+'</p>'+body+'</div>';sidePanel?.classList.add('show');armSheet(sidePanel)}
function itemBtn(name,small,pill){return '<button class="item" data-go="'+name.replace(/"/g,'')+'"><b>'+name+(pill?'<span class="pill '+(pill==='CALC'?'calc':'cat')+'">'+pill+'</span>':'')+'</b><small>'+small+'</small></button>'}
sidePanel?.addEventListener('click',function(e){var st0=e.target.closest('.sheetTgl');if(st0){var mn=sidePanel?.classList.toggle('min');sheetMinState[sidePanel.id]=mn;st0.textContent=mn?'Show ▾':'Hide ▴';st0.setAttribute('aria-expanded',mn?'false':'true');return}
 var cp=e.target.closest('[data-copyvercel]');if(cp){var msg=document.getElementById('copyMsg');
  function done(){if(msg)msg.textContent='Copied ✓ — paste it into a file named vercel.json next to index.html'}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(VERCEL_JSON).then(done,function(){if(msg)msg.textContent=VERCEL_JSON})}else if(msg){msg.textContent=VERCEL_JSON}return}
 var dl=e.target.closest('[data-dlvercel]');if(dl){try{var blob=new Blob([VERCEL_JSON],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='vercel.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},400)}catch(err){var m2=document.getElementById('copyMsg');if(m2)m2.textContent='Download blocked here — use Copy instead'}return}
 var sb=e.target.closest('[data-sys]');if(sb){showExoSystem(sb.dataset.sys);return}
 var ld2=e.target.closest('[data-land]');if(ld2){if(isObservation()&&observationLand(String(ld2.dataset.land).toLowerCase()))return;enterAtmosphere(ld2.dataset.land);return}
 var ln=e.target.closest('[data-launch]');if(ln){enterLaunchPad();if(S.flight.launchActive)startLaunch();else lcAutoLaunch=true;return}
 var lp=e.target.closest('[data-launchpad]');if(lp){enterLaunchPad();return}
 var b=e.target.closest('[data-go]');if(b)focusByName(b.dataset.go);
 var ev=e.target.closest('[data-event]');if(ev){S.clock.simMs=Date.parse(ev.dataset.event+'T12:00:00Z');syncClockUI()}
 var db=e.target.closest('[data-dest]');if(db){var dest=DESTS.filter(function(x){return x.n===db.dataset.dest})[0];if(dest){if(dest.go.indexOf('TRAPPIST')===0||dest.go.indexOf('Andromeda')===0){setMode(dest.go.indexOf('TRAPPIST')===0?'exo':'deep')}else if(dest.n==='Interstellar space')setMode('interstellar');focusByName(dest.go)}}});

function renderSide(){
 if(S.view.mode==='solar'||S.view.mode==='dest'){if(S.view.mode==='solar'){sidePanel?.classList.remove('show');return}
  sideHTML('🚀 Destinations','Scientifically meaningful places — the old fictional portals are retired. Every destination below is a real object in this scene.',DESTS.map(function(x){return '<button class="item" data-dest="'+x.n+'"><b>'+x.n+'</b><small>'+x.f+'</small></button>'}).join(''));return}
 if(S.view.mode==='surface'){var landBtn2=function(n){return '<button class="item" data-land="'+n+'"><b>🌍 '+n+'</b></button>'};



  var _surfNames=REAL_TERRAIN_ORDER.map(function(id){return SURF[id]?SURF[id].name:null}).filter(Boolean);
  sideHTML('🚶 Surface','',_surfNames.map(landBtn2).join(''));return}
 if(S.view.mode==='launch'){
  sideHTML('🚀 Launch — Falcon 9 / Falcon Heavy, from Earth land','The Falcon stands on the land itself — the same walkable Earth ground as the Surface section, at LC-39A under a blue sky, with grass and trees around the pad. That is where launches happen: on Earth, inside the atmosphere, watched from the ground — not out on the orbital globe among the other planets. You stand on the ground nearby (walk closer if you like, scroll or pinch to zoom in on the rocket), and the flight is the real profile, : ignition and liftoff, Max-Q, MECO, stage separation high in the sky, the booster’s flip and boostback, SECO — Stage 2 and Dragon climb away into the blue until they are gone from sight, the way a real launch leaves them — and the booster flies itself home and lands on the landing zone a short walk from the pad. The rocket wears its real skin — photo textures built from NASA and US Space Force photographs of actual Falcon 9s (the SAOCOM 1B vehicle and Crew-3’s Dragon), soot, panel lines, raceway, NASA worm and all. Engine sound is synthesised live (WebAudio) and driven by the flight physics — thrust, air density, distance and the speed of sound decide what reaches your ears, so the ground hears liftoff late and orbit is silent outside the cabin.',
  '<button class="item" data-launch="1"><b>🔥 IGNITION — launch</b><small>T−10 s countdown, full ascent, stage separation, booster recovery</small></button>'+
  '<button class="item" data-launchpad="1"><b>🏗 Just show me the pad</b><small>Stand on the land next to the rocket first — walk up to it, scroll to zoom in close</small></button>'+
  '<div class="grp">Falcon 9 — SpaceX published figures (Falcon Heavy is three of these cores; pick the vehicle in Flight control)</div>'+
  '<p class="sub">Height 70 m · diameter 3.7 m · mass 549 t at liftoff · Stage 1: 9 × Merlin 1D, 7,607 kN sea-level thrust · Stage 2: 1 × Merlin Vacuum, 981 kN · Payload to LEO 22,800 kg. First flown 4 Jun 2010; the booster’s first successful landing was 21 Dec 2015 (Orbcomm OG2), the first drone-ship landing 8 Apr 2016 (CRS-8). Starship and Artemis’s SLS are different vehicles — this pass perfects Falcon 9 first, as asked.</p>'+
  '<div class="grp">What to watch for</div>'+
  '<p class="sub">T+~72 s: Max-Q, the peak aerodynamic pressure. T+~2:35 (real time): MECO — watch the booster separate, flip end-over-end and light three engines for the boostback burn while the second stage lights its single vacuum Merlin and flies on. The booster then falls back, relights for entry, and lands on its legs with a final single-engine burn. Telemetry (altitude, velocity, downrange, fuel) is integrated from the real flight profile, .</p>');return}
 if(S.view.mode==='spacecraft'){var grp=function(title,kinds){var items=CRAFT.filter(function(cr){return kinds.indexOf(cr.kind)>=0});if(!items.length)return '';return '<div class="grp">'+title+'</div>'+items.map(function(cr){return itemBtn(cr.name,cr.launch+' · '+cr.status,cr.kind==='cruise'?'ILLUSTRATIVE':'CALC')}).join('')};
  sideHTML('🛰 Spacecraft — position data','<b>'+CRAFT.length+' missions, position data only</b> — no 3D satellite models any more (removed 2026-12-10): the ISS, Hubble, Webb, Parker, Juno, the Voyagers, New Horizons, the Mars orbiters, Clipper and Lucy keep only their calculated positions, for a future new 3D satellite. The two Mars rovers are the exception — they are ground props riding on Mars and keep their models. The ISS and Hubble are propagated by <b>SGP4 from real CelesTrak TLEs</b> (satellite.js; refreshed live when the network allows, bundled seed otherwise); the remaining craft are <b>calculated</b> from documented NASA/JPL reference data for the simulation date — never labelled live telemetry. Real altitudes and live-computed distances are in the <b>Telemetry panel</b>. Cruise craft (Clipper, Lucy) interpolate between real endpoint positions and are labelled ILLUSTRATIVE.',
  grp('Earth orbit & L2',['earth','l2'])+grp('At Mars — rovers & orbiters',['mars','marsorbit'])+grp('At Jupiter & the Sun',['jupiter','sunorbit'])+grp('Cruise — between worlds',['cruise'])+grp('Interstellar — escaping the Sun',['escape'])+
  '<div class="grp">Catalogue — no invented position</div>'+CRAFT_CATALOG.map(function(x){return itemBtn(x.name,x.launch+' · '+x.status,'CAT')}).join(''));return}
 if(S.view.mode==='moons'){var byP={};MOONS.forEach(function(m){(byP[m.p]=byP[m.p]||[]).push(m)});
  var h='';Object.keys(byP).forEach(function(pid){var pn=planetRecs[pid].el.name;h+='<div class="grp">'+pn+'</div>'+byP[pid].map(function(m){return itemBtn(m.n,'⌀ '+compactNum(m.d)+' km · '+Math.abs(m.per)+'d · '+compactNum(m.dist)+' km')}).join('')});
  sideHTML('🌙 Moons — real satellite systems',MOONS.length+' major moons with real diameters, periods and distances — moons stay near their parent in the Observatory, with illustrative orbit sizes. In Simulation, travel uses actual kilometre distances and physical time. Tap any moon to fly to it.',h);return}
 if(S.view.mode==='small'){sideHTML('☄ Asteroids & Comets','Small bodies with real orbital elements. The belt between Mars and Jupiter holds millions of rocks; Ceres is its largest resident.',
  measuredAsteroidRecs.map(a=>itemBtn(a.name,'JPL radar shape · approximate dated orbit')).join('')+itemBtn('Ceres','Dwarf planet · a 2.767 AU · period 4.6 yr')+itemBtn("Halley's Comet",'1P/Halley · period 75.3 yr · next perihelion 2061')+itemBtn('Pluto','Kuiper Belt dwarf planet · a 39.5 AU')+itemBtn('Eris','Scattered disc · a 67.8 AU · most massive dwarf planet')+'<p class="sub">Also in scene: main asteroid belt (2.2–3.2 AU) and Kuiper Belt (35–48 AU) particle fields.</p>');return}
 if(S.view.mode==='exo'){var sysBtn=function(id,name,small){return '<button class="item" data-sys="'+id+'"><b>🚀 Visit '+name+'</b><small>'+small+'</small></button>'};
  sideHTML('🪐 Exoplanets — Phase 4: visit real systems','<b>'+(EXO_SYSTEMS.length+1)+' systems you can fly to</b>, built from the NASA Exoplanet Archive: host star, confirmed planets, real orbital periods, radii and masses. Each system sits in the one universe at its host star’s real distance and RA/Dec direction from the Sun; spacing inside a system is illustrative (log-spaced); every number is the archive value. Tau Ceti’s planets are unconfirmed CANDIDATES and are labelled as such.',
  '<div class="grp">Visit a system (3D)</div>'+
  sysBtn('trappist','TRAPPIST-1','40.7 ly · 7 Earth-sized planets · 3 in the habitable zone')+
  EXO_SYSTEMS.map(function(s){return sysBtn(s.id,s.host,s.dist+' · '+s.sp+' · '+s.planets.length+' planet'+(s.planets.length>1?'s':'')+(s.candidate?' · CANDIDATES':' confirmed'))}).join('')+
  '<div class="grp">Catalogue highlights — tap to fly there</div>'+
  EXO.map(function(x){return itemBtn(x.n,'Host '+x.host+' · '+x.dist+' · period '+x.per+' · '+x.rad+' · mass '+x.mass+' · found '+x.yr+' by '+x.method.toLowerCase()+' · '+x.hz)}).join(''));return}
 if(S.view.mode==='stars'){sideHTML('★ Nearby Stars — one universe','The stellar neighbourhood within ~12 light-years: <b>'+NEARBY_STARS.length+' catalogued stars</b> plotted around the ONE real Sun — the actual solar system, heliosphere included, sits at the centre of this view. Directions are their <b>real RA/Dec</b>; distances are on the unified <b>LOGARITHMIC scale</b> (labelled, never silent — true distances in every panel). Red dwarfs dominate: they are ~75% of all stars, and most are invisible to the naked eye.',
  '<button class="item" data-go="Sun"><b>☀ The Sun — the real one, at the centre</b><small>Fly back to the actual solar system — every direction & distance here is measured from it</small></button>'+
  NEARBY_STARS.map(function(s){return itemBtn(s.n,s.d+' ly · '+s.sp+' · '+s.con+' · planets: '+s.pl)}).join('')+
  '<p class="sub">Sources: SIMBAD / Gaia-class parallaxes; planet status from the NASA Exoplanet Archive — candidates are labelled candidates.</p>');return}
 if(S.view.mode==='deep'){var cats=['Galaxies','Star-forming regions','Nebulae & remnants','Clusters','Black holes'];var dh='';
  cats.forEach(function(cat){var items=DEEP.filter(function(x){return (DEEP_META[x.n]||x).cat===cat});if(!items.length)return;
   dh+='<div class="grp">'+cat+'</div>'+items.map(function(x){var m=DEEP_META[x.n]||x;var pill=m.img?'REAL PHOTO':(m.imgKind&&m.imgKind.indexOf('VISUALISATION')>=0)?'VISUALISATION':(m.imgKind?'DATA IMAGE':null);return itemBtn(x.n,x.t+' · '+(m.cat2||'')+' · '+x.dist,pill)}).join('')});
  sideHTML('✦ Deep Space — Phase 4','<b>'+DEEP.length+' catalogued objects</b>: galaxies, star-forming regions, nebulae, supernova remnants, clusters and black-hole environments. Objects marked <b>REAL PHOTO</b> show actual NASA telescope imagery (Hubble, JWST, Spitzer, GALEX) in their panels, captioned with the instrument. Black holes without a direct image are marked <b>VISUALISATION</b>. Scene markers sit at their <b>real catalogue distances</b> on the unified log scale and in their <b>real RA/Dec directions</b>, in the same scene as the solar system and the stars (marker discs are navigation glows, not true angular sizes). Behind them glows the full <b>OpenNGC catalogue — 496 objects</b> (CC BY-SA 4.0) plotted at their real RA/Dec as a direction shell: directions real, shell radius a chart — that catalogue carries no distances, so none are invented for it.',dh);return}
 if(S.view.mode==='interstellar'){sideHTML('✦ Interstellar Space — the bubble around the real solar system','No separate diorama, no second Sun: the heliosphere below is wrapped around the actual solar system in the same scene — the planets orbit inside the bubble and both Voyagers fly outside it. The Sun blows this bubble into the interstellar medium; two human-made objects have crossed out of it and are still flying. Shells use the Solar System’s own true proportional AU scale (1 AU = 20 units); beyond them the unified log scale continues to the Oort cloud and Proxima. Real, live-computed distances are in the <b>Telemetry panel</b>.',
  '<button class="item" data-go="Sun"><b>☀ The Sun — centre of the heliosphere</b><small>The one real Sun · the whole solar system is inside its bubble</small></button>'+
  itemBtn('Termination shock (94 AU)','Where the solar wind slows · Voyager 1 crossed Dec 2004')+
  itemBtn('Heliopause (120 AU)','The edge of the Sun’s bubble · crossed 2012 & 2018 · the real planets are inside it')+
  itemBtn('Voyager 1','The farthest human-made object — outside the heliopause, in this same scene · distance live in Telemetry')+
  itemBtn('Voyager 2','Interstellar since Nov 2018 — distance live in Telemetry')+
  itemBtn('Oort cloud','Comet reservoir · ~2,000–100,000 AU · inferred, never imaged')+
  itemBtn('Proxima Centauri — 4.24 ly this way','The nearest star, in its real direction · 268,000 AU · its planets are modelled at this very point (Exoplanets)')+
  '<p class="sub">The drifting blue particles are the local interstellar medium streaming past the heliosphere at ~26 km/s in reality. Scrub the clock forward a century and watch the Voyagers gain ~350 AU.</p>');return}
 if(S.view.mode==='cosmic'){sideHTML('🕸 The Cosmic Web — the top of the one universe','The largest scales there are: galaxy clusters joined by filaments of galaxies, with voids between — the web itself, drawn the way large-scale-structure simulations draw it, out to ~700 million light-years and wrapped by the smooth shell of the observable universe. This representation only exists out here: zoom back in toward the Milky Way or the solar system and the web fades away, because from inside it there is no web to see — only the part of it you are standing in. <b>Scale honesty:</b> directions here are <b>SCHEMATIC</b> and distances <b>LOGARITHMIC</b> — a labelled map, not a scale model. Real distances are in every panel. Beyond the observable edge there is no data at all, so the six bubble universes there — each drawn with its own cosmic web inside it — are labelled SPECULATIVE and drawn faint, because that is what they are.',
  '<button class="item" data-go="Local Group — you are here"><b>🏠 Local Group — you are here</b><small>Milky Way · Andromeda · ~80 galaxies · ~10 million ly across · the centre of this scene is inside it</small></button>'+
  COSMIC.map(function(x){return itemBtn(x.n,x.t+' · '+x.dist)}).join('')+
  itemBtn('Edge of the observable universe','≈93 billion ly across · everything real in this app is inside this one shell')+
  itemBtn('Multiverse — hypothetical bubble universes','SPECULATIVE · no evidence · six bubbles beyond the edge, each with its own web inside')+
  '<p class="sub">The way back down is the same universe, not another view: Cosmic Web → Milky Way → Nearby Stars → Interstellar → Solar System. Use the modes row, or just keep zooming in.</p>');return}
 if(S.view.mode==='milkyway'){sideHTML('🌌 The Milky Way — with the real Sun inside it','Our galaxy — a structural visualisation (we cannot photograph it from out here). There is no marker Sun in this disc: the disc is drawn around the ONE real Sun at its true location, ~26,000 ly from the centre in the Orion Arm, so zooming into the disc’s Sun point arrives at the actual solar system. One galactic year ≈ 230M years.','<button class="item" data-go="Sun"><b>☀ The Sun — fly into the disc</b><small>Orion Arm · ~26,000 ly from the centre · the real solar system is there</small></button><button class="item" data-go="Sagittarius A*"><b>🕳 Sagittarius A* — the galactic centre</b><small>4.3M-solar-mass black hole · the disc is centred on this exact point</small></button><p class="sub">Galaxy diameter ~105,700 ly · 100–400 billion stars. The disc is a structural visualisation: its plane is the real galactic plane (normal at the north galactic pole) and the Sun sits at its real ~26,670 ly from the centre, but spiral-arm detail is illustrative and the disc extent cannot follow the logarithmic distance ladder — it fades out before the cosmic-web view. Spiral structure and star counts: NASA — the Milky Way.</p>');return}
 if(S.view.mode==='events'){var now=S.clock.simMs;var sg=sunGeometry(),mp0=moonPhase(),es0=eclipseState();
  var h='<div class="grp">Right now in the simulation</div><p class="sub">Season: <b>'+sg.season+'</b> · solar declination '+sg.dec.toFixed(1)+'° (from Earth’s real 23.44° tilt and its calculated position). Moon: '+mp0.name+', '+Math.round(mp0.illum*100)+'% lit — phase &amp; position from Astronomy Engine.'+(sg.nextEv?' Next season marker: <b>'+sg.nextEv.name+'</b>, '+new Date(sg.nextEv.ms).toISOString().slice(0,10)+' (exact instant from Astronomy Engine Seasons).':'')+(es0.next?' Next eclipse: <b>'+es0.next.n+'</b>, '+es0.next.d+'.':'')+(es0.active?' <b style="color:var(--gold)">ECLIPSE WINDOW ACTIVE — '+es0.active.n+'.</b> The shadow cones and Sun–Earth–Moon line are drawn in the scene.':'')+'</p>';
  h+=EVENTS.slice().sort(function(a,b){return Date.parse(a.d)-Date.parse(b.d)}).map(function(ev){var past=Date.parse(ev.d)<now;return '<button class="item" data-event="'+ev.d+'"><b>'+ev.n+(past?'':'<span class="pill cat">UPCOMING</span>')+'</b><small>'+ev.d+' · '+ev.t+' — '+ev.f+'</small></button>'}).join('');
  sideHTML('📅 Astronomical Events — Phase 2','Real dates from NASA’s eclipse catalogue (Espenak, GSFC) and the IMO meteor-shower calendar — and, beyond the catalogue, Astronomy Engine searches the real next eclipses, equinoxes and solstices from whatever date the clock is on. Tap an event to set the simulation clock to that day: for eclipses, the true Sun–Earth–Moon shadow geometry appears in the scene (visible within ±2 days of the date).',h);return}
 if(S.view.mode==='deploy'){renderDeploy();return}
 if(S.view.mode==='settings'){renderSettings();return}
 if(S.view.mode==='mission'){renderMission();return}
}
var VERCEL_JSON='{\n  "cleanUrls": true,\n  "headers": [\n    { "source": "/assets/(.*)",\n      "headers": [{ "key": "Cache-Control",\n        "value": "public, max-age=31536000, immutable" }] }\n  ]\n}';
function renderDeploy(){
 sideHTML('🌐 Deploy — static site','Static multi-file site: no backend, database, build step, environment variables, or secrets. Everything runs in the visitor’s browser.',
 '<div class="grp">What ships</div><ul>'+
 '<li><b>index.html</b> + <b>style.css</b> + JS modules (<b>app.js</b>, universe-*.js, lunx-*.js)</li>'+
 '<li><b>lib/</b> — Three.js, Astronomy Engine, satellite.js</li>'+
 '<li><b>assets/</b> — textures, catalogues, terrain, and chunked V60/pad models under assets/models/</li>'+
 '<li><b>vercel.json</b> <i>(optional)</i> — clean URLs + immutable asset caching; copy or download below</li></ul>'+
 '<div class="grp">Runtime</div><ul>'+
 '<li><span class="ok">✓</span> Ephemerides, SGP4, physics, launch, cockpit state — computed on-device</li>'+
 '<li><span class="ok">✓</span> Settings saved in the visitor’s browser</li>'+
 '<li>Best-effort externals only: Google Fonts, CelesTrak TLE refresh, Open-Meteo weather. Fallbacks are labelled when they fail.</li></ul>'+
 '<div class="grp">Static limits</div><ul>'+
 '<li><span class="no">✕</span> Live JPL/NASA APIs needing keys or CORS proxies</li>'+
 '<li><span class="no">✕</span> Accounts / cross-device saved settings</li></ul>'+
 '<div class="grp">Deploy</div><ol>'+
 '<li>Push the repo to GitHub and enable Pages from <b>main / root</b>, or import it in Vercel.</li>'+
 '<li>Vercel: preset <b>Other</b>, no build/install command, output = root, no env vars.</li></ol>'+
 '<div class="grp">vercel.json (optional)</div><pre>'+VERCEL_JSON.replace(/</g,'&lt;')+'</pre>'+
 '<button class="item" data-copyvercel="1"><b>📋 Copy vercel.json</b><small id="copyMsg">Tap to copy</small></button>'+
 '<button class="item" data-dlvercel="1"><b>⬇ Download vercel.json</b><small>Saves the file directly</small></button>'+
 '<p class="sub">Credits: Solar System Scope CC BY 4.0 · NASA LROC/Hubble/JWST public domain · HYG CC BY-SA 4.0 · OpenNGC CC BY-SA 4.0 · Astronomy Engine &amp; satellite.js MIT.</p>');
}
function renderMission(){
 var mp=moonPhase();var v1=craftData('voyager1');var au1=craftAU(v1);
 var upcoming=EVENTS.filter(function(e){return Date.parse(e.d)>=S.clock.simMs}).sort(function(a,b){return Date.parse(a.d)-Date.parse(b.d)})[0];
 var sg=sunGeometry(), es=eclipseState(), cp=closestPairing();
 sideHTML('🎛 Mission Control','One clock drives everything on this page. All readouts below are computed live from the simulation time — no invented telemetry.',
 '<div class="grp">Simulation clock</div><p class="sub" id="mcClock">—</p>'+
 '<div class="grp">Motion</div><p class="sub" id="mcMotion">—</p>'+
 '<div class="grp">Season & sunlight (Phase 2)</div><p class="sub">'+sg.season+' · solar declination '+sg.dec.toFixed(2)+'° · Sun’s ecliptic longitude '+sg.lam.toFixed(1)+'°. Computed from Earth’s calculated position and its real 23.44° axial tilt — this is what drives the seasons and the terminator you see on Earth.</p>'+
 '<div class="grp">Eclipses (Phase 2)</div><p class="sub">'+(es.active?'<b style="color:var(--gold)">ECLIPSE WINDOW ACTIVE: '+es.active.n+' ('+es.active.d+').</b> Shadow cones are drawn in the scene.':es.next?'Next eclipse: <b>'+es.next.n+'</b> — '+es.next.d+'. Jump to it from the Events tab and the shadow geometry appears.':'No catalogued eclipse ahead in the loaded list.')+'</p>'+
 (cp?'<div class="grp">Closest planetary pairing — next 12 months (Phase 2)</div><p class="sub"><b>'+cp.a+' & '+cp.b+'</b> come within '+cp.ang.toFixed(1)+'° of each other as seen from Earth, around '+fmtShortDate(cp.when.getTime())+'. Found by scanning the real Keplerian positions every 5 sim-days — a computed conjunction search, not a copied table.</p>':'')+
 '<div class="grp">Spacecraft — position data (Phase 3)</div><p class="sub">'+CRAFT.length+' missions with calculated positions — Earth orbiters, Mars rovers & orbiters, Jupiter & cruise craft, and the escaping Voyagers — plus '+CRAFT_CATALOG.length+' catalogue missions listed without invented positions (Psyche, OSIRIS-APEX). No 3D satellite models are shown any more: the only spacecraft models in the scene are the two Mars rovers, riding on Mars. The ISS and the other orbiters keep their position data for a future new 3D satellite. Open the Spacecraft tab for the full list.</p>'+
 '<div class="grp">The Moon right now (simulated)</div><p class="sub">'+mp.name+' · '+Math.round(mp.illum*100)+'% illuminated · age '+mp.age.toFixed(1)+' days. Phase angle computed for the simulation date (Astronomy Engine), with the synodic-month estimate (29.53059 d from the new moon of 6 Jan 2000) only as fallback.</p>'+
 '<div class="grp">Voyager 1</div><p class="sub">'+fmtAU(au1)+' AU from the Sun ('+(au1*149.6).toFixed(0)+'M km) · light-time ≈ '+(au1*0.0057755).toFixed(1)+' days one way · status: interstellar, still transmitting. Calculated from the cached JPL Horizons vector fit (172.58 AU, 8 Dec 2026) + 3.561 AU/yr — <b>not</b> live telemetry.</p>'+
 '<div class="grp">ISS</div><p class="sub">Period ~92.9 min · ~408 km · about 15–16 orbits and sunrises per day (1,440 ÷ 92.9 ≈ 15.5). Propagated by SGP4 from its real CelesTrak TLE (satellite.js) — watch the Telemetry panel for its live-computed altitude &amp; velocity. The station has no 3D model in the scene any more; only its position data is kept.</p>'+
 '<div class="grp">Live distance telemetry</div><p class="sub">The <b>Telemetry panel</b> recomputes real distances from this same clock as time flows: ISS altitude, Moon range (perigee↔apogee over the 27.55-day anomalistic month), Earth–Sun and Earth–Mars in AU/km/light-time, both Voyagers from the Sun and from Earth, and the distance from Earth to whatever you select. All calculated from JPL elements — honestly labelled, never a fake live feed.</p>'+
 '<div class="grp">Proportional distances, no collisions</div><p class="sub">Distances are proportional at every level: planets at 1 AU = 20 units, and moons on one shared rate for their real kilometres — the Moon orbits ~11.5 units out from Earth’s centre, Webb’s calculated position sits ~3.9× farther than the Moon at L2, Iapetus roams ~2.9× farther from Saturn than Titan. Orbit radii are floored at planet radius + clearance so nothing ever touches its planet: the rovers sit ON the surface, Saturn’s moons orbit OUTSIDE the rings, and Halley’s Comet is clamped outside the Sun mesh at perihelion. No 3D satellite models are shown any more — the orbiters keep only their calculated positions. Only body and model sizes are enlarged — never distances.</p>'+
 (upcoming?'<div class="grp">Next event</div><p class="sub">'+upcoming.n+' — '+fmtShortDate(Date.parse(upcoming.d))+'</p>':'')+
 '<div class="grp">Deep space (Phase 4)</div><p class="sub">'+NEARBY_STARS.length+' nearby stars plotted at real RA/Dec directions on a labelled logarithmic scale · '+(EXO_SYSTEMS.length+1)+' visitable exoplanet systems and '+EXO.reduce(function(a,x){return a+1},0)+' catalogue highlights from the NASA Exoplanet Archive · '+DEEP.length+' deep-sky objects, '+DEEP.filter(function(x){return (DEEP_META[x.n]||x).img}).length+' with real telescope imagery in their panels · '+COSMIC.length+' large-scale structures on a labelled schematic/logarithmic cosmic-web map. No scale in this app is ever distorted silently — every scale names itself.</p>'+
 '<div class="grp">Data honesty</div><p class="sub">Planets &amp; Moon: Astronomy Engine VSOP87 (~1 arcminute), computed on-device · ISS &amp; Hubble: SGP4 from CelesTrak TLEs · other moons: NASA satellite data, mean longitudes · other spacecraft: documented reference values propagated · events: NASA/GSFC eclipse catalogue + IMO calendar + Astronomy Engine eclipse/season search · exoplanets: NASA Exoplanet Archive · textures: Solar System Scope CC BY 4.0 + NASA LROC Moon · stars: HYG v4.1 · deep-sky catalogue: OpenNGC. Planetary display distances are true and proportional (1 AU = 20 units), and moon / orbiter distances use one shared proportional rate for their real kilometres, floored only where an enlarged body or model would otherwise intersect its planet — sizes are enlarged, distances are not.</p>');
}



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

function tglRow(key,label,sub,hiddenByPreset){



 if(hiddenByPreset)return '<div class="setrow"><label>'+label+'<small>'+sub+' — hidden by the Performance preset</small></label><button class="tgl" type="button" role="switch" data-set="'+key+'" aria-checked="false" aria-label="'+label+'" disabled></button></div>';
 return '<div class="setrow"><label>'+label+'<small>'+sub+'</small></label><button class="tgl" type="button" role="switch" data-set="'+key+'" aria-checked="'+(SETTINGS[key]?'true':'false')+'" aria-label="'+label+'"></button></div>'}
function renderSettings(){
 var q=SETTINGS.quality;

 var active=document.activeElement, focusSel=null, scrollTop=sidePanel.scrollTop;
 if(active&&sidePanel.contains(active)){
  if(active.id)focusSel='#'+active.id;
  else if(active.dataset&&active.dataset.set)focusSel='[data-set="'+active.dataset.set+'"]';
  else if(active.dataset&&active.dataset.preset)focusSel='[data-preset="'+active.dataset.preset+'"]';
  else if(active.classList&&active.classList.contains('sheetTgl'))focusSel='.sheetTgl';
 }
 var preset=function(id,name,sub){return '<button type="button" data-preset="'+id+'" aria-pressed="'+(q===id?'true':'false')+'" class="'+(q===id?'active':'')+'">'+name+'<small>'+sub+'</small></button>'};
 sideHTML('⚙ Settings & Performance','Applied instantly and saved in this browser for your next visit. Current rendering: <b id="setFps">'+Math.round(perfState.fps)+' FPS</b> · DPR cap '+effectivePixelCap()+'×'+(' · '+(displayGovernor?.get().name||q)+' effects'),
 '<div class="grp">Quality preset</div><div class="presetRow">'+
 preset('auto','Auto (recommended)','Adapts resolution if the frame rate drops')+
 preset('cinematic','Cinematic','Full resolution & all effects — powerful devices')+
 preset('balanced','Balanced','Capped resolution, all effects on')+
 preset('performance','Performance','Lowest load — phones & older laptops')+'</div>'+
 '<div class="grp">Scene</div>'+
 tglRow('stars','Starfield & Milky Way band','The real HYG sky — 8,920 stars at true RA/Dec, coloured by B−V',q==='performance')+
 tglRow('orbits','Orbit paths','Orbit lines for planets, dwarfs & Halley — planets sampled from VSOP87')+
 tglRow('labels','Object labels','Name tags that track bodies on screen')+
 '<div class="grp">Camera</div>'+
 '<div class="setrow"><label>Flight speed<small>How long cinematic fly-to trips take</small></label><select id="setFlight"><option value="0">Instant cut</option><option value="0.6">Quick</option><option value="1">Standard</option><option value="1.6">Leisurely</option></select></div>'+
 '<div class="setrow"><label>Reduce motion<small>Shortens flights & stops pulsing indicators</small></label><button class="tgl" type="button" role="switch" data-set="rm" aria-checked="'+(reducedMotion?'true':'false')+'" aria-label="Reduce motion"></button></div>'+
 '<div class="grp">Performance</div>'+
 '<div class="setrow"><label>Resolution cap<small>Device pixel ratio limit — lower = faster</small></label><select id="setDpr"><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2× (native)</option></select></div>'+
 tglRow('fpsMeter','FPS meter','Live frame-rate readout, bottom right')+
 '<p class="sub">How it stays fast: one shared simulation clock, Astronomy Engine’s analytic VSOP87 math and satellite.js SGP4 on-device (no ephemeris fetches), sprite-based distant objects, distance-culled labels, frame-time clamping after tab switches, and — in Auto — automatic resolution step-down when FPS stays under 30. Rendering also pauses its clock advance while this tab is hidden, because requestAnimationFrame stops.</p>'+
 '<p class="sub">Shortcuts: <kbd>Space</kbd> pause/play · <kbd>/</kbd> search · <kbd>F</kbd> follow selected · <kbd>Esc</kbd> stop following / close panels · double-click a body to inspect closer (no follow lock).</p>');
 var sf=document.getElementById('setFlight'); if(sf)sf.value=String(SETTINGS.flight);
 var sd=document.getElementById('setDpr'); if(sd)sd.value=String(SETTINGS.pixelCap);
 sidePanel.scrollTop=scrollTop;
 if(focusSel&&!sidePanel?.classList.contains('min')){var restore=sidePanel.querySelector(focusSel);if(restore&&!restore.disabled)restore.focus({preventScroll:true});sidePanel.scrollTop=scrollTop}
}
sidePanel?.addEventListener('click',function(e){
 var t=e.target.closest('[data-set]'); if(t){var k=t.dataset.set;
  if(k==='rm'){reducedMotion=!reducedMotion;reducedMotionSaved=reducedMotion;t.setAttribute('aria-checked',String(reducedMotion));syncReduceMotionClass();saveSettings();return}
  SETTINGS[k]=!SETTINGS[k]; t.setAttribute('aria-checked',String(SETTINGS[k])); applySettings(); saveSettings(); return}
 var p=e.target.closest('[data-preset]'); if(p){var id=p.dataset.preset; SETTINGS.quality=id;
  if(id==='cinematic'){SETTINGS.pixelCap=2;SETTINGS.stars=true}
  if(id==='balanced'){SETTINGS.pixelCap=1.5}
  if(id==='performance'){SETTINGS.pixelCap=1}
  if(id==='auto'){SETTINGS.pixelCap=2}
  applySettings(); saveSettings(); renderSettings(); return}
});
function syncSpeedPair(selId,customId,target){
 var sel=document.getElementById(selId),custom=document.getElementById(customId);if(!sel||!custom)return;
 if(target===sel){custom.value='';var stale=sel.querySelector('option[data-custom]');if(stale)stale.remove()}
 else if(target===custom){var v=parseFloat(custom.value);if(!(v>0))return;var match=null;
  for(var i=0;i<sel.options.length;i++)if(parseFloat(sel.options[i].value)===v){match=sel.options[i];break}
  if(!match){match=sel.querySelector('option[data-custom]');if(!match){match=document.createElement('option');match.dataset.custom='1';sel.appendChild(match)}match.value=String(v);match.textContent=compactNum(v)+'*'}
  sel.value=match.value}
}
sidePanel?.addEventListener('change',function(e){
 if(e.target.id==='voySpeed'||e.target.id==='voySpeedCustom')syncSpeedPair('voySpeed','voySpeedCustom',e.target);
 if(e.target.id==='dSpeed'){descSpeed=parseFloat(e.target.value)||1;var hd=document.getElementById('dSpeedHud');if(hd)hd.value=e.target.value}
 if(e.target.id==='setFlight'){SETTINGS.flight=parseFloat(e.target.value);saveSettings()}
 if(e.target.id==='setDpr'){SETTINGS.pixelCap=parseFloat(e.target.value);applySettings();saveSettings();renderSettings()}
});




function inSolarMode(){return S.view.mode==='solar'||S.view.mode==='spacecraft'||S.view.mode==='moons'||S.view.mode==='small'||S.view.mode==='events'||S.view.mode==='mission'||S.view.mode==='dest'||S.view.mode==='deploy'||S.view.mode==='settings'||S.view.mode==='flight'||S.view.mode==='launch'}


function setMode(m){




 var _entry=window.__UNIVERSE_ENTRY_LOCK||(window.UniverseEntry&&UniverseEntry.chosen);
 if(_entry==='simulation'&&m!=='launch')return;
 if(_entry==='observation'&&(m==='launch'||m==='flight'))return;
 if(m===S.view.mode){if(!sidePanel?.classList.contains('show'))renderSide();return}


 if(_entry==='observation'&&(S.flight.simOrbit||S.flight.physicalTransfer||observerTransit)&&typeof leaveSimulationToObservable==='function')leaveSimulationToObservable(); try{window.UniverseFlightRecorder?.event('mode',{from:S.view.mode,to:m},true);}catch(e){}

 var _prevMode=S.view.mode,_prevSolar=inSolarMode(),_sel=selected,_fol=following,_infoOpen=infoPanel?.classList.contains('show');
 var _dom=!_sel?null:_sel.sysId?'exo':(_sel.type||'').indexOf('Nearby star')===0?'stars':(_sel.type||'').indexOf('Deep space')===0?'deep':((_sel.type||'').indexOf('Large-scale')===0||(_sel.type||'').indexOf('Beyond the observable')===0)?'cosmic':(_sel.type||'').indexOf('Interstellar')===0?'interstellar':'solar';
 S.view.mode=m;camera.far=m==='milkyway'?65000:24000;controls.maxDistance=m==='milkyway'?40000:12000;camera.updateProjectionMatrix();syncClockProfile();document.querySelectorAll('.mode-btn').forEach(function(b){var _on=b.dataset.mode===m;b.classList.toggle('active',_on);b.setAttribute('aria-pressed',_on?'true':'false')});
 var inSolar=inSolarMode();





 var _badge=document.getElementById('modeBadge');if(_badge&&_badge.firstChild)_badge.firstChild.textContent=(m==='solar'?'◉ OBSERVATORY':m==='spacecraft'?'🛰 SPACECRAFT':m==='moons'?'🌙 MOONS':m==='small'?'☄ SMALL BODIES':m==='exo'?'🪐 EXOPLANETS':m==='stars'?'★ NEARBY STARS':m==='deep'?'✦ DEEP SPACE':m==='milkyway'?'🌌 MILKY WAY':m==='cosmic'?'🕸 COSMIC WEB':m==='interstellar'?'✦ INTERSTELLAR SPACE':m==='events'?'📅 EVENTS':m==='mission'?'🎛 MISSION CONTROL':m==='deploy'?'🌐 DEPLOY':m==='settings'?'⚙ SETTINGS':m==='surface'?'🚶 ON THE SURFACE':m==='flight'?'🛸 SPACECRAFT FLIGHT':m==='launch'?'🚀 FALCON 9 LAUNCH':'🚀 DESTINATIONS')+'\n';
 var L={solar:'<b>Observable Solar System</b><br>Sun · 8 planets · 5 dwarf planets · '+MOONS.length+' major moons · asteroid belt, Kuiper belt & Halley’s Comet.<br>Planet positions solved from the real VSOP87 ephemeris (Astronomy Engine) at the simulation date; dwarf planets &amp; Halley from JPL elements; the Moon flies its real geocentric vector. The planets sit at their TRUE proportional distances — real emptiness lies between worlds; cross it with Follow or Fly a Craft, where only your speed changes, never the distance. Moons &amp; orbiters use compact illustrative spacing in this Observatory. Enter Simulation for physical distances, apparent size, gravity and travel time. Real distances stream in the telemetry panel.',
 spacecraft:'<b>Spacecraft</b><br>Every mission’s calculated position — the ISS and Hubble from real SGP4 TLEs, the Voyagers from JPL reference distances, the Mars rovers riding on Mars itself. No 3D satellite models are shown any more; the only spacecraft models in the scene are the two Mars rovers. Tap one for its position data.',
 deploy:'<b>Deploy</b><br>Static multi-file site — GitHub Pages or Vercel, no backend.',
 moons:'<b>Moons</b><br>Every major moon orbits its real parent with its real period. Pick from the list or tap a moon in the scene.',
 small:'<b>Asteroids & Comets</b><br>Belt at 2.2–3.2 AU, Kuiper Belt at 35–48 AU, Halley on its true 75-year ellipse.',
 exo:'<b>Exoplanets — in the one universe</b><br>10 visitable systems from the NASA Exoplanet Archive, each sitting at its host star’s real distance (log scale) and real RA/Dec direction from the Sun — visit one and its planets appear around its star, right where it belongs among the nearby stars. Real periods, radii & masses; spacing inside each system is illustrative (log-spaced) and labelled as such.',
 stars:'<b>Nearby Stars — same universe</b><br>17 catalogued stars within ~12 ly, plotted around the ONE real Sun — the actual solar system is at the centre of this view, heliosphere and all. Directions are real (RA/Dec); distances are on the unified <b>LOGARITHMIC</b> scale — labelled, never silent.',
 deep:'<b>Deep Space — same universe</b><br>25 catalogued galaxies, nebulae, clusters & black holes at their real distances on the unified log scale (directions schematic, Sagittarius A* exact). Panels marked REAL PHOTO show actual telescope imagery; black-hole environments without direct images are labelled VISUALISATION.',
 milkyway:'<b>Milky Way — same universe</b><br>Our galaxy’s spiral structure, drawn around the real Sun at its true galactic location: the solar system at the centre of this disc is the actual one — zoom in and the planets are there. The galactic centre is Sagittarius A*, at its real direction.',
 cosmic:'<b>Cosmic Web — same universe</b><br>The web itself — clusters on glowing filaments, voids between — to ~700M ly, inside the smooth shell of the observable universe (46.5 billion ly), with six faint bubble universes beyond it, each containing its own web, honestly labelled SPECULATIVE. This is the only scale where the web is drawn: zoom in and it fades, because from inside there is no web to look at. Directions <b>SCHEMATIC</b>, distances <b>LOGARITHMIC</b> — a labelled map, never a scale model. Everything inside the shell is one universe: yours.',
 interstellar:'<b>Interstellar Space · same universe</b><br>The Sun’s heliosphere bubble — termination shock (94 AU) and heliopause (120 AU) — wrapped around the REAL solar system: the planets orbit inside it, both Voyagers fly outside it at their real calculated distances, and the Oort cloud, the interstellar wind and Proxima Centauri’s real direction continue outward on the same scale. Live distances are in the telemetry panel.',
 events:'<b>Events</b><br>Pick an eclipse or shower from the list to jump the clock to it.',
 mission:'<b>Mission Control</b><br>Live-computed readouts from the simulation clock — Moon phase, Voyager 1, next event.',
 dest:'<b>Destinations</b><br>Real places only: the Moon, Europa, Titan, Halley, Voyager 1, Andromeda…',
 settings:'<b>Settings</b><br>Quality, camera flights, follow behaviour and performance — applied instantly and saved in this browser for your next visit.',
 surface:'<b>Surface</b><br>Pick a world and stand on it: real terrain underfoot, its real sky overhead, and the Sun, its moons and its parent planet at their true apparent sizes — the ground-level view, not a telescope view. Gas giants have no ground: you descend into their cloud decks instead.',
 flight:'<b>Fly a Spacecraft</b><br>Pick a destination and launch: the target keeps moving on its real orbit while you fly, and the console counts down the REAL distance in kilometres, calculated from the same JPL positions as the scene.',
 launch:'<b>Launch — Falcon 9 / Falcon Heavy, from Earth land</b><br>You are standing on the ground at LC-39A — the same walkable Earth land as the Surface section, inside the atmosphere under a blue sky. The Falcon on its pad is skinned in textures built from real NASA / US Space Force Falcon 9 photographs. Ignition with live-synthesised, physics-driven engine sound (density, distance, delay and vacuum all count), Max-Q, MECO, stage separation, boostback, SECO — and the booster lands itself on the landing zone on the same ground, a short walk away. Telemetry is the real flight profile, .'};
 if(legendEl)legendEl.innerHTML='<b>'+(L[m]||L.solar).replace(/<[^>]+>/g,'').split('—')[0].split(':')[0].trim()+'</b>';
 if(hintEl)hintEl.textContent=(m==='exo'||m==='deep'||m==='milkyway'||m==='stars'||m==='cosmic'||m==='interstellar')?'Drag to orbit — tap a marker to inspect it':'Drag to orbit — tap any body to inspect it';
 var _keepFollow=!!(_fol&&_dom==='solar'&&_prevSolar&&inSolar&&m!=='launch'&&m!=='flight'&&_prevMode!=='launch'&&_prevMode!=='flight');
 var _keepInfo=!!(_infoOpen&&_sel&&m!=='launch'&&(!_sel.obj||(_dom==='solar'?inSolar:_dom===m&&(_dom!=='exo'||_sel.sysId===currentExoSys)||(_dom==='deep'&&m==='milkyway'&&_sel.name.indexOf('Sagittarius')===0))));
 following=null; infoPanel?.classList.remove('show'); renderSide();
 if(_keepFollow){following=_fol;syncFollowHud()}else resetView();
 if(m==='exo')showExoSystem(currentExoSys,false);
 if(m==='flight'){var _er=REG['earth'];if(_er&&_er.obj)flyToObject(_er.obj,14,false)}
 if(m==='launch'){enterLaunchPad()} else if(typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive){exitLaunch()}
 if(_keepInfo)showInfo(_sel);
}
document.querySelectorAll('.mode-btn').forEach(function(b){b.onclick=function(){setMode(b.dataset.mode)}});


















var anticipateWatchdog=null;var anticipateResumeAt=null;var anticipateState=function(extra){return Object.assign({},extra||{})};var anticipateSample=function(){return null};var anticipateShed=function(){return{moment:null,tiles:null,farResidency:null}};var anticipatePreflight=function(){return null};var anticipateTransition=function(){return null};window.__anticipateTransition=anticipateTransition;










function anticipateNextFrame(fn){
 var f=(typeof renderedFrames!=='undefined')?renderedFrames:0,t0=performance.now();
 (function poll(){if(((typeof renderedFrames!=='undefined')&&renderedFrames>f)||performance.now()-t0>3000)fn();else setTimeout(poll,16);})();
}




var programLedger=(window.UniverseAnticipate&&UniverseAnticipate.createProgramLedger)?UniverseAnticipate.createProgramLedger():null;

var programAuditTracker=null;var spineRecorderFields=function(){return{spine:null,programAudit:null,guided:null}};

var heavyWindow=(window.UniverseAnticipate&&UniverseAnticipate.createHeavyWindow)?UniverseAnticipate.createHeavyWindow():null;




window.__heavyHolder=function(){try{return heavyWindow?heavyWindow.holder():null;}catch(e){return null;}};

var programSample=function(){return null};







var terminalOrAscent=function(){return false};var prebuildCoastPhase=function(){return false};


var anticipateStageHandoff=function(){return false};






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

  if(kind==='observation'){document.querySelectorAll('.mode-btn[data-mode="flight"],.mode-btn[data-mode="launch"]').forEach(function(b){b.hidden=true});}






  if(qa){



   window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.('qa');return;}

window.UniverseEphemeris?.start?.();window.__releaseBootQueues?.(kind);


void 0;

 }
 UniverseEntry.choose=choose;



 if(_qaEntry){window.UniverseEntryWatch?.ready();choose(_lock,true);return;}


 window.UniverseEntryWatch?.ready();
 if(window.__entryPendingChoice&&!UniverseEntry.chosen){var _pending=window.__entryPendingChoice;window.__entryPendingChoice=null;setTimeout(function(){choose(_pending)},0);}



 try{if(new URLSearchParams(location.search).get('resume')==='simulation')setTimeout(function(){choose('simulation')},0);}catch(e){}
})();
window.UniverseEntry=UniverseEntry;




var searchInput=document.getElementById('searchInput'), searchRes=document.getElementById('searchRes'), searchBar=document.getElementById('searchBar');
var searchItems=[], searchActive=-1;
function searchGroup(ud){var t=ud.type;if(t.indexOf('Interstellar')===0)return 'Interstellar';if(t.indexOf('Moon')===0)return 'Moons';if(t==='Spacecraft'||t.indexOf('Spacecraft')===0)return 'Spacecraft';if(t.indexOf('Nearby star')===0)return 'Nearby stars';if(t.indexOf('Large-scale')===0)return 'Cosmic web';if(t.indexOf('Exoplanet')===0||t.indexOf('Star')===0)return 'Stars & exoplanets';if(t.indexOf('Deep space')===0)return 'Deep space';if(t.indexOf('Comet')===0||t.indexOf('Asteroid')===0)return 'Small bodies';return 'Sun, planets & dwarfs'}
function closeSearch(){if(searchRes)searchRes.classList.remove('show');if(searchInput){searchInput.setAttribute('aria-expanded','false');searchInput.removeAttribute('aria-activedescendant')}searchItems=[];searchActive=-1}
function gotoSearchResult(it){
 closeSearch(); searchInput.value=''; searchBar.classList.remove('hasq'); searchInput.blur();
 if(it.cat){showInfo(it.cat);return}
 var r=it.reg, t=r.ud.type, need=null;
 if(r.ud.view)need=r.ud.view;
 else if(r.ud.sysId)need='exo';
 else if(t.indexOf('Nearby star')===0)need='stars';
 else if(t.indexOf('Exoplanet')===0||t.indexOf('Star · ultra')===0||t.indexOf('Star · red')===0)need='exo';
 else if(t.indexOf('Deep space')===0)need='deep';
 else if(t.indexOf('Large-scale')===0)need='cosmic';
 else if(t.indexOf('Milky Way')===0)need='milkyway';
 if(need){if(S.view.mode!==need)setMode(need)}
 else if(!inSolarMode())setMode('solar');
 if(r.ud.sysId)showExoSystem(r.ud.sysId,false);


 inspectObject(r.ud,focusDist(r.ud));
}
function normSearch(x){return String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function searchScore(q,name,type){
 var n=normSearch(name),t=normSearch(type),hay=n+' '+t;
 if(n===q)return 0;
 if(n.indexOf(q)===0)return 1;
 var words=n.split(' ');
 for(var i=0;i<words.length;i++)if(words[i].indexOf(q)===0)return 2+i*0.01;
 var idx=n.indexOf(q); if(idx>=0)return 3+idx*0.01;
 var qt=q.split(' ').filter(Boolean);
 if(qt.length>1&&qt.every(function(w){return hay.indexOf(w)>=0}))return 4;
 if(hay.indexOf(q)>=0)return 5;

 var qi=0;for(var j=0;j<hay.length&&qi<q.length;j++)if(hay[j]===q[qi])qi++;
 if(qi===q.length)return 6;
 return null;
}
function runSearch(){
 var q=normSearch(searchInput.value); searchRes.innerHTML=''; searchItems=[]; searchActive=-1;
 searchBar.classList.toggle('hasq',searchInput.value.trim().length>0);
 if(q.length<2){closeSearch();return}
 var scored=[];
 Object.keys(REG).forEach(function(k){var r=REG[k];var sc=searchScore(q,r.ud.name,r.ud.type);if(sc!==null)scored.push({score:sc,reg:r,grp:searchGroup(r.ud),name:r.ud.name})});
 Object.keys(CATALOG).forEach(function(k){if(!REG[k]){var c=CATALOG[k];var sc=searchScore(q,c.name,c.type);if(sc!==null)scored.push({score:sc+0.5,cat:c,grp:searchGroup(c)+' · catalogue',name:c.name})}});
 scored.sort(function(a,b){return a.score-b.score||a.name.localeCompare(b.name)}); scored=scored.slice(0,12);
 if(!scored.length){searchRes.innerHTML='<button disabled>No match — try Europa, Voyager 1, Titan…</button>';searchRes.classList.add('show');searchInput.setAttribute('aria-expanded','true');return}
 var lastGrp='';
 scored.forEach(function(s){if(s.grp!==lastGrp){lastGrp=s.grp;var h=document.createElement('div');h.className='grp-h';h.textContent=s.grp;searchRes.appendChild(h)}
  var b=document.createElement('button');b.setAttribute('role','option');b.id='searchOpt'+searchItems.length;b.tabIndex=-1;b.setAttribute('aria-selected','false');var nm=s.reg?s.reg.ud.name:s.cat.name, ty=s.reg?s.reg.ud.type:s.cat.type;
  b.innerHTML=nm+'<small>'+ty+(s.cat?' · catalogue only':'')+'</small>';
  var item={reg:s.reg,cat:s.cat,btn:b}; searchItems.push(item);
  b.onclick=function(){gotoSearchResult(item)}; searchRes.appendChild(b)});
 searchRes.classList.add('show'); searchInput.setAttribute('aria-expanded','true');
}
function markActive(){searchItems.forEach(function(it,i){it.btn.classList.toggle('active',i===searchActive);it.btn.setAttribute('aria-selected',i===searchActive?'true':'false');if(i===searchActive){it.btn.scrollIntoView({block:'nearest'});searchInput.setAttribute('aria-activedescendant',it.btn.id)}});if(searchActive<0)searchInput.removeAttribute('aria-activedescendant')}
searchInput?.addEventListener('input',runSearch);
searchInput?.addEventListener('keydown',function(e){
 if(e.key==='ArrowDown'){e.preventDefault();if(searchItems.length){searchActive=Math.min(searchItems.length-1,searchActive+1);markActive()}}
 else if(e.key==='ArrowUp'){e.preventDefault();if(searchItems.length){searchActive=Math.max(0,searchActive-1);markActive()}}
 else if(e.key==='Enter'){if(searchActive>=0&&searchItems[searchActive]){e.preventDefault();gotoSearchResult(searchItems[searchActive])}else if(searchItems.length){e.preventDefault();gotoSearchResult(searchItems[0])}}
 else if(e.key==='Escape'){closeSearch();searchInput.blur()}
});
(document.getElementById('searchClear')||{}).onclick=function(){searchInput.value='';searchBar.classList.remove('hasq');closeSearch();searchInput.focus()};
document.addEventListener('pointerdown',function(e){if(!e.target.closest('.searchbar'))closeSearch()});
document.addEventListener('keydown',function(e){
 var tag=(document.activeElement&&document.activeElement.tagName)||'';
 if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;
 if(e.key==='/'&&!/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(tag)  ){e.preventDefault();searchInput.focus();searchInput.select()}
 else if(e.key==='Escape'){following=null;syncFollowHud();closeSearch();infoPanel?.classList.remove('show');sidePanel?.classList.remove('show')}
 else if((e.key==='f'||e.key==='F')&&!/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(tag)  &&selected&&selected.obj){if(following===selected.obj){following=null}else{followDist=selected.type==='Spacecraft'?7:selected.type.indexOf('Moon')===0?5:14;flyToObject(selected.obj,followDist,true)}syncFollowHud();if(selected)showInfo(selected)}
});




var pauseBtn=document.getElementById('pauseBtn'), simClockEl=document.getElementById('simClock'), clockBadge=document.getElementById('clockBadge');
var motionEl=document.getElementById('motionStatus'), elapsedEl=document.getElementById('elapsedCtr'), eclipseBanner=document.getElementById('eclipseBanner');



function speedLabelOf(v){if(v>=86400)return compactNum(Math.round(v/86400*100)/100)+'d/s';if(v>=3600&&v%3600===0)return compactNum(v/3600)+'h/s';if(v>=1000)return compactNum(v)+'×';if(v>=60)return compactNum(v/60)+'m/s';return compactNum(v)+'×'}
function speedLabel(){return speedLabelOf(S.clock.speed)}




var clockClampRate=function(){return null};


function syncMotionUI(){
 if(pauseBtn){pauseBtn.textContent=S.clock.paused?'▶':'⏸';pauseBtn.setAttribute('aria-label',S.clock.paused?'Play':'Pause');pauseBtn.title=S.clock.paused?'Play (Space)':'Pause (Space)'; pauseBtn.classList.toggle('is-paused',S.clock.paused); pauseBtn.classList.toggle('primary',!S.clock.paused);}
 if(motionEl){motionEl.classList.toggle('paused',S.clock.paused);
 motionEl.innerHTML='<span class="dot"></span>'+(S.clock.dirSign<0&&!S.clock.paused?'⏪':'');motionEl.setAttribute('aria-label',S.clock.paused?'Paused':'Running at '+speedLabel()+(S.clock.dirSign<0?', reversed':''));motionEl.title=motionEl.getAttribute('aria-label');}
 if(hintEl)hintEl.textContent=S.clock.paused?'⏸ Space':'▶ drag · tap';
}
if(pauseBtn)pauseBtn.onclick=function(){S.clock.paused=!S.clock.paused;syncMotionUI();syncClockUI()};
(document.getElementById('revBtn')||{}).onclick=function(){S.clock.dirSign*=-1;var rb=document.getElementById('revBtn');rb.textContent=S.clock.dirSign<0?'⏩':'⏪';rb.setAttribute('aria-label',S.clock.dirSign<0?'Forward time':'Reverse time');rb.title=rb.getAttribute('aria-label');syncMotionUI();syncClockUI()};
var speedSel=document.getElementById('speedSel');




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



if(speedSel)speedSel.onchange=function(){document.getElementById('speedCustom').value='';setSpeed(parseFloat(speedSel.value))};





var lcWarpSel=null;

document.addEventListener('keydown',function(e){var tag=(document.activeElement&&document.activeElement.tagName)||'';if(e.code==='Space'&&!e.repeat&&!/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(tag)  ){e.preventDefault();S.clock.paused=!S.clock.paused;syncMotionUI();syncClockUI()}});

document.getElementById('speedCustom')?.addEventListener('change',function(e){setSpeed(parseFloat(e.target.value))});
document.querySelectorAll('[data-jump]').forEach(function(b){b.onclick=function(){S.clock.simMs+=parseFloat(b.dataset.jump)*1000;syncClockUI()}});
(document.getElementById('goDate')||{}).onclick=function(){var v=document.getElementById('datePick').value;if(v){S.clock.simMs=Date.parse(v);syncClockUI()}};
(document.getElementById('nowBtn')||{}).onclick=function(){S.clock.simMs=Date.now();syncClockUI()};
(document.getElementById('labelsBtn')||{}).onclick=function(e){labelsOn=!labelsOn;SETTINGS.labels=labelsOn;saveSettings();e.currentTarget.textContent=labelsOn?'🏷':'🚫🏷';e.currentTarget.setAttribute('aria-label','Labels '+(labelsOn?'on':'off'));e.currentTarget.setAttribute('aria-pressed',labelsOn?'true':'false');if(labelsEl)labelsEl.style.display=labelsOn?'':'none'};


function resetView(){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;  following=null;syncFollowHud();var dest,tgt=new THREE.Vector3(0,0,0);if(S.view.mode==='exo'){var eg=exoSysGroups[currentExoSys];if(eg){getWorldPosition98(eg,tmpV);tgt=tmpV.clone();dest=tgt.clone().add(new THREE.Vector3(0,26,58))}else dest=new THREE.Vector3(0,26,58)}else if(S.view.mode==='deep')dest=new THREE.Vector3(0,1100,5100);else if(S.view.mode==='milkyway'&&GALC){tgt=GALC.clone();dest=GALC.clone().addScaledVector(GALN,Math.max(22000,11600/Math.tan(camera.fov*D2R/2)*1.15))}else if(S.view.mode==='stars')dest=new THREE.Vector3(0,900,4600);else if(S.view.mode==='cosmic')dest=new THREE.Vector3(0,1700,8200);else if(S.view.mode==='interstellar')dest=new THREE.Vector3(0,750,2900);else{var f=framePos();dest=new THREE.Vector3(f[0],f[1],f[2])}
 var dur=Math.min(2200,Math.max(600,camera.position.distanceTo(dest)*7))*SETTINGS.flight;startCamFlight(tgt,dest,dur)}

(document.getElementById('resetBtn')||{}).onclick=resetView;
function fmtClock(){return fmtShortDateTime(S.clock.simMs)+':'+String(new Date(S.clock.simMs).getUTCSeconds()).padStart(2,'0')+' UTC'}

function syncClockUI(){if(simClockEl)simClockEl.textContent=fmtClock();if(simClockEl)simClockEl.title=new Date(S.clock.simMs).toISOString().replace('T',' ').slice(0,16)+' UTC · Cape local '+new Date(S.clock.simMs).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hour12:false})+' · '+(S.clock.dirSign<0?'−':'')+speedLabel();if(clockBadge)clockBadge.textContent=fmtClock();
 var elapsedDays=(S.clock.simMs-loadSimMs)/86400000;
 if(elapsedEl){elapsedEl.textContent=(elapsedDays>=0?'+':'')+elapsedDays.toFixed(2)+'d';elapsedEl.title='Elapsed simulation time since page load';}
 var effEl=syncClockUI._eff===undefined?(syncClockUI._eff=document.getElementById('speedEffective')||false):syncClockUI._eff;    if(effEl){var eff=(typeof launchClockEffective!=='undefined'&&launchClockEffective&&Date.now()-launchClockEffective.at<1000)?launchClockEffective.rate:null;var effTxt=eff==null?'':'→ '+speedLabelOf(Math.round(eff))+' max in powered flight';if(effEl.textContent!==effTxt){effEl.textContent=effTxt;effEl.hidden=eff==null;effEl.title=eff==null?'':'Requested '+speedLabel()+' — the flight solver integrates at a fixed step, so mission time is bounded while powered flight is being simulated. The full requested rate applies landed, in orbit and on the surface.'}}
 var dp=syncClockUI._dp===undefined?(syncClockUI._dp=document.getElementById('datePick')||false):syncClockUI._dp;if(dp&&document.activeElement!==dp){var _dpv=new Date(S.clock.simMs).toISOString().slice(0,16);if(dp.value!==_dpv)dp.value=_dpv;}
 var es=eclipseState();
 if(es.active&&solarGroup?.visible){if(eclipseBanner)eclipseBanner.textContent='🌘 '+es.active.n+' · '+fmtShortDate(Date.parse(es.active.d));eclipseBanner?.classList.add('show')}
 else eclipseBanner?.classList.remove('show');
 if(S.view.mode==='mission'){var mc=(syncClockUI._mc&&syncClockUI._mc.isConnected)?syncClockUI._mc:(syncClockUI._mc=document.getElementById('mcClock'));if(mc){var _mct=fmtClock();if(mc.textContent!==_mct)mc.textContent=_mct;}
  var mm=(syncClockUI._mm&&syncClockUI._mm.isConnected)?syncClockUI._mm:(syncClockUI._mm=document.getElementById('mcMotion'));if(mm){var _mmt=S.clock.paused?'⏸ Paused':'● Running'+(S.clock.dirSign<0?' ⏪':'');if(mm.textContent!==_mmt)mm.textContent=_mmt;}}
}




var ray=new THREE.Raycaster(), ptr=new THREE.Vector2(), downPos=null;
renderer.domElement.addEventListener('pointerdown',function(e){downPos=[e.clientX,e.clientY];if(camAnim){camAnim=null;controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;veilEl.classList.remove('on')}});
renderer.domElement.addEventListener('pointerup',function(e){if(S.view.surfaceActive||S.flight.launchActive||(typeof isSimulationEntry==='function'&&isSimulationEntry()))return;  if(!downPos)return;var dx=e.clientX-downPos[0],dy=e.clientY-downPos[1];downPos=null;if(dx*dx+dy*dy>36)return;
 ptr.x=(e.clientX/innerWidth)*2-1;ptr.y=-(e.clientY/innerHeight)*2+1;ray.setFromCamera(ptr,camera);ray.camera=camera;
 var pmode=inSolarMode()?'solar':S.view.mode;
 var hits=intersectObjects98(ray,pickables.filter(function(o){var u=o.userData;
  if(u&&u.name){var t=u.type||'';var om=u.sysId?'exo':t.indexOf('Nearby star')===0?'stars':t.indexOf('Deep space')===0?'deep':(t.indexOf('Large-scale')===0||t.indexOf('Beyond the observable')===0)?'cosmic':t.indexOf('Interstellar')===0?'interstellar':'solar';
   var ok=(om===pmode)||(pmode==='interstellar'&&om==='solar')||(pmode==='milkyway'&&om==='deep'&&u.name.indexOf('Sagittarius')===0);
   if(!ok)return false}
  var _vis=true;ancestors98(o,function(p){if(p.visible===false){_vis=false;return false;}});return _vis}),false);
 if(hits.length){var ud=hits[0].object.userData;if(ud&&ud.name){if(ud.sysId)showExoSystem(ud.sysId,false);inspectObject(ud,focusDist(ud))}}});

renderer.domElement.addEventListener('dblclick',function(){if(S.view.surfaceActive||(typeof isSimulationEntry==='function'&&isSimulationEntry()))return;  if(selected&&selected.obj)inspectObject(selected,selected.type==='Spacecraft'?5:9)});




var labelTopClear=250, topstackEl=document.querySelector('.topstack');
var controlsEl=document.querySelector('.controls'), chromeCtlH=220, chromeSheetH=0;





var labelUiRects=[];
var LABEL_UI_SELECTORS='.topstack,.controls,#bubbleRail,.side.show,.info.show,#telemetry,.legend,.searchbar,#followHud.show,#eclipseBanner.show,#loadIssue,#err,.hint,#destPicker,.panel-show-tab,#launchHudBubble,#fpsBadge';




var measureLabelClearKey='';var _mlcEls=null;function _mlc(id){if(!_mlcEls)_mlcEls={};if(!(id in _mlcEls))_mlcEls[id]=document.getElementById(id)||false;return _mlcEls[id]||null}function _mlcQ(sel){if(!_mlcEls)_mlcEls={};var k='q:'+sel;if(!(k in _mlcEls))_mlcEls[k]=document.querySelector(sel)||false;return _mlcEls[k]||null}
function measureLabelClear(){
 var _bc=document.body.classList;
 var key=innerWidth+'x'+innerHeight+'|'+S.view.mode+'|'+(sidePanel?.classList.contains('show')?1:0)+(infoPanel?.classList.contains('show')?1:0)+(followHud?.classList.contains('show')?1:0)+'|'+(controlsEl?.className||'')+'|'+document.body.className+'|'+(sidePanel?.className||'')+'|'+(infoPanel?.className||'')+'|'+(topstackEl?.className||'')+'|'+((typeof legendEl!=='undefined'?legendEl:null)?.className||'')+'|'+(_mlc('telemetry')?.className||'')+'|'+(_mlc('destPicker')?.hidden?1:0)+(_mlc('eclipseBanner')?.className||'')+(_mlc('loadIssue')?.style.display||'')+'|'+(sidePanel?Math.round(sidePanel.getBoundingClientRect().height):0)+','+(infoPanel?Math.round(infoPanel.getBoundingClientRect().height):0)+','+Math.round(_mlcQ('.searchbar')?.getBoundingClientRect().height||0);
 if(key===measureLabelClearKey)return;measureLabelClearKey=key;
 var rs=document.documentElement.style;




 var topEl=_mlcQ('.top');
 if(topEl&&topstackEl){if(innerWidth>700)topstackEl.style.top=(Math.ceil(topEl.getBoundingClientRect().bottom)+4)+'px';else if(topstackEl.style.top)topstackEl.style.top=''}
 if(topstackEl&&!_bc.contains('chrome-hidden')){labelTopClear=Math.ceil(topstackEl.getBoundingClientRect().bottom)+10;rs.setProperty('--topH',labelTopClear+'px')}
 else if(_bc.contains('chrome-hidden'))labelTopClear=66;



 var _timeOpen=_bc.contains('launch-hud-open')&&controlsEl&&controlsEl.getBoundingClientRect().height>0;
 rs.setProperty('--timeH',(_timeOpen?Math.ceil(controlsEl.getBoundingClientRect().height):0)+'px');
 if(controlsEl)chromeCtlH=(_bc.contains('sim-clock-context')||_bc.contains('controls-hidden')||_bc.contains('surfacing'))?14:Math.ceil(controlsEl.getBoundingClientRect().height)+14;
 rs.setProperty('--ctlH',chromeCtlH+'px');
 var sb=_mlc('surfBar');if(sb)rs.setProperty('--surfCtlH',Math.ceil(sb.getBoundingClientRect().height)+'px');
 var sh=0;[sidePanel,infoPanel].forEach(function(p){if(p&&p.classList.contains('show')){var r=p.getBoundingClientRect();if(r.height>0)sh=Math.max(sh,Math.ceil(r.height)+4)}});
 chromeSheetH=sh; rs.setProperty('--sheetH',sh+'px');
 var hh=0; if(followHud&&followHud?.classList.contains('show'))hh=Math.ceil(followHud.getBoundingClientRect().height)+4;



 rs.setProperty('--hudH',hh+'px');



 labelUiRects.length=0;
 document.querySelectorAll(LABEL_UI_SELECTORS).forEach(function(el){
  var r=el.getBoundingClientRect();
  if(r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth)
   labelUiRects.push({l:r.left,t:r.top,r:r.right,b:r.bottom})});}


function chainVisible(o){var vis=true;ancestors98(o,function(p){if(p.visible===false){vis=false;return false;}});return vis}
function groupVisibleFor(it){
 if(it.inter)return S.view.mode==='interstellar';
 if(it.stars)return S.view.mode==='stars'; if(it.cosmic)return S.view.mode==='cosmic';
 if(it.deep)return S.view.mode==='deep'; if(it.milky)return S.view.mode==='milkyway';
 if(it.ud&&it.ud.sysId)return S.view.mode==='exo';
 var exoNames=it.ud&&(it.ud.type.indexOf('Exoplanet')===0||it.ud.type.indexOf('Star · ultra')===0||it.ud.type.indexOf('Star · red')===0);
 if(exoNames)return S.view.mode==='exo';
 if(it.craft)return inSolarMode()||S.view.mode==='interstellar';
 return inSolarMode();
}


function hideLabel(it){if(it._shown!==false){it.el.style.display='none';it._shown=false}}

function simViewActive(){return S.view.mode==='launch'||simTrueScaleActive()}
var labelsHidden=false;
var labelPlacedPool=[];
function hideAllLabels(){if(labelsHidden)return;labelsHidden=true;labelItems.forEach(hideLabel);if(labelsEl&&labelsEl.style.display!=='none')labelsEl.style.display='none'}
function hideInfoPanel(){if(infoPanel&&infoPanel?.classList.contains('show'))infoPanel?.classList.remove('show')}
function updateLabels(){
 if(simViewActive()){hideAllLabels();hideInfoPanel();return}
 labelsHidden=false;var wantDisplay=labelsOn?'':'none';if(labelsEl&&labelsEl.style.display!==wantDisplay)labelsEl.style.display=wantDisplay;
 var placed=labelPlacedPool,placedCount=0;
 labelItems.forEach(function(it){var show=labelsOn&&groupVisibleFor(it)&&chainVisible(it.obj);

  if(show&&(it.ud.type.indexOf('Moon')===0||it.craft)){
   var isFocus=(following&&following===it.obj)||(selected&&selected.obj===it.obj);
   if(!isFocus){getWorldPosition98(it.obj,tmpV2);if(camera.position.distanceTo(tmpV2)>55)show=false}}
  if(!show){hideLabel(it);return}
  getWorldPosition98(it.obj,tmpV);tmpV.project(camera);if(tmpV.z>1||tmpV.z<-1){hideLabel(it);return}
  var x=(tmpV.x*0.5+0.5)*innerWidth,y=(-tmpV.y*0.5+0.5)*innerHeight;
  var ax=x,ay=y;
  var yMin=(!solarGroup||solarGroup.visible?labelTopClear:60);
  if(y<yMin-40){hideLabel(it);return}



  var lw=it.el.textContent.length*(innerWidth<=700?5.9:6.6)+18, halfW=lw/2+4;
  var yBot=innerHeight-(chromeCtlH+(innerWidth<=700?chromeSheetH:0)+28);

  var pen=ay>yBot?Math.max(0,1-(ay-yBot)/24):1;
  var fadePre=window.UniverseLabels?UniverseLabels.labelFade(ax,Math.min(ay,yBot)-20,halfW-4,11,innerWidth,innerHeight,labelUiRects,24,2)*pen:1;
  if(fadePre<=0.05){hideLabel(it);return}
  x=Math.max(halfW,Math.min(innerWidth-halfW,x));y=Math.min(yBot,y);

  var isMajor=it.ud.type==='Planet'||it.ud.name==='Sun'||(selected&&selected.obj===it.obj)||(following&&following===it.obj);




  var clear=false;
  for(var tries=0;tries<10;tries++){var hit=false;
   for(var pi=0;pi<placedCount;pi++){var p=placed[pi];
    if(Math.abs(x-p.x)<(lw+p.w)/2-2&&Math.abs(y-p.y)<21){hit=true;break}}
   if(!hit){clear=true;break}
   y+=22; if(y>=yBot){y=yBot;break}}
  if(!clear&&!isMajor){hideLabel(it);return}
  var _slot=placed[placedCount]||(placed[placedCount]={x:0,y:0,w:0});_slot.x=x;_slot.y=y;_slot.w=lw;placedCount++;




  var fade=window.UniverseLabels?UniverseLabels.labelFade(ax,y-20,halfW-4,11,innerWidth,innerHeight,labelUiRects,24,2)*pen:1;
  var op=Math.round(fade*20)/20;
  if(op<=0.05){hideLabel(it);return}
  var rx=Math.round(x*2)/2,ry=Math.round(y*2)/2;
  if(it._shown!==true){it.el.style.display='';it._shown=true}
  if(it._op!==op){it._op=op;it.el.style.opacity=op}
  if(it._lx!==rx||it._ly!==ry){it._lx=rx;it._ly=ry;it.el.style.transform='translate3d('+rx+'px,'+ry+'px,0) translate(-50%,-150%)'}})}



var _tagCullScratch=null,_tagOffCache=[];
var _tagCullView={surface:null,labelsOn:false,vw:0,vh:0,camX:0,camY:0,camZ:0,fov:0,aspect:0,camera:null,vec:null,_surf:null,
 heightAt:function(x,z){return surfHeight(_tagCullView._surf,x,z);}};
function updateSiteTags(){
 if(!S.view.surfaceActive||!S.view.currentSurf||!window.UniverseLabels)return;
 var grp=surfCache[S.view.currentSurf.id]; if(!grp)return;
 var tags=grp.userData.siteTags; if(!tags||!tags.length)return;









 var _offChanged=_tagOffCache.length!==tags.length;
 for(var _ti=0;_ti<tags.length;_ti++){var _s=tags[_ti];
  var _off=!!(_s&&_s.userData&&_s.userData._tagOff);
  if(_s&&typeof _s==='object'){if(_s.visible)_s.visible=false;
   if(_s.userData&&typeof _s.userData==='object')_s.userData._culled=true;}
  if(_tagOffCache[_ti]!==_off){_tagOffCache[_ti]=_off;_offChanged=true}}
 _tagOffCache.length=tags.length;


 if(_offChanged||window.UniverseLabelCull?.surface!==S.view.currentSurf.id||window.UniverseLabelCull?.labelsOn!==labelsOn||!window.UniverseLabelCull?.simNoLabels){
  var _offKey='';for(var _ki=0;_ki<tags.length;_ki++)_offKey+=_tagOffCache[_ki]?'1':'0';
  window.UniverseLabelCull={surface:S.view.currentSurf.id,labelsOn:labelsOn,simNoLabels:true,_offKey:_offKey,
   tags:tags.map(function(s){return{visible:false,culled:true,off:!!(s&&s.userData&&s.userData._tagOff)}})};}
 return;








 var L=window.UniverseLabels;
 updateMatrixWorld98(worldCamera);
 if(!_tagCullScratch)_tagCullScratch=L.createTagCullScratch();
 _tagCullView.surface=S.view.currentSurf.id;_tagCullView.labelsOn=labelsOn;
 _tagCullView.vw=innerWidth;_tagCullView.vh=innerHeight;
 _tagCullView.camX=worldCamera.position.x;_tagCullView.camY=worldCamera.position.y;_tagCullView.camZ=worldCamera.position.z;
 _tagCullView.fov=worldCamera.fov;_tagCullView.aspect=worldCamera.aspect;
 _tagCullView.camera=worldCamera;_tagCullView.vec=tmpV;_tagCullView._surf=S.view.currentSurf;



 window.UniverseLabelCull=L.cullSiteTags(tags,_tagCullView,_tagCullScratch);
 window.UniverseLabelCull._cam=worldCamera;
 window.UniverseLabelCull._tags=tags;
}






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

function animateObservatoryCamera(dt){

 if(!S.view.surfaceActive&&camAnim&&!(typeof isSimulationEntry==='function'&&isSimulationEntry())){  camAnim.t+=dt*1000;var kk=Math.min(1,camAnim.t/camAnim.dur),ee=easeInOut(kk);
  camera.position.lerpVectors(camAnim.fromP,camAnim.toP,ee); controls.target.lerpVectors(camAnim.fromT,camAnim.toT,ee);
  if(kk>=1){camAnim=null;controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;lastFollowPos=null}}


 else if(!S.view.surfaceActive&&following&&!(typeof isSimulationEntry==='function'&&isSimulationEntry())){getWorldPosition98(following,tmpV);
  if(lastFollowPos){tmpV2.copy(tmpV).sub(lastFollowPos);camera.position.add(tmpV2);controls.target.copy(tmpV)}
  else controls.target.lerp(tmpV,dampK(9.75,dt));
  if(lastFollowPos)lastFollowPos.copy(tmpV);else lastFollowPos=tmpV.clone()}

}


function animateObservatoryRender(dt,prevCamPos){



  if(following)controls.minDistance=Math.max(0.35,visRadius(following)*1.06);
  else controls.minDistance=2.5;
  controls.dampingFactor=1-Math.pow(0.94,Math.max(dt,0)*60); controls.update(); enforceBodyCollisions(prevCamPos);   updateLabels(); updateGlobeDem(); if(simulationSky)orientAppSky(simulationSky,camera.position); renderer.render(scene,camera)
}


var animateLaunchHousekeeping=function(){};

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

function visRadius(o){if(!o)return 3;var g=o.geometry;if(g&&g.parameters&&typeof g.parameters.radius==='number')return g.parameters.radius*(o.userData?.visRadiusFactor||1);return 3}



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

var launchCabinPass=function(){return false};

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

SURF.venus={name:'Venus',sky:0xd9a03c,fog:0xcf942f,fogFar:105,hemiSky:0xe8b95a,hemiGnd:0x3a2410,hemiI:1.0,sunCol:0xffe9b0,sunI:1.6,sunOp:0.35,sunYaw:0.6,sunPitch:0.6,sunSize:64,startYaw:1.2,seed:11,ground:{low:[0.16,0.11,0.07],mid:[0.28,0.19,0.11],high:[0.42,0.30,0.17],amp:4,freq:0.02},scatter:'rocks',rockCol:0x4a3423,
  sub:'The most hostile surface in the solar system: crushing, furnace-hot twilight under unbroken acid cloud. No Soviet Venera lander survived more than about two hours here.',
  facts:[['Gravity','8.9 m/s²'],['Temperature','465 °C — hot enough to melt lead, everywhere, always'],['Atmosphere','96.5% CO₂ · 92 bar — like standing 900 m under Earth’s ocean'],['Sky','Orange gloom — the Sun never breaks through']],
  dists:['The Sun: 108.2 million km away — nearer than from Earth, yet invisible: tens of kilometres of cloud and haze swallow it whole.','The pressure at your feet: 92 atmospheres. The Venera landers were built like bathyspheres to survive it.'],
  layers:['Upper haze — above 70 km','Cloud decks — 50–70 km: concentrated sulphuric acid','Below the clouds — pressure climbing past 90 bar, temperature past 400 °C','Touchdown — standing on Venus'],
  skyBodies:[]};
SURF.titan={name:'Titan',sky:0xcc8a3a,fog:0xc07f33,fogFar:150,hemiSky:0xd9a860,hemiGnd:0x4a3418,hemiI:0.85,sunCol:0xffd9a0,sunI:1.5,sunYaw:1.8,sunPitch:0.3,sunSize:8,startX:-28,startZ:15,startYaw:2.05,seed:14,ground:{low:[0.36,0.26,0.15],mid:[0.48,0.36,0.20],high:[0.62,0.52,0.36],amp:5,freq:0.017},scatter:'ice',
  sub:'Orange smog, water-ice bedrock hard as stone, and rain, rivers and lakes of liquid methane. From this surveyed site Saturn never rises — it sits on Titan’s far side from Saturn, the same anti-Saturn hemisphere Huygens came down on — so the sky holds only haze, the Sun and the stars.',
  facts:[['Gravity','1.35 m/s² — with wings strapped on, you could fly here'],['Temperature','−179 °C'],['Atmosphere','95% N₂ · 1.5 bar — thicker than Earth’s'],['Sky','Orange photochemical haze']],
  dists:['Saturn: 1,221,870 km away, ~5.5° wide — eleven times wider than our Moon looks from Earth — but it never rises from this site: this is Titan’s anti-Saturn hemisphere (the hemisphere Huygens landed on), so Saturn stays below your horizon. Fly toward it and you will meet it in space.','The Sun: 1.43 billion km (9.58 AU). Its disc is a mere 0.055° — sunlight here is 1% of Earth’s, a permanent deep twilight by human standards.'],
  layers:['Haze layers — out to ~600 km: thicker than Earth’s whole atmosphere','Stratosphere — orange smog made by sunlight breaking methane','Near the surface — 1.5 bar of nitrogen, denser than Earth air','Touchdown — standing on Titan'],
  skyBodies:[{tex:'saturn',size:70,yaw:0.9,pitch:0.42,label:'🪐 Saturn'}]};
SURF.europa={name:'Europa',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xa8c4de,hemiGnd:0x20242c,hemiI:0.55,sunCol:0xfff6e0,sunI:2.4,sunYaw:2.2,sunPitch:0.35,sunSize:9,startYaw:0.8,seed:19,ground:{low:[0.52,0.58,0.68],mid:[0.80,0.85,0.92],high:[1,1,1],amp:1.7,freq:0.03,crack:[0.55,0.36,0.22]},scatter:'ice',stars:true,
  sub:'A ball of cracked ice over a global saltwater ocean, standing in Pwyll crater — a young impact scar with bright rays. Jupiter rests on the horizon, twelve degrees of banded giant, half-risen: Europa is tidally locked, so Jupiter never sets and never climbs from here.',
  facts:[['Gravity','1.31 m/s²'],['Temperature','−160 °C mean'],['Atmosphere','Trace O₂ exosphere — effectively vacuum'],['Beneath you','A global ocean under ~15–25 km of ice']],
  facts:[['Gravity','1.31 m/s²'],['Temperature','−160 °C mean'],['Atmosphere','Trace O₂ exosphere — effectively vacuum'],['Beneath you','A global ocean under ~15–25 km of ice']],
  dists:['Jupiter: 671,034 km away, spanning ~12° — twenty-four full Moons side by side. From Pwyll it never rises above the horizon — a twelve-degree giant resting on the ice, and it never moves.','The Sun: 778.6 million km (5.2 AU), disc 0.1° — sunlight is 4% of Earth’s.'],
  layers:['Exosphere — a whisper of oxygen, sputtered from the ice','Radiation belts — Jupiter’s magnetosphere sandblasts this surface','Touchdown — standing on Europa'],
  skyBodies:[{tex:'jupiter',size:150,yaw:0.8,pitch:0.5,label:'Jupiter'}]};
SURF.enceladus={name:'Enceladus',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xbcd2e8,hemiGnd:0x232830,hemiI:0.55,sunCol:0xfff6e0,sunI:2.4,sunYaw:2.6,sunPitch:0.3,sunSize:8,startYaw:1.4,seed:23,ground:{low:[0.88,0.92,0.97],mid:[0.94,0.97,1.0],high:[1,1,1],amp:1.3,freq:0.028},scatter:'ice',stars:true,plumes:true,
  sub:'The whitest world known — fresh ice falling from its own geysers keeps it mirror-bright. Saturn occupies a huge swath of sky, and vents near the south pole spray an ocean into space.',
  facts:[['Gravity','0.113 m/s² — a 3 m/s jump stays airborne about a minute'],['Temperature','−201 °C mean'],['Atmosphere','None (local plume gas only)'],['Famous for','Ocean geysers feeding Saturn’s E ring']],
  dists:['Saturn: 237,948 km away, spanning ~28° — a wall of banded gold filling the sky.','The Sun: 1.43 billion km (9.58 AU) — sunlight at 1% strength.'],
  layers:['No atmosphere — straight down to the ice','The plume zone — geyser jets rise hundreds of kilometres','Touchdown — standing on Enceladus'],
  skyBodies:[{tex:'saturn',size:330,yaw:1.4,pitch:0.55,label:'🪐 Saturn'}]};
SURF.triton={name:'Triton',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xd8b8c4,hemiGnd:0x2a2026,hemiI:0.5,sunCol:0xffffff,sunI:2.2,sunYaw:2.9,sunPitch:0.8,sunSize:7,startYaw:0.7,seed:29,ground:{low:[0.38,0.26,0.24],mid:[0.66,0.50,0.46],high:[0.93,0.83,0.79],amp:2.6,freq:0.022},scatter:'ice',stars:true,
  sub:'Pink nitrogen frost on the coldest measured surface in the solar system. Neptune glows blue high in the sky; the Sun is a brilliant star that gives almost no warmth. Underfoot: the cantaloupe terrain, dimpled nitrogen ice mapped by Voyager 2.',
  facts:[['Gravity','0.78 m/s²'],['Temperature','−235 °C — coldest surface ever measured'],['Atmosphere','Thin N₂ · ~14 microbar (1.4 Pa, ~1/70,000 of Earth sea-level pressure)'],['Oddity','A captured Kuiper Belt world orbiting backwards']],
  dists:['Neptune: 354,760 km away, spanning ~8° of sky.','The Sun: 4.50 billion km (30.1 AU) — sunlight here is ~900× weaker than on Earth; noon feels like deep twilight.'],
  layers:['Thin nitrogen exosphere — barely an atmosphere at all','Nitrogen geyser zone — dark plumes stain the pink ice','Touchdown — standing on Triton'],
  skyBodies:[{tex:'neptune',size:100,yaw:0.7,pitch:0.48,label:'Neptune'}]};
SURF.pluto={name:'Pluto',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xcbb59a,hemiGnd:0x241c14,hemiI:0.5,sunCol:0xffffff,sunI:2.2,sunYaw:3.4,sunPitch:0.75,sunSize:6,startYaw:2.0,seed:31,ground:{low:[0.42,0.32,0.20],mid:[0.60,0.46,0.30],high:[0.80,0.70,0.54],amp:3.2,freq:0.02},scatter:'rocks',rockCol:0xa8845c,stars:true,
  sub:'A dim, rust-and-cream world of nitrogen glaciers. The Sun is a dazzling star, but its light here is roughly 1,600 times dimmer than noon on Earth — a deep twilight, still far brighter than full moonlight on Earth. Charon — half Pluto’s size — is locked face to face with Pluto, but from Sputnik Planitia it never rises: this glacier sits on Pluto’s far side from Charon, so Charon stays below your horizon.',
  facts:[['Gravity','0.62 m/s²'],['Temperature','−229 °C mean'],['Atmosphere','Thin N₂, CH₄, CO — freezes out as Pluto cools'],['Famous for','Sputnik Planitia, the heart-shaped glacier']],
  dists:['Charon: just 19,591 km away, 3.5° wide — seven times wider than our Moon from Earth — but it never rises from Sputnik Planitia: this site is on Pluto’s anti-Charon hemisphere, so Charon stays below the horizon here. It hangs fixed in the sky only on Pluto’s Charon-facing side. Fly toward it and you will meet it in space.','The Sun: 5.9 billion km (39.5 AU) — a point of light ~1,600× dimmer than from Earth.'],
  layers:['Seasonal nitrogen atmosphere — thin and freezing out','Above the heart glacier — Sputnik Planitia','Touchdown — standing on Pluto'],
  skyBodies:[{tex:'charon',size:45,yaw:2.0,pitch:0.55,label:'Charon'}]};
SURF.jupiter={name:'Jupiter',kind:'deck',sky:0xc8a165,fog:0xbb9257,fogFar:130,hemiSky:0xe8d5b5,hemiGnd:0x6a4a26,hemiI:1.0,sunCol:0xfff0d0,sunI:2.0,sunYaw:0.8,sunPitch:0.5,sunSize:9,startYaw:1.9,seed:37,ground:{low:[0.58,0.42,0.24],mid:[0.78,0.62,0.38],high:[0.94,0.86,0.68],amp:2.6,freq:0.008},scatter:null,
  sub:'There is no ground — anywhere, ever. You are holding station among the cloud tops at the 1-bar level; below you the hydrogen sky thickens for tens of thousands of kilometres until it becomes liquid metal.',
  facts:[['Gravity','24.8 m/s² at the cloud tops'],['Temperature','−110 °C at the cloud tops'],['Atmosphere','90% H₂ · 10% He — bottomless'],['Weather','The Great Red Spot: a storm wider than Earth, centuries old']],
  dists:['The Sun: 778.6 million km (5.2 AU), disc 0.1° — sunlight at 4% of Earth’s, yet the clouds shine cream and rust.','Below you: no surface at any depth. Pressure and temperature rise until hydrogen flows like liquid metal around a small rocky core.'],
  layers:['Upper atmosphere — hydrogen thinning toward space','Ammonia cirrus deck — the highest cloud layer','The 1-bar level — Earth-sea-level pressure, but nothing to stand on','Station-keeping in the clouds of Jupiter'],
  skyBodies:[]};
SURF.saturn={name:'Saturn',kind:'deck',sky:0xe7d8a8,fog:0xdcc794,fogFar:140,hemiSky:0xf5eeda,hemiGnd:0x8a744a,hemiI:1.0,sunCol:0xfff3d6,sunI:1.9,sunYaw:0.9,sunPitch:0.55,sunSize:7,startYaw:2.0,seed:41,ground:{low:[0.72,0.62,0.38],mid:[0.85,0.76,0.52],high:[0.96,0.90,0.72],amp:2.4,freq:0.008},scatter:null,
  sub:'Pale gold cloud tops under a thin bright line — the rings, seen edge-on from within the system, crossing the whole sky. Like Jupiter, Saturn has no surface: the clouds go down forever.',
  facts:[['Gravity','10.4 m/s² at the cloud tops'],['Temperature','−140 °C at the cloud tops'],['Atmosphere','96% H₂ · 3% He — bottomless'],['The rings','Spanning 280,000 km across, ~10 m thick in places — edge-on above you']],
  dists:['The Sun: 1.43 billion km (9.58 AU), disc 0.055° — sunlight at 1% of Earth’s.','The rings from here: you drift beneath their plane; they cross the sky as a hairline of light, and their shadows band the clouds.'],
  layers:['Upper atmosphere — hydrogen and helium','Ammonia cloud deck','The 1-bar level — drifting with the gold cloud tops','Station-keeping in the clouds of Saturn'],
  skyBodies:[]};
SURF.uranus={name:'Uranus',kind:'deck',sky:0x9fd8e8,fog:0x8fd0e0,fogFar:120,hemiSky:0xc4ecf5,hemiGnd:0x3a6a7a,hemiI:1.0,sunCol:0xffffff,sunI:1.8,sunYaw:1.0,sunPitch:0.5,sunSize:6,startYaw:2.1,seed:43,ground:{low:[0.45,0.75,0.85],mid:[0.60,0.85,0.92],high:[0.78,0.94,0.98],amp:2.0,freq:0.008},scatter:null,
  sub:'A nearly featureless pale-cyan haze — the coldest atmosphere of any planet, on a world tipped on its side, rolling around the Sun pole-first for 21 years at a time.',
  facts:[['Gravity','8.9 m/s² at the cloud tops'],['Temperature','−195 °C · coldest recorded −224 °C'],['Atmosphere','83% H₂ · 15% He · 2% CH₄ — the methane makes the cyan'],['Tilt','97.77° — it orbits on its side']],
  dists:['The Sun: 2.87 billion km (19.2 AU) — sunlight at 0.27% of Earth’s, a permanent icy twilight.'],
  layers:['Upper atmosphere — hydrogen and helium','Methane haze — the cyan veil','The 1-bar level — drifting in the coldest air of any planet','Station-keeping in the clouds of Uranus'],
  skyBodies:[]};
SURF.neptune={name:'Neptune',kind:'deck',sky:0x2f5fd0,fog:0x2a55b8,fogFar:130,hemiSky:0x7aa8f0,hemiGnd:0x16264a,hemiI:0.9,sunCol:0xffffff,sunI:1.9,sunYaw:1.1,sunPitch:0.5,sunSize:6,startYaw:2.2,seed:47,ground:{low:[0.10,0.22,0.55],mid:[0.16,0.35,0.80],high:[0.35,0.55,0.95],amp:2.6,freq:0.009,crack:[0.9,0.95,1.0]},scatter:null,
  sub:'Deep blue cloud tops streaked with white methane cirrus, in the fastest winds in the solar system — up to 2,100 km/h. The Sun is a brilliant star; its light here is a thousandth of Earth’s.',
  facts:[['Gravity','11.2 m/s² at the cloud tops'],['Temperature','−200 °C at the cloud tops'],['Atmosphere','80% H₂ · 19% He · 1% CH₄'],['Winds','Up to 2,100 km/h — the fastest known']],
  dists:['The Sun: 4.50 billion km (30.1 AU) — sunlight at ~0.1% of Earth’s; noon here is darker than Earth’s dusk.','Dark storms the size of Earth drift through these clouds for years.'],
  layers:['Upper atmosphere — hydrogen, helium, methane','Methane cirrus deck — the white streaks','The 1-bar level — riding the fastest winds known','Station-keeping in the clouds of Neptune'],
  skyBodies:[]};
SURF.mercury={name:'Mercury',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x9a938a,hemiGnd:0x1c1a17,hemiI:0.5,sunCol:0xffffff,sunI:3.2,sunYaw:0.5,sunPitch:0.42,sunSize:18,startYaw:1.3,seed:53,ground:{low:[0.26,0.25,0.24],mid:[0.42,0.40,0.38],high:[0.58,0.56,0.53],amp:3.0,freq:0.02},scatter:'rocks',rockCol:0x8a8580,stars:true,
  sub:'The closest world to the Sun: a cratered, iron-hearted rock whose sky stays black at noon — there is essentially no air to scatter the light — while the ground under the Sun bakes at 430 °C.',
  facts:[['Gravity','3.7 m/s²'],['Temperature','167 °C mean · 430 °C by day · −180 °C by night'],['Atmosphere','Trace exosphere (O₂, Na, K) — effectively vacuum'],['Sky','Black, day and night']],
  dists:['The Sun: 57.9 million km away (0.387 AU) — its disc spans ≈1.38° at mean distance, nearly three times wider than from Earth; sunlight averages ~6.7× Earth’s and reaches ~11× at perihelion.','A single solar day on Mercury — sunrise to sunrise — lasts 176 Earth days: two full Mercurian years.'],
  layers:['No atmosphere to cross — only a trace exosphere of stray atoms','Descending straight to the cratered surface','Touchdown — standing on Mercury'],
  skyBodies:[]};
SURF.ceres={name:'Ceres',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x9a938a,hemiGnd:0x1c1a17,hemiI:0.5,sunCol:0xffffff,sunI:2.6,sunYaw:0.5,sunPitch:0.45,sunSize:6,startYaw:1.3,seed:59,ground:{low:[0.30,0.27,0.23],mid:[0.45,0.41,0.36],high:[0.62,0.58,0.52],amp:3.0,freq:0.02},scatter:'rocks',rockCol:0x8a7f72,stars:true,
  sub:'Occator crater, Dawn terrain.',
  facts:[['Gravity','0.28 m/s²'],['Temperature','−105 °C mean'],['Atmosphere','Trace water vapour'],['Sky','Black']],
  dists:[],layers:['Touchdown — standing on Ceres'],skyBodies:[]}
;
Object.keys(SURF).forEach(function(k){SURF[k].id=k});








MOONS.forEach(function(mn,mi){
 var key=mn.n.toLowerCase(); if(SURF[key])return;
 var parent=planetRecs[mn.p]; if(!parent)return;
 var pc=new THREE.Color(mn.c), lum=0.2126*pc.r+0.7152*pc.g+0.0722*pc.b;
 var pDiam=parseFloat(String(parent.el.diam).replace(/[^0-9.]/g,''))||1000;
 var angDeg=2*Math.asin(Math.min(1,pDiam/2/mn.dist))*180/Math.PI;
 var pTex={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',pluto:'pluto'}[parent.el.id]||'moon';
 var sunDeg=0.533/Math.max(0.2,parent.el.a);
 SURF[key]={name:mn.n,id:key,generated:true,sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x8a93a5,hemiGnd:0x1a1c20,hemiI:0.5,sunCol:0xffffff,sunI:2.6,sunYaw:0.5,sunPitch:0.45,sunSize:Math.max(4,sunDeg*12.7),startYaw:1.4,seed:60+mi*7,
  ground:{low:[pc.r*0.42,pc.g*0.42,pc.b*0.42],mid:[pc.r*0.68,pc.g*0.68,pc.b*0.68],high:[Math.min(1,pc.r*0.68+0.3),Math.min(1,pc.g*0.68+0.3),Math.min(1,pc.b*0.68+0.3)],amp:2.8,freq:0.02},scatter:lum>0.72?'ice':'rocks',rockCol:mn.c,stars:true,
  sub:mn.f,
  facts:[['Gravity',(surfaceGravity(key)?surfaceGravity(key).toFixed(surfaceGravity(key)<0.1?4:3)+' m/s²':'Not modelled')],['Diameter',mn.d.toLocaleString('en-US')+' km'],['Parent planet',parent.el.name],['Orbital period',Math.abs(mn.per)+' days'+(mn.per<0?' (retrograde)':'')],['Distance from parent',mn.dist.toLocaleString('en-US')+' km']],
  dists:[parent.el.name+': '+mn.dist.toLocaleString('en-US')+' km away — from this surface it spans ≈'+angDeg.toFixed(2)+'° of sky.','The Sun: ≈'+(parent.el.a*149.6).toFixed(0)+' million km away ('+parent.el.a.toFixed(2)+' AU, via '+parent.el.name+'’s orbit) — its disc spans ≈'+sunDeg.toFixed(3)+'°.'],
  layers:['Descent — no substantial atmosphere here to slow the fall','Touchdown — standing on '+mn.n],
  skyBodies:[{tex:pTex,size:Math.max(3,Math.min(330,angDeg*12.7)),yaw:2.3,pitch:0.5,label:parent.el.name}]};
});


var REAL_TERRAIN={mercury:true,venus:true,earth:true,mars:true,moon:true,europa:true,mimas:true,enceladus:true,tethys:true,dione:true,rhea:true,titan:true,ceres:true,triton:true,pluto:true};

var REAL_TERRAIN_ORDER=['earth','moon','mars','mercury','venus','titan','enceladus','mimas','tethys','dione','rhea','ceres','europa','triton','pluto'];

var GLOBAL_DEM_FILE={earth:'earth-global',moon:'moon-global',mars:'mars-global'};
function hasRealTerrain(id){return !!REAL_TERRAIN[String(id||'').toLowerCase()];}
function hasGlobalDem(id){return !!GLOBAL_DEM_FILE[String(id||'').toLowerCase()];}
function canLandOn(id){var _id=String(id||'').toLowerCase();var b=window.UniverseRealism&&UniverseRealism.BODIES[_id];return !!(b&&b.landable&&SURF[_id]&&hasRealTerrain(_id));}




var FREE_LAND_SPOTS={
 earth:null,
 moon:[{id:'preset',name:'Apollo 11 site',lat:0.6741,lon:23.4731,preset:true},
  {id:'imbrium',name:'Mare Imbrium',lat:32.8,lon:-15.6},
  {id:'tycho',name:'Tycho crater',lat:-43.3,lon:-11.4},
  {id:'spa',name:'South Pole–Aitken basin',lat:-53,lon:169},
  {id:'aristarchus',name:'Aristarchus plateau',lat:23.7,lon:-47.4}],
 mars:[{id:'preset',name:'Jezero Crater',lat:18.4447,lon:77.4508,preset:true},
  {id:'olympus',name:'Olympus Mons',lat:18.65,lon:-133.8},
  {id:'valles',name:'Valles Marineris',lat:-13.5,lon:-65},
  {id:'gale',name:'Gale Crater floor',lat:-4.6,lon:137.4},
  {id:'hellas',name:'Hellas Basin',lat:-42.7,lon:70.5}]
};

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

var _earthLaunchObjectsStripped=true;








 g.userData.groundSeated=g.children.slice(syntheticStart).filter(function(o){return !o.userData.isSky;});
 g.userData.drift=drift;
 return g;
}





























var SURF_SITE={
 earth:{lat:28.6084,lon:-80.6043,note:'LC-39A, Kennedy Space Center'},
 moon:{lat:0.6741,lon:23.4731,note:'Apollo 11 landing site, Mare Tranquillitatis'},
 mars:{lat:18.4447,lon:77.4508,note:'Jezero Crater (Perseverance; MOLA DEM / HiRISE crop centre)'},
};

Object.assign(SURF_SITE,{
 mercury:{lat:0,lon:180,note:'equatorial terrain (MESSENGER DEM crop centre)'},
 venus:{lat:65,lon:3.3,note:'Maxwell Montes (Magellan DEM crop centre)'},
 titan:{lat:20,lon:180,note:'equatorial terrain (Cassini topography crop centre; anti-Saturn hemisphere, like the Huygens site — the DISR mosaic is reference imagery only, not this ground)'},
 europa:{lat:-25.2,lon:88.6,note:'Pwyll crater (USGS Galileo DTM)'},
 enceladus:{lat:-55,lon:0,note:'south-polar terrain (Cassini DEM crop centre)'},
 mimas:{lat:-1.4,lon:-111,note:'Herschel crater (SPC shape-model crop centre)'},
 tethys:{lat:32,lon:-129,note:'Odysseus crater (SPC shape-model crop centre)'},
 dione:{lat:0,lon:180,note:'equatorial terrain (SPC shape-model crop centre)'},
 rhea:{lat:0,lon:180,note:'equatorial terrain (SPC shape-model crop centre)'},
 triton:{lat:20,lon:32,note:'cantaloupe terrain (Schenk et al. 2021 merged DEM)'},
 pluto:{lat:20,lon:180,note:'Sputnik Planitia (approx)'},
 ceres:{lat:19.8,lon:238.8,note:'Occator crater (Dawn shape-model crop centre)'}
});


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

Object.assign(SURF_SPIN,{
 saturn:{w0:38.90,rate:810.7939024},
 uranus:{w0:203.81,rate:-501.1600928},
 neptune:{w0:249.978,rate:541.1397757},
 mercury:{w0:329.5988,rate:6.1385108},
 venus:{w0:160.2,rate:-1.4813688},
 ceres:{w0:170.309,rate:952.1532635},
 haumea:{w0:0,rate:2206.704},
 pluto:{w0:304.20,rate:56.3625225},
 makemake:{w0:0,rate:378.5058},
 eris:{w0:0,rate:22.8052},
 nereid:{w0:0,rate:745.213},
 phobos:{w0:35.18,rate:1128.84475928,sync:'mars'},
 deimos:{w0:79.41,rate:285.16188899,sync:'mars'},
 io:{w0:200.00,rate:203.4889538,sync:'jupiter'},
 europa:{w0:34.53,rate:101.3747235,sync:'jupiter'},
 ganymede:{w0:41.62,rate:50.3176081,sync:'jupiter'},
 callisto:{w0:260.36,rate:21.5710715,sync:'jupiter'},
 amalthea:{w0:236.21,rate:722.6314560,sync:'jupiter'},
 mimas:{w0:342.11,rate:381.9945550,sync:'saturn'},
 enceladus:{w0:1.82,rate:262.7318996,sync:'saturn'},
 tethys:{w0:8.18,rate:190.6979085,sync:'saturn'},
 dione:{w0:356.87,rate:131.5349316,sync:'saturn'},
 rhea:{w0:232.38,rate:79.6900478,sync:'saturn'},
 titan:{w0:188.66,rate:22.5769768,sync:'saturn'},
 iapetus:{w0:352.50,rate:4.5379572,sync:'saturn'},
 miranda:{w0:31.38,rate:-254.6906892,sync:'uranus'},
 ariel:{w0:157.12,rate:-142.8356681,sync:'uranus'},
 umbriel:{w0:108.98,rate:-86.8688923,sync:'uranus'},
 titania:{w0:78.64,rate:-41.3514316,sync:'uranus'},
 oberon:{w0:7.59,rate:-26.7394932,sync:'uranus'},
 triton:{w0:299.29,rate:-61.2572637,sync:'neptune'},
 proteus:{w0:96.26,rate:320.7654228,sync:'neptune'},
 charon:{w0:124.20,rate:56.3625225,sync:'pluto'}
});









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


var launchTrueAltM=function(){return 0};var updateLaunchAltSky=function(){};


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

function buildSurfaceSights(cfg){

 var sg=document.getElementById('surfSights'); if(!sg)return;   sg.innerHTML='';
 var mkSight=function(label,yaw,pitch){var b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=label; b.onclick=function(){surfYawT=yaw; surfPitchT=pitch}; sg.appendChild(b)};
 var _skyTgt={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',charon:'charon',pluto:'pluto'};
 function _skyAA(target){try{var d=surfBodyDir(cfg.id,target,S.clock.simMs);if(!d)return null;return surfAltAz(cfg.id,S.clock.simMs,d)}catch(e){return null}}
 var _sunAA=_skyAA('sun');
 if(_sunAA){if(_sunAA.altDeg>-0.005)mkSight('☀ The Sun',-_sunAA.az,_sunAA.alt);}
 else mkSight('☀ The Sun',cfg.sunYaw,cfg.sunPitch);
 (cfg.skyBodies||[]).forEach(function(b){
  var tgt=_skyTgt[b.tex]||null;
  if(b.tex==='moon')tgt=(cfg.id==='mars')?'phobos':(cfg.id==='earth'?'moon':null);
  var aa=tgt?_skyAA(tgt):null;
  if(aa&&aa.altDeg<=-0.005)return;
  if(aa)mkSight(b.label,-aa.az,aa.alt); else mkSight(b.label,b.yaw,b.pitch)});
 if(!cfg.customTerrain){
  if(cfg.id==='earth'&&typeof isSimulationEntry==='function'&&isSimulationEntry()){mkSight('🚀 Falcon 9 at LC-39A'  ,Math.atan2(-EARTH_PAD.x,-EARTH_PAD.z),0.16); mkSight('🎯 Landing Zone',Math.atan2(-EARTH_LZ.x,-EARTH_LZ.z),0.05)}
  if(cfg.id==='mars'){mkSight('🤖 Perseverance',Math.atan2(-15,11),0.02); mkSight('🤖 Curiosity',Math.atan2(24,-18),0.02)}
  if(cfg.id==='moon'){mkSight('🛬 The lander',Math.atan2(-13,-9),0.02)}
  if(cfg.id==='titan'){mkSight('🛰 Huygens probe',Math.atan2(72,-38),0.02)}
 }
 mkSight('— The horizon',surfYawT,0.0);
}
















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


function prepExitFlight(reg){
 if(!reg||!reg.ud||!reg.ud.obj)return;
 getWorldPosition98(reg.ud.obj,tmpV);
 controls.target.copy(tmpV);
 if(!solidBodies)buildSolidBodies();
 var r=0;
 for(var i=0;i<solidBodies.length;i++){if(solidBodies[i].name.toLowerCase()===reg.ud.name.toLowerCase()){r=solidBodies[i].r;break;}}
 if(!(r>0))r=visRadius(reg.ud.obj);
 var trig=Math.max(r*1.30,0.40)*1.05,off=camera.position.clone().sub(tmpV);
 if(off.lengthSq()<1e-8)off.set(0,1,0);
 if(off.length()<trig)camera.position.copy(tmpV).addScaledVector(off.normalize(),trig);
}

function restoreSurfMode(){if(S.view.mode==='surface'||S.view.mode==='launch'){S.view.mode=isSimulationEntry()?'launch':(surfReturnMode||'solar');document.querySelectorAll('.mode-btn').forEach(function(b){var _on=b.dataset.mode===S.view.mode;b.classList.toggle('active',_on);b.setAttribute('aria-pressed',_on?'true':'false')});if(typeof syncModesLabel==='function')syncModesLabel();}}
function exitSurface(opts){
 if(!S.view.surfaceActive||exitingSurface)return;





 if(opts&&opts.continuous&&!S.flight.launchActive&&!isSimulationEntry()&&canLandOn(S.view.currentSurf.id)){


  var cfgC=S.view.currentSurf;
  var pickedC=lastPickedOrbitKm[cfgC.id]||(typeof destState!=='undefined'&&destState.orbitKm)||UniverseRealism.orbitBounds(cfgC.id).defaultKm;
  skyReturnAll();
  S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;
  document.body.classList.remove('surfacing','surf-open','entering');
  controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;restoreSurfMode();simLocationId=cfgC.id;
  enterOrbit(cfgC.id,makeOrbitState(cfgC.id,pickedC).distanceKm,0);
  return;
 }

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


var diveTmp=new THREE.Vector3();
var solidBodies=null;
function buildSolidBodies(){
 solidBodies=[{obj:sun,r:6,name:'Sun'}];
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id]; solidBodies.push({obj:rec.mesh,r:visRadius(rec.mesh),name:rec.el.name})});
 moonRecs.forEach(function(mr){solidBodies.push({obj:mr.mesh,r:visRadius(mr.mesh),name:mr.mn.n})});


 if(halleyMesh)solidBodies.push({obj:halleyMesh,r:0.42,name:"Halley's Comet"});
}
function enforceBodyCollisions(prevPos){
 if(!solidBodies)buildSolidBodies();

 if(!enforceBodyCollisions._pool)enforceBodyCollisions._pool=solidBodies.map(function(b){return{center:[0,0,0],radius:b.r*1.04,name:b.name};});
 var spheres=enforceBodyCollisions._pool;
 for(var _si=0;_si<solidBodies.length;_si++){getWorldPosition98(solidBodies[_si].obj,diveTmp);var _sp=spheres[_si];_sp.center[0]=diveTmp.x;_sp.center[1]=diveTmp.y;_sp.center[2]=diveTmp.z;_sp.radius=solidBodies[_si].r*1.04;}
 var prev=enforceBodyCollisions._prev||(enforceBodyCollisions._prev=[0,0,0]);
 var next=enforceBodyCollisions._next||(enforceBodyCollisions._next=[0,0,0]);
 var _pp=prevPos||camera.position;prev[0]=_pp.x;prev[1]=_pp.y;prev[2]=_pp.z;
 next[0]=camera.position.x;next[1]=camera.position.y;next[2]=camera.position.z;
 if(window.UniverseRealism){
  var resolved=UniverseRealism.resolveSegmentCollision(prev,next,spheres);
  camera.position.set(resolved.position[0],resolved.position[1],resolved.position[2]);
 }else{
  spheres.forEach(function(b){
   var c=new THREE.Vector3(b.center[0],b.center[1],b.center[2]);
   var d=camera.position.distanceTo(c);
   if(d<b.radius){var dir=camera.position.clone().sub(c);if(dir.lengthSq()<1e-8)dir.set(0,1,0);
    camera.position.copy(c).addScaledVector(dir.normalize(),b.radius)}});
 }
}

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








var destinationCraftCameraKind=function(){return null};var destinationCraftCameraControl=function(){return null};var syncDestinationStopAliases=function(){};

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

function observerExactKm(from){
 if(S.view.destinationView&&S.view.destinationView.observerKm&&(S.view.destinationView.id===from||S.flight.simOrbit||observerTransit))return S.view.destinationView.observerKm.slice();
 var c=bodyPositionKm(from);if(!c)return null;
 var r=(S.flight.simOrbit&&S.flight.simOrbit.id===from)?S.flight.simOrbit.orbitKm:(lastPickedOrbitKm[from]||UniverseRealism.orbitBounds(from).defaultKm);
 var dir=new THREE.Vector3(...c).negate();if(dir.lengthSq()<.1)dir.set(1,.4,.2);dir.normalize();
 return c.map((v,i)=>v+dir.toArray()[i]*r);
}

function surfaceGravity(id){
 var p=window.UniverseObserver?UniverseObserver.gravity(id,0):window.UniversePhysics?UniversePhysics.gravity(id,0):null;
 if(p)return p;
 var b=window.UniverseRealism&&UniverseRealism.BODIES[id];
 return b?b.gravity:null;
}























































var ECC_FALLBACK={
 phobos:[9379.2292,0.01482891,25.857437,84.345414,321.985706,242.578691,1128.84475928,-0.4390243,0.8734489,0.445868,-0.055786,0.893359],
 deimos:[23458.2873,0.00037934,24.086943,81.707938,40.269581,0.605859,285.16188899,-0.01954447,0.03992997,0.413199,-0.037287,0.909877],
 io:[422036.7313,0.00462181,2.235046,338.297891,328.598427,43.931291,203.4889538,-0.1835638,-0.5496811,-0.014599,-0.035806,0.999252],
 europa:[671321.6274,0.00892625,2.048967,326.34618,151.789948,207.609671,101.3747235,-0.03590509,-0.7106368,-0.014573,-0.035741,0.999255],
 ganymede:[1070480.0113,0.00275419,2.34508,339.015029,349.28791,254.815034,50.3176081,-0.008733613,-0.1219146,-0.014305,-0.035085,0.999282],
 callisto:[1882583.9748,0.00725184,1.952267,336.774545,33.54271,81.836399,21.5710715,-0.002175403,0.003933257,-0.014602,-0.035813,0.999252],
 amalthea:[181996.7671,0.00636431,2.535706,342.565257,133.053494,18.918572,722.631456,-2.505669,5.017873,-0.014602,-0.035813,0.999252],
 mimas:[186006.1028,0.0175001,29.516907,168.308572,271.225795,224.40698,381.994555,-0.9994347,2.007166,0.085479,0.462441,0.88252],
 enceladus:[238413.02,0.00393602,28.046424,169.542238,211.164411,253.267344,262.7318996,-0.4231978,0.7587082,0.085478,0.462439,0.882521],
 tethys:[294971.6485,0.00117182,28.526984,171.597725,94.851334,4.512343,190.6979085,-0.1981685,0.3888946,0.085477,0.462433,0.882524],
 dione:[377652.7751,0.00205462,28.026922,169.557448,266.125285,261.708579,131.5349316,-0.08140828,0.1707428,0.085474,0.462414,0.882535],
 rhea:[527233.5477,0.00087858,28.284233,169.942345,148.808377,280.532996,79.6900478,-0.02884268,0.05090342,0.085451,0.462294,0.8826],
 titan:[1221950.7182,0.02879602,27.704,169.081497,178.60304,21.201275,22.5769768,-0.001373233,0.002963605,0.083673,0.452674,0.887742],
 iapetus:[3563996.5134,0.02967516,16.967825,138.866513,233.046904,42.644929,4.5379572,-0.0002036075,0.0003867123,0.012831,0.069417,0.997505],
 miranda:[129871.24,0.00157648,97.568906,163.183803,63.431462,331.105099,254.6906892,-0.05542614,0.1105793,0.212,0.967989,-0.134364],
 ariel:[190949.0121,0.00044812,97.719099,167.666137,252.226682,33.453171,142.8356681,-0.03093367,0.02566833,0.211999,0.967988,-0.13437],
 umbriel:[266007.0077,0.00348236,97.715487,167.725659,71.333657,242.764149,86.8688923,-0.007945532,0.008043773,0.211998,0.967984,-0.134402],
 titania:[436299.3255,0.00087117,97.761693,167.644251,256.288784,352.889959,41.3514316,0.01940286,0.001422259,0.211986,0.967928,-0.134825],
 oberon:[583663.4325,0.0021796,97.905825,167.707688,219.638631,87.299068,26.7394932,-0.002909918,0.0005125752,0.211941,0.96772,-0.136378],
 proteus:[117649.677,0.00048319,29.044262,48.733039,37.077024,97.804144,320.7654228,-0.08697259,0.1635613,0.365494,-0.320128,0.874032],
 triton:[354693.7179,0.00016969,129.118872,222.939336,34.257423,138.396279,61.2572637,0.001433315,0.002464174,0.355821,-0.306757,0.882775],
 nereid:[5515878.3433,0.74614159,5.021063,319.212503,296.824143,13.974866,360/360.133039,-0.00004056509,0.00008060379,0.004048,-0.003489,0.999986],
 charon:[19594.7108,0.00019218,112.887761,227.393098,158.342325,132.892099,56.3625225,0,0,-0.677968,0.624498,-0.387766]};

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

function buildRealismBar(cfg){
 var host=document.getElementById('surfPlaces');if(!host)return;host.innerHTML='';
 var R=window.UniverseRealism;if(!R)return;
 simLocationId=cfg.id;
 var targets=[{id:'sun'}];
 (cfg.skyBodies||[]).forEach(function(b){
  var id=b.targetId||{earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',charon:'charon',pluto:'pluto'}[b.tex];
  if(id&&R.BODIES[id]&&id!==cfg.id)targets.push({id:id});});
 if(cfg.id==='earth')targets.push({id:'moon'});
 if(cfg.id==='moon')targets.push({id:'earth'});
 var parent=R.BODIES[cfg.id]&&R.BODIES[cfg.id].parent;
 if(parent&&parent!=='sun'&&parent!==cfg.id)targets.push({id:parent});
 var seen={};
 targets.forEach(function(t){if(seen[t.id]||t.id===cfg.id||!R.BODIES[t.id])return;seen[t.id]=1;
  var b=document.createElement('button');b.type='button';b.className='chip';
  var sep=currentSeparation(cfg.id,t.id);
  b.textContent='→ '+R.BODIES[t.id].name+(sep.km?' · '+fmtKm(sep.km):'');
  b.title='Travel to '+R.BODIES[t.id].name+' — '+sep.source+', no teleport';
  b.onclick=function(){startRealTravel(cfg.id,t.id)};host.appendChild(b)});







 if(hasGlobalDem(cfg.id)){
  if(!FREE_LAND_SPOTS.earth&&R.PLACES){FREE_LAND_SPOTS.earth=R.PLACES.map(function(p){return {id:p.id,name:p.name,lat:p.lat,lon:p.lon,preset:p.id==='ksc'}});}
  var spots=FREE_LAND_SPOTS[cfg.id]||[];
  spots.forEach(function(p){var b=document.createElement('button');b.type='button';b.className='chip';
   b.textContent=(p.preset?'⌂ ':'📍 ')+p.name.split(',')[0];b.title=(p.preset?'Return to the preset site — ':'Land at ')+p.name+' ('+p.lat+', '+p.lon+')';
   b.onclick=function(){landAtPlace(p,cfg.id)};host.appendChild(b)});
  var lat=document.createElement('input');lat.type='number';lat.placeholder='lat';lat.style.width='64px';lat.setAttribute('aria-label','Latitude');lat.step='any';
  var lon=document.createElement('input');lon.type='number';lon.placeholder='lon';lon.style.width='64px';lon.setAttribute('aria-label','Longitude');lon.step='any';
  var go=document.createElement('button');go.type='button';go.className='chip';go.textContent='📍 Go';
  go.onclick=function(){var la=parseFloat(lat.value),lo=parseFloat(lon.value);
   if(isFinite(la)&&isFinite(lo))landAtPlace({id:'custom',name:la.toFixed(2)+'°, '+lo.toFixed(2)+'°',lat:Math.max(-90,Math.min(90,la)),lon:((lo+540)%360)-180},cfg.id)};
  host.appendChild(lat);host.appendChild(lon);host.appendChild(go);
 }
}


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

var lastCockpitObservation=0,lastCockpitFlight=null;


var waitHeavyWindow=async function(){};var heavyHeartbeat=function(){return null};var releaseHeavyWindow=function(){};var prepareCleanDragon=async function(){throw new Error('Capsule is Simulation-only')};var prepareDragonX=prepareCleanDragon;var ensureCapsuleChase=function(){};var ensureDestinationLander=function(){return null};var compileDragonXForDestination=function(){return false};var compileVehicleForDestination=compileDragonXForDestination;var vehicleDestinationCompile={'dragon-x':{state:'idle',objects:0},lander:{state:'idle',objects:0}};var destinationDepthProxies=[],destinationDepthKeys=new Set();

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






void 0;

 if(cached){cached.lastUsed=performance.now();if(cached.adoptedBody&&cached.bodyWrapper&&!skyBorrowedHas(cached.mesh)){worldAdd(cached.mesh,'destination');  cached.baseGeometry=cached.bodyWrapper.baseGeometry||cached.baseGeometry;cached.baseMaterial=cached.bodyWrapper.baseMaterial||cached.baseMaterial;}maybePruneDestinationCaches(cached.lastUsed);return cached;}











void 0;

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

void 0;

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

var canonicalBodyOmega=function(){return [0,0,0]};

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







var destinationPrebuilt=new Set(),destinationPrebuildAttempts=0;var destinationPrecompileReport=function(){return{}};var prebuildDestinationAtPadIdle=function(){return false};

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


var _refCand=[],_refCandSlots=[];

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

var poseDestinationVehicle=function(){return true};


var destinationCabinCamera=function(){return false};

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

var _destinationQaCaptureStripped=true;


var _destOpener=null;
function closeDestinationPicker(){var _p=document.getElementById('destPicker');if(!_p)return;var _wasOpen=!_p.hidden;_p.hidden=true;if(_wasOpen&&_destOpener&&document.contains(_destOpener)&&_p.contains(document.activeElement))_destOpener.focus({preventScroll:true});_destOpener=null;}
function updateDestinationFooter(){
 var R=window.UniverseRealism,b=R.BODIES[destState.to];
 var sel=document.getElementById('destSelected'),landBtn=document.getElementById('destLandMode'),
  orbitBtn=document.getElementById('destOrbitMode'),wrap=document.getElementById('destOrbitWrap'),
  go=document.getElementById('destGo'),read=document.getElementById('destOrbitReadout');
 if(!sel||!landBtn||!orbitBtn||!wrap||!go||!read)return;
 if(!b){sel.textContent='Pick a destination';go.disabled=true;return}
 var sep=currentSeparation(destState.from,destState.to);
 sel.textContent=b.name+' · '+fmtKm(sep.km);
 var canLand=canLandOn(b.id),canDeck=false;
 landBtn.disabled=!(canLand||canDeck);
 landBtn.textContent='🌍 Land';
 if(!(canLand||canDeck))destState.mode='orbit';
 landBtn.setAttribute('aria-pressed',destState.mode==='land'?'true':'false');
 orbitBtn.setAttribute('aria-pressed',destState.mode==='orbit'?'true':'false');



 var where=document.getElementById('destLandWhere');
 if(where){var showWhere=destState.mode==='land'&&hasGlobalDem(destState.to);where.style.display=showWhere?'flex':'none';
  if(showWhere){var _la=parseFloat(document.getElementById('destLat')?.value),_lo=parseFloat(document.getElementById('destLon')?.value);
   destState.lat=isFinite(_la)?_la:null;destState.lon=isFinite(_lo)?_lo:null;}
  else{destState.lat=null;destState.lon=null;}}
 wrap.style.display=destState.mode==='orbit'?'flex':'none';
 if(destState.mode==='orbit'){
  var state=makeOrbitState(b.id,destState.orbitKm);
  destState.orbitKm=state.distanceKm;
  syncOrbitInputs(document.getElementById('destOrbitRange'),document.getElementById('destOrbitNum'),state);
  read.textContent=orbitReadoutText(b.id,state);
 }else read.textContent='';

 var _tm=document.getElementById('destTravelMode');
 if(_tm){_tm.hidden=!isObservation();
  document.getElementById('destFlyMode')?.setAttribute('aria-pressed',destState.travel!=='teleport'?'true':'false');
  document.getElementById('destTeleportMode')?.setAttribute('aria-pressed',destState.travel==='teleport'?'true':'false');}
 go.disabled=destState.from===destState.to;
 go.textContent=isObservation()?(destState.travel==='teleport'?'⚡ Teleport':'🚀 Fly there'):'→ Go';
}





function openDestinationPicker(from){
 if(typeof S.flight.physicalTransfer!=='undefined'&&S.flight.physicalTransfer?.state.propulsion&&!S.flight.physicalTransfer.stop)return openSimDestinationChooser();
 if(window.__UNIVERSE_ENTRY_LOCK==='simulation')return false;
 if(!document.getElementById('destPicker'))return false;
 var R=window.UniverseRealism;if(!R)return;
 destState.from=from||simLocationId||(S.view.currentSurf&&S.view.currentSurf.id)||'earth';
 if(!destState.to||destState.to===destState.from)destState.to=destState.from==='moon'?'earth':'moon';
 var picker=document.getElementById('destPicker'),list=document.getElementById('destList');
 if(!list)return false;
 var _df=document.getElementById('destFrom'); if(_df)_df.textContent=(R.BODIES[destState.from]?R.BODIES[destState.from].name:destState.from)+' →';
 list.innerHTML='';
 var groups=R.destinations(),labels={moons:'🌙 Moons',planets:'🪐 Planets',other:'🛰 Other objects'};
 ['moons','planets','other'].forEach(function(group){
  var h=document.createElement('h4');h.textContent=labels[group];list.appendChild(h);
  groups[group].forEach(function(b){
   if(b.id===destState.from)return;
   var sep=currentSeparation(destState.from,b.id);
   var btn=document.createElement('button');btn.type='button';btn.className='dest-item';
   btn.dataset.dest=b.id; btn.setAttribute('aria-pressed',destState.to===b.id?'true':'false');
   var parent=b.parent&&R.BODIES[b.parent]?R.BODIES[b.parent].name:'';
   var badge=canLandOn(b.id)?'LAND':'ORBIT';
   btn.innerHTML='<span><b></b><small></small></span><span class="dest-badge"></span>';
   btn.querySelector('b').textContent=b.name;
   btn.querySelector('small').textContent=fmtKm(sep.km);
   btn.querySelector('.dest-badge').textContent=badge;
   btn.onclick=function(){
    destState.to=b.id;
    destState.mode=canLandOn(b.id)?'land':'orbit';
    destState.orbitKm=R.orbitBounds(b.id).defaultKm;
    destState.lat=null;destState.lon=null;
    var _dla=document.getElementById('destLat'),_dlo=document.getElementById('destLon');
    if(_dla)_dla.value='';if(_dlo)_dlo.value='';
    list.querySelectorAll('.dest-item').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.dest===b.id?'true':'false')});
    updateDestinationFooter();
   };
   list.appendChild(btn);
  });
 });
 var b=R.BODIES[destState.to];
 destState.mode=(b&&canLandOn(b.id))?'land':'orbit';
 if(destState.orbitKm==null&&b)destState.orbitKm=R.orbitBounds(b.id).defaultKm;
 _destOpener=document.activeElement&&document.activeElement!==document.body?document.activeElement:null;
 picker.hidden=false;
 updateDestinationFooter();
 var _dc=document.getElementById('destClose');if(_dc)_dc.focus({preventScroll:true});
}


var bindCabinView=function(){return null};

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



















var PT_FAST=null;





var physicalGuidanceLabel=function(){return '' };








var openSimDestinationChooser=function(){return false};


var startPhysicalTransfer=function(){return false};






function observationTeleportSurface(id,site){


 if(!canLandOn(id))return false;
 site=site||observationSite(id);
 S.flight.simOrbit=null;S.flight.physicalTransfer=null;observerTransit=null;clearTravelStep();
 document.getElementById('travelOv')&&(document.getElementById('travelOv').hidden=true);
 document.getElementById('orbitCtl')&&(document.getElementById('orbitCtl').hidden=true);
 document.getElementById('physicalViewCtl')&&(document.getElementById('physicalViewCtl').hidden=true);
 controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;restoreSurfMode();simLocationId=id;
 enterAtmosphere(UniverseRealism.BODIES[id].name,{lat:site.lat,lon:site.lon,name:site.note});
 return true;
}
function observationTeleport(to,opts){
 try{anticipateTransition('observation-teleport');}catch(e){}



 opts=opts||{};var R=window.UniverseRealism;
 if(!R||!R.BODIES[to])return false;
 closeDestinationPicker();
 if(S.view.surfaceActive){skyReturnAll();S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open','entering');restoreSurfMode();}
 if(opts.mode==='land'&&canLandOn(to)){
  var site=(isFinite(opts.lat)&&isFinite(opts.lon))?{lat:opts.lat,lon:opts.lon,note:'chosen coordinates'}:null;
  return observationTeleportSurface(to,site);
 }
 S.flight.simOrbit=null;S.flight.physicalTransfer=null;observerTransit=null;simLocationId=to;
 enterOrbit(to,isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm,0);
 return true;
}
function observationLand(id){
 if(!canLandOn(id))return false;
 if(S.flight.simOrbit&&S.flight.simOrbit.id===id)return observationTeleportSurface(id);
 return startObserverTransit(simLocationId===id?'earth':simLocationId,id,{mode:'land',orbitKm:UniverseRealism.orbitBounds(id).defaultKm});
}



function startObserverTransit(from,to,opts){ if(window.__UNIVERSE_ENTRY_LOCK==='simulation')return false;observerCam={yaw:0,pitch:0,zoom:1};
 try{anticipateTransition('observation-fly');}catch(e){}
 opts=opts||{};var R=window.UniverseRealism,O=window.UniverseObservation;
 if(!R||!O||!R.BODIES[to]||from===to)return false;
 closeDestinationPicker();
 var mode=opts.mode||'orbit';
 var orbitKm=makeOrbitState(to,isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm).distanceKm;
 var startKm=observerExactKm(from);if(!startKm)return false;
 var sourceCenter=bodyPositionKm(from),targetStart=bodyPositionKm(to);if(!targetStart)return false;
 var distKm=Math.hypot(...startKm.map((v,i)=>v-targetStart[i]));
 var durMs=Math.max(12000,Math.min(45000,9000+5200*Math.log10(Math.max(10,distKm))));




 var simDurMs=S.clock.paused?0:durMs*S.clock.speed*S.clock.dirSign;
 var arrivalDir=new THREE.Vector3(...startKm.map((v,i)=>v-targetStart[i]));
 if(arrivalDir.lengthSq()<.1)arrivalDir.set(1,.35,.3);arrivalDir.normalize();
 var intercept=O.predictiveIntercept({startKm:startKm,epochMs:S.clock.simMs,durationMs:simDurMs,
  targetAt:function(ms){return bodyPositionKm(to,ms)},
  arrivalOffsetKm:arrivalDir.toArray().map(v=>v*orbitKm)});
 var plan={startKm:startKm,arrivalKm:intercept.arrivalKm,sourceCenterKm:sourceCenter,
  targetCenterArrivalKm:intercept.targetAtArrivalKm,liftKm:Math.max(orbitKm,distKm*.08)};
 var path=O.createTransitPlan(plan);
 if(S.view.surfaceActive){skyReturnAll();S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open','entering');restoreSurfMode();}
 S.flight.simOrbit=null;S.flight.physicalTransfer=null;simLocationId=from;
 observerTransit={from:from,to:to,mode:mode,orbitKm:orbitKm,lat:isFinite(opts.lat)?opts.lat:null,lon:isFinite(opts.lon)?opts.lon:null,startKm:startKm.slice(),
  arrivalKm:intercept.arrivalKm.slice(),targetStartKm:targetStart.slice(),
  targetArrivalKm:intercept.targetAtArrivalKm.slice(),targetMovedKm:intercept.targetMovedKm,



  maxDeviationKm:path.maxDeviationKm||0,elapsedMs:0,lastNow:performance.now(),durMs:durMs,progress:0,observerKm:startKm.slice()};
 var ov=document.getElementById('travelOv'),txt=document.getElementById('travelTxt');
 ov&&(ov.hidden=false);document.getElementById('orbitCtl')&&(document.getElementById('orbitCtl').hidden=true);document.getElementById('physicalViewCtl')&&(document.getElementById('physicalViewCtl').hidden=true);
 clearTravelStep();
 var step=function(now){
  var tr=observerTransit;if(!tr)return;
  var _credit=window.UniverseAnticipate?UniverseAnticipate.frameCredit(now-tr.lastNow):{creditMs:Math.min(Math.max(0,now-tr.lastNow),100)};
  tr.lastNow=now;if(!S.clock.paused)tr.elapsedMs+=_credit.creditMs;
  var k=Math.min(1,tr.elapsedMs/tr.durMs),e=k*k*(3-2*k);
  var pos=O.transitPoint(path,e);tr.observerKm=pos.slice();tr.progress=k;
  var center=bodyPositionKm(to),off=pos.map((v,i)=>v-center[i]),range=Math.hypot(...off);
  setDestinationView(to,range,off,pos);
  var moved=Math.hypot(...center.map((v,i)=>v-tr.targetStartKm[i]));
  var _t='→ '+R.BODIES[to].name+' · '+fmtKm(range)+' · '+Math.round(k*100)+'% · destination moved '+fmtKm(moved)+' since departure';
  if(txt&&txt._txt!==_t){txt._txt=_t;txt.textContent=_t}
  if(k<1){queueTravelStep(step);return}
  var done=observerTransit;observerTransit=null;simLocationId=to;
  if(done.mode==='land'&&canLandOn(to)){
   var site=(isFinite(done.lat)&&isFinite(done.lon))?{lat:done.lat,lon:done.lon,note:'chosen coordinates'}:observationSite(to);
   observationTeleportSurface(to,site);return;
  }
  enterOrbit(to,done.orbitKm,0);
 };
 queueTravelStep(step);
 return true;
}
window.UniverseObservationReport=function(){
 return {chosen:window.UniverseEntry?UniverseEntry.chosen:null,speed:S.clock.speed,simMs:S.clock.simMs,
  observerKm:S.view.destinationView?S.view.destinationView.observerKm:null,viewId:S.view.destinationView?S.view.destinationView.id:null,
  rangeKm:S.view.destinationView?S.view.destinationView.rangeKm:null,offset:S.view.destinationView?S.view.destinationView.offset:null,
  simOrbit:S.flight.simOrbit?{id:S.flight.simOrbit.id,orbitKm:S.flight.simOrbit.orbitKm,angle:S.flight.simOrbit.angle}:null,
  preview:null,
  transit:observerTransit?{from:observerTransit.from,to:observerTransit.to,progress:observerTransit.progress,
   startKm:observerTransit.startKm,arrivalKm:observerTransit.arrivalKm,observerKm:observerTransit.observerKm,
   targetMovedKm:observerTransit.targetMovedKm,maxDeviationKm:observerTransit.maxDeviationKm}:null,
  earthSpin:planetRecs.earth?planetRecs.earth.mesh.rotation.y:null,
  earthKm:bodyPositionKm('earth'),moonKm:bodyPositionKm('moon')};
};



function startRealTravel(from,to,opts){
 observerCam={yaw:0,pitch:0,zoom:1};
 opts=opts||{};
 var R=window.UniverseRealism;if(!R||!R.BODIES[from]||!R.BODIES[to]||from===to)return;
 closeDestinationPicker();
 var target=R.BODIES[to];
 var mode=opts.mode||(canLandOn(to)?'land':'orbit');
 var orbitKm=isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm;
 var sep=currentSeparation(from,to);
 var arrival=mode==='orbit'?makeOrbitState(to,orbitKm).distanceKm:target.radiusKm+400;
 var plan=R.travelPlan(from,to,1,{distanceKm:sep.km,arrivalDistanceKm:arrival,source:sep.source});
 if(!plan)return;
 S.flight.simOrbit=null;simLocationId=from;


 if(S.view.surfaceActive){skyReturnAll();S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open','entering');restoreSurfMode();}
 var departure=bodyPositionKm(from),arrivalCenter=bodyPositionKm(to),approach=departure&&arrivalCenter?departure.map((v,i)=>v-arrivalCenter[i]):[1,0,0];
 setDestinationView(to,sep.km,approach);
 var ov=document.getElementById('travelOv'),txt=document.getElementById('travelTxt');
 ov&&(ov.hidden=false);
 var ctl=document.getElementById('orbitCtl');
 if(ctl)ctl.hidden=mode!=='orbit';
 if(mode==='orbit'){
  const _odl3=document.getElementById('orbitDistLabel');if(_odl3)_odl3.textContent='↔';
  const _ol3=document.getElementById('orbitLand');if(_ol3)_ol3.hidden=true;
  var st0=makeOrbitState(to,orbitKm);
  syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),st0);
  (document.getElementById('orbitReadout')||{}).textContent=orbitReadoutText(to,st0);
 }
 var phase0=(sep.fromPos&&sep.toPos)?R.phaseAngleDeg(sep.fromPos,sep.toPos,[0,0,0]):null;
 var lastT=performance.now(),elapsed=0;
 clearTravelStep();
 var step=function(now){
  elapsed=Math.max(0,elapsed+window.UniverseSpeed.simDt(Math.min(0.25,(now-lastT)/1000)));lastT=now;
  var t=plan.durationSec>0?Math.min(1,elapsed/plan.durationSec):1,s=plan.sample(t);
  setDestinationView(to,s.remainingKm,approach);
  var _rt='→ '+target.name+' · '+fmtKm(s.remainingKm)+' · '+Math.round(t*100)+'%';if(txt&&txt._txt!==_rt){txt._txt=_rt;txt.textContent=_rt}
  if(t<1){queueTravelStep(step);return}
  clearTravelStep();
  if(mode==='orbit'){enterOrbit(to,plan.arrivalDistanceKm,phase0);return}
  if(ov)ov.hidden=true;if(ctl)ctl.hidden=true;


  if(typeof skyReturnAll==='function')skyReturnAll();
  S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;
  document.body.classList.remove('surfacing','surf-open','entering');controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;restoreSurfMode();
  simLocationId=to;
  if(SURF[to])enterAtmosphere(target.name,{lat:opts.lat,lon:opts.lon});
  else enterOrbit(to,orbitKm,phase0);
 };
 queueTravelStep(step);

 if(ov){ov.dataset.travelTo=to;ov.dataset.travelMode=mode;}
 window.__travelPlan=plan;
}


var _sw=document.getElementById('surfWhere'); if(_sw)_sw.onclick=function(){openDestinationPicker(S.view.currentSurf?S.view.currentSurf.id:simLocationId)};
var _ow=document.getElementById('orbitWhere'); if(_ow)_ow.onclick=function(){openDestinationPicker(S.flight.simOrbit?S.flight.simOrbit.id:simLocationId)};
var _dcb=document.getElementById('destClose'); if(_dcb)_dcb.onclick=closeDestinationPicker;
var _dlm=document.getElementById('destLandMode'); if(_dlm)_dlm.onclick=function(){destState.mode='land';updateDestinationFooter()};
var _dfm=document.getElementById('destFlyMode'); if(_dfm)_dfm.onclick=function(){destState.travel='fly';updateDestinationFooter()};
var _dtm=document.getElementById('destTeleportMode'); if(_dtm)_dtm.onclick=function(){destState.travel='teleport';updateDestinationFooter()};
var _dom=document.getElementById('destOrbitMode'); if(_dom)_dom.onclick=function(){destState.mode='orbit';updateDestinationFooter()};
['destLat','destLon'].forEach(function(id){var _el=document.getElementById(id);if(_el)_el.addEventListener('input',function(){updateDestinationFooter()})});
document.getElementById('destOrbitRange')?.addEventListener('input',function(){
 destState.orbitKm=Math.pow(10,parseFloat(this.value));updateDestinationFooter();});
document.getElementById('destOrbitNum')?.addEventListener('change',function(){
 destState.orbitKm=parseFloat(this.value);updateDestinationFooter();});
var _dg=document.getElementById('destGo'); if(_dg)_dg.onclick=function(){
 if(!destState.to)return;
 if(isObservation()){var _o={mode:destState.mode,orbitKm:destState.orbitKm,lat:destState.lat,lon:destState.lon};if(destState.travel==='teleport')observationTeleport(destState.to,_o);else startObserverTransit(destState.from,destState.to,_o);return;}

 if(S.flight.physicalTransfer?.state.propulsion){
  if(destState.mode==='land'){(document.getElementById('destOrbitReadout')||{}).textContent='Landing requires a separately validated vehicle and descent budget. Select orbit.';return;}
  if(!startPhysicalTransfer(destState.to,{orbitKm:destState.orbitKm})){(document.getElementById('destOrbitReadout')||{}).textContent=S.flight.physicalTransfer.state.propulsion.fuelKg<=1e-8?'No declared maneuver fuel remains; current trajectory preserved.':'Destination change unavailable in current flight state.';return;}
  closeDestinationPicker();return;
 }
 if(startPhysicalTransfer(destState.to,{orbitKm:destState.orbitKm}))return;
 if(isSimulationEntry()){



  (document.getElementById('destOrbitReadout')||{}).textContent='No powered maneuver available from the current state — declare maneuver fuel on the pad or in parking orbit. Current trajectory preserved.';
  return;
 }
 startRealTravel(destState.from,destState.to,{mode:destState.mode,orbitKm:destState.orbitKm,lat:destState.lat,lon:destState.lon});};


document.getElementById('orbitDistRange')?.addEventListener('input',function(){
 var km=Math.pow(10,parseFloat(this.value));
 if(S.flight.simOrbit)updateOrbitDistance(km);
 else if(window.__travelPlan){window.__travelPlan.arrivalDistanceKm=makeOrbitState(window.__travelPlan.to,km).distanceKm;
  var st=makeOrbitState(window.__travelPlan.to,km);
  syncOrbitInputs(this,document.getElementById('orbitDistNum'),st);
  (document.getElementById('orbitReadout')||{}).textContent=orbitReadoutText(window.__travelPlan.to,st);}
});
document.getElementById('orbitDistNum')?.addEventListener('change',function(){
 var km=parseFloat(this.value);
 if(S.flight.simOrbit)updateOrbitDistance(km);
 else if(window.__travelPlan){window.__travelPlan.arrivalDistanceKm=makeOrbitState(window.__travelPlan.to,km).distanceKm;
  var st=makeOrbitState(window.__travelPlan.to,km);
  syncOrbitInputs(document.getElementById('orbitDistRange'),this,st);
  (document.getElementById('orbitReadout')||{}).textContent=orbitReadoutText(window.__travelPlan.to,st);}
});
(document.getElementById('physicalDeorbit')||{}).onclick=async function(){
 if(isObservation()||!S.flight.simOrbit||!UniverseObserver.body(S.flight.simOrbit.id)?.solid)return;
 const lat=document.getElementById('physicalSiteLat'),lon=document.getElementById('physicalSiteLon'),opts={deorbit:true};
 if(['moon','mars'].includes(S.flight.simOrbit.id)&&(lat?.value||lon?.value)){
  if(!lat?.value||!lon?.value||!lat.checkValidity()||!lon.checkValidity()){(document.getElementById('orbitReadout')||{}).textContent='Enter both valid latitude and longitude values, or leave both empty for untargeted descent.';return;}
  opts.lat=Number(lat.value);opts.lon=Number(lon.value);
 }
 const plane=document.getElementById('physicalPlaneDeg');if(['moon','mars'].includes(S.flight.simOrbit.id)&&plane?.value){if(!plane.checkValidity()){(document.getElementById('orbitReadout')||{}).textContent='Plane correction must be between -30° and +30°.';return;}opts.planeDeg=Number(plane.value);}
 if(['earth','moon','mars'].includes(S.flight.simOrbit.id)){
  opts.vehicle=document.getElementById('physicalVehicle')?.value||'dragon';opts.allowUnviable=!!document.getElementById('physicalExperimental')?.checked;
  if(opts.vehicle==='dragon-x'){(document.getElementById('orbitReadout')||{}).textContent='Dragon X landing kit is inactive; use original Crew Dragon or a separate test lander.';return;}
  if(opts.vehicle==='dragon'&&S.flight.simOrbit.id!=='earth'){(document.getElementById('orbitReadout')||{}).textContent='Original Crew Dragon has no powered landing system. Select the separate test lander for lunar or Mars descent.';return;}
  if(opts.vehicle==='dragon-x'){
   const source=S.flight.simOrbit,btn=this;btn.disabled=true;btn.textContent='Loading original V60 capsule…';
   try{await prepareDragonX(p=>{if(p.total)btn.textContent='Dragon X '+Math.round(100*p.done/p.total)+'%';});}
   catch(e){(document.getElementById('orbitReadout')||{}).textContent='Dragon X unavailable: '+e.message;return;}
   finally{btn.disabled=false;btn.textContent='Powered descent';}
   if(S.flight.simOrbit!==source)return;
  }
 }
 startPhysicalTransfer(S.flight.simOrbit.id,opts);
};
(document.getElementById('physicalLook')||{}).onclick=function(){if(!S.flight.physicalTransfer)return;S.flight.physicalTransfer.look=S.flight.physicalTransfer.look==='horizon'?'target':'horizon';this.textContent=S.flight.physicalTransfer.look==='horizon'?'Look at target':'Look at horizon';};







var lastPickedOrbitKm={};
function observationSite(id){
 var latEl=document.getElementById('physicalSiteLat'),lonEl=document.getElementById('physicalSiteLon');
 var lat=latEl&&latEl.value!==''?parseFloat(latEl.value):NaN,lon=lonEl&&lonEl.value!==''?parseFloat(lonEl.value):NaN;
 if(isFinite(lat)&&isFinite(lon)&&!isObservation())return {lat:Math.max(-90,Math.min(90,lat)),lon:((lon+540)%360)-180,note:'chosen coordinates'};

 if(S.view.destinationView&&S.view.destinationView.id===id&&S.view.destinationView.offset){
  var q=canonicalBodyOrientation(id,S.clock.simMs);
  var dir=new THREE.Vector3(...S.view.destinationView.offset);
  if(q)dir.applyQuaternion(q.clone().invert());
  var geo=UniverseObserver.geographic(dir.normalize().toArray());
  if(geo)return {lat:geo.lat,lon:geo.lon,note:'below your exact position'};
 }
 var s=surfSite(id);return {lat:s.lat,lon:s.lon,note:s.note||''};
}
(document.getElementById('orbitLand')||{}).onclick=function(){
 if(!S.flight.simOrbit||isSimulationEntry())return;
 observationLand(S.flight.simOrbit.id);
};


function leaveSimulationToObservable(){
 try{anticipateTransition('exit-to-observatory');}catch(e){}
 releaseMarsStage();marsTiles?.clear();document.getElementById('physicalViewCtl')&&(document.getElementById('physicalViewCtl').hidden=true);S.flight.physicalTransfer=null;window.UniverseEphemeris?.release();clearTravelStep();S.flight.simOrbit=null;S.view.destinationView=null;


 if(typeof restoreObservatoryHires==='function')restoreObservatoryHires();
 document.getElementById('travelOv')&&(document.getElementById('travelOv').hidden=true);document.getElementById('orbitCtl')&&(document.getElementById('orbitCtl').hidden=true);
 closeDestinationPicker();


 if(typeof skyReturnAll==='function')skyReturnAll();
 S.view.surfaceActive=false;S.view.currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open','entering');controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;restoreSurfMode();
}
var _oo=document.getElementById('orbitObservable'); if(_oo)_oo.onclick=leaveSimulationToObservable;
var _tc=document.getElementById('travelCancel'); if(_tc)_tc.onclick=function(){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;
 if(observerTransit){observerTransit=null;clearTravelStep();document.getElementById('travelOv')&&(document.getElementById('travelOv').hidden=true);controls.enabled=!(typeof isSimulationEntry==='function'&&isSimulationEntry())  ;return}
 if(S.flight.simOrbit||S.flight.physicalTransfer){leaveSimulationToObservable();return}
 clearTravelStep();
 document.getElementById('travelOv')&&(document.getElementById('travelOv').hidden=true);document.getElementById('orbitCtl')&&(document.getElementById('orbitCtl').hidden=true);
};
var _so=document.getElementById('surfObservable'); if(_so)_so.onclick=function(){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;leaveSimulationToObservable()};


UniverseObserver.syncPhysics();




var physicalObserverState=function(){return null};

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

var dSpeedHudEl=document.getElementById('dSpeedHud');
if(dSpeedHudEl)dSpeedHudEl.addEventListener('change',function(){descSpeed=parseFloat(this.value)||1;var dp=document.getElementById('dSpeed');if(dp)dp.value=this.value});
var surfToggleEl=document.getElementById('surfToggle');
if(surfToggleEl)surfToggleEl.addEventListener('click',function(){var open=document.body.classList.toggle('surf-open');surfToggleEl.textContent=open?'Hide ▴':'Details ▾';surfToggleEl.setAttribute('aria-expanded',open?'true':'false')});
(document.getElementById('landBtn')||{}).onclick=function(){if(!selected)return;if(isObservation()&&observationLand(String(selected.name).toLowerCase()))return;enterAtmosphere(selected.name)};
function jumpSurface(){if(!S.view.surfaceActive||exitingSurface||S.flight.launchActive||S.view.currentSurf.kind==='deck'||!surfaceGravity(S.view.currentSurf.id)||!surfGrounded)return;jumpVelocity=3;surfGrounded=false;}
 var _jbb=document.getElementById('jumpBtn'); if(_jbb)_jbb.onclick=jumpSurface;document.addEventListener('keydown',function(e){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;if(e.key.toLowerCase()==='j'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||''))jumpSurface()});
 var walkBtnEl=document.getElementById('walkBtn');
if(walkBtnEl){walkBtnEl.addEventListener('pointerdown',function(e){e.preventDefault(); walking=true});
['pointerup','pointerleave','pointercancel'].forEach(function(ev){walkBtnEl.addEventListener(ev,function(){walking=false})});}
document.addEventListener('keydown',function(e){
 if(e.key==='Escape'&&document.getElementById('destPicker')?.hidden===false){closeDestinationPicker();return}
 if(e.key==='Escape'&&S.view.surfaceActive&&!S.flight.launchActive&&!isSimulationEntry()&&document.getElementById('travelOv')?.hidden)exitSurface();
 if((e.key==='w'||e.key==='W')&&S.view.surfaceActive&&!S.flight.launchActive&&!(typeof isSimulationEntry==='function'&&isSimulationEntry()))walking=true});
document.addEventListener('keyup',function(e){if(e.key==='w'||e.key==='W')walking=false});











function freezeObsNode(o){if(!o||o.isLight||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone)return 0;o.updateMatrix();o.matrixAutoUpdate=false;return 1;}
function freezeObsTree(root,exclude,stats){let n=0;if(!root||typeof root!=='object')return 0; const seen=new Set(),stack=[root];let walked=0;while(stack.length){const o=stack.pop();if(!o||typeof o!=='object')continue;if(seen.has(o)){if(stats)stats.sharedSkipped++;continue;}if(walked>=250000){if(stats)stats.truncated+=1+stack.length;break;}seen.add(o);walked++;if(o!==root&&!(exclude&&exclude.has(o)))n+=freezeObsNode(o);const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);}return n;}
(function freezeObservatory(){
 var census=function(){var total=0,auto=0,truncated=0,sharedSkipped=0;if(scene){const seen=new Set(),stack=[scene];while(stack.length){const o=stack.pop();if(!o||typeof o!=='object')continue;if(seen.has(o)){sharedSkipped++;continue;}if(total>=250000){truncated+=1+stack.length;break;}seen.add(o);total++;if(o.matrixAutoUpdate)auto++;const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);}}return {total:total,auto:auto,truncated:truncated,sharedSkipped:sharedSkipped};};
 var before=census(),frozen=0,freezeStats={truncated:0,sharedSkipped:0};
 [solarGroup,exoGroup,deepGroup,starsGroup,milkyGroup,cosmicGroup,craftGroup].forEach(function(g){frozen+=freezeObsNode(g);});
 frozen+=freezeObsTree(starsGroup,null,freezeStats);frozen+=freezeObsTree(deepGroup,null,freezeStats);
 frozen+=freezeObsTree(milkyGroup,null,freezeStats);frozen+=freezeObsTree(cosmicGroup,null,freezeStats);
 frozen+=freezeObsTree(exoGroup,new Set(exoRecs.map(function(x){return x.mesh;})),freezeStats);
 orbitLines.forEach(function(l){frozen+=freezeObsNode(l);});
 beltPts.forEach(function(p){frozen+=freezeObsNode(p);});
 helioShells.forEach(function(h){frozen+=freezeObsNode(h.mesh);});
 [halleyTail,oortPts,oortMk,ismPts,proximaMk,proximaLine].forEach(function(o){frozen+=freezeObsNode(o);});
 if(proximaMk)proximaMk.children.forEach(function(c){frozen+=freezeObsNode(c);});
 Object.keys(planetRecs).forEach(function(id){planetRecs[id].mesh.children.forEach(function(c){if(c.geometry&&c.geometry.type==='RingGeometry')frozen+=freezeObsNode(c);});});
 moonRecs.forEach(function(mr){frozen+=freezeObsNode(mr.holder);});
 Object.keys(craftRecs).forEach(function(id){var g=craftRecs[id].grp;frozen+=freezeObsTree(g,new Set([g.userData.hit]),freezeStats);});
 var after=census();
 window.UniverseObsFrozen={before:before,after:after,frozen:frozen,freezeTruncated:freezeStats.truncated,freezeSharedSkipped:freezeStats.sharedSkipped};
 window.UniverseObsCensus=census;
})();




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







if(new URLSearchParams(location.search).has('farqa'))window.UniverseFarCapture=function(){
 if(!['deep','milkyway','interstellar','cosmic'].includes(S.view.mode)||S.view.surfaceActive||simTrueScaleActive()||camAnim)throw Error('Wait for live Observatory camera to settle');
 const layer=({deep:'deep',milkyway:'milky',cosmic:'cosmic',interstellar:'stars'})[S.view.mode];if(layerCur[layer]<(S.view.mode==='interstellar'?.52:.95))throw Error('Wait for active scale to finish fading');
 const old=renderer.getSize(new THREE.Vector2()),dpr=renderer.getPixelRatio(),aspect=camera.aspect,fov=camera.fov;
 try{
  renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);camera.aspect=3840/2160;camera.updateProjectionMatrix();renderer.render(scene,camera);
  return {png:renderer.domElement.toDataURL('image/png'),mode:S.view.mode,simulation:false,heliosphereAlpha:helioShells.map(h=>h.mat.uniforms.a.value),scale:'illustrative logarithmic Observatory',camera:camera.position.toArray(),layers:{...layerCur},date:new Date(S.clock.simMs).toISOString()};
 }finally{renderer.setPixelRatio(dpr);renderer.setSize(old.x,old.y,false);camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();}
};
window.UniverseSimDebug={
 camera:function(){return camera},
 scene:function(){return scene},
 mode:function(){return S.view.mode},
 saturnRing:function(){var rec=planetRecs.saturn;if(!rec)return null;var ring=null;
  rec.mesh.children.forEach(function(c){if(c.geometry&&c.geometry.type==='RingGeometry')ring=c});
  if(!ring)return null;
  return{planetRadius:rec.el.vr,innerRadius:ring.geometry.parameters.innerRadius,
   outerRadius:ring.geometry.parameters.outerRadius,
   innerFactor:ring.geometry.parameters.innerRadius/rec.el.vr,
   outerFactor:ring.geometry.parameters.outerRadius/rec.el.vr};}
};


























var globeDemShells=[];
var globeDemLastFrame=0;
var GLOBE_DEM_RADIUS_M={mercury:2439700,venus:6051800,earth:6371000,mars:3389500,moon:1737400,titan:2574700,enceladus:252100,mimas:198200,tethys:531100,dione:561400,rhea:763800,ceres:469700,pluto:1188300,europa:1560800,triton:1352600};
function globeDemSmooth(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}

function globeDemAdapt(dem,radiusM){
 var n=dem.n,h=dem.heights,mn=Infinity,mx=-Infinity,sum=0,i;
 for(i=0;i<h.length;i++){if(h[i]<mn)mn=h[i];if(h[i]>mx)mx=h[i];sum+=h[i];}
 var mean=sum/h.length,range=mx-mn;
 var exag=1;
 var span=dem.span,half=span/2,out=new Float32Array(h.length);
 for(var j=0;j<n;j++)for(var k=0;k<n;k++){
  var x=(k/(n-1)-0.5)*span,z=(j/(n-1)-0.5)*span;
  var dEdge=half-Math.max(Math.abs(x),Math.abs(z));
  out[j*n+k]=(h[j*n+k]-mean)*exag*globeDemSmooth(dEdge/(0.25*half));
 }
 var rmn=Infinity,rmx=-Infinity;
 for(i=0;i<out.length;i++){if(out[i]<rmn)rmn=out[i];if(out[i]>rmx)rmx=out[i];}
 return {dem:{n:n,heights:out,span:span,latitude:dem.latitude,longitude:dem.longitude,offset:0},
  trueMin:mn,trueMax:mx,trueMean:mean,trueRange:range,exag:exag,renderedMin:rmn,renderedMax:rmx};
}
function globeDemSampleGlobal(d,lat,lon){
 var x=(((lon*180/Math.PI+180)%360)+360)%360/360*d.width,y=Math.max(0,Math.min(d.height-1,(90-lat*180/Math.PI)/180*(d.height-1)));
 var i=Math.floor(x)%d.width,j=Math.min(d.height-2,Math.floor(y)),u=x-Math.floor(x),v=y-j;
 var f=function(a,b){return d.heights[b*d.width+(((a%d.width)+d.width)%d.width)];};
 return (f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v;
}






function globeDemGlobalResample(d,latDeg,lonDeg,spanM){
 var n=101,half=spanM/2,lat0=latDeg*Math.PI/180,lon0=lonDeg*Math.PI/180,R=6371000;
 var east=[-Math.sin(lon0),Math.cos(lon0),0],up=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],south=[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)];
 var heights=new Float32Array(n*n);
 for(var j=0;j<n;j++)for(var i=0;i<n;i++){
  var x=(i/(n-1)-0.5)*spanM,z=(j/(n-1)-0.5)*spanM;
  var gx=east[0]*x+up[0]*R+south[0]*z,gy=east[1]*x+up[1]*R+south[1]*z,gz=east[2]*x+up[2]*R+south[2]*z;
  var l=Math.hypot(gx,gy,gz),lat=Math.asin(gz/l),lon=Math.atan2(gy,gx);
  heights[j*n+i]=globeDemSampleGlobal(d,lat,lon);
 }
 return {n:n,heights:heights,span:spanM,latitude:latDeg,longitude:lonDeg,offset:0};
}
function globeDemMount(cfg){
 var T=window.UniverseTerrain;
 if(!T||typeof T.mountTiles!=='function'){console.warn('Globe DEM: tile shell unavailable');return Promise.resolve(false);}
 for(var gi=0;gi<globeDemShells.length;gi++)if(globeDemShells[gi].id===cfg.id)return Promise.resolve(true);
 var demP;
 try{demP=cfg.loadDem?cfg.loadDem():(cfg.dem&&typeof cfg.dem.then==='function'?cfg.dem:Promise.resolve(cfg.dem));}catch(e){console.warn('Globe DEM unavailable for '+cfg.id+': '+(e&&e.message||e));return Promise.resolve(false);}
 return Promise.resolve(demP).then(function(dem){
  if(!dem)throw new Error('no DEM for '+cfg.id);
  var adapted=cfg.earthGlobal?globeDemAdapt(globeDemGlobalResample(dem,28,86,4000000),cfg.radiusM):globeDemAdapt(dem,cfg.radiusM);
  var lat=adapted.dem.latitude*Math.PI/180,lon=adapted.dem.longitude*Math.PI/180;
  var cl=Math.cos(lat),sl=Math.sin(lat),co=Math.cos(lon),so=Math.sin(lon);





  var up=new THREE.Vector3(cl*co,sl,-cl*so);
  var east=new THREE.Vector3(-so,0,-co);
  var south=new THREE.Vector3(sl*co,-cl,-sl*so);
  var group=new THREE.Group();
  group.position.copy(up).multiplyScalar(cfg.vrScene);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east,up,south));
  group.scale.setScalar(cfg.vrScene/cfg.radiusM);
  cfg.mesh.add(group);freezeObsNode(group);
  var ground=(typeof SURF!=='undefined'&&SURF[cfg.id]&&SURF[cfg.id].ground)||null;
  var shell=T.mountTiles(THREE,{id:cfg.id,realDem:adapted.dem,ground:ground},group);



  var lat0=adapted.dem.latitude*Math.PI/180,lon0=adapted.dem.longitude*Math.PI/180;
  var rec={id:cfg.id,mesh:cfg.mesh,vrScene:cfg.vrScene,radiusM:cfg.radiusM,group:group,shell:shell,adapted:adapted,site:{lat:adapted.dem.latitude,lon:adapted.dem.longitude},spanM:adapted.dem.span,
   geoBasis:{east:[-Math.sin(lon0),Math.cos(lon0),0],up:[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],south:[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)]}};
  globeDemShells.push(rec);





  try{updateWorldMatrix98(group,true,false);var _gv=camera.position.clone();worldToLocal98(group,_gv);shell.update({position:_gv});}catch(e){}
  globeDemDressShell(rec);
  return true;
 }).catch(function(e){console.warn('Globe DEM unavailable for '+cfg.id+': '+(e&&e.message||e));return false;});
}

function globeDemDressShell(s){
 if(s.noDress)return;
 var map=s.mesh.material?s.mesh.material.map:null;
 walk98(s.shell.parent,function(o){
  if(!o.isMesh)return;
  var g=o.geometry;
  if(!g.attributes.uv){
   var p=g.attributes.position,uv=new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2),b=s.geoBasis,R=s.radiusM;
   for(var i=0;i<p.count;i++){
    var x=p.getX(i),z=p.getZ(i);
    var gx=b.east[0]*x+b.up[0]*R+b.south[0]*z,gy=b.east[1]*x+b.up[1]*R+b.south[1]*z,gz=b.east[2]*x+b.up[2]*R+b.south[2]*z;
    var l=Math.hypot(gx,gy,gz),lat=Math.asin(gz/l),lon=Math.atan2(gy,gx);
    uv.setXY(i,(lon+Math.PI)/(2*Math.PI),(lat+Math.PI/2)/Math.PI);
   }
   g.setAttribute('uv',uv);
  }
  var m=o.material;
  if(map&&m.map!==map){m.map=map;m.vertexColors=false;m.color.set(0xffffff);m.needsUpdate=true;}
 });
}






















var globeDemPending=[];
var globeDemLoading=null;
var GLOBE_DEM_PREFETCH_R=80;
var _globeDemC=new THREE.Vector3();
function globeDemBoot(){
 if(!window.UniverseTerrain)return false;
 if(globeDemPending.length||globeDemShells.length)return true;
 Object.keys(planetRecs).forEach(function(id){
  var rec=planetRecs[id];
  if(id!=='earth'&&['mercury','venus','mars','ceres','pluto'].indexOf(id)<0)return;
  globeDemPending.push({id:id,mesh:rec.mesh,vrScene:rec.el.vr,radiusM:GLOBE_DEM_RADIUS_M[id],earthGlobal:id==='earth',attempts:0,retryAfter:0,forced:false});
 });
 moonRecs.forEach(function(mr){
  var id=mr.mn.n.toLowerCase();
  if(['moon','titan','enceladus','mimas','tethys','dione','rhea','europa','triton'].indexOf(id)<0)return;
  var r=(mr.mesh.geometry&&mr.mesh.geometry.parameters&&mr.mesh.geometry.parameters.radius)||0.3;
  globeDemPending.push({id:id,mesh:mr.mesh,vrScene:r,radiusM:GLOBE_DEM_RADIUS_M[id],earthGlobal:false,attempts:0,retryAfter:0,forced:false});
 });
 return true;
}



function globeDemNeed(c){
 getWorldPosition98(c.mesh,_globeDemC);
 var distR=camera.position.distanceTo(_globeDemC)/c.vrScene;
 var intent=c.forced
  ||(typeof following!=='undefined'&&following===c.mesh)
  ||(typeof selected!=='undefined'&&selected&&selected.obj===c.mesh)
  ||(typeof camAnim!=='undefined'&&camAnim&&camAnim.toP&&camAnim.toP.distanceTo(_globeDemC)<=GLOBE_DEM_PREFETCH_R*c.vrScene);
 return (intent||distR<=GLOBE_DEM_PREFETCH_R)?distR:-1;
}
function globeDemPump(now){
 if(globeDemLoading||!globeDemPending.length)return;
 var best=null,bestDistR=Infinity;
 for(var i=0;i<globeDemPending.length;i++){
  var c=globeDemPending[i];
  if(now<c.retryAfter)continue;
  var d=globeDemNeed(c);
  if(d>=0&&d<bestDistR){best=c;bestDistR=d;}
 }
 if(!best)return;
 globeDemLoading=best;
 var T=window.UniverseTerrain;
 globeDemMount({id:best.id,mesh:best.mesh,vrScene:best.vrScene,radiusM:best.radiusM,earthGlobal:best.earthGlobal,
  loadDem:function(){return best.earthGlobal
   ?loadGlobalDem('earth').then(function(d){if(!d)throw new Error('earth-global unavailable');return d;})
   :T.load(best.id);}}).then(function(ok){
  globeDemLoading=null;
  if(ok){var i=globeDemPending.indexOf(best);if(i>=0)globeDemPending.splice(i,1);}
  else{best.attempts++;best.retryAfter=performance.now()+30000;}
  if(best._resolve){var r=best._resolve;best._resolve=null;best._wait=null;r(ok);}
  globeDemPump(performance.now());
 });
}

function globeDemEnsure(id){
 for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)return Promise.resolve(true);
 var c=null;
 for(var j=0;j<globeDemPending.length;j++)if(globeDemPending[j].id===id)c=globeDemPending[j];
 if(!c)return Promise.resolve(false);
 c.forced=true;c.retryAfter=0;
 if(!c._wait)c._wait=new Promise(function(res){c._resolve=res;});
 globeDemPump(performance.now());
 return c._wait;
}
var globeDemStarted=false;
function maybeStartGlobeDem(){if(typeof isSimulationEntry==='function'&&isSimulationEntry())return;
 if(globeDemStarted||!window.UniverseEntry?.chosen)return;
 if(S.flight.launchActive&&lcSurf()?.assetLoading)return;
 if(globeDemBoot())globeDemStarted=true;
}






var _globeDemV=new THREE.Vector3();
function updateGlobeDem(){
 var now=performance.now();
 if(now-globeDemLastFrame<300)return;
 globeDemLastFrame=now;
 globeDemPump(now);
 for(var i=0;i<globeDemShells.length;i++){
  var s=globeDemShells[i];
  try{
   updateWorldMatrix98(s.group,true,false);
   _globeDemV.copy(camera.position);
   worldToLocal98(s.group,_globeDemV);
   s.shell.update({position:_globeDemV});
   globeDemDressShell(s);
  }catch(e){ }
 }
}





function globeDemVertexProbe(s){
 var mn=Infinity,mx=-Infinity,n=0,vis=0;
 walk98(s.shell.parent,function(o){
  if(!o.isMesh||!o.visible)return;
  var p=o.geometry.attributes.position;
  for(var i=0;i<p.count;i++){
   var dx=p.getX(i),dy=p.getY(i)+s.radiusM,dz=p.getZ(i);
   var h=Math.sqrt(dx*dx+dy*dy+dz*dz)-s.radiusM;
   if(h<mn)mn=h;if(h>mx)mx=h;n++;
  }
  vis++;
 });
 if(!n)return {vertices:0,visibleMeshes:0};
 return {vertices:n,visibleMeshes:vis,minM:+mn.toFixed(1),maxM:+mx.toFixed(1),reliefM:+(mx-mn).toFixed(1)};
}
window.UniverseGlobeDem={
 version:1,
 shells:function(){
  return globeDemShells.map(function(s){
   return {id:s.id,site:s.site,spanM:s.spanM,exag:+s.adapted.exag.toFixed(2),
    trueMinM:s.adapted.trueMin,trueMaxM:s.adapted.trueMax,trueMeanM:+s.adapted.trueMean.toFixed(1),
    renderedMinM:+s.adapted.renderedMin.toFixed(1),renderedMaxM:+s.adapted.renderedMax.toFixed(1),
    band:s.shell.stats.band,level:s.shell.stats.level,resident:s.shell.stats.resident,visible:s.shell.stats.visible,
    vertexProbe:globeDemVertexProbe(s)};
  });
 },
 pending:function(){
  return globeDemPending.map(function(c){return {id:c.id,attempts:c.attempts,loading:globeDemLoading===c,forced:!!c.forced};});
 },
 ensure:function(id){return globeDemEnsure(id);},
 state:function(id){
  var out=this.shells();
  if(!id)return out;
  for(var i=0;i<out.length;i++)if(out[i].id===id)return out[i];
  return null;
 },


 dressCheck:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return null;
  var meshes=0,withUv=0,mapSet=false,mapIsGlobe=false;
  var globeMap=s.mesh.material?s.mesh.material.map:null;
  walk98(s.shell.parent,function(o){
   if(!o.isMesh)return;meshes++;
   if(o.geometry.attributes.uv)withUv++;
   if(o.material.map){mapSet=true;if(o.material.map===globeMap)mapIsGlobe=true;}
  });
  return {meshes:meshes,withUv:withUv,mapSet:mapSet,mapIsGlobeMap:mapIsGlobe};
 },




 camCheck:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return null;
  var centre=new THREE.Vector3(),toC=new THREE.Vector3(),fwd=new THREE.Vector3();
  getWorldPosition98(s.mesh,centre);
  toC.copy(centre).sub(camera.position).normalize();
  getWorldDirection98(camera,fwd);
  var tgt=controls.target.clone();
  return {camDistR:+((camera.position.distanceTo(centre))/s.vrScene).toFixed(3),
   targetDistR:+((tgt.distanceTo(centre))/s.vrScene).toFixed(3),
   lookAngleDeg:+(Math.acos(Math.max(-1,Math.min(1,toC.dot(fwd))))*180/Math.PI).toFixed(2),
   surfaceActive:!!S.view.surfaceActive};
 },




 tint:function(id,hex){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return false;
  var n=0;
  walk98(s.shell.parent,function(o){
   if(o.isMesh&&o.material){n++;
    if(hex===null){s.noDress=false;o.material.map=o.userData._globeMap||null;o.material.color.set(0xffffff);o.material.vertexColors=false;}
    else{s.noDress=true;o.userData._globeMap=o.material.map;o.material.map=null;o.material.color.set(hex);}
    o.material.needsUpdate=true;}
  });
  return {meshes:n};
 },



 renderInfo:function(){
  var r=(typeof renderer!=='undefined'&&renderer&&renderer.info&&renderer.info.render)||null;
  return r?{calls:r.calls,triangles:r.triangles,geometries:r.geometries,textures:r.textures}:null;
 },



 debug:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return null;
  var out={groupVisible:s.shell.parent.visible,noDress:!!s.noDress,groupPos:null,groupScale:null,meshPos:null,meshes:[]};
  var v=new THREE.Vector3();
  getWorldPosition98(s.group,v);out.groupPos=[+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4)];
  out.groupScale=s.group.scale.x;
  getWorldPosition98(s.mesh,v);out.meshPos=[+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4)];
  walk98(s.shell.parent,function(o){
   if(!o.isMesh)return;
   var wp=new THREE.Vector3();getWorldPosition98(o,wp);
   var ndc=wp.clone().project(camera);
   var bs=o.geometry.boundingSphere;
   var bc=bs?bs.center.clone().applyMatrix4(o.matrixWorld):null;
   var bndc=bc?bc.clone().project(camera):null;
   out.meshes.push({name:o.name,visible:o.visible,
    mat:{map:!!o.material.map,color:'#'+o.material.color.getHexString(),vertexColors:o.material.vertexColors,transparent:o.material.transparent,opacity:o.material.opacity,side:o.material.side,depthWrite:o.material.depthWrite,depthTest:o.material.depthTest},
    worldPos:[+wp.x.toFixed(4),+wp.y.toFixed(4),+wp.z.toFixed(4)],
    ndc:[+ndc.x.toFixed(2),+ndc.y.toFixed(2),+ndc.z.toFixed(2)],
    boundCentre:bc?[+bc.x.toFixed(4),+bc.y.toFixed(4),+bc.z.toFixed(4)]:null,
    boundRadius:bs?+bs.radius.toFixed(4):null,
    boundNdc:bndc?[+bndc.x.toFixed(2),+bndc.y.toFixed(2),+bndc.z.toFixed(2)]:null,
    inScene:(function(){var found=false;ancestors98(o,function(p){if(p.isScene){found=true;return false;}});return found;})()});
  });
  return out;
 },





 sunCheck:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s||!window.UniverseLODSource)return null;
  var site=new THREE.Vector3(),centre=new THREE.Vector3();
  getWorldPosition98(s.group,site);getWorldPosition98(s.mesh,centre);
  var normal=site.clone().sub(centre).normalize();
  var sunPos=null,bs=window.UniverseLODSource.bodies();
  for(var i=0;i<bs.length;i++)if(bs[i].id==='sun')sunPos=bs[i].position();
  if(!sunPos)return null;
  var toSun=new THREE.Vector3(sunPos.x-site.x,sunPos.y-site.y,sunPos.z-site.z).normalize();
  return {sunCos:+normal.dot(toSun).toFixed(3)};
 },

 setVisible:function(id,on){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return false;s.shell.parent.visible=!!on;return true;
 },
 aim:function(id,distanceR,limbDeg){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s){for(var pi=0;pi<globeDemPending.length;pi++)if(globeDemPending[pi].id===id){globeDemEnsure(id);return {ok:false,pending:true,error:'globe DEM for '+id+' loading lazily — retry aim when shells() lists it'};}return {ok:false,error:'no globe DEM shell for '+id};}
  var centre=new THREE.Vector3(),site=new THREE.Vector3();
  getWorldPosition98(s.mesh,centre);
  getWorldPosition98(s.group,site);
  var dir=site.clone().sub(centre).normalize();
  var axis=new THREE.Vector3(0,1,0);
  if(Math.abs(dir.y)>0.9)axis.set(1,0,0);
  axis.crossVectors(dir,axis).normalize();
  var ang=(limbDeg==null?30:limbDeg)*Math.PI/180;
  var viewDir=dir.clone().applyAxisAngle(axis,ang);
  var dist=(distanceR||2.5)*s.vrScene;
  camAnim=null;
  following=s.mesh;
  lastFollowPos=null;
  controls.target.copy(centre);
  camera.position.copy(centre).addScaledVector(viewDir,dist);
  return {ok:true,id:id,distanceR:distanceR||2.5,limbDeg:limbDeg==null?30:limbDeg,distUnits:+dist.toFixed(3)};
 }
};







var _velIntoA=[0,0,0],_velIntoB=[0,0,0];
function bodyVelocityMpsInto(id,ms,out){
 const a=physicalBodyInto(id,ms+500,_velIntoA),b=physicalBodyInto(id,ms-500,_velIntoB);
 if(!a||!b){out[0]=0;out[1]=0;out[2]=0;return out;}
 out[0]=a[0]-b[0];out[1]=a[1]-b[1];out[2]=a[2]-b[2];return out;
}

var bodyVelocityMps=function(){return[0,0,0]};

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









var launchState=null,lcSoundOn=true;var lcReserveExplicit=false,lcReserveExplicitAt=0,lcLastIgnitionAt=0;var lcReserveExplicitCurrent=function(){return false};var lcPending=false,lcAutoLaunch=false,lcUserLookT=0,lcTrackS2=false,launchDirectEntry=false;var launchGateStart=0,launchGateTimer=null,launchGateData=null;var launchDuration=function(){return '—'};


function paintLaunchProgress(){}function gateStageIndex(){return 0}function paintGateRing(){}function returnToEntryPicker(){location.href='index.html'}function setLaunchAssetGate(){}window.UniverseLaunchGate=setLaunchAssetGate;



var LC_M_PER_KM=6;var buildFalcon=function(){return null};var lcSurf=function(){return null};var lcVehicle=function(){return 'falcon9'};var lcIsHeavy=function(){return false};var lcHeavySync=function(){};var lcDroneshipStation=function(){return null};var resetSurfaceFalcon=function(){};var lcReturnControlsReset=function(){};


var lcElCache={};function lcEl(id){return document.getElementById(id)}function lcSetMsg(){}var lcPhaseTimer=null;function lcSetPhase(){}function lcVal(id){var e=document.getElementById(id);return e?e.value:null}function lcNumInput(id,fb){var v=parseFloat(lcVal(id));return isFinite(v)?v:fb}function lcBind(id,evt,fn){var e=document.getElementById(id);if(e)e[evt]=fn;return e}function lcFlightCmd(){}function lcCueTick(){}


function lcReturnPreview(){}var lcAudioEngine=null,lcAudioLoading=false;function lcAudioStart(){}function lcAudioStop(){}function lcAudioRelease(){}function lcAudioWarp(){return 1}function lcAudioListener(){return {kind:'ground',key:'ground'}}function lcAudioDistance(){return 0}function lcAudioRangeRate(){return 0}function lcAudioFrame(){}function lcThump(){}function lcBoomCheck(){}








var lcMinimumDepartureDv=function(){return 0};var lcSpacecraft=function(){return{id:'crew-dragon',dryFloorKg:9500,ispS:300,thrustN:1600,thrusterCount:4,thrustPerThrusterN:400}};var lcFuelPlan=function(d,c){var dk=Math.max(0,Number.isFinite(d)?d:0),ck=Number.isFinite(c)&&c>0?c:12519,fm=Math.max(ck,9500+dk);return{spacecraft:'crew-dragon',declaredKg:dk,onboardKg:0,thrustN:1600,ispS:300,fuelKg:dk,dryKg:fm-dk,dryFloorKg:9500,shield:'leo',shieldAblativeKg:320,shieldExtraDryKg:0,flownMassKg:fm,kitKg:Math.max(0,fm-ck),dvMps:0,requiredDvMps:0,requiredFuelKg:0,sufficient:true,fallback:true}};var lcDeclareTopUp=function(){return 0};


function lcSyncFlightState(){return null}function lcContinueDragon(){return false}function lcMoonPlaneDegAt(){return null}function lcMoonWindowData(){return null}function lcMoonLaunchWindow(){return null}function lcMoonRelAt(){return null}function lcShipPlaneDeg(){return null}function lcLiveMapState(){return null}function lcTrajectoryBubbleInit(){}function lcFmtHold(){return ''}function lcShowWindowChoice(){}


var startLaunch=function(){};var enterLaunchPad=function(){};var finishLaunchFirstFrame=function(){};var launchDepthRoots=function(){return[]};var collectLaunchDepth=function(){return[]};var enqueueLaunchDepth=function(){};var createEffectWarmup=function(){};var beginLaunchAtPad=function(){};var exitLaunch=function(){};var LC_TIME_SCALE=1;var LC_EVENT_TEXT={};var lcScenePos=function(L,altM,downM,out){return out||new THREE.Vector3()};var lcRestoreWaterCutout=function(){};var lcDisposeWaterSurface=function(){};var lcApplyWaterCutout=function(){};var lcUpdateWaterSurface=function(){};var lcBoosterPosition=function(){return null};var lcCorePose=function(){};var lcSeparatedStagePose=function(){};


var launchTelemetry={clock:'T−00:10',phase:'On the pad',alt:'0.0 km',vel:'0 km/h',down:'0 km',fuel1:'100%',fuel2:'100%',dvRem:'—',dvBudget:'—'};window.UniverseLaunchTelemetry=launchTelemetry;var LAUNCH_TELEMETRY_KEYS={};var LAUNCH_TELEMETRY_ELS=[];var _launchTelAt=0;var renderLaunchTelemetry=function(){};var launchClockEffective=null,clockRawDt=0;var launchClockStep=function(dt){return Math.max(0,Math.min(60,UniverseSpeed.simDt(dt)))};


var updateLaunch=function(){};var syncImportedFoundation=function(){};window.__lcContinueArmed=true;var lcSyncContinueBtn=function(){};var lcReserveDefaultCorrection=function(){return null};var lcFuelPlanSync=function(){};var lcFuelDeclarationChanged=function(){};var lcMoonPresetIfUntouched=function(){};var lcEnsureFollowCamera=function(){};var lcSelectCamera=function(){};window.__lcSoundToggle=function(){return false};


var lcHudBubbleSync=function(){};



 if(qaMode)window.UniverseTerrainEdgeQA=()=>UniverseTerrain.auditEdges(THREE,surfCache.earth);

if(qaMode){window.UniverseLaunchCapture=async function(){throw new Error('Launch QA is Simulation-only')};window.UniverseVehicleInspection=window.UniverseLaunchCapture;window.UniverseReturnProof=window.UniverseLaunchCapture;window.UniverseReturnMotionProof=window.UniverseLaunchCapture;window.UniverseCabinCapture=window.UniverseLaunchCapture;}



var deviceBenchmark=null,lastDeviceBenchmark=null;var benchmarkContext=function(){return{}};var surfaceWorkloadInventory=function(){return null};var sampleDeviceBenchmark=function(){};var installDeviceBenchmarkUI=function(){};window.UniverseMeasureFPS=function(){return Promise.reject(Error('Device benchmark is Simulation-only'))};


var _startupQaStripped=true;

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






(function(){
"use strict";
var topstack=document.getElementById('topstack'), modesToggle=document.getElementById('modesToggle'), modesTxt=document.getElementById('modesToggleTxt'), modesNav=document.getElementById('modesNav');
function syncModesLabel(){var a=modesNav?modesNav.querySelector('.mode-btn.active'):null;if(a&&modesTxt)modesTxt.textContent=a.textContent.trim()}
if(modesToggle&&topstack){modesToggle.addEventListener('click',function(){var open=topstack.classList.toggle('open');modesToggle.setAttribute('aria-expanded',open?'true':'false')})}
if(modesNav){modesNav.addEventListener('click',function(e){if(e.target.closest('.mode-btn')){syncModesLabel();if(topstack)topstack.classList.remove('open');if(modesToggle)modesToggle.setAttribute('aria-expanded','false')}})}
syncModesLabel();
var controlsEl=document.querySelector('.controls'), timeToggle=document.getElementById('timeToggle');
if(timeToggle&&controlsEl){timeToggle.addEventListener('click',function(){var open=controlsEl.classList.toggle('expanded');timeToggle.setAttribute('aria-expanded',open?'true':'false');timeToggle.textContent=open?'⏱ ▴':'⏱ ▾'})}
var telemetry=document.getElementById('telemetry');
if(telemetry){var th=telemetry.querySelector('h4');if(th)th.addEventListener('click',function(){telemetry.classList.toggle('open')})}
})();

