




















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







function labelRectVisible(ndcX,ndcY,ndcZ,halfW,halfH,vw,vh,margin){
 if(!(vw>0)||!(vh>0)||!isFinite(vw)||!isFinite(vh))return false;
 if(!(halfW>=0)||!(halfH>=0))return false;
 if(ndcZ>1||ndcZ<-1||!isFinite(ndcX)||!isFinite(ndcY)||!isFinite(ndcZ))return false;
 var m=margin==null?4:margin;



 if(!(m>=0)||!isFinite(m))return false;
 var cx=(ndcX*0.5+0.5)*vw, cy=(-ndcY*0.5+0.5)*vh;
 return cx-halfW>=m&&cx+halfW<=vw-m&&cy-halfH>=m&&cy+halfH<=vh-m;
}







function spriteScreenHalfSize(scaleX,scaleY,dist,fovDeg,aspect,vw,vh,out){






 var r=(out&&typeof out==='object'&&Object.isExtensible(out))?out:{};







 if(!isFinite(scaleX)||!isFinite(scaleY)||!isFinite(dist)||
    !isFinite(fovDeg)||!isFinite(aspect)||!isFinite(vw)||!isFinite(vh)||
    scaleX<0||scaleY<0||fovDeg<=0||fovDeg>=180||aspect<=0||vw<=0||vh<=0){
  r.halfW=Infinity;r.halfH=Infinity;return r;
 }
 var d=Math.max(dist,0.001);
 var tanV=Math.tan((fovDeg*Math.PI/180)/2);
 var tanH=tanV*Math.max(aspect,0.001);
 r.halfW=(scaleX*0.5/d)*(vw*0.5)/tanH;
 r.halfH=(scaleY*0.5/d)*(vh*0.5)/tanV;
 return r;
}









var CLEARANCE=0.75;
function terrainOccluded(camX,camY,camZ,ax,ay,az,heightAt,samples){
 if(typeof heightAt!=='function')return false;
 var n=samples||5;



 if(n>64)n=64;
 for(var i=1;i<=n;i++){
  var t=i/(n+1);
  var x=camX+(ax-camX)*t, z=camZ+(az-camZ)*t;
  var lineY=camY+(ay-camY)*t;
  var h;
  try{h=heightAt(x,z);}catch(e){return false;}
  if(typeof h!=='number'||!isFinite(h))return false;
  if(h>lineY+CLEARANCE)return true;
 }
 return false;
}














function labelFade(ax,ay,halfW,halfH,vw,vh,rects,feather,pad){
 if(!(vw>0)||!(vh>0)||!(halfW>=0)||!(halfH>=0))return 0;
 if(!isFinite(ax)||!isFinite(ay))return 0;






 var f=(feather==null||!isFinite(feather))?24:feather,
     p=(pad==null||!isFinite(pad)||pad<0)?2:pad;
 var cx=vw>=2*halfW?Math.max(halfW,Math.min(vw-halfW,ax)):vw/2;
 var cy=vh>=2*halfH?Math.max(halfH,Math.min(vh-halfH,ay)):vh/2;




 var d=Math.min(cx-halfW,vw-cx-halfW,cy-halfH,vh-cy-halfH);
 d=Math.min(d,f-Math.abs(ax-cx),f-Math.abs(ay-cy));




 if(d<=0)return 0;




 if(rects&&rects.length>256)return 0;
 if(rects)for(var i=0;i<rects.length;i++){var r=rects[i];if(!r)continue;
  if(!isFinite(r.l)||!isFinite(r.t)||!isFinite(r.r)||!isFinite(r.b))return 0;
  var dx=Math.max(r.l-p-(cx+halfW),(cx-halfW)-(r.r+p));
  var dy=Math.max(r.t-p-(cy+halfH),(cy-halfH)-(r.b+p));
  var rd=(dx<0&&dy<0)?Math.max(dx,dy)
   :Math.sqrt(Math.max(dx,0)*Math.max(dx,0)+Math.max(dy,0)*Math.max(dy,0));
  if(rd<d)d=rd;
  if(d<=0)return 0;}
 if(!(f>0))return d>0?1:0;
 var t=d/f;if(t<=0)return 0;if(t>=1)return 1;
 return t*t*(3-2*t);
}





































