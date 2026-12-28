
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseSceneLOD = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';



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



  var CABIN_VIEWS = ['cabin', 'screens', 'window-fwd', 'window-side'];




  var MERLIN_HIDE_PX = 14, MERLIN_SHOW_PX = 18;

  var DETAIL_HIDE_PX = 0.5, DETAIL_SHOW_PX = 1.25;



  var SITE_RANGE = { tree: 1500, fence: 1500, mash: 1500, vehicle: 1500, grass: 600, detail: 600 };
  var SITE_HYSTERESIS = 1.1;
  Object.freeze(SITE_RANGE);

  var CABIN_RE = /DragonCabin_Interior/i;
  var SEAT_RE = /Four_independent_seat_assemblies/i;
  var CONSOLE_RE = /Flight_display_console/i;
  var PLANT_RE = /^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i;
  var FENCE_RE = /^env_dl_fence_\d+_\d+$/i;
  var SCATTER_RE = /^(?:env_grass_cards|env_scrub_patches|env_puddles)$/i;
  var MASH_RE = /^MASH\d+_/i;
  var VEHICLE_RE = /^(?:env_dl_)?(?:car|truck|pickup|suv|van|vehicle|sedan|bus|service_truck)(?:[_ .-]?\d+)*$/i;
  var EFFECT_RE = /flame|exhaust|plume|smoke|water|deluge/i;
  var ENGINE_NAME_RE = /turbopump|injector|engine|merlin|octaweb|chamber|gimbal/i;
  var BOOSTER_NAME = 'V26_Booster_visual_ROOT';
  var UPPER_NAME = 'V26_Upper_stack_visual_ROOT';

  function isCabinView(view) { return CABIN_VIEWS.indexOf(view) >= 0; }



  function pixelsFor(radius, dist, focal) {




    if (!(radius > 0) || !(dist > 0) || !(focal > 0) ||
        !isFinite(radius) || !isFinite(focal)) return Infinity;
    return 2 * radius * focal / Math.max(1, dist - radius);
  }
  function focalPx(viewportH, fovDeg) {




    var h = (isFinite(viewportH) && viewportH > 0) ? Math.min(65536, Math.max(1, viewportH)) : 780;
    var fovDegOk = (isFinite(fovDeg) && fovDeg > 0 && fovDeg < 180) ? fovDeg : 60;
    var fov = fovDegOk * Math.PI / 360;
    return h / (2 * Math.tan(fov));
  }


  var MAX_WALK_NODES = 250000;
  var WALK_PRUNE = {}, WALK_STOP = {};
  function walkBounded(root, ctx, fn, stats) {
    if (!root || typeof root !== 'object') return;
    var seen = new Set(), stack = [{ o: root, ctx: ctx, depth: 0 }], walked = 0;
    while (stack.length) {
      var item = stack.pop(), o = item.o;
      if (!o || typeof o !== 'object') continue;
      if (seen.has(o)) { if (stats) stats.sharedSkipped++; continue; }
      if (walked >= MAX_WALK_NODES) {
        if (stats) stats.truncated += 1 + stack.length;
        break;
      }
      seen.add(o); walked++;
      if (stats && item.depth > stats.maxDepth) stats.maxDepth = item.depth;
      var childCtx = fn(o, item.ctx, item.depth);
      if (childCtx === WALK_STOP) return;
      if (childCtx === WALK_PRUNE) continue;
      var kids = Array.isArray(o.children) ? o.children : [];
      for (var i = kids.length - 1; i >= 0; i--) {
        stack.push({ o: kids[i], ctx: childCtx, depth: item.depth + 1 });
      }
    }
  }
  function named(root, name, stats) {
    var hit = null;
    walkBounded(root, null, function (o) {
      if (o.name === name) { hit = o; return WALK_STOP; }
      return null;
    }, stats);
    return hit;
  }




  function boxSane(root, stats) {
    var st = { truncated: 0, sharedSkipped: 0, maxDepth: 0 };
    walkBounded(root, null, function () { return null; }, st);
    if (st.truncated || st.sharedSkipped || st.maxDepth > 2000) {
      if (stats) {
        stats.truncated += st.truncated + (st.maxDepth > 2000 ? 1 : 0);
        stats.sharedSkipped += st.sharedSkipped;
      }
      return false;
    }
    return true;
  }

  function createController(T, opts) {
    opts = opts || {};










    var constrained = opts.constrained !== undefined ? !!opts.constrained :
      (typeof navigator !== 'undefined' &&
        (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') ||
         (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)));





    function budgetOpt(v, dflt) { return (v === Infinity || (isFinite(v) && v > 0)) ? v : dflt; }
    var revealBudget = budgetOpt(opts.revealBudget, constrained ? 16 : Infinity);
    var revealIntervalMs = (isFinite(opts.revealIntervalMs) && opts.revealIntervalMs > 0) ?
      Math.min(5000, opts.revealIntervalMs) : 100;

    var cabinRevealBudget = budgetOpt(opts.cabinRevealBudget, constrained ? 4 : Infinity);

    var merlinRevealBudget = budgetOpt(opts.merlinRevealBudget, constrained ? 4 : Infinity);





    var siteRevealBudget = budgetOpt(opts.siteRevealBudget, constrained ? 4 : Infinity);
    var restoreCooldownUntil = -Infinity;












    var pendingCap = budgetOpt(opts.pendingCap, constrained ? 256 : Infinity);
    var revealDrawBudget = budgetOpt(opts.revealDrawBudget, constrained ? 8 : Infinity);
    var revealTimeBudgetMs = (isFinite(opts.revealTimeBudgetMs) && opts.revealTimeBudgetMs > 0) ?
      Math.min(50, opts.revealTimeBudgetMs) : (constrained ? 2 : Infinity);
    var frameEmaMs = null, frameSamples = 0, slowStreak = 0, lastUpdateCallAt = null;
    var governorTier = 'normal', deferredShowCount = 0;
    var lastBatch = { draws: 0, tris: 0, ms: 0, at: null };
    var cabinTriCap = budgetOpt(opts.cabinTriCap, constrained ? 300000 : Infinity);
    var revealTriBudget = budgetOpt(opts.revealTriBudget, constrained ? 200000 : Infinity);
    var merlinTriCap = budgetOpt(opts.merlinTriCap, constrained ? 600000 : Infinity);



    var siteTriCap = budgetOpt(opts.siteTriCap, Infinity);
    var detailTriCap = budgetOpt(opts.detailTriCap, Infinity);
    var lastScanAt=-Infinity,scansSkipped=0;
    var lastRevealAt = -Infinity, pendingShowCount = 0, cabinPendingCount = 0, merlinPendingCount = 0, sitePendingCount = 0;
    var revealedTotal = 0, cabinRevealedTotal = 0, merlinRevealedTotal = 0;
    var lastView = null, viewSwitches = 0, contextRestores = 0;
    var nowFn = opts.now || function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); };
    var records = [];
    var classified = false, rootsKey = null;
    var _keyLunx = null, _keyPad = null, _keyLayer = null, _keyRev = null, _keyGrass = null;
    var cabinRoots = [], cabinOwner = null, cabinLocal = null;
    var bayCenter = null, bayRadius = 0, bayOwner = null;

    var byMesh = new WeakMap();
    var transitions = 0;





















    var churn228 = { rebuilds: 0, preservedHidden: 0, exteriorReveals: 0, exteriorRefused: 0 };
    var _preserve228 = null;
    var _scaleAdopted228 = null, _scalePending228 = null, _scalePendingSince228 = 0;
    var stats = { cabin: 0, merlin: 0, site: 0, detail: 0 };
    var classifyWalk = { truncated: 0, sharedSkipped: 0, maxDepth: 0 };
    var lastReport = null;

    function installAccessor(rec) {
      try {
        Object.defineProperty(rec.o, 'visible', {
          configurable: true, enumerable: true,
          get: function () {
            return rec.baseVisible && !rec.hidden &&
              !(rec.o.userData && rec.o.userData.rigidBatched);
          },
          set: function (v) { rec.baseVisible = !!v; }
        });
        return true;
      } catch (e) { return false; }
    }




    function uninstallAccessor(rec) {
      try {
        Object.defineProperty(rec.o, 'visible', {
          configurable: true, enumerable: true, writable: true,
          value: rec.baseVisible && !(rec.o.userData && rec.o.userData.rigidBatched)
        });
      } catch (e) {   }
    }



    function registerRecord(rec) {
      if (records.length >= 65536) return false;
      if (byMesh.has(rec.o)) return false;
      if (!installAccessor(rec)) return false;

      if (_preserve228) {
        var prev228 = _preserve228.get(rec.o);
        if (prev228) {
          rec.hidden = prev228.hidden; rec.coldSince = prev228.coldSince;
          rec.decided = prev228.decided;
          if (prev228.hidden) churn228.preservedHidden++;
          _preserve228.delete(rec.o);
        }
      }
      byMesh.set(rec.o, rec);
      records.push(rec);
      stats[rec.kind] = (stats[rec.kind] || 0) + 1;
      return true;
    }




    function triCount(o) {
      var g = o && o.geometry;
      if (!g) return 0;
      var n = 0;
      if (g.index && g.index.count) n = g.index.count / 3;
      else if (g.attributes && g.attributes.position) n = (g.attributes.position.count || 0) / 3;
      if (o.isInstancedMesh && o.count > 1) n *= o.count;



      if (!isFinite(n) || n < 0) return 0;
      return Math.min(2147483647, Math.round(n)) || 0;
    }

    function localSphere(o) {
      var g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position) return null;
      if(o.isInstancedMesh){if(!o.boundingSphere)try{o.computeBoundingSphere?.();}catch(e){return null;}var b=o.boundingSphere;return b&&b.center&&Number.isFinite(b.radius)&&b.radius>0?b:null;}
      if (!g.boundingSphere) {
        try { if (g.computeBoundingSphere) g.computeBoundingSphere(); } catch (e) { return null; }
      }
      var s = g.boundingSphere;
      if (!s || !isFinite(s.radius) || !(s.radius > 0) || !s.center ||
          !isFinite(s.center.x) || !isFinite(s.center.y) || !isFinite(s.center.z)) return null;
      return s;
    }




    var _v = null;

    var _refreshGen = 0, _refreshed = new WeakMap(), _inScan = false;
    var _wantShow = [];








    var _chainPool = [], _seenPool = new Set(), _refreshDepth = 0;
    function refreshWorld(o) {





      var pooled = _refreshDepth === 0;
      var chain = pooled ? _chainPool : [], seen = pooled ? _seenPool : new Set(), p = o;
      if (pooled) { chain.length = 0; seen.clear(); }
      _refreshDepth++;
      try {
        while (p && !seen.has(p)) {
          if (_inScan && _refreshed.get(p) === _refreshGen) break;
          seen.add(p);
          if (_inScan) _refreshed.set(p, _refreshGen);
          chain.push(p);
          p = p.parent;
        }
        for (var i = chain.length - 1; i >= 0; i--) {
          if (chain[i].matrixWorld) updateWorldMatrix98(chain[i],false, false);
        }
      } finally {
        _refreshDepth--;
        if (pooled) { chain.length = 0; seen.clear(); }
      }
    }



    function worldCenter(rec) {
      if (rec.static && rec.world) return rec.world;
      if (!T || !T.Vector3) return null;
      if (!_v) _v = new T.Vector3();






      refreshWorld(rec.o);
      return _v.copy(rec.center).applyMatrix4(rec.o.matrixWorld);
    }
    function worldRadius(rec) {
      if(rec.static&&Number.isFinite(rec.worldRadius))return rec.worldRadius;
      var m = rec.o.matrixWorld ? rec.o.matrixWorld.elements : null;
      if (!m) return rec.radius;
      var sx = m[0]*m[0]+m[1]*m[1]+m[2]*m[2], sy = m[4]*m[4]+m[5]*m[5]+m[6]*m[6], sz = m[8]*m[8]+m[9]*m[9]+m[10]*m[10];
      var wr = rec.radius * Math.sqrt(Math.max(sx, sy, sz, 1e-16));
      return isFinite(wr) ? wr : rec.radius;
    }

    function addRecord(o, kind, range, isStatic, cabinTier) {





      if (o.userData && o.userData.rigidBatched) return false;
      var s = localSphere(o);
      if (!s) return false;
      var rec = {
        o: o, kind: kind, range: range || 0, tris: triCount(o),
        center: s.center.clone ? s.center.clone() : { x: s.center.x, y: s.center.y, z: s.center.z },
        radius: s.radius, static: !!isStatic, world: null,











        baseVisible: o.visible !== false,
        hidden: constrained && revealBudget !== Infinity, coldSince:null,
        cabinTier: cabinTier == null ? 2 : cabinTier
      };
      if (isStatic) {
        try {
          refreshWorld(o);
          var w = rec.center.clone ? rec.center.clone() : { x: rec.center.x, y: rec.center.y, z: rec.center.z };
          if (w.applyMatrix4) w.applyMatrix4(o.matrixWorld);
          rec.world = w;
          rec.worldRadius=worldRadius(rec);
        } catch (e) { rec.static = false; }
      }
      return registerRecord(rec);
    }









    var EXTERIOR_KIND242 = { ceramic:1, ablator:1, glass:1, hatch:1,
      seal:1, draco:1, solar:1, radiator:1, tank:1, weld:1,
      thermal:1, fin:1, leg:1, insulation:1, structure:1 };
    var EXTERIOR_NAME242 = /dragon_(?:outer|capsule)_surface|nose_cone_surface|side_hatch_surface|heat.?shield|trunk|tank|barrel|fuselage|skin|outer.?shell|interstage|bulkhead|solar|photovoltaic|radiator|grid.?fin|landing.?leg/i;
    function isVehicleExterior242(o) {
      var fin = o.userData && o.userData.v60Finish;
      if (fin && EXTERIOR_KIND242[fin.kind]) return true;
      return !(fin && fin.kind) && EXTERIOR_NAME242.test(o.name || '');
    }




    function classify(L) {
      if (!L || !T) return 0;
      var layer = L.siteGrade && L.siteGrade.realism ? L.siteGrade.realism.layer : null;









      var kLunx = L.lunxRoot ? (L.lunxRoot.uuid || L.lunxRoot.name || '?') : '-';
      var kPad = L.importedPad ? (L.importedPad.uuid || L.importedPad.name || '?') : '-';
      var kLayer = layer ? (layer.uuid || layer.name || '?') : '-';
      var kRev = L.siteLodRevision || 0;
      var kGrass = L.siteGrade?.realism?.grassTiles?.length || 0;
      if (classified && kLunx === _keyLunx && kPad === _keyPad &&
          kLayer === _keyLayer && kRev === _keyRev && kGrass === _keyGrass)
        return records.length;
      var key = kLunx + '|' + kPad + '|' + kLayer + '|' + kRev + '|' + kGrass;







      if (classified) churn228.rebuilds++;
      _preserve228 = new Map();
      for (var ti = 0; ti < records.length; ti++) {
        _preserve228.set(records[ti].o, { hidden: records[ti].hidden,
          coldSince: records[ti].coldSince, decided: records[ti].decided });
        uninstallAccessor(records[ti]);
      }
      records = []; byMesh = new WeakMap();
      stats = { cabin: 0, merlin: 0, site: 0, detail: 0 };
      cabinRoots = []; cabinOwner=null;cabinLocal=null;bayCenter = null; bayRadius = 0; bayOwner = null;
      classifyWalk = { truncated: 0, sharedSkipped: 0, maxDepth: 0 };
      var booster = named(L.lunxRoot, BOOSTER_NAME, classifyWalk);
      var upper = named(L.lunxRoot, UPPER_NAME, classifyWalk);
      var bayMin = null, bayMax = null;

      function considerCabin(o) {
        if (CABIN_RE.test(o.name || '') || SEAT_RE.test(o.name || '') || CONSOLE_RE.test(o.name || '')) {
          if (cabinRoots.indexOf(o) < 0) cabinRoots.push(o);
          return true;
        }
        return false;
      }
      function visitVehicle(o, root, flags) {
        if (!o.isMesh && !o.isInstancedMesh) return;
        if (EFFECT_RE.test(o.name || '')) return;
        var fin = o.userData && o.userData.v60Finish;
        var inCabin = flags.cabin || flags.seat || flags.console;




        if (/V34_Window_|window.*(?:glass|surround|seal|inlay)/i.test(o.name || '')) return;
        if (inCabin) {









          var tier = (flags.console ||
            /screen|display|console|lcd|monitor/i.test(o.name || '')) ? 0
            : (flags.seat ||
            /liner|window|glass|placard|ceiling|floor|deck|hatch|seat|backing_sector/i.test(o.name || '')) ? 1 : 2;
          addRecord(o, 'cabin', 0, false, tier); return;
        }
        if (fin?.bellExterior || fin?.kind === 'bell' || fin?.region === 'vacuum' || /nozzle|bell/i.test(o.name || '')) return;
        var isMerlin = false;









        if (root === booster && fin && fin.region === 'merlin' &&
            (fin.kind === 'engine' || fin.kind === 'pipe' || fin.kind === 'fastener')) isMerlin = true;


        else if (root === booster && fin && !fin.region && fin.kind === 'engine') isMerlin = true;



        else if ((!fin || !fin.kind) && root === booster && !/nozzle|bell/i.test(o.name || '') &&
            flags.merlin && ENGINE_NAME_RE.test((o.name || '') + ' ' + ((o.material && o.material.name) || ''))) isMerlin = true;
        if (isMerlin) {
          if (addRecord(o, 'merlin', 0, false) && (!fin || fin.kind === 'engine')) {





            try {
              refreshWorld(o);
              var b = boxSane(o, classifyWalk) ? box98(new T.Box3(),o) : null;
              if (b && !b.isEmpty()) {
                var lo = worldToLocal98(booster,b.min.clone()), hi = worldToLocal98(booster,b.max.clone());
                if (!bayMin) { bayMin = lo; bayMax = hi; }
                else { bayMin.min(lo); bayMax.max(hi); }
              }
            } catch (e) {   }
          }
          return;
        }
        if (isVehicleExterior242(o)) return;

        addRecord(o, 'detail', 0, false);
      }



      function walkVehicle(root) {
        walkBounded(root, { cabin: false, seat: false, console: false, merlin: false },
          function (o, inherited) {
            considerCabin(o);
            var flags = o === root ? inherited : {
              cabin: inherited.cabin || CABIN_RE.test(o.name || ''),
              seat: inherited.seat || SEAT_RE.test(o.name || ''),
              console: inherited.console || CONSOLE_RE.test(o.name || ''),
              merlin: inherited.merlin || /merlin|octaweb/i.test(o.name || '')
            };
            visitVehicle(o, root, flags);
            return flags;
          }, classifyWalk);
      }
      if (booster) walkVehicle(booster);
      if (upper) walkVehicle(upper);






      if (upper && cabinRoots.length && T.Box3) {
        try {
          var cbox = null;
          for (var ci = 0; ci < cabinRoots.length; ci++) {
            if (!boxSane(cabinRoots[ci], classifyWalk)) continue;
            var cb = box98(new T.Box3(),cabinRoots[ci]);
            if (cb && !cb.isEmpty()) { if (!cbox) cbox = cb; else cbox.union(cb); }
          }
          if (cbox) {
            var lmin = worldToLocal98(upper,cbox.min.clone()), lmax = worldToLocal98(upper,cbox.max.clone());
            cabinLocal = { center: lmin.clone().add(lmax).multiplyScalar(0.5), radius: Math.max(0.5, lmax.clone().sub(lmin).length() / 2) };
            cabinOwner = upper;
          }
        } catch (e) { cabinLocal = null; cabinOwner = null; }
      }
      if (bayMin && bayMax && booster) {
        var c = bayMin.clone().add(bayMax).multiplyScalar(0.5);
        bayCenter = c; bayRadius = Math.max(0.5, bayMax.clone().sub(bayMin).length() / 2);
        bayOwner = booster;
      } else if (booster) {
        try {
          var bb = boxSane(booster, classifyWalk) ? box98(new T.Box3(),booster) : null;
          if (bb && !bb.isEmpty()) {
            var bc = bb.getCenter(new T.Vector3()), bs = bb.getSize(new T.Vector3());
            bayCenter = worldToLocal98(booster,new T.Vector3(bc.x, bb.min.y + 2, bc.z));
            bayRadius = Math.max(0.5, Math.max(bs.x, bs.z) / 2);
            bayOwner = booster;
          }
        } catch (e) {   }
      }





      function ownSiteKind(o) {




        var sk = o.userData?.siteKind;
        if (typeof sk === 'string' &&
            Object.prototype.hasOwnProperty.call(SITE_RANGE, sk)) return sk;
        var n = o.name || '';
        if (FENCE_RE.test(n) || /^perimeter-fence-panel/i.test(n)) return 'fence';
        if (PLANT_RE.test(n) || /^CommonTree/i.test(n)) return 'tree';
        if (SCATTER_RE.test(n)) return 'detail';
        if (MASH_RE.test(n)) return 'mash';
        if (VEHICLE_RE.test(n)) return 'vehicle';
        return null;
      }




      if (L.lunxRoot) walkBounded(L.lunxRoot, null, function (o) {
        if (o !== L.lunxRoot && (o === booster || o === upper)) return WALK_PRUNE;
        if ((o.isMesh || o.isInstancedMesh) &&
            !EFFECT_RE.test(o.name || '') && !o.isSkinnedMesh && !o.morphTargetInfluences) {
          addRecord(o, 'detail', 0, false);
        }
        return null;
      }, classifyWalk);
      if (L.importedPad) walkBounded(L.importedPad, null, function (o, inheritedKind) {


        var k = o === L.importedPad ? null : (ownSiteKind(o) || inheritedKind);
        if (o.isMesh || o.isInstancedMesh) {
          if (!EFFECT_RE.test(o.name || '')) {
            if (k) addRecord(o, 'site', SITE_RANGE[k] || 1500, true);

            else addRecord(o, 'detail', 0, true);
          }
        }
        return k;
      }, classifyWalk);



      if (layer) walkBounded(layer, null, function (o) {
        if (!o.isMesh && !o.isInstancedMesh) return null;
        if (o.userData && o.userData.rigidBatched) return null;
        if (EFFECT_RE.test(o.name || '')) return null;
        var n = (o.name || '').toLowerCase();
        var range = /grass|leaf|trunk|branch|detail|shoulder|ground/.test(n) ? SITE_RANGE.grass : SITE_RANGE.detail;



        var rec = {
          o: o, kind: 'site', range: range, center: { x: 0, y: 0, z: 0 }, radius: 260,
          static: true, world: null, baseVisible: o.visible !== false,
          hidden: constrained && revealBudget !== Infinity,
          padGated: true, coldSince: null, tris: triCount(o)
        };
        registerRecord(rec);
        return null;
      }, classifyWalk);

      _preserve228 = null;
      rootsKey = key; classified = true;
      _keyLunx = kLunx; _keyPad = kPad; _keyLayer = kLayer; _keyRev = kRev; _keyGrass = kGrass;
      return records.length;
    }


    var _cabinScratch = null, _bayScratch = null;
    function cameraInCabin(cam) {
      if (!cam || !cam.position || !cabinLocal || !cabinOwner) return false;
      try {
        if (!_cabinScratch) _cabinScratch = cabinLocal.center.clone();
        var wc = localToWorld98(cabinOwner,_cabinScratch.copy(cabinLocal.center));
        var e = cabinOwner.matrixWorld ? cabinOwner.matrixWorld.elements : null;
        var s = 1;
        if (e) s = Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2], e[4]*e[4]+e[5]*e[5]+e[6]*e[6], e[8]*e[8]+e[9]*e[9]+e[10]*e[10], 1e-16));
        if (!isFinite(s)) s = 1;
        var d = Math.hypot(cam.position.x - wc.x, cam.position.y - wc.y, cam.position.z - wc.z);
        return d <= cabinLocal.radius * s;
      } catch (err) { return false; }
    }





    function setHidden(rec, hide) {


      if (rec.o.userData && rec.o.userData.rigidBatched) { rec.hidden = true; rec.coldSince = null; return; }
      if (rec.hidden === hide) return;
      rec.hidden = hide;




      if (hide && rec._cullRelaxed228) {
        rec._cullRelaxed228 = false;
        try { rec.o.frustumCulled = true; } catch (e) {   }
      }
      transitions++;
    }





    function update(cam, view, padPos, viewportH, nowMs) {
      _inScan = false;
      if (!classified || !cam || !cam.position) return report();




      if (!isFinite(cam.position.x) || !isFinite(cam.position.y) ||
          !isFinite(cam.position.z)) return report();
      if (padPos && (!isFinite(padPos.x) || !isFinite(padPos.y) ||
          !isFinite(padPos.z))) padPos = null;
      if (nowMs == null || !isFinite(nowMs)) nowMs = nowFn();
      if (!isFinite(nowMs)) nowMs = lastScanAt === -Infinity ? 0 : lastScanAt;






      if (constrained && lastUpdateCallAt !== null) {
        var fdt = nowMs - lastUpdateCallAt;
        if (fdt >= 4 && fdt <= 90) {
          frameEmaMs = frameEmaMs === null ? fdt : frameEmaMs * 0.8 + fdt * 0.2;
          frameSamples++; slowStreak = 0;
        } else if (fdt > 250 && fdt < 5000) {
          if (++slowStreak >= 3) { frameEmaMs = 250; frameSamples = Math.max(frameSamples, 8); }
        } else if (fdt > 90 && fdt <= 250) { slowStreak = 0; }
      }
      if (constrained) lastUpdateCallAt = nowMs;







      var warpRate = 1;
      try { warpRate = Math.max(1, globalThis.UniverseSpeed?.get?.() || 1); } catch (e) {}
      var scanInterval = warpRate > 1000 ? 250 : warpRate > 100 ? 150 : 60;




      var anticipateScan = globalThis.__anticipateAdmission?.scanIntervalMs;


      if (Number.isFinite(anticipateScan)) scanInterval = Math.max(scanInterval, Math.min(1000, anticipateScan));





      if (constrained && view === lastView &&
          nowMs - lastScanAt < Math.max(scanInterval, pendingShowCount > 0 ? 100 : 0)) { scansSkipped++; return report(); }
      lastScanAt = nowMs;
      _refreshGen++; _inScan = true;
      var focal = focalPx(viewportH, cam.fov);
      if (view !== lastView) {
        if (lastView !== null) {
          viewSwitches++;








          if (constrained) {
            var cabinWanted = isCabinView(view);
            for (var vi = 0; vi < records.length; vi++) {
              var vrec = records[vi];
              if (!vrec.hidden) continue;
              if ((vrec.kind === 'cabin' && !cabinWanted) ||
                  (vrec.kind === 'merlin' && view !== 'bottom')) {
                var backdated = nowMs - 6000;
                if (vrec.coldSince === null || vrec.coldSince > backdated) vrec.coldSince = backdated;
              }
            }
          }
        }
        lastView = view;
      }
      var sceneryScale=globalThis.UniverseRuntime?.effects()?.sceneryScale;



      if (!(sceneryScale > 0) || !isFinite(sceneryScale)) sceneryScale = 1;






      if (_scaleAdopted228 === null || sceneryScale < _scaleAdopted228) {
        _scaleAdopted228 = sceneryScale; _scalePending228 = null;
      } else if (sceneryScale > _scaleAdopted228) {
        if (_scalePending228 !== sceneryScale) {
          _scalePending228 = sceneryScale; _scalePendingSince228 = nowMs;
        } else if (nowMs - _scalePendingSince228 >= 1500) {
          _scaleAdopted228 = sceneryScale; _scalePending228 = null;
        }
        sceneryScale = _scaleAdopted228;
      } else _scalePending228 = null;
      var cabinVisible = isCabinView(view);
      if (!cabinVisible) cabinVisible = cameraInCabin(cam);

      var bayPx = Infinity;
      if (bayCenter && bayOwner) {
        try {
          if (!_bayScratch) _bayScratch = bayCenter.clone();
          var bp = localToWorld98(bayOwner,_bayScratch.copy(bayCenter));
          var bd = Math.hypot(cam.position.x - bp.x, cam.position.y - bp.y, cam.position.z - bp.z);
          var bs = 1;
          if (bayOwner.matrixWorld) {
            var e = bayOwner.matrixWorld.elements;
            bs = Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2], e[4]*e[4]+e[5]*e[5]+e[6]*e[6], e[8]*e[8]+e[9]*e[9]+e[10]*e[10], 1e-16));
            if (!isFinite(bs)) bs = 1;
          }
          bayPx = pixelsFor(bayRadius * bs, bd, focal);
        } catch (e) { bayPx = Infinity; }
      }
      var hidden = { cabin: 0, merlin: 0, site: 0, detail: 0 };
      var wantShow = _wantShow; wantShow.length = 0;
      for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.o.userData && rec.o.userData.rigidBatched) { rec.coldSince = null; rec.pendingShow = false; continue; }
        var hide = false, showScore = 0;





        var admit228 = !rec.decided, decide228 = false;
        if (rec.kind === 'cabin') {
          hide = !cabinVisible;




          var _ct = rec.cabinTier == null ? 2 : rec.cabinTier;
          showScore = 1e6 - (_ct >= 2 ? 2e4 : _ct * 100) + Math.min(rec.radius || 0, 10) * 1000;
          if (cabinVisible && constrained && (rec.cabinTier == null ? 2 : rec.cabinTier) > 0) {







            var cw = worldCenter(rec);
            if (cw) {
              var cdx = cam.position.x - cw.x, cdy = cam.position.y - cw.y, cdz = cam.position.z - cw.z;
              var cpx = pixelsFor(worldRadius(rec), Math.sqrt(cdx*cdx + cdy*cdy + cdz*cdz), focal);
              hide = (rec.hidden || admit228) ? cpx < 3.5 : cpx < 2; decide228 = true;
              rec._px = cpx; rec._cx = cw.x; rec._cy = cw.y; rec._cz = cw.z; rec._wr = worldRadius(rec);
            }
          }
        } else if (rec.kind === 'merlin') {






          if (constrained) {






            var bayGate = view === 'bottom' ? ((rec.hidden || admit228) ? 110 : 90) : ((rec.hidden || admit228) ? 170 : 140);
            hide = bayPx < bayGate; decide228 = true;
            if (!hide) {
              var mw = worldCenter(rec);
              if (mw) {
                var mdx = cam.position.x - mw.x, mdy = cam.position.y - mw.y, mdz = cam.position.z - mw.z;
                var mpx = pixelsFor(worldRadius(rec), Math.sqrt(mdx*mdx + mdy*mdy + mdz*mdz), focal);
                hide = (rec.hidden || admit228) ? mpx < 4 : mpx < 2.5;
                showScore = 1e5 + mpx;
                rec._px = mpx; rec._cx = mw.x; rec._cy = mw.y; rec._cz = mw.z; rec._wr = worldRadius(rec);
              }
            }
          } else {
            hide = (view !== 'bottom' && bd > 145 && bayPx < ((rec.hidden || admit228) ? MERLIN_SHOW_PX : MERLIN_HIDE_PX)); decide228 = true;
            showScore = 1e5 + bayPx;
          }
        } else if (rec.kind === 'site') {
          var ref = rec.padGated && padPos ? padPos : worldCenter(rec);
          if (!ref) continue;
          var dx = cam.position.x - ref.x, dy = cam.position.y - ref.y, dz = cam.position.z - ref.z;
          var d = Math.sqrt(dx*dx + dy*dy + dz*dz);
          var lim = (rec.range || 1500)*sceneryScale*(constrained ? 0.35 : 1);
          hide = (rec.hidden || admit228) ? d > lim : d > lim * SITE_HYSTERESIS; showScore = 1000 / (1 + d / 100); decide228 = true;
          rec._px = showScore; rec._cx = ref.x; rec._cy = ref.y; rec._cz = ref.z; rec._wr = rec.radius || 1;
        } else {
          var wc = worldCenter(rec);
          if (!wc) continue;
          var ex = cam.position.x - wc.x, ey = cam.position.y - wc.y, ez = cam.position.z - wc.z;
          var dd = Math.sqrt(ex*ex + ey*ey + ez*ez);
          var px = pixelsFor(worldRadius(rec), dd, focal);






          var detailScale = constrained ? 6 : 1;
          hide = (rec.hidden || admit228) ? px < DETAIL_SHOW_PX * detailScale : px < DETAIL_HIDE_PX * detailScale; showScore = px; decide228 = true;











          rec._silhouette234 = px >= 48;
          rec._px = px; rec._cx = wc.x; rec._cy = wc.y; rec._cz = wc.z; rec._wr = worldRadius(rec);
        }
        if (decide228) rec.decided = true;
        if (hide) {
          hidden[rec.kind]++;
          if (rec.coldSince === null) rec.coldSince = nowMs;
          rec.pendingShow = false; rec.deferredShow = false;
          setHidden(rec, true);
        } else {
          if (rec.hidden && revealBudget !== Infinity && !rec._silhouette234) {







            rec.pendingShow = true;
            rec._showScore = showScore;
            hidden[rec.kind]++;
            wantShow.push(rec);
          } else {
            rec.coldSince = null;
            rec.pendingShow = false; rec.deferredShow = false;
            setHidden(rec, false);
          }
        }
      }
      pendingShowCount = 0; cabinPendingCount = 0; merlinPendingCount = 0; sitePendingCount = 0;
      var visibleMerlinTris = 0, visibleCabinTris = 0, visibleSiteTris=0, visibleDetailTris=0;
      if (constrained) {
        for (var mi = 0; mi < records.length; mi++) {
          if (records[mi].hidden || !records[mi].baseVisible) continue;
          if (records[mi].kind === 'merlin') visibleMerlinTris += records[mi].tris || 0;
          else if (records[mi].kind === 'cabin') visibleCabinTris += records[mi].tris || 0;
          else if (records[mi].kind === 'site') visibleSiteTris += records[mi].tris || 0;
          else if (records[mi].kind === 'detail') visibleDetailTris += records[mi].tris || 0;
        }
      }
      deferredShowCount = 0;
      if (wantShow.length) {





        var frustum227 = null, sphere227 = null;
        try {
          if (T && T.Frustum && T.Matrix4 && T.Sphere && cam.projectionMatrix && cam.matrixWorldInverse) {
            frustum227 = new T.Frustum().setFromProjectionMatrix(
              new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
            sphere227 = new T.Sphere();
          }
        } catch (e) { frustum227 = null; }
        for (var fi = 0; fi < wantShow.length; fi++) {
          var frec = wantShow[fi]; frec._offscreen = 0;
          if (frustum227 && isFinite(frec._cx)) {
            try {
              sphere227.center.set(frec._cx, frec._cy, frec._cz);
              sphere227.radius = Math.max(0.01, frec._wr || frec.radius || 1);
              if (!frustum227.intersectsSphere(sphere227)) frec._offscreen = 1;
            } catch (e) { frec._offscreen = 0; }
          }
        }







        var kindRank233 = { cabin: 0, merlin: 1, detail: 2, site: 3 };
        wantShow.sort(function (a, b) {
          return (a._offscreen - b._offscreen) ||
            ((kindRank233[a.kind] ?? 2) - (kindRank233[b.kind] ?? 2)) ||
            (b._showScore - a._showScore);
        });





        if (wantShow.length > pendingCap) {
          for (var di = pendingCap; di < wantShow.length; di++) {
            wantShow[di].pendingShow = false; wantShow[di].deferredShow = true; deferredShowCount++;
          }
          wantShow.length = pendingCap;
        }
        for (var wi228 = 0; wi228 < wantShow.length; wi228++) wantShow[wi228].deferredShow = false;




        var restoring227 = nowMs < restoreCooldownUntil ||
          (typeof globalThis !== 'undefined' && isFinite(globalThis.__contextRestoreUntil) &&
           globalThis.__contextRestoreUntil > nowMs && globalThis.__contextRestoreUntil - nowMs <= 10000);
        var anticipate227 = (typeof globalThis !== 'undefined' && globalThis.__anticipateLevel) || null;
        var ema227 = (frameSamples >= 8 && frameEmaMs !== null) ? frameEmaMs : null;
        governorTier = !constrained ? 'desktop'
          : (restoring227 || anticipate227 === 'critical' || (ema227 !== null && ema227 > 90)) ? 'critical'
          : (anticipate227 === 'pressure' || (ema227 !== null && ema227 > 50)) ? 'pressure'
          : (ema227 !== null && ema227 > 34) ? 'lowfps' : 'normal';
        var govInterval = revealIntervalMs, govDraws = revealDrawBudget, govTris = revealTriBudget;
        var govCabin = cabinRevealBudget, govMerlin = merlinRevealBudget, govSite = siteRevealBudget;
        if (governorTier === 'lowfps') {
          govInterval = Math.max(govInterval, 200); govDraws = Math.min(govDraws, 4);
          govTris = Math.min(govTris, 60000); govCabin = Math.min(govCabin, 2);
          govMerlin = Math.min(govMerlin, 2); govSite = Math.min(govSite, 1);
        } else if (governorTier === 'pressure') {
          govInterval = Math.max(govInterval, 250); govDraws = Math.min(govDraws, 2);
          govTris = Math.min(govTris, 25000); govCabin = Math.min(govCabin, 1);
          govMerlin = Math.min(govMerlin, 1); govSite = 0;
        } else if (governorTier === 'critical') {


          govInterval = Math.max(govInterval, 400); govDraws = Math.min(govDraws, 2);
          govTris = Math.min(govTris, 50000); govCabin = Math.min(govCabin, 2);
          govMerlin = Math.min(govMerlin, 1); govSite = 0;
        }
        var intervalOpen = nowMs - lastRevealAt >= govInterval;
        var revealCap = intervalOpen ? Math.min(revealBudget, govDraws) : 0;










        var cabinIntervalOpen = cabinVisible && nowMs - lastRevealAt >= 100;
        var cabinFloor = restoring227 ? 4 : governorTier === 'critical' ? 12 : 24;
        var cabinCap = cabinIntervalOpen ? Math.max(govCabin, cabinFloor) : 0;
        var cabinTriBudget = 150000, cabinBatchTris = 0;
        var merlinCap = intervalOpen ? govMerlin : 0;
        var siteCap = intervalOpen ? govSite : 0;
        var triCap = intervalOpen ? govTris : 0;



        if (constrained && nowMs < restoreCooldownUntil) {
          revealCap = Math.min(revealCap, 4);
          triCap = Math.min(triCap, 50000);
        }

        if (constrained && globalThis.__anticipateLevel === 'critical') {



          revealCap = Math.min(revealCap, 1);
          cabinCap = cabinVisible ? Math.max(Math.min(cabinCap, 12), 0) : Math.min(cabinCap, 1);
          merlinCap = Math.min(merlinCap, 1);
          siteCap = Math.min(siteCap, 1);
          triCap = Math.min(triCap, 25000);
        }
        var revealed = 0, cabinRevealed = 0, merlinRevealed = 0, siteRevealed = 0, revealedTris = 0;
        var batchStart227 = nowFn();
        for (var ri = 0; ri < wantShow.length; ri++) {
          var wrec = wantShow[ri];
          var isCabin = wrec.kind === 'cabin';
          var isMerlin = wrec.kind === 'merlin';
          var isSite = wrec.kind === 'site';
          var wtris = wrec.tris || 0;








          if (revealed > 0 && (revealed & 3) === 0 && isFinite(revealTimeBudgetMs) &&
              !(isCabin && cabinVisible && cabinRevealed < 12) &&
              nowFn() - batchStart227 > revealTimeBudgetMs) {
            pendingShowCount++;
            if (isCabin) cabinPendingCount++;
            if (isMerlin) merlinPendingCount++;
            if (isSite) sitePendingCount++;
            continue;
          }
          if ((!isCabin && revealed >= revealCap) || (isCabin && cabinRevealed >= cabinCap) ||
              (isMerlin && merlinRevealed >= merlinCap) ||
              (isSite && siteRevealed >= siteCap) ||
              (isCabin && cabinRevealed > 0 && cabinBatchTris + wtris > cabinTriBudget) ||
              (!isCabin && revealed > 0 && revealedTris + wtris > triCap) ||
              (isMerlin && visibleMerlinTris + wtris > merlinTriCap &&
               !(visibleMerlinTris === 0 && bayPx >= 170)) ||
              (isCabin && (wrec.cabinTier == null ? 2 : wrec.cabinTier) > 0 &&
               visibleCabinTris + wtris > cabinTriCap && visibleCabinTris > 0) ||
              (isSite && visibleSiteTris + wtris > siteTriCap && visibleSiteTris > 0) ||
              (wrec.kind==='detail' && visibleDetailTris + wtris > detailTriCap && visibleDetailTris > 0)) {
            pendingShowCount++;
            if (isCabin) cabinPendingCount++;
            if (isMerlin) merlinPendingCount++;
            if (isSite) sitePendingCount++;
            continue;
          }
          wrec.pendingShow = false; wrec.deferredShow = false;
          wrec.coldSince = null;
          hidden[wrec.kind]--;
          setHidden(wrec, false);
          revealed++; revealedTotal++; revealedTris += wtris;
          if (isCabin) { cabinRevealed++; cabinRevealedTotal++; visibleCabinTris += wtris; cabinBatchTris += wtris; }
          if (isMerlin) { merlinRevealed++; merlinRevealedTotal++; visibleMerlinTris += wtris; }
          if (isSite) {siteRevealed++; visibleSiteTris+=wtris;} if(wrec.kind==='detail')visibleDetailTris+=wtris;
        }
        if (revealed > 0) {
          lastRevealAt = nowMs;
          lastBatch = { draws: revealed, tris: revealedTris,
            ms: Math.max(0, nowFn() - batchStart227), at: nowMs };
        }
      }
      wantShow.length = 0;








      if (constrained && visibleMerlinTris > merlinTriCap) {
        var excess = [];
        for (var ei = 0; ei < records.length; ei++) {
          var erec = records[ei];
          if (erec.kind === 'merlin' && !erec.hidden && erec.baseVisible) excess.push(erec);
        }
        excess.sort(function (a, b) { return (b.tris || 0) - (a.tris || 0); });
        for (var ej = 0; ej < excess.length && visibleMerlinTris > merlinTriCap && excess.length - ej > 1; ej++) {
          var xrec = excess[ej];
          if (xrec.coldSince === null) xrec.coldSince = nowMs;
          if (pendingShowCount < pendingCap) { xrec.pendingShow = true; pendingShowCount++; merlinPendingCount++; }
          else { xrec.pendingShow = false; xrec.deferredShow = true; deferredShowCount++; }
          hidden.merlin++;
          visibleMerlinTris -= xrec.tris || 0;
          setHidden(xrec, true);
        }
      }
      if (constrained && visibleCabinTris > cabinTriCap) {
        var cexcess = [];
        for (var ci2 = 0; ci2 < records.length; ci2++) {
          var crec = records[ci2];
          if (crec.kind === 'cabin' && !crec.hidden && crec.baseVisible &&
              (crec.cabinTier == null ? 2 : crec.cabinTier) > 0) cexcess.push(crec);
        }
        cexcess.sort(function (a, b) { return (b.tris || 0) - (a.tris || 0); });
        for (var cj = 0; cj < cexcess.length && visibleCabinTris > cabinTriCap; cj++) {
          var yrec = cexcess[cj];
          if (yrec.coldSince === null) yrec.coldSince = nowMs;
          if (pendingShowCount < pendingCap) { yrec.pendingShow = true; pendingShowCount++; cabinPendingCount++; }
          else { yrec.pendingShow = false; yrec.deferredShow = true; deferredShowCount++; }
          hidden.cabin++;
          visibleCabinTris -= yrec.tris || 0;
          setHidden(yrec, true);
        }
      }
      lastReport = {
        managed: records.length, sets: stats,
        classifyTruncated: classifyWalk.truncated,
        classifySharedSkipped: classifyWalk.sharedSkipped,
        hidden: hidden, cabinVisible: cabinVisible, engineBayPx: bayPx === Infinity ? null : +bayPx.toFixed(2),
        visibilityTransitions: transitions, pendingShow: pendingShowCount,
        cabinPending: cabinPendingCount, revealedTotal: revealedTotal,
        cabinRevealedTotal: cabinRevealedTotal,
        deferredShow: deferredShowCount,
        churn228: { rebuilds: churn228.rebuilds, preservedHidden: churn228.preservedHidden,
          exteriorReveals: churn228.exteriorReveals, exteriorRefused: churn228.exteriorRefused },
        pendingCap: pendingCap === Infinity ? null : pendingCap,
        revealGovernor: { tier: governorTier,
          frameMs: (frameSamples >= 8 && frameEmaMs !== null) ? +frameEmaMs.toFixed(1) : null,
          fpsEst: (frameSamples >= 8 && frameEmaMs) ? +(1000 / frameEmaMs).toFixed(1) : null,
          drawBudget: revealDrawBudget === Infinity ? null : revealDrawBudget,
          timeBudgetMs: revealTimeBudgetMs === Infinity ? null : revealTimeBudgetMs,
          lastBatch: lastBatch },
        cabinRevealBudget: cabinRevealBudget === Infinity ? null : cabinRevealBudget,
        revealBudget: revealBudget === Infinity ? null : revealBudget, constrained: constrained,
        viewCycle: {
          view: view, switches: viewSwitches,
          merlinPending: merlinPendingCount, merlinRevealedTotal: merlinRevealedTotal,
          merlinVisibleTris: visibleMerlinTris,
          merlinTriCap: merlinTriCap === Infinity ? null : merlinTriCap,
          merlinRevealBudget: merlinRevealBudget === Infinity ? null : merlinRevealBudget,
          cabinVisibleTris: visibleCabinTris,
          cabinTriCap: cabinTriCap === Infinity ? null : cabinTriCap,
          cabinRevealBudget: cabinRevealBudget === Infinity ? null : cabinRevealBudget,
          sitePending: sitePendingCount, siteVisibleTris:visibleSiteTris, siteTriCap:siteTriCap===Infinity?null:siteTriCap, detailVisibleTris:visibleDetailTris, detailTriCap:detailTriCap===Infinity?null:detailTriCap, scansSkipped:scansSkipped,
          contextRestores: contextRestores
        }
      };
      _inScan = false;
      return lastReport;
    }

















    function revealExterior(){









      var cand=[],refused228=0;
      for(var i=0;i<records.length;i++){var r=records[i];
        if((r.kind==='detail'||r.kind==='site')&&r.hidden&&
           !(r.o.userData&&r.o.userData.rigidBatched)){
          if(r.pendingShow||r.deferredShow)cand.push(r);else refused228++;
        }}
      churn228.exteriorRefused=refused228;
      if(!cand.length)return 0;



      cand.sort(function(a,b){return ((a.kind==='site'?1:0)-(b.kind==='site'?1:0))||((b._px||0)-(a._px||0))||((b.radius||0)-(a.radius||0));});
      var drawCap=constrained?(governorTier==='critical'?1:governorTier==='pressure'?2:governorTier==='lowfps'?4:12):Infinity;
      var triCap227=constrained?80000:Infinity,n=0,tris227=0,pend228=0;
      for(var j=0;j<cand.length&&(n<drawCap||cand[j]._silhouette234);j++){var r2=cand[j];
        if(n>0&&tris227+(r2.tris||0)>triCap227&&!r2._silhouette234)continue;
        if(r2.o.frustumCulled){r2.o.frustumCulled=false;r2._cullRelaxed228=true;}
        if(r2.o.layers&&r2.o.layers.mask!==1)r2.o.layers.mask=1;
        if(r2.pendingShow)pend228++;
        r2.hidden=false;r2.pendingShow=false;r2.deferredShow=false;r2.coldSince=null;transitions++;n++;tris227+=r2.tris||0;}
      if(pend228)pendingShowCount=Math.max(0,pendingShowCount-pend228);
      churn228.exteriorReveals+=n;
      return n;
    }
    function restore(preserveHistory) {
      if (preserveHistory) return;
      for (var i = 0; i < records.length; i++) {
        if (records[i].hidden) { records[i].hidden = false; transitions++; }
        records[i].coldSince = null;
        records[i].pendingShow = false;
        if(records[i].kind==='detail'||records[i].kind==='site')records[i].o.frustumCulled=true;
      }
      pendingShowCount = 0;
    }





    function authoredVisible(o) {
      var rec = o ? byMesh.get(o) : null;
      return rec ? rec.baseVisible : (o ? o.visible : true);
    }

    function report() {
      if (lastReport) return lastReport;
      return { managed: records.length, sets: stats, hidden: { cabin: 0, merlin: 0, site: 0, detail: 0 }, cabinVisible: null, engineBayPx: null, visibilityTransitions: transitions, classifyTruncated: classifyWalk.truncated, classifySharedSkipped: classifyWalk.sharedSkipped };
    }









    function contextRestored(nowMs) {
      contextRestores++;
      if (!constrained) return 0;
      if (nowMs == null || !isFinite(nowMs)) nowMs = nowFn();
      if (!isFinite(nowMs)) nowMs = 0;
      var rehidden = 0;
      for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.hidden || (rec.o.userData && rec.o.userData.rigidBatched)) continue;
        rec.coldSince = nowMs;
        rec.pendingShow = true;
        setHidden(rec, true);
        rehidden++;
      }




      lastRevealAt = nowMs;
      restoreCooldownUntil = nowMs + 4000;
      return rehidden;
    }

    return {
      classify: classify, update: update, restore: restore, revealExterior: revealExterior, report: report,
      contextRestored: contextRestored,
      authoredVisible: authoredVisible,







      coldRoots:function(now,grace=8000){if(!isFinite(now))return[];if(!(grace>=0)||!isFinite(grace))grace=8000;var out=[];for(var i=0;i<records.length;i++){var r=records[i];if(r.hidden&&r.coldSince!==null&&now-r.coldSince>=grace&&(r.kind==='cabin'||r.kind==='merlin'||r.kind==='site'||(constrained&&r.kind==='detail'))&&!isVehicleExterior242(r.o)&&!(r.o.userData&&r.o.userData.rigidBatched))out.push(r.o);}return out;},
      isCabinView: isCabinView, pixelsFor: pixelsFor, focalPx: focalPx,
      CABIN_VIEWS: CABIN_VIEWS.slice(), MERLIN_HIDE_PX: MERLIN_HIDE_PX,
      MERLIN_SHOW_PX: MERLIN_SHOW_PX, DETAIL_HIDE_PX: DETAIL_HIDE_PX,
      DETAIL_SHOW_PX: DETAIL_SHOW_PX, SITE_RANGE: SITE_RANGE
    };
  }

  return { createController: createController, isCabinView: isCabinView, pixelsFor: pixelsFor, focalPx: focalPx, CABIN_VIEWS: CABIN_VIEWS.slice(), MERLIN_HIDE_PX: MERLIN_HIDE_PX, MERLIN_SHOW_PX: MERLIN_SHOW_PX, DETAIL_HIDE_PX: DETAIL_HIDE_PX, DETAIL_SHOW_PX: DETAIL_SHOW_PX, SITE_RANGE: SITE_RANGE, walkStats98: walkStats98 };
});
