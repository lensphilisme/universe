/* Crew Dragon V60 propulsion. SI. Pressure-fed MMH/NTO, shared inventory.
 * Universe approximation: cant, port layout, CG and escape pulse are a
 * functional simulation, not measured SpaceX installation coordinates.
 * Body coordinates: +Z aft. Map to V60 with (x,y,z) -> (x,-z,y). */
(function(root){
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
const G=9.80665, CAPACITY=2562, CG=2.18821655;
const quadAngles=[45,135,225,315], ports=[];
const scale=(v,k)=>v.map(x=>x*k),sum=(a,b)=>a.map((x,i)=>x+b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>scale(v,1/(Math.hypot(...v)||1));
for(const [i,angle] of quadAngles.entries()){
 const a=angle*Math.PI/180,r=[Math.cos(a),Math.sin(a),0],t=[-r[1],r[0],0];
 function add(kind,radius,offset,height,out,along,aft,size){
  const exhaust=unit(sum(sum(scale(r,out),scale(t,along)),[0,0,aft]));
  const position=sum(sum(scale(r,radius),scale(t,offset)),[0,0,CG-height]);
  const abort=kind.startsWith('super');
  ports.push({name:'quad'+(i+1)+'_'+kind,quad:i+1,angle,position,exhaust,thrust:scale(exhaust,-1),
    radius:size,forceN:abort?71000:400,abort,kind});
 }
 // Paired bells straddle each radial plane. Opposite quads cancel
 // residual moments. Aft exits stand proud of the maximum skirt radius.
 for(const s of [-1,1])add('superdraco_'+(s<0?'a':'b'),1.955,.148*s,1.025,.66,0,1,.125);
 add('draco_axial_aft',1.925,0,.704,.105,0,1,.041);
 add('draco_axial_fore',1.895,0,1.69,.19,0,-1,.041);
 for(const s of [-1,1])add(s<0?'draco_tan_neg':'draco_tan_pos',1.885,.43*s,1.285,0,s,0,.04);
}
const sets={aft:[2,8,14,20],fore:[3,9,15,21],rollPlus:[4,16],rollMinus:[5,17],
 pitchPlus:[2,15],pitchMinus:[3,14],yawPlus:[8,21],yawMinus:[9,20],
 abort:[0,1,6,7,12,13,18,19],off:[]};
/* deep-local-101: ports/sets are exported; one poisoned entry
 * (forceN, an extra abort index in aft) repriced every wrench,
 * pulse and plume. Freeze the catalogue like vehicles (98).
 * Own-property mode lookup: sets['constructor'] is the
 * inherited Object function — wrench/pulse threw iterating it
 * and the plume update threw on firing.forEach. */
for(const port of ports){Object.freeze(port.position);Object.freeze(port.exhaust);Object.freeze(port.thrust);Object.freeze(port);}
Object.freeze(ports);
for(const k of Object.keys(sets))Object.freeze(sets[k]);
Object.freeze(sets);
const setFor=mode=>Object.prototype.hasOwnProperty.call(sets,mode)?sets[mode]:null;
function wrench(mode,power=1){
 let force=[0,0,0],torque=[0,0,0],rated=0;
 for(const i of setFor(mode)||[]){ /* deep-local-101 */
  const p=ports[i],n=p.forceN*(Number.isFinite(power)?Math.min(1,Math.max(0,power)):0),f=scale(p.thrust,n); /* deep-local-91 NaN power poisoned force/torque */
  force=sum(force,f);torque=sum(torque,cross(p.position,f));rated+=n;
 }
 return {force,torque,rated};
}

/* deep-local-153 condition-driven per-port state. The 24 catalogue
 * ports are individual physical components: health, feed, valve,
 * temperature, leak/shutdown and plume all derive from actual
 * commanded throttle, ambient pressure and propellant state.
 * SuperDraco is eligible only in an explicit abort context. */
const Components=root.UniverseComponents||
 (typeof require==='function'?require('./universe-components.js'):null);
function ensureState(holder){
 if(!holder||typeof holder!=='object')return null;
 let a=holder.capsuleAssembly||holder.assembly||null;
 if(holder.kind==='capsule'&&Array.isArray(holder.components))a=holder;
 if(!a&&Components){
  a=Components.createAssembly('capsule','capsule');
  holder.capsuleAssembly=a;
 }
 if(a&&holder!==a)holder.capsuleAssembly=a;
 let state=holder.dracoState;
 if(!state||!Array.isArray(state.ports)||state.ports.length!==24){
  state={ports:ports.map((port,i)=>{
   const c=a?.byId?.[port.name];
   if(c){c.index=i;c.ratedThrustN=port.forceN;c.abortOnly=port.abort;return c;}
   return {id:port.name,index:i,kind:'port',health:1,damage:0,
    temperatureK:290,peakTemperatureK:290,heatDoseJm2:0,glow:0,char:0,
    deformation:0,detached:false,destroyed:false,ruptured:false,
    shutdown:false,leakKgS:0,thrustFactor:1,feedFactor:1,
    commandedThrottle:0,actualThrottle:0,actualThrustN:0,
    firingSeconds:0,plume:null,ratedThrustN:port.forceN,
    abortOnly:port.abort,softK:950,failK:1900};
  }),allocation:null};
  holder.dracoState=state;
 }
 return state;
}
function feedFactorFor(holder,state){
 const a=holder?.capsuleAssembly||holder?.assembly||
  (holder?.kind==='capsule'?holder:null);
 const feed=a?.byId?.feed;
 let f=Number.isFinite(holder?.feedFactor)?holder.feedFactor:1;
 if(feed){
  f*=Math.max(0,Math.min(1,feed.health));
  if(feed.ruptured)f*=.18;
  if(feed.destroyed)f=0;
 }
 if(holder?.destroyed||a?.byId?.shell?.destroyed)f=0;
 return Math.max(0,Math.min(1,f));
}
function portFactor(c,feed,ambientPressurePa){
 if(!c||c.shutdown||c.destroyed||c.detached)return 0;
 const health=Math.max(0,Math.min(1,(c.health-.22)/.78));
 const pRatio=Math.max(0,Math.min(1,
  (Number.isFinite(ambientPressurePa)?ambientPressurePa:0)/101325));
 const ambient=c.abortOnly?1+.06*(1-pRatio):1-.05*pRatio;
 return health*feed*ambient;
}
function allocate(opts={}){
 const holder=opts.prop||opts.holder||opts.state||{};
 const state=ensureState(holder);
 const mode=opts.mode||'off';
 const power=Math.max(0,Math.min(1,Number.isFinite(opts.power)?opts.power:0));
 const dt=Math.max(0,Math.min(60,Number.isFinite(opts.dt)?opts.dt:0));
 const ambientPressurePa=Number.isFinite(opts.ambientPressurePa)?
  opts.ambientPressurePa:(Components?Components.ambient(opts.altitudeM||0).pressurePa:0);
 const feed=feedFactorFor(holder,state);
 const fuel=Number.isFinite(opts.propellantKg)?Math.max(0,opts.propellantKg):
  Number.isFinite(holder.fuelKg)?Math.max(0,holder.fuelKg):Infinity;
 const abortContext=opts.abortContext===true||mode==='abort'&&opts.abort===true;
 const eligible=ports.map((port,i)=>i).filter(i=>
  abortContext?ports[i].abort:!ports[i].abort);
 let desiredForce=opts.desiredForce,desiredTorque=opts.desiredTorque;
 const prior=new Array(24).fill(0);
 if(!desiredForce&&!desiredTorque){
  const w=wrench(mode,power);desiredForce=w.force;desiredTorque=w.torque;
  for(const i of setFor(mode)||[])prior[i]=power;
 }
 desiredForce=desiredForce||[0,0,0];desiredTorque=desiredTorque||[0,0,0];
 const active=power>0||Math.hypot(...desiredForce)>0||
  Math.hypot(...desiredTorque)>0;
 const x=new Array(24).fill(0);
 if(active&&fuel>0&&feed>0){
  const scaleF=abortContext?71000:400,scaleT=scaleF*2;
  const cols=eligible.map(i=>{
   const port=ports[i],c=state.ports[i];
   const f=scale(port.thrust,port.forceN*portFactor(c,feed,ambientPressurePa));
   return {i,f,t:cross(port.position,f)};
  });
  for(const col of cols)x[col.i]=prior[col.i];
  const residual=()=>{
   const r=[desiredForce[0]/scaleF,desiredForce[1]/scaleF,desiredForce[2]/scaleF,
    desiredTorque[0]/scaleT,desiredTorque[1]/scaleT,desiredTorque[2]/scaleT];
   for(const col of cols){
    const v=x[col.i];if(!v)continue;
    r[0]-=col.f[0]*v/scaleF;r[1]-=col.f[1]*v/scaleF;r[2]-=col.f[2]*v/scaleF;
    r[3]-=col.t[0]*v/scaleT;r[4]-=col.t[1]*v/scaleT;r[5]-=col.t[2]*v/scaleT;
   }
   return r;
  };
  // Bounded deterministic coordinate descent: compensation for a
  // damaged port happens only inside the real wrench limits, with a
  // small prior penalty so healthy named sets stay the named set.
  for(let sweep=0;sweep<36;sweep++){
   let changed=0;
   for(const col of cols){
    const a=[col.f[0]/scaleF,col.f[1]/scaleF,col.f[2]/scaleF,
     col.t[0]/scaleT,col.t[1]/scaleT,col.t[2]/scaleT];
    const denom=a.reduce((q,v)=>q+v*v,0)+.015;
    if(!(denom>0))continue;
    const r=residual();
    const grad=a.reduce((q,v,j)=>q+v*r[j],0)-.015*(x[col.i]-prior[col.i]);
    const next=Math.max(0,Math.min(1,x[col.i]+grad/denom));
    changed=Math.max(changed,Math.abs(next-x[col.i]));x[col.i]=next;
   }
   if(changed<1e-7)break;
  }
 }
 for(let i=0;i<24;i++)if(x[i]<1e-4)x[i]=0; /* valve deadband: no decorative micro-plumes */
 const isp=abortContext?235:300;
 let mdot=0;
 const prelim=state.ports.map((c,i)=>{
  const f=portFactor(c,feed,ambientPressurePa);
  const thrust=ports[i].forceN*x[i]*f;
  mdot+=thrust/(isp*G);return thrust;
 });
 if(dt>0&&mdot>0&&fuel<mdot*dt){
  const k=fuel/(mdot*dt);for(let i=0;i<24;i++)x[i]*=k;mdot*=k;
 }
 let force=[0,0,0],torque=[0,0,0],actualThrustN=0,spent=0;
 const portStates=state.ports.map((c,i)=>{
  const result=Components?Components.stepEngine(c,{
   throttle:x[i],dt,ratedThrustN:ports[i].forceN,ispS:isp,
   feedFactor:feed,propellantKg:fuel>0?Infinity:0,
   environment:{altitudeM:opts.altitudeM||0,ambientPressurePa}
  }):{actualThrustN:prelim[i],mdotKgS:prelim[i]/(isp*G),plume:null};
  const f=scale(ports[i].thrust,result.actualThrustN);
  force=sum(force,f);torque=sum(torque,cross(ports[i].position,f));
  actualThrustN+=result.actualThrustN;spent+=result.mdotKgS*dt;
  return {index:i,name:ports[i].name,quad:ports[i].quad,
   kind:ports[i].kind,abort:ports[i].abort,
   commandedThrottle:x[i],actualThrottle:c.actualThrottle,
   actualThrustN:result.actualThrustN,mdotKgS:result.mdotKgS,
   health:c.health,damage:c.damage,temperatureK:c.temperatureK,
   shutdown:c.shutdown,destroyed:c.destroyed,detached:c.detached,
   leakKgS:c.leakKgS||0,plume:result.plume};
 });
 if(opts.debit&&spent>0&&Number.isFinite(holder.fuelKg)){
  holder.fuelKg=Math.max(0,holder.fuelKg-spent);
  if(holder.spacecraft==='crew-dragon')sync(holder);
 }
 const allocation={mode:active?mode:'off',power,
  abort:abortContext,force,torque,actualThrustN,
  mdotKgS:dt>0?spent/dt:mdot,spentKg:spent,dt,
  ambientPressurePa,feedFactor:feed,ports:portStates,
  residualForce:[desiredForce[0]-force[0],desiredForce[1]-force[1],
   desiredForce[2]-force[2]],
  residualTorque:[desiredTorque[0]-torque[0],
   desiredTorque[1]-torque[1],desiredTorque[2]-torque[2]]};
 state.allocation=allocation;
 if(holder&&typeof holder==='object'){
  holder.dracoAllocation=allocation;
  if(!opts._capability)holder.availableThrustN=capability(holder,'aft',ambientPressurePa).actualThrustN;
 }
 return allocation;
}
function capability(holder,mode='aft',ambientPressurePa=0){
 // Dry allocation at dt=0: no fuel debit, no thermal advance.
 const state=ensureState(holder);
 const saved=state.allocation;
 const a=allocate({prop:holder,mode,power:1,dt:0,
  ambientPressurePa,abort:mode==='abort',abortContext:mode==='abort',
  propellantKg:Number.isFinite(holder?.fuelKg)?holder.fuelKg:Infinity,_capability:true});
 state.allocation=saved;
 if(holder)holder.dracoAllocation=saved;
 return a;
}
function portSummary(holder){
 const state=ensureState(holder);
 return state?state.ports.map((c,i)=>({index:i,name:ports[i].name,
  abort:ports[i].abort,health:c.health,damage:c.damage,
  temperatureK:c.temperatureK,shutdown:c.shutdown,
  destroyed:c.destroyed,detached:c.detached,leakKgS:c.leakKgS||0,
  actualThrottle:c.actualThrottle,actualThrustN:c.actualThrustN,
  plume:c.plume})):[]; 
}

// Universe approximation. Six-second escape window, constant 235 s Isp.
// Flow follows gross chamber thrust. RK4 gets the net axial component.
const escape=wrench('abort');
function abortStep(remaining,dt,fuel,opts={}){
 if(!Number.isFinite(remaining)||!Number.isFinite(dt)||!Number.isFinite(fuel)||!(dt>0))
  return {mode:'off',power:0,thrustN:0,spent:0};
 const holder=opts.prop||opts.holder||{fuelKg:fuel};
 if(!Number.isFinite(holder.fuelKg))holder.fuelKg=fuel;
 const cap=capability(holder,'abort',opts.ambientPressurePa??101325);
 const mdot=cap.mdotKgS;
 const span=mdot>0?Math.min(Math.max(0,remaining),dt,Math.max(0,fuel)/mdot):0;
 const power=dt>0?span/dt:0;
 const allocation=span>0?allocate({prop:holder,mode:'abort',power:1,
  dt:span,ambientPressurePa:opts.ambientPressurePa??101325,
  altitudeM:opts.altitudeM||0,abort:true,abortContext:true,
  propellantKg:fuel}):allocate({prop:holder,mode:'off',power:0,dt,
  ambientPressurePa:opts.ambientPressurePa??101325});
 return {mode:power?'abort':'off',power,
  thrustN:-allocation.force[2]*power,spent:allocation.spentKg,
  force:allocation.force,torque:allocation.torque,
  ports:allocation.ports,allocation};
}
function inventory(capsule,declared,shield=0){
 // Baseline wet mass includes the entire onboard supply; do not add it twice.
 if(!Number.isFinite(capsule)||capsule<=CAPACITY)throw new RangeError('Invalid Dragon wet mass');
 const base=capsule,onboardKg=CAPACITY;
 /* deep-local-101: a negative shield extra priced dry mass
  * below zero; flown mass overflowed to Infinity at finite
  * 1e308 inputs. Shield extra is a mass, never negative. */
 const dryKg=base-onboardKg+(Number.isFinite(shield)&&shield>0?shield:0),kitKg=Number.isFinite(declared)?Math.max(0,declared):0,fuelKg=Math.min(Number.MAX_VALUE,onboardKg+kitKg); /* deep-local-91 NaN declared/shield made fuel/dry NaN */
 return {onboardKg,kitKg,dryKg,fuelKg,flownMassKg:Math.min(Number.MAX_VALUE,dryKg+fuelKg)};
}
// Reconcile from total after each integrator debit, including terminal
// partial steps. Kit is consumed first to preserve the onboard reserve.
function sync(p){
 if(!p||p.spacecraft!=='crew-dragon'||!Number.isFinite(p.fuelKg)||!Number.isFinite(p.dryKg))return; /* deep-local-91 */
 /* deep-local-101: onboard NaN poisoned kitKg; negative fuel
  * made onboard negative; onboard above the 2,562 kg tank
  * hid kit fuel in the reserve. Reconcile inside the tank. */
 if(p.fuelKg<0)p.fuelKg=0;
 const onboardIn=Number.isFinite(p.onboardKg)?p.onboardKg:CAPACITY;
 p.onboardKg=Math.max(0,Math.min(CAPACITY,onboardIn,p.fuelKg));
 p.kitKg=Math.max(0,p.fuelKg-p.onboardKg);
 p.massKg=p.dryKg+p.fuelKg;
}
function pulse(p,mode,seconds){
 if(!p||p.spacecraft!=='crew-dragon'||!setFor(mode)||mode==='abort'||mode==='off'||!Number.isFinite(seconds)||!(seconds>0)||!Number.isFinite(p.fuelKg)||!(p.fuelKg>0)||!Number.isFinite(p.dryKg)||!(p.dryKg>0))return null; /* deep-local-91: seconds=Infinity debited full fuel at power 0; deep-local-101: dry NaN debited fuel for NaN dv, inherited mode threw */
 const cap=capability(p,mode,p.ambientPressurePa||0);
 if(!(cap.actualThrustN>0&&cap.mdotKgS>0))return null;
 const dt=Math.min(seconds,p.fuelKg/cap.mdotKgS),m=p.dryKg+p.fuelKg;
 const allocation=allocate({prop:p,mode,power:1,dt,debit:true,
  ambientPressurePa:p.ambientPressurePa||0,altitudeM:p.altitudeM||0});
 if(!(allocation.actualThrustN>0))return null;
 const spent=Math.max(1e-12,m-p.massKg);
 const dvMag=G*300*Math.log(m/p.massKg);
 const fMag=Math.hypot(...allocation.force)||1;
 return {mode,power:dt/seconds,dt,
  dv:scale(allocation.force,dvMag/fMag),
  angularImpulse:scale(allocation.torque,dt),
  force:allocation.force,torque:allocation.torque,
  ports:allocation.ports,allocation,spentKg:spent};
}
// Bank control uses a real couple about the longitudinal axis. Universe
// approximation: solid cylinder inertia, paired valve impulses, 120 ms max
// on-time per control tick. Integrate residual spin even when out of fuel.
function steer(p,rv,dt,maxRate){
 if(!p||!rv)return; /* deep-local-101: null state threw */
 delete p.attitudeJet;
 const delta=rv.bankCommandRad-rv.bankRad,rate=Number.isFinite(rv.rollRate)?rv.rollRate:0;
 if(!Number.isFinite(dt)||!(dt>0)||!Number.isFinite(delta)||!Number.isFinite(rv.bankRad))return; /* deep-local-91: dt=Infinity wrote bankRad=Infinity */
 /* deep-local-101: a negative maxRate steered the bank the
  * wrong way; NaN maxRate silently froze steering; a huge
  * finite dt integrated bankRad to ~1e308 in one tick. The
  * flown cadence is the return substep (<=5 s); cap the
  * integration span there, pulse already caps at 120 ms. */
 if(!Number.isFinite(maxRate)||!(maxRate>0))return;
 dt=Math.min(dt,5);
 if(!Number.isFinite(p.dryKg)||!(p.dryKg>0)||!Number.isFinite(p.fuelKg)||p.fuelKg<0)return;
 const inertia=.5*(p.dryKg+p.fuelKg)*1.85**2;
 const accel=Math.abs(capability(p,'rollPlus',p.ambientPressurePa||0).torque[2])/inertia;
 const desired=Math.sign(delta)*Math.min(maxRate,Math.sqrt(2*accel*Math.abs(delta)),Math.abs(delta)/dt);
 const diff=desired-rate;
 const fired=Math.abs(diff)>1e-7&&pulse(p,diff>0?'rollPlus':'rollMinus',Math.min(dt,.12,Math.abs(diff)/accel));
 const change=fired?fired.angularImpulse[2]/inertia:0;
 rv.rollRate=rate+change;
 rv.bankRad+=rv.rollRate*dt-change*(fired?.dt||0)/2;
 if(fired){
  p.attitudeJet={mode:fired.mode,power:Math.min(1,fired.dt/dt),ports:fired.ports,allocation:fired.allocation,actualThrustN:fired.allocation.actualThrustN};
  if(!rv.kitAttached)rv.massKg=rv.trunkJettisoned?9500+p.fuelKg:p.massKg; /* deep-local-44 trunk mass must not creep back via steering sync */
 }
}
// Aft or fore translation from the actual integrated command. Coasting,
// torn-down assemblies, and service engines cannot leave a latched plume.
function command(prop){
 if(!prop||prop.spacecraft!=='crew-dragon')return null;
 if(prop.dracoAllocation&&prop.dracoAllocation.actualThrustN>0)
  return prop.dracoAllocation;
 if(!Number.isFinite(prop.actualThrustN)||!(prop.actualThrustN>0))
  return prop.attitudeJet?.actualThrustN>0?prop.attitudeJet:null;
 // A caller that set actualThrustN without allocating gets a dry
 // allocation for display; flown paths allocate in propulsionSync.
 const mode=prop.jetMode==='fore'?'fore':'aft';
 const cap=capability(prop,mode,prop.ambientPressurePa||0);
 const power=cap.actualThrustN>0?
  Math.min(1,prop.actualThrustN/cap.actualThrustN):0;
 return power>0?allocate({prop,mode,power,dt:0,
  ambientPressurePa:prop.ambientPressurePa||0}):null;
}
// All nozzle origins are at their exit plane. +Z of each mesh points
// downstream. A single lathed profile supplies all throats, collars and lips.
function geometry(T){
 const xyz=[],rgb=[],index=[];
 function ring(fn,color,count){
  const first=xyz.length/3,c=new T.Color(color);
  for(let j=0;j<count;j++){
   xyz.push(...fn(j));rgb.push(c.r,c.g,c.b);
   if(first){const a=first+j,b=first+(j+1)%count;index.push(a-count,b-count,a,b-count,b,a);}
  }
 }
 function finish(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(index);
  g.computeVertexNormals();xyz.length=rgb.length=index.length=0;return g;
 }
 const profile=[
  [.001,-1.85,0x181817],[.87,-1.85,0x373737],[.87,-1.7,0x6d6963],[.65,-1.68,0x292621],
  [.65,-1.48,0x696663],[.76,-1.46,0xc8c3b9],[.76,-1.37,0x514f4c],[.68,-1.36,0x353334],
  [.85,-.97,0x686760],[.98,-.93,0xddd5c8],[.98,-.86,0x656362],[.87,-.84,0x3a3736],
  [.89,-.7,0x827869],[.985,-.68,0xc8c4bc],[.985,-.62,0x555452],[.9,-.61,0x343131],
  [.94,-.39,0x756f63],[1,-.36,0xc9beb0],[1,-.31,0x626064],[.95,-.3,0x302b29],
  [1,-.04,0x868277],[1,0,0xfff6e0],[.924,0,0xc4b89d],[.921,-.04,0x514838],
  [.84,-.39,0x302726],[.63,-.84,0x1d191a],[.38,-1.22,0x090a0c],[0,-1.23,0x030405]];
 for(const [r,z,c] of profile)ring(j=>[Math.cos(j*Math.PI/24)*r,Math.sin(j*Math.PI/24)*r,z],c,48);
 const bell=finish();
 // Recess liner, beveled thermal lip and ceramic rails, curved to the
 // existing lower wall. Four copies share the same vertex data.
 const outline=[[-.45,.56],[-.44,.81],[-.36,1.54],[-.29,1.75],[-.23,1.81],[.23,1.81],[.29,1.75],[.36,1.54],[.44,.81],[.45,.56],[.36,.52],[-.36,.52]];
 for(const [sz,depth,c] of [[1.08,-.138,0x676971],[1.04,-.018,0xd6d9df],[1.02,-.008,0xe9edf2],[1,.002,0xf6f6f6],[.97,.001,0xbac0cb],[.94,-.006,0x484951],[.92,-.012,0x14151b],[.86,-.012,0x07090d],[.8,-.016,0x202027],[.01,-.016,0x0a0a0e],[0,-.016,0x111318]]){
  ring(j=>{let [x,h]=outline[j];x*=sz;h=1.16+(h-1.16)*sz;
   return [x,h,1.878+depth-.15*x*x-.033*(h-1.1)];},c,outline.length);
 }
 const housing=finish();
 // An asymmetric saddle spans the original unpopulated cutout to the
 // diagonal mount without modifying any authored vertices or UVs.
 const contours=[[.39,1.834,.63],[.45,1.878,.63],[.5,1.884,.63],[.56,1.901,.62],
 [1.1,1.897,.60],[1.46,1.894,.57],[1.76,1.89,.51],[1.88,1.882,.46],[1.91,1.84,.44],[1.94,1.7,.39]];
 for(let j=0;j<contours.length;j++){
  const [h,r,span]=contours[j];
  // Endpoints meet under the housing. Drop the outer rim into the wall.
  ring(i=>{
   const a=span*Math.min(1,i/19),rad=i===20?r-.25:r-.062*Math.max(0,1-i/9);
   return [rad*Math.sin(a),h,rad*Math.cos(a)];
  },j<2?0x272932:j<4?0x484850:0xcfd1d3,21);
 }
 // Omit wraparound triangles between open arc endpoints.
 const saddle=finish();saddle.setIndex(Array.from(saddle.index.array).filter((_,i)=>Math.floor(i/6)%21!==20));
 return {bell,housing,saddle};
}
const map=v=>[v[0],-v[2],v[1]];
function matrices(T){
 const axis=new T.Vector3(0,0,1);
 return ports.map(p=>new T.Matrix4().compose(new T.Vector3(...map(p.position)),
  new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(...map(p.exhaust))),
  new T.Vector3().setScalar(p.radius)));
}
function mount(T,i){
 const a=(quadAngles[i]||0)*Math.PI/180; /* deep-local-101: out-of-range quad NaN matrix */
 return new T.Matrix4().makeRotationY(Math.PI/2-a).setPosition(0,-CG,0);
}
// One pooled, depth-tested plume pass. Transparent side walls carry
// turbulent emission with rapid axial advection and a soft downstream falloff.
function makePlumes(T){
 const g=new T.CylinderGeometry(1,3.7,1,28,16,true);
 // Cylinder bottom is the wide downstream end; rotate it toward +Z.
 g.translate(0,-.5,0).rotateX(-Math.PI/2);
 const clock={value:0},hot={value:0},gain={value:0};
 const powerAttr=new (T.InstancedBufferAttribute||T.Float32BufferAttribute)(new Float32Array(24),1);
 const hotAttr=new (T.InstancedBufferAttribute||T.Float32BufferAttribute)(new Float32Array(24),1);
 g.setAttribute?.('aPower',powerAttr);g.setAttribute?.('aHot',hotAttr);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{clock,hot,gain},vertexShader:`
 varying vec3 vPos;varying float seed,edge,vHot,vPower;uniform float clock;attribute float aPower;attribute float aHot;
 void main(){
  vec3 dir=normalize(mat3(modelViewMatrix)*instanceMatrix[2].xyz);
  vec3 view=normalize(-(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz);
  vec3 radial=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(position.xy,0.));
  edge=dot(radial,normalize(cross(dir,view)+vec3(.000001)));
  vPos=position;seed=instanceMatrix[3].x*7.7+instanceMatrix[3].z*12.87;
  float z=clamp(position.z,0.,1.); float a=atan(position.y,position.x);
  float flutter=sin(a*5.+z*19.-clock*23.+seed)*.16+sin(a*9.-z*27.+clock*31.)*.09+sin(a*17.+z*41.-clock*47.+seed*2.)*.05;
  vHot=aHot;vPower=aPower;
  vec3 displaced=position; displaced.xy*=1.+aHot*z*(.62+flutter)+ (1.-aHot)*z*.18;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(displaced,1.);
 }`,
 fragmentShader:`
 varying vec3 vPos;varying float seed,edge,vHot,vPower;uniform float clock;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
  float z=clamp(vPos.z,0.,1.);
  
  float q=abs(edge);
  float hot=vHot;float arc=atan(vPos.y,vPos.x),t=clock*(13.+hot*7.);
  float n=noise(vec2(arc*3.+seed,z*10.-t))*.63+noise(vec2(arc*8.+seed,z*28.-t*1.8))*.37;
  float tail=pow(1.-z,mix(2.2,1.45,hot)),streak=.42+.92*n;
  float shock=exp(-5.*z)*(.5+.5*cos(z*45.-n*1.5));
  vec3 cold=mix(vec3(.58,.55,.50),vec3(.99,.96,.90),exp(-z*15.));
  vec3 flame=mix(vec3(1.,.22,.045),vec3(1.,.83,.43),tail*streak);
  vec3 tint=mix(cold,flame,hot);
  float sigma=mix(.78,.53,hot)-.20*z+(n-.5)*mix(.5,.34,hot);
  float glow=exp(-q*q/(sigma*sigma));
  float core=exp(-q*q*11.)*exp(-z*5.);
  float shear=noise(vec2(arc*13.+seed,z*42.-t*2.3));
  float a=tail*streak*(glow*(.57+shock)*mix(.65,1.3,shear)+1.5*core)*sqrt(max(vPower,0.))*(1.-smoothstep(.79,1.,q));
  gl_FragColor=vec4(tint,a*mix(.15,2.15,hot));
 }`});
 const mesh=new T.InstancedMesh(g,material,24);mesh.name='Dragon pooled exhaust';mesh.visible=false;
 mesh.frustumCulled=false;mesh.renderOrder=4;
 return {mesh,clock,hot,gain,powerAttr,hotAttr};
}
const rigs=new WeakMap();
function saddles(T,saddle){
 // A reflected instance would invert front-face winding. Mirror vertices
 // into one static geometry instead, preserving one draw per material.
 const skirts=new T.BufferGeometry(),F=[],B=[],C=[];
 for(let i=0;i<4;i++){
  const matrix=mount(T,i),v=new T.Vector3(),base=B.length/3;
  for(let j=0;j<saddle.attributes.position.count;j++){
   v.fromBufferAttribute(saddle.attributes.position,j);
   if(i%2)v.x=-v.x;
   B.push(...v.applyMatrix4(matrix).toArray());
  }
  C.push(...saddle.attributes.color.array);
  for(let j=0;j<saddle.index.count;j+=3){
   const tri=Array.from(saddle.index.array.subarray(j,j+3),x=>base+x);
   F.push(...(i%2?tri.reverse():tri));
  }
 }
 skirts.setAttribute('position',new T.Float32BufferAttribute(B,3));skirts.setAttribute('color',new T.Float32BufferAttribute(C,3));
 skirts.setIndex(F);skirts.computeVertexNormals();saddle.dispose();
 return skirts;
}
function attach(T,section){
 if(!section||!section.root)return;
 const body=section.root;
 if(rigs.has(body))return rigs.get(body);
 const group=new T.Group();group.name='Dragon propulsion';
 // The asymmetric solar fin biases the total assembly bounding box.
 // Take the centre of the capsule panels alone for the thrust axis.
 const box=new T.Box3();for(const sample of section.samples)if(/^dragon_capsule_surface/i.test(sample.name)){
  for(const p of sample.bounds)box.expandByPoint(new T.Vector3(...p));
 }
 if(box.isEmpty())return;
 box.getCenter(group.position);group.position.y=section.y+CG;body.add(group);
 walk98(body,o=>{if(o.isMesh&&/dragon_(?:capsule|outer)_surface/i.test(o.name)){if(o.geometry?.index)o.geometry.computeVertexNormals();const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(m&&'flatShading' in m){m.flatShading=false;if('roughness' in m)m.roughness=Math.min(m.roughness??.45,.42);m.needsUpdate=true;}}});
 const {bell,housing,saddle}=geometry(T),matricesLocal=matrices(T);
 const nozzles=new T.InstancedMesh(bell,new T.MeshStandardMaterial({vertexColors:true,metalness:.82,roughness:.34,flatShading:false,envMapIntensity:.85,side:T.DoubleSide}),24);
 const pods=new T.InstancedMesh(housing,new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.06,flatShading:false,envMapIntensity:.7,side:T.DoubleSide}),4);
 nozzles.name='Dragon bells';pods.name='Dragon quad fairings';
 for(let i=0;i<4;i++)pods.setMatrixAt(i,mount(T,i));
 ports.forEach((p,i)=>{
  nozzles.setMatrixAt(i,matricesLocal[i]);
  const marker=new T.Object3D();marker.name=p.name;marker.matrixAutoUpdate=false;
  marker.matrix.copy(matricesLocal[i]);marker.matrix.decompose(marker.position,marker.quaternion,marker.scale);
  marker.userData={...p,exhaustLocal:map(p.exhaust)};group.add(marker);
 });
 const skirts=saddles(T,saddle);
 const rails=new T.Mesh(skirts,pods.material);rails.name='Quad mounting saddles';
 group.add(pods,nozzles,rails);group.updateMatrix();updateMatrixWorld98(group,true);
 let plumes,m=new T.Matrix4(),k=new T.Vector3(),zeroM=new T.Matrix4();if(zeroM.makeScale)zeroM.makeScale(0,0,0);else if(zeroM.compose)zeroM.compose(new T.Vector3(),new T.Quaternion(),new T.Vector3(0,0,0));
 const nozzleColor=new T.Color();
 function update(state,time){
  const allocation=state?.ports?state:null;
  const firing=(allocation?allocation.ports.filter(q=>q.actualThrustN>0&&q.plume):
   (setFor(state?.mode)||[]).map(i=>({index:i,
    actualThrustN:ports[i].forceN*(state?.power||0),
    actualThrottle:state?.power||0,
    plume:{lengthM:ports[i].abort?6.5:1.0,widthM:ports[i].abort?1.0:.16,
     brightness:Math.sqrt(Math.max(0,state?.power||0)),hot:ports[i].abort}})))
   .filter(q=>q.actualThrustN>0&&Number.isFinite(q.plume.brightness));
  // Nozzle char/glow/detachment from the same port components.
  const holderPorts=state?.ports||null;
  if(holderPorts){
   let dirty=false;
   for(const q of holderPorts){
    const c=q;
    if(c.detached||c.destroyed){nozzles.setMatrixAt(q.index,zeroM);dirty=true;}
    else nozzles.setMatrixAt(q.index,matricesLocal[q.index]);
    const char=Math.max(0,Math.min(1,c.damage||0));
    const glow=Math.max(0,Math.min(1,(c.temperatureK-760)/1250||0));
    nozzleColor.setRGB(1-char*.75+glow*.9,1-char*.78+glow*.35,
     1-char*.8+glow*.08);
    if(nozzles.setColorAt)nozzles.setColorAt(q.index,nozzleColor);
   }
   nozzles.instanceMatrix.needsUpdate=true;
   if(nozzles.instanceColor)nozzles.instanceColor.needsUpdate=true;
  }
  if(!firing.length||!group.visible){if(plumes)plumes.mesh.visible=false;return;}
  if(!plumes){plumes=makePlumes(T);group.add(plumes.mesh);}
  const {mesh,clock,powerAttr,hotAttr}=plumes;
  mesh.visible=true;mesh.count=firing.length;
  if(Number.isFinite(time))clock.value=time%300;
  firing.forEach((q,j)=>{
   const port=ports[q.index],plume=q.plume;
   const width=Math.max(.55,Math.min(2.4,
    (plume.widthM||.16)/Math.max(.01,port.radius)/3.7));
   const length=Math.max(2,(plume.lengthM||1)/Math.max(.01,port.radius));
   m.copy(matricesLocal[q.index]).scale(k.set(width,width,length));
   mesh.setMatrixAt(j,m);
   powerAttr.array[j]=(Math.max(0,Math.min(1,
    plume.brightness??q.actualThrottle??0)));
   hotAttr.array[j]=(plume.hot?1:0);
  });
  mesh.instanceMatrix.needsUpdate=true;
  powerAttr.needsUpdate=true;hotAttr.needsUpdate=true;
 }
 const rig={group,update};rigs.set(body,rig);return rig;
}
function pose(model,state,time){
 const body=find98(model,'Falcon9Crew_DragonExterior');if(body)rigs.get(body)?.update(state,time);
}
const api={CAPACITY,ports,sets,wrench,ensureState,allocate,capability,portSummary,abortStep,inventory,sync,pulse,steer,command,attach,pose,geometry,matrices,mount,saddles,CG,walkStats98};
root.UniverseDraco=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis==='undefined'?window:globalThis);