var TAG_CULL_MAX=256;
function createTagCullScratch(){
 return {half:{halfW:0,halfH:0},records:[],ndcs:[],
  snapshot:{surface:null,labelsOn:false,
   cam:{x:0,y:0,z:0,fov:0},tags:[]}};
}
function _tagRecord(scratch,i){
 var rec=scratch.records[i];
 if(!rec||typeof rec!=='object'||!Object.isExtensible(rec)){
  rec={x:0,y:0,z:0,visible:false,culled:true,off:false,
   ndc:undefined,halfW:undefined,halfH:undefined,
   dist:undefined,show:undefined};
  scratch.records[i]=rec;
 }
 return rec;
}
function cullSiteTags(tags,view,scratch){
 if(!scratch||typeof scratch!=='object'||!Object.isExtensible(scratch)||
    !scratch.snapshot||typeof scratch.snapshot!=='object'||
    !Object.isExtensible(scratch.snapshot)||
    !scratch.snapshot.cam||typeof scratch.snapshot.cam!=='object'||
    !Object.isExtensible(scratch.snapshot.cam)||
    !Array.isArray(scratch.snapshot.tags)||
    !Object.isExtensible(scratch.snapshot.tags)||
    !Array.isArray(scratch.records)||!Object.isExtensible(scratch.records)||
    !scratch.half||typeof scratch.half!=='object')
  scratch=createTagCullScratch();
 if(!Array.isArray(scratch.ndcs)||!Object.isExtensible(scratch.ndcs))
  scratch.ndcs=[];
 var snap=scratch.snapshot, out=snap.tags;
 var list=Array.isArray(tags)?tags:[];
 var v=(view&&typeof view==='object')?view:{};
 var n=Math.min(list.length,TAG_CULL_MAX);
 var i,s,ud,rec;





 var scanMax=Math.min(list.length,8192);
 for(i=n;i<scanMax;i++){s=list[i];
  if(s&&typeof s==='object'){if(s.visible)s.visible=false;
   if(s.userData&&typeof s.userData==='object')s.userData._culled=true;}}
 out.length=n;
 for(i=0;i<n;i++){
  s=list[i]; rec=_tagRecord(scratch,i); out[i]=rec;
  if(!s||typeof s!=='object'){
   rec.x=NaN;rec.y=NaN;rec.z=NaN;rec.visible=false;rec.culled=true;
   rec.off=false;rec.ndc=undefined;rec.halfW=undefined;
   rec.halfH=undefined;rec.dist=undefined;rec.show=undefined;
   continue;
  }
  ud=(s.userData&&typeof s.userData==='object')?s.userData:null;
  var pos=(s.position&&typeof s.position==='object')?s.position:null;
  rec.x=Math.round(pos?pos.x:NaN);
  rec.y=Math.round(pos?pos.y:NaN);
  rec.z=Math.round(pos?pos.z:NaN);
  rec.off=ud?!!ud._tagOff:false;
  rec.ndc=undefined;rec.halfW=undefined;rec.halfH=undefined;
  rec.dist=undefined;rec.show=undefined;
  if(rec.off){
   if(s.visible)s.visible=false;
   rec.visible=s.visible;rec.culled=ud?!!ud._culled:true;continue;
  }
  if(!v.labelsOn){
   if(s.visible)s.visible=false;if(ud)ud._culled=true;
   rec.visible=s.visible;rec.culled=true;continue;
  }
  var vec=v.vec, wx=NaN,wy=NaN,wz=NaN, ok=false;
  if(vec&&typeof s.getWorldPosition==='function'){





   var _chain=0,_cyclic=false;
   ancestors98(s,function(p){if(++_chain>2000){_cyclic=true;return false;}});
   if(s.parent&&_chain>0){var _tail=s;for(var _ti=0;_ti<_chain&&_tail;_ti++)_tail=_tail.parent;if(_tail)_cyclic=true;}
   if(!_cyclic&&_chain<=2000){
    try{s.getWorldPosition(vec);wx=vec.x;wy=vec.y;wz=vec.z;
     ok=isFinite(wx)&&isFinite(wy)&&isFinite(wz);}catch(e){ok=false;}
   }
  }
  if(!ok||typeof vec.project!=='function'){


   if(s.visible)s.visible=false;if(ud)ud._culled=true;
   rec.visible=s.visible;rec.culled=true;rec.show=false;continue;
  }

  var dx=v.camX-wx, dy=v.camY-wy, dz=v.camZ-wz;
  var dist=Math.sqrt(dx*dx+dy*dy+dz*dz);




  try{vec.project(v.camera);}catch(e){ok=false;}
  if(ok&&(!isFinite(vec.x)||!isFinite(vec.y)||!isFinite(vec.z)))ok=false;
  if(!ok){
   if(s.visible)s.visible=false;if(ud)ud._culled=true;
   rec.visible=s.visible;rec.culled=true;rec.show=false;continue;
  }
  var scale=(s.scale&&typeof s.scale==='object')?s.scale:null;
  var half=spriteScreenHalfSize(scale?scale.x:NaN,scale?scale.y:NaN,
   dist,v.fov,v.aspect,v.vw,v.vh,scratch.half);
  var show=labelRectVisible(vec.x,vec.y,vec.z,
   half.halfW,half.halfH,v.vw,v.vh,4);
  if(show){try{show=!terrainOccluded(v.camX,v.camY,v.camZ,wx,wy,wz,
   v.heightAt,5)}catch(e){show=true}}
  if(!Array.isArray(scratch.ndcs[i])||!Object.isExtensible(scratch.ndcs[i]))
   scratch.ndcs[i]=[0,0,0];
  rec.ndc=scratch.ndcs[i];
  rec.ndc[0]=+vec.x.toFixed(2);rec.ndc[1]=+vec.y.toFixed(2);
  rec.ndc[2]=+vec.z.toFixed(2);
  rec.halfW=Math.round(half.halfW);rec.halfH=Math.round(half.halfH);
  rec.dist=Math.round(dist);rec.show=show;
  if(show){if(!s.visible)s.visible=true;if(ud)ud._culled=false}
  else{if(s.visible)s.visible=false;if(ud)ud._culled=true}
  rec.visible=s.visible;rec.culled=ud?!!ud._culled:!show;
 }
 snap.surface=v.surface;snap.labelsOn=v.labelsOn;
 snap.cam.x=+(+v.camX).toFixed(1);snap.cam.y=+(+v.camY).toFixed(1);
 snap.cam.z=+(+v.camZ).toFixed(1);snap.cam.fov=v.fov;
 return snap;
}

var api={labelRectVisible:labelRectVisible,labelFade:labelFade,
 spriteScreenHalfSize:spriteScreenHalfSize,
 terrainOccluded:terrainOccluded,CLEARANCE:CLEARANCE,
 cullSiteTags:cullSiteTags,createTagCullScratch:createTagCullScratch,
 TAG_CULL_MAX:TAG_CULL_MAX,walkStats98:walkStats98};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseLabels=api;
})(typeof window!=='undefined'?window:globalThis);
