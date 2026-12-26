

























































(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseSurfacePasses = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  var LAYER_BIT = { surface: 1, celestial: 2, atmosphere: 4 };









  function maskOf(o) {
    var m = o && o.layers && o.layers.mask;
    return (typeof m === 'number' && Number.isFinite(m)) ? (m >>> 0) : 0;
  }







  function addTo(hide, o) {
    if (o && (typeof o === 'object' || typeof o === 'function') &&
        o.visible !== false && hide.indexOf(o) < 0) hide.push(o);
  }
  function isDrawable(o) { return !!(o.isMesh || o.isLine || o.isPoints || o.isSprite); }










  var MAX_WALK_NODES = 250000;
  function isNode(o) { return !!o && (typeof o === 'object' || typeof o === 'function'); }
  function kidsOf(o) { return Array.isArray(o.children) ? o.children : []; }
  function noteStats(out, truncated, sharedSkipped, invalidSkipped) {
    if (out && typeof out === 'object') {
      out.truncated = truncated; out.sharedSkipped = sharedSkipped;
      out.invalidSkipped = invalidSkipped;
    }
  }




























  var MAX_RETAINED_WALK_SLOTS = 16384;
  var _walkScratch = { seen: new Set(), stack: [], visStack: [], path: [], busy: false };
  function acquireWalk() {
    if (_walkScratch.busy) return { seen: new Set(), stack: [], visStack: [], path: [] };
    _walkScratch.busy = true;
    _walkScratch.seen.clear();
    _walkScratch.stack.length = 0;
    _walkScratch.visStack.length = 0;
    _walkScratch.path.length = 0;
    return _walkScratch;
  }
  function releaseWalk(w, trim) {
    w.seen.clear();
    if (trim || w.stack.length > MAX_RETAINED_WALK_SLOTS) w.stack = [];
    else w.stack.length = 0;
    if (trim || w.visStack.length > MAX_RETAINED_WALK_SLOTS) w.visStack = [];
    else w.visStack.length = 0;
    if (trim || w.path.length > MAX_RETAINED_WALK_SLOTS) w.path = [];
    else w.path.length = 0;
    if (w === _walkScratch) _walkScratch.busy = false;
  }





  function visitedCount(root, out) {
    var truncated = 0, sharedSkipped = 0, invalidSkipped = 0;
    if (!isNode(root)) { noteStats(out, 0, 0, root ? 1 : 0); return 0; }
    var walk = acquireWalk(), seen = walk.seen, stack = walk.stack, n = 0;
    stack.push(root);
    try {
      while (stack.length) {
        var o = stack.pop();
        if (!isNode(o)) { invalidSkipped++; continue; }
        if (seen.has(o)) { sharedSkipped++; continue; }
        if (n >= MAX_WALK_NODES) { truncated += 1 + stack.length; break; }
        seen.add(o); n++;
        if (o.visible === false) continue;
        var kids = kidsOf(o);
        for (var i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
      }
    } finally { releaseWalk(walk); }
    noteStats(out, truncated, sharedSkipped, invalidSkipped);
    return n;
  }





  function census(root, maxNodes) {
    var cap = (typeof maxNodes === 'number' && maxNodes >= 0)
      ? Math.min(maxNodes, MAX_WALK_NODES) : MAX_WALK_NODES;
    var c = {
      nodes: 0, visited: 0, matrixAuto: 0, castShadow: 0,
      drawables: {}, visibleDrawables: {}, lights: {}, layerNodes: {},
      truncated: 0, sharedSkipped: 0, invalidSkipped: 0
    };
    if (!isNode(root)) { if (root) c.invalidSkipped = 1; return c; }




    var walk = acquireWalk(), seen = walk.seen, stack = walk.stack, visStack = walk.visStack;
    stack.push(root); visStack.push(true);
    try {
    while (stack.length) {
      var o = stack.pop(), visAnc = visStack.pop();
      if (!isNode(o)) { c.invalidSkipped++; continue; }
      if (seen.has(o)) { c.sharedSkipped++; continue; }
      if (c.nodes >= cap) { c.truncated += 1 + stack.length; break; }
      seen.add(o);
      c.nodes++;
      if (o.matrixAutoUpdate) c.matrixAuto++;
      if (o.castShadow) c.castShadow++;
      var m = maskOf(o);
      c.layerNodes[m] = (c.layerNodes[m] || 0) + 1;
      if (isDrawable(o)) c.drawables[m] = (c.drawables[m] || 0) + 1;
      if (o.isLight) c.lights[m] = (c.lights[m] || 0) + 1;
      if (visAnc) c.visited++;
      var vis = visAnc && o.visible !== false;
      if (vis && isDrawable(o)) c.visibleDrawables[m] = (c.visibleDrawables[m] || 0) + 1;
      if (o.visible === false) continue;
      var kids = kidsOf(o);
      for (var i = kids.length - 1; i >= 0; i--) { stack.push(kids[i]); visStack.push(vis); }
    }
    } finally { releaseWalk(walk); }
    return c;
  }







  var MAX_LAYERED_PATHS = 10000;
  function layeredPaths(scene, out) {
    var paths = [], truncated = 0, sharedSkipped = 0, invalidSkipped = 0;
    if (!isNode(scene)) { noteStats(out, 0, 0, scene ? 1 : 0); return paths; }





















    var walk = acquireWalk(), seen = walk.seen, stack = walk.stack,
        depths = walk.visStack, path = walk.path, walked = 0;
    stack.push(scene); depths.push(0);
    try {
    while (stack.length) {
      var o = stack.pop(), depth = depths.pop();
      if (!isNode(o)) { invalidSkipped++; continue; }
      if (seen.has(o)) { sharedSkipped++; continue; }
      if (walked >= MAX_WALK_NODES) { truncated += 1 + stack.length; break; }
      seen.add(o); walked++;
      var m = maskOf(o);




      path[depth] = String(depth ? (o.name || o.type || '?') : (o.name || o.type || 'scene')).slice(0, 256);
      if (m & 6) {
        if (paths.length >= MAX_LAYERED_PATHS) truncated++;
        else {



          path.length = depth + 1;
          paths.push({ path: path.join(' > '), mask: m, visible: o.visible !== false, drawable: isDrawable(o), light: !!o.isLight });
        }
      }


      var kids = Array.isArray(o.children) ? o.children : null;
      if (kids) {
        for (var i = kids.length - 1; i >= 0; i--) {
          stack.push(kids[i]); depths.push(depth + 1);
        }
      }
    }
    } finally { releaseWalk(walk, walked > MAX_RETAINED_WALK_SLOTS); }
    noteStats(out, truncated, sharedSkipped, invalidSkipped);
    return paths;
  }









  function hideList(pass, ctx, out) {









    var groupKids = (ctx && ctx.group && Array.isArray(ctx.group.children))
      ? ctx.group.children : [];
    var borrowed = (ctx && Array.isArray(ctx.borrowed)) ? ctx.borrowed : [];
    var hide = (Array.isArray(out) && out !== groupKids && out !== borrowed)
      ? out : [];
    hide.length = 0;
    if (!ctx || !ctx.scene || !ctx.group) return hide;
    var _anc=ctx.group,_inScene=false,_ancWalk=acquireWalk(),_ancSeen=_ancWalk.seen;   try{var _ancSteps=0;while(_anc&&!_ancSeen.has(_anc)){ if(++_ancSteps>1024)break;_ancSeen.add(_anc);if(_anc===ctx.scene){_inScene=true;break;}_anc=_anc.parent;}}finally{releaseWalk(_ancWalk);}
    if (!_inScene&&!(!ctx.group.parent&&(ctx.scene.children||[]).indexOf(ctx.group)>=0)) return hide;
    var sky = ctx.sky || {};


    var i, o;





    var borrowedN = Math.min(borrowed.length, 4096);
    var groupN = Math.min(groupKids.length, 4096);
    if (pass === 'atmosphere') {
      var dome = sky.dome, stars = sky.stars, halo = sky.sunHalo, atmoMesh = ctx.atmosphereMesh;
      if (!dome && !stars && !halo && !atmoMesh) return hide;




      if (!((dome && (maskOf(dome) & LAYER_BIT.atmosphere)) ||
            (stars && (maskOf(stars) & LAYER_BIT.atmosphere)) ||
            (halo && (maskOf(halo) & LAYER_BIT.atmosphere)) ||
            (atmoMesh && (maskOf(atmoMesh) & LAYER_BIT.atmosphere)))) return hide;
      for (i = 0; i < borrowedN; i++) addTo(hide, borrowed[i]);
      for (i = 0; i < groupN; i++) {
        o = groupKids[i];
        if (o === dome || o === stars || o === halo || o === atmoMesh) continue;
        if (maskOf(o) & LAYER_BIT.atmosphere) continue;
        addTo(hide, o);
      }
    } else if (pass === 'celestial') {
      var sun = sky.globeSun;
      if (!sun || !(maskOf(sun) & LAYER_BIT.celestial)) return hide;
      for (i = 0; i < groupN; i++) {
        o = groupKids[i];
        if (o === sun) continue;
        if (maskOf(o) & LAYER_BIT.celestial) continue;
        addTo(hide, o);
      }
    } else if (pass === 'surface') {
      for (i = 0; i < borrowedN; i++) {
        o = borrowed[i];
        if (o && !(maskOf(o) & LAYER_BIT.surface)) addTo(hide, o);
      }

      if (sky.dome && !(maskOf(sky.dome) & LAYER_BIT.surface)) addTo(hide, sky.dome);
      if (sky.stars && !(maskOf(sky.stars) & LAYER_BIT.surface)) addTo(hide, sky.stars);
      if (sky.sunHalo && !(maskOf(sky.sunHalo) & LAYER_BIT.surface)) addTo(hide, sky.sunHalo);
      if (ctx.atmosphereMesh && !(maskOf(ctx.atmosphereMesh) & LAYER_BIT.surface)) addTo(hide, ctx.atmosphereMesh);
      if (sky.globeSun && !(maskOf(sky.globeSun) & LAYER_BIT.surface)) addTo(hide, sky.globeSun);
    }
    return hide;
  }



















  function prune(pass, ctx, out) {
    var pooled = !!(out && typeof out === 'object' &&
      Object.isExtensible(out) && !out._active);
    var hide = hideList(pass, ctx,
      pooled ? (Array.isArray(out._hide) ? out._hide : (out._hide = [])) : undefined);


    if (pooled && out._hide !== hide) out._hide = hide;
    var i;
    try {
      for (i = 0; i < hide.length; i++) hide[i].visible = false;
    } catch (e) {
      for (i = i - 1; i >= 0; i--) { try { hide[i].visible = true; } catch (e2) {} }
      if (pooled) { out._active = false; out.hidden = 0; }
      throw e;
    }
    if (!pooled) {
      var done = false;
      return {
        hidden: hide.length,
        restore: function () {
          if (done) return;
          done = true;





          var firstErr = null;
          for (var j = hide.length - 1; j >= 0; j--) {
            try { hide[j].visible = true; } catch (e) { if (!firstErr) firstErr = e; }
          }
          if (firstErr) throw firstErr;
        }
      };
    }
    out.hidden = hide.length;
    out._active = true;
    if (!Object.prototype.hasOwnProperty.call(out, 'restore') ||
        typeof out.restore !== 'function' || !out._pooled) {
      out._pooled = true;
      out.restore = function () {
        if (!out._active) return;
        out._active = false;
        var h = out._hide;
        var firstErr = null;
        for (var j = h.length - 1; j >= 0; j--) {
          try { h[j].visible = true; } catch (e) { if (!firstErr) firstErr = e; }
        }
        if (firstErr) throw firstErr;
      };
    }
    return out;
  }



  function report(ctx) {
    if (!ctx || !ctx.scene) return { error: 'no scene' };
    var scene = ctx.scene;






    var MAX_BREAKDOWN = 1024, breakdownTruncated = 0;
    function breakdown(kids) {
      var list = Array.isArray(kids) ? kids : [];
      if (list.length > MAX_BREAKDOWN) breakdownTruncated += list.length - MAX_BREAKDOWN;




      var budget = MAX_WALK_NODES;
      return list.slice(0, MAX_BREAKDOWN).map(function (o) {
        var c = census(o, budget);
        budget = Math.max(0, budget - c.nodes);
        breakdownTruncated += c.truncated;
        return {
          name: String((o && (o.name || o.type)) || '?').slice(0, 60),
          visible: !!o && o.visible !== false,
          mask: maskOf(o), nodes: c.nodes, visited: c.visited,
          matrixAuto: c.matrixAuto,
          drawables: c.drawables, lights: c.lights,
          truncated: c.truncated, sharedSkipped: c.sharedSkipped
        };
      }).sort(function (a, b) { return b.nodes - a.nodes; });
    }
    var passes = {}, walkStats = {};
    ['atmosphere', 'celestial', 'surface'].forEach(function (pass) {
      var beforeStats = {}, afterStats = {};
      var before = visitedCount(scene, beforeStats);
      var p = prune(pass, ctx);
      var after = visitedCount(scene, afterStats);
      p.restore();
      passes[pass] = { visitedBefore: before, visitedAfter: after, rootsHidden: p.hidden,
        truncated: Math.max(beforeStats.truncated || 0, afterStats.truncated || 0),
        sharedSkipped: Math.max(beforeStats.sharedSkipped || 0, afterStats.sharedSkipped || 0) };
    });
    var layeredStats = {};
    var layered = layeredPaths(scene, layeredStats);
    return {
      total: census(scene),
      sceneChildren: breakdown(scene.children),
      groupChildren: ctx.group ? breakdown(ctx.group.children).slice(0, 25) : [],
      groupChildCount: ctx.group ? (Array.isArray(ctx.group.children) ? ctx.group.children.length : 0) : 0,
      breakdownTruncated: breakdownTruncated,
      layered: layered,
      layeredTruncated: layeredStats.truncated || 0,
      layeredSharedSkipped: layeredStats.sharedSkipped || 0,
      passes: passes,
      lastStats: ctx.lastStats || null
    };
  }

  return {
    LAYER_BIT: LAYER_BIT,
    MAX_WALK_NODES: MAX_WALK_NODES,
    visitedCount: visitedCount,
    census: census,
    layeredPaths: layeredPaths,
    hideList: hideList,
    prune: prune,
    report: report
  };
});
